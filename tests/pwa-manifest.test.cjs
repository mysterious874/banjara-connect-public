const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

test('PWA manifest declares the Connect app identity and SVG brand icons', () => {
  const config = fs.readFileSync(path.resolve(__dirname, '..', 'vite.config.ts'), 'utf8')
  assert.match(config, /name: 'Connect'/)
  assert.match(config, /short_name: 'Connect'/)
  assert.match(config, /display: 'standalone'/)
  assert.match(config, /src: '\/banjara-mark\.svg', sizes: 'any', type: 'image\/svg\+xml', purpose: 'any'/)
  assert.match(config, /src: '\/banjara-mark-maskable\.svg', sizes: 'any', type: 'image\/svg\+xml', purpose: 'maskable'/)
})
