# V34 — Typed Command Migration

**Status:** V34 implementation branch; CI verification pending  
**Base:** V33 transaction architecture (PR #50)  
**Canonical source:** source/SR34_TYPED_COMMANDS.js  
**Build integration:** tools/build_v18.py  
**Version:** 34.0.0

## Goal

V33 established a campaign-scoped transaction lifecycle, but several command records were generic labels around legacy functions. V34 upgrades the compatibility boundary so the command is derived from the real arguments and checked against current campaign/combat state before the existing gameplay resolver executes.

This is a progressive typed-command migration, not a wholesale rewrite of all rules calculations. The existing V17–V31 mechanics resolvers remain the source of rolls, damage mitigation, spell effects, duration handling, and turn progression. V34 makes their entry points validate the inputs and resource/target preconditions at the transaction boundary, then lets those established resolvers apply the actual effect inside the same V33 transaction.

## What is now typed

| Action family | Typed command | Live context validated |
|---|---|---|
| Player and Director actions | action.resolve | Actor identity, action family and bounded input metadata |
| Solo/multiplayer weapon attacks | attack.resolve | Selected target identity/liveness, weapon range when positions are available, and action/reaction availability |
| Multiplayer hero actions | attack.resolve / movement.apply / turn.advance / action.resolve | Action kind, selected target, action economy, and movement distance versus remaining movement |
| Spell casts | spell.cast | Spell identity, known/prepared/class-level access, available slot, slot level, material component value, action/reaction cost, target state and range where a measurable position exists |
| Class features | action.resolve plus nested resource.spend | Feature action cost and the exact class/resource key and quantity passed to the existing spend function |
| Inventory use and supply consumption | item.consume | Exact inventory item identity and available stack quantity |
| Healing | healing.apply | Positive bounded amount, target identity and prohibition on healing a dead target |
| Damage | damage.apply | Bounded non-negative amount, recognized damage type and target identity |
| Solo/multiplayer death saves | death_save.resolve | Downed state, not dead/stable, and an active combat context |
| Short/Long Rest | rest.complete | No combat, valid rest type, and living actor; active V15 resource-aware Long Rest has no gold charge |
| World time | time.advance | Bounded elapsed time metadata |
| Monster actions | saving_throw.resolve / attack.resolve plus nested damage/condition commands | Target identity, typed save ability/DC or attack range, and nested damage command data |
| Companion autonomous action | attack.resolve | Companion actor identity and living target |

## Execution flow

1. The outer action wrapper derives a V34 command from the actual function arguments and current selected target.
2. The V33 transaction layer captures the campaign revision and snapshots serializable application state.
3. V34 validates the typed command against current actors, targets, resource balances, inventory stacks, action economy, spell data, and other action-specific preconditions.
4. If validation fails, the legacy gameplay resolver is not called and no campaign revision is committed.
5. If validation succeeds, the existing rules resolver runs synchronously inside the outer transaction. Calls such as heal, sr14Spend, and enemy damage join the active transaction as nested typed commands.
6. The V33 layer appends one event/journal record, increments the revision once, persists, then flushes deferred effects.

## Newly enforced call-site preconditions

### Resource and inventory
- sr14Spend(character, classId, resourceKey, amount) is represented by resource.spend. V34 checks the exact class-specific resource balance and quantity before the original decrement executes.
- Supply consumption and inventory use produce item.consume commands. V34 resolves the inventory item by ID/name and rejects missing items or insufficient stack quantity.
- Potion use nests a healing.apply command inside the outer item-consumption transaction, so the item and HP effect commit once.

### Attack, spell, and target context
- Weapon attacks now carry the selected target ID and, where positions are available, measured distance and the active weapon range. The legacy attack/roll result remains authoritative for hit, critical, damage and mastery mechanics.
- Spell casts carry the spell ID, casting time, selected slot level, material component value, effect category, selected target and measurable range. V34 checks known/prepared/class access, slot availability, material value, action cost, healing-versus-dead and revival-versus-living target state.
- Monster save actions include both the save ability and DC in the typed saving_throw.resolve contract; damage remains a nested typed damage.apply operation.
- Multiplayer action movement includes the remaining movement allowance. Existing grid movement code still makes the final geometry/path decision.

### Damage, healing, death and rest
- Damage calls carry the actual target, amount and damage type. The existing damage owner still applies immunity, resistance, vulnerability, Guard, Temporary HP, concentration and downed/death rules.
- Healing calls carry the target and amount. Healing cannot target a record already marked dead.
- Death saves are admitted only for a downed, non-stable, non-dead actor in combat.
- Rest completion is rejected during combat. The active V15 resource-aware Long Rest has no inn/gold charge. V34 also fixes the inherited V18 clock adapter so the single day increment performed by the Long Rest is not applied a second time.

## Active compatibility entry points covered

The V34 overlay updates the descriptor used by the V33 wrapper chain and adds direct wrappers where the mutation path was not previously transactional. Covered bindings include:

- Director/player actions: sr23ResolvePlayerAction, sr21ResolvePlayerAction, and the legacy reactive action recorder through V33.
- Attacks/actions: sr11HeroAttack, playerAttack, sr12HeroAttack, sr12HeroAction, and the final V31 mastery/range adapters.
- Spell casting: sr14CastSpellComplete; old legacy castSpell remains a separate historical path and is not represented as the canonical SRD spell dispatcher.
- Features/resources: sr14RunFeature and nested sr14Spend.
- Inventory/supplies: useItem and sr20ConsumeSupply.
- HP/effects: heal, damagePlayer, sr12DamageHero, sr12ApplyDamage, and sr18MonsterApplyDamage.
- Death/rest/time: sr29SoloDeathSave, sr12DeathSave, shortRest, longRest, and sr18AdvanceWorld.
- Monster/companion turns: sr10EnemyTurn, sr12EnemyTurn, sr18MonsterTurnSolo, sr18ResolveMonsterAction, and sr10CompanionTurn.

## Explicit remaining boundaries

V34 closes a significant part of the generic-command-label gap, but it does not claim that every action is already a pure domain command or that the entire D&D rules matrix is complete.

1. **Legacy mechanics remain authoritative.** Existing functions still perform rolls, calculations and effects. This milestone validates their typed inputs before execution; it does not reimplement their mechanics as pure command handlers.
2. **Full resource/action ledger migration remains open.** V34 validates exact class resource keys passed through sr14Spend, selected feature costs covered by the current map, and available Action/Bonus Action/Reaction markers. It does not yet unify every class/subclass/feat/spell/monster resource reset into one canonical ledger.
3. **Some ranges need a position.** Weapon/spell range is checked where both actors have a current tactical position and a resolvable range. Theatre-of-the-mind and non-grid target selection still depend on the relevant legacy resolver and encounter context.
4. **Inventory coverage is partial.** The active useItem and supply-consumption routes are covered; the remaining shop, sell/equip, crafting, material-component, and every special-item path still need a full call-site inventory.
5. **Spell effects are not all typed independently.** Spell identity/slot/material/target preconditions are checked, while area selection, save outcomes, concentration, repeat saves, summons, teleport consent and effect duration remain with the existing spell mechanics owners.
6. **Monster action families are still mixed.** A stat-block action can have a typed save or attack command and nested damage/condition calls, but multiattack sequence accounting, legendary/recharge costs and all special action resources are not yet modeled by a complete command plan.
7. **Multiplayer identity is not authorization.** Current actor/target checks establish that an entity exists in the campaign/combat state. They do not prove that the requesting connected user owns that character or has permission to control it.
8. **V33 journal capacity/retry boundaries remain.** The journal is bounded at 5,000 entries and fails closed without archival/compaction; legacy UI entry points without stable action IDs still rely on revision-scoped fallback idempotency.
9. **Separate V32 P0 work remains.** Ruleset/DC provenance, house-rule boundary auditing, and content import/source/licensing provenance are not closed by V34.

V34 should therefore be described as **typed precondition coverage for named live mutation paths**, not “all gameplay is now pure/typed” or “all P0 work is complete.”

## Regression coverage

tests/solo_realms_v34_typed_commands_test.cjs exercises the final generated runtime and checks:
- typed command API availability;
- class-resource spend and insufficient-resource rejection;
- exact supply stack decrement and missing-supply rejection;
- inventory use with nested healing inside one commit;
- target-specific typed damage and unsupported damage-type rejection;
- unknown spell rejection;
- Action economy precondition rejection;
- class resource and item ownership validator boundaries;
- Long Rest combat and living-actor preconditions plus one-day advancement/no-gold behavior;
- live out-of-range solo attack rejection before HP/turn mutation;
- solo death-save admission and typed transaction commit;
- Long Rest completion and nested world-time work under one revision.

The test joins tests/run_v18.sh and runs with the complete compatibility, rules, layout and release-integrity suites.
