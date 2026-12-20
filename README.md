# Shaadi Seating Solver

**Seat 400 wedding guests in seconds, and when plans change late, move as few people as possible.**

Built for **AWS Winter Hacks** (WeMakeDevs) on AWS Lambda, Step Functions, DynamoDB, API Gateway and Amplify.

> **Live demo:** [staging.d1em80jptfmq7z.amplifyapp.com](https://staging.d1em80jptfmq7z.amplifyapp.com) (try "Use a sample wedding", then "Seat everyone") · **Video:** [youtu.be/lHMS3b2uQ3c](https://youtu.be/lHMS3b2uQ3c)
>
> On the live site, the sample wedding (405 guests, 120 families, 42 tables) is fully seated in 12 to 18 s, or in
> about 4 s when the same guest list and hall were solved before. When a family of 6 confirms late and no table
> has room, the re-plan moves **4 to 11 guests**, and all 14 live re-plans were proven optimal, back on screen
> within about 10 s ([EXP-8 and EXP-9](docs/experiments.md)).

## The problem
Someone in the family always ends up seating the whole wedding: 400 guests, a hall in December with draughty doors, elders who must sit near the heaters, wheelchair users, and two uncles who must never share a table. They finish the chart, and then six more guests confirm the day before. Redoing it by hand means moving half the hall.

## What it does
- **Seats everyone.** It loads guests from a CSV (or a sample wedding) and assigns each family to a table.
- **Respects the hard rules.** It never goes over a table's seats or wheelchair spots, never puts feuding families together, and keeps pinned families where they were pinned.
- **Keeps elders warm.** Tables are rated warm, OK or draughty from where the doors and heaters are, and elders are steered away from the draught.
- **Re-plans with minimal disruption.** After a late RSVP, a cancellation or a head-count change, it re-solves starting from the published plan and charges a penalty for every guest moved. Only a few families change tables, and they are highlighted.
- **Explains itself.** Click a table for "Why is this family here?" and "Why not table 3?", answered from the same rules the solver uses.
- **Lets the planner draw the hall.** A drag-and-drop editor adds and moves tables, doors and heaters, changes seats and wheelchair spots per table, resizes the hall and offers ready-made layouts. Tables recolour warm, OK or draughty as you drag, and it warns when there are fewer seats than guests.
- **Lets the planner steer.** Pin a family to a table, search for a family, and use a slider to trade comfort against moving fewer people. Works on a phone screen.
- **Remembers your work.** Refreshing the page brings back the last plan; "New event" starts over. Five sample guest lists (33 to 405 guests) load in one click.
- **Answers repeat solves fast.** A plan for the same guest list, hall and published baseline comes from a DynamoDB cache in about 4 s instead of 12 to 18, labelled "Cached", with a button to re-solve live on AWS.
- **Is honest about trade-offs.** Compromises (an elder at a draughty table, a "sit together" wish not met) are always listed. Anyone who cannot be seated appears in an "unseated" list with the reason, such as "not enough seats left" or "not enough wheelchair-accessible seats left". The UI says "best plan found" unless the solver proved the plan optimal.

## How it works on AWS
```
React app on Amplify Hosting
  -> API Gateway HTTP API (throttled, no login)
       -> Lambda "api": check input, save the event, start a solve, report status, publish
            (same input solved before? return the cached plan, no solve)
            -> Step Functions "solve-plan"
                 Solve (OR-Tools container Lambda: solve, diff against the published plan, save)
                 on any failure -> MarkFailed (writes "failed" straight to DynamoDB)
            -> DynamoDB: events, guest lists, floor plans, every plan version, solve cache
```

| Service | Role |
|---|---|
| **Amplify Hosting** | Serves the React front end at a public URL |
| **API Gateway** | Public HTTP API, throttled (10 requests/s; solves 1/s, burst 3) so strangers cannot run up costs. The api Lambda also refuses a fourth solve while three are running |
| **Lambda** | The `api` function, plus the solver packaged as a container image (OR-Tools is too large for a zip) |
| **Step Functions** | Runs each solve asynchronously, because a solve can outlast API Gateway's ~30 s request limit. Retries, a 90 s timeout and a catch-all `MarkFailed` step mean the app never waits on a run that died |
| **DynamoDB** | Stores events, guest lists, floor plans and every plan version, plus a cache of finished plans keyed by a hash of the solve input, so a repeat solve skips the solver |
| **AWS SAM** | All infrastructure is defined as code in one template |

Region: `ap-southeast-2` (Sydney).

## The solver
No machine learning and no LLM: seating is a hard-constraint problem, so the planner uses Google's **OR-Tools CP-SAT** constraint solver.

- It assigns **families, not individual guests** (about 120 units instead of 400), which keeps the model small and fast. Families too big for one table are split.
- **Hard rules:** each family sits at one table or is marked unseated; seat and wheelchair capacity; keep-apart pairs never share a table; pinned families stay put.
- **Penalties:**

  | Penalty | Weight |
  |---|---|
  | Guest left unseated | 100000 per person |
  | Elder at a draughty table | 1000 per elder |
  | Feuding families at neighbouring tables | 300 per pair |
  | Elder at an OK (not warm) table | 100 per elder |
  | Guest moved from the published plan | 100 per person (the slider changes this) |
  | "Sit together" pair split | 50 |

- **Warmth** is a grid-distance rule: a table is draughty with a door within 2 cells and no heater within 2, warm with a heater within 2 and no door within 2, and OK otherwise.
- Each solve is **capped at 10 seconds**, using 8 search threads on Lambda's 2 vCPUs.
- **Re-plans start from a good plan.** Plain code first keeps everyone at their published table and seats the change where the fewest guests move, following chains of moves when spare seats are scattered ([`repair.py`](backend/seating/repair.py)). CP-SAT starts from that plan and can only improve on it. Before this, 4 of 10 live re-plans ran out of time with 11 to 18 guests moved; since then all 14 live re-plans have finished optimal, moving 4 to 11 ([EXP-8 and EXP-9](docs/experiments.md)).
- **Explanations** ("Why is this family here?", "Why not table 3?") are plain code in the browser that applies the solver's rules and lists the ones a table would break.

## Guest list format
A CSV with one row per family:

```csv
family,size,elders,wheelchairs,sit_with,keep_apart
Sharma,6,2,1,Verma,Kapoor
Verma,4,1,0,Sharma,
Kapoor,5,0,0,,Sharma
```

`sit_with` and `keep_apart` hold family names separated by `;`. All names in this repo are invented.

## API and data contract
The front end, the API and the solver share these shapes. Table IDs are strings such as `"T1"`.

```
floor:  { tables: [{id, row, col, seats, wheelchair_spots}], doors: [{row, col}], heaters: [{row, col}] }
family: { name, size, elders, wheelchairs, sit_with: [name], keep_apart: [name], pinned_table? }
plan:   { id, status: "optimal" | "best_found", published, seats: {name: table_id}, unseated: [name],
          compromises: [{name, reason}], moved: [{name, from, to}] }
```

A family bigger than any table is split into parts named `Name (1/2)`, `Name (2/2)`, and the plan uses those names.

| Call | Does |
|---|---|
| `POST /events` | Creates an event and returns `{event_id}`: 32 hex characters (128 random bits), the only access control |
| `GET /events/{id}` | Returns the saved families, floor and published run, so a page refresh can restore the plan |
| `PUT /events/{id}` | Saves the families and floor |
| `POST /events/{id}/solve` | Starts a solve and returns `{run}`. Optional `move_weight` (0 to 10000, default 100) sets the cost of moving a guest; `use_cache: false` skips the cache |
| `GET /events/{id}/runs/{run}` | Returns `{status, plan?, error?, cached?}`, where status is `running`, `done` or `failed` |
| `POST /events/{id}/publish` | Request `{run}`: makes that plan the baseline that re-plans start from |

Errors are `{error, details?}`; on a 400, `details` lists every bad row or table. A fourth solve while three are running gets a 429.

## Run the tests locally
Needs Python 3.10 or later. The API tests use [moto](https://github.com/getmoto/moto) to fake DynamoDB and Step Functions, so no AWS account is needed.

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install ortools pytest boto3 "moto[dynamodb,stepfunctions]"
python -m pytest backend -q
```

Before your first commit, turn on the secret scanner. It runs [gitleaks](https://github.com/gitleaks/gitleaks) on every commit and blocks anything that looks like a key:

```bash
pip install pre-commit
pre-commit install
```

Sample guest lists from 10 to 120 families are in [`test-data/`](test-data/); [`tools/gen_test_csvs.py`](tools/gen_test_csvs.py) generates more.

To run the whole demo story against a deployed API (sample wedding, solve, publish, late family, re-plan), using only the Python standard library:

```bash
python tools/demo.py <ApiUrl>
```

## Repository layout
| Path | Contents |
|---|---|
| `backend/seating/` | CP-SAT solver: warmth rating, family splitting, cost matrix, re-plan starting plan, solve, and tests |
| `backend/api/` | API Lambda (routes, input checks, solve cache) |
| `backend/solver_lambda/` | Solver Lambda: handler and Dockerfile for the container image |
| `backend/api_tests/` | API and solver Lambda tests against moto |
| `infra/` | AWS SAM template for the whole backend |
| `frontend/` | Vite + React + TypeScript web app (plain CSS, no UI library) |
| `test-data/` | Synthetic guest lists, including edge cases |
| `tools/` | Demo script (`demo.py`), cache warm-up (`warm_cache.py`), live smoke test, test-data and sample-hall generators |
| `docs/` | Build plan, design decisions, experiments, risks, submission notes, [writeup](docs/writeup.md), solver flowchart |

## Team
Shivang Suman, Akshat Rai, Shashwat Saurav and Harsh Gautam, for AWS Winter Hacks 2026.
