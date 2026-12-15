# Supervisor Task 1 — declarative board and pure reducer

Status: **DONE** (implementation; independent scoped review pending)

Branch `work/cropped-transitions-20261213`, base `fbd4385c2a49d0de4f48923bdf6f977c078700f2`.
Node `v24.21.0`, Linux. The inherited first fixture and reducer were already
green; their original RED output was unavailable. I preserved both in
`a546986` and continued test-first from the next fixture.

## Files

- `.opencode/agent-supervisor.json` — four-task Console plan, pinned migration
  paths and commits, seven seats, dependencies, limits, named fixed argv.
- `.opencode/plugins/agent-supervisor/state.js` — validation and pure state,
  migration, result joins, persist intents and assignment proposals.
- `scripts/check-agent-supervisor.mjs` — local assert harness.
- `.superpowers/sdd/console-2.2-plan/task-3-brief.md` and
  `.superpowers/sdd/console-2.2-plan/task-4-brief.md` — helper-generated briefs
  with report and owner-handoff constraints.
- `.superpowers/sdd/agent-supervisor-plan/progress.md` — existing controller
  ledger included as supplied.
- `.superpowers/sdd/agent-supervisor-plan/task-1-report.md` — this report.

## Test evidence

Each RED invocation below exited 1; the identical command at its GREEN
checkpoint exited 0. Quoted failure values and harness summaries omit stacks.

1. Inherited `node scripts/check-agent-supervisor.mjs`:
   `PASS minimalBoardInitializesImmutableState`, `1/1 supervisor fixtures passed` (exit 0).
2. `node scripts/check-agent-supervisor.mjs validBoardInitializesSevenSeatsOnce`
   — `9daed86` RED `1 !== 7`, `0/1 supervisor fixtures passed`;
   `cc6a032` GREEN `1/1 supervisor fixtures passed`.
3. `node scripts/check-agent-supervisor.mjs manifestIsDeclarative`
   — `ce9dd05` RED `Missing expected exception.` for `enabled: true`,
   `0/1 supervisor fixtures passed`; `2f9bc31` GREEN `1/1 supervisor fixtures passed`.
4. `node scripts/check-agent-supervisor.mjs duplicateSeatBlocksMigration missingDispositionBlocksMigration absentOrInconsistentEvidencePauses conflictingSeatFindingsStayOpen invalidAnalysisDoesNotCount task2SeedsReviewPending`
   — `ebd5c3d` RED `0/6 supervisor fixtures passed`. Actual `undefined` vs
   expected `true` for pause in the first three and invalid analysis;
   `'complete'` vs `'unresolved'` on conflict and `'queued' !== 'review'`
   on Task 2. `e731f07` GREEN `6/6 supervisor fixtures passed`.
5. `node scripts/check-agent-supervisor.mjs dependencyCycleRejected dependencyAndOwnershipGateProposals boardPathSymlinkEscapeRejected`
   — `44fce48` RED `0/3 supervisor fixtures passed`: `Missing expected exception.`
   for cycle and symlink, writer `'task-2'` vs `'task-1'` on reversed order.
   `ffb4a2f` GREEN `3/3 supervisor fixtures passed`.
6. `node scripts/check-agent-supervisor.mjs seatIdentitySurvivesReload incompleteJoinNeverProposesWriter`
   — `c7ee5ba` RED `0/2 supervisor fixtures passed`: both returned a Task 1
   writer proposal instead of `[]`. `0bb4015` GREEN `2/2 supervisor fixtures passed`.

Whole `node scripts/check-agent-supervisor.mjs` after the final implementation
change (exit 0, both genuine historical sources present):

```text
PASS minimalBoardInitializesImmutableState
PASS validBoardInitializesSevenSeatsOnce
PASS manifestIsDeclarative
PASS duplicateSeatBlocksMigration
PASS missingDispositionBlocksMigration
PASS absentOrInconsistentEvidencePauses
PASS conflictingSeatFindingsStayOpen
PASS invalidAnalysisDoesNotCount
PASS task2SeedsReviewPending
PASS dependencyCycleRejected
PASS dependencyAndOwnershipGateProposals
PASS boardPathSymlinkEscapeRejected
PASS seatIdentitySurvivesReload
PASS incompleteJoinNeverProposesWriter
14/14 supervisor fixtures passed
```

`node --check .opencode/plugins/agent-supervisor/state.js`,
`node --check scripts/check-agent-supervisor.mjs`, `git diff --check`,
`git diff --cached --check` and `git diff --cached --check fbd4385`:
exit 0, no diagnostics. The project declares no general npm test script.

## Migration and limits

`sha256sum reviews/console-2.2-seven-astra-board.md .superpowers/sdd/console-2.2-plan/progress.md`
returned respectively (exit 0):

```text
14c4e2b191f1a979511b3ab85a8249ef6a6e3b3db4d9006c97f87b33865ca793
a24430692f2a49b9191c267a4bf8c4dd20056a6da717673ddf78350cba0aa5c0
```

`validateBoard(board, root)` checks the pinned canonical root and each
existing component, including parents of future outputs. The harness supplies
the two local UTF-8 texts as `migration: { board, ledger }` on `load`.
The pure reducer verifies the exact historical digests, reads seat/session
identities from the checked rows, and retains only operational metadata.
Report IDs identify the board snapshot and seat, not a hash of a `/tmp`
report body. The ignored Console progress ledger has no Git fallback. Missing,
oversized or altered evidence (including a later appended ruling) pauses a
fresh seed for owner reconciliation. A reload with restored JSON preserves
the later state and emits no new seed intent.

- Task 1 accepted `485d046` + `6d0490f`, using progress lines 22 and 41–43
  and the Seat 1 session. No invented report path.
- Seven analysis results collected by ID. Board integration order and local
  ledger identify Seat 1 as resolved; Seats 2–4 carry the FAIL recommendation,
  BLOCKED media gate and touch findings into Task 2; Seat 5 carries findings
  into Task 3; Seats 6–7 carry device and P0 artifact gates into Task 4.
  Deferral records the destination, not satisfaction of those checks.
  Conflicting recommendations remain open regardless of vote count.
- Historical Task 2: implementation done at `fbd4385`, report
  `.superpowers/sdd/console-2.2-plan/task-2-report.md`, scoped review required,
  no review credit from analysis, no active writer or proposal. **The controller
  reports the actual scoped review returned FAIL at that commit.** Reconciling
  it is separate; the seed is not live approval. The Console ledger is unedited.

## Brief generation and self-review

```sh
bash /home/kali/.cache/opencode/npm/git-superpowers-10e318a1177f/1797124014051/node_modules/superpowers/skills/subagent-driven-development/scripts/task-brief reviews/console-2.2-plan.md 3 .superpowers/sdd/console-2.2-plan/task-3-brief.md
bash /home/kali/.cache/opencode/npm/git-superpowers-10e318a1177f/1797124014051/node_modules/superpowers/skills/subagent-driven-development/scripts/task-brief reviews/console-2.2-plan.md 4 .superpowers/sdd/console-2.2-plan/task-4-brief.md
```

Both exited 0, writing 42 and 35 lines before the scoped contract additions.
Checked inherited offline and named-file constraints against the Console plan,
expanded the task path lists in the board, and specified exact report paths,
test evidence, limitations and self-review. Task 4 build/delivery is owner-only;
evidence review requires one owner-supplied digest and separate device status.
Final brief sizes were 4,895 and 3,969 bytes, each below 64 KiB.

Reviewed the seven paths, replay behavior, mutable restored inputs, dependency
gating, alias rejection, seat/model/scope identity and metadata projection.
Self-review found and fixed stale-seat and incomplete-join proposal cases with
the last RED/GREEN pair. The symlink fixture uses Linux `/proc/self/cwd` and
creates no files. File checks are validation-time only; the later adapter must
revalidate at access. Persistence is a deterministic intent, not physical
storage. Host trust, execution, durable locking, live admissions and review
reconciliation remain outside Task 1. No live prompts, service changes, app
checks, APK actions, trust-file access or external review were performed.

## Fix round 1/5 — DONE, scoped re-review pending

Fix base `ab361189ad0d12730c82e38095956d491a515ffa`. RED checkpoint `20377e1`.
Only the reducer, harness, Console Task 4 brief and this report changed.

1. `.opencode/plugins/agent-supervisor/state.js` requires an immutable
   `reserve-analysis` binding before accepting a live `analysis-result`.
   Run, seat, assignment, session and report IDs must all match. A reserved
   seat is no longer proposed. Retaining completed bindings prevents reuse;
   reservation and result have separate deterministic persistence intents.
   The verified historical snapshot remains a separate migration path.
2. `.superpowers/sdd/console-2.2-plan/task-4-brief.md` now assigns offline
   Gradle, staging, APK construction and supplying digest-pinned evidence
   solely to the owner (ruling I). Reviewed the header, child checklist,
   board paths and evidence contract together. The child checks evidence,
   uses approved actions, and requests fresh evidence after corrections.

### Covering fixtures and results

`node scripts/check-agent-supervisor.mjs analysisRequiresCurrentReservation unboundRestoredAnalysisCannotJoin`

RED, exit 1 (assertion differences summarized):

```text
FAIL analysisRequiresCurrentReservation AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
FAIL unboundRestoredAnalysisCannotJoin AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
0/2 supervisor fixtures passed
```

The first incorrectly persisted `sample:sample-1:seat-1` at revision 1
without an assignment. The second proposed a `task-1` writer instead of `[]`.
Self-review added a case for an assignment ID missing on both restored
records. `node scripts/check-agent-supervisor.mjs unboundRestoredAnalysisCannotJoin`
first returned the same erroneous writer, `0/1 supervisor fixtures passed`
(exit 1), then `PASS unboundRestoredAnalysisCannotJoin`, `1/1 supervisor fixtures passed`
(exit 0) after checking identity completeness. Final focused GREEN, exit 0:

```text
PASS analysisRequiresCurrentReservation
PASS unboundRestoredAnalysisCannotJoin
2/2 supervisor fixtures passed
```

The fixtures cover missing/wrong run, unassigned and wrong seat, wrong or
missing session/report, stale or missing assignment, reservation reuse,
replay, immutable reload and an exact current result. Updated
`validBoardInitializesSevenSeatsOnce`, `conflictingSeatFindingsStayOpen`,
`invalidAnalysisDoesNotCount` and `incompleteJoinNeverProposesWriter` to
reserve first; identity failures are ignored before disposition validation.

- `node scripts/check-agent-supervisor.mjs`: `16/16 supervisor fixtures passed`, exit 0.
- `node --test --experimental-test-coverage scripts/check-agent-supervisor.mjs`:
  `16/16 supervisor fixtures passed`, exit 0; `state.js` 99.69% lines,
  97.01% branches, 100% functions; overall 98.38%, 96.53%, 99.18% respectively.
- `node --check .opencode/plugins/agent-supervisor/state.js`,
  `node --check scripts/check-agent-supervisor.mjs` and `git diff --check`:
  exit 0, no diagnostics.

Self-review verified no dispatch effect, migration reset, duplicate admission
or change to controller progress. This is pure reservation metadata; host
authentication, liveness and durable execution remain separate work.
