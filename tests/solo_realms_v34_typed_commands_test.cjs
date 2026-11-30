#!/usr/bin/env node
// V34: typed command preconditions around active gameplay mutation entry points.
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
 fetch:async()=>{throw Error('Unexpected network request in V34 typed-command tests.');}
};
context.globalThis=context;
vm.runInNewContext(scripts[0],context,{timeout:60000,filename:'Solo_Realms_V34_Typed_Commands'});
const T34=context.__SR34_TEST,T33=context.__SR33_TEST,T20=context.__SR20_TEST,T21=context.__SR21_TEST;
if(!T34||T34.version!=='34.0.0'||!T33||!T20||!T21)throw new Error('V34 or required runtime test interfaces are missing.');
const checks=[];
function assert(name,value,detail=''){checks.push({name,pass:!!value,detail:String(detail||'')});}
function hero(extra={}){
 return {id:'hero-34',name:'V34 Tester',classId:'Paladin',ancestry:'Human',level:9,classLevels:{Paladin:9},
  stats:{STR:14,DEX:12,CON:14,INT:10,WIS:14,CHA:16},hp:18,maxHp:36,xp:0,gold:30,
  proficiencies:['Athletics','Insight','Perception'],inventory:[
   {id:'potion-34',name:'Healing Potion',type:'potion',count:2,healing:'1d4+1'},
   {id:'rations-34',name:'Rations',type:'supply',count:2}
  ],spells:[],preparedSpells:[],conditions:[],activeEffects:[],
  resourcesByClass:{Paladin:{channel:1,channelMax:2,layOnHands:5,layOnHandsMax:45}},actionSpent:false,bonusActionSpent:false,reactionAvailable:true,
  ...extra};
}
function fresh(){
 return {character:hero(),campaign:{id:'v34-campaign',day:1,chapter:1,region:'Test Reach',location:'Stonebridge',
  title:'V34 Test Campaign',companions:[],npcs:[{id:'mara-34',name:'Mara Venn',relationship:0}],
  sideQuests:[],mainQuest:{title:'Test objective',goal:'Find the marker',progress:0,target:1}},
  log:[],combat:null,view:'adventure'};
}
function install(extra={}){
 T34.state=fresh();
 T34.state={...T34.state,...extra};
 T20.ensure();T21.ensure();
 return T34.state;
}
function lastTransaction(){return T33.transactions[T33.transactions.length-1]||null;}
try{
 install();
 assert('V34 exposes the versioned typed-command layer and V33 transaction boundary',
  T34.version==='34.0.0'&&T34.commandTypes.includes('healing.apply')&&T34.commandTypes.includes('death_save.resolve')&&typeof T34.validateCommand==='function');

 const actor=T34.state.character;
 const spendStart=T33.revision();
 const spendResult=T34.spend(actor,'Paladin','channel',1);
 const spendTx=lastTransaction();
 assert('Direct class-resource spending commits as a typed resource.spend command',
  spendResult===true&&actor.resourcesByClass.Paladin.channel===0&&T33.revision()===spendStart+1&&spendTx?.commandTypes.includes('resource.spend'),
  JSON.stringify({spendResult,resources:actor.resourcesByClass,revision:T33.revision(),spendStart,spendTx,toast:toast.textContent||toast.innerHTML}));
 const afterSpendRevision=T33.revision();
 const spendAgain=T34.spend(actor,'Paladin','channel',1);
 assert('An exhausted class resource is rejected before the legacy decrement runs',
  spendAgain===false&&actor.resourcesByClass.Paladin.channel===0&&T33.revision()===afterSpendRevision,
  JSON.stringify({spendAgain,resources:actor.resourcesByClass,revision:T33.revision(),afterSpendRevision,toast:toast.textContent||toast.innerHTML}));

 install();
 const supplyStart=T33.revision();
 const supplyResult=T34.consumeSupply(/Rations/i);
 const supplyTx=lastTransaction();
 assert('The live supply-consumption path validates item ownership and decrements one stack item',
  supplyResult===true&&T34.state.character.inventory.find(x=>x.id==='rations-34')?.count===1&&
  T33.revision()===supplyStart+1&&supplyTx?.commandTypes.includes('item.consume'));
 const afterSupplyRevision=T33.revision();
 T34.state.character.inventory=[];
 const missingSupply=T34.consumeSupply(/Rations/i);
 assert('A missing supply item returns the legacy optional-supply false result without advancing the campaign revision',
  missingSupply===false&&T33.revision()===afterSupplyRevision);
 const optionalSupplyStart=T33.revision();
 const optionalSupply=T34.runTyped('player_action',{actor:T34.state.character,entryPoint:'v34-optional-supply',
  payload:{actionText:'Continue after checking optional rations'}},()=>{
   const consumed=T34.consumeSupply(/Rations/i);
   T34.state.campaign.v34ContinuedAfterOptionalSupply=true;
   return consumed===false;
  });
 const optionalSupplyTx=lastTransaction();
 assert('A missing optional supply check joins the outer transaction as a compatibility no-op',
  optionalSupply?.status==='committed'&&optionalSupply?.result===true&&T34.state.campaign.v34ContinuedAfterOptionalSupply===true&&
  T33.revision()===optionalSupplyStart+1&&optionalSupplyTx?.commandTypes.includes('legacy.invoke'),
  JSON.stringify({optionalSupply,continued:T34.state.campaign.v34ContinuedAfterOptionalSupply,
   revision:T33.revision(),optionalSupplyStart,optionalSupplyTx,toast:toast.textContent||toast.innerHTML}));

 install();
 const beforePotionHP=T34.state.character.hp;
 const potionStart=T33.revision();
 T34.useItem(0);
 const potionTx=lastTransaction();
 assert('Inventory potion use commits both item.consume and nested healing.apply',
  T34.state.character.hp>beforePotionHP&&T34.state.character.inventory[0].count===1&&
  T33.revision()===potionStart+1&&potionTx?.commandTypes.includes('item.consume')&&
  potionTx?.commandTypes.includes('healing.apply'));

 install();
 const enemy={id:'goblin-34',name:'V34 Goblin',hp:20,maxHp:20,ac:12,stats:{STR:10,DEX:12,CON:10},resistances:[],immunities:[],vulnerabilities:[],conditions:[]};
 T34.state.combat={mp:false,round:1,heroPos:{x:0,y:0},target:0,enemies:[enemy]};
 const damageStart=T33.revision();
 const damageResult=T34.damageEnemy(enemy,6,'fire');
 const damageTx=lastTransaction();
 assert('Enemy damage commits through damage.apply with the real target and damage type',
  damageResult===6&&enemy.hp===14&&T33.revision()===damageStart+1&&damageTx?.commandTypes.includes('damage.apply'));
 const invalidDamage=T34.validateCommand({type:'damage.apply',actorId:'hero-34',strictActor:true,
  targetIds:['goblin-34'],payload:{amount:3,damageType:'arcane',targetRequired:true}});
 assert('Unsupported damage types are rejected by the typed command validator',
  invalidDamage.some(x=>x.includes('invalid-damage-type')));

 install();
 const spellUnknown=T34.validateCommand({type:'spell.cast',actorId:'hero-34',strictActor:true,
  payload:{spellId:'V34 Spell That Does Not Exist'}});
 assert('Spell commands reject unknown spell identifiers before slot or effect mutation',
  spellUnknown.some(x=>x.includes('spell-not-found')));

 T34.state.character.actionSpent=true;
 const actionCostErrors=T34.validateCommand({type:'action.resolve',actorId:'hero-34',strictActor:true,
  payload:{entryPoint:'v34-action-economy',actionCost:'action',inCombat:true}});
 assert('Action-cost metadata enforces an already-spent Action before execution',
  actionCostErrors.some(x=>x.includes('action-already-spent')));
 T34.state.character.actionSpent=false;

 const resourceErrors=T34.validateCommand({type:'resource.spend',actorId:'hero-34',strictActor:true,
  payload:{entryPoint:'resource-test',classId:'Paladin',resource:'channel',amount:2}});
 assert('Typed resource commands reject quantities exceeding the class resource balance',
  resourceErrors.some(x=>x.includes('insufficient-resource:Paladin.channel')));

 const itemErrors=T34.validateCommand({type:'item.consume',actorId:'hero-34',strictActor:true,
  payload:{entryPoint:'item-test',itemId:'missing-item-34',quantity:1}});
 assert('Typed item commands reject inventory IDs not owned by the actor',
  itemErrors.some(x=>x.includes('item-not-owned')||x.includes('item-id-required')));

 const restCommand=T34.buildCommand('long_rest',{entryPoint:'longRest',actorId:'hero-34',
  payload:{entryPoint:'longRest',restType:'long'}});
 T34.state.combat={round:1,enemies:[]};
 const combatRestErrors=T34.validateCommand(restCommand);
 assert('Rest commands are rejected during active combat',combatRestErrors.some(x=>x.includes('cannot-rest-during-combat')));
 T34.state.combat=null;T34.state.character.gold=0;
 const validLongRestPreconditions=T34.validateCommand(restCommand);
 assert('The active resource-aware Long Rest does not require legacy inn gold',!validLongRestPreconditions.some(x=>x.includes('insufficient-gold-for-long-rest')));

 install();
 T34.state.character.weapon='Dagger';
 const distant={id:'distant-34',name:'Distant Target',hp:20,maxHp:20,ac:10,pos:{x:100,y:0},stats:{STR:10,DEX:10,CON:10},conditions:[]};
 T34.state.combat={mp:false,round:1,heroPos:{x:0,y:0},target:0,enemies:[distant]};
 const attackDescriptor=T34.describe('sr11HeroAttack',[],'player_attack');
 const attackRevision=T33.revision();
 const attackResult=T34.heroAttack();
 assert('The live solo weapon attack path supplies target/range preconditions and rejects an out-of-range target',
  attackDescriptor.payload.rangeCheck===true&&attackResult===false&&distant.hp===20&&T33.revision()===attackRevision);

 install();
 T34.state.character.hp=0;T34.state.character.deathSuccess=0;T34.state.character.deathFailure=0;
 T34.state.combat={mp:false,downed:true,round:2,enemies:[]};
 const deathStart=T33.revision();
 const deathResult=T34.deathSave();
 const deathTx=lastTransaction();
 assert('Solo death saves are committed as death_save.resolve only while the hero is downed',
  deathResult===true&&T34.state.character.deathSuccess===1&&T33.revision()===deathStart+1&&
  deathTx?.commandTypes.includes('death_save.resolve'));

 install();
 const goldBefore=T34.state.character.gold,dayBefore=T34.state.campaign.day,restStart=T33.revision();
 const restResult=T34.longRest();
 const restTx=lastTransaction();
 assert('A valid Long Rest commits as rest.complete, advances exactly one day, and preserves the no-cost rest rule',
  restResult!==false&&T34.state.character.gold===goldBefore&&T34.state.campaign.day===dayBefore+1&&
  T33.revision()===restStart+1&&restTx?.commandTypes.includes('rest.complete'),
  JSON.stringify({restResult,gold:T34.state.character.gold,goldBefore,day:T34.state.campaign.day,dayBefore,
   revision:T33.revision(),restStart,restTx,toast:toast.textContent||toast.innerHTML}));

 for(const item of checks)console.log((item.pass?'PASS ':'FAIL ')+item.name+(item.detail?' — '+item.detail:''));
 console.log('\nRESULT '+checks.filter(item=>item.pass).length+'/'+checks.length+' V34 typed-command assertions passed');
 if(checks.some(item=>!item.pass))process.exitCode=1;
}catch(error){console.error(error);process.exitCode=1;}
