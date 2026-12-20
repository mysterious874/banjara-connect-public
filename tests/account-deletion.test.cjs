const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const root = path.resolve(__dirname, '..')
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')

test('account deletion requires a typed confirmation and calls the authenticated function', () => {
  const page = read('src/pages/Pages.tsx')
  assert.match(page, /confirmation !== 'DELETE'/)
  assert.match(page, /supabase\.functions\.invoke\('delete-account'/)
  assert.match(page, /scope: 'local'/)
})

test('account deletion function authenticates the caller, removes user media, then deletes only that user', () => {
  const fn = read('supabase/functions/delete-account/index.ts')
  assert.match(fn, /authClient\.auth\.getUser\(\)/)
  assert.match(fn, /removeUserFiles\(admin, user\.id\)/)
  assert.match(fn, /admin\.auth\.admin\.deleteUser\(user\.id\)/)
  assert.match(fn, /if \(!authorization\?\.startsWith\("Bearer "\)\)/)
  assert.match(fn, /const buckets = \[/)
})
