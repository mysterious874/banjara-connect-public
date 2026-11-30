const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

test('older direct-chat pages hydrate signed media URLs after inserting messages', () => {
  const source = fs.readFileSync(path.resolve(__dirname, '..', 'src/pages/Pages.tsx'), 'utf8')
  const loader = source.slice(source.indexOf('async function loadOlderMessages()'), source.indexOf('function clearLongPressTimer()'))
  assert.match(loader, /hydrateConversationMediaUrls\(page\.messages\)/)
  assert.match(loader, /media_signed_url:\s*hydrated\.media_signed_url/)
  assert.match(loader, /setCached\(/)
})
