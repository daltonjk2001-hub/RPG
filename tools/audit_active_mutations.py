#!/usr/bin/env python3
"""Audit direct resource/inventory writes in every canonical runtime source module.

This is a source-ownership audit, not a claim that textual matching proves semantics.
Each write owner must be registered as a V35 gameplay adapter or explicitly classified
as a helper, migration/normalizer, or test-only routine.
"""
from __future__ import annotations

import argparse
import bisect
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE_DIR = ROOT / "source"
DOMAIN = SOURCE_DIR / "SR35_DOMAIN_ARCHITECTURE.js"
GENERATED = SOURCE_DIR / "solo_realms_v18.js"

WRITE_PATTERNS = {
    "inventory": re.compile(r"\.inventory(?:\?\.)?(?:\.push|\.splice)\s*\(|\.inventory\s*="),
    "inventory_alias": re.compile(r"\b(?:inventory|inv)\s*\.\s*(?:push|splice|pop|shift|unshift)\s*\("),
    "gold": re.compile(r"\.(?:gold|gp)\s*(?:\+\+|--|[+\-*/]?=)"),
    "materials": re.compile(r"\.(?:materials|crafting\.materials)(?:\.[A-Za-z_$][\w$]*|\[[^\]]+\])?\s*(?:\+\+|--|[+\-*/]?=)"),
    "resource_or_turn": re.compile(
        r"\.(?:hp|maxHp|tempHP|tempHp|gold|gp|xp|exhaustion|"
        r"resourcesByClass|spellSlotsByLevel|spellSlots|maxSpellSlots|pactSlotsByLevel|"
        r"hitDiceRemaining|hitDiceRemainingByClass|hitDice|actionSpent|bonusActionSpent|"
        r"reactionAvailable|reactionSpent|movementSpent|movement|movementAllowance|"
        r"rageUses|secondWindUses|actionSurgeUses|channelDivinityUses|wildShapeUses|"
        r"focus|inspirationUses|layOnHands|layOnHandsUses|sorceryPoints|kiPoints|"
        r"superiorityDice|deathSuccess|deathFailure|dragonbornBreathUses|"
        r"spellSlotSpentThisTurn|legendaryRemaining|legendaryActionsUsed|"
        r"[A-Za-z_$][\w$]*(?:Uses|Points|Dice|Slots|Remaining|Available|Spent))"
        r"\s*(?<![=!<>])(?:\+\+|--|(?:\+|-|\*|/)?=(?!=))"
    ),
    "prefix_increment": re.compile(
        r"(?:\+\+|--)\s*[A-Za-z_$][\w$]*\."
        r"(?:hp|gold|xp|spellSlots|actionSpent|bonusActionSpent|reactionAvailable|"
        r"movementSpent|deathSuccess|deathFailure|[A-Za-z_$][\w$]*(?:Uses|Points|Dice|Slots|Remaining))"
    ),
}
FUNCTION_RE = re.compile(
    r"function\s+([A-Za-z_$][\w$]*)\s*\("
    r"|([A-Za-z_$][\w$]*)\s*=\s*function\s*\("
    r"|(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>"
    r"|([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>"
    r"|([A-Za-z_$][\w$]*)\s*:\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>"
)
ARRAY_RE_TEMPLATE = r"const\s+{}\s*=\s*Object\.freeze\(\[([\s\S]*?)\]\);"


def parse_names(source: str, name: str) -> list[str]:
    match = re.search(ARRAY_RE_TEMPLATE.format(re.escape(name)), source)
    if not match:
        raise ValueError(f"Missing V35 owner registry: {name}")
    return re.findall(r"'([^']+)'", match.group(1))


def find_write_owners(source: str) -> dict[str, set[str]]:
    functions = list(FUNCTION_RE.finditer(source))
    function_positions = [item.start() for item in functions]
    result: dict[str, set[str]] = {}
    for category, pattern in WRITE_PATTERNS.items():
        for match in pattern.finditer(source):
            index = bisect.bisect_right(function_positions, match.start()) - 1
            owner_match = functions[index] if index >= 0 else None
            owner = next((owner_match.group(i) for i in range(1, 6) if owner_match.group(i)), "(top-level)") if owner_match else "(top-level)"
            result.setdefault(owner, set()).add(category)
    return result


def adapter_names(source: str) -> set[str]:
    """Read the explicit installer list and direct wrapper calls."""
    names: set[str] = set()
    entry_start = source.find("const entries=[")
    if entry_start >= 0:
        entry_end = source.find("\n ];", entry_start)
        if entry_end < 0:
            entry_end = source.find("\n ];", entry_start)
        if entry_end >= 0:
            names.update(re.findall(r"\['([^']+)'\s*,", source[entry_start:entry_end]))
    names.update(re.findall(r"sr35Wrap\('([^']+)'", source))
    # The compact direct-owner installer funnels audited helpers through wrap().
    names.update(re.findall(r"\bwrap\('([^']+)'", source))
    # The generic wrapper's first argument is an operation label; the assigned
    # left-hand identifier is the actual function owner required by the audit.
    names.update(re.findall(r"\b([A-Za-z_$][\w$]*)=wrap\(", source))
    names.update(re.findall(
        r"if\(typeof\s+([A-Za-z_$][\w$]*)\s*===\s*'function'\)\s*\1\s*=\s*sr35WrapMutation",
        source,
    ))
    # Some named helpers share one already-wrapped implementation via an alias assignment.
    names.update(re.findall(
        r"if\(typeof\s+([A-Za-z_$][\w$]*)\s*===\s*'function'\)\s*\1\s*=\s*wrapped",
        source,
    ))
    return names


def self_test() -> None:
    sample = """
    function inventoryMutation(actor) {
      actor.inventory.push({name:'test'});
      const inv = actor.inventory; inv.splice(0,1);
      actor.gold -= 1;
      actor.materials.herbs--;
      actor.spellSlots = 1;
      if (actor.actionSpent === true) actor.actionSpent = false;
      actor.featureUses++;
      ++actor.deathSuccess;
    }
    function normalize(actor) { actor.resourcesByClass = {}; }
    const assignedMutation = function(actor) { actor.hp -= 1; };
    const assignedArrowMutation = (actor) => { actor.gold -= 1; };
    const namedArrowMutation = actor => { actor.xp += 1; };
    const objectArrowMutation = { mutate: (actor) => { actor.maxHp += 1; } };
    """
    owners = find_write_owners(sample)
    assert set(owners) == {"inventoryMutation", "normalize", "assignedMutation", "assignedArrowMutation", "namedArrowMutation", "mutate"}, owners
    assert owners["inventoryMutation"] == {"inventory", "inventory_alias", "gold", "materials", "resource_or_turn", "prefix_increment"}
    assert owners["normalize"] == {"resource_or_turn"}
    assert owners["assignedMutation"] == {"resource_or_turn"}
    assert owners["assignedArrowMutation"] == {"resource_or_turn"}
    assert owners["namedArrowMutation"] == {"resource_or_turn"}
    assert owners["mutate"] == {"resource_or_turn"}
    print("PASS mutation-owner scanner recognizes declarations, assigned function expressions, arrow handlers, inventory, currency, material and reset writes")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()

    if args.self_test:
        self_test()
        if not args.check:
            return 0

    if not DOMAIN.is_file():
        print("V35 domain architecture source is missing.", file=sys.stderr)
        return 1
    domain = DOMAIN.read_text(encoding="utf-8")
    try:
        gameplay = parse_names(domain, "SR35_AUDITED_MUTATORS")
        helpers = parse_names(domain, "SR35_NON_GAMEPLAY_MUTATORS")
    except ValueError as error:
        print(str(error), file=sys.stderr)
        return 1

    duplicate_gameplay = sorted({name for name in gameplay if gameplay.count(name) > 1})
    duplicate_helpers = sorted({name for name in helpers if helpers.count(name) > 1})
    overlap = sorted(set(gameplay) & set(helpers))
    wrapped = adapter_names(domain)
    missing_adapters = sorted(set(gameplay) - wrapped)

    all_owners: dict[str, set[str]] = {}
    file_count = 0
    for path in sorted(SOURCE_DIR.glob("*.js")):
        if path == GENERATED:
            continue
        file_count += 1
        content = path.read_text(encoding="utf-8")
        owners = find_write_owners(content)
        for owner, categories in owners.items():
            all_owners.setdefault(owner, set()).update(categories)

    classified = set(gameplay) | set(helpers)
    unclassified = sorted(set(all_owners) - classified)
    if duplicate_gameplay or duplicate_helpers or overlap or unclassified or missing_adapters:
        print("FAIL V35 active mutation inventory audit")
        if duplicate_gameplay: print("Duplicate gameplay owners:", ", ".join(duplicate_gameplay))
        if duplicate_helpers: print("Duplicate helper owners:", ", ".join(duplicate_helpers))
        if overlap: print("Owners classified both ways:", ", ".join(overlap))
        if unclassified:
            print("Unclassified direct-write owners:")
            for name in unclassified:
                print(f"  {name}: {', '.join(sorted(all_owners[name]))}")
        if missing_adapters: print("Gameplay owners without installed adapters:", ", ".join(missing_adapters))
        return 1

    print(
        f"PASS V35 mutation ownership audit: {len(all_owners)} direct-write owners "
        f"classified across {file_count} canonical JS source modules; "
        f"{len(gameplay)} gameplay adapter entries and {len(helpers)} helper classifications."
    )
    print("Note: owner classification uses lexical function scope and requires manual review.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
