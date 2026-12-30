const router = require('express').Router();
const authenticate = require('../../shared/authenticate');
const { requirePermission } = require('../../shared/permissions');
const students = require('../students/studentStore');
const push = require('./push.service');

router.get('/version', (req, res) => {
  const platform = req.query.platform === 'ios' ? 'IOS' : 'ANDROID';
  const build = Number(process.env[`MOBILE_MIN_${platform}_BUILD`]);
  res.json({ success: true, minimumBuild: Number.isSafeInteger(build) && build > 0 ? build : 1 });
});

router.use('/devices', authenticate, requirePermission('notification.view'));

router.post('/devices', async (req, res) => {
  const token = req.body?.token;
  if (typeof token !== 'string' || !push.tokenPattern.test(token)) {
    return res.status(400).json({ success: false, message: 'A valid Expo device token is required.' });
  }
  if (!await push.register(req.sessionToken, token)) return res.status(401).json({ success: false, message: 'Sign in to continue.' });
  return res.json({ success: true });
});

router.delete('/devices', async (req, res) => {
  const token = req.body?.token;
  if (typeof token !== 'string' || !push.tokenPattern.test(token)) {
    return res.status(400).json({ success: false, message: 'A valid Expo device token is required.' });
  }
  await push.remove(token, students.sessionHash(req.sessionToken));
  return res.json({ success: true });
});

module.exports = router;
