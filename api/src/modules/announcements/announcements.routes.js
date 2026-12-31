const express = require('express');
const auth = require('../../shared/authenticate');
const { requirePermission } = require('../../shared/permissions');
const store = require('./announcementsStore');
const { wrapRouter } = require('../../shared/asyncHandler');
const router = express.Router();

router.use(auth, requirePermission('announcement.view'));

router.get('/', async (req, res) => {
  res.json({ success: true, ...await store.list(req.student) });
});

router.patch('/:id/read', async (req, res) => {
  await store.markRead(req.student, req.params.id);
  res.json({ success: true });
});

router.post('/:id/reactions', async (req, res) => {
  const result = await store.toggleReaction(req.student, req.params.id, req.body?.emoji);
  res.json({ success: true, ...result });
});

router.get('/:id/comments', async (req, res) => {
  const comments = await store.listComments(req.student, req.params.id);
  res.json({ success: true, comments });
});

router.post('/:id/comments', async (req, res) => {
  const comment = await store.addComment(req.student, req.params.id, req.body?.body);
  res.status(201).json({ success: true, comment });
});

router.delete('/:id/comments/:commentId', async (req, res) => {
  await store.deleteComment(req.student, req.params.id, req.params.commentId);
  res.json({ success: true });
});

module.exports = typeof wrapRouter === 'function' ? wrapRouter(router) : router;
