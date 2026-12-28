// One fight between two players, as this phone sees it. The room in the database is the
// only truth: both characters and the list of moves, none of which can be changed once
// written. A phone that was closed reads the list again and is up to date.
import { INVITE_HOURS } from '../../data/online.js';
import { GAME } from '../../data/theme.js';
import { allOf, eventsOf, newCode, playTurn, readPlayer, startVersus, viewOf } from '../core/versus.js';
import { NOW } from './relay.js';

const turnKey = (n) => `t${String(n).padStart(3, '0')}`;

const isOld = (room) => Date.now() - room.at > INVITE_HOURS * 3_600_000;

/** What went wrong, in words for the player. */
export class Problem extends Error {}

export class Match {
  constructor(relay, code, side) {
    Object.assign(this, { relay, code, side, isHost: side === 'host', room: undefined, fight: null, closed: false, online: true, waiting: null });
  }

  static async host(relay, player) {
    const code = newCode();
    if (!(await relay.put(`rooms/${code}`, { v: GAME.version, at: NOW, host: player }))) throw new Problem('The invite could not be made. Try again in a moment.');
    return new Match(relay, code, 'host');
  }

  /** Reads an invite without accepting it. */
  static async look(relay, code) {
    const room = await relay.get(`rooms/${code}`);
    if (!room?.host) throw new Problem('There is no fight with this code. It may have been cancelled.');
    if (room.guest) throw new Problem('Somebody has already joined this fight.');
    if (isOld(room)) throw new Problem('This invite is too old. Ask for a new one.');
    if (room.v !== GAME.version) throw new Problem('You do not have the same version of the game. Both close it completely, open it again and make a new invite.');
    try {
      return readPlayer(room.host);
    } catch {
      throw new Problem('This invite is damaged. Ask for a new one.');
    }
  }

  static async join(relay, code, player) {
    if (!(await relay.put(`rooms/${code}/guest`, player))) {
      const guest = await relay.get(`rooms/${code}/guest`);
      if (!guest) throw new Problem('This invite was cancelled.');
      // The same means that it was stored, but the answer was lost on the way.
      if (guest !== player) throw new Problem('Somebody has already joined this fight.');
    }
    return new Match(relay, code, 'guest');
  }

  /** onChange is called when the other player joined, gave up, left or wants a rematch. */
  open(onChange) {
    this.onChange = onChange;
    this.stop = this.relay.watch(`rooms/${this.code}`, (room) => this.update(room), (online) => this.setOnline(online));
  }

  setOnline(online) {
    if (online === this.online || this.closed) return;
    this.online = online;
    this.onChange();
  }

  close() {
    this.closed = true;
    this.stop?.();
    this.release();
  }

  update(room) {
    if (this.closed) return;
    const before = this.room;
    this.room = room;
    if (room?.guest && !this.fight && !this.broken) this.begin(room);
    this.release();
    if (!before || !room || ['guest', 'end', 'next'].some((k) => before[k] !== room[k])) this.onChange();
  }

  begin(room) {
    try {
      this.players = { host: readPlayer(room.host), guest: readPlayer(room.guest) };
      if (room.v !== GAME.version) throw new Error('Another version');
      this.fight = startVersus(this.players.host, this.players.guest);
      // Moves made before this phone was closed are not shown again.
      while (this.next() !== undefined) if (!this.apply(this.next())) throw new Error('A move is not allowed.');
    } catch {
      this.fight = null;
      this.broken = true;
    }
  }

  next() {
    return this.room?.turns?.[turnKey(this.fight.count)];
  }
  apply(index) {
    const events = playTurn(this.fight, index);
    if (!events) this.broken = true;
    return events && { index, events: eventsOf(events, this.isHost) };
  }

  /** Why the fight cannot go on, or null. */
  get problem() {
    if (this.broken) return 'The two games no longer agree. Both close the game completely, open it again and start a new fight.';
    if (this.room && !this.room.guest && isOld(this.room)) return 'Your invite has expired. Make a new one.';
    if (this.room === null && !this.fight?.battle.result) return this.fight ? 'The other player closed this fight.' : 'This invite was cancelled.';
    return null;
  }

  // ---------- what the battle screen uses ----------
  get name() {
    return this.foe.name;
  }
  get about() {
    return `Strength ${this.foe.strength}`;
  }
  get you() {
    return this.players[this.side];
  }
  get foe() {
    return this.players[this.isHost ? 'guest' : 'host'];
  }
  get all() {
    return allOf(this.fight.all, this.isHost);
  }
  /** Who gave up: 'you', 'foe' or null. A fight that was already decided stays so. */
  get gaveUp() {
    const { end } = this.room ?? {};
    return !end || this.fight.battle.result ? null : end === this.side ? 'you' : 'foe';
  }
  get battle() {
    const battle = viewOf(this.fight.battle, this.isHost);
    return this.gaveUp ? { ...battle, result: this.gaveUp === 'you' ? 'lost' : 'won' } : battle;
  }

  /** Your move. It counts once it is stored, and only then it is shown. */
  async play(index) {
    const path = `rooms/${this.code}/turns/${turnKey(this.fight.count)}`;
    try {
      const stored = await this.relay.put(path, index, { tries: Infinity, goOn: () => !this.closed && !this.gaveUp && Boolean(this.room), onFail: () => this.setOnline(false) });
      this.setOnline(true);
      // Refused if it was stored before but the answer was lost, or from another tab.
      const move = stored ? index : await this.relay.get(path);
      return this.closed || this.gaveUp || typeof move !== 'number' ? null : this.apply(move);
    } catch {
      return null;
    }
  }

  /** The other player's move, once there is one, or null if there will be none. */
  async theirs() {
    while (this.next() === undefined) {
      if (this.closed || this.gaveUp || !this.room) return null;
      await new Promise((done) => (this.waiting = done));
    }
    return this.closed ? null : this.apply(this.next());
  }
  release() {
    this.waiting?.();
    this.waiting = null;
  }

  /** Shown as soon as it is stored, without waiting to hear it back. */
  async giveUp() {
    if (!(await this.relay.put(`rooms/${this.code}/end`, this.side)) || !this.room) return;
    this.room = { ...this.room, end: this.side };
    this.release();
    this.onChange?.();
  }
  /** The code of a rematch that somebody asked for. */
  get rematch() {
    return this.room?.next ?? null;
  }
  offerRematch(code) {
    return this.relay.put(`rooms/${this.code}/next`, code);
  }
}
