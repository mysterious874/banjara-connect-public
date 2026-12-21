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


test('native call push uses Firebase HTTP v1 with high-priority data-only call payloads', () => {
  const source = read('supabase/functions/send-chat-push/fcm.ts')
  const handler = read('supabase/functions/send-chat-push/index.ts')
  assert.match(source, /FIREBASE_SERVICE_ACCOUNT_JSON/)
  assert.match(source, /firebase\.messaging/)
  assert.match(source, /messages:send/)
  assert.match(source, /priority:\s*"high"/)
  assert.match(source, /type:\s*"incoming_call"/)
  assert.match(source, /call_id:\s*call\.id/)
  assert.match(handler, /sendNativeCallPushes\(admin, recipientIds, call, senderName\)/)
})

test('native incoming call actions are carried from Android to the authenticated web call flow', () => {
  const activity = read('android/app/src/main/java/com/banjaraconnect/app/IncomingCallActivity.kt')
  const service = read('android/app/src/main/java/com/banjaraconnect/app/ConnectMessagingService.kt')
  const main = read('android/app/src/main/java/com/banjaraconnect/app/MainActivity.kt')
  const incoming = read('src/components/calling/AppWideIncomingCall.tsx')
  const app = read('src/App.tsx')
  assert.match(activity, /text = "Answer"/)
  assert.match(activity, /text = "Reject"/)
  assert.match(activity, /EXTRA_INCOMING_CALL_ACTION, action/)
  assert.match(activity, /override fun onBackPressed\(\)\s*\{\s*openConnect\("reject"\)/)
  assert.match(service, /\.addAction\([\s\S]*"Answer"/)
  assert.match(service, /\.addAction\([\s\S]*"Reject"/)
  assert.match(service, /RingtoneManager\.getDefaultUri/)
  assert.match(service, /startForegroundService\(this, Intent\(this, CallRingtoneService::class\.java\)\)/)
  assert.match(main, /callAction=\$it/)
  assert.match(incoming, /searchParams\.get\('callAction'\)/)
  assert.match(incoming, /respond\(action === 'answer'\)/)
  assert.match(incoming, /select\('id'\)\.maybeSingle\(\)/)
  assert.match(app, /!nativeCallAction/)
})

test('native FCM token is removed from the signed-in account during sign-out', () => {
  const push = read('src/utils/pushNotifications.ts')
  const auth = read('src/hooks/AuthProvider.tsx')
  assert.match(push, /from\('native_push_tokens'\)/)
  assert.match(push, /\.delete\(\)/)
  assert.match(auth, /unregisterNativePushToken\(user\?\.id/)
})


test('native incoming call screen applies Android 16 system bar insets', () => {
  const activity = read('android/app/src/main/java/com/banjaraconnect/app/IncomingCallActivity.kt')
  assert.match(activity, /WindowInsetsCompat\.Type\.systemBars\(\)/)
  assert.match(activity, /ViewCompat\.setOnApplyWindowInsetsListener/)
})
