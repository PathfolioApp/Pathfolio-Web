const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const config = require('./config');
const errorHandler = require('./shared/errorHandler');
const { wrapRouter } = require('./shared/asyncHandler');
const log = require('./shared/logger');
const apiKeyAuth = require('./shared/apiKeyAuth');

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
const adminRoutes = require('./modules/admin/admin.routes');
const recruitmentRoutes = require('./modules/admin/recruitment.routes');
const recruiterRoutes = require('./modules/recruiters/recruiter.routes');
const recruiterRecruitmentRoutes = require('./modules/recruiters/recruitment.routes');
const recruiterHistoryRoutes = require('./modules/recruiters/recruitmentHistory.routes');
const announcementRoutes = require('./modules/announcements/announcements.routes');
const opportunityRoutes = require('./modules/applications/opportunity.routes');

const app = express();

// Middleware
// Application-level API authentication: machine clients must present the
// shared key (X-API-Key or Authorization: Bearer) when API_KEY is configured.
// Transparent when unset, so local/volatile development needs no key.
app.use(apiKeyAuth);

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
  allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key']
};

const requestHostname = url => {
  try { return new URL(url).hostname.toLowerCase(); } catch { return ''; }
};

app.use(cors((req, callback) => {
  const origin = req.headers.origin;
  const host = (req.headers.host || '').split(':')[0].toLowerCase();
  // Subdomain-equals-site: api.pathfolio.potenfyr.in -> pathfolio.potenfyr.in
  const parentSite = host.includes('.') ? host.split('.').slice(1).join('.') : '';

  if (!origin
    || config.clientOrigins.includes(origin)
    || (host && requestHostname(origin) === host)
    || (parentSite && requestHostname(origin) === parentSite)) {
    // `origin: true` echoes the request Origin; combined with credentials
    // this is what the matching allowed origin needs to see.
    return callback(null, { ...corsBaseOptions, origin: true });
  }

  // No CORS headers -> the browser blocks the response, but the request
  // still runs server-side. Log once per rejection so deployments can see
  // exactly which origin was refused and which hosts the API serves.
  log.api.warn(`CORS: rejecting origin ${origin} (api host=${host || 'unknown'}, allowlist=${config.clientOrigins.join(', ') || 'empty'})`);
  return callback(null, { ...corsBaseOptions, origin: false });
}));

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

if (config.nodeEnv === 'development') {
  // Compact request log through the scoped logger for consistent line format.
  app.use(morgan(':method :url :status - :response-time ms', {
    stream: { write: message => log.api.info(message.trim()) }
  }));
}

// Healthcheck
app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    product: 'PathfolioApp API',
    version: '1.0.0',
    port: config.port,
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
for (const router of [onboardingRoutes, authRoutes, profileRoutes, publicShareRoutes, storyRoutes, settingsRoutes, notificationRoutes, preferenceRoutes, resumeRoutes, adminRoutes, recruitmentRoutes, recruiterRoutes, recruiterRecruitmentRoutes, recruiterHistoryRoutes, opportunityRoutes, announcementRoutes]) {
  wrapRouter(router);
}

app.use('/api/onboarding', onboardingRoutes);
app.use('/api/auth', authRoutes);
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

// 404 Handler for undefined API routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Endpoint ${req.method} ${req.originalUrl} not found on PathfolioApp API.`
  });
});

// Error handling middleware
app.use(errorHandler);

// Cover handlers registered directly on the app (health, 404) and any added
// later, so a rejected promise can never escape the Express stack again.
wrapRouter(app._router);

module.exports = app;
