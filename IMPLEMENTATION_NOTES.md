# Users & Access implementation

## Phase checklist

- [x] 1. Permissions and roles
- [ ] 2. Users & Access
- [ ] 3. Profile edit modes
- [ ] 4. Personal API keys and documentation
- [ ] 5. Announcements and news
- [ ] 6. Production hardening and UI fixes

## Baseline

The frontend build and copy check passed. In volatile mode, Story passed 34 tests and skipped its MySQL test. JD, resume parser, async handler verification, and recruitment passed. The first T&P run could not reach its loopback listener in the sandbox. The isolated run with loopback access passed. Frontend lint reported 73 errors and 36 warnings.

The PDF and tailoring suites passed on this machine (9 and 33 tests). The documented smoke-test registration failure has not yet been reproduced in this run.

## Phase 1 decisions

System administrator accounts retain the existing protection against demotion, blocking and deletion. Custom admin-portal roles use a separate portal field and do not inherit the recruiter portal. Existing ownership checks still apply. Administrative permission mutations are serialized in memory and use a MySQL advisory lock across service instances. MySQL schema changes add `students.role_id`, `students.role_portal`, `students.blocked`, `access_roles` and `access_overrides`. Blocking previously had no MySQL column. The existing shared session token format is unchanged.

Phase 1 checks passed for build, copy, Story (34 pass, 1 skip), JD, resume parser, async verification, T&P, recruitment and the permissions HTTP test. Lint reported 72 errors and 37 warnings.
