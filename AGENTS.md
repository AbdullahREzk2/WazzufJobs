# AGENTS.md: rules for coding agents in WazzufJobs

This file is the single source of truth for agent rules. `CLAUDE.md` imports it. The human process is in
[CONTRIBUTING.md](CONTRIBUTING.md); if the two ever disagree, stop and ask.

## Roles
- **Implementer** (the coding session): works on one issue at a time, on its own branch, and opens the PR.
- **Reviewer** (a separate session): read-only; reviews a PR against its issue and these rules.
- **Tech lead** (Claude Web): decides open questions and reviews every PR.
- **Owner:** approves gated actions and merges.

## NEVER
- Merge a PR, approve a PR, or push to `master` or `phase/*`.
- Force-push, or rewrite published history (`rebase`, `reset --hard`, amend of pushed commits).
- Deploy anything, or read or change production data (including database resets).
- Create, read or print secrets: `.env*`, `appsettings.*.local.json`, `secrets*`, tokens, `~/.config/gh/**`.
- Change Vercel, MonsterASP or Cloudinary settings or assets.
- Enable Google login or CV uploads.
- Disable, skip, delete or weaken tests (no `Skip =`, `xit`, `xdescribe`, `.skip`, commented-out tests, looser assertions).
- Weaken authorization or ownership checks.
- Store tokens in `localStorage` or `sessionStorage`.
- Trust forwarded-IP headers (`X-Forwarded-For` and similar).
- Invent protocol details that are not in the approved docs or a tech-lead decision.
- Work outside the issue's scope (note it under "Deferred findings" instead).

## ALWAYS, per issue
1. Sync: `git fetch origin --prune`, check out the phase branch, `git pull --ff-only`; check the expected head and a clean tree.
2. Close the previous issue once its PR is merged. PRs into the phase branch do **not** auto-close issues:
   `gh issue close <n> --reason completed --comment "Done in #<pr> (merged as <sha>)."`
3. Print the issue body **and all comments**. Comments starting with "Tech-lead decision" are binding.
4. Branch from the phase branch: `<type>/<issue#>-<slug>` (`feat`, `fix`, `test`, `docs`, `ci`, `chore`).
5. Tests ship in the same PR. Every security protection gets a test that **fails if the protection is removed**.
6. Tests use disposable local databases only (throwaway SQL Server databases or EF InMemory), never `WazzufJobsDB` or production.
7. Conventional Commits with `Refs #<n>` in the body.
8. Push only your own branch. Open the PR into the phase branch using `.github/pull_request_template.md`, with `Closes #<n>`.
9. CI (`backend` and `frontend`, both required) must be green.
10. Stop and report. Do not start the next issue.

## Reviewer rules
- Read-only: no edits, commits, pushes, comments that approve, or merges.
- Check the diff against the issue (scope, acceptance criteria, tests required), these rules and the security invariants.
- Verdict: **PASS**, **CONCERNS** or **FAIL**, each finding with `file:line` evidence and why it matters.

## Where the truth lives
- `docs/architecture/*` (the phase design, e.g. `p02-domain-identity.md`)
- `docs/architecture/security-invariants.md`
- `docs/decisions/p02-decision-log.md` (the current phase's decision log)
- "Tech-lead decision" comments on issues
- Runbooks in `docs/runbooks/` (operator procedures; agents never run production steps)

## Commands
Backend (from the repo root; SDK per `global.json`):
```sh
dotnet build SrcCode/WazzufJobs/WazzufJobs.sln
# connection string of a local/throwaway SQL Server; without it the SQL tests are skipped locally
export WAZZUF_TEST_SQLSERVER="Server=...;TrustServerCertificate=True"
dotnet test SrcCode/WazzufJobs/WazzufJobs.sln
# CI also sets WAZZUF_TEST_REQUIRE_SQLSERVER=1: an unreachable server fails the SQL tests instead of skipping them
```
Run locally (per `README.md` "Getting Started"). The API needs the owner's .NET User Secrets
(`docs/runbooks/configuration-and-secrets.md`); agents never create, read or print them:
```sh
dotnet run --project SrcCode/WazzufJobs/WazzufJobs.API   # https://localhost:7154 (Swagger at /, health at /health)
cd SrcCode/Frontend/wazzuf-jobs-frontend && npm start     # ng serve, http://localhost:4200
```
Frontend (in `SrcCode/Frontend/wazzuf-jobs-frontend`, Node per `.nvmrc`):
```sh
npm ci                                   # must leave package-lock.json unchanged
npx ng build --configuration production
npx ng test --watch=false
```

## Stop and ask when
- docs, decisions or issue text contradict each other;
- a detail is unspecified (write it under "Open questions"; do not guess);
- an action is irreversible or touches anything in the NEVER list or the owner's approval gates;
- a fix would need a change outside the issue's scope;
- a test fails for a reason you cannot fix without weakening it.

## Report format (short)
1. What was done (per brief step).
2. Evidence: exact commands and counts (tests passed/failed/skipped, build result), CI run links.
3. Deviations from the brief, and why.
4. Open questions.
5. Links: issue, PR, commits.
6. What was pushed (branch names), and confirmation that nothing else was pushed or merged.

## Enforcement
`.claude/settings.json` denies the most dangerous commands (merge, approve, force-push, pushes naming
`master`/`phase/*`, `reset --hard`, `rebase`, `gh auth token`) and reads of secret files. These rules are
**defence in depth**: pattern-based rules can be bypassed (for example `sh -c '...'`, a plain `git push` to a
protected upstream, a git or gh alias, or a script that opens a file itself). **Branch protection on GitHub is the
real enforcement** (PR required, admins included, required CI checks, no force-push or deletion). Never try to work
around either. `disableBypassPermissionsMode: "disable"` prevents sessions from running in bypass-permissions mode
(which skips permission prompts). Changes to the rules take effect in a new session. Personal settings belong in
`.claude/settings.local.json` (gitignored); a deny rule cannot be overridden from any scope.
