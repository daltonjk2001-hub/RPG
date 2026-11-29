# V30 — Attack and Saving-Throw Source Audit

**Original audit date:** 28 November 2026  
**P2 repair update:** 29 November 2026  
**Original audit baseline:** `main` at `922d029e07a54734456a6395e82077306ab8c5cc`  
**P2 repair base:** `main` at `7640e3f9b43270b1113a1604d04342c93dccf683`  
**Gameplay-source baseline:** V29.78, `a47660ea9555165b2d70fd10230188b94a9fe7a1`  
**Rules profile under audit:** `dnd-2024-srd-5.2.1`  
**Status:** AS-01–AS-06 and AS-08 were repaired and merged to `main` in PR #46 (`f72e3238abb4bc47ac3daa336239eca50e1ad68d`). AS-07 and AS-09 are repaired in PR #47; the P2 repair branch has passed V18 hardening and full regression on tested commit `89d2eaaeee3c13dd70e414a438236424ae22d8bb`. This document is part of PR #47.

---

## 1. Executive result

The original source audit identified seven P1 findings and two P2 findings. The seven P1 findings have since been repaired, tested, and merged into `main` in PR #46. This follow-up completes the two remaining P2 source findings without changing the specialized death-save contract or broadening the scope into the separate Help/Vex/cover/range matrix.

**Current disposition (29 November 2026):**

| ID | Priority | Finding | Current status |
|---|---|---|---|
| AS-01 | P1 | Parry can be spent against a natural-20 attack | Fixed and merged in PR #46 |
| AS-02 | P1 | Abjure Foes bypasses the typed creature-save service | Fixed and merged in PR #46 |
| AS-03 | P1 | Concentration checks are inconsistent and can be rolled twice | Fixed and merged in PR #46 |
| AS-04 | P1 | Indomitable reroll is not consumed by the save resolver | Fixed and merged in PR #46 |
| AS-05 | P1 | Resilient save proficiency is not included in active hero-save adapters | Fixed and merged in PR #46 |
| AS-06 | P1 | Parsed monster-action DC is not passed into the hero-save resolver | Fixed and merged in PR #46 |
| AS-07 | P2 | Direct-total attack adapter loses typed critical information | Fixed in PR #47; ten callers now consume typed results |
| AS-08 | P1 | Exact-string migrations do not prove complete semantic discovery | Fixed and merged in PR #46; semantic d20 inventory guard added |
| AS-09 | P2 | Final-save wrappers forward an incomplete options contract | Fixed in PR #47; options forwarded through V25/V29/V30 |

The PR #47 implementation is gated by final-runtime tests, not helper-only assertions. It preserves natural-1/20 attack semantics, applies extra critical dice only to the damage dice, keeps flat modifiers single-counted, and retains the Legendary Resistance success state through later save wrappers.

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

### 3.3 Direct-total critical-result repair

**Finding AS-07 — Fixed in PR #47.**

All ten builder-migrated direct-total attack callers now use `sr25ResolveAttackTotal` and consume the typed `attackResult.success` flag instead of reducing the result to the Boolean-only `sr25AttackTotalSuccess` adapter. The typed record remains available to the caller, including its natural die and critical flag.

Final call-graph review identified these active damage owners within the migrated routes:

- `sr10CompanionTurn`: critical hits add one extra set of the companion's damage dice; flat bonuses in the damage expression are not rolled twice.
- `sr3DeathSave`: the retained legacy downed-companion attack applies the same dice-only critical treatment.
- The legacy Monk Focus branch in `usePower`: each successful 1d6 Focus strike adds one extra 1d6 on a critical, and Dexterity remains a once-per-strike modifier. The action now spends Focus from the canonical `resourcesByClass.Monk.focus` ledger so save normalization cannot restore a stale mirror value.

Superseded historical handlers retain typed hit results but are not treated as active critical-damage owners solely because their source remains in the monolith. The current Monk feature-panel Flurry is a separate `sr14RunFeature` route and does not make a d20 attack roll; its damage is not incorrectly given critical-hit semantics.

The V25 generated-runtime assertion verifies at least 12 `sr25ResolveAttackTotal(` references (resolver declaration, Boolean compatibility helper delegation, and the ten migrated call sites) and exactly one `sr25AttackTotalSuccess(` call expression (the compatibility helper declaration only). The V30 P2 final-runtime suite seeds natural-20 companion, legacy downed-companion, and Monk Focus attacks and verifies the extra dice without doubling flat modifiers.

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

### AS-07 — Direct-total attack call sites now preserve the typed critical result

**Priority:** P2 — **Fixed in PR #47**  
**Sources:** `tools/build_v18.py`; `source/SR25_RULES_CONTRACT.js`; `V26_ATTACK_PIPELINE.md`.

The ten migrated direct-total callers now use `sr25ResolveAttackTotal`, store the complete result, and branch on `attackResult.success`. They no longer discard the natural die and critical flag through `sr25AttackTotalSuccess`.

Three live damage owners apply extra damage dice on a critical: initiative-order companion strikes, the retained legacy downed-companion strike, and the legacy Monk Focus Flurry. Flat bonuses are not doubled. The Monk legacy action also spends from the canonical Focus resource ledger. Superseded historical source owners are still typed at the comparison but are not given new critical-damage behavior unless the final call graph identifies them as active.

**Verification:** the generated-runtime inventory proves all ten call sites use the typed result; the final-runtime P2 suite passes the three seeded critical-damage cases and confirms flat modifiers are counted once.

### AS-08 — Exact-string migrations are not a complete d20 source inventory

**Priority:** P1  
**Source:** `tools/build_v18.py` lines 254–268, 363–419; `tests/solo_realms_v25_rules_contract_test.cjs`; `tests/solo_realms_v27_saving_throw_test.cjs`.

The builder fails closed when the known legacy expression counts change, which is valuable. However, its protection is based on a list of exact source strings and expected occurrence counts. Existing runtime tests also count known adapter tokens and search for a limited set of exact old comparison strings. Neither mechanism proves that every semantically equivalent d20/AC/DC comparison in the monolith has been found.

The V27 test's call-count assertion is also weaker than its description: the count includes the resolver's own function declaration, and the threshold is not sufficient to independently prove all seven replacement sites.

**Required correction:** Keep the exact-count migration guards, but add a source-level inventory/lint pass that reports every remaining attack-like and save-like d20 calculation with owning function and line. Maintain an explicit allowlist for initiative, death saves, ability checks, contests, damage dice, and known superseded helpers. For migrated saves, make the regression assertion explicitly cover all seven caller expressions plus the resolver declaration, or assert the named call sites individually.

### AS-09 — Hero-save wrappers now preserve a single options contract

**Priority:** P2 — **Fixed in PR #47**  
**Sources:** `source/SR25_RULES_CONTRACT.js`, `source/SR29_CONDITION_ENGINE.js`, `source/SR30_ATTACK_SAVE_REPAIR.js`, and the generated V17 hero-save producer.

The fifth `options` argument now survives the full V30 → V29 → V25 → legacy hero-save chain. Each wrapper forwards the original request rather than silently calling its predecessor with four arguments or rebuilding only a subset of the fields.

The contract now preserves:
- Explicit `dc` / `saveDC`, which takes precedence over a stale creature-wide `attacker.saveDC`.
- Advantage/Disadvantage mode, explicit auto-fail, and the save's ability context.
- Legendary Resistance policy and in-lair context passed to the typed creature-save resolver.
- Voluntary failure and `allowIndomitableReroll` policy.
- The typed Legendary Resistance success outcome, so later result enhancement does not turn an accepted Legendary Resistance success back into a numeric-total failure.

**Verification:** the V30 P2 final-runtime suite tests an explicit DC different from the attacker DC, Advantage roll selection, explicit auto-fail, Legendary Resistance success while the numeric total remains below DC, and suppression of an otherwise available Indomitable reroll. All five option/result scenarios pass.

## 6. Historical paths excluded from the active defect list

A monolith search finds older d20 helpers and comparisons that look like live bypasses. They should not be changed until the final call graph proves they are reachable:

- The old `sr5ApplyMastery` / `sr4HeroAction` wrapper is superseded by the later final assignment that routes multiplayer actions to `sr12HeroAction`.
- The old `sr7PlayerAttack` / `sr7ApplyMastery` branch (including direct Topple/Cleave calculations) is superseded by later solo V9/V11 attack handlers.
- The dedicated death-save calculations are intentionally retained and are not ordinary-save bypasses.
- Initiative rolls and opposed checks/contests are not attack-vs-AC or ordinary-save comparisons; they need their own mechanic category in the d20 inventory.

The raw V17 monolith must be read together with the end-of-file wrapper order and the reproducible builder. A text match alone does not establish active reachability.

---

## 7. Regression coverage and acceptance record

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

## 8. Implementation sequence and remaining scope

The original P1/P2 implementation sequence above was executed in two stages:

1. PR #46 repaired AS-01 through AS-06 and added the AS-08 semantic d20 inventory guard. The repairs were merged into `main` at `f72e3238abb4bc47ac3daa336239eca50e1ad68d`.
2. PR #47 repaired AS-07 and AS-09, migrated the ten direct-total callers to typed attack results, added dice-only critical damage to the live owners, aligned legacy Monk Focus spending with the canonical resource ledger, and added final-runtime P2 tests.

The P2 branch passed:
- V18 hardening on Node 20.
- Full repository regression.
- 20/20 V30 P1 attack/save assertions.
- 465/465 V29 condition-engine assertions.
- 8/8 V30 P2 final-runtime attack-critical and save-option assertions.
- V20 43/43 screen-layout checks and release-integrity checks.

These results establish the two P2 code findings as repaired on the tested PR branch. They do not close the separate Help/Vex/cover/range interaction matrix or replace manual solo and two-device multiplayer playtests.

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

**P1 source findings:** AS-01, AS-02, AS-03, AS-04, AS-05, AS-06, and AS-08 are repaired and merged into `main` in PR #46.

**P2 source findings:** AS-07 and AS-09 are repaired in PR #47. The ten direct-total attack callers retain typed results; the live damage owners apply dice-only critical bonuses; and the complete save options request survives every active hero-save wrapper.

**Verified PR #47 acceptance:** Node 20 V18 hardening and the full repository regression both passed. The current final-runtime test reports 8/8 V30 P2 assertions passed, alongside 20/20 V30 P1 and 465/465 V29 condition-engine assertions.

This closes the two remaining P2 findings from the V30 source audit. It is not a claim that every historical d20-like expression in the monolith is live, or that every spell/class/monster interaction has been manually played in solo and multiplayer. Continue using the call-graph notes and remaining matrix as explicit follow-up scope.
