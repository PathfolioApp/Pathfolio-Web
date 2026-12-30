const assert = require('node:assert/strict');
const { once } = require('node:events');
const test = require('node:test');

Object.assign(process.env, {
  CLIENT_ORIGIN: 'http://localhost:5173', NODE_ENV: 'test', USE_DATABASE: 'false', AI_PROVIDER: 'none', SMTP_HOST: '',
  CLOUDINARY_CLOUD_NAME: '', R2_ACCESS_KEY_ID: '', API_KEY: 'shared-fixture'
});
const app = require('../src/app');
const students = require('../src/modules/students/studentStore');
const registry = require('../src/modules/access/apiKeyRegistry');
const store = require('../src/modules/access/personalKeys');

test('documented routes exist and personal tokens are scoped and independently revocable', async () => {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  const admin = await students.saveStudent({
    personal: { email: 'api-owner@example.test', fullName: 'API Owner' },
    academic: { rollNumber: 'ADMIN-KEY' }, isAdmin: true
  });
  const cookie = `pf_session=${await students.createSession(admin.id)}`;
  const sessionHeaders = { Cookie: cookie, 'X-API-Key': 'shared-fixture', Origin: 'http://localhost:5173', 'Content-Type': 'application/json' };
  async function call(path, expected, options = {}) {
    const result = await fetch(base + path, options);
    const data = await result.json();
    assert.equal(result.status, expected, `${path}: ${data.message || ''}`);
    return { data, headers: result.headers };
  }
  const expiresAt = new Date(Date.now() + 3600_000).toISOString();
  try {
    const documented = await call('/api/admin/api-keys/documentation', 200, { headers: sessionHeaders });
    assert.deepEqual(documented.data.endpoints, registry.endpoints);
    const { data, headers } = await call('/api/admin/api-keys', 200, {
      method: 'POST', headers: sessionHeaders, body: JSON.stringify({ name: 'Integration', scopes: registry.scopeIds, expiresAt })
    });
    assert.match(data.token, /^pfk_[\w-]{43}$/);
    assert.equal(headers.get('cache-control'), 'no-store');
    assert.equal(store.keys.has(data.token), false);
    const bearer = { Authorization: `Bearer ${data.token}` };
    for (const { method, path, sample } of documented.data.endpoints) {
      const result = await call(path, 200, { method, headers: bearer });
      assert.equal(result.headers.get('ratelimit-limit'), String(registry.limit.requests));
      if (Array.isArray(sample)) assert.ok(Array.isArray(result.data));
      else for (const field of Object.keys(sample)) assert.ok(Object.hasOwn(result.data, field), `${path} is missing ${field}`);
    }
    await call('/api/admin/api-keys', 403, { headers: bearer });
    await call('/api/admin/roles', 403, { headers: { ...sessionHeaders, ...bearer } });
    await call('/api/profile/personal', 403, { method: 'PATCH', headers: bearer });
    await call('/api/profile?apiKey=' + data.token, 401);
    await call('/api/profile', 200, { headers: sessionHeaders });
    const limited = (await call('/api/admin/api-keys', 200, {
      method: 'POST', headers: sessionHeaders, body: JSON.stringify({ name: 'Profile only', scopes: ['profile.view'], expiresAt })
    })).data;
    await call('/api/opportunities', 403, { headers: { Authorization: `Bearer ${limited.token}` } });
    const listed = (await call('/api/admin/api-keys?search=integration', 200, { headers: sessionHeaders })).data;
    assert.equal(listed.total, 1);
    assert.ok(listed.keys[0].lastUsedAt);
    assert.ok(!JSON.stringify(listed).includes(data.token));
    const stored = await store.lookup(data.token);
    stored.rateWindow = Math.floor(Date.now() / 60000);
    stored.rateCount = 120;
    assert.ok((await call('/api/profile', 429, { headers: bearer })).headers.get('retry-after'));
    await call(`/api/admin/api-keys/${data.key.id}`, 200, { method: 'DELETE', headers: sessionHeaders });
    await call('/api/profile', 401, { headers: bearer });
    await students.setStudentRole(admin.id, 'student', 'student');
    await call('/api/profile', 403, { headers: { Authorization: `Bearer ${limited.token}` } });
  } finally { server.close(); }
});
