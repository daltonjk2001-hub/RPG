# Solo Realms — D&D Reference-to-Implementation Backlog

**Document type:** Current implementation audit and dependency-ordered work backlog  
**Audit baseline:** V33–V35 integrated architecture merged to `main`; V36 source-audit checkpoint branched from `826fe5c82bd4f12da06b317d3777e3cdb1734a93`  
**Audit date:** 30 November 2026  
**Rules baseline:** Dungeons & Dragons 2024 Systems Reference Document 5.2.1 for the strict supported profile  
**Purpose:** Translate the six-pillar D&D Complete Master Reference into evidence-linked Solo Realms work, acceptance criteria, and a safe implementation order.

This document is the operational code-level backlog. The implementation roadmap remains the authority for release phases and dependency order; DND_RULES_COVERAGE.md remains the detailed rules-mechanics coverage ledger for Parts I–III and Appendices A–B. This backlog joins those records to the wider setting, Dungeon Master, worldbuilding, edition, content, and release goals. The V32 point-in-time reconciliation is recorded in [V32_REPOSITORY_AUDIT.md](V32_REPOSITORY_AUDIT.md).

---

## 1. Executive decision

Solo Realms has a substantial cumulative V19–V34 foundation. The current repository includes a browser/PWA campaign game, character and progression systems, rules and spell foundations, stat-block-driven monster actions, tactical and theater-of-the-mind combat, persistent NPC/world foundations, Director-first natural-language play, an optional connected AI Director gateway, local campaign saves, and a broad automated regression suite.

V34 is a meaningful typed-command-precondition milestone, not a finished game. The project is **not yet a complete 2024 D&D rules implementation**, a faithful 2014 rules profile, a full implementation of every class/subclass/spell/monster option, a complete simulation of every official campaign setting, or a proven autonomous multi-session Dungeon Master.

The current build has working foundations across all three D&D pillars. V33 supplies a revisioned transaction boundary; V34 adds typed precondition validation for named live attack, spell, feature-resource, inventory, healing/damage, death-save, rest, movement, and monster-action paths. Existing legacy mechanics functions still execute inside that boundary, so full domain extraction, exhaustive call-site coverage, and separate solo/multiplayer authority remain partial. V30 repaired its seven P1 and two P2 attack/save findings, and V31 repaired the audited Help/Vex/cover/range interactions; neither increment establishes complete rules parity or a unified action transaction boundary. A feature being represented in a catalog, exposed in a menu, or covered by one unit test is not enough to call it complete.

### Recommended strategy

1. Preserve the existing campaign experience, save compatibility, offline mode, and generated build structure.
2. Finish the source-level audit of rules and feature call paths before adding more isolated rules.
3. Keep one versioned campaign rules contract and progressively move consequential mechanics behind explicit, testable services.
4. Complete combat, action economy, damage, conditions, saves, spells, character progression, and resource transactions through the actual player-facing paths.
5. Establish canonical campaign entities, facts, events, revisions, and knowledge boundaries before increasing NPC or faction autonomy.
6. Expand world simulation, clue/situation graphs, and campaign generation on top of that canonical state.
7. Keep The Chronicler an interpreter, planner, and narrator whose proposals are validated by deterministic game systems; it must not become a second rules engine.
8. Prove the result through repeatable CI, save/import testing, real browser/device checks, two-device co-op, and human multi-session playtests.

**Next engineering emphasis:** extend typed commands to every active resource and inventory path, extract pure rules/domain handlers from legacy mechanics, complete the remaining P0 ruleset/house-rule/content audits, and verify multiplayer actor authority before building larger campaign simulation. Avoid creating another standalone feature that bypasses the existing rules or state owners.

---

## 2. Audit method and status vocabulary

The backlog distinguishes implementation evidence from completeness and live-use evidence.

| Status | Meaning |
|---|---|
| **Implemented for stated scope** | The named behavior is represented in the canonical source, has relevant validation/tests, and works through the verified path described. It does not imply every rule variant or edge case is complete. |
| **Partial** | Some code or tests exist, but source coverage, exceptions, integration, persistence, player-facing behavior, or validation is incomplete. |
| **Missing** | No complete implementation has been established for the stated capability. |
| **Needs live verification** | Automated checks exist, but real browser, Android/mobile, two-device multiplayer, provider deployment, accessibility, balance, or human play has not confirmed the behavior. |
| **Reference-only** | Information may be stored or displayed as lore/reference material, but it is not an interactive game mechanic. |

Priority labels:

- **P0 — Correctness and architecture blocker:** resolve before broad expansion because defects here can invalidate downstream features.
- **P1 — Core campaign completeness:** required for the intended full player experience.
- **P2 — Advanced simulation and setting expansion:** valuable after core rules, state, and memory are reliable.
- **P3 — Optional reference, authoring, and polish:** useful but not a blocker for coherent core play.

A status may differ by scope. For example, a solo tactical teleport feature can be implemented for a named spell while non-combat world travel and remote-player consent remain partial. The narrow completed scope must be stated explicitly.

### Evidence standard

A work item may move to Implemented only when applicable evidence covers:

1. Canonical source owner and a declared input/output contract.
2. Correct behavior for the selected campaign ruleset or an explicitly labelled house rule.
3. Valid inputs, invalid inputs, boundary cases, and feature-specific exceptions.
4. Actual player-facing integration, not just a helper or test-only hook.
5. Resource/action costs and atomic state changes.
6. Save/load/export/import and migration behavior for persistent state.
7. Solo and multiplayer behavior where both modes support the mechanic.
8. Generated standalone, PWA, and Pages outputs built from canonical sources.
9. Clear player feedback when an action fails, is unsupported, or needs clarification.
10. Live or human validation wherever automated tests cannot establish usability or balance.

---

## 3. Current repository baseline

### 3.1 Verified foundations on the V31 baseline

| Area | Current evidence | Audit finding |
|---|---|---|
| Standalone game and reproducible build | Solo_Realms_V18_Main.html, build-inputs, source modules, tools/build_v18.py | Implemented build foundation. V18 filenames are retained entry names; the game is the cumulative V19–V31 system. |
| Installable PWA and Pages mirror | pwa/, docs/, manifest, service worker, icons, build and publish workflows | Automated build and deployment path is implemented. Real-device install/update/offline behavior still needs live verification. |
| Core gameplay loop | SR20_GAMEPLAY_ENGINE.js and SR21_PLAYTEST_HARDENING.js | Exploration, social, travel, tactical, survival, objectives, onboarding, player-experience preference, and campaign safeguards exist. Full pillar coverage remains partial. |
| Director-first action flow | SR23_DUNGEON_MASTER.js and V23_DM_DESIGN.md | Natural-language-first Adventure flow, local no-roll/check planner, feasibility safeguards, multi-step action guards, and bounded memory retrieval exist. Intent coverage remains partial and heuristic in important areas. |
| Connected AI Director | SR24_CUSTOM_AI_DM.js, worker/src/index.mjs, CUSTOM_AI_DUNGEON_MASTER.md | The Chronicler client, provider adapters, task allowlists, request bounds, server-side secret handling, Turnstile checks, and IP rate limiting are represented. Repository presence and deployment instructions do not prove that a production Worker and private secrets are configured. |
| Campaign rules profiles | SR25_RULES_CONTRACT.js, V25_RULES_CONTRACT.md | Persisted strict 2024 SRD 5.2.1 and Solo Realms Enhanced profiles, named house-rule switches, typed d20 request/result contracts, and DC provenance exist. Enhanced is not a faithful 2014 rules profile. |
| D20 resolution | SR25_RULES_CONTRACT.js, V25_D20_RULES_AUDIT.md, V30_ATTACK_SAVE_SOURCE_AUDIT.md, V36_S0_1_ACTIVE_RULES_DISCREPANCY_AUDIT.md, tools/audit_d20_inventory.py | Typed ability-check, saving-throw, and attack services are integrated. The identified live bypasses R01–R13 now use typed-resolution paths with final-runtime regression coverage; R14 Abjure Foes and R15 multiplayer Shove are verified typed routes. No known item in the R01–R15 discrepancy queue remains an unaddressed live bypass. R03 is dormant; R04 is superseded. The scanner is lexical, not semantic proof, so the broader active caller inventory remains partial. |
| Attack pipeline | V26_ATTACK_PIPELINE.md, V30_ATTACK_SAVE_SOURCE_AUDIT.md, V31_COMBAT_INTERACTION_REPAIR.md, V36_S0_1_ACTIVE_RULES_DISCREPANCY_AUDIT.md | The audited standard solo/MP attack paths, R01/R02 Grapple initiations, R05 Cleave follow-up, R12 solo companion attacks, and R13 Monk Flurry/Warlock Eldritch Blast paths use typed attack results. Old solo-grid and base enemy comparators are superseded by V11 typed wrappers. Broader feature/legacy caller coverage remains partial. |
| Saving throws | V27_SAVING_THROW_PIPELINE.md, V28_SPECIAL_SAVING_THROWS.md, V30_ATTACK_SAVE_SOURCE_AUDIT.md, V36_S0_1_ACTIVE_RULES_DISCREPANCY_AUDIT.md | Typed ordinary/creature/hero save services exist. V36-R05 routes Topple through the typed Constitution creature-save service; V36-R06 routes final MP single-target spell saves through the typed creature-save resolver with Dodge Advantage, auto-failure, cover and Legendary Resistance policy. Modern Shove, Grapple challenge, and Grapple escape paths are typed. Dragonborn Breath is dormant, not an active discrepancy. Voluntary-failure UI, monster-rest reset, and feature-specific save policy coverage remain partial. |
| Conditions and tactical effects | SR29_CONDITION_ENGINE.js, SR29_GRAPPLE_GAMEPLAY.js, V29_CONDITION_ENGINE.md | Fifteen-condition registry, independent condition instances/durations, legacy migration, Exhaustion, source-aware effects, grapple/shove/push/pull, tactical teleport support, and condition-driven action/movement/attack effects have substantial coverage. The full system remains partial. |
| Death, revival, and long casting | SR29_DEATH_SAVES.js and V29 condition-engine notes | Solo/multiplayer death-save foundations, revival windows, selected resurrection effects/materials, stable recovery, persisted long casts, and turn-by-turn Magic actions exist. Alternate revival paths, world placement, and live-device continuation remain open. |
| Character creation and progression | V17 base runtime, SR18 systems layer, SR21 hardening, V25 contract, V29 revival/species integrations | Core class/species/background/level data and tested progression foundations exist. Full 2024 class/subclass/feat/ASI/multiclass feature parity is not established. |
| NPCs and reactive world | SR19_REACTIVE_WORLD.js and SR20_GAMEPLAY_ENGINE.js | Persistent NPC/faction/rumor/world-event foundations and relationship changes exist. Canonical knowledge provenance and autonomous multi-agent schedules are incomplete. |
| Save integrity | SR22_SAVE_GUARD.js and SR22_LEGACY_LEDGER.js | Bounded validation, normalized-copy migration, legacy save compatibility, and reward deduplication have focused tests. Browser-local storage is not cloud synchronization. |
| Multiplayer | V13/V18 inherited runtime and current multiplayer adapters/tests | Protocol, shared-state, initiative, condition, and host/guest paths have automated coverage. Real two-device concurrency, reconnect, and privacy boundaries remain live gates. |
| Content and setting support | SRD data/reference library, attribution, rules guides, and legacy data catalogs | A supported SRD baseline and reference foundations exist. Complete licensed sourcebook coverage and modular official-setting packs are not established. |

### 3.2 Latest release evidence

The V33–V35 architecture stack is merged to `main` in integration commit `a4f128e6477039f9ac22e16b9560e7f5a76a9c40`. The subsequent release-assets publisher commit is `826fe5c82bd4f12da06b317d3777e3cdb1734a93`. The project update reports that the post-merge checks passed. The V35 architecture record also documents successful Node 20 hardening and Node 22 full regression on the integrated candidate head before merge.

The complete local test command remains **bash tests/run_v18.sh**. It rebuilds the standalone runtime and PWA outputs, synchronizes docs/ from pwa/, checks syntax/build integrity and the generated-runtime d20 inventory, and runs the V18 compatibility suites plus the V20–V35 gameplay, Director, rules, save-integrity, player-journey, layout, gateway, and release-integrity suites.

The merge and published release do **not** prove every D&D rule is implemented, the AI gateway is deployed with production secrets, Android/touch interactions are reliable, two-device play is correct under real networks, encounters are balanced, or a long campaign is enjoyable. The remaining active-rules caller audit is now tracked as V36 S0.1; see `V36_S0_1_ACTIVE_RULES_DISCREPANCY_AUDIT.md`.

### 3.3 Architectural constraints that shape the plan

- The runtime evolved additively from a V17 base. V18–V31 modules and reproducible-build transformations coexist with inherited functions and compatibility wrappers.
- Some core paths still share globals, depend on initialization/wrapper order, or combine mechanics with UI/state mutation.
- Several rules areas have distinct solo, multiplayer, legacy, spell, companion, or monster adapters. A successful migration of one path does not prove every path is migrated.
- Save Center data is browser/device-local. JSON export/import exists; automatic cloud synchronization is not established.
- V23 memory is a bounded event list with lexical/recency retrieval, not a complete canonical fact graph, entity knowledge model, or append-only event-sourced campaign.
- NPC, faction, and world simulation foundations exist, but the intended autonomous scheduler and causally consistent regional simulation are not complete.
- The offline Director uses deterministic heuristics and pattern matching for many cases. The connected model can propose structured plans and narration, but deterministic systems remain authoritative.
- The Worker is separate from static GitHub Pages hosting. Code, configuration, health checks, and deployment instructions do not prove a live production deployment or authenticated user/session identity.

---

## 4. Critical audit findings and P0 work

### A0.1 — Finish the active and legacy d20 call-site inventory

**Priority:** P0  
**Status:** Partial; the identified R01–R13 live bypasses have typed-resolution corrections and final-runtime coverage, while R14/R15 are verified typed routes. The broader final-runtime caller inventory is not exhaustive. Any newly identified discrepancy still requires a reachable owner and a seeded final-runtime case.

The current contract distinguishes mechanics correctly:

| Mechanic | Natural 1 | Natural 20 | Rule owner |
|---|---|---|---|
| Ordinary ability check | No automatic failure | No automatic success | Typed ability-check service; total versus DC |
| Ordinary saving throw | No general automatic failure | No general automatic success | Typed saving-throw service plus feature exceptions |
| Attack roll | Automatic miss | Automatic hit and critical hit | Typed attack service plus attack-specific effects |
| Death saving throw | Two failures | Regain 1 HP | Dedicated death-save lifecycle, not the ordinary save resolver |

**Required work**

1. Maintain a caller-by-caller inventory for active and legacy player, monster, companion, spell, class-feature, and opportunity-attack paths.
2. Identify which inherited implementations are still reachable after later overrides and which are dead historical paths.
3. Trace advantage/disadvantage sources, rerolls, minimum die results, automatic success/failure, critical-hit overrides, and feature-specific exceptions.
4. Route remaining active calls through the typed service or document the reason for a separate dedicated procedure.
5. Update stale embedded/legacy tests where expectations conflict with the selected ruleset; do not preserve a false contract just to keep old tests green.
6. Add generated-runtime assertions that fail when a known legacy comparison reappears without an audit update.

**Acceptance**

- Every active d20 call site is assigned to a named mechanic and rules profile.
- No attack or spell attack is accidentally resolved as a generic ability check.
- Death saves and other specialized procedures retain their explicit exception rules.
- Ability checks and ordinary saves use total-versus-DC semantics unless the selected rule explicitly defines an exception.
- Rerolls, advantage/disadvantage, and specific features are applied exactly once.
- Tests exercise the final wrapped player-facing path, not only a helper.
- Untraced paths remain labelled Partial.

### A0.2 — Complete the campaign ruleset and DC provenance audit

**Priority:** P0  
**Status:** Foundation implemented; exhaustive adoption is not established.

V25 added two campaign profiles:

- **dnd-2024-srd-5.2.1** — strict 2024 SRD profile with house rules off by default.
- **solo-realms-v24-enhanced** — legacy Solo Realms Enhanced profile for compatible older campaigns.

The Enhanced profile is **not** a 2014 rules profile. V25 also separates the official 2024 typical DC ladder (5, 10, 15, 20, 25, 30) from the Solo Realms custom presets (5, 8, 12, 16, 20, 25), and records whether a DC came from Director guidance, manual override, or the Solo Realms custom preset.

**Required work**

- Audit every active check, save, attack, feature, spell, and monster decision for the correct profile.
- Confirm that legacy saves preserve an existing stored ruleset and migrate older saves deterministically.
- Ensure that UI labels, Director context, combat logs, and stored outcomes identify the applied rules profile and relevant DC source.
- Ensure a campaign profile switch changes only future resolutions and does not rewrite previously committed outcomes.
- Keep enhanced/custom options explicit and independently test their toggles.

**Acceptance**

- New strict campaigns use 2024 SRD 5.2.1 defaults.
- Existing saves do not silently become strict or Enhanced when they already have a profile.
- No unselected house-rule bonus leaks into a strict campaign.
- Custom DC values are never represented as the official 2024 DC guidance.
- Every consequential outcome records enough profile/source information to reproduce and explain the ruling.

### A0.3 — Close the house-rule and edition boundary

**Priority:** P0  
**Status:** Named house-rule switches exist; full call-site isolation is partial.

The V25 contract identifies the existing Solo Realms options for class identity edge, cover AC bonus, flanking AC bonus, travel fatigue penalty, and custom DC presets. These remain optional Solo Realms rules, not universal 2024 D&D rules.

**Required work**

- Trace every call site that applies each custom option.
- Store the selected profile and option values in campaign saves and migration tests.
- Keep future campaign profiles separate from player-experience preferences and Director personality.
- Do not label Enhanced as 2014. A real 2014 profile requires a separate rules registry and independent tests.
- Add strict-versus-Enhanced test pairs for every house rule that changes outcomes.

**Acceptance**

- A strict campaign receives no unselected Solo Realms bonuses.
- Enhanced campaigns apply only enabled options.
- Old saves retain the intended historical behavior through documented migration.
- The game can explain when a result used a house rule.
- 2014-specific rules are not mixed into either profile without a separately tested policy.

### A0.4 — Define the supported content and licensing boundary

**Priority:** P0  
**Status:** SRD attribution exists; complete pack-level provenance is not established.

**Required work**

- Define the canonical supported rules source/version for each campaign.
- Attach source, version, license, attribution, and checksum metadata to each distributed rules/content pack.
- Distinguish original Solo Realms content from SRD-derived content, third-party open content, user imports, and reference-only lore.
- Validate imported content before it can enter campaign state.
- Keep non-SRD sourcebook prose, artwork, adventures, and stat blocks out of distributed builds unless there is a valid license.
- Keep setting-specific cosmology and rules behind explicit profiles rather than assuming that one setting's metaphysics is universal.

**Acceptance**

- Each pack identifies provenance, version, license, and compatibility.
- The campaign UI can identify the rules/content profile it uses.
- Invalid or incompatible imports fail safely without replacing the active campaign.
- Build/release checks can detect unapproved bundled content.
- Reference material does not silently become an executable game mechanic.

### A0.5 — Establish one transaction boundary for consequential actions

**Priority:** P0  
**Status:** Partial; V33 established the revisioned/idempotent transaction lifecycle. V34 adds strict command-specific preconditions for named live paths: weapon/spell range and targets, class resource quantities, inventory stack ownership, damage/healing target data, death-save eligibility, rest costs, and movement. Existing mechanics still run through compatibility handlers; complete pure domain handlers, exhaustive live call-site coverage, a unified resource/reset ledger, and authenticated multiplayer authority remain open. See V33_ACTION_TRANSACTION_ARCHITECTURE.md, V34_TYPED_COMMAND_MIGRATION.md and V34_ACTIVE_COMMAND_INVENTORY.md.

**Required work**

- Define versioned action request, adjudication plan, command, result, event, and campaign-revision contracts.
- Make action-cost, resource-cost, target, precondition, and ownership explicit.
- Add transaction IDs/idempotency keys for rolls, rewards, damage, item use, spell costs, and time advancement.
- Separate pure mechanics from rendering, notifications, storage, and model calls.
- Keep inherited function names as adapters while active call sites migrate.
- Reject stale connected responses when the campaign revision has changed.

**Acceptance**

- One submitted action cannot apply twice after retry, refresh, duplicate message, or reconnect.
- A failed or malformed request cannot partially spend resources or mutate campaign state.
- Narration cannot apply an outcome that the rules service did not commit.
- A stale response cannot overwrite a newer state revision.
- Existing saves and compatibility adapters remain functional throughout migration.

---

## 5. Six-pillar implementation matrix

The pillars map the reference's subject areas to Solo Realms work. They do not imply that all setting, history, or sourcebook content belongs in the core runtime.

### Pillar I — Core gameplay, rules, and foundations

**Reference scope:** D&D fundamentals, the three pillars, d20 tests, combat, action economy, conditions, damage, recovery, and core references.

| Capability | Current status | Evidence / current scope | Required work |
|---|---|---|---|
| Fiction, mechanics, and narration separation | Partial | V23 Director-first flow and V24 Chronicler validate proposals before deterministic resolution | Make all consequential action paths use one typed request/plan/command/result pipeline; narration must describe committed outcomes only. |
| Player agency and DM responsibilities | Partial | Chronicler role contract explicitly prohibits deciding player thoughts, speech, and actions | Expand scenario tests for railroading, hidden information, assumed intent, quoted text, contradictory context, and player corrections. |
| No-roll, ability check, save, attack, contest, spell, time/resource action | Partial | V25 typed d20 contract and V23 planner cover important categories | Map every supported player action to one mechanic; add typed contest/group/passive-check behavior and explicit unsupported/clarification results. |
| Ability modifiers and proficiency | Implemented foundation | V25 pure score modifier, proficiency progression, and skill-bonus helpers | Audit every consumer, temporary modifier, multiclass edge, and feature-granted bonus through the active player path. |
| Skills and Expertise | Partial | V20/V21 skill mapping and proficiency/Expertise tests | Cover all 18 skills, alternate ability/skill combinations, tools, overlapping proficiencies, expertise eligibility, and feature-specific modifiers. |
| Advantage/disadvantage | Partial | V25 resolver and V31 integration combine condition modifiers, Help, Vex, spell Advantage, nearby threats, Sap, and long-range Disadvantage before dice selection; Help ownership/expiry, Vex consumption/expiry, and immune-target mastery behavior have final-runtime regressions | Complete any remaining non-V31 class/feature/companion/spell source matrix and verify unusual rerolls/exceptions across all supported routes. |
| DC and AC | Partial | V25 profile-aware DC ladder and DC provenance | Complete task-setting guidance, passive checks, opposed checks, cover/AC modifier ownership, and result explanation. |
| Initiative and turn order | Partial | Solo and multiplayer initiative foundations, Alert, Surprise, ties, grouped monsters, and V29 condition inheritance/turn-reset fixes | Audit remaining tie, skip, disconnect/reconnect, host concurrency, and every actor's resource refresh. |
| Actions, bonus actions, reactions, movement | Partial | V17–V20 action paths; V29 feature gates; Step of the Wind Bonus Action gate; #41 moved grid-attack Action commitment behind validation; V31 validates weapon reach/range before active attacks resolve | Build one action-economy ledger across attacks, spells, class features, potions, Ready, opportunity attacks, movement, and reactions. Validate all failed actions leave state and resources untouched. |
| Range, reach, cover, line of sight, occupancy | Partial | V18 monster range/LOS, multiplayer cover, active V11 invalid attack validation, tactical teleport destination validators; V31 adds solo terrain cover and player/monster normal/long/thrown range and weapon reach checks | Unify geometry semantics across solo/multiplayer, grids/theater-of-the-mind, spell areas, movement, cover profiles, and collision handling. |
| Damage, criticals, mitigation | Partial | V26/V29 attack routing, V30 typed direct-total critical results for live damage owners, V31 mastery hit resolution independent of HP loss, typed damage adapters, resistance integration, downed critical markers | Finish direct-die companion/feature audits, source-aware critical policy, one mitigation order, rounding, temporary HP, guard, resistance/immunity/vulnerability, and every damage source. |
| Conditions and duration | Partial | V29 fifteen-condition 2024 registry, independent instances, legacy migration, Exhaustion, duration/expiry, source-aware effects, grapple and displacement integrations | Complete unusual-creature metadata, all direct state writes, special effects/repeat saves, multi-hit damage, theater-of-the-mind movement, and full persistence/live multiplayer checks. |
| Death, dying, stabilization, revival | Partial | Dedicated solo/multiplayer death-save logic, recorded death windows, revival penalties, resurrection material handling, Reincarnate and True Resurrection work, stable recovery | Complete remaining damage sources, Long Rest UI/lifecycle edges, replacement-body placement, alternative revival routes, imports, and real solo/co-op continuation. |
| Rest and resource recovery | Partial | Four-hour travel watches, camp/rest and fatigue foundations; spell slots and some resources have dedicated resets | Formalize short/long rest eligibility, interruptions, class-resource recharge, monster rests/Legendary Resistance reset, world clock and resource accounting. |
| Social interaction | Partial | NPC relationship changes, source-aware Charmed restrictions, charmer advantage in active social checks | Complete 2024 Influence/attitude procedures, motives, leverage, group social scenes, evidence, and persistent relationship dimensions. |
| Exploration and survival | Partial | Travel, survival, watch-based time, supplies, camp, fatigue, objectives, and player journeys | Complete vision/light/obscurity/noise, traps, searches, route/navigation procedures, environmental hazards, travel pace, and downtime integration. |

**Pillar I acceptance**

- Each d20 result has a typed mechanic, actor, target/context, rules profile, die result(s), modifiers, DC/AC, outcome, and explanation where applicable.
- Routine safe actions do not create unnecessary rolls, while impossible actions do not become possible because of a high die.
- Every invalid action is rejected before its Action, Bonus Action, Reaction, movement, item, spell slot, or other resource is spent unless the rule explicitly says the action is spent on failure.
- An effect or damage event is committed once and only once.
- Solo and multiplayer paths produce the same rule outcome where their supported rules are the same.
- The combat log and player-facing response agree with the committed state.
- The full active source inventory is maintained; unknown legacy paths remain Partial.

### Pillar II — Character creation and mechanics

**Reference scope:** character creation, abilities, skills, classes, subclasses, species, backgrounds, feats, equipment, progression, and resources.

| Capability | Current status | Evidence / current scope | Required work |
|---|---|---|---|
| Twelve core classes | Partial | Twelve core class records and selection/progression foundations are present | Audit every level and feature against the supported 2024 source; class presence is not full progression parity. |
| Subclasses | Partial | Subclass data/selection foundations exist | Inventory supported SRD subclass coverage, feature unlock levels, action costs, resource limits, and interactions. Broader 48-subclass reference coverage is not the initial SRD target. |
| Character creation | Partial | Existing creator supports class, species/ancestry, and background choices | Validate the complete creation sequence, choices, prerequisites, starting equipment, HP, proficiencies, spell access, and persistence. |
| Species/lineage | Partial | Species foundations; Dragonborn lineage selection/resistance and Reincarnate species transformation have focused work | Complete supported traits, senses, movement, size, lineage choices, trait transfer, and all feature interactions. |
| Backgrounds/origins | Partial | Background selection and origin data foundations | Validate ability-score options, origin feats, skills/tools, equipment, and feature consequences. |
| Ability-score generation | Partial / coverage to verify | Existing stats and creator choices | Verify standard array, point buy, rolling, limits, derived stats, and campaign-specific selection policies. |
| Feats and ASIs | Partial | Feat/ASI-related data and progression foundations | Add typed prerequisite and effect registry, level/category checks, selection UI, stacking rules, and save/load tests. |
| Level advancement | Implemented foundation | XP thresholds and progression through level 20 are represented/tested | Verify every level's HP, proficiency, resources, subclass feature, spell access, feat/ASI, and feature selection at all unlock boundaries. |
| Multiclassing | Partial / coverage to verify | Some compatibility foundations exist | Implement and test prerequisites, multiclass spell slots, proficiencies, resource progression, feature interactions, and save migration. |
| Equipment, armor, shields, weapons | Partial | Inventory/equipment/AC systems exist; V29.69 improves hand metadata and equipment sentinels | Complete canonical item schema, equip slots, don/doff, ammunition, armor, handedness, improvised weapons, encumbrance, and imported custom-item validation. |
| Weapon Mastery | Partial | Weapon/mastery foundations are present in the legacy rules layer | Implement the supported mastery properties with exact unlocks, triggers, saving throws, movement, and action constraints. |
| Tools and tool checks | Partial | Skill/tool foundations exist | Add tool proficiency and skill/tool combinations, crafting/utility consequences, and player-facing checks. |
| Class resources and feature uses | Partial | Multiple resources and named feature gates exist | Create a consistent resource ledger with exact reset timing, multiclass interactions, invalid-use safety, and persistence. |
| Character sheet and condition visibility | Partial | Canonical V29 condition management and resource state adapters | Ensure the sheet renders canonical state and makes effects, duration, source, spent resources, and house rules understandable. |

**Pillar II acceptance**

- Representative characters can be created at levels 1–20 with every supported choice validated.
- All supported class features work at their unlock level through real action paths.
- Invalid prerequisites and choices fail without partial character writes.
- Level-up is atomic, repeat-safe, and persisted.
- Resource uses refresh only on their specified recovery event.
- Equipment metadata survives save/import and produces consistent AC, hands, range, and attack behavior.
- Unsupported or out-of-scope options are clearly identified rather than approximated silently.

### Pillar III — Magic and spellcasting

**Reference scope:** spell references, spellcasting rules, slots, components, range, targeting, concentration, duration, areas, effects, rituals, magic items, and exceptions.

| Capability | Current status | Evidence / current scope | Required work |
|---|---|---|---|
| Spell reference library | Implemented foundation | SRD spell pack ingestion and offline rules library exist | Complete schema/provenance/version validation and a machine-readable coverage report for supported spells. |
| Prepared/known spell rules | Partial | Existing class and spellbook foundations | Complete class-specific prepared/known, spellbook, replacement, and access rules; verify multiclass transitions. |
| Spell slots and Pact Magic | Partial | V29 structured/scalar slot guards, V7 slot progression migration, long-cast exact slot commitment | Audit every active legacy/SRD/multiplayer path for progression, recovery, upcasting, pact slots, and one-spell-per-turn rules. |
| Spell attacks and saves | Partial | V26/V27 typed resolvers and V29 critical/save integrations | Finish the call-site inventory, source-specific effects, spell-specific exceptions, and all player/monster/legacy routes. |
| Casting time and action economy | Partial | Out-of-combat long casts can be finished in one player action with in-game time advance; active combat uses six-second Magic actions per caster turn | Complete every casting-time type and every interruption route; never use real-world waiting for fictional casting time. |
| Components and materials | Partial | V29 resurrection material validation/consumption and long-cast deferred commitment | Complete verbal/somatic/material, focus, free hand, costly/consumed material, and component exception rules. |
| Range, targets, areas, line of effect | Partial | Spell metadata and area/teleport geometry foundations; Misty Step and Dimension Door tactical placement work | Use structured spell target/range/area definitions; validate origin, occupancy, line of effect, visibility, target count, friendly fire, and non-grid scenes. |
| Concentration | Partial | Damage-triggered save and incapacitation interruption foundations; active long-cast concentration support | Complete one-concentration ownership, exact DC, multiple damage events, replacement, duration, and save/load continuity. |
| Duration and repeat saves | Partial | Independent V29 condition durations and repeat-save helpers for supported effects | Complete spell/monster wording coverage, start/end-turn ordering, direct HP-write paths, and save/load expiry. |
| Damage, healing, conditions | Partial | Typed damage, resistance, healing, condition attachment, repeat-save and mitigation adapters exist | Move remaining description-inferred effects to structured definitions and complete one effect transaction across every spell source. |
| Upcasting/scaling | Partial | Generic scaling support exists for some patterns | Add spell-specific scaling data and tests; do not infer consequential scaling solely from prose. |
| Rituals and spell exceptions | Partial / coverage to verify | Metadata and classification foundations | Implement ritual eligibility/time/slot behavior and explicitly encode unusual spells instead of silently approximating them. |
| Magic items and artifacts | Partial / coverage to verify | Inventory/charge/effect foundations | Add item charges, attunement where supported, activation action cost, recharge, curses, and item-specific effects. |
| Schools and metaphysics | Reference/data foundation | Schools and some lore metadata can be consulted | Keep schools as classifications; put setting-specific Weave/cosmology assumptions in optional setting profiles. |

**Pillar III acceptance**

- Every supported spell has explicit level, casting time, components, range, target, duration, concentration, save/attack, area, effects, scaling, resource cost, and exceptions.
- Spell slot and consumed material costs are applied exactly once and only at the correct resolution point.
- An interrupted or invalid cast spends only what its rule actually requires.
- Long casting advances campaign time, not a real-world timer; combat casting consumes the appropriate Magic action on each caster turn.
- Concentration and ongoing effects survive save/load with correct owner and remaining duration.
- Unsupported spell mechanics fail clearly and do not pretend a generic effect is exact.

### Pillar IV — Multiverse, campaign settings, monsters, and lore

**Reference scope:** creature taxonomy/ecology, planes, cosmology, setting histories, deities, legendary figures, and setting lore.

This pillar is primarily a modular content architecture. It is not a reason to load every setting into every campaign or hard-code one cosmology into the core engine.

| Capability | Current status | Evidence / current scope | Required work |
|---|---|---|---|
| Monster/creature reference data | Implemented foundation | SRD creature data, stat-block action parsing, typed attacks/saves, legendary actions, recharge, morale, and V29 anatomy metadata | Add taxonomy, habitat/ecology, source/version metadata, trait coverage, and per-creature behavior audits. |
| Monster behavior and ecology | Partial | Stat-block-driven combat actions and some reactive world behavior | Connect creature motives, habitat, social structure, tactics, resources, and regional simulation without inventing unsupported traits. |
| Forgotten Realms | Reference-only / no complete pack | Some general reference material may be consulted | Optional licensed/provenance-tracked pack for regions, factions, deities, timeline, and canon version. |
| Greyhawk | Reference-only | Not a complete setting engine | Optional setting pack and canon/edition compatibility notes. |
| Eberron | Reference-only | Not a complete setting engine | Optional distinct magic/technology, regions, factions, and setting assumptions. |
| Ravenloft | Reference-only | Not a complete setting engine | Optional domain/horror framework, darklord constraints, and tone profile. |
| Planescape, Sigil, and Outlands | Reference-only | Planar concepts are not a complete travel system | Optional planar routes, traits, portals, factions, and navigation rules. |
| Dragonlance | Reference-only | Not a complete setting engine | Optional timeline, region, faction, and campaign pack. |
| Spelljammer | Reference-only | Not a complete spacefaring rules system | Optional ship, crew, travel, and encounter mechanics. |
| Dark Sun | Reference-only | Not a supported campaign profile | Optional scarcity, survival, psionics, and licensed setting content. |
| Mystara, Birthright, Nentir Vale, Exandria, and other settings | Reference-only | Reference catalog only unless separately authored/licensed | Add as optional packs only when a concrete campaign target justifies them. |
| Planes and cosmology | Reference-only / partial lore | Cosmology varies by edition and setting | Versioned cosmology profiles; never assume the Great Wheel or Weave is universal. |
| Deities and pantheons | Reference-only / partial data | Lore/cleric reference foundations | Stable deity IDs, portfolios, relationships, clerical options, provenance, and campaign-local availability. |
| Historical events and iconic villains | Reference-only | Not a complete timeline or NPC system | Timeline with edition/date/canon status and source provenance. |

**Setting pack design requirement**

Each pack should declare a stable setting ID, version, edition/source scope, cosmology profile, geography, entities, factions, deities, timeline, optional rules modules, content provenance/license, and compatibility with character options, monsters, and spells.

**Pillar IV acceptance**

- A campaign chooses and persists a setting profile/version.
- Setting facts do not leak into campaigns that did not select that setting.
- Two setting packs can coexist without overwriting stable entity IDs or campaign truth.
- Planar/setting-specific rules are activated only by the chosen pack.
- Every lore record can identify its source, edition/date, and canon status.
- No unlicensed sourcebook text, art, or adventures are bundled.

### Pillar V — Dungeon Mastering, NPCs, worldbuilding, and campaign simulation

**Reference scope:** DM responsibilities, improvisation, encounters, challenge, NPCs, factions, adventure design, mysteries, dungeons, worldbuilding, and homebrew.

| Capability | Current status | Evidence / current scope | Required work |
|---|---|---|---|
| Director profiles and tone | Implemented foundation | V19 Director Studio supports profiles, weighted preferences, custom instructions, and flavor | Evaluate behavior against repeatable scenarios; personality must never alter rules or character capability. |
| Natural-language actions | Partial | V23 Director-first input, feasibility checks, quoted-text isolation, multi-step guard, DC calibration and action routing | Improve intent/target/reference resolution, negation, corrections, implicit steps, ambiguity, and context-driven mechanic choice. |
| No-roll/check adjudication | Partial | Local planner plus connected typed proposals and deterministic fallback | Cover attacks, saves, spells, contests, resource/time actions, unsupported mechanics, and clarification through one contract. |
| Narration grounding | Partial | Narration occurs after deterministic resolution; failure narration reflects selected state changes | Add source-grounded facts, stale response protection, hidden-information checks, and factual consistency tests. |
| NPC identity and memory | Partial | Persistent NPCs, relationships, reactive behavior, and memory hooks exist | Stable entity records with goals, beliefs, observations, knowledge provenance, relationships, schedules, and event links. |
| Social interaction | Partial | Relationship changes, charmer source rules, and NPC social checks exist | Complete attitudes, motives, leverage, Influence action, group scenes, truth/deception evidence, and consequences. |
| Companions | Partial | Campaign companions and tactical actions/teleport interactions exist | Add autonomy boundaries, goals, trust, personality, tactical preferences, loyalty, departure/return arcs, and persistence. |
| Rival parties | Missing as a complete simulation | No full autonomous rival-party model established | Party roster/capabilities, goals, travel/progress, information, resources, and causally linked outcomes. |
| Factions and politics | Partial | Persistent factions, relationships, rumors, and reactive events exist | Resource/territory model, plans, alliances, influence, information channels, action costs, and deterministic scheduling. |
| Settlements and economy | Missing as a complete simulation | Some location/service/inventory foundations, but not a complete economy | Services, supply/demand, prices, local authority, infrastructure, staff, projects, and regional economic events. |
| Encounter balance and CR | Partial | Bestiary/stat-block actions, multiattack, legendary actions, and morale foundations | Encounter builder, XP budgets, party thresholds, action-economy analysis, terrain, solo-monster adjustments, and verified balance. |
| Fixed campaign | Implemented foundation | Existing campaign/progression systems and journey tests | Preserve compatibility; audit branching, state persistence, and long-session continuation. |
| Dynamic campaign generation | Partial | Generation prompts and local campaign foundations exist | Validate a campaign package from situation/entity/clue/clock graphs before play rather than accepting isolated quest prose. |
| Clue and revelation graphs | Missing as a complete system | No full graph-based mystery engine established | Redundant clue paths, evidence source, knowledge state, interpretations, contradictions, and player discovery history. |
| Dungeons and locations | Partial / missing as a complete generator | Tactical map and location foundations exist | Topology, loops, routes, occupancy, hazards, secrets, factions, environmental interactions, and state transitions. |
| Villains and antagonist plans | Partial | Goals, world events, and time/pressure foundations exist | Plans, resources, constraints, agents, information, clocks, and player-visible consequences. |
| World simulation | Partial | Clocks, rumors, factions, NPCs, and events exist | Immediate/regional/distant scheduler with reproducible, causal, idempotent updates and inspectable reasons. |
| Homebrew authoring | Missing as a complete workflow | Custom instructions and some data catalogs exist | Validated authoring for features, spells, items, monsters, encounters, factions, and setting packs. |
| Session Zero and campaign setup | Partial / coverage to verify | Director customization and player-preference controls exist | Add tone, boundaries, difficulty/survival strictness, rules profile, setting, and campaign expectations without changing mechanics. |

**Required NPC knowledge model**

A significant NPC needs a stable ID, identity, goals, fears, beliefs, resources, schedule, faction ties, relationships, observations, learned information, and provenance for each important belief. What an NPC saw, heard, inferred, suspects, or was told must remain distinguishable.

Relationships must not collapse into one friendship number. Model trust, respect, affection, fear, suspicion, loyalty, gratitude, resentment, and obligations as typed/bounded values or facts where relevant.

**Required mystery model**

A critical revelation needs multiple independent discovery paths. Store the truth, evidence/clues, sources, who knows each clue, who interpreted it, who doubts it, and contradictions. A failed roll may add cost or complications, but must not arbitrarily erase every route to essential campaign progress.

**Required AI authority model**

The player experiences one coherent DM voice. Internally, bounded tasks may handle interpretation, rules proposal, NPC portrayal, situation planning, memory retrieval, narration, and consistency checks. Only deterministic services may commit game mechanics or campaign state.

**Pillar V acceptance**

- Natural-language actions route to the right mechanic, or ask one direct clarification when a required fact is missing.
- The DM never invents dice, damage, inventory, XP, resources, events, or completed campaign mutations.
- NPCs act only on facts they could reasonably know and retain coherent motivations.
- Major world events have a cause, time, feasible resource cost, and inspectable result.
- Generated campaigns pass schema/continuity validation before play.
- Essential clues have redundant paths and cannot be blocked by one failed check.
- Human players can sustain multi-session continuity without the DM inventing past events.

### Pillar VI — Editions, D&D history, licensing, and the wider TTRPG ecosystem

**Reference scope:** 2014/2024 differences, historical editions, other roleplaying games, licensing, attribution, and source history.

| Capability | Current status | Evidence / current scope | Required work |
|---|---|---|---|
| 2024 revised rules | Current supported target | Strict dnd-2024-srd-5.2.1 profile and V25 typed rules contract | Complete feature/call-site coverage and content provenance; the profile does not imply full Player's Handbook parity. |
| Solo Realms Enhanced rules | Legacy compatibility profile | Persisted solo-realms-v24-enhanced profile and named custom options | Keep all custom behavior visibly labelled, independently configurable, and tested. |
| 2014 Fifth Edition | Missing as a faithful profile | Enhanced is explicitly not a 2014 ruleset | Build a separate 2014 rules registry, content profile, migration policy, and regression matrix only when approved as a supported target. |
| Older D&D editions | Reference-only | No full mechanics implementation | Optional educational Codex; must not alter active campaign rules. |
| Pathfinder, OSR, narrative systems, and other TTRPGs | Reference-only | No cross-system runtime | Optional comparison/reference material; do not import mechanics into D&D profiles by accident. |
| SRD/source attribution | Foundation implemented | V18_ATTRIBUTION.md and SRD 5.2.1 attribution | Maintain per-pack provenance, license/attribution display, and build checks. |
| User/homebrew content | Partial | Import/save foundations exist | Define content schema, source trust, license declaration, validation, and conflict handling. |

**Pillar VI acceptance**

- Every campaign stores a ruleset ID, version, content-pack set, and house-rule selections.
- Loading a campaign does not silently combine 2014, 2024, Enhanced, or setting-specific behavior.
- Historical/TTRPG reference entries never change active gameplay rules.
- Every distributed content pack has source and license metadata.
- User imports cannot bypass schema, ruleset, or campaign-state validation.

---

## 6. Cross-pillar technical workstreams

These workstreams connect multiple pillars and align to the existing implementation roadmap. The roadmap phase sequence remains authoritative; this table makes the code tasks and acceptance evidence explicit.

### W01 — Domain boundary and transaction orchestration

**Priority:** P0  
**Roadmap alignment:** Phase 1  
**Current status:** Partial; V33 provides the atomic revisioned transaction runner, persisted journal, replay/stale checks, rollback and deferred effects. V34 upgrades the descriptors/validator for named attack, spell, resource, item, damage/healing, death-save, rest, movement and monster paths. Legacy rules handlers still own the actual calculations/effects, and not every inherited call site has typed metadata. See V34_ACTIVE_COMMAND_INVENTORY.md for the covered scope and gaps.

**Work**
- Inventory global functions, wrapper order, initialization, state owners, and UI dependencies across V18–V29.
- Introduce explicit action request, adjudication plan, command, result, event, and campaign-revision contracts.
- Extract pure rules services and declared stateful services.
- Keep old public functions as adapters during migration.
- V33 implemented transaction IDs, idempotency keys, campaign revisions, rollback and deferred effects for the covered compatibility paths.
- V34 implemented command-specific preconditions for selected live attacks, spell casts, resource spending, item stacks, damage/healing, death saves, rests, movement and monster actions.
- Continue migrating remaining legacy handlers to complete typed plans and pure mechanics/state services; verify costs, ownership, target range, action economy and effect duration at every live call site.
- Keep rendering, save operations, notifications, and network/model calls outside core resolution.

**Acceptance**
- Core mechanics do not read DOM values.
- A retry or repeated request cannot duplicate a committed outcome within the retained 5,000-entry journal.
- Model failure cannot leave a partial transaction; stale connected proposals are rejected.
- Old saves and compatibility paths remain supported.
- Each active consequential path has complete command metadata and authority checks; V34 expands coverage but exhaustive inventory and authenticated user-to-actor authorization remain open.
- No legacy adapter is removed until its callers are traced and tests prove it is unused.

### W02 — Director adjudication and player intent contract

**Priority:** P0  
**Roadmap alignment:** Phase 2  
**Current status:** Partial; local/connected Director foundations and safety guards exist.

**Work**
- Replace brittle keyword-first routing where it still controls consequential mechanic choice.
- Distinguish no-roll, ability check, saving throw, attack, contest, spell, resource/time action, clarification, and unsupported action.
- Resolve targets, pronouns, scene references, quoted text, negation, corrections, and multi-step intent.
- Validate feasibility against character capability, equipment, range, scene facts, and selected ruleset.
- Validate every connected-model field against campaign state and supported mechanics.
- Preserve deterministic local fallback and failure-forward outcomes.

**Acceptance**
- Attacks and spell attacks never become generic ability checks.
- Routine actions do not generate unnecessary rolls.
- Clearly impossible attempts do not roll to become possible.
- Ambiguity produces one direct clarification instead of an invented assumption.
- Connected-model failure or unsafe output falls back without mutating state.
- Narration is based on the resolved transaction and cannot override it.

### W03 — Rules registry and authoritative mechanics

**Priority:** P0  
**Roadmap alignment:** Phase 3  
**Current status:** Partial; V25 d20 contract, V26 attack, V27/V28 saves, and V29 conditions provide major pieces.

**Work**
- Complete the d20 and feature-call inventory.
- Unify action economy, movement, range, reach, cover, attack, saves, damage, mitigation, conditions, death, resources, rests, and spell effects.
- Create versioned schemas for spells, features, monsters, weapons, conditions, and resource uses.
- Separate official SRD rules from Enhanced house rules and future 2014/setting profiles.
- Use seeded deterministic tests and generated-runtime migration checks.
- Expose a mechanic coverage ledger that identifies source, tests, persistence, and live evidence.

**Acceptance**
- One canonical owner exists for each named rule.
- No feature applies an effect twice through competing paths.
- Every rules profile produces the expected outcome matrix.
- Unsupported features fail closed or clearly report their limitation.
- Core mechanics can be tested without a browser.
- Rules explanations match committed results.

### W04 — Canonical campaign state, events, facts, and memory

**Priority:** P1  
**Roadmap alignment:** Phase 4  
**Current status:** Partial; local saves, bounded event memory, legacy compatibility, and some entity records exist.

**Work**
- Define stable IDs for characters, NPCs, companions, factions, locations, items, clues, quests, and situations.
- Add a campaign revision and validated command/event boundary.
- Separate confirmed facts, rumors, hypotheses, NPC beliefs, observations, and player knowledge.
- Store event provenance, actor, time, source, and affected entity IDs.
- Add tiered memory retrieval with lexical/semantic retrieval only as an index over canonical records.
- Keep event history bounded or archived without losing canonical facts.
- Add migrations and import conflict handling.

**Acceptance**
- A campaign can be reconstructed from validated state and event history.
- NPC knowledge is not confused with objective truth or player knowledge.
- Memory retrieval can cite the event/fact supporting an answer.
- A repeated event cannot apply twice.
- Export/import and save/restore preserve entity identity and knowledge boundaries.

### W05 — NPCs, social scenes, companions, and rivals

**Priority:** P1  
**Roadmap alignment:** Phase 5  
**Current status:** Partial; NPC/faction reactions, relationship changes, companions, and social checks exist.

**Work**
- Implement a typed NPC model with goals, traits, fears, resources, schedule, knowledge, relationships, and faction ties.
- Separate observed facts, heard reports, beliefs, assumptions, and lies.
- Expand relationship dimensions beyond a single score.
- Implement social attitudes, Influence, motives, leverage, trust, and consequences.
- Add companion autonomy limits, individual goals, tactical preferences, and personal arcs.
- Add rival party rosters, progress, resources, and discoverable actions.

**Acceptance**
- NPC action and dialogue are constrained by knowledge and motive.
- Relationships update only from committed events.
- Companions remain consistent across save/load and campaign time.
- Rival parties act feasibly and create causal world consequences.
- Players can inspect why an NPC's attitude or behavior changed.

### W06 — World, factions, settlements, and scheduling

**Priority:** P1  
**Roadmap alignment:** Phase 6  
**Current status:** Partial; clocks, factions, rumors, NPC reactions, and world events exist.

**Work**
- Add a deterministic scheduler for immediate, regional, and distant simulation.
- Give factions resources, territory, objectives, alliances, information, and feasible plans.
- Add settlement services, local authority, supply/demand, prices, infrastructure, and projects.
- Connect antagonist clocks and rival-party progress to actual world state.
- Make elapsed time and world ticks idempotent and resumable.
- Keep simulation cost bounded by relevance and distance.

**Acceptance**
- Every major faction/world event has cause, time, and resource feasibility.
- Replaying the same seed/events produces the same state transitions.
- Travel/rest/time advances trigger the correct simulation cadence exactly once.
- The world continues without requiring model calls for every tick.
- The player can inspect the cause of major changes.

### W07 — Situation, mystery, adventure, and dungeon generation

**Priority:** P1  
**Roadmap alignment:** Phase 7  
**Current status:** Partial; fixed campaign and generation prompt foundations exist, but a validated graph-based generator is not established.

**Work**
- Define situation graphs, actor goals, clocks, and state transitions.
- Define clue/revelation graphs with provenance and redundant discovery paths.
- Build villains with goals, resources, constraints, agents, and clocks.
- Generate connected scenes, locations, encounters, and dungeon topology.
- Connect personal, companion, faction, and main campaign arcs.
- Validate campaign packages before the opening scene.
- Support player-driven branches and multiple endings.

**Acceptance**
- Generated campaigns pass schema, geography, resource, and continuity validation.
- Every essential revelation has multiple discovery paths.
- One failed roll or missing NPC cannot block all campaign progress.
- Player choices materially alter situations, relationships, factions, or endings.
- Campaign seeds and generated state survive save/load.

### W08 — Exploration, travel, survival, downtime, crafting, and strongholds

**Priority:** P1  
**Roadmap alignment:** Phase 8  
**Current status:** Partial; travel watches, supplies, fatigue, camp/rest, gathering, and player journey foundations exist.

**Work**
- Add route, terrain, elevation, weather, pace, navigation, and travel encounter mechanics.
- Add dungeon exploration procedures: lighting, vision, noise, searching, traps, and environmental hazards.
- Formalize rest eligibility, interruptions, recovery, and resource refresh.
- Add gathering, foraging, hunting, fishing, cooking, repairs, and validated crafting.
- Add downtime projects with time, cost, progress, and interruption.
- Add stronghold facilities, staff, defense, supplies, and regional influence.
- Make relaxed and strict survival options explicit campaign settings.

**Acceptance**
- Time/supply accounting agrees across UI, character state, and world simulation.
- Travel can pause, interrupt, resume, and save without duplicate costs.
- Rest refreshes only allowed resources.
- Crafting consumes validated ingredients exactly once.
- Downtime and stronghold projects persist and resume correctly.

### W09 — Conversation-first player experience

**Priority:** P1  
**Roadmap alignment:** Phase 9  
**Current status:** Partial; Adventure is natural-language-first and player-stage guidance exists, but the full application is not yet a coherent conversation-first interface.

**Work**
- Keep the current scene, relevant narration, dialogue, and one action input central.
- Keep advanced rules controls available but context-sensitive and secondary.
- Show concise mechanical rulings with expandable detail.
- Add contextual affordances for maps, party, NPCs, clues, objects, inventory, and combat.
- Align Adventure, character sheet, map, Journal, and combat to the same committed state.
- Redesign Journal into facts, rumors, clues, commitments, and unresolved questions.
- Verify touch targets, readability, accessibility, keyboard control, and offline PWA behavior.

**Acceptance**
- New players can complete a meaningful session without operating mechanical selectors.
- Advanced players can inspect detailed rules/math without forcing that detail on beginners.
- Every screen shows the same canonical state.
- Desktop, mobile, PWA, and standalone builds behave consistently.
- A player can always identify the current scene, available actions, resources, and next meaningful step.

### W10 — The Chronicler gateway and production operations

**Priority:** P1  
**Roadmap alignment:** Phase 10  
**Current status:** Partial; Worker and client code include provider adapters, allowlists, bounds, Turnstile validation, rate limiting, and safe client-side validation. Actual production deployment/authentication must be independently verified.

**Work**
- Verify the deployed Worker and its health/configuration in the target environment.
- Keep provider credentials and Turnstile secret server-side.
- Treat Turnstile as anti-automation, not user identity or campaign authorization.
- Add user/session identity and campaign-scoped authorization if connected campaigns require private state.
- Retain route/task allowlists, origin/host restrictions, bounded requests, and rate limits.
- Add per-user/campaign usage quotas, cost controls, request IDs, timeout/retry behavior, and telemetry.
- Redact secrets and unnecessary personal information from logs.
- Evaluate providers using the same seeded scenarios for continuity, action accuracy, agency, voice, and cost.
- Keep offline mode fully usable for supported local mechanics.

**Acceptance**
- No provider or Turnstile secret appears in client files or browser storage.
- Unauthorized users cannot access another campaign's private data.
- Malformed, refused, timed-out, or stale calls cannot mutate committed state.
- Usage/cost is bounded and observable.
- Provider changes do not require save migrations.
- Local fallback remains available when the gateway is offline.

### W11 — Co-op multiplayer and shared-world authority

**Priority:** P2  
**Roadmap alignment:** Phase 11  
**Current status:** Partial; transport, shared state, initiative, conditions, and host/guest regressions exist, but real network concurrency and device behavior remain unverified.

**Work**
- Define player identity, character ownership, party permissions, and visibility.
- Establish authoritative command ordering and campaign revision checks.
- Synchronize committed state and event history.
- Separate private character knowledge, party knowledge, and public facts.
- Define turn/scene ownership and group responses.
- Handle disconnect, reconnect, retry, duplicate requests, conflicts, and host changes.
- Test guest-selected movement/teleports, condition prompts, long casting, death/revival, and save restore.

**Acceptance**
- Reconnect/retry cannot duplicate rolls, turns, items, rewards, or mutations.
- All clients agree on committed shared state.
- Private character knowledge is not leaked.
- Concurrent commands resolve deterministically or return a clear conflict.
- Real two-device sessions pass a documented manual checklist.

### W12 — Human evaluation, balance, and release quality

**Priority:** P2  
**Roadmap alignment:** Phase 12  
**Current status:** Automated coverage is substantial; human/device validation and balance acceptance remain outstanding.

**Work**
- Playtest with first-time, basic-D&D, experienced, rules-focused, and exploit-seeking players.
- Run multi-session campaigns across multiple regions, characters, and story arcs.
- Probe unusual actions, edge cases, exploits, ambiguous wording, and adversarial input.
- Evaluate pacing, fairness, memory, NPC acting, player agency, combat, rewards, and campaign progression.
- Test Android, desktop, PWA installation, offline behavior, updates, save export/import, and recovery.
- Test real multiplayer if enabled.
- Publish known limitations and supported-content boundaries.

**Acceptance**
- No critical save, data-integrity, security, or duplication defects.
- Supported rules meet the published accuracy matrix.
- Players can sustain coherent multi-session campaigns.
- New players can act naturally without a rules tutorial.
- Advanced players can inspect and deliberately override supported rules settings.
- Human/device evidence is recorded separately from automated CI.

---

## 7. Recommended dependency gates

The existing roadmap's phase ordering remains authoritative. These gates make the current V29 work executable.

| Gate | Work | Completion requirement | Depends on |
|---|---|---|---|
| G0 | V29.78 audit baseline | Current source/test inventory, known defects, profiles, evidence boundary | Current main |
| G1 | P0 rules contract | A0.1–A0.4 updated; active d20 and house-rule call paths inventoried | G0 |
| G2 | Domain transaction boundary | W01 request/command/result/event and idempotency foundation | G0 |
| G3 | Director contract | W02 typed action families, capability checks, safe fallback | G1, G2 |
| G4 | Core combat and rules | W03 action economy, attacks, saves, conditions, damage, death, resources | G1, G2 |
| G5 | Character and spell completion | Pillars II–III acceptance for supported content | G4 |
| G6 | Canonical memory | W04 stable entities, facts, events, provenance, migrations | G2 |
| G7 | NPC and faction simulation | W05/W06 autonomous behavior on canonical facts | G6 |
| G8 | Campaign generation | W07 validated situations, clue graphs, villains, dungeons | G6, G7 |
| G9 | Exploration/world activity | W08 shared clock/state, travel, survival, downtime, crafting | G4, G6 |
| G10 | Player experience | W09 coherent screens over the canonical state | G3–G9 |
| G11 | Production connected AI | W10 deployment, identity/authorization, quotas, seeded evaluation | G2, G3, G6 |
| G12 | Multiplayer authority | W11 concurrency, visibility, reconnect, two-device validation | G2, G4, G6 |
| G13 | Release confidence | W12 human evaluation, balance, devices, public support matrix | G0–G12 |

Work that does not violate dependencies—such as cataloguing supported spells, documenting data provenance, preparing test scenarios, and designing schemas—can proceed in parallel. Do not build autonomous world behavior on top of campaign facts that cannot yet be trusted.

---

## 8. First implementation sprint

These are the next concrete tasks. They are deliberately cross-cutting rather than another isolated gameplay feature.

### S0.1 — Complete the active rules discrepancy inventory

- Use [V36_S0_1_ACTIVE_RULES_DISCREPANCY_AUDIT.md](V36_S0_1_ACTIVE_RULES_DISCREPANCY_AUDIT.md) as the current discrepancy ledger. At audited gameplay head `5ba4505921f0996810ac7c228508dc3cb343745e`, R01–R13 have typed-resolution corrections and final-runtime coverage; R14 Abjure Foes and R15 multiplayer Shove are verified typed routes. No known R01–R15 item remains an unaddressed live bypass. R03 is dormant and R04 is superseded by the V30 concentration binding. Keep S0.1 open for the broader semantic caller sweep.
- Continue tracing every player, monster, companion, spell, opportunity, condition-triggered, class-feature, and legacy d20 caller through the final generated runtime and its UI/host dispatch.
- Keep the scanner's lexical allowlist separate from semantic reachability and correctness claims.
- Add failing deterministic final-runtime cases for every confirmed route before changing gameplay behavior; exercise final UI/dispatcher paths rather than helper-only tests.
- Keep S0.1 open until the caller inventory and test matrix are complete; do not begin S0.2–S0.5 or another architecture layer.
- Update V25_D20_RULES_AUDIT.md and the matching coverage rows.

**Done when:** every active ordinary d20 path has a named rule owner or an explicit documented exception.

### S0.2 — Complete the attack and save source matrix

- Continue the direct-die companion/feature audit from V26.
- Continue the ordinary-save and special-save inventory from V27/V28.
- Verify advantage/disadvantage source stacking and condition exceptions.
- Wire the player-facing voluntary saving-throw failure choice.
- Wire Legendary Resistance reset to an actual modeled monster Long Rest lifecycle and test tactical resource selection.
- Preserve dedicated death-save handling.

**Done when:** active attack/save paths are individually listed, tested through their final wrappers, and unsupported paths remain explicitly Partial.

### S0.3 — Complete the central action-economy ledger

- Inventory every action, bonus-action, reaction, movement, resource, and casting-time spend.
- Verify class features, Step of the Wind, Action Surge, Ready, opportunity attacks, potions, spell casts, and monster reactions.
- Ensure target/range/LOS/occupancy validation happens before resource commitment unless the rule explicitly says the action is spent on failure.
- Add same-turn and turn-reset scenarios for solo and multiplayer.

**Done when:** each action path has an explicit cost, invalid-use policy, resource transaction, and tested reset boundary.

### S0.4 — Finish the common damage/effect transaction

- Inventory all direct HP writes and per-hit damage sources.
- Define one ordering for damage dice, critical bonus dice, flat modifiers, resistance, immunity, vulnerability, guard, temporary HP, downed-state effects, repeat saves, and conditions.
- Preserve source markers only for the transaction they belong to.
- Add multi-hit, multi-source, and save/load tests.

**Done when:** the same damage source cannot bypass mitigation or apply death/repeat-save consequences twice.

### S0.5 — Build the cross-system scenario corpus

Include at minimum:

- Safe routine action: no roll and no fictional time cost.
- Feasible difficult action: correct check and visible DC source.
- Impossible action: clear rejection, no false success, no unintended resource cost.
- Natural 1/20 ability check, ordinary save, attack, and specialized death save.
- Advantage/disadvantage stacking and cancellation.
- Action spent, bonus action spent, reaction spent, movement, and turn reset.
- Out-of-range/obstructed attack, valid attack, cover, and reach boundary.
- Condition application, independent sources, duration expiry, and save/load.
- Damage resistance/immunity/vulnerability, temporary HP, downed target, and critical hit.
- Spell attack, save spell, concentration, consumed components, upcast, and long casting.
- Save/import/reload after meaningful mutations.
- Solo and host/guest equivalents for every supported multiplayer mechanic.

**Done when:** deterministic state results, resource costs, combat log, and player-facing explanations agree.

### S0.6 — Strengthen canonical campaign state and memory

- Inventory current save state, event memory, entity records, and migration boundaries.
- Define stable IDs and campaign revision for entities and actions.
- Separate facts, rumors, hypotheses, NPC beliefs, and player knowledge.
- Add provenance to memory writes and retrieval.
- Ensure one event or action cannot duplicate during retry or reconnect.

**Done when:** a seeded campaign can be saved/restored with stable entity identity and explainable memory.

### S0.7 — Keep the coverage dashboard synchronized

- Update each row only when its named acceptance evidence is satisfied.
- Link every partial area to its source owner and focused audit.
- Separate automated, persistence, live-device, and human-play evidence.
- Identify unsupported content directly.
- Do not promote a row based on the presence of a UI control, schema, or test-only function.

**Done when:** DND_RULES_COVERAGE.md and this backlog agree on current status and evidence.

---

## 9. Definition of done for every feature

A work item may be marked Implemented only when all applicable checks pass:

1. **Ownership:** a named source module owns the behavior and exposes a documented contract.
2. **Rules:** behavior matches the selected campaign profile or is clearly labelled as a house rule.
3. **Data:** required data is validated, versioned, and has source/license provenance where applicable.
4. **Determinism:** random outcomes are seedable/injectable for tests.
5. **Edges:** invalid input, boundaries, exceptions, multiple sources, and competing effects are tested.
6. **Integration:** the behavior works through the actual player-facing path.
7. **Resources:** action economy, slots, items, costs, and time are committed exactly once.
8. **Persistence:** state survives save/load/export/import and supported legacy migrations.
9. **Authority:** AI/narration cannot bypass validation or mutate state directly.
10. **Usability:** success, failure, interruption, and unsupported outcomes are understandable to the player.
11. **Compatibility:** solo/multiplayer and legacy routes behave consistently within their supported scope.
12. **Release:** standalone/PWA/Pages outputs contain the same tested canonical implementation.
13. **Evidence:** CI, live-device, and human acceptance are recorded as separate evidence types.

If code exists but one or more required categories are missing, retain Partial or Needs live verification.

---

## 10. Global non-negotiable invariants

- The deterministic game engine is the sole authority for dice, statistics, HP, damage, spell slots, inventory, rewards, progression, and campaign state.
- The Director may interpret or propose; validated services decide and execute.
- Narration describes committed outcomes and cannot invent mechanical results.
- A player action cannot bypass capability, prerequisites, range, line of sight, resource costs, or action economy merely because it is described persuasively.
- Invalid actions do not consume resources unless the selected rule explicitly says they do.
- Every consequential mutation is attributable to one validated action/event and is safe against duplicate submission.
- Player hypotheses, rumors, NPC beliefs, and confirmed facts remain separate.
- NPCs act only on information they could reasonably know.
- Failed checks do not arbitrarily close every path to essential information.
- House rules remain visible, optional, and persisted in the campaign profile.
- 2014 and 2024 mechanics are not mixed accidentally.
- Old saves migrate safely; invalid imports cannot replace the active campaign.
- Offline mode remains usable without a model provider for supported local mechanics.
- Provider failure, latency, or stale output cannot corrupt newer campaign state.
- Fictional casting/travel/rest time is campaign time, not a real-world timer.
- Automated tests are not presented as proof of human enjoyment, game balance, mobile usability, or real multiplayer reliability.
- No feature is promoted to complete merely because it has data, a menu, a prompt, or a unit test.

---

## 11. Cross-reference to the Complete Master Reference

The reference is the subject map; this backlog is the implementation translation.

| Reference area | Solo Realms work |
|---|---|
| Part I, D&D fundamentals and dice | A0.1–A0.3, W02, W03 |
| Part I, three pillars and core procedures | Pillar I, W02, W05, W08, W09 |
| Part I, combat and action economy | Pillar I, W01, W03 |
| Part II, character creation and mechanics | Pillar II, W03 |
| Part III, magic and spellcasting | Pillar III, W03 |
| Part IV, cosmology and planes | Pillar IV, modular setting/cosmology packs |
| Part IV, major campaign settings | Pillar IV, setting pack authoring |
| Part IV, deities and mythic figures | Pillar IV, lore/deity registry |
| Part IV, monsters and taxonomy | Pillar IV, W03, W06 |
| Part V, Dungeon Master operating system | Pillar V, W02, W09, W10 |
| Part V, encounter balance and challenge | Pillar I, Pillar V, W12 |
| Part V, NPCs, factions, and improvisation | Pillar V, W05, W06 |
| Part V, worldbuilding and homebrew | Pillar IV, Pillar V, W07 |
| Part VI, history and editions | Pillar VI, versioned rules profiles |
| Part VI, TTRPG ecosystem and licensing | Pillar VI, A0.4 |
| Appendix A, quick reference | W03 rules registry and player-facing guide |
| Appendix B, glossary | Versioned in-game Codex |
| Appendix C, research sources | Provenance/source registry and audit references |

---

## 12. Scope boundaries and non-goals

- The first supported rules target is the current 2024 SRD 5.2.1 profile. It is not a claim of full 2024 Player's Handbook, Dungeon Master's Guide, or every sourcebook option.
- The Solo Realms Enhanced profile is a legacy compatibility profile, not an implementation of 2014 5e.
- A faithful 2014 profile is separate work and must not be implied by the current profile names.
- Historical editions and other TTRPGs are optional reference/Codex content, not a reason to destabilize the active campaign engine.
- Setting packs are modular and must declare edition, canon, rules, and licensing scope.
- Do not simulate every NPC every second or require an AI request for every world tick.
- Do not rewrite the monolithic runtime in one release. Migrate one domain boundary at a time and retain compatibility adapters until tests prove they are safe to remove.
- Do not add more Director personality controls as a substitute for memory, rules accuracy, NPC autonomy, or evaluation.
- Do not call the connected Director production-ready until deployment, identity/authorization requirements, rate/cost controls, and monitoring are verified.
- Do not claim a full multiplayer release based solely on simulated browser tests.

---

## 13. Evidence and repository references

### Current implementation and design documents

- README.md — current project description and build instructions.
- PROJECT_LAYOUT.md — canonical source and generated build boundaries.
- ARCHITECTURE_V22.md — save architecture and compatibility foundations.
- SOLO_REALMS_COMPLETE_END_DESIGN.md — intended complete player and DM experience.
- SOLO_REALMS_TARGET_TECHNICAL_ARCHITECTURE.md — target data contracts, memory, events, rules, AI, and persistence.
- SOLO_REALMS_IMPLEMENTATION_ROADMAP.md — authoritative release phases and dependencies.
- DND_RULES_COVERAGE.md — detailed current rules-mechanics coverage ledger.
- V18_ATTRIBUTION.md — current attribution boundary.
- V20_GAMEPLAY_DESIGN.md and V21_PLAYTEST_REPORT.md — integrated gameplay and player-stage foundations.
- V23_DM_DESIGN.md — Director-first player action and adjudication foundations.
- CUSTOM_AI_DUNGEON_MASTER.md — The Chronicler role, gateway, security, deployment, and evaluation contract.
- V25_RULES_CONTRACT.md and V25_D20_RULES_AUDIT.md — campaign rules profiles, d20 semantics, and discrepancy inventory.
- V26_ATTACK_PIPELINE.md — inventoried attack migration and remaining attack paths.
- V27_SAVING_THROW_PIPELINE.md — ordinary save adapters and remaining save gaps.
- V28_SPECIAL_SAVING_THROWS.md — voluntary failure and Legendary Resistance implementation limits.
- V29_CONDITION_ENGINE.md — conditions, grappling, displacement, death/revival, long casting, and V29 follow-up evidence.

### Current source owners

- source/SR18_SYSTEMS_LAYER.js
- source/SR19_DIRECTOR_STUDIO.js
- source/SR19_REACTIVE_WORLD.js
- source/SR20_GAMEPLAY_ENGINE.js
- source/SR21_PLAYTEST_HARDENING.js
- source/SR22_SAVE_GUARD.js
- source/SR22_LEGACY_LEDGER.js
- source/SR23_DUNGEON_MASTER.js
- source/SR24_CUSTOM_AI_DM.js
- source/SR25_RULES_CONTRACT.js
- source/SR29_CONDITION_ENGINE.js
- source/SR29_DEATH_SAVES.js
- source/SR29_GRAPPLE_GAMEPLAY.js
- worker/src/index.mjs

### Current tests

- tests/run_v18.sh
- tests/solo_realms_player_journey_test.cjs
- tests/solo_realms_v18_rules_campaign_test.cjs
- tests/solo_realms_v18_systems_test.cjs
- tests/solo_realms_v18_multiplayer_test.cjs
- tests/solo_realms_v18_reliability_test.cjs
- tests/solo_realms_v18_save_db_test.cjs
- tests/solo_realms_v20_gameplay_test.cjs
- tests/solo_realms_v21_hardening_test.cjs
- tests/solo_realms_v21_stress_test.cjs
- tests/solo_realms_v22_data_integrity_test.cjs
- tests/solo_realms_v23_director_test.cjs
- tests/solo_realms_v24_ai_dm_test.mjs
- tests/solo_realms_v24_gateway_test.mjs
- tests/solo_realms_v25_rules_contract_test.cjs
- tests/solo_realms_v27_saving_throw_test.cjs
- tests/solo_realms_v28_special_saving_throw_test.cjs
- tests/solo_realms_v29_condition_engine_test.cjs

### Primary rules references for the current open baseline

- D&D Systems Reference Document 5.2.1: https://www.dndbeyond.com/srd
- 2024 Basic Rules — Playing the Game: https://www.dndbeyond.com/sources/dnd/br-2024/playing-the-game
- 2024 Basic Rules — Rules Glossary: https://www.dndbeyond.com/sources/dnd/br-2024/rules-glossary
- 2014 Basic Rules: https://www.dndbeyond.com/sources/dnd/basic-rules-2014
- Official Sage Advice and Errata: https://www.dndbeyond.com/sources/dnd/sae

The Complete Master Reference is a research/subject map. For mechanics that affect gameplay, the campaign's selected official rules source and its applicable errata control the implementation contract. Research informs design; it does not prove a feature is complete.

---

**Current V36 recommendation:** Continue S0.1 only. At audited gameplay head `5ba4505921f0996810ac7c228508dc3cb343745e`, the identified R01–R13 live bypasses have typed-resolution corrections and final-runtime coverage; R14 Abjure Foes and R15 multiplayer Shove are verified typed paths. No known R01–R15 discrepancy remains unaddressed. S0.1 is still Partial because the lexical scanner is not a semantic call-graph analyzer and the complete final-runtime caller inventory has not been proven exhaustive. Continue the broader caller sweep and keep ruleset/DC provenance and house-rule consumer audits distinct. Do not begin S0.2–S0.5 until S0.1 closes.

## V35 — merged domain ledger and remaining architecture boundary

The merged V35 increment implements:

- A persisted resource/inventory/turn-state domain-event ledger with bounded active/archive storage and fail-closed archive exhaustion.
- V33 transaction compaction with archived idempotency keys/fingerprints retained as replay guards; new mutations stop rather than silently dropping old guards when archive capacity is exhausted.
- A source mutation audit for direct currency, inventory, material, resource, Hit Dice, spell-slot, action-economy, movement and death-state writes. Every detected function owner must be classified and gameplay owners must have an installed adapter.
- Pure planners for resource spend/reset, inventory and material operations, typed attack/spell/damage/healing/death-save/movement preconditions.
- Ruleset/DC provenance on typed d20 results and V33 command records; strict SRD/Enhanced house-rule separation.
- A data-only content import boundary with source/version/license/attribution metadata, rights attestation and SHA-256 checksums.
- Host-issued bearer resume credentials and per-connection multiplayer session authorization.

**Remaining P0/P1 work is explicitly not closed by V35:** pure deterministic effect handlers have not replaced every legacy effect owner; the mutation scanner is lexical rather than a semantic proof; not every ad-hoc DC/rules caller and house-rule consumer has been individually verified; there is no faithful 2014 profile; user rights attestation is not legal verification; account identity, host migration, production two-device reconnect/concurrency tests and human playtests remain open. Review [V35_DOMAIN_ARCHITECTURE.md](V35_DOMAIN_ARCHITECTURE.md), [V35_ACTIVE_MUTATION_INVENTORY.md](V35_ACTIVE_MUTATION_INVENTORY.md) and [V35_CONTENT_PROVENANCE.md](V35_CONTENT_PROVENANCE.md).

The source audit and full regression are part of `tests/run_v18.sh`. V35 is merged; its remaining architectural limits are open follow-on work, not a pending merge gate. V36 S0.1 is tracked separately on its own branch. That branch has typed-resolution corrections for the identified R01–R13 live bypasses and final-runtime verification that R14/R15 are already typed. S0.1 remains partial because the broader caller inventory is not yet exhaustive.
