# V33 — Active Gameplay Source Inventory

**Purpose:** Record the concrete active gameplay routes that V33 places behind the transaction boundary, plus the important legacy adapters and known inventory gaps. This is a path-level inventory for the V33 transaction milestone, not a declaration that every inherited function in the repository has been exhaustively classified.

## Active player action routes

| Route | Canonical owner | What happens | V33 boundary |
|---|---|---|---|
| Offline/local Adventure submit | source/SR20_GAMEPLAY_ENGINE.js → source/SR21_PLAYTEST_HARDENING.js → source/SR23_DUNGEON_MASTER.js | V20's resolver is replaced by the V21 player-stage resolver, then sr20ResolvePlayerAction is rebound to the V23 Director resolver. | The final sr23ResolvePlayerAction is the outer transaction; sr21ResolvePlayerAction is nested. |
| Connected Director submit | source/SR23_DUNGEON_MASTER.js and source/SR24_CUSTOM_AI_DM.js | The V23 submit listener captures action identity/revision, awaits the V24 model-plan proposal, validates it, then resolves through the V23 Director. | Action ID and expected revision are captured before the async proposal; stale proposals fail at the final V33 boundary. |
| Reactive action record | source/SR19_REACTIVE_WORLD.js and inherited V16 action ledger | Records the interpreted action and applies reactive NPC/companion/faction behavior and world action clocks. | Wrapped as player_action; nested under the V21/V23 transaction when reached through the normal Adventure route. |
| Gameplay rules resolver | source/SR21_PLAYTEST_HARDENING.js | Resolves the check and applies travel/survival, social, tactical, exploration, objective, campaign record and chronicle updates. | Wrapped directly for non-Director callers and nested under V23 for the ordinary player route. |
| Director continuity event | source/SR23_DUNGEON_MASTER.js | sr23RecordEvent writes the structured event and lastRuling context. | Runs inside the outer V23 transaction; a normal player action and its continuity event commit together. |
| Async narrative enhancement | source/SR24_CUSTOM_AI_DM.js | Sends the already-resolved outcome to the connected narrator. | V33 defers the call until after save/commit; the V24 completion handler discards results whose event ID is no longer the current outcome. |

### Verified resolver rebinding sequence

1. SR20_GAMEPLAY_ENGINE.js defines the original sr20ResolvePlayerAction and player-facing form handler.
2. SR21_PLAYTEST_HARDENING.js defines sr21ResolvePlayerAction and replaces sr20ResolvePlayerAction with the V21 resolver.
3. SR23_DUNGEON_MASTER.js defines sr23ResolvePlayerAction and replaces sr20ResolvePlayerAction with a call to the V23 Director resolver.
4. SR29_CONDITION_ENGINE.js wraps the V21 resolver to retain the canonical condition/check behavior and refreshes its test interface.
5. SR33_ACTION_TRANSACTIONS.js, appended last, wraps both the final V23 and V21 resolver bindings and refreshes the V23/V21 test interfaces.

## Combat, feature, time and progression entry points covered by V33

| Function binding | Source owner / meaningful later layer | Transaction action family |
|---|---|---|
| sr11HeroAttack | V17 combat path, watched by V30, mastery/turn timing modified by V31 | player_attack |
| playerAttack | V17/V11 player-facing attack route, watched by V30 | player_attack |
| sr12HeroAction | V17/V12 tactical action route, watched by V30 | hero_action |
| sr14CastSpellComplete | V17 spell completion route, watched by V30 | spell_cast |
| sr14SavingThrow / sr133HeroSave | V25 typed saving-throw adapters, V29 condition/death-save rules, V30 effect/Indomitable interactions | Mechanics-level helpers; they join the outer spell, monster-turn, damage/concentration or feature transaction rather than opening separate commits for each roll. |
| sr14RunFeature | Class-feature dispatcher and save/attack repair layers | feature_use |
| longRest / shortRest | Legacy rest handlers with V29/V30 condition, exhaustion and feature-use adapters | long_rest / short_rest |
| sr18AdvanceWorld | V18 world clock / V21 watch integration | time_advance |
| sr10EnemyTurn / sr12EnemyTurn | V17 solo and V12 multiplayer initiative, wrapped by V18 monster action support and V30 Abjure Foes rules | monster_turn |
| sr18MonsterTurnSolo / sr18ResolveMonsterAction | V18 stat-block action, multiattack, target selection and monster action resolver | monster_turn / monster_action |
| damagePlayer / sr12DamageHero / sr12ApplyDamage | V17, V12 and V18 damage routes; V30 damage/concentration/condition interactions | damage |
| sr21AwardLegacyXP | V21 reward claim + V22 permanent legacy reward dedupe | reward |
| sr21SetObjective | V21 objective creation and campaign journal | campaign_update |

The optional names useItem, useInventoryItem, sr14UseItem and consumeItem are also wrapped when present. Their existence and usage differ by build; the complete item-consumption call graph is not yet declared canonical.

## Relevant rule, save and compatibility modules

| Module | Verified responsibility | Transaction relationship |
|---|---|---|
| source/SR22_SAVE_GUARD.js | Bounded import/save validation; V33 journal schema and event/transaction limits are included. | Rejects malformed campaign.sr33 ledgers on import. |
| source/SR22_LEGACY_LEDGER.js | Persistent legacy-reward idempotency ledger. | Remains independent from the V33 action transaction journal. |
| source/SR25_RULES_CONTRACT.js | Typed d20, ability check, saving throw and attack total contracts; campaign rules profile and house-rule helpers. | Mechanics stay in this rules service/legacy handlers; V33 wraps the mutation boundary. |
| source/SR29_CONDITION_ENGINE.js | Per-instance conditions, expiry, canonical check wrapper and combat condition behavior. | Condition side effects are inside covered outer actions when called through them. |
| source/SR29_DEATH_SAVES.js | Solo and multiplayer death-save lifecycle, stable recovery and long-cast interruption. | Death saves and damage routes are not all represented by an independent pure command yet. |
| source/SR30_ATTACK_SAVE_REPAIR.js | V30 source repairs, typed damage/concentration and Abjure Foes action gates; later wrappers for attacks, spells, rests and monster turns. | V33 wraps final bindings after these repairs are installed. |
| source/SR31_COMBAT_INTERACTIONS.js | Help/Vex, roll aggregation, ranged-threat, weapon range/reach, cover and weapon mastery interactions. | V33 wraps final attack/action bindings after V31's adapters. |
| source/SR18_SYSTEMS_LAYER.js | Stat-block action selection, monster actions/multiattack, solo and multiplayer monster-turn adapters. | V33 wraps the composed turn and action functions. |
| tools/build_v18.py | Canonical concatenation/injection of source modules and generated runtime integrity checks. | Appends V33 after V31, ensuring transaction wrappers see the final composed function bindings. |
| tests/run_v18.sh | Rebuilds generated outputs, checks syntax and runs all regression suites. | Runs the new V33 final-runtime transaction test. |

## Known gaps — do not mark as complete

- This inventory confirms the principal player/Director, attack, spell, feature, damage, rest, world-clock, monster-turn and progression bindings wrapped in V33. It does not yet trace every V17 inherited helper, every class/subclass feature dispatch, every companion autonomous turn, every opportunity/reaction path, or every inventory button to its final live binding.
- A compatibility command describes the action family and currently-known context. Several older handlers still perform direct mechanics/state mutation. Per-feature typed command migration is required before the command validator can authoritatively enforce all spell-slot costs, target ranges, action costs, inventory consumption, save rules and target authority across all legacy routes.
- Strict entity lookup only checks that an actor/target exists in the campaign/combat object graph. It is not multiplayer user authentication or authorization.
- Direct UI configuration actions, campaign-management flows and any function not listed in the V33 wrapper list are not automatically transactional.
- The V25 d20 scan and V30/V31 attack/save audits are separate rule-call-site inventories. Their remaining Partial findings are not closed by this document.

Use this file as the source map for the next call-site migration; update it alongside new transaction wrappers rather than assuming that a helper or catalog entry proves a live path.
