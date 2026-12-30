const images = require('./profileImages');
const log = require('../../shared/logger');
const crypto = require('node:crypto');
const students = require('./studentStore');
const profile = require('./profile.service');
const { context } = require('./profileDraft');
const { apply, conflicts, diff } = require('./profileDiff');
const files = require('../resumes/r2.service');
const access = require('../access/accessStore');
const audit = require('../../shared/auditLog.service');

const modes = ['open', 'approval', 'locked'];
const sections = ['personal', 'academic', 'interests', 'social', 'familyContext', 'achievements', 'internships', 'projects'];
const validScopes = ['global', 'department', 'batch', 'user'];
const no = (statusCode, message) => { throw Object.assign(new Error(message), { statusCode }); };
const parse = json => typeof json === 'string' ? JSON.parse(json) : json;
const operations = {};
for (const section of sections.slice(0, 5)) operations[section] = [section, 'update', req => profile.update(req.student.id, section, req.body)];
for (const [section, singular, addMethod] of [
  ['internships', 'Internship', 'addInternship'], ['projects', 'Project', 'addProject'], ['achievements', 'Achievement', 'achievement']
]) {
  operations[`add${singular}`] = [section, 'add', req => profile[addMethod](req.student.id, req.body)];
  operations[`edit${singular}`] = [section, 'update', req => singular === 'Achievement'
    ? profile.achievement(req.student.id, req.body, req.params.id) : profile[`edit${singular}`](req.student.id, req.params.id, req.body)];
  operations[`delete${singular}`] = [section, 'delete', req => profile[`delete${singular}`](req.student.id, req.params.id)];
}
function dataFrom(req) {
  if (!req.is('multipart/form-data')) return req.body || {};
  let payload;
  try { payload = JSON.parse(req.body.data); } catch { no(400, 'Provide valid profile fields.'); }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) no(400, 'Provide valid profile fields.');
  return payload;
}

function saveWithDocument(section, add, edit, upload, remove) {
  return async req => {
    const student = context.getStore().student;
    const existing = new Set((student[section] || []).map(item => item.id));
    const data = dataFrom(req);
    const itemId = req.params.id;
    if (itemId) await profile[edit](student.id, itemId, data);
    else await profile[add](student.id, data);
    const target = itemId || student[section].find(item => !existing.has(item.id)).id;
    if (req.file) await profile[upload](student.id, target, req.file);
    else if (itemId && remove && data.removeDocument === true) await profile[remove](student.id, target);
  };
}
const saveInternship = saveWithDocument('internships', 'addInternship', 'editInternship', 'uploadInternshipCertificate');
const saveProject = saveWithDocument('projects', 'addProject', 'editProject', 'uploadProjectDocument', 'deleteProjectDocument');

Object.assign(operations, {
  addInternship: ['internships', 'add', saveInternship],
  editInternship: ['internships', 'update', saveInternship],
  addProject: ['projects', 'add', saveProject],
  editProject: ['projects', 'update', saveProject],
  avatar: ['personal', 'update', req => profile.setAvatar(req.student.id, req.body.avatarUrl)],
  uploadInternshipCertificate: ['internships', 'add', req => profile.uploadInternshipCertificate(req.student.id, req.params.id, req.file)],
  deleteInternshipCertificate: ['internships', 'delete', req => profile.deleteInternshipCertificate(req.student.id, req.params.id)],
  uploadProjectDocument: ['projects', 'add', req => profile.uploadProjectDocument(req.student.id, req.params.id, req.file)],
  deleteProjectDocument: ['projects', 'delete', req => profile.deleteProjectDocument(req.student.id, req.params.id)],
  uploadAcademicDocument: ['academic', 'add', req => profile.uploadAcademicDocument(req.student.id, { type: req.body.type, semester: req.body.semester, file: req.file })],
  deleteAcademicDocument: ['academic', 'delete', req => profile.deleteAcademicDocument(req.student.id, { type: req.params.docType, semester: req.query.semester, semesterId: req.query.semesterId })],
  saveSemester: ['academic', 'update', async req => {
    const values = dataFrom(req);
    await profile.saveSemester(req.student.id, values);
    if (req.file) await profile.uploadAcademicDocument(req.student.id, { type: 'semester_transcript', semester: values.semester, file: req.file });
  }],
  deleteSemester: ['academic', 'delete', req => profile.deleteSemester(req.student.id, req.params.semesterId)]
});

class ProfileEdits {
  rules = new Map();
  requests = new Map();
  queues = new Map();
  get pool() { return students.pool; }

  async initialize() {
    if (!this.pool) return;
    await this.pool.query(`CREATE TABLE IF NOT EXISTS profile_edit_rules (
      scope VARCHAR(16) NOT NULL, subject VARCHAR(180) NOT NULL, section VARCHAR(24) NOT NULL, mode VARCHAR(16) NOT NULL,
      PRIMARY KEY (scope,subject,section)
    )`);
    await this.pool.query(`CREATE TABLE IF NOT EXISTS profile_change_requests (
      id CHAR(36) PRIMARY KEY, student_id CHAR(36) NOT NULL, status VARCHAR(16) NOT NULL, data JSON NOT NULL,
      created_at DATETIME(3) NOT NULL, INDEX idx_change_status (status,created_at),
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
    )`);
  }

  async listRules() {
    return this.pool
      ? (await this.pool.query('SELECT scope,subject,section,mode FROM profile_edit_rules ORDER BY scope,subject,section'))[0]
      : [...this.rules.values()];
  }

  async setRule(actor, { scope, subject, section = '*', mode }) {
    if (!validScopes.includes(scope) || (section !== '*' && !sections.includes(section)) || (mode !== null && !modes.includes(mode))) no(400, 'Select a valid rule.');
    subject = scope === 'global' ? '' : String(subject || '').trim().toLowerCase();
    if (scope !== 'global' && (!subject || subject.length > 180)) no(400, 'Enter a user ID, department or batch.');
    if (scope === 'user' && !await students.getStudentById(subject)) no(404, 'User not found.');
    const key = JSON.stringify([scope, subject, section]);
    if (this.pool) {
      if (mode === null) await this.pool.execute('DELETE FROM profile_edit_rules WHERE scope=? AND subject=? AND section=?', [scope, subject, section]);
      else await this.pool.execute('INSERT INTO profile_edit_rules (scope,subject,section,mode) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE mode=VALUES(mode)', [scope, subject, section, mode]);
    } else if (mode === null) this.rules.delete(key);
    else this.rules.set(key, { scope, subject, section, mode });
    await access.log(actor, 'profile.edit_rule', 'profile', scope === 'user' ? subject : null, subject || 'Global', `${scope}/${section}: ${mode || 'removed'}`);
  }

  async resolve(student, bypass = false, db = this.pool) {
    if (bypass) return Object.fromEntries(sections.map(section => [section, 'open']));
    const department = String(student.academic?.department || '').trim().toLowerCase();
    const batch = String(student.academic?.batchYear || '').trim().toLowerCase();
    const scopeValues = { global: '', department, batch, user: student.id.toLowerCase() };
    const rows = db
      ? (await db.execute("SELECT scope,subject,section,mode FROM profile_edit_rules WHERE (scope='global' AND subject='') OR (scope='department' AND subject=?) OR (scope='batch' AND subject=?) OR (scope='user' AND subject=?)", [department, batch, scopeValues.user]))[0]
      : [...this.rules.values()].filter(rule => scopeValues[rule.scope] === rule.subject);
    const specific = (scope, section) => rows.find(row => row.scope === scope && row.section === section)?.mode;
    const effective = (scope, section) => specific(scope, section) || specific(scope, '*');
    return Object.fromEntries(sections.map(section => {
      const cohort = Math.max(modes.indexOf(effective('department', section)), modes.indexOf(effective('batch', section)));
      return [section, specific('user', section) || student.profileEditMode || specific('user', '*') || modes[cohort] || effective('global', section) || 'open'];
    }));
  }

  async list({ studentId, status } = {}) {
    const allowed = ['pending', 'conflict', 'rejected', 'approved', 'withdrawn'];
    if (status && !allowed.includes(status)) no(400, 'Unknown request status.');
    let records;
    if (this.pool) {
      const params = [];
      const clauses = [];
      if (studentId) { clauses.push('student_id=?'); params.push(studentId); }
      if (status) { clauses.push('status=?'); params.push(status); }
      const where = clauses.length ? ' WHERE ' + clauses.join(' AND ') : '';
      const [rows] = await this.pool.execute(`SELECT data FROM profile_change_requests${where} ORDER BY created_at DESC LIMIT 100`, params);
      records = rows.map(row => parse(row.data));
    } else {
      records = [...this.requests.values()].reverse().filter(item =>
        (!studentId || studentId === item.studentId) && (!status || status === item.status)).slice(0, 100);
    }
    return records.map(({ uploads, deletes, assets, ...request }) => ({
      ...request, canResubmit: ['withdrawn', 'rejected'].includes(request.status) && !uploads.length && !assets?.length
    }));
  }

  async get(id, db = this.pool) {
    if (db) {
      const [rows] = await db.execute('SELECT data FROM profile_change_requests WHERE id=?', [id]);
      return parse(rows[0]?.data);
    }
    return structuredClone(this.requests.get(id));
  }

  async insert(record, db = this.pool) {
    if (db) await db.execute('INSERT INTO profile_change_requests (id,student_id,status,data,created_at) VALUES (?,?,?,?,?)',
      [record.id, record.studentId, record.status, JSON.stringify(record), new Date(record.createdAt)]);
    else this.requests.set(record.id, structuredClone(record));
  }

  async update(record, db = this.pool) {
    if (db) await db.execute('UPDATE profile_change_requests SET status=?,data=? WHERE id=?',
      [record.status, JSON.stringify(record), record.id]);
    else this.requests.set(record.id, structuredClone(record));
  }

  async lock(studentId, action) {
    const previous = this.queues.get(studentId) || Promise.resolve();
    const task = previous.catch(() => {}).then(async () => {
      if (!this.pool) return action(null);
      const connection = await this.pool.getConnection();
      try {
        const [[{ acquired }]] = await connection.execute("SELECT GET_LOCK(CONCAT(LEFT(DATABASE(), 18), ':profile:', ?), 8) AS acquired", [studentId]);
        if (acquired !== 1) no(503, 'This profile is busy. Try again.');
        try { return await action(connection); }
        finally { await connection.execute("SELECT RELEASE_LOCK(CONCAT(LEFT(DATABASE(), 18), ':profile:', ?))", [studentId]); }
      } finally { connection.release(); }
    });
    this.queues.set(studentId, task);
    try { return await task; }
    finally { if (this.queues.get(studentId) === task) this.queues.delete(studentId); }
  }

  async commit(student, section, record, connection) {
    apply(student, record.changes);
    if (connection) await connection.beginTransaction();
    try {
      await students.saveStudentFields(student, [section], connection);
      if (record.id) await this.update(record, connection);
      if (connection) await connection.commit();
    } catch (error) {
      if (connection) await connection.rollback();
      throw error;
    }
  }

  async write(req, operation) {
    const [section, action, invoke] = operations[operation];
    const id = req.student.id;
    return this.lock(id, async connection => {
      const student = connection
        ? students.row((await connection.execute('SELECT * FROM students WHERE id=?', [id]))[0][0])
        : await students.getStudentById(id);
      if (!student) no(404, 'User not found.');
      const mode = (await this.resolve(student, req.student.permissions.includes('profile.lock.manage'), connection))[section];
      if (mode === 'locked') no(403, 'Editing is locked for this section.');
      const live = structuredClone(student);
      const draft = { student: structuredClone(student), uploads: [], deletes: [] };
      let committed = false;
      try {
        try { await context.run(draft, () => invoke(req)); }
        catch (error) { if (!error.statusCode && !error.code) error.statusCode = 400; throw error; }
        const changes = diff(live[section], draft.student[section], [section]);
        if (!changes.length) return { student: profile.safe(live) };
        if (mode === 'approval') {
          const now = new Date().toISOString();
          const liveAssets = new Set(images.collect(live[section], id));
          const assets = [...new Set(images.collect(draft.student[section], id))].filter(asset => !liveAssets.has(asset));
          const record = {
            id: crypto.randomUUID(), studentId: id, studentName: student.personal?.fullName, section, action,
            itemId: req.params.id || req.params.semesterId || req.params.docType || null, changes,
            uploads: draft.uploads, deletes: draft.deletes, assets, status: 'pending', reviewerId: null, note: '', createdAt: now, updatedAt: now
          };
          await this.insert(record, connection);
          committed = true;
          return { student: profile.safe(live), pending: true, requestId: record.id };
        }
        await this.commit(live, section, { changes }, connection);
        committed = true;
        await this.cleanFiles(draft.deletes);
        return { student: profile.safe(live) };
      } finally {
        if (!committed) await this.cleanFiles(draft.uploads);
      }
    });
  }

  async cleanFiles(keys) {
    if (keys.length) await Promise.all(keys.map(key => files.deleteFile(key)));
  }

  async decide(actor, id, decision, text) {
    if (!['approve', 'reject', 'withdraw', 'resubmit'].includes(decision)) no(400, 'Choose a valid decision.');
    const ownerAction = ['withdraw', 'resubmit'].includes(decision);
    const note = String(text || '').trim().slice(0, 500);
    if (decision === 'reject' && !note) no(400, 'Add a note when rejecting a change.');
    const seed = await this.get(id);
    if (!seed || (ownerAction && seed.studentId !== actor.id)) no(404, 'Change request not found.');
    const record = await this.lock(seed.studentId, async connection => {
      const item = await this.get(id, connection);
      if (!item || (decision !== 'resubmit' && !['pending', 'conflict'].includes(item.status))) no(409, 'This request has already been closed.');
      const student = connection
        ? students.row((await connection.execute('SELECT * FROM students WHERE id=?', [item.studentId]))[0][0])
        : await students.getStudentById(item.studentId);
      item.updatedAt = new Date().toISOString();
      if (decision === 'resubmit') {
        if ((await this.resolve(student, false, connection))[item.section] === 'locked') no(403, 'Editing is locked for this section.');
        if (!['withdrawn', 'rejected'].includes(item.status) || item.uploads.length || item.assets?.length) {
          no(409, 'Make a new request to resubmit this change.');
        }
        if (conflicts(student, item.changes)) no(409, 'The live values changed. Edit the current profile to submit again.');
        const newRequest = { ...item, id: crypto.randomUUID(), status: 'pending', note: '', reviewerId: null, createdAt: item.updatedAt };
        await this.insert(newRequest, connection);
        return newRequest;
      } else if (decision === 'withdraw') item.status = 'withdrawn';
      else {
        item.reviewerId = actor.id;
        item.note = note;
        item.status = decision === 'reject' ? 'rejected' : conflicts(student, item.changes) ? 'conflict' : 'approved';
        if (item.status === 'approved') {
          await this.commit(structuredClone(student), item.section, item, connection);
          await this.cleanFiles(item.deletes);
          return item;
        }
      }
      await this.update(item, connection);
      if (['rejected', 'withdrawn'].includes(item.status)) {
        await this.cleanFiles(item.uploads);
        if (item.assets?.length) {
          const liveAssets = new Set(images.collect(student, item.studentId));
          try { await images.remove(item.assets.filter(asset => !liveAssets.has(asset))); }
          catch (error) { log.api.warn('Pending image cleanup failed:', log.describeError(error)); }
        }
      }
      return item;
    });
    await audit.record({ actorId: actor.id, action: 'profile.change.' + decision, entityType: 'profile', entityId: record.studentId, detail: `${record.section}: ${record.status}` });
    if (!ownerAction) await students.createNotification(record.studentId, {
      title: 'Profile change ' + (record.status === 'conflict' ? 'needs attention' : record.status),
      message: note || `Your ${record.section} change request is ${record.status}.`, type: 'profile'
    });
    if (record.status === 'conflict') no(409, 'The live value changed. The request was marked as conflicting.');
    return record.status;
  }

  guard(section) {
    return async (req, res, next) => {
      const effective = await this.resolve(req.student, req.student.permissions.includes('profile.lock.manage'));
      const folder = req.body?.folder;
      const target = section || (folder === 'internships' || folder === 'projects' ? folder : 'personal');
      req.editMode = effective[target];
      if (effective[target] === 'locked') return res.status(403).json({ success: false, message: 'Editing is locked for this section.' });
      next();
    };
  }

  handler(operation) {
    return async (req, res) => {
      const result = await this.write(req, operation);
      res.status(result.pending ? 202 : 200).json({ success: true, ...result });
    };
  }
}

module.exports = new ProfileEdits();
module.exports.operations = operations;
module.exports.sections = sections;
