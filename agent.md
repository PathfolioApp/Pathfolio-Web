# agent.md - PathfolioApp Engineering Guide

This document defines the architecture, conventions, security invariants, verification commands, and operational rules for AI agents and engineers working on PathfolioApp (`Pathfolio-Web`).

## 1. Repository Layout

- `api/` - Express 4 REST API (CommonJS), MySQL (`mysql2`), Firebase Admin / REST auth verification, Cloudflare R2 and Cloudinary media storage, Puppeteer PDF rendering, AI gateway (Gemini, Groq, OpenAI-compatible), FCM push notifications.
  - `api/index.js` - Vercel serverless entrypoint (lazy idempotent store initialization).
  - `api/src/server.js` - Standalone HTTP server entrypoint with graceful shutdown.
  - `api/src/app.js` - Express app wiring, security headers, CORS, CSRF origin check, request logging, route mounts, error handler.
  - `api/src/config/index.js` - Environment-driven configuration with safe bounds.
  - `api/src/shared/` - Cross-cutting infrastructure (auth middleware, session tokens, rate limiting, DB pool & diagnostics, logger, error handler, email, AI gateway, audit log, notification bus).
  - `api/src/modules/` - Feature domains (`access`, `admin`, `announcements`, `applications`, `auth`, `mobile`, `notifications`, `onboarding`, `preferences`, `recruiters`, `resumes`, `students`).
  - `api/scripts/` - Unit tests (`*.test.js`, `*.test.cjs`), audit/smoke scripts, seeders, and `verify-async-safety.js`.
- `frontend/` - React 18 + Vite 5 + React Router 6 SPA (ES modules).
  - `frontend/src/app/` - Config, `AuthProvider`, routes, role guards, `apiClient`, Firebase auth, logger.
  - `frontend/src/components/` - Shared layout and UI primitives (`ui/`, `layout/`).
  - `frontend/src/layouts/` - Public, Auth, Student, Recruiter, Admin shells.
  - `frontend/src/modules/` - Feature portals (`public`, `auth`, `student`, `recruiter`, `admin`).
  - `frontend/src/styles/` - Design tokens (`tokens.css`) and global styles (`global.css`).
- `mobile/` - Flutter Android companion app (Dart 3, Material 3).
  - `mobile/lib/` - API client, auth/account, onboarding, student portal, profile, resumes, push notifications, shared UI theme (`ui.dart`).
  - `mobile/android/` - Gradle Kotlin DSL configs, AndroidManifest, native FCM service (`PathfolioMessagingService.kt`).
- `shared/` - Cross-runtime ES modules shared by API and frontend (`access/can.mjs`, `content/policies.mjs`, `resume/resumeDocument.mjs`, `resume/skillCategories.mjs`).
- `scripts/check-copy.js` - Copy guard preventing em-dash filler in UI code.
- `docs/` - Architecture/product docs, screenshots, and `AUDIT_PLAN.md`.

## 2. Hard Rules & Conventions

1. **No Em Dashes**: Never introduce literal em dashes (`—`, `&mdash;`, `&#8212;`, `&#x2014;`) in UI copy, docs, comments, or source code. Use commas, colons, parentheses, ` - `, or ` · `. In regex character classes that must match Unicode em dashes (for resume/JD parsing), use the escape `\u2014`.
2. **Preserve Features & Contracts**: Do not remove features, UI elements, routes, API fields, or database columns unless proven dead and unreferenced across web, API, and mobile.
3. **Check Dependencies & Dependents First**: Before modifying or removing any export, function, route, CSS class, or package, search across `api/`, `frontend/`, `mobile/`, `shared/`, and `scripts/` to verify all callers.
4. **Transactional Changes**: Make small, atomic, reversible edits. Verify with tests/lint/build after each logical batch. Revert cleanly if a change breaks behavior.
5. **Express Async Safety**: Every async Express handler must reject into `next(err)` via `wrapRouter`. Always verify with `node api/scripts/verify-async-safety.js` after touching routes or middleware.
6. **Error Handling & Logging**:
   - Use `api/src/shared/logger.js` (never raw `console.log` in API request paths).
   - Use `frontend/src/app/services/logger.js` (avoid noisy `debug`/`info` logs in production builds).
   - Never log secrets, passwords, raw request bodies, auth tokens, query tickets, or sensitive family/personal context.
   - Never leak stack traces or internal DB errors to HTTP clients in production.
   - Return `503` for transient DB socket errors and preserve `4xx` status from `err.statusCode || err.status`.
7. **Security Invariants**:
   - Never bypass `authenticate`, `requireAdmin`, `requireRecruiter`, or permission checks.
   - Use parameterized SQL queries (`?` placeholders) exclusively. Never interpolate user input into SQL identifiers or values.
   - Validate and sanitize all file uploads (MIME type, magic bytes, extension, size limits) and guard file paths against traversal.
   - Escape all untrusted strings interpolated into HTML (PDF resume rendering, emails). Never allow `javascript:`, `data:`, or `vbscript:` URLs in `href`/`src`.
   - Enforce `Origin`/CSRF checks on cookie-authenticated state-changing endpoints.
   - Do not trust spoofable headers (`X-Real-IP`, `X-Forwarded-For`) blindly beyond configured proxy hops.
   - Keep `SameSite` and `Secure` cookie attributes consistent (`SameSite=None` requires `Secure=true`).
8. **Git & Secrets**:
   - Never commit `.env`, API keys, signing keys (`*.jks`, `*.keystore`), or service-account JSON files.
   - Never force-push or rewrite shared history.

## 3. Design System Parity

See `DESIGN.md` for full specifications. Key points:
- Warm paper background (`#FBF9F5`), white cards (`#FFFFFF`), forest green primary (`#264E36`), sage accents (`#DCE8DF`, `#4A7A5D`).
- Typography: `Newsreader` (editorial serif headings) + `Inter` (UI/body).
- Mobile touch targets must stay at least `48dp`.
- Every form control should have an accessible label (`htmlFor`/`id` or `aria-label`).

## 4. Verification Commands

Run from repository root (`D:\CODE\Pathfolio-Web`):
- Copy guard: `npm run check:copy`
- API async safety: `node api/scripts/verify-async-safety.js`
- Frontend lint: `npm --prefix frontend run lint`
- Frontend build: `npm --prefix frontend run build`
- Offline unit tests:
  `node --test api/scripts/jd-analyzer.test.js api/scripts/resume-parser.test.js api/scripts/resume-tailoring.test.js api/scripts/resume-pdf.test.js api/scripts/story-ai.test.js api/scripts/story-client.test.js api/scripts/studio-viewport.test.js api/scripts/profile-edits.test.js api/scripts/profile-milestone-timestamps.test.js api/scripts/personal-api-keys.test.js api/scripts/mobile-fcm.test.js frontend/src/modules/student/dashboard/utils/dashboardModel.test.js`
- Mobile (when Flutter SDK is installed): `flutter analyze` and `flutter test` inside `mobile/`

## 5. Multi-Platform Contract Notes

- API base path is `/api/*`. Avoid double `/api/api` prefixes (mobile `api.dart` and frontend `apiClient.js`).
- Shared permissions helper: `shared/access/can.mjs` (used by frontend and mirrored by backend permission checks).
- Shared resume HTML generator: `shared/resume/resumeDocument.mjs` (used by both frontend Resume Studio preview/print and API Puppeteer PDF export). Keep layout, escaping, and date parsing behavior in sync.
- Android App Links rely on `frontend/public/.well-known/assetlinks.json` and `mobile/android/app/src/main/AndroidManifest.xml`.
