/* SOLO REALMS V29.1 — live solo grapple actions and movement integration.
 * Kept separate from the canonical condition registry so the combat adapters can
 * be tested and revised without changing condition storage semantics.
 */
const SR29_GRAPPLE_GAMEPLAY_VERSION='29.1.0';

function sr29SoloGrapplerId(actor){
  return String(actor?.id||actor?.name||'');
}
function sr29SoloSize(actor){
  const raw=actor?.size??actor?.sizeCategory??actor?.statBlock?.size;
  return String(raw||'').trim().toLowerCase();
}
function sr29CanPushTarget(target){
  const size=sr29SoloSize(target).split(/[ (]/)[0],rank={tiny:0,small:1,medium:2,large:3,huge:4,gargantuan:5};
  return Object.prototype.hasOwnProperty.call(rank,size)&&rank[size]<=rank.large;
}
function sr29WeaponMasteryFor(actor,weapon){
  const mastery=(typeof SR14_WEAPON_MASTERY!=='undefined'?SR14_WEAPON_MASTERY?.[weapon]:null)||(typeof SR6_MASTERY!=='undefined'?SR6_MASTERY?.[weapon]:null)||WEAPONS?.[weapon]?.mastery||null;
  if(!mastery)return null;
  const cls=String(actor?.classId||''),level=Number(actor?.classLevels?.[cls])||Number(actor?.level)||1;
  const classFeature=['Barbarian','Fighter','Paladin','Ranger','Rogue'].includes(cls)&&level>=1;
  const explicit=actor?.weaponMasteryFeature===true||(Array.isArray(actor?.features)&&actor.features.some(x=>String(x).toLowerCase()==='weapon mastery'));
  if(!classFeature&&!explicit)return null;
  const chosen=Array.isArray(actor?.weaponMasteries)?actor.weaponMasteries:[];
  if(chosen.length&&!chosen.includes(weapon))return null;
  if(!chosen.length&&actor?.weaponMastery!==mastery)return null;
  return mastery;
}
function sr29SoloActiveGrapples(actor){
  const id=sr29SoloGrapplerId(actor);
  const targets=[...(state?.combat?.enemies||[]),state?.character].filter(Boolean);
  return targets.flatMap(target=>sr29Entries(target).filter(item=>item.name==='grappled'&&String(item.grapplerId||item.sourceId||'')===id));
}
function sr29EquipmentIsEquipped(item,defaultWhenSlotted=false){
  if(item===false||item==null)return false;
  if(typeof item!=='object')return String(item).trim()!==''&&!/^(none|empty|unarmed)$/i.test(String(item).trim());
  if(item.equipped===false||item.isEquipped===false)return false;
  if(item.equipped===true||item.isEquipped===true)return true;
  const slot=String(item.equippedSlot??item.slot??'').toLowerCase();
  return !!defaultWhenSlotted;
}
function sr29SoloFreeHands(actor){
  const equipment=actor?.equipment||{};
  const mainSource=equipment.mainHand!==undefined?equipment.mainHand:actor?.weapon;
  const mainEquipped=sr29EquipmentIsEquipped(mainSource,true);
  const weaponName=String((typeof mainSource==='object'?(mainSource.name??mainSource.item??mainSource.id):mainSource)||'').trim();
  const weapon=WEAPONS?.[weaponName]||{};
  const unarmed=!mainEquipped||!weaponName||/^(none|unarmed|unarmed strike)$/i.test(weaponName);
  const declaredHands=Number(mainSource?.hands??mainSource?.handedness??weapon.hands??weapon.handedness);
  const propertyValues=[
    ...(Array.isArray(weapon.properties)?weapon.properties:typeof weapon.properties==='string'?[weapon.properties]:[]),
    ...(Array.isArray(mainSource?.properties)?mainSource.properties:typeof mainSource?.properties==='string'?[mainSource.properties]:[])
  ].map(x=>String(x).toLowerCase());
  const handedness=String(mainSource?.handedness??weapon.handedness??'').toLowerCase().replace(/[\s_-]+/g,'');
  const twoHanded=!/^hand crossbow$/i.test(weaponName)&&(weapon.twoHanded===true||mainSource?.twoHanded===true||
    (Number.isFinite(declaredHands)&&declaredHands===2)||handedness==='twohanded'||handedness==='2handed'||
    propertyValues.some(value=>/two[- ]handed/.test(value))||
    /two-handed/i.test(String(weapon.desc||weapon.description||mainSource?.description||mainSource?.desc||''))||
    /^(greatsword|greataxe|longbow|light crossbow|heavy crossbow)$/i.test(weaponName));
  const mainHands=unarmed?0:(Number.isFinite(declaredHands)&&declaredHands>0
    ?Math.min(2,Math.floor(declaredHands)):(twoHanded?2:1));
  const offHandItem=actor?.offHandWeapon??equipment.offHand;
  const offHand=sr29EquipmentIsEquipped(offHandItem,true)?1:0;
  const inventory=Array.isArray(actor?.inventory)?actor.inventory:[];
  const isEquippedShield=item=>{
    if(!item||typeof item!=='object')return false;
    const kind=String(item.type??item.category??item.kind??'').toLowerCase();
    const shield=kind==='shield'||String(item.name||'').toLowerCase().includes('shield');
    return shield&&sr29EquipmentIsEquipped(item,false);
  };
  const equipmentShield=equipment.shield;
  const shieldEquipped=actor?.shieldEquipped===true||actor?.equippedShield===true||
    actor?.shield===true||actor?.offHandShield===true||
    (equipmentShield===true)||(equipmentShield&&typeof equipmentShield==='object'&&sr29EquipmentIsEquipped(equipmentShield,true))||
    inventory.some(isEquippedShield);
  // A shield occupying the off-hand is one occupied hand, not two separate items.
  const offHandIsShield=!!(offHandItem&&((typeof offHandItem==='string'&&/shield/i.test(offHandItem))||(typeof offHandItem==='object'&&
    (String(offHandItem.type??offHandItem.category??'').toLowerCase()==='shield'||/shield/i.test(String(offHandItem.name||''))))));
  const occupied=Math.max(0,mainHands)+offHand+(shieldEquipped&&!offHandIsShield?1:0);
  return Math.max(0,2-Math.min(2,occupied));
}
function sr29SoloSaveBonus(target,ability){
  const key=String(ability||'').toUpperCase(),stats=target?.stats||target?.abilityScores||{};
  const score=Number(stats[key]??10),saveMap=target?.saves||target?.savingThrows||target?.statBlock?.saves||target?.statBlock?.saving_throws||{};
  const saved=Number(saveMap[key]??saveMap[key.toLowerCase()]);
  const trained=target===state.character&&CLASS_SAVES?.[target.classId]?.includes(key);
  return Number.isFinite(saved)?saved:Math.floor((score-10)/2)+(trained?profBonus():0);
}
function sr29SoloChooseTargetSaveAbility(target){
  const strAuto=sr29AutoFailSave(target,'STR'),dexAuto=sr29AutoFailSave(target,'DEX');
  if(strAuto&&!dexAuto)return 'DEX';
  if(dexAuto&&!strAuto)return 'STR';
  const str=sr29SoloSaveBonus(target,'STR'),dex=sr29SoloSaveBonus(target,'DEX');
  if(sr29Has(target,'restrained'))return str>=dex-4?'STR':'DEX';
  return dex>str?'DEX':'STR';
}
function sr29SoloTargetSave(target,ability,dc){
  const key=String(ability||'').toUpperCase();
  const stats=target?.stats||target?.abilityScores||{STR:10,DEX:10,CON:10,INT:10,WIS:10,CHA:10};
  const score=Number(stats[key]??10);
  const bonus=sr29SoloSaveBonus(target,key);
  const roll=die(20),saveTarget=target?.stats?target:{...target,stats};
  const resolved=typeof sr25ResolveCreatureSavingThrow==='function'
    ?sr25ResolveCreatureSavingThrow(saveTarget,key,[roll],bonus,dc,{useLegendaryResistance:true})
    :{success:roll+bonus>=dc,total:roll+bonus};
  return {ability:key,roll,bonus,total:Number(resolved.total??(roll+bonus)),success:resolved.success===true,autoFail:resolved.autoFail===true};
}
function sr29SoloStartPlayerGrapple(){
  const b=state?.combat,c=state?.character,e=targetEnemy();
  if(!b||b.mp||!c||!e||e.hp<=0){toast('A living solo-combat target is required.');return false;}
  if(!sr29CanAct(c,'action')){toast('Your condition prevents you from taking this action.');return false;}
  const grapplerSize=sr29SoloSize(c)||'medium',targetSize=sr29SoloSize(e)||'medium';
  const reach=5,distance=Number(e.distance??5),freeHands=sr29SoloFreeHands(c);
  const activeGrapples=sr29SoloActiveGrapples(c);
  const eligibility=sr29GrappleEligibility(c,e,{grapplerSize,targetSize,freeHands,activeGrapples,distance,reach});
  if(!eligibility.legal){toast(({ 'target-too-large':'The target is too large to grapple.','no-free-hand':'You need a free hand.','out-of-reach':'Move within 5 feet first.'})[eligibility.reason]||'You cannot grapple that target.');return false;}
  const attackRoll=sr7RollD20(sr7AttackMode(c,e)),attackBonus=mod(c.stats.STR)+profBonus(),attackTotal=attackRoll+attackBonus;
  const hit=attackRoll===20||(attackRoll!==1&&attackTotal>=Number(e.ac||10));
  log(`Unarmed Strike (grapple): d20 ${attackRoll} + ${attackBonus} = ${attackTotal} vs AC ${e.ac||10}. ${hit?'Hit.':'Miss.'}`,hit?'goodlog':'badlog');
  if(!hit){afterPlayerAction();render();save();return true;}
  // Solo combat targets are Director-controlled creatures: they choose their
  // stronger legal save rather than asking the player controlling the grappler.
  const ability=sr29SoloChooseTargetSaveAbility(e);
  const escapeDC=sr29GrappleEscapeDC(c,{proficiencyBonus:profBonus()});
  const save=sr29SoloTargetSave(e,ability,escapeDC);
  const result=sr29StartGrapple(c,e,{attackHit:true,grapplerSize,targetSize,freeHands,activeGrapples,distance,reach,proficiencyBonus:profBonus(),strengthScore:c.stats.STR,targetSave:save,source:'Unarmed Strike',handSlot:'main'});
  if(result.started)log(`${c.name} grapples ${e.name}; ${ability} save ${save.roll} + ${save.bonus} = ${save.total} vs DC ${result.escapeDC}. The target is Grappled.`,'goodlog');
  else if(result.reason==='target-saved')log(`${e.name} resists the grapple with a ${ability} save (${save.total} vs DC ${result.escapeDC}).`,'rolllog');
  else log(`Grapple attempt did not apply: ${result.reason||'unknown reason'}.`,'muted');
  afterPlayerAction();render();save();return true;
}
function sr29SoloEscapeGrapple(){
  const c=state?.character,b=state?.combat;
  if(!c||!b||b.mp)return false;
  const grapple=sr29Entries(c).find(item=>item.name==='grappled');
  if(!grapple){toast('You are not Grappled.');return false;}
  if(!sr29CanAct(c,'action')){toast('Your condition prevents you from taking this action.');return false;}
  const choice=typeof prompt==='function'?prompt('Escape using Athletics or Acrobatics?','Athletics'):'Athletics';
  const skill=String(choice||'').trim().toLowerCase();
  if(!['athletics','acrobatics'].includes(skill)){toast('Choose Athletics or Acrobatics.');return false;}
  const skillKey=skill==='athletics'?'Athletics':'Acrobatics',dc=Number(grapple.escapeDC)||12;
  const check=sr29CanonicalAbilityCheck(c,skillKey,dc,{roll:die(20),secondRoll:die(20)});
  const roll=Number(check.roll)||1,bonus=Number(check.bonus)||0;
  const result=sr29EscapeGrapple(c,{instanceId:grapple.id,ability:skillKey,roll,bonus,dc,success:check.success===true});
  if(result.escaped)log(`${c.name} escapes the grapple with ${skillKey}: ${roll} + ${bonus} = ${result.total} vs DC ${result.dc}.`,'goodlog');
  else log(`${c.name} fails to escape with ${skillKey}: ${roll} + ${bonus} = ${result.total} vs DC ${result.dc}. The grapple remains.`,'badlog');
  afterPlayerAction();render();save();return true;
}


/* V29.9 — solo theater-of-the-mind Shove uses the 2024 Unarmed Strike save procedure. */
function sr29SoloShove(mode='push'){
  const b=state?.combat,c=state?.character,e=targetEnemy();
  if(!b||b.mp||!c||!e||e.hp<=0){toast('A living solo-combat target is required.');return false;}
  if(!['push','prone'].includes(mode))return false;
  if(c.actionSpent||!sr29CanAct(c,'action')){toast('Your condition or spent Action prevents this maneuver.');return false;}
  const ranks={tiny:0,small:1,medium:2,large:3,huge:4,gargantuan:5};
  const ownRank=ranks[sr29SoloSize(c)]??2,targetRank=ranks[sr29SoloSize(e)]??2;
  if(targetRank>ownRank+1){toast('That creature is too large to shove.');return false;}
  const distance=Number.isFinite(Number(e.distance))?Math.max(0,Number(e.distance)):5;
  if(distance>5){toast('Move within 5 feet of the target first.');return false;}
  const dc=sr29GrappleEscapeDC(c,{proficiencyBonus:profBonus(),strengthScore:Number(c.stats?.STR)||10});
  const ability=sr29SoloChooseTargetSaveAbility(e),saveResult=sr29SoloTargetSave(e,ability,dc);
  log(`${c.name} attempts to shove ${e.name}; ${ability} save ${saveResult.total} vs DC ${dc}: ${saveResult.success?'success':'failure'}.`,saveResult.success?'rolllog':'goodlog');
  if(!saveResult.success){
    if(mode==='push'){
      const before=distance;
      e.distance=before+5;
      log(`${e.name} is pushed 5 feet away (${before} → ${e.distance} feet).`,'goodlog');
      sr29ReconcileAbstractGrapples();
      sr29ReconcileCombatGrapples();
    }else{
      if(typeof sr29Apply==='function')sr29Apply(e,'prone',1,c.name,{sourceId:String(c.id||c.name||'solo-player')});
      else sr11Add(e,'prone',1,c.name);
      log(`${e.name} is knocked Prone.`,'goodlog');
    }
  }else log(`${e.name} resists the shove.`,'rolllog');
  if(!globalThis.__SR29_TEST){afterPlayerAction();render();save();}return true;
}

const sr29SoloCombatPageBase=combatPage;
combatPage=function(){
  const html=sr29SoloCombatPageBase();
  if(!state?.combat||state.combat.mp||!state.character)return html;
  const c=state.character,grappled=sr29Entries(c).some(item=>item.name==='grappled'),hasTarget=!!targetEnemy();
  const canGrapple=hasTarget&&!grappled;
  const controls='<section class="card"><h3>Grapple & Shove</h3><p class="smalltext muted">Grapple: hit with an Unarmed Strike, then the target chooses a Strength or Dexterity save. Shove: the target chooses a Strength or Dexterity save against your Shove DC; on a failure, push it 5 feet or knock it Prone.</p><div class="item-actions">'+
    (canGrapple?'<button class="btn small" data-action="sr29-grapple">Unarmed Strike · Grapple</button>':'')+
    (hasTarget?'<button class="btn small" data-action="sr29-shove-push">Shove · Push 5 ft</button><button class="btn small" data-action="sr29-shove-prone">Shove · Knock Prone</button>':'')+
    (grappled?'<button class="btn small" data-action="sr29-escape-grapple">Escape Grapple · Action</button>':'')+
    '</div></section>';
  return html+controls+sr29TeleportDestinationPanel();
};
document.addEventListener('click',function(event){
  const button=event.target?.closest?.('button[data-action="sr29-grapple"],button[data-action="sr29-escape-grapple"],button[data-action="sr29-shove-push"],button[data-action="sr29-shove-prone"]');
  if(!button)return;
  event.preventDefault();event.stopImmediatePropagation();
  try{if(button.dataset.action==='sr29-grapple')sr29SoloStartPlayerGrapple();else if(button.dataset.action==='sr29-escape-grapple')sr29SoloEscapeGrapple();else sr29SoloShove(button.dataset.action==='sr29-shove-prone'?'prone':'push');}
  catch(error){console.error('V29 grapple action failed',error);toast('Grapple action failed safely; no action was consumed.');}
},true);

// In the abstract-distance solo combat mode, a grappled enemy stays adjacent while
// the grappler moves. The additional movement is charged before the turn budget is
// considered exhausted; the Tiny/two-sizes-smaller exceptions remain service-owned.
const sr29SoloMoveBase=sr7Move;
sr7Move=function(direction){
  const c=state?.character,b=state?.combat;
  if(!b||b.mp||!c)return sr29SoloMoveBase(direction);
  if(sr29Entries(c).some(item=>item.name==='grappled')){toast('You cannot move while Grappled. Use your action to escape first.');return false;}
  const id=sr29SoloGrapplerId(c),held=(b.enemies||[]).filter(enemy=>sr29Entries(enemy).some(item=>item.name==='grappled'&&String(item.grapplerId||item.sourceId||'')===id));
  if(!held.length||!['closer','retreat'].includes(direction))return sr29SoloMoveBase(direction);
  const enemy=held[0],baseSpeed=Math.max(0,(c.baseMovement||c.movement||30)+(c.movementBonus||0)-(sr7HasCondition(c,'prone')?15:0)-5*(Number(c.exhaustion)||0));
  const allowance=baseSpeed*(c.dashUsed?2:1),before=Number(c.movementSpent)||0,remaining=Math.max(0,allowance-before);
  const costs=held.map(target=>sr29GrappleMovementCost(c,target,1,{grapplerSize:sr29SoloSize(c)||'medium',targetSize:sr29SoloSize(target)||'medium'}));
  const multiplier=Math.max(1,...costs.filter(x=>x.valid).map(x=>x.multiplier));
  const planned=Math.min(baseSpeed,remaining/multiplier);
  if(!planned)return sr29SoloMoveBase(direction);
  const cost={valid:true,movementCost:planned*multiplier,speedHalved:multiplier>1};
  const oldDistance=Number(enemy.distance)||5,temporarySpent=allowance-planned;
  c.movementSpent=temporarySpent;
  sr29SoloMoveBase(direction);
  const moved=(Number(c.movementSpent)||0)>temporarySpent;
  if(moved){
    c.movementSpent=Math.min(allowance,before+cost.movementCost);
    held.forEach(target=>{target.distance=5;});
    log(`Dragging ${held.map(target=>target.name).join(' and ')} costs ${cost.movementCost} feet of movement${cost.speedHalved?' (speed halved)':''}.`,'rolllog');
    sr29ReconcileCombatGrapples(state);
    render();save();
  }else{c.movementSpent=before;enemy.distance=oldDistance;}
};


/* V29.2 — multiplayer hero grapple and escape adapters. */
function sr29MpSize(actor){
  const rank=Number(actor?.sizeRank);
  if(Number.isInteger(rank)&&rank>=0&&rank<=5)return ['tiny','small','medium','large','huge','gargantuan'][rank];
  return sr29SoloSize(actor)||'medium';
}
function sr29MpActiveGrapples(player){
  const id=String(player?.id||player?.name||'');
  const actors=[...new Set([...(state?.combat?.enemies||[]),...(state?.campaign?.multiplayer?.players||[]).map(p=>p.character),state?.character].filter(Boolean))];
  return actors.flatMap(target=>sr29Entries(target).filter(item=>item.name==='grappled'&&String(item.grapplerId||item.sourceId||'')===id));
}
function sr29MpPlayerById(id){
  return (state?.campaign?.multiplayer?.players||[]).find(item=>String(item?.id||'')===String(id||''))||null;
}
function sr29MpPruneGrappleChallenges(snapshot=state){
  const mp=snapshot?.combat?.mp;
  if(!mp)return {removed:0,remaining:0,reasons:[]};
  const players=snapshot?.campaign?.multiplayer?.players||[];
  const round=Number(snapshot?.combat?.round)||0;
  const pending=Array.isArray(mp.grappleChallenges)?mp.grappleChallenges:[];
  const retained=[],reasons=[];
  for(const challenge of pending){
    const attacker=players.find(item=>String(item?.id||'')===String(challenge?.attackerId||''));
    const target=players.find(item=>String(item?.id||'')===String(challenge?.targetId||''));
    let reason='';
    if(!challenge?.id||!attacker||!target||!attacker.character||!target.character)reason='participant-unavailable';
    else if(attacker.connected===false||target.connected===false)reason='participant-disconnected';
    else if(Number(attacker.character.hp)<=0||Number(target.character.hp)<=0)reason='participant-defeated';
    else if(sr29Has(attacker.character,'incapacitated'))reason='grappler-incapacitated';
    else if(round>0&&Number.isFinite(Number(challenge.createdRound))&&round>Number(challenge.createdRound))reason='challenge-expired';
    else {
      // A save prompt is not a grapple yet. Revalidate the live participants
      // before accepting the target's response so movement/forced displacement
      // or an incapacitated grappler cannot create an out-of-range grapple.
      const positions=snapshot.combat.mp.heroPositions||{};
      const attackerPos=positions[attacker.id]||attacker.pos||attacker.character.pos||attacker.character.position;
      const targetPos=positions[target.id]||target.pos||target.character.pos||target.character.position;
      if(attackerPos&&targetPos&&[attackerPos.x,attackerPos.y,targetPos.x,targetPos.y].every(value=>Number.isFinite(Number(value)))){
        const distance=Math.max(Math.abs(Number(attackerPos.x)-Number(targetPos.x)),Math.abs(Number(attackerPos.y)-Number(targetPos.y)))*5;
        const reach=Number(challenge.reach??5);
        if(Number.isFinite(reach)&&reach>0&&distance>reach)reason='grapple-range-exceeded';
      }
    }
    if(reason)reasons.push({id:String(challenge?.id||''),reason});
    else retained.push(challenge);
  }
  mp.grappleChallenges=retained;
  if(reasons.length)log(reasons.length+' pending grapple save challenge(s) cancelled: '+reasons.map(item=>item.reason).join(', ')+'.','muted');
  return {removed:reasons.length,remaining:retained.length,reasons};
}
function sr29MpVoluntaryMovementEligibility(player){
  const grapple=sr29Entries(player?.character).find(item=>item.name==='grappled');
  return grapple?{legal:false,reason:'grappled',grappleId:String(grapple.id||'')}:{legal:true,reason:null,grappleId:null};
}
function sr29MpGrappleMovePlan(player,from,to,stepCost=5,standCost=0,snapshot=state){
  const id=String(player?.id||'');
  if(!id||!snapshot?.combat?.mp)return {legal:true,drag:false,movementCost:Number(stepCost)+Number(standCost)};
  const targets=[];
  for(const other of snapshot.campaign?.multiplayer?.players||[]){
    if(String(other?.id||'')===id||other?.connected===false||!other?.character||other.character.hp<=0)continue;
    const grapple=sr29Entries(other.character).find(item=>item.name==='grappled'&&String(item.grapplerId||item.sourceId||'')===id);
    if(grapple)targets.push({actor:other.character,player:other,grapple,pos:snapshot.combat.mp.heroPositions?.[other.id]||other.pos||other.character.pos});
  }
  for(const enemy of snapshot.combat?.enemies||[]){
    if(!enemy||enemy.hp<=0)continue;
    const grapple=sr29Entries(enemy).find(item=>item.name==='grappled'&&String(item.grapplerId||item.sourceId||'')===id);
    if(grapple)targets.push({actor:enemy,enemy,grapple,pos:enemy.pos||enemy.position});
  }
  if(!targets.length)return {legal:true,drag:false,movementCost:Number(stepCost)+Number(standCost)};
  if(targets.length!==1)return {legal:false,drag:true,reason:'multiple-targets',targets:targets.length};
  const held=targets[0],reach=Number(held.grapple.grappleRange??held.grapple.grappleReach??5);
  const distance=held.pos?sr12Distance(from,held.pos):null;
  if(!Number.isFinite(distance)||distance>reach)return {legal:false,drag:true,reason:'out-of-reach'};
  const movement=sr29GrappleMovementCost(player.character,held.actor,Number(stepCost)+Number(standCost),{
    grapplerSize:sr29MpSize(player.character),targetSize:sr29MpSize(held.actor)
  });
  if(!movement.valid)return {legal:false,drag:true,reason:movement.reason};
  return {legal:true,drag:true,target:held,multiplier:movement.multiplier,movementCost:movement.movementCost,
    speedHalved:movement.speedHalved,from:{x:Number(from.x),y:Number(from.y)},to:{x:Number(to.x),y:Number(to.y)}};
}

function sr29MpStartGrapple(player,targetId=null){
  const b=state?.combat,c=player?.character;
  const targetPlayer=targetId?sr29MpPlayerById(targetId):null;
  const e=targetPlayer?.character||(targetId?null:sr4Target());
  if(!b?.mp||!player||!c||!e||e.hp<=0||targetPlayer?.connected===false||targetPlayer?.id===player.id)return false;
  if(sr12TurnActor()?.id!==player.id){toast('It is not your initiative turn.');return false;}
  if(c.actionSpent){toast('Your Action is already spent.');return false;}
  if(!sr29CanAct(c,'action')){toast('Your condition prevents you from taking this action.');return false;}
  const from=sr12PlayerPos(player.id),to=targetPlayer?sr12PlayerPos(targetPlayer.id):e.pos,distance=sr12Distance(from,to),reach=5;
  const grappler={...c,id:player.id,name:player.name||c.name};
  const grapplerSize=sr29MpSize(c),targetSize=sr29MpSize(e);
  const freeHands=c.freeHands===false?0:Number.isFinite(Number(c.freeHands))?Math.max(0,Number(c.freeHands)):sr29SoloFreeHands(c);
  const activeGrapples=sr29MpActiveGrapples(player);
  const eligibility=sr29GrappleEligibility(grappler,e,{grapplerSize,targetSize,freeHands,activeGrapples,distance,reach});
  if(!eligibility.legal){toast(({ 'target-too-large':'The target is too large to grapple.','no-free-hand':'You need a free hand.','out-of-reach':'Move within 5 feet first.'})[eligibility.reason]||'You cannot grapple that target.');return false;}
  const bonus=mod(c.stats.STR)+profBonus();
  const attack=sr11RollAttack(bonus,c,e,true);
  const targetAC=targetPlayer?Number(e.ac)||sr4WithCharRead(targetPlayer,computeAC):Number(e.ac||10);
  const hit=attack.r===20||(attack.r!==1&&attack.total>=targetAC);
  c.actionSpent=true;
  log(player.name+' makes an Unarmed Strike to grapple '+(targetPlayer?targetPlayer.name:e.name)+': d20 '+attack.r+' + '+bonus+' = '+attack.total+' vs AC '+targetAC+'. '+(hit?'Hit.':'Miss.'),hit?'goodlog':'badlog');
  if(hit&&targetPlayer){
    const mp=b.mp,seq=(Number(mp.grappleChallengeSeq)||0)+1;mp.grappleChallengeSeq=seq;
    const escapeDC=sr29GrappleEscapeDC(grappler,{proficiencyBonus:profBonus(),strengthScore:c.stats.STR});
    mp.grappleChallenges=Array.isArray(mp.grappleChallenges)?mp.grappleChallenges:[];
    mp.grappleChallenges=mp.grappleChallenges.filter(item=>item.targetId!==targetPlayer.id);
    mp.grappleChallenges.push({id:'grapple-'+String(b.round||1)+'-'+String(player.id)+'-'+seq,attackerId:player.id,targetId:targetPlayer.id,attackerName:player.name||c.name,targetName:targetPlayer.name,escapeDC,reach,grapplerSize,targetSize,freeHands,distance,createdRound:Number(b.round)||1});
    log(targetPlayer.name+' must immediately choose a Strength or Dexterity saving throw against DC '+escapeDC+'.','rolllog');
  }else if(hit){
    const ability=sr29SoloChooseTargetSaveAbility(e),escapeDC=sr29GrappleEscapeDC(grappler,{proficiencyBonus:profBonus()}),targetSave=sr29SoloTargetSave(e,ability,escapeDC);
    const result=sr29StartGrapple(grappler,e,{attackHit:true,grapplerSize,targetSize,freeHands,activeGrapples,distance,reach,proficiencyBonus:profBonus(),strengthScore:c.stats.STR,targetSave,source:'Unarmed Strike',handSlot:'main'});
    if(result.started)log(player.name+' grapples '+e.name+'; its '+ability+' save is '+targetSave.total+' vs DC '+result.escapeDC+'.','goodlog');
    else if(result.reason==='target-saved')log(e.name+' resists the grapple with its '+ability+' save ('+targetSave.total+' vs DC '+result.escapeDC+').','rolllog');
    else log('Grapple attempt did not apply: '+(result.reason||'unknown reason')+'.','muted');
  }
  sr29ReconcileCombatGrapples(state);
  return true;
}
function sr29MpResolveGrappleSave(player,msg={}){
  const mp=state?.combat?.mp,challengeId=String(msg.challengeId||''),ability=String(msg.ability||'').toUpperCase();
  if(!mp||!player||!['STR','DEX'].includes(ability))return false;
  sr29MpPruneGrappleChallenges();
  const challenges=Array.isArray(mp.grappleChallenges)?mp.grappleChallenges:[];
  const challenge=challenges.find(item=>item.id===challengeId&&item.targetId===player.id);
  if(!challenge||player.character?.hp<=0)return false;
  const target=player.character,attacker=sr29MpPlayerById(challenge.attackerId);
  if(!attacker?.character)return false;
  const roll=die(20),bonus=sr4WithCharRead(player,()=>sr29SoloSaveBonus(target,ability));
  const resolved=sr25ResolveCreatureSavingThrow(target,ability,[roll],bonus,challenge.escapeDC,{useLegendaryResistance:true});
  const targetSave={ability,roll,bonus,total:Number(resolved.total??(roll+bonus)),success:resolved.success===true,autoFail:resolved.autoFail===true};
  const grappler={...attacker.character,id:attacker.id,name:attacker.name||attacker.character.name};
  const activeGrapples=sr29MpActiveGrapples(attacker);
  const result=sr29StartGrapple(grappler,target,{attackHit:true,grapplerSize:challenge.grapplerSize,targetSize:challenge.targetSize,freeHands:challenge.freeHands,activeGrapples,distance:challenge.distance,reach:challenge.reach,proficiencyBonus:sr4WithCharRead(attacker,profBonus),strengthScore:attacker.character.stats.STR,targetSave,source:'Unarmed Strike',handSlot:'main'});
  mp.grappleChallenges=challenges.filter(item=>item.id!==challengeId);
  if(result.started)log(player.name+' fails the '+ability+' save ('+targetSave.total+' vs DC '+challenge.escapeDC+') and is Grappled by '+attacker.name+'.','badlog');
  else if(result.reason==='target-saved')log(player.name+' succeeds on the '+ability+' save ('+targetSave.total+' vs DC '+challenge.escapeDC+') and resists '+attacker.name+'’s grapple.','goodlog');
  else log('Grapple save could not be resolved: '+(result.reason||'unknown reason')+'.','muted');
  sr29ReconcileCombatGrapples(state);
  sr4Broadcast();save();render();
  return true;
}
function sr29MpEscapeGrapple(player,ability){
  const c=player?.character,b=state?.combat;
  if(!b?.mp||!player||!c||sr12TurnActor()?.id!==player.id)return false;
  if(c.actionSpent){toast('Your Action is already spent.');return false;}
  if(!sr29CanAct(c,'action')){toast('Your condition prevents you from taking this action.');return false;}
  const grapple=sr29Entries(c).find(item=>item.name==='grappled');
  if(!grapple){toast('You are not Grappled.');return false;}
  const skill=String(ability||'Athletics').toLowerCase()==='acrobatics'?'Acrobatics':'Athletics';
  const dc=Number(grapple.escapeDC??c.grappleDC??12);
  const check=sr29CanonicalAbilityCheck(c,skill,dc,{roll:die(20),secondRoll:die(20)});
  const result=sr29EscapeGrapple(c,{instanceId:grapple.id,ability:skill,roll:Number(check.roll)||1,bonus:Number(check.bonus)||0,dc,success:check.success===true});
  c.actionSpent=true;
  if(result.escaped)log(`${player.name} escapes the grapple with ${skill}: ${result.total} vs DC ${dc}.`,'goodlog');
  else log(`${player.name} fails to escape the grapple with ${skill}: ${result.total} vs DC ${dc}. The grapple remains.`,'badlog');
  return true;
}
if(typeof sr13ProcessEnemyGroup==='function'&&typeof sr131OldEnemyTurn==='function'){
  const sr29MpPriorEnemyGroup=sr13ProcessEnemyGroup;
  sr13ProcessEnemyGroup=function(actor){
    const b=state?.combat;if(!b?.mp||!actor)return sr29MpPriorEnemyGroup(actor);
    let acted=0;const indexes=Array.isArray(actor.indexes)?actor.indexes:[Number(actor.index)];
    for(const index of indexes){
      const enemy=b.enemies?.[index];if(!enemy||enemy.hp<=0)continue;
      enemy.reactionAvailable=true;
      const grapple=sr29Entries(enemy).find(item=>item.name==='grappled');
      if(grapple){
        const athletics=Number(enemy.skills?.Athletics??enemy.skillBonuses?.Athletics??enemy.athletics??mod(enemy.stats?.STR||10));
        const acrobatics=Number(enemy.skills?.Acrobatics??enemy.skillBonuses?.Acrobatics??enemy.acrobatics??mod(enemy.stats?.DEX||10));
        const skill=athletics>=acrobatics?'Athletics':'Acrobatics',dc=Number(grapple.escapeDC??enemy.grappleDC??12);
        const skillBonus=skill==='Athletics'?athletics:acrobatics,check=sr29CanonicalAbilityCheck(enemy,skill,dc,{roll:die(20),secondRoll:die(20),bonusOverride:skillBonus});
        const result=sr29EscapeGrapple(enemy,{instanceId:grapple.id,ability:skill,roll:Number(check.roll)||1,bonus:Number(check.bonus)||0,dc,success:check.success===true});
        if(result.escaped)log(`${enemy.name} escapes the grapple with ${skill} (${result.total} vs DC ${dc}) using its action.`,'rolllog');
        else log(`${enemy.name} fails to escape the grapple with ${skill} (${result.total} vs DC ${dc}) and uses its action to try.`,'rolllog');
        continue;
      }
      if(sr13HasCondition(enemy,'incapacitated')||sr13HasCondition(enemy,'stunned')||sr13HasCondition(enemy,'paralyzed')||sr13HasCondition(enemy,'unconscious')){log(`${enemy.name} cannot act while incapacitated.`,'rolllog');continue;}
      const wasProne=sr11Has(enemy,'prone'),oldSpeed=enemy.speed;
      if(wasProne){sr131RemoveCondition(enemy,'prone');enemy.speed=Math.floor((Number(enemy.speed)||30)/2);log(`${enemy.name} stands from prone, using half its movement.`,'rolllog');}
      try{sr131OldEnemyTurn(enemy);acted++;}finally{if(wasProne)enemy.speed=oldSpeed;}
      if(!state.combat?.mp)break;
    }
    return acted;
  };
}
function sr29AppendageCanGrapple(appendage,explicitList=false){
  if(appendage===false||appendage==null)return false;
  if(typeof appendage==='string'){
    const kind=appendage.toLowerCase();
    return /hand|arm|tentacle|pseudopod|grasping limb|manipulator/.test(kind);
  }
  if(typeof appendage!=='object')return false;
  if(appendage.canGrapple===false||appendage.grappleCapable===false||appendage.usableForGrapple===false||appendage.functional===false)return false;
  if(appendage.canGrapple===true||appendage.grappleCapable===true||appendage.usableForGrapple===true)return true;
  const kind=String(appendage.type??appendage.kind??appendage.name??'').toLowerCase();
  if(/wing|leg|foot|hoof|fin|antenna|horn|tail|head|jaw/.test(kind))return false;
  // Generic anatomy records are valid evidence when the appendage is inherently grasping;
  // the explicit grappleAppendages list is not required to repeat that capability flag.
  return /hand|arm|tentacle|pseudopod|grasping limb|manipulator/.test(kind);
}
function sr29CountGrappleAppendages(collection,explicitList=false){
  if(Array.isArray(collection))return collection.filter(item=>sr29AppendageCanGrapple(item,explicitList)).length;
  if(collection&&typeof collection==='object')return Object.values(collection).filter(item=>sr29AppendageCanGrapple(item,explicitList)).length;
  return null;
}
function sr29CreatureGrappleAppendageCapacity(actor){
  const explicit=actor?.grappleAppendageCount??actor?.appendageCount??actor?.handCount??actor?.hands??actor?.tentacleCount;
  if(explicit!==undefined&&explicit!==null&&Number.isFinite(Number(explicit)))return Math.max(0,Math.floor(Number(explicit)));
  if(Array.isArray(actor?.grappleAppendages))return sr29CountGrappleAppendages(actor.grappleAppendages,true);
  const anatomy=sr29CountGrappleAppendages(actor?.appendages,false);
  if(anatomy!==null&&anatomy>0)return anatomy;
  const kind=String(actor?.type||actor?.kind||actor?.name||'').toLowerCase();
  return /humanoid|giant|goblin|orc|human|elf|dwarf|gnoll|bandit|guard|veteran|cultist/.test(kind)?2:1;
}
function sr29NextMonsterAppendageSlot(actor,active=[]){
  const capacity=sr29CreatureGrappleAppendageCapacity(actor),occupied=new Set();
  for(const grapple of active){
    const slot=String(grapple?.handSlot||'');
    const match=slot.match(/^monster-appendage-(\d+)$/);
    if(match){const index=Number(match[1]);if(index>=1&&index<=capacity)occupied.add(index);}
  }
  // Older/manual grapple instances may not have a slot. Reserve the first
  // remaining slot for each such instance rather than allowing it to be reused.
  for(const grapple of active){
    if(/^monster-appendage-\d+$/.test(String(grapple?.handSlot||'')))continue;
    for(let index=1;index<=capacity;index++)if(!occupied.has(index)){occupied.add(index);break;}
  }
  for(let index=1;index<=capacity;index++)if(!occupied.has(index))return 'monster-appendage-'+index;
  return null;
}
if(typeof sr18ResolveMonsterAction==='function'&&typeof sr29Apply==='function'){
  const sr29PriorMonsterAction=sr18ResolveMonsterAction;
  sr18ResolveMonsterAction=function(enemy,action,target){
    const desc=sr18Text(action?.description),save=sr14ParseMonsterSave(desc),condition=sr18ParseCondition(desc);
    if(condition!=='grappled')return sr29PriorMonsterAction.apply(this,arguments);
    const hero=target?.player,p=hero,c=hero?.character;
    if(!p||!c)return sr29PriorMonsterAction.apply(this,arguments);
    const grapplerId=String(enemy?.id||enemy?.name||'unknown-grappler');
    const active=sr29MpActiveGrapples({id:grapplerId}),capacity=sr29CreatureGrappleAppendageCapacity(enemy);
    const handSlot=sr29NextMonsterAppendageSlot(enemy,active);
    if(!handSlot){log(`${enemy.name} has no free appendage to grapple another creature.`,'muted');return false;}
    const range=sr18ParseActionRange(action),dist=enemy.pos&&target.pos?sr12Distance(enemy.pos,target.pos):0;
    if(!range.ranged&&dist>range.reach){
      if(state.combat?.mp)sr12EnemyStep(enemy,target.pos);
      else if(typeof sr10EnemyMove==='function')sr10EnemyMove(enemy);
      return false;
    }
    if(enemy.pos&&target.pos&&!sr11HasLOS(enemy.pos,target.pos))return false;
    const escapeDC=Number(desc.match(/escape\s+DC\s*(\d+)/i)?.[1]||enemy.grappleDC||save?.dc||8+mod(enemy.stats?.STR||10)+Number(enemy.proficiencyBonus||enemy.profBonus||2));
    const grappleRange=Math.max(5,Number(range.ranged?range.normalRange:range.reach)||5);
    if(save){
      const priorApply=sr29Apply;
      sr29Apply=function(creature,name,duration,source,options={}){
        if(String(name).toLowerCase()==='grappled'&&String(options.grapplerId||options.sourceId||'')===grapplerId){
          options={...options,escapeDC,grapplerSize:sr29MpSize(enemy),targetSize:sr29MpSize(creature),handSlot};
        }
        return priorApply.call(this,creature,name,duration,source,options);
      };
      try{return sr29PriorMonsterAction.apply(this,arguments);}
      finally{sr29Apply=priorApply;}
    }
    if(!sr18CanUseAction(enemy))return false;
    const bonus=Number(action.attack_bonus??enemy.attack)||0,attack=sr11RollAttack(bonus,enemy,c,!range.ranged);
    const ac=sr12WithHero(hero,()=>computeAC())+(c.buffRounds>0?2:0)+(state.combat?.mp?sr11Cover(target.pos,enemy.pos):0);
    const resolved=sr25ResolveAttackRecord(attack,ac);
    if(!resolved.success){log(`${enemy.name} uses ${action.name} against ${hero.name}: miss.`,'rolllog');return true;}
    let amount=rollDice(sr14MonsterActionDamage(action)||'1d4');if(resolved.critical)amount+=rollDice(sr14MonsterActionDamage(action)||'1d4');
    const actual=sr18MonsterApplyDamage(target,amount,sr18Text(action.damage?.[0]?.type||'physical').toLowerCase(),enemy);
    const eligibility=sr29GrappleEligibility(enemy,c,{grapplerSize:sr29MpSize(enemy),targetSize:sr29MpSize(c),freeHands:capacity,activeGrapples:active,distance:dist,reach:grappleRange});
    if(eligibility.legal){
      sr29Apply(c,'grappled','permanent',enemy.name,{sourceId:grapplerId,grapplerId,grappleRange,escapeDC,grapplerSize:sr29MpSize(enemy),targetSize:sr29MpSize(c),handSlot});
      log(`${enemy.name} hits ${hero.name} for ${actual} damage and grapples them (escape DC ${escapeDC}).`,'badlog');
    }else log(`${enemy.name} hits ${hero.name} for ${actual} damage, but cannot establish a grapple: ${eligibility.reason}.`,'badlog');
    return true;
  };
}
if(typeof sr12HeroAction==='function'){
  const sr29MpPriorHeroAction=sr12HeroAction;
  sr12HeroAction=function(player,action,spellName,targetId,data={}){
    sr29MpPruneGrappleChallenges();
    if(state?.combat?.mp&&(state.combat.mp.grappleChallenges||[]).some(item=>item.attackerId===player?.id)){
      toast('Wait for the target to resolve the grapple saving throw.');return false;
    }
    if(state?.combat?.mp&&action==='grapple'){
      const pending=(state.combat.mp.grappleChallenges||[]).some(item=>item.attackerId===player?.id);
      if(pending){toast('Wait for the target to resolve the grapple saving throw.');return false;}
      let result=false;sr12WithHero(player,()=>{result=sr29MpStartGrapple(player,targetId||null);});
      if(result){sr4Broadcast();save();render();}return result;
    }
    if(state?.combat?.mp&&action==='escape-grapple'){
      let result=false;sr12WithHero(player,()=>{result=sr29MpEscapeGrapple(player,data?.ability||'Athletics');});
      if(result){sr4Broadcast();save();render();}return result;
    }
    return sr29MpPriorHeroAction(player,action,spellName,targetId,data);
  };
}
if(typeof sr12HandleCombat==='function'){
  const sr29MpPriorHandleCombat=sr12HandleCombat;
  sr12HandleCombat=function(player,msg){
    if(msg?.action==='grapple-save')return sr29MpResolveGrappleSave(player,msg);
    if(msg?.action==='escape-grapple')return sr12HeroAction(player,'escape-grapple',null,null,{ability:msg.ability});
    if(msg?.action==='teleport-destination')return sr29ResolvePendingTeleport(player,msg.x,msg.y);
    if(msg?.action==='teleport-cancel')return sr29CancelPendingTeleport(player);
    return sr29MpPriorHandleCombat(player,msg);
  };
}
if(typeof sr12CombatPage==='function'){
  const sr29MpPriorCombatPage=sr12CombatPage;
  sr12CombatPage=function(){
    sr29MpPruneGrappleChallenges();
    let html=sr29MpPriorCombatPage();
    html=html.replace('>Grapple</button>','>Unarmed Strike · Grapple</button>');
    html=html.replace('<button class="btn small" data-action="mp-combat" data-move="escape-grapple">Escape grapple</button>',
      '<button class="btn small" data-action="sr29-mp-escape" data-ability="Athletics">Escape · Athletics</button><button class="btn small" data-action="sr29-mp-escape" data-ability="Acrobatics">Escape · Acrobatics</button>');
    const me=SR4.myPlayerId,players=state.campaign?.multiplayer?.players||[];
    const targets=players.filter(p=>p.id!==me&&p.connected&&p.character?.hp>0);
    const mine=sr12CurrentPlayer()?.id===me;
    const targetButtons=mine?targets.map(p=>'<button class="btn small" data-action="sr29-mp-grapple" data-target-id="'+sr29Html(p.id)+'" '+(sr12Distance(sr12PlayerPos(me),sr12PlayerPos(p.id))>5||!mine?'disabled':'')+'>Grapple '+sr29Html(p.name)+'</button>').join(''):'';
    const challenges=(state.combat.mp.grappleChallenges||[]).filter(item=>item.targetId===me);
    const savePrompts=challenges.map(item=>'<section class="card"><h3>Grapple saving throw</h3><p>'+sr29Html(item.attackerName)+' hit you with an Unarmed Strike. Choose Strength or Dexterity against DC '+Number(item.escapeDC)+'.</p><div class="item-actions"><button class="btn primary" data-action="sr29-mp-grapple-save" data-challenge-id="'+sr29Html(item.id)+'" data-ability="STR">Strength save</button><button class="btn primary" data-action="sr29-mp-grapple-save" data-challenge-id="'+sr29Html(item.id)+'" data-ability="DEX">Dexterity save</button></div></section>').join('');
    return html+(targetButtons?'<section class="card"><h3>Grapple a hero</h3><p class="smalltext muted">Select a connected party member within 5 feet. They choose their own Strength or Dexterity saving throw.</p><div class="item-actions">'+targetButtons+'</div></section>':'')+savePrompts+sr29TeleportDestinationPanel();
  };
}
document.addEventListener('click',function(event){
  const button=event.target?.closest?.('button[data-action="sr29-mp-escape"],button[data-action="sr29-mp-grapple"],button[data-action="sr29-mp-grapple-save"]');
  if(!button||!state?.combat?.mp)return;
  event.preventDefault();event.stopImmediatePropagation();
  const player=(state.campaign?.multiplayer?.players||[]).find(p=>p.id===SR4.myPlayerId);
  if(button.dataset.action==='sr29-mp-escape'){
    const ability=button.dataset.ability==='Acrobatics'?'Acrobatics':'Athletics';
    if(SR4.role==='guest')sr4Send({type:'COMBAT',action:'escape-grapple',ability});
    else if(player)sr12HeroAction(player,'escape-grapple',null,null,{ability});
  }else if(button.dataset.action==='sr29-mp-grapple'){
    const targetId=String(button.dataset.targetId||'');
    if(SR4.role==='guest')sr4Send({type:'COMBAT',action:'grapple',targetId});
    else if(player)sr12HeroAction(player,'grapple',null,targetId);
  }else{
    const msg={type:'COMBAT',action:'grapple-save',challengeId:String(button.dataset.challengeId||''),ability:button.dataset.ability};
    if(SR4.role==='guest')sr4Send(msg);
    else if(player)sr29MpResolveGrappleSave(player,msg);
  }
},true);

if(typeof sr7EnemySpecial==='function'){
  const sr29SoloPriorEnemySpecial=sr7EnemySpecial;
  sr7EnemySpecial=function(enemy){
    const grapple=sr29Entries(enemy).find(item=>item.name==='grappled');
    if(grapple){
      const athletics=Number(enemy.skills?.Athletics??enemy.skillBonuses?.Athletics??enemy.athletics??mod(enemy.stats?.STR||10));
      const acrobatics=Number(enemy.skills?.Acrobatics??enemy.skillBonuses?.Acrobatics??enemy.acrobatics??mod(enemy.stats?.DEX||10));
      const skill=athletics>=acrobatics?'Athletics':'Acrobatics',skillBonus=skill==='Athletics'?athletics:acrobatics,dc=Number(grapple.escapeDC??enemy.grappleDC??12);
      const check=sr29CanonicalAbilityCheck(enemy,skill,dc,{roll:die(20),secondRoll:die(20),bonusOverride:skillBonus});
      const result=sr29EscapeGrapple(enemy,{instanceId:grapple.id,ability:skill,roll:Number(check.roll)||1,bonus:Number(check.bonus)||0,dc,success:check.success===true});
      if(result.escaped)log(`${enemy.name} escapes the grapple with ${skill} (${result.total} vs DC ${dc}) using its action.`,'rolllog');
      else log(`${enemy.name} fails to escape the grapple with ${skill} (${result.total} vs DC ${dc}) and uses its action to try.`,'rolllog');
      return true;
    }
    return sr29SoloPriorEnemySpecial.apply(this,arguments);
  };
}
function sr29ReconcileAbstractGrapples(snapshot=state){
  const player=snapshot?.character,combat=snapshot?.combat;
  if(!player||!combat||combat.mp)return {count:0,released:[]};
  const playerId=String(player.id||player.name||''),released=[];
  for(const enemy of combat.enemies||[]){
    const distance=Number(enemy?.distance);
    if(!Number.isFinite(distance))continue;
    const enemyId=String(enemy?.id||enemy?.name||'');
    for(const item of sr29Entries(enemy).filter(x=>x.name==='grappled'&&String(x.grapplerId||x.sourceId||'')===playerId)){
      const reach=Number(item.grappleRange??item.grappleReach??5);
      if(distance>reach){const result=sr29ReleaseGrapple(enemy,{instanceId:item.id});if(result.released)released.push({grapplerId:playerId,targetId:enemyId,instanceId:item.id,reason:'abstract-distance-exceeded-reach'});}
    }
    for(const item of sr29Entries(player).filter(x=>x.name==='grappled'&&String(x.grapplerId||x.sourceId||'')===enemyId)){
      const reach=Number(item.grappleRange??item.grappleReach??5);
      if(distance>reach){const result=sr29ReleaseGrapple(player,{instanceId:item.id});if(result.released)released.push({grapplerId:enemyId,targetId:playerId,instanceId:item.id,reason:'abstract-distance-exceeded-reach'});}
    }
  }
  return {count:released.length,released};
}
if(typeof sr12MoveHero==='function'){
  const sr29PriorMoveHero=sr12MoveHero;
  sr12MoveHero=function(player,x,y){
    const b=state?.combat,c=player?.character;
    if(!b?.mp||!player||!c)return sr29PriorMoveHero.apply(this,arguments);
    const voluntaryMovement=sr29MpVoluntaryMovementEligibility(player);
    if(!voluntaryMovement.legal){toast('You cannot move while Grappled. Use your action to escape first.');return false;}
    sr29MpPruneGrappleChallenges();
    sr29ReconcileCombatGrapples();
    const from=sr12PlayerPos(player.id),to={x:Number(x),y:Number(y)};
    if(typeof sr29FrightenedMovementBlocked==='function'&&sr29FrightenedMovementBlocked(c,from,to,state)){
      toast('You cannot willingly move closer to the visible source of your Fear.');return false;
    }
    const stepCost=sr9Cell(to.x,to.y)?.kind==='difficult'?10:5;
    const standCost=sr11Has(c,'prone')?Math.ceil((Number(c.movement)||30)/2):0;
    const plan=sr29MpGrappleMovePlan(player,from,to,stepCost,standCost);
    if(!plan.legal){
      toast(plan.reason==='multiple-targets'?'You cannot drag multiple creatures through one occupied grid space. Release a grapple first.':
        plan.reason==='out-of-reach'?'The grapple is already beyond reach.':'You cannot drag that creature with the available movement data.');
      return false;
    }
    const before=Number(c.movementSpent)||0,allowance=Number(c.movement)||30;
    if(plan.drag&&before+plan.movementCost>allowance){
      toast('Dragging this creature requires '+plan.movementCost+' feet of movement; you do not have enough remaining.');
      return false;
    }
    const result=sr29PriorMoveHero.apply(this,arguments);
    if(result&&plan.drag){
      c.movementSpent=before+plan.movementCost;
      if(plan.target.player)b.mp.heroPositions[plan.target.player.id]={...from};
      else if(plan.target.enemy)plan.target.enemy.pos={...from};
      log('You drag '+String(plan.target.actor.name||'the grappled creature')+' with you; this move costs '+plan.movementCost+' feet'+(plan.speedHalved?' (your speed is halved while dragging)':'')+'.','rolllog');
      sr29ReconcileCombatGrapples();
      render();save();sr4Broadcast();
    }
    sr29ReconcileCombatGrapples();
    return result;
  };
}
// The older single-player tactical grid has its own direct hero-position writer.
// Route it through the same Grappled eligibility, drag-cost, and reach-reconciliation rules.
if(typeof sr9Move==='function'){
  const sr29PriorSoloGridMove=sr9Move;
  sr9Move=function(dx,dy){
    const combat=state?.combat,c=state?.character;
    if(!combat||combat.mp||!c)return sr29PriorSoloGridMove.apply(this,arguments);
    if(typeof sr9EnsureCombat==='function')sr9EnsureCombat();
    sr29ReconcileCombatGrapples();
    if(sr29Entries(c).some(item=>item.name==='grappled')){
      toast('You cannot move while Grappled. Use your action to escape first.');return false;
    }
    const x=Number(dx),y=Number(dy);
    if(!Number.isInteger(x)||!Number.isInteger(y)||Math.abs(x)>1||Math.abs(y)>1||(!x&&!y))return false;
    const from={x:Number(combat.heroPos.x),y:Number(combat.heroPos.y)},to={x:from.x+x,y:from.y+y};
    if(typeof sr29FrightenedMovementBlocked==='function'&&sr29FrightenedMovementBlocked(c,from,to,state)){
      toast('You cannot willingly move closer to the visible source of your Fear.');return false;
    }
    const cell=typeof sr9Cell==='function'?sr9Cell(to.x,to.y):null;
    if(typeof sr11Blocked==='function'&&sr11Blocked(to.x,to.y)){
      toast('That space is blocked.');return false;
    }
    if((combat.enemies||[]).some(enemy=>enemy.hp>0&&enemy.pos&&enemy.pos.x===to.x&&enemy.pos.y===to.y)){
      toast('That space is occupied.');return false;
    }
    const stepCost=cell?.kind==='difficult'?10:5;
    const standCost=sr29Has(c,'prone')?Math.ceil((Number(c.movement)||30)/2):0;
    const baseCost=stepCost+standCost,before=Number(c.movementSpent)||0,allowance=Number(c.movement)||30;
    const holderId=sr29SoloGrapplerId(c);
    const held=(combat.enemies||[]).filter(enemy=>enemy.hp>0&&sr29Entries(enemy).some(item=>item.name==='grappled'&&String(item.grapplerId||item.sourceId||'')===holderId));
    if(held.length>1){
      toast('You cannot drag multiple creatures through one grid space. Release a grapple first.');return false;
    }
    let movementCost=baseCost,dragTarget=null,speedHalved=false;
    if(held.length===1){
      dragTarget=held[0];
      const grapple=sr29Entries(dragTarget).find(item=>item.name==='grappled'&&String(item.grapplerId||item.sourceId||'')===holderId);
      const position=dragTarget.pos||dragTarget.position;
      const distance=position?sr9Dist(from,position):Infinity,reach=Number(grapple?.grappleRange??grapple?.grappleReach??5);
      if(!Number.isFinite(distance)||distance>reach){
        toast('The grapple is already beyond reach; reconcile or release it before moving.');return false;
      }
      const movement=sr29GrappleMovementCost(c,dragTarget,baseCost,{grapplerSize:sr29SoloSize(c)||'medium',targetSize:sr29SoloSize(dragTarget)||'medium'});
      if(!movement.valid){toast('You cannot drag that creature with the available size data.');return false;}
      movementCost=movement.movementCost;speedHalved=movement.speedHalved;
    }
    if(before+movementCost>allowance){
      toast('This move requires '+movementCost+' feet of movement; you have '+Math.max(0,allowance-before)+' remaining.');return false;
    }
    const heldOriginalPos=dragTarget?{...(dragTarget.pos||dragTarget.position||{})}:null;
    // Move the held creature into the vacated square before the legacy mover renders;
    // otherwise an intermediate render sees an over-reach gap and releases the grapple.
    if(dragTarget){
      dragTarget.pos={...from};
      if(dragTarget.position&&typeof dragTarget.position==='object')dragTarget.position={...from};
    }
    const result=sr29PriorSoloGridMove.apply(this,arguments);
    // The legacy grid mover signals success by mutating heroPos rather than returning true.
    const moved=Number(combat.heroPos?.x)===to.x&&Number(combat.heroPos?.y)===to.y;
    if(moved){
      c.movementSpent=before+movementCost;
      if(standCost)sr29Remove(c,'prone');
      if(dragTarget){
        log('You drag '+String(dragTarget.name||'the grappled creature')+' with you; this move costs '+movementCost+' feet'+(speedHalved?' (speed is halved while dragging)':'')+'.','rolllog');
        render();save();
      }
      sr29ReconcileCombatGrapples();
    }else if(dragTarget){
      dragTarget.pos=heldOriginalPos;
      if(dragTarget.position&&typeof dragTarget.position==='object')dragTarget.position={...heldOriginalPos};
    }
    return result===undefined?moved:result;
  };
}

// The legacy single-player enemy phase also has a direct position writer.
if(typeof sr9EnemyPhase==='function'){
  const sr29PriorSoloGridEnemyPhase=sr9EnemyPhase;
  sr9EnemyPhase=function(){
    const result=sr29PriorSoloGridEnemyPhase.apply(this,arguments);
    sr29ReconcileCombatGrapples();
    return result;
  };
}

// Enemy displacement must reconcile source-linked grapples too. This covers normal enemy
// pathing and any effect-driven displacement that routes through these movement primitives.
if(typeof sr10EnemyMove==='function'){
  const sr29PriorSoloEnemyMove=sr10EnemyMove;
  sr10EnemyMove=function(...args){
    const result=sr29PriorSoloEnemyMove.apply(this,args);
    sr29ReconcileAbstractGrapples();
    sr29ReconcileCombatGrapples();
    return result;
  };
}
if(typeof sr12EnemyStep==='function'){
  const sr29PriorMpEnemyStep=sr12EnemyStep;
  sr12EnemyStep=function(...args){
    const result=sr29PriorMpEnemyStep.apply(this,args);
    sr29ReconcileCombatGrapples();
    return result;
  };
}
if(typeof sr18ResolveMonsterAction==='function'){
  const sr29PriorMonsterAction=sr18ResolveMonsterAction;
  sr18ResolveMonsterAction=function(...args){
    const result=sr29PriorMonsterAction.apply(this,args);
    sr29ReconcileAbstractGrapples();
    sr29ReconcileCombatGrapples();
    return result;
  };
}
if(typeof sr131Maneuver==='function'){
  const sr29PriorManeuver=sr131Maneuver;
  sr131Maneuver=function(...args){
    const result=sr29PriorManeuver.apply(this,args);
    // Maneuvers include solo-theater Shove; reconcile abstract reach as well as grid grapples.
    sr29ReconcileAbstractGrapples();
    sr29ReconcileCombatGrapples();
    return result;
  };
}
if(typeof sr7ApplyMastery==='function'){
  const sr29PriorApplyMastery=sr7ApplyMastery;
  sr7ApplyMastery=function(enemy,actor,weapon,hit,...args){
    const mastery=(typeof SR14_WEAPON_MASTERY!=='undefined'?SR14_WEAPON_MASTERY?.[weapon]:null)||(typeof SR6_MASTERY!=='undefined'?SR6_MASTERY?.[weapon]:null)||WEAPONS?.[weapon]?.mastery;
    if(mastery==='Push'){
      if(hit!==true)return false;
      if(!sr29CanPushTarget(enemy)||sr29WeaponMasteryFor(actor,weapon)!=='Push'){
        log(!sr29CanPushTarget(enemy)?`${enemy?.name||'Target'} is too large for Push mastery.`:'This character has not learned this weapon’s Push mastery.','muted');
        return false;
      }
      const before=Number(enemy.distance)||5;enemy.distance=Math.max(10,before+10);enemy.pushed=true;
      log(`${actor?.name||'The hero'} pushes ${enemy?.name||'the target'} 10 feet with Push mastery.`,'goodlog');
      sr29ReconcileAbstractGrapples();sr29ReconcileCombatGrapples();
      return true;
    }
    const result=sr29PriorApplyMastery.call(this,enemy,actor,weapon,hit,...args);
    sr29ReconcileAbstractGrapples();
    sr29ReconcileCombatGrapples();
    return result;
  };
}

function sr29ParseForcedDisplacement(description){
  const d=String(description||'');
  let m=d.match(/\b(push(?:es|ed)?|pull(?:s|ed)?)\b[^.!?]{0,140}?(\d+)\s*feet?/i);
  if(!m){
    const reverse=d.match(/(\d+)\s*feet?[^.!?]{0,140}?\b(push|pull)(?:es|ed)?\b/i);
    if(!reverse)return null;
    return {mode:reverse[2].toLowerCase()==='push'?'push':'pull',feet:Number(reverse[1])};
  }
  return {mode:m[1].toLowerCase().startsWith('push')?'push':'pull',feet:Number(m[2])};
}
function sr29SpellDisplacementSpec(spell){return sr29ParseForcedDisplacement(spell?.description||spell?.desc||'');}
function sr29ParseRepeatSave(description){
  const d=String(description||'');
  const endsOnSuccess=
    /ending (?:the spell|the effect|the condition|it) (?:on itself )?on a success/i.test(d)||
    /\b(?:the spell|the effect|the condition) ends? on a success/i.test(d)||
    /\bon a success[^.!?]{0,90}\b(?:the spell|the effect|the condition) ends?/i.test(d);
  if(!endsOnSuccess)return null;
  const repeatsSave=/\b(?:repeat(?:s)?|make(?:s)?|can make|must make)\b[^.!?]{0,100}\b(?:saving throw|save)\b/i.test(d);
  if(!repeatsSave)return null;
  const triggers=[];
  if(/at the end of (?:each of )?(?:its|their|the target's|the creature's) turns?/i.test(d))triggers.push('end-turn');
  if(/(?:whenever|when|each time) (?:the )?(?:target|creature|it) takes damage/i.test(d))triggers.push('damage');
  if(!triggers.length)return null;
  const match=d.match(/\b(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) saving throw\b/i);
  const ability=match?({strength:'STR',dexterity:'DEX',constitution:'CON',intelligence:'INT',wisdom:'WIS',charisma:'CHA'}[match[1].toLowerCase()]):null;
  return {trigger:triggers[0],triggers,endsOnSuccess:true,ability};
}
function sr29RepeatSaveSpecForSpell(spellName,spell){
  const parsed=sr29ParseRepeatSave(spell?.description||spell?.desc||'');
  if(parsed)return parsed;
  if(String(spellName||'').toLowerCase()==='hold person')return {trigger:'end-turn',endsOnSuccess:true,ability:'WIS'};
  return null;
}
if(typeof sr14SpellEffectComplete==='function'){
  const sr29PriorSpellEffectComplete=sr14SpellEffectComplete;
  sr14SpellEffectComplete=function(name,spell){
    if(spell&&!spell.description&&spell.desc)spell.description=String(spell.desc);
    if(String(name||'').toLowerCase()==='hold person'&&spell){
      if(!spell.description||/paralyze a humanoid foe with binding magic/i.test(spell.description))spell.description='The target must succeed on a Wisdom saving throw or have the Paralyzed condition for the duration.';
      spell.condition='paralyzed';spell.save='WIS';spell.saveAbility='WIS';spell.duration=spell.duration||'1 minute';spell.concentration=true;
    }
    return sr29PriorSpellEffectComplete.call(this,name,spell);
  };
}
function sr29SpellSaveDetails(target,entries){
  const name=String(target?.name||'');
  const message=(entries||[]).map(entry=>String(entry?.msg??entry??'')).find(text=>text.startsWith(name+' ')&&/(?:makes\s+(?:a\s+)?|rolls\s+)(?:STR|DEX|CON|INT|WIS|CHA)\s+save\b/i.test(text));
  if(!message)return {};
  const match=message.match(/(?:makes\s+(?:a\s+)?|rolls\s+)(STR|DEX|CON|INT|WIS|CHA)\s+save\s+(-?\d+)\s+vs DC\s+(\d+)/i);
  if(!match)return {message};
  const total=Number(match[2]),dc=Number(match[3]),markedFailure=/:\s*failure\./i.test(message),markedSuccess=/:\s*success\./i.test(message);
  return {ability:match[1].toUpperCase(),total,dc,success:markedSuccess||(!markedFailure&&total>=dc),failure:markedFailure||(!markedSuccess&&total<dc),message};
}
function sr29NormalizeSaveAbility(value){
  const key=String(value||'').trim().toUpperCase();
  return ({STRENGTH:'STR',DEXTERITY:'DEX',CONSTITUTION:'CON',INTELLIGENCE:'INT',WISDOM:'WIS',CHARISMA:'CHA'})[key]||key;
}
function sr29SpellSaveDC(caster,spell){
  if(!caster)return 0;
  const klass=typeof sr14CasterClass==='function'?sr14CasterClass(caster,spell):(spell?.classes||[]).find(k=>Number(caster.classLevels?.[k])>0)||caster.classId;
  const ability=typeof sr14CasterAbility==='function'?sr14CasterAbility(klass):'CHA';
  return 8+(typeof sr14Prof==='function'?sr14Prof(caster.level):2)+(typeof sr14AbilityMod==='function'?sr14AbilityMod(caster.stats?.[ability]):0)+(Number(caster.spellDCBonus)||0);
}
function sr29AttachRepeatSave(target,condition,spellName,caster,ability,dc,spec,sourceIdOverride=''){
  if(!target||!condition||!spec||!ability||!Number.isFinite(Number(dc)))return false;
  const normalized=sr29NormalizeSaveAbility(ability),entries=sr29Entries(target),matches=entries.filter(item=>item.name===String(condition).toLowerCase()&&item.source===String(spellName));
  const item=matches[matches.length-1];if(!item)return false;
  item.repeatSave={trigger:spec.trigger,triggers:Array.isArray(spec.triggers)?spec.triggers.filter(value=>['end-turn','damage'].includes(value)):undefined,endsOnSuccess:true,ability:normalized,dc:Number(dc),sourceSpell:String(spellName),sourceId:String(sourceIdOverride||caster?.id||''),sourceName:String(caster?.name||''),appliedRound:Number(state?.combat?.round)||sr29CurrentCycle()};
  target.conditions=entries;return true;
}
function sr29SpellTargetFailedSave(target,entries){
  const details=sr29SpellSaveDetails(target,entries);
  return details.failure===true;
}
function sr29ApplyMasteryPush(target,player,origin,weapon){
  if(!target||!state?.combat?.mp||typeof sr18DisplaceCombatant!=='function'||!sr29CanPushTarget(target)||sr29WeaponMasteryFor(player?.character,weapon)!=='Push')return false;
  const sourcePos=origin||sr12PlayerPos(player?.id);
  if(!sourcePos)return false;
  const moved=sr18DisplaceCombatant({enemy:target},{pos:sourcePos},'The target is pushed 10 feet away from the caster.');
  if(moved){sr29ReconcileCombatGrapples();sr29ReconcileAbstractGrapples();}
  return moved;
}
function sr29PlayerTeleportRange(spellName,spell){
  // Misty Step is not given a numeric distance in the installed short description.
  if(String(spellName||'').trim().toLowerCase()==='misty step')return 30;
  // Prefer the spell's structured Range field over illustrative distances in prose.
  const declaredRange=[spell?.range,spell?.rangeArea,spell?.range_ft,spell?.rangeFeet]
    .map(value=>typeof value==='object'&&value?value.feet??value.distance??value.value:value)
    .map(value=>String(value??'').trim())
    .find(value=>/\d+\s*(?:feet|foot|ft)\b/i.test(value));
  const declaredMatch=declaredRange?.match(/(\d+)\s*(?:feet|foot|ft)\b/i);
  if(declaredMatch&&Number(declaredMatch[1])>0)return Number(declaredMatch[1]);
  // The bundled legacy spellbook omits this 2024 spell's Range field; its canonical
  // rules range is 500 feet even when older records provide only a short description.
  if(String(spellName||'').trim().toLowerCase()==='dimension door')return 500;
  const description=String(spell?.description||spell?.desc||'');
  const match=description.match(/\bteleport(?:s|ed|ing)?[^.!?]{0,120}?(?:up to |within |no more than )?(\d+)\s*feet?/i)||
    description.match(/(\d+)\s*feet?[^.!?]{0,120}\bteleport/i);
  return match?Math.max(5,Number(match[1])||0):null;
}
function sr29TeleportAttribute(value){
  return String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
}
function sr29TeleportArrivalState(x,y,playerId,ignoreCompanionId=''){
  const combat=state?.combat,result={valid:false,occupied:false,creatures:[],objects:[]};
  if(!combat||!Number.isInteger(Number(x))||!Number.isInteger(Number(y)))return result;
  const width=Math.max(1,Math.floor(Number(combat.map?.width)||8)),height=Math.max(1,Math.floor(Number(combat.map?.height)||6));
  if(x<0||y<0||x>=width||y>=height)return result;
  const terrain=Array.isArray(combat.map?.terrain)?combat.map.terrain:[];
  const cell=terrain.find(item=>Number(item.x)===Number(x)&&Number(item.y)===Number(y))||null;
  const kind=String(cell?.kind||cell?.type||'').toLowerCase();
  if(kind==='void'||cell?.exists===false||cell?.outOfBounds===true)return result;
  result.valid=true;
  if(combat.map&&typeof sr11Blocked==='function'&&sr11Blocked(x,y))result.objects.push({id:'grid-blocker-'+x+'-'+y,name:'Solid map obstacle',kind:'solid-grid-obstacle'});
  const solidKinds=new Set(['wall','blocking','obstacle','pillar','blocked']);
  if(cell&&(cell.blocked===true||cell.walkable===false||solidKinds.has(kind)||cell.completelyFilled===true||cell.fullyOccupied===true||cell.blocksSpace===true))
    result.objects.push({id:String(cell.id||''),name:String(cell.name||kind||'solid terrain'),kind:kind||'solid-terrain'});
  const seen=new Set();
  const addCreature=(id,name,entity)=>{const key=String(id||name||'');if(!key||seen.has(key)||!entity)return;seen.add(key);result.creatures.push({id:key,name:String(name||entity.name||'creature')});};
  for(const enemy of combat.enemies||[]){const p=enemy?.pos||enemy?.position;if(enemy&&Number(enemy.hp)>0&&p&&Number(p.x)===Number(x)&&Number(p.y)===Number(y))addCreature(enemy.id||enemy.name,enemy.name,enemy);}
  if(combat.mp){
    const players=state?.campaign?.multiplayer?.players||[];
    for(const [otherId,p] of Object.entries(combat.mp.heroPositions||{})){
      if(otherId===String(playerId||'')||!p||Number(p.x)!==Number(x)||Number(p.y)!==Number(y))continue;
      const owner=players.find(item=>String(item?.id||'')===String(otherId));
      if(owner?.connected===false||Number(owner?.character?.hp)<=0||owner?.character?.mpDead===true)continue;
      addCreature(otherId,owner?.name||'Another hero',owner||{id:otherId});
    }
  }
  const friendlyCollections=[combat.allies,combat.companions,combat.summons,combat.npcs,state?.campaign?.companions];
  for(const collection of friendlyCollections){
    const entries=Array.isArray(collection)?collection:(collection&&typeof collection==='object'?Object.values(collection):[]);
    for(const entry of entries){
      if(!entry)continue;const entryId=String(entry.id||entry.playerId||'');
      if(entryId===String(playerId||'')||(ignoreCompanionId&&entryId===String(ignoreCompanionId)))continue;
      if(entry.dead===true||entry.isDead===true||Number(entry.hp)===0||Number(entry.character?.hp)===0)continue;
      const p=entry.pos||entry.position||entry;
      if(p&&Number(p.x)===Number(x)&&Number(p.y)===Number(y))addCreature(entryId||entry.name,entry.name||'Ally',entry);
    }
  }
  if(combat.mp)for(const collection of [combat.mp.companionPositions,combat.mp.allyPositions]){
    if(!collection||typeof collection!=='object')continue;
    for(const [key,p] of Object.entries(collection)){if(ignoreCompanionId&&String(key)===String(ignoreCompanionId))continue;if(p&&Number(p.x)===Number(x)&&Number(p.y)===Number(y))addCreature(key,'Ally',p);}
  }
  const explicitObjects=Array.isArray(combat.map?.objects)?combat.map.objects:(Array.isArray(combat.objects)?combat.objects:[]);
  for(const object of explicitObjects){
    if(!object||!(object.completelyFilled===true||object.fullyOccupied===true||object.fillsSpace===true||object.blocksSpace===true))continue;
    const p=object.pos||object.position||object;
    if(p&&Number(p.x)===Number(x)&&Number(p.y)===Number(y))result.objects.push({id:String(object.id||''),name:String(object.name||'Object'),kind:'filled-object'});
  }
  result.occupied=result.creatures.length>0||result.objects.length>0;return result;
}
function sr29TeleportCellOccupied(x,y,playerId,ignoreCompanionId=''){
  const arrival=sr29TeleportArrivalState(x,y,playerId,ignoreCompanionId);return !arrival.valid||arrival.occupied;
}
function sr29TeleportSupportsPassenger(spellName,spell){
  // Dimension Door's canonical 2024 rule permits one willing creature. The app's
  // bundled legacy spellbook predates that full text, so the spell identity is the
  // authoritative rule key instead of requiring prose that the record does not hold.
  return String(spellName||'').trim().toLowerCase()==='dimension door';
}
function sr29TeleportPassengers(player,spellName){
  const combat=state?.combat;
  // Remote hero consent is not represented in this transaction. Keep this first
  // implementation to single-player campaign companions rather than assuming consent.
  if(!combat||combat.mp||!sr29TeleportSupportsPassenger(spellName,SRD52_SPELLS?.[spellName]))return [];
  const origin=combat.heroPos,id=String(player?.id||'solo');
  if(!origin||!Number.isFinite(Number(origin.x))||!Number.isFinite(Number(origin.y)))return [];
  const entries=Array.isArray(state?.campaign?.companions)?state.campaign.companions:[];
  return entries.filter(companion=>{
    if(!companion||typeof companion!=='object'||!String(companion.id||''))return false;
    if(companion.dead===true||companion.isDead===true||Number(companion.hp)===0||Number(companion.character?.hp)===0)return false;
    if(companion.willing===false||companion.teleportWilling===false||companion.canBeTeleported===false)return false;
    const position=companion.pos||companion.position;
    if(!position||!Number.isFinite(Number(position.x))||!Number.isFinite(Number(position.y)))return false;
    if(String(companion.id)===id)return false;
    const distance=typeof sr12Distance==='function'?sr12Distance(origin,position):Math.max(Math.abs(Number(origin.x)-Number(position.x)),Math.abs(Number(origin.y)-Number(position.y)))*5;
    return distance>0&&distance<=5;
  }).map(companion=>({id:String(companion.id),name:String(companion.name||'Campaign companion'),companion}));
}
function sr29TeleportPassengerLandingCandidates(player,destination,passengerId,options={}){
  const combat=state?.combat;if(!combat||combat.mp||!destination)return [];
  const passenger=sr29TeleportPassengers(player,'Dimension Door').find(item=>item.id===String(passengerId||''));if(!passenger)return [];
  const origin={x:Number(destination.x),y:Number(destination.y)},allowOccupiedArrival=options?.allowOccupiedArrival===true;
  if(!Number.isInteger(origin.x)||!Number.isInteger(origin.y))return [];
  const candidates=[];
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
    if(dx===0&&dy===0)continue;const x=origin.x+dx,y=origin.y+dy;
    if(x<0||y<0||x>=Math.max(1,Math.floor(Number(combat.map?.width)||8))||y>=Math.max(1,Math.floor(Number(combat.map?.height)||6)))continue;
    const arrival=sr29TeleportArrivalState(x,y,String(player?.id||'solo'),passenger.id);
    if(!arrival.valid||(arrival.occupied&&!allowOccupiedArrival))continue;
    candidates.push({to:{x,y},travelFeet:5,arrivalCollision:arrival.occupied?arrival:null});
  }
  const current=passenger.companion.pos||passenger.companion.position;
  candidates.sort((a,b)=>Number(!!a.arrivalCollision)-Number(!!b.arrivalCollision)||Math.max(Math.abs(a.to.x-Number(current.x)),Math.abs(a.to.y-Number(current.y)))-Math.max(Math.abs(b.to.x-Number(current.x)),Math.abs(b.to.y-Number(current.y)))||a.to.y-b.to.y||a.to.x-b.to.x);
  return candidates;
}
function sr29TeleportApplyForceDamage(target,amount,asHero=false){
  const rolled=Math.max(0,Math.floor(Number(amount)||0));
  if(asHero||target?.character){
    if(typeof sr12DamageHero!=='function')return {rolled,dealt:0,damageType:'force',failed:true,reason:'typed-hero-damage-unavailable'};
    const character=asHero?target?.character:target.character;
    if(!character)return {rolled,dealt:0,damageType:'force',failed:true,reason:'missing-character'};
    const multiplier=typeof sr29DamageMultiplier==='function'?sr29DamageMultiplier(character,'force'):1;
    const adjusted=Math.floor(rolled*Math.max(0,Number(multiplier)||0));
    const hero=asHero?target:{id:String(target?.id||'companion'),name:String(target?.name||'Companion'),character};
    const dealt=sr12DamageHero(hero,adjusted,'force');
    return {rolled,dealt:Number(dealt)||0,damageType:'force'};
  }
  if(!target||typeof sr12ApplyDamage!=='function')return {rolled,dealt:0,damageType:'force',failed:true,reason:'typed-creature-damage-unavailable'};
  return {rolled,dealt:Number(sr12ApplyDamage(target,rolled,'force'))||0,damageType:'force'};
}
function sr29TeleportFailOnOccupiedArrival(player,companion,arrival){
  const casterRoll=typeof rollDice==='function'?rollDice('4d6'):14;
  const casterDamage=sr29TeleportApplyForceDamage(player,casterRoll,true);
  let companionDamage=null;
  log(player.name+' takes '+casterDamage.dealt+' Force damage (4d6 rolled '+casterRoll+').','badlog');
  if(companion){
    // Resolve the passenger wrapper to the live campaign companion before
    // applying damage; otherwise the adapter can damage only the temporary
    // {id,name,companion} transport record instead of the saved creature.
    const passenger=companion.companion||companion;
    const passengerRoll=typeof rollDice==='function'?rollDice('4d6'):14;
    companionDamage=sr29TeleportApplyForceDamage(passenger,passengerRoll,false);
    log((passenger.name||companion.name)+' takes '+companionDamage.dealt+' Force damage (4d6 rolled '+passengerRoll+').','badlog');
  }
  const affected=(arrival?.creatures||[]).map(x=>x.name).concat((arrival?.objects||[]).map(x=>x.name)).filter(Boolean);
  log('Dimension Door arrival fails because '+(affected.length?affected.join(', '):'the arrival space')+' occupies a required space. The travelers remain where they started.','badlog');
  return {casterDamage,companionDamage};
}
function sr29ApplyTeleportPassenger(passenger,plan){
  const companion=passenger?.companion||passenger;
  if(!companion||!plan?.to)return false;
  const destination={x:Number(plan.to.x),y:Number(plan.to.y)};
  if(!Number.isInteger(destination.x)||!Number.isInteger(destination.y))return false;
  let moved=false;
  // Mutate existing position objects so any campaign/UI references remain in sync.
  if(companion.pos&&typeof companion.pos==='object'){Object.assign(companion.pos,destination);moved=true;}
  if(companion.position&&typeof companion.position==='object'){Object.assign(companion.position,destination);moved=true;}
  return moved;
}
function sr29PlayerTeleportCandidates(player,feet,options={}){
  const combat=state?.combat,amount=Number(feet),id=String(player?.id||'solo'),requiresLOS=options?.requiresLOS!==false,allowOccupiedArrival=options?.allowOccupiedArrival===true;
  if(!combat||!Number.isFinite(amount)||amount<=0)return [];
  const origin=combat.mp&&typeof sr12PlayerPos==='function'?sr12PlayerPos(id):combat.heroPos;
  if(!origin||!Number.isFinite(Number(origin.x))||!Number.isFinite(Number(origin.y)))return [];
  const width=Math.max(1,Math.floor(Number(combat.map?.width)||8)),height=Math.max(1,Math.floor(Number(combat.map?.height)||6));
  const enemies=(combat.enemies||[]).filter(enemy=>enemy&&enemy.hp>0),candidates=[];
  for(let x=0;x<width;x++)for(let y=0;y<height;y++){
    const to={x,y},travel=typeof sr12Distance==='function'?sr12Distance(origin,to):Math.max(Math.abs(x-origin.x),Math.abs(y-origin.y))*5;
    if(travel<=0||travel>amount)continue;
    const arrival=sr29TeleportArrivalState(x,y,id);
    if(!arrival.valid||(arrival.occupied&&!allowOccupiedArrival))continue;
    if(typeof sr29FrightenedMovementBlocked==='function'&&sr29FrightenedMovementBlocked(player?.character||state?.character,origin,to,state))continue;
    if(requiresLOS&&typeof sr11HasLOS==='function'&&!sr11HasLOS(origin,to))continue;
    const nearestEnemyFeet=enemies.length?Math.min(...enemies.map(enemy=>{const p=enemy.pos||enemy.position;return p?(typeof sr12Distance==='function'?sr12Distance(to,p):Math.max(Math.abs(x-p.x),Math.abs(y-p.y))*5):Infinity;})):Infinity;
    candidates.push({from:{x:Number(origin.x),y:Number(origin.y)},to,travelFeet:travel,nearestEnemyFeet,arrivalCollision:arrival.occupied?arrival:null});
  }
  candidates.sort((a,b)=>Number(!!a.arrivalCollision)-Number(!!b.arrivalCollision)||b.nearestEnemyFeet-a.nearestEnemyFeet||a.travelFeet-b.travelFeet||a.to.y-b.to.y||a.to.x-b.to.x);
  return candidates;
}
function sr29PlayerTeleportPlan(player,feet,destination=null,options={}){
  const candidates=sr29PlayerTeleportCandidates(player,feet,options);
  if(destination&&typeof destination==='object'){
    const requested=destination.to&&typeof destination.to==='object'?destination.to:destination;
    const x=Number(requested.x),y=Number(requested.y);
    if(!Number.isFinite(x)||!Number.isFinite(y))return null;
    return candidates.find(candidate=>candidate.to.x===x&&candidate.to.y===y)||null;
  }
  return candidates[0]||null;
}

let SR29_TELEPORT_PROMPT_ID='';
function sr29TeleportState(){
  const campaign=state?.campaign;if(!campaign||typeof campaign!=='object')return null;
  campaign.sr29=campaign.sr29&&typeof campaign.sr29==='object'?campaign.sr29:{};
  return campaign.sr29;
}
function sr29TeleportPlayerById(id){
  const key=String(id||'solo');
  const remote=(state?.campaign?.multiplayer?.players||[]).find(item=>String(item?.id||'')===key);
  if(remote)return remote;
  if(key==='solo'||String(state?.character?.id||'')===key)return {id:key,name:state?.character?.name||'Hero',character:state?.character};
  return null;
}
function sr29TeleportDestinationPanel(){
  const pending=sr29TeleportState()?.pendingTeleport;
  if(!pending||!state?.combat)return '';
  const localId=String(SR4?.myPlayerId||'solo');
  if(String(pending.playerId)!==localId)return '';
  const player=sr29TeleportPlayerById(pending.playerId);
  if(!player)return '';
  const isDimensionDoor=String(pending.spellName||'').trim().toLowerCase()==='dimension door';
  const destinationOptions={requiresLOS:!isDimensionDoor,allowOccupiedArrival:isDimensionDoor};
  const passengers=sr29TeleportPassengers(player,pending.spellName),selectedId=String(pending.travelPassengerId||'');
  const selected=passengers.find(item=>item.id===selectedId)||null;
  const passengerButtons=passengers.map(item=>'<button class="btn small'+(item.id===selectedId?' primary':'')+'" data-action="sr29-teleport-passenger" data-passenger-id="'+sr29TeleportAttribute(item.id)+'">Bring '+sr29Html(item.name)+(item.id===selectedId?' · selected':'')+'</button>').join('');
  const passengerPanel=sr29TeleportSupportsPassenger(pending.spellName,SRD52_SPELLS?.[pending.spellName])&&!state.combat?.mp
    ?'<div class="item-actions"><span class="smalltext muted">Optional traveler — choose one willing companion within 5 feet. Remote player characters are not eligible for this local companion option.</span>'+(passengerButtons||'<span class="smalltext muted">No living campaign companion is within 5 feet.</span>')+(selected?'<button class="btn small" data-action="sr29-teleport-passenger" data-passenger-id="">Travel alone instead</button>':'')+'</div>'
    :'';
  const invalidSelection=!!selectedId&&!selected,candidates=invalidSelection?[]:sr29PlayerTeleportCandidates(player,pending.range,destinationOptions);
  const eligible=selected?candidates.filter(item=>sr29TeleportPassengerLandingCandidates(player,item.to,selected.id,{allowOccupiedArrival:true}).length>0):candidates;
  const buttons=eligible.map(item=>{
    const companionLanding=selected?sr29TeleportPassengerLandingCandidates(player,item.to,selected.id,{allowOccupiedArrival:true})[0]:null;
    const collision=!!item.arrivalCollision||!!companionLanding?.arrivalCollision;
    const risk=collision?' · occupied arrival (4d6 Force; teleport fails)':'';
    return '<button class="btn small" data-action="sr29-teleport-destination" data-x="'+item.to.x+'" data-y="'+item.to.y+'">'+item.to.x+', '+item.to.y+' · '+item.travelFeet+' ft'+(selected?' · companion landing within 5 ft':'')+risk+'</button>';
  }).join('');
  const noSpace=invalidSelection?'The selected companion is no longer eligible. Choose another companion or travel alone.':selected?'No valid mapped landing square exists beside this destination.':'No mapped arrival squares remain.';
  const instructions=isDimensionDoor?'Choose a mapped arrival square within range. If your square or the companion’s square is occupied by a creature or completely filled by objects, the teleport fails and each traveler takes 4d6 Force damage. The companion uses the nearest free square within 5 feet, or the nearest occupied square if none is free.':'Choose a visible, unoccupied square within '+Number(pending.range)+' feet. No Action, Bonus Action, or spell slot is spent until a valid destination is confirmed.';
  return '<section class="card" id="sr29-teleport-destination-picker"><div class="eyebrow">V29 · Teleport</div><h3>Choose a destination for '+sr29Html(pending.spellName)+'</h3><p class="smalltext muted">'+instructions+'</p>'+passengerPanel+'<div class="item-actions">'+(buttons||'<span class="muted">'+noSpace+'</span>')+'</div><div class="item-actions"><button class="btn small" data-action="sr29-teleport-cancel">Cancel teleport</button></div></section>';
}
function sr29RenderTeleportPrompt(){
  const pending=sr29TeleportState()?.pendingTeleport;
  if(!pending){if(SR29_TELEPORT_PROMPT_ID&&typeof closeModal==='function')closeModal();SR29_TELEPORT_PROMPT_ID='';return;}
  const localId=String(SR4?.myPlayerId||'solo');
  if(String(pending.playerId)!==localId||String(pending.id||'')===SR29_TELEPORT_PROMPT_ID)return;
  const markup=sr29TeleportDestinationPanel();
  if(!markup)return;
  SR29_TELEPORT_PROMPT_ID=String(pending.id||'pending');
  if(typeof showModal==='function')showModal(markup);
}
function sr29QueueTeleportDestination(player,spellName,args,range){
  const store=sr29TeleportState();if(!store||store.pendingTeleport)return false;
  const candidates=sr29PlayerTeleportCandidates(player,range,{requiresLOS:String(spellName||'').trim().toLowerCase()!=='dimension door',allowOccupiedArrival:String(spellName||'').trim().toLowerCase()==='dimension door'});
  if(!candidates.length)return false;
  const castArgs=Array.isArray(args)?args:[];
  const castMode=castArgs[4]&&typeof castArgs[4]==='object'?{...castArgs[4]}:{};
  const travelPassengerId=String(castMode.travelPassengerId||'');
  if(travelPassengerId&&!sr29TeleportPassengers(player,spellName).some(item=>item.id===travelPassengerId))return false;
  store.pendingTeleport={
    id:'teleport-'+Date.now()+'-'+String(player?.id||'solo'),
    playerId:String(player?.id||'solo'),playerName:String(player?.name||player?.character?.name||'Hero'),
    spellName:String(spellName),allyId:castArgs[2]??null,fromMP:!!castArgs[3],castMode,range:Number(range),travelPassengerId
  };
  if(state?.combat)state.view='combat';
  if(typeof save==='function')save();
  if(typeof sr4Broadcast==='function')sr4Broadcast();
  toast('Choose a legal destination to complete '+String(spellName)+'. No resources have been spent yet.');
  sr29RenderTeleportPrompt();
  return true;
}
function sr29SelectTeleportPassenger(player,passengerId){
  const store=sr29TeleportState(),pending=store?.pendingTeleport;
  if(!pending||!player||String(player.id||'')!==String(pending.playerId))return false;
  const id=String(passengerId||'');
  if(id&&!sr29TeleportPassengers(player,pending.spellName).some(item=>item.id===id))return false;
  pending.travelPassengerId=id;
  pending.castMode=pending.castMode&&typeof pending.castMode==='object'?pending.castMode:{};
  if(id)pending.castMode.travelPassengerId=id;else delete pending.castMode.travelPassengerId;
  SR29_TELEPORT_PROMPT_ID='';
  if(typeof closeModal==='function')closeModal();
  if(typeof save==='function')save();
  if(typeof render==='function')render();
  return true;
}
function sr29ResolvePendingTeleport(player,x,y){
  const store=sr29TeleportState(),pending=store?.pendingTeleport;
  if(!pending||!player||String(player.id||'')!==String(pending.playerId))return false;
  if(player.connected===false||Number(player.character?.hp)<=0)return false;
  const isDimensionDoor=String(pending.spellName||'').trim().toLowerCase()==='dimension door';
  const plan=sr29PlayerTeleportPlan(player,pending.range,{x:Number(x),y:Number(y)},{requiresLOS:!isDimensionDoor,allowOccupiedArrival:isDimensionDoor});
  if(!plan){toast('That teleport destination is no longer legal. Choose another visible, unoccupied square within range.');return false;}
  store.pendingTeleport=null;SR29_TELEPORT_PROMPT_ID='';
  if(typeof closeModal==='function')closeModal();
  const castMode={...(pending.castMode||{}),destination:{x:plan.to.x,y:plan.to.y},...(pending.travelPassengerId?{travelPassengerId:String(pending.travelPassengerId)}:{})};
  const result=sr14CastSpellComplete(player,pending.spellName,pending.allyId,pending.fromMP,castMode);
  if(!result)toast('The spell could not be completed; no teleport destination was committed.');
  if(typeof save==='function')save();
  if(typeof sr4Broadcast==='function')sr4Broadcast();
  return result===true;
}
function sr29CancelPendingTeleport(player){
  const store=sr29TeleportState(),pending=store?.pendingTeleport;
  if(!pending||!player||String(player.id||'')!==String(pending.playerId))return false;
  store.pendingTeleport=null;SR29_TELEPORT_PROMPT_ID='';
  if(typeof closeModal==='function')closeModal();
  if(typeof save==='function')save();
  if(typeof sr4Broadcast==='function')sr4Broadcast();
  return true;
}
function sr29ApplyPlayerTeleport(player,plan){
  const combat=state?.combat,id=String(player?.id||'solo');
  if(!combat||!plan?.to)return false;
  const destination={x:Number(plan.to.x),y:Number(plan.to.y)};
  if(!Number.isFinite(destination.x)||!Number.isFinite(destination.y))return false;
  if(combat.mp){
    combat.mp.heroPositions=combat.mp.heroPositions||{};
    combat.mp.heroPositions[id]=destination;
  }
  combat.heroPos=destination;
  if(typeof sr29ReconcileAbstractGrapples==='function')sr29ReconcileAbstractGrapples();
  if(typeof sr29ReconcileCombatGrapples==='function')sr29ReconcileCombatGrapples();
  return true;
}
function sr29ApplyPlayerSpellDisplacement(target,caster,mode,feet,origin=null){
  const combat=state?.combat,amount=Number(feet);
  if(!combat||!target||target.dead===true||target.isDead===true||!['push','pull'].includes(mode)||!Number.isFinite(amount)||amount<=0)return false;
  if(!combat.mp){
    const before=Number.isFinite(Number(target.distance))?Math.max(0,Number(target.distance)):5;
    const after=mode==='push'?before+amount:Math.max(0,before-amount);
    if(after===before)return false;
    target.distance=after;
    log(`${target.name} is ${mode==='push'?'pushed':'pulled'} ${Math.abs(after-before)} feet by the spell.`,'rolllog');
    sr29ReconcileAbstractGrapples();
    sr29ReconcileCombatGrapples();
    return true;
  }
  const sourcePos=origin||(caster?.id&&typeof sr12PlayerPos==='function'?sr12PlayerPos(caster.id):combat.heroPos);
  if(!sourcePos||typeof sr18DisplaceCombatant!=='function')return false;
  const verb=mode==='push'?'pushed':'pulled';
  const moved=sr18DisplaceCombatant({enemy:target},{pos:sourcePos},`The target is ${verb} ${amount} feet.`);
  if(moved&&target.position)target.position={...target.pos};
  return moved;
}

// The legacy multiplayer spell path receives structured slot records too, but its
// original consumer treats them as numbers and falls back to the scalar total.
if(typeof sr12ConsumeSlot==='function'){
  const sr29PriorConsumeSlot=sr12ConsumeSlot;
  sr12ConsumeSlot=function(c,slot){
    if(slot===false)return false;
    if(slot==null)return true;
    if(slot&&typeof slot==='object'&&Number(slot.level)>0){
      if(typeof sr7ConsumeCastSlot==='function')sr7ConsumeCastSlot(c,slot);
      else if(c?.spellSlotsByLevel){const level=Number(slot.level);c.spellSlotsByLevel[level]=Math.max(0,(Number(c.spellSlotsByLevel[level])||0)-1);if(typeof sr7UpdateSlotTotals==='function')sr7UpdateSlotTotals(c);}
      return true;
    }
    if(typeof slot==='number'&&slot>0&&c?.spellSlotsByLevel){
      const selected=typeof sr7ChooseCastSlot==='function'?sr7ChooseCastSlot(c,slot):null;
      if(selected&&typeof sr7ConsumeCastSlot==='function')sr7ConsumeCastSlot(c,selected);
      else{c.spellSlotsByLevel[slot]=Math.max(0,(Number(c.spellSlotsByLevel[slot])||0)-1);if(typeof sr7UpdateSlotTotals==='function')sr7UpdateSlotTotals(c);}
      return true;
    }
    return sr29PriorConsumeSlot.apply(this,arguments);
  };
}
let SR29_LAST_CAST_COMMIT_TRACE=null;
if(typeof sr14CastSpellComplete==='function'){
  const sr29PriorCastSpell=sr14CastSpellComplete;
  sr14CastSpellComplete=function(...args){
    const playerArg=args[0],spellName=args[1],spell=SRD52_SPELLS?.[spellName];
    const caster=playerArg?.character||state?.character;
    const player=playerArg||{id:typeof SR4!=='undefined'?(SR4.myPlayerId||'solo'):'solo',name:caster?.name||'Hero',character:caster};
    const effect=spell&&typeof sr14SpellEffectComplete==='function'?sr14SpellEffectComplete(spellName,spell):null;
    const castTime=String(spell?.castingTime||'Action'),castKind=/bonus action/i.test(castTime)?'bonus-action':/reaction/i.test(castTime)?'reaction':'action';
    if(!sr29ActionEconomyGate(caster,castKind,!!state?.combat))return false;
    const displacement=spell?sr29SpellDisplacementSpec(spell):null,repeatSave=spell?sr29RepeatSaveSpecForSpell(spellName,spell):null;
    const combat=state?.combat,target=combat?.mp?(typeof sr4Target==='function'?sr4Target():null):(typeof targetEnemy==='function'?targetEnemy():null);
    const harmfulKinds=new Set(['saveDamage','damage','control','debuff','attack']);
    if(effect&&harmfulKinds.has(effect.kind)&&target){
      const harmfulTargets=effect.area&&typeof sr14TargetListComplete==='function'?sr14TargetListComplete(player,spell,effect,target,combat?.mp&&typeof sr12PlayerPos==='function'?sr12PlayerPos(player.id):combat?.heroPos):[target];
      if((harmfulTargets||[]).some(victim=>victim&&sr29CannotHarm(caster,victim))){toast('The Charmed condition prevents you from harming its source.');return false;}
    }
    const resourcesBefore={actionSpent:caster?.actionSpent,bonusActionSpent:caster?.bonusActionSpent};
    const castMode=args[4]||{},reservedSlot=spell&&Number(spell.level)>0&&!castMode.ritual?sr14GetCastSlot(caster,Number(spell.level)):null;
    const slotLevel=Number(reservedSlot?.level??reservedSlot),slotKind=String(reservedSlot?.kind||'regular');
    const slotMapBefore=slotKind==='pact'?caster?.pactSlotsByLevel:caster?.spellSlotsByLevel;
    const slotCountBefore=Number(slotMapBefore?.[slotLevel])||0;
    // The scalar-slot compatibility path uses numeric zero as its valid-slot sentinel.
    const scalarSlotsBefore=reservedSlot===0?(Number(caster?.spellSlots)||0):0;
    const origin=combat?.mp&&typeof sr12PlayerPos==='function'?sr12PlayerPos(player.id):combat?.heroPos;
    const hadCharacterPosition=!!caster&&Object.prototype.hasOwnProperty.call(caster,'position');
    const previousCharacterPosition=hadCharacterPosition&&caster.position&&typeof caster.position==='object'?{...caster.position}:caster?.position;
    let teleportPlan=null,teleportPassengerPlan=null;
    const requestedPassengerId=String(castMode.travelPassengerId||'');
    if(requestedPassengerId&&!sr29TeleportSupportsPassenger(spellName,spell)){
      toast('This spell does not support a companion traveling with you.');return false;
    }
    if(requestedPassengerId&&combat?.mp){
      toast('Companion travel is not enabled for remote multiplayer encounters until traveler-consent routing is available.');return false;
    }
    if(effect?.kind==='teleport'&&!combat){
      toast('Non-combat travel teleport is not implemented yet.');return false;
    }
    if(effect?.kind==='teleport'&&combat){
      const teleportRange=sr29PlayerTeleportRange(spellName,spell);
      if(!Number.isFinite(teleportRange)||teleportRange<=0){toast('This teleport needs a supported range and destination rule before it can be used in tactical combat.');return false;}
      const requestedDestination=castMode.destination??castMode.teleportDestination??null;
      if(!requestedDestination){
        if(!sr29QueueTeleportDestination(player,spellName,args,teleportRange)){toast('No visible, unoccupied destination is available within this teleport’s range, or another teleport choice is already pending.');return false;}
        return false;
      }
      const isDimensionDoor=String(spellName||'').trim().toLowerCase()==='dimension door';
      teleportPlan=sr29PlayerTeleportPlan(player,teleportRange,requestedDestination,{requiresLOS:!isDimensionDoor,allowOccupiedArrival:isDimensionDoor});
      if(!teleportPlan){toast('That destination is not visible, is occupied or blocked, or is outside this teleport’s range.');return false;}
      if(requestedPassengerId){
        const passenger=sr29TeleportPassengers(player,spellName).find(item=>item.id===requestedPassengerId);
        const landing=passenger?sr29TeleportPassengerLandingCandidates(player,teleportPlan.to,requestedPassengerId,{allowOccupiedArrival:isDimensionDoor})[0]:null;
        if(!passenger||!landing){toast('That companion is no longer willing, within 5 feet, or able to arrive beside the chosen destination. No resources were spent.');return false;}
        teleportPassengerPlan={passenger,landing};
      }
    }
    let targets=[];
    if((displacement||repeatSave)&&combat&&effect&&['saveDamage','control','debuff','attack'].includes(effect.kind)){
      targets=effect.area&&typeof sr14TargetListComplete==='function'?sr14TargetListComplete(player,spell,effect,target,origin):[target].filter(Boolean);
      targets=(targets||[]).filter(item=>item&&!item.player&&Number(item.hp)>0);
    }
    const beforeLog=Array.isArray(state?.log)?state.log.length:0;
    const result=sr29PriorCastSpell.apply(this,args);
    sr29FinalizeCastResources(caster,castKind,result,resourcesBefore);
    // The legacy V18 cast path compares a structured slot object to a number, so
    // successful leveled casts can skip consumption. Ensure one slot is spent,
    // but do not double-spend if a future base resolver already consumed it.
    if(result&&reservedSlot&&Number.isFinite(slotLevel)&&slotLevel>0&&slotCountBefore>0){
      const slotMap=slotKind==='pact'?caster?.pactSlotsByLevel:caster?.spellSlotsByLevel;
      const currentCount=Number(slotMap?.[slotLevel])||0;
      if(currentCount>=slotCountBefore){
        if(typeof reservedSlot==='object'&&typeof sr7ConsumeCastSlot==='function'){
          try{sr7ConsumeCastSlot(caster,reservedSlot);}catch(error){console.warn('V29 slot helper failed; applying the verified slot fallback.',error);}
          const liveSlotMap=slotKind==='pact'?caster?.pactSlotsByLevel:caster?.spellSlotsByLevel;
          const afterHelper=Number(liveSlotMap?.[slotLevel])||0;
          // Some helper routes replace the slot-map object while applying a cast.
          // Re-read the live map after the helper, then use a direct decrement only
          // if the selected tier is still unchanged.
          if(afterHelper>=currentCount&&liveSlotMap){
            liveSlotMap[slotLevel]=Math.max(0,currentCount-1);
            if(typeof sr7UpdateSlotTotals==='function')sr7UpdateSlotTotals(caster);
          }
          if(castKind!=='reaction')caster.spellSlotSpentThisTurn=true;
        }else if(slotMap){
          slotMap[slotLevel]=Math.max(0,currentCount-1);
          if(typeof sr7UpdateSlotTotals==='function')sr7UpdateSlotTotals(caster);
          if(castKind!=='reaction')caster.spellSlotSpentThisTurn=true;
        }
      }
    }else if(result&&reservedSlot===0&&scalarSlotsBefore>0){
      const currentScalarSlots=Number(caster?.spellSlots)||0;
      if(currentScalarSlots>=scalarSlotsBefore){
        // A render/save may have migrated the scalar legacy total into a level map.
        // If so, spend the actual slot tier now rather than leaving the new map untouched.
        const migratedSlot=caster?.spellSlotsByLevel&&typeof sr7ChooseCastSlot==='function'?sr7ChooseCastSlot(caster,Number(spell?.level)||1):null;
        if(migratedSlot&&typeof sr7ConsumeCastSlot==='function')sr7ConsumeCastSlot(caster,migratedSlot);
        else caster.spellSlots=Math.max(0,currentScalarSlots-1);
        if(castKind!=='reaction')caster.spellSlotSpentThisTurn=true;
      }
    }
    if(result&&teleportPlan){
      // Restore the legacy resolver's fallback position before committing or failing the V29 arrival.
      if(hadCharacterPosition)caster.position=previousCharacterPosition;else if(caster)delete caster.position;
      const passengerId=String(teleportPassengerPlan?.passenger?.id||requestedPassengerId);
      const liveCompanion=passengerId?(state?.campaign?.companions||[]).find(item=>String(item?.id||'')===passengerId):null;
      const livePosition=liveCompanion?.pos||liveCompanion?.position;
      const originPosition=teleportPlan.from||origin;
      const stillNear=!!livePosition&&!!originPosition&&
        (typeof sr12Distance==='function'?sr12Distance(originPosition,livePosition):Math.max(Math.abs(Number(originPosition.x)-Number(livePosition.x)),Math.abs(Number(originPosition.y)-Number(livePosition.y)))*5)<=5;
      const stillEligible=!!liveCompanion&&liveCompanion.dead!==true&&liveCompanion.isDead!==true&&
        Number(liveCompanion.hp)!==0&&Number(liveCompanion.character?.hp)!==0&&
        liveCompanion.willing!==false&&liveCompanion.teleportWilling!==false&&liveCompanion.canBeTeleported!==false;
      const landing=teleportPassengerPlan?.landing||null;
      const livePassenger=liveCompanion?{...teleportPassengerPlan.passenger,companion:liveCompanion}:null;
      const casterArrival=sr29TeleportArrivalState(Number(teleportPlan.to.x),Number(teleportPlan.to.y),String(player?.id||'solo'));
      const passengerArrival=landing?.to?sr29TeleportArrivalState(Number(landing.to.x),Number(landing.to.y),String(player?.id||'solo'),passengerId):null;
      const passengerPlanValid=!teleportPassengerPlan||(livePassenger&&stillEligible&&stillNear&&passengerArrival?.valid);
      const collision=casterArrival.occupied||!!passengerArrival?.occupied;
      if(collision&&String(spellName||'').trim().toLowerCase()==='dimension door'&&passengerPlanValid){
        if(combat?.mp&&combat.mp.heroPositions)combat.mp.heroPositions[String(player.id||'solo')]={x:Number(originPosition.x),y:Number(originPosition.y)};
        if(combat)combat.heroPos={x:Number(originPosition.x),y:Number(originPosition.y)};
        sr29TeleportFailOnOccupiedArrival(player,livePassenger,casterArrival.occupied?casterArrival:passengerArrival);
      }else if(!casterArrival.valid||!passengerPlanValid){
        if(combat?.mp&&combat.mp.heroPositions)combat.mp.heroPositions[String(player.id||'solo')]={x:Number(originPosition.x),y:Number(originPosition.y)};
        if(combat)combat.heroPos={x:Number(originPosition.x),y:Number(originPosition.y)};
        log('The spell was cast, but the selected arrival could not be committed safely. No traveler was moved.','badlog');
      }else{
        sr29ApplyPlayerTeleport(player,teleportPlan);
        log(`${player.name} teleports to an unoccupied space ${teleportPlan.travelFeet} feet away.`,'rolllog');
        if(livePassenger&&sr29ApplyTeleportPassenger(livePassenger,landing)){
          log(`${livePassenger.name} arrives in an unoccupied space beside ${player.name}.`,'rolllog');
        }else if(teleportPassengerPlan){
          if(combat?.mp&&combat.mp.heroPositions)combat.mp.heroPositions[String(player.id||'solo')]={x:Number(originPosition.x),y:Number(originPosition.y)};
          if(combat)combat.heroPos={x:Number(originPosition.x),y:Number(originPosition.y)};
          log('The companion could not be placed in the reserved arrival space after the spell resolved. The spell has still been cast; no traveler was moved.','badlog');
        }
      }
      if(typeof save==='function')save();
      if(typeof render==='function')render();
    }
    if(result&&(displacement||repeatSave)&&targets.length){
      const entries=(state?.log||[]).slice(beforeLog);
      for(const victim of targets){
        const failed=sr29SpellTargetFailedSave(victim,entries);
        const attackHit=effect.kind==='attack'&&!entries.some(entry=>String(entry?.msg??entry??'').includes(`${spellName} misses ${victim.name}`));
        if(repeatSave&&effect.condition){
          const details=sr29SpellSaveDetails(victim,entries),ability=sr29NormalizeSaveAbility(effect.save||details.ability||repeatSave.ability||'');
          const dc=Number(details.dc)||sr29SpellSaveDC(caster,spell);
          sr29AttachRepeatSave(victim,effect.condition,spellName,caster,ability,dc,repeatSave,player.id);
        }
        if(displacement&&(failed||attackHit))sr29ApplyPlayerSpellDisplacement(victim,player,displacement.mode,displacement.feet,origin);
      }
    }
    sr29ReconcileAbstractGrapples();
    sr29ReconcileCombatGrapples();
    const traceMap=slotKind==='pact'?caster?.pactSlotsByLevel:caster?.spellSlotsByLevel;
    SR29_LAST_CAST_COMMIT_TRACE={playerId:String(player?.id||''),spellName:String(spellName),fromMP:!!args[3],result:!!result,reservedSlot:reservedSlot&&typeof reservedSlot==='object'?{...reservedSlot}:reservedSlot,slotLevel,slotKind,slotCountBefore,slotCountAfter:Number(traceMap?.[slotLevel])||0,scalarSlotsAfter:Number(caster?.spellSlots)||0,castKind};
    return result;
  };
}
if(typeof document!=='undefined'&&typeof document.addEventListener==='function'){
  document.addEventListener('click',function(event){
    const button=event.target?.closest?.('button[data-action="sr29-teleport-destination"],button[data-action="sr29-teleport-cancel"],button[data-action="sr29-teleport-passenger"]');
    if(!button)return;
    event.preventDefault();event.stopImmediatePropagation();
    const pending=sr29TeleportState()?.pendingTeleport,player=sr29TeleportPlayerById(pending?.playerId);
    if(!pending||!player)return;
    if(button.dataset.action==='sr29-teleport-cancel'){
      if(SR4?.role==='guest')sr4Send({type:'COMBAT',action:'teleport-cancel'});
      else sr29CancelPendingTeleport(player);
      return;
    }
    if(button.dataset.action==='sr29-teleport-passenger'){
      sr29SelectTeleportPassenger(player,button.dataset.passengerId||'');
      return;
    }
    const x=Number(button.dataset.x),y=Number(button.dataset.y);
    if(SR4?.role==='guest')sr4Send({type:'COMBAT',action:'teleport-destination',x,y});
    else sr29ResolvePendingTeleport(player,x,y);
  },true);
}
if(typeof render==='function'){
  const sr29PriorRenderForTeleport=render;
  render=function(...args){
    const result=sr29PriorRenderForTeleport.apply(this,args);
    try{sr29RenderTeleportPrompt();}catch(error){console.warn('Teleport destination prompt:',error);}
    return result;
  };
}
if(typeof sr12CastSpell==='function'){
  const sr29PriorLegacyCastSpell=sr12CastSpell;
  sr12CastSpell=function(player,name,allyId=null,...args){
    const spell=SRD52_SPELLS?.[name]?null:(SR9_SPELLS?.[name]||SPELLS?.[name]);
    if(!spell||spell.kind!=='teleport')return sr29PriorLegacyCastSpell.apply(this,[player,name,allyId,...args]);
    if(!state?.combat?.mp){toast('This legacy teleport is only supported in tactical multiplayer combat.');return false;}
    const caster=player?.character;
    const castKind=/bonus action/i.test(String(spell.castingTime||(/misty step/i.test(name)?'Bonus Action':'Action')))?'bonus-action':/reaction/i.test(String(spell.castingTime||''))?'reaction':'action';
    if(!sr29ActionEconomyGate(caster,castKind,true))return false;
    const range=sr29PlayerTeleportRange(name,spell),plan=Number.isFinite(range)&&range>0?sr29PlayerTeleportPlan(player,range):null;
    if(!plan){toast('This legacy teleport has no legal visible destination within its supported range.');return false;}
    const resourcesBefore={actionSpent:caster?.actionSpent,bonusActionSpent:caster?.bonusActionSpent};
    const spellTable=SR9_SPELLS?.[name]?SR9_SPELLS:SPELLS,originalSpell=spellTable[name];
    const utilitySpell={...originalSpell,kind:'utility'};
    // Reuse the legacy spell's slot, concentration and action flow, but suppress its
    // unsafe direct-position write. V29 commits the prevalidated destination afterward.
    spellTable[name]=utilitySpell;
    if(castKind==='bonus-action'&&caster)caster.actionSpent=false;
    let result=false;
    try{result=sr29PriorLegacyCastSpell.apply(this,[player,name,allyId,...args]);}
    finally{spellTable[name]=originalSpell;}
    if(!result){
      if(caster){caster.actionSpent=resourcesBefore.actionSpent;caster.bonusActionSpent=resourcesBefore.bonusActionSpent;}
      return false;
    }
    if(caster){
      if(castKind==='bonus-action'){caster.actionSpent=resourcesBefore.actionSpent;caster.bonusActionSpent=true;}
      else if(castKind==='reaction'){caster.actionSpent=resourcesBefore.actionSpent;caster.bonusActionSpent=resourcesBefore.bonusActionSpent;caster.reactionAvailable=false;}
      if(Number(spell.level)>0&&castKind!=='reaction')caster.spellSlotSpentThisTurn=true;
    }
    sr29ApplyPlayerTeleport(player,plan);
    log(`${player.name} completes the legacy teleport at a legal destination ${plan.travelFeet} feet away.`,'rolllog');
    return result;
  };
}

let SR29_DAMAGE_RESOLUTION=null;
function sr29WithDamageResolution(action){
  const root=!SR29_DAMAGE_RESOLUTION;
  if(root)SR29_DAMAGE_RESOLUTION={concentrationTargets:new Set(),repeatSaveTargets:new Set()};
  try{return action(SR29_DAMAGE_RESOLUTION);}
  finally{if(root)SR29_DAMAGE_RESOLUTION=null;}
}
function sr29ConcentrationAfterDamage(target,amount){
  const damage=Math.max(0,Number(amount)||0);
  const activeRecord=(target?.activeEffects||[]).find(effect=>effect&&(effect.concentration===true||effect.kind==='concentration'));
  const spellName=String(target?.concentration?.spell||activeRecord?.name||target?.concentrationSpell||'');
  if(!target||damage<=0||!spellName)return {checked:false,reason:'no-active-concentration'};
  if(target.mpDead===true||target.dead===true||target.unconscious===true||Number(target.hp)<=0||
      (typeof sr29Has==='function'&&sr29Has(target,'incapacitated'))){
    if(typeof sr29BreakConcentration==='function')sr29BreakConcentration(target);
    else target.concentration=null;
    if(typeof log==='function')log(`${target.name||'The creature'} loses concentration on ${spellName} because it is incapacitated.`,'badlog');
    if(typeof save==='function')save();
    return {checked:false,broken:true,reason:'incapacitated'};
  }
  if(typeof sr14SavingThrow!=='function')return {checked:false,reason:'saving-throw-service-unavailable'};
  const dc=Math.max(10,Math.floor(damage/2));
  const result=sr14SavingThrow(target,'CON',dc);
  if(!result?.success){
    if(typeof sr29BreakConcentration==='function')sr29BreakConcentration(target);
    else target.concentration=null;
    if(typeof log==='function')log(`${target.name||'The creature'} loses concentration on ${spellName} (${result?.total??'—'} vs DC ${dc}).`,'badlog');
    if(typeof save==='function')save();
    return {checked:true,success:false,dc,result,spell:spellName};
  }
  if(typeof log==='function')log(`${target.name||'The creature'} maintains concentration on ${spellName} (${result.total} vs DC ${dc}).`,'rolllog');
  return {checked:true,success:true,dc,result,spell:spellName};
}
function sr29RepeatSaveAfterDamage(target,amount,rolls=null){
  if(Number(amount)<=0||!target)return {attempted:0,ended:0,failed:0,skipped:0};
  const result=sr29ProcessRepeatSaves(target,'damage',sr29NextDamageEventKey(),rolls);
  // Persist both successful removals and failed-save event keys so a reload
  // cannot silently reroll the same damage event.
  if(result.attempted>0&&typeof save==='function')save();
  return result;
}
// Connect actual resolved damage transactions to the condition engine. Hook the
// three canonical endpoints separately: solo-player HP, multiplayer-player HP,
 // and creature HP. Use the post-mitigation amount so immunity/guard/temp HP do not
// create a repeat-save event, and never infer damage from a requested amount.
if(typeof damagePlayer==='function'){
  const sr29PriorDamagePlayer=damagePlayer;
  damagePlayer=function(amount,...args){
    return sr29WithDamageResolution(context=>{
      const target=state?.character,hpBefore=Number(target?.hp)||0,tempBefore=Number(target?.tempHP)||0;
      const result=sr29PriorDamagePlayer.call(this,amount,...args);
      const damageTaken=Math.max(0,hpBefore-(Number(target?.hp)||0))+Math.max(0,tempBefore-(Number(target?.tempHP)||0));
      if(target&&damageTaken>0&&!context.concentrationTargets.has(target)){
        context.concentrationTargets.add(target);
        sr29ConcentrationAfterDamage(target,damageTaken);
      }
      if(target&&damageTaken>0&&!context.repeatSaveTargets.has(target)){
        context.repeatSaveTargets.add(target);
        sr29RepeatSaveAfterDamage(target,damageTaken);
      }
      return result;
    });
  };
}
if(typeof sr12DamageHero==='function'){
  const sr29PriorDamageHero=sr12DamageHero;
  sr12DamageHero=function(player,amount,damageType='physical',...args){
    return sr29WithDamageResolution(context=>{
      const target=player?.character,hpBefore=Number(target?.hp)||0,tempBefore=Number(target?.tempHP)||0;
      const result=sr29PriorDamageHero.call(this,player,amount,damageType,...args);
      const damageTaken=Math.max(0,hpBefore-(Number(target?.hp)||0))+Math.max(0,tempBefore-(Number(target?.tempHP)||0));
      const multiplier=target&&typeof sr14DamageMultiplier==='function'?sr14DamageMultiplier(target,damageType):1;
      const downedDamage=hpBefore<=0&&target&&!target.mpDead&&Math.floor(Math.max(0,Number(amount)||0)*multiplier)>0;
      if(target&&(damageTaken>0||downedDamage)){
        const taken=damageTaken||Math.max(1,Math.floor(Math.max(0,Number(amount)||0)*multiplier));
        if(damageTaken>0&&!context.concentrationTargets.has(target)){
          context.concentrationTargets.add(target);
          sr29ConcentrationAfterDamage(target,damageTaken);
        }
        if(!context.repeatSaveTargets.has(target)){
          context.repeatSaveTargets.add(target);
          sr29RepeatSaveAfterDamage(target,taken);
        }
      }
      return result;
    });
  };
}
if(typeof sr12ApplyDamage==='function'){
  const sr29PriorCreatureDamage=sr12ApplyDamage;
  sr12ApplyDamage=function(target,amount,...args){
    return sr29WithDamageResolution(context=>{
      const hpBefore=Number(target?.hp)||0,tempBefore=Number(target?.tempHP)||0;
      const result=sr29PriorCreatureDamage.call(this,target,amount,...args);
      const damageTaken=Math.max(0,hpBefore-(Number(target?.hp)||0))+Math.max(0,tempBefore-(Number(target?.tempHP)||0));
      if(target&&hpBefore>0&&damageTaken>0){
        if(SR29_DAMAGE_TRACK)SR29_DAMAGE_TRACK.processed.add(target);
        if(!context.concentrationTargets.has(target)){
          context.concentrationTargets.add(target);
          sr29ConcentrationAfterDamage(target,damageTaken);
        }
        if(!context.repeatSaveTargets.has(target)){
          context.repeatSaveTargets.add(target);
          sr29RepeatSaveAfterDamage(target,damageTaken);
        }
      }
      return result;
    });
  };
}
// Legacy SRD feature/spell handlers still contain a few direct creature HP writes.
// Snapshot combatants around those action boundaries and route any unhandled HP loss
// into the same repeat-save service. Typed damage calls mark their target so they
// are not counted twice by this compatibility bridge.
let SR29_DAMAGE_TRACK=null;
function sr29TrackDirectCreatureDamage(fn){
  if(typeof fn!=='function')return fn;
  return function(...args){
    if(SR29_DAMAGE_TRACK)return fn.apply(this,args);
    const enemies=(state?.combat?.enemies||[]).slice();
    const before=new Map(enemies.map(enemy=>[enemy,Math.max(0,Number(enemy?.hp)||0)]));
    const context={processed:new Set()};
    SR29_DAMAGE_TRACK=context;
    try{return fn.apply(this,args);}
    finally{
      SR29_DAMAGE_TRACK=null;
      for(const enemy of enemies){
        const lost=Math.max(0,(before.get(enemy)||0)-(Number(enemy?.hp)||0));
        if(lost>0&&!context.processed.has(enemy))sr29RepeatSaveAfterDamage(enemy,lost);
      }
    }
  };
}
if(typeof sr12CastSpell==='function')sr12CastSpell=sr29TrackDirectCreatureDamage(sr12CastSpell);
if(typeof sr9Attack==='function')sr9Attack=sr29TrackDirectCreatureDamage(sr9Attack);
if(typeof playerAttack==='function')playerAttack=sr29TrackDirectCreatureDamage(playerAttack);
function sr29RepeatSaveTurnKey(kind,target){
  return `${sr29CurrentCycle()}:${kind}:${target?.id||target?.name||'actor'}`;
}
if(typeof afterPlayerAction==='function'){
  const sr29PriorAfterPlayerAction=afterPlayerAction;
  afterPlayerAction=function(...args){
    if(state?.combat&&state.character)sr29ProcessRepeatSaves(state.character,'end-turn',sr29RepeatSaveTurnKey('hero',state.character));
    return sr29PriorAfterPlayerAction.apply(this,args);
  };
}
if(typeof sr7ExpireConditions==='function'){
  const sr29PriorExpireConditions=sr7ExpireConditions;
  sr7ExpireConditions=function(target,...args){
    if(target&&target!==state?.character)sr29ProcessRepeatSaves(target,'end-turn',sr29RepeatSaveTurnKey('enemy',target));
    return sr29PriorExpireConditions.apply(this,[target,...args]);
  };
}
if(typeof sr10EnemyTurn==='function'){
  const sr29PriorSoloEnemyTurn=sr10EnemyTurn;
  sr10EnemyTurn=function(entry,...args){
    const enemy=state?.combat?.enemies?.[Number(entry?.index)],previous=SR29_PHASE;SR29_PHASE='enemy';
    try{
      const result=sr29PriorSoloEnemyTurn.call(this,entry,...args);
      if(enemy)sr29ProcessRepeatSaves(enemy,'end-turn',sr29RepeatSaveTurnKey('enemy',enemy));
      return result;
    }finally{SR29_PHASE=previous;}
  };
}
if(typeof sr10CompanionTurn==='function'){
  const sr29PriorSoloCompanionTurn=sr10CompanionTurn;
  sr10CompanionTurn=function(entry,...args){
    const ally=state?.campaign?.companions?.[Number(entry?.index)];
    const result=sr29PriorSoloCompanionTurn.call(this,entry,...args);
    if(ally)sr29ProcessRepeatSaves(ally,'end-turn',sr29RepeatSaveTurnKey('companion',ally));
    return result;
  };
}
if(typeof sr12EndRound==='function'){
  const sr29PriorEndRound=sr12EndRound;
  sr12EndRound=function(...args){
    const players=state?.campaign?.multiplayer?.players||[],enemies=state?.combat?.enemies||[];
    const playerReactions=players.map(p=>[p?.character,p?.character?.reactionAvailable]),enemyReactions=enemies.map(e=>[e,e?.reactionAvailable]);
    const result=sr29PriorEndRound.apply(this,args);
    for(const [actor,available] of playerReactions)if(actor)actor.reactionAvailable=available;
    for(const [enemy,available] of enemyReactions)if(enemy)enemy.reactionAvailable=available;
    return result;
  };
}
function sr29BeginEnemyTurn(enemy){if(enemy)enemy.reactionAvailable=true;return enemy;}
if(typeof sr12EnemyTurn==='function'){
  const sr29PriorEnemyTurn=sr12EnemyTurn;
  sr12EnemyTurn=function(enemy,...args){
    sr29BeginEnemyTurn(enemy);
    return sr29PriorEnemyTurn.call(this,enemy,...args);
  };
}
if(typeof sr12AdvanceIndex==='function'&&typeof sr12TurnActor==='function'){
  const sr29PriorAdvanceIndex=sr12AdvanceIndex;
  sr12AdvanceIndex=function(...args){
    const b=state?.combat,actor=sr12TurnActor();let target=null;
    if(actor?.kind==='hero')target=sr12PlayerById(actor.id)?.character||null;
    else if(actor?.kind==='enemy')target=b?.enemies?.[Number(actor.index)]||null;
    else if(actor?.kind==='companion')target=state?.campaign?.companions?.[Number(actor.index)]||null;
    if(target)sr29ProcessRepeatSaves(target,'end-turn',typeof sr12CombatKey==='function'?sr12CombatKey(actor,b):sr29RepeatSaveTurnKey(actor.kind,target));
    return sr29PriorAdvanceIndex.apply(this,args);
  };
}
if(typeof sr18ResolveMonsterAction==='function'){
  const sr29PriorMonsterActionPhase=sr18ResolveMonsterAction;
  sr18ResolveMonsterAction=function(...args){
    const previous=SR29_PHASE;SR29_PHASE='enemy';
    try{return sr29PriorMonsterActionPhase.apply(this,args);}finally{SR29_PHASE=previous;}
  };
}
if(typeof sr7PlayerAttack==='function'){
  const sr29PriorSoloGridAttack=sr7PlayerAttack;
  sr7PlayerAttack=function(...args){
    const c=state?.character;if(state?.combat&&!sr29ActionEconomyGate(c,'action',true))return false;
    const before=new Map((state?.combat?.enemies||[]).map(enemy=>[enemy,Number(enemy.hp)||0]));
    const target=typeof targetEnemy==='function'?targetEnemy():null;
    if(sr29CannotHarm(c,target)){toast('The Charmed condition prevents you from harming its source.');return false;}
    const result=sr29PriorSoloGridAttack.apply(this,args);
    for(const [enemy,hp] of before){const dealt=hp-(Number(enemy.hp)||0);if(dealt>0)sr29RepeatSaveAfterDamage(enemy,dealt);}
    return result;
  };
}


function sr29FinalizeCastResources(caster,kind,result,before={}){
  if(!result||!caster||kind!=='reaction'||!state?.combat)return false;
  caster.actionSpent=before.actionSpent;
  caster.bonusActionSpent=before.bonusActionSpent;
  caster.reactionAvailable=false;
  return true;
}
function sr29ActionEconomyGate(actor,kind,checkResource=!!state?.combat){
  if(!actor)return false;
  if(!sr29CanAct(actor,kind)){toast(`Your current condition prevents you from taking a ${kind==='bonus-action'?'Bonus Action':kind==='reaction'?'Reaction':'Action'}.`);return false;}
  if(checkResource&&kind==='action'&&actor.actionSpent===true){toast('Your Action is already spent.');return false;}
  if(checkResource&&kind==='bonus-action'&&actor.bonusActionSpent===true){toast('Your Bonus Action is already spent.');return false;}
  if(checkResource&&kind==='reaction'&&actor.reactionAvailable===false){toast('Your Reaction is already spent.');return false;}
  return true;
}
// Central player entry-point gates: the condition registry, not a scattered list of
// condition names, decides whether an action, Bonus Action, or Reaction is available.
if(typeof sr12HeroAction==='function'){
  const sr29PriorHeroAction=sr12HeroAction;
  sr12HeroAction=function(player,action,...args){
    const c=player?.character,a=String(action||'');
    const nonAction=new Set(['target','move','end','death-save','sr14-feature','feature','spell','power','power-class']);
    const bonusAction=new Set(['second-wind','cunning-dash','cunning-disengage','cunning-hide']);
    if(bonusAction.has(a)&&!sr29ActionEconomyGate(c,'bonus-action'))return false;
    if(!nonAction.has(a)&&!bonusAction.has(a)&&!sr29ActionEconomyGate(c,'action'))return false;
    return sr29PriorHeroAction.call(this,player,action,...args);
  };
}
if(typeof sr14RunFeature==='function'){
  const sr29PriorRunFeature=sr14RunFeature;
  sr14RunFeature=function(player,key,option=''){
    const c=player?.character||state?.character,k=String(key||'');
    const bonus=new Set(['rage','inspiration','wildShape','secondWind','flurry','layOnHands','huntersMark','cunningDash','cunningDisengage','cunningHide','innateSorcery']);
    const action=new Set(['divineSpark','eldritchBlast']);
    const free=new Set(['actionSurge']);
    const kind=k==='cuttingWords'?'reaction':bonus.has(k)?'bonus-action':action.has(k)?'action':free.has(k)?'free':null;
    if(kind&&!sr29ActionEconomyGate(c,kind,!!state?.combat&&!free.has(k)))return false;
    const previousBonus=c?.bonusActionSpent;
    if(k==='actionSurge'&&c)c.bonusActionSpent=false;
    let result;
    try{result=sr29PriorRunFeature.call(this,player,key,option);}
    finally{if(k==='actionSurge'&&c)c.bonusActionSpent=previousBonus;}
    if(result&&kind==='reaction'&&state?.combat)c.reactionAvailable=false;
    return result;
  };
}
if(typeof sr12ClassPower==='function'){
  const sr29PriorClassPower=sr12ClassPower;
  sr12ClassPower=function(player,...args){
    const c=player?.character,cls=c?.classId;
    if(!state?.combat)return sr29PriorClassPower.call(this,player,...args);
    if(cls==='Wizard'){toast('Arcane Recovery is used during a Short Rest, not in combat.');return false;}
    const freeActionSurge=cls==='Fighter',actionPower=cls==='Cleric'||cls==='Warlock';
    if(!sr29ActionEconomyGate(c,freeActionSurge||actionPower?'action':'bonus-action',!freeActionSurge))return false;
    if(freeActionSurge||actionPower){
      const previousBonus=c.bonusActionSpent;
      c.bonusActionSpent=false;
      const result=sr29PriorClassPower.call(this,player,...args);
      c.bonusActionSpent=previousBonus;
      if(result&&cls==='Cleric')c.actionSpent=true;
      return result;
    }
    return sr29PriorClassPower.call(this,player,...args);
  };
}
if(typeof sr137CunningAction==='function'){
  const sr29PriorCunningAction=sr137CunningAction;
  sr137CunningAction=function(player,mode,...args){
    if(!sr29ActionEconomyGate(player?.character,'bonus-action',!!state?.combat))return false;
    return sr29PriorCunningAction.call(this,player,mode,...args);
  };
}
if(typeof sr12HeroAttack==='function'){
  const sr29PriorHeroAttack=sr12HeroAttack;
  sr12HeroAttack=function(player,targetOverride=null,reaction=false,...args){
    const kind=reaction?'reaction':'action',character=player?.character;
    const target=targetOverride||(typeof sr4Target==='function'?sr4Target():null);
    if(sr29CannotHarm(character,target)){toast('The Charmed condition prevents you from harming its source.');return false;}
    if(!sr29ActionEconomyGate(character,kind,!!state?.combat))return false;
    const weapon=String(character?.weapon||''),mastery=sr29WeaponMasteryFor(character,weapon);
    const beforeLog=(state?.log||[]).length,beforeLogHead=(state?.log||[])[0]||null,origin=state?.combat?.mp?sr12PlayerPos(player?.id):null;
    const actionSpentBefore=character?.actionSpent,bonusActionSpentBefore=character?.bonusActionSpent;
    const result=sr29PriorHeroAttack.call(this,player,targetOverride,reaction,...args);
    if(reaction&&result&&character){character.actionSpent=actionSpentBefore;character.bonusActionSpent=bonusActionSpentBefore;character.reactionAvailable=false;}
    if(result&&state?.combat?.mp&&mastery==='Push'&&target&&origin){
      const prefix=`${player?.name||character?.name||''} attacks ${target.name}:`,logs=state.log||[],headIndex=beforeLogHead?logs.indexOf(beforeLogHead):logs.length;
      const newEntries=headIndex>=0?logs.slice(0,headIndex):logs.slice(0,Math.max(0,logs.length-beforeLog));
      const hits=newEntries.filter(entry=>{const message=String(entry?.msg??entry??'');return message.startsWith(prefix)&&/\b(?:Critical )?Hit\./i.test(message);}).length;
      for(let i=0;i<hits;i++)sr29ApplyMasteryPush(target,player,origin,weapon);
    }
    return result;
  };
}
if(typeof sr9Attack==='function'){
  const sr29PriorGridAttack=sr9Attack;
  sr9Attack=function(...args){
    if(state?.combat&&!sr29ActionEconomyGate(state.character,'action',true))return false;
    return sr29PriorGridAttack.apply(this,args);
  };
}
if(typeof playerAttack==='function'){
  const sr29PriorSoloAttack=playerAttack;
  playerAttack=function(...args){
    if(state?.combat&&!sr29ActionEconomyGate(state.character,'action',true))return false;
    return sr29PriorSoloAttack.apply(this,args);
  };
}
if(typeof sr10Disengage==='function'){
  const sr29PriorDisengage=sr10Disengage;
  sr10Disengage=function(...args){
    if(state?.combat&&!sr29ActionEconomyGate(state.character,'action',true))return false;
    return sr29PriorDisengage.apply(this,args);
  };
}
if(typeof sr10Dodge==='function'){
  const sr29PriorDodge=sr10Dodge;
  sr10Dodge=function(...args){
    if(state?.combat&&!sr29ActionEconomyGate(state.character,'action',true))return false;
    return sr29PriorDodge.apply(this,args);
  };
}

if(typeof sr14RunFeature==='function'&&!sr14RunFeature.__sr29StepOfWindExhaustionWrapped){
  const sr29PriorFinalRunFeature=sr14RunFeature;
  const sr29FinalRunFeature=function(player,key,option=''){
    const character=player?.character,originalBaseMovement=character?.baseMovement;
    const isDash=String(key||'')==='stepOfWind'&&String(option||'')!=='disengage';
    const beforeMovement=Number(character?.movement)||0,effectiveSpeed=isDash&&typeof sr29EffectiveSpeed==='function'?sr29EffectiveSpeed(character):0;
    if(isDash&&character)character.baseMovement=effectiveSpeed;
    let result=false;
    try{
      result=sr29PriorFinalRunFeature.call(this,player,key,option);
      if(result&&isDash&&character){
        const requiredMovement=beforeMovement+effectiveSpeed;
        if((Number(character.movement)||0)<requiredMovement)character.movement=requiredMovement;
      }
      return result;
    }finally{if(character){if(originalBaseMovement===undefined)delete character.baseMovement;else character.baseMovement=originalBaseMovement;}}
  };
  sr29FinalRunFeature.__sr29StepOfWindExhaustionWrapped=true;
  sr14RunFeature=sr29FinalRunFeature;
}

/* Alert initiative swap — host-authoritative, consent-based, before the first turn. */
function sr29InitiativeOrder(snapshot=state){
  const combat=snapshot?.combat;if(!combat)return null;
  const order=combat.mp?.turnOrder||combat.initiativeOrder||combat.turnOrder;
  return Array.isArray(order)&&order.length?order:null;
}
function sr29InitiativeEntryId(entry,index=0){
  return String(entry?.id||entry?.playerId||entry?.actorId||entry?.characterId||entry?.name||((entry?.kind||'actor')+':'+index));
}
function sr29InitiativeActor(entry,snapshot=state){
  if(!entry)return null;
  const kind=String(entry.kind||'').toLowerCase(),id=sr29InitiativeEntryId(entry);
  if(kind==='enemy'||entry.faction==='enemy'||entry.side==='enemy')return null;
  if(kind==='hero'||kind==='player'||entry.faction==='hero'||entry.side==='hero'){
    const player=(snapshot?.campaign?.multiplayer?.players||[]).find(p=>String(p?.id||p?.playerId||'')===id);
    if(player?.character)return player.character;
    const local=snapshot?.character;
    if(local&&(id===String(local.id||'')||id===String(local.name||'')||!snapshot?.combat?.mp&&kind==='hero'))return local;
    return null;
  }
  if(kind==='companion'||kind==='ally'){
    const companion=(snapshot?.campaign?.companions||[]).find((item,index)=>String(item?.id||item?.character?.id||item?.name||'')===id||String(index)===String(entry.index??''));
    return companion?.character&&typeof companion.character==='object'?companion.character:companion||null;
  }
  if(kind==='npc'){
    const npc=(snapshot?.campaign?.npcs||[]).find(item=>String(item?.id||item?.character?.id||item?.name||'')===id);
    return npc?.character&&typeof npc.character==='object'?npc.character:npc||null;
  }
  const player=(snapshot?.campaign?.multiplayer?.players||[]).find(p=>String(p?.id||'')===id);
  if(player?.character)return player.character;
  const companion=(snapshot?.campaign?.companions||[]).find(item=>String(item?.id||item?.character?.id||'')===id);
  if(companion)return companion.character&&typeof companion.character==='object'?companion.character:companion;
  if(snapshot?.character&&(id===String(snapshot.character.id||'')||id===String(snapshot.character.name||'')))return snapshot.character;
  return null;
}
function sr29HasAlertFeat(actor){
  if(!actor||typeof actor!=='object')return false;
  if(actor.alertFeat===true||actor.features?.alert===true||actor.featFlags?.alert===true)return true;
  const values=[actor.feats,actor.featList,actor.knownFeats,actor.features,actor.featureChoices];
  return values.some(list=>{
    if(Array.isArray(list))return list.some(item=>String(typeof item==='string'?item:item?.name||item?.id||'').trim().toLowerCase()==='alert');
    if(list&&typeof list==='object')return Object.entries(list).some(([key,value])=>key.toLowerCase()==='alert'&&value===true)||Object.values(list).some(item=>String(item?.name||item?.id||'').trim().toLowerCase()==='alert');
    return false;
  });
}
function sr29InitiativeScore(entry){
  for(const key of ['initiative','initiativeTotal','total','score']){
    const value=Number(entry?.[key]);if(Number.isFinite(value))return {key,value};
  }
  return null;
}
function sr29InitiativeLocalId(snapshot=state){
  if(snapshot?.combat?.mp)return String(SR4?.myPlayerId||snapshot.character?.id||'');
  const order=sr29InitiativeOrder(snapshot)||[];
  const found=order.find((entry,index)=>sr29InitiativeActor(entry,snapshot)===snapshot.character);
  return found?sr29InitiativeEntryId(found,order.indexOf(found)):String(snapshot.character?.id||snapshot.character?.name||'');
}
function sr29InitiativeSwapStorage(snapshot=state){
  const combat=snapshot?.combat;if(!combat)return null;
  return combat.mp||combat;
}
function sr29InitiativeSwapWindowOpen(snapshot=state,allowPending=false){
  const combat=snapshot?.combat;if(!combat||combat.initiativeSwapClosed===true||Number(combat.round||1)>1)return false;
  const storage=sr29InitiativeSwapStorage(snapshot);
  if(storage?.initiativeSwapClosed===true||(!allowPending&&storage?.pendingInitiativeSwap))return false;
  const index=Number(storage?.index??combat.turnIndex??combat.index??0);
  if(Number.isFinite(index)&&index>0)return false;
  return true;
}
function sr29InitiativeSwapAvailable(sourceId,snapshot=state,allowPending=false){
  if(!sr29InitiativeSwapWindowOpen(snapshot,allowPending))return false;
  const order=sr29InitiativeOrder(snapshot);if(!order)return false;
  const entry=order.find((item,index)=>sr29InitiativeEntryId(item,index)===String(sourceId||''));
  const actor=sr29InitiativeActor(entry,snapshot),storage=sr29InitiativeSwapStorage(snapshot);
  if(!entry||!actor||!sr29HasAlertFeat(actor)||!sr29InitiativeScore(entry)||sr29InitiativeActorIncapacitated(actor))return false;
  if(storage?.initiativeSwapUsedBy?.[String(sourceId)])return false;
  return true;
}
function sr29InitiativeActorIncapacitated(actor){
  return !actor||typeof sr29Has!=='function'||sr29Has(actor,'incapacitated');
}
function sr29InitiativeTargetKind(entry,actor,snapshot=state){
  const explicit=String(entry?.kind||'').toLowerCase();
  if(['companion','ally-companion'].includes(explicit))return 'companion';
  const isCompanion=(snapshot?.campaign?.companions||[]).some(item=>{
    const candidate=item?.character&&typeof item.character==='object'?item.character:item;
    return candidate===actor||String(item?.id||candidate?.id||'')===sr29InitiativeEntryId(entry);
  });
  if(isCompanion)return 'companion';
  return explicit||'hero';
}
function sr29InitiativeIsAlly(item,snapshot=state){
  const entry=item?.entry,actor=item?.actor;
  if(!entry||!actor)return false;
  const faction=String(entry.faction||entry.side||actor.faction||actor.side||'').trim().toLowerCase();
  if(faction)return ['ally','allies','friendly','hero','heroes','party','player','players','companion'].includes(faction);
  const kind=String(entry.kind||'').toLowerCase();
  if(['hero','player','companion','ally','friendly'].includes(kind))return true;
  const id=item.id;
  const player=(snapshot?.campaign?.multiplayer?.players||[]).find(p=>String(p?.id||p?.playerId||'')===id);
  if(player?.character===actor)return true;
  return (snapshot?.campaign?.companions||[]).some(companion=>{
    const candidate=companion?.character&&typeof companion.character==='object'?companion.character:companion;
    return candidate===actor;
  });
}
function sr29InitiativeSwapTargets(sourceId,snapshot=state){
  const order=sr29InitiativeOrder(snapshot)||[];
  return order.map((entry,index)=>({entry,id:sr29InitiativeEntryId(entry,index),actor:sr29InitiativeActor(entry,snapshot)}))
    .filter(item=>item.id!==String(sourceId||'')&&item.actor&&!!sr29InitiativeScore(item.entry)&&
      sr29InitiativeIsAlly(item,snapshot)&&!sr29InitiativeActorIncapacitated(item.actor));
}
function sr29CreateInitiativeSwapOffer(sourceId,targetId,snapshot=state){
  const from=String(sourceId||''),to=String(targetId||'');
  if(!from||!to||from===to)return {ok:false,reason:'invalid-selection'};
  if(!sr29InitiativeSwapAvailable(from,snapshot))return {ok:false,reason:'not-eligible-or-window-closed'};
  const storage=sr29InitiativeSwapStorage(snapshot);
  if(storage?.pendingInitiativeSwap)return {ok:false,reason:'another-swap-is-pending'};
  const targets=sr29InitiativeSwapTargets(from,snapshot),target=targets.find(item=>item.id===to);
  if(!target)return {ok:false,reason:'not-a-willing-ally-candidate'};
  const sourceEntry=(sr29InitiativeOrder(snapshot)||[]).find((entry,index)=>sr29InitiativeEntryId(entry,index)===from);
  if(snapshot?.combat?.mp){
    const players=snapshot.campaign?.multiplayer?.players||[];
    const sourcePlayer=players.find(p=>String(p?.id||p?.playerId||'')===from);
    const targetPlayer=players.find(p=>String(p?.id||p?.playerId||'')===to);
    if(!sourcePlayer||sourcePlayer.connected===false||!targetPlayer||targetPlayer.connected===false)return {ok:false,reason:'ally-not-connected'};
  }
  const targetKind=sr29InitiativeTargetKind(target.entry,target.actor,snapshot);
  storage.pendingInitiativeSwap={sourceId:from,targetId:to,sourceName:String(sr29InitiativeActor(sourceEntry,snapshot)?.name||from),targetName:String(target.actor.name||target.id),targetKind,createdRound:Number(snapshot.combat.round)||1};
  return {ok:true,pending:{...storage.pendingInitiativeSwap}};
}
function sr29ResolveInitiativeSwapConsent(targetId,accepted,snapshot=state){
  const storage=sr29InitiativeSwapStorage(snapshot),pending=storage?.pendingInitiativeSwap;
  if(!pending||String(pending.targetId)!==String(targetId||''))return {ok:false,reason:'no-matching-consent-request'};
  if(!accepted){delete storage.pendingInitiativeSwap;return {ok:true,accepted:false};}
  if(!sr29InitiativeSwapWindowOpen(snapshot,true)||!sr29InitiativeSwapAvailable(pending.sourceId,snapshot,true)){
    delete storage.pendingInitiativeSwap;return {ok:false,reason:'initiative-window-closed'};
  }
  const targets=sr29InitiativeSwapTargets(pending.sourceId,snapshot);
  if(!targets.some(item=>item.id===String(pending.targetId))){delete storage.pendingInitiativeSwap;return {ok:false,reason:'target-no-longer-eligible'};}
  if(snapshot?.combat?.mp){
    const players=snapshot.campaign?.multiplayer?.players||[];
    const sourcePlayer=players.find(p=>String(p?.id||p?.playerId||'')===String(pending.sourceId));
    const targetPlayer=players.find(p=>String(p?.id||p?.playerId||'')===String(pending.targetId));
    if(!sourcePlayer||sourcePlayer.connected===false||!targetPlayer||targetPlayer.connected===false){delete storage.pendingInitiativeSwap;return {ok:false,reason:'participant-disconnected'};}
  }
  const order=sr29InitiativeOrder(snapshot)||[];
  const sourceIndex=order.findIndex((entry,index)=>sr29InitiativeEntryId(entry,index)===pending.sourceId);
  const targetIndex=order.findIndex((entry,index)=>sr29InitiativeEntryId(entry,index)===pending.targetId);
  if(sourceIndex<0||targetIndex<0){delete storage.pendingInitiativeSwap;return {ok:false,reason:'initiative-entry-missing'};}
  const source=order[sourceIndex],target=order[targetIndex],sourceScore=sr29InitiativeScore(source),targetScore=sr29InitiativeScore(target);
  if(!sourceScore||!targetScore){delete storage.pendingInitiativeSwap;return {ok:false,reason:'initiative-score-missing'};}
  source[sourceScore.key]=targetScore.value;target[targetScore.key]=sourceScore.value;
  order.sort((a,b)=>(sr29InitiativeScore(b)?.value??-Infinity)-(sr29InitiativeScore(a)?.value??-Infinity));
  storage.initiativeSwapUsedBy=storage.initiativeSwapUsedBy&&typeof storage.initiativeSwapUsedBy==='object'?storage.initiativeSwapUsedBy:{};
  storage.initiativeSwapUsedBy[pending.sourceId]=true;
  storage.initiativeSwapResolved=true;
  snapshot.combat.initiativeSwapResolved=true;
  delete storage.pendingInitiativeSwap;
  return {ok:true,accepted:true,sourceId:pending.sourceId,targetId:pending.targetId,sourceInitiative:targetScore.value,targetInitiative:sourceScore.value};
}
function sr29PruneInitiativeSwap(snapshot=state){
  const storage=sr29InitiativeSwapStorage(snapshot),pending=storage?.pendingInitiativeSwap;
  if(!pending)return false;
  const order=sr29InitiativeOrder(snapshot)||[];
  const sourceEntry=order.find((entry,index)=>sr29InitiativeEntryId(entry,index)===String(pending.sourceId));
  const targetEntry=order.find((entry,index)=>sr29InitiativeEntryId(entry,index)===String(pending.targetId));
  const sourceActor=sr29InitiativeActor(sourceEntry,snapshot),targetActor=sr29InitiativeActor(targetEntry,snapshot);
  let invalid=!sourceEntry||!targetEntry||!sourceActor||!targetActor||
    !sr29HasAlertFeat(sourceActor)||sr29InitiativeActorIncapacitated(sourceActor)||
    sr29InitiativeActorIncapacitated(targetActor)||!sr29InitiativeSwapWindowOpen(snapshot,true);
  if(!invalid&&snapshot?.combat?.mp){
    const players=snapshot.campaign?.multiplayer?.players||[];
    const sourcePlayer=players.find(p=>String(p?.id||p?.playerId||'')===String(pending.sourceId));
    const targetPlayer=players.find(p=>String(p?.id||p?.playerId||'')===String(pending.targetId));
    invalid=!sourcePlayer||sourcePlayer.connected===false||!targetPlayer||targetPlayer.connected===false;
  }
  if(invalid){delete storage.pendingInitiativeSwap;return true;}
  return false;
}
function sr29CloseInitiativeSwapWindow(){
  const combat=state?.combat;if(!combat)return false;
  combat.initiativeSwapClosed=true;
  const storage=sr29InitiativeSwapStorage(state);if(storage)storage.initiativeSwapClosed=true;
  const pending=storage?.pendingInitiativeSwap;
  if(pending){delete storage.pendingInitiativeSwap;if(typeof sr4Broadcast==='function'&&state.combat.mp)sr4Broadcast();}
  return true;
}
function sr29InitiativeSwapPanel(snapshot=state){
  const order=sr29InitiativeOrder(snapshot),storage=sr29InitiativeSwapStorage(snapshot);
  if(!order||!storage)return '';
  sr29PruneInitiativeSwap(snapshot);
  const localId=sr29InitiativeLocalId(snapshot),pending=storage.pendingInitiativeSwap;
  if(pending){
    if(String(pending.targetId)===localId||(!snapshot?.combat?.mp&&String(pending.targetKind).toLowerCase()==='companion')){
      return '<section class="card" id="sr29-initiative-swap-consent"><div class="eyebrow">Alert · Initiative</div><h3>Initiative swap request</h3><p>'+sr29Html(pending.sourceName)+' asks to exchange initiative with '+sr29Html(pending.targetName)+'. You must be willing; accepting trades the two rolled initiative results without rerolling.</p><div class="item-actions"><button class="btn primary" data-action="sr29-initiative-swap-accept">Accept swap</button><button class="btn" data-action="sr29-initiative-swap-decline">Decline</button></div></section>';
    }
    if(String(pending.sourceId)===localId)return '<section class="card"><div class="eyebrow">Alert · Initiative</div><p>Waiting for '+sr29Html(pending.targetName)+' to accept or decline the initiative swap.</p></section>';
    return '';
  }
  if(!sr29InitiativeSwapAvailable(localId,snapshot))return '';
  const options=sr29InitiativeSwapTargets(localId,snapshot);
  if(!options.length)return '';
  const choices=options.map(item=>'<option value="'+sr29Html(item.id)+'">'+sr29Html(item.actor.name||item.id)+' · '+String(sr29InitiativeScore(item.entry)?.value)+'</option>').join('');
  return '<section class="card" id="sr29-initiative-swap-panel"><div class="eyebrow">Alert · Initiative</div><h3>Swap initiative with a willing ally</h3><p class="smalltext muted">Before the first turn begins, choose an ally. Their player must accept; a campaign companion requires explicit confirmation. The two rolled initiative results are exchanged without rerolling.</p><div class="field"><label for="sr29-initiative-swap-target">Willing ally</label><select id="sr29-initiative-swap-target">'+choices+'</select></div><button class="btn" data-action="sr29-initiative-swap-offer">Request initiative swap</button></section>';
}
function sr29InitiativeSwapFinishUI(result){
  if(typeof save==='function')save();
  if(state?.combat?.mp&&typeof sr4Broadcast==='function')sr4Broadcast();
  if(typeof render==='function')render();
  if(typeof toast==='function')toast(result?.ok?(result.accepted?'Initiative results swapped.':'Initiative swap declined.'):'Initiative swap could not be completed.');
  return result;
}
if(typeof sr12CombatPage==='function'){
  const sr29PriorInitiativeCombatPage=sr12CombatPage;
  sr12CombatPage=function(...args){return sr29PriorInitiativeCombatPage.apply(this,args)+sr29InitiativeSwapPanel();};
}
if(typeof sr12HandleCombat==='function'){
  const sr29PriorInitiativeHandleCombat=sr12HandleCombat;
  sr12HandleCombat=function(player,msg,...args){
    if(msg?.action==='initiative-swap-offer'){
      if(state?.combat?.mp&&(!player?.id||String(player.id)!==String(msg.sourceId||player.id)))return false;
      const result=sr29CreateInitiativeSwapOffer(String(player?.id||msg.sourceId||''),String(msg.targetId||''));
      if(result.ok){if(typeof save==='function')save();if(typeof sr4Broadcast==='function')sr4Broadcast();if(typeof render==='function')render();}
      return result.ok;
    }
    if(msg?.action==='initiative-swap-consent'){
      const pending=sr29InitiativeSwapStorage(state)?.pendingInitiativeSwap;
      if(!pending||String(player?.id||'')!==String(pending.targetId))return false;
      return sr29InitiativeSwapFinishUI(sr29ResolveInitiativeSwapConsent(String(player.id),msg.accepted===true));
    }
    return sr29PriorInitiativeHandleCombat.call(this,player,msg,...args);
  };
}
if(typeof document!=='undefined'&&typeof document.addEventListener==='function'){
  document.addEventListener('click',function(event){
    const button=event.target?.closest?.('button[data-action^="sr29-initiative-swap-"]');
    if(!button)return;
    event.preventDefault();event.stopImmediatePropagation();
    const player=state?.combat?.mp?(state.campaign?.multiplayer?.players||[]).find(item=>String(item.id)===String(SR4?.myPlayerId)):null;
    if(button.dataset.action==='sr29-initiative-swap-offer'){
      const targetId=String(document.getElementById('sr29-initiative-swap-target')?.value||'');
      if(!targetId)return;
      if(state?.combat?.mp&&SR4?.role==='guest')sr4Send({type:'COMBAT',action:'initiative-swap-offer',targetId});
      else{
        const result=sr29CreateInitiativeSwapOffer(String(player?.id||sr29InitiativeLocalId()),targetId);
        if(result.ok){if(typeof save==='function')save();if(state?.combat?.mp&&typeof sr4Broadcast==='function')sr4Broadcast();if(typeof render==='function')render();}
        else if(typeof toast==='function')toast('No legal initiative swap is available.');
      }
      return;
    }
    const pending=sr29InitiativeSwapStorage(state)?.pendingInitiativeSwap;
    if(button.dataset.action==='sr29-initiative-swap-accept'||button.dataset.action==='sr29-initiative-swap-decline'){
      const accepted=button.dataset.action==='sr29-initiative-swap-accept';
      if(state?.combat?.mp&&SR4?.role==='guest')sr4Send({type:'COMBAT',action:'initiative-swap-consent',accepted});
      else sr29InitiativeSwapFinishUI(sr29ResolveInitiativeSwapConsent(String(pending?.targetId||''),accepted));
    }
  },true);
}
if(typeof sr12AdvanceIndex==='function'){
  const sr29PriorInitiativeAdvance=sr12AdvanceIndex;
  sr12AdvanceIndex=function(...args){sr29CloseInitiativeSwapWindow();return sr29PriorInitiativeAdvance.apply(this,args);};
}
if(typeof sr12BeginHeroTurn==='function'){
  const sr29PriorInitiativeBeginHero=sr12BeginHeroTurn;
  sr12BeginHeroTurn=function(...args){sr29CloseInitiativeSwapWindow();return sr29PriorInitiativeBeginHero.apply(this,args);};
}
if(typeof sr12EnemyTurn==='function'){
  const sr29PriorInitiativeEnemyTurn=sr12EnemyTurn;
  sr12EnemyTurn=function(...args){sr29CloseInitiativeSwapWindow();return sr29PriorInitiativeEnemyTurn.apply(this,args);};
}
if(typeof sr10EnemyTurn==='function'){
  const sr29PriorInitiativeSoloEnemy=sr10EnemyTurn;
  sr10EnemyTurn=function(...args){sr29CloseInitiativeSwapWindow();return sr29PriorInitiativeSoloEnemy.apply(this,args);};
}

if(globalThis.__SR29_TEST){
  globalThis.__SR29_TEST.gameplay={version:SR29_GRAPPLE_GAMEPLAY_VERSION,initiativeSwapPanel:sr29InitiativeSwapPanel,pruneInitiativeSwap:sr29PruneInitiativeSwap,initiativeSwapAvailable:sr29InitiativeSwapAvailable,initiativeSwapTargets:sr29InitiativeSwapTargets,createInitiativeSwapOffer:sr29CreateInitiativeSwapOffer,resolveInitiativeSwapConsent:sr29ResolveInitiativeSwapConsent,closeInitiativeSwapWindow:sr29CloseInitiativeSwapWindow,actionEconomyGate:sr29ActionEconomyGate,finalizeCastResources:sr29FinalizeCastResources,runFeature:typeof sr14RunFeature==='function'?sr14RunFeature:null,classPower:typeof sr12ClassPower==='function'?sr12ClassPower:null,cunningAction:typeof sr137CunningAction==='function'?sr137CunningAction:null,heroAction:typeof sr12HeroAction==='function'?sr12HeroAction:null,heroAttack:typeof sr12HeroAttack==='function'?sr12HeroAttack:null,castSpell:typeof sr14CastSpellComplete==='function'?sr14CastSpellComplete:null,freeHands:sr29SoloFreeHands,activeGrapples:sr29SoloActiveGrapples,soloShove:sr29SoloShove,parseForcedDisplacement:sr29ParseForcedDisplacement,spellDisplacementSpec:sr29SpellDisplacementSpec,parseRepeatSave:sr29ParseRepeatSave,repeatSaveSpecForSpell:sr29RepeatSaveSpecForSpell,spellEffectComplete:typeof sr14SpellEffectComplete==='function'?sr14SpellEffectComplete:null,attachRepeatSave:sr29AttachRepeatSave,spellTargetFailedSave:sr29SpellTargetFailedSave,playerSpellDisplace:sr29ApplyPlayerSpellDisplacement,playerTeleportRange:sr29PlayerTeleportRange,playerTeleportCandidates:sr29PlayerTeleportCandidates,playerTeleportPlan:sr29PlayerTeleportPlan,teleportPassengers:sr29TeleportPassengers,teleportPassengerLandingCandidates:sr29TeleportPassengerLandingCandidates,teleportArrivalState:sr29TeleportArrivalState,selectTeleportPassenger:sr29SelectTeleportPassenger,applyTeleportPassenger:sr29ApplyTeleportPassenger,applyTeleportForceDamage:sr29TeleportApplyForceDamage,concentrationAfterDamage:sr29ConcentrationAfterDamage,withDamageAdapterOverrides:(overrides,action)=>{if(!overrides||typeof overrides!=='object'||typeof action!=='function')throw new Error('Damage adapter overrides and an action are required.');const previousCreature=sr12ApplyDamage,previousHero=sr12DamageHero;try{if(Object.prototype.hasOwnProperty.call(overrides,'creature'))sr12ApplyDamage=overrides.creature;if(Object.prototype.hasOwnProperty.call(overrides,'hero'))sr12DamageHero=overrides.hero;return action();}finally{sr12ApplyDamage=previousCreature;sr12DamageHero=previousHero;}},pendingTeleport:()=>sr29TeleportState()?.pendingTeleport||null,teleportDestinationPanel:sr29TeleportDestinationPanel,resolvePendingTeleport:sr29ResolvePendingTeleport,cancelPendingTeleport:sr29CancelPendingTeleport,handleCombat:typeof sr12HandleCombat==='function'?sr12HandleCombat:null,withRenderSuppressed:fn=>{const prior=render;render=()=>{};try{return fn();}finally{render=prior;}},castSlotSnapshot:(caster,level)=>{const slot=sr14GetCastSlot(caster,level),slotLevel=Number(slot?.level??slot),kind=String(slot?.kind||'regular'),map=kind==='pact'?caster?.pactSlotsByLevel:caster?.spellSlotsByLevel;return {slot,slotLevel,kind,count:Number(map?.[slotLevel])||0,scalar:Number(caster?.spellSlots)||0};},lastCastCommitTrace:()=>SR29_LAST_CAST_COMMIT_TRACE,applyPlayerTeleport:sr29ApplyPlayerTeleport,setSpellData:(name,spell)=>{if(typeof SRD52_SPELLS==='object')SRD52_SPELLS[name]=spell;},setLegacySpellData:(name,spell)=>{if(typeof SPELLS==='object')SPELLS[name]=spell;if(typeof SR9_SPELLS==='object')SR9_SPELLS[name]=spell;if(typeof SRD52_SPELLS==='object')delete SRD52_SPELLS[name];},castLegacySpell:(player,name,allyId=null)=>sr12CastSpell(player,name,allyId),gridMove:typeof sr9Move==='function'?sr9Move:null,moveHero:typeof sr12MoveHero==='function'?sr12MoveHero:null,enemyMove:typeof sr10EnemyMove==='function'?sr10EnemyMove:null,enemyStep:typeof sr12EnemyStep==='function'?sr12EnemyStep:null,resetHeroTurn:typeof sr10ResetHeroTurn==='function'?sr10ResetHeroTurn:null,beginHeroTurn:typeof sr12BeginHeroTurn==='function'?sr12BeginHeroTurn:null,cunningAction:typeof sr137CunningAction==='function'?sr137CunningAction:null,runFeature:typeof sr14RunFeature==='function'?sr14RunFeature:null,setConnection:(id,connection)=>{if(typeof SR4!=='undefined'&&SR4.conns instanceof Map)SR4.conns.set(String(id),connection);},gridEnemyPhase:typeof sr9EnemyPhase==='function'?sr9EnemyPhase:null,spellDiagnostics:(c,name)=>{const sp=SRD52_SPELLS?.[name],klass=sp?sr14CasterClass(c,sp):null;return {exists:!!sp,known:sr14SpellKnown(c,name),classCanCast:!!sp&&sr14ClassCanCast(c,sp),prepared:!!sp&&sr14SpellPrepared(c,name),effect:sp?sr14SpellEffectComplete(name,sp):null,klass,maxLevel:sp?sr14MaxSpellLevel(c,klass):0,slot:sp?sr14GetCastSlot(c,sp.level):null,actionGate:sr29ActionEconomyGate(c,'bonus-action',true)};},applyMastery:typeof sr7ApplyMastery==='function'?sr7ApplyMastery:null,weaponMasteryFor:sr29WeaponMasteryFor,canPushTarget:sr29CanPushTarget,applyMasteryPush:sr29ApplyMasteryPush,repeatSaveAfterDamage:sr29RepeatSaveAfterDamage,damagePlayer:typeof damagePlayer==='function'?damagePlayer:null,damageHero:typeof sr12DamageHero==='function'?sr12DamageHero:null,damageEnemy:typeof sr12ApplyDamage==='function'?sr12ApplyDamage:null,advanceIndex:typeof sr12AdvanceIndex==='function'?sr12AdvanceIndex:null,endRound:typeof sr12EndRound==='function'?sr12EndRound:null,beginHeroTurn:typeof sr12BeginHeroTurn==='function'?sr12BeginHeroTurn:null,beginEnemyTurn:sr29BeginEnemyTurn,enemyTurn:typeof sr12EnemyTurn==='function'?sr12EnemyTurn:null,chooseTargetSave:sr29SoloChooseTargetSaveAbility,multiplayerStartGrapple:sr29MpStartGrapple,multiplayerResolveGrappleSave:sr29MpResolveGrappleSave,multiplayerPruneGrappleChallenges:sr29MpPruneGrappleChallenges,multiplayerGrappleMovePlan:sr29MpGrappleMovePlan,multiplayerVoluntaryMovementEligibility:sr29MpVoluntaryMovementEligibility,multiplayerEscapeGrapple:sr29MpEscapeGrapple,reconcileAbstractGrapples:sr29ReconcileAbstractGrapples,appendageCapacity:sr29CreatureGrappleAppendageCapacity,nextAppendageSlot:sr29NextMonsterAppendageSlot};
}
