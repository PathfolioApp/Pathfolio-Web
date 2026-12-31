const config = require('../../config');

/**
 * Reverse-proxy `/__/auth/*` to Firebase's auth handler so `authDomain` can be
 * `pathfolio.potenfyr.in` without Vercel/Firebase Hosting.
 */
async function firebaseAuthProxy(req, res, next) {
  const projectId = config.firebase?.projectId;
  if (!projectId) {
    return res.status(404).json({ success: false, message: 'Firebase Auth proxy is not configured.' });
  }
  const targetUrl = `https://${encodeURIComponent(projectId)}.firebaseapp.com${req.originalUrl}`;
  try {
    const forwardHeaders = {};
    for (const key of ['accept', 'accept-language', 'content-type', 'cookie', 'user-agent']) {
      if (req.headers[key]) forwardHeaders[key] = req.headers[key];
    }
    const hasBody = !['GET', 'HEAD'].includes(req.method) && req.body !== undefined;
    const body = hasBody
      ? (typeof req.body === 'string' || Buffer.isBuffer(req.body) ? req.body : JSON.stringify(req.body))
      : undefined;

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
      if (['transfer-encoding', 'content-encoding', 'content-length', 'connection', 'x-frame-options'].includes(lower)) return;
      res.setHeader(key, value);
    });
    const setCookies = typeof upstream.headers.getSetCookie === 'function' ? upstream.headers.getSetCookie() : [];
    if (setCookies.length) res.setHeader('Set-Cookie', setCookies);

    const buffer = Buffer.from(await upstream.arrayBuffer());
    return res.send(buffer);
  } catch (error) {
    return next(error);
  }
}

module.exports = firebaseAuthProxy;
