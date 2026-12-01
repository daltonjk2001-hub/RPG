# V36 — Rules Authority and Source Audit

**Checkpoint date:** 30 November 2026  
**Baseline:** `main` after V33, V34 and V35 merge  
**Scope:** Source/documentation audit only; no gameplay behavior changes  
**Rules baseline:** `dnd-2024-srd-5.2.1` strict profile, with `solo-realms-v24-enhanced` explicitly separate

> **Findings authority:** [AUDIT_FINDINGS_REGISTER.md](AUDIT_FINDINGS_REGISTER.md) is the single master checklist. This source-audit document is supporting architecture and route evidence only; it must not be treated as a competing findings register. Record every new finding, priority/status change, and closure evidence in the master register.

## 1. Executive finding

V33–V35 establish a revisioned transaction boundary, typed command preconditions, a persisted domain-event ledger, resource/reset observation, pure precondition planners, mutation-owner registration, rules/DC provenance and host-issued per-connection multiplayer authorization.

They do **not** establish one fully authoritative rules/effect pipeline. V34 validates named commands before legacy resolvers run. V35 observes and records covered mutations and supplies pure planners; it does not replace every legacy effect handler with a pure deterministic domain service. Rules correctness therefore remains a separate question from transaction integrity.

**Checkpoint decision:** continue with S0.1–S0.5 source audit and scenario design. Do not change gameplay code, add another architecture layer, or promote Partial coverage rows during this checkpoint.

## 2. Architecture and active-path source map

| Concern | Current final/known owner | Evidence and boundary |
|---|---|---|
| Player/Director action adjudication | `SR20_GAMEPLAY_ENGINE.js` → `SR21_PLAYTEST_HARDENING.js` → `SR23_DUNGEON_MASTER.js` | V33 wraps the final V23 Director resolver and V21 compatibility resolver. The normal Adventure route is transactional; this does not make every decision a typed d20 mechanic. |
| Typed rules contract | `SR25_RULES_CONTRACT.js` | Owns typed ability-check, saving-throw and attack result semantics, campaign rules profiles, house-rule flags and DC provenance helpers. Adoption by every reachable caller is not established. |
| Attack interactions | `SR30_ATTACK_SAVE_REPAIR.js`, `SR31_COMBAT_INTERACTIONS.js`, inherited V17/V12 handlers | V30 repairs inventoried direct-total result handling; V31 covers audited Help/Vex, Advantage/Disadvantage, threat, cover, range/reach and weapon-mastery interactions. Companion/direct-die and feature-specific reachability remains an audit item. |
| Ordinary and special saves | `SR25_RULES_CONTRACT.js`, `SR27`/V27 save adapters, `SR28`/V28 special-save support, `SR29_DEATH_SAVES.js` | Ordinary saves, selected feature exceptions, voluntary-failure service support and Legendary Resistance are represented. UI choice, full monster Long Rest lifecycle, tactical Legendary Resistance selection and exhaustive save callers remain incomplete. |
| Death saves | `SR29_DEATH_SAVES.js` plus solo/multiplayer adapters | Specialized procedure remains separate from ordinary saves. Do not route death saves through generic save semantics. |
| Action economy and resource reset | V15 class-resource implementation, V29 feature/action gates, V34 typed command preconditions, V35 resource/reset observer | V35 records/wraps identified reset/spend owners and documents turn/round/rest policy. V15 remains the underlying class refresh authority; a single universal action-economy resolver across all legacy/feature/item/monster paths is not established. |
| Damage and effects | `sr12ApplyDamage`, `sr18MonsterApplyDamage`, V30/V29 adapters, legacy direct-HP owners | Typed damage/mitigation and repeat-save integrations exist for named paths. Full direct-write reachability, per-hit routing, uniform mitigation ordering and all source-specific condition/death effects remain partial. |
| Transaction and command boundary | `SR33_ACTION_TRANSACTIONS.js`, `SR34_TYPED_COMMANDS.js` | V33 commits/rolls back covered state changes; V34 validates typed preconditions for named live routes. Neither module is the rules authority for roll math, critical policy, spell effects or mitigation. |
| Domain ledger and mutation observer | `SR35_DOMAIN_ARCHITECTURE.js` | Captures registered resource/inventory/turn-state changes and provenance. The audit is lexical/function-scope based and cannot prove semantic completeness. |

## 3. Inventories reviewed

- `V33_ACTIVE_SOURCE_INVENTORY.md`: identifies the primary Director/action, attack, spell, feature, rest, time, monster-turn, damage and progression transaction entry points. It explicitly excludes exhaustive inherited helper, companion, opportunity/reaction and inventory-button reachability.
- `V34_ACTIVE_COMMAND_INVENTORY.md`: lists the named typed command routes and their retained mechanics owners. It explicitly states that entity existence is not multiplayer authorization and that the inventory is not exhaustive.
- `V35_ACTIVE_MUTATION_INVENTORY.md`: describes the authored-source direct-write scanner and its registries. Its lexical limitations are explicit.
- `V30_ATTACK_SAVE_SOURCE_AUDIT.md`, `V26_ATTACK_PIPELINE.md`, `V27_SAVING_THROW_PIPELINE.md`, `V28_SPECIAL_SAVING_THROWS.md`: establish named attack/save migrations and their remaining exceptions.
- `DND_RULES_COVERAGE.md` and `DND_IMPLEMENTATION_BACKLOG.md`: continue to classify broad mechanics coverage as Partial.

These documents are useful source maps, not a completed call graph. The final audit must confirm current function rebinding order in the canonical builder and the actual generated runtime before marking any individual caller complete.

## 4. Initial discrepancies and unresolved authority questions

### S0.1 — Active rules discrepancy inventory

1. Build a caller-by-caller list for ability checks, saves, attacks and contests, including player, monster, companion, spell, feature, opportunity/reaction and legacy adapters.
2. For each caller, record the final reachable binding, source module, rules profile, typed resolver (if any), DC/AC source, Advantage/Disadvantage inputs, reroll/automatic outcome exceptions, effect owner and tests.
3. Separate active bindings from superseded historical functions. Do not count a function as live merely because it remains in the V17 monolith.
4. Verify DC provenance and strict-versus-Enhanced house-rule isolation at each consequential resolver. V35 metadata does not by itself prove every caller supplied the correct provenance.
5. Preserve specialized procedures such as death saves, contests and explicit feature exceptions rather than forcing them into ordinary check/save semantics.

**Current status:** Partial. SR25 is the typed contract, but exhaustive caller adoption and semantic exception coverage are not demonstrated.

### S0.2 — Attack and saving-throw source matrix

- Attacks: verify player solo, multiplayer player, monster stat-block, monster opportunity, player opportunity, companion, spell attack and feature-specific/direct-die paths through final wrappers. V30/V31 close named findings, not every inherited route.
- Saves: verify ordinary player saves, monster saves, spell saves, feature saves, concentration, repeat saves, voluntary failure, Legendary Resistance and death-save separation.
- Record source-specific damage/condition effects after the roll; a correct typed roll does not prove the downstream effect is correct.
- Keep player-facing voluntary save failure and monster Long Rest reset/tactical resource selection as explicit open items until their real interaction paths are verified.

**Current status:** Partial. Existing tests cover substantial named paths; the exhaustive matrix is not yet closed.

### S0.3 — Action-economy ledger

- Reconcile Action, Bonus Action, Reaction, movement, casting-time, item-use and feature-resource costs.
- Verify validation-before-spend behavior, explicit rules that spend on failure, nested action costs, Ready, opportunity attacks, monster reactions, class-specific free actions and all reset boundaries.
- Cross-check V15 refresh logic, V29 gates, V34 command preconditions and V35 observed reset owners. Do not create a second competing reset formula.
- Test same-turn sequencing and next-turn refresh for solo and multiplayer, including rest interruption and save/load.

**Current status:** Partial. V35 improves resource/reset coverage and records the reset policy; a universal canonical action-economy ledger across every active caller is not established.

### S0.4 — Damage/effect transaction

- Inventory every active HP write and damage source, including multi-hit, companion, spell, monster, feature, opportunity and legacy fallback paths.
- Define and verify ordering for damage dice, critical bonus dice, flat modifiers, resistance, immunity, vulnerability, guard, temporary HP, downed-state consequences, repeat saves and conditions.
- Confirm one-shot critical/source markers cannot leak across targets or transactions and that a single hit cannot apply mitigation/death/repeat-save effects twice.
- Verify save/load and solo/multiplayer parity for every supported source.

**Current status:** Partial. Typed damage and several adapters exist; complete source coverage and one common end-to-end effect transaction are not established.

### S0.5 — Cross-system scenario corpus

Create deterministic seeded scenarios that combine rules, costs, state, logging and persistence rather than testing helpers in isolation. At minimum cover:

- Natural 1/20 for ability checks, ordinary saves, attacks and specialized death saves.
- Advantage/Disadvantage stacking, cancellation, rerolls and condition exceptions.
- Action/Bonus Action/Reaction/movement spends and refresh timing.
- Valid/invalid range, reach, cover, line of sight and target occupancy.
- Spell attacks, save spells, concentration, components, upcasting and long casts.
- Critical and multi-hit damage, mitigation, temporary HP, downed targets, repeat saves and conditions.
- Rest eligibility, resource refresh, save/import/reload and duplicate/retry behavior.
- Solo and host/guest equivalents for supported multiplayer mechanics.

**Current status:** Partial. Focused regression suites exist, but a single maintained cross-system corpus proving the combined end-to-end contract is not established.

## 5. Stop conditions and next decision

This checkpoint is complete when:
- the source inventory distinguishes active final bindings from superseded historical functions;
- every active d20 caller is assigned to a rules owner or explicit exception;
- attack/save paths are individually classified with effect ownership and evidence;
- action-economy and damage/effect gaps are recorded without overstating V35 coverage;
- the scenario corpus is specified and linked to the owning tests.

**No gameplay code is changed in this checkpoint.** Once the audit is reviewed, the next separate decision is whether to implement the highest-priority discrepancy as an isolated, test-first repair. V36 does not authorize broad refactoring or another architecture phase by default.
