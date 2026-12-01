# V36 — S0.1 Active Rules Discrepancy Inventory

**Status:** Partial source-audit checkpoint; Items 1–4 are recorded, including the expanded lexical scanner, but S0.1 is not closed because semantic caller inventory completeness and the two live legacy bypasses remain open.  
**Branch:** `v36/s0-1-rules-authority-audit`  
**Audit baseline:** `main` at `826fe5c82bd4f12da06b317d3777e3cdb1734a93`; V33–V35 integration merge `a4f128e6477039f9ac22e16b9560e7f5a76a9c40`.  
**Scope:** Trace final-runtime d20/check/save/attack paths, distinguish live routes from retained helpers, and classify callers that bypass the typed rules services. The identified R01–R13 live bypasses have typed-resolution corrections and final-runtime coverage; R14 and R15 are verified typed routes. No known R01–R15 discrepancy remains unresolved. R03 remains dormant and R04 remains superseded; S0.1 remains Partial because the broader caller inventory is not exhaustive.

This checkpoint extends the initial V36 source review. V33–V35 add transaction, typed-command, and domain-operation boundaries; those boundaries do not automatically convert every wrapped legacy handler into a typed rules-resolution path.

## Method and evidence boundary

Reviewed the generated runtime assembled from `tools/build_v18.py`, the V25 rules contract, the V26/V27 attack and save migrations, V29 condition/grapple/death-save modules, V30 attack/save repair, V31 combat interactions, V34 typed commands, V35 domain wrappers, and the corresponding test entry points. For candidate helpers, the audit followed the final function assignment, wrapper order, UI event route, and multiplayer host dispatch where applicable.

The generated-build scanner in `tools/audit_d20_inventory.py` is a **lexical guard**, not a semantic call-graph analyzer. It recognizes die(20), the named legacy/shared d20 and attack-roll producers, and the directly observed Math.floor(Math.random() * 20) + 1 family (including equivalent operand/offset orderings and Math.ceil(Math.random() * 20)) inside a function scope that also contains AC/DC context and a comparison. Its allowlist documents review classifications; an allowlisted function may still be an active bypass, and a scanner hit may be a superseded helper. It does not prove reachability, data flow, correct rules semantics, or completeness. It can still miss helper-returned results, dynamic aliases, indirect calls, callback/arrow-function ownership and procedures outside its AC/DC predicate.

This is a source-review checkpoint, not a local regression run. `bash tests/run_v18.sh` was not executed during this pass. The PR's CI runs are the release validation gate; no result is inferred from a queued or historical run.

## Rules-authority map

| Mechanic | Canonical authority | Caller responsibilities |
|---|---|---|
| Ability checks | `sr25ResolveAbilityCheck`; the main Director path uses `sr21CanonicalCheck`, with V29 condition/Exhaustion handling through `sr29CanonicalAbilityCheck` | Select skill/ability and DC, decide whether a roll is needed, apply proficiency/expertise and feature exceptions, and resolve narrative consequences |
| Ordinary and creature saves | `sr25ResolveSavingThrow` and `sr25ResolveCreatureSavingThrow`; compatibility adapters include `sr14SavingThrow` and `sr133HeroSave` | Choose player-versus-creature adapter, DC, effect-specific Advantage/Disadvantage, missing-ability policy, Legendary Resistance policy, and effect application |
| Attack rolls | `sr25ResolveAttack`, `sr25ResolveAttackRecord`, `sr25ResolveAttackTotal`; compatibility decisions include `sr25AttackSuccess` | Produce the roll and modifiers, select advantage state, enforce range/reach/cover/LOS, spend action/reaction, and apply hit/critical effects |
| Death saves | Dedicated V29 solo/multiplayer death-save lifecycle | Preserve the separate natural-1/natural-20, success/failure, stable/dead, recovery, and damage-while-downed procedure |
| Concentration | V30 `sr30ResolveConcentrationCheck` and `sr30LongCastConcentrationCheck` | Supply post-mitigation damage, ensure one check per qualifying event, and interrupt concentration or pending long casts |
| Initiative | Existing solo and multiplayer initiative/turn owners | Tie rules, turn order, actor identity, resets, host authority, and reconnect behavior |

The strict rules profile remains `dnd-2024-srd-5.2.1`. `solo-realms-v24-enhanced` is a separate compatibility profile, not a faithful 2014 rules profile.

## Confirmed active discrepancies

These findings identify a live route and a rules-resolution gap. A typed-resolver bypass does not automatically prove that every present-day outcome is numerically wrong; the tests below are required to prove parity and preserve feature behavior during correction.

### V36-R01 — Multiplayer Grapple initiation (corrected on this branch)

**Source:** `source/SR29_GRAPPLE_GAMEPLAY.js`, `sr29MpStartGrapple`.  
**Reachability:** The V13.1 multiplayer action handler dispatches the Grapple action to this function. V35 wraps the operation as `combat.grapple.start`. The function is therefore not just a retained definition.  
**Original observed route:** It obtained an attack roll from `sr11RollAttack`, calculated target AC, then made an inline natural-1/natural-20 and total-versus-AC comparison rather than consuming the typed `sr25ResolveAttackRecord` result.

**Branch correction:** `sr29MpStartGrapple` now calls `sr25ResolveAttackRecord(attack,targetAC)` and takes both hit/miss and critical metadata from that typed result. The existing attack-roll producer still owns roll generation and condition/feature modifiers; the existing action spending and pending Grapple saving-throw challenge remain downstream of the typed decision.

**Final-runtime regression coverage:** The test invokes the multiplayer `heroAction` wrapper used by the live dispatch path. Fixed-die cases cover natural 1, natural 20, ordinary hit/miss, actual target AC, Advantage against a Restrained target, Disadvantage for a Poisoned attacker, malformed d20 rejection, Action spending, and pending challenge creation. Current branch head `6a4405d365d0848e9716f8502ed4ca8ce4e572cd` passed full regression #1013 and V18 hardening #1400; the V29 suite reports 474/474 assertions passed.

### V36-R02 — Solo Grapple initiation (corrected on this branch)

**Source:** `source/SR29_GRAPPLE_GAMEPLAY.js`, `sr29SoloStartPlayerGrapple`, plus the `data-action="sr29-grapple"` click handler in the same module.  
**Reachability:** The solo combat UI click handler calls this function. The function remains a live entry point, but its attack decision is now typed.  
**Original observed route:** It rolled through `sr7RollD20`, added Strength and proficiency, and made its own natural-1/natural-20 plus AC comparison rather than consuming a typed attack result. The separate target save already used the creature-save service through `sr29SoloTargetSave`.

**Branch correction:** `sr29SoloStartPlayerGrapple` now creates the attack through `sr11RollAttack(attackBonus,c,e,true)` and resolves it with `sr25ResolveAttackRecord(attack,targetAC)`. The handler uses the typed result's `success` and `critical` metadata rather than a local natural-roll/AC comparator. It retains the free-hand, target-size, and 5-foot reach eligibility gates, Action completion, target's stronger legal Strength/Dexterity save choice, and the existing typed creature-save stage.

**Additional runtime defect fixed:** The target-save result was stored in a local variable named `save`, shadowing the game persistence function `save()` later called by the handler. Renaming the local result to `targetSave` restores the intended persistence call on both hit and miss paths.

**Final-runtime regression coverage:** Fourteen focused R02 assertions exercise the live button/API path and cover ordinary hit/miss, natural 1/20, actual target AC, Advantage against a Restrained target, Disadvantage for a Poisoned attacker, target-save success/resistance and failure/grapple application, automatic failure when the selected Strength/Dexterity ability score is missing, malformed d20 rejection, and the free-hand, size, and reach gates. The tests verify the attack producer runs exactly once on hit and miss, Action completion occurs once, and the target-save stage is reached only after a hit. Full regression #1031 and V18 hardening #1418 both passed against branch commit `1f4e6dd183a79d2e89d0c26a4039af23a2774c73`; the V29 suite reported 488/488 assertions passed.

### V36-R05 — Topple and Cleave mastery follow-ups (corrected on this branch)

**Sources:** `source/SR31_COMBAT_INTERACTIONS.js`, `sr31ApplyWeaponMastery`, `sr31ApplyTopple`, and `sr31ApplyCleave`; the legacy `sr7ApplyMastery` body remains for other mastery cases.  
**Reachability:** V31 invokes the mastery callback after qualifying solo and multiplayer hero attacks. Its V36-R05 correction intercepts Topple and Cleave before the legacy helper's local adjudication; other mastery cases continue through the existing helper.

**Original observed routes:** Topple called legacy `sr5Save` for a Strength save and locally compared the result; Cleave rolled a second d20, compared directly with AC, and applied follow-up damage without a typed attack result.

**Branch correction — Topple:** The attack ability is selected from the weapon's finesse property (otherwise Strength), and the Topple DC is `8 + attack ability modifier + proficiency bonus`. The target now makes a Constitution save through the existing typed creature-save procedure, preserving the target's actual save bonus, missing-ability automatic-failure policy, conditions, and Legendary Resistance handling. Prone is applied only after a failed save.

**Branch correction — Cleave:** The second attack is created by `sr11RollAttack` and adjudicated by `sr25ResolveAttackRecord`. The helper checks that the second creature is within 5 feet of the first target, inside the wielder's reach, and visible. It consumes Advantage/Disadvantage from the shared attack producer, applies weapon damage dice and weapon damage type without a positive ability modifier, respects resistance/immunity and critical dice, and allows only one Cleave follow-up per turn. The Cleave-use flag resets at the start of each solo or multiplayer hero turn.

**Mutation ownership:** The Cleave follow-up is registered as an audited V35 gameplay mutator and runs through the V35 mutation boundary. The d20 scanner classifies the new follow-up attack as a typed path; neither inventory audit has been weakened.

**Final-runtime regression coverage:** Six focused V31 assertions cover Topple's correct DC/CON save boundary and failed-save Prone application, plus Cleave's Advantage selection, typed hit, damage modifier, once-per-turn gate, reach rejection, and turn reset. Full regression #1039 and V18 hardening #1426 passed; V31 reports 24/24 combat-interaction assertions and V29 reports 488/488 condition-engine assertions.



### V36-R06 — Multiplayer single-target spell saves (corrected on this branch)

**Source:** generated runtime's final V13 override of `sr12SpellDamage`, migrated by the reproducible transformation in `tools/build_v18.py`; `sr12CastSpell` routes single-target `saveDamage` and `saveControl` effects through it.  
**Reachability:** The final V13 assignment replaces an earlier implementation; the live single-target damage/control save branch is the active route corrected here. The separate area-control path remains on its existing typed creature-save resolver.

**Original observed route:** The final override rolled a creature save, added the save bonus and Dexterity cover/Dodge Advantage, then compared the total with the DC locally. That bypassed the typed creature-save result and its Legendary Resistance policy.

**Branch correction:** The final override now passes the actual roll record and save modifier (including Dexterity cover) to `sr25ResolveCreatureSavingThrow`. Dexterity Dodge supplies Advantage; the existing V29 creature-save wrapper applies condition-based auto-failure, save modifiers, and Legendary Resistance. Natural 20 has no saving-throw auto-success exception. `saveDamage` still halves damage on a successful save, while `saveControl` applies zero damage/no condition on success and applies its condition only on failure. The attack and area paths are not changed.

**Final-runtime regression coverage:** Three focused cases cover Dodge Advantage with half damage, automatic failure against a paralyzed target despite natural 20/high save bonus, and Legendary Resistance consumption preventing a single-target control condition. Full regression #1046 and V18 hardening #1433 passed. V31 reports 27/27 combat-interaction assertions; V29 reports 488/488 condition-engine assertions.



### V36-R07 — Multiplayer Hide and Flee actions retain inline ability checks

**Source:** generated runtime's V13 `sr12HeroAction` dispatcher.  
**Reachability:** The shared multiplayer combat UI exposes Hide and Flee buttons and routes them to this dispatcher. The later V13.1 wrapper intercepts Grapple, Shove, and escape cases, but Hide and Flee fall through to the older handler. V29's action/condition wrappers do not replace these check calculations.  
**Observed route:** Hide rolls Stealth against a fixed DC; Flee rolls a Dexterity-based check against its fixed DC. Both decide their outcomes locally rather than returning a typed ability-check result. These DCs are game-specific choices and must be documented as such rather than represented as universal 2024 rules.

**Required final-runtime cases:** both results at boundary totals, relevant conditions/automatic failure, skill and ability bonuses, Advantage/Disadvantage policy, action spending, and consistent solo/co-op behavior if a solo counterpart exists.

### V36-R08 — Rogue Cunning Action Hide retains a local Stealth comparison

**Source:** generated runtime's `sr137CunningAction` and its button handler.  
**Reachability:** The Rogue feature UI dispatches to this helper. V29/V35 wrappers gate the feature/action operation, but do not replace the Stealth roll with the canonical ability-check service.  
**Observed route:** The helper rolls Stealth and compares the total against a locally selected DC. It therefore bypasses `sr25ResolveAbilityCheck` / `sr29CanonicalAbilityCheck` even though its resource/action boundary is wrapped.

**Required final-runtime cases:** class/level and use eligibility, bonus-action spending, Stealth modifier, DC selection, condition/visibility policy, Advantage/Disadvantage, and successful/failed Hide state.

### V36-R09 — The current Adventure page still exposes a legacy V8 custom-action form

**Sources:** generated runtime's V8 `customActionForm` / `sr8ResolveIntent` / `sr8RollCheck`; V20–V23 Adventure page composition.  
**Reachability:** The V20 page wrapper preserves the prior Adventure page alongside the newer gameplay panel. V21 and V23 wrap the panel but do not remove the supplementary legacy custom-action form. Its submit handler calls `customAction`, which delegates to `sr8ResolveIntent`; the multiplayer guest route sends `CUSTOM` to the host, which also invokes `customAction`.  
**Observed route:** The main V23 Director form resolves through the V21 canonical check path. The additional legacy form remains separately reachable and uses the older V8 check helper, which treats natural 1 and natural 20 as automatic ability-check failure/success. That differs from the current ordinary ability-check contract.

**Required final-runtime cases:** prove which Adventure form is rendered in solo and co-op, ensure the legacy route either delegates to the same canonical planner or is clearly retired, and assert that ordinary checks do not receive attack-roll natural-1/natural-20 exceptions.

### V36-R10 — V7 exploration/crafting and V5 downtime/social checks use the legacy skill-check adapter

**Sources:** generated runtime's V29 final assignment of `sr7SkillCheck` and `skillCheck`; V7 Exploration/Crafting page handlers; V5 Downtime and Social actions.  
**Reachability:** The Exploration and Crafting views are added to navigation and rendered by the active V7 renderer; multiplayer hosts accept the corresponding `V7_ACTION` messages. V5 Downtime and Social actions are exposed through the active V5 action panel and multiplayer `V5_ACTION` dispatch. These callers reach the V29-replaced `sr7SkillCheck` through `skillCheck`.  
**Observed route:** The V29 replacement now uses total-versus-DC ability-check semantics and applies its condition/Exhaustion handling, so this is not the old natural-1/natural-20 outcome bug. However, it still rolls and returns a legacy-shaped result locally instead of issuing a typed SR25 request/result with provenance.

**Required final-runtime cases:** map every active caller to a named check/ability/DC source; preserve each game's established DC and reward consequence; test condition/Exhaustion/Advantage state exactly once; and route through the typed ability-check contract without changing intended outcomes.

### V36-R11 — Legacy V5 Tactics-page Shove retains an opposed raw d20 contest

**Source:** generated runtime's `sr5TacticsPage`, `sr5ApplyV5Action`, and `sr5TacticalAction`.  
**Reachability:** The Tactics view is exposed by the active V5 navigation/render path. Its action button sends `data-v5="tactic"`; `sr5ApplyV5Action` calls `sr5TacticalAction`. The function remains available alongside the newer V29 solo Shove and V13.1 multiplayer Shove routes.  
**Observed route:** The legacy Shove branch rolls an Athletics total and compares it to a target value derived from the target's Strength modifier; it does not call the typed creature-save procedure used by the newer Shove implementation. The same legacy tactical helper uses `skillCheck` for Hide, which is covered as a typed-metadata gap in R10.

**Required final-runtime cases:** prove whether this page/action should remain supported in the strict 2024 profile; if retained, reconcile its Shove result with the selected creature-save rule and preserve the separate Push/Prone options, eligibility, and action cost. If it is intentionally legacy-only, make that profile boundary explicit and prevent the route from silently applying in the strict profile.

## False positives and paths already reconciled

These are important exclusions: their old source bodies still appear in the generated runtime, but final wrapper order or current dispatch means they are not active discrepancies in the route reviewed.

| Candidate raised during review | Final disposition |
|---|---|
| Dragonborn Breath helper (`sr29DragonbornBreath`) | **Dormant.** Its definition, test exposure, and V35 domain wrapper exist, but no final-runtime UI or feature-dispatch caller was found. Do not call it a live defect. Re-audit if the feature is activated. |
| Retained V29 long-cast concentration helper | **Superseded.** V30 rebinds the callback to `sr30LongCastConcentrationCheck`; the V29 damage wrapper resolves that reassigned function when invoked. The active V30 path caps the DC at 30 and uses the concentration save options. |
| Multiplayer Shove prone / 5-foot push | **Typed route.** The V13.1 dispatcher intercepts both actions and calls the V29 maneuver implementation using the creature-save service. The apparent old-dispatcher no-op is not the final route. |
| Multiplayer Grapple save and player/monster Grapple escape | **Typed route.** The player challenge resolution uses `sr25ResolveCreatureSavingThrow`; player and multiplayer monster escape use the canonical ability-check path. |
| Base solo grid attack (`sr9Attack`) | **Superseded.** V11 replaces the base direct comparator with `sr11HeroAttack`, which uses `sr11RollAttack` and `sr25AttackSuccess`. V29's later action-economy wrapper calls that replacement. |
| Base enemy attack (`sr10EnemyAttack`) | **Superseded for the reviewed solo route.** V11 replaces the base comparator with an attack-roll/typed-decision wrapper; the V18 solo structured monster route also uses `sr18ResolveMonsterAction`. |
| Main V23 Director action form | **Typed route.** The primary form resolves through V21's canonical check, with V29 condition/Exhaustion handling. R09 applies only to the additional legacy V8 form still composed into the page. |

## Required work to close S0.1

1. Finish an exhaustive, caller-by-caller inventory of every recognized and unrecognized d20 producer in the final generated runtime. Include player, monster, companion, spell, feature, opportunity, check, save, contest, death-save, and condition-triggered sources.
2. Trace all legacy entry points still exposed by navigation, panels, forms, class-feature buttons, and multiplayer messages. The current list records confirmed live cases, not proof that no other legacy route remains.
3. For each active route, record its rules profile, mechanic, ability/skill, DC source, modifier sources, advantage state, auto-success/auto-failure policy, rerolls, bonus dice, critical treatment, Legendary Resistance policy, action/resource cost, and result consumer.
4. Add deterministic final-runtime regression scenarios one route at a time. The later V36 branch work now supplies final-runtime coverage for R07–R15 in `tests/solo_realms_v31_combat_interactions_test.cjs`, including live UI/dispatcher/feature paths. The full suite and V18 hardening passed at gameplay head `5ba4505921f0996810ac7c228508dc3cb343745e`. These results are recorded in the current route-disposition section below. The caller inventory still needs a broader semantic sweep beyond the known R01–R15 queue.
5. Keep R03 (dormant) and R04 (superseded) out of the active defect list unless new reachability evidence changes their disposition.
6. Re-run the generated-runtime inventory and its self-test after scanner/document updates. Then run `bash tests/run_v18.sh` and inspect the PR's full regression and hardening checks on the exact branch head.

## Initial S0.1 checkpoint decision (historical snapshot; superseded below)

At the initial source-review checkpoint, only R01/R02 Grapple, R05 Topple/Cleave, and R06 multiplayer single-target spell saves had been corrected. R07–R11 were then the remaining confirmed live bypasses. That statement describes the earlier branch state only; it is not the current disposition.

The current gameplay head now has corrections for the identified R01–R13 routes and tests, while R14 Abjure Foes and R15 multiplayer Shove are verified typed paths. See the current route-disposition table and its CI evidence below. The remaining reason S0.1 is Partial is the broader source inventory: the d20 scanner is a lexical guard, not a semantic call-graph analyzer, and the full active caller sweep has not been proven exhaustive.


## V36 S0.1 reconciliation — gameplay head 5ba4505921f0996810ac7c228508dc3cb343745e

This status supersedes the earlier statements in this document that R07–R11 remain open. It records the audited gameplay state at the branch head above; the subsequent reconciliation commits are documentation-only.

### Current route disposition

| Finding | Current disposition | Evidence / boundary |
|---|---|---|
| R01 — Multiplayer Grapple initiation | **Corrected** | Uses the canonical typed attack-record result for hit and critical state. The live multiplayer hero-action path is exercised by final-runtime regressions. |
| R02 — Solo Grapple initiation | **Corrected** | Uses the shared attack-roll producer and typed attack-record result; preserves eligibility, target save, Action completion, and persistence. |
| R03 — Dragonborn Breath | **Dormant / not a live discrepancy** | No reachable final-runtime feature or UI caller was found. Re-audit if activated. |
| R04 — Legacy long-cast concentration body | **Superseded** | The active callback is rebound to the V30 concentration resolver. |
| R05 — Topple and Cleave mastery follow-ups | **Corrected** | Topple uses the typed creature-save procedure; Cleave uses a typed attack result, range/visibility checks, once-per-turn use, and the damage pipeline. |
| R06 — Multiplayer single-target spell saves | **Corrected** | The final single-target damage/control override uses the typed creature-save procedure, including Dodge Advantage, condition auto-failure, and Legendary Resistance. |
| R07 — Multiplayer Hide and Flee | **Corrected** | Both use the canonical ability-check service. The existing game-defined DCs (Hide 12; Flee 15) and action consequences are preserved; these values are Solo Realms encounter rules, not a replacement for the 2024 typical DC ladder. |
| R08 — Rogue Cunning Action Hide | **Corrected** | Uses the canonical Stealth check while retaining Rogue eligibility, concealment, and Bonus Action gates. Tests cover poisoned Disadvantage and Bonus Action spending. |
| R09 — Supplementary V8 Adventure action form | **Rules bypass corrected; legacy UI retained** | The reachable form now routes its check through the V29 compatibility adapter and typed ability-check resolver. Natural 1 and 20 no longer receive attack-roll automatic-failure/success treatment. The legacy return shape remains for compatibility. |
| R10 — V7/V5 exploration, crafting, downtime, and social checks | **Rules bypass corrected; compatibility adapters retained** | The active skill-check adapter delegates die selection and success to the canonical typed ability-check resolver. Final-runtime tests exercise V7 exploration and V5 Hide, downtime, and social consumers. The legacy wrapper shape remains for existing callers. This does not by itself close the broader per-resolver ruleset/DC provenance audit. |
| R11 — V5 Tactics Shove | **Corrected for the active legacy route** | The V5 dispatcher now delegates to the typed solo Shove save procedure and completes its Action once. This legacy route currently selects the Prone outcome; the newer solo combat controls retain separate Push and Prone options. |
| R12 — Solo initiative companion attacks | **Corrected** | Companion attack rolls use the shared attack producer and typed attack-record result; damage is applied through the common damage adapter. |
| R13 — Monk Flurry and Warlock Eldritch Blast | **Corrected for audited live paths** | The resource-aware class-power override and feature-panel Eldritch Blast path use typed attack records. Critical damage adds dice rather than multiplying flat modifiers. The scope is these identified paths, not every class feature in the game. |
| R14 — Abjure Foes | **Verified typed; no new fix required** | The live feature dispatcher uses the existing typed creature-save service. Final-runtime coverage verifies the Wisdom save, action cost, and Frightened outcome. |
| R15 — Multiplayer Shove | **Verified typed; no new fix required** | The final multiplayer hero-action dispatcher reaches the typed target-save procedure and applies Prone on a failed save. |

### Validation evidence

The current gameplay head passed both required pull-request workflows:

- [Full regression suite — run 1101](https://github.com/daltonjk2001-hub/RPG/actions/runs/46462077168).
- [V18 hardening — run 1488](https://github.com/daltonjk2001-hub/RPG/actions/runs/46462077164).

The full regression runner rebuilds the generated runtime and exercises the V18 compatibility suites plus V20–V35 suites, including the final-runtime V31 interaction tests. The V31 suite now contains focused coverage for R07–R15. These are automated Node-based tests; they do not replace live browser/device, two-device multiplayer, or human campaign validation.

### S0.1 checkpoint decision

**The currently identified R01–R13 live bypasses are corrected on this branch; R14 and R15 are verified as already using typed services. No item in the known R01–R15 queue remains an unaddressed live bypass at this gameplay head.**

**S0.1 nevertheless remains Partial.** The d20 inventory is a lexical/function-scope guard, not a semantic call-graph proof. The broader final-runtime inventory is not yet exhaustive, and allowlisted legacy helpers can still require reachability review. In particular, this checkpoint does not close the separate ruleset/DC provenance and house-rule consumer audits, nor does it establish full class, spell, monster, or 2014 rules parity. Continue the caller sweep and classify any remaining active paths before moving to S0.2–S0.5.


### Latest branch-head CI after the rollback

The rollback commit `c02bfc30943e8d23a9539153d8402b4edb8ea06d` changed documentation only; the gameplay sources and final-runtime R07–R15 tests remained present. On that branch head, the full-regression workflow [run 46511968671](https://github.com/daltonjk2001-hub/RPG/actions/runs/46511968671) and V18-hardening workflow [run 46511968626](https://github.com/daltonjk2001-hub/RPG/actions/runs/46511968626) both passed. The current test file contains final-runtime cases for R07–R15. This confirms the existing gameplay/test state; it does not close the broader semantic caller inventory or replace browser/device, two-device co-op, and human campaign validation.

## Broader generated-runtime caller inventory (V36 S0.1 continuation)

**Pre-Item-4 evidence snapshot:** clean V18 hardening workflow run `46548879996`, job `142306851350`, rebuilt from this branch's canonical source modules on 1 December 2026. The workflow rebuilt `Solo_Realms_V18_Main.html` and `source/solo_realms_v18.js` before running the inventory. The then-current lexical scanner reported **106 source locations across 61 function owners** (the count is locations, not unique semantic call paths). Item 4 subsequently added recognition for raw Math.random 1–20 producers; no updated generated-runtime location count is claimed here because a new V18 build result was not available in this pass. This remains a reproducible locator index, not a proof of reachability.

### Scope and classification rules

- **Active typed:** final route is reachable and its d20 result is consumed by a canonical typed attack/check/save resolver or a dedicated typed procedure.
- **Active legacy / partial:** final route is reachable but at least one adjudication, modifier, exception, or result consumer still lives in legacy code and needs a focused parity audit.
- **Compatibility:** retained adapter/helper can still be called by old content or save data; not a primary modern route.
- **Superseded:** an older body remains embedded in the generated file but a later final assignment/wrapper owns the actual route.
- **Test-only / dormant / non-mechanic:** fixtures, no caller found, or a d20 table used for something other than attack/check/save.

The generated artifact contains historical bodies because V18 is cumulative. A source location inside an old body is not automatically a live route. For each duplicate owner, the final assignment and its dispatch callers take precedence. This inventory therefore records owner locations and the existing review classification together; it does not label every row as a separate defect.

### Scanner location index

| Generated-runtime line | Function owner | Existing review classification |
|---:|---|---|
| 167 | `skillCheck` | final V29 binding delegates to sr29LegacySkillCheck and canonical ability-check service; earlier raw bodies are superseded (V36-R10) |
| 185 | `attackRoll` | superseded generic attack helper |
| 186 | `playerAttack` | superseded player attack path |
| 193 | `enemyTurn` | superseded legacy enemy / companion turn |
| 194 | `enemyTurn` | superseded legacy enemy / companion turn |
| 622 | `usePower` | superseded V17 class-feature d20 paths; retained for save compatibility |
| 627 | `usePower` | superseded V17 class-feature d20 paths; retained for save compatibility |
| 637 | `sr3EnemyStrike` | superseded legacy enemy attack |
| 640 | `enemyTurn` | superseded legacy enemy / companion turn |
| 648 | `sr3DeathSave` | superseded legacy death-save procedure |
| 651 | `sr3DeathSave` | superseded legacy death-save procedure |
| 673 | `skillCheck` | final V29 binding delegates to sr29LegacySkillCheck and canonical ability-check service; earlier raw bodies are superseded (V36-R10) |
| 674 | `skillCheck` | final V29 binding delegates to sr29LegacySkillCheck and canonical ability-check service; earlier raw bodies are superseded (V36-R10) |
| 676 | `skillCheck` | final V29 binding delegates to sr29LegacySkillCheck and canonical ability-check service; earlier raw bodies are superseded (V36-R10) |
| 677 | `skillCheck` | final V29 binding delegates to sr29LegacySkillCheck and canonical ability-check service; earlier raw bodies are superseded (V36-R10) |
| 759 | `skillCheck` | final V29 binding delegates to sr29LegacySkillCheck and canonical ability-check service; earlier raw bodies are superseded (V36-R10) |
| 760 | `skillCheck` | final V29 binding delegates to sr29LegacySkillCheck and canonical ability-check service; earlier raw bodies are superseded (V36-R10) |
| 761 | `skillCheck` | final V29 binding delegates to sr29LegacySkillCheck and canonical ability-check service; earlier raw bodies are superseded (V36-R10) |
| 763 | `skillCheck` | final V29 binding delegates to sr29LegacySkillCheck and canonical ability-check service; earlier raw bodies are superseded (V36-R10) |
| 1107 | `sr4HeroAction` | superseded multiplayer action handler |
| 1132 | `sr4HeroAction` | superseded multiplayer action handler |
| 1135 | `sr4HeroAction` | superseded multiplayer action handler |
| 1149 | `sr4EnemyPhase` | superseded multiplayer enemy / companion phase |
| 1153 | `sr4EnemyPhase` | superseded multiplayer enemy / companion phase |
| 1519 | `srAIApplyDecision` | superseded legacy Director skill-check body; final srAIResolveAction/customAction route to sr8ResolveIntent, and remaining scene-finalization call uses noCheck=true |
| 2048 | `srAIApplyDecision` | superseded legacy Director skill-check body; final srAIResolveAction/customAction route to sr8ResolveIntent, and remaining scene-finalization call uses noCheck=true |
| 2050 | `srAIApplyDecision` | superseded legacy Director skill-check body; final srAIResolveAction/customAction route to sr8ResolveIntent, and remaining scene-finalization call uses noCheck=true |
| 2234 | `sr5Save` | legacy save helper remains for other compatibility handlers; V31 Topple now uses typed sr29SoloTargetSave (V36-R05 corrected) |
| 2262 | `damagePlayer` | superseded V5 concentration wrapper; V7/V30 own final damage events |
| 2269 | `sr5TacticalAction` | legacy V5 Tactics handler remains reachable; final V29 dispatcher intercepts Shove with typed target save and Hide uses typed legacy skill adapter (V36-R11) |
| 2273 | `enemyTurn` | superseded legacy enemy / companion turn |
| 2274 | `enemyTurn` | superseded legacy enemy / companion turn |
| 2278 | `skillCheck` | final V29 binding delegates to sr29LegacySkillCheck and canonical ability-check service; earlier raw bodies are superseded (V36-R10) |
| 2341 | `sr5Save` | legacy save helper remains for other compatibility handlers; V31 Topple now uses typed sr29SoloTargetSave (V36-R05 corrected) |
| 2351 | `playerAttack` | superseded player attack path |
| 2532 | `sr6PlayerAttack` | superseded player weapon mastery path |
| 2539 | `enemyTurn` | superseded legacy enemy / companion turn |
| 2659 | `sr7SkillCheck` | final V29 adapter delegates to sr29LegacySkillCheck with typed result/provenance; earlier V7 body is superseded (V36-R10) |
| 2663 | `sr5Save` | legacy save helper remains for other compatibility handlers; V31 Topple now uses typed sr29SoloTargetSave (V36-R05 corrected) |
| 2665 | `sr7ApplyMastery` | active legacy mastery helper; final V31 callback intercepts Topple and Cleave for typed V36-R05 resolution; other mastery cases still use legacy helper |
| 2669 | `sr7PlayerAttack` | superseded legacy player attack |
| 2684 | `sr7EnemyTurn` | superseded legacy enemy / companion turn |
| 2687 | `sr7EnemyTurn` | superseded legacy enemy / companion turn |
| 2913 | `srAIOfflineChatReply` | Director oracle table roll, not an AC/DC attack/save |
| 3119 | `sr8RollCheck` | final V29 sr8RollCheck adapter delegates to canonical ability-check service; natural 1/20 are not automatic ability-check outcomes (V36-R09) |
| 3412 | `sr9Attack` | base direct comparator superseded by V11 sr11HeroAttack + typed attack decision |
| 3415 | `sr9EnemyPhase` | superseded legacy enemy / companion turn |
| 3417 | `sr9EnemyPhase` | superseded legacy enemy / companion turn |
| 3422 | `usePower` | superseded V17 class-feature d20 paths; retained for save compatibility |
| 3431 | `castSpell` | superseded early spell save handler; final complete spell resolver supersedes it |
| 3486 | `sr10EnemyAttack` | base direct comparator superseded by V11 typed sr10EnemyAttack wrapper |
| 3488 | `sr10CompanionTurn` | active solo initiative companion attack uses sr11RollAttack plus sr25ResolveAttackRecord, typed critical damage dice, and sr12ApplyDamage (V36-R12) |
| 3534 | `sr11HeroAttack` | solo player weapon attack |
| 3536 | `sr10EnemyAttack` | base direct comparator superseded by V11 typed sr10EnemyAttack wrapper |
| 3541 | `sr11RunTests` | test-only d20 fixtures |
| 3945 | `sr12EnemyTurn` | multiplayer monster attack/save |
| 3970 | `sr12MoveHero` | multiplayer movement and opportunity attack |
| 3992 | `sr12HeroAttack` | multiplayer hero weapon attack resolver |
| 4012 | `sr12SpellDamage` | active MP spell resolver; final single-target saveDamage/saveControl override uses sr25ResolveCreatureSavingThrow, preserving Dodge Advantage, cover, condition auto-failure and Legendary Resistance (V36-R06 corrected); attack/area paths retain their own typed handling |
| 4017 | `sr12SpellDamage` | active MP spell resolver; final single-target saveDamage/saveControl override uses sr25ResolveCreatureSavingThrow, preserving Dodge Advantage, cover, condition auto-failure and Legendary Resistance (V36-R06 corrected); attack/area paths retain their own typed handling |
| 4100 | `sr12ClassPower` | active Monk Flurry and Warlock Eldritch Blast attacks use the canonical typed attack record and critical-damage policy (V36-R13) |
| 4109 | `sr12ClassPower` | active Monk Flurry and Warlock Eldritch Blast attacks use the canonical typed attack record and critical-damage policy (V36-R13) |
| 4161 | `sr12HeroAction` | active multiplayer dispatcher; Hide/Flee use canonical ability checks; V29 intercepts Shove through a typed STR/DEX save and Grapple/escape through typed attack/save/check paths (V36-R07/R15) |
| 4162 | `sr12HeroAction` | active multiplayer dispatcher; Hide/Flee use canonical ability checks; V29 intercepts Shove through a typed STR/DEX save and Grapple/escape through typed attack/save/check paths (V36-R07/R15) |
| 4377 | `sr12RunTests` | test-only multiplayer attack fixtures |
| 4759 | `sr13ProcessEnemyGroup` | V29 multiplayer enemy-group wrapper uses canonical ability check for grapple escape; older fallback is superseded on MP route |
| 4777 | `sr131Maneuver` | typed creature save for grapple / shove |
| 4791 | `sr131EscapeGrapple` | legacy V13 escape helper; active V29 multiplayer routes use canonical ability checks |
| 4950 | `sr12SpellDamage` | active MP spell resolver; final single-target saveDamage/saveControl override uses sr25ResolveCreatureSavingThrow, preserving Dodge Advantage, cover, condition auto-failure and Legendary Resistance (V36-R06 corrected); attack/area paths retain their own typed handling |
| 5015 | `sr133HeroSave` | active typed player-versus-monster saving throw |
| 5026 | `sr133RunTests` | test-only attack roll fixtures |
| 5029 | `sr133RunTests` | test-only attack roll fixtures |
| 5032 | `sr133RunTests` | test-only attack roll fixtures |
| 5151 | `sr12ClassPower` | active Monk Flurry and Warlock Eldritch Blast attacks use the canonical typed attack record and critical-damage policy (V36-R13) |
| 5160 | `sr12ClassPower` | active Monk Flurry and Warlock Eldritch Blast attacks use the canonical typed attack record and critical-damage policy (V36-R13) |
| 5282 | `sr12CastSpell` | active multiplayer spell resolution |
| 5334 | `sr135RunTests` | test-only attack roll fixtures |
| 5336 | `sr135RunTests` | test-only attack roll fixtures |
| 5823 | `sr14SavingThrow` | typed player saving throw |
| 5827 | `sr14AbilityCheck` | ability check |
| 5857 | `sr14RunFeature` | active feature dispatcher; Divine Spark and Abjure Foes use existing typed creature-save services (V30); Eldritch Blast uses typed attack records and critical dice (V36-R13); old V14 Abjure comparison is superseded |
| 5868 | `sr14RunFeature` | active feature dispatcher; Divine Spark and Abjure Foes use existing typed creature-save services (V30); Eldritch Blast uses typed attack records and critical dice (V36-R13); old V14 Abjure comparison is superseded |
| 5911 | `sr14CastSpell` | superseded spell attack/save path |
| 5919 | `sr14CastSpell` | superseded spell attack/save path |
| 6110 | `sr14RunTests` | test-only 2024 rules d20 advantage/disadvantage fixtures |
| 6162 | `sr14RunFeature` | active feature dispatcher; Divine Spark and Abjure Foes use existing typed creature-save services (V30); Eldritch Blast uses typed attack records and critical dice (V36-R13); old V14 Abjure comparison is superseded |
| 6165 | `sr14RunFeature` | active feature dispatcher; Divine Spark and Abjure Foes use existing typed creature-save services (V30); Eldritch Blast uses typed attack records and critical dice (V36-R13); old V14 Abjure comparison is superseded |
| 6203 | `sr14CastSpellComplete` | active structured spell attack/save path |
| 6210 | `sr14CastSpellComplete` | active structured spell attack/save path |
| 6260 | `sr14EnemySpecialTurn` | structured monster action attack/save |
| 6470 | `sr14EnemySpecialTurn` | structured monster action attack/save |
| 8037 | `sr18ResolveMonsterAction` | structured monster action attack/save |
| 11937 | `sr29ResolveRepeatSave` | condition repeat saving throw |
| 12976 | `sr29SoloTargetSave` | typed solo Grapple/Shove creature saving throw path |
| 12991 | `sr29SoloStartPlayerGrapple` | active solo Grapple UI route; uses sr11RollAttack plus sr25ResolveAttackRecord for typed hit/critical adjudication (V36-R02 corrected) |
| 13016 | `sr29SoloEscapeGrapple` | solo Athletics or Acrobatics ability check |
| 13215 | `sr29MpStartGrapple` | active multiplayer Grapple route; uses sr11RollAttack plus sr25ResolveAttackRecord for typed hit/critical adjudication (V36-R01 corrected) |
| 13246 | `sr29MpResolveGrappleSave` | multiplayer Grapple saving throw |
| 13269 | `sr29MpEscapeGrapple` | multiplayer Athletics / Acrobatics check |
| 13289 | `sr13ProcessEnemyGroup` | V29 multiplayer enemy-group wrapper uses canonical ability check for grapple escape; older fallback is superseded on MP route |
| 13381 | `sr18ResolveMonsterAction` | structured monster action attack/save |
| 13495 | `sr7EnemySpecial` | legacy named-monster special saving throws, retained for old encounters |
| 15112 | `sr29DragonbornBreath` | dormant helper; no final-runtime UI/dispatcher caller found in V36 S0.1 (revisit when activated) |
| 15304 | `sr29ApplyResurrectionTaxD20Result` | resurrection return penalty d20 mode adjustment |
| 16287 | `sr30ResolveAbjureFoes` | Paladin Abjure Foes typed saving throw |
| 16648 | `sr31ApplyCleave` | active V31 Cleave follow-up attack; condition-aware sr11RollAttack plus sr25ResolveAttackRecord typed adjudication and reach/target checks (V36-R05 corrected) |

### Additional d20 procedures outside the scanner's AC/DC predicate

The 106-location scanner intentionally excludes many d20 consumers that do not perform an ordinary inline AC/DC comparison. These are separately in scope for the broader caller inventory:

| Procedure / owner | Current classification | Required audit boundary |
|---|---|---|
| `startCombat` / solo and multiplayer initiative owners | Active initiative procedure | Dexterity check semantics, Alert/other bonuses, tie policy, surprise, grouping, host ordering, and reset/reconnect behavior |
| `sr29SoloDeathSave`, multiplayer death-save owner, retained `sr3DeathSave` | Active dedicated lifecycle plus superseded legacy body | Natural 1/20, success/failure thresholds, stable/dead transitions, damage while downed, recovery, persistence, and multiplayer authority |
| `sr30ResolveConcentrationCheck`, `sr30LongCastConcentrationCheck` | Active dedicated save procedures | Post-mitigation damage, DC floor, one check per qualifying damage event, War Caster/other exceptions, and pending long-cast interruption |
| `sr29ResolveRepeatSave` | Active condition repeat-save procedure | Start/end timing, save ability/DC provenance, Advantage/Disadvantage, success removal, and save/load persistence |
| `sr29ApplyResurrectionTaxD20Result` | Active special d20 mode adjustment | First/second roll selection, tax state, application timing, and interaction with other rerolls |
| `sr29DragonbornBreath` | Dormant helper; no final UI/dispatcher caller found | Re-audit only when a live feature dispatch is added |
| `srAIOfflineChatReply` | Non-mechanic oracle table | Keep distinct from ability checks; no attack/save/skill adjudication |

## Item 1 — final dispatch to result application traces

**Trace baseline:** branch head `56041b9a4d9506d9e98607d080ba473f8865029f`. These traces follow the canonical source build in `tools/build_v18.py` (V17 base, then V18/V25/V29/V30/V31 and later modules through V35). The committed generated HTML is cumulative and can retain earlier bodies. The route statements below refer to the post-builder runtime: `tools/build_v18.py` applies exact-count migrations to the V17 base before the later version modules are concatenated. This section records dispatch and result application; Item 2 below records the separate reachability dispositions.

| Owner / route family | Final entry point and dispatch | Result consumer and application |
|---|---|---|
| `playerAttack` / `sr9Attack` | The final `playerAttack` binding is dispatched by the ordinary solo combat Attack button and by `sr8ResolveCombatIntent` when the Director interprets an attack intent. | `sr9Attack` rolls `die(20)`, compares the total to AC locally, and directly applies normal/critical weapon damage before advancing the turn. The V18 builder's typed attack replacements cover the V11 `sr11HeroAttack` body, not this final `sr9Attack` route. This is a reachable solo attack bypass. |
| `usePower` / `sr12ClassPower` | The solo combat page's Class Ability button reaches the final `usePower` wrapper; multiplayer Class Ability reaches `sr12HeroAction('power')` and `sr12ClassPower`. | The builder migrates the live legacy Monk Flurry comparisons in the solo `usePower` body to `sr25ResolveAttackTotal`. The multiplayer Monk Flurry and Warlock Eldritch Blast paths use typed attack records. This older UI/control remains reachable, but its identified d20 attack comparisons are typed in the built runtime. |
| `skillCheck`, `sr7SkillCheck`, `sr8RollCheck`, `sr29LegacySkillCheck` | V7 Exploration/Crafting and V5 Downtime/Social forms enter through their page/action handlers; the V8 Director form and `customAction` enter through `sr8ResolveIntent`. Multiplayer legacy V5/V7 actions and Director `CUSTOM` messages reach the corresponding host handlers. Final skill adapters call `sr29LegacySkillCheck` / `sr29CanonicalAbilityCheck`. | The canonical ability-check resolver adjudicates total versus DC and returns the legacy `ok/d/total/bonus` shape where old consumers need it. The V7/V5 consumer then applies its game outcome (reward, progress, craft/social consequence); the Director applies its success/failure branch, narrative consequence, time advancement, and save/render. |
| `sr5TacticalAction` | The V5 Tactics page emits `data-v5` actions; the delegated `[data-v5]` click handler invokes `sr5ApplyV5Action`, which calls `sr5TacticalAction`. | The V29 wrapper intercepts the V5 Shove action and sends it to `sr29SoloShove('prone')`; the target's Strength/Dexterity save is resolved by the creature-save procedure, then Prone is applied on failure and the action is spent. Hide uses the canonical legacy skill adapter. Other V5 tactical actions apply their state flags/conditions in the tactical handler and save/render. |
| `sr5Save`, `sr7CastSpell`, legacy `castSpell` | The retained V5 Spellbook cast button enters through `sr5ApplyV5Action('cast-spell')`; its `sr5CastSpell` binding is reassigned to `sr7CastSpell`. The general `castSpell` fallback also retains the pre-SRD legacy caster for non-SRD-2024 spell names. | The legacy V7 spell body calls `sr5Save` for spell save effects. The returned save result decides half/full damage or whether a condition is applied; the consumer then changes the target's HP/condition state and logs the spell outcome. This is the result-application chain for the retained compatibility spell route, distinct from the structured SRD 5.2.1 route below. |
| `sr14CastSpell`, `sr14CastSpellComplete` | The current spellbook adds SRD 5.2.1 learn/prepare controls; prepared spell casting is dispatched through `castSpell` (solo) or `sr12CastSpell` from the multiplayer `sr12HeroAction('spell')` path. The final aliases route SRD52 names to `sr14CastSpellComplete`; the older `sr14CastSpell` body is superseded. | `tools/build_v18.py` rewrites the structured spell resolver's save-target result through `sr25ResolveCreatureSavingThrow` and its spell-attack result through `sr25AttackSuccess` before the later wrappers are appended. The resolver consumes those results to apply damage, half/no damage, conditions, debuffs, healing, and other spell effects. Solo targets receive HP/state changes directly; multiplayer creature damage flows through `sr12ApplyDamage` / the shared damage adapters. V29/V30/V18 wrappers then apply long-cast, damage-watch, concentration, and effect handling. |
| `sr12SpellDamage`, `sr135SpellAreaTargets` | Legacy multiplayer spells arrive from the combat UI as a `COMBAT` spell action, are accepted by the host combat handler, and pass through `sr12HeroAction` to `sr12CastSpell` / the multiplayer spell resolver. Area resolution uses `sr135SpellAreaTargets` to build the per-creature target list. | The V36-R06 final single-target saveDamage/saveControl path calls `sr25ResolveCreatureSavingThrow`, retaining Dodge Advantage, cover, condition auto-failure, and Legendary Resistance. The save outcome is consumed by damage/control application through `sr12ApplyDamage` and condition mutation. Attack and area branches use their own resolution paths and apply effects per selected target. The target-list helper itself supplies targets; the spell resolver owns the d20 result and application. |
| `sr10EnemyAttack`, `sr10EnemyTurn`, `sr18MonsterTurnSolo`, `sr18ResolveMonsterAction` | Solo combat starts through `startCombat`, which builds initiative and enters `sr10ProcessToHero`. Enemy initiative entries reach `sr10EnemyTurn`; the V18 wrapper diverts stat-block enemies to `sr18MonsterTurnSolo` and its structured action chooser. Non-stat-block enemies continue through the V11 `sr10EnemyAttack` wrapper when in range. | The structured monster resolver uses `sr133HeroSave` for save actions and `sr25ResolveAttackRecord` for attack actions. Failed saves apply damage and parsed conditions; successful saves apply the action's half/no-damage rule. Attack hits apply critical dice, damage, and parsed effects. Damage is applied through `sr18MonsterApplyDamage` to the solo player damage path. The non-stat-block attack route uses `sr11RollAttack` plus the canonical attack-success policy, then calls `damagePlayer`; SR30 applies the qualifying concentration check after mitigation. |
| `sr10CompanionTurn` | `sr10BuildOrder` adds living companions to solo initiative. When the initiative loop reaches a companion entry, `sr10ProcessToHero` calls `sr10CompanionTurn`. The builder explicitly replaces the older raw comparator body before emitting the runtime. | The built replacement obtains an attack roll through `sr11RollAttack`, resolves it with `sr25ResolveAttackRecord`, rolls normal/critical damage dice, and applies damage through `sr12ApplyDamage` to the selected enemy. This is a builder substitution; reading the unmodified V17 body alone would incorrectly show the retired direct comparison and direct HP subtraction. |
| `playerAttack`, `sr9Attack`, `sr11HeroAttack`, `sr12HeroAttack`, `sr31ApplyWeaponMastery`, `sr31ApplyTopple`, `sr31ApplyCleave`, `sr7ApplyMastery` | The final solo `playerAttack` binding sends the ordinary combat button and Director attack intent to `sr9Attack`; it does not call `sr11HeroAttack`. Multiplayer attacks enter through the host-validated `COMBAT` action and `sr12HeroAction('attack')`. V31 wraps `sr12HeroAttack` for the live multiplayer route; its `sr11HeroAttack` wrapper is not reached by the final solo button route. | The live multiplayer wrapper reads the attack result and dispatches Topple to the typed creature-save routine; Cleave checks a second adjacent/reachable/visible target and resolves a typed follow-up attack. Other mastery effects fall back to `sr7ApplyMastery`; its old Topple d20 branch is bypassed by the V31 Topple interception. The V31 solo wrapper exists but has no final production UI/host caller in the current solo attack chain. |
| `sr12HeroAction`, `sr12MoveHero`, multiplayer attack/power owners | The multiplayer combat controls produce `COMBAT` messages; host validation and `sr12HandleCombat` dispatch to `sr12HeroAction`. Its move/attack/power branches call `sr12MoveHero`, `sr12HeroAttack`, or `sr12ClassPower`. Guests send the same action packet to the host rather than mutating shared combat state locally. | Movement updates the hero position and resolves opportunity attacks before committing movement; the attack is adjudicated and damage flows to `sr12DamageHero`. `sr12ClassPower` applies Monk Flurry and Warlock Eldritch Blast attack records per attack/beam, with critical damage dice, then sends damage through `sr12ApplyDamage`. Successful host actions are broadcast, saved, and rendered. |
| `sr12EnemyTurn`, `sr13ProcessEnemyGroup`, `sr14EnemySpecialTurn`, `sr18ResolveMonsterAction` | The multiplayer initiative processor dispatches both individual `enemy` entries and grouped `enemy-group` entries. V18 routes individual stat-block enemies through `sr18ResolveMonsterAction`. For non-stat-block individual enemies it falls back through the prior V14/V13 turn chain; grouped enemies go through the V29 `sr13ProcessEnemyGroup` wrapper, which captured the prior `sr12EnemyTurn` before V18 replaced that top-level owner. | These are active compatibility fallbacks, not proof that V18 owns every multiplayer monster turn. The build script patches the captured V13 attack comparison to `sr25AttackSuccess`; save actions call `sr133HeroSave`, which SR25 wraps with `sr25ResolveCreatureSavingThrow`. V29 handles a grappled enemy's escape with the canonical ability-check service. The old V14 `sr14EnemySpecialTurn` is not reached by the final stat-block path: V18 handles those enemies first, and the V14 helper rejects non-stat-block enemies. |
| `sr7EnemySpecial`, `sr13ProcessEnemyGroup`, `sr131Maneuver`, `sr131EscapeGrapple` | V29 wraps the multiplayer enemy-group dispatcher to process grappled enemies' escapes. Solo Grapple/Shove controls use dedicated V29 UI handlers. Multiplayer Grapple and Shove controls enter through `sr12HeroAction`; V29 intercepts `grapple`, `shove` (Prone), and `escape-grapple`, but the separate `shove-push` option falls through to `sr131Maneuver`. | The V29 routes use typed attack/save/check services and apply grapple/prone state, action costs, challenge records, and broadcasts. The retained `sr131Maneuver` Shove-Push branch is a compatibility path, but the builder rewrites its d20-versus-DC save into `sr25ResolveCreatureSavingThrow`; it is not a raw local save comparison. `sr131EscapeGrapple` is superseded by the V29 Athletics/Acrobatics route. The old `sr7EnemySpecial` wrapper is not reached by the final V10/V18 initiative owners. |
| `sr14RunFeature`, `sr30ResolveAbjureFoes`, `sr133HeroSave`, `sr14SavingThrow`, `sr14AbilityCheck` | Solo class-feature buttons use the `data-action="sr14-feature"` listener. Multiplayer feature use is sent as a `COMBAT` feature message and re-enters through host validation and `sr12HeroAction`. The feature dispatcher selects the class feature; the V30 wrapper intercepts Abjure Foes and Indomitable. | Abjure Foes calls `sr30ResolveAbjureFoes`, which makes the typed creature saving throw, applies Frightened to failures, spends the resource/action, and saves/renders/broadcasts the result. Divine Spark and Eldritch Blast use their dedicated save/attack result consumers. `sr14SavingThrow` is also the CON-save adapter used by concentration; `sr133HeroSave` is the player-save adapter used by structured monster saves. Their result records flow back to the feature, monster, or concentration consumer that applies the consequence. |
| `sr29SoloStartPlayerGrapple`, `sr29SoloEscapeGrapple`, `sr29MpStartGrapple`, `sr29MpResolveGrappleSave`, `sr29MpEscapeGrapple` | Solo controls are appended to `combatPage` and handled by the dedicated `sr29-grapple`, `sr29-shove-*`, and `sr29-escape-grapple` click listener. Multiplayer controls emit Grapple/Escape/Grapple-save `COMBAT` packets; the host routes them through `sr12HeroAction` or the target-save handler. | Solo initiation uses `sr11RollAttack` and `sr25ResolveAttackRecord`, then the target's selected STR/DEX save is adjudicated by `sr29SoloTargetSave`; the action result is committed to grapple/prone state. Solo escape uses `sr29CanonicalAbilityCheck` and applies the outcome through `sr29EscapeGrapple`. Multiplayer initiation and escape use the corresponding typed attack/check/save services, create or clear challenge/condition records, spend the action, then broadcast/save/render. |
| `sr29ResolveRepeatSave`, `sr29ProcessRepeatSaves` | The condition module defines the repeat-save resolver and processor. The processor selects condition instances whose configured trigger matches and prevents duplicate attempts with a trigger key. | The resolver calls `sr25ResolveCreatureSavingThrow`; a successful repeat save removes the configured condition instance and ends the associated concentration only when no targets for that spell remain. A source search of the canonical modules/build path found the processor definition but no production caller invoking `sr29ProcessRepeatSaves`; the route trace therefore currently terminates at the helper rather than a UI/turn/damage dispatch. No runtime behavior is inferred from the helper's existence alone. |
| `sr30ResolveConcentrationCheck`, `sr30LongCastConcentrationCheck` | The V30 wrappers on solo `damagePlayer` and multiplayer `sr12DamageHero` calculate post-mitigation damage after the underlying damage adapter. The long-cast callback is rebound to `sr30LongCastConcentrationCheck`. | When qualifying damage is applied to a concentrating character, the resolver makes a CON save at the capped DC based on half the relevant post-mitigation damage. Failure clears concentration; on a pending long cast it also interrupts the cast. The damage adapters then return their damage result to the combat caller. |
| `sr29ApplyResurrectionTaxD20Result` | The resurrection-tax wrapper is applied around the canonical ability-check entry, legacy ability-check/save adapters, `sr133HeroSave`, and `sr11RollAttack`. It is therefore entered by whichever active check/save/attack consumer calls those wrapped producers for a character carrying the tax. | It adjusts the returned roll record to apply the tax's Disadvantage interaction, recomputes the total/success against the result DC, and returns that adjusted record to the original caller. The caller—not the tax helper—then applies attack damage, save effect, or check consequence. The long-rest recovery path separately reduces the stored penalty. |
| `sr29SoloDeathSave`, `sr12DeathSave`, legacy `sr3DeathSave` | The builder replaces the solo initiative loop's downed-hero turn-start call with `sr29SoloDeathSave`. The multiplayer downed combat panel exposes the death-save action; host validation routes it through `sr12HeroAction('death-save')` to `sr12DeathSave`. The older solo `roll-death-save` button handler still points to `sr3DeathSave` in the V17 base. | The V29 solo procedure updates successes/failures, nat-1/nat-20 outcomes, unconscious/stable/dead state, timestamps, and scene/save state. The V29 multiplayer wrapper adds stable-recovery timing/death metadata around the prior multiplayer save result; the hero-action handler advances the turn and broadcasts state. The older manual button's `sr3DeathSave` body also mutates the death-save counters/HP/combat scene directly. Thus the source trace exposes both the V18 turn-start route and the retained manual legacy handler; their final relationship is intentionally left for item 2. |

### Item 1 trace findings and boundaries

- The companion attack body in raw V17 source is not the body that the V18 builder emits. The builder replaces it with `sr11RollAttack` → `sr25ResolveAttackRecord` → critical-dice handling → `sr12ApplyDamage`.
- Solo downed-turn processing is also changed by the builder: it invokes `sr29SoloDeathSave` at the downed hero's initiative turn. The V17 manual `roll-death-save` click handler still references `sr3DeathSave`; both source routes are recorded above so their relationship is not silently assumed.
- The `sr29ProcessRepeatSaves` helper is defined and its result application is present inside the helper, but no production invocation was found while following the canonical module sources. That trace currently ends at the definition.
- The generated runtime contains superseded bodies and the V35 domain layer wraps selected mutators for audit/provenance; those wrappers are not substitutes for the actual gameplay consumer and do not change the result paths described above.
- This section completes **item 1 only**: route dispatch-to-result application traces are documented. Final reachability labels for every retained legacy route, route-level tests/explicit classification evidence, scanner expansion, and S0.1 closure are not claimed here.

## Item 2 — final reachability dispositions

**Classification baseline:** final source/build state at branch head `6e182052025cf5ef437a6052bcaceff1aa01c2bb`. “Active typed” means a production UI, Director, initiative, or host route reaches the owner and the actual built d20 outcome is adjudicated by an SR25 resolver or a dedicated procedure. “Active compatibility” means a legacy UI/message/adapter remains reachable, but its built d20 result is still routed through the typed service. “Active legacy bypass” means a production route still rolls and adjudicates its own d20 result without the shared resolver. “Superseded” means an earlier body is retained but no final production dispatch reaches that body. “Dormant/test-only” means no production dispatch was found (test hooks or old event code may remain). The scanner's 106 rows are source locations, not 106 distinct gameplay routes.

### Active production and compatibility owners

| Owner / route | Final disposition | Reachability evidence and result path |
|---|---|---|
| `playerAttack` → `sr9Attack` | **Active legacy bypass** | The final solo `playerAttack` assignment calls `sr9Attack` during combat. The normal Attack button dispatches `playerAttack`; `sr8ResolveCombatIntent` also calls it for Director attack intents. `sr9Attack` still does `die(20)` and a local natural-1/20 plus total-versus-AC comparison, then directly applies weapon damage and critical dice. The V18 build's `attack_checks` migrations target the V11 `sr11HeroAttack` forms and do not replace this `sr9Attack` comparator. **This is a confirmed live solo attack bypass.** |
| `sr5Save` → `sr7CastSpell` / V5 spellbook cast | **Active legacy bypass** | The current spellbook retains the V5 `data-v5="cast-spell"` controls. The delegated V5 click handler calls `sr5ApplyV5Action`, which calls `sr5CastSpell`; the final V5 compatibility binding routes that to `sr7CastSpell`. The spell body calls `sr5Save` for saving-throw spells, then uses its returned success flag to determine damage/condition effects. The V18 build patches the multiplayer and structured spell save expressions, but does not replace the `sr5Save` implementation used by this V5 spell route. **This is a confirmed live legacy spell-save bypass.** |
| `skillCheck`, `sr7SkillCheck`, `sr8RollCheck`, `sr29LegacySkillCheck`, `sr14AbilityCheck` | **Active typed / compatibility adapter** | V7/V5 forms and the V8 Director action form remain reachable. Final V29 skill adapters feed `sr29CanonicalAbilityCheck`; it uses `sr14AbilityCheck` to select the die result, then adjudicates the selected result with `sr25ResolveAbilityCheck`. Legacy callers retain their old return shapes, but the final success result is typed. R09/R10 remain corrected. |
| `sr5TacticalAction` | **Active compatibility route; typed d20 consumers** | The V5 Tactics page and `[data-v5]` listener remain in the navigation/action chain. V29 intercepts its Shove action into the V29 target-save procedure; Hide uses the V29 legacy skill adapter. Other tactical actions apply state/conditions without an inline d20 adjudication. |
| `sr131Maneuver` | **Active compatibility route; typed save** | The multiplayer “Shove 5 ft” (`shove-push`) control still falls through to the older V13 `sr131Maneuver` handler. The separate “Shove prone” action is intercepted by V29. The build script's `saving_throw_checks` migration replaces the older `die(20) + save bonus >= DC` expression in `sr131Maneuver` with `sr25ResolveCreatureSavingThrow`; the push route is reachable but not a live raw-save bypass. |
| `sr12HeroAction`, `sr12MoveHero`, `sr12HeroAttack` | **Active typed multiplayer dispatch** | Host-validated `COMBAT` messages and the multiplayer combat controls reach `sr12HeroAction`. Its movement/attack branches call `sr12MoveHero` and `sr12HeroAttack`; opportunity attacks and damage are applied through the shared attack/damage path. V31 wraps the live multiplayer hero-attack function. |
| `sr12ClassPower` | **Active typed multiplayer dispatch** | Multiplayer Class Ability routes through `sr12HeroAction('power')`. The live Monk Flurry and Warlock Eldritch Blast loops use `sr11RollAttack` / `sr25ResolveAttackRecord`, critical-dice handling, and the common damage adapter (R13). |
| `usePower` | **Active compatibility control; built d20 branch typed** | The solo combat page retains its Class Ability button and the final `usePower` wrapper still dispatches it. The builder migrates the solo Monk Flurry d20-versus-AC comparison to `sr25ResolveAttackTotal`; the earlier V17 usePower bodies in the scanner index are superseded. |
| `sr10EnemyAttack`, `sr10EnemyTurn`, `sr18MonsterTurnSolo`, `sr18ResolveMonsterAction` | **Active typed solo monster dispatch** | Solo initiative reaches the V10 turn loop. V18 sends stat-block enemies to `sr18MonsterTurnSolo` / `sr18ResolveMonsterAction`; non-stat-block enemies use the V11 `sr10EnemyAttack` wrapper. The built hit/save decisions use SR25 attack/save services; results flow to damage and condition application. |
| `sr10CompanionTurn` | **Active typed solo companion dispatch** | Solo initiative includes living companions. The builder replaces the raw companion total comparison with `sr11RollAttack` plus `sr25ResolveAttackRecord`, then sends normal/critical damage through `sr12ApplyDamage`. |
| `sr12EnemyTurn`, `sr13ProcessEnemyGroup` | **Active multiplayer compatibility dispatch; typed d20 resolution** | V13 initiative emits both individual `enemy` and grouped `enemy-group` entries. V18 owns individual stat-block turns, but V29's group wrapper retains a captured earlier `sr12EnemyTurn` for ungrappled group members, and non-stat-block individual turns can fall back to the earlier chain. The V18 builder patches the captured attack comparator to `sr25AttackSuccess`; its save calls use `sr133HeroSave`, which SR25 wraps with `sr25ResolveCreatureSavingThrow`. Grappled group enemies use the V29 canonical ability-check route. The older dispatch survives, but its identified d20 decisions are typed in the built runtime. |
| `sr12SpellDamage`, `sr135SpellAreaTargets` | **Active compatibility spell route; typed result decisions** | Legacy multiplayer spell names can still arrive through the combat host handler and `sr12CastSpell`. The builder routes the single-target and area save expressions through `sr25ResolveCreatureSavingThrow`, and legacy spell attack decisions through `sr25AttackSuccess`. `sr135SpellAreaTargets` selects area targets; it does not adjudicate a d20 itself. |
| `sr14CastSpellComplete` | **Active structured spell route; typed result decisions** | SRD 5.2.1 spells reach the final complete resolver through the `castSpell` / `sr12CastSpell` aliases. The V18 builder rewrites the resolver's save-target expression to `sr25ResolveCreatureSavingThrow` and its spell-attack expression to `sr25AttackSuccess`; the resolver then applies the resulting damage/condition/healing state. The older `sr14CastSpell` body is superseded. |
| `sr14RunFeature`, `sr30ResolveAbjureFoes`, `sr31ApplyCleave`, `sr31ApplyWeaponMastery` | **Active typed feature/mastery routes where dispatched** | Solo and multiplayer feature panels reach the final feature dispatcher; Abjure Foes uses the typed creature-save service. V31's multiplayer `sr12HeroAttack` wrapper applies Topple/Cleave through typed save/attack procedures and sends other mastery effects through the legacy mastery helper. |
| `sr7ApplyMastery` | **Active compatibility fallback; Topple d20 branch superseded** | V31's active multiplayer mastery wrapper intercepts Topple and Cleave before falling back to `sr7ApplyMastery` for other mastery effects. The old Topple save code inside `sr7ApplyMastery` is not the final Topple route; the remaining mastery cases do not use that d20 branch. |
| `sr133HeroSave`, `sr14SavingThrow` | **Active typed save adapters** | SR25 wraps `sr133HeroSave` with `sr25ResolveCreatureSavingThrow` and normalizes `sr14SavingThrow` results through `sr25NormalizeLegacyD20Result`. Structured monster saves use the former; V30 concentration checks use the latter, with V30 effect/Indomitable enhancements layered around it. |
| `sr29SoloTargetSave`, `sr29SoloStartPlayerGrapple`, `sr29SoloEscapeGrapple`, `sr29MpStartGrapple`, `sr29MpResolveGrappleSave`, `sr29MpEscapeGrapple` | **Active typed Grapple/Shove routes** | Dedicated solo click handlers and multiplayer `COMBAT` messages reach the V29 attack/save/check routines. The services apply grapple/prone state, challenge records, action use, logging, and persistence/broadcast. |
| `sr29ApplyResurrectionTaxD20Result` | **Active compatibility modifier** | V29 wraps legacy saving-throw/hero-save adapters and applies the resurrection caster-tax Disadvantage/result adjustment before the original caller applies its consequence. It is a modifier to an active result, not a separate UI route. |
| `sr30ResolveConcentrationCheck`, `sr30LongCastConcentrationCheck` | **Active dedicated save procedures** | V30 wraps solo `damagePlayer` and multiplayer `sr12DamageHero` after mitigation; qualifying damage calls the concentration resolver, and the long-cast callback is rebound to the V30 procedure. It uses the SR25-normalized `sr14SavingThrow` adapter and clears concentration/interrupts long casts on failure. |
| `sr29SoloDeathSave`, `sr12DeathSave` | **Active dedicated death-save lifecycles** | The builder changes the solo downed initiative turn to `sr29SoloDeathSave`. Multiplayer downed UI/host actions reach `sr12DeathSave`, with V29 stability/death metadata around the prior result. These are dedicated procedures, not ordinary saving throws. |
| `sr29ResolveRepeatSave`, `sr29ProcessRepeatSaves` | **Dormant helper; no production dispatch found** | The processor and typed resolver are defined and result application exists inside the processor, but searches of the canonical build modules found no production caller that invokes `sr29ProcessRepeatSaves`. Do not treat the helper definition as a live combat route. |
| `sr29DragonbornBreath` | **Dormant helper** | The helper/test exposure exists, but no final feature-panel, UI, or host-dispatch caller was found. Revisit only if Dragonborn Breath is connected to a production feature route. |

### Superseded, dormant, test-only, and non-mechanic owners

| Owner(s) | Final disposition | Evidence / reason |
|---|---|---|
| `attackRoll`, earlier `playerAttack` body, `enemyTurn`, `sr3EnemyStrike`, `sr4HeroAction`, `sr4EnemyPhase`, `sr6PlayerAttack`, `sr7PlayerAttack`, `sr7EnemyTurn`, `sr9EnemyPhase` | **Superseded** | Earlier version bodies are retained in the cumulative source, but final click/host/initiative dispatch goes through V9/V10/V11/V13/V18/V29/V31 owners as mapped above. The exception is the final solo `playerAttack` binding, which dispatches to the separately classified active `sr9Attack` function. |
| Earlier `castSpell` body and `sr14CastSpell` | **Superseded bodies; final cast dispatcher active** | The old V5/V9/V14 spell bodies are not the final body for SRD52 spell names. The final aliases route supported modern spell names to `sr14CastSpellComplete`; compatibility names may still delegate to the prior legacy caster as described above. |
| `damagePlayer` old V5 concentration wrapper | **Superseded body; final damage adapter active** | The old inline concentration body is removed/replaced by the build and V30 damage-event wrapper. The active damage owner is a consumer/dispatcher; its concentration result is applied by the dedicated V30 path. |
| `sr131EscapeGrapple` | **Superseded** | The final solo and multiplayer Escape controls route through V29 canonical ability checks and `sr29EscapeGrapple`; the old V13 function is retained as the predecessor captured by the V29 wrapper chain, not the production user-action route. |
| `sr14EnemySpecialTurn` | **Superseded** | V18 handles stat-block monster turns before the V14 wrapper can run. Its non-stat-block guard returns false, while the grouped-enemy compatibility path uses the captured V13 enemy-turn function and does not call this helper. |
| `sr7EnemySpecial` | **Dormant / superseded** | Its only production caller was the older `sr7EnemyTurn` flow. Final solo initiative and the V18 monster wrapper no longer dispatch through `sr7EnemyTurn`; the V29 wrapper on `sr7EnemySpecial` therefore has no production caller. |
| `sr3DeathSave` | **Dormant old manual handler** | The old click-switch case remains in the V17 base, but the final V9+ combat-page renderer no longer emits its `roll-death-save` button; solo turn-start saves use the builder-rebound `sr29SoloDeathSave`. |
| `sr11HeroAttack` and its solo V31 wrapper | **Test/helper-only in the final solo UI** | The final basic solo Attack control calls `playerAttack` → `sr9Attack`, not `sr11HeroAttack`. The V31 wrapper and its tests/hooks do not establish a production UI caller for the solo route. Multiplayer uses `sr12HeroAttack` instead. |
| `sr11RunTests`, `sr12RunTests`, `sr133RunTests`, `sr135RunTests`, `sr14RunTests` | **Test-only** | Their d20 sites are fixtures/assertions, not user combat/check/save dispatch. |
| `srAIApplyDecision` | **Superseded** | The active Director dispatch is `sr8ResolveIntent` / `sr8ResolveCombatIntent`; the remaining scene-finalization invocation uses `noCheck=true`, so the old local skill-check body is not reached as a production d20 route. |
| `srAIOfflineChatReply` | **Non-mechanic** | Its d20 table is a narrative oracle and does not adjudicate attack rolls, ability checks, saving throws, or contests. |

### Item 2 findings and boundary

- The 106 scanner locations have been classified by their final owner/dispatch role rather than treated as 106 independent gameplay routes.
- Two reachable bypasses remain outside the already-addressed R01–R15 discrepancy table: **the solo Attack route `playerAttack` → `sr9Attack`**, and **the retained V5 spell-save route `sr7CastSpell` → `sr5Save`**. This Item 2 pass classifies them; it does not repair them.
- Several older-looking owners are reachable compatibility paths, but the V18 build migrates their d20 adjudication before later modules capture them. In particular, the grouped/non-stat-block multiplayer enemy fallback, multiplayer Shove-Push, solo Monk Flurry, and structured spell resolver use SR25 attack/check/save adjudication in the built runtime.
- The V31 `sr11HeroAttack` solo wrapper is not reached by the final basic solo Attack control. Do not treat its presence or test exposure as proof of production reachability; the final solo path is `sr9Attack`.
- The existing R01–R15 table remains accurate for the specific audited fixes/typed routes; the R15 typed path includes the legacy Shove-Push branch after the build-time SR25 save migration.
- **At the Item 2 checkpoint, Item 3 and Item 4 were still outstanding.** Item 3 is now completed in the evidence register linked below; Item 4 (scanner expansion) remains unstarted. This historical Item 2 statement does not authorize moving to S0.2.

### Current inventory conclusion

- The 106 lexical hits are now enumerated by generated-runtime line and owner, rather than treated as a count-only scanner result.
- The known R01–R15 discrepancy queue remains resolved/verified as previously documented; R03 is dormant and R04 superseded.
- Item 1 dispatch-to-result traces and Item 2 final reachability dispositions are now documented above. Two reachable legacy bypasses remain identified; Item 2 classifies them but does not repair them.
- The scanner is still lexical and recognizes only its configured d20 producer patterns plus an AC/DC context/comparison in the same function. It can miss aliases, helper-returned results, callback/arrow-function ownership, indirect calls, and non-AC/DC procedures. The inventory is therefore **broader and enumerated, but not yet exhaustive semantic call-graph closure**.
- Item 3 route-classification evidence is complete (see the register below). Item 4's scanner expansion is recorded in the section added after the Item 3 register.

## Item 3 — route classification evidence register (complete)

The route-by-route test references and explicit final-source/build/dispatch evidence for every Item 2 classification are consolidated in [V36_S0_1_ROUTE_CLASSIFICATION_EVIDENCE.md](V36_S0_1_ROUTE_CLASSIFICATION_EVIDENCE.md).

This includes the two still-live compatibility bypasses, active typed and compatibility paths, the dormant repeat-save and Dragonborn helpers, the superseded legacy handlers, test-only owners, and the non-mechanic oracle table. The register distinguishes helper-level tests from production dispatch proof and does not misrepresent the two bypasses as fixed.

**Item 3 was complete at this checkpoint.** No gameplay source, generated runtime, regression test, or scanner code was changed for that evidence pass. The existing tests cited in the register were the evidence available then. Item 4 was intentionally unstarted at that time and is documented below. S0.1 remains Partial; do not proceed to S0.2–S0.5 on the basis of Item 3 alone.


## Item 4 — d20 producer-form scanner expansion

**Disposition:** Scanner implementation and self-test expansion committed. The full regression workflow rebuilt the generated runtime and passed the expanded scanner; it reported **111 source locations across 65 function owners**. The separate V18 hardening workflow was cancelled, so no separate hardening result is claimed.

### Newly identified producer forms

A source-layer sweep found direct Math.random d20 expressions that were outside the scanner's original producer list:

| Source owner | Source location | Producer form | Final-route classification |
|---|---:|---|---|
| sr20ResolvePlayerAction | source/SR20_GAMEPLAY_ENGINE.js:183–184 | Two Math.floor(Math.random()*20)+1 calls for normal and second/Advantage-Disadvantage dice | The V20 function body is superseded. The Adventure action form remains live, but V21 rebinds the action entry to sr21ResolvePlayerAction; V29 rebinds its check helper to the typed V29 ability-check implementation. |
| sr21CanonicalCheck | source/SR21_PLAYTEST_HARDENING.js:218 | Math.floor(Math.random()*20)+1 fallback | Superseded fallback body. V29 rebinds sr21CanonicalCheck to sr29CanonicalAbilityCheck. |
| sr25ResolveCreatureSavingThrow | source/SR29_CONDITION_ENGINE.js:805 | Math.floor(Math.random()*20)+1 second die when Restrained imposes Disadvantage on a Dexterity save | Active V29 typed-save wrapper. It adds the second die, then delegates the full roll list to the previous typed creature-save resolver. |
| sr29CanonicalAbilityCheck | source/SR29_CONDITION_ENGINE.js:963 | Math.floor(Math.random()*20)+1 fallback | Active V29 canonical ability-check adapter. The selected roll is passed to sr25ResolveAbilityCheck when available. |

These are five producer locations across four function owners. The two V20 calls are separate locations in one superseded body. They are scanner inventory entries, not five new confirmed live discrepancies.

### Scanner and allowlist changes

- Expanded ROLL to recognize the observed Math.floor(Math.random() * 20) + 1 form, including whitespace, reversed multiplication order, and the equivalent leading-1 + arrangement; also covered the Math.ceil(Math.random() * 20) variant.
- Added explicit owner classifications for the superseded sr20ResolvePlayerAction body and the superseded V21 sr21CanonicalCheck fallback.
- Clarified that sr25ResolveCreatureSavingThrow and sr29CanonicalAbilityCheck are active typed wrappers/adapters even though they contain direct fallback/second-die generation.
- Corrected the scanner ledger: the final solo playerAttack binding dispatches to sr9Attack, and sr9Attack is the active local AC-comparison bypass. Earlier playerAttack bodies are historical; sr11HeroAttack is not the final solo basic Attack route.
- Made the sr5Save allowlist entry explicitly identify the second live bypass: V5 Spellbook → sr7CastSpell still uses the legacy save result for damage/condition application.

### Regression guard

The scanner's existing --self-test now checks:
- existing die(20) allowlist behavior and rejection of an unclassified owner;
- raw Math.floor(Math.random() * 20) + 1, reversed multiplication/offset ordering, and Math.ceil(Math.random() * 20);
- exclusion of a non-d20 Math.floor(Math.random() * 6) + 1 expression.

No separate runner wiring was necessary: tests/run_v18.sh already invokes python3 tools/audit_d20_inventory.py --self-test, and tools/build_v18.py invokes the scanner with --check against the complete combined runtime before build completion.

### Verification boundary and completion

The full regression workflow completed successfully: run 1148 (https://github.com/daltonjk2001-hub/RPG/actions/runs/46562962166). Its reproducible build ran the scanner against the complete assembled runtime and reported 111 attack/save-like d20 source locations across 65 owners; the --check completed without an unclassified-owner failure. The workflow also passed the AS-08 semantic inventory guard and expanded --self-test, which reported that the die(20), raw Math.random 1–20 forms, allowlist handling, and non-d20 exclusion were distinguished. The V29 condition suite passed 488/488 assertions; the full workflow ended successfully.

The separate V18 hardening workflow run 1535 (https://github.com/daltonjk2001-hub/RPG/actions/runs/46562962172) was cancelled, so no independent hardening-workflow pass is claimed. The full regression workflow nevertheless ran the reproducible build and every regression suite successfully. The scanner remains a lexical guard, not semantic call-graph proof; the 111/65 inventory is a locator count, not 111 distinct live routes.

No gameplay behavior, generated runtime, or application UI was changed. **Item 4's scanner expansion is implemented; S0.1 remains Partial.** Do not continue to S0.2–S0.5 on this item alone.
