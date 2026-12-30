# Users & Access implementation

## Phase checklist

- [x] 1. Permissions and roles
- [x] 2. Users & Access
- [x] 3. Profile edit modes
- [x] 4. Personal API keys and documentation
- [x] 5. Announcements and news
- [x] 6. Production hardening and UI fixes

## Baseline

The frontend build and copy check passed. In volatile mode, Story passed 34 tests and skipped its MySQL test. JD, resume parser, async handler verification, and recruitment passed. The first T&P run could not reach its loopback listener in the sandbox. The isolated run with loopback access passed. Frontend lint reported 73 errors and 36 warnings.

The PDF and tailoring suites passed on this machine (9 and 33 tests). The documented smoke-test registration failure has not yet been reproduced in this run.

## Phase 1 decisions

System administrator accounts retain the existing protection against demotion, blocking and deletion. Custom admin-portal roles use a separate portal field and do not inherit the recruiter portal. Existing ownership checks still apply. Administrative permission mutations are serialized in memory and use a MySQL advisory lock across service instances. MySQL schema changes add `students.role_id`, `students.role_portal`, `students.blocked`, `access_roles` and `access_overrides`. Blocking previously had no MySQL column. The existing shared session token format is unchanged.

Phase 1 checks passed for build, copy, Story (34 pass, 1 skip), JD, resume parser, async verification, T&P, recruitment and the permissions HTTP test. Lint reported 72 errors and 37 warnings.


## Phase 2 decisions

The legacy full list remains at `GET /api/admin/users`; the workspace uses a dedicated paginated endpoint. The current app contained CSV import but no rendered add-user form. The workspace now includes both. Email verification records the time when a verification link is redeemed. Accounts without evidence of verification display as unverified. Last-seen data is throttled to five minutes and last-seen IP is present only on authorized directory and detail responses. CSV export excludes IP addresses and escapes formula-leading cells. The API keys tab will be introduced with its working page in Phase 4.

Phase 2 build, copy, Story, JD, resume parser, async verification, T&P, recruitment and Users & Access HTTP checks passed.


## Phase 3 decisions

Added `profile_edit_rules` and `profile_change_requests`. User-section rules take priority over a user-wide mode. Department and batch rules use the stricter of their effective modes. The default remains open editing. Profile changes use existing service validation on a draft and store only the affected paths. Review compares those paths against the live record before applying the patch. R2 uploads are private and unreachable from the profile before review. Cloudinary approval uploads use signed, owner-bound IDs so rejection or withdrawal can clean up those uploads. If a hosted cleanup fails after the decision, the API logs it. Conflict requests must be withdrawn and recreated against the live values. Previously rejected or withdrawn non-file requests can be resubmitted if their original values still match.

Phase 3 build, copy, Story, JD, resume parser, async verification, T&P, recruitment and the Access and Profile HTTP suites passed. The profile suite exercised 23 mutation routes in both modes, plus upload signing in Locked mode, file cleanup, conflict handling and approval beside an unrelated live edit. Lint reported 70 errors and 37 warnings.


## Phase 4 decisions

Added `personal_api_keys` with hashed tokens, owner linkage, expiry, revocation, last-used time and rate counters. Personal keys work only on the read-only endpoints in the documentation registry and must be sent via Bearer authorization. The existing shared application key transports are preserved. Personal keys expire within 365 days, are limited to 120 calls per minute per key, and require the owner to retain admin portal access, key management permission and the applicable endpoint scope.

Phase 4 build, copy, Story, JD, resume parser, async verification, T&P, recruitment and the three feature HTTP suites passed. The API key test calls every documented route and verifies scopes, response shapes, management-route rejection, rate headers, demotion, and revocation. Lint reported 70 errors and 37 warnings.


## Phase 5 decisions

Added `announcements` and `announcement_reads`. Selected roles, departments and batches are combined as an inclusive audience, and all delivery remains server-side. Publication and expiry use configured times without a scheduler. Reading the feed or notifications dispatches due announcements. The MySQL delivery claim and batched notification insert share one transaction. An update is notified once. The notification does not include audience-restricted content.

Phase 5 build, copy, Story, JD, resume parser, async verification, T&P, recruitment and all four feature HTTP suites passed. Announcement coverage includes scheduled reads, one-time delivery, unread state, excluded audiences, safe links, expiry, edits and archive. Lint reported 70 errors and 37 warnings.

## Phase 6 decisions and findings

Cookie-authenticated writes require an allowed Origin or Referer. Same-origin browser requests and configured `CLIENT_ORIGIN` values are supported. The HTTPS frontend paired with an `api.` subdomain remains supported. Cookie-authenticated CLI requests send the configured Origin explicitly. Rate counters are independent per limiter, so availability checks no longer use registration attempts.

Password resets use a hashed token delivered in an email link fragment, replace any previous token, and revoke sessions on successful reset. New admin-created or imported accounts must change their temporary password before the first authenticated workspace request. Bootstrap and preexisting credentials are preserved. First-sign-in and ordinary password changes invalidate other devices while preserving the current device. The Security page lists sessions and allows owner-only revocation.

The initial implementation protected every administrator from role changes. The final version permits a system administrator to manage other system administrators while protecting the configured bootstrap account and the last active administrator. The existing self-role restriction remains in force. Custom role portals remain fixed after creation. Users can change assignments without changing a role’s base portal for all existing members.

The placement query joins each job to a company primary key, and the student service and card list process each returned job ID once. The demo seeder can insert another job with the same company and title on a rerun. The local T&P test reproduced two matching titles with distinct IDs and verified each was returned once. The production records were not queried and no placement data was deleted.

## Schema and rollback

All changes are additive and are installed at startup. Role IDs are backfilled from legacy flags. Existing session cookie tokens remain valid until their normal expiry, revocation, or password reset.

| Table | Change |
| --- | --- |
| `students` | Added `role_id`, `role_portal`, `blocked`, `last_seen_at`, `last_seen_ip`, `email_verified_at`, `profile_edit_mode` and `must_change_password`, plus `idx_students_role` and `idx_students_last_seen`. |
| `sessions` | Added public `session_id` and `user_agent`, backfilled public IDs, and added `uq_sessions_public_id`. |
| `access_roles` | Stores role configuration and system-role overrides. |
| `access_overrides` | Stores account-level permission grants and denies. |
| `profile_edit_rules` | Stores user, department, batch and global edit rules. |
| `profile_change_requests` | Stores pending changes, review decisions, and file cleanup metadata. |
| `personal_api_keys` | Stores token hashes, scopes, lifecycle dates and per-key rate counters. |
| `announcements` | Stores schedule, audience, content and delivery marker. |
| `announcement_reads` | Stores per-account read status. |
| `password_reset_tokens` | Stores the current hashed reset token and expiry per account. |

For a rollback, stop serving this version and take a verified backup before restoring the previous application. The previous code can leave the additive tables and columns in place. Export pending reviews, announcements, role assignments and blocked users before removing the schema. Preserve the existing legacy role flags as recorded, since mapping a custom admin-portal role to the old admin flag would grant full access. If the schema must also be removed, use the following on the intended database during the rollback window. It destroys data in the feature tables and does not undo approved profile edits or password changes.

```sql
DROP TABLE IF EXISTS announcement_reads, announcements, password_reset_tokens,
  personal_api_keys, profile_change_requests, profile_edit_rules, access_overrides, access_roles;

ALTER TABLE sessions
  DROP INDEX uq_sessions_public_id,
  DROP COLUMN session_id,
  DROP COLUMN user_agent;

ALTER TABLE students
  DROP INDEX idx_students_role,
  DROP INDEX idx_students_last_seen,
  DROP COLUMN role_id,
  DROP COLUMN role_portal,
  DROP COLUMN blocked,
  DROP COLUMN last_seen_at,
  DROP COLUMN last_seen_ip,
  DROP COLUMN email_verified_at,
  DROP COLUMN profile_edit_mode,
  DROP COLUMN must_change_password;
```

## Environment variables

- `TRUST_PROXY_HOPS` sets the Express trusted reverse-proxy hop count. Default `0`, range `0–10`. Set it to the actual number of trusted hops on every production ingress path.
- `PASSWORD_RESET_TTL_MINUTES` sets the reset token lifetime. Default `30`, range `5–120`. Reset links use the first `CLIENT_ORIGIN` and the existing `SMTP_*` configuration.

## Verification

- `npm run build` and `npm run check:copy` passed.
- `npm --prefix api run test:story` passed 34 tests and skipped the live MySQL test.
- `npm --prefix api run test:jd` passed 17 audits and 29 tests.
- `npm --prefix api run test:resume-parser` passed 30 audits and 8 tests.
- `npm --prefix api run verify:async`, `test:tnp` and `test:recruitment` passed. T&P ran against a temporary loopback listener.
- `npm --prefix api run test:resume-pdf` passed 9 tests, including Chromium rendering. `npm --prefix api run test:resume-tailoring` passed 33 tests with fixture providers and local Chromium.
- `node api/scripts/smoke-test.js` passed against a temporary volatile loopback API. It verified the expected registration throttle after 10 attempts rather than treating the rate-limited 11th request as a validation case.
- `node --test api/scripts/users-access.test.js api/scripts/profile-edits.test.js api/scripts/personal-api-keys.test.js api/scripts/announcements.test.js api/scripts/account-hardening.test.js api/scripts/settings-api.test.js api/scripts/profile-milestone-timestamps.test.js api/scripts/placement-performance.test.js api/scripts/access-ui.test.cjs` passed 31 tests, including the headless Chromium workflow and the 375 px table layout.
- `npm --prefix frontend run lint` reports 70 errors and 36 warnings. The baseline was 73 errors and 36 warnings.
- `git diff --check` passed.

No production database, SMTP account, or cloud storage service was used. MySQL migrations, multi-instance behavior on live MySQL, and cloud cleanup on the real providers were not exercised. The R2 and email tests used in-memory storage and a mocked mail sender. The separate legacy admin/recruiter browser scripts and other database-dependent or live-provider scripts were not run. Hosted file cleanup failures are logged for operational follow-up. No branch was pushed, merged, or deployed.

## Files changed

- `IMPLEMENTATION_NOTES.md` (added)
- `api/.env.example` (updated)
- `api/index.js` (updated)
- `api/scripts/access-ui.test.cjs` (added)
- `api/scripts/account-hardening.test.js` (added)
- `api/scripts/announcements.test.js` (added)
- `api/scripts/audit-e2e-test.js` (updated)
- `api/scripts/final-audit-test.js` (updated)
- `api/scripts/personal-api-keys.test.js` (added)
- `api/scripts/profile-edits.test.js` (added)
- `api/scripts/profile-milestone-timestamps.test.js` (updated)
- `api/scripts/promote-admin.js` (updated)
- `api/scripts/promote-recruiter.js` (updated)
- `api/scripts/recruitment-e2e-test.js` (updated)
- `api/scripts/resume-pdf.test.js` (updated)
- `api/scripts/seed-demo.js` (updated)
- `api/scripts/seed-recruiter-demo.js` (updated)
- `api/scripts/settings-api.test.js` (updated)
- `api/scripts/smoke-test.js` (updated)
- `api/scripts/story-ai.test.js` (updated)
- `api/scripts/tnp-smoke-test.js` (updated)
- `api/scripts/users-access.test.js` (added)
- `api/src/app.js` (updated)
- `api/src/config/index.js` (updated)
- `api/src/modules/access/accessStore.js` (added)
- `api/src/modules/access/apiKeyRegistry.js` (added)
- `api/src/modules/access/permissions.js` (added)
- `api/src/modules/access/personalKeys.js` (added)
- `api/src/modules/admin/admin.routes.js` (updated)
- `api/src/modules/admin/adminContent.service.js` (updated)
- `api/src/modules/admin/adminUser.service.js` (updated)
- `api/src/modules/admin/jdAnalyzer.service.js` (updated)
- `api/src/modules/admin/recruitment.routes.js` (updated)
- `api/src/modules/admin/recruitment.service.js` (updated)
- `api/src/modules/admin/recruitmentPriority.service.js` (updated)
- `api/src/modules/admin/studentSearch.service.js` (updated)
- `api/src/modules/admin/userDirectory.js` (added)
- `api/src/modules/announcements/announcements.routes.js` (added)
- `api/src/modules/announcements/announcementsStore.js` (added)
- `api/src/modules/applications/opportunity.routes.js` (updated)
- `api/src/modules/auth/auth.routes.js` (updated)
- `api/src/modules/auth/auth.service.js` (updated)
- `api/src/modules/auth/passwordResets.js` (added)
- `api/src/modules/notifications/notification.routes.js` (updated)
- `api/src/modules/onboarding/onboarding.routes.js` (updated)
- `api/src/modules/onboarding/onboarding.service.js` (updated)
- `api/src/modules/recruiters/recruiter.routes.js` (updated)
- `api/src/modules/recruiters/recruiterShare.service.js` (updated)
- `api/src/modules/recruiters/recruitment.routes.js` (updated)
- `api/src/modules/recruiters/recruitmentHistory.routes.js` (updated)
- `api/src/modules/resumes/resume.routes.js` (updated)
- `api/src/modules/students/profile.controller.js` (updated)
- `api/src/modules/students/profile.routes.js` (updated)
- `api/src/modules/students/profile.service.js` (updated)
- `api/src/modules/students/profileDiff.js` (added)
- `api/src/modules/students/profileDraft.js` (added)
- `api/src/modules/students/profileEdits.js` (added)
- `api/src/modules/students/profileImages.js` (added)
- `api/src/modules/students/publicShare.routes.js` (updated)
- `api/src/modules/students/settings.routes.js` (updated)
- `api/src/modules/students/story.routes.js` (updated)
- `api/src/modules/students/studentStore.js` (updated)
- `api/src/server.js` (updated)
- `api/src/shared/apiKeyAuth.js` (updated)
- `api/src/shared/authenticate.js` (updated)
- `api/src/shared/email.service.js` (updated)
- `api/src/shared/errorHandler.js` (updated)
- `api/src/shared/permissions.js` (added)
- `api/src/shared/rateLimit.js` (updated)
- `api/src/shared/requestOrigins.js` (added)
- `api/src/shared/requireAdmin.js` (updated)
- `api/src/shared/requireRecruiter.js` (updated)
- `frontend/src/app/config/roles.js` (updated)
- `frontend/src/app/providers/AuthProvider.jsx` (updated)
- `frontend/src/app/router/AppRoutes.jsx` (updated)
- `frontend/src/app/router/guards.jsx` (updated)
- `frontend/src/app/services/authApi.js` (updated)
- `frontend/src/components/layout/Footer.jsx` (updated)
- `frontend/src/components/layout/Header.jsx` (updated)
- `frontend/src/components/ui/AvatarEditor.jsx` (updated)
- `frontend/src/components/ui/ChangeComparison.jsx` (added)
- `frontend/src/components/ui/EditedBadge.jsx` (updated)
- `frontend/src/layouts/AdminLayout/AdminLayout.jsx` (updated)
- `frontend/src/layouts/PortalShell.css` (updated)
- `frontend/src/layouts/RecruiterLayout/RecruiterLayout.jsx` (updated)
- `frontend/src/layouts/StudentLayout/StudentLayout.jsx` (updated)
- `frontend/src/modules/admin/AdminPage.jsx` (updated)
- `frontend/src/modules/admin/adminApi.js` (updated)
- `frontend/src/modules/admin/components/AnnouncementsWorkspace.jsx` (added)
- `frontend/src/modules/admin/components/ApiKeysWorkspace.jsx` (added)
- `frontend/src/modules/admin/components/CompanyWorkspace.jsx` (updated)
- `frontend/src/modules/admin/components/JobWorkspace.jsx` (updated)
- `frontend/src/modules/admin/components/ProfileReviewWorkspace.jsx` (added)
- `frontend/src/modules/admin/components/UserWorkspace.jsx` (updated)
- `frontend/src/modules/admin/components/UsersAccessWorkspace.css` (added)
- `frontend/src/modules/admin/components/UsersAccessWorkspace.jsx` (added)
- `frontend/src/modules/auth/pages/ForgotPasswordPage.jsx` (updated)
- `frontend/src/modules/auth/pages/SetPasswordPage.jsx` (added)
- `frontend/src/modules/auth/pages/SignInPage.jsx` (updated)
- `frontend/src/modules/student/announcements/Announcements.css` (added)
- `frontend/src/modules/student/announcements/Announcements.jsx` (added)
- `frontend/src/modules/student/dashboard/DashboardPage.jsx` (updated)
- `frontend/src/modules/student/profile/components/InternshipModal.jsx` (updated)
- `frontend/src/modules/student/profile/components/ProjectModal.jsx` (updated)
- `frontend/src/modules/student/profile/pages/ProfileEditPage.css` (added)
- `frontend/src/modules/student/profile/pages/ProfileEditPage.jsx` (updated)
- `frontend/src/modules/student/profile/pages/ProfilePage.jsx` (updated)
- `frontend/src/modules/student/profile/services/profileApi.js` (updated)
- `frontend/src/modules/student/profile/services/profileEditState.js` (added)
- `frontend/src/modules/student/resume/ResumeDetailsPage.jsx` (updated)
- `frontend/src/modules/student/resume/ResumePage.jsx` (updated)
- `frontend/src/modules/student/settings/Settings.css` (updated)
- `frontend/src/modules/student/settings/pages/SecurityPage.jsx` (updated)
