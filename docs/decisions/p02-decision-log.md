# Phase 02 decision log

Each entry records what was decided, by whom and when, and where the design is specified. "Owner" means the project owner's written approval in the working session. Section references (§) point to `docs/architecture/p02-domain-identity.md`.

**Status values:**
- **Approved**: approved in principle with the architecture on 2026-10-31.
- **Gated**: needs a separate, explicit approval at the named stage.
- **Pending**: waiting for evidence, such as a probe result.

## Inherited (Phase 00, unchanged)
| ID | Decision | Status |
|---|---|---|
| P00-DEMO | Shared demo accounts per role, plus a nightly reset of an isolated demo dataset | Approved (Phase 00) |
| P00-COMPANIES | Company self-registration, then verification by a Super Admin or Moderator before jobs can be submitted | Approved (Phase 00) |
| P00-STAFF | Staff roles are Super Admin and Moderator. A Moderator never sees CVs or AI assessments. | Approved (Phase 00) |
| P00-UI | Angular Material with a custom WazzufJobs theme, delivered in P03 | Approved (Phase 00) |
| P00-NOADMIN | No default or seeded administrator, ever | Approved (C0) |

## Phase 02 owner answers (2026-10-31)
| ID | Decision | Status |
|---|---|---|
| P02-FE | Minimal Angular changes in P02 only: 2FA login step, TOTP enrollment, auth service and interceptor, read-only Roles page. No redesign. | Approved |
| P02-VERIFY | Post-deployment checks use synthetic verification data. CV uploads stay disabled. | Approved |
| P02-COOKIE | Move the refresh token to an httpOnly cookie in P02, gated by VER-08 | Approved. VER-08 (S0): **viable** under D-PROXY-IP v2 (`docs/architecture/ver-08-auth-proxy-probe.md`) |

## Architecture decisions
| ID | Decision | § | Status |
|---|---|---|---|
| D-IDS | `int` ids for jobs, applications, categories and resumes; GUIDs for companies, sessions and challenges | 1 | Approved |
| D-PLATFORM-CO | A seeded "WazzufJobs" platform company (Baseline_v2 seed) owns admin-created jobs until P04. It is looked up by `IsPlatform`, never taken from input; missing → 503, nothing created. | 1 | Approved; **implemented in S2b** |
| D-RESUME-S2B | Until resume versioning (P05) a candidate has one current resume, replaced in place, and admins review the current CV (exact C0 behaviour). Deleting a CV that an application references keeps a `Removed` record without a file. Applications record `ResumeId` for P05. | S2b doc | Implemented in S2b (preserves C0 tests); snapshot semantics deferred to P05 |
| D-SQL-SESSION | Every deployment script starts with `tools/p02/db/session-options.sql` (sets and verifies options; `NOEXEC` on failure) instead of relying on `sqlcmd -I` | S2b doc | Implemented in S2b (owner requirement) |
| D-STAFF-ROLES | Staff roles cannot be assigned through the legacy Users endpoints. Moderator management comes in P09. | 2 | Approved; **implemented in S3** (403 `Users.StaffRolesManagedSeparately`) |
| D-S3-CATALOG | `PermissionCatalog` (code) is the only source of role permissions. Tokens are built from it at sign-in; the database seed and `04` must equal it. Permission strings are append-only; no new strings in S3. | S3 doc | Implemented in S3 |
| D-S3-ALIASES | Legacy aliases (`SuperAdmin` → `Admin`, `Candidate` → `User`) appear only in the token's `roles` claim for the unchanged Angular guards. The API authorizes by permission only; the JWT role claim type is set to a type no token carries, so role checks never succeed. Aliases are rejected as input. | S3 doc | Implemented in S3 |
| D-S3-COMPAT | A role is valid only for its account type (SuperAdmin/Moderator: real Staff; DemoAdmin: demo Staff; Candidate; CompanyUser: Company). At most one role per account. Unknown or incompatible stored roles grant nothing at sign-in (fail closed). | S3 doc | Implemented in S3 |
| D-S3-ROLES-API | Roles are fixed. Role mutation routes stay mapped behind `roles:read` and always return 403 `Roles.Fixed`; `roles:create/update/delete` are kept as strings but granted to no role. | S3 doc | Implemented in S3 |
| D-S3-DEMOADMIN | DemoAdmin gets only public reference-data permissions (`jobs:read`, `categories:read`) until demo scope exists (S9): no `users:read`, because identity tables are not demo-filtered | S3 doc | Implemented in S3; revisit in S9 |
| D-S4-ACCESS | Company access only through `ICompanyAccessService` (active membership, Company account, enabled, same partition, not the platform company). Platform roles, including SuperAdmin, grant no company access; non-members get 404. | S4 doc | Implemented in S4 |
| D-S4-SUSPENDED | Members of a suspended company keep only `ViewCompany` (profile and status); everything else 403 `Company.Suspended` | S4 doc | Implemented in S4 |
| D-S4-TEAM | Team-management rules (owners managed only by owners; last active owner kept, under a company-row lock) implemented as handlers in S4; their endpoints ship with invitations in P04 | S4 doc | Implemented in S4 (not exposed) |
| D-S5-ATOMIC | Privileged changes and their audit entry share one transaction (`IAuditLog.RecordAsync`); the existing lock and role helpers join it. If the entry cannot be written, the change rolls back. | S5 doc | Implemented in S5 |
| D-S5-FAILCLOSED | Successful sign-in and admin CV download require their entry (no tokens or file otherwise). Failure, denial, sign-out and reset-request entries are best-effort and logged, never changing the response (no account-existence signal). | S5 doc | Implemented in S5 |
| D-S5-DETAILS | Audit details pass an explicit key allowlist with plain-token values; IP stored only as HMAC-SHA256 with an HKDF subkey of `Security:DataKey`; `Security:DataKey` required outside Development (startup fails otherwise) | S5 doc | Implemented in S5; owner sets the key at S11 (D-CONFIG) |
| **D-S6A-TRANSPORT** | S6a builds the transport-neutral session engine only. `login`, `refresh` and `revoke-refresh-token` stay exactly as today (legacy plaintext refresh tokens) until S6b; no interim body transport for the new tokens. | S6a doc §0 | **Owner decision 2026-11-01**; the S6b end state is D-S6B-02/03 |
| D-S6A-CHECK | Every authenticated request requires a `sid` naming an active session of the token's user (not revoked, not expired, account enabled); 30 s cache with in-process eviction; access tokens capped at 15 minutes in code | S6a doc | Implemented in S6a |
| D-S6A-REVOKE | Password change and reset, disabling and role changes end all of the account's sessions, atomically with the change and its audit entry; refresh-token replay ends that session | S6a doc | Implemented in S6a |
| D-S3-LASTADMIN | Changes that can remove an active Super Admin take an update lock on the SuperAdmin role row, then count and change in one transaction (fixes F-S3-1, a race in the C0 guard) | S3 doc | Implemented in S3 |
| D-404 | A resource outside the caller's tenant or ownership returns 404. A missing permission returns 403. | 4 | Approved |
| D-SESSION-TTL | Access token 15 min. Candidate/company refresh 14 d sliding, 30 d absolute. Staff refresh 8 h sliding, 24 h absolute. Rotation grace 10 s with no credentials issued. Session-check cache 30 s. | 5.1–5.2 | Approved |
| D-ROTATION | Compare-and-swap rotation. A filtered unique index allows at most one usable refresh token per session. Reuse after the grace period revokes the session. | 5.2 | Approved |
| D-PROXY | Only the four cookie endpoints (`session/prepare`, `session`, `refresh`, `logout`) go through a static `vercel.json` route (delete-then-set secret transform, caching off, no middleware). Cookie endpoints require the secret, otherwise 403. | 5.4 | Approved; verified by VER-08 |
| ~~A1~~ | Trust `Forwarded` / `X-Vercel-Proxied-For` as the client IP when the proxy secret is valid | 5.4 | **Rejected 2026-10-31.** Forwarded client-IP headers can't be established as a reliable security boundary (undocumented; a related documented header proved spoofable). |
| **D-PROXY-IP v2** | **No client IP is ever read from headers.** **Split routing:** credential and email endpoints direct to MonsterASP, keyed by the TCP peer (IPv6 /64); cookie endpoints proxied behind the secret gate. Credential endpoints reached with a secret or `X-Vercel-Id` → 403. | 5.3–5.4 | **Approved 2026-10-31** |
| D-HANDOFF | Browser-bound, single-use session hand-off (`__Secure-wj_bind` + `bindingHash`, 60 s, CAS consume). The first refresh token is issued only via the proxy. | 5.3 | **Approved**, subject to full local security and concurrency tests (S6b) |
| D-INVARIANTS-P02 | Re-word C0-7 and replace P02-7 without weakening protections | invariants | **Approved 2026-10-31** |
| D-WAF-RATELIMIT | Vercel WAF per-IP rate-limit rule on `/api/auth/*` (documented; Hobby: one rule) | 5.4 | Optional. **Not to be configured in production yet.** |
| R-SAFARI | Real Safari / iOS cookie behaviour unverified (VER-08 F3) | 5.5 | **Open risk.** Test before production deployment where possible. |
| D-FAILCLOSED | If VER-08 fails, the owner decides the transport. Body transport is **not** selected automatically, and none of the prohibited fallbacks is ever used. | 5.5 | Approved |
| D-VER08 | The probe runs in a throwaway Vercel project with a disposable secret and synthetic data only | 5.5 | Approved (S0) |
| D-2FA | Mandatory TOTP for Super Admin and Moderator (Demo Admin exempt). Replay protection, encrypted key, 10 hashed recovery codes, break-glass SQL script. | 6 | Approved |
| D-BOOTSTRAP | One-time Super Admin bootstrap: hashed token plus password plus a confirmed account. The endpoint returns 404 when inactive. The C0 SQL script is archived. | 7 | Approved |
| D-AUDIT | Append-only audit log (trigger). Unknown-email login failures are not audited. IP addresses are stored as HMACs. | 7 | Approved |
| D-VALIDATION | `ValidationBehavior` is carried into P02 as stage S1. Existing validators are made compatible with current clients before enabling them; responses use RFC 9457 `ValidationProblemDetails` with `detail` = the first message. | 12 | Approved; **implemented in S1** (`docs/architecture/p02-s1-validation.md`) |
| D-CATEGORIES | Seed the current category list without icons | 9 | Approved |
| D-REHEARSAL-MAIL | Pickup-directory email sender for the local rehearsal only. Startup refuses it in Production. | 9.1 | Approved |
| D-CONFIG | New server secrets (`Security:DataKey`, `Proxy:SharedSecret`) and the Vercel env var `WJ_PROXY_SECRET`. The owner generates and sets them; the values are never shared. | 5.4, 6 | Approved; owner action at S11 |
| D-ORPHANS | After the reset, Cloudinary image orphans are inventoried read-only. Deleting them is a separate approval. | 9 | Approved |
| **D-RESET** | Reset the production database to `Baseline_v2` | 9, 13 | **Gated**: after the S10 rehearsal report |
| VER-SQL | Verify how SQL will be run on MonsterASP (remote `sqlcmd`/SSMS preferred; the web tool only if it runs multi-batch scripts on one session) | S2c doc | **Prerequisite for D-RESET** (owner) |
| D-PROD-DRYRUN | Read-only dry run of `01` against production to confirm the migration history and inventory before reset day | S2c doc | **Requires separate approval** (read-only) |
| **D-FIXTURE** | Upload 2 synthetic PDFs to Cloudinary for verification data | 13 | **Gated**: at S11 |
| D-BACKUP | Optional MonsterASP backup before the reset | 13 | Recommended; owner's choice at S11 |
| D-DEPLOY / D-PUSH | Production deployment, then pushing and merging | 13 | **Gated**: S11 / S12 |

## S6b decisions (D-S6B-00 … D-S6B-18)
Source: issue #4 (decision text D0–D12 and its tech-lead decision of 2026-12-09) and the tech-lead decisions of 2026-12-09 on #7 (D13), #6 (D14), #13 (D15) and #14 (D16), and the tech-lead decision of 2026-12-22 on PR #40, relayed by the owner (https://github.com/AbdullahREzk2/WazzufJobs/pull/40#issuecomment-7950353614) (D17, D18 and the follow-up corrections). D-S6B-*nn* is D*nn* of those texts. **These decisions take precedence over older text** in the architecture documents; every amended statement cites its id. Wording is tidied; the meaning is unchanged.

| ID | Decision | § | Status |
|---|---|---|---|
| D-S6B-00 | S6b is split into **S6b-1** (backend transport) and **S6b-2** (frontend, `vercel.json`, dev proxy, browser E2E). S6b closes only when both are merged. | 12 | Approved 2026-12-09 (tech lead) |
| D-S6B-01 | **Logout** identifies the session from the refresh cookie (current or consumed token), revokes it with a CAS on `RevokedAt IS NULL`, and always returns 204 with the cookie cleared (unknown or expired cookie included). No bearer token is needed. The proxy gate and CSRF are required. Audit `auth.logout`. | 5.2, 5.3 | Approved 2026-12-09 (tech lead) |
| D-S6B-02 | `refresh` is replaced in place by the cookie engine (body ignored, proxy-only). `revoke-refresh-token` returns 410 ProblemDetails `Auth.EndpointRetired`. `LegacyRefreshTokens` is no longer read or written (tested); the table is dropped in I-18 (#18, before S10). Supersedes the interim part of D-S6A-TRANSPORT. | 5.2, 10 | Approved 2026-12-09 (tech lead) |
| D-S6B-03 | **Contracts.** `prepare` → `{bindingHash}` + `Set-Cookie: __Secure-wj_bind` (`Path=/api/auth; HttpOnly; Secure; SameSite=Strict; Max-Age=600`). `login` takes `{email, password, bindingHash?}`; **with** `bindingHash` it returns **only** `{handoff, handoffExpiresIn: 60}`. `session` `{handoff}` → `{id, email, userName, firstName, lastName, token, expiresIn}` + the refresh cookie, and clears `wj_bind`. `refresh` (no body) → the same shape + the rotated cookie. `logout` → 204. | 5.3, 10 | Approved 2026-12-09 (tech lead) |
| D-S6B-04 | Login **without** `bindingHash` stays allowed: access token and session, no refresh token. `X-WJ-CSRF` is required on every direct credential endpoint for **all** clients; the two `tools/c0/deploy` scripts are updated accordingly. | 5.3 | Approved 2026-12-09 (tech lead) |
| D-S6B-05 | `ipLimit` is removed from the four proxied endpoints. **Per-token limiter** 10/min (SHA-256 of the token or hand-off) on `refresh`, `logout` and `session`. `prepare`: no limiter (stateless; documented). IPv6 /64 partitioning for direct endpoints. **Per-account login limiter**: the value from §5.4, else 10 per 5 minutes per normalized email (§5.4 named no value, so 10 per 5 minutes applies). **Amendment to §5.4:** the global failure budget (120 failures/min) is a **monitoring threshold** that emits a rate-limited security warning and **never blocks** requests, because a blocking global budget reachable through the public proxy is a trivial denial-of-service lever. | 5.4 | Approved 2026-12-09 (tech lead) |
| D-S6B-06 | `Proxy:SharedSecret` plus optional `Proxy:PreviousSharedSecret`, each base64 decoding to ≥ 32 bytes. Outside Development, a missing or weak secret is a **startup failure**. In every environment an unset secret makes the proxied endpoints fail closed (403 `Proxy.Required`); there is no bypass switch. | 5.4 | Approved 2026-12-09 (tech lead) |
| D-S6B-07 | **Local development mirrors production.** `apiUrl` is direct (`https://localhost:7154/api`); `authBaseUrl` is `/api/auth` through `proxy.conf.js`, which forwards only the four auth routes and deletes then sets `X-WJ-Proxy-Secret` from the env var `WJ_PROXY_SECRET` (fails loudly if unset; never committed). `__Secure-` cookies over `http://localhost` are accepted for Chromium and Firefox; Safari in development is unsupported (documented). The Production origin allowlist excludes localhost. | 5.3, 10 | Approved 2026-12-09 (tech lead) |
| D-S6B-08 | The hand-off code is **consumed before the binding check**. Any failure burns it, returns a uniform 401 and audits `auth.handoff.failed`. | 5.3 | Approved 2026-12-09 (tech lead) |
| D-S6B-09 | Cross-tab sign-out via `BroadcastChannel("wj-auth")` (`signed-out` / `signed-in`); server-side revocation remains authoritative. | 10 | Approved 2026-12-09 (tech lead) |
| D-S6B-10 | Access token and profile in memory only, restored on startup via refresh. The legacy `localStorage` keys `wazzuf_token`, `wazzuf_refresh` and `wazzuf_user` are deleted on startup. | 5.1, 10 | Approved 2026-12-09 (tech lead) |
| D-S6B-11 | JwtBearer `ClockSkew` = 30 s | 5.1 | Approved 2026-12-09 (tech lead) |
| D-S6B-12 | Doc fixes: VER-08 A2 wording; rollback script names (`90_rollback_drop_baseline_v2.sql` + `91_p01_schema.sql`); the single-worker claim becomes "pending verification in S10/S11"; the contract snapshot test is tracked as I-19 (#19). | 5.1, 9, 10, 13, 16 | Approved 2026-12-09 (tech lead); applied by #4 |
| D-S6B-ROUTES | Vercel's documented error says `routes` cannot be combined with `rewrites`, `redirects`, `headers`, `cleanUrls` or `trailingSlash`, yet VER-08's probe configuration (`tools/p02/ver-08-probe/site/vercel.json`, `routes` + `rewrites`) passed P1. The evidence conflicts; #13 resolves it through the D-S6B-15 validation. The production `vercel.json` must be **routes-only** (I-13, #13), which is valid either way. | 5.4 | Recorded with D-S6B-12 (#4 decision text) |
| D-S6B-13 | Pending hand-off sessions follow §5.3: created at login with a **15-minute absolute expiry**, extended to the normal `SessionPolicy` lifetimes on successful redemption, in the same transaction. Unredeemed → dead after 15 minutes. If the schema can't express this, the implementer stops and reports. | 5.3 | Approved 2026-12-09 (tech lead, #7) |
| D-S6B-14 | Any CSRF or origin failure returns 403 ProblemDetails `Auth.CsrfRejected`, identical for a missing header, a wrong value or a disallowed origin, without revealing which check failed. Confirm-Email: the implementer confirms that the email link opens an SPA route; if so it stays a direct endpoint and the SPA sends `X-WJ-CSRF`. | 5.3 | Approved 2026-12-09 (tech lead, #6) |
| D-S6B-15 | If `vercel build` needs a login or a project link, do neither: validate `vercel.json` with a script using `@vercel/routing-utils` (`normalizeRoutes`) plus a schema check. Real proxy validation happens on a Vercel preview deployment in S10 (owner approval). | 5.4, 12 | Approved 2026-12-09 (tech lead, #13) |
| D-S6B-16 | Playwright lives in its own package at `SrcCode/Frontend/e2e` with its own lockfile; the app's dependencies are untouched. CI runs E2E as a separate job: Chromium and Firefox required; WebKit may fail with documented reasons. | 10, 11 | Approved 2026-12-09 (tech lead, #14) |
| D-S6B-17 | The per-account login limiter counts **every** attempt for the normalized email, including emails with no account (no account-existence signal). Rehearsal R11 and the §13 post-deploy check test the IP limit with a distinct non-existent email per request (`ratelimit-<n>@example.invalid`), still expecting 429 at request 21, and add a separate per-account check: 11 requests with the same email, 429 on the 11th. The per-account check runs in a fresh IP window (wait ≥ 61 s after the IP check) with its own non-existent address (`peraccount-<run>@example.invalid`); the two-network check uses another distinct non-existent address. Production checks never use real accounts. Implemented in #9. | 5.4, 9.1, 13 | Approved 2026-12-22 (tech lead) |
| D-S6B-18 | Origin and CORS allowlists per environment: Development = `http://localhost:4200` **only**; Production = `https://wazzuf-jobs.vercel.app` **only** (D-S6B-07 and D-S6B-18 cover CORS as well; code change in #6) | 5.3 | Approved 2026-12-22 (tech lead) |
