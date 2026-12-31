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
| Offline `node --test` suites | Running | Recording full result once complete |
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
- [~] **P1-01** `[HIGH]` `api/src/shared/errorHandler.js`: Respect `err.statusCode || err.status` and guard `res.headersSent` (queued for Phase 2 batch with `api/src/shared/`).
- [~] **P1-02** `[HIGH]` `api/src/shared/logger.js`: Default prod level to `info`, structured JSON option, request IDs, URL redaction, multi-line stack (queued for Phase 2 batch with `api/src/shared/`).
- [x] **P1-03** `[MED]` `api/src/app.js`: Removed unused `morgan` import, added `Content-Security-Policy` and `Permissions-Policy` API headers, removed `port` from `/api/health`, switched 404 message from `req.originalUrl` to `req.path`, moved `apiKeyAuth` after `cors` and `checkCookieOrigin`.
- [x] **P1-04** `[MED]` `api/src/server.js`: Close HTTP server before tearing down DB pools and PDF browser during graceful shutdown (with 5s unref fallback timer).
- [x] **P1-05** `[MED]` `api/src/config/index.js`: Validated `sessionCookie.sameSite` against `['lax', 'strict', 'none']` and enforced `secure: true` when `sameSite === 'none'`.
- [x] **P1-06** `[LOW]` `api/index.js`: Replaced raw `console.error` with `log.startup.error` on initialization failure.
- [x] **P1-07** `[MED]` `shared/resume/resumeDocument.mjs`: Replaced literal em-dashes in regexes with `\u2014`, escaped `'` in `escapeHtml`, added `rel="noopener noreferrer"` on `target="_blank"` anchors, removed unused `profileData` arg and unused `formatLinkDisplay` alias, hardened `ensureUrl` against non-http/https schemes, disambiguated generated education IDs.
- [x] **P1-08** `[LOW]` `shared/resume/skillCategories.mjs`: Guarded `categorizeSkill` against null/non-string inputs.
- [-] **P1-09** `[LOW]` `scripts/check-copy.js`: Reviewed; intentionally keeps literal regex test strings in comments/checks (will review in Phase 6 em-dash sweep).
- [~] **P1-10** `[LOW]` `api/src/shared/clientIp.js`: Avoid blindly trusting spoofable `x-real-ip` (queued for Phase 2 batch with `api/src/shared/`).
- [x] **P1-11** `[LOW]` `frontend/vite.config.js` & `api/.env.example`: Removed em dashes.

### Phase 2: `api/src/shared/` Deep Audit
*(Populated as each file is read line by line)*

### Phase 3: `api/src/modules/` Deep Audit
*(Populated as each file is read line by line)*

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

### Phase 5: `mobile/` Deep Audit
*(Populated as each file is read line by line)*

### Phase 6: Dependencies, `api/scripts/`, Docs & Final Verification
- [ ] **P6-01** Check `api/package.json` `"pathfolio-app-workspace": "file:.."` and unused `morgan` devDependency.
- [ ] **P6-02** Audit all remaining em-dashes across `api/scripts/`, `frontend/vite.config.js`, `api/.env.example`, `.vercel/README.md`, `README.md`, `DESIGN.md`, `docs/`.
- [ ] **P6-03** Run full verification suite (copy guard, async safety, all unit tests, frontend lint, frontend build, zero em-dash scan).
