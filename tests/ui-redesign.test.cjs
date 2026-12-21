const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const root = path.resolve(__dirname, '..')
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), 'utf8')

test('App exposes Calls and dedicated group information routes', () => {
  const app = read('src/App.tsx')
  assert.match(app, /path="calls"/)
  assert.match(app, /path="community\/groups\/:groupId\/info"/)
  assert.match(app, /CallsPage/)
  assert.match(app, /CommunityGroupInfoPage/)
})

test('mobile navigation contains exactly the redesigned primary tabs', () => {
  const navigation = read('src/components/navigation.tsx')
  const mobileStart = navigation.indexOf('const mobileItems = [')
  const mobileEnd = navigation.indexOf(']\n\nfunction useUnreadChatCount', mobileStart)
  const mobileBlock = navigation.slice(mobileStart, mobileEnd)
  for (const label of ['Home', 'Chats', 'Connect', 'Create', 'Community']) {
    assert.match(mobileBlock, new RegExp(`label: '${label}'`))
  }
  for (const label of ['Calls', 'Alerts', 'More']) {
    assert.doesNotMatch(mobileBlock, new RegExp(`label: '${label}'`))
  }
})

test('desktop navigation includes Calls', () => {
  const navigation = read('src/components/navigation.tsx')
  assert.match(navigation, /to: '\/calls', label: 'Calls'/)
})

test('chat list redesign provides search and all primary filters', () => {
  const pages = read('src/pages/Pages.tsx')
  assert.match(pages, /chatSearch/)
  assert.match(pages, /chatFilter/)
  for (const label of ['All', 'Direct', 'Groups', 'calls']) {
    assert.ok(pages.includes(label), `missing chat filter label: ${label}`)
  }
  assert.match(pages, /aria-label="Search conversations"/)
})

test('UI uses real existing route targets for Calls and group navigation', () => {
  const app = read('src/App.tsx')
  const calls = read('src/pages/CallsPage.tsx')
  const pages = read('src/pages/Pages.tsx')
  const navigation = read('src/components/navigation.tsx')
  assert.match(app, /import\('\.\/pages\/CallsPage'\)/)
  assert.match(calls, /export function CallsPage/)
  assert.match(calls, /to=\{`\/chat\/\$\{conversation\.id\}`\}/)
  assert.match(pages, /export function CommunityGroupInfoPage/)
  assert.match(pages, /`\/community\/groups\/\$\{groupId\}`/)
  assert.match(navigation, /to: '\/chat'/)
  assert.match(navigation, /to: '\/community'/)
})

test('redesign stylesheet includes mobile safe area and desktop layout rules', () => {
  const css = read('src/styles/connect-structure.css')
  assert.match(css, /@media \(min-width: 900px\)/)
  assert.match(css, /\.chat-home-header/)
  assert.match(css, /\.structure-search/)
  assert.match(css, /\.calls-list/)
  assert.match(css, /\.group-info-page/)
})
