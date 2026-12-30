# Pathfolio for Android

Pathfolio Mobile is an Expo SDK 58 application with native React Native screens, Expo Router, and the existing Pathfolio REST API. Android uses `com.potenfyr.pathfolio`. The iOS bundle identifier is reserved as `com.potenfyr.pathfolio`.

See [MOBILE_NOTES.md](../MOBILE_NOTES.md) for the parity inventory, verification results, and outstanding work.

## Local development

Use Node.js 24, JDK 17, Android Studio, Android SDK Platform 37, and an Android emulator with Google Play services for push testing. The Expo SDK reference lists Android and iOS platform requirements. [Expo SDK reference](https://docs.expo.dev/versions/)

From the repository root, install the API dependencies as usual. Start the isolated fixture server from that same directory:

```powershell
node mobile/scripts/local-fixture.cjs
```

The fixture runs in memory on port 5000 and disables real SMTP, cloud file storage, database, and AI credentials. It creates `student@example.test`, `recruiter@example.test`, `admin@example.test`, and `limited@example.test`. Their local-only password is `Pathfolio-local-fixture`. For other API development, use a disposable database or `USE_DATABASE=false`, with SMTP and cloud storage credentials unset.

In a second terminal, use the Android development build:

```powershell
cd mobile
npm ci
Copy-Item .env.example .env
npm run android
```

`EXPO_PUBLIC_API_URL` is the origin without `/api`. Use `http://10.0.2.2:5000` for Android Studio's emulator. For a physical Android device connected by ADB, run `adb reverse tcp:5000 tcp:5000` and set the URL to `http://127.0.0.1:5000`. For a LAN device, bind the API to its LAN interface and use its LAN IP. Development builds allow local HTTP. The release configuration requires HTTPS and turns off Android cleartext traffic.

`EXPO_PUBLIC_API_KEY` is optional and must match `API_KEY` when the API application key is enabled. The value is readable from the installed APK, so real authorization uses a Pathfolio session. `EXPO_PUBLIC_WEB_URL` sets the origin for links to public Pathfolio profiles. `EXPO_PUBLIC_EAS_PROJECT_ID` is required for Expo push registration.

```powershell
npm run typecheck
npm run lint
npm test -- --runInBand
```

For the mobile website and admin regression check, set `CHROME_EXECUTABLE_PATH` and run `node mobile/scripts/verify-web.cjs` from the repository root. It starts its own in-memory API and web server, opens Chrome, and verifies the mobile download link, private student records, PDF delivery, audit detail, and the limited staff role.

For a local test APK with bundled JavaScript, run `npx expo prebuild --platform android --clean --no-install` with `PATHFOLIO_RELEASE` unset and the local API URL configured. Run `gradlew.bat assembleRelease` from `mobile/android` to build a locally debug-signed APK. Install `android/app/build/outputs/apk/release/app-release.apk` with `adb install -r`. From `mobile`, run each independent fixture flow:

```text
maestro test .maestro/student.yaml
maestro test .maestro/recruiter.yaml
maestro test .maestro/admin.yaml
maestro test .maestro/limited.yaml
```

## Firebase and Expo push

1. In Firebase project settings, find the Android app for `com.potenfyr.pathfolio` or register that package. Download its Android client configuration to `mobile/google-services.json`. The repository ignores this file.
2. Create or link the Expo project. Set `EXPO_PUBLIC_EAS_PROJECT_ID` locally and `PATHFOLIO_EAS_PROJECT_ID` in the GitHub release environment to the Expo project UUID.
3. Use a dedicated service account for sending FCM HTTP v1 messages to this Firebase project. A custom project role limited to `cloudmessaging.messages.create` limits this key to message sends. Expo also documents the predefined **Firebase Cloud Messaging API Admin** role. Have an authorized project owner create the separate key and upload it in Expo under **Credentials → Android → com.potenfyr.pathfolio → Service credentials → FCM V1 service account key**. Keep that key out of the repository, app and GitHub Actions. [Expo FCM setup](https://docs.expo.dev/push-notifications/fcm-credentials/) · [Firebase messaging permissions](https://firebase.google.com/docs/cloud-messaging/control-access)
4. Rebuild with the client configuration. Test using **More → Settings and security → Push notifications** in a development build. Trigger a synthetic notification against the test API and verify both delivery and session revocation.

The local approval reviewer blocked use of the supplied Firebase credential for remote setup. The package registration and download remain pending. Use the Firebase console steps above to supply the Android client configuration.

## Backend deployment

Prefer the existing long-running Express deployment for push delivery and receipt checks. At API startup the app creates `mobile_push_devices` and adds the nullable audit context column to the existing audit table. The database account needs the existing startup DDL permissions. A device belongs to a specific session. Session deletion cascades to its device rows. Expo push transmission runs after the in-app event and failures leave that event available in the inbox.

| Variable | Purpose |
| --- | --- |
| `MOBILE_MIN_ANDROID_BUILD` | Smallest supported Android version code. Default is 1. Set this only after the corresponding APK is available. |
| `MOBILE_MIN_IOS_BUILD` | Smallest supported iOS build number. Default is 1. |
| `MOBILE_PUSH_ENABLED` | Set to `true` to deliver Expo push messages. Defaults to disabled. |
| `EXPO_PUSH_ACCESS_TOKEN` | Set if enhanced push security is enabled for the Expo project. Keep it on the API. |

The public `GET /api/mobile/version?platform=android` endpoint returns the minimum build. The authentication API recognizes native bearer sessions alongside existing web cookie sessions. `student.detail.view` controls access to private student details and files. System admins receive it automatically. Grant it explicitly to staff roles that need the full record.

## GitHub Actions, APK and Play Store

Set up the `android-release` GitHub environment. Use the following variables and secrets:

| Kind | Name | Value |
| --- | --- | --- |
| Variable | `PATHFOLIO_ANDROID_API_URL` | The public HTTPS origin of the target API |
| Variable | `PATHFOLIO_EAS_PROJECT_ID` | Expo project UUID for push |
| Secret | `PATHFOLIO_ANDROID_API_KEY` | API application key, when configured |
| Secret | `PATHFOLIO_GOOGLE_SERVICES_BASE64` | Base64 of the Android client `google-services.json`, required for publication |
| Secret | `PATHFOLIO_KEYSTORE_BASE64` | Base64 of the Android signing keystore |
| Secret | `PATHFOLIO_KEYSTORE_PASSWORD` | Keystore password |
| Secret | `PATHFOLIO_KEY_ALIAS` | Signing key alias |
| Secret | `PATHFOLIO_KEY_PASSWORD` | Signing key password |

Run **Actions → Android APK and App Bundle** from a trusted branch with a version name and a monotonically increasing version code. First use `publish=false` to test compilation and signing. That mode can run before Firebase setup. Then enable publication to replace the downloads on the `android-latest` GitHub Release. The workflow keeps build files on the runner until release publication and uses no GitHub Actions artifact uploads or dependency cache storage. The optional publish step uploads `Pathfolio.apk`, `Pathfolio.aab` and `SHA256SUMS` as release assets. [GitHub Releases and file limits](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases)

On mobile, the website links to `releases/download/android-latest/Pathfolio.apk`. The link becomes usable after the first published release in a repository reachable by your visitors. For a different public file host, set `VITE_ANDROID_APK_URL` in the frontend environment.

For a local signed build, set `PATHFOLIO_RELEASE=true`, `EXPO_PUBLIC_API_URL`, `ANDROID_VERSION_CODE`, `ANDROID_VERSION_NAME`, and the `PATHFOLIO_KEYSTORE`, `PATHFOLIO_KEYSTORE_PASSWORD`, `PATHFOLIO_KEY_ALIAS`, and `PATHFOLIO_KEY_PASSWORD` process variables. Generate Android with `npx expo prebuild --platform android --clean --no-install` and run `gradlew assembleRelease bundleRelease` from `android`. [Expo local production build guide](https://docs.expo.dev/guides/local-app-production/)

In Play Console create the Android app, complete the store listing, privacy/data safety and account deletion requirements, and upload the AAB to Internal testing. Supply a test account for app access. Keep the signing identity consistent for sideloaded APK updates. If Google Play uses a different app-signing key, a Play install and a sideloaded release with the same package name cannot upgrade each other directly.
