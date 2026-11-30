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
  if(helper?.character===actor||(helperName&&String(actor?.name||'')===helperName))return false;
  sr31ClearHelp(b);
  return true;
}
function sr31IsLongRangeAttack(actor){
  return actor?._sr31LongRangeAttack===true||
    (actor?._sr31RangedWeaponAttack===true&&Number(actor._sr31AttackDistance)>0&&
     Number(actor._sr31AttackDistance)>Number(actor._sr31NormalRange||Infinity));
}
const SR31_CLEAVE_WEAPON_DAMAGE=Object.freeze({Greataxe:{dice:'1d12',type:'slashing'},Halberd:{dice:'1d10',type:'slashing'}});
function sr31WeaponAttackAbility(actor,weapon){
  const item=WEAPONS?.[weapon]||{},equipment=actor?.equipment?.mainHand||{};
  const properties=[item.properties,equipment.properties].flatMap(value=>Array.isArray(value)?value:(value?[value]:[])).map(value=>String(value).toLowerCase()).join(' ');
  const finesse=item.finesse===true||/\bfinesse\b/.test(properties);
  return finesse&&mod(actor?.stats?.DEX??10)>mod(actor?.stats?.STR??10)?'DEX':'STR';
}
function sr31ApplyTopple(target,actor,weapon){
  if(!target||!actor||typeof sr29SoloTargetSave!=='function'||typeof sr29Apply!=='function')return false;
  const ability=sr31WeaponAttackAbility(actor,weapon),dc=8+mod(actor.stats?.[ability]??10)+profBonus();
  const save=sr29SoloTargetSave(target,'CON',dc);
  if(save.success){
    log('Topple: '+target.name+' resists the effect (CON save '+save.total+' vs DC '+dc+').','muted');
    return {success:true,save,dc};
  }
  const applied=sr29Apply(target,'prone',1,'Topple mastery',{sourceId:String(actor.id||actor.name||'weapon-mastery')});
  if(applied?.applied)log('Topple: '+target.name+' fails its CON save ('+save.total+' vs DC '+dc+') and falls Prone.','goodlog');
  else if(applied?.immune)log('Topple: '+target.name+' fails its CON save but is immune to Prone.','muted');
  else log('Topple: '+target.name+' fails its CON save ('+save.total+' vs DC '+dc+'), but Prone was not applied.','muted');
  return {success:false,save,dc,condition:applied};
}
function sr31ApplyCleave(firstTarget,actor,weapon){
  if(!firstTarget||!actor||actor.cleaveUsed)return false;
  const origin=sr31ActorPosition(actor),firstPos=firstTarget.pos||firstTarget.position;
  if(!origin||!firstPos||typeof sr11RollAttack!=='function'||typeof sr25ResolveAttackRecord!=='function')return false;
  const candidates=Array.isArray(state?.combat?.enemies)?state.combat.enemies:[];
  for(const other of candidates){
    if(!other||other===firstTarget||Number(other.hp)<=0||other.mpDead)continue;
    const secondPos=other.pos||other.position;
    if(!secondPos||sr31CombatDistance(secondPos,firstPos)>5)continue;
    const distance=sr31CombatDistance(origin,secondPos),profile=sr31WeaponProfile(actor,distance);
    if(profile.ranged||!profile.inRange||distance>profile.reach)continue;
    if(typeof sr11HasLOS==='function'&&!sr11HasLOS(origin,secondPos))continue;
    actor.cleaveUsed=true;
    const item=WEAPONS?.[weapon]||{},ability=sr31WeaponAttackAbility(actor,weapon);
    const abilityModifier=mod(actor.stats?.[ability]??10);
    const bonus=abilityModifier+profBonus()+(Number(item.bonus)||0)+(Number(actor.attackBuff)||0);
    const attack=sr11RollAttack(bonus,actor,other,true);
    const cover=typeof sr11Cover==='function'?sr11Cover(secondPos,origin):0;
    const targetAC=(Number(other.ac)||10)+cover;
    const resolution=sr25ResolveAttackRecord(attack,targetAC);
    log('Cleave follow-up against '+other.name+': d20 '+attack.r+' + '+bonus+' = '+attack.total+' vs AC '+targetAC+'. '+(resolution.critical?'Critical hit.':resolution.success?'Hit.':'Miss.'),resolution.success?'goodlog':'rolllog');
    if(!resolution.success)return {target:other,attack,resolution,damage:0};
    const weaponDamage=SR31_CLEAVE_WEAPON_DAMAGE[weapon]||{},damageDice=item.damage||weaponDamage.dice||'1d6';
    let damage=rollDice(damageDice)+Math.min(0,abilityModifier);
    if(resolution.critical)damage+=rollDice(damageDice);
    if(typeof sr7HasCondition==='function'&&sr7HasCondition(other,'petrified'))damage=Math.floor(damage/2);
    const damageType=weaponDamage.type||item.damageType||'physical';
    const actual=typeof sr12ApplyDamage==='function'?sr12ApplyDamage(other,Math.max(0,damage),damageType):(other.hp=Math.max(0,(Number(other.hp)||0)-Math.max(0,damage)),Math.max(0,damage));
    log('Cleave deals '+actual+' '+damageType+' damage to '+other.name+(resolution.critical?' (critical hit)':'')+'.','goodlog');
    if(other.hp<=0)log(other.name+' falls.','goodlog');
    return {target:other,attack,resolution,damage:actual};
  }
  return false;
}
function sr31ApplyWeaponMastery(target,actor,weapon,roll,hit,damage){
  if(!target||!actor)return false;
  const mastery=typeof sr29WeaponMasteryFor==='function'?sr29WeaponMasteryFor(actor,weapon):null;
  if(!mastery||!hit)return mastery||false;
  const priorCharacter=state.character;
  try{
    state.character=actor;
    const masteryResult=mastery==='Topple'?sr31ApplyTopple(target,actor,weapon):mastery==='Cleave'?sr31ApplyCleave(target,actor,weapon):(typeof sr7ApplyMastery==='function'?sr7ApplyMastery(target,actor,weapon,true,roll,damage):null);
    if(mastery==='Topple'||mastery==='Cleave')actor.lastWeaponMasteryResult=masteryResult;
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
    if(e&&madeRoll)sr31WeaponAttackMastery(e,c,c?.weapon,c.lastAttackRoll,hit,before-Number(e.hp));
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
    if(player?.character){player.character.sr31TurnCount=(Number(player.character.sr31TurnCount)||0)+1;player.character.cleaveUsed=false;}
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
    state.character.cleaveUsed=false;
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

// Final roll boundary: attach table-only modifiers before legacy d20 selection.
const sr31PriorFinalAttackRoll=sr11RollAttack;
sr11RollAttack=function(base,actor,target,melee=false){
  const helpAdvantage=sr31ConsumeHelpAdvantage(actor,target);
  const threatened=!melee&&actor?._sr31RangedWeaponAttack===true&&sr31HasRangedThreatenedActor(actor);
  const priorHelpFlag=globalThis.__SR31_FORCE_HELP_ADVANTAGE;
  if(helpAdvantage)globalThis.__SR31_FORCE_HELP_ADVANTAGE=true;
  if(threatened)actor._sr31ThreatenedRanged=true;
  try{return sr31PriorFinalAttackRoll.call(this,base,actor,target,melee);}
  finally{
    if(priorHelpFlag===undefined)delete globalThis.__SR31_FORCE_HELP_ADVANTAGE;else globalThis.__SR31_FORCE_HELP_ADVANTAGE=priorHelpFlag;
    if(actor)delete actor._sr31ThreatenedRanged;
  }
};
globalThis.__SR31_TEST={
  version:SR31_VERSION,distance:sr31CombatDistance,weaponProfile:sr31WeaponProfile,hasRangedThreat:sr31HasRangedThreatenedActor,
  consumeHelp:sr31ConsumeHelpAdvantage,clearHelp:sr31ClearHelp,applyMastery:sr31WeaponAttackMastery,
  clearExpiredVex:sr31ClearExpiredVex,rollHit:sr31RollHit,rollAttack:sr11RollAttack,
  heroAttack:(...args)=>sr11HeroAttack(...args),mpHeroAttack:(...args)=>sr12HeroAttack(...args),
  mpHeroAction:(...args)=>sr12HeroAction(...args),cunningAction:(...args)=>sr137CunningAction(...args),
  enemyAttack:(...args)=>sr10EnemyAttack(...args),monsterAction:(...args)=>sr18ResolveMonsterAction(...args),
  beginHeroTurn:(...args)=>sr12BeginHeroTurn(...args),advanceIndex:(...args)=>sr12AdvanceIndex(...args),
  spellDamage:(...args)=>sr12SpellDamage(...args),
  get state(){return state;},set state(value){state=value;}
};
