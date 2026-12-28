// Tries every message server the way a fight uses it.
import { MQTT, NOSTR } from '../../data/online.js';
import { MqttLine } from './mqtt.js';
import { createSigner, NostrLine } from './nostr.js';
import { createKey, hex } from './sign.js';

const AT_ONCE = 4;
const LIMIT = 12_000; // for a message to arrive
const LATE = 3500; // for a message that was kept
const random = () => hex(crypto.getRandomValues(new Uint8Array(16)));

/** One phone listens, one speaks, and a third comes too late and asks what was kept. */
function tryServer(url, Kind, signal) {
  return new Promise((done) => {
    const tag = random(), message = random(), lines = [];
    let sent = 0, ms = null, timer = null;
    const end = (keeps = false) => {
      clearTimeout(timer);
      signal.removeEventListener('abort', stop);
      for (const line of lines) line.close();
      done({ name: new URL(url).hostname, works: ms !== null, ms, keeps });
    };
    const stop = () => end();
    const phone = (ready, text = () => {}) => {
      const key = createKey(), room = { tag, id: hex(key.id).slice(0, 16), keepSeconds: 120, sign: createSigner(key, tag, 120) };
      const line = new Kind(url, room, { ready, text, change: () => {} });
      lines.push(line);
      line.open();
    };
    signal.addEventListener('abort', stop);
    timer = setTimeout(stop, LIMIT);
    phone(() => lines.length < 2 && phone((line) => {
      sent = performance.now();
      line.say(message);
    }), (text) => {
      if (text !== message || ms !== null) return;
      ms = Math.round(performance.now() - sent);
      clearTimeout(timer);
      timer = setTimeout(stop, LATE);
      phone(() => {}, (kept) => kept === message && end(true));
    });
  });
}

/** Calls onResult with { name, works, ms, keeps } for each server, a few at a time. */
export async function checkServers(onResult, signal) {
  const todo = [...MQTT.map((url) => [url, MqttLine]), ...NOSTR.map((url) => [url, NostrLine])];
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    while (todo.length && !signal.aborted) onResult(await tryServer(...todo.shift(), signal));
  }));
}
