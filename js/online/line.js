// One connection to one message server. It stays open until it is closed: when the server
// cannot be reached, goes silent or says no, it tries again a little later.
// NostrLine and MqttLine speak the two languages these servers have.
const START = 9000; // time to get going
const ANSWER = 7000; // time to answer anything after that
const BEAT = 25_000; // time between signs of life. Servers and phones cut silent connections
const LONGEST = 30_000; // between two tries
export const NEVER = 900_000; // or almost: after a clear no

export class Line {
  /** on: ready(line), text(text) for what somebody sent, change(). */
  constructor(url, room, on) {
    Object.assign(this, { url, room, on, socket: null, ready: false, closed: false, fails: 0, timer: null });
  }

  open() {
    this.drop();
    let socket;
    try {
      socket = new WebSocket(this.address, this.protocol);
    } catch {
      return this.fail();
    }
    socket.binaryType = 'arraybuffer';
    this.socket = socket;
    // A connection that was given up can still have something to say.
    const now = (f) => (e) => this.socket === socket && f(e);
    socket.onopen = now(() => this.hello());
    socket.onmessage = now((e) => this.read(e.data));
    socket.onclose = now(() => this.fail());
    this.later(() => this.fail(), START);
  }
  get address() {
    return this.url;
  }

  later(f, ms) {
    clearTimeout(this.timer);
    this.timer = setTimeout(f, ms);
  }
  tell(data) {
    if (this.socket?.readyState === 1) this.socket.send(data);
  }
  /** Sends something the server has to answer. If it does not, the connection is dead. */
  ask(data) {
    this.tell(data);
    this.later(() => this.fail(), ANSWER);
  }
  /** It did. From the first answer on, the server passes on messages. */
  alive() {
    this.later(() => this.beat(), BEAT);
    if (this.ready) {
      this.fails = 0;
      return;
    }
    this.ready = true;
    this.on.ready(this);
    this.on.change();
  }

  fail(wait = Math.min(LONGEST, 1000 * 2 ** this.fails)) {
    this.drop();
    this.fails += 1;
    if (!this.closed) this.later(() => this.open(), wait);
  }
  drop() {
    clearTimeout(this.timer);
    const { socket, ready } = this;
    this.socket = null;
    this.ready = false;
    socket?.close();
    if (ready) this.on.change();
  }
  close() {
    this.closed = true;
    this.drop();
  }
}
