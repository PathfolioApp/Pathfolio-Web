const router = require('express').Router();
const studentStore = require('../students/studentStore');
const { sessionToken } = require('../../shared/sessionToken');
const authService = require('../auth/auth.service');
const log = require('../../shared/logger');

const VALID = new Set(['all', 'minimal']);

/** Soft auth: attach the student when a valid session exists, never reject visitors. */
const softAuthenticate = async (req, res, next) => {
  try {
    const token = sessionToken(req);
    if (!token) return next();
    const student = await authService.getStudentForSession(token);
    if (student && !student.blocked) req.student = student;
  } catch (error) {
    log.api.warn('Soft auth lookup skipped:', log.describeError(error));
  }
  return next();
};

router.post('/', async (req, res) => {
  const choice = String(req.body?.choice || '');
  if (!VALID.has(choice)) return res.status(400).json({ success: false, message: 'Choice must be "all" or "minimal".' });
  // Record against the signed-in account when possible; otherwise accept silently.
  try {
    const token = sessionToken(req);
    if (token) {
      const student = await authService.getStudentForSession(token);
      if (student && !student.blocked) {
        await studentStore.saveConsentChoice(student.id, 'cookies', choice);
      }
    }
  } catch (error) {
    log.db.warn('Unable to persist cookie preference:', log.describeError(error));
  }
  return res.json({ success: true, choice });
});

router.get('/', softAuthenticate, (req, res) => {
  res.set('Cache-Control', 'no-store').json({ success: true, choice: req.student?.consentChoices?.cookies || null });
});

module.exports = router;
