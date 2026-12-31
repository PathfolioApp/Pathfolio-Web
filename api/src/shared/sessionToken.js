const cookieName = 'pf_session';

function cookieToken(req) {
  const cookie = (req.headers.cookie || '').split(';').map(value => value.trim())
    .find(value => value.startsWith(cookieName + '='));
  return cookie?.slice(cookieName.length + 1);
}

function sessionToken(req) {
  const cookie = cookieToken(req);
  if (cookie !== undefined) return cookie;
  return req.get('authorization')?.match(/^Bearer\s+([a-f0-9]{64})$/i)?.[1];
}

function deliverSession(req, res, token, cookieOptions) {
  res.set('Cache-Control', 'no-store');
  if (req.get('x-client') === 'mobile' && cookieToken(req) === undefined
      && !req.get('origin') && !req.get('referer') && !req.get('sec-fetch-site')) return { token };
  res.cookie(cookieName, token, cookieOptions);
  return {};
}

module.exports = { cookieToken, sessionToken, deliverSession };
