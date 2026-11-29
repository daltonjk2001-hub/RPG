#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
node --check source/SR35_DOMAIN_ARCHITECTURE.js
python3 tools/build_v18.py
python3 tools/audit_content_provenance.py
node --check source/solo_realms_v18.js
node --check pwa/sw.js
for suite in multiplayer legacy ui pwa rules_campaign resource reactive reliability systems save_db; do
  node "tests/solo_realms_v18_${suite}_test.cjs"
done
node "tests/solo_realms_v20_gameplay_test.cjs"
node "tests/solo_realms_v21_hardening_test.cjs"
node "tests/solo_realms_v21_stress_test.cjs"
node "tests/solo_realms_v22_data_integrity_test.cjs"
node "tests/solo_realms_v23_director_test.cjs"
node "tests/solo_realms_player_journey_test.cjs"
node "tests/solo_realms_v24_ai_dm_test.mjs"
node "tests/solo_realms_v24_gateway_test.mjs"
node "tests/solo_realms_v25_rules_contract_test.cjs"
node "tests/solo_realms_v27_saving_throw_test.cjs"
node "tests/solo_realms_v28_special_saving_throw_test.cjs"
node "tests/solo_realms_v29_condition_engine_test.cjs"
node "tests/solo_realms_v30_p1_attack_save_repair_test.cjs"
node "tests/solo_realms_v30_p2_attack_save_repair_test.cjs"
node "tests/solo_realms_v31_combat_interactions_test.cjs"
node "tests/solo_realms_v33_action_transactions_test.cjs"
node "tests/solo_realms_v34_typed_commands_test.cjs"
node "tests/solo_realms_v35_resource_reset_test.cjs"
node "tests/solo_realms_v35_domain_architecture_test.cjs"
python3 tools/audit_active_mutations.py --self-test --check
python3 tools/audit_d20_inventory.py --self-test
node "tests/solo_realms_v20_layout_test.cjs"
node "tests/solo_realms_v20_screen_layout_test.cjs"
node "tests/solo_realms_v20_release_integrity_test.cjs"
node - <<'NODE'
const fs=require('node:fs');
const manifest=JSON.parse(fs.readFileSync('pwa/manifest.webmanifest','utf8'));
const main=fs.readFileSync('Solo_Realms_V18_Main.html','utf8');
const pwa=fs.readFileSync('pwa/index.html','utf8');
const sw=fs.readFileSync('pwa/sw.js','utf8');
const scripts=s=>[...s.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1].trim());
if(manifest.short_name!=='Solo Realms V18'||manifest.display!=='standalone')throw Error('Invalid V18 PWA manifest');
if(!sw.includes('solo-realms-systems-v29-'))throw Error('V29 service worker cache namespace missing');
const mainScripts=scripts(main),pwaScripts=scripts(pwa);
if(mainScripts.length!==1||/<script\s+src=/i.test(main))throw Error('Main HTML is not a single self-contained script document');
if(pwaScripts.length!==2||!pwaScripts[1].includes("serviceWorker.register('./sw.js')"))throw Error('PWA app or service-worker registration script missing');
if(mainScripts[0]!==pwaScripts[0])throw Error('Standalone and PWA application scripts differ');
if(!main.includes("const SR12_VERSION = '18.0.0';")||!main.includes("const SR18_VERSION='18.0.0';"))throw Error('Main HTML version markers missing');
if(!pwa.includes('Solo Realms V18')||!pwa.includes('./manifest.webmanifest'))throw Error('PWA HTML identity or manifest link missing');
if(!fs.existsSync('V18_ATTRIBUTION.md'))throw Error('V18 attribution document missing');
const provenance=JSON.parse(fs.readFileSync('V35_CONTENT_PROVENANCE.json','utf8'));
const pwaProvenance=fs.readFileSync('pwa/content-provenance.json','utf8');
const crypto=require('node:crypto');
const sha256=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
if(provenance.schema!=='solo-realms-content-provenance-v1'||provenance.checksum_algorithm!=='SHA-256')throw Error('V35 content provenance schema missing');
if(pwaProvenance!==fs.readFileSync('V35_CONTENT_PROVENANCE.json','utf8'))throw Error('PWA provenance manifest differs from root manifest');
const runtime=fs.readFileSync('source/solo_realms_v18.js');
if(provenance.runtime?.version!=='35.0.0'||provenance.runtime.sha256!==sha256(runtime))throw Error('V35 runtime SHA-256 provenance mismatch');
if(!Array.isArray(provenance.files)||provenance.files.length<10||!Array.isArray(provenance.sources)||provenance.sources.length<4)throw Error('V35 content source inventory incomplete');
for(const file of provenance.files){
 const bytes=fs.readFileSync(file.path);
 if(bytes.length!==file.bytes||sha256(bytes)!==file.sha256)throw Error('V35 source provenance mismatch: '+file.path);
}
if(!provenance.sources.some(source=>source.pack_id==='dnd-srd-5.2.1'&&source.license==='CC-BY-4.0')||
 !provenance.sources.some(source=>source.pack_id==='solo-realms-original'))throw Error('V35 source classifications missing');
if(provenance.import_contract?.executable_content_allowed!==false||provenance.import_contract?.user_import_requires_rights_attestation!==true)throw Error('V35 safe content import contract missing');
if(fs.readFileSync('README.md','utf8').includes('V14_ATTRIBUTION.md'))throw Error('README contains stale attribution path');
for(const [file,w] of [['pwa/icons/icon-192.png',192],['pwa/icons/icon-512.png',512]]){const b=fs.readFileSync(file);if(b.readUInt32BE(16)!==w||b.readUInt32BE(20)!==w)throw Error(`Invalid PWA icon: ${file}`);}
console.log('PASS V18 build outputs, identical app runtime, PWA manifest, service worker, icons and attribution references');
NODE
