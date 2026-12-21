# Connect architecture and maintenance map

## 1. Frontend

| Path | Responsibility |
| --- | --- |
| `src/main.tsx` | Browser entry point, global theme synchronization, React providers, router, and PWA update prompt. |
| `src/App.tsx` | Route definitions, lazy page loading, startup intro, and app-level error recovery. |
| `src/hooks/AuthProvider.tsx` | Supabase authentication/session state shared by the app. |
| `src/layouts/AppLayout.tsx` | Authenticated shell, navigation, route outlet, and incoming-call overlay. |
| `src/components/` | Reusable UI, navigation, feed, stories, PWA install/update, and calling components. |
| `src/pages/Pages.tsx` | Current legacy page collection. It is large; split it by feature in a separately tested refactor rather than moving code blindly. |
| `src/pages/AuthPages.tsx` | Splash, login, and signup screens. |
| `src/pages/CommunityHubPage.tsx` | Moderated community resources: events, jobs, education, businesses, and help requests. |
| `src/pages/CommunityGuidelinesPage.tsx` | Community conduct, privacy, safety, and moderation guidance. |
| `src/pages/CallsPage.tsx` | Standalone, lazy-loaded calls list and call-invite controls. |
| `src/pages/CreatePostDestinationPage.tsx` | Create-post destination and composer flow. |
| `src/utils/` | Supabase data access, media, push, realtime, caching, and validation helpers. |
| `src/types/app.ts` | Shared TypeScript data types. |
| `src/styles/` | Global styles and the ordered chat/theme/layout overrides. |

### Startup and theme flow

- `src/main.tsx` owns theme application and listens for the app's theme-change event, cross-tab storage changes, and operating-system theme changes.
- `src/App.tsx` owns the startup intro and one idle route-module warm-up. It should not duplicate theme or preload logic.
- The stylesheet import order in `src/main.tsx` is intentional. Later files override earlier styles; do not remove an override without checking its selectors and running the UI regression suite.

## 2. Supabase backend

The Connect Supabase project contains the app's public-schema tables, RLS policies, SQL functions, storage access, and Edge Functions.

### Edge Functions

- `username-auth` — username-based authentication flow.
- `send-chat-push` — authenticated web-push delivery for messages, activity events, and the current web incoming-call push path. Its `pushCore.ts` file contains validation and delivery helpers.
- `livekit-token` — authenticated LiveKit access-token issuance.
- `delete-account` — account deletion workflow.
- `banjara-ai` — assistant backend.
- `ai-moderator` — moderation backend.
- `team7-guest-api` — retired compatibility endpoint returning HTTP 410; retained for legacy callers, not used by the current app.

### Database safety

- Migrations are the schema history. Do not delete or rewrite applied migration files as routine cleanup.
- Keep RLS enabled and preserve ownership/role checks. Do not drop tables, policies, functions, or indexes just because a linter reports low usage.
- Internal event tables may intentionally have RLS enabled without client policies because they are accessed through trusted server-side code.
- The native Android token table is `native_push_tokens`. The web frontend now registers the Android bridge token for a signed-in user and removes it during sign-out; the table had zero rows at audit time, so device-side registration still needs confirmation. `send-chat-push` does not dispatch Firebase Cloud Messaging, and native Answer/Reject actions remain incomplete.
- The Supabase project also contains `kshanchitra_enquiries` and the `kshanchitra-admin` Edge Function. These belong to the separate photo-studio workflow and are out of scope for Connect cleanup. Do not modify or delete them.

### Source-of-truth notes

- The active Supabase project has 60 applied migration versions, while the current production branch contains 29 migration files. Thirty-eight remote version prefixes do not have an exact matching filename in the current branch. Some may be timestamp/name mismatches rather than missing schema logic. This is migration-source drift, not a runtime failure. Do not reset the database or add schema migrations until the history is reconciled.
- The deployed source for all seven Connect Edge Functions is tracked under `supabase/functions/`; gateway JWT settings are recorded in `supabase/config.toml`. `username-auth` intentionally has `verify_jwt = false`; all other Connect functions require JWT verification.
- The project has 33 public tables with RLS enabled. The security advisor reports 29 SECURITY DEFINER functions with explicit search paths and none executable by the `anon` role; 20 are executable by `authenticated`. Three internal event tables intentionally have no client-facing policies.
- Storage has five Connect buckets. Profile avatars are public-read; stories, chat media, group media and community media are private and have owner/member access policies.

## 3. Android

The Android project lives under `android/` on `feat/native-android-calling`, not on the production PWA branch. It wraps the web app and contains the FCM messaging service, incoming-call notification activity, and ringtone foreground service. A successful debug build proves compilation only; it does not prove real incoming-call delivery or a complete in-call experience.

## 4. Build and deployment

- `package.json` is the source of the npm scripts; `package-lock.json` must stay committed.
- `vite.config.ts` configures Vite and the PWA service worker/manifest.
- `src/sw.ts` is the custom service worker.
- `vercel.json` provides SPA route rewrites for Vercel.
- The repository health workflow runs `npm ci` and `npm run build` on the main, production, native, and community branches, and on pull requests to supported release branches.
- The legacy AI auto-fix workflow that could push generated patches directly to `main` has been removed; code changes should go through reviewed commits and the health workflow.

## 5. Cleanup decisions

### Removed as unused/legacy

- `src/utils/previewData.ts` — sample preview records had no consumers.
- `src/hooks/usePreviewToast.ts` — no consumer imported this hook.
- `netlify.toml` — legacy Netlify deployment config; the app is deployed through Vercel.

### Deliberately retained

- Regression tests, lockfile, PWA assets, Android sources, security notes, SQL migrations, Supabase functions, and all database objects.
- The layered CSS files: they are all explicitly imported and participate in the current cascade.
- `public/loom-preview.svg`: it is referenced by the current page source.

### Next maintainability target

`src/pages/Pages.tsx` and `src/styles/global.css` are large files. `CallsPage` has been extracted into `src/pages/CallsPage.tsx` and is lazy-loaded directly by `src/App.tsx`; its data loading and call controls were moved without changing behavior. Continue splitting the remaining page modules by feature in small, test-backed steps. Keep the stylesheet cascade intact; broad mechanical moves could silently change route behavior, authentication, media handling, or calling.
