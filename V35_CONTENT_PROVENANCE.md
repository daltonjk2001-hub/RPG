# V35 — Content provenance and import boundary

V35 generates `V35_CONTENT_PROVENANCE.json` at the repository root and an identical copy at `pwa/content-provenance.json`. The canonical build regenerates both from exact repository input bytes and includes the PWA copy in the service-worker cache digest.

## Distributed-source records

The manifest inventories all canonical runtime build inputs, including the modular JavaScript sources, theme CSS, HTML base template and attribution document. It records their relative paths, byte lengths and SHA-256 hashes. The manifest's source records include source name, version, distribution category, license, attribution, scope, source URL, bundle file list and bundle SHA-256.

The generated provenance audit cross-checks every distributed-source record against `SR35_CONTENT_REGISTRY`, checks the canonical build-input inventory, and recomputes every bundle digest from the actual repository bytes. The root and PWA manifests must be byte-identical.

The existing `V18_ATTRIBUTION.md` remains the human-readable notice:
- D&D System Reference Document 5.2.1 under CC BY 4.0.
- `adkinn/srd-5.2.1` structured data and `webnoodles/dnd-5e24-srd-markdown` reference corpus, as attributed by those repositories.
- Original Solo Realms code and campaign material remain distinct from SRD-derived material; this manifest does not assign them a new license.

## Checksum meaning

The build manifest's per-file hashes cover the exact bytes of the named files in this repository. Each bundle hash covers the ordered relative paths and bytes of its listed files. These are repository distribution-input checksums; they are **not** represented as checksums supplied by Wizards of the Coast or either community mirror. The generated runtime has a separate SHA-256 digest covering the complete assembled runtime.

User-imported packs are normalized as data, then hashed using SHA-256 over UTF-8 JSON with object keys recursively sorted. Array order remains significant. This makes equivalent records independent of object-property insertion order while retaining the semantic order of arrays. The checksum is stored with the imported pack and is an integrity check, not a digital signature or proof of publisher origin.

## Import constraints

The import boundary requires a pack ID, source name, source version, license, attribution and content type. External sources require a syntactically valid HTTPS URL without embedded credentials. SRD-derived imports must retain CC BY 4.0; third-party-open imports must declare a recognized license. User-imported content requires an explicit rights attestation.

Packs are limited to 1 MiB of normalized UTF-8 JSON, 1,000 records, bounded nesting, arrays, object fields and string lengths. Record IDs must be unique within a pack. HTML markup, script or code fields, event-handler fields, script URLs, accessor properties and unsafe object keys are rejected. Imported records remain data-only; no uploaded scripts, handlers or HTML are executed. Duplicate pack IDs are rejected atomically.

The rights checkbox/attestation is a user declaration, not a legal review or verification of ownership. The application cannot independently verify the accuracy of a license, source URL, attribution statement or a user's rights claim. A matching checksum does not establish authorship, license compatibility or authenticity.
