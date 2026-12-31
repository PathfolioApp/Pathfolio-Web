const { GoogleAuth } = require('google-auth-library');
const logger = require('../../shared/logger');

const tokenPattern = /^[A-Za-z0-9:_-]{16,512}$/;
let auth;

function configured() {
  return Boolean(process.env.MOBILE_FCM_PROJECT_ID);
}

function getAuth() {
  if (!auth) {
    const encoded = process.env.MOBILE_FCM_SERVICE_ACCOUNT_BASE64;
    let credentials;
    if (encoded) {
      try {
        credentials = JSON.parse(Buffer.from(encoded, 'base64').toString('utf8'));
      } catch {
        throw new Error('MOBILE_FCM_SERVICE_ACCOUNT_BASE64 is not valid base64-encoded JSON.');
      }
    }
    auth = new GoogleAuth({ credentials, scopes: ['https://www.googleapis.com/auth/firebase.messaging'] });
  }
  return auth;
}

async function send(devices, remove, fetcher = fetch, getAccessToken = () => getAuth().getAccessToken()) {
  const project = process.env.MOBILE_FCM_PROJECT_ID;
  if (!project || !devices.length) return;
  const accessToken = await getAccessToken();
  if (!accessToken) throw new Error('Firebase credentials did not return an access token.');
  const url = `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(project)}/messages:send`;
  for (let index = 0; index < devices.length; index += 20) {
    const outcomes = await Promise.allSettled(devices.slice(index, index + 20).map(async ({ token, hash }) => {
      const response = await fetcher(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: {
          token,
          notification: { title: 'Pathfolio', body: 'You have a new notification.' },
          data: { screen: 'notifications' },
          android: { notification: { tag: 'pathfolio-inbox' } }
        } }),
        signal: AbortSignal.timeout(5000)
      });
      if (response.ok) return;
      const result = await response.json().catch(() => ({}));
      const unregistered = result.error?.details?.some(detail =>
        detail['@type'] === 'type.googleapis.com/google.firebase.fcm.v1.FcmError' &&
        detail.errorCode === 'UNREGISTERED');
      if (unregistered) await remove(token, hash, 'fcm');
      else throw new Error(`Firebase Cloud Messaging HTTP ${response.status}`);
    }));
    const failures = outcomes.filter(result => result.status === 'rejected');
    if (failures.length) {
      const sample = failures[0]?.reason?.message || 'unknown';
      logger.api.warn(`FCM delivery failed for ${failures.length} device(s) (first error: ${sample}).`);
    }
  }
}

module.exports = { configured, send, tokenPattern };
