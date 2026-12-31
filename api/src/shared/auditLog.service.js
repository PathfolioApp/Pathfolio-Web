const config = require('../config');
const db = require('./db');

const clean = value => String(value || '').trim();

/**
 * Lightweight audit trail for important administrative and workflow events.
 * Each entry records who did it, what happened, which entity was touched,
 * and when. Kept intentionally simple: one table, append-only reads.
 */
class AuditLogService {
  constructor() { this.entries = []; this.nextId = 1; this.pool = null; }

  async initialize() {
    if (!config.databaseConfigured) { require('./logger').db.warn('Audit log: database not configured, keeping entries in memory.'); return; }
    this.pool = db.createPool({ connectionLimit: 5 });
    const connection = await this.pool.getConnection();
    try {
      await connection.query(`CREATE TABLE IF NOT EXISTS audit_logs (id BIGINT AUTO_INCREMENT PRIMARY KEY, actor_id VARCHAR(64) NULL, actor_name VARCHAR(180) NULL, action VARCHAR(64) NOT NULL, entity_type VARCHAR(48) NOT NULL, entity_id VARCHAR(64) NULL, entity_label VARCHAR(220) NULL, detail VARCHAR(500) NULL, created_at DATETIME NOT NULL, INDEX idx_audit_created (created_at), INDEX idx_audit_action (action))`);
      try { await connection.query('ALTER TABLE audit_logs ADD COLUMN context JSON NULL'); }
      catch (error) { if (error.code !== 'ER_DUP_FIELDNAME') throw error; }
    } finally { connection.release(); }
  }

  async record({ actorId = null, actorName = '', action, entityType, entityId = null, entityLabel = '', detail = '', context = null }) {
    const cleanAction = clean(action);
    const cleanEntityType = clean(entityType);
    if (!cleanAction || !cleanEntityType) return;
    const actor = actorId && !actorName
      ? await require('../modules/students/studentStore').getStudentById(actorId).catch(() => null) : null;
    let serializedContext = null;
    if (context != null) {
      try { serializedContext = JSON.stringify(context); } catch { serializedContext = null; }
    }
    const entry = {
      actorId: actorId || null,
      actorName: clean(actorName || actor?.personal?.fullName).slice(0, 180) || (actorId ? 'User' : 'System'),
      action: cleanAction,
      entityType: cleanEntityType,
      entityId: entityId ? String(entityId) : null,
      entityLabel: clean(entityLabel).slice(0, 200),
      detail: clean(detail).slice(0, 480),
      context: serializedContext ? context : null,
      createdAt: new Date().toISOString()
    };
    if (this.pool) {
      await this.pool.execute(
        'INSERT INTO audit_logs (actor_id,actor_name,action,entity_type,entity_id,entity_label,detail,context,created_at) VALUES (?,?,?,?,?,?,?,?,?)',
        [entry.actorId, entry.actorName, entry.action, entry.entityType, entry.entityId, entry.entityLabel, entry.detail, serializedContext, new Date(entry.createdAt)]
      );
    } else {
      const recorded = { ...entry, id: this.nextId++ };
      this.entries.push(recorded);
      if (this.entries.length > 500) this.entries.shift();
    }
  }

  async list({ action = '', actions = '', entity = '', search = '', before = '', actorId = '', entityId = '', from = '', until = '', limit = 60 } = {}) {
    const safeStr = v => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');
    const safeAction = clean(safeStr(action));
    const safeEntity = clean(safeStr(entity));
    const safeBefore = safeStr(before);
    const safeActorId = clean(safeStr(actorId));
    const safeEntityId = clean(safeStr(entityId));
    const safeFrom = safeStr(from);
    const safeUntil = safeStr(until);
    const safeLimit = Math.min(Math.max(Math.trunc(Number(limit)) || 60, 1), 200);
    const cursor = /^\d{1,19}$/.test(safeBefore) ? safeBefore : '';
    const start = /^\d{4}-\d{2}-\d{2}$/.test(safeFrom) && Number.isFinite(Date.parse(safeFrom)) ? new Date(safeFrom) : null;
    const end = /^\d{4}-\d{2}-\d{2}$/.test(safeUntil) && Number.isFinite(Date.parse(safeUntil)) ? new Date(Date.parse(safeUntil) + 86400000) : null;
    const actionSet = clean(safeStr(actions)).split(',').filter(value => /^[\w.-]{1,64}$/.test(value)).slice(0, 200);
    const term = clean(safeStr(search)).slice(0, 120).toLowerCase();
    let rows;
    if (this.pool) {
      const clauses = []; const params = [];
      if (safeAction) { clauses.push('action=?'); params.push(safeAction); }
      if (actionSet.length) { clauses.push(`action IN (${actionSet.map(() => '?').join(',')})`); params.push(...actionSet); }
      if (safeEntity) { clauses.push('entity_type=?'); params.push(safeEntity); }
      for (const [clause, value] of [['id<?', cursor], ['actor_id=?', safeActorId], ['entity_id=?', safeEntityId], ['created_at>=?', start], ['created_at<?', end]]) {
        if (value) { clauses.push(clause); params.push(value); }
      }
      if (term) {
        clauses.push("LOCATE(?, LOWER(CONCAT_WS(' ', actor_name, actor_id, action, entity_type, entity_id, entity_label, detail, CAST(context AS CHAR)))) > 0");
        params.push(term);
      }
      const where = clauses.length ? ` WHERE ${clauses.join(' AND ')}` : '';
      // The limit is clamped to an integer range before being inlined:
      // mysql2 prepared statements reject bound parameters in LIMIT clauses.
      const [result] = await this.pool.execute(`SELECT * FROM audit_logs${where} ORDER BY id DESC LIMIT ${safeLimit}`, params);
      rows = result;
    } else {
      rows = [...this.entries].reverse();
    }
    const parseContext = raw => {
      if (typeof raw !== 'string') return raw || null;
      try { return JSON.parse(raw); } catch { return null; }
    };
    return rows
      .map(row => ({
        id: row.id,
        actorId: row.actor_id || row.actorId || null,
        actorName: row.actor_name || row.actorName || 'System',
        action: row.action,
        entityType: row.entity_type || row.entityType,
        entityId: row.entity_id || row.entityId || null,
        entityLabel: row.entity_label || row.entityLabel || '',
        detail: row.detail || '',
        context: parseContext(row.context),
        createdAt: new Date(row.created_at || row.createdAt).toISOString()
      }))
      .filter(entry => this.pool || ((!safeAction || entry.action === safeAction) && (!actionSet.length || actionSet.includes(entry.action)) && (!safeEntity || entry.entityType === safeEntity)
        && (!cursor || BigInt(entry.id) < BigInt(cursor)) && (!safeActorId || entry.actorId === safeActorId)
        && (!safeEntityId || entry.entityId === safeEntityId) && (!start || new Date(entry.createdAt) >= start)
        && (!end || new Date(entry.createdAt) < end) && (!term || [entry.actorName, entry.actorId, entry.action,
          entry.entityType, entry.entityId, entry.entityLabel, entry.detail, entry.context ? JSON.stringify(entry.context) : ''].join(' ').toLowerCase().includes(term))))
      .slice(0, safeLimit);
  }

  async actions() {
    const rows = this.pool
      ? (await this.pool.execute('SELECT DISTINCT action FROM audit_logs'))[0]
      : [...new Set(this.entries.map(entry => entry.action))].map(action => ({ action }));
    return rows.map(row => row.action || row.ACTION).filter(Boolean).sort();
  }
}

module.exports = new AuditLogService();
