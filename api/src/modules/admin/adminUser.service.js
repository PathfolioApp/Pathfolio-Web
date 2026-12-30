const access = require('../access/accessStore');
const studentStore = require('../students/studentStore');
const onboarding = require('../onboarding/onboarding.service');
const auth = require('../auth/auth.service');
const auditLog = require('../../shared/auditLog.service');

const clean = value => String(value || '').trim();
const publicUser = (student, includeIp = false) => ({ id: student.id, fullName: student.personal?.fullName || '', email: student.personal?.email || '', phone: student.personal?.phone || '', dateOfBirth: student.personal?.dateOfBirth || '', avatarUrl: student.personal?.avatarUrl || '', department: student.academic?.department || '', batchYear: student.academic?.batchYear || '', rollNumber: student.academic?.rollNumber || student.rollNumber || '', cgpa: student.academic?.cgpa ?? null, activeBacklogs: student.academic?.activeBacklogs ?? null, role: student.roleId || (student.isAdmin ? 'admin' : student.isRecruiter ? 'recruiter' : 'student'), rolePortal: student.rolePortal || (student.isAdmin ? 'admin' : student.isRecruiter ? 'recruiter' : 'student'), status: student.status || 'active', blocked: Boolean(student.blocked), achievementsCount: (student.achievements || []).length, internshipsCount: (student.internships || []).length, projectsCount: (student.projects || []).length, interestsCount: ((student.interests?.hobbies || []).length + (student.interests?.passions || []).length), lastSeenAt: student.lastSeenAt || null, ...(includeIp ? { lastSeenIp: student.lastSeenIp || null } : {}), emailVerified: Boolean(student.emailVerifiedAt), editMode: student.profileEditMode || 'open', createdAt: student.createdAt, updatedAt: student.updatedAt, onboarding: student.onboarding || {} });

class AdminUserService {
  async list() { return (await studentStore.listStudents()).map(student => publicUser(student)).sort((a, b) => a.fullName.localeCompare(b.fullName)); }

  /**
   * Full per-user dossier for the admin Users workspace: identity, academics,
   * portfolio counts, placement/outcome history, resume library, recruiter
   * linkage, and share/feedback activity. Aggregates existing stores; reads
   * only, no new tables.
   */
  async getDetail(id, includeIp = false) {
    const student = await studentStore.getStudentById(id);
    if (!student) { const error = new Error('User not found.'); error.statusCode = 404; throw error; }
    const base = publicUser(student, includeIp);
    const adminContentStore = require('./adminContentStore');
    const resumeStore = require('../resumes/resumeStore');
    const [applications, resumes, shares] = await Promise.all([
      adminContentStore.listApplications().catch(() => []),
      resumeStore.list(id).catch(() => []),
      require('../recruiters/recruiterShare.service').listShares().catch(() => [])
    ]);
    const myApplications = applications.filter(application => application.studentId === id);
    const jobPosts = await adminContentStore.listJobPosts().catch(() => []);
    const jobById = new Map(jobPosts.map(job => [job.id, job]));

    // Applications with role/company context and outcome per application.
    const applicationHistory = myApplications.map(application => {
      const job = jobById.get(application.jobPostId);
      return {
        id: application.id,
        jobTitle: job?.title || 'Removed post',
        companyName: job?.companyName || '',
        status: application.status,
        appliedAt: application.createdAt,
        updatedBy: application.updatedAt
      };
    });
    const selected = applicationHistory.filter(application => ['selected', 'placed'].includes(application.status));

    // Shares this student appears in (legacy shortlists) with company feedback.
    const recruiterActivity = shares
      .filter(share => share.studentIds?.includes(id))
      .map(share => {
        const feedback = (share.recruiterFeedback || []).find(entry => entry.studentId === id);
        return {
          shareId: share.id,
          jobTitle: share.jobTitle || null,
          status: share.status,
          sharedAt: share.createdAt,
          viewedAt: share.recruiterViewedAt || null,
          feedback: feedback ? { status: feedback.status, note: feedback.feedback, at: feedback.at } : null
        };
      });

    return {
      ...base,
      social: student.social || { linkedin: '', links: [] },
      headline: student.personal?.headline || '',
      location: student.personal?.location || '',
      tenthPercentage: student.academic?.tenthPercentage ?? null,
      twelfthPercentage: student.academic?.twelfthPercentage ?? null,
      historicalBacklogs: student.academic?.historicalBacklogs ?? null,
      gapYears: student.academic?.gapYears ?? null,
      onboardingCompleted: student.onboarding?.completed !== false,
      onboardingCompletedAt: student.onboarding?.completedAt || null,
      publicProfileEnabled: Boolean(student.profileSettings?.publicShare?.tokenHash && !student.profileSettings.publicShare.revoked),
      publicProfileViews: Number(student.profileSettings?.publicShare?.viewCount || 0),
      resumeCount: resumes.length,
      defaultResume: resumes.find(resume => resume.isDefault)?.filename || null,
      resumeCategories: [...new Set(resumes.map(resume => resume.category).filter(Boolean))],
      resumeList: resumes.slice(0, 15).map(resume => ({ id: resume.id, filename: resume.filename, category: resume.category, isDefault: resume.isDefault, tags: (resume.tags || []).slice(0, 6), uploadedAt: resume.uploadedAt, analysisScore: resume.analysis?.score ?? null })),
      applicationsCount: applicationHistory.length,
      selectedCount: selected.length,
      applicationHistory: applicationHistory.slice(0, 20),
      recruiterActivity: recruiterActivity.slice(0, 20),
      // Complete structured record of everything the student entered.
      structuredInterests: {
        passions: (student.interests?.passions || []).map(item => typeof item === 'string' ? { name: item } : { name: item.name, proficiency: item.proficiency || null, reason: item.reason || '' }),
        hobbies: (student.interests?.hobbies || []).map(item => typeof item === 'string' ? { name: item } : { name: item.name, proficiency: item.proficiency || null, reason: item.reason || '' })
      },
      semesterRecords: (student.academic?.semesters || []).map(semester => ({
        id: semester.id, semester: semester.semester, sgpa: semester.sgpa ?? null, cgpa: semester.cgpa ?? null,
        academicYear: semester.academicYear || '', hasTranscript: Boolean(semester.transcript?.filename), transcriptName: semester.transcript?.filename || null
      })),
      documentsOnFile: {
        tenthMarksheet: Boolean(student.academic?.tenthMarksheet?.filename || student.academic?.tenth_marksheet?.filename),
        twelfthMarksheet: Boolean(student.academic?.twelfthMarksheet?.filename || student.academic?.twelfth_marksheet?.filename)
      },
      familyContext: {
        // Consent state is shown to the admin so sensitive data handling stays auditable.
        recorded: Boolean(student.familyContext?.details),
        consentGiven: Boolean(student.familyContext?.consentGiven),
        details: student.familyContext?.details || ''
      },
      profileVisibility: student.profileSettings?.visibility || 'private',
      fieldVisibility: student.profileSettings?.fieldVisibility || {},
      allAchievements: (student.achievements || []).map(achievement => ({ id: achievement.id, title: achievement.title, category: achievement.category, description: achievement.description, year: achievement.year })),
      allProjects: (student.projects || []).map(project => ({
        id: project.id, name: project.projectName, type: project.projectType, description: project.description,
        technologies: project.technologies || [], startDate: project.startDate, endDate: project.endDate,
        currentlyWorking: Boolean(project.currentlyWorking), projectUrl: project.projectUrl, repoUrl: project.repoUrl,
        featured: Boolean(project.featured), hasDocument: Boolean(project.document?.filename || project.documentUrl), contributions: (project.contributions || []).slice(0, 8)
      })),
      allInternships: (student.internships || []).map(internship => ({
        id: internship.id, role: internship.role, company: internship.companyName, description: internship.description,
        skills: internship.skills || [], location: internship.location, workMode: internship.workMode,
        startDate: internship.startDate, endDate: internship.endDate, currentlyWorking: Boolean(internship.currentlyWorking),
        hasCertificate: Boolean(internship.certificate?.filename || internship.certificateUrl), responsibilities: (internship.responsibilities || []).slice(0, 8)
      })),
      recentAchievements: (student.achievements || []).slice(0, 5).map(achievement => ({ title: achievement.title, category: achievement.category, year: achievement.year })),
      recentProjects: (student.projects || []).slice(0, 5).map(project => ({ name: project.projectName, technologies: (project.technologies || []).slice(0, 5) })),
      recentInternships: (student.internships || []).slice(0, 5).map(internship => ({ role: internship.role, company: internship.companyName, currentlyWorking: internship.currentlyWorking })),
      topSkills: [...(student.interests?.passions || []), ...(student.interests?.hobbies || [])]
        .map(item => typeof item === 'string' ? item : item?.name)
        .filter(Boolean)
        .slice(0, 10)
    };
  }

  async overview() {
    const users = await this.list();
    return {
      total: users.length,
      students: users.filter(user => user.rolePortal === 'student').length,
      recruiters: users.filter(user => user.rolePortal === 'recruiter').length,
      admins: users.filter(user => user.rolePortal === 'admin').length,
      blocked: users.filter(user => user.blocked).length,
      onboardingComplete: users.filter(user => user.onboarding?.completed).length,
      recentSignups: users.filter(user => user.createdAt && Date.now() - new Date(user.createdAt).getTime() < 7 * 86400000).length
    };
  }

  async create(input, { allowAdmin = false, actor = null } = {}) {
    const fullName = clean(input.fullName || input.name);
    const email = clean(input.email).toLowerCase();
    const password = String(input.password || '');
    if (fullName.length < 2) throw new Error('Full name is required.');
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('A valid email is required.');
    if (password.length < 8 || password.length > 1024) throw new Error('Use a password between 8 and 1024 characters.');
    if (await studentStore.getStudentByEmail(email)) throw new Error(`An account already exists for ${email}.`);
    const role = clean(input.role) || 'student';
    const assignedRole = actor ? await access.assignable(actor, role) : await access.role(role);
    if (!assignedRole) throw new Error('Role not found.');
    if (role === 'admin' && !(allowAdmin || actor?.isAdmin)) throw new Error('Admin accounts can only be created through the bootstrap configuration.');
    const now = new Date().toISOString();
    const record = await studentStore.saveStudent({
      personal: { fullName, dateOfBirth: clean(input.dateOfBirth) || '', email, phone: clean(input.phone) },
      academic: { rollNumber: clean(input.rollNumber) || `EXT-${Date.now()}`, department: clean(input.department) || 'Not specified', batchYear: clean(input.batchYear) || 'Not specified' },
      interests: { hobbies: [], passions: [] }, achievements: [], internships: [], familyContext: { details: '', consentGiven: false },
      profileSettings: { visibility: 'private', fieldVisibility: { personal: 'student', academic: 'student', interests: 'shareable', achievements: 'shareable', familyContext: 'student' } },
      passwordHash: await auth.hashPassword(password), mustChangePassword: !allowAdmin, isAdmin: role === 'admin', isRecruiter: role === 'recruiter', roleId: role, rolePortal: assignedRole.portal,
      onboarding: { completed: true, completedAt: now }, status: 'active_onboarded', createdAt: now
    });
    await studentStore.createNotification(record.id, { title: 'Account created', message: 'Your PathfolioApp account is ready.', type: 'account' });
    if (actor) await access.log(actor, 'user.role', 'user', record.id, email, assignedRole.name);
    return publicUser(record);
  }

  async setRole(id, role, actor) {
    const student = await studentStore.getStudentById(id);
    if (!student) throw Object.assign(new Error('User not found.'), { statusCode: 404 });
    const assigned = await access.assign(actor, student, clean(role));
    return publicUser({ ...student, roleId: assigned.id, rolePortal: assigned.portal });
  }

  /** Sign the user out of every device (called from the user's own settings action). */
  async revokeAllSessions(id, adminId) {
    const student = await studentStore.getStudentById(id);
    if (!student) { const error = new Error('User not found.'); error.statusCode = 404; throw error; }
    await studentStore.deleteSessionsForUser(id);
    await auditLog.record({ actorId: adminId, actorName: (await studentStore.getStudentById(adminId))?.personal?.fullName, action: 'user.sessions.revoke', entityType: 'user', entityId: id, entityLabel: student.personal?.fullName || student.personal?.email, detail: 'User signed out of all devices.' });
  }

  async setBlocked(id, blocked, adminId) {
    const student = await studentStore.getStudentById(id);
    if (!student) { const error = new Error('User not found.'); error.statusCode = 404; throw error; }
    const actor = await studentStore.getStudentById(adminId);
    if (blocked) await access.protectAdministrator(student, actor?.isAdmin);
    else if (student.isAdmin && !actor?.isAdmin) throw Object.assign(new Error('Only an administrator can unblock this account.'), { statusCode: 403 });
    if (student.id === adminId) throw new Error('You cannot block your own account.');
    await studentStore.setStudentBlocked(id, Boolean(blocked));
    if (blocked) await studentStore.deleteSessionsForUser(id);
    student.blocked = Boolean(blocked);
    await auditLog.record({ actorId: adminId, actorName: (await studentStore.getStudentById(adminId))?.personal?.fullName, action: blocked ? 'user.block' : 'user.unblock', entityType: 'user', entityId: student.id, entityLabel: student.personal?.fullName || student.personal?.email, detail: blocked ? 'Account access blocked.' : 'Account access restored.' });
    await studentStore.createNotification(student.id, {
      title: student.blocked ? 'Account access blocked' : 'Account access restored',
      message: student.blocked ? 'Your account has been blocked by the institution. Contact your PathfolioApp administrator for help.' : 'Your account has been unblocked. Welcome back!',
      type: 'account'
    });
    return publicUser(student);
  }

  async deleteAccount(id, adminId) {
    const student = await studentStore.getStudentById(id);
    if (!student) { const error = new Error('User not found.'); error.statusCode = 404; throw error; }
    await access.protectAdministrator(student, (await studentStore.getStudentById(adminId))?.isAdmin);
    if (student.id === adminId) throw new Error('Use account settings to delete your own account.');
    await studentStore.deleteUser(student.id);
    await auditLog.record({ actorId: adminId, actorName: (await studentStore.getStudentById(adminId))?.personal?.fullName, action: 'user.delete', entityType: 'user', entityId: student.id, entityLabel: student.personal?.fullName || student.personal?.email, detail: 'Account permanently deleted.' });
    return { id: student.id, fullName: student.personal?.fullName || '' };
  }

  async importRows(rows, actor = null) {
    if (!Array.isArray(rows) || !rows.length) throw new Error('CSV rows are required.');
    const summary = { imported: 0, errors: [], users: [] };
    for (let index = 0; index < rows.length; index += 1) {
      try { const user = await this.create(rows[index], { actor }); summary.imported += 1; summary.users.push(user); }
      catch (error) { summary.errors.push({ row: index + 2, message: error.message }); }
    }
    return summary;
  }

  async ensureBootstrapAdmin(config) {
    if (!config.bootstrapAdminEmail || !config.bootstrapAdminPassword) return null;
    const existing = await studentStore.getStudentByEmail(config.bootstrapAdminEmail);
    if (existing) {
      if (!existing.isAdmin) {
        await studentStore.setStudentRole(existing.id, 'admin', 'admin');
        await auditLog.record({ action: 'user.role', entityType: 'user', entityId: existing.id, entityLabel: existing.personal?.email, detail: 'Bootstrap administrator role assigned.' });
        existing.isAdmin = true;
        existing.roleId = 'admin';
      }
      return publicUser(existing);
    }
    const created = await this.create({ fullName: config.bootstrapAdminName || 'Pathfolio Administrator', email: config.bootstrapAdminEmail, password: config.bootstrapAdminPassword, role: 'admin', department: 'Administration', batchYear: 'Operations' }, { allowAdmin: true });
    await auditLog.record({ action: 'user.role', entityType: 'user', entityId: created.id, entityLabel: created.email, detail: 'Bootstrap administrator account created.' });
    return created;
  }
}

module.exports = new AdminUserService();
