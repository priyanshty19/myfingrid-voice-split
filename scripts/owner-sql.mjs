// Paste-ready SQL for the owner (Supabase dashboard, SQL Editor), built only from supabase/migrations and
// supabase/tests. `npm run owner-sql` rewrites supabase/owner-steps/; test/owner-sql.test.js keeps them in step.
// The migration bodies are unchanged: each runs only if what it creates is missing, in one transaction per file.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (file) => readFileSync(root + file, 'utf8').replace(/\r\n/g, '\n').replace(/\n+$/, '');
const rule = '-- ' + '='.repeat(110);
const body = (name) => read(`supabase/migrations/${name}.sql`).split('\n').filter((line) => line !== 'begin;' && line !== 'commit;').join('\n');
const proc = (name, schema = 'private') => `exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = '${schema}' and p.proname = '${name}')`;
const guestCheck = (digit) => `not exists (select 1 from pg_constraint where conrelid = to_regclass('public.guest_ledgers')
    and conname = 'guest_ledgers_ledger_check' and pg_get_constraintdef(oid) like '%''${digit}''%')`;

// Each earlier migration with the condition that means it is missing. File 0 applies only those.
export const EARLIER = [
  ['20261127161829_private_guest_ledger', `to_regclass('public.guest_ledgers') is null`],
  ['20261127162402_guest_ledger_constraints', `not exists (select 1 from pg_constraint where conrelid = to_regclass('public.guest_ledgers') and conname = 'guest_ledger_required_keys')`],
  ['20261127163844_limit_guest_privileges', `has_table_privilege('authenticated', 'public.guest_ledgers', 'delete')`],
  ['20261128170000_guest_ledger_membership_version', guestCheck(2)],
  ['20261129152814_voice_ai_usage', `to_regclass('private.voice_ai_usage') is null`],
  ['20261209120000_guest_ledger_schema_3', guestCheck(3)],
  ['20261209140000_khata_server', `to_regclass('public.khata_ledgers') is null`],
  ['20261209180000_khata_link_claims', `not ${proc('claim_khata_links')}`],
];
// Optional, so left to the owner: raises the shared AI caps and nothing later needs it.
export const SKIPPED = ['20261209160000_demo_day_ai_quota'];
// The same for the 10 December migrations in file 1, so running it again changes nothing.
export const LATER = [
  ['20261210090000_guest_ledger_history', `not exists (select 1 from pg_trigger where tgname = 'guest_ledger_history_append_only')`],
  ['20261210120000_profiles', `to_regclass('public.profiles') is null`],
  ['20261210130000_profile_upi', `not ${proc('profile_upi_get', 'public')}`],
  ['20261210150000_merchant_accounts', `to_regclass('public.merchant_members') is null`],
  ['20261210170000_merchant_staff', `to_regclass('public.merchant_invites') is null`],
  ['20261211192312_shared_personal_groups', `not ${proc('personal_groups_request', 'public')}`],
  ['20261212073021_shared_expense_ledger', `not ${proc('personal_ledger_request', 'public')}`],
  ['20261212073728_shared_settlements', `not ${proc('personal_settlement_request', 'public')}`],
  ['20261212090000_personal_account_overview', `not ${proc('personal_account_overview', 'public')}`],
];
const TESTS = ['khata_rls', 'guest_ledger_history', 'profiles', 'profile_upi', 'merchant_accounts', 'merchant_staff', 'personal_groups', 'shared_finance'];

// Each migration body runs through execute only when its missing condition holds, and is listed in a temp table.
const guarded = (list, table, tag) => list.map(([name, missing], index) => {
  const sql = body(name);
  if (sql.includes('$mig$') || sql.includes(tag)) throw new Error(`${name} uses a reserved quote tag`);
  return `  ${rule}\n  -- supabase/migrations/${name}.sql\n  ${rule}\n  if ${missing} then\n    execute $mig$\n${sql}\n$mig$;\n    insert into pg_temp.${table} values (${index + 1}, '${name}');\n  end if;`;
});

export function buildOwnerSql() {
  const steps = guarded(EARLIER, 'catch_up_applied', '$catchup$');
  const catchUp = `-- Voice Split: catch up on the earlier migrations (27 November to 9 December 2026) before 1-apply-migrations.sql.
-- Each one runs only if what it creates is missing, in order, all in one transaction: if anything fails, nothing is
-- applied. The bodies are the files in supabase/migrations, unchanged. Left out on purpose:
-- ${SKIPPED[0]} (optional; raises the shared AI caps to 30 a minute and 1,000 a day).
-- How: Supabase dashboard, SQL Editor, New query, paste this whole file, Run. The result lists what it applied.
-- Then run 1-apply-migrations.sql and 2-check-migrations.sql. Contains no keys or personal data.
begin;
drop table if exists pg_temp.catch_up_applied;
create temp table catch_up_applied (step int, migration text);

do $catchup$
begin
${steps.join('\n\n')}
end $catchup$;

commit;
select coalesce(string_agg(migration, ', ' order by step), 'Nothing: every earlier migration was already there') as applied
from pg_temp.catch_up_applied;
`;

  const apply = `-- Voice Split: apply the account migrations (10–12 December 2026) (PRs #23, #25, #26, #31, #33), in order, as one transaction.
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
  if to_regclass('public.khata_ledgers') is null or to_regclass('public.khata_heads') is null or not ${proc('write_khata')} then
    missing := missing || 'the server khata (20261209140000_khata_server.sql)'::text;
  end if;
  if not ${proc('claim_khata_links')} then
    missing := missing || 'pay-link claims (20261209180000_khata_link_claims.sql)'::text;
  end if;
  if cardinality(missing) > 0 then
    raise exception 'Run 0-catch-up-migrations.sql first, then this file again. Missing: %', array_to_string(missing, '; ');
  end if;

${guarded(LATER, 'migrations_applied', '$apply$').join('\n\n')}
end $apply$;

commit;
select coalesce(string_agg(migration, ', ' order by step), 'Nothing to do: all account migrations were already applied') as applied
from pg_temp.migrations_applied;
`;

  const check = `-- Voice Split: SQL checks for the server khata and the account migrations (10–12 December 2026). Run after 1-apply-migrations.sql.
-- Each check uses fictional data and rolls back, so this changes nothing. Success: it finishes without an error.
-- An error names what failed; stop there and share the message.
${TESTS.map((name) => `${rule}\n-- supabase/tests/${name}.sql\n${rule}\n${read(`supabase/tests/${name}.sql`)}`).join('\n\n')}
`;
  return { '0-catch-up-migrations.sql': catchUp, '1-apply-migrations.sql': apply, '2-check-migrations.sql': check };
}

export const migrationNames = () => readdirSync(root + 'supabase/migrations').filter((f) => f.endsWith('.sql')).map((f) => f.slice(0, -4)).sort();

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [file, sql] of Object.entries(buildOwnerSql())) writeFileSync(`${root}supabase/owner-steps/${file}`, sql);
  console.log('Wrote supabase/owner-steps/0-catch-up-migrations.sql, 1-apply-migrations.sql and 2-check-migrations.sql.');
}
