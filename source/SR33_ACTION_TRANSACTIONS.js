/* SOLO REALMS V33 — consequential action and transaction boundary.
 * Compatibility-first domain transaction runner. All wrapped legacy actions execute
 * synchronously inside one revisioned transaction; async/model work must return a
 * proposal and re-enter through this boundary with the revision it observed.
 */
const SR33_VERSION='33.0.0';
const SR33_SCHEMA='solo-realms-v33-transaction-v1';
const SR33_MAX_EVENTS=5000;
const SR33_MAX_TRANSACTIONS=5000;
const SR33_MAX_COMMANDS=20;
const SR33_MAX_RESULT_CHARS=1800;
const SR33_COMMAND_TYPES=Object.freeze([
 'action.resolve','attack.resolve','saving_throw.resolve','damage.apply',
 'resource.spend','action.economy.consume','item.consume','spell.cast',
 'reward.grant','time.advance','condition.apply','condition.remove',
 'movement.apply','turn.advance','campaign.fact.record','legacy.invoke'
]);
const SR33_ACTION_TYPES=Object.freeze([
 'player_action','player_attack','hero_action','spell_cast','feature_use',
 'item_use','damage','reward','time_advance','short_rest','long_rest',
 'monster_turn','monster_action','death_save','campaign_update','custom'
]);
const SR33_SAFE_KEYS=new Set(['__proto__','prototype','constructor']);
const SR33_LIMITS=Object.freeze({maxDepth:8,maxArray:40,maxKeys:60,maxString:1200,maxPayloadChars:6000,maxSnapshotChars:9000000});
let SR33_ACTIVE_TX=null;
let SR33_FLUSHING=false;
let SR33_FLUSHING_KIND='';
const SR33_SIDE_EFFECTS={save:null,render:null,broadcast:null,sync:null};
const SR33_EFFECT_STATS={commits:0,rollbacks:0,savesFlushed:0,rendersFlushed:0,broadcastsFlushed:0,syncsFlushed:0};

function sr33IsRecord(value){return !!value&&typeof value==='object'&&!Array.isArray(value);}
function sr33Id(prefix='tx'){
 let value='';
 try{if(typeof crypto!=='undefined'&&crypto?.randomUUID)value=crypto.randomUUID();}
 catch(error){}
 if(!value)value=String(Date.now().toString(36))+'-'+Math.floor(Math.random()*0x1fffffff).toString(36)+'-'+Math.floor(Math.random()*0x1fffffff).toString(36);
 return String(prefix)+':'+value;
}
function sr33Plain(value,depth=0,maxString=SR33_LIMITS.maxString,stringError='payload-string-too-long'){
 if(depth>SR33_LIMITS.maxDepth)throw new Error('payload-too-deep');
 if(value===null||typeof value==='boolean')return value;
 if(typeof value==='string'){
  if(value.length>maxString)throw new Error(stringError);
  return value;
 }
 if(typeof value==='number'){
  if(!Number.isFinite(value))throw new Error('payload-number-not-finite');
  return value;
 }
 if(Array.isArray(value)){
  if(value.length>SR33_LIMITS.maxArray)throw new Error('payload-array-too-large');
  return value.map(item=>sr33Plain(item,depth+1,maxString,stringError));
 }
 if(!sr33IsRecord(value))throw new Error('payload-must-be-json-data');
 const output={};
 const keys=Object.keys(value);
 if(keys.length>SR33_LIMITS.maxKeys)throw new Error('payload-has-too-many-fields');
 for(const key of keys){
  if(SR33_SAFE_KEYS.has(key))throw new Error('payload-contains-reserved-key');
  if(value[key]===undefined)continue;
  output[key]=sr33Plain(value[key],depth+1,maxString,stringError);
 }
 return output;
}
function sr33Clone(value){
 const encoded=JSON.stringify(value);
 if(typeof encoded!=='string')throw new Error('value-is-not-json-serializable');
 return JSON.parse(encoded);
}
function sr33Hash(value){
 const text=String(value||'');
 let a=0x811c9dc5,b=0x9e3779b9;
 for(let i=0;i<text.length;i++){
  const c=text.charCodeAt(i);
  a=Math.imul(a^c,0x01000193);
  b=Math.imul(b^(c+i),0x85ebca6b);
 }
 return (a>>>0).toString(36)+(b>>>0).toString(36);
}
function sr33Stable(value){
 if(Array.isArray(value))return '['+value.map(sr33Stable).join(',')+']';
 if(sr33IsRecord(value))return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+sr33Stable(value[k])).join(',')+'}';
 return JSON.stringify(value);
}
function sr33EnsureLedger(campaign){
 if(!sr33IsRecord(campaign))return null;
 let ledger=campaign.sr33;
 if(ledger===undefined||ledger===null){
  ledger={schema:SR33_SCHEMA,campaignId:String(campaign.id||campaign.campaignId||sr33Id('campaign')),
   revision:0,nextSequence:1,events:[],transactions:[]};
  campaign.sr33=ledger;
 }
 if(!sr33IsRecord(ledger)||ledger.schema!==SR33_SCHEMA||
   !Array.isArray(ledger.events)||!Array.isArray(ledger.transactions)||
   ledger.events.length>SR33_MAX_EVENTS||ledger.transactions.length>SR33_MAX_TRANSACTIONS)return null;
 const revision=Number(ledger.revision);
 if(!Number.isSafeInteger(revision)||revision<0)return null;
 ledger.revision=revision;
 ledger.campaignId=String(ledger.campaignId||campaign.id||campaign.campaignId||'');
 if(!ledger.campaignId||ledger.campaignId.length>180)return null;
 const next=Number(ledger.nextSequence);
 if(!Number.isSafeInteger(next)||next<1)return null;
 ledger.nextSequence=Math.max(next,ledger.events.length+1);
 return ledger;
}
function sr33CurrentLedger(){
 return sr33EnsureLedger(typeof state!=='undefined'?state?.campaign:null);
}
function sr33Revision(){return sr33CurrentLedger()?.revision??0;}
function sr33EntityKey(entity){return String(entity?.id??entity?.characterId??entity?.name??'');}
function sr33FindActor(actorId){
 const key=String(actorId||'');
 if(!key)return null;
 const root=typeof state!=='undefined'?state:null;
 if(sr33EntityKey(root?.character)===key)return root.character;
 const candidates=[
  ...(Array.isArray(root?.campaign?.multiplayer?.players)?root.campaign.multiplayer.players:[]).flatMap(p=>[p,p?.character]),
  ...(Array.isArray(root?.campaign?.companions)?root.campaign.companions:[]),
  ...(Array.isArray(root?.campaign?.npcs)?root.campaign.npcs:[]),
  ...(Array.isArray(root?.combat?.enemies)?root.combat.enemies:[])
 ];
 return candidates.find(item=>sr33EntityKey(item)===key)||null;
}
function sr33FindTarget(targetId){
 const key=String(targetId||'');
 if(!key)return null;
 return sr33FindActor(key);
}
function sr33ReadPath(root,path){
 const parts=String(path||'').split('.');
 if(!parts.length||parts.length>6||parts.some(k=>!k||SR33_SAFE_KEYS.has(k)))return {ok:false};
 let value=root;
 for(const part of parts){
  if(value===null||value===undefined||!Object.prototype.hasOwnProperty.call(Object(value),part))return {ok:false};
  value=value[part];
 }
 return {ok:true,value};
}
function sr33ResourceAvailable(actor,resource,slotLevel=0){
 const key=String(resource||'').trim().toLowerCase().replace(/[\s_-]+/g,'');
 const direct={
  hp:()=>actor?.hp,gold:()=>actor?.gold,action:()=>actor?.actionSpent===true?0:1,
  bonusaction:()=>actor?.bonusActionSpent===true?0:1,
  reaction:()=>actor?.reactionAvailable===false||actor?.reactionSpent===true?0:1,
  ki:()=>actor?.kiPoints??actor?.resources?.ki??actor?.resourcesByClass?.Monk?.ki,
  kipoints:()=>actor?.kiPoints??actor?.resources?.ki??actor?.resourcesByClass?.Monk?.ki,
  sorcerypoints:()=>actor?.sorceryPoints??actor?.resources?.sorceryPoints??actor?.resourcesByClass?.Sorcerer?.sorceryPoints
 };
 if(key==='channeldivinity'||key==='channel'){
  const value=actor?.channelDivinityUses??actor?.resourcesByClass?.Paladin?.channel??actor?.resourcesByClass?.Cleric?.channel;
  return Number.isFinite(Number(value))?Number(value):null;
 }
 if(key==='rage'||key==='rageuses')return Number(actor?.rageUses??actor?.resources?.rage??0);
 if(key==='superioritydice'||key==='superiority')return Number(actor?.superiorityDice??actor?.resources?.superiorityDice??0);
 if(key==='spellslot'){
  const level=Number(slotLevel||0);
  return Number(actor?.spellSlots?.[level]??actor?.spellSlots?.[String(level)]??0);
 }
 if(Object.prototype.hasOwnProperty.call(direct,key)){
  const value=direct[key]();
  return Number.isFinite(Number(value))?Number(value):null;
 }
 return null;
}
function sr33ConditionFailure(actor,condition){
 if(!sr33IsRecord(condition))return 'invalid-precondition';
 const path=String(condition.path||'');
 const root=path.startsWith('campaign.')?state?.campaign:actor;
 const actual=sr33ReadPath(root,path.startsWith('campaign.')?path.slice(9):path);
 if(!actual.ok)return 'precondition-path-unavailable';
 const expected=condition.value;
 switch(condition.op||'eq'){
  case 'eq':return actual.value===expected?null:'precondition-failed';
  case 'gte':return Number(actual.value)>=Number(expected)?null:'precondition-failed';
  case 'lte':return Number(actual.value)<=Number(expected)?null:'precondition-failed';
  case 'truthy':return actual.value?null:'precondition-failed';
  case 'falsy':return !actual.value?null:'precondition-failed';
  default:return 'invalid-precondition-operator';
 }
}
function sr33ValidateCommand(command,options={}){
 const errors=[];
 if(!sr33IsRecord(command)){return ['command-not-an-object'];}
 if(!SR33_COMMAND_TYPES.includes(command.type))errors.push('unknown-command-type');
 if(command.ruleRef!==undefined&&(typeof command.ruleRef!=='string'||command.ruleRef.length>160))errors.push('invalid-rule-reference');
 if(command.actorId!==undefined&&(typeof command.actorId!=='string'||command.actorId.length>180))errors.push('invalid-actor-id');
 const targetIds=command.targetIds===undefined?[]:command.targetIds;
 if(!Array.isArray(targetIds)||targetIds.length>20||targetIds.some(x=>typeof x!=='string'||x.length>180))errors.push('invalid-target-list');
 let actor=null;
 if(command.actorId){
  actor=sr33FindActor(command.actorId);
  if(command.strictActor===true&&!actor)errors.push('actor-not-owned-or-not-found');
 }
 else if(command.strictActor===true)errors.push('actor-required');
 if(command.strictTargets===true&&Array.isArray(targetIds)){
  if(!targetIds.length)errors.push('target-required');
  for(const targetId of targetIds)if(!sr33FindTarget(targetId))errors.push('target-not-found:'+targetId);
 }
 let payload;
 try{
  payload=sr33Plain(command.payload||{});
  if(JSON.stringify(payload).length>SR33_LIMITS.maxPayloadChars)errors.push('command-payload-too-large');
 }catch(error){errors.push(String(error?.message||error));payload={};}
 const number=(name,min,max,required=false)=>{
  const value=payload[name];
  if(value===undefined&&!required)return;
  if(!Number.isFinite(Number(value))||Number(value)<min||Number(value)>max)errors.push('invalid-'+name);
 };
 if(command.type==='attack.resolve'){
  number('distanceFeet',0,100000,command.strictTargets===true);
  number('maxRangeFeet',0,100000,command.strictTargets===true);
  if(Number.isFinite(Number(payload.distanceFeet))&&Number.isFinite(Number(payload.maxRangeFeet))&&Number(payload.maxRangeFeet)>0&&Number(payload.distanceFeet)>Number(payload.maxRangeFeet))errors.push('target-out-of-range');
 }
 if(command.type==='saving_throw.resolve'){
  if(!['STR','DEX','CON','INT','WIS','CHA'].includes(String(payload.ability||'').toUpperCase()))errors.push('invalid-save-ability');
  number('dc',0,40);
 }
 if(command.type==='damage.apply')number('amount',0,1000000,true);
 if(command.type==='resource.spend'){
  number('amount',0.000001,1000000,true);
  if(typeof payload.resource!=='string'||!payload.resource.trim())errors.push('resource-name-required');
  else if(actor){
   const available=sr33ResourceAvailable(actor,payload.resource,payload.slotLevel);
   if(available===null)errors.push('unsupported-resource-precondition');
   else if(available<Number(payload.amount))errors.push('insufficient-resource');
  }else if(command.strictActor===true)errors.push('actor-required-for-resource-spend');
 }
 if(command.type==='action.economy.consume'){
  const action=String(payload.action||'').toLowerCase();
  if(!['action','bonusaction','reaction','movement','magic'].includes(action))errors.push('invalid-action-economy-cost');
  if(actor&&action==='action'&&actor.actionSpent===true)errors.push('action-already-spent');
  if(actor&&action==='bonusaction'&&actor.bonusActionSpent===true)errors.push('bonus-action-already-spent');
  if(actor&&action==='reaction'&&(actor.reactionAvailable===false||actor.reactionSpent===true))errors.push('reaction-unavailable');
 }
 if(command.type==='item.consume'){
  if(typeof payload.itemId!=='string'||!payload.itemId.trim())errors.push('item-id-required');
  number('quantity',1,1000000);
  if(actor&&payload.itemId&&command.strictActor===true){
   const item=(Array.isArray(actor.inventory)?actor.inventory:[]).find(x=>String(x?.id??x?.name??'')===String(payload.itemId));
   if(!item)errors.push('item-not-owned');
   else if(Number(item.count??item.quantity??1)<Number(payload.quantity??1))errors.push('insufficient-item-quantity');
  }
 }
 if(command.type==='spell.cast'){
  if(typeof payload.spellId!=='string'||!payload.spellId.trim()){
   if(!payload.entryPoint)errors.push('spell-id-required');
  }
  if(payload.slotLevel!==undefined)number('slotLevel',0,9);
 }
 if(command.type==='reward.grant'&&typeof payload.rewardId!=='string'&&!payload.entryPoint)errors.push('reward-id-required');
 if(command.type==='time.advance')number('minutes',0,10000000,true);
 if(command.type==='condition.apply'&&typeof payload.condition!=='string')errors.push('condition-name-required');
 if(command.type==='condition.remove'&&typeof payload.condition!=='string')errors.push('condition-name-required');
 if(command.type==='movement.apply'){
  number('distanceFeet',0,100000);
  number('maxMovementFeet',0,100000);
  if(Number.isFinite(Number(payload.distanceFeet))&&Number.isFinite(Number(payload.maxMovementFeet))&&Number(payload.distanceFeet)>Number(payload.maxMovementFeet))errors.push('movement-exceeds-available-speed');
 }
 if(command.type==='turn.advance'&&!payload.entryPoint&&!payload.turnId)errors.push('turn-identifier-required');
 if(Array.isArray(payload.preconditions)){
  if(payload.preconditions.length>20)errors.push('too-many-preconditions');
  for(const condition of payload.preconditions){
   const error=sr33ConditionFailure(actor,condition);
   if(error)errors.push(error);
  }
 }else if(payload.preconditions!==undefined)errors.push('invalid-preconditions');
 return errors;
}
function sr33ValidatePlan(plan){
 if(!sr33IsRecord(plan))return {ok:false,errors:['plan-not-an-object']};
 if(!Array.isArray(plan.commands)||!plan.commands.length||plan.commands.length>SR33_MAX_COMMANDS)return {ok:false,errors:['command-count-out-of-range']};
 const errors=[];
 plan.commands.forEach((command,index)=>sr33ValidateCommand(command,{strictPayload:true}).forEach(error=>errors.push('command['+index+']:'+error)));
 return {ok:errors.length===0,errors};
}
function sr33NormalizeRequest(request,ledger){
 if(!sr33IsRecord(request))throw new Error('request-not-an-object');
 const actionType=String(request.actionType||'');
 if(!SR33_ACTION_TYPES.includes(actionType))throw new Error('unknown-action-type');
 const expected=request.expectedRevision===undefined||request.expectedRevision===null?ledger.revision:Number(request.expectedRevision);
 if(!Number.isSafeInteger(expected)||expected<0)throw new Error('invalid-expected-revision');
 const actorId=request.actorId===undefined||request.actorId===null?'':String(request.actorId);
 if(actorId.length>180)throw new Error('invalid-actor-id');
 const targetIds=Array.isArray(request.targetIds)?request.targetIds.map(String):[];
 if(targetIds.length>20||targetIds.some(x=>x.length>180))throw new Error('invalid-target-list');
 const payload=sr33Plain(request.payload||{});
 const campaignId=String(request.campaignId||ledger.campaignId);
 if(campaignId!==ledger.campaignId)throw new Error('campaign-mismatch');
 const idempotencyKey=String(request.idempotencyKey||'');
 if(idempotencyKey.length>200)throw new Error('idempotency-key-too-long');
 const fingerprint=sr33Stable({campaignId,actionType,actorId,targetIds,expectedRevision:expected,payload});
 const key=idempotencyKey||('auto:'+expected+':'+sr33Hash(fingerprint));
 return {id:String(request.id||sr33Id('action')),campaignId,expectedRevision:expected,actorId,targetIds,
  actionType,idempotencyKey:key,fingerprint,payload,createdAt:String(request.createdAt||new Date().toISOString())};
}
function sr33SafeStoredResult(result,actionType,nextRevision){
 if(actionType==='time_advance'&&result===state?.campaign?.sr18){
  return {kind:'state-reference',path:'campaign.sr18',revision:nextRevision};
 }
 let value;
 if(result===undefined)value={kind:'undefined'};
 else value=sr33Plain(result,0,SR33_MAX_RESULT_CHARS,'result-string-too-long');
 const encoded=JSON.stringify(value);
 if(typeof encoded!=='string'||encoded.length>SR33_MAX_RESULT_CHARS)throw new Error('result-not-replayable-or-too-large');
 return value;
}
function sr33ReplayStoredResult(stored,committedRevision,currentRevision){
 if(stored?.kind==='undefined')return {available:true,value:undefined};
 if(stored?.kind==='state-reference'){
  if(Number(committedRevision)!==Number(currentRevision)||Number(stored.revision)!==Number(committedRevision))return {available:false,value:undefined};
  const found=sr33ReadPath(state,String(stored.path||''));
  return {available:found.ok,value:found.ok?found.value:undefined};
 }
 return {available:true,value:sr33Clone(stored)};
}
function sr33Restore(snapshot){
 if(typeof state!=='object'||!state)return false;
 for(const key of Object.keys(state))delete state[key];
 for(const [key,value] of Object.entries(snapshot))state[key]=value;
 return true;
}
function sr33FlushEffects(){
 const stats={persisted:false,rendered:false,broadcast:false,synced:false,narrated:false};
 const effects=SR33_ACTIVE_TX?.effects;
 if(!effects)return stats;
 const invoke=(kind,call)=>{
  SR33_FLUSHING_KIND=kind;
  try{return (call?.fn||SR33_SIDE_EFFECTS[kind])?.apply(call?.receiver,call?.args||[]);}
  finally{SR33_FLUSHING_KIND='';}
 };
 const persist=()=>{
  const calls=effects.save.splice(0);
  const call=calls[calls.length-1]||{fn:SR33_SIDE_EFFECTS.save,args:[],receiver:null};
  if(typeof call.fn!=='function')return;
  try{invoke('save',call);stats.persisted=true;SR33_EFFECT_STATS.savesFlushed++;}
  catch(error){
   stats.saveError=String(error?.message||error);
   throw new Error('transaction-persistence-failed: '+stats.saveError);
  }
 };
 SR33_FLUSHING=true;
 try{
  let saveRequired=typeof SR33_SIDE_EFFECTS.save==='function';
  let steps=0;
  while(saveRequired||effects.save.length||effects.calls.length||effects.render.length){
   if(++steps>1000){stats.effectQueueTruncated=true;break;}
   if(saveRequired||effects.save.length){
    persist();
    saveRequired=false;
    continue;
   }
   if(effects.calls.length){
    const call=effects.calls.shift();
    try{
     invoke(call.kind,call);
     if(call.kind==='sync'){stats.synced=true;SR33_EFFECT_STATS.syncsFlushed++;}
     else if(call.kind==='broadcast'){stats.broadcast=true;SR33_EFFECT_STATS.broadcastsFlushed++;}
    }catch(error){
     const key=call.kind==='sync'?'sync':call.kind==='broadcast'?'broadcast':'effect';
     stats[key+'Error']=String(error?.message||error);
    }
    continue;
   }
   if(effects.render.length){
    const calls=effects.render.splice(0);
    const call=calls[calls.length-1];
    try{invoke('render',call);stats.rendered=true;SR33_EFFECT_STATS.rendersFlushed++;}
    catch(error){stats.renderError=String(error?.message||error);}
    continue;
   }
  }
  if(effects.narration){
   try{
    const deferred=effects.narration;
    deferred.original.apply(null,deferred.args);
    stats.narrated=true;
   }catch(error){stats.narrationError=String(error?.message||error);}
  }
 }finally{SR33_FLUSHING=false;SR33_FLUSHING_KIND='';}
 return stats;
}
function sr33DeferEffect(kind,prior,args,receiver){
 if(typeof prior!=='function')return undefined;
 if(SR33_ACTIVE_TX&&(!SR33_FLUSHING||SR33_FLUSHING_KIND!==kind)){
  const effects=SR33_ACTIVE_TX.effects;
  const call={kind,fn:prior,args:Array.isArray(args)?args:[],receiver};
  if(kind==='save'){
   if(!Array.isArray(effects.save))effects.save=[];
   effects.save.push(call);
  }else if(kind==='render'){
   if(!Array.isArray(effects.render))effects.render=[];
   effects.render.push(call);
  }else{
   if(!Array.isArray(effects.calls))effects.calls=[];
   effects.calls.push(call);
  }
  return true;
 }
 return prior.apply(receiver,args);
}
function sr33RunTransaction(requestInput,planInput,execute){
 if(typeof execute!=='function')return {status:'rejected',reason:'executor-required'};
 if(execute.constructor?.name==='AsyncFunction')return {status:'rejected',reason:'async-executor-not-allowed'};
 if(SR33_ACTIVE_TX){
  const nested=sr33ValidatePlan(planInput);
  if(!nested.ok)return {status:'rejected',reason:'invalid-command',errors:nested.errors};
  SR33_ACTIVE_TX.nestedCalls++;
  if(SR33_ACTIVE_TX.commands.length+planInput.commands.length>SR33_MAX_COMMANDS)throw new Error('Nested action exceeds transaction command limit.');
  for(const command of planInput.commands)SR33_ACTIVE_TX.commands.push(sr33Clone(command));
  try{return {status:'nested',result:execute()};}
  catch(error){throw error;}
 }
 const ledger=sr33CurrentLedger();
 if(!ledger)return {status:'rejected',reason:'transaction-ledger-invalid'};
 let request;
 try{request=sr33NormalizeRequest(requestInput,ledger);}
 catch(error){return {status:'rejected',reason:String(error?.message||error)};}
 const duplicate=ledger.transactions.find(tx=>tx.idempotencyKey===request.idempotencyKey);
 if(duplicate){
  if(duplicate.fingerprint!==request.fingerprint)return {status:'rejected',reason:'idempotency-key-conflict',transactionId:duplicate.id};
  const replayed=sr33ReplayStoredResult(duplicate.result,duplicate.revision,ledger.revision);
  return {status:'replayed',transactionId:duplicate.id,revision:duplicate.revision,result:replayed.value,resultAvailable:replayed.available};
 }
 if(request.expectedRevision!==ledger.revision)return {status:'rejected',reason:'stale-revision',expectedRevision:request.expectedRevision,currentRevision:ledger.revision};
 if(ledger.transactions.length>=SR33_MAX_TRANSACTIONS||ledger.events.length>=SR33_MAX_EVENTS)return {status:'rejected',reason:'transaction-ledger-capacity-reached'};
 let plan;
 try{plan=sr33Clone(planInput);}
 catch(error){return {status:'rejected',reason:'invalid-plan-data'};}
 const validation=sr33ValidatePlan(plan);
 if(!validation.ok)return {status:'rejected',reason:'invalid-command',errors:validation.errors};
 let snapshot,serializedBefore;
 try{
  serializedBefore=JSON.stringify(state);
  if(typeof serializedBefore!=='string'||serializedBefore.length>SR33_LIMITS.maxSnapshotChars)throw new Error('state-snapshot-too-large');
  snapshot=JSON.parse(serializedBefore);
 }catch(error){return {status:'rejected',reason:'state-snapshot-unavailable',detail:String(error?.message||error)};}
 const previousRevision=ledger.revision;
 const tx={
  id:sr33Id('transaction'),request,commands:plan.commands.map(sr33Clone),
  nestedCalls:0,effects:{save:[],render:[],calls:[],narration:null}
 };
 SR33_ACTIVE_TX=tx;
 let result;
 try{
  result=execute(plan,request);
  if(result&&typeof result.then==='function'){
   sr33Restore(snapshot);SR33_EFFECT_STATS.rollbacks++;
   SR33_ACTIVE_TX=null;
   return {status:'rejected',reason:'async-executor-not-allowed',revision:previousRevision};
  }
  const serializedAfter=JSON.stringify(state);
  if(serializedAfter===serializedBefore){
   sr33Restore(snapshot);SR33_EFFECT_STATS.rollbacks++;
   SR33_ACTIVE_TX=null;
   return {status:'aborted',reason:'no-state-change',revision:previousRevision};
  }
  const storedResult=sr33SafeStoredResult(result,request.actionType,previousRevision+1);
  const currentCampaign=state?.campaign;
  const currentLedger=sr33EnsureLedger(currentCampaign);
  if(!currentLedger||currentLedger.revision!==previousRevision)throw new Error('transaction-ledger-changed-during-execution');
  if(currentLedger.transactions.length>=SR33_MAX_TRANSACTIONS||currentLedger.events.length>=SR33_MAX_EVENTS)throw new Error('transaction-ledger-capacity-reached');
  const nextRevision=previousRevision+1;
  const timestamp=new Date().toISOString();
  const event={
   id:sr33Id('event'),sequence:currentLedger.nextSequence++,campaignId:request.campaignId,
   revision:nextRevision,type:'campaign.action.committed',actionType:request.actionType,
   actionId:request.id,transactionId:tx.id,actorId:request.actorId||null,
   targetIds:request.targetIds.slice(),commandTypes:[...new Set(tx.commands.map(command=>command.type))],
   ruleRefs:[...new Set(tx.commands.map(command=>command.ruleRef).filter(Boolean))],
   summary:String(plan.summary||request.actionType).slice(0,240),createdAt:timestamp
  };
  const transaction={
   id:tx.id,actionId:request.id,idempotencyKey:request.idempotencyKey,fingerprint:request.fingerprint,
   actionType:request.actionType,actorId:request.actorId||null,targetIds:request.targetIds.slice(),
   expectedRevision:previousRevision,revision:nextRevision,eventId:event.id,
   commandTypes:[...new Set(tx.commands.map(command=>command.type))],
   result:storedResult,createdAt:timestamp
  };
  currentLedger.events.push(event);
  currentLedger.transactions.push(transaction);
  currentLedger.revision=nextRevision;
  state.campaign.sr33=currentLedger;
  const effects=sr33FlushEffectsWith(tx);
  SR33_EFFECT_STATS.commits++;
  SR33_ACTIVE_TX=null;
  return {status:'committed',transactionId:tx.id,actionId:request.id,revision:nextRevision,eventId:event.id,result,effects};
 }catch(error){
  sr33Restore(snapshot);
  SR33_EFFECT_STATS.rollbacks++;
  SR33_ACTIVE_TX=null;
  throw error;
 }
}
function sr33FlushEffectsWith(tx){
 const previous=SR33_ACTIVE_TX;
 SR33_ACTIVE_TX=tx;
 const result=sr33FlushEffects();
 SR33_ACTIVE_TX=previous;
 return result;
}
function sr33BuildCommand(actionType,details){
 const payload={entryPoint:String(details.entryPoint||actionType)};
 const input=details.payload||{};
 for(const [key,value] of Object.entries(input))if(value!==undefined)payload[key]=value;
 let type='legacy.invoke';
 if(actionType==='player_action'||actionType==='feature_use')type='action.resolve';
 else if(actionType==='player_attack'||actionType==='hero_action')type='attack.resolve';
 else if(actionType==='spell_cast')type='spell.cast';
 else if(actionType==='item_use')type='item.consume';
 else if(actionType==='damage')type='damage.apply';
 else if(actionType==='reward')type='reward.grant';
 else if(actionType==='time_advance'||actionType==='short_rest'||actionType==='long_rest')type='time.advance';
 else if(actionType==='monster_turn'||actionType==='monster_action'||actionType==='death_save')type='turn.advance';
 return {type,actorId:details.actorId||undefined,targetIds:(details.targetIds||[]).slice(0,20),
  strictActor:!!details.actorId&&!!sr33FindActor(details.actorId),strictTargets:details.strictTargets===true,payload,ruleRef:details.ruleRef||undefined};
}
function sr33RunLegacy(actionType,details,execute){
 if(SR33_ACTIVE_TX){
  const detail=details||{};
  const actor=sr33IsRecord(detail.actor)?detail.actor:state?.character;
  const actorId=sr33EntityKey(actor);
  const targetIds=(Array.isArray(detail.targets)?detail.targets:[]).map(sr33EntityKey).filter(Boolean);
  const command=sr33BuildCommand(actionType,{...detail,actorId,targetIds});
  const errors=sr33ValidateCommand(command);
  if(errors.length)throw new Error('Nested command rejected: '+errors.join(', '));
  if(SR33_ACTIVE_TX.commands.length>=SR33_MAX_COMMANDS)throw new Error('Nested action exceeds transaction command limit.');
  SR33_ACTIVE_TX.commands.push(command);
  SR33_ACTIVE_TX.nestedCalls++;
  return {status:'nested',result:execute()};
 }
 const ledger=sr33CurrentLedger();
 if(!ledger)return {status:'rejected',reason:'transaction-ledger-invalid'};
 const detail=details||{};
 const actor=sr33IsRecord(detail.actor)?detail.actor:state?.character;
 const actorId=sr33EntityKey(actor);
 const targetIds=(Array.isArray(detail.targets)?detail.targets:[]).map(sr33EntityKey).filter(Boolean);
 const payload=sr33Plain(detail.payload||{});
 const request={
  id:detail.actionId||sr33Id('action'),campaignId:ledger.campaignId,
  expectedRevision:detail.expectedRevision===undefined?ledger.revision:detail.expectedRevision,
  idempotencyKey:detail.idempotencyKey||detail.actionId||undefined,
  actorId,targetIds,actionType,payload
 };
 const command=sr33BuildCommand(actionType,{...detail,actorId,targetIds});
 const plan={summary:String(detail.summary||detail.entryPoint||actionType).slice(0,240),commands:[command]};
 return sr33RunTransaction(request,plan,execute);
}
function sr33WrapFunction(original,actionType,describe){
 if(typeof original!=='function')return original;
 return function(...args){
  const detail=typeof describe==='function'?describe(args)||{}:{};
  const tx=sr33RunLegacy(actionType,detail,()=>original.apply(this,args));
  if(tx.status==='committed'||tx.status==='replayed'||tx.status==='nested')return tx.result;
  if(tx.status==='rejected'&&typeof toast==='function'){
   const failure=String(tx.errors?.[0]||tx.reason||'transaction validation failed');
   const distance=Number(detail?.payload?.distanceFeet),maximum=Number(detail?.payload?.maxRangeFeet);
   let message;
   if(tx.reason==='stale-revision'){
    message='The campaign changed while this action was being prepared. Submit the action again.';
   }else if(tx.reason==='idempotency-key-conflict'){
    message='This action ID was already used for a different request. Submit it again as a new action.';
   }else if(failure.includes('target-out-of-range')&&Number.isFinite(distance)&&Number.isFinite(maximum)){
    message=String(detail?.entryPoint||'').toLowerCase().includes('spell')
     ?'That spell reaches '+maximum+' ft.'
     :'Target is '+distance+' ft away; your weapon reaches '+maximum+' ft.';
   }else{
    message='Action was not applied: '+failure.slice(0,180);
   }
   try{toast(message);}catch(error){}
  }
  return false;
 };
}
function sr33Descriptor(entryPoint,args,kind){
 const first=args?.[0],options=args?.[1]&&sr33IsRecord(args[1])?args[1]:{};
 const actor=first?.character||first||state?.character;
 const target=first?.target||args?.[2]||null;
 const detail={entryPoint,actor,summary:entryPoint,targets:target&&typeof target==='object'?[target]:[],
  expectedRevision:options.expectedRevision??options.expectedCampaignRevision??options.sr33ExpectedRevision,
  actionId:options.actionId??options.sr33ActionId,
  idempotencyKey:options.idempotencyKey};
 if(kind==='player_action'){
  detail.actor=state?.character;detail.summary=String(args[0]||'').slice(0,180);
  detail.expectedRevision=options.expectedRevision??options.expectedCampaignRevision??options.sr33ExpectedRevision;
  detail.actionId=options.actionId??options.sr33ActionId;detail.idempotencyKey=options.idempotencyKey;
  detail.payload={actionText:String(args[0]||'').slice(0,500),mode:String(options.mode||'auto')};
  if(options.target)detail.targets=[{name:String(options.target)}];
 }else if(kind==='reward'){
  detail.actor=state?.character;detail.summary=String(args[1]||'Reward').slice(0,180);
  detail.payload={amount:Number(args[0])||0,reason:String(args[1]||'').slice(0,160),rewardId:String(args[2]||'').slice(0,180)};
 }else if(kind==='damage'){
  detail.actor=entryPoint==='damagePlayer'?state?.character:(first?.character||first||state?.character);
  const amount=entryPoint==='damagePlayer'?args[0]:args[1]??args[0];
  const damageType=entryPoint==='damagePlayer'?args[1]:args[2]||args[1]||'physical';
  detail.summary=entryPoint+' '+String(amount??'').slice(0,50);
  detail.payload={amount:Math.max(0,Number(amount)||0),damageType:String(damageType||'physical').slice(0,40)};
 }else if(kind==='spell_cast'){
  detail.actor=first?.character||first||state?.character;
  detail.summary=entryPoint;
  detail.payload={spellId:String(args.find(x=>typeof x==='string')||'').slice(0,160)||undefined};
 }else if(kind==='item_use'){
  detail.actor=first?.character||first||state?.character;
  detail.summary=entryPoint;
  detail.payload={itemId:String(args.find(x=>typeof x==='string')||'').slice(0,160)||undefined,quantity:1};
 }else if(kind==='time_advance'){
  detail.actor=first?.character||first||state?.character;
  detail.summary=entryPoint;
  detail.payload={minutes:Math.max(0,Number(args.find(x=>typeof x==='number'))||0),entryPoint};
 }else if(kind==='monster_turn'||kind==='monster_action'){
  detail.actor=(entryPoint==='sr10EnemyTurn'||entryPoint==='sr18MonsterTurnSolo')&&Number.isInteger(Number(first?.index))
   ?state?.combat?.enemies?.[Number(first.index)]||state?.character
   :first||state?.character;
  detail.summary=String(detail.actor?.name||entryPoint).slice(0,180);
  detail.targets=target&&typeof target==='object'?[target]:[];
  detail.payload={entryPoint,turnId:String(state?.combat?.round||0)+':'+String(first?.id||first?.name||'actor')};
 }else if(kind==='player_attack'||kind==='hero_action'){
  detail.actor=first?.character||first||state?.character;
  detail.summary=entryPoint;
  detail.payload={entryPoint,attackId:String(args.find(x=>typeof x==='string')||'').slice(0,160)};
 }else{
  detail.summary=entryPoint;detail.payload={entryPoint};
 }
 return detail;
}

/* Defer persistence and external sync until the transaction has committed. */
try{
 if(typeof save==='function'){
  const SR33_SAVE_ORIGINAL=save;
  SR33_SIDE_EFFECTS.save=()=>SR33_SAVE_ORIGINAL();
  save=function(...args){return sr33DeferEffect('save',SR33_SAVE_ORIGINAL,args,this);};
 }
}catch(error){}
try{
 if(typeof render==='function'){
  const SR33_RENDER_ORIGINAL=render;SR33_SIDE_EFFECTS.render=()=>SR33_RENDER_ORIGINAL();
  render=function(...args){return sr33DeferEffect('render',SR33_RENDER_ORIGINAL,args,this);};
 }
}catch(error){}
try{
 if(typeof sr4Broadcast==='function'){
  const SR33_BROADCAST_ORIGINAL=sr4Broadcast;SR33_SIDE_EFFECTS.broadcast=()=>SR33_BROADCAST_ORIGINAL();
  sr4Broadcast=function(...args){return sr33DeferEffect('broadcast',SR33_BROADCAST_ORIGINAL,args,this);};
 }
}catch(error){}
try{
 if(typeof sr4QueueSync==='function'){
  const SR33_SYNC_ORIGINAL=sr4QueueSync;SR33_SIDE_EFFECTS.sync=()=>SR33_SYNC_ORIGINAL();
  sr4QueueSync=function(...args){return sr33DeferEffect('sync',SR33_SYNC_ORIGINAL,args,this);};
 }
}catch(error){}

/* One outer action commits once; inner legacy helpers contribute to that transaction. */
if(typeof sr16RecordPlayerAction==='function'){
 const prior=sr16RecordPlayerAction;
 sr16RecordPlayerAction=sr33WrapFunction(prior,'player_action',args=>sr33Descriptor('sr16RecordPlayerAction',args,'player_action'));
}
if(typeof sr21ResolvePlayerAction==='function'){
 const prior=sr21ResolvePlayerAction;
 sr21ResolvePlayerAction=sr33WrapFunction(prior,'player_action',args=>sr33Descriptor('sr21ResolvePlayerAction',args,'player_action'));
 if(globalThis.__SR21_TEST)globalThis.__SR21_TEST.resolve=sr21ResolvePlayerAction;
}
if(typeof sr23ResolvePlayerAction==='function'){
 const prior=sr23ResolvePlayerAction;
 sr23ResolvePlayerAction=sr33WrapFunction(prior,'player_action',args=>sr33Descriptor('sr23ResolvePlayerAction',args,'player_action'));
 if(globalThis.__SR23_TEST)globalThis.__SR23_TEST.resolve=sr23ResolvePlayerAction;
}
if(typeof sr23NarrateWithModel==='function'){
 const prior=sr23NarrateWithModel;
 sr23NarrateWithModel=function(...args){
  if(SR33_ACTIVE_TX&&!SR33_FLUSHING){
   SR33_ACTIVE_TX.effects.narration={original:prior,args};
   return undefined;
  }
  return prior.apply(this,args);
 };
}
if(typeof sr11HeroAttack==='function'){
 const prior=sr11HeroAttack;sr11HeroAttack=sr33WrapFunction(prior,'player_attack',args=>sr33Descriptor('sr11HeroAttack',args,'player_attack'));
}
if(typeof playerAttack==='function'){
 const prior=playerAttack;playerAttack=sr33WrapFunction(prior,'player_attack',args=>sr33Descriptor('playerAttack',args,'player_attack'));
}
if(typeof sr12HeroAction==='function'){
 const prior=sr12HeroAction;sr12HeroAction=sr33WrapFunction(prior,'hero_action',args=>sr33Descriptor('sr12HeroAction',args,'hero_action'));
}
if(typeof sr14CastSpellComplete==='function'){
 const prior=sr14CastSpellComplete;sr14CastSpellComplete=sr33WrapFunction(prior,'spell_cast',args=>sr33Descriptor('sr14CastSpellComplete',args,'spell_cast'));
}
if(typeof sr14RunFeature==='function'){
 const prior=sr14RunFeature;sr14RunFeature=sr33WrapFunction(prior,'feature_use',args=>sr33Descriptor('sr14RunFeature',args,'feature_use'));
 if(globalThis.__SR14_TEST)globalThis.__SR14_TEST.runFeature=sr14RunFeature;
}
if(typeof longRest==='function'){
 const prior=longRest;longRest=sr33WrapFunction(prior,'long_rest',args=>sr33Descriptor('longRest',args,'time_advance'));
}
if(typeof shortRest==='function'){
 const prior=shortRest;shortRest=sr33WrapFunction(prior,'short_rest',args=>sr33Descriptor('shortRest',args,'time_advance'));
}
if(typeof sr10EnemyTurn==='function'){
 const prior=sr10EnemyTurn;sr10EnemyTurn=sr33WrapFunction(prior,'monster_turn',args=>sr33Descriptor('sr10EnemyTurn',args,'monster_turn'));
}
if(typeof sr12EnemyTurn==='function'){
 const prior=sr12EnemyTurn;sr12EnemyTurn=sr33WrapFunction(prior,'monster_turn',args=>sr33Descriptor('sr12EnemyTurn',args,'monster_turn'));
}
if(typeof sr18MonsterTurnSolo==='function'){
 const prior=sr18MonsterTurnSolo;sr18MonsterTurnSolo=sr33WrapFunction(prior,'monster_turn',args=>sr33Descriptor('sr18MonsterTurnSolo',args,'monster_turn'));
}
if(typeof sr18ResolveMonsterAction==='function'){
 const prior=sr18ResolveMonsterAction;sr18ResolveMonsterAction=sr33WrapFunction(prior,'monster_action',args=>sr33Descriptor('sr18ResolveMonsterAction',args,'monster_action'));
}
if(typeof sr21AwardLegacyXP==='function'){
 const prior=sr21AwardLegacyXP;sr21AwardLegacyXP=sr33WrapFunction(prior,'reward',args=>sr33Descriptor('sr21AwardLegacyXP',args,'reward'));
 if(globalThis.__SR21_TEST)globalThis.__SR21_TEST.awardLegacy=sr21AwardLegacyXP;
}
if(typeof damagePlayer==='function'){
 const prior=damagePlayer;damagePlayer=sr33WrapFunction(prior,'damage',args=>sr33Descriptor('damagePlayer',args,'damage'));
}
if(typeof sr12DamageHero==='function'){
 const prior=sr12DamageHero;sr12DamageHero=sr33WrapFunction(prior,'damage',args=>sr33Descriptor('sr12DamageHero',args,'damage'));
}
if(typeof sr12ApplyDamage==='function'){
 const prior=sr12ApplyDamage;sr12ApplyDamage=sr33WrapFunction(prior,'damage',args=>sr33Descriptor('sr12ApplyDamage',args,'damage'));
}
if(typeof sr18AdvanceWorld==='function'){
 const prior=sr18AdvanceWorld;sr18AdvanceWorld=sr33WrapFunction(prior,'time_advance',args=>sr33Descriptor('sr18AdvanceWorld',args,'time_advance'));
}
if(typeof sr21SetObjective==='function'){
 const prior=sr21SetObjective;sr21SetObjective=sr33WrapFunction(prior,'campaign_update',args=>sr33Descriptor('sr21SetObjective',args,'custom'));
 if(globalThis.__SR21_TEST)globalThis.__SR21_TEST.setObjective=sr21SetObjective;
}

/* Optional legacy inventory entry points are wrapped only when present. */
if(typeof useItem==='function'){const prior=useItem;useItem=sr33WrapFunction(prior,'item_use',args=>sr33Descriptor('useItem',args,'item_use'));}
if(typeof useInventoryItem==='function'){const prior=useInventoryItem;useInventoryItem=sr33WrapFunction(prior,'item_use',args=>sr33Descriptor('useInventoryItem',args,'item_use'));}
if(typeof sr14UseItem==='function'){const prior=sr14UseItem;sr14UseItem=sr33WrapFunction(prior,'item_use',args=>sr33Descriptor('sr14UseItem',args,'item_use'));}
if(typeof consumeItem==='function'){const prior=consumeItem;consumeItem=sr33WrapFunction(prior,'item_use',args=>sr33Descriptor('consumeItem',args,'item_use'));}

globalThis.__SR33_TEST={
 version:SR33_VERSION,schema:SR33_SCHEMA,commandTypes:SR33_COMMAND_TYPES.slice(),
 ensure:()=>sr33CurrentLedger(),revision:sr33Revision,validateCommand:sr33ValidateCommand,
 validatePlan:sr33ValidatePlan,run:sr33RunTransaction,runLegacy:sr33RunLegacy,
 buildRequest:(actionType,detail={})=>{
  const ledger=sr33CurrentLedger();if(!ledger)return null;
  const actor=detail.actor||state?.character,actorId=sr33EntityKey(actor);
  const request={id:detail.actionId||sr33Id('action'),campaignId:ledger.campaignId,
   expectedRevision:detail.expectedRevision===undefined?ledger.revision:detail.expectedRevision,
   idempotencyKey:detail.idempotencyKey,actorId,targetIds:(detail.targets||[]).map(sr33EntityKey).filter(Boolean),
   actionType,payload:detail.payload||{}};
  return sr33NormalizeRequest(request,ledger);
 },
 get events(){return sr33CurrentLedger()?.events||[];},
 get transactions(){return sr33CurrentLedger()?.transactions||[];},
 effects:()=>({...SR33_EFFECT_STATS}),
 get state(){return state;},set state(value){state=value;}
};
