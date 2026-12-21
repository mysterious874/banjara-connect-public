# Native Android calling release checklist

This work adds Firebase Cloud Messaging delivery for Android call invites and wires native Answer/Reject actions back into the signed-in Connect call flow.

## FCM server configuration

The Supabase Edge Function reads the Firebase service-account JSON from the server-only secret:

`FIREBASE_SERVICE_ACCOUNT_JSON`

Set this secret in Supabase Dashboard → Project `wcviqgxrpsgywpxrymxi` → Edge Functions → Secrets. Paste the complete JSON downloaded from the Firebase project service account. Do not commit the JSON file, private key, or any credential to GitHub or the Android app.

The service account must belong to Firebase project `connect-bcb92` and have permission to send Firebase Cloud Messaging messages (Firebase Cloud Messaging API Admin). Ensure the Firebase Cloud Messaging API is enabled for the Google Cloud project.

If the secret is absent, `send-chat-push` keeps Web Push working and reports `native.configured: false`; Android FCM delivery is not active until the secret is configured. Setting the secret does not require another function deployment.

## Native call flow

1. Android obtains its FCM registration token and exposes it only through the ConnectNative WebView bridge.
2. AuthProvider associates that token with the currently signed-in Supabase user using the existing owner-scoped RLS policy.
3. When a caller starts a call, `send-chat-push` validates the authenticated caller and the ringing call row, resolves recipients from the database, and sends a high-priority FCM data message to registered Android tokens.
4. Android shows the incoming-call screen and ringtone.
5. Answer/Reject opens the trusted Connect WebView with a call ID and a constrained action value. The authenticated AppWideIncomingCall component performs the Supabase status update. The client does not accept a caller/user ID from the push payload.

## Verification

- [ ] Add `FIREBASE_SERVICE_ACCOUNT_JSON` to Supabase Edge Function secrets.
- [ ] Deploy the reviewed `send-chat-push` Edge Function source.
- [ ] Install a Firebase-configured Android build on two physical devices.
- [ ] Sign in on both devices and verify each device has one owner-scoped row in `public.native_push_tokens`.
- [ ] Place voice and video calls with the recipient app foregrounded, backgrounded, screen locked, and process removed.
- [ ] Verify Answer changes the call to active and opens the correct chat/group flow.
- [ ] Verify Reject changes the call to rejected and stops ringing.
- [ ] Verify expired/unregistered FCM tokens are removed without exposing token values in logs.
- [ ] Verify notification permission and Android full-screen-intent behavior on supported Android versions/OEMs.
- [ ] Verify Web Push still works for browsers.

A successful CI build is not a substitute for the physical-device checks above. Full native WebRTC media routing, network traversal (TURN), and Play Store signing/policy checks must also be verified before public release.


## Android release signing

The Android Gradle build now compiles both an APK and a Play Store App Bundle (AAB) candidate. It supports a local, untracked `android/keystore.properties` file (with `storeFile` pointing to a keystore inside `android/app/`) or protected GitHub Actions secrets:

- `CONNECT_RELEASE_KEYSTORE_BASE64`
- `CONNECT_RELEASE_STORE_PASSWORD`
- `CONNECT_RELEASE_KEY_ALIAS`
- `CONNECT_RELEASE_KEY_PASSWORD`

The CI workflow always compiles a release APK candidate. If no signing secrets are configured, it is explicitly unsigned and cannot be uploaded to Google Play. Keep the original keystore and passwords backed up securely; never commit them. Do not generate a new signing key for an existing Play Store app if an upload key already exists.
