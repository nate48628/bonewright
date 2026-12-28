// The Nostr servers only take messages with a signature, on the curve secp256k1 as BIP 340
// describes it, which browsers cannot make by themselves. Every fight has a new key, so a
// signature says nothing about the player. What keeps a message secret is in room.js.
const P = 2n ** 256n - 2n ** 32n - 977n;
const N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
const G = [0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n, 0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n, 1n];

export const hex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
export const unhex = (text) => Uint8Array.from(text.match(/../g) ?? [], (b) => parseInt(b, 16));
export const utf8 = (text) => new TextEncoder().encode(text);
const toNumber = (bytes) => BigInt(`0x${hex(bytes)}`);
const toBytes = (n) => unhex(n.toString(16).padStart(64, '0'));

export async function sha256(...parts) {
  const all = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  parts.reduce((at, p) => (all.set(p, at), at + p.length), 0);
  return new Uint8Array(await crypto.subtle.digest('SHA-256', all));
}
async function tagged(tag, ...parts) {
  const t = await sha256(utf8(tag));
  return sha256(t, t, ...parts);
}

// ---------- points on the curve, as x, y, z so that only the last step divides ----------
const mod = (a, m = P) => ((a %= m) < 0n ? a + m : a);
function inverse(a) {
  let [r, next, x, y] = [P, mod(a), 0n, 1n];
  while (next) {
    const q = r / next;
    [r, next, x, y] = [next, r - q * next, y, x - q * y];
  }
  return mod(x);
}
function double([x, y, z]) {
  const a = mod(x * x), b = mod(y * y), c = mod(b * b), e = 3n * a;
  const d = mod(2n * ((x + b) * (x + b) - a - c)), x2 = mod(e * e - 2n * d);
  return [x2, mod(e * (d - x2) - 8n * c), mod(2n * y * z)];
}
function add(p, q) {
  if (!p) return q;
  const [x1, y1, z1] = p, [x2, y2, z2] = q, zz1 = mod(z1 * z1), zz2 = mod(z2 * z2);
  const u = mod(x1 * zz2), s = mod(y1 * z2 * zz2), h = mod(x2 * zz1 - u), r = mod(y2 * z1 * zz1 - s);
  if (!h) return r ? null : double(p);
  const hh = mod(h * h), hhh = mod(h * hh), v = mod(u * hh), x = mod(r * r - hhh - 2n * v);
  return [x, mod(r * (v - x) - s * hhh), mod(h * z1 * z2)];
}
function times(k) {
  let sum = null;
  for (let q = G; k; k >>= 1n, q = double(q)) if (k & 1n) sum = add(sum, q);
  const z = inverse(sum[2]), zz = mod(z * z);
  return { x: mod(sum[0] * zz), y: mod(sum[1] * zz * z) };
}

/** A key for one fight. secret and id are bytes: 32 random ones, and the public half. */
export function createKey(secret = crypto.getRandomValues(new Uint8Array(32))) {
  const d = toNumber(secret), { x, y } = times(d);
  return { secret, id: toBytes(x), d: y & 1n ? N - d : d };
}

/** The signature of 32 bytes, as 64 bytes. */
export async function sign(message, key, salt = crypto.getRandomValues(new Uint8Array(32))) {
  const mask = await tagged('BIP0340/aux', salt);
  const k = mod(toNumber(await tagged('BIP0340/nonce', toBytes(key.d).map((b, i) => b ^ mask[i]), key.id, message)), N);
  const { x, y } = times(k), r = toBytes(x);
  const e = toNumber(await tagged('BIP0340/challenge', r, key.id, message));
  return Uint8Array.from([...r, ...toBytes(mod((y & 1n ? N - k : k) + e * key.d, N))]);
}
