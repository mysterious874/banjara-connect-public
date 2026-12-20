const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const read = (file) => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8')

test('service worker does not replace unrelated notifications and restricts click navigation to this origin', () => {
  const source = read('src/sw.ts')
  assert.match(source, /tag: data\.tag \|\| undefined/)
  assert.match(source, /renotify: Boolean\(data\.tag\)/)
  assert.match(source, /requestedUrl\.origin === self\.location\.origin/)
  assert.doesNotMatch(source, /tag: 'banjara-connect'/)
})

test('sign-out proceeds even if push subscription cleanup fails', () => {
  const source = read('src/hooks/AuthProvider.tsx')
  const start = source.indexOf('async function signOut()')
  const end = source.indexOf('\n  }', start)
  assert.ok(start >= 0 && end > start)
  const handler = source.slice(start, end)
  assert.match(handler, /try\s*\{[\s\S]*unregisterPushNotifications\(\)/)
  assert.match(handler, /catch\s*\(error\)/)
  assert.match(handler, /return supabase\.auth\.signOut\(\)/)
})

test('theme initialization keeps light and dark classes mutually exclusive', () => {
  const source = read('src/main.tsx')
  const app = read('src/App.tsx')
  assert.match(source, /classList\.toggle\('theme-light', resolved === 'light'\)/)
  assert.match(source, /classList\.toggle\('theme-dark', resolved === 'dark'\)/)
  assert.match(source, /dataset\.theme = saved/)
  assert.match(source, /\|\| 'light'/)
  assert.doesNotMatch(app, /const applyTheme =/)
})

test('production build runs the automated test suite before typecheck and bundling', () => {
  const pkg = JSON.parse(read('package.json'))
  assert.equal(pkg.scripts.test, 'node --test tests/*.test.cjs')
  assert.match(pkg.scripts.build, /^npm test && tsc --noEmit && vite build$/)
})
