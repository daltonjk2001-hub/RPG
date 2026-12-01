# Solo Realms — Master Audit Findings Register

**Authority:** This is the single master checklist for findings against the Solo Realms website and repository. All remediation planning, status changes, and closure evidence must be recorded here. Roadmaps, coverage dashboards, source-audit notes, PR descriptions, and test reports are supporting evidence; they do not create competing finding IDs or independently close findings.

**Audit baseline:** `main` at `826fe5c82bd4f12da06b317d3777e3cdb1734a93` (2026-11-30 UTC), published at https://daltonjk2001-hub.github.io/RPG/. The V18-named standalone/PWA outputs are generated compatibility entry points; the modular runtime contains later V19–V35 systems.

**Rules baseline:** 2024 revised D&D / SRD 5.2.1 campaign profile, with the separate Solo Realms Enhanced profile kept distinct. The uploaded *D&D Master Reference — Complete Combined Edition* is the project’s organized rules aid. Its paraphrases do not supersede official 2024 rules text, errata, or the exact text of an applicable feature, spell, item, or stat block. Each rules finding below identifies the controlling rules family; the final implementation must cite the exact official passage used.

**Process authority:** the uploaded *Project Execution Standard*. Investigate and trace the complete production route before changing code; test the final built runtime; do not weaken tests; do not broaden scope; and do not close a finding merely because a fix exists in an unmerged branch.

## Register rules

- IDs are permanent. Never recycle an ID; use a new ID for a genuinely new root cause.
- Severity: **Critical**, **High**, **Medium**, or **Low**. Priority: **P0** (blocking correctness/authority), **P1** (core release work), **P2** (important completeness/reliability), **P3** (polish/low risk).
- Status values: **Open—confirmed**, **Open—partial**, **Open—verification required**, **Proposed fix—unmerged**, **Verified closed**, or **Not a finding—excluded**.
- A finding closes only when the correction is merged to `main`, the production route is tested in the final generated runtime, all required regressions pass, and the evidence is linked here.
- A test helper, lexical scanner hit, dormant function, or proposed PR is not proof of a live defect. Reachability must be traced from the actual screen/host dispatch to result application and persistence.
- For non-rules findings, the D&D reference field says **N/A** and identifies the controlling Project Execution Standard or product design requirement instead.

## Current user-facing route map

The final UI is a single-page application with these principal views: **Adventure, Character, Party, Inventory, Spellbook, World, Journal, Crafting, Downtime, Bestiary, GM Tools, and Rules**. The navigation is composed in the V17 build input and extended by later source layers. Combat, spell actions, Director actions, and multiplayer commands are subroutes within those views. The PWA and standalone HTML are generated from canonical inputs; do not edit generated copies directly.

---

## Active findings

### SR-AUDIT-001 — Grapple initiation incorrectly requires an attack roll against AC

1. **Severity / priority:** Critical / P0.
2. **Exact source / function:** `source/SR29_GRAPPLE_GAMEPLAY.js` — `sr29SoloStartPlayerGrapple()` and `sr29MpStartGrapple()`; multiplayer dispatch is wrapped through `sr12HeroAction()`.
3. **Affected screen / route:** Adventure → Combat → Grapple, both solo and multiplayer; player action → grapple handler → target-save challenge.
4. **Actual vs expected:** Both handlers first roll an Unarmed Strike against AC and only then ask for the target’s Strength or Dexterity save. Under the selected 2024 rules, Grapple is the Grapple option of an Unarmed Strike: the target makes the chosen Strength or Dexterity save against the grapple DC. There is no separate attack roll against AC for this option.
5. **Controlling D&D reference:** Master Reference Part III (combat / Unarmed Strike / Grappling); official 2024 Basic Rules, Rules Glossary entries “Unarmed Strike” and “Grappling.”
6. **Root cause:** The solo and multiplayer adapters retained the older attack-vs-AC initiation model instead of implementing the 2024 Unarmed Strike option.
7. **Required correction:** Remove the preliminary attack roll from both routes. Preserve eligibility checks (reach, size, free hand, grapple capacity), compute the correct escape DC, and resolve the target’s Strength/Dexterity save through the shared save service. Keep solo and multiplayer behavior equivalent.
8. **Regression tests:** Solo and multiplayer; target chooses STR and DEX; save succeeds/fails; size/reach/free-hand failures; existing grapple capacity; action consumption; Legendary Resistance where applicable; multiplayer response authorization; save/load after each outcome.
9. **Verification evidence:** Current `main` source contains the AC comparison in both handlers. PR #56 proposes removal but is open/unmerged; PR #55’s earlier typed-attack proposal is not sufficient because a typed attack roll is still the wrong 2024 procedure.
10. **Final status:** **Open—confirmed** on the audit baseline.

### SR-AUDIT-003 — Legacy Spellbook saves bypass the typed saving-throw contract

1. **Severity / priority:** High / P0.
2. **Exact source / function:** `build-inputs/Solo_Realms_V17_Main.html` — `sr5Save()` and `sr7CastSpell()`; final build composition is controlled by `tools/build_v18.py`.
3. **Affected screen / route:** Spellbook → Cast → legacy V7/V5 spell execution → target save → damage/condition application.
4. **Actual vs expected:** `sr7CastSpell()` calls `sr5Save()`. That helper treats a natural 20 as automatic success and a natural 1 as automatic failure for an ordinary saving throw, and calculates monster saves from the ability modifier without consistently applying stat-block save proficiency or the shared creature-save options. The spell path also applies some damage through direct HP writes. Ordinary 2024 saving throws do not have the general natural-1/natural-20 attack-roll rule.
5. **Controlling D&D reference:** Master Reference Part II (D20 Tests / Saving Throws) and Part V (spellcasting); official 2024 Basic Rules, “Playing the Game” → “Saving Throws” and “Rolling 20 or 1,” plus the applicable monster stat block and spell text.
6. **Root cause:** The retained V7 spell engine continues to own save and effect application locally instead of using the shared typed save and damage services.
7. **Required correction:** Route every reachable legacy spell save through the authoritative creature-saving-throw resolver with correct proficiency, Advantage/Disadvantage, auto-fail, voluntary failure where applicable, and Legendary Resistance. Route damage through the canonical damage application service so resistance, immunity, vulnerability, temporary HP, and event hooks are applied consistently. If a legacy spell is unsupported, fail clearly rather than silently approximating it.
8. **Regression tests:** Natural 1/20 on ordinary saves; proficient/nonproficient monsters; Advantage/Disadvantage; auto-fail conditions; Legendary Resistance; half/full damage; resistance/immunity/vulnerability; concentration; slot consumption; solo and multiplayer spell routes.
9. **Verification evidence:** The source path is present in the current V17 build input. The builder’s typed-save replacements cover several other spell paths, but do not replace the `sr7CastSpell() → sr5Save()` call. A final-runtime route test for this exact Spellbook path was not established in this audit.
10. **Final status:** **Open—confirmed** on the audit baseline.

### SR-AUDIT-004 — The source inventory does not yet prove exhaustive d20 and route ownership

1. **Severity / priority:** High / P0.
2. **Exact source / function:** `tools/audit_d20_inventory.py` — `inventory()`, `check()`; `tools/audit_active_mutations.py` — `main()`, `find_write_owners()`; build input `build-inputs/Solo_Realms_V17_Main.html`.
3. **Affected screen / route:** Cross-cutting: every screen and every final UI/host dispatch that can produce a d20 result or mutate consequential state.
4. **Actual vs expected:** The d20 scanner recognizes selected syntactic patterns; the current main-branch version does not recognize all alternate producers such as raw `Math.random()`-based d20 expressions. The mutation scanner enumerates `source/*.js` and uses lexical function-scope classification; it does not itself provide a semantic call graph for the V17 HTML build input. A list of hits is not a complete UI-to-result route inventory.
5. **Controlling D&D reference:** Master Reference Part II (D20 Tests) and Part III (combat); Project Execution Standard’s source-inventory and end-to-end route-tracing requirements.
6. **Root cause:** The audit tooling is a useful lexical regression guard, but its scope and pattern coverage are narrower than the required proof of every reachable caller.
7. **Required correction:** Maintain a source-to-screen-to-dispatch-to-resolver-to-result-to-persistence matrix. Include build inputs, canonical source modules, generated final runtime, compatibility adapters, and host dispatch. Classify every candidate as reachable, superseded, dormant, or test-only, with evidence. Expand scanners only as a supporting guard, not as a substitute for route tracing.
8. **Regression tests:** Scanner fixtures for direct dice calls, raw random expressions, aliases, helper wrappers, and alternate AC/DC comparisons; final-runtime tests for every reachable owner; tests proving dormant/superseded routes cannot be reached.
9. **Verification evidence:** Current main scanner source is lexical and does not include all random-expression forms. The open V36 audit work proposes broader source coverage, but it is not merged and does not replace the remaining semantic route trace.
10. **Final status:** **Open—partial**.

### SR-AUDIT-005 — Legacy gameplay effects are observed transactionally but are not all authoritative pure domain handlers

1. **Severity / priority:** High / P0.
2. **Exact source / function:** `source/SR35_DOMAIN_ARCHITECTURE.js` — `sr35WrapMutation()`, `sr35InstallMutationBoundary()`, `sr35InstallRulesBoundary()`; compatibility owners remain in V17–V34 handlers.
3. **Affected screen / route:** Cross-cutting: Adventure combat, Spellbook, Character features, Inventory, Crafting, Downtime, Party, and GM Tools.
4. **Actual vs expected:** V33/V34 transactions and V35 mutation observation provide revision, replay, rollback, precondition, and event-ledger foundations. However, the V35 architecture document explicitly states that legacy V17–V34 effect handlers still execute under the transaction boundary and that not every effect handler has been extracted as a deterministic pure domain function. Transaction observation is not the same as one authoritative mechanics/effect implementation.
5. **Controlling D&D reference:** N/A as an architecture rule; Project Execution Standard’s one-owner, complete-route, atomic-effect, and no-duplicate-result requirements. D&D Master Reference Parts II–V govern the mechanics each extracted service must preserve.
6. **Root cause:** The migration has established a compatibility boundary but has not completed extraction of all legacy calculations and state effects.
7. **Required correction:** Finish the owner inventory; extract one authoritative planner/resolver/application path for attacks, saves, damage, conditions, resources, spells, and campaign mutations; retain legacy public functions only as thin adapters until reachability and parity tests justify removal.
8. **Regression tests:** Atomic rollback; stale command rejection; idempotent replay; exactly-once resource/damage/condition effects; resistance ordering; save/load; legacy adapter parity; no duplicate narration or persistence.
9. **Verification evidence:** `V35_DOMAIN_ARCHITECTURE.md` states that legacy effects remain under V33 transactions and that extraction is incremental. V35 architecture and regression foundations are present on main; this finding concerns the documented remaining gap.
10. **Final status:** **Open—partial**.

### SR-AUDIT-006 — Multiplayer has session-level authorization, but real-world reliability and identity boundaries remain unverified

1. **Severity / priority:** High / P1.
2. **Exact source / function:** `source/SR35_DOMAIN_ARCHITECTURE.js` — `sr35AuthorizationDecision()`, `sr35InstallMultiplayerAuthorization()`; transport integration in the V17 multiplayer runtime.
3. **Affected screen / route:** Party → host/join/reconnect, Party chat, multiplayer combat actions, shared campaign updates, host-only Director controls.
4. **Actual vs expected:** Current code binds an admitted player record to a transport connection and host-issued session/resume capability, and restricts selected host-only message types. This is not an account identity system. The repository documents two-device reconnect, host migration, and hostile-network tests as remaining release checks; none were performed in this audit.
5. **Controlling D&D reference:** N/A; Project Execution Standard security, actor-authority, reliability, and release-validation requirements.
6. **Root cause:** Session/actor authorization exists inside the host-authoritative PeerJS model, but the operational guarantees beyond that model have not been demonstrated.
7. **Required correction:** Preserve per-connection capability checks; define the supported reconnect/host-loss behavior; protect bearer resume tokens; verify stale/forged/replayed messages and actor ownership on real devices. Do not describe session capability as account authentication.
8. **Regression tests:** Forged session, replayed JOIN, duplicate actor, guest host-only command, disconnected actor, stale revision, reconnect, host loss, two simultaneous clients, and network interruption.
9. **Verification evidence:** Authorization functions are present in main. The V35 document explicitly identifies the absence of account identity and outstanding two-device/host-migration testing.
10. **Final status:** **Open—verification required**.

### SR-AUDIT-007 — Director adjudication remains a partial intent and mechanic-selection contract

1. **Severity / priority:** High / P1.
2. **Exact source / function:** `source/SR23_DUNGEON_MASTER.js` — `sr23FindIntent()`, `sr23PlanAction()`, `sr23ValidateModelPlan()`, `sr23ResolvePlayerAction()`.
3. **Affected screen / route:** Adventure → Director action composer → local or connected plan → check/no-roll resolution → narration.
4. **Actual vs expected:** The Director has useful quoted-text, negation, feasibility, multi-step, DC, and connected-plan guards. Its current plan contract still primarily returns an ability-check or no-roll result; the project backlog identifies attack, save, spell, contest, resource/time, clarification, and unsupported-action coverage as incomplete. Intent classification still relies substantially on pattern matching.
5. **Controlling D&D reference:** Master Reference Parts II, III, V, and VIII; official 2024 Basic Rules “Playing the Game” (D20 Tests, Actions, and the DM’s adjudication role).
6. **Root cause:** The Director’s plan/result contract has not yet been expanded and proven across all consequential mechanic types and natural-language cases.
7. **Required correction:** Use one typed action request and adjudication plan for no-roll, check, save, attack, contest, spell, resource/time, clarification, and unsupported action. Model output may propose; deterministic services validate and commit.
8. **Regression tests:** Ambiguous target, pronouns, negation, quoted instructions, mixed attack/social intent, impossible actions, no-roll routine actions, save vs check vs attack classification, connected-model failure, stale plan, and narration/state consistency.
9. **Verification evidence:** Current `sr23PlanAction()` returns `checkType: 'ability-check'` or `'none'`; the backlog labels the Director workstream Partial.
10. **Final status:** **Open—partial**.

### SR-AUDIT-008 — Campaign memory is bounded event recall, not yet canonical fact/belief memory

1. **Severity / priority:** High / P1.
2. **Exact source / function:** `source/SR23_DUNGEON_MASTER.js` — `sr23EnsureCampaign()`, `sr23RecordEvent()`, `sr23RetrieveMemories()`; related event stores in `source/SR18_SYSTEMS_LAYER.js` and `source/SR20_GAMEPLAY_ENGINE.js`.
3. **Affected screen / route:** Journal, Adventure continuity, NPC dialogue, connected narration, campaign save/load.
4. **Actual vs expected:** The Director stores a bounded event list and retrieves memories through lexical overlap and recency scoring. It does not yet provide the complete canonical model required by the end-state design for confirmed facts, rumors, hypotheses, observations, NPC beliefs, player knowledge, and source provenance.
5. **Controlling D&D reference:** Master Reference Part VIII (DMing, campaign continuity, lore); Project end-state design sections 7–9 (living world, memory, authority).
6. **Root cause:** Event snippets and retrieval ranking were implemented before a complete fact/belief/knowledge model and stable entity graph.
7. **Required correction:** Establish stable entity IDs and typed fact, belief, observation, rumor, and clue records with source, actor, time, confidence/status, and event links. Retrieval must cite the supporting campaign record.
8. **Regression tests:** Save/load continuity; contradictory rumors; NPC knowledge isolation; player-vs-NPC knowledge; event archive; duplicate event; stale memory; exact source citation for recalled facts.
9. **Verification evidence:** `sr23RetrieveMemories()` ranks a bounded event list; the end-state design requires provenance-aware canonical memory. Backlog W04 remains Partial.
10. **Final status:** **Open—partial**.

### SR-AUDIT-009 — Adventure still has parallel legacy action-entry paths instead of one coherent conversation-first route

1. **Severity / priority:** Medium / P1.
2. **Exact source / function:** `source/SR23_DUNGEON_MASTER.js` — `sr23DirectorPanel()`, `sr23ResolvePlayerAction()`; `build-inputs/Solo_Realms_V17_Main.html` — `adventurePage()`, `sr8ResolveIntent()`, `sr8ResolveCombatIntent()`, legacy custom-action form.
3. **Affected screen / route:** Adventure → Director composer and supplementary legacy action form; combat subview and supporting mechanical panels.
4. **Actual vs expected:** Director-first natural-language input exists, but the supplementary V8 action route remains reachable alongside newer Director handling. Supporting screens are useful, but two consequential action-entry paths can classify and resolve similar intent differently.
5. **Controlling D&D reference:** N/A as a UI rule; Project end-state design sections 3–5 and Project Execution Standard’s single production route requirement.
6. **Root cause:** The UI migration retained the old action composer and handlers for compatibility while adding the Director-first experience.
7. **Required correction:** Trace every legacy action control to its final handler. Route all supported actions through the Director/action contract or explicitly retire a control only after proving it has no required callers. Keep Character, Inventory, Spellbook, Party, World, Journal, Crafting, Downtime, Bestiary, GM Tools, and Rules as contextual support rather than competing action authorities.
8. **Regression tests:** One submitted intent produces one action; no duplicate transaction; every screen’s navigation works; keyboard/touch submission; save and multiplayer routing; unsupported intent asks for clarification.
9. **Verification evidence:** The V17 build input retains `sr8ResolveIntent()`; V23 supplies `sr23DirectorPanel()`. The V36 route inventory records the supplementary V8 route as reachable.
10. **Final status:** **Open—partial**.

### SR-AUDIT-010 — Connected AI gateway production operation is not verified

1. **Severity / priority:** High / P1.
2. **Exact source / function:** `worker/src/index.mjs` — request/health/Turnstile/rate-limit handlers; `source/SR24_CUSTOM_AI_DM.js` — `sr24GatewayHealth()`, `sr24Call()`, `sr24TestGateway()`.
3. **Affected screen / route:** GM Tools / AI settings → gateway health/test → connected plan or narration request.
4. **Actual vs expected:** The repository contains a provider-neutral gateway and client controls, but this audit did not verify the production Worker deployment, live secrets/model configuration, production endpoint, quotas, or end-to-end outage behavior. A configured client-side URL is not proof of a healthy production service.
5. **Controlling D&D reference:** N/A; Project Execution Standard and target technical architecture sections 8–9 (provider gateway, security, fallback).
6. **Root cause:** Deployment and live operational evidence are external to the source repository and were not available for verification.
7. **Required correction:** Record the deployed environment and version; verify secrets, Turnstile, rate limits, provider configuration, privacy behavior, quotas, health checks, and deterministic offline fallback. Do not expose secrets in the client.
8. **Regression tests:** Live health; invalid token; rate limit; provider timeout/error; malformed model output; prompt injection; no state mutation before validation; fallback when offline.
9. **Verification evidence:** Source-side client and Worker exist. No production deployment evidence was established in this audit.
10. **Final status:** **Open—verification required**.

### SR-AUDIT-011 — Documentation does not consistently describe the merged V35 baseline

1. **Severity / priority:** Medium / P2.
2. **Exact source / function:** `README.md`, `DND_IMPLEMENTATION_BACKLOG.md`, `SOLO_REALMS_IMPLEMENTATION_ROADMAP.md`, `V35_DOMAIN_ARCHITECTURE.md`; no runtime function.
3. **Affected screen / route:** Repository documentation and contributor/developer workflow; indirectly affects which source and test state is treated as authoritative.
4. **Actual vs expected:** Main contains V35 source and tests, while several main-branch documents still describe V34 as the current baseline or say V35 is not merged. Those statements can cause work to be planned against the wrong baseline.
5. **Controlling D&D reference:** N/A; Project Execution Standard’s documentation and source-of-truth requirements.
6. **Root cause:** Release-state documentation was not reconciled at the same time as the V33–V35 integration.
7. **Required correction:** Reconcile the docs to the actual merged commit; identify the master findings register as the only findings checklist; make roadmaps and coverage documents supporting planning/evidence references.
8. **Regression tests:** Documentation consistency check for baseline/version/merge status; confirm every linked source and test exists on main.
9. **Verification evidence:** PR #54 contains documentation reconciliation, but remains open/unmerged on the audit baseline.
10. **Final status:** **Open—proposed fix unmerged**.

### SR-AUDIT-012 — Main branch has no protection rules

1. **Severity / priority:** High / P1.
2. **Exact source / function:** GitHub repository policy for `main`; no application source function.
3. **Affected screen / route:** Repository change/release route: commits → CI → Pages publication.
4. **Actual vs expected:** GitHub reports `main.protected = false` and the repository rulesets endpoint returned an empty list. The Project Execution Standard requires main to be a protected baseline with changes delivered through reviewed pull requests and required checks.
5. **Controlling D&D reference:** N/A; Project Execution Standard’s change-control and release-governance requirements.
6. **Root cause:** Branch protection/ruleset policy has not been configured.
7. **Required correction:** Require pull requests, required hardening and full-regression checks, current branch review, and prohibit unreviewed direct pushes. Ensure the Pages publisher’s write path is narrowly scoped and auditable.
8. **Regression tests:** Verify ruleset/branch protection settings; demonstrate direct pushes are rejected; verify required checks block merge.
9. **Verification evidence:** GitHub branch metadata reports unprotected main; repository rulesets list is empty.
10. **Final status:** **Open—confirmed**.

### SR-AUDIT-014 — Successful solo Grapple can shadow the persistence function

1. **Severity / priority:** High / P1.
2. **Exact source / function:** `source/SR29_GRAPPLE_GAMEPLAY.js` — `sr29SoloStartPlayerGrapple()`.
3. **Affected screen / route:** Adventure → Combat → solo Grapple → target-save resolution → state persistence.
4. **Actual vs expected:** The function stores the target-save result in a local variable named `save`, then later calls `save()` as if it were the persistence function. On the path reaching that local declaration, the object shadows the function and the persistence call fails. The action must resolve and persist without a runtime exception.
5. **Controlling D&D reference:** N/A for the JavaScript name-shadowing defect; the resulting Grapple state is governed by Master Reference Part III and official 2024 Grappling rules.
6. **Root cause:** A local result variable reuses the global persistence function’s identifier.
7. **Required correction:** Rename the local result (for example, `targetSave`) and verify all success/resist/failure paths call the persistence function exactly once.
8. **Regression tests:** Hit + target save fails; hit + target save succeeds; invalid eligibility; each path must complete without TypeError, persist state, render, and preserve multiplayer isolation.
9. **Verification evidence:** Current main function declares `const save=sr29SoloTargetSave(...)` and later calls `save()`. The V36 branch audit notes a proposed local rename, but it is not merged.
10. **Final status:** **Open—confirmed**.

### SR-AUDIT-015 — Multiplayer Shove uses an opposed check instead of the 2024 target save

1. **Severity / priority:** Critical / P0.
2. **Exact source / function:** `build-inputs/Solo_Realms_V17_Main.html` — `sr12HeroAction()`, `case 'shove'`; multiplayer action dispatch and V35 transaction wrapper.
3. **Affected screen / route:** Party → multiplayer Combat → Shove action → target resolution.
4. **Actual vs expected:** The current multiplayer handler rolls an Athletics-style d20 against a second d20 based on the target’s STR/DEX modifier and only applies Prone. The 2024 Unarmed Strike Shove option requires the target to choose a Strength or Dexterity saving throw against the shove DC; on failure the attacker chooses push or Prone.
5. **Controlling D&D reference:** Master Reference Part III; official 2024 Rules Glossary, “Unarmed Strike” → “Shove.”
6. **Root cause:** Multiplayer retained the legacy opposed-contest implementation and does not use the shared solo Shove/save procedure.
7. **Required correction:** Add a multiplayer Shove challenge/response using the shared target-saving-throw resolver, including the target’s choice and both push/Prone outcomes. Apply action cost and transaction exactly once.
8. **Regression tests:** STR and DEX chosen; successful/failed save; push and Prone choice; size limit; reach; action cost; host/guest ownership; replay and stale response; save/load.
9. **Verification evidence:** Current main `sr12HeroAction()` contains the opposed check. PR #56 proposes multiplayer Shove challenge/response but is open/unmerged.
10. **Final status:** **Open—confirmed**.

### SR-AUDIT-016 — Legacy Tactics screen exposes incompatible Shove, Help, Hide, and Withdraw procedures

1. **Severity / priority:** High / P0.
2. **Exact source / function:** `build-inputs/Solo_Realms_V17_Main.html` — `sr5TacticsPage()`, `sr5TacticalAction()`; the legacy action is dispatched by `sr5ApplyV5Action()`.
3. **Affected screen / route:** Tactics & Conditions screen → tactical maneuver buttons.
4. **Actual vs expected:** Shove uses an Athletics check against a fixed target-derived DC rather than the 2024 target STR/DEX save. Help grants a flat +2 rather than the 2024 Help effect. Hide uses a dynamic DC without the full DC 15 and concealment/line-of-sight prerequisites. Withdraw grants a custom +2 AC effect rather than using the defined Disengage/Dodge procedures. These controls remain reachable alongside newer combat actions.
5. **Controlling D&D reference:** Master Reference Part III; official 2024 Rules Glossary entries “Unarmed Strike,” “Help,” “Hide,” “Disengage,” and “Dodge.”
6. **Root cause:** The V5 Tactics panel remains a live compatibility UI with its original house-rule mechanics and is not routed through canonical 2024 action owners.
7. **Required correction:** Route each supported action through the canonical procedure. If Withdraw is intentionally retained as a house rule, label and gate it under the Enhanced profile; do not expose it as strict 2024 behavior.
8. **Regression tests:** Each tactic under strict 2024 and Enhanced profiles; Hide prerequisites/DC; Help advantage; Shove save and both outcomes; Withdraw unavailable in strict profile; action cost and persistence.
9. **Verification evidence:** The current Tactics page text and `sr5TacticalAction()` implementation contain these legacy procedures. No final-runtime test matrix proving strict-profile parity was established.
10. **Final status:** **Open—confirmed**.

### SR-AUDIT-017 — Solo basic Attack bypasses the authoritative attack and damage result path

1. **Severity / priority:** Critical / P0.
2. **Exact source / function:** `build-inputs/Solo_Realms_V17_Main.html` — `playerAttack()` → `sr9Attack()`; V35 observes the mutation boundary but does not replace the local attack calculation.
3. **Affected screen / route:** Adventure → Combat → Attack button and Director attack intent → target selection → damage/result.
4. **Actual vs expected:** The ordinary solo attack handler rolls and compares against AC locally, then directly subtracts damage from the enemy’s HP. It does not consume the complete typed attack result and shared damage application path. The route therefore does not consistently inherit the canonical Advantage/Disadvantage, critical metadata, mitigation, and damage-event behavior.
5. **Controlling D&D reference:** Master Reference Parts II–III; official 2024 Basic Rules “Playing the Game” (Attack Rolls, Advantage/Disadvantage, Critical Hits, Damage, Resistance, Vulnerability).
6. **Root cause:** The base solo Attack handler predates the typed attack and common damage services and remains the live button owner.
7. **Required correction:** Make the live solo Attack route use the same typed attack-result contract as other supported attack paths and route successful damage through the canonical damage service. Keep the Attack button and Director attack intent on that single route.
8. **Regression tests:** AC boundary; natural 1/20; Advantage/Disadvantage cancellation; range/reach/cover; threatened ranged attack; conditions; weapon mastery; critical dice; resistance/immunity/vulnerability; HP/temp HP; transaction and persistence.
9. **Verification evidence:** Current main V17 base handler contains local attack comparison and direct enemy HP mutation. The current builder has migrations for several other direct-total attack owners, but this handler remains a separate live route.
10. **Final status:** **Open—confirmed**.

### SR-AUDIT-018 — Topple mastery uses an incomplete saving throw

1. **Severity / priority:** High / P1.
2. **Exact source / function:** `build-inputs/Solo_Realms_V17_Main.html` — `sr7ApplyMastery()`, `case 'Topple'`; invoked through `source/SR31_COMBAT_INTERACTIONS.js` — `sr31ApplyWeaponMastery()`.
3. **Affected screen / route:** Adventure → Combat → weapon attack hit → Topple mastery effect.
4. **Actual vs expected:** The legacy branch rolls a d20 plus a target ability modifier and compares it locally. It does not consistently use the target’s Constitution save proficiency, condition/Advantage options, or the typed creature-saving-throw result. The 2024 Topple mastery requires a Constitution saving throw against DC 8 + the ability modifier used for the attack + proficiency bonus.
5. **Controlling D&D reference:** Master Reference Part III; official 2024 Equipment → Weapon Mastery Properties → “Topple.”
6. **Root cause:** Topple remains implemented as a legacy local roll inside the old mastery switch.
7. **Required correction:** Use the canonical creature-save resolver with Constitution, the attack ability used for the weapon, proficiency, and supported save options. Apply Prone only on a failed save.
8. **Regression tests:** STR/finesse DEX attack ability; proficient and nonproficient target; Advantage/Disadvantage; save success/failure; Legendary Resistance; Prone duration and source; solo/multiplayer.
9. **Verification evidence:** Current main `sr7ApplyMastery()` contains the local Topple save. The V31 wrapper calls this legacy owner.
10. **Final status:** **Open—confirmed**.

### SR-AUDIT-019 — Cleave mastery follow-up uses a local attack and direct HP write

1. **Severity / priority:** High / P1.
2. **Exact source / function:** `build-inputs/Solo_Realms_V17_Main.html` — `sr7ApplyMastery()`, `case 'Cleave'`; called by `source/SR31_COMBAT_INTERACTIONS.js` — `sr31ApplyWeaponMastery()`.
3. **Affected screen / route:** Adventure → Combat → weapon hit → Cleave second-target follow-up.
4. **Actual vs expected:** The follow-up rolls and compares against the second target’s AC locally, then subtracts HP directly. It does not use the authoritative attack result and common damage application path; it also needs to preserve the 2024 Cleave rule that the second target’s damage does not add the ability modifier unless negative.
5. **Controlling D&D reference:** Master Reference Part III; official 2024 Equipment → Weapon Mastery Properties → “Cleave.”
6. **Root cause:** Cleave remains embedded in the legacy mastery switch rather than being a typed follow-up attack/effect.
7. **Required correction:** Resolve the second attack through the canonical attack contract; apply the Cleave-specific damage formula and common damage mitigation; enforce once-per-turn, adjacency, reach, and eligible target constraints.
8. **Regression tests:** second target in/out of reach; once per turn; hit/miss/natural 20; ability modifier positive/negative/zero; resistance/immunity/vulnerability; no duplicate attack; persistence.
9. **Verification evidence:** Current main `sr7ApplyMastery()` contains the local second attack and direct HP mutation.
10. **Final status:** **Open—confirmed**.

### SR-AUDIT-020 — Monk Flurry and Warlock Eldritch Blast class-power attacks do not preserve the canonical critical result

1. **Severity / priority:** High / P1.
2. **Exact source / function:** `build-inputs/Solo_Realms_V17_Main.html` — `sr12ClassPower()`, Monk and Warlock branches.
3. **Affected screen / route:** Party → multiplayer Combat → Class feature / Power → Flurry of Blows or Eldritch Blast.
4. **Actual vs expected:** Monk Flurry uses a local d20/AC comparison and applies damage without critical extra dice. Warlock Eldritch Blast obtains an attack roll record but compares it locally and applies ordinary damage without consuming a typed critical result. The 2024 attack and critical-hit procedures require the correct attack result and doubled attack damage dice on a critical hit.
5. **Controlling D&D reference:** Master Reference Parts II–IV; official 2024 Basic Rules “Attack Rolls” and “Critical Hits,” plus the relevant Monk/Warlock feature text.
6. **Root cause:** Class-power branches retained their own attack comparators and damage code instead of using the same typed result contract as weapon attacks.
7. **Required correction:** Route each beam/strike through the appropriate canonical attack result; apply critical extra dice and the correct class-feature damage, target, resource, and action costs.
8. **Regression tests:** Monk levels and Focus cost; each Flurry strike independently hits/misses/crits; Eldritch Blast at character levels 1/5/11/17 with one attack roll per beam; beam-specific hit/miss/critical damage; Agonizing Blast absent/present; Advantage/Disadvantage; resistance; no double spend.
9. **Verification evidence:** Current main `sr12ClassPower()` contains the local Monk comparator and local Warlock result comparison. The builder’s direct-total migration patterns do not cover these exact branches.
10. **Final status:** **Open—confirmed**.

### SR-AUDIT-021 — Legacy V8 custom checks apply attack-style natural 1/20 outcomes and double Exhaustion penalty

1. **Severity / priority:** High / P1.
2. **Exact source / function:** `build-inputs/Solo_Realms_V17_Main.html` — `sr8RollCheck()`, called by `sr8ResolveCombatIntent()` and the retained V8 custom-action route; Exhaustion adjustment is also applied in `source/SR29_CONDITION_ENGINE.js` — `skillBonus()`.
3. **Affected screen / route:** Adventure → supplementary custom action / improvised combat maneuver → ability check.
4. **Actual vs expected:** `sr8RollCheck()` treats natural 20 as automatic success and natural 1 as automatic failure on an ability check. It subtracts Exhaustion again after calling `skillBonus()`, while the V29 condition wrapper already applies the 2024 Exhaustion penalty. This can apply the penalty twice.
5. **Controlling D&D reference:** Master Reference Part II (D20 Tests and Exhaustion); official 2024 Basic Rules “Playing the Game” (D20 Tests and Exhaustion). Natural 1/20 automatic outcomes are specified for attack rolls, not general ability checks.
6. **Root cause:** The retained V8 check handler applies legacy success/failure and Exhaustion logic on top of the later shared skill-bonus wrapper.
7. **Required correction:** Route the check through `sr25ResolveAbilityCheck()` with one authoritative modifier calculation; remove local natural-1/20 handling and duplicate Exhaustion adjustment.
8. **Regression tests:** Ability-check natural 1/20 versus DC; Exhaustion levels 0–6; Advantage/Disadvantage; poisoned/frightened/restrained conditions; Help; proficiency/expertise; all custom-action outcomes.
9. **Verification evidence:** Current main `sr8RollCheck()` contains the natural-1/20 condition and extra Exhaustion subtraction; current `skillBonus()` wrapper already applies Exhaustion.
10. **Final status:** **Open—confirmed**.

### SR-AUDIT-022 — Multiplayer Hide and Flee use local checks instead of the correct action/adjudication paths

1. **Severity / priority:** High / P1.
2. **Exact source / function:** `build-inputs/Solo_Realms_V17_Main.html` — `sr12HeroAction()`, `case 'hide'` and `case 'flee'`.
3. **Affected screen / route:** Party → multiplayer Combat → Hide or Flee action.
4. **Actual vs expected:** Hide uses a local Stealth roll against DC 12 without the complete 2024 concealment, cover, and line-of-sight prerequisites. Flee uses a fixed Dexterity check against DC 15 as a generic combat action, rather than being explicitly treated as a Director-adjudicated or named Enhanced house-rule procedure.
5. **Controlling D&D reference:** Master Reference Part III; official 2024 Rules Glossary “Hide” and official “Playing the Game” action rules. Flee as a generic action is not a substitute for the defined Disengage/Dash procedures.
6. **Root cause:** The multiplayer action switch retained legacy local action implementations.
7. **Required correction:** Implement Hide using the 2024 DC 15 check and prerequisites through the canonical ability-check service. Route escape/flee intent through the Director or explicitly label and gate the custom rule under the Enhanced profile.
8. **Regression tests:** Heavy obscurement/three-quarters cover/total cover; enemy line of sight; DC 15; Stealth modifiers; condition/Advantage; strict vs Enhanced profile; escape consequences and action cost.
9. **Verification evidence:** Current main `sr12HeroAction()` contains the local Hide and Flee branches. No final-runtime strict-profile test matrix was established.
10. **Final status:** **Open—confirmed**.

### SR-AUDIT-023 — Rogue Cunning Action Hide bypasses the shared ability-check result

1. **Severity / priority:** High / P1.
2. **Exact source / function:** `build-inputs/Solo_Realms_V17_Main.html` — `sr137CunningAction()`; wrappers in `source/SR29_CONDITION_ENGINE.js` and `source/SR29_GRAPPLE_GAMEPLAY.js`.
3. **Affected screen / route:** Party → multiplayer Combat → Rogue → Cunning Action → Hide.
4. **Actual vs expected:** The Hide branch rolls one d20 plus Stealth and compares locally to DC 15. It checks concealment, but does not use the shared Advantage/Disadvantage and typed ability-check result path.
5. **Controlling D&D reference:** Master Reference Parts II–IV; official 2024 Rules Glossary “Hide” and Rogue “Cunning Action” feature text.
6. **Root cause:** The legacy Cunning Action implementation was wrapped for speed and bonus-action gating but its Hide roll was not migrated.
7. **Required correction:** Reuse the canonical Hide procedure and typed ability-check resolver while preserving the Rogue bonus-action entitlement and correct concealment rules.
8. **Regression tests:** Rogue level prerequisite; bonus-action spend; concealment/line of sight; Stealth proficiency/expertise; Advantage/Disadvantage; Exhaustion/conditions; hidden condition expiry; solo/MP parity.
9. **Verification evidence:** Current main `sr137CunningAction()` contains a local `die(20)+skillBonus('Stealth')` comparison; the later wrappers do not replace that Hide branch.
10. **Final status:** **Open—confirmed**.

### SR-AUDIT-024 — Social action randomly selects a skill instead of resolving the player’s approach

1. **Severity / priority:** Medium / P2.
2. **Exact source / function:** `build-inputs/Solo_Realms_V17_Main.html` — `sr5SocialAction()`; dispatched through `sr5ApplyV5Action()`.
3. **Affected screen / route:** World / GM Tools → Social action → NPC attitude and relationship update.
4. **Actual vs expected:** The helper randomly selects Persuasion, Insight, Deception, or Intimidation regardless of the player’s stated approach, then applies a fixed DC and relationship change. The 2024 Influence procedure determines whether a check is needed from the NPC’s willingness/attitude and the approach; the relevant ability check follows the interaction.
5. **Controlling D&D reference:** Master Reference Part VIII (social interaction); official 2024 Rules Glossary “Influence” and official “Playing the Game” → Social Interaction.
6. **Root cause:** The legacy social shortcut simulates a generic conversation with a random skill rather than using the Director’s approach/attitude adjudication.
7. **Required correction:** Route social intent through the Director; select the appropriate check from the described approach and NPC attitude, and allow no-roll outcomes when the NPC is willing or unwilling under the rules.
8. **Regression tests:** Deception, Intimidation, Performance, Persuasion, Animal Handling; Friendly/Indifferent/Hostile; willing/unwilling/hesitant; no-roll cases; relationship persistence and knowledge provenance.
9. **Verification evidence:** Current main `sr5SocialAction()` chooses a random skill from a fixed list and a fixed DC.
10. **Final status:** **Open—confirmed**.

### SR-AUDIT-025 — Legacy V5/V7 ability-check adapters do not consistently emit the canonical typed result/provenance

1. **Severity / priority:** High / P1.
2. **Exact source / function:** `source/SR29_CONDITION_ENGINE.js` — `sr7SkillCheck()`; legacy consumers in `build-inputs/Solo_Realms_V17_Main.html` — V5/V7 exploration, crafting, downtime, tactics, and social handlers; canonical owner `source/SR25_RULES_CONTRACT.js` — `sr25ResolveAbilityCheck()`.
3. **Affected screen / route:** World exploration, Crafting, Downtime, Tactics, Social actions, and legacy adventure checks.
4. **Actual vs expected:** The adapter applies several modifiers and returns a legacy-shaped `{ok,d,total,bonus,...}` result, but not every consumer is routed through the canonical mechanic request/result and campaign/DC provenance contract. The Director’s `sr21CanonicalCheck()` path does use the typed resolver; legacy paths remain mixed.
5. **Controlling D&D reference:** Master Reference Part II (D20 Tests, skills, proficiency, Exhaustion); Project V25 rules contract and official 2024 Basic Rules “D20 Tests.”
6. **Root cause:** Legacy screen handlers were kept operational with compatibility wrappers rather than migrated to the single typed ability-check contract.
7. **Required correction:** Inventory every consumer, migrate consequential checks to `sr25ResolveAbilityCheck()`, and attach campaign profile, source DC, modifier breakdown, Advantage/Disadvantage, and result provenance. Preserve non-consequential narrative checks only where explicitly classified.
8. **Regression tests:** Skill/tool proficiency; Expertise; class/background features; Exhaustion; conditions; Advantage/Disadvantage; DC source; strict/Enhanced profile; save/load and multiplayer parity.
9. **Verification evidence:** `sr25ResolveAbilityCheck()` exists, while `sr7SkillCheck()` remains a local adapter. The coverage dashboard marks ability checks and skills Partial.
10. **Final status:** **Open—partial**.

### SR-AUDIT-026 — Character creation and progression are not yet proven complete across all supported levels and features

1. **Severity / priority:** High / P1.
2. **Exact source / function:** `build-inputs/Solo_Realms_V17_Main.html` — `renderCreator()`, `characterPage()`; `source/SR18_SYSTEMS_LAYER.js` — `sr14EnsureCharacter()`, `sr14RunFeature()`; `source/SR21_PLAYTEST_HARDENING.js` — `sr21AwardLegacyXP()`.
3. **Affected screen / route:** Character creation, Character sheet, level-up, feats/ASI, subclass selection, class-feature activation, equipment.
4. **Actual vs expected:** Twelve class records and progression foundations exist, but the implementation backlog marks classes, subclasses, species/origins, feats/ASIs, multiclassing, equipment, mastery, and resources Partial. Class presence and level 20 support do not prove every feature unlock and interaction.
5. **Controlling D&D reference:** Master Reference Part IV (character architecture); official 2024 character creation, class, species, background, feat, and equipment sources for each supported option.
6. **Root cause:** Character content catalogs and progression foundations were implemented before a complete level-by-level feature/effect and prerequisite matrix.
7. **Required correction:** Define the supported content boundary, map every supported level/choice to a typed feature and resource, validate prerequisites, and ensure each feature has a real production route and save/load behavior.
8. **Regression tests:** Representative characters for all supported classes at every feature unlock; subclasses; species/background traits; feats/ASI; multiclass prerequisites; spell access; HP/proficiency/resources; invalid selection rollback; migration.
9. **Verification evidence:** `DND_IMPLEMENTATION_BACKLOG.md` Pillar II marks these capabilities Partial and defines the acceptance criteria.
10. **Final status:** **Open—partial**.

### SR-AUDIT-027 — Spellcasting coverage remains partial beyond the specific legacy save bypass

1. **Severity / priority:** High / P1.
2. **Exact source / function:** `source/SR18_SYSTEMS_LAYER.js` — `sr14CastSpellComplete()`; `source/SR29_GRAPPLE_GAMEPLAY.js` — `sr29FinalizeCastResources()`; legacy spell handlers `sr7CastSpell()` and `sr12CastSpell()`; spell content/build ingestion in `tools/build_v18.py`.
3. **Affected screen / route:** Spellbook → prepare/known spells → cast → targeting/range/area → concentration/duration → damage/healing/conditions → slot/material consumption.
4. **Actual vs expected:** Spell library and typed spell/attack/save foundations exist, but the backlog marks prepared/known rules, slots/Pact Magic, casting time, components, targeting/areas, concentration, duration/repeat saves, damage/effects, upcasting, rituals, and magic items Partial. Not every supported spell has a complete structured definition and end-to-end test.
5. **Controlling D&D reference:** Master Reference Part V (Magic and spellcasting); official 2024 spell descriptions, spellcasting rules, and the exact spell-specific exceptions.
6. **Root cause:** The spell catalog and execution system combine structured definitions with legacy description-inferred behavior and incomplete feature coverage.
7. **Required correction:** Publish a machine-readable supported-spell coverage matrix; ensure every supported spell defines level, casting time, components, range, target, duration, concentration, attack/save, area, effects, scaling, cost, and exceptions. Unsupported spells must fail clearly.
8. **Regression tests:** Each supported spell’s cast route; upcasting; component/focus/free-hand rules; range/line of effect; target count; concentration; repeat saves; interruption; resistance; slot/material exactly-once; save/load.
9. **Verification evidence:** The backlog Pillar III lists these areas as Partial; current code contains both structured and legacy spell paths.
10. **Final status:** **Open—partial**.

### SR-AUDIT-028 — Monster behavior and encounter balance are only partially supported

1. **Severity / priority:** Medium / P2.
2. **Exact source / function:** `source/SR18_SYSTEMS_LAYER.js` — `sr18ResolveMonsterAction()`, `sr18MonsterApplyDamage()`; legacy encounter/turn handlers in `build-inputs/Solo_Realms_V17_Main.html` — `sr10EnemyTurn()`; reactive behavior in `source/SR19_REACTIVE_WORLD.js`.
3. **Affected screen / route:** Bestiary, Adventure encounters, Combat enemy turns, encounter setup and progression.
4. **Actual vs expected:** SRD stat-block parsing, attacks/saves, legendary actions, recharge, morale, and anatomy metadata provide a foundation. Taxonomy, habitat/ecology, complete trait coverage, encounter building, XP budgets, party thresholds, solo-monster adjustments, and verified balance remain partial.
5. **Controlling D&D reference:** Master Reference Part VII (Monsters); official SRD 5.2.1 stat blocks and applicable 2025 Monster Manual material where the project explicitly supports it.
6. **Root cause:** Monster data and tactical action foundations exist, but behavioral ecology and encounter-balance validation are not complete systems.
7. **Required correction:** Define the supported monster/stat-block scope, audit each action/trait, and add deterministic encounter evaluation for party size, level, action economy, terrain, and solo play.
8. **Regression tests:** Representative monster traits/actions; recharge; legendary actions/resistance; morale; resistances; encounter difficulty across party sizes; solo adjustment; save/load.
9. **Verification evidence:** `DND_IMPLEMENTATION_BACKLOG.md` Pillar IV marks monster ecology and encounter balance Partial.
10. **Final status:** **Open—partial**.

### SR-AUDIT-029 — Campaign and mystery generation lacks a validated clue/revelation graph

1. **Severity / priority:** Medium / P2.
2. **Exact source / function:** `source/SR23_DUNGEON_MASTER.js` — `sr23PlanAction()`, `sr23RecordEvent()`, `sr23RetrieveMemories()`; no complete clue-graph owner is present in the current source inventory.
3. **Affected screen / route:** Adventure campaign setup, Journal clues, investigation/exploration actions, long-running campaign progression.
4. **Actual vs expected:** Campaign generation prompts, objectives, leads, and event records exist, but the implementation backlog says there is no complete graph-based mystery system. Essential revelations do not yet have a canonical evidence graph with redundant discovery paths, source, knowledge state, and contradictions.
5. **Controlling D&D reference:** Master Reference Part VIII (DMing, mysteries, adventures, dungeons); Project end-state design sections 6 and 10.
6. **Root cause:** Campaign and clue data are represented as prompts, objectives, and bounded records rather than a validated situation/entity/clue/clock graph.
7. **Required correction:** Define and validate a campaign package with situation, entity, clue, revelation, clock, and consequence links. Essential clues need multiple independent discovery paths.
8. **Regression tests:** Generated package schema; clue redundancy; failed-check forward progress; contradictory evidence; player knowledge; save/load; no impossible or dangling clue graph.
9. **Verification evidence:** Backlog Pillar V marks clue/revelation graphs Missing as a complete system and dynamic campaign generation Partial.
10. **Final status:** **Open—partial**.

### SR-AUDIT-030 — NPC, faction, companion, and settlement autonomy is incomplete

1. **Severity / priority:** Medium / P2.
2. **Exact source / function:** `source/SR19_REACTIVE_WORLD.js` — `sr19ApplyActionBehavior()`, `sr19WorldPulse()`, `sr19NPCResponseBeat()`; `source/SR20_GAMEPLAY_ENGINE.js` — `sr20AdvanceAdventure()`, `sr20CampaignDay()`.
3. **Affected screen / route:** World, Party/companions, Adventure travel/time advance, Journal and NPC interactions.
4. **Actual vs expected:** Reactive behavior, relationships, clocks, rumors, factions, and NPC response hooks exist. The target design still requires stable goals/beliefs/knowledge/schedules, autonomous companion/rival behavior, faction plans, settlement economy, and reproducible regional/distant scheduling.
5. **Controlling D&D reference:** Master Reference Parts VII–VIII (monsters, NPCs, DMing, worldbuilding); Project end-state design sections 7–8.
6. **Root cause:** Current world behavior is primarily event-reactive and heuristic; there is no complete causal scheduler and knowledge model for the living world.
7. **Required correction:** Add stable entity records, typed motives/resources/knowledge, and deterministic immediate/regional/distant simulation. Each autonomous action must have a cause, time, feasible cost, and inspectable result.
8. **Regression tests:** NPC knowledge boundary; schedule; faction resources/plans; companion autonomy limits; save/load; deterministic replay; idempotent world tick; causal event trace.
9. **Verification evidence:** Backlog Pillar V marks NPC/faction/world simulation Partial and rival parties/settlement economy incomplete.
10. **Final status:** **Open—partial**.

### SR-AUDIT-031 — Mobile/PWA behavior has not been verified on physical devices

1. **Severity / priority:** Medium / P2.
2. **Exact source / function:** `pwa/index.html`, `pwa/manifest.webmanifest`, `pwa/sw.js`; generated mirror `docs/`; build owner `tools/build_v18.py`.
3. **Affected screen / route:** Install/open/offline/update lifecycle and all 12 views, including mobile navigation, touch controls, forms, modals, maps, and combat.
4. **Actual vs expected:** Static layout and build tests exist and the Pages deployment succeeded, but this audit did not run the PWA on physical Android/iOS devices or verify install, offline cache, update, safe-area, touch, and storage behavior.
5. **Controlling D&D reference:** N/A; Project Execution Standard and target technical architecture’s offline-first and release validation requirements.
6. **Root cause:** Automated Node/layout checks do not replace real browser/device validation.
7. **Required correction:** Execute a documented device/browser matrix and record OS, browser, viewport, install state, offline state, storage behavior, and screenshots/logs for every critical route.
8. **Regression tests:** Install/update; offline cold start; cache invalidation; save/export/import; touch navigation; small viewport; safe-area; modal keyboard; storage quota; service-worker recovery.
9. **Verification evidence:** Pages build/deployment succeeded on the audit baseline. No physical-device testing was performed.
10. **Final status:** **Open—verification required**.

### SR-AUDIT-032 — Two-device multiplayer, reconnect, and host-loss behavior have not been validated

1. **Severity / priority:** High / P1.
2. **Exact source / function:** `source/SR35_DOMAIN_ARCHITECTURE.js` — `sr35InstallMultiplayerAuthorization()`; multiplayer transport/turn handlers in the V17 build input; regression runner `tests/run_v18.sh`.
3. **Affected screen / route:** Party → host/join → chat → combat → reconnect/leave/host loss.
4. **Actual vs expected:** Automated multiplayer tests and host-authoritative session code exist, but no live two-device playtest, hostile-network test, or host migration/recovery test was performed in this audit.
5. **Controlling D&D reference:** N/A; Project Execution Standard and end-state design sections 13–15 (multiplayer, reliability, testing).
6. **Root cause:** The test suite uses deterministic/simulated transports and does not establish real-device behavior.
7. **Required correction:** Run two independent devices and browsers through complete campaign and combat flows; define and test reconnect, duplicate delivery, host loss, stale state, and recovery. Document unsupported host migration if it is not a supported feature.
8. **Regression tests:** Join, reconnect, disconnect, host close, simultaneous actions, stale revision, duplicate packet, session replay, chat, turn order, save/load and recovery.
9. **Verification evidence:** Source and automated tests exist; physical two-device validation was not performed.
10. **Final status:** **Open—verification required**.

### SR-AUDIT-033 — Human playtest and balance evidence is missing

1. **Severity / priority:** Medium / P2.
2. **Exact source / function:** `tests/` scenario suites and `tests/run_v18.sh`; no production function. Human evaluation records are not present in the reviewed repository evidence.
3. **Affected screen / route:** Full campaign lifecycle: character creation, exploration, social scenes, combat, spells, rest, progression, save/load, multiplayer.
4. **Actual vs expected:** Automated regression is substantial, but the end-state design requires human/tabletop playtests, long-campaign continuity tests, Director evaluation, and balance evaluation. Those results were not available in this audit.
5. **Controlling D&D reference:** Master Reference Parts II–VIII; Project end-state design section 15 (Testing and quality gates).
6. **Root cause:** Automated tests verify deterministic code paths but cannot establish sustained playability, clarity, pacing, balance, or narrative quality.
7. **Required correction:** Run structured solo and co-op playtests with representative characters, record issues with reproducible steps, and feed each confirmed defect into this register.
8. **Regression tests:** Session-length scenarios; multiple character levels/classes; social/exploration/combat mix; long rest and progression; campaign continuation; player comprehension; solo balance.
9. **Verification evidence:** Repository tests and CI exist; no human playtest report was found in the reviewed evidence.
10. **Final status:** **Open—verification required**.

---

## Not findings / false-positive controls

These items were checked during the audit and must not be reopened as defects without new evidence:

- **Retired candidate SR-AUDIT-002 — Dragonborn Breath Weapon DC helper:** a candidate helper was reported in prior PR work, but no active final-runtime caller was established on the audit baseline. Treat it as dormant code, not a live player-facing defect. The ID is retired and must not be reused.
- **Repeat saving throws:** the claim that `sr29ProcessRepeatSaves()` had no production caller is incorrect for current main. `source/SR29_GRAPPLE_GAMEPLAY.js` invokes it from solo end-of-action, enemy/companion turn, multiplayer turn-advance, and damage-event hooks. Keep those paths in the regression matrix; do not create a “no caller” finding.
- **Retired candidate SR-AUDIT-013 — V18/V29/V35 version labels:** V18 filenames are compatibility build-entry names, and the V29 service-worker cache namespace is a retained cache label. The tests and builder treat these as compatibility identifiers. No functional defect was proven; the ID is retired and must not be reused.
- **Mobile navigation omission:** the final navigation override uses the full `SR_NAV` list for mobile as well as desktop. The original V17 `NAV.slice(0,5)` is superseded; it is not a current missing-tab defect.
- **Multiplayer spell-save migration and companion direct-total migrations:** the current builder contains explicit replacements for several of these legacy paths. Do not duplicate those as findings unless a final-runtime route test demonstrates an unpatched caller.
- **2014 rules profile, older D&D editions, other TTRPG systems, and complete licensed setting packs:** these are explicitly outside the current strict 2024 SRD/Enhanced runtime boundary or reference-only/optional in the implementation backlog. They are not defects unless the project owner changes the supported scope.

## Current release and PR evidence

- Audit baseline: `main` commit `826fe5c82bd4f12da06b317d3777e3cdb1734a93`.
- Full regression and V18 hardening passed on parent source commit `a4f128e6477039f9ac22e16b9560e7f5a76a9c40` (workflow runs #46401742254 and #46401742211).
- GitHub Pages build/deployment succeeded for the generated-output commit `826fe5c82bd4f12da06b317d3777e3cdb1734a93` (run #46402052560).
- PR #54 is the documentation reconciliation branch; this register is intended to become its master checklist.
- PR #55 and PR #56 contain proposed audit/repair work but are open and unmerged. Their tests and proposed corrections do not close findings on main.

## Audit disposition

**Source audit:** substantial and route-informed, with confirmed live defects and explicit capability/verification gaps recorded above.

**Live acceptance audit:** incomplete. No physical mobile-device run, two-device multiplayer run, production Worker verification, or human campaign playtest was performed. These are explicit register entries, not assumed passes.

**Implementation:** not started by this register. No gameplay source, generated runtime, or release artifact is changed by the findings themselves. A finding closes only after its correction is separately authorized, implemented in scope, tested in the final build, and evidenced here.
