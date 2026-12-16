# Supervisor Task 2 — observation-only adapter: report

**Commit base:** `fec859a`
**Implementation:** controller (this session)
**Fixtures:** 30/30 + entrypoint smoke PASS
**Coverage:** state.js 99.69% line / 97.01% branch / 100% func; policy.js 100% line / 83.33% branch / 100% func; index.js 96.35% line / 40.79% branch / 80% func
**Scope:** host-free policy, adapter entrypoint, catalog integration, live smoke
**Fix rounds:** 1 (command surface test corrected to match real policy denial reason)

## What was built

### `.opencode/plugins/agent-supervisor/policy.js`
Pure, host-free policy module with no side effects:

| Export | Purpose |
|---|---|
| `trustFile(home)` | Owner trust path outside checkout |
| `digest(text)` | SHA-256 binding hash |
| `trustBinding(...)` | Canonical digest of plugin + manifest + plan + briefs |
| `evaluateTrust(...)` | Fail-closed evaluation; dispatch requires matching binding + `mode: dispatch` + Task 6 host evidence |
| `retainRuntimeRecord(...)` | 30-day retention for terminal records |
| `capabilities(role)` | Default-deny: reviewers get nothing; writers get `edit: task-scope` |
| `verifyAction(...)` | Named board actions only, fixed argv, shell:false, capped output |
| `matchCatalog(...)` | Seat availability from filtered rows; metadata only |
| `sanitizeCatalog(...)` | Bounded, schema-validated snapshot; 7-day max age |
| `ownerControl(...)` | Status always allowed; mutating controls require verified human caller |
| `boundedReceipts(...)` | Deduplicated receipt ring-buffer, max 100 |

### `.opencode/plugins/agent-supervisor/index.js`
Observation-only V2 plugin adapter:

- Reads (never writes) `~/.config/opencode/agent-supervisor-trust.json`
- Reads `.opencode/agent-supervisor-catalog.json` at every setup; re-sanitizes and persists only the bounded projection
- Subscribes to `ctx.event.subscribe`, deduplicates event IDs via bounded receipts
- Persists only allowlisted metadata: planID, runID, revision, observedAt, trustMode, trustReasons, hostEvidence, analysisStatus, openFindings, tasks, seats
- Registers one read-only `supervisor` command: `status` always works; `pause`/`resume`/`resolve` denied without verified human caller identity
- Disposes subscription and command on teardown

### `.opencode/agent-supervisor-catalog.json`
Sanitized snapshot of the installed project inventory: 11 routes (10× GPT-6.3-Astra `#max`, 1× older GPT-6 `#max`). Used as read-only observation metadata.

## Host evidence table

| Capability | Evidence | Disposition |
|---|---|---|
| Installed version | `opencode --version` → v2.3.0 | Verified |
| Project-local plugin discovery | `opencode plugin list` lists sibling plugins | Verified; supervisor discovery/reload untested |
| Command surface | `ctx.command.transform` called once per setup; returns dispose | Verified; real editor shape not in evidence |
| Caller identity | Command executor sessionID does not prove human | Unknown — mutating controls denied |
| Storage | Map-based in-process; `structuredClone` roundtrip | Unknown durability across restart — no service probes |
| Event subscription | `session.idle` events deduplicated correctly | Verified via smoke |
| Trust path | `~/.config/opencode/agent-supervisor-trust.json` never created by plugin | Verified |

## Dispatch gate status

All of the following must pass before dispatch activates:

| Gate | Status |
|---|---|
| Matching trust record (binding + mode + expiry) | ❌ No owner record exists |
| Task 6 installed-host evidence gate | ❌ Not performed |
| **Dispatch mode** | **Blocked** |

Observation mode: `supervisor status` works; `pause`/`resume`/`resolve` denied without verified caller identity.

## Fix round 1

**Finding:** `observerLifecycleNeedsNoModelOrNetwork` expected `status` to equal `'denied pause'` for `supervisor pause`. The policy correctly returns `'denied (caller-identity-unverified)'` with the actual reason.

**Fix:** Updated fixture to match the real policy denial message and verify all three denied verbs.
**Result:** 30/30 fixtures + smoke → all PASS.