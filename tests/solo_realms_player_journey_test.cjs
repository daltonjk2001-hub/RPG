#!/usr/bin/env node
// End-to-end player journeys: experience profile, objective chain, failure/recovery,
// and campaign continuation across independent Save Center round-trips.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'..','Solo_Realms_V18_Main.html'),'utf8');
const scripts=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(x=>x[1].trim());
if(scripts.length!==1)throw new Error('Expected one self-contained runtime');
function el(id=''){return {id,innerHTML:'',textContent:'',value:'',checked:false,dataset:{},style:{},attrs:{},files:[],classList:{add(){},remove(){},contains(){return false},toggle(){}},addEventListener(){},remove(){},appendChild(){},setAttribute(k,v){this.attrs[k]=String(v)},getAttribute(k){return this.attrs[k]??null},click(){},querySelector(){return null},querySelectorAll(){return []},focus(){},closest(){return null}};}
const app=el('app'),body=el('body'),head=el('head'),toast=el('toast'),nodes=new Map([['app',app],['toast',toast]]);
const document={title:'',body,head,getElementById(id){return nodes.get(id)||null;},querySelector(){return null;},querySelectorAll(){return [];},createElement(tag){return el(tag);},addEventListener(){}};
const storage=new Map(),session=new Map(),math=Object.create(Math);math.random=()=>0.49;
const context={console,document,window:{},location:{protocol:'https:',search:'',href:'https://example.invalid/'},localStorage:{getItem(k){return storage.get(k)||null;},setItem(k,v){storage.set(k,String(v));},removeItem(k){storage.delete(k);}},sessionStorage:{getItem(k){return session.get(k)||null;},setItem(k,v){session.set(k,String(v));},removeItem(k){session.delete(k);}},URLSearchParams,URL,Blob,FileReader:function(){},setTimeout,clearTimeout,Math:math,Date,JSON,Map,Set,Array,Object,String,Number,Boolean,RegExp,Error,Promise,Intl,performance:{now:()=>0},navigator:{onLine:true},crypto:require('node:crypto').webcrypto,AbortController,fetch:async()=>{throw Error('Network disabled in player journey test');}};
context.globalThis=context;
vm.runInNewContext(scripts[0],context,{timeout:90000,filename:'Solo_Realms_Player_Journey'});
const T=context.__SR23_TEST,T18=context.__SR18_TEST,T20=context.__SR20_TEST,T21=context.__SR21_TEST,T25=context.__SR25_TEST;
if(!T||!T18||!T20||!T21||!T25)throw new Error('V18/V20/V21/V23/V25 journey interfaces missing');
const checks=[],assert=(name,pass,detail='')=>checks.push({name,pass:!!pass,detail:String(detail||'')});
function hero(level){
 return {name:'Journey Tester',classId:'Rogue',ancestry:'Human',level,classLevels:{Rogue:level},hp:Math.max(8,24+level*2),maxHp:Math.max(8,24+level*2),xp:0,gold:30,stats:{STR:10,DEX:16,CON:12,INT:14,WIS:12,CHA:10},proficiencies:['Stealth','Investigation','Persuasion','Survival'],expertise:['Stealth'],inventory:[{name:'Rations',type:'supply',count:8,desc:'A day of food.'},{name:'Waterskin',type:'supply',count:8,desc:'A filled waterskin.'}],spells:[],conditions:[],activeEffects:[]};
}
function reset(level=1,experience='new'){
 T.state={character:hero(level),campaign:{day:1,chapter:1,region:'Ashen Vale',location:'Old Road',title:'The Lost Cistern',npcs:[{id:'mara',name:'Mara Venn',role:'Innkeeper',faction:'Free Traders',relationship:0}],companions:[],sideQuests:[],mainQuest:{title:'Find the hidden cistern',goal:'Ask Mara Venn about the cistern, inspect the old watchtower, ask Mara Venn for the iron gate key, unlock the iron gate',progress:0,target:4}},log:[],combat:null,view:'adventure'};
 T.ensure();T20.ensure();T21.ensure();T25.setProfile(T.state.campaign,'solo-realms-v24-enhanced');T21.setPlayerExperience(experience);
 return T.state.campaign.sr20.objectives.find(x=>x.type==='main');
}
function restore(snapshot,label){
 const restored=T18.validateSave(JSON.parse(JSON.stringify(snapshot)).state);
 assert(label+' is accepted by Save Center validation',restored.ok===true,restored.error||'');
 if(!restored.ok)return false;
 T.state=restored.state;T.ensure();T20.ensure();T21.ensure();
 return true;
}
try{
 // Journey A: a genuinely new player, low-level character, connected multi-scene campaign.
 let main=reset(1,'new'),g=T.state.campaign.sr20;
 main.detail='Ask Mara Venn about the cistern, travel to the old watchtower, inspect the old watchtower, ask Mara Venn for the iron gate key, unlock the iron gate';main.goal=5;main.progress=0;main.status='active';main.progressKeys=[];
 assert('A first-level new player receives the new-player guidance profile',T21.playerStage()==='new'&&T21.directorContext().campaign.gameplayV21.playerExperience==='new');
 assert('The first-session guide is available before the first action',T21.tutorial().includes('First-session guide'));
 const firstTalk=T.resolve('I ask Mara Venn about the cistern.');
 assert('A routine NPC question advances the story without an artificial roll',firstTalk.noRoll===true&&main.progress===1&&main.status==='active');
 assert('Routine conversation does not award an unearned relationship change',Number(T.state.campaign.npcs[0].sr20?.relationship||0)===0);
 const watchBefore=g.clock.watch,foodBefore=T.state.character.inventory.find(x=>x.name==='Rations').count,waterBefore=T.state.character.inventory.find(x=>x.name==='Waterskin').count;
 const travel=T.resolve('We travel onward one watch to the old watchtower.');
 assert('Safe travel moves the campaign clock without demanding a check',travel.noRoll===true&&g.clock.watch===watchBefore+1);
 assert('Travel to the named watchtower counts as a meaningful objective step',main.progress===2&&main.status==='active');
 assert('A journey consumes carried food and water consistently',T.state.character.inventory.find(x=>x.name==='Rations').count===foodBefore-1&&T.state.character.inventory.find(x=>x.name==='Waterskin').count===waterBefore-1);
 T.state.campaign.location='Old Watchtower';
 const inspection=T.resolve('I inspect the old watchtower for a concealed cistern entrance.',{roll:18});
 assert('A meaningful exploration scene uses a check and can advance the connected objective',inspection.noRoll===false&&inspection.success===true&&inspection.mode==='exploration'&&main.progress===3);
 assert('A successful discovery becomes a persistent lead',g.leads.some(x=>x.status==='unresolved'&&/watchtower|cistern/i.test(x.text)));
 const failedGate=T.resolve('I pick the locked iron cistern gate without the key.',{roll:1,dc:25});
 const failure=g.consequences.find(x=>x.status==='unresolved');
 assert('A failed risky approach creates a recorded complication',failedGate.noRoll===false&&failedGate.success===false&&!!failure);
 assert('A failed attempt does not falsely advance the main objective',main.progress===3&&main.status==='active');
 assert('The player can see the failed approach and its recovery route',T.panel().includes('Outstanding complications')&&T.panel().includes('Mark addressed'));
 const sessionOne=T18.snapshot('Player journey · end of session one');
 assert('Session-one save retains objective, travel, NPC, event and failure state',restore(sessionOne,'Session-one journey save')&&T.state.campaign.sr20.objectives.find(x=>x.type==='main')?.progress===3&&T.state.campaign.sr20.consequences.some(x=>x.id===failure.id&&x.status==='unresolved')&&T.state.campaign.sr23.events.length>=4&&T.state.campaign.sr21.onboarding.playerExperience==='new');
 main=T.state.campaign.sr20.objectives.find(x=>x.type==='main');g=T.state.campaign.sr20;
 const address=T20.closeItem(failure.id,'consequences');
 main=T.state.campaign.sr20.objectives.find(x=>x.type==='main');g=T.state.campaign.sr20;
 console.log('JOURNEY_AFTER_CLOSE '+JSON.stringify({address,objective:main,consequence:g.consequences.find(x=>x.id===failure.id),legacy:g.legacy}));
 assert('The next session can explicitly address the previous session complication',address===true&&g.consequences.find(x=>x.id===failure.id)?.status==='resolved');
 const keyQuestion=T.resolve('I ask Mara Venn for the iron key to the cistern gate.');
 console.log('JOURNEY_AFTER_KEY_QUESTION '+JSON.stringify({outcome:{noRoll:keyQuestion.noRoll,success:keyQuestion.success,mode:keyQuestion.mode,skill:keyQuestion.skill,target:keyQuestion.target,dc:keyQuestion.dc,action:keyQuestion.action},objective:T.state.campaign.sr20.objectives.find(x=>x.type==='main'),mainQuest:T.state.campaign.mainQuest,legacy:T.state.campaign.sr20.legacy,progressKeys:T.state.campaign.sr20.objectives.find(x=>x.type==='main')?.progressKeys,flags:T.state.campaign.flags}));
 main=T.state.campaign.sr20.objectives.find(x=>x.type==='main');g=T.state.campaign.sr20;
 assert('A distinct routine conversation advances the next objective step in session two',keyQuestion.noRoll===true&&main.progress===4&&main.status==='active');
 const unlock=T.resolve('I use Mara Venn’s iron key to unlock the cistern gate.',{roll:18,dc:15});
 console.log('JOURNEY_AFTER_UNLOCK '+JSON.stringify({outcome:{noRoll:unlock.noRoll,success:unlock.success,mode:unlock.mode,skill:unlock.skill,target:unlock.target,dc:unlock.dc,die:unlock.die,total:unlock.total,action:unlock.action},objective:T.state.campaign.sr20.objectives.find(x=>x.type==='main'),mainQuest:T.state.campaign.mainQuest,legacy:T.state.campaign.sr20.legacy,progressKeys:T.state.campaign.sr20.objectives.find(x=>x.type==='main')?.progressKeys,flags:T.state.campaign.flags}));
 main=T.state.campaign.sr20.objectives.find(x=>x.type==='main');g=T.state.campaign.sr20;
 assert('The recovered approach completes the main objective through normal action resolution',unlock.noRoll===false&&unlock.success===true&&main.progress===5&&main.status==='completed');
 assert('Main-quest state and campaign milestone state agree after completion',T.state.campaign.mainQuest.progress===5&&T.state.campaign.flags?.sr20MainObjectiveCompleted===true&&g.legacy.completedObjectives===1&&g.legacy.renown===10);
 const continuation=T21.setObjective('Map the underground channels','Inspect the remaining underground channels and mark their water flow.',2);
 const sessionTwoPanel=T.panel();
 assert('A player can define the next campaign objective without a forced quest transition',continuation.status==='active'&&sessionTwoPanel.includes('Session direction')&&sessionTwoPanel.includes('Map the underground channels'));
 const firstChannel=T.resolve('I inspect the first underground channel and its water flow.',{roll:18,dc:15});
 assert('The next objective accepts its first distinct scene',firstChannel.success===true&&continuation.progress===1&&continuation.status==='active');
 const sessionTwo=T18.snapshot('Player journey · end of session two');
 assert('Session-two save retains the new active objective and its partial progress',restore(sessionTwo,'Session-two continuation save')&&T.state.campaign.sr20.objectives.find(x=>x.id===continuation.id)?.progress===1);
 const resumedContinuation=T.state.campaign.sr20.objectives.find(x=>x.id===continuation.id);
 const secondChannel=T.resolve('I inspect the lower underground channel and record its water flow.',{roll:18,dc:15});
 assert('A third session can resume and complete the next objective with a distinct action',secondChannel.success===true&&resumedContinuation.progress===2&&resumedContinuation.status==='completed');
 assert('Director memory can recall events from earlier sessions after multiple restores',T.retrieve('Mara Venn iron cistern gate').some(x=>/Mara Venn|cistern gate/i.test(x.action)));
 assert('Completed story and follow-up objectives leave a clear open-ended session direction',T.panel().includes('The current story goal is complete')&&T.panel().includes('Map the underground channels'));

 // Journey B: a new player using a high-level character is still treated as new.
 const highLevelMain=reset(15,'new');
 highLevelMain.detail='Ask Mara Venn about the cistern';
 assert('A level-15 character does not cause a new player to be treated as an expert',T21.playerStage()==='new'&&T21.tutorial().includes('First-session guide'));
 const highLevelAction=T.resolve('I ask Mara Venn about the cistern.');
 assert('A high-level new player can make the opening story step without a forced check',highLevelAction.noRoll===true&&highLevelMain.progress===1);

 // Journey C: an experienced player may use a low-level character without mechanical penalties.
 const noviceMain=reset(1,'new');
 noviceMain.detail='Inspect the watchtower for a guarded hidden entrance';
 const noviceAction=T.resolve('I inspect the watchtower for a guarded hidden entrance.',{roll:18});
 const veteranMain=reset(1,'veteran');
 veteranMain.detail='Inspect the watchtower for a guarded hidden entrance';
 const veteranAction=T.resolve('I inspect the watchtower for a guarded hidden entrance.',{roll:18});
 assert('A level-1 veteran retains veteran guidance',T21.playerStage()==='veteran'&&T21.directorContext().campaign.gameplayV21.playerExperience==='veteran');
 assert('Player-experience preference does not alter the same character’s check requirement, DC, bonus, or outcome',noviceAction.noRoll===veteranAction.noRoll&&noviceAction.skill===veteranAction.skill&&noviceAction.dc===veteranAction.dc&&noviceAction.bonus.total===veteranAction.bonus.total&&noviceAction.total===veteranAction.total&&noviceAction.success===veteranAction.success);
 assert('A veteran on a low-level character still resolves using that character’s actual statistics',veteranAction.success===true&&veteranAction.bonus.total>0);
}catch(error){assert('End-to-end player journey completes without an uncaught runtime error',false,error?.stack||String(error));}
for(const item of checks)console.log((item.pass?'PASS ':'FAIL ')+item.name+(item.detail?' — '+item.detail:''));
const passed=checks.filter(x=>x.pass).length;
console.log('PLAYER JOURNEY RESULT '+passed+'/'+checks.length+' acceptance checks passed');
if(passed!==checks.length)process.exitCode=1;
