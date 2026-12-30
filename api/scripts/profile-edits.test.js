const assert = require('node:assert/strict');
const { once } = require('node:events');
const test = require('node:test');

Object.assign(process.env, {
  NODE_ENV: 'test', USE_DATABASE: 'false', AI_PROVIDER: 'none',
  R2_ACCESS_KEY_ID: '', SMTP_HOST: '', CLOUDINARY_CLOUD_NAME: '', API_KEY: 'profile-test'
});
const app = require('../src/app');
const store = require('../src/modules/students/studentStore');
const fileStore = require('../src/modules/resumes/r2.service');

test('all profile mutations obey edit rules and review applies only approved fields', async () => {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}/api`;
  const admin = await store.saveStudent({ isAdmin: true, personal: { email: 'admin@example.test' }, rollNumber: 'ADM' });
  const student = await store.saveStudent({
    personal: { email: 'student@example.test', fullName: 'Original Name' },
    academic: { rollNumber: 'STA', department: 'Physics', batchYear: '2030', semesters: [] },
    achievements: [], internships: [], projects: [], social: { links: [] },
    interests: { hobbies: [], passions: [] }, familyContext: { details: '', consentGiven: false }
  });
  const cookies = {
    admin: `pf_session=${await store.createSession(admin.id)}`,
    student: `pf_session=${await store.createSession(student.id)}`
  };
  const makePdf = () => {
    const form = new FormData();
    form.append('file', new Blob(['%PDF-1.4\nfixture'], { type: 'application/pdf' }), 'fixture.pdf');
    form.append('type', 'tenth_marksheet');
    return form;
  };
  async function call(actor, method, path, expected, body) {
    const headers = { Origin: process.env.CLIENT_ORIGIN?.split(',')[0].trim() || 'http://localhost:5173', 'X-API-Key': 'profile-test', Cookie: cookies[actor] };
    if (!(body instanceof FormData)) headers['Content-Type'] = 'application/json';
    const response = await fetch(url + path, {
      method, headers, body: body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body)
    });
    const result = await response.json();
    assert.equal(response.status, expected, `${method} ${path}: ${result.message || ''}`);
    return result;
  }
  const edit = (method, path, status, body) => call('student', method, '/profile/' + path, status, body);
  const rule = (scope, subject, mode, section) => call('admin', 'PUT', '/admin/profile-edit/rules', 200, { scope, subject, mode, section });
  const decide = (id, decision, note) => call('admin', 'POST', '/admin/profile-edit/requests/review', 200, { ids: [id], decision, note });
  try {
    const internshipInput = { companyName: 'Acme', role: 'Intern', startDate: '2024-01-01', currentlyWorking: true };
    const internship = (await edit('POST', 'internships', 200, internshipInput)).student.internships[0].id;
    const project = (await edit('POST', 'projects', 200, { projectName: 'Lab', description: 'Worked on a study' })).student.projects[0].id;
    const achievement = (await edit('POST', 'achievements', 200, { title: 'Prize' })).student.achievements[0].id;
    const semester = (await edit('POST', 'academic/semesters', 200, { semester: 1, sgpa: 8, cgpa: 8, academicYear: '2025' })).student.academic.semesters[0].id;
    await edit('POST', `internships/${internship}/certificate`, 200, makePdf());
    await edit('POST', `projects/${project}/document`, 200, makePdf());
    await edit('POST', 'academic/documents/upload', 200, makePdf());
    const before = structuredClone(await store.getStudentById(student.id));
    const writes = [
      ['PATCH','personal',{ fullName: 'Updated Name' }],
      ['PATCH','academic',{ cgpa: 9 }],
      ['PATCH','interests',{ hobbies: ['Chess'] }],
      ['PATCH','social',{ linkedin: 'https://www.linkedin.com/in/test' }],
      ['PATCH','family-context',{ details: 'Private', consentGiven: true }],
      ['POST','avatar',{ avatarUrl: 'https://example.test/avatar.png' }],
      ['POST','internships',{ ...internshipInput, companyName: 'Other' }],
      ['PATCH',`internships/${internship}`,{ role: 'Associate' }],
      ['DELETE',`internships/${internship}`],
      ['POST',`internships/${internship}/certificate`,makePdf],
      ['DELETE',`internships/${internship}/certificate`],
      ['POST','projects',{ projectName: 'Research' }],
      ['PATCH',`projects/${project}`,{ projectName: 'Updated Lab' }],
      ['DELETE',`projects/${project}`],
      ['POST',`projects/${project}/document`,makePdf],
      ['DELETE',`projects/${project}/document`],
      ['POST','achievements',{ title: 'New Prize' }],
      ['PATCH',`achievements/${achievement}`,{ title: 'Updated Prize' }],
      ['DELETE',`achievements/${achievement}`],
      ['POST','academic/documents/upload',makePdf],
      ['DELETE','academic/documents/tenth_marksheet'],
      ['POST','academic/semesters',{ semester: 2, sgpa: 9, cgpa: 9 }],
      ['DELETE',`academic/semesters/${semester}`]
    ];
    await rule('global', '', 'approval');
    await rule('department', 'Physics', 'approval');
    await rule('batch', '2030', 'locked');
    await edit('POST','uploads/signature',403,{});
    for (const [method, path, body] of writes) await edit(method, path, 403, typeof body === 'function' ? body() : body);

    await rule('user', student.id, 'approval');
    const results = [];
    for (const [method, path, body] of writes) results.push(await edit(method, path, 202, typeof body === 'function' ? body() : body));
    const live = await store.getStudentById(student.id);
    for (const section of ['personal', 'academic', 'social', 'interests', 'familyContext', 'internships', 'achievements', 'projects']) {
      assert.deepEqual(live[section], before[section], section);
    }
    const combined = makePdf();
    combined.append('data', JSON.stringify({ ...internshipInput, companyName: 'Combined proposal' }));
    const { requestId: combinedId } = await edit('POST', 'internships', 202, combined);
    assert.equal((await store.getStudentById(student.id)).internships.length, live.internships.length);
    const queue = await call('admin', 'GET', '/admin/profile-edit/requests', 200);
    const id = results[writes.findIndex(([, path]) => path === 'academic/documents/upload')].requestId;
    const fileChange = queue.requests.find(request => request.id === id).changes.find(change => change.path.at(-1) === 'key');
    assert.ok((await fileStore.getFile(fileChange.after.value)).Body);
    assert.equal((await decide(id, 'reject', 'Use the official copy.')).succeeded, 1);
    assert.equal((await fileStore.getFile(fileChange.after.value)).Body, null);
    assert.equal((await decide(combinedId, 'approve')).succeeded, 1);
    const combinedInternship = (await store.getStudentById(student.id)).internships.find(item => item.companyName === 'Combined proposal');
    assert.ok(combinedInternship.certificate?.key);
    assert.ok((await fileStore.getFile(combinedInternship.certificate.key)).Body);
    await rule('user', student.id, 'open', 'personal');
    await edit('PATCH', 'personal', 200, { phone: '123456789' });
    assert.equal((await decide(results[0].requestId, 'approve')).succeeded, 1);
    assert.equal((await store.getStudentById(student.id)).personal.phone, '123456789');
    assert.equal((await store.getStudentById(student.id)).personal.fullName, 'Updated Name');
    await rule('user', student.id, 'approval', 'personal');
    const pending = await edit('PATCH','personal',202,{ fullName: 'First proposal' });
    await rule('user', student.id, 'open', 'personal');
    await edit('PATCH','personal',200,{ fullName: 'Concurrent edit' });
    assert.equal((await decide(pending.requestId, 'approve')).failures.length, 1);
    assert.equal((await store.getStudentById(student.id)).personal.fullName, 'Concurrent edit');
    await edit('POST', `change-requests/${pending.requestId}/withdraw`, 200);
  } finally { server.close(); }
});
