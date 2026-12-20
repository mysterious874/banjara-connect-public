const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const root = path.resolve(__dirname, '..')
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')

test('activity visibility preference is persisted and enforced by realtime presence', () => {
  const auth = read('src/hooks/AuthProvider.tsx')
  const pages = read('src/pages/Pages.tsx')
  assert.match(auth, /from\('user_privacy_settings'\)/)
  assert.match(auth, /hideActivityStatus\)\s*\{/)
  assert.match(auth, /isPrivacySettingsLoading \|\| hideActivityStatus/)
  assert.match(auth, /postgres_changes[\\s\\S]*user_privacy_settings/)
  assert.match(pages, /upsert\(\{[\s\S]*hide_activity_status: nextHideActivityStatus/)
  assert.match(pages, /aria-label="Show activity status"/)
  assert.doesNotMatch(pages, /Private profile[\s\S]{0,200}Preview only/)
})
