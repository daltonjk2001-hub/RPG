# Pull Request — Project Execution Standard

> This repository follows [PROJECT_EXECUTION_STANDARD.md](../PROJECT_EXECUTION_STANDARD.md). Do not check a box until the evidence exists. If a requirement is not applicable, state why. A blank mandatory field blocks review/merge.

## 1. Authorization and scope

- **Task / finding ID:**
- **Approved plan item / user authorization:**
- **Baseline branch and commit SHA:**
- **Final proposed commit SHA:**
- **Objective / observable outcome:**
- **In scope:**
- **Out of scope:**
- **Stop condition:**

## 2. Investigation and design

- **Files / owners / routes inspected:**
- **Root cause or reason for documentation-only change:**
- **Dependencies and downstream consumers:**
- **Compatibility / save / migration impact:**
- **Security / privacy / multiplayer impact:**
- **Design decision / ADR (if applicable):**
- **Risks and severity:**

## 3. Implementation summary

Describe exactly what changed and why.

### Files changed
| File | Change | Why it belongs in this PR |
|---|---|---|
| | | |

### Deliberately unchanged
List adjacent issues discovered but not authorized, or write "None".

## 4. Acceptance criteria and evidence

| Acceptance criterion | Evidence (test, source trace, screenshot, manual step) | Result |
|---|---|---|
| | | |

## 5. Tests and validation

| Validation | Exact command / workflow / run | Commit SHA tested | Result |
|---|---|---|---|
| Static / syntax / build | | | |
| Focused tests | | | |
| Production-route / integration tests | | | |
| Full regression (bash tests/run_v18.sh) | | | |
| Security / migration / provenance checks | | | |
| Generated standalone/PWA/Pages integrity | | | |
| Browser/device/offline/PWA | | | |
| Two-device multiplayer/reconnect | | | |
| Human/player acceptance | | | |

**Important:** PASS requires a completed successful result on the exact final relevant commit. IN_PROGRESS, QUEUED, CANCELLED, SKIPPED, empty status, unavailable workflow, and a result for an earlier SHA are not passes. Separate automated verification from live validation.

## 6. Risk, compatibility, and documentation

- [ ] No unapproved feature or scope expansion.
- [ ] No test, assertion, scanner, or validation gate was weakened to obtain green status.
- [ ] Current production route/final binding was inspected where behavior changed.
- [ ] Helper-only tests are not represented as production-route coverage.
- [ ] Solo / host / guest behavior reviewed where relevant.
- [ ] Save/load, import/export, migration, and replay reviewed where relevant.
- [ ] Resource/action costs and transaction/revision effects reviewed where relevant.
- [ ] Rules profile, official source, house-rule, and DC provenance recorded where relevant.
- [ ] Documentation, backlog, coverage, and finding status reflect the final implementation.
- [ ] Remaining limitations and deferred findings are listed.

## 7. Final-state gate

- **Exact final branch head SHA:**
- **Required CI workflows and job conclusions:**
- **Did any relevant change occur after the passing runs?** Yes / No
- **If yes, which validation was rerun on the new SHA?**
- **Unverified / cancelled / skipped checks:**
- **Manual evidence location:**
- **Residual risk:**
- **Disposition:** VERIFIED COMPLETE / PARTIAL / IMPLEMENTED-UNVERIFIED / BLOCKED / ACCEPTED DEFERRAL

## 8. Author's mandatory attestations

- [ ] I traced the affected route(s) to their final result application, or explicitly documented why that was not in scope.
- [ ] I have not represented a prior commit's validation as evidence for a later commit.
- [ ] The PR description and documentation distinguish implemented, tested, verified, and human-validated behavior.
- [ ] Any exception/waiver is documented and approved under the project standard.
- [ ] The next roadmap/backlog item has not been started without authorization.
