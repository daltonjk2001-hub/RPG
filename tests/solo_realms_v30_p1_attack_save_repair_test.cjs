#!/usr/bin/env node
// V30 P1: test-first regression coverage for the seven attack/save audit findings.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),cp=require('node:child_process');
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
 fetch:async()=>{throw Error('Unexpected network request in V30 P1 tests.');}
};
context.globalThis=context;
vm.runInNewContext(scripts[0],context,{timeout:60000,filename:'Solo_Realms_V30_P1_Attack_Save_Repair'});
const T25=context.__SR25_TEST,T14=context.__SR14_TEST,T15=context.__SR15_TEST,T18=context.__SR18_TEST,D=context.__SR29_DEATH_TEST,T29=context.__SR29_TEST,T30=context.__SR30_TEST;
if(!T25||!T14||!T15||!T18||!D||!T29||!T30)throw new Error('V25/V29 test interfaces are missing.');
const checks=[],initialState=T18.state;
function assert(name,value,detail=''){checks.push({name,pass:!!value,detail:String(detail||'')});}
function actor(extra={}){
 return {id:'v30-hero',name:'V30 Test Hero',classId:'Rogue',ancestry:'Human',level:5,classLevels:{Rogue:5},
  stats:{STR:10,DEX:14,CON:10,INT:10,WIS:10,CHA:10},hp:30,maxHp:30,tempHP:0,guard:0,
  conditions:[],activeEffects:[],feats:[],proficiencies:[],savingThrows:[],actionSpent:false,
  bonusActionSpent:false,reactionAvailable:true,...extra};
}
function stateFor(character,enemies=[],mp=null){
 const player={id:character.id||'v30-hero',name:character.name||'V30 Test Hero',connected:true,character};
 const positions={};positions[player.id]={x:1,y:1};
 T18.state={character,campaign:{day:1,location:'Test Town',region:'Test Reach',visited:['Test Town'],companions:[],npcs:[],sideQuests:[],flags:{},world:{factions:[]},story:{name:'Test Chronicle',villain:'Test Villain',relic:'Test Relic',region:{name:'Test Reach'},twist:'a hidden danger',motive:'a test motive'},mainStep:0,mainQuest:{title:'Test Quest',kind:'test',description:'Test',progress:0,goal:1,status:'active'},multiplayer:{active:!!mp,players:[player]}},
  combat:{round:1,target:0,enemies,map:{width:20,height:8,terrain:[]},heroPos:{x:1,y:1},
   mp:mp?{heroPositions:{...positions,...mp.heroPositions},turnOrder:[{kind:'hero',id:player.id}],index:0}:null},log:[]};
 return player;
}
function withUniforms(values,fn){
 const prior=math.random,queue=values.slice();
 math.random=()=>queue.length?queue.shift():prior();
 try{return fn();}finally{math.random=prior;}
}
function hasCondition(creature,name){
 return (creature.conditions||[]).some(x=>(typeof x==='string'?x:x?.name)===name);
}
function concentrationLogs(state){
 return (state.log||[]).filter(x=>/concentration (?:breaks|holds|maintained|lost)|loses concentration|maintains concentration/i.test(String(x.msg||x)));
}
try{
 // AS-01: Parry cannot defeat a natural-20 attack.
 const attacker=actor({id:'parry-attacker',classId:'Fighter',classLevels:{Fighter:5},level:5});
 const parry={id:'parry-target',name:'Parry Guard',hp:20,maxHp:20,ac:21,
  reactions:[{name:'Parry',description:'Adds 5 to its AC against one melee attack.'}],
  reactionAvailable:true,conditions:[]};
 const parryRoll=withUniforms([0.999999],()=>T18.attackRoll(5,attacker,parry,true));
 const parryResult=T25.resolveAttackRecord(parryRoll,21);
 assert('AS-01 natural 20 cannot be parried or consume the target reaction',
  parryResult.success&&parryResult.critical&&parry.reactionAvailable!==false&&parry._sr18ParryUsed!==true&&
   !T18.state.log.some(x=>/uses Parry to turn the blow aside/i.test(x.msg||'')),
  JSON.stringify({roll:parryRoll,result:parryResult,reactionAvailable:parry.reactionAvailable,log:T18.state.log}));

 // AS-02: Abjure Foes must target up to CHA modifier visible creatures within 60 feet
 // and resolve each creature's actual Wisdom save bonus.
 const paladin=actor({id:'abjure-paladin',name:'Abjure Paladin',classId:'Paladin',level:9,
  classLevels:{Paladin:9},stats:{STR:10,DEX:10,CON:10,INT:10,WIS:10,CHA:16},
  resourcesByClass:{Paladin:{channel:1}},actionSpent:false});
 const near={id:'foe-near',name:'Near Guard',hp:20,maxHp:20,stats:{STR:10,DEX:10,CON:10,INT:10,WIS:12,CHA:10},saves:{WIS:6},conditions:[],pos:{x:2,y:1}};
 const middle={id:'foe-mid',name:'Middle Guard',hp:20,maxHp:20,stats:{STR:10,DEX:10,CON:10,INT:10,WIS:10,CHA:10},saves:{WIS:0},conditions:[],pos:{x:8,y:1}};
 const far={id:'foe-far',name:'Far Guard',hp:20,maxHp:20,stats:{STR:10,DEX:10,CON:10,INT:10,WIS:10,CHA:10},saves:{WIS:10},conditions:[],pos:{x:12,y:1}};
 const beyond={id:'foe-beyond',name:'Distant Guard',hp:20,maxHp:20,stats:{STR:10,DEX:10,CON:10,INT:10,WIS:10,CHA:10},saves:{WIS:0},conditions:[],pos:{x:14,y:1}};
 T14.applyDerived(paladin);
 T15.ensure(paladin);
 const paladinPlayer=stateFor(paladin,[near,middle,far,beyond],{heroPositions:{'abjure-paladin':{x:1,y:1}}});
 paladin.resourcesByClass.Paladin.channelMax=Number(paladin.resourcesByClass.Paladin.channelMax)||2;
 paladin.resourcesByClass.Paladin.channel=1;
 paladin.channelDivinityUses=1;
 if(paladin.sr15ResourceMeta?.aliasSnapshot)paladin.sr15ResourceMeta.aliasSnapshot.channelDivinityUses=1;
 const channelBefore=Number(paladin.resourcesByClass.Paladin.channel)||0;
 let abjureResult=false;
 if(typeof T14.runFeature==='function')abjureResult=withUniforms([0.4,0,0.9],()=>T14.runFeature(paladinPlayer,'abjureFoes','foe-near,foe-mid,foe-far'));
 assert('AS-02 Abjure Foes uses typed Wisdom saves and a CHA-limited 60-foot target set',
  typeof T14.runFeature==='function'&&abjureResult===true&&!hasCondition(near,'frightened')&&
   hasCondition(middle,'frightened')&&!hasCondition(far,'frightened')&&!hasCondition(beyond,'frightened')&&
   paladin.actionSpent===true&&Number(paladin.resourcesByClass?.Paladin?.channel)===channelBefore-1,
  JSON.stringify({featureHook:typeof T14.runFeature,result:abjureResult,conditions:[near,middle,far,beyond].map(x=>[x.id,x.conditions]),actionSpent:paladin.actionSpent,channelBefore,channel:paladin.resourcesByClass.Paladin.channel}));

 const missingWisdom=actor({id:'missing-wisdom-monster',stats:{STR:10,DEX:10,CON:10,INT:10,CHA:10}});
  const missingWisdomSave=T25.resolveCreatureSavingThrow(missingWisdom,'WIS',[20],0,15);
  const legendaryFoe=actor({id:'abjure-legendary',stats:{STR:10,DEX:10,CON:10,INT:10,WIS:10,CHA:10},
   statBlock:{special_abilities:[{name:'Legendary Resistance (3/Day)',desc:'If the creature fails a saving throw, it can choose to succeed instead.'}]}});
  const legendaryAbjureSave=T25.withD20Rolls([1],()=>T25.resolveCreatureSavingThrow(legendaryFoe,'WIS',[1],0,15,{useLegendaryResistance:true}));
  assert('AS-02 typed creature saves retain missing-score automatic failure and explicit Legendary Resistance',
   missingWisdomSave.autoFail&&!missingWisdomSave.success&&legendaryAbjureSave.success&&legendaryAbjureSave.legendaryResistanceUsed,
   JSON.stringify({missingWisdomSave,legendaryAbjureSave}));
  T30.abjureBeginEnemyTurn(middle);
  const movementClaim=T30.abjureClaimChoice(middle,'move');
  const movementBlocksAction=!T30.abjureCanUse(middle,'action')&&!T30.abjureCanUse(middle,'bonus-action');
  T30.abjureBeginEnemyTurn(middle);
  const actionClaim=T30.abjureClaimChoice(middle,'action');
  const actionBlocksMove=!T30.abjureCanUse(middle,'move')&&!T30.abjureCanUse(middle,'bonus-action');
  const damageTaken=T29.applyEnemyDamage(middle,1,'physical');
  assert('AS-02 Abjure Foes permits only one of movement, action, or bonus action and damage ends its Frightened effect',
   movementClaim&&movementBlocksAction&&actionClaim&&actionBlocksMove&&damageTaken>0&&!hasCondition(middle,'frightened'),
   JSON.stringify({movementClaim,movementBlocksAction,actionClaim,actionBlocksMove,damageTaken,conditions:middle.conditions}));

  // AS-03a: One damage event must produce one normal concentration save.
 const duplicateHero=actor({id:'duplicate-concentration',classId:'Wizard',classLevels:{Wizard:5},level:5,
  concentration:{spell:'Focused Ward',rounds:10}});
 const duplicatePlayer=stateFor(duplicateHero);
 const monster={id:'concentration-monster',name:'Concentration Monster',hp:20,maxHp:20};
 const duplicateState=T18.state;
 withUniforms([0.999999,0],()=>T18.monsterDamage({player:duplicatePlayer,pos:null},10,'physical',monster));
 assert('AS-03 a solo monster damage event rolls concentration exactly once',
  concentrationLogs(duplicateState).length===1&&!!duplicateHero.concentration,
  JSON.stringify({checks:concentrationLogs(duplicateState),concentration:duplicateHero.concentration,log:duplicateState.log}));

 // AS-03b: Temporary HP does not erase the concentration save trigger or lower its DC.
 const tempHpHero=actor({id:'temp-hp-concentration',concentration:{spell:'Focused Ward',rounds:10},tempHP:20});
 const tempHpPlayer=stateFor(tempHpHero);
 const tempHpState=T18.state;
 withUniforms([0.999999],()=>D.damagePlayer(10));
 assert('AS-03 damage absorbed by Temporary HP still triggers a concentration save',
  concentrationLogs(tempHpState).length===1&&!!tempHpHero.concentration&&tempHpHero.tempHP===10,
  JSON.stringify({checks:concentrationLogs(tempHpState),concentration:tempHpHero.concentration,tempHP:tempHpHero.tempHP,player:tempHpPlayer.id}));

 // AS-03c: War Caster grants Advantage, not a flat +2, in solo and multiplayer.
 const soloWarCaster=actor({id:'solo-war-caster',classId:'Rogue',classLevels:{Rogue:5},level:5,
  feats:['WarCaster'],concentration:{spell:'Ward',rounds:10}});
 stateFor(soloWarCaster);
 const soloWarCasterState=T18.state;
 withUniforms([0.1,0.9],()=>D.damagePlayer(10));
 assert('AS-03 War Caster Advantage is used for a solo concentration save',
  !!soloWarCaster.concentration&&concentrationLogs(soloWarCasterState).length===1&&/19 vs DC 10/.test(concentrationLogs(soloWarCasterState)[0]?.msg||''),
  JSON.stringify({concentration:soloWarCaster.concentration,checks:concentrationLogs(soloWarCasterState)}));
 const mpWarCaster=actor({id:'mp-war-caster',classId:'Rogue',classLevels:{Rogue:5},level:5,
  feats:['WarCaster'],concentration:{spell:'Ward',rounds:10}});
 const mpPlayer=stateFor(mpWarCaster,[],{heroPositions:{'mp-war-caster':{x:1,y:1}}});
 const mpWarCasterState=T18.state;
 withUniforms([0.1,0.9],()=>D.multiplayerDamageHero(mpPlayer,10,'physical',null));
 assert('AS-03 War Caster Advantage is used for a multiplayer concentration save',
  !!mpWarCaster.concentration&&concentrationLogs(mpWarCasterState).length===1&&/19 vs DC 10/.test(concentrationLogs(mpWarCasterState)[0]?.msg||''),
  JSON.stringify({concentration:mpWarCaster.concentration,checks:concentrationLogs(mpWarCasterState)}));

 const resistantConcentration=actor({id:'resistant-concentration',classId:'Fighter',level:20,classLevels:{Fighter:20},resistances:['fire'],stats:{STR:10,DEX:14,CON:30,INT:10,WIS:10,CHA:10},concentration:{spell:'Ward',rounds:10}});
  stateFor(resistantConcentration);
  const resistantState=T18.state;
  withUniforms([0.999999,0.999999],()=>{
   D.damagePlayer(100,'fire');
   D.damagePlayer(100,'fire');
  });
  assert('AS-03 separate damage events each cause one check and damage resistance is included before the DC is capped at 30',
   concentrationLogs(resistantState).length===2&&!!resistantConcentration.concentration&&
    concentrationLogs(resistantState).every(x=>/vs DC 25/.test(x.msg||'')),
   JSON.stringify({checks:concentrationLogs(resistantState),concentration:resistantConcentration.concentration}));

  const cappedConcentration=actor({id:'capped-concentration',concentration:{spell:'Ward',rounds:10}});
  stateFor(cappedConcentration);
  const cappedState=T18.state;
  withUniforms([0.999999],()=>D.damagePlayer(100,'fire'));
  assert('AS-03 concentration DC is capped at 30 after damage reductions and before Temporary HP',
   concentrationLogs(cappedState).length===1&&/vs DC 30/.test(concentrationLogs(cappedState)[0]?.msg||''),
   JSON.stringify({checks:concentrationLogs(cappedState),concentration:cappedConcentration.concentration}));

  // AS-04: Indomitable arms a use and spends it only after a failed-save reroll.
 const indomitableHero=actor({id:'indomitable-fighter',classId:'Fighter',classLevels:{Fighter:9},level:9,
  indomitableUses:1,indomitableReady:false,stats:{STR:14,DEX:10,CON:14,INT:10,WIS:10,CHA:10}});
 const indomitablePlayer=stateFor(indomitableHero);
 let indomitableArmed=false,indomitableSave=null;
 if(typeof T14.runFeature==='function'){
  indomitableArmed=T14.runFeature(indomitablePlayer,'indomitable');
  indomitableSave=T25.withD20Rolls([5,10],()=>T25.heroSave(indomitableHero,'WIS',null,{saveDC:15}));
 }
 assert('AS-04 Indomitable rerolls a failed save, adds Fighter level, and spends one use on the reroll',
  indomitableArmed&&indomitableSave?.success===true&&indomitableSave.indomitableUsed===true&&
   indomitableHero.indomitableUses===0&&indomitableHero.indomitableReady===false,
  JSON.stringify({armed:indomitableArmed,result:indomitableSave,uses:indomitableHero.indomitableUses,ready:indomitableHero.indomitableReady}));
 const indomitableUnused=actor({id:'indomitable-unused',classId:'Fighter',classLevels:{Fighter:9},level:9,
  indomitableUses:1,indomitableReady:false});
 const indomitableUnusedPlayer=stateFor(indomitableUnused);
 let unusedArmed=false,unusedSave=null;
 if(typeof T14.runFeature==='function'){
  unusedArmed=T14.runFeature(indomitableUnusedPlayer,'indomitable');
  unusedSave=T25.withD20Rolls([20],()=>T25.heroSave(indomitableUnused,'WIS',null,{saveDC:15}));
 }
 assert('AS-04 Indomitable is not spent when the original saving throw succeeds',
  unusedArmed&&unusedSave?.success===true&&indomitableUnused.indomitableUses===1&&indomitableUnused.indomitableReady===true,
  JSON.stringify({armed:unusedArmed,result:unusedSave,uses:indomitableUnused.indomitableUses,ready:indomitableUnused.indomitableReady}));

 const readySnapshot=T18.snapshot('V30 Indomitable prepared save persistence');
  const readyValidated=T18.validateSave(readySnapshot.state);
  assert('AS-04 prepared Indomitable state and remaining uses survive the save-validation round trip',
   readyValidated?.ok===true&&readyValidated.state.character.indomitableReady===true&&
    readyValidated.state.character.indomitableUses===1,
   JSON.stringify({snapshot:readySnapshot.state?.character&&{ready:readySnapshot.state.character.indomitableReady,uses:readySnapshot.state.character.indomitableUses},
    validated:readyValidated?.state?.character&&{ready:readyValidated.state.character.indomitableReady,uses:readyValidated.state.character.indomitableUses},reason:readyValidated?.reason}));

  // AS-05: Resilient proficiency applies to both hero save adapters exactly once.
 const resilientHero=actor({id:'resilient-hero',classId:'Rogue',classLevels:{Rogue:5},level:5,
  resilientSave:'WIS',stats:{STR:10,DEX:14,CON:10,INT:10,WIS:12,CHA:10}});
 stateFor(resilientHero);
 const resilientHeroSave=T25.withD20Rolls([8],()=>T25.heroSave(resilientHero,'WIS',null,{saveDC:12}));
 assert('AS-05 Resilient proficiency is applied to the V25 hero saving-throw path',
  resilientHeroSave?.success===true&&Number(resilientHeroSave.bonus)===4,JSON.stringify(resilientHeroSave));
 const resilientLegacySave=T25.withD20Rolls([8],()=>T14.savingThrow(resilientHero,'WIS',12));
 assert('AS-05 Resilient proficiency is applied to the player-facing ordinary save path',
  resilientLegacySave?.success===true&&Number(resilientLegacySave.bonus)===4,JSON.stringify(resilientLegacySave));
 const noDoubleResilient=actor({id:'resilient-cleric',classId:'Cleric',classLevels:{Cleric:5},level:5,
  resilientSave:'WIS',stats:{STR:10,DEX:10,CON:10,INT:10,WIS:12,CHA:10}});
 const noDoubleResult=T25.withD20Rolls([8],()=>T25.heroSave(noDoubleResilient,'WIS',null,{saveDC:12}));
 assert('AS-05 Resilient does not double proficiency when the class already grants that save',
  Number(noDoubleResult?.bonus)===4&&noDoubleResult?.success===true,JSON.stringify(noDoubleResult));

 const allSixResilient=['STR','DEX','CON','INT','WIS','CHA'].map((ability)=>{
   const character=actor({id:'resilient-'+ability,resilientSave:ability,stats:{STR:12,DEX:12,CON:12,INT:12,WIS:12,CHA:12}});
   const result=T25.withD20Rolls([8],()=>T25.heroSave(character,ability,null,{saveDC:12}));
   return {ability,bonus:result?.bonus,success:result?.success};
  });
  const multiclassResilient=actor({id:'multiclass-save-proficiency',classId:'Rogue',level:5,
   classLevels:{Rogue:3,Cleric:2},stats:{STR:10,DEX:10,CON:10,INT:10,WIS:12,CHA:10}});
  const multiclassSave=T25.withD20Rolls([8],()=>T25.heroSave(multiclassResilient,'WIS',null,{saveDC:12}));
  assert('AS-05 Resilient covers all six selected abilities and multiclass save proficiency is counted once',
   allSixResilient.every(x=>x.bonus===4&&x.success===true)&&multiclassSave.bonus===4&&multiclassSave.success===true,
   JSON.stringify({allSixResilient,multiclassSave}));

  // AS-06: The action's parsed DC, not a different monster-wide saveDC, adjudicates its save.
 const dcHero=actor({id:'action-dc-hero',classId:'Rogue',classLevels:{Rogue:5},level:5,
  stats:{STR:10,DEX:14,CON:10,INT:10,WIS:10,CHA:10}});
 const dcPlayer=stateFor(dcHero);
 const dcMonster={id:'dc-monster',name:'DC Mismatch Monster',hp:20,maxHp:20,ac:12,attack:0,saveDC:20,conditions:[]};
 const dcAction={name:'Gust Burst',description:'The target makes a DC 10 Strength saving throw, taking 1d6 fire damage on a failed save (half damage on a success).',damage:[{dice:'1d6',type:'fire'}]};
 let dcActionError=null;try{withUniforms([0.5,0.5],()=>T18.resolveMonsterAction(dcMonster,dcAction,{player:dcPlayer,pos:null}));}catch(e){dcActionError=String(e?.stack||e);}
 assert('AS-06 a monster action uses its own parsed DC rather than enemy.saveDC',
  dcActionError===null&&dcHero.hp===28&&T18.state.log.some(x=>/STR save \(11 vs DC 10\)/.test(x.msg||'')),
  JSON.stringify({hp:dcHero.hp,log:T18.state.log}));

const reverseDcHero=actor({id:'action-dc-reverse-hero',classId:'Rogue',classLevels:{Rogue:5},level:5,
   stats:{STR:10,DEX:14,CON:10,INT:10,WIS:10,CHA:10}});
  const reverseDcPlayer=stateFor(reverseDcHero);
  const reverseDcMonster={id:'reverse-dc-monster',name:'Reverse DC Monster',hp:20,maxHp:20,ac:12,attack:0,saveDC:5,conditions:[]};
  const reverseDcAction={name:'Rending Gust',description:'The target makes a DC 20 Strength saving throw, taking 1d6 fire damage on a failed save (half damage on a success).',damage:[{dice:'1d6',type:'fire'}]};
  let reverseDcError=null;
  try{withUniforms([0.5,0.5],()=>T18.resolveMonsterAction(reverseDcMonster,reverseDcAction,{player:reverseDcPlayer,pos:null}));}
  catch(e){reverseDcError=String(e?.stack||e);}
  // Temporary AS-06 isolation probes: test the adapter and damage owner independently.
  const adapterProbe=actor({id:'as06-adapter-probe',classId:'Rogue',classLevels:{Rogue:5},level:5,
   stats:{STR:10,DEX:14,CON:10,INT:10,WIS:10,CHA:10}});
  const adapterProbePlayer=stateFor(adapterProbe);
  const adapterProbeMonster={id:'as06-probe-monster',name:'AS06 Probe Monster',saveDC:5};
  const adapterProbeResult=withUniforms([0.5],()=>T30.heroSave(adapterProbe,'STR',adapterProbePlayer,adapterProbeMonster,{dc:20,useLegendaryResistance:true}));
  console.log('AS06_DIAG adapter',JSON.stringify({result:adapterProbeResult,hp:adapterProbe.hp,saveDC:adapterProbeMonster.saveDC}));
  const damageProbe=actor({id:'as06-damage-probe'});
  const damageProbePlayer=stateFor(damageProbe);
  const damageProbeReturn=withUniforms([0.5],()=>T18.monsterDamage({player:damageProbePlayer},4,'fire',{id:'as06-damage-source',name:'AS06 Damage Source'}));
  console.log('AS06_DIAG damage',JSON.stringify({returnValue:damageProbeReturn,hp:damageProbe.hp,tempHP:damageProbe.tempHP,guard:damageProbe.guard,lastRejection:context.__SR35_LAST_REJECTION||null}));

  assert('AS-06 the hero-save adapter also respects an action DC higher than the monster-wide saveDC',
   reverseDcError===null&&reverseDcHero.hp===26&&T18.state.log.some(x=>/STR save \(11 vs DC 20\)/.test(x.msg||'')),
   JSON.stringify({error:reverseDcError,hp:reverseDcHero.hp,log:T18.state.log}));

 // AS-08: Fail until a semantic source inventory exists and checks synthetic variants.
 const inventoryScript=path.join(__dirname,'..','tools','audit_d20_inventory.py');
 let inventorySelfTest={status:1,stdout:'',stderr:''};
 if(fs.existsSync(inventoryScript))inventorySelfTest=cp.spawnSync('python3',[inventoryScript,'--self-test'],{encoding:'utf8'});
 assert('AS-08 semantic source inventory detects alternate d20/AC comparisons and keeps reviewed exceptions',
  fs.existsSync(inventoryScript)&&inventorySelfTest.status===0,JSON.stringify(inventorySelfTest));

}catch(error){
 assert('V30 P1 repair suite completes without uncaught runtime errors',false,error?.stack||String(error));
}
for(const check of checks)console.log((check.pass?'PASS ':'FAIL ')+check.name+(check.detail?' — '+check.detail:''));
T18.state=initialState;
const passed=checks.filter(x=>x.pass).length;
console.log('\nRESULT '+passed+'/'+checks.length+' V30 P1 attack/save assertions passed');
if(passed!==checks.length)process.exitCode=1;
