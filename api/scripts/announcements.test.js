const assert = require('node:assert/strict');
const { once } = require('node:events');
const test = require('node:test');

Object.assign(process.env, {
  CLIENT_ORIGIN: 'http://localhost:5173', NODE_ENV: 'test', USE_DATABASE: 'false', AI_PROVIDER: 'none', SMTP_HOST: '',
  CLOUDINARY_CLOUD_NAME: '', R2_ACCESS_KEY_ID: '', API_KEY: 'announcements-fixture'
});
const app = require('../src/app');
const students = require('../src/modules/students/studentStore');
const announcements = require('../src/modules/announcements/announcementsStore');

test('announcements enforce audience, schedule, unread state, safe links and one-time delivery', async () => {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}/api`;
  async function fixture(name, department, isAdmin = false) {
    const user = await students.saveStudent({
      personal: { email: `${name}@example.test`, fullName: name }, academic: { department, rollNumber: name },
      isAdmin, onboarding: { completed: true }
    });
    return { id: user.id, cookie: `pf_session=${await students.createSession(user.id)}` };
  }
  async function call(actor, path, expected, method = 'GET', body) {
    const response = await fetch(base + path, {
      method, headers: { Cookie: actor.cookie, 'X-API-Key': 'announcements-fixture', Origin: 'http://localhost:5173', 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    const data = await response.json();
    assert.equal(response.status, expected, `${method} ${path}: ${data.message || ''}`);
    return data;
  }
  try {
    const [admin, physics, chemistry] = await Promise.all([
      fixture('admin', 'Operations', true), fixture('physics', 'Physics'), fixture('chemistry', 'Chemistry')
    ]);
    const input = { title: 'Exam briefing', body: '<strong>Plain text</strong>', type: 'announcement', audience: { departments: ['Physics'] } };
    await call(physics, '/admin/announcements', 403);
    await call(admin, '/admin/announcements', 400, 'POST', { ...input, links: [{ url: 'javascript:void(0)' }] });
    const { item } = await call(admin, '/admin/announcements', 200, 'POST', {
      ...input, links: [{ url: 'https://example.test/briefing', label: 'Briefing notes' }], pinned: true,
      publishAt: new Date(Date.now() + 60_000).toISOString()
    });
    assert.equal((await call(physics, '/announcements', 200)).items.length, 0);
    assert.equal((await students.getNotifications(physics.id)).length, 0);
    announcements.records.get(item.id).publishAt = new Date(Date.now() - 1000).toISOString();
    await Promise.all([call(physics, '/notifications', 200), call(physics, '/announcements', 200)]);
    const visible = await call(physics, '/announcements', 200);
    assert.equal(visible.unreadCount, 1);
    assert.equal(visible.items[0].body, input.body);
    assert.equal(visible.items[0].links[0].label, 'Briefing notes');
    assert.equal(visible.items[0].pinned, true);
    assert.equal((await students.getNotifications(physics.id)).length, 1);
    assert.equal((await students.getNotifications(chemistry.id)).length, 0);
    assert.equal((await call(chemistry, '/announcements', 200)).items.length, 0);
    await call(chemistry, `/announcements/${item.id}/read`, 404, 'PATCH');
    await call(physics, `/announcements/${item.id}/read`, 200, 'PATCH');
    assert.equal((await call(physics, '/announcements', 200)).unreadCount, 0);
    await call(admin, `/admin/announcements/${item.id}`, 200, 'PATCH', { title: 'Updated briefing' });
    assert.equal((await call(physics, '/announcements', 200)).items[0].edited, true);
    const ended = await call(admin, '/admin/announcements', 200, 'POST', {
      ...input, title: 'Expired notice', publishAt: new Date(Date.now() - 60000).toISOString(), expiresAt: new Date(Date.now() - 30000).toISOString()
    });
    assert.ok(ended.item.id);
    assert.equal((await call(physics, '/announcements', 200)).items.length, 1);
    await call(admin, `/admin/announcements/${item.id}`, 200, 'PATCH', { archived: true });
    assert.equal((await call(physics, '/announcements', 200)).items.length, 0);
    assert.equal((await students.getNotifications(physics.id)).length, 1);
  } finally { server.close(); }
});
