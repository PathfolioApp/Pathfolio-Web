const crypto = require('node:crypto');
const students = require('../students/studentStore');
const audit = require('../../shared/auditLog.service');
const { scopeIds, limit } = require('./apiKeyRegistry');

const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const invalid = (message, statusCode = 400) => { throw Object.assign(new Error(message), { statusCode }); };
const parse = value => typeof value === 'string' ? JSON.parse(value) : value;
const publicKey = ({ id, name, scopes, expiresAt, createdAt, lastUsedAt, revokedAt }) =>
  ({ id, name, prefix: 'pfk_', scopes, expiresAt, createdAt, lastUsedAt, revokedAt });
const select = 'id,owner_id ownerId,name,scopes,expires_at expiresAt,created_at createdAt,last_used_at lastUsedAt,revoked_at revokedAt';
const normalize = row => row && { ...row, scopes: parse(row.scopes) };

class PersonalKeys {
  keys = new Map();
  get pool() { return students.pool; }

  async initialize() {
    if (!this.pool) return;
    await this.pool.query(`CREATE TABLE IF NOT EXISTS personal_api_keys (
      id CHAR(36) PRIMARY KEY, owner_id CHAR(36) NOT NULL, key_hash CHAR(64) NOT NULL UNIQUE,
      name VARCHAR(100) NOT NULL, scopes JSON NOT NULL, expires_at DATETIME NOT NULL, created_at DATETIME NOT NULL,
      last_used_at DATETIME NULL, revoked_at DATETIME NULL, rate_window BIGINT NOT NULL DEFAULT 0,
      rate_count INT NOT NULL DEFAULT 0, INDEX idx_key_owner (owner_id,created_at),
      FOREIGN KEY (owner_id) REFERENCES students(id) ON DELETE CASCADE
    )`);
  }

  async list(owner, search) {
    const query = typeof search === 'string' ? search.trim().toLowerCase().slice(0, 100) : '';
    let keys;
    if (this.pool) {
      const [rows] = await this.pool.execute(`SELECT ${select} FROM personal_api_keys
        WHERE owner_id=? AND INSTR(LOWER(name),?)>0 ORDER BY created_at DESC`, [owner, query]);
      keys = rows.map(normalize);
    } else {
      keys = [...this.keys.values()].reverse().filter(key => key.ownerId === owner && key.name.toLowerCase().includes(query));
    }
    return { keys: keys.map(publicKey), total: keys.length };
  }

  async create(actor, input) {
    const data = input && typeof input === 'object' ? input : {};
    const name = String(data.name || '').trim();
    if (!name || name.length > 100) invalid('Enter a key name of up to 100 characters.');
    if (!Array.isArray(data.scopes) || !data.scopes.length || !data.scopes.every(scope => scopeIds.includes(scope))) invalid('Select at least one supported scope.');
    if (!data.scopes.every(scope => actor.permissions.includes(scope))) invalid('A key can use only your current permissions.', 403);
    const expiresAt = new Date(data.expiresAt);
    const now = new Date();
    if (!Number.isFinite(+expiresAt) || +expiresAt <= +now || +expiresAt > +now + 365 * 86400000) {
      invalid('Choose an expiry within the next 365 days.');
    }
    const token = `pfk_${crypto.randomBytes(32).toString('base64url')}`;
    const record = {
      id: crypto.randomUUID(), ownerId: actor.id, name, scopes: [...new Set(data.scopes)],
      expiresAt, createdAt: now, lastUsedAt: null, revokedAt: null
    };
    const digest = hash(token);
    if (this.pool) await this.pool.execute('INSERT INTO personal_api_keys (id,owner_id,key_hash,name,scopes,expires_at,created_at) VALUES (?,?,?,?,?,?,?)',
      [record.id, record.ownerId, digest, name, JSON.stringify(record.scopes), expiresAt, now]);
    else this.keys.set(digest, record);
    await audit.record({ actorId: actor.id, action: 'apikey.create', entityType: 'api_key', entityId: record.id, entityLabel: name, detail: record.scopes.join(', ') });
    return { key: publicKey(record), token };
  }

  async revoke(actor, id) {
    if (this.pool) {
      const [result] = await this.pool.execute('UPDATE personal_api_keys SET revoked_at=NOW() WHERE owner_id=? AND id=? AND revoked_at IS NULL', [actor.id, id]);
      if (!result.affectedRows) invalid('Active key not found.', 404);
    } else {
      const key = [...this.keys.values()].find(item => item.id === id && item.ownerId === actor.id && !item.revokedAt);
      if (!key) invalid('Active key not found.', 404);
      key.revokedAt = new Date();
    }
    await audit.record({ actorId: actor.id, action: 'apikey.revoke', entityType: 'api_key', entityId: id });
  }

  async lookup(token) {
    if (!/^pfk_[\w-]{43}$/.test(token)) return null;
    const digest = hash(token);
    if (this.pool) {
      const [rows] = await this.pool.execute(`SELECT ${select} FROM personal_api_keys
        WHERE key_hash=? AND revoked_at IS NULL AND expires_at>NOW()`, [digest]);
      return normalize(rows[0]) || null;
    }
    const record = this.keys.get(digest);
    return record && !record.revokedAt && +record.expiresAt > Date.now() ? record : null;
  }

  async consume(key) {
    const now = Date.now();
    const window = Math.floor(now / (limit.windowSeconds * 1000));
    const reset = limit.windowSeconds - Math.floor(now / 1000) % limit.windowSeconds;
    let count;
    if (this.pool) {
      const [result] = await this.pool.execute(`UPDATE personal_api_keys
        SET rate_count=IF(rate_window=?,rate_count+1,1),rate_window=?,last_used_at=NOW()
        WHERE id=? AND revoked_at IS NULL AND expires_at>NOW() AND (rate_window<>? OR rate_count<?)`,
      [window, window, key.id, window, limit.requests]);
      if (!result.affectedRows) {
        const [[state]] = await this.pool.execute('SELECT revoked_at AS revokedAt, expires_at<=NOW() AS expired FROM personal_api_keys WHERE id=?', [key.id]);
        if (!state || state.revokedAt) return { allowed: false, revoked: true, remaining: 0, reset };
        if (state.expired) return { allowed: false, expired: true, remaining: 0, reset };
        return { allowed: false, remaining: 0, reset };
      }
      const [[row]] = await this.pool.execute('SELECT rate_count AS count FROM personal_api_keys WHERE id=?', [key.id]);
      count = row?.count || limit.requests;
    } else {
      if (key.revokedAt) return { allowed: false, revoked: true, remaining: 0, reset };
      if (+key.expiresAt <= now) return { allowed: false, expired: true, remaining: 0, reset };
      if (key.rateWindow !== window) { key.rateWindow = window; key.rateCount = 0; }
      if (key.rateCount >= limit.requests) return { allowed: false, remaining: 0, reset };
      count = ++key.rateCount;
      key.lastUsedAt = new Date(now);
    }
    return { allowed: true, remaining: Math.max(0, limit.requests - count), reset };
  }
}

module.exports = new PersonalKeys();
