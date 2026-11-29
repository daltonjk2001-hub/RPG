# Solo Realms V23 — Director-first gameplay design

## Objective

V23 changes the center of the Adventure loop from a player-operated rules form to a Dungeon Master conversation. The player describes intent in ordinary language. The Director determines the likely activity, whether the outcome is meaningfully uncertain, the relevant skill, and the challenge target. The rules engine then rolls and applies state changes. The Director narrates the outcome without becoming a second, competing rules engine.

This is an incremental gameplay change, not a claim that a static GitHub Pages site now hosts a fully autonomous AI Dungeon Master.

## Rules and adjudication policy

The adjudication sequence is:

1. Understand intent. Identify the earliest relevant action in the player's description. Ignore an action negated by the player (for example, "I do not attack; I try to persuade the guard").
2. Check the fiction first. Ask whether the character can do this with the information, tools, position, time, and capabilities already established. Impossible actions are not made possible by a good die roll.
3. Decide whether to roll. An unopposed, routine, or effectively certain action should usually happen without a die roll. A check is for an uncertain outcome where failure would matter. Rest is a time-and-resource activity, not an ability check by default. Safe travel advances the journey clock and resource accounting without inventing a check.
4. Choose the mechanic. For an uncertain non-combat task, choose the most relevant ability/skill and set a DC based on the task and circumstances. The player does not need to select these in normal play.
5. Resolve once. Existing V18/V21 rules code owns the roll, character modifiers, advantage/disadvantage, world-clock changes, NPC/faction updates, and campaign data. A model must never supply a die result or rewrite the mechanical outcome.
6. Explain the result. Show the check (or explain why no check was needed), the outcome, and a concrete situation change. Failure should create a cost, complication, lost opportunity, or changed relationship where appropriate, rather than simply saying "nothing happens".
7. Remember what happened. Record bounded structured events. Keep player theories distinct from established evidence; a character saying "I think the steward did it" must never silently become a world fact.

### Challenge targets

The V23 automatic DC planner uses the official SRD 5.2.1 typical DC ladder: 5 (very easy), 10 (easy), 15 (medium), 20 (hard), 25 (very hard), and 30 (nearly impossible). The planner only chooses an initial target from the text cues it can reliably interpret. More nuanced circumstances still require future contextual adjudication and optional human/DM override.

The rules engine compares the final check total to the DC. A natural 1 or 20 on an ability check does not independently replace that comparison. Attacks and saving throws continue to use their own established mechanics.

## Player-facing interaction

The main Adventure action form presents one primary control: What do you do? The submit action is Ask the Director. Manual mode, skill, difficulty, roll state, target, and objective controls remain available inside a collapsed advanced section for accessibility, house rules, and deliberate overrides. Normal play no longer requires the player to pre-adjudicate their own action.

Combat remains a dedicated rules flow. V23's free-form action adjudicator supports tactical positioning/maneuvers, but it does not replace the existing attack, spell, initiative, monster-turn, or damage systems.

## Offline-first and connected narration

The local Director always works without a network connection. It classifies intent, chooses no-check versus check, selects a provisional skill/DC, calls the existing deterministic action resolver, and writes a bounded action record. Offline narration is intentionally conservative: it describes the result category and leaves room for the player to act, rather than inventing facts to make the prose more exciting.

When a player has explicitly configured a model connection, the connected Director can first propose a structured ruling (activity, check/no-check, skill, and DC) using the current campaign context and action-relevant continuity events. Its output is accepted only when the mode and skill are allow-listed, the check flag is boolean, and the DC is on the typical 5/10/15/20/25/30 ladder. The existing conversation response envelope is parsed explicitly. Invalid output falls back to the local plan. Weapon attacks and spell casts are routed to the dedicated combat/spell systems rather than being disguised as ability checks.

After the deterministic resolver has rolled and applied state changes, the model may optionally provide second-pass narration. That prompt treats the rules result and campaign state as read-only. The model cannot roll dice, award items/XP/gold, inflict damage, alter inventory, advance objectives, introduce NPCs, or change scene state. A late response is ignored when a newer action has replaced the outcome being narrated. Failures fall back to the already-saved offline result. A connected action can therefore require two model calls (ruling, then narration); users without a configured provider continue entirely offline.

The V23 build also moves the PWA cache to a content-hashed solo-realms-systems-v23 namespace. Activation removes the prior Solo Realms cache so an installed client does not keep serving the old V18 shell; the build tests require the PWA and Pages workers to match. A GitHub Pages deployment cannot provide a private provider key or run a persistent model server by itself. A real hosted AI deployment needs a separately operated HTTPS server-side proxy with authentication, rate limits, request validation, logging policy, and secret management. Client-side API keys must not be embedded in the public app.

## Continuity memory

The campaign's V23 events list is an event-oriented record of the player's action and the deterministic result. Each event stores a bounded action description, day, location, relevant NPC/target, mode, check kind, skill/DC/total when applicable, success/complication, and compact tags.

The active log is capped at 240 events. The Director receives a small recent window and up to eight retrieved events for a new narration. Retrieval currently uses simple lexical overlap plus recency and target references; it is not a vector database, a knowledge graph, or a guarantee of complete long-campaign recall.

The memory policy is deliberately conservative:
- Recorded action/result pairs are historical events.
- Evidence references are not the same thing as proof of a theory.
- Player hypotheses remain hypotheses.
- NPC memory is still bounded by what that NPC plausibly observed or learned.
- Old event logs are bounded to protect browser storage and save validation.

The V23 save guard rejects malformed or oversized event lists and retains the existing compatibility path for older saves that do not contain V23 data.

## Narrative and scenario design principles

The Director should not rely on a single linear chain of required actions. Investigation content should distribute independently discoverable clues across multiple people, locations, objects, and events. A failed check should not erase every route to essential information. Use a node-based scenario graph and redundant clue placement so players can approach a mystery in more than one way. This is aligned with the Alexandrian's node-based design and Three Clue Rule.

Campaign continuity needs more than a transcript. Later phases should add explicit entities, facts with provenance, clues, relationships, faction goals, deadlines, clocks, and unresolved threads. Memory writes should be event-driven; retrieval should be relevance-aware and small enough not to drown the current scene in unrelated history. The Generative Agents work motivates experience records, reflection, and retrieval; MemGPT motivates tiered memory rather than putting an ever-growing transcript in every prompt. These are design inspirations, not evidence that V23 already implements those full research architectures.

## Verification

The V23 test suite covers:
- intent order and negation;
- automatic no-check versus meaningful checks;
- skill and DC selection;
- safe travel/rest time advancement;
- preservation of the existing roll and character proficiency resolver;
- prevention of objective/relationship farming on routine no-roll actions;
- bounded event memory and relevant retrieval;
- player-facing control visibility and advanced-control overrides;
- read-only model narration wiring and continuity context.

The repository-wide test runner also retains all V18–V22 rules, multiplayer, PWA, save, stress, data-integrity, and release-integrity suites.

Automated tests cannot validate whether narration is compelling or whether DC choices feel fair across a real table. Android browser/PWA testing, real two-device multiplayer testing, and playtests with new and experienced tabletop players remain release follow-ups.

## Research references

- D&D Systems Reference Document 5.2.1 — https://www.dndbeyond.com/srd — official rules reference and typical DC ladder.
- D&D 2024 Basic Rules: Playing the Game — https://www.dndbeyond.com/sources/dnd/br-2024/playing-the-game — d20 tests, checks, and adjudication.
- The Alexandrian: Node-Based Scenario Design — https://www.thealexandrian.net/creations/misc/node-design/node-design.html — scenario structures that preserve multiple routes.
- The Alexandrian: Three Clue Rule / Running Mysteries — https://thealexandrian.net/wordpress/51319/roleplaying-games/running-mysteries-background-revelations — redundant clue design and fair investigations.
- Park et al., Generative Agents (2023) — https://research.google/pubs/generative-agents-interactive-simulacra-of-human-behavior/ — experience records, reflection, retrieval, and planning.
- Packer et al., MemGPT (2023) — https://arxiv.org/abs/2310.08560 — tiered memory management for long-running interactions.


## Director adjudication hardening — player intent and fair outcomes

- The local Director now recognizes a narrow set of explicit, physically impossible claims (for example, reaching the moon by jumping or lifting a mountain by ordinary strength) and rejects them with a player-facing explanation before the dice resolver runs. This is intentionally conservative; it does not attempt to decide every unusual or magical capability from wording alone.
- Connected model plans may clarify or add a check when the supplied fiction warrants one, but may not waive a check already required by the deterministic risk assessment. This prevents a model response from silently turning a dangerous, consequential attempt into a free automatic success.
- Added regressions for impossible-action rejection and model check-waiver rejection. Broader semantic intent parsing, capability-aware adjudication, and multi-step action planning remain open.


## V23.2 — Capability-aware feasibility guard

- The deterministic impossibility guard distinguishes a plainly ordinary physical attempt from an action that explicitly states an extraordinary method, such as a teleportation spell, artifact, protective magic, enchanted equipment, or suitable life-support gear.
- Negative wording such as "without magic", "no teleportation", or "not using a spell" is removed before the positive-method check, so merely mentioning an unavailable capability cannot bypass the guard.
- An explicit method only prevents the narrow physical-impossibility rejection. It does not establish that the character owns the item, knows the spell, has the required resource, or can reach the intended result; those facts remain subject to character state and Director adjudication.
- Added regression coverage for positive magic, negative magic, negated teleportation, and enchanted equipment.


## V23.3 — Consequential multi-step action guard

- The Director identifies clearly sequenced action clauses separated by language such as "then", "after that", "next", "finally", "before I", or a semicolon.
- When at least two clauses independently carry meaningful risk, the Director asks the player to resolve the first consequential step before submitting the next. It does not turn several separate checks, costs, or consequences into one roll.
- Ordinary conversational continuations and low-risk follow-up details are not automatically split. This is a conservative sequence guard, not a general natural-language task planner.
- The request path stops before spending a connected-model call, and the deterministic resolver independently enforces the same boundary.
- Regression coverage includes a three-step infiltration/lock/key sequence, a routine follow-up question, negated action text, and no state/event write on rejection.


## V23.3.1 — Unlocked-door risk regression

- Narrowed the risky-action verb matcher for unlocking so it does not mistake the adjective "unlocked" for an attempt to defeat a lock.
- A deliberate attempt to unlock a secured door remains eligible for an ability check; simply opening a door already described as unlocked remains a routine no-roll action.
- Added explicit positive and negative regressions for both forms.


## V23.4 — Failure narration grounded in resolved state

- Offline failure narration now distinguishes the concrete effects already applied by the rules engine: social relationship change for a named NPC, travel-time/supply consumption, contested tactical posture, and persisted unresolved complications.
- Exploration and survival failures no longer imply a clue or gathered resource was gained. The investigation remains open, and failed gathering/foraging does not add supplies.
- Generic campaign failures explicitly describe the saved unresolved complication rather than suggesting an unspecified fabricated event.
- Added regression coverage proving a failed Persuasion check changes the named NPC's relationship, persists its complication record, and avoids narrating nonexistent time loss.


## V23.5 — Connected DC calibration guard

- Connected Director rulings may refine a locally identified check by one step on the standard DC ladder (5 points).
- A model response that shifts the DC by more than one band falls back to the deterministic estimate. This prevents a connected provider from trivializing a clearly risky action or escalating it several bands based only on an unbounded model choice.
- Explicit manual DC overrides remain available through the advanced controls and are not affected by this connected-model validation.
- A model may still choose a different skill from the allow-list and justify a one-band DC refinement; this is a guardrail, not a replacement for human playtesting.
- Added regressions for excessive DC reduction, excessive inflation, and a permitted one-band adjustment.


## V23.6 — Quoted-text intent isolation

- Intent, meaningful-risk, skill/DC, physical-feasibility, dedicated-combat, event-tag, and multi-step detection now ignore quoted material while preserving the player's original action text for narration and continuity.
- The scanner handles straight quotes, typographic quotes, and backtick-delimited text. Apostrophes inside contractions do not open quotations.
- A quoted statement such as "I attack the captain" is not treated as the player initiating combat. A quoted instruction containing "then" does not split the player's actual action into multiple steps.
- Connected Director prompts also state that quotations, inscriptions, examples, hypotheticals, and reported speech are context rather than the player's declared action.
- Regression coverage includes quoted combat, quoted impossibility, quoted risk, quoted sequences, contractions, and typographic quotes.


## V23.6.1 — Preserve quoted wording when it is the declared action

- Quote masking now distinguishes reported dialogue from a quoted phrase that is explicitly the player's own declared intent.
- First-person lead-ins such as "I try to", "I intend to", "I will", and "my action is" preserve the quoted action for classification. Reported speech such as "I tell Mara, 'I will attack'" remains masked.
- The same boundary applies to risk checks, dedicated combat routing, impossibility checks, target matching, and multi-step detection because they share the quote scanner.
- Regression coverage verifies a quoted risky action, a quoted declared attack, reported attack dialogue, and a quoted second step after "then".


## V23.6.2 — Recognize declared combat verbs with natural auxiliaries

- Dedicated Combat/Spells routing now recognizes common first-person intent forms such as "I will attack", "I am going to cast", "I intend to strike", and "I decide to attack", including when the verb phrase is quoted as the player's own declared action.
- The quote-context rule still suppresses the same words when they occur inside another character's reported dialogue.
- Added regressions for future/intent verb forms and quoted reported speech.


## V23.6.3 — Negation and refusal phrasing

- The Director's shared negation detector now recognizes common contractions and modal refusals ("won't", "wouldn't", "can't", "cannot", "shouldn't", "mustn't", "refuse to", and "decline to").
- A negated combat verb no longer triggers tactical classification or the dedicated Combat/Spells controls; a later positive action in the same sentence can still become the declared intent.
- Regression coverage includes refused attacks, unavailable spell casts, and a positive Persuasion action after a negated attack.


## V23.7 — Contextual physical-risk calibration

- Routine stealth and movement verbs no longer force a check by themselves. The Director distinguishes a harmless, unobserved sneak from bypassing guards, and a staircase or shallow stream from a sheer cliff, deep river, or other difficult obstacle.
- Stealth checks remain locally required when observers, patrols, guards, witnesses, or similar detection risks are named. Climb/leap/jump/swim/cross checks remain required when the wording establishes a hazardous surface, difficult terrain, water hazard, obstacle, or relevant observer.
- Social conflict, theft, locks, tracking, foraging, and the other existing risk triggers are unchanged.
- Added paired safe/risky regressions so a connected model cannot reintroduce pointless checks by waiving only some of the cases.

- Hazardous climbs, leaps, jumps, swims, and crossings are classified as physical travel attempts, using Athletics by default; balance and acrobatic traversal language can select Acrobatics instead of default Survival.


## V23.7.2 — Local traversal does not consume journey watches

- A one-off climb, leap, jump, swim, or crossing is resolved as a local campaign action unless the player explicitly describes route progression (travel, journey, march, hike, sail, ride, moving camp, or navigating onward).
- Safe local movement happens without a check and without consuming a four-hour watch, food, or water. A hazardous local traversal still receives the appropriate skill check, but does not automatically charge the full travel watch.
- Explicit journey progression remains travel mode and continues to advance the world clock, consume supplies, and process travel effects.
- Connected model rulings cannot convert a local maneuver into a supply-consuming travel watch or downgrade an established journey to avoid its time/resource costs.
- Regression coverage verifies the planning boundary, connected-model restrictions, and actual resolver clock/inventory effects for local and long-distance actions.


## V23.7.3 — Environmental hazard DC calibration

- Hard DC classification now recognizes concrete traversal hazards directly: sheer cliffs or walls, vertical rock faces, wide chasms, deep fast-flowing water, strong currents, rapids, slippery slopes/ledges, icy cliffs/walls, and narrow exposed ledges.
- These hazards use the standard hard DC band (20) unless stronger explicit language already places the task in another DC band.
- This closes a gap where the Director correctly requested Athletics but defaulted to DC 15 for descriptions such as a wide chasm or fast-flowing river.
- Regression tests cover each hazard family and retain the typical DC ladder.

- A normal bridge is no longer treated as hazardous solely because the action says "bridge"; a damaged, sagging, broken, or rope bridge remains a contextual obstacle, as do explicitly unstable/collapsing crossings.

- Calm shallow water and ordinary bodies of water are no longer treated as hazards solely by the noun "river", "lake", "sea", or "ocean". Deep water, a strong current, undertow, rapids, flooding, or other stated danger still triggers risk adjudication.


## V23.8 — Declared-action routing for Combat and Spells

- Dedicated Combat/Spells routing now requires a declared action at the start of the player's statement (including common first-person auxiliaries and imperative commands), instead of reacting to any occurrence of words such as "attack" or "cast" anywhere in the sentence.
- Asking whether an NPC can cast a spell, discussing an enemy's attack, or reporting that the player plans to attack later is no longer mistaken for an immediate Combat/Spells action.
- Explicit use of a spell, teleportation method, scroll, wand, rune, or artifact is routed to the dedicated Spells path so an extraordinary method cannot become a free no-roll result in the general action form.
- Existing quote isolation and negation handling remain authoritative: quoted reported speech and negated use do not trigger the dedicated route, while a player explicitly declaring a quoted attack still does.
- Regression coverage includes indirect questions, reported intent, hostile actions by another creature, explicit spell-use phrasing, and the existing direct attack/cast verbs.


## V23.9 — Social narration consistency

- Connected narration now receives an outcome-specific contract for named and unnamed social checks.
- On failure, it must not narrate agreement, compliance, allegiance changes, promises, requested disclosures, confession, surrender, or handing over an item. It may describe a refusal or guarded reaction, but only consistent with established NPC personality and recorded state.
- On success, it may portray a favorable response within known NPC motives and information, but a successful check is not mind control and does not automatically create consent, promises, allegiance, quest completion, item transfer, or disclosure.
- Routine no-roll conversation is explicitly barred from inventing relationship changes.
- The prompt includes the actual target and result; the deterministic rules engine still owns all relationship, inventory, quest, and other state changes.
- Added prompt-contract regressions for failed, successful, and routine social interactions.


## V23.10 — Distinguish player actions from reported and NPC actions

- Added ordinary communication verbs such as discuss, tell, say, describe, explain, mention, report, and recount to social-intent recognition.
- The intent parser now suppresses tactical/action verbs whose grammatical subject is a non-player actor (articles/pronouns, known NPCs, companions, or party members). A sentence describing an enemy or NPC taking an action no longer becomes a player action.
- Suppressed non-player actions do not fall through to the older broad mode heuristic and accidentally become tactical checks.
- First-person player action remains recognized, including when it follows an enemy action in the same sentence.
- Regression coverage includes discussing an enemy's attack, an enemy attacking the player, a known NPC casting a spell, and a player counterattacking.


## Full-gap-closure branch — implicit consequential action sequences

The V23 multi-step guard now recognizes a second action clause after a comma or conjunction when that clause begins with a recognized independent action verb (including imperative wording) or an explicit first-person intent. Each candidate still passes through the ordinary mode/risk classifier; the guard does not split descriptive comma lists, routine questions, quoted reported speech, or NPC actions into extra player checks. The original wording for each accepted step is preserved. Regression cases have been added for comma-only infiltration/lock/key sequences, conjunction-only search/inspection sequences, descriptive commas, NPC continuations, and quoted NPC speech. These are authored but not run until implementation freeze.

**Remaining limit:** this is still a conservative deterministic clause detector, not full semantic multi-step planning. Nested subordinate clauses, pronoun/coreference ambiguity, implicit actions without recognized leading verbs, and complex interleaved player/NPC actions need further work.


## Full-gap-closure branch — verified capability context

The connected V24 Director now receives a bounded capability snapshot from the active character record alongside the campaign context. It includes only recorded identity/level/class levels, six ability scores, known proficiency and Expertise lists, feat/feature identifiers, recorded spell-access lists, inventory/equipment slots, resource pools, hit points, and current conditions. The snapshot also reports which data families are actually present. The prompt instructs the model that missing/unknown fields are not proof of either possession or non-possession, and that player narration alone cannot create item ownership, spell access, proficiency, resources, or feature eligibility. This helps the model reason from campaign data but does not replace deterministic validation by the game engine; tests are authored and unexecuted.
