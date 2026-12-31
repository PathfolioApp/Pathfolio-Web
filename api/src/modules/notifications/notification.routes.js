const announcements = require('../announcements/announcementsStore');
const { requirePermission } = require('../../shared/permissions');
const rateLimit = require('../../shared/rateLimit');
const router = require('express').Router();
const auth = require('../../shared/authenticate');
const store = require('../students/studentStore');
const bus = require('../../shared/notificationBus');
const authService = require('../auth/auth.service');
const crypto = require('crypto');

const streamTickets = new Map();
const MAX_STREAM_TICKETS = 5000;
const ticketLimiter = rateLimit({ windowMs: 60_000, max: 30, name: 'notification-ticket', keyBy: req => req.student?.id || '' });

function ticketHash(ticket) {
  return crypto.createHash('sha256').update(ticket).digest('hex');
}

function consumeStreamTicket(ticket) {
  const hash = ticketHash(ticket);
  const entry = streamTickets.get(hash);
  streamTickets.delete(hash);
  if (!entry) return null;
  if (entry.timer) clearTimeout(entry.timer);
  if (entry.expiresAt <= Date.now()) return null;
  return entry.sessionToken;
}

router.post('/stream-ticket', auth, requirePermission('notification.view'), ticketLimiter, (req, res) => {
  if (streamTickets.size >= MAX_STREAM_TICKETS) {
    const oldestKey = streamTickets.keys().next().value;
    const oldest = streamTickets.get(oldestKey);
    if (oldest?.timer) clearTimeout(oldest.timer);
    streamTickets.delete(oldestKey);
  }
  const ticket = crypto.randomBytes(32).toString('base64url');
  const hash = ticketHash(ticket);
  const timer = setTimeout(() => streamTickets.delete(hash), 60_000);
  timer.unref?.();
  streamTickets.set(hash, { sessionToken: req.sessionToken, expiresAt: Date.now() + 60_000, timer });
  res.set('Cache-Control', 'no-store').json({ success: true, ticket, expiresIn: 60 });
});

const sseAuth = async (req, res, next) => {
  if (!req.query.ticket) return auth(req, res, next);
  const sessionToken = consumeStreamTicket(String(req.query.ticket));
  if (!sessionToken) return res.status(401).json({ success: false, message: 'The notification stream ticket is invalid or expired.' });
  try {
    const student = await authService.getStudentForSession(sessionToken);
    if (!student) return res.status(401).json({ success: false, message: 'Please sign in to continue.' });
    if (student.blocked) return res.status(403).json({ success: false, message: 'This account has been blocked. Please contact your PathfolioApp administrator.' });
    if (student.mustChangePassword) return res.status(403).json({ success: false, code: 'password_change_required', message: 'Change your temporary password to continue.' });
    req.student = student;
    req.sessionToken = sessionToken;
    return next();
  } catch (error) { return next(error); }
};

router.get('/stream', sseAuth, requirePermission('notification.view'), (req, res) => {
  let closed = false;
  let unsubscribe = () => {};
  let keepAlive = null;
  const cleanup = () => {
    if (closed) return;
    closed = true;
    if (keepAlive) clearInterval(keepAlive);
    unsubscribe();
  };
  req.on('close', cleanup);
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();
  if (closed) return;
  res.write(': connected\n\n');
  unsubscribe = bus.subscribe(req.student.id, res);
  keepAlive = setInterval(() => {
    try { res.write(': ping\n\n'); } catch { cleanup(); }
  }, 25_000);
});

router.use(auth);
router.get('/', requirePermission('notification.view'), async (req, res, next) => {
  try {
    await announcements.publishDue();
    const notifications = await store.getNotifications(req.student.id);
    res.set('Cache-Control', 'no-store').json({ success: true, notifications, unreadCount: notifications.filter(n => !n.isRead).length });
  } catch (e) { next(e); }
});
router.patch('/:id/read', requirePermission('notification.update'), async (req, res, next) => {
  try {
    const notifications = await store.markNotificationRead(req.student.id, req.params.id);
    res.json({ success: true, notifications, unreadCount: notifications.filter(n => !n.isRead).length });
  } catch (e) { next(e); }
});
router.patch('/read-all', requirePermission('notification.update'), async (req, res, next) => {
  try {
    const notifications = await store.markAllNotificationsRead(req.student.id);
    res.json({ success: true, notifications, unreadCount: notifications.filter(n => !n.isRead).length });
  } catch (e) { next(e); }
});
router.delete('/', requirePermission('notification.update'), async (req, res, next) => {
  try {
    const notifications = await store.clearNotifications(req.student.id);
    res.json({ success: true, notifications, unreadCount: 0 });
  } catch (e) { next(e); }
});

module.exports = router;
