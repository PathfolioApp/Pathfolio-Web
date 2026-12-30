const groups = {
  Profile: {'profile.view':'View profile', 'profile.update':'Edit profile', 'profile.change.approve':'Review profile changes', 'profile.lock.manage':'Manage profile edit rules', 'profile.share':'Manage public profile links'},
  Resume: {'resume.view':'View resumes', 'resume.create':'Create resumes', 'resume.update':'Edit resumes', 'resume.delete':'Delete resumes', 'resume.tailor':'Tailor resumes', 'resume.export':'Export resumes'},
  Story: {'story.view':'View story', 'story.generate':'Generate story'},
  Placement: {'opportunity.view':'View opportunities', 'application.create':'Apply for opportunities', 'application.view':'View applications', 'application.manage':'Manage applications', 'job.view':'View job posts', 'job.create':'Create job posts', 'job.update':'Edit job posts', 'job.publish':'Review and publish job posts', 'company.view':'View companies', 'company.manage':'Manage companies', 'policy.manage':'Manage placement policy'},
  Recruitment: {'student.search':'Search students', 'student.detail.view':'View private student records and resumes', 'share.view':'View candidate shares', 'share.create':'Manage candidate shares', 'share.feedback':'Give candidate feedback', 'jd.analyze':'Analyze job descriptions', 'recruitment.manage':'Manage university recruitment', 'recruitment.participate':'Participate in recruitment'},
  Accounts: {'account.manage':'Manage own account', 'onboarding.complete':'Complete onboarding', 'user.view':'View users', 'user.create':'Create users', 'user.update':'Edit users', 'user.block':'Block users', 'user.delete':'Delete users', 'user.view_ip':'View last seen IP', 'role.manage':'Manage roles and overrides', 'apikey.manage':'Manage personal API keys', 'audit.view':'View audit log', 'portal.overview':'View staff portal overview', 'upload.sign':'Sign administrative uploads'},
  Notifications: {'notification.view':'View notifications', 'notification.update':'Manage notifications', 'announcement.view':'View announcements', 'announcement.manage':'Manage announcements'}
};

const catalogue = Object.freeze(Object.entries(groups).flatMap(([group, permissions]) =>
  Object.entries(permissions).map(([id, label]) => Object.freeze({ id, label, group }))));
const all = catalogue.map(({ id }) => id);
const student = all.filter(id => /^(resume\.|story\.|opportunity\.|notification\.)/.test(id)).concat([
  'profile.view', 'profile.update', 'profile.share', 'account.manage', 'onboarding.complete',
  'application.create', 'application.view', 'announcement.view'
]);
const defaults = {
  student,
  recruiter: [...student, 'job.view', 'job.create', 'job.update', 'company.view', 'share.view', 'share.feedback', 'recruitment.participate', 'portal.overview'],
  admin: all
};

const systemRoleId = user => user.isAdmin ? 'admin' : user.isRecruiter ? 'recruiter' : 'student';
const basePortal = user => user.role?.portal || user.rolePortal || systemRoleId(user);

module.exports = { catalogue, all, defaults, systemRoleId, basePortal };
