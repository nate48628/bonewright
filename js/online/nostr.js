// Nostr servers, made for social networks: https://github.com/nostr-protocol/nips/blob/master/01.md
// Messages are signed JSON. One of the first kind replaces the one before it and is kept until
// it expires, so a friend can open an invite while the game of whoever sent it is closed.
import { Line, NEVER } from './line.js';
import { hex, sha256, sign, utf8 } from './sign.js';

const KEPT = 36917, PASSING = 26917; // kept by the server, or only passed on to who is there
const PAUSE = 20_000; // after "too much", if the server does not say how long

/** Signs a text, once for all servers. A later message always has a later time. */
export function createSigner(key, tag, keepSeconds) {
  let at = 0, last = null, made = {};
  return (text, kind) => {
    if (text !== last) {
      last = text;
      at = Math.max(Math.floor(Date.now() / 1000), at + 1);
      made = {};
    }
    return (made[kind] ??= (async (created_at) => {
      const pubkey = hex(key.id), tags = [['x', tag]];
      if (kind === KEPT) tags.unshift(['d', tag], ['expiration', String(created_at + keepSeconds)]);
      const id = await sha256(utf8(JSON.stringify([0, pubkey, created_at, kind, tags, text])));
      return { id: hex(id), pubkey, created_at, kind, tags, content: text, sig: hex(await sign(id, key)) };
    })(at));
  };
}

export class NostrLine extends Line {
  kind = KEPT;
  text = null; // the last message
  sent = null; // its id
  pause = null;

  hello() {
    this.tell(this.request);
  }
  beat() {
    this.ask(this.request); // gives what is kept once more, and with it whatever was missed
  }
  get request() {
    return JSON.stringify(['REQ', 'room', { kinds: [KEPT, PASSING], '#x': [this.room.tag] }]);
  }

  read(data) {
    let type, about, what, why, ms;
    try {
      [type, about, what, why, ms] = JSON.parse(data);
    } catch {
      return;
    }
    if (type === 'EVENT') this.on.text(what?.content);
    else if (type === 'EOSE') this.alive();
    else if (type === 'OK') {
      this.alive();
      if (!what && about === this.sent) this.refused(String(why), Number(ms));
    } else if (type === 'CLOSED') this.fail(/^rate-limited/.test(what) ? Number(why) || PAUSE : /^error/.test(what) ? undefined : NEVER);
  }
  refused(why, ms) {
    if (/^(duplicate|replaced|mute)/.test(why)) return; // it has this one, or a later one, or nobody listens
    if (/^rate-limited/.test(why)) {
      clearTimeout(this.pause);
      this.pause = setTimeout(() => {
        this.pause = null;
        this.say(this.text); // whatever is the newest by then
      }, ms || PAUSE);
    } else if (this.kind === KEPT) {
      this.kind = PASSING;
      this.say(this.text);
    } else this.fail(NEVER);
  }

  async say(text) {
    this.text = text;
    if (this.pause || !this.ready) return;
    const message = await this.room.sign(text, this.kind);
    if (this.text !== text || !this.ready) return;
    this.sent = message.id;
    this.ask(JSON.stringify(['EVENT', message]));
  }
  close() {
    clearTimeout(this.pause);
    super.close();
  }
}
