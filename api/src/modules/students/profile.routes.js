const edits = require('./profileEdits');
const { requirePermission } = require('../../shared/permissions');
const router = require('express').Router();
const auth = require('../../shared/authenticate');
const c = require('./profile.controller');
const { academicUpload } = require('./academicUpload');
const { internshipUpload } = require('./internshipUpload');
const { projectUpload } = require('./projectUpload');

router.use(auth);

router.get('/', requirePermission('profile.view'), c.get);
router.patch('/personal', requirePermission('profile.update'), edits.handler('personal'));
router.patch('/academic', requirePermission('profile.update'), edits.handler('academic'));
router.patch('/interests', requirePermission('profile.update'), edits.handler('interests'));
router.patch('/social', requirePermission('profile.update'), edits.handler('social'));
router.patch('/family-context', requirePermission('profile.update'), edits.handler('familyContext'));
router.get('/settings', requirePermission('profile.view'), c.get);
router.patch('/settings', requirePermission('account.manage'), c.update('profileSettings'));

// Internships
router.post('/internships', requirePermission('profile.update'), edits.guard('internships'), internshipUpload, edits.handler('addInternship'));
router.patch('/internships/:id', requirePermission('profile.update'), edits.guard('internships'), internshipUpload, edits.handler('editInternship'));
router.delete('/internships/:id', requirePermission('profile.update'), edits.handler('deleteInternship'));
router.post('/internships/:id/certificate', requirePermission('profile.update'), edits.guard('internships'), internshipUpload, edits.handler('uploadInternshipCertificate'));
router.get('/internships/:id/certificate/file', requirePermission('profile.view'), c.getInternshipCertificateFile);
router.delete('/internships/:id/certificate', requirePermission('profile.update'), edits.handler('deleteInternshipCertificate'));

// Projects
router.post('/projects', requirePermission('profile.update'), edits.guard('projects'), projectUpload, edits.handler('addProject'));
router.patch('/projects/:id', requirePermission('profile.update'), edits.guard('projects'), projectUpload, edits.handler('editProject'));
router.delete('/projects/:id', requirePermission('profile.update'), edits.handler('deleteProject'));
router.post('/projects/:id/document', requirePermission('profile.update'), edits.guard('projects'), projectUpload, edits.handler('uploadProjectDocument'));
router.get('/projects/:id/document/file', requirePermission('profile.view'), c.getProjectDocumentFile);
router.delete('/projects/:id/document', requirePermission('profile.update'), edits.handler('deleteProjectDocument'));

// Achievements
router.post('/achievements', requirePermission('profile.update'), edits.handler('addAchievement'));
router.patch('/achievements/:id', requirePermission('profile.update'), edits.handler('editAchievement'));
router.delete('/achievements/:id', requirePermission('profile.update'), edits.handler('deleteAchievement'));

// Avatar & account
router.post('/avatar', requirePermission('profile.update'), edits.handler('avatar'));
router.post('/uploads/signature', requirePermission('profile.update'), edits.guard(), c.uploadSignature);
router.delete('/account', requirePermission('account.manage'), c.deleteAccount);

// Academic documents & semester records
router.post('/academic/documents/upload', requirePermission('profile.update'), edits.guard('academic'), academicUpload, edits.handler('uploadAcademicDocument'));
router.get('/academic/documents/:docType/file', requirePermission('profile.view'), c.getAcademicDocumentFile);
router.delete('/academic/documents/:docType', requirePermission('profile.update'), edits.handler('deleteAcademicDocument'));

router.post('/academic/semesters', requirePermission('profile.update'), edits.guard('academic'), academicUpload, edits.handler('saveSemester'));
router.delete('/academic/semesters/:semesterId', requirePermission('profile.update'), edits.handler('deleteSemester'));
router.get('/academic/semesters/:semesterId/file', requirePermission('profile.view'), c.getSemesterTranscriptFile);

router.get('/edit-state', requirePermission('profile.view'), async (req, res) => {
  const [modes, requests] = await Promise.all([
    edits.resolve(req.student, req.student.permissions.includes('profile.lock.manage')),
    edits.list({ studentId: req.student.id })
  ]);
  res.json({ success: true, modes, requests });
});
router.post('/change-requests/:id/:decision', requirePermission('profile.update'), async (req, res) => {
  const { id, decision } = req.params;
  if (!['withdraw', 'resubmit'].includes(decision)) return res.sendStatus(404);
  res.json({ success: true, status: await edits.decide(req.student, id, decision) });
});
module.exports = router;
