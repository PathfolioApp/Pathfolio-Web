const { withAppBuildGradle, withAndroidManifest } = require('expo/config-plugins');

module.exports = config => {
  const signed = withAppBuildGradle(config, updated => {
    if (updated.modResults.language !== 'groovy') throw new Error('Android release signing expects a Groovy Gradle project.');
    updated.modResults.contents += `
android {
  signingConfigs {
    pathfolioRelease {
      storeFile file(System.getenv("PATHFOLIO_KEYSTORE") ?: "missing-pathfolio-release.jks")
      storePassword System.getenv("PATHFOLIO_KEYSTORE_PASSWORD")
      keyAlias System.getenv("PATHFOLIO_KEY_ALIAS")
      keyPassword System.getenv("PATHFOLIO_KEY_PASSWORD")
    }
  }
  buildTypes {
    release {
      signingConfig signingConfigs.pathfolioRelease
    }
  }
}
`;
    return updated;
  });
  return withAndroidManifest(signed, updated => {
    updated.modResults.manifest.application[0].$['android:usesCleartextTraffic'] = 'false';
    return updated;
  });
};
