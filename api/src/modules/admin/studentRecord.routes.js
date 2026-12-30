const router = require('express').Router({ mergeParams: true });
const { requirePermission } = require('../../shared/permissions');
const rateLimit = require('../../shared/rateLimit');
const audit = require('../../shared/auditLog.service');
const search = require('./studentSearch.service');
const profile = require('../students/profile.controller');
const resumes = require('../resumes/resume.controller');

const files = rateLimit({ windowMs: 60_000, max: 30, keyBy: req => req.student.id });

async function logAccess(req, action, detail, entityLabel) {
  await audit.record({
    actorId: req.student.id, actorName: req.student.personal?.fullName, action,
    entityType: 'student_record', entityId: req.params.studentId, entityLabel, detail
  });
}

router.use(requirePermission('student.detail.view'));
router.use((req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });

router.get('/', async (req, res) => {
  const record = await search.getFullRecord(req.params.studentId, req.student.permissions.includes('user.view_ip'));
  await logAccess(req, 'student.record.view', 'Opened the student record.', record.personal?.fullName);
  res.json({ success: true, record });
});

function file(label, serve) {
  return async (req, res, next) => {
    await logAccess(req, 'student.file.access', [label, req.params.resumeId || req.params.semesterId || req.params.id || req.params.docType].filter(Boolean).join(' '));
    return serve(req, res, next, req.params.studentId);
  };
}

router.get('/resumes/:resumeId/file', files, file('Requested resume', resumes.getFile));
router.get('/academic/documents/:docType/file', files, file('Requested academic document', profile.getAcademicDocumentFile));
router.get('/academic/semesters/:semesterId/file', files, file('Requested semester transcript', profile.getSemesterTranscriptFile));
router.get('/internships/:id/certificate/file', files, file('Requested internship certificate', profile.getInternshipCertificateFile));
router.get('/projects/:id/document/file', files, file('Requested project document', profile.getProjectDocumentFile));

module.exports = router;
