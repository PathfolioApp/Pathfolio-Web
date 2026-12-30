const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');

Object.assign(process.env, {
  NODE_ENV: 'test', USE_DATABASE: 'false', SMTP_HOST: '', AI_PROVIDER: 'none',
  CLIENT_ORIGIN: 'http://localhost:5173', MOBILE_PUSH_ENABLED: 'false'
});
const app = require('../src/app');
const auth = require('../src/modules/auth/auth.service');
const students = require('../src/modules/students/studentStore');
const access = require('../src/modules/access/accessStore');
const push = require('../src/modules/mobile/push.service');

test('native sessions, push devices and private student records use the existing API permissions', async t => {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const password = 'local-mobile-fixture';
  const passwordHash = await auth.hashPassword(password);
  const make = (name, options = {}) => students.saveStudent({
    personal: { fullName: name, email: `${name}@example.test` }, academic: { rollNumber: name },
    passwordHash, onboarding: { completed: true }, ...options
  });
  const student = await make('Student', { familyContext: { details: 'Fixture' }, profileSettings: { publicShare: { tokenHash: 'private-fixture' } } });
  const admin = await make('Admin', { isAdmin: true });
  const member = await make('Limited', { roleId: 'limited', rolePortal: 'admin' });
  access.roles.set('limited', { id: 'limited', name: 'Limited', portal: 'admin', permissions: ['student.search'] });

  async function call(path, status, { token, method = 'GET', body, headers } = {}) {
    const response = await fetch(base + path, {
      method, body: body === undefined ? undefined : JSON.stringify(body),
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }), ...headers }
    });
    const data = await response.json();
    assert.equal(response.status, status, `${method} ${path}: ${data.message || ''}`);
    return { response, data };
  }
  const login = (user, headers = { 'X-Client': 'mobile' }) =>
    call('/auth/login', 200, { method: 'POST', headers, body: { email: user.personal.email, password } });

  const version = await fetch(base + '/mobile/version');
  assert.equal(version.status, 200);
  assert.equal((await version.json()).minimumBuild, 1);
  await call('/profile', 401);
  const web = await login(student, { Origin: 'http://localhost:5173', 'X-Client': 'mobile' });
  assert.equal(web.data.token, undefined);
  const cookie = web.response.headers.get('set-cookie').split(';')[0];
  const native = await login(student);
  const token = native.data.token;
  assert.match(token, /^[a-f0-9]{64}$/);
  assert.equal(native.response.headers.get('set-cookie'), null);
  assert.equal((await call('/auth/me', 200, { token })).data.student.id, student.id);
  const ticket = (await call('/notifications/stream-ticket', 200, { token, method: 'POST' })).data.ticket;
  assert.match(ticket, /^[A-Za-z0-9_-]+$/);
  const streamController = new AbortController();
  const streamRequest = fetch(base + `/notifications/stream?ticket=${encodeURIComponent(ticket)}`, { signal: streamController.signal });
  const streamResponse = await streamRequest;
  assert.equal(streamResponse.status, 200);
  streamController.abort();
  await call(`/notifications/stream?ticket=${encodeURIComponent(ticket)}`, 401);
  const current = (await call('/auth/sessions', 200, { token })).data.sessions.find(item => item.current);
  assert.ok(current);
  await call('/auth/logout', 403, { token, method: 'POST', headers: { Cookie: cookie, Origin: 'https://untrusted.example' } });

  const device = 'ExpoPushToken[fixture-device]';
  await call('/mobile/devices', 400, { token, method: 'POST', body: { token: 'invalid' } });
  await call('/mobile/devices', 200, { token, method: 'POST', body: { token: device } });
  let sends = 0;
  const fake = async (_url, request) => {
    const [entry] = JSON.parse(request.body);
    assert.equal(entry.to, device);
    assert.equal(entry.body, 'You have a new notification.');
    ++sends;
    return Response.json({ data: [{ status: 'error', details: { error: 'DeviceNotRegistered' } }] });
  };
  await push.dispatch([student.id], fake);
  await push.dispatch([student.id], fake);
  assert.equal(sends, 1);

  await call('/mobile/devices', 200, { token, method: 'POST', body: { token: device } });
  await call(`/auth/sessions/${current.id}`, 200, { token, method: 'DELETE' });
  await call('/auth/sessions', 401, { token });
  await push.dispatch([student.id], fake);
  assert.equal(sends, 1);

  const secondToken = (await login(student)).data.token;
  const firebaseDevice = { provider: 'fcm', token: 'fixture-device:firebase-registration-token' };
  await call('/mobile/devices', 503, { token: secondToken, method: 'POST', body: firebaseDevice });
  process.env.MOBILE_PUSH_ENABLED = 'true';
  process.env.MOBILE_FCM_PROJECT_ID = 'fixture-project';
  try {
    await call('/mobile/devices', 400, { token: secondToken, method: 'POST', body: { ...firebaseDevice, token: device } });
    await call('/mobile/devices', 200, { token: secondToken, method: 'POST', body: firebaseDevice });
    await call('/mobile/devices', 200, { token: secondToken, method: 'DELETE', body: firebaseDevice });
    await push.dispatch([student.id], () => {
      assert.fail('A removed FCM device must not receive push');
    });
  } finally {
    process.env.MOBILE_PUSH_ENABLED = 'false';
    delete process.env.MOBILE_FCM_PROJECT_ID;
  }
  await call('/mobile/devices', 200, { token: secondToken, method: 'POST', body: { token: device } });
  await call('/mobile/devices', 200, { token: secondToken, method: 'DELETE', body: { token: device } });
  await push.dispatch([student.id], fake);
  assert.equal(sends, 1);
  const batchSizes = [];
  for (let index = 0; index < 101; index++) await push.register(secondToken, `ExpoPushToken[fixture-${index}]`);
  await push.dispatch([student.id], async (_url, request) => {
    const messages = JSON.parse(request.body);
    batchSizes.push(messages.length);
    assert.ok(messages.every(message => message.body === 'You have a new notification.'));
    return Response.json({ data: messages.map(() => ({ status: 'ok' })) });
  });
  assert.deepEqual(batchSizes, [100, 1]);
  await call('/auth/logout', 200, { token: secondToken, method: 'POST' });
  await push.dispatch([student.id], fake);
  assert.equal(sends, 1);

  const limited = (await login(member)).data.token;
  const administrator = (await login(admin)).data.token;
  await call('/admin/students', 200, { token: limited });
  await call(`/admin/students/${student.id}/record`, 403, { token: limited });
  const { data } = await call(`/admin/students/${student.id}/record`, 200, { token: administrator });
  assert.equal(data.record.familyContext.details, 'Fixture');
  assert.equal(data.record.passwordHash, undefined);
  assert.equal(data.record.preferences.publicShare, undefined);
  const logs = await call(`/admin/logs?entityId=${student.id}&search=opened`, 200, { token: administrator });
  assert.equal(logs.data.logs[0].actorId, admin.id);
  assert.equal(logs.data.logs[0].action, 'student.record.view');
  await call(`/admin/students/${student.id}/record/resumes/1/file?mode=download`, 403, { token: limited });
  await call(`/admin/students/${student.id}/record/resumes/1/file?mode=download`, 404, { token: administrator });
  const role = await call('/admin/roles', 200, { token: administrator, method: 'POST', body: {
    name: 'Fixture search role', portal: 'admin', permissions: ['student.search']
  } });
  const changes = await call(`/admin/logs?entityId=${role.data.role.id}&action=role.create`, 200, { token: administrator });
  assert.deepEqual(changes.data.logs[0].context.after, ['student.search']);
});
