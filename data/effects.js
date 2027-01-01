// Ability effects. Each entry turns [type, amount, turns] into card text.
// js/core/battle.js gives the same types their meaning.
export const EFFECTS = {
  poison: (n, t) => `Poisons for ${n}% of the damage over ${t} turns.`,
  burn: (n, t) => `Burns for ${n}% of the damage over ${t} turns.`,
  bleed: (n, t) => `Bleeds for ${n}% of the damage over ${t} turns.`,
  heal: (n) => `Heals you for ${n}% of the damage.`,
  slow: (n, t) => `Lowers the target’s speed by ${n} for ${t} turns.`,
  weaken: (n, t) => `Lowers the target’s attack by ${n} for ${t} turns.`,
  sunder: (n, t) => `Lowers the target’s defense by ${n} for ${t} turns.`,
  guard: (n, t) => `Raises your defense by ${n} for ${t} turns.`,
};
export const effectText = (effect) => (effect ? EFFECTS[effect[0]](effect[1], effect[2]) : '');
// The amount of these is a percentage of the damage the hit deals, so they grow with it.
export const SHARE_OF_HIT = ['poison', 'burn', 'bleed', 'heal'];

// Companions strike by themselves, and every is how many rounds apart.
const ORDINAL = [, '', '2nd ', '3rd '];
export const everyText = (every) => `every ${ORDINAL[every]}round`;
/** The rounds it strikes in, as a list. */
export const roundsText = (every) => (every === 1 ? 'All' : `${[1, 2, 3].map((n) => n * every).join(', ')}…`);

// Permanent passives: always on in battle, without using a turn. Only Mythic cards
// have one. text is for the card, short for small labels, numbers for the card's
// table, and compare names what changes when it is swapped for another.
export const PASSIVES = {
  mend: {
    text: (n) => `Heals you for ${n}% of your full health after each of your turns.`,
    short: (n) => `Heals ${n}%`,
    numbers: (n) => [['Heals', `${n}%`], ['When', 'Every turn']],
    compare: 'Healing each turn',
  },
  might: {
    text: (n) => `Every hit you land deals ${n}% more damage.`,
    short: (n) => `Damage +${n}%`,
    numbers: (n) => [['Damage', `+${n}%`], ['When', 'Every hit']],
    compare: 'Extra damage',
  },
};
export const passiveText = ([type, amount]) => PASSIVES[type].text(amount);
export const passiveShort = ([type, amount]) => PASSIVES[type].short(amount);

// An effect in a few words, for battle. Shares of a hit are worked out there, so all are
// plain numbers (see effectOf in js/core/battle.js). Minus is for the target, plus for you.
const SHORT = {
  poison: (n) => `Poison ${n}`,
  burn: (n) => `Burn ${n}`,
  bleed: (n) => `Bleed ${n}`,
  heal: (n) => `Heal ${n}`,
  slow: (n) => `Speed −${n}`,
  weaken: (n) => `Attack −${n}`,
  sunder: (n) => `Defense −${n}`,
  guard: (n) => `Defense +${n}`,
};
export const effectShort = ([type, amount]) => SHORT[type](amount);
