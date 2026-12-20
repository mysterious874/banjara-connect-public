const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const read = (file) => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8')

test('reports INSERT and SELECT policies are consolidated without weakening predicates', () => {
  const source = read('supabase/migrations/20261220062215_consolidate_reports_rls_policies.sql')
  assert.match(source, /reports_insert_own/)
  assert.match(source, /reports_insert_profile_own/)
  assert.match(source, /reports_select_admin/)
  assert.match(source, /reports_select_own/)
  assert.match(source, /string_agg\\(format\\('\\(%s\\)'/)
  assert.match(source, /create policy reports_insert_authenticated/)
  assert.match(source, /create policy reports_select_authenticated/)
})

test('group membership helper RPCs cannot inspect another user membership or admin status', () => {
  const source = read('supabase/migrations/20261220062253_restrict_group_membership_helper_to_self.sql')
  assert.equal((source.match(/p_user_id = auth\\.uid\\(\\)/g) || []).length, 2)
  assert.equal((source.match(/where user_id = auth\\.uid\\(\\)/g) || []).length, 2)
  assert.match(source, /security definer/i)
  assert.match(source, /pg_temp/i)
})
