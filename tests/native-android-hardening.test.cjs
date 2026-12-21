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
