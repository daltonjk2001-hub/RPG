# Solo Realms — Project Execution Standard

**Document ID:** SRE-ENG-STD-001  
**Version:** 1.0  
**Status:** Governing standard, effective on project-owner approval and adoption into `main`  
**Prepared:** 1 December 2026  
**Repository baseline reviewed:** `main` at `826fe5c82bd4f12da06b317d3777e3cdb1734a93`  
**Applies to:** All Solo Realms planning, audits, implementation, testing, documentation, security, release, and maintenance work

> **NON-NEGOTIABLE:** No task may be reported as complete, merged, released, or validated unless the applicable requirements in this standard have been satisfied and the evidence corresponds to the exact final source state being reported.

---

## 0. How this standard is used

This is the project's mandatory execution and quality standard. It governs *how* work is authorized, investigated, changed, tested, reviewed, validated, documented, and declared complete. It does not replace the product design, implementation roadmap, dependency-ordered backlog, rules contract, or mechanics-coverage ledger. Those documents continue to govern *what* the project is building and *in what order*.

### 0.1 Normative language

The words below have binding meanings throughout this document:

- **MUST / SHALL:** mandatory. A violation blocks the applicable completion gate.
- **MUST NOT / SHALL NOT:** prohibited. A violation requires stopping and correcting or explicitly deferring the affected work.
- **SHOULD:** expected. A deviation requires a written reason, impact assessment, and approval by the project owner.
- **MAY:** optional when useful and within the approved scope.

An exception does not convert a failed requirement into a passed requirement. An approved deferral remains visible as a risk or incomplete item.

### 0.2 Scope

This standard applies to every kind of project work, including a one-line bug fix, d20/rules audit, gameplay feature, architecture change, data migration, save-system change, AI/Director change, UI change, test-only change, documentation change, generated build, and release.

The depth of investigation and testing MUST scale with risk and impact. The obligation to establish scope, preserve evidence, and report honestly never disappears for a small task.

### 0.3 Project documents and decision authority

The following documents have distinct responsibilities:

| Authority | Governs | Does not replace |
|---|---|---|
| Latest explicit project-owner instruction and approved task plan | Current authorized scope, sequence, priorities, stop conditions, and accepted product decisions | Technical evidence or safety requirements |
| `SOLO_REALMS_IMPLEMENTATION_ROADMAP.md` | Release phases and dependency order | Task-level findings and acceptance details |
| `DND_IMPLEMENTATION_BACKLOG.md` | Operational work items, priorities, dependencies, and acceptance criteria | The phase order in the roadmap |
| `DND_RULES_COVERAGE.md` | D&D mechanic coverage status and evidence | Proof of production reachability unless it names that evidence |
| `V25_RULES_CONTRACT.md` and later approved rules contracts | Campaign profiles, typed rules semantics, and compatibility boundaries | Official source text and errata |
| `PROJECT_LAYOUT.md`, builder, source modules, and tests | Current implementation and source/build boundaries | The intended product behavior or rules authority |
| **This standard** | Mandatory execution, validation, change-control, and completion gates | The roadmap, backlog, or game-rule authority |

If two project documents conflict, work MUST stop at the conflict. The conflict must be recorded, the controlling document identified by its role above, and the project owner asked to resolve any ambiguity that changes scope, rules, compatibility, or acceptance. Never silently choose the convenient interpretation.

---

## 1. Project baseline and non-negotiable invariants

The reviewed repository describes Solo Realms as an offline-first, browser-based D&D campaign game with optional connected AI Dungeon Master and multiplayer modes. The current game is cumulative and modular; the retained V18 filenames are build-entry compatibility names, not proof that the game is still at V18.

Every change MUST preserve the approved product invariants unless the task explicitly changes one:

1. **Offline-first play:** local campaign play and local save access must not become dependent on a network provider.
2. **Single campaign authority:** connected AI output is a proposal, not a source of rules truth or permission to mutate campaign state.
3. **Deterministic mechanics:** rules outcomes must be resolvable by the game engine and testable with controlled dice/inputs; narration must follow the committed result.
4. **Explicit rules profiles:** strict 2024 SRD and Solo Realms Enhanced compatibility behavior must remain distinguishable; an Enhanced campaign must not be relabeled as a faithful 2014 rules profile.
5. **Host authority in multiplayer:** the host validates identity, permission, actor, target, action preconditions, and state changes; a client request is not proof of authorization.
6. **State integrity:** consequential actions must not partially spend resources, duplicate outcomes, lose revisions, or leave save data inconsistent.
7. **Compatibility honesty:** retained legacy code, saves, and UI routes must be classified as active, compatibility, superseded, dormant, or test-only based on evidence—not on function names or comments alone.
8. **Generated-artifact integrity:** canonical sources and build scripts own the release outputs. Generated outputs are not independent hand-maintained source trees.
9. **Evidence-based scope claims:** a menu item, catalog record, helper function, schema, or unit test alone does not prove an end-to-end feature is implemented.
10. **Player-facing clarity:** unsupported, failed, interrupted, or denied actions must not be narrated as successful state changes.

A change that threatens one of these invariants is high risk and requires explicit design review before implementation.

---

## 2. Mandatory task authorization and task contract

No implementation work begins until the requested task is translated into a clear task contract. The contract may be written in the conversation or in the issue/PR; it must be recoverable later.

### 2.1 Required task contract fields

Every non-trivial task MUST record:

| Field | Required content |
|---|---|
| Task ID and title | Stable identifier and concise objective |
| Authorization | Exact user request, approved plan item, issue, or decision authorizing the work |
| Baseline | Repository, branch, starting commit, relevant versions, and current status |
| Objective | Observable result to achieve |
| In scope | Files, owners, routes, behaviors, documentation, and tests permitted to change |
| Out of scope | Adjacent work that must not be started |
| Acceptance criteria | Observable conditions that must be true before completion |
| Dependencies | Upstream work, interfaces, data, profiles, platform assumptions, and external services |
| Risk | Severity, likelihood, affected users/data, and mitigation |
| Validation plan | Specific tests, workflows, scanners, devices, and human checks required |
| Stop condition | The exact point at which work must stop and be reported |

### 2.2 Scope control

- The approved task contract is the implementation boundary.
- Discovery MAY reveal adjacent problems. They MUST be added to a findings register; they do not automatically become authorized implementation work.
- The assistant MUST NOT start a later roadmap/backlog item merely because the current item exposes it.
- A task MUST stop where the user says to stop, even when the next step appears obvious.
- If a prerequisite is missing, the task is blocked. Do not fabricate the missing prerequisite or silently change the plan.
- If evidence proves the plan's order is unsafe or technically impossible, document the evidence and propose a dependency correction before proceeding beyond the affected boundary.

### 2.3 AI-assisted and tool-assisted execution protocol

When an AI assistant, automation, GitHub connector, local script, or other tool performs project work, the same requirements apply. Tool use does not lower the evidence standard.

- The operator MUST follow the user's explicitly approved sequence and stop condition. Investigation may reveal more work, but must not silently authorize it.
- The operator MUST verify the current repository state before edits and verify the resulting state after writes. A successful write response is not a substitute for re-reading the final file/commit.
- The operator MUST NOT claim a file was changed, a branch was updated, a pull request was opened, a workflow passed, or a release was published unless the relevant tool or repository evidence confirms that exact result.
- The operator MUST NOT invent test output, citations, source lines, commit IDs, workflow statuses, or tool capabilities. Unavailable evidence is reported as unavailable.
- The operator MUST distinguish local inspection, synthetic self-tests, focused tests, integration tests, full regression, CI, device testing, and human acceptance. One category cannot be presented as another.
- The operator MUST NOT report asynchronous/background completion or promise a later result when the work cannot actually be continued and delivered. Complete the authorized work in the current execution or report the exact blocker/partial state.
- The operator MUST preserve user-provided constraints, avoid re-asking for information already established in the current project record, and ask only for a genuinely blocking decision.
- Destructive or high-impact actions—including force-push, history rewrite, merge, release publication, deletion, credential rotation, branch-protection changes, or production-data changes—MUST require explicit authorization and a recorded reason.
- Long-running work MUST provide meaningful progress evidence, not filler: completed substeps, verified findings, current blockers, or material changes in risk/status.
- When a tool is unavailable or a permission is missing, the operator MUST stop that action, record the missing evidence/permission, and use an approved safe alternative. It MUST NOT simulate an action or pretend it occurred.

### 2.4 Required completion states

Use only these states:

- **NOT STARTED:** no task work has been performed.
- **IN PROGRESS:** work is authorized and underway; no completion claim is made.
- **BLOCKED:** a required dependency, access, decision, or environment is unavailable.
- **PARTIAL:** some work is done, but one or more applicable completion gates are unmet.
- **IMPLEMENTED / UNVERIFIED:** changes exist, but required validation has not passed or has not been run on the final state.
- **VERIFIED COMPLETE:** every applicable gate has passed against the final source state, and evidence is recorded.
- **ACCEPTED DEFERRAL:** the project owner explicitly accepts a documented risk for a limited scope; the underlying item remains incomplete and MUST NOT be represented as verified complete.

Never use “done,” “fixed,” “passed,” or “complete” as synonyms for code having merely been written.

---

## 3. Baseline, configuration, and source-of-truth control

Before changing a repository, the operator MUST establish the exact baseline.

### 3.1 Baseline preflight

Record and verify:

1. Repository identity and working branch.
2. Exact branch head commit SHA and base branch/commit.
3. Working-tree/PR state where visible, including uncommitted or concurrent changes.
4. Relevant source files, build scripts, tests, docs, generated outputs, and configuration.
5. Current CI/workflow state for the baseline where validation decisions depend on it.
6. The current implementation status and open findings in the roadmap/backlog/coverage ledger.
7. Whether a task or branch already exists and whether the requested correction was already attempted.

Historical chat context is a navigation aid, not a substitute for current repository inspection. A prior test result or commit SHA MUST NOT be assumed to describe the current branch head.

### 3.2 Canonical source and generated files

The current repository layout establishes these controls:

- `build-inputs/` contains retained build inputs.
- `source/` contains modular source and the assembled generated runtime.
- `tools/build_v18.py` is the reproducible build entry point.
- `Solo_Realms_V18_Main.html` is the standalone generated browser build.
- `pwa/` is the canonical installable PWA output.
- `docs/` is the generated GitHub Pages mirror of `pwa/`.
- `tests/run_v18.sh` is the full regression runner.

**MUST NOT:** hand-edit generated release HTML, the assembled runtime, or `docs/` as if they were canonical source. Make the change in the correct source module or build input, then run the builder. A generated output may be inspected and compared, but the builder owns its regeneration.

### 3.3 Branch and commit discipline

- Work MUST occur on an explicitly identified task branch unless the project owner directs otherwise.
- `main` MUST be treated as a protected baseline; ordinary work SHOULD enter through a pull request.
- A commit MUST contain a coherent, reviewable change with a clear message.
- A commit MUST NOT mix an unrelated behavior change merely to save a commit or test run.
- Force-pushes, history rewrites, branch deletion, release publication, or merge actions MUST NOT be performed without explicit authorization and a documented reason.
- When a workflow or generated-asset publisher adds commits after tests, the new head MUST be fetched and checked. The test result must be tied to the exact commit that it actually tested.

### 3.4 Repository enforcement

The target `main` branch policy SHALL require pull-request-based changes, successful required CI checks, resolved review conversations, and protection against accidental force-push/deletion. Where repository settings support them, enforce required reviews, required status checks, and up-to-date branches through GitHub rulesets or branch protection.

**Current-state honesty:** this document does not assert that those repository settings are already enabled. Until the settings are inspected and confirmed, the same controls MUST be enforced manually and the gap recorded as an infrastructure finding.

---

## 4. Game-rule and reference authority

Software-engineering references govern the development process. D&D references govern game-rule content. They are separate authorities and MUST NOT be conflated.

### 4.1 Adopted campaign profiles

The codebase's documented V25 rules contract identifies:

- `dnd-2024-srd-5.2.1` — strict supported 2024 SRD profile; house rules off by default.
- `solo-realms-v24-enhanced` — Solo Realms Enhanced compatibility profile for existing campaigns; it is not a faithful 2014 rules profile.

New strict campaigns MUST use the strict profile defaults. Existing saved profiles MUST be preserved and migrated deterministically. A profile switch changes future resolutions only; it MUST NOT rewrite old rolls or previously committed outcomes.

A feature not included in SRD 5.2.1 MUST NOT be silently described as part of the strict SRD profile. It must be identified as an adopted supplemental source, licensed/approved content, an explicit house rule, a Solo Realms original mechanic, unsupported content, or a legacy compatibility behavior.

### 4.2 Rules-source hierarchy

For a mechanic in a selected campaign profile, apply this hierarchy:

1. **The campaign's explicitly selected profile and adopted source set.** This defines which edition/material is in scope.
2. **The exact official rule text in the adopted Wizards of the Coast sourcebook/SRD, plus applicable official errata for that source and printing.** Specific spell, class-feature, monster, item, and hazard text must be checked before applying a general rule.
3. **Applicable official rulings and the Sage Advice Compendium**, identified separately from informal designer commentary.
4. **The D&D Master Reference Complete PDF** as an organized, paraphrased project reference aid and navigation map—not as a replacement for full sourcebooks, complete wording, errata, or missing content.
5. **Project rules contracts and coverage records**, which specify how the chosen source is represented and what is implemented.
6. **Current code and tests**, which describe actual behavior but do not make a behavior correct merely by existing.
7. **Explicit table rulings, house rules, and compatibility exceptions**, which must be named, scoped, persisted where appropriate, and tested as separate behavior.

When two sources appear to differ, do not blend them. Identify the adopted edition/source, inspect the controlling text and errata, document the interpretation, and seek project-owner direction if the supported profile or intended compatibility policy changes.

### 4.3 How to use the Master Reference PDF

The Library copy reviewed for this standard is `DnD_Master_Reference_Complete(1).pdf`, titled **Dungeons & Dragons Master Reference — Complete Combined Edition**. Its front matter describes nine parts spanning history/design, core mechanics, combat/action economy, character architecture, magic, multiverse/lore, monsters, DM practice/items/worldbuilding, and a glossary. Its editorial protocol explicitly says it is an original paraphrased aid, that SRD 5.2.1 is not the full commercial rulebooks, and that exact wording must be verified in the sourcebook and printing used by the campaign.

Therefore:

- Use the PDF to discover related mechanics, dependencies, terminology, edge cases, and research leads.
- Record the PDF part/page/section for the relevant lookup when useful.
- Verify operative wording against the adopted official source before changing mechanics.
- Do not assume a topic mentioned in the PDF is implemented, supported by the strict SRD profile, or exhaustively covered.
- Treat PDF statements that paraphrase rules as secondary until verified.
- If the PDF is revised, record its exact filename/version/date and review whether any linked implementation decisions need revalidation.

### 4.4 Rules evidence required for each mechanic

A rules implementation or audit MUST identify:

- ruleset/profile ID and version;
- official source name, edition, section, and errata status;
- mechanic type (ability check, attack, saving throw, death save, initiative, contest, concentration, repeat save, or other dedicated procedure);
- triggering conditions, actor/target, timing, range/reach, action/resource cost, modifiers, Advantage/Disadvantage, exceptions, and result semantics;
- whether the behavior is official, an adopted supplement, house rule, legacy compatibility, or Solo Realms original behavior;
- the source module and canonical resolver/owner;
- tests and production routes proving the result and downstream application.

A rule outcome MUST NOT be called “2024 rules compliant” merely because its arithmetic resembles a familiar D&D calculation. Profile, source, exception, timing, and application must also be correct.

---

## 5. Investigation and route-completeness gate

The investigation must identify the behavior owner and all relevant routes before implementation.

### 5.1 Required investigation

For each affected behavior, inspect:

1. User-facing UI controls, forms, gestures, and callbacks.
2. Public APIs, action payloads, and external/service entry points.
3. Dispatchers, adapters, compatibility wrappers, and final function rebinding order.
4. Solo and multiplayer host/client routing, where applicable.
5. Authorization, ownership, capability, resource, action-economy, range, and target preconditions.
6. The canonical rules/domain service and any legacy fallback.
7. Result consumers, state mutations, transactions, logs, events, and post-commit work.
8. Save/load, export/import, migration, reconnection, and replay behavior.
9. Existing test hooks and the production routes they do—or do not—exercise.
10. Generated build transformations and final runtime bindings.

### 5.2 Required route trace

For a consequential gameplay path, create an explicit trace:

`UI/API event → dispatch → permission/precondition validation → canonical resolver → result adapter → state/transaction application → persistence/event/broadcast → user-visible result`.

Every arrow must have source evidence or a clearly stated limitation. A helper test is not proof of production dispatch. A UI control is not proof of correct result application. A successful resolver call is not proof of transaction, save, or multiplayer correctness.

### 5.3 Owner classifications

Each candidate function, route, or source location must receive one evidence-backed disposition:

- **Active canonical:** reachable production route using the intended authoritative service.
- **Active compatibility:** reachable production route retained for old content/saves, with defined compatibility contract.
- **Active bypass / partial:** reachable production route that bypasses an intended owner or retains local adjudication/mutation.
- **Superseded:** retained body replaced by a later binding or dispatcher; show the final binding.
- **Dormant:** no production caller found after the defined search boundary; say which routes were searched.
- **Test-only:** invoked only by a test hook/fixture, not the production UI/host/initiative path.
- **Non-mechanic:** superficially similar behavior (for example narrative oracle randomness) that does not adjudicate gameplay.
- **Unresolved:** evidence is insufficient; do not force a classification.

Do not label a function superseded just because a newer function has a similar name. Do not label a helper dormant without an explicit caller search. Do not label an allowlisted scanner hit as correct or unreachable without a route trace.

### 5.4 Findings register

Every confirmed or plausible finding MUST record: ID, severity, source owner/location, observed behavior, expected authority, reproducible path, affected callers, downstream state, profile/edition, risk, evidence, proposed correction, tests, owner, disposition, and remaining limitation. Keep unrelated findings in the register rather than silently widening the active task.

---

## 6. Risk assessment and prioritization

Use likelihood, impact, exposure, reversibility, and detectability—not convenience—to prioritize work. Assess impact on players, campaign data, multiplayer authority, security, rules correctness, and future maintainability.

| Priority | Minimum definition | Required handling |
|---|---|---|
| **P0 / Critical** | Unauthorized state control, secret exposure, reproducible campaign/save corruption or loss, exploitable security boundary, or widespread release-blocking failure | Stop affected release/workflow immediately; preserve evidence; contain; root-cause analysis; fix and verify before release. No silent waiver. |
| **P1 / High** | Wrong consequential rules outcome, skipped/duplicated resource or action cost, solo/co-op divergence, broken migration, persistent state inconsistency, critical gameplay path bypass | Fix before dependent phase/release; production-route and regression coverage mandatory. |
| **P2 / Medium** | Material feature defect with bounded scope or recoverable user impact | Prioritize through backlog; test affected integration and regression surface. |
| **P3 / Low** | Cosmetic, wording, non-blocking usability or maintenance issue | Record and sequence by approved priorities; do not mix into unrelated repair without authorization. |

The severity labels above are project priorities, not claims of a formal external vulnerability scoring certification. Security findings should additionally carry a recognized severity/risk rationale when applicable.

---

## 7. Design and architecture gate

Before changing a shared owner, cross-cutting contract, save schema, rules resolver, host authorization path, transaction boundary, or build pipeline, document the proposed design and alternatives.

### 7.1 Mandatory design constraints

- One authoritative owner per consequential behavior. Compatibility adapters may translate shapes but must not create a competing rules truth.
- UI and AI/Director layers propose or dispatch actions; deterministic domain/rules services validate and resolve them.
- State changes must pass through the currently approved transaction/authorization boundaries for the relevant path.
- Calculations that can be tested as pure services should not require a browser or DOM.
- Randomness must be controllable/injectable in tests. A test must be able to reproduce the relevant die/result and profile.
- Typed result records must preserve mechanic identity, input provenance, selected result, target, success/failure, critical/exception flags, and the information required by downstream consumers.
- A compatibility wrapper may preserve a legacy interface; it must not silently restore an obsolete rule or direct mutation.
- Unsupported content must fail closed or return an explicit unsupported outcome; it must not invent a successful result.
- Async AI narration must not commit game state or overwrite a newer committed action.
- Cross-cutting changes require an Architecture Decision Record (ADR) or an equivalent written decision in the task/PR.

### 7.2 Scope restraint

The preferred correction is the smallest change that fixes the root cause while preserving required behavior. A broader redesign is permitted only when evidence shows that a local repair would be unsafe, duplicative, or leave the underlying defect in place. Record that evidence before broadening implementation.

### 7.3 Compatibility and migrations

Any schema/profile/save migration MUST define:

- old and new schema/version;
- valid input shape and validation policy;
- deterministic mapping/defaults;
- behavior for malformed, missing, duplicate, or unsupported fields;
- idempotency and repeated-import behavior;
- whether the source object is mutated;
- rollback/recovery behavior;
- old-save fixtures and round-trip tests;
- version/provenance records.

A migration that silently changes the rules profile, deletes unknown data, or makes an old save impossible to recover fails the gate.

---

## 8. Implementation and change-control gate

Implementation begins only after the task, baseline, investigation, acceptance criteria, and design boundary are clear.

### 8.1 Implementation rules

- Make one coherent, reviewable change at a time.
- Preserve existing supported behavior unless an approved requirement explicitly changes it.
- Do not add features during a cleanup/repair task unless explicitly authorized.
- Do not suppress a failing test, weaken assertions, enlarge an allowlist, or alter a classification solely to make CI green.
- Do not hide a direct comparator, random source, state write, or compatibility branch from scanners without a documented evidence-based classification.
- Do not use a test fixture to imply a production route has been tested.
- Avoid unrelated renames/refactors and broad formatting churn during a focused defect correction.
- Keep source, generated outputs, tests, schemas, manifests, provenance, and docs synchronized through their canonical build mechanisms.
- Secrets and provider credentials MUST remain server-side/deployment secrets; never embed them in browser code, generated HTML, PWA assets, committed fixtures, or logs.

### 8.2 Source review requirements

Every code change must be checked for:

- correct owner and final binding;
- input validation and type/range handling;
- failure paths and exception safety;
- duplicate/replay/concurrency behavior where relevant;
- authorization and ownership;
- transaction/rollback boundaries;
- action/resource/timing correctness;
- persistence, migration, and event implications;
- compatibility with existing routes and stored data;
- maintainability and complexity;
- logs/telemetry that may expose secrets or personal data.

### 8.3 Code review gate

A change is not review-ready until its author provides the purpose, affected interfaces, acceptance criteria, risk, tests, and known limitations. Review MUST assess design, functionality, security, complexity, tests, comments/documentation, compatibility, and overall code health. Reviewers must examine surrounding context—not only changed lines.

Where a separate qualified reviewer is available, high-risk changes SHOULD receive independent review. Where no independent reviewer exists, record **self-review** explicitly; never describe the assistant's own second pass as an independent human approval. Authentication, authorization, data migration, secrets, and state-integrity changes require a human review or remain not release-ready.

---

## 9. Test strategy and test-evidence requirements

Testing is risk-based and layered. Exhaustive testing is not generally possible; the test plan must focus on high-risk routes, known defect clusters, boundaries, state transitions, and changed interfaces. Passing tests reduce risk; they do not prove the absence of all defects.

### 9.1 Required test layers

| Layer | Purpose | Minimum evidence when applicable |
|---|---|---|
| Static/syntax/build | Detect malformed code, invalid schemas, broken imports, build drift | Syntax checks, schema checks, build output, scanner/lint reports |
| Unit/pure-function | Prove calculation and validation contracts in isolation | Deterministic inputs, boundary cases, invalid inputs, expected result fields |
| Contract | Prove request/result/schema/version compatibility | Valid/invalid payloads, profile mismatch, missing/extra fields, versioned fixtures |
| Integration | Prove neighboring services cooperate | Real owner chain and downstream state/result effects |
| Production-route | Prove a player/host/API entry reaches the correct owner and applies its result | Actual UI/host dispatch, resolver, state, persistence/log/broadcast assertions |
| Regression | Prove existing approved behavior remains intact | Relevant prior suites plus full required suite for code changes |
| Migration/compatibility | Preserve existing saves and legacy paths | Old/current fixtures, repeat migration, export/import round-trip, unsupported data behavior |
| Operational/human | Validate use under realistic conditions | Browser/device, offline, PWA, two-device multiplayer/reconnect, human play evidence where relevant |

### 9.2 Mandatory behavior matrix

For each affected behavior, the test plan must consider all applicable categories:

1. Nominal success and nominal failure.
2. Minimum/maximum and exact boundary values.
3. Missing, malformed, out-of-range, duplicate, stale, and unsupported inputs.
4. Advantage/Disadvantage, conditions, modifiers, exceptions, and competing sources.
5. Repeated calls, replay, interruption, rejection, and partial failure.
6. Correct target/actor/result consumer and downstream application.
7. Costs, actions, reactions, time, resources, and exactly-once behavior.
8. Save/load/export/import/reconnect and version migration.
9. Solo, host, guest, and multiplayer parity when the feature supports those modes.
10. User-visible explanation consistent with the committed result.

A test may be marked not applicable only with a short reason tied to the task's actual scope.

### 9.3 D20, rules, attack, save, and damage test obligations

For affected d20/game-rule code, include the relevant items below:

- ordinary natural 1 and natural 20 behavior for the correct mechanic;
- attack-only automatic miss/hit/critical treatment versus ordinary ability checks/saves;
- dedicated death-save procedure and its specialized outcomes;
- advantage/disadvantage selection and cancellation;
- condition-driven auto-failure, auto-success, modifiers, and exceptions;
- ability/skill/proficiency/expertise calculations and missing-ability policy;
- DC/AC source and profile provenance;
- typed resolver result and legacy adapter shape;
- actual caller count/dispatch path and exactly-once dice generation;
- damage dice, critical dice, mitigation, resistance/immunity/vulnerability, HP/condition application;
- action economy, resource spending, target eligibility, range/reach/cover/visibility;
- result persistence, logging, and multiplayer broadcast.

A typed helper test is insufficient if the task concerns a live control or host route. At least one test must traverse the relevant production entry point through result application.

### 9.4 Multiplayer and security tests

For any change affecting connected play, identity, commands, or server state, include as applicable:

- valid host action;
- guest action routed through the host;
- invalid actor/target;
- wrong owner or insufficient permission;
- stale or missing session capability;
- replay/duplicate action and idempotency;
- disconnect/reconnect and identity continuity;
- invalid or oversized payload;
- rejection without state/revision/resource change;
- state/event consistency after success and rollback.

An entity existing in campaign state is not proof that the connected user is authorized to control it.

### 9.5 Save and state-integrity tests

Any persistence/schema change must exercise current save, prior supported save, malformed save, missing optional fields, duplicate IDs, boundary/capacity conditions, export/import round-trip, and recovery behavior. Validation must not mutate caller input unless the contract explicitly requires it. Failure must not leave a partially committed campaign.

### 9.6 Test traceability

Every acceptance criterion and finding must link to the tests or analysis that verify it. Test results must include the exact command/workflow, result, commit SHA, date/time, and any skipped/blocked checks. Traceability must be sufficient to answer: which requirement was tested, by what case, on what build, and with what outcome?

---

## 10. Mandatory validation and final-commit rule

This section is deliberately strict. It is the principal protection against premature completion claims.

### 10.1 Required validation by change class

| Change class | Minimum validation |
|---|---|
| Documentation only | Changed-file review; links and internal references checked; formatting/Markdown checks where available; final diff/commit verified. Do not claim gameplay regression was performed if it was not. |
| Tests only | Test syntax plus the changed tests and relevant runner; prove the test fails for the defect it is intended to catch when practical; run the relevant suite. |
| Rules/gameplay/source/build code | Focused tests; complete `bash tests/run_v18.sh` or the repository's then-current full runner; all required CI workflows for build, regression, hardening, and release integrity; changed-path and final-generated-output checks. |
| Security/auth/session/data migration | All gameplay/code gates plus targeted negative/adversarial tests, migration/recovery coverage, security review, and human review before release. |
| Release/publishing configuration | Full applicable build/regression, generated output parity, release artifact integrity, permissions/secrets review, and deployment verification. |
| User-facing/device behavior | Automated gates plus required browser/device/PWA/offline/two-device/human acceptance. Automated CI must not be represented as device or human playtest evidence. |

### 10.2 Final-commit identity

A validation result counts only when it is tied to the exact commit SHA being reported as validated. The operator MUST:

1. Record the branch head SHA before/after the required checks.
2. Verify the workflow checked out and tested that SHA.
3. Verify every required job completed with a successful conclusion.
4. Verify no subsequent source, test, build-script, scanner, or configuration change occurred.
5. Fetch/read the final changed files and compare them with the intended diff.
6. If a later relevant commit exists, rerun the invalidated checks against the new head.

A documentation-only commit after a passing code run does not automatically invalidate gameplay tests, but it does require documentation verification. If the documentation change alters test instructions, source references, requirements, or acceptance criteria, the affected checks must be rerun.

### 10.3 Status interpretation

These states are NOT passes: queued, in progress, cancelled, skipped when required, timed out, stale, missing, unknown, empty status list, failed, or a successful run for an earlier commit. If a workflow cannot be queried, report **UNVERIFIED**.

A cancelled hardening run is not a hardening pass. A prior commit's passing run is not proof for a later commit. A local self-test is not a full regression suite. A scanner pass is not proof of semantic call-graph completeness.

### 10.4 Required project build boundary

For the current repository, `bash tests/run_v18.sh` is the documented full regression entry point. It rebuilds canonical outputs, checks syntax/provenance/inventory, runs the compatibility and later-version suites, and checks generated release integrity. The exact runner contents and required workflow names must be rechecked when the build system changes; do not assume the runner remains unchanged forever.

### 10.5 No bypass to green

Do not remove or weaken a failing test, silence an error, create a broad scanner allowlist, or skip a workflow merely to obtain green status. A justified temporary skip must be documented with owner, reason, risk, expiry, and replacement test. Its acceptance does not change the status to verified complete.


### 10.6 Verification is not validation

These terms MUST be reported separately:

- **Verification:** evidence that the built/modified product conforms to its specified requirements and design. Examples: static checks, unit/contract/integration/regression tests, schema validation, reproducible build, generated-artifact parity, and exact-commit CI.
- **Validation:** evidence that the integrated product meets the intended users' needs in the intended operating context. Examples: player/operator acceptance, browser and device checks, offline use, PWA installation/update, two-device multiplayer/reconnect, and realistic campaign play.

A passing regression suite is verification evidence; it is not, by itself, proof of usability, accessibility, campaign quality, or live-device correctness. A successful human playtest does not replace deterministic regression coverage. The completion report MUST name each evidence type separately and identify which are missing.

---

## 11. Security, privacy, and supply-chain gate

Security is part of the development lifecycle, not a final optional sweep.

### 11.1 Mandatory controls

- Validate every client/API/model-proposed command at the authoritative boundary.
- Enforce identity, ownership, permission, campaign revision, resource, target, and action preconditions server-side for connected commands.
- Keep provider secrets, signing secrets, and deployment credentials out of client assets, repository text, test fixtures, error messages, and logs.
- Treat imported saves, content packs, AI output, external responses, and user-provided payloads as untrusted input.
- Bound payload size, recursion/depth, collection length, and processing cost where a parser or import path is exposed.
- Use safe parsing and explicit allowlists for executable or markup-like content; untrusted imported content must not become code, event handlers, or script URLs.
- Protect campaign data and personal information; log identifiers and event outcomes only when needed, and avoid logging secrets or unnecessary private content.
- Review dependencies, licenses, provenance, and update risk before adding or upgrading a dependency.
- Record security findings and remediation evidence. Critical/high findings block release unless the project owner explicitly accepts a limited deferral; even then, release readiness remains explicitly at risk and MUST NOT be labelled fully verified.

### 11.2 Reference use

Use NIST SP 800-218 SSDF as the secure-development lifecycle reference and OWASP ASVS 5.0.0 stable as a structured source of web application security verification requirements. Apply the requirements that fit this application; do not claim formal NIST or OWASP compliance without a mapped assessment. NIST SP 800-218 Rev. 1 / version 1.2 was an initial public draft in the NIST publication register at review time; use final SP 800-218 v1.1 as the stable normative baseline until NIST publishes a final replacement.

### 11.3 Threat review triggers

A threat/risk review is mandatory for changes involving authentication, authorization, multiplayer sessions, AI/provider gateway, imported content, external network calls, save files, deployment workflows, secrets, code execution, or security-sensitive state mutation.

---

## 12. Documentation, provenance, and project records

Documentation is an engineering work product and must reflect the actual final implementation.

### 12.1 Required records for substantial work

- task contract and acceptance criteria;
- findings register and route/source inventory when relevant;
- design/ADR and compatibility decisions when relevant;
- source/rules/edition provenance for game mechanics and content;
- tests and exact validation results;
- change/commit/PR reference;
- unresolved findings, risks, waivers, and next authorized step;
- migration/version notes when stored data or public contracts change.

### 12.2 Documentation accuracy

- Update status only after evidence exists.
- Label historical snapshots as historical; do not leave obsolete statements in current-status sections.
- Distinguish planned, implemented, tested, verified, and human-validated behavior.
- Cite exact source, profile, version, and date for rules or security claims.
- Do not call a lexical scanner a semantic call graph, a helper test an end-to-end test, or a generated file a canonical source.
- Preserve negative findings and limitations; do not edit them away to make the project appear more complete.

### 12.3 Decision records

Record decisions that affect rules profile, public data schema, transaction boundaries, authorization, save compatibility, domain ownership, build integration, or supported content. A decision record must include context, options, decision, rationale, consequences, date, and the source/commit it applies to.

---

## 13. Release-readiness gate

A release or milestone may be called ready only when all applicable conditions below are met:

1. All P0 and P1 defects within the release scope are resolved and verified, or explicitly block the release.
2. Scope and supported-feature boundaries are published accurately.
3. All acceptance criteria are traceable to passing evidence.
4. The exact release candidate commit is identified and immutable for the test record.
5. Build and regression workflows pass for that commit.
6. Generated standalone, PWA, and Pages outputs are reproducible and consistent.
7. Save migration, recovery, export/import, and compatibility checks pass for supported versions.
8. Security, secrets, provenance, and licensing checks pass.
9. Required browser/device/offline/PWA/multiplayer/reconnect/human tests are complete and separately recorded.
10. Known limitations, accepted risks, and rollback/recovery steps are documented.
11. Required approvals and review conversations are complete.

A release checklist with one or more unchecked mandatory items is **NOT READY**. Do not merge or publish in anticipation that a running workflow will pass later.

---

## 14. Mandatory completion definition

A task can be declared **VERIFIED COMPLETE** only when every applicable item is true:

- [ ] The exact task and scope were authorized.
- [ ] The correct starting branch and commit were verified.
- [ ] Relevant current docs, code, callers, tests, and dependencies were inspected.
- [ ] The investigation and findings are recorded.
- [ ] All relevant production routes and final bindings were traced where code behavior is affected.
- [ ] The root cause was addressed at the authoritative owner.
- [ ] Compatibility, security, state, save, and downstream consequences were reviewed.
- [ ] The actual production route is covered by appropriate tests.
- [ ] Positive, negative, boundary, invalid, and replay cases are covered as applicable.
- [ ] Focused tests passed.
- [ ] Full relevant regression and build checks passed.
- [ ] Required CI workflows passed on the exact final commit SHA.
- [ ] Generated outputs and repository artifacts are verified where applicable.
- [ ] Documentation and status records match the final source.
- [ ] All known risks and remaining gaps are visible.
- [ ] No unapproved scope expansion or hidden test suppression occurred.
- [ ] The work stopped at the approved boundary.

If any required condition is not met, the disposition must be PARTIAL, BLOCKED, IMPLEMENTED / UNVERIFIED, or ACCEPTED DEFERRAL. There is no discretionary “close enough” complete status.

---

## 15. Required completion report

Every substantial task MUST conclude with a report containing:

1. **Task and authorization:** exact task completed and scope followed.
2. **Baseline:** repository, branch, start SHA, final SHA.
3. **Investigation:** owners/routes/dependencies inspected and findings confirmed.
4. **Implementation:** exact behavior and files changed; explicit statement of what was not changed.
5. **Tests:** commands, suites, counts, failures, and skipped checks.
6. **CI:** workflow/run/job links and final SHA each validated.
7. **Manual validation:** browser/device/offline/two-device/human evidence or explicit not performed.
8. **Documentation:** records updated and links.
9. **Remaining findings:** open, deferred, blocked, or unverified issues.
10. **Risk statement:** residual risk and impact.
11. **Disposition:** one of the defined completion states.
12. **Stop point:** next item not started unless separately authorized.

The report MUST say when evidence is unavailable. Never infer a successful run from a commit, a queued workflow, or an empty status response.

---

## 16. Exception and waiver protocol

A deviation from a SHOULD requires a written reason and risk assessment. A deviation from a MUST or MUST NOT requires an explicit project-owner decision before the affected action occurs, unless the deviation is necessary to contain an active P0 incident.

Every exception record must include:

- exception ID and date;
- exact requirement waived or deferred;
- affected task, branch, release, files, and users;
- evidence and rationale;
- likelihood/impact and residual risk;
- compensating controls and recovery plan;
- owner and expiration/review date;
- approval evidence.

A waiver cannot make a failed validation pass, cannot rewrite a test result, cannot authorize a false completion claim, and cannot convert a known unsafe release into a verified release. When a mandatory gate is waived for schedule or convenience, the task/release remains **PARTIAL**, **ACCEPTED DEFERRAL**, or **NOT READY**.

---

## 17. Project-specific engineering gates

These are mandatory applications of the general standard to Solo Realms' known architecture and domain risks.

### 17.1 Rules pipeline

- Every consequential attack, ability check, save, contest, initiative action, concentration, repeat save, death-save, or special procedure must have an explicit mechanic type and owner.
- Attack, check, save, death-save, and initiative semantics must not be collapsed into one generic rule.
- New d20-producing forms must be inventoried and classified. Scanner allowlists must explain the disposition and must not be used as a substitute for caller tracing.
- Direct random generation or AC/DC comparison outside an approved resolver must be treated as a candidate bypass until proven otherwise.
- Profile and DC/source provenance must be retained where the contract requires it.
- The result consumed downstream must be the same authoritative result produced by the resolver; do not independently recompute success/critical metadata in a later layer.

### 17.2 Transaction, identity, and multiplayer

- Typed command and transaction records must describe the real requested operation and be validated before state mutation.
- Rejection must leave campaign revision, action/resource counts, HP/conditions, and ledgers unchanged.
- Success must commit exactly once; retries must not duplicate resources, damage, events, or actions.
- Host identity/permission checks must precede shared-state mutation. Actor-existence checks alone do not authorize a requester.
- Async AI requests must be revision-bound; stale replies must not overwrite newer state or narration for a later action.
- Multiplayer tests must cover host, guest, stale session, reconnect, duplicate, unauthorized, and invalid-state paths when the relevant system is in scope.

### 17.3 Saves, migrations, and content provenance

- Current and supported legacy saves must validate and round-trip.
- Failed import/migration must not mutate the user's original input or partially replace a campaign.
- Unknown or unsupported fields must follow a documented preserve/reject/ignore policy; never silently delete meaningful state.
- Imported content must be size-bounded, schema-validated, uniquely identified, rights/licensing checked, and prevented from executing code.
- Source, license, checksum, and creator attribution must be preserved for imported/reference content where required.

### 17.4 AI/Director boundary

- The Director interprets intent and proposes a typed action; it does not invent rules outcomes or commit state directly.
- Deterministic local services validate feasibility, supported mechanics, target, action cost, and result.
- Narration must reflect only the committed event/result. An impossible action cannot become possible because a proposed roll is high.
- Model/provider errors, timeouts, malformed output, and stale responses must not corrupt a campaign or leave an action half-applied.
- Offline gameplay must remain available within its supported scope.

### 17.5 Build/release boundary

- Change canonical source/build inputs, not generated outputs by hand.
- Run the current canonical builder and full regression runner.
- Verify standalone/PWA/Pages parity and release integrity.
- Verify provenance hashes/manifests after a generated release change.
- Treat publish workflows as release operations requiring passing prerequisites; a cancelled or stale publisher is not success.

---

## 18. Working templates

### 18.1 Task contract

```text
Task ID / Title:
Authorization / approved plan item:
Baseline repository / branch / SHA:
Objective:
In scope:
Out of scope:
Acceptance criteria:
Dependencies:
Risk / severity:
Investigation required:
Required tests and workflows:
Manual/device validation:
Stop condition:
```

### 18.2 Route trace

| Stage | Owner, input, validation, and authority | Output, consumer, and evidence / gap |
|---|---|---|
| UI/API | Initiating event, UI/API owner, payload, and user-controlled inputs | Expected observable action and result contract |
| Dispatch | Final dispatcher, handler binding, wrapper order, and compatibility rebinding | Selected production owner and source evidence |
| Permission / preconditions | Actor/target, host identity, permission, revision, resource, action, range, and eligibility guards | Accepted/rejected decision; proof that rejection leaves state unchanged |
| Resolver | Canonical rules/domain resolver, profile, modifiers, randomness, and provenance | Typed result, exception flags, and outcome metadata |
| Result application | Actual mutation/transaction owner, costs, damage/effects, and state changes | Consumer, committed state, event/log evidence |
| Persistence / broadcast | Save, revision, event ID, replay guard, host broadcast, reconnect | Durable state and retry/reconnect behavior |
| User-visible result | Render, log, narration, error, and unsupported-state handling | Visible result tied to the committed action; remaining gap |

### 18.3 Finding record

```text
Finding ID:
Severity:
Source owner / route:
Observed behavior:
Expected authority / requirement:
Reproduction:
Affected callers / platforms / profiles:
Root cause:
Evidence:
Correction proposal:
Required regression cases:
Status / remaining risk:
```

### 18.4 Validation record

```text
Repository / branch:
Final commit SHA:
Command or workflow:
Workflow/run/job URL:
Test suite and result counts:
Scanner/build/artifact results:
Skipped/cancelled/failed checks:
Manual/device/human evidence:
Limitations:
Final disposition:
```

### 18.5 Completion report

```text
Task and authorization:
Baseline SHA:
Final SHA:
Investigation and route findings:
Files changed:
Behavior changed:
Behavior deliberately unchanged:
Focused tests:
Full regression/build/CI:
Manual/device validation:
Documentation updated:
Remaining findings and risk:
Disposition:
Next item not started:
```

---

## 19. Source register and rationale

The sources below were selected for institutional authority, transparent scope, stable publication, and direct relevance. “Highly rated” is treated as demonstrated credibility and adoption by a recognized standards body or mature engineering organization—not as an unverified star count or marketing claim. These sources inform this project standard; they do not automatically certify Solo Realms as compliant with them.

| Source | Version/status reviewed | How it informs this standard | Limits on use |
|---|---|---|---|
| D&D Master Reference — Complete Combined Edition (Library PDF) | 201 pages; compiled 30 Nov 2026; 2024 revised fifth-edition baseline | Domain map across Parts I–IX; source hierarchy, edition separation, edge-case research, and explicit editorial limits | Original paraphrased reference aid; verify exact operative wording in adopted official sources and errata |
| Wizards of the Coast / D&D Beyond, System Reference Document | SRD v5.2.1; published 2025; page reviewed 1 Dec 2026 | Strict supported 2024 rules profile and openly licensed rules reference | SRD is a subset, not the complete commercial rules library; do not infer unsupported feature parity |
| NASA, Systems Engineering Handbook | NASA/SP-2016-6105 Rev 2 | Requirements traceability, configuration control, verification versus validation, risk, records, and change impact | Systems-engineering handbook, not a software-specific certification or a mandatory NASA process for this project; principles are tailored |
| International Software Testing Qualifications Board (ISTQB), Certified Tester Foundation Level | Syllabus v4.0.1 | Context-dependent testing, test planning, risk-based testing, traceability, test completion, root-cause thinking, and the absence-of-defects fallacy | Testing knowledge framework; this project adopts relevant practices, not certification requirements |
| NIST, Secure Software Development Framework | SP 800-218 v1.1 final, 3 Feb 2022; Rev 1 / v1.2 initial public draft listed 17 Dec 2025 | Integrates security throughout development, release, maintenance, and response | v1.1 remains the final baseline identified by NIST in the reviewed publication register; v1.2 draft is monitored, not treated as final |
| OWASP, Application Security Verification Standard | ASVS 5.0.0 stable, released 30 May 2025; 2026-11-26 bleeding-edge snapshot explicitly marked unstable | Measurable web application security requirements for design, development, and verification | Apply risk-appropriate requirements; do not claim full ASVS conformance without a mapped assessment. Use stable release, not bleeding edge, for the baseline |
| Google Engineering Practices | Public code-review guidance reviewed 1 Dec 2026 | Review of design, functionality, edge cases, complexity, tests, documentation, and long-term code health | Guidance from one mature engineering organization; adapted as project policy, not represented as an industry standard |
| GitHub documentation | Current pull-request, ruleset, protected-branch, and required-check guidance reviewed 1 Dec 2026 | Practical enforcement of review, branch, CI, and merge gates | Repository configuration must be inspected; documentation of a capability does not prove it is enabled in this repo |

### 19.1 External reference links

- [Wizards of the Coast / D&D Beyond — SRD v5.2.1](https://www.dndbeyond.com/srd)
- [D&D Beyond — 2024 Rules Glossary](https://www.dndbeyond.com/sources/dnd/br-2024/rules-glossary)
- [D&D Beyond — Sage Advice Compendium](https://www.dndbeyond.com/sources/dnd/sae/sage-advice-compendium)
- [NASA Systems Engineering Handbook, NASA/SP-2016-6105 Rev 2 (PDF)](https://soma.larc.nasa.gov/stp/tdmo/pdf_files/NASA_Systems_Engineering_Handbook_SP-2016-6105_Rev_2.pdf)
- [ISTQB Certified Tester Foundation Level Syllabus v4.0.1 (PDF)](https://istqb.org/wp-content/uploads/2024/11/ISTQB_CTFL_Syllabus_v4.0.1.pdf)
- [NIST SP 800-218 v1.1 — Secure Software Development Framework](https://csrc.nist.gov/pubs/sp/800/218/final)
- [NIST SP 800-218 Rev 1 / v1.2 — Initial Public Draft status](https://csrc.nist.gov/pubs/sp/800/218/r1/ipd)
- [OWASP Application Security Verification Standard 5.0.0](https://asvs.owasp.org/)
- [Google Engineering Practices](https://google.github.io/eng-practices/)
- [Google Standard of Code Review](https://google.github.io/eng-practices/review/reviewer/standard.html)
- [GitHub — Managing and Standardizing Pull Requests](https://docs.github.com/en/pull-requests/reference/managing-and-standardizing-pull-requests)
- [GitHub — Rulesets and Required Status Checks](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets)

### 19.2 Review and maintenance of this standard

Review this standard at least once per major release cycle and whenever a controlling source changes materially (rules profile, build pipeline, security baseline, data model, multiplayer architecture, or validation workflows). A revision must include a version/date change, a change summary, and a new approval. A newer external draft must not replace a stable source until its final status and impact have been checked.

---

## 20. Effective enforcement rule

**This standard is binding after project-owner approval and adoption into the repository's governing branch.** Once effective:

- No task is complete without the applicable gates.
- No later phase starts until the current phase's explicit gate passes or the project owner documents an accepted deferral.
- No code change is represented as tested unless tests were run on the exact final relevant commit.
- No source or rules authority is invented, blended, or silently upgraded.
- No task scope is expanded without authorization.
- No uncertainty is concealed by a confident status label.

The standard exists to protect the project from hidden shortcuts, untracked compatibility paths, premature completion claims, and changes that appear correct in isolation but fail in the full application.