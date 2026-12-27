// Writes art/list.json, which tells the service worker what to save offline.
// Run it after adding or removing pictures:  node tools/art-list.mjs
import { readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ART = fileURLToPath(new URL('../art/', import.meta.url));
export function writeList() {
  const names = readdirSync(ART, { recursive: true }).filter((f) => /\.(webp|png|svg|jpe?g)$/.test(f)).map((f) => f.replaceAll('\\', '/')).sort();
  writeFileSync(`${ART}list.json`, `${JSON.stringify(names, null, 1)}\n`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) writeList();
