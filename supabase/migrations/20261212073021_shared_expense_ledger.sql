-- Immutable revisions keep both the original author and every correction.
create table private.personal_expense_revisions (
  group_id uuid not null references public.personal_groups,
  expense_id uuid not null,
  revision integer not null check (revision > 0),
  author uuid not null references public.profiles,
  editor uuid not null references public.profiles,
  entry jsonb not null,
  saved_at timestamptz not null default now(),
  primary key (group_id, expense_id, revision)
);
alter table private.personal_expense_revisions enable row level security;
revoke all on private.personal_expense_revisions from public, anon, authenticated, service_role;
grant select,insert on private.personal_expense_revisions to service_role;

create view private.current_personal_expenses with (security_invoker=true) as
  select distinct on (group_id,expense_id) * from private.personal_expense_revisions
  order by group_id,expense_id,revision desc;
revoke all on private.current_personal_expenses from public,anon,authenticated,service_role;
grant select on private.current_personal_expenses to service_role;

create function public.personal_ledger_request(clerk_user text, command jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
  gid uuid := (command->>'groupId')::uuid;
  v_actor uuid; ver bigint; req uuid; prior private.personal_group_requests%rowtype;
  old private.personal_expense_revisions%rowtype; item jsonb; eid uuid; result jsonb; n integer;
begin
  select p.id into v_actor from public.profiles p join public.personal_group_members m on m.profile_id=p.id
    where p.clerk_user_id=clerk_user and m.group_id=gid;
  if v_actor is null then raise insufficient_privilege; end if;
  if command->>'action'='ledger' then
    return (select jsonb_build_object('group',private.personal_group_view(gid),
      'expenses',coalesce(jsonb_agg(e.entry || jsonb_build_object('id',e.expense_id,'revision',e.revision,
        'createdBy',e.author,'updatedBy',e.editor) order by e.saved_at,e.expense_id) filter(where e.expense_id is not null),'[]'::jsonb))
      from private.current_personal_expenses e where e.group_id=gid);
  end if;
  if command->>'action' is distinct from 'saveExpenses' then raise invalid_parameter_value; end if;
  req := (command->>'requestId')::uuid;
  if req is null then raise invalid_parameter_value; end if;
  perform pg_advisory_xact_lock(hashtextextended(v_actor::text||req::text,0));
  select * into prior from private.personal_group_requests r where r.actor=v_actor and r.request_id=req;
  if found then
    if prior.command<>command then raise unique_violation; end if;
    return prior.result;
  end if;
  select version into ver from public.personal_groups where id=gid for update;
  if ver is distinct from (command->>'version')::bigint then raise serialization_failure; end if;
  if jsonb_typeof(command->'items') is distinct from 'array' or jsonb_array_length(command->'items') not between 1 and 10 then raise invalid_parameter_value; end if;
  if (select count(*) from private.personal_expense_revisions where group_id=gid)+jsonb_array_length(command->'items')>10000 then raise program_limit_exceeded; end if;
  for item in select value from jsonb_array_elements(command->'items') loop
    n:=jsonb_array_length(item->'shares');
    if n is null or n not between 1 and 20 or jsonb_array_length(item->'participants')<>n
      or coalesce(length(btrim(item->>'description')),0) not between 1 and 120
      or coalesce((item->>'amount')::bigint,0) not between 1 and 1000000000
      or not exists(select 1 from public.personal_group_members where group_id=gid and id=(item->>'paidById')::uuid)
      or exists(select 1 from jsonb_array_elements(item->'shares') with ordinality s(v,k)
        where not exists(select 1 from public.personal_group_members where group_id=gid and id=(s.v->>'memberId')::uuid)
          or (item->'participants'->>((k-1)::int)) is distinct from s.v->>'memberId' or coalesce((s.v->>'amount')::bigint,-1)<0)
      or (select count(distinct v->>'memberId') from jsonb_array_elements(item->'shares') v)<>n
      or (select sum((v->>'amount')::bigint) from jsonb_array_elements(item->'shares') v) is distinct from (item->>'amount')::bigint
    then raise invalid_parameter_value; end if;
    eid:=coalesce((item->>'editId')::uuid,gen_random_uuid());
    select * into old from private.current_personal_expenses where group_id=gid and expense_id=eid;
    if item ? 'editId' and (not found or old.revision is distinct from (item->>'baseVersion')::integer) then raise serialization_failure; end if;
    insert into private.personal_expense_revisions(group_id,expense_id,revision,author,editor,entry)
      values(gid,eid,coalesce(old.revision,0)+1,coalesce(old.author,v_actor),v_actor,item-'editId'-'baseVersion');
  end loop;
  update public.personal_groups set version=version+1 where id=gid;
  result:=jsonb_build_object('groupId',gid,'version',ver+1);
  insert into private.personal_group_requests(actor,request_id,command,result) values(v_actor,req,command,result);
  return result;
end $$;
revoke all on function public.personal_ledger_request(text,jsonb) from public,anon,authenticated;
grant execute on function public.personal_ledger_request(text,jsonb) to service_role;
