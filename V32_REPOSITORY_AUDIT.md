# V32 — Solo Realms Repository Audit and Backlog Reconciliation

**Audit date:** 29 November 2026  
**Repository:** `daltonjk2001-hub/RPG`  
**Audit baseline:** `main` commit `6f4de9e71dc8daace64ae0621bb37ed97aeae3e3`  
**Rules baseline:** `dnd-2024-srd-5.2.1` for the strict supported profile  
**Scope:** Read-only gameplay/source assessment and documentation reconciliation. No gameplay source or generated runtime behavior is changed in V32.

## 1. Executive result

V32 reconciles the V30 attack/save source audit and V31 combat-interaction repair against the current repository state. The V30 named P1/P2 findings and the V31 interaction matrix are merged to `main`. The latest Node 20 hardening, Node 22 full regression, Pages build/deployment, and post-regression publisher all succeeded on the audit baseline.

This is **not** a declaration that Solo Realms is a finished or fully rules-complete game. The remaining work is broader than the repaired attack/save findings: the complete action/transaction boundary, full damage/resource ownership, class and spell coverage, campaign state and memory, world simulation, live multiplayer, and human/device validation remain incomplete.

## 2. Repository and release evidence

- Default branch: `main`.
- Audit commit: `6f4de9e71dc8daace64ae0621bb37ed97aeae3e3`, merging PR #48.
- No open issues or open pull requests were returned by the repository queries at audit time.
- Latest Node 22 full regression: [run 974](https://github.com/daltonjk2001-hub/RPG/actions/runs/46288331984) — success.
- Latest Node 20 V18 hardening: [run 1203](https://github.com/daltonjk2001-hub/RPG/actions/runs/46288332031) — success.
- GitHub Pages build/deployment: [run 71](https://github.com/daltonjk2001-hub/RPG/actions/runs/46288331720) — success.
- Post-regression main publisher: [run 39](https://github.com/daltonjk2001-hub/RPG/actions/runs/46288413324) — success.
- The complete runner is `bash tests/run_v18.sh`; it rebuilds the standalone/PWA/Pages artifacts, validates the generated d20 inventory, and runs the V18 compatibility suites and V20–V31 regressions.

### Release evidence boundary

Green CI establishes the tested build and automated regression results on this commit. It does not establish complete D&D rules parity, model-provider deployment, Android/touch usability, real two-device network behavior, encounter balance, or a satisfying multi-session campaign.

### Repository governance observation

The GitHub branch metadata reported `main` as unprotected, with no required status checks configured. CI is running and passing, but repository settings are not currently enforcing those checks as merge requirements. V32 records this as a release-process gap; it does not change repository security settings.

## 3. V30 and V31 reconciliation

### V30 — attack and saving-throw source audit

The following named findings are closed in merged PRs:

| Finding | V32 disposition |
|---|---|
| AS-01 — Parry reaction versus natural 20 | Repaired in PR #46 |
| AS-02 — Abjure Foes targeting and typed saves | Repaired in PR #46 |
| AS-03 — Concentration save parity / duplicate roll | Repaired in PR #46 |
| AS-04 — Indomitable activation consumption | Repaired in PR #46 |
| AS-05 — Resilient save proficiency | Repaired in PR #46 |
| AS-06 — Monster action save DC propagation | Repaired in PR #46 |
| AS-07 — Direct-total attack critical result preservation | Repaired in PR #47 |
| AS-08 — Semantic d20 inventory guard | Added in PR #46 and included in the generated build |
| AS-09 — Hero-save options forwarding | Repaired in PR #47 |

**PR #46 metadata note:** its current title and description still describe the initial test-first checkpoint. The merged diff, however, includes the implementation module `source/SR30_ATTACK_SAVE_REPAIR.js`, changes to active source owners and build wiring, as well as the P1 regression suite. This audit attributes the P1 repairs to the merged code diff and passing final-runtime tests, not to the stale PR title/body alone.

These dispositions close the findings defined by the V30 audit. They do not close the wider attack, spell, class-feature, companion or monster behavior inventory.

### V31 — Help, Vex, cover and range interactions

PR #48 adds the final runtime integration and generated-build wiring for the audited interaction matrix:

- Advantage and Disadvantage sources are collected before die selection, with cancellation to one normal d20.
- Multiplayer Help is target/helper-specific, consumed by the first qualifying ally attack, and expires on the helper's next turn.
- Supported weapon-mastery dispatch is connected to active solo and multiplayer weapon attacks. Vex is target-specific and consumed by the next qualifying attack.
- Mastery hit behavior follows resolved hit state rather than HP loss, so immunity does not incorrectly suppress hit-triggered effects.
- Incapacitated, Stunned, Paralyzed, Petrified and Unconscious enemies do not threaten ranged attacks; Blinded alone does not remove the threat.
- Solo monster/stat-block attacks apply mapped terrain cover.
- Player and monster weapon attacks distinguish normal range, long range, thrown range and reach; long-range attacks receive Disadvantage and attacks beyond maximum range are rejected.
- The established Manhattan grid-distance convention is retained and documented.

The seeded final-runtime coverage is in `tests/solo_realms_v31_combat_interactions_test.cjs`, included in `tests/run_v18.sh`.

**Still partial:** the broader geometry/rules matrix for spells, areas, movement, theatre-of-the-mind and every remaining legacy/feature route; full mastery coverage for all supported properties; and live solo/two-device confirmation.

## 4. Confirmed remaining work

The priorities below distinguish correctness foundations from larger gameplay expansion. They are not new open GitHub issues; they are the reconciled work inventory.

### P0 — Correctness and architecture foundations

**V32-P0-01 — One consequential-action transaction boundary**

- Define typed action request, adjudication plan, command, result, event and campaign-revision contracts.
- Add transaction IDs/idempotency keys for attacks, rolls, damage, rewards, item use, spell costs and time advancement.
- Validate resource costs, ownership, targets, range and preconditions before commitment.
- Separate pure mechanics from rendering, storage, network and model calls.
- Reject stale connected responses and prevent retries/reconnects from committing an action twice.

**V32-P0-02 — Exhaustive active/legacy source inventory**

- Continue tracing direct-die companion, class-feature, monster, spell and other legacy paths.
- Distinguish reachable implementations from superseded historical handlers.
- Inventory attack/save/reroll/automatic-outcome behavior through final wrappers.
- Maintain explicit, justified allowlists for initiative, ability checks, death saves and specialized procedures.
- Extend source checks where current scanner heuristics do not cover modern JavaScript expression/function forms.

The d20 scanner is a valuable regression guard, not a complete semantic parser or proof that every attack/save-like calculation has been found.

**V32-P0-03 — Ruleset and DC provenance adoption**

- Audit every consequential resolver for the selected campaign rules profile.
- Ensure strict 2024 and Solo Realms Enhanced options cannot leak into one another.
- Preserve stored profile choices through save migration.
- Explain and record the DC/rules source used for each committed outcome.
- Keep Enhanced explicitly separate from a faithful 2014 rules profile.

**V32-P0-04 — House-rule boundary**

- Trace each house-rule switch to every active caller.
- Add strict-versus-Enhanced regression pairs.
- Keep player-experience preferences and Director personality separate from mechanics configuration.

**V32-P0-05 — Content provenance and import boundary**

- Track source, version, license, attribution and checksum for distributed packs.
- Distinguish original, SRD-derived, third-party open, user-imported and reference-only content.
- Validate imported records before they affect campaign state or executable behavior.

### P1 — Complete the supported core player experience

**V32-P1-01 — Action economy and resources**

- Create one ledger for Action, Bonus Action, Reaction, movement, Magic actions and resource costs.
- Complete feature-specific costs and reset timing for classes, spells, items, Ready, opportunity attacks and monsters.
- Test invalid, interrupted, repeated and turn-boundary cases in solo and multiplayer.

**V32-P1-02 — Damage/effect transaction**

- Inventory all remaining direct HP writes and every damage owner.
- Standardize critical dice, flat bonuses, resistance, immunity, vulnerability, Guard, temporary HP, downed effects and repeat saves.
- Preserve one-shot source markers within only their owning transaction.
- Cover multi-hit actions, multiple damage sources and save/load boundaries.
- Complete companion and legacy direct-die critical policy.

**V32-P1-03 — Conditions, movement and death/revival**

- Complete remaining direct condition/state writes and unusual-creature metadata.
- Finish supported spell/monster repeat-save wording, event ordering and persistence.
- Complete non-grid movement and remaining displacement/teleport paths.
- Finish alternate revival routes, replacement-body world placement, Long Rest UI/lifecycle edges and live continuation.

**V32-P1-04 — Character progression and equipment**

- Validate supported class and subclass features at every unlock level.
- Complete character-creation prerequisites, origin choices, ability-score generation, feats/ASIs and multiclass progression.
- Complete supported species traits, equipment schemas, ammunition, don/doff, improvised weapons, encumbrance and class-resource persistence.

**V32-P1-05 — Spell system**

- Complete prepared/known spell and spellbook rules.
- Audit spell-slot progression, Pact Magic, recovery and upcasting.
- Complete components, focuses, material costs, casting-time and interruption cases.
- Complete structured target/range/area/line-of-effect data.
- Finish concentration ownership, repeat saves, ongoing effects, scaling, rituals and supported magic-item behavior.

**V32-P1-06 — Director adjudication and player intent**

- Improve intent classification beyond keyword-first heuristics.
- Cover pronouns, target references, negation, quoted text, corrections, multi-step requests and ambiguous inputs.
- Keep deterministic rules services authoritative and require safe fallback for malformed or stale model output.
- Expand scenario tests for routine, difficult, impossible and unsupported actions.

**V32-P1-07 — Canonical campaign state and memory**

- Establish stable IDs and campaign revisioning.
- Separate canonical facts, observations, rumors, hypotheses, NPC beliefs and player knowledge.
- Record event provenance and affected entities.
- Make consequential actions reconstructable and retry-safe.
- Preserve identity, relationships and knowledge boundaries through save/export/import and migration.

**V32-P1-08 — NPCs, factions and campaign generation**

- Add feasible NPC goals, schedules, memory, motives and relationship dimensions.
- Add companion autonomy boundaries and rival parties.
- Add deterministic faction/settlement scheduling and causal world events.
- Build validated situation and clue graphs, villain plans, dungeon topology and campaign packages with redundant discovery paths.

**V32-P1-09 — Exploration and player experience**

- Complete lighting/vision, noise, searching, traps, hazards, travel routes, weather, navigation and rest procedures.
- Add validated gathering, crafting, repairs, downtime and stronghold progression.
- Unify Adventure, character sheet, map, Journal, inventory, NPC and combat views over committed campaign state.
- Improve touch, accessibility, keyboard and offline-PWA behavior.

**V32-P1-10 — Connected AI production readiness**

- Verify actual Worker deployment and production configuration.
- Add campaign-scoped identity/authorization where private connected campaigns require it.
- Add quotas, cost budgets, request IDs, timeout/fallback, telemetry and safe log redaction.
- Evaluate provider behavior with the same seeded scenarios.
- Preserve fully usable offline play for locally supported mechanics.

### P2 — Co-op and release confidence

**V32-P2-01 — Real multiplayer authority**

- Define player/character ownership, permissions and private/party/public knowledge.
- Add authoritative command ordering, revision checks and deterministic conflict handling.
- Verify duplicate/retry protection through disconnect, reconnect, host changes and concurrent actions.
- Run documented two-device sessions for movement, targeting, saves, conditions, casting, death/revival and save restore.

**V32-P2-02 — Human, browser and device acceptance**

- Test first-time, casual, experienced, rules-focused and exploit-seeking players.
- Run extended multi-session campaigns.
- Test desktop, Android, PWA install/update/offline, export/import and recovery.
- Evaluate pacing, balance, campaign continuity, accessibility and player agency.
- Publish known limitations and supported-content boundaries.

### P3 — Optional scope, not a core-release blocker

- A separate faithful 2014 Fifth Edition profile.
- Older editions and other TTRPG rules engines.
- Complete non-SRD sourcebook and official-setting packs, subject to licensing.
- Broad cosmology/deity/history reference catalogs and advanced world-economy simulation.

## 5. Dependency order

The existing roadmap remains authoritative. The next engineering work should follow this order:

1. **Phase 1 / P0:** explicit domain boundary, transaction safety, source inventory and ruleset provenance.
2. **Phase 2–3 / P0–P1:** reliable Director contract and complete core mechanics.
3. **Phase 4 / P1:** canonical campaign state, events, facts and memory.
4. **Phase 5–8 / P1:** NPCs, world simulation, campaign generation, exploration and crafting.
5. **Phase 9–10 / P1:** coherent player experience and verified connected-AI operations.
6. **Phase 11–12 / P2:** production co-op and human/device release validation.

Do not build autonomous NPC/world behavior on top of campaign facts or actions that cannot yet be reliably committed, reconstructed and attributed.

## 6. V32 disposition

**Completed in V32:**
- Reconciled V30 P1/P2 findings and V31 interaction fixes against current merged PRs and source/test documentation.
- Verified latest main-branch Node 20, Node 22 and Pages release evidence.
- Refreshed the backlog, roadmap, rules-coverage dashboard and README to identify the V31 baseline.
- Recorded the unprotected-main / missing required-checks governance gap.
- Preserved all remaining partial scopes instead of incorrectly promoting them to complete.

**Not done in V32:**
- No gameplay source change.
- No new spell, class, monster, NPC, campaign or multiplayer feature.
- No claim of full rules parity or live playability.
- No implementation of the next transaction/action-economy phase.

**Next handoff:** V33 should begin with the transaction/action boundary and a verified active-source inventory. V32 ends here; no V33 work is included.
