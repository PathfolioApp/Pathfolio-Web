const { withAndroidManifest } = require('expo/config-plugins');

module.exports = config => withAndroidManifest(config, updated => {
  const application = updated.modResults.manifest.application[0];
  application.$['android:usesCleartextTraffic'] = 'true';
  return updated;
});
