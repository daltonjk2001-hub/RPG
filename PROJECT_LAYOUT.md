# Project layout

## Canonical source

- `build-inputs/Solo_Realms_V17_Main.html` is the retained base HTML shell used by the reproducible build.
- `source/` contains the modular V18–V29 systems and the generated assembled runtime `source/solo_realms_v18.js`.
- `tools/build_v18.py` assembles the runtime and produces the browser-facing release files.
- Change modular source and build inputs; do not hand-edit generated release outputs.

## Generated player builds

- `Solo_Realms_V18_Main.html` is the standalone, self-contained browser build.
- `pwa/` is the canonical installable PWA, including its entry point, manifest, service worker, and icons.
- `docs/` is generated as a copy of `pwa/` for GitHub Pages. It is not an independent source tree and must not be edited separately.

## Tests and services

- `tests/` contains the Node.js regression harnesses and `tests/run_v18.sh`, the full local test runner.
- `.github/workflows/v18-hardening.yml` runs build and hardening checks on pushes and pull requests.
- `.github/workflows/player-stage-regression.yml` runs the full regression suite on Node.js 22.
- `.github/workflows/publish-pages-after-ci.yml` publishes the current `main` revision after its full regression succeeds.
- `worker/` contains The Chronicler's optional server-side AI DM gateway; provider credentials belong in deployment secrets, never in the client build.

## Documentation

The root design and implementation documents describe the complete game target, architecture, roadmap, Director, rules contract, attack/save pipelines, condition engine, and current coverage. Historical V18–V21 release documents are retained as version history.
