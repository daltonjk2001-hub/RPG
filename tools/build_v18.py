#!/usr/bin/env python3
"""Rebuild the Solo Realms V18 standalone and PWA files from packaged sources.

The canonical V17 HTML shell is intentionally kept in build-inputs/ as the immutable
base template. The game runtime is assembled from source/ and injected into
that shell, so rebuilding never depends on a previously generated V18 file.
"""
from __future__ import annotations

import hashlib
import json
import re
from pathlib import Path
import shutil
import sys
import subprocess

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "source" / "solo_realms_v17.js"
LAYER = ROOT / "source" / "SR18_SYSTEMS_LAYER.js"
STUDIO = ROOT / "source" / "SR19_DIRECTOR_STUDIO.js"
BEHAVIOR = ROOT / "source" / "SR19_REACTIVE_WORLD.js"
GAMEPLAY = ROOT / "source" / "SR20_GAMEPLAY_ENGINE.js"
SCREEN_LAYOUT = ROOT / "source" / "SR20_SCREEN_LAYOUT.js"
PLAYTEST_HARDENING = ROOT / "source" / "SR21_PLAYTEST_HARDENING.js"
DIRECTOR = ROOT / "source" / "SR23_DUNGEON_MASTER.js"
CUSTOM_AI_DM = ROOT / "source" / "SR24_CUSTOM_AI_DM.js"
RULES_CONTRACT = ROOT / "source" / "SR25_RULES_CONTRACT.js"
CONDITION_ENGINE = ROOT / "source" / "SR29_CONDITION_ENGINE.js"
GRAPPLE_GAMEPLAY = ROOT / "source" / "SR29_GRAPPLE_GAMEPLAY.js"
DEATH_SAVES = ROOT / "source" / "SR29_DEATH_SAVES.js"
ATTACK_SAVE_REPAIR = ROOT / "source" / "SR30_ATTACK_SAVE_REPAIR.js"
COMBAT_INTERACTIONS = ROOT / "source" / "SR31_COMBAT_INTERACTIONS.js"
ACTION_TRANSACTIONS = ROOT / "source" / "SR33_ACTION_TRANSACTIONS.js"
TYPED_COMMANDS = ROOT / "source" / "SR34_TYPED_COMMANDS.js"
DOMAIN_ARCHITECTURE = ROOT / "source" / "SR35_DOMAIN_ARCHITECTURE.js"
D20_INVENTORY = ROOT / "tools" / "audit_d20_inventory.py"
ACTIVE_MUTATION_AUDIT = ROOT / "tools" / "audit_active_mutations.py"
ATTRIBUTION = ROOT / "V18_ATTRIBUTION.md"
CONTENT_PROVENANCE = ROOT / "V35_CONTENT_PROVENANCE.json"
PWA_CONTENT_PROVENANCE = ROOT / "pwa" / "content-provenance.json"
SAVE_GUARD = ROOT / "source" / "SR22_SAVE_GUARD.js"
LEGACY_LEDGER = ROOT / "source" / "SR22_LEGACY_LEDGER.js"
THEME_CSS = ROOT / "source" / "SR20_UI_THEME.css"
BASE_HTML = ROOT / "build-inputs" / "Solo_Realms_V17_Main.html"
MAIN_HTML = ROOT / "Solo_Realms_V18_Main.html"
PWA_DIR = ROOT / "pwa"
PWA_HTML = PWA_DIR / "index.html"
DOCS_DIR = ROOT / "docs"
MANIFEST = ROOT / "pwa" / "manifest.webmanifest"
SERVICE_WORKER = ROOT / "pwa" / "sw.js"

SCRIPT_PATTERN = re.compile(r"<script\b[^>]*>[\s\S]*?</script>", re.IGNORECASE)


def require_file(path: Path) -> None:
    if not path.is_file():
        raise SystemExit(f"Required build input is missing: {path.relative_to(ROOT)}")


def inject_single_app_script(template: str, combined: str, label: str) -> str:
    matches = list(SCRIPT_PATTERN.finditer(template))
    if len(matches) != 1:
        raise SystemExit(
            f"Expected exactly one script in the {label} HTML template; found {len(matches)}."
        )
    return SCRIPT_PATTERN.sub(lambda _match: "<script>\n" + combined + "\n</script>", template, count=1)


def inject_ui_theme(template: str, css: str) -> str:
    if 'id="sr20-ui-theme"' in template:
        raise SystemExit("UI theme is already present in the HTML template.")
    if "</head>" not in template.lower():
        raise SystemExit("Could not inject UI theme: closing </head> not found.")
    style = '\n<style id="sr20-ui-theme">\n' + css.rstrip() + "\n</style>\n"
    match = re.search(r"</head>", template, re.IGNORECASE)
    return template[:match.start()] + style + template[match.start():]


def build_runtime() -> str:
    base = SRC.read_text(encoding="utf-8")
    # V30 P2 — hero-save requests use one options contract end-to-end.
    # The legacy function remains the d20/bonus producer, but it now honors
    # explicit mode, DC, and auto-fail fields instead of silently discarding them.
    hero_save_signature = "function sr133HeroSave(c,ability,player,attacker){"
    if base.count(hero_save_signature) != 1:
        raise SystemExit("Expected one legacy hero-save producer for the V30 P2 options contract.")
    base = base.replace(hero_save_signature, "function sr133HeroSave(c,ability,player,attacker,options={}){", 1)
    hero_save_modes = """  let advantage=abilityKey==='DEX'&&!!c?.dodging&&Number(c?.speed??c?.movement??30)!==0;
  let disadvantage=abilityKey==='DEX'&&sr11Has(c,'restrained');
  if(advantage&&disadvantage){advantage=false;disadvantage=false;}"""
    if base.count(hero_save_modes) != 1:
        raise SystemExit("Expected one legacy hero-save Advantage/Disadvantage block.")
    base = base.replace(hero_save_modes, """  const requestedMode=String(options?.mode||'').toLowerCase();
  let advantage=abilityKey==='DEX'&&!!c?.dodging&&Number(c?.speed??c?.movement??30)!==0;
  let disadvantage=abilityKey==='DEX'&&sr11Has(c,'restrained');
  if(requestedMode==='advantage'){advantage=true;disadvantage=false;}
  else if(requestedMode==='disadvantage'){advantage=false;disadvantage=true;}
  else if(requestedMode==='normal'){advantage=false;disadvantage=false;}
  else{advantage=advantage||options?.advantage===true;disadvantage=disadvantage||options?.disadvantage===true;if(advantage&&disadvantage){advantage=false;disadvantage=false;}}""", 1)
    old_hero_auto_fail = "autoFail=(abilityKey==='STR'||abilityKey==='DEX')&&(sr11Has(c,'paralyzed')||sr11Has(c,'unconscious'));"
    if base.count(old_hero_auto_fail) != 1:
        raise SystemExit("Expected one legacy hero-save auto-fail expression.")
    base = base.replace(old_hero_auto_fail, "autoFail=options?.autoFail===true||((abilityKey==='STR'||abilityKey==='DEX')&&(sr11Has(c,'paralyzed')||sr11Has(c,'unconscious')));", 1)
    old_hero_dc = "dc=Number(attacker?.saveDC)||0;"
    if base.count(old_hero_dc) != 1:
        raise SystemExit("Expected one legacy hero-save DC expression.")
    base = base.replace(old_hero_dc, "dc=Number(options?.dc??options?.saveDC??attacker?.saveDC)||0;", 1)


    # Long-casting recovery spells must select an explicitly chosen remote
    # campaign member even outside tactical multiplayer combat.
    multiplayer_ally_target = "const targetPlayer=allyId&&isMP?state.campaign.multiplayer.players.find(p=>p.id===allyId):player;"
    if base.count(multiplayer_ally_target) != 1:
        raise SystemExit("Expected one SRD52 explicit multiplayer spell target selector.")
    base = base.replace(
        multiplayer_ally_target,
        "const targetPlayer=allyId?(state.campaign?.multiplayer?.players||[]).find(p=>String(p?.id)===String(allyId))||player:player;",
    )
    # Keep V13 downed-damage regressions diagnostically useful when a lifecycle
    # adapter changes their result; this is test output only, not runtime behavior.
    v13_critical_damage_test = "ok('V13.2 critical damage to a downed hero causes two death-save failures',testHero.character.deathFailure===2);"
    if base.count(v13_critical_damage_test) != 1:
        raise SystemExit("Expected one V13 downed critical damage assertion.")
    base = base.replace(v13_critical_damage_test, "ok('V13.2 critical damage to a downed hero causes two death-save failures',testHero.character.deathFailure===2,JSON.stringify({failures:testHero.character.deathFailure,mpDead:testHero.character.mpDead,mpDowned:testHero.character.mpDowned,sourceCritical:killer.lastAttackCritical}));")
    v13_fallback_test = "const fallbackTarget=sr12EnemyTarget({pos:{x:2,y:2}});ok('V13.2 enemy selects a downed hero only when no standing heroes remain',fallbackTarget?.id==='death-test');"
    if base.count(v13_fallback_test) != 1:
        raise SystemExit("Expected one V13 downed-target selection assertion.")
    base = base.replace(v13_fallback_test, "const fallbackTarget=sr12EnemyTarget({pos:{x:2,y:2}});ok('V13.2 enemy selects a downed hero only when no standing heroes remain',fallbackTarget?.id==='death-test',JSON.stringify({target:fallbackTarget?.id,players:sr12AllHeroPositions().map(h=>({id:h.id,pos:h.pos,hp:h.player.character.hp,downed:h.player.character.mpDowned,dead:h.player.character.mpDead,connected:h.player.connected}))}));")
    v13_enemy_critical_test = "ok('V13.2 melee attack against an unconscious target has Advantage and is a critical hit',testHero.character.deathFailure===2&&killer2._sr29LastAttackAdvantage===true&&killer2._sr29LastAttackCritical===true&&!killer2.lastAttackCritical&&!killer2._sr29AttackCriticalPending);"
    if base.count(v13_enemy_critical_test) != 1:
        raise SystemExit("Expected one V13 downed monster critical assertion.")
    base = base.replace(v13_enemy_critical_test, "ok('V13.2 melee attack against an unconscious target has Advantage and is a critical hit',testHero.character.deathFailure===2&&killer2._sr29LastAttackAdvantage===true&&killer2._sr29LastAttackCritical===true&&!killer2.lastAttackCritical&&!killer2._sr29AttackCriticalPending,JSON.stringify({failures:testHero.character.deathFailure,advantage:killer2._sr29LastAttackAdvantage,critical:killer2._sr29LastAttackCritical,marker:killer2._sr29AttackCriticalPending,enemyPos:killer2.pos}));")
    layer = LAYER.read_text(encoding="utf-8").rstrip()
    studio = STUDIO.read_text(encoding="utf-8").rstrip()
    behavior = BEHAVIOR.read_text(encoding="utf-8").rstrip()
    gameplay = GAMEPLAY.read_text(encoding="utf-8").rstrip()
    screen_layout = SCREEN_LAYOUT.read_text(encoding="utf-8").rstrip()
    playtest_hardening = PLAYTEST_HARDENING.read_text(encoding="utf-8").rstrip()
    director = DIRECTOR.read_text(encoding="utf-8").rstrip()
    custom_ai_dm = CUSTOM_AI_DM.read_text(encoding="utf-8").rstrip()
    rules_contract = RULES_CONTRACT.read_text(encoding="utf-8").rstrip()
    condition_engine = CONDITION_ENGINE.read_text(encoding="utf-8").rstrip()
    grapple_gameplay = GRAPPLE_GAMEPLAY.read_text(encoding="utf-8").rstrip()
    death_saves = DEATH_SAVES.read_text(encoding="utf-8").rstrip()
    attack_save_repair = ATTACK_SAVE_REPAIR.read_text(encoding="utf-8").rstrip()
    combat_interactions = COMBAT_INTERACTIONS.read_text(encoding="utf-8").rstrip()
    action_transactions = ACTION_TRANSACTIONS.read_text(encoding="utf-8").rstrip()
    typed_commands = TYPED_COMMANDS.read_text(encoding="utf-8").rstrip()
    domain_architecture = DOMAIN_ARCHITECTURE.read_text(encoding="utf-8").rstrip()
    save_guard = SAVE_GUARD.read_text(encoding="utf-8").rstrip()
    legacy_ledger = LEGACY_LEDGER.read_text(encoding="utf-8").rstrip()

    if not base.rstrip().endswith("})();"):
        raise SystemExit("Unexpected V17 IIFE wrapper; refusing unsafe concatenation.")

    # Remove only the final wrapper close so the additive systems layer remains
    # inside the same application scope.
    base = base.rstrip()[:-5].rstrip() + "\n\n"
    # V31 weapon range profile must exist before legacy startup self-tests invoke multiplayer attacks.
    v31_weapon_profile_prelude = r"""const SR31_EARLY_RANGED_WEAPONS=Object.freeze({
  Longbow:[150,600],Stormbow:[150,600],Shortbow:[80,320],
  LightCrossbow:[80,320],CrossbowLight:[80,320],
  HeavyCrossbow:[100,400],CrossbowHeavy:[100,400],
  HandCrossbow:[30,120],CrossbowHand:[30,120],
  Sling:[30,120],Dart:[20,60],Blowgun:[25,100],Net:[5,15],
  Musket:[40,120],Pistol:[30,90]
});
const SR31_EARLY_THROWN_WEAPONS=Object.freeze({
  Dagger:[20,60],Handaxe:[20,60],Javelin:[30,120],
  Spear:[20,60],Trident:[20,60],LightHammer:[20,60]
});
const SR31_EARLY_REACH_WEAPONS=new Set(['Glaive','Halberd','Pike','Whip','Lance']);
function sr31WeaponName(actor){
  const value=actor?.weapon??actor?.equipment?.weapon??actor?.equipment?.mainHand??'';
  if(value&&typeof value==='object')return String(value.name??value.item??value.id??'');
  return String(value||'');
}
function sr31WeaponProfile(actor,distance=0){
  const name=sr31WeaponName(actor),weapon=WEAPONS?.[name]||{},item=actor?.equipment?.mainHand&&typeof actor.equipment.mainHand==='object'?actor.equipment.mainHand:{};
  const props=[weapon.properties,item.properties].flatMap(value=>Array.isArray(value)?value:(value?[value]:[])).map(value=>String(value).toLowerCase()).join(' ');
  const rangeValue=weapon.range??weapon.normalRange??item.range??item.normalRange??'';
  let normal=0,long=0;
  if(typeof rangeValue==='number')normal=rangeValue;
  else{
    const match=String(rangeValue||'').match(/(\d+)\s*(?:\/\s*(\d+))?/);
    if(match){normal=Number(match[1]);long=Number(match[2]||0);}
  }
  const staticRanged=SR31_EARLY_RANGED_WEAPONS[name];
  const thrown=!!SR31_EARLY_THROWN_WEAPONS[name]||/\bthrown\b/.test(props);
  const thrownRange=SR31_EARLY_THROWN_WEAPONS[name];
  const isAlwaysRanged=!!staticRanged||/^(ranged|ammunition)$/.test(String(weapon.category||weapon.type||item.category||'').toLowerCase())&&!thrown;
  if(staticRanged){normal=staticRanged[0];long=staticRanged[1];}
  if(thrown&&distance>5&&!isAlwaysRanged){
    const r=thrownRange||[normal||20,long||60];normal=r[0];long=r[1];
  }
  const reach=Number(weapon.reach??item.reach)||((SR31_EARLY_REACH_WEAPONS.has(name)||/\breach\b/.test(props))?10:5);
  const ranged=isAlwaysRanged||(thrown&&distance>5);
  if(ranged){normal=Math.max(1,normal||60);long=Math.max(normal,long||normal);}
  const maximum=ranged?long:reach;
  return {name,ranged,thrown,normalRange:ranged?normal:0,longRange:ranged?long:0,reach,maximum,inRange:Number(distance)<=maximum};
}"""
    if base.count("(()=>{\n'use strict';\n") != 1:
        raise SystemExit("Expected one V17 application-scope opening for the V31 range-profile prelude.")
    base = base.replace("(()=>{\n'use strict';\n", "(()=>{\n'use strict';\n" + v31_weapon_profile_prelude + "\n", 1)


    # V29: retain each condition application independently and expire it through
    # the canonical per-instance engine at the round boundary.
    legacy_expiry = "if(e.conditions?.length)e.conditions=e.conditions.filter(x=>{if(typeof x==='string')return false;if(Number.isFinite(x.duration)){x.duration--;return x.duration>0;}return true;});"
    if base.count(legacy_expiry) != 1:
        raise SystemExit("Expected exactly one legacy round-end condition expiry block; inspect V10 before migrating.")
    base = base.replace(legacy_expiry, "if(e.conditions?.length)sr29Tick(e,{phase:'round',cycle:b.round});")

    # Long rests reduce Exhaustion once, not once in each stacked legacy wrapper;
    # they do not silently erase every condition instance.
    legacy_exhaustion_rest = "c.exhaustion=Math.max(0,c.exhaustion-1);"
    if base.count(legacy_exhaustion_rest) != 3:
        raise SystemExit("Expected one cleanse and two legacy Long Rest Exhaustion decrements; inspect before patching.")
    base = base.replace(legacy_exhaustion_rest, "c.exhaustion=Math.max(0,c.exhaustion-1);", 1)
    base = base.replace(legacy_exhaustion_rest, "/* V29: Exhaustion is reduced once by the final Long Rest adapter. */", 2)
    long_rest_condition = "c.featureUses=c.featureMax;c.conditions=[];c.tempHP=0;c.deathSaves=0;"
    if base.count(long_rest_condition) != 2:
        raise SystemExit("Expected two legacy base Long Rest condition clears.")
    base = base.replace(long_rest_condition, long_rest_condition.replace("c.conditions=[];", ""))
    v7_long_rest_condition = "sr7RecalcSlots(c,true);c.conditions=[];c.concentration=null;"
    if base.count(v7_long_rest_condition) != 1:
        raise SystemExit("Expected one V7 Long Rest condition clear.")
    base = base.replace(v7_long_rest_condition, v7_long_rest_condition.replace("c.conditions=[];", ""))

    # Correct direct initiative enemy attack modifiers for Exhaustion.
    enemy_attack_bonus = "r+(Number(e.attack)||0)"
    if base.count(enemy_attack_bonus) != 2:
        raise SystemExit("Expected two direct enemy attack totals in the initiative combat adapter.")
    base = base.replace(enemy_attack_bonus, "r+(Number(e.attack)||0)-2*(Number(e.exhaustion)||0)")

    # Unconscious implies Prone, but that derived state is not itself the Rogue
    # Sneak Attack trigger. Use actual attack Advantage (or an adjacent ally).
    sneak_prone = "||sr11Has(e,'prone')||c.hidden"
    if base.count(sneak_prone) != 2:
        raise SystemExit("Expected two legacy Rogue Sneak Attack prone shortcuts.")
    base = base.replace(sneak_prone, "||roll.adv||c.hidden")

    # The V13.7 Rogue regression now includes Sneak Attack because an Unconscious
    # target grants Advantage; keep its expected damage aligned with the 2024 rule.
    old_unconscious_rogue_assertion = "damageBefore===20&&sleeping.hp===12"
    if base.count(old_unconscious_rogue_assertion) != 1:
        raise SystemExit("Expected one legacy Unconscious Rogue attack assertion.")
    base = base.replace(old_unconscious_rogue_assertion, "damageBefore===20&&sleeping.hp===2&&state.log.some(x=>/critical hit/.test(x.msg))&&state.log.some(x=>/Sneak Attack adds critical extra damage/.test(x.msg))")

    # V10 initiative must skip Petrified actors as well as other incapacitating conditions.
    enemy_skip = "['stunned','paralyzed','unconscious','incapacitated']"
    if base.count(enemy_skip) != 1:
        raise SystemExit("Expected one legacy initiative incapacitation list.")
    base = base.replace(enemy_skip, "['stunned','paralyzed','petrified','unconscious','incapacitated']")

    # V7 extra critical die is additional only when the melee attacker is within 5 ft;
    # natural 20 already adds its extra die in the adjacent branch.
    old_critical = "if(sr7HasCondition(c,'paralyzed')||sr7HasCondition(c,'unconscious'))damage+=rollDice(e.damage||'1d6');"
    if base.count(old_critical) != 1:
        raise SystemExit("Expected one V7 condition-based critical-damage expression.")
    base = base.replace(old_critical, "if(d20!==20&&(Number(e.distance)||5)<=5&&sr29CriticalOnHit(c,{hit:true,distance:Number(e.distance)||5}))damage+=rollDice(e.damage||'1d6');")

    # V11 grid attack criticals also include the 2024 paralyzed/unconscious close-melee rule.
    old_grid_critical = "if(roll.r===20||(automaticCritical&&hit))dmg+=rollDice(w.damage);"
    if base.count(old_grid_critical) != 1:
        raise SystemExit("Expected one V11 grid-attack critical-damage expression.")
    base = base.replace(old_grid_critical, "const criticalDice=sr18CriticalExtraDice(w.damage);if(critical&&criticalDice)dmg+=rollDice(criticalDice);")

    # The player-facing grid Attack action also uses an earlier automatic-critical
    # shortcut. Route it through the 2024 condition helper so Paralyzed as well as
    # Unconscious targets are covered, including ranged attack rolls from within 5 ft.
    old_player_automatic_critical = "automaticCritical=!ranged&&dist<=5&&sr11Has(e,'unconscious')"
    if base.count(old_player_automatic_critical) != 1:
        raise SystemExit("Expected one player grid automatic-critical expression.")
    base = base.replace(
        old_player_automatic_critical,
        "automaticCritical=sr29CriticalOnHit(e,{hit:true,distance:dist})",
    )

    # Route both solo spell-damage call sites through the typed-damage helper.
    old_damage = "(e.hp=Math.max(0,e.hp-amount),amount)"
    damage_count = base.count(old_damage)
    if damage_count != 2:
        raise SystemExit(
            f"Expected exactly two V17 spell-damage bypasses, found {damage_count}; inspect before patching."
        )
    base = base.replace(
        old_damage,
        "sr12ApplyDamage(e,amount,effect.type||sp.damageType||'force')",
    )

    # Route the retained V17/V11/V12 attack-vs-AC call sites through the V25
    # typed attack resolver. The legacy roll function still owns condition,
    # advantage/disadvantage and feature bonuses; this adapter owns the final
    # hit/critical/miss rule against the already computed AC.
    # The multiplayer enemy-turn attack is a separate active V17 path. Patch it
    # before the general V25 attack-check inventory so the exact-count migration
    # remains explicit and its downed-target critical marker is carried to damage.
    mp_enemy_attack_raw = "const roll=sr11RollAttack(base+(pack?2:0),enemy,c,true),cover=sr11Cover(target.pos,enemy.pos),ac=sr4WithCharRead(player,computeAC)+(c.buffRounds>0?2:0)+cover,hit=roll.r===20||(roll.r!==1&&roll.total>=ac);"
    if base.count(mp_enemy_attack_raw) != 1:
        raise SystemExit("Expected one raw multiplayer enemy attack resolver.")
    base = base.replace(
        mp_enemy_attack_raw,
        "const roll=sr11RollAttack(base+(pack?2:0),enemy,c,true),cover=sr11Cover(target.pos,enemy.pos),ac=sr4WithCharRead(player,computeAC)+(c.buffRounds>0?2:0)+cover,hit=sr25AttackSuccess(roll,ac),critical=roll.r===20||(hit&&sr29CriticalOnHit(c,{hit,distance}));enemy._sr29LastAttackAdvantage=roll.adv===true;enemy._sr29LastAttackCritical=critical;",
    )

    # Do not consume the hero Action until the active V11 attack has passed
    # target, weapon-range, melee-reach, and line-of-sight validation.
    grid_attack_action_commit = "state.character.actionSpent=true;sr11HeroAttack();"
    if base.count(grid_attack_action_commit) != 1:
        raise SystemExit("Expected one Action commit in the active V11 grid attack wrapper.")
    base = base.replace(grid_attack_action_commit, "sr11HeroAttack();")
    grid_attack_validation = "if(!sr11HasLOS(b.heroPos,e.pos)){toast('A solid obstacle blocks line of sight.');return;}const ability="
    if base.count(grid_attack_validation) != 1:
        raise SystemExit("Expected one active V11 attack line-of-sight validation point.")
    base = base.replace(
        grid_attack_validation,
        "if(!sr11HasLOS(b.heroPos,e.pos)){toast('A solid obstacle blocks line of sight.');return;}c.actionSpent=true;const ability=",
    )

    # Bring the active V11/V13.7 attack-mode wrapper into condition parity
    # with V29. Keep its Dodge, invisibility, ranged-threat, outline and Bardic
    # Inspiration integrations, while adding source-aware Frightened and the
    # 2024 Petrified target Advantage.
    frightened_attack_condition = "if(actorConditions.some(x=>['poisoned','restrained','blinded','prone'].includes(x)))dis=true;"
    if base.count(frightened_attack_condition) != 1:
        raise SystemExit("Expected one active V13.7 attacker condition modifier line.")
    base = base.replace(
        frightened_attack_condition,
        frightened_attack_condition + "if(actorConditions.includes('frightened')&&sr29FrightSourceVisible(actor,{}))dis=true;",
    )
    petrified_target_condition = "if(targetConditions.some(x=>['restrained','stunned','paralyzed','unconscious'].includes(x)))adv=true;"
    if base.count(petrified_target_condition) != 1:
        raise SystemExit("Expected one active V13.7 target Advantage condition line.")
    base = base.replace(
        petrified_target_condition,
        "if(targetConditions.some(x=>['restrained','stunned','paralyzed','petrified','unconscious'].includes(x)))adv=true;",
    )

    prone_target_attack_distance = "if(targetConditions.includes('prone')){if(melee)adv=true;else dis=true;}"
    prone_target_attack_replacement = """if(targetConditions.includes('prone')){const participants=typeof sr29CombatParticipants==='function'?sr29CombatParticipants(state):[],actorPosition=participants.find(row=>row.actor===actor)?.pos||null,targetPosition=participants.find(row=>row.actor===target)?.pos||null,actualDistance=actorPosition&&targetPosition&&typeof sr29DistanceBetween==='function'?sr29DistanceBetween(actorPosition,targetPosition):null,withinFive=Number.isFinite(actualDistance)?actualDistance<=5:melee;if(withinFive)adv=true;else dis=true;}"""
    if base.count(prone_target_attack_distance) != 1:
        raise SystemExit("Expected one active V13.7 Prone target distance rule.")
    base = base.replace(prone_target_attack_distance, prone_target_attack_replacement)

    # V31 — make the active weapon paths use one modifier decision before rolling.
    # Help is target-specific and consumed by the first ally (never its helper).
    v31_modifier_block = """  // A nearby, capable hostile creature makes ranged weapon and ranged spell attacks harder.
  if(!melee&&state.combat?.mp){
    const owner=(state.campaign?.multiplayer?.players||[]).find(p=>p.character===actor);
    if(owner){
      const pos=sr12PlayerPos(owner.id),threat=state.combat.enemies?.some(e=>e.hp>0&&sr12Distance(e.pos,pos)<=5&&!sr13HasCondition(e,'incapacitated')&&!sr13HasCondition(e,'stunned')&&!sr13HasCondition(e,'paralyzed')&&!sr13HasCondition(e,'unconscious')&&!sr13HasCondition(e,'blinded')&&!e.invisible);
      if(threat)dis=true;
    }
  }"""
    if base.count(v31_modifier_block) != 1:
        raise SystemExit("Expected the one active V13.7 ranged-threat modifier block.")
    base = base.replace(v31_modifier_block, """  // V31 combines Advantage and Disadvantage sources before rolling.
  if(actor?.vexTarget===target?.name&&actor?.vexAdvantage)adv=true;
  if(globalThis.__SR31_FORCE_HELP_ADVANTAGE===true)adv=true;
  if(typeof sr18ActiveEffect==='function'&&sr18ActiveEffect(actor).some(effect=>effect.attackAdvantage))adv=true;
  if(actor?.sapRounds>0||actor?.attackMode==='disadvantage')dis=true;
  if(!melee&&actor?._sr31ThreatenedRanged===true)dis=true;
  if(!melee&&actor?._sr31LongRangeAttack===true)dis=true;""")
    v31_vex_roll_tail = """  if(adv&&dis){adv=false;dis=false;}
  const r1=die(20),r2=(adv||dis)?die(20):r1,r=adv?Math.max(r1,r2):dis?Math.min(r1,r2):r1;
  return {r,r1,r2,adv,dis,total:r+base};"""
    if base.count(v31_vex_roll_tail) != 1:
        raise SystemExit("Expected the active V13.7 single d20 roll return.")
    base = base.replace(v31_vex_roll_tail, """  if(adv&&dis){adv=false;dis=false;}
  const r1=die(20),r2=(adv||dis)?die(20):r1,r=adv?Math.max(r1,r2):dis?Math.min(r1,r2):r1;
  const vexConsumed=actor?.vexTarget===target?.name&&actor?.vexAdvantage;
  if(vexConsumed){actor.vexAdvantage=false;delete actor.vexTarget;delete actor.vexExpiresRound;}
  return {r,r1,r2,adv,dis,total:r+base};""")

    # Solo weapon attacks: use normal/long range and weapon reach, not one collapsed range.
    old_solo_weapon_gate = (
        "const w=WEAPONS[c.weapon]||WEAPONS.Dagger,range=sr9WeaponRange(),dist=sr9Dist(b.heroPos,e.pos),ranged=range>5;"
        "if(dist>range){toast(" + chr(96) + "Target is " + chr(36) + "{dist} ft away; your weapon reaches " + chr(36) + "{range} ft." + chr(96) + ");return;}"
        "if(!ranged&&dist>5){toast('Move adjacent to make a melee attack.');return;}"
    )
    if base.count(old_solo_weapon_gate) != 1:
        raise SystemExit("Expected one active solo V11 weapon range gate.")
    base = base.replace(old_solo_weapon_gate,
        "const w=WEAPONS[c.weapon]||WEAPONS.Dagger,dist=sr9Dist(b.heroPos,e.pos),profile=sr31WeaponProfile(c,dist),ranged=profile.ranged,range=profile.maximum;"
        "if(!profile.inRange){toast('Target is '+dist+' ft away; your weapon reaches '+range+' ft.');return;}"
    )
    solo_roll_begin = "const ability=ranged?'DEX':(w.finesse&&mod(c.stats.DEX)>mod(c.stats.STR)?'DEX':'STR'),bonus=mod(c.stats[ability])+profBonus()+(w.bonus||0)+(c.attackBuff||0),threatened=ranged&&sr9Living().some(x=>sr9Dist(x.pos,b.heroPos)<=5),roll=sr11RollAttack(bonus,c,e,!ranged);"
    solo_roll_end = "const cover=sr11Cover(e.pos,b.heroPos)"
    if base.count(solo_roll_begin) != 1 or base.count(solo_roll_end) != 1:
        raise SystemExit("Expected one active solo V11 attack roll and cover calculation.")
    base = base.replace(solo_roll_begin + "if(threatened&&!roll.dis){if(roll.adv){roll.r=die(20);roll.r1=roll.r;roll.r2=roll.r;roll.total=roll.r+bonus;roll.adv=false;}else{const r2=die(20),r=Math.min(roll.r,r2);roll.r2=r2;roll.r=r;roll.total=r+bonus;roll.dis=true;}}"+solo_roll_end,
        "const ability=ranged?'DEX':(w.finesse&&mod(c.stats.DEX)>mod(c.stats.STR)?'DEX':'STR'),bonus=mod(c.stats[ability])+profBonus()+(w.bonus||0)+(c.attackBuff||0);"
        "c._sr31RangedWeaponAttack=ranged;c._sr31LongRangeAttack=ranged&&dist>profile.normalRange;let roll;"
        "try{roll=sr11RollAttack(bonus,c,e,!ranged);}finally{delete c._sr31RangedWeaponAttack;delete c._sr31LongRangeAttack;}"
        + solo_roll_end
    )

    # Multiplayer weapons use the same profile. Help and nearby-threat modifiers
    # are no longer applied after the d20 has already been selected.
    mp_weapon_gate = (
        "const w=WEAPONS[c.weapon]||WEAPONS.Dagger,dist=sr12Distance(sr12PlayerPos(player.id),e.pos),longWeapons=['Longbow','Shortbow','LightCrossbow','HeavyCrossbow'];"
        "const ranged=longWeapons.includes(c.weapon)||(dist>5&&sr9WeaponRange()>5),range=ranged?sr9WeaponRange():5;"
        "\n  if(dist>range){toast(" + chr(96) + "Target is " + chr(36) + "{dist} ft away; this attack reaches " + chr(36) + "{range} ft." + chr(96) + ");return false;}"
    )
    if base.count(mp_weapon_gate) != 1:
        raise SystemExit("Expected one active multiplayer weapon range gate.")
    base = base.replace(mp_weapon_gate,
        "const w=WEAPONS[c.weapon]||WEAPONS.Dagger,dist=sr12Distance(sr12PlayerPos(player.id),e.pos),profile=sr31WeaponProfile(c,dist),ranged=profile.ranged,range=profile.maximum;"
        "if(!profile.inRange){toast('Target is '+dist+' ft away; this attack reaches '+range+' ft.');return false;}"
    )
    mp_roll_begin = "const ability=ranged?'DEX':(w.finesse&&mod(c.stats.DEX)>mod(c.stats.STR)?'DEX':'STR'),bonus=mod(c.stats[ability])+profBonus()+(w.bonus||0)+(c.attackBuff||0),threatened=ranged&&state.combat.enemies.some(x=>x.hp>0&&sr12Distance(x.pos,sr12PlayerPos(player.id))<=5),automaticCritical=sr29CriticalOnHit(e,{hit:true,distance:dist});"
    mp_roll_end = "const cover=sr11Cover(e.pos,sr12PlayerPos(player.id))"
    mp_old_postroll = """  let roll=sr11RollAttack(bonus,c,e,!ranged);
  if(b.helpedTarget===e.name){const second=die(20);if(roll.dis){roll={...roll,r:roll.r,total:roll.total,adv:false,dis:true};}else{roll={...roll,r:Math.max(roll.r,second),r2:second,total:Math.max(roll.r,second)+bonus,adv:true,dis:false};}delete b.helpedTarget;delete b.helpedBy;}
  if(threatened&&!roll.dis){const second=die(20),a=roll.r,r=Math.min(a,second);roll={...roll,r,r2:second,total:r+bonus,adv:false,dis:true};}
  """
    if base.count(mp_roll_begin) != 1 or base.count(mp_roll_end) != 1 or base.count(mp_old_postroll) != 1:
        raise SystemExit("Expected one active multiplayer attack modifier block.")
    base = base.replace(mp_roll_begin + "\n" + mp_old_postroll + mp_roll_end,
        "const ability=ranged?'DEX':(w.finesse&&mod(c.stats.DEX)>mod(c.stats.STR)?'DEX':'STR'),bonus=mod(c.stats[ability])+profBonus()+(w.bonus||0)+(c.attackBuff||0),automaticCritical=sr29CriticalOnHit(e,{hit:true,distance:dist});\n"
        "  c._sr31RangedWeaponAttack=ranged;c._sr31LongRangeAttack=ranged&&dist>profile.normalRange;let roll;try{roll=sr11RollAttack(bonus,c,e,!ranged);}finally{delete c._sr31RangedWeaponAttack;delete c._sr31LongRangeAttack;}\n  "
        + mp_roll_end
    )

    attack_checks = [
        ("roll.r===20||(roll.r!==1&&roll.total>=ac)", "sr25AttackSuccess(roll,ac)", 3),
        ("roll.r===20||(roll.r!==1&&roll.total>=e.ac)", "sr25AttackSuccess(roll,e.ac)", 2),
        ("r.r===20||(r.r!==1&&r.total>=ac)", "sr25AttackSuccess(r,ac)", 3),
        ("r.r===20||(r.r!==1&&r.total>=e.ac)", "sr25AttackSuccess(r,e.ac)", 3),
        ("r.r!==1&&(r.r===20||r.total>=e.ac)", "sr25AttackSuccess(r,e.ac)", 1),
    ]
    for old_check, new_check, expected_count in attack_checks:
        actual_count = base.count(old_check)
        if actual_count != expected_count:
            raise SystemExit(
                f"Expected {expected_count} legacy attack checks for {old_check!r}, "
                f"found {actual_count}; inspect V17 call sites before rebuilding."
            )
        base = base.replace(old_check, new_check)

    # Legacy multiplayer spell attacks and the complete SRD spell resolver
    # share the same close-range Paralyzed/Unconscious critical rule.
    legacy_spell_attack = "const hit=sr25AttackSuccess(r,ac);if(!hit){log(`${sp.name||'Spell'} misses ${enemy.name}.`,'rolllog');return 0;}if(r.r===20)damage+=rollDice(sp.dice||'1d6');"
    if base.count(legacy_spell_attack) != 1:
        raise SystemExit("Expected one legacy multiplayer spell-attack damage path.")
    base = base.replace(
        legacy_spell_attack,
        "const spellOrigin=sr12PlayerPos(SR12.activePlayerId||SR4.myPlayerId),distance=spellOrigin&&enemy.pos?sr12Distance(spellOrigin,enemy.pos):null,hit=sr25AttackSuccess(r,ac),critical=r.r===20||(hit&&distance!==null&&sr29CriticalOnHit(enemy,{hit,distance}));enemy._sr29LastSpellAttackRoll=r.r;enemy._sr29LastSpellAttackCritical=critical;if(!hit){log(`${sp.name||'Spell'} misses ${enemy.name}.`,'rolllog');return 0;}if(critical){const criticalDice=sr18CriticalExtraDice(sp.dice||'1d6');if(criticalDice)damage+=rollDice(criticalDice);log(`${sp.name||'Spell'} critically hits ${enemy.name} on d20 ${r.r}.`,'rolllog');}",
    )
    srd_spell_attack = "const r=sr11RollAttack(sr12SpellAttack(c)+(c.spellAttackBonus||0),c,e,false),hit=sr25AttackSuccess(r,e.ac);if(!hit){log(`${name} misses ${e.name}.`,'rolllog');continue;}if(r.r===20)amount+=sr14RollSpellDamage(formula);"
    if base.count(srd_spell_attack) != 1:
        raise SystemExit("Expected one complete SRD spell-attack damage path.")
    base = base.replace(
        srd_spell_attack,
        "const r=sr11RollAttack(sr12SpellAttack(c)+(c.spellAttackBonus||0),c,e,false),distance=origin&&e.pos?sr12Distance(origin,e.pos):null,hit=sr25AttackSuccess(r,e.ac),critical=r.r===20||(hit&&distance!==null&&sr29CriticalOnHit(e,{hit,distance}));e._sr29LastSpellAttackRoll=r.r;e._sr29LastSpellAttackCritical=critical;if(!hit){log(`${name} misses ${e.name}.`,'rolllog');continue;}if(critical){const criticalDice=sr18CriticalExtraDice(formula);if(criticalDice)amount+=sr14RollSpellDamage(criticalDice);log(`${name} critically hits ${e.name} on d20 ${r.r}.`,'rolllog');}",
    )

    # Multiplayer monster opportunity attacks use the same dice-only critical
    # bonus as ordinary monster turns. The target is moving, so only natural 20
    # can make this opportunity attack critical.
    mp_opportunity_attack = "const roll=sr11RollAttack(Number(e.attack)||0,e,c,true),cover=sr11Cover(from,e.pos),ac=sr4WithCharRead(player,computeAC)+cover,hit=sr25AttackSuccess(roll,ac);"
    if base.count(mp_opportunity_attack) != 1:
        raise SystemExit("Expected one multiplayer monster opportunity-attack resolver.")
    base = base.replace(
        mp_opportunity_attack,
        "const roll=sr11RollAttack(Number(e.attack)||0,e,c,true),cover=sr11Cover(from,e.pos),ac=sr4WithCharRead(player,computeAC)+cover,hit=sr25AttackSuccess(roll,ac),critical=roll.r===20;e.lastAttackCritical=critical;e._sr29LastAttackAdvantage=roll.adv===true;e._sr29LastAttackCritical=critical;",
    )
    mp_opportunity_log = "log(`${e.name} makes an Opportunity Attack before ${player.name} leaves reach: d20 ${roll.r} + ${Number(e.attack)||0} = ${roll.total} vs AC ${ac}${cover?' (cover)':''}. ${hit?'Hit':'Miss'}.`,hit?'badlog':'rolllog');"
    if base.count(mp_opportunity_log) != 1:
        raise SystemExit("Expected one multiplayer monster opportunity-attack log.")
    base = base.replace(
        mp_opportunity_log,
        "log(`${e.name} makes an Opportunity Attack before ${player.name} leaves reach: d20 ${roll.r} + ${Number(e.attack)||0} = ${roll.total} vs AC ${ac}${cover?' (cover)':''}. ${critical?'Critical hit':hit?'Hit':'Miss'}.`,hit?'badlog':'rolllog');",
    )
    mp_opportunity_damage = "if(hit){let n=rollDice(e.damage||'1d4');if(roll.r===20)n+=rollDice(e.damage||'1d4');sr12DamageHero(player,n,'physical',e);}"
    if base.count(mp_opportunity_damage) != 1:
        raise SystemExit("Expected one multiplayer monster opportunity-attack damage expression.")
    base = base.replace(
        mp_opportunity_damage,
        "if(hit){let n=rollDice(e.damage||'1d4');const criticalDice=sr18CriticalExtraDice(e.damage||'1d4');if(critical&&criticalDice)n+=rollDice(criticalDice);e._sr29AttackCriticalPending=critical;sr12DamageHero(player,n,'physical',e);e.lastAttackCritical=false;}",
    )

    # The active solo V11 weapon attack must define its condition-based critical
    # after the hit result; the earlier damage-only patch referenced an undefined name.
    solo_hero_hit = "const cover=sr11Cover(e.pos,b.heroPos),ac=e.ac+cover,hit=sr25AttackSuccess(roll,ac);"
    if base.count(solo_hero_hit) != 1:
        raise SystemExit("Expected one active solo V11 hero weapon hit declaration.")
    base = base.replace(
        solo_hero_hit,
        "const cover=sr11Cover(e.pos,b.heroPos),ac=e.ac+cover,hit=sr25AttackSuccess(roll,ac),automaticCritical=hit&&sr29CriticalOnHit(e,{hit,distance:dist}),critical=roll.r===20||automaticCritical;",
    )
    solo_hero_log = "log(`Attack: ${roll.adv?'advantage ':roll.dis?'disadvantage ':''}d20 ${roll.r} + ${bonus} = ${roll.total} vs AC ${ac}${cover?' (cover)':''}. ${hit?'Hit':'Miss'}.`,hit?'goodlog':'badlog');"
    if base.count(solo_hero_log) != 1:
        raise SystemExit("Expected one active solo V11 hero attack result log.")
    base = base.replace(
        solo_hero_log,
        "log(`Attack: ${roll.adv?'advantage ':roll.dis?'disadvantage ':''}d20 ${roll.r} + ${bonus} = ${roll.total} vs AC ${ac}${cover?' (cover)':''}. ${critical?'Critical hit':hit?'Hit':'Miss'}.`,hit?'goodlog':'badlog');",
    )
    solo_hero_sneak = "dmg+=rollDice(`${n}d6`);c.sneakAttackUsed=true;log('Sneak Attack adds extra damage.','goodlog');"
    if base.count(solo_hero_sneak) != 1:
        raise SystemExit("Expected one solo V11 Sneak Attack damage expression.")
    base = base.replace(
        solo_hero_sneak,
        "const sneakDamage=rollDice(`${n}d6`);dmg+=critical?sneakDamage*2:sneakDamage;c.sneakAttackUsed=true;log(`Sneak Attack adds ${critical?'critical ':''}extra damage.`,'goodlog');",
    )
    solo_hero_mark = "if(c.markRounds>0)dmg+=rollDice('1d6');e.hp=Math.max(0,e.hp-dmg);e.lastDamageType=w.damageType||'physical';log(`You deal ${dmg} damage to ${e.name}.`,'goodlog');if(e.hp<=0)log(`${e.name} falls.`,'goodlog');"
    if base.count(solo_hero_mark) != 1:
        raise SystemExit("Expected one active V11 marked-target damage and HP application sequence.")
    base = base.replace(
        solo_hero_mark,
        "if(c.markRounds>0){const markDamage=rollDice('1d6');dmg+=critical?markDamage*2:markDamage;}const appliedDamage=sr12ApplyDamage(e,dmg,w.damageType||'physical');log(`You deal ${appliedDamage} damage to ${e.name}.`,'goodlog');if(e.hp<=0)log(`${e.name} falls.`,'goodlog');",
    )

    # Multiplayer weapon attacks use the same condition critical rule, and
    # critical bonus damage doubles dice only, never flat weapon modifiers.
    mp_hero_hit = "const cover=sr11Cover(e.pos,sr12PlayerPos(player.id)),ac=e.ac+cover,hit=sr25AttackSuccess(roll,ac);"
    if base.count(mp_hero_hit) != 1:
        raise SystemExit("Expected one active multiplayer hero weapon hit declaration.")
    mp_hero_log = "log(`${player.name} attacks ${e.name}: ${roll.adv?'advantage ':roll.dis?'disadvantage ':''}d20 ${roll.r} + ${bonus} = ${roll.total} vs AC ${ac}${cover?' (cover)':''}. ${hit?'Hit':'Miss'}.`,hit?'goodlog':'badlog');"
    if base.count(mp_hero_log) != 1:
        raise SystemExit("Expected one active multiplayer hero attack result log.")
    base = base.replace(
        mp_hero_log,
        "log(`${player.name} attacks ${e.name}: ${roll.adv?'advantage ':roll.dis?'disadvantage ':''}d20 ${roll.r} + ${bonus} = ${roll.total} vs AC ${ac}${cover?' (cover)':''}. ${hit&&(roll.r===20||automaticCritical)?'Critical hit':hit?'Hit':'Miss'}.`,hit?'goodlog':'badlog');",
    )
    mp_hero_critical = "if(critical)dmg+=rollDice(w.damage);"
    if base.count(mp_hero_critical) != 1:
        raise SystemExit("Expected one multiplayer hero weapon critical-damage expression.")
    base = base.replace(
        mp_hero_critical,
        "const criticalDice=sr18CriticalExtraDice(w.damage);if(critical&&criticalDice)dmg+=rollDice(criticalDice);",
    )

    # Migrate direct-die companion and class-feature attack totals which do not
    # use sr11RollAttack. These expressions include the selected d20 plus the
    # exact modifier already calculated by their caller.
    direct_attack_checks = [
        ("let r=die(20)+p.attack;if(r>=enemy.ac)",
         "let r=die(20)+p.attack,attackResult=sr25ResolveAttackTotal(r,p.attack,enemy.ac);if(attackResult?.success)", 2),
        ("let r=die(20)+p.attack+(c.nextAttackBonus||0);if(r>=enemy.ac)",
         "let r=die(20)+p.attack+(c.nextAttackBonus||0),attackResult=sr25ResolveAttackTotal(r,p.attack+(c.nextAttackBonus||0),enemy.ac);if(attackResult?.success)", 1),
        ("const r=die(20)+p.attack;if(r>=e.ac)",
         "const r=die(20)+p.attack,attackResult=sr25ResolveAttackTotal(r,p.attack,e.ac);if(attackResult?.success)", 2),
        ("const r=die(20)+ally.attack;if(r>=target.ac)",
         "const r=die(20)+ally.attack,attackResult=sr25ResolveAttackTotal(r,ally.attack,target.ac);if(attackResult?.success)", 1),
        ("const r=die(20)+(p.attack||0);if(r>=target.ac)",
         "const r=die(20)+(p.attack||0),attackResult=sr25ResolveAttackTotal(r,(p.attack||0),target.ac);if(attackResult?.success)", 1),
        ("const r=die(20)+p.attack;if(r>=enemy.ac)",
         "const r=die(20)+p.attack,attackResult=sr25ResolveAttackTotal(r,p.attack,enemy.ac);if(attackResult?.success)", 1),
        ("const r=die(20)+mod(c.stats.DEX)+profBonus();if(r>=e.ac)",
         "const r=die(20)+mod(c.stats.DEX)+profBonus(),attackResult=sr25ResolveAttackTotal(r,mod(c.stats.DEX)+profBonus(),e.ac);if(attackResult?.success)", 1),
        ("const r=die(20)+(Number(p.attack)||0);if(r>=e.ac)",
         "const r=die(20)+(Number(p.attack)||0),attackResult=sr25ResolveAttackTotal(r,(Number(p.attack)||0),e.ac);if(attackResult?.success)", 1),
    ]
    for old_check, new_check, expected_count in direct_attack_checks:
        actual_count = base.count(old_check)
        if actual_count != expected_count:
            raise SystemExit(
                f"Expected {expected_count} direct-die attack checks for {old_check!r}, "
                f"found {actual_count}; inspect V17 companion/feature paths before rebuilding."
            )
        base = base.replace(old_check, new_check)

    # Only live damage owners receive critical extra dice. Historical migrated
    # handlers still consume typed results, but are not granted a new damage path.
    critical_damage_repairs = [
        ("if(attackResult?.success)sr3DealToEnemy(e,rollDice(p.damage),p.name);",
         "if(attackResult?.success){const damageDice=p.damage||'1d4',damage=rollDice(damageDice)+(attackResult.critical?rollDice(sr18CriticalExtraDice(damageDice)):0);sr3DealToEnemy(e,damage,p.name);}", 1),
        ("if(attackResult?.success){const dmg=rollDice('1d6')+mod(c.stats.DEX);",
         "if(attackResult?.success){const damageDice='1d6',dmg=rollDice(damageDice)+(attackResult.critical?rollDice(sr18CriticalExtraDice(damageDice)):0)+mod(c.stats.DEX);", 1),
        ("if(attackResult?.success){const dmg=rollDice(p.damage||'1d4');",
         "if(attackResult?.success){const damageDice=p.damage||'1d4',dmg=rollDice(damageDice)+(attackResult.critical?rollDice(sr18CriticalExtraDice(damageDice)):0);", 1),
    ]
    for old_damage, new_damage, expected_count in critical_damage_repairs:
        count = base.count(old_damage)
        if count != expected_count:
            raise SystemExit(
                f"Expected {expected_count} live direct-total critical damage owners for {old_damage!r}; found {count}."
            )
        base = base.replace(old_damage, new_damage)

    # Keep the legacy Class ability button on the same canonical Monk Focus pool
    # as the newer class-feature panel; save normalization must not refund Focus.
    old_monk_focus_spend = "if(c.classId==='Monk'&&lvl>=2){c.focus=Math.max(0,(c.focus??lvl)-1);c.bonusUnarmedAttacks=2;"
    new_monk_focus_spend = "if(c.classId==='Monk'&&lvl>=2){if(typeof sr14EnsureCharacter==='function')sr14EnsureCharacter(c);const focusAvailable=Number(c.resourcesByClass?.Monk?.focus??c.focus??lvl);if(focusAvailable<1){toast('You need Focus to use this feature.');return;}if(typeof sr14Spend==='function'){if(!sr14Spend(c,'Monk','focus')){toast('No Monk Focus uses remain.');return;}}else c.focus=focusAvailable-1;c.bonusUnarmedAttacks=2;"
    if base.count(old_monk_focus_spend) != 1:
        raise SystemExit("Expected one legacy Monk Focus spend branch.")
    base = base.replace(old_monk_focus_spend, new_monk_focus_spend, 1)

    # Route ordinary target saving throws through the V25 typed save resolver.
    # Death saves remain dedicated procedures because their natural 1/20 rules
    # are different from ordinary saving throws.
    saving_throw_checks = [
        ("const save=die(20)+sr12SaveBonus(e,ability),success=save>=dc;",
         "const d20=die(20),saveBonus=sr12SaveBonus(e,ability),save=d20+saveBonus,saveResult=sr25ResolveCreatureSavingThrow(e,ability,[d20],saveBonus,dc,{useLegendaryResistance:true}),success=saveResult.success;", 1),
        ("const save=die(20)+sr12SaveBonus(e,sp.save||'WIS');if(save>=sr12SpellDC(c)){",
         "const saveAbility=sp.save||'WIS',saveRoll=die(20),saveBonus=sr12SaveBonus(e,saveAbility),save=saveRoll+saveBonus,saveResult=sr25ResolveCreatureSavingThrow(e,saveAbility,[saveRoll],saveBonus,sr12SpellDC(c),{useLegendaryResistance:true});if(saveResult.success){", 1),
        ("const saveTarget=(e,ability)=>{const b=sr12SaveBonus(e,ability),r=die(20)+b,success=r>=dc;return {success,total:r,dc,ability};};",
         "const saveTarget=(e,ability)=>{const d20=die(20),b=sr12SaveBonus(e,ability),r=d20+b,result=sr25ResolveCreatureSavingThrow(e,ability,[d20],b,dc,{useLegendaryResistance:true});return {success:result.success,total:r,dc,ability,roll:d20,autoFail:result.autoFail};};", 1),
        ("const saveTarget=(e,ab)=>{const bonus=sr12SaveBonus(e,ab),r=die(20)+bonus;return {success:r>=dc,total:r,dc,ability:ab};};",
         "const saveTarget=(e,ab)=>{const d20=die(20),bonus=sr12SaveBonus(e,ab),r=d20+bonus,result=sr25ResolveCreatureSavingThrow(e,ab,[d20],bonus,dc,{useLegendaryResistance:true});return {success:result.success,total:r,dc,ability:ab,roll:d20,autoFail:result.autoFail};};", 1),
        ("const save=chosen+sr12SaveBonus(enemy,ability)+cover;saved=save>=dc;",
         "const saveBonus=sr12SaveBonus(enemy,ability)+cover,save=chosen+saveBonus,saveResult=sr25ResolveCreatureSavingThrow(enemy,ability,ability==='DEX'&&enemy.dodging?[d1,d2]:[d1],saveBonus,dc,{advantage:ability==='DEX'&&!!enemy.dodging,useLegendaryResistance:true});saved=saveResult.success;", 1),
        ("const save=selected+sr12SaveBonus(enemy,ability)+cover,saved=save>=dc;",
         "const saveRolls=[first];if(ability==='DEX'&&enemy.dodging)saveRolls.push(second);const saveBonus=sr12SaveBonus(enemy,ability)+cover,saveResult=sr25ResolveCreatureSavingThrow(enemy,ability,saveRolls,saveBonus,dc,{advantage:saveRolls.length===2,useLegendaryResistance:true}),save=saveResult.total,saved=saveResult.success;", 1),
        ("const dc=8+sr14Prof(c.level)+sr14AbilityMod(c.stats.WIS),save=die(20)+sr14AbilityMod(e.stats?.WIS||10);if(save<dc){",
         "const dc=8+sr14Prof(c.level)+sr14AbilityMod(c.stats.WIS),saveRoll=die(20),saveBonus=sr14AbilityMod(e.stats?.WIS||10),save=saveRoll+saveBonus,saveResult=sr25ResolveCreatureSavingThrow(e,'WIS',[saveRoll],saveBonus,dc,{useLegendaryResistance:true});if(!saveResult.success){", 1),
        ("const dc=8+sr14Prof(c.level)+sr14AbilityMod(c.stats.WIS),sv=die(20)+sr14AbilityMod(enemy.stats?.CON||10);const d=rollDice(`1d8+${Math.ceil(lv/2)}`);sr12ApplyDamage(enemy,sv>=dc?Math.floor(d/2):d,'radiant');log(`${player.name} invokes Divine Spark against ${enemy.name}: CON ${sv} vs DC ${dc}.`,'goodlog');",
         "const dc=8+sr14Prof(c.level)+sr14AbilityMod(c.stats.WIS),saveRoll=die(20),saveBonus=sr12SaveBonus(enemy,'CON'),save=saveRoll+saveBonus,saveResult=sr25ResolveCreatureSavingThrow(enemy,'CON',[saveRoll],saveBonus,dc,{useLegendaryResistance:true});if(globalThis.__SR29_TEST)globalThis.__SR29_TEST.lastFeatureSaveDecision=saveResult;const d=rollDice(`1d8+${Math.ceil(lv/2)}`),actual=sr12ApplyDamage(enemy,saveResult.success?Math.floor(d/2):d,'radiant');log(`${player.name} invokes Divine Spark against ${enemy.name}: CON ${save} vs DC ${dc}${saveResult.legendaryResistanceUsed?' — Legendary Resistance':''}; ${actual} radiant damage.`,'goodlog');", 1),
    ]
    for old_check, new_check, expected_count in saving_throw_checks:
        actual_count = base.count(old_check)
        if actual_count != expected_count:
            raise SystemExit(
                f"Expected {expected_count} legacy saving-throw paths for {old_check!r}, "
                f"found {actual_count}; inspect before routing to V25."
            )
        base = base.replace(old_check, new_check)

    # V36-R07 — multiplayer Hide and Flee keep their game-defined DCs and
    # action consequences but consume typed canonical ability-check results.
    mp_hide_check = "case'hide':{const roll=die(20)+skillBonus('Stealth');c.actionSpent=true;if(roll>=12){"
    if base.count(mp_hide_check) != 1:
        raise SystemExit("Expected one live multiplayer Hide check in sr12HeroAction.")
    base = base.replace(
        mp_hide_check,
        "case'hide':{const check=sr29CanonicalAbilityCheck(c,'Stealth',12,{bonusOverride:skillBonus('Stealth')}),roll=check.total;c.actionSpent=true;if(check.success){",
        1,
    )
    mp_flee_check = "case'flee':{const roll=die(20)+mod(player.character.stats.DEX);if(roll>=15){"
    if base.count(mp_flee_check) != 1:
        raise SystemExit("Expected one live multiplayer Flee check in sr12HeroAction.")
    base = base.replace(
        mp_flee_check,
        "case'flee':{const check=sr29CanonicalAbilityCheck(c,'DEX',15,{bonusOverride:mod(c.stats.DEX)}),roll=check.total;if(check.success){",
        1,
    )

    # V36-R08 — Rogue Cunning Action Hide keeps its concealment and bonus-action
    # gates, while Stealth adjudication is routed through the typed check service.
    cunning_hide_check = "const roll=die(20)+skillBonus('Stealth');c.bonusActionSpent=true;\n      if(roll>=15){"
    if base.count(cunning_hide_check) != 1:
        raise SystemExit("Expected one Cunning Action Hide local Stealth comparison.")
    base = base.replace(
        cunning_hide_check,
        "const stealthBonus=Number(sr21SkillBonus(c,'Stealth')?.total||0)+(Number(c.stealthBuff)||0),check=sr29CanonicalAbilityCheck(c,'Stealth',15,{bonusOverride:stealthBonus}),roll=check.total;c.bonusActionSpent=true;\n      if(check.success){",
        1,
    )

    # V36-R12 — the solo initiative companion attack uses the same typed
    # attack record and critical-hit policy as hero and monster attacks.
    companion_attack = "function sr10CompanionTurn(entry){const p=(state.campaign?.companions||[])[entry.index];if(!p||p.hp<=0)return;const e=sr9Living().slice().sort((a,z)=>sr9Dist(state.combat.heroPos,a.pos)-sr9Dist(state.combat.heroPos,z.pos))[0];if(!e)return;const r=die(20)+(Number(p.attack)||0),attackResult=sr25ResolveAttackTotal(r,(Number(p.attack)||0),e.ac);if(attackResult?.success){const damageDice=p.damage||'1d4',dmg=rollDice(damageDice)+(attackResult.critical?rollDice(sr18CriticalExtraDice(damageDice)):0);e.hp=Math.max(0,e.hp-dmg);log(\x60${p.name} hits ${e.name} for ${dmg} damage.\x60,'goodlog');if(e.hp<=0)log(\x60${e.name} falls.\x60, 'goodlog');}else log(\x60${p.name} cannot find an opening against ${e.name}.\x60,'rolllog');}"
    if base.count(companion_attack) != 1:
        raise SystemExit("Expected one active solo initiative companion attack.")
    base = base.replace(
        companion_attack,
        "function sr10CompanionTurn(entry){const p=(state.campaign?.companions||[])[entry.index];if(!p||p.hp<=0)return;const e=sr9Living().slice().sort((a,z)=>sr9Dist(state.combat.heroPos,a.pos)-sr9Dist(state.combat.heroPos,z.pos))[0];if(!e)return;const roll=sr11RollAttack(Number(p.attack)||0,p,e,true),resolved=sr25ResolveAttackRecord(roll,e.ac);if(globalThis.__SR29_TEST)globalThis.__SR29_TEST.lastCompanionAttackDecision=resolved;if(resolved.success){const damageExpr=p.damage||'1d4',dmg=rollDice(damageExpr)+(resolved.critical?rollDice(sr18CriticalExtraDice(damageExpr)):0);const actual=sr12ApplyDamage(e,dmg,'physical');log(p.name+' hits '+e.name+' for '+actual+' damage.','goodlog');if(e.hp<=0)log(e.name+' falls.','goodlog');}else log(p.name+' cannot find an opening against '+e.name+'.','rolllog');}",
        1,
    )

    # V36-R13 — legacy class-power and feature-panel attacks use typed attack
    # outcomes; natural 20 doubles attack damage dice and natural 1 always misses.
    monk_flurry_attacks = "for(let i=0;i<2;i++){const roll=die(20)+mod(c.stats.DEX)+profBonus();if(roll>=e.ac){const n=rollDice(level>=5?'1d8':'1d6')+mod(c.stats.DEX);dealt+=sr12ApplyDamage(e,n,'physical');}}"
    if base.count(monk_flurry_attacks) != 1:
        raise SystemExit("Expected one active Monk Flurry attack loop in sr12ClassPower.")
    base = base.replace(
        monk_flurry_attacks,
        "for(let i=0;i<2;i++){const attack=sr11RollAttack(mod(c.stats.DEX)+profBonus(),c,e,true),resolved=sr25ResolveAttackRecord(attack,e.ac);if(globalThis.__SR29_TEST)globalThis.__SR29_TEST.lastClassPowerAttackDecision=resolved;if(resolved.success){const expr=level>=5?'1d8':'1d6';let n=rollDice(expr);if(resolved.critical)n+=rollDice(expr);n+=mod(c.stats.DEX);dealt+=sr12ApplyDamage(e,n,'physical');}}",
        1,
    )
    warlock_power_attack = "if(sr25AttackSuccess(roll,e.ac)){const n=rollDice(level>=5?'2d10':'1d10')+Math.max(0,mod(c.stats.CHA));"
    if base.count(warlock_power_attack) != 1:
        raise SystemExit("Expected one Warlock class-power attack comparison.")
    base = base.replace(
        warlock_power_attack,
        "const resolved=sr25ResolveAttackRecord(roll,e.ac);if(globalThis.__SR29_TEST)globalThis.__SR29_TEST.lastClassPowerAttackDecision=resolved;if(resolved.success){const expr=level>=5?'2d10':'1d10';let n=rollDice(expr);if(resolved.critical)n+=rollDice(sr18CriticalExtraDice(expr));n+=Math.max(0,mod(c.stats.CHA));",
        1,
    )
    eldritch_feature_attack = "if(sr25AttackSuccess(r,e.ac)){const n=rollDice('1d10');total+=sr12ApplyDamage(e,n,'force');}"
    if base.count(eldritch_feature_attack) != 1:
        raise SystemExit("Expected one feature-panel Eldritch Blast attack comparison.")
    base = base.replace(
        eldritch_feature_attack,
        "const resolved=sr25ResolveAttackRecord(r,e.ac);if(globalThis.__SR29_TEST)globalThis.__SR29_TEST.lastFeatureAttackDecision=resolved;if(resolved.success){let n=rollDice('1d10');if(resolved.critical)n+=rollDice(sr18CriticalExtraDice('1d10'));total+=sr12ApplyDamage(e,n,'force');}",
        1,
    )

    # The later V13.4 resource-aware class-power override replaces the
    # earlier sr12ClassPower body above. Migrate its still-live Monk/Warlock
    # attack loops as well; patching only the superseded body is insufficient.
    final_monk_flurry = "const attacks=lv>=10?3:2;for(let i=0;i<attacks;i++){const r=sr11RollAttack(mod(c.stats.DEX)+profBonus(),c,e,true);if(sr25AttackSuccess(r,e.ac)){let n=rollDice(lv>=11?'1d10':lv>=5?'1d8':'1d6')+mod(c.stats.DEX);if(r.r===20)n+=rollDice(lv>=11?'1d10':lv>=5?'1d8':'1d6');dealt+=sr12ApplyDamage(e,n,'physical');}}"
    if base.count(final_monk_flurry) != 1:
        raise SystemExit("Expected one final resource-aware Monk Flurry attack loop.")
    base = base.replace(
        final_monk_flurry,
        "const attacks=lv>=10?3:2;for(let i=0;i<attacks;i++){const r=sr11RollAttack(mod(c.stats.DEX)+profBonus(),c,e,true),resolved=sr25ResolveAttackRecord(r,e.ac);if(globalThis.__SR29_TEST){globalThis.__SR29_TEST.lastClassPowerAttackDecision=resolved;const records=globalThis.__SR29_TEST.classPowerAttackDecisions||(globalThis.__SR29_TEST.classPowerAttackDecisions=[]);records.push(resolved);}if(resolved.success){const damageDice=lv>=11?'1d10':lv>=5?'1d8':'1d6';let n=rollDice(damageDice)+mod(c.stats.DEX);if(resolved.critical)n+=rollDice(sr18CriticalExtraDice(damageDice));dealt+=sr12ApplyDamage(e,n,'physical');}}",
        1,
    )
    final_warlock_beam = "const roll=sr11RollAttack(bonus,c,e,false);if(sr25AttackSuccess(roll,e.ac)){let n=rollDice('1d10');if(c.invocations?.includes?.('Agonizing Blast'))n+=mod(c.stats.CHA);if(roll.r===20)n+=rollDice('1d10');total+=sr12ApplyDamage(e,n,'force');hits++;}"
    if base.count(final_warlock_beam) != 1:
        raise SystemExit("Expected one final resource-aware Warlock Eldritch Blast attack loop.")
    base = base.replace(
        final_warlock_beam,
        "const roll=sr11RollAttack(bonus,c,e,false),resolved=sr25ResolveAttackRecord(roll,e.ac);if(globalThis.__SR29_TEST){globalThis.__SR29_TEST.lastClassPowerAttackDecision=resolved;const records=globalThis.__SR29_TEST.classPowerAttackDecisions||(globalThis.__SR29_TEST.classPowerAttackDecisions=[]);records.push(resolved);}if(resolved.success){let n=rollDice('1d10');if(c.invocations?.includes?.('Agonizing Blast'))n+=mod(c.stats.CHA);if(resolved.critical)n+=rollDice(sr18CriticalExtraDice('1d10'));total+=sr12ApplyDamage(e,n,'force');hits++;}",
        1,
    )
    # The feature-panel handler is also multi-beam: retain every beam decision
    # for deterministic regression rather than only the final overwritten value.
    feature_hook = "if(globalThis.__SR29_TEST)globalThis.__SR29_TEST.lastFeatureAttackDecision=resolved;"
    if base.count(feature_hook) != 1:
        raise SystemExit("Expected one typed feature-panel attack-result hook.")
    base = base.replace(
        feature_hook,
        "if(globalThis.__SR29_TEST){globalThis.__SR29_TEST.lastFeatureAttackDecision=resolved;const records=globalThis.__SR29_TEST.featureAttackDecisions||(globalThis.__SR29_TEST.featureAttackDecisions=[]);records.push(resolved);}",
        1,
    )

    # V36-R14 — the live Abjure Foes feature makes a Wisdom saving throw.
    # Keep its existing DC, Frightened effect, Action and Channel Divinity cost,
    # but resolve each target through the typed creature-save service.
    abjure_foes_check = "const dc=8+sr14Prof(c.level)+sr14AbilityMod(c.stats.CHA),r=sr14D20('normal').total+sr14AbilityMod(e.stats?.WIS||10);if(r<dc){"
    if base.count(abjure_foes_check) != 1:
        raise SystemExit("Expected one active Abjure Foes Wisdom-save comparison.")
    base = base.replace(
        abjure_foes_check,
        "const dc=8+sr14Prof(c.level)+sr14AbilityMod(c.stats.CHA),saveRoll=die(20),saveBonus=sr12SaveBonus(e,'WIS'),save=saveRoll+saveBonus,saveResult=sr25ResolveCreatureSavingThrow(e,'WIS',[saveRoll],saveBonus,dc,{useLegendaryResistance:true});if(globalThis.__SR29_TEST){globalThis.__SR29_TEST.lastAbjureFoesSaveDecision=saveResult;const records=globalThis.__SR29_TEST.abjureFoesSaveDecisions||(globalThis.__SR29_TEST.abjureFoesSaveDecisions=[]);records.push(saveResult);}if(!saveResult.success){",
        1,
    )

    # A monster can attack an Unconscious hero at 0 HP. Do not stop the
    # active V11 monster action or turn dispatcher merely because the hero is down.
    solo_v11_attack_guard = "const c=state.character;if(!e||c.hp<=0)return;"
    if base.count(solo_v11_attack_guard) != 1:
        raise SystemExit("Expected one active V11 solo monster attack HP guard.")
    base = base.replace(solo_v11_attack_guard, "const c=state.character;if(!e||c.hp<=0&&!e.attackDownedHero)return;")
    solo_v11_turn_guard = "if(sr9Dist(e.pos,b.heroPos)<=5&&state.character.hp>0)sr10EnemyAttack(e);"
    if base.count(solo_v11_turn_guard) != 1:
        raise SystemExit("Expected one active V11 solo monster turn HP guard.")
    base = base.replace(solo_v11_turn_guard, "if(sr9Dist(e.pos,b.heroPos)<=5)sr10EnemyAttack(e);")

    # The final V11 initiative adapter replaces the older V10 enemy attack;
    # route that active implementation through canonical critical resolution.
    solo_v11_hit = "total=roll.total,hit=roll.r===20||(roll.r!==1&&total>=ac);"
    if base.count(solo_v11_hit) != 1:
        raise SystemExit("Expected one active V11 solo initiative monster hit check.")
    base = base.replace(
        solo_v11_hit,
        "total=roll.total,hit=sr25AttackSuccess({r:roll.r,total},ac),automaticCritical=hit&&sr29CriticalOnHit(c,{hit,distance:dist}),critical=roll.r===20||automaticCritical;",
    )
    solo_v11_log = "log(`${e.name} ${roll.adv?'attacks with advantage':roll.dis?'attacks with disadvantage':'attacks'}: d20 ${roll.r} + ${base} = ${total} vs AC ${ac}. ${hit?'Hit.':'Miss.'}`,hit?'badlog':'goodlog');"
    if base.count(solo_v11_log) != 1:
        raise SystemExit("Expected one active V11 solo monster attack result log.")
    base = base.replace(
        solo_v11_log,
        "log(`${e.name} ${roll.adv?'attacks with advantage':roll.dis?'attacks with disadvantage':'attacks'}: d20 ${roll.r} + ${base} = ${total} vs AC ${ac}. ${critical?'Critical hit.':hit?'Hit.':'Miss.'}`,hit?'badlog':'goodlog');",
    )
    solo_v11_critical = "if(roll.r===20)dmg+=rollDice(e.damage||'1d4');"
    if base.count(solo_v11_critical) != 1:
        raise SystemExit("Expected one active V11 solo monster critical-damage expression.")
    base = base.replace(
        solo_v11_critical,
        "const criticalDice=sr18CriticalExtraDice(e.damage||'1d4');if(critical&&criticalDice)dmg+=rollDice(criticalDice);e._sr29AttackCriticalPending=critical;",
    )

    # Multiplayer enemy attacks use the same condition-based critical rule and
    # carry a one-shot critical marker into the downed-hero damage adapter.
    mp_enemy_log = "log(`${enemy.name} ${roll.adv?'attacks with advantage':roll.dis?'attacks with disadvantage':'attacks'} ${player.name}: d20 ${roll.r} + ${base+(pack?2:0)} = ${roll.total} vs AC ${ac}. ${hit?'Hit':'Miss'}.`,hit?'badlog':'goodlog');"
    if base.count(mp_enemy_log) != 1:
        raise SystemExit("Expected one multiplayer enemy attack result log.")
    base = base.replace(
        mp_enemy_log,
        "log(`${enemy.name} ${roll.adv?'attacks with advantage':roll.dis?'attacks with disadvantage':'attacks'} ${player.name}: d20 ${roll.r} + ${base+(pack?2:0)} = ${roll.total} vs AC ${ac}. ${critical?'Critical hit':hit?'Hit':'Miss'}.`,hit?'badlog':'goodlog');",
    )
    mp_enemy_damage = "if(hit){let damage=rollDice(enemy.damage||'1d4');if(roll.r===20)damage+=rollDice(enemy.damage||'1d4');sr12DamageHero(player,damage,'physical',enemy);}"
    if base.count(mp_enemy_damage) != 1:
        raise SystemExit("Expected one multiplayer enemy damage application.")
    base = base.replace(
        mp_enemy_damage,
        "if(hit){let damage=rollDice(enemy.damage||'1d4');const criticalDice=sr18CriticalExtraDice(enemy.damage||'1d4');if(critical&&criticalDice)damage+=rollDice(criticalDice);enemy.lastAttackCritical=critical;enemy._sr29AttackCriticalPending=critical;sr12DamageHero(player,damage,'physical',enemy);enemy.lastAttackCritical=false;}",
    )

    # Route the solo initiative loop through the canonical turn-start death-save procedure.
    solo_downed_turn = "if(state.character.hp<=0){downed();if(!state.combat)return;const skipped=b.turnIndex+1;"
    if base.count(solo_downed_turn) != 1:
        raise SystemExit("Expected one solo initiative downed-turn branch.")
    base = base.replace(
        solo_downed_turn,
        "if(state.character.hp<=0){sr29SoloDeathSave();if(!state.combat){render();return;}if(state.character.hp>0){sr10RenderTurn();return;}const skipped=b.turnIndex+1;",
    )
    solo_down_return = "if(!state.combat)return;if(state.character.hp<=0)return;const next=b.turnIndex+1;"
    if base.count(solo_down_return) != 1:
        raise SystemExit("Expected one solo initiative post-actor downed early-return.")
    base = base.replace(solo_down_return, "if(!state.combat)return;const next=b.turnIndex+1;")

    # Massive damage at 0 HP must retain the death timestamp required by Revivify.
    massive_death = "if(incoming>=Number(c.maxHp||Infinity)){c.mpDead=true;c.deathFailure=3;log"
    if base.count(massive_death) != 1:
        raise SystemExit("Expected one multiplayer massive-damage death branch.")
    base = base.replace(massive_death, "if(incoming>=Number(c.maxHp||Infinity)){c.mpDead=true;c.deathFailure=3;c.deathAt=Date.now();log")

    # Advance the multiplayer handshake while leaving the independent V15
    # resource protocol's own version marker intact.
    replacements = [
        ("const SR12_VERSION = '16.0.0';", "const SR12_VERSION = '18.0.0';"),
        ("protocol:19", "protocol:20"),
        ("protocol===19", "protocol===20"),
        ("protocol!==19", "protocol!==20"),
        ("'sr19'+code.toLowerCase()", "'sr20'+code.toLowerCase()"),
    ]
    for old, new in replacements:
        if old not in base:
            raise SystemExit(f"Expected V17 build marker not found: {old}")
        base = base.replace(old, new)

    base = base.replace("version:'16.0.0'", "version:'18.0.0'")
    base = base.replace("x.version==='16.0.0'", "x.version==='18.0.0'")
    base = base.replace("Solo Realms V17", "Solo Realms V18")
    base = base.replace("SOLO REALMS V17", "SOLO REALMS V18")
    base = base.replace("reliable-v17", "systems-v18")
    base = base.replace("Solo Realms V17 character and client.", "Solo Realms V18 character and client.")

    # The V5 compatibility initializer must not downgrade a V7 V3 slot map.
    # It historically rebuilt slots whenever the marker was not exactly V2, which
    # silently restored spent slots during every V7 save/render cycle.
    legacy_slot_schema_guard = "c.spellSlotProgressionVersion!==2"
    if base.count(legacy_slot_schema_guard) != 1:
        raise SystemExit("Expected one legacy V5 spell-slot schema guard; inspect before migrating V7 resource saves.")
    base = base.replace(legacy_slot_schema_guard, "Number(c.spellSlotProgressionVersion||0)<2")


    # V30 centralizes damage mitigation and owns one concentration check per damage event.
    solo_damage_reductions = "const resist=(c.resistances||[]).includes(damageType)||(c.resistances||[]).includes('all');if(resist||sr7HasCondition(c,'petrified'))n=Math.floor(n/2);if(c.rageRounds>0&&['physical','bludgeoning','piercing','slashing'].includes(damageType))n=Math.floor(n/2);if(c.subclassFeature==='draconic'&&damageType==='elemental')n=Math.floor(n/2);"
    if base.count(solo_damage_reductions) != 1:
        raise SystemExit("Expected one final solo damage-mitigation block for V30.")
    base = base.replace(solo_damage_reductions, "n=sr30DamageAfterReduction(c,n,damageType);")
    solo_concentration_start = "if(c.concentration&&actual>0){const dc=Math.max(10,Math.floor(actual/2))"
    if base.count(solo_concentration_start) != 1:
        raise SystemExit("Expected one final solo concentration save block for V30.")
    solo_concentration_begin = base.index(solo_concentration_start)
    solo_concentration_end = base.index("if(c.attuned?.includes('Ring of Returning')", solo_concentration_begin)
    base = base[:solo_concentration_begin] + "/* V30: concentration is resolved once by the damage-event owner. */" + base[solo_concentration_end:]
    mp_rage_reduction = "if(c.rageRounds>0&&c.rageResist&&['physical','bludgeoning','piercing','slashing'].includes(damageType))dmg=Math.ceil(dmg/2);"
    if base.count(mp_rage_reduction) != 1:
        raise SystemExit("Expected one multiplayer hero rage damage reduction block for V30.")
    base = base.replace(mp_rage_reduction, "dmg=sr30DamageAfterReduction(c,dmg,damageType);")
    mp_damage_start = "const guardReduction=Math.min(Number(c.guard)||0,dmg),damageForConcentration=Math.max(0,dmg-guardReduction),actual=sr4DamageHero(player,dmg);"
    if base.count(mp_damage_start) != 1:
        raise SystemExit("Expected one multiplayer damage/concentration owner block for V30.")
    mp_damage_begin = base.index(mp_damage_start)
    mp_concentration_end = base.index("if(c.hp<=0)", mp_damage_begin)
    base = base[:mp_damage_begin] + "const actual=sr4DamageHero(player,dmg);" + base[mp_concentration_end:]
    # A creature affected by Abjure Foes spends its turn on one permitted choice.
    mp_abjure_move = "if(distance>5){sr12EnemyStep(enemy,target.pos);distance=sr12Distance(enemy.pos,target.pos);}"
    if base.count(mp_abjure_move) != 1:
        raise SystemExit("Expected one multiplayer monster movement-before-attack branch for Abjure Foes.")
    base = base.replace(
        mp_abjure_move,
        "if(distance>5){sr12EnemyStep(enemy,target.pos);distance=sr12Distance(enemy.pos,target.pos);if(!sr30AbjureCanUse(enemy,'action'))return;}"
    )

    # V35: migrate the built-in V12 network self-test to the strengthened
    # host-issued resume-capability handshake. It must exercise the actual V35
    # transport contract rather than the retired client-controlled playerKey.
    network_start = base.find("function sr12RunNetworkTests(){")
    network_end = base.find("\nglobalThis.__SR12_TEST", network_start)
    if network_start < 0 or network_end < 0:
        raise SystemExit("Expected the V12 simulated network test boundary.")
    network_test = base[network_start:network_end]
    # Resolve players by the host-issued resume capability after every transaction.
    # V33/V35 may restore a serialized campaign snapshot on a rejected/no-op path,
    # so a previously captured object reference is not a durable player identity.
    network_replacements = [
        ("c1.fire('data',{type:'JOIN',protocol:20,version:'18.0.0',playerKey:'guest-key-012345678901234567890',character:guestHero});",
         "c1.fire('data',{type:'JOIN',protocol:20,version:'18.0.0',character:guestHero});"),
        ("const welcome1=c1.sent.find(x=>x.type==='WELCOME'),player=state.campaign.multiplayer.players.find(x=>x.playerKey==='guest-key-012345678901234567890');",
         "const welcome1=c1.sent.find(x=>x.type==='WELCOME'),resumeToken=welcome1?.resumeToken,player=state.campaign.multiplayer.players.find(x=>x.id==='guest-peer-one'),livePlayer=()=>state.campaign.multiplayer.players.find(x=>x.resumeToken===resumeToken);"),
        ("const goldBefore=player.character.gold;",
         "const goldBefore=livePlayer()?.character.gold;"),
        ("ok('Host rejects tampered action payloads and leaves the player wallet unchanged',player.character.gold===goldBefore&&c1.sent.some(x=>x.type==='NOTICE'&&/not accepted/.test(x.text||'')));",
         "ok('Host rejects tampered action payloads and leaves the player wallet unchanged',livePlayer()?.character.gold===goldBefore&&c1.sent.some(x=>x.type==='NOTICE'&&/not accepted|Action rejected/.test(x.text||'')));"),
        ("ok('Disconnect marks the hero offline without deleting the character',!player.connected&&state.campaign.multiplayer.players.some(x=>x.playerKey===player.playerKey&&x.character.name==='Network Guest'));",
         "const disconnected=livePlayer();ok('Disconnect marks the hero offline without deleting the character',!!disconnected&&!disconnected.connected&&disconnected.character?.name==='Network Guest'&&state.campaign.multiplayer.players.filter(x=>x.resumeToken===resumeToken).length===1);"),
        ("c2.fire('data',{type:'JOIN',protocol:20,version:'18.0.0',playerKey:'guest-key-012345678901234567890',character:guestHero});",
         "const replacementHero=sr4Clone(guestHero);replacementHero.name='Client replacement';c2.fire('data',{type:'JOIN',protocol:20,version:'18.0.0',resumeToken,character:replacementHero});"),
        ("ok('Reconnect restores the same saved hero under the new peer identity',!!welcome2?.session&&player.id==='guest-peer-two'&&player.connected&&state.campaign.multiplayer.players.filter(x=>x.playerKey===player.playerKey).length===1);",
         "const reconnected=livePlayer();ok('Reconnect restores the same saved hero under the new peer identity',!!welcome2?.session&&reconnected?.id==='guest-peer-two'&&reconnected.connected===true&&reconnected.character?.name==='Network Guest'&&state.campaign.multiplayer.players.filter(x=>x.resumeToken===resumeToken).length===1);"),
        ("ok('Leaving the session preserves the disconnected hero in the shared party record',!player.connected&&player.character.name==='Network Guest');",
         "const left=livePlayer();ok('Leaving the session preserves the disconnected hero in the shared party record',!!left&&!left.connected&&left.id==='guest-peer-two'&&left.character?.name==='Network Guest'&&state.campaign.multiplayer.players.filter(x=>x.resumeToken===resumeToken).length===1);"),
    ]
    for old_value, new_value in network_replacements:
        if network_test.count(old_value) != 1:
            raise SystemExit("Expected one V35 V12 network-test migration anchor: " + old_value[:100])
        network_test = network_test.replace(old_value, new_value, 1)
    base = base[:network_start] + network_test + base[network_end:]

    # The V13.7 isolated Cunning Action check has already run a successful Dash.
    # Reset its actor state before testing the handler a second time.
    v137_cunning_before = base.count(
        "rogue.character.bonusActionSpent=false;state.combat.mp.index=0;const msgResult=sr12HandleCombat(rogue,{action:'cunning-dash'});"
    )
    if v137_cunning_before != 1:
        raise SystemExit("Expected the V13.7 Cunning Action regression anchor exactly once.")
    base = base.replace(
        "rogue.character.bonusActionSpent=false;state.combat.mp.index=0;const msgResult=sr12HandleCombat(rogue,{action:'cunning-dash'});",
        "rogue.character.speed=30;rogue.character.movement=30;rogue.character.bonusActionSpent=false;state.combat.mp.index=0;const movementBefore=rogue.character.movement;const msgResult=sr12HandleCombat(rogue,{action:'cunning-dash'});",
        1,
    )
    base = base.replace(
        "Host combat packet handler routes authenticated Rogue Cunning Action choices",
        "V13.7 Cunning Action handler applies Dash movement exactly once",
        1,
    )
    base = base.replace(
        "ok('V13.7 Cunning Action handler applies Dash movement exactly once',msgResult!==false&&rogue.character.movement===60);",
        "ok('V13.7 Cunning Action handler accepts Dash without spending the Action',msgResult===true&&rogue.character.bonusActionSpent===true&&rogue.character.actionSpent!==true);",
        1,
    )

    # V29 long casts use the same V7 regular/Pact slot pools as ordinary casts.
    combined = base + save_guard + "\n\n" + legacy_ledger + "\n\n" + layer + "\n\n" + studio + "\n\n" + behavior + "\n\n" + gameplay + "\n\n" + screen_layout + "\n\n" + playtest_hardening + "\n\n" + director + "\n\n" + custom_ai_dm + "\n\n" + rules_contract + "\n\n" + condition_engine + "\n\n" + grapple_gameplay + "\n\n" + death_saves + "\n\n" + attack_save_repair + "\n\n" + combat_interactions + "\n\n" + action_transactions + "\n\n" + typed_commands + "\n\n" + domain_architecture + "\n})();\n"
    required_contracts = {
        "six four-hour watches per calendar day": "const SR18_WATCHES_PER_DAY=6;",
        "V21 four-hour watch integration": "const SR21_WORLD_CLOCK_CONTRACT='four-hour-watches-v1';",
        "namespaced save validation module": "const SR22SaveGuard = (() => {",
        "namespaced legacy reward ledger": "const SR22LegacyLedger = (() => {",
        "V23 Director-first gameplay module": "const SR23_VERSION = '23.0.0';",
        "V24 custom AI Dungeon Master module": "const SR24_VERSION = '24.0.0';",
        "V25 campaign rules and d20 contract": "const SR25_VERSION = '25.0.0';",
        "V29 canonical condition engine": "const SR29_VERSION = '29.0.0';",
        "V29.1 live grapple gameplay adapter": "const SR29_GRAPPLE_GAMEPLAY_VERSION='29.1.0';",
        "V29.73 player-friendly long-cast completion": "const SR29_DEATH_SAVES_VERSION='29.73.0';",
        "V30 final attack/save repair layer": "const SR30_VERSION='30.0.0';",
        "V31 unified combat interactions": "const SR31_VERSION='31.0.0';",
        "V33 revisioned action transaction architecture": "const SR33_VERSION='33.0.0';",
        "V34 strict typed command migration": "const SR34_VERSION='34.0.0';",
        "V35 complete domain ledger, authorization and provenance": "const SR35_VERSION='35.0.0';",
        "2024 Dragonborn species is supported by the ancestry schema": "ANCESTRIES.Dragonborn={",
    }
    subprocess.run([sys.executable, str(D20_INVENTORY), "--check"], input=combined, text=True, cwd=ROOT, check=True)
    missing = [label for label, marker in required_contracts.items() if marker not in combined]
    if missing:
        raise SystemExit("Refusing to build an incomplete runtime; missing: " + ", ".join(missing))
    return combined


def write_content_provenance(combined: str) -> dict[str, object]:
    """Write deterministic SHA-256 provenance for shipped content inputs."""
    # Inventory every canonical source used to build the shipped runtime, not
    # only the files that contain the most visible rules/data integrations.
    files = (
        SRC, SAVE_GUARD, LEGACY_LEDGER, LAYER, STUDIO, BEHAVIOR, GAMEPLAY,
        SCREEN_LAYOUT, PLAYTEST_HARDENING, DIRECTOR, CUSTOM_AI_DM, RULES_CONTRACT,
        CONDITION_ENGINE, GRAPPLE_GAMEPLAY, DEATH_SAVES, ATTACK_SAVE_REPAIR,
        COMBAT_INTERACTIONS, ACTION_TRANSACTIONS, TYPED_COMMANDS,
        DOMAIN_ARCHITECTURE, THEME_CSS, BASE_HTML, ATTRIBUTION,
    )
    file_records = []
    raw_by_path: dict[str, bytes] = {}
    for path in files:
        require_file(path)
        relative = path.relative_to(ROOT).as_posix()
        raw = path.read_bytes()
        raw_by_path[relative] = raw
        file_records.append({
            "path": relative,
            "bytes": len(raw),
            "sha256": hashlib.sha256(raw).hexdigest(),
        })

    def digest_bundle(paths: tuple[Path, ...]) -> str:
        digest = hashlib.sha256()
        for path in paths:
            relative = path.relative_to(ROOT).as_posix()
            digest.update(relative.encode("utf-8"))
            digest.update(bytes([0]))
            digest.update(raw_by_path[relative])
            digest.update(bytes([0]))
        return digest.hexdigest()

    srd_files = (SRC, RULES_CONTRACT, CONDITION_ENGINE, ATTRIBUTION)
    third_party_files = (SRC, ATTRIBUTION)
    original_files = (
        SRC, SAVE_GUARD, LEGACY_LEDGER, LAYER, STUDIO, BEHAVIOR, GAMEPLAY,
        SCREEN_LAYOUT, PLAYTEST_HARDENING, DIRECTOR, CUSTOM_AI_DM, RULES_CONTRACT,
        CONDITION_ENGINE, GRAPPLE_GAMEPLAY, DEATH_SAVES, ATTACK_SAVE_REPAIR,
        COMBAT_INTERACTIONS, ACTION_TRANSACTIONS, TYPED_COMMANDS,
        DOMAIN_ARCHITECTURE, THEME_CSS, BASE_HTML,
    )
    manifest: dict[str, object] = {
        "schema": "solo-realms-content-provenance-v1",
        "checksum_algorithm": "SHA-256",
        "checksum_scope": "Exact bytes of the named repository inputs, combined with their relative paths. This is a distribution-input checksum, not a claim to be an upstream publisher checksum.",
        "runtime": {
            "version": "35.0.0",
            "sha256": hashlib.sha256(combined.encode("utf-8")).hexdigest(),
        },
        "files": file_records,
        "sources": [
            {
                "pack_id": "dnd-srd-5.2.1",
                "distribution_class": "srd-derived",
                "source_name": "Dungeons & Dragons System Reference Document",
                "source_version": "5.2.1",
                "license": "CC-BY-4.0",
                "attribution": "Dungeons & Dragons SRD 5.2.1, © 2024 Wizards of the Coast LLC, CC BY 4.0",
                "scope": "Rules, spells, equipment, monsters, feats and other adapted SRD content",
                "source_url": "https://www.dndbeyond.com/sources/dnd/srd-5-2-1",
                "bundle_files": [path.relative_to(ROOT).as_posix() for path in srd_files],
                "bundle_sha256": digest_bundle(srd_files),
            },
            {
                "pack_id": "adkinn-srd-5.2.1",
                "distribution_class": "third-party-open",
                "source_name": "adkinn/srd-5.2.1",
                "source_version": "repository mirror; source data attributes SRD 5.2.1 and Open5e",
                "license": "CC-BY-4.0",
                "attribution": "Community structured-data conversion; underlying SRD 5.2.1 attribution retained",
                "scope": "Structured monster and condition data",
                "source_url": "https://github.com/adkinn/srd-5.2.1",
                "bundle_files": [path.relative_to(ROOT).as_posix() for path in third_party_files],
                "bundle_sha256": digest_bundle(third_party_files),
            },
            {
                "pack_id": "webnoodles-srd-markdown",
                "distribution_class": "third-party-open",
                "source_name": "webnoodles/dnd-5e24-srd-markdown",
                "source_version": "repository mirror; SRD 5.2.1 corpus",
                "license": "CC-BY-4.0",
                "attribution": "Community Markdown conversion of SRD 5.2.1; official SRD remains authoritative",
                "scope": "Reference corpus for classes, spells, equipment, feats and rules",
                "source_url": "https://github.com/webnoodles/dnd-5e24-srd-markdown",
                "bundle_files": [path.relative_to(ROOT).as_posix() for path in third_party_files],
                "bundle_sha256": digest_bundle(third_party_files),
            },
            {
                "pack_id": "solo-realms-original",
                "distribution_class": "original",
                "source_name": "Solo Realms project",
                "source_version": "repository history; per-file Git revision is authoritative",
                "license": "Repository terms apply; no separate content license is asserted by this registry",
                "attribution": "Original Solo Realms software, campaign material and authored additions",
                "scope": "Original game systems, UI, narrative and campaign additions",
                "source_url": "https://github.com/daltonjk2001-hub/RPG",
                "bundle_files": [path.relative_to(ROOT).as_posix() for path in original_files],
                "bundle_sha256": digest_bundle(original_files),
            },
        ],
        "import_contract": {
            "schema": "solo-realms-content-pack-v1",
            "checksum_algorithm": "SHA-256",
            "checksum_scope": "UTF-8 JSON of the normalized data-only pack with object keys recursively sorted; array order is significant.",
            "checksum_canonicalization": "Recursive lexicographic object-key ordering; array order preserved; UTF-8 bytes hashed with SHA-256.",
            "max_pack_bytes": 1048576,
            "requires_source_version_license_attribution": True,
            "user_import_requires_rights_attestation": True,
            "executable_content_allowed": False,
        },
    }
    encoded = json.dumps(manifest, ensure_ascii=False, sort_keys=True, indent=2) + "\n"
    CONTENT_PROVENANCE.write_text(encoded, encoding="utf-8")
    PWA_CONTENT_PROVENANCE.write_text(encoded, encoding="utf-8")
    return manifest


def main() -> None:
    for path in (SRC, SAVE_GUARD, LEGACY_LEDGER, LAYER, STUDIO, BEHAVIOR, GAMEPLAY, SCREEN_LAYOUT, PLAYTEST_HARDENING, DIRECTOR, CUSTOM_AI_DM, RULES_CONTRACT, CONDITION_ENGINE, GRAPPLE_GAMEPLAY, DEATH_SAVES, ATTACK_SAVE_REPAIR, COMBAT_INTERACTIONS, ACTION_TRANSACTIONS, TYPED_COMMANDS, DOMAIN_ARCHITECTURE, D20_INVENTORY, ACTIVE_MUTATION_AUDIT, ATTRIBUTION, THEME_CSS, BASE_HTML, MANIFEST, SERVICE_WORKER):
        require_file(path)

    combined = build_runtime()
    subprocess.run([sys.executable, str(ACTIVE_MUTATION_AUDIT), "--check"], cwd=ROOT, check=True)
    provenance = write_content_provenance(combined)
    (ROOT / "source" / "solo_realms_v18.js").write_text(combined, encoding="utf-8")

    # Build the standalone release from the retained V17 HTML shell, not from
    # a generated V18 artifact.
    base_template = BASE_HTML.read_text(encoding="utf-8")
    main_template = inject_single_app_script(base_template, combined, "standalone")
    main_template = inject_ui_theme(main_template, THEME_CSS.read_text(encoding="utf-8"))
    main_template = main_template.replace(
        "Solo Realms V17 — Reliable Free Edition",
        "Solo Realms V18 — Complete Rules & Living Campaign",
    )
    main_template = main_template.replace("Solo Realms V17", "Solo Realms V18")
    main_template = main_template.replace("reliable-v17", "systems-v18")
    main_template = main_template.replace(
        "SRD 5.2.1 · RELIABLE LIBRARY",
        "SRD 5.2.1 · COMPLETE RULES SYSTEMS",
    )
    MAIN_HTML.write_text(main_template, encoding="utf-8")

    # Derive the PWA from the same standalone output, then add only its web-app
    # metadata and service-worker registration. This guarantees identical game
    # runtime bytes in both entry points.
    pwa_template = main_template.replace(
        "</head>",
        "\n<meta name=\"mobile-web-app-capable\" content=\"yes\">\n"
        "<meta name=\"apple-mobile-web-app-capable\" content=\"yes\">\n"
        "<meta name=\"apple-mobile-web-app-status-bar-style\" content=\"black-translucent\">\n"
        "<link rel=\"manifest\" href=\"./manifest.webmanifest\">\n"
        "<link rel=\"icon\" type=\"image/png\" sizes=\"192x192\" href=\"./icons/icon-192.png\">\n"
        "</head>",
        1,
    )
    if pwa_template == main_template:
        raise SystemExit("Could not insert PWA metadata: closing </head> not found.")
    registration = (
        "<script>\n"
        "if ('serviceWorker' in navigator && (location.protocol === 'https:' || "
        "location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {\n"
        "  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js')"
        ".catch(err => console.warn('Offline cache unavailable:', err)));\n"
        "}\n"
        "</script>\n"
    )
    if "</body>" not in pwa_template:
        raise SystemExit("Could not insert service-worker registration: closing </body> not found.")
    pwa_template = pwa_template.replace("</body>", registration + "</body>", 1)
    PWA_HTML.write_text(pwa_template, encoding="utf-8")

    manifest_data = json.loads(MANIFEST.read_text(encoding="utf-8"))
    manifest_data["name"] = "Solo Realms — Complete Rules & Living Campaign · V18"
    manifest_data["short_name"] = "Solo Realms V18"
    manifest_data["description"] = (
        "Free offline-first tabletop RPG with expanded 2024 SRD spell resolution, "
        "stat-block monster tactics, flexible action adjudication, a persistent living "
        "campaign, a seven-system player-facing gameplay loop, eight manual save slots and automatic recovery."
    )
    MANIFEST.write_text(
        json.dumps(manifest_data, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    # Version the offline cache from the exact app shell and all precached assets.
    # A changed build therefore changes sw.js, activates a fresh cache, and removes
    # the old Solo Realms cache instead of leaving installed clients on stale HTML.
    core_assets = (
        PWA_HTML,
        MANIFEST,
        PWA_DIR / "icons" / "icon-192.png",
        PWA_DIR / "icons" / "icon-512.png",
        PWA_CONTENT_PROVENANCE,
    )
    cache_digest = hashlib.sha256()
    for asset in core_assets:
        require_file(asset)
        cache_digest.update(asset.relative_to(PWA_DIR).as_posix().encode("utf-8"))
        cache_digest.update(bytes([0]))
        cache_digest.update(asset.read_bytes())
        cache_digest.update(bytes([0]))
    cache_name = f"solo-realms-systems-v29-{cache_digest.hexdigest()[:16]}"

    sw_text = SERVICE_WORKER.read_text(encoding="utf-8")
    cache_pattern = re.compile(r"(?m)^const CACHE_NAME = .+;$")
    cache_matches = list(cache_pattern.finditer(sw_text))
    if len(cache_matches) != 1:
        raise SystemExit(
            f"Expected exactly one service-worker CACHE_NAME declaration; found {len(cache_matches)}."
        )
    sw_text = cache_pattern.sub(f"const CACHE_NAME = '{cache_name}';", sw_text, count=1)
    SERVICE_WORKER.write_text(sw_text, encoding="utf-8")

    print(f"Built {MAIN_HTML.relative_to(ROOT)} ({MAIN_HTML.stat().st_size:,} bytes)")
    print(f"Built source/solo_realms_v18.js ({len(combined.encode('utf-8')):,} bytes)")
    print(f"Wrote V35 SHA-256 provenance manifest ({len(provenance['files'])} source files; {len(provenance['sources'])} source records)")
    # GitHub Pages publishes /docs. Keep it as a generated mirror of the
    # canonical PWA directory so the live site cannot silently lag behind a
    # successful build. docs/ is reserved for deployable PWA assets.
    if DOCS_DIR.exists():
        shutil.rmtree(DOCS_DIR)
    shutil.copytree(PWA_DIR, DOCS_DIR)

    print(f"Built {PWA_HTML.relative_to(ROOT)} ({PWA_HTML.stat().st_size:,} bytes)")
    print(f"Synchronized {DOCS_DIR.relative_to(ROOT)}/ from {PWA_DIR.relative_to(ROOT)}/")
    print("Assembled V18 rules, V19 Director/world, V20 gameplay/layout, V21 hardening, V23 Director-first gameplay, and V24 The Chronicler custom AI Director, V25 campaign ruleset contract, and V29 canonical condition engine V29.1 live grapple gameplay adapters, V29.38 solo death-save lifecycle, V29.39 active solo monster attack parity, and V29.40 timed stable recovery.")


if __name__ == "__main__":
    main()
