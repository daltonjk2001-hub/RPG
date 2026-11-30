#!/usr/bin/env python3
"""Enforce the no-side-effect boundary for V35 extracted pure combat planners."""
from __future__ import annotations
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "source" / "SR35_DOMAIN_ARCHITECTURE.js"
HANDLERS = (
    "sr35PureAttackHandler",
    "sr35PureSpellHandler",
    "sr35PureDamageHandler",
    "sr35PureHealingHandler",
    "sr35PureDeathSaveHandler",
    "sr35PureMovementHandler",
)
FORBIDDEN = re.compile(
    r"\b(?:state|window|document|navigator|localStorage|sessionStorage|toast|render|"
    r"Date|performance|crypto|fetch|XMLHttpRequest|WebSocket|alert|confirm)\b|"
    r"\bMath\s*\.\s*random\b|\bSR33_[A-Z0-9_]*\b|\bsr33[A-Z]\w*\s*\(|"
    r"\bsr(?:12|14|18|20|29|30|33|34|35)[A-Z]\w*\s*\("
)


def function_body(source: str, name: str) -> str:
    match = re.search(rf"function\s+{re.escape(name)}\s*\(\s*input\s*=\s*\{{\}}\s*\)\s*\{{", source)
    if not match:
        raise SystemExit(f"Missing extracted pure handler: {name}")
    start = match.end() - 1
    depth = 0
    quote: str | None = None
    escaped = False
    line_comment = False
    block_comment = False
    for index in range(start, len(source)):
        char = source[index]
        nxt = source[index + 1] if index + 1 < len(source) else ""
        if line_comment:
            if char == "\n":
                line_comment = False
            continue
        if block_comment:
            if char == "*" and nxt == "/":
                block_comment = False
            continue
        if quote:
            if escaped:
                escaped = False
            elif char == "\\":
                escaped = True
            elif char == quote:
                quote = None
            continue
        if char == "/" and nxt == "/":
            line_comment = True
            continue
        if char == "/" and nxt == "*":
            block_comment = True
            continue
        if char in ("'", '"') or char == chr(96):
            quote = char
            continue
        if char == "{":
            depth += 1
        elif char == "}":
            depth -= 1
            if depth == 0:
                return source[start + 1:index]
    raise SystemExit(f"Unclosed function body for {name}")


def main() -> None:
    source = SOURCE.read_text(encoding="utf-8")
    for name in HANDLERS:
        body = function_body(source, name)
        forbidden = FORBIDDEN.search(body)
        if forbidden:
            raise SystemExit(f"{name} violates pure-handler boundary: {forbidden.group(0)}")
        if "effectsApplied:false" not in body:
            raise SystemExit(f"{name} must explicitly declare that no effects were applied")
    print(f"PASS V35 pure-handler boundary audit: {len(HANDLERS)} extracted combat handlers are free of live state, UI, time/RNG/network, and transaction/mutator dependencies")


if __name__ == "__main__":
    main()
