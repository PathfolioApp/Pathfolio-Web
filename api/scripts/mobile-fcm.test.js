const assert = require('node:assert/strict');
const { test } = require('node:test');
const fcm = require('../src/modules/mobile/fcm.service');

test('FCM uses a private bearer credential and removes only unregistered tokens', async () => {
  process.env.MOBILE_FCM_PROJECT_ID = 'fixture-project';
  const devices = [
    { token: 'registered:FcmToken', hash: 'first' },
    { token: 'unregistered:FcmToken', hash: 'second' },
    { token: 'misconfigured:FcmToken', hash: 'third' }
  ];
  const removed = [];
  const messages = [];
  try {
    await fcm.send(devices, async (...args) => { removed.push(args); }, async (url, request) => {
      assert.equal(url, 'https://fcm.googleapis.com/v1/projects/fixture-project/messages:send');
      assert.equal(request.headers.Authorization, 'Bearer fixture-oauth');
      const { message } = JSON.parse(request.body);
      messages.push(message);
      if (message.token === devices[1].token) return Response.json({
        error: { details: [{ '@type': 'type.googleapis.com/google.firebase.fcm.v1.FcmError', errorCode: 'UNREGISTERED' }] }
      }, { status: 404 });
      if (message.token === devices[2].token) return Response.json({}, { status: 403 });
      return Response.json({ name: 'projects/fixture-project/messages/1' });
    }, async () => 'fixture-oauth');
    assert.equal(messages.length, 3);
    assert.equal(messages[0].data.screen, 'notifications');
    assert.deepEqual(removed, [[devices[1].token, devices[1].hash, 'fcm']]);
  } finally {
    delete process.env.MOBILE_FCM_PROJECT_ID;
  }
});
