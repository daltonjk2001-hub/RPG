/* SOLO REALMS V29 — canonical 2024 SRD condition engine.
 * Condition applications retain independent durations; their effects do not stack.
 * Exhaustion is the explicit cumulative exception. Legacy string/object saves remain readable.
 */
const SR29_VERSION = '29.0.0';
const SR29_SCHEMA = 'solo-realms-condition-instance-v1';
const SR29_CONDITIONS = Object.freeze({
  blinded: Object.freeze({name:'Blinded', sight:false, attackDisadvantage:true, attacksAgainstAdvantage:true, sightChecksAutoFail:true}),
  charmed: Object.freeze({name:'Charmed', cannotHarmSource:true, sourceSocialAdvantage:true}),
  deafened: Object.freeze({name:'Deafened', hearing:false, hearingChecksAutoFail:true}),
  exhaustion: Object.freeze({name:'Exhaustion', cumulative:true, d20PenaltyPerLevel:2, speedPenaltyPerLevel:5, deathAtLevel:6}),
  frightened: Object.freeze({name:'Frightened', checksAndAttacksDisadvantageWhenSourceVisible:true, cannotApproachSource:true}),
  grappled: Object.freeze({name:'Grappled', speedZero:true, endsIfGrapplerIncapacitated:true}),
  incapacitated: Object.freeze({name:'Incapacitated', actions:false, bonusActions:false, reactions:false, endsConcentration:true}),
  invisible: Object.freeze({name:'Invisible', initiativeAdvantage:true, attackAdvantage:true, attacksAgainstDisadvantage:true}),
  paralyzed: Object.freeze({name:'Paralyzed', incapacitated:true, speedZero:true, autoFail:['STR','DEX'], attacksAgainstAdvantage:true, meleeCriticalWithin5:true}),
  petrified: Object.freeze({name:'Petrified', incapacitated:true, speedZero:true, autoFail:['STR','DEX'], attacksAgainstAdvantage:true, resistanceAllDamage:true, immuneConditions:['poisoned']}),
  poisoned: Object.freeze({name:'Poisoned', attacksAndChecksDisadvantage:true}),
  prone: Object.freeze({name:'Prone', attacksDisadvantage:true, meleeAttacksAgainstAdvantageWithin5:true, rangedAttacksAgainstDisadvantage:true, crawlOrStand:true}),
  restrained: Object.freeze({name:'Restrained', speedZero:true, attacksAgainstAdvantage:true, attacksDisadvantage:true, dexSavesDisadvantage:true}),
  stunned: Object.freeze({name:'Stunned', incapacitated:true, autoFail:['STR','DEX'], attacksAgainstAdvantage:true}),
  unconscious: Object.freeze({name:'Unconscious', incapacitated:true, prone:true, speedZero:true, autoFail:['STR','DEX'], attacksAgainstAdvantage:true, meleeCriticalWithin5:true})
});
const SR29_CONDITION_NAMES = Object.freeze(Object.keys(SR29_CONDITIONS));
let SR29_INSTANCE_SEQUENCE = 0;
let SR29_COMBAT_CYCLE = 0;
let SR29_PHASE = 'player';
let SR29_DAMAGE_EVENT = 0;
function sr29CurrentCycle(){const round=Number(state?.combat?.round);return Number.isFinite(round)&&round>0?round:SR29_COMBAT_CYCLE;}
function sr29NextDamageEventKey(){return `${sr29CurrentCycle()}:damage:${Date.now()}:${++SR29_DAMAGE_EVENT}`;}

function sr29Name(value) {
  const raw = typeof value === 'string' ? value : value?.name || value?.condition || '';
  return String(raw).trim().toLowerCase().replace(/[\s_]+/g,'-');
}
function sr29RoundCount(value) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.floor(n) : null;
}
function sr29NextId(target) {
  const next = Math.max(0, Number(target?._sr29NextConditionId) || 0) + 1;
  if (target) target._sr29NextConditionId = next;
  SR29_INSTANCE_SEQUENCE++;
  return 'sr29-' + next + '-' + SR29_INSTANCE_SEQUENCE;
}
function sr29Entries(target) {
  if (!target) return [];
  if (!Array.isArray(target.conditions)) target.conditions = [];
  const normalized = [];
  for (const raw of target.conditions) {
    const name = sr29Name(raw);
    if (!name) continue;
    const old = typeof raw === 'string' ? {name,source:'legacy save',permanent:true} : {...raw,name};
    let duration = sr29RoundCount(old.rounds);
    if (duration === null) duration = sr29RoundCount(old.duration);
    const permanent = !!old.permanent || duration === null || duration < 0;
    if (!permanent && duration <= 0) continue;
    const rounds = permanent ? null : duration;
    normalized.push({...old,id:old.id||old.instanceId||sr29NextId(target),name,
      source:String(old.source||'legacy save'),permanent,rounds,duration:permanent?-1:rounds});
  }
  target.conditions = normalized;
  return normalized;
}
function sr29BaseHas(target, name) {
  const key = sr29Name(name);
  if (!target || !key) return false;
  if (key === 'exhaustion') return Math.max(0,Number(target.exhaustion)||0)>0 ||
    sr29Entries(target).some(x=>x.name==='exhaustion');
  return sr29Entries(target).some(x=>x.name===key && (x.permanent || Number(x.rounds)>0));
}
function sr29Has(target, name) {
  const key = sr29Name(name);
  if (key === 'incapacitated' && ['paralyzed','petrified','stunned','unconscious'].some(n=>sr29BaseHas(target,n))) return true;
  if (key === 'prone' && sr29BaseHas(target,'unconscious')) return true;
  return sr29BaseHas(target,key);
}
function sr29IsImmune(target, name) {
  const key=sr29Name(name);
  if (!key) return false;
  const list=[...(Array.isArray(target?.conditionImmunities)?target.conditionImmunities:[]),
    ...(Array.isArray(target?.immunities?.conditions)?target.immunities.conditions:[]),
    ...(Array.isArray(target?.immunities?.condition)?target.immunities.condition:[])].map(sr29Name);
  return list.includes(key) || (sr29Has(target,'petrified') && key==='poisoned');
}
function sr29BreakConcentration(target) {
  if (!target || !sr29Has(target,'incapacitated')) return false;
  const had=!!target.concentration;
  target.concentration=null;
  if (Array.isArray(target.activeEffects)) target.activeEffects=target.activeEffects.filter(x=>!x?.concentration&&x?.kind!=='concentration');
  return had;
}
function sr29ChangeExhaustion(target, delta=1) {
  if (!target) throw new Error('An exhaustion target is required.');
  const amount=Number(delta);
  if (!Number.isFinite(amount)||!Number.isInteger(amount)) throw new Error('Exhaustion change must be a whole number.');
  const before=Math.max(0,Math.min(6,Math.floor(Number(target.exhaustion)||0)));
  const after=Math.max(0,Math.min(6,before+amount));
  target.exhaustion=after;
  const result={before,after,delta:after-before,dead:after>=6,changed:after!==before};
  if(result.dead){target.hp=0;target.dead=true;target.exhaustionDeath=true;}
  return result;
}
function sr29Apply(target,name,duration=1,source='effect',options={}) {
  if(!target)return {applied:false,reason:'missing-target'};
  const key=sr29Name(name);
  if(!key)return {applied:false,reason:'missing-condition'};
  if(key==='exhaustion')return {applied:true,exhaustion:sr29ChangeExhaustion(target,Number(options.levels)||1)};
  if(sr29IsImmune(target,key))return {applied:false,immune:true,condition:key};
  const entries=sr29Entries(target);
  const rawDuration=duration==='permanent'||duration===null?null:sr29RoundCount(duration);
  if(rawDuration!==null&&rawDuration<0)throw new Error('Condition duration must be a positive whole number or permanent.');
  if(rawDuration===0)return {applied:false,reason:'zero-duration'};
  const instanceId=String(options.instanceId||options.id||sr29NextId(target));
  const existing=entries.find(x=>x.id===instanceId);
  const item={...(existing||{}),schema:SR29_SCHEMA,id:instanceId,name:key,source:String(source||options.source||'effect'),
    permanent:rawDuration===null||!!options.permanent,
    rounds:rawDuration===null||options.permanent?null:rawDuration,
    duration:rawDuration===null||options.permanent?-1:rawDuration,
    appliedCycle:sr29CurrentCycle(),appliedPhase:SR29_PHASE,appliedRound:state?.combat?(Number(state.combat.round)||sr29CurrentCycle()):null};
  if(options.sourceId!==undefined)item.sourceId=String(options.sourceId);
  if(options.sourceVisible!==undefined)item.sourceVisible=!!options.sourceVisible;
  if(options.repeatSave&&typeof options.repeatSave==='object')item.repeatSave={...options.repeatSave};
  if(options.grapplerId!==undefined)item.grapplerId=String(options.grapplerId);
  if(key==='grappled'){
    const grappleRange=Number(options.grappleRange??options.grappleReach??5);
    if(!Number.isFinite(grappleRange)||grappleRange<=0)throw new Error('Grapple reach must be a positive number of feet.');
    item.grappleRange=grappleRange;
    const grapplerId=options.grapplerId??options.sourceId;
    if(grapplerId!==undefined&&grapplerId!==null&&String(grapplerId).trim())item.grapplerId=String(grapplerId);
  }
  if(existing)Object.assign(existing,item);else entries.push(item);
  target.conditions=entries;
  if(key==='grappled'||key==='incapacitated'||['paralyzed','petrified','stunned','unconscious'].includes(key))sr29ReconcileCombatGrapples();
  const brokeConcentration=sr29BreakConcentration(target);
  return {applied:true,condition:key,instance:item,brokeConcentration,activeInstances:entries.filter(x=>x.name===key).length};
}
function sr29Remove(target,name,options={}) {
  if(!target)return {removed:0};
  const key=sr29Name(name),beforeUnconscious=sr29Has(target,'unconscious'),entries=sr29Entries(target),kept=[];
  let removed=0;
  for(const item of entries){
    const match=item.name===key&&(options.instanceId===undefined||item.id===String(options.instanceId))&&
      (options.source===undefined||item.source===String(options.source));
    if(match)removed++;else kept.push(item);
  }
  target.conditions=kept;
  if(key==='exhaustion'&&Number.isInteger(options.levels))sr29ChangeExhaustion(target,-Math.abs(options.levels));
  if(beforeUnconscious&&!sr29Has(target,'unconscious'))sr29Apply(target,'prone','permanent','unconscious condition ended',{instanceId:'sr29-prone-after-unconscious'});
  return {removed,remaining:kept.filter(x=>x.name===key).length};
}
function sr29Tick(target,options={}) {
  if(!target)return {expired:0,skipped:0,remaining:0};
  const beforeUnconscious=sr29Has(target,'unconscious'),inCombat=!!state?.combat;
  const cycle=Number.isInteger(options.cycle)?options.cycle:(inCombat?sr29CurrentCycle():++SR29_COMBAT_CYCLE);
  const phase=String(options.phase||SR29_PHASE);
  let expired=0,skipped=0;
  const kept=[];
  for(const item of sr29Entries(target)){
    if(item.permanent||!Number.isFinite(Number(item.rounds))){kept.push(item);continue;}
    if(inCombat){
      const liveRound=Number(state?.combat?.round),appliedRound=Number(item.appliedRound??item.appliedCycle),hasRound=Number.isFinite(liveRound)&&liveRound>0;
      if(hasRound&&Number.isFinite(appliedRound)&&liveRound<=appliedRound){skipped++;kept.push(item);continue;}
      if(hasRound&&Number.isFinite(appliedRound)&&item.appliedPhase==='enemy'&&liveRound===appliedRound+1){skipped++;kept.push(item);continue;}
      if(hasRound&&item.lastTickRound===cycle){skipped++;kept.push(item);continue;}
    }
    const next=Math.max(0,Number(item.rounds)-1);
    if(next<=0)expired++;else kept.push(inCombat?{...item,rounds:next,duration:next,lastTickRound:cycle}:{...item,rounds:next,duration:next});
  }
  target.conditions=kept;
  if(beforeUnconscious&&!sr29Has(target,'unconscious'))sr29Apply(target,'prone','permanent','unconscious condition ended',{instanceId:'sr29-prone-after-unconscious'});
  return {expired,skipped,remaining:kept.length,cycle,phase};
}
function sr29RepeatSaveBonus(target,ability){
  const key=String(ability||'').toUpperCase(),levels=target?.classLevels||{};
  const player=target===state?.character||(state?.campaign?.multiplayer?.players||[]).some(p=>p?.character===target)||(state?.campaign?.companions||[]).includes(target);
  if(player){
    const classSaves=typeof CLASS_SAVES!=='undefined'?CLASS_SAVES:{},classes=typeof SR14_CLASSES!=='undefined'?SR14_CLASSES:{};
    const proficient=(classSaves[target?.classId]||[]).includes(key)||Object.entries(levels).some(([name,level])=>Number(level)>0&&(classes[name]?.save||[]).includes(key));
    let bonus=sr14AbilityMod(target?.stats?.[key])+(proficient?sr14Prof(target?.level):0);
    const effects=typeof sr18ActiveEffect==='function'?sr18ActiveEffect(target):(target?.activeEffects||[]);
    for(const effect of effects){if(effect.bonusType==='save'||effect.bonusType==='attackSave')bonus+=Number(effect.bonus||0)+(effect.bonusDice?rollDice(effect.bonusDice):0);}
    return bonus;
  }
  return typeof sr12SaveBonus==='function'?Number(sr12SaveBonus(target,key)||0):sr14AbilityMod(target?.stats?.[key]);
}
function sr29ResolveRepeatSave(target,spec,rolls=null){
  const ability=String(spec?.ability||'').toUpperCase(),dc=Number(spec?.dc);
  if(!target||!['STR','DEX','CON','INT','WIS','CHA'].includes(ability)||!Number.isFinite(dc))return {success:false,invalid:true};
  const effects=typeof sr18ActiveEffect==='function'?sr18ActiveEffect(target):(target?.activeEffects||[]);
  const advantage=effects.some(x=>x.saveAdvantage===true),disadvantage=spec?.disadvantage===true||(ability==='DEX'&&sr29Has(target,'restrained'));
  const dice=Array.isArray(rolls)?rolls:((advantage||disadvantage)?[die(20),die(20)]:[die(20)]);
  const bonus=sr29RepeatSaveBonus(target,ability);
  if(typeof sr25ResolveCreatureSavingThrow==='function'){
    return sr25ResolveCreatureSavingThrow(target,ability,dice,bonus,dc,{advantage,disadvantage,autoFail:sr29AutoFailSave(target,ability),useLegendaryResistance:true,chooseToFail:spec?.chooseToFail===true});
  }
  const total=Number(dice[0])+bonus;
  return {success:total>=dc,total,dc,autoFail:false};
}
function sr29RepeatSaveActorRecords(){
  const records=[],seen=new Set(),add=(actor,id='',name='')=>{
    if(!actor||typeof actor!=='object'||seen.has(actor))return;
    seen.add(actor);records.push({actor,id:String(id||actor.id||''),name:String(name||actor.name||'')});
  };
  add(state?.character,state?.character?.id,state?.character?.name);
  for(const player of state?.campaign?.multiplayer?.players||[])add(player?.character,player?.id,player?.name);
  for(const companion of state?.campaign?.companions||[])add(companion,companion?.id,companion?.name);
  for(const enemy of state?.combat?.enemies||[])add(enemy,enemy?.id,enemy?.name);
  return records;
}
function sr29EndRepeatSaveConcentration(spec){
  const spellName=String(spec?.sourceSpell||''),sourceId=String(spec?.sourceId||''),sourceName=String(spec?.sourceName||'');
  if(!spellName)return {ended:false,reason:'missing-spell'};
  const records=sr29RepeatSaveActorRecords();
  const sameSpell=(item)=>item?.repeatSave&&String(item.repeatSave.sourceSpell||'')===spellName&&
    (sourceId?String(item.repeatSave.sourceId||'')===sourceId:String(item.repeatSave.sourceName||'')===sourceName);
  const stillActive=records.some(({actor})=>sr29Entries(actor).some(sameSpell));
  if(stillActive)return {ended:false,reason:'other-targets-remain'};
  const casterRecord=records.find(record=>(sourceId&&(record.id===sourceId||String(record.actor.id||'')===sourceId))||
    (sourceName&&(record.name===sourceName||String(record.actor.name||'')===sourceName)));
  const caster=casterRecord?.actor;
  if(caster?.concentration?.spell===spellName)caster.concentration=null;
  if(Array.isArray(caster?.activeEffects))caster.activeEffects=caster.activeEffects.filter(effect=>
    !(String(effect?.name||'')===spellName&&(effect?.concentration===true||effect?.kind==='concentration')));
  return {ended:!!caster,reason:caster?'last-target-ended':'caster-not-found'};
}
function sr29ProcessRepeatSaves(target,trigger='end-turn',turnKey='',rolls=null){
  if(!target||target.dead===true||target.isDead===true)return {attempted:0,ended:0,failed:0,skipped:0};
  const entries=sr29Entries(target);target.conditions=entries;
  const key=String(turnKey||`${sr29CurrentCycle()}:${trigger}:${target.id||target.name||'target'}`);
  let attempted=0,ended=0,failed=0,skipped=0;
  for(const item of entries){
    const spec=item.repeatSave;
    const allowedTriggers=Array.isArray(spec?.triggers)?spec.triggers:[spec?.trigger];
    if(!spec||!allowedTriggers.includes(trigger))continue;
    if(spec.lastTriggerKey===key){skipped++;continue;}
    spec.lastTriggerKey=key;attempted++;
    const result=sr29ResolveRepeatSave(target,spec,rolls);
    log(`${target.name||'Target'} repeats ${spec.ability} save for ${spec.sourceSpell||item.source}: ${result.total??'—'} vs DC ${spec.dc} — ${result.success?'SUCCESS':'FAILURE'}.`,result.success?'goodlog':'rolllog');
    if(result.legendaryResistanceUsed)log(`${target.name||'Target'} uses Legendary Resistance to overcome the repeat save.`,'rolllog');
    if(result.success&&spec.endsOnSuccess===true){sr29Remove(target,item.name,{instanceId:item.id});sr29EndRepeatSaveConcentration(spec);ended++;}
    else if(!result.success)failed++;
  }
  return {attempted,ended,failed,skipped};
}
function sr29Names(target) {
  const names=sr29Entries(target).map(x=>x.name);
  if(sr29Has(target,'exhaustion'))names.push('exhaustion');
  if(sr29Has(target,'incapacitated'))names.push('incapacitated');
  if(sr29Has(target,'prone'))names.push('prone');
  return [...new Set(names)];
}
function sr29EffectiveSpeed(target) {
  const exhaustion=Math.max(0,Math.min(6,Math.floor(Number(target?.exhaustion)||0)));
  const speedZero=['grappled','paralyzed','petrified','restrained','unconscious'].some(n=>sr29Has(target,n));
  const base=Number(target?.baseMovement??target?.baseSpeed??target?.movement??target?.speed??30);
  const bonus=Number(target?.movementBonus)||0;
  return speedZero?0:Math.max(0,(Number.isFinite(base)?base:30)+bonus-5*exhaustion);
}
function sr29Status(target) {
  if(typeof state!=='undefined'&&state?.combat)sr29ReconcileCombatGrapples();
  const exhaustion=Math.max(0,Math.min(6,Math.floor(Number(target?.exhaustion)||0)));
  const speedZero=['grappled','paralyzed','petrified','restrained','unconscious'].some(n=>sr29Has(target,n));
  const incap=sr29Has(target,'incapacitated');
  return {conditions:sr29Names(target),exhaustion,d20Penalty:2*exhaustion,speedPenalty:5*exhaustion,
    speedOverride:speedZero?0:null,incapacitated:incap,canAct:!incap,canBonusAction:!incap,canReact:!incap,
    movementMode:sr29Has(target,'prone')?'crawl-or-stand':'normal',concentrationEnds:incap,
    autoFailAbilities:['STR','DEX'].filter(a=>sr29AutoFailSave(target,a)),
    resistanceAllDamage:sr29Has(target,'petrified'),conditionImmunities:sr29Has(target,'petrified')?['poisoned']:[],
    effectiveSpeed:sr29EffectiveSpeed(target)};
}
function sr29AutoFailSave(target,ability) {
  const key=String(ability||'').toUpperCase().slice(0,3);
  if(!['STR','DEX'].includes(key))return false;
  return ['paralyzed','petrified','stunned','unconscious'].some(n=>sr29Has(target,n));
}
function sr29FrightSourceRow(actor,effect,snapshot=state) {
  const sourceId=String(effect?.sourceId||effect?.sourceName||'');
  if(!sourceId)return null;
  const participants=sr29CombatParticipants(snapshot);
  const existing=participants.find(row=>row.actor!==actor&&row.ids.includes(sourceId));
  if(existing)return existing;
  for(const collection of [snapshot?.campaign?.companions||[],snapshot?.campaign?.npcs||[]]){
    for(const entry of collection){
      const source=entry?.character&&typeof entry.character==='object'?entry.character:entry;
      if(!source||source===actor)continue;
      const ids=[entry?.id,entry?.name,source?.id,source?.name].filter(Boolean).map(String);
      if(!ids.includes(sourceId))continue;
      return sr29Participant(source,entry?.pos||entry?.position||source?.pos||source?.position,ids);
    }
  }
  return null;
}
function sr29FrightEffectSourceVisible(actor,effect,options={},snapshot=state) {
  if(typeof options.frightenedSourceVisible==='boolean')return options.frightenedSourceVisible;
  if(!actor||!effect||effect.name!=='frightened'||effect.sourceOutOfSight===true)return false;
  if(sr29Has(actor,'blinded')||actor.blinded===true)return false;
  const source=sr29FrightSourceRow(actor,effect,snapshot);
  // Frightened sources outside the active encounter (for example a named scene
  // threat) still need an explicit DM visibility fact; never guess their location.
  if(!source)return effect.sourceVisible===true;
  if(source.actor?.hidden===true)return false;
  const invisible=sr29Has(source.actor,'invisible')||source.actor?.invisible===true;
  if(invisible&&!sr29CanSeeInvisible(actor))return false;
  const actorRow=sr29CombatParticipants(snapshot).find(row=>row.actor===actor);
  const from=actorRow?.pos||actor?.pos||actor?.position;
  const to=source.pos||source.actor?.pos||source.actor?.position;
  const hasCoordinates=from&&to&&[from.x,from.y,to.x,to.y].every(value=>Number.isFinite(Number(value)));
  if(hasCoordinates&&snapshot?.combat?.map&&typeof sr11HasLOS==='function'){
    try{return sr11HasLOS(from,to)===true;}catch(error){return false;}
  }
  // A stored positive flag remains a compatibility fallback only when the active
  // tactical map cannot resolve geometry. A map with positions must use LOS above.
  return effect.sourceVisible===true;
}
function sr29FrightSourceVisible(actor,options={}) {
  if(typeof options.frightenedSourceVisible==='boolean')return options.frightenedSourceVisible;
  return sr29Entries(actor).filter(item=>item.name==='frightened')
    .some(item=>sr29FrightEffectSourceVisible(actor,item,options));
}
function sr29AttackState(attacker,target,options={}) {
  if(typeof state!=='undefined'&&state?.combat)sr29ReconcileCombatGrapples();
  const melee=!!options.melee,distance=Number.isFinite(Number(options.distance))?Number(options.distance):(melee?5:Infinity);
  let advantage=false,disadvantage=false;
  const add=(a,d)=>{advantage=advantage||a;disadvantage=disadvantage||d;};
  add(false,attacker?.resurrectionCasterTax===true);
  add(false,sr29Has(attacker,'blinded')||sr29Has(attacker,'poisoned')||sr29Has(attacker,'prone')||sr29Has(attacker,'restrained'));
  if(sr29Has(attacker,'frightened')&&sr29FrightSourceVisible(attacker,options))add(false,true);
  add((sr29Has(attacker,'invisible')||attacker?.invisible===true||attacker?.hidden===true)&&!(options.targetCanSeeInvisible===true||sr29CanSeeInvisible(target)),false);
  // Grappled sets Speed to 0; it does not impose attack Disadvantage.
  // Restrained owns that penalty in the 2024 condition rules.
  add(false,(sr29Has(target,'invisible')||target?.invisible===true)&&!options.canSeeInvisible);
  add(sr29Has(target,'blinded')||target?.blinded===true||sr29Has(target,'restrained')||sr29Has(target,'paralyzed')||
      sr29Has(target,'petrified')||sr29Has(target,'stunned')||sr29Has(target,'unconscious'),false);
  if(sr29Has(target,'prone')){if(distance<=5)add(true,false);else add(false,true);}
  if(advantage&&disadvantage)return {mode:'normal',advantage:false,disadvantage:false,cancelled:true};
  return {mode:advantage?'advantage':disadvantage?'disadvantage':'normal',advantage,disadvantage,cancelled:false};
}
function sr29SkillMode(actor,skill,options={}) {
  let disadvantage=actor?.resurrectionCasterTax===true;
  if(sr29Has(actor,'poisoned'))disadvantage=true;
  if(sr29Has(actor,'frightened')&&sr29FrightSourceVisible(actor,options))disadvantage=true;
  const key=String(skill||'').toLowerCase();
  if(sr29Has(actor,'blinded')&&options.requiresSight===true)return 'auto-fail';
  if(sr29Has(actor,'deafened')&&(options.requiresHearing===true||/^(hearing|listen)$/.test(key)))return 'auto-fail';
  return disadvantage?'disadvantage':'normal';
}
function sr29CriticalOnHit(target,options={}) {
  return !!options.hit&&Number(options.distance??5)<=5&&
    (sr29Has(target,'paralyzed')||sr29Has(target,'unconscious'));
}
function sr29CanMoveToward(actor,target) {
  if(!sr29Has(actor,'frightened'))return true;
  const targetIds=[target?.id,target?.name].filter(Boolean).map(String);
  return !sr29Entries(actor).filter(item=>item.name==='frightened')
    .some(effect=>sr29FrightEffectSourceVisible(actor,effect)&&
      [effect.sourceId,effect.sourceName].filter(Boolean).map(String).some(id=>targetIds.includes(id)));
}
function sr29CannotHarm(actor,target) {
  if (!sr29Has(actor,'charmed')) return false;
  const effect=sr29Entries(actor).find(x=>x.name==='charmed');
  const source=String(effect?.sourceId||effect?.sourceName||'');
  const targetId=String(target?.id||target?.name||'');
  return !!source && source===targetId;
}
function sr29SocialCheckAdvantage(actor,target) {
  if (!sr29Has(target,'charmed')) return false;
  const effect=sr29Entries(target).find(x=>x.name==='charmed');
  const source=String(effect?.sourceId||effect?.sourceName||'');
  return !!source && source===String(actor?.id||actor?.name||'');
}
function sr29CanAct(actor,actionType='action') {
  const status=sr29Status(actor);
  const kind=String(actionType||'action').trim().toLowerCase().replace(/[ _]+/g,'-');
  if(kind==='reaction')return status.canReact;
  if(kind==='bonus'||kind==='bonus-action')return status.canBonusAction;
  if(kind==='action'||kind==='legendary-action'||kind==='special-action')return status.canAct;
  return status.canAct;
}
function sr29CanMove(actor){const status=sr29Status(actor);return status.speedOverride!==0&&status.effectiveSpeed>0;}
function sr29LongRestExhaustion(actor) {
  if(!actor||Number(actor.exhaustion)<=0)return {changed:false,before:Number(actor?.exhaustion)||0,after:Number(actor?.exhaustion)||0};
  const result=sr29ChangeExhaustion(actor,-1);
  return {changed:result.changed,before:result.before,after:result.after};
}



function sr29Participant(actor,pos,aliases=[]) {
  if(!actor||typeof actor!=='object')return null;
  const ids=[...aliases,actor.id,actor.name].filter(x=>x!==undefined&&x!==null&&String(x).trim()).map(String);
  return {actor,pos:pos&&typeof pos==='object'?pos:(actor.pos||actor.position||null),ids:[...new Set(ids)]};
}
function sr29CombatParticipants(snapshot=state) {
  const participants=[];
  const add=(actor,pos,aliases=[])=>{
    const row=sr29Participant(actor,pos,aliases);
    if(!row)return;
    const existing=participants.find(x=>x.actor===actor);
    if(existing){existing.ids=[...new Set([...existing.ids,...row.ids])];if(!existing.pos)existing.pos=row.pos;}
    else participants.push(row);
  };
  const combat=snapshot?.combat||{};
  if(combat.mp&&typeof sr12AllHeroPositions==='function'){
    try{
      for(const item of sr12AllHeroPositions()||[]){
        const player=item?.player||{};
        add(player.character||item?.character,item?.pos||player.pos,[player.id,player.name]);
      }
    }catch(error){}
  }
  if(snapshot?.character){
    add(snapshot.character,combat.heroPos||snapshot.heroPos||snapshot.character.pos,
      combat.mp?[]:['solo']);
  }
  for(const enemy of combat.enemies||[])add(enemy,enemy?.pos||enemy?.position);
  return participants;
}
function sr29DistanceBetween(a,b,options={}) {
  if(typeof options.distance==='function'){
    const measured=Number(options.distance(a,b));
    return Number.isFinite(measured)?measured:null;
  }
  if(typeof sr12Distance==='function'){
    try{const measured=Number(sr12Distance(a,b));if(Number.isFinite(measured))return measured;}catch(error){}
  }
  const ax=Number(a?.x),ay=Number(a?.y),bx=Number(b?.x),by=Number(b?.y);
  if([ax,ay,bx,by].every(Number.isFinite))return Math.max(Math.abs(ax-bx),Math.abs(ay-by))*5;
  return null;
}
function sr29FrightenedMovementBlocked(actor,from,to,snapshot=state) {
  if(!actor||!from||!to)return false;
  const effects=sr29Entries(actor).filter(item=>item.name==='frightened');
  if(!effects.length)return false;
  for(const effect of effects){
    if(!sr29FrightEffectSourceVisible(actor,effect,{},snapshot))continue;
    const source=sr29FrightSourceRow(actor,effect,snapshot);
    if(!source?.pos)continue;
    const before=sr29DistanceBetween(from,source.pos),after=sr29DistanceBetween(to,source.pos);
    if(Number.isFinite(before)&&Number.isFinite(after)&&after<before)return true;
  }
  return false;
}
function sr29ReleaseGrapple(target,options={}) {
  if(!target)return {released:false,removed:0};
  const matches=sr29Entries(target).filter(item=>item.name==='grappled'&&
    (options.instanceId===undefined||item.id===String(options.instanceId))&&
    (options.grapplerId===undefined||String(item.grapplerId||item.sourceId||'')===String(options.grapplerId)));
  let removed=0;
  for(const item of matches)removed+=sr29Remove(target,'grappled',{instanceId:item.id}).removed;
  return {released:removed>0,removed};
}
function sr29ReconcileGrapples(participants,options={}) {
  const rows=(participants||[]).map(item=>{
    if(item?.actor)return sr29Participant(item.actor,item.pos,item.ids||[]);
    const actor=item?.player?.character||item?.character||item;
    return sr29Participant(actor,item?.pos||actor?.pos||actor?.position,[item?.player?.id,item?.player?.name]);
  }).filter(Boolean);
  const released=[];
  for(const holder of rows){
    for(const grapple of sr29Entries(holder.actor).filter(item=>item.name==='grappled')){
      const grapplerId=String(grapple.grapplerId||grapple.sourceId||'');
      if(!grapplerId)continue;
      const grappler=rows.find(item=>item.actor!==holder.actor&&item.ids.includes(grapplerId));
      if(!grappler)continue;
      let reason='';
      if(sr29Has(grappler.actor,'incapacitated'))reason='grappler-incapacitated';
      else if(holder.pos&&grappler.pos){
        const distance=sr29DistanceBetween(holder.pos,grappler.pos,options);
        const range=Number(grapple.grappleRange??grapple.grappleReach??5);
        if(Number.isFinite(distance)&&Number.isFinite(range)&&distance>range)reason='target-outside-grapple-range';
      }
      if(reason){
        const result=sr29ReleaseGrapple(holder.actor,{instanceId:grapple.id});
        if(result.released)released.push({targetId:String(holder.actor.id||holder.actor.name||''),grapplerId,instanceId:grapple.id,reason});
      }
    }
  }
  return {count:released.length,released};
}
function sr29GrappleEligibility(grappler,target,options={}) {
  if(!grappler||!target)return {legal:false,reason:'missing-creature'};
  const sizeOrder=['tiny','small','medium','large','huge','gargantuan'];
  const grapplerSize=String(options.grapplerSize??grappler.size??'').trim().toLowerCase();
  const targetSize=String(options.targetSize??target.size??'').trim().toLowerCase();
  if(!sizeOrder.includes(grapplerSize)||!sizeOrder.includes(targetSize))
    return {legal:false,reason:'unknown-size'};
  if(sizeOrder.indexOf(targetSize)>sizeOrder.indexOf(grapplerSize)+1)
    return {legal:false,reason:'target-too-large'};
  const freeHands=Number(options.freeHands);
  if(!Number.isFinite(freeHands)||freeHands<0)
    return {legal:false,reason:'free-hands-unknown'};
  const grapplerId=String(grappler.id||grappler.name||'');
  const active=Array.isArray(options.activeGrapples)?options.activeGrapples:[];
  const occupied=active.filter(item=>{
    const holder=String(item?.grapplerId??item?.sourceId??'');
    return !holder||!grapplerId||holder===grapplerId;
  }).length;
  if(freeHands-occupied<1)return {legal:false,reason:'no-free-hand'};
  const distance=Number(options.distance);
  const reach=Number(options.reach);
  if(!Number.isFinite(distance)||distance<0||!Number.isFinite(reach)||reach<=0)
    return {legal:false,reason:'distance-or-reach-unknown'};
  if(distance>reach)return {legal:false,reason:'out-of-reach'};
  return {legal:true,reason:null,grapplerSize,targetSize,freeHandsRemaining:freeHands-occupied};
}
function sr29GrappleEscapeDC(grappler,options={}) {
  const score=Number(options.strengthScore??grappler?.stats?.STR??10);
  const mod=Number(options.strengthModifier??Math.floor((score-10)/2));
  const proficiency=Number(options.proficiencyBonus??grappler?.proficiencyBonus??0);
  return 8+(Number.isFinite(mod)?mod:0)+(Number.isFinite(proficiency)?proficiency:0);
}
function sr29StartGrapple(grappler,target,options={}) {
  if(options.attackHit!==true)return {started:false,reason:'grapple-attack-did-not-hit'};
  const eligibility=sr29GrappleEligibility(grappler,target,options);
  if(!eligibility.legal)return {started:false,...eligibility};
  const grapplerId=String(grappler.id||grappler.name||'');
  if(!grapplerId)return {started:false,reason:'missing-grappler-id'};
  const escapeDC=sr29GrappleEscapeDC(grappler,options);
  const save=options.targetSave;
  if(!save||!['STR','DEX'].includes(String(save.ability||'').toUpperCase()))
    return {started:false,reason:'target-save-required',escapeDC,saveAbilities:['STR','DEX']};
  const saveRoll=Number(save.roll),saveBonus=Number(save.bonus)||0;
  if(!Number.isInteger(saveRoll)||saveRoll<1||saveRoll>20)
    return {started:false,reason:'invalid-target-save-roll',escapeDC,ability:String(save.ability).toUpperCase()};
  const saveTotal=saveRoll+saveBonus;
  const saveSuccess=typeof save.success==='boolean'?save.success:saveTotal>=escapeDC;
  if(saveSuccess)
    return {started:false,reason:'target-saved',escapeDC,save:{ability:String(save.ability).toUpperCase(),roll:saveRoll,bonus:saveBonus,total:saveTotal,success:true}};
  const reach=Number(options.reach);
  const result=sr29Apply(target,'grappled','permanent',options.source||grappler.name||'Unarmed Strike',{
    grapplerId,sourceId:grapplerId,grappleRange:reach
  });
  if(!result.applied)return {started:false,reason:result.reason||'condition-not-applied'};
  // Reconciliation may normalize/replace condition objects; reacquire the
  // retained instance before writing metadata used by the later Escape action.
  const instanceId=result.instance.id;
  const instance=sr29Entries(target).find(item=>item.id===instanceId&&item.name==='grappled');
  if(!instance)return {started:false,reason:'grapple-instance-not-retained'};
  instance.escapeDC=escapeDC;
  instance.grapplerSize=eligibility.grapplerSize;
  instance.targetSize=eligibility.targetSize;
  instance.handSlot=options.handSlot===undefined?null:String(options.handSlot);
  return {started:true,instance,escapeDC,save:{ability:String(save.ability).toUpperCase(),roll:saveRoll,bonus:saveBonus,total:saveTotal,success:false}};
}
function sr29EscapeGrapple(target,options={}) {
  const item=sr29Entries(target).find(x=>x.name==='grappled'&&
    (options.instanceId===undefined||x.id===String(options.instanceId)));
  if(!item)return {escaped:false,reason:'not-grappled'};
  const ability=String(options.ability||'Athletics').trim().toLowerCase();
  if(ability!=='athletics'&&ability!=='acrobatics')return {escaped:false,reason:'invalid-escape-check'};
  const dc=Number(options.dc??item.escapeDC);
  const roll=Number(options.roll),bonus=Number(options.bonus)||0;
  if(!Number.isFinite(dc)||dc<1)return {escaped:false,reason:'missing-escape-dc'};
  if(!Number.isInteger(roll)||roll<1||roll>20)return {escaped:false,reason:'invalid-roll',dc,ability};
  const total=roll+bonus,success=typeof options.success==='boolean'?options.success:total>=dc;
  if(success)sr29ReleaseGrapple(target,{instanceId:item.id});
  return {escaped:success,success,total,dc,ability,roll,instanceId:item.id};
}
function sr29GrappleMovementCost(grappler,target,distance,options={}) {
  const feet=Number(distance);
  if(!Number.isFinite(feet)||feet<0)return {valid:false,reason:'invalid-distance'};
  const sizes=['tiny','small','medium','large','huge','gargantuan'];
  const holder=sizes.indexOf(String(options.grapplerSize??grappler?.size??'').toLowerCase());
  const held=sizes.indexOf(String(options.targetSize??target?.size??'').toLowerCase());
  if(holder<0||held<0)return {valid:false,reason:'unknown-size'};
  const exempt=held===0||held<=holder-2;
  return {valid:true,distance:feet,multiplier:exempt?1:2,movementCost:feet*(exempt?1:2),
    speedHalved:!exempt,exemptReason:exempt?(held===0?'tiny-target':'two-sizes-smaller'):null};
}
function sr29ReconcileCombatGrapples(snapshot=state) {
  if(!snapshot?.combat)return {count:0,released:[]};
  return sr29ReconcileGrapples(sr29CombatParticipants(snapshot));
}

function sr29Html(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  })[ch]);
}
function sr29UiTargets(snapshot=state) {
  const out=[];
  const add=(entry)=>{
    if(!entry?.actor||typeof entry.actor!=='object'||out.some(item=>item.actor===entry.actor))return;
    out.push(entry);
  };
  if(snapshot?.character)add({key:'player',label:'You · '+String(snapshot.character.name||'Player character'),actor:snapshot.character});
  if(snapshot?.combat?.mp){
    const localId=String(snapshot.character?.id||snapshot.character?.name||'');
    for(const player of snapshot.campaign?.multiplayer?.players||[]){
      const actor=player?.character;
      if(!actor||actor===snapshot.character)continue;
      const id=String(player.id||player.playerId||actor.id||actor.name||'');
      if(!id||id===localId||out.some(item=>item.key==='player:'+id))continue;
      add({key:'player:'+id,label:'Party · '+String(actor.name||player.name||'Player'),actor});
    }
  }
  for(const [index,companion] of (snapshot?.campaign?.companions||[]).entries()){
    if(!companion||typeof companion!=='object')continue;
    const actor=companion.character&&typeof companion.character==='object'?companion.character:companion;
    const id=String(companion.id||actor.id||'');
    const key='companion:'+(id||('index-'+index));
    add({key,label:'Companion · '+String(actor.name||companion.name||('Companion '+(index+1))),actor});
  }
  for(const [index,npc] of (snapshot?.campaign?.npcs||[]).entries()){
    if(!npc||typeof npc!=='object')continue;
    const actor=npc.character&&typeof npc.character==='object'?npc.character:npc;
    const id=String(npc.id||actor.id||'');
    const key='npc:'+(id||('index-'+index));
    add({key,label:'NPC · '+String(actor.name||npc.name||('NPC '+(index+1))),actor});
  }
  for(const [index,enemy] of (snapshot?.combat?.enemies||[]).entries()){
    if(!enemy||typeof enemy!=='object')continue;
    add({key:'enemy:'+index,label:'Enemy · '+String(enemy.name||('Enemy '+(index+1))),actor:enemy});
  }
  return out;
}
function sr29UiTarget(snapshot,key) {
  if(key==='player')return snapshot?.character||null;
  const partyMatch=String(key||'').match(/^player:(.+)$/);
  if(partyMatch&&snapshot?.combat?.mp){
    const player=(snapshot.campaign?.multiplayer?.players||[]).find(item=>String(item?.id||item?.playerId||item?.character?.id||item?.character?.name||'')===partyMatch[1]);
    return player?.character||null;
  }
  const companionMatch=String(key||'').match(/^companion:(.+)$/);
  if(companionMatch){
    const selector=companionMatch[1],indexMatch=selector.match(/^index-(\d+)$/);
    const companion=(snapshot?.campaign?.companions||[]).find((item,index)=>indexMatch?index===Number(indexMatch[1]):String(item?.id||item?.character?.id||'')===selector);
    return companion?.character&&typeof companion.character==='object'?companion.character:companion||null;
  }
  const npcMatch=String(key||'').match(/^npc:(.+)$/);
  if(npcMatch){
    const selector=npcMatch[1],indexMatch=selector.match(/^index-(\d+)$/);
    const npc=(snapshot?.campaign?.npcs||[]).find((item,index)=>indexMatch?index===Number(indexMatch[1]):String(item?.id||item?.character?.id||'')===selector);
    return npc?.character&&typeof npc.character==='object'?npc.character:npc||null;
  }
  const match=String(key||'').match(/^enemy:(\d+)$/);
  if(!match)return null;
  return snapshot?.combat?.enemies?.[Number(match[1])]||null;
}
function sr29ApplyUiCondition(snapshot,targetKey,name,rounds=1,permanent=false,source='',sourceId='',sourceVisible=false,grappleRange=5) {
  const target=sr29UiTarget(snapshot,targetKey),key=sr29Name(name);
  if(!target)return {applied:false,reason:'missing-target'};
  const count=Math.max(1,Math.floor(Number(rounds)||1));
  const origin=String(source||'').trim()||'Manual application';
  const id=String(sourceId||'').trim();
  const options={levels:Math.min(6,count)};
  if(id){options.sourceId=id;if(key==='grappled')options.grapplerId=id;}
  if(key==='frightened')options.sourceVisible=sourceVisible===true;
  if(key==='grappled')options.grappleRange=Math.max(5,Number(grappleRange)||5);
  return sr29Apply(target,key,key==='exhaustion'?1:(permanent?'permanent':Math.min(99,count)),origin,options);
}
function sr29RemoveUiCondition(snapshot,targetKey,name,instanceId) {
  const target=sr29UiTarget(snapshot,targetKey),key=sr29Name(name);
  if(!target)return {removed:0,reason:'missing-target'};
  if(key==='exhaustion')return sr29Remove(target,key,{levels:1});
  if(key==='grappled')return sr29ReleaseGrapple(target,{instanceId:String(instanceId||'')});
  return sr29Remove(target,key,{instanceId:String(instanceId||'')});
}
function sr29ResetUiLegendaryResistance(snapshot,targetKey){
  const target=sr29UiTarget(snapshot,targetKey);
  if(!target)return {reset:false,reason:'missing-target'};
  if(typeof sr25ResetLegendaryResistance!=='function')return {reset:false,reason:'service-unavailable'};
  return sr25ResetLegendaryResistance(target);
}
const SR29_HIT_DIE_BY_CLASS=Object.freeze({barbarian:12,fighter:10,paladin:10,ranger:10,bard:8,cleric:8,druid:8,monk:8,rogue:8,warlock:8,sorcerer:6,wizard:6});
function sr29HitDieClassName(value){
 const raw=String(value||'').trim().toLowerCase();
 return Object.keys(SR29_HIT_DIE_BY_CLASS).find(name=>raw.includes(name))||'';
}
function sr29HitDiceClassLevels(target){
 const out={};
 if(target?.classLevels&&typeof target.classLevels==='object'){
  for(const [name,value] of Object.entries(target.classLevels)){
   const key=sr29HitDieClassName(name),level=Math.max(0,Math.floor(Number(value)||0));
   if(key&&level>0)out[key]=(out[key]||0)+level;
  }
 }
 if(!Object.keys(out).length){
  const key=sr29HitDieClassName(target?.classId||target?.class||target?.className);
  const level=Math.max(0,Math.floor(Number(target?.level)||0));
  if(key&&level>0)out[key]=level;
 }
 return out;
}
function sr29HitDiceLedger(target){
 if(!target||typeof target!=='object')return null;
 const levels=sr29HitDiceClassLevels(target);
 let ledger=target._sr29HitDice;
 if(!ledger||typeof ledger!=='object'||ledger.version!==1||!ledger.byClass||typeof ledger.byClass!=='object'){
  ledger={version:1,byClass:{},createdAt:Date.now()};target._sr29HitDice=ledger;
 }
 for(const [name,total] of Object.entries(levels)){
  const prior=ledger.byClass[name]&&typeof ledger.byClass[name]==='object'?ledger.byClass[name]:{};
  const spent=Math.max(0,Math.min(total,Math.floor(Number(prior.spent)||0)));
  ledger.byClass[name]={size:SR29_HIT_DIE_BY_CLASS[name],total,spent};
 }
 for(const [name,pool] of Object.entries(ledger.byClass)){
  if(!levels[name]&&pool&&typeof pool==='object'){
   ledger.byClass[name]={size:Number(pool.size)||SR29_HIT_DIE_BY_CLASS[name]||0,total:0,spent:0};
  }
 }
 return ledger;
}
function sr29HitDiceStatus(target){
 const ledger=sr29HitDiceLedger(target);
 if(!ledger)return {available:false,pools:[],total:0,spent:0,remaining:0,unsupported:[]};
 const pools=Object.entries(ledger.byClass).map(([className,pool])=>({
  className,size:Number(pool.size)||0,total:Math.max(0,Number(pool.total)||0),
  spent:Math.max(0,Number(pool.spent)||0),remaining:Math.max(0,(Number(pool.total)||0)-(Number(pool.spent)||0))
 }));
 const unsupported=[];
 if(!Object.keys(sr29HitDiceClassLevels(target)).length)unsupported.push('A recognized class and recorded class level are required to determine Hit Dice.');
 const total=pools.reduce((sum,p)=>sum+p.total,0),spent=pools.reduce((sum,p)=>sum+p.spent,0);
 return {available:pools.some(p=>p.size>0&&p.remaining>0),pools,total,spent,remaining:total-spent,unsupported};
}
function sr29StartShortRest(target,clock=null){
 if(!target||typeof target!=='object')return {started:false,reason:'missing-character'};
 if(Number(target.hp)<=0||target.mpDead===true||target.dead===true)return {started:false,reason:'must-have-at-least-one-hit-point'};
 const status=sr29HitDiceStatus(target);
 target._sr29PendingShortRest={version:1,completed:true,startedAt:Date.now(),
  day:Number(clock?.day)||Number(state?.campaign?.sr18?.clock?.day)||Number(state?.campaign?.day)||1,
  minuteOfDay:Number(clock?.minuteOfDay)||Number(state?.campaign?.sr18?.clock?.minuteOfDay)||0,hitDiceSpent:0};
 return {started:true,status,pending:{...target._sr29PendingShortRest}};
}
function sr29SpendHitDie(target,className){
 const pending=target?._sr29PendingShortRest;
 if(!pending||pending.completed!==true)return {spent:false,reason:'no-completed-short-rest'};
 if(Number(target.hp)<=0||target.mpDead===true||target.dead===true)return {spent:false,reason:'must-have-at-least-one-hit-point'};
 const maxHp=Math.max(0,Number(target.maxHp??target.maxHP)||0),hp=Math.max(0,Number(target.hp)||0);
 if(!maxHp||hp>=maxHp)return {spent:false,reason:'already-at-maximum-hp'};
 const key=sr29HitDieClassName(className),ledger=sr29HitDiceLedger(target),pool=key&&ledger?.byClass?.[key];
 if(!pool||Number(pool.size)<=0)return {spent:false,reason:'unknown-hit-die-class'};
 if(Number(pool.spent)>=Number(pool.total))return {spent:false,reason:'no-hit-dice-remaining'};
 const roll=typeof die==='function'?Math.max(1,Math.floor(Number(die(Number(pool.size)))||1)):Math.floor(Math.random()*Number(pool.size))+1;
 const conScore=Number(target?.stats?.CON??target?.stats?.con??target?.abilityScores?.CON??target?.abilityScores?.con??10);
 const conMod=Math.floor((conScore-10)/2);
 const healing=Math.min(maxHp-hp,Math.max(1,roll+conMod));
 pool.spent=Math.min(Number(pool.total),Number(pool.spent)+1);
 target.hp=Math.min(maxHp,hp+healing);
 pending.hitDiceSpent=Math.max(0,Math.floor(Number(pending.hitDiceSpent)||0))+1;
 pending.lastSpend={className:key,size:Number(pool.size),roll,conMod,healing,at:Date.now()};
 if(typeof save==='function')save();
 return {spent:true,className:key,size:Number(pool.size),roll,conMod,healing,hp:Number(target.hp),maxHp,status:sr29HitDiceStatus(target)};
}
function sr29FinishShortRest(target){
 const pending=target?._sr29PendingShortRest;
 if(!pending||pending.completed!==true)return {finished:false,reason:'no-completed-short-rest'};
 const spent=Math.max(0,Math.floor(Number(pending.hitDiceSpent)||0));
 target._sr29LastShortRest={completedAt:Date.now(),day:pending.day,minuteOfDay:pending.minuteOfDay,hitDiceSpent:spent};
 delete target._sr29PendingShortRest;
 if(typeof save==='function')save();
 return {finished:true,hitDiceSpent:spent,status:sr29HitDiceStatus(target)};
}
function sr29ApplyLongRestRecovery(target){
 if(!target||typeof target!=='object'||Number(target.hp)<=0||target.mpDead===true||target.dead===true)return {recovered:false,reason:'must-have-at-least-one-hit-point'};
 const maxHp=Math.max(0,Number(target.maxHp??target.maxHP)||0),beforeHp=Math.max(0,Number(target.hp)||0);
 if(maxHp>0)target.hp=maxHp;
 const ledger=sr29HitDiceLedger(target);let recoveredHitDice=0;
 if(ledger)for(const pool of Object.values(ledger.byClass)){recoveredHitDice+=Math.max(0,Number(pool.spent)||0);pool.spent=0;}
 target._sr29RestLedger=target._sr29RestLedger&&typeof target._sr29RestLedger==='object'?target._sr29RestLedger:{version:1};
 const restClock=state?.campaign?.sr18?.clock||{};
 const restDay=Math.max(1,Number(restClock.day)||Number(state?.campaign?.day)||1);
 const restMinute=restClock.minuteOfDay!==undefined&&restClock.minuteOfDay!==null&&Number.isFinite(Number(restClock.minuteOfDay))?Math.max(0,Math.min(1439,Number(restClock.minuteOfDay))):((Math.max(1,Number(restClock.watch)||1)-1)*240);
 target._sr29RestLedger.lastLongRestWorldMinute=(restDay-1)*1440+restMinute;
 let exhaustionReduced=false;
 if(typeof sr29Has==='function'&&sr29Has(target,'exhaustion')){
  if(sr29ExhaustionLevel(target)>0){sr29Remove(target,'exhaustion',{levels:1});exhaustionReduced=true;}
 }else if(Number(target.exhaustion)>0){target.exhaustion=Math.max(0,Number(target.exhaustion)-1);exhaustionReduced=true;}
 delete target._sr29PendingShortRest;
 return {recovered:true,hpBefore:beforeHp,hpAfter:Number(target.hp)||0,recoveredHitDice,exhaustionReduced,status:sr29HitDiceStatus(target)};
}
function sr29HitDiceRestPanel(target=state?.character){
 if(!target)return '';
 const status=sr29HitDiceStatus(target),pending=target._sr29PendingShortRest;
 if(!pending||pending.completed!==true)return '<section class="shop-item" id="sr29-hit-dice-status"><strong>Hit Dice</strong><p class="smalltext muted">'+status.spent+' spent · '+status.remaining+' available of '+status.total+'</p></section>';
 const rows=status.pools.filter(pool=>pool.remaining>0&&pool.size>0).map(pool=>'<div class="item-row"><div><strong>'+sr29Html(pool.className[0].toUpperCase()+pool.className.slice(1))+' · d'+pool.size+'</strong><div class="tagline">'+pool.remaining+' of '+pool.total+' remaining</div></div><button class="btn small" type="button" data-sr29-hit-die="'+sr29Html(pool.className)+'">Spend 1 Hit Die</button></div>').join('');
 const issue=status.unsupported.length?'<p class="smalltext" role="alert">'+sr29Html(status.unsupported.join(' '))+'</p>':'';
 return '<section class="card" id="sr29-hit-dice-rest"><div class="eyebrow">Short Rest complete</div><h3>Spend Hit Dice</h3><p class="smalltext muted">Roll one Hit Die at a time, add your Constitution modifier, and regain at least 1 HP. You may stop when you are satisfied, then finish the rest.</p>'+rows+(rows?'':'<p class="smalltext muted">No Hit Dice are available to spend.</p>')+issue+'<button class="btn" type="button" data-sr29-finish-short-rest>Finish Short Rest</button></section>';
}
function sr29ConditionPanel(snapshot=state) {
  if(!snapshot?.character)return '';
  const targets=sr29UiTargets(snapshot);
  const targetOptions=targets.map(x=>'<option value="'+sr29Html(x.key)+'">'+sr29Html(x.label)+'</option>').join('');
  const conditionOptions=SR29_CONDITION_NAMES.map(name=>'<option value="'+sr29Html(name)+'">'+sr29Html(SR29_CONDITIONS[name].name)+'</option>').join('');
  const sections=targets.map(({key,label,actor})=>{
    const entries=sr29Entries(actor);
    const rows=entries.map(item=>{
      const title=SR29_CONDITIONS[item.name]?.name||item.name;
      const duration=item.permanent?'Permanent':String(item.rounds)+' round'+(Number(item.rounds)===1?'':'s');
      const grappleDetail=item.name==='grappled'?' · Grappler: '+sr29Html(item.grapplerId||item.sourceId||'unknown')+' · Reach: '+sr29Html(item.grappleRange||5)+' ft':'';
      const actionLabel=item.name==='grappled'?'Release grapple':'Remove';
      return '<div class="item-row"><div><strong>'+sr29Html(title)+'</strong><div class="tagline">'+sr29Html(item.source||'Unknown source')+' · '+duration+grappleDetail+'</div></div><button class="btn small" type="button" data-sr29-action="remove" data-sr29-target="'+sr29Html(key)+'" data-sr29-condition="'+sr29Html(item.name)+'" data-sr29-instance="'+sr29Html(item.id)+'">'+actionLabel+'</button></div>';
    }).join('');
    const levels=Math.max(0,Math.min(6,Math.floor(Number(actor.exhaustion)||0)));
    const exhaustion=levels?'<div class="item-row"><div><strong>Exhaustion · Level '+levels+'</strong><div class="tagline">Cumulative D20-test and Speed penalties</div></div><button class="btn small" type="button" data-sr29-action="remove" data-sr29-target="'+sr29Html(key)+'" data-sr29-condition="exhaustion">Reduce 1 level</button></div>':'';
    const lrStatus=typeof sr25LegendaryResistanceStatus==='function'?sr25LegendaryResistanceStatus(actor):null;
    const legendaryResistance=lrStatus?.maxUses>0?'<div class="item-row"><div><strong>Legendary Resistance · '+lrStatus.remainingUses+' / '+lrStatus.maxUses+' uses remaining</strong><div class="tagline">Mark this creature’s Long Rest here only after its rest is completed.</div></div><button class="btn small" type="button" data-sr29-action="reset-legendary-resistance" data-sr29-target="'+sr29Html(key)+'">Mark Long Rest completed</button></div>':'';
    return '<div class="shop-item"><strong>'+sr29Html(label)+'</strong>'+(rows||'')+exhaustion+legendaryResistance+(!rows&&!exhaustion&&!legendaryResistance?'<p class="muted smalltext">No active conditions or tracked limited defenses.</p>':'')+'</div>';
  }).join('');
  return sr29HitDiceRestPanel(snapshot.character)+'<section class="card" id="sr29-condition-panel"><div class="eyebrow">V29 · Condition management</div><h3>Conditions &amp; effects</h3><p class="muted smalltext">Manage conditions for your character, party, campaign companions and NPCs, and active enemies. Repeated conditions retain separate sources and durations; their effects do not stack. Limited defenses such as Legendary Resistance reset only after the specific creature completes a Long Rest.</p><div class="two-col"><div class="field"><label for="sr29-target">Target</label><select id="sr29-target">'+targetOptions+'</select></div><div class="field"><label for="sr29-condition">Condition</label><select id="sr29-condition">'+conditionOptions+'</select></div><div class="field"><label for="sr29-source">Source name</label><input id="sr29-source" maxlength="120" placeholder="Spell, creature, or effect"></div><div class="field"><label for="sr29-source-id">Source creature ID/name</label><input id="sr29-source-id" maxlength="120" placeholder="Needed for Charmed, Frightened, Grappled"></div><div class="field"><label for="sr29-rounds">Duration (rounds) / Exhaustion (levels)</label><input id="sr29-rounds" type="number" min="1" max="99" value="2"></div><div class="field"><label for="sr29-grapple-range">Grapple reach (feet; default 5)</label><input id="sr29-grapple-range" type="number" min="5" max="120" value="5"></div><div class="field"><label><input id="sr29-permanent" type="checkbox"> Permanent until removed</label><label><input id="sr29-source-visible" type="checkbox"> Frightened source is in line of sight</label></div></div><button class="btn" type="button" data-sr29-action="apply">Apply condition</button><div class="divider"></div>'+sections+'</section>';
}
if(typeof adventurePage==='function') {
  const sr29AdventurePageBase=adventurePage;
  adventurePage=function(){return sr29AdventurePageBase()+sr29ConditionPanel();};
}
if(typeof app!=='undefined'&&app?.addEventListener) {
  app.addEventListener('click',function(event) {
    const hitDieButton=event.target?.closest?.('[data-sr29-hit-die]');
    const finishShortRest=event.target?.closest?.('[data-sr29-finish-short-rest]');
    if(hitDieButton){
      event.preventDefault();event.stopImmediatePropagation();
      const result=sr29SpendHitDie(state?.character,hitDieButton.dataset.sr29HitDie);
      if(!result.spent){if(typeof toast==='function')toast('Hit Die could not be spent: '+result.reason);return;}
      if(typeof render==='function')render();
      if(typeof toast==='function')toast('Spent d'+result.size+': rolled '+result.roll+' plus Constitution ('+result.conMod+') for '+result.healing+' HP.');
      return;
    }
    if(finishShortRest){
      event.preventDefault();event.stopImmediatePropagation();
      const result=sr29FinishShortRest(state?.character);
      if(result.finished){if(typeof render==='function')render();if(typeof toast==='function')toast('Short Rest complete.');}
      return;
    }
    const button=event.target?.closest?.('[data-sr29-action]');
    if(!button)return;
    const action=button.dataset.sr29Action;
    if(action==='apply') {
      const value=id=>document.getElementById(id)?.value;
      const checked=id=>document.getElementById(id)?.checked===true;
      const result=sr29ApplyUiCondition(state,value('sr29-target')||'player',value('sr29-condition'),
        value('sr29-rounds'),checked('sr29-permanent'),value('sr29-source'),value('sr29-source-id'),checked('sr29-source-visible'),value('sr29-grapple-range'));
      if(!result.applied) {
        if(typeof toast==='function')toast(result.immune?'That creature is immune to this condition.':'Could not apply the selected condition.');
        return;
      }
      if(typeof save==='function')save();
      if(typeof render==='function')render();
      if(typeof toast==='function')toast('Condition applied.');
      return;
    }
    if(action==='remove') {
      sr29RemoveUiCondition(state,button.dataset.sr29Target,button.dataset.sr29Condition,button.dataset.sr29Instance);
      if(typeof save==='function')save();
      if(typeof render==='function')render();
      if(typeof toast==='function')toast('Condition updated.');
      return;
    }
    if(action==='reset-legendary-resistance') {
      const result=sr29ResetUiLegendaryResistance(state,button.dataset.sr29Target);
      if(!result.reset){if(typeof toast==='function')toast('Could not reset this creature’s Legendary Resistance.');return;}
      if(typeof save==='function')save();
      if(typeof render==='function')render();
      if(typeof toast==='function')toast('Legendary Resistance reset after the recorded Long Rest.');
    }
  },true);
}

// Compatibility adapters route legacy V5–V11 entry points through one engine.
if(typeof sr7ConditionName==='function')sr7ConditionName=function(x){return sr29Name(x);};
if(typeof sr7HasCondition==='function')sr7HasCondition=function(t,n){return sr29Has(t,n);};
if(typeof sr7ApplyCondition==='function')sr7ApplyCondition=function(t,n,rounds=1,source='effect'){return sr29Apply(t,n,rounds,source);};
if(typeof sr7ExpireConditions==='function')sr7ExpireConditions=function(t){return sr29Tick(t);};
if(typeof sr5ApplyCondition==='function')sr5ApplyCondition=function(t,n,duration=1){return sr29Apply(t,n,duration,'legacy sr5 effect');};
if(typeof sr5HasCondition==='function')sr5HasCondition=function(t,n){return sr29Has(t,n);};
if(typeof sr6Apply==='function')sr6Apply=function(t,n,rounds=1){return sr29Apply(t,n,rounds,'legacy sr6 effect');};
if(typeof sr6Has==='function')sr6Has=function(t,n){return sr29Has(t,n);};
if(typeof sr6Expire==='function')sr6Expire=function(t){return sr29Tick(t);};
if(typeof sr11Names==='function')sr11Names=function(list){return (list||[]).flatMap(x=>{const n=sr29Name(x);return n?[n]:[];}).filter((x,i,a)=>a.indexOf(x)===i);};
if(typeof sr11Has==='function')sr11Has=function(t,n){return sr29Has(t,n);};
if(typeof sr11Add==='function')sr11Add=function(t,n,duration=1,source='combat'){return sr29Apply(t,n,duration,source);};
if(typeof sr11Tick==='function')sr11Tick=function(t){return sr29Tick(t,{phase:'round',cycle:Number(state?.combat?.round)||sr29CurrentCycle()});};

// 2024 Exhaustion is a per-level D20 penalty and Speed reduction, not Disadvantage.
if(typeof skillBonus==='function'){
  const sr29PriorSkillBonus=skillBonus;
  skillBonus=function(skill){
    const c=state?.character,exhaustion=Math.max(0,Math.min(6,Math.floor(Number(c?.exhaustion)||0)));
    return sr29PriorSkillBonus(skill)-2*exhaustion;
  };
}
if(typeof sr7SkillCheck==='function'){
  sr7SkillCheck=function(skill,dc,context=''){
    const c=state?.character,mode=sr29SkillMode(c,skill,{});
    const finalDC=Math.max(5,Math.min(30,Number(dc)+sr7DifficultyShift()));
    if(mode==='auto-fail'){
      log((context||skill)+': the required sense is unavailable; the check automatically fails.','badlog');
      return {ok:false,d:null,total:null,bonus:skillBonus(skill),dc:finalDC,mode:'auto-fail'};
    }
    const bonus=skillBonus(skill),r=sr7RollD20(mode),total=r+bonus,ok=total>=finalDC;
    log((context||skill)+': d20 '+r+(mode==='disadvantage'?' (disadvantage)':'')+' + '+bonus+' = '+total+' vs DC '+finalDC+' — '+(ok?'SUCCESS':'FAILURE')+'.',ok?'goodlog':'badlog');
    return {ok,d:r,total,bonus,dc:finalDC,mode};
  };
  skillCheck=sr7SkillCheck;
}
if(typeof sr7AttackMode==='function'){
  sr7AttackMode=function(attacker,target){
    const distance=Number(target?.distance??attacker?.distance??5);
    const mode=sr29AttackState(attacker,target,{melee:distance<=5,distance});
    let adv=mode.advantage,dis=mode.disadvantage;
    if(attacker===state?.character){
      if(attacker.vexTarget===target?.name&&attacker.vexAdvantage)adv=true;
      if(attacker.hidden)adv=true;
      if(sr29Has(target,'marked'))adv=true;
    }else{
      if(attacker.vexed)adv=true;
      if(attacker.sapRounds>0)dis=true;
    }
    return adv===dis?'normal':adv?'advantage':'disadvantage';
  };
}

function sr29CanSeeInvisible(creature) {
  const senses=creature?.senses||{};
  return creature?.canSeeInvisible===true||creature?.seeInvisible===true||creature?.trueSight===true||
    Number(senses.truesight||senses.blindsight||0)>0;
}
function sr29AttackDistance(actor,target,melee=false) {
  for(const value of [target?.distance,actor?.distance])if(value!==null&&value!==undefined&&value!==''&&Number.isFinite(Number(value)))return Number(value);
  let actorPos=actor?.pos||null,targetPos=target?.pos||null;
  const players=state?.campaign?.multiplayer?.players||[];
  const actorOwner=players.find(p=>p.character===actor),targetOwner=players.find(p=>p.character===target);
  if(actorOwner)actorPos=state?.combat?.mp?.heroPositions?.[actorOwner.id]||actorPos||(typeof sr12PlayerPos==='function'?sr12PlayerPos(actorOwner.id):null);
  else if(actor===state?.character)actorPos=state?.combat?.heroPos||actorPos;
  if(targetOwner)targetPos=state?.combat?.mp?.heroPositions?.[targetOwner.id]||targetPos||(typeof sr12PlayerPos==='function'?sr12PlayerPos(targetOwner.id):null);
  else if(target===state?.character)targetPos=state?.combat?.heroPos||targetPos;
  if(actorPos&&targetPos&&typeof sr12Distance==='function')return sr12Distance(actorPos,targetPos);
  return melee?5:Infinity;
}
if(typeof sr11RollAttack==='function'){
  const sr29PriorRollAttack=sr11RollAttack;
  sr11RollAttack=function(base,actor,target,melee=false){
    const exhaustion=Math.max(0,Math.min(6,Math.floor(Number(actor?.exhaustion)||0)));
    const originalActorConditions=Array.isArray(actor?.conditions)?actor.conditions.slice():null;
    const originalTargetConditions=Array.isArray(target?.conditions)?target.conditions.slice():null;
    const actorHadConditions=Array.isArray(actor?.conditions),targetHadConditions=Array.isArray(target?.conditions);
    const originalActorInvisible=actor?.invisible,originalTargetInvisible=target?.invisible;
    const temporarilyAdd=(creature,name)=>{
      if(!creature)return;
      if(!Array.isArray(creature.conditions))creature.conditions=[];
      if(!creature.conditions.some(x=>sr29Name(x)===name))creature.conditions.push(name);
    };
    const temporarilyRemove=(creature,name)=>{
      if(creature&&Array.isArray(creature.conditions))creature.conditions=creature.conditions.filter(x=>sr29Name(x)!==name);
    };
    const distance=sr29AttackDistance(actor,target,melee);
    const targetCanSeeActor=sr29CanSeeInvisible(target);
    const actorCanSeeTarget=sr29CanSeeInvisible(actor);
    const targetIsProne=sr29Has(target,'prone');
    const targetIsInvisible=sr29Has(target,'invisible')||target?.invisible===true;
    const actorIsInvisible=sr29Has(actor,'invisible')||actor?.invisible===true;
    try{
      // Project only condition modifiers missing from legacy wrappers; do not replace
      // the older Dodge, Vex, outline, resource, or spell-effect layers.
      if(sr29Has(actor,'frightened')&&sr29FrightSourceVisible(actor,{}))temporarilyAdd(actor,'poisoned');
      if(actor?.resurrectionCasterTax===true)temporarilyAdd(actor,'poisoned');
      // Grappled does not modify attack rolls; only its Speed/release rules apply.
      if(sr29Has(target,'petrified'))temporarilyAdd(target,'restrained');
      if(targetIsProne){
        temporarilyRemove(target,'prone');
        if(distance<=5)temporarilyAdd(target,'stunned');
        else temporarilyAdd(actor,'poisoned');
      }
      if(targetIsInvisible&&actorCanSeeTarget){
        temporarilyRemove(target,'invisible');
        if(target)target.invisible=false;
      }
      if(actorIsInvisible&&targetCanSeeActor){
        temporarilyRemove(actor,'invisible');
        if(actor)actor.invisible=false;
      }
      if(actor?.hidden===true&&actor&&!targetCanSeeActor)actor.invisible=true;
      return sr29PriorRollAttack(Number(base||0)-2*exhaustion,actor,target,melee);
    }finally{
      if(actorHadConditions)actor.conditions=originalActorConditions;else if(actor&&Object.prototype.hasOwnProperty.call(actor,'conditions'))delete actor.conditions;
      if(targetHadConditions)target.conditions=originalTargetConditions;else if(target&&Object.prototype.hasOwnProperty.call(target,'conditions'))delete target.conditions;
      if(actor){if(originalActorInvisible===undefined)delete actor.invisible;else actor.invisible=originalActorInvisible;}
      if(target){if(originalTargetInvisible===undefined)delete target.invisible;else target.invisible=originalTargetInvisible;}
    }
  };
}
if(typeof sr25ResolveCreatureSavingThrow==='function'){
  const sr29PriorCreatureSave=sr25ResolveCreatureSavingThrow;
  sr25ResolveCreatureSavingThrow=function(target,ability,rolls,modifier,dc,options={}){
    const forced=sr29AutoFailSave(target,ability);
    const exhaustion=Math.max(0,Math.min(6,Math.floor(Number(target?.exhaustion)||0)));
    const effectiveOptions={...options};
    let effectiveRolls=Array.isArray(rolls)?rolls.slice():(rolls==null?[]:[Number(rolls)]);
    if(String(ability||'').toUpperCase()==='DEX'&&sr29Has(target,'restrained')){
      const hasAdvantage=effectiveOptions.advantage===true;
      const hasDisadvantage=effectiveOptions.disadvantage===true;
      if(hasAdvantage){
        // Restrained imposes Disadvantage: it cancels any existing Advantage.
        effectiveOptions.advantage=false;
        effectiveOptions.disadvantage=false;
        if(effectiveRolls.length>1)effectiveRolls=[effectiveRolls[0]];
      }else{
        effectiveOptions.advantage=false;
        effectiveOptions.disadvantage=true;
        if(effectiveRolls.length===1)effectiveRolls.push(Math.floor(Math.random()*20)+1);
      }
    }
    return sr29PriorCreatureSave(target,ability,effectiveRolls,Number(modifier||0)-2*exhaustion,dc,{...effectiveOptions,autoFail:!!options.autoFail||forced});
  };
  if(globalThis.__SR25_TEST)globalThis.__SR25_TEST.resolveCreatureSavingThrow=sr25ResolveCreatureSavingThrow;
}
if(typeof sr7EnemyTurn==='function'){
  const sr29PriorEnemyTurn=sr7EnemyTurn;
  sr7EnemyTurn=function(...args){
    SR29_COMBAT_CYCLE=Math.max(SR29_COMBAT_CYCLE,Number(state?.combat?.round)||0)+1;
    const previous=SR29_PHASE;SR29_PHASE='enemy';
    try{return sr29PriorEnemyTurn.apply(this,args);}finally{SR29_PHASE=previous;sr29ReconcileCombatGrapples();}
  };
  if(globalThis.__SR7_TEST)globalThis.__SR7_TEST.enemyTurn=sr7EnemyTurn;
}
if(typeof playerAttack==='function'){
  const sr29PriorPlayerAttack=playerAttack;
  playerAttack=function(...args){
    if(!sr29CanAct(state?.character,'action')){toast('You cannot attack while incapacitated.');return false;}
    const target=typeof targetEnemy==='function'?targetEnemy():null;
    if(sr29CannotHarm(state?.character,target)){toast('The Charmed condition prevents you from harming its source.');return false;}
    return sr29PriorPlayerAttack.apply(this,args);
  };
}
if(typeof sr11HeroAttack==='function'){
  const sr29PriorHeroAttack=sr11HeroAttack;
  sr11HeroAttack=function(...args){
    if(!sr29CanAct(state?.character,'action')){toast('You cannot attack while incapacitated.');return false;}
    const target=typeof targetEnemy==='function'?targetEnemy():null;
    if(sr29CannotHarm(state?.character,target)){toast('The Charmed condition prevents you from harming its source.');return false;}
    return sr29PriorHeroAttack.apply(this,args);
  };
}
if(typeof sr7CastSpell==='function'){
  const sr29PriorCast7=sr7CastSpell;
  sr7CastSpell=function(...args){
    if(!sr29CanAct(state?.character,'action')){toast('You cannot cast while incapacitated.');return false;}
    return sr29PriorCast7.apply(this,args);
  };
}
if(typeof castSpell==='function'){
  const sr29PriorCurrentCast=castSpell;
  castSpell=function(...args){
    if(!sr29CanAct(state?.character,'action')){toast('You cannot cast while incapacitated.');return false;}
    return sr29PriorCurrentCast.apply(this,args);
  };
}
if(typeof sr7Move==='function'){
  const sr29PriorMove=sr7Move;
  sr7Move=function(...args){
    if(!sr29CanMove(state?.character)){toast('Your current condition sets your Speed to 0.');return false;}
    const target=typeof targetEnemy==='function'?targetEnemy():null;
    if(args[0]==='closer'&&!sr29CanMoveToward(state?.character,target)){toast('The Frightened condition prevents you from willingly moving closer to its source.');return false;}
    const before=Number(state?.character?.movementSpent)||0;
    const result=sr29PriorMove.apply(this,args);
    if((Number(state?.character?.movementSpent)||0)>before&&sr29Has(state?.character,'prone'))sr29Remove(state.character,'prone');
    sr29ReconcileCombatGrapples();
    return result;
  };
}
if(typeof sr10ResetHeroTurn==='function'){
  const sr29PriorResetHeroTurn=sr10ResetHeroTurn;
  sr10ResetHeroTurn=function(...args){
    const result=sr29PriorResetHeroTurn.apply(this,args),hero=state?.character;
    if(hero)hero.movement=sr29EffectiveSpeed(hero);
    return result;
  };
}
if(typeof sr12BeginHeroTurn==='function'){
  const sr29PriorBeginHeroTurn=sr12BeginHeroTurn;
  sr12BeginHeroTurn=function(player,...args){
    const result=sr29PriorBeginHeroTurn.call(this,player,...args),hero=player?.character;
    if(hero)hero.movement=sr29EffectiveSpeed(hero);
    return result;
  };
}
if(typeof sr137CunningAction==='function'){
  const sr29PriorCunningAction=sr137CunningAction;
  sr137CunningAction=function(player,mode,...args){
    const character=player?.character,originalSpeed=character?.speed;
    if(character&&String(mode||'').toLowerCase()==='dash')character.speed=sr29EffectiveSpeed(character);
    try{return sr29PriorCunningAction.call(this,player,mode,...args);}
    finally{if(character){if(originalSpeed===undefined)delete character.speed;else character.speed=originalSpeed;}}
  };
}
if(typeof sr10EnemyMove==='function'){
  const sr29PriorEnemyMove=sr10EnemyMove;
  sr10EnemyMove=function(actor,...args){
    if(!sr29CanMove(actor))return false;
    const goal=state?.combat?.heroPos;
    if(goal&&actor?.pos&&sr29FrightenedMovementBlocked(actor,actor.pos,goal,state)){
      log((actor.name||'The creature')+' cannot willingly move closer to the visible source of its Fear.','muted');return false;
    }
    const base=Number(actor?.baseSpeed||actor?.speed||30),exhaustion=Math.max(0,Math.min(6,Math.floor(Number(actor?.exhaustion)||0)));
    const otherSpeedPenalty=Math.max(0,Number(actor?.speedPenalty)||0);
    actor.speed=Math.max(0,base-5*exhaustion-otherSpeedPenalty);
    const result=sr29PriorEnemyMove.call(this,actor,...args);
    sr29ReconcileCombatGrapples();
    return result;
  };
}
if(typeof sr12EnemyStep==='function'){
  const sr29PriorEnemyStep=sr12EnemyStep;
  sr12EnemyStep=function(...args){
    const actor=args[0],goal=args[1];
    if(actor){
      const base=Number(actor.baseSpeed||actor.speed||30),exhaustion=Math.max(0,Math.min(6,Math.floor(Number(actor.exhaustion)||0)));
      actor.speed=Math.max(0,base-5*exhaustion-Math.max(0,Number(actor.speedPenalty)||0));
    }
    if(actor?.pos&&goal&&sr29FrightenedMovementBlocked(actor,actor.pos,goal,state)){
      log((actor.name||'The creature')+' cannot willingly move closer to the visible source of its Fear.','muted');return false;
    }
    const result=sr29PriorEnemyStep.apply(this,args);
    sr29ReconcileCombatGrapples();
    return result;
  };
}
if(typeof sr18ResolveMonsterAction==='function'){
  const sr29PriorResolveMonsterAction=sr18ResolveMonsterAction;
  sr18ResolveMonsterAction=function(...args){
    const result=sr29PriorResolveMonsterAction.apply(this,args);
    sr29ReconcileCombatGrapples();
    return result;
  };
}
if(typeof sr10EnemyAttack==='function'){
  const sr29PriorEnemyAttack=sr10EnemyAttack;
  sr10EnemyAttack=function(actor,...args){if(!sr29CanAct(actor,'action'))return false;return sr29PriorEnemyAttack.call(this,actor,...args);};
}
if(typeof sr10EnemyTurn==='function'){
  const sr29PriorEnemyTurn10=sr10EnemyTurn;
  sr10EnemyTurn=function(entry,...args){const actor=state?.combat?.enemies?.[entry?.index];if(actor&&!sr29CanAct(actor,'action'))return false;return sr29PriorEnemyTurn10.call(this,entry,...args);};
}

/*
 * The Director's SR21 action form is the primary ability-check path. Route it
 * through the same condition rules as the legacy skill-check adapter.
 */
function sr29CanonicalAbilityCheck(target,skill,dc,options={},fatiguePenalty=0) {
  const opts={...(options||{})},mode=sr29SkillMode(target,skill,opts);
  if(mode==='disadvantage')opts.disadvantage=true;
  const advantage=!!opts.advantage&&!opts.disadvantage;
  const disadvantage=!!opts.disadvantage&&!opts.advantage;
  const fallback=typeof sr21SkillBonus==='function'?sr21SkillBonus(target,skill):{total:0};
  const exhaustion=Math.max(0,Math.min(6,Math.floor(Number(target?.exhaustion)||0)));
  const bonus=Number.isFinite(Number(opts.bonusOverride))?Number(opts.bonusOverride):(Number(fallback?.total)||0);
  if(mode==='auto-fail')return {
    roll:null,first:null,second:null,advantage:false,disadvantage:false,
    bonus:bonus-2*exhaustion,total:null,success:false,skill,dc,
    check:null,d20:null,autoFail:true
  };
  const rollMode=advantage?'advantage':disadvantage?'disadvantage':'normal';
  let rollCheck=null;
  if(typeof sr14AbilityCheck==='function') {
    const rollFn=()=>sr14AbilityCheck(target,skill,dc,{mode:rollMode});
    rollCheck=typeof sr21RandomForRolls==='function'?sr21RandomForRolls(opts,rollFn):rollFn();
  }
  const first=Number(opts.roll??rollCheck?.rolls?.[0]??rollCheck?.roll??rollCheck?.r1??rollCheck?.r??Math.floor(Math.random()*20)+1);
  const second=(advantage||disadvantage)?Number(opts.secondRoll??rollCheck?.rolls?.[1]??rollCheck?.r2??first):null;
  const selected=second===null?first:(advantage?Math.max(first,second):Math.min(first,second));
  const effectiveBonus=bonus-2*exhaustion;
  const resolved=typeof sr25ResolveAbilityCheck==='function'
    ?sr25ResolveAbilityCheck([selected],effectiveBonus+Number(fatiguePenalty||0),dc)
    :{die:selected,total:selected+effectiveBonus+Number(fatiguePenalty||0),success:selected+effectiveBonus+Number(fatiguePenalty||0)>=dc};
  return {roll:resolved.die,first,second,advantage,disadvantage,bonus:effectiveBonus,total:resolved.total,
    success:resolved.success,skill,dc,check:rollCheck,d20:resolved,autoFail:false};
}
if(typeof sr21CanonicalCheck==='function') {
  sr21CanonicalCheck=sr29CanonicalAbilityCheck;
  if(globalThis.__SR21_TEST)globalThis.__SR21_TEST.canonicalCheck=sr21CanonicalCheck;
}
if(typeof sr21ResolvePlayerAction==='function') {
  const sr29PriorResolvePlayerAction=sr21ResolvePlayerAction;
  sr21ResolvePlayerAction=function(text,options={}) {
    const action=String(text||''),effective={...(options||{})};
    const socialMode=SR20_MODES.includes(effective.mode)&&effective.mode!=='auto'?effective.mode:sr21InferMode(action);
    if(socialMode==='social'&&typeof sr20FindNPC==='function'){
      const socialTarget=sr20FindNPC(effective.target,action);
      if(sr29SocialCheckAdvantage(state?.character,socialTarget))effective.advantage=true;
    }
    if(effective.requiresSight!==true&&/\b(look|see|watch|visually|read|inspect|observe|spot|identify|discern)\b/i.test(action))effective.requiresSight=true;
    if(effective.requiresHearing!==true&&/\b(listen|hear|hearing|sound|overhear|eavesdrop)\b/i.test(action))effective.requiresHearing=true;
    const result=sr29PriorResolvePlayerAction(text,effective);
    let decision=null;try{if(typeof sr18ImprovisationDecision==='function')decision=sr18ImprovisationDecision(action);}catch(error){}
    const mode=SR20_MODES.includes(effective.mode)&&effective.mode!=='auto'?effective.mode:sr21InferMode(action);
    const skill=sr21SkillFor(mode,action,decision,effective.skill);
    const checkMode=sr29SkillMode(state?.character,skill,effective);
    if(checkMode==='auto-fail'&&result) {
      result.autoFail=true;
      result.narrative='The required sense is unavailable; the check automatically fails. No die roll can overcome this condition.';
      if(Array.isArray(state?.log)&&state.log.length)state.log[state.log.length-1].msg=result.narrative;
      if(typeof save==='function')save();
    }
    return result;
  };
  if(globalThis.__SR21_TEST)globalThis.__SR21_TEST.resolve=sr21ResolvePlayerAction;
}
if(typeof sr133HeroSave==='function') {
  const sr29PriorHeroSave=sr133HeroSave;
  sr133HeroSave=function(target,ability,player,attacker) {
    const result=sr29PriorHeroSave(target,ability,player,attacker);
    const exhaustion=Math.max(0,Math.min(6,Math.floor(Number(target?.exhaustion)||0)));
    const forced=sr29AutoFailSave(target,ability);
    const bonus=Number(result?.bonus||0)-2*exhaustion;
    const autoFail=!!result?.autoFail||forced;
    const total=autoFail?-Infinity:Number(result?.selected)+bonus+Number(result?.cover||0);
    return {...result,bonus,autoFail,total,success:!autoFail&&total>=Number(result?.dc||0)};
  };
}
if(typeof sr12ApplyDamage==='function') {
  const sr29PriorEnemyDamage=sr12ApplyDamage;
  sr12ApplyDamage=function(enemy,amount,type='physical',...args) {
    if(!enemy||!sr29Has(enemy,'petrified'))return sr29PriorEnemyDamage.call(this,enemy,amount,type,...args);
    const original=Array.isArray(enemy.resistances)?enemy.resistances:null;
    const resistances=original?original.slice():[];
    if(!resistances.some(x=>String(x).toLowerCase()==='all'))resistances.push('all');
    enemy.resistances=resistances;
    try{return sr29PriorEnemyDamage.call(this,enemy,amount,type,...args);}
    finally{if(original)enemy.resistances=original;else delete enemy.resistances;}
  };
  if(globalThis.__SR29_TEST)globalThis.__SR29_TEST.applyEnemyDamage=sr12ApplyDamage;
}
function sr29DamageMultiplier(target,type) {
  if(!target||!sr29Has(target,'petrified'))return typeof sr14DamageMultiplier==='function'?sr14DamageMultiplier(target,type):1;
  const resistances=Array.isArray(target.resistances)?target.resistances.slice():[];
  if(!resistances.some(x=>String(x).toLowerCase()==='all'))resistances.push('all');
  const effective={...target,resistances};
  return typeof sr14DamageMultiplier==='function'?sr14DamageMultiplier(effective,type):0.5;
}
if(typeof sr18MonsterApplyDamage==='function') {
  const sr29PriorMonsterDamage=sr18MonsterApplyDamage;
  sr18MonsterApplyDamage=function(target,amount,type,enemy) {
    const character=target?.player?.character;
    if(!state?.combat?.mp||!sr29Has(character,'petrified'))return sr29PriorMonsterDamage(target,amount,type,enemy);
    const original=Array.isArray(character.resistances)?character.resistances:null;
    const resistances=original?original.slice():[];
    if(!resistances.some(x=>String(x).toLowerCase()==='all'))resistances.push('all');
    character.resistances=resistances;
    try{return sr29PriorMonsterDamage(target,amount,type,enemy);}
    finally{if(original)character.resistances=original;else delete character.resistances;}
  };
}

globalThis.__SR29_TEST={
  version:SR29_VERSION,schema:SR29_SCHEMA,names:SR29_CONDITION_NAMES.slice(),registry:SR29_CONDITIONS,endRepeatSaveConcentration:sr29EndRepeatSaveConcentration,
  normalizeName:sr29Name,entries:sr29Entries,has:sr29Has,apply:sr29Apply,remove:sr29Remove,tick:sr29Tick,processRepeatSaves:sr29ProcessRepeatSaves,resolveRepeatSave:sr29ResolveRepeatSave,nextDamageEventKey:sr29NextDamageEventKey,
  namesFor:sr29Names,status:sr29Status,isImmune:sr29IsImmune,changeExhaustion:sr29ChangeExhaustion,
  longRestExhaustion:sr29LongRestExhaustion,autoFailSave:sr29AutoFailSave,attackState:sr29AttackState,
  skillMode:sr29SkillMode,criticalOnHit:sr29CriticalOnHit,canAct:sr29CanAct,canMove:sr29CanMove,
  canMoveToward:sr29CanMoveToward,frightenedSourceVisible:sr29FrightSourceVisible,frightenedMovementBlocked:sr29FrightenedMovementBlocked,cannotHarm:sr29CannotHarm,socialCheckAdvantage:sr29SocialCheckAdvantage,
  conditionPanel:sr29ConditionPanel,uiTargets:sr29UiTargets,resolveUiTarget:sr29UiTarget,resetUiLegendaryResistance:sr29ResetUiLegendaryResistance,hitDiceStatus:sr29HitDiceStatus,startShortRest:sr29StartShortRest,spendHitDie:sr29SpendHitDie,finishShortRest:sr29FinishShortRest,applyLongRestRecovery:sr29ApplyLongRestRecovery,hitDiceRestPanel:sr29HitDiceRestPanel,hitDiceStatus:sr29HitDiceStatus,startShortRest:sr29StartShortRest,spendHitDie:sr29SpendHitDie,finishShortRest:sr29FinishShortRest,applyLongRestRecovery:sr29ApplyLongRestRecovery,hitDiceRestPanel:sr29HitDiceRestPanel,
  canonicalAbilityCheck:sr29CanonicalAbilityCheck,heroSave:typeof sr133HeroSave==='function'?sr133HeroSave:null,
  damageMultiplier:sr29DamageMultiplier,applyEnemyDamage:typeof sr12ApplyDamage==='function'?sr12ApplyDamage:null,
  applyMonsterDamage:typeof sr18MonsterApplyDamage==='function'?sr18MonsterApplyDamage:null,
  attackRoll:typeof sr11RollAttack==='function'?sr11RollAttack:null,
  canSeeInvisible:sr29CanSeeInvisible,
  applyUiCondition:sr29ApplyUiCondition,removeUiCondition:sr29RemoveUiCondition,
  currentPhase:()=>({phase:SR29_PHASE,cycle:SR29_COMBAT_CYCLE}),
  canUseAction:sr29CanAct,
  grappleEligibility:sr29GrappleEligibility,
  startGrapple:sr29StartGrapple,grappleEscapeDC:sr29GrappleEscapeDC,escapeGrapple:sr29EscapeGrapple,grappleMovementCost:sr29GrappleMovementCost,
  releaseGrapple:sr29ReleaseGrapple,reconcileGrapples:sr29ReconcileGrapples,
  combatParticipants:sr29CombatParticipants,reconcileCombatGrapples:sr29ReconcileCombatGrapples
};
