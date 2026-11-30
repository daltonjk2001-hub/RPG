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
function freezeDeep(value){
 if(!value||typeof value!=='object'||Object.isFrozen(value))return value;
 Object.freeze(value);for(const key of Object.keys(value))freezeDeep(value[key]);return value;
}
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
  story:{villain:'Test villain',threat:'Test threat',relic:'Test relic',complication:'Test complication',region:{name:'Test Reach'}},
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

 // Load a serialized ledger from the earlier V35 save shape, before
 // transactionArchive was introduced. Migration must preserve all prior data.
 const legacySavedLedger=JSON.parse(JSON.stringify({
  schema:T35.ledgerSchema,revision:6,nextSequence:7,
  events:[{id:'legacy-event-6',sequence:6}],
  archive:[{id:'legacy-archive-1',sequence:1}],
  contentPacks:[{packId:'legacy-pack',checksum:'legacy-checksum',records:[]}]
 }));
 const legacyCampaign={sr35:legacySavedLedger};
 const migratedLegacyLedger=T35.ensureLedger(legacyCampaign);
 const migratedAgain=T35.ensureLedger(legacyCampaign);
 assert('V35 migrates an older saved ledger by initializing transactionArchive without losing history',
  migratedLegacyLedger===legacySavedLedger&&migratedAgain===migratedLegacyLedger&&
  Array.isArray(migratedLegacyLedger.transactionArchive)&&migratedLegacyLedger.transactionArchive.length===0&&
  migratedLegacyLedger.revision===6&&migratedLegacyLedger.nextSequence===7&&
  migratedLegacyLedger.events[0]?.id==='legacy-event-6'&&
  migratedLegacyLedger.archive[0]?.id==='legacy-archive-1'&&
  migratedLegacyLedger.contentPacks[0]?.packId==='legacy-pack');

 const malformedArchiveCampaign={sr35:{
  schema:T35.ledgerSchema,revision:0,nextSequence:1,events:[],archive:[],contentPacks:[],
  transactionArchive:null
 }};
 const malformedArchive=T35.ensureLedger(malformedArchiveCampaign);
 assert('V35 still rejects an explicitly malformed transactionArchive instead of overwriting it',
  malformedArchive===null&&malformedArchiveCampaign.sr35.transactionArchive===null);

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
 const zeroCostPlan=T35.planMaterialSpend({available:{herbs:2},cost:{herbs:0}});
 const badStackPlan=T35.planInventorySell({inventory:[{id:'bad-stack',name:'Bad stack',count:NaN}],index:0});
 const quantityOnlySale=T35.planInventorySell({inventory:[{id:'quantity-only',name:'Quantity-only stack',quantity:2}],index:0});
 const missingCountSale=T35.planInventorySell({inventory:[{id:'missing-count',name:'Missing count'}],index:0});
 const badEquipPlan=T35.planInventoryEquip({inventory:[{id:'bad-gear',name:'Bad gear',type:'weapon',count:1.5}],index:0});
 const addItemPlan=T35.planInventoryAdd({item:{name:'Rations',type:'supply',count:2}});
 const badAddItemPlan=T35.planInventoryAdd({item:{name:'Rations',type:'supply',count:0}});
 assert('Inventory planners reject non-finite or fractional stacks and accept valid whole-unit additions',
  zeroCostPlan.ok&&badStackPlan.ok===false&&quantityOnlySale.ok===false&&missingCountSale.ok===false&&badEquipPlan.ok===false&&addItemPlan.ok&&addItemPlan.quantity===2&&badAddItemPlan.ok===false);
 const supplyPlan=T35.planSupplyConsume({inventory:[{id:'ration',name:'Rations',type:'supply',quantity:2}],pattern:/rations/i});
 const noSupplyPlan=T35.planSupplyConsume({inventory:[],pattern:/rations/i});
 assert('Supply planner matches owned supplies and rejects missing supplies',
  supplyPlan.ok&&supplyPlan.stackQuantity===2&&noSupplyPlan.reason==='supply-not-owned');
 const componentPlan=T35.planMaterialComponent({character:{inventory:[{id:'diamond',name:'diamond',type:'gem',value:300,quantity:2}]},
  spell:{name:'Revivify',components:'a diamond worth at least 300 gp, which the spell consumes'}});
 const missingComponent=T35.planMaterialComponent({character:{inventory:[]},spell:{components:'diamond worth at least 300 gp'}});
 assert('Spell component planner validates value, stack quantity and consumption metadata',
  componentPlan.ok&&componentPlan.consumes&&componentPlan.quantityKey==='quantity'&&missingComponent.ok===false);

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

 const handlerInputs={
  attack:freezeDeep({actor:{id:'frozen-attacker',actionSpent:false},target:{id:'frozen-target',hp:9,dead:false},payload:{distanceFt:10,rangeFt:30,actionCost:'action'}}),
  spell:freezeDeep({actor:{id:'frozen-caster',bonusActionSpent:false},target:{id:'spell-target'},payload:{spellId:'frozen-spell',known:true,spellLevel:2,slotLevel:3,availableSlots:1,targetRequired:true,distanceFt:20,rangeFt:60}}),
  damage:freezeDeep({target:{id:'damage-target'},payload:{amount:8,damageType:'cold'}}),
  healing:freezeDeep({target:{id:'heal-target',hp:0,dead:false},payload:{amount:6}}),
  deathSave:freezeDeep({actor:{id:'downed-frozen',hp:0,deathSuccess:2,deathFailure:1},payload:{inCombat:true}}),
  movement:freezeDeep({actor:{id:'moving-frozen'},payload:{distanceFt:15,remainingMovementFt:30}})
 };
 const handlerInputBefore=JSON.stringify(handlerInputs),handlerRevisionBefore=T33.revision(),handlerEventCountBefore=T35.mutationLedger().length;
 const handlers=T35.pureCombatHandlers;
 const attackA=handlers.attack(handlerInputs.attack),attackB=handlers.attack(handlerInputs.attack);
 const spellA=handlers.spell(handlerInputs.spell),damageA=handlers.damage(handlerInputs.damage);
 const healingA=handlers.healing(handlerInputs.healing),deathSaveA=handlers.deathSave(handlerInputs.deathSave);
 const movementA=handlers.movement(handlerInputs.movement);
 const deniedAttack=handlers.attack({actor:{id:'used',actionSpent:true},target:{id:'target',hp:1},payload:{distanceFt:5,rangeFt:5}});
 assert('Extracted pure combat handlers return deterministic typed plans without applying effects',
  !!handlers&&attackA.ok&&attackA.type==='attack.resolve'&&JSON.stringify(attackA)===JSON.stringify(attackB)&&
  spellA.ok&&spellA.type==='spell.cast'&&spellA.plan.slotLevel===3&&
  damageA.ok&&damageA.type==='damage.apply'&&damageA.plan.damageType==='cold'&&
  healingA.ok&&healingA.type==='healing.apply'&&deathSaveA.ok&&deathSaveA.type==='death_save.resolve'&&
  movementA.ok&&movementA.type==='movement.apply'&&
  [attackA,spellA,damageA,healingA,deathSaveA,movementA,deniedAttack].every(result=>result.effectsApplied===false)&&
  deniedAttack.reason==='action-cost-unavailable');
 assert('Pure combat handlers leave deeply frozen actor, target and payload inputs unchanged',
  JSON.stringify(handlerInputs)===handlerInputBefore);
 assert('Pure combat planning does not create a transaction or domain-ledger event',
  T33.revision()===handlerRevisionBefore&&T35.mutationLedger().length===handlerEventCountBefore);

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
 const buyResult=T35.buy('Healing potion',18);
 const buyEvent=T35.mutationLedger().filter(event=>event.operation==='inventory.purchase').slice(-1)[0]||null;
 assert('Shop purchase commits a transaction and records gold plus inventory changes',
  state.character.gold===goldBefore-18&&state.character.inventory[0].count===3&&
  T33.revision()===buyRevision+1&&buyEvent?.operation==='inventory.purchase'&&
  buyEvent.actorChanges.some(item=>item.inventory)&&Object.keys(buyEvent.actorChanges[0]?.resources||{}).includes('gold'),
);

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

 const itemAddRevision=T33.revision();
 const itemAddResult=T35.addItem({id:'ration-bundle',name:'Trail rations',type:'supply',count:2});
 const itemAddEvent=lastDomainEvent();
 assert('Direct item additions use the hero actor and persist the full inventory delta',
  state.character.inventory.some(item=>item.name==='Trail rations'&&item.count===2)&&
  T33.revision()===itemAddRevision+1&&itemAddEvent?.operation==='inventory.add'&&
  itemAddEvent.actorChanges.some(change=>change.id==='hero:hero-35'&&change.inventory),
);
  T35.addItem({name:'Single lantern',type:'trinket'});
  assert('Inventory additions normalize missing legacy stack counts to one',
   state.character.inventory.some(item=>item.name==='Single lantern'&&item.count===1)&&
   lastDomainEvent()?.operation==='inventory.add');

 const materialAddRevision=T33.revision(),oreBefore=Number(state.character.materials.Ore||0);
 const materialAddResult=T35.addMaterial('Ore',2);
 assert('Material additions are validated and recorded against the actual hero actor',
  Number(state.character.materials.Ore)===oreBefore+2&&T33.revision()===materialAddRevision+1&&
  lastDomainEvent()?.operation==='materials.add'&&lastDomainEvent().actorChanges.some(change=>change.id==='hero:hero-35'),
);

 const supplyAddResult=T35.addSupply('Rations','A day of trail food.');
 const supplyItemAddResult=T35.addItem({name:'Rations',type:'supply',count:1});
 const ration=state.character.inventory.find(item=>item.name==='Rations'&&item.type==='supply');
 const supplyCountBefore=ration?.count,supplyRevision=T33.revision();
 const consumeSupplyResult=T35.consumeSupply(/^Rations$/i);
 assert('V20 supply consumption is transacted and decrements the matched stack once',
  supplyCountBefore===2&&ration.count===1&&T33.revision()===supplyRevision+1&&
  lastDomainEvent()?.operation==='item.supply.consume'&&lastDomainEvent().actorChanges.some(change=>change.id==='hero:hero-35'),
);

 const magicRevision=T33.revision();
 T35.addMagicItem('Moon-Silver Signet');
 assert('Magic-item acquisition is validated and persisted as an inventory event',
  state.character.inventory.some(item=>item.name==='Moon-Silver Signet'&&item.type==='magic')&&
  T33.revision()===magicRevision+1&&lastDomainEvent()?.operation==='inventory.magic-item.add');

 const advancedState=install();state=T34.state;
 advancedState.character.gold=50;
 advancedState.campaign.crafting.materials={herbs:2,crystal:0};
 const advancedDay=advancedState.campaign.day,advancedRevision=T33.revision();
 T35.craftAdvanced('healing-potion');
 assert('Advanced crafting accepts zero-cost recipe fields and records material/time changes',
  advancedState.campaign.crafting.materials.herbs===0&&advancedState.campaign.day>advancedDay&&
  advancedState.character.gold<50&&T33.revision()===advancedRevision+1&&
  lastDomainEvent()?.operation==='inventory.craft.advanced');

 const componentState=install();state=T34.state;
 componentState.character.inventory=[{id:'diamond-stack',name:'Diamond',type:'gem',value:300,quantity:2}];
 const revivify={name:'Revivify',components:'A diamond worth at least 300 gp, which the spell consumes.'};
 const componentRevision=T33.revision(),componentResult=T35.consumeMaterialComponent(componentState.character,revivify);
 const componentEvent=T35.mutationLedger().filter(event=>event.operation==='spell.material.consume').slice(-1)[0]||null;
 assert('Consumed spell components support quantity-based stacks and create one linked inventory event',
  componentResult===true&&componentState.character.inventory[0]?.quantity===1&&
  T33.revision()===componentRevision+1&&componentEvent?.operation==='spell.material.consume'&&
  componentEvent.actorChanges.some(change=>change.id==='hero:hero-35'&&change.inventory),
);
 const preflightQuantity=componentState.character.inventory[0]?.quantity,preflightRevision=T33.revision();
 const preflightResult=T35.consumeMaterialComponent(componentState.character,revivify,{consume:false});
 assert('Long-cast material preflight validates ownership without spending or creating a transaction',
  preflightResult===true&&componentState.character.inventory[0]?.quantity===preflightQuantity&&T33.revision()===preflightRevision);
 const missingComponentRevision=T33.revision(),missingComponentCount=componentState.character.inventory[0]?.quantity;
 const missingComponentResult=T35.consumeMaterialComponent(componentState.character,
  {name:'Impossible spell',components:'A diamond worth at least 1000 gp, consumed.'});
 assert('Spell components above owned gem value reject before mutation',
  missingComponentResult===false&&componentState.character.inventory[0]?.quantity===missingComponentCount&&T33.revision()===missingComponentRevision);

 const soloPotionState=install();state=T34.state;
 const potionBefore=soloPotionState.character.inventory[0].count,potionRevision=T33.revision();
 const soloPotionResult=T35.usePotion();
 assert('Legacy no-argument potion consumption is validated and transaction-linked',
  soloPotionState.character.inventory[0].count===potionBefore-1&&T33.revision()===potionRevision+1&&
  T35.mutationLedger().some(event=>event.operation==='item.potion.use.legacy'),
);

 const mpPotionState=install();state=T34.state;
 const mpPlayer={id:'mp-item-player',name:'MP Item Tester',connected:true,role:'Adventurer',
  character:hero({id:'mp-item-hero',inventory:[{id:'mp-potion',name:'Healing potion',type:'potion',count:2,healing:'1d4'}]})};
 mpPotionState.campaign.multiplayer.active=true;mpPotionState.campaign.multiplayer.players=[mpPlayer];
 const mpPotionRevision=T33.revision(),mpPotionResult=T35.consumeMultiplayerPotion(mpPlayer);
 assert('Multiplayer potion consumption captures the remote hero inventory and Action state',
  mpPotionResult===true&&mpPlayer.character.inventory[0].count===1&&mpPlayer.character.actionSpent===true&&
  T33.revision()===mpPotionRevision+1&&T35.mutationLedger().some(event=>event.operation==='item.potion.use.multiplayer')&&
  T35.mutationLedger().some(event=>event.operation==='item.potion.use.multiplayer'&&event.actorChanges.some(change=>change.id==='party:mp-item-hero'&&change.inventory)),
);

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
 const reorderedA={...planned.pack,records:[{id:'ref-001',name:'A test reference',summary:'Non-executable data.'}]};
 const reorderedB={...planned.pack,records:[{summary:'Non-executable data.',name:'A test reference',id:'ref-001'}]};
 const [canonicalA,canonicalB]=await Promise.all([T35.hashContentPack(reorderedA),T35.hashContentPack(reorderedB)]);
 const changedHash=await T35.hashContentPack({...reorderedA,records:[{...reorderedA.records[0],summary:'Changed data.'}]});
 const rejectedRights=T35.validateContentPack({...pack,packId:'v35-no-rights',permissionAttested:false});
 const rejectedScript=T35.validateContentPack({...pack,packId:'v35-scripted',records:[{id:'bad',name:'Bad data',script:'alert(1)'}]});
 const rejectedNestedCode=T35.validateContentPack({...pack,packId:'v35-nested-code',records:[{id:'bad-code',name:'Bad code',code:'return 1'}]});
 const rejectedEvent=T35.validateContentPack({...pack,packId:'v35-event-handler',records:[{id:'bad-event',name:'Bad event',onerror:'run()'}]});
 const rejectedHtml=T35.validateContentPack({...pack,packId:'v35-html',records:[{id:'bad-html',name:'Bad HTML',summary:'<img src=x onerror=alert(1)>'}]});
 const rejectedScriptUrl=T35.validateContentPack({...pack,packId:'v35-script-url',records:[{id:'bad-url',name:'Bad URL',url:'javascript:alert(1)'}]});
 const rejectedMalformedUrl=T35.validateContentPack({...pack,packId:'v35-malformed-url',sourceUrl:'https://'});
 const rejectedCredentialUrl=T35.validateContentPack({...pack,packId:'v35-credential-url',sourceUrl:'https://user:secret@example.invalid/pack'});
 const rejectedSrdLicense=T35.validateContentPack({...pack,packId:'v35-bad-srd-license',distributionClass:'srd-derived',license:'MIT'});
 const rejectedUnknownOpenLicense=T35.validateContentPack({...pack,packId:'v35-unknown-open-license',distributionClass:'third-party-open',license:'Custom-Unknown'});
 const duplicateRecords=T35.validateContentPack({...pack,packId:'v35-duplicate-records',records:[
  {id:'same-id',name:'First record'},{id:'SAME-ID',name:'Second record'}]});
 const largePack=T35.validateContentPack({...pack,packId:'v35-too-large',records:Array.from({length:60},(_,i)=>({
  id:'large-'+i,name:'Large record '+i,description:'x'.repeat(19000)}))});
 const invalidChecksum=T35.validateContentPack({...pack,packId:'v35-invalid-checksum',checksum:'sha256:bad'});
 const rejectedChecksum=await T35.importContentPack({...pack,packId:'v35-bad-hash',checksum:'sha256:'+'0'.repeat(64)});
 const duplicateRevision=T33.revision(),duplicateImport=await T35.importContentPack({...pack,checksum});
 const importedCampaign=JSON.parse(JSON.stringify(T34.state.campaign));
 T34.state.campaign=importedCampaign;state=T34.state;
 const persisted=T35.ensureLedger(importedCampaign)?.contentPacks?.some(item=>item.packId===pack.packId&&item.checksum===checksum);
 assert('Data-only content import records complete provenance, canonical SHA-256 and non-executable data',
  planned.ok&&imported.status==='committed'&&imported.checksum===checksum&&
  T35.contentPacks().some(item=>item.packId===pack.packId&&item.checksum===checksum&&item.executable===false));
 assert('Equivalent content records hash identically regardless of object-key order',
  canonicalA===canonicalB&&changedHash!==canonicalA);
 assert('Content imports enforce bounded size, unique record IDs, and strict checksum syntax',
  largePack.ok===false&&largePack.reason==='content-pack-too-large'&&
  duplicateRecords.reason?.startsWith('duplicate-record-id:')&&invalidChecksum.reason==='invalid-content-checksum-format');
 assert('Content imports reject nested code, event handlers, markup and script URLs',
  rejectedScript.ok===false&&rejectedNestedCode.ok===false&&rejectedEvent.ok===false&&
  rejectedHtml.ok===false&&rejectedScriptUrl.ok===false);
 assert('Content imports require valid HTTPS origins and recognized distribution licenses',
  rejectedMalformedUrl.ok===false&&rejectedCredentialUrl.ok===false&&
  rejectedSrdLicense.ok===false&&rejectedUnknownOpenLicense.ok===false);
 assert('Rights attestation and imported content survive campaign JSON persistence',
  rejectedRights.ok===false&&persisted===true);
 assert('Duplicate content pack IDs are rejected atomically without a new campaign revision',
  duplicateImport.status==='rejected'&&duplicateImport.reason==='duplicate-content-pack-id'&&
  T33.revision()===duplicateRevision&&T35.contentPacks().filter(item=>item.packId===pack.packId).length===1);

 install();
 T34.state.campaign.consequenceLog=[];
 T34.state.campaign.multiplayer={active:true,hostName:'Test Host',hostPeerId:'host-peer',
  players:[],chat:[],maxPlayers:4};
 const conn1=connection('guest-peer-1');
 T35.attachHostConnection(conn1);fire(conn1,'open');
 fire(conn1,'data',{type:'JOIN',protocol:20,character:hero()});
 const welcome1=conn1.sent.find(message=>message?.type==='WELCOME');
 const player1=T34.state.campaign.multiplayer.players.find(player=>player.id==='guest-peer-1');
 const snapshot1=conn1.sent.find(message=>message?.type==='SNAPSHOT');
 const resumeToken=welcome1?.resumeToken;
 const originalHeroName=player1?.character?.name;
 assert('Host join creates a server-owned resume capability and strips it from snapshots',
  !!player1&&/^[0-9a-f]{48}$/i.test(resumeToken||'')&&
  !Object.prototype.hasOwnProperty.call(player1,'playerKey')&&!jsonHasResume(snapshot1));

 // A retransmitted JOIN on the same transport must be idempotent.
 const playerCountBeforeRepeat=T34.state.campaign.multiplayer.players.length;
 const replacementOnRepeat=hero();replacementOnRepeat.name='Duplicate Join Replacement';
 fire(conn1,'data',{type:'JOIN',protocol:20,character:replacementOnRepeat});
 const peerRecordsAfterRepeat=T34.state.campaign.multiplayer.players.filter(player=>player.id==='guest-peer-1');
 const repeatedWelcomes=conn1.sent.filter(message=>message?.type==='WELCOME');
 assert('Repeated JOIN is idempotent and preserves one player, the original character, and the same session capability',
  T34.state.campaign.multiplayer.players.length===playerCountBeforeRepeat&&
  peerRecordsAfterRepeat.length===1&&peerRecordsAfterRepeat[0]===player1&&
  player1.character?.name===originalHeroName&&repeatedWelcomes.length===2&&
  repeatedWelcomes[1]?.session===welcome1?.session&&
  repeatedWelcomes[1]?.resumeToken===resumeToken);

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
 const disconnected=T34.state.campaign.multiplayer.players.find(player=>player.resumeToken===resumeToken);
 const closedPeerRecords=T34.state.campaign.multiplayer.players.filter(player=>player.id==='guest-peer-1');
 assert('Disconnect preserves one original hero offline and leaves no connected duplicate peer records',
  disconnected?.id==='guest-peer-1'&&disconnected.connected===false&&
  disconnected.character?.name===originalHeroName&&
  T34.state.campaign.multiplayer.players.filter(player=>player.resumeToken===resumeToken).length===1&&
  closedPeerRecords.length===1&&closedPeerRecords.every(player=>player.connected===false));
 const conn3=connection('guest-peer-resume');
 T35.attachHostConnection(conn3);fire(conn3,'open');
 const replacementHero=hero();replacementHero.name='Client replacement';
 fire(conn3,'data',{type:'JOIN',protocol:20,resumeToken,character:replacementHero});
 const welcome3=conn3.sent.find(message=>message?.type==='WELCOME');
 const rejoined=T34.state.campaign.multiplayer.players.find(player=>player.resumeToken===resumeToken);
 const snapshot3=conn3.sent.find(message=>message?.type==='SNAPSHOT');
 assert('A valid host-issued bearer credential reconnects the same hero under a new transport ID',
  !!welcome3&&rejoined?.id==='guest-peer-resume'&&rejoined.connected===true&&
  rejoined.character?.name===originalHeroName&&
  T34.state.campaign.multiplayer.players.filter(player=>player.resumeToken===resumeToken).length===1&&
  !jsonHasResume(snapshot3));

 fire(conn3,'data',{type:'AI_SETTINGS',protocol:20,session:welcome3.session,settings:{difficulty:'Hard'}});
 assert('A connected Adventurer cannot send host-only Director settings',
  conn3.sent.some(message=>message?.type==='NOTICE'&&String(message.text||'').includes('host-permission-required')));

 fire(conn3,'data',{type:'CHAT',protocol:20,session:welcome3.session,text:'Authenticated chat'});
 assert('Authorized multiplayer chat is accepted only through the active session capability',
  T34.state.campaign.multiplayer.chat.some(entry=>entry.text==='Authenticated chat'));

 // Exercise the real transport entry point, not sr12HandleCombat directly.
 // A stale capability on the correct peer must be rejected before any action runs.
 const combatActor=T34.state.campaign.multiplayer.players.find(player=>player.resumeToken===resumeToken);
 combatActor.character.classId='Rogue';combatActor.character.classLevels={Rogue:2};
 combatActor.character.level=2;combatActor.character.hp=18;combatActor.character.mpDowned=false;
 combatActor.character.speed=30;combatActor.character.movement=30;
 combatActor.character.bonusActionSpent=false;combatActor.character.actionSpent=false;
 T34.state.combat={round:1,enemies:[{id:'training-dummy',name:'Training Dummy',hp:20,maxHp:20,ac:12,
  pos:{x:4,y:1},speed:0,conditions:[]}],map:{width:8,height:6,terrain:[]},
  mp:{turnOrder:[{kind:'hero',id:combatActor.id,name:combatActor.name,initiative:15}],index:0,
   heroPositions:{[combatActor.id]:{x:1,y:1}}}};
 fire(conn3,'data',{type:'COMBAT',protocol:20,session:'stale-combat-session',action:'cunning-dash'});
 const afterRejectedCombat=T34.state.campaign.multiplayer.players.find(player=>player.resumeToken===resumeToken);
 assert('Host COMBAT route rejects a stale per-connection session before dispatching the action',
  afterRejectedCombat?.character?.movement===30&&afterRejectedCombat?.character?.bonusActionSpent===false&&
  conn3.sent.some(message=>message?.type==='NOTICE'&&String(message.text||'').includes('session-capability-mismatch')));
 fire(conn3,'data',{type:'COMBAT',protocol:20,session:welcome3.session,action:'cunning-dash'});
 const afterAuthenticatedCombat=T34.state.campaign.multiplayer.players.find(player=>player.resumeToken===resumeToken);
 assert('Authenticated COMBAT packet follows peer identity and host routing into Rogue Cunning Action',
  afterAuthenticatedCombat?.id==='guest-peer-resume'&&afterAuthenticatedCombat.connected===true&&
  afterAuthenticatedCombat.character?.movement===60&&
  afterAuthenticatedCombat.character?.bonusActionSpent===true&&
  afterAuthenticatedCombat.character?.actionSpent===false&&
  T34.state.log.some(entry=>String(entry.msg||'').includes('uses Cunning Action to Dash')));
 fire(conn3,'close');
 const left=T34.state.campaign.multiplayer.players.find(player=>player.resumeToken===resumeToken);
 assert('Leaving after reconnect preserves the same hero as disconnected in the shared party',
  !!left&&left.id==='guest-peer-resume'&&left.connected===false&&
  left.character?.name===originalHeroName&&
  T34.state.campaign.multiplayer.players.filter(player=>player.resumeToken===resumeToken).length===1);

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
 // The V35 replay guards live in campaign.sr35, separately from the active V33 journal.
 const txDomainLedger=T35.ensureLedger();
 if(!txDomainLedger)throw new Error('V35 transaction archive is unavailable for capacity test.');
 txDomainLedger.transactionArchive=Array.from({length:20000},(_,i)=>({
  id:'archive-full-'+i,actionId:'archive-action-'+i,idempotencyKey:'permanent-key-'+i,
  fingerprint:'archived-fingerprint-'+i,revision:i+1,commandTypes:['legacy.invoke']
 }));
 txLedger.transactions=Array.from({length:4500},(_,i)=>({id:'pending-'+i,actionId:'pending-action-'+i,
  idempotencyKey:'pending-key-'+i,fingerprint:'pending-fingerprint-'+i,revision:i+1,commandTypes:['legacy.invoke']}));
 txLedger.events=Array.from({length:4500},(_,i)=>({id:'pending-event-'+i,sequence:i+1,transactionId:'pending-'+i}));
 const transactionsBeforeCapacity=txLedger.transactions.length,eventsBeforeCapacity=txLedger.events.length;
 const archiveGuardBeforeCapacity=txDomainLedger.transactionArchive[0]?.idempotencyKey;
 const blockedCompaction=T35.compactTransactions();
 assert('Transaction compaction refuses to evict old idempotency guards when archive capacity is exhausted',
  blockedCompaction===false&&txLedger.transactions.length===transactionsBeforeCapacity&&
  txLedger.events.length===eventsBeforeCapacity&&txDomainLedger.transactionArchive.length===20000&&
  txDomainLedger.transactionArchive[0]?.idempotencyKey===archiveGuardBeforeCapacity);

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

 const scope=String(process.env.SR35_TEST_SCOPE||'all');
 const selected=scope==='inventory'
  ?checks.filter(item=>/inventory|shop|equipment|sell|selling|craft|material|supply|potion|spell component|long-cast material|magic-item/i.test(item.name))
  :scope==='content'?checks.filter(item=>/content|provenance|SHA-256|D20 outcomes|Committed transaction events/i.test(item.name))
  :scope==='handlers'?checks.filter(item=>/pure combat handler|pure handler|combat planning/i.test(item.name))
  :scope==='multiplayer'?checks.filter(item=>/Host join|Repeated JOIN|Host authorization|legacy client-generated|Disconnect preserves|valid host-issued|connected Adventurer|Authorized multiplayer|Host COMBAT route|Authenticated COMBAT packet|Leaving after reconnect/i.test(item.name))
  :checks;
 for(const item of selected)console.log((item.pass?'PASS ':'FAIL ')+item.name+(item.detail?' — '+item.detail:''));
 console.log('\nRESULT '+selected.filter(item=>item.pass).length+'/'+selected.length+' V35 '+scope+' assertions passed');
 if(selected.some(item=>!item.pass))process.exitCode=1;
}
run().catch(error=>{console.error(error);process.exitCode=1;});
