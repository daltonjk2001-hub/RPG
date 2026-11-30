#!/usr/bin/env node
// Focused V35.1 resource/reset ledger regression. No inventory, content or network assertions.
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
const document={title:'',body,head,getElementById(id){return nodes.get(id)||null;},
 querySelector(){return null;},querySelectorAll(){return [];},createElement(tag){return el(tag);},addEventListener(){}};
const storage=new Map(),session=new Map(),math=Object.create(Math);math.random=()=>0.49;
const context={
 console,document,window:{crypto:webcrypto},location:{protocol:'https:',search:'',href:'https://example.invalid/'},
 localStorage:{getItem(k){return storage.has(k)?storage.get(k):null;},setItem(k,v){storage.set(k,String(v));},removeItem(k){storage.delete(k);}},
 sessionStorage:{getItem(k){return session.has(k)?session.get(k):null;},setItem(k,v){session.set(k,String(v));},removeItem(k){session.delete(k);}},
 URLSearchParams,URL,Blob,FileReader:function(){},setTimeout,clearTimeout,Math:math,Date,JSON,Map,Set,Array,Object,String,Number,Boolean,RegExp,Error,Promise,Intl,TextEncoder,
 performance:{now:()=>0},navigator:{onLine:true},crypto:webcrypto,AbortController,
 fetch:async()=>{throw Error('Unexpected network request in V35 resource/reset tests.');}
};
context.globalThis=context;
vm.runInNewContext(scripts[0],context,{timeout:60000,filename:'Solo_Realms_V35_Resource_Reset'});
const T35=context.window.__SR35_TEST,T34=context.__SR34_TEST,T33=context.__SR33_TEST;
if(!T35||T35.version!=='35.0.0'||!T34||!T33)throw new Error('V35 domain ledger or V33 transaction API missing.');
const checks=[];
function assert(name,value,detail=''){checks.push({name,pass:!!value,detail:String(detail||'')});}
function hero(extra={}){
 return {id:'resource-hero',name:'Resource Tester',classId:'Paladin',level:9,classLevels:{Paladin:9},
  stats:{STR:14,DEX:12,CON:14,INT:10,WIS:14,CHA:16},hp:8,maxHp:36,gold:55,exhaustion:2,
  resourcesByClass:{Paladin:{channel:1,channelMax:2,layOnHands:5,layOnHandsMax:45}},
  channelDivinityUses:1,channelDivinityUsesMax:2,layOnHandsPool:5,layOnHandsPoolMax:45,
  spellSlotsByLevel:{1:0,2:0,3:0},maxSpellSlotsByLevel:{1:4,2:3,3:2},
  spellSlots:0,maxSpellSlots:9,hitDiceTotal:9,hitDiceRemaining:3,
  hitDiceByClass:{Paladin:9},hitDiceRemainingByClass:{Paladin:3},
  conditions:[],activeEffects:[],actionSpent:false,bonusActionSpent:false,reactionAvailable:true,
  movement:30,movementSpent:0,sneakAttackUsed:false,spellSlotSpentThisTurn:false,
  ...extra};
}
function fresh(character=hero()){
 return {character,campaign:{id:'v35-resource-campaign',day:1,clock:120,companions:[],
  multiplayer:{active:false,players:[],chat:[]},crafting:{materials:{herbs:3,ore:2,crystal:1}}},
  combat:null,log:[],view:'adventure'};
}
function install(character=hero()){
 T34.state=fresh(character);
 const state=T34.state;
 T35.ensureLedger();
 T35.ensureCharacterResources(character);
 return state;
}
function lastEvent(){const rows=T35.mutationLedger();return rows[rows.length-1]||null;}
function eventFor(operation){return T35.mutationLedger().slice().reverse().find(event=>
 event.operation===operation||(event.operationPath||[]).includes(operation))||null;}
function lastTx(){const rows=T33.transactions;return rows[rows.length-1]||null;}
try{
 install();
 const original={current:3,amount:2,resource:'Paladin.channel'};
 const valid=T35.planResourceSpend(original),insufficient=T35.planResourceSpend({current:1,amount:2,resource:'Paladin.channel'});
 const fractional=T35.planResourceSpend({current:3,amount:0.5,resource:'Paladin.channel'});
 assert('Pure resource-spend planner accepts whole uses and rejects insufficient or fractional spending',
  valid.ok&&valid.after===1&&insufficient.reason==='insufficient-resource'&&
  fractional.reason==='invalid-resource-amount'&&original.current===3&&original.amount===2);

 const longPlan=T35.planResourceReset({rest:'long',inCombat:false});
 const shortCombat=T35.planResourceReset({rest:'short',inCombat:true});
 const turnPlan=T35.planResourceReset({rest:'turn',inCombat:true});
 const invalidTurn=T35.planResourceReset({rest:'turn',inCombat:false});
 const roundPlan=T35.planResourceReset({rest:'round',inCombat:true});
 assert('Reset planner distinguishes combat turn/round boundaries from out-of-combat rests',
  longPlan.ok&&shortCombat.reason==='cannot-rest-during-combat'&&turnPlan.ok&&roundPlan.ok&&
  invalidTurn.reason==='combat-reset-requires-active-combat');

 let state=install();
 const resource=state.character.resourcesByClass.Paladin;
 resource.channel=1;state.character.channelDivinityUses=1;
 const beforeSpendRevision=T33.revision();
 const spent=T35.spendResource(state.character,'Paladin','channel',1);
 const spendEvent=eventFor('resource.spend')||lastEvent(),spendTx=lastTx();
 assert('Class-resource spend commits one transaction and records the per-class balance change',
  spent===true&&resource.channel===0&&T33.revision()===beforeSpendRevision+1&&
  spendEvent?.operation==='resource.spend'&&
  spendEvent.actorChanges.some(actor=>actor.resources?.resourcesByClass?.after?.Paladin?.channel===0)&&
  !!spendEvent.transactionId&&spendTx?.commandTypes?.includes('legacy.invoke'),JSON.stringify({spent,channel:resource.channel,revision:T33.revision(),beforeSpendRevision,spendEvent,spendTx,events:T35.mutationLedger().map(e=>({operation:e.operation,path:e.operationPath,transactionId:e.transactionId}))}));

 const exhaustedRevision=T33.revision(),exhaustedEvents=T35.mutationLedger().length;
 const exhaustedSpend=T35.spendResource(state.character,'Paladin','channel',1);
 assert('An exhausted resource is rejected without mutating state or writing a ledger event',
  exhaustedSpend===false&&resource.channel===0&&T33.revision()===exhaustedRevision&&
  T35.mutationLedger().length===exhaustedEvents);

 const refreshRevision=T33.revision();
 const refreshed=T35.refreshResources(state.character,'short');
 const refreshEvent=lastEvent();
 assert('Short-rest class refresh restores one Paladin Channel Divinity use and records the reset',
  refreshed!==false&&resource.channel===1&&state.character.channelDivinityUses===1&&
  T33.revision()===refreshRevision+1&&refreshEvent?.operation==='resource.rest.reset');

 state=install();
 const shortCharacter=state.character;
 shortCharacter.resourcesByClass.Paladin.channel=0;
 shortCharacter.channelDivinityUses=0;
 shortCharacter.hp=8;
 shortCharacter.hitDiceRemainingByClass.Paladin=3;
 T35.ensureCharacterResources(shortCharacter);
 const shortDay=state.campaign.day,shortClock=state.campaign.clock,shortGold=shortCharacter.gold;
 const shortRevision=T33.revision();
 const shortResult=T35.shortRest(1);
 const shortEvent=eventFor('rest.short')||lastEvent();
 assert('Short Rest spends one Hit Die, refreshes short-rest resources, advances one hour and does not advance the day',
  shortResult!==false&&shortCharacter.hitDiceRemaining===2&&shortCharacter.resourcesByClass.Paladin.channel===1&&
  shortCharacter.hp>8&&state.campaign.clock===shortClock+60&&state.campaign.day===shortDay&&
  shortCharacter.gold===shortGold&&T33.revision()===shortRevision+1&&shortEvent?.operation==='rest.short',JSON.stringify({shortResult,remaining:shortCharacter.hitDiceRemaining,byClass:shortCharacter.hitDiceRemainingByClass,hp:shortCharacter.hp,channel:shortCharacter.resourcesByClass.Paladin.channel,clock:state.campaign.clock,day:state.campaign.day,revision:T33.revision(),shortRevision,shortEvent,events:T35.mutationLedger().map(e=>({operation:e.operation,path:e.operationPath,transactionId:e.transactionId}))}));

 state=install();
 const longCharacter=state.character;
 longCharacter.resourcesByClass.Paladin.channel=0;
 longCharacter.resourcesByClass.Paladin.layOnHands=0;
 longCharacter.channelDivinityUses=0;longCharacter.layOnHandsPool=0;
 longCharacter.hp=2;longCharacter.exhaustion=2;
 longCharacter.hitDiceRemainingByClass.Paladin=1;
 longCharacter.deathSaves=2;longCharacter.deathFailure=2;longCharacter.mpDowned=true;longCharacter.stable=true;
 longCharacter.spellSlotsByLevel={1:0,2:0,3:0};
 longCharacter.maxSpellSlotsByLevel={1:4,2:3,3:2};
 T35.ensureCharacterResources(longCharacter);
 const longGold=longCharacter.gold,longDay=state.campaign.day,longRevision=T33.revision();
 const longResult=T35.longRest();
 const longEvent=lastEvent();
 assert('Long Rest restores class pools, spell slots, HP and half the Hit Dice, reduces Exhaustion, and advances exactly one day',
  longResult!==false&&longCharacter.hp===longCharacter.maxHp&&longCharacter.exhaustion===1&&
  longCharacter.resourcesByClass.Paladin.channel===2&&longCharacter.resourcesByClass.Paladin.layOnHands===45&&
  Object.keys(longCharacter.maxSpellSlotsByLevel).every(key=>longCharacter.spellSlotsByLevel[key]===longCharacter.maxSpellSlotsByLevel[key])&&
  longCharacter.hitDiceRemaining===5&&longCharacter.deathSaves===0&&longCharacter.deathFailure===0&&
  longCharacter.mpDowned===false&&longCharacter.stable===false&&longCharacter.gold===longGold&&
  state.campaign.day===longDay+1&&state.campaign.clock===0&&T33.revision()===longRevision+1&&
  longEvent?.operation==='rest.long'&&longEvent.actorChanges.length>0);

 state=install();
 const solo=state.character;
 state.combat={round:1,enemies:[],heroPos:{x:1,y:1},initiativeOrder:[],turnIndex:0};
 Object.assign(solo,{actionSpent:true,bonusActionSpent:true,reactionAvailable:false,
  movement:0,movementSpent:30,spellSlotSpentThisTurn:true,sneakAttackUsed:true,
  recklessAttackThisTurn:true,hunterPreyUsed:true,frenzyUsed:true,steadyAim:true,
  actionSurgeReady:true,indomitableReady:true});
 const soloRevision=T33.revision();
 T35.resetSoloTurn();
 const soloEvent=eventFor('turn.solo.reset')||lastEvent();
 assert('Solo turn reset restores Action, Bonus Action, Reaction, movement and per-turn resource locks',
  solo.actionSpent===false&&solo.bonusActionSpent===false&&solo.reactionAvailable===true&&
  solo.movementSpent===0&&solo.spellSlotSpentThisTurn===false&&solo.sneakAttackUsed===false&&
  solo.recklessAttackThisTurn===false&&solo.hunterPreyUsed===false&&solo.frenzyUsed===false&&
  solo.steadyAim===false&&solo.actionSurgeReady===false&&solo.indomitableReady===false&&
  T33.revision()===soloRevision+1&&soloEvent?.operation==='turn.solo.reset',JSON.stringify({action:solo.actionSpent,bonus:solo.bonusActionSpent,reaction:solo.reactionAvailable,movementSpent:solo.movementSpent,spellLock:solo.spellSlotSpentThisTurn,sneak:solo.sneakAttackUsed,reckless:solo.recklessAttackThisTurn,hunter:solo.hunterPreyUsed,frenzy:solo.frenzyUsed,steady:solo.steadyAim,surge:solo.actionSurgeReady,indomitable:solo.indomitableReady,revision:T33.revision(),soloRevision,soloEvent,events:T35.mutationLedger().map(e=>({operation:e.operation,path:e.operationPath,transactionId:e.transactionId}))}));

 state=install();
 const multiplayerHero=state.character;
 const player={id:'peer-resource',name:'Resource Hero',connected:true,character:multiplayerHero};
 state.campaign.multiplayer={active:true,players:[player],chat:[]};
 state.combat={round:1,enemies:[],heroPos:{x:1,y:3},mp:{index:0,turnOrder:[{kind:'hero',id:player.id}],heroPositions:{[player.id]:{x:1,y:3}}}};
 Object.assign(multiplayerHero,{actionSpent:true,bonusActionSpent:true,reactionAvailable:false,
  movementSpent:30,spellSlotSpentThisTurn:true,sneakAttackUsed:true});
 const mpTurnRevision=T33.revision();
 T35.beginHeroTurn(player);
 const mpTurnEvent=eventFor('turn.hero.begin')||lastEvent();
 assert('Multiplayer turn start resets the same action and resource locks as the solo turn path',
  multiplayerHero.actionSpent===false&&multiplayerHero.bonusActionSpent===false&&
  multiplayerHero.reactionAvailable===true&&multiplayerHero.movementSpent===0&&
  multiplayerHero.spellSlotSpentThisTurn===false&&multiplayerHero.sneakAttackUsed===false&&
  T33.revision()===mpTurnRevision+1&&mpTurnEvent?.operation==='turn.hero.begin',JSON.stringify({action:multiplayerHero.actionSpent,bonus:multiplayerHero.bonusActionSpent,reaction:multiplayerHero.reactionAvailable,movementSpent:multiplayerHero.movementSpent,spellLock:multiplayerHero.spellSlotSpentThisTurn,sneak:multiplayerHero.sneakAttackUsed,revision:T33.revision(),mpTurnRevision,mpTurnEvent,events:T35.mutationLedger().map(e=>({operation:e.operation,path:e.operationPath,transactionId:e.transactionId}))}));

 const livePlayer=state.campaign.multiplayer.players[0];
 livePlayer.character.reactionAvailable=false;
 const roundBefore=state.combat.round,roundRevision=T33.revision();
 T35.endRound();
 const roundEvent=eventFor('turn.round.end')||lastEvent();
 const reactionAtRoundEnd=state.campaign.multiplayer.players[0].character.reactionAvailable;
 assert('Round end advances the round without refreshing a Reaction before its owner turn',
  state.combat.round===roundBefore+1&&reactionAtRoundEnd===false&&
  T33.revision()===roundRevision+1&&roundEvent?.operation==='turn.round.end',
  JSON.stringify({round:state.combat.round,roundBefore,reaction:reactionAtRoundEnd,
   revision:T33.revision(),roundRevision,roundEvent,
   events:T35.mutationLedger().map(e=>({operation:e.operation,path:e.operationPath,transactionId:e.transactionId}))}));
 const reactionRevision=T33.revision();
 T35.beginHeroTurn(livePlayer);
 const turnStartEvent=eventFor('turn.hero.begin')||lastEvent();
 const reactionAtTurnStart=state.campaign.multiplayer.players[0].character.reactionAvailable;
 assert('Reaction becomes available at the start of its owner’s next turn and is ledgered',
  reactionAtTurnStart===true&&T33.revision()===reactionRevision+1&&turnStartEvent?.operation==='turn.hero.begin');

 const serialized=JSON.stringify(state.campaign.sr35);
 const restoredCampaign={sr35:JSON.parse(serialized)};
 const restoredLedger=T35.ensureLedger(restoredCampaign);
 assert('Resource/reset events survive campaign JSON save-and-load round-trip with transaction links',
  restoredLedger?.events?.length>=3&&restoredLedger.events.every(event=>event.id&&event.transactionId)&&
  restoredLedger.revision===state.campaign.sr35.revision,JSON.stringify({restoredEvents:restoredLedger?.events?.length,activeEvents:state.campaign.sr35.events.length,archive:state.campaign.sr35.archive.length,revision:restoredLedger?.revision,sourceRevision:state.campaign.sr35.revision,txIds:restoredLedger?.events?.map(e=>e.transactionId)}));

 for(const item of checks)console.log((item.pass?'PASS ':'FAIL ')+item.name+(item.detail?' — '+item.detail:''));
 console.log('\nRESULT '+checks.filter(item=>item.pass).length+'/'+checks.length+' V35.1 resource/reset assertions passed');
 if(checks.some(item=>!item.pass))process.exitCode=1;
}catch(error){console.error(error);process.exitCode=1;}
