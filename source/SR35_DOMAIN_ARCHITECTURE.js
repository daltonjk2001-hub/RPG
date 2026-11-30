/* SOLO REALMS V35 — complete domain mutation ledger, authorization and provenance.
 * Pure planners sit before compatibility adapters. Legacy effects remain the final
 * effect owners until each rules subsystem is independently rewritten and validated.
 */
const SR35_VERSION='35.0.0';
const SR35_LEDGER_SCHEMA='solo-realms-v35-domain-ledger-v1';
const SR35_MAX_EVENTS=5000;
const SR35_MAX_ARCHIVE=20000;
const SR35_SHOP_CATALOG=Object.freeze({
 'Healing potion':18,'Antitoxin':12,'Rations':3,'Emberblade':85,
 'Stormbow':95,'Runeguard armor':130,'Diamond (300 gp)':300
});
const SR35_AUDITED_MUTATORS=Object.freeze([
 'createCharacter','handleClick','setScene','startCombat','sr11RollAttack','sr13ProcessEnemyGroup',
 'advanceSide','rewardEffect','chooseChoice','winCombat','longRest',
 'tavern','buy','equip','useItem','sellItem',
 'srSpendMaterials','srAddMaterial','srGather','srGenerateTreasure','srFinishDungeon',
 'srDungeonEncounterComplete','sr3ChoiceAction','sr3NpcScene','sr3DeathSave',
 'sr3AasimarHeal','sr4RunPlayerAction','sr4HeroAction','sr4WinCombat','srAIApplyReward',
 'srAIApplyDecision','srAIApplyPresetV43','sr5RunDowntime','sr5ApplyV5Action','sr5AddMagicItem',
 'sr5TakeBastionTurn','sr5Travel','sr7Craft','sr7ExploreAction','srUseBomb',
 'usePotion','sr12Potion','sr12HeroAction','sr12HeroAttack','sr12CastSpell',
 'sr12ClassPower','sr12ConsumeSlot','sr12BeginHeroTurn','sr12EndRound','sr12StartPartyCombat',
 'sr12WinCombat','sr10ResetHeroTurn','sr10Advance','sr10EnemyTurn','sr11HeroAttack','sr31ApplyCleave',
 'sr131OpportunityAttack','sr131Maneuver','sr131EscapeGrapple','sr131EnemyStep','sr134RefreshResources',
 'sr134WizardRecovery','sr137CunningAction','sr14RunFeature','sr14PreparedLimit',
 'sr14CastSpell','sr14CastSpellComplete','sr14ConsumeMaterial','sr14CompleteChapter','sr14ResolveQuest',
 'sr14StartChapterBoss','sr14TargetListComplete','sr15RefreshOne','sr15UseSecondWind','sr5CastSpell',
 'sr5TacticalAction','sr7CastSpell','sr7UsePower','sr4RunAsPlayer','sr12HostApply',
 'shortRest','sr12MoveHero','sr12DamageHero','sr4DamageHero','sr12ApplyDamage',
 'sr18MonsterApplyDamage','heal','castSpell','sr3DealToEnemy','sr14Spend',
 'sr20ConsumeSupply','sr20AddSupply','sr29ConsumeMaterialComponent','sr29SoloDeathSave','sr12DeathSave','sr10CompanionTurn','sr7Move',
 'addItem','sr7EnemyTurn','sr7RecalcSlots','sr7RefreshResources','sr7UpdateSlotTotals',
 'sr7ChooseClassForLevel','sr9Move','sr9EnemyPhase','sr10Disengage','sr10Dodge',
 'checkLevelUp','usePower','sr131ClearDowned','sr18MonsterMorale','sr18PrepareMonsterTurn',
 'sr18LegendaryActionsAfterHero','sr29SoloShove','sr29MpStartGrapple','sr29MpEscapeGrapple','sr29ReconcileAbstractGrapples',
 'sr29ApplyPlayerSpellDisplacement','sr29BeginEnemyTurn','sr29FinalizeCastResources','sr29DragonbornBreath','sr29CommitLongCastSpellSlot',
 'sr29AdvancePendingLongCast','sr29ContinueLongCastCombatTurn','sr30ResolveAbjureFoes',
 'attackRoll','damagePlayer','defend','downed','enemyTurn','playerAttack','sr10AdvanceRound',
 'sr11Add','sr11Tick','sr12EnemyTurn','sr12SetConcentration','sr131RemoveCondition',
 'sr14AwardXP','sr14RollChapterChoice','sr15SpendHitDice','sr3EnemyStrike','sr4EnemyPhase','sr4StartCombat',
 'sr5ApplyCondition','sr5ApplyMastery','sr5ChooseSubclass','sr5ExhaustionChange','sr5FeatAdd','sr5SetConcentration',
 'sr6Apply','sr6ConcentrationDamage','sr6Expire','sr6PlayerAttack','sr7ApplyCondition','sr7ApplyMastery',
 'sr7ConsumeAnySlot','sr7ExpireConditions','sr7PlayerAttack','sr8ResolveCombatIntent','sr9Attack',
 'sr14LegendaryActionsAfterTurn','sr18ApplySpellUtility','sr18RunLegendaryAction','sr21AwardLegacyXP',
 'sr25ConsumeLegendaryResistance','sr25ResetLegendaryResistance','sr29ApplyLongRestPenaltyRecovery',
 'sr29ApplyReincarnateSpecies','sr29ApplyTrueResurrectionEffects','sr29ChangeExhaustion',
 'sr29ClearRevivedState','sr29MultiplayerAdvanceStableTime','sr29SetDraconicAncestry',
 'sr29SoloAdvanceStableTime','sr29SoloClearDowned','sr29SoloDamageAtZero','sr29SoloMarkDowned',
 'sr29TeleportApplyForceDamage','sr30ApplyIndomitable'
]);
const SR35_NON_GAMEPLAY_MUTATORS=Object.freeze([
 'srEnsureState','sr4NormalizeJoinedHero','sr5Ensure','sr5MapMax','sr5MaxSpellLevel',
 'sr7Ensure','sr12PacketSize','sr14EnsureCharacter','sr15EnsureCharacter','sr134RunTests',
 'sr135RunTests','sr137RunTests','sr15RunTests','sr12RunTests','sr10RunTests',
 'sr9RunTests','sr13RunTests','sr133RunTests','sr12RunNetworkTests','sr15RestParty',
 'sr15PrimaryAliases','sr3EnsureCampaign','sr14PledgeButtonHtml','srAIGetFusion','sr14CampaignActor',
 'sr14CachedPackFinal','sr131DiagonalBlocked','sr135SpellAreaTargets','sr5FeatBonus','sr9EnsureCombat',
 'sr7ClassLevels','sr7TotalClassLevels','sr7CasterLevel','sr7RegularSlotsFor','sr7PactSlotsFor',
 'sr7MaxRageUses','sr7MaxSecondWind','sr12RateOK','sr12Token','sr4ValidHero',
 'sr4CampaignWorld','sr4EnsureCampaign','sr4RecordConsequence','sr4WorldTick','sr15ResourceMax',
 'sr15ClassLevel','sr14ClassLevel','sr134Levels','sr10IsHeroTurn','sr131Solid',
 'sr9Dist','sr9Living','sr35ResourceState','sr25DCSource','sr25DCReference','sr35PlanResourceSpend',
 'sr35PlanResourceReset','sr35PlanPurchase','sr35PlanInventorySell','sr35PlanInventoryEquip','sr35PlanInventoryConsume',
 'sr35PlanMaterialSpend','sr35ValidateContentPack','sr35SafeContentValue','sr18ActiveEffect','sr20RunTests',
 'sr29AttackDistance','sr35DomainDiagnostics','sr29RepeatSaveTurnKey','sr29ActionEconomyGate','sr33ResourceAvailable','sr33ValidateCommand',
 'sr34ValidateSpecific','sr14NormalizeConditions','sr3LoadSlot','makeEnemy','sr9MonsterForLevel',
 'sr6RulesPage','sr7SkillCheck','sr15WithClass','sr11RunTests','sr16RunTests',
 'ensure','sr14FeaturePanel','sr14SubclassActions','srGMPage','sr133HeroSave','sr18InferSpellEffect','sr21EnsureLegacy','sr25LegendaryResistanceStatus',
 'sr29CanonicalAbilityCheck','sr29WrapLegacyTeleportCast','sr29LegacyTeleportCastHandler','sr30InitIndomitable','sr7RefreshProgression',
 'skillCheck','sr14ApplyDerived','sr29FinalRunFeature','srAIContext'
]);
const SR35_RESET_POLICY=Object.freeze({
 turn:Object.freeze({action:true,bonusAction:true,reaction:true,movement:true}),
 /* Reactions refresh at each creature's next turn, not at the round boundary. */
 round:Object.freeze({reactionAtTurnStart:true,conditions:true,timedEffects:true}),
 short:Object.freeze({hitDice:true,shortRestFeatures:true,warlockPactMagic:true}),
 long:Object.freeze({hitDice:true,spellSlots:true,longRestFeatures:true,exhaustion:true,deathState:true})
});
const SR35_CONTENT_REGISTRY=Object.freeze([
 {id:'dnd-srd-5.2.1',distributionClass:'srd-derived',sourceName:'Dungeons & Dragons System Reference Document',
  sourceVersion:'5.2.1',license:'CC-BY-4.0',sourceUrl:'https://www.dndbeyond.com/sources/dnd/srd-5-2-1',
  attribution:'Dungeons & Dragons SRD 5.2.1, © 2024 Wizards of the Coast LLC, CC BY 4.0',
  scope:'Rules, spells, equipment, monsters, feats and other adapted SRD content'},
 {id:'adkinn-srd-5.2.1',distributionClass:'third-party-open',sourceName:'adkinn/srd-5.2.1',
  sourceVersion:'repository mirror; source data attributes SRD 5.2.1 and Open5e',
  license:'CC-BY-4.0',sourceUrl:'https://github.com/adkinn/srd-5.2.1',
  attribution:'Community structured-data conversion; underlying SRD 5.2.1 attribution retained',
  scope:'Structured monster and condition data'},
 {id:'webnoodles-srd-markdown',distributionClass:'third-party-open',sourceName:'webnoodles/dnd-5e24-srd-markdown',
  sourceVersion:'repository mirror; SRD 5.2.1 corpus',
  license:'CC-BY-4.0',sourceUrl:'https://github.com/webnoodles/dnd-5e24-srd-markdown',
  attribution:'Community Markdown conversion of SRD 5.2.1; official SRD remains authoritative',
  scope:'Reference corpus for classes, spells, equipment, feats and rules'},
 {id:'solo-realms-original',distributionClass:'original',sourceName:'Solo Realms project',
  sourceVersion:'repository history; per-file Git revision is authoritative',
  license:'Repository terms apply; no separate content license is asserted by this registry',
  sourceUrl:'https://github.com/daltonjk2001-hub/RPG',
  attribution:'Original Solo Realms software, campaign material and authored additions',
  scope:'Original game systems, UI, narrative and campaign additions'},
 {id:'reference-only',distributionClass:'reference-only',sourceName:'User-designated reference material',
  sourceVersion:'declared by importer',license:'declared by importer',
  sourceUrl:'',attribution:'Declared by importer; never executable',
  scope:'Non-executable notes and reference records'}
]);
let SR35_OBSERVER_DEPTH=0;
let SR35_OBSERVER_TRACE=null;

function sr35Copy(value){
 if(value===undefined)return null;
 try{return JSON.parse(JSON.stringify(value));}catch(error){return null;}
}
function sr35Stable(value){
 const normalize=input=>{
  if(Array.isArray(input))return input.map(normalize);
  if(input&&typeof input==='object'){const out={};for(const key of Object.keys(input).sort())out[key]=normalize(input[key]);return out;}
  return input;
 };
 try{return JSON.stringify(normalize(value));}catch(error){return String(value);}
}
function sr35EntityId(actor,index=0,kind='actor'){
 const raw=String(actor?.id??actor?.characterId??actor?.name??(kind+'-'+index)).slice(0,160);
 return String(kind)+':'+raw;
}
function sr35ResourceState(actor){
 const result={};
 if(!actor||typeof actor!=='object')return result;
 const keys=Object.keys(actor).filter(key=>
  /(?:^hp$|^maxHp$|^tempHp$|^guard$|gold|xp|spellSlot|pactSlot|hitDice|resource|Uses$|Used$|Spent$|Available$|Remaining$|movement|rage|focus|kiPoints|sorcery|inspiration|divinity|wildShape|layOnHands|superiority|deathSuccess|deathFailure|mpDowned|mpDead|stable|exhaustion|downed|dead|indomitable|legendary|breath|memorizeSpell|featUses|sceneTrait)/i.test(key)
 );
 for(const key of keys)result[key]=sr35Copy(actor[key]);
 if(actor.weapon!==undefined)result.weapon=sr35Copy(actor.weapon);
 if(actor.armor!==undefined)result.armor=sr35Copy(actor.armor);
 if(actor.resourcesByClass)result.resourcesByClass=sr35Copy(actor.resourcesByClass);
 if(actor.spellSlotsByLevel)result.spellSlotsByLevel=sr35Copy(actor.spellSlotsByLevel);
 if(actor.maxSpellSlotsByLevel)result.maxSpellSlotsByLevel=sr35Copy(actor.maxSpellSlotsByLevel);
 if(actor.pactSlotsByLevel)result.pactSlotsByLevel=sr35Copy(actor.pactSlotsByLevel);
 if(actor.hitDiceRemainingByClass)result.hitDiceRemainingByClass=sr35Copy(actor.hitDiceRemainingByClass);
 if(actor.materials)result.materials=sr35Copy(actor.materials);
 for(const key of ['stats','classLevels','feats','spells','preparedSpells','knownSpells','proficiencies','expertise','subclass','subclasses','classFeatures','featureChoices','equipment','attuned','conditions','activeEffects','concentration'])if(actor[key]!==undefined)result[key]=sr35Copy(actor[key]);
 if(actor.activeEffects!==undefined)result.activeEffects=sr35Copy(actor.activeEffects);
 if(actor.concentration!==undefined)result.concentration=sr35Copy(actor.concentration);
 if(actor.spellSlotSpentThisTurn!==undefined)result.spellSlotSpentThisTurn=sr35Copy(actor.spellSlotSpentThisTurn);
 if(actor.movementAllowance!==undefined)result.movementAllowance=sr35Copy(actor.movementAllowance);
 return result;
}
function sr35InventoryState(actor){
 return (Array.isArray(actor?.inventory)?actor.inventory:[]).map((item,index)=>({
  id:String(item?.id??('legacy:'+index+':'+String(item?.name||''))).slice(0,180),
  name:String(item?.name??item?.label??'').slice(0,180),
  type:String(item?.type??'item').slice(0,60),
  count:Number(item?.count??item?.quantity??1),
  value:Number(item?.value??0),
  charges:item?.charges===undefined?null:Number(item.charges),
  equipped:item?.equipped===true,
  attuned:item?.attuned===true,
  data:sr35Copy(item)
 }));
}
function sr35WorldSnapshot(){
 const root=typeof state==='object'&&state?state:{},campaign=root.campaign||{};
 const actors=[],seen=new Set();
 const add=(actor,kind,index)=>{
  if(!actor||typeof actor!=='object'||seen.has(actor))return;
  seen.add(actor);
  actors.push({id:sr35EntityId(actor,index,kind),kind,
   resources:sr35ResourceState(actor),inventory:sr35InventoryState(actor)});
 };
 add(root.character,'hero',0);
 (campaign.multiplayer?.players||[]).forEach((player,index)=>add(player?.character,'party',index));
 (campaign.companions||[]).forEach((actor,index)=>add(actor,'companion',index));
 (campaign.npcs||[]).forEach((actor,index)=>add(actor,'npc',index));
 (root.combat?.enemies||[]).forEach((actor,index)=>add(actor,'enemy',index));
 const combat=root.combat||null,mp=combat?.mp||null;
 const activeTurn=Array.isArray(mp?.turnOrder)?mp.turnOrder[Number(mp.index)||0]:null;
 const campaignState={
  day:campaign.day??null,clock:campaign.clock??null,
  combatRound:combat?.round??null,
  combatTurnIndex:mp?.index??combat?.turnIndex??null,
  activeCombatActorId:activeTurn?.id??null,
  craftingMaterials:sr35Copy(campaign.crafting?.materials),
  travelFatigue:campaign.travel?.fatigue??null,
  crafting:sr35Copy(campaign.crafting),bastion:sr35Copy(campaign.bastion),
  contentPacks:(campaign.sr35?.contentPacks||[]).map(pack=>({packId:pack.packId,checksum:pack.checksum,recordCount:pack.records?.length||0})),
  clockDay:campaign.sr18?.clock?.day??null,
  clockWatch:campaign.sr18?.clock?.watch??null
 };
 return {actors,campaign:campaignState};
}
function sr35ValueDiff(before,after){
 const a=before&&typeof before==='object'&&!Array.isArray(before)?before:{};
 const b=after&&typeof after==='object'&&!Array.isArray(after)?after:{};
 const changes={};
 for(const key of new Set([...Object.keys(a),...Object.keys(b)])){
  const left=JSON.stringify(a[key]===undefined?null:a[key]),right=JSON.stringify(b[key]===undefined?null:b[key]);
  if(left!==right)changes[key]={before:sr35Copy(a[key]),after:sr35Copy(b[key])};
 }
 return changes;
}
function sr35WorldDiff(before,after){
 const oldActors=new Map((before?.actors||[]).map(actor=>[actor.id,actor]));
 const newActors=new Map((after?.actors||[]).map(actor=>[actor.id,actor]));
 const actors=[];
 for(const id of new Set([...oldActors.keys(),...newActors.keys()])){
  const a=oldActors.get(id)||{kind:newActors.get(id)?.kind||'actor',resources:{},inventory:[]};
  const b=newActors.get(id)||{kind:a.kind,resources:{},inventory:[]};
  const resources=sr35ValueDiff(a.resources,b.resources);
  const inventory=JSON.stringify(a.inventory)!==JSON.stringify(b.inventory)?{before:sr35Copy(a.inventory),after:sr35Copy(b.inventory)}:null;
  if(Object.keys(resources).length||inventory)actors.push({id,kind:b.kind||a.kind,resources,inventory});
 }
 const campaign=sr35ValueDiff(before?.campaign,after?.campaign);
 return actors.length||Object.keys(campaign).length?{actors,campaign}:null;
}
function sr35EnsureLedger(campaign=state?.campaign){
 if(!campaign||typeof campaign!=='object')return null;
 if(campaign.sr35===undefined||campaign.sr35===null){
  campaign.sr35={schema:SR35_LEDGER_SCHEMA,revision:0,nextSequence:1,events:[],archive:[],contentPacks:[],transactionArchive:[]};
 }
 const ledger=campaign.sr35;
 if(!ledger||typeof ledger!=='object'||ledger.schema!==SR35_LEDGER_SCHEMA)return null;
 // transactionArchive was added after the first V35 save shape. Migrate only
 // an absent field; an explicitly malformed value must still fail validation.
 if(ledger.transactionArchive===undefined)ledger.transactionArchive=[];
 if(!Array.isArray(ledger.events)||!Array.isArray(ledger.archive)||!Array.isArray(ledger.contentPacks)||
   !Array.isArray(ledger.transactionArchive)||
   ledger.events.length>SR35_MAX_EVENTS||ledger.archive.length>SR35_MAX_ARCHIVE||ledger.transactionArchive.length>SR35_MAX_ARCHIVE)return null;
 const revision=Number(ledger.revision),next=Number(ledger.nextSequence);
 if(!Number.isSafeInteger(revision)||revision<0||!Number.isSafeInteger(next)||next<1)return null;
 ledger.revision=revision;ledger.nextSequence=Math.max(next,revision+1);
 return ledger;
}
function sr35RulesSnapshot(input={}){
 let profile=null;
 try{
  if(state?.campaign&&typeof sr25EnsureCampaignRules==='function')profile=sr25EnsureCampaignRules(state.campaign);
  else if(typeof SR25_PROFILE_DEFAULTS!=='undefined')profile=SR25_PROFILE_DEFAULTS['dnd-2024-srd-5.2.1'];
 }catch(error){throw new Error('Campaign ruleset provenance is invalid: '+String(error?.message||error));}
 const id=String(profile?.id||'dnd-2024-srd-5.2.1');
 const selected=input?.dcSource?String(input.dcSource):
  (id==='solo-realms-v24-enhanced'?'solo-realms-enhanced-profile':
   (typeof sr25DCSource==='function'?sr25DCSource(input):'2024-typical-or-director'));
 return sr35PlanRulesProvenance({profile,houseRules:profile?.houseRules,
  houseRuleKeys:typeof SR25_HOUSE_RULES!=='undefined'?SR25_HOUSE_RULES:[],
  dcSource:selected,dc:input?.dc??input?.targetNumber??input?.saveDC??null});
}
function sr35AppendEvent(operation,trace,before,after,metadata={}){
 const difference=sr35WorldDiff(before,after);
 if(!difference)return null;
 const ledger=sr35EnsureLedger();
 if(!ledger)throw new Error('V35 domain ledger is malformed; mutation cannot be committed.');
 if(ledger.events.length>=SR35_MAX_EVENTS&&ledger.archive.length>=SR35_MAX_ARCHIVE)
  throw new Error('domain-ledger-capacity-reached: event archive is full; refusing to discard history.');
 const sequence=ledger.nextSequence;
 const rules=sr35RulesSnapshot(metadata);
 const event={
  id:'domain-event:'+sequence,sequence,ledgerRevision:ledger.revision+1,
  operation:String(operation).slice(0,100),operationPath:(trace||[]).slice(0,24).map(x=>String(x).slice(0,100)),
  transactionId:typeof SR33_ACTIVE_TX!=='undefined'&&SR33_ACTIVE_TX?String(SR33_ACTIVE_TX.id||''):null,
  recordedAt:new Date().toISOString(),rules,
  actorChanges:difference.actors,campaignChanges:difference.campaign
 };
 ledger.nextSequence=sequence+1;ledger.revision++;
 ledger.events.push(event);
 if(ledger.events.length>SR35_MAX_EVENTS){
  if(ledger.archive.length>=SR35_MAX_ARCHIVE)throw new Error('domain-ledger-capacity-reached: event archive is full; refusing to discard history.');
  ledger.archive.push(ledger.events.shift());
 }
 return event;
}
function sr35PlanResourceSpend(input={}){
 const current=Number(input.current),amount=Number(input.amount);
 if(!Number.isFinite(current)||current<0)return {ok:false,reason:'invalid-resource-balance'};
 if(!Number.isSafeInteger(amount)||amount<=0||amount>1000000)return {ok:false,reason:'invalid-resource-amount'};
 if(current<amount)return {ok:false,reason:'insufficient-resource',available:current,required:amount};
 return {ok:true,before:current,amount,after:current-amount,resource:String(input.resource||'')};
}
function sr35PlanResourceReset(input={}){
 const rest=String(input.rest||'').toLowerCase(),inCombat=input.inCombat===true;
 if(!Object.prototype.hasOwnProperty.call(SR35_RESET_POLICY,rest))return {ok:false,reason:'unknown-reset-boundary'};
 if((rest==='short'||rest==='long')&&inCombat)return {ok:false,reason:'cannot-rest-during-combat'};
 if((rest==='turn'||rest==='round')&&!inCombat)return {ok:false,reason:'combat-reset-requires-active-combat'};
 return {ok:true,rest,policy:sr35Copy(SR35_RESET_POLICY[rest])};
}
function sr35StackQuantity(item){
 if(!item||typeof item!=='object')return 0;
 const hasCount=Object.prototype.hasOwnProperty.call(item,'count'),hasQuantity=Object.prototype.hasOwnProperty.call(item,'quantity');
 if(!hasCount&&!hasQuantity)return 1;
 const value=Number(hasCount?item.count:item.quantity);
 return Number.isSafeInteger(value)&&value>0?value:0;
}
function sr35CountStackQuantity(item){
 if(!item||typeof item!=='object')return 0;
 if(!Object.prototype.hasOwnProperty.call(item,'count'))return 0;
 const value=Number(item.count);
 return Number.isSafeInteger(value)&&value>0?value:0;
}
function sr35PlanInventoryAdd(input={}){
 const item=input.item;
 if(!item||typeof item!=='object'||Array.isArray(item))return {ok:false,reason:'invalid-item-record'};
 const name=String(item.name??item.label??'').trim(),type=String(item.type??'item').trim();
 if(!name)return {ok:false,reason:'item-name-required'};
 if(!type)return {ok:false,reason:'item-type-required'};
 if(Object.prototype.hasOwnProperty.call(item,'quantity')&&!Object.prototype.hasOwnProperty.call(item,'count'))
  return {ok:false,reason:'inventory-add-requires-count-field'};
 const quantity=sr35CountStackQuantity(item);
 if(!quantity)return {ok:false,reason:'invalid-item-quantity'};
 return {ok:true,name,type,quantity};
}
function sr35PlanMaterialAdd(input={}){
 const name=String(input.name??'').trim(),quantity=Number(input.count??1);
 if(!name)return {ok:false,reason:'material-name-required'};
 if(!Number.isSafeInteger(quantity)||quantity<=0)return {ok:false,reason:'invalid-material-quantity'};
 return {ok:true,name,quantity};
}
function sr35PlanPurchase(input={}){
 const name=String(input.name||''),price=Number(input.price),gold=Number(input.gold);
 if(!Object.prototype.hasOwnProperty.call(SR35_SHOP_CATALOG,name))return {ok:false,reason:'unknown-shop-item'};
 if(!Number.isFinite(price)||price!==SR35_SHOP_CATALOG[name])return {ok:false,reason:'price-mismatch'};
 if(!Number.isFinite(gold)||gold<price)return {ok:false,reason:'insufficient-gold',available:gold,required:price};
 return {ok:true,name,price,goldAfter:gold-price};
}
function sr35PlanInventorySell(input={}){
 const inventory=Array.isArray(input.inventory)?input.inventory:[],index=Number(input.index);
 const item=Number.isInteger(index)&&index>=0?inventory[index]:null;
 if(!item)return {ok:false,reason:'item-not-owned'};
 const quantity=sr35CountStackQuantity(item);
 if(!quantity)return {ok:false,reason:'item-stack-empty-or-invalid'};
 if(item.name===input.weapon||item.name===input.armor)return {ok:false,reason:'equipped-item-cannot-be-sold'};
 const rawBase=Number(input.basePrice),base=Number.isFinite(rawBase)&&rawBase>0?rawBase:10,price=Math.max(1,Math.floor(base/2));
 return {ok:true,index,itemId:String(item.id??item.name??''),quantity:1,price,stackQuantity:quantity};
}
function sr35PlanInventoryEquip(input={}){
 const inventory=Array.isArray(input.inventory)?input.inventory:[],index=Number(input.index),item=Number.isInteger(index)&&index>=0?inventory[index]:null;
 if(!item)return {ok:false,reason:'item-not-owned'};
 if(item.type!=='weapon'&&item.type!=='armor')return {ok:false,reason:'item-not-equippable'};
 if(!sr35StackQuantity(item))return {ok:false,reason:'item-stack-empty-or-invalid'};
 return {ok:true,index,itemId:String(item.id??item.name??''),slot:item.type,selected:String(item.name||'')};
}
function sr35PlanInventoryConsume(input={}){
 const inventory=Array.isArray(input.inventory)?input.inventory:[],index=Number(input.index),item=Number.isInteger(index)&&index>=0?inventory[index]:null;
 if(!item)return {ok:false,reason:'item-not-owned'};
 if(!sr35CountStackQuantity(item))return {ok:false,reason:'item-stack-empty-or-invalid'};
 if(String(item.type||'')!=='potion')return {ok:false,reason:'item-not-consumable'};
 return {ok:true,index,itemId:String(item.id??item.name??''),quantity:1};
}
function sr35PlanSupplyConsume(input={}){
 const inventory=Array.isArray(input.inventory)?input.inventory:[],pattern=input.pattern;
 if(!pattern||typeof pattern.test!=='function')return {ok:false,reason:'invalid-supply-pattern'};
 const index=inventory.findIndex(entry=>{
  const name=String(typeof entry==='string'?entry:entry?.name||entry?.label||'');
  pattern.lastIndex=0;const matched=pattern.test(name);pattern.lastIndex=0;return matched;
 });
 if(index<0)return {ok:false,reason:'supply-not-owned'};
 const item=inventory[index],quantity=typeof item==='object'&&item!==null?sr35StackQuantity(item):1;
 if(!quantity)return {ok:false,reason:'item-stack-empty-or-invalid'};
 return {ok:true,index,itemId:String(item?.id??item?.name??item?.label??item),quantity:1,stackQuantity:quantity};
}
function sr35PlanMaterialComponent(input={}){
 const character=input.character,spell=input.spell||{};
 const cost=typeof sr29MaterialComponentCost==='function'?Number(sr29MaterialComponentCost(spell)):
  typeof sr14MaterialCost==='function'?Number(sr14MaterialCost(spell)):0;
 if(!Number.isFinite(cost))return {ok:false,reason:'invalid-spell-material-cost'};
 if(cost<=0)return {ok:true,required:false,cost:0,consumes:false};
 const inventory=Array.isArray(character?.inventory)?character.inventory:[];
 const index=inventory.findIndex(item=>{
  const type=String(item?.type||'').toLowerCase(),name=String(item?.name||'');
  return (type==='gem'||type==='material'||/diamond|ruby|pearl|ivory/i.test(name))&&
   Number.isFinite(Number(item?.value))&&Number(item.value)>=cost&&sr35StackQuantity(item)>0;
 });
 if(index<0)return {ok:false,reason:'spell-material-component-not-owned',cost};
 const components=[spell?.components,spell?.materialComponent,spell?.material].map(x=>typeof x==='string'?x:Array.isArray(x)?x.join(' '):'').join(' ');
 const descriptions=[spell?.description,spell?.desc].filter(x=>typeof x==='string').join(' ');
 const consumes=/\bconsum(?:e|ed|es|ption)\b/i.test(components)||
  /\b(?:consum(?:e|ed|es|ption).{0,100}(?:diamond|gem|pearl|ruby|ivory|material)|(?:diamond|gem|pearl|ruby|ivory|material).{0,100}consum(?:e|ed|es|ption))\b/i.test(descriptions);
 const item=inventory[index],quantityKey=Object.prototype.hasOwnProperty.call(item,'count')?'count':
  Object.prototype.hasOwnProperty.call(item,'quantity')?'quantity':'count';
 return {ok:true,required:true,cost,index,itemId:String(item.id??item.name??''),quantityKey,consumes};
}
function sr35PlanMaterialSpend(input={}){
 const available=input.available&&typeof input.available==='object'?input.available:{},cost=input.cost&&typeof input.cost==='object'?input.cost:{},after={...available};
 for(const [name,raw] of Object.entries(cost)){
  const amount=Number(raw),balance=Number(available[name]??0);
  if(!Number.isFinite(amount)||amount<0||!Number.isSafeInteger(amount))return {ok:false,reason:'invalid-material-cost:'+name};
  if(amount===0)continue;
  if(!Number.isFinite(balance)||balance<amount)return {ok:false,reason:'insufficient-material:'+name};
  after[name]=balance-amount;
 }
 return {ok:true,before:sr35Copy(available),after,cost:sr35Copy(cost)};
}
function sr35PlanMagicItemAdd(input={}){
 const name=String(input.name||''),item=Array.isArray(SR5_MAGIC_ITEMS)?SR5_MAGIC_ITEMS.find(entry=>entry?.name===name):null;
 return item?{ok:true,name,rarity:String(item.rarity||'')}:{ok:false,reason:'unknown-magic-item'};
}

const SR35_MAX_CONTENT_PACK_BYTES=1048576;
const SR35_UNSAFE_CONTENT_KEYS=new Set([
 '__proto__','prototype','constructor','script','javascript','function','eval','html','code',
 'handler','eventhandler','eventlistener','srcdoc','innerhtml','outerhtml',
 'onabort','onanimationend','onanimationiteration','onanimationstart','onauxclick','onbeforeinput',
 'onbeforeunload','onblur','oncancel','onchange','onclick','onclose','oncontextmenu','oncopy',
 'oncut','ondblclick','ondrag','ondragend','ondragenter','ondragleave','ondragover','ondragstart',
 'ondrop','onerror','onfocus','onfocusin','onfocusout','oninput','oninvalid','onkeydown',
 'onkeypress','onkeyup','onload','onmessage','onmousedown','onmouseenter','onmouseleave',
 'onmousemove','onmouseout','onmouseover','onmouseup','onpaste','onpointercancel','onpointerdown',
 'onpointerenter','onpointerleave','onpointermove','onpointerout','onpointerover','onpointerup',
 'onreset','onresize','onscroll','onselect','onsubmit','ontouchcancel','ontouchend',
 'ontouchmove','ontouchstart','onunload','onwheel'
]);
function sr35SafeContentValue(value,depth=0){
 if(depth>8)return {ok:false,reason:'record-depth-limit'};
 if(value===null||typeof value==='boolean')return {ok:true};
 if(typeof value==='number')return {ok:Number.isFinite(value),reason:'non-finite-number'};
 if(typeof value==='string'){
  if(value.length>20000)return {ok:false,reason:'string-too-long'};
  if(/<\/?[a-z][^>]*>|<!doctype\b|javascript\s*:|vbscript\s*:|data\s*:\s*text\/html/i.test(value))
   return {ok:false,reason:'html-or-script-content-not-supported'};
  return {ok:true};
 }
 if(Array.isArray(value)){
  if(value.length>5000)return {ok:false,reason:'array-too-large'};
  for(const item of value){const result=sr35SafeContentValue(item,depth+1);if(!result.ok)return result;}
  return {ok:true};
 }
 if(!value||typeof value!=='object'||Object.prototype.toString.call(value)!=='[object Object]')
  return {ok:false,reason:'record-must-be-plain-data'};
 const prototype=Object.getPrototypeOf(value);
 if(prototype!==null&&Object.prototype.toString.call(prototype)!=='[object Object]')
  return {ok:false,reason:'record-must-be-plain-data'};
 if(typeof Object.getOwnPropertySymbols==='function'&&Object.getOwnPropertySymbols(value).length)
  return {ok:false,reason:'symbol-fields-not-supported'};
 const keys=Object.keys(value);
 if(keys.length>200)return {ok:false,reason:'record-too-many-fields'};
 for(const key of keys){
  if(SR35_UNSAFE_CONTENT_KEYS.has(key.toLowerCase()))
   return {ok:false,reason:'executable-or-unsafe-field:'+key};
  const descriptor=Object.getOwnPropertyDescriptor(value,key);
  if(!descriptor||!Object.prototype.hasOwnProperty.call(descriptor,'value'))
   return {ok:false,reason:'accessor-fields-not-supported:'+key};
  const result=sr35SafeContentValue(descriptor.value,depth+1);if(!result.ok)return result;
 }
 return {ok:true};
}
function sr35ValidateContentPack(input={}){
 if(!input||typeof input!=='object'||Array.isArray(input))return {ok:false,reason:'pack-must-be-an-object'};
 const safeInput=sr35SafeContentValue(input);
 if(!safeInput.ok)return {ok:false,reason:'pack:'+safeInput.reason};
 if(input.schema!==undefined&&input.schema!=='solo-realms-content-pack-v1')
  return {ok:false,reason:'unsupported-content-pack-schema'};
 const allowedKeys=new Set(['schema','packId','distributionClass','sourceName','sourceVersion','license',
  'attribution','sourceUrl','contentType','permissionAttested','executable','code','script','checksum','records']);
 for(const key of Object.keys(input))if(!allowedKeys.has(key))
  return {ok:false,reason:'unsupported-pack-field:'+key};
 const distributionClass=String(input.distributionClass||'');
 if(!['original','srd-derived','third-party-open','user-imported','reference-only'].includes(distributionClass))
  return {ok:false,reason:'invalid-distribution-class'};
 const required=['packId','sourceName','sourceVersion','license','attribution','contentType'];
 for(const key of required)if(typeof input[key]!=='string'||!input[key].trim()||input[key].length>300)
  return {ok:false,reason:'missing-or-invalid-'+key};
 if(!/^[a-z0-9][a-z0-9._-]{1,79}$/i.test(input.packId))return {ok:false,reason:'invalid-pack-id'};
 if(!['monster','spell','item','feat','class','subclass','condition','encounter','reference'].includes(String(input.contentType)))
  return {ok:false,reason:'unsupported-content-type'};
 if(!Array.isArray(input.records)||input.records.length<1||input.records.length>1000)
  return {ok:false,reason:'record-count-out-of-range'};
 if(distributionClass==='srd-derived'&&String(input.license)!=='CC-BY-4.0')
  return {ok:false,reason:'srd-content-must-retain-cc-by-4.0'};
 if(distributionClass==='third-party-open'&&
   !['CC-BY-4.0','CC0-1.0','MIT','Apache-2.0','BSD-3-Clause','GPL-3.0-only','OFL-1.1'].includes(String(input.license)))
  return {ok:false,reason:'third-party-open-license-must-be-recognized'};
 if(distributionClass==='user-imported'&&input.permissionAttested!==true)
  return {ok:false,reason:'user-import-requires-rights-attestation'};
 if(input.executable===true||input.code!==undefined||input.script!==undefined)
  return {ok:false,reason:'executable-content-is-not-supported'};
 if(input.checksum!==undefined&&input.checksum!==''&&
   (typeof input.checksum!=='string'||!/^sha256:[0-9a-f]{64}$/i.test(input.checksum)))
  return {ok:false,reason:'invalid-content-checksum-format'};
 const sourceUrl=typeof input.sourceUrl==='string'?input.sourceUrl.trim():'';
 const externalSourceRequired=distributionClass!=='original'&&distributionClass!=='reference-only';
 if(externalSourceRequired&&!sourceUrl)return {ok:false,reason:'external-source-requires-https-url'};
 if(sourceUrl){
  let parsed;
  try{parsed=new URL(sourceUrl);}catch(error){return {ok:false,reason:'source-url-must-be-valid-https'};}
  if(parsed.protocol!=='https:'||!parsed.hostname||parsed.username||parsed.password)
   return {ok:false,reason:'source-url-must-be-valid-https'};
 }
 const recordIds=new Set();
 for(let i=0;i<input.records.length;i++){
  const record=input.records[i];
  if(!record||typeof record!=='object'||Array.isArray(record)||
     typeof record.id!=='string'||!record.id.trim()||record.id.length>120||
     typeof record.name!=='string'||!record.name.trim()||record.name.length>300)
   return {ok:false,reason:'record-'+i+'-requires-bounded-id-and-name'};
  const key=record.id.trim().toLowerCase();
  if(recordIds.has(key))return {ok:false,reason:'duplicate-record-id:'+record.id};
  recordIds.add(key);
  const safe=sr35SafeContentValue(record);
  if(!safe.ok)return {ok:false,reason:'record-'+i+':'+safe.reason};
 }
 const normalized={
  schema:'solo-realms-content-pack-v1',packId:String(input.packId),distributionClass,
  sourceName:String(input.sourceName).trim(),sourceVersion:String(input.sourceVersion).trim(),
  license:String(input.license).trim(),attribution:String(input.attribution).trim(),
  sourceUrl,contentType:String(input.contentType),permissionAttested:input.permissionAttested===true,
  executable:false,records:sr35Copy(input.records)
 };
 let serialized;
 try{serialized=sr35Stable(normalized);}catch(error){return {ok:false,reason:'content-pack-serialization-failed'};}
 let byteLength;
 try{byteLength=new TextEncoder().encode(serialized).byteLength;}
 catch(error){return {ok:false,reason:'secure-text-encoding-unavailable'};}
 if(byteLength>SR35_MAX_CONTENT_PACK_BYTES)
  return {ok:false,reason:'content-pack-too-large',maxBytes:SR35_MAX_CONTENT_PACK_BYTES,actualBytes:byteLength};
 return {ok:true,normalized,byteLength};
}
async function sr35HashContentPack(pack){
 if(typeof crypto==='undefined'||!crypto?.subtle||typeof TextEncoder==='undefined')
  throw new Error('Secure SHA-256 is unavailable in this browser.');
 const safe=sr35SafeContentValue(pack);
 if(!safe.ok)throw new Error('Unsafe content pack: '+safe.reason);
 const bytes=new TextEncoder().encode(sr35Stable(pack));
 if(bytes.byteLength>SR35_MAX_CONTENT_PACK_BYTES)throw new Error('content-pack-too-large');
 const digest=await crypto.subtle.digest('SHA-256',bytes);
 return 'sha256:'+Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
}
async function sr35ImportContentPack(input){
 const validation=sr35ValidateContentPack(input);
 if(!validation.ok)return {status:'rejected',reason:validation.reason};
 let checksum;
 try{checksum=await sr35HashContentPack(validation.normalized);}
 catch(error){return {status:'rejected',reason:String(error?.message||error)};}
 const supplied=String(input.checksum||'').toLowerCase();
 if(supplied&&supplied!==checksum)return {status:'rejected',reason:'content-checksum-mismatch',expected:checksum};
 const pack={...validation.normalized,checksum,importedAt:new Date().toISOString()};
 if(!state?.campaign)return {status:'rejected',reason:'campaign-required'};
 let tx;
 try{
  tx=sr33RunLegacy('custom',{actor:state.character,entryPoint:'v35.content.import',
   summary:'Import validated data-only content pack',
   payload:{domain:'content.import',packId:pack.packId,distributionClass:pack.distributionClass,
    sourceName:pack.sourceName,sourceVersion:pack.sourceVersion,license:pack.license,checksum:pack.checksum,
    recordCount:pack.records.length,executable:false},
   ruleRef:'content-provenance-v1'},()=>{
    const ledger=sr35EnsureLedger(state.campaign);
    if(!ledger)throw new Error('domain-ledger-invalid');
    if(ledger.contentPacks.some(item=>item.packId===pack.packId))throw new Error('duplicate-content-pack-id');
    ledger.contentPacks.push(sr35Copy(pack));
    return {packId:pack.packId,checksum:pack.checksum,recordCount:pack.records.length,executable:false};
   });
 }catch(error){
  return {status:'rejected',reason:String(error?.message||error)};
 }
 if(tx.status==='committed'||tx.status==='nested')
  return {status:tx.status,result:tx.result,checksum};
 return {status:'rejected',reason:tx.reason||tx.errors?.[0]||'content-import-not-committed'};
}
function sr35PlanContentImport(input){
 const validated=sr35ValidateContentPack(input);
 return validated.ok?{ok:true,pack:validated.normalized,byteLength:validated.byteLength}:validated;
}

function sr35AuthorizationDecision(player,message,campaign=state?.campaign){
 const mp=campaign?.multiplayer;
 if(!mp?.active||!Array.isArray(mp.players))return {ok:false,reason:'multiplayer-session-inactive'};
 if(!player||typeof player.id!=='string'||!player.id)return {ok:false,reason:'connection-actor-required'};
 const owner=mp.players.find(candidate=>candidate?.id===player.id&&candidate.connected===true);
 if(!owner||owner!==player)return {ok:false,reason:'connection-does-not-own-actor'};
 if(!message||typeof message!=='object'||Array.isArray(message))return {ok:false,reason:'invalid-command-envelope'};
 if(!(SR12?.sessions instanceof Map))return {ok:false,reason:'session-authority-unavailable'};
 const expected=SR12.sessions.get(player.id);
 if(!expected||message.session!==expected)return {ok:false,reason:'session-capability-mismatch'};
 const host=String(mp.hostPeerId||'')===player.id||String(player.role||'')==='Host';
 const hostOnly=new Set(['AI_ACTION','AI_SETTINGS','AI_SETTING','AI_CHAT_CLEAR','AI_PRESET']);
 if(hostOnly.has(String(message.type||''))&&!host)return {ok:false,reason:'host-permission-required'};
 const allowed=new Set(['CHAT','COMBAT','PLAYER_ACTION','CHOICE','CUSTOM','WORLD','V7_ACTION','V5_ACTION','AI_ACTION','AI_CHAT','AI_CHAT_CLEAR','AI_SETTINGS','AI_SETTING','AI_PRESET']);
 if(!allowed.has(String(message.type||'')))return {ok:false,reason:'message-type-not-authorized'};
 if(message.type==='PLAYER_ACTION'){
  const action=String(message.action||''),value=message.value;
  if(['equip','use-item','sell-item'].includes(action)){
   const index=Number(value),inventory=player.character?.inventory||[];
   if(!Number.isInteger(index)||index<0||index>=inventory.length||!inventory[index])return {ok:false,reason:'inventory-index-not-owned'};
   const item=inventory[index];
   if(action==='equip'&&!['weapon','armor'].includes(String(item.type)))return {ok:false,reason:'item-not-equippable'};
   if(action==='use-item'&&(String(item.type)!=='potion'||Number(item.count??1)<1))return {ok:false,reason:'item-not-consumable'};
   if(action==='sell-item'&&(Number(item.count??1)<1||item.name===player.character.weapon||item.name===player.character.armor))return {ok:false,reason:'item-cannot-be-sold'};
  }
  if(action==='buy'){
   const plan=sr35PlanPurchase({name:value,price:message.price,gold:player.character?.gold});
   if(!plan.ok)return {ok:false,reason:plan.reason};
  }
 }
 if(message.type==='V7_ACTION'&&String(message.action||'')==='craft'&&
    !(Array.isArray(SR7_RECIPES)&&SR7_RECIPES.some(recipe=>recipe.id===message.data?.id)))return {ok:false,reason:'recipe-not-available'};
 return {ok:true,actorId:player.id,role:host?'Host':'Adventurer'};
}
function sr35PlanRulesProvenance(input={}){
 const profile=input.profile&&typeof input.profile==='object'?input.profile:{};
 const rulesetId=String(profile.id||'dnd-2024-srd-5.2.1');
 const strict=rulesetId==='dnd-2024-srd-5.2.1';
 const houseRules={};
 const keys=Array.isArray(input.houseRuleKeys)?input.houseRuleKeys:[];
 for(const key of keys)houseRules[String(key)]=!strict&&input.houseRules?.[key]===true;
 return {rulesetId,sourceVersion:String(profile.sourceVersion||'5.2.1'),
  profileSchema:String(profile.schema||'solo-realms-campaign-rules-v1'),
  dcSource:String(input.dcSource||'2024-typical-or-director'),
  dc:input.dc??null,houseRules};
}
/* Pure combat handlers return typed plans only. They do not resolve live actors,
 * roll dice, apply effects, or touch the transaction ledger.
 */
function sr35PureAttackHandler(input={}){
 const actor=input.actor&&typeof input.actor==='object'?input.actor:{};
 const target=input.target&&typeof input.target==='object'?input.target:{};
 const payload=input.payload&&typeof input.payload==='object'?input.payload:{};
 const rejected=reason=>({ok:false,type:'attack.resolve',reason,effectsApplied:false});
 if(!target.id)return rejected('target-required');
 if(target.dead===true||Number(target.hp??1)<=0)return rejected('target-not-living');
 const action=String(payload.actionCost||'action');
 const spentKey=action==='bonusAction'?'bonusActionSpent':action==='reaction'?'reactionSpent':'actionSpent';
 if(payload.ignoreActionCost!==true&&actor[spentKey]===true)return rejected('action-cost-unavailable');
 const distance=Number(payload.distanceFt),range=Number(payload.rangeFt);
 if(Number.isFinite(distance)&&Number.isFinite(range)&&distance>range)return rejected('target-out-of-range');
 return {ok:true,type:'attack.resolve',plan:{
  actorId:String(actor.id||''),targetId:String(target.id),actionCost:action,
  rangeChecked:Number.isFinite(distance)&&Number.isFinite(range),
  distanceFt:Number.isFinite(distance)?distance:null,rangeFt:Number.isFinite(range)?range:null
 },effectsApplied:false};
}
function sr35PureSpellHandler(input={}){
 const actor=input.actor&&typeof input.actor==='object'?input.actor:{};
 const target=input.target&&typeof input.target==='object'?input.target:{};
 const payload=input.payload&&typeof input.payload==='object'?input.payload:{};
 const rejected=reason=>({ok:false,type:'spell.cast',reason,effectsApplied:false});
 if(payload.known!==true||payload.classAccess===false)return rejected('spell-not-accessible');
 const action=String(payload.actionCost||'action');
 const spentKey=action==='bonusAction'?'bonusActionSpent':action==='reaction'?'reactionSpent':'actionSpent';
 if(payload.ignoreActionCost!==true&&actor[spentKey]===true)return rejected('action-cost-unavailable');
 const level=Math.max(0,Number(payload.spellLevel)||0),slot=Number(payload.slotLevel);
 if(level>0&&(!Number.isFinite(slot)||slot<level||Number(payload.availableSlots)<1))return rejected('spell-slot-unavailable');
 if(payload.materialCost>0&&Number(payload.materialValue)<Number(payload.materialCost))return rejected('material-component-unavailable');
 if(payload.targetRequired===true&&!target.id)return rejected('spell-target-required');
 if(Number.isFinite(Number(payload.distanceFt))&&Number.isFinite(Number(payload.rangeFt))&&Number(payload.distanceFt)>Number(payload.rangeFt))return rejected('spell-target-out-of-range');
 return {ok:true,type:'spell.cast',plan:{
  spellId:String(payload.spellId||payload.spell?.id||''),slotLevel:level>0?slot:0,actionCost:action
 },effectsApplied:false};
}
function sr35PureDamageHandler(input={}){
 const target=input.target&&typeof input.target==='object'?input.target:{};
 const payload=input.payload&&typeof input.payload==='object'?input.payload:{};
 const rejected=reason=>({ok:false,type:'damage.apply',reason,effectsApplied:false});
 const amount=Number(payload.amount),damageType=String(payload.damageType||'').toLowerCase();
 const damageTypes=new Set(['acid','bludgeoning','cold','fire','force','lightning','necrotic','piercing','poison','psychic','radiant','slashing','thunder']);
 if(!target.id)return rejected('damage-target-required');
 if(!Number.isFinite(amount)||amount<0)return rejected('invalid-damage-amount');
 if(!damageTypes.has(damageType))return rejected('unrecognized-damage-type');
 return {ok:true,type:'damage.apply',plan:{targetId:String(target.id),amount,damageType},effectsApplied:false};
}
function sr35PureHealingHandler(input={}){
 const target=input.target&&typeof input.target==='object'?input.target:{};
 const payload=input.payload&&typeof input.payload==='object'?input.payload:{};
 const rejected=reason=>({ok:false,type:'healing.apply',reason,effectsApplied:false});
 const amount=Number(payload.amount);
 if(!target.id)return rejected('healing-target-required');
 if(target.dead===true||target.mpDead===true)return rejected('dead-target-cannot-be-healed');
 if(!Number.isFinite(amount)||amount<=0)return rejected('invalid-healing-amount');
 return {ok:true,type:'healing.apply',plan:{targetId:String(target.id),amount},effectsApplied:false};
}
function sr35PureDeathSaveHandler(input={}){
 const actor=input.actor&&typeof input.actor==='object'?input.actor:{};
 const payload=input.payload&&typeof input.payload==='object'?input.payload:{};
 const rejected=reason=>({ok:false,type:'death_save.resolve',reason,effectsApplied:false});
 if(!payload.inCombat||Number(actor.hp)>0||actor.mpDead===true||actor.mpStable===true)return rejected('actor-not-eligible-for-death-save');
 return {ok:true,type:'death_save.resolve',plan:{
  actorId:String(actor.id||''),successes:Number(actor.deathSuccess)||0,failures:Number(actor.deathFailure)||0
 },effectsApplied:false};
}
function sr35PureMovementHandler(input={}){
 const actor=input.actor&&typeof input.actor==='object'?input.actor:{};
 const payload=input.payload&&typeof input.payload==='object'?input.payload:{};
 const rejected=reason=>({ok:false,type:'movement.apply',reason,effectsApplied:false});
 const distance=Number(payload.distanceFt),remaining=Number(payload.remainingMovementFt);
 if(!Number.isFinite(distance)||distance<0||!Number.isFinite(remaining)||remaining<0)return rejected('invalid-movement-budget');
 if(distance>remaining)return rejected('movement-budget-exceeded');
 return {ok:true,type:'movement.apply',plan:{
  actorId:String(actor.id||''),distanceFt:distance,remainingMovementFt:remaining
 },effectsApplied:false};
}

function sr35PlanDomainCommand(input={}){
 const type=String(input.type||''),actor=input.actor&&typeof input.actor==='object'?input.actor:{};
 const target=input.target&&typeof input.target==='object'?input.target:{};
 const payload=input.payload&&typeof input.payload==='object'?input.payload:{};
 const rejected=reason=>({ok:false,type,reason,effectsApplied:false});
 const accepted=plan=>({ok:true,type,plan:sr35Copy(plan),effectsApplied:false});
 if(type==='resource.spend'){
  const plan=sr35PlanResourceSpend({current:payload.current,amount:payload.amount,resource:payload.resource});
  return plan.ok?accepted(plan):rejected(plan.reason);
 }
 if(type==='inventory.purchase'){
  const plan=sr35PlanPurchase({name:payload.name,price:payload.price,gold:actor.gold});
  return plan.ok?accepted(plan):rejected(plan.reason);
 }
 if(type==='inventory.sell'){
  const plan=sr35PlanInventorySell({inventory:actor.inventory,index:payload.index,weapon:actor.weapon,armor:actor.armor,basePrice:payload.basePrice});
  return plan.ok?accepted(plan):rejected(plan.reason);
 }
 if(type==='inventory.equip'){
  const plan=sr35PlanInventoryEquip({inventory:actor.inventory,index:payload.index});
  return plan.ok?accepted(plan):rejected(plan.reason);
 }
 if(type==='item.consume'){
  const plan=sr35PlanInventoryConsume({inventory:actor.inventory,index:payload.index});
  return plan.ok?accepted(plan):rejected(plan.reason);
 }
 if(type==='materials.spend'){
  const plan=sr35PlanMaterialSpend({available:payload.available,cost:payload.cost});
  return plan.ok?accepted(plan):rejected(plan.reason);
 }
 if(type==='rest.complete'){
  const plan=sr35PlanResourceReset({rest:payload.rest,inCombat:payload.inCombat===true});
  return plan.ok?accepted(plan):rejected(plan.reason);
 }
 if(type==='attack.resolve')return sr35PureAttackHandler({actor,target,payload});
 if(type==='spell.cast')return sr35PureSpellHandler({actor,target,payload});
 if(type==='damage.apply')return sr35PureDamageHandler({target,payload});
 if(type==='healing.apply')return sr35PureHealingHandler({target,payload});
 if(type==='death_save.resolve')return sr35PureDeathSaveHandler({actor,payload});
 if(type==='movement.apply')return sr35PureMovementHandler({actor,payload});
 if(type==='content.import'){
  const plan=sr35PlanContentImport(payload.pack||{});
  return plan.ok?accepted({pack:plan.pack}):rejected(plan.reason);
 }
 return rejected('unsupported-domain-command');
}
function sr35EvaluateAuthorization(input={}){
 const player=input.player,players=Array.isArray(input.players)?input.players:[];
 const message=input.message,expected=String(input.expectedSession||'');
 if(!input.multiplayerActive)return {ok:false,reason:'multiplayer-session-inactive'};
 if(!player||typeof player.id!=='string'||!player.id)return {ok:false,reason:'connection-actor-required'};
 const owner=players.find(candidate=>candidate?.id===player.id&&candidate.connected===true);
 if(!owner||owner!==player)return {ok:false,reason:'connection-does-not-own-actor'};
 if(!message||typeof message!=='object'||Array.isArray(message))return {ok:false,reason:'invalid-command-envelope'};
 if(!expected||message.session!==expected)return {ok:false,reason:'session-capability-mismatch'};
 const host=String(input.hostPeerId||'')===player.id||String(player.role||'')==='Host';
 const hostOnly=new Set(['AI_ACTION','AI_SETTINGS','AI_SETTING','AI_CHAT_CLEAR','AI_PRESET']);
 if(hostOnly.has(String(message.type||''))&&!host)return {ok:false,reason:'host-permission-required'};
 const allowed=new Set(['CHAT','COMBAT','PLAYER_ACTION','CHOICE','CUSTOM','WORLD','V7_ACTION','V5_ACTION','AI_ACTION','AI_CHAT','AI_CHAT_CLEAR','AI_SETTINGS','AI_SETTING','AI_PRESET']);
 if(!allowed.has(String(message.type||'')))return {ok:false,reason:'message-type-not-authorized'};
 if(message.type==='PLAYER_ACTION'){
  const action=String(message.action||''),value=message.value;
  if(['equip','use-item','sell-item'].includes(action)){
   const index=Number(value),inventory=player.character?.inventory||[];
   if(!Number.isInteger(index)||index<0||index>=inventory.length||!inventory[index])return {ok:false,reason:'inventory-index-not-owned'};
   const item=inventory[index];
   if(action==='equip'&&!['weapon','armor'].includes(String(item.type)))return {ok:false,reason:'item-not-equippable'};
   if(action==='use-item'&&(String(item.type)!=='potion'||Number(item.count??1)<1))return {ok:false,reason:'item-not-consumable'};
   if(action==='sell-item'&&(Number(item.count??1)<1||item.name===player.character.weapon||item.name===player.character.armor))return {ok:false,reason:'item-cannot-be-sold'};
  }
  if(action==='buy'){
   const plan=sr35PlanPurchase({name:value,price:message.price,gold:player.character?.gold});
   if(!plan.ok)return {ok:false,reason:plan.reason};
  }
  if(action==='craft'){
   const recipe=(Array.isArray(input.recipes)?input.recipes:[]).find(item=>item.id===value);
   if(!recipe)return {ok:false,reason:'recipe-not-available'};
   const plan=sr35PlanMaterialSpend({available:player.character?.materials,cost:recipe.cost||{}});
   if(!plan.ok)return {ok:false,reason:plan.reason};
  }
 }
 if(message.type==='V7_ACTION'&&String(message.action||'')==='craft'&&
    !(Array.isArray(input.recipes)?input.recipes:[]).some(recipe=>recipe.id===message.data?.id))return {ok:false,reason:'recipe-not-available'};
 return {ok:true,actorId:player.id,role:host?'Host':'Adventurer'};
}
function sr35AuthorizationDecision(player,message,campaign=state?.campaign){
 const mp=campaign?.multiplayer;
 if(!(SR12?.sessions instanceof Map))return {ok:false,reason:'session-authority-unavailable'};
 return sr35EvaluateAuthorization({player,players:mp?.players,multiplayerActive:mp?.active===true,
  message,expectedSession:SR12.sessions.get(player?.id),hostPeerId:mp?.hostPeerId,
  recipes:typeof SR_RECIPES!=='undefined'?SR_RECIPES:[]});
}
function sr35NotifyAuthorizationFailure(player,reason){
 const conn=SR4?.conns?.get?.(player?.id);
 try{if(conn?.open)conn.send({type:'NOTICE',text:'Action denied: '+String(reason||'not authorized').slice(0,120)});}catch(error){}
}
function sr35CompactTransactions(){
 const ledger=typeof sr33CurrentLedger==='function'?sr33CurrentLedger():null;
 if(!ledger||!Array.isArray(ledger.transactions)||!Array.isArray(ledger.events))return false;
 if(ledger.transactions.length<4500&&ledger.events.length<4500)return false;
 const count=Math.max(0,ledger.transactions.length-2500);if(!count)return false;
 const archive=sr35EnsureLedger()?.transactionArchive;if(!Array.isArray(archive))throw new Error('V35 transaction archive is unavailable.');
 // Never evict idempotency tombstones. When the archive is full, leave the active
 // V33 journal intact; V33 will stop accepting writes at its configured capacity.
 if(archive.length+count>SR35_MAX_ARCHIVE)return false;
 const removed=ledger.transactions.splice(0,count),ids=new Set(removed.map(tx=>String(tx.id||'')));
 const removedEvents=ledger.events.filter(event=>ids.has(String(event.transactionId||'')));
 ledger.events=ledger.events.filter(event=>!ids.has(String(event.transactionId||'')));
 for(const tx of removed){
  const event=removedEvents.find(item=>String(item.transactionId||'')===String(tx.id||''))||null;
  archive.push({id:String(tx.id||''),actionId:String(tx.actionId||''),idempotencyKey:String(tx.idempotencyKey||''),
   fingerprint:String(tx.fingerprint||''),revision:Number(tx.revision)||0,commandTypes:sr35Copy(tx.commandTypes||[]),event:sr35Copy(event)});
 }
 return true;
}
function sr35InstallTransactionCompaction(){
 if(typeof sr33NormalizeRequest!=='function')return;
 const prior=sr33NormalizeRequest;
 sr33NormalizeRequest=function(request,ledger){
  const normalized=prior(request,ledger);
  const archive=sr35EnsureLedger()?.transactionArchive||[];
  if(archive.some(item=>item.idempotencyKey&&item.idempotencyKey===normalized.idempotencyKey))throw new Error('idempotency-key-already-archived');
  return normalized;
 };
}
function sr35WrapMutation(original,operation,actorResolver,validator,details){
 if(typeof original!=='function')return original;
 return function(...args){
  // Legacy count-decrement handlers require a canonical count field. Normalize
  // new unit items at the single trusted inventory-add boundary.
  if(operation==='inventory.add'&&args[0]&&typeof args[0]==='object'&&
    !Object.prototype.hasOwnProperty.call(args[0],'count')&&
    !Object.prototype.hasOwnProperty.call(args[0],'quantity'))
   args[0]={...args[0],count:1};
  const actor=typeof actorResolver==='function'?actorResolver(args):state?.character;
  // A missing optional supply is a compatibility no-op inside an outer action.
  // Let the V34 wrapper record its nested legacy.invoke command instead of
  // rejecting early at the V35 inventory precondition boundary.
  if(operation==='item.supply.consume'&&typeof SR33_ACTIVE_TX!=='undefined'&&SR33_ACTIVE_TX){
   const supply=sr35PlanSupplyConsume({inventory:actor?.inventory,pattern:args[0]});
   if(supply?.reason==='supply-not-owned')return original.apply(this,args);
  }
  let validation={ok:true};
  try{if(typeof validator==='function')validation=validator(args,actor)||{ok:true};}
  catch(error){validation={ok:false,reason:String(error?.message||error)};}
  if(validation===false)validation={ok:false,reason:'domain-precondition-failed'};
  if(validation.ok===false){if(typeof toast==='function')toast('Action not applied: '+String(validation.reason||'invalid precondition'));return false;}
  if(operation==='spell.material.consume'&&args?.[2]?.consume===false)return original.apply(this,args);
  if(SR35_OBSERVER_DEPTH>0){
   if(SR35_OBSERVER_TRACE)SR35_OBSERVER_TRACE.push(operation);
   return original.apply(this,args);
  }
  if(!state?.campaign||typeof sr33RunLegacy!=='function')return original.apply(this,args);
  sr35CompactTransactions();
  const before=sr35WorldSnapshot(),trace=[operation];
  const payload=typeof details==='function'?details(args,actor,validation):{};
  let executedResult;
  const execute=()=>{
   SR35_OBSERVER_DEPTH=1;SR35_OBSERVER_TRACE=trace;
   try{
    const result=original.apply(this,args);
    executedResult=result;
    const after=sr35WorldSnapshot();
    sr35AppendEvent(operation,trace,before,after,{dcSource:payload?.dcSource,dc:payload?.dc});
    return result;
   }finally{SR35_OBSERVER_DEPTH=0;SR35_OBSERVER_TRACE=null;}
  };
  let tx;
  try{
   tx=sr33RunLegacy('custom',{actor,entryPoint:'v35.'+operation,summary:operation,
    payload:{domain:'v35',operation,...(payload||{})},
    ruleRef:'solo-realms-v35/'+operation},execute);
  }catch(error){
   const reason=String(error?.message||error);
   if(reason.startsWith('Nested command rejected: ')){
    const nestedErrors=reason.slice('Nested command rejected: '.length).split(', ').filter(Boolean);
    try{globalThis.__SR35_LAST_REJECTION={operation,reason:nestedErrors.join(','),errors:nestedErrors,actorId:sr35EntityId(actor)};}catch(ignore){}
    let rejectionMessage='Action was not applied: '+nestedErrors.join(', ');
    if(nestedErrors.includes('target-out-of-range')){
     const weaponRange=typeof sr34WeaponRange==='function'?Number(sr34WeaponRange(actor)):NaN;
     if(Number.isFinite(weaponRange)&&weaponRange>0)
      rejectionMessage='Target is out of range; your weapon reaches '+weaponRange+' ft.';
    }
    if(typeof toast==='function')toast(rejectionMessage);
    return false;
   }
   if(/^(?:domain-ledger-capacity-reached|transaction-ledger-capacity-reached)/.test(reason)){
    try{globalThis.__SR35_LAST_REJECTION={operation,reason,errors:[reason],actorId:sr35EntityId(actor)};}catch(ignore){}
    if(typeof toast==='function')toast('Action was not applied: '+reason);
    return false;
   }
   throw error;
  }
  if(tx.status==='committed'||tx.status==='nested')return tx.result;
  // A no-op transaction is not a rejected action. Preserve the wrapped
  // function's original return contract (often a useful reconciliation/status
  // object) rather than converting it to false and poisoning its caller.
  if(tx.status==='aborted'&&tx.reason==='no-state-change')return executedResult;
  try{globalThis.__SR35_LAST_REJECTION={operation,reason:String(tx.reason||''),errors:sr35Copy(tx.errors||[]),actorId:sr35EntityId(actor)};}catch(error){}
  if(typeof toast==='function')toast('Action was not applied: '+String(tx.reason||tx.errors?.[0]||'transaction rejected'));
  return false;
 };
}
function sr35ResourcePlanForSpend(args,actor){
 const klass=String(args[1]||''),key=String(args[2]||''),amount=Number(args[3]??1);
 const balance=Number(actor?.resourcesByClass?.[klass]?.[key]);
 return sr35PlanResourceSpend({current:balance,amount,resource:klass+'.'+key});
}
function sr35Wrap(name,operation,validator,details,actorResolver){
 const resolver=actorResolver||((args)=>args?.[0]?.character||args?.[0]||state?.character);
 if(name==='longRest'||name==='shortRest'){
  validator=()=>sr35PlanResourceReset({rest:name==='longRest'?'long':'short',inCombat:!!state?.combat});
 }else if(name==='sr134RefreshResources'||name==='sr15RefreshOne'){
  // Resource reset helpers are domain services. Combat/rest eligibility belongs
  // to the user-facing shortRest/longRest command, not this lower-level API.
  validator=null;
 }
 if(name==='buy'&&typeof buy==='function')buy=sr35WrapMutation(buy,operation,()=>state?.character,(args,actor)=>sr35PlanPurchase({name:args[0],price:args[1],gold:actor?.gold}),details);
 else if(name==='addItem'&&typeof addItem==='function')addItem=sr35WrapMutation(addItem,operation,()=>state?.character,args=>sr35PlanInventoryAdd({item:args[0]}),details);
 else if(name==='srAddMaterial'&&typeof srAddMaterial==='function')srAddMaterial=sr35WrapMutation(srAddMaterial,operation,()=>state?.character,args=>sr35PlanMaterialAdd({name:args[0],count:args[1]}),details);
 else if(name==='sr5AddMagicItem'&&typeof sr5AddMagicItem==='function')sr5AddMagicItem=sr35WrapMutation(sr5AddMagicItem,operation,()=>state?.character,args=>sr35PlanMagicItemAdd({name:args[0]}),details);
 else if(name==='sr20AddSupply'&&typeof sr20AddSupply==='function')sr20AddSupply=sr35WrapMutation(sr20AddSupply,operation,()=>state?.character,args=>sr35PlanInventoryAdd({item:{name:args[0],type:'supply',count:1}}),details);
 else if(name==='sr20ConsumeSupply'&&typeof sr20ConsumeSupply==='function')sr20ConsumeSupply=sr35WrapMutation(sr20ConsumeSupply,operation,()=>state?.character,(args,actor)=>sr35PlanSupplyConsume({inventory:actor?.inventory,pattern:args[0]}),details);
 else if(name==='usePotion'&&typeof usePotion==='function')usePotion=sr35WrapMutation(usePotion,operation,()=>state?.character,(args,actor)=>{
  const index=(actor?.inventory||[]).findIndex(item=>item?.type==='potion'&&item?.healing);
  return sr35PlanInventoryConsume({inventory:actor?.inventory,index});
 },details);
 else if(name==='sr12Potion'&&typeof sr12Potion==='function')sr12Potion=sr35WrapMutation(sr12Potion,operation,args=>args?.[0]?.character||state?.character,(args,actor)=>{
  if(actor?.actionSpent)return {ok:false,reason:'action-already-spent'};
  const index=(actor?.inventory||[]).findIndex(item=>item?.type==='potion'&&item?.healing&&sr35StackQuantity(item)>0);
  return sr35PlanInventoryConsume({inventory:actor?.inventory,index});
 },details);
 else if(name==='srUseBomb'&&typeof srUseBomb==='function')srUseBomb=sr35WrapMutation(srUseBomb,operation,()=>state?.character,(args,actor)=>{
  if(!state?.combat)return {ok:false,reason:'bomb-requires-combat'};
  const index=(actor?.inventory||[]).findIndex(item=>item?.name==='Fire flask'&&sr35CountStackQuantity(item)>0);
  const item=(actor?.inventory||[])[index];
  return index>=0?{ok:true,index,itemId:String(item?.id??item?.name),quantity:1}:{ok:false,reason:'fire-flask-not-owned'};
 },details);
 else if(name==='equip'&&typeof equip==='function')equip=sr35WrapMutation(equip,operation,()=>state?.character,(args,actor)=>sr35PlanInventoryEquip({inventory:actor?.inventory,index:args[0]}),details);
 else if(name==='useItem'&&typeof useItem==='function')useItem=sr35WrapMutation(useItem,operation,()=>state?.character,(args,actor)=>sr35PlanInventoryConsume({inventory:actor?.inventory,index:args[0]}),details);
 else if(name==='sellItem'&&typeof sellItem==='function')sellItem=sr35WrapMutation(sellItem,operation,()=>state?.character,(args,actor)=>sr35PlanInventorySell({inventory:actor?.inventory,index:args[0],weapon:actor?.weapon,armor:actor?.armor,basePrice:WEAPONS?.[actor?.inventory?.[Number(args[0])]?.name]?.price||ARMORS?.[actor?.inventory?.[Number(args[0])]?.name]?.price||10}),details);
 else if(name==='srSpendMaterials'&&typeof srSpendMaterials==='function')srSpendMaterials=sr35WrapMutation(srSpendMaterials,operation,()=>state?.character,(args,actor)=>sr35PlanMaterialSpend({available:actor?.materials,cost:args[0]}),details);
 else if(name==='sr14Spend'&&typeof sr14Spend==='function')sr14Spend=sr35WrapMutation(sr14Spend,operation,args=>args[0],sr35ResourcePlanForSpend,details);
 else if(name==='sr7Craft'&&typeof sr7Craft==='function')sr7Craft=sr35WrapMutation(sr7Craft,operation,()=>state?.character,(args,actor)=>{
  const recipe=(SR7_RECIPES||[]).find(x=>x.id===args[0]);if(!recipe)return {ok:false,reason:'unknown-recipe'};
  if(state?.combat)return {ok:false,reason:'cannot-craft-during-combat'};
  if(Number(actor?.gold)<Number(recipe.gold||0))return {ok:false,reason:'insufficient-gold'};
  return sr35PlanMaterialSpend({available:state.campaign?.crafting?.materials,cost:recipe.materials||{}});
 },details);
 else if(name==='srCraft'&&typeof srCraft==='function')srCraft=sr35WrapMutation(srCraft,operation,()=>state?.character,(args,actor)=>{
  const recipe=(SR_RECIPES||[]).find(x=>x.id===args[0]);if(!recipe)return {ok:false,reason:'unknown-recipe'};
  if(state?.combat)return {ok:false,reason:'cannot-craft-during-combat'};
  return sr35PlanMaterialSpend({available:actor?.materials,cost:recipe.cost||{}});
 },details);
 else if(name==='sr14ConsumeMaterial'&&typeof sr14ConsumeMaterial==='function'){
  const original=typeof sr29ConsumeMaterialComponent==='function'?sr29ConsumeMaterialComponent:sr14ConsumeMaterial;
  const wrapped=sr35WrapMutation(original,operation,args=>args[0],(args,actor)=>sr35PlanMaterialComponent({character:actor,spell:args[1]}),details);
  sr14ConsumeMaterial=wrapped;
  if(typeof sr29ConsumeMaterialComponent==='function')sr29ConsumeMaterialComponent=wrapped;
 }
 else if(name==='sr30ApplyIndomitable'&&typeof sr30ApplyIndomitable==='function'){
  const prior=sr30ApplyIndomitable;
  sr30ApplyIndomitable=function(result,character,ability,rerollFactory,options={}){
   const uses=Math.max(0,Math.floor(Number(character?.indomitableUses)||0));
   const level=typeof sr30Strict2024==='function'&&sr30Strict2024()
    ?(typeof sr30ClassLevel==='function'?sr30ClassLevel(character,'Fighter'):0):9;
   const eligible=options?.allowIndomitableReroll!==false&&character?.indomitableReady===true&&uses>0&&
    result?.success!==true&&result?.chosenToFail!==true&&result?.autoFail!==true&&
    typeof rerollFactory==='function'&&level>=9;
   // A failed save with no prepared Indomitable is a pure no-op. Do not open a
   // transaction for that branch or replace the original save result with false.
   if(!eligible)return prior.call(this,result,character,ability,rerollFactory,options);
   return sr35WrapMutation(prior,operation,()=>character,null,details)
    .call(this,result,character,ability,rerollFactory,options);
  };
 }
 else{
  const map={
   createCharacter:()=>typeof createCharacter==='function'?createCharacter:null,
   handleClick:()=>typeof handleClick==='function'?handleClick:null,
   setScene:()=>typeof setScene==='function'?setScene:null,
   startCombat:()=>typeof startCombat==='function'?startCombat:null,
   sr11RollAttack:()=>typeof sr11RollAttack==='function'?sr11RollAttack:null,
   sr13ProcessEnemyGroup:()=>typeof sr13ProcessEnemyGroup==='function'?sr13ProcessEnemyGroup:null,
   addItem:()=>typeof addItem==='function'?addItem:null,
   srAddMaterial:()=>typeof srAddMaterial==='function'?srAddMaterial:null,
   srGather:()=>typeof srGather==='function'?srGather:null,
   srGenerateTreasure:()=>typeof srGenerateTreasure==='function'?srGenerateTreasure:null,
   srFinishDungeon:()=>typeof srFinishDungeon==='function'?srFinishDungeon:null,
   srDungeonEncounterComplete:()=>typeof srDungeonEncounterComplete==='function'?srDungeonEncounterComplete:null,
   srGMPage:()=>typeof srGMPage==='function'?srGMPage:null,
   rewardEffect:()=>typeof rewardEffect==='function'?rewardEffect:null,
   advanceSide:()=>typeof advanceSide==='function'?advanceSide:null,
   chooseChoice:()=>typeof chooseChoice==='function'?chooseChoice:null,
   winCombat:()=>typeof winCombat==='function'?winCombat:null,
   tavern:()=>typeof tavern==='function'?tavern:null,
   sr4RunPlayerAction:()=>typeof sr4RunPlayerAction==='function'?sr4RunPlayerAction:null,
   sr4HeroAction:()=>typeof sr4HeroAction==='function'?sr4HeroAction:null,
   sr4WinCombat:()=>typeof sr4WinCombat==='function'?sr4WinCombat:null,
   srAIApplyReward:()=>typeof srAIApplyReward==='function'?srAIApplyReward:null,
   srAIApplyDecision:()=>typeof srAIApplyDecision==='function'?srAIApplyDecision:null,
   srAIApplyPresetV43:()=>typeof srAIApplyPresetV43==='function'?srAIApplyPresetV43:null,
   sr5RunDowntime:()=>typeof sr5RunDowntime==='function'?sr5RunDowntime:null,
   sr5ApplyV5Action:()=>typeof sr5ApplyV5Action==='function'?sr5ApplyV5Action:null,
   sr5AddMagicItem:()=>typeof sr5AddMagicItem==='function'?sr5AddMagicItem:null,
   sr5TakeBastionTurn:()=>typeof sr5TakeBastionTurn==='function'?sr5TakeBastionTurn:null,
   sr5Travel:()=>typeof sr5Travel==='function'?sr5Travel:null,
   sr7ExploreAction:()=>typeof sr7ExploreAction==='function'?sr7ExploreAction:null,
   srUseBomb:()=>typeof srUseBomb==='function'?srUseBomb:null,
   usePotion:()=>typeof usePotion==='function'?usePotion:null,
   sr12Potion:()=>typeof sr12Potion==='function'?sr12Potion:null,
   sr12HeroAction:()=>typeof sr12HeroAction==='function'?sr12HeroAction:null,
   sr12HeroAttack:()=>typeof sr12HeroAttack==='function'?sr12HeroAttack:null,
   sr12CastSpell:()=>typeof sr12CastSpell==='function'?sr12CastSpell:null,
   sr12ClassPower:()=>typeof sr12ClassPower==='function'?sr12ClassPower:null,
   sr12ConsumeSlot:()=>typeof sr12ConsumeSlot==='function'?sr12ConsumeSlot:null,
   sr12BeginHeroTurn:()=>typeof sr12BeginHeroTurn==='function'?sr12BeginHeroTurn:null,
   sr12EndRound:()=>typeof sr12EndRound==='function'?sr12EndRound:null,
   sr12StartPartyCombat:()=>typeof sr12StartPartyCombat==='function'?sr12StartPartyCombat:null,
   sr12WinCombat:()=>typeof sr12WinCombat==='function'?sr12WinCombat:null,
   sr10ResetHeroTurn:()=>typeof sr10ResetHeroTurn==='function'?sr10ResetHeroTurn:null,
   sr10Advance:()=>typeof sr10Advance==='function'?sr10Advance:null,
   sr10EnemyTurn:()=>typeof sr10EnemyTurn==='function'?sr10EnemyTurn:null,
   sr11HeroAttack:()=>typeof sr11HeroAttack==='function'?sr11HeroAttack:null,
   sr131OpportunityAttack:()=>typeof sr131OpportunityAttack==='function'?sr131OpportunityAttack:null,
   sr131Maneuver:()=>typeof sr131Maneuver==='function'?sr131Maneuver:null,
   sr131EscapeGrapple:()=>typeof sr131EscapeGrapple==='function'?sr131EscapeGrapple:null,
   sr131EnemyStep:()=>typeof sr131EnemyStep==='function'?sr131EnemyStep:null,
   sr134RefreshResources:()=>typeof sr134RefreshResources==='function'?sr134RefreshResources:null,
   sr134WizardRecovery:()=>typeof sr134WizardRecovery==='function'?sr134WizardRecovery:null,
   sr137CunningAction:()=>typeof sr137CunningAction==='function'?sr137CunningAction:null,
   sr14RunFeature:()=>typeof sr14RunFeature==='function'?sr14RunFeature:null,
      sr14PreparedLimit:()=>typeof sr14PreparedLimit==='function'?sr14PreparedLimit:null,
   sr14CastSpell:()=>typeof sr14CastSpell==='function'?sr14CastSpell:null,
   sr14CastSpellComplete:()=>typeof sr14CastSpellComplete==='function'?sr14CastSpellComplete:null,
   sr14CompleteChapter:()=>typeof sr14CompleteChapter==='function'?sr14CompleteChapter:null,
   sr14ResolveQuest:()=>typeof sr14ResolveQuest==='function'?sr14ResolveQuest:null,
   sr14StartChapterBoss:()=>typeof sr14StartChapterBoss==='function'?sr14StartChapterBoss:null,
   sr14TargetListComplete:()=>typeof sr14TargetListComplete==='function'?sr14TargetListComplete:null,
   sr15RefreshOne:()=>typeof sr15RefreshOne==='function'?sr15RefreshOne:null,
   sr15UseSecondWind:()=>typeof sr15UseSecondWind==='function'?sr15UseSecondWind:null,
   sr5CastSpell:()=>typeof sr5CastSpell==='function'?sr5CastSpell:null,
   sr5TacticalAction:()=>typeof sr5TacticalAction==='function'?sr5TacticalAction:null,
   sr7CastSpell:()=>typeof sr7CastSpell==='function'?sr7CastSpell:null,
   sr7UsePower:()=>typeof sr7UsePower==='function'?sr7UsePower:null,
   sr4RunAsPlayer:()=>typeof sr4RunAsPlayer==='function'?sr4RunAsPlayer:null,
   sr12MoveHero:()=>typeof sr12MoveHero==='function'?sr12MoveHero:null,
   sr12DamageHero:()=>typeof sr12DamageHero==='function'?sr12DamageHero:null,
   sr4DamageHero:()=>typeof sr4DamageHero==='function'?sr4DamageHero:null,
   sr12ApplyDamage:()=>typeof sr12ApplyDamage==='function'?sr12ApplyDamage:null,
   sr18MonsterApplyDamage:()=>typeof sr18MonsterApplyDamage==='function'?sr18MonsterApplyDamage:null,
   heal:()=>typeof heal==='function'?heal:null,
   castSpell:()=>typeof castSpell==='function'?castSpell:null,
   sr3DealToEnemy:()=>typeof sr3DealToEnemy==='function'?sr3DealToEnemy:null,
   sr14Spend:()=>typeof sr14Spend==='function'?sr14Spend:null,
   longRest:()=>typeof longRest==='function'?longRest:null,
   shortRest:()=>typeof shortRest==='function'?shortRest:null,
   sr12HostApply:()=>typeof sr12HostApply==='function'?sr12HostApply:null,
   sr20ConsumeSupply:()=>typeof sr20ConsumeSupply==='function'?sr20ConsumeSupply:null,
   sr20AddSupply:()=>typeof sr20AddSupply==='function'?sr20AddSupply:null,
   sr29SoloDeathSave:()=>typeof sr29SoloDeathSave==='function'?sr29SoloDeathSave:null,
   sr12DeathSave:()=>typeof sr12DeathSave==='function'?sr12DeathSave:null,
   sr10CompanionTurn:()=>typeof sr10CompanionTurn==='function'?sr10CompanionTurn:null
  };
  const original=map[name]?.();
  if(original)map[name] = ()=>{};
  if(!original)return;
  const wrapped=sr35WrapMutation(original,operation,resolver,validator,details);
  switch(name){
   case'createCharacter':createCharacter=wrapped;break;case'handleClick':handleClick=wrapped;break;case'setScene':setScene=wrapped;break;case'startCombat':startCombat=wrapped;break;
   case'sr11RollAttack':sr11RollAttack=wrapped;break;case'sr13ProcessEnemyGroup':sr13ProcessEnemyGroup=wrapped;break;
   case'addItem':addItem=wrapped;break;case'srAddMaterial':srAddMaterial=wrapped;break;
   case'srGather':srGather=wrapped;break;case'srGenerateTreasure':srGenerateTreasure=wrapped;break;
   case'srFinishDungeon':srFinishDungeon=wrapped;break;case'srDungeonEncounterComplete':srDungeonEncounterComplete=wrapped;break;
   case'srGMPage':srGMPage=wrapped;break;case'rewardEffect':rewardEffect=wrapped;break;case'advanceSide':advanceSide=wrapped;break;
   case'chooseChoice':chooseChoice=wrapped;break;case'winCombat':winCombat=wrapped;break;case'tavern':tavern=wrapped;break;
   case'sr4RunPlayerAction':sr4RunPlayerAction=wrapped;break;case'sr4HeroAction':sr4HeroAction=wrapped;break;case'sr4WinCombat':sr4WinCombat=wrapped;break;
   case'srAIApplyReward':srAIApplyReward=wrapped;break;case'srAIApplyDecision':srAIApplyDecision=wrapped;break;case'srAIApplyPresetV43':srAIApplyPresetV43=wrapped;break;
   case'sr5RunDowntime':sr5RunDowntime=wrapped;break;case'sr5ApplyV5Action':sr5ApplyV5Action=wrapped;break;case'sr5AddMagicItem':sr5AddMagicItem=wrapped;break;
   case'sr5TakeBastionTurn':sr5TakeBastionTurn=wrapped;break;case'sr5Travel':sr5Travel=wrapped;break;case'sr7ExploreAction':sr7ExploreAction=wrapped;break;
   case'srUseBomb':srUseBomb=wrapped;break;case'usePotion':usePotion=wrapped;break;case'sr12Potion':sr12Potion=wrapped;break;
   case'sr12HeroAction':sr12HeroAction=wrapped;break;case'sr12HeroAttack':sr12HeroAttack=wrapped;break;case'sr12CastSpell':sr12CastSpell=wrapped;break;
   case'sr12ClassPower':sr12ClassPower=wrapped;break;case'sr12ConsumeSlot':sr12ConsumeSlot=wrapped;break;case'sr12BeginHeroTurn':sr12BeginHeroTurn=wrapped;break;
   case'sr12EndRound':sr12EndRound=wrapped;break;case'sr12StartPartyCombat':sr12StartPartyCombat=wrapped;break;case'sr12WinCombat':sr12WinCombat=wrapped;break;
   case'sr10ResetHeroTurn':sr10ResetHeroTurn=wrapped;break;case'sr10Advance':sr10Advance=wrapped;break;case'sr10EnemyTurn':sr10EnemyTurn=wrapped;break;
   case'sr11HeroAttack':sr11HeroAttack=wrapped;break;case'sr131OpportunityAttack':sr131OpportunityAttack=wrapped;break;case'sr131Maneuver':sr131Maneuver=wrapped;break;
   case'sr131EscapeGrapple':sr131EscapeGrapple=wrapped;break;case'sr131EnemyStep':sr131EnemyStep=wrapped;break;case'sr134RefreshResources':sr134RefreshResources=wrapped;break;
   case'sr134WizardRecovery':sr134WizardRecovery=wrapped;break;case'sr137CunningAction':sr137CunningAction=wrapped;break;case'sr14RunFeature':sr14RunFeature=wrapped;break;
   case'sr14PreparedLimit':sr14PreparedLimit=wrapped;break;case'sr14CastSpell':sr14CastSpell=wrapped;break;
   case'sr14CastSpellComplete':sr14CastSpellComplete=wrapped;break;case'sr14CompleteChapter':sr14CompleteChapter=wrapped;break;case'sr14ResolveQuest':sr14ResolveQuest=wrapped;break;
   case'sr14StartChapterBoss':sr14StartChapterBoss=wrapped;break;case'sr14TargetListComplete':sr14TargetListComplete=wrapped;break;case'sr15RefreshOne':sr15RefreshOne=wrapped;break;
   case'sr15UseSecondWind':sr15UseSecondWind=wrapped;break;case'sr5CastSpell':sr5CastSpell=wrapped;break;case'sr5TacticalAction':sr5TacticalAction=wrapped;break;
   case'sr7CastSpell':sr7CastSpell=wrapped;break;case'sr7UsePower':sr7UsePower=wrapped;break;case'sr4RunAsPlayer':sr4RunAsPlayer=wrapped;break;case'sr12MoveHero':sr12MoveHero=wrapped;break;
   case'sr12DamageHero':sr12DamageHero=wrapped;break;case'sr4DamageHero':sr4DamageHero=wrapped;break;case'sr12ApplyDamage':sr12ApplyDamage=wrapped;break;
   case'sr18MonsterApplyDamage':sr18MonsterApplyDamage=wrapped;break;case'heal':heal=wrapped;break;case'castSpell':castSpell=wrapped;break;
   case'sr3DealToEnemy':sr3DealToEnemy=wrapped;break;case'sr14Spend':sr14Spend=wrapped;break;
   case'longRest':longRest=wrapped;break;case'shortRest':shortRest=wrapped;break;
   case'sr12HostApply':sr12HostApply=wrapped;break;case'sr20ConsumeSupply':sr20ConsumeSupply=wrapped;break;case'sr20AddSupply':sr20AddSupply=wrapped;break;
   case'sr29SoloDeathSave':sr29SoloDeathSave=wrapped;break;case'sr12DeathSave':sr12DeathSave=wrapped;break;
   case'sr10CompanionTurn':sr10CompanionTurn=wrapped;break;
  }
 }
}
function sr35WrapCore(name,operation,validator,details){
 const currentHeroOwners=new Set(['usePotion','srUseBomb','sr5AddMagicItem','sr20ConsumeSupply','sr20AddSupply','sr14CompleteChapter']);
 currentHeroOwners.add('createCharacter');currentHeroOwners.add('handleClick');currentHeroOwners.add('setScene');currentHeroOwners.add('startCombat');currentHeroOwners.add('sr13ProcessEnemyGroup');
 const resolver=currentHeroOwners.has(name)?()=>state?.character:name==='sr11RollAttack'?args=>args?.[1]?.character||args?.[1]||state?.character:args=>args?.[0]?.character||args?.[0]||state?.character;
 sr35Wrap(name,operation,validator,details,resolver);
}
function sr35InstallMutationBoundary(){
 sr35Wrap('buy','inventory.purchase',null,args=>({itemName:String(args[0]||''),price:Number(args[1])}));
 sr35Wrap('equip','inventory.equip');
 sr35Wrap('useItem','inventory.consume');
 sr35Wrap('sellItem','inventory.sell');
 sr35Wrap('addItem','inventory.add',(args)=>({itemName:String(args[0]?.name||''),itemType:String(args[0]?.type||''),quantity:Number(args[0]?.count||1)}));
 sr35Wrap('srSpendMaterials','materials.spend',null,args=>({cost:sr35Copy(args[0]||{})}));
 sr35Wrap('srAddMaterial','materials.add',null,args=>({material:String(args[0]||''),quantity:Number(args[1]||1)}));
 sr35Wrap('srGather','materials.gather');
 sr35Wrap('srGenerateTreasure','reward.treasure');
 sr35Wrap('srCraft','inventory.craft',null,args=>({recipeId:String(args[0]||'')}));
 sr35Wrap('sr7Craft','inventory.craft.advanced',null,args=>({recipeId:String(args[0]||'')}));
 sr35Wrap('sr7ExploreAction','exploration.resource',null,args=>({kind:String(args[0]||'')}));
 sr35Wrap('sr5AddMagicItem','inventory.magic-item.add',null,args=>({itemName:String(args[0]||'')}));
 sr35Wrap('sr14ConsumeMaterial','spell.material.consume',null,args=>({spellName:String(args[1]?.name||'')}));
 sr35Wrap('sr14Spend','resource.spend',null,args=>({classId:String(args[1]||''),resource:String(args[2]||''),amount:Number(args[3]??1)}),args=>args?.[0]);
 const sr35OriginalClickHandler=typeof handleClick==='function'?handleClick:null;
 const entries=[
  ['createCharacter','character.create'],['handleClick','legacy.ui.action.dispatch'],['setScene','scene.set'],['startCombat','combat.solo.start'],
  ['sr11RollAttack','combat.attack.roll'],['sr13ProcessEnemyGroup','combat.enemy-group.turn'],
  ['advanceSide','quest.progress'],['rewardEffect','reward.apply'],['chooseChoice','scene.choice'],
  ['winCombat','combat.reward'],['longRest','rest.long'],['shortRest','rest.short'],['tavern','companion.recruit'],
  ['srFinishDungeon','dungeon.reward'],['srDungeonEncounterComplete','dungeon.complete'],
  ['sr3ChoiceAction','scene.choice.legacy'],['sr3NpcScene','npc.scene'],['sr3DeathSave','death-save.legacy'],
  ['sr3AasimarHeal','species.feature.heal'],
  ['sr12HostApply','multiplayer.command.apply'],['sr20ConsumeSupply','item.supply.consume'],['sr20AddSupply','item.supply.add'],
  ['sr29SoloDeathSave','death-save.solo'],['sr12DeathSave','death-save.multiplayer'],['sr10CompanionTurn','companion.turn'],
  ['sr4RunAsPlayer','multiplayer.run-as-player'],
  ['sr4RunPlayerAction','multiplayer.player-action'],['sr4HeroAction','multiplayer.hero-action'],
  ['sr4WinCombat','multiplayer.combat.reward'],['srAIApplyReward','director.reward'],
  ['srAIApplyDecision','director.decision'],['srAIApplyPresetV43','director.preset'],
  ['sr5RunDowntime','downtime.resolve'],['sr5ApplyV5Action','feature.v5.resolve'],
  ['sr5TakeBastionTurn','bastion.turn'],['sr5Travel','travel.resolve'],['srUseBomb','item.bomb.use'],
  ['usePotion','item.potion.use.legacy'],['sr12Potion','item.potion.use.multiplayer'],
  ['sr12HeroAction','combat.hero-action'],['sr12HeroAttack','combat.hero-attack'],
  ['sr12CastSpell','combat.spell-cast'],['sr12ClassPower','class-power.use'],
  ['sr12ConsumeSlot','spell.slot.consume'],['sr12BeginHeroTurn','turn.hero.begin'],
  ['sr12EndRound','turn.round.end'],['sr12StartPartyCombat','combat.party.start'],
  ['sr12WinCombat','combat.party.reward'],['sr10ResetHeroTurn','turn.solo.reset'],
  ['sr10Advance','turn.solo.advance'],['sr10EnemyTurn','turn.monster.resolve'],
  ['sr11HeroAttack','combat.solo.hero-attack'],['sr131OpportunityAttack','combat.reaction.opportunity'],
  ['sr131Maneuver','combat.feature.maneuver'],['sr131EscapeGrapple','combat.feature.escape-grapple'],
  ['sr131EnemyStep','combat.monster.movement'],['sr134RefreshResources','resource.rest.reset'],
  ['sr134WizardRecovery','resource.arcane-recovery'],['sr137CunningAction','class-feature.cunning-action'],
  ['sr14RunFeature','class-feature.resolve'],
  ['sr14PreparedLimit','feat-feature.resolve'],['sr14CastSpell','spell.cast.legacy'],
  ['sr14CastSpellComplete','spell.cast.complete'],['sr14CompleteChapter','chapter.complete'],
  ['sr14ResolveQuest','quest.resolve'],['sr14StartChapterBoss','chapter.boss.reward'],
  ['sr14TargetListComplete','chapter.target-list.complete'],['sr15RefreshOne','resource.class.reset'],
  ['sr15UseSecondWind','class-feature.second-wind'],['sr5CastSpell','spell.cast.v5'],
  ['sr5TacticalAction','combat.tactical-action'],['sr7CastSpell','spell.cast.v7'],
  ['sr7UsePower','class-feature.v7'],['sr12MoveHero','combat.movement'],
  ['sr12DamageHero','damage.multiplayer.hero'],['sr4DamageHero','damage.legacy.hero'],
  ['sr12ApplyDamage','damage.apply.legacy'],['sr18MonsterApplyDamage','damage.monster.apply'],
  ['heal','healing.apply'],['castSpell','spell.cast.v17'],['sr3DealToEnemy','damage.legacy.enemy']
 ];
 for(const [name,operation] of entries)sr35WrapCore(name,operation);
 if(sr35OriginalClickHandler&&typeof app!=='undefined'&&app&&typeof app.removeEventListener==='function'&&typeof app.addEventListener==='function'&&handleClick!==sr35OriginalClickHandler){
  app.removeEventListener('click',sr35OriginalClickHandler);
  app.addEventListener('click',handleClick);
 }
 /* Direct state mutators found by the V17 source-write audit that are not always
  * invoked from an already-wrapped V34 entry point. */
 if(typeof usePower==='function')usePower=sr35WrapMutation(usePower,'class-feature.use.legacy-v17',()=>state?.character,null,()=>({entryPoint:'usePower'}));
 if(typeof sr131ClearDowned==='function')sr131ClearDowned=sr35WrapMutation(sr131ClearDowned,'condition.death-state.clear',args=>args[0],null,()=>({effect:'healed'}));
 if(typeof checkLevelUp==='function')checkLevelUp=sr35WrapMutation(checkLevelUp,'progression.level-up',()=>state?.character,null,()=>({domain:'progression'}));
 if(typeof sr10Disengage==='function')sr10Disengage=sr35WrapMutation(sr10Disengage,'turn.action.disengage',()=>state?.character,null,()=>({actionCost:'action'}));
 if(typeof sr10Dodge==='function')sr10Dodge=sr35WrapMutation(sr10Dodge,'turn.action.dodge',()=>state?.character,null,()=>({actionCost:'action'}));
 if(typeof sr7Move==='function')sr7Move=sr35WrapMutation(sr7Move,'combat.movement.legacy',()=>state?.character,null,args=>({direction:String(args[0]||'')}));
 if(typeof sr7EnemyTurn==='function')sr7EnemyTurn=sr35WrapMutation(sr7EnemyTurn,'combat.enemy-turn.legacy',()=>state?.character,null,()=>({phase:'enemy'}));
 if(typeof sr7RecalcSlots==='function')sr7RecalcSlots=sr35WrapMutation(sr7RecalcSlots,'resource.spell-slot.recalculate',args=>args[0],null,args=>({restore:args[1]===true}));
 if(typeof sr7RefreshResources==='function')sr7RefreshResources=sr35WrapMutation(sr7RefreshResources,'resource.class.refresh.legacy',()=>state?.character,null,args=>({shortRest:args[0]===true}));
 if(typeof sr7UpdateSlotTotals==='function')sr7UpdateSlotTotals=sr35WrapMutation(sr7UpdateSlotTotals,'resource.spell-slot.total',args=>args[0],null,()=>({derivedTotal:true}));
 if(typeof sr7ChooseClassForLevel==='function')sr7ChooseClassForLevel=sr35WrapMutation(sr7ChooseClassForLevel,'progression.multiclass.level',()=>state?.character,null,args=>({classId:String(args[0]||'')}));
 if(typeof sr9Move==='function')sr9Move=sr35WrapMutation(sr9Move,'combat.grid.movement',()=>state?.character,null,args=>({dx:Number(args[0])||0,dy:Number(args[1])||0}));
 if(typeof sr9EnemyPhase==='function')sr9EnemyPhase=sr35WrapMutation(sr9EnemyPhase,'combat.enemy-phase.grid',()=>state?.character,null,()=>({phase:'enemy'}));
 if(typeof sr18MonsterMorale==='function')sr18MonsterMorale=sr35WrapMutation(sr18MonsterMorale,'combat.monster.morale',args=>args[0],null,()=>({resolution:'morale'}));
 if(typeof sr18PrepareMonsterTurn==='function')sr18PrepareMonsterTurn=sr35WrapMutation(sr18PrepareMonsterTurn,'combat.monster.turn.prepare',args=>args[0],null,()=>({reset:'monster-turn'}));
 if(typeof sr18LegendaryActionsAfterHero==='function')sr18LegendaryActionsAfterHero=sr35WrapMutation(sr18LegendaryActionsAfterHero,'combat.legendary-actions.after-hero',()=>state?.character,null,()=>({phase:'legendary'}));
 if(typeof sr29SoloShove==='function')sr29SoloShove=sr35WrapMutation(sr29SoloShove,'combat.maneuver.shove',()=>state?.character,null,args=>({mode:String(args[0]||'push')}));
 if(typeof sr31ApplyCleave==='function')sr31ApplyCleave=sr35WrapMutation(sr31ApplyCleave,'combat.weapon-mastery.cleave',args=>args?.[1]||state?.character,null,args=>({weapon:String(args?.[2]||''),target:String(args?.[0]?.id||args?.[0]?.name||'')}));
 if(typeof sr29MpStartGrapple==='function')sr29MpStartGrapple=sr35WrapMutation(sr29MpStartGrapple,'combat.grapple.start',args=>args[0]?.character,null,args=>({targetId:String(args[1]||'')}));
 if(typeof sr29MpEscapeGrapple==='function')sr29MpEscapeGrapple=sr35WrapMutation(sr29MpEscapeGrapple,'combat.grapple.escape',args=>args[0]?.character,null,args=>({ability:String(args[1]||'Athletics')}));
 if(typeof sr29ReconcileAbstractGrapples==='function')sr29ReconcileAbstractGrapples=sr35WrapMutation(sr29ReconcileAbstractGrapples,'combat.grapple.reconcile',()=>state?.character,null,()=>({source:'abstract-distance'}));
 if(typeof sr29ApplyPlayerSpellDisplacement==='function')sr29ApplyPlayerSpellDisplacement=sr35WrapMutation(sr29ApplyPlayerSpellDisplacement,'spell.forced-movement.apply',args=>args[1]||state?.character,null,args=>({mode:String(args[2]||''),feet:Number(args[3])||0}));
 if(typeof sr29BeginEnemyTurn==='function')sr29BeginEnemyTurn=sr35WrapMutation(sr29BeginEnemyTurn,'combat.enemy.turn.begin',args=>args[0],null,()=>({reset:'enemy-reaction'}));
 if(typeof sr29FinalizeCastResources==='function')sr29FinalizeCastResources=sr35WrapMutation(sr29FinalizeCastResources,'spell.resource.finalize',args=>args[0],null,args=>({kind:String(args[1]||''),result:!!args[2]}));
 if(typeof sr29DragonbornBreath==='function')sr29DragonbornBreath=sr35WrapMutation(sr29DragonbornBreath,'class-feature.dragonborn-breath',()=>state?.character,null,args=>({mode:String(args[0]||'cone')}));
 if(typeof sr29CommitLongCastSpellSlot==='function')sr29CommitLongCastSpellSlot=sr35WrapMutation(sr29CommitLongCastSpellSlot,'spell.long-cast.slot.commit',args=>args[1],null,args=>({slotLevel:Number(args[0]?.slotLevel)||0}));
 if(typeof sr29AdvancePendingLongCast==='function')sr29AdvancePendingLongCast=sr35WrapMutation(sr29AdvancePendingLongCast,'spell.long-cast.advance',()=>state?.character,null,args=>({minutes:Number(args[0])||0,seconds:Number(args[1]?.seconds)||0}));
 if(typeof sr29ContinueLongCastCombatTurn==='function')sr29ContinueLongCastCombatTurn=sr35WrapMutation(sr29ContinueLongCastCombatTurn,'spell.long-cast.combat-turn',args=>args[0]?.character||state?.character,null,args=>({playerId:String(args[0]?.id||''),advanceTurn:args[1]?.advanceTurn!==false}));
 if(typeof sr30ResolveAbjureFoes==='function')sr30ResolveAbjureFoes=sr35WrapMutation(sr30ResolveAbjureFoes,'paladin.abjure-foes.resolve',args=>args[0]?.character||state?.character,null,args=>({selection:sr35Copy(args[1])}));
 // Final compatibility helpers are independently wrapped as well. Calls made
 // inside another V35 owner join that transaction and contribute an event path.
 const wrap=(name,fn,actor,details)=>{if(typeof fn==='function')return sr35WrapMutation(fn,'legacy.'+name,actor||(()=>state?.character),null,details||(()=>({entryPoint:name})));return fn;};
 damagePlayer=wrap('damage-player',damagePlayer,()=>state?.character);
 defend=wrap('defend',defend,()=>state?.character);
 downed=wrap('downed',downed,()=>state?.character);
 enemyTurn=wrap('enemy-turn',enemyTurn,()=>state?.character);
 playerAttack=wrap('player-attack',playerAttack,()=>state?.character);
 attackRoll=wrap('attack-roll',attackRoll,args=>args[0]);
 sr10AdvanceRound=wrap('solo-round-reset',sr10AdvanceRound,()=>state?.character);
 sr11Add=wrap('condition-add',sr11Add,args=>args[0],args=>({condition:String(args[1]||'')}));
 sr11Tick=wrap('condition-tick',sr11Tick,args=>args[0]);
 sr12EnemyTurn=wrap('multiplayer-enemy-turn',sr12EnemyTurn,args=>args[0],args=>({enemyId:String(args[0]?.id||'')}));
 sr12SetConcentration=wrap('concentration-set',sr12SetConcentration,args=>args[0],args=>({spell:String(args[1]||'')}));
 sr131RemoveCondition=wrap('condition-remove',sr131RemoveCondition,args=>args[0],args=>({condition:String(args[1]||'')}));
 sr14AwardXP=wrap('progression.award-xp',sr14AwardXP,args=>args[0],args=>({amount:Number(args[1])||0}));
 sr14RollChapterChoice=wrap('chapter.objective.resolve',sr14RollChapterChoice,()=>state?.character,args=>({choiceIndex:Number(args[0])||0,skill:String(args[1]||'')}));
 sr15SpendHitDice=wrap('resource.hit-dice.spend',sr15SpendHitDice,args=>args[0],args=>({count:String(args[1]||'')}));
 sr3EnemyStrike=wrap('legacy.enemy-strike',sr3EnemyStrike,args=>args[0],args=>({attacker:String(args[1]?.name||'')}));
 sr4EnemyPhase=wrap('multiplayer.enemy-phase',sr4EnemyPhase,()=>state?.character);
 sr4StartCombat=wrap('multiplayer.combat.start',sr4StartCombat,()=>state?.character,args=>({boss:args[0]===true}));
 sr5ApplyCondition=wrap('condition.apply.v5',sr5ApplyCondition,args=>args[0],args=>({condition:String(args[1]||'')}));
 sr5ApplyMastery=wrap('weapon-mastery.apply',sr5ApplyMastery,args=>args[1]||state?.character,args=>({weapon:String(args[2]||'')}));
 sr5ChooseSubclass=wrap('progression.subclass.select',sr5ChooseSubclass,()=>state?.character,args=>({classId:String(args[0]||''),subclass:String(args[1]||'')}));
 sr5ExhaustionChange=wrap('resource.exhaustion.change',sr5ExhaustionChange,()=>state?.character,args=>({change:Number(args[0])||0}));
 sr5FeatAdd=wrap('progression.feat.add',sr5FeatAdd,()=>state?.character,args=>({feat:String(args[0]||'')}));
 sr5SetConcentration=wrap('concentration.set.v5',sr5SetConcentration,()=>state?.character,args=>({spell:String(args[0]||'')}));
 sr6Apply=wrap('condition.apply.v6',sr6Apply,args=>args[0],args=>({condition:String(args[1]||'')}));
 sr6ConcentrationDamage=wrap('concentration.damage.v6',sr6ConcentrationDamage,()=>state?.character,args=>({damage:Number(args[0])||0}));
 sr6Expire=wrap('condition.expire.v6',sr6Expire,args=>args[0]);
 sr6PlayerAttack=wrap('player-attack.v6',sr6PlayerAttack,()=>state?.character);
 sr7ApplyCondition=wrap('condition.apply.v7',sr7ApplyCondition,args=>args[0],args=>({condition:String(args[1]||'')}));
 sr7ApplyMastery=wrap('weapon-mastery.apply.v7',sr7ApplyMastery,args=>args[1]||state?.character,args=>({weapon:String(args[2]||'')}));
 sr7ConsumeAnySlot=wrap('spell-slot.consume.any',sr7ConsumeAnySlot,args=>args[0],args=>({minimumLevel:Number(args[1])||1}));
 sr7ExpireConditions=wrap('condition.expire.v7',sr7ExpireConditions,args=>args[0]);
 sr7PlayerAttack=wrap('player-attack.v7',sr7PlayerAttack,()=>state?.character);
 sr8ResolveCombatIntent=wrap('combat.intent.resolve',sr8ResolveCombatIntent,()=>state?.character,args=>({intent:String(args[0]||'').slice(0,120)}));
 sr9Attack=wrap('grid.attack.resolve',sr9Attack,()=>state?.character);
 sr14LegendaryActionsAfterTurn=wrap('legendary.actions.after-hero',sr14LegendaryActionsAfterTurn,()=>state?.character);
 sr18ApplySpellUtility=wrap('spell.utility.apply',sr18ApplySpellUtility,args=>args[0],args=>({spell:String(args[1]||'')}));
 sr18RunLegendaryAction=wrap('monster.legendary-action',sr18RunLegendaryAction,args=>args[0],args=>({enemy:String(args[0]?.name||'')}));
 sr21AwardLegacyXP=wrap('progression.legacy-xp.award',sr21AwardLegacyXP,()=>state?.character,args=>({amount:Number(args[0])||0,reason:String(args[1]||'')}));
 sr25ConsumeLegendaryResistance=wrap('resource.legendary-resistance.spend',sr25ConsumeLegendaryResistance,args=>args[0],args=>({source:String(args[1]?.source||'')}));
 sr25ResetLegendaryResistance=wrap('resource.legendary-resistance.reset',sr25ResetLegendaryResistance,args=>args[0]);
 sr29ApplyLongRestPenaltyRecovery=wrap('rest.resurrection-penalty-recovery',sr29ApplyLongRestPenaltyRecovery,args=>args[1]||state?.character);
 sr29ApplyReincarnateSpecies=wrap('spell.reincarnate.species',sr29ApplyReincarnateSpecies,args=>args[0],args=>({species:String(args[2]||'')}));
 sr29ApplyTrueResurrectionEffects=wrap('spell.true-resurrection.effects',sr29ApplyTrueResurrectionEffects,args=>args[0]);
 sr29ChangeExhaustion=wrap('condition.exhaustion.change',sr29ChangeExhaustion,args=>args[0],args=>({delta:Number(args[1])||0}));
 sr29ClearRevivedState=wrap('death.recovery.clear-revived',sr29ClearRevivedState,args=>args[0]);
 sr29MultiplayerAdvanceStableTime=wrap('death.recovery.multiplayer-stable-time',sr29MultiplayerAdvanceStableTime,()=>state?.character,args=>({hours:Number(args[0])||0}));
 sr29SetDraconicAncestry=wrap('species.draconic-ancestry.select',sr29SetDraconicAncestry,args=>args[0],args=>({choice:String(args[1]||'')}));
 sr29SoloAdvanceStableTime=wrap('death.recovery.solo-stable-time',sr29SoloAdvanceStableTime,()=>state?.character,args=>({hours:Number(args[0])||0}));
 sr29SoloClearDowned=wrap('death.recovery.solo-clear-downed',sr29SoloClearDowned,args=>args[0]);
 sr29SoloDamageAtZero=wrap('death.damage-at-zero',sr29SoloDamageAtZero,()=>state?.character,args=>({amount:Number(args[0])||0}));
 sr29SoloMarkDowned=wrap('death.mark-downed',sr29SoloMarkDowned,()=>state?.character);
 sr29TeleportApplyForceDamage=wrap('spell.teleport.force-damage',sr29TeleportApplyForceDamage,args=>args[0]?.character||args[0],args=>({amount:Number(args[1])||0,asHero:args[2]===true}));
 sr35Wrap('sr30ApplyIndomitable','class-feature.indomitable.reroll',null,args=>({ability:String(args[2]||'')}),args=>args[1]);
 // Keep test-facing campaign methods aligned with the final wrapped gameplay handlers.
 if(globalThis.__SR14_TEST&&typeof globalThis.__SR14_TEST==='object'){
  globalThis.__SR14_TEST.rollChapterChoice=sr14RollChapterChoice;
  globalThis.__SR14_TEST.completeChapter=sr14CompleteChapter;
  globalThis.__SR14_TEST.ensureCampaign=sr14EnsureCampaign;
 }
 // sr133HeroSave is a pure d20 resolver; only actual Indomitable resource use is transacted.
}
function sr35InstallRulesBoundary(){
 if(typeof sr25EnsureCampaignRules==='function'){
  const prior=sr25EnsureCampaignRules;
  sr25EnsureCampaignRules=function(campaign,options){
   const profile=prior(campaign,options);
   if(profile?.id==='dnd-2024-srd-5.2.1'&&Object.values(profile.houseRules||{}).some(value=>value===true))
    throw new Error('Strict 2024 SRD profile cannot enable Solo Realms house rules.');
   if(profile?.id==='solo-realms-v24-enhanced'&&String(profile.edition)==='2014')
    throw new Error('Solo Realms Enhanced is not a faithful 2014 rules profile.');
   return profile;
  };
 }
 if(typeof sr25SetHouseRule==='function'){
  const prior=sr25SetHouseRule;
  sr25SetHouseRule=function(campaign,key,enabled){
   const profile=sr25EnsureCampaignRules(campaign);
   if(profile?.id==='dnd-2024-srd-5.2.1'&&enabled===true)
    throw new Error('House rules are disabled in the strict 2024 SRD profile.');
   return prior(campaign,key,enabled);
  };
 }
 if(typeof sr25ResolveD20==='function'){
  const prior=sr25ResolveD20;
  sr25ResolveD20=function(input){
   const result=prior(input),rules=sr35RulesSnapshot({dc:input?.targetNumber,dcSource:input?.dcSource});
   return {...result,rulesetId:rules.rulesetId,rulesetVersion:rules.sourceVersion,
    dcSource:rules.dcSource,houseRules:rules.houseRules};
  };
 }
 if(typeof sr33BuildCommand==='function'){
  const prior=sr33BuildCommand;
  sr33BuildCommand=function(actionType,details){
   const command=prior(actionType,details);
   const rules=sr35RulesSnapshot(details?.payload||{});
   command.payload={...(command.payload||{}),rulesetId:rules.rulesetId,
    rulesetVersion:rules.sourceVersion,dcSource:rules.dcSource,houseRules:rules.houseRules};
   if(!command.ruleRef)command.ruleRef='ruleset:'+rules.rulesetId+'@'+rules.sourceVersion;
   return command;
  };
 }
  // V25 installs its test API before V35 adds strict profile guards.
  // Refresh the exposed references so integration tests exercise the final runtime services.
  const sr25TestApi=globalThis.__SR25_TEST;
  if(sr25TestApi&&typeof sr25TestApi==='object'){
   if(typeof sr25EnsureCampaignRules==='function')sr25TestApi.ensureCampaignRules=sr25EnsureCampaignRules;
   if(typeof sr25SetHouseRule==='function')sr25TestApi.setHouseRule=sr25SetHouseRule;
   if(typeof sr25ResolveD20==='function')sr25TestApi.resolveD20=sr25ResolveD20;
  }
}
function sr35InstallMultiplayerAuthorization(){
 /* Shape/value validation remains reusable by local controls and regression fixtures.
  * Authorization is enforced once, at the transport boundary in the installed
  * sr4AttachHostConnection handler, before any message reaches sr12HostApply. */
 /* A client-generated persistent playerKey is not an identity credential.
  * Only a host-issued, per-player resume capability may reclaim a character. */
 if(typeof sr4AttachHostConnection==='function'){
  sr4AttachHostConnection=function(conn){
   // Authentication is scoped to this transport. Repeated JOIN packets must
   // never allocate another player record or rotate the connection's session.
   let authenticated=null;
   conn.on('open',()=>{SR4.conns.set(conn.peer,conn);});
   conn.on('data',message=>{
    if(!message||typeof message!=='object'||Array.isArray(message)||sr12PacketSize(message)>6500)return;
    if(!sr12RateOK(conn.peer)){try{conn.send({type:'NOTICE',text:'Too many actions. Slow down for a moment.'});}catch(error){}return;}
    if(message.type==='JOIN'){
     const mp=state.campaign?.multiplayer;if(!mp)return;
     if(authenticated){
      const current=mp.players.find(item=>item?.id===conn.peer&&item?.connected===true&&
       item?.resumeToken===authenticated.resumeToken);
      const requestedResumeToken=String(message.resumeToken||'');
      // Token-less or same-token retries return the original admission response.
      // Never trust a repeated JOIN payload to replace the authenticated character.
      if(+message.protocol===20&&current&&
        (!requestedResumeToken||requestedResumeToken===authenticated.resumeToken)){
       try{
        conn.send({type:'WELCOME',protocol:20,session:authenticated.session,
         playerId:conn.peer,resumeToken:authenticated.resumeToken});
        conn.send(sr12Snapshot());
       }catch(error){console.warn('V35 repeated JOIN response failed',error);}
       return;
      }
      try{conn.send({type:'REJECT',reason:'This connection has already joined the party.'});}catch(error){}
      try{conn.close();}catch(error){}
      return;
     }
     const resumeToken=String(message.resumeToken||'');
     if(+message.protocol!==20||!sr4ValidHero(message.character)||
       (resumeToken&&(!/^[0-9a-f]{48,64}$/i.test(resumeToken)))){
      try{conn.send({type:'REJECT',reason:'The join request or character record is invalid.'});}catch(error){}conn.close();return;
     }
     let player=resumeToken?mp.players.find(item=>item.resumeToken===resumeToken):null;
     if(resumeToken&&!player){
      try{conn.send({type:'REJECT',reason:'The resume credential is invalid for this party. Clear the saved room credential to join as a new hero.'});}catch(error){}conn.close();return;
     }
     // A transport peer ID can own only one party record, including in legacy saves.
     const peerCollision=mp.players.find(item=>item?.id===conn.peer&&item!==player);
     if(peerCollision){
      try{conn.send({type:'REJECT',reason:'This connection already has a party record. Reconnect with its host-issued resume credential.'});}catch(error){}
      try{conn.close();}catch(error){}
      return;
     }
     if(player&&player.connected&&player.id!==conn.peer){
      const old=SR4.conns.get(player.id);
      if(old?.open){try{conn.send({type:'REJECT',reason:'That hero is already connected. Disconnect the other device first.'});}catch(error){}conn.close();return;}
     }
     if(!player){
      if(mp.players.filter(item=>item.connected).length>=SR4_MAX_PLAYERS){
       conn.send({type:'REJECT',reason:'This party is full (maximum four player heroes).'});conn.close();return;
      }
      const character=sr4NormalizeJoinedHero(message.character);
      player={id:conn.peer,resumeToken:sr12Token(),name:character.name,
       role:'Adventurer',character,connected:true,joinedAt:Date.now()};
      mp.players.push(player);
      log(player.name+' joins the adventuring party.','goodlog');
      sr4RecordConsequence(player.name+' joined the company at '+state.campaign.location+'.','party');
     }else{
      const oldId=player.id;player.id=conn.peer;player.connected=true;
      player.name=player.character?.name||player.name;sr12MigratePeerId(oldId,conn.peer);
      const old=SR4.conns.get(oldId);if(old&&old!==conn&&old.open)try{old.close();}catch(error){}
      log(player.name+' reconnects to the adventuring party.','rolllog');
     }
     player.character=player.character||sr4NormalizeJoinedHero(message.character);
     SR4.conns.set(conn.peer,conn);
     const session=sr12Token();SR12.sessions.set(conn.peer,session);
     authenticated={resumeToken:String(player.resumeToken),session};
     try{
      conn.send({type:'WELCOME',protocol:20,session,playerId:conn.peer,resumeToken:player.resumeToken});
      conn.send(sr12Snapshot());
     }catch(error){console.warn('V35 authenticated join response failed',error);}
     sr4Broadcast();render();save();return;
    }
    const player=state.campaign?.multiplayer?.players?.find(item=>item.id===conn.peer&&item.connected);
    if(+message.protocol!==20)return;
    const authorization=sr35AuthorizationDecision(player,message,state.campaign);
    if(!authorization.ok){
     if(player)try{conn.send({type:'NOTICE',text:'Action rejected: '+authorization.reason});}catch(error){}
     return;
    }
    sr12HostApply(player,message);
   });
   conn.on('close',()=>{
    // A stale close event cannot tear down a newer transport session.
    if(SR4.conns.get(conn.peer)!==conn)return;
    SR4.conns.delete(conn.peer);
    if(!authenticated||SR12.sessions.get(conn.peer)===authenticated.session)SR12.sessions.delete(conn.peer);
    // Mark every legacy duplicate for this peer offline, not only the first match.
    const players=(state.campaign?.multiplayer?.players||[]).filter(item=>item?.id===conn.peer);
    if(players.length){
     for(const player of players){
      player.connected=false;
      log(player.name+' disconnected. Their hero remains in the chronicle.','rolllog');
     }
     if(state.combat?.mp?.turnOrder?.[state.combat.mp.index]?.id===conn.peer)sr12AdvanceCombat();
     save();render();sr4Broadcast();
    }
   });
   conn.on('error',error=>console.warn('Peer connection error',error));
  };
 }
 function sr35StripResumeTokens(snapshot){
  const players=snapshot?.state?.campaign?.multiplayer?.players;
  if(Array.isArray(players))for(const player of players)if(player&&typeof player==='object')delete player.resumeToken;
  return snapshot;
 }
 if(typeof sr12Snapshot==='function'){
  const prior=sr12Snapshot;
  sr12Snapshot=function(){return sr35StripResumeTokens(prior());};
 }
 if(typeof sr4HostSnapshot==='function'){
  const prior=sr4HostSnapshot;
  sr4HostSnapshot=function(){return sr35StripResumeTokens(prior());};
 }
 if(typeof sr4JoinRoom==='function'){
  sr4JoinRoom=async function(code){
   code=String(code||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
   if(code.length!==8){toast('Enter the eight-character room code.');return;}
   if(!state.character){toast('Create a character before joining a party.');return;}
   if(SR4.peer){try{SR4.peer.destroy();}catch(error){}}
   try{
    const Peer=await sr4LoadPeerJS();SR4.status='Connecting…';SR12.sessionToken='';render();
    if(!SR4.soloBackup){SR4.soloBackup=sr4Clone(state);try{localStorage.setItem('solo-realms-v4-solo-backup',JSON.stringify(SR4.soloBackup));}catch(error){}}
    const peer=new Peer(undefined,sr4PeerOptions());SR4.peer=peer;
    peer.on('open',id=>{
     SR4.myPlayerId=id;
     const conn=peer.connect('sr20'+code.toLowerCase(),{reliable:true,metadata:{name:state.character.name,version:SR12_VERSION}});
     SR4.conn=conn;SR4.roomCode=code;SR4.pendingJoin=true;
     conn.on('open',()=>{
      SR4.role='guest';SR4.status='Connected · requesting a place in the party';
      let resumeToken='';try{resumeToken=localStorage.getItem('solo-realms-v35-resume:'+code.toLowerCase())||'';}catch(error){}
      conn.send({type:'JOIN',protocol:20,version:SR12_VERSION,resumeToken,character:sr4Clone(state.character)});render();
     });
     conn.on('data',message=>{
      if(message?.type==='REJECT'){SR4.status='Join rejected';toast(message.reason||'The host could not accept you.');sr4RestoreSolo(false);render();return;}
      if(message?.type==='NOTICE'){toast(message.text||'Host notice');return;}
      if(message?.type==='WELCOME'&&Number(message.protocol)===20){
       SR12.sessionToken=String(message.session||'');SR4.myPlayerId=String(message.playerId||peer.id);SR4.status='Authenticated · synchronizing';
       const resume=String(message.resumeToken||'');
       if(/^[0-9a-f]{48,64}$/i.test(resume))try{localStorage.setItem('solo-realms-v35-resume:'+code.toLowerCase(),resume);}catch(error){}
       return;
      }
      if(message?.type==='SNAPSHOT'&&message.state&&Number(message.protocol)===20){
       const revision=Number(message.revision)||0;if(revision<=SR12.lastRevision)return;SR12.lastRevision=revision;
       const ownView=state.view==='multiplayer'?'adventure':state.view;
       state=message.state;sr4EnsureCampaign();
       const player=state.campaign.multiplayer.players.find(item=>item.id===peer.id);
       if(player){SR4.myPlayerId=peer.id;state.character=player.character;player.connected=true;}
       SR4.role='guest';SR4.status='Connected · '+(state.campaign.multiplayer.hostName||'party host');
       state.view=ownView==='adventure'?'adventure':ownView;SR4.pendingJoin=false;
       try{localStorage.setItem('solo-realms-v4-mp-cache',JSON.stringify(state));}catch(error){}
       render();
      }
     });
     conn.on('close',()=>{SR4.status='Disconnected · rejoin with the room code';SR4.role='guest';SR12.sessionToken='';render();toast('Connection to the campaign host was lost.');});
     conn.on('error',error=>{SR4.status='Connection error';toast('Connection failed: '+(error.type||'unknown'));});
    });
    peer.on('error',error=>{console.error('Peer join error',error);SR4.status='Could not connect · '+(error.type||'unknown');render();toast('Could not join this room. Check the code and network.');});
   }catch(error){SR4.status=error.message||'Could not join this party.';render();toast(SR4.status);}
  };
 }
}
function sr35DomainDiagnostics(){
 return {version:SR35_VERSION,ledgerSchema:SR35_LEDGER_SCHEMA,
  auditedMutators:SR35_AUDITED_MUTATORS.slice(),nonGameplayMutators:SR35_NON_GAMEPLAY_MUTATORS.slice(),
  resetPolicy:sr35Copy(SR35_RESET_POLICY),contentSources:sr35Copy(SR35_CONTENT_REGISTRY),
  currentLedger:()=>sr35EnsureLedger(),rules:()=>sr35RulesSnapshot(),
  authorization:(player,message)=>sr35AuthorizationDecision(player,message),
  mutationLedger:()=>sr35EnsureLedger()?.events||[],
  contentPacks:()=>sr35EnsureLedger()?.contentPacks||[]};
}
sr35InstallTransactionCompaction();
sr35InstallRulesBoundary();
sr35InstallMultiplayerAuthorization();
/* The legacy solo initiative reset predates Bonus Actions and the
 * once-per-turn spell-slot lock. Match the multiplayer hero-turn contract. */
const sr35SoloTurnResetBase=sr10ResetHeroTurn;
sr10ResetHeroTurn=function(...args){
 const result=sr35SoloTurnResetBase.apply(this,args);
 const c=state?.character;
 if(c){
  c.bonusActionSpent=false;
  c.spellSlotSpentThisTurn=false;
  c.sneakAttackUsed=false;
  c.recklessAttackThisTurn=false;
  c.hunterPreyUsed=false;
  c.frenzyUsed=false;
  c.steadyAim=false;
  c.actionSurgeReady=false;
  c.indomitableReady=false;
 }
 return result;
};
sr35InstallMutationBoundary();
// The scoped legacy multiplayer resolver calls this factory through a window
// bridge. Wrap the adapter itself with the V35 transaction owner before exposing it.
if(typeof window.__SR29_WRAP_LEGACY_CAST==='function'){
 const priorFactory=window.__SR29_WRAP_LEGACY_CAST;
 window.__SR29_WRAP_LEGACY_CAST=function(priorCast){
  const adapted=priorFactory(priorCast);
  return sr35WrapMutation(adapted,'multiplayer.legacy-teleport-cast',
   args=>args?.[0]?.character||state?.character,null,
   args=>({spellName:String(args?.[1]||''),playerId:String(args?.[0]?.id||'')}));
 };
}
// V29 publishes its test surface before later adapters are installed.
// Refresh only the handlers whose integration boundary changes the behavior
// exercised by the V29 combat/spell regression fixtures.
const sr29IntegrationTest=globalThis.__SR29_TEST;
if(sr29IntegrationTest?.gameplay){
 const gameplay=sr29IntegrationTest.gameplay;
 if(typeof sr14CastSpellComplete==='function')gameplay.castSpell=sr14CastSpellComplete;
 if(typeof sr9Move==='function')gameplay.gridMove=sr9Move;
 if(typeof sr29ReconcileAbstractGrapples==='function')gameplay.reconcileAbstractGrapples=sr29ReconcileAbstractGrapples;
}
const sr29DeathIntegrationTest=globalThis.__SR29_DEATH_TEST;
if(sr29DeathIntegrationTest){
 const death=sr29DeathIntegrationTest;
 if(typeof sr29SoloMarkDowned==='function')death.markDowned=sr29SoloMarkDowned;
 if(typeof sr29SoloDeathSave==='function')death.deathSave=sr29SoloDeathSave;
 if(typeof sr29SoloClearDowned==='function')death.clearDowned=sr29SoloClearDowned;
 if(typeof sr29SoloDamageAtZero==='function')death.damageAtZero=sr29SoloDamageAtZero;
 if(typeof sr29SoloAdvanceStableTime==='function')death.advanceStableTime=sr29SoloAdvanceStableTime;
 if(typeof sr29ContinueLongCastCombatTurn==='function')death.continueLongCastCombatTurn=sr29ContinueLongCastCombatTurn;
}
window.__SR35_TEST={
 version:SR35_VERSION,ledgerSchema:SR35_LEDGER_SCHEMA,
 legacySkillCheck:(...args)=>sr7SkillCheck(...args),v7ExploreAction:(...args)=>sr7ExploreAction(...args),v5TacticalAction:(...args)=>sr5TacticalAction(...args),v5DowntimeAction:(...args)=>sr5RunDowntime(...args),v5SocialAction:(...args)=>sr5SocialAction(...args),
 soloCompanionTurn:(...args)=>sr10CompanionTurn(...args),multiplayerClassPower:(...args)=>sr12ClassPower(...args),runClassFeature:(...args)=>sr14RunFeature(...args),
 planResourceSpend:sr35PlanResourceSpend,planResourceReset:sr35PlanResourceReset,
 planPurchase:sr35PlanPurchase,planInventorySell:sr35PlanInventorySell,
 planInventoryEquip:sr35PlanInventoryEquip,planInventoryConsume:sr35PlanInventoryConsume,
 planInventoryAdd:sr35PlanInventoryAdd,planMaterialAdd:sr35PlanMaterialAdd,planSupplyConsume:sr35PlanSupplyConsume,
 planMaterialComponent:sr35PlanMaterialComponent,planMagicItemAdd:sr35PlanMagicItemAdd,
 planMaterialSpend:sr35PlanMaterialSpend,planContentImport:sr35PlanContentImport,
 planDomainCommand:sr35PlanDomainCommand,pureCombatHandlers:Object.freeze({attack:sr35PureAttackHandler,spell:sr35PureSpellHandler,damage:sr35PureDamageHandler,healing:sr35PureHealingHandler,deathSave:sr35PureDeathSaveHandler,movement:sr35PureMovementHandler}),planRulesProvenance:sr35PlanRulesProvenance,
 evaluateAuthorization:sr35EvaluateAuthorization,
 validateContentPack:sr35ValidateContentPack,hashContentPack:sr35HashContentPack,
 contentRegistry:()=>sr35Copy(SR35_CONTENT_REGISTRY),
 importContentPack:sr35ImportContentPack,ensureLedger:sr35EnsureLedger,
 snapshotWorld:sr35WorldSnapshot,worldDiff:sr35WorldDiff,rulesSnapshot:sr35RulesSnapshot,
 authorize:sr35AuthorizationDecision,diagnostics:sr35DomainDiagnostics,
 mutationLedger:()=>sr35EnsureLedger()?.events||[],contentPacks:()=>sr35EnsureLedger()?.contentPacks||[],
 auditedMutators:SR35_AUDITED_MUTATORS,nonGameplayMutators:SR35_NON_GAMEPLAY_MUTATORS,
 compactTransactions:sr35CompactTransactions,
 buy:(...args)=>buy(...args),equip:(...args)=>equip(...args),useItem:(...args)=>useItem(...args),
 sellItem:(...args)=>sellItem(...args),addItem:(...args)=>addItem(...args),usePotion:(...args)=>usePotion(...args),
 consumeMaterialComponent:(...args)=>sr29ConsumeMaterialComponent(...args),consumeSupply:(...args)=>sr20ConsumeSupply(...args),
 addSupply:(...args)=>sr20AddSupply(...args),craft:(...args)=>srCraft(...args),craftAdvanced:(...args)=>sr7Craft(...args),
 addMagicItem:(...args)=>sr5AddMagicItem(...args),consumeMultiplayerPotion:(...args)=>sr12Potion(...args),
 spendMaterials:(...args)=>srSpendMaterials(...args),addMaterial:(...args)=>srAddMaterial(...args),
 longRest:(...args)=>longRest(...args),shortRest:(...args)=>shortRest(...args),
 spendResource:(...args)=>sr14Spend(...args),
 refreshResources:(...args)=>sr134RefreshResources(...args),
 ensureCharacterResources:character=>sr15EnsureCharacter(character),
 resetSoloTurn:(...args)=>sr10ResetHeroTurn(...args),
 beginHeroTurn:player=>sr12BeginHeroTurn(player),
 endRound:()=>sr12EndRound(),
 setRulesProfile:id=>sr25SetCampaignProfile(state.campaign,id),
 setHouseRule:(key,enabled)=>sr25SetHouseRule(state.campaign,key,enabled),
 resolveD20:input=>sr25ResolveD20(input),
 attachHostConnection:conn=>sr4AttachHostConnection(conn),
 hostSnapshot:()=>sr12Snapshot(),broadcastSnapshot:()=>sr4HostSnapshot(),sessionFor:id=>SR12.sessions.get(id),
 validatePlayerAction:(message,player)=>sr12ValidPlayerAction(message,player),
 hostApply:(player,message)=>sr12HostApply(player,message)
};
window.sr35ImportContentPack=sr35ImportContentPack;
