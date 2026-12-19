# Requested agent tooling — 2026-12-13

This is development tooling only. It does not add runtime APK dependencies, certify the app, deploy a website, or start a continuous daemon.

| Request | Installation / source | Verification and limits |
|---|---|---|
| Superpowers | `.opencode/opencode.jsonc` uses OpenCode V2 `plugins` with `superpowers@git+https://github.com/obra/superpowers.git#v7.1.0` | Upstream tag resolved to `c14dfd8a72ba3d699c471ed18d28d8a6ddc66bba`; live skill discovery and native skill loading succeeded. Existing compaction model and29agent profiles preserved. No active-session restart or legacy-file deletion. |
| Google Mantis | `npx --yes skills add google/mantis --agent opencode --yes` |19skills installed in `.agents/skills/mantis-*`; source commit/hash pinned in `skills-lock.json`. This is **skills-only**, not `reference/install.sh`, ADK runtime, MCP server, provider configuration or knowledge database. No automated scan or security verdict claimed. |
| NVIDIA session memory | `npx --yes skills add NVIDIA/skills --skill nemo-rl-session-memory --agent opencode --yes` | Installed and loaded through native `skill`; pinned source `77df7e6e2c3d0183984e589eec71739a415a0f66`. Durable checkpoint is `session/20261213_010859/`; no secrets or private upload identifiers. |
| ECC | `npx --yes skills add affaan-m/ECC --skill configure-ecc dev-team security-review tdd-workflow verification-loop e2e-testing context-budget strategic-compact git-workflow --agent opencode --yes` |9coreworkflowsinstalled anddiscovered throughnativeSkill. Sourcecommit/hashes in `skills-lock.json`. Official2.2.3installer dry-runs includedbroadlegacyplatformconfigevenwithselectedskills, so thatplan wasnotapplied. NoECCautomaticformatters,permissionautoapproval,modelrouting,MCP,observersorhooks enabled. |

## Mantis safety boundary

The upstream repository warns to run generated reproducers only in restricted isolated environments and states its PR action has not been end-to-end verified. The installer's external risk summaries flagged several skills (including reproduction/continuous-pipeline modules); those scanner labels are not independently validated here. No unattended run, untrusted reproducer execution, cloud/container setup, broad credential access, or merge-gating Action was enabled.

`mantis-advise` was loaded to inspect its contract. Its advisor needs an installation-anchored `reference/scripts/advise.py` and `knowledge.db`; neither is provided by this skills-only installation. No database query or Mantis runtime pass is claimed. Existing bounded source reviews and local deterministic tests remain the evidence.

## Orchestration boundary

Actual29subagent dispatches, outcomes and explicit endpoint replacements are in `agent-wave-20261213.md`. A `/goal` in a child prompt defines a bounded deliverable; it does not install a persistent slash-command daemon. Completion events return to the supervisor, with separate implementation and independent review. Returned advice is checked for correctness before adoption.

## Compaction policy

The owner requests an80turncadence using **Nemotron3Ultra550BA55B#high**. `agents.compaction.model` was verified viaOpenCode'sloadedagentregistry. Nativeautomaticcompaction remainsenabled with20%contextbuffer and15krecenttokens, so highvolumeturns cancompactearlier. OpenCode'sdocumentedconfigthreshold istokenbased; nofictionalturncountfieldadded. AseparatescopedGPT6.1worker isimplementinganeventdrivenparent-stepcadencepluginwithassertchecks; do notclaimitactiveuntiltestsandregistrationareverified.

Firstcadenceimplementationunitchecks/syntaxpassedandproject-scoped`/api/plugin?location[directory]=...`reports`compaction-cadence`active. IndependentreviewfoundtwoP2restart/finishfilterissues; fixesaredelegated. Registrationdoesnotprovean80-stepnativecompactionran; acceptancewaitsfixreview. CompletednativecompactionhistoricallyidentifiedtheexactNemotron#highmodel.

## Project permissions

Theownerexplicitlyapprovedroutineappreads/editsandisunavailableforrepeatedAllowprompts. Project-localread/edit/discoveryareallowed;coderprofileshaveassignedappcodeeditaccessandindependentauditorprofilesretaineditdeny. Existingcredential/environmentandexternal-directoryguardsarekeptseparate. LoadedagentregistrycheckedSol3editallowvsSol1/Sol4/SubQreadonly. Thisdoesnotauthorizeunrelatedwork,destructivecommands,productiondeploymentorcredentialdisclosure.

Native `skill` invocations successfully loaded `configure-ecc`, `strategic-compact`, `e2e-testing` and the other requested toolkits in this conversation. A separate unscoped CLI `/api/skill` query did not return the same project registry, so that query is **not** counted as a successful project-registry verification; the actual native skill loads are the evidence.
