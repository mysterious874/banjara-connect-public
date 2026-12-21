# Supabase Edge Functions

This directory tracks the deployed Connect Edge Function source. The code in this repository was synchronized from the active Supabase project on 2026-12-21. This is a source-control sync only; it does not deploy or change any remote function.

## Functions

- `username-auth`: public login entry point; `verify_jwt = false` is intentional because the function authenticates submitted credentials itself and applies its own validation/rate limits.
- `send-chat-push`: authenticated web-push delivery. It does not currently send Firebase Cloud Messaging to native Android tokens.
- `livekit-token`: authenticated LiveKit token issuance.
- `delete-account`: authenticated account deletion.
- `banjara-ai`: authenticated AI assistant endpoint.
- `ai-moderator`: authenticated moderation endpoint.
- `team7-guest-api`: retired compatibility endpoint that returns HTTP 410; retained to make the deployed behavior reproducible.

All functions except `username-auth` require a Supabase JWT at the gateway. Secrets remain in Supabase Function Secrets and are never committed here.

## Native push status

The `native_push_tokens` table exists with RLS. The frontend now upserts the Android bridge token for the signed-in user and attempts to remove it on sign-out; the table had zero rows at audit time, so verify registration on a physical Android device. `send-chat-push` still does not dispatch FCM. Do not describe native incoming-call push as complete until server-side FCM delivery and Answer/Reject actions are implemented and device-tested.

## Separate project boundary

`kshanchitra-admin` and `kshanchitra_enquiries` belong to the separate Kshanchitra studio workflow. They are intentionally not included in this Connect function source sync.
