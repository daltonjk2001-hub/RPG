# V35 — Domain architecture and mutation ledger

**Status:** V35 is merged to `main` as part of the V33 → V34 → V35 dependency stack (PRs #50, #51 and #52). PR #53's V29 integration repairs were incorporated into PR #52 before final validation. The integrated PR #52 head `2f414b1356f4d6f9940ec79fa1e7e9e112408a51` passed Node 20 hardening, Node 22 full regression, V33 transaction/storage, V35 resource/reset and release-integrity workflows; post-merge checks were subsequently reported passing.

V35 builds on the V33 transaction boundary and V34 typed-command preconditions. It adds a persisted domain-event ledger, broader source-mutation ownership, pure precondition/planning functions, rules and DC provenance, safe data-only content import, and stricter multiplayer session authorization.

## Architecture

### Transaction and domain-event records

The campaign's `sr35` record stores a schema-versioned event ledger:

- Monotonic event sequence and ledger revision.
- Active events with actor/resource/item changes, campaign changes, operation path, V33 transaction ID, timestamp and ruleset/DC provenance.
- An event archive and validated content-pack records.
- A transaction archive containing original transaction IDs, action IDs, idempotency keys, fingerprints, revisions, command types and associated events.

The ledger snapshots the resource and item state of the hero, co-op heroes, companions, NPCs and active combat creatures, plus selected campaign ledgers such as crafting materials and campaign time. Item snapshots preserve full item records so changes to charges, rarity, attunement, properties and other fields are visible, not just stack counts.

### Capacity and replay policy

The V33 active transaction journal is compacted before it reaches its hard limit. Archived idempotency keys are checked before a new request is normalized. V35 does not silently evict idempotency tombstones: when the bounded archive has no capacity, compaction refuses and the underlying V33 capacity limit stops accepting further actions rather than allowing old action IDs to replay.

The domain event archive follows the same fail-closed principle. When both active events and their bounded archive are full, a new mutation fails instead of deleting history.

### Pure domain planning

V35 exposes pure planners for resource spends/resets, purchases, inventory consume/equip/sell, material spending, and typed attack/spell/damage/healing/death-save/movement/content-import preconditions. Their outputs are plans or explicit rejection reasons; they do not apply game effects.

The compatibility layer validates these conditions before legacy handlers run. Inventory mutation coverage includes catalog purchases, sales, equipment, potion paths (solo and co-op), supply consumption/addition, magic-item acquisition, ordinary and advanced crafting, material additions/spending, and valued spell components. Stack counts are validated as positive whole units; quantity-based component records are supported. V20 supply and V29 spell-component helpers that mutate through local inventory aliases are included in the transaction boundary. Nested legacy calls join the active transaction, and the domain observer records their mutation path in the same domain event. This is an incremental extraction boundary, not a claim that every legacy effect handler has already been rewritten as a deterministic pure function.

### Resource and reset coverage

The ledger captures resource fields and aliases used by supported classes, spell slots, pact slots, Hit Dice, action/bonus-action/reaction/movement allowances, death-save state, currency, materials, and rest/timed-effect fields. Direct reset and feature paths identified by the source audit are wrapped as transaction participants. The reset-policy table documents turn, round, short-rest and long-rest boundaries. Reactions refresh at the start of each creature's next turn; they do not refresh automatically at the end of the whole round.

The V15 class-resource implementation remains the gameplay authority for the underlying refresh rules; V35 observes and validates its invocation rather than duplicating each class's refresh formulas.

V35.1 closes a solo-turn reset mismatch: the legacy solo initiative reset now also clears Bonus Action availability and the per-turn leveled-spell lock, matching the existing multiplayer turn-start contract. The focused `tests/solo_realms_v35_resource_reset_test.cjs` suite exercises resource spend/rejection, short-rest class recovery and Hit Dice, long-rest class pools/spell slots/Hit Dice/death-state recovery, solo and multiplayer turn starts, round-boundary preservation and next-turn Reaction refresh, transaction linkage, and campaign JSON persistence. It passed **12/12** focused assertions on the integrated PR #50 head in [GitHub Actions run #46397420505](https://github.com/daltonjk2001-hub/RPG/actions/runs/46397420505), alongside the full Node 20 hardening suite.

The earlier V35 candidate hardening run [#46319674232](https://github.com/daltonjk2001-hub/RPG/actions/runs/46319674232) reported six V12/V13 multiplayer and save/feature integration failures. That result is historical and has been superseded by the V29 integration repair and subsequent full-stack validation. Those failures are not reported as failures in the current integrated PR #50 full-regression run [#46397420529](https://github.com/daltonjk2001-hub/RPG/actions/runs/46397420529), which passed on head `aa2fe737b42ef8cbcb17c63388fe710ba6630c79`.

### Rules and DC provenance

Committed V33 commands and typed d20 results receive the selected campaign profile ID/version, house-rule snapshot and DC source. The strict `dnd-2024-srd-5.2.1` profile cannot enable Solo Realms house-rule flags. The `solo-realms-v24-enhanced` profile remains separate and is not represented as a faithful 2014 rules profile.

### Multiplayer authorization

Co-op messages require a connected player record bound to the active transport connection and the per-connection session capability. Host-only Director settings/actions are rejected for Adventurers. Reconnection uses a host-issued random bearer capability; the client-generated legacy `playerKey` is no longer accepted to reclaim a stored character. Resume capabilities are removed from broadcast snapshots.

This is session/actor authorization inside the host-authoritative PeerJS model. It is not an account identity system, and the bearer capability must be protected like a password. Two-device reconnect, host migration and hostile-network testing remain release checks.

## What V35 does not claim

- All gameplay effects are not yet pure domain handlers. Legacy V17–V34 effects still execute under the V33 transaction boundary; V35 adds pure planners and a broad compatibility observer.
- The source mutation checker is lexical and function-scope based. It is a regression guard, not a formal proof that every possible JavaScript mutation pattern has been found.
- A faithful standalone 2014 rules profile is not implemented.
- Not every consequential d20/DC resolver and house-rule caller has been independently verified against the campaign profile.
- User-import rights are self-attested; the application cannot verify legal ownership or license accuracy.
- Production-grade identity, cross-device live playtests, host migration and human playtesting remain separate work.

## Validation

The canonical `tests/run_v18.sh` runner rebuilds the final runtime, runs the V35 domain and resource/reset suites, runs `tools/audit_active_mutations.py --self-test --check`, checks content provenance, and verifies release integrity.

On the earlier integrated PR #50 checkpoint `aa2fe737b42ef8cbcb17c63388fe710ba6630c79`, both full workflows passed. The later PR #52 head and its refreshed workflows are the final pre-merge evidence:

- **Node 20 V18 hardening:** [run #46397420505](https://github.com/daltonjk2001-hub/RPG/actions/runs/46397420505) — passed; V35 domain architecture **63/63** and resource/reset **12/12**.
- **Node 22 full regression:** [run #46397420529](https://github.com/daltonjk2001-hub/RPG/actions/runs/46397420529) — passed; release integrity passed.

The build generates `V35_CONTENT_PROVENANCE.json` and `pwa/content-provenance.json`; release-integrity checks recompute the recorded SHA-256 hashes. The next rules-level caller audit is tracked in [V36_RULES_AUTHORITY_SOURCE_AUDIT.md](V36_RULES_AUTHORITY_SOURCE_AUDIT.md).
