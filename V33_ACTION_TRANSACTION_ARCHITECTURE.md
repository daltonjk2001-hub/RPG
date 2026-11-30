# V33 — Action and Transaction Architecture

**Status:** V33 implementation milestone; branch CI verification pending  
**Canonical module:** source/SR33_ACTION_TRANSACTIONS.js  
**Build integration:** tools/build_v18.py  
**Schema:** solo-realms-v33-transaction-v1

## Purpose

V33 adds one revisioned transaction boundary around the consequential gameplay paths that were previously allowed to mutate campaign state through stacked legacy functions. It is deliberately compatibility-first: existing rules handlers remain the mechanics authority, while the transaction layer owns request identity, precondition checks, atomic execution, rollback, event/revision commit, replay prevention, and post-commit effects.

This is the transaction foundation, not a claim that every inherited V17/V18 mutator has already been rewritten as a pure domain command.

## Player action flow

### Offline / local Director

1. The UI calls the Director-facing sr23ResolvePlayerAction.
2. V33 captures the action request against the current campaign revision.
3. The Director derives a local adjudication plan and validates its shape.
4. The outer V33 transaction invokes the V21 gameplay resolver as a nested operation.
5. The gameplay resolver applies the existing check, clock, supply, NPC, tactical, objective and campaign-outcome rules inside the same transaction.
6. The Director writes its continuity event and final ruling into that same state transaction.
7. The transaction appends one event and one journal entry, increments the campaign revision once, and persists.
8. Optional connected narration starts only after persistence/commit.

### Connected Director

The connected submit handler now creates an action ID and captures sr33Revision() before awaiting sr23RequestModelPlan. It passes both the action ID/idempotency key and captured revision into the final Director resolver. If another committed action advances the campaign while the model is responding, the proposal is rejected as stale before any gameplay mutation.

The model plan remains a proposal. sr23ValidateModelPlan validates it against the local plan; it does not apply state changes. Narration is deferred until after the transaction commits. The asynchronous narration handler also verifies that the same outcome is still the current sr20.lastOutcome before it updates visible text, so a late response cannot overwrite a newer action.

## Request and command contract

An ActionRequest carries:

| Field | Purpose |
|---|---|
| id | Stable action identity |
| campaignId | Campaign receiving the action |
| expectedRevision | Revision observed when the action was initiated |
| idempotencyKey | Retry-safe identity; action IDs are used by the connected submit path |
| actorId | In-campaign actor identity where available |
| targetIds | Relevant target identities where available |
| actionType | Allow-listed action family |
| payload | Bounded JSON-compatible action metadata |

An adjudication plan carries a summary and one or more allow-listed commands. V33 currently defines command families for action resolution, attacks, saving throws, damage, resource spending, action-economy costs, item consumption, spell casting, rewards, time advancement, conditions, movement, turn advancement, campaign facts and a compatibility legacy.invoke command.

The validator checks payload bounds and command shape, actor/target existence when strict flags are set, attack distance versus declared maximum range, valid save ability/DC, non-negative bounded damage, supported resource availability, action/bonus-action/reaction availability, item ownership/quantity, spell-slot range, time bounds, movement limits, condition names, and declarative preconditions (eq, gte, lte, truthy, falsy).

The compatibility bridge sets strict actor existence checks when it can resolve an actor in current campaign/combat state. This is entity existence, not authenticated user authorization. Full multiplayer identity/permission enforcement remains separate work.

## Commit semantics

sr33RunTransaction is the only V33 commit path.

- A matching idempotency key and request fingerprint returns the previously stored result without running the executor again.
- The connected Director submit path captures a stable action ID/idempotency key before its asynchronous plan request. Other legacy entry points accept explicit action IDs, idempotency keys and expected revisions when supplied; without them, the fallback key is derived from the observed revision and request fingerprint. This only deduplicates retries that reuse the same expected revision and payload, so durable retry identity still needs to be added to each remaining UI/action caller.
- Reusing a key for a different request is rejected.
- A request whose expectedRevision differs from the current campaign revision is rejected as stale.
- The complete JSON-serializable application state is snapshotted before execution. State snapshots above 9 MB or unsupported/circular values are rejected before execution.
- Nested wrapped calls join the active outer transaction. They contribute command records but do not increment the campaign revision or persist independently.
- The executor is synchronous. Async executors are rejected before they run; asynchronous model planning stays outside the transaction and re-enters with its captured revision.
- Exceptions restore the snapshot. A rejected no-change operation aborts without a revision. A false-valued result that did mutate state can still commit (for example, an attack miss that spends an action and writes a combat log).
- A successful commit appends one campaign.action.committed event, one transaction journal record, and increments the campaign revision once.
- Large world-clock helper returns that are the campaign.sr18 object are stored as revision-bound state references instead of copying the world ledger into each transaction. A duplicate at the same revision resolves to that exact current ledger object; after a later commit, the old return is marked unavailable rather than exposing newer world state as the old action result.
- Save is flushed after the journal is committed. A thrown persistence error rolls back the in-memory state. Render, broadcast, multiplayer sync, and narration are deferred until after commitment; optional post-commit effect failures do not undo an already persisted game action.

The campaign ledger is stored at campaign.sr33 and is included in the V22 save guard. Import validation checks unique event IDs, sequence numbers, transaction IDs and idempotency keys, and verifies each transaction's event ID and revision provenance. The event and transaction arrays are bounded at 5,000 each. The transaction runner fails closed at capacity; it does not silently discard idempotency history. A future archival/compaction scheme is required before a campaign can safely exceed that bound.

## Covered compatibility entry points

The final V33 overlay wraps the current bindings when present:

- Player/Director actions: sr23ResolvePlayerAction, sr21ResolvePlayerAction.
- Attacks/actions/spells: sr11HeroAttack, playerAttack, sr12HeroAction, sr14CastSpellComplete.
- Class features: sr14RunFeature.
- Rests and world time: shortRest, longRest, sr18AdvanceWorld.
- Monster turns/actions: sr10EnemyTurn, sr12EnemyTurn, sr18MonsterTurnSolo, sr18ResolveMonsterAction.
- Damage: damagePlayer, sr12DamageHero, sr12ApplyDamage.
- Campaign progression: sr21AwardLegacyXP, sr21SetObjective.
- Optional inventory entry points: useItem, useInventoryItem, sr14UseItem, consumeItem, when those globals exist.

The V33 module is appended after V31 in the reproducible build so it wraps the final composed function bindings rather than an earlier implementation. Ordinary and specialized saving-throw helpers remain mechanics-level calls: when triggered by a spell, monster action, damage/concentration event, or feature, they execute inside that owning outer transaction rather than opening separate transactions for individual dice rolls.

## Current boundaries and remaining migration work

V33 provides an atomic compatibility boundary for the covered entry points. It does not yet prove that every direct state mutation in the inherited codebase is inside a transaction. Specifically:

1. The bridge records typed command families, but several legacy handlers still perform the actual rule/state mutation themselves. The command metadata for older attack, spell, inventory and feature calls is not yet rich enough to enforce every resource cost, target range, action-economy requirement and ownership rule in the transaction validator. Existing rules handlers remain authoritative for those paths until each call site is migrated to a complete typed command.
2. Optional item-use wrappers are installed only when their named global entry point exists. The complete active inventory-use call graph still needs a separate audit.
3. Actor lookup confirms an entity exists in the current campaign/combat state; it does not authenticate which multiplayer user is allowed to act for that entity.
4. The 5,000-entry journal capacity fails closed. Safe archival/compaction and replay-key retention beyond that capacity are not implemented.
5. The save snapshot intentionally requires JSON-compatible state. Direct DOM, function, circular, or oversized state is not accepted by the transaction boundary.
6. V32's wider attack/save and ruleset/house-rule/content-provenance audits remain separate workstreams. V33 does not mark those P0 items complete.

These are explicit migration boundaries, not hidden assumptions. The active source paths covered by this milestone are inventoried in V33_ACTIVE_SOURCE_INVENTORY.md.

## Regression coverage

tests/solo_realms_v33_action_transactions_test.cjs runs against the generated standalone runtime and covers:

- versioned request/command/transaction API;
- one revision and event per successful outer action;
- persistent journal/save flush;
- idempotent replay and idempotency-key conflict;
- stale-revision rejection;
- attack range, target existence, resource, item, action-economy and precondition rejection;
- exception rollback, no-op abort and false-result-with-mutation commit;
- async executor rejection before execution;
- nested command aggregation;
- V33 ledger save validation;
- actual V23 Director player action, continuity-event inclusion and duplicate-action suppression;
- stale Director proposals after another action commits.

The test is included in tests/run_v18.sh, so it runs with the complete V18 compatibility and V20–V33 suite.
