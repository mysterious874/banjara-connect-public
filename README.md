# Connect — Project guide

Connect is the Banjara community app. The web app is a React + TypeScript + Vite PWA backed by Supabase. The Android native work is maintained separately on `feat/native-android-calling`.

## Local development

1. Install Node.js 24 or a compatible current LTS release.
2. Set these public client values in a local `.env.local`:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY` or `VITE_SUPABASE_PUBLISHABLE_KEY`
3. Run `npm ci`.
4. Run `npm run dev`.

Useful checks:

- `npm test` — automated regression tests.
- `npm run build` — tests, TypeScript check, and production Vite build.
- `npm run preview` — serve the built PWA locally.

Never put a Supabase service-role key, Firebase service-account private key, VAPID private key, or other server secret in a `VITE_*` variable or committed file.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the frontend, backend, deployment, and maintenance map.

## Deployment

The live web app is deployed through Vercel. The production UI branch is `feat/connect-ui-redesign`. The Android-native branch is intentionally separate and must not be merged into the production web branch until its release checks are complete.
