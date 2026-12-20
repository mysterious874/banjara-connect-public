const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const root = path.resolve(__dirname, '..')
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')

test('profile report action routes to the authenticated profile-report flow', () => {
  const pages = read('src/pages/Pages.tsx')
  assert.match(pages, /\/report\?target=user&id=\$\{encodeURIComponent\(profile\.id\)\}/)
  assert.match(pages, /supabase\.rpc\('report_user'/)
  assert.match(pages, /p_reported_user_id: targetId/)
  assert.doesNotMatch(pages, /Profile reports are unsupported/)
})

test('profile report migration enforces authentication, non-self reporting and duplicate protection', () => {
  const migration = read('supabase/migrations/20261220054850_add_secure_profile_reporting.sql')
  assert.match(migration, /v_reporter_id uuid := auth\.uid\(\)/i)
  assert.match(migration, /p_reported_user_id = v_reporter_id/i)
  assert.match(migration, /r\.status in \('open', 'reviewing'\)/i)
  assert.match(migration, /revoke all on function public\.report_user/i)
  assert.match(migration, /grant execute on function public\.report_user\(uuid, text, text\) to authenticated/i)
  const hardening = read('supabase/migrations/20261220060359_harden_report_rls_and_use_invoker_functions.sql')
  assert.match(hardening, /security invoker/i)
  assert.match(hardening, /reports_insert_profile_own/i)
  assert.match(hardening, /reports_one_open_profile_report_per_reporter/i)
})
