// Talks to the Firebase database that passes moves along, with nothing but web requests:
// one address for every value, and a stream that tells when something below it changes.
export const NOW = { '.sv': 'timestamp' }; // the database fills in its own time
export class Offline extends Error {}

const pause = (ms) => new Promise((done) => setTimeout(done, ms));

/** Changes one place in a copy of the data, the way the stream describes it. */
export function place(tree, path, value) {
  const [first, ...rest] = path.split('/').filter(Boolean);
  if (first === undefined) return value;
  const next = { ...(tree && typeof tree === 'object' ? tree : {}) };
  const inner = place(next[first] ?? null, rest.join('/'), value);
  if (inner === null) delete next[first];
  else next[first] = inner;
  return Object.keys(next).length ? next : null;
}

export function createRelay(url) {
  const address = (path) => {
    const at = new URL(url);
    at.pathname = `/${path}.json`;
    return at.href;
  };
  /** Tries again while there is no connection. A refusal is an answer, not a failure. */
  async function ask(method, path, value, { tries = 4, goOn = () => true, onFail = () => {} } = {}) {
    for (let i = 1; ; i++) {
      try {
        const response = await fetch(address(path), { method, cache: 'no-store', signal: AbortSignal.timeout(10_000), ...(value === undefined ? {} : { body: JSON.stringify(value) }) });
        if (response.ok) return { ok: true, value: await response.json() };
        if (response.status >= 400 && response.status < 429) return { ok: false };
      } catch {
        // No connection, or it was cut off.
      }
      onFail();
      if (i >= tries || !goOn()) throw new Offline('There is no connection to the other player right now.');
      await pause(Math.min(5000, 400 * 2 ** (i - 1)));
    }
  }

  return {
    get: async (path) => {
      const { ok, value } = await ask('GET', path);
      return ok ? value : null;
    },
    /** True if it was stored, false if the rules do not allow it. */
    put: async (path, value, how) => (await ask('PUT', path, value, how)).ok,
    remove: async (path) => (await ask('DELETE', path)).ok,

    /** Calls onTree with everything below path, now and after every change. */
    watch(path, onTree, onLine = () => {}) {
      let source = null, tree = null, silence = null, retry = null, stopped = false, fails = 0;
      const open = () => {
        if (stopped) return;
        source?.close();
        clearTimeout(retry);
        const stream = new EventSource(address(path));
        source = stream;
        // The database sends a sign of life every 30 seconds.
        const alive = () => {
          clearTimeout(silence);
          silence = setTimeout(open, 75_000);
        };
        alive();
        const change = (e) => {
          const { path: at, data } = JSON.parse(e.data);
          tree = e.type === 'put' ? place(tree, at, data) : Object.entries(data).reduce((t, [k, v]) => place(t, `${at}/${k}`, v), tree);
          fails = 0;
          alive();
          onLine(true);
          onTree(tree);
        };
        for (const type of ['put', 'patch']) stream.addEventListener(type, change);
        stream.addEventListener('keep-alive', alive);
        stream.addEventListener('error', () => {
          onLine(false);
          if (stream.readyState !== EventSource.CLOSED) return; // it tries again by itself
          fails += 1;
          clearTimeout(retry);
          retry = setTimeout(open, Math.min(8000, 500 * 2 ** fails));
        });
      };
      // Phones cut the stream while the game is in the background.
      const back = () => document.hidden || open();
      window.addEventListener('online', back);
      document.addEventListener('visibilitychange', back);
      open();
      return () => {
        stopped = true;
        source.close();
        clearTimeout(silence);
        clearTimeout(retry);
        window.removeEventListener('online', back);
        document.removeEventListener('visibilitychange', back);
      };
    },
  };
}
