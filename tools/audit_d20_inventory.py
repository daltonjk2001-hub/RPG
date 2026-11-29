#!/usr/bin/env python3
"""Semantic inventory guard for d20 rolls that participate in AC/DC adjudication.

The scanner deliberately starts from d20-producing calls and inspects their surrounding
expression, rather than searching for a handful of exact comparison strings. Existing
initiative, ability-check, death-save, legacy/superseded, and explicitly reviewed gameplay
owners are allowlisted by function name with a short reason. A new owner must be reviewed
and added deliberately.
"""
from __future__ import annotations

import argparse
import re
import sys
from collections import Counter
from dataclasses import dataclass

ROLL = re.compile(
    r"\b(?:die\s*\(\s*20\s*\)|sr14D20\s*\([^)]*\)|"
    r"sr7RollD20\s*\([^)]*\)|sr11RollAttack\s*\([^)]*\))"
)
CONTEXT = re.compile(
    r"\b(?:ac|dc|saveDC|armorClass|targetNumber|targetAC|"
    r"saving\s*throw|savingThrow|attack\s*roll)\b",
    re.IGNORECASE,
)
COMPARISON = re.compile(r"(?:>=|<=|===|!==|(?<![=!<>])>(?![=])|(?<![=!<>])<(?![=]))")

# Reviewed call owners. Each entry is a documented classification, not a wildcard.
ALLOWLIST = {
    "skillCheck": "ability check",
    "sr7SkillCheck": "ability check",
    "srAIApplyDecision": "Director ability check",
    "srAIApplyPresetV43": "Director ability check / reroll",
    "sr14AbilityCheck": "ability check",
    "sr29CanonicalAbilityCheck": "ability check",
    "sr131EscapeGrapple": "Athletics / Acrobatics check",
    "sr12HeroAction": "player ability check / attack routing",
    "startCombat": "initiative",
    "sr14D20": "shared d20 roller; callers own adjudication",
    "downed": "legacy death-save procedure",
    "sr3DeathSave": "superseded legacy death-save procedure",
    "sr12DeathSave": "death-save procedure",
    "sr29SoloDeathSave": "death-save procedure",
    "sr12DeathSave": "death-save procedure",
    "sr5Save": "superseded legacy save helper",
    "sr133HeroSave": "typed hero saving throw",
    "sr14SavingThrow": "typed player saving throw",
    "sr25ResolveSavingThrow": "canonical typed saving-throw resolver",
    "sr25ResolveCreatureSavingThrow": "canonical typed creature-saving-throw resolver",
    "sr29ResolveRepeatSave": "condition repeat saving throw",
    "sr18ResolveMonsterAction": "structured monster action attack/save",
    "sr14EnemySpecialTurn": "structured monster action attack/save",
    "sr30ResolveAbjureFoes": "Paladin Abjure Foes typed saving throw",
    "sr30ResolveConcentrationCheck": "hero concentration saving throw",
    "sr30ApplyIndomitable": "Indomitable saving-throw reroll",
    "sr14RunFeature": "class-feature saving throw / attack",
    "sr12EnemyTurn": "multiplayer monster attack/save",
    "sr18MonsterTurnSolo": "solo structured monster attack/save",
    "sr10EnemyAttack": "legacy-compatible solo monster attack",
    "sr11HeroAttack": "solo player weapon attack",
    "playerAttack": "superseded player attack path",
    "attackRoll": "superseded generic attack helper",
    "enemyTurn": "superseded legacy enemy / companion turn",
    "sr5TacticalAction": "superseded legacy enemy / companion turn",
    "sr7PlayerAttack": "superseded legacy player attack",
    "sr7EnemyTurn": "superseded legacy enemy / companion turn",
    "sr9Attack": "superseded legacy player attack",
    "sr9EnemyPhase": "superseded legacy enemy / companion turn",
    "sr10CompanionTurn": "companion attack",
    "sr12MoveHero": "multiplayer opportunity attack",
    "sr12ClassPower": "class-feature attack",
    "sr131Maneuver": "typed creature save for grapple / shove",
    "sr131EnemyStep": "monster grapple / shove action",
    "sr14CastSpell": "superseded spell attack/save path",
    "sr14CastSpellComplete": "active structured spell attack/save path",
    "sr14PledgeButtonHtml": "campaign feature wrapper; inventory context checked separately",
    "sr134WizardRecovery": "class-feature attacks",
    "sr135SpellAreaTargets": "legacy spell save/area resolver",
    "sr11RunTests": "test-only d20 fixtures",
    "sr3EnemyStrike": "superseded enemy / companion attack",
    "sr4HeroAction": "superseded multiplayer action wrapper",
    "sr4EnemyPhase": "superseded multiplayer enemy / companion phase",
    "sr6PlayerAttack": "superseded player weapon mastery path",
    "sr7ApplyMastery": "superseded mastery helper",
    "sr3DealToEnemy": "superseded legacy combat helper",
    "sr5FeatBonus": "superseded legacy damage/concentration wrapper",
    "sr5MaxSpellLevel": "superseded legacy save / attack helpers",
    "srGMPage": "oracle table, not an AC/DC attack/save",
    "sr25ResolveD20": "canonical typed d20 service",
    "sr25ResolveAttack": "canonical typed attack service",
    "sr25ResolveAttackRecord": "canonical typed attack-record adapter",
    "sr25ResolveAttackTotal": "canonical typed direct-total attack adapter",
    "sr29SoloStartPlayerGrapple": "Unarmed Strike attack / Grapple save flow",
    "sr29SoloShove": "Unarmed Strike Shove saving throw",
    "sr29MpStartGrapple": "multiplayer Unarmed Strike Grapple flow",
    "sr29MpResolveGrappleSave": "multiplayer Grapple saving throw",
    "sr29MpMonsterAction": "monster grapple action attack/save",
    "sr29MpMonsterAttack": "monster grapple action attack/save",
    "sr29MpEscapeGrapple": "multiplayer Athletics / Acrobatics check",
    "sr30DamageAfterReduction": "damage calculation, not a new attack/save adjudicator",
    "sr30InventorySelfTestAllowed": "inventory self-test fixture for an allowlisted source",
}

@dataclass(frozen=True)
class Candidate:
    line: int
    owner: str
    excerpt: str


def _owner(text: str, pos: int) -> str:
    prefix = text[max(0, pos - 6000):pos]
    patterns = (
        re.compile(r"\bfunction\s+([A-Za-z_$][\w$]*)\s*\("),
        re.compile(r"\b([A-Za-z_$][\w$]*)\s*:\s*function\s*\("),
        re.compile(r"\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*function\s*\("),
    )
    latest = (-1, "")
    for pattern in patterns:
        for match in pattern.finditer(prefix):
            if match.start() > latest[0]:
                latest = (match.start(), match.group(1))
    return latest[1] or "<top-level-or-anonymous>"


def inventory(text: str) -> list[Candidate]:
    found: list[Candidate] = []
    for match in ROLL.finditer(text):
        start = max(0, match.start() - 550)
        end = min(len(text), match.end() + 1200)
        window = text[start:end]
        # A d20 roll is attack/save-like only when its nearby calculation includes
        # both a target/defence term and an adjudicating comparison.
        if not CONTEXT.search(window) or not COMPARISON.search(window):
            continue
        owner = _owner(text, match.start())
        line = text.count("\n", 0, match.start()) + 1
        line_start = text.rfind("\n", 0, match.start()) + 1
        line_end = text.find("\n", match.end())
        if line_end < 0:
            line_end = min(len(text), line_start + 220)
        excerpt = re.sub(r"\s+", " ", text[line_start:line_end]).strip()[:240]
        found.append(Candidate(line, owner, excerpt))
    # One report row per roll owner and physical line, even when a helper uses two d20s.
    unique = {}
    for item in found:
        unique[(item.line, item.owner)] = item
    return sorted(unique.values(), key=lambda item: (item.line, item.owner))


def check(text: str, label: str = "generated-runtime", print_report: bool = True) -> bool:
    candidates = inventory(text)
    counts = Counter(item.owner for item in candidates)
    unknown = [item for item in candidates if item.owner not in ALLOWLIST]
    if print_report:
        print("D20 INVENTORY " + label + ": " + str(len(candidates)) + " attack/save-like d20 source locations")
        for item in candidates:
            category = ALLOWLIST.get(item.owner, "UNCLASSIFIED")
            print(f"{label}:{item.line}: {item.owner} [{category}] :: {item.excerpt}")
        print("D20 OWNERS " + ", ".join(f"{name}={count}" for name, count in sorted(counts.items())))
    if unknown:
        if print_report:
            print("D20 INVENTORY FAILURE: new or unclassified d20/AC/DC owners require review:")
            for item in unknown:
                print(f"  {label}:{item.line}: {item.owner} :: {item.excerpt}")
        return False
    return True


def self_test() -> bool:
    allowed = "function sr30InventorySelfTestAllowed(){const r=die(20);const total=r+bonus;return total>=dc;}"
    added = "function sr30InventoryUnreviewed(){const omen=die(20);const total=omen+bonus;return total>=target.ac;}"
    good = check(allowed, "self-test-allowlist", print_report=False)
    bad_candidates = inventory(added)
    bad = bool(bad_candidates) and any(item.owner == "sr30InventoryUnreviewed" for item in bad_candidates)
    if not good or not bad:
        print("D20 INVENTORY SELF-TEST FAILED: allowlisted legacy checks or new AC/DC variants were not distinguished.")
        return False
    print("D20 INVENTORY SELF-TEST PASSED: allowlisted d20 checks pass; new-form AC/DC comparison is detected.")
    return True


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="check generated runtime supplied on stdin")
    parser.add_argument("--self-test", action="store_true", help="test a synthetic alternate comparison form")
    args = parser.parse_args()
    ok = True
    if args.self_test:
        ok = self_test() and ok
    if args.check:
        source = sys.stdin.read()
        if not source:
            print("D20 INVENTORY FAILURE: expected generated JavaScript on stdin.")
            return 2
        ok = check(source) and ok
    if not args.check and not args.self_test:
        parser.error("choose --check and/or --self-test")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
