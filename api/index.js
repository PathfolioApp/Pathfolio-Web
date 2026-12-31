const passwordResets = require('./src/modules/auth/passwordResets');
const emailLoginLinks = require('./src/modules/auth/emailLoginLinks');
const announcementStore = require('./src/modules/announcements/announcementsStore');
const personalKeys = require('./src/modules/access/personalKeys');
const profileEdits = require('./src/modules/students/profileEdits');
const accessStore = require('./src/modules/access/accessStore');
/**
 * Vercel serverless entrypoint.
 * Wraps the existing Express app; sessions and stores initialize lazily on
 * the first invocation and are reused across warm invocations.
 */
const app = require('./src/app');
const store = require('./src/modules/students/studentStore');
const storyStore = require('./src/modules/students/storyStore');
const adminContentStore = require('./src/modules/admin/adminContentStore');
const recruiterShareService = require('./src/modules/recruiters/recruiterShare.service');
const auditLogService = require('./src/shared/auditLog.service');
const adminUserService = require('./src/modules/admin/adminUser.service');
const config = require('./src/config');
const log = require('./src/shared/logger');

let ready = null;
async function initialize() {
  if (!ready) {
    ready = (async () => {
      await store.initialize();
      await require('./src/modules/mobile/push.service').initialize();
      await require('./src/modules/resumes/resumeStore').initialize(store.pool);
      await accessStore.initialize();
      await personalKeys.initialize();
      await passwordResets.initialize();
      await emailLoginLinks.initialize();
      await announcementStore.initialize();
      await profileEdits.initialize();
      await storyStore.initialize();
      await adminContentStore.initialize();
      await recruiterShareService.initialize();
      await require('./src/modules/admin/recruitmentStore').initialize();
      await auditLogService.initialize();
      await adminUserService.ensureBootstrapAdmin(config);
    })().catch(error => {
      ready = null; // allow retry on the next invocation
      throw error;
    });
  }
  return ready;
}

module.exports = async (req, res) => {
  try {
    await initialize();
  } catch (error) {
    log.startup.error('Serverless initialization failed:', log.describeError(error));
    return res.status(503).json({ success: false, message: 'Service is warming up. Try again shortly.' });
  }
  return app(req, res);
};
