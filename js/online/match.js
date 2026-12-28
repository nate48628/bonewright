// One fight between two players, or several in a row, as this phone sees it.
//
// Each phone has a page that only it writes: its character, its moves, whether it gave up.
// The newest page of both is all there is to know, and both phones work out the fight from
// them by themselves. A phone saves its own page before it shows or sends anything, so a
// move can never be taken back, and a fight goes on after the game was closed.
import { INVITE_HOURS } from '../../data/online.js';
import { GAME } from '../../data/theme.js';
import { allOf, eventsOf, newCode, playTurn, readPlayer, startVersus, viewOf } from '../core/versus.js';
import { Room } from './room.js';
import { hex, unhex } from './sign.js';

const SLOW = 7000; // what is not found or connected by now needs an explanation
const isOld = ({ at }) => Date.now() - at > INVITE_HOURS * 3_600_000;
const newGame = (n, player) => ({ n, player, moves: [], end: false });
/** The character on a page, or null if it cannot be read. */
function playerOf(page) {
  try {
    return readPlayer(page.games.at(-1).player);
  } catch {
    return null;
  }
}

export class Match {
  /** saved is what the getter of that name gave. A new fight only has a side, and a guest the code. */
  constructor({ code = newCode(), side, secret, page, since = 0, other = null }) {
    this.room = new Room(code, secret && unhex(secret), { onPage: () => this.update(), onOnline: () => this.onChange() });
    this.page = this.room.page = page ?? { seq: 0, side, v: GAME.version, at: Date.now(), guest: null, gone: false, games: [] };
    if (other) this.room.pages.set(other.id, other);
    // since: the page from which on the other phone knows all it needs for this game
    Object.assign(this, { code, side, since, isHost: side === 'host', otherId: other?.id ?? null, fight: null, players: null, broken: false, closed: false, elsewhere: false, slow: false });
    this.onChange = this.onReady = this.onSave = () => {};
  }
  get saved() {
    const { code, side, page, since, other } = this;
    return { code, side, secret: hex(this.room.key.secret), page, since, other };
  }

  open(on) {
    Object.assign(this, on); // onChange, onReady when a fight begins, onSave
    this.timer = setTimeout(() => {
      this.slow = true;
      this.onChange();
    }, SLOW);
    this.update();
    return this.room.open();
  }
  /** With a character, a host's invite can be used, and a guest has joined. */
  join(player) {
    this.page.games = [newGame(1, player)];
    this.change(true);
  }
  change(isStart = false) {
    this.page.seq += 1;
    if (isStart) this.since = this.page.seq;
    this.onSave(this);
    this.room.say();
    this.update();
  }

  // ---------- the two pages ----------
  get other() {
    return this.room.pages.get(this.otherId) ?? null;
  }
  get mine() {
    return this.page.games.at(-1);
  }
  /** The other player's side of the same game. */
  get theirGame() {
    return this.other?.games.find(({ n }) => n === this.mine?.n);
  }

  /** Something new arrived, or was written. */
  update() {
    if (this.closed) return;
    if (!this.other) this.meet();
    else this.onSave(this);
    if (!this.fight) this.begin();
    this.wake();
    this.onChange();
  }
  /** A host takes the first guest who joined. A guest waits until the host did. */
  meet() {
    const found = [...this.room.pages.values()].find((page) => !this.isHost || (!page.gone && page.v === GAME.version && playerOf(page)));
    if (!found) return;
    this.otherId = found.id;
    if (!this.isHost) return;
    this.page.guest = found.id;
    this.change(true);
  }
  /** Begins once both are there: the other phone has just said that it knows this one is ready. */
  begin() {
    const { mine, theirGame, other, isHost } = this, me = this.room.id;
    if (!mine || !theirGame || this.broken || this.page.v !== GAME.version || other.v !== GAME.version) return;
    if ((!isHost && other.guest !== me) || !(other.seen[me] >= this.since)) return;
    try {
      const [you, foe] = [mine, theirGame].map(({ player }) => readPlayer(player));
      this.players = { you, foe };
      this.fight = { ...startVersus(isHost ? you : foe, isHost ? foe : you), used: { you: 0, foe: 0 } };
      // Everything up to your own last move was already shown.
      while (this.fight.used.you < mine.moves.length) if (this.next() === undefined || !this.apply()) throw new Error('These moves do not fit together.');
    } catch {
      this.fight = null;
      this.broken = true;
      return;
    }
    this.room.say(); // so that it begins on the other phone too
    this.onReady(this);
  }
  /** Whose turn it is, as this phone sees it, and the move they chose, if they did. */
  get turn() {
    return (this.fight.battle.turn === 'you') === this.isHost ? 'you' : 'foe';
  }
  next() {
    const game = this.turn === 'you' ? this.mine : this.theirGame;
    return this.fight.battle.result ? undefined : game?.moves[this.fight.used[this.turn]];
  }
  apply(index = this.next()) {
    const { turn } = this, events = playTurn(this.fight, index);
    if (!events) return false;
    this.fight.used[turn] += 1;
    return { index, events: eventsOf(events, this.isHost) };
  }

  // ---------- where it stands ----------
  /** 'looking' for an invite, 'invited' by one, 'waiting' for the other player, or 'fighting'. */
  get phase() {
    if (this.fight) return 'fighting';
    if (this.isHost || this.mine) return 'waiting';
    return this.other ? 'invited' : 'looking';
  }
  get online() {
    return this.room.online;
  }
  get opponent() {
    return this.other && playerOf(this.other);
  }
  /** Why there is no fight, or no more of it, in words for the player. */
  get problem() {
    const { other, isHost, page, fight } = this;
    if (this.elsewhere) return 'Your fight goes on in another window of this browser.';
    if (page.v !== GAME.version) return 'The game was updated in the meantime. Start a new fight.';
    if (this.broken) return 'The two games no longer agree. Both close the game completely, open it again and start a new fight.';
    if (isHost && !page.guest && isOld(page)) return 'Your invite has expired. Make a new one.';
    if (!other) return null;
    if (other.v !== GAME.version) return 'You do not have the same version of the game. Both close it completely, open it again and make a new invite.';
    if (!isHost && other.guest !== this.room.id) {
      if (other.guest) return 'Somebody has already joined this fight.';
      if (other.gone) return 'This invite was cancelled.';
      if (isOld(other)) return 'This invite is too old. Ask for a new one.';
      if (!this.opponent) return 'This invite is damaged. Ask for a new one.';
    }
    if (other.gone && !fight) return `${this.opponent?.name ?? 'Your friend'} has left.`;
    return null;
  }

  // ---------- what the battle screen uses ----------
  get you() {
    return this.players.you;
  }
  get foe() {
    return this.players.foe;
  }
  get name() {
    return this.foe.name;
  }
  get about() {
    return `Strength ${this.foe.strength}`;
  }
  get all() {
    return allOf(this.fight.all, this.isHost);
  }
  /** Who gave up: 'you', 'foe' or null. Moves made before that still count. */
  get gaveUp() {
    if (this.fight.battle.result || this.next() !== undefined) return null;
    if (this.mine.end) return 'you';
    const { other, theirGame } = this;
    return other.gone || !theirGame || theirGame.end ? 'foe' : null;
  }
  get battle() {
    const battle = viewOf(this.fight.battle, this.isHost), { gaveUp } = this;
    return gaveUp ? { ...battle, result: gaveUp === 'you' ? 'lost' : 'won' } : battle;
  }

  /** Your move. Without a connection it is sent later: nothing can change it any more. */
  play(index) {
    if (this.closed || this.gaveUp || this.turn !== 'you') return null;
    const done = this.apply(index);
    if (!done) return null;
    this.mine.moves.push(index);
    this.change();
    return done;
  }
  /** The other player's move, once there is one, or null if there will be none. */
  async theirs() {
    while (this.next() === undefined) {
      if (this.closed || this.gaveUp || this.problem) return null;
      await new Promise((done) => (this.waiting = done));
    }
    const done = this.apply();
    if (!done) this.broken = true;
    return done || null;
  }
  wake() {
    this.waiting?.();
    this.waiting = null;
  }
  giveUp() {
    this.mine.end = true;
    this.change();
  }

  // ---------- afterwards ----------
  get rematch() {
    return Boolean(this.fight && !this.other.gone && this.other.games.at(-1).n > this.mine.n);
  }
  get left() {
    return Boolean(this.other?.gone);
  }
  /** Asks for a rematch, or accepts one. It begins once both did. */
  again(player) {
    this.page.games = [this.mine, newGame(this.mine.n + 1, player)];
    this.fight = null;
    this.change(true);
  }
  /** For good. Someone who only looked at an invite has nothing to say. */
  quit() {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this.timer);
    this.wake();
    if (!this.mine) return this.room.close();
    if (this.fight && !this.fight.battle.result) this.mine.end = true;
    this.page.gone = true;
    this.page.seq += 1;
    this.room.finish();
  }
  /** Another window of this browser goes on with it. */
  release() {
    this.closed = this.elsewhere = true;
    clearTimeout(this.timer);
    this.wake();
    this.room.close();
  }
}
