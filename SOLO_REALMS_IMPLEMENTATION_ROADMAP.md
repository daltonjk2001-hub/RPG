# Solo Realms — Full End-State Implementation Roadmap

**Purpose:** Deliver the complete target described in SOLO_REALMS_COMPLETE_END_DESIGN.md.  
**Starting point:** V33–V35 are integrated and merged to `main`; the current game is the cumulative V19–V35 system. The next focused engineering checkpoint is V36 S0.1 rules-authority/source audit, not another architecture layer.  
**Policy:** Work in independently testable increments. Merge only after the phase gate is satisfied.

The roadmap is dependency-ordered. The order matters: campaign state, rules authority, and memory must be reliable before autonomous NPCs, dynamic campaign generation, or expanded AI control are layered on top.

For the current code-level audit, six-pillar D&D reference mapping, P0 discrepancies, cross-system workstreams, and concrete acceptance criteria, see [DND_IMPLEMENTATION_BACKLOG.md](DND_IMPLEMENTATION_BACKLOG.md). The roadmap remains the release-phase and dependency authority; the backlog translates it into evidence-linked implementation work.

---

## Release philosophy

Every implementation phase must:
- start from main and use a dedicated feature branch;
- have an explicit scope and measurable acceptance criteria;
- add tests before or alongside behavior changes;
- preserve old saves or include a migration;
- rebuild standalone, PWA, and GitHub Pages outputs from canonical sources;
- run the entire regression suite on the supported Node versions;
- record limitations honestly;
- merge only after CI and generated-artifact checks pass.

A “phase complete” means its acceptance criteria are met. A demo or isolated feature does not close a phase.

---

## Phase 0 — End-state design baseline

**Status:** The end-state design, target architecture, roadmap, and acceptance boundaries are present on main. This is the established design baseline, not a claim that later implementation phases are complete.

Deliverables:
- complete end-state game design;
- target technical architecture;
- dependency-ordered implementation roadmap;
- explicit current-versus-target boundaries;
- research references and acceptance gates.

Exit criteria:
- one canonical destination document exists;
- architecture matches the product design;
- every unfinished system is placed in an implementation phase;
- no document claims that V23 already implements future systems.

---

## Phase 1 — Stabilize the V29 foundation and extract the domain boundary

**Goal:** Stop new gameplay logic from depending on global function replacement and DOM state.

Work:
- inventory V18–V29 global functions, wrappers, events, build transformations, and initialization order;
- document current state owners and compatibility adapters;
- introduce versioned action, plan, command, result, and event contracts;
- isolate the V23/V24 local planner, connected-plan validator, and later V25–V29 rules services behind explicit contracts;
- move action resolution behind a single explicit orchestration API;
- move save calls and UI rendering out of core resolver modules;
- keep legacy globals as adapters while call sites migrate;
- add transaction IDs, idempotency keys, and campaign revision checks.

Acceptance:
- no new core module reads DOM values directly;
- action resolver accepts explicit state/context/options;
- one action cannot be applied twice after refresh/retry;
- model failure cannot partially mutate state;
- legacy tests and old saves remain compatible;
- standalone/PWA/Pages builds are generated and pass integrity checks.

Not included yet: major narrative redesign, new world simulation, or full campaign generation.

---

## Phase 2 — Complete Director adjudication

**Goal:** Make natural-language action handling reliable across the full range of ordinary play.

Work:
- replace keyword-first classification with intent parsing plus context and explicit mechanic selection;
- represent no-roll, ability check, save, attack, contest, spell, time/resource action, clarification, and unsupported action distinctly;
- add fiction/feasibility checks and capability validation;
- improve target resolution, pronoun/reference resolution, multi-step intent, negation, corrections, and quoted text handling;
- allow the connected model to propose a typed plan, but validate every field against rules and current state;
- add local deterministic fallback behavior for all supported mechanics;
- preserve player overrides as deliberate advanced settings;
- produce an explanation for no-roll and check decisions;
- create result structures with partial success and consequence options where the game system supports them.

Acceptance:
- representative actions route to the correct mechanic;
- routine unopposed actions do not produce rolls;
- attacks and spells never route to a generic ability check;
- impossible attempts do not become possible through high dice;
- ambiguous inputs ask one direct clarification instead of guessing;
- failed/malformed model responses fall back safely;
- AI plan evaluation covers varied phrasing and adversarial/contradictory inputs.

---

## Phase 3 — Rules completeness and consistency

**Goal:** Ensure every core game mechanic shares one authoritative rules service.

Work:
- audit the adopted SRD/ruleset and every currently implemented rule;
- complete ability checks, saves, attacks, contests, movement, action economy, conditions, damage, healing, rests, progression, and resource use;
- audit spell schema and resolution for range, area, components, duration, concentration, saves, upcasting, and ongoing effects;
- complete monster action data and enemy decision constraints;
- reconcile tactical map geometry with range, cover, line of sight, and movement legality;
- add combat end conditions, morale/surrender/retreat, environmental objects, and persistent effects;
- make all rule decisions testable without a browser.

Acceptance:
- a rules matrix documents each supported mechanic and any intentional house rule;
- each mechanic has unit, edge, integration, and persistence tests;
- no UI code owns mechanical calculation;
- combat and spell results are reproducible from seeded tests;
- rule explanations match the committed mechanical result.

---

## Phase 4 — Canonical campaign state, events, facts, and memory

**Goal:** Give the game reliable long-term continuity.

Work:
- establish stable entity IDs and a campaign revision;
- introduce append-only domain events;
- create the fact/belief/observation ledger with provenance and visibility;
- migrate V23 event records into the new event schema;
- add relationship graph data;
- separate player knowledge, party knowledge, NPC knowledge, and world truth;
- implement memory tiers: working, campaign, episodic, semantic/reflection, and archive;
- add relevance/recency/importance/entity retrieval;
- generate evidence-backed summaries with source event IDs;
- detect contradictions without erasing evidence;
- migrate old save formats through explicit versioned steps.

Acceptance:
- every consequential state change has an event;
- every campaign fact has a source or an explicit generated-world origin;
- an NPC cannot use information it could not know;
- player hypotheses never become canon automatically;
- long-session memory retrieval returns relevant events without flooding context;
- old saves load and round-trip through export/import.

---

## Phase 5 — NPCs, social scenes, companions, and rival parties

**Goal:** Make the world inhabitant layer feel like people with their own lives rather than dialogue endpoints.

Work:
- create NPC identity, personality, goal, fear, belief, schedule, resource, and relationship schemas;
- implement directional relationship dimensions rather than a single friendship number;
- give important NPCs bounded episodic memory and evidence-backed reflections;
- implement social adjudication based on motive, stakes, leverage, truth, and prior history;
- add NPC observation/knowledge propagation;
- implement deterministic schedule and feasible action selection;
- add companion autonomy with player-agency constraints and tactical preferences;
- add rival adventuring parties with goals, capabilities, progress, and consequences;
- support promises, debts, rivalries, loyalty, betrayal, departure, and return.

Acceptance:
- recurring NPC behavior is stable across sessions;
- dialogue respects what the speaker knows and believes;
- social success is not mind control;
- companions do not make player-character decisions;
- NPCs and rivals cannot teleport or act on unearned information;
- significant relationship changes have traceable causes.

---

## Phase 6 — Living world, factions, settlements, and regional simulation

**Goal:** Make the world advance beyond the immediate scene.

Work:
- implement immediate, regional, and distant simulation layers;
- centralize time and scheduled events;
- create faction goals, plans, resources, alliances, conflicts, and territory;
- create settlement status, supply, services, local power, and economic pressure;
- simulate travel and regional threats with bounded deterministic ticks;
- propagate rumors through plausible information routes;
- advance antagonist plans and clocks when player actions or time justify it;
- introduce rival-party events and regional opportunities;
- make simulation resumable and idempotent across save/load.

Acceptance:
- ignored situations can advance and transform coherently;
- every faction action has resources, time, and a causal trigger;
- regional events are reproducible from a seed/event log;
- world time does not double-advance after reload;
- distant simulation does not require one AI call per NPC;
- the player can inspect why a major world change occurred.

---

## Phase 7 — Situation, mystery, adventure, and campaign generation

**Goal:** Generate coherent adventures and long campaigns rather than disconnected quest prompts.

Work:
- implement situation graph schemas and state transitions;
- implement revelation/clue graphs with provenance and redundant clue paths;
- build villains with feasible plans, resources, limitations, and clocks;
- create dynamic scene and encounter construction;
- validate geography and actor/goal relationships;
- generate dungeons with topology, loops, factions, hazards, and changing inhabitants;
- connect personal, companion, faction, and main conflict arcs;
- create campaign seed and structured package validation;
- support alternate endings and transformed situations;
- make the Director improvise from the situation model rather than adding arbitrary plot branches.

Acceptance:
- campaign generator produces a validated playable package before the opening scene;
- every critical revelation has multiple independent paths;
- no single required action or one roll blocks the campaign;
- player choices can change the primary conflict and ending;
- generated NPCs, factions, places, and clues have coherent causal relationships;
- long campaign seeds remain stable after reload and migration.

---

## Phase 8 — Exploration, travel, survival, downtime, crafting, and strongholds

**Goal:** Turn the world into a place the character can inhabit over time.

Work:
- complete travel routes, terrain, watches, weather, navigation, supplies, and encounters;
- add dungeon exploration procedures, lighting, noise, traps, and environmental hazards;
- add rest interruption, recovery, resource refresh, and world-time consequences;
- add gathering, foraging, hunting, fishing, cooking, repair, and crafting with validated recipes;
- add downtime activities and long projects;
- add stronghold/base facilities, staff, defenses, supply, visitors, and regional influence;
- add economic updates when relevant events change supply or demand.

Acceptance:
- travel time and resources are consistent across UI, world simulation, and save data;
- optional survival strictness is campaign-configurable;
- crafting consumes exactly the validated materials and time;
- downtime projects can be interrupted and resumed;
- settlement/stronghold changes appear in the world and are visible in the journal.

---

## Phase 9 — Conversation-first interface and presentation overhaul

**Goal:** Make the complete underlying systems feel like one coherent Dungeon Master experience.

Work:
- redesign Adventure around scene, narration, dialogue, and one free-form action field;
- remove duplicate/legacy action controls from the normal path;
- display mechanical rulings only when relevant and reveal detailed math on demand;
- contextualize map, party, NPC, object, clue, and combat affordances;
- present NPC voices and dialogue distinctly;
- improve transitions, scene pacing, and consequence presentation;
- simplify character creation and first-session onboarding;
- redesign journal into facts, rumors, clues, promises, and unresolved questions;
- improve mobile layouts, touch targets, keyboard flow, accessibility, and PWA offline behavior;
- ensure every screen reflects canonical state rather than storing its own version.

Acceptance:
- a new player can complete a meaningful session without opening a mechanical selector;
- the interface works on mobile and desktop;
- normal action-taking is natural-language first;
- advanced controls remain accessible but never required;
- the same state is shown consistently in Adventure, character, map, journal, and combat screens.

---

## Phase 10 — Connected Director service and production operations

**Goal:** Make connected AI secure, resilient, observable, and controllable.

Work:
- design and deploy a separate HTTPS gateway;
- move provider secrets server-side;
- implement authentication, quotas, rate limits, request validation, and provider adapters;
- use structured outputs/tool calls where supported and validate them again in the application;
- implement timeout/fallback and stale-revision handling;
- add cost budgets and per-campaign call controls;
- redact secrets and unnecessary personal data from logs;
- add provider health/diagnostics and local-mode status;
- evaluate connected model versions against the same seeded scenario suite.

Acceptance:
- no provider key appears in client bundles or browser storage;
- gateway calls are authenticated and campaign-scoped;
- malformed, refused, or timed-out calls cannot mutate state;
- usage/cost can be measured and bounded;
- local/offline mode remains fully playable;
- provider changes do not require a game save migration.

---

## Phase 11 — Co-op multiplayer and shared-world hardening

**Goal:** Extend the stable single-player campaign model to optional shared campaigns.

Work:
- define player identity, ownership, permissions, and character control;
- introduce authoritative command ordering and optimistic revision checks;
- synchronize canonical state and event history;
- distinguish private, character, party, and public knowledge;
- implement turn/scene ownership and group response handling;
- support disconnect/reconnect and idempotent retries;
- test concurrent commands, conflicts, and state recovery.

Acceptance:
- no duplicate actions, rewards, rolls, or state mutations under reconnect/retry;
- all players see the same committed public state;
- private knowledge is not leaked to other characters;
- the Director can address a group coherently;
- real two-device sessions pass manual testing.

---

## Phase 12 — Human evaluation, balance, and public release

**Goal:** Prove the game is enjoyable, fair, understandable, and robust over actual sessions.

Work:
- recruit or run human tests across first-time, familiar, experienced, and rules-focused players;
- run extended campaigns across several regions and story arcs;
- test creative action attempts, loopholes, rules edge cases, and intentionally adversarial inputs;
- evaluate pacing, memory, voice, player agency, social interactions, combat tactics, and rewards;
- run Android/desktop/PWA install, offline, update, export/import, and recovery tests;
- test multiplayer on real devices if enabled;
- document known limits and release notes;
- revise prompts and rules based on repeatable failures rather than anecdotes alone.

Acceptance:
- no critical save/data/security defects;
- no known reward/roll duplication exploits;
- rules accuracy and state consistency meet the project's published target;
- human players can sustain a satisfying multi-session campaign;
- first-time players understand how to act without a rules tutorial;
- mobile and desktop builds pass real-use checks;
- any deferred feature is clearly identified and does not masquerade as complete.

---

## Dependency map

| Foundation | Required before |
|---|---|
| Phase 1 explicit domain boundary | All later domain extractions |
| Phase 2 adjudication contract | Full conversational play |
| Phase 3 authoritative rules | Combat, spells, progression, and encounter balance |
| Phase 4 event/fact/memory model | Reliable NPCs, factions, and long campaigns |
| Phase 5 NPC/relationship model | Social stories, companions, and rival parties |
| Phase 6 world scheduler | Dynamic campaign clocks and antagonist plans |
| Phase 7 situation/clue graph | Reliable generated adventures and mysteries |
| Phase 8 world activity systems | Full travel, downtime, crafting, and base play |
| Phase 9 coherent presentation | Public player experience |
| Phase 10 secure gateway | Production connected AI |
| Phase 11 shared authority | Co-op multiplayer |
| Phase 12 human validation | Public release confidence |

Some work can run in parallel after the required contracts exist. No later phase should bypass an incomplete foundation.

---

## What is already done versus what remains

### V23–V31 foundations already merged
- Natural-language-first Adventure input, local no-roll/check planning, feasibility guards, and connected plan validation.
- The Chronicler client and provider-neutral Worker gateway code, with bounded tasks/requests, server-side secrets, Turnstile verification, and rate limiting; production deployment and user identity are not assumed.
- Persisted campaign rules profiles, the 2024 SRD 5.2.1 baseline, explicit Solo Realms house-rule switches, DC provenance, and typed d20 services.
- Typed attack resolution for inventoried call sites, ordinary saving-throw adapters, voluntary-failure service support, and persisted Legendary Resistance counters.
- The V29 condition registry, duration/expiry model, Exhaustion, grapple/shove/push/pull, source-aware condition effects, tactical teleport integrations, death/revival foundations, and long-casting workflows.
- Player-stage guidance, campaign objectives, save validation, reward deduplication, and the connected five-beat player-journey regression.
- V30: the seven P1 and two P2 attack/save source-audit findings are repaired and covered by final-runtime regression tests; the generated build includes a semantic d20 inventory guard.
- V31: Help/Vex, Advantage/Disadvantage aggregation, threatened ranged attacks, solo cover, player/monster weapon range and reach, and supported weapon-mastery dispatch are repaired and covered by final-runtime regression tests.
- Reproducible standalone/PWA/Pages builds, Node 20 hardening, Node 22 full regression, and main-branch Pages publication after regression.

### V33 transaction milestone
- Adds a persisted revisioned transaction ledger, idempotency/replay checks, stale-revision rejection, snapshot rollback, nested-action aggregation, and post-commit save/render/sync/narration handling.
- Places the V23 Director route and its V21 mechanics resolver behind one outer transaction so the Director continuity event is committed with the gameplay result.
- Captures the campaign revision and action ID before the connected Director awaits a model plan, then rejects a stale proposal before gameplay mutation.
- Documents covered V33 entry points in V33_ACTIVE_SOURCE_INVENTORY.md.

### V34 typed-command milestone (merged)
- Replaces the V33 generic descriptor/validator/build bindings with V34 command-specific preconditions for active weapon attacks, spell casts, class resource spending, item/supply use, healing/damage, death saves, rests, movement and monster/companion actions.
- Validates actual actor/target identifiers, action economy, resource keys/quantities, inventory stack ownership, available spell/slot/material data, range when tactical positions are available, death-save state, and rest conditions before the legacy resolver executes.
- Brings nested effects such as potion item use plus healing and monster/spell damage into the same V33 transaction.
- Records scope and uncompleted migration boundaries in V34_TYPED_COMMAND_MIGRATION.md and V34_ACTIVE_COMMAND_INVENTORY.md.
- Remaining work: extract pure domain handlers, complete the entire resource/reset ledger, trace every legacy item/feature/monster path, add connected-user actor authorization, and close the separate ruleset/DC, house-rule and content-provenance P0 workstreams.

These are implemented foundations with explicitly bounded scopes. They do not prove complete rules, world simulation, production AI deployment, full multiplayer reliability, balance, or human playability.

### Not yet complete
- Exhaustive active and legacy attack/save/feature call-site inventory beyond the repaired V30/V31 matrix.
- Complete action economy, damage/mitigation, spell, class/subclass, feat, multiclass, rest, and resource parity across supported paths.
- Per-feature typed-command/domain extraction, complete resource/target/authority metadata, and safe transaction-journal archival beyond the V33 compatibility boundary.
- Canonical campaign facts, provenance, entity knowledge boundaries, and long-horizon memory.
- Rich NPC autonomy, companion arcs, rival parties, and deterministic faction/settlement simulation.
- Validated situation/clue graphs, dynamic campaign generation, and robust dungeon/environment systems.
- Complete exploration/travel/downtime/stronghold procedures and a coherent conversation-first UI across all screens.
- Verified production Worker deployment, campaign-scoped identity/authorization where required, usage/cost monitoring, and model evaluation.
- Production-grade co-op authority, real two-device reconnect/concurrency validation, and human multi-session playtests.

The V32 audit snapshot is recorded in [V32_REPOSITORY_AUDIT.md](V32_REPOSITORY_AUDIT.md). The V33 transaction design is recorded in [V33_ACTION_TRANSACTION_ARCHITECTURE.md](V33_ACTION_TRANSACTION_ARCHITECTURE.md), and V34 typed-command scope is recorded in [V34_TYPED_COMMAND_MIGRATION.md](V34_TYPED_COMMAND_MIGRATION.md) and [V34_ACTIVE_COMMAND_INVENTORY.md](V34_ACTIVE_COMMAND_INVENTORY.md). The next code work should advance Phase 1 and the P0/P1 workstreams in DND_IMPLEMENTATION_BACKLOG.md, not add another isolated feature. The design is the destination; the roadmap is the controlled path to reach it.


## V35 — domain ledger and remaining architecture boundary

V35 advances Phase 1 with a persisted domain-event ledger, direct-write source inventory, pure precondition planners, transaction replay protection during compaction, rules/DC provenance, a non-executable content import contract, and stronger host-authoritative co-op session authorization.

This does **not** complete all architecture work. Legacy effects still execute inside the V33 transaction boundary; the V35 planners are pure precondition/planning functions, not replacements for every deterministic feature/spell/combat handler. The DC and house-rule provenance layer still needs a per-resolver caller audit. The source audit is lexical and requires manual semantic review. A faithful 2014 profile, full account identity and live two-device validation remain outstanding.

V35 source inventory, import/license/checksum boundaries and test requirements are documented in:
- [V35 domain architecture](V35_DOMAIN_ARCHITECTURE.md)
- [V35 active mutation inventory](V35_ACTIVE_MUTATION_INVENTORY.md)
- [V35 content provenance](V35_CONTENT_PROVENANCE.md)

V33, V34 and V35 have now been integrated and merged to `main` in dependency order. The integration merge is `a4f128e6477039f9ac22e16b9560e7f5a76a9c40`; the subsequent release-assets publisher commit is `826fe5c82bd4f12da06b317d3777e3cdb1734a93`. The project update reports that post-merge checks passed. Future increments must still satisfy the release gates on their own final branch head; a green parent run does not validate a later child head.

## V36 — rules authority and source audit checkpoint

V36 begins with S0.1 only: inventory active ability-check, saving-throw, attack, feature, spell, monster, companion, and opportunity-attack call paths; identify each rules owner; and distinguish reachable routes from retained historical helpers. The initial source-review findings are recorded in [V36 S0.1 active rules discrepancy audit](V36_S0_1_ACTIVE_RULES_DISCREPANCY_AUDIT.md).

S0.1 remains Partial. The initial audit confirmed live typed-resolution gaps in solo and multiplayer Grapple, Topple/Cleave mastery follow-ups, multiplayer single-target spell saves, multiplayer Hide/Flee, Rogue Cunning Action Hide, the supplementary V8 custom-action form, V7/V5 legacy skill checks, and the V5 Tactics-page Shove route. At audited gameplay head `5ba4505921f0996810ac7c228508dc3cb343745e`, the identified R01–R13 live bypasses have typed-resolution corrections and final-runtime coverage; R14 Abjure Foes and R15 multiplayer Shove are verified typed paths. No known R01–R15 queue item remains an unaddressed live bypass. Dragonborn Breath is dormant; the retained V29 long-cast body is superseded by V30. Modern Shove/Grapple escape and save routes, plus the current V23 main Director form, are typed; base solo-grid/enemy attack comparators are superseded. Continue the broader semantic caller inventory and test plan; do not move to S0.2–S0.5 before S0.1 closes.
