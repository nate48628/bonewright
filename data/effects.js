// Ability effects. Each entry turns [type, amount, turns] into card text.
// js/core/battle.js gives the same types their meaning.
export const EFFECTS = {
  poison: (n, t) => `Poisons for ${n} damage over ${t} turns.`,
  burn: (n, t) => `Burns for ${n} damage over ${t} turns.`,
  bleed: (n, t) => `Bleeds for ${n} damage over ${t} turns.`,
  heal: (n) => `Heals you for ${n}% of the damage.`,
  slow: (n, t) => `Lowers the target’s speed by ${n} for ${t} turns.`,
  weaken: (n, t) => `Lowers the target’s attack by ${n} for ${t} turns.`,
  sunder: (n, t) => `Lowers the target’s defense by ${n} for ${t} turns.`,
  guard: (n, t) => `Raises your defense by ${n} for ${t} turns.`,
};
export const effectText = (effect) => (effect ? EFFECTS[effect[0]](effect[1], effect[2]) : '');

// The same in a few words, for battle buttons. Minus is for the target, plus for you.
const SHORT = {
  poison: (n) => `Poison ${n}`,
  burn: (n) => `Burn ${n}`,
  bleed: (n) => `Bleed ${n}`,
  heal: (n) => `Heal ${n}%`,
  slow: (n) => `Speed −${n}`,
  weaken: (n) => `Attack −${n}`,
  sunder: (n) => `Defense −${n}`,
  guard: (n) => `Defense +${n}`,
};
export const effectShort = ([type, amount]) => SHORT[type](amount);
