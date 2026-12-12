// Isolated test database only; refuses remote hosts. The caller installs the shared-group and finance migrations in a fresh database.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const run=promisify(execFile),connection=process.env.PERSONAL_TEST_DATABASE_URL;
if(!connection)throw Error('Set PERSONAL_TEST_DATABASE_URL to an isolated loopback Postgres test database.');
let url;try{url=new URL(connection);}catch{throw Error('Personal SQL checks require a valid isolated loopback database URL.');}
if(url.search||url.hash||!['postgres:','postgresql:'].includes(url.protocol)||!['localhost','127.0.0.1','[::1]'].includes(url.hostname))throw Error('Personal SQL checks require an isolated loopback database.');
const sql=async query=>(await run('psql',[connection,'-X','-v','ON_ERROR_STOP=1','-At','-c',query],{maxBuffer:1_000_000})).stdout.trim();
await run('psql',[connection,'-X','-v','ON_ERROR_STOP=1','-f','supabase/tests/personal_groups.sql'],{maxBuffer:1_000_000});
await run('psql',[connection,'-X','-v','ON_ERROR_STOP=1','-f','supabase/tests/shared_finance.sql'],{maxBuffer:1_000_000});
// Distinct transactions deliberately overlap. A lost response/retry must create one group and one membership.
await sql("select id from public.profile_update('user_ConcurrentShared',null,'concurrent_shared');");
const command=JSON.stringify({action:'create',name:'Concurrent fixture',invitees:[],requestId:'55555555-5555-4555-8555-555555555555'});
const duplicate=`begin; set local role service_role; select public.personal_groups_request('user_ConcurrentShared','${command}'::jsonb); select pg_sleep(0.15); commit;`;
try{
  await Promise.all([sql(duplicate),sql(duplicate)]);
  const counts=await sql("select count(*) from public.personal_groups g join public.profiles p on p.id=g.owner_profile_id where p.clerk_user_id='user_ConcurrentShared';");
  if(counts!=='1')throw Error('Concurrent retries wrote duplicate groups.');
  const fixture=JSON.parse(await sql("select json_build_object('groupId',g.id,'version',g.version,'memberId',m.id) from public.personal_groups g join public.personal_group_members m on m.group_id=g.id join public.profiles p on p.id=m.profile_id where p.clerk_user_id='user_ConcurrentShared';"));
  const item={description:'Tea',amount:500,date:'2026-12-12',paidById:fixture.memberId,participants:[fixture.memberId],shares:[{memberId:fixture.memberId,amount:500}]};
  const batch={action:'saveExpenses',groupId:fixture.groupId,requestId:crypto.randomUUID(),version:fixture.version,items:[item,{...item,description:'Snacks'}]};
  const save=`begin; set local role service_role; select public.personal_ledger_request('user_ConcurrentShared','${JSON.stringify(batch)}'::jsonb); select pg_sleep(0.15); commit;`;
  await Promise.all([sql(save),sql(save)]);
  const result=JSON.parse(await sql(`select public.personal_ledger_request('user_ConcurrentShared','${JSON.stringify({action:'ledger',groupId:fixture.groupId})}'::jsonb);`));
  if(result.expenses.length!==2||result.group.version!==fixture.version+1)throw Error('Concurrent retries changed the batch more than once.');
}finally{
  // Fixture-only account in the isolated test DB. Production URLs are refused above.
  await sql("delete from private.personal_expense_revisions where author in (select id from public.profiles where clerk_user_id='user_ConcurrentShared'); delete from public.personal_group_events where actor_profile_id in (select id from public.profiles where clerk_user_id='user_ConcurrentShared'); delete from private.personal_group_requests where actor in (select id from public.profiles where clerk_user_id='user_ConcurrentShared'); delete from private.personal_group_limits where actor in (select id from public.profiles where clerk_user_id='user_ConcurrentShared'); delete from public.personal_group_members where profile_id in (select id from public.profiles where clerk_user_id='user_ConcurrentShared'); delete from public.personal_groups where owner_profile_id in (select id from public.profiles where clerk_user_id='user_ConcurrentShared'); delete from public.profiles where clerk_user_id='user_ConcurrentShared';");
}
console.log('Personal SQL permissions, invitation lifecycle, transaction rollback and concurrent retry checks passed.');
