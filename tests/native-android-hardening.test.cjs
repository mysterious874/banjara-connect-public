const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const root = path.resolve(__dirname, '..')

test('Android app does not crash when Firebase config is not supplied', () => {
  const activity = fs.readFileSync(path.join(root, 'android/app/src/main/java/com/banjaraconnect/app/MainActivity.kt'), 'utf8')
  assert.match(activity, /FirebaseApp\.getApps\(this\)\.isEmpty\(\)\) return/)
  assert.match(activity, /refreshFcmTokenIfConfigured\(\)/)
  assert.ok(activity.indexOf('FirebaseApp.getApps(this).isEmpty()) return') < activity.indexOf('FirebaseMessaging.getInstance().token'))
})


test('incoming call activity stops ringing on dismissal, back, and destruction', () => {
  const activity = fs.readFileSync(path.join(root, 'android/app/src/main/java/com/banjaraconnect/app/IncomingCallActivity.kt'), 'utf8')
  assert.match(activity, /override fun onDestroy\(\)[\s\S]*?stopRinging\(\)/)
  assert.match(activity, /override fun onBackPressed\(\)[\s\S]*?stopRinging\(\)/)
  assert.match(activity, /override fun onNewIntent\(intent: Intent\)[\s\S]*?showCall\(intent\)/)
})

test('ringtone playback prepares asynchronously and full-screen permission does not hijack startup', () => {
  const ringtone = fs.readFileSync(path.join(root, 'android/app/src/main/java/com/banjaraconnect/app/CallRingtoneService.kt'), 'utf8')
  const main = fs.readFileSync(path.join(root, 'android/app/src/main/java/com/banjaraconnect/app/MainActivity.kt'), 'utf8')
  assert.match(ringtone, /prepareAsync\(\)/)
  assert.doesNotMatch(ringtone, /\.prepare\(\)/)
  assert.match(main, /Do not force users out of the app into Settings during startup/)
})


test('Android WebView supports safe media uploads and Connect-origin microphone/camera requests', () => {
  const activity = fs.readFileSync(path.join(root, 'android/app/src/main/java/com/banjaraconnect/app/MainActivity.kt'), 'utf8')
  const manifest = fs.readFileSync(path.join(root, 'android/app/src/main/AndroidManifest.xml'), 'utf8')
  assert.match(activity, /override fun onShowFileChooser/)
  assert.match(activity, /WebChromeClient\.FileChooserParams\.parseResult/)
  assert.match(activity, /request\.origin\.host != CONNECT_HOST/)
  assert.match(activity, /PermissionRequest\.RESOURCE_AUDIO_CAPTURE/)
  assert.match(activity, /PermissionRequest\.RESOURCE_VIDEO_CAPTURE/)
  assert.match(manifest, /android\.permission\.CAMERA/)
  assert.match(manifest, /android\.permission\.RECORD_AUDIO/)
})
