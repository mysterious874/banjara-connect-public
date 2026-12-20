const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const root = path.resolve(__dirname, '..')

test('signup enforces an eight-character minimum in the UI and username-auth edge function', () => {
  const authPage = fs.readFileSync(path.join(root, 'src/pages/AuthPages.tsx'), 'utf8')
  const edgeFunction = fs.readFileSync(path.join(root, 'supabase/functions/username-auth/index.ts'), 'utf8')
  assert.match(authPage, /password\.length < 8/)
  assert.match(authPage, /minLength=\{8\} value=\{password\}/)
  assert.match(edgeFunction, /mode === "signup" \? 8 : 6/)
  assert.match(edgeFunction, /Password must be \$\{minimumPasswordLength\}/)
})
