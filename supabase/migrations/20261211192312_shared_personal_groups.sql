-- Account-owned Personal groups, independent of device/anonymous ledgers and Business shops.
-- Only the Clerk-verifying server may call this RPC; it supplies the actor, never the browser.
create schema if not exists private;
create table public.personal_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60 and name !~ '[<>[:cntrl:]]'),
  owner_profile_id uuid not null references public.profiles(id),
  version bigint not null default 1 check (version > 0),
  created_at timestamptz not null default now()
);
create table public.personal_group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.personal_groups(id),
  profile_id uuid not null references public.profiles(id),
  joined_at timestamptz not null default now(),
  unique(group_id,profile_id)
);
create index personal_members_profile on public.personal_group_members(profile_id,group_id);
create table public.personal_group_invites (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.personal_groups(id),
  invited_profile_id uuid not null references public.profiles(id),
  invited_by uuid not null references public.profiles(id),
  status text not null default 'pending' check(status in ('pending','accepted','declined','revoked')),
  version bigint not null default 1,
  expires_at timestamptz not null default (now()+interval '7 days'),
  created_at timestamptz not null default now(),
  check(invited_profile_id<>invited_by)
);
create unique index personal_pending_invite on public.personal_group_invites(group_id,invited_profile_id) where status='pending';
create index personal_incoming on public.personal_group_invites(invited_profile_id,status,expires_at);
create table private.personal_group_requests (
  actor uuid not null references public.profiles(id), request_id uuid not null,
  command jsonb not null, result jsonb not null, created_at timestamptz not null default now(),
  primary key(actor,request_id)
);
create table private.personal_group_limits (
  actor uuid not null references public.profiles(id), bucket timestamptz not null, kind text not null,
  uses integer not null check(uses>0), primary key(actor,bucket,kind)
);
create table public.personal_group_events (
  id uuid primary key default gen_random_uuid(), group_id uuid not null references public.personal_groups(id),
  actor_profile_id uuid not null references public.profiles(id),
  kind text not null check(kind in ('created','invited','accepted','declined','revoked')),
  entity_id uuid not null, request_id uuid not null, created_at timestamptz not null default now()
);
alter table public.personal_groups enable row level security;
alter table public.personal_group_members enable row level security;
alter table public.personal_group_invites enable row level security;
alter table public.personal_group_events enable row level security;
alter table private.personal_group_requests enable row level security;
alter table private.personal_group_limits enable row level security;
revoke all on public.personal_groups,public.personal_group_members,public.personal_group_invites,public.personal_group_events from public,anon,authenticated;
revoke all on private.personal_group_requests,private.personal_group_limits from public,anon,authenticated;
revoke all on public.personal_groups,public.personal_group_members,public.personal_group_invites,public.personal_group_events,private.personal_group_requests,private.personal_group_limits from service_role;
grant usage on schema private to service_role;
grant select on public.profiles to service_role;
grant select,insert,update on public.personal_groups,public.personal_group_members,public.personal_group_invites to service_role;
grant select,insert on public.personal_group_events,private.personal_group_requests to service_role;
grant select,insert,update,delete on private.personal_group_limits to service_role;

-- Pure projection; called only after the main RPC checks active membership or invitation rights.
create function private.personal_group_view(target uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
  select jsonb_build_object('id',g.id,'name',g.name,'ownerId',g.owner_profile_id,'version',g.version,
    'members',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'profileId',p.id,'handle',p.handle,'displayName',p.display_name) order by m.joined_at,m.id)
      from public.personal_group_members m join public.profiles p on p.id=m.profile_id where m.group_id=g.id),'[]'::jsonb),
    'invites',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'profileId',p.id,'handle',p.handle,'displayName',p.display_name,'invitedBy',i.invited_by,'version',i.version,'expiresAt',i.expires_at) order by i.created_at,i.id)
      from public.personal_group_invites i join public.profiles p on p.id=i.invited_profile_id where i.group_id=g.id and i.status='pending' and i.expires_at>now()),'[]'::jsonb))
  from public.personal_groups g where g.id=target;
$$;
revoke all on function private.personal_group_view(uuid) from public,anon,authenticated;
grant execute on function private.personal_group_view(uuid) to service_role;

create function public.personal_groups_request(clerk_user text, command jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
  v_actor uuid; actor_handle text; operation text:=command->>'action'; result jsonb;
  request uuid; target uuid; invite uuid; expected bigint; g public.personal_groups%rowtype;
  incoming public.personal_group_invites%rowtype; previous private.personal_group_requests%rowtype;
  item jsonb; person uuid; person_handle text; used integer; v_kind text; v_bucket timestamptz:=date_trunc('minute',now());
  invitees jsonb:=command->'invitees'; event_kind text;
begin
  select p.id,p.handle into v_actor,actor_handle from public.profiles p where p.clerk_user_id=clerk_user;
  if v_actor is null or actor_handle is null then raise exception 'Complete your profile' using errcode='42501'; end if;
  if jsonb_typeof(command)<>'object' then raise exception 'Invalid command' using errcode='22023'; end if;
  if operation='list' then
    return jsonb_build_object('groups',coalesce((select jsonb_agg(private.personal_group_view(x.id) order by x.created_at desc,x.id)
      from public.personal_groups x join public.personal_group_members m on m.group_id=x.id where m.profile_id=v_actor),'[]'::jsonb),
      'invitations',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'groupId',gx.id,'groupName',gx.name,'version',i.version,'expiresAt',i.expires_at,
        'inviterHandle',p.handle,'members',(private.personal_group_view(gx.id)->'members')) order by i.created_at desc,i.id)
        from public.personal_group_invites i join public.personal_groups gx on gx.id=i.group_id join public.profiles p on p.id=i.invited_by
        where i.invited_profile_id=v_actor and i.status='pending' and i.expires_at>now()),'[]'::jsonb));
  end if;
  if operation not in ('lookup','create','invite','respond','revoke') then raise exception 'Invalid action' using errcode='22023'; end if;
  if operation<>'lookup' then
    request:=(command->>'requestId')::uuid;
    if request is null then raise exception 'Request required' using errcode='22023'; end if;
    -- Same v_actor+request serializes duplicate events without blocking unrelated accounts.
    perform pg_advisory_xact_lock(hashtextextended(v_actor::text||request::text,0));
    select * into previous from private.personal_group_requests r where r.actor=v_actor and r.request_id=request;
    if found then
      if previous.command<>command then raise exception 'Reused request' using errcode='23505'; end if;
      return previous.result;
    end if;
  end if;
  v_kind:=case when operation='lookup' then 'lookup' else 'write' end;
  insert into private.personal_group_limits as limits(actor,bucket,kind,uses) values(v_actor,v_bucket,v_kind,1)
    on conflict(actor,bucket,kind) do update set uses=limits.uses+1 returning uses into used;
  if used>(case when v_kind='lookup' then 30 else 20 end) then raise exception 'Rate limit' using errcode='54000'; end if;
  delete from private.personal_group_limits l where l.actor=v_actor and l.bucket<now()-interval '1 day';
  if operation='lookup' then
    if command->>'handle' !~ '^[a-z0-9_]{3,20}$' then raise exception 'Invalid handle' using errcode='22023'; end if;
    select jsonb_build_object('id',p.id,'handle',p.handle,'displayName',p.display_name) into result from public.profiles p where p.handle=command->>'handle';
    return jsonb_build_object('person',result);
  end if;
  if operation in ('create','invite') then
    if jsonb_typeof(invitees) is distinct from 'array' or jsonb_array_length(invitees)>19 or (operation='invite' and jsonb_array_length(invitees)=0) then raise exception 'Invalid people' using errcode='22023'; end if;
    if (select count(distinct x->>'id') from jsonb_array_elements(invitees) x)<>jsonb_array_length(invitees) then raise exception 'Duplicate people' using errcode='22023'; end if;
    if operation='create' then
      if command->>'name' is null or char_length(btrim(command->>'name')) not between 1 and 60 or command->>'name' ~ '[<>[:cntrl:]]' then raise exception 'Invalid name' using errcode='22023'; end if;
      perform pg_advisory_xact_lock(hashtextextended('personal-owner:'||v_actor::text,0));
      if (select count(*) from public.personal_group_members where profile_id=v_actor)>=100 then raise exception 'Group limit' using errcode='54000'; end if;
      insert into public.personal_groups(name,owner_profile_id) values(btrim(command->>'name'),v_actor) returning * into g;
      target:=g.id;
      insert into public.personal_group_members(group_id,profile_id) values(target,v_actor);
      insert into public.personal_group_events(group_id,actor_profile_id,kind,entity_id,request_id) values(target,v_actor,'created',target,request);
    else
      target:=(command->>'groupId')::uuid; expected:=(command->>'version')::bigint;
      select * into g from public.personal_groups where id=target for update;
      if not found or not exists(select 1 from public.personal_group_members where group_id=target and profile_id=v_actor) then raise exception 'Not a member' using errcode='42501'; end if;
      if expected is null or g.version<>expected then raise exception 'Stale group' using errcode='40001'; end if;
    end if;
    -- Expired invites consume no seats and may be invited again under a new request.
    update public.personal_group_invites set status='revoked',version=version+1 where group_id=target and status='pending' and expires_at<=now();
    if (select count(*) from public.personal_group_members where group_id=target)+(select count(*) from public.personal_group_invites where group_id=target and status='pending')+jsonb_array_length(invitees)>20 then raise exception 'Member limit' using errcode='54000'; end if;
    for item in select value from jsonb_array_elements(invitees) order by value->>'id' loop
      person:=(item->>'id')::uuid;
      select handle into person_handle from public.profiles where id=person;
      if person_handle is null then raise exception 'Account unavailable' using errcode='P0002'; end if;
      if person_handle is distinct from item->>'handle' then raise exception 'Username changed' using errcode='40001'; end if;
      if person=v_actor or exists(select 1 from public.personal_group_members where group_id=target and profile_id=person) or exists(select 1 from public.personal_group_invites where group_id=target and invited_profile_id=person and status='pending') then raise exception 'Already a member or invited' using errcode='22023'; end if;
      perform pg_advisory_xact_lock(hashtextextended('personal-invite:'||person::text,0));
      if (select count(*) from public.personal_group_invites where invited_profile_id=person and status='pending' and expires_at>now())>=100 then raise exception 'Invitation limit' using errcode='54000';end if;
      insert into public.personal_group_invites(group_id,invited_profile_id,invited_by) values(target,person,v_actor) returning id into invite;
      insert into public.personal_group_events(group_id,actor_profile_id,kind,entity_id,request_id) values(target,v_actor,'invited',invite,request);
    end loop;
  else
    invite:=(command->>'inviteId')::uuid; expected:=(command->>'version')::bigint;
    select group_id into target from public.personal_group_invites where id=invite;
    select * into g from public.personal_groups where id=target for update;
    select * into incoming from public.personal_group_invites where id=invite for update;
    if incoming.id is null then raise exception 'Invitation unavailable' using errcode='P0002'; end if;
    if operation='respond' then
      if incoming.invited_profile_id<>v_actor then raise exception 'Not your invitation' using errcode='42501'; end if;
      if incoming.version<>expected or expected is null or incoming.status<>'pending' or incoming.expires_at<=now() then raise exception 'Invitation changed' using errcode='40001'; end if;
      if command->>'decision' not in ('accept','decline') or command->>'decision' is null then raise exception 'Invalid response' using errcode='22023'; end if;
      event_kind:=case when command->>'decision'='accept' then 'accepted' else 'declined' end;
      if event_kind='accepted' then
        perform pg_advisory_xact_lock(hashtextextended('personal-owner:'||v_actor::text,0));
        if (select count(*) from public.personal_group_members where profile_id=v_actor)>=100 then raise exception 'Group limit' using errcode='54000'; end if;
        insert into public.personal_group_members(group_id,profile_id) values(target,v_actor);
      end if;
    else
      if target is distinct from (command->>'groupId')::uuid or not exists(select 1 from public.personal_group_members where group_id=target and profile_id=v_actor) then raise exception 'Not a member' using errcode='42501'; end if;
      if incoming.invited_by<>v_actor and g.owner_profile_id<>v_actor then raise exception 'Only inviter or owner' using errcode='42501'; end if;
      if g.version<>expected or expected is null or incoming.status<>'pending' then raise exception 'Invitation changed' using errcode='40001'; end if;
      event_kind:='revoked';
    end if;
    update public.personal_group_invites set status=event_kind,version=version+1 where id=invite;
    insert into public.personal_group_events(group_id,actor_profile_id,kind,entity_id,request_id) values(target,v_actor,event_kind,invite,request);
  end if;
  update public.personal_groups set version=version+1 where id=target;
  result:=jsonb_build_object('groupId',target);
  insert into private.personal_group_requests(actor,request_id,command,result) values(v_actor,request,command,result);
  return result;
end $$;
revoke all on function public.personal_groups_request(text,jsonb) from public,anon,authenticated;
grant execute on function public.personal_groups_request(text,jsonb) to service_role;
