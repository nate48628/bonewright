// Card list. Milestone 1 has one body part and one ability per rarity;
// Milestone 2 extends this to all 100. Numbers are placeholders until balancing.
//
// art.background fills the frame, art.subject sits in front of it and needs a
// transparent background. Any SVG, PNG or WebP works. Square images suit every
// rarity except Legendary, which is full-art and uses a 5:7 portrait.
const art = (name) => ({ background: `art/${name}-bg.webp`, subject: `art/${name}.webp` });

export const CARDS = [
  { id: 'ashen-hood', name: 'Ashen Hood', rarity: 'common', kind: 'part', slot: 'head',
    stats: { health: 14, attack: 2, defense: 3, speed: 2 }, art: art('ashen-hood') },
  { id: 'rusted-cleave', name: 'Rusted Cleave', rarity: 'common', kind: 'ability', slots: ['arms', 'torso'],
    power: 16, cooldown: 1, effect: null, art: art('rusted-cleave') },

  { id: 'bronze-grasp', name: 'Bronze Grasp', rarity: 'uncommon', kind: 'part', slot: 'arms',
    stats: { health: 12, attack: 7, defense: 4, speed: 2 }, art: art('bronze-grasp') },
  { id: 'bog-venom', name: 'Bog Venom', rarity: 'uncommon', kind: 'ability', slots: ['head', 'arms'],
    power: 14, cooldown: 2, effect: { text: 'Poisons for 4 damage over 2 turns.' }, art: art('bog-venom') },

  { id: 'stormglass-greaves', name: 'Stormglass Greaves', rarity: 'rare', kind: 'part', slot: 'legs',
    stats: { health: 18, attack: 5, defense: 6, speed: 11 }, art: art('stormglass-greaves') },
  { id: 'winters-needle', name: 'Winter’s Needle', rarity: 'rare', kind: 'ability', slots: ['arms', 'legs'],
    power: 26, cooldown: 2, effect: { text: 'Lowers the target’s speed by 5.' }, art: art('winters-needle') },

  { id: 'candle-choir', name: 'Candle Choir', rarity: 'epic', kind: 'part', slot: 'torso',
    stats: { health: 46, attack: 9, defense: 14, speed: 3 }, art: art('candle-choir') },
  { id: 'raven-eclipse', name: 'Raven Eclipse', rarity: 'epic', kind: 'ability', slots: ['head', 'torso'],
    power: 34, cooldown: 3, effect: { text: 'Heals you for a third of the damage.' }, art: art('raven-eclipse') },

  { id: 'hollow-king', name: 'The Hollow King', rarity: 'legendary', kind: 'part', slot: 'head',
    stats: { health: 44, attack: 20, defense: 16, speed: 9 }, art: art('hollow-king') },
  { id: 'last-sunfall', name: 'Last Sunfall', rarity: 'legendary', kind: 'ability', slots: ['arms', 'torso'],
    power: 48, cooldown: 4, effect: { text: 'Burns for 12 damage over 3 turns.' }, art: art('last-sunfall') },
];
