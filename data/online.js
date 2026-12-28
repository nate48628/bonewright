// Multiplayer. Two phones cannot find each other by themselves, so they pass notes through
// public message servers that anyone may use, without an account. Every note is locked with
// the invite code (js/online/room.js), so the servers cannot read it.
//
// Nobody promises that these servers will stay. A fight uses several at once, and one that
// works is enough. The addresses are those of Trystero, which keeps its lists up to date:
// https://github.com/dmotz/trystero. Settings > Check multiplayer shows which ones work.
export const MQTT = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
  'wss://public:public@public.cloud.shiftr.io',
  'wss://test.mosquitto.org:8081/mqtt',
];
export const NOSTR = [
  'wss://relay.primal.net',
  'wss://relay.snort.social',
  'wss://relay.nostr.net',
  'wss://relay.ditto.pub',
  'wss://nostr-pub.wellorder.net',
  'wss://nostr.data.haus',
  'wss://yabu.me',
  'wss://bucket.coracle.social',
  'wss://nostr-01.yakihonne.com',
  'wss://nostr.sathoarder.com',
  'wss://nostr.overmind.lol',
  'wss://soloco.nl',
];
export const NOSTR_USED = 6; // of these for each fight, chosen by its code. All of MQTT is used

export const INVITE_HOURS = 24; // how long an invite can be used
