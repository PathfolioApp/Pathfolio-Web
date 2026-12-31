const express = require('express');
const cors = require('cors');
const config = require('./config');
const errorHandler = require('./shared/errorHandler');
const { wrapRouter } = require('./shared/asyncHandler');
const log = require('./shared/logger');
const apiKeyAuth = require('./shared/apiKeyAuth');
const { originAllowed, checkCookieOrigin } = require('./shared/requestOrigins');
const firebaseAuthProxy = require('./modules/auth/firebaseAuthProxy');

// Domain modules, each owns its routes, controllers, services, and data access.
const onboardingRoutes = require('./modules/onboarding/onboarding.routes');
const authRoutes = require('./modules/auth/auth.routes');
const profileRoutes = require('./modules/students/profile.routes');
const publicShareRoutes = require('./modules/students/publicShare.routes');
const storyRoutes = require('./modules/students/story.routes');
const settingsRoutes = require('./modules/students/settings.routes');
const notificationRoutes = require('./modules/notifications/notification.routes');
const preferenceRoutes = require('./modules/preferences/preference.routes');
const resumeRoutes = require('./modules/resumes/resume.routes');
const studentRecordRoutes = require('./modules/admin/studentRecord.routes');
const adminRoutes = require('./modules/admin/admin.routes');
const recruitmentRoutes = require('./modules/admin/recruitment.routes');
const recruiterRoutes = require('./modules/recruiters/recruiter.routes');
const recruiterRecruitmentRoutes = require('./modules/recruiters/recruitment.routes');
const recruiterHistoryRoutes = require('./modules/recruiters/recruitmentHistory.routes');
const mobileRoutes = require('./modules/mobile/mobile.routes');
const announcementRoutes = require('./modules/announcements/announcements.routes');
const opportunityRoutes = require('./modules/applications/opportunity.routes');

const app = express();
app.set('trust proxy', config.trustProxyHops);

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (config.nodeEnv === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

// CORS policy. `CLIENT_ORIGIN` stays the explicit allowlist. Additionally,
// when the API is deployed on a subdomain of the frontend's site (frontend at
// https://pathfolio.potenfyr.in, API at https://api.pathfolio.potenfyr.in),
// origins on that same site are accepted automatically. Without this, a
// domain change or new deployment fails with the bare browser error
// "no 'Access-Control-Allow-Origin' header is present" even though the API
// itself is healthy. The request-scoped form of `cors` gives access to the
// Host header, which the reverse proxy forwards from the public URL.
const corsBaseOptions = {
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Client']
};

app.use(cors((req, callback) => {
  const origin = req.get('origin');
  return callback(null, { ...corsBaseOptions, origin: !origin || originAllowed(req, origin) });
}));
app.use(checkCookieOrigin);

// Personal API-key routing. This does not gate the application: protected
// routes still require an individual session and authenticate/permission checks.
app.use(apiKeyAuth);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

if (config.nodeEnv !== 'test') {
  app.use((req, res, next) => {
    log.runWithRequest(req, () => {
      if (req.requestId) res.setHeader('X-Request-Id', req.requestId);
      const started = Date.now();
      res.on('finish', () => {
        const ms = Date.now() - started;
        const line = `${req.method} ${log.redactUrl(req.originalUrl)} -> ${res.statusCode} (${ms}ms)`;
        if (res.statusCode >= 500) log.api.error(line);
        else if (res.statusCode >= 400) log.api.warn(line);
        else log.api.info(line);
      });
      next();
    });
  });
}

// Healthcheck
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    product: 'PathfolioApp API',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

// Mount API modules (public URL contract is unchanged)
//
// Express 4 does not forward rejected promises from `async` handlers, so a
// single failed `await` (e.g. `read ECONNRESET` from a recycled MySQL socket)
// escaped as an unhandled rejection and killed the process. `wrapRouter`
// rewrites each registered handler to hand its rejection to `next(err)`, which
// lands in the error handler below instead of the crash dump. Mounting happens
// after wrapping because a mounted sub-router is referenced by its parent layer.
for (const router of [onboardingRoutes, authRoutes, profileRoutes, publicShareRoutes, storyRoutes, settingsRoutes, notificationRoutes, preferenceRoutes, resumeRoutes, studentRecordRoutes, adminRoutes, recruitmentRoutes, recruiterRoutes, recruiterRecruitmentRoutes, recruiterHistoryRoutes, opportunityRoutes, announcementRoutes, mobileRoutes]) {
  wrapRouter(router);
}

app.use('/api/onboarding', onboardingRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/mobile', mobileRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/public-profile', publicShareRoutes);
app.use('/api/story', storyRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/preference', preferenceRoutes);
app.use('/api/resumes', resumeRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/admin/recruitment', recruitmentRoutes);
app.use('/api/recruiter', recruiterRoutes);
app.use('/api/recruiter/recruitment', recruiterRecruitmentRoutes);
app.use('/api/recruiter/recruitment', recruiterHistoryRoutes);
app.use('/api/opportunities', opportunityRoutes);
app.use('/api/announcements', announcementRoutes);
app.use('/__/auth', firebaseAuthProxy);

// 404 Handler for undefined API routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Endpoint ${req.method} ${req.path} not found on PathfolioApp API.`
  });
});

// Error handling middleware
app.use(errorHandler);

// Cover handlers registered directly on the app (health, 404) and any added
// later, so a rejected promise can never escape the Express stack again.
wrapRouter(app._router);

module.exports = app;
