const express = require('express');
const auth = require('../../shared/authenticate');
const { requirePermission } = require('../../shared/permissions');
const store = require('./announcementsStore');
const router = express.Router();

router.use(auth, requirePermission('announcement.view'));
router.get('/', async (req, res) => res.json({ success: true, ...await store.list(req.student) }));
router.patch('/:id/read', async (req, res) => {
  await store.markRead(req.student, req.params.id);
  res.json({ success: true });
});

module.exports = router;
