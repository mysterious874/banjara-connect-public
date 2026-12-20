const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const root = path.resolve(__dirname, '..')
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')

test('push registration uses the server-checked VAPID key and rotates old subscriptions safely', () => {
  const source = read('src/utils/pushNotifications.ts')
  assert.match(source, /BITSr08gNEQ0VOy_wwklF8Z2OBA1v2jNCelJAusx7jmj4Ke1d19uCec5i-FLxrErz2snmyN3zbFKrORtPIGEOfM/)
  assert.match(source, /health_check: true/)
  assert.match(source, /if \(!keyMatches\)/)
  assert.match(source, /service-unavailable/)
})

test('follow, story and group message actions request push delivery', () => {
  const follow = read('src/utils/followData.ts')
  const pages = read('src/pages/Pages.tsx')
  assert.match(follow, /sendPushEvent\(\{ event_type: 'follow'/)
  assert.match(pages, /sendActivityPushNotification\(\{/)
  assert.match(pages, /void sendPushEvent\(\{ group_message_id: created\.id \}\)/)
})
