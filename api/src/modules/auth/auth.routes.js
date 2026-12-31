const express = require('express');
const authenticate = require('../../shared/authenticate');
const auth = require('./auth.service');
const firebaseService = require('./firebase.service');
const emailLoginLinks = require('./emailLoginLinks');
const store = require('../students/studentStore');
const resets = require('./passwordResets');
const config = require('../../config');
const rateLimit = require('../../shared/rateLimit');
const { requirePermission } = require('../../shared/permissions');
const { sessionToken, deliverSession } = require('../../shared/sessionToken');
const log = require('../../shared/logger');
const clientIp = require('../../shared/clientIp');
const router = express.Router();
const { touchLastSeen } = authenticate;

const emailKey = req => typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 254) : '';
const loginLimiter = rateLimit({ windowMs: 15 * 60_000, max: 10, keyBy: emailKey, message: 'Too many sign-in attempts. Please wait 15 minutes and try again.' });
const forgotLimiter = rateLimit({ windowMs: 15 * 60_000, max: 5, keyBy: emailKey, message: 'Too many password-reset requests. Please wait 15 minutes and try again.' });
const resetLimiter = rateLimit({ windowMs: 15 * 60_000, max: 20, message: 'Too many password-reset attempts. Please try again later.' });
const passwordLimiter = rateLimit({ windowMs: 15 * 60_000, max: 10, keyBy: req => req.student.id });
const cookieOptions = { httpOnly: true, sameSite: config.sessionCookie.sameSite, secure: config.sessionCookie.secure, maxAge: 7 * 86400000, path: '/' };
const clearOptions = { httpOnly: true, sameSite: config.sessionCookie.sameSite, secure: config.sessionCookie.secure, path: '/' };

function sessionResponse(student) {
  const active = student && !student.blocked ? student : null;
  const visible = active?.mustChangePassword ? {
    id: active.id, personal: { fullName: active.personal?.fullName, email: active.personal?.email },
    mustChangePassword: true, role: active.role, permissions: []
  } : active;
  return { success: true, student: visible, role: visible?.role || null, permissions: visible?.permissions || [] };
}

router.get('/providers', (req, res) => {
  res.json({ success: true, firebase: { enabled: firebaseService.isConfigured() } });
});

router.post('/firebase', loginLimiter, async (req, res, next) => {
  try {
    const { student, token } = await auth.loginWithFirebase(req.body?.idToken, req.get('user-agent') || '');
    await touchLastSeen(student, clientIp(req));
    res.json({ ...sessionResponse(student), ...deliverSession(req, res, token, cookieOptions) });
  } catch (error) {
    if (error?.statusCode && error.statusCode < 500) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    return next(error);
  }
});

router.post('/email-link', forgotLimiter, async (req, res, next) => {
  const address = emailKey(req);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
    return res.status(400).json({ success: false, message: 'Enter a valid email address.' });
  }
  try {
    const sentTo = await emailLoginLinks.request(address);
    return res.json({ success: true, message: `Sign-in link sent to ${sentTo}.` });
  } catch (error) {
    if (error?.statusCode && error.statusCode < 500) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    log.auth.error('Email link request failed:', log.describeError(error));
    return next(error);
  }
});

router.post('/email-link/verify', loginLimiter, async (req, res, next) => {
  try {
    const address = await emailLoginLinks.consume(req.body?.token);
    const { student, token } = await auth.loginVerifiedEmail({ email: address }, req.get('user-agent') || '');
    await touchLastSeen(student, clientIp(req));
    return res.json({ ...sessionResponse(student), ...deliverSession(req, res, token, cookieOptions) });
  } catch (error) {
    if (error?.statusCode && error.statusCode < 500) {
      return res.status(error.statusCode).json({ success: false, message: error.message });
    }
    return next(error);
  }
});

router.post('/login', loginLimiter, async (req, res, next) => {
  try {
    const { student, token } = await auth.login(req.body?.email, req.body?.password, req.get('user-agent') || '');
    await touchLastSeen(student, clientIp(req));
    res.json({ ...sessionResponse(student), ...deliverSession(req, res, token, cookieOptions) });
  } catch (error) {
    if (error?.code || error?.errno) return next(error);
    res.status(401).json({ success: false, message: error.message });
  }
});

router.post('/logout', async (req, res) => {
  const token = sessionToken(req);
  if (token) await store.deleteSession(token);
  res.clearCookie('pf_session', clearOptions).json({ success: true });
});

router.get('/me', async (req, res) => {
  const student = await auth.getStudentForSession(sessionToken(req));
  await touchLastSeen(student, clientIp(req));
  res.set('Cache-Control', 'no-store').json(sessionResponse(student));
});

router.post('/forgot-password', forgotLimiter, async (req, res) => {
  const address = emailKey(req);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return res.status(400).json({ success: false, message: 'Enter a valid email address.' });
  await resets.request(address);
  res.json({ success: true, message: 'If an account exists for that email, you will receive password reset instructions.' });
});

router.post('/reset-password', resetLimiter, async (req, res) => {
  await auth.resetPassword(req.body?.token, req.body?.password);
  res.clearCookie('pf_session', clearOptions).json({ success: true, message: 'Password reset. Sign in with your new password.' });
});

router.post('/change-password', authenticate, passwordLimiter, async (req, res, next) => {
  if (!req.student.mustChangePassword) return requirePermission('account.manage')(req, res, next);
  next();
}, async (req, res) => {
  await auth.changePassword(req.student.id, req.body?.currentPassword, req.body?.newPassword, sessionToken(req));
  res.json({ success: true, message: 'Password updated securely.' });
});

router.get('/sessions', authenticate, requirePermission('account.manage'), async (req, res) => {
  res.set('Cache-Control', 'no-store').json({ success: true, sessions: await store.listSessions(req.student.id, sessionToken(req)) });
});

router.delete('/sessions/:id', authenticate, requirePermission('account.manage'), async (req, res) => {
  const result = await store.revokeSession(req.student.id, req.params.id, sessionToken(req));
  if (!result.removed) return res.status(404).json({ success: false, message: 'Session not found.' });
  if (result.current) res.clearCookie('pf_session', clearOptions);
  res.json({ success: true, current: result.current });
});

module.exports = router;
