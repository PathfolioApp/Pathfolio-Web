const auth = require('../auth/auth.service');
const profile = require('./profile.service');
const images = require('./profileImages');
const config = require('../../config');
const send = async (res, action) => { try { res.json({ success: true, student: await action() }); } catch (e) { res.status(e.statusCode || 400).json({ success: false, message: e.message }); } };
exports.get = (req,res) => send(res, () => profile.get(req.student.id));
exports.update = (section) => (req,res) => send(res, () => profile.update(req.student.id, section, req.body));
exports.addAchievement = (req,res) => send(res, () => profile.achievement(req.student.id, req.body));
exports.editAchievement = (req,res) => send(res, () => profile.achievement(req.student.id, req.body, req.params.id));
exports.deleteAchievement = (req,res) => send(res, () => profile.deleteAchievement(req.student.id, req.params.id));
exports.addInternship = (req,res) => send(res, () => profile.addInternship(req.student.id, req.body));
exports.editInternship = (req,res) => send(res, () => profile.editInternship(req.student.id, req.params.id, req.body));
exports.deleteInternship = (req,res) => send(res, () => profile.deleteInternship(req.student.id, req.params.id));
exports.addProject = (req,res) => send(res, () => profile.addProject(req.student.id, req.body));
exports.editProject = (req,res) => send(res, () => profile.editProject(req.student.id, req.params.id, req.body));
exports.deleteProject = (req,res) => send(res, () => profile.deleteProject(req.student.id, req.params.id));
exports.changePassword = async (req,res) => { try { await auth.changePassword(req.student.id, req.body.currentPassword, req.body.newPassword, req.sessionToken); res.json({ success: true, message: 'Password updated securely.' }); } catch (e) { res.status(400).json({ success: false, message: e.message }); } };
exports.setAvatar = (req,res) => send(res, () => profile.setAvatar(req.student.id, req.body.avatarUrl));
exports.uploadSignature = (req, res) => {
  if (!config.cloudinary.configured) return res.status(503).json({ success: false, message: 'Image uploads are not configured on the API.' });
  const folder = req.body?.folder === 'internships'
    ? `${config.cloudinary.uploadFolder}/company-logos`
    : req.body?.folder === 'projects'
    ? `${config.cloudinary.uploadFolder}/projects`
    : `${config.cloudinary.uploadFolder}/avatars`;
  const signed = images.sign(req.student.id, folder, req.editMode === 'approval');
  res.json({ success: true, cloudName: config.cloudinary.cloudName, apiKey: config.cloudinary.apiKey, ...signed });
};
exports.uploadInternshipCertificate = async (req, res) => {
  try {
    const student = await profile.uploadInternshipCertificate(req.student.id, req.params.id, req.file);
    res.json({ success: true, student });
  } catch (e) {
    res.status(e.statusCode || 400).json({ success: false, message: e.message });
  }
};
exports.deleteInternshipCertificate = async (req, res) => {
  try {
    const student = await profile.deleteInternshipCertificate(req.student.id, req.params.id);
    res.json({ success: true, student });
  } catch (e) {
    res.status(e.statusCode || 400).json({ success: false, message: e.message });
  }
};
exports.getInternshipCertificateFile = async (req, res, next, ownerId = req.student.id) => {
  try {
    const { id } = req.params;
    const { mode } = req.query;
    const { body, contentType, contentLength, filename } = await profile.getInternshipCertificate(
      ownerId,
      id
    );
    const safeFilename = String(filename || 'certificate.pdf').replace(/"/g, '');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (contentLength) res.setHeader('Content-Length', String(contentLength));
    res.setHeader('Content-Disposition', `${mode === 'download' ? 'attachment' : 'inline'}; filename="${safeFilename}"`);
    if (typeof body.pipe === 'function') {
      body.pipe(res);
    } else if (typeof body.transformToByteArray === 'function') {
      const bytes = await body.transformToByteArray();
      res.send(Buffer.from(bytes));
    } else {
      const buffer = Buffer.isBuffer(body) ? body : Buffer.from(body);
      res.send(buffer);
    }
  } catch (e) {
    res.status(e.statusCode || 400).json({ success: false, message: e.message });
  }
};
exports.uploadProjectDocument = async (req, res) => {
  try {
    const student = await profile.uploadProjectDocument(req.student.id, req.params.id, req.file);
    res.json({ success: true, student });
  } catch (e) {
    res.status(e.statusCode || 400).json({ success: false, message: e.message });
  }
};
exports.deleteProjectDocument = async (req, res) => {
  try {
    const student = await profile.deleteProjectDocument(req.student.id, req.params.id);
    res.json({ success: true, student });
  } catch (e) {
    res.status(e.statusCode || 400).json({ success: false, message: e.message });
  }
};
exports.getProjectDocumentFile = async (req, res, next, ownerId = req.student.id) => {
  try {
    const { id } = req.params;
    const { mode } = req.query;
    const { body, contentType, contentLength, filename } = await profile.getProjectDocument(
      ownerId,
      id
    );
    const safeFilename = String(filename || 'project_document.pdf').replace(/"/g, '');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (contentLength) res.setHeader('Content-Length', String(contentLength));
    res.setHeader('Content-Disposition', `${mode === 'download' ? 'attachment' : 'inline'}; filename="${safeFilename}"`);
    if (typeof body.pipe === 'function') {
      body.pipe(res);
    } else if (typeof body.transformToByteArray === 'function') {
      const bytes = await body.transformToByteArray();
      res.send(Buffer.from(bytes));
    } else {
      const buffer = Buffer.isBuffer(body) ? body : Buffer.from(body);
      res.send(buffer);
    }
  } catch (e) {
    res.status(e.statusCode || 400).json({ success: false, message: e.message });
  }
};
exports.uploadAcademicDocument = async (req, res) => {
  try {
    const student = await profile.uploadAcademicDocument(req.student.id, {
      type: req.body.type,
      semester: req.body.semester,
      file: req.file,
    });
    res.json({ success: true, student });
  } catch (e) {
    res.status(e.statusCode || 400).json({ success: false, message: e.message });
  }
};
exports.deleteAcademicDocument = async (req, res) => {
  try {
    const student = await profile.deleteAcademicDocument(req.student.id, {
      type: req.params.docType,
      semester: req.query.semester,
      semesterId: req.query.semesterId,
    });
    res.json({ success: true, student });
  } catch (e) {
    res.status(e.statusCode || 400).json({ success: false, message: e.message });
  }
};
exports.getAcademicDocumentFile = async (req, res, next, ownerId = req.student.id) => {
  try {
    const { docType } = req.params;
    const { mode, semester, semesterId } = req.query;
    const { body, contentType, contentLength, filename } = await profile.getAcademicDocument(
      ownerId,
      { type: docType, semester, semesterId }
    );
    const safeFilename = String(filename || 'document.pdf').replace(/"/g, '');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (contentLength) res.setHeader('Content-Length', String(contentLength));
    res.setHeader('Content-Disposition', `${mode === 'download' ? 'attachment' : 'inline'}; filename="${safeFilename}"`);
    if (typeof body.pipe === 'function') {
      body.pipe(res);
    } else if (typeof body.transformToByteArray === 'function') {
      const bytes = await body.transformToByteArray();
      res.send(Buffer.from(bytes));
    } else {
      res.send(body);
    }
  } catch (e) {
    res.status(e.statusCode || 404).json({ success: false, message: e.message });
  }
};
exports.getSemesterTranscriptFile = async (req, res, next, ownerId = req.student.id) => {
  try {
    const { semesterId } = req.params;
    const { mode } = req.query;
    const { body, contentType, contentLength, filename } = await profile.getAcademicDocument(
      ownerId,
      { type: 'semester_transcript', semesterId }
    );
    const safeFilename = String(filename || 'transcript.pdf').replace(/"/g, '');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (contentLength) res.setHeader('Content-Length', String(contentLength));
    res.setHeader('Content-Disposition', `${mode === 'download' ? 'attachment' : 'inline'}; filename="${safeFilename}"`);
    if (typeof body.pipe === 'function') {
      body.pipe(res);
    } else if (typeof body.transformToByteArray === 'function') {
      const bytes = await body.transformToByteArray();
      res.send(Buffer.from(bytes));
    } else {
      res.send(body);
    }
  } catch (e) {
    res.status(e.statusCode || 404).json({ success: false, message: e.message });
  }
};
exports.saveSemester = (req, res) => send(res, () => profile.saveSemester(req.student.id, req.body));
exports.deleteSemester = (req, res) => send(res, () => profile.deleteSemester(req.student.id, req.params.semesterId));
exports.deleteAccount = async (req,res) => { try { await profile.deleteAccount(req.student.id); res.clearCookie('pf_session', { path: '/' }).json({ success: true, message: 'Your account and record have been permanently deleted.' }); } catch (e) { res.status(e.statusCode || 400).json({ success: false, message: e.message }); } };
