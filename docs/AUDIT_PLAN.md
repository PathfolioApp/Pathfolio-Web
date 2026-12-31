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
- [ ] **P3-A1** `[CRITICAL]` `auth/firebaseAuthProxy.js`: Strip `cookie` header (prevents `pf_session` leakage to Firebase!), add `/__/auth/*` subpath allowlist, validate copied headers (`Set-Cookie`, `Location`), cap response buffer, handle form-encoded POST bodies (mount before body parsers or forward raw body), return 502/504 on timeout.
- [ ] **P3-A2** `[HIGH]` Hardcoded `admin@kiit.ac.in` misses custom `config.bootstrapAdminEmail` in `auth.service.js:191`, `emailLoginLinks.js:31`, `onboarding.service.js:103`, `email.service.js:109`.
- [ ] **P3-A3** `[HIGH]` `preferences/preference.routes.js:8-16,25-26`: Fix `softAuthenticate` (currently sends 401/403 instead of returning `{ choice: null }`), check `student.blocked` on POST, stop swallowing DB write errors.
- [ ] **P3-A4** `[HIGH]` `auth/auth.routes.js:43,56,66,76` & `onboarding/onboarding.controller.js:47,65,75`: Do not leak raw internal `error.message` with 400/401 on unexpected 5xx errors; log unexpected errors.
- [ ] **P3-A5** `[HIGH]` `auth/emailLoginLinks.js:46-50,58-62,89-97`: Wrap DELETE+INSERT in transaction, fix double rollback, don't include raw comma-separated `clientOrigin`, consider `#token=` fragment (preserving backward compat with query param for mobile/old links).
- [ ] **P3-A6** `[MED]` Rate limits & enumeration: `onboarding.routes.js:17,23` (verify-roll-number, verify-email), `notification.routes.js:18-23` (stream-ticket cap + clear timeout), `mobile.routes.js:28` (devices cap), `auth.service.js:160-176` (password length cap + dummy scrypt for timing), `auth.routes.js:47-58` (email-link enumeration).
- [ ] **P3-A7** `[MED]` `onboarding/onboarding.service.js`: Atomic `consumeEmailVerification`, delete token if SMTP fails, validate `rollNumber` format and uniqueness on verify, validate `token` type, persist `completedAt`, handle `ER_DUP_ENTRY` as 409, deduplicate `INSTITUTIONAL_EMAIL_PATTERN` (allowing dotted local-parts if intended).
- [ ] **P3-A8** `[MED]` `notifications/notification.routes.js:22,26-39`: Check `mustChangePassword` in `sseAuth`, attach `req.on('close')` BEFORE `flushHeaders()`/`write()`, clear keepAlive on write error, clear ticket cleanup timeout on consume, add `Cache-Control: no-store`.
- [ ] **P3-A9** `[MED]` `announcements/announcementsStore.js:13,72-77,134-143,165-196`: Prevent `publishDue` head-of-line starvation, guard `new URL`, fallback `systemRoleId(student)`, add `LIMIT`/pagination safeguards.
- [ ] **P3-A10** `[MED]` `mobile/push.service.js` & `fcm.service.js` & `mobile.routes.js`: Guard `activeDevices([])` empty `IN ()`, check `blocked` in fallback session lookup, try/catch JSON parse of `MOBILE_FCM_SERVICE_ACCOUNT_BASE64`, log FCM failure status/errors, handle invalid `?platform=`, isolate Expo batch failures and bound `receipts` map.
- [ ] **P3-A11** `[MED]` `access/accessStore.js:54-60,89,162,174`: Fix mojibake `administrator?s` & curly apostrophe, strip `passwordHash` in `resolve()`, guard `RELEASE_LOCK` in `finally`, guard null `input`.
- [ ] **P3-A12** `[LOW]` Dead exports/params: `firebase.service.js:81` (`generateEmailSignInLink`), `onboarding.service.js:293` (`validateEmail`), `access/permissions.js:25` (`basePortal`), unused `next` params in `onboarding.controller.js`.
- [ ] **P3-A13** `[LOW]` `auth/firebase.service.js`: Dedupe in-flight cert fetch & refresh on unknown `kid`; `passwordResets.js:35` use `log.mail.error`; `config/index.js:48` bound `emailVerificationTokenTtlMinutes`.

#### Admin, Applications & Recruiters
- [ ] **P3-B1** `[CRITICAL]` Cross-company IDOR: Remove weak `recruiterToken.includes(token)` substring matching in `admin/recruitment.service.js:779-785,880-885` and `recruiters/recruitmentHistory.routes.js:24-28`; remove `domainLabel === companySlug` spoofing in `recruiters/recruitment.routes.js:181-182`; use strict company domain/assignment matching.
- [ ] **P3-B2** `[CRITICAL]` Cross-company fallback leakage: Remove `recruiters[0]` fallback in `admin/recruitment.service.js:723-731` and notify-all-recruiters fallback in `:216-226`.
- [ ] **P3-B3** `[HIGH]` Recruiter data/workflow leaks: Strip `internalNote` & private PII in `recruiter.routes.js:71` (`GET /jobs/:id/applications`), prevent recruiters editing live/approved jobs without re-approval (`recruiter.routes.js:52-56`), prevent spoofing arbitrary `companyId`/`companyName` (`recruiter.routes.js:46`), scope `GET /companies` appropriately.
- [ ] **P3-B4** `[HIGH]` Broken endpoints: `recruiter.routes.js:63` (`DELETE /jobs/:id` calls missing `content.archiveJobPost`), `recruitment.service.js:824` (returns non-existent `/api/recruiter/shared-candidates/:shareId/resume` URL), `admin/recruitment.service.js:749-755` (actor spoofing on `approve-resume`), `admin/admin.routes.js:123` (return 404 when jobPost missing).
- [ ] **P3-B5** `[HIGH]` Stored XSS URL validation: Validate `company.website`, `company.logoUrl`, `job.applicationUrl`, and `attachments[].url` with `safeHttpUrl` in `adminContent.service.js` and `recruitment.service.js`.
- [ ] **P3-B6** `[HIGH]` Eligibility & policy bugs: Keep `maxHistoricalBacklogs` & `maxGapYears` in `createJob`/`updateJob`, fix substring matching on departments (`"EE"` in `"CSE"`) and batches (`"202"`), handle `0` salary/missing CGPA (`Number(null) === 0`), close bracket gaps in `placementPolicy.service.js`, validate `updatePolicy` input.
- [ ] **P3-B7** `[HIGH]` State machine & race bugs: `adminContentStore.js:158-179` (`ON DUPLICATE KEY UPDATE` resets status to `applied`!), `adminContent.service.js:195-210` (status notification fires on internalNote-only edit; publishJob guards), `recruitment.service.js:230-239,311-312,875-895` (revoked share feedback, `1 Jan 1970` date, reopen resets), `adminContentStore.js:58,64` (archived slug conflict, `created_by` overwrite).
- [ ] **P3-B8** `[MED]` Security hardening: Require/audit `student.detail.view` or mask sensitive fields where appropriate, stop raw `error.message` leakage on unexpected 5xx, add rate limits/batch caps on bulk imports/exports/AI endpoints, sanitize `tailor-bulk` filename, send Gemini embedding key via header (`x-goog-api-key`) instead of `?key=`, exclude recruiters from student search/JD results, prefix `|` in CSV export, fix `opportunity.routes.js` (`salaryRange`, `Map`, `crypto.randomUUID`, validate `resumeId`, null checks, size-cap `savedSearches`).
- [ ] **P3-B9** `[MED]` Error logging & swallowed errors: Replace `console.warn` in `embedding.service.js:45,69` with `logger`, log/report errors in `updateApplicationsBulk`, `adminContentStore.js:36`, `adminUser.service.js:22-26`, `opportunity.routes.js:55`; guard `JSON.parse` in stores; fix `recruitmentStore.js:160` duplicate expression & in-memory sorting.
- [ ] **P3-B10** `[LOW]` Dead code & grammar: Remove unused imports/dead helpers (`adminUser.service.js:3,173`, `adminContent.service.js:17,25,89,121,191`, `placementPolicy.service.js:15`, `recruitment.service.js:510`, `recruitmentPriority.service.js:32,52,59,129,202`, `recruitment.routes.js:117`, `recruiterShare.service.js:9`, `recruitmentHistory.routes.js:60`, `opportunity.routes.js:81`), fix `embedding.service.js:68` typo (`fall back`), `studentSearch.service.js:10` formatting, `adminUser.service.js:38` (`updatedBy` -> `updatedAt`), `jdAnalyzer.service.js` regex `\u2014` escapes.

#### Students & Resumes (`api/src/modules/students/`, `api/src/modules/resumes/`)
- [ ] **P3-S1** `[HIGH]` Mass assignment on `profileSettings` in `profile.service.js:215`: allowlist writable keys so callers cannot overwrite `publicShare` or `savedSearches`; require `profile.share` for share changes.
- [ ] **P3-S2** `[HIGH]` `publicShare.routes.js:158-174` & `auth.service.js:145`: Strip `profileSettings.publicShare.tokenHash` from `publicStudent()`; validate `:token` format (`/^[0-9a-f]{32}$/i`); increment `viewCount` without clobbering concurrent `revoked` or `profileSettings` edits; fix object-shaped GitHub link extraction (`:62`); respect `fieldVisibility` for `cgpa`; add `Cache-Control: private, no-store`.
- [ ] **P3-S3** `[HIGH]` `resumePdf.service.js:31-38,158,183`: Case-insensitive `<head>` CSP injection (plus fallback when `<head>` missing); fix concurrency slot leak on timeout (don't decrement `activeExports` until task actually settles); replace curly apostrophe at `:120`.
- [ ] **P3-S4** `[HIGH]` `tailorResume.service.js`: Remove 25 raw `console.*` calls (including PII logging of `fullName`, `jobTitle`, `company`, `institution`), validate/bound `tailoredMeta.roadmapTo100`, send Gemini key via `x-goog-api-key` header instead of `?key=`, pass `currentlyWorking` for projects (`:376`), don't force-overwrite non-KIIT education (`:731`), fix `trimBulletLength` arity (`:1032,1042`), return 404 for missing profile (`:1100`), add untrusted-data fencing around JD prompt, replace regex `\u2014`, remove dead `sanitizeBulletMetrics` and unused locals.
- [ ] **P3-S5** `[MED]` `profile.service.js` & `profile.controller.js`: Validate `companyLogo`, `projects.projectUrl`, `thumbnail` with `safeHttpUrl`; strip CR/LF/control chars in `sanitizeDocFilename`; add rate limits on password change (`settings.routes.js`) and uploads; handle stream errors on `body.pipe(res)`; add `Cache-Control: private, no-store`; remove duplicate `safe()` method & unused `current()` / `email` / `ext` / `contentType`; guard `values.fullName.trim()` and `if (!student)` in achievements; preserve `e.statusCode` in `changePassword`.
- [ ] **P3-S6** `[MED]` `studentStore.js`, `profileEdits.js`, `profileDiff.js`, `storyContent.js`: Guard `saveStudentFields` empty fields & partial `profileSettings` clobber; wrap `deleteUser` in transaction; atomic `consumeEmailVerification`; guard `RELEASE_LOCK` in `finally`; don't mask 5xx as 400 in `profileEdits.js:212`; fix `splice(-1, 1)` in `profileDiff.js:36`; reject whitespace `cgpa` in `storyContent.js:15`.
- [ ] **P3-S7** `[MED]` `resume.controller.js`, `resumeStore.js`, `resumeAnalysis.js`, `r2.service.js`, `resumeValidation.js`: Fix regex escaping bug in `resumeAnalysis.js:121`, replace 16 raw `console.*` calls with `logger`, replace regex `\u2014` in `resumeAnalysis.js` & `resumeValidation.js`, fix `setDefault` race in `resumeStore.js:244-255`, narrow `.catch(() => {})` in `resumeStore.js:275` & `r2.service.js:98`, fix `mode=view` CSP header in `resume.controller.js:270`, handle `body.pipe(res)` errors, fix case-insensitive category check & `ER_DUP_ENTRY` 409, remove unused imports (`mysql`, `config`, `crypto`) and dead `updateLink` / `validateDriveUrl` / `contact` param.

### Phase 4: `frontend/src/` Deep Audit

#### Admin & Recruiter (`frontend/src/modules/admin/`, `frontend/src/modules/recruiter/`)
- [ ] **P4-AR-01** `[HIGH]` `admin/utils/adminHelpers.jsx:22-28`: `safeHref()` allows protocol-relative URLs (`//evil.com`); reject `//`.
- [ ] **P4-AR-02** `[HIGH]` Unsafe `href` without `safeHref()`: `UserWorkspace.jsx:426-427,477-478`, `JDWorkspace.jsx:606,617`, `CompanyRelationshipPage.jsx:83`, `ApplicationWorkspace.jsx:1006,1067`, `recruiter/components/SharedCandidates.jsx:153`.
- [ ] **P4-AR-03** `[HIGH]` CSV formula injection in `ApplicationWorkspace.jsx:384`, `JDWorkspace.jsx:230`, `StudentSearchWorkspace.jsx:36-38`.
- [ ] **P4-AR-04** `[HIGH]` `ApplicationWorkspace.jsx:272-279`: Double-update bug in `handleApplyBulkStatus()` (bulk PATCH followed by N redundant PATCHes and reloads).
- [ ] **P4-AR-05** `[HIGH]` `AdminPage.jsx:171,211`: Timezone shift when converting `applicationDeadline` to `datetime-local`, and `saveJob()` wipes `applicationForm: { fields: [] }`.
- [ ] **P4-AR-06** `[HIGH]` Salary unit mismatch check: `AdminPage.jsx:195` / `JobWorkspace.jsx:137-138` (LPA) vs `recruiter/JobPostComposer.jsx:72-73` / `jobFormatting.js:9` (INR). Verify backend contract first!
- [ ] **P4-AR-07** `[MED]` `recruiter/components/SharedCandidates.jsx:53-59,90-95`: Uses `apiUrl`? No, hardcodes `/api/resumes/...`; re-fetches on every `[shares]` change; single `savingFeedback` boolean; verify recruiter resume selection backend contract.
- [ ] **P4-AR-08** `[MED]` `admin/adminApi.js`, `admin/recruitmentApi.js`, `recruiter/recruiterApi.js`: Missing `encodeURIComponent()` on dynamic path/query params; `exportUsers()` throws generic message instead of reading server error.
- [ ] **P4-AR-09** `[MED]` Null derefs & validation: `ApplicationWorkspace.jsx:895+`, `UserWorkspace.jsx:493`, `JobPostCard.jsx:36`, `RecruitmentUI.jsx:47,62`, `AnnouncementsWorkspace.jsx:43`, `adminHelpers.jsx:81-87`, `JobPostComposer.jsx:21-23,33`, `RecruitmentInbox.jsx:100,215`.
- [ ] **P4-AR-10** `[MED]` Logic/UX bugs: `ApplicationWorkspace.jsx:245,309,1255` (stale selection across filters, pluralization), `CompanyWorkspace.jsx:80` (createObjectURL leak), `adminHelpers.jsx:90-96` (downloadCsvFile DOM append/delay), `RecruitmentWorkspace.jsx:566,607,627`, `PlacementPolicyWorkspace.jsx:89-92,176-184,360` (error detection via `.includes('Failed')`, silent `console.error`), `UserWorkspace.jsx:108`, `CompanyWorkspace.jsx:124`, `JDWorkspace.jsx:48-52,218`, `StudentSearchWorkspace.jsx:104-122,192`.
- [ ] **P4-AR-11** `[MED]` Encoding corruption (`UserWorkspace.jsx:187,223` `?` instead of `...`/`·`), grammar (`SharesWorkspace.jsx:39`, `JobPostCard.jsx:54`), and `console.error` handling.
- [ ] **P4-AR-12** `[MED]` ESLint cleanup (23 errors, 7 warnings) across admin & recruiter + unused exports/dead code (`AdminPage.jsx:90,325,354`, `jobFormatting.js:29`, `JobPostComposer.jsx:44`, check unused API helpers).
- [ ] **P4-AR-13** `[LOW]` Accessibility: missing `aria-label`/label associations in `ApplicationWorkspace.jsx`, `PlacementPolicyWorkspace.jsx`, `JDWorkspace.jsx`, `SharedCandidates.jsx`; keyboard support & ARIA tabs.

#### Student (`frontend/src/modules/student/`)
- [ ] **P4-ST-01** `[HIGH]` Unsafe/unvalidated URLs in `window.open`/`href`: `PlacementOverview.jsx:21,28`, `PlacementPage.jsx:321`, `InternshipDetailModal.jsx:135,163`, `InternshipModal.jsx:795`, `ProjectDetailModal.jsx:167,175`, `ProjectModal.jsx:715`, `ProfilePage.jsx:423+`, `ProfileEditPage.jsx:117,1084,1148`; missing `popup.opener = null` in `ResumeStudioPage.jsx:1322`.
- [ ] **P4-ST-02** `[HIGH]` Hardcoded personal/institutional defaults: `ResumeStudioPage.jsx:2166` (`Aman_Agarwal_Google_SWE.pdf`), `739,743,1859,1876`, `profileToResumeData.js:77,95,358-370` (verify tests first).
- [ ] **P4-ST-03** `[HIGH]` `placements/JobApplyModal.jsx:213`: Hardcoded `/api/resumes/${resume.id}/file` instead of `apiUrl(...)`.
- [ ] **P4-ST-04** `[HIGH]` ESLint errors in `resumeApi.js:17,24,29,39` (`AbortController` global in `eslint.config.js` + `{ cause: error }`), `ResumeStudioPage.jsx:1272` (`no-useless-assignment`), plus all unused imports/vars across student module.
- [ ] **P4-ST-05** `[MED]` Logic bugs: `ResumeStudioPage.jsx:420-427,466` (overflow/pageCount), `778,1919` (literal `\n` placeholders), `1054` (`useSearchParams`), `1138-1158` (sync confirmation), `ProfileSettingsPage.jsx:165-166` (stale state sync), `ProfileEditPage.jsx:419` (uncaught `decodeURIComponent`), `StoryPage.jsx:19,130` (null guard, `"1 moments"`), `Announcements.jsx:14,40` (`unreadCount` clamp, JSON parse guard), `profileApi.js:13` (JSON parse guard), `ResumePage.jsx:609-611` (invents today's date), `PlacementPage.jsx:77,229`, `ResumeDetailsPage.jsx:297`.
- [ ] **P4-ST-06** `[MED]` Race conditions, leaks & swallowed errors: `ResumeDetailsPage.jsx:124-141` (blob URL leak/race), `ProfilePage.jsx:153` (resume fetch error shows empty state), `ResumePage.jsx:290`, unmount/abort guards and timeout cleanups.
- [ ] **P4-ST-07** `[MED]` Mojibake `?` characters: `ProfileEditPage.jsx:1411,1440`, `SecurityPage.jsx:86,91`.
- [ ] **P4-ST-08** `[MED]` Dead code verification (check callers before removing): `ResumeBuilder.jsx` (broken print popup + 0 callers), unused exports in `opportunitiesApi.js`, `profileApi.js`, `internshipUtils.js`, `projectUtils.js`, `ResumeStudioPage.jsx:27`.
- [ ] **P4-ST-09** `[LOW]` Accessibility: anchor-as-button in `ResumeDetailsPage.jsx:284,308` & `ResumePage.jsx:696`; unassociated labels in `ProjectModal.jsx`, `ResumePage.jsx`, `ResumeStudioPage.jsx`, `ResumeDetailsPage.jsx`; modal `role="dialog"` / Escape / `aria-label`; keyboard dropzones; `webLog.error` in `ResumeStudioPage.jsx:816`.
- [ ] **P4-ST-10** `[LOW]` Replace emoji in `ResumeStudioPage.jsx:825,1143`, use `rel="noopener noreferrer"` in `ProfileSettingsPage.jsx:105`, harmonize US/UK spelling where safe.

#### Core, Auth, Onboarding, Public, Layouts & UI (`frontend/src/app/`, `components/`, `layouts/`, `styles/`, `modules/public/`, `modules/auth/`)
- [ ] **P4-C1** `[CRITICAL]` `OnboardingContext.jsx:74-80`: Strip `credentials` (plaintext passwords!) and `familyContext` before saving to `localStorage`; omit `confirmPassword` from registration payload (`:326`); clear `rollNumber` on invalid email; reset `consentGiven` when `details` changes.
- [ ] **P4-C2** `[HIGH]` `PublicProfilePage.jsx:9,23-33,69-70,95,104-106`: Validate URLs with `safeHref`, use `encodeURIComponent(token)`, use `useParams()`, add abort/stale guard, add `aria-label` on icon links.
- [ ] **P4-C3** `[HIGH]` `SignInPage.jsx:52-66,90,131-147,183,220` & `PendingVerificationPage.jsx:37-41,82`: Remove `VITE_FIREBASE_*` leak from user error UI, scrub `?magicToken=` / `?token=` via `replaceState` immediately (and handle `#token=` too), add `{ replace: true }` on navigate, avoid double-consumptions in StrictMode, avoid double auth call on bad credentials, fix `<label>` wrapping password toggle.
- [ ] **P4-C4** `[HIGH]` Logging: Gate `frontend/src/app/services/logger.js` `debug`/`info` behind `import.meta.env.DEV` so production stays clean; route noisy `console.*` cleanly.
- [ ] **P4-C5** `[MED]` Bugs: `LandingPage.jsx:469-473` (infinite `onError` loop), `TabFade.jsx:16-39` (stuck `stage==='out'`), `PortalShell.jsx:40,95-98,118-120` (duplicate nav click, `key={path}`, dead `notice`), `ReviewSummary.jsx:15,224` (`consentGiven` & `Invalid Date`), `Header.jsx:26,106` (Escape focus steal & null deref), `AvatarEditor.jsx:14,26,55,70`, `ErrorBoundary.jsx:132` (hardcoded `/dashboard`), `NotificationPanel.jsx:13-32` (flash loading, Escape, unread aria-label, `encodeURIComponent`), `ConsentBanner.jsx:32` (timeout cleanup), `NotFoundPage.jsx:34` (`useLocation`), `TagSelector.jsx:6,30,39` (case-insensitive dedupe, unused `levelOf`), `AchievementManager.jsx:57` (`.substr`), `AuthProvider.jsx:42-59` (401 sync), `guards.jsx:47,62-66` (mojibake `don?t`, admin portal switch), `SetPasswordPage.jsx:27` (whitespace password), `ForgotPasswordPage.jsx` (busy state).
- [ ] **P4-C6** `[MED]` Missing CSS & contrast: `.pf-btn__spinner` missing CSS, `@keyframes spin` missing, `.pf-access-link` & `.pf-error` global/shared styling, `Drawer.jsx:35` mobile width override, `Footer.css` contrast AA, `AiToast.jsx:14-15,43-50` (`role`/`aria-live` conflict & safe link).
- [ ] **P4-C7** `[LOW]` Cleanup & grammar: `Modal.jsx:4` unused `Button`, unused `firebaseAuth.js:60,67`, `onboardingApi.js:12`, `roles.js:43`, comma splices in `StageRenderer.jsx`, `config.js:21`, `PendingVerificationPage.jsx:82`, `OnboardingPage.jsx:90`, a11y labels/`type="button"`/`aria-hidden`.

### Phase 5: `mobile/` Deep Audit
- [ ] **P5-01** `[CRITICAL]` Deep link security: `AndroidManifest.xml:38-43` & `main.dart:144-169` & `account.dart:318-329` — require confirmation or nonce before redeeming `magicToken` when already signed in; prevent duplicate route push race; clear `handledLink` on sign-out. (Note: `frontend/public/.well-known/assetlinks.json` already exists.)
- [ ] **P5-02** `[HIGH]` `api.dart:294-297` & `MainActivity.kt:79-92`: Clear local session in `finally` on sign-out even offline, invoke native Firebase/Google `signOut`, clear cached temp PDFs on sign-out, use `utf8.decode(response.bodyBytes)` on errors, use `singleOrNull` in `api.dart:155` & `profile.dart:241`.
- [ ] **P5-03** `[HIGH]` `onboarding.dart:211-215`: Check `/api/onboarding/check-email` JSON `{ available: false }` before advancing; fix `showDatePicker` `firstDate`/`lastDate` bounds (`:181-187`); don't dispose `TextEditingController`s during dialog pop animation.
- [ ] **P5-04** `[HIGH]` `resumes.dart:40,120-135,311-326,644-668`: Preserve `summary` `{ text }` object shape, preserve `skills.raw`, support `liveUrl`/`repoUrl`, include `education` from academic profile in New Studio.
- [ ] **P5-05** `[MED]` `ui.dart:538-545`: Hide `key`/`fileId` internal R2 paths; add semantic color tokens matching `DESIGN.md`; fix `Newsreader` weight (`500` vs faux-bold `600`); add accessibility labels/tooltips/liveRegion.
- [ ] **P5-06** `[MED]` `push.dart:1,25-27,78-101`: Remove unused `dart:async`, handle 401/403/503 properly in availability check, clear local storage in `disable()` regardless of network error, clean orphaned secure storage keys on delete/revoke.
- [ ] **P5-07** `[MED]` `account.dart:9,222-246`: Show `linkStatus`/`googleError` even when `!firebaseAvailable`, fix `main.dart:133-139` resume check (`student == null` on HTTP 200), fix `profile.dart:22,243-263,335-336` (bare URLs, Cloudinary JSON parse), fix `student.dart:18,307-313,775-780,1010` (trim name, save company text, Story 202 pending, Editor `ValueKey`).
- [ ] **P5-08** `[MED]` `android/app/build.gradle.kts:12-14,50-54`: Fail release build if signing env vars are missing/blank instead of falling back to debug keystore; `MainActivity.kt:139-160,202-204` (guard `isDestroyed`/`isFinishing`, remove dead `sendSignInLink`, guard verification email send).
- [ ] **P5-09** `[LOW]` `release-android.ps1:107,182,192,205,214`: Align tag name printing (`alpha-` vs `android-v`), check `$LASTEXITCODE` after `gh release upload`, validate HTTPS `$ApiUrl`, reject negative `-BuildNumber`.
- [ ] **P5-10** `[LOW]` `mobile/lib/*`: Replace smart quotes/ellipses with consistent ASCII/house style if appropriate, fix `mobile/README.md:7`, fix `api.dart:47-57` release HTTPS check.

### Phase 6: Dependencies, `api/scripts/`, Docs & Final Verification
- [ ] **P6-01** Check `api/package.json` `"pathfolio-app-workspace": "file:.."` and unused `morgan` devDependency.
- [ ] **P6-02** Audit all remaining em-dashes across `api/scripts/`, `frontend/vite.config.js`, `api/.env.example`, `.vercel/README.md`, `README.md`, `DESIGN.md`, `docs/`.
- [ ] **P6-03** Run full verification suite (copy guard, async safety, all unit tests, frontend lint, frontend build, zero em-dash scan).
