const assert = require('node:assert/strict');
const { once } = require('node:events');
const test = require('node:test');

Object.assign(process.env, {
  NODE_ENV: 'test', USE_DATABASE: 'false', AI_PROVIDER: 'none', SMTP_HOST: '',
  CLOUDINARY_CLOUD_NAME: '', R2_ACCESS_KEY_ID: '', API_KEY: 'hardening-fixture',
  CLIENT_ORIGIN: 'http://localhost:5173', TRUST_PROXY_HOPS: '1'
});
const app = require('../src/app');
const students = require('../src/modules/students/studentStore');
const auth = require('../src/modules/auth/auth.service');
const mail = require('../src/shared/email.service');
const resets = require('../src/modules/auth/passwordResets');

test('password reset revokes sessions and temporary passwords restrict access', async () => {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const origin = 'http://localhost:5173';
  const originalConfigured = mail.isConfigured;
  const originalSend = mail.sendPasswordResetEmail;
  let delivered = [];
  mail.isConfigured = () => true;
  mail.sendPasswordResetEmail = async (_config, args) => { delivered.push(args); };
  async function call(path, expected, { cookie, method = 'GET', body, source = origin, forwarded } = {}) {
    const headers = { 'X-API-Key': 'hardening-fixture', 'Content-Type': 'application/json' };
    if (cookie) headers.Cookie = cookie;
    if (source) headers.Origin = source;
    if (forwarded) headers['X-Forwarded-For'] = forwarded;
    const response = await fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const data = await response.json();
    assert.equal(response.status, expected, `${method} ${path}: ${data.message || ''}`);
    return { data, cookie: response.headers.get('set-cookie')?.split(';')[0] };
  }
  const login = (email, password, code = 200, forwarded) => call('/auth/login', code, { method: 'POST', body: { email, password }, forwarded });
  try {
    assert.equal(app.get('trust proxy'), 1);
    const original = 'original-fixture-password';
    const admin = await students.saveStudent({
      personal: { email: 'admin@example.test', fullName: 'Admin' }, academic: { rollNumber: 'ADMIN' },
      onboarding: { completed: true }, isAdmin: true, passwordHash: await auth.hashPassword(original)
    });
    const adminSession = (await login(admin.personal.email, original, 200, '198.51.100.20, 203.0.113.12')).cookie;
    assert.equal((await students.getStudentById(admin.id)).lastSeenIp, '203.0.113.12');

    const email = 'newuser@example.test';
    const body = { fullName: 'New User', email, password: original, role: 'student', rollNumber: 'ACC-001' };
    await call('/admin/users', 403, { method: 'POST', cookie: adminSession, source: 'https://untrusted.example', body });
    await call('/admin/users', 403, { method: 'POST', cookie: adminSession, source: '', body });
    const account = (await call('/admin/users', 200, { method: 'POST', cookie: adminSession, body })).data.user;
    assert.equal((await students.getStudentById(account.id)).mustChangePassword, true);
    const imported = await call('/admin/users/import', 200, {
      method: 'POST', cookie: adminSession, body: { rows: [{ ...body, email: 'imported@example.test', rollNumber: 'ACC-002' }] }
    });
    assert.equal(imported.data.summary.imported, 1);
    assert.equal((await login('imported@example.test', original)).data.student.mustChangePassword, true);

    const temporary = await login(email, original);
    const otherTemporary = await login(email, original);
    assert.equal(temporary.data.student.mustChangePassword, true);
    assert.equal(temporary.data.student.academic, undefined);
    await call('/profile', 403, { cookie: temporary.cookie });
    await call('/auth/change-password', 200, {
      method: 'POST', cookie: temporary.cookie, body: { currentPassword: original, newPassword: 'permanent-fixture-password' }
    });
    await call('/profile', 200, { cookie: temporary.cookie });
    await call('/profile', 401, { cookie: otherTemporary.cookie });
    const second = await login(email, 'permanent-fixture-password');
    const sessionData = (await call('/auth/sessions', 200, { cookie: temporary.cookie })).data.sessions;
    assert.equal(sessionData.length, 2);
    const other = sessionData.find(session => !session.current);
    assert.ok(other.id);
    assert.equal(other.tokenHash, undefined);
    await call(`/auth/sessions/${other.id}`, 404, { method: 'DELETE', cookie: adminSession });
    await call(`/auth/sessions/${other.id}`, 200, { method: 'DELETE', cookie: temporary.cookie });
    await call('/profile', 401, { cookie: second.cookie });
    const activeBeforeReset = await login(email, 'permanent-fixture-password');

    const unknown = await call('/auth/forgot-password', 200, { method: 'POST', body: { email: 'unknown@example.test' } });
    const requested = await call('/auth/forgot-password', 200, { method: 'POST', body: { email } });
    assert.equal(unknown.data.message, requested.data.message);
    assert.equal(delivered.length, 1);
    assert.equal(delivered[0].to, email);
    assert.notEqual(resets.resets.get(account.id).hash, delivered[0].token);
    resets.resets.get(account.id).expires = new Date(Date.now() - 1000);
    await call('/auth/reset-password', 400, { method: 'POST', body: { token: delivered[0].token, password: 'reset-fixture-password' } });
    await call('/auth/forgot-password', 200, { method: 'POST', body: { email } });
    const token = delivered.at(-1).token;
    await call('/auth/reset-password', 200, { method: 'POST', body: { token, password: 'reset-fixture-password' } });
    await call('/auth/reset-password', 400, { method: 'POST', body: { token, password: 'other-fixture-password' } });
    await call('/profile', 401, { cookie: temporary.cookie });
    await call('/profile', 401, { cookie: activeBeforeReset.cookie });
    await login(email, 'permanent-fixture-password', 401);
    await login(email, 'reset-fixture-password');
  } finally {
    mail.isConfigured = originalConfigured;
    mail.sendPasswordResetEmail = originalSend;
    delivered = [];
    server.close();
  }
});
