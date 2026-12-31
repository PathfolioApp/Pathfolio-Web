const announcements = require('../announcements/announcementsStore');
const personalKeys = require('../access/personalKeys');
const apiKeyRegistry = require('../access/apiKeyRegistry');
const edits = require('../students/profileEdits');
const directory = require('./userDirectory');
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
router.get('/users/overview', requirePermission('user.view'), (req, res) => send(res, async () => ({ overview: await users.overview() })));
router.get('/users/page', requirePermission('user.view'), (req, res) => send(res, () => directory.pageUsers(req.query, req.student.permissions.includes('user.view_ip'))));
router.get('/users/export', requirePermission('user.view'), async (req, res) => {
  const csv = await directory.exportUsers(req.query);
  res.attachment('pathfolio-users.csv').type('text/csv').send(csv);
});
router.get('/users/assignable-roles', (req, res, next) => {
  const permission = req.student.permissions.includes('user.create') ? 'user.create' : 'user.update';
  return requirePermission(permission)(req, res, next);
}, (req, res) => send(res, async () => ({
  roles: (await access.list()).filter(role => (role.id !== 'admin' || req.student.isAdmin) && role.permissions.every(permission => req.student.permissions.includes(permission)))
    .map(({ id, name }) => ({ id, name }))
})));
router.patch('/users/bulk', (req, res) => send(res, async () => {
  const { ids, action, role, mode } = req.body;
  const permissions = { role: 'user.update', editMode: 'profile.lock.manage', block: 'user.block', unblock: 'user.block' };
  const permission = typeof action === 'string' && Object.hasOwn(permissions, action) && permissions[action];
  if (!permission) throw new Error('Select a valid bulk action.');
  if (!Array.isArray(ids) || !ids.length || ids.length > 100 || ids.some(id => typeof id !== 'string')) throw new Error('Select between 1 and 100 accounts.');
  return access.mutate(req.student, permission, async actor => {
    const failures = [];
    let succeeded = 0;
    for (const id of new Set(ids)) {
      try {
        if (action === 'role') await users.setRole(id, role, actor);
        else if (action === 'editMode') {
          if (![null, 'open', 'approval', 'locked'].includes(mode)) throw new Error('Select a valid edit mode.');
          const account = await studentStore.getStudentById(id);
          if (!account) throw new Error('User not found.');
          await studentStore.setProfileEditMode(id, mode);
          await access.log(actor, 'profile.edit_mode', 'user', id, account.personal?.email, mode || 'inherited');
        } else await users.setBlocked(id, action === 'block', actor.id);
        succeeded++;
      } catch (error) {
        failures.push({ id, message: error.message });
      }
    }
    return { succeeded, failures };
  });
}));
router.get('/users/:id', requirePermission('user.view'), (req, res) => send(res, async () => ({ user: await users.getDetail(req.params.id, req.student.permissions.includes('user.view_ip')) })));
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
router.get('/job-posts/:id', requirePermission('job.view'), (req, res) => send(res, async () => {
  const jobPost = await content.getJobPost(req.params.id);
  if (!jobPost) throw notFound('Job post');
  return { jobPost };
}));
// Review a pending job: approve / reject with an optional note.
router.post('/job-posts/:id/review', requirePermission('job.publish'), (req, res) => send(res, async () => ({ jobPost: await content.reviewJob(req.params.id, req.student.id, { decision: req.body.decision, note: req.body.note }) })));
// Publish is admin-only; requires prior approval unless the admin created the job.
router.post('/job-posts/:id/publish', requirePermission('job.publish'), (req, res) => send(res, async () => ({ jobPost: await content.publishJob(req.params.id, req.student.id) })));
router.post('/job-posts/:id/unpublish', requirePermission('job.publish'), (req, res) => send(res, async () => ({ jobPost: await content.unpublishJob(req.params.id) })));
router.post('/job-posts/:id/reopen', requirePermission('job.publish'), (req, res) => send(res, async () => ({ jobPost: await content.reopenJob(req.params.id) })));
router.post('/jd/analyze', requirePermission('jd.analyze'), jdLimiter, (req, res) => send(res, async () => jdAnalyzer.analyze(req.body)));
router.get('/applications', requirePermission('application.view'), (req, res) => send(res, async () => ({ applications: await content.applications(req.query.jobPostId) })));
router.patch('/applications/bulk', requirePermission('application.manage'), (req, res) => send(res, async () => ({ result: await content.updateApplicationsBulk(req.body.ids, req.body, req.student) })));
router.patch('/applications/:id', requirePermission('application.manage'), (req, res) => send(res, async () => ({ application: await content.updateApplication(req.params.id, req.body, req.student) })));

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
router.use('/students/:studentId/record', require('./studentRecord.routes'));
router.get('/students/:id', requirePermission('student.search'), (req, res) => send(res, async () => ({ student: await studentSearch.getStudentDetail(req.params.id) })));

// ---------------------------------------------------------------------------
// Recruiter shares (student shortlists)
// ---------------------------------------------------------------------------
router.get('/shares', requirePermission('share.view'), (req, res) => send(res, async () => ({ shares: await shares.listForAdmin() })));
router.post('/shares', requirePermission('share.create'), (req, res) => send(res, async () => ({ share: await shares.createShare({ ...req.body, createdBy: req.student.id }) })));
router.get('/recruiters', requirePermission('share.create'), (req, res) => send(res, async () => ({ recruiters: await users.list().then(list => list.filter(user => user.rolePortal === 'recruiter')) })));

// Audit trail for administrative and workflow events.
router.get('/logs', requirePermission('audit.view'), (req, res) => send(res, async () => {
  const [logs, actions] = await Promise.all([auditLog.list(req.query), auditLog.actions()]);
  return { logs, actions };
}));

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

router.get('/profile-edit/rules', requirePermission('profile.lock.manage'), (req, res) => send(res, async () => ({ rules: await edits.listRules(), sections: edits.sections })));
router.put('/profile-edit/rules', requirePermission('profile.lock.manage'), (req, res) => send(res, async () => {
  await edits.setRule(req.student, req.body);
  return { rules: await edits.listRules() };
}));
router.get('/profile-edit/requests', requirePermission('profile.change.approve'), (req, res) => send(res, async () => ({ requests: await edits.list({ status: req.query.status || 'pending' }) })));
router.post('/profile-edit/requests/review', requirePermission('profile.change.approve'), (req, res) => send(res, async () => {
  const { ids, decision, note } = req.body;
  if (!['approve', 'reject'].includes(decision) || !Array.isArray(ids) || !ids.length || ids.length > 100 || ids.some(id => typeof id !== 'string')) throw new Error('Select valid requests and a decision.');
  let succeeded = 0;
  const failures = [];
  for (const id of new Set(ids)) {
    try { await edits.decide(req.student, id, decision, note); succeeded++; }
    catch (error) { failures.push({ id, message: error.message }); }
  }
  return { succeeded, failures };
}));

router.get('/api-keys', requirePermission('apikey.manage'), (req, res) => send(res, () => personalKeys.list(req.student.id, req.query.search)));
router.get('/api-keys/documentation', requirePermission('apikey.manage'), (req, res) => send(res, async () => ({
  endpoints: apiKeyRegistry.endpoints, limit: apiKeyRegistry.limit,
  scopes: apiKeyRegistry.scopeIds.filter(scope => req.student.permissions.includes(scope))
})));
router.post('/api-keys', requirePermission('apikey.manage'), (req, res) => {
  res.set('Cache-Control', 'no-store');
  return send(res, () => personalKeys.create(req.student, req.body));
});
router.delete('/api-keys/:id', requirePermission('apikey.manage'), (req, res) => send(res, async () => {
  await personalKeys.revoke(req.student, req.params.id);
  return { revoked: true };
}));

router.get('/announcements', requirePermission('announcement.manage'), (req, res) => send(res, async () => ({
  items: await announcements.listAdmin(), roles: (await access.list()).map(({ id, name }) => ({ id, name }))
})));
router.post('/announcements', requirePermission('announcement.manage'), (req, res) => send(res, async () => ({
  item: await announcements.save(req.student, null, req.body)
})));
router.patch('/announcements/:id', requirePermission('announcement.manage'), (req, res) => send(res, async () => ({
  item: await announcements.save(req.student, req.params.id, req.body)
})));

module.exports = router;
