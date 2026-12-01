# Solo Realms

Solo Realms is an offline-first, browser-based D&D campaign game with an optional connected AI Dungeon Master and multiplayer mode.

The repository retains the V18 standalone/PWA build structure for compatibility, but the current game is the cumulative V19–V35 system. The V18 filenames are build-entry names, not a statement that the game is still at V18.

## Start playing

**Local single-player:** open [`Solo_Realms_V18_Main.html`](Solo_Realms_V18_Main.html) in a modern browser.

**Installable app:** serve the contents of [`pwa/`](pwa/) from an HTTPS site and open it in the browser. The [`docs/`](docs/) directory is the generated GitHub Pages copy of the PWA.

After starting a campaign, use **What do you do?** in Adventure to describe actions naturally. The Director handles routine adjudication and proposes checks when meaningful uncertainty exists. The game remains playable offline; internet access is needed for multiplayer and optional connected services.

To install the free rules reference library, open **More → Rules & Settings → Rules Guide** and select **Install free library**. Use **Save Center** for manual save slots, recovery, and portable JSON backups.

## Current systems

- **V19–V21:** Director profiles, reactive world/NPC memory, the seven-system gameplay loop, player-stage guidance, campaign safeguards, and the Legacy Chronicle.
- **V22:** bounded save validation and persistent reward-deduplication records.
- **V23–V24:** Director-first natural-language gameplay and The Chronicler's provider-neutral AI DM gateway.
- **V25:** persisted campaign rules profiles, the 2024 SRD 5.2.1 baseline, selectable Solo Realms house rules, and deterministic typed d20 resolution.
- **V26–V28:** shared attack and saving-throw resolution, voluntary save failure, and tracked Legendary Resistance.
- **V29:** canonical condition instances, duration/expiry handling, condition-driven combat effects, and Exhaustion rules.
- **V30:** attack/save source audit and repair of seven P1 and two P2 findings, including typed direct-total critical results and complete save-options forwarding.
- **V31:** Help/Vex, Advantage/Disadvantage aggregation, threatened ranged attacks, cover, weapon range/reach and supported weapon-mastery integration.
- **V33:** revisioned action transactions, idempotent replay, stale Director proposal rejection, atomic rollback/commit, post-commit narration, and a covered active-source inventory.
- **V34–V35:** typed precondition migration, domain-event/mutation observation, and multiplayer session authorization foundations. Full pure-domain extraction, resource-ledger unification, and production multiplayer reliability remain open.

The six-pillar D&D implementation backlog maps the current V35 codebase to unfinished systems, cross-system workstreams, dependency gates, and acceptance criteria: see [DND_IMPLEMENTATION_BACKLOG.md](DND_IMPLEMENTATION_BACKLOG.md). The [V32 repository audit](V32_REPOSITORY_AUDIT.md) reconciles the latest fixes and remaining work. The rules-coverage dashboard remains the detailed ledger for core mechanics: see [`DND_RULES_COVERAGE.md`](DND_RULES_COVERAGE.md) and [`V29_CONDITION_ENGINE.md`](V29_CONDITION_ENGINE.md).

## Master audit and remediation checklist

**[AUDIT_FINDINGS_REGISTER.md](AUDIT_FINDINGS_REGISTER.md) is the single authoritative findings register for the website.** Every confirmed defect, implementation gap, and outstanding verification item must have one permanent ID there. The roadmap, D&D coverage dashboard, and V36 source-audit notes are supporting evidence; do not create competing finding lists or close an item outside the register.

## Repository map

| Path | Purpose |
|---|---|
| `Solo_Realms_V18_Main.html` | Standalone browser game |
| `pwa/` | Canonical installable PWA, manifest, service worker, and icons |
| `docs/` | Generated mirror of `pwa/` for GitHub Pages; do not edit separately |
| `build-inputs/` | Retained V17 HTML shell used by the reproducible build |
| `source/` | Modular game systems and assembled runtime |
| `tools/build_v18.py` | Rebuilds standalone, assembled runtime, and PWA outputs |
| `tests/` | Automated regression suites and the full test runner |
| `worker/` | Optional server-side AI DM gateway |
| `.github/workflows/` | Regression, hardening, and Pages publication workflows |

See [`PROJECT_LAYOUT.md`](PROJECT_LAYOUT.md) for the full source/build boundary.

## Build and test

Requirements: Python 3 and Node.js. From the repository root:

```bash
bash tests/run_v18.sh
```

The runner rebuilds the tracked release outputs, synchronizes `docs/` from `pwa/`, checks JavaScript syntax and the generated-runtime d20 inventory, and runs the V18 compatibility suites plus the V20–V35 gameplay, Director, rules, transaction, save-integrity, layout, and release-integrity tests.

GitHub Actions runs the complete suite on Node.js 20 and Node.js 22. The Pages publication workflow rebuilds and deploys from `main` only after the full main-branch regression succeeds. Generated release files are committed by automation; do not edit the standalone HTML, assembled runtime, or `docs/` mirror by hand. Change the canonical source and run the build instead.

## Design and implementation references

- [Complete end-state design](SOLO_REALMS_COMPLETE_END_DESIGN.md)
- [Target technical architecture](SOLO_REALMS_TARGET_TECHNICAL_ARCHITECTURE.md)
- [Implementation roadmap](SOLO_REALMS_IMPLEMENTATION_ROADMAP.md)
- [D&D reference-to-implementation backlog](DND_IMPLEMENTATION_BACKLOG.md) — current V33 branch baseline, six-pillar mapping, implementation workstreams, and acceptance gates.
- [V32 repository audit](V32_REPOSITORY_AUDIT.md) — completed V30/V31 findings, verified CI evidence, remaining priorities, and audit boundaries.
- [V33 action transaction architecture](V33_ACTION_TRANSACTION_ARCHITECTURE.md) — request/command validation, revision/idempotency semantics, atomic commit/rollback and remaining migration limits.
- [V33 active source inventory](V33_ACTIVE_SOURCE_INVENTORY.md) — verified Director, combat, damage, rest, monster and progression entry points covered by the transaction bridge.
- [V34 typed command migration](V34_TYPED_COMMAND_MIGRATION.md) — typed command preconditions, upgraded active gameplay paths, and explicit remaining migration boundaries.
- [V34 active command inventory](V34_ACTIVE_COMMAND_INVENTORY.md) — the V34-covered live bindings and typed command families.
- [V22 save architecture](ARCHITECTURE_V22.md)
- [The Chronicler AI DM design](CUSTOM_AI_DUNGEON_MASTER.md)
- [V23 Director-first design](V23_DM_DESIGN.md)
- [V25 rules contract](V25_RULES_CONTRACT.md) and [d20 audit](V25_D20_RULES_AUDIT.md)
- [V26 attack pipeline](V26_ATTACK_PIPELINE.md)
- [V27 saving-throw pipeline](V27_SAVING_THROW_PIPELINE.md)
- [V28 special saving throws](V28_SPECIAL_SAVING_THROWS.md)
- [V29 condition engine](V29_CONDITION_ENGINE.md)
- [V35 domain architecture](V35_DOMAIN_ARCHITECTURE.md)
- [V35 active mutation inventory](V35_ACTIVE_MUTATION_INVENTORY.md)
- [V35 content provenance](V35_CONTENT_PROVENANCE.md)
- [D&D rules coverage dashboard](DND_RULES_COVERAGE.md)

Historical release notes and operational guides remain available in the root as `V18_*`, `V19_*`, `V20_*`, and `V21_*` documents.

## Optional connected services

The local Director is available without an external model. To use The Chronicler, deploy the Worker in `worker/` and configure the provider API key as a server-side secret. Never put provider credentials in GitHub Pages files, browser storage, or campaign saves. Model-provider usage may incur charges.

Multiplayer requires an internet connection and the PeerJS signaling service. Automated tests do not replace Android/mobile interaction tests, real two-device multiplayer testing, or human campaign playtests; those remain explicit release-quality checks.

## Licensing and attribution

The included SRD 5.2.1 reference material is attributed under CC BY 4.0. See [`V18_ATTRIBUTION.md`](V18_ATTRIBUTION.md). That attribution document identifies third-party material and does not assign a license to the original Solo Realms code.


## V35 architecture milestone

V35 adds the revisioned resource/inventory domain-event ledger, pure mutation planners, fail-closed transaction compaction, a canonical active-mutation audit, rules/DC provenance, SHA-256 content provenance, a data-only content import boundary, and host-issued co-op resume credentials. See the three V35 documents above. This is a compatibility migration: remaining pure-effect extraction, exhaustive semantic rules audits, faithful 2014 profile work, live multiplayer/device verification and human playtesting remain open.
