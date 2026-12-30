/**
 * Personal API-key routing middleware.
 *
 * The old shared application-key gate has been removed. Only user-owned
 * personal keys (pfk_...) are recognized here; route and permission checks
 * remain in authenticate and requirePermission.
 */
const registry = require('../modules/access/apiKeyRegistry');

function apiKeyAuth(req, res, next) {
  const bearer = req.headers.authorization?.match(/^Bearer\s+(pfk_\S+)\s*$/i);
  if (bearer) {
    const endpoint = registry.find(req.method, req.path);
    if (!endpoint) return res.status(403).json({ success: false, message: 'Personal API keys cannot access this endpoint.' });
    req.personalKey = { token: bearer[1], endpoint };
    return next();
  }
  if ([req.headers['x-api-key'], req.query.apiKey].some(value => typeof value === 'string' && value.trim().startsWith('pfk_'))) {
    return res.status(401).json({ success: false, message: 'Send personal API keys as a Bearer authorization header.' });
  }
  return next();
}

module.exports = apiKeyAuth;
