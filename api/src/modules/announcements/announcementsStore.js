const crypto = require('node:crypto');
const students = require('../students/studentStore');
const access = require('../access/accessStore');
const audit = require('../../shared/auditLog.service');
const bus = require('../../shared/notificationBus');
const log = require('../../shared/logger');

const ALLOWED_REACTIONS = ['👍', '🎉', '❤️', '🔥', '👏'];
const parse = value => typeof value === 'string' ? JSON.parse(value) : value;
const clean = value => typeof value === 'string' ? value.trim() : '';
function invalid(message, statusCode = 400) { throw Object.assign(new Error(message), { statusCode }); }
const normalized = items => Array.isArray(items) ? [...new Set(items.map(item => clean(item).toLowerCase()).filter(Boolean))].slice(0, 100) : [];
const existsAt = (item, now) => !item.archived && Date.parse(item.publishAt) <= now && (!item.expiresAt || Date.parse(item.expiresAt) > now);
function rollInRanges(rollNumber, ranges) {
  if (!Array.isArray(ranges) || !ranges.length) return false;
  const roll = clean(rollNumber).toUpperCase();
  if (!roll) return false;
  const numRoll = /^\d+$/.test(roll) ? BigInt(roll) : null;
  return ranges.some(range => {
    const from = clean(range?.from).toUpperCase();
    const to = clean(range?.to).toUpperCase();
    if (!from && !to) return false;
    if (numRoll !== null && (!from || /^\d+$/.test(from)) && (!to || /^\d+$/.test(to))) {
      const min = from ? BigInt(from) : numRoll;
      const max = to ? BigInt(to) : numRoll;
      return numRoll >= min && numRoll <= max;
    }
    if (from && roll < from) return false;
    if (to && roll > to) return false;
    return true;
  });
}

function normalizeRollRanges(input) {
  if (!Array.isArray(input)) return [];
  return input
    .map(item => ({ from: clean(item?.from).toUpperCase(), to: clean(item?.to).toUpperCase() }))
    .filter(item => item.from || item.to)
    .slice(0, 20);
}

function audienceMatches(audience, student) {
  const dept = clean(student.academic?.department).toLowerCase();
  const course = clean(student.academic?.degreeProgram).toLowerCase();
  const batch = clean(student.academic?.batchYear).toLowerCase();
  const courses = Array.isArray(audience.courses) ? audience.courses : [];
  const rollRanges = Array.isArray(audience.rollRanges) ? audience.rollRanges : [];
  return audience.everyone
    || audience.roles.includes(student.roleId)
    || audience.departments.includes(dept)
    || audience.batches.includes(batch)
    || (courses.length > 0 && (courses.includes(course) || courses.includes(dept)))
    || rollInRanges(student.academic?.rollNumber, rollRanges);
}
function iso(value, field, fallback = null) {
  if (!value) return fallback;
  const date = new Date(value);
  if (!Number.isFinite(+date)) invalid(`Choose a valid ${field}.`);
  return date.toISOString();
}

class Announcements {
  ALLOWED_REACTIONS = ALLOWED_REACTIONS;
  records = new Map();
  reads = new Map();
  reactions = new Map(); // announcementId -> Map(studentId -> Set(emoji))
  comments = new Map();  // announcementId -> Array(comment)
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
    await this.pool.query(`CREATE TABLE IF NOT EXISTS announcement_reactions (
      announcement_id CHAR(36) NOT NULL, student_id CHAR(36) NOT NULL, emoji VARCHAR(16) NOT NULL,
      created_at DATETIME NOT NULL,
      PRIMARY KEY (announcement_id, student_id, emoji),
      FOREIGN KEY (announcement_id) REFERENCES announcements(id) ON DELETE CASCADE,
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
    )`);
    await this.pool.query(`CREATE TABLE IF NOT EXISTS announcement_comments (
      id CHAR(36) PRIMARY KEY, announcement_id CHAR(36) NOT NULL, student_id CHAR(36) NOT NULL,
      author_name VARCHAR(120) NOT NULL, body TEXT NOT NULL, created_at DATETIME(3) NOT NULL,
      INDEX idx_announcement_comments_ann (announcement_id, created_at),
      FOREIGN KEY (announcement_id) REFERENCES announcements(id) ON DELETE CASCADE,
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

  async _ensureVisible(student, id) {
    const item = await this.get(id);
    if (!item || !existsAt(item, Date.now()) || !audienceMatches(item.audience, student)) {
      invalid('Announcement not found.', 404);
    }
    return item;
  }

  async _reactionSummary(announcementIds, studentId) {
    const countsByAnn = new Map();
    const mineByAnn = new Map();
    if (!announcementIds.length) return { countsByAnn, mineByAnn };
    if (this.pool) {
      const placeholders = announcementIds.map(() => '?').join(',');
      const [rows] = await this.pool.execute(
        `SELECT announcement_id, emoji, COUNT(*) AS cnt,
         SUM(CASE WHEN student_id=? THEN 1 ELSE 0 END) AS mine
         FROM announcement_reactions
         WHERE announcement_id IN (${placeholders})
         GROUP BY announcement_id, emoji`,
        [studentId, ...announcementIds]
      );
      for (const row of rows) {
        if (!countsByAnn.has(row.announcement_id)) countsByAnn.set(row.announcement_id, {});
        if (!mineByAnn.has(row.announcement_id)) mineByAnn.set(row.announcement_id, []);
        countsByAnn.get(row.announcement_id)[row.emoji] = Number(row.cnt);
        if (Number(row.mine) > 0) mineByAnn.get(row.announcement_id).push(row.emoji);
      }
      return { countsByAnn, mineByAnn };
    }
    for (const annId of announcementIds) {
      const map = this.reactions.get(annId);
      const counts = {};
      const mine = [];
      if (map) {
        for (const [sid, set] of map.entries()) {
          for (const emoji of set) {
            counts[emoji] = (counts[emoji] || 0) + 1;
            if (sid === studentId) mine.push(emoji);
          }
        }
      }
      countsByAnn.set(annId, counts);
      mineByAnn.set(annId, mine);
    }
    return { countsByAnn, mineByAnn };
  }

  async _commentCounts(announcementIds) {
    const map = new Map();
    if (!announcementIds.length) return map;
    if (this.pool) {
      const placeholders = announcementIds.map(() => '?').join(',');
      const [rows] = await this.pool.execute(
        `SELECT announcement_id, COUNT(*) AS cnt FROM announcement_comments
         WHERE announcement_id IN (${placeholders}) GROUP BY announcement_id`,
        announcementIds
      );
      for (const row of rows) map.set(row.announcement_id, Number(row.cnt));
      return map;
    }
    for (const annId of announcementIds) {
      map.set(annId, (this.comments.get(annId) || []).length);
    }
    return map;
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
    const audience = {
      everyone: groups.everyone === true,
      roles: normalized(groups.roles),
      departments: normalized(groups.departments),
      batches: normalized(groups.batches),
      courses: normalized(groups.courses),
      rollRanges: normalizeRollRanges(groups.rollRanges)
    };
    if (!audience.everyone && ![...audience.roles, ...audience.departments, ...audience.batches, ...audience.courses, ...audience.rollRanges].length) {
      invalid('Choose at least one audience.');
    }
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
    const visible = entries.filter(item => audienceMatches(item.audience, student))
      .map(({ audience, archived, ...item }) => item)
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.publishAt.localeCompare(a.publishAt));
    const ids = visible.map(item => item.id);
    const [{ countsByAnn, mineByAnn }, commentCounts] = await Promise.all([
      this._reactionSummary(ids, student.id),
      this._commentCounts(ids)
    ]);
    const items = visible.map(item => ({
      ...item,
      reactionCounts: countsByAnn.get(item.id) || {},
      myReactions: mineByAnn.get(item.id) || [],
      commentCount: commentCounts.get(item.id) || 0,
      allowedReactions: ALLOWED_REACTIONS
    }));
    return { items, unreadCount: items.filter(item => !item.read).length, allowedReactions: ALLOWED_REACTIONS };
  }

  async markRead(student, id) {
    await this._ensureVisible(student, id);
    if (this.pool) await this.pool.execute('INSERT IGNORE INTO announcement_reads (announcement_id,student_id,read_at) VALUES (?,?,NOW())', [id, student.id]);
    else {
      if (!this.reads.has(student.id)) this.reads.set(student.id, new Set());
      this.reads.get(student.id).add(id);
    }
  }

  async toggleReaction(student, id, emoji) {
    await this._ensureVisible(student, id);
    const chosen = clean(emoji);
    if (!ALLOWED_REACTIONS.includes(chosen)) invalid('Choose one of the allowed reactions.');
    if (this.pool) {
      const [existing] = await this.pool.execute(
        'SELECT 1 FROM announcement_reactions WHERE announcement_id=? AND student_id=? AND emoji=?',
        [id, student.id, chosen]
      );
      if (existing.length) {
        await this.pool.execute(
          'DELETE FROM announcement_reactions WHERE announcement_id=? AND student_id=? AND emoji=?',
          [id, student.id, chosen]
        );
      } else {
        await this.pool.execute(
          'INSERT INTO announcement_reactions (announcement_id,student_id,emoji,created_at) VALUES (?,?,?,NOW())',
          [id, student.id, chosen]
        );
      }
    } else {
      if (!this.reactions.has(id)) this.reactions.set(id, new Map());
      const byStudent = this.reactions.get(id);
      if (!byStudent.has(student.id)) byStudent.set(student.id, new Set());
      const set = byStudent.get(student.id);
      if (set.has(chosen)) set.delete(chosen);
      else set.add(chosen);
    }
    const { countsByAnn, mineByAnn } = await this._reactionSummary([id], student.id);
    return {
      reactionCounts: countsByAnn.get(id) || {},
      myReactions: mineByAnn.get(id) || []
    };
  }

  async listComments(student, id) {
    await this._ensureVisible(student, id);
    if (this.pool) {
      const [rows] = await this.pool.execute(
        `SELECT id, announcement_id AS announcementId, student_id AS studentId,
         author_name AS authorName, body, created_at AS createdAt
         FROM announcement_comments
         WHERE announcement_id=?
         ORDER BY created_at ASC LIMIT 200`,
        [id]
      );
      return rows.map(row => ({
        id: row.id,
        announcementId: row.announcementId,
        authorName: row.authorName,
        body: row.body,
        createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : row.createdAt,
        canDelete: row.studentId === student.id || student.isAdmin === true
      }));
    }
    return (this.comments.get(id) || []).map(c => ({
      id: c.id,
      announcementId: c.announcementId,
      authorName: c.authorName,
      body: c.body,
      createdAt: c.createdAt,
      canDelete: c.studentId === student.id || student.isAdmin === true
    }));
  }

  async addComment(student, id, bodyInput) {
    await this._ensureVisible(student, id);
    const body = clean(bodyInput);
    if (!body || body.length > 500) invalid('Comment must be between 1 and 500 characters.');
    const authorName = clean(student.personal?.fullName) || 'Student';
    const comment = {
      id: crypto.randomUUID(),
      announcementId: id,
      studentId: student.id,
      authorName: authorName.slice(0, 120),
      body,
      createdAt: new Date().toISOString()
    };
    if (this.pool) {
      await this.pool.execute(
        'INSERT INTO announcement_comments (id,announcement_id,student_id,author_name,body,created_at) VALUES (?,?,?,?,?,?)',
        [comment.id, comment.announcementId, comment.studentId, comment.authorName, comment.body, new Date(comment.createdAt)]
      );
    } else {
      if (!this.comments.has(id)) this.comments.set(id, []);
      this.comments.get(id).push(comment);
    }
    return {
      id: comment.id,
      announcementId: comment.announcementId,
      authorName: comment.authorName,
      body: comment.body,
      createdAt: comment.createdAt,
      canDelete: true
    };
  }

  async deleteComment(student, announcementId, commentId) {
    await this._ensureVisible(student, announcementId);
    if (this.pool) {
      const [rows] = await this.pool.execute(
        'SELECT student_id FROM announcement_comments WHERE id=? AND announcement_id=?',
        [commentId, announcementId]
      );
      if (!rows.length) invalid('Comment not found.', 404);
      if (rows[0].student_id !== student.id && student.isAdmin !== true) {
        invalid('You can only delete your own comments.', 403);
      }
      await this.pool.execute('DELETE FROM announcement_comments WHERE id=? AND announcement_id=?', [commentId, announcementId]);
      return;
    }
    const list = this.comments.get(announcementId) || [];
    const index = list.findIndex(c => c.id === commentId);
    if (index === -1) invalid('Comment not found.', 404);
    if (list[index].studentId !== student.id && student.isAdmin !== true) {
      invalid('You can only delete your own comments.', 403);
    }
    list.splice(index, 1);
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
    const buildNotification = record => ({
      title: record?.title ? clean(record.title).slice(0, 120) : 'Campus update',
      message: record?.body ? clean(record.body).slice(0, 160) : 'A new update is available in Announcements.',
      type: 'announcement'
    });
    if (!this.pool) {
      const record = this.records.get(id);
      if (!record || !existsAt(record, Date.now()) || this.delivered.has(id)) return;
      this.delivered.add(id);
      const notification = buildNotification(record);
      const recipients = [...students.students.values()].filter(student => !student.blocked && audienceMatches(record.audience, student));
      for (let index = 0; index < recipients.length; index += 250) {
        const batch = recipients.slice(index, index + 250);
        await Promise.all(batch.map(student => students.createNotification(student.id, notification)));
        for (const student of batch) bus.emit(student.id, notification);
      }
      return;
    }

    const connection = await this.pool.getConnection();
    const recipients = [];
    let notification = buildNotification(null);
    try {
      await connection.beginTransaction();
      const [[row]] = await connection.execute(`SELECT data FROM announcements WHERE id=? AND notified_at IS NULL AND archived=FALSE
        AND publish_at<=NOW(3) AND (expires_at IS NULL OR expires_at>NOW(3)) FOR UPDATE`, [id]);
      if (row) {
        const data = parse(row.data);
        const { audience } = data;
        notification = buildNotification(data);
        const filters = [];
        const params = [];
        for (const [column, values] of [
          ['role_id', audience.roles],
          ["LOWER(TRIM(JSON_UNQUOTE(JSON_EXTRACT(academic,'$.department'))))", audience.departments],
          ["LOWER(TRIM(JSON_UNQUOTE(JSON_EXTRACT(academic,'$.batchYear'))))", audience.batches],
          ["LOWER(TRIM(JSON_UNQUOTE(JSON_EXTRACT(academic,'$.degreeProgram'))))", audience.courses || []]
        ]) {
          if (!values.length) continue;
          filters.push(`${column} IN (${values.map(() => '?').join(',')})`);
          params.push(...values);
        }
        for (const range of (audience.rollRanges || [])) {
          const clauses = [];
          if (range.from && range.to && /^\d+$/.test(range.from) && /^\d+$/.test(range.to)) {
            clauses.push("CAST(JSON_UNQUOTE(JSON_EXTRACT(academic,'$.rollNumber')) AS UNSIGNED) BETWEEN ? AND ?");
            params.push(range.from, range.to);
          } else {
            if (range.from) {
              clauses.push("UPPER(TRIM(JSON_UNQUOTE(JSON_EXTRACT(academic,'$.rollNumber')))) >= ?");
              params.push(range.from.toUpperCase());
            }
            if (range.to) {
              clauses.push("UPPER(TRIM(JSON_UNQUOTE(JSON_EXTRACT(academic,'$.rollNumber')))) <= ?");
              params.push(range.to.toUpperCase());
            }
          }
          if (clauses.length) filters.push(`(${clauses.join(' AND ')})`);
        }
        const condition = audience.everyone ? '1=1' : filters.length ? filters.join(' OR ') : '0=1';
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
