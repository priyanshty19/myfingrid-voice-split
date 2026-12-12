-- Isolated, rolled-back fixtures. Group creation and acceptance use the real membership RPC.
begin;
select * from public.profile_update('user_FinaleA','Priyansh','finale_a');
select * from public.profile_update('user_FinaleB','Piyush','finale_b');
select * from public.profile_update('user_FinaleC','Shivam','finale_c');
set local role service_role;
do $test$
declare gid uuid; a uuid; b uuid; c uuid; invitation record; result jsonb; cmd jsonb; items jsonb; v bigint; refused boolean:=false;
begin
  if has_function_privilege('authenticated','public.personal_ledger_request(text,jsonb)','execute') or has_table_privilege('anon','private.personal_expense_revisions','select') then raise exception 'Ledger grants';end if;
  select (public.personal_groups_request('user_FinaleA',jsonb_build_object('action','create','name','Finale fixture','requestId',gen_random_uuid(),'invitees',
    (select jsonb_agg(jsonb_build_object('id',id,'handle',handle)) from public.profiles where clerk_user_id in ('user_FinaleB','user_FinaleC'))))->>'groupId')::uuid into gid;
  begin perform public.personal_ledger_request('user_FinaleB',jsonb_build_object('action','ledger','groupId',gid)); exception when insufficient_privilege then refused:=true;end;
  if not refused then raise exception 'Pending access';end if;
  for invitation in select i.*,p.clerk_user_id from public.personal_group_invites i join public.profiles p on p.id=i.invited_profile_id where i.group_id=gid loop
    perform public.personal_groups_request(invitation.clerk_user_id,jsonb_build_object('action','respond','inviteId',invitation.id,'version',invitation.version,'decision','accept','requestId',gen_random_uuid()));
  end loop;
  select m.id into a from public.personal_group_members m join public.profiles p on p.id=m.profile_id where m.group_id=gid and p.handle='finale_a';
  select m.id into b from public.personal_group_members m join public.profiles p on p.id=m.profile_id where m.group_id=gid and p.handle='finale_b';
  select m.id into c from public.personal_group_members m join public.profiles p on p.id=m.profile_id where m.group_id=gid and p.handle='finale_c';
  select version into v from public.personal_groups where id=gid;
  items:=jsonb_build_array(jsonb_build_object('description','Dinner','amount',90000,'paidById',a,'date','2026-12-12','participants',jsonb_build_array(a,b,c),'shares',jsonb_build_array(
    jsonb_build_object('memberId',a,'amount',30000),jsonb_build_object('memberId',b,'amount',30000),jsonb_build_object('memberId',c,'amount',30000))),
    jsonb_build_object('description','Repairs','amount',50000,'paidById',b,'date','2026-12-12','participants',jsonb_build_array(b,c),'shares',jsonb_build_array(
    jsonb_build_object('memberId',b,'amount',25000),jsonb_build_object('memberId',c,'amount',25000))));
  cmd:=jsonb_build_object('action','saveExpenses','groupId',gid,'requestId',gen_random_uuid(),'version',v,'items',items);
  refused:=false;begin perform public.personal_ledger_request('user_FinaleA',jsonb_set(cmd,'{items,1,paidById}',to_jsonb(gen_random_uuid()))); exception when invalid_parameter_value then refused:=true;end;
  if not refused or exists(select 1 from private.current_personal_expenses where group_id=gid) then raise exception 'Partial batch';end if;
  result:=public.personal_ledger_request('user_FinaleA',cmd);
  if public.personal_ledger_request('user_FinaleA',cmd)<>result then raise exception 'Duplicate retry';end if;
  refused:=false;begin perform public.personal_ledger_request('user_FinaleA',cmd||jsonb_build_object('requestId',gen_random_uuid())); exception when serialization_failure then refused:=true;end;
  if not refused then raise exception 'Stale write';end if;
  result:=public.personal_ledger_request('user_FinaleC',jsonb_build_object('action','ledger','groupId',gid));
  if jsonb_array_length(result->'expenses')<>2 or (result->'group'->>'version')::bigint<>v+1 then raise exception 'Other account missing entries';end if;
  -- SETTLEMENT_CHECKS
end $test$;
rollback;
