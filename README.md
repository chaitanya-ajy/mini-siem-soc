# Mini SIEM & SOC Monitoring Dashboard

A single-organization SOC dashboard built with React, FastAPI and MySQL. It includes log ingestion, threat rules, alerts, incident tracking and aggregate metrics.

## Security upgrade — read before deploying

**Do not expose the previous release on the public internet.** The old release committed default credentials and allowed unrestricted access to operational endpoints. Treat those credentials as compromised: rotate all database/admin credentials and any secrets reused elsewhere, audit existing accounts and data, and invalidate old tokens. Do not copy old values into the new configuration.

The upgraded application has no default accounts and no JWT signing key. Its new opaque bearer sessions expire after 30 minutes by default and are revocable on logout or by the offline account manager. Only token digests are stored; browser sessions are memory-only (a reload requires sign-in). Existing non-Argon2id password hashes cannot authenticate and must be reset using the offline CLI. This intentionally breaks legacy login tokens and the old refresh route.

## Start locally (Docker recommended)

Requires Docker Compose and Python 3. From the project root:

```sh
python3 scripts/init_env.py
docker compose up --build -d
docker compose exec backend python -m app.manage_users create administrator admin@example.com --role admin
```

Enter a unique strong password at the hidden prompts. Open http://localhost:5173. Only the frontend is exposed, on loopback; MySQL and the backend are on private Docker networks.

**Existing installation:** first back up MySQL, using a secure backup destination. Do not delete its volume. Changing `.env` does not change passwords for an already-initialized MySQL volume: coordinate actual database user/password rotation with your database administrator, then update `DATABASE_URL`. Verify the existing database name, volume and user match the deployment, and run account review/reset steps below. Do not use the fresh-install script as a credential migration. Docker is configured for local development, not public HTTPS service.

### Run without Docker (local SQLite)

At the project root, use two terminals. Python 3.12 and Node 22.12+ are recommended.

Terminal 1:

```sh
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
export ENVIRONMENT=development
export DATABASE_URL=sqlite+aiosqlite:///./siem-local.sqlite3
python -m app.manage_users init-db
python -m app.manage_users create administrator admin@example.com --role admin
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --no-access-log --no-server-header
```

Terminal 2:

```sh
cd frontend
npm ci
npm run dev
```

Visit the Vite local URL. The dev proxy forwards `/api` to the backend.

## Role policy

| Role | Permissions |
| --- | --- |
| Viewer | Own profile, aggregate dashboard and trends. No raw logs, IP details, incidents, alerts or rules. |
| Analyst | Viewer access plus SOC logs, alerts, incidents, threat rule inspection and sample detection. Can create logs/alerts/incidents and update their status/assignment. |
| Admin | Analyst access plus account creation and rule creation, deletion, enable/disable. |

SOC staff share the same organization's operational data. There is no multi-tenant isolation. Do not assign untrusted third-party users analyst/admin roles. Role and active status are verified against the database on every protected API request, not trusted from the client.

Use the offline account manager for account administration:

```sh
docker compose exec backend python -m app.manage_users list
docker compose exec backend python -m app.manage_users reset-password administrator
docker compose exec backend python -m app.manage_users set-role USERNAME viewer
docker compose exec backend python -m app.manage_users disable USERNAME
```

Replace usernames as appropriate. Reset each trusted existing user's password; disable unknown or former users and review roles carefully. Use the `create` command when no trusted administrator exists. Account changes revoke existing sessions. Never provide passwords as shell arguments or paste them into chat. Only authenticated administrators can use the JSON account creation endpoint `POST /api/auth/register`. Registration is not public.

## Configuration

Copy no production secret into browser code. `VITE_API_URL` is a **public HTTPS origin**, not a key; leave empty for same-origin proxy. Treat all `VITE_*` values as public.

| Server setting | Purpose |
| --- | --- |
| DATABASE_URL | Required. Dedicated MySQL account; encode URL-reserved credentials. SQLite is development/test only. |
| ENVIRONMENT | Defaults to production, rejecting HTTP CORS origins and SQLite. |
| CORS_ORIGINS | Comma-separated exact origins without paths; empty for same-origin deployment. No wildcard or credentialed CORS. |
| DB_SSL_CA | CA certificate file for verified MySQL TLS. |
| DB_PRIVATE_NETWORK | Explicit local isolated DB exception; never use it to permit remote unencrypted DB traffic. |
| SESSION_MINUTES | 5–120 minutes, defaults to 30. |
| RATE_LIMIT_PER_MINUTE | Defaults to 120 requests per client IP. |
| LOGIN_LIMIT_PER_MINUTE | Defaults to 10 login attempts per client IP. |

Secrets belong in host secret-manager settings or a local ignored `.env` with mode 0600, not Git. Reject all requests over plain HTTP on publicly deployed services.

## Production checklist

1. Back up and test restoration; rotate database credentials and check the deployed environment, database users and account list. Review all privileged accounts created before this upgrade. Remove the obsolete JWT configuration only once old services are stopped. If reused, rotate it elsewhere.
2. Deploy over HTTPS behind a configured reverse proxy or private VPN. Restrict database and backend network access. For hosted MySQL, set `DB_SSL_CA` to the provider's trusted CA; do not enable the local-network exception. Configure an account that can access only this schema, not root/global privileges.
3. Run `python -m app.manage_users init-db` using an approved schema migration account with DDL rights, then switch the running backend to a dedicated runtime user with SELECT/INSERT/UPDATE/DELETE on the required tables. Schema initialization adds the auth session table; it does not delete existing data. Compare and reconcile the existing schema before deployment.
4. Restrict production CORS to the actual frontend HTTPS origin. Both Vercel configurations ship CSP and other security headers. Replace the Vercel CSP's broad HTTPS connection directive with the exact trusted API origin when known. The Docker frontend already restricts connections to same origin. Inline style attributes remain allowed by CSP because the current UI uses React inline styles; scripts are restricted to same-origin without unsafe-inline/eval.
5. Rate limits are bounded and in-process, including per-account login limits and global ceilings. Deploy a single API process initially, with trusted reverse-proxy IP handling configured explicitly; do not trust arbitrary forwarded headers. Behind the default local proxy clients share a rate-limit bucket. For multiple processes/instances, implement shared rate limiting at the trusted gateway or Redis before exposing publicly. Configure edge body/time limits, access logging that redacts all credentials, monitoring, alerting and MFA/SSO at the access gateway where possible.
6. Run the security regression suite and client build; perform a staging MySQL migration and deployment smoke test before promoting. Check container image CVEs and scan the public deployment separately with authorization.

## Tests and audits

```sh
cd backend
pip install -r requirements.txt pytest httpx pip-audit
python -m pytest -q
pip-audit -r requirements.txt
cd ../frontend
npm ci
npm audit
npm run build
```

The tests use disposable SQLite and random test passwords, not your live database. See [SECURITY.md](SECURITY.md) for the security review, limitations and credential-rotation steps.

Custom rules support equality, substring and bounded numeric port comparisons. Legacy arbitrary regular expressions are not executed (to avoid unbounded work); replace them with safe rules. Raw log evidence is preserved as text and rendered with React escaping.
