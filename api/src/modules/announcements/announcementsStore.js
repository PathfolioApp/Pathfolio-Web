const crypto = require('node:crypto');
const students = require('../students/studentStore');
const access = require('../access/accessStore');
const audit = require('../../shared/auditLog.service');
const bus = require('../../shared/notificationBus');
const log = require('../../shared/logger');

const parse = value => typeof value === 'string' ? JSON.parse(value) : value;
const clean = value => typeof value === 'string' ? value.trim() : '';
function invalid(message, statusCode = 400) { throw Object.assign(new Error(message), { statusCode }); }
const normalized = items => Array.isArray(items) ? [...new Set(items.map(item => clean(item).toLowerCase()).filter(Boolean))].slice(0, 100) : [];
const existsAt = (item, now) => !item.archived && Date.parse(item.publishAt) <= now && (!item.expiresAt || Date.parse(item.expiresAt) > now);
function audienceMatches(audience, student) {
  return audience.everyone || audience.roles.includes(student.roleId)
    || audience.departments.includes(clean(student.academic?.department).toLowerCase())
    || audience.batches.includes(clean(student.academic?.batchYear).toLowerCase());
}
function iso(value, field, fallback = null) {
  if (!value) return fallback;
  const date = new Date(value);
  if (!Number.isFinite(+date)) invalid(`Choose a valid ${field}.`);
  return date.toISOString();
}

class Announcements {
  records = new Map();
  reads = new Map();
  delivered = new Set();
  get pool() { return students.pool; }

  async initialize() {
    if (!this.pool) return;
    await this.pool.query(`CREATE TABLE IF NOT EXISTS announcements (
      id CHAR(36) PRIMARY KEY, publish_at DATETIME(3) NOT NULL, expires_at DATETIME(3) NULL,
      archived BOOLEAN NOT NULL DEFAULT FALSE, notified_at DATETIME NULL, data JSON NOT NULL,
      INDEX idx_announcements_live (archived,publish_at,expires_at), INDEX idx_announcements_delivery (notified_at,archived,publish_at)
    )`);
    await this.pool.query(`CREATE TABLE IF NOT EXISTS announcement_reads (
      announcement_id CHAR(36) NOT NULL, student_id CHAR(36) NOT NULL, read_at DATETIME NOT NULL,
      PRIMARY KEY (student_id,announcement_id), FOREIGN KEY (announcement_id) REFERENCES announcements(id) ON DELETE CASCADE,
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
    )`);
  }

  async get(id) {
    if (this.pool) {
      const [rows] = await this.pool.execute('SELECT data FROM announcements WHERE id=?', [id]);
      return parse(rows[0]?.data);
    }
    return this.records.get(id);
  }

  async save(actor, id, input) {
    const old = id && await this.get(id);
    if (id && !old) invalid('Announcement not found.', 404);
    const source = { ...old, ...input };
    const title = clean(source.title);
    const body = clean(source.body);
    if (!title || title.length > 150 || !body || body.length > 15000) invalid('Provide a title and message within their limits.');
    if (!['announcement', 'news'].includes(source.type)) invalid('Choose Announcement or News.');
    const now = new Date().toISOString();
    const publishAt = iso(source.publishAt, 'publish time', old?.publishAt || now);
    const expiresAt = iso(source.expiresAt, 'expiry time');
    if (expiresAt && expiresAt <= publishAt) invalid('Expiry must be after the publish time.');
    const groups = source.audience || {};
    const audience = { everyone: groups.everyone === true, roles: normalized(groups.roles), departments: normalized(groups.departments), batches: normalized(groups.batches) };
    if (!audience.everyone && ![...audience.roles, ...audience.departments, ...audience.batches].length) invalid('Choose at least one audience.');
    if (!audience.everyone && audience.roles.length) {
      const valid = (await access.list()).map(role => role.id);
      if (audience.roles.some(role => !valid.includes(role))) invalid('Choose existing audience roles.');
    }
    const links = Array.isArray(source.links) ? source.links.slice(0, 10).map(link => {
      let url;
      try { url = new URL(link.url); } catch { invalid('Links must be valid web addresses.'); }
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) invalid('Links must use HTTP or HTTPS.');
      return { label: clean(link.label).slice(0, 100) || url.hostname, url: url.href };
    }) : [];
    const record = {
      id: id || crypto.randomUUID(), title, body, type: source.type, audience, links,
      publishAt, expiresAt, pinned: source.pinned === true, archived: source.archived === true,
      createdAt: old?.createdAt || now, updatedAt: now, edited: Boolean(old)
    };
    if (this.pool) {
      const params = [new Date(publishAt), expiresAt ? new Date(expiresAt) : null, record.archived, JSON.stringify(record)];
      if (old) await this.pool.execute('UPDATE announcements SET publish_at=?,expires_at=?,archived=?,data=? WHERE id=?', [...params, id]);
      else await this.pool.execute('INSERT INTO announcements (publish_at,expires_at,archived,data,id) VALUES (?,?,?,?,?)', [...params, record.id]);
    } else this.records.set(record.id, record);
    const settings = ({ archived, pinned, audience, publishAt, expiresAt }) => ({ archived, pinned, audience, publishAt, expiresAt });
    await audit.record({
      actorId: actor.id, actorName: actor.personal?.fullName, action: old ? 'announcement.update' : 'announcement.create',
      entityType: 'announcement', entityId: record.id, entityLabel: record.title,
      detail: record.archived ? 'Saved as archived.' : 'Saved announcement and delivery settings.',
      context: { before: old ? settings(old) : null, after: settings(record) }
    });
    if (existsAt(record, Date.now())) await this.deliverSafely(record.id);
    return record;
  }

  async listAdmin() {
    return this.pool
      ? (await this.pool.query('SELECT data FROM announcements ORDER BY publish_at DESC LIMIT 200'))[0].map(row => parse(row.data))
      : [...this.records.values()].sort((a, b) => b.publishAt.localeCompare(a.publishAt)).slice(0, 200);
  }

  async list(student) {
    await this.publishDue();
    const now = Date.now();
    let entries;
    if (this.pool) {
      const [rows] = await this.pool.execute(`SELECT a.data,r.read_at FROM announcements a
        LEFT JOIN announcement_reads r ON r.announcement_id=a.id AND r.student_id=?
        WHERE a.archived=FALSE AND a.publish_at<=NOW(3) AND (a.expires_at IS NULL OR a.expires_at>NOW(3))`, [student.id]);
      entries = rows.map(row => ({ ...parse(row.data), read: Boolean(row.read_at) }));
    } else {
      const seen = this.reads.get(student.id);
      entries = [...this.records.values()].filter(item => existsAt(item, now)).map(item => ({ ...item, read: Boolean(seen?.has(item.id)) }));
    }
    const items = entries.filter(item => audienceMatches(item.audience, student))
      .map(({ audience, archived, ...item }) => item).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.publishAt.localeCompare(a.publishAt));
    return { items, unreadCount: items.filter(item => !item.read).length };
  }

  async markRead(student, id) {
    const item = await this.get(id);
    if (!item || !existsAt(item, Date.now()) || !audienceMatches(item.audience, student)) invalid('Announcement not found.', 404);
    if (this.pool) await this.pool.execute('INSERT IGNORE INTO announcement_reads (announcement_id,student_id,read_at) VALUES (?,?,NOW())', [id, student.id]);
    else {
      if (!this.reads.has(student.id)) this.reads.set(student.id, new Set());
      this.reads.get(student.id).add(id);
    }
  }

  async publishDue() {
    try {
      let ids;
      if (this.pool) {
        const [rows] = await this.pool.query(`SELECT id FROM announcements WHERE notified_at IS NULL AND archived=FALSE
          AND publish_at<=NOW(3) AND (expires_at IS NULL OR expires_at>NOW(3)) ORDER BY publish_at LIMIT 20`);
        ids = rows.map(row => row.id);
      } else ids = [...this.records.values()].filter(item => existsAt(item, Date.now()) && !this.delivered.has(item.id)).map(item => item.id).slice(0, 20);
      for (const id of ids) await this.deliverSafely(id);
    } catch (error) { log.api.warn('Unable to check scheduled announcements:', log.describeError(error)); }
  }

  async deliverSafely(id) {
    try { await this.deliver(id); }
    catch (error) { log.api.warn('Unable to deliver announcement notification:', log.describeError(error)); }
  }

  async deliver(id) {
    const notification = { title: 'Campus update', message: 'A new update is available in Announcements.', type: 'announcement' };
    if (!this.pool) {
      const record = this.records.get(id);
      if (!record || !existsAt(record, Date.now()) || this.delivered.has(id)) return;
      this.delivered.add(id);
      const recipients = [...students.students.values()].filter(student => !student.blocked && audienceMatches(record.audience, student));
      for (let index = 0; index < recipients.length; index += 250) {
        await Promise.all(recipients.slice(index, index + 250).map(student => students.createNotification(student.id, notification)));
      }
      return;
    }

    const connection = await this.pool.getConnection();
    const recipients = [];
    try {
      await connection.beginTransaction();
      const [[row]] = await connection.execute(`SELECT data FROM announcements WHERE id=? AND notified_at IS NULL AND archived=FALSE
        AND publish_at<=NOW(3) AND (expires_at IS NULL OR expires_at>NOW(3)) FOR UPDATE`, [id]);
      if (row) {
        const { audience } = parse(row.data);
        const filters = [];
        const params = [];
        for (const [column, values] of [
          ['role_id', audience.roles],
          ["LOWER(TRIM(JSON_UNQUOTE(JSON_EXTRACT(academic,'$.department'))))", audience.departments],
          ["LOWER(TRIM(JSON_UNQUOTE(JSON_EXTRACT(academic,'$.batchYear'))))", audience.batches]
        ]) {
          if (!values.length) continue;
          filters.push(`${column} IN (${values.map(() => '?').join(',')})`);
          params.push(...values);
        }
        const condition = audience.everyone ? '1=1' : filters.join(' OR ');
        let after = '';
        for (;;) {
          const [batch] = await connection.execute(
            `SELECT id FROM students WHERE blocked=FALSE AND id>? AND (${condition}) ORDER BY id LIMIT 250`,
            audience.everyone ? [after] : [after, ...params]
          );
          if (!batch.length) break;
          const entries = batch.map(student => [student.id, notification.title, notification.message, notification.type, new Date()]);
          await connection.query('INSERT INTO notifications (student_id,title,message,type,created_at) VALUES ?', [entries]);
          recipients.push(...batch.map(student => student.id));
          after = batch.at(-1).id;
        }
        await connection.execute('UPDATE announcements SET notified_at=NOW() WHERE id=?', [id]);
      }
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally { connection.release(); }
    for (const recipient of recipients) bus.emit(recipient, notification);
  }
}

module.exports = new Announcements();
