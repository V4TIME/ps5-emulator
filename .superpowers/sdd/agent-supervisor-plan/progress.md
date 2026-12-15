# SDD ledger — plan: reviews/agent-supervisor-plan.md

Spec: reviews/agent-supervisor-design.md. Owner chose existing work/cropped-transitions-20261213. Base fbd4385c2a49d0de4f48923bdf6f977c078700f2. One implementation writer. Offline.

- [x] Branch, plan, spec, catalog, brief and preflight checked
- [ ] 1 Board, reducer and migration; independent committed-diff review
- [ ] 2 Observation, trust and installed capability evidence; review
- [ ] 3 Permission-gated assignment (requires 2 evidence); review
- [ ] 4 Recovery and lock; review
- [ ] 5 Review and bounded fixes; review
- [ ] 6 Offline integration and handoff; review
- [ ] Whole-branch review and verification

|Task(s)|Producer → consumer, preflight finding|
|---|---|
|1|Board → reducer fixtures align; ledger ignored locally (A).|
|2|Host adapter → observation fixtures; caller and durability unknown (B).|
|3|Permission evidence → assignment fixtures; live negative controls conditional (B).|
|4|Admission/lock → crash tests; live restart conditional (B).|
|5|Package helper → review gates align; escalation conditional (C).|
|6|Migration → synthetic digest scenario; no delivery.|
|1/2|Board → trust, both declarative.|
|1/3|Task scopes → child permissions; verifier shared (D).|
|1/4|Reducer counters → continuation caps agree.|
|1/5|Task paths → package filters; retain exact identities.|
|1/6|History → integration, use pinned app commit not later tooling HEAD.|
|2/3|Capability evidence → prerequisite (B); reuse verifier (D).|
|2/4|Storage → lock; get/set insufficient (B).|
|2/5|Metadata → evidence hashes, no bodies.|
|2/6|Trust check → smoke, no activation.|
|3/4|Reservation → crash recovery, deterministic IDs.|
|3/5|Role identity → independent review; no shell.|
|3/6|Restricted assignments → fake host only.|
|4/5|Outcomes → scoped rounds; retain lock until acceptance.|
|4/6|Reconciliation → integration; avoid replay.|
|5/6|Evidence review → synthetic handoff matches.|

Ruling: A. Keep named progress, reports and console briefs only as scoped SDD artifacts per plan; preserve them after review — git ignores these by default; the existing Console ledger is local, so fail closed if absent — fresh clones may require reconciliation.
Ruling: B. Unknown host evidence disables dependent work and mutating commands; no live probes requiring service interruption or prompting — design requires direct proof — dispatch may remain blocked.
Ruling: C. Keep escalation null without a proven higher tier — other routes do not prove higher capability — fourth round may block.
Ruling: D. Define fixed actions in 1, implement once in 2, consume in 3 — duplicate verifier logic would drift — may need adapter adjustments.
Ruling: E. Use the tracked seven-seat board and this checkout's locally present SDD progress ledger as migration evidence; that ledger is git-ignored/absent from Git history, and Task 1's report path is unspecified — do not invent evidence or assume a fresh clone contains it — migration elsewhere may require owner reconciliation.

Task 1: base fbd4385c2a49d0de4f48923bdf6f977c078700f2, brief task-1-brief.md, implementer ses_d869febd4ffeoVlWv6iC7qGkzf. Scoped review pending.
