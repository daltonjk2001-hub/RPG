# V36 — S0.1 Active Rules Discrepancy Inventory

**Status:** Partial source-audit checkpoint; confirmed live bypasses are recorded, but S0.1 is not closed.  
**Branch:** `v36/s0-1-rules-authority-audit`  
**Audit baseline:** `main` at `826fe5c82bd4f12da06b317d3777e3cdb1734a93`; V33–V35 integration merge `a4f128e6477039f9ac22e16b9560e7f5a76a9c40`.  
**Scope:** Trace final-runtime d20/check/save/attack paths, distinguish live routes from retained helpers, and classify callers that bypass the typed rules services. The identified R01–R13 live bypasses have typed-resolution corrections and final-runtime coverage; R14 and R15 are verified typed routes. No known R01–R15 discrepancy remains unresolved. R03 remains dormant and R04 remains superseded; S0.1 remains Partial because the broader caller inventory is not exhaustive.

This checkpoint extends the initial V36 source review. V33–V35 add transaction, typed-command, and domain-operation boundaries; those boundaries do not automatically convert every wrapped legacy handler into a typed rules-resolution path.

## Method and evidence boundary

Reviewed the generated runtime assembled from `tools/build_v18.py`, the V25 rules contract, the V26/V27 attack and save migrations, V29 condition/grapple/death-save modules, V30 attack/save repair, V31 combat interactions, V34 typed commands, V35 domain wrappers, and the corresponding test entry points. For candidate helpers, the audit followed the final function assignment, wrapper order, UI event route, and multiplayer host dispatch where applicable.

The generated-build scanner in `tools/audit_d20_inventory.py` is a **lexical guard**, not a semantic call-graph analyzer. It recognizes selected d20 producers inside a function scope that also contains AC/DC context and a comparison. Its allowlist documents review classifications; an allowlisted function may still be an active bypass, and a scanner hit may be a superseded helper. It does not prove reachability, data flow, correct rules semantics, or completeness. It can also miss d20 APIs and comparison forms outside its current pattern set.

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
