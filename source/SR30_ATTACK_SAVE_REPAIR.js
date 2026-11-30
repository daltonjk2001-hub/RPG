/* SOLO REALMS V30 — active attack/save repair layer. */
const SR30_VERSION='30.0.0';
function sr30Text(value){return String(value??'');}
function sr30ProfileId(){return String(state?.campaign?.ruleset?.id||'dnd-2024-srd-5.2.1');}
function sr30Strict2024(){return sr30ProfileId()==='dnd-2024-srd-5.2.1';}
function sr30ClassLevel(character,klass){
 return Math.max(0,Math.floor(Number(character?.classLevels?.[klass])||((character?.classId===klass)?Number(character?.level)||1:0)));
}
function sr30ProficiencyBonus(character){
 return typeof sr25ProficiencyBonus==='function'?sr25ProficiencyBonus(character?.level||1):Math.max(2,2+Math.floor((Math.max(1,Number(character?.level)||1)-1)/4));
}
function sr30HasFeat(character,name){
 const wanted=String(name||'').toLowerCase().replace(/[^a-z]/g,'');
 return (character?.feats||[]).some(value=>String(value||'').toLowerCase().replace(/[^a-z]/g,'')===wanted);
}
function sr30HasClassSaveProficiency(character,ability){
 const key=String(ability||'').toUpperCase();
 const explicit=Array.isArray(character?.savingThrows)?character.savingThrows:Array.isArray(character?.savingThrowProficiencies)?character.savingThrowProficiencies:[];
 if(explicit.includes(key))return true;
 const levels=character?.classLevels&&typeof character.classLevels==='object'?character.classLevels:{[character?.classId||'']:character?.level||1};
 return Object.entries(levels).some(([klass,level])=>Number(level)>0&&
  ((CLASS_SAVES?.[klass]||SR14_CLASSES?.[klass]?.save||[]).includes(key)));
}
function sr30NeedsResilientBonus(character,ability){
 return String(character?.resilientSave||'').toUpperCase()===String(ability||'').toUpperCase()&&
  !sr30HasClassSaveProficiency(character,ability);
}
function sr30NeedsHeroSaveProficiency(character,ability){
 const key=String(ability||'').toUpperCase();
 const explicit=Array.isArray(character?.savingThrows)?character.savingThrows:Array.isArray(character?.savingThrowProficiencies)?character.savingThrowProficiencies:null;
 const legacyBaseProficient=explicit?explicit.includes(key):(CLASS_SAVES?.[character?.classId]||SR14_CLASSES?.[character?.classId]?.save||[]).includes(key);
 return sr30HasClassSaveProficiency(character,key)&&!legacyBaseProficient;
}
function sr30EffectSaveOptions(character,options={}){
 const effects=typeof sr18ActiveEffect==='function'?sr18ActiveEffect(character):(Array.isArray(character?.activeEffects)?character.activeEffects:[]);
 const advantage=effects.some(effect=>effect?.saveAdvantage===true);
 const disadvantage=effects.some(effect=>effect?.saveDisadvantage===true);
 const next={...(options||{})};
 if(advantage&&!disadvantage)next.mode='advantage';
 if(disadvantage&&!advantage)next.mode='disadvantage';
 if(next.concentration===true&&String(next.ability||'CON').toUpperCase()==='CON'&&
    sr30Strict2024()&&sr30HasFeat(character,'WarCaster'))next.mode='advantage';
 return next;
}
function sr30EnhanceSaveResult(result,character,ability,options={}){
 if(!result||typeof result!=='object')return result;
 let bonus=Number(result.bonus)||0,total=Number(result.total);
 const resilient=sr30NeedsResilientBonus(character,ability);
 const resilientBonus=resilient?sr30ProficiencyBonus(character):0;
 let effectBonus=0;
 if(options.applyEffects!==false){
  const effects=typeof sr18ActiveEffect==='function'?sr18ActiveEffect(character):(Array.isArray(character?.activeEffects)?character.activeEffects:[]);
  for(const effect of effects){
   if(['save','attackSave'].includes(String(effect?.bonusType||''))){
    effectBonus+=Number(effect.bonus)||0;
    if(effect.bonusDice&&typeof rollDice==='function')effectBonus+=Number(rollDice(effect.bonusDice))||0;
   }
  }
 }
 bonus+=resilientBonus+effectBonus;
 if(Number.isFinite(total))total+=resilientBonus+effectBonus;
 const dc=Number(result.dc??result.targetNumber);
 const success=result.legendaryResistanceUsed===true?true:
  result.chosenToFail===true?false:
  result.autoFail===true?false:
  Number.isFinite(total)&&Number.isFinite(dc)?total>=dc:result.success===true;
 return {...result,bonus,total:Number.isFinite(total)?total:result.total,success,
  resilientBonus:resilientBonus||0,effectBonus:effectBonus||0};
}
function sr30LogIndomitable(character,ability,original,reroll,level,total,dc,success){
 const first=original?.total??original?.selected??original?.roll??'—';
 const second=reroll?.total??reroll?.selected??reroll?.roll??'—';
 log((character?.name||'The hero')+' uses Indomitable: '+String(ability||'').toUpperCase()+
  ' save reroll '+second+' + '+level+' Fighter levels = '+total+' vs DC '+dc+
  ' (original '+first+'); '+(success?'SUCCESS.':'FAILURE.'),success?'goodlog':'badlog');
}
function sr30ApplyIndomitable(result,character,ability,rerollFactory,options={}){
 const uses=Math.max(0,Math.floor(Number(character?.indomitableUses)||0));
 if(options?.allowIndomitableReroll===false||!character?.indomitableReady||uses<=0||result?.success===true||result?.chosenToFail===true||
    result?.autoFail===true||typeof rerollFactory!=='function')return result;
 const level=sr30Strict2024()?sr30ClassLevel(character,'Fighter'):0;
 if(level<9)return result;
 const reroll=rerollFactory();
 if(!reroll||reroll.chosenToFail===true)return result;
 const dc=Number(reroll.dc??result.dc??result.targetNumber??0);
 const baseTotal=Number(reroll.total);
 const total=Number.isFinite(baseTotal)?baseTotal+level:-Infinity;
 const success=reroll.legendaryResistanceUsed===true||(reroll.autoFail!==true&&Number.isFinite(dc)&&total>=dc);
 character.indomitableUses=Math.max(0,uses-1);
 character.indomitableReady=false;
 const baseBonus=Number(reroll.bonus)||0;
 const final={...reroll,total,bonus:baseBonus+level,success,indomitableUsed:true,
  indomitableBonus:level,indomitableOriginal:{...result},indomitableReroll:{...reroll},
  originalRoll:result?.selected??result?.d1??result?.roll??null,
  rerollRoll:reroll?.selected??reroll?.d1??reroll?.roll??null};
 sr30LogIndomitable(character,ability,result,reroll,level,total,dc,success);
 return final;
}
function sr30DamageAfterReduction(character,amount,damageType='physical'){
 let n=Math.max(0,Number(amount)||0);
 const multiplier=typeof sr29DamageMultiplier==='function'?sr29DamageMultiplier(character,damageType):
  typeof sr14DamageMultiplier==='function'?sr14DamageMultiplier(character,damageType):1;
 n=Math.floor(n*Math.max(0,Number(multiplier)||0));
 const physical=['physical','bludgeoning','piercing','slashing'].includes(String(damageType||'physical').toLowerCase());
 if(Number(character?.rageRounds)>0&&character?.rageResist&&physical)n=Math.floor(n/2);
 if(character?.subclassFeature==='draconic'&&String(damageType||'').toLowerCase()==='elemental')n=Math.floor(n/2);
 return Math.max(0,n);
}
function sr30ConcentrationDamageAfterMitigation(character,amount,damageType='physical'){
 const afterReduction=sr30DamageAfterReduction(character,amount,damageType);
 const guard=Math.max(0,Number(character?.guard)||0);
 return Math.max(0,afterReduction-Math.min(afterReduction,guard));
}
function sr30ResolveConcentrationCheck(character,damage,source='damage'){
 const amount=Math.max(0,Number(damage)||0);
 if(!character?.concentration||amount<=0)return {active:!!character?.concentration,attempted:false,maintained:!!character?.concentration,damage:amount};
 const dc=Math.min(30,Math.max(10,Math.floor(amount/2)));
 const save=typeof sr14SavingThrow==='function'?
  sr14SavingThrow(character,'CON',dc,{concentration:true,ability:'CON'}):
  {success:false,total:-Infinity,dc};
 if(!save?.success){
  const spell=character.concentration?.spell||'the spell';
  character.concentration=null;
  log((character.name||'The hero')+' loses concentration on '+spell+
   ' ('+(save?.total??'—')+' vs DC '+dc+' after '+source+').','badlog');
  return {active:false,attempted:true,maintained:false,dc,damage:amount,save};
 }
 log((character.name||'The hero')+' maintains concentration ('+save.total+
  ' vs DC '+dc+' after '+source+').','rolllog');
 return {active:true,attempted:true,maintained:true,dc,damage:amount,save};
}
function sr30LongCastConcentrationCheck(character,damage){
 const pending=typeof sr29LongCastPending==='function'?sr29LongCastPending():null;
 if(!pending)return {active:false};
 const caster=typeof sr29LongCastCaster==='function'?sr29LongCastCaster(pending):null;
 if(!caster||caster!==character)return {active:false};
 const amount=Math.max(0,Number(damage)||0);
 if(amount<=0)return {active:true,maintained:true,damage:0,attempted:false};
 const result=sr30ResolveConcentrationCheck(caster,amount,'damage during long casting');
 if(!result.maintained){
  sr29InterruptPendingLongCast('Damage breaks concentration (Constitution save '+
   (result.save?.total??'—')+' vs DC '+result.dc+').');
  return {active:true,maintained:false,dc:result.dc,save:result.save,attempted:true};
 }
 return {active:true,maintained:true,dc:result.dc,save:result.save,attempted:true};
}
function sr30HasAbjureFear(actor){
 return (Array.isArray(actor?.conditions)?actor.conditions:[]).some(item=>
  (typeof item==='string'?item:item?.name)==='frightened'&&typeof item==='object'&&item.abjureFoes===true);
}
function sr30AbjureTurnKey(){
 const combat=state?.combat||{},mp=combat.mp;
 return String(combat.round||0)+':'+String(mp?.index??combat.turnIndex??combat.index??0);
}
function sr30AbjureCanUse(actor,choice='action'){
 if(!sr30HasAbjureFear(actor))return true;
 const kind=String(choice||'action').toLowerCase();
 const key=sr30AbjureTurnKey();
 if(actor._sr30AbjureTurnKey!==key){
  actor._sr30AbjureTurnKey=key;
  actor._sr30AbjureChoice=null;
 }
 return !actor._sr30AbjureChoice||actor._sr30AbjureChoice===kind;
}
function sr30AbjureClaimChoice(actor,choice='action'){
 if(!sr30AbjureCanUse(actor,choice))return false;
 if(sr30HasAbjureFear(actor)){
  actor._sr30AbjureTurnKey=sr30AbjureTurnKey();
  actor._sr30AbjureChoice=String(choice||'action').toLowerCase();
 }
 return true;
}
function sr30AbjureBeginEnemyTurn(actor){
 if(!actor||!sr30HasAbjureFear(actor))return false;
 actor._sr30AbjureTurnKey=sr30AbjureTurnKey();
 actor._sr30AbjureChoice=null;
 return true;
}
function sr30EndAbjureFrightenedOnDamage(target,amount){
 if(!target||!(Number(amount)>0)||!sr30HasAbjureFear(target))return 0;
 let removed=0;
 for(const item of (Array.isArray(target.conditions)?target.conditions:[]).slice()){
  if((typeof item==='string'?item:item?.name)!=='frightened'||typeof item!=='object'||item.abjureFoes!==true)continue;
  if(typeof sr29Remove==='function')removed+=sr29Remove(target,'frightened',{instanceId:item.id}).removed||0;
  else{target.conditions=target.conditions.filter(x=>x!==item);removed++;}
 }
 if(removed)log((target.name||'The creature')+' is no longer Frightened by Abjure Foes after taking damage.','rolllog');
 return removed;
}
function sr30AbjureEligibleTargets(player){
 const combat=state?.combat;if(!combat)return [];
 const origin=combat.mp?(typeof sr12PlayerPos==='function'?sr12PlayerPos(player?.id):null):
  (combat.heroPos||combat.mp?.heroPos||{x:1,y:1});
 return (combat.enemies||[]).filter(enemy=>{
  if(!enemy||Number(enemy.hp)<=0||enemy.visible===false||enemy.hidden===true||enemy.invisible===true)return false;
  if(enemy.pos&&origin&&typeof sr12Distance==='function'){
   if(sr12Distance(origin,enemy.pos)>60)return false;
   if(typeof sr11HasLOS==='function'&&!sr11HasLOS(origin,enemy.pos))return false;
   return true;
  }
  const distance=Number(enemy.distance);
  return !Number.isFinite(distance)||distance<=60;
 });
}
function sr30ResolveAbjureFoes(player,selection){
 const character=player?.character||state?.character,combat=state?.combat;
 if(!character||!combat||!(combat.enemies||[]).length)return false;
 const klass='Paladin',level=sr30ClassLevel(character,'Paladin');
 if(level<9){toast('Abjure Foes requires Paladin level 9.');return false;}
 if(character.actionSpent||typeof sr29CanAct==='function'&&!sr29CanAct(character,'action')){
  toast('Your Action is already spent or unavailable.');return false;
 }
 const targets=sr30AbjureEligibleTargets(player);
 if(!targets.length){toast('No visible enemies are within 60 feet.');return false;}
 const limit=Math.max(1,sr14AbilityMod(character.stats?.CHA));
 let requested=[];
 if(Array.isArray(selection))requested=selection.map(String);
 else if(String(selection||'').trim())requested=String(selection).split(/[,;]+/).map(x=>x.trim()).filter(Boolean);
 else{
  const promptText='Choose up to '+limit+' visible creature(s) within 60 feet by number or name:\n'+
   targets.map((enemy,index)=>(index+1)+'. '+enemy.name).join('\n');
  const answer=typeof prompt==='function'?prompt(promptText,targets.slice(0,limit).map(x=>x.id||x.name).join(',')):
   targets.slice(0,limit).map(x=>String(x.id||x.name));
  requested=Array.isArray(answer)?answer.map(String):String(answer||'').split(/[,;]+/).map(x=>x.trim()).filter(Boolean);
 }
 const selected=[];
 for(const id of requested){
  const target=targets.find((enemy,index)=>String(enemy.id||'')===id||String(enemy.name||'')===id||
   String(index+1)===id);
  if(target&&!selected.includes(target))selected.push(target);
 }
 if(!selected.length){toast('Choose at least one visible creature within 60 feet.');return false;}
 if(selected.length>limit){toast('Abjure Foes can target no more than '+limit+' creature(s).');return false;}
 let spent=false;
 if(typeof sr15EnsureCharacter==='function')sr15EnsureCharacter(character);
 const paladinResources=character.resourcesByClass?.Paladin;
 if(paladinResources&&Number(paladinResources.channel)>0){
  const remaining=Number(paladinResources.channel)-1;
  paladinResources.channel=remaining;
  if(character.classId==='Paladin'){
   character.channelDivinityUses=remaining;
   if(character.sr15ResourceMeta?.aliasSnapshot)character.sr15ResourceMeta.aliasSnapshot.channelDivinityUses=remaining;
  }
  spent=true;
 }else if(typeof sr14Spend==='function'){
  spent=sr14Spend(character,'Paladin','channel',1)===true;
 }
 if(!spent){toast('No Channel Divinity use remains.');return false;}
 const dc=8+sr30ProficiencyBonus(character)+sr14AbilityMod(character.stats?.CHA);
 let frightened=0;
 for(const enemy of selected){
  const rolls=[die(20)],bonus=typeof sr12SaveBonus==='function'?sr12SaveBonus(enemy,'WIS'):sr14AbilityMod(enemy.stats?.WIS);
  const save=sr25ResolveCreatureSavingThrow(enemy,'WIS',rolls,bonus,dc,{useLegendaryResistance:true});
  log((enemy.name||'Creature')+' makes a Wisdom save against Abjure Foes: '+
   (save.total??'—')+' vs DC '+dc+' — '+(save.success?'SUCCESS':'FAILURE')+'.',save.success?'rolllog':'badlog');
  if(save.legendaryResistanceUsed)log((enemy.name||'Creature')+' uses Legendary Resistance to resist Abjure Foes.','rolllog');
  if(!save.success){
   const sourceId=String(player?.id||character.id||character.name||'paladin');
   const sourceName=String(player?.name||character.name||'Abjure Foes');
   let condition;
   if(typeof sr29Apply==='function')condition=sr29Apply(enemy,'frightened',10,sourceName,{sourceId,sourceVisible:true});
   else{sr11Add(enemy,'frightened',10,sourceName);condition={applied:true};}
   if(condition?.applied){
    const entries=typeof sr29Entries==='function'?sr29Entries(enemy):(Array.isArray(enemy.conditions)?enemy.conditions:[]);
    const instanceId=condition.instance?.id||condition.id;
    let instance=instanceId?entries.find(item=>item?.id===instanceId):null;
    if(!instance)instance=entries.slice().reverse().find(item=>
     (typeof item==='string'?item:item?.name)==='frightened'&&
     (typeof item!=='object'||(String(item.sourceId||'')===sourceId&&String(item.source||'')===sourceName)));
    if(instance&&typeof instance==='object'){
     instance.abjureFoes=true;
     instance.abjureSourceId=sourceId;
     enemy.conditions=entries;
     frightened++;
    }
   }
  }
 }
 character.actionSpent=true;
 log((player?.name||character.name||'The Paladin')+' uses Abjure Foes against '+selected.length+
  ' creature(s); '+frightened+' become Frightened (up to 1 minute or until damaged). Each affected creature can move, take an action, or take a Bonus Action—not combine them—on its turns.','goodlog');
 if(typeof save==='function')save();
 if(typeof render==='function')render();
 if(combat.mp&&typeof sr4Broadcast==='function')sr4Broadcast();
 return true;
}
function sr30WatchEnemyDamage(action){
 const before=new Map((state?.combat?.enemies||[]).map(enemy=>[enemy,Number(enemy.hp)||0]));
 const result=action();
 for(const [enemy,hp] of before){
  const lost=Math.max(0,hp-(Number(enemy.hp)||0));
  if(lost>0)sr30EndAbjureFrightenedOnDamage(enemy,lost);
 }
 return result;
}
function sr30InitIndomitable(character){
 const level=sr30ClassLevel(character,'Fighter');
 const max=level>=17?3:level>=13?2:level>=9?1:0;
 character.indomitableUsesMax=max;
 if(!Number.isFinite(Number(character.indomitableUses)))character.indomitableUses=max;
 else character.indomitableUses=Math.min(max,Math.max(0,Number(character.indomitableUses)));
 return {max,remaining:Number(character.indomitableUses)||0};
}
const sr30PriorSavingThrow=sr14SavingThrow;
if(typeof sr14SavingThrow==='function'){
 sr14SavingThrow=function(character,ability,dc,options={}){
  const opts=sr30EffectSaveOptions(character,{...(options||{}),ability});
  const run=()=>sr30EnhanceSaveResult(sr30PriorSavingThrow.call(this,character,ability,dc,opts),character,ability,{applyEffects:false});
  const initial=run();
  return sr30ApplyIndomitable(initial,character,ability,()=>run(),opts);
 };
}
const sr30PriorHeroSave=sr133HeroSave;
if(typeof sr133HeroSave==='function'){
 sr133HeroSave=function(character,ability,player,attacker,options={}){
  const saveOptions=sr30EffectSaveOptions(character,{...(options||{}),ability});
  const explicitDC=saveOptions?.dc??saveOptions?.saveDC;const dcOption=explicitDC===undefined?undefined:Number(explicitDC);
  const effectiveAttacker=dcOption===undefined?attacker:{...(attacker||{}),saveDC:dcOption};
  const run=()=>{
   const stateCharacterBeforeSave=state?.character;
   const result=sr30PriorHeroSave.call(this,character,ability,player,effectiveAttacker,saveOptions);
   if(globalThis.__SR30_TEST)globalThis.__SR30_TEST.lastHeroSaveIdentity={
    argumentId:String(character?.id||''),sameBefore:stateCharacterBeforeSave===character,
    sameAfterPrior:state?.character===character,stateRetained:state?.character===stateCharacterBeforeSave,
    stateBeforeId:String(stateCharacterBeforeSave?.id||''),stateAfterId:String(state?.character?.id||'')
   };
   // Bind the returned result to the caller's explicit DC. A wrapped legacy
   // resolver may otherwise retain attacker.saveDC even after receiving options.dc.
   const resultDC=Number.isFinite(dcOption)?dcOption:Number(result?.dc??effectiveAttacker?.saveDC);
   const dcBoundResult=Number.isFinite(resultDC)?{...result,dc:resultDC}:result;
   const enhanced=sr30EnhanceSaveResult(dcBoundResult,character,ability);
   if(sr30NeedsHeroSaveProficiency(character,ability)){
    const bonus=sr30ProficiencyBonus(character),total=Number(enhanced.total)+bonus,dc=Number(enhanced.dc);
    return {...enhanced,bonus:Number(enhanced.bonus||0)+bonus,total,success:enhanced.legendaryResistanceUsed===true||(enhanced.autoFail!==true&&Number.isFinite(total)&&Number.isFinite(dc)&&total>=dc),multiclassOrResilientBonus:bonus};
   }
   return enhanced;
  };
  const initial=run();
  return sr30ApplyIndomitable(initial,character,ability,()=>run(),saveOptions);
 };
}
const sr30PriorRunFeature=sr14RunFeature;
if(typeof sr14RunFeature==='function'){
 sr14RunFeature=function(player,key,option=''){
  const character=player?.character||state?.character;
  if(!character)return false;
  if(key==='indomitable'){
   const status=sr30InitIndomitable(character);
   if(character.indomitableReady){toast('Indomitable is already prepared for your next failed saving throw.');return false;}
   if(status.remaining<=0){toast('No Indomitable uses remain until your next Long Rest.');return false;}
   character.indomitableReady=true;
   log((player?.name||character.name||'The Fighter')+' prepares Indomitable. The next failed saving throw can be rerolled with a bonus equal to Fighter level.','goodlog');
   if(typeof save==='function')save();if(typeof render==='function')render();return true;
  }
  if(key==='abjureFoes')return sr30ResolveAbjureFoes(player||{character,name:character.name,id:character.id},option);
  return sr30PriorRunFeature.call(this,player,key,option);
 };
}
if(typeof damagePlayer==='function'){
 const sr30PriorDamagePlayer=damagePlayer;
 damagePlayer=function(amount,damageType='physical',...args){
  const character=state?.character,beforeHP=Number(character?.hp),beforeTempHP=Number(character?.tempHP),
   damage=sr30ConcentrationDamageAfterMitigation(character,amount,damageType);
  const pending=typeof sr29LongCastPending==='function'?sr29LongCastPending():null;
  const isLongCaster=pending&&typeof sr29LongCastCaster==='function'&&sr29LongCastCaster(pending)===character;
  const hadConcentration=!!character?.concentration;
  const result=sr30PriorDamagePlayer.call(this,amount,damageType,...args);
  if(globalThis.__SR30_TEST)globalThis.__SR30_TEST.lastSoloDamage={amount:Number(amount)||0,damageType,beforeHP,beforeTempHP,
   afterHP:Number(character?.hp),afterTempHP:Number(character?.tempHP),result,characterId:String(character?.id||'')};
  if(!isLongCaster&&hadConcentration&&damage>0&&character?.concentration)sr30ResolveConcentrationCheck(character,damage,'damage');
  return result;
 };
 if(globalThis.__SR29_TEST)globalThis.__SR29_TEST.damagePlayer=damagePlayer;
}
if(typeof sr12DamageHero==='function'){
 const sr30PriorDamageHero=sr12DamageHero;
 sr12DamageHero=function(player,amount,damageType='physical',...args){
  const character=player?.character,damage=sr30ConcentrationDamageAfterMitigation(character,amount,damageType);
  const pending=typeof sr29LongCastPending==='function'?sr29LongCastPending():null;
  const isLongCaster=pending&&typeof sr29LongCastCaster==='function'&&sr29LongCastCaster(pending)===character;
  const hadConcentration=!!character?.concentration;
  const result=sr30PriorDamageHero.call(this,player,amount,damageType,...args);
  if(!isLongCaster&&hadConcentration&&damage>0&&character?.concentration)sr30ResolveConcentrationCheck(character,damage,'damage');
  return result;
 };
 if(globalThis.__SR29_TEST)globalThis.__SR29_TEST.multiplayerDamageHero=sr12DamageHero;
}
if(typeof sr29LongCastConcentrationCheck==='function')sr29LongCastConcentrationCheck=sr30LongCastConcentrationCheck;
if(typeof sr18MonsterApplyDamage==='function'){
 const sr30PriorMonsterDamage=sr18MonsterApplyDamage;
 sr18MonsterApplyDamage=function(target,amount,type,enemy){
  const targetCharacter=target?.player?.character,stateCharacter=state?.character;
  const beforeTargetHP=Number(targetCharacter?.hp),beforeStateHP=Number(stateCharacter?.hp);
  const result=sr30PriorMonsterDamage.call(this,target,amount,type,enemy);
  if(globalThis.__SR30_TEST)globalThis.__SR30_TEST.lastMonsterDamage={
   amount:Number(amount)||0,type,targetId:String(targetCharacter?.id||''),stateId:String(stateCharacter?.id||''),
   sameCharacter:targetCharacter===stateCharacter,beforeTargetHP,afterTargetHP:Number(targetCharacter?.hp),
   beforeStateHP,afterStateHP:Number(stateCharacter?.hp),result
  };
  return result;
 };
 if(globalThis.__SR18_TEST)globalThis.__SR18_TEST.monsterDamage=sr18MonsterApplyDamage;
}
if(typeof sr12ApplyDamage==='function'){
 const sr30PriorApplyDamage=sr12ApplyDamage;
 sr12ApplyDamage=function(target,amount,...args){
  const before=Number(target?.hp)||0,result=sr30PriorApplyDamage.call(this,target,amount,...args);
  const hpLoss=Math.max(0,before-(Number(target?.hp)||0));
  const appliedDamage=Number(result);
  sr30EndAbjureFrightenedOnDamage(target,Number.isFinite(appliedDamage)?Math.max(hpLoss,appliedDamage):hpLoss);
  return result;
 };
}
 if(globalThis.__SR29_TEST)globalThis.__SR29_TEST.applyEnemyDamage=sr12ApplyDamage;
 if(globalThis.__SR18_TEST)globalThis.__SR18_TEST.typedDamage=sr12ApplyDamage;
if(typeof sr11HeroAttack==='function'){
 const sr30PriorHeroAttack=sr11HeroAttack;
 sr11HeroAttack=function(...args){return sr30WatchEnemyDamage(()=>sr30PriorHeroAttack.apply(this,args));};
}
if(typeof playerAttack==='function'){
 const sr30PriorPlayerAttack=playerAttack;
 playerAttack=function(...args){return sr30WatchEnemyDamage(()=>sr30PriorPlayerAttack.apply(this,args));};
}
if(typeof sr12HeroAction==='function'){
 const sr30PriorHeroAction=sr12HeroAction;
 sr12HeroAction=function(...args){return sr30WatchEnemyDamage(()=>sr30PriorHeroAction.apply(this,args));};
}
if(typeof sr14CastSpellComplete==='function'){
 const sr30PriorCastSpell=sr14CastSpellComplete;
 sr14CastSpellComplete=function(...args){return sr30WatchEnemyDamage(()=>sr30PriorCastSpell.apply(this,args));};
}
if(typeof sr10EnemyMove==='function'){
 const sr30PriorEnemyMove=sr10EnemyMove;
 sr10EnemyMove=function(enemy,...args){
  if(!sr30AbjureCanUse(enemy,'move'))return false;
  const before=enemy?.pos?{x:enemy.pos.x,y:enemy.pos.y}:null;
  const result=sr30PriorEnemyMove.call(this,enemy,...args);
  if(enemy?.pos&&before&&(enemy.pos.x!==before.x||enemy.pos.y!==before.y))sr30AbjureClaimChoice(enemy,'move');
  return result;
 };
}
if(typeof sr12EnemyStep==='function'){
 const sr30PriorEnemyStep=sr12EnemyStep;
 sr12EnemyStep=function(enemy,...args){
  if(!sr30AbjureCanUse(enemy,'move'))return false;
  const before=enemy?.pos?{x:enemy.pos.x,y:enemy.pos.y}:null;
  const result=sr30PriorEnemyStep.call(this,enemy,...args);
  if(enemy?.pos&&before&&(enemy.pos.x!==before.x||enemy.pos.y!==before.y))sr30AbjureClaimChoice(enemy,'move');
  return result;
 };
}
if(typeof sr18ResolveMonsterAction==='function'){
 const sr30PriorResolveMonsterAction=sr18ResolveMonsterAction;
 sr18ResolveMonsterAction=function(enemy,...args){
  if(!sr30AbjureCanUse(enemy,'action'))return false;
  const result=sr30PriorResolveMonsterAction.call(this,enemy,...args);
  if(result&&!(enemy?._sr30AbjureChoice))sr30AbjureClaimChoice(enemy,'action');
  return result;
 };
 if(globalThis.__SR18_TEST)globalThis.__SR18_TEST.resolveMonsterAction=sr18ResolveMonsterAction;
}
if(typeof sr10EnemyAttack==='function'){
 const sr30PriorEnemyAttack=sr10EnemyAttack;
 sr10EnemyAttack=function(enemy,...args){
  if(!sr30AbjureCanUse(enemy,'action'))return false;
  const result=sr30PriorEnemyAttack.call(this,enemy,...args);
  if(!(enemy?._sr30AbjureChoice))sr30AbjureClaimChoice(enemy,'action');
  return result;
 };
}
if(typeof sr18MonsterTurnSolo==='function'){
 const sr30PriorSoloMonsterTurn=sr18MonsterTurnSolo;
 sr18MonsterTurnSolo=function(enemy,...args){
  sr30AbjureBeginEnemyTurn(enemy);
  return sr30PriorSoloMonsterTurn.call(this,enemy,...args);
 };
 if(globalThis.__SR18_TEST)globalThis.__SR18_TEST.monsterTurnSolo=sr18MonsterTurnSolo;
}
if(typeof sr12EnemyTurn==='function'){
 const sr30PriorMultiplayerEnemyTurn=sr12EnemyTurn;
 sr12EnemyTurn=function(enemy,...args){
  sr30AbjureBeginEnemyTurn(enemy);
  const target=typeof sr12EnemyTarget==='function'?sr12EnemyTarget(enemy):null;
  const distance=target?sr12Distance(enemy.pos,target.pos):Infinity;
  const bossSpecial=enemy?.role==='boss'&&(Number(state?.combat?.round)||1)%3===0&&distance<=30;
  const controllerSpecial=enemy?.role==='controller'&&distance<=30&&distance>5;
  if(sr30HasAbjureFear(enemy)&&(distance<=5||bossSpecial||controllerSpecial))sr30AbjureClaimChoice(enemy,'action');
  const result=sr30PriorMultiplayerEnemyTurn.call(this,enemy,...args);
  if(sr30HasAbjureFear(enemy)&&!enemy._sr30AbjureChoice&&distance<=5)sr30AbjureClaimChoice(enemy,'action');
  return result;
 };
}
if(typeof longRest==='function'){
 const sr30PriorLongRest=longRest;
 longRest=function(...args){
  const targets=[state?.character,...(state?.campaign?.multiplayer?.players||[]).map(player=>player?.character)];
  for(const character of targets)if(character){sr30InitIndomitable(character);character.indomitableUses=character.indomitableUsesMax;character.indomitableReady=false;}
  const result=sr30PriorLongRest.apply(this,args);
  for(const character of targets)if(character){sr30InitIndomitable(character);character.indomitableUses=character.indomitableUsesMax;character.indomitableReady=false;}
  if(typeof save==='function')save();
  return result;
 };
}
globalThis.__SR25_TEST=globalThis.__SR25_TEST||{};
globalThis.__SR25_TEST.heroSave=sr133HeroSave;
globalThis.__SR14_TEST=globalThis.__SR14_TEST||{};
globalThis.__SR14_TEST.savingThrow=sr14SavingThrow;
globalThis.__SR14_TEST.runFeature=sr14RunFeature;
globalThis.__SR29_DEATH_TEST=globalThis.__SR29_DEATH_TEST||{};
globalThis.__SR29_DEATH_TEST.longCastConcentrationCheck=sr29LongCastConcentrationCheck;
globalThis.__SR29_DEATH_TEST.damagePlayer=damagePlayer;
globalThis.__SR29_DEATH_TEST.multiplayerDamageHero=sr12DamageHero;
globalThis.__SR30_TEST={
 version:SR30_VERSION,damageAfterReduction:sr30DamageAfterReduction,
 concentrationDamage:sr30ConcentrationDamageAfterMitigation,resolveConcentration:sr30ResolveConcentrationCheck,
 abjureTargets:sr30AbjureEligibleTargets,abjureCanUse:sr30AbjureCanUse,
 abjureClaimChoice:sr30AbjureClaimChoice,abjureBeginEnemyTurn:sr30AbjureBeginEnemyTurn,
 endAbjureFearOnDamage:sr30EndAbjureFrightenedOnDamage,hasAbjureFear:sr30HasAbjureFear,
 initIndomitable:sr30InitIndomitable,enhanceSave:sr30EnhanceSaveResult,
 heroSave:typeof sr133HeroSave==='function'?sr133HeroSave:null,
 companionTurn:typeof sr10CompanionTurn==='function'?sr10CompanionTurn:null,
 legacyDeathSave:typeof sr3DeathSave==='function'?sr3DeathSave:null,
 usePower:typeof usePower==='function'?usePower:null,
 get state(){return state;},set state(value){state=value;}
};
