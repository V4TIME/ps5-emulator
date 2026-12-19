# Team skill and audit contract — 2026-12-13

## Scope, delivery, and accountable supervision
- This is the workflow coordinator's sole deliverable; it changes no profile, product, task ledger, or release evidence.
- Parent delivers this contract to active engineers and future assignments. No broadcast, child messaging, spawning, polling, agent API, watcher, or perpetual activity is asserted here.
- Preserve all terminal W01–W29 reports and failures; do not relaunch them solely to load skills. Apply the retrospective labels below here only; never backdate skill use or TDD.
- Parent receives completion events, reconciles the task ledger, and issues bounded next assignments; stale `Dispatched` text is not proof of current activity.
- **Always-assigned supervisor-auditor seat:** explicitly filled by qualified replacement **GPT-6.1 Sol 4 general child `ses_d9301023dffesJorynMHZs3PYM`**, distinct from Sol 1 coder review and Sol 2 supervisor. Parent reports three returned supervisor findings, current owner **Sol 2**. No new SubQ call is required; this is an accountable assignment, not an always-running process.
- That seat audits the parent's task allocation, endpoint/fallback honesty, evidence identity, unresolved gates, and completion claims at batch checkpoints and before acceptance. It must be distinct from the parent/evidence author, coder, and current coder reviewer (`sol1-code-auditor`).
- The seat must remain assigned for substantive batches; parent reconciles the three returned findings and obtains another bounded review only for substantive new work. Separate **Sol 4 native/release judge `ses_d9312085bffeAypTbIjawEFKBP`** remains an independent release gate, not a substitute for supervisor-findings closure. No ceremonial relaunch is required.

## Required skill packs (exact installed native IDs)
| Pack | Load when its work applies; no claim of use from a name in this file |
|---|---|
| E — implementation | `systematic-debugging`, `test-driven-development`, `receiving-code-review`, `verification-before-completion` |
| A — engineering audit | `receiving-code-review`, `requesting-code-review`, `verification-before-completion` |
| X — specialist reception/report | `receiving-code-review`, `verification-before-completion`; add `requesting-code-review` only when arranging an independent review |
| V — handoff | `verification-before-completion`; add A when challenging engineering claims |
| S — security boundary | `security-review` for native/WebView, navigation, permissions, sensitive input/data, signature/artifact trust, or related security findings |
| P — Playwright | `e2e-testing` when designing/reviewing/writing Playwright tests or investigating flaky E2E; E also applies to authorized test edits |
| B — new design | `brainstorming`, then `writing-plans` for genuinely new approved multi-step work; do not reopen the already-approved design |

## All 29 configured profiles: role, required pack, and bounded acceptance
IDs match `.opencode/agents/*.md`; requirements follow assigned work, not model reputation. A/P reviewers load `systematic-debugging` when investigating a failure rather than merely recording a hypothesis.
| # | Profile | Pack | Required evidence / authority limit |
|---|---|---|---|
| 01 | `sol3-implementation` | E; +P/S as applicable | Trace callers; witnessed defect RED → minimal fix → GREEN; Sol 1 independently reviews exact source/test identity. |
| 02 | `sol1-code-auditor` | A; +P/S | Reconcile every coder finding with lines and test evidence; no author-only pass; not the separate supervisor auditor. |
| 03 | `sol4-security-review` | A+S; +P if applicable | Independent native/release trust review; source/JVM evidence is not Android execution or legal clearance. |
| 04 | `subq-code-auditor` | A; +P/S | Supervisor-audit-capable reserve; current seat is explicitly filled by the Sol 4 general child above, with no new SubQ call required. |
| 05 | `step5-architect` | A; +B/P/S | State invariants, trade-offs, failure modes and falsifiable tests; strategy is not an executed fix. |
| 06 | `mimo-implementation` | E; +P/S | Authorized file-scoped changes only; same RED/GREEN and independent code review as Sol 3; name actual fallback. |
| 07 | `nemotron-ultra-reasoning-compaction` | V; A for technical audit | Preserve supplied facts, blockers and next actions; no hidden-context/live-status claims or automatic compaction claim. |
| 08 | `mistral-quality-review` | A; +P/S | Evidence-led independent quality/docs review; replacement authorship remains explicit. |
| 09 | `nemotron-super-vl-visual` | A | Approved-image audit with frame provenance below; visible facts only, no runtime or compositor inference. |
| 10 | `nemotron-super-vl-120b` | A | Correlate approved source and exact frames; automated geometry needed for precise pixel/touch assertions. |
| 11 | `inkling2-small-reviewer` | A; +P/S | Independently check async/callback claims and rejected specialist advice against supplied source/evidence. |
| 12 | `flint-regression` | A+P for E2E; E if editing | Setup/action/oracle and cancellation/retry controls; committed endpoint semantics cannot be rewritten by a test. |
| 13 | `iceman-adversarial-review` | A; +P/S | Concrete counterexamples/false-pass controls; copied safety fallback remains copy-only. |
| 14 | `big-pickle-devils-advocate` | A; +P/S | Challenge scope and evidence with testable consequences; no confidence/majority vote as verification. |
| 15 | `tidepool-strategy-critic` | A; +B | Prioritize approved user outcome and gates; unavailable endpoint requires a named replacement, not silent substitution. |
| 16 | `hy4-independent-review` | A; +P/S | Difficult-finding second opinion; supervisor-audit fallback only when separate from coder and coder reviewer. |
| 17 | `laguna-experimental` | A | Bounded low-risk hypotheses only; independently reconcile quality-rejected work, no critical ownership. |
| 18 | `minimax-automation` | A; +P; E if editing | Exact offline command/evidence identity and negative controls; a proposed workflow is not an executed suite. |
| 19 | `nemotron-lightning-fast-dev` | E; +P/S | Small authorized changes only; real behavior assertions, not assumptions about React handlers or click return values. |
| 20 | `nemotron-lightning-30b-test` | X; +P; E if editing | Reproducible test/triage ticket; investigate actual scheduling; no skipped assertions or timeout padding as fixes. |
| 21 | `inkling2-mini-visual-qa` | X; +P for E2E | Text/coordinate interaction QA only; never claim screenshot inspection by this text-only endpoint. |
| 22 | `nemotron-bolt-triage` | X | Classify task, urgency, owner and evidence needed; no architecture or acceptance authority. |
| 23 | `nemotron-nano-omni-media` | A | Exact clip/frame/audio provenance and measurements; no codec change, performance, device or rights sign-off from inference. |
| 24 | `riva-localization` | X | Supplied strings/placeholders/meaning only; tool transport and quality blocks retained; approved English unchanged. |
| 25 | `ising-calibration` | X | Supplied numerical/plot evidence with units, thresholds and uncertainty; no unrelated Android acceptance. |
| 26 | `nemotron-content-safety` | X | Supplied copy classification only; no code-security, playback, artifact or whole-app sign-off. |
| 27 | `nemotron-safety-validator` | X | Independently classify the same supplied copy and ambiguity; no fake app approval or unsupported tool retry. |
| 28 | `deepseek-transition-review` | A; +P/S if relevant | Supplied evidence only; preserve quota failure; Iceman fallback is Iceman's report, never DeepSeek completion. |
| 29 | `kimi-reliability-review` | A+P for test design | Supplied synthetic scenarios only; real-play/promise-settlement oracle is design, not app/device acceptance. |

## Minimum named skill-permission exceptions (recommendations, NOT profile edits)
- Observed format: add only `action: skill`, `resource: "<exact skill ID>"`, `effect: allow` rules after the existing wildcard deny, matching current profile style. Never grant `skill: *`, general tools, shell, network, child tasks, or edits through this change.
- Each row above defines the exact base allowlist: expand E/A/X/V to its named IDs. Add conditional S/P/B or `systematic-debugging` individually only when the assignment needs them; skill access does not authorize the actions described inside a skill.
- All 29 profiles have wildcard deny. Current Sol 3 already lists all four E exceptions; Sol 1 already lists all three A exceptions. Their base-list delta is zero; parent now reports four successful Sol 3 native process-skill loads and two Sol 1 native review-skill loads, not a blanket permission pass.
- Current Sol 4 already lists `security-review`, `receiving-code-review`, and `verification-before-completion`; its missing A exception is `requesting-code-review`. The other 26 profiles list no skill exceptions; use their pack-derived named rules only.
- Earlier Sol 3 skill-call denials remain historical blocks; parent reports four later native process-skill loads after the allowlist and an atomic phase patch. Keep those later invocation results separate from W01; neither YAML nor skill loading proves RED/GREEN or product acceptance. No child invocation was reproduced here.
- DeepSeek/Kimi remain supplied-evidence-only: skill exceptions must not open source access; parent must explicitly reconcile their no-tools instructions before native loads, otherwise report the block. Tool-incompatible safety/Riva endpoints are not repaired by permission changes; no transport bypass, rephrased retry, or ceremony relaunch.
- Scope wins over skill defaults: requesting review means asking the parent for a separate reviewer, not spawning children. No profile edits, extra documents, git, installs, network, servers or browser runs are authorized by this contract.

## Evidence required in every active/next assignment's final report
- [ ] Task ID, exact profile/model, owner, allowed files, status and next owner; separate **registered → dispatched/session → endpoint response → accepted result**. Loaded 29/29 profiles and returned session IDs prove neither endpoint health nor successful work.
- [ ] For each applicable skill: `LOADED` plus native tool invocation/result reference, or `SKILL-BLOCKED` plus exact ID, denial/transport evidence and required named exception. A parent-supplied excerpt is `CHECKLIST-ONLY`, not a native load; unobserved use is `UNVERIFIED`.
- [ ] Findings cite file/line or immutable evidence; distinguish measured facts, hypotheses, proposed fixes and rejected advice. Never invent root cause from an isolated passing retry.
- [ ] List checks **actually executed by this author**: exact command/tool, target identity, exit/result counts and evidence path. Separate supplied/historical checks, static review, planned checks, skipped checks and blockers; `not run` is valid, `passed` without execution is not.
- [ ] Coder records root-cause investigation, expected RED failure reason and GREEN evidence, plus broader regression status. Preserve user changes; never delete prior work merely to recreate TDD history. Missing historic RED is a gap; prospective negative controls do not become retroactive TDD.
- [ ] Reviewer is named, separate from coder/evidence author, and receives exact files/requirements/identity plus unresolved findings; reviewer reports independently reconciled evidence. Separately name the supervisor auditor and its bounded decision review.
- [ ] Media/visual audit records approved input path, clip/frame/screenshot hash or pinned identity, extraction/capture tool, timestamp/frame index, timebase, dimensions, source/APP_DIR/APK identity and sampling limits. Missing fields remain gaps, not guessed provenance.
- [ ] Distinguish decoded video sampling from composited UI screenshot, preview from exact packaged APK, synthetic data from real app, host Chromium/JVM from physical Android, and copy review from code/security acceptance.
- [ ] Completion gate: required skills loaded or explicit blocks adjudicated, checks reconciled, independent code review and supervisor audit returned, blockers owned, and no unresolved critical acceptance finding. A permission block is evidence of noncompliance, not a waiver or silent PASS.
- [ ] Delivery may be `REPORT RETURNED / ACCEPTANCE PENDING`; code/artifact acceptance needs relevant executed checks. Release additionally needs one immutable APK/hash across all gates, reconciled docs, explicit publication approval, and honest device/provenance/rights limitations.

## Retrospective labels here only; no terminal-wave relaunch
- Terminal W01–W29 reports remain `SKILL-USE UNVERIFIED` except where documented calls establish use for that exact report; historic Sol 3 denials remain `SKILL-BLOCKED (historical)`. Later documented active-job loads are separate evidence and must never be backdated onto terminal reports.
- `REPORT RETURNED / ADVISORY` is not `INDEPENDENTLY ACCEPTED`; preserve `QUALITY-REJECTED`, `ENDPOINT-FAILED`, `QUOTA-BLOCKED`, `TRANSPORT-BLOCKED` and named fallback outcomes recorded in the wave. Do not relabel a report as an executed check.
- W01's historical patch/check report retains its then-unverified execution/RED-GREEN/review gaps; later atomic-phase work and Sol 1's reported preservation of 31 source cases are separate updates, not proof of 31 executed passes. Existing source/JVM/preview passes are not new-APK/device acceptance.
- Registration/dispatch counts remain historical facts; health is per call. No endpoint retry, work restart or status rewrite is required just to satisfy this contract.

## Parent handoff and this coordinator's evidence
- **Parent delivery confirmed by parent:** scoped requirements reached active **Sol 3**, **Sol 1**, and **Sol 4** jobs. Supervisor-audit seat is the Sol 4 general child `ses_d9301023dffesJorynMHZs3PYM`; its three findings belong to Sol 2. Native/release judge `ses_d9312085bffeAypTbIjawEFKBP` remains separate. This coordinator sent no messages and assigned no children.
- **Later active-job evidence, as reported by parent:** Sol 3 loaded all four E process skills after the allowlist and atomic phase patch; Sol 1 loaded two native review skills and reported preservation of 31 source cases. Capture exact Sol 1 IDs/results rather than assume the third A skill or executed test passes. Sol 4 loads remain pending its actual current report; no loads are inferred from baseline general-profile permission.
- **Next report request belongs to parent:** obtain actual skill IDs/invocation outcomes and checks from the fresh Sol 4 compaction worker; baseline general permission is not load evidence. Use completion events, not polling or a new ceremony call. Apply requirements to still-active cross-checks or next substantive assignments only; leave terminal reports untouched.
- Native skill loads actually succeeded here: `using-superpowers`, `napkin`, `ponytail`, `brainstorming`, `receiving-code-review`, `requesting-code-review`, `verification-before-completion`, `opencode`, `systematic-debugging`, `test-driven-development`, `security-review`, `e2e-testing`. No native load failed here; these are not child-profile results.
- Scope prevented napkin access/curation, online OpenCode documentation, git-based review preparation and reviewer dispatch; these are intentionally unperformed skill steps, not native-load denials. No product/runtime/security pass is claimed.
- Validation is confined to this document's readback: 29 profile rows, role/permission coverage, actual-seat binding and required gates checked within the 150-line cap. Parent reports prior readback review and active-job delivery; child loads, checks and findings closure were not independently re-executed here.
