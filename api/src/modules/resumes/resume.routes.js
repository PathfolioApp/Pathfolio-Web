const { requirePermission } = require('../../shared/permissions');
const router = require('express').Router();
const auth = require('../../shared/authenticate');
const controller = require('./resume.controller');
const { resumeUpload } = require('./resumeUpload');
const rateLimit = require('../../shared/rateLimit');
const { exportPdf } = require('./resumePdf.controller');
const pdfLimiter = rateLimit({ windowMs: 60_000, max: 10, keyBy: req => `resume-pdf:${req.student.id}`, message: 'PDF export limit reached. Please wait a minute and try again.' });

// AI and upload endpoints are expensive (external calls, storage); keep them
// to a sane per-user ceiling so one account cannot exhaust the quota.
const uploadLimiter = rateLimit({ windowMs: 60 * 60_000, max: 20, message: 'Upload limit reached (20 per hour). Please try again later.' });
const aiLimiter = rateLimit({ windowMs: 60 * 60_000, max: 30, message: 'AI feature limit reached (30 per hour). Please try again later.' });

router.use(auth);

router.get('/', requirePermission('resume.view'), controller.list);
router.get('/categories', requirePermission('resume.view'), controller.listCategories);
router.post('/categories', requirePermission('resume.create'), controller.createCategory);
router.patch('/categories/:name', requirePermission('resume.update'), controller.renameCategory);
router.delete('/categories/:name', requirePermission('resume.delete'), controller.deleteCategory);
router.post('/upload', requirePermission('resume.create'), uploadLimiter, resumeUpload, controller.upload);
router.post('/studio', requirePermission('resume.create'), uploadLimiter, controller.createStudioResume);
router.post('/tailor', requirePermission('resume.tailor'), aiLimiter, controller.tailor);
router.post('/export-pdf', requirePermission('resume.export'), pdfLimiter, exportPdf);
router.put('/:resumeId/file', requirePermission('resume.update'), uploadLimiter, resumeUpload, controller.replace);
router.get('/:resumeId/file', requirePermission('resume.view'), (req, res, next) => req.query.mode === 'download' ? pdfLimiter(req, res, next) : next(), controller.getFile);
router.patch('/:resumeId/tags', requirePermission('resume.update'), controller.updateTags);
router.patch('/:resumeId/filename', requirePermission('resume.update'), controller.rename);
router.patch('/:resumeId/category', requirePermission('resume.update'), controller.updateCategory);
router.patch('/:resumeId/extracted', requirePermission('resume.update'), controller.updateExtractedData);
router.post('/:resumeId/analyze', requirePermission('resume.update'), aiLimiter, controller.analyze);
router.post('/:resumeId/reparse', requirePermission('resume.update'), aiLimiter, controller.analyze);
router.put('/:resumeId/default', requirePermission('resume.update'), controller.setDefault);
router.delete('/:resumeId', requirePermission('resume.delete'), controller.remove);

module.exports = router;
