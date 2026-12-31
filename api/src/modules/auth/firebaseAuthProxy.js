const config = require('../../config');
const log = require('../../shared/logger');

const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const ALLOWED_RESPONSE_HEADERS = new Set([
  'cache-control', 'content-type', 'date', 'etag', 'expires', 'last-modified',
  'location', 'pragma', 'vary', 'content-security-policy'
]);

/**
 * Reverse-proxy `/__/auth/*` to Firebase's auth handler so `authDomain` can be
 * `pathfolio.potenfyr.in` without Vercel/Firebase Hosting.
 */
async function firebaseAuthProxy(req, res) {
  const projectId = config.firebase?.projectId;
  if (!projectId) {
    return res.status(404).json({ success: false, message: 'Firebase Auth proxy is not configured.' });
  }
  const rawPath = String(req.originalUrl || '');
  const pathOnly = rawPath.split('?')[0];
  if (!pathOnly.startsWith('/__/auth/') && pathOnly !== '/__/auth') {
    return res.status(404).json({ success: false, message: 'Not found.' });
  }
  if (rawPath.includes('..') || rawPath.includes('\\') || rawPath.includes('@')) {
    return res.status(400).json({ success: false, message: 'Invalid auth proxy path.' });
  }

  const targetUrl = `https://${encodeURIComponent(projectId)}.firebaseapp.com${rawPath}`;
  try {
    const forwardHeaders = {};
    // Intentionally omit `cookie` so Pathfolio's HttpOnly pf_session cookie is never forwarded to Firebase.
    for (const key of ['accept', 'accept-language', 'content-type', 'user-agent']) {
      if (req.headers[key]) forwardHeaders[key] = req.headers[key];
    }
    const hasBody = !['GET', 'HEAD'].includes(req.method) && req.body !== undefined;
    let body;
    if (hasBody) {
      if (typeof req.body === 'string' || Buffer.isBuffer(req.body)) {
        body = req.body;
      } else if (String(req.headers['content-type'] || '').toLowerCase().includes('application/x-www-form-urlencoded')) {
        body = new URLSearchParams(req.body).toString();
      } else {
        body = JSON.stringify(req.body);
      }
    }

    const upstream = await fetch(targetUrl, {
      method: req.method,
      headers: forwardHeaders,
      body,
      redirect: 'manual',
      signal: AbortSignal.timeout(10000)
    });

    res.status(upstream.status);
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    upstream.headers.forEach((value, key) => {
      const lower = key.toLowerCase();
      if (!ALLOWED_RESPONSE_HEADERS.has(lower)) return;
      res.setHeader(key, value);
    });
    const setCookies = typeof upstream.headers.getSetCookie === 'function' ? upstream.headers.getSetCookie() : [];
    const safeCookies = setCookies.filter(c => !/^pf_session=/i.test(String(c).trim()));
    if (safeCookies.length) res.setHeader('Set-Cookie', safeCookies);

    const contentLength = Number(upstream.headers.get('content-length'));
    if (Number.isFinite(contentLength) && contentLength > MAX_RESPONSE_BYTES) {
      await upstream.body?.cancel?.().catch(() => {});
      return res.status(502).json({ success: false, message: 'Auth upstream response too large.' });
    }
    const buffer = Buffer.from(await upstream.arrayBuffer());
    if (buffer.length > MAX_RESPONSE_BYTES) {
      return res.status(502).json({ success: false, message: 'Auth upstream response too large.' });
    }
    return res.send(buffer);
  } catch (error) {
    const isTimeout = error?.name === 'TimeoutError' || error?.name === 'AbortError';
    log.api.warn(`Firebase auth proxy failed: ${log.describeError(error)}`);
    return res.status(isTimeout ? 504 : 502).json({ success: false, message: 'Unable to reach authentication provider.' });
  }
}

module.exports = firebaseAuthProxy;
