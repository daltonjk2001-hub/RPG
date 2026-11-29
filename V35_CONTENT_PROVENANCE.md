# V35 — Content provenance and import boundary

V35 adds a generated provenance manifest at `V35_CONTENT_PROVENANCE.json` and a copy at `pwa/content-provenance.json`. The canonical builder regenerates both from exact repository input bytes and adds the PWA copy to the service-worker cache digest.

## Distributed-source records

The manifest records source name, version, distribution category, license, attribution, source URL, bundle file list, and SHA-256 bundle digest for the SRD-derived, third-party mirror and original Solo Realms input groups.

The existing `V18_ATTRIBUTION.md` remains the human-readable notice:
- D&D Systems Reference Document 5.2.1 under CC BY 4.0.
- `adkinn/srd-5.2.1` structured data and `webnoodles/dnd-5e24-srd-markdown` reference corpus, as attributed by those repositories.
- Original Solo Realms code and campaign material remain distinct from SRD-derived material; this manifest does not assign them a new license.

## Checksum meaning

The build manifest's per-file hashes cover the exact bytes of the named files in this repository. Its bundle hash covers the ordered relative paths and bytes of those files. It is a repository distribution-input checksum; it is **not** represented as a checksum supplied by Wizards of the Coast or either community mirror.

A user-imported pack is normalized as data, then hashed with SHA-256 over its normalized JSON representation. The persisted pack stores that checksum, source/version/license/attribution metadata and import time.

## Import constraints

The import boundary requires a pack ID, source name, source version, license, attribution and content type. External sources require an HTTPS URL. User-imported content requires an explicit rights attestation. SRD-derived imports retain CC BY 4.0. Executable content, scripts, event handlers, HTML and unsafe record keys are rejected. Reference-only records are never made executable.

The rights checkbox/attestation is a user declaration, not a legal review or verification of ownership. The application cannot independently verify the accuracy of a license, source URL or attribution statement.
