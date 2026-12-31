const crypto = require('node:crypto');
const students = require('../students/studentStore');
const config = require('../../config');
const email = require('../../shared/email.service');
const log = require('../../shared/logger');

const digest = token => crypto.createHash('sha256').update(token).digest('hex');
const invalid = () => Object.assign(new Error('This password reset link is invalid or has expired.'), { statusCode: 400 });

class PasswordResets {
  resets = new Map();
  get pool() { return students.pool; }

  async initialize() {
    if (!this.pool) return;
    await this.pool.query(`CREATE TABLE IF NOT EXISTS password_reset_tokens (
      student_id CHAR(36) PRIMARY KEY, token_hash CHAR(64) NOT NULL UNIQUE,
      expires_at DATETIME NOT NULL, created_at DATETIME NOT NULL,
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
    )`);
  }

  async request(address) {
    if (!email.isConfigured(config)) return;
    const user = await students.getStudentByEmail(address);
    if (!user || user.blocked) return;
    const token = crypto.randomBytes(32).toString('base64url');
    const hash = digest(token);
    const expires = new Date(Date.now() + config.passwordResetMinutes * 60_000);
    if (this.pool) await this.pool.execute(`INSERT INTO password_reset_tokens (student_id,token_hash,expires_at,created_at) VALUES (?,?,?,NOW())
      ON DUPLICATE KEY UPDATE token_hash=VALUES(token_hash),expires_at=VALUES(expires_at),created_at=NOW()`, [user.id, hash, expires]);
    else this.resets.set(user.id, { hash, expires });
    try { await email.sendPasswordResetEmail(config, { to: user.personal.email, token }); }
    catch (error) {
      log.mail.error('Password reset mail delivery failed.', error.code || 'mail_error');
      if (this.pool) await this.pool.execute('DELETE FROM password_reset_tokens WHERE student_id=? AND token_hash=?', [user.id, hash]);
      else if (this.resets.get(user.id)?.hash === hash) this.resets.delete(user.id);
    }
  }

  async reset(token, passwordHash) {
    if (typeof token !== 'string' || !/^[\w-]{43}$/.test(token)) throw invalid();
    const hash = digest(token);
    if (!this.pool) {
      const match = [...this.resets].find(([, value]) => value.hash === hash && +value.expires > Date.now());
      if (!match || !await this.update(match[0], passwordHash, { resetHash: hash })) throw invalid();
      return;
    }
    const [[record]] = await this.pool.execute('SELECT student_id AS id FROM password_reset_tokens WHERE token_hash=? AND expires_at>NOW()', [hash]);
    if (!record || !await this.update(record.id, passwordHash, { resetHash: hash })) throw invalid();
  }

  async update(id, passwordHash, { expectedHash, resetHash, keepToken } = {}) {
    if (!this.pool) {
      const student = students.students.get(id);
      const pending = this.resets.get(id);
      if (!student || student.blocked || (resetHash ? pending?.hash !== resetHash || +pending.expires <= Date.now() : student.passwordHash !== expectedHash)) return false;
      student.passwordHash = passwordHash;
      student.mustChangePassword = false;
      this.resets.delete(id);
      const keep = keepToken && students.sessionHash(keepToken);
      for (const [hash, value] of students.sessions) if (value.studentId === id && hash !== keep) students.deleteVolatileSession(hash);
      return true;
    }
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const [[user]] = await connection.execute('SELECT password_hash,blocked FROM students WHERE id=? FOR UPDATE', [id]);
      const [[token]] = resetHash ? await connection.execute('SELECT token_hash FROM password_reset_tokens WHERE student_id=? AND expires_at>NOW() FOR UPDATE', [id]) : [[]];
      if (!user || user.blocked || (resetHash ? token?.token_hash !== resetHash : user.password_hash !== expectedHash)) {
        await connection.rollback();
        return false;
      }
      await connection.execute('UPDATE students SET password_hash=?,must_change_password=FALSE,updated_at=NOW() WHERE id=?', [passwordHash,id]);
      await connection.execute('DELETE FROM password_reset_tokens WHERE student_id=?', [id]);
      await connection.execute(`DELETE FROM sessions WHERE student_id=?${keepToken ? ' AND token_hash<>?' : ''}`,
        keepToken ? [id, students.sessionHash(keepToken)] : [id]);
      await connection.commit();
      return true;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally { connection.release(); }
  }
}

module.exports = new PasswordResets();
