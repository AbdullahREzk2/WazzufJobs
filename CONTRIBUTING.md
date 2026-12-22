# Contributing to WazzufJobs

This repository is developed in phases (C0, P01, P02, …). Each phase lives on a phase branch, and every change reaches it through an issue and a pull request. The architecture and the decisions behind each phase are in `docs/architecture/` and `docs/decisions/`.

## Roles
- **Implementer:** works on one issue at a time, on its own branch, and opens the pull request.
- **Reviewer:** a separate, read-only session that reviews a pull request against its issue, `AGENTS.md` and the security invariants, and gives a verdict of PASS, CONCERNS or FAIL with `file:line` evidence.
- **Technical lead:** reviews every pull request.
- **Owner:** approves gated actions and merges.

The implementer never merges, never pushes to a protected branch, never force-pushes and never rewrites published history.

Coding agents follow [AGENTS.md](AGENTS.md), the single source of truth for agent rules (imported by `CLAUDE.md`, partly enforced by `.claude/settings.json`).

## Issues
- All work starts from an issue. Issue titles use the backlog id: `[I-05] Proxy gate …`. Later phases have one `[parent]` issue that is split into child issues when the phase starts.
- Every issue has these sections: Goal · Scope · Out of scope · Acceptance criteria · Tests required · Decisions/References · Depends on (and Open questions where needed).
- Labels: `type:*`, `area:*`, `stage:*`, plus `security`, `owner-gated`, `parent` and `blocked` where they apply. Each issue belongs to its phase milestone.

## Branches
- Protected branches: `master` and the current phase branch (for example `phase/02-domain-identity`). They change only through pull requests.
- Work branches are created from the phase branch and named `<type>/<issue#>-<slug>`, for example `feat/5-proxy-gate`, `test/3-frontend-specs`, `docs/4-s6b-decisions`.
- `<type>` is one of `feat`, `fix`, `test`, `docs`, `ci`, `chore`.

## Commits
- Use [Conventional Commits](https://www.conventionalcommits.org/): `type(scope): summary`, for example `feat(auth): add proxy gate for cookie endpoints`.
- Reference the issue in the commit body: `Refs #5`.
- Keep commits small and focused. Never commit secrets, connection strings, tokens or generated packages.

## Pull requests
- One pull request per issue, into the phase branch (or into `master` for the end-of-phase merge).
- The description follows `.github/pull_request_template.md` and contains `Closes #<issue>`.
- Review: the technical lead reviews; the owner merges.
  - Work branches are **squash-merged**.
  - The end-of-phase merge of a phase branch into `master` uses a **merge commit**.
- Head branches are deleted automatically after merge.
- Pull requests into the phase branch do **not** close their issue automatically (`Closes #n` only acts on the default branch). After the merge, the issue is closed manually: `gh issue close <n> --reason completed --comment "Done in #<pr> (merged as <sha>)."`
- All review conversations must be resolved before merging.

## Tests
- Tests ship in the same pull request as the code.
- Every security protection has a test that fails if the protection is removed.
- Never disable, skip or delete a test to get a green run. Existing assertions are never weakened; see `docs/architecture/security-invariants.md`.
- Tests use disposable local databases only (throwaway SQL Server databases or the EF InMemory provider), never the development database or production.
- Run before opening a pull request:
  - backend: `dotnet test SrcCode/WazzufJobs/WazzufJobs.sln` (set `WAZZUF_TEST_SQLSERVER` so the SQL Server tests run);
  - frontend (in `SrcCode/Frontend/wazzuf-jobs-frontend`): `npx ng test --watch=false` and `npx ng build --configuration production`.
- Report the commands and test counts in the pull request.

## Approval gates
These actions always need the owner's explicit approval, for each occurrence:
- deploying anything (backend or frontend);
- reading or changing production data, including database resets;
- creating, setting or rotating secrets (they are set by the owner and never shared);
- changing Vercel, MonsterASP or Cloudinary settings or assets;
- merging pull requests and publishing a phase to `master`.

Issues that need such an approval carry the `owner-gated` label.

## Decisions and documentation
- Decisions are recorded in the phase decision log (`docs/decisions/p02-decision-log.md` for Phase 02) before or together with the code that depends on them.
- When a change contradicts a document, update the document in the same pull request, or record why in the pull request.
