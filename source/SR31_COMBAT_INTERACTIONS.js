/* SOLO REALMS V31 — unified Help, attack mode, range, cover and mastery integration. */
const SR31_VERSION='31.0.0';

function sr31CombatDistance(a,b){
  if(!a||!b)return Infinity;
  if(typeof sr9Dist==='function')return sr9Dist(a,b);
  return (Math.abs(Number(a.x)-Number(b.x))+Math.abs(Number(a.y)-Number(b.y)))*5;
}
function sr31ActorPosition(actor){
  const players=state?.campaign?.multiplayer?.players||[];
  const owner=players.find(p=>p?.character===actor);
  if(owner)return state?.combat?.mp?.heroPositions?.[owner.id]||sr12PlayerPos(owner.id)||actor?.pos||null;
  if(actor===state?.character)return state?.combat?.heroPos||actor?.pos||null;
  return actor?.pos||actor?.position||null;
}
function sr31ThreateningCreature(creature,pos){
  if(!creature||Number(creature.hp)<=0||creature.mpDead)return false;
  const where=creature.pos||creature.position||pos;
  if(!where||sr31CombatDistance(where,pos)>5)return false;
  const conditions=typeof sr11Names==='function'?sr11Names(creature.conditions):[];
  return !['incapacitated','stunned','paralyzed','petrified','unconscious'].some(name=>conditions.includes(name));
}
function sr31HasRangedThreatenedActor(actor){
  if(!state?.combat||!actor)return false;
  const pos=sr31ActorPosition(actor);
  if(!pos)return false;
  const players=state?.campaign?.multiplayer?.players||[];
  const owner=players.find(player=>player?.character===actor);
  if(owner||actor===state.character){
    return (state.combat.enemies||[]).some(enemy=>sr31ThreateningCreature(enemy,pos));
  }
  if(state.combat.mp){
    return players.some(player=>{
      if(!player?.connected||!player.character||player.character===actor)return false;
      const heroPos=state.combat.mp.heroPositions?.[player.id]||sr12PlayerPos(player.id);
      return sr31ThreateningCreature(player.character,heroPos);
    });
  }
  return sr31ThreateningCreature(state.character,pos);
}
function sr31ClearHelp(b=state?.combat){
  if(!b)return false;
  const had=!!(b.helpedTarget||b.helpedBy||b.helpedById);
  delete b.helpedTarget;delete b.helpedBy;delete b.helpedById;
  return had;
}
function sr31ConsumeHelpAdvantage(actor,target){
  const b=state?.combat;
  if(!b?.helpedTarget||String(b.helpedTarget)!==String(target?.name||''))return false;
  const helperId=String(b.helpedById||''),helperName=String(b.helpedBy||'');
  const helper=(state?.campaign?.multiplayer?.players||[]).find(p=>
    (helperId&&String(p?.id)===helperId)||(helperName&&String(p?.name||'')===helperName));
  if(helper?.character===actor||(helperId&&String(actor?.id||'')===helperId)||
     (helperName&&String(actor?.name||'')===helperName))return false;
  sr31ClearHelp(b);
  return true;
}
const SR31_RANGED_WEAPONS=Object.freeze({
  Longbow:[150,600],Stormbow:[150,600],Shortbow:[80,320],
  LightCrossbow:[80,320],CrossbowLight:[80,320],
  HeavyCrossbow:[100,400],CrossbowHeavy:[100,400],
  HandCrossbow:[30,120],CrossbowHand:[30,120],
  Sling:[30,120],Dart:[20,60],Blowgun:[25,100],Net:[5,15],
  Musket:[40,120],Pistol:[30,90]
});
const SR31_THROWN_WEAPONS=Object.freeze({
  Dagger:[20,60],Handaxe:[20,60],Javelin:[30,120],
  Spear:[20,60],Trident:[20,60],LightHammer:[20,60]
});
const SR31_REACH_WEAPONS=new Set(['Glaive','Halberd','Pike','Whip','Lance']);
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
  const staticRanged=SR31_RANGED_WEAPONS[name];
  const thrown=!!SR31_THROWN_WEAPONS[name]||/\bthrown\b/.test(props);
  const thrownRange=SR31_THROWN_WEAPONS[name];
  const isAlwaysRanged=!!staticRanged||/^(ranged|ammunition)$/.test(String(weapon.category||weapon.type||item.category||'').toLowerCase())&&!thrown;
  if(staticRanged){normal=staticRanged[0];long=staticRanged[1];}
  if(thrown&&distance>5&&!isAlwaysRanged){
    const r=thrownRange||[normal||20,long||60];normal=r[0];long=r[1];
  }
  const reach=Number(weapon.reach??item.reach)||((SR31_REACH_WEAPONS.has(name)||/\breach\b/.test(props))?10:5);
  const ranged=isAlwaysRanged||(thrown&&distance>5);
  if(ranged){
    normal=Math.max(1,normal||60);
    long=Math.max(normal,long||normal);
  }
  const maximum=ranged?long:reach;
  return {name,ranged,thrown,normalRange:ranged?normal:0,longRange:ranged?long:0,reach,maximum,inRange:Number(distance)<=maximum};
}
function sr31IsLongRangeAttack(actor){
  return actor?._sr31LongRangeAttack===true||
    (actor?._sr31RangedWeaponAttack===true&&Number(actor._sr31AttackDistance)>0&&
     Number(actor._sr31AttackDistance)>Number(actor._sr31NormalRange||Infinity));
}
function sr31ApplyWeaponMastery(target,actor,weapon,roll,hit,damage){
  if(!target||!actor)return false;
  const mastery=typeof sr29WeaponMasteryFor==='function'?sr29WeaponMasteryFor(actor,weapon):null;
  if(!mastery||!hit)return mastery||false;
  const priorCharacter=state.character;
  try{
    state.character=actor;
    if(typeof sr7ApplyMastery==='function')sr7ApplyMastery(target,actor,weapon,true,roll,damage);
    else if(mastery==='Vex'){
      actor.vexTarget=target.name;actor.vexAdvantage=true;
      log('Vex: your next attack against '+target.name+' has Advantage.','goodlog');
    }
    if(mastery==='Vex')actor.vexExpiresAtTurnCount=Math.max(0,Number(actor.sr31TurnCount)||0)+1;
  }finally{state.character=priorCharacter;}
  return mastery;
}
function sr31ClearExpiredVex(actor){
  if(!actor||!actor.vexAdvantage)return false;
  const expiry=Number(actor.vexExpiresAtTurnCount);
  if(!Number.isFinite(expiry)||Number(actor.sr31TurnCount||0)<expiry)return false;
  actor.vexAdvantage=false;delete actor.vexTarget;delete actor.vexExpiresRound;delete actor.vexExpiresAtTurnCount;
  return true;
}
function sr31RollHit(actor,target,origin){
  const roll=actor?.lastAttackRoll;
  if(!roll||!Number.isFinite(Number(roll.total))||!Number.isFinite(Number(roll.r)))return null;
  const cover=origin&&target?.pos&&typeof sr11Cover==='function'?sr11Cover(target.pos,origin):0;
  return typeof sr25AttackSuccess==='function'?sr25AttackSuccess(roll,(Number(target?.ac)||10)+cover):(roll.r===20||(roll.r!==1&&roll.total>=(Number(target?.ac)||10)+cover));
}
function sr31WeaponAttackMastery(target,actor,weapon,roll,hit,damage){
  const mastery=typeof sr29WeaponMasteryFor==='function'?sr29WeaponMasteryFor(actor,weapon):null;
  if(!mastery||!target||!actor)return false;
  if(hit)sr31ApplyWeaponMastery(target,actor,weapon,roll,true,damage);
  else if(mastery==='Graze'){
    const item=WEAPONS?.[weapon]||{},ability=item.finesse&&Number(actor.stats?.DEX)>Number(actor.stats?.STR)?'DEX':'STR';
    const graze=Math.max(0,mod(actor.stats?.[ability]||10));
    if(graze>0){sr12ApplyDamage(target,graze,'physical');log('Graze deals '+graze+' damage despite the miss.','goodlog');}
  }
  return mastery;
}

if(typeof sr11HeroAttack==='function'){
  const sr31PriorSoloAttack=sr11HeroAttack;
  sr11HeroAttack=function(...args){
    const b=state?.combat,c=state?.character,e=typeof targetEnemy==='function'?targetEnemy():null,before=Number(e?.hp)||0,priorRoll=c?.lastAttackRoll;
    const advance=sr10Advance;let advancePending=false;
    // The legacy solo handler advances initiative before returning; defer that
    // transition so a hit's weapon mastery is applied during the attacking turn.
    if(typeof advance==='function')sr10Advance=function(...values){advancePending=true;return undefined;};
    let result;
    try{result=sr31PriorSoloAttack.apply(this,args);}
    finally{if(typeof advance==='function')sr10Advance=advance;}
    const madeRoll=!!c?.lastAttackRoll&&c.lastAttackRoll!==priorRoll;
    const hit=madeRoll?sr31RollHit(c,e,b?.heroPos):false;
    if(e&&advancePending&&madeRoll)sr31WeaponAttackMastery(e,c,c?.weapon,c.lastAttackRoll,hit,before-Number(e.hp));
    if(advancePending&&typeof advance==='function'&&state?.combat===b)advance();
    return result;
  };
}
if(typeof sr12HeroAttack==='function'){
  const sr31PriorMpAttack=sr12HeroAttack;
  sr12HeroAttack=function(player,targetOverride=null,reaction=false){
    const c=player?.character,e=targetOverride||(typeof sr4Target==='function'?sr4Target():null),before=Number(e?.hp)||0,priorRoll=c?.lastAttackRoll,origin=player?sr12PlayerPos(player.id):null;
    const result=sr31PriorMpAttack.call(this,player,targetOverride,reaction);
    if(result&&e&&c?.lastAttackRoll&&c.lastAttackRoll!==priorRoll){
      const hit=sr31RollHit(c,e,origin);
      sr31WeaponAttackMastery(e,c,c?.weapon,c.lastAttackRoll,hit,before-Number(e.hp));
    }
    return result;
  };
}
if(typeof sr12HeroAction==='function'){
  const sr31PriorHeroAction=sr12HeroAction;
  sr12HeroAction=function(player,action,spellName,targetId,data={}){
    const result=sr31PriorHeroAction.call(this,player,action,spellName,targetId,data);
    if(action==='help'&&result&&state?.combat?.helpedTarget){
      state.combat.helpedById=String(player?.id||'');
      state.combat.helpedBy=String(player?.name||'');
    }
    return result;
  };
}
if(typeof sr12BeginHeroTurn==='function'){
  const sr31PriorBeginHeroTurn=sr12BeginHeroTurn;
  sr12BeginHeroTurn=function(player,...args){
    if(player?.character)player.character.sr31TurnCount=(Number(player.character.sr31TurnCount)||0)+1;
    if(player&&state?.combat?.helpedById&&String(state.combat.helpedById)===String(player.id))sr31ClearHelp(state.combat);
    else if(player&&state?.combat?.helpedBy&&!state.combat.helpedById&&String(state.combat.helpedBy)===String(player.name))sr31ClearHelp(state.combat);
    return sr31PriorBeginHeroTurn.call(this,player,...args);
  };
}
if(typeof sr12AdvanceIndex==='function'){
  const sr31PriorAdvanceIndex=sr12AdvanceIndex;
  sr12AdvanceIndex=function(...args){
    const actor=typeof sr12TurnActor==='function'?sr12TurnActor():null;
    if(actor?.kind==='hero'){
      const player=typeof sr12PlayerById==='function'?sr12PlayerById(actor.id):null;
      if(player?.character)sr31ClearExpiredVex(player.character);
    }
    return sr31PriorAdvanceIndex.apply(this,args);
  };
}
if(typeof sr10ResetHeroTurn==='function'){
  const sr31PriorSoloBeginTurn=sr10ResetHeroTurn;
  sr10ResetHeroTurn=function(...args){
    const result=sr31PriorSoloBeginTurn.apply(this,args);
    state.character.sr31TurnCount=(Number(state.character.sr31TurnCount)||0)+1;
    return result;
  };
}
if(typeof sr10Advance==='function'){
  const sr31PriorSoloAdvance=sr10Advance;
  sr10Advance=function(...args){
    if(typeof sr10IsHeroTurn==='function'&&sr10IsHeroTurn())sr31ClearExpiredVex(state?.character);
    return sr31PriorSoloAdvance.apply(this,args);
  };
}
if(typeof sr10EnemyAttack==='function'){
  const sr31PriorSoloEnemyAttack=sr10EnemyAttack;
  sr10EnemyAttack=function(enemy,...args){
    if(!enemy||!state?.combat?.heroPos)return sr31PriorSoloEnemyAttack.call(this,enemy,...args);
    const cover=typeof sr11Cover==='function'?sr11Cover(state.combat.heroPos,enemy.pos||enemy.position):0;
    if(cover<=0)return sr31PriorSoloEnemyAttack.call(this,enemy,...args);
    const priorAC=computeAC;
    computeAC=function(...values){return priorAC.apply(this,values)+cover;};
    try{return sr31PriorSoloEnemyAttack.call(this,enemy,...args);}
    finally{computeAC=priorAC;}
  };
}
if(typeof sr18ResolveMonsterAction==='function'){
  const sr31PriorMonsterAction=sr18ResolveMonsterAction;
  sr18ResolveMonsterAction=function(enemy,action,target){
    const range=typeof sr18ParseActionRange==='function'?sr18ParseActionRange(action):null;
    const from=enemy?.pos||enemy?.position,to=target?.pos||target?.player&&state?.combat?.mp?.heroPositions?.[target.player.id];
    const distance=from&&to?sr31CombatDistance(from,to):null;
    if(range?.ranged&&distance!==null){
      const normal=Math.max(1,Number(range.normalRange)||Number(range.reach)||60);
      const maximum=Math.max(normal,Number(range.longRange)||normal);
      if(distance>maximum){
        log((enemy?.name||'The creature')+' cannot use '+(action?.name||'that attack')+' beyond '+maximum+' feet.','muted');
        return false;
      }
      const original=enemy._sr31LongRangeAttack,priorAC=computeAC;
      enemy._sr31LongRangeAttack=distance>normal;
      const cover=!state?.combat?.mp&&typeof sr11Cover==='function'&&to?sr11Cover(to,from):0;
      if(cover>0)computeAC=function(...values){return priorAC.apply(this,values)+cover;};
      try{return sr31PriorMonsterAction.call(this,enemy,action,target);}
      finally{
        if(original===undefined)delete enemy._sr31LongRangeAttack;else enemy._sr31LongRangeAttack=original;
        if(cover>0)computeAC=priorAC;
      }
    }
    const priorAC=computeAC,cover=!state?.combat?.mp&&typeof sr11Cover==='function'&&to?sr11Cover(to,from):0;
    if(cover>0)computeAC=function(...values){return priorAC.apply(this,values)+cover;};
    try{return sr31PriorMonsterAction.call(this,enemy,action,target);}
    finally{if(cover>0)computeAC=priorAC;}
  };
}

globalThis.__SR31_TEST={
  version:SR31_VERSION,distance:sr31CombatDistance,weaponProfile:sr31WeaponProfile,hasRangedThreat:sr31HasRangedThreatenedActor,
  consumeHelp:sr31ConsumeHelpAdvantage,clearHelp:sr31ClearHelp,applyMastery:sr31WeaponAttackMastery,
  clearExpiredVex:sr31ClearExpiredVex,rollHit:sr31RollHit,rollAttack:(...args)=>sr11RollAttack(...args),
  heroAttack:(...args)=>sr11HeroAttack(...args),mpHeroAttack:(...args)=>sr12HeroAttack(...args),
  enemyAttack:(...args)=>sr10EnemyAttack(...args),monsterAction:(...args)=>sr18ResolveMonsterAction(...args),
  beginHeroTurn:(...args)=>sr12BeginHeroTurn(...args),advanceIndex:(...args)=>sr12AdvanceIndex(...args),
  get state(){return state;},set state(value){state=value;}
};
