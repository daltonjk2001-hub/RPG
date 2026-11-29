/* SOLO REALMS V34 — typed command migration for live gameplay mutation paths.
 * V33 owns the transaction lifecycle. V34 upgrades compatibility metadata into
 * command-specific preconditions and brings direct mutators into the same contract.
 */
const SR34_VERSION='34.0.0';
/* V17 defines the class-resource reset service as sr134RefreshResources while
 * its Short/Long Rest handlers call sr15RefreshResources. Keep one canonical
 * implementation and bridge the historical call-site name before those handlers run. */
var sr15RefreshResources = typeof sr15RefreshResources==='function'
 ? sr15RefreshResources
 : (typeof sr134RefreshResources==='function' ? sr134RefreshResources : undefined);
const SR34_EXTENDED_COMMANDS=Object.freeze([
 'healing.apply','death_save.resolve','rest.complete'
]);
const SR34_DAMAGE_TYPES=new Set([
 'acid','bludgeoning','cold','fire','force','lightning','necrotic','piercing',
 'poison','psychic','radiant','slashing','thunder','physical','untyped'
]);
const SR34_FEATURE_COSTS=Object.freeze({
 rage:{action:'bonusaction',resource:'rageUses'},
 inspiration:{action:'bonusaction',resource:'inspiration'},
 divineSpark:{action:'action',resource:'channel'},
 wildShape:{action:'bonusaction',resource:'wildShapeUses'},
 secondWind:{action:'bonusaction',resource:'secondWind'},
 actionSurge:{action:'free',resource:'actionSurge'},
 flurry:{action:'bonusaction',resource:'focus'},
 layOnHands:{action:'bonusaction',resource:'layOnHands'},
 huntersMark:{action:'bonusaction',resource:null},
 innateSorcery:{action:'bonusaction',resource:'innateSorcery'},
 stepOfWind:{action:'bonusaction',resource:'focus'},
 cuttingWords:{action:'reaction',resource:'inspiration'}
});
function sr34Record(value){return !!value&&typeof value==='object'&&!Array.isArray(value);}
function sr34Character(value){
 if(value?.character&&sr34Record(value.character))return value.character;
 if(value?.player?.character&&sr34Record(value.player.character))return value.player.character;
 return value;
}
function sr34EntityId(value){return typeof sr33EntityKey==='function'?sr33EntityKey(value):String(value?.id??value?.characterId??value?.name??'');}
function sr34Lookup(id){
 const found=typeof sr33FindActor==='function'?sr33FindActor(id):null;
 return sr34Character(found);
}
function sr34CurrentTarget(){
 if(typeof sr4Target==='function'){
  const target=sr4Target();
  if(target)return target;
 }
 if(typeof targetEnemy==='function'){
  const target=targetEnemy();
  if(target)return target;
 }
 const combat=state?.combat;
 if(Number.isInteger(Number(combat?.target)))return combat?.enemies?.[Number(combat.target)]||null;
 return null;
}
function sr34TargetEntity(value){
 if(!value)return null;
 if(value.player?.character){
  if(value.player.id&&value.player.id!=='solo')return value.player;
  return value.player.character;
 }
 if(value.id==='solo'&&value.character)return value.character;
 if(value.character&&!value.id&&!value.characterId)return value.character;
 return value;
}
function sr34ActorPosition(actor,player){
 if(typeof sr31ActorPosition==='function'){
  const position=sr31ActorPosition(actor);
  if(position)return position;
 }
 if(player?.id&&state?.combat?.mp&&typeof sr12PlayerPos==='function')return sr12PlayerPos(player.id);
 if(actor===state?.character)return state?.combat?.heroPos||actor?.pos||null;
 return actor?.pos||actor?.position||null;
}
function sr34Distance(actor,target,player){
 const from=sr34ActorPosition(actor,player);
 const to=sr34ActorPosition(target)||target?.pos||target?.position||null;
 if(!from||!to)return null;
 const distance=typeof sr31CombatDistance==='function'?sr31CombatDistance(from,to):
  typeof sr12Distance==='function'?sr12Distance(from,to):
  typeof sr9Dist==='function'?sr9Dist(from,to):NaN;
 return Number.isFinite(Number(distance))?Number(distance):null;
}
function sr34WeaponRange(actor){
 if(!actor)return null;
 let value=null;
 try{
  if(typeof sr9WeaponRange==='function'){
   const previous=state?.character;
   if(actor!==previous)state.character=actor;
   try{value=sr9WeaponRange();}finally{if(actor!==previous)state.character=previous;}
  }
 }catch(error){}
 if(!Number.isFinite(Number(value))||Number(value)<=0){
  const weapon=WEAPONS?.[actor.weapon];
  value=Number(weapon?.range??weapon?.normalRange??weapon?.reach??5);
 }
 return Number.isFinite(Number(value))&&Number(value)>0?Number(value):null;
}
function sr34ResourceAmount(actor,classId,resource){
 const key=String(resource||'');
 if(classId&&actor?.resourcesByClass?.[classId]&&
    Object.prototype.hasOwnProperty.call(actor.resourcesByClass[classId],key)){
  const value=Number(actor.resourcesByClass[classId][key]);
  return Number.isFinite(value)?value:null;
 }
 const normalized=key.toLowerCase().replace(/[\s_-]+/g,'');
 if(normalized==='spellslot'||normalized==='spellslots'){
  if(actor?.spellSlotsByLevel){
   return Object.values(actor.spellSlotsByLevel).reduce((sum,value)=>sum+Math.max(0,Number(value)||0),0);
  }
  return Math.max(0,Number(actor?.spellSlots)||0);
 }
 if(normalized==='gold')return Math.max(0,Number(actor?.gold)||0);
 return typeof sr33ResourceAvailable==='function'?sr33ResourceAvailable(actor,key):null;
}
function sr34TargetReference(value){
 const entity=sr34TargetEntity(value),character=sr34Character(entity);
 const id=sr34EntityId(entity)||sr34EntityId(character);
 if(!id||!character)return null;
 const hp=Number(character.hp);
 return {id,hp:Number.isFinite(hp)?hp:null,dead:character.dead===true,mpDead:character.mpDead===true,stable:character.stable===true};
}
function sr34CommandTarget(command,id){
 const found=sr34Lookup(id);
 if(found)return found;
 const references=Array.isArray(command?.targetRefs)?command.targetRefs:[];
 return references.find(reference=>String(reference?.id||'')===String(id))||null;
}
function sr34FindInventoryItem(actor,itemId){
 const inventory=Array.isArray(actor?.inventory)?actor.inventory:[];
 const key=String(itemId??'');
 if(!key)return null;
 return inventory.find(item=>String(item?.id??item?.name??item?.label??'')===key)||
  inventory.find(item=>String(item?.name??item?.label??'')===key)||null;
}
function sr34MaterialComponentCost(spell){
 if(typeof sr29MaterialComponentCost==='function')return sr29MaterialComponentCost(spell);
 if(typeof sr14MaterialCost==='function')return sr14MaterialCost(spell);
 const text=[spell?.components,spell?.material,spell?.description,spell?.desc]
  .map(x=>typeof x==='string'?x:Array.isArray(x)?x.join(' '):'').join(' ');
 const match=text.match(/\bworth\s+(?:at\s+least\s+)?(\d[\d,]*)\s*gp\b/i);
 return match?Number(match[1].replace(/,/g,'')):Math.max(0,Number(spell?.materialCost)||0);
}
function sr34SpellFor(id){
 const name=String(id||'');
 return (typeof SRD52_SPELLS==='object'&&SRD52_SPELLS?.[name])||
  (typeof SPELLS==='object'&&SPELLS?.[name])||
  (typeof SR9_SPELLS==='object'&&SR9_SPELLS?.[name])||null;
}
function sr34SpellSlot(caster,spell,payload={}){
 if(!spell||Number(spell.level)<=0||payload.ritual===true)return {required:false,available:true,level:0};
 let slot=null;
 try{
  if(typeof sr14GetCastSlot==='function')slot=sr14GetCastSlot(caster,Number(spell.level));
  else if(caster?.spellSlotsByLevel){
   for(let level=Number(spell.level);level<=9;level++)if(Number(caster.spellSlotsByLevel[level])>0){slot=level;break;}
  }else slot=Number(caster?.spellSlots)>0?Number(spell.level):false;
 }catch(error){slot=false;}
 const level=Number(slot?.level??slot?.slotLevel??slot);
 return {required:true,available:slot!==false&&slot!==null&&Number.isFinite(level),level:Number.isFinite(level)?level:Number(spell.level)};
}
function sr34ValidateSpecific(command,actor,errors){
 const payload=command.payload||{};
 const add=message=>errors.push(message);
 const targets=Array.isArray(command.targetIds)?command.targetIds:[];
 const targetFor=id=>sr34CommandTarget(command,id);
 const requireTargets=payload.targetRequired===true;
 if(requireTargets&&!targets.length)add('target-required');
 if(payload.targetMustBeAlive===true){
  for(const id of targets){
   const found=targetFor(id);
   if(!found)add('target-not-found:'+id);
   else if(Number(found.hp)<=0||found.mpDead===true||found.dead===true)add('target-not-living:'+id);
  }
 }else if(payload.targetRequired===true){
  for(const id of targets)if(!targetFor(id))add('target-not-found:'+id);
 }
 if(payload.actionCost&&payload.inCombat===true&&actor){
  const cost=String(payload.actionCost).toLowerCase();
  if(cost==='action'&&actor.actionSpent===true)add('action-already-spent');
  if(cost==='bonusaction'&&actor.bonusActionSpent===true)add('bonus-action-already-spent');
  if(cost==='reaction'&&(actor.reactionAvailable===false||actor.reactionSpent===true))add('reaction-unavailable');
 }
 if(command.type==='resource.spend'){
  const klass=String(payload.classId||'');
  const resource=String(payload.resource||'');
  const amount=Number(payload.amount);
  if(!resource)add('resource-name-required');
  if(!Number.isFinite(amount)||amount<=0||amount>1000000)add('invalid-resource-amount');
  else if(actor&&resource){
   const available=sr34ResourceAmount(actor,klass,resource);
   if(available===null)add(klass?'unsupported-resource:'+klass+'.'+resource:'resource-class-required-or-unsupported:'+resource);
   else if(available<amount)add('insufficient-resource'+(klass?':'+klass+'.'+resource:':'+resource));
  }
 }
 if(command.type==='item.consume'){
  const itemId=String(payload.itemId||'');
  const quantity=Number(payload.quantity??1);
  if(!itemId)add('item-id-required');
  if(!Number.isFinite(quantity)||quantity<=0||quantity>1000000)add('invalid-item-quantity');
  else if(actor&&itemId){
   const item=sr34FindInventoryItem(actor,itemId);
   if(!item)add('item-not-owned:'+itemId);
   else{
    const available=Number(item.count??item.quantity??1);
    if(!Number.isFinite(available)||available<quantity)add('insufficient-item-quantity:'+itemId);
   }
  }
 }
 if(command.type==='spell.cast'){
  const spellId=String(payload.spellId||'');
  const spell=sr34SpellFor(spellId);
  if(!spell)add('spell-not-found:'+spellId);
  else if(actor){
   if(typeof sr14SpellKnown==='function'&&!sr14SpellKnown(actor,spellId))add('spell-not-known:'+spellId);
   if(typeof sr14ClassCanCast==='function'&&!sr14ClassCanCast(actor,spell))add('class-cannot-cast-spell:'+spellId);
   if(typeof sr14SpellPrepared==='function'&&!sr14SpellPrepared(actor,spellId))add('spell-not-prepared:'+spellId);
   const klass=typeof sr14CasterClass==='function'?sr14CasterClass(actor,spell):'';
   if(typeof sr14MaxSpellLevel==='function'&&Number(spell.level)>sr14MaxSpellLevel(actor,klass))add('spell-level-unavailable:'+spellId);
   const slot=sr34SpellSlot(actor,spell,payload);
   if(slot.required&&!slot.available)add('spell-slot-unavailable:'+spellId);
   if(payload.slotLevel!==undefined&&slot.available&&Number(payload.slotLevel)>0&&Number(payload.slotLevel)<Number(spell.level))add('spell-slot-too-low:'+spellId);
   if(payload.rangeCheck===true){
    const distance=Number(payload.distanceFeet),maximum=Number(payload.maxRangeFeet);
    if(!Number.isFinite(distance)||distance<0||!Number.isFinite(maximum)||maximum<=0)add('spell-range-data-required:'+spellId);
    else if(distance>maximum)add('spell-target-out-of-range:'+spellId);
   }
   const cost=Number(payload.materialCostGP)||0;
   if(cost>0){
    const inventory=Array.isArray(actor.inventory)?actor.inventory:[];
    const qualifies=inventory.some(item=>
     (['gem','material'].includes(String(item?.type||'').toLowerCase())||/diamond|ruby|pearl|ivory/i.test(String(item?.name||'')))&&
     Number(item?.value)>=cost&&Number(item?.count??1)>0);
    if(!qualifies)add('spell-material-component-missing:'+spellId);
   }
  }
 }
 if(command.type==='attack.resolve'){
  if(payload.targetRequired===true&&!targets.length)add('target-required');
  if(payload.targetMustBeAlive===true){
   for(const id of targets){
    const found=targetFor(id);
    if(!found||Number(found.hp)<=0||found.dead===true||found.mpDead===true)add('target-not-living:'+id);
   }
  }
  if(payload.rangeCheck===true){
   const distance=Number(payload.distanceFeet),maximum=Number(payload.maxRangeFeet);
   if(!Number.isFinite(distance)||distance<0||!Number.isFinite(maximum)||maximum<=0)add('attack-range-data-required');
   else if(distance>maximum)add('target-out-of-range');
  }
 }
 if(command.type==='damage.apply'){
  const amount=Number(payload.amount);
  if(!Number.isFinite(amount)||amount<0||amount>1000000)add('invalid-damage-amount');
  const kind=String(payload.damageType||'physical').toLowerCase();
  if(!SR34_DAMAGE_TYPES.has(kind))add('invalid-damage-type');
  if(payload.targetRequired===true&&!targets.length)add('damage-target-required');
  for(const id of targets)if(!targetFor(id))add('damage-target-not-found:'+id);
 }
 if(command.type==='healing.apply'){
  const amount=Number(payload.amount);
  if(!Number.isFinite(amount)||amount<0||amount>1000000)add('invalid-healing-amount');
  if(payload.targetRequired!==false&&!targets.length)add('healing-target-required');
  for(const id of targets){
   const found=targetFor(id);
   if(!found)add('healing-target-not-found:'+id);
   else if(found.mpDead===true||found.dead===true)add('cannot-heal-dead-target:'+id);
  }
 }
 if(command.type==='death_save.resolve'){
  if(!actor)add('death-save-actor-required');
  else if(Number(actor.hp)>0)add('death-save-actor-not-downed');
  else if(actor.mpDead===true||actor.dead===true)add('death-save-actor-dead');
  else if(actor.stable===true)add('death-save-actor-stable');
  else if(!state?.combat)add('death-save-outside-combat');
 }
 if(command.type==='rest.complete'){
  if(state?.combat)add('cannot-rest-during-combat');
  const restType=String(payload.restType||'');
  if(!['short','long'].includes(restType))add('invalid-rest-type');
  if(restType==='long'){
   const cost=Math.max(0,Number(payload.goldCost)||0);
   if(actor&&Number(actor.gold)<cost)add('insufficient-gold-for-long-rest');
  }
  if(actor&&(Number(actor.hp)<=0||actor.mpDead===true||actor.dead===true))add('rest-actor-unavailable');
 }
 if(command.type==='movement.apply'){
  const distance=Number(payload.distanceFeet),maximum=Number(payload.maxMovementFeet);
  if(payload.rangeCheck===true&&(!Number.isFinite(distance)||distance<0||!Number.isFinite(maximum)||maximum<0))add('movement-range-data-required');
  else if(payload.rangeCheck===true&&distance>maximum)add('movement-exceeds-available-speed');
 }
 return errors;
}
const sr34PriorValidateCommand=sr33ValidateCommand;
sr33ValidateCommand=function(command,options={}){
 if(!sr34Record(command))return sr34PriorValidateCommand(command,options);
 const extended=SR34_EXTENDED_COMMANDS.includes(command.type);
 const bypassNativeResource=command.type==='resource.spend';
 const base=sr34PriorValidateCommand(
  extended||bypassNativeResource?{...command,type:'legacy.invoke'}:command,
  options
 );
 if(base.length)return base;
 const actor=command.actorId?sr34Character(sr33FindActor(command.actorId)):null;
 return sr34ValidateSpecific(command,actor,[]);
};
function sr34BuildCommand(actionType,details={}){
 const payload={entryPoint:String(details.entryPoint||actionType)};
 for(const [key,value] of Object.entries(details.payload||{}))if(value!==undefined)payload[key]=value;
 let type=details.commandType||'legacy.invoke';
 if(!details.commandType){
  if(actionType==='player_action')type='action.resolve';
  else if(actionType==='player_attack')type='attack.resolve';
  else if(actionType==='hero_action'){
   const act=String(payload.action||'').toLowerCase();
   type=act==='attack'?'attack.resolve':act==='move'?'movement.apply':act==='end'?'turn.advance':'action.resolve';
  }else if(actionType==='spell_cast')type='spell.cast';
  else if(actionType==='item_use')type=payload.supply===true&&!payload.itemId?'legacy.invoke':'item.consume';
  else if(actionType==='damage')type=details.entryPoint==='heal'?'healing.apply':'damage.apply';
  else if(actionType==='reward')type='reward.grant';
  else if(actionType==='time_advance')type='time.advance';
  else if(actionType==='short_rest'||actionType==='long_rest')type='rest.complete';
  else if(actionType==='monster_turn')type='turn.advance';
  else if(actionType==='monster_action')type=payload.saveAbility?'saving_throw.resolve':'attack.resolve';
  else if(actionType==='death_save')type='death_save.resolve';
  else if(actionType==='feature_use')type=payload.entryPoint==='sr14Spend'?'resource.spend':'action.resolve';
  else if(actionType==='campaign_update')type='campaign.fact.record';
 }
 const targetRefs=(Array.isArray(details.targets)?details.targets:[])
  .slice(0,20).map(sr34TargetReference).filter(Boolean);
 return {
  type,actorId:details.actorId||undefined,targetIds:(details.targetIds||[]).slice(0,20),
  targetRefs,
  strictActor:!!details.actorId&&!!sr33FindActor(details.actorId),
  strictTargets:details.strictTargets===true,payload,ruleRef:details.ruleRef||undefined
 };
}
function sr34Descriptor(entryPoint,args,kind){
 const first=args?.[0],second=args?.[1],third=args?.[2];
 const options=kind==='player_action'?sr34Record(second)?second:{}:
  kind==='spell_cast'?sr34Record(args?.[4])?args[4]:{}:
  sr34Record(second)?second:{};
 const player=first?.character?first:null;
 let actor=player?.character||first||state?.character;
 let targets=[];
 let strictTargets=false;
 const detail={
  entryPoint,actor,summary:entryPoint,targets,
  expectedRevision:options.expectedRevision??options.expectedCampaignRevision??options.sr33ExpectedRevision,
  actionId:options.actionId??options.sr33ActionId,idempotencyKey:options.idempotencyKey,
  strictTargets:false,payload:{entryPoint}
 };
 const attachTarget=target=>{
  const entity=sr34TargetEntity(target);
  if(entity){
   targets=[entity];detail.targets=targets;detail.strictTargets=false;
   detail.payload.targetRequired=true;
   detail.payload.targetMustBeAlive=Number(entity?.character?.hp??entity?.hp)>0;
  }
  return entity;
 };
 const weaponAttack=(source,playerRecord,target,reaction=false)=>{
  const character=sr34Character(source),enemy=attachTarget(target);
  const distance=enemy?sr34Distance(character,enemy,playerRecord):null;
  const maximum=sr34WeaponRange(character);
  detail.actor=character||state?.character;
  detail.summary=String(entryPoint)+' '+String(character?.weapon||'weapon');
  detail.payload={
   entryPoint,weaponId:String(character?.weapon||''),reaction:!!reaction,
   actionCost:reaction?'reaction':undefined,inCombat:!!state?.combat,
   targetRequired:!!enemy,targetMustBeAlive:!!enemy
  };
  if(distance!==null&&maximum!==null){
   detail.payload.distanceFeet=distance;detail.payload.maxRangeFeet=maximum;
   detail.payload.rangeCheck=true;detail.strictTargets=true;
  }
 };
 if(kind==='player_action'){
  detail.actor=state?.character;detail.summary=String(first||'').slice(0,180);
  detail.expectedRevision=options.expectedRevision??options.expectedCampaignRevision??options.sr33ExpectedRevision;
  detail.actionId=options.actionId??options.sr33ActionId;detail.idempotencyKey=options.idempotencyKey;
  detail.payload={actionText:String(first||'').slice(0,500),mode:String(options.mode||'auto'),skill:String(options.skill||'auto'),
   dc:Number.isFinite(Number(options.dc))?Number(options.dc):undefined,entryPoint};
  const maybeTarget=options.target?state?.campaign?.npcs?.find(n=>String(n.name)===String(options.target)):null;
  if(maybeTarget)attachTarget(maybeTarget);
 }else if(entryPoint==='sr11HeroAttack'||entryPoint==='playerAttack'){
  const enemy=typeof targetEnemy==='function'?targetEnemy():sr34CurrentTarget();
  weaponAttack(state?.character,null,enemy,false);
 }else if(entryPoint==='sr12HeroAttack'){
  weaponAttack(first?.character||state?.character,first,second||sr34CurrentTarget(),!!third);
 }else if(entryPoint==='sr12HeroAction'){
  const action=String(second||'').toLowerCase(),data=sr34Record(args?.[4])?args[4]:{};
  detail.actor=first?.character||state?.character;
  const playerRecord=first;
  const target=action==='attack'||['shove','grapple','help'].includes(action)?sr34CurrentTarget():null;
  if(target)attachTarget(target);
  const cost=['attack','defend','dodge','disengage','shove','grapple','help','hide','ready'].includes(action)?'action':
   action==='move'?'movement':action==='power'?'feature':'';
  detail.payload={entryPoint,action,actionCost:cost,inCombat:true,targetRequired:!!target,targetMustBeAlive:!!target};
  if(action==='move'){
   const from=sr34ActorPosition(detail.actor,playerRecord);
   const to={x:Number(data.x),y:Number(data.y)};
   const distance=from&&Number.isFinite(to.x)&&Number.isFinite(to.y)?sr34Distance(detail.actor,{pos:to},playerRecord):null;
   const speed=Math.max(0,Number(detail.actor?.movement||detail.actor?.speed)||0);
   const spent=Math.max(0,Number(detail.actor?.movementSpent)||0);
   detail.payload={...detail.payload,distanceFeet:distance===null?undefined:distance,maxMovementFeet:Math.max(0,speed-spent),rangeCheck:distance!==null};
  }else if(action==='attack'&&target){
   const distance=sr34Distance(detail.actor,target,playerRecord),maximum=sr34WeaponRange(detail.actor);
   if(distance!==null&&maximum!==null)detail.payload={...detail.payload,distanceFeet:distance,maxRangeFeet:maximum,rangeCheck:true};
  }
  if(action==='end')detail.payload.turnId=String(state?.combat?.round||0)+':'+String(first?.id||'player');
 }else if(kind==='spell_cast'||entryPoint==='castSpell'){
  const playerRecord=entryPoint==='castSpell'?{id:'solo',name:state?.character?.name,character:state?.character}:
   first?.character?first:{id:'solo',name:state?.character?.name,character:state?.character};
  const caster=playerRecord.character||state?.character,name=String(entryPoint==='castSpell'?first:second||'');
  const spell=sr34SpellFor(name);
  const allyId=entryPoint==='castSpell'?null:third;
  const targetPlayer=allyId&&state?.campaign?.multiplayer?.players?.find(p=>String(p.id)===String(allyId));
  const selectedEnemy=typeof sr4Target==='function'&&state?.combat?.mp?sr4Target():
   typeof targetEnemy==='function'&&state?.combat?targetEnemy():null;
  const effect=spell&&typeof sr14SpellEffectComplete==='function'?sr14SpellEffectComplete(name,spell):
   spell&&typeof sr14SpellEffect==='function'?sr14SpellEffect(name,spell):null;
  let target=null;
  if(effect?.kind==='heal'||effect?.kind==='revive')target=targetPlayer||playerRecord;
  else if(effect?.kind==='attack'||effect?.kind==='saveDamage'||effect?.kind==='control'||effect?.kind==='debuff'||effect?.kind==='summon')target=selectedEnemy;
  if(target)attachTarget(target);
  const ritual=kind==='spell_cast'?!!options.ritual:false;
  const castTime=String(spell?.castingTime||'Action');
  const actionCost=/bonus action/i.test(castTime)?'bonusaction':/reaction/i.test(castTime)?'reaction':'action';
  const slot=spell&&Number(spell.level)>0&&typeof sr14GetCastSlot==='function'?sr14GetCastSlot(caster,Number(spell.level)):null;
  const slotLevel=Number(slot?.level??slot?.slotLevel??slot);
  const materialCost=spell?sr34MaterialComponentCost(spell):0;
  const distance=target?sr34Distance(caster,target?.character||target,playerRecord):null;
  const range=spell&&typeof sr14ParseRange==='function'?Number(sr14ParseRange(spell)):null;
  detail.actor=caster;detail.summary='Cast '+name;detail.payload={
   entryPoint,spellId:name,slotRequired:Number(spell?.level)>0&&!ritual,slotLevel:Number.isFinite(slotLevel)?slotLevel:undefined,
   ritual,actionCost,inCombat:!!state?.combat,materialCostGP:materialCost,
   targetRequired:!!target,targetMustBeAlive:!!target&&Number((target?.character||target)?.hp)>0,
   rangeCheck:!!target&&distance!==null&&range!==null&&range>0,
   distanceFeet:distance===null?undefined:distance,maxRangeFeet:range&&range>0?range:undefined,
   castingTime:castTime,spellLevel:Number(spell?.level)||0
  };
  if(target)detail.targets=[sr34TargetEntity(target)];
  if(kind==='spell_cast'){
   detail.expectedRevision=options.expectedRevision??options.expectedCampaignRevision;
   detail.actionId=options.actionId;detail.idempotencyKey=options.idempotencyKey;
  }
 }else if(kind==='damage'||['damagePlayer','sr12DamageHero','sr12ApplyDamage','sr18MonsterApplyDamage'].includes(entryPoint)){
  let victim=null,source=state?.character,amount=0,damageType='physical';
  if(entryPoint==='damagePlayer'){victim=state?.character;amount=first;damageType=String(second||'physical');}
  else if(entryPoint==='sr12DamageHero'){victim=first?.character||first;amount=second;damageType=String(third||'physical');source=state?.combat?.activeEnemy||state?.character;}
  else if(entryPoint==='sr18MonsterApplyDamage'){victim=sr34Character(first);amount=second;damageType=String(third||'physical');source=args?.[3]||state?.character;}
  else if(entryPoint==='sr12ApplyDamage'){victim=first;amount=second;damageType=String(third||'physical');}
  else if(entryPoint==='heal'){victim=state?.character;amount=first;damageType='healing';}
  if(victim)attachTarget(victim);
  detail.actor=source;detail.summary=entryPoint+' '+String(amount);
  detail.payload={entryPoint,amount:Math.max(0,Number(amount)||0),damageType,targetRequired:!!victim};
 }else if(entryPoint==='heal'){
  detail.actor=state?.character;attachTarget(state?.character);
  detail.payload={entryPoint,amount:Math.max(0,Number(first)||0),targetRequired:true};
 }else if(entryPoint==='sr14Spend'){
  const character=sr34Character(first),klass=String(second||''),resource=String(third||''),amount=Math.max(0,Number(args?.[3]??1)||1);
  detail.actor=character;detail.summary='Spend '+klass+'.'+resource;
  detail.payload={entryPoint,classId:klass,resource,amount};
 }else if(entryPoint==='useItem'){
  const character=state?.character,index=Number(first),item=Number.isInteger(index)?character?.inventory?.[index]:null;
  detail.actor=character;detail.summary='Use '+String(item?.name||'inventory item');
  detail.payload={entryPoint,itemId:String(item?.id??item?.name??''),quantity:1,itemType:String(item?.type||'')};
 }else if(entryPoint==='sr20ConsumeSupply'){
  const character=state?.character,pattern=first;
  const index=typeof sr20SupplyIndex==='function'&&pattern instanceof RegExp?sr20SupplyIndex(pattern):-1;
  const item=index>=0?character?.inventory?.[index]:null;
  detail.actor=character;detail.summary='Consume supply '+String(item?.name||pattern||'supply');
  detail.payload={entryPoint,itemId:String(item?.id??item?.name??''),quantity:1,supply:true};
 }else if(entryPoint==='sr21AwardLegacyXP'){
  detail.actor=state?.character;detail.summary='Award legacy XP';
  detail.payload={entryPoint,amount:Math.max(0,Number(first)||0),reason:String(second||''),rewardId:String(third||second||'')};
 }else if(entryPoint==='sr14RunFeature'){
  const character=first?.character||state?.character,key=String(second||''),meta=SR34_FEATURE_COSTS[key]||{};
  detail.actor=character;detail.summary='Use feature '+key;
  detail.payload={entryPoint,featureId:key,actionCost:meta.action,inCombat:!!state?.combat,
   resourceClass:character?.classId||'',resourceKey:meta.resource||'',resourceAmount:meta.resource?1:0};
 }else if(entryPoint==='sr29SoloDeathSave'||entryPoint==='sr12DeathSave'){
  const playerRecord=entryPoint==='sr12DeathSave'?first:null;
  const character=playerRecord?.character||state?.character;
  detail.actor=character;detail.summary='Death saving throw';
  detail.payload={entryPoint,deathSave:true};
 }else if(entryPoint==='shortRest'||entryPoint==='longRest'){
  const restType=entryPoint==='longRest'?'long':'short';
  detail.actor=state?.character;detail.summary=restType+' rest';
  detail.payload={entryPoint,restType,goldCost:restType==='long'?5:0};
 }else if(entryPoint==='sr18AdvanceWorld'){
  const reason=String(first||'action'),days=Math.max(0,Number(second)||0);
  const travel=/travel|rest|downtime|sleep|research|craft/i.test(reason);
  detail.actor=state?.character;detail.summary='Advance world: '+reason;
  detail.payload={entryPoint,minutes:days>0?days*1440:travel?240:0,reason,days};
 }else if(entryPoint==='sr18ResolveMonsterAction'){
  const enemy=first,action=second,target=third;
  const playerRecord=target?.player;
  const victim=playerRecord?.character||sr34Character(target);
  if(victim)attachTarget(playerRecord||victim);
  const range=typeof sr18ParseActionRange==='function'?sr18ParseActionRange(action):null;
  const distance=sr34Distance(enemy,victim,playerRecord);
  const save=typeof sr14ParseMonsterSave==='function'?sr14ParseMonsterSave(String(action?.description||'')):null;
  detail.actor=enemy;detail.summary='Monster '+String(action?.name||'action');
  detail.payload={entryPoint,actionName:String(action?.name||''),saveAbility:save?.ability||'',
   ability:String(save?.ability||'').toUpperCase(),dc:Number(save?.dc)||0,damageDice:String(typeof sr14MonsterActionDamage==='function'?sr14MonsterActionDamage(action)||'':''),
   damageType:String(action?.damage?.[0]?.type||'physical'),targetRequired:!!victim,
   targetMustBeAlive:!!victim&&Number(victim.hp)>0,
   rangeCheck:!!range&&!!range.ranged&&distance!==null&&Number(range.longRange||range.normalRange)>0,
   distanceFeet:distance===null?undefined:distance,maxRangeFeet:range?Number(range.longRange||range.normalRange)||undefined:undefined
  };
 }else if(entryPoint==='sr18MonsterTurnSolo'||entryPoint==='sr10EnemyTurn'||entryPoint==='sr12EnemyTurn'){
  let enemy=first;
  if(entryPoint==='sr10EnemyTurn'&&Number.isInteger(Number(first?.index)))enemy=state?.combat?.enemies?.[Number(first.index)];
  if(entryPoint==='sr18MonsterTurnSolo'&&Number.isInteger(Number(first?.index)))enemy=state?.combat?.enemies?.[Number(first.index)];
  const target=enemy&&typeof sr18MonsterTarget==='function'?sr18MonsterTarget(enemy):null;
  const playerRecord=target?.player;
  if(target)attachTarget(playerRecord||target?.character||target);
  detail.actor=enemy||state?.character;detail.summary='Monster turn '+String(enemy?.name||'');
  detail.payload={entryPoint,turnId:String(state?.combat?.round||0)+':'+String(enemy?.id||enemy?.name||'enemy'),
   actionName:String(enemy?.actions?.[0]?.name||'monster turn'),targetRequired:!!target};
 }else if(entryPoint==='sr10CompanionTurn'){
  const index=Number(first?.index),companion=Number.isInteger(index)?state?.campaign?.companions?.[index]:null;
  const target=(typeof sr9Living==='function'?sr9Living():state?.combat?.enemies||[]).find(x=>Number(x.hp)>0)||null;
  if(target)attachTarget(target);
  detail.actor=companion||state?.character;detail.summary='Companion turn '+String(companion?.name||'');
  detail.payload={entryPoint,actionName:'companion attack',targetRequired:!!target,targetMustBeAlive:!!target};
 }else if(kind==='reward'){
  detail.actor=state?.character;detail.summary=String(second||'Reward').slice(0,180);
  detail.payload={entryPoint,amount:Number(first)||0,reason:String(second||'').slice(0,160),rewardId:String(third||'').slice(0,180)};
 }else if(kind==='time_advance'){
  detail.actor=state?.character;detail.summary=entryPoint;
  detail.payload={entryPoint,minutes:Math.max(0,Number(args.find(x=>typeof x==='number'))||0)};
 }else if(kind==='monster_turn'||kind==='monster_action'){
  detail.actor=first||state?.character;detail.summary=String(first?.name||entryPoint).slice(0,180);
  detail.payload={entryPoint,turnId:String(state?.combat?.round||0)+':'+String(first?.id||first?.name||'actor')};
 }else{
  detail.actor=sr34Character(actor)||state?.character;detail.summary=entryPoint;detail.payload={entryPoint};
 }
 if(!detail.targets)detail.targets=targets;
 if(!detail.actor)detail.actor=state?.character;
 return detail;
}
function sr34RunTyped(actionType,details,execute){
 return sr33RunLegacy(actionType,{...details,commandType:details.commandType},execute);
}

/* Replace the V33 generic metadata adapter. All previously installed V33 wrappers call
 * this binding dynamically, so their real arguments now produce typed command payloads. */
sr33Descriptor=sr34Descriptor;
sr33BuildCommand=sr34BuildCommand;

/* Route the high-value direct mutators through typed transactions. Inner calls join
 * the enclosing spell, attack, turn, or item transaction instead of committing twice. */
if(typeof sr12HeroAttack==='function'){
 const prior=sr12HeroAttack;
 sr12HeroAttack=sr33WrapFunction(prior,'player_attack',args=>sr34Descriptor('sr12HeroAttack',args,'player_attack'));
 if(globalThis.__SR29_TEST?.gameplay)globalThis.__SR29_TEST.gameplay.heroAttack=sr12HeroAttack;
}
if(typeof sr14Spend==='function'){
 const prior=sr14Spend;
 sr14Spend=sr33WrapFunction(prior,'feature_use',args=>sr34Descriptor('sr14Spend',args,'feature_use'));
}
if(typeof sr20ConsumeSupply==='function'){
 const prior=sr20ConsumeSupply;
 sr20ConsumeSupply=sr33WrapFunction(prior,'item_use',args=>sr34Descriptor('sr20ConsumeSupply',args,'item_use'));
}
if(typeof heal==='function'){
 const prior=heal;
 heal=sr33WrapFunction(prior,'damage',args=>sr34Descriptor('heal',args,'damage'));
}
if(typeof sr18MonsterApplyDamage==='function'){
 const prior=sr18MonsterApplyDamage;
 sr18MonsterApplyDamage=sr33WrapFunction(prior,'damage',args=>sr34Descriptor('sr18MonsterApplyDamage',args,'damage'));
}
if(typeof sr29SoloDeathSave==='function'){
 const prior=sr29SoloDeathSave;
 sr29SoloDeathSave=sr33WrapFunction(prior,'death_save',args=>sr34Descriptor('sr29SoloDeathSave',args,'death_save'));
 if(globalThis.__SR29_DEATH_TEST)globalThis.__SR29_DEATH_TEST.soloDeathSave=sr29SoloDeathSave;
}
if(typeof sr12DeathSave==='function'){
 const prior=sr12DeathSave;
 sr12DeathSave=sr33WrapFunction(prior,'death_save',args=>sr34Descriptor('sr12DeathSave',args,'death_save'));
 if(globalThis.__SR29_DEATH_TEST)globalThis.__SR29_DEATH_TEST.multiplayerDeathSave=sr12DeathSave;
}
if(typeof sr10CompanionTurn==='function'){
 const prior=sr10CompanionTurn;
 sr10CompanionTurn=sr33WrapFunction(prior,'monster_action',args=>sr34Descriptor('sr10CompanionTurn',args,'monster_action'));
}
globalThis.__SR34_TEST={
 version:SR34_VERSION,commandTypes:[...new Set([...SR33_COMMAND_TYPES,...SR34_EXTENDED_COMMANDS])],
 validateCommand:sr33ValidateCommand,buildCommand:sr34BuildCommand,describe:sr34Descriptor,
 runTyped:sr34RunTyped,resourceAvailable:sr34ResourceAmount,
 setSpell:(name,spell)=>{if(typeof SRD52_SPELLS==='object')SRD52_SPELLS[name]=spell;},
 spend:(...args)=>sr14Spend(...args),consumeSupply:(...args)=>sr20ConsumeSupply(...args),
 useItem:(...args)=>useItem(...args),heal:(...args)=>heal(...args),
 damageEnemy:(...args)=>sr12ApplyDamage(...args),damageHero:(...args)=>damagePlayer(...args),
 castSpell:(...args)=>sr14CastSpellComplete(...args),heroAttack:(...args)=>sr11HeroAttack(...args),
 shortRest:(...args)=>shortRest(...args),longRest:(...args)=>longRest(...args),
 deathSave:()=>sr29SoloDeathSave(),multiplayerDeathSave:(...args)=>sr12DeathSave(...args),
 get state(){return state;},set state(value){state=value;}
};
