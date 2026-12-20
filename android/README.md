# Connect Android calling shell

This is a separate native Android application shell. It does not replace or deploy over the production Connect PWA.

## Build prerequisites
- Android Studio Ladybug or newer
- JDK 17 and Android SDK 35
- Firebase project with Android app package `com.banjaraconnect.app`

## Local build
Open the `android` directory in Android Studio and sync Gradle. A debug build can compile before Firebase setup. To receive FCM messages, download the Firebase Android configuration and place it at `android/app/google-services.json`. That file is intentionally git-ignored and must not be committed.

## Incoming call implementation status
- Main activity loads the existing Connect production PWA inside a restricted WebView; external web links open outside the app.
- Requests Android notification permission and offers the Android 14+ full-screen-intent settings screen; heads-up notification remains the fallback.
- FCM data-message receiver for `type=incoming_call`.
- Posts a high-importance call notification with a full-screen intent and heads-up fallback; it does not directly launch an Activity from the background.
- A local looping ringtone service starts only when Android opens the incoming-call screen and stops automatically after 60 seconds.
- Android 13+ notification permission must be granted. Full-screen intent access and background behavior remain subject to Android/OEM policy.
- The visible screen currently offers Open Connect and Dismiss only. It does not pretend to accept or decline a call.

## Not production-ready
- No authenticated FCM token registration with Supabase.
- No server-side FCM dispatch from the existing call lifecycle.
- No authenticated accept/reject call RPC wiring or native in-call audio/video UI.
- No Firebase project credentials or device test are included.

Do not distribute this shell as a working native calling client until these integrations are completed and tested on real Android devices.
