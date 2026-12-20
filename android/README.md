# Connect Android calling shell

This is a separate native Android application shell. It does not replace the production PWA.

## Requirements
- Android Studio Ladybug or newer
- JDK 17
- Android SDK 35
- A Firebase project with Android app package `com.banjaraconnect.app`
- Place Firebase's `google-services.json` in `android/app/` (never commit this file)
- Configure Firebase Cloud Messaging credentials in the server environment before enabling native call delivery.

## Build
Open the `android` directory in Android Studio and sync Gradle. Build the debug APK after adding the Firebase configuration.

## Calling integration status
- Native high-importance incoming-call notification channel: scaffolded.
- Full-screen incoming-call activity and local looping ringtone: scaffolded.
- FCM receiver: scaffolded; expects a data message with `type=incoming_call`, `call_id`, `caller_name`, and optional `call_type`.
- Accept/reject API wiring, authenticated FCM token registration, and server-side FCM dispatch are not enabled yet. They must be connected to the existing Supabase call lifecycle before this app can receive real Connect calls.
- Android 13+ notification permission must be granted. Full-screen intent behavior is subject to Android/OEM restrictions.

Do not distribute this shell as a working calling client until the remaining integration and device tests are complete.
