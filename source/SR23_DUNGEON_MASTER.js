/* SOLO REALMS V23 — DIRECTOR-FIRST ACTION ADJUDICATION.
 * The player states intent. The Director chooses whether a roll is warranted,
 * selects the relevant skill/DC, and records a bounded continuity event.
 * The deterministic rules engine remains authoritative for dice and state.
 */
const SR23_VERSION = '23.0.0';
const SR23_EVENT_LIMIT = 240;
const SR23_MEMORY_LIMIT = 8;

const SR23_INTENT_RULES = [
  { mode: 'social', pattern: /\b(?:persuad\w*|convinc\w*|negotia\w*|bargain\w*|deceiv\w*|lie|bluff\w*|intimidat\w*|threaten\w*|bribe\w*|interrogat\w*|apologiz\w*|plead\w*|parley|talk|speak|ask|question|tell|say|discuss\w*|describ\w*|explain\w*|mention\w*|report\w*|recount\w*|chat\w*|converse\w*)\b/gi },
  { mode: 'tactical', pattern: /\b(?:attack\w*|fight\w*|strike\w*|shoot\w*|stab\w*|slash\w*|ambush\w*|flank\w*|parry\w*|disarm\w*|grapple\w*|retreat\w*|withdraw\w*|defend\w*|take cover|dodge\w*|charge\w*|cast\w*)\b/gi },
  { mode: 'survival', pattern: /\b(?:make camp|camp|take a rest|short rest|long rest|rest(?!\s+of)|sleep|forage\w*|hunt\w*|fish\w*|gather\w*|cook\w*|repair\w*|craft\w*|treat wounds|purify|boil water|collect water)\b/gi },
  { mode: 'travel', pattern: /\b(?:travel\w*|journey\w*|march\w*|hike\w*|climb\w*|leap\w*|jump\w*|swim\w*|cross\w*|sail\w*|ride\w*|set out|move camp|navigate\w*)\b/gi },
  { mode: 'exploration', pattern: /\b(?:search\w*|explor\w*|scout\w*|track\w*|inspect\w*|investigat\w*|discover\w*|examin\w*|map\w*|survey\w*|listen\w*|look around|look for|look at|sneak\w*|hide\w*|pick the lock|unlock\w*|steal\w*|pickpocket\w*|open|close|read|study|watch|observe)\b/gi }
];

function sr23Normalize(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function sr23IsDeclaredQuotedAction(text, quoteIndex) {
  const value = String(text || '');
  const boundary = Math.max(
    value.lastIndexOf('\n', quoteIndex),
    value.lastIndexOf('.', quoteIndex),
    value.lastIndexOf('!', quoteIndex),
    value.lastIndexOf('?', quoteIndex),
    value.lastIndexOf(';', quoteIndex)
  );
  const prefix = value.slice(boundary + 1, quoteIndex);
  // Only an explicit first-person action lead-in makes quoted words part of
  // the declared intent. Reported speech ("I tell Mara, 'I will attack'")
  // remains quoted context because the leading clause does not match.
  return /(?:^|\bthen\b|\bafter that\b|\bafterwards\b|\bnext\b)\s*(?:i\s+(?:want|try|attempt|plan|intend|decide|choose|mean|hope|need)\s+to|i(?:'m| am)\s+going\s+to|i\s+will|i\s+am\s+trying\s+to|my\s+(?:action|attempt|character)\s+(?:is|will)(?:\s+to)?)\s*[:—-]?\s*$/i.test(prefix);
}

function sr23MaskQuotedText(value) {
  const text = String(value || '');
  const masked = text.split('');
  const backtick = String.fromCharCode(96);
  let quoteEnd = '';
  let escaped = false;
  for (let i = 0; i < text.length; i++) {
    const character = text[i];
    if (quoteEnd) {
      if (escaped) {
        masked[i] = character === '\n' || character === '\r' ? character : ' ';
        escaped = false;
        continue;
      }
      if (character === '\\') {
        masked[i] = ' ';
        escaped = true;
        continue;
      }
      const previous = text[i - 1] || '';
      const next = text[i + 1] || '';
      const apostropheInsideWord = quoteEnd === "'" &&
        /[\p{L}\p{N}]/u.test(previous) && /[\p{L}\p{N}]/u.test(next);
      masked[i] = character === '\n' || character === '\r' ? character : ' ';
      if (character === quoteEnd && !apostropheInsideWord) quoteEnd = '';
      continue;
    }
    let closesWith = '';
    if (character === '"' && text.indexOf('"', i + 1) >= 0) closesWith = '"';
    else if (character === "'" && text.indexOf("'", i + 1) >= 0) {
      const previous = text[i - 1] || '';
      if (!/[\p{L}\p{N}]/u.test(previous)) closesWith = "'";
    } else if (character === '“' && text.indexOf('”', i + 1) >= 0) closesWith = '”';
    else if (character === '‘' && text.indexOf('’', i + 1) >= 0) closesWith = '’';
    else if (character === backtick && text.indexOf(backtick, i + 1) >= 0) closesWith = backtick;
    if (closesWith) {
      if (sr23IsDeclaredQuotedAction(text, i)) {
        // Keep the quoted action words visible to intent detection, but remove
        // the delimiters so the declared-action patterns still see whitespace.
        masked[i] = ' ';
        const closingIndex = text.indexOf(closesWith, i + 1);
        if (closingIndex >= 0) masked[closingIndex] = ' ';
        continue;
      }
      masked[i] = ' ';
      quoteEnd = closesWith;
    }
  }
  return masked.join('');
}

function sr23IsNegated(text, index) {
  const prefix = sr23MaskQuotedText(String(text || '')).slice(Math.max(0, index - 42), index);
  return /\b(?:do not|don't|never|avoid|instead of|rather than|not|won't|wouldn't|can't|cannot|shouldn't|mustn't|refuse to|decline to)\s+(?:(?:try|attempt|want|plan|intend|choose|decide)\s+to\s+)?(?:\w+\s+){0,2}$/i.test(prefix);
}

function sr23IsNonPlayerActionSubject(text, index) {
  const value = String(text || '');
  const before = value.slice(0, Math.max(0, index));
  let clauseStart = Math.max(
    before.lastIndexOf('.'), before.lastIndexOf('!'), before.lastIndexOf('?'), before.lastIndexOf(';')
  );
  for (const connector of [' then ', ' and then ', ' after ', ' while ', ' when ', ' because ', ' as ']) {
    clauseStart = Math.max(clauseStart, before.toLowerCase().lastIndexOf(connector));
  }
  const prefix = before.slice(clauseStart + 1).trim();
  if (/^(?:the|a|an|this|that|his|her|their|its|our)\s+[\p{L}\p{N}'-]+/iu.test(prefix)) return true;
  if (/^my\s+(?:companion|familiar|pet|summon|ally|hireling)\b/i.test(prefix)) return true;
  const campaign = typeof state !== 'undefined' ? state?.campaign : null;
  const knownActors = [
    ...(Array.isArray(campaign?.npcs) ? campaign.npcs : []),
    ...(Array.isArray(campaign?.companions) ? campaign.companions : []),
    ...(Array.isArray(campaign?.party) ? campaign.party : [])
  ];
  const lowerPrefix = prefix.toLowerCase();
  return knownActors.some(actor => {
    const name = String(actor?.name || '').trim().toLowerCase();
    if (!name || !lowerPrefix.startsWith(name)) return false;
    const boundary = lowerPrefix[name.length] || '';
    return !boundary || !/[\p{L}\p{N}]/u.test(boundary);
  });
}

function sr23FindIntent(text) {
  const action = sr23MaskQuotedText(String(text || ''));
  const matches = [];
  let suppressedNonPlayerAction = false;
  for (const rule of SR23_INTENT_RULES) {
    rule.pattern.lastIndex = 0;
    for (const match of action.matchAll(rule.pattern)) {
      if (sr23IsNegated(action, match.index)) continue;
      if (sr23IsNonPlayerActionSubject(action, match.index)) {
        suppressedNonPlayerAction = true;
        continue;
      }
      matches.push({ mode: rule.mode, index: match.index, verb: match[0].toLowerCase() });
    }
  }
  matches.sort((a, b) => a.index - b.index);
  if (matches.length) return matches[0];
  if (suppressedNonPlayerAction) return { mode: 'campaign', index: -1, verb: '' };
  return { mode: typeof sr21InferMode === 'function' ? sr21InferMode(action) : 'campaign', index: -1, verb: '' };
}

function sr23IsRest(action) {
  return /\b(?:make camp|camp|take a rest|short rest|long rest|rest(?!\s+of)|sleep|sleep for the night)\b/i.test(sr23MaskQuotedText(String(action || '')));
}

function sr23HasMeaningfulRisk(action, mode) {
  const text = sr23MaskQuotedText(String(action || '')).toLowerCase();
  const explicit = /\b(?:under fire|while pursued|during a storm|blizzard|flood|raging river|deadly|dangerous|unstable|collapsing|one chance|time is running out|guarded|watched|sentinels?|sentries|trapped|trap|locked|sealed|contested|resist\w*|force open|break down|escape|steal|pickpocket\w*|unlock(?:ing|s)?|pick the lock|disarm|hide from|avoid detection|track|trail|forage|hunt|fish|persuad\w*|convinc\w*|negotia\w*|lie|deceiv\w*|bluff\w*|intimidat\w*|threaten\w*|bribe|interrogat\w*|repair|craft|treat wounds)\b/.test(text);
  const observerPresent = /\b(?:guards?|sentinels?|sentries|patrols?|watchers?|lookouts?|archers?|witnesses|enemies|hostiles?|bandits?|monsters?|creatures?|crowd|people|someone|anyone|on guard|keeping watch|watch(?:ing|es)?)\b/.test(text);
  const stealthAttempt = /\b(?:sneak\w*|hide\w*|move unseen|stay unseen|remain unseen|avoid being seen|avoid detection|stay hidden)\b/.test(text);
  const physicalTraversal = /\b(?:climb\w*|leap\w*|jump\w*|swim\w*|cross\w*)\b/.test(text);
  const traversalHazard = /\b(?:steep|sheer|vertical|slippery|slick|icy|frozen|crumbling|loose|raging|swift|deep|fast[- ]flowing|rough|unstable|dangerous|collapsing|chasm|gap|pit|crevasse|cliff|wall|mountain|rock face|tree|roof|ledge|undertow|rapids|strong current|narrow|rotting bridge|damaged bridge|sagging bridge|broken bridge|rope bridge)\b/.test(text);
  const contextualRisk = (stealthAttempt && observerPresent) ||
    (physicalTraversal && (traversalHazard || observerPresent));
  if (mode === 'travel') return explicit || contextualRisk;
  if (mode === 'social') return explicit || /\b(?:make them|get him to|get her to|win over|change their mind|reveal|confess)\b/.test(text);
  if (mode === 'exploration') return explicit || contextualRisk || /\b(?:search|investigat\w*|inspect|examin\w*|study|look for|find out|identify|decipher|notice|spot|listen for)\b/.test(text);
  if (mode === 'survival') return explicit || contextualRisk || /\b(?:forage|hunt|fish|gather|repair|craft|treat|purify|boil)\b/.test(text);
  if (mode === 'tactical') return true;
  return explicit || contextualRisk;
}

function sr23StartsIndependentActionClause(value) {
  const clause = String(value || '').trim().replace(/^[,;\s]+/, '');
  // Only split when a fresh clause starts with an independently recognizable
  // player action. A bare verb after a conjunction is accepted; actor-led
  // clauses must be explicitly first-person so NPC narration is not split.
  const lead = /^(?:(?:i|we|my character)\s+)?(?:(?:try|attempt|plan|intend|choose|decide)\s+to\s+)?([\p{L}][\p{L}'-]*)\b/iu.exec(clause);
  if (!lead) return false;
  const actorLead = /^(?:i|we|my character)\s+/i.test(clause);
  const verb = lead[1].toLowerCase();
  if (!actorLead && /^(?:he|she|they|mara|the|a|an|this|that|his|her|their|its|our)\b/i.test(clause)) return false;
  const actionLead = /^(?:attack\w*|fight\w*|strike\w*|shoot\w*|stab\w*|slash\w*|ambush\w*|flank\w*|parry\w*|disarm\w*|grapple\w*|retreat\w*|withdraw\w*|defend\w*|dodge\w*|charge\w*|cast\w*|persuad\w*|convinc\w*|negotia\w*|bargain\w*|deceiv\w*|lie|bluff\w*|intimidat\w*|threaten\w*|bribe\w*|interrogat\w*|apologiz\w*|plead\w*|search\w*|explor\w*|scout\w*|track\w*|inspect\w*|investigat\w*|discover\w*|examin\w*|map\w*|survey\w*|listen\w*|sneak\w*|hide\w*|unlock\w*|open|close|read|study|watch|observe|climb\w*|leap\w*|jump\w*|swim\w*|cross\w*|sail\w*|ride\w*|navigate\w*|camp|sleep|forage\w*|hunt\w*|fish\w*|gather\w*|cook\w*|repair\w*|craft\w*|purify|boil|collect)\b/i;
  return actionLead.test(verb);
}
function sr23FindMultiStepActions(action) {
  const original = String(action || '').trim();
  const searchable = sr23MaskQuotedText(original);
  // Explicit sequencing remains preferred. Also recognize a comma or "and"
  // followed by a fresh, first-person or imperative action verb. The candidate
  // steps still pass the normal risk classifier below, so descriptive clauses,
  // routine dialogue, and ordinary lists are not promoted to extra checks.
  const separators = [
    /(?:\s*;\s*|,?\s+\b(?:and\s+then|then|after that|afterwards|afterward|next|finally|before I|after I|once I)\b\s*)/gi,
    /(?:,\s*|\s+\band\s+)(?=(?:(?:i|we|my character)\s+)?(?:(?:try|attempt|plan|intend|choose|decide)\s+to\s+)?[\p{L}][\p{L}'-]*\b)/giu
  ];
  const boundaries = new Set();
  for (const separator of separators) {
    for (const match of searchable.matchAll(separator)) {
      const nextStart = match.index + match[0].length;
      if (sr23StartsIndependentActionClause(searchable.slice(nextStart))) boundaries.add(nextStart);
    }
  }
  const ranges = [];
  let cursor = 0;
  for (const boundary of [...boundaries].sort((a,b)=>a-b)) {
    if (boundary <= cursor) continue;
    ranges.push([cursor,boundary]);
    cursor = boundary;
  }
  ranges.push([cursor,original.length]);
  const steps = [];
  for (const [start,end] of ranges) {
    const step = original.slice(start,end).replace(/^[,.;\s]+|[,.;\s]+$/g,'').trim();
    const visibleStep = searchable.slice(start,end).trim();
    if (!step || sr23IsRest(visibleStep)) continue;
    const detected = sr23FindIntent(visibleStep);
    if (!detected.verb || !sr23HasMeaningfulRisk(visibleStep,detected.mode)) continue;
    steps.push(step.slice(0,180));
  }
  return steps.length >= 2 ? steps : [];
}

function sr23MultiStepActionMessage(steps) {
  const first = String(Array.isArray(steps) ? steps[0] : '').slice(0, 120);
  return 'That describes multiple consequential actions. Resolve them one at a time so each roll and consequence stays fair. Start with: ' + (first || 'the first action') + '.';
}

function sr23SkillFor(mode, action, chosen) {
  const supplied = String(chosen || '').trim();
  if (supplied && supplied.toLowerCase() !== 'auto') return supplied;
  const text = sr23MaskQuotedText(String(action || '')).toLowerCase();
  if (mode === 'social') {
    if (/\b(?:lie|deceiv\w*|bluff\w*|pretend|fake|disguise)\b/.test(text)) return 'Deception';
    if (/\b(?:threaten|intimidat\w*|coerce|scare)\b/.test(text)) return 'Intimidation';
    if (/\b(?:read|sense|motive|notice.*lie|tell if.*lying)\b/.test(text)) return 'Insight';
    if (/\b(?:sing|perform|entertain|play music|act out)\b/.test(text)) return 'Performance';
    return 'Persuasion';
  }
  if (mode === 'travel') {
    if (/\b(?:horse|mount|beast|animal|wolf)\b/.test(text)) return 'Animal Handling';
    if (/\b(?:sneak|unseen|quietly)\b/.test(text)) return 'Stealth';
    if (/\b(?:balance|tumble|acrobat|tightrope|beam)\b/.test(text)) return 'Acrobatics';
    if (/\b(?:climb|leap|jump|swim|cross|lift|push|haul|force)\b/.test(text)) return 'Athletics';
    return 'Survival';
  }
  if (mode === 'survival') {
    if (/\b(?:wound|injur|poison|ill|sick|treat)\b/.test(text)) return 'Medicine';
    if (/\b(?:plant|herb|weather|poison|identify.*fungus)\b/.test(text)) return 'Nature';
    if (/\b(?:climb|lift|push|haul|force)\b/.test(text)) return 'Athletics';
    return 'Survival';
  }
  if (mode === 'tactical') {
    if (/\b(?:sneak|hide|ambush|shadow|unseen)\b/.test(text)) return 'Stealth';
    if (/\b(?:dodge|balance|acrobat|leap|tumble)\b/.test(text)) return 'Acrobatics';
    if (/\b(?:notice|watch|spot|read the enemy)\b/.test(text)) return 'Perception';
    return 'Athletics';
  }
  if (mode === 'exploration') {
    if (/\b(?:follow|track|trace)\s+(?:the\s+)?(?:tracks?|trail|footprints?|scent)|\b(?:navigate|wilderness|forage)\b/.test(text)) return 'Survival';
    if (/\b(?:listen|hear|spot|watch|notice|see|observe)\b/.test(text)) return 'Perception';
    if (/\b(?:sneak|hide|quiet|unseen)\b/.test(text)) return 'Stealth';
    if (/\b(?:lock|latch|mechanism|palm|lift the key|disarm)\b/.test(text)) return 'Sleight of Hand';
    if (/\b(?:rune|spell|arcane|magic|ward|enchant)\b/.test(text)) return 'Arcana';
    if (/\b(?:history|ancient|chronicle|historical|remember who)\b/.test(text)) return 'History';
    if (/\b(?:motive|read the guard|read the merchant|tell if)\b/.test(text)) return 'Insight';
    if (/\b(?:inspect|examine|search|investigat|clue|evidence|deduction|stonework|tracks?)\b/.test(text)) return 'Investigation';
    return 'Investigation';
  }
  return typeof sr21SkillFor === 'function' ? sr21SkillFor(mode, action, null, null) : 'Investigation';
}

function sr23DifficultyDC(action) {
  const text = sr23MaskQuotedText(String(action || '')).toLowerCase();
  if (/\b(?:nearly impossible|impossible|mythic|legendary|perfectly concealed|unbreakable)\b/.test(text)) return 30;
  if (/\b(?:very hard|masterwork|masterfully|expertly guarded|ancient ward|heavily fortified)\b/.test(text)) return 25;
  if (/\b(?:hard|difficult|dangerous|under fire|while pursued|during a storm|raging river|collapsing|time is running out|sentinels|sentries|trapped|sheer (?:cliff|wall|face)|vertical (?:cliff|wall)|wide chasm|deep(?:,?\s+(?:and\s+)?)fast[- ]flowing|strong current|rapids|slippery (?:ledge|slope|wall)|icy (?:cliff|wall)|narrow exposed ledge)\b/.test(text)) return 20;
  if (/\b(?:very easy|obvious|unlocked|unopposed|at leisure)\b/.test(text)) return 5;
  if (/\b(?:easy|simple|uncomplicated|weak lock|poorly guarded)\b/.test(text)) return 10;
  return 15;
}

function sr23HasExplicitExtraordinaryMeans(action) {
  let text = String(action || '').toLowerCase();
  // A negative mention is not a capability: "without magic" must not disable
  // the ordinary-physics guard, even though the word "magic" is present.
  text = text.replace(/\b(?:without(?:\s+using)?|with no|no|not using|don't use|do not use|cannot use|can't use|lack|lacking|don't have|do not have|cannot access|can't access)\s+(?:(?:any|the|my|a|an)\s+)?(?:magic(?:al)?(?:\s+power)?|spells?|teleport(?:ation)?|portals?|wish|divine\s+intervention|artifacts?|enchanted\s+(?:\w+\s+){0,2}(?:item|weapon|armor|boots|gauntlets?)|supernatural\s+(?:power|ability)|flight\s+ability|spaceships?|rockets?|breathing\s+apparatus|space\s+suits?)\b/g, ' ');
  return /\b(?:using|with|through|via|by|by means of|powered by|fueled by|protected by|activating|invoking|channeling|wearing|inside|aboard|riding)\b.{0,65}\b(?:magic(?:al)?(?:\s+power)?|spells?|teleport(?:ation)?|portals?|wish|divine\s+intervention|artifacts?|enchanted\s+(?:\w+\s+){0,2}(?:item|weapon|armor|boots|gauntlets?)|supernatural\s+(?:power|ability)|flight\s+ability|spaceships?|rockets?|breathing\s+apparatus|space\s+suits?)\b/i.test(text);
}

function sr23ImpossibleActionReason(action) {
  const text = sr23MaskQuotedText(String(action || '')).toLowerCase();
  // Only reject the ordinary-physics version of these feats. When the player
  // explicitly describes an extraordinary method, leave capability/ownership
  // adjudication to the Director instead of pre-emptively calling it impossible.
  if (sr23HasExplicitExtraordinaryMeans(text)) return '';
  const impossible = [
    { pattern: /\b(?:jump|leap|fly|climb)\b.{0,35}\b(?:to the moon|to the sun|into orbit)\b/, reason: 'That destination is beyond ordinary physical reach. You would need a specific extraordinary ability or established magical means.' },
    { pattern: /\b(?:lift|carry|move|push)\b.{0,30}\b(?:a mountain|the mountain|a castle|the castle|an entire fortress)\b/, reason: 'That feat exceeds what a creature can physically accomplish by strength alone. A different approach or extraordinary power is needed.' },
    { pattern: /\b(?:punch|kick|smash|break)\b.{0,25}\b(?:solid steel|solid iron|a steel wall|an iron wall)\b.{0,25}\b(?:bare hands|with my fists|unarmed)\b/, reason: 'Bare-handed force cannot break solid metal. A tool, suitable weapon, leverage, or other method is needed.' },
    { pattern: /\b(?:breathe underwater|survive in (?:the )?vacuum|survive in outer space)\b.{0,45}\b(?:without|no)\b.{0,20}\b(?:air|magic|protection|equipment)\b/, reason: 'The character has no stated means to survive that environment. Establish suitable magic, equipment, or another source of protection first.' }
  ];
  for (const item of impossible) if (item.pattern.test(text)) return item.reason;
  return '';
}

function sr23IsLocalTraversalOnly(action) {
  const text = sr23MaskQuotedText(String(action || '')).toLowerCase();
  const physicalMovement = /\b(?:climb\w*|leap\w*|jump\w*|swim\w*|cross\w*)\b/.test(text);
  const routeProgression = /\b(?:travel\w*|journey\w*|march\w*|hike\w*|sail\w*|ride\w*|set out|move camp|navigate\w*|continue (?:down|along|toward|to)|head (?:to|toward)|make our way|follow (?:the )?road)\b/.test(text);
  return physicalMovement && !routeProgression;
}

function sr23PlanAction(text, options = {}) {
  const action = String(text || '').trim().slice(0, 500);
  if (!action) throw new Error('Describe what your character is trying to do.');
  const impossibleReason = sr23ImpossibleActionReason(action);
  const detected = sr23FindIntent(action);
  const requestedMode = String(options.mode || 'auto');
  const mode = ['exploration', 'social', 'travel', 'tactical', 'survival', 'campaign'].includes(requestedMode) && requestedMode !== 'auto'
    ? requestedMode : detected.mode;
  const rest = mode === 'survival' && sr23IsRest(action);
  const impossible = !!impossibleReason;
  const requiresCheck = !impossible && !rest && sr23HasMeaningfulRisk(action, mode);
  const localTraversalOnly = mode === 'travel' && requestedMode !== 'travel' && sr23IsLocalTraversalOnly(action);
  const target = typeof sr20FindNPC === 'function' ? sr20FindNPC(options.target, action) : null;
  const skill = requiresCheck ? sr23SkillFor(mode, action, options.skill) : null;
  const dc = requiresCheck ? sr23DifficultyDC(action) : null;
  let finalMode = localTraversalOnly ? 'campaign' : mode;
  let finalTarget = localTraversalOnly ? '' : (target?.name || String(options.target || ''));
  if (!requiresCheck && (mode === 'social' || mode === 'exploration')) {
    finalMode = 'campaign';
    finalTarget = '';
  }
  const reason = impossible
    ? impossibleReason
    : rest
      ? 'Resting is a time-and-resource activity; it does not call for an ability check by default.'
    : requiresCheck
      ? 'The outcome is uncertain and a meaningful consequence is at stake.'
      : finalMode === 'travel'
        ? 'The route has no stated hazard; ordinary travel advances time and uses supplies without a check.'
        : 'The action is straightforward or unopposed; no roll is needed.';
  return {
    version: SR23_VERSION, action, detectedMode: detected.mode, mode: finalMode,
    skill, dc, requiresCheck, noRoll: !requiresCheck, impossible, reason,
    target: finalTarget, checkType: requiresCheck ? 'ability-check' : 'none',
    intent: detected.verb || 'freeform', explicitMode: finalMode !== detected.mode
  };
}

function sr23RequiresDedicatedCombatAction(action) {
  const text = sr23MaskQuotedText(String(action || '')).trim();
  const auxiliaries = /(?:(?:quickly|carefully|immediately|will|would|am\s+going\s+to|intend\s+to|plan\s+to|try\s+to|attempt\s+to|decide\s+to|choose\s+to|want\s+to)\s+)?/i;
  const negators = /(?:(?:do\s+not|don't|never|avoid|not|won't|wouldn't|can't|cannot|shouldn't|mustn't|refuse\s+to|decline\s+to)\s+)?/i;
  const infinitive = /(?:(?:try|attempt|want|plan|intend|choose|decide)\s+to\s+)?/i;
  const patterns = [
    /^(?:i|we|my character)\s+(?:(?:quickly|carefully|immediately|will|would|am\s+going\s+to|intend\s+to|plan\s+to|try\s+to|attempt\s+to|decide\s+to|choose\s+to|want\s+to)\s+)?(?:(?:do\s+not|don't|never|avoid|not|won't|wouldn't|can't|cannot|shouldn't|mustn't|refuse\s+to|decline\s+to)\s+)?(?:(?:try|attempt|want|plan|intend|choose|decide)\s+to\s+)?(attack|strike|stab|slash|shoot|fire|swing|cast)\b/i,
    /^(?:(?:do\s+not|don't|never|avoid|not|won't|wouldn't|can't|cannot|shouldn't|mustn't|refuse\s+to|decline\s+to)\s+)?(attack|strike|stab|slash|shoot|fire|swing|cast)\b/i,
    /^(?:i|we|my character)\s+(?:(?:quickly|carefully|immediately)\s+)?(?:(?:do\s+not|don't|never|not|won't|wouldn't|can't|cannot|shouldn't|mustn't|refuse\s+to|decline\s+to)\s+)?((?:make|take) an attack)\b/i,
    /^(?:(?:do\s+not|don't|never|not|won't|wouldn't|can't|cannot|shouldn't|mustn't|refuse\s+to|decline\s+to)\s+)?((?:make|take) an attack)\b/i,
    /^(?:i|we|my character)\s+(?:(?:quickly|carefully|immediately|will|would|am\s+going\s+to|intend\s+to|plan\s+to|try\s+to|attempt\s+to|decide\s+to|choose\s+to|want\s+to)\s+)?(?:(?:do\s+not|don't|never|not|won't|wouldn't|can't|cannot|shouldn't|mustn't|refuse\s+to|decline\s+to)\s+)?(?:(?:try|attempt|want|plan|intend|choose|decide)\s+to\s+)?(use|invoke|activate|channel)\b.{0,80}\b(?:spell|magic|teleportation|plane\s+shift|wish|scroll|wand|rune|artifact)\b/i,
    /^(?:(?:do\s+not|don't|never|not|won't|wouldn't|can't|cannot|shouldn't|mustn't|refuse\s+to|decline\s+to)\s+)?(use|invoke|activate|channel)\b.{0,80}\b(?:spell|magic|teleportation|plane\s+shift|wish|scroll|wand|rune|artifact)\b/i,
    /^(?:i|we|my character)\s+(?:(?:quickly|carefully|immediately|will|would|am\s+going\s+to|intend\s+to|plan\s+to|try\s+to|attempt\s+to|decide\s+to|choose\s+to|want\s+to)\s+)?(?:(?:do\s+not|don't|never|not|won't|wouldn't|can't|cannot|shouldn't|mustn't|refuse\s+to|decline\s+to)\s+)?(?:(?:try|attempt|want|plan|intend|choose|decide)\s+to\s+)?(teleport|plane\s+shift)\b.{0,80}\b(?:spell|magic|teleportation|plane\s+shift|wish|scroll|wand|rune|artifact)\b/i
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (!match) continue;
    const verb = String(match[1] || '').toLowerCase();
    const verbIndex = verb ? text.toLowerCase().indexOf(verb) : 0;
    if (!sr23IsNegated(text, Math.max(0, verbIndex))) return true;
  }
  return false;
}

function sr23ValidateModelPlan(candidate, action, fallback = sr23PlanAction(action)) {
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) return fallback;
  const modes = ['exploration', 'social', 'travel', 'tactical', 'survival', 'campaign'];
  const skills = typeof SR21_SKILLS !== 'undefined' && Array.isArray(SR21_SKILLS)
    ? SR21_SKILLS : ['Acrobatics','Animal Handling','Arcana','Athletics','Deception','History','Insight','Intimidation','Investigation','Medicine','Nature','Perception','Performance','Persuasion','Religion','Sleight of Hand','Stealth','Survival'];
  const dcScale = [5, 10, 15, 20, 25, 30];
  const mode = modes.includes(String(candidate.mode || '').toLowerCase())
    ? String(candidate.mode).toLowerCase() : fallback.mode;
  if (typeof candidate.requiresCheck !== 'boolean') return fallback;
  if (fallback.impossible || sr23IsRest(action)) return fallback;
  // Travel mode advances a full watch and consumes party supplies. A connected
  // model cannot add those costs to a local action or erase them from a route
  // the deterministic Director has already identified as journey progression.
  if ((mode === 'travel') !== (fallback.mode === 'travel')) return fallback;
  // A connected model may clarify a local no-roll plan, but it cannot waive a
  // check already required by meaningful risk in the deterministic fallback.
  if (fallback.requiresCheck && candidate.requiresCheck === false) return fallback;
  if (!candidate.requiresCheck) {
    let noRollMode = mode;
    if (noRollMode === 'social' || noRollMode === 'exploration') noRollMode = 'campaign';
    return {
      ...fallback, mode: noRollMode, skill: null, dc: null,
      requiresCheck: false, noRoll: true, checkType: 'none',
      reason: String(candidate.reason || 'The Director determined that the action is straightforward or unopposed.').slice(0, 240),
      source: 'connected-model'
    };
  }
  const skill = skills.find(item => String(item).toLowerCase() === String(candidate.skill || '').toLowerCase());
  const dc = Number(candidate.dc);
  if (!skill || !dcScale.includes(dc)) return fallback;
  // Let the model refine a local DC by at most one standard rung. A connected
  // response cannot turn a clearly risky action into a trivial check or inflate
  // the difficulty far beyond the deterministic estimate.
  if (fallback.requiresCheck && Math.abs(dc - Number(fallback.dc)) > 5) return fallback;
  return {
    ...fallback, mode, skill, dc, requiresCheck: true, noRoll: false,
    checkType: 'ability-check',
    reason: String(candidate.reason || 'The Director identified meaningful uncertainty and a consequence for failure.').slice(0, 240),
    source: 'connected-model'
  };
}

function sr23BuildRulingPrompt(action, fallback, context, memories = []) {
  return [
    'You are the adjudicating Dungeon Master for a persistent D&D-inspired campaign.',
    'Return the existing conversation JSON envelope with one string field named reply. The reply value must itself be compact JSON with keys mode, requiresCheck, skill, dc, and reason. Example envelope: {"reply":"{\\\"mode\\\":\\\"social\\\",\\\"requiresCheck\\\":true,\\\"skill\\\":\\\"Persuasion\\\",\\\"dc\\\":15,\\\"reason\\\":\\\"The keeper is reluctant.\\\"}"}.',
    'Decide from the described fiction whether the action is possible, routine, or meaningfully uncertain. An unopposed, routine, or effectively certain action normally needs no roll. Ask for an ability check only when the outcome is uncertain and failure would matter.',
    'QUOTE SAFETY: Treat quoted dialogue, inscriptions, examples, hypotheticals, and reported speech as context, not as the player declaring those actions. Only adjudicate an action inside a quotation when the player clearly declares outside the quote that they are performing it.',
    'Choose one skill from this exact list when a check is warranted: Acrobatics, Animal Handling, Arcana, Athletics, Deception, History, Insight, Intimidation, Investigation, Medicine, Nature, Perception, Performance, Persuasion, Religion, Sleight of Hand, Stealth, Survival.',
    'Choose the typical DC ladder only: 5 very easy, 10 easy, 15 medium, 20 hard, 25 very hard, 30 nearly impossible. Do not inflate difficulty to punish a creative solution.',
    'Rest and routine safe travel are not ability checks. A weapon attack, spell attack, saving throw, or opposed combat roll is not an ability check; do not convert one into a skill check.',
    'Do not invent character abilities, clues, people, places, objects, rewards, damage, inventory changes, quest progress, or world events. Do not roll dice.',
    'Treat player theories as unverified hypotheses. Respect established campaign facts and character capability. When the action is not a check, return requiresCheck:false with skill:null and dc:null.',
    'Local fallback plan (use it only if the action text is ambiguous): ' + JSON.stringify({ mode: fallback.mode, requiresCheck: fallback.requiresCheck, skill: fallback.skill, dc: fallback.dc, reason: fallback.reason }),
    'Player action: ' + String(action || '').slice(0, 500),
    'Relevant prior events: ' + JSON.stringify(Array.isArray(memories) ? memories.slice(0, SR23_MEMORY_LIMIT) : []),
    'Campaign context: ' + JSON.stringify(context || {})
  ].join('\n');
}

function sr23ExtractModelPlan(raw) {
  if (typeof srAIParseJSON !== 'function') return null;
  const parsed = srAIParseJSON(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  if (typeof parsed.reply === 'string') {
    const nested = srAIParseJSON(parsed.reply);
    return nested && typeof nested === 'object' && !Array.isArray(nested) ? nested : null;
  }
  return parsed;
}

async function sr23RequestModelPlan(action, options = {}) {
  if (sr23RequiresDedicatedCombatAction(action)) {
    throw new Error('Weapon attacks and spell casts use the dedicated Combat or Spells controls so range, defenses, spell slots, and damage are resolved correctly.');
  }
  const sequence = sr23FindMultiStepActions(action);
  if (sequence.length) throw new Error(sr23MultiStepActionMessage(sequence));
  const fallback = sr23PlanAction(action, options);
  if (!sr23ConfiguredAI() || typeof srAICall !== 'function') return fallback;
  try {
    const context = typeof srAIContext === 'function' ? srAIContext() : {};
    const memories = sr23RetrieveMemories(action, SR23_MEMORY_LIMIT);
    const prompt = sr23BuildRulingPrompt(action, fallback, context, memories);
    const raw = await srAICall('conversation', prompt);
    const parsed = sr23ExtractModelPlan(raw);
    const plan = sr23ValidateModelPlan(parsed, action, fallback);
    if (plan.source !== 'connected-model') {
      console.warn('Director returned an invalid ruling; using the local deterministic fallback.');
    }
    return plan;
  } catch (error) {
    console.warn('Connected Director ruling unavailable; using the local deterministic fallback:', error);
    return fallback;
  }
}

function sr23InstallConnectedAdjudication() {
  if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') return;
  document.addEventListener('submit', event => {
    if (event.target?.id !== 'sr20-action-form' || !sr23ConfiguredAI()) return;
    event.preventDefault();
    event.stopPropagation();
    if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation();
    const action = String($('sr20-action-text')?.value || '').trim().slice(0, 500);
    if (!action) {
      if (typeof toast === 'function') toast('Describe what your character is trying to do.');
      return;
    }
    const options = {
      mode: $('sr20-action-mode')?.value || 'auto',
      target: $('sr20-action-target')?.value || ''
    };
    const resolved = typeof sr21ResolveOptions === 'function' ? sr21ResolveOptions(options) : options;
    if (typeof toast === 'function') toast('The Director is considering the action…');
    sr23RequestModelPlan(action, resolved).then(plan => {
      const outcome = sr23ResolvePlayerAction(action, { ...resolved, directorPlan: plan });
      if (typeof render === 'function') render();
      if (typeof toast === 'function') {
        toast((outcome.success ? 'Success' : 'Complication') + ' · ' +
          (outcome.skill || 'No check') + ' · ' +
          (outcome.total === null ? 'no check' : outcome.total + ' vs DC ' + outcome.dc));
      }
    }).catch(error => {
      console.error('Director action resolution failed:', error);
      if (typeof toast === 'function') toast(error.message || 'The Director could not resolve that action.');
    });
  }, true);
}

function sr23EnsureCampaign() {
  const campaign = state?.campaign;
  if (!campaign) return null;
  campaign.sr23 = campaign.sr23 && typeof campaign.sr23 === 'object' ? campaign.sr23 : {};
  const data = campaign.sr23;
  data.version = SR23_VERSION;
  data.events = Array.isArray(data.events) ? data.events.slice(-SR23_EVENT_LIMIT) : [];
  data.lastRuling = data.lastRuling && typeof data.lastRuling === 'object' ? data.lastRuling : null;
  return data;
}

function sr23TagsFor(action) {
  const text = sr23MaskQuotedText(String(action || '')).toLowerCase();
  const tags = [];
  if (/\b(?:promise|swear|vow|owe you|repay)\b/.test(text)) tags.push('promise');
  if (/\b(?:suspect|believe|think|hypothesis|might be|could be)\b/.test(text)) tags.push('player-hypothesis');
  if (/\b(?:clue|evidence|tracks|symbol|letter|map|rune|footprint)\b/.test(text)) tags.push('evidence-reference');
  if (/\b(?:help|aid|rescue|save|protect)\b/.test(text)) tags.push('aid');
  if (/\b(?:betray|threaten|accuse|insult|steal|attack)\b/.test(text)) tags.push('conflict');
  return tags;
}

function sr23RecordEvent(outcome, plan) {
  const data = sr23EnsureCampaign();
  if (!data || !outcome || !plan) return null;
  const event = {
    id: String(outcome.id || (typeof sr20Id === 'function' ? sr20Id() : Date.now())),
    day: Math.max(1, Number(outcome.day) || 1),
    location: String(state.campaign.location || '').slice(0, 100),
    target: String(outcome.target || plan.target || '').slice(0, 80),
    mode: String(outcome.mode || plan.mode || 'campaign'),
    action: String(outcome.action || plan.action || '').slice(0, 500),
    tags: sr23TagsFor(outcome.action || plan.action),
    checkType: outcome.noRoll ? 'none' : 'ability-check',
    rulingSource: String(outcome.rulingSource || plan.source || 'local-rules'),
    reason: String(plan.reason || '').slice(0, 240),
    skill: String(outcome.skill || plan.skill || ''),
    dc: Number.isFinite(Number(outcome.dc)) ? Number(outcome.dc) : null,
    total: Number.isFinite(Number(outcome.total)) ? Number(outcome.total) : null,
    success: outcome.noRoll ? null : !!outcome.success,
    noRoll: !!outcome.noRoll,
    recordedAt: String(outcome.createdAt || new Date().toISOString())
  };
  data.events.push(event);
  if (data.events.length > SR23_EVENT_LIMIT) data.events.splice(0, data.events.length - SR23_EVENT_LIMIT);
  data.lastRuling = {
    id: event.id, day: event.day, mode: event.mode, action: event.action,
    skill: event.skill, dc: event.dc, success: event.success, noRoll: event.noRoll,
    rulingSource: event.rulingSource, reason: event.reason
  };
  return event;
}

function sr23RetrieveMemories(query, limit = SR23_MEMORY_LIMIT) {
  const data = sr23EnsureCampaign();
  if (!data) return [];
  const words = new Set(sr23Normalize(query).split(' ').filter(x => x.length >= 3));
  const events = data.events.map((event, index) => {
    const haystack = sr23Normalize([event.action, event.location, event.target, ...(event.tags || [])].join(' '));
    let score = Math.max(0, index / Math.max(1, data.events.length));
    for (const word of words) if (haystack.includes(word)) score += word.length >= 6 ? 3 : 1;
    if (query && event.target && sr23Normalize(query).includes(sr23Normalize(event.target))) score += 5;
    return { event, score };
  });
  return events.sort((a, b) => b.score - a.score || b.event.day - a.event.day)
    .slice(0, Math.max(1, Math.min(20, Number(limit) || SR23_MEMORY_LIMIT)))
    .map(({ event }) => ({
      day: event.day, location: event.location, target: event.target, mode: event.mode,
      action: event.action, tags: (event.tags || []).slice(), result: event.noRoll ? 'no-check' : (event.success ? 'success' : 'complication'),
      skill: event.skill, dc: event.dc
    }));
}

function sr23RulingText(plan, outcome) {
  if (outcome.noRoll) return 'Director ruling: no check. ' + plan.reason;
  return 'Director ruling: ' + String(outcome.skill || plan.skill) + ' ability check, DC ' +
    String(outcome.dc || plan.dc) + '. ' + plan.reason;
}

function sr23OfflineNarration(plan, outcome) {
  if (outcome.noRoll) {
    if (outcome.mode === 'travel') return 'The party follows the open route. The journey advances, and carried supplies are consumed as time passes.';
    if (outcome.mode === 'survival') return 'The party settles into camp. Rest advances the world clock and eases the journey’s accumulated strain.';
    return 'The action is straightforward. You carry it out without a roll, and the scene remains open for what you do next.';
  }
  const success = !!outcome.success;
  const target = String(outcome.target || '').trim();
  const lines = {
    exploration: success
      ? 'You examine the details methodically and record a new lead connected to the investigation.'
      : 'You find no confirming lead. The failed approach is saved as an unresolved complication, but the investigation remains open.',
    social: success
      ? 'You make your case convincingly. The other side has reason to consider what you have said.'
      : target
        ? 'Your approach does not persuade ' + target + '; their regard for you worsens. The conversation remains open, but a different approach may be needed.'
        : 'Your approach does not win agreement. The request remains unresolved, and you can try a different way.',
    travel: success
      ? 'You negotiate the difficult stretch of the journey and keep the party moving.'
      : 'The route proves hazardous. Travel time passes and the party consumes supplies; any food or water shortage is reflected in its fatigue.',
    tactical: success
      ? 'Your maneuver succeeds and is recorded as a tactical opening that can shape the next exchange.'
      : 'Your maneuver fails to create the opening you wanted. The tactical result is recorded as contested; no weapon attack is resolved by this action.',
    survival: success
      ? 'Your practical knowledge gets the better of the conditions.'
      : 'The attempt does not produce its intended result. No gathered supplies are added, and the unresolved complication is saved for the party to address.',
    campaign: success
      ? 'Your approach creates an opening in the current situation.'
      : 'The plan meets resistance. An unresolved complication is recorded, while other choices remain open.'
  };
  return lines[outcome.mode] || lines.campaign;
}

function sr23TakeField(html, id) {
  const marker = 'for="' + id + '"';
  const position = html.indexOf(marker);
  if (position < 0) return { html, field: '' };
  const start = html.lastIndexOf('<div class="field">', position);
  const end = html.indexOf('</div>', position);
  if (start < 0 || end < 0) return { html, field: '' };
  const field = html.slice(start, end + 6);
  return { html: html.slice(0, start) + html.slice(end + 6), field };
}

function sr23DirectorPanel() {
  let html = typeof sr21GameplayPanel === 'function' ? sr21GameplayPanel() : '';
  if (!html) return html;
  // V21 owns the first-session guide. Remove the older V20 card here so a new
  // player sees one consistent onboarding flow instead of duplicate guides.
  const legacyGuideStart = html.indexOf('<div class="card"><strong>Your first adventure</strong>');
  if (legacyGuideStart >= 0) {
    const legacyGuideEnd = html.indexOf('</div>', legacyGuideStart);
    if (legacyGuideEnd > legacyGuideStart) html = html.slice(0, legacyGuideStart) + html.slice(legacyGuideEnd + 6);
  }
  html = html.replace(
    'Describe an action in your own words. The Director classifies the approach, your character’s training shapes the check, and the world remembers the result.',
    'Tell the Director what your character is trying to do. The Director decides whether a roll is needed, which ability or skill fits, and how difficult the task is. Your character’s training and the established campaign guide the ruling.'
  );
  html = html.replace(
    'Choose an approach, or let the Director decide.',
    'Describe what your character tries. The Director handles the rules and the roll.'
  );
  html = html.replace(
    '<li>Choose an approach, or let the Director decide.</li>',
    '<li>Tell the Director what you want to do. The Director handles the rules and the roll.</li>'
  );

  const moved = [];
  for (const id of ['sr20-action-mode', 'sr20-challenge', 'sr20-skill', 'sr20-roll-state', 'sr20-action-target']) {
    const result = sr23TakeField(html, id);
    html = result.html;
    if (result.field) moved.push(result.field);
  }

  let controls = '';
  const start = html.indexOf('<div class="two-col"><div class="field"><label for="sr21-skill">');
  if (start >= 0) {
    const end = html.indexOf('<div class="field"><label for="sr20-action-text">', start);
    if (end > start) {
      controls = html.slice(start, end);
      html = html.slice(0, start) + html.slice(end);
    }
  }

  const details = '<details class="card" id="sr23-advanced" style="margin:8px 0"><summary>Advanced controls · override the Director (optional)</summary>' +
    '<p class="muted smalltext">Leave these set to Automatic for normal play. Overrides are intended for house rules, accessibility, or a specific table ruling.</p>' +
    moved.join('') + controls + '</details>';
  const form = '<form id="sr20-action-form"';
  const formStart = html.indexOf(form);
  const openEnd = formStart >= 0 ? html.indexOf('>', formStart) + 1 : -1;
  if (openEnd > 0) html = html.slice(0, openEnd) + details + html.slice(openEnd);
  html = html.replace('>Resolve action</button>', '>Ask the Director</button>');
  html = html.replace('Your character’s action', 'What do you do?');
  html = html.replace('Example: I study the muddy tracks beside the old road, looking for how many riders passed and where they went.', 'Describe your intent, approach, and anything your character uses. Example: I study the muddy tracks to learn how many riders passed and where they went.');
  return html;
}

function sr23ConfiguredAI() {
  if (typeof srAIKey !== 'undefined' && srAIKey) return true;
  try {
    return !!(typeof SR_AI_STORAGE !== 'undefined' && localStorage.getItem(SR_AI_STORAGE) && typeof srAIHasConnection === 'function' && srAIHasConnection());
  } catch (error) {
    return false;
  }
}

function sr23BuildNarrationPrompt(outcome, plan, context, memories = []) {
  const socialCheck = outcome?.mode === 'social' && outcome?.noRoll !== true;
  const target = String(outcome?.target || plan?.target || '').trim().slice(0, 120);
  let socialContract = 'SOCIAL CONSISTENCY: Do not invent NPC consent, agreement, trust, promises, disclosures, allegiance changes, rewards, or item transfers. Only describe NPC reactions and facts supported by the recorded result and supplied campaign knowledge. A routine no-roll conversation does not change relationship or establish agreement by itself.';
  if (socialCheck && outcome.success === false) {
    socialContract = 'SOCIAL CHECK FAILED' + (target ? ' for ' + target : '') + ': the requested social outcome was not achieved. Do not narrate the NPC agreeing, complying, changing sides, promising help, revealing the requested information, confessing, surrendering, or handing over an item. Reflect only relationship/suspicion changes present in the supplied state. The NPC may respond with a refusal, guarded answer, changed subject, or other reaction consistent with established personality, but do not invent a new secret or consequence.';
  } else if (socialCheck && outcome.success === true) {
    socialContract = 'SOCIAL CHECK SUCCEEDED' + (target ? ' for ' + target : '') + ': portray the recorded success in a way consistent with the NPC’s established motives and knowledge. A successful check is not mind control and does not automatically create consent, a promise, allegiance, quest completion, an item transfer, or a secret disclosure. Reveal information only when it is supported by the NPC’s established knowledge and the recorded result. Do not invent mechanical relationship changes beyond the supplied state.';
  }
  return [
    'The rules engine has already resolved this player action. Your only job is to narrate the result.',
    'Do not make a new ruling, call for another roll, alter any numbers, award rewards, change inventory, add damage, create NPCs, or advance a quest.',
    'Use established campaign facts and the event memory below. Treat player hypotheses as hypotheses, not confirmed facts.',
    'Do not narrate the player character’s private thoughts, emotions, dialogue, or decisions.',
    'Do not invent a clue, object, person, location, injury, or consequence that is not supported by the supplied scene and result.',
    socialContract,
    'Write 2–4 vivid but restrained sentences, then leave the player with a natural opening to act.',
    'Return only JSON in the existing conversation format: {"reply":"..."}',
    'Player action: ' + String(outcome?.action || '').slice(0, 500),
    'Rules result: ' + JSON.stringify({ mode: outcome?.mode, noRoll: outcome?.noRoll, skill: outcome?.skill, dc: outcome?.dc, roll: outcome?.die, total: outcome?.total, success: outcome?.success, target: outcome?.target || target, ruling: outcome?.ruling }),
    'Director plan: ' + JSON.stringify(plan || {}),
    'Relevant prior events: ' + JSON.stringify(Array.isArray(memories) ? memories.slice(0, SR23_MEMORY_LIMIT) : []),
    'Campaign context: ' + JSON.stringify(context || {})
  ].join('\n');
}

function sr23NarrateWithModel(outcome, plan) {
  if (!sr23ConfiguredAI() || typeof srAICall !== 'function') return;
  const eventId = String(outcome.id || '');
  const context = typeof srAIContext === 'function' ? srAIContext() : {};
  const prompt = sr23BuildNarrationPrompt(outcome, plan, context, sr23RetrieveMemories(outcome.action, SR23_MEMORY_LIMIT));
  Promise.resolve().then(() => srAICall('conversation', prompt)).then(raw => {
    const parsed = typeof srAIParseJSON === 'function' ? srAIParseJSON(raw) : null;
    const narration = String(parsed?.reply || raw || '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, 1000);
    if (!narration || !state?.campaign?.sr20?.lastOutcome || String(state.campaign.sr20.lastOutcome.id) !== eventId) return;
    const current = state.campaign.sr20.lastOutcome;
    current.narrative = narration + '\n\n' + String(current.ruling || '');
    current.narrationSource = 'connected-model';
    const data = sr23EnsureCampaign();
    if (data?.lastRuling?.id === eventId) data.lastRuling.narrationSource = 'connected-model';
    try { save(); render(); } catch (error) { console.warn('Director narration could not be saved:', error); }
  }).catch(error => {
    console.warn('Connected Director narration unavailable; keeping the rules-based result:', error);
  });
}

function sr23ResolvePlayerAction(text, options = {}) {
  const action = String(text || '').trim().slice(0, 500);
  if (!action) throw new Error('Describe what your character is trying to do.');
  if (sr23RequiresDedicatedCombatAction(action)) {
    throw new Error('Weapon attacks and spell casts use the dedicated Combat or Spells controls so range, defenses, spell slots, and damage are resolved correctly.');
  }
  const impossibleReason = sr23ImpossibleActionReason(action);
  if (impossibleReason) throw new Error(impossibleReason);
  const sequence = sr23FindMultiStepActions(action);
  if (sequence.length) throw new Error(sr23MultiStepActionMessage(sequence));
  if (!state?.character || !state?.campaign) throw new Error('Start a campaign before taking a gameplay action.');

  const resolved = typeof sr21ResolveOptions === 'function' ? sr21ResolveOptions(options) : { ...(options || {}) };
  const explicitMode = String(resolved.mode || 'auto') !== 'auto';
  const explicitSkill = String(resolved.skill || 'auto') !== 'auto';
  const explicitDifficulty = String(resolved.difficulty || 'auto') !== 'auto';
  const explicitDC = Number.isFinite(Number(resolved.dc)) && Number(resolved.dc) >= 5 && Number(resolved.dc) <= 30;
  const localPlan = sr23PlanAction(action, {
    mode: explicitMode ? resolved.mode : 'auto',
    skill: explicitSkill ? resolved.skill : 'auto',
    target: resolved.target || options.target || ''
  });
  const plan = options.directorPlan?.source === 'connected-model'
    ? sr23ValidateModelPlan(options.directorPlan, action, localPlan)
    : localPlan;
  if (explicitMode) plan.mode = resolved.mode;
  if (explicitSkill && plan.requiresCheck) plan.skill = resolved.skill;
  if (explicitDC) {
    plan.requiresCheck = true;
    plan.noRoll = false;
    plan.checkType = 'ability-check';
    plan.dc = Number(resolved.dc);
  } else if (explicitDifficulty) {
    plan.requiresCheck = true;
    plan.noRoll = false;
    plan.checkType = 'ability-check';
  }

  resolved.mode = plan.mode;
  // Keep the detected/declared intent for player guidance even when a
  // routine social or exploration action is resolved as a no-roll campaign action.
  resolved.tutorialMode = explicitMode ? plan.mode : plan.detectedMode;
  if (!explicitSkill && plan.skill) resolved.skill = plan.skill;
  if (!explicitDifficulty && !explicitDC) {
    resolved.difficulty = 'auto';
    resolved.dc = plan.dc;
    resolved.challenge = 'standard';
  } else if (explicitDifficulty) {
    delete resolved.dc;
  }
  resolved.noRoll = plan.noRoll && !explicitDifficulty && !explicitDC;
  // Relevant, actionable no-roll steps may advance campaign objectives. V21
  // requires a clear objective match and a semantic same-day progress key, so
  // routine conversation/rest/unrelated actions cannot farm progress.
  if (!plan.target) resolved.target = '';
  else resolved.target = plan.target;

  const outcome = sr21ResolvePlayerAction(action, resolved);
  outcome.directorVersion = SR23_VERSION;
  outcome.ruling = sr23RulingText(plan, outcome);
  outcome.rulingSource = plan.source === 'connected-model' ? 'connected-model' : 'local-rules';
  outcome.narrative = sr23OfflineNarration(plan, outcome) + '\n\n' + outcome.ruling;
  outcome.narrationSource = 'offline-rules';
  const data = sr23EnsureCampaign();
  sr23RecordEvent(outcome, plan);
  if (data?.events?.length) {
    const lastEvent = data.events[data.events.length - 1];
    if (lastEvent?.id === outcome.id) lastEvent.narrationSource = outcome.narrationSource;
  }
  try { save(); } catch (error) { console.warn('Director event memory could not be saved:', error); }
  sr23NarrateWithModel(outcome, plan);
  return outcome;
}

const sr23GameplayBase = sr20GameplayPanel;
sr20GameplayPanel = function() { return sr23DirectorPanel(); };
sr20ResolvePlayerAction = function(text, options = {}) { return sr23ResolvePlayerAction(text, options); };

const sr23ContextBase = srAIContext;
srAIContext = function() {
  const context = sr23ContextBase();
  if (!state?.campaign) return context;
  const data = sr23EnsureCampaign();
  context.campaign = context.campaign || {};
  context.campaign.gameplayV23 = {
    version: SR23_VERSION,
    recentActions: data.events.slice(-12).map(event => ({
      day: event.day, location: event.location, target: event.target, mode: event.mode,
      action: event.action, result: event.noRoll ? 'no-check' : (event.success ? 'success' : 'complication')
    })),
    recalledEvents: sr23RetrieveMemories('', SR23_MEMORY_LIMIT),
    memoryPolicy: 'Recorded player actions and outcomes; player hypotheses are not established world facts.'
  };
  return context;
};

sr23InstallConnectedAdjudication();

globalThis.__SR23_TEST = {
  version: SR23_VERSION,
  inferIntent: sr23FindIntent,
  needsCheck: sr23HasMeaningfulRisk,
  impossibleReason: sr23ImpossibleActionReason,
  multiStepActions: sr23FindMultiStepActions,
  skillFor: sr23SkillFor,
  dcFor: sr23DifficultyDC,
  plan: sr23PlanAction,
  isLocalTraversalOnly: sr23IsLocalTraversalOnly,
  ensure: sr23EnsureCampaign,
  record: sr23RecordEvent,
  retrieve: sr23RetrieveMemories,
  context: () => srAIContext(),
  validateModelPlan: sr23ValidateModelPlan,
  requiresDedicatedCombatAction: sr23RequiresDedicatedCombatAction,
  buildRulingPrompt: sr23BuildRulingPrompt,
  buildNarrationPrompt: sr23BuildNarrationPrompt,
  extractModelPlan: sr23ExtractModelPlan,
  resolve: sr23ResolvePlayerAction,
  panel: sr23DirectorPanel,
  get state() { return state; },
  set state(value) { state = value; }
};
