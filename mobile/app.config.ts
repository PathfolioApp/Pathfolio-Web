import type { ExpoConfig } from 'expo/config';
import { existsSync } from 'node:fs';

const release = process.env.PATHFOLIO_RELEASE === 'true';
const apiUrl = process.env.EXPO_PUBLIC_API_URL?.trim() || 'http://10.0.2.2:5000';
const versionCode = Number(process.env.ANDROID_VERSION_CODE || 1);
const googleServicesFile = process.env.GOOGLE_SERVICES_FILE || './google-services.json';

if (release && new URL(apiUrl).protocol !== 'https:') throw new Error('Release builds require an HTTPS API URL.');
if (!Number.isSafeInteger(versionCode) || versionCode < 1) throw new Error('ANDROID_VERSION_CODE must be a positive integer.');

const config: ExpoConfig = {
  name: 'Pathfolio',
  slug: 'pathfolio',
  scheme: 'pathfolio',
  version: process.env.ANDROID_VERSION_NAME || '1.0.0',
  icon: './assets/icon.png',
  android: {
    package: 'com.potenfyr.pathfolio',
    versionCode,
    adaptiveIcon: { foregroundImage: './assets/adaptive-icon.png', backgroundColor: '#264E36' },
    ...(existsSync(googleServicesFile) && { googleServicesFile })
  },
  ios: { bundleIdentifier: 'com.potenfyr.pathfolio', buildNumber: String(versionCode) },
  plugins: [
    'expo-router', 'expo-sharing', 'expo-secure-store', 'expo-dev-client', 'expo-notifications',
    ['expo-image-picker', { photosPermission: 'Choose a photo for your Pathfolio profile.', cameraPermission: false, microphonePermission: false }],
    ...(release ? ['./plugins/with-release-signing.cjs'] : ['./plugins/with-development-network.cjs'])
  ],
  extra: {
    apiUrl,
    webUrl: process.env.EXPO_PUBLIC_WEB_URL?.trim() || 'https://pathfolio.potenfyr.in',
    buildNumber: versionCode,
    pushConfigured: existsSync(googleServicesFile),
    ...(process.env.EXPO_PUBLIC_EAS_PROJECT_ID && { eas: { projectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID } })
  }
};
export default config;
