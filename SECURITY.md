# Security review and maintenance

## Scope

Repository source, configurations and reachable Git history; local API tests and frontend build. No live infrastructure, database contents, account sessions, hosting environment variables, network scan or production attack simulation was accessed. Findings are not a claim of compromise or certification.

## Remediation overview

- Removed default credentials/accounts, auto-seeding and publicly advertised default login. Server configuration requires an explicit database URL and rejects root access, wildcard CORS and insecure production defaults.
- Replaced the JWT/refresh implementation with 256-bit random, expiring database-backed sessions. Only token digests are persisted. Passwords use Argon2id (64 MiB, 3 iterations, 2 lanes); legacy password hashes require a reset. Sessions are revoked on logout and offline account changes. Password input and token values do not appear in audit events or validation responses.
- Enforced role-based server-side access on operational routers and account/rule management; frontend navigation follows roles. User role/active status is checked on every authenticated request.
- Validated form fields, enum states, IPs, ports, sizes and assignments. SQLAlchemy uses parameterized queries; React renders data as text. Removed unbounded custom regex execution. Preserved original log evidence. Added security headers, no-store API responses, bounded client/account rate limits, request body limits and explicit CORS. Disabled API documentation and debug/reload in deployment.
- Removed unused runtime dependencies and seed/init scripts; locked the tested runtime dependency graph, upgraded frontend dependencies including the router, and added Docker ignores, loopback-only local publishing, dedicated runtime user and isolated database network.

## Historical data and secrets

A redacted scan of both reachable pre-upgrade commits identified default database/JWT credentials in historical configuration and default administrator credentials in historical seed/setup documentation. No provider API-token pattern was found by the lightweight scanner. This is not proof of absence: patterns can miss secrets and untracked/deployed files are not part of Git.

**Rotate, do not merely hide.** Historical content remains reachable until separately coordinated Git history cleanup, and existing clones/caches may retain it even afterward. Rotate actual affected passwords/secrets, check reused credentials and logs, review and disable unexpected privileged users. If a compromised secret belongs to a provider, revoke it at that provider. Use GitHub secret scanning and a dedicated historical secret scanner; do not publish findings with values. If history rewriting is warranted, coordinate with all collaborators, back up, invalidate secrets first, and follow provider-specific removal guidance.

Run `python3 scripts/audit_history.py` from repository root for a redacted heuristic check. It reports candidate locations, not matches, and may produce false positives. No live secrets should be provided to this program.

## Remaining operational risks

- TLS, actual database grants, firewall policies, service credentials, existing data/account integrity, backups and hosting environment variables require verification by the operator. Docker/production MySQL integration and public deployment have not been exercised here.
- Rate limits are local to a process, not a distributed DDoS solution. Frontend uses an in-memory bearer token (page reload signs out locally; a previously issued token remains valid until logout/revocation or expiry). HTTPS is mandatory outside local development. Deploy an MFA-capable access gateway for sensitive production use.
- This is a single-workspace SOC, not a multi-tenant SaaS. Review role assignments and ensure viewers cannot see raw IP or event data. Authorization supports administrators, analysts and limited viewers; scope is shared among trusted analysts.
- Production CSP should pin the exact API origin. CSP mitigates but does not eliminate all XSS risk. Inline styles are required by the current UI; scripts are not allowed inline.
- Re-run dependency, container, secret and source scans routinely. Dependency audit databases are time-dependent and a zero-finding audit is not a security guarantee.

## Verification performed for this change

- API regression suite: 13 passed (isolated SQLite, generated credentials).
- Frontend: clean npm install and production build passed; local Chromium smoke test passed for administrator page navigation, viewer restrictions, logout, reload/session behavior and console errors.
- npm audit: 0 known findings (including development dependencies).
- pip-audit: no known findings for the pinned runtime dependencies.
- Bandit static scan of backend/app: no findings.
- Git history heuristic: two pre-upgrade reachable commits scanned; findings summarized above. No secret values reproduced.
- Docker builds, hosted MySQL, HTTPS/proxy deployment and live credentials: not tested.
