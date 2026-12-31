const { OAuth2Client, GoogleAuth } = require('google-auth-library');
const config = require('../../config');

const SECURETOKEN_CERTS_URL = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

const client = new OAuth2Client();
let cachedCerts = null;
let certsExpireAt = 0;

async function getFirebaseCerts() {
  if (cachedCerts && Date.now() < certsExpireAt) {
    return cachedCerts;
  }
  const response = await fetch(SECURETOKEN_CERTS_URL, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) {
    throw Object.assign(new Error('Unable to verify Firebase credentials right now.'), { statusCode: 503 });
  }
  const cacheControl = response.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600_000;
  cachedCerts = await response.json();
  certsExpireAt = Date.now() + Math.min(maxAgeMs, 6 * 3600_000);
  return cachedCerts;
}

function getProjectId() {
  return config.firebase?.projectId || null;
}

function isConfigured() {
  return Boolean(getProjectId());
}

/**
 * Verify a Firebase ID token (Google or Email/Password sign-in) against
 * Google's public securetoken X.509 certificates and validate claims.
 */
async function verifyIdToken(idToken) {
  const projectId = getProjectId();
  if (!projectId) {
    throw Object.assign(new Error('Firebase authentication is not configured on the server.'), { statusCode: 503 });
  }
  if (typeof idToken !== 'string' || idToken.trim().length < 20 || idToken.length > 16384) {
    throw Object.assign(new Error('A valid Firebase ID token is required.'), { statusCode: 400 });
  }

  const certs = await getFirebaseCerts();
  let ticket;
  try {
    ticket = await client.verifySignedJwtWithCertsAsync(
      idToken.trim(),
      certs,
      projectId,
      [`https://securetoken.google.com/${projectId}`]
    );
  } catch {
    throw Object.assign(new Error('Invalid or expired Firebase sign-in token.'), { statusCode: 401 });
  }

  const payload = ticket.getPayload();
  if (!payload || !payload.sub || typeof payload.sub !== 'string') {
    throw Object.assign(new Error('Invalid Firebase token subject.'), { statusCode: 401 });
  }
  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  if (!email) {
    throw Object.assign(new Error('Your Firebase account must include an email address.'), { statusCode: 400 });
  }
  if (payload.email_verified !== true) {
    throw Object.assign(new Error('Verify your email address before signing in.'), { statusCode: 403 });
  }

  return {
    uid: payload.sub,
    email,
    name: typeof payload.name === 'string' ? payload.name.trim() : '',
    picture: typeof payload.picture === 'string' ? payload.picture.trim() : '',
    signInProvider: payload.firebase?.sign_in_provider || 'firebase'
  };
}

async function generateEmailSignInLink(email, continueUrl) {
  const projectId = getProjectId();
  const encoded = process.env.MOBILE_FCM_SERVICE_ACCOUNT_BASE64;
  if (!projectId || !encoded) {
    throw Object.assign(new Error('Server-side Firebase link generation is not configured.'), { statusCode: 503 });
  }
  const credentials = JSON.parse(Buffer.from(encoded, 'base64').toString('utf8'));
  const auth = new GoogleAuth({ credentials, scopes: ['https://www.googleapis.com/auth/identitytoolkit'] });
  const token = (await (await auth.getClient()).getAccessToken()).token;
  const response = await fetch(`https://identitytoolkit.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/accounts:sendOobCode`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      requestType: 'EMAIL_SIGNIN',
      email,
      continueUrl,
      canHandleCodeInApp: true,
      returnOobLink: true
    }),
    signal: AbortSignal.timeout(8000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.oobLink) {
    throw Object.assign(new Error('Unable to generate sign-in link.'), { statusCode: 502 });
  }
  return data.oobLink;
}

module.exports = { isConfigured, getProjectId, verifyIdToken, generateEmailSignInLink };
