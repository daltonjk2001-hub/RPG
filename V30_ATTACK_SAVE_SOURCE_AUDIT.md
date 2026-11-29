# V30 — Attack and Saving-Throw Source Audit

**Audit date:** 28 November 2026  
**Repository baseline:** `main` at `922d029e07a54734456a6395e82077306ab8c5cc`  
**Gameplay-source baseline:** V29.78, `a47660ea9555165b2d70fd10230188b94a9fe7a1`  
**Rules profile under audit:** `dnd-2024-srd-5.2.1`  
**Status:** Source inventory completed for the paths listed below; defects and unclosed coverage are recorded. Runtime code has not yet been changed.

---

## 1. Executive result

The V25 typed d20 contract is a sound foundation, and the generated runtime already routes the principal player, monster, spell, and opportunity attack paths through its attack resolver. The ordinary-save migration also covers seven named legacy target-save expressions. The V29 condition engine adds the important STR/DEX automatic-failure conditions, Exhaustion penalties, and Restrained Dexterity-save Disadvantage to its canonical creature-save path.

That is not yet end-to-end parity. This source audit found the following active issues:

| ID | Priority | Finding | Impact |
|---|---|---|---|
| AS-01 | P1 | Parry can be spent against a natural-20 attack | A monster can consume its reaction and produce a misleading “turned aside” log even though the attack remains a hit and critical |
| AS-02 | P1 | Abjure Foes bypasses the typed creature-save service | Wrong save bonus and missing save exceptions/resources can change which creatures resist |
| AS-03 | P1 | Concentration checks are inconsistent and can be rolled twice | Solo and multiplayer use different save calculations; the solo monster-action damage path can make a second save after a successful first save |
| AS-04 | P1 | Indomitable is exposed but its reroll is not consumed | The feature spends a use and sets a flag, but no active save resolver reads the flag |
| AS-05 | P1 | Resilient save proficiency is not included in the active hero-save adapters | A character who selected Resilient may not receive the proficiency bonus on active monster-effect or concentration saves |
| AS-06 | P1 | Parsed monster-action DC is not passed into the hero-save resolver | When an action's printed DC differs from the creature-level `saveDC`, the returned success flag can conflict with the action DC |
| AS-07 | P2 | Direct-total attack adapter exposes only a Boolean at migrated call sites | The 10 migrated callers can apply natural-1/20 hit outcomes, but cannot inspect the typed critical result to apply a source-specific critical-damage policy |
| AS-08 | P1 | Build/test inventory guards prove known text migrations, not complete semantic discovery | New or differently shaped d20 comparisons can be added without necessarily tripping the current exact-string inventory |
| AS-09 | P2 | Some final-save wrappers expose inconsistent option forwarding | Explicit DC and future save options must survive every wrapper in the chain; new callers risk depending on a narrower legacy signature |

**No gameplay code or test expectations were modified during this source-audit pass.** The next implementation pass should add failing regression tests for each P1 defect before changing behavior.

---

## 2. Resolution contract verified

The canonical rules service is `source/SR25_RULES_CONTRACT.js`.

| Mechanic | Natural 1 | Natural 20 | Current owner |
|---|---|---|---|
| Attack roll | Automatic miss | Automatic hit and critical hit | `sr25ResolveAttack`, `sr25ResolveAttackRecord`, `sr25AttackSuccess` |
| Ordinary saving throw | No general automatic failure | No general automatic success | `sr25ResolveSavingThrow` and creature/hero adapters |
| Ability check | No general automatic failure | No general automatic success | `sr25ResolveAbilityCheck` / typed d20 resolver |
| Death saving throw | Two failures | Regain 1 HP | Dedicated death-save procedure; deliberately not the ordinary save service |

The important distinction is present in the typed resolver. A failure to use that resolver at a feature call site can therefore change an otherwise correct result.

Relevant implementation:
- `source/SR25_RULES_CONTRACT.js`: typed d20 resolver, approximately lines 220–288.
- `source/SR25_RULES_CONTRACT.js`: creature-save resolver, lines 426–445.
- `source/SR25_RULES_CONTRACT.js`: attack-record and direct-total adapters, lines 460–485.
- `source/SR29_CONDITION_ENGINE.js`: condition-based save rules, lines 272–276 and 795–818.
- `source/SR29_CONDITION_ENGINE.js`: hero-save condition and Exhaustion wrapper, lines 1011–1021.

The condition engine's four-condition STR/DEX failure matrix is present: Paralyzed, Petrified, Stunned, and Unconscious. It also subtracts 2 per Exhaustion level and applies Restrained's Dexterity-save Disadvantage, cancelling Advantage as appropriate. These effects are verified on the canonical creature-save path; they are not proof that every legacy feature uses that path.

---

## 3. Attack call-site inventory

### 3.1 Active attack routes

| Route | Source/owner | Current resolution | Audit status |
|---|---|---|---|
| Solo player weapon attacks | V11 `sr11HeroAttack` and its final wrappers in `source/solo_realms_v17.js` | Shared V11 roll record; generated build rewrites the hit comparison to `sr25AttackSuccess` | Typed hit decision is wired; attack-mode and damage matrix still need broader end-to-end coverage |
| Multiplayer player weapon attacks | `sr12HeroAttack` / `sr12HeroAction` | Shared attack roll and generated V25 comparison | Typed hit decision is wired; verify the final co-op route and all modifiers under seeded tests |
| Solo legacy enemy turns | `sr10EnemyAttack` and V11 roll wrapper | Known comparison form migrated by `tools/build_v18.py` | Typed hit decision is wired for the guarded expression |
| Multiplayer legacy enemy turns | `sr12EnemyTurn` | Dedicated build rewrite records typed hit and critical marker before damage | Typed hit decision is wired; downed/critical damage remains a separate owner |
| Structured stat-block monster actions | `sr18ResolveMonsterAction`, `sr18MonsterTurnSolo`, multiplayer `sr12EnemyTurn` wrapper | `sr25ResolveAttackRecord` at `source/SR18_SYSTEMS_LAYER.js` around line 399 | Typed result is used directly |
| Player spell attacks | V17 structured spell paths, rewritten by `tools/build_v18.py` | `sr25AttackSuccess`; later V29 condition-critical integration adds source-aware extra dice | Main path is typed; individual spell and critical-damage coverage remains partial |
| Monster opportunity attacks | V11/V13 movement path and V18 wrappers | Known attack comparison migrated; critical marker is carried to damage | Typed hit decision is wired; reaction/action sequencing needs end-to-end matrix |
| Player opportunity attacks | Multiplayer movement/reaction path | Uses the shared player attack resolver | Typed path is present; verify exact final wrapper and reaction spend in seeded scenarios |
| Companion and direct-die feature attacks | Ten exact expressions in V26 builder migration | `sr25AttackTotalSuccess` | Hit/miss semantics are adapted; critical-damage result is not exposed to these Boolean callers |

### 3.2 What the build currently guarantees

`tools/build_v18.py` uses explicit expected occurrence counts:

- The shared-roll V26 migration covers 13 known attack-vs-AC comparisons: 12 expressions in the general five-pattern list (lines 254–260) plus the separately handled multiplayer monster-turn path (around lines 204–213).
- Ten direct-total companion/class-feature comparisons are migrated in the direct-die list (lines 363–391).
- The generated-runtime V25 tests assert the expected number of adapter references and the absence of several known old expression strings.

This is useful fail-closed protection for expressions already inventoried. It is not a parser-level inventory of every attack-like calculation in the source. The exact-string guard only sees the precise text shapes it lists. A new comparison with a different variable name, helper, line structure, or inline conditional can evade those guards.

### 3.3 Direct-total critical-result limitation

`sr25ResolveAttackTotal` returns the full typed record, including whether the d20 was a critical. `sr25AttackTotalSuccess` reduces that record to `true/false`. The ten V26 direct-total migration sites use the Boolean adapter.

Consequences:
- Natural 1/20 hit/miss outcomes are protected at those sites.
- Those callers cannot use the adapter result to decide whether weapon/damage dice receive critical extra dice.
- The V26 notes already identify companion critical bonus-damage dice as open. Do not mark all companion attacks fully complete until each live caller's damage model and critical policy are audited.

This is a partial-completeness finding, not a claim that every one of the ten expressions is currently reachable. The old monolith contains multiple historical combat loops; final reachability must be established per function before changing it.

---

## 4. Saving-throw call-site inventory

### 4.1 Active save routes

| Route | Source/owner | Current resolution | Audit status |
|---|---|---|---|
| Hero saves against monster effects | `sr133HeroSave` in V17, wrapped by V25 and V29 | V25 sends selected d20 result(s), bonus, cover and DC through the creature-save contract; V29 adds condition/Exhaustion adjustments | Canonical path is present; Resilient and explicit per-action DC propagation are gaps |
| Player-facing `sr14SavingThrow` | V17 legacy save adapter, then V18/V25/V29 wrappers | Typed result normalization plus V18 active-effect save bonuses | Current use is concentrated in Constitution concentration/long-cast checks; keep wrapper option forwarding consistent |
| Ordinary target saves in legacy spell/features | Seven exact replacements in `tools/build_v18.py`, lines 393–419 | `sr25ResolveCreatureSavingThrow` | Named paths are migrated |
| Grapple/shove target resistance | `sr131Maneuver` | Creature-save adapter | Typed path is included in the seven-site migration |
| Area/control spell saves | `sr12CastSpell` / spell resolution paths | Creature-save adapter | Typed path is included; feature-specific effect handling stays in caller |
| Structured and completed spell save effects | `sr14CastSpell`, `sr14CastSpellComplete` save-target closures | Creature-save adapter | Typed path is included; source/target/effect integration remains partial |
| Save-damage spells and cover/Dodge | `sr12SpellDamage` | Creature-save adapter with cover and Dexterity Dodge inputs | Typed path is included |
| Turn Undead | `sr14RunFeature` | Creature-save adapter with Legendary Resistance enabled | Typed path is included |
| Divine Spark (harm option) | `sr14RunFeature` | Creature-save adapter; uses creature save bonus and Legendary Resistance | Typed path is included |
| Monster stat-block action saves against heroes | `sr18ResolveMonsterAction` | Calls `sr133HeroSave` then applies damage/conditions | Uses the hero adapter, but parsed action DC is not reliably supplied |
| Repeat saves to end conditions | V29 condition engine | `sr25ResolveCreatureSavingThrow` | Canonical creature-save path is used |
| Death saves | Dedicated V13/V29 death-save lifecycle | Dedicated natural-1/20 and three-success/three-failure behavior | Correctly remains outside ordinary saves |
| Concentration after damage | Solo `damagePlayer`; multiplayer `sr12DamageHero`; V29 long-cast wrapper | Multiple separate legacy calculations / wrapper hooks | Not unified; see AS-03 |

### 4.2 Seven known ordinary-save migrations

The build's exact-string migration list currently handles these seven expressions:

1. Grapple/shove resistance.
2. Area `saveControl` spell resolution.
3. Legacy structured spell save-target closure.
4. Completed structured spell save-target closure.
5. Save-damage spell comparison, including its cover/Dodge inputs.
6. Turn Undead Wisdom save.
7. Divine Spark Constitution save.

The list does **not** include Abjure Foes. The final multiplayer weapon-mastery Topple helper looked like another candidate during the raw-source scan, but its wrapper is superseded by the final `sr4HeroAction → sr12HeroAction` router; it is not recorded as an active save bypass.

### 4.3 Specialized saves and choices

- Death saving throws must remain specialized. The V27 test verifies natural 20 restores 1 HP, natural 1 adds two failures, and the dedicated procedure does not route through the ordinary creature-save resolver.
- Voluntary failure is supported by the V28 service setter/queued choice, but the player-facing save prompt/button remains unimplemented as documented in `V28_SPECIAL_SAVING_THROWS.md`.
- Legendary Resistance is supported at selected creature-save call sites and should not be silently assumed for every future feature. Each hostile effect must declare whether the target can spend it.
- Indomitable is not equivalent to Legendary Resistance; it is a player feature with its own reroll and level-based bonus contract.

---

## 5. Confirmed findings

### AS-01 — Parry reaction can be spent against a natural 20

**Priority:** P1  
**Source:** `source/SR18_SYSTEMS_LAYER.js`, lines 195–205.

The active `sr11RollAttack` wrapper checks a target's Parry reaction when the attack is melee, the target can use a reaction, and `out.r !== 1`. It does not exclude `out.r === 20`. If the modified total is within the target's old AC plus the Parry bonus, it subtracts the bonus, spends the reaction, and logs that the blow was turned aside.

The later typed attack-record resolver correctly restores the natural-20 automatic hit/critical result. That leaves a contradictory result: the monster spent its reaction and logged a successful parry, but the attack still hits and critically hits.

**Required correction:** A natural 20 must not be eligible for this AC-raising Parry conversion. Add a final-wrapper regression that seeds a natural 20, a Parry-capable target, and a total within the Parry threshold; assert hit/critical remains true and the target's reaction is not consumed.

### AS-02 — Abjure Foes bypasses the typed save service

**Priority:** P1  
**Source:** `source/solo_realms_v17.js`, feature definition around line 6109 and active `sr14RunFeature` handler around line 6120; build migration list `tools/build_v18.py` lines 393–419.

The active Paladin feature rolls a Wisdom d20 and adds only the target's Wisdom ability modifier. It compares that total directly with the feature DC. It does not use `sr25ResolveCreatureSavingThrow` or the creature's normal save bonus.

This bypass omits or risks omitting:
- monster Wisdom saving-throw proficiency / explicit save bonuses;
- missing-ability automatic failure;
- V29 Exhaustion and relevant condition handling;
- the explicitly selected Legendary Resistance policy;
- consistent typed result reporting.

The feature's targeting/effect handling also needs a separate rules check: the current code uses every living solo combat enemy, or living multiplayer enemies within 30 feet. The 2024 feature targets a number of visible creatures equal to the Paladin's Charisma modifier (minimum one) within 60 feet. On a failed save, the target is Frightened for up to 1 minute or until it takes damage; while Frightened this way, it can do only one of the following on its turns: move, take an action, or take a Bonus Action. The current handler neither enforces the target limit/range/visibility nor implements that additional turn restriction. Do not import the Dazed condition from earlier playtest wording into the final 2024 rules profile.

**Required correction:** Build the valid target list according to the selected rules profile, then resolve each target's Wisdom save through the typed creature-save service. Spend the Magic action and Channel Divinity use exactly once. On a failed save, apply Frightened for up to 1 minute, end it early when the target takes damage, and enforce the feature-specific turn restriction after any allowed Legendary Resistance choice.

### AS-03 — Concentration save behavior is inconsistent; one solo path can roll twice

**Priority:** P1  
**Sources:** `source/solo_realms_v17.js` around lines 3907–3913 and 2620; `source/SR18_SYSTEMS_LAYER.js` around line 246; `source/SR29_DEATH_SAVES.js` around lines 1179–1190 and 1269–1292.

The current paths do not share a single concentration-save contract:

- The multiplayer hero-damage routine calculates a concentration DC with a 10 minimum but caps it at 30, then rolls only d20 + Constitution modifier. It does not use the full saving-throw proficiency, Resilient, Exhaustion, or V18 active-effect path.
- The final solo `damagePlayer` path measures `actual` as the reduction in current HP after the base damage routine has already consumed Guard and Temporary HP. It therefore lowers the concentration DC by the Temporary HP absorbed and skips the check entirely when Temporary HP absorbs all damage. It also adds a flat +2 for War Caster instead of Advantage, and its DC calculation has no maximum of 30.
- The V18 monster-action damage helper calls `damagePlayer` and then, if concentration remains active, calls `sr14SavingThrow` again. When the first solo check succeeds, the caster can therefore be asked to make a second concentration save for the same damage event. When the first check fails and clears concentration, the second check is skipped.
- The V29 long-cast wrapper adds a further concentration hook only while a pending long cast exists. It is a separate interruption feature and should not be mistaken for a complete shared concentration implementation.

These differences create solo/co-op parity gaps and make the result depend on which damage helper applied the hit. The multiplayer DC cap of 30 matches the 2024 rules. The solo path is the one that can incorrectly produce a DC above 30, and it treats Temporary HP as if it reduced the damage taken for this check.

**Required correction:** Define one concentration check request/result and one owner for each damage event. Calculate the damage taken after applicable damage reduction/resistance but before Temporary HP absorbs it; Temporary HP does not erase the concentration save trigger or reduce that save's DC. Apply `DC = min(30, max(10, floor(damageTaken / 2)))`, and route the Constitution save through the same feature-aware save contract as other saves. For the 2024 profile, War Caster grants Advantage on Constitution saves to maintain Concentration; it is not a flat +2. Verify Resilient proficiency, class proficiency, Exhaustion, active effects, Guard/reduction treatment, and repeated separate damage events. Ensure the normal concentration check occurs exactly once; keep long-cast interruption as a caller of that same service rather than a second independent roll.

### AS-04 — Indomitable activation flag is never consumed

**Priority:** P1  
**Source:** `source/solo_realms_v17.js`, lines around 6119, 6130 and 6321.

The feature handler spends an Indomitable use and sets `c.indomitableReady = true`. The turn-start handler clears that flag. The source inventory contains no active saving-throw resolver that reads or consumes `indomitableReady`. The feature therefore presents itself as preparing a failed-save reroll, but the live hero-save paths do not perform that reroll.

**Required correction:** Integrate Indomitable into the canonical hero-save decision flow. Preserve the original failed result, ask/resolve the reroll exactly once, apply the Fighter-level bonus specified by the selected rules profile, consume the resource only when the feature is actually used, and expose both rolls and final total in the result/log. Add coverage for success on the original roll, failure followed by successful reroll, failure followed by failed reroll, exhausted uses, and save/load.

### AS-05 — Resilient proficiency is stored but not used by active hero-save routes

**Priority:** P1  
**Source:** `source/solo_realms_v17.js`, Resilient selection around line 2187; `sr133HeroSave` around lines 4965–4977; `sr14SavingThrow` around lines 5779–5782.

The feat selection stores the chosen ability in `c.resilientSave`. The older `sr5Save` helper checks that field, but the active hero-save base function derives proficiency from class saves and explicit `savingThrows` / `savingThrowProficiencies` arrays. It does not read `resilientSave`. The active `sr14SavingThrow` base also checks class save proficiency but not the selected Resilient ability.

This affects current hero saves against monster effects and concentration calls that use these active adapters.

**Required correction:** Normalize Resilient into the character's canonical save-proficiency data, or have the canonical save-bonus calculation include the selected Resilient ability once. Avoid double-applying proficiency when a migrated character already has the ability in an explicit proficiency array. Test all six abilities, multiclass proficiency, old saves, and both solo/co-op hero-save entry points.

### AS-06 — Monster action's parsed DC is not the DC passed into the hero-save adapter

**Priority:** P1  
**Source:** `source/solo_realms_v17.js` parser around line 6197; `source/SR18_SYSTEMS_LAYER.js` lines 360–404, especially 373–378.

The V18 monster-action resolver parses a DC and ability from each action description. However, it calls `sr133HeroSave(cc, save.ability, hero, enemy)` without passing the parsed action DC. The base `sr133HeroSave` obtains its DC from `attacker.saveDC`. V18 then applies a second failure expression that combines the returned `success` flag with a comparison against the parsed action DC.

If `enemy.saveDC` is higher than the action's parsed DC, the result may say the hero failed even when the rolled total meets the actual action DC. The reverse mismatch can also make the adapter return a success against the wrong DC before the V18 fallback is evaluated. The combat log displays the parsed action DC, so the displayed DC and adjudication can diverge.

**Required correction:** Pass the parsed action DC explicitly through every hero-save wrapper and use one canonical result against that exact DC. Do not combine a success flag produced against one DC with a second comparison against another. Seed a monster with a stat-block action DC different from its creature-level `saveDC` and test both directions of mismatch.

### AS-07 — Direct-total attack call sites lose the typed critical flag

**Priority:** P2  
**Source:** `source/SR25_RULES_CONTRACT.js` lines 474–485; `tools/build_v18.py` lines 363–391; `V26_ATTACK_PIPELINE.md`.

The direct-total resolver can produce a complete attack result, but the migrated helper `sr25AttackTotalSuccess` returns only a Boolean. The ten migrated direct-total callers therefore cannot inspect the critical flag or the natural die result after the helper returns.

**Required correction:** Replace the Boolean-only contract with a result-returning adapter at each reachable direct-total caller, or explicitly classify the caller as fixed/non-dice damage with no critical-dice effect under the selected rules. Preserve the computed attack modifier and any queued bonus exactly once. Test critical dice separately from flat modifiers; do not double flat damage.

### AS-08 — Exact-string migrations are not a complete d20 source inventory

**Priority:** P1  
**Source:** `tools/build_v18.py` lines 254–268, 363–419; `tests/solo_realms_v25_rules_contract_test.cjs`; `tests/solo_realms_v27_saving_throw_test.cjs`.

The builder fails closed when the known legacy expression counts change, which is valuable. However, its protection is based on a list of exact source strings and expected occurrence counts. Existing runtime tests also count known adapter tokens and search for a limited set of exact old comparison strings. Neither mechanism proves that every semantically equivalent d20/AC/DC comparison in the monolith has been found.

The V27 test's call-count assertion is also weaker than its description: the count includes the resolver's own function declaration, and the threshold is not sufficient to independently prove all seven replacement sites.

**Required correction:** Keep the exact-count migration guards, but add a source-level inventory/lint pass that reports every remaining attack-like and save-like d20 calculation with owning function and line. Maintain an explicit allowlist for initiative, death saves, ability checks, contests, damage dice, and known superseded helpers. For migrated saves, make the regression assertion explicitly cover all seven caller expressions plus the resolver declaration, or assert the named call sites individually.

### AS-09 — Wrapper options need a single explicit contract

**Priority:** P2  
**Source:** `source/SR25_RULES_CONTRACT.js` hero-save wrapper around lines 776–813; `source/SR29_CONDITION_ENGINE.js` hero-save wrapper around lines 1011–1021; `source/SR18_SYSTEMS_LAYER.js` save wrapper around lines 178–193.

The active save behavior is layered across legacy functions and wrappers. Some wrappers accept an `options` object but call the previous wrapper without forwarding it; the typed hero-save wrapper also prefers a DC on the legacy result before using an explicit option. The parsed monster action DC problem in AS-06 is one concrete manifestation.

**Required correction:** Define and document a stable save request contract containing mechanic, ability, roll source, modifier components, DC, Advantage/Disadvantage, auto-fail reason, voluntary failure choice, Legendary Resistance policy, and feature reroll policy. Each wrapper must preserve that request rather than reconstructing a partial one from legacy output.

---

## 6. Historical paths excluded from the active defect list

A monolith search finds older d20 helpers and comparisons that look like live bypasses. They should not be changed until the final call graph proves they are reachable:

- The old `sr5ApplyMastery` / `sr4HeroAction` wrapper is superseded by the later final assignment that routes multiplayer actions to `sr12HeroAction`.
- The old `sr7PlayerAttack` / `sr7ApplyMastery` branch (including direct Topple/Cleave calculations) is superseded by later solo V9/V11 attack handlers.
- The dedicated death-save calculations are intentionally retained and are not ordinary-save bypasses.
- Initiative rolls and opposed checks/contests are not attack-vs-AC or ordinary-save comparisons; they need their own mechanic category in the d20 inventory.

The raw V17 monolith must be read together with the end-of-file wrapper order and the reproducible builder. A text match alone does not establish active reachability.

---

## 7. Regression plan before implementation

Add deterministic tests against the **final generated runtime wrappers**, not helper-only tests.

### P1 blocking tests

1. **Parry + natural 20:** no Parry reaction spend; attack remains a hit and critical; no contradictory parry log.
2. **Abjure Foes:** correct eligible target count, range, visibility, Wisdom save bonus/proficiency, missing-score behavior, condition/exhaustion interaction, Legendary Resistance policy, damage-ending behavior, and the feature's turn restriction. Verify resource/action spend once.
3. **Concentration:** one check per damage event in solo and multiplayer; same DC and modifier sources; DC is at least 10 and capped at 30; Temporary HP does not suppress/reduce the check; War Caster Advantage/Resilient/Exhaustion/class save proficiency work; multiple separate damage events cause separate checks; no duplicate check through V18 monster actions.
4. **Indomitable:** failed save reroll with Fighter-level bonus, correct use count by Fighter level, no spend on original success, and persisted/cleared ready state.
5. **Resilient:** selected ability proficiency reaches both `sr133HeroSave` and `sr14SavingThrow` once; no double proficiency with existing save arrays or multiclass features.
6. **Monster action DC:** parsed action DC is authoritative even when it differs from `enemy.saveDC`; result, damage/condition, and combat log agree.
7. **Migration inventory:** all seven known save paths and 13 shared-roll plus ten direct-total attack migrations are asserted individually or through an equivalent source-aware inventory; unexpected new comparisons fail the build.

### P2 / integration matrix

- Advantage and Disadvantage cancellation across condition, Dodge, Help, Vex, invisibility, restrained/prone, Frightened source visibility, cover, and active effects.
- Melee/ranged distinction, threatened ranged attacks, range, reach, line of sight, and opportunity attack reaction use.
- Natural 1/20 on player attacks, monster attacks, spell attacks, companion/direct-total attacks, ordinary saves, checks, and death saves.
- Critical damage dice for weapon, Sneak Attack, Hunter's Mark, spell, monster, companion, and feature-specific damage; flat modifiers must not be doubled.
- Spell/feature effects on a successful or failed save, half-damage rounding, condition application, repeat saves, and resource spending.
- Save/load and host/guest parity for every supported multiplayer path.

### Required acceptance

A path is not marked complete merely because a helper is correct or a generated bundle contains a token. Each active route needs:
- an identified source owner and final wrapper;
- an explicit mechanic/rules-profile assignment;
- the exact d20 inputs and every modifier source;
- a typed result consumed by the caller;
- resource/action/critical/damage consequences tested;
- a seeded final-runtime regression;
- save/load and solo/co-op coverage where supported;
- a documented exception when it intentionally uses a specialized procedure.

---

## 8. Recommended implementation order

1. Add failing tests for AS-01 through AS-06.
2. Fix the save request/options contract and action-specific monster DC propagation.
3. Route Abjure Foes through the typed creature-save service and correct target selection.
4. Implement Indomitable and Resilient in the canonical hero-save request.
5. Consolidate normal concentration checks into one damage-event-owned service; remove duplicate rolls and establish solo/co-op parity.
6. Correct Parry's natural-20 exception.
7. Upgrade direct-total attack callers to return typed records and audit each live caller's critical-damage model.
8. Add a source-aware d20 inventory/build guard and strengthen the V25/V27 generated-runtime assertions.
9. Run Node 20 V18 hardening, Node 22 full regression, Pages build, plus the new seeded tests. Then repeat after merge to main.

Do not begin broad spell/class/monster expansion until the P1 attack/save issues and final-runtime source inventory are closed.

---

## 9. Reference documents and official rules sources

Repository references:
- [V25 D20 Rules Audit](V25_D20_RULES_AUDIT.md)
- [V26 Attack Pipeline](V26_ATTACK_PIPELINE.md)
- [V27 Saving-Throw Pipeline](V27_SAVING_THROW_PIPELINE.md)
- [V28 Special Saving Throws](V28_SPECIAL_SAVING_THROWS.md)
- [V29 Condition Engine](V29_CONDITION_ENGINE.md)
- [D&D Rules Coverage](DND_RULES_COVERAGE.md)
- [D&D Implementation Backlog — Sprint S0.1/S0.2](DND_IMPLEMENTATION_BACKLOG.md)

Primary 2024 rules references to use when implementing:
- [2024 Basic Rules — Playing the Game](https://www.dndbeyond.com/sources/dnd/br-2024/playing-the-game)
- [2024 Basic Rules — Rules Glossary](https://www.dndbeyond.com/sources/dnd/br-2024/rules-glossary)
- [2024 Basic Rules — Character Classes (Paladin / Abjure Foes and Fighter / Indomitable)](https://www.dndbeyond.com/sources/dnd/br-2024/character-classes)
- [2024 Basic Rules — Feats (Resilient / War Caster)](https://www.dndbeyond.com/sources/dnd/br-2024/feats)
- [2024 Fighter — Indomitable](https://www.dndbeyond.com/classes/2190879-fighter)
- [SRD 5.2.1, CC-BY 4.0](https://media.dndbeyond.com/compendium-images/srd/5.2/SRD_CC_v5.2.1.pdf)

---

## 10. Audit disposition

**Source audit complete for the named V17/V18/V25/V29 paths and the known V26/V27 migration lists.** This is not a claim that every d20-like expression in the historical monolith is active or that every campaign/monster/feature combination has been tested.

**P1 issues to fix before calling attack/save integration complete:** AS-01, AS-02, AS-03, AS-04, AS-05, AS-06, and AS-08.

**P2 work still required:** AS-07 and AS-09, plus the seeded interaction/critical-damage matrices.

The next commit should add regression tests first, then fix the identified active defects. Keep the unverified and superseded paths explicitly labelled until the source inventory and final-runtime tests establish their status.
