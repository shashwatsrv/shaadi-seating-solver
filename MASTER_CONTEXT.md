# MASTER_CONTEXT.md — Index + Right Now

Entry point for the project. **Each fact lives in exactly one file** — this file only
indexes and holds the live handoff block. If info here conflicts with a linked file,
the linked file wins; fix this file.

Canonical status labels: **CONFIRMED / PROPOSED / IN PROGRESS / BLOCKED / UNVERIFIED /
REJECTED / Unknown / TBD**. (Task statuses like READY/BACKLOG live only in the build plan.)

---

## RIGHT NOW (update every session)

- **As of:** Thu 17 Dec 2026, ~23:59 IST (build day 1; deadline Sun 20 Dec midnight IST)
- **Repo:** one repo only, `github.com/shashwatsrv/shaadi-seating-solver` (public, MIT).
  The old `-team` planning repo's history was merged into `main` with the SAM branch.
  Everyone works on `main`; run `pre-commit install` once per clone (gitleaks).
- **API is live** (Shivang redeployed from `main` with `sam deploy`, 17 Dec ~20:30). Live check
  passed: `python tools/smoke_api.py <ApiUrl>` (12 checks: create, save sample, bad
  save 400, 404, solve, poll, contract-shaped plan, publish, CORS PUT). The `ApiUrl` is
  in the stack outputs and the group chat, not in this public repo.
- **Frontend is live on Amplify Hosting** (17 Dec 21:03, Sydney, branch `staging`, manual
  zip upload). Page, assets and CORS checked. How to get the site URL and redeploy: `CONTEXT.md`.
- **Real solver is live** (task 6, deployed 17 Dec 21:37): "Seat everyone" on the live site
  seats all 120 sample families at 42 tables. Day-1 goal was met at 21:06.
- **Re-planning works live** (R-15 fixed 17 Dec, `032f2df`): a late family of 6 moved 3 to 6
  guests in 8 of 8 runs, all proven optimal (docs/experiments.md EXP-6).
- **Done in code (all tests green: `python -m pytest backend -q`, 48 tests):**
  - Solver (tasks 4, 11): `backend/seating/`.
  - Task 1: README, LICENSE, gitleaks hook.
  - Tasks 2 + 7 (**deployed**): `infra/template.yaml` + `backend/api/`. All six
    routes incl. `POST /events` and `PUT /events/{id}`; input checks with a 400 that
    lists every bad row; 128-bit event IDs; max 3 solves at once (429); solve route
    throttled to 1/s (burst 3); failed or stuck runs report `failed`; plans follow the
    contract shape. API tests in `backend/api_tests/` (moto, no AWS needed).
  - Task 6 (**deployed**): `backend/solver_lambda/` runs the real solver as a container
    Lambda. `tools/smoke_api.py` passes on the live API (docs/experiments.md EXP-4, EXP-5).
  - Task 5: `sample-data/floor.json` (42 tables of 10, warmth mix 16/9/17) + guest list
    `test-data/large-120f.csv`. Seats all 405 guests on a laptop (docs/experiments.md EXP-3).
  - Task 8 (**deployed**): `frontend/` guests screen. Builds and lints clean.
- **Task 9 floor plan screen built, not deployed** (17 Dec late, `5b20739`): step 2 is now a
  warmth-coloured table grid (TS port of `warmth.py`, verified identical on the sample floor),
  DOOR/HEAT markers, click-a-table panel with occupancy and families, unseated banner and
  collapsible compromises. `PlanScreen.tsx` removed. `lib/parts.ts` reconstructs `Name (i/n)`
  split-part sizes for guest counts. Build + lint clean; NOT yet checked against the live API —
  needs a frontend redeploy (build with `VITE_API_URL`, zip `dist/` forward-slash paths).
- **Open gaps:**
  - DONE: frontend `types.ts` + `api.ts` follow the API; `frontend/public/sample-floor.json`
    added. Wired to "Seat everyone →" (`d8104d2`).
  - DONE (code, undeployed): task 9 floor plan screen — see above.
  - Task 3 is Harsh's (claimed `66b76c9`): DONE, works on the
    live site. Branch `harsh/seat-button` is a separate scaffold: do not merge, delete.
  - `main` has commits dated 11 to 16 Dec (old planning repo). Submission checklist
    wants history from 17 Dec: team decision whether to leave or rewrite.
- **Current deployer:** Shashwat. Budget alert is set (Q-4 closed).
- **Deploy blocker fixed (17 Dec 21:18):** Shashwat's `sam deploy` failed with "S3 error:
  Access Denied" because of a stale login from 14 Dec, not permissions. If it comes back:
  `aws logout`, then `aws login`. Task 6 was deployed from that login (R-14 closed).
- **To deploy the backend (changed by task 6):** with Docker Desktop running, `git pull`,
  `cd infra`, `sam build --use-container`, then `sam deploy`. A `sam deploy` without the
  build no longer works.
- **Next action:** redeploy frontend so task 9 is live (needs `VITE_API_URL` at build time);
  then publish and the late-change form (task 12), unseated/compromises panel (task 10).
- **Blockers:** spec gaps (Q-11). Account verification did not block Amplify (R-13).

---

## INDEX — where each fact lives

| Topic | Canonical file |
|---|---|
| What we're building, scope (Must/Should/Stretch), architecture, data contract, solver spec, design decisions table, demo video script, build schedule, agent rules | `AGENTS.md` |
| Settled build details (stack, DynamoDB layout, distance rule, splits, limits, throttle), ordered claimable tasks, solver test list, screen sketches | `docs/build-plan.md` |
| Team status, prep checklist, chronological log (with AI-tools column) | `CONTEXT.md` |
| Product/architecture/implementation decisions + reasoning | `docs/decisions.md` |
| Measured results, experiments, reproducibility notes | `docs/experiments.md` |
| Risks, blockers, spec-gap risks | `docs/risks.md` |
| Submission requirements, judging→evidence map, demo outline, checklist | `docs/submission.md` |
| 6-role agent pipeline + orchestrator protocol | `agents/ORCHESTRATOR.md` + `agents/*.md` |
| Build-step + solver flowcharts | `docs/flowcharts.png` |
| Test CSVs (10–120 families + edge cases) | `test-data/`, generator `tools/gen_test_csvs.py` |

---

## OPEN QUESTIONS

| ID | Question | Why it matters | Responsible | Status |
|---|---|---|---|---|
| Q-5 | Real wedding-seating rules from a practitioner? | Solver weights realism | UNASSIGNED | OPEN |
| Q-7 | Bedrock access on Free-plan account? | Stretch feature only | UNASSIGNED | OPEN |
| Q-11 | Spec gaps in `docs/build-plan.md` ("Spec gaps" section: pins, family id, baseline_run, stuck runs, CORS, event ID) — agreed? | Contract stability | Team at next sync | OPEN |

Closed: Q-1 (no roles), Q-2 (AWS access), Q-4 (budget alert set 17 Dec), Q-3 (React comfort — informational only), Q-6 (DynamoDB —
build-plan), Q-8 (adjacency — build-plan), Q-9 (Vite — build-plan).

---

## CHANGELOG

| Version | Date | Summary |
|---|---|---|
| 1.0 | 16 Dec | Initial MASTER_CONTEXT.md (18 sections) seeded from AGENTS.md + CONTEXT.md |
| 1.1 | 17 Dec | Reconciled with `docs/build-plan.md` (no-roles, settled details) |
| 2.0 | 17 Dec | Restructured to index + Right-now block; detail moved to `docs/decisions.md`, `docs/experiments.md`, `docs/risks.md`, `docs/submission.md`; dev log consolidated into CONTEXT.md; spec gaps + demo.py + gitleaks added to build plan |
| 2.1 | 17 Dec | Task 9 floor plan screen added (undeployed); next action updated to frontend redeploy + task 12 |
