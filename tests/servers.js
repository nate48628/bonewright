// Stand-ins for the public message servers, so that the tests need no network. They follow
// the specifications (MQTT 3.1.1 and 5.0, Nostr NIP-01, 09 and 40), not what the game sends:
// anything a real server would refuse is refused, and noted in .errors.
import { createHash } from 'node:crypto';
import { MQTT, NOSTR } from '../data/online.js';
import { newGame } from '../js/core/game.js';
import { packPlayer } from '../js/core/versus.js';

class Server {
  errors = [];
  down = false; // true: nobody can connect
  silent = false; // true: takes everything and answers nothing
  links = new Set();
  visits = 0;

  /** send(data) and close() lead to the phone. Returns what the phone calls. */
  connect(send, close) {
    this.visits += 1;
    const link = this.greet((data) => !this.silent && send(data), () => {
      this.links.delete(link);
      close();
    });
    link.end = close;
    this.links.add(link);
    return {
      message: (data) => {
        if (this.silent || !this.links.has(link)) return;
        try {
          link.take(data);
        } catch (error) {
          this.errors.push(error.message);
          this.links.delete(link);
          close();
        }
      },
      closed: () => this.links.delete(link),
    };
  }
  /** Hangs up on everybody. */
  cut() {
    for (const link of [...this.links]) {
      this.links.delete(link);
      link.end();
    }
  }
}
const must = (ok, message) => {
  if (!ok) throw new Error(message);
};

// ---------- Nostr ----------
export class NostrServer extends Server {
  events = new Map();
  taken = 0;

  /** refuse(event) gives the reason for a no, or nothing. */
  constructor({ refuse = () => null, keeps = true } = {}) {
    super();
    Object.assign(this, { refuse, keeps });
  }

  greet(send) {
    const subs = new Map(), say = (...message) => send(JSON.stringify(message));
    const link = {
      subs,
      say,
      take: (data) => {
        must(typeof data === 'string', 'Nostr: not text');
        const [type, ...rest] = JSON.parse(data);
        if (type === 'REQ') {
          const [id, ...filters] = rest;
          must(typeof id === 'string' && id.length > 0 && id.length <= 64, 'Nostr: bad subscription id');
          must(filters.length > 0, 'Nostr: no filter');
          for (const f of filters) for (const k of Object.keys(f)) must(['kinds', '#x'].includes(k) && Array.isArray(f[k]), `Nostr: filter ${k}`);
          subs.set(id, filters);
          for (const e of [...this.events.values()].sort((a, b) => b.created_at - a.created_at)) if (!expired(e) && filters.some((f) => fits(f, e))) say('EVENT', id, e);
          say('EOSE', id);
        } else if (type === 'CLOSE') subs.delete(rest[0]);
        else if (type === 'EVENT') this.event(rest[0], say);
        else must(false, `Nostr: ${type}`);
      },
    };
    return link;
  }

  event(e, say) {
    const { id, pubkey, created_at, kind, tags, content, sig } = e;
    must(Object.keys(e).length === 7 && /^[0-9a-f]{64}$/.test(id) && /^[0-9a-f]{64}$/.test(pubkey) && /^[0-9a-f]{128}$/.test(sig), 'Nostr: bad event');
    must(tags.every((t) => Array.isArray(t) && t.every((x) => typeof x === 'string')) && Number.isInteger(created_at), 'Nostr: bad tags or time');
    must(id === createHash('sha256').update(JSON.stringify([0, pubkey, created_at, kind, tags, content])).digest('hex'), 'Nostr: wrong id');
    const no = this.refuse(e);
    if (no) return say('OK', id, false, ...[no].flat());
    if (Math.abs(created_at - Date.now() / 1000) > 600) return say('OK', id, false, 'invalid: created_at is too far from now');
    if (this.events.has(id)) return say('OK', id, true, 'duplicate: already have this event');
    if (kind >= 30000 && kind < 40000 && this.keeps) {
      const place = (x) => [x.kind, x.pubkey, x.tags.find(([t]) => t === 'd')?.[1] ?? ''].join();
      for (const [other, x] of this.events) {
        if (place(x) !== place(e)) continue;
        if (x.created_at > created_at || (x.created_at === created_at && x.id < id)) return say('OK', id, false, 'replaced: have newer event');
        this.events.delete(other);
      }
      this.events.set(id, e);
    }
    this.taken += 1;
    say('OK', id, true, '');
    for (const link of this.links) for (const [sub, filters] of link.subs) if (filters.some((f) => fits(f, e))) link.say('EVENT', sub, e);
  }
}
const expired = (e) => Number(e.tags.find(([t]) => t === 'expiration')?.[1] ?? Infinity) < Date.now() / 1000;
const fits = (f, e) => (!f.kinds || f.kinds.includes(e.kind)) && (!f['#x'] || e.tags.some(([t, v]) => t === 'x' && f['#x'].includes(v)));

// ---------- MQTT ----------
class Reader {
  constructor(bytes) {
    Object.assign(this, { bytes, at: 0 });
  }
  take(n) {
    must(this.at + n <= this.bytes.length, 'MQTT: packet too short');
    return this.bytes.subarray(this.at, (this.at += n));
  }
  byte() {
    return this.take(1)[0];
  }
  word() {
    return this.take(2).readUInt16BE();
  }
  text() {
    return this.take(this.word()).toString('utf8');
  }
  size() {
    let n = 0;
    for (let i = 0; ; i++) {
      must(i < 4, 'MQTT: bad length');
      const b = this.byte();
      n += (b & 127) * 128 ** i;
      if (b < 128) return n;
    }
  }
  /** Only the one the game uses. */
  properties() {
    const end = this.size() + this.at, found = {};
    while (this.at < end) {
      must(this.byte() === 2 && !('expiry' in found), 'MQTT: property not expected');
      found.expiry = this.take(4).readUInt32BE();
    }
    must(this.at === end, 'MQTT: properties do not fit');
    return found;
  }
  get left() {
    return this.bytes.length - this.at;
  }
}
const sized = (n) => (n < 128 ? [n] : [(n % 128) + 128, ...sized(Math.floor(n / 128))]);
const short = (n) => [n >> 8, n & 255];
const string = (s) => [...short(Buffer.byteLength(s)), ...Buffer.from(s)];
const matches = (filter, topic) => {
  const f = filter.split('/'), t = topic.split('/');
  return f.length === t.length && f.every((x, i) => x === '+' || x === t[i]);
};

export class MqttServer extends Server {
  kept = new Map();
  taken = 0;

  /** versions: which it speaks. rude: hangs up on others without a word. login: 'name:password'. */
  constructor({ versions = [4, 5], rude = false, keeps = true, login = null, allow = true } = {}) {
    super();
    Object.assign(this, { versions, rude, keeps, login, allow });
  }

  greet(send, close) {
    let rest = Buffer.alloc(0);
    const link = { version: 0, filters: [], put: (type, ...parts) => {
      const body = parts.flat();
      send(Buffer.from([type, ...sized(body.length), ...body]));
    } };
    link.take = (data) => {
      must(typeof data !== 'string', 'MQTT: text instead of bytes');
      rest = Buffer.concat([rest, Buffer.from(data)]);
      while (rest.length > 1) {
        const head = new Reader(rest);
        const first = head.byte();
        let size;
        try {
          size = head.size();
        } catch {
          return;
        }
        if (head.left < size) return;
        const body = new Reader(head.take(size));
        rest = rest.subarray(head.at);
        this.packet(link, first, body, close);
        must(body.left === 0, 'MQTT: bytes left over');
      }
    };
    return link;
  }

  packet(link, first, body, close) {
    const type = first >> 4, five = link.version === 5;
    must(type === 1 || link.version, 'MQTT: must connect first');
    if (type === 1) {
      must(!link.version && first === 0x10 && body.text() === 'MQTT', 'MQTT: bad connect');
      const version = body.byte(), flags = body.byte();
      if (!this.versions.includes(version)) {
        body.take(body.left);
        if (!this.rude) link.put(0x20, 0, version === 5 ? 1 : 0x84);
        return close();
      }
      must((flags & 1) === 0 && flags & 2, 'MQTT: bad flags');
      body.word();
      if (version === 5) body.properties();
      must(/^[0-9a-zA-Z]{1,23}$/.test(body.text()), 'MQTT: bad client id');
      const login = flags & 0x80 ? `${body.text()}:${flags & 0x40 ? body.text() : ''}` : null;
      if (this.login && login !== this.login) {
        link.put(0x20, 0, version === 5 ? [0x87, 0] : 5);
        return close();
      }
      link.version = version;
      // Real servers send all kinds of properties here.
      link.put(0x20, 0, 0, ...(version === 5 ? [this.keeps ? [8, 0x22, 0, 10, 0x27, 0, 1, 0, 0] : [2, 0x25, 0]] : []));
    } else if (type === 8) {
      must(first === 0x82, 'MQTT: bad subscribe');
      const id = body.word();
      must(id > 0, 'MQTT: no packet id');
      if (five) body.properties();
      const answers = [], added = [];
      must(body.left > 0, 'MQTT: subscribes to nothing');
      while (body.left) {
        const filter = body.text(), options = body.byte();
        must(five ? options < 0x40 && (options & 3) < 3 : options < 3, 'MQTT: bad options');
        answers.push(this.allow ? 0 : five ? 0x87 : 0x80);
        if (this.allow) added.push({ filter, quiet: Boolean(options & 4) });
      }
      link.filters.push(...added);
      link.put(0x90, short(id), five ? [0] : [], answers);
      for (const [topic, { payload, until }] of this.kept) if (until > Date.now() && added.some((f) => matches(f.filter, topic))) this.pass(link, topic, payload, 1, until);
    } else if (type === 3) {
      const qos = (first >> 1) & 3, retain = first & 1, topic = body.text(), id = qos ? body.word() : 0;
      must(qos < 2 && !(first & 8) && !/[+#]/.test(topic) && topic, 'MQTT: bad publish');
      must(!qos || id > 0, 'MQTT: no packet id');
      const { expiry = Infinity } = five ? body.properties() : {}, payload = body.take(body.left), until = Date.now() + expiry * 1000;
      if (retain && !this.keeps) {
        if (five) link.put(0xe0, 0x9a, 0);
        return close();
      }
      this.taken += 1;
      if (retain) this.kept.set(topic, { payload, until });
      if (qos) link.put(0x40, short(id));
      for (const to of this.links) if (to.filters?.some((f) => matches(f.filter, topic) && !(f.quiet && to === link))) this.pass(to, topic, payload, 0, until);
    } else if (type === 12) {
      must(first === 0xc0, 'MQTT: bad ping');
      link.put(0xd0);
    } else must(false, `MQTT: packet ${type}`);
  }
  pass(link, topic, payload, retain, until) {
    const left = Math.round((until - Date.now()) / 1000), extras = until < Infinity ? [2, left >>> 24, (left >> 16) & 255, (left >> 8) & 255, left & 255] : [];
    link.put(0x30 | retain, string(topic), link.version === 5 ? [extras.length, ...extras] : [], [...payload]);
  }
}

// ---------- the browser's side ----------
/** A WebSocket class that leads to stand-ins. servers: a Map from host to stand-in. */
export const socketsTo = (servers) => class {
  readyState = 0;
  constructor(url, protocol) {
    const { host, username, hash } = new URL(url), server = servers.get(host);
    if (username || hash) throw new SyntaxError('Browsers refuse this address');
    setImmediate(() => {
      if (this.readyState) return;
      if (!server || server.down || (server instanceof MqttServer) !== (protocol === 'mqtt')) return this.close();
      this.readyState = 1;
      this.link = server.connect((data) => this.pieces(data).forEach((piece) => setImmediate(() => this.readyState === 1 && this.onmessage?.({ data: piece }))), () => setImmediate(() => this.close()));
      this.onopen?.({});
    });
  }
  /** Bytes may arrive in any pieces, so they do. */
  pieces(data) {
    if (typeof data === 'string') return [data];
    const cut = Math.floor(data.length * ((this.cuts = ((this.cuts ?? 0) + 0.37) % 1)));
    return [data.subarray(0, cut), data.subarray(cut)].filter((p) => p.length).map((p) => new Uint8Array(p).buffer);
  }
  send(data) {
    if (this.readyState !== 1) throw new Error('Not open');
    const { link } = this;
    setImmediate(() => link.message(data));
  }
  close() {
    if (this.readyState === 3) return;
    this.readyState = 3;
    this.link?.closed();
    setImmediate(() => this.onclose?.({}));
  }
};

// ---------- for the tests ----------
export const player = (race, name) => packPlayer({ ...newGame(race), race }, name);
export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
export async function until(f, what, ms = 5000) {
  const end = Date.now() + ms;
  while (!f()) {
    if (Date.now() > end) throw new Error(`Never happened: ${what}`);
    await sleep(5);
  }
}
/** Everything in data/online.js, but on this machine. change(host, i) can give another stand-in. */
export function internet(change = () => null) {
  const servers = new Map([...MQTT.map((url, i) => [url, i, MqttServer]), ...NOSTR.map((url, i) => [url, i + MQTT.length, NostrServer])].map(([url, i, Kind]) => {
    const { host, username, password } = new URL(url);
    return [host, change(host, i) ?? new Kind(username ? { login: `${username}:${password}`, versions: [4] } : {})];
  }));
  globalThis.WebSocket = socketsTo(servers);
  return servers;
}
/** How many servers keep notes of n phones, for a phone that is not there when they were sent. */
export const keeping = (servers, n = 1) => [...servers.values()].filter((s) => (s.kept ?? s.events).size >= n).length;
export const complaints = (servers) => [...servers.values()].flatMap((s) => s.errors);
