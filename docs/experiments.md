# Experiments & Validation

Measured results only. Never claim improvements without recorded numbers.
Canonical log — MASTER_CONTEXT.md indexes here.

## EXP-1: CP-SAT feasibility test (10 Dec)

- **Setup:** synthetic data, throwaway code (git-excluded `practice/`, since deleted),
  2 cores. Exact family/table counts and random seed: **not recorded — experiment is
  not reproducible as-run.** Treat numbers as directional only.
- **Hypothesis:** CP-SAT can produce fast, minimal-disruption re-plans.

| Case | First plan | Re-plan for late family of 6 | Existing guests moved | Moved if re-run from scratch |
|---|---|---|---|---|
| Simple (5 runs) | <1s, optimal | <1s | 5–7 | 255–388 |
| Scarce warm tables + 60 together-pairs (3 runs) | hit 20s limit | 2–7s | 5–11 | 358–377 |

- **Findings:** in every tight run no table could take the late family without moving
  someone (honest "before" for demo). "From scratch" is a weak comparison (nothing
  tells that solve to keep anyone in place). Min elders-in-draught can rise after a
  late change (1→2 in one run) — compromises must be shown. 24–29 of 60 random
  together-pairs stayed split — show unmet wishes.
- **Rule:** quote ONLY numbers from the finished build in README/writeup/video.

## EXP-2: AWS practice deploy (14 Dec, ap-southeast-2)

- Step Functions → container Lambda (OR-Tools). Both runs OPTIMAL.
- Cold ~9s, warm ~0.2s end-to-end. Limits measured: Lambda memory max 3008 MB (2 vCPUs),
  account concurrency 10. **As of 14 Dec** — re-verify if AWS changes them.
- Stack deleted after; SAM managed bucket stack (`aws-sam-cli-managed-default`) kept.
- **Lesson:** keep Docker Desktop running for `sam build`; warm up solver before demo.

## EXP-3: Full-scale solver validation (first plan done 17 Dec; late change still to do)

- **Setup:** `python tools/solve_sample.py` with `test-data/large-120f.csv` (120 families,
  405 guests, 67 elders, 17 wheelchair users) and `sample-data/floor.json` (42 tables of
  10 = 420 seats; 16 warm, 9 OK, 17 draughty; 24 wheelchair spots). `random_seed` 42,
  10 s cap, 4 cores (cloud dev container, **not Lambda**: Lambda has 2 vCPUs).
- **Result (2 runs):** `best_found` at the 10 s cap both times. All 405 guests seated,
  0 elders at draughty tables (59 to 60 warm, 7 to 8 OK), 3 to 4 "sit together" wishes
  unmet out of 12. Runs differ despite the fixed seed: multi-worker CP-SAT is
  non-deterministic (R-11).
- **Still to record:** moved-count on a scripted late change, and the same run on Lambda.
- **Determinism:** fix `random_seed` in the solver for the demo scenario and rehearse
  it once. Multi-worker CP-SAT is non-deterministic, so "only N moved" can drift
  between takes (see risks.md R-11). Consider `num_workers=1` for the demo take if it
  stays fast enough.

## EXP-4: Solver container, run locally (17 Dec)

- **Setup:** the image `sam build` makes for task 6, in Docker with Lambda's limits (2 CPUs,
  3008 MB), behind the real `backend/api/app.py` with moto for DynamoDB. Same sample
  wedding as EXP-3. `python tools/smoke_api.py` passed all 22 checks. One run, **not on AWS**.
- **First plan:** `best_found` at the 10 s cap (10.8 s in the container); all 120 families seated.
- **Re-plan for a late family of 6 (no elders or wishes):** `optimal` in 4.0 s; 3 families
  (7 guests) moved, everyone seated.
- **Still to record:** the same on Lambda, with the cold start.

## EXP-5: Real solver on Lambda (17 Dec, live stack)

- **Setup:** task 6 deployed, 3008 MB Lambda (2 vCPUs, so 2 search threads), same sample
  wedding. `python tools/smoke_api.py` passed all 22 checks.
- **First plan:** `best_found` at the 10 s cap, everyone seated, no elder in the draught.
  The first call after the deploy took about 30 s (cold start: init passed Lambda's 10 s
  limit and restarted).
- **Re-plan for a late family of 6, same published plan, 6 runs:** 2 runs `optimal` in about
  6 s moving 3 guests (1 family); **4 runs hit the cap and moved 40 guests (13 families)**
  and put an elder at a draughty table.
- **Likely cause: too few search threads** (confirmed by EXP-6). Same case in the local container on 2 CPUs at under half
  of Lambda's speed, 6 seeds each: 2 threads gave one bad result of 6 (31 guests moved),
  8 threads gave the 3-guest optimum 6 of 6 times in 3 to 4 s.
- EXP-4 missed this: Docker still reports all the laptop's cores, so it ran 16 threads.

## EXP-6: Re-plans on Lambda with 8 search threads (17 Dec, live stack)

- **Change:** fixed 8 search threads instead of one per CPU (`032f2df`). Everything else as EXP-5.
- **Same event and published plan as EXP-5, 6 runs:** 6 of 6 `optimal`, 3 guests (1 family)
  moved, no elder in the draught, 2.4 to 3.8 s of Lambda time when warm.
- **Two fresh events** (`tools/smoke_api.py` twice, all checks passed): both re-plans `optimal`
  in 5 to 6 s, 6 guests moved each (5 and 3 families).
- **First plans:** still `best_found` at the 10 s cap, all 120 families seated.
- **Local check before deploying** (2 slow CPUs, 5 other late changes, 3 seeds each): 8 threads
  `optimal` 15 of 15; 2 threads 13 of 15, with one run moving 51 guests instead of 14.
- **Cold start:** the first solve after a deploy takes about 20 s longer (23 s for a re-plan
  that takes about 5 s warm).
