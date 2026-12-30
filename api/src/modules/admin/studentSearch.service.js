const auth = require('../auth/auth.service');
const access = require('../access/accessStore');
const content = require('./adminContentStore');
const resumes = require('../resumes/resumeStore');
const recruiterShares = require('../recruiters/recruiterShare.service');
const recruitment = require('./recruitmentStore');
const profileEdits = require('../students/profileEdits');
const studentStore = require('../students/studentStore');

const clean = value => String(value || '').trim();/**
 * Admin-only student discovery over structured profile data. Results are a
 * compact projection suited to selection UIs rather than full record dumps.
 */
class StudentSearchService {
  parseList(value) {
    return clean(value) ? clean(value).split(',').map(item => item.trim()).filter(Boolean) : [];
  }

  textOfInterest(item) {
    if (typeof item === 'string') return item.toLowerCase();
    return [item?.name, item?.proficiency, item?.reason].filter(Boolean).join(' ').toLowerCase();
  }

  matchesStudent(student, filters) {
    if (student.isAdmin || (student.roleId !== 'admin' && student.rolePortal === 'admin')) return false;

    if (filters.search) {
      const haystack = [
        student.personal?.fullName,
        student.personal?.email,
        student.academic?.rollNumber,
        student.academic?.department,
        student.academic?.batchYear
      ].filter(Boolean).join(' ').toLowerCase();
      if (!haystack.includes(filters.search)) return false;
    }
    if (filters.department && !(student.academic?.department || '').toLowerCase().includes(filters.department.toLowerCase())) return false;
    if (filters.batch && !String(student.academic?.batchYear || '').toLowerCase().includes(filters.batch.toLowerCase())) return false;
    if (filters.rollNumber && !(student.academic?.rollNumber || '').toLowerCase().includes(filters.rollNumber.toLowerCase())) return false;

    if (filters.status) {
      const status = student.status || 'active';
      if (status !== filters.status) return false;
    }
    if (filters.blocked === 'true' && !student.blocked) return false;
    if (filters.blocked === 'false' && student.blocked) return false;

    if (filters.minCgpa !== null) {
      const cgpa = Number(student.academic?.cgpa);
      if (!Number.isFinite(cgpa) || cgpa < filters.minCgpa) return false;
    }
    if (filters.maxBacklogs !== null) {
      const backlogs = Number(student.academic?.activeBacklogs || 0);
      if (!Number.isFinite(backlogs) || backlogs > filters.maxBacklogs) return false;
    }

    if (filters.skills.length) {
      const interestText = [...(student.interests?.hobbies || []), ...(student.interests?.passions || [])]
        .map(item => this.textOfInterest(item)).join(' ');
      const achievementText = (student.achievements || []).map(a => `${a.title} ${a.category} ${a.description}`.toLowerCase()).join(' ');
      const internshipText = (student.internships || []).map(i => `${i.companyName} ${i.role} ${(i.skills || []).join(' ')}`.toLowerCase()).join(' ');
      const projectText = (student.projects || []).map(p => `${p.projectName} ${p.projectType} ${p.description} ${(p.technologies || []).join(' ')}`.toLowerCase()).join(' ');
      const haystack = `${interestText} ${achievementText} ${internshipText} ${projectText}`;
      const hasAll = filters.skillMode === 'any'
        ? filters.skills.some(skill => haystack.includes(skill.toLowerCase()))
        : filters.skills.every(skill => haystack.includes(skill.toLowerCase()));
      if (!hasAll) return false;
    }

    if (filters.interests.length) {
      const interestText = [...(student.interests?.hobbies || []), ...(student.interests?.passions || [])]
        .map(item => this.textOfInterest(item)).join(' ');
      const hasAny = filters.interests.some(term => interestText.includes(term.toLowerCase()));
      if (!hasAny) return false;
    }

    return true;
  }

  async search(query = {}) {
    const filters = {
      search: clean(query.search || query.q).toLowerCase(),
      department: clean(query.department),
      batch: clean(query.batch),
      rollNumber: clean(query.rollNumber),
      status: clean(query.status),
      blocked: clean(query.blocked),
      minCgpa: query.minCgpa !== undefined && query.minCgpa !== '' && !Number.isNaN(Number(query.minCgpa)) ? Number(query.minCgpa) : null,
      maxBacklogs: query.maxBacklogs !== undefined && query.maxBacklogs !== '' && !Number.isNaN(Number(query.maxBacklogs)) ? Number(query.maxBacklogs) : null,
      skills: this.parseList(query.skills),
      interests: this.parseList(query.interests),
      skillMode: clean(query.skillMode) === 'any' ? 'any' : 'all'
    };

    const students = await studentStore.listStudents();
    const matched = students.filter(student => this.matchesStudent(student, filters));
    const total = matched.length;

    const limit = Math.min(Math.max(Number(query.limit) || 50, 1), 200);
    const offset = Math.max(Number(query.offset) || 0, 0);
    const page = matched
      .sort((a, b) => String(a.personal?.fullName || '').localeCompare(String(b.personal?.fullName || '')))
      .slice(offset, offset + limit)
      .map(student => this.project(student));

    return {
      total,
      limit,
      offset,
      students: page
    };
  }

  /** Compact, selection-friendly projection (no auth data, no family context). */
  project(student) {
    return {
      id: student.id,
      fullName: student.personal?.fullName || '',
      email: student.personal?.email || '',
      avatarUrl: student.personal?.avatarUrl || '',
      rollNumber: student.academic?.rollNumber || '',
      department: student.academic?.department || '',
      batchYear: student.academic?.batchYear || '',
      cgpa: student.academic?.cgpa ?? null,
      activeBacklogs: student.academic?.activeBacklogs ?? null,
      skills: [
        ...(student.interests?.passions || []).map(item => (typeof item === 'string' ? item : item?.name)).filter(Boolean),
        ...(student.interests?.hobbies || []).map(item => (typeof item === 'string' ? item : item?.name)).filter(Boolean)
      ].slice(0, 10),
      achievementsCount: (student.achievements || []).length,
      internshipsCount: (student.internships || []).length,
      applicationsCount: student.applicationsCount || 0,
      blocked: Boolean(student.blocked),
      status: student.status || 'active',
      onboardingCompleted: student.onboarding?.completed !== false,
      createdAt: student.createdAt
    };
  }

  async getFullRecord(id, includeIp = false) {
    const student = await studentStore.getStudentById(id);
    if (!student) {
      const error = new Error('Student not found.');
      error.statusCode = 404;
      throw error;
    }
    const [profile, applications, resumeList, requests, categories, shares, recruitmentShares] = await Promise.all([
      access.resolve(auth.publicStudent(student)),
      content.listStudentApplications(id),
      resumes.list(id),
      profileEdits.list({ studentId: id }),
      resumes.listCategories(id),
      recruiterShares.listShares({ studentId: id }),
      recruitment.listShares({ studentId: id })
    ]);
    const jobs = new Map((await content.getJobPostsByIds(applications.map(item => item.jobPostId))).map(job => [job.id, job]));
    const base = `/api/admin/students/${encodeURIComponent(id)}/record`;
    const remapFiles = value => {
      if (Array.isArray(value)) return value.map(remapFiles);
      if (typeof value === 'string' && value.startsWith('/api/profile/')) return base + value.slice('/api/profile'.length);
      if (!value || typeof value !== 'object') return value;
      return Object.fromEntries(Object.entries(value).filter(([key]) => key !== 'fileId').map(([key, entry]) => [key, remapFiles(entry)]));
    };
    const { personal, academic, familyContext, interests, achievements, internships, projects, social,
      profileSettings, onboarding, status, emailVerifiedAt, updatedAt, lastSeenAt, role,
      profileEditMode, mustChangePassword, consentChoices, savedSearches, permissions } = profile;
    const publicShare = profileSettings?.publicShare;
    return {
      ...this.project(student),
      ...remapFiles({ personal, academic, familyContext, interests, achievements, internships, projects, social }),
      account: { status, role, permissions, emailVerifiedAt, updatedAt, lastSeenAt, profileEditMode,
        mustChangePassword, blocked: Boolean(student.blocked), ...(includeIp && { lastSeenIp: student.lastSeenIp }) },
      activity: { onboarding, consentChoices, savedSearches, publicProfile: {
        active: Boolean(publicShare?.tokenHash && !publicShare.revoked), viewCount: Number(publicShare?.viewCount || 0),
        lastViewedAt: publicShare?.lastViewedAt, includeResume: Boolean(publicShare?.includeResume), bio: publicShare?.bio
      } },
      profileChangeRequests: requests.map(({ id, section, action, status, createdAt, updatedAt, note }) => ({
        id, section, action, status, createdAt, updatedAt, note
      })),
      resumeCategories: categories,
      recruiterActivity: shares.map(({ id: shareId, recruiterId, jobPostId, note, status, createdAt, recruiterViewedAt, recruiterFeedback }) => ({
        id: shareId, recruiterId, jobPostId, note, status, createdAt, recruiterViewedAt,
        feedback: recruiterFeedback.filter(item => item.studentId === id)
      })),
      recruitmentActivity: recruitmentShares.map(({ id: shareId, engagementId, companyId, recruiterId, roleTitle, status, createdAt, companyResponse, companyResponseNote }) => ({
        id: shareId, engagementId, companyId, recruiterId, roleTitle, status, createdAt, companyResponse, companyResponseNote
      })),
      preferences: Object.fromEntries(Object.entries(profileSettings || {}).filter(([key]) =>
        !['publicShare', 'publicProfile', 'savedSearches', 'consentChoices'].includes(key))),
      applications: applications.map(({ id, jobPostId, resumeId, status, answers, internalNote, createdAt, updatedAt, selectedResume, profileSnapshot }) => ({
        id, jobPostId, resumeId, status, answers, internalNote, createdAt, updatedAt,
        selectedResume: selectedResume && { filename: selectedResume.filename, uploadedAt: selectedResume.uploadedAt },
        profileSnapshot: profileSnapshot && Object.fromEntries(Object.entries(profileSnapshot).filter(([key]) => key !== 'selectedResume')),
        jobTitle: jobs.get(jobPostId)?.title, companyName: jobs.get(jobPostId)?.companyName
      })),
      resumes: resumeList.map(({ id: resumeId, filename, tags, category, analysis, extractedData, isDefault, uploadedAt, updatedAt, filepath, driveLink }) => ({
        id: resumeId, filename, tags, category, analysis, extractedData, isDefault, uploadedAt, updatedAt, driveLink,
        downloadUrl: filepath || extractedData ? `${base}/resumes/${resumeId}/file?mode=download` : null
      }))
    };
  }

  async getStudentDetail(id) {
    const student = await studentStore.getStudentById(id);
    if (!student) {
      const error = new Error('Student not found.'); error.statusCode = 404; throw error;
    }
    const applications = await content.listStudentApplications(id);
    return {
      ...this.project(student),
      email: student.personal?.email || '',
      phone: student.personal?.phone || '',
      dateOfBirth: student.personal?.dateOfBirth || '',
      interests: student.interests || { hobbies: [], passions: [] },
      achievements: (student.achievements || []).map(item => ({ title: item.title, category: item.category, description: item.description, year: item.year })),
      internships: (student.internships || []).map(item => ({ companyName: item.companyName, role: item.role, startDate: item.startDate, endDate: item.endDate, currentlyWorking: item.currentlyWorking, location: item.location, skills: item.skills || [] })),
      applications: applications
        .map(application => ({ id: application.id, jobPostId: application.jobPostId, status: application.status, createdAt: application.createdAt }))
    };
  }
}

module.exports = new StudentSearchService();
