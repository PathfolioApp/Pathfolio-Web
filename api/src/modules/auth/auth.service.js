const crypto = require('crypto');
const config = require('../../config');
const passwordResets = require('./passwordResets');
const firebaseService = require('./firebase.service');
const access = require('../access/accessStore');
const studentStore = require('../students/studentStore');

const INSTITUTIONAL_EMAIL_PATTERN = /^([a-z0-9]+)@kiit\.ac\.in$/i;

const enrichAcademicDocuments = (academic) => {
  if (!academic) return academic;
  const enriched = { ...academic };
  if (enriched.tenthMarksheet?.fileId) {
    enriched.tenthMarksheet = {
      ...enriched.tenthMarksheet,
      fileUrl: '/api/profile/academic/documents/tenth_marksheet/file?mode=view',
      downloadUrl: '/api/profile/academic/documents/tenth_marksheet/file?mode=download'
    };
  }
  if (enriched.twelfthMarksheet?.fileId) {
    enriched.twelfthMarksheet = {
      ...enriched.twelfthMarksheet,
      fileUrl: '/api/profile/academic/documents/twelfth_marksheet/file?mode=view',
      downloadUrl: '/api/profile/academic/documents/twelfth_marksheet/file?mode=download'
    };
  }
  if (Array.isArray(enriched.semesters)) {
    enriched.semesters = enriched.semesters.map(s => {
      if (s.transcript?.fileId) {
        return {
          ...s,
          transcript: {
            ...s.transcript,
            fileUrl: `/api/profile/academic/semesters/${s.id}/file?mode=view`,
            downloadUrl: `/api/profile/academic/semesters/${s.id}/file?mode=download`
          }
        };
      }
      return s;
    });
  }
  return enriched;
};

const sortInternships = (internships) => {
  if (!Array.isArray(internships)) return [];
  return [...internships].sort((a, b) => {
    if (a.currentlyWorking && !b.currentlyWorking) return -1;
    if (!a.currentlyWorking && b.currentlyWorking) return 1;

    if (a.currentlyWorking && b.currentlyWorking) {
      const aStart = a.startDate ? new Date(a.startDate).getTime() : 0;
      const bStart = b.startDate ? new Date(b.startDate).getTime() : 0;
      if (aStart !== bStart) return bStart - aStart;
    } else {
      const aEnd = a.endDate ? new Date(a.endDate).getTime() : 0;
      const bEnd = b.endDate ? new Date(b.endDate).getTime() : 0;
      if (aEnd !== bEnd) return bEnd - aEnd;

      const aStart = a.startDate ? new Date(a.startDate).getTime() : 0;
      const bStart = b.startDate ? new Date(b.startDate).getTime() : 0;
      if (aStart !== bStart) return bStart - aStart;
    }

    const aCreated = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const bCreated = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    if (aCreated && bCreated && aCreated !== bCreated) {
      return aCreated - bCreated;
    }
    return String(a.id || '').localeCompare(String(b.id || ''));
  });
};

const enrichInternships = (internships) => {
  if (!Array.isArray(internships)) return [];
  const sorted = sortInternships(internships);
  return sorted.map(item => {
    if (item.certificate?.fileId) {
      return {
        ...item,
        certificate: {
          ...item.certificate,
          fileUrl: `/api/profile/internships/${item.id}/certificate/file?mode=view`,
          downloadUrl: `/api/profile/internships/${item.id}/certificate/file?mode=download`
        }
      };
    }
    return item;
  });
};

const sortProjects = (projects) => {
  if (!Array.isArray(projects)) return [];
  return [...projects].sort((a, b) => {
    const aFeat = Boolean(a.featured);
    const bFeat = Boolean(b.featured);
    if (aFeat && !bFeat) return -1;
    if (!aFeat && bFeat) return 1;

    if (a.currentlyWorking && !b.currentlyWorking) return -1;
    if (!a.currentlyWorking && b.currentlyWorking) return 1;

    if (a.currentlyWorking && b.currentlyWorking) {
      const aStart = a.startDate ? new Date(a.startDate).getTime() : 0;
      const bStart = b.startDate ? new Date(b.startDate).getTime() : 0;
      if (aStart !== bStart) return bStart - aStart;
    } else {
      const aEnd = a.endDate ? new Date(a.endDate).getTime() : 0;
      const bEnd = b.endDate ? new Date(b.endDate).getTime() : 0;
      if (aEnd !== bEnd) return bEnd - aEnd;

      const aStart = a.startDate ? new Date(a.startDate).getTime() : 0;
      const bStart = b.startDate ? new Date(b.startDate).getTime() : 0;
      if (aStart !== bStart) return bStart - aStart;
    }

    const aCreated = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const bCreated = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    if (aCreated && bCreated && aCreated !== bCreated) {
      return bCreated - aCreated;
    }
    return String(a.id || '').localeCompare(String(b.id || ''));
  });
};

const enrichProjects = (projects) => {
  if (!Array.isArray(projects)) return [];
  const sorted = sortProjects(projects);
  return sorted.map(item => {
    if (item.document?.fileId) {
      return {
        ...item,
        document: {
          ...item.document,
          fileUrl: `/api/profile/projects/${item.id}/document/file?mode=view`,
          downloadUrl: `/api/profile/projects/${item.id}/document/file?mode=download`
        }
      };
    }
    return item;
  });
};

const publicStudent = (student) => {
  if (!student) return null;
  const { passwordHash, lastSeenIp, ...safe } = student;
  if (safe.profileSettings?.publicShare) {
    const { tokenHash: _tokenHash, ...publicShare } = safe.profileSettings.publicShare;
    safe.profileSettings = { ...safe.profileSettings, publicShare };
  }
  if (safe.academic) {
    safe.academic = enrichAcademicDocuments(safe.academic);
  }
  safe.internships = enrichInternships(safe.internships || []);
  safe.projects = enrichProjects(safe.projects || []);
  safe.social = safe.social || { linkedin: '', links: [] };
  return { ...safe, onboarding: safe.onboarding || { completed: safe.status === 'onboarding_completed' || safe.status === 'active_onboarded', completedAt: safe.completedAt || safe.createdAt } };
};

class AuthService {
  hashPassword(password) {
    return new Promise((resolve, reject) => {
      const salt = crypto.randomBytes(16).toString('hex');
      crypto.scrypt(password, salt, 64, (err, key) => err ? reject(err) : resolve(`${salt}:${key.toString('hex')}`));
    });
  }
  verifyPassword(password, stored) {
    return new Promise((resolve, reject) => {
      if (!stored || !stored.includes(':')) return resolve(false);
      const [salt, hash] = stored.split(':');
      crypto.scrypt(password, salt, 64, (err, key) => {
        if (err) return reject(err);
        const expected = Buffer.from(hash, 'hex');
        resolve(expected.length === key.length && crypto.timingSafeEqual(expected, key));
      });
    });
  }
  async login(email, password, userAgent) {
    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) throw new Error('Email and password are required.');
    if (password.length > 1024) throw new Error('Invalid institutional email or password.');
    const student = await studentStore.getStudentByEmail(email);
    const expectedHash = student?.passwordHash;
    if (!student || !await this.verifyPassword(password, expectedHash)) throw new Error('Invalid institutional email or password.');
    if (student.blocked) throw new Error('This account has been blocked by the institution. Please contact your PathfolioApp administrator.');
    const token = await studentStore.createSession(student.id, userAgent, expectedHash);
    if (!token) throw new Error('Your credentials changed. Please sign in again.');
    return { student: await access.resolve(publicStudent(student)), token };
  }
  async register(student, userAgent = '') { return { student: await access.resolve(publicStudent(student)), token: await studentStore.createSession(student.id, userAgent) }; }
  async loginWithFirebase(idToken, userAgent) {
    const identity = await firebaseService.verifyIdToken(idToken);
    return this.loginVerifiedEmail(identity, userAgent);
  }
  async loginVerifiedEmail(identity, userAgent) {
    const email = String(identity?.email || '').trim().toLowerCase();
    if (!email || email === 'admin@kiit.ac.in' || (config.bootstrapAdminEmail && email === config.bootstrapAdminEmail)) {
      throw Object.assign(new Error('This email address is reserved and cannot be used.'), { statusCode: 403 });
    }
    let student = await studentStore.getStudentByEmail(email);
    if (student) {
      if (student.blocked) {
        throw Object.assign(new Error('This account has been blocked by the institution. Please contact your PathfolioApp administrator.'), { statusCode: 403 });
      }
      const token = await studentStore.createSession(student.id, userAgent);
      if (!token) throw Object.assign(new Error('Unable to create session. Please try again.'), { statusCode: 401 });
      return { student: await access.resolve(publicStudent(student)), token };
    }

    const match = email.match(INSTITUTIONAL_EMAIL_PATTERN);
    if (!match) {
      throw Object.assign(new Error('Use your KIIT institutional email (@kiit.ac.in) to create a student account.'), { statusCode: 403 });
    }
    const rollNumber = match[1].toUpperCase();
    if (await studentStore.getStudentByRollNumber(rollNumber)) {
      throw Object.assign(new Error(`An account already exists for roll number ${rollNumber}. Sign in with that account instead.`), { statusCode: 409 });
    }

    const now = new Date().toISOString();
    student = await studentStore.saveStudent({
      personal: {
        fullName: identity.name && identity.name.length >= 2 ? identity.name : rollNumber,
        dateOfBirth: '',
        email,
        phone: '',
        ...(identity.picture ? { avatarUrl: identity.picture } : {})
      },
      academic: {
        rollNumber,
        department: 'Not specified',
        batchYear: 'Not specified'
      },
      interests: { hobbies: [], passions: [] },
      achievements: [],
      internships: [],
      projects: [],
      social: { linkedin: '', links: [] },
      familyContext: { details: '', consentGiven: false },
      profileSettings: { visibility: 'private', fieldVisibility: { personal: 'student', academic: 'student', interests: 'shareable', achievements: 'shareable', familyContext: 'student' } },
      passwordHash: null,
      isAdmin: false,
      isRecruiter: false,
      emailVerifiedAt: now,
      onboarding: { completed: true, completedAt: now },
      status: 'active_onboarded',
      createdAt: now
    });
    await studentStore.createNotification(student.id, { title: 'Account created', message: 'Your PathfolioApp account is ready.', type: 'account' });
    const token = await studentStore.createSession(student.id, userAgent);
    if (!token) throw Object.assign(new Error('Unable to create session. Please try again.'), { statusCode: 500 });
    return { student: await access.resolve(publicStudent(student)), token };
  }
  validateNewPassword(password) {
    if (typeof password !== 'string' || password.length < 8 || password.length > 1024) {
      throw Object.assign(new Error('Use a password between 8 and 1024 characters.'), { statusCode: 400 });
    }
  }
  async resetPassword(token, password) {
    this.validateNewPassword(password);
    await passwordResets.reset(token, await this.hashPassword(password));
  }
  async changePassword(id, currentPassword, newPassword, keepToken) {
    this.validateNewPassword(newPassword);
    const student = await studentStore.getStudentById(id);
    const expectedHash = student?.passwordHash;
    if (typeof currentPassword !== 'string' || !student
      || !await this.verifyPassword(currentPassword, expectedHash)) {
      throw Object.assign(new Error('Your current password is incorrect.'), { statusCode: 400 });
    }
    if (currentPassword === newPassword) throw Object.assign(new Error('Choose a different password.'), { statusCode: 400 });
    const updated = await passwordResets.update(id, await this.hashPassword(newPassword), { expectedHash, keepToken });
    if (!updated) throw Object.assign(new Error('Your credentials changed. Please sign in again.'), { statusCode: 409 });
  }
  async getStudentForSession(token) {
    const session = await studentStore.getSession(token);
    return session ? access.resolve(publicStudent(await studentStore.getStudentById(session.studentId))) : null;
  }
}
const service = new AuthService();
service.publicStudent = publicStudent;
module.exports = service;
