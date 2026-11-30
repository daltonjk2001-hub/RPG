# V34 — Active Typed Command Inventory

**Branch:** v34/typed-command-migration  
**Depends on:** V33 action transaction architecture  
**Purpose:** Map the named live function bindings that V34 upgrades from generic compatibility metadata to command-specific preconditions. This is a verified source-path inventory for this milestone, not a claim that every inherited action in the game has already been migrated.

| Active route / function | Typed command(s) | V34 preconditions | Mechanics/effect owner retained |
|---|---|---|---|
| sr23ResolvePlayerAction / sr21ResolvePlayerAction | action.resolve | Actor, mode/skill/DC metadata and target where selected | V23 plan validation and V21 action adjudication |
| sr11HeroAttack / playerAttack | attack.resolve | Selected enemy, living target, measured range when positions exist | V17/V30/V31 attack, critical and mastery resolvers |
| sr12HeroAttack | attack.resolve | Multiplayer actor, selected target, range, reaction state | V12/V29/V30/V31 attack chain |
| sr12HeroAction | attack.resolve, movement.apply, turn.advance, action.resolve | Action type, selected target, Action economy, remaining movement | V12 action dispatch and V29 condition/action-economy gates |
| sr14CastSpellComplete | spell.cast | Spell known/prepared/class access, slot, slot level, component value, action cost, target state and range where measurable | V14/V18/V29 spell effects and V30 save/concentration adapters |
| sr14RunFeature | action.resolve with nested resource.spend | Current supported feature action cost; exact resource checked by the nested spend command | V14 feature switch and V29 feature/action-economy adapters |
| sr14Spend | resource.spend | Exact class ID, resource key and positive quantity | Existing resource decrement/reset owner |
| useItem | item.consume with nested healing.apply when applicable | Exact item ID/name and available stack quantity | V17 inventory-use effect and V14 healing |
| sr20ConsumeSupply | item.consume | Supply selected by the actual search pattern, ownership and count | V20 supply/world-state logic |
| heal | healing.apply | Amount and current character target; dead target rejected | Existing HP cap/healing calculation |
| damagePlayer / sr12DamageHero | damage.apply | Target, amount and damage type | V17/V12 damage, V29 downed/death and V30 mitigation/concentration |
| sr12ApplyDamage / sr18MonsterApplyDamage | damage.apply | Target, amount and damage type | V12/V18 resistance, immunity, vulnerability and monster damage |
| sr29SoloDeathSave / sr12DeathSave | death_save.resolve | Downed, not stable/dead, active combat | V29 solo/multiplayer death-save lifecycle |
| shortRest / longRest | rest.complete | No active combat, actor status and rest type; no-cost resource-aware Long Rest | V17/V18/V29/V30 rest, recovery and reset lifecycle |
| sr18AdvanceWorld | time.advance | Bounded time/day metadata | V18 world clock, V19 reactive pulse and V29 stable recovery |
| sr18ResolveMonsterAction | saving_throw.resolve or attack.resolve; nested damage.apply/condition application | Target, save ability/DC or attack range | V18 stat-block action and V25/V29/V30 save/condition pipeline |
| sr10EnemyTurn / sr12EnemyTurn / sr18MonsterTurnSolo | turn.advance and nested action command | Turn identity, acting enemy and selected target | V17/V12/V18 monster AI/initiative |
| sr10CompanionTurn | attack.resolve | Companion actor and living target | Existing companion attack/damage calculation |

## Important path boundaries

- V34 replaces the V33 descriptor and command-builder bindings after V33 wrappers are installed. Those closures resolve the current descriptor/builder at runtime, so the transaction wrappers now receive the actual V34 payload.
- The V34 build module is appended after V33 in tools/build_v18.py, keeping all modules inside the same application scope so V34 can replace the V33 function bindings safely.
- Nested calls (for example useItem → heal or a spell/monster action → damage) contribute typed command records to one outer V33 transaction; they do not generate extra campaign revisions or independent saves.
- The old castSpell helper from the V17 shell remains a historical path; the canonical SRD spell dispatcher is sr14CastSpellComplete.
- Player/target ID existence checks are not connected-user authorization. See the architecture document's remaining boundaries.
- V34 does not close the V32 ruleset/DC provenance, house-rule, content import/licensing, or exhaustive legacy mutation inventories.

Keep this inventory synchronized when a new live action or resource mutation is added. A catalog entry, helper function, or menu button is not evidence that the final binding is covered.
