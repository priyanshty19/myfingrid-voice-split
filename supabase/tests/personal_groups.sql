-- Fictional accounts only; all rows roll back. Run after profiles + shared_personal_groups migrations.
begin;
select * from public.profile_update('user_SharedA','Asha Iyer','shared_asha');
select * from public.profile_update('user_SharedB','Kabir Das','shared_kabir');
select * from public.profile_update('user_SharedC','Priya Sen','shared_priya');
set local role service_role;
do $$
declare a uuid; b uuid; c uuid; g uuid; inv uuid; body jsonb; result jsonb; v bigint; refused boolean; saved_count bigint; many jsonb:='[]'::jsonb; limit_person uuid; full_group uuid;
begin
  if has_table_privilege('service_role','public.personal_group_events','UPDATE,DELETE') or has_table_privilege('service_role','private.personal_group_requests','UPDATE,DELETE') then raise exception 'Audit history can be rewritten';end if;
  select id into a from public.profiles where clerk_user_id='user_SharedA';
  select id into b from public.profiles where clerk_user_id='user_SharedB';
  select id into c from public.profiles where clerk_user_id='user_SharedC';
  result:=public.personal_groups_request('user_SharedA','{"action":"lookup","handle":"shared_kabir"}');
  if result->'person'->>'id'<>b::text or (select count(*) from jsonb_object_keys(result->'person'))<>3 then raise exception 'Lookup shape'; end if;
  body:=jsonb_build_object('action','create','name','Goa Trip','requestId',gen_random_uuid(),'invitees',jsonb_build_array(jsonb_build_object('id',b,'handle','shared_kabir')));
  result:=public.personal_groups_request('user_SharedA',body);g:=(result->>'groupId')::uuid;
  if public.personal_groups_request('user_SharedA',body)<>result then raise exception 'Retry not idempotent'; end if;
  refused:=false;begin perform public.personal_groups_request('user_SharedA',body||'{"name":"different"}');exception when unique_violation then refused:=true;end;
  if not refused then raise exception 'Changed request reused'; end if;
  if (select count(*) from public.personal_group_members where group_id=g)<>1 then raise exception 'Pending invite became member'; end if;
  result:=public.personal_groups_request('user_SharedB','{"action":"list"}');
  if jsonb_array_length(result->'groups')<>0 or jsonb_array_length(result->'invitations')<>1 then raise exception 'Pending visibility'; end if;
  if jsonb_array_length(public.personal_groups_request('user_SharedC','{"action":"list"}')->'invitations')<>0 then raise exception 'Stranger saw invitation'; end if;
  select id,version into inv,v from public.personal_group_invites where group_id=g and invited_profile_id=b;
  refused:=false;begin perform public.personal_groups_request('user_SharedC',jsonb_build_object('action','respond','inviteId',inv,'version',v,'decision','accept','requestId',gen_random_uuid()));exception when insufficient_privilege then refused:=true;end;
  if not refused then raise exception 'Stranger accepted'; end if;
  refused:=false;begin perform public.personal_groups_request('user_SharedB',jsonb_build_object('action','invite','groupId',g,'version',2,'requestId',gen_random_uuid(),'invitees',jsonb_build_array(jsonb_build_object('id',c,'handle','shared_priya'))));exception when insufficient_privilege then refused:=true;end;
  if not refused then raise exception 'Pending member invited'; end if;
  body:=jsonb_build_object('action','respond','inviteId',inv,'version',v,'decision','accept','requestId',gen_random_uuid());
  perform public.personal_groups_request('user_SharedB',body);perform public.personal_groups_request('user_SharedB',body);
  if (select count(*) from public.personal_group_members where group_id=g)<>2 then raise exception 'Accept missing or duplicated'; end if;
  if jsonb_array_length(public.personal_groups_request('user_SharedB','{"action":"list"}')->'groups')<>1 then raise exception 'Accepted group missing on account'; end if;
  select version into v from public.personal_groups where id=g;
  refused:=false;begin perform public.personal_groups_request('user_SharedB',jsonb_build_object('action','invite','groupId',g,'version',v-1,'requestId',gen_random_uuid(),'invitees',jsonb_build_array(jsonb_build_object('id',c,'handle','shared_priya'))));exception when serialization_failure then refused:=true;end;
  if not refused then raise exception 'Stale invite saved'; end if;
  body:=jsonb_build_object('action','invite','groupId',g,'version',v,'requestId',gen_random_uuid(),'invitees',jsonb_build_array(jsonb_build_object('id',c,'handle','shared_priya')));
  perform public.personal_groups_request('user_SharedB',body);
  select id,version into inv,v from public.personal_group_invites where group_id=g and invited_profile_id=c;
  perform public.personal_groups_request('user_SharedC',jsonb_build_object('action','respond','inviteId',inv,'version',v,'decision','decline','requestId',gen_random_uuid()));
  if exists(select 1 from public.personal_group_members where group_id=g and profile_id=c) then raise exception 'Decline granted access'; end if;
  -- A username can change without changing an accepted membership's stable account link.
  if (select count(*) from public.personal_group_events where group_id=g)<>5 then raise exception 'Audit events duplicated or missing'; end if;
  select count(*) into saved_count from public.personal_groups;
  refused:=false;begin perform public.personal_groups_request('user_SharedA',jsonb_build_object('action','create','name','Atomic failure','requestId',gen_random_uuid(),'invitees',jsonb_build_array(jsonb_build_object('id',b,'handle','wrong_handle'))));exception when serialization_failure then refused:=true;end;
  if not refused or (select count(*) from public.personal_groups)<>saved_count then raise exception 'Failed creation wrote a partial group'; end if;
  -- A handle change keeps the accepted account/member id and invalidates an old target review.
  perform public.profile_update('user_SharedB',null,'shared_kabir_new');
  if not exists(select 1 from public.personal_group_members where group_id=g and profile_id=b) then raise exception 'Handle change lost membership';end if;
  select version into v from public.personal_groups where id=g;
  perform public.personal_groups_request('user_SharedA',jsonb_build_object('action','invite','groupId',g,'version',v,'requestId',gen_random_uuid(),'invitees',jsonb_build_array(jsonb_build_object('id',c,'handle','shared_priya'))));
  select id into inv from public.personal_group_invites where group_id=g and invited_profile_id=c and status='pending';
  select version into v from public.personal_groups where id=g;
  -- The owner may revoke another member's invitation, and revocation prevents acceptance.
  perform public.personal_groups_request('user_SharedA',jsonb_build_object('action','revoke','groupId',g,'inviteId',inv,'version',v,'requestId',gen_random_uuid()));
  refused:=false;begin perform public.personal_groups_request('user_SharedC',jsonb_build_object('action','respond','inviteId',inv,'version',1,'decision','accept','requestId',gen_random_uuid()));exception when serialization_failure then refused:=true;end;
  if not refused then raise exception 'Revoked invitation accepted';end if;
  select version into v from public.personal_groups where id=g;
  perform public.personal_groups_request('user_SharedA',jsonb_build_object('action','invite','groupId',g,'version',v,'requestId',gen_random_uuid(),'invitees',jsonb_build_array(jsonb_build_object('id',c,'handle','shared_priya'))));
  select id into inv from public.personal_group_invites where group_id=g and invited_profile_id=c and status='pending';
  update public.personal_group_invites set expires_at=now()-interval '1 second' where id=inv;
  refused:=false;begin perform public.personal_groups_request('user_SharedC',jsonb_build_object('action','respond','inviteId',inv,'version',1,'decision','accept','requestId',gen_random_uuid()));exception when serialization_failure then refused:=true;end;
  if not refused then raise exception 'Expired invitation accepted';end if;
  -- Pending seats count toward the twenty-person group limit.
  for n in 1..19 loop
    select id into limit_person from public.profile_update('user_SharedLimit'||n::text,null,'shared_limit_'||n::text);
    many:=many||jsonb_build_array(jsonb_build_object('id',limit_person,'handle','shared_limit_'||n::text));
  end loop;
  result:=public.personal_groups_request('user_SharedA',jsonb_build_object('action','create','name','Full group','requestId',gen_random_uuid(),'invitees',many));full_group:=(result->>'groupId')::uuid;
  refused:=false;begin perform public.personal_groups_request('user_SharedA',jsonb_build_object('action','invite','groupId',full_group,'version',2,'requestId',gen_random_uuid(),'invitees',jsonb_build_array(jsonb_build_object('id',c,'handle','shared_priya'))));exception when program_limit_exceeded then refused:=true;end;
  if not refused then raise exception 'Group limit ignored pending seats';end if;
  -- Exact lookups (including misses) have a durable per-account quota.
  for n in 1..29 loop perform public.personal_groups_request('user_SharedA','{"action":"lookup","handle":"no_such_person"}');end loop;
  refused:=false;begin perform public.personal_groups_request('user_SharedA','{"action":"lookup","handle":"no_such_person"}');exception when program_limit_exceeded then refused:=true;end;
  if not refused then raise exception 'Lookup not limited'; end if;
end $$;
reset role;
set local role authenticated;
do $$declare refused boolean:=false;begin
  begin perform public.personal_groups_request('user_SharedA','{"action":"list"}');exception when insufficient_privilege then refused:=true;end;
  if not refused then raise exception 'Browser called actor RPC';end if;
  refused:=false;begin perform 1 from public.personal_groups;exception when insufficient_privilege then refused:=true;end;
  if not refused then raise exception 'Browser read shared tables';end if;
end $$;
reset role;
set local role anon;
do $$declare refused boolean:=false;begin
  begin perform private.personal_group_view(gen_random_uuid());exception when insufficient_privilege then refused:=true;end;
  if not refused then raise exception 'Anon called projection';end if;
end $$;
rollback;
