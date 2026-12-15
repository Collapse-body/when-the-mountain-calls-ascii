// Ordinary encounters: the heart of the game. A foe blocks you and shows its
// intent; you pick one of four real tradeoffs. Terrain and gear change what
// each choice costs, so the right answer depends on where you stand and what
// you carried in — never on a dice roll you cannot see.

import { GEAR, currentRegion, hasGear, tileAt } from './world.js';

function terrainOf(state) {
  const region = currentRegion(state);
  return tileAt(region, state.player.x, state.player.y);
}

/** Damage the foe's shown intent will do if it lands, given where you stand. */
export function intentDamage(state, enemy) {
  let dmg = enemy.dmg;
  const ground = terrainOf(state);
  if (ground === '^' && !hasGear(state, 'boots')) dmg += 1; // exposed on scree
  if (ground === '~' && !hasGear(state, 'rope')) dmg += 1; // footing gone in the stream
  if (ground === '%') dmg += 1; // ash chokes (return journey)
  return dmg;
}

export function strikeDamage(state) {
  let dmg = 2;
  if (terrainOf(state) === '^') dmg += 1; // high ground
  if (hasGear(state, 'axe')) dmg += 1;
  return dmg;
}

function gearOption(state, enemy) {
  const p = state.player;
  const ground = terrainOf(state);
  // Pick the most useful carried gear for this foe and this ground.
  if (hasGear(state, 'bell') && ['wolf', 'beast', 'goat'].includes(enemy.kind)) {
    return { id: 'bell', label: `Ring the bronze bell`, detail: `${enemy.name} flees. No wound taken. (Bell)`, enabled: true };
  }
  if (hasGear(state, 'lantern') && enemy.kind === 'wraith') {
    return { id: 'lantern', label: 'Raise the storm lantern', detail: 'Wraith scattered, no wound. (Lantern)', enabled: true };
  }
  if (hasGear(state, 'boots') && ground === '^') {
    return { id: 'boots', label: 'Kick it down the scree', detail: '3 damage, it tumbles away, no wound. (Boots + ^)', enabled: true };
  }
  if (hasGear(state, 'oil') && p.oilCharges > 0) {
    return { id: 'oil', label: `Throw the oil flask (${p.oilCharges} left)`, detail: '4 damage, foe recoils: no wound. Spends 1 charge.', enabled: true };
  }
  if (hasGear(state, 'rope')) {
    return { id: 'rope', label: 'Snare it with the rope', detail: 'Held fast: strike free next, no wound now. (Rope)', enabled: true };
  }
  if (hasGear(state, 'lantern')) {
    return { id: 'lantern', label: 'Blind it with the lantern', detail: 'It skips its intent; still toe-to-toe. (Lantern)', enabled: true };
  }
  const missing = enemy.kind === 'beast' || enemy.kind === 'wolf' ? 'a bell' : enemy.kind === 'wraith' ? 'a lantern' : 'boots, oil or rope';
  return { id: 'none', label: 'Use gear', detail: `Nothing you carry fits — ${missing} would end this cleanly.`, enabled: false };
}

/** The four choices shown for an encounter, with costs spelled out. */
export function encounterOptions(state, enemy) {
  const p = state.player;
  const ground = terrainOf(state);
  const groundNote = ground === '^' ? '^ high ground, exposed' : ground === '~' ? '~ stream: footing gone' : ground === '%' ? '% ash: choking' : 'flat ground';
  const bargainCost = enemy.wants === 'salt' ? '2 salt' : '1 herb';
  const canPay = enemy.wants === 'salt' ? p.salt >= 2 : p.herbs >= 1;
  return [
    {
      id: 'strike', key: '1',
      label: `Strike for ${strikeDamage(state)}`,
      detail: enemy.snared
        ? `Snared in your rope: it cannot answer. Foe HP ${enemy.hp}/${enemy.maxHp}.`
        : `Then ${enemy.intent} lands for ${intentDamage(state, enemy)} (${groundNote}). Foe ${enemy.hp}/${enemy.maxHp} HP.`,
      enabled: true,
    },
    { ...gearOption(state, enemy), key: '2' },
    {
      id: 'bargain', key: '3',
      label: `Bargain: pay ${bargainCost}`,
      detail: canPay ? 'It leaves, often drops a gift. You keep every HP.' : `You lack ${bargainCost} (salt ${p.salt}, herbs ${p.herbs}). Loot $ / + first.`,
      enabled: canPay,
    },
    {
      id: 'retreat', key: '4',
      label: 'Retreat 2 tiles west',
      detail: hasGear(state, 'boots') ? 'Iron-shod boots: slip away unwounded, but lose ground.' : 'Take 1 wound slipping away; lose ground, keep your salt.',
      enabled: true,
    },
  ];
}

function removeEnemy(state, enemy) {
  const region = currentRegion(state);
  region.enemies = region.enemies.filter((e) => e !== enemy);
}

function hurt(state, dmg, why) {
  state.player.hp -= dmg;
  state.log.push(`You take ${dmg} wound (${why}). HP ${Math.max(0, state.player.hp)}/${state.player.maxHp}.`);
  if (state.player.hp <= 0) {
    state.phase = 'done';
    state.outcome = { won: false, title: 'THE MOUNTAIN KEEPS YOU', lines: [`Died in Region ${state.regionIdx + 1} (${currentRegion(state).name}) on turn ${state.player.turns}.`, `Quest: ${state.quest.title} — ${state.questDone ? 'settled, but the way home killed you' : 'unfinished'}.`] };
  }
}

/**
 * Resolve one chosen option. Returns 'closed' when the encounter ends,
 * 'open' when foe and player are still toe-to-toe for another choice.
 */
export function resolveChoice(state, enemy, optionId) {
  const p = state.player;
  p.turns += 1;
  const opt = encounterOptions(state, enemy).find((o) => o.id === optionId || (optionId === 'gear' && o.key === '2'));
  if (!opt || !opt.enabled) { state.log.push('That choice is not open to you. Pick another.'); return 'open'; }

  if (opt.id === 'strike') {
    const dmg = strikeDamage(state);
    enemy.hp -= dmg;
    state.log.push(`You strike the ${enemy.name} for ${dmg}.`);
    if (enemy.hp <= 0) {
      removeEnemy(state, enemy); p.kills += 1;
      state.log.push(`The ${enemy.name} falls. The way is open.`);
      if (enemy.kind === 'beast') settleQuest(state);
      return 'closed';
    }
    if (enemy.snared) {
      enemy.snared = false;
      state.log.push('The snare holds: no answering blow.');
      return 'open';
    }
    hurt(state, intentDamage(state, enemy), `${enemy.intent}`);
    return state.phase === 'done' ? 'closed' : 'open';
  }

  if (['bell', 'lantern', 'boots', 'oil', 'rope'].includes(opt.id)) {
    if (opt.id === 'oil') { p.oilCharges -= 1; enemy.hp -= 4; }
    if (opt.id === 'boots') enemy.hp -= 3;
    if (enemy.hp <= 0) {
      removeEnemy(state, enemy); p.kills += 1;
      state.log.push(`${GEAR[opt.id].name}: the ${enemy.name} falls without touching you.`);
      if (enemy.kind === 'beast') settleQuest(state);
      return 'closed';
    }
    if (opt.id === 'rope') {
      state.log.push(`Rope snare: the ${enemy.name} is held fast. Strike free, or walk away.`);
      enemy.snared = true;
      return 'open';
    }
    if (opt.id === 'lantern' && enemy.kind !== 'wraith') {
      state.log.push(`Lantern glare: the ${enemy.name} misses its ${enemy.intent}. Still toe-to-toe.`);
      return 'open';
    }
    removeEnemy(state, enemy);
    state.log.push(`${GEAR[opt.id].name}: the ${enemy.name} flees. No wound taken — gear earned its carry.`);
    if (enemy.kind === 'beast') settleQuest(state);
    return 'closed';
  }

  if (opt.id === 'bargain') {
    if (enemy.wants === 'salt') p.salt -= 2; else p.herbs -= 1;
    p.bargains += 1;
    removeEnemy(state, enemy);
    // A paid-off foe often leaves a gift behind.
    if (enemy.kind === 'bandit') { p.salt += 1; state.log.push('The bandit pockets your salt, grins, and tosses 1 back. "Toll paid, friend."'); }
    else if (enemy.wants === 'herb') { p.salt += 2; state.log.push(`The ${enemy.name} eats, calms, and leaves 2 salt it had hoarded.`); }
    else { p.herbs += 1; state.log.push(`The ${enemy.name} takes the salt and drops a healing herb.`); }
    if (enemy.kind === 'beast') settleQuest(state);
    return 'closed';
  }

  if (opt.id === 'retreat') {
    const region = currentRegion(state);
    let moved = 0;
    while (moved < 2 && !['#', 'T'].includes(tileAt(region, p.x - 1, p.y))) { p.x -= 1; moved += 1; }
    if (hasGear(state, 'boots')) state.log.push('You slip west over the stones, unwounded. The foe keeps the ground.');
    else hurt(state, 1, 'retreating');
    return 'closed';
  }
  return 'open';
}

export function settleQuest(state) {
  if (state.questDone) return;
  state.questDone = true;
  state.log.push(`QUEST SETTLED: ${state.quest.title}. Now the hard part — home.`);
  // The caller (main) applies changePassForReturn so render/log order stays clear.
  state.pendingReturnChange = true;
}
