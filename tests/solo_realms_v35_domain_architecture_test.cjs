#!/usr/bin/env node
// V35: domain ledger, inventory/resource planners, provenance and co-op authorization.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {webcrypto}=require('node:crypto');
const {TextEncoder}=require('node:util');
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
 console,document,window:{crypto:webcrypto},location:{protocol:'https:',search:'',href:'https://example.invalid/'},
 localStorage:{getItem(k){return storage.has(k)?storage.get(k):null;},setItem(k,v){storage.set(k,String(v));},removeItem(k){storage.delete(k);}},
 sessionStorage:{getItem(k){return session.has(k)?session.get(k):null;},setItem(k,v){session.set(k,String(v));},removeItem(k){session.delete(k);}},
 URLSearchParams,URL,Blob,FileReader:function(){},setTimeout,clearTimeout,Math:math,Date,JSON,Map,Set,Array,Object,String,Number,Boolean,RegExp,Error,Promise,Intl,TextEncoder,
 performance:{now:()=>0},navigator:{onLine:true},crypto:webcrypto,AbortController,
 fetch:async()=>{throw Error('Unexpected network request in V35 domain tests.');}
};
context.globalThis=context;
vm.runInNewContext(scripts[0],context,{timeout:60000,filename:'Solo_Realms_V35_Domain_Architecture'});
const T35=context.window.__SR35_TEST,T34=context.__SR34_TEST,T33=context.__SR33_TEST,T20=context.__SR20_TEST,T21=context.__SR21_TEST;
if(!T35||T35.version!=='35.0.0'||!T34||!T33||!T20||!T21)throw new Error('V35 or required runtime test interfaces are missing.');
const checks=[];
function assert(name,value,detail=''){checks.push({name,pass:!!value,detail:String(detail||'')});}
function hero(extra={}){
 return {id:'hero-35',name:'V35 Tester',classId:'Paladin',ancestry:'Human',level:9,classLevels:{Paladin:9},
  stats:{STR:14,DEX:12,CON:14,INT:10,WIS:14,CHA:16},hp:18,maxHp:36,xp:0,gold:30,
  proficiencies:['Athletics','Insight','Perception'],inventory:[
   {id:'potion-35',name:'Healing potion',type:'potion',count:2,healing:'1d4+1'},
   {id:'weapon-35',name:'Emberblade',type:'weapon',count:1},
   {id:'charm-35',name:'Traveler charm',type:'trinket',count:1}
  ],spells:[],preparedSpells:[],conditions:[],activeEffects:[],weapon:'Quarterstaff',armor:'Traveler’s clothes',
  materials:{Herbs:2,'Bottled water':1,'Iron ore':4,'Leather':3},
  resourcesByClass:{Paladin:{channel:1,channelMax:2,layOnHands:5,layOnHandsMax:45}},
  actionSpent:false,bonusActionSpent:false,reactionAvailable:true,...extra};
}
function fresh(extra={}){
 return {character:hero(),campaign:{id:'v35-campaign',day:1,chapter:1,region:'Test Reach',location:'Stonebridge',
  title:'V35 Test Campaign',companions:[],npcs:[],sideQuests:[],discoveries:[],flags:{},
  mainQuest:{title:'Test objective',goal:'Find the marker',progress:0,target:1},
  story:{villain:'Test villain',threat:'Test threat',relic:'Test relic',complication:'Test complication'},
  crafting:{materials:{herbs:5,ore:5,crystal:5}},multiplayer:{active:false,players:[],chat:[],maxPlayers:4}},
  log:[],combat:null,view:'adventure',...extra};
}
function install(extra={}){
 T34.state=fresh();
 T34.state={...T34.state,...extra};
 T20.ensure();T21.ensure();
 T35.ensureLedger();
 return T34.state;
}
function lastTx(){return T33.transactions[T33.transactions.length-1]||null;}
function lastDomainEvent(){return T35.mutationLedger()[T35.mutationLedger().length-1]||null;}
function connection(peer){
 const handlers={},sent=[];
 return {peer,open:true,handlers,sent,
  on(name,fn){handlers[name]=fn;},
  send(message){sent.push(message);},
  close(){this.open=false;if(handlers.close)handlers.close();}
 };
}
function fire(conn,name,value){if(typeof conn.handlers[name]==='function')conn.handlers[name](value);}
function jsonHasResume(snapshot){
 return !!snapshot?.state?.campaign?.multiplayer?.players?.some(player=>Object.prototype.hasOwnProperty.call(player||{},'resumeToken'));
}
async function run(){
 install();
 assert('V35 registers a versioned domain ledger and bounded transaction archive',
  T35.ledgerSchema==='solo-realms-v35-domain-ledger-v1'&&
  Array.isArray(T35.ensureLedger().transactionArchive)&&T35.ensureLedger().revision===0);

 const spendPlan=T35.planResourceSpend({current:3,amount:2,resource:'Paladin.channel'});
 const denySpend=T35.planResourceSpend({current:1,amount:2,resource:'Paladin.channel'});
 assert('Pure resource planner calculates a valid spend without mutating inputs',
  spendPlan.ok&&spendPlan.before===3&&spendPlan.after===1&&denySpend.ok===false&&denySpend.reason==='insufficient-resource');
 const resetPlan=T35.planResourceReset({rest:'long',inCombat:false});
 const deniedReset=T35.planResourceReset({rest:'short',inCombat:true});
 assert('Pure reset planner separates valid long-rest policy from an in-combat rest rejection',
  resetPlan.ok&&resetPlan.policy.spellSlots===true&&deniedReset.ok===false&&deniedReset.reason==='cannot-rest-during-combat');
 const purchasePlan=T35.planPurchase({name:'Healing potion',price:18,gold:30});
 const badPurchase=T35.planPurchase({name:'Healing potion',price:1,gold:30});
 assert('Pure shop planner validates catalog price and available gold',
  purchasePlan.ok&&purchasePlan.goldAfter===12&&badPurchase.ok===false&&badPurchase.reason==='price-mismatch');
 const consumePlan=T35.planInventoryConsume({inventory:hero().inventory,index:0});
 const denyConsume=T35.planInventoryConsume({inventory:hero().inventory,index:2});
 assert('Pure inventory planner permits an owned potion and rejects unsupported item consumption',
  consumePlan.ok&&consumePlan.itemId==='potion-35'&&denyConsume.ok===false);
 const materialPlan=T35.planMaterialSpend({available:{Herbs:3,Ore:2},cost:{Herbs:2,Ore:1}});
 assert('Pure crafting planner returns a new material balance without changing its inputs',
  materialPlan.ok&&materialPlan.after.Herbs===1&&materialPlan.after.Ore===1&&hero().materials.Herbs===2);

 const pureActor={id:'pure-hero',actionSpent:false,bonusActionSpent:false,hp:12,deathSuccess:0,deathFailure:0};
 const pureTarget={id:'pure-target',hp:14,dead:false};
 const beforePure=JSON.stringify({pureActor,pureTarget});
 const attackPlan=T35.planDomainCommand({type:'attack.resolve',actor:pureActor,target:pureTarget,
  payload:{distanceFt:5,rangeFt:5,actionCost:'action'}});
 const rangeReject=T35.planDomainCommand({type:'attack.resolve',actor:pureActor,target:pureTarget,
  payload:{distanceFt:35,rangeFt:30}});
 const spellPlan=T35.planDomainCommand({type:'spell.cast',actor:pureActor,target:pureTarget,
  payload:{spellId:'guiding-bolt',known:true,spellLevel:1,slotLevel:2,availableSlots:1,targetRequired:true,distanceFt:30,rangeFt:120}});
 assert('Pure typed attack and spell handlers return command plans while rejecting out-of-range attacks',
  attackPlan.ok&&attackPlan.effectsApplied===false&&rangeReject.reason==='target-out-of-range'&&spellPlan.ok&&spellPlan.plan.slotLevel===2);

 const damagePlan=T35.planDomainCommand({type:'damage.apply',target:pureTarget,payload:{amount:7,damageType:'fire'}});
 const badDamage=T35.planDomainCommand({type:'damage.apply',target:pureTarget,payload:{amount:7,damageType:'unknown'}});
 const healPlan=T35.planDomainCommand({type:'healing.apply',target:{id:'downed',hp:0,dead:false},payload:{amount:5}});
 const deadHeal=T35.planDomainCommand({type:'healing.apply',target:{id:'dead',hp:0,dead:true},payload:{amount:5}});
 assert('Pure damage and healing handlers validate typed damage and living/downed target semantics',
  damagePlan.ok&&badDamage.reason==='unrecognized-damage-type'&&healPlan.ok&&deadHeal.reason==='dead-target-cannot-be-healed');

 const savePlan=T35.planDomainCommand({type:'death_save.resolve',actor:{id:'downed',hp:0,deathSuccess:1,deathFailure:0},
  payload:{inCombat:true}});
 const movementPlan=T35.planDomainCommand({type:'movement.apply',actor:pureActor,
  payload:{distanceFt:20,remainingMovementFt:30}});
 const overMove=T35.planDomainCommand({type:'movement.apply',actor:pureActor,
  payload:{distanceFt:35,remainingMovementFt:30}});
 assert('Pure death-save and movement handlers enforce downed-state and movement-budget preconditions',
  savePlan.ok&&movementPlan.ok&&overMove.reason==='movement-budget-exceeded'&&
  JSON.stringify({pureActor,pureTarget})===beforePure);

 const strictProvenance=T35.planRulesProvenance({profile:{id:'dnd-2024-srd-5.2.1',sourceVersion:'5.2.1'},
  houseRules:{classIdentityEdge:true},houseRuleKeys:['classIdentityEdge'],dcSource:'2024-typical'});
 const enhancedProvenance=T35.planRulesProvenance({profile:{id:'solo-realms-v24-enhanced',sourceVersion:'24.0.0'},
  houseRules:{classIdentityEdge:true},houseRuleKeys:['classIdentityEdge'],dcSource:'solo-realms-house-profile'});
 assert('Pure rules-provenance planner isolates strict SRD settings from the Enhanced house-rule profile',
  strictProvenance.houseRules.classIdentityEdge===false&&enhancedProvenance.houseRules.classIdentityEdge===true);

 const purePlayer={id:'pure-peer',connected:true,role:'Adventurer',character:{inventory:[]}};
 const pureAuth=T35.evaluateAuthorization({player:purePlayer,players:[purePlayer],multiplayerActive:true,
  expectedSession:'pure-session',hostPeerId:'host-peer',message:{type:'CHAT',session:'pure-session'}});
 const pureDenied=T35.evaluateAuthorization({player:purePlayer,players:[purePlayer],multiplayerActive:true,
  expectedSession:'pure-session',hostPeerId:'host-peer',message:{type:'AI_SETTINGS',session:'pure-session'}});
 assert('Pure authorization handler accepts the bound connected actor and rejects host-only actions',
  pureAuth.ok&&pureDenied.reason==='host-permission-required');


 let state=install();
 const goldBefore=state.character.gold;
 const buyRevision=T33.revision();
 T35.buy('Healing potion',18);
 const buyEvent=lastDomainEvent();
 assert('Shop purchase commits a transaction and records gold plus inventory changes',
  state.character.gold===goldBefore-18&&state.character.inventory[0].count===3&&
  T33.revision()===buyRevision+1&&buyEvent?.operation==='inventory.purchase'&&
  buyEvent.actorChanges.some(item=>item.inventory)&&Object.keys(buyEvent.actorChanges[0]?.resources||{}).includes('gold'));

 const noGoldRevision=T33.revision(),goldAfterBuy=state.character.gold;
 const deniedBuy=T35.buy('Healing potion',999);
 assert('Invalid shop prices are rejected before touching state or campaign revision',
  deniedBuy===false&&state.character.gold===goldAfterBuy&&T33.revision()===noGoldRevision);

 T35.equip(1);
 assert('Equipment changes are included in the domain inventory/loadout event',
  state.character.weapon==='Emberblade'&&lastDomainEvent()?.operation==='inventory.equip'&&
  Object.prototype.hasOwnProperty.call(lastDomainEvent().actorChanges[0]?.resources||{},'weapon'));

 const hpBefore=state.character.hp;
 T35.useItem(0);
 assert('Potion consumption and nested healing remain one top-level transaction and ledger event',
  state.character.hp>hpBefore&&state.character.inventory[0].count===2&&
  lastDomainEvent()?.operation==='inventory.consume'&&lastDomainEvent().operationPath.includes('healing.apply'));

 const goldBeforeSale=state.character.gold;
 T35.sellItem(2);
 assert('Selling an owned unequipped inventory item records both stack and gold changes',
  state.character.gold>goldBeforeSale&&lastDomainEvent()?.operation==='inventory.sell');

 const materialsBefore=state.character.materials.Herbs;
 const craftRevision=T33.revision();
 T35.craft('potion');
 assert('Ordinary crafting validates recipe materials and records the spend plus created item',
  state.character.materials.Herbs===materialsBefore-2&&
  state.character.inventory.some(item=>item.name==='Healing potion')&&
  T33.revision()===craftRevision+1&&lastDomainEvent()?.operation==='inventory.craft');

 install();
 state=T34.state;
 state.character.resourcesByClass.Paladin.channel=0;
 state.character.channelDivinityUses=0;
 const dayBefore=state.campaign.day,restRevision=T33.revision();
 T35.longRest();
 const restEvent=lastDomainEvent();
 assert('Long Rest applies the canonical reset adapter, advances one day, and persists the resource ledger',
  state.campaign.day===dayBefore+1&&T33.revision()===restRevision+1&&
  restEvent?.operation==='rest.long'&&restEvent.actorChanges.length>0);

 state.combat={round:1,enemies:[]};
 const combatRestRevision=T33.revision();
 const deniedRest=T35.shortRest();
 assert('Short Rest is rejected during combat before any transaction is committed',
  deniedRest===false&&T33.revision()===combatRestRevision);

 install();
 T35.setRulesProfile('dnd-2024-srd-5.2.1');
 let strictHouseRuleRejected=false;
 try{T35.setHouseRule('classIdentityEdge',true);}catch(error){strictHouseRuleRejected=/House rules are disabled/.test(String(error.message));}
 assert('Strict 2024 SRD campaigns cannot enable Solo Realms house rules',
  strictHouseRuleRejected&&T35.rulesSnapshot().houseRules.classIdentityEdge===false);
 T35.setRulesProfile('solo-realms-v24-enhanced');
 const enhanced=T35.setHouseRule('classIdentityEdge',true);
 assert('Solo Realms Enhanced remains an explicit, separate profile with its own house-rule boundary',
  enhanced.id==='solo-realms-v24-enhanced'&&T35.rulesSnapshot().houseRules.classIdentityEdge===true);
 const d20=T35.resolveD20({mechanic:'ability-check',targetNumber:15,modifier:3,roll:16,dcSource:'v35-provenance-test'});
 assert('D20 outcomes carry the selected ruleset version and DC provenance',
  d20.rulesetId==='solo-realms-v24-enhanced'&&d20.rulesetVersion==='24.0.0'&&d20.dcSource==='v35-provenance-test');

 const provenanceTx=T33.runLegacy('custom',{actor:T34.state.character,entryPoint:'v35.provenance-test',
  summary:'Rules provenance regression',payload:{dc:17,dcSource:'v35-transaction-dc-source'}},()=>{
   T34.state.campaign.v35ProvenanceMarker=true;return true;
  });
 const provenanceEvent=T33.events[T33.events.length-1];
 assert('Committed transaction events retain the ruleset source reference and command DC metadata',
  provenanceTx.status==='committed'&&provenanceEvent.ruleRefs.some(ref=>ref.includes('solo-realms-v24-enhanced'))&&
  lastTx()?.commandTypes.includes('legacy.invoke'));

 install();
 const pack={packId:'v35-data-pack',distributionClass:'user-imported',sourceName:'V35 test author',
  sourceVersion:'1.0',license:'CC0-1.0',attribution:'Test fixture supplied for validation only',
  sourceUrl:'https://example.invalid/v35-data-pack',contentType:'reference',permissionAttested:true,
  records:[{id:'ref-001',name:'A test reference',summary:'Non-executable data.'}]};
 const planned=T35.planContentImport(pack);
 const checksum=await T35.hashContentPack(planned.pack);
 const imported=await T35.importContentPack({...pack,checksum});
 const rejectedRights=T35.validateContentPack({...pack,packId:'v35-no-rights',permissionAttested:false});
 const rejectedScript=T35.validateContentPack({...pack,packId:'v35-scripted',records:[{id:'bad',name:'Bad data',script:'alert(1)'}]});
 const rejectedChecksum=await T35.importContentPack({...pack,packId:'v35-bad-hash',checksum:'sha256:bad'});
 assert('Data-only content import records source, version, license, attribution and SHA-256',
  planned.ok&&imported.status==='committed'&&imported.checksum===checksum&&
  T35.contentPacks().some(item=>item.packId===pack.packId&&item.checksum===checksum&&item.executable===false));
 assert('Content import rejects missing rights attestation, executable fields and checksum mismatch',
  rejectedRights.ok===false&&rejectedScript.ok===false&&rejectedChecksum.status==='rejected'&&
  rejectedChecksum.reason==='content-checksum-mismatch');

 install();
 T34.state.campaign.multiplayer={active:true,hostName:'Test Host',hostPeerId:'host-peer',
  players:[],chat:[],maxPlayers:4};
 const conn1=connection('guest-peer-1');
 T35.attachHostConnection(conn1);fire(conn1,'open');
 fire(conn1,'data',{type:'JOIN',protocol:20,character:hero()});
 const welcome1=conn1.sent.find(message=>message?.type==='WELCOME');
 const player1=T34.state.campaign.multiplayer.players.find(player=>player.id==='guest-peer-1');
 const snapshot1=conn1.sent.find(message=>message?.type==='SNAPSHOT');
 const resumeToken=welcome1?.resumeToken;
 assert('Host join creates a server-owned resume capability and strips it from snapshots',
  !!player1&&/^[0-9a-f]{48}$/i.test(resumeToken||'')&&
  !Object.prototype.hasOwnProperty.call(player1,'playerKey')&&!jsonHasResume(snapshot1));

 const validAuth=T35.authorize(player1,{type:'CHAT',session:welcome1.session});
 const badSession=T35.authorize(player1,{type:'CHAT',session:'forged-session'});
 const forgedActor=T35.authorize({...player1,id:'forged-peer'},{type:'CHAT',session:welcome1.session});
 const deniedAdmin=T35.authorize(player1,{type:'AI_SETTINGS',session:welcome1.session,settings:{difficulty:'Hard'}});
 assert('Host authorization binds commands to the connected actor and its per-connection session',
  validAuth.ok&&badSession.reason==='session-capability-mismatch'&&
  forgedActor.reason==='connection-does-not-own-actor'&&deniedAdmin.reason==='host-permission-required');

 const conn2=connection('guest-peer-spoof');
 T35.attachHostConnection(conn2);fire(conn2,'open');
 fire(conn2,'data',{type:'JOIN',protocol:20,playerKey:'legacy-client-controlled-player-key',character:hero()});
 assert('A legacy client-generated playerKey cannot reclaim or replace another hero',
  T34.state.campaign.multiplayer.players.length===2&&player1.id==='guest-peer-1');

 fire(conn1,'close');
 const conn3=connection('guest-peer-resume');
 T35.attachHostConnection(conn3);fire(conn3,'open');
 fire(conn3,'data',{type:'JOIN',protocol:20,resumeToken,character:hero()});
 const welcome3=conn3.sent.find(message=>message?.type==='WELCOME');
 const rejoined=T34.state.campaign.multiplayer.players.find(player=>player.resumeToken===resumeToken);
 const snapshot3=conn3.sent.find(message=>message?.type==='SNAPSHOT');
 assert('A valid host-issued bearer credential reconnects the same hero under a new transport ID',
  !!welcome3&&rejoined?.id==='guest-peer-resume'&&rejoined.connected===true&&
  !jsonHasResume(snapshot3));

 fire(conn3,'data',{type:'AI_SETTINGS',protocol:20,session:welcome3.session,settings:{difficulty:'Hard'}});
 assert('A connected Adventurer cannot send host-only Director settings',
  conn3.sent.some(message=>message?.type==='NOTICE'&&String(message.text||'').includes('host-permission-required')));

 fire(conn3,'data',{type:'CHAT',protocol:20,session:welcome3.session,text:'Authenticated chat'});
 assert('Authorized multiplayer chat is accepted only through the active session capability',
  T34.state.campaign.multiplayer.chat.some(entry=>entry.text==='Authenticated chat'));

 install();
 const txLedger=T33.ensure();
 txLedger.transactions=Array.from({length:4500},(_,i)=>({id:'tx-'+i,actionId:'action-'+i,
  idempotencyKey:'archived-key-'+i,fingerprint:'fingerprint-'+i,revision:i+1,commandTypes:['legacy.invoke']}));
 txLedger.events=Array.from({length:4500},(_,i)=>({id:'event-'+i,sequence:i+1,transactionId:'tx-'+i}));
 txLedger.revision=4500;txLedger.nextSequence=4501;
 const compacted=T35.compactTransactions();
 let archivedKeyRejected=false;
 try{T33.buildRequest('custom',{actor:T34.state.character,actionId:'replay-archived',
  idempotencyKey:'archived-key-0',payload:{}});}catch(error){archivedKeyRejected=/idempotency-key-already-archived/.test(String(error.message));}
 assert('V35 compacts the active V33 journal while retaining a bounded replay guard for archived IDs',
  compacted===true&&txLedger.transactions.length===2500&&txLedger.events.length===2500&&
  T35.ensureLedger().transactionArchive.length===2000&&archivedKeyRejected);

 // Exhausted archives fail closed instead of deleting replay guards or event history.
 txLedger.transactionArchive=Array.from({length:20000},(_,i)=>({
  id:'archive-full-'+i,actionId:'archive-action-'+i,idempotencyKey:'permanent-key-'+i,
  fingerprint:'archived-fingerprint-'+i,revision:i+1,commandTypes:['legacy.invoke']
 }));
 txLedger.transactions=Array.from({length:4500},(_,i)=>({id:'pending-'+i,actionId:'pending-action-'+i,
  idempotencyKey:'pending-key-'+i,fingerprint:'pending-fingerprint-'+i,revision:i+1,commandTypes:['legacy.invoke']}));
 txLedger.events=Array.from({length:4500},(_,i)=>({id:'pending-event-'+i,sequence:i+1,transactionId:'pending-'+i}));
 const transactionsBeforeCapacity=txLedger.transactions.length,eventsBeforeCapacity=txLedger.events.length;
 const blockedCompaction=T35.compactTransactions();
 assert('Transaction compaction refuses to evict old idempotency guards when archive capacity is exhausted',
  blockedCompaction===false&&txLedger.transactions.length===transactionsBeforeCapacity&&
  txLedger.events.length===eventsBeforeCapacity&&txLedger.transactionArchive.length===20000);

 install();
 state=T34.state;
 const boundedLedger=T35.ensureLedger();
 boundedLedger.events=Array.from({length:5000},(_,i)=>({id:'active-event-'+i,sequence:i+1}));
 boundedLedger.archive=Array.from({length:20000},(_,i)=>({id:'archived-event-'+i,sequence:i+5001}));
 const noLossGold=state.character.gold,noLossRevision=T33.revision();
 const blockedMutation=T35.buy('Healing potion',18);
 assert('Domain-event ledger capacity rejects a mutation rather than discarding archived history',
  blockedMutation===false&&state.character.gold===noLossGold&&T33.revision()===noLossRevision&&
  T35.ensureLedger().events.length===5000&&T35.ensureLedger().archive.length===20000);

 for(const item of checks)console.log((item.pass?'PASS ':'FAIL ')+item.name+(item.detail?' — '+item.detail:''));
 console.log('\nRESULT '+checks.filter(item=>item.pass).length+'/'+checks.length+' V35 domain-architecture assertions passed');
 if(checks.some(item=>!item.pass))process.exitCode=1;
}
run().catch(error=>{console.error(error);process.exitCode=1;});
