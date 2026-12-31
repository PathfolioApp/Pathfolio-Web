# Pathfolio for Android

The Android app uses Flutter 3.38.9 and Dart 3.10, and runs the student portal against the Pathfolio REST API. The application ID is `in.potenfyr.pathfolio`. The app uses the existing Pathfolio student account and Android-backed secure session storage. Firebase provides Cloud Messaging.

## Run locally

Use JDK 17, Flutter 3.38.9, Android SDK Platforms 35 and 36 and NDK 28.2.13676358. From the repo root, start the isolated fixture with `node mobile/scripts/local-fixture.cjs`. From `mobile`, run:

```powershell
flutter pub get
flutter run --dart-define=PATHFOLIO_API_URL=http://10.0.2.2:5000
flutter analyze
flutter test
```

Use `adb reverse tcp:5000 tcp:5000` and `http://127.0.0.1:5000` for a USB-connected device. The fixture student is `student@example.test` with password `Pathfolio-local-fixture`. Production API defaults to `https://pathfolio.potenfyr.in`. Authorization uses an opaque bearer user-session token stored in Android secure storage; no shared application key is embedded in the APK.

## Firebase push

The Android registration is in the `pathfolioapp` Firebase project. For a push-enabled build, put the **Android client** `google-services.json` for `in.potenfyr.pathfolio` in `mobile/android/app/`. For GitHub Actions set `PATHFOLIO_GOOGLE_SERVICES_BASE64` to the base64 of this client configuration.

Configure the long-running Pathfolio API with `MOBILE_PUSH_ENABLED=true`, `MOBILE_FCM_PROJECT_ID=pathfolioapp`, and Application Default Credentials with permission to send FCM messages in that project. Use workload identity when available. The API also accepts a dedicated runtime service-account secret via `MOBILE_FCM_SERVICE_ACCOUNT_BASE64`. A local process can use `GOOGLE_APPLICATION_CREDENTIALS` pointing to the credential outside this repository. Keep the service-account key out of the APK and Android release workflow. A temporary setup credential can be revoked after provisioning the runtime identity.

On a device with Google Play services, sign in and open **More → Settings and security → Enable push**, then trigger an in-app notification for that student. Verify foreground and background receipt, notification tap, opt-out and session revocation. The app always offers the API-backed inbox.

## GitHub Android release

In the `android-release` environment, set the `PATHFOLIO_ANDROID_API_URL` variable to the same HTTPS API base as the web client. Include any path prefix required by the production proxy. Publishing checks that this configuration reaches the live authentication endpoint without embedding a shared API key. Use the existing signing secrets `PATHFOLIO_KEYSTORE_BASE64`, `PATHFOLIO_KEYSTORE_PASSWORD`, `PATHFOLIO_KEY_ALIAS`, and `PATHFOLIO_KEY_PASSWORD`.

Run **Android APK and App Bundle** with the next version code. With publication disabled, the workflow builds and verifies signatures without uploading files. With publication enabled and Firebase client configuration supplied, it publishes `Pathfolio.apk`, `Pathfolio.aab`, and `SHA256SUMS` to the existing `android-latest` release. Android installs `in.potenfyr.pathfolio` separately from the former app. Retain the signing key and increase the version code for future releases of the new package.

The app accepts password reset and verification codes from email. To open email links directly in the app, the site must serve an Android asset association for `in.potenfyr.pathfolio` and the production signing certificate fingerprint. Until then, users can paste the token from the link into the app.

## Appearance, Themes & App Icon

- Default brightness follows the device **System** theme across Sign-In and all screens, with manual **Light / Dark** switching in **More → Appearance** and **Settings**.
- Four editorial color palettes are available: **Forest** (default), **Monochrome** (black & white), **Midnight** (slate-indigo), and **Espresso** (warm archival sepia).
- Users can toggle between the **Classic** launcher icon and a subtle **Holiday** icon variant (with a delicate gold sparkle accent) inside **More → App icon**.

## Focus Timers & Live Status Bar Pill

- Built-in Pomodoro and interview prep timer (`5m`, `15m`, `25m`, `45m`, `60m`), custom and job-linked deadline reminders, and local session history with a **Clear session history** action.
- Uses `AlarmManager` (`pathfolio_timers` channel) for background completion alerts and a quiet ongoing chronometer notification (`pathfolio_timer_live_v2` channel) using Android 16 `Notification.Builder.setRequestPromotedOngoing(true)` so running timers appear near the status bar and camera area.

## In-App Updates & Shorebird OTA Patching

- On launch, `AppUpdateController` silently syncs lightweight remote config/content updates from `/api/mobile/version?platform=android` without requiring a reinstall.
- Required or newer binary releases surface an **Update required / Update available** banner with a one-tap **Update now** button on **Home**, **Notifications**, and **Settings**.
- [shorebird.yaml](shorebird.yaml) is preconfigured for instant silent Dart OTA patching via **Shorebird**:
  1. Install Shorebird CLI: `iwr -useb https://raw.githubusercontent.com/shorebirdtech/install/main/install.ps1 | iex` (Windows PowerShell)
  2. Authenticate and initialize once in `mobile/`: `shorebird login` then `shorebird init`
  3. Build the base APK: `shorebird release android`
  4. Ship Dart UI/logic fixes silently with zero reinstall: `shorebird patch android`
