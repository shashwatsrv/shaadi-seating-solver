# Shaadi Seating Solver: writeup

Draft for the AWS Winter Hacks submission form. Numbers come from the live build (docs/experiments.md EXP-6 to EXP-9).

## The problem
At an Indian wedding, one person in the family ends up seating everyone: 400 guests in a December hall with
draughty doors, elders who need to sit near the heaters, wheelchair users, and two uncles who must never share a
table. The chart takes days. Then six more guests confirm the night before, no table has room, and fixing it by
hand means moving half the hall and re-explaining every change.

## What we built
A web app that seats the whole wedding in seconds and, when plans change late, **moves as few people as possible**.

- Load a guest list (CSV, one row per family) or a sample wedding, and see the hall as a floor plan with tables
  coloured warm, OK or draughty from where the doors and heaters are.
- Draw your own hall: drag tables, doors and heaters into place, set seats and wheelchair spots per table, or
  start from a ready-made layout. Tables recolour as you drag.
- One click seats everyone. Hard rules always hold: table seats and wheelchair spots, feuding families never at
  the same table, pinned families stay put. Elders are kept out of the draught; "sit together" wishes are honoured
  where possible.
- Every compromise is listed (an elder at a draughty table, a wish not met), and anyone who cannot be seated
  appears with the reason, such as "not enough wheelchair-accessible seats left". The app says "best plan found" unless the solver
  proved the plan optimal.
- Click any table for "Why is this family here?" or "Why not table 3?".
- After publishing a plan, record a late RSVP, a cancellation or a head-count change and re-plan. Only a few
  families move, and the screen shows exactly who, from where to where, and why.
- A page refresh brings back the last plan, and a plan for a guest list and hall solved before comes straight
  from a cache, labelled "Cached".

On the live site, the sample wedding (405 guests, 120 families, 42 tables) is seated in 12 to 18 s, or in about
4 s from the cache. When a family of 6 confirms late, no table has 6 free seats, yet the re-plan moves only 4 to
11 guests, and all 14 live re-plans were proven optimal, back on screen within about 10 s.

**How it decides.** Seating is a hard-constraint problem, so we used Google's OR-Tools CP-SAT constraint solver,
not an LLM or a trained model: answers have to be correct and explainable. It seats families rather than
individual guests (about 120 units instead of 400), and minimises a penalty score: unseated guests cost the most,
then elders in the draught, then every guest moved from the published plan. A re-plan starts from a plan built in
plain code that keeps everyone in place and makes room for the change with the fewest moves, so even a search cut
short by the time limit returns a small change.

## Where AWS fits
| Service | What it does here |
|---|---|
| **Amplify Hosting** | Serves the React app at a public URL |
| **API Gateway (HTTP API)** | The public API, with no login, throttled per route so strangers cannot run up costs |
| **Lambda** | A small `api` function for input checks, saving and status, plus the solver as a **container image**, because OR-Tools is too large for a zip |
| **Step Functions** | Runs each solve asynchronously: a solve can take longer than API Gateway's ~30 s limit, so the app starts a run and polls. Retries and a catch-all step mark failed runs, so the app never waits forever |
| **DynamoDB** | Stores each event's guest list, floor plan and every plan version, including the published baseline that re-plans start from, plus a cache of finished plans keyed by a hash of the solve input, so a repeat solve skips the solver |
| **AWS SAM** | The whole backend is one template in the repo; nothing was created by hand |

Everything runs in `ap-southeast-2` (Sydney), on a new account with a 10-function Lambda concurrency limit, so
the API caps concurrent solves at 3.

## AI tools used
- **Claude Code** (Anthropic): the build plan, the API Lambda and its tests, the frontend API client and "Seat everyone" wiring,
  the SAM template changes, the solver container Lambda, AWS deploys and live checks, the sample wedding, the
  fixes for slow and cut-short re-plans on Lambda (8 search threads, the greedy starting plan), the demo script
  fix, the solve cache's container build fix, the README, this writeup and the experiments. The 20 s launch
  teaser was made in Claude Code with the open-source `/brag` skill.
- **Devin** (Cognition): the first solver core with its tests, the frontend scaffold and guests screen, the test
  guest-list generator, the first floor plan screen, and restoring the plan after a page refresh.
- **Claude Design** (Anthropic) and **Antigravity** (Google): the marigold UI design and its implementation
  (floor plan, late-change screen, explanations, phone layout). Antigravity also built the drag-and-drop hall
  editor and the DynamoDB solve cache.

> **To confirm before submitting, then delete this note:** whether an AI tool was used for `tools/demo.py`
> (Shivang's end-to-end demo script).

The solver itself uses no AI at run time: it is a constraint solver, and its explanations are plain code.
