// What the shards shop sells. Items only change how things look: nothing in a battle
// reads them. Saved games refer to them by id, so change the name and leave the id.
export const ITEM_KINDS = {
  celebration: { name: 'Winning celebrations', about: 'Your character does this when you win.' },
};

// A celebration's movement is in data/celebrations.js, under the same id.
export const ITEMS = [
  { id: 'fist-pump', kind: 'celebration', name: 'Fist Pump', about: 'Left, right, and again.', price: 500 },
  { id: 'air-thrust', kind: 'celebration', name: 'Air Thrust', about: 'A leap with everything thrown into it.', price: 750 },
  { id: 'dance', kind: 'celebration', name: 'Bone Dance', about: 'Eight steps and a spin.', price: 1000 },
];
export const itemById = (id) => ITEMS.find((i) => i.id === id);
