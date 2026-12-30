// The light on the drawings of the rarer cards. It runs in the browser that bakes the
// pictures: the outline of a drawing is read as a rounded shape, lit from the upper left,
// with a little coloured light coming back from below. Ink lines stay black.
export const SHINE = {
  uncommon: { light: [255, 244, 214], shade: [14, 30, 22], back: [226, 190, 110], strength: 0.45 },
  rare: { light: [240, 250, 255], shade: [8, 20, 66], back: [110, 210, 255], strength: 0.8, line: [190, 226, 255, 0.5] },
  epic: { light: [255, 238, 252], shade: [38, 4, 62], back: [255, 120, 224], strength: 0.95, line: [255, 214, 250, 0.7] },
  legendary: { light: [255, 252, 224], shade: [74, 14, 4], back: [255, 186, 80], strength: 1, line: [255, 232, 160, 0.95] },
  mythic: { light: [255, 246, 236], shade: [66, 0, 14], back: [255, 110, 100], strength: 1, line: [255, 226, 214, 0.9] },
};

/** Lights the picture on a canvas. k is pixels per unit. Without hasLine, nothing is drawn outside the drawing. */
export function shine(g, W, H, k, { light, shade, back, strength, line }, hasLine) {
  const image = g.getImageData(0, 0, W, H), px = image.data, N = W * H;
  /** Squared distance to the nearest pixel that is not in the mask, by Felzenszwalb and Huttenlocher. */
  const distance = (isIn) => {
    const f = new Float32Array(N), INF = 1e9;
    for (let i = 0; i < N; i++) f[i] = isIn(i) ? INF : 0;
    const pass = (n, at) => {
      const v = new Int32Array(n), z = new Float32Array(n + 1), q = new Float32Array(n);
      let j = 0;
      v[0] = 0; z[0] = -INF; z[1] = INF;
      for (let i = 0; i < n; i++) q[i] = f[at(i)];
      for (let i = 1; i < n; i++) {
        let s = (q[i] + i * i - q[v[j]] - v[j] * v[j]) / (2 * i - 2 * v[j]);
        while (s <= z[j]) { j--; s = (q[i] + i * i - q[v[j]] - v[j] * v[j]) / (2 * i - 2 * v[j]); }
        j++; v[j] = i; z[j] = s; z[j + 1] = INF;
      }
      j = 0;
      for (let i = 0; i < n; i++) { while (z[j + 1] < i) j++; f[at(i)] = (i - v[j]) ** 2 + q[v[j]]; }
    };
    for (let x = 0; x < W; x++) pass(H, (y) => y * W + x);
    for (let y = 0; y < H; y++) pass(W, (x) => y * W + x);
    return f.map(Math.sqrt);
  };
  const inside = distance((i) => px[i * 4 + 3] > 200);
  // A pillow: steep at the edge, flat in the middle. Blurred, so that no ridges show.
  const R = 46 * k;
  let h = inside.map((d) => { const t = Math.min(1, d / R); return R * 0.62 * Math.sqrt(1 - (1 - t) ** 2); });
  const r = Math.round(4 * k);
  for (const [step, n, m] of [[1, W, H], [W, H, W], [1, W, H], [W, H, W]]) {
    const out = new Float32Array(N);
    for (let j = 0; j < m; j++) {
      const start = step === 1 ? j * W : j;
      let sum = 0;
      for (let i = -r; i < n; i++) {
        if (i + r < n) sum += h[start + (i + r) * step];
        if (i - r - 1 >= 0) sum -= h[start + (i - r - 1) * step];
        if (i >= 0) out[start + i * step] = sum / (2 * r + 1);
      }
    }
    h = out;
  }
  const outside = hasLine && line ? distance((i) => px[i * 4 + 3] <= 200) : null;
  const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x, p = i * 4;
    if (inside[i]) {
      const nx = (h[i - 1] - h[i + 1]) / 2, ny = (h[i - W] - h[i + W]) / 2, long = Math.hypot(nx, ny, 1);
      const lit = (nx * -0.52 + ny * -0.66 + 0.54) / long - 0.54, from = (nx * 0.6 + ny * 0.62) / long;
      const bright = (px[p] * 0.3 + px[p + 1] * 0.59 + px[p + 2] * 0.11) / 255, paper = ease((bright - 0.1) / 0.3);
      const up = Math.max(0, lit) * 0.95 * strength * paper, down = Math.min(0.72, Math.max(0, -lit) * 0.62 * strength + (y / H) * 0.1 * strength);
      const d = inside[i] / k, rim = ease((d - 7) / 4) * (1 - ease((d - 13) / 9)) * ease((from - 0.18) / 0.4) * 0.62 * strength * paper;
      for (let c = 0; c < 3; c++) {
        let v = px[p + c];
        v = v * (1 - down) + (v * shade[c] / 255 * 0.7 + shade[c] * 0.3) * down; // darker, towards the colour of the shade
        v = 255 - (255 - v) * (1 - up * light[c] / 255 * 0.62); // screen
        px[p + c] = 255 - (255 - v) * (1 - rim * back[c] / 255);
      }
    } else if (outside) {
      // It fades out before the side of the picture, where it would end in a hard edge.
      const d = outside[i] / k, a = line[3] * (d < 1.5 ? 1 : 0.55 * (1 - ease((d - 1.5) / 11))) * ease(Math.min(x, y, W - 1 - x, H - 1 - y) / k / 9), was = px[p + 3] / 255, all = a + was * (1 - a);
      if (all <= 0) continue;
      for (let c = 0; c < 3; c++) px[p + c] = (line[c] * a + px[p + c] * was * (1 - a)) / all;
      px[p + 3] = all * 255;
    }
  }
  g.putImageData(image, 0, 0);
}
