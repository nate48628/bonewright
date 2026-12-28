// What a character does after winning. Every movement is made of its limbs, so it works
// with any mix of cards. Only transforms move.
import { CELEBRATIONS } from '../../data/celebrations.js';
import { quality } from './quality.js';

// Wings flap where arms would swing.
const turnArm = ({ angle, reach }, wing) => (wing ? `rotate(${20 - angle * 0.4}deg)` : `rotate(${angle}deg) translateY(${-reach}%)`);

/** Repeats until stopped. With low effects it is held as a pose instead. Returns a way to stop. */
export function celebrate(body, id) {
  const { ms, pose, figure, left, right, ...limbs } = CELEBRATIONS[id];
  const strikes = (slot) => [...body.querySelectorAll(`.limb--${slot} .limb__strike`)];
  const [leftArm, rightArm] = strikes('arms');
  const turned = (node, frames) => [node, frames.map((f) => ({ ...f, transform: turnArm(f.transform, node.closest('.limb--wing')) }))];
  const all = [[body.querySelector('.body__figure'), figure], turned(leftArm, left), turned(rightArm, right), ...Object.entries(limbs).flatMap(([slot, frames]) => strikes(slot).map((node) => [node, frames]))];
  const running = all.map(([node, frames]) => {
    // A list that ends early would drift back to rest, so it returns to its start.
    const loop = frames.at(-1).offset === 1 ? frames : [...frames, { ...frames[0], offset: 1 }];
    const a = node.animate(loop, { duration: ms, iterations: Infinity });
    if (quality.still) {
      a.pause();
      a.currentTime = ms * pose;
    }
    return a;
  });
  return () => running.forEach((a) => a.cancel());
}
