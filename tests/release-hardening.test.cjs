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
  assert.ok(themeCss.includes('-webkit-text-fill-color: #ffffff !important;'))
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


function contrastRatio(foreground, background) {
  const luminance = (hex) => {
    const rgb = hex.replace('#', '').match(/.{2}/g).map((value) => parseInt(value, 16) / 255)
    const linear = rgb.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
  }
  const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a)
  return (values[0] + 0.05) / (values[1] + 0.05)
}

test('Connect light and dark theme text pairs meet WCAG AA contrast', () => {
  const pairs = [
    ['#ffffff', '#b5122b'],
    ['#ffffff', '#c92b45'],
    ['#ffffff', '#9b1d33'],
    ['#ffffff', '#870d22'],
    ['#861027', '#ffffff'],
    ['#492630', '#ffffff'],
    ['#24191b', '#ffffff'],
    ['#6b5559', '#ffffff'],
    ['#76636a', '#ffffff'],
    ['#e9e2e4', '#15181d'],
    ['#e56a80', '#15181d'],
  ]
  for (const [foreground, background] of pairs) {
    assert.ok(contrastRatio(foreground, background) >= 4.5, `insufficient contrast: ${foreground} on ${background}`)
  }
})

test('light theme uses the Connect maroon palette instead of legacy gold buttons', () => {
  const themeCss = read('src/styles/theme-accessibility.css')
  assert.match(themeCss, /html\.theme-light \.button,[\s\S]*?background:\s*#b5122b\s*!important/)
  assert.match(themeCss, /html\.theme-light \.button--outline[\s\S]*?color:\s*#861027\s*!important/)
  assert.match(themeCss, /html\.theme-light body[\s\S]*?#fff7f8\s*!important/)
})


test('light theme preserves white labels on dark media overlay controls', () => {
  const themeCss = read('src/styles/theme-accessibility.css')
  assert.match(themeCss, /\.chat-media-viewer__head button/)
  assert.match(themeCss, /\.story-fullscreen__view-button/)
  assert.match(themeCss, /\.chat-forward-modal__footer > button/)
  assert.match(themeCss, /-webkit-text-fill-color:\s*#ffffff\s*!important/)
})


test('native FCM token is registered for the signed-in user and removed on sign-out', () => {
  const push = read('src/utils/pushNotifications.ts')
  const auth = read('src/hooks/AuthProvider.tsx')
  assert.match(push, /window\.ConnectNative\?\.getFcmToken/)
  assert.match(push, /from\('native_push_tokens'\)\.upsert/)
  assert.match(push, /onConflict: 'user_id,token'/)
  assert.match(push, /unregisterNativePushToken/)
  assert.match(auth, /registerNativePushToken\(user\.id\)/)
  assert.match(auth, /unregisterNativePushToken\(user\?\.id/)
})


test('dark theme uses accessible maroon buttons instead of legacy bright gold', () => {
  const themeCss = read('src/styles/theme-accessibility.css')
  const finalDarkLayer = themeCss.slice(themeCss.lastIndexOf('/* Final dark palette:'))
  assert.match(finalDarkLayer, /html\.theme-dark \.button[\s\S]*?background:\s*#c92b45\s*!important/)
  assert.match(finalDarkLayer, /html\.theme-dark \.button:hover[\s\S]*?background:\s*#9b1d33\s*!important/)
  assert.match(finalDarkLayer, /color:\s*#ffffff\s*!important/)
  assert.doesNotMatch(finalDarkLayer, /#fbbf24|#f59e0b|#e8ad42/)
})


test('dark theme uses softer AA-compliant text and accent colors', () => {
  const themeCss = read('src/styles/theme-accessibility.css')
  assert.match(themeCss, /html\.theme-dark[\s\S]*?--bc-text:\s*#e9e2e4/)
  assert.match(themeCss, /html\.theme-dark \.button--outline[\s\S]*?color:\s*#e56a80\s*!important/)
  assert.match(themeCss, /html\.theme-dark \.button--quiet[\s\S]*?color:\s*#e56a80\s*!important/)
})


test('native call action query is handled by the global incoming-call component', () => {
  const incoming = read('src/components/calling/AppWideIncomingCall.tsx')
  assert.match(incoming, /searchParams\.get\('incomingCall'\)/)
  assert.match(incoming, /searchParams\.get\('callAction'\)/)
  assert.match(incoming, /respond\(action === 'answer'\)/)
  assert.match(incoming, /select\('id'\)\.maybeSingle\(\)/)
})


test('native incoming call actions bypass the startup intro so the action is not lost', () => {
  const app = read('src/App.tsx')
  assert.match(app, /location\.pathname === '\/calls'/)
  assert.match(app, /get\('callAction'\)/)
  assert.match(app, /!nativeCallAction/)
})


test('production Edge Function includes authenticated native Firebase call delivery', () => {
  const fcm = read('supabase/functions/send-chat-push/fcm.ts')
  const handler = read('supabase/functions/send-chat-push/index.ts')
  assert.match(fcm, /FIREBASE_SERVICE_ACCOUNT_JSON/)
  assert.match(fcm, /connect-bcb92/)
  assert.match(fcm, /messages:send/)
  assert.match(fcm, /priority:\s*"high"/)
  assert.match(handler, /sendNativeCallPushes\(admin, recipientIds, call, senderName\)/)
})
