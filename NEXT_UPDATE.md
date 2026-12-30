# Urgent Next Update: Shared Web and Android API Authentication

## Objective

Let the Pathfolio website and Android app use the same backend API without shipping a shared application secret in browser JavaScript or the APK. Preserve the existing student, recruiter, and admin permission checks, and avoid disrupting current web sessions during rollout.

## Current implementation found

- `api/src/app.js` installs `apiKeyAuth` globally before routes. When `API_KEY` is configured, every request needs a shared key except CORS preflight and a small health/version allowlist.
- `frontend/src/app/services/apiClient.js` reads `VITE_API_KEY` and attaches it to browser requests. A Vite value is compiled into public JavaScript and cannot be treated as a secret.
- `mobile/lib/api.dart` optionally compiles `PATHFOLIO_API_KEY` into the APK and sends it as `X-API-Key`. A Dart build define does not protect a value embedded in the APK.
- The user authentication system already supports `pf_session` cookies for the website and opaque bearer session tokens for mobile. `authenticate` resolves those sessions and applies account and permission checks.
- The notification EventSource currently passes the shared key in a query parameter, where URLs may be retained in logs or diagnostics.
- Personal, scoped admin API keys are a separate feature and should remain separate from the browser/mobile application gate.

## Target design

1. **Student and portal APIs:** Keep one API and the existing Pathfolio identity/session service. The website uses its secure `HttpOnly` session cookie. Android signs in through the same auth service, stores its opaque session token in Android secure storage, and sends it as `Authorization: Bearer <user-session-token>`. Continue checking account status, role, permissions, expiry, and revocation on every protected request.
2. **Public endpoints:** Login, logout, current-session discovery, password reset, health, and mobile version/update metadata do not require a shared client key. Keep login/reset abuse controls, validation, and monitoring.
3. **Trusted service calls:** Any route that truly needs machine authentication uses a distinct server-only credential or a stronger service identity mechanism. Store it in server/CI secret storage; never distribute it in website or mobile builds. Limit its routes and permissions.
4. **Personal API keys:** Keep scoped personal keys for their documented admin/integration use. They remain user-owned, scoped, rate-limited credentials and are not substitutes for the app identity.

## Implementation plan

### P0: Inventory and exposure handling

- Inventory all routes currently protected only by the global app key, routes protected by `authenticate`, routes using personal keys, and non-user service integrations.
- Treat any key included in a published website bundle or APK as publicly recoverable. Confirm what the configured production key authorizes. Rotate it if it was intended to be confidential or has broader authority than a public client identifier.
- Review proxy, app, and analytics logs for query-string credentials. Do not copy key values into tickets, build logs, documentation, or this plan.
- Keep the current production behavior until the replacement is deployed and verified; do not make a client-only change that leaves the API rejecting requests.

### P1: Separate route authentication from the global client key

- Replace the global shared-key gate with explicit route policy. Public routes pass without a client key; student/portal routes require the existing user-session middleware; machine-only routes require their server credential.
- Preserve `authenticate`, role gates, permission gates, personal-key scope enforcement, rate limits, and session revocation behavior.
- Make `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`, password-reset routes, and `/api/mobile/version` work without `X-API-Key`. Keep protected account operations behind a valid user session.
- Keep health and CORS preflight behavior working. Confirm production proxy path rewriting and CORS headers for both the web origin and Android requests.
- Do not allow an API-key-free request to reach protected data just because the global gate is removed.

### P2: Remove the shared key from both clients

- Web: remove `VITE_API_KEY` from `frontend/src/app/services/apiClient.js`, deployment configuration, and frontend build settings. Keep the existing `credentials: 'include'` cookie flow. Verify cookie `Secure`, `HttpOnly`, and `SameSite` settings plus CSRF defenses for state-changing requests, especially if web and API are cross-origin.
- Android: remove `PATHFOLIO_API_KEY` from `mobile/lib/api.dart`, release build defines, CI variables, and release documentation. Keep user bearer session tokens in `flutter_secure_storage`; continue clearing local state on sign-out, expiry, and revocation.
- Never log bearer session tokens or credentials. Ensure errors and analytics do not capture authorization headers.
- Replace the notification SSE query-key check. Prefer the existing same-origin authenticated cookie for browser streams and a narrowly scoped, short-lived, one-use stream ticket for mobile if the client cannot set an Authorization header. Do not place reusable credentials in URLs.

### P3: Verify and roll out

- Add automated API tests proving: public auth/version routes work without the shared key; unauthenticated protected routes return 401; signed-in students can access only permitted student routes; blocked/revoked/expired sessions fail; admin and recruiter gates remain enforced; personal API key scopes still work; service-only routes reject public clients.
- Add frontend checks for cookie-backed auth and Android checks for bearer-backed auth, including login, restore session, logout, password change, push registration, upload/download, and notification streaming.
- Deploy the backend route-policy change first, then publish web and Android builds without API-key configuration. Monitor 401/403 rates, login failures, API errors, and legacy-key usage during the migration window.
- After both clients are confirmed on the new flow, remove the old client key from production configuration and CI, delete compatibility handling, and rotate/revoke the old key if appropriate.
- Verify the live production API without exposing credentials: public endpoints respond as expected, protected endpoints reject anonymous requests, and authenticated student flows work from both clients.

## Acceptance criteria

- No shared API key or service credential exists in frontend source, generated web assets, Android source, APK contents, or client build configuration.
- Web and Android authenticate as individual users through the same backend identity/session system.
- Every protected request still enforces account state, role, permission, and session validity.
- Public endpoints remain reachable without a client secret and are protected against abuse.
- Service credentials remain server-side, narrowly scoped, and independently rotatable.
- Existing scoped personal API keys continue to function according to their documented scopes.
- SSE and other streaming requests do not carry reusable secrets in query strings.
- Web and Android critical auth flows pass in CI and production smoke checks.

## Rollback

If the rollout breaks a client, first roll back the backend route-policy deployment while preserving existing sessions. Keep old client-key support only as a short-lived compatibility path, record its removal date, and do not add a replacement key to a client build. Fix and redeploy the route/auth policy, then resume the client migration.

## Scope for the implementation update

The implementation should touch backend authentication policy and tests, frontend API configuration, Android API configuration, CI/release configuration, and relevant auth documentation. Keep unrelated website features and backend behavior unchanged. Deliver the backend and both-client migration together as a reviewed, versioned rollout.
