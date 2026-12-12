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
  result:=public.personal_account_overview('user_FinaleB');
  if result->'positions'<>'{}'::jsonb or result->'activity'<>'[]'::jsonb then raise exception 'Pending user received financial activity';end if;
  if has_function_privilege('anon','public.personal_account_overview(text)','execute') or has_function_privilege('authenticated','public.personal_account_overview(text)','execute') then raise exception 'Public account overview grants';end if;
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
  if has_function_privilege('anon','public.personal_settlement_request(text,jsonb)','execute') or has_table_privilege('authenticated','private.personal_settlements','select') then raise exception 'Public payment grants';end if;
  v:=v+1;
  if (select amount from private.personal_transfer_plan(gid) where debtor=b and creditor=a) is distinct from 5000::bigint then raise exception 'Piyush owes 50';end if;
  if (select amount from private.personal_transfer_plan(gid) where debtor=c and creditor=a) is distinct from 55000::bigint then raise exception 'Shivam owes 550';end if;
  cmd:=jsonb_build_object('action','recipientQr','groupId',gid,'version',v,'toId',a,'amount',5000);
  if public.personal_settlement_request('user_FinaleB',cmd)->'recipient'<>'null'::jsonb then raise exception 'Default private QR';end if;
  perform public.profile_upi_set('user_FinaleA',(select id from public.profiles where handle='finale_a'),'fictional_ciphertext','abcdefghijklmnop',1::smallint);
  if public.personal_settlement_request('user_FinaleB',cmd)->'recipient'<>'null'::jsonb then raise exception 'Saving UPI opted in';end if;
  perform public.personal_settlement_request('user_FinaleA',jsonb_build_object('action','shareQr','groupId',gid,'version',v,'requestId',gen_random_uuid(),'enabled',true));
  if public.personal_settlement_request('user_FinaleB',cmd)->'recipient'->>'handle' is distinct from 'finale_a' then raise exception 'Opted-in recipient unavailable';end if;
  refused:=false;begin perform public.personal_settlement_request('user_FinaleA',cmd||jsonb_build_object('toId',b));exception when invalid_parameter_value then refused:=true;end;
  if not refused then raise exception 'Unrelated QR';end if;
  cmd:=cmd||jsonb_build_object('action','reportPayment','requestId',gen_random_uuid());
  refused:=false;begin perform public.personal_settlement_request('user_FinaleB',cmd||jsonb_build_object('amount',5001)); exception when invalid_parameter_value then refused:=true;end;
  if not refused then raise exception 'Overpaid';end if;
  perform public.personal_settlement_request('user_FinaleB',cmd);perform public.personal_settlement_request('user_FinaleB',cmd);
  if (select count(*) from private.personal_settlements where group_id=gid)<>1 or (select amount from private.personal_transfer_plan(gid) where debtor=b and creditor=a)<>5000 then raise exception 'Report changed balances or duplicated';end if;
  result:=public.personal_account_overview('user_FinaleA');
  if (result->'positions'->gid::text->>'net')::bigint is distinct from 60000::bigint or (result->'positions'->gid::text->>'pending')::int is distinct from 1
     or jsonb_array_length(result->'activity')<>3 then raise exception 'Incorrect pending account overview';end if;
  cmd:=jsonb_build_object('action','answerPayment','groupId',gid,'version',v+1,'requestId',gen_random_uuid(),'paymentId',(select id from private.personal_settlements where group_id=gid),'decision','confirm');
  refused:=false;begin perform public.personal_settlement_request('user_FinaleB',cmd);exception when insufficient_privilege then refused:=true;end;
  if not refused then raise exception 'Debtor confirmed receipt';end if;
  perform public.personal_settlement_request('user_FinaleA',cmd);perform public.personal_settlement_request('user_FinaleA',cmd);
  if exists(select 1 from private.personal_transfer_plan(gid) where debtor=b) or (select amount from private.personal_transfer_plan(gid) where debtor=c and creditor=a) is distinct from 55000::bigint then raise exception 'Confirmed net mismatch';end if;
  result:=public.personal_settlement_request('user_FinaleC',jsonb_build_object('action','ledger','groupId',gid));
  if jsonb_array_length(result->'settlements')<>1 or result->'settlements'->0->>'status'<>'confirmed' or result::text like '%ciphertext%' then raise exception 'Client projection';end if;

  result:=public.personal_account_overview('user_FinaleA');
  if (result->'positions'->gid::text->>'net')::bigint is distinct from 55000::bigint or (result->'positions'->gid::text->>'pending')::int is distinct from 0 then raise exception 'Incorrect confirmed account overview';end if;
end $test$;
rollback;
