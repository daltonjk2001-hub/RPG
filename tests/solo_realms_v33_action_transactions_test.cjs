#!/usr/bin/env node
// V33: revisioned command transactions, replay safety, rollback, persistence and live action integration.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','Solo_Realms_V18_Main.html'),'utf8');
const scripts=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]);
if(scripts.length!==1)throw new Error('Expected one self-contained game runtime.');
function el(id=''){
 return {id,innerHTML:'',textContent:'',value:'',checked:false,dataset:{},style:{},attrs:{},files:[],
  classList:{add(){},remove(){},contains(){return false},toggle(){}},addEventListener(){},removeEventListener(){},
  appendChild(){},setAttribute(k,v){this.attrs[k]=String(v);},getAttribute(k){return this.attrs[k]??null;},
  click(){},querySelector(){return null},querySelectorAll(){return []},focus(){},closest(){return null;}};
}
const app=el('app'),body=el('body'),head=el('head'),toast=el('toast');
const nodes=new Map([['app',app],['toast',toast]]);
const document={title:'',body,head,getElementById(id){return nodes.get(id)||null;},querySelector(){return null;},querySelectorAll(){return [];},createElement(tag){return el(tag);},addEventListener(){}};
const storage=new Map(),session=new Map(),math=Object.create(Math);math.random=()=>0.49;
const context={
 console,document,window:{},location:{protocol:'https:',search:'',href:'https://example.invalid/'},
 localStorage:{getItem(k){return storage.has(k)?storage.get(k):null;},setItem(k,v){storage.set(k,String(v));},removeItem(k){storage.delete(k);}},
 sessionStorage:{getItem(k){return session.has(k)?session.get(k):null;},setItem(k,v){session.set(k,String(v));},removeItem(k){session.delete(k);}},
 URLSearchParams,URL,Blob,FileReader:function(){},setTimeout,clearTimeout,Math:math,Date,JSON,Map,Set,Array,Object,String,Number,Boolean,RegExp,Error,Promise,Intl,
 performance:{now:()=>0},navigator:{onLine:true},crypto:require('node:crypto').webcrypto,AbortController,
 fetch:async()=>{throw Error('Unexpected network request in V33 transaction tests.');}
};
context.globalThis=context;
vm.runInNewContext(scripts[0],context,{timeout:60000,filename:'Solo_Realms_V33_Action_Transactions'});
const T33=context.__SR33_TEST,T23=context.__SR23_TEST,T21=context.__SR21_TEST,T20=context.__SR20_TEST,T22=context.__SR22_TEST,T18=context.__SR18_TEST;
if(!T33||T33.version!=='33.0.0'||!T23||!T21||!T20||!T22||!T18)throw new Error('V33 or required runtime test interfaces are missing.');
const checks=[];
function assert(name,value,detail=''){checks.push({name,pass:!!value,detail:String(detail||'')});}
const clone=value=>JSON.parse(JSON.stringify(value));
function hero(extra={}){
 return {id:'hero-33',name:'V33 Tester',classId:'Rogue',ancestry:'Human',level:5,classLevels:{Rogue:5},
  stats:{STR:10,DEX:16,CON:12,INT:14,WIS:12,CHA:10},hp:30,maxHp:30,xp:0,gold:20,
  proficiencies:['Stealth','Investigation','Deception','Persuasion','Survival'],expertise:['Stealth'],
  inventory:[{id:'ration-1',name:'Rations',type:'supply',count:2}],spells:[],conditions:[],activeEffects:[],
  actionSpent:false,bonusActionSpent:false,reactionAvailable:true,...extra};
}
function state(extraCampaign={}){
 return {character:hero(),campaign:{id:'v33-campaign',day:1,chapter:1,region:'Ashen Vale',location:'Old Road',
  title:'The Lost Cistern',npcs:[{id:'mara',name:'Mara Venn',role:'Innkeeper',faction:'Free Traders',relationship:0}],
  companions:[],sideQuests:[],mainQuest:{title:'Find the hidden cistern',goal:'Search the old watchtower',progress:0,target:2},
  ...extraCampaign},log:[],combat:null,view:'adventure'};
}
function install(){
 T33.state=state();
 T20.ensure();T21.ensure();
 return T33.state;
}
function request(key,expectedRevision=T33.revision(),payload={}) {
 return T33.buildRequest('custom',{actor:T33.state.character,expectedRevision,idempotencyKey:key,payload});
}
function plan(command,summary='V33 test command'){
 return {summary,commands:[command]};
}
function command(type='legacy.invoke',extra={}){
 return {type,actorId:'hero-33',strictActor:true,payload:{entryPoint:'v33-test'},...extra};
}
try{
 install();
 assert('V33 versioned transaction API is present',
  T33.version==='33.0.0'&&T33.schema==='solo-realms-v33-transaction-v1'&&typeof T33.run==='function'&&typeof T33.validatePlan==='function');

 const startRevision=T33.revision(),firstRequest=request('v33:commit-once',startRevision,{kind:'damage-test'});
 const first=T33.run(firstRequest,plan(command()),()=>{
  T33.state.character.hp-=1;
  return {remainingHP:T33.state.character.hp,kind:'committed-result'};
 });
 assert('A valid action commits once and increments campaign revision',
  first.status==='committed'&&first.revision===startRevision+1&&T33.state.character.hp===29);
 assert('Commit appends one immutable event and one transaction journal record',
  T33.events.length===1&&T33.transactions.length===1&&T33.events[0].transactionId===first.transactionId&&T33.events[0].revision===1);
 assert('Commit persistence is flushed after the transaction journal is appended',
  T33.effects().savesFlushed>=1&&storage.size>0);

 const beforeReplay={hp:T33.state.character.hp,revision:T33.revision(),events:T33.events.length};
 const replay=T33.run(firstRequest,plan(command()),()=>{
  T33.state.character.hp-=10;
  return {remainingHP:T33.state.character.hp};
 });
 assert('An exact retry replays the stored result without executing again',
  replay.status==='replayed'&&T33.state.character.hp===beforeReplay.hp&&T33.revision()===beforeReplay.revision&&T33.events.length===beforeReplay.events);
 assert('Reusing an idempotency key for a different request is rejected',
  T33.run(request('v33:commit-once',startRevision,{kind:'different'}),plan(command()),()=>true).reason==='idempotency-key-conflict');

 const stale=T33.run(request('v33:stale-write',startRevision,{kind:'stale'}),plan(command()),()=>{T33.state.character.hp-=5;return true;});
 assert('A stale expected campaign revision is rejected before execution',
  stale.status==='rejected'&&stale.reason==='stale-revision'&&T33.state.character.hp===29);

 const outOfRange=T33.run(request('v33:out-of-range'),plan(command('attack.resolve',{
  targetIds:['mara'],strictTargets:true,payload:{entryPoint:'attack',distanceFeet:60,maxRangeFeet:30}
 })),()=>{throw Error('Out-of-range executor must not run');});
 assert('An attack command outside its declared maximum range is rejected',
  outOfRange.status==='rejected'&&outOfRange.errors?.some(x=>x.includes('target-out-of-range')));

 const unknownTarget=T33.run(request('v33:unknown-target'),plan(command('attack.resolve',{
  targetIds:['missing-target'],strictTargets:true,payload:{entryPoint:'attack',distanceFeet:5,maxRangeFeet:5}
 })),()=>{throw Error('Unknown-target executor must not run');});
 assert('Strict target ownership rejects unresolved target identifiers',
  unknownTarget.status==='rejected'&&unknownTarget.errors?.some(x=>x.includes('target-not-found')));

 const insufficient=T33.run(request('v33:insufficient-resource'),plan(command('resource.spend',{
  payload:{resource:'gold',amount:99}
 })),()=>{throw Error('Insufficient-resource executor must not run');});
 assert('Resource spending checks the actor ledger before commitment',
  insufficient.status==='rejected'&&insufficient.errors?.some(x=>x.includes('insufficient-resource')));

 const missingItem=T33.run(request('v33:missing-item'),plan(command('item.consume',{
  payload:{itemId:'missing-potion',quantity:1}
 })),()=>{throw Error('Missing-item executor must not run');});
 assert('Item use rejects items the actor does not own',
  missingItem.status==='rejected'&&missingItem.errors?.some(x=>x.includes('item-not-owned')));

 T33.state.character.actionSpent=true;
 const actionUsed=T33.run(request('v33:used-action'),plan(command('action.economy.consume',{
  payload:{action:'action'}
 })),()=>{throw Error('Spent-action executor must not run');});
 assert('Action-economy validation rejects an already spent Action',
  actionUsed.status==='rejected'&&actionUsed.errors?.some(x=>x.includes('action-already-spent')));
 T33.state.character.actionSpent=false;

 const precondition=T33.run(request('v33:precondition'),plan(command('condition.apply',{
  payload:{condition:'frightened',preconditions:[{path:'hp',op:'gte',value:99}]}
 })),()=>{throw Error('Failed-precondition executor must not run');});
 assert('Command preconditions are checked against canonical actor state',
  precondition.status==='rejected'&&precondition.errors?.some(x=>x.includes('precondition-failed')));

 const priorHP=T33.state.character.hp,priorRevision=T33.revision();
 let caught=false;
 try{
  T33.run(request('v33:throw-rollback'),plan(command()),()=>{
   T33.state.character.hp=1;
   throw Error('injected transaction failure');
  });
 }catch(error){caught=/injected transaction failure/.test(error.message);}
 assert('An exception rolls back partial state mutations and preserves revision',
  caught&&T33.state.character.hp===priorHP&&T33.revision()===priorRevision);

 const noChange=T33.run(request('v33:no-change'),plan(command()),()=>false);
 assert('An action rejected without changing state aborts without a revision',
  noChange.status==='aborted'&&T33.revision()===priorRevision);

 const falseResult=T33.run(request('v33/false-but-committed'),plan(command()),()=>{
  T33.state.character.actionSpent=true;
  return false;
 });
 assert('A false-valued gameplay outcome still commits when it changes state',
  falseResult.status==='committed'&&T33.state.character.actionSpent===true&&T33.revision()===priorRevision+1);

 const beforeAsync={hp:T33.state.character.hp,revision:T33.revision()};
 const asyncResult=T33.run(request('v33:async-rejected'),plan(command()),async()=>{
  T33.state.character.hp=2;
  return true;
 });
 assert('Async executors are rejected before execution so they cannot mutate after rollback',
  asyncResult.status==='rejected'&&asyncResult.reason==='async-executor-not-allowed'&&T33.state.character.hp===beforeAsync.hp&&T33.revision()===beforeAsync.revision);

 const nestedRequest=request('v33:nested-outer');
 const beforeNestedRevision=T33.revision(),beforeNestedEvents=T33.events.length;
 const nested=T33.run(nestedRequest,plan(command()),()=>{
  const inner=T33.runLegacy('damage',{entryPoint:'nested-damage',actor:T33.state.character,
   payload:{amount:2,damageType:'force'}},()=>{
    T33.state.character.hp-=2;
    return {applied:2};
   });
  return {nestedResult:inner.result};
 });
 const nestedTx=T33.transactions[T33.transactions.length-1];
 assert('Nested gameplay helpers join the outer transaction rather than committing separately',
  nested.status==='committed'&&nested.revision===beforeNestedRevision+1&&T33.events.length===beforeNestedEvents+1&&
  nestedTx.commandTypes.includes('damage.apply')&&nested.result.nestedResult?.applied===2);

 const worldRequest=T33.buildRequest('time_advance',{actor:T33.state.character,
  expectedRevision:T33.revision(),idempotencyKey:'v33:world-state-result'});
 const worldPlan=plan(command('time.advance',{payload:{minutes:1}}),'Advance campaign world');
 const worldAdvance=T33.run(worldRequest,worldPlan,()=>{
  T33.state.campaign.sr18={clock:{day:2,watch:1,actionTicks:1},factions:[],events:[],rumors:[],actionLedger:[]};
  return T33.state.campaign.sr18;
 });
 const worldTx=T33.transactions[T33.transactions.length-1];
 const worldReplay=T33.run(worldRequest,worldPlan,()=>{throw Error('World replay must not run the executor.');});
 assert('Large world-ledger return values are journaled by revision-bound state reference',
  worldAdvance.status==='committed'&&worldTx.result?.kind==='state-reference'&&worldReplay.status==='replayed'&&
  worldReplay.result===T33.state.campaign.sr18&&worldReplay.resultAvailable===true);
 const worldRevision=T33.revision();
 T33.run(request('v33:mutate-after-world',worldRevision),plan(command()),()=>{
  T33.state.character.gold-=1;return true;
 });
 const oldWorldReplay=T33.run(worldRequest,worldPlan,()=>{throw Error('Stale world replay must not execute.');});
 assert('A prior state-reference replay does not expose a newer world state as the old result',
  oldWorldReplay.status==='replayed'&&oldWorldReplay.resultAvailable===false&&oldWorldReplay.result===undefined);

 const resultText='r'.repeat(1500);
 const resultRequest=request('v33:stored-result-1500',T33.revision());
 const longResult=T33.run(resultRequest,plan(command()),()=>{
  T33.state.character.gold-=1;
  return {message:resultText};
 });
 const longResultTx=T33.transactions[T33.transactions.length-1];
 const longResultReplay=T33.run(resultRequest,plan(command()),()=>{throw Error('Stored result replay must not execute.');});
 assert('Transaction storage accepts and replays a result string within the separate 1,800-character result budget',
  longResult.status==='committed'&&longResult.result.message===resultText&&
  longResultTx.result.message===resultText&&longResultReplay.status==='replayed'&&
  longResultReplay.result.message===resultText);

 const oversizedResultRequest=request('v33:stored-result-over-budget',T33.revision());
 const goldBeforeOversizedResult=T33.state.character.gold,revisionBeforeOversizedResult=T33.revision();
 let oversizedResultError='';
 try{
  T33.run(oversizedResultRequest,plan(command()),()=>{
   T33.state.character.gold-=1;
   return {message:'x'.repeat(1801)};
  });
 }catch(error){oversizedResultError=String(error?.message||error);}
 assert('A stored result beyond the 1,800-character budget is rejected and its gameplay mutation is rolled back',
  oversizedResultError==='result-string-too-long'&&T33.state.character.gold===goldBeforeOversizedResult&&
  T33.revision()===revisionBeforeOversizedResult);

 const invalidPayload=T33.validatePlan({commands:[{type:'legacy.invoke',actorId:'hero-33',payload:{bad:'x'.repeat(2000)}}]});
 assert('Oversized command payloads still fail the stricter 1,200-character command limit',
  !invalidPayload.ok&&invalidPayload.errors.some(x=>x.includes('payload-string-too-long')));

 const saved=clone(T33.state);
 const validSave=T18.validateSave(saved);
 assert('The V22 save validator accepts a campaign with a valid V33 transaction journal',validSave.ok);
 const malformedSave=clone(saved);
 malformedSave.campaign.sr33.transactions='not-a-transaction-list';
 assert('Save import rejects a malformed V33 transaction journal',!T18.validateSave(malformedSave).ok);
 const duplicateKeySave=clone(saved);
 duplicateKeySave.campaign.sr33.transactions.push({...duplicateKeySave.campaign.sr33.transactions[0],id:'duplicate-tx',eventId:'duplicate-event'});
 assert('Save import rejects duplicate idempotency keys in the V33 journal',!T18.validateSave(duplicateKeySave).ok);
 const brokenProvenanceSave=clone(saved);
 brokenProvenanceSave.campaign.sr33.transactions[0].eventId='missing-event';
 assert('Save import rejects a transaction whose committed event provenance does not match',!T18.validateSave(brokenProvenanceSave).ok);

 // Exercise the actual player-facing SR21 action entry point, not just the transaction service.
 T33.state=state();
 T20.ensure();T21.ensure();
 const actionRevision=T33.revision();
 const actionOptions={mode:'exploration',roll:15,actionId:'v33:player-action-once',expectedRevision:actionRevision};
 const action=T23.resolve('I search the broken watchtower for tracks.',actionOptions);
 const afterActionRevision=T33.revision();
 const actionJournal=T33.transactions[T33.transactions.length-1];
 const actionTransactionCount=T33.transactions.length;
 const directorEvents=T33.state.campaign.sr23?.events||[];
 const actionReplay=T23.resolve('I search the broken watchtower for tracks.',actionOptions);
 assert('The player-facing Director action and continuity memory commit in one V33 transaction',
  action?.action==='I search the broken watchtower for tracks.'&&afterActionRevision===actionRevision+1&&
  actionJournal.actionType==='player_action'&&actionJournal.commandTypes.includes('action.resolve')&&
  T33.events.some(x=>x.transactionId===actionJournal.id)&&directorEvents.some(x=>x.id===action.id));
 assert('Repeating the same Director action ID returns the prior outcome without advancing campaign state twice',
  actionReplay?.id===action.id&&T33.revision()===afterActionRevision&&T33.transactions.length===actionTransactionCount);

 // A connected Director proposal is bound to the revision observed before its asynchronous request.
 const proposalRevision=T33.revision();
 const competing=T33.run(request('v33:competing-action',proposalRevision),plan(command()),()=>{
  T33.state.character.gold-=1;
  return true;
 });
 const clockActionsBeforeStale=Number(T33.state.campaign.sr20?.clock?.actions)||0;
 const staleProposal=T23.resolve('I inspect the old watchtower for tracks.',{
  mode:'exploration',roll:15,actionId:'v33:stale-director-proposal',expectedRevision:proposalRevision
 });
 assert('A delayed Director proposal is rejected when the campaign revision changed while it was being prepared',
  competing.status==='committed'&&staleProposal===false&&T33.revision()===proposalRevision+1&&
  (Number(T33.state.campaign.sr20?.clock?.actions)||0)===clockActionsBeforeStale);

 for(const item of checks)console.log((item.pass?'PASS ':'FAIL ')+item.name+(item.detail?' — '+item.detail:''));
 console.log('\nRESULT '+checks.filter(item=>item.pass).length+'/'+checks.length+' V33 action-transaction assertions passed');
 if(checks.some(item=>!item.pass))process.exitCode=1;
}catch(error){console.error(error);process.exitCode=1;}
