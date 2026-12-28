// How a character moves after winning. Every movement is a list of steps for each limb:
// offset is when, from 0 to 1, and transform is where to. ms is how long one round takes,
// and pose is the moment that is held when effects are low.

// Arms: 0 hangs down, 90 points sideways, 150 is straight up. reach pushes the fist out.
const arm = (angle, reach = 0) => ({ angle, reach });
const at = (offset, transform, easing = 'ease-in-out') => ({ offset, transform, easing });

function fistPump() {
  const beats = 6, figure = [], head = [], left = [], right = [];
  for (let i = 0; i < beats; i++) {
    const down = i / beats, up = (i + 0.42) / beats, side = i < beats / 2 ? 1 : -1;
    figure.push(at(down, `scale(1.03, .96) rotate(${side}deg)`, 'cubic-bezier(.2,.9,.3,1)'), at(up, `translateY(-5%) rotate(${side * 4}deg)`));
    head.push(at(down, 'translateY(5%)', 'cubic-bezier(.2,.9,.3,1)'), at(up, `translateY(-5%) rotate(${side * 6}deg)`));
    for (const [list, pumps] of [[left, side < 0], [right, side > 0]]) {
      list.push(at(down, pumps ? arm(118, -14) : arm(26), 'cubic-bezier(.2,.9,.3,1)'), at(up, pumps ? arm(146, 20) : arm(38)));
    }
  }
  return { ms: 2700, pose: 0.07, figure, head, left, right };
}

function airThrust() {
  const both = [at(0, arm(20)), at(0.17, arm(-26)), at(0.36, arm(132, 12)), at(0.66, arm(132, 12)), at(0.8, arm(48)), at(1, arm(20))];
  return {
    ms: 1900, pose: 0.42,
    figure: [at(0, 'none'), at(0.17, 'scale(1.07, .86)', 'cubic-bezier(.2,.8,.4,1)'), at(0.4, 'translateY(-19%) rotate(-3deg)'), at(0.6, 'translateY(-19%) rotate(3deg)', 'ease-in'), at(0.76, 'scale(1.08, .87)'), at(1, 'none')],
    torso: [at(0, 'none'), at(0.32, 'none'), at(0.41, 'translateY(-3%) scale(1.16)'), at(0.48, 'none'), at(0.57, 'translateY(-3%) scale(1.16)'), at(0.66, 'none'), at(1, 'none')],
    legs: [at(0, 'none'), at(0.17, 'scaleY(.92)'), at(0.4, 'rotate(5deg) scale(1.05, 1.08)'), at(0.6, 'rotate(-5deg) scale(1.05, 1.08)'), at(0.76, 'scaleY(.93)'), at(1, 'none')],
    head: [at(0, 'none'), at(0.17, 'translateY(8%)'), at(0.4, 'translateY(-7%) rotate(-7deg)'), at(0.6, 'translateY(-7%) rotate(7deg)'), at(0.76, 'translateY(8%)'), at(1, 'none')],
    left: both, right: both,
  };
}

function dance() {
  const steps = 8, danced = 0.8, figure = [], head = [], torso = [], legs = [], left = [], right = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * danced, side = i % 2 ? 1 : -1;
    figure.push(at(t, `translateX(${side * 7}%) rotate(${side * 5}deg)`));
    if (i < steps) figure.push(at(t + danced / steps / 2, 'translateY(-4%)'));
    head.push(at(t, `translateX(${side * 5}%) rotate(${side * -10}deg)`));
    torso.push(at(t, `translateX(${side * 5}%) rotate(${side * -5}deg)`));
    legs.push(at(t, `rotate(${side * -6}deg)`));
    left.push(at(t, arm(side < 0 ? 138 : 40, side < 0 ? 8 : 0)));
    right.push(at(t, arm(side > 0 ? 138 : 40, side > 0 ? 8 : 0)));
  }
  // The spin: the figure is flat, so it turns by growing thin and wide again.
  figure.push(at(0.82, 'none'), ...[-1, 1, -1, 1].map((x, i) => at(0.86 + i * 0.045, `translateY(-3%) scaleX(${x})`)), at(1, 'translateX(-7%) rotate(-5deg)'));
  for (const list of [left, right]) list.push(at(0.84, arm(92)), at(0.95, arm(92)));
  for (const list of [head, torso, legs]) list.push(at(0.84, 'none'), at(0.95, 'none'));
  for (const list of [head, torso, legs, left, right]) list.push({ ...list[0], offset: 1 });
  return { ms: 4600, pose: 0, figure, head, torso, legs, left, right };
}

export const CELEBRATIONS = { 'fist-pump': fistPump(), 'air-thrust': airThrust(), dance: dance() };
