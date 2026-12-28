// Where the two phones of a fight meet. The same invite code leads both to the same servers,
// the same topic and the same lock, and without the code there is nothing to read.
//
// All a phone has to say is its page, see match.js. A room sends the newest one, and hands
// over the newest of everybody else's, no matter how often, how late or in what order they
// arrive. Every page says which pages its phone has seen, so a phone that missed something
// is noticed and gets it again.
import { MQTT, NOSTR, NOSTR_USED } from '../../data/online.js';
import { readPage } from '../core/versus.js';
import { MqttLine } from './mqtt.js';
import { createSigner, NostrLine } from './nostr.js';
import { createKey, hex, utf8 } from './sign.js';

const KEEP = 2 * 86_400; // seconds a server keeps a page
const ROUNDS = 200_000; // makes trying one code after another slow
const MOST = 8000; // characters of a sealed page
const TOGETHER = 120; // servers that get ready together share one message
const PATIENCE = 3000; // least time between two answers to a phone that is behind
const AGAIN = 30_000; // says it again after this long, in case it was lost, then after twice as long
const BLINK = 2000; // a connection that is back this fast is not worth a word

/** The servers of a fight. Both phones choose the same ones. */
export function serversFor(code) {
  const rank = (url) => [...code + url].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);
  const some = NOSTR.map((url) => [rank(url), url]).sort((a, b) => a[0] - b[0]).slice(0, NOSTR_USED);
  return [...MQTT.map((url) => [url, MqttLine]), ...some.map(([, url]) => [url, NostrLine])];
}

const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

/** The topic and the lock that belong to a code. */
export async function lockOf(code) {
  const base = await crypto.subtle.importKey('raw', utf8(code), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: utf8('sabre'), iterations: ROUNDS }, base, 384);
  const key = await crypto.subtle.importKey('raw', bits.slice(16), 'AES-GCM', false, ['encrypt', 'decrypt']);
  return {
    tag: hex(new Uint8Array(bits, 0, 16)),
    async seal(text) {
      const iv = crypto.getRandomValues(new Uint8Array(12)), small = await through(utf8(text), new CompressionStream('deflate-raw'));
      const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, small));
      return btoa([...iv, ...data].map((b) => String.fromCharCode(b)).join(''));
    },
    /** Throws if it was not sealed with the same code. */
    async unseal(text) {
      const data = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
      const small = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.slice(0, 12) }, key, data.slice(12));
      return new TextDecoder().decode(await through(small, new DecompressionStream('deflate-raw')));
    },
  };
}

export class Room {
  constructor(code, secret, { onPage, onOnline }) {
    this.key = createKey(secret);
    Object.assign(this, { code, onPage, onOnline, id: hex(this.key.id).slice(0, 16), page: null, pages: new Map(), lines: [], online: true, closed: false });
    Object.assign(this, { heard: [], fresh: new Set(), queue: Promise.resolve(), said: 0, seq: null, wait: AGAIN, left: 0 });
  }

  async open() {
    this.look();
    this.lock = await lockOf(this.code);
    if (this.closed) return;
    const about = { tag: this.lock.tag, id: this.id, keepSeconds: KEEP, sign: createSigner(this.key, this.lock.tag, KEEP) };
    const on = { ready: (line) => this.welcome(line), text: (text) => this.hear(text), change: () => this.look() };
    this.lines = serversFor(this.code).map(([url, Kind]) => new Kind(url, about, on));
    for (const line of this.lines) line.open();
    this.timer = setInterval(() => {
      if (Date.now() - this.said < this.wait) return;
      this.wait *= 2;
      this.say();
    }, 5000);
    globalThis.document?.addEventListener('visibilitychange', this.back);
    globalThis.addEventListener?.('online', this.reconnect);
  }

  // Phones cut connections while the game is in the background, often without a word.
  back = () => {
    if (document.hidden) this.left = Date.now();
    else if (Date.now() - this.left > 3000) this.reconnect(null, true);
  };
  reconnect = (event, all = false) => {
    for (const line of this.lines) {
      if (line.ready && !all) continue;
      line.fails = 0;
      line.open();
    }
  };
  look() {
    const online = this.lines.some((line) => line.ready);
    clearTimeout(this.blink);
    if (online === this.online || this.closed) return;
    const tell = () => {
      this.online = online;
      this.onOnline();
    };
    if (online) tell();
    else this.blink = setTimeout(tell, BLINK);
  }

  // ---------- saying ----------
  welcome(line) {
    this.fresh.add(line);
    this.gather ??= setTimeout(() => {
      this.gather = null;
      this.say([...this.fresh]);
      this.fresh.clear();
    }, TOGETHER);
  }
  /** Sends the newest page. One after the other, so an older one never comes last. */
  say(lines = this.lines) {
    this.said = Date.now();
    if (this.page.seq !== this.seq) [this.seq, this.wait] = [this.page.seq, AGAIN];
    this.queue = this.queue.then(async () => {
      const open = lines.filter((line) => line.ready);
      if (this.closed || !open.length) return;
      const seen = Object.fromEntries([...this.pages].map(([id, { seq }]) => [id, seq]));
      const text = await this.lock.seal(JSON.stringify({ ...this.page, id: this.id, seen }));
      await Promise.all(open.map((line) => line.say(text)));
    }).catch(console.error);
  }

  // ---------- hearing ----------
  async hear(text) {
    // Every server passes on the same message.
    if (typeof text !== 'string' || text.length > MOST || this.heard.includes(text)) return;
    this.heard = [text, ...this.heard.slice(0, 30)];
    let page;
    try {
      page = readPage(JSON.parse(await this.lock.unseal(text)));
    } catch {
      return; // not from somebody with the code
    }
    if (this.closed || page.side === this.page.side) return;
    const old = this.pages.get(page.id), seen = page.seen[this.id] ?? -1;
    const isNew = !old || page.seq > old.seq || (page.seq === old.seq && seen > (old.seen[this.id] ?? -1));
    // Somebody who only looks at an invite has nothing to remember yet, but gets an answer.
    if (page.games.length && isNew && (old || this.pages.size < 10)) {
      this.pages.set(page.id, page);
      this.onPage();
    }
    if (!this.page.games.length || seen >= this.page.seq) {
      clearTimeout(this.answer);
      this.answer = null;
    } else {
      this.answer ??= setTimeout(() => {
        this.answer = null;
        this.say();
      }, Math.max(TOGETHER, this.said + PATIENCE - Date.now()));
    }
  }

  close() {
    this.closed = true;
    for (const t of [this.gather, this.answer, this.blink]) clearTimeout(t);
    clearInterval(this.timer);
    for (const line of this.lines) line.close();
    globalThis.document?.removeEventListener('visibilitychange', this.back);
    globalThis.removeEventListener?.('online', this.reconnect);
  }
  /** Says the last page, and closes once it had time to arrive. */
  finish() {
    this.say();
    const end = (wasOnline) => (wasOnline && this.online ? this.close() : setTimeout(end, 3000, this.online));
    setTimeout(end, 3000, this.online);
  }
}
