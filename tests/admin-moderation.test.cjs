const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const root = path.resolve(__dirname, '..')

test('moderation queue is routed and protected by database admin checks', () => {
  const app = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8')
  const pages = fs.readFileSync(path.join(root, 'src/pages/Pages.tsx'), 'utf8')
  const migration = fs.readFileSync(path.join(root, 'supabase/migrations/20261220060017_add_admin_moderation_queue.sql'), 'utf8')
  assert.match(app, /path="admin\/reports"/)
  assert.match(pages, /supabase\.rpc\('load_admin_reports'/)
  assert.match(pages, /supabase\.rpc\('update_admin_report'/)
  assert.match(pages, /profile\?\.is_admin/)
  assert.match(migration, /where id = auth\.uid\(\) and is_admin = true/gi)
  assert.match(migration, /revoke all on function public\.load_admin_reports/i)
  assert.match(migration, /grant execute on function public\.load_admin_reports\(integer, integer\) to authenticated/i)
})
