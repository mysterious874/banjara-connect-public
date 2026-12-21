const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const read = (file) => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8')

test('community hub is routed as a separately lazy-loaded page and linked from Community', () => {
  const app = read('src/App.tsx')
  const community = read('src/pages/Pages.tsx')
  assert.match(app, /lazy\(\(\) => import\('\.\/pages\/CommunityHubPage'\)/)
  assert.match(app, /path="community-hub"/)
  assert.match(community, /to="\/community-hub"/)
})

test('community hub supports events, jobs, education, business and help requests', () => {
  const page = read('src/pages/CommunityHubPage.tsx')
  for (const kind of ['event', 'job', 'education', 'business', 'help']) {
    assert.match(page, new RegExp(`value: '${kind}'`))
  }
  assert.match(page, /Submit for review/)
  assert.match(page, /moderate\(resource\.id, 'published'\)/)
})

test('community resource migration restricts visibility and moderation with RLS', () => {
  const migration = read('supabase/migrations/20261220093215_community_platform_hub.sql')
  const grants = read('supabase/migrations/20261220093314_harden_community_resource_column_grants.sql')
  const moderation = read('supabase/migrations/20261220093505_tighten_community_resource_moderation.sql')
  const index = read('supabase/migrations/20261220093654_index_community_resource_reviewers.sql')
  assert.match(migration, /enable row level security/i)
  assert.match(migration, /status = 'published'/)
  assert.match(migration, /user_id = \(select auth\.uid\(\)\)/)
  assert.match(migration, /p\.is_admin = true/)
  assert.match(migration, /status text not null default 'pending'/)
  assert.match(migration, /revoke all on public\.community_resources from anon/i)
  assert.match(grants, /revoke insert on public\.community_resources from authenticated/i)
  assert.match(grants, /grant insert \(user_id, kind, title, description/)
})

test('member directory can filter profiles by city and verification status', () => {
  const community = read('src/pages/Pages.tsx')
  assert.match(community, /Filter by city or district/)
  assert.match(community, /Verified members only/)
  assert.match(community, /user\.is_verified/)
})

test('community guidelines are reachable from the hub and include privacy and anti-abuse rules', () => {
  const app = read('src/App.tsx')
  const hub = read('src/pages/CommunityHubPage.tsx')
  const guidelines = read('src/pages/CommunityGuidelinesPage.tsx')
  assert.match(app, /path="community-guidelines"/)
  assert.match(hub, /to="\/community-guidelines"/)
  assert.match(guidelines, /harassment/i)
  assert.match(guidelines, /bank details/i)
  assert.match(guidelines, /Report a concern/)
})
