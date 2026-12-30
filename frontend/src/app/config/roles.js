/**
 * Centralized role / authorization helpers.
 *
 * Authentication ("who is the user?") lives in AuthProvider; these helpers
 * answer authorization questions ("what may this user access?") so that
 * portal checks are not duplicated across pages and guards.
 */

export const ROLES = Object.freeze({
  ADMIN: 'admin',
  RECRUITER: 'recruiter',
  STUDENT: 'student'
});

export const roleOf = student => {
  if (!student) return null;
  if (student.role?.portal) return student.role.portal;
  if (student.isAdmin) return ROLES.ADMIN;
  if (student.isRecruiter) return ROLES.RECRUITER;
  return ROLES.STUDENT;
};

export const isAdmin = student => roleOf(student) === ROLES.ADMIN;
export const isRecruiter = student => roleOf(student) === ROLES.RECRUITER || student?.isAdmin;
export const can = (student, ...permissions) =>
  Boolean(student && permissions.every(permission => student.permissions?.includes(permission)));

export const adminSections = {
  overview: ['portal.overview', 'user.view', 'job.view', 'company.view', 'application.view'],
  recruitment: ['recruitment.manage'],
  companies: ['company.view'],
  jobs: ['job.view'],
  applications: ['application.view'],
  students: ['student.search'],
  jd: ['jd.analyze'],
  shares: ['share.view'],
  policy: ['policy.manage'],
  users: ['user.view'],
  announcements: ['announcement.manage'],
  logs: ['audit.view']
};

export const isStaff = student => isAdmin(student) || isRecruiter(student);
export const isStudent = student => Boolean(student);

/** Portals a given user may enter, used by the portal switcher and guards. */
export const allowedPortals = student => {
  const portals = ['student'];
  if (isRecruiter(student)) portals.push('recruiter');
  if (isAdmin(student)) portals.push('admin');
  return portals;
};

/** Where a signed-in user should land after authentication. */
export const homeFor = student => {
  if (student?.mustChangePassword) return '/change-password';
  if (isAdmin(student)) return '/admin';
  if (isRecruiter(student)) return '/recruiter';
  return student?.onboarding?.completed ? '/dashboard' : '/onboarding';
};
