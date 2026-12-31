const crypto = require('node:crypto');
const students = require('../students/studentStore');
const config = require('../../config');
const email = require('../../shared/email.service');
const log = require('../../shared/logger');

const digest = token => crypto.createHash('sha256').update(String(token)).digest('hex');
const invalid = () => Object.assign(new Error('This sign-in link is invalid or has expired. Request a new one.'), { statusCode: 400 });
const TTL_MINUTES = 5;

class EmailLoginLinks {
  links = new Map();
  get pool() { return students.pool; }

  async initialize() {
    if (!this.pool) return;
    await this.pool.query(`CREATE TABLE IF NOT EXISTS email_login_tokens (
      token_hash CHAR(64) PRIMARY KEY,
      email VARCHAR(254) NOT NULL,
      expires_at DATETIME NOT NULL,
      created_at DATETIME NOT NULL,
      INDEX idx_login_link_email (email)
    )`);
  }

  async request(address) {
    if (!email.isConfigured(config)) {
      throw Object.assign(new Error('Email delivery is not configured on the server.'), { statusCode: 503 });
    }
    const normalized = String(address || '').trim().toLowerCase();
    if (normalized === 'admin@kiit.ac.in' || (config.bootstrapAdminEmail && normalized === config.bootstrapAdminEmail)) {
      throw Object.assign(new Error('This email address is reserved and cannot be used.'), { statusCode: 403 });
    }
    const existing = await students.getStudentByEmail(normalized);
    if (existing?.blocked) {
      throw Object.assign(new Error('This account has been blocked by the institution.'), { statusCode: 403 });
    }
    if (!existing && !/^([a-z0-9]+)@kiit\.ac\.in$/i.test(normalized)) {
      throw Object.assign(new Error('Use your KIIT institutional email (@kiit.ac.in) to sign in.'), { statusCode: 403 });
    }

    const token = crypto.randomBytes(32).toString('base64url');
    const hash = digest(token);
    const expires = new Date(Date.now() + TTL_MINUTES * 60_000);
    if (this.pool) {
      const connection = await this.pool.getConnection();
      try {
        await connection.beginTransaction();
        await connection.execute('DELETE FROM email_login_tokens WHERE email=? OR expires_at<=NOW()', [normalized]);
        await connection.execute(
          'INSERT INTO email_login_tokens (token_hash, email, expires_at, created_at) VALUES (?, ?, ?, NOW())',
          [hash, normalized, expires]
        );
        await connection.commit();
      } catch (error) {
        await connection.rollback().catch(() => {});
        throw error;
      } finally {
        connection.release();
      }
    } else {
      for (const [k, v] of this.links) {
        if (v.email === normalized || +v.expires <= Date.now()) this.links.delete(k);
      }
      this.links.set(hash, { email: normalized, expires });
    }

    const candidates = (config.clientOrigins || [])
      .map(v => String(v || '').trim().replace(/\/$/, ''))
      .filter(v => v && !/sg1\.potenfyr\.in/i.test(v));
    const base = candidates.find(v => /pathfolio\.potenfyr\.in/i.test(v)) || candidates[0] || 'https://pathfolio.potenfyr.in';
    const link = `${base}/signin?magicToken=${encodeURIComponent(token)}`;
    try {
      await email.sendEmailSignInLinkEmail(config, { to: normalized, link });
    } catch (error) {
      log.mail.error('Email sign-in link delivery failed:', error.message || error.code || 'mail_error');
      if (this.pool) await this.pool.execute('DELETE FROM email_login_tokens WHERE token_hash=?', [hash]);
      else this.links.delete(hash);
      throw Object.assign(new Error('Unable to send sign-in email right now. Please try again.'), { statusCode: 502 });
    }
    return normalized;
  }

  async consume(token) {
    if (typeof token !== 'string' || !/^[\w-]{43}$/.test(token.trim())) throw invalid();
    const hash = digest(token.trim());
    if (!this.pool) {
      const record = this.links.get(hash);
      this.links.delete(hash);
      if (!record || +record.expires <= Date.now()) throw invalid();
      return record.email;
    }
    const connection = await this.pool.getConnection();
    try {
      await connection.beginTransaction();
      const [[record]] = await connection.execute(
        'SELECT email FROM email_login_tokens WHERE token_hash=? AND expires_at>NOW() FOR UPDATE',
        [hash]
      );
      if (!record) {
        await connection.rollback();
        throw invalid();
      }
      await connection.execute('DELETE FROM email_login_tokens WHERE token_hash=?', [hash]);
      await connection.commit();
      return record.email;
    } catch (error) {
      if (error.statusCode !== 400) await connection.rollback().catch(() => {});
      throw error;
    } finally {
      connection.release();
    }
  }
}

module.exports = new EmailLoginLinks();
