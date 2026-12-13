# FreeLLMAPI todo list

Generated: 2026-12-12 02:26

## Request (verbatim)

> push to repo after work with old logs of apk latest version everytgingbneed for repo a compleete professional repo u can acess internet for this study how other repo looks maximise my like that everytging need for diwnlader old versions updated code bases also use your skils for this use DeepSeek V4.1 Flash Free Personal / Op Free

**Fallback:** <urlopen error [Errno 111] Connection refused>

FreeLLMAPI was unreachable, so here is the exact prompt to paste into it. Bring the answer back and compare it with the build.

```text
Turn this into a numbered todo list for building it.

1. Put the base fundamentals first: environment, dependencies, data model,
   core logic, then interfaces, then features, then polish.
2. Research the product from the customer's point of view. Find every distinct
   part of the build: setup, core behavior, user-facing flows, edge cases,
   errors, security/privacy, docs, tests, packaging and release.
3. For each item, say who it is for and what "done" looks like.
4. Mark dependencies and what can be built in parallel.
5. Call out risks, unknowns, and anything that needs research.
6. Do not write code. Output only the todo list, grouped by phase, with
   checkboxes.

Request (verbatim):
"""
push to repo after work with old logs of apk latest version everytgingbneed for repo a compleete professional repo u can acess internet for this study how other repo looks maximise my like that everytging need for diwnlader old versions updated code bases also use your skils for this use DeepSeek V4.1 Flash Free Personal / Op Free
"""
```

## Maintainer execution plan

FreeLLMAPI returned no plan because its local endpoint refused the connection.
The fallback prompt above preserves the exact request; it is not an executed
independent review. The requested DeepSeek V4.1 Flash Free repository review runs
separately. No local server was started to make the planner available.

### 1. Foundations — for maintainers and downloaders
- [x] R01 Confirm the owner's expanded permission for public-repository research and GitHub publication after a final audit; keep Pages deployment and dependency/media downloads separate.
- [x] R02 Audit branch/index/object integrity, preserve all pending changes locally, and confirm authenticated GitHub access without exposing credentials.
- [x] R03 Pin the current APK and immutable buggy baseline; reproduce and fix the missed cancelled-resume target before any publication.
- [ ] R04 Candidate 3's earlier checks completed, but the later cropped forward/reverse requirement needs a replacement APK and fresh packaged/startup/artifact/JVM/signature/lint checks. Latest user override: exactly two GPT-6.1 Sol/Xingchi agents, no inherited passes.

### 2. Release data — for people choosing a version (depends on phase 1)
- [x] R05 Inventory actual old committed APK bytes, package/version/code, SHA-256, signature, source commit and known limitations. Seven exact APKs verified; original versions/duplicate-1.0 commit suffixes preserved; no v1.3 or standalone v1.7 source commit invented.
- [ ] R06 Provide the newest preview plus clearly marked unsupported older downloads and source links; include checksums and update/downgrade instructions.
- [x] R07 Keep corrected-logo provenance and unexecuted Android tests visible; do not label a debug, device-unverified preview as a production/stable release.

### 3. Repository presentation — for users and contributors (can parallel phase 2)
- [x] R08 Study real Android repositories for navigation and release-documentation patterns, without copying artwork, license choices or claims.
- [x] R09 Make README download-first, with genuine local screenshots/logo, concise functionality/limitations, install help, build/test instructions and links to details. Old candidate clearly labeled pending the cropped-transition replacement.
- [x] R10 Add a source-linked changelog/release history, contribution/bug-report guidance, privacy/security information and honest third-party rights notices; avoid fake badges and speculative CI.
- [x] R11 Use the exact requested DeepSeek model for the repository-only review and reconcile its recommendations against the actual project. Completed before the later two-Sol-only model override; no new DeepSeek run for transitions.

### 4. Final audit and publication — for the owner (depends on phases 1–3)
- [ ] R12 Audit every changed/new file, Markdown/local links, release metadata/checksums, secrets and explicit staged diff. Preserve user work; keep local runbook/tooling out of app publication.
- [ ] R13 Obtain final app and repository verdicts **before push**, then commit coherent code/assets/tests/APK and repository documentation.
- [ ] R14 Push without force, publish marked preview/archive downloads and verify GitHub commit/release asset identities. Do not deploy the old website.
- [ ] R15 Reconcile this plan and report exact download links, publication commit, tested scopes and remaining blockers.

## Research and scope decisions

- [AntennaPod](https://github.com/AntennaPod/AntennaPod): clear identity, download entry points, screenshots, support and contribution guidance.
- [Fossify Gallery](https://github.com/FossifyOrg/Gallery): readable feature summary, real screenshots, changelog and release/community links.
- Apply those patterns to this much smaller fan project; do not copy their text, branding, GPL license decision, store badges, or mature-project claims.
- A separate website rebuild, new artwork, new dependencies, production signing and a real GTA engine remain out of scope.

## Reconciliation

| Planning input | Status | Disposition |
| --- | --- | --- |
| FreeLLMAPI generated checklist | unavailable | Connection refused; fallback and verbatim request retained, no response fabricated. |
| Fundamentals and downloader-first scope | covered in plan | R01–R15 provide the owner-approved execution/verification gates. |
| DeepSeek repository review | covered | Completed with the then-requested model; its documents were corrected for the actual final candidate-3 results. The later two-Sol-only override applies to the cropped-transition work, not historical claims. |
| Cropped forward/reverse clarification | reopened | New requirements in `TODO.audit.md` T01–T07 gate publication. No FreeLLMAPI request is sent for this round because the user now restricts model work to two GPT-6.1 Sol/Xingchi agents. |
| Production/stable branding, third-party relicensing, Pages rebuild | out of scope | Preview and ownership/test limits stay explicit; do not fabricate rights or device evidence. |
