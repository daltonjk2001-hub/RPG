#!/usr/bin/env node
// V31: final-runtime integration tests for Help, Vex, range, threat, and cover.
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
 fetch:async()=>{throw Error('Unexpected network request in V31 tests.');}
};
context.globalThis=context;
vm.runInNewContext(scripts[0],context,{timeout:60000,filename:'Solo_Realms_V31_Combat_Interactions'});
const T31=context.__SR31_TEST,T25=context.__SR25_TEST,T8=context.__SR8_TEST,T29=context.__SR29_TEST,T35=context.window.__SR35_TEST;
if(!T31||T31.version!=='31.0.0'||!T25||!T8||!T29||!T35)throw new Error('V31/V25/V8/V29/V35 final-runtime test interfaces are missing.');
const checks=[];
function assert(name,value,detail=''){checks.push({name,pass:!!value,detail:String(detail||'')});}
function withUniforms(values,fn){
 const prior=math.random,queue=values.slice();let used=0;
 math.random=()=>{
  used++;
  if(!queue.length)return prior();
  const value=Number(queue.shift());
  if(!Number.isFinite(value)||value<1||value>20)return value;
  return (value-0.5)/20;
 };
 try{return {value:fn(),used,remaining:queue.length};}finally{math.random=prior;}
}
function hero(name='Hero',extra={}){
 return {id:'hero-1',name,classId:'Ranger',level:5,classLevels:{Ranger:5},
  stats:{STR:12,DEX:16,CON:12,INT:10,WIS:12,CHA:10},hp:25,maxHp:25,tempHP:0,
  conditions:[],activeEffects:[],feats:[],proficiencies:[],equipment:{},weapon:'Shortsword',
  actionSpent:false,bonusActionSpent:false,reactionAvailable:true,...extra};
}
function installMp({shooter,helper,target,players}){
 const heroPositions={};
 players.forEach((p,i)=>heroPositions[p.id]={x:i+1,y:1});
 T31.state={character:shooter,campaign:{companions:[],multiplayer:{players}},
  combat:{round:1,enemies:[target],target:0,map:{width:30,height:8,scale:5,terrain:[]},heroPos:heroPositions[players[0].id],
    mp:{heroPositions,turnOrder:[{kind:'hero',id:shooter.id}],index:0},helpedTarget:'Training Target',
    helpedBy:helper.name,helpedById:(players.find(p=>p.character===helper)?.id||'')},log:[]};
 return T31.state;
}
try{
 assert('V31 repair layer is loaded by the generated standalone runtime',
  T31.version==='31.0.0'&&html.includes("const SR31_VERSION='31.0.0';"));
 assert('Builder routes solo and multiplayer weapon attacks through V31 weapon profiles',
  (html.match(/sr31WeaponProfile\(c,dist\)/g)||[]).length===2);

 // Advantage + Disadvantage cancel before selecting a die. Help is consumed once by
 // an ally, but the helper cannot consume their own Help action.
 const shooter=hero('Ally',{conditions:['poisoned']}),helper=hero('Helper');
 const target={name:'Training Target',hp:20,maxHp:20,ac:12,pos:{x:3,y:1},conditions:[]};
 const players=[{id:'shooter',name:'Ally',character:shooter,connected:true},{id:'helper',name:'Helper',character:helper,connected:true}];
 installMp({shooter,helper,target,players});
 const helpRoll=withUniforms([8],()=>T31.rollAttack(4,shooter,target,true));
 assert('Help Advantage cancels attacker Disadvantage and uses one normal d20',
  helpRoll.value.r===8&&!helpRoll.value.adv&&!helpRoll.value.dis&&helpRoll.used===1&&!T31.state.combat.helpedTarget,
  JSON.stringify({roll:helpRoll.value,randomCalls:helpRoll.used}));
 T31.state.combat.helpedTarget='Training Target';T31.state.combat.helpedBy='Helper';T31.state.combat.helpedById='helper';
 const ownUse=T31.consumeHelp(helper,target);
 assert('The helper cannot consume their own Help benefit',ownUse===false&&T31.state.combat.helpedTarget==='Training Target');

 // Help expires at the start of the helper's next turn.
 T31.beginHeroTurn(players[1]);
 assert('Help expires when its helper starts their next turn',!T31.state.combat.helpedTarget&&!T31.state.combat.helpedById);

 // Vex is combined before dice and consumed by the next attack against its marked target.
 const vexActor=hero('Vex Ranger',{conditions:['poisoned'],vexTarget:'Training Target',vexAdvantage:true});
 T31.state={character:vexActor,campaign:{companions:[]},combat:{round:1,enemies:[target],heroPos:{x:1,y:1},map:{width:8,height:6,terrain:[]}},log:[]};
 const vexRoll=withUniforms([11],()=>T31.rollAttack(4,vexActor,target,true));
 assert('Vex Advantage cancels Disadvantage and is consumed by the matching attack',
  vexRoll.value.r===11&&!vexRoll.value.adv&&!vexRoll.value.dis&&vexActor.vexAdvantage===false&&!vexActor.vexTarget&&vexRoll.used===1);

 // Vex survives the turn that grants it and expires at the end of the user's next turn.
 const vexOwner=hero('Turn Tracker',{sr31TurnCount:4,vexTarget:'Training Target',vexAdvantage:true,vexExpiresAtTurnCount:5});
 const ownerPlayer={id:'turn-owner',name:'Turn Tracker',character:vexOwner,connected:true};
 const vexState=installMp({shooter:vexOwner,helper:hero('Other'),target,players:[ownerPlayer]});
 vexState.combat.mp.turnOrder=[{kind:'hero',id:ownerPlayer.id}];
 T31.advanceIndex();
 const survivesGrantingTurn=vexOwner.vexAdvantage===true;
 T31.beginHeroTurn(ownerPlayer);
 T31.advanceIndex();
 assert('Vex remains through the granting turn and expires after the next own turn',survivesGrantingTurn&&vexOwner.vexAdvantage===false&&vexOwner.sr31TurnCount===5);

 // Spell-granted Advantage is included in the same cancellation step.
 const spellActor=hero('Blessed Ranger',{conditions:['poisoned'],activeEffects:[{name:'Advantage effect',rounds:2,attackAdvantage:true}]});
 T31.state={character:spellActor,campaign:{companions:[]},combat:{round:1,enemies:[target],heroPos:{x:1,y:1},map:{width:8,height:6,terrain:[]}},log:[]};
 const spellRoll=withUniforms([6],()=>T31.rollAttack(3,spellActor,target,true));
 assert('Spell-granted Advantage cancels an existing attack Disadvantage in one roll',
  spellRoll.value.r===6&&!spellRoll.value.adv&&!spellRoll.value.dis&&spellRoll.used===1);

 // Ranged threat excludes incapacitated foes, but a merely blinded enemy still threatens.
 const rangedActor=hero('Archer'),threat={name:'Guard',hp:10,pos:{x:2,y:1},conditions:[]};
 T31.state={character:rangedActor,campaign:{companions:[]},combat:{enemies:[threat],heroPos:{x:1,y:1},map:{width:8,height:6,terrain:[]}},log:[]};
 const ordinaryThreat=T31.hasRangedThreat(rangedActor);
 threat.conditions=['stunned'];const stunnedThreat=T31.hasRangedThreat(rangedActor);
 threat.conditions=['blinded'];const blindedThreat=T31.hasRangedThreat(rangedActor);
 assert('Nearby incapacitated enemies do not threaten ranged attacks; blinded enemies still do',
  ordinaryThreat===true&&stunnedThreat===false&&blindedThreat===true);

 // Normal/long ranges, thrown weapons, and reach weapons use distinct profiles.
 const longbow=T31.weaponProfile(hero('Bow',{weapon:'Longbow'}),300);
 const longbowBeyond=T31.weaponProfile(hero('Bow',{weapon:'Longbow'}),650);
 const daggerMelee=T31.weaponProfile(hero('Dagger',{weapon:'Dagger'}),5);
 const daggerThrown=T31.weaponProfile(hero('Dagger',{weapon:'Dagger'}),30);
 const glaive=T31.weaponProfile(hero('Glaive',{weapon:'Glaive'}),10);
 assert('Longbow enforces 150/600-ft bands and their maximum ceiling',
  longbow.ranged&&longbow.normalRange===150&&longbow.longRange===600&&longbow.inRange&&longbowBeyond.inRange===false);
 assert('Thrown dagger switches from melee at 5 ft to a 20/60-ft ranged profile',
  !daggerMelee.ranged&&daggerMelee.maximum===5&&daggerThrown.ranged&&daggerThrown.normalRange===20&&daggerThrown.longRange===60&&daggerThrown.inRange);
 assert('Reach weapons use 10-ft melee reach',!glaive.ranged&&glaive.reach===10&&glaive.inRange);

 const longRangeActor=hero('Long Range',{_sr31LongRangeAttack:true});
 T31.state={character:longRangeActor,campaign:{companions:[]},combat:{enemies:[],heroPos:{x:1,y:1},map:{width:8,height:6,terrain:[]}},log:[]};
 const longRangeRoll=withUniforms([17,4],()=>T31.rollAttack(0,longRangeActor,target,false));
 assert('Long-range weapon attacks impose Disadvantage before rolling',
  longRangeRoll.value.r===4&&longRangeRoll.value.dis===true&&longRangeRoll.used===2);

 // Solo monster attacks add terrain cover to AC.
 const coverHero=hero('Covered Hero',{weapon:'Longsword',hp:20,maxHp:20});
 const coverEnemy={name:'Bandit',hp:20,maxHp:20,ac:12,attack:1,damage:'1d4',pos:{x:3,y:1},conditions:[]};
 T31.state={character:coverHero,campaign:{companions:[]},combat:{round:1,enemies:[coverEnemy],heroPos:{x:1,y:1},map:{width:8,height:6,terrain:[{x:2,y:1,kind:'cover'}]},initiativeOrder:[],turnIndex:0},log:[]};
 const coverAttack=withUniforms([9,2],()=>T31.enemyAttack(coverEnemy));
 assert('Solo monster attacks respect +2 terrain cover AC',
  coverHero.hp===20&&coverAttack.value===undefined,
  'hero HP='+coverHero.hp+'; expected no damage from d20 9 + 1 against AC 12');

 // Monster ranged actions enforce maximum range and impose long-range Disadvantage.
 const monsterHero=hero('Monster Target',{hp:20,maxHp:20});
 const archer={name:'Test Archer',hp:20,maxHp:20,attack:0,pos:{x:1,y:1},speed:30,conditions:[]};
 const player={id:'solo',name:'Monster Target',character:monsterHero};
 const action={name:'Longshot',description:'Ranged Weapon Attack: +0 to hit, range 30/120 ft.',damage:[{damage_dice:'1d4',type:'piercing'}]};
 T31.state={character:monsterHero,campaign:{companions:[]},combat:{round:1,enemies:[archer],heroPos:{x:15,y:1},map:{width:30,height:6,terrain:[]}},log:[]};
 const outOfRange=T31.monsterAction(archer,action,{player,pos:{x:27,y:1}});
 const longShot=withUniforms([17,4,2],()=>T31.monsterAction(archer,action,{player,pos:{x:15,y:1}}));
 assert('Monster stat-block ranged attacks cannot exceed their long-range maximum',outOfRange===false&&monsterHero.hp===20);
 assert('Monster stat-block attacks beyond normal range roll with Disadvantage',
  longShot.value===true&&archer.lastAttackRoll?.dis===true&&archer.lastAttackRoll?.r===4);

 // Mastery activation is hit-based even when immunity prevents HP loss.
 const masteryHero=hero('Ranger',{weapon:'Shortsword',weaponMastery:'Vex',weaponMasteries:['Shortsword']});
 const immuneTarget={name:'Immune Target',hp:20,maxHp:20,ac:10,immunities:['all'],conditions:[]};
 T31.state={character:masteryHero,campaign:{companions:[]},combat:{round:1,enemies:[immuneTarget],heroPos:{x:1,y:1},map:{width:8,height:6,terrain:[]}},log:[]};
 const priorRoll={r:15,total:20,adv:false,dis:false};
 masteryHero.lastAttackRoll=priorRoll;
 const hit=T31.rollHit(masteryHero,immuneTarget,{x:1,y:1});
 T31.applyMastery(immuneTarget,masteryHero,'Shortsword',priorRoll,hit,0);
 assert('A successful weapon hit still applies Vex when the target is immune to damage',
  hit===true&&masteryHero.vexTarget==='Immune Target'&&masteryHero.vexAdvantage===true);


 // R05 Topple uses the ability modifier from the weapon attack, and a typed
 // Constitution save using the creature's actual save bonus.
 const toppleHero=hero('Topple Ranger',{classId:'Ranger',level:5,classLevels:{Ranger:5},
  stats:{STR:16,DEX:12,CON:12,INT:10,WIS:8,CHA:10},weapon:'Maul',weaponMastery:'Topple',weaponMasteries:['Maul']});
 const toppleTarget={name:'Topple Test Target',hp:20,maxHp:20,ac:12,
  stats:{STR:10,DEX:10,CON:10,INT:10,WIS:10,CHA:10},saves:{CON:10},conditions:[]};
 T31.state={character:toppleHero,campaign:{companions:[]},combat:{round:1,enemies:[toppleTarget],heroPos:{x:1,y:1},map:{width:8,height:6,terrain:[]}},log:[]};
 const toppleSuccess=withUniforms([4],()=>T31.applyMastery(toppleTarget,toppleHero,'Maul',15,true,0));
 assert('R05 Topple uses STR attack modifier for DC and typed Constitution save bonus at the exact success boundary',
  toppleSuccess.value==='Topple'&&toppleHero.lastWeaponMasteryResult?.dc===14&&toppleHero.lastWeaponMasteryResult?.save?.total===14&&toppleHero.lastWeaponMasteryResult?.save?.success===true&&!T31.state.log.some(x=>/falls Prone/.test(x.msg||'')));
 const toppleFailTarget={name:'Topple Failure Target',hp:20,maxHp:20,ac:12,
  stats:{STR:10,DEX:10,CON:10,INT:10,WIS:10,CHA:10},saves:{CON:-1},conditions:[]};
 T31.state={character:toppleHero,campaign:{companions:[]},combat:{round:1,enemies:[toppleFailTarget],heroPos:{x:1,y:1},map:{width:8,height:6,terrain:[]}},log:[]};
 const toppleFailure=withUniforms([4,12],()=>T31.applyMastery(toppleFailTarget,toppleHero,'Maul',15,true,0));
 assert('R05 Topple applies Prone only after a failed typed Constitution saving throw',
  toppleFailure.value==='Topple'&&toppleHero.lastWeaponMasteryResult?.save?.success===false&&T31.state.log.some(x=>/falls Prone/.test(x.msg||''))&&toppleFailTarget.conditions.some(x=>(typeof x==='string'?x:x.name)==='prone'));

 // Cleave is a distinct melee attack against a second creature within 5 feet
 // of the first and within the wielder's actual reach.
 const cleaveHero=hero('Cleave Ranger',{weapon:'Halberd',weaponMastery:'Cleave',weaponMasteries:['Halberd'],
  stats:{STR:16,DEX:12,CON:12,INT:10,WIS:10,CHA:10}});
 const cleaveFirst={name:'Cleave First Target',hp:20,maxHp:20,ac:10,pos:{x:2,y:1},conditions:[]};
 const cleaveSecond={name:'Cleave Second Target',hp:20,maxHp:20,ac:12,pos:{x:3,y:1},conditions:['restrained']};
 T31.state={character:cleaveHero,campaign:{companions:[]},combat:{round:1,enemies:[cleaveFirst,cleaveSecond],heroPos:{x:1,y:1},map:{width:8,height:6,terrain:[]}},log:[]};
 const cleaveResult=withUniforms([4,18,10],()=>T31.applyMastery(cleaveFirst,cleaveHero,'Halberd',15,true,8));
 assert('R05 Cleave rolls a condition-aware typed second attack within 10-foot reach and omits positive ability modifier from damage',
  cleaveResult.value==='Cleave'&&cleaveHero.lastWeaponMasteryResult?.target===cleaveSecond&&cleaveHero.lastWeaponMasteryResult?.attack?.r===18&&cleaveHero.lastWeaponMasteryResult?.attack?.adv===true&&cleaveHero.lastWeaponMasteryResult?.resolution?.success===true&&cleaveSecond.hp===15&&cleaveHero.cleaveUsed===true);
 const repeatCleave=withUniforms([20],()=>T31.applyMastery(cleaveFirst,cleaveHero,'Halberd',15,true,8));
 assert('R05 Cleave cannot make a second extra attack in the same turn',repeatCleave.used===0&&cleaveSecond.hp===15);

 const reachHero=hero('Reach Test',{weapon:'Halberd',weaponMastery:'Cleave',weaponMasteries:['Halberd'],
  stats:{STR:16,DEX:12,CON:12,INT:10,WIS:10,CHA:10}});
 const reachFirst={name:'Reach First',hp:20,maxHp:20,ac:10,pos:{x:3,y:1},conditions:[]};
 const beyondReach={name:'Beyond Reach',hp:20,maxHp:20,ac:10,pos:{x:4,y:1},conditions:[]};
 T31.state={character:reachHero,campaign:{companions:[]},combat:{round:1,enemies:[reachFirst,beyondReach],heroPos:{x:1,y:1},map:{width:8,height:6,terrain:[]}},log:[]};
 const noReachCleave=withUniforms([10],()=>T31.applyMastery(reachFirst,reachHero,'Halberd',15,true,8));
 assert('R05 Cleave rejects a second creature outside the wielder reach even when it is within 5 feet of the first target',
  noReachCleave.used===0&&beyondReach.hp===20&&reachHero.cleaveUsed!==true);

 const turnCleave=hero('Cleave Turn Reset',{cleaveUsed:true});
 const turnPlayer={id:'cleave-turn',name:'Cleave Turn Reset',character:turnCleave,connected:true};
 const turnState=installMp({shooter:turnCleave,helper:hero('Other'),target,players:[turnPlayer]});
 turnState.combat.mp.turnOrder=[{kind:'hero',id:turnPlayer.id}];turnState.combat.mp.index=0;
 T31.beginHeroTurn(turnPlayer);
 assert('R05 Cleave availability resets at the start of the wielder next turn',turnCleave.cleaveUsed===false);


 // R06 final multiplayer single-target saveDamage/saveControl adjudication.
 const spellCaster=hero('Spell Caster',{id:'spell-caster',classId:'Wizard',level:5,stats:{STR:10,DEX:12,CON:12,INT:16,WIS:10,CHA:10}});
 const dodgingCreature={name:'Dodging Creature',hp:20,maxHp:20,ac:12,pos:{x:2,y:3},stats:{STR:10,DEX:12,CON:10,INT:10,WIS:10,CHA:10},saves:{DEX:0},dodging:true,conditions:[]};
 T31.state={character:spellCaster,campaign:{multiplayer:{players:[{id:'spell-caster',name:'Spell Caster',character:spellCaster,connected:true}]}},
  combat:{round:1,enemies:[dodgingCreature],map:{width:8,height:6,terrain:[]},mp:{heroPositions:{'spell-caster':{x:1,y:3}}}},log:[]};
 const dodgeSave=withUniforms([6,4,18],()=>T31.spellDamage(dodgingCreature,{name:'R06 Fire Test',kind:'saveDamage',save:'DEX',dice:'1d6',damageType:'fire'},spellCaster));
 assert('R06 final single-target spell save uses Dodge Advantage in the typed creature resolver and applies half damage on success',
  dodgeSave.value===1&&dodgingCreature.hp===19&&T31.state.log.some(x=>/save: 18 vs DC 14/.test(x.msg||'')));

 const paralyzedCreature={name:'Paralyzed Creature',hp:20,maxHp:20,ac:12,pos:{x:2,y:3},
  stats:{STR:10,DEX:12,CON:10,INT:10,WIS:10,CHA:10},saves:{DEX:99},conditions:['paralyzed']};
 T31.state={character:spellCaster,campaign:{multiplayer:{players:[{id:'spell-caster',name:'Spell Caster',character:spellCaster,connected:true}]}},
  combat:{round:1,enemies:[paralyzedCreature],map:{width:8,height:6,terrain:[]},mp:{heroPositions:{'spell-caster':{x:1,y:3}}}},log:[]};
 const autoFailSave=withUniforms([6,20],()=>T31.spellDamage(paralyzedCreature,{name:'R06 Fire Test',kind:'saveDamage',save:'DEX',dice:'1d6',damageType:'fire'},spellCaster));
 assert('R06 single-target spell save honors typed automatic failure despite a natural 20 and a high creature save bonus',
  autoFailSave.value===2&&paralyzedCreature.hp===18&&T31.state.log.some(x=>/failure/.test(x.msg||'')));

 const resistantCreature={name:'Legendary Creature',hp:20,maxHp:20,ac:12,pos:{x:2,y:3},
  stats:{STR:10,DEX:12,CON:10,INT:10,WIS:10,CHA:10},saves:{DEX:-2},legendaryResistance:1,conditions:[]};
 T31.state={character:spellCaster,campaign:{multiplayer:{players:[{id:'spell-caster',name:'Spell Caster',character:spellCaster,connected:true}]}},
  combat:{round:1,enemies:[resistantCreature],map:{width:8,height:6,terrain:[]},mp:{heroPositions:{'spell-caster':{x:1,y:3}}}},log:[]};
 const legendarySave=withUniforms([6,4],()=>T31.spellDamage(resistantCreature,{name:'R06 Hold Test',kind:'saveControl',save:'DEX',dice:'1d6',damageType:'force',condition:'restrained',duration:2},spellCaster));
 assert('R06 single-target saveControl consumes Legendary Resistance through the typed creature resolver',
  legendarySave.value===0&&resistantCreature.hp===20&&resistantCreature._sr25LegendaryResistance?.remainingUses===0&&resistantCreature.conditions.length===0);


 // R07 multiplayer Hide/Flee now consume canonical typed ability-check results.
 const mpHideHero=hero('MP Hide',{id:'mp-hide',stats:{STR:10,DEX:30,CON:10,INT:10,WIS:10,CHA:10},proficiencies:['Stealth']});
 const mpHidePlayer={id:'mp-hide',name:'MP Hide',character:mpHideHero,connected:true};
 const mpHideTarget={name:'MP Hide Target',hp:20,maxHp:20,ac:10,pos:{x:3,y:1},conditions:[]};
 installMp({shooter:mpHideHero,helper:hero('MP Hide Helper'),target:mpHideTarget,players:[mpHidePlayer]});
 const mpHide=withUniforms([1],()=>T31.mpHeroAction(mpHidePlayer,'hide'));
 assert('R07 multiplayer Hide uses the typed ability-check result without natural-1 auto-failure and still spends the Action',
  mpHide.value===true&&mpHideHero.actionSpent===true&&mpHideHero.hidden===true&&T31.state.log.some(x=>/Stealth 14 vs DC 12/.test(x.msg||'')));

 const fleeSuccessHero=hero('MP Flee Success',{id:'flee-success',stats:{STR:10,DEX:30,CON:10,INT:10,WIS:10,CHA:10}});
 const fleeSuccessPlayer={id:'flee-success',name:'MP Flee Success',character:fleeSuccessHero,connected:true};
 const fleeTarget={name:'Flee Target',hp:20,maxHp:20,ac:10,pos:{x:3,y:1},conditions:[]};
 installMp({shooter:fleeSuccessHero,helper:hero('Flee Helper'),target:fleeTarget,players:[fleeSuccessPlayer]});
 const fleeSuccess=withUniforms([5],()=>T31.mpHeroAction(fleeSuccessPlayer,'flee'));
 assert('R07 multiplayer Flee uses the typed Dexterity check at its fixed DC 15 and preserves encounter-ending success',
  fleeSuccess.value===true&&T31.state.combat===null&&fleeSuccessHero.actionSpent===false);

 const fleeFailHero=hero('MP Flee Failure',{id:'flee-failure',stats:{STR:10,DEX:10,CON:10,INT:10,WIS:10,CHA:10},conditions:['poisoned']});
 const fleeFailPlayer={id:'flee-failure',name:'MP Flee Failure',character:fleeFailHero,connected:true};
 installMp({shooter:fleeFailHero,helper:hero('Flee Helper'),target:fleeTarget,players:[fleeFailPlayer]});
 const fleeFailure=withUniforms([18,1],()=>T31.mpHeroAction(fleeFailPlayer,'flee'));
 assert('R07 multiplayer Flee applies condition Disadvantage and spends the Action only on failure',
  fleeFailure.value===true&&T31.state.combat?.mp?.index===0&&fleeFailHero.actionSpent===true&&T31.state.log.some(x=>/DEX 1 vs DC 15/.test(x.msg||'')));

 // R08 Cunning Action retains its Rogue/bonus-action/visibility gates but
 // sends Stealth through the same typed check contract.
 const cunningHero=hero('Cunning Rogue',{id:'cunning-rogue',classId:'Rogue',level:2,classLevels:{Rogue:2},
  stats:{STR:10,DEX:16,CON:10,INT:10,WIS:10,CHA:10},proficiencies:['Stealth'],bonusActionSpent:false});
 const cunningPlayer={id:'cunning-rogue',name:'Cunning Rogue',character:cunningHero,connected:true};
 const concealedTarget={name:'Concealed Target',hp:0,maxHp:20,ac:10,pos:{x:3,y:1},conditions:[]};
 installMp({shooter:cunningHero,helper:hero('Cunning Helper'),target:concealedTarget,players:[cunningPlayer]});
 assert('R08 the live multiplayer dispatcher maps Cunning Hide to the Rogue feature handler',html.includes("if(a==='cunning-dash'||a==='cunning-disengage'||a==='cunning-hide')")&&html.includes("sr137CunningAction(player,a.slice('cunning-'.length))"));
 const cunningHide=withUniforms([20],()=>T31.cunningAction(cunningPlayer,'hide'));
 assert('R08 Rogue Cunning Action Hide uses the typed Stealth result and spends only its Bonus Action',
  cunningHide.value===true&&cunningHero.bonusActionSpent===true&&cunningHero.actionSpent===false&&cunningHero.hidden===true&&T31.state.log.some(x=>/Stealth 25 \(DC 15\)/.test(x.msg||'')));

 const cunningPoisoned=hero('Poisoned Rogue',{id:'poisoned-rogue',classId:'Rogue',level:2,classLevels:{Rogue:2},
  stats:{STR:10,DEX:16,CON:10,INT:10,WIS:10,CHA:10},proficiencies:['Stealth'],conditions:['poisoned'],bonusActionSpent:false});
 const poisonedPlayer={id:'poisoned-rogue',name:'Poisoned Rogue',character:cunningPoisoned,connected:true};
 installMp({shooter:cunningPoisoned,helper:hero('Cunning Helper'),target:concealedTarget,players:[poisonedPlayer]});
 const cunningDisadvantage=withUniforms([20,1],()=>T31.cunningAction(poisonedPlayer,'hide'));
 assert('R08 Cunning Action Hide applies Disadvantage from Poisoned through the typed check service',
  cunningDisadvantage.value===true&&cunningDisadvantage.used===2&&cunningPoisoned.bonusActionSpent===true&&cunningPoisoned.hidden!==true&&T31.state.log.some(x=>/Stealth 6 \(DC 15\)/.test(x.msg||'')),
  JSON.stringify({dice:cunningDisadvantage.used,bonus:cunningPoisoned.proficiencies.includes('Stealth')?5:3,log:T31.state.log.slice(-1).map(x=>x.msg)}));

 // R09: the supplementary V8 Adventure form still resolves through sr8RollCheck,
 // but its d20 result and total-vs-DC decision are owned by the typed service.
 const v8Rogue=hero('V8 Poisoned Rogue',{id:'v8-poisoned',classId:'Rogue',level:2,
  stats:{STR:10,DEX:16,CON:10,INT:10,WIS:10,CHA:10},proficiencies:['Stealth'],
  conditions:['poisoned'],nextCheckBonus:1,nextCheckAdvantage:true,helped:true});
 T8.state={character:v8Rogue,campaign:{difficulty:'Normal',companions:[]},combat:null,log:[]};
 const v8Typed=withUniforms([20,1],()=>T8.rollCheck('Stealth',15,'R09 Adventure custom action',true));
 assert('R09 V8 Adventure check uses typed ability-check adjudication, consumes one-use bonuses, and cancels Advantage against Poisoned Disadvantage',
  v8Typed.used===1&&v8Typed.value.ok===true&&v8Typed.value.d===20&&v8Typed.value.total===26&&
  v8Typed.value.bonus===6&&v8Typed.value.mode==='normal'&&v8Typed.value.d20?.mechanic==='ability-check'&&
  v8Rogue.nextCheckBonus===0&&v8Rogue.nextCheckAdvantage===false&&v8Rogue.helped===false);
 const v8Natural20=hero('V8 Natural Twenty',{stats:{STR:10,DEX:10,CON:10,INT:10,WIS:10,CHA:10},proficiencies:[]});
 T8.state={character:v8Natural20,campaign:{difficulty:'Normal',companions:[]},combat:null,log:[]};
 const naturalTwenty=withUniforms([20],()=>T8.rollCheck('Stealth',21,'R09 natural twenty'));
 const v8Natural1=hero('V8 Natural One',{level:5,stats:{STR:10,DEX:20,CON:10,INT:10,WIS:10,CHA:10},proficiencies:[]});
 T8.state={character:v8Natural1,campaign:{difficulty:'Normal',companions:[]},combat:null,log:[]};
 const naturalOne=withUniforms([1],()=>T8.rollCheck('Stealth',6,'R09 natural one'));
 assert('R09 ability checks do not grant automatic success on natural 20 or automatic failure on natural 1',
  naturalTwenty.value.ok===false&&naturalTwenty.value.total===20&&naturalTwenty.value.d20?.mechanic==='ability-check'&&
  naturalOne.value.ok===true&&naturalOne.value.total===6&&naturalOne.value.d20?.mechanic==='ability-check');
 assert('R09 supplementary Adventure form remains connected to the typed V8 resolver',
  html.includes('id="customActionForm"')&&html.includes('function sr8ResolveIntent(text,choice=null)')&&
  html.includes('customAction = function(text){return sr8ResolveIntent(text);}'));

 // R10: the V7/V5 legacy skill adapter produces a typed ability-check record,
 // and the actual V5 Tactics Hide consumer still uses that adapter.
 const v7LegacyHero=hero('V7 Legacy Rogue',{id:'v7-legacy',classId:'Rogue',level:2,
  stats:{STR:10,DEX:16,CON:10,INT:10,WIS:10,CHA:10},proficiencies:['Stealth']});
 T31.state={character:v7LegacyHero,campaign:{difficulty:'Normal',companions:[]},combat:null,log:[]};
 const v7Typed=withUniforms([10],()=>T35.legacySkillCheck('Stealth',15,'R10 legacy skill check'));
 assert('R10 V7 skillCheck adapter returns the canonical typed check and trained proficiency bonus',
  v7Typed.value.ok===true&&v7Typed.value.d===10&&v7Typed.value.bonus===5&&v7Typed.value.total===15&&
  v7Typed.value.d20?.mechanic==='ability-check');
 const v5HideHero=hero('V5 Tactics Hide',{id:'v5-hide',classId:'Rogue',level:2,
  stats:{STR:10,DEX:16,CON:10,INT:10,WIS:10,CHA:10},proficiencies:['Stealth']});
 const v5HideTarget={name:'V5 Hide Target',hp:20,maxHp:20,ac:10,attack:0,
  stats:{STR:10,DEX:10,CON:10,INT:10,WIS:10,CHA:10},conditions:[]};
 T31.state={character:v5HideHero,campaign:{difficulty:'Normal',companions:[]},
  combat:{round:1,enemies:[v5HideTarget],target:0,heroPos:{x:1,y:1},map:{width:8,height:6,terrain:[]}},log:[]};
 let v5HideTurnCompletions=0;
 const v5Hide=withUniforms([7],()=>T29.gameplay.withRenderSuppressed(()=>T29.gameplay.withAfterPlayerAction(
  ()=>{v5HideTurnCompletions++;},()=>T35.v5TacticalAction('hide'))));
 assert('R10 V5 Tactics Hide reaches the typed V7 adapter and completes its turn once',
  v5Hide.used===1&&v5HideTurnCompletions===1&&T31.state.log.some(x=>/Hide: d20 7 \+ 5 = 12 vs DC 12/.test(x.msg||'')));


 // Exercise the live V7 exploration consumer and V5 downtime consumer, not just
 // the common adapter. Both must preserve their established DC and consequences.
 const v7Scout=hero('V7 Exploration Scout',{id:'v7-scout',classId:'Ranger',level:3,classLevels:{Ranger:3},
  stats:{STR:10,DEX:14,CON:10,INT:10,WIS:16,CHA:10},proficiencies:['Perception']});
 T31.state={character:v7Scout,campaign:{difficulty:'Normal',day:1,location:'Whisperwood',
  region:'Whisperwood',companions:[],travel:{fatigue:0,weather:'Clear'},
  crafting:{materials:{}},social:{contacts:[]}},combat:null,log:[]};
 T29.lastLegacySkillCheck=null;
 const v7ScoutResult=withUniforms([7],()=>T29.gameplay.withRenderSuppressed(()=>T35.v7ExploreAction('scout')));
 const v7ScoutCheck=T29.lastLegacySkillCheck;
 assert('R10 live V7 Exploration Scout uses the typed Perception check and records its discovery',
  v7ScoutCheck?.mechanic==='ability-check'&&v7ScoutCheck.skill==='Perception'&&
  v7ScoutCheck.dc===12&&v7ScoutCheck.d===7&&v7ScoutCheck.bonus===5&&v7ScoutCheck.ok===true&&
  T31.state.campaign.day===2&&T31.state.campaign.exploration?.discoveries?.some(x=>x.kind==='scout'),
   JSON.stringify({used:v7ScoutResult.used,check:v7ScoutCheck,day:T31.state.campaign.day,exploration:T31.state.campaign.exploration,log:T31.state.log.slice(-4)}));

 const v5DowntimeHero=hero('V5 Downtime Worker',{id:'v5-downtime',classId:'Bard',level:3,
  stats:{STR:10,DEX:12,CON:10,INT:10,WIS:10,CHA:16},proficiencies:['Persuasion'],gold:0});
 T31.state={character:v5DowntimeHero,campaign:{difficulty:'Normal',day:1,companions:[],
  social:{contacts:[]},bastion:{owned:false,facilities:[],hirelings:0}},combat:null,log:[]};
 T29.lastLegacySkillCheck=null;
 const v5Work=withUniforms([10,4,5],()=>T29.gameplay.withRenderSuppressed(()=>T35.v5DowntimeAction('work')));
 const v5WorkCheck=T29.lastLegacySkillCheck;
 assert('R10 live V5 Downtime Work uses the typed Persuasion check and preserves wage/time consequences',
  v5WorkCheck?.mechanic==='ability-check'&&v5WorkCheck.skill==='Persuasion'&&
  v5WorkCheck.dc===12&&v5WorkCheck.d===10&&v5WorkCheck.bonus===5&&v5WorkCheck.ok===true&&
  T31.state.campaign.day===3&&v5DowntimeHero.gold===15&&T31.state.log.filter(x=>/Work for wages: d20 10 \+ 5 = 15 vs DC 12 — SUCCESS/.test(x.msg||'')).length===1,
   JSON.stringify({used:v5Work.used,check:v5WorkCheck,day:T31.state.campaign.day,gold:v5DowntimeHero.gold,campaign:T31.state.campaign,log:T31.state.log.slice(-4)}));


 // R10 also includes the live V7 crafting consumer. A successful recipe
 // consumes its inputs and time only after the typed Investigation check.
 const v7Crafter=hero('V7 Crafting Artificer',{id:'v7-crafter',classId:'Artificer',level:3,
  classLevels:{Artificer:3},gold:60,stats:{STR:10,DEX:12,CON:12,INT:16,WIS:10,CHA:10},
  proficiencies:['Investigation'],inventory:[]});
 T31.state={character:v7Crafter,campaign:{difficulty:'Normal',day:1,companions:[],
  crafting:{materials:{herbs:2,crystal:0,ore:0,hide:0}},social:{contacts:[],reputation:[]},
  travel:{fatigue:0,weather:'Clear'},bastion:{owned:false,facilities:[],hirelings:0}},combat:null,log:[]};
 T29.lastLegacySkillCheck=null;
 const v7Craft=withUniforms(Array(20).fill(15),()=>T29.gameplay.withRenderSuppressed(()=>T35.craftAdvanced('healing-potion')));
 const v7CraftCheck=T29.lastLegacySkillCheck;
 assert('R10 live V7 Craft consumes recipe materials and resolves its Investigation check through the typed adapter',
  v7CraftCheck?.mechanic==='ability-check'&&v7CraftCheck.skill==='Investigation'&&
  v7CraftCheck.dc===13&&v7CraftCheck.d===15&&v7CraftCheck.bonus===5&&v7CraftCheck.ok===true&&
  T31.state.campaign.day===2&&v7Crafter.gold===35&&T31.state.campaign.crafting.materials.herbs===0&&
  v7Crafter.inventory.some(x=>x.name==='Healing potion'));

 // R10 V5 Social uses its real randomized skill selection and preserves the
 // relationship/memory result while the selected skill roll is typed.
 const socialHero=hero('V5 Social Bard',{id:'v5-social',classId:'Bard',level:3,
  classLevels:{Bard:3},stats:{STR:10,DEX:12,CON:10,INT:10,WIS:10,CHA:16},
  proficiencies:['Persuasion']});
 const socialContact={name:'R10 Test Contact',relationship:0,attitude:'Indifferent',memory:[]};
 T31.state={character:socialHero,campaign:{difficulty:'Normal',day:1,companions:[],npcs:[socialContact],
  social:{contacts:[],reputation:{}},bastion:{owned:false,facilities:[],hirelings:0}},combat:null,log:[]};
 T29.lastLegacySkillCheck=null;
 withUniforms([0,10,10,10],()=>T29.gameplay.withRenderSuppressed(()=>T35.v5SocialAction()));
 const socialCheck=T29.lastLegacySkillCheck;
 assert('R10 live V5 Social resolves its selected Persuasion check through the typed adapter',
  socialCheck?.mechanic==='ability-check'&&socialCheck.skill==='Persuasion'&&
  socialCheck.dc===12&&socialCheck.d===10&&socialCheck.bonus===5&&socialCheck.ok===true&&
  socialContact.relationship===10&&socialContact.memory.length===1);

 // R11: V5 Tactics Shove is intercepted by the final dispatcher and uses a target
 // Strength/Dexterity save, not the retired opposed Athletics-versus-Strength roll.
 const v5ShoveHero=hero('V5 Tactics Shove',{id:'v5-shove',classId:'Fighter',level:5,
  stats:{STR:16,DEX:12,CON:12,INT:10,WIS:10,CHA:10},proficiencies:[]});
 const v5ShoveTarget={id:'v5-shove-target',name:'V5 Shove Target',hp:20,maxHp:20,ac:10,distance:5,
  stats:{STR:10,DEX:10,CON:10,INT:10,WIS:10,CHA:10},saves:{STR:-5,DEX:-5},conditions:[]};
 T31.state={character:v5ShoveHero,campaign:{difficulty:'Normal',companions:[]},
  combat:{round:1,enemies:[v5ShoveTarget],target:0,heroPos:{x:1,y:1},map:{width:8,height:6,terrain:[]}},log:[]};
 let v5ShoveTurnCompletions=0;
 const v5Shove=withUniforms([1],()=>T29.gameplay.withRenderSuppressed(()=>T29.gameplay.withAfterPlayerAction(
  ()=>{v5ShoveTurnCompletions++;},()=>T35.v5TacticalAction('shove'))));
 assert('R11 V5 Tactics Shove uses a typed target save, applies Prone on failure, and completes its Action once',
  v5Shove.value===true&&v5ShoveTurnCompletions===1&&
  v5ShoveTarget.conditions.some(x=>(typeof x==='string'?x:x.name)==='prone')&&
  T31.state.log.some(x=>/attempts to shove V5 Shove Target; (STR|DEX) save .* vs DC 14: failure/.test(x.msg||''))&&
  html.includes("return sr29SoloShove('prone')"));

 
  // R12: solo initiative companions use the canonical attack record, including
  // the shared hit/critical policy, rather than a raw d20-vs-AC comparison.
  const companionHero=hero('Solo Companion Hero',{id:'solo-companion-hero'});
  const companion={id:'companion-1',name:'Companion',hp:12,maxHp:12,attack:6,damage:'1d4',
   conditions:[],stats:{STR:12,DEX:12,CON:12,INT:10,WIS:10,CHA:10},proficiencies:[]};
  const companionTarget={id:'companion-target',name:'Companion Target',hp:20,maxHp:20,ac:10,
   pos:{x:2,y:1},stats:{STR:10,DEX:10,CON:10,INT:10,WIS:10,CHA:10},conditions:[]};
  T31.state={character:companionHero,campaign:{difficulty:'Normal',companions:[companion]},
   combat:{round:1,heroPos:{x:1,y:1},enemies:[companionTarget],target:0,
    map:{width:8,height:6,scale:5,terrain:[]}},log:[]};
  T29.lastCompanionAttackDecision=null;
  const companionTurn=withUniforms([10,3],()=>T35.soloCompanionTurn({index:0}));
  assert('R12 solo initiative companion attack resolves through the typed attack service',
   companionTurn.used===2&&T29.lastCompanionAttackDecision?.success===true&&
   T29.lastCompanionAttackDecision?.critical===false&&companionTarget.hp===19,
   JSON.stringify({used:companionTurn.used,remaining:companionTurn.remaining,decision:T29.lastCompanionAttackDecision,targetHp:companionTarget.hp,log:T31.state.log.slice(-4)}));

  // R13: Monk Flurry and Warlock class-power attacks now consume typed attack
  // outcomes, including critical damage dice.
  const monk=hero('Multiplayer Monk',{id:'monk-character',classId:'Monk',level:5,
   classLevels:{Monk:5},focus:1,stats:{STR:10,DEX:16,CON:12,INT:10,WIS:12,CHA:10}});
  const monkPlayer={id:'monk-player',name:'Monk Player',character:monk,connected:true};
  const monkTarget={id:'monk-target',name:'Monk Target',hp:100,maxHp:100,ac:10,
   pos:{x:2,y:1},stats:{STR:10,DEX:10,CON:10,INT:10,WIS:10,CHA:10},conditions:[]};
  installMp({shooter:monk,helper:{id:'monk-helper',name:'Helper'},target:monkTarget,players:[monkPlayer]});
  T29.lastClassPowerAttackDecision=null;T29.classPowerAttackDecisions=[];
  const monkFlurry=withUniforms([10,10,4,4],()=>T29.gameplay.withRenderSuppressed(()=>T35.multiplayerClassPower(monkPlayer)));
  assert('R13 Monk Flurry resolves both strikes through the typed attack service',
   monkFlurry.value===true&&monk.bonusActionSpent===true&&
   T29.classPowerAttackDecisions.length===2&&T29.classPowerAttackDecisions.every(x=>x?.mechanic==='attack')&&monkTarget.hp<100,
   JSON.stringify({value:monkFlurry.value,used:monkFlurry.used,remaining:monkFlurry.remaining,bonusActionSpent:monk.bonusActionSpent,focus:monk.focus,decision:T29.lastClassPowerAttackDecision,targetHp:monkTarget.hp,log:T31.state.log.slice(-4)}));

  const warlock=hero('Multiplayer Warlock',{id:'warlock-character',classId:'Warlock',level:5,
   classLevels:{Warlock:5},stats:{STR:10,DEX:12,CON:12,INT:10,WIS:10,CHA:16}});
  const warlockPlayer={id:'warlock-player',name:'Warlock Player',character:warlock,connected:true};
  const warlockTarget={id:'warlock-target',name:'Warlock Target',hp:100,maxHp:100,ac:10,
   pos:{x:2,y:1},stats:{STR:10,DEX:10,CON:10,INT:10,WIS:10,CHA:10},conditions:[]};
  installMp({shooter:warlock,helper:{id:'warlock-helper',name:'Helper'},target:warlockTarget,players:[warlockPlayer]});
  T29.lastClassPowerAttackDecision=null;T29.classPowerAttackDecisions=[];
  const warlockPower=withUniforms([20,1,2,3,4],()=>T29.gameplay.withRenderSuppressed(()=>T35.multiplayerClassPower(warlockPlayer)));
  assert('R13 Warlock class-power Eldritch Blast uses a typed attack record and doubles critical damage dice',
   warlockPower.value===true&&warlock.actionSpent===true&&
   T29.classPowerAttackDecisions.length===2&&T29.classPowerAttackDecisions.every(x=>x?.mechanic==='attack')&&
   T29.classPowerAttackDecisions.some(x=>x.critical===true)&&warlockTarget.hp<100,
   JSON.stringify({value:warlockPower.value,used:warlockPower.used,remaining:warlockPower.remaining,actionSpent:warlock.actionSpent,decision:T29.lastClassPowerAttackDecision,targetHp:warlockTarget.hp,log:T31.state.log.slice(-4)}));

  // The separate class-feature panel route is also live and must not retain its
  // old local natural-1/20 comparison.
  warlock.actionSpent=false;warlock.bonusActionSpent=false;warlockTarget.hp=100;
  T29.lastFeatureAttackDecision=null;T29.featureAttackDecisions=[];
  const featureBlast=withUniforms([10,10,2,4],()=>T29.gameplay.withRenderSuppressed(()=>T35.runClassFeature(warlockPlayer,'eldritchBlast')));
  assert('R13 feature-panel Eldritch Blast resolves each beam through the typed attack service',
   featureBlast.value===true&&T29.featureAttackDecisions.length===2&&T29.featureAttackDecisions.every(x=>x?.mechanic==='attack')&&warlockTarget.hp<100,
   JSON.stringify({value:featureBlast.value,used:featureBlast.used,remaining:featureBlast.remaining,actionSpent:warlock.actionSpent,decision:T29.lastFeatureAttackDecision,targetHp:warlockTarget.hp,log:T31.state.log.slice(-4)}));

  const cleric=hero('Divine Spark Cleric',{id:'cleric-character',classId:'Cleric',level:2,
   classLevels:{Cleric:2},resourcesByClass:{Cleric:{channel:1}},
   stats:{STR:10,DEX:10,CON:12,INT:10,WIS:16,CHA:10}});
  const clericPlayer={id:'cleric-player',name:'Cleric Player',character:cleric,connected:true};
  const sparkTarget={id:'spark-target',name:'Spark Target',hp:100,maxHp:100,ac:10,
   pos:{x:2,y:1},stats:{STR:10,DEX:10,CON:10,INT:10,WIS:10,CHA:10},conditions:[]};
  installMp({shooter:cleric,helper:{id:'cleric-helper',name:'Helper'},target:sparkTarget,players:[clericPlayer]});
  T29.lastFeatureSaveDecision=null;
  const divineSpark=withUniforms([15,2],()=>T29.gameplay.withRenderSuppressed(()=>T35.runClassFeature(clericPlayer,'divineSpark','harm')));
  assert('R13 Divine Spark uses the typed CON save and applies half damage on a successful save',
   divineSpark.value===true&&T29.lastFeatureSaveDecision?.success===true&&
   T29.lastFeatureSaveDecision?.total===15&&sparkTarget.hp===99);


 // R14: Abjure Foes is a live class-feature Wisdom save. It uses the shared
 // creature-save resolver, including save metadata and Legendary Resistance.
 const abjurePaladin=hero('Abjure Foes Paladin',{id:'abjure-paladin',classId:'Paladin',level:9,
  classLevels:{Paladin:9},resourcesByClass:{Paladin:{channel:1}},
  stats:{STR:16,DEX:10,CON:12,INT:10,WIS:10,CHA:16}});
 const abjurePlayer={id:'abjure-player',name:'Abjure Paladin',character:abjurePaladin,connected:true};
 const abjureTarget={id:'abjure-target',name:'Abjure Target',hp:20,maxHp:20,ac:10,
  stats:{STR:10,DEX:10,CON:10,INT:10,WIS:10,CHA:10},saves:{WIS:-5},conditions:[]};
 T31.state={character:abjurePaladin,campaign:{difficulty:'Normal',day:1,companions:[],
  social:{contacts:[],reputation:{}},bastion:{owned:false,facilities:[],hirelings:0}},
  combat:{round:1,enemies:[abjureTarget],target:0,heroPos:{x:1,y:1},map:{width:8,height:6,terrain:[]}},log:[]};
 const abjureFoes=withUniforms(Array(20).fill(10),()=>T29.gameplay.withRenderSuppressed(()=>T35.runClassFeature(abjurePlayer,'abjureFoes')));
 assert('R14 live feature dispatch routes Abjure Foes through the existing typed V30 Wisdom-save service',
  abjureFoes.value===true&&abjurePaladin.actionSpent===true&&abjurePaladin.resourcesByClass.Paladin.channel===0&&
  T31.state.log.some(x=>/Wisdom save against Abjure Foes: 5 vs DC 15 — FAILURE/.test(x.msg||''))&&
  abjureTarget.conditions.some(x=>(typeof x==='string'?x:x.name)==='frightened'),
  JSON.stringify({result:abjureFoes,actionSpent:abjurePaladin.actionSpent,channel:abjurePaladin.resourcesByClass.Paladin.channel,conditions:abjureTarget.conditions,log:T31.state.log}));

 // R15: multiplayer Shove must not fall through to the old opposed Athletics
 // contest. The final MP hero-action route now uses the same typed creature save.
 const mpShoveHero=hero('Multiplayer Shove Fighter',{id:'mp-shove-character',classId:'Fighter',level:5,
  classLevels:{Fighter:5},stats:{STR:16,DEX:12,CON:12,INT:10,WIS:10,CHA:10}});
 const mpShovePlayer={id:'mp-shove-player',name:'MP Shove Fighter',character:mpShoveHero,connected:true};
 const mpShoveTarget={id:'mp-shove-target',name:'MP Shove Target',hp:20,maxHp:20,ac:10,
  pos:{x:2,y:1},stats:{STR:10,DEX:10,CON:10,INT:10,WIS:10,CHA:10},saves:{STR:-5,DEX:-5},conditions:[]};
 installMp({shooter:mpShoveHero,helper:{id:'mp-shove-helper',name:'Helper'},target:mpShoveTarget,players:[mpShovePlayer]});
 T31.state.combat.mp.turnOrder=[{kind:'hero',id:mpShovePlayer.id}];T31.state.combat.mp.index=0;
 T29.lastMpShoveSaveDecision=null;
 const mpShove=withUniforms([1,1,1],()=>T29.gameplay.withRenderSuppressed(()=>T31.mpHeroAction(mpShovePlayer,'shove')));
 assert('R15 multiplayer Shove reaches the final dispatcher, uses the typed target save, and applies Prone on failure',
  mpShove.value===true&&mpShoveHero.actionSpent===true&&
  T29.lastMpShoveSaveDecision?.ability==='STR'&&T29.lastMpShoveSaveDecision?.success===false&&
  mpShoveTarget.conditions.some(x=>(typeof x==='string'?x:x.name)==='prone'));

assert('Grid movement retains the Manhattan-distance convention',
  T31.distance({x:1,y:1},{x:2,y:2})===10);
 for(const item of checks)console.log((item.pass?'PASS ':'FAIL ')+item.name+(item.detail?' — '+item.detail:''));
 console.log('\nRESULT '+checks.filter(item=>item.pass).length+'/'+checks.length+' V31 combat interaction assertions passed');
 if(checks.some(item=>!item.pass))process.exitCode=1;
}catch(error){console.error(error);process.exitCode=1;}
