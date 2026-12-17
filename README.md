# Shaadi Seating Solver

**Seat 400 wedding guests in seconds, and when plans change late, move as few people as possible.**

Built for **AWS Winter Hacks** (WeMakeDevs) on AWS Lambda, Step Functions, DynamoDB, API Gateway and Amplify.

> Status: in active development (17 to 20 Dec 2026). The solver core works and is tested; the AWS deployment and the web app are being built now. The live URL and demo video will be linked here.

## The problem
Someone in the family always ends up seating the whole wedding: 400 guests, a hall in December with draughty doors, elders who must sit near the heaters, wheelchair users, and two uncles who must never share a table. They finish the chart, and then six more guests confirm the day before. Redoing it by hand means moving half the hall.

## What it does
- **Seats everyone.** It loads guests from a CSV (or a sample wedding) and assigns each family to a table.
- **Respects the hard rules.** It never goes over a table's seats or wheelchair spots, never puts feuding families together, and keeps pinned families where they were pinned.
- **Keeps elders warm.** Tables are rated warm, OK or draughty from where the doors and heaters are, and elders are steered away from the draught.
- **Re-plans with minimal disruption.** After a late RSVP, a cancellation or a head-count change, it re-solves starting from the published plan and charges a penalty for every guest moved. Only a few families change tables, and they are highlighted.
- **Is honest about trade-offs.** Compromises (an elder at a draughty table, a "sit together" wish not met) are always listed. Anyone who cannot be seated appears in an "unseated" list with the reason, such as not enough seats or wheelchair spots. The UI says "best plan found" unless the solver proved the plan optimal.

## How it works on AWS
```
React app on Amplify Hosting
  -> API Gateway (throttled, no login)
       -> Lambda "api": save event data, start a solve, report status
            -> Step Functions "solve-plan"
                 validate -> solve (OR-Tools container Lambda) -> diff + explain -> save
            -> DynamoDB: events, tables, families, plan versions
```

| Service | Role |
|---|---|
| **Amplify Hosting** | Serves the React front end at a public URL |
| **API Gateway** | Public HTTP API, throttled so strangers cannot run up costs |
| **Lambda** | The `api` function, plus the solver packaged as a container image (OR-Tools is too large for a zip) |
| **Step Functions** | Runs each solve asynchronously, because a solve can outlast API Gateway's ~30 s request limit |
| **DynamoDB** | Stores events, guest lists, floor plans and every plan version |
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
  | Guest moved from the published plan | 100 per person |
  | "Sit together" pair split | 50 |

- **Warmth** is a grid-distance rule: a table is draughty with a door within 2 cells and no heater within 2, warm with a heater within 2 and no door within 2, and OK otherwise.
- Each solve is **capped at 10 seconds**. A re-plan passes the published plan in as a solution hint.
- **Explanations** ("Why is this family here?", "Why not table 3?") are plain code that lists the rules a table would break and the penalties it would add.

## Guest list format
A CSV with one row per family:

```csv
family,size,elders,wheelchairs,sit_with,keep_apart
Sharma,6,2,1,Verma,Kapoor
Verma,4,1,0,Sharma,
Kapoor,5,0,0,,Sharma
```

`sit_with` and `keep_apart` hold family names separated by `;`. All names in this repo are invented.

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

## Repository layout
| Path | Contents |
|---|---|
| `backend/seating/` | CP-SAT solver: warmth rating, family splitting, cost matrix, solve, and tests |
| `backend/api/` | API Lambda (routes, input checks) |
| `backend/solver_lambda/` | Solver Lambda: handler and Dockerfile for the container image |
| `backend/api_tests/` | API and solver Lambda tests against moto |
| `infra/` | AWS SAM template for the whole backend |
| `frontend/` | Vite + React + TypeScript web app |
| `test-data/` | Synthetic guest lists, including edge cases |
| `tools/` | Test-data generator |
| `docs/` | Build plan, design decisions, experiments, risks, submission notes, flowcharts |
| `AGENTS.md` | Spec, data contract and design decisions for contributors and coding agents |

## Team
Shivang Suman, Akshat Rai, Shashwat Saurav and Harsh Gautam, for AWS Winter Hacks 2026.
