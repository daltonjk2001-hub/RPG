const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'Solo_Realms_V18_Main.html'), 'utf8');
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(match => match[1].trim());
if (scripts.length !== 1) throw new Error('Expected one self-contained game runtime.');
const pwaHtml = fs.readFileSync(path.join(root, 'pwa', 'index.html'), 'utf8');
const pagesHtml = fs.readFileSync(path.join(root, 'docs', 'index.html'), 'utf8');
const runtimeSource = fs.readFileSync(path.join(root, 'source', 'solo_realms_v18.js'), 'utf8');
const pwaServiceWorker = fs.readFileSync(path.join(root, 'pwa', 'sw.js'), 'utf8');
const pagesServiceWorker = fs.readFileSync(path.join(root, 'docs', 'sw.js'), 'utf8');

const nodes = new Map();
const documentListeners = [];
function element(id = '') {
  return {
    id, value: '', checked: false, dataset: {}, style: {}, children: [],
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener() {}, removeEventListener() {}, appendChild(child) { this.children.push(child); },
    setAttribute() {}, getAttribute() { return null; }, focus() {}, closest() { return null; },
    querySelector() { return null; }, querySelectorAll() { return []; },
    click() {}, remove() {}
  };
}
const app = element('app');
const body = element('body');
const head = element('head');
nodes.set('app', app);
const document = {
  title: '', body, head,
  getElementById(id) { return nodes.get(id) || null; },
  querySelector() { return null; },
  querySelectorAll() { return []; },
  createElement(tag) { return element(tag); },
  addEventListener(type, callback, capture) { documentListeners.push({ type, callback, capture }); }
};
const storage = new Map();
const session = new Map();
const math = Object.create(Math);
math.random = () => 0.49;
const context = {
  console, document, window: {}, location: { protocol: 'https:', search: '', href: 'https://example.invalid/' },
  localStorage: { getItem(key) { return storage.get(key) || null; }, setItem(key, value) { storage.set(key, String(value)); }, removeItem(key) { storage.delete(key); } },
  sessionStorage: { getItem(key) { return session.get(key) || null; }, setItem(key, value) { session.set(key, String(value)); }, removeItem(key) { session.delete(key); } },
  URLSearchParams, URL, Blob, FileReader: function() {}, setTimeout, clearTimeout, Math: math, Date, JSON,
  Map, Set, Array, Object, String, Number, Boolean, RegExp, Error, Promise, Intl,
  performance: { now: () => 0 }, navigator: { onLine: true },
  crypto: require('node:crypto').webcrypto, AbortController,
  fetch: async () => { throw Error('Network disabled in V23 regression test'); }
};
context.globalThis = context;
vm.runInNewContext(scripts[0], context, { timeout: 60000, filename: 'Solo_Realms_V23_Director' });

const T = context.__SR23_TEST;
const T18 = context.__SR18_TEST;
const T20 = context.__SR20_TEST;
const T21 = context.__SR21_TEST;
if (!T || !T18 || !T20 || !T21) throw new Error('V18/V20/V21/V23 test interfaces missing.');

const checks = [];
const assert = (name, pass, detail = '') => checks.push({ name, pass: !!pass, detail });
const hero = (level = 5) => ({
  name: 'Director Tester', classId: 'Rogue', ancestry: 'Human', level,
  classLevels: { Rogue: level }, hp: 30, maxHp: 30, xp: 0, gold: 20,
  stats: { STR: 10, DEX: 16, CON: 12, INT: 14, WIS: 12, CHA: 10 },
  proficiencies: ['Stealth', 'Investigation', 'Deception', 'Persuasion', 'Survival'],
  expertise: ['Stealth'],
  inventory: [
    { name: 'Rations', type: 'supply', count: 8 },
    { name: 'Waterskin', type: 'supply', count: 8 }
  ],
  spells: [], conditions: [], activeEffects: []
});
const reset = () => {
  T.state = {
    character: hero(),
    campaign: {
      day: 1, chapter: 1, region: 'Ashen Vale', location: 'Old Road',
      title: 'The Lost Cistern',
      npcs: [{ id: 'mara', name: 'Mara Venn', role: 'Innkeeper', faction: 'Free Traders', relationship: 0 }],
      companions: [], sideQuests: [],
      mainQuest: { title: 'Find the hidden cistern', goal: 'Search the old watchtower and question its keeper', progress: 0, target: 2 }
    },
    log: [], combat: null, view: 'adventure'
  };
  T.ensure();
  T20.ensure();
};

try {
  reset();
  assert('V23 module version is present', T.version === '23.0.0');
  const modelFallback = T.plan('I persuade Mara Venn to reveal what she knows.');
  const nestedRuling = T.extractModelPlan(JSON.stringify({ reply: JSON.stringify({ mode: 'social', requiresCheck: true, skill: 'Persuasion', dc: 15, reason: 'The keeper is hesitant.' }) }));
  assert('Connected Director ruling parser unwraps the established conversation reply envelope', nestedRuling?.mode === 'social' && nestedRuling?.skill === 'Persuasion' && nestedRuling?.dc === 15);
  assert('Connected Director ruling parser rejects non-JSON reply text', T.extractModelPlan(JSON.stringify({ reply: 'I would ask for Persuasion.' })) === null);
  const modelPlan = T.validateModelPlan({ mode: 'social', requiresCheck: true, skill: 'Persuasion', dc: 20, reason: 'Mara has a reason to withhold the information.' }, 'I persuade Mara Venn to reveal what she knows.', modelFallback);
  assert('A valid connected-Director ruling is accepted as a structured plan', modelPlan.source === 'connected-model' && modelPlan.mode === 'social' && modelPlan.skill === 'Persuasion' && modelPlan.dc === 20);
  const invalidSkillPlan = T.validateModelPlan({ mode: 'social', requiresCheck: true, skill: 'Arcane Persuasion', dc: 20 }, 'I persuade Mara Venn to reveal what she knows.', modelFallback);
  assert('An invalid model skill is rejected in favor of the local ruling', invalidSkillPlan.source !== 'connected-model' && invalidSkillPlan.skill === modelFallback.skill);
  const invalidDCPlan = T.validateModelPlan({ mode: 'social', requiresCheck: true, skill: 'Persuasion', dc: 12 }, 'I persuade Mara Venn to reveal what she knows.', modelFallback);
  assert('A model DC outside the standard scale is rejected', invalidDCPlan.source !== 'connected-model' && invalidDCPlan.dc === modelFallback.dc);
  const rulingPrompt = T.buildRulingPrompt('I persuade Mara Venn to reveal what she knows.', modelFallback, { campaign: { title: 'The Lost Cistern' } });
  assert('The connected Director prompt forbids skill-check substitution for attacks and spell attacks', rulingPrompt.includes('weapon attack, spell attack, saving throw') && rulingPrompt.includes('Do not roll dice.'));
  const memoryPrompt = T.buildRulingPrompt('I ask Mara Venn about the silver key.', modelFallback, {}, [{ day: 2, target: 'Mara Venn', action: 'I promised Mara I would return the silver key.' }]);
  assert('Connected Director prompts include action-relevant continuity events', memoryPrompt.includes('Relevant prior events') && memoryPrompt.includes('silver key'));
  const failedSocialPrompt = T.buildNarrationPrompt(
    { action: 'I persuade Mara Venn to reveal the hidden route.', mode: 'social', noRoll: false, success: false, target: 'Mara Venn', skill: 'Persuasion', dc: 20, die: 8, total: 11 },
    { target: 'Mara Venn', reason: 'The keeper resists.' },
    { campaign: { npcs: [{ name: 'Mara Venn', relationship: -1 }] } },
    []
  );
  assert('Failed social narration explicitly prevents NPC agreement or compliance', failedSocialPrompt.includes('SOCIAL CHECK FAILED') && /do not narrate the NPC agreeing, complying/i.test(failedSocialPrompt));
  assert('Failed social narration cannot invent disclosure, confession, surrender, or an item handover', /revealing the requested information/.test(failedSocialPrompt) && /handing over an item/.test(failedSocialPrompt));
  assert('Failed social narration is instructed to reflect only recorded relationship and suspicion changes', /Reflect only relationship\/suspicion changes present in the supplied state/.test(failedSocialPrompt));
  const successfulSocialPrompt = T.buildNarrationPrompt(
    { action: 'I persuade Mara Venn to reveal the hidden route.', mode: 'social', noRoll: false, success: true, target: 'Mara Venn', skill: 'Persuasion', dc: 15, die: 18, total: 21 },
    { target: 'Mara Venn', reason: 'The keeper is receptive.' },
    { campaign: { npcs: [{ name: 'Mara Venn', relationship: 1, knownFacts: ['The route is under the old cistern.'] }] } },
    []
  );
  assert('Successful social narration does not assume automatic consent, allegiance, or quest completion', successfulSocialPrompt.includes('SOCIAL CHECK SUCCEEDED') && /not mind control/.test(successfulSocialPrompt) && /quest completion/.test(successfulSocialPrompt));
  const routineSocialPrompt = T.buildNarrationPrompt(
    { action: 'I ask Mara Venn about the weather.', mode: 'social', noRoll: true, target: 'Mara Venn' },
    { target: 'Mara Venn' }, {}, []
  );
  assert('Routine no-roll conversation is not allowed to invent relationship changes', routineSocialPrompt.includes('A routine no-roll conversation does not change relationship'));

  const riskyFallback = T.plan('I sneak past the armed sentries while they watch the only doorway.');
  const modelWaiver = T.validateModelPlan({ mode: 'exploration', requiresCheck: false, skill: null, dc: null, reason: 'This should be easy.' }, 'I sneak past the armed sentries while they watch the only doorway.', riskyFallback);
  assert('A connected model cannot waive a check when the local rules identify meaningful risk', modelWaiver.source !== 'connected-model' && modelWaiver.requiresCheck === true && modelWaiver.skill === riskyFallback.skill);
  const modelDCTooEasy = T.validateModelPlan({ mode: 'exploration', requiresCheck: true, skill: riskyFallback.skill, dc: Math.max(5, riskyFallback.dc - 10), reason: 'I will call this trivial.' }, 'I sneak past the armed sentries while they watch the only doorway.', riskyFallback);
  assert('A connected model cannot collapse a locally hard check by more than one DC band', modelDCTooEasy.source !== 'connected-model' && modelDCTooEasy.dc === riskyFallback.dc);
  const modelDCTooHard = T.validateModelPlan({ mode: 'exploration', requiresCheck: true, skill: riskyFallback.skill, dc: Math.min(30, riskyFallback.dc + 10), reason: 'I will make this nearly impossible.' }, 'I sneak past the armed sentries while they watch the only doorway.', riskyFallback);
  assert('A connected model cannot inflate a locally calibrated check by more than one DC band', modelDCTooHard.source !== 'connected-model' && modelDCTooHard.dc === riskyFallback.dc);
  const modelDCOneBand = T.validateModelPlan({ mode: 'exploration', requiresCheck: true, skill: riskyFallback.skill, dc: Math.min(30, riskyFallback.dc + 5), reason: 'The sentries have a clear line of sight and the only exit is watched.' }, 'I sneak past the armed sentries while they watch the only doorway.', riskyFallback);
  assert('A connected model may still refine a DC by one standard band when it explains the fiction', modelDCOneBand.source === 'connected-model' && modelDCOneBand.dc === Math.min(30, riskyFallback.dc + 5));
  const impossiblePlan = T.plan('I jump to the moon with no magic or equipment.');
  assert('Clearly impossible physical feats are identified before any ability check is rolled', impossiblePlan.impossible === true && impossiblePlan.requiresCheck === false && /beyond ordinary physical reach/.test(impossiblePlan.reason));
  assert('An explicitly stated teleportation spell bypasses only the ordinary-physics impossibility guard', T.impossibleReason('I jump to the moon using a teleportation spell.') === '');
  assert('An extraordinary method is not silently converted into an impossible physical attempt', T.plan('I jump to the moon using a teleportation spell.').impossible === false);
  assert('A negative mention of magic does not bypass the impossibility guard', T.impossibleReason('I jump to the moon with no magic or equipment.') !== '');
  assert('A negated teleportation method does not bypass the impossibility guard', T.impossibleReason('I jump to the moon without using a teleportation spell.') !== '');
  assert('An expressly magical method can prevent a false bare-handed material rejection', T.impossibleReason('I smash through solid steel with an enchanted strength gauntlet.') === '');
  const compoundAction = 'I sneak past the armed sentries, then pick the lock, then steal the key.';
  const compoundSteps = T.multiStepActions(compoundAction);
  assert('Clearly sequenced risky actions are separated into individual steps', compoundSteps.length === 3 && /sneak past/.test(compoundSteps[0]) && /pick the lock/.test(compoundSteps[1]) && /steal the key/.test(compoundSteps[2]));
  const implicitCommaSteps=T.multiStepActions('I sneak past the armed sentries, pick the lock, steal the key.');
  assert('Independent risky actions joined only by commas are separated into steps',implicitCommaSteps.length===3&&/sneak past/.test(implicitCommaSteps[0])&&/pick the lock/.test(implicitCommaSteps[1])&&/steal the key/.test(implicitCommaSteps[2]));
  const implicitAndSteps=T.multiStepActions('I search the room and inspect the altar.');
  assert('Independent risky actions joined by “and” are separated without requiring “then”',implicitAndSteps.length===2&&/search the room/i.test(implicitAndSteps[0])&&/inspect the altar/i.test(implicitAndSteps[1]));
  assert('A descriptive comma does not split one action into multiple steps',T.multiStepActions('I inspect the old, cracked altar for hidden seams.').length===0);
  assert('An NPC action after a comma is not misclassified as a second player action',T.multiStepActions('I search the room, and Mara asks whether the door is safe.').length===0);
  assert('Quoted independent verbs are ignored unless explicitly declared as the player action',T.multiStepActions('I search the room, then Mara says “pick the lock and steal the key.”').length===0);
  assert('A check-worthy conversation followed by a routine question is not split into multiple risky steps', T.multiStepActions('I persuade Mara to tell me what happened, then ask which road she took.').length === 0);
  assert('Negated actions are not counted as part of a consequential sequence', T.multiStepActions("I do not attack the guard; I persuade him to let us pass.").length === 0);
  reset();
  let compoundRejected = false;
  try { T.resolve(compoundAction, { roll: 20 }); } catch (error) { compoundRejected = /multiple consequential actions/.test(error.message) && /sneak past/.test(error.message); }
  assert('A compound sequence is stopped before one roll can resolve every step', compoundRejected && T.state.campaign.sr23.events.length === 0);
  const restFallback = T.plan('We make camp and rest for the night.');
  const restModelPlan = T.validateModelPlan({ mode: 'survival', requiresCheck: true, skill: 'Survival', dc: 25 }, 'We make camp and rest for the night.', restFallback);
  assert('A model cannot turn a normal long rest into an ability check', restModelPlan.noRoll === true && restModelPlan.skill === null);
  assert('V23 Director module is included in the standalone runtime', scripts[0].includes("const SR23_VERSION = '23.0.0';"));
  assert('V23 Director module is included in the PWA runtime', pwaHtml.includes("const SR23_VERSION = '23.0.0';"));
  assert('V23 Director module is included in the GitHub Pages runtime', pagesHtml.includes("const SR23_VERSION = '23.0.0';"));
  assert('V23 Director source is included in the canonical assembled runtime', runtimeSource.includes("const SR23_VERSION = '23.0.0';"));
  assert('The PWA service worker uses a fresh V29 cache namespace', /solo-realms-systems-v29-[a-f0-9]+/.test(pwaServiceWorker));
  assert('GitHub Pages receives the same V25 service-worker cache namespace', pagesServiceWorker === pwaServiceWorker);
  assert('Negated attack is ignored when the player chooses persuasion instead', T.inferIntent("I don't attack the guard; I try to persuade him to let us pass.").mode === 'social');
  assert('A contraction such as won’t does not classify a refused attack as tactical', T.inferIntent("I won't attack the guard; I persuade him to let us pass.").mode === 'social');
  assert('A refused attack does not trigger dedicated Combat controls', T.requiresDedicatedCombatAction("I won't attack the guard; I persuade him instead.") === false);
  assert('An unavailable spell cast is not routed to the Spells controls', T.requiresDedicatedCombatAction("I can't cast Fireball; I ask the wizard for help.") === false);
  assert('Explicit refusal wording is treated as a negation of the following combat verb', T.requiresDedicatedCombatAction('I refuse to attack the captain.') === false);

  const quotedAttack = "I tell the guard, 'I attack the captain.'";
  const quotedAttackIntent = T.inferIntent(quotedAttack);
  assert('An attack inside quoted dialogue is not classified as the player attacking', quotedAttackIntent.mode === 'social' && quotedAttackIntent.verb === 'tell');
  assert('Quoted attack dialogue does not route to dedicated Combat controls', T.requiresDedicatedCombatAction(quotedAttack) === false);
  assert('Quoted impossible claims do not trigger the physical-impossibility guard', T.impossibleReason("I read the sign: 'Jump to the moon with no magic or equipment.'") === '');
  assert('Quoted risky wording does not force an ability check', T.plan("I quote the warning: 'sneak past the sentries and steal the key.'").noRoll === true);
  assert('Quoted sequencing words do not create a multi-step action sequence', T.multiStepActions("I tell Mara: 'Sneak past the sentries, then pick the lock.'").length === 0);
  assert('Apostrophes in contractions do not begin a quotation or hide unquoted actions', T.inferIntent("I don't attack; I persuade the guard to open the gate.").mode === 'social');
  assert('Smart quotation marks are also ignored when detecting declared actions', T.requiresDedicatedCombatAction('I warn the guard, “I attack the captain.”') === false);
  assert('Quoted words remain part of intent when the player explicitly declares them as their action', T.plan('I try to "sneak past the armed sentries while they watch the only doorway."').requiresCheck === true);
  assert('A quoted attack remains a combat action when the player explicitly declares it', T.requiresDedicatedCombatAction('I will "attack the captain."') === true);
  assert('A player who says they are going to cast a spell is routed to the spell controls', T.requiresDedicatedCombatAction('I am going to "cast Fireball at the captain."') === true);
  assert('A player who decides to attack is routed to the combat controls', T.requiresDedicatedCombatAction('I decide to "attack the captain."') === true);

  assert('A quoted attack inside reported dialogue remains context rather than player intent', T.requiresDedicatedCombatAction('I tell Mara, "I will attack the captain."') === false);
  assert('Explicitly declared quoted steps remain visible to multi-step detection', T.multiStepActions('I search the room, then I choose to "pick the lock".').length === 2);

  assert('A direct attack is classified as tactical', T.inferIntent('I attack the bandit').mode === 'tactical');
  assert('Weapon attacks are not adjudicated as ability checks in the free-form action form', T.requiresDedicatedCombatAction('I attack the bandit'));
  assert('Spell casts are routed to their dedicated resolver', T.requiresDedicatedCombatAction('I cast Fireball at the ogre'));
  assert('Asking an NPC whether they can cast a spell is not mistaken for the player casting', T.requiresDedicatedCombatAction('I ask Mara whether she can cast Fireball.') === false);
  assert('Discussing an enemy attack does not route the player to Combat controls', T.requiresDedicatedCombatAction('I discuss the bandit’s attack pattern with Mara.') === false);
  const discussionOfCombat = T.plan('I discuss the bandit’s attack pattern with Mara.');
  assert('Discussing an enemy attack is treated as a routine social interaction, not a tactical move', discussionOfCombat.detectedMode === 'social' && discussionOfCombat.noRoll === true);
  const enemyAction = T.inferIntent('The guard attacks me from behind.');
  assert('An enemy action is not classified as the player making a tactical attack', enemyAction.mode !== 'tactical' && enemyAction.verb === '');
  const namedNpcAction = T.inferIntent('Mara Venn casts Fireball at the bandit.');
  assert('A known NPC acting in a sentence is not treated as the player casting a spell', namedNpcAction.mode !== 'tactical' && namedNpcAction.verb === '');
  assert('First-person player combat intent remains tactical', T.inferIntent('I attack the guard.').mode === 'tactical');
  assert('First-person player intent after an enemy action is still recognized', T.inferIntent('The guard attacks me; I attack him back.').mode === 'tactical');

  assert('A creature attacking the player is not treated as the player attacking', T.requiresDedicatedCombatAction('The guard attacks me from behind.') === false);
  assert('A player explicitly using a teleportation spell is routed to Spells', T.requiresDedicatedCombatAction('I use a teleportation spell to reach the distant tower.') === true);
  assert('A player explicitly teleporting by a spell is routed to Spells', T.requiresDedicatedCombatAction('I teleport to the tower using my spell.') === true);
  assert('A reported intention to attack in unquoted speech is not itself a combat action', T.requiresDedicatedCombatAction('I tell Mara that I will attack the captain tomorrow.') === false);
  assert('A player directly declaring an attack with natural auxiliaries still routes to Combat', T.requiresDedicatedCombatAction('I am going to attack the captain.') === true);
  assert('Negated spell use does not route the player to Spells', T.requiresDedicatedCombatAction("I won't use a teleportation spell.") === false);

  assert('A negated attack does not force the combat resolver', !T.requiresDedicatedCombatAction("I don't attack the guard; I persuade him instead"));
  assert('Connected model adjudication is installed as a document-level capture handler', documentListeners.some(item => item.type === 'submit' && item.capture === true));
  assert('An investigation is classified as exploration', T.inferIntent('I investigate the muddy tracks').mode === 'exploration');
  assert('A safe road journey is classified as travel', T.plan('We travel along the open road to the next village').mode === 'travel');
  assert('A routine social question does not force a check', T.plan('I ask Mara Venn about the weather').noRoll === true);
  assert('The phrase “the rest of the map” is not mistaken for a rest action', T.plan('I ask Mara to show me the rest of the map').mode === 'campaign');
  assert('A persuasive request calls for an ability check', T.plan('I persuade the gate guard to let us pass').requiresCheck === true);
  assert('The Director selects the relevant Persuasion skill', T.plan('I persuade the gate guard to let us pass').skill === 'Persuasion');
  assert('Inspecting physical evidence selects Investigation, not wilderness tracking', T.skillFor('exploration', 'I inspect the broken stonework for concealed tracks') === 'Investigation');
  assert('Following a trail selects Survival', T.skillFor('exploration', 'I follow the tracks into the woods') === 'Survival');
  assert('A deception attempt calls for a check', T.plan('I lie to Mara Venn about the stolen keys').requiresCheck === true);
  assert('The Director selects Deception for a lie', T.plan('I lie to Mara Venn about the stolen keys').skill === 'Deception');
  assert('A dangerous river crossing calls for a check', T.plan('We cross a raging river during a storm').requiresCheck === true);
  assert('Sneaking in a clearly empty, unobserved area does not create a pointless Stealth check', T.plan('I sneak across the empty courtyard in daylight; no one is nearby.').noRoll === true);
  assert('Walking up an ordinary staircase does not create a pointless Athletics check', T.plan('I climb the stone staircase to the upper hall.').noRoll === true);
  assert('Crossing a shallow stream on stable stepping stones is routine', T.plan('I cross the shallow stream on stable stepping stones.').noRoll === true);
  assert('Crossing a sturdy ordinary bridge does not force an Athletics check', T.plan('I cross the sturdy stone bridge on a clear day.').noRoll === true);
  assert('Wading across a calm shallow river is routine without a stated hazard', T.plan('I wade across the shallow river in calm water.').noRoll === true);
  assert('Swimming in a calm lake does not automatically force a check', T.plan('I swim in the calm lake near the shore.').noRoll === true);
  assert('A strong current still creates a meaningful crossing hazard', T.plan('I swim across the river with a strong current.').requiresCheck === true);
  assert('Rapids still create a meaningful swimming hazard', T.plan('I swim through the rapids.').requiresCheck === true);

  assert('A damaged bridge remains a meaningful traversal hazard', T.plan('I cross the damaged bridge over the deep ravine.').requiresCheck === true);

  assert('A guarded stealth route still requires a check', T.plan('I sneak past the armed sentries while they watch the only doorway.').requiresCheck === true);
  assert('A difficult exposed climb still requires a check', T.plan('I climb the sheer cliff during a storm.').requiresCheck === true);
  assert('Swimming through deep, fast-flowing water still requires a check', T.plan('I swim across the deep, fast-flowing river.').requiresCheck === true);
  assert('A one-off climb is a local action, not a four-hour journey', T.plan('I climb the stone staircase to the upper hall.').mode === 'campaign' && T.plan('I climb the stone staircase to the upper hall.').detectedMode === 'travel');
  assert('A one-off hazardous river crossing is checked without becoming a full travel watch', T.plan('I cross the raging river during a storm.').mode === 'campaign' && T.plan('I cross the raging river during a storm.').requiresCheck === true);
  assert('Explicit journey progression remains travel mode', T.plan('We hike along the mountain road to the next village.').mode === 'travel');
  const localTraversalFallback = T.plan('I climb the stone staircase to the upper hall.');
  const modelTravelLeak = T.validateModelPlan({ mode: 'travel', requiresCheck: false, skill: null, dc: null, reason: 'Advance four hours.' }, 'I climb the stone staircase to the upper hall.', localTraversalFallback);
  assert('A connected model cannot turn a one-off local climb into a supply-consuming travel watch', modelTravelLeak.source !== 'connected-model' && modelTravelLeak.mode === 'campaign');
  const journeyFallback = T.plan('We travel along the open road to the next village.');
  const modelTravelDowngrade = T.validateModelPlan({ mode: 'campaign', requiresCheck: false, skill: null, dc: null, reason: 'Do not spend supplies.' }, 'We travel along the open road to the next village.', journeyFallback);
  assert('A connected model cannot erase the time and supply costs of an established journey', modelTravelDowngrade.source !== 'connected-model' && modelTravelDowngrade.mode === 'travel');

  const cliffPlan = T.plan('I climb the sheer cliff during a storm.');
  assert('A hazardous local climb selects Athletics without becoming a full travel watch', cliffPlan.detectedMode === 'travel' && cliffPlan.mode === 'campaign' && cliffPlan.skill === 'Athletics' && cliffPlan.requiresCheck === true);
  const swimPlan = T.plan('I swim across the deep, fast-flowing river.');
  assert('A hazardous local swim selects Athletics rather than Survival or a full travel watch', swimPlan.detectedMode === 'travel' && swimPlan.mode === 'campaign' && swimPlan.skill === 'Athletics' && swimPlan.requiresCheck === true);
  const leapPlan = T.plan('I leap across the wide chasm.');
  assert('A hazardous local leap selects Athletics without consuming a journey watch', leapPlan.detectedMode === 'travel' && leapPlan.mode === 'campaign' && leapPlan.skill === 'Athletics' && leapPlan.requiresCheck === true);


  assert('The 2024-style typical DC scale is used for a hard task', T.dcFor('I cross a dangerous, collapsing bridge') === 20);
  assert('A sheer cliff uses the hard DC band even without an adjective like dangerous', T.dcFor('I climb the sheer cliff during a storm.') === 20);
  assert('A wide chasm is treated as a hard physical gap rather than an ordinary jump', T.dcFor('I leap across the wide chasm.') === 20);
  assert('A deep fast-flowing river uses the hard DC band', T.dcFor('I swim across the deep, fast-flowing river.') === 20);
  assert('A deep fast-flowing river without punctuation also uses the hard DC band', T.dcFor('I swim across the deep fast-flowing river.') === 20);
  assert('A deep and fast-flowing river uses the hard DC band', T.dcFor('I swim across the deep and fast-flowing river.') === 20);

  assert('A slippery exposed ledge is treated as a hard traversal hazard', T.dcFor('I cross the slippery narrow exposed ledge.') === 20);

  assert('A very easy task maps to DC 5 before the broad easy match', T.dcFor('I complete a very easy, obvious task') === 5);
  assert('An easy task maps to DC 10', T.dcFor('I complete an easy task') === 10);
  assert('A nearly impossible task receives DC 30', T.dcFor('I attempt a nearly impossible feat') === 30);
  assert('A simple unopposed action is not forced into an ability check', T.plan('I open the unlocked wooden door').noRoll === true);
  assert('Attempting to unlock a secured door remains eligible for a check', T.plan('I unlock the locked door while the guard watches').requiresCheck === true);
  assert('The adjective unlocked does not become a false risk trigger', T.plan('I open the unlocked wooden door').noRoll === true);
  assert('An explicit player DC override can deliberately request a check', (() => {
    reset();
    const forced = T.resolve('I open the unlocked wooden door.', { dc: 20, roll: 15 });
    return forced.noRoll === false && forced.dc === 20;
  })());

  reset();
  let impossibleRejected = false;
  try { T.resolve('I jump to the moon with no magic or equipment.'); } catch (error) { impossibleRejected = /beyond ordinary physical reach/.test(error.message); }
  assert('An impossible attempt is explained and rejected instead of becoming possible on a high die roll', impossibleRejected);

  reset();
  let attackRejected = false;
  try { T.resolve('I attack the bandit'); } catch (error) { attackRejected = /dedicated Combat or Spells controls/.test(error.message); }
  assert('The local adjudicator refuses to fake an ability check for a weapon attack', attackRejected);

  reset();
  const watchBeforeLocalClimb = T.state.campaign.sr20.clock.watch;
  const rationsBeforeLocalClimb = T.state.character.inventory.find(item => item.name === 'Rations')?.count;
  const waterBeforeLocalClimb = T.state.character.inventory.find(item => item.name === 'Waterskin')?.count;
  const localClimb = T.resolve('I climb the stone staircase to the upper hall.');
  assert('A harmless staircase climb resolves without a roll or travel-watch advance', localClimb.noRoll === true && localClimb.mode === 'campaign' && T.state.campaign.sr20.clock.watch === watchBeforeLocalClimb);
  assert('A harmless staircase climb does not consume food or water', T.state.character.inventory.find(item => item.name === 'Rations')?.count === rationsBeforeLocalClimb && T.state.character.inventory.find(item => item.name === 'Waterskin')?.count === waterBeforeLocalClimb);

  reset();
  const watchBeforeRiskyClimb = T.state.campaign.sr20.clock.watch;
  const riskyClimb = T.resolve('I climb the sheer cliff during a storm.', { roll: 15 });
  assert('A hazardous local climb still rolls Athletics without advancing a four-hour travel watch', riskyClimb.noRoll === false && riskyClimb.mode === 'campaign' && riskyClimb.skill === 'Athletics' && T.state.campaign.sr20.clock.watch === watchBeforeRiskyClimb);

  reset();
  const safeTravel = T.resolve('We travel along the open road to the next village.');
  assert('Safe travel resolves without rolling', safeTravel.noRoll === true && safeTravel.die === null);
  assert('Safe travel still advances the journey clock', T.state.campaign.sr20.clock.watch === 1);
  assert('Safe travel does not falsely advance a quest objective', (T.state.campaign.sr20.objectives || []).every(item => item.progress === 0));

  reset();
  const shortTalk = T.resolve('I ask Mara Venn about the weather.');
  assert('Routine conversation resolves without an artificial social check', shortTalk.noRoll === true && shortTalk.mode === 'campaign');
  assert('Routine conversation does not farm NPC relationship points', Number(T.state.campaign.npcs[0].sr20?.relationship || 0) === 0);

  reset();
  const connectedPlan = T.validateModelPlan({ mode: 'social', requiresCheck: true, skill: 'Persuasion', dc: 20, reason: 'The keeper is reluctant.' }, 'I persuade Mara Venn to tell me what she saw.', T.plan('I persuade Mara Venn to tell me what she saw.'));
  const connectedOutcome = T.resolve('I persuade Mara Venn to tell me what she saw.', { directorPlan: connectedPlan, roll: 15 });
  assert('A valid connected ruling is passed into the deterministic rules resolver', connectedOutcome.rulingSource === 'connected-model' && connectedOutcome.dc === 20);

  reset();
  const check = T.resolve('I persuade Mara Venn to tell me what she saw.', { roll: 15 });
  assert('A meaningful social action uses a deterministic engine check', check.noRoll === false && check.skill === 'Persuasion' && Number.isFinite(check.dc));
  assert('Character proficiency is still applied by the existing rules engine', check.bonus.proficiency > 0);
  assert('The Director ruling is recorded with the action', String(check.ruling || '').includes('ability check'));
  assert('A structured continuity event is recorded', T.state.campaign.sr23.events.length === 1 && T.state.campaign.sr23.events[0].action === check.action);
  assert('Continuity records preserve the ruling source and rationale', T.state.campaign.sr23.events[0].rulingSource === 'local-rules' && !!T.state.campaign.sr23.events[0].reason);
  
  reset();
  const failedPersuasion = T.resolve('I persuade Mara Venn to tell me what she saw.', { dc: 30, roll: 1 });
  const mara = T.state.campaign.npcs.find(npc => npc.name === 'Mara Venn');
  const failedSocialConsequence = T.state.campaign.sr20.consequences?.[0];
  assert('A failed social check applies the recorded relationship consequence to its named NPC', failedPersuasion.success === false && failedPersuasion.target === 'Mara Venn' && Number(mara?.sr20?.relationship) === -1);
  assert('A failed Director action persists an unresolved complication before narration is shown', failedSocialConsequence?.status === 'unresolved' && String(failedSocialConsequence.text || '').includes('persuade Mara Venn'));
  assert('Failure narration describes the actual social consequence without inventing time loss', failedPersuasion.narrative.includes('Mara Venn') && /regard for you worsens/i.test(failedPersuasion.narrative) && !/time passes|travel time|watch advances/i.test(failedPersuasion.narrative));
  const failurePanel=T.panel();
  assert('A failed action is visible in the Adventure panel as an actionable complication',failurePanel.includes('Outstanding complications')&&failurePanel.includes(failedSocialConsequence.text)&&failurePanel.includes('Mark addressed'));


  reset();
  T.state.campaign.sr20.objectives = [{
    id: 'tower', type: 'main', title: 'Investigate the watchtower',
    detail: 'Look at the watchtower and inspect it with a lantern', progress: 0, goal: 2, status: 'active'
  }];
  const freeAction = T.resolve('I describe the watchtower and lantern to Mara.');
  assert('A no-roll mention of objective details without a meaningful action cannot advance progress', freeAction.noRoll === true && T.state.campaign.sr20.objectives[0].progress === 0);

  reset();
  const routineKeeperQuestion=T.plan('I ask the keeper about the hidden cistern.');
  assert('A routine question about a hidden place does not create an automatic social check',routineKeeperQuestion.noRoll===true&&routineKeeperQuestion.requiresCheck===false);
  reset();
  T21.ensure();
  T.state.campaign.sr21.onboarding={step:1,complete:false,hidden:false,playerExperience:'auto'};
  const routineSocialForTutorial=T.resolve('I ask Mara Venn about the bridge.');
  assert('A routine no-roll conversation advances the social tutorial step using detected intent',routineSocialForTutorial.noRoll===true&&routineSocialForTutorial.mode==='campaign'&&T.state.campaign.sr21.onboarding.step===2);
  const mainObjective=T.state.campaign.sr20.objectives.find(x=>x.type==='main');
  mainObjective.detail='Question its keeper, then turn the hidden cistern wheel';
  mainObjective.goal=2;
  const firstObjectiveStep=T.resolve('I ask the keeper about the cistern.');
  assert('A meaningful routine step can advance the main story without forcing an artificial roll',firstObjectiveStep.noRoll===true&&mainObjective.progress===1&&mainObjective.status==='active');
  const objectiveSnapshot=T18.snapshot('V23 objective continuity');
  const objectiveRestored=T18.validateSave(JSON.parse(JSON.stringify(objectiveSnapshot)).state);
  assert('Objective progress and same-day action history survive Save Center validation',objectiveRestored.ok===true&&objectiveRestored.state.campaign.sr20.objectives.find(x=>x.id===mainObjective.id)?.progress===1&&Array.isArray(objectiveRestored.state.campaign.sr20.objectives.find(x=>x.id===mainObjective.id)?.progressKeys));
  if(objectiveRestored.ok)T.state=objectiveRestored.state;
  const resumedObjective=T.state.campaign.sr20.objectives.find(x=>x.type==='main');
  const paraphrasedRepeat=T.resolve('I question the keeper about the cistern.');
  assert('A paraphrase of the same step remains deduplicated after a save and reload',paraphrasedRepeat.noRoll===true&&resumedObjective.progress===1);
  const secondObjectiveStep=T.resolve('I turn the wheel at the cistern.');
  assert('A distinct no-roll objective step completes the story goal after reload',secondObjectiveStep.noRoll===true&&resumedObjective.progress===2&&resumedObjective.status==='completed'&&T.state.campaign.mainQuest.progress===2&&T.state.campaign.flags?.sr20MainObjectiveCompleted===true);
  const completedSessionPanel=T.panel();
  assert('Completing the main goal presents a clear next-session direction',completedSessionPanel.includes('The current story goal is complete')&&completedSessionPanel.includes('Outstanding complications'));

  reset();
  const rest = T.resolve('We make camp and rest for the night.');
  assert('Rest remains a no-check activity', rest.noRoll === true && rest.die === null);
  assert('An eight-hour rest advances two four-hour watches', T.state.campaign.sr20.clock.watch === 2);

  reset();
  T.record({ id: 'memory-1', day: 1, action: 'I promised Mara Venn I would repay the lost silver.', target: 'Mara Venn', mode: 'social', noRoll: true }, { action: 'I promised Mara Venn I would repay the lost silver.', mode: 'campaign', noRoll: true, checkType: 'none' });
  T.record({ id: 'memory-2', day: 2, action: 'I found unusual tracks beside the northern road.', target: '', mode: 'exploration', noRoll: false, success: true, skill: 'Survival', dc: 15 }, { action: 'I found unusual tracks beside the northern road.', mode: 'exploration', checkType: 'ability-check' });
  const remembered = T.retrieve('Mara Venn promise');
  assert('Continuity retrieval prioritizes relevant past interactions', remembered.length > 0 && remembered[0].target === 'Mara Venn' && remembered[0].tags.includes('promise'));
  const contextMemory = T.context().campaign.gameplayV23;
  assert('AI context includes bounded V23 continuity and its evidence policy', contextMemory.version === '23.0.0' && contextMemory.memoryPolicy.includes('hypotheses'));

  reset();
  for (let i = 0; i < 270; i++) {
    T.record({ id: 'event-' + i, day: i + 1, action: 'Recorded event ' + i, mode: 'campaign', noRoll: true }, { action: 'Recorded event ' + i, mode: 'campaign', noRoll: true, checkType: 'none' });
  }
  assert('Continuity memory is bounded and keeps the newest 240 events', T.state.campaign.sr23.events.length === 240 && T.state.campaign.sr23.events[239].id === 'event-269');

  reset();
  const panel = T.panel();
  const detailsStart = panel.indexOf('<details class="card" id="sr23-advanced"');
  const detailsEnd = panel.indexOf('</details>', detailsStart);
  const modeIndex = panel.indexOf('id="sr20-action-mode"');
  const skillIndex = panel.indexOf('id="sr21-skill"');
  const actionIndex = panel.indexOf('id="sr20-action-text"');
  assert('Player-facing action panel uses an ask-the-Director submit action', panel.includes('>Ask the Director</button>'));
  assert('The primary action panel does not ask players to choose their own approach', !panel.includes('Choose an approach, or let the Director decide.'));
  assert('Manual mechanics controls are preserved inside collapsed advanced settings', detailsStart >= 0 && detailsEnd > detailsStart && modeIndex > detailsStart && modeIndex < detailsEnd && skillIndex > detailsStart && skillIndex < detailsEnd);
  assert('The free-form action description is the primary visible interaction', actionIndex > detailsEnd && panel.includes('Tell the Director what your character is trying to do.'));
  assert('Legacy manual controls are not duplicated in the primary action form', (panel.match(/id="sr21-skill"/g) || []).length === 1 && (panel.match(/id="sr20-action-mode"/g) || []).length === 1);
  assert('The primary Adventure panel tells the player what campaign goal is currently active',panel.includes('Session direction')&&panel.includes('Find the hidden cistern'));
  assert('V23 uses one authoritative first-session guide instead of duplicating the V20 onboarding card',T21.tutorial().includes('First-session guide')&&!panel.includes('Your first adventure'));

} catch (error) {
  console.error(error);
  process.exitCode = 1;
}

const failed = checks.filter(item => !item.pass);
for (const item of checks) console.log((item.pass ? 'PASS ' : 'FAIL ') + item.name + (item.detail ? ' · ' + item.detail : ''));
console.log('V23 RESULT ' + (checks.length - failed.length) + '/' + checks.length + ' assertions passed');
if (failed.length) process.exitCode = 1;
