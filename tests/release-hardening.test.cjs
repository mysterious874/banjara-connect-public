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


test('theme stylesheet is loaded last and nested button labels inherit the control foreground', () => {
  const main = read('src/main.tsx')
  const themeCss = read('src/styles/theme-accessibility.css')
  assert.ok(main.indexOf("import './styles/theme-accessibility.css'") > main.indexOf("import './styles/light-mode-polish.css'"))
  assert.match(themeCss, /\.button[^\{]*\{[\s\S]*?-webkit-text-fill-color:\s*#fff\s*!important/)
  assert.match(themeCss, /:where\(\*\)[\s\S]*color:\s*inherit\s*!important/)
  assert.match(themeCss, /\.button--outline[\s\S]*color:\s*#861027\s*!important/)
})

test('PWA cache recovery only runs for stale module or chunk loading failures', () => {
  const html = read('index.html')
  assert.match(html, /failed to fetch dynamically imported module/)
  assert.match(html, /failedModuleScript/)
  assert.match(html, /isStaleModuleError\(event\.reason\)/)
  assert.doesNotMatch(html, /unhandledrejection',\s*\(\)\s*=>\s*void recover\(\)/)
})

test('stored theme preference is validated before applying document theme classes', () => {
  const main = read('src/main.tsx')
  assert.match(main, /stored === 'light' \|\| stored === 'dark' \|\| stored === 'system'/)
})
