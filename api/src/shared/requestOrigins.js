const { cookieToken } = require('./sessionToken');
const config = require('../config');

const normalizedOrigins = () => config.clientOrigins.map(o => String(o || '').trim().replace(/\/+$/, '')).filter(Boolean);

function originAllowed(req, origin) {
  const cleanOrigin = String(origin || '').trim().replace(/\/+$/, '');
  if (!cleanOrigin) return false;
  if (normalizedOrigins().includes(cleanOrigin)) return true;
  try {
    const browser = new URL(cleanOrigin);
    const api = new URL(`${req.protocol}://${req.get('host')}`);
    if (browser.origin === api.origin) return true;
    // Preserve the same-site API deployment convention over HTTPS.
    return browser.protocol === 'https:' && api.hostname.startsWith('api.')
      && browser.hostname === api.hostname.slice(4) && !browser.port;
  } catch {
    return false;
  }
}

const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);
const startSessionPaths = new Set(['/api/auth/login', '/api/auth/firebase', '/api/auth/email-link/verify', '/api/onboarding/register', '/api/onboarding/verify-email']);
function checkCookieOrigin(req, res, next) {
  if (safeMethods.has(req.method)) return next();
  const sessionCookie = cookieToken(req) !== undefined;
  const normalizedPath = String(req.path || '').toLowerCase().replace(/\/+$/, '');
  const startsSession = startSessionPaths.has(normalizedPath);
  if (!sessionCookie && !startsSession) return next();
  let origin = req.get('origin');
  if (!origin && req.get('referer')) {
    try { origin = new URL(req.get('referer')).origin; } catch { origin = 'null'; }
  }
  if (origin && originAllowed(req, origin)) return next();
  if (!origin && !sessionCookie && !req.get('sec-fetch-site')) return next();
  return res.status(403).json({ success: false, message: 'This request must come from an allowed Pathfolio origin.' });
}

module.exports = { originAllowed, checkCookieOrigin };
