const router = require('express').Router();
const authenticate = require('../../shared/authenticate');
const { requirePermission } = require('../../shared/permissions');
const rateLimit = require('../../shared/rateLimit');
const students = require('../students/studentStore');
const push = require('./push.service');
const fcm = require('./fcm.service');

const deviceLimiter = rateLimit({ windowMs: 60_000, max: 20, name: 'mobile-device', keyBy: req => req.student?.id || '' });

router.get('/version', (req, res) => {
  const platform = req.query.platform === 'ios' ? 'IOS' : 'ANDROID';
  const build = Number(process.env[`MOBILE_MIN_${platform}_BUILD`]);
  res.json({
    success: true,
    minimumBuild: Number.isSafeInteger(build) && build > 0 ? build : 1,
    pushAvailable: fcm.configured() && process.env.MOBILE_PUSH_ENABLED === 'true'
  });
});

router.use('/devices', authenticate, requirePermission('notification.view'));

function device(body) {
  const { token, provider = 'expo' } = body || {};
  if (typeof token !== 'string') return null;
  if (provider === 'expo' && push.tokenPattern.test(token)) return { token, provider };
  if (provider === 'fcm' && fcm.tokenPattern.test(token)) return { token, provider };
  return null;
}

router.post('/devices', deviceLimiter, async (req, res) => {
  const registration = device(req.body);
  if (!registration) {
    return res.status(400).json({ success: false, message: 'A valid mobile device token is required.' });
  }
  if (registration.provider === 'fcm' && (!fcm.configured() || process.env.MOBILE_PUSH_ENABLED !== 'true')) {
    return res.status(503).json({ success: false, message: 'Push notifications are unavailable on this server.' });
  }
  if (!await push.register(req.sessionToken, registration.token, registration.provider)) {
    return res.status(401).json({ success: false, message: 'Sign in to continue.' });
  }
  return res.json({ success: true });
});

router.delete('/devices', async (req, res) => {
  const registration = device(req.body);
  if (!registration) {
    return res.status(400).json({ success: false, message: 'A valid mobile device token is required.' });
  }
  await push.remove(registration.token, students.sessionHash(req.sessionToken), registration.provider);
  return res.json({ success: true });
});

module.exports = router;
