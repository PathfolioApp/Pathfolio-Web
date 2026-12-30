const mysql = require('mysql2/promise');
const config = require('../src/config');

async function run() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error('Usage: npm run recruiter:promote -- recruiter@company.com');
  if (!config.databaseConfigured) throw new Error('Database configuration is required to promote a recruiter.');
  const connection = await mysql.createConnection({ host: config.db.host, port: config.db.port, user: config.db.user, password: config.db.password, database: config.db.name });
  try {
    const [result] = await connection.execute("UPDATE students SET is_recruiter=TRUE,role_id='recruiter',role_portal='recruiter' WHERE email=? AND is_admin=FALSE", [email]);
    if (result.affectedRows !== 1) throw new Error(`No student account found for ${email}.`);
    console.log(`Recruiter access enabled for ${email}.`);
  } finally {
    await connection.end();
  }
}

run().catch(error => { console.error(`[PathfolioApp] Unable to promote recruiter: ${error.message}`); process.exitCode = 1; });