// Embers for the focused Epic, Legendary or Mythic card. One canvas, one sprite each.
const COUNT = 24;

const TINTS = {
  legendary: ['#fff6d0', '#ffc648', 'rgba(255,120,20,0)'],
  mythic: ['#fff3e2', '#ff4a42', 'rgba(170,0,30,0)'],
  epic: ['#fff0ff', '#f08cff', 'rgba(150,40,255,0)'],
};

function makeSprite(colours) {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const fill = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  fill.addColorStop(0, colours[0]);
  fill.addColorStop(0.25, colours[1]);
  fill.addColorStop(1, colours[2]);
  g.fillStyle = fill;
  g.fillRect(0, 0, 32, 32);
  return c;
}

export class Embers {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.sprites = Object.fromEntries(Object.entries(TINTS).map(([k, v]) => [k, makeSprite(v)]));
    this.sprite = this.sprites.legendary;
    this.on = false;
    this.list = Array.from({ length: COUNT }, () => this.spawn({}, true));
  }

  spawn(p, anywhere = false) {
    p.x = Math.random();
    p.y = anywhere ? Math.random() : 1.02;
    p.size = 3 + Math.random() ** 2 * 11;
    p.rise = 0.05 + Math.random() * 0.11;
    p.phase = Math.random() * 6.28;
    return p;
  }

  resize() {
    // Embers are soft, so one pixel per CSS pixel looks the same and is far cheaper.
    const ratio = 1;
    this.w = this.canvas.clientWidth;
    this.h = this.canvas.clientHeight;
    this.canvas.width = Math.round(this.w * ratio);
    this.canvas.height = Math.round(this.h * ratio);
    this.g.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.g.globalCompositeOperation = 'lighter';
  }

  setActive(on, tint = 'legendary') {
    this.sprite = this.sprites[tint];
    this.on = on;
    this.canvas.hidden = !on;
    if (on) this.resize();
  }

  draw(time, dt, lean) {
    if (!this.on) return;
    const { g, w, h } = this;
    g.clearRect(0, 0, w, h);
    for (const p of this.list) {
      p.y -= p.rise * dt;
      if (p.y < -0.05) this.spawn(p);
      const x = (p.x + Math.sin(time * 0.9 + p.phase) * 0.025 + lean * p.size * 0.004) * w;
      const fade = Math.min(1, (1 - p.y) * 6, p.y * 4);
      g.globalAlpha = Math.max(0, fade * (0.55 + 0.45 * Math.sin(time * 3 + p.phase)));
      g.drawImage(this.sprite, x - p.size, p.y * h - p.size, p.size * 2, p.size * 2);
    }
  }
}
