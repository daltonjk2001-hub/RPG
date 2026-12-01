#!/usr/bin/env python3
"""Lexical inventory guard for recognized d20 rolls that participate in AC/DC adjudication.

The scanner starts from recognized d20-producing calls and inspects their enclosing
function scope, rather than searching for a handful of exact comparison strings. Its
allowlist is a review ledger, not proof of reachability, typed resolution, or rule parity.
A new owner must be reviewed and classified deliberately. The V36 source audit separately
traces final-runtime callers and distinguishes active bypasses from superseded helpers.
"""
from __future__ import annotations

import argparse
import re
import sys
from collections import Counter
from dataclasses import dataclass

ROLL = re.compile(
    r"\b(?:die\s*\(\s*20\s*\)|sr14D20\s*\([^)]*\)|"
    r"sr7RollD20\s*\([^)]*\)|sr11RollAttack\s*\([^)]*\)|"
    # Raw 1..20 producers used by older source layers and typed fallbacks.
    r"Math\s*\.\s*floor\s*\(\s*(?:Math\s*\.\s*random\s*\(\s*\)\s*\*\s*20|"
    r"20\s*\*\s*Math\s*\.\s*random\s*\(\s*\))\s*\)\s*\+\s*1|"
    r"1\s*\+\s*Math\s*\.\s*floor\s*\(\s*(?:Math\s*\.\s*random\s*\(\s*\)\s*\*\s*20|"
    r"20\s*\*\s*Math\s*\.\s*random\s*\(\s*\))\s*\)|"
    r"Math\s*\.\s*ceil\s*\(\s*Math\s*\.\s*random\s*\(\s*\)\s*\*\s*20\s*\))"
)
CONTEXT = re.compile(
    r"\b(?:ac|dc|saveDC|armorClass|targetNumber|targetAC|"
    r"saving\s*throw|savingThrow|attack\s*roll)\b",
    re.IGNORECASE,
)
COMPARISON = re.compile(r"(?:>=|<=|===|!==|(?<![=!<>])>(?![=])|(?<![=!<>])<(?![=]))")

# Reviewed call owners. Reasons must distinguish active typed paths, active legacy
# bypasses, and superseded/dormant helpers. Allowlisting prevents duplicate scanner
# noise; it does not mean the path is correct or unreachable.
ALLOWLIST = {
    "skillCheck": "final V29 binding delegates to sr29LegacySkillCheck and canonical ability-check service; earlier raw bodies are superseded (V36-R10)",
    "sr7SkillCheck": "final V29 adapter delegates to sr29LegacySkillCheck with typed result/provenance; earlier V7 body is superseded (V36-R10)",
    "srAIApplyDecision": "superseded legacy Director skill-check body; final srAIResolveAction/customAction route to sr8ResolveIntent, and remaining scene-finalization call uses noCheck=true",
    "srAIApplyPresetV43": "Director ability check / reroll",
    "sr14AbilityCheck": "ability check",
    "sr29CanonicalAbilityCheck": "active V29 ability-check resolver; fallback d20 generation here feeds the typed sr25ResolveAbilityCheck result",
    "sr131EscapeGrapple": "legacy V13 escape helper; V29 current multiplayer path intercepts with canonical ability check",
    "sr12HeroAction": "final build routes Hide/Flee through canonical ability checks; V29 intercepts multiplayer Shove with a typed STR/DEX save and Grapple/escape with typed attack/save/check procedures (V36-R07/R15)",
    "startCombat": "initiative",
    "sr14D20": "shared d20 roller; callers own adjudication",
    "sr20ResolvePlayerAction": "superseded V20 campaign-action body generates a raw Math.random d20; the final UI binding is replaced by the V21 action adapter and V29 typed ability-check route",
    "sr21CanonicalCheck": "superseded V21 direct-random fallback; V29 rebinds this helper to sr29CanonicalAbilityCheck, which returns typed ability-check results",
    "downed": "legacy death-save procedure",
    "sr3DeathSave": "superseded legacy death-save procedure",
    "sr12DeathSave": "death-save procedure",
    "sr29SoloDeathSave": "death-save procedure",
    "sr12DeathSave": "death-save procedure",
    "sr5Save": "active V5 spellbook compatibility bypass: sr5ApplyV5Action routes to sr7CastSpell, where this legacy save result controls half/full damage or condition application outside the shared typed save service (V36 S0.1 Item 1)",
    "sr133HeroSave": "typed hero saving throw",
    "sr14SavingThrow": "typed player saving throw",
    "sr25ResolveSavingThrow": "canonical typed saving-throw resolver",
    "sr25ResolveCreatureSavingThrow": "canonical typed creature-save resolver; the active V29 wrapper may add a raw d20 for Restrained Dexterity-save Disadvantage before delegating",
    "sr29ResolveRepeatSave": "condition repeat saving throw",
    "sr18ResolveMonsterAction": "structured monster action attack/save",
    "sr14EnemySpecialTurn": "structured monster action attack/save",
    "sr30ResolveAbjureFoes": "Paladin Abjure Foes typed saving throw",
    "sr30ResolveConcentrationCheck": "hero concentration saving throw",
    "sr30ApplyIndomitable": "Indomitable saving-throw reroll",
    "sr14RunFeature": "active feature dispatcher: Divine Spark and Abjure Foes route through existing typed creature-save services (V30); feature-panel Eldritch Blast uses typed attack records and critical dice (V36-R13); older V14 Abjure comparison is superseded",
    "sr12EnemyTurn": "multiplayer monster attack/save",
    "sr18MonsterTurnSolo": "solo structured monster attack/save",
    "sr10EnemyAttack": "base direct comparator superseded by V11 typed sr10EnemyAttack wrapper",
    "sr11HeroAttack": "test/helper-only for the final solo basic Attack UI; final solo playerAttack dispatches to sr9Attack, while multiplayer uses sr12HeroAttack",
    "playerAttack": "historical raw bodies are superseded; the final solo playerAttack binding dispatches to sr9Attack, the active legacy attack bypass (V36 S0.1 Item 1)",
    "attackRoll": "superseded generic attack helper",
    "enemyTurn": "superseded legacy enemy / companion turn",
    "sr5TacticalAction": "legacy V5 Tactics handler remains reachable; final V29 dispatcher intercepts Shove with typed target save and Hide uses typed legacy skill adapter (V36-R11)",
    "sr7PlayerAttack": "superseded legacy player attack",
    "sr7EnemyTurn": "superseded legacy enemy / companion turn",
    "sr9Attack": "active final solo Attack route: playerAttack dispatches here; it rolls d20 and compares AC locally (active legacy bypass, V36 S0.1 Item 1)",
    "sr9EnemyPhase": "superseded legacy enemy / companion turn",
    "sr10CompanionTurn": "active solo initiative companion attack uses sr11RollAttack plus sr25ResolveAttackRecord, typed critical damage dice, and sr12ApplyDamage (V36-R12)",
    "sr12MoveHero": "multiplayer opportunity attack",
    "sr12ClassPower": "active Monk Flurry and Warlock Eldritch Blast attacks use sr11RollAttack plus sr25ResolveAttackRecord and typed critical dice (V36-R13)",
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
    "sr7ApplyMastery": "active legacy mastery helper; final V31 callback intercepts Topple and Cleave for typed V36-R05 resolution; other mastery cases still use legacy helper",
    "sr3DealToEnemy": "superseded legacy combat helper",
    "sr5FeatBonus": "superseded legacy damage/concentration wrapper",
    "sr5MaxSpellLevel": "superseded legacy save / attack helpers",
    "srGMPage": "oracle table, not an AC/DC attack/save",
    "sr25ResolveD20": "canonical typed d20 service",
    "sr25ResolveAttack": "canonical typed attack service",
    "sr25ResolveAttackRecord": "canonical typed attack-record adapter",
    "sr25ResolveAttackTotal": "canonical typed direct-total attack adapter",
    "sr29SoloStartPlayerGrapple": "active solo Grapple UI route; uses sr11RollAttack plus sr25ResolveAttackRecord for typed hit/critical adjudication (V36-R02 corrected)",
    "sr31ApplyCleave": "active V31 Cleave follow-up attack; condition-aware sr11RollAttack plus sr25ResolveAttackRecord typed adjudication and reach/target checks (V36-R05 corrected)",
    "sr29SoloShove": "Unarmed Strike Shove saving throw",
    "sr29MpStartGrapple": "active multiplayer Grapple route; uses sr11RollAttack plus sr25ResolveAttackRecord for typed hit/critical adjudication (V36-R01 corrected)",
    "sr29MpResolveGrappleSave": "multiplayer Grapple saving throw",
    "sr29MpMonsterAction": "monster grapple action attack/save",
    "sr29MpMonsterAttack": "monster grapple action attack/save",
    "sr29MpEscapeGrapple": "multiplayer Athletics / Acrobatics check",
    "sr30DamageAfterReduction": "damage calculation, not a new attack/save adjudicator",
    "sr30InventorySelfTestAllowed": "inventory self-test fixture for an allowlisted source",
    "sr14D20": "shared d20 roller; call sites are inventoried separately",
    "sr14RunTests": "test-only 2024 rules d20 advantage/disadvantage fixtures",
    "usePower": "superseded V17 class-feature d20 paths; retained for save compatibility",
    "damagePlayer": "superseded V5 concentration wrapper; V7/V30 own final damage events",
    "sr4MultiplayerPage": "legacy multiplayer UI and embedded generic d20 helper, not an attack/save owner",
    "srAIOfflineChatReply": "Director oracle table roll, not an AC/DC attack/save",
    "sr8RollCheck": "final V29 sr8RollCheck adapter delegates to canonical ability-check service; natural 1/20 are not automatic ability-check outcomes (V36-R09)",
    "castSpell": "superseded early spell save handler; final complete spell resolver supersedes it",
    "sr8Esc": "legacy combat d20 helper retained by the final compatibility layer",
    "sr12SpellDamage": "active MP spell resolver; final single-target saveDamage/saveControl override uses sr25ResolveCreatureSavingThrow, preserving Dodge Advantage, cover, condition auto-failure and Legendary Resistance (V36-R06 corrected); attack/area paths retain their own typed handling",
    "sr12RunTests": "test-only multiplayer attack fixtures",
    "sr13ProcessEnemyGroup": "V29 multiplayer enemy-group wrapper uses canonical ability check for grapple escape; older fallback is superseded on MP route",
    "sr29SoloTargetSave": "typed solo Grapple/Shove creature saving throw path",
    "sr29NextMonsterAppendageSlot": "monster appendage action attack/save",
    "sr29ApplyResurrectionTaxD20Result": "resurrection return penalty d20 mode adjustment",
    "sr131ClearDowned": "downed-state and grapple-related save handling",
    "sr133RunTests": "test-only attack roll fixtures",
    "sr135RunTests": "test-only attack roll fixtures",
    "sr7EnemySpecial": "legacy named-monster special saving throws, retained for old encounters",
    "sr6D20": "superseded shared d20 roller",
    "sr11RollAttack": "canonical attack-roll generator; final adapters own AC adjudication",
    "sr12HeroAttack": "multiplayer hero weapon attack resolver",
    "sr3AasimarHeal": "legacy ancestry skill-check wrapper",
    "sr12CastSpell": "active multiplayer spell resolution",
    "sr14CastSpellComplete": "active structured spell attack/save path",
    "sr131ClearDowned": "legacy condition cleanup and save recovery",
    "sr4HeroAction": "superseded multiplayer action handler",
    "sr137CunningAction": "final build transformation delegates Rogue Cunning Action Hide to canonical ability-check service; old local body is superseded (V36-R08)",
    "sr131EnemyStep": "monster grapple/escape contested check",
    "sr131EscapeGrapple": "legacy V13 escape helper; active V29 multiplayer routes use canonical ability checks",
    "sr3EnemyStrike": "superseded legacy enemy attack",
    "sr12ClassPower": "active Monk Flurry and Warlock Eldritch Blast attacks use the canonical typed attack record and critical-damage policy (V36-R13)",
    "sr12HeroAction": "active multiplayer dispatcher; Hide/Flee use canonical ability checks; V29 intercepts Shove through a typed STR/DEX save and Grapple/escape through typed attack/save/check paths (V36-R07/R15)",
    "sr12MoveHero": "multiplayer movement and opportunity attack",
    "sr29SoloEscapeGrapple": "solo Athletics or Acrobatics ability check",
    "sr133HeroSave": "active typed player-versus-monster saving throw",
    "sr29DragonbornBreath": "dormant helper; no final-runtime UI/dispatcher caller found in V36 S0.1 (revisit when activated)",
    "sr18ActiveEffect": "active-effect attack-roll advantage adapter",
    "sr14RunFeature": "active feature dispatcher; Divine Spark and Abjure Foes use existing typed creature-save services (V30); Eldritch Blast uses typed attack records and critical dice (V36-R13); old V14 Abjure comparison is superseded",
    "sr6D20": "superseded d20 utility",
    "sr135SpellAreaTargets": "legacy spell area targeting and saving throw paths",
}

@dataclass(frozen=True)
class Candidate:
    line: int
    owner: str
    excerpt: str



def _skip_literal_or_comment(text: str, index: int) -> int:
    """Skip a quoted string, template literal, or comment, returning its end."""
    if text.startswith("//", index):
        end = text.find("\n", index + 2)
        return len(text) if end < 0 else end
    if text.startswith("/*", index):
        end = text.find("*/", index + 2)
        return len(text) if end < 0 else end + 2
    quote = text[index]
    if quote in ("'", chr(34), chr(96)):
        i = index + 1
        while i < len(text):
            if text[i] == "\\":
                i += 2
                continue
            if text[i] == quote:
                return i + 1
            i += 1
        return len(text)
    return index


def _matching_delimiter(text: str, opening: int, left: str, right: str) -> int:
    """Return the matching delimiter, ignoring string and comment contents."""
    depth = 0
    i = opening
    while i < len(text):
        skipped = _skip_literal_or_comment(text, i)
        if skipped != i:
            i = skipped
            continue
        char = text[i]
        if char == left:
            depth += 1
        elif char == right:
            depth -= 1
            if depth == 0:
                return i
        i += 1
    return len(text) - 1


def _function_ranges(text: str) -> list[tuple[int, int, int, str]]:
    """Find ordinary declarations and named function expressions with real body ranges."""
    pattern = re.compile(r"\bfunction\s*([A-Za-z_$][\w$]*)?\s*\(")
    ranges: list[tuple[int, int, int, str]] = []
    for match in pattern.finditer(text):
        open_paren = text.find("(", match.start(), match.end())
        close_paren = _matching_delimiter(text, open_paren, "(", ")")
        i = close_paren + 1
        while i < len(text) and text[i].isspace():
            i += 1
        if i >= len(text) or text[i] != "{":
            continue
        end = _matching_delimiter(text, i, "{", "}") + 1
        name = match.group(1) or ""
        if not name:
            before = text[max(0, match.start() - 180):match.start()]
            assigned = re.search(r"([A-Za-z_$][\w$]*)\s*=\s*$", before)
            property_name = re.search(r"([A-Za-z_$][\w$]*)\s*:\s*$", before)
            name = (assigned or property_name).group(1) if (assigned or property_name) else "<anonymous>"
        ranges.append((match.start(), i, end, name))
    return ranges


def inventory(text: str) -> list[Candidate]:
    found: list[Candidate] = []
    ranges = _function_ranges(text)
    for match in ROLL.finditer(text):
        declaration_prefix = text[max(0, match.start() - 40):match.start()]
        if re.search(r"\bfunction\s*$", declaration_prefix):
            continue
        owners = [item for item in ranges if item[1] <= match.start() < item[2]]
        if not owners:
            owner = "<top-level-or-anonymous>"
            scope = text[max(0, match.start() - 500):min(len(text), match.end() + 900)]
        else:
            # The smallest enclosing function is the actual call owner, not whichever
            # unrelated function declaration happened to occur most recently in 6 KB.
            _, body_start, body_end, owner = min(owners, key=lambda item: item[2] - item[1])
            scope = text[body_start:body_end]
        # Inspect only the enclosing function. This avoids attributing the next nearby
        # function's AC/DC comparison to a roller that merely returns a d20.
        if not CONTEXT.search(scope) or not COMPARISON.search(scope):
            continue
        line = text.count("\n", 0, match.start()) + 1
        line_start = text.rfind("\n", 0, match.start()) + 1
        line_end = text.find("\n", match.end())
        if line_end < 0:
            line_end = min(len(text), line_start + 220)
        excerpt = re.sub(r"\s+", " ", text[line_start:line_end]).strip()[:240]
        found.append(Candidate(line, owner, excerpt))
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
    raw_floor = "function sr30InventoryRawFloor(){const omen=Math.floor(Math.random() * 20) + 1;const total=omen+bonus;return total>=target.ac;}"
    raw_reverse = "function sr30InventoryRawReverse(){const omen=1+Math.floor(20 * Math.random());const total=omen+bonus;return total>=dc;}"
    raw_ceil = "function sr30InventoryRawCeil(){const omen=Math.ceil(Math.random() * 20);const total=omen+bonus;return total>=dc;}"
    non_d20 = "function sr30InventoryNonD20Noise(){const omen=Math.floor(Math.random() * 6) + 1;const total=omen+bonus;return total>=dc;}"
    good = check(allowed, "self-test-allowlist", print_report=False)
    bad_candidates = inventory(added)
    floor_candidates = inventory(raw_floor)
    reverse_candidates = inventory(raw_reverse)
    ceil_candidates = inventory(raw_ceil)
    noise_candidates = inventory(non_d20)
    bad = bool(bad_candidates) and any(item.owner == "sr30InventoryUnreviewed" for item in bad_candidates)
    raw_forms = (
        bool(floor_candidates) and floor_candidates[0].owner == "sr30InventoryRawFloor"
        and bool(reverse_candidates) and reverse_candidates[0].owner == "sr30InventoryRawReverse"
        and bool(ceil_candidates) and ceil_candidates[0].owner == "sr30InventoryRawCeil"
    )
    noise_ignored = not noise_candidates
    if not good or not bad or not raw_forms or not noise_ignored:
        print("D20 INVENTORY SELF-TEST FAILED: expected roller forms or non-d20 exclusion were not distinguished.")
        return False
    print("D20 INVENTORY SELF-TEST PASSED: die(20), raw Math.random 1..20 variants, allowlisting and non-d20 noise are distinguished.")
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
