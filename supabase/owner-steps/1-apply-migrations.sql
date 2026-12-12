-- Voice Split: apply the account migrations (10–12 December 2026) (PRs #23, #25, #26, #31, #33), in order, as one transaction.
-- Each one runs only if what it creates is missing, so running this file again changes nothing. The bodies are the
-- files in supabase/migrations, unchanged. If anything fails, nothing is applied.
-- How: Supabase dashboard, SQL Editor, New query, paste this whole file, Run. Run 0-catch-up-migrations.sql first.
-- The result lists what it applied. Then run 2-check-migrations.sql. Contains no keys or personal data.
begin;
drop table if exists pg_temp.migrations_applied;
create temp table migrations_applied (step int, migration text);

do $apply$
declare missing text[] := '{}';
begin
  if to_regclass('public.guest_ledgers') is null then missing := missing || 'public.guest_ledgers (the 20261127… guest ledger migrations)'::text; end if;
  if to_regclass('public.khata_ledgers') is null or to_regclass('public.khata_heads') is null or not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname = 'write_khata') then
    missing := missing || 'the server khata (20261209140000_khata_server.sql)'::text;
  end if;
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname = 'claim_khata_links') then
    missing := missing || 'pay-link claims (20261209180000_khata_link_claims.sql)'::text;
  end if;
  if cardinality(missing) > 0 then
    raise exception 'Run 0-catch-up-migrations.sql first, then this file again. Missing: %', array_to_string(missing, '; ');
  end if;

  -- ==============================================================================================================
  -- supabase/migrations/20261210090000_guest_ledger_history.sql
  -- ==============================================================================================================
  if not exists (select 1 from pg_trigger where tgname = 'guest_ledger_history_append_only') then
    execute $mig$
-- Tamper-evident Personal history (owner request, 9 December 2026). A guest ledger's optional `chain` array may only
-- grow: the blocks already in the cloud copy must stay, unchanged and in order, at the start of the new chain.
-- A trigger rather than a check in save_guest_ledger, because the own-row policy also allows a direct UPDATE.
-- Ledgers without a chain are unaffected. jsonb values are compared as stored; hashes are never recomputed here.
-- Refusals use SQLSTATE VSH01, which the browser reports as a backup conflict to review (never an overwrite).
create function private.guest_history_append_only()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  old_chain jsonb := old.ledger -> 'chain';
  new_chain jsonb := new.ledger -> 'chain';
  kept jsonb;
begin
  if old_chain is null or jsonb_typeof(old_chain) <> 'array' or jsonb_array_length(old_chain) = 0 then return new; end if;
  if new_chain is null or jsonb_typeof(new_chain) <> 'array' or jsonb_array_length(new_chain) < jsonb_array_length(old_chain) then
    raise exception 'Ledger history can only be extended' using errcode = 'VSH01';
  end if;
  select coalesce(jsonb_agg(block order by position), '[]'::jsonb) into kept
  from jsonb_array_elements(new_chain) with ordinality as blocks(block, position)
  where position <= jsonb_array_length(old_chain);
  if kept <> old_chain then raise exception 'Ledger history can only be extended' using errcode = 'VSH01'; end if;
  return new;
end;
$$;
revoke all on function private.guest_history_append_only() from public, anon, authenticated;

create trigger guest_ledger_history_append_only
  before update of ledger on public.guest_ledgers
  for each row execute function private.guest_history_append_only();
$mig$;
    insert into pg_temp.migrations_applied values (1, '20261210090000_guest_ledger_history');
  end if;

  -- ==============================================================================================================
  -- supabase/migrations/20261210120000_profiles.sql
  -- ==============================================================================================================
  if to_regclass('public.profiles') is null then
    execute $mig$
-- Voice Split profiles (owner request, 9 December 2026). Clerk is the only sign-up, sign-in and session provider. The
-- server (lib/profile-endpoint.js) verifies the Clerk session token, then calls these functions with the service role.
-- A profile is found or created by the verified Clerk user id only: never by username, email, phone or UPI ID. Its
-- uuid is the stable link for every record. Handles are chosen by the person, lowercase, and unique ignoring case.
create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  clerk_user_id text not null unique check (clerk_user_id ~ '^user_[A-Za-z0-9]{1,64}$'),
  display_name text check (display_name is null or char_length(display_name) between 1 and 60),
  handle text check (handle is null or (handle ~ '^[a-z0-9_]{3,20}$' and handle !~ '^[0-9]+$')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index profiles_handle_unique on public.profiles (lower(handle)) where handle is not null;

-- No browser access at all: only the server, with the service role, reads or writes profiles.
alter table public.profiles enable row level security;
revoke all on table public.profiles from anon, authenticated;

create function public.profile_for_clerk(clerk_user text)
returns table (id uuid, handle text, display_name text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  insert into public.profiles (clerk_user_id) values (clerk_user) on conflict (clerk_user_id) do nothing;
  return query select p.id, p.handle, p.display_name from public.profiles p where p.clerk_user_id = clerk_user;
end $$;

-- Sets the fields given (null keeps the current value). A handle someone else has fails with 23505 (unique_violation).
create function public.profile_update(clerk_user text, new_display_name text, new_handle text)
returns table (id uuid, handle text, display_name text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  insert into public.profiles (clerk_user_id) values (clerk_user) on conflict (clerk_user_id) do nothing;
  update public.profiles p
    set display_name = coalesce(new_display_name, p.display_name), handle = coalesce(lower(new_handle), p.handle), updated_at = now()
    where p.clerk_user_id = clerk_user;
  return query select p.id, p.handle, p.display_name from public.profiles p where p.clerk_user_id = clerk_user;
end $$;

revoke all on function public.profile_for_clerk(text) from public, anon, authenticated;
revoke all on function public.profile_update(text, text, text) from public, anon, authenticated;
grant execute on function public.profile_for_clerk(text) to service_role;
grant execute on function public.profile_update(text, text, text) to service_role;
$mig$;
    insert into pg_temp.migrations_applied values (2, '20261210120000_profiles');
  end if;

  -- ==============================================================================================================
  -- supabase/migrations/20261210130000_profile_upi.sql
  -- ==============================================================================================================
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'profile_upi_get') then
    execute $mig$
-- Optional UPI ID on a Voice Split profile (owner request, 9 December 2026). The server encrypts it with AES-256-GCM
-- (lib/upi-crypto.js, key UPI_ENCRYPTION_KEY) before calling these functions, so the database only ever holds
-- ciphertext, its nonce and the key version. Only the service role can call them, always for the verified Clerk user,
-- so every read, change and removal is checked against the account that owns it. Nothing here starts a payment or
-- marks an expense as settled.
alter table public.profiles
  add column upi_ciphertext text,
  add column upi_iv text,
  add column upi_key_version smallint,
  add column upi_updated_at timestamptz,
  add constraint profiles_upi_complete check (num_nulls(upi_ciphertext, upi_iv, upi_key_version) in (0, 3)),
  add constraint profiles_upi_size check (upi_ciphertext is null or (char_length(upi_ciphertext) <= 600 and char_length(upi_iv) = 16 and upi_key_version > 0));

create function public.profile_upi_get(clerk_user text)
returns table (id uuid, upi_ciphertext text, upi_iv text, upi_key_version smallint)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  insert into public.profiles (clerk_user_id) values (clerk_user) on conflict (clerk_user_id) do nothing;
  return query select p.id, p.upi_ciphertext, p.upi_iv, p.upi_key_version from public.profiles p where p.clerk_user_id = clerk_user;
end $$;

-- The ciphertext is bound to the profile id, so the update must land on that same profile.
create function public.profile_upi_set(clerk_user text, expected_profile uuid, ciphertext text, iv text, key_version smallint)
returns table (id uuid)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  return query update public.profiles p
    set upi_ciphertext = ciphertext, upi_iv = iv, upi_key_version = key_version, upi_updated_at = now(), updated_at = now()
    where p.clerk_user_id = clerk_user and p.id = expected_profile
    returning p.id;
end $$;

create function public.profile_upi_clear(clerk_user text)
returns void
language sql security definer set search_path = '' as $$
  update public.profiles
    set upi_ciphertext = null, upi_iv = null, upi_key_version = null, upi_updated_at = now(), updated_at = now()
    where clerk_user_id = clerk_user;
$$;

revoke all on function public.profile_upi_get(text) from public, anon, authenticated;
revoke all on function public.profile_upi_set(text, uuid, text, text, smallint) from public, anon, authenticated;
revoke all on function public.profile_upi_clear(text) from public, anon, authenticated;
grant execute on function public.profile_upi_get(text) to service_role;
grant execute on function public.profile_upi_set(text, uuid, text, text, smallint) to service_role;
grant execute on function public.profile_upi_clear(text) to service_role;
$mig$;
    insert into pg_temp.migrations_applied values (3, '20261210130000_profile_upi');
  end if;

  -- ==============================================================================================================
  -- supabase/migrations/20261210150000_merchant_accounts.sql
  -- ==============================================================================================================
  if to_regclass('public.merchant_members') is null then
    execute $mig$
-- Business khatas owned by a Voice Split profile (plan B1′, 10 December 2026). Apply only with the owner's explicit
-- go-ahead, after 20261209180000_khata_link_claims.sql and 20261210120000_profiles.sql.
-- Clerk is the sign-in provider, so a signed-in merchant is not a Supabase auth user. Their khata is read and written
-- only by /api/khata on the server, with the service role, after it verifies the Clerk session token; the browser
-- never touches these rows. Anonymous guest khatas keep working exactly as before. The server also checks every save
-- against the stored khata (public/khata/khata-rules.js) before the compare-and-swap write here.

-- A profile-owned khata has no guest owner. Guest policies and save_khata match owner_id = auth.uid(), so a null
-- owner is never visible to, or writable by, any guest. Webhooks and pay links find it by merchant as before.
alter table public.khata_ledgers alter column owner_id drop not null;
alter table public.khata_heads alter column owner_id drop not null;

create table public.merchant_members (
  merchant_id uuid not null references public.khata_ledgers(merchant_id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('owner', 'staff')),
  joined_at timestamptz not null default now(),
  primary key (merchant_id, profile_id),
  -- shortcut: one shop per person; lift it when someone needs two.
  constraint merchant_members_one_shop unique (profile_id)
);
create unique index merchant_members_one_owner on public.merchant_members (merchant_id) where role = 'owner';
alter table public.merchant_members enable row level security;
revoke all on table public.merchant_members from public, anon, authenticated;

-- The profile for a verified Clerk user id, created if new, locked so one person's shop setup runs one at a time.
create function private.merchant_profile(clerk_user text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid;
begin
  insert into public.profiles (clerk_user_id) values (clerk_user) on conflict (clerk_user_id) do nothing;
  select p.id into me from public.profiles p where p.clerk_user_id = clerk_user for update;
  return me;
end $$;
revoke all on function private.merchant_profile(text) from public, anon, authenticated;

-- The caller's shop, role and version; the khata itself only when asked (a version check stays small).
create function public.merchant_khata_get(clerk_user text, with_khata boolean)
returns table (merchant_id uuid, role text, version bigint, khata jsonb)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare me uuid;
begin
  insert into public.profiles (clerk_user_id) values (clerk_user) on conflict (clerk_user_id) do nothing;
  select p.id into me from public.profiles p where p.clerk_user_id = clerk_user;
  return query select m.merchant_id, m.role, k.version, case when with_khata then k.khata end
    from public.merchant_members m join public.khata_ledgers k on k.merchant_id = m.merchant_id
    where m.profile_id = me;
end $$;

-- A new shop from a khata the server built (the fictional demo or an empty one). 23505 when the person has one.
create function public.merchant_khata_create(clerk_user text, new_khata jsonb)
returns table (merchant_id uuid, version bigint)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare me uuid := private.merchant_profile(clerk_user); created uuid;
begin
  if exists (select 1 from public.merchant_members m where m.profile_id = me) then
    raise exception 'This account already has a shop' using errcode = '23505';
  end if;
  insert into public.khata_ledgers (owner_id, version, khata) values (null, 1, new_khata)
  returning khata_ledgers.merchant_id into created;
  perform private.claim_khata_links(created, '{}'::jsonb, new_khata);
  insert into public.khata_heads (merchant_id, owner_id, version) values (created, null, 1);
  insert into public.merchant_members (merchant_id, profile_id, role) values (created, me, 'owner');
  return query select created, 1::bigint;
end $$;

-- Moves this device's guest khata onto the account. The server has verified the guest session token itself; the
-- guest must be anonymous and own a khata. The merchant id stays, so pay links and their claims keep working.
create function public.merchant_khata_adopt(clerk_user text, guest uuid)
returns table (merchant_id uuid, version bigint)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare me uuid := private.merchant_profile(clerk_user); moved uuid; moved_version bigint;
begin
  if not exists (select 1 from auth.users u where u.id = guest and u.is_anonymous) then
    raise exception 'Only a guest khata can be moved' using errcode = '42501';
  end if;
  if exists (select 1 from public.merchant_members m where m.profile_id = me) then
    raise exception 'This account already has a shop' using errcode = '23505';
  end if;
  update public.khata_ledgers k set owner_id = null, updated_at = pg_catalog.now() where k.owner_id = guest
  returning k.merchant_id, k.version into moved, moved_version;
  if moved is null then raise exception 'No guest khata to move' using errcode = 'P0002'; end if;
  update public.khata_heads h set owner_id = null where h.merchant_id = moved;
  insert into public.merchant_members (merchant_id, profile_id, role) values (moved, me, 'owner');
  return query select moved, moved_version;
end $$;

-- Saves the caller's shop by compare-and-swap (40001 when it changed). The server has already checked the change.
create function public.merchant_khata_save(clerk_user text, expected_version bigint, new_khata jsonb)
returns table (merchant_id uuid, version bigint)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare target uuid;
begin
  if expected_version is null then raise exception 'A save needs the version it replaces' using errcode = '22023'; end if;
  select m.merchant_id into target from public.merchant_members m join public.profiles p on p.id = m.profile_id
  where p.clerk_user_id = clerk_user;
  if target is null then raise exception 'This account has no shop' using errcode = '42501'; end if;
  return query select * from private.write_khata(null, target, expected_version, new_khata);
end $$;

revoke all on function public.merchant_khata_get(text, boolean) from public, anon, authenticated;
revoke all on function public.merchant_khata_create(text, jsonb) from public, anon, authenticated;
revoke all on function public.merchant_khata_adopt(text, uuid) from public, anon, authenticated;
revoke all on function public.merchant_khata_save(text, bigint, jsonb) from public, anon, authenticated;
grant execute on function public.merchant_khata_get(text, boolean) to service_role;
grant execute on function public.merchant_khata_create(text, jsonb) to service_role;
grant execute on function public.merchant_khata_adopt(text, uuid) to service_role;
grant execute on function public.merchant_khata_save(text, bigint, jsonb) to service_role;

$mig$;
    insert into pg_temp.migrations_applied values (4, '20261210150000_merchant_accounts');
  end if;

  -- ==============================================================================================================
  -- supabase/migrations/20261210170000_merchant_staff.sql
  -- ==============================================================================================================
  if to_regclass('public.merchant_invites') is null then
    execute $mig$
-- Staff on a shop (plan B3, 10 December 2026). Apply only with the owner's explicit go-ahead, after
-- 20261210150000_merchant_accounts.sql.
-- The owner invites a person by email. That person signs in with Clerk using that address (the server reads the
-- account's verified addresses from Clerk, never from the browser) and chooses to join. Staff record entries and queue
-- payouts; they never approve payouts or change the business, vendor bank details or AutoPay. The server enforces
-- those limits on every save (public/khata/khata-rules.js) and approves payouts for owners only (/api/khata).
-- Every function here takes the verified Clerk user id from the server and is callable by the service role only.

create table public.merchant_invites (
  merchant_id uuid not null references public.khata_ledgers(merchant_id) on delete cascade,
  email text not null check (email = lower(email) and char_length(email) between 3 and 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  invited_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (merchant_id, email)
);
create index merchant_invites_email on public.merchant_invites (email);
alter table public.merchant_invites enable row level security;
revoke all on table public.merchant_invites from public, anon, authenticated;

-- The shop the caller owns, locked, or 42501.
create function private.merchant_owned(clerk_user text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare target uuid;
begin
  select m.merchant_id into target from public.merchant_members m join public.profiles p on p.id = m.profile_id
    where p.clerk_user_id = clerk_user and m.role = 'owner' for update of m;
  if target is null then raise exception 'Only the shop owner can do that' using errcode = '42501'; end if;
  return target;
end $$;
revoke all on function private.merchant_owned(text) from public, anon, authenticated;

-- The caller's team: every member, and for the owner also the open invitations. Nothing for a non-member.
create function public.merchant_team(clerk_user text)
returns table (kind text, member_id uuid, display_name text, handle text, role text, email text, since timestamptz, is_me boolean)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare me uuid; target uuid; my_role text;
begin
  select p.id, m.merchant_id, m.role into me, target, my_role from public.profiles p
    join public.merchant_members m on m.profile_id = p.id where p.clerk_user_id = clerk_user;
  if target is null then return; end if;
  return query select 'member', m.profile_id, p.display_name, p.handle, m.role, null::text, m.joined_at, m.profile_id = me
    from public.merchant_members m join public.profiles p on p.id = m.profile_id
    where m.merchant_id = target order by m.role = 'staff', m.joined_at;
  if my_role = 'owner' then
    return query select 'invite', null::uuid, null::text, null::text, 'staff', i.email, i.created_at, false
      from public.merchant_invites i where i.merchant_id = target order by i.created_at;
  end if;
end $$;

-- Owner only. Asking twice is the same invitation; at most 10 are open at a time (54000).
create function public.merchant_invite(clerk_user text, invitee text)
returns void language plpgsql security definer set search_path = '' as $$
declare target uuid := private.merchant_owned(clerk_user); me uuid;
begin
  select p.id into me from public.profiles p where p.clerk_user_id = clerk_user;
  if not exists (select 1 from public.merchant_invites i where i.merchant_id = target and i.email = lower(invitee))
    and (select count(*) from public.merchant_invites i where i.merchant_id = target) >= 10 then
    raise exception 'Too many open invitations' using errcode = '54000';
  end if;
  insert into public.merchant_invites (merchant_id, email, invited_by) values (target, lower(invitee), me)
    on conflict (merchant_id, email) do nothing;
end $$;

create function public.merchant_invite_revoke(clerk_user text, invitee text)
returns void language plpgsql security definer set search_path = '' as $$
declare target uuid := private.merchant_owned(clerk_user);
begin
  delete from public.merchant_invites i where i.merchant_id = target and i.email = lower(invitee);
end $$;

-- Owner only; the owner can't be removed. P0002 when that person is not staff here.
create function public.merchant_member_remove(clerk_user text, member uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare target uuid := private.merchant_owned(clerk_user);
begin
  delete from public.merchant_members m where m.merchant_id = target and m.profile_id = member and m.role = 'staff';
  if not found then raise exception 'No such staff member' using errcode = 'P0002'; end if;
end $$;

-- Invitations for the caller's verified email addresses, which the server read from Clerk. Shop name only.
create function public.merchant_invites_for(clerk_user text, emails text[])
returns table (merchant_id uuid, shop_name text)
language sql security definer set search_path = '' stable as $$
  select distinct on (i.merchant_id) i.merchant_id, k.khata->'merchant'->>'name'
    from public.merchant_invites i join public.khata_ledgers k on k.merchant_id = i.merchant_id
    where i.email = any (select lower(e) from unnest(emails) e)
      and not exists (select 1 from public.merchant_members m join public.profiles p on p.id = m.profile_id
        where p.clerk_user_id = clerk_user and m.merchant_id = i.merchant_id)
    order by i.merchant_id, i.created_at;
$$;

-- Joins as staff with an invitation for one of the caller's verified addresses, which it then uses up.
-- 23505 when the person already belongs to a shop; P0002 when there is no such invitation.
create function public.merchant_join(clerk_user text, target uuid, emails text[])
returns table (merchant_id uuid, role text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare me uuid := private.merchant_profile(clerk_user);
begin
  if exists (select 1 from public.merchant_members m where m.profile_id = me) then
    raise exception 'This account already has a shop' using errcode = '23505';
  end if;
  perform 1 from public.merchant_invites i where i.merchant_id = target and i.email = any (select lower(e) from unnest(emails) e) for update;
  if not found then raise exception 'No such invitation' using errcode = 'P0002'; end if;
  delete from public.merchant_invites i where i.merchant_id = target and i.email = any (select lower(e) from unnest(emails) e);
  insert into public.merchant_members (merchant_id, profile_id, role) values (target, me, 'staff');
  return query select target, 'staff'::text;
end $$;

-- Staff leave on their own; an owner can't (42501).
create function public.merchant_leave(clerk_user text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.merchant_members m using public.profiles p
    where p.id = m.profile_id and p.clerk_user_id = clerk_user and m.role = 'staff';
  if not found then raise exception 'Only staff can leave a shop' using errcode = '42501'; end if;
end $$;

revoke all on function public.merchant_team(text) from public, anon, authenticated;
revoke all on function public.merchant_invite(text, text) from public, anon, authenticated;
revoke all on function public.merchant_invite_revoke(text, text) from public, anon, authenticated;
revoke all on function public.merchant_member_remove(text, uuid) from public, anon, authenticated;
revoke all on function public.merchant_invites_for(text, text[]) from public, anon, authenticated;
revoke all on function public.merchant_join(text, uuid, text[]) from public, anon, authenticated;
revoke all on function public.merchant_leave(text) from public, anon, authenticated;
grant execute on function public.merchant_team(text) to service_role;
grant execute on function public.merchant_invite(text, text) to service_role;
grant execute on function public.merchant_invite_revoke(text, text) to service_role;
grant execute on function public.merchant_member_remove(text, uuid) to service_role;
grant execute on function public.merchant_invites_for(text, text[]) to service_role;
grant execute on function public.merchant_join(text, uuid, text[]) to service_role;
grant execute on function public.merchant_leave(text) to service_role;

$mig$;
    insert into pg_temp.migrations_applied values (5, '20261210170000_merchant_staff');
  end if;

  -- ==============================================================================================================
  -- supabase/migrations/20261211192312_shared_personal_groups.sql
  -- ==============================================================================================================
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'personal_groups_request') then
    execute $mig$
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
$mig$;
    insert into pg_temp.migrations_applied values (6, '20261211192312_shared_personal_groups');
  end if;

  -- ==============================================================================================================
  -- supabase/migrations/20261212073021_shared_expense_ledger.sql
  -- ==============================================================================================================
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'personal_ledger_request') then
    execute $mig$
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
$mig$;
    insert into pg_temp.migrations_applied values (7, '20261212073021_shared_expense_ledger');
  end if;

  -- ==============================================================================================================
  -- supabase/migrations/20261212073728_shared_settlements.sql
  -- ==============================================================================================================
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'personal_settlement_request') then
    execute $mig$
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
$mig$;
    insert into pg_temp.migrations_applied values (8, '20261212073728_shared_settlements');
  end if;

  -- ==============================================================================================================
  -- supabase/migrations/20261212090000_personal_account_overview.sql
  -- ==============================================================================================================
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'personal_account_overview') then
    execute $mig$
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
$mig$;
    insert into pg_temp.migrations_applied values (9, '20261212090000_personal_account_overview');
  end if;
end $apply$;

commit;
select coalesce(string_agg(migration, ', ' order by step), 'Nothing to do: all account migrations were already applied') as applied
from pg_temp.migrations_applied;
