const crypto = require('crypto'); const config = require('../../config'); const db = require('../../shared/db'); const bus = require('../../shared/notificationBus');
class StudentStore {
  constructor(){ this.students=new Map(); this.sessions=new Map(); this.notifications=new Map(); this.emailTokens=new Map(); this.nextNotificationId=1; this.pool=null; }
  async initialize(){ if(!config.databaseConfigured){ if(config.nodeEnv==='production') throw new Error('Database configuration is required in production.'); require('../../shared/logger').db.warn('Database is not configured. Development-only volatile storage is active (data will be lost on restart).'); return; } this.pool=db.createPool({connectionLimit:10}); const c=await this.pool.getConnection(); try { await c.query(`CREATE TABLE IF NOT EXISTS students (id CHAR(36) PRIMARY KEY, email VARCHAR(254) NOT NULL UNIQUE, roll_number VARCHAR(32) NOT NULL UNIQUE, password_hash VARCHAR(255), is_admin BOOLEAN NOT NULL DEFAULT FALSE, is_recruiter BOOLEAN NOT NULL DEFAULT FALSE, personal JSON NOT NULL, academic JSON NOT NULL, interests JSON NOT NULL, achievements JSON NOT NULL, internships JSON, projects JSON, social JSON, family_context JSON NOT NULL, profile_settings JSON NOT NULL, onboarding JSON NOT NULL, status VARCHAR(64), created_at DATETIME NOT NULL, updated_at DATETIME NOT NULL)`); try { await c.query('ALTER TABLE students ADD COLUMN roll_number VARCHAR(32) NULL AFTER email'); } catch (error) { if (error.code !== 'ER_DUP_FIELDNAME') throw error; } try { await c.query("UPDATE students SET roll_number = UPPER(JSON_UNQUOTE(JSON_EXTRACT(academic, '$.rollNumber'))) WHERE roll_number IS NULL OR roll_number = ''"); } catch (error) { /* academic column always exists; ignore */ } try { await c.query("UPDATE students SET roll_number = CONCAT('LEGACY-', id) WHERE roll_number IS NULL OR roll_number = ''"); } catch (error) { /* rows without any roll reference get a unique placeholder */ } try { await c.query('ALTER TABLE students MODIFY roll_number VARCHAR(32) NOT NULL'); } catch (error) { /* already NOT NULL on fresh installs */ } try { await c.query('ALTER TABLE students ADD UNIQUE KEY uq_students_roll_number (roll_number)'); } catch (error) { if (error.code !== 'ER_DUP_KEYNAME') throw error; } try { await c.query('ALTER TABLE students MODIFY id CHAR(36) NOT NULL'); } catch (error) { /* legacy ids may be longer; keep as-is */ } try { await c.query('ALTER TABLE students ADD COLUMN projects JSON NULL AFTER internships'); } catch (error) { if (error.code !== 'ER_DUP_FIELDNAME') throw error; } try { await c.query('ALTER TABLE students ADD COLUMN social JSON NULL AFTER projects'); } catch (error) { if (error.code !== 'ER_DUP_FIELDNAME') throw error; } for (const column of ['username']) { try { await c.query(`ALTER TABLE students DROP COLUMN ${column}`); } catch (error) { if (error.code !== 'ER_CANT_DROP_FIELD_OR_KEY') throw error; } } try { await c.query(`CREATE TABLE IF NOT EXISTS email_verifications (token_hash CHAR(64) PRIMARY KEY, email VARCHAR(254) NOT NULL, roll_number VARCHAR(32) NOT NULL, payload JSON NOT NULL, created_at DATETIME NOT NULL, expires_at DATETIME NOT NULL, consumed_at DATETIME NULL)`); } catch (error) { if (error.code !== 'ER_TABLE_EXISTS_ERROR') throw error; } for (const [name, definition] of Object.entries({role_id:'VARCHAR(36) NULL',role_portal:'VARCHAR(16) NULL',blocked:'BOOLEAN NOT NULL DEFAULT FALSE',last_seen_at:'DATETIME NULL',last_seen_ip:'VARCHAR(45) NULL',email_verified_at:'DATETIME NULL',profile_edit_mode:'VARCHAR(16) NULL',must_change_password:'BOOLEAN NOT NULL DEFAULT FALSE'})) { try { await c.query('ALTER TABLE students ADD COLUMN '+name+' '+definition); } catch(error) { if(error.code!=='ER_DUP_FIELDNAME') throw error; } } await c.query("UPDATE students SET role_id=CASE WHEN is_admin THEN 'admin' WHEN is_recruiter THEN 'recruiter' ELSE 'student' END,role_portal=CASE WHEN is_admin THEN 'admin' WHEN is_recruiter THEN 'recruiter' ELSE 'student' END WHERE role_id IS NULL"); for (const [key,column] of Object.entries({idx_students_role:'role_id',idx_students_last_seen:'last_seen_at'})) { try { await c.query('ALTER TABLE students ADD INDEX '+key+' ('+column+')'); } catch(error) { if(error.code!=='ER_DUP_KEYNAME') throw error; } } await c.query(`CREATE TABLE IF NOT EXISTS sessions (token_hash CHAR(64) PRIMARY KEY, student_id VARCHAR(64) NOT NULL, created_at DATETIME NOT NULL, expires_at DATETIME NOT NULL, FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE)`); for (const [name, definition] of Object.entries({session_id:'CHAR(36) NULL',user_agent:'VARCHAR(240) NULL'})) { try { await c.query('ALTER TABLE sessions ADD COLUMN '+name+' '+definition); } catch(error) { if(error.code!=='ER_DUP_FIELDNAME') throw error; } } await c.query('UPDATE sessions SET session_id=UUID() WHERE session_id IS NULL'); try { await c.query('ALTER TABLE sessions ADD UNIQUE KEY uq_sessions_public_id (session_id)'); } catch (error) { if (error.code !== 'ER_DUP_KEYNAME') throw error; } await c.query(`CREATE TABLE IF NOT EXISTS notifications (id BIGINT AUTO_INCREMENT PRIMARY KEY, student_id VARCHAR(64) NOT NULL, title VARCHAR(150) NOT NULL, message TEXT NOT NULL, type VARCHAR(32) NOT NULL DEFAULT 'system', is_read BOOLEAN NOT NULL DEFAULT FALSE, created_at DATETIME NOT NULL, FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE, INDEX idx_notifications_student_read (student_id,is_read))`); } finally { c.release(); } }
  row(row){ if(!row) return null; const parse=v=>typeof v==='string'?JSON.parse(v):v; return {id:row.id,rollNumber:row.roll_number,isAdmin:Boolean(row.is_admin),isRecruiter:Boolean(row.is_recruiter),roleId:row.role_id,rolePortal:row.role_portal,blocked:Boolean(row.blocked),lastSeenAt:row.last_seen_at?.toISOString(),lastSeenIp:row.last_seen_ip,emailVerifiedAt:row.email_verified_at?.toISOString(),profileEditMode:row.profile_edit_mode,mustChangePassword:Boolean(row.must_change_password),personal:parse(row.personal),academic:parse(row.academic),interests:parse(row.interests),achievements:parse(row.achievements),internships:Array.isArray(parse(row.internships))?parse(row.internships):[],projects:Array.isArray(parse(row.projects))?parse(row.projects):[],social:parse(row.social)||{linkedin:'',links:[]},familyContext:parse(row.family_context),profileSettings:parse(row.profile_settings),savedSearches:(parse(row.profile_settings)||{}).savedSearches||[],consentChoices:(parse(row.profile_settings)||{}).consentChoices||{},onboarding:parse(row.onboarding),passwordHash:row.password_hash,status:row.status,createdAt:new Date(row.created_at).toISOString(),updatedAt:new Date(row.updated_at).toISOString()}; }
  async isRollNumberTaken(rollNumber){const roll=String(rollNumber||'').trim();if(!roll)return false;if(this.pool){const [r]=await this.pool.execute('SELECT 1 FROM students WHERE roll_number=? LIMIT 1',[roll]);return r.length>0;}return [...this.students.values()].some(s=>s.academic?.rollNumber?.toLowerCase()===roll.toLowerCase());}
  async saveEmailVerification(email,rollNumber,payload,ttlMinutes){const token=crypto.randomBytes(32).toString('hex');const tokenHash=crypto.createHash('sha256').update(token).digest('hex');const now=new Date();const expiresAt=new Date(now.getTime()+ttlMinutes*60000);if(this.pool){await this.pool.execute('DELETE FROM email_verifications WHERE email=?',[email]);await this.pool.execute('INSERT INTO email_verifications (token_hash,email,roll_number,payload,created_at,expires_at,consumed_at) VALUES (?,?,?,?,?,?,NULL)',[tokenHash,email,rollNumber,JSON.stringify(payload||{}),now,expiresAt]);}else{this.emailTokens.set(tokenHash,{email,rollNumber,payload:payload||{},createdAt:now.toISOString(),expiresAt:expiresAt.toISOString(),consumedAt:null});}return token;}
  async consumeEmailVerification(token){if(!token)return null;const tokenHash=crypto.createHash('sha256').update(String(token)).digest('hex');const read=r=>{if(!r)return null;if(new Date(r.expiresAt || r.expires_at)<new Date())return{expired:true};if(r.consumedAt || r.consumed_at)return{used:true};return{email:r.email,rollNumber:r.rollNumber || r.roll_number,payload:typeof r.payload==='string'?JSON.parse(r.payload):r.payload||{}};};if(this.pool){const [rows]=await this.pool.execute('SELECT * FROM email_verifications WHERE token_hash=?',[tokenHash]);const result=read(rows[0]);if(result&&!result.expired&&!result.used){await this.pool.execute('UPDATE email_verifications SET consumed_at=NOW() WHERE token_hash=?',[tokenHash]);}return result;}const stored=this.emailTokens.get(tokenHash);const result=read(stored);if(result&&!result.expired&&!result.used){stored.consumedAt=new Date().toISOString();}return result;}
  async saveStudent(student){const id=student.id||crypto.randomUUID();const roll=String(student.academic?.rollNumber||student.rollNumber||'').trim().toUpperCase();const record={...student,id,rollNumber:roll,isAdmin:Boolean(student.isAdmin),isRecruiter:Boolean(student.isRecruiter),internships:Array.isArray(student.internships)?student.internships:[],projects:Array.isArray(student.projects)?student.projects:[],social:student.social&&typeof student.social==='object'?student.social:{linkedin:'',links:[]},updatedAt:new Date().toISOString()};if(record.academic){record.academic={...record.academic,rollNumber:roll};}const legacyRole=record.isAdmin?'admin':record.isRecruiter?'recruiter':'student';
    record.roleId ||= legacyRole;
    record.rolePortal ||= legacyRole;
    if(this.pool){const v=[id,record.personal.email.toLowerCase(),roll,record.passwordHash||null,record.isAdmin,record.isRecruiter,JSON.stringify(record.personal),JSON.stringify(record.academic||{}),JSON.stringify(record.interests||{}),JSON.stringify(record.achievements||[]),JSON.stringify(record.internships||[]),JSON.stringify(record.projects||[]),JSON.stringify(record.social||{linkedin:'',links:[]}),JSON.stringify(record.familyContext||{}),JSON.stringify({...(record.profileSettings||{}),savedSearches:record.savedSearches||(record.profileSettings||{}).savedSearches||[],consentChoices:record.consentChoices||(record.profileSettings||{}).consentChoices||{}}),JSON.stringify(record.onboarding||{}),record.status||null,new Date(record.createdAt||Date.now()),new Date(record.updatedAt),record.roleId,record.rolePortal,Boolean(record.blocked),record.emailVerifiedAt ? new Date(record.emailVerifiedAt) : null,Boolean(record.mustChangePassword)];await this.pool.execute(`INSERT INTO students (id,email,roll_number,password_hash,is_admin,is_recruiter,personal,academic,interests,achievements,internships,projects,social,family_context,profile_settings,onboarding,status,created_at,updated_at,role_id,role_portal,blocked,email_verified_at,must_change_password) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON DUPLICATE KEY UPDATE email=VALUES(email),roll_number=VALUES(roll_number),password_hash=VALUES(password_hash),personal=VALUES(personal),academic=VALUES(academic),interests=VALUES(interests),achievements=VALUES(achievements),internships=VALUES(internships),projects=VALUES(projects),social=VALUES(social),family_context=VALUES(family_context),profile_settings=VALUES(profile_settings),onboarding=VALUES(onboarding),status=VALUES(status),updated_at=VALUES(updated_at)`,v);return record;}const existing=this.students.get(id);
    if(existing) Object.assign(record,{roleId:existing.roleId,rolePortal:existing.rolePortal,isAdmin:existing.isAdmin,isRecruiter:existing.isRecruiter,blocked:existing.blocked,lastSeenAt:existing.lastSeenAt,lastSeenIp:existing.lastSeenIp,emailVerifiedAt:existing.emailVerifiedAt,profileEditMode:existing.profileEditMode,mustChangePassword:existing.mustChangePassword});
    this.students.set(id,record);return record;}
  async listStudents(){if(this.pool){const[r]=await db.withRetry(()=>this.pool.execute('SELECT * FROM students'),{label:'listStudents'});return r.map(row=>this.row(row));}return [...this.students.values()];}
  async saveStudentFields(student, fields, connection = this.pool) {
    const columns = {
      personal: 'personal', academic: 'academic', interests: 'interests', social: 'social',
      familyContext: 'family_context', achievements: 'achievements', internships: 'internships',
      projects: 'projects', profileSettings: 'profile_settings', onboarding: 'onboarding'
    };
    const allowed = fields.filter(field => Object.hasOwn(columns, field));
    const scalar = fields.filter(field => field === 'status' || field === 'passwordHash');
    const updatedAt = new Date().toISOString();
    if (connection) {
      const settings = { ...(student.profileSettings || {}), savedSearches: student.savedSearches, consentChoices: student.consentChoices };
      const values = allowed.map(field => JSON.stringify(field === 'profileSettings' ? settings : student[field]));
      const setters = allowed.map(field => columns[field] + '=?');
      for (const field of scalar) {
        setters.push((field === 'passwordHash' ? 'password_hash' : 'status') + '=?');
        values.push(student[field]);
      }
      await connection.execute(`UPDATE students SET ${setters.join(',')},updated_at=? WHERE id=?`, [...values, new Date(updatedAt), student.id]);
    } else {
      const stored = this.students.get(student.id);
      if (!stored) return;
      for (const field of [...allowed, ...scalar]) stored[field] = structuredClone(student[field]);
      if (allowed.includes('profileSettings')) {
        stored.savedSearches = structuredClone(student.savedSearches);
        stored.consentChoices = structuredClone(student.consentChoices);
      }
      stored.updatedAt = updatedAt;
    }
  }
  async touchLastSeen(id, ip) {
    if (this.pool) {
      await this.pool.execute('UPDATE students SET last_seen_at=NOW(),last_seen_ip=? WHERE id=? AND (last_seen_at IS NULL OR last_seen_at < NOW() - INTERVAL 5 MINUTE)', [ip || null,id]);
      return;
    }
    const user = this.students.get(id);
    if (user && (!user.lastSeenAt || Date.now() - Date.parse(user.lastSeenAt) > 300000)) {
      user.lastSeenAt = new Date().toISOString();
      user.lastSeenIp = ip;
    }
  }
  async setProfileEditMode(id, mode) {
    if (this.pool) await this.pool.execute('UPDATE students SET profile_edit_mode=? WHERE id=?', [mode,id]);
    else {
      const user = this.students.get(id);
      if (user) user.profileEditMode = mode;
    }
  }
  async setStudentRole(id, roleId, rolePortal) {
    const isAdmin = roleId === 'admin';
    const isRecruiter = roleId === 'recruiter';
    if (this.pool) {
      await this.pool.execute('UPDATE students SET role_id=?,role_portal=?,is_admin=?,is_recruiter=? WHERE id=?', [roleId,rolePortal,isAdmin,isRecruiter,id]);
    } else {
      const user = this.students.get(id);
      if (user) Object.assign(user, { roleId, rolePortal, isAdmin, isRecruiter });
    }
  }
  async setStudentBlocked(id, blocked) {
    if (this.pool) await this.pool.execute('UPDATE students SET blocked=? WHERE id=?', [blocked,id]);
    else {
      const user = this.students.get(id);
      if (user) user.blocked = blocked;
    }
  }
  async createSession(studentId, userAgent = '', expectedPasswordHash) {
    const token = crypto.randomBytes(32).toString('hex');
    const hash = this.sessionHash(token);
    const id = crypto.randomUUID();
    const agent = String(userAgent).slice(0, 240);
    if (this.pool) {
      const withPassword = expectedPasswordHash !== undefined;
      const [result] = await this.pool.execute(`INSERT INTO sessions (token_hash,student_id,created_at,expires_at,session_id,user_agent)
        SELECT ?,id,NOW(),DATE_ADD(NOW(),INTERVAL 7 DAY),?,? FROM students WHERE id=? AND blocked=FALSE${withPassword ? ' AND password_hash=?' : ''}`,
      [hash,id,agent,studentId,...(withPassword ? [expectedPasswordHash] : [])]);
      if (!result.affectedRows) return null;
    } else {
      const student = this.students.get(studentId);
      if (!student || student.blocked || (expectedPasswordHash !== undefined && student.passwordHash !== expectedPasswordHash)) return null;
      const createdAt = new Date();
      this.sessions.set(hash, { id, studentId, userAgent: agent, createdAt, expiresAt: new Date(+createdAt + 7 * 86400000) });
    }
    return token;
  }
  sessionHash(token) { return crypto.createHash('sha256').update(token).digest('hex'); }
  async getSession(token) {
    if (!token) return null;
    const hash = this.sessionHash(token);
    if (this.pool) {
      const [rows] = await db.withRetry(() => this.pool.execute('SELECT student_id studentId,session_id id FROM sessions WHERE token_hash=? AND expires_at>NOW()', [hash]), { label: 'getSession' });
      return rows[0] || null;
    }
    const session = this.sessions.get(hash);
    return session && +session.expiresAt > Date.now() ? session : null;
  }
  async listSessions(studentId, current) {
    const session = current && await this.getSession(current);
    const records = this.pool
      ? (await this.pool.execute('SELECT session_id id,user_agent userAgent,created_at createdAt,expires_at expiresAt FROM sessions WHERE student_id=? AND expires_at>NOW() ORDER BY created_at DESC', [studentId]))[0]
      : [...this.sessions.values()].filter(item => item.studentId === studentId && +item.expiresAt > Date.now()).reverse();
    return records.map(({ id, userAgent, createdAt, expiresAt }) => ({ id, userAgent, createdAt, expiresAt, current: id === session?.id }));
  }
  async revokeSession(studentId, id, current) {
    const session = await this.getSession(current);
    let removed = false;
    if (this.pool) {
      const [result] = await this.pool.execute('DELETE FROM sessions WHERE student_id=? AND session_id=?', [studentId,id]);
      removed = Boolean(result.affectedRows);
    } else {
      const entry = [...this.sessions].find(([, item]) => item.studentId === studentId && item.id === id);
      if (entry) removed = this.deleteVolatileSession(entry[0]);
    }
    return { removed, current: removed && session?.id === id };
  }
  async getStudentById(id){if(this.pool){const[r]=await db.withRetry(()=>this.pool.execute('SELECT * FROM students WHERE id=?',[id]),{label:'getStudentById'});return this.row(r[0]);}return this.students.get(id)||null;}
  async getStudentByRollNumber(rollNumber){if(!rollNumber)return null;const roll=String(rollNumber).trim().toUpperCase();if(this.pool){const[r]=await db.withRetry(()=>this.pool.execute('SELECT * FROM students WHERE roll_number=?',[roll]),{label:'getStudentByRollNumber'});return this.row(r[0]);}return [...this.students.values()].find(s=>s.academic?.rollNumber?.toUpperCase()===roll)||null;}
  async getStudentByEmail(email){if(!email)return null;const value=String(email).toLowerCase().trim();if(this.pool){const[r]=await db.withRetry(()=>this.pool.execute('SELECT * FROM students WHERE email=?',[value]),{label:'getStudentByEmail'});return this.row(r[0]);}return [...this.students.values()].find(s=>s.personal.email.toLowerCase()===value)||null;}
  deleteVolatileSession(hash) {
    require('../mobile/push.service').removeVolatileSession(hash);
    return this.sessions.delete(hash);
  }
  async deleteSession(token){if(this.pool)await this.pool.execute('DELETE FROM sessions WHERE token_hash=?',[this.sessionHash(token)]);else this.deleteVolatileSession(this.sessionHash(token));}
  async deleteSessionsForUser(studentId){if(this.pool)await this.pool.execute('DELETE FROM sessions WHERE student_id=?',[studentId]);else for(const [token,session] of [...this.sessions.entries()])if(session.studentId===studentId)this.deleteVolatileSession(token);}
  async saveConsentChoice(studentId, kind, choice){const student=await this.getStudentById(studentId);if(!student)return;student.consentChoices={...(student.consentChoices||{}),[kind]:choice,updatedAt:new Date().toISOString()};await this.saveStudentFields(student,['profileSettings']);}
  async deleteUser(studentId){if(this.pool){await this.pool.execute('DELETE FROM notifications WHERE student_id=?',[studentId]);await this.pool.execute('DELETE FROM sessions WHERE student_id=?',[studentId]);await this.pool.execute('DELETE FROM students WHERE id=?',[studentId]);}else{this.students.delete(studentId);for(const [token,session] of [...this.sessions.entries()])if(session.studentId===studentId)this.deleteVolatileSession(token);for(const [id,notification] of [...this.notifications.entries()])if(notification.studentId===studentId)this.notifications.delete(id);}}
  async getNotifications(studentId){if(this.pool){const[r]=await this.pool.execute('SELECT id,title,message,type,is_read isRead,created_at createdAt FROM notifications WHERE student_id=? ORDER BY created_at DESC LIMIT 30',[studentId]);return r.map(n=>({...n,isRead:Boolean(n.isRead),createdAt:new Date(n.createdAt).toISOString()}));}return [...this.notifications.values()].filter(n=>n.studentId===studentId).sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt)).slice(0,30).map(({studentId:ownerId,...notification})=>notification)}
  async markNotificationRead(studentId,id){if(this.pool)await this.pool.execute('UPDATE notifications SET is_read=TRUE WHERE id=? AND student_id=?',[id,studentId]);else {const notification=this.notifications.get(Number(id));if(notification?.studentId===studentId)notification.isRead=true;}return this.getNotifications(studentId)}
  async markAllNotificationsRead(studentId){if(this.pool)await this.pool.execute('UPDATE notifications SET is_read=TRUE WHERE student_id=?',[studentId]);else for(const notification of this.notifications.values())if(notification.studentId===studentId)notification.isRead=true;return this.getNotifications(studentId)}
  async clearNotifications(studentId){if(this.pool)await this.pool.execute('DELETE FROM notifications WHERE student_id=?',[studentId]);else for(const [id,notification] of [...this.notifications.entries()])if(notification.studentId===studentId)this.notifications.delete(id);return []}
  async createNotification(studentId,notification){if(this.pool){await this.pool.execute('INSERT INTO notifications (student_id,title,message,type,created_at) VALUES (?,?,?,?,NOW())',[studentId,notification.title,notification.message,notification.type||'system']);bus.emit(studentId,{title:notification.title,message:notification.message,type:notification.type||'system'});return;}const record={id:this.nextNotificationId++,studentId,title:notification.title,message:notification.message,type:notification.type||'system',isRead:false,createdAt:new Date().toISOString()};this.notifications.set(record.id,record);bus.emit(studentId,{id:record.id,title:record.title,message:record.message,type:record.type,createdAt:record.createdAt});}
}
module.exports=new StudentStore();
