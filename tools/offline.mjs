// Writes down what the service worker saves for offline play: every picture with a code for
// its content (art/list.json), and one code for the content of all other files (in sw.js).
// Phones notice an update by that code. Run it after any change:  node tools/offline.mjs
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root));
export const hash = (data) => createHash('sha256').update(data).digest('hex').slice(0, 12);

/** The files sw.js lists. They are saved together. */
export function coreFiles() {
  const source = read('sw.js').toString();
  return new Function(`${source.slice(source.indexOf('const CORE'), source.indexOf('];') + 2)} return CORE;`)();
}
export const version = () => hash(coreFiles().map((f) => hash(read(f === './' ? 'index.html' : f))).join(''));

export function pictures() {
  const names = readdirSync(new URL('art/', root), { recursive: true }).map((f) => f.replaceAll('\\', '/'));
  return Object.fromEntries(names.filter((f) => /\.(webp|png|svg|jpe?g)$/.test(f)).sort().map((f) => [f, hash(read(`art/${f}`))]));
}

/** Writes both down. The tools that draw pictures do this too. */
export function writeVersion() {
  writeFileSync(new URL('art/list.json', root), `${JSON.stringify(pictures(), null, 1)}\n`);
  writeFileSync(new URL('sw.js', root), read('sw.js').toString().replace(/VERSION = '\w*'/, `VERSION = '${version()}'`));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) writeVersion();
