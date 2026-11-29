# Solo Realms — Full System Gap-Closure Program

**Baseline:** `main` at `c252268923cd1012821c0e60464b82a00972ce4b` (post-merge release-assets build)
**Development branch:** `feature/full-system-gap-closure`
**Purpose:** close the known implementation and integration gaps before scheduling the final comprehensive test and acceptance pass.

## Operating rules

1. Keep the deployed `main` stable. All implementation work lands on this branch through reviewable commits and a pull request.
2. Do not describe a feature as complete merely because a module, parser, UI control, or isolated regression exists. It must be connected to the actual player/Director/combat/save flows that use it.
3. Preserve the 2024 SRD 5.2.1 rules boundary. Clearly label any optional house rule; never silently substitute one for a printed rule.
4. Keep deterministic mechanics authoritative. Connected AI may propose language and a constrained plan, but it cannot secretly change dice, DCs, resources, eligibility, or committed game state.
5. Keep character level, player-experience preference, and actual character capabilities separate.
6. Long durations are campaign/game time, not real-world waiting. Interrupted activities must persist and recover safely.
7. Do not run the final full regression, V18 hardening, or release/deployment acceptance until the implementation work is frozen. Once frozen, run the complete test matrix against one exact commit, fix failures, then rerun the complete matrix.
8. Human/device acceptance is a separate gate after automated verification. Do not represent simulated tests as physical-device or human playtests.

## Definition of complete

A system is complete only when all applicable items are present:
- rules-correct deterministic resolver;
- all active solo, multiplayer, companion, monster, spell, legacy, and Director callers routed through that resolver;
- usable player/DM interface and clear unsupported-action feedback;
- resource, turn, world-clock, and consequence behavior committed exactly once;
- save/import/migration persistence;
- unit, integration, end-to-end, adversarial, and release tests;
- live browser/PWA/Android and two-device acceptance where the system uses those interfaces.

## Phase 0 — Reconcile the source of truth

- [ ] Reconcile the older V29 "Explicit remaining gaps" section with later V29.70–V29.76 changes; remove claims that tactical destination selection, supported tactical companion transport, or occupied-arrival consequences are still wholly unimplemented.
- [ ] Keep non-combat/world-map travel teleport, remote multiplayer passenger consent, arbitrary world coordinates, and remaining special spell displacement explicitly open.
- [ ] Reconcile the rules coverage matrix with current code, tests, V18 report, and deployed artifact.
- [ ] Create a traceability index: each open row must name its owning module, active callers, UI surface, persistence shape, tests to add, and live acceptance requirement.
- [ ] Add a release gate that prevents a stale Partial/Implemented claim from being promoted without evidence.

## Phase 1 — One authoritative rules and combat pipeline

### 1A. D20 checks, saves, attack rolls, and advantage
- [ ] Trace every active check/save/attack caller across solo, multiplayer, companion, monster, spell, class-feature, opportunity, legacy, and Director-proposed paths.
- [ ] Route all callers through the typed V25 rules contract; remove direct natural-roll comparisons and locally reimplemented modifiers where they bypass the contract.
- [ ] Complete group checks, opposed checks/contests, passive scores, repeat attempts, feature-set DCs, and source-aware DC explanation.
- [ ] Complete the Advantage/Disadvantage source matrix, cancellation, rerolls, immunity/exception rules, and source provenance.
- [ ] Add player-facing voluntary saving-throw failure choice; preserve automatic failure imposed by conditions as a distinct rule.
- [ ] Complete Legendary Resistance choice, daily usage, encounter messaging, and reset on the actual monster long-rest lifecycle.

### 1B. Initiative and turn order
- [ ] Implement Alert's willing-ally Initiative Swap after rolls and before turn one, with consent and no silent host override.
- [ ] Complete solo/companion tie resolution, mixed monster ties, identical-monster grouping, Surprise, Alert, and condition inheritance.
- [ ] Complete the single authoritative per-creature turn ledger for Action, Bonus Action, Reaction, movement, Sneak Attack, class resources, and spell restrictions.
- [ ] Complete reconnect, host-authority, stale turn, duplicate request, and concurrent action handling.

### 1C. Action economy and feature timing
- [ ] Audit every class/subclass/feat/item/monster action for Action, Bonus Action, Reaction, free action, no action, and per-turn timing.
- [ ] Make Ready require the right resources and support player-defined trigger and declared response instead of only a simplified gate.
- [ ] Complete opportunity attack, reaction spell, defensive reaction, class feature, and legendary action edge cases.
- [ ] Make resource commitment transactional and idempotent across failures, stale prompts, retries, save/restore, and multiplayer host responses.

### 1D. Damage, mitigation, critical hits, and death transitions
- [ ] Route every player weapon, companion, monster, spell, feature, opportunity, multiattack, beam, and legacy damage write through the typed damage transaction.
- [ ] Eliminate untracked direct HP writes; represent every hit/beam as a discrete event with stable idempotency keys.
- [ ] Complete ordering for temporary HP, Guard, resistance, vulnerability, immunity, critical dice, flat modifiers, downed damage, massive damage, and death-save failures.
- [ ] Complete source-aware damage and repeat-save processing for all supported condition and monster-feature wording.
- [ ] Preserve and normalize every death/stable/recovery state through autosave, JSON export/import, migration, and multiplayer roster transitions.

### 1E. Conditions, grapples, and movement
- [ ] Complete per-instance condition semantics and trace every condition effect into every active caller, including player feature timing and harmful Charmed actions.
- [ ] Replace manually-entered Frightened visibility with scene/position/cover/obstruction-aware visibility, while preserving explicit DM overrides and fail-closed behavior when visibility is unknown.
- [ ] Cover abstract/theater-of-the-mind movement with multiple enemies and source-aware fear rules.
- [ ] Finish the unusual/custom creature anatomy and equipment/shield/off-hand metadata catalogue, with explicit conservative behavior for unknown data.
- [ ] Decide and implement a safe multi-target grapple UX/model without violating single-occupant grid invariants.
- [ ] Finish cross-device grapple challenge, escape, cancellation, forced displacement, and save/import continuity.

## Phase 2 — Complete character identity and progression

- [ ] Audit the six ability scores, derived modifiers, score caps, temporary modifiers, and every character-sheet consumer.
- [ ] Finish proficiency and expertise eligibility, multiclass progression, duplicate feature handling, tool proficiencies, custom backgrounds, and feature-specific bonuses.
- [ ] Implement and verify all twelve 2024 core class progressions, level gates, feature choices, resources, recharge timing, and multiclass interactions.
- [ ] Implement the supported subclass catalogue with every feature, level requirement, resource, action timing, and interaction represented as structured data.
- [ ] Finish ancestry/species, origin, background, lineage, trait, and ability-score origin rules; cover every supported species transformation outcome.
- [ ] Complete level-up flow from XP/advancement through ASIs, feats, class/subclass choices, HP, spell resources, and validation.
- [ ] Validate feat prerequisites, exact effects, stacking, replacement, and multiclass compatibility.
- [ ] Complete inventory/equipment state: all supported armor/weapons/shields, don/doff, ammunition, thrown/improvised weapons, properties, weapon mastery, and encumbrance.
- [ ] Build a single per-character resource ledger for class uses, spell slots, Pact Magic, rests, charges, and recovery.

## Phase 3 — Complete spellcasting and magic

- [ ] Produce a versioned SRD spell coverage inventory with provenance, missing-entry detection, and schema validation.
- [ ] Convert supported spells to structured effect definitions: targets, attack/save type, range, area, damage/healing, conditions, repeat saves, concentration, duration, and exceptions.
- [ ] Route every solo, multiplayer, companion, and legacy spell attack/save/damage path through the shared contracts.
- [ ] Complete spell preparation/known rules, slot progression, multiclass slots, Pact Magic, upcasting, recovery, and once-per-turn restrictions.
- [ ] Complete casting-time, range, target, component, material value/consumption, duration, concentration, interruption, and spell-specific exception handling.
- [ ] Complete concentration: exact DC, all damage events, incapacitation, multiple damage sources, ending/expiry, and save/import.
- [ ] Complete area templates, grid geometry, point of origin, obstruction/line of effect, cover, occupancy, and friendly-fire handling.
- [ ] Complete ritual and bespoke spell procedures with explicit structured rules instead of description-only inference.
- [ ] Complete teleportation: non-combat/world-map placement, arbitrary-coordinate model, remote passenger consent, stale prompt cancellation, and supported spell-specific displacement. Preserve the already implemented tactical destination picker, Dimension Door solo companion transport, and occupied-arrival damage semantics.
- [ ] Complete long-cast continuity for both out-of-combat clock segments and six-second in-combat Magic actions, including interruption and all resource paths.

## Phase 4 — Death, recovery, and resurrection

- [ ] Complete the source-aware attack/damage/death audit for every attack class and downed target route.
- [ ] Complete the player-facing recording and editing of death cause, old-age death, body integrity, and missing vital parts.
- [ ] Complete all Reincarnate species traits and player-facing lineage/trait choice after the species roll.
- [ ] Complete True Resurrection's new-body world-space placement and every restoration rule.
- [ ] Complete all spell exclusions, component ownership/value/consumption, casting time, concentration, and interruption.
- [ ] Complete alternate solo-companion, party, legacy, and noncombat revival/healing routes.
- [ ] Complete full Long Rest UI recovery and class resource lifecycle.
- [ ] Verify persistence/import of every death, stabilization, recovery, resurrection, penalty, and caster-tax state.

## Phase 5 — Campaign procedures and encounter balance

- [ ] Complete exploration, social, travel, survival, and tactical procedures as first-class player-facing loops, including failure-forward outcomes.
- [ ] Complete formal Short Rest/Long Rest eligibility, interruption, watch/time advancement, supply consumption, and class-specific recovery.
- [ ] Build encounter calculator inputs for party composition/level, enemy count/CR, terrain, resources, action economy, and difficulty.
- [ ] Implement XP budgets and encounter pacing guidance using documented assumptions; label estimates and avoid false precision.
- [ ] Complete monster action selection, morale, tactics, target choice, legendary behavior, and downed-target intent.
- [ ] Verify world-clock events, pressure, timers, and activity scheduling across save/restore and large time jumps.

## Phase 6 — Director and campaign intelligence

- [ ] Improve intent extraction, negation/quotation handling, implicit compound actions, and ambiguity handling.
- [ ] Make character capability reasoning use actual level, features, inventory, spell access, condition, position, resources, and scene context.
- [ ] Complete multi-step intent sequencing without silently skipping intermediate checks or outcomes.
- [ ] Make failure and success narration derive from committed game state and actual consequences.
- [ ] Improve tactical monster decisions and encounter-aware use of Legendary Resistance, resources, and target priorities.
- [ ] Strengthen campaign continuity: NPC/faction memory, unresolved consequences, clues, quest dependencies, time, and player-authored direction.
- [ ] Keep player-experience preference limited to explanation depth; never let it alter mechanics or outcomes.
- [ ] Make connected model output optional and strictly validated, with deterministic offline fallback.

## Phase 7 — Persistence, platform, UX, and rules reference

- [ ] Complete full save/load/export/import round-trip coverage for each mechanic, legacy schema, remote player, companion, pending action, and interrupted activity.
- [ ] Ensure no duplicate resource spends, duplicate rewards, duplicate damage events, or lost actor state after retries and reconnects.
- [ ] Complete player-facing status views for character, active combat participants, enemies, and conditions with source/duration clarity.
- [ ] Complete accessible mobile/desktop layouts, touch targets, modals, cancel/back flows, and clear unavailable-mechanics messaging.
- [ ] Generate the quick rules reference from the same versioned registry used by the resolvers.
- [ ] Add a versioned glossary linked to the authoritative mechanic and a clear explanation for every unsupported or ambiguous mechanic.
- [ ] Verify offline-first operation and the distinction between local saves and portable JSON; cloud sync remains a separate product decision, not an implied capability.

## Phase 8 — Final testing and acceptance (after implementation freeze)

This phase is intentionally deferred until Phases 0–7 are implemented and reviewed.

- [ ] Run focused unit and integration tests for each changed subsystem.
- [ ] Run complete regression, V18 hardening, release-integrity, and production-build workflows on one exact SHA.
- [ ] Run adversarial scenarios: stale events, duplicate requests, invalid inputs, boundary rules, reloads mid-action, interrupted casts, concurrent host/guest actions, and corrupted/legacy saves.
- [ ] Play the entire campaign as a new player, casual player, experienced player, veteran, and expert without confusing player experience with character level.
- [ ] Play level 1 through high-level progression, including multiclass, subclass, feat, equipment, and spell changes.
- [ ] Conduct real browser, PWA, Android touch, host/guest two-device, reconnect/resume, and cross-device save/import sessions.
- [ ] Conduct extended human campaigns and record usability, balance, pacing, difficulty, exploit, and enjoyment feedback.
- [ ] Fix failures and rerun the full matrix; publish only from the exact verified commit.

## Current constraints and non-goals

- The game is not to be called "complete 2024 D&D coverage" until every applicable matrix row and live acceptance gate is closed.
- Automated VM tests do not prove that a physical Android device or real two-device session works.
- The built-in Director is deterministic and offline; a connected model is optional, not a requirement for basic play.
- Non-combat/world-map teleport and arbitrary unbounded coordinates require an explicit world-space position model; do not invent grid coordinates to pretend this is solved.
- The multi-target grapple and companion passenger flows must respect multiplayer consent, ownership, occupancy, and host authority.
- Keep each subsystem's unsupported cases visible to the player/DM rather than silently approximating.


## Branch implementation log (not yet test-verified)

The following targeted changes have been made on `feature/full-system-gap-closure`; their regression cases are authored but intentionally not executed until the implementation freeze:

- **V29 source visibility:** tactical Frightened checks now resolve source actors among active participants, campaign companions, and NPCs; recompute line of sight against the current tactical map; reject hidden sources and invisible sources the affected creature cannot see; and recognize see-invisibility capability. When no usable tactical map/coordinates exist, an explicit scene visibility fact remains required. Tests now cover wall obstruction, source invisibility, see-invisibility, and campaign NPC source lookup.
- **Voluntary save failure:** the Adventure rules panel exposes the existing V28 one-shot choice, with controls to set/clear the next-save failure. The save adapter consumes the choice once, even when the dice result would otherwise succeed. Tests cover natural-20 voluntary failure and non-leakage into the following save. A contextual prompt at the time a save is requested is still open.
- **Condition management:** the shared condition panel now resolves campaign companions and NPCs as well as player characters, remote party members, and active enemies. It displays parsed Legendary Resistance uses and permits a DM/player to explicitly mark an individual creature's Long Rest completed; an enemy is not automatically refreshed because the party rested. Tests cover companion/NPC targeting, source-linked conditions, counter display, and reset behavior.
- **Typed damage integrity:** Dimension Door occupied-arrival failure now fails closed rather than directly editing HP when its canonical hero/creature damage service is unavailable. Dragonborn Breath Weapon requires the canonical saving-throw and damage services before committing a use. Petrified enemy damage now temporarily applies its all-damage resistance and delegates to the existing typed damage transaction instead of reimplementing a direct HP write. Tests authored for the teleport missing-service failure path.
- **Documentation reconciliation:** corrected the pre-V29.70 stale condition/teleport gap list and updated V25/V27/V28, the rules coverage matrix, and README to match current code and branch work.

**Important:** These are source changes and added acceptance cases, not verified behavior yet. No tests have been run on this branch, by design. The remaining phases and their checkboxes remain open until each subsystem is actually implemented, reviewed, and then tested in the final freeze phase.


### Initiative implementation increment

- Added a host-authoritative Alert Initiative Swap flow to the existing combat UI and COMBAT message handler. The Alert user selects an ally, a remote ally must consent from their own client, and a solo campaign companion requires an explicit local confirmation. The implementation swaps the two rolled initiative scores, reorders the active initiative list without rerolling, tracks once-per-Alert-character use, and closes the window when the first combat turn begins.
- Authored regression scenarios for Alert eligibility, invalid consent source, score exchange/order, independent swaps by multiple Alert users, duplicate use, and the first-turn cutoff. These are not executed until final testing.


### Director intent sequencing increment

- Extended the deterministic compound-action guard to recognize comma-only and conjunction-only action sequences when the next clause begins with a recognized independent action verb or explicit first-person intent. Risk filtering still decides whether each clause is consequential; the action detector does not split description lists, ordinary dialogue, quoted NPC speech, or a reported NPC action.
- Added unexecuted regression cases for three comma-separated risky actions, two conjunction-separated exploration actions, descriptive commas, NPC continuations, and quoted NPC dialogue. Nested clauses and ambiguous/coreferential sequences remain open.


### Alert eligibility and stale-request hardening

- Matched Alert swap eligibility to the SRD: neither the Alert character nor the selected ally may be Incapacitated; neutral NPCs and hostile combatants are not selectable as allies.
- Added stale-request pruning and revalidation when participants disconnect, become ineligible, or the pre-first-turn window closes. Duplicate pending requests are rejected.
- Added unexecuted coverage for an Incapacitated Alert source, an Incapacitated ally, a neutral NPC, and selected-ally disconnect before consent.


### 2024 encounter-budget calculator increment

- Added the official 2024 SRD 5.2.1 per-character XP budget table for levels 1–20. Mixed-level parties add each character's separate Low/Moderate/High budgets. The calculator compares raw monster XP against those totals and deliberately does not apply the 2014 monster-count multiplier.
- Added an Adventure-page DM tool with player-party auto-detection, optional campaign companions, editable monster name/XP/quantity rows, validation that refuses missing XP or invalid levels, persistent draft state, and a clear above-High result. It warns that XP is guidance and situational details still require DM review.
- Added unexecuted V18 acceptance cases for mixed levels, no multiplier, above-High results, invalid XP/levels, companion inclusion, and rendered UI. Encounter balance remains Partial pending final execution, situation analysis, and actual playtest calibration.
- Rules reference: [D&D Beyond Basic Rules — 2024 DM's Toolbox encounter XP budgets](https://www.dndbeyond.com/sources/dnd/br-2024/dms-toolbox).


### Short Rest / Long Rest time correction increment

- Corrected the active V21 player-action path so an explicit Short Rest advances 60 in-game minutes and an explicit Long Rest / overnight rest advances 480 in-game minutes. Unspecified rest defaults to the shorter one-hour activity; it no longer silently consumes an eight-hour rest. This uses the existing campaign minute clock and does not create real-world waiting.
- Long Rest behavior continues to consume food and recover additional fatigue; Short Rest consumes no ration and receives only the shorter activity's fatigue relief. This change intentionally does not claim full rules recovery: Hit Dice selection/spending, class feature and spell slot refresh, eligibility, interruption, and all recovery edge cases remain open.
- Added unexecuted V21 acceptance cases for duration classification, exact 60/480 minute advances, watch rollover, and Short Rest not consuming a ration. No test has been run.


### Shared concentration damage increment

- Centralized normal concentration checks at the V29 typed damage boundary for solo player damage, multiplayer hero damage, and creature damage. The transaction measures post-mitigation HP plus temporary-HP loss; fully Guard-prevented damage causes no save. Each separate resolved hit can trigger its own check, while nested wrappers de-duplicate the same transaction.
- Uses the shared Constitution save resolver with the standard DC (10 or half damage taken, whichever is higher). Incapacitated, dead, or unconscious targets automatically lose concentration. It recognizes both the current `target.concentration.spell` summary and older active-effect-only concentration records. Removed the separate V18 solo monster-damage concentration save to avoid double rolling; pending long-cast interruption remains its own process.
- Authored unexecuted cases for solo success/failure, temporary HP, Guard prevention, multiplayer hero damage, creature damage, multiple separate hits, legacy effect-only records, and creature temporary HP. The concentration matrix remains Partial pending final execution, all grant/end/expiry path audits, and direct-HP-write completion.


### Shared concentration damage increment

- Centralized normal concentration checks at the V29 typed damage boundary for solo player damage, multiplayer hero damage, and creature damage. The transaction measures post-mitigation HP plus temporary-HP loss; fully Guard-prevented damage causes no save. Each separate resolved hit can trigger its own check, while nested wrappers de-duplicate the same transaction.
- Uses the shared Constitution save resolver with the standard DC (10 or half damage taken, whichever is higher). Incapacitated, dead, or unconscious targets automatically lose concentration. It recognizes both the current `target.concentration.spell` summary and older active-effect-only concentration records. Removed the separate V18 solo monster-damage concentration save to avoid double rolling; pending long-cast interruption remains its own process.
- Authored unexecuted cases for solo success/failure, temporary HP, Guard prevention, multiplayer hero damage, creature damage, multiple separate hits, legacy effect-only records, and creature temporary HP. The concentration matrix remains Partial pending final execution, all grant/end/expiry path audits, and direct-HP-write completion.


### Group and opposed ability-check increment

- Added `sr25ResolveGroupAbilityCheck`: each participant resolves through the shared typed V25 ability-check resolver with their own skill/ability/modifier and Advantage/Disadvantage; the group succeeds when at least half succeed.
- Added `sr25ResolveOpposedAbilityChecks`: two typed ability-check totals are compared, and a tie returns no winner rather than silently favoring either side.
- Added unexecuted scenarios for 2-of-3 success, 1-of-3 failure, participant Advantage/Disadvantage, opposed winner/tie, and malformed input. The helpers are not yet connected to every group stealth, social contest, chase, grapple, or Director call site, so ability-check coverage remains Partial.


### Multiclass proficiency derivation increment

- Added `sr25CharacterLevel`: uses a valid explicit total character level, otherwise sums `classLevels` entries. Skill proficiency/Expertise now uses that derived total when the cached `level` field is missing. Added unexecuted tests for a 2 Fighter / 3 Rogue character deriving level 5 and for a valid explicit total level taking precedence over stale class-level values.
- This does not complete multiclass class features, spell-slot progression, or every level-dependent consumer; those remain open.


### Trusted group/contest request integration increment

- Added explicit structured mechanics `group-ability-check` and `opposed-ability-check` to the V25 mechanic-request contract. Validation enforces a DC for group checks, 1–20 unique participants for groups, exactly two for an opposed check, and per-participant skill/ability identifiers.
- Director/client request context cannot inject rolls, numeric modifiers, Advantage, or Disadvantage. Added `sr25ResolveStructuredAbilityCheckRequest`, which resolves participant IDs against a trusted actor resolver, derives bonuses from actual character records, and generates dice locally.
- Added unexecuted V25 tests for trusted actor resolution, group result, opposed comparison, missing actors, and injection rejection. The helper is now available for integration, but every live gameplay call site (social contests, party stealth, grapple/chase, and Director) still needs migration.


### Registry-generated quick reference increment

- Added an expandable Adventure Quick Rules Reference generated from the V25 typical DC ladder and the V29 condition registry when available. It covers check/attack natural-roll distinctions, group/opposed check outcomes, concentration saves, fictional rest durations, and the current registered condition names.
- The panel explicitly says that it is not a complete rules glossary and that class-specific rest recovery still has additional eligibility/resource rules. Added unexecuted tests for DC-ladder values, mechanics summary text, and the visible scope warning. Spell, class, feat, and item rules remain to be covered comprehensively.


### Player-facing rest choice increment

- Replaced the ambiguous single `Make camp / rest` shortcut with separate buttons: `Short Rest · 1 in-game hour` and `Long Rest · 8 in-game hours`. They submit explicit action text that routes through the V21 rest-duration parser.
- Added an unexecuted V20 Adventure panel assertion for both button labels and data actions. The underlying rest resource recovery, Hit Dice spending, class feature recovery, interruption, and eligibility work remains open.


### Verified character capability context increment

- Added a bounded `sr24DirectorCapabilitySnapshot` built from the active character record. It exposes recorded character identity/class/ancestry/background, total/class levels, six abilities, training and Expertise, known feats, recorded spell-access lists, inventory/equipment, tracked resource pools, HP, and active conditions. It reports field availability rather than filling absent fields with guessed values.
- Connected adjudication and resolved-outcome narration prompts now include this snapshot. The prompt explicitly forbids inferring item possession, spell access, proficiency, resources, or feature eligibility from player narration; unknown fields remain unknown. The deterministic game engine still owns the actual eligibility and resource transaction.
- Added unexecuted V24 cases for complete and sparse character records and for the prompt's no-inference policy. Final test and real campaign acceptance remain deferred.


### Hit Dice and rest eligibility implementation increment

- Added a versioned per-character `_sr29HitDice` ledger derived from recognized class names and recorded class levels, including separate die pools for multiclass characters. Unknown class/level records are not guessed.
- Completed Short Rest now exposes one-die-at-a-time controls, rolls the corresponding class Hit Die, adds Constitution modifier (minimum 1), prevents HP overflow, and records pool expenditure. The player chooses when to finish the Short Rest. Ledger and pending state use ordinary character serialization.
- Long Rest recovery now restores HP to maximum, restores all spent Hit Dice, reduces Exhaustion by one, and keeps existing resurrection penalty/caster tax/Dragonborn recovery logic. The last-completed-rest world minute persists per character and enforces the 16-hour cooldown.
- Both rests require at least 1 HP and are blocked during active combat. The V21 action resolver advances only campaign time (1 hour / 8 hours); it does not start real-world timers. Added unexecuted V29/V21 acceptance cases for multiclass pool sizing, die roll + Constitution, HP cap, JSON round trip, exhaustion, cooldown, HP threshold, and active-combat rejection.
- Still open: map every class/subclass/item resource to exact short/long-rest recharge metadata, interrupted-rest/world-event handling, all actor roster edge cases, and final regression/device acceptance.
