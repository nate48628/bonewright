// Multiplayer. Two phones cannot find each other by themselves, so moves pass through a
// small Firebase database that belongs to the game's owner. README, "Multiplayer", says
// how to make one. Its address is not a secret: docs/online-rules.json decides what
// anyone can do with it. While this is empty, the Multiplayer tab says it is not open yet.
export const RELAY_URL = '';

export const INVITE_HOURS = 24; // how long an invite can be used
