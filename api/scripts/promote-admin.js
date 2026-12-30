const config = require('../src/config');
const students = require('../src/modules/students/studentStore');
const audit = require('../src/shared/auditLog.service');
const { closeAllPools } = require('../src/shared/db');

async function run() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error('Usage: npm run admin:promote -- email@example.com');
  if (!config.databaseConfigured) throw new Error('Database configuration is required.');
  await students.initialize();
  await audit.initialize();
  const user = await students.getStudentByEmail(email);
  if (!user) throw new Error(`No account found for ${email}.`);
  await students.setStudentRole(user.id, 'admin', 'admin');
  await audit.record({ action: 'user.role', entityType: 'user', entityId: user.id, entityLabel: email, detail: 'Admin access enabled by the promotion command.' });
  console.log(`Admin access enabled for ${email}.`);
}

run().catch(error => {
  console.error(`[PathfolioApp] Unable to promote admin: ${error.message}`);
  process.exitCode = 1;
}).finally(closeAllPools);
