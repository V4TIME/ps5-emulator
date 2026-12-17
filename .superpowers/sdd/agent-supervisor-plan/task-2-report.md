# Supervisor Task 2 — observation-only adapter: report

**Commit base:** `fec859a`
**Implementation:** controller (this session)
**Implementation commit:** `58ab1dc`
**Fix-round fixtures:** 32/32 PASS (local fake-host fixtures; see capability table for host status)
**Mock-host smoke:** `node --test .superpowers/sdd/agent-supervisor-plan/check-observer-smoke.mjs` → 1/1 PASS (fake host only; not host evidence)
**Initial Task 2 coverage (at `58ab1dc`, before fix rounds):** state.js 99.69% line / 97.01% branch / 100% func; policy.js 100% line / 83.33% branch / 100% func; index.js 96.35% line / 40.79% branch / 80% func. Not recalculated after fix rounds.
**Scope:** host-free policy, adapter entrypoint, catalog integration, mock-host adapter fixtures
**Fix rounds:** 3 (1 command denial fixture correction; 2 review findings; 3 remaining whole-branch review findings — scoped re-review pending)

## What was built

### `.opencode/plugins/agent-supervisor/policy.js`
Pure, host-free policy module; the only process boundary is `verifyAction`, which requires `hostIsolation === 'enforced'` and uses `spawnSync(..., { shell: false, timeout: 120000, maxBuffer: 64 KiB })` after validating the board, action ID and allowlisted argv. It never writes files or opens a network connection.

| Export | Purpose |
|---|---|
| `trustFile(home)` | Owner trust path outside checkout |
| `digest(text)` | SHA-256 binding hash |
| `trustBinding(...)` | Canonical digest of plugin + manifest + plan + every declared brief (unreadable brief = `null` digest) |
| `evaluateTrust(...)` | Fail-closed evaluation; safe-integer clock required; dispatch requires complete matching binding + `mode: dispatch` + Task 6 host evidence |
| `retainRuntimeRecord(...)` | 30-day retention for terminal records |
| `capabilities(role, { writeScope })` | Default deny; writer gets only a frozen list of validated task `writeScope` paths; missing/invalid scope denies all edits; no role gets shell/network/credentials/nested agents |
| `sanitizeActionArgv(...)` / `verifyAction(...)` | Named board actions only, allowlisted fixed argv, real `shell:false` spawn boundary, timeout and captured-output cap; no injectable runner |
| `bindEvent(...)` / `sanitizeWatermarks(...)` / `advanceWatermarks(...)` | Event receipt gate: exact project/root/run/parent/session/task/role/model tuple, allowlisted route model, strictly increasing per-tuple generation, bounded watermarks |
| `matchCatalog(...)` | Seat availability from filtered rows; metadata only |
| `sanitizeCatalog(...)` | Bounded, schema-validated snapshot; 7-day max age; safe-integer clock |
| `ownerControl(...)` | Status always allowed; mutating controls require verified human caller |
| `boundedReceipts(...)` | Deduplicated receipt ring-buffer, max 100 |

### `.opencode/plugins/agent-supervisor/index.js`
Observation-only V2 plugin adapter:

- Reads (never writes or renews) `~/.config/opencode/agent-supervisor-trust.json`
- Binds every manifest-declared brief; any unreadable/missing brief produces a null digest and `binding-incomplete` (observe only)
- Reads `.opencode/agent-supervisor-catalog.json` at setup (64 KiB cap, root-confined realpath-safe read); re-sanitizes and persists only the bounded projection
- Subscribes to `ctx.event.subscribe`; records a receipt only for tuple-bound, current-run, allowlisted-route events with a fresh generation; foreign/unbound/stale/replayed events are dropped; receipts and watermarks are bounded and persisted as metadata
- Persists only allowlisted metadata: planID, runID, revision, observedAt, trustMode, trustReasons, hostEvidence, paused, blocked, analysisStatus, openFindings, tasks, seats (nested fields validated and bounded)
- Registers one read-only `supervisor` command behind guarded `ctx.command.transform`: `status` always works and is capped at 2048 chars; `pause`/`resume`/`resolve` denied without verified human caller identity; parser accepts optional `supervisor` prefix then evaluates the first verb (bare/unknown mutating verbs denied)
- Disposes subscription and command on teardown

### `.opencode/agent-supervisor-catalog.json` and fixture
Sanitized snapshot of the installed project inventory: 11 routes (10× GPT-6.3-Astra `#max`, 1× older GPT-6 `#max`). Used as read-only observation metadata. The source fixture `.superpowers/sdd/agent-supervisor-plan/astra-catalog-fixture.json` is force-tracked so a clean checkout can run the suite.

## Capability table (brief-required items)

Per the brief, direct mocks and fake-Map fixtures do not count as host evidence. Statuses below reflect the installed-host evidence collected in `task-2-host-evidence.md` and the local adapter fixtures.

| Capability | Status | Evidence / limitation |
|---|---|---|
| Installed version | **Verified** | `opencode v2.3.0` recorded in `task-2-host-evidence.md:9` |
| Project-local plugin discovery / reload / start order | **Unknown** | Sibling plugins listed only; supervisor discovery, reload and start order untested (`task-2-host-evidence.md:10`) |
| `ctx.command.transform` registration / disposal | **Unknown (host)** | Adapter calls the guarded transform and retains its disposer; only a hand-built mock editor fixture exercises it; real editor shape and disposal contract not in evidence |
| Caller identity (user vs child) | **Unknown** | No independent host caller identity in evidence; mutating commands are not registered and are denied by `ownerControl` |
| Event signatures / replay / watermark semantics | **Unknown (host)** | OpenAPI/event names only in `task-2-host-evidence.md:12`; no live replay/watermark probe. The adapter's tuple/generation gate is a local contract verified by fake-host fixtures only |
| `ctx.storage` durability across service restart | **Unknown** | Sibling plugins and fixtures use a Map; no restart probe. The reducer's `persist-state` effect is an **unimplemented intent**: the adapter does not consume it or persist reducer state, so no durability is claimed |
| `session.create/get/prompt` signatures | **Unknown / unsupported** | No host calls made; session proxy throws if touched in fixtures; only HTTP OpenAPI signatures recorded (`task-2-host-evidence.md:14`) |
| Stable prompt-ID retry / admission semantics | **Unsupported** | Not implemented; no admission evidence; dispatch remains disabled |
| Acknowledgement and lookup path | **Unknown** | Not implemented; HTTP prompt response is `Session.Inbox.User`, not completion |
| Session active / idle / terminal / queued-state schema | **Unknown** | Optional `Session.Info.outcome` only; no correlated authoritative terminal/queue proof |
| Atomic lock / CAS primitive | **Unsupported** | Not implemented; `ctx.storage.get/set` not proven atomic (`task-2-host-evidence.md:13`) |
| Effective permission / tool behavior | **Unknown (host)** | Policy default-denies child capabilities and binds writer edit paths to validated `writeScope`; host enforcement of those capabilities is unverified, so dispatch stays blocked |
| Owner trust read-only behavior | **Verified (local fixture)** | `pluginCannotWriteTrust` runs plugin setup under a temp HOME with a sentinel trust file and asserts bytes, size, mtime, inode and directory entries unchanged; absent path stays absent and no `.config` is created |
| Catalog / metadata observation | **Verified (local fixture only)** | 11 routes sanitized/matched as metadata; never authorizes prompts |

## Dispatch gate status

All of the following must pass before dispatch activates:

| Gate | Status |
|---|---|
| Matching trust record (complete binding + mode + expiry) | ❌ No owner record exists |
| Task 6 installed-host evidence gate | ❌ Not performed |
| **Dispatch mode** | **Blocked** |

Observation mode: `supervisor status` works; `pause`/`resume`/`resolve` denied without verified caller identity. No session creation, prompt submission, continuation, cross-controller lock or APK action exists in this slice.

## Fix round 1

**Finding:** `observerLifecycleNeedsNoModelOrNetwork` expected `status` to equal `'denied pause'` for `supervisor pause`. The policy correctly returns `'denied (caller-identity-unverified)'` with the actual reason.

**Fix:** Updated fixture to match the real policy denial message and verify all three denied verbs.
**Result:** 30/30 fixtures + smoke → all PASS.

## Fix round 2 — independent review findings

The independent review of `fec859a..58ab1dc` returned FAIL with a clean-checkout blocker and four core findings; a second reviewer independently confirmed the blocker and metadata, symlink, clock, and parser gaps, and also identified a bare-command parsing case.

| Finding | Fix |
|---|---|
| Clean checkout could lack the untracked plan file used for trust binding | Root-confined `safeRead` treats missing inputs as unavailable; incomplete SHA-256 binding fails closed. Status remains observation-only. Catalog fixture is now force-tracked. |
| Stored metadata only checked top-level keys | Nested fields now have fixed schemas, bounded identifier/value lengths, safe ID patterns, and bounded collection counts; raw report-shaped text is rejected before persistence/status. |
| Catalog, event IDs and dedup state were not bounded | Catalog reads capped at 64 KiB; row/field/variant counts validated; event IDs restricted to 128 ASCII ID characters; receipts and in-memory dedup set bounded. Invalid catalog timestamps persist as `null`. |
| Invalid `now` values could pass expiry/freshness checks | `evaluateTrust` and `sanitizeCatalog` fail closed on non-safe-integer clocks. |
| Lexical path checks followed symlinks outside the checkout | `safeRead` resolves real paths, checks the canonical target remains below the checkout, and rejects non-files and oversized inputs. |
| Bare `pause` was interpreted as `status` | Parser accepts optional `supervisor` prefix, then evaluates the first verb; bare mutating verbs are denied. |

## Fix round 3 — remaining whole-branch review findings

Whole-branch review (`fbd4385..58ab1dc`) by 7 working Astra routes returned FAIL across trust, permissions, observation, CLI/tests and report conformance, in addition to the uncommitted round-2 work above.

| Finding | Fix |
|---|---|
| Events accepted on any non-empty ID; no tuple binding, foreign/stale rejection or watermark | Added `bindEvent`: requires exact project/root/run/parent/session/task/role/model tuple, allowlisted board route model, and strictly increasing per-tuple generation; watermarks are bounded (max 64) and persisted. Adapter drops unbound, foreign, stale, replayed and disallowed events without receipts. |
| Status printed `paused=false blocked=none` regardless of stored state, and output was unbounded | `paused`/`blocked` added to the metadata allowlist, validated, persisted across setup, and surfaced as persisted values (or `unknown` when absent); status output capped at 2048 chars; fixture asserts persisted state. |
| Writer capability was only the label `task-scope`, not tied to `writeScope` | `capabilities('writer', { writeScope })` validates and dedupes task paths (relative, safe segments, no `.git`), returns a frozen explicit edit list, and denies all edits when scope is missing/invalid. |
| Verifier accepted an injected `run` callback and unvalidated board | `verifyAction` now validates board/action ID/argv against the fixed allowlist and runs the real `spawnSync` boundary with `shell:false`, 120 s timeout and 64 KiB captured-output cap; no runner injection. |
| Missing/unreadable briefs were omitted from binding; empty brief map could match empty trust map | Every manifest brief is included; unreadable brief becomes a null digest; `evaluateTrust` rejects empty brief maps and null digests as `binding-incomplete`. |
| `pluginCannotWriteTrust` was vacuous (never ran plugin setup) | Fixture now runs real plugin setup under isolated HOME with a sentinel trust file and empty HOME, asserting file bytes/size/mtime/inode and directory entries unchanged and absent path remains absent. |
| Reducer `persist-state` effect had no handler yet was implied durable | Documented as an unimplemented intent in the capability table; no durability is claimed and no adapter handler exists (dispatch stays disabled). |
| Task 2 report omitted round 2/capability rows and overstated host evidence; stale 30/30 count | Report rewritten with 32/32 count, full brief-required capability table, explicit mock-vs-host labels, and round 3 findings. |

**Verification:** `node scripts/check-agent-supervisor.mjs` → 32/32 PASS; `node --test .superpowers/sdd/agent-supervisor-plan/check-observer-smoke.mjs` → 1/1 PASS (mock host); `node --check` PASS for index, policy, state and fixture script; `git diff --check` PASS.

**RED evidence:** exporting `58ab1dc` with `git archive` and running the new fixture script's selected fixtures (`sessionEventsRequireExactTupleAndFreshGeneration boundedReceiptsAndCapabilities verifyActionRefusesWithoutHostIsolation observerLifecycleNeedsNoModelOrNetwork incompleteTrustBindingStaysObserved pluginCannotWriteTrust`) produced 1/6 PASS: `bindEvent` absent (`TypeError`), old `capabilities('writer').edit === 'task-scope'`, old verifier accepted injected runner / didn't reject malformed argv, old adapter lacked `safeRead` export and parser fix, and old trust binding accepted incomplete brief maps. (`pluginCannotWriteTrust` also passes against the old code because the old plugin was read-only; the fixture now actually exercises setup against a sentinel.) Scoped fix-round re-review is pending.
