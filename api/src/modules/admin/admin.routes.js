const { requirePermission } = require('../../shared/permissions');
const router = require('express').Router();
const authenticate = require('../../shared/authenticate');
const requireAdmin = require('../../shared/requireAdmin');
const content = require('./adminContent.service');
const cloudinary = require('cloudinary').v2;
const config = require('../../config');
const access = require('../access/accessStore');
const studentStore = require('../students/studentStore');
const { catalogue } = require('../access/permissions');
const users = require('./adminUser.service');
const jdAnalyzer = require('./jdAnalyzer.service');
const studentSearch = require('./studentSearch.service');
const shares = require('../recruiters/recruiterShare.service');
const auditLog = require('../../shared/auditLog.service');
const placementPolicy = require('./placementPolicy.service');
const rateLimit = require('../../shared/rateLimit');
const jdLimiter = rateLimit({windowMs:60000,max:10,keyBy:req=>`admin-jd:${req.student.id}`,message:'Too many JD analyses. Please wait a minute and retry.'});

router.use(authenticate, requireAdmin);

const send = async (res, action) => { try { res.json({ success: true, ...(await action()) }); } catch (error) { res.status(error.statusCode || 400).json({ success: false, message: error.message }); } };

router.get('/me', requirePermission('portal.overview'), (req, res) => {
  res.json({ success: true, admin: { id: req.student.id, isAdmin: req.student.isAdmin } });
});

router.get('/users', requirePermission('user.view'), (req, res) => send(res, async () => ({ users: await users.list() })));
router.get('/users/:id', requirePermission('user.view'), (req, res) => send(res, async () => ({ user: await users.getDetail(req.params.id) })));
router.get('/overview', requirePermission('portal.overview', 'user.view', 'job.view', 'company.view', 'application.view'), (req, res) => send(res, async () => {
  const [userOverview, jobs, companies, applications] = await Promise.all([
    users.overview(),
    content.jobs(),
    content.companies(),
    content.applications()
  ]);
  return {
    overview: {
      ...userOverview,
      jobs,
      companies,
      applications
    },
    jobs,
    companies,
    applications
  };
}));
router.post('/users', requirePermission('user.create'), (req, res) => send(res, async () => ({ user: await access.mutate(req.student, 'user.create', actor => users.create(req.body, { actor })) })));
router.post('/users/import', requirePermission('user.create'), (req, res) => send(res, async () => ({ summary: await access.mutate(req.student, 'user.create', actor => users.importRows(req.body.rows, actor)) })));
router.patch('/users/:id/role', requirePermission('user.update'), (req, res) => send(res, async () => ({ user: await access.mutate(req.student, 'user.update', actor => users.setRole(req.params.id, req.body.role, actor)) })));
router.patch('/users/:id/block', requirePermission('user.block'), (req, res) => send(res, async () => ({ user: await access.mutate(req.student, 'user.block', actor => users.setBlocked(req.params.id, Boolean(req.body.blocked), actor.id)) })));
router.delete('/users/:id', requirePermission('user.delete'), (req, res) => send(res, async () => ({ deleted: await access.mutate(req.student, 'user.delete', actor => users.deleteAccount(req.params.id, actor.id)) })));

router.post('/uploads/signature', requirePermission('upload.sign'), (req, res) => {
  if (!config.cloudinary.configured) return res.status(503).json({ success: false, message: 'Cloudinary is not configured on the API.' });
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = config.cloudinary.uploadFolder;
  const accessMode = 'public';
  const signature = cloudinary.utils.api_sign_request({ timestamp, folder, access_mode: accessMode }, config.cloudinary.apiSecret);
  res.json({ success: true, cloudName: config.cloudinary.cloudName, apiKey: config.cloudinary.apiKey, timestamp, folder, accessMode, signature });
});

router.get('/companies', requirePermission('company.view'), (req, res) => send(res, async () => ({ companies: await content.companies() })));
router.post('/companies/import', requirePermission('company.manage'), (req, res) => send(res, async () => ({ summary: await content.importCompanies(req.body.rows, req.student.id) })));
router.post('/companies', requirePermission('company.manage'), (req, res) => send(res, async () => ({ company: await content.createCompany(req.body, req.student.id) })));
router.patch('/companies/:id', requirePermission('company.manage'), (req, res) => send(res, async () => ({ company: await content.updateCompany(req.params.id, req.body) })));
router.delete('/companies/:id', requirePermission('company.manage'), (req, res) => send(res, async () => ({ company: await content.archiveCompany(req.params.id) })));

// ---------------------------------------------------------------------------
// Job posts & approval workflow (recruiter → admin → publish)
// ---------------------------------------------------------------------------
router.get('/job-posts', requirePermission('job.view'), (req, res) => send(res, async () => ({ jobPosts: await content.jobs(req.query.status) })));
router.post('/job-posts', requirePermission('job.create'), (req, res) => send(res, async () => ({ jobPost: await content.createJob(req.body, req.student.id) })));
router.patch('/job-posts/:id', requirePermission('job.update'), (req, res) => send(res, async () => ({ jobPost: await content.updateJob(req.params.id, req.body, { editorId: req.student.id }) })));
router.get('/job-posts/:id', requirePermission('job.view'), (req, res) => send(res, async () => ({ jobPost: await content.getJobPost(req.params.id) })));
// Review a pending job: approve / reject with an optional note.
router.post('/job-posts/:id/review', requirePermission('job.publish'), (req, res) => send(res, async () => ({ jobPost: await content.reviewJob(req.params.id, req.student.id, { decision: req.body.decision, note: req.body.note }) })));
// Publish is admin-only; requires prior approval unless the admin created the job.
router.post('/job-posts/:id/publish', requirePermission('job.publish'), (req, res) => send(res, async () => ({ jobPost: await content.publishJob(req.params.id, req.student.id) })));
router.post('/job-posts/:id/unpublish', requirePermission('job.publish'), (req, res) => send(res, async () => ({ jobPost: await content.unpublishJob(req.params.id) })));
router.post('/job-posts/:id/reopen', requirePermission('job.publish'), (req, res) => send(res, async () => ({ jobPost: await content.reopenJob(req.params.id) })));
router.post('/jd/analyze', requirePermission('jd.analyze'), jdLimiter, (req, res) => send(res, async () => jdAnalyzer.analyze(req.body)));
router.get('/applications', requirePermission('application.view'), (req, res) => send(res, async () => ({ applications: await content.applications(req.query.jobPostId) })));
router.patch('/applications/bulk', requirePermission('application.manage'), (req, res) => send(res, async () => ({ result: await content.updateApplicationsBulk(req.body.ids, req.body) })));
router.patch('/applications/:id', requirePermission('application.manage'), (req, res) => send(res, async () => ({ application: await content.updateApplication(req.params.id, req.body) })));

// ---------------------------------------------------------------------------
// Placement upgrade policy & bracket configuration
// ---------------------------------------------------------------------------
router.get('/placement-policy', requirePermission('policy.manage'), (req, res) => send(res, async () => ({ policy: await placementPolicy.getPolicy() })));
router.put('/placement-policy', requirePermission('policy.manage'), (req, res) => send(res, async () => ({ policy: await placementPolicy.updatePolicy(req.body, req.student.id) })));

// ---------------------------------------------------------------------------
// Student search & discovery (admin-only by design, recruiters have no
// equivalent endpoint anywhere in the API).
// ---------------------------------------------------------------------------
router.get('/students', requirePermission('student.search'), (req, res) => send(res, async () => studentSearch.search(req.query)));
router.get('/students/:id', requirePermission('student.search'), (req, res) => send(res, async () => ({ student: await studentSearch.getStudentDetail(req.params.id) })));

// ---------------------------------------------------------------------------
// Recruiter shares (student shortlists)
// ---------------------------------------------------------------------------
router.get('/shares', requirePermission('share.view'), (req, res) => send(res, async () => ({ shares: await shares.listForAdmin() })));
router.post('/shares', requirePermission('share.create'), (req, res) => send(res, async () => ({ share: await shares.createShare({ ...req.body, createdBy: req.student.id }) })));
router.get('/recruiters', requirePermission('share.create'), (req, res) => send(res, async () => ({ recruiters: await users.list().then(list => list.filter(user => user.rolePortal === 'recruiter')) })));

// Audit trail for administrative and workflow events.
router.get('/logs', requirePermission('audit.view'), (req, res) => send(res, async () => ({ logs: await auditLog.list(req.query), actions: await auditLog.actions() })));

router.get('/roles', requirePermission('role.manage'), (req, res) => send(res, async () => {
  const [roles, accounts] = await Promise.all([access.list(), users.list()]);
  const counts = new Map();
  for (const account of accounts) counts.set(account.role, (counts.get(account.role) || 0) + 1);
  return { roles: roles.map(role => ({ ...role, usersCount: counts.get(role.id) || 0 })), catalogue };
}));
router.post('/roles', requirePermission('role.manage'), (req, res) => send(res, async () => ({ role: await access.mutate(req.student, 'role.manage', actor => access.writeRole(actor, null, req.body)) })));
router.patch('/roles/:id', requirePermission('role.manage'), (req, res) => send(res, async () => ({ role: await access.mutate(req.student, 'role.manage', actor => access.writeRole(actor, req.params.id, req.body)) })));
router.delete('/roles/:id', requirePermission('role.manage'), (req, res) => send(res, async () => {
  await access.mutate(req.student, 'role.manage', actor => access.deleteRole(actor, req.params.id));
  return { deleted: true };
}));
router.get('/users/:id/permissions', requirePermission('role.manage', 'user.view'), (req, res) => send(res, async () => {
  const account = await studentStore.getStudentById(req.params.id);
  if (!account) throw Object.assign(new Error('User not found.'), { statusCode: 404 });
  return { overrides: await access.getOverrides(account.id) };
}));
router.patch('/users/:id/permissions', requirePermission('role.manage', 'user.update'), (req, res) => send(res, async () => {
  const overrides = await access.mutate(req.student, 'role.manage', async actor => {
    if (!actor.permissions.includes('user.update')) throw Object.assign(new Error('Permission required.'), { statusCode: 403 });
    const account = await studentStore.getStudentById(req.params.id);
    if (!account) throw Object.assign(new Error('User not found.'), { statusCode: 404 });
    return access.setOverrides(actor, account, req.body);
  });
  return { overrides };
}));

module.exports = router;
