// Isolated API process for Android UI tests. Start from the repository root.
Object.assign(process.env, {
  NODE_ENV: 'test', USE_DATABASE: 'false', SMTP_HOST: '', SMTP_USER: '', SMTP_PASSWORD: '',
  BOOTSTRAP_ADMIN_EMAIL: '', STRICT_EMAIL_VERIFICATION: 'false', API_KEY: '', API_KEYS: '',
  AI_PROVIDER: 'none', GEMINI_API_KEY: '', GROQ_API_KEY: '', CLOUDINARY_CLOUD_NAME: '',
  R2_ACCESS_KEY_ID: '', MOBILE_PUSH_ENABLED: 'false'
});

const app = require('../../api/src/app');
const students = require('../../api/src/modules/students/studentStore');
const auth = require('../../api/src/modules/auth/auth.service');
const access = require('../../api/src/modules/access/accessStore');
const resumeStore = require('../../api/src/modules/resumes/resumeStore');

async function main() {
  const passwordHash = await auth.hashPassword('Pathfolio-local-fixture');
  access.roles.set('limited-mobile', {
    id: 'limited-mobile', name: 'Student finder', portal: 'admin', permissions: ['student.search']
  });
  for (const [name, role] of [
    ['Student', {}], ['Recruiter', { isRecruiter: true }], ['Admin', { isAdmin: true }],
    ['Limited', { roleId: 'limited-mobile', rolePortal: 'admin' }]
  ]) {
    const user = await students.saveStudent({
      personal: { fullName: name + ' Fixture', email: name.toLowerCase() + '@example.test' },
      academic: { rollNumber: name.toUpperCase(), department: 'Engineering', batchYear: '2024 - 2028', cgpa: 8.5 },
      projects: [{ id: 'local-project', projectName: 'Placement calendar', description: 'A fixture project for Android checks.' }],
      familyContext: { details: '', consentGiven: false }, profileSettings: { visibility: 'private' },
      onboarding: { completed: true }, passwordHash, ...role
    });
    if (name === 'Student') {
      await resumeStore.create(user.id, { filename: 'Student Fixture.pdf', category: 'General', tags: ['Fixture'],
        extractedData: { personal: { fullName: 'Student Fixture' }, education: [{ title: 'Engineering' }] }, isDefault: true });
    }
  }
  app.listen(Number(process.env.PORT || 5000), '127.0.0.1', () => console.log('Volatile mobile test API ready.'));
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
