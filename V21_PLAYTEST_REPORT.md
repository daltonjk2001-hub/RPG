# Solo Realms V21 — Player-stage and stress QA

## Scope

This report separates simulated automated play from real human/device testing. The saved player-experience preference is separate from character level; character level supplies only an automatic estimate until the player chooses a profile. Neither value changes character statistics or rules resolution.

## Player-stage journeys

Player guidance is experience-based, not character-level gated. Character level remains a useful indicator of mechanical complexity, but a new player may start with a high-level character and should still be able to open the first-session guide.

The V21 journey suite exercises:

- **New player (levels 1–2):** optional first-session guidance, free-form actions, no forced tutorial gates, and clear actions/results.
- **Learning (levels 3–4):** exploration, social interaction, travel, and camp/rest patterns.
- **Developing (levels 5–9):** skill selection, proficiency, Expertise, class edge, DC tiers, and roll-state overrides.
- **Experienced (levels 10–14):** mixed social/exploration/tactical actions, NPC relationships, faction reputation, objective targeting, and consequences.
- **Veteran (levels 15–19):** high-level modifiers, challenge presets, repeated actions, objective limits, and multi-watch travel.
- **Expert/legacy (level 20+):** level cap remains 20; separate Legacy XP/ranks, duplicate reward protection, archive history, and save compatibility.

## Stress coverage

The V21 endurance suite simulates 1,200 mixed exploration, social, campaign, and tactical actions; 200 travel watches under supply scarcity; eight recovery rests; exact agreement between V21 elapsed watches and the V18 campaign day/watch clock; bounded logs/records/leads/consequences; and a Save Center snapshot/validation round trip after the simulated long session.

The player-stage suite also probes repeated same-day objective actions, unrelated objective selections, idempotent archives/rewards, stale/older onboarding data, action-intent ambiguities, long-rest timing, and natural-1/20 check resolution.

## Findings addressed while preparing the test suite

- Fixed an infinite recursive panel wrapper that caused a startup stack overflow in the abandoned V21 prototype.
- Preserved the underlying V20 panel through a stable base-function reference before wrapping it.
- Removed duplicate V20 skill/difficulty/roll selectors when the V21 selectors are active.
- Made the V21 form selections authoritative over legacy form submission values.
- Classified an action by the earliest expressed intent; incidental mention of a guard or camp does not override the action's verb.
- Restricted no-roll rests to survival-mode rest actions; dialogue about a campsite still rolls normally.
- Aligned an eight-hour rest with two four-hour watches.
- Aligned travel/rest watch increments with the shared world calendar: six four-hour watches advance one day, and an eight-hour rest advances two watches rather than a whole day.
- Resolved ability checks from the final total versus DC, rather than making natural 1/20 an automatic failure/success.
- Required meaningful wording overlap before a selected objective can progress; exact same-day duplicate actions cannot farm steps.
- Bounded active objectives and preserved unfinished work instead of silently evicting it.
- Migrated earlier onboarding completion state rather than showing the first-session guide again.
- Made legacy reward IDs and campaign archives idempotent.

## Verification status

The new suites are wired into `bash tests/run_v18.sh`. The release-integrity suite verifies that the V21 runtime and controls ship identically in standalone, PWA, and Pages builds. On the final tested PR revision, the full regression passed **698/698 numbered assertions** and the independent V18 hardening workflow also passed **698/698**. Across the two independent CI runtimes (Node 22 and Node 20), that is **1,396 successful assertion executions**, with the release-integrity suite passing in both. The V21-specific results were **58/58 player-stage assertions** and **15/15 long-session stress assertions** per run; the V22 data-integrity suite passed **34/34** in each workflow.

## Playability review follow-up

The latest end-to-end playability pass adds three player-facing safeguards:

- New-player onboarding remains available regardless of the character's level, advances using the player's detected intent even when routine dialogue resolves without a roll, and can still be dismissed.
- Player experience is stored separately from character level. The Adventure screen offers an editable preference from new player through expert/10+ years, and the chosen profile is included in Director context and Save Center persistence. Connected Director instructions adapt explanation clarity only; they explicitly forbid changing check requirements, DCs, probabilities, character capabilities, or outcomes because of player experience.
- A story objective can advance through a meaningful routine action that does not require a check. Common action paraphrases are normalized for same-day duplicate protection; merely mentioning objective-related words, unrelated actions, and rests do not advance it.
- Failed actions remain visible in the Adventure screen as unresolved complications, with a control to mark them addressed. The active story goal or an explicit open-ended direction is surfaced as the session focus; completing the main goal presents a clear next step without forcing a new quest.
- Context words such as “hidden” or “secret” no longer force a roll by themselves during ordinary dialogue; risk is determined by the attempted action and its actual stakes. Exploration and other risky attempts retain their check requirements.

## End-to-end campaign journey acceptance

The dedicated `tests/solo_realms_player_journey_test.cjs` is now part of `tests/run_v18.sh`. It executes one connected five-beat main objective across a first-level new player's three simulated sessions: ask an NPC, travel to the named location, inspect a clue, fail at a locked gate, save, return, address the complication, obtain a key, and complete the objective. It then creates a player-chosen follow-up objective, advances it over another save/resume boundary, and checks continuity memory. Additional profiles verify that a new player with a level-15 character still receives new-player guidance and a veteran with a level-1 character keeps veteran guidance without any change to the same character's mechanical check result.

The connected Director prompt now reads the saved experience profile and adjusts the plain-language detail of its ruling explanation only. The deterministic rules engine remains authoritative for check requirements, skills, DCs, dice, and state changes.

**Latest verified head:** `6cdce8e3663f10a2e933a0a58098a4e81158cbb0`

- Full regression #879: passed; player journey **30/30**; V23 **155/155**; V29 **446/446**; release integrity passed.
- V18 hardening #1063: passed against the same commit; player journey **30/30**; V23 **155/155**; V29 **446/446**; release integrity passed.

This is a multi-session simulation, not a human playtest. Android/browser touch behavior, real host/guest network play, and human enjoyment/balance acceptance remain outstanding.

Automated regressions exercise these paths. They do not replace a human multi-session playthrough, which remains outstanding.

## V22 data-integrity hardening

The follow-on repository audit adds a compatibility-aware save guard and a persistent legacy reward ledger. Validation works on a deep copy, checks finite/ranged character data, bounds nested lists and total structure depth, rejects reserved object keys and circular data, and retains the V3/V17 optional-field normalization path. Legacy reward IDs are stored separately from the 100-entry display history and survive JSON round trips, so pruning old display entries cannot make a reward claimable again.

The focused suite covers V3/V17 compatibility, invalid stats/classes/levels, oversized inventory/NPC lists, malformed nested lists, deep/circular/reserved-key structures, non-finite values, oversized imports, source immutability, active-campaign preservation, legacy-history migration, and permanent deduplication after 125 awards.

## Non-blocking CI notices

The successful GitHub Actions runs still emit the Node `punycode` deprecation notice and a warning that some GitHub actions currently target Node 20. These did not fail either workflow and are separate maintenance items.

## Limits

These tests execute the application in a simulated browser/VM and verify deterministic state transitions. They do not establish game balance, writing quality, enjoyment, or real-world usability. Actual Android installation/touch testing, real two-device multiplayer, and human playtests with players of different tabletop backgrounds still require real devices/people. The automatic character-level estimate and the saved player-experience preference are both guidance inputs, not substitutes for human feedback.
