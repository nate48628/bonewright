// Foil patterns, painted once into small canvases that the graphics chip
// stretches. Moving one is far cheaper than moving a CSS gradient with a blend
// mode, which has to be recalculated at full screen resolution every frame.
const W = 300, H = 420; // stretched over 1.5 x the card

function paint(draw) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  draw(c.getContext('2d'));
  return c;
}

/** Repeating soft stripes. stops: [position 0-1, colour] across one period. */
function stripes(g, degrees, period, stops) {
  const a = (degrees * Math.PI) / 180;
  const reach = Math.hypot(W, H);
  g.save();
  g.translate(W / 2, H / 2);
  g.rotate(a);
  for (let x = -reach; x < reach; x += period) {
    const fill = g.createLinearGradient(x, 0, x + period, 0);
    for (const [at, colour] of stops) fill.addColorStop(at, colour);
    g.fillStyle = fill;
    g.fillRect(x, -reach, period + 0.5, reach * 2);
  }
  g.restore();
}

export const FOILS = {
  // Cold diagonal light over the whole Rare picture.
  rare: () => paint((g) => stripes(g, 25, 100, [
    [0, 'rgba(120,200,255,0)'], [0.3, 'rgba(120,200,255,.22)'], [0.4, 'rgba(238,250,255,.6)'],
    [0.5, 'rgba(160,175,255,.26)'], [0.68, 'rgba(120,200,255,0)'], [1, 'rgba(120,200,255,0)'],
  ])),
  // A band of rainbow behind the Legendary subject, so its ink stays black. The golden
  // scene shows between the bands.
  spectrum: () => paint((g) => stripes(g, 28, 190, [
    [0, 'rgba(255,90,130,0)'], [0.16, 'rgba(255,90,130,.26)'], [0.27, 'rgba(255,220,100,.2)'], [0.38, 'rgba(100,245,180,.22)'],
    [0.49, 'rgba(90,185,255,.26)'], [0.6, 'rgba(205,110,255,.24)'], [0.76, 'rgba(255,90,130,0)'], [1, 'rgba(255,90,130,0)'],
  ])),
  // Embers and pale bone behind the Mythic subject.
  blood: () => paint((g) => stripes(g, 28, 170, [
    [0, 'rgba(255,60,50,.42)'], [0.22, 'rgba(255,170,90,.3)'], [0.4, 'rgba(255,240,215,.22)'],
    [0.58, 'rgba(200,30,70,.34)'], [0.8, 'rgba(120,20,60,.3)'], [1, 'rgba(255,60,50,.42)'],
  ])),
  // Narrow glints that pass in front of it.
  glints: () => paint((g) => stripes(g, -28, 150, [
    [0, 'rgba(255,245,215,0)'], [0.42, 'rgba(255,190,240,.1)'], [0.5, 'rgba(255,250,225,.42)'],
    [0.58, 'rgba(170,235,255,.12)'], [0.72, 'rgba(255,245,215,0)'], [1, 'rgba(255,245,215,0)'],
  ])),
};

/** Light rays for big reveals, fading out before the edge. */
export function paintRays(canvas, colour) {
  const size = 320, half = size / 2;
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  g.translate(half, half);
  g.fillStyle = colour;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2, w = i % 2 ? 0.05 : 0.09;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.cos(a - w) * half, Math.sin(a - w) * half);
    g.lineTo(Math.cos(a + w) * half, Math.sin(a + w) * half);
    g.fill();
  }
  const fade = g.createRadialGradient(0, 0, half * 0.2, 0, 0, half);
  fade.addColorStop(0, 'rgba(0,0,0,.95)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = fade;
  g.fillRect(-half, -half, size, size);
}
