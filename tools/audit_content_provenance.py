#!/usr/bin/env python3
"""Verify the generated V35 content-provenance manifest against canonical inputs."""
from __future__ import annotations

import hashlib
import json
import re
import sys
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "V35_CONTENT_PROVENANCE.json"
PWA_MANIFEST = ROOT / "pwa" / "content-provenance.json"
RUNTIME = ROOT / "source" / "solo_realms_v18.js"
REGISTRY = ROOT / "source" / "SR35_DOMAIN_ARCHITECTURE.js"
MAX_PACK_BYTES = 1_048_576

EXPECTED_INPUTS = {
    "source/solo_realms_v17.js",
    "source/SR22_SAVE_GUARD.js",
    "source/SR22_LEGACY_LEDGER.js",
    "source/SR18_SYSTEMS_LAYER.js",
    "source/SR19_DIRECTOR_STUDIO.js",
    "source/SR19_REACTIVE_WORLD.js",
    "source/SR20_GAMEPLAY_ENGINE.js",
    "source/SR20_SCREEN_LAYOUT.js",
    "source/SR21_PLAYTEST_HARDENING.js",
    "source/SR23_DUNGEON_MASTER.js",
    "source/SR24_CUSTOM_AI_DM.js",
    "source/SR25_RULES_CONTRACT.js",
    "source/SR29_CONDITION_ENGINE.js",
    "source/SR29_GRAPPLE_GAMEPLAY.js",
    "source/SR29_DEATH_SAVES.js",
    "source/SR30_ATTACK_SAVE_REPAIR.js",
    "source/SR31_COMBAT_INTERACTIONS.js",
    "source/SR33_ACTION_TRANSACTIONS.js",
    "source/SR34_TYPED_COMMANDS.js",
    "source/SR35_DOMAIN_ARCHITECTURE.js",
    "source/SR20_UI_THEME.css",
    "build-inputs/Solo_Realms_V17_Main.html",
    "V18_ATTRIBUTION.md",
}

EXPECTED_BUNDLES = {
    "dnd-srd-5.2.1": [
        "source/solo_realms_v17.js",
        "source/SR25_RULES_CONTRACT.js",
        "source/SR29_CONDITION_ENGINE.js",
        "V18_ATTRIBUTION.md",
    ],
    "adkinn-srd-5.2.1": ["source/solo_realms_v17.js", "V18_ATTRIBUTION.md"],
    "webnoodles-srd-markdown": ["source/solo_realms_v17.js", "V18_ATTRIBUTION.md"],
    "solo-realms-original": sorted(EXPECTED_INPUTS - {"V18_ATTRIBUTION.md"}),
}

REGISTRY_ENTRY = re.compile(
    r"\{id:'(?P<pack_id>[^']+)',distributionClass:'(?P<distribution_class>[^']+)',"
    r"sourceName:'(?P<source_name>[^']+)',\s*sourceVersion:'(?P<source_version>[^']+)',\s*"
    r"license:'(?P<license>[^']+)',\s*sourceUrl:'(?P<source_url>[^']*)',"
    r"\s*attribution:'(?P<attribution>[^']+)',\s*scope:'(?P<scope>[^']+)'\s*\}",
    re.DOTALL,
)


def fail(message: str) -> None:
    raise ValueError(message)


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def repository_file(relative: str) -> Path:
    path = Path(relative)
    if path.is_absolute() or ".." in path.parts:
        fail(f"unsafe manifest path: {relative}")
    resolved = (ROOT / path).resolve()
    try:
        resolved.relative_to(ROOT.resolve())
    except ValueError:
        fail(f"manifest path escapes repository: {relative}")
    if not resolved.is_file():
        fail(f"manifest input is missing: {relative}")
    return resolved


def registry_records() -> dict[str, dict[str, str]]:
    source = REGISTRY.read_text(encoding="utf-8")
    block = re.search(
        r"const SR35_CONTENT_REGISTRY=Object\.freeze\(\[([\s\S]*?)\]\);",
        source,
    )
    if not block:
        fail("canonical SR35_CONTENT_REGISTRY declaration is missing")
    records: dict[str, dict[str, str]] = {}
    for match in REGISTRY_ENTRY.finditer(block.group(1)):
        item = match.groupdict()
        records[item["pack_id"]] = item
    if len(records) != 5:
        fail(f"expected five canonical registry records, found {len(records)}")
    return records


def audit() -> None:
    if not MANIFEST.is_file() or not PWA_MANIFEST.is_file():
        fail("root or PWA content-provenance manifest is missing")
    raw_manifest = MANIFEST.read_bytes()
    if raw_manifest != PWA_MANIFEST.read_bytes():
        fail("root and PWA provenance manifests differ byte-for-byte")
    manifest = json.loads(raw_manifest)
    if manifest.get("schema") != "solo-realms-content-provenance-v1":
        fail("unsupported provenance manifest schema")
    if manifest.get("checksum_algorithm") != "SHA-256":
        fail("manifest checksum algorithm is not SHA-256")
    if "not a claim to be an upstream publisher checksum" not in manifest.get("checksum_scope", ""):
        fail("manifest does not distinguish local input hashes from upstream hashes")

    runtime = repository_file("source/solo_realms_v18.js").read_bytes()
    runtime_record = manifest.get("runtime") or {}
    if runtime_record.get("version") != "35.0.0" or runtime_record.get("sha256") != sha256(runtime):
        fail("generated runtime version or SHA-256 mismatch")

    file_records = manifest.get("files")
    if not isinstance(file_records, list):
        fail("manifest file inventory is missing")
    paths: set[str] = set()
    raw_by_path: dict[str, bytes] = {}
    for record in file_records:
        if not isinstance(record, dict):
            fail("manifest file record must be an object")
        relative = record.get("path")
        if not isinstance(relative, str) or relative in paths:
            fail(f"invalid or duplicate manifest file path: {relative!r}")
        path = repository_file(relative)
        raw = path.read_bytes()
        if record.get("bytes") != len(raw) or record.get("sha256") != sha256(raw):
            fail(f"source provenance mismatch: {relative}")
        paths.add(relative)
        raw_by_path[relative] = raw
    if paths != EXPECTED_INPUTS:
        missing = sorted(EXPECTED_INPUTS - paths)
        unexpected = sorted(paths - EXPECTED_INPUTS)
        fail(f"canonical build input inventory mismatch; missing={missing}, unexpected={unexpected}")

    sources = manifest.get("sources")
    if not isinstance(sources, list):
        fail("manifest source registry is missing")
    source_map: dict[str, dict] = {}
    for source in sources:
        if not isinstance(source, dict):
            fail("manifest source entry must be an object")
        pack_id = source.get("pack_id")
        if not isinstance(pack_id, str) or pack_id in source_map:
            fail(f"invalid or duplicate source pack ID: {pack_id!r}")
        source_map[pack_id] = source

    canonical_registry = registry_records()
    expected_ids = set(canonical_registry) - {"reference-only"}
    if set(source_map) != expected_ids:
        fail("distributed source records do not match the canonical content registry")

    allowed_classes = {"original", "srd-derived", "third-party-open"}
    allowed_open_licenses = {
        "CC-BY-4.0", "CC0-1.0", "MIT", "Apache-2.0",
        "BSD-3-Clause", "GPL-3.0-only", "OFL-1.1",
    }
    for pack_id, source in source_map.items():
        canonical = canonical_registry[pack_id]
        for field in (
            "distribution_class", "source_name", "source_version",
            "license", "source_url", "attribution", "scope",
        ):
            registry_field = {
                "distribution_class": "distribution_class",
                "source_name": "source_name",
                "source_version": "source_version",
                "license": "license",
                "source_url": "source_url",
                "attribution": "attribution",
                "scope": "scope",
            }[field]
            if source.get(field) != canonical[registry_field]:
                fail(f"{pack_id} manifest {field} differs from runtime registry")
        if source.get("distribution_class") not in allowed_classes:
            fail(f"{pack_id} has an unsupported distribution class")
        distribution_class = source["distribution_class"]
        if distribution_class == "srd-derived" and source.get("license") != "CC-BY-4.0":
            fail(f"{pack_id} does not retain the SRD CC BY 4.0 license")
        if distribution_class == "third-party-open" and source.get("license") not in allowed_open_licenses:
            fail(f"{pack_id} has an unrecognized open-source license")
        parsed = urlparse(source.get("source_url", ""))
        if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password:
            fail(f"{pack_id} does not provide a valid HTTPS source URL")

        bundle_files = source.get("bundle_files")
        expected_bundle = EXPECTED_BUNDLES[pack_id]
        if not isinstance(bundle_files, list) or len(bundle_files) != len(set(bundle_files)) or set(bundle_files) != set(expected_bundle):
            fail(f"{pack_id} bundle file list differs from the canonical bundle definition")
        digest = hashlib.sha256()
        for relative in bundle_files:
            if relative not in raw_by_path:
                fail(f"{pack_id} bundle references an untracked input: {relative}")
            digest.update(relative.encode("utf-8"))
            digest.update(b"\0")
            digest.update(raw_by_path[relative])
            digest.update(b"\0")
        if source.get("bundle_sha256") != digest.hexdigest():
            fail(f"{pack_id} bundle SHA-256 mismatch")

    contract = manifest.get("import_contract") or {}
    if contract.get("schema") != "solo-realms-content-pack-v1":
        fail("content import schema mismatch")
    if contract.get("checksum_algorithm") != "SHA-256":
        fail("content import checksum algorithm mismatch")
    if contract.get("max_pack_bytes") != MAX_PACK_BYTES:
        fail("content import maximum pack size differs from runtime policy")
    if contract.get("checksum_canonicalization") != (
        "Recursive lexicographic object-key ordering; array order preserved; UTF-8 bytes hashed with SHA-256."
    ):
        fail("content import checksum canonicalization is not documented")
    if contract.get("requires_source_version_license_attribution") is not True:
        fail("content import provenance metadata requirements are missing")
    if contract.get("user_import_requires_rights_attestation") is not True:
        fail("user-import rights attestation requirement is missing")
    if contract.get("executable_content_allowed") is not False:
        fail("executable content is not explicitly disabled")

    print(
        "PASS V35 content provenance: "
        f"{len(file_records)} build inputs, {len(source_map)} distributed sources, "
        "all bundle digests and runtime registry metadata verified"
    )


if __name__ == "__main__":
    try:
        audit()
    except Exception as error:
        print(f"FAIL V35 content provenance: {error}", file=sys.stderr)
        raise SystemExit(1)
