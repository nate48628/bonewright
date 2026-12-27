// The four races. Each is strong against one and weak against another.
export const RACES = {
  human: { name: 'Human', beats: 'vampire' },
  vampire: { name: 'Vampire', beats: 'fae' },
  fae: { name: 'Fae', beats: 'demon' },
  demon: { name: 'Demon', beats: 'human' },
};
export const STRONG = 1.25;
export const WEAK = 0.8;
