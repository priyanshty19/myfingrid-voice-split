-- Voice Split: SQL checks for the server khata and the account migrations (10–12 December 2026). Run after 1-apply-migrations.sql.
-- Each check uses fictional data and rolls back, so this changes nothing. Success: it finishes without an error.
-- An error names what failed; stop there and share the message.
-- ==============================================================================================================
-- supabase/tests/khata_rls.sql
-- ==============================================================================================================
-- Admin SQL check for the server-backed khata (Phase 9): two fictional merchants can't see or change each other's
-- khata, stale saves are refused, and only the service role can look a khata up by pay link. With the link-claims
-- migration: one merchant can't save another's pay link, and a disputed link is never routed. Everything rolls back.
begin;
insert into auth.users (id, aud, role) values
  ('00000000-0000-4000-8000-0000000009a1', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000009b2', 'authenticated', 'authenticated');
do $$
begin
  if has_function_privilege('anon', 'public.save_khata(bigint,jsonb)', 'execute') then raise exception 'Anonymous save access'; end if;
  if has_function_privilege('authenticated', 'public.khata_service_find(text,text)', 'execute')
    or has_function_privilege('authenticated', 'public.khata_service_save(uuid,bigint,jsonb)', 'execute') then raise exception 'Service lookup open to users'; end if;
  if has_table_privilege('authenticated', 'public.khata_ledgers', 'insert') or has_table_privilege('authenticated', 'public.khata_ledgers', 'update')
    or has_table_privilege('authenticated', 'public.khata_heads', 'update') then raise exception 'Direct khata writes'; end if;
  if has_table_privilege('anon', 'public.khata_ledgers', 'select') then raise exception 'Anonymous khata reads'; end if;
  if has_table_privilege('authenticated', 'private.khata_link_claims', 'select') or has_table_privilege('authenticated', 'private.khata_link_claims', 'insert')
    or has_function_privilege('authenticated', 'private.claim_khata_links(uuid,jsonb,jsonb)', 'execute') then raise exception 'Link claims open to users'; end if;
end $$;

set local role authenticated;
-- Merchant A creates a khata with one pay link, then saves again; a stale save is refused.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000009a1', true);
do $$
declare v bigint; refused boolean := false;
  k jsonb := '{"schema":1,"parties":[],"entries":[],"paymentRequests":[{"referenceId":"KHTESTAAAAAA","token":"tokenA"}],"paymentEvents":[]}';
begin
  select version into v from public.save_khata(null, k);
  if v <> 1 then raise exception 'First save should be version 1'; end if;
  select version into v from public.save_khata(1, k);
  if v <> 2 then raise exception 'Second save should be version 2'; end if;
  begin perform public.save_khata(1, k); exception when sqlstate '40001' then refused := true; end;
  if not refused then raise exception 'Stale save was accepted'; end if;
  if (select version from public.khata_heads) <> 2 then raise exception 'Head row did not follow the save'; end if;
end $$;

-- Merchant B sees nothing of A, and B's first save can't overwrite A.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000009b2', true);
do $$
declare v bigint;
begin
  if exists (select 1 from public.khata_ledgers) or exists (select 1 from public.khata_heads) then raise exception 'Merchant B can read merchant A'; end if;
  select version into v from public.save_khata(null, '{"schema":1,"parties":[],"entries":[],"paymentRequests":[],"paymentEvents":[]}');
  if v <> 1 or (select count(*) from public.khata_ledgers) <> 1 then raise exception 'Merchant B should see only its own khata'; end if;
end $$;

-- Merchant B can't save merchant A's pay link, by reference or by token; the refused save changes nothing. B's own
-- new link is saved and claimed.
do $$
declare refused int := 0; v bigint;
begin
  begin perform public.save_khata(1, '{"schema":1,"parties":[],"entries":[],"paymentRequests":[{"referenceId":"KHTESTAAAAAA","token":"tokenB"}],"paymentEvents":[]}'); exception when sqlstate '23505' then refused := refused + 1; end;
  begin perform public.save_khata(1, '{"schema":1,"parties":[],"entries":[],"paymentRequests":[{"referenceId":"KHTESTBBBBBB","token":"tokenA"}],"paymentEvents":[]}'); exception when sqlstate '23505' then refused := refused + 1; end;
  if refused <> 2 then raise exception 'Merchant B saved a pay link of merchant A'; end if;
  if (select version from public.khata_ledgers) <> 1 then raise exception 'A refused save changed the khata'; end if;
  select version into v from public.save_khata(1, '{"schema":1,"parties":[],"entries":[],"paymentRequests":[{"referenceId":"KHTESTBBBBBB","token":"tokenB"}],"paymentEvents":[]}');
  if v <> 2 then raise exception 'Merchant B could not save its own pay link'; end if;
end $$;

-- The service role finds A's khata by reference and by token, and saves it with the version check.
reset role;
set local role service_role;
do $$
declare m uuid; v bigint; refused boolean := false;
begin
  select merchant_id, version into m, v from public.khata_service_find('KHTESTAAAAAA', null);
  if v <> 2 then raise exception 'Reference lookup failed'; end if;
  if (select count(*) from public.khata_service_find(null, 'tokenA')) <> 1 then raise exception 'Token lookup failed'; end if;
  if (select count(*) from public.khata_service_find('KHNOTHERE000', null)) <> 0 then raise exception 'Unknown reference matched'; end if;
  if (select count(*) from public.khata_service_find('KHTESTBBBBBB', null)) <> 1 or (select count(*) from public.khata_service_find(null, 'tokenB')) <> 1 then raise exception 'Merchant B link lookup failed'; end if;
  perform public.khata_service_save(m, 2, '{"schema":1,"parties":[],"entries":[],"paymentRequests":[{"referenceId":"KHTESTAAAAAA","token":"tokenA"}],"paymentEvents":[]}');
  begin perform public.khata_service_save(m, 2, '{"schema":1,"parties":[],"entries":[],"paymentRequests":[],"paymentEvents":[]}'); exception when sqlstate '40001' then refused := true; end;
  if not refused then raise exception 'Stale service save was accepted'; end if;
end $$;

-- A link two khatas held before the migration is disputed: lookups return both (so it is never routed), the holders
-- keep saving, and once the owner settles it only that khata is found.
reset role;
do $$
declare b uuid := (select merchant_id from public.khata_ledgers where owner_id = '00000000-0000-4000-8000-0000000009b2');
begin
  update public.khata_ledgers set khata = jsonb_set(khata, '{paymentRequests}', (khata->'paymentRequests') || '[{"referenceId":"KHTESTDDDDDD","token":"tokenD"}]'::jsonb);
  insert into private.khata_link_claims(kind, value, merchant_id) values ('reference', 'KHTESTDDDDDD', null), ('token', 'tokenD', null);
  if (select count(*) from public.khata_service_find('KHTESTDDDDDD', null)) <> 2 then raise exception 'A disputed link should return both khatas'; end if;
  perform private.write_khata(null, b, (select version from public.khata_ledgers where merchant_id = b), (select khata from public.khata_ledgers where merchant_id = b));
  update private.khata_link_claims set merchant_id = b where value in ('KHTESTDDDDDD', 'tokenD');
  if (select merchant_id from public.khata_service_find('KHTESTDDDDDD', null)) <> b or (select count(*) from public.khata_service_find(null, 'tokenD')) <> 1 then raise exception 'A settled link should find only its khata'; end if;
end $$;
rollback;

-- ==============================================================================================================
-- supabase/tests/guest_ledger_history.sql
-- ==============================================================================================================
-- Admin SQL check for the guest_ledger_history migration: a guest ledger's history may grow but never be rewritten,
-- shortened or dropped, through the save function or a direct UPDATE. Ledgers without history are unaffected.
-- Fictional data only. Everything rolls back.
begin;
insert into auth.users (id, aud, role) values
  ('00000000-0000-4000-8000-0000000007a1', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000007b2', 'authenticated', 'authenticated');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000007a1', true);
do $$
declare
  v bigint; refused boolean;
  base jsonb := '{"schema":1,"revision":1,"groups":[],"expenses":[],"applied":[]}';
  one jsonb := '[{"i":0,"hash":"aa"}]';
  two jsonb := '[{"i":0,"hash":"aa"},{"i":1,"hash":"bb"}]';
begin
  v := public.save_guest_ledger(null, base || jsonb_build_object('chain', one));
  -- Extending is allowed.
  v := public.save_guest_ledger(v, base || jsonb_build_object('chain', two));
  -- Rewriting an existing block is refused.
  refused := false;
  begin perform public.save_guest_ledger(v, base || jsonb_build_object('chain', '[{"i":0,"hash":"aa"},{"i":1,"hash":"cc"}]'::jsonb));
  exception when sqlstate 'VSH01' then refused := true; end;
  if not refused then raise exception 'A rewritten block was saved'; end if;
  -- Removing blocks, or the whole chain, is refused.
  refused := false;
  begin perform public.save_guest_ledger(v, base || jsonb_build_object('chain', one));
  exception when sqlstate 'VSH01' then refused := true; end;
  if not refused then raise exception 'A shortened chain was saved'; end if;
  refused := false;
  begin perform public.save_guest_ledger(v, base);
  exception when sqlstate 'VSH01' then refused := true; end;
  if not refused then raise exception 'A dropped chain was saved'; end if;
  -- A direct UPDATE that rewrites history is refused too.
  refused := false;
  begin update public.guest_ledgers set ledger = base || jsonb_build_object('chain', '[]'::jsonb), version = version + 1
    where user_id = auth.uid();
  exception when sqlstate 'VSH01' then refused := true; end;
  if not refused then raise exception 'A direct rewrite was saved'; end if;
  -- Blocks stored with keys in another order are still the same blocks (jsonb compares values).
  v := public.save_guest_ledger(v, base || jsonb_build_object('chain', '[{"hash":"aa","i":0},{"hash":"bb","i":1},{"i":2,"hash":"dd"}]'::jsonb));
end $$;

-- A ledger without history saves exactly as before.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000007b2', true);
do $$
declare v bigint; base jsonb := '{"schema":1,"revision":1,"groups":[],"expenses":[],"applied":[]}';
begin
  v := public.save_guest_ledger(null, base);
  v := public.save_guest_ledger(v, base || '{"revision":2}');
  -- Its first history is accepted.
  v := public.save_guest_ledger(v, base || '{"revision":3,"chain":[{"i":0,"hash":"ee"}]}');
end $$;
rollback;

-- ==============================================================================================================
-- supabase/tests/profiles.sql
-- ==============================================================================================================
-- Admin SQL check for the profiles migration: one profile per Clerk user, stable ids, unique handles ignoring case,
-- and no access from the browser roles. Fictional ids only. Everything rolls back.
begin;
set local role service_role;
do $$
declare first_id uuid; again_id uuid; taken boolean; row record;
begin
  select id into first_id from public.profile_for_clerk('user_FictionalA1');
  select id into again_id from public.profile_for_clerk('user_FictionalA1');
  if first_id is null or first_id <> again_id then raise exception 'Find-or-create made a second profile'; end if;
  select * into row from public.profile_update('user_FictionalA1', 'Asha Iyer', 'Asha_I');
  if row.handle <> 'asha_i' or row.display_name <> 'Asha Iyer' or row.id <> first_id then raise exception 'Update did not keep the id or lowercase the handle'; end if;
  -- Null keeps the current value.
  select * into row from public.profile_update('user_FictionalA1', null, null);
  if row.handle <> 'asha_i' or row.display_name <> 'Asha Iyer' then raise exception 'Null changed a field'; end if;
  -- Another person can't take the handle in any case; a new user is created by the update itself.
  taken := false;
  begin perform public.profile_update('user_FictionalB2', null, 'ASHA_I');
  exception when unique_violation then taken := true; end;
  if not taken then raise exception 'A taken handle was saved'; end if;
  taken := false;
  begin perform public.profile_update('user_FictionalB2', null, '9876543210');
  exception when check_violation then taken := true; end;
  if not taken then raise exception 'An all-digit handle was saved'; end if;
  select * into row from public.profile_update('user_FictionalB2', 'Kabir Das', 'kabir');
  if row.handle <> 'kabir' then raise exception 'A free handle was refused'; end if;
  if (select count(*) from public.profiles where clerk_user_id like 'user_Fictional%') <> 2 then raise exception 'Unexpected profile count'; end if;
end $$;
reset role;

-- The browser roles can't read profiles or call the functions.
set local role authenticated;
do $$
declare refused boolean := false;
begin
  begin perform 1 from public.profiles limit 1; exception when insufficient_privilege then refused := true; end;
  if not refused then raise exception 'authenticated could read profiles'; end if;
  refused := false;
  begin perform public.profile_for_clerk('user_FictionalC3'); exception when insufficient_privilege then refused := true; end;
  if not refused then raise exception 'authenticated could call profile_for_clerk'; end if;
end $$;
reset role;
set local role anon;
do $$
declare refused boolean := false;
begin
  begin perform public.profile_update('user_FictionalC3', 'X', 'xyz'); exception when insufficient_privilege then refused := true; end;
  if not refused then raise exception 'anon could call profile_update'; end if;
end $$;
rollback;

-- ==============================================================================================================
-- supabase/tests/profile_upi.sql
-- ==============================================================================================================
-- Admin SQL check for the profile_upi migration: the encrypted UPI ID is stored whole or not at all, lands only on the
-- caller's own profile, can be cleared, and is out of reach of the browser roles. Fictional ids and bytes only.
-- Everything rolls back.
begin;
set local role service_role;
do $$
declare mine uuid; theirs uuid; row record; refused boolean;
begin
  select id into mine from public.profile_upi_get('user_FictionalU1');
  select id into theirs from public.profile_upi_get('user_FictionalU2');
  perform 1 from public.profile_upi_set('user_FictionalU1', mine, 'ZmljdGlvbmFsIGNpcGhlcnRleHQ=', 'AAAAAAAAAAAAAAAA', 1::smallint);
  select * into row from public.profile_upi_get('user_FictionalU1');
  if row.upi_ciphertext <> 'ZmljdGlvbmFsIGNpcGhlcnRleHQ=' or row.upi_key_version <> 1 then raise exception 'The ciphertext was not stored'; end if;
  -- Someone else's profile id never matches this Clerk user, so nothing is written.
  if exists (select 1 from public.profile_upi_set('user_FictionalU1', theirs, 'b3RoZXI=', 'BBBBBBBBBBBBBBBB', 1::smallint)) then raise exception 'Wrote with another profile id'; end if;
  if (select upi_ciphertext from public.profiles where id = theirs) is not null then raise exception 'Another profile changed'; end if;
  -- Partial values are refused by the table.
  refused := false;
  begin update public.profiles set upi_iv = null where id = mine; exception when check_violation then refused := true; end;
  if not refused then raise exception 'A partial UPI value was stored'; end if;
  perform public.profile_upi_clear('user_FictionalU1');
  select * into row from public.profile_upi_get('user_FictionalU1');
  if row.upi_ciphertext is not null or row.upi_iv is not null or row.upi_key_version is not null then raise exception 'Clear left data behind'; end if;
end $$;
reset role;
set local role authenticated;
do $$
declare refused boolean := false;
begin
  begin perform public.profile_upi_get('user_FictionalU1'); exception when insufficient_privilege then refused := true; end;
  if not refused then raise exception 'authenticated could read UPI ciphertext'; end if;
end $$;
reset role;
rollback;

-- ==============================================================================================================
-- supabase/tests/merchant_accounts.sql
-- ==============================================================================================================
-- Admin SQL check for the merchant_accounts migration: a profile gets one shop, saves by version, can move a guest
-- khata (pay-link claims follow it), and none of it is reachable from the browser roles or by guests. Fictional ids
-- and data only. Everything rolls back.
begin;
-- A fictional anonymous guest with a khata holding one pay link.
insert into auth.users (id, aud, role, is_anonymous) values ('00000000-0000-4000-8000-0000000000a1', 'authenticated', 'authenticated', true);
insert into auth.users (id, aud, role, is_anonymous) values ('00000000-0000-4000-8000-0000000000a2', 'authenticated', 'authenticated', false);
insert into public.khata_ledgers (owner_id, version, khata) values ('00000000-0000-4000-8000-0000000000a1', 3,
  '{"schema":1,"parties":[],"entries":[],"paymentRequests":[{"referenceId":"ref-fictional-1","token":"tok-fictional-1"}],"paymentEvents":[]}');
insert into private.khata_link_claims (kind, value, merchant_id)
select 'reference', 'ref-fictional-1', merchant_id from public.khata_ledgers where owner_id = '00000000-0000-4000-8000-0000000000a1';
set local role service_role;
do $$
declare made record; moved record; row record; refused boolean; empty jsonb := '{"schema":1,"parties":[],"entries":[],"paymentRequests":[],"paymentEvents":[]}';
begin
  if exists (select 1 from public.merchant_khata_get('user_FictionalM1', true)) then raise exception 'A new profile already had a shop'; end if;
  select * into made from public.merchant_khata_create('user_FictionalM1', empty);
  select * into row from public.merchant_khata_get('user_FictionalM1', false);
  if row.merchant_id <> made.merchant_id or row.role <> 'owner' or row.version <> 1 or row.khata is not null then raise exception 'The new shop was not found as owner'; end if;
  if (select owner_id from public.khata_ledgers where merchant_id = made.merchant_id) is not null then raise exception 'A profile shop had a guest owner'; end if;
  -- One shop per person.
  refused := false;
  begin perform public.merchant_khata_create('user_FictionalM1', empty); exception when unique_violation then refused := true; end;
  if not refused then raise exception 'A second shop was created'; end if;
  -- Saves go by version; a stale version is refused.
  perform public.merchant_khata_save('user_FictionalM1', 1, empty);
  refused := false;
  begin perform public.merchant_khata_save('user_FictionalM1', 1, empty); exception when serialization_failure then refused := true; end;
  if not refused then raise exception 'A stale save was written'; end if;
  refused := false;
  begin perform public.merchant_khata_save('user_FictionalNobody', 1, empty); exception when insufficient_privilege then refused := true; end;
  if not refused then raise exception 'Someone without a shop saved'; end if;
  -- A signed-in (not anonymous) user's khata can't be moved, and nor can a guest with none.
  refused := false;
  begin perform public.merchant_khata_adopt('user_FictionalM2', '00000000-0000-4000-8000-0000000000a2'); exception when insufficient_privilege then refused := true; end;
  if not refused then raise exception 'A non-guest khata was moved'; end if;
  -- The guest khata moves with its merchant id, version and pay-link claim.
  select * into moved from public.merchant_khata_adopt('user_FictionalM2', '00000000-0000-4000-8000-0000000000a1');
  if moved.version <> 3 then raise exception 'The moved khata lost its version'; end if;
  if exists (select 1 from public.khata_ledgers where owner_id = '00000000-0000-4000-8000-0000000000a1') then raise exception 'The guest still owns it'; end if;
  refused := false;
  begin perform public.merchant_khata_adopt('user_FictionalM3', '00000000-0000-4000-8000-0000000000a1'); exception when no_data_found then refused := true; end;
  if not refused then raise exception 'The same khata moved twice'; end if;
  -- A new shop can't take a pay link another khata holds.
  refused := false;
  begin perform public.merchant_khata_create('user_FictionalM4', '{"schema":1,"parties":[],"entries":[],"paymentRequests":[{"referenceId":"ref-fictional-1"}],"paymentEvents":[]}');
  exception when unique_violation then refused := true; end;
  if not refused then raise exception 'A new shop took another khata''s pay link'; end if;
end $$;
reset role;
-- The pay-link claim followed the moved khata (read as the admin: service_role has no access to the private schema).
do $$
begin
  if (select c.merchant_id from private.khata_link_claims c where c.kind = 'reference' and c.value = 'ref-fictional-1')
    is distinct from (select m.merchant_id from public.merchant_members m join public.profiles p on p.id = m.profile_id
      where p.clerk_user_id = 'user_FictionalM2') then raise exception 'The pay-link claim did not follow'; end if;
end $$;
-- Browser roles reach none of it, and the guest who handed the khata over no longer sees it.
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000a1', true);
do $$
declare refused boolean := false;
begin
  begin perform public.merchant_khata_get('user_FictionalM2', true); exception when insufficient_privilege then refused := true; end;
  if not refused then raise exception 'authenticated could read a profile shop'; end if;
  if has_table_privilege('authenticated', 'public.merchant_members', 'select') then raise exception 'authenticated could read memberships'; end if;
  if has_function_privilege('authenticated', 'public.merchant_khata_save(text,bigint,jsonb)', 'execute') or has_function_privilege('anon', 'public.merchant_khata_adopt(text,uuid)', 'execute') then raise exception 'Shop functions open to browsers'; end if;
  if exists (select 1 from public.khata_ledgers) then raise exception 'The old guest still sees the moved khata'; end if;
  refused := false;
  begin perform public.save_khata(3, '{"schema":1,"parties":[],"entries":[],"paymentRequests":[],"paymentEvents":[]}'); exception when serialization_failure then refused := true; end;
  if not refused then raise exception 'The old guest could still save the moved khata'; end if;
end $$;
reset role;
rollback;

-- ==============================================================================================================
-- supabase/tests/merchant_staff.sql
-- ==============================================================================================================
-- Admin SQL check for the merchant_staff migration: the owner invites by email, only that address can join as staff,
-- an invitation is used once, staff can't run owner actions, the owner can't be removed and staff can leave. None of it
-- is reachable from the browser roles. Fictional ids, addresses and data only. Everything rolls back.
begin;
set local role service_role;
do $$
declare shop record; joined record; row record; refused boolean; n int; staff_id uuid;
  empty jsonb := '{"schema":1,"merchant":{"name":"Fictional Kirana"},"parties":[],"entries":[],"paymentRequests":[],"paymentEvents":[]}';
begin
  select * into shop from public.merchant_khata_create('user_FictionalOwner', empty);
  -- Only the owner invites; an address is stored lowercase, and asking twice is one invitation.
  perform public.merchant_invite('user_FictionalOwner', 'Staff.One@Example.test');
  perform public.merchant_invite('user_FictionalOwner', 'staff.one@example.test');
  select count(*) into n from public.merchant_invites where merchant_id = shop.merchant_id;
  if n <> 1 then raise exception 'Expected one invitation, found %', n; end if;
  refused := false;
  begin perform public.merchant_invite('user_FictionalStranger', 'x@example.test'); exception when insufficient_privilege then refused := true; end;
  if not refused then raise exception 'A non-owner invited someone'; end if;
  -- Malformed addresses are refused by the table.
  refused := false;
  begin perform public.merchant_invite('user_FictionalOwner', 'not-an-address'); exception when check_violation then refused := true; end;
  if not refused then raise exception 'A malformed address was invited'; end if;
  -- At most 10 open invitations.
  for i in 2..10 loop perform public.merchant_invite('user_FictionalOwner', format('staff.%s@example.test', i)); end loop;
  refused := false;
  begin perform public.merchant_invite('user_FictionalOwner', 'staff.11@example.test'); exception when program_limit_exceeded then refused := true; end;
  if not refused then raise exception 'An eleventh invitation was allowed'; end if;
  for i in 2..10 loop perform public.merchant_invite_revoke('user_FictionalOwner', format('staff.%s@example.test', i)); end loop;
  -- Invitations show only for the invited address, with the shop name.
  if exists (select 1 from public.merchant_invites_for('user_FictionalStaff', array['other@example.test'])) then raise exception 'Another address saw the invitation'; end if;
  select * into row from public.merchant_invites_for('user_FictionalStaff', array['STAFF.ONE@example.test']);
  if row.merchant_id <> shop.merchant_id or row.shop_name <> 'Fictional Kirana' then raise exception 'The invited address did not see its invitation'; end if;
  -- Joining needs the invitation for one of the given addresses.
  refused := false;
  begin perform public.merchant_join('user_FictionalStaff', shop.merchant_id, array['other@example.test']); exception when no_data_found then refused := true; end;
  if not refused then raise exception 'Someone joined without an invitation'; end if;
  select * into joined from public.merchant_join('user_FictionalStaff', shop.merchant_id, array['staff.one@example.test']);
  if joined.role <> 'staff' then raise exception 'The invited person did not join as staff'; end if;
  select * into row from public.merchant_khata_get('user_FictionalStaff', false);
  if row.merchant_id <> shop.merchant_id or row.role <> 'staff' then raise exception 'Staff did not reach the shop'; end if;
  -- The invitation is used up.
  if exists (select 1 from public.merchant_invites where merchant_id = shop.merchant_id) then raise exception 'The invitation was not used up'; end if;
  refused := false;
  begin perform public.merchant_join('user_FictionalSecond', shop.merchant_id, array['staff.one@example.test']); exception when no_data_found then refused := true; end;
  if not refused then raise exception 'An invitation was used twice'; end if;
  -- Staff save by version like the owner (the server checks what they may change), but run no owner actions.
  perform public.merchant_khata_save('user_FictionalStaff', 1, empty);
  refused := false;
  begin perform public.merchant_invite('user_FictionalStaff', 'x@example.test'); exception when insufficient_privilege then refused := true; end;
  if not refused then raise exception 'Staff invited someone'; end if;
  select m.profile_id into staff_id from public.merchant_members m where m.merchant_id = shop.merchant_id and m.role = 'staff';
  refused := false;
  begin perform public.merchant_member_remove('user_FictionalStaff', staff_id); exception when insufficient_privilege then refused := true; end;
  if not refused then raise exception 'Staff removed a member'; end if;
  -- The team: the owner sees members and invitations; staff see members only.
  perform public.merchant_invite('user_FictionalOwner', 'staff.two@example.test');
  select count(*) into n from public.merchant_team('user_FictionalOwner');
  if n <> 3 then raise exception 'The owner saw % team rows, not 3', n; end if;
  if exists (select 1 from public.merchant_team('user_FictionalStaff') t where t.kind = 'invite') then raise exception 'Staff saw invitations'; end if;
  if exists (select 1 from public.merchant_team('user_FictionalStranger')) then raise exception 'A stranger saw the team'; end if;
  -- A person with a shop can't join another one.
  perform public.merchant_khata_create('user_FictionalOther', empty);
  perform public.merchant_invite('user_FictionalOwner', 'other.owner@example.test');
  refused := false;
  begin perform public.merchant_join('user_FictionalOther', shop.merchant_id, array['other.owner@example.test']); exception when unique_violation then refused := true; end;
  if not refused then raise exception 'Someone joined a second shop'; end if;
  -- The owner can't be removed or leave; staff can be removed, and can leave.
  select m.profile_id into row from public.merchant_members m where m.merchant_id = shop.merchant_id and m.role = 'owner';
  refused := false;
  begin perform public.merchant_member_remove('user_FictionalOwner', row.profile_id); exception when no_data_found then refused := true; end;
  if not refused then raise exception 'The owner was removed'; end if;
  refused := false;
  begin perform public.merchant_leave('user_FictionalOwner'); exception when insufficient_privilege then refused := true; end;
  if not refused then raise exception 'The owner left the shop'; end if;
  perform public.merchant_member_remove('user_FictionalOwner', staff_id);
  if exists (select 1 from public.merchant_khata_get('user_FictionalStaff', false)) then raise exception 'Removed staff still reach the shop'; end if;
  perform public.merchant_invite('user_FictionalOwner', 'staff.one@example.test');
  perform public.merchant_join('user_FictionalStaff', shop.merchant_id, array['staff.one@example.test']);
  perform public.merchant_leave('user_FictionalStaff');
  if exists (select 1 from public.merchant_khata_get('user_FictionalStaff', false)) then raise exception 'Staff who left still reach the shop'; end if;
end $$;
reset role;
-- Browser roles reach none of it.
set local role authenticated;
do $$
begin
  if has_table_privilege('authenticated', 'public.merchant_invites', 'select') or has_table_privilege('anon', 'public.merchant_invites', 'select') then raise exception 'A browser role could read invitations'; end if;
  if has_function_privilege('authenticated', 'public.merchant_join(text,uuid,text[])', 'execute') or has_function_privilege('anon', 'public.merchant_invite(text,text)', 'execute')
    or has_function_privilege('authenticated', 'public.merchant_team(text)', 'execute') or has_function_privilege('anon', 'public.merchant_invites_for(text,text[])', 'execute') then raise exception 'A browser role could run staff functions'; end if;
end $$;
reset role;
rollback;

-- ==============================================================================================================
-- supabase/tests/personal_groups.sql
-- ==============================================================================================================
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

-- ==============================================================================================================
-- supabase/tests/shared_finance.sql
-- ==============================================================================================================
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
