#!/usr/bin/env node
// V30 P2: final-runtime regression coverage for critical direct-total attacks and hero-save options.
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
const storage=new Map(),session=new Map(),math=Object.create(Math);math.random=()=>.5;
const context={
 console,document,window:{},location:{protocol:'https:',search:'',href:'https://example.invalid/'},
 localStorage:{getItem(k){return storage.has(k)?storage.get(k):null;},setItem(k,v){storage.set(k,String(v));},removeItem(k){storage.delete(k);}},
 sessionStorage:{getItem(k){return session.has(k)?session.get(k):null;},setItem(k,v){session.set(k,String(v));},removeItem(k){session.delete(k);}},
 URLSearchParams,URL,Blob,FileReader:function(){},setTimeout,clearTimeout,Math:math,Date,JSON,Map,Set,Array,Object,String,Number,Boolean,RegExp,Error,Promise,Intl,
 performance:{now:()=>0},navigator:{onLine:true},crypto:require('node:crypto').webcrypto,AbortController,
 fetch:async()=>{throw Error('Unexpected network request in V30 P2 tests.');}
};
context.globalThis=context;
vm.runInNewContext(scripts[0],context,{timeout:60000,filename:'Solo_Realms_V30_P2_Attack_Save_Repair'});
const T25=context.__SR25_TEST,T18=context.__SR18_TEST,T30=context.__SR30_TEST;
if(!T25||!T18||!T30||typeof T30.companionTurn!=='function'||typeof T30.usePower!=='function'||typeof T30.legacyDeathSave!=='function')
 throw new Error('V25/V18/V30 P2 test interfaces are missing.');
const checks=[];
function assert(name,value,detail=''){checks.push({name,pass:!!value,detail:String(detail||'')});}
function withUniforms(values,fn){
 const prior=math.random,queue=values.slice();
 math.random=()=>{
  if(!queue.length)return prior();
  const value=Number(queue.shift());
  if(!Number.isFinite(value)||value<1||value>20) return value;
  return (value-0.5)/20;
 };
 try{return fn();}finally{math.random=prior;}
}
function hero(classId='Rogue',extra={}){
 return {id:'p2-hero',name:'P2 Test Hero',classId,ancestry:'Human',level:5,classLevels:{[classId]:5},
  stats:{STR:10,DEX:14,CON:10,INT:10,WIS:10,CHA:10},hp:30,maxHp:30,tempHP:0,guard:0,
  conditions:[],activeEffects:[],feats:[],proficiencies:[],savingThrows:[],actionSpent:false,
  bonusActionSpent:false,reactionAvailable:true,...extra};
}
function installState(character,{companions=[],enemies=[],combat={}}={}){
 T30.state={character,campaign:{day:1,location:'Test Town',region:'Test Reach',visited:['Test Town'],
  companions,npcs:[],sideQuests:[],flags:{},dungeon:{active:false},story:{name:'P2 Test Chronicle',villain:'Test Villain',
   relic:'Test Relic',region:{name:'Test Reach'},twist:'test twist',motive:'test motive'},
  mainStep:0,mainQuest:{title:'Test Quest',kind:'test',description:'Test',progress:0,goal:1,status:'active'}},
  combat:{round:1,target:0,enemies,map:{width:8,height:6,terrain:[]},heroPos:{x:1,y:1},
   initiativeOrder:[{id:'hero',name:character.name,kind:'hero'}],turnIndex:0,downed:false,...combat},log:[]};
 return T30.state;
}
try{
 const typedReferences=html.split('sr25ResolveAttackTotal(').length-1;
 const booleanReferences=html.split('sr25AttackTotalSuccess(').length-1;
 const companionAndFeatureRecords=['lastCompanionAttackDecision=resolved','lastClassPowerAttackDecision=resolved','lastFeatureAttackDecision=resolved'].filter(token=>html.includes(token)).length;
 assert('Remaining direct-total attacks stay typed and migrated companion/class-feature callers retain full attack records',
  typedReferences>=11&&booleanReferences===1&&companionAndFeatureRecords===3,
  `typed references=${typedReferences}; Boolean references=${booleanReferences}; caller record hooks=${companionAndFeatureRecords}/3`);

 // Active actor-order companion attack: a natural 20 doubles dice only, not the +2 flat damage.
 const companion={id:'p2-companion',name:'Critical Companion',hp:20,maxHp:20,attack:0,damage:'1d6+2',ac:100,dex:10,conditions:[]};
 const companionTarget={id:'p2-companion-target',name:'Companion Target',hp:100,maxHp:100,ac:15,pos:{x:2,y:1},conditions:[],resistances:[],immunities:[],vulnerabilities:[]};
 installState(hero('Fighter'),{companions:[companion],enemies:[companionTarget]});
 withUniforms([.999999,.5,.5],()=>T30.companionTurn({index:0}));
 assert('Live initiative-order companion critical adds one extra damage die but not a second flat modifier',
  companionTarget.hp===90,`remaining HP=${companionTarget.hp}; expected 90 after 1d6+2 plus one extra 1d6`);

 // Legacy downed-save action remains wired to its own death-save procedure.
 const downedHero=hero('Fighter',{hp:0,deathSuccess:0,deathFailure:0});
 const legacyCompanion={id:'p2-legacy-companion',name:'Downed Hero Companion',hp:30,maxHp:30,attack:0,damage:'1d6+2',ac:100,dex:10,conditions:[]};
 const legacyTarget={id:'p2-legacy-target',name:'Legacy Target',hp:100,maxHp:100,ac:15,pos:{x:2,y:1},conditions:[],resistances:[],immunities:[],vulnerabilities:[]};
 installState(downedHero,{companions:[legacyCompanion],enemies:[legacyTarget],combat:{downed:true}});
 withUniforms([.499999,.999999,.5,.5,.499999],()=>T30.legacyDeathSave());
 assert('Legacy death-save companion attack also applies critical dice-only damage',
  legacyTarget.hp===90,`remaining HP=${legacyTarget.hp}; expected 90 after critical companion strike`);

 // The Monk Focus action is live through usePower and has two independent 1d6 strikes.
 const monk=hero('Monk',{level:2,classLevels:{Monk:2},focus:2,bonusUnarmedAttacks:0});
 const monkTarget={id:'p2-monk-target',name:'Monk Target',hp:100,maxHp:100,ac:10,pos:{x:2,y:1},conditions:[],resistances:[],immunities:[],vulnerabilities:[]};
 installState(monk,{enemies:[monkTarget]});
 withUniforms([.999999,.5,.5,.45,.5],()=>T30.usePower());
 assert('Live Monk Focus Flurry doubles only the 1d6 critical damage die and adds Dexterity once per strike',
  monkTarget.hp===84&&monk.focus===1&&monk.resourcesByClass?.Monk?.focus===1,`remaining HP=${monkTarget.hp}; focus mirror=${monk.focus}; canonical Focus=${monk.resourcesByClass?.Monk?.focus}; expected 84 HP and one Focus spent`);

 // Explicit DC, Advantage mode and auto-fail policy survive the full V25 -> V29 -> V30 chain.
 const saveHero=hero('Rogue',{stats:{STR:10,DEX:14,CON:10,INT:10,WIS:10,CHA:10}});
 const advantage=withUniforms([2,13],()=>T30.heroSave(saveHero,'WIS',null,{saveDC:8},{dc:15,mode:'advantage'}));
 assert('Hero-save options preserve explicit DC and Advantage through every wrapper',
  advantage?.d1===2&&advantage?.d2===13&&advantage?.selected===13&&advantage?.advantage===true&&advantage?.dc===15&&advantage?.total===13&&!advantage?.success,
  JSON.stringify({d1:advantage?.d1,d2:advantage?.d2,selected:advantage?.selected,advantage:advantage?.advantage,dc:advantage?.dc,total:advantage?.total,success:advantage?.success}));

 const forcedAutoFail=withUniforms([20],()=>T30.heroSave(hero('Rogue'),'WIS',null,{saveDC:10},{dc:10,autoFail:true}));
 assert('Explicit auto-fail policy is not erased by later save wrappers',
  forcedAutoFail?.autoFail===true&&forcedAutoFail?.success===false&&forcedAutoFail?.total===-Infinity);

 const legendary=hero('Rogue',{special_abilities:[{name:'Legendary Resistance (1/Day)',desc:'If the creature fails a saving throw, it can choose to succeed instead.'}],legendaryResistanceRemaining:1});
 const legendarySave=withUniforms([1],()=>T30.heroSave(legendary,'WIS',null,{saveDC:5},{dc:30,useLegendaryResistance:true}));
 assert('Legendary Resistance policy survives wrapper forwarding and its success remains authoritative',
  legendarySave?.success===true&&legendarySave?.legendaryResistanceUsed===true&&legendarySave?.legendaryResistanceRemaining===0&&legendarySave?.total<legendarySave?.dc,
  JSON.stringify({success:legendarySave?.success,used:legendarySave?.legendaryResistanceUsed,remaining:legendarySave?.legendaryResistanceRemaining,total:legendarySave?.total,dc:legendarySave?.dc}));

 const fighter=hero('Fighter',{level:9,classLevels:{Fighter:9},indomitableReady:true,indomitableUses:1});
 const noReroll=withUniforms([3],()=>T30.heroSave(fighter,'WIS',null,{saveDC:20},{dc:20,allowIndomitableReroll:false}));
 assert('Per-request Indomitable policy prevents a reroll and preserves the prepared use',
  noReroll?.success===false&&noReroll?.indomitableUsed!==true&&fighter.indomitableReady===true&&fighter.indomitableUses===1);

 for(const item of checks)console.log(`${item.pass?'PASS':'FAIL'} ${item.name}${item.detail?' — '+item.detail:''}`);
 console.log(`\nRESULT ${checks.filter(item=>item.pass).length}/${checks.length} V30 P2 final-runtime attack critical and save-option assertions passed`);
 if(checks.some(item=>!item.pass))process.exitCode=1;
}catch(error){console.error(error);process.exitCode=1;}
