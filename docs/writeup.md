# Shaadi Seating Solver: writeup

Draft for the AWS Winter Hacks submission form. Numbers come from the live build (docs/experiments.md EXP-6 to EXP-9).

## The problem
At an Indian wedding, a single person in the family is given the task of seating everyone, mostly without their willingness: 400 guests in a chilly hall with draughty doors, elders who need to sit near the heaters, wheelchair users, a few uncles who must never be around each other, or risk a clash that tears the world apart. The seating chart takes days and immense human effort. And then six more guests confirm the night before, when no table has room, and fixing it by hand means moving half the hall and re-explaining every change.
Would you want to get your hands dirty with this?

## How we approach it
A web app that seats the whole wedding in seconds and, when plans change late, **moves as few people as possible**. The workflow is something like this:

- Load a guest list (CSV, one row per family) or a sample wedding, and see the hall as a floor plan with tables coloured warm, OK or draughty, depending on where the doors and heaters are placed.
- Draw your own hall: drag tables, doors and heaters into place (so that it resembles your actual wedding hall), set seats and wheelchair spots per table, or start from a ready-made layout. Tables recolour as you drag and drop.
- One click seats everyone. Hard rules always hold: table seats and wheelchair spots, feuding families never at the same table, pinned families stay put. Elders are kept out of the draught; "sit together" wishes are honoured where possible.
- Every compromise is listed (an elder at a draughty table, a wish not met), and anyone who cannot be seated appears with the reasoning, such as "not enough wheelchair-accessible seats left". The app says "best plan found" unless the solver proves it's the best possible one.
-  Click any table to ask 'Why is this family here?' or 'Why not table 3?' - handy when an aunt inevitably asks.
- After publishing a plan, record a late RSVP, a cancellation or a head-count change and re-plan. Only a few families move, and the screen shows exactly who, from where to where, and why.
- A page refresh brings back the last plan, and a plan for a guest list and hall solved before comes straight from a cache, labelled "Cached".

On the live site, the sample wedding (405 guests, 120 families, 42 tables) is seated in 12 to 18 s, and in about
4 s from the cache. When a family of 6 confirms late, no table has 6 free seats, yet the re-plan moves only 4 to
11 guests, and all 14 live re-plans were proven optimal, reflecting it back on the screen within about 10 s.

**How it decides.** Seating is a classic NP-hard constraint satisfaction problem, so we skipped LLMs and trained models to solve it. Instead, we used Google's OR-Tools (Operations Research Tools) CP-SAT (Constraint Programming - Satisfaction) constraint solver. Every answer has to be strictly correct and easy to explain. It seats families rather than individual guests (about 120 units instead of 400), and tries to keep a penalty score as low as possible:
- **Unseated guests** hurt the score the most.
- **Elders in the draught** come next.
- **Moving someone from the published plan** adds a penalty too.

When a late change comes in, a quick bit of plain code builds a starting layout first. It keeps everyone where they are and frees up just enough space. That way, even if the solver hits its time limit early, you still get a small, sensible update.

## Where AWS comes in
| The Service | Its Usage |
|---|---|
| **Amplify Hosting** | Serves the React app on a public URL |
| **API Gateway (HTTP API)** | The public API, with no login, throttled per route so strangers cannot run up costs |
| **Lambda** |  Small `api` function for input checks, saving, and checking status, plus the solver as a **container image**, because OR-Tools is too large for a zip |
| **Step Functions** | Runs each solve asynchronously: a solve can take longer than API Gateway's ~30 s limit, so the app starts a run and polls. Retries and a catch-all step mark failed runs, so the app never hangs |
| **DynamoDB** | Stores each event's guest list, floor plan, and every plan version (including the published baseline). Also caches finished plans by a hash of the solve input so repeat solves skip the solver, cutting wait times |
| **AWS SAM** | The whole backend is one template in the repo (`infra/template.yaml`)  |

Everything runs in `ap-southeast-2` (Sydney), on a new account with a 10-function Lambda concurrency limit, so
the API caps concurrent solves at 3.

## AI tools used
- **Claude Code** (Anthropic): build plan, backend and AWS deploys, solver fixes, docs
- **Devin** (Cognition): first solver core, frontend scaffold, refresh restore
- **Claude Design** (Anthropic) and **Antigravity** (Google): UI design and implementation, hall editor, solve cache
- **Gemini** (Google): initial SAM skeleton and stub Lambda, AWS CloudFormation/CLI troubleshooting, the end-to-end demo script, and sample CSV edits

The solver itself uses no AI at run time; it is a constraint solver.
