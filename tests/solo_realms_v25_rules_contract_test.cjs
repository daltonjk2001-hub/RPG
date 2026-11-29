#!/usr/bin/env node
// V25: campaign rules profiles, house-rule gates, typed mechanics and d20 contract.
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
 fetch:async()=>{throw Error('Unexpected network request in V25 rules-contract tests.');}
};
context.globalThis=context;
vm.runInNewContext(scripts[0],context,{timeout:60000,filename:'Solo_Realms_V25_Rules_Contract'});
const T25=context.__SR25_TEST,T18=context.__SR18_TEST,T20=context.__SR20_TEST,T21=context.__SR21_TEST;
if(!T25||!T18||!T20||!T21)throw new Error('V18/V20/V21/V25 test APIs are missing.');
const checks=[];
function assert(name,value,detail=''){checks.push({name,pass:!!value,detail:String(detail||'')});}
function hero(classId='Fighter'){
 return {id:'hero-1',name:'Contract Tester',classId,ancestry:'Human',level:5,classLevels:{[classId]:5},
  stats:{STR:10,DEX:16,CON:12,INT:10,WIS:10,CHA:10},hp:30,maxHp:30,gold:20,xp:0,
  proficiencies:['Stealth'],expertise:['Stealth'],inventory:[{name:'Rations',type:'supply',count:8},{name:'Waterskin',type:'supply',count:8}],
  spells:[],conditions:[],activeEffects:[]};
}
function campaign(includeV20=false){
 const value={day:1,chapter:1,region:'Test Reach',location:'Old Road',npcs:[],companions:[],sideQuests:[],
  mainQuest:{title:'Find the hidden cistern',goal:'Search the watchtower',progress:0,target:2}};
 if(includeV20)value.sr20={version:'20.0.0'};
 return value;
}
function freshState(cls='Fighter',withV20=false){
 return {character:hero(cls),campaign:campaign(withV20),log:[],combat:null,view:'adventure'};
}
try{
 assert('V25 rules-contract module is installed',T25.version==='25.0.0'&&T25.rulesetSchema==='solo-realms-campaign-rules-v1');
 assert('Official 2024 DC ladder is 5, 10, 15, 20, 25 and 30',JSON.stringify(T25.dcReference().map(x=>x.dc))===JSON.stringify([5,10,15,20,25,30]));
 assert('Legacy Solo Realms preset values remain distinct and documented',JSON.stringify(Object.values(T25.customDCPresets))===JSON.stringify([5,8,12,16,20,25]));
 const fresh={campaign:campaign(false)};const freshProfile=T25.ensureCampaignRules(fresh.campaign);
 assert('A new campaign defaults to the 2024 SRD 5.2.1 core profile',freshProfile.id==='dnd-2024-srd-5.2.1'&&freshProfile.houseRules.classIdentityEdge===false);
 const old={campaign:campaign(true)};const oldProfile=T25.ensureCampaignRules(old.campaign);
 assert('An existing V20 campaign defaults to Enhanced to preserve its established play rules',oldProfile.id==='solo-realms-v24-enhanced'&&oldProfile.houseRules.coverACBonus===true);
 T25.setProfile(fresh.campaign,'solo-realms-v24-enhanced');
 assert('Switching to Enhanced enables the legacy house-rule package',T25.houseRuleEnabled('classIdentityEdge',fresh.campaign)&&T25.houseRuleEnabled('coverACBonus',fresh.campaign)&&T25.houseRuleEnabled('flankingACBonus',fresh.campaign)&&T25.houseRuleEnabled('travelFatiguePenalty',fresh.campaign)&&T25.houseRuleEnabled('customDCPresets',fresh.campaign));
 T25.setProfile(fresh.campaign,'dnd-2024-srd-5.2.1');
 assert('Switching back to the 2024 core profile disables the legacy house-rule package',T25.houseRules.every(key=>!T25.houseRuleEnabled(key,fresh.campaign)));
 T25.setHouseRule(fresh.campaign,'classIdentityEdge',true);
 assert('Individual house rules can be enabled and persisted independently of the profile',T25.houseRuleEnabled('classIdentityEdge',fresh.campaign));
 let invalidHouseRule=false;try{T25.setHouseRule(fresh.campaign,'unknownRule',true);}catch(e){invalidHouseRule=true;}
 assert('Unknown house-rule keys are rejected',invalidHouseRule);

 const v20Save={character:hero(),campaign:campaign(true),log:[]};
 const validatedV20=T18.validateSave(v20Save);
 assert('V20 save validation migrates a normalized copy to Enhanced',validatedV20.ok&&validatedV20.state.campaign.ruleset.id==='solo-realms-v24-enhanced'&&!v20Save.campaign.ruleset);
 const v18Save={character:hero(),campaign:campaign(false),log:[]};
 const validatedV18=T18.validateSave(v18Save);
 assert('Pre-V20 save validation adds the 2024 core profile without mutating the source',validatedV18.ok&&validatedV18.state.campaign.ruleset.id==='dnd-2024-srd-5.2.1'&&!v18Save.campaign.ruleset);

 const requestCampaign=campaign(false);T25.ensureCampaignRules(requestCampaign);
 const request=T25.createRequest({id:'request-1',mechanic:'ability-check',actorId:'hero-1',action:'I inspect the old tracks',ability:'WIS',skill:'Survival',actionCost:{kind:'action'},context:{location:'Old Road'}},requestCampaign);
 assert('Typed ability-check requests are created with a ruleset and campaign revision',request.ok&&request.request.mechanic==='ability-check'&&request.request.rulesetId==='dnd-2024-srd-5.2.1'&&request.request.campaignRevision===0);
 assert('Typed mechanic request passes its validation contract',T25.validateRequest(request.request).ok);
 assert('Unsupported mechanic names are rejected',!T25.validateRequest({...request.request,mechanic:'teleport'}).ok);
 assert('Unknown ruleset IDs are rejected',!T25.validateRequest({...request.request,rulesetId:'unknown-edition'}).ok);
 assert('Invalid ability abbreviations are rejected',!T25.validateRequest({...request.request,ability:'LCK'}).ok);
 assert('Negative campaign revisions are rejected',!T25.validateRequest({...request.request,campaignRevision:-1}).ok);
 assert('Oversized mechanic context is rejected',!T25.validateRequest({...request.request,context:{notes:'x'.repeat(20001)}}).ok);
 assert('Unstructured action-cost values are rejected',!T25.validateRequest({...request.request,actionCost:'action'}).ok);
 const groupRequest=T25.createRequest({id:'group-stealth',mechanic:'group-ability-check',actorId:'hero-1',action:'The party moves quietly through the courtyard',skill:'Stealth',context:{dc:15,participants:[{actorId:'hero-1',skill:'Stealth'},{actorId:'ally-2',skill:'Stealth'}]}},requestCampaign);
 const opposedRequest=T25.createRequest({id:'opposed-grapple',mechanic:'opposed-ability-check',actorId:'hero-1',action:'Compete in a contested Athletics check',context:{participants:[{actorId:'hero-1',skill:'Athletics'},{actorId:'guard-2',skill:'Athletics'}]}},requestCampaign);
 assert('Structured group-check requests accept a valid participant list and DC',groupRequest.ok&&groupRequest.request.mechanic==='group-ability-check'&&T25.validateRequest(groupRequest.request).ok,JSON.stringify(groupRequest));
 assert('Structured opposed-check requests require exactly two uniquely identified participants',opposedRequest.ok&&opposedRequest.request.mechanic==='opposed-ability-check'&&T25.validateRequest(opposedRequest.request).ok,JSON.stringify(opposedRequest));
 const trustedGuard=hero('Fighter');trustedGuard.id='guard-2';trustedGuard.name='Gate Guard';trustedGuard.stats.STR=16;
 const structuredActorMap=new Map([['hero-1',groupA],['ally-2',groupB],['guard-2',trustedGuard]]);
 const structuredGroup=T25.withD20Rolls([15,5],()=>T25.resolveStructuredAbilityCheckRequest(groupRequest.request,id=>structuredActorMap.get(id)));
 assert('Structured group request resolves actual campaign actors and generates rolls locally',structuredGroup.ok&&structuredGroup.result.success&&structuredGroup.result.successes===1&&structuredGroup.result.checks.every(x=>x.rolls.length===1),JSON.stringify(structuredGroup));
 const structuredOpposed=T25.withD20Rolls([14,14],()=>T25.resolveStructuredAbilityCheckRequest(opposedRequest.request,id=>structuredActorMap.get(id)));
 assert('Structured opposed request resolves two trusted actors and compares their derived totals',structuredOpposed.ok&&structuredOpposed.result.winner==='guard-2'&&structuredOpposed.result.secondTotal>structuredOpposed.result.firstTotal,JSON.stringify(structuredOpposed));
 const unresolvedActor=T25.resolveStructuredAbilityCheckRequest(groupRequest.request,()=>null);
 assert('Structured check resolution fails clearly when an actor ID is not present in trusted campaign state',!unresolvedActor.ok&&/unavailable/.test(unresolvedActor.reason),JSON.stringify(unresolvedActor));
 const spoofedCheckRequest={...groupRequest.request,context:{dc:15,participants:[{actorId:'hero-1',skill:'Stealth',roll:20,modifier:99,advantage:true}]}};
 assert('Structured check request validation blocks injected dice, modifiers, and Advantage flags',!T25.validateRequest(spoofedCheckRequest).ok);

 const groupMissingDc={...groupRequest.request,context:{...groupRequest.request.context}};delete groupMissingDc.context.dc;
 const groupDuplicateIds={...groupRequest.request,context:{dc:15,participants:[{actorId:'same',skill:'Stealth'},{actorId:'same',skill:'Stealth'}]}};
 const opposedWrongCount={...opposedRequest.request,context:{participants:[{actorId:'only-one',skill:'Athletics'}]}};
 assert('Structured group/opposed requests reject missing DCs, duplicate actor IDs, and incorrect participant counts',!T25.validateRequest(groupMissingDc).ok&&!T25.validateRequest(groupDuplicateIds).ok&&!T25.validateRequest(opposedWrongCount).ok);


 assert('Ability modifier service follows the score-to-modifier formula',T25.abilityModifier(8)===-1&&T25.abilityModifier(10)===0&&T25.abilityModifier(16)===3);
 assert('Proficiency service follows the level 1–20 progression',[[1,2],[5,3],[9,4],[13,5],[17,6],[20,6]].every(([level,bonus])=>T25.proficiencyBonus(level)===bonus));
 const pureSkill=T25.skillBonus(hero('Rogue'),'Stealth',{houseRules:{classIdentityEdge:false}});
 const enhancedPureSkill=T25.skillBonus(hero('Rogue'),'Stealth',{houseRules:{classIdentityEdge:true}});
 assert('Pure skill service stacks ability, proficiency and expertise without a class-edge house rule',pureSkill.ability===3&&pureSkill.proficiency===3&&pureSkill.expertiseBonus===3&&pureSkill.classEdge===0&&pureSkill.total===9);
 assert('Pure skill service applies a class-edge only when the ruleset explicitly enables it',enhancedPureSkill.classEdge===1&&enhancedPureSkill.total===10);
 const nat20Check=T25.resolveAbilityCheck([20],0,21);
 const nat1Check=T25.resolveAbilityCheck([1],10,11);
 assert('Natural 20 on an ability check still compares the modified total to the DC',nat20Check.die===20&&!nat20Check.success&&!nat20Check.critical);
 assert('Natural 1 on an ability check can succeed when its total meets the DC',nat1Check.die===1&&nat1Check.total===11&&nat1Check.success);
 const nat20Save=T25.resolveSavingThrow([20],0,21);
 const nat1Save=T25.resolveSavingThrow([1],10,11);
 assert('Natural 20 on a saving throw does not bypass its DC',nat20Save.die===20&&!nat20Save.success);
 assert('Natural 1 on a saving throw can succeed when its total meets the DC',nat1Save.die===1&&nat1Save.success);
 const crit=T25.resolveAttack([20],-10,30);
 const miss=T25.resolveAttack([1],100,10);
 assert('Natural 20 on an attack automatically hits and is critical',crit.success&&crit.critical&&crit.targetType==='armor-class');
 assert('Natural 1 on an attack automatically misses despite a high modifier',!miss.success&&miss.automaticMiss);
 const liveCrit=T25.resolveAttackRecord({r:20,total:-50},30);
 const liveMiss=T25.resolveAttackRecord({r:1,total:100},10);
 const liveNormal=T25.resolveAttackRecord({r:12,total:17},17);
 assert('Attack-record adapter preserves natural-20 criticals regardless of AC',liveCrit.success&&liveCrit.critical&&liveCrit.total===-50);
 assert('Attack-record adapter preserves natural-1 misses despite a high modified total',!liveMiss.success&&liveMiss.automaticMiss);
 assert('Attack-record adapter resolves ordinary hits from modified total against AC',liveNormal.success&&!liveNormal.critical);
 const liveRuntimeCalls=html.split('sr25AttackSuccess(').length-1;
 assert('Build routes all thirteen retained shared-roll attack comparisons through V25',liveRuntimeCalls>=14,`observed calls=${liveRuntimeCalls}`);
 const companionCrit=T25.resolveAttackTotal(25,5,99);
 const companionMiss=T25.resolveAttackTotal(101,100,10);
 const companionNormal=T25.resolveAttackTotal(16,4,16);
 assert('Direct-total attack adapter preserves natural-20 critical hits',companionCrit?.success&&companionCrit.critical);
 assert('Direct-total attack adapter preserves natural-1 automatic misses',!companionMiss?.success&&companionMiss?.automaticMiss);
 assert('Direct-total attack adapter uses the modified total against AC',companionNormal?.success&&!companionNormal?.critical);
 const directAttackCalls=html.split('sr25AttackTotalSuccess(').length-1;
 assert('Build routes all ten direct-die companion and class-feature attack checks through V25',directAttackCalls>=11,`observed calls=${directAttackCalls}`);
 assert('No inventoried legacy shared-roll or direct-total attack comparison bypasses the V25 adapters',[
  'roll.r===20||(roll.r!==1&&roll.total>=ac)',
  'roll.r===20||(roll.r!==1&&roll.total>=e.ac)',
  'r.r===20||(r.r!==1&&r.total>=ac)',
  'r.r===20||(r.r!==1&&r.total>=e.ac)',
  'r.r!==1&&(r.r===20||r.total>=e.ac)',
  'let r=die(20)+p.attack;if(r>=enemy.ac)',
  'let r=die(20)+p.attack+(c.nextAttackBonus||0);if(r>=enemy.ac)',
  'const r=die(20)+p.attack;if(r>=e.ac)',
  'const r=die(20)+ally.attack;if(r>=target.ac)',
  'const r=die(20)+(p.attack||0);if(r>=target.ac)',
  'const r=die(20)+p.attack;if(r>=enemy.ac)',
  'const r=die(20)+mod(c.stats.DEX)+profBonus();if(r>=e.ac)',
  'const r=die(20)+(Number(p.attack)||0);if(r>=e.ac)'
 ].every(pattern=>!html.includes(pattern)));
 const protectedHelper=T25.resolveAbilityCheck([20],0,21,{mechanic:'attack',targetNumber:1});
 assert('Typed ability-check helper cannot be overridden into an attack or a different target number',protectedHelper.mechanic==='ability-check'&&protectedHelper.targetNumber===21&&!protectedHelper.success);
 const attackCharacter=hero('Fighter');attackCharacter.hp=40;attackCharacter.maxHp=40;
 T21.state={character:attackCharacter,campaign:campaign(false),log:[],combat:null,view:'adventure'};T21.ensure();
 const enemy={name:'Test Ogre',attack:0},claw={name:'Claw',description:'Melee Weapon Attack: +0 to hit, reach 5 ft.',damage:[{dice:'1d4',type:'slashing'}]};
 const attackTarget={player:{name:attackCharacter.name,character:attackCharacter},pos:null};
 T25.withAttackRoll(()=>({r:20,total:-50}),()=>T18.resolveMonsterAction(enemy,claw,attackTarget));
 assert('Live monster attack path uses typed natural-20 auto-hit and critical damage',attackCharacter.hp<40);
 attackCharacter.hp=40;
 T25.withAttackRoll(()=>({r:1,total:100}),()=>T18.resolveMonsterAction(enemy,claw,attackTarget));
 assert('Live monster attack path uses typed natural-1 automatic miss',attackCharacter.hp===40);
 const advantage=T25.resolveD20({mechanic:'ability-check',rolls:[4,18],advantage:true,modifier:0,targetNumber:15});
 const disadvantage=T25.resolveD20({mechanic:'ability-check',rolls:[4,18],disadvantage:true,modifier:0,targetNumber:15});
 assert('Advantage keeps the higher of two d20 rolls',advantage.die===18&&advantage.success);
 assert('Disadvantage keeps the lower of two d20 rolls',disadvantage.die===4&&!disadvantage.success);
 let invalidRollCount=false;try{T25.resolveD20({mechanic:'ability-check',rolls:[4,18],modifier:0,targetNumber:15});}catch(e){invalidRollCount=true;}
 assert('A normal roll rejects two d20 results unless advantage or disadvantage is declared',invalidRollCount);
 const legacyCheck=T25.normalizeLegacyResult({roll:20,total:20,success:true},99,'ability-check');
 const legacySave=T25.normalizeLegacyResult({roll:1,total:11,success:false},11,'saving-throw');
 assert('Legacy ability-check results are normalized to total-vs-DC semantics',legacyCheck.total===20&&!legacyCheck.success);
 assert('Legacy saving-throw results are normalized to total-vs-DC semantics',legacySave.total===11&&legacySave.success);

 T21.state=freshState('Rogue',false);T21.ensure();
 const strictSkill=T21.skillBonus(T21.state.character,'Stealth');
 assert('Core profile disables the legacy +1 class-identity bonus',strictSkill.classEdge===0);
 T25.setProfile(T21.state.campaign,'solo-realms-v24-enhanced');
 const enhancedSkill=T21.skillBonus(T21.state.character,'Stealth');
 assert('Enhanced profile restores the documented +1 class-identity house rule',enhancedSkill.classEdge===1);

 T21.state=freshState('Wizard',false);T21.ensure();T20.ensure();
 assert('A new campaign stays on the strict 2024 profile after the V21/V20 initializers create gameplay state',T21.state.campaign.ruleset?.id==='dnd-2024-srd-5.2.1',JSON.stringify(T21.state.campaign.ruleset));
 T25.setProfile(T21.state.campaign,'dnd-2024-srd-5.2.1');
 let travel=T21.state.campaign.sr20;travel.survival.fatigue=5;
 const strictTravel=T21.resolve('We travel down the old road for one watch',{mode:'travel',roll:15,dc:14});
 T25.setProfile(T21.state.campaign,'solo-realms-v24-enhanced');
 travel=T21.state.campaign.sr20;travel.survival.fatigue=5;
 const enhancedTravel=T21.resolve('We travel down the old road for one watch',{mode:'travel',roll:15,dc:14});
 assert('Core profile does not apply the Enhanced high-fatigue −2 check penalty',strictTravel.total===15&&strictTravel.success,JSON.stringify({strictTravel,profile:T21.state.campaign.ruleset,fatigue:T21.state.campaign.sr20?.survival?.fatigue,houseRule:T25.houseRuleEnabled('travelFatiguePenalty',T21.state.campaign)}));
 assert('Enhanced profile applies the high-fatigue −2 check penalty',enhancedTravel.total===13&&!enhancedTravel.success);

 T21.state=freshState('Fighter',false);T21.state.combat={round:1,enemies:[{name:'Training Dummy',hp:20,ac:15}]};T21.ensure();
 T21.resolve('I flank the nearest enemy',{mode:'tactical',skill:'Athletics',target:'Training Dummy',roll:20,dc:5});
 assert('Core profile does not apply the legacy −2 AC flanking modifier',T21.state.combat.enemies[0].ac===15);
 T25.setProfile(T21.state.campaign,'solo-realms-v24-enhanced');
 T21.state.combat={round:1,enemies:[{name:'Training Dummy',hp:20,ac:15}]};
 T21.resolve('I flank the nearest enemy',{mode:'tactical',skill:'Athletics',target:'Training Dummy',roll:20,dc:5});
 assert('Enhanced profile applies the legacy −2 AC flanking modifier',T21.state.combat.enemies[0].ac===13);

 T25.setProfile(T21.state.campaign,'dnd-2024-srd-5.2.1');
 T21.state.combat={round:1,sr20Tactics:{stance:'cover',lastCheck:'opening',round:1},enemies:[]};
 assert('Core profile does not apply the legacy +2 AC cover benefit',T20.coverActive()===false);
 T25.setProfile(T21.state.campaign,'solo-realms-v24-enhanced');
 assert('Enhanced profile applies the legacy +2 AC cover benefit',T20.coverActive()===true);

 T25.setProfile(T21.state.campaign,'dnd-2024-srd-5.2.1');
 assert('Custom DC presets are disabled under the 2024 core profile',T25.explicitDifficulty('routine')===null&&T25.challengeDC(12,'difficult')===12,JSON.stringify({explicit:T25.explicitDifficulty('routine'),offset:T25.challengeDC(12,'difficult'),profile:T21.state.campaign.ruleset,houseRule:T25.houseRuleEnabled('customDCPresets',T21.state.campaign)}));
 assert('Core profile fallback covers all six typical DC bands',T25.situationDC('I inspect the watchtower','exploration',null)===15&&T25.situationDC('I attempt a very easy task','exploration',null)===5&&T25.situationDC('I complete an easy task','exploration',null)===10&&T25.situationDC('I cross the collapsing bridge while pursued','exploration',null)===20&&T25.situationDC('I complete a very hard task','exploration',null)===25&&T25.situationDC('I attempt a nearly impossible feat','exploration',null)===30,JSON.stringify(['I inspect the watchtower','I attempt a very easy task','I complete an easy task','I cross the collapsing bridge while pursued','I complete a very hard task','I attempt a nearly impossible feat'].map(x=>[x,T25.situationDC(x,'exploration',null)]).concat([['profile',T21.state.campaign.ruleset],['enabled',T25.houseRuleEnabled('customDCPresets',T21.state.campaign)]])));
 T25.setProfile(T21.state.campaign,'solo-realms-v24-enhanced');
 assert('Custom DC presets remain available under the Enhanced profile',T25.explicitDifficulty('routine')===8&&T25.challengeDC(12,'difficult')===17&&T25.situationDC('I inspect the watchtower','exploration',null)===12,JSON.stringify({explicit:T25.explicitDifficulty('routine'),offset:T25.challengeDC(12,'difficult'),situation:T25.situationDC('I inspect the watchtower','exploration',null),profile:T21.state.campaign.ruleset}));
 T25.setProfile(T21.state.campaign,'dnd-2024-srd-5.2.1');
 assert('Core-profile Adventure UI presents the Director DC option without custom preset values',T25.difficultyOptions().includes('2024 typical DC')&&!T25.difficultyOptions().includes('Routine'));
 T25.setProfile(T21.state.campaign,'solo-realms-v24-enhanced');
 assert('Enhanced Adventure UI visibly labels custom DC presets as Solo Realms options',T25.difficultyOptions().includes('Solo Realms custom'));
 assert('Adventure campaign controls expose the current profile and explicit house-rule toggles',T25.rulesetPanel().includes('id="sr25-profile"')&&T25.rulesetPanel().includes('data-sr25-house-rule="flankingACBonus"'));
 const saveChoiceHero=hero();T21.state.character=saveChoiceHero;
 T25.setNextSavingThrowChoice(saveChoiceHero,'fail');
 const voluntarySavePanel=T25.rulesetPanel();
 assert('Adventure UI exposes an explicit one-shot choice to fail the next saving throw',voluntarySavePanel.includes('id="sr25-saving-throw-choice"')&&voluntarySavePanel.includes('data-sr25-save-choice="fail"')&&voluntarySavePanel.includes('data-sr25-save-choice="roll"')&&voluntarySavePanel.includes('set to fail voluntarily'));
 const rulesQuickReference=T25.rulesQuickReference();
 assert('Adventure quick reference is generated from the rules registry and includes the official DC ladder',rulesQuickReference.includes('id="sr25-quick-rules"')&&rulesQuickReference.includes('DC 5')&&rulesQuickReference.includes('DC 30'));
 assert('Quick reference explains group checks, opposed-check ties, concentration and fictional rest time',rulesQuickReference.includes('at least half the group succeeds')&&rulesQuickReference.includes('tie leaves the situation unchanged')&&rulesQuickReference.includes('Constitution save')&&rulesQuickReference.includes('1 in-game hour')&&rulesQuickReference.includes('8 in-game hours'));
 assert('Quick reference labels its limits rather than claiming complete class/spell rules coverage',rulesQuickReference.includes('not a full rules glossary')&&rulesQuickReference.includes('Resource recovery has additional class and eligibility rules'));

 const voluntarySave=T25.resolveCreatureSavingThrow(saveChoiceHero,'WIS',[20],3,15,{});
 const followingSave=T25.resolveCreatureSavingThrow(saveChoiceHero,'WIS',[15],3,15,{});
 assert('Voluntary failure consumes the next-save choice even when a natural 20 was rolled',voluntarySave.chosenToFail===true&&voluntarySave.success===false&&voluntarySave.total===null&&!saveChoiceHero._sr25NextSaveChoice,JSON.stringify(voluntarySave));
 assert('The voluntary-failure choice does not leak into the following saving throw',followingSave.success===true&&followingSave.chosenToFail!==true&&followingSave.total===18,JSON.stringify(followingSave));
 const groupA=hero('Rogue');groupA.name='Group Scout A';
 const groupB=hero('Rogue');groupB.name='Group Scout B';
 const groupC=hero('Fighter');groupC.name='Group Scout C';
 const groupSuccess=T25.resolveGroupAbilityCheck([
   {actor:groupA,skill:'Stealth',roll:15},
   {actor:groupB,skill:'Stealth',roll:5},
   {actor:groupC,skill:'Stealth',roll:10}
 ],'Stealth',15);
 assert('Group ability check succeeds when at least half of the participants succeed',groupSuccess.success&&groupSuccess.successes===2&&groupSuccess.requiredSuccesses===2&&groupSuccess.checks[0].modifier===9,JSON.stringify(groupSuccess));
 const groupFailure=T25.resolveGroupAbilityCheck([
   {actor:groupA,skill:'Stealth',roll:5},
   {actor:groupB,skill:'Stealth',roll:5},
   {actor:groupC,skill:'Stealth',roll:15}
 ],'Stealth',15);
 assert('Group ability check fails when fewer than half of the participants succeed',!groupFailure.success&&groupFailure.successes===1&&groupFailure.requiredSuccesses===2,JSON.stringify(groupFailure));
 const groupAdvantage=T25.resolveGroupAbilityCheck([{actor:groupA,skill:'Stealth',rolls:[5,17],advantage:true}], 'Stealth',20);
 const groupDisadvantage=T25.resolveGroupAbilityCheck([{actor:groupB,skill:'Stealth',rolls:[17,5],disadvantage:true}], 'Stealth',20);
 assert('Group checks honor each participant’s Advantage and Disadvantage through the shared d20 resolver',groupAdvantage.checks[0].die===17&&groupDisadvantage.checks[0].die===5);
 const opposed=T25.resolveOpposedAbilityChecks(
   {id:'scout',name:'Scout',modifier:4,roll:14},
   {id:'sentinel',name:'Sentinel',modifier:3,roll:14}
 );
 assert('Opposed ability checks compare final typed totals and identify the higher result',opposed.firstTotal===18&&opposed.secondTotal===17&&opposed.winner==='scout'&&!opposed.tie&&opposed.checks.every(x=>x.success===null&&x.resolution.targetNumber===null),JSON.stringify(opposed));
 const multiclassHero=hero('Fighter');delete multiclassHero.level;multiclassHero.classLevels={Fighter:2,Rogue:3};
 const multiclassSkill=T25.skillBonus(multiclassHero,'Stealth');
 assert('Multiclass proficiency bonus derives from the sum of class levels when the cached total level is absent',T25.characterLevel(multiclassHero)===5&&multiclassSkill.proficiency===3&&multiclassSkill.expertise===3&&multiclassSkill.total===9,JSON.stringify({level:T25.characterLevel(multiclassHero),skill:multiclassSkill}));
 multiclassHero.level=4;
 assert('An explicit validated total character level remains authoritative over stale class-level totals',T25.characterLevel(multiclassHero)===4&&T25.skillBonus(multiclassHero,'Stealth').proficiency===2);
 const opposedTie=T25.resolveOpposedAbilityChecks(
   {id:'scout',name:'Scout',modifier:4,roll:14},
   {id:'sentinel',name:'Sentinel',modifier:4,roll:14}
 );
 assert('An opposed-check tie produces no winner rather than silently favoring the first participant',opposedTie.tie&&opposedTie.winner===null&&opposedTie.firstTotal===opposedTie.secondTotal&&opposedTie.checks.every(x=>x.success===null),JSON.stringify(opposedTie));
 assert('Group and opposed check resolvers reject malformed participant input',(()=>{try{T25.resolveGroupAbilityCheck([], 'Stealth', 12);return false;}catch(error){return true;}})()&&(()=>{try{T25.resolveOpposedAbilityChecks({modifier:1,roll:10},null);return false;}catch(error){return true;}})());
 const directorContext=T25.directorContext();
 assert('Director context receives the active ruleset and persisted house-rule flags',directorContext.campaign.ruleset?.id==='solo-realms-v24-enhanced'&&directorContext.campaign.ruleset.houseRules.coverACBonus===true);
}catch(error){
 assert('V25 rules-contract suite completes without uncaught runtime errors',false,error?.stack||String(error));
}
for(const check of checks)console.log((check.pass?'PASS ':'FAIL ')+check.name+(check.detail?' — '+check.detail:''));
const passed=checks.filter(x=>x.pass).length;
console.log('\nRESULT '+passed+'/'+checks.length+' V25 rules-contract assertions passed');
if(passed!==checks.length)process.exitCode=1;
