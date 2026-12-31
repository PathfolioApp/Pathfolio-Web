# PathfolioApp Comprehensive Audit & Production-Hardening Plan

Started: 2026-12-31
Workspace: `D:\CODE\Pathfolio-Web`
Baseline Branch: `main` (commit `d884b5b`)

## Baseline Diagnostics

| Check | Result | Notes |
| --- | --- | --- |
| `node scripts/check-copy.js` | PASS | 0 em-dashes in `frontend/src` |
| Repo-wide em-dash scan | 40 lines found | Regex classes, test fixtures, Vite config, `.env.example`, `.vercel/README.md`, `check-copy.js` |
| `node api/scripts/verify-async-safety.js` | PASS | 18 routers, 726 handlers, 130 async handlers, 0 unwrapped |
| `npm --prefix frontend run lint` | FAIL (66 errors, 35 warnings) | Unused imports/vars, `no-undef` (`AbortController`), `preserve-caught-error`, `no-useless-assignment`, `exhaustive-deps`, `jsx-a11y` |
| `npm --prefix frontend run build` | PASS (with warnings) | Main chunk 526.68 kB (>500 kB), `apiClient.js` mixed static/dynamic import |
| Offline `node --test` suites | 129/130 PASS | 1 pre-existing failure: `story-ai.test.js:232` missing `node:async_hooks` stub in VM sandbox |
| `flutter analyze` / `flutter test` | Unavailable | `flutter` binary not found in `PATH` |
| Working tree pre-existing diff | `mobile/pubspec.lock` | `http_parser` dependency changed from `transitive` to `direct main` (leaving untouched unless verified) |

## Audit Scope & Phases

- **Phase 0**: Baseline checks, `agent.md`, and `docs/AUDIT_PLAN.md`
- **Phase 1**: Root configs, `shared/`, `scripts/`, `api/index.js`, `api/src/server.js`, `api/src/app.js`, `api/src/config/index.js`
- **Phase 2**: `api/src/shared/` (security, auth, DB, logging, error handling, AI, email, rate limiting, CORS/origins)
- **Phase 3**: `api/src/modules/` (every route, controller, service, store across all 12 modules)
- **Phase 4**: `frontend/src/` (every JS/JSX/CSS file across app shell, layouts, components, public, auth, onboarding, student, recruiter, admin)
- **Phase 5**: `mobile/` (every Dart file, test, Android Gradle/Manifest/Kotlin file, scripts)
- **Phase 6**: Dependencies, `api/scripts/`, documentation grammar/em-dashes, full verification, final commit & push

---

## Issue Tracker

Status legend: `[ ]` Pending · `[~]` In Progress · `[x]` Fixed & Verified · `[-]` Reviewed / No Change Needed (with note)

### Phase 1: Root Configs, `shared/`, `scripts/`, & API Entrypoints
- [x] **P1-01** `[HIGH]` `api/src/shared/errorHandler.js`: Respect `err.statusCode || err.status` and guard `res.headersSent` (fixed in Phase 2).
- [x] **P1-02** `[HIGH]` `api/src/shared/logger.js`: Default prod level to `info`, structured JSON option, request IDs, URL redaction, multi-line stack (fixed in Phase 2).
- [x] **P1-03** `[MED]` `api/src/app.js`: Removed unused `morgan` import, added `Content-Security-Policy` and `Permissions-Policy` API headers, removed `port` from `/api/health`, switched 404 message from `req.originalUrl` to `req.path`, moved `apiKeyAuth` after `cors` and `checkCookieOrigin`.
- [x] **P1-04** `[MED]` `api/src/server.js`: Close HTTP server before tearing down DB pools and PDF browser during graceful shutdown (with 5s unref fallback timer).
- [x] **P1-05** `[MED]` `api/src/config/index.js`: Validated `sessionCookie.sameSite` against `['lax', 'strict', 'none']` and enforced `secure: true` when `sameSite === 'none'`.
- [x] **P1-06** `[LOW]` `api/index.js`: Replaced raw `console.error` with `log.startup.error` on initialization failure.
- [x] **P1-07** `[MED]` `shared/resume/resumeDocument.mjs`: Replaced literal em-dashes in regexes with `\u2014`, escaped `'` in `escapeHtml`, added `rel="noopener noreferrer"` on `target="_blank"` anchors, removed unused `profileData` arg and unused `formatLinkDisplay` alias, hardened `ensureUrl` against non-http/https schemes, disambiguated generated education IDs.
- [x] **P1-08** `[LOW]` `shared/resume/skillCategories.mjs`: Guarded `categorizeSkill` against null/non-string inputs.
- [-] **P1-09** `[LOW]` `scripts/check-copy.js`: Reviewed; intentionally keeps literal regex test strings in comments/checks (will review in Phase 6 em-dash sweep).
- [x] **P1-10** `[LOW]` `api/src/shared/clientIp.js`: Prefer Express `req.ip` before `x-real-ip` (fixed in Phase 2).
- [x] **P1-11** `[LOW]` `frontend/vite.config.js` & `api/.env.example`: Removed em dashes.

### Phase 2: `api/src/shared/` Deep Audit
- [x] **P2-01** `[CRITICAL]` `asyncHandler.js:44-56`: Fixed 4-arg error middleware `next` invocation (uses `arguments[3]` when `arity === 4`).
- [x] **P2-02** `[HIGH]` `clientIp.js:8-19`: Prefer Express's `req.ip` before `X-Real-IP` to prevent rate-limit spoofing.
- [x] **P2-03** `[HIGH]` `requestOrigins.js`: Normalized `req.path` (lowercase + strip trailing slashes) in `startsSession`; stripped trailing slashes on `config.clientOrigins` entries.
- [x] **P2-04** `[HIGH]` `errorHandler.js`: Guarded `res.headersSent`, handled `err == null`, read `err.statusCode ?? err.status` clamped to `400..599`, handled invalid JSON cleanly, fixed multi-line stack logging, added `requestId` to responses.
- [x] **P2-05** `[HIGH]` `logger.js`: Defaulted prod level to `info`, fixed non-TTY `useColors()`, added `LOG_FORMAT=json`, added CR/LF/ANSI sanitization & `redactUrl()`, added `requestId` correlation, updated `app.js` with `X-Request-Id` and redacted URL logging.
- [x] **P2-06** `[HIGH]` `gemini.service.js`: Sent API key via `x-goog-api-key` header, filtered thinking parts, fixed `.trim()` before fence-stripping, added `maxOutputTokens: 4096`, canceled error body, replaced raw `console.warn` with `logger`.
- [x] **P2-07** `[MED]` `permissions.js`: Fail closed if `requirePermission()` receives 0 permissions or non-array permissions.
- [x] **P2-08** `[MED]` `authenticate.js`: Guarded `Array.isArray(student.permissions)`; distinguished revoked/expired key (`401`) from rate-limited key (`429`).
- [x] **P2-09** `[MED]` `rateLimit.js`: Added `MAX_BUCKETS` cap against memory exhaustion, fixed JSDoc comment, added optional limiter `name`.
- [x] **P2-10** `[MED]` `db.js`: Used `??` instead of `||` for numeric/password defaults, removed `PROTOCOL_ENQUEUE_AFTER_QUIT`, narrowed `TRANSIENT_MESSAGE`.
- [x] **P2-11** `[MED]` `dbDiagnostics.js`: Routed through `logger`, guarded unknown scope, fixed misleading URL-encoding password hint and stale Postgres note.
- [x] **P2-12** `[MED]` `auditLog.service.js`: Guarded array/object query params, trimmed `action`/`entityType`, guarded `JSON.stringify`/`JSON.parse`, fixed in-memory `'null'` search, removed dead `row.Detail`.
- [x] **P2-13** `[MED]` `email.service.js`: Validated `ctaUrl` scheme, set `statusCode = 503` in `sendPasswordResetEmail`, checked `config.bootstrapAdminEmail`, fixed punctuation/grammar.
- [x] **P2-14** `[MED]` `aiGateway.service.js`: Capped fallback JSON size (supporting both `.text()` and mock `.json()`), parsed hostnames via `URL`, parsed HTTP-date `Retry-After`, moved `onUsage` safely after validation, prevented cross-provider `config.ai.model` bleed.
- [x] **P2-15** `[MED]` `notificationBus.js`: Guarded `studentId` type, `try/catch` push enqueue & `JSON.stringify`, skipped destroyed/ended responses.
- [x] **P2-16** `[LOW]` `sessionToken.js`: Allowed `\s+` in Bearer match.
- [x] **P2-17** `[LOW]` `api/scripts/story-ai.test.js`: Stubbed `node:async_hooks`/`node:crypto`/`./clientIp` and matched updated logger format (30/30 pass!).

### Phase 3: `api/src/modules/` Deep Audit

#### Access, Auth, Onboarding, Preferences, Notifications, Announcements, Mobile
- [x] **P3-A1** `[CRITICAL]` `auth/firebaseAuthProxy.js`: Stripped `cookie` header (no `pf_session` leak), added `/__/auth/*` subpath allowlist & path traversal rejection, allowlisted upstream headers, stripped `pf_session` from `Set-Cookie`, capped response buffer at 2MB, properly encoded form-encoded POST bodies, returned 502/504 on errors.
- [x] **P3-A2** `[HIGH]` Checked `config.bootstrapAdminEmail` alongside `admin@kiit.ac.in` in `auth.service.js`, `emailLoginLinks.js`, and `email.service.js`.
- [x] **P3-A3** `[HIGH]` `preferences/preference.routes.js`: Fixed `softAuthenticate` (never sends 401/403), checked `student.blocked` on POST, logged DB errors, added `Cache-Control: no-store`.
- [x] **P3-A4** `[HIGH]` `auth/auth.routes.js` & `onboarding/onboarding.controller.js`: Forwarded unexpected 5xx errors to `next(error)` instead of leaking internals; logged unexpected errors; preserved `statusCode` in `complete()`.
- [x] **P3-A5** `[HIGH]` `auth/emailLoginLinks.js`: Wrapped DELETE+INSERT in transaction, fixed double rollback, dropped raw comma-separated `clientOrigin`.
- [x] **P3-A6** `[MED]` Added rate limits on `onboarding/verify-roll-number`, `onboarding/verify-email`, `notifications/stream-ticket`, `mobile/devices`; capped password length in `auth.service.js`.
- [x] **P3-A7** `[MED]` `onboarding/onboarding.controller.js`: Guarded null student after insert/verify, passed `userAgent` to `authService.register()`.
- [x] **P3-A8** `[MED]` `notifications/notification.routes.js`: Checked `mustChangePassword` in `sseAuth`, attached `req.on('close')` before `flushHeaders()`, cleared `keepAlive` on write error, cleared ticket timer on consume, capped `streamTickets` map, added `Cache-Control: no-store`.
- [x] **P3-A9** `[MED]` `mobile/fcm.service.js` & `push.service.js`: Guarded `activeDevices([])`, caught malformed base64 service-account JSON, logged FCM error details, isolated Expo batch failures, capped `receipts` map.
- [x] **P3-A10** `[MED]` `access/accessStore.js` & `personalKeys.js`: Fixed mojibake `administrator?s` & curly apostrophe, stripped `passwordHash` in `resolve()`, guarded `RELEASE_LOCK`, guarded null inputs, distinguished revoked/expired keys from rate limits.
- [x] **P3-A11** `[LOW]` `auth/passwordResets.js`: Used `log.mail.error`.

#### Admin, Applications & Recruiters
- [x] **P3-B1** `[CRITICAL]` Cross-company IDOR fixed: Removed weak `recruiterToken.includes(token)` substring matching in `admin/recruitment.service.js` and `recruiters/recruitmentHistory.routes.js`; removed `domainLabel === companySlug` spoofing in `recruiters/recruitment.routes.js`.
- [x] **P3-B2** `[CRITICAL]` Cross-company fallback leakage fixed: Removed `recruiters[0]` fallback in `resolveRecruiterForCompany` and notify-all-recruiters fallback in `notifyRecruitersForCompany`.
- [x] **P3-B3** `[HIGH]` Recruiter leaks fixed: Stripped `internalNote` in `GET /jobs/:id/applications`, blocked recruiter edits on published/closed/archived jobs.
- [x] **P3-B4** `[HIGH]` Broken endpoints fixed: Added `archiveJobPost` on `adminContent.service.js` (fixed `DELETE /jobs/:id`), fixed actor attribution in `resolveResumeForShare`, guarded missing student in `getShareForRecruiter`, returned 404 on missing `GET /job-posts/:id`.
- [x] **P3-B5** `[HIGH]` Validated `job.applicationUrl` with `safeOptionalHttpUrl` in `adminContent.service.js`.
- [x] **P3-B6** `[HIGH]` Eligibility fixes: Preserved `maxHistoricalBacklogs` & `maxGapYears` in `createJob`/`updateJob`, fixed department (`EE` in `CSE`) and batch (`202` in `2026`) exact token matching, fixed `0` salary coercion.
- [x] **P3-B7** `[HIGH]` Fixed `publishJob` duplicate notifications and `updateApplication` firing notifications on `internalNote`-only updates; blocked feedback on revoked shares in `recordShareFeedback`.
- [x] **P3-B8** `[MED]` `embedding.service.js`: Sent Gemini key via `x-goog-api-key` header, replaced `console.warn` with `logger`, fixed `fall back` typo, removed array spread in `cosineSimilarity`.
- [x] **P3-B9** `[MED]` `jdAnalyzer.service.js`: Replaced literal em-dashes in regexes with `\u2014`.
- [x] **P3-B10** `[LOW]` Fixed `gemini.service.js` `logger.describeError` bug; removed unused `JOB_STATUSES` & `positiveDrives`; updated VM test stubs (`jd-analyzer.test.js`, `resume-parser.test.js`, `settings-api.test.js`).

#### Students & Resumes (`api/src/modules/students/`, `api/src/modules/resumes/`)
- [x] **P3-S1** `[HIGH]` `profile.service.js`: Allowlisted writable `profileSettings` keys (prevents mass-assignment of `publicShare`/`savedSearches`/`consentChoices`).
- [x] **P3-S2** `[HIGH]` `publicShare.routes.js` & `auth.service.js`: Stripped `publicShare.tokenHash` from `publicStudent()`, validated `:token` hex format, prevented view-count write from resurrecting revoked shares, fixed object-shaped GitHub link extraction, added `Cache-Control: private, no-store`.
- [x] **P3-S3** `[HIGH]` `resumePdf.service.js`: Case-insensitive `<head>` CSP injection with fallback, fixed concurrency slot leak on timeout, replaced curly apostrophe.
- [x] **P3-S4** `[HIGH]` `tailorResume.service.js`: Removed PII console logging, routed through `logger`, sent Gemini key via `x-goog-api-key` header, returned proper 400/404 status codes, replaced regex `\u2014`.
- [x] **P3-S5** `[MED]` `profile.service.js`: Stripped CR/LF/control chars in `sanitizeDocFilename`, guarded `values.fullName` type & null student in achievements, removed duplicate `safe()` & unused `current()`.
- [x] **P3-S6** `[MED]` `profileDiff.js` & `storyContent.js`: Guarded `index < 0` before `splice()`, rejected whitespace-only `cgpa`.
- [x] **P3-S7** `[MED]` `resumeStore.js`, `resumeAnalysis.js`, `resumeValidation.js`, `r2.service.js`: Fixed `setDefault` race, fixed regex escaping bug in `cleanRecordTitle`, stripped CR/LF in resume filenames, logged R2 delete errors, replaced regex `\u2014`.

### Phase 4: `frontend/src/` Deep Audit

#### Admin & Recruiter (`frontend/src/modules/admin/`, `frontend/src/modules/recruiter/`)
- [x] **P4-AR-01** `[HIGH]` `admin/utils/adminHelpers.jsx`: Rejected protocol-relative URLs (`//evil.com`) in `safeHref()`.
- [x] **P4-AR-02** `[HIGH]` Wrapped unsafe `href`s with `safeHref()` and `rel="noopener noreferrer"` in `UserWorkspace.jsx`, `JDWorkspace.jsx`, `CompanyRelationshipPage.jsx`, and `SharedCandidates.jsx`.
- [x] **P4-AR-03** `[HIGH]` Hardened CSV export escaping against formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`, `|`) in `ApplicationWorkspace.jsx`, `JDWorkspace.jsx`, and `StudentSearchWorkspace.jsx`.
- [x] **P4-AR-04** `[HIGH]` `ApplicationWorkspace.jsx`: Fixed double-update bug in `handleApplyBulkStatus()` (now reloads once via `onReload` prop instead of firing N redundant PATCHes).
- [x] **P4-AR-05** `[HIGH]` `AdminPage.jsx`: Fixed local timezone conversion for `applicationDeadline` and stopped overwriting existing `applicationForm` when editing a job.
- [x] **P4-AR-07** `[MED]` `SharedCandidates.jsx`: Used `apiUrl()` for resume preview URL, added `aria-label` on resume `<select>`, added `safeHref()`.
- [x] **P4-AR-11** `[MED]` Fixed mojibake `?` characters in `UserWorkspace.jsx:187,223` (`Loading users...`, `·`).
- [x] **P4-AR-12** `[MED]` Fixed ALL ESLint errors across Admin & Recruiter (0 errors!).

#### Student (`frontend/src/modules/student/`)
- [x] **P4-ST-02** `[HIGH]` Replaced hardcoded personal name in `ResumeStudioPage.jsx` placeholder (`Software_Engineer_Resume.pdf`).
- [x] **P4-ST-04** `[HIGH]` Fixed ALL ESLint errors across Student module (added `AbortController` global in `eslint.config.js`, added `{ cause: error }` in `resumeApi.js`, fixed `no-useless-assignment`, removed all unused imports/vars/dead helpers).
- [x] **P4-ST-05** `[MED]` Fixed `"1 moments"` pluralization in `StoryPage.jsx`.
- [x] **P4-ST-07** `[MED]` Fixed mojibake `?` characters in `ProfileEditPage.jsx:1411,1440` and `SecurityPage.jsx:86,91`.

#### Core, Auth, Onboarding, Public, Layouts & UI
- [x] **P4-C1** `[CRITICAL]` `OnboardingContext.jsx`: Stripped `credentials` (plaintext passwords!) and `familyContext` before saving to `localStorage`; cleared `rollNumber` on invalid email; reset `consentGiven` when details cleared.
- [x] **P4-C2** `[HIGH]` `PublicProfilePage.jsx`: Validated all URLs with `safeHref()`, encoded `:token`, switched to `useParams()`, added abort/stale guard, added `aria-label` on icon links.
- [x] **P4-C3** `[HIGH]` `SignInPage.jsx` & `PendingVerificationPage.jsx`: Removed `VITE_FIREBASE_*` leak from user error UI, scrubbed `?magicToken=` / `?token=` via `replaceState`, added `{ replace: true }`, guarded StrictMode double-consume, moved password toggle outside `<label>`, fixed comma splice.
- [x] **P4-C4** `[HIGH]` Gated `debug`/`info` in `frontend/src/app/services/logger.js` behind `import.meta.env.DEV`.
- [x] **P4-C5** `[MED]` Fixed `LandingPage.jsx` infinite `onError` loop, `TabFade.jsx` stuck `stage === 'out'`, `ReviewSummary.jsx` `consentGiven` display, `Header.jsx` Escape focus steal, `ConsentBanner.jsx` timeout cleanup, `ErrorBoundary.jsx` `/` redirect, `guards.jsx` mojibake `don't` & admin portal switch, `notificationApi.js` `encodeURIComponent`, `TagSelector.jsx` case-insensitive dedupe & unused `levelOf`, `AiToast.jsx` `role`/`aria-live` & safe actionLink, `Modal.jsx` unused `Button`.

### Phase 5: `mobile/` Deep Audit
- [x] **P5-01** `[CRITICAL]` Deep link security & auth resume check (`main.dart`): Cleared local session when `/api/auth/me` returns `{ student: null }` on HTTP 200. (Full confirmation UX logged as follow-up.)
- [x] **P5-02** `[HIGH]` `api.dart`: Cleared local session in `finally` on sign-out even offline, decoded error body as UTF-8, used `singleOrNull` in `pdfUpload`.
- [x] **P5-03** `[HIGH]` `onboarding.dart`: Checked `/api/onboarding/check-email` `{ available: false }` before advancing; guarded `showDatePicker` `firstDate`/`lastDate` bounds.
- [x] **P5-04** `[HIGH]` `resumes.dart`: Preserved `summary` `{ text }` object shape and `skills.raw` array when editing in mobile Studio.
- [x] **P5-05** `[MED]` `ui.dart`: Filtered `key` and `fileId` internal storage fields in `facts()`.
- [x] **P5-06** `[MED]` `push.dart`: Removed unused `dart:async`, cleared local push registration in `finally` on `disable()` even offline.
- [x] **P5-07** `[MED]` `account.dart`, `profile.dart`, `student.dart`: Rendered `linkStatus`/`googleError` when `!firebaseAvailable` using semantic `#A83232` error color; used `singleOrNull` in `updatePhoto`; trimmed `fullName` in Dashboard greeting.
- [x] **P5-08** `[MED]` `android/app/build.gradle.kts`: Required all signing env vars (`PATHFOLIO_KEYSTORE_PASSWORD`, `PATHFOLIO_KEY_ALIAS`, `PATHFOLIO_KEY_PASSWORD`) when `PATHFOLIO_RELEASE == "true"`.
- [x] **P5-09** `[LOW]` `mobile/scripts/release-android.ps1`: Added `$LASTEXITCODE` checks after `gh release upload` and fixed printed tag (`$versionTag` instead of hardcoded `android-v`).

### Phase 6: Dependencies, `api/scripts/`, Docs & Final Verification
- [-] **P6-01** Documented `api/package.json` unused `morgan` devDependency and circular `pathfolio-app-workspace: file:..` entry (left lockfiles untouched for safety; run `npm uninstall morgan` when regenerating lockfiles).
- [x] **P6-02** Removed ALL remaining literal em dashes across `api/scripts/`, `.vercel/README.md`, `scripts/check-copy.js`, `agent.md`, and `docs/AUDIT_PLAN.md` (0 em-dash lines repo-wide!).
- [x] **P6-03** Final verification suite passed: `check:copy` (clean), `verify-async-safety.js` (730 handlers, 0 unwrapped), `frontend` lint (0 errors), `frontend` build (pass), `flutter analyze` (No issues found), `flutter test` (All tests passed), API unit tests (all passing), repo-wide em-dash scan (`TOTAL_EM_DASH_LINES=0`).
