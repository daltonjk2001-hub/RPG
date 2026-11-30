# V36 — S0.1 Active Rules Discrepancy Inventory

**Status:** Source-review checkpoint; S0.1 is still partial.  
**Branch:** `v36/s0-1-rules-authority-audit`  
**Audit baseline:** `main` at `826fe5c82bd4f12da06b317d3777e3cdb1734a93`; V33–V35 integration merge `a4f128e6477039f9ac22e16b9560e7f5a76a9c40`.  
**Scope:** Identify current d20/check/save/attack rule owners and candidate paths that do not use the canonical typed service. No gameplay source was changed.

This checkpoint follows V33–V35 integration. The transaction and typed-command architecture provides a boundary around many legacy handlers; it does not by itself prove that every handler uses the correct rules resolver. The purpose here is to keep those two questions separate.

## Method and evidence boundary

Reviewed the canonical build assembly in `tools/build_v18.py`, the generated-runtime d20 inventory guard in `tools/audit_d20_inventory.py`, the V25 rules contract, V26/V27 attack and save migrations, V29 condition/grapple/death-save modules, V30 attack/save repair, V31 combat interactions, and the V34/V35 active inventories.

The build assembles the rules modules in a fixed order and runs the d20 inventory guard against the combined runtime before generating the release. The guard identifies recognized d20 producers inside named function scopes and fails on unclassified owners. Its allowlist is a review classification—not proof that an owner is reachable, semantically correct, or routed through a typed resolver. It is lexical, not a complete JavaScript call-graph or data-flow analysis.

This is a source audit, not a local test run. I did not execute `tests/run_v18.sh` or the browser/mobile multiplayer flows in this checkpoint. Existing test evidence remains linked from the V25–V31 audit documents and the V35 architecture notes.

## Rules authority map

| Mechanic | Current authority | Caller responsibilities that remain outside the resolver |
|---|---|---|
| Ability checks | `sr25ResolveAbilityCheck`; the primary Director/player path is `sr21CanonicalCheck`, replaced by `sr29CanonicalAbilityCheck` for condition and Exhaustion handling | Skill selection, proficiency/expertise, DC selection, no-roll decisions, contests/group checks, narrative consequences |
| Ordinary saving throws | `sr25ResolveSavingThrow` and `sr25ResolveCreatureSavingThrow`; player-facing `sr14SavingThrow` and hero-vs-monster `sr133HeroSave` are compatibility adapters | Save ability/DC parsing, effect-specific Advantage/Disadvantage, target eligibility, Legendary Resistance opt-in, effect/damage application |
| Attack rolls | `sr25ResolveAttack`, `sr25ResolveAttackRecord`, `sr25ResolveAttackTotal`; compatibility helpers `sr25AttackSuccess` and `sr25AttackTotalSuccess` | Roll production and modifiers, Advantage/Disadvantage sources, range/reach/cover/LOS, target selection, action/reaction cost, critical damage and effects |
| Death saving throws | Dedicated V29 solo/multiplayer death-save lifecycle; intentionally not an ordinary save | Downed/stable/dead state, natural-1/natural-20 special handling, successes/failures, damage while downed, recovery |
| Concentration | V30 `sr30ResolveConcentrationCheck` and its save adapter path; long-cast interruption has an additional pending-cast owner | Damage-taken basis, mitigation/Guard/temporary HP ordering, exactly-once triggering, long-cast interruption and logging |
| Initiative | Existing solo and multiplayer initiative/turn owners | Tie rules, turn reset, actor identity, multiplayer authority and reconnect behavior |

The strict profile is `dnd-2024-srd-5.2.1`. `solo-realms-v24-enhanced` remains a separate compatibility profile and is not a faithful 2014 rules profile.

## Active route inventory

| Route family | Current owner/path | Rules routing observed | S0.1 disposition |
|---|---|---|---|
| Director/player ability check | `sr23ResolvePlayerAction` → `sr21ResolvePlayerAction` → `sr21CanonicalCheck` / `sr29CanonicalAbilityCheck` | Final check uses `sr25ResolveAbilityCheck`; V29 adds condition/Exhaustion handling | Typed final resolution present; contests, group checks and feature-specific check exceptions remain partial |
| Solo player weapon attack | `sr11HeroAttack` and generated V25 attack-comparison migrations | Known shared-roll comparison is rewritten to `sr25AttackSuccess` | Typed decision present for inventoried expression; inherited and alternate paths still require reachability proof |
| Multiplayer player weapon attack | `sr12HeroAttack` / `sr12HeroAction` | V25 typed hit decision; V31 combines supported roll modifiers before die selection; V34 command boundary covers the named attack/action routes | Typed decision present; exact modifier/action/reaction matrix remains partial |
| Solo legacy monster attack | `sr10EnemyAttack` and V11 roll wrapper | Known active comparison is part of generated V25 migration; V30/V31 add critical and interaction handling | Inventoried path; remaining alternate special/legacy handlers need trace |
| Multiplayer monster attack | `sr12EnemyTurn` and opportunity-attack movement routes | V25 attack result and critical marker flow into damage owner | Typed decision present for audited forms; verify every special/turn wrapper |
| Structured stat-block monster action | `sr18ResolveMonsterAction`, `sr18MonsterTurnSolo`, multiplayer turn wrappers | Attacks use `sr25ResolveAttackRecord`; save actions call `sr133HeroSave` with parsed DC and explicit options | Typed attack/save path present; action-specific effects and Legendary Resistance policy remain caller-owned |
| Player spell attacks | `sr12SpellDamage`, `sr14CastSpell`, `sr14CastSpellComplete` | V26/build migrations use the typed attack resolver for the inventoried AC comparisons | Main named paths typed; retained legacy spell branches and feature-specific critical effects need complete reachability coverage |
| Opportunity attacks | `sr12MoveHero`, multiplayer enemy-turn and player-reaction paths | Typed attack decisions are present in audited comparisons | Reaction availability and action sequencing remain distributed; cross-mode matrix partial |
| Companion and direct-total attacks | Ten V26 direct-total expressions; `sr10CompanionTurn` plus retained compatibility owners | `sr25ResolveAttackTotal` returns the typed success/critical record | Migrated expressions are guarded; not every historical direct-die helper is proven unreachable |
| Ordinary spell/feature saves | Seven V27 exact-count save migrations; V18 save adapter; V29 repeat-save code | Creature-target saves use `sr25ResolveCreatureSavingThrow`; hero saves use `sr133HeroSave` | Named routes typed; each new feature must declare the proper creature/player adapter and Legendary Resistance policy |
| Grapple/shove | `sr29SoloTargetSave`, `sr29MpResolveGrappleSave`, `sr29MpMonsterAction`, solo/multiplayer grapple initiators | Grapple resistance saves use the creature-save resolver; monster attacks in the grapple adapter use the attack-record resolver | Two Unarmed Strike initiation paths below require explicit typed-attack reconciliation |
| Death saves | `sr29SoloDeathSave`, `sr12DeathSave` and V29 multiplayer/death lifecycle | Dedicated specialized procedure | Intentionally separate from ordinary saves; preserve its special natural-1/natural-20 rules |

## S0.1 findings

### V36-R01 — Multiplayer grapple Unarmed Strike bypasses the typed attack result

**Source:** `source/SR29_GRAPPLE_GAMEPLAY.js`, `sr29MpStartGrapple` (around lines 315–335).  
**Reachability evidence:** V35 explicitly wraps this function as `combat.grapple.start`; it is also exposed as the multiplayer grapple-start test API.  
**Observed behavior:** It produces a roll with `sr11RollAttack`, calculates target AC, then decides hit/miss with an inline `attack.r === 20 || (attack.r !== 1 && attack.total >= targetAC)` comparison. It does not consume `sr25ResolveAttackRecord` or a typed attack result.

The inline expression currently preserves the basic natural-1/natural-20 hit rule, so this is not a claim that every grapple attempt currently returns the wrong hit result. The gap is that this attack bypasses the common typed result/critical metadata contract used by the other attack paths. Future attack exceptions, provenance, or critical-result consumers can diverge here.

**Checkpoint disposition:** Confirmed typed-resolver bypass in a V35-wrapped gameplay operation; gameplay behavior unchanged. Add a final-runtime seeded case for natural 1, natural 20, ordinary hit/miss, action cost, and result metadata before correcting the path.

### V36-R02 — Solo grapple Unarmed Strike retains a manual attack comparator

**Source:** `source/SR29_GRAPPLE_GAMEPLAY.js`, `sr29SoloStartPlayerGrapple` (around lines 109–130).  
**Observed behavior:** It obtains a numeric die from `sr7RollD20`, adds Strength/proficiency, and applies an inline natural-1/natural-20 plus AC comparison. It does not use the V25 typed attack record.

The function is present in the final assembled source, but this pass did not establish its live UI call site or final reachability with the same confidence as the multiplayer route. Do not classify it as an active defect solely from its definition.

**Checkpoint disposition:** Retained direct-roll candidate; reachability and parity with the multiplayer grapple path must be established before changing it.

### V36-R03 — Dragonborn Breath uses the player save adapter for enemy targets

**Source:** `source/SR29_DEATH_SAVES.js`, `sr29DragonbornBreath` (around lines 361–405).  
**Reachability evidence:** V35 wraps this function as `class-feature.dragonborn-breath`.  
**Observed behavior:** For each affected enemy, it calls `sr14SavingThrow(target, 'DEX', dc)`. The dedicated creature-save service is `sr25ResolveCreatureSavingThrow`; that service accepts the target creature, its save ability/bonus, the DC, and an explicit `useLegendaryResistance` policy.

The current source review does not prove whether the `sr14SavingThrow` compatibility path supplies every monster save bonus/feature exception expected for this target type, and the call does not explicitly opt into Legendary Resistance. This should be checked against the selected feature rules and the target's stat-block save data rather than assumed correct.

**Checkpoint disposition:** Confirmed adapter-family mismatch/candidate omission in a V35-wrapped feature; exact gameplay impact is unverified. Add seeded tests for monster save proficiency/explicit save bonuses, missing ability scores, condition auto-failure, and Legendary Resistance policy before changing the handler.

### V36-R04 — Retained long-cast concentration helper still needs a reachability classification

**Sources:** `source/SR29_DEATH_SAVES.js`, `sr29LongCastConcentrationCheck`; `source/SR30_ATTACK_SAVE_REPAIR.js`, `sr30ResolveConcentrationCheck` and `sr30LongCastConcentrationCheck`.  
**Observed behavior:** The retained V29 helper calculates `Math.max(10, floor(damage / 2))` and calls `sr14SavingThrow`; the V30 helper routes through the concentration owner that caps the DC at 30 and applies the V30 save options. The source review did not establish which helper is reached by every damage/long-cast event in the final runtime.

**Checkpoint disposition:** Not a confirmed defect. Trace all callers and prove exactly one concentration save per damage event before promoting or changing this path. The V30 AS-03 repair remains recorded as merged; this note is about retained-helper reachability, not a reversal of that disposition.

## Work still open after this checkpoint

1. Complete caller-by-caller reachability through the final wrapper order for every player, monster, companion, spell, class-feature, opportunity-attack and condition-triggered d20 path.
2. Reconcile V36-R01 and R03 with the canonical typed attack/creature-save services; prove or retire R02 and R04.
3. Map each feature's explicit automatic success/failure, reroll, minimum die, bonus die, Advantage/Disadvantage, and Legendary Resistance policy.
4. Add failing final-runtime scenarios before any gameplay corrections; retain separate assertions for solo, multiplayer, monster, companion and spell paths.
5. Keep contests, group checks, passive scores, death-save edge cases, and long-cast concentration in their own rule families; do not collapse them into ordinary d20 checks/saves.

## S0.1 checkpoint decision

**S0.1 is not closed.** The shared typed resolvers and many named callers are present, but V36-R01 and V36-R03 need reconciliation, while V36-R02 and V36-R04 still need reachability proof. No gameplay source was changed in this pass. Stop here before S0.2–S0.5 and before any gameplay-code modification.
