const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const root = path.resolve(__dirname, '..')
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), 'utf8')

test('all deployed Connect Edge Function sources are tracked', () => {
  const functions = [
    'username-auth',
    'send-chat-push',
    'livekit-token',
    'delete-account',
    'banjara-ai',
    'ai-moderator',
    'team7-guest-api',
  ]
  for (const name of functions) {
    const source = read(`supabase/functions/${name}/index.ts`)
    assert.match(source, /Deno\.serve/)
    assert.doesNotMatch(source, /-----BEGIN PRIVATE KEY-----|sk-[A-Za-z0-9]{20,}/)
  }
})

test('Edge Function gateway JWT settings are explicit and username-auth remains a public login entry', () => {
  const config = read('supabase/config.toml')
  assert.match(config, /\[functions\.username-auth\]\s*verify_jwt = false/)
  for (const name of ['send-chat-push', 'livekit-token', 'delete-account', 'banjara-ai', 'ai-moderator', 'team7-guest-api']) {
    assert.match(config, new RegExp(`\\[functions\\.${name}\\]\\s*verify_jwt = true`))
  }
})

test('Team7 compatibility endpoint is intentionally retired', () => {
  const source = read('supabase/functions/team7-guest-api/index.ts')
  assert.match(source, /410/)
})
