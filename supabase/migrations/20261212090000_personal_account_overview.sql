-- One read for the shared directory, the signed-in member's position, and the latest ten changes.
-- The original group API continues to serve older app versions.
create function public.personal_account_overview(clerk_user text) returns jsonb
language sql stable security invoker set search_path='' as $$
  with mine as materialized (
    select m.group_id, m.id as member_id
    from public.personal_group_members m join public.profiles p on p.id=m.profile_id
    where p.clerk_user_id=clerk_user
  ), expenses as materialized (
    select e.*, m.member_id
    from mine m join private.current_personal_expenses e using(group_id)
  ), payments as materialized (
    select s.*, m.member_id from mine m join private.personal_settlements s using(group_id)
  ), expense_nets as (
    select group_id, sum(
      case when entry->>'paidById'=member_id::text then (entry->>'amount')::bigint else 0 end
      - coalesce((select (share->>'amount')::bigint from jsonb_array_elements(entry->'shares') share
                  where share->>'memberId'=member_id::text),0)
    ) net from expenses group by group_id
  ), payment_nets as (
    select group_id, sum(case when status='confirmed' and from_member=member_id then amount
                              when status='confirmed' and to_member=member_id then -amount else 0 end) net,
           count(*) filter(where status='pending' and to_member=member_id) pending
    from payments group by group_id
  ), positions as (
    select m.group_id, coalesce(e.net,0)+coalesce(p.net,0) net, coalesce(p.pending,0) pending
    from mine m left join expense_nets e using(group_id) left join payment_nets p using(group_id)
  ), activity as (
    select group_id, expense_id id, saved_at at_time, entry->>'description' as title, (entry->>'amount')::bigint amount,
           case when revision=1 then 'Expense added' else 'Expense corrected' end kind from expenses
    union all
    select group_id, id, coalesce(answered_at,reported_at), 'Payment', amount, status from payments
    order by at_time desc,id limit 10
  )
  select public.personal_groups_request(clerk_user,'{"action":"list"}'::jsonb) || jsonb_build_object(
    'positions',coalesce((select jsonb_object_agg(group_id,jsonb_build_object('net',net,'pending',pending)) from positions),'{}'::jsonb),
    'activity',coalesce((select jsonb_agg(jsonb_build_object('groupId',group_id,'title',title,'amount',amount,'kind',kind)
                         order by at_time desc,id) from activity),'[]'::jsonb)
  )
$$;
revoke all on function public.personal_account_overview(text) from public,anon,authenticated;
grant execute on function public.personal_account_overview(text) to service_role;
