const { requirePermission } = require('../../shared/permissions');
const router = require('express').Router();
const auth = require('../../shared/authenticate');
const c = require('./profile.controller');
const { academicUpload } = require('./academicUpload');
const { internshipUpload } = require('./internshipUpload');
const { projectUpload } = require('./projectUpload');

router.use(auth);

router.get('/', requirePermission('profile.view'), c.get);
router.patch('/personal', requirePermission('profile.update'), c.update('personal'));
router.patch('/academic', requirePermission('profile.update'), c.update('academic'));
router.patch('/interests', requirePermission('profile.update'), c.update('interests'));
router.patch('/social', requirePermission('profile.update'), c.update('social'));
router.patch('/family-context', requirePermission('profile.update'), c.update('familyContext'));
router.get('/settings', requirePermission('profile.view'), c.get);
router.patch('/settings', requirePermission('account.manage'), c.update('profileSettings'));

// Internships
router.post('/internships', requirePermission('profile.update'), c.addInternship);
router.patch('/internships/:id', requirePermission('profile.update'), c.editInternship);
router.delete('/internships/:id', requirePermission('profile.update'), c.deleteInternship);
router.post('/internships/:id/certificate', requirePermission('profile.update'), internshipUpload, c.uploadInternshipCertificate);
router.get('/internships/:id/certificate/file', requirePermission('profile.view'), c.getInternshipCertificateFile);
router.delete('/internships/:id/certificate', requirePermission('profile.update'), c.deleteInternshipCertificate);

// Projects
router.post('/projects', requirePermission('profile.update'), c.addProject);
router.patch('/projects/:id', requirePermission('profile.update'), c.editProject);
router.delete('/projects/:id', requirePermission('profile.update'), c.deleteProject);
router.post('/projects/:id/document', requirePermission('profile.update'), projectUpload, c.uploadProjectDocument);
router.get('/projects/:id/document/file', requirePermission('profile.view'), c.getProjectDocumentFile);
router.delete('/projects/:id/document', requirePermission('profile.update'), c.deleteProjectDocument);

// Achievements
router.post('/achievements', requirePermission('profile.update'), c.addAchievement);
router.patch('/achievements/:id', requirePermission('profile.update'), c.editAchievement);
router.delete('/achievements/:id', requirePermission('profile.update'), c.deleteAchievement);

// Avatar & account
router.post('/avatar', requirePermission('profile.update'), c.setAvatar);
router.post('/uploads/signature', requirePermission('profile.update'), c.uploadSignature);
router.delete('/account', requirePermission('account.manage'), c.deleteAccount);

// Academic documents & semester records
router.post('/academic/documents/upload', requirePermission('profile.update'), academicUpload, c.uploadAcademicDocument);
router.get('/academic/documents/:docType/file', requirePermission('profile.view'), c.getAcademicDocumentFile);
router.delete('/academic/documents/:docType', requirePermission('profile.update'), c.deleteAcademicDocument);

router.post('/academic/semesters', requirePermission('profile.update'), c.saveSemester);
router.delete('/academic/semesters/:semesterId', requirePermission('profile.update'), c.deleteSemester);
router.get('/academic/semesters/:semesterId/file', requirePermission('profile.view'), c.getSemesterTranscriptFile);

module.exports = router;
