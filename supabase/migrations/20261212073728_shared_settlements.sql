-- Payment reporting never invokes a payment provider. Only the recipient can confirm receipt.
create table private.personal_settlements(
  id uuid primary key default gen_random_uuid(), group_id uuid not null references public.personal_groups,
  from_member uuid not null references public.personal_group_members, to_member uuid not null references public.personal_group_members,
  amount bigint not null check(amount between 1 and 1000000000), check(from_member<>to_member),
  status text not null default 'pending' check(status in ('pending','confirmed','declined','cancelled')),
  reported_at timestamptz not null default now(), answered_at timestamptz
);
create unique index one_pending_personal_payment on private.personal_settlements(group_id,from_member,to_member) where status='pending';
create index personal_settlements_group on private.personal_settlements(group_id);
create table private.personal_payment_preferences(
  profile_id uuid primary key references public.profiles, share_qr boolean not null default false
);
alter table private.personal_settlements enable row level security;
alter table private.personal_payment_preferences enable row level security;
revoke all on private.personal_settlements,private.personal_payment_preferences from public,anon,authenticated,service_role;
grant select,insert on private.personal_settlements,private.personal_payment_preferences to service_role;
grant update(status,answered_at) on private.personal_settlements to service_role;
grant update(share_qr) on private.personal_payment_preferences to service_role;

-- The overlap of sorted debtor and creditor intervals is the existing largest-balance-first simplification.
create function private.personal_transfer_plan(gid uuid) returns table(debtor uuid,creditor uuid,amount bigint)
language sql stable security invoker set search_path='' as $$
  with movements as (
    select (e.entry->>'paidById')::uuid id,(e.entry->>'amount')::bigint delta from private.current_personal_expenses e where e.group_id=gid
    union all select (s->>'memberId')::uuid,-(s->>'amount')::bigint from private.current_personal_expenses e cross join lateral jsonb_array_elements(e.entry->'shares') s where e.group_id=gid
    union all select from_member,amount from private.personal_settlements where group_id=gid and status='confirmed'
    union all select to_member,-amount from private.personal_settlements where group_id=gid and status='confirmed'
  ), nets as (
    select m.id,m.joined_at,sum(v.delta) net from movements v join public.personal_group_members m on m.id=v.id and m.group_id=gid group by m.id,m.joined_at
  ), intervals as (
    select id,net,sum(abs(net)) over(partition by (net>0) order by abs(net) desc,joined_at,id rows unbounded preceding) finish from nets where net<>0
  )
  select d.id,c.id,(least(d.finish,c.finish)-greatest(d.finish+d.net,c.finish-c.net))::bigint from intervals d cross join intervals c
    where d.net<0 and c.net>0 and least(d.finish,c.finish)>greatest(d.finish+d.net,c.finish-c.net)
$$;
revoke all on function private.personal_transfer_plan(uuid) from public,anon,authenticated;
grant execute on function private.personal_transfer_plan(uuid) to service_role;

create function public.personal_settlement_request(clerk_user text, command jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
  gid uuid:=(command->>'groupId')::uuid; action text:=command->>'action'; aid uuid; member uuid; other uuid;
  quantity bigint; owing bigint; ver bigint; req uuid; prior private.personal_group_requests%rowtype;
  payment private.personal_settlements%rowtype; result jsonb; recipient public.profiles%rowtype;
begin
  select m.id,p.id into member,aid from public.personal_group_members m join public.profiles p on p.id=m.profile_id where p.clerk_user_id=clerk_user and m.group_id=gid;
  if member is null then raise insufficient_privilege; end if;
  if action='ledger' then
    perform 1 from public.personal_groups where id=gid for share;
    return public.personal_ledger_request(clerk_user,command) || jsonb_build_object(
      'shareQr',coalesce((select share_qr from private.personal_payment_preferences where profile_id=aid),false),
      'settlements',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'fromId',p.from_member,'toId',p.to_member,'amount',p.amount,'status',p.status) order by p.reported_at,p.id)
        from private.personal_settlements p where p.group_id=gid),'[]'::jsonb));
  end if;
  if action not in ('shareQr','recipientQr','reportPayment','answerPayment') or action is null then raise invalid_parameter_value; end if;
  if action<>'recipientQr' then
    req:=(command->>'requestId')::uuid;if req is null then raise invalid_parameter_value;end if;
    perform pg_advisory_xact_lock(hashtextextended(aid::text||req::text,0));
    select * into prior from private.personal_group_requests r where r.actor=aid and r.request_id=req;
    if found then
      if prior.command<>command then raise unique_violation;end if;
      return prior.result;
    end if;
  end if;
  select version into ver from public.personal_groups where id=gid for update;
  if (command->>'version')::bigint is distinct from ver then raise serialization_failure;end if;
  result:=jsonb_build_object('groupId',gid);
  if action='shareQr' then
    if jsonb_typeof(command->'enabled') is distinct from 'boolean' then raise invalid_parameter_value;end if;
    insert into private.personal_payment_preferences(profile_id,share_qr) values(aid,(command->>'enabled')::boolean)
      on conflict(profile_id) do update set share_qr=excluded.share_qr;
  elsif action in ('recipientQr','reportPayment') then
    quantity:=(command->>'amount')::bigint;other:=(command->>'toId')::uuid;
    select t.amount into owing from private.personal_transfer_plan(gid) t where t.debtor=member and t.creditor=other;
    if owing is null or quantity is null or quantity not between 1 and least(owing,1000000000) then raise invalid_parameter_value;end if;
    if action='recipientQr' then
      select p.* into recipient from public.personal_group_members m join public.profiles p on p.id=m.profile_id
        join private.personal_payment_preferences o on o.profile_id=p.id and o.share_qr where m.id=other and m.group_id=gid;
      if recipient.upi_ciphertext is null then return jsonb_build_object('recipient',null);end if;
      return jsonb_build_object('recipient',jsonb_build_object('id',recipient.id,'handle',recipient.handle,
        'ciphertext',recipient.upi_ciphertext,'iv',recipient.upi_iv,'keyVersion',recipient.upi_key_version));
    end if;
    insert into private.personal_settlements(group_id,from_member,to_member,amount) values(gid,member,other,quantity);
  else
    select * into payment from private.personal_settlements where id=(command->>'paymentId')::uuid and group_id=gid for update;
    if not found then raise insufficient_privilege;end if;
    if command->>'decision'='cancel' then
      if member<>payment.from_member then raise insufficient_privilege;end if;
    elsif command->>'decision' in ('confirm','decline') then
      if member<>payment.to_member then raise insufficient_privilege;end if;
    else raise invalid_parameter_value;end if;
    if payment.status<>'pending' then raise serialization_failure;end if;
    if command->>'decision'='confirm' then
      select t.amount into owing from private.personal_transfer_plan(gid) t where t.debtor=payment.from_member and t.creditor=payment.to_member;
      if owing is null or payment.amount>owing then raise serialization_failure;end if;
    end if;
    update private.personal_settlements set status=case command->>'decision' when 'confirm' then 'confirmed' when 'cancel' then 'cancelled' else 'declined' end,
      answered_at=now() where id=payment.id;
  end if;
  if action<>'shareQr' then update public.personal_groups set version=version+1 where id=gid;end if;
  insert into private.personal_group_requests(actor,request_id,command,result) values(aid,req,command,result);
  return result;
end $$;
revoke all on function public.personal_settlement_request(text,jsonb) from public,anon,authenticated;
grant execute on function public.personal_settlement_request(text,jsonb) to service_role;
