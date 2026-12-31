const { sessionToken } = require('./sessionToken');
const access = require('../modules/access/accessStore');
const keys = require('../modules/access/personalKeys');
const registry = require('../modules/access/apiKeyRegistry');
const studentStore = require('../modules/students/studentStore');
const auth = require('../modules/auth/auth.service');
const log = require('./logger');
const clientIp = require('./clientIp');
const { isTransientDbError } = require('./db');

/**
 * Session gate for every protected route.
 *
 * The explicit try/catch matters: this middleware runs on *every* authenticated
 * request, so it is the most likely place for a database socket to be recycled
 * mid-flight. Reporting 503 ("try again") for a transport blip keeps the
 * difference honest - a 401 would log the user out for a server-side hiccup.
 */
async function touchLastSeen(student, ip) {
  if (!student || student.blocked || (student.lastSeenAt && Date.now() - Date.parse(student.lastSeenAt) < 300000)) return;
  try {
    await studentStore.touchLastSeen(student.id, ip);
  } catch (error) {
    log.db.warn('Unable to record last seen:', log.describeError(error));
  }
}

module.exports = async (req, res, next) => {
  const token = sessionToken(req);
  let student;
  let key;
  try {
    if (req.personalKey) {
      key = await keys.lookup(req.personalKey.token);
      if (key) student = await access.resolve(auth.publicStudent(await studentStore.getStudentById(key.ownerId)));
    } else student = await auth.getStudentForSession(token);
  } catch (error) {
    if (isTransientDbError(error)) {
      log.db.warn(`Session lookup hit a dropped database connection (${log.describeError(error)}); answering 503.`);
      return res.status(503).json({ success: false, message: 'The service is briefly unreachable. Please retry in a moment.' });
    }
    return next(error);
  }
  if (!student) return res.status(401).json({ success: false, message: req.personalKey ? 'Invalid, revoked, or expired API key.' : 'Please sign in to continue.' });
  if (student.blocked) return res.status(403).json({ success: false, message: 'This account has been blocked. Please contact your PathfolioApp administrator.' });
  if (student.mustChangePassword && (key || req.baseUrl !== '/api/auth' || req.path !== '/change-password')) {
    return res.status(403).json({ success: false, code: 'password_change_required', message: 'Change your temporary password to continue.' });
  }
  if (key) {
    const perms = Array.isArray(student.permissions) ? student.permissions : [];
    const effective = key.scopes.filter(scope => perms.includes(scope));
    if (student.role?.portal !== 'admin' || !perms.includes('apikey.manage') || !effective.includes(req.personalKey.endpoint.scope)) {
      return res.status(403).json({ success: false, message: 'This API key lacks the required scope.' });
    }
    const rate = await keys.consume(key);
    res.set('RateLimit-Limit', String(registry.limit.requests));
    res.set('RateLimit-Remaining', String(rate.remaining));
    res.set('RateLimit-Reset', String(rate.reset));
    if (!rate.allowed) {
      if (rate.revoked || rate.expired) {
        return res.status(401).json({ success: false, message: 'Invalid, revoked, or expired API key.' });
      }
      return res.set('Retry-After', String(rate.reset)).status(429).json({ success: false, message: 'API key rate limit exceeded.' });
    }
    req.keyPermissions = effective;
  } else await touchLastSeen(student, clientIp(req));
  req.student = student;
  req.sessionToken = key ? null : token;
  next();
};

module.exports.touchLastSeen = touchLastSeen;
