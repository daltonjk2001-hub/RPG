# V35 — Active mutation inventory

The canonical source audit is implemented in `tools/audit_active_mutations.py`. It scans every authored JavaScript file under `source/` except the generated `source/solo_realms_v18.js`. It groups direct resource, currency, inventory, material and turn-state writes by enclosing named function, including mutations through local `inventory`/`inv` aliases.

Every detected writer must be present in exactly one V35 registry:

- `SR35_AUDITED_MUTATORS`: gameplay entry points wrapped into a V35 domain/transaction observer.
- `SR35_NON_GAMEPLAY_MUTATORS`: save normalizers, migrations, derived-state helpers, test functions, renderers and pure readers/planners that are not independent gameplay mutation entry points.

The audit rejects duplicate classifications, overlap between registries, any unclassified write owner, or any gameplay owner without an installed adapter. It runs as part of the canonical builder and again in `tests/run_v18.sh`.

## Mutation families included

| Family | Covered mutation surfaces |
|---|---|
| Currency and rewards | Purchases, sales, rewards, quest/combat/dungeon payouts, downtime, research/training, treasure and Director rewards |
| Inventory and equipment | Item addition, catalog purchases, potion consumption (solo and co-op), equipment changes, sales, magic-item acquisition, ordinary/advanced crafting, supply addition/consumption, bomb use, consumable and spell-material use |
| Materials and crafting | Gather/add/spend material, recipe crafting, advanced crafting, bastion/downtime crafting |
| Class resources and resets | Class resource spending, short/long rests, spell-slot refresh/recalculation, pact slots, Hit Dice, Arcane Recovery, Second Wind, resource refresh adapters |
| Turn and combat state | Action economy, movement, initiative turns/rounds, attacks, damage, healing, death saves, reactions, monster/companion turns |
| Conditions and effects | Condition application/removal/expiry/ticking, concentration, mastery effects, grapples, shove/displacement, long-cast resource resolution |
| Progression and campaign | XP/level-up, feat/subclass selection, campaign/quest progression, chapter choices and completion, companion/faction/Director mutations |

The source-level list remains authoritative in `source/SR35_DOMAIN_ARCHITECTURE.js`; this document groups the inventory by system rather than duplicating a static list of function identifiers that would quickly become stale.

## Audit limitations

The checker intentionally uses lexical matching. It cannot prove that computed property names, aliases hidden behind arbitrary helper calls, dynamic code, mutations in external scripts, or semantic ownership are fully represented. It also cannot prove that every handler has correct rules behavior. The audit must therefore be reviewed alongside the call-path inventory, final-runtime tests and manual gameplay validation.

Pure readers and migration/normalization functions are classified separately. A helper that mutates state only as part of an outer gameplay operation can still be wrapped as a nested participant; this preserves one outer transaction and records the nested path rather than committing a second top-level action.
