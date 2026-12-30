# Users & Access implementation

## Phase checklist

- [x] 1. Permissions and roles
- [x] 2. Users & Access
- [x] 3. Profile edit modes
- [x] 4. Personal API keys and documentation
- [x] 5. Announcements and news
- [ ] 6. Production hardening and UI fixes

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
