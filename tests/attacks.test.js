import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { ATTACKS, FIGURES, RECOILS, WAYS } from '../data/attacks.js';
import { CARDS } from '../data/cards.js';

const ABILITIES = CARDS.filter((c) => c.kind === 'ability');
const root = new URL('../', import.meta.url);
const source = (f) => readFileSync(new URL(f, root), 'utf8');
const drawings = readdirSync(new URL('art/fx', root)).map((f) => f.replace('.webp', '')).sort();

test('every ability has its own way to attack, and nothing else does', () => {
  assert.deepEqual(Object.keys(ATTACKS).sort(), ABILITIES.map((c) => c.id).sort());
  const used = new Set(Object.values(ATTACKS).map((a) => a.way));
  assert.deepEqual([...used, 'punch'].sort(), Object.keys(WAYS).sort());
  // No way is shared by more than a few, so that a fight looks varied.
  for (const way of used) assert.ok(Object.values(ATTACKS).filter((a) => a.way === way).length <= 7, way);
});

test('attacks only use movements, sounds and drawings that exist', () => {
  const [shown, sounds] = [source('js/ui/attacks.js'), source('js/audio.js')];
  for (const [id, own] of [...Object.entries(ATTACKS), ['basic', { way: 'punch' }]]) {
    const look = { ...WAYS[own.way], ...own };
    assert.ok(look.figure in FIGURES && look.recoil in RECOILS, id);
    // Long enough to see, short enough that fights do not get longer.
    assert.ok(look.hit >= 280 && look.hit <= 500, id);
    assert.match(shown, new RegExp(`\\n  ${look.way}(: \\(s|\\(s)`), id);
    if (look.sound) assert.match(sounds, new RegExp(`\\n  ${look.sound}: \\(hit`), id);
    for (const name of [look.burst, look.fire]) if (name) assert.ok(drawings.includes(name), `${id}: ${name}`);
    // A picture that is swung or pointed has to say how it is drawn.
    if (['slash', 'smash', 'lash', 'stab'].includes(look.way)) assert.ok(Number.isFinite(look.aim), id);
    if (['slash', 'smash', 'lash', 'rise'].includes(look.way)) assert.equal(look.grip.length, 2, id);
  }
  assert.deepEqual([...shown.match(/DRAWINGS = \[(.*?)\]/)[1].matchAll(/'([\w-]+)'/g)].map((m) => m[1]).sort(), drawings);
  for (const steps of Object.values(FIGURES)) assert.ok(steps.every(([when], i) => when > (steps[i - 1]?.[0] ?? 0) && when < 1));
});

test('every effect of an ability can be seen', () => {
  const marks = source('js/ui/attacks.js').split('const MARKS')[1];
  for (const type of new Set(ABILITIES.map((c) => c.effect?.[0]).filter(Boolean))) assert.match(marks, new RegExp(`\\n  ${type}(: \\(s|\\(s)`), type);
});
