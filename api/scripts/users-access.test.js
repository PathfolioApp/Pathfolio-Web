const assert = require('node:assert/strict');
const { once } = require('node:events');
const test = require('node:test');

Object.assign(process.env, {
  USE_DATABASE: 'false', CLIENT_ORIGIN: 'http://localhost:5173', NODE_ENV: 'test', AI_PROVIDER: 'none', SMTP_HOST: '',
  CLOUDINARY_CLOUD_NAME: '', R2_ACCESS_KEY_ID: '', API_KEY: 'access-test'
});

const app = require('../src/app');
const students = require('../src/modules/students/studentStore');
const { defaults } = require('../src/modules/access/permissions');

test('existing portal access and live permission enforcement', async () => {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}/api`;
  async function fixture(role, suffix = role) {
    const user = await students.saveStudent({
      personal: { email: `${suffix}@example.test`, fullName: suffix },
      academic: { rollNumber: suffix },
      onboarding: { completed: true }, isAdmin: role === 'admin', isRecruiter: role === 'recruiter'
    });
    return { id: user.id, cookie: `pf_session=${await students.createSession(user.id)}` };
  }
  async function request(user, path, status, method = 'GET', body) {
    const response = await fetch(base + path, {
      method, headers: { Cookie: user.cookie, 'X-API-Key': 'access-test', Origin: 'http://localhost:5173', 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    const result = await response.json();
    assert.equal(response.status, status, `${method} ${path}: ${result.message || ''}`);
    return result;
  }
  try {
    const [admin, student, recruiter, support] = await Promise.all([
      fixture('admin'), fixture('student'), fixture('recruiter'), fixture('student', 'support')
    ]);
    await request(student, '/profile', 200);
    await request(student, '/recruiter/jobs', 403);
    await request(recruiter, '/recruiter/jobs', 200);
    await request(recruiter, '/admin/students', 403);
    await request(admin, '/admin/students', 200);

    const { role } = await request(admin, '/admin/roles', 200, 'POST', {
      name: 'Support', portal: 'admin', permissions: ['user.view']
    });
    await request(admin, `/admin/users/${support.id}/role`, 200, 'PATCH', { role: role.id });
    const me = await request(support, '/auth/me', 200);
    assert.equal(me.role.portal, 'admin');
    assert.equal(me.student.isAdmin, false);
    assert.deepEqual(me.permissions, ['user.view']);
    await request(support, '/admin/users', 200);
    await request(support, '/admin/users', 403, 'POST', {});
    await request(support, '/admin/students', 403);
    await request(support, '/admin/recruitment/settings', 403);
    await request(support, '/recruiter/jobs', 403);
    await request(support, '/profile', 403);

    await request(student, '/resumes/invalid/tags', 404, 'PATCH', { tags: [] });
    await request(admin, '/admin/roles/student', 200, 'PATCH', {
      permissions: defaults.student.filter(permission => permission !== 'resume.update')
    });
    await request(student, '/resumes/invalid/tags', 403, 'PATCH', { tags: [] });
    await request(admin, `/admin/users/${support.id}/permissions`, 200, 'PATCH', {
      grant: ['profile.view', 'user.view'], deny: ['user.view']
    });
    await request(support, '/profile', 200);
    await request(support, '/admin/users', 403);
    const directory = await request(admin, '/admin/users/page?search=Support&sort=seen', 200);
    assert.equal(directory.total, 1);
    assert.equal(directory.users[0].roleName, 'Support');
    assert.ok(directory.users[0].lastSeenAt);
    assert.ok(directory.users[0].lastSeenIp);
    const bulk = await request(admin, '/admin/users/bulk', 200, 'PATCH', {
      action: 'block', ids: [support.id, admin.id]
    });
    assert.equal(bulk.succeeded, 1);
    assert.equal(bulk.failures[0].id, admin.id);
    const blocked = await request(admin, '/admin/users/page?status=blocked', 200);
    assert.equal(blocked.users[0].id, support.id);
    const dangerous = await fixture('student', '=formula');
    const csv = await fetch(base + '/admin/users/export?search=formula', {
      headers: { Cookie: admin.cookie, 'X-API-Key': 'access-test' }
    });
    assert.equal(csv.status, 200);
    assert.match(await csv.text(), /"'=formula"/);
    assert.ok(dangerous.id);
    await request(admin, `/admin/users/${admin.id}/role`, 403, 'PATCH', { role: 'student' });
  } finally {
    server.close();
  }
});
