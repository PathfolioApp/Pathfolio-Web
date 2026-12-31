const logger = require('../../shared/logger');
const store = require('../students/studentStore');
const fcm = require('./fcm.service');

const memory = new Map();
const pending = new Set();
const receipts = new Map();
const tokenPattern = /^(?:Expo|Exponent)PushToken\[[\w-]{1,150}\]$/;
let scheduled;
let receiptTimer;

async function initialize() {
  if (!store.pool) return;
  await store.pool.execute(`CREATE TABLE IF NOT EXISTS mobile_push_devices (
    token VARCHAR(180) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    session_hash CHAR(64) NOT NULL,
    FOREIGN KEY (session_hash) REFERENCES sessions(token_hash) ON DELETE CASCADE
  )`);
  await store.pool.execute(`CREATE TABLE IF NOT EXISTS mobile_fcm_devices (
    token VARCHAR(512) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    session_hash CHAR(64) NOT NULL,
    FOREIGN KEY (session_hash) REFERENCES sessions(token_hash) ON DELETE CASCADE
  )`);
  await store.pool.execute('DELETE FROM sessions WHERE expires_at <= NOW()');
}

function deviceTable(provider) {
  return provider === 'fcm' ? 'mobile_fcm_devices' : 'mobile_push_devices';
}

async function register(sessionToken, token, provider = 'expo') {
  const hash = store.sessionHash(sessionToken);
  if (store.pool) {
    const [result] = await store.pool.execute(`INSERT INTO ${deviceTable(provider)} (token, session_hash)
      SELECT ?, s.token_hash FROM sessions s JOIN students u ON u.id=s.student_id
      WHERE s.token_hash=? AND s.expires_at>NOW() AND u.blocked=FALSE
      ON DUPLICATE KEY UPDATE session_hash=VALUES(session_hash)`, [token, hash]);
    return Boolean(result.affectedRows || await store.getSession(sessionToken));
  }
  if (!await store.getSession(sessionToken)) return false;
  memory.set(token, { hash, provider });
  return true;
}

async function remove(token, hash, provider = 'expo') {
  if (store.pool) await store.pool.execute(`DELETE FROM ${deviceTable(provider)} WHERE token=? AND session_hash=?`, [token, hash]);
  else {
    const device = memory.get(token);
    if (device?.hash === hash && device.provider === provider) memory.delete(token);
  }
}

function removeVolatileSession(hash) {
  for (const [token, device] of memory) if (device.hash === hash) memory.delete(token);
}

async function activeDevices(ids, provider = 'expo') {
  if (!Array.isArray(ids) || !ids.length) return [];
  if (store.pool) {
    const [rows] = await store.pool.execute(`SELECT d.token, d.session_hash AS hash FROM ${deviceTable(provider)} d
      JOIN sessions s ON s.token_hash=d.session_hash JOIN students u ON u.id=s.student_id
      WHERE s.expires_at>NOW() AND u.blocked=FALSE AND s.student_id IN (${ids.map(() => '?').join(',')})`, ids);
    return rows;
  }
  const users = new Set(ids);
  const rows = [];
  for (const [token, { hash, provider: registeredProvider }] of memory) {
    if (registeredProvider !== provider) continue;
    const session = store.sessions.get(hash);
    if (!session || +session.expiresAt <= Date.now()) memory.delete(token);
    else if (users.has(session.studentId) && !store.students.get(session.studentId)?.blocked) rows.push({ token, hash });
  }
  return rows;
}

async function expo(path, body, fetcher = fetch) {
  const accessToken = process.env.EXPO_PUSH_ACCESS_TOKEN;
  const response = await fetcher(`https://exp.host/--/api/v2/push/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(accessToken && { Authorization: `Bearer ${accessToken}` }) },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(5000)
  });
  if (!response.ok) throw new Error(`Expo Push Service HTTP ${response.status}`);
  return (await response.json()).data;
}

async function dispatch(ids, fetcher = fetch) {
  const deliveries = [dispatchExpo(ids, fetcher)];
  if (fcm.configured()) deliveries.push(dispatchFcm(ids, fetcher));
  const results = await Promise.allSettled(deliveries);
  for (const result of results) {
    if (result.status === 'rejected') throw result.reason;
  }
}

async function dispatchFcm(ids, fetcher) {
  for (let index = 0; index < ids.length; index += 250) {
    await fcm.send(await activeDevices(ids.slice(index, index + 250), 'fcm'), remove, fetcher);
  }
}

async function dispatchExpo(ids, fetcher) {
  const devices = [];
  for (let i = 0; i < ids.length; i += 250) devices.push(...await activeDevices(ids.slice(i, i + 250)));
  for (let i = 0; i < devices.length; i += 100) {
    const batch = devices.slice(i, i + 100);
    let tickets;
    try {
      tickets = await expo('send', batch.map(({ token }) => ({
        to: token, title: 'Pathfolio', body: 'You have a new notification.', channelId: 'default'
      })), fetcher);
    } catch (error) {
      logger.api.warn(`Expo push batch failed: ${error.message}`);
      continue;
    }
    for (const [index, ticket] of (tickets || []).entries()) {
      const device = batch[index];
      if (!device) continue;
      if (ticket.details?.error === 'DeviceNotRegistered') await remove(device.token, device.hash);
      if (ticket.id && receipts.size < 10000) receipts.set(ticket.id, device);
    }
  }
}

async function checkReceipts() {
  receiptTimer = undefined;
  const ids = [...receipts.keys()];
  for (let index = 0; index < ids.length; index += 300) {
    const batch = ids.slice(index, index + 300);
    try {
      const results = await expo('getReceipts', { ids: batch });
      for (const [id, result] of Object.entries(results || {})) {
        const device = receipts.get(id);
        if (device && result.details?.error === 'DeviceNotRegistered') await remove(device.token, device.hash);
      }
    } catch (error) { logger.api.warn('Unable to check Expo push receipts:', error.message); }
    finally { batch.forEach(id => receipts.delete(id)); }
  }
}

function enqueue(ids) {
  if (process.env.MOBILE_PUSH_ENABLED !== 'true') return;
  for (const id of ids) pending.add(id);
  if (scheduled || !pending.size) return;
  scheduled = setTimeout(async () => {
    scheduled = undefined;
    const batch = [...pending];
    pending.clear();
    try { await dispatch(batch); }
    catch (error) { logger.api.warn('Unable to deliver mobile push:', error.message); }
    if (!receiptTimer && receipts.size) {
      receiptTimer = setTimeout(checkReceipts, 15 * 60_000);
      receiptTimer.unref();
    }
  }, 100);
  scheduled.unref();
}

module.exports = { initialize, tokenPattern, register, remove, removeVolatileSession, enqueue, dispatch };
