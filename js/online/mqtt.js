// MQTT servers, made for small devices: https://docs.oasis-open.org/mqtt/mqtt/v5.0/mqtt-v5.0.html
// Messages are short binary packets on a topic. Version 5 can ask the server to keep the last
// one for a while. Older servers would never let go of it again, so they only pass it on.
import { Line, NEVER } from './line.js';
import { hex, utf8 } from './sign.js';

const CONNECT = 0x10, CONNACK = 2, PUBLISH = 3, PUBACK = 4, SUBSCRIBE = 0x82, SUBACK = 9, PING = 0xc0, PONG = 13, BYE = 14;
const NOT_KEPT = 0x9a; // a server that does not keep messages hangs up with this

const word = (n) => [n >> 8, n & 255];
const text = (s) => [...word(utf8(s).length), ...utf8(s)];
/** A length takes one byte for every 7 bits. */
const size = (n) => (n < 128 ? [n] : [(n & 127) | 128, ...size(n >> 7)]);
const packet = (type, ...parts) => {
  const body = parts.flat();
  return Uint8Array.from([type, ...size(body.length), ...body]);
};
/** Reads a length: [length, where it ends], or null if some of it is missing. */
function readSize(bytes, at) {
  let n = 0;
  for (let i = 0; i < 4; i++) {
    if (at + i >= bytes.length) return null;
    n += (bytes[at + i] & 127) * 128 ** i;
    if (bytes[at + i] < 128) return [n, at + i + 1];
  }
  return [Infinity, at];
}

export class MqttLine extends Line {
  protocol = 'mqtt';
  version = 5;
  keeps = true;
  greeted = null; // null before it was greeted, false until it answers, then true
  rest = new Uint8Array();
  count = 0;

  get address() {
    const url = new URL(this.url);
    url.username = url.password = '';
    return url.href;
  }
  /** Version 5 has room for extras in most packets. */
  extras(...bytes) {
    return this.version === 5 ? [bytes.length, ...bytes] : [];
  }

  hello() {
    const { username, password } = new URL(this.url), id = hex(crypto.getRandomValues(new Uint8Array(10)));
    this.rest = new Uint8Array();
    this.greeted = false;
    this.tell(packet(CONNECT, text('MQTT'), this.version, username ? 0xc2 : 2, word(60), this.extras(), text(id), username ? [...text(username), ...text(password)] : []));
  }
  beat() {
    this.ask(packet(PING));
  }
  fail(wait) {
    if (this.greeted === false) {
      // Older servers do not answer to version 5, or say that they do not know it.
      if (this.version === 5) wait = 300;
      this.version = this.version === 5 ? 4 : 5;
    }
    super.fail(wait);
  }
  drop() {
    this.greeted = null;
    super.drop();
  }

  /** What arrives can hold several packets, or only a part of one. */
  read(data) {
    const { socket } = this;
    let bytes = new Uint8Array([...this.rest, ...new Uint8Array(data)]);
    while (this.socket === socket) {
      const length = readSize(bytes, 1);
      if (!length || length[1] + length[0] > bytes.length) break;
      const end = length[1] + length[0];
      this.take(bytes[0], bytes.subarray(length[1], end));
      bytes = bytes.subarray(end);
    }
    this.rest = bytes;
  }
  take(first, body) {
    const type = first >> 4, five = this.version === 5;
    if (type === CONNACK) {
      if (body[1]) return this.fail();
      this.greeted = true;
      // 4: not what this phone sends itself
      this.tell(packet(SUBSCRIBE, word(1), this.extras(), text(`${this.room.tag}/+`), five ? 4 : 0));
    } else if (type === SUBACK) {
      if (body.at(-1) >= 128) this.fail(NEVER);
      else this.alive();
    } else if (type === PONG || type === PUBACK) this.alive();
    else if (type === BYE) {
      if (body[0] === NOT_KEPT) this.keeps = false;
      this.fail();
    } else if (type === PUBLISH) {
      let at = 2 + body[0] * 256 + body[1];
      if (five) {
        const extras = readSize(body, at);
        at = extras[1] + extras[0];
      }
      this.on.text(new TextDecoder().decode(body.subarray(at)));
    }
  }

  async say(message) {
    if (!this.ready) return;
    this.count = (this.count % 65535) + 1;
    const keep = this.version === 5 && this.keeps, s = this.room.keepSeconds;
    // 0x32: the server confirms it. 1: and keeps it, for as long as the extra number 2 says
    this.ask(packet(0x32 | (keep ? 1 : 0), text(`${this.room.tag}/${this.room.id}`), word(this.count), this.extras(2, s >>> 24, (s >> 16) & 255, (s >> 8) & 255, s & 255), [...utf8(message)]));
  }
}
