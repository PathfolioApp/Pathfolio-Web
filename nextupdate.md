# Android APK release setup

## Values for this deployment

- Website: `https://pathfolio.potenfyr.in/`
- API origin: `https://pathfolio.potenfyr.in` (omit `/api`; the app adds API paths)
- Android package: `com.potenfyr.pathfolio`

## Build and signing prerequisites

1. Install Node.js 24, JDK 17, Android Studio, Android SDK Platform 37 and Android build tools 37.0.0. Make sure `java`, `keytool` and the Android SDK are available in the terminal.
2. Create and securely back up a release signing keystore. Updates must use the same signing identity:

   ```powershell
   keytool -genkeypair -v -storetype JKS -keystore pathfolio-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias pathfolio
   ```

3. Keep the keystore and passwords private. Do not commit them to GitHub. To copy the keystore's Base64 value for a GitHub secret:

   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("pathfolio-release.jks")) | Set-Clipboard
   ```

## GitHub Actions release

In the repository, create **Settings → Environments → android-release**. Add environment variable `PATHFOLIO_ANDROID_API_URL` with value `https://pathfolio.potenfyr.in`.

Add these environment secrets:

- `PATHFOLIO_KEYSTORE_BASE64`: Base64 keystore text
- `PATHFOLIO_KEYSTORE_PASSWORD`: keystore password
- `PATHFOLIO_KEY_ALIAS`: `pathfolio`
- `PATHFOLIO_KEY_PASSWORD`: key password
- `PATHFOLIO_ANDROID_API_KEY`: only if the deployed API requires an application key

The current workflow also requires push setup to publish: an Expo project UUID in variable `PATHFOLIO_EAS_PROJECT_ID` and Firebase Android config in secret `PATHFOLIO_GOOGLE_SERVICES_BASE64`. Register a Firebase Android app for `com.potenfyr.pathfolio`, download its `google-services.json`, and Base64-encode it with:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\path\to\google-services.json")) | Set-Clipboard
```

The Expo project and Firebase config are used by push notifications; they are not needed by Gradle to compile an APK. The workflow currently checks for both when `publish=true`.

Open **Actions → Android APK and App Bundle → Run workflow**, enter a plain semantic version such as `1.0.0` (the workflow rejects prerelease suffixes) and a positive, never-reused version code, then choose `publish=true`. On success, `Pathfolio.apk`, `Pathfolio.aab` and `SHA256SUMS` replace the assets on the rolling `android-latest` GitHub Release. These are GitHub Release assets, not Actions artifacts, so they do not consume Actions artifact storage quota. The mobile website link points at the APK asset in that release. This workflow is for the rolling download, not a separately tagged alpha release.

## Local signed alpha build

From PowerShell at the repository root, set the release environment values, then build:

```powershell
$env:PATHFOLIO_RELEASE = 'true'
$env:EXPO_PUBLIC_API_URL = 'https://pathfolio.potenfyr.in'
$env:ANDROID_VERSION_NAME = '1.0.0-alpha.1'
$env:ANDROID_VERSION_CODE = '1'
$env:PATHFOLIO_KEYSTORE = (Resolve-Path '.\pathfolio-release.jks').Path
$env:PATHFOLIO_KEYSTORE_PASSWORD = '<keystore password>'
$env:PATHFOLIO_KEY_ALIAS = 'pathfolio'
$env:PATHFOLIO_KEY_PASSWORD = '<key password>'
Set-Location mobile
npm ci
npx expo prebuild --platform android --clean --no-install
Set-Location android
./gradlew.bat --no-daemon assembleRelease
```

The resulting APK is `mobile/android/app/build/outputs/apk/release/app-release.apk`. To publish a separate alpha release, authenticate GitHub CLI (`gh auth login`) for `PathfolioApp/Pathfolio-Web`, then run this from the repository root:

```powershell
gh release create v1.0.0-alpha.1 .\mobile\android\app\build\outputs\apk\release\app-release.apk --repo PathfolioApp/Pathfolio-Web --prerelease --title "Pathfolio Android 1.0.0 Alpha 1" --notes "Android alpha build for testing."
```

Keep release tags unique; do not overwrite an existing Android version code. The website currently links to the rolling `android-latest` release, so a separately tagged alpha release will be available on GitHub Releases but will not replace the website download link.

## Current machine status

At the time this note was written, the local environment did not expose Java, `keytool`, Android SDK tools, or GitHub CLI authentication. A signed local APK build and GitHub Release upload therefore still require those prerequisites.
