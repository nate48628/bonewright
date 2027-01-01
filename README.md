# Bone-er-Battles

A dark fantasy character-building card game for phones held upright. Plain HTML,
CSS and JavaScript modules, with no framework, build step, accounts or purchases.
Its working title was Bonewright, which is still the name of the repository and of the
saved data in the browser. To change the title, edit `data/theme.js`, `index.html`
and `manifest.webmanifest`.

**Status: all five milestones are built, plus companions, Mythic passives, god packs, game
levels, critical hits, the shards shop and multiplayer by invite. Packs, 114 cards,
collection, shop, saving, races, the character builder, battles, music and a balance pass.**

## Run it on a computer

The game must be served over HTTP. Opening `index.html` directly will not work.

    python3 -m http.server 8000

Then open http://localhost:8000. Any other static file server works too.

| Key | Action |
| --- | --- |
| 1 to 5 | Switch tab |
| Space, Enter or Right | Tear the pack, flip, skip an animation, next card |
| Escape | Close a panel |

## Test it on a phone

Tilt, installation, offline play and multiplayer need an `https://` address.
(`localhost` is exempt, but only on the same device.)

### GitHub Pages (recommended)

1. In the repository on GitHub, open **Settings > Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**, then `main`
   and `/ (root)`, and save.
3. After a minute or two, open `https://<your-username>.github.io/<repository>/`
   on your phone.

Each push to `main` updates the site, and the next time the game is opened it is the new
version. For offline play, open the game once online and leave it open for a minute while
it saves the art (about 16 MB). See **Updates and offline play**.

### Same Wi-Fi (quick look only)

Run the server as above and open `http://<computer-ip>:8000` on the phone. Cards
and dragging work. Tilt, installation, offline play and multiplayer do not, as this is
not HTTPS.

### Install it

- **iPhone:** in Safari, Share > Add to Home Screen.
- **Android:** in Chrome, menu > Add to Home screen > Install.

On iPhone the installed app keeps its own storage, separate from Safari. Play in
one place, or move your game with Export and Import in Settings.

An app that is already installed keeps the icon it was installed with. For a new one,
remove the app and install it again. On iPhone that also deletes the saved game, so use
Export first and Import afterwards.

### Tilt

Turn on **Tilt to move foil** in Settings. iPhones ask for motion access. If you refuse,
close the page fully and reopen it to be asked again.

### Frame rate

Test mode shows the average and the slowest frame over the last second. The aim
is 60 fps. iPhones in Low Power Mode are capped at 30 fps. After three seconds
below 45 fps on a large card, the game drops some effects for that visit.

## Saving

The game is kept in the browser's local storage. A pack is rolled, added to the
collection and saved in one step before its first card is shown, so closing the game
never loses or rerolls a card: reopening it continues at the next unflipped card.

## Odds

`data/odds.js` holds the odds, and the in-game odds page is calculated from the
same numbers. One roll decides whether a pack is a god pack (see **Packs**), and after that
every card is an independent roll in `js/core/packs.js`. The tests simulate a million cards
for each pack type, and 40,000 god packs, and check that no normal code path can choose a
rarity.

## Packs

Standard packs cost 50 shards and hold 10 cards. Gilded packs cost 200 and hold 5, with
better odds and no Commons. New players start with 100 shards, enough for two Standard
packs. After that packs have to be earned: some are bought with shards, some are the prize
for a last win (see **Levels**), and some come from card sets. That makes nearly one pack
for every win on level 1, and a little more than one later. The first opponent can be
beaten with the starting cards, and every battle fought to the end pays shards, even a lost
one, so nobody gets stuck.

Packs can be bought 1, 5 or 10 at a time, or as many as the shards allow, up to 100
(`MOST_BOUGHT` in `data/odds.js`). They are paid for as they are torn, so going back costs
nothing. Packs that were won are opened before any are bought, one by one or with
**Open all**. Several packs land on a pile while a number counts them, and one swipe tears them all. Each is still rolled by itself,
with the same odds, and the cards of all of them are shown in one order, from the lowest
rarity to the highest. **Flip all** goes faster the more cards there are and stops at each
Epic or better. **Skip ahead** goes straight to the first of those, and everything skipped
is in the list at the end. Closing the game half-way loses nothing.

The rarest cards are Mythic: 1 in 10,000 cards in a Standard pack and 1 in 1,000 in a
Gilded one. They are neither body parts nor abilities, see **Passives** below.

### God packs

Any pack, bought or won, turns out to be a god pack with a chance of 1 in 500. At least two
of its cards are Legendary, and each of the others is rolled with odds of 65% Epic, 30%
Legendary and 5% Mythic. It looks like any other pack until it is torn: then everything goes
dark, light breaks out of it, and its name appears before the first card. A god pack among
several is announced in the same way, and its cards have a golden frame in the list at the
end. The numbers are `GOD_PACK` in `data/odds.js`. In whole simulated games they bring about
40% more Legendaries than the ordinary odds alone.

### Races and duplicates

Each card pulled is attuned to one of the five races at random. It is 20% stronger
(the stats of a part, the power of an ability or a companion) while the player is that race. The same card for
another race is a separate card, but only one of them can be equipped at a time.
A duplicate, the same card for the same race, is sold for shards at once and raises
the card's level, up to 5. A pack in which every card is a duplicate pays back less than
the pack cost, or packs would pay for themselves forever: the tests check it. Any card
not equipped can be sold for about a fifth of the duplicate price from its details, or several at a time from the Collection.

## The collection

There are 114 different cards, and each can be owned for each of the five races: 570 in
all. The Collection shows how many of the 114 have been found. The first copy of a card
that was never seen before is announced as a **New card**, and one for another race as a
**New copy**.

**Sets** on the Collection screen lists 30 card sets: every card of one rarity for one
race. Owning a whole set at once pays Gilded packs, a single time: 1 for Commons, 2 for
Uncommons, 3 for Rares, 5 for Epics, 10 for Legendaries and 20 for Mythics. Finding all 114
cards, for any race, pays 25 more. Tapping a set shows what is missing from it. A finished
set stays finished if its cards are sold. The prizes are fixed and listed in the game, and
the odds in packs never change because of them.

The rules are in `js/core/sets.js` and the prizes in `data/balance.js`.

## The shards shop

**Shards shop** on the Packs screen sells things that only change how the game looks.
Nothing in a battle reads them. There are three winning celebrations: Fist Pump (500
shards), Air Thrust (750) and Bone Dance (1,000). Tapping one previews it on the player's
own character. One can be in use at a time, and it plays after every win. With full
effects off it is held as a pose.

`data/items.js` lists the items and prices, `data/celebrations.js` holds the movements and
`js/core/items.js` the rules. The movements use only the limbs, so they work with any cards.

## The character

The figure on the Character and Battle screens is built from the equipped body
parts. Opponents have one too, built the same way from their own cards. Each limb is its card's own drawing, from `art/body/<card id>.webp`, with a
glow for its rarity: none for Common, up to a pulsing light with sparks for
Legendary. In battle, the limb that holds an ability does the striking.
`node tools/make-art.mjs --body [card-id ...]` cuts the limbs from the card
drawings. To use your own, replace the picture, trimmed to its edges. Arms are a
single left arm with the hand at the top.

**Equip best** fills every space with the strongest cards of the player's race, by
rarity, level and effect (`js/core/best.js`). Cards of other races only fill what is
left. **Equip strongest overall** picks from every race. The race screen shows the
strength of the **Equip best** build as each race: damage per turn combined with
toughness, where a new player has 96 (`js/core/strength.js`). Before a card is equipped, the
game shows how it would change that number: the power of an ability with an effect says
little on its own. **Undo** brings back the previous build until something else is changed.

## Companions

A companion is a creature that stands next to the character, moves, and joins every fight by
itself. It has its own space on the Character screen, which holds one. They only come as
Rare, Epic and Legendary cards.

| Companion | Power | Strikes | And |
| --- | --- | --- | --- |
| Coffin Cat (Rare) | 11 | every 2nd round | bleeding, 70% of the hit |
| Grave Toad (Rare) | 17 | every 3rd round | poison, 110% of the hit |
| Cinder Bat (Rare) | 11 | every 2nd round | burn, 80% of the hit |
| Tomb Tortoise (Rare) | 10 | every 2nd round | defense +16 for its owner |
| Skull Snail (Rare) | 13 | every 2nd round | speed −8 |
| Grim Goose (Rare) | 19 | every 3rd round | attack −22 |
| Bone Hound (Epic) | 13 | every 2nd round | heals its owner by 70% of the hit |
| Hungry Chest (Epic) | 36 | every 3rd round | |
| Mourning Moth (Epic) | 14 | every 2nd round | defense −20 |
| Forgotten Doll (Epic) | 21 | every 3rd round | bleeding, 110% of the hit |
| Crypt Dragon (Legendary) | 34 | every 3rd round | burn, 130% of the hit |
| Little Cerberus (Legendary) | 13 | every round | |

- It strikes right after its owner's own move, without using a turn. The small label at its
  feet counts the rounds until then.
- Its damage follows the formula under **Battles** with its own power. Body parts do not
  change it, and it is never critical.
- Its health, 12, 18 or 28 by rarity, is added to its owner's.
- Against opponents matched to the player, a Rare one adds about 15 points to the chance to
  win in percent, an Epic one 20 and a Legendary one 25 to 30.
- Opponents have companions too. On level 1 these are Molly, Greta and Maura.

`data/cards.js` holds the numbers, and `data/companions.js` how each one is put together,
moves and strikes.

## Passives

A Mythic card is a permanent passive. It has its own space on the Character screen,
which holds one, and is always on in battle without using a turn:

| Card | Effect | Attuned | Attuned, level 5 |
| --- | --- | --- | --- |
| The Undying Heart | Heals 5% of full health after each of your turns | 6% | 7.2% |
| The Endless Wrath | Every hit deals 25% more damage | 30% | 36% |

Like any card, each can be pulled attuned to any of the five races. The two are worth
about the same: against opponents matched to the player, either adds 15 to 20 points to the
chance to win in percent. Opponents never have one. `data/effects.js` holds their wording, `data/cards.js` their
numbers.

## Levels

A game level takes two things, and the chip on the Battle screen shows how far along both
are:

- **75 wins.** Every opponent has to be beaten three times with each of the five races.
- **Different cards found:** 90 of the 114 for level 1, 98 for level 2 and 102 for each level
  after that. No level waits for a Legendary or a Mythic: there are 102 cards up to Epic.

Every battle fought to the end pays 5 shards on level 1, won or lost. A win adds 5 for Erica,
10, 15, 20, and 25 for Maura. Each level pays 20% of that more. The third win over an
opponent with the same race also pays packs: a Standard one for Erica and Britt, a Gilded
one for Molly and Greta, and two for Maura. That is once for each race on each level. The
numbers are `WINS_EACH`, `CARDS_NEEDED` and `FULL_BATTLE_SHARDS` in `data/balance.js`, and
`reward` in `data/opponents.js`. Losing on purpose never pays as well as winning: the tests
check it.

The rules are in `js/core/levels.js`, and work like this so that every level is about as
hard:

- **Opponents are matched to the player.** When a level begins, the strength of the
  player's best cards is averaged over all five races. Each opponent gets a share of
  that (`share` in `data/opponents.js`), from 80% for Erica to 106% for Maura. Strength
  is measured the same way for both sides, and the chance to win depends almost only
  on the ratio between the two, not on how high they are.
- **They stay as they are during a level**, so new cards help at once.
- **They grow with better cards**, then with the level of those cards, which can pass 5.
  Their speed does not grow past level 5, or they would always go first. They never get
  weaker, so selling cards does not help, and they never use Legendaries or Mythics.
- **Both sides get more health** as cards get stronger, by the same factor. Damage grows
  much faster than health, so late fights would otherwise last three turns and be decided
  by who goes first.

On level 1 opponents are the same for everyone. Once a collection is complete the
opponents stop growing too, so no level is out of reach.

## Races

Knight beats Archer, Archer beats Wizard, Wizard beats Orc, Orc beats Succubus and
Succubus beats Knight: ×1.25 damage one way and ×0.8 the other. Other pairings are
even. Players can change race at any time. An opponent's race is drawn at random as
the fight starts, so it cannot be known before. The selection screen shows its
average strength next to the player's: its cards, stats and strength are the same as
any race on that level, and only the match-up changes.

## Battles

`js/core/battle.js` holds the rules. Only critical hits are left to chance. The faster side
goes first each round, and the player wins ties. A turn uses one ability that is
ready, or the basic attack. In some rounds the companion strikes right after it. Abilities that lower speed can change who is faster, and
then the side that went last in one round goes first in the next: two turns in a row, but
never more, and still one turn each per round. It works the same for both sides.

    damage = power × part multiplier × race × (1 + attack / 100) × 100 / (100 + defense)
             × damage passive × 1.5 for a critical hit

The buttons show exactly the damage that will be dealt and what the effect adds, unless it is a
critical hit. Every turn is saved before it is shown. A win pays the listed prizes, and a
loss pays shards for the full battle (see **Levels**). Giving up costs nothing and pays nothing. **Fight again** starts another fight with the same opponent
straight from the result.

### Effects

39 of the 50 abilities do more than hit:

| Effect | What it does |
| --- | --- |
| Poison, burn, bleeding | Costs the target 75 to 130% of the hit again, spread over 2 or 3 turns |
| Healing | Gives back 50 to 90% of the hit at once |
| Attack −, defense −, defense +, speed − | Changes a stat by the number on the card, for 2 or 3 turns |

A share is always of the damage really dealt, so these effects grow with levels, body parts,
matching races and critical hits, like the hit itself. The same effect does not stack: the
stronger one stays. An ability with an effect hits less hard than one without, and is worth
about the same in the end. When to use it is the choice: in close simulated fights another
move than the one with the biggest number is clearly better in 4 of 10 turns on level 1, and
in nearly half of them on level 2. Opponents weigh this too (`chooseMove` in
`js/core/battle.js`).

### Attack animations

`data/attacks.js` lists how each of the 50 abilities attacks, in 16 ways: slash, stab, smash,
lash, throw, volley, bite, swoop, flame, gaze, ring, spell, snare, out of the ground, out of
the sky, and the punch of the basic attack. Each way has its own movement for the attacker,
for the one that is hit and for the ability's card picture, and its own sound. Effects show
on whoever has them, and again each time they hurt or heal: bubbles for poison, flames for
burn, claw marks for bleeding, a shackle for less speed, a shield that breaks for less
defense. `js/ui/attacks.js` moves the pictures, and `node tools/make-attacks.mjs [name ...]`
drew the small ones in `art/fx/`. With full effects off none of it is shown, and with the
pack animations off attacks are reduced to a short lunge.

### Critical hits

Every hit has a small chance to deal ×1.5 damage, set by the rarity of the body part it
comes from. A basic attack uses the arms. It is the same for both sides, and it is rolled
and saved with the turn, so reopening the game cannot change it.

| Common | Uncommon | Rare | Epic | Legendary |
| --- | --- | --- | --- | --- |
| 1% | 1.5% | 2% | 3% | 4% |

In simulated fights 13% have a critical hit with starting cards and 28% with every card
owned, counting both sides. Up to 3% of fights are decided by one. The numbers are in
`data/balance.js`.

## Multiplayer

The Multiplayer tab is for fights against a friend, by invite only. One player sends a
link or a code of 8 letters and numbers, the other opens it or enters it, and the fight
starts once both have the game open. There is no list of players and no searching: without
the code nobody can find or join a fight, and only one friend can use it. An invite works
for 24 hours.

- Both fight with the character they have equipped. The rules are those of any battle, and
  equal speeds are settled by lot. Health is scaled to the average strength of the two.
- It is friendly: no shards, packs or levels are won or lost.
- Every move is saved before it is shown. A phone that locks, loses its connection or
  closes the game picks the fight up where it was.
- The other phone gets a name you choose, your race, your equipped cards and their levels,
  and your celebration.
- Both phones work out the whole fight from the same moves, and check that the other's
  character and moves are possible. They cannot tell whether a friend changed their own
  save, so this is for people who trust each other, not for strangers.
- Both need the same version of the game, and an `https://` address.

There is nothing to set up. To try it alone, use two devices or two different browsers:
two windows of one browser share a save, and count as the same player.

### How two phones find each other

They pass notes through public message servers that anyone may use without an account:
four for MQTT, which is made for small devices, and six of a dozen for
[Nostr](https://nostr.com), which is made for social networks. The invite code decides
which. Each phone sends its notes to all of them, and one that works is enough.

- **What the servers see:** noise. Every note is encrypted (AES-GCM) with a key made from
  the invite code, under a name made from it too. Like any web server they do see the
  internet addresses of both phones. Notes are marked to be deleted after two days.
- **What nobody promises:** that these servers stay. Volunteers and companies run them, and
  the MQTT ones are meant for tests. For friends that is fine. A game with many players
  should run a server of its own, and list only that one in `data/online.js`.
- **If friends cannot connect:** Settings > Check multiplayer sends a test note through
  every server and lists the ones that work. Some Wi-Fi networks block them, and mobile
  data often helps. Servers that are gone for good can be replaced in `data/online.js`. The
  addresses come from [Trystero](https://github.com/dmotz/trystero) (MIT licence), which
  keeps its lists up to date.

`js/core/versus.js` has the rules of a fight between players, and `js/online/` the rest:
`match.js` is one fight, `lobby.js` remembers it, `room.js` sends and collects the notes, and
`mqtt.js` and `nostr.js` speak the languages of the servers. The tests run against
stand-ins for them, in `tests/servers.js`.

## Balance

`node tools/balance.mjs [fights]` plays thousands of automatic battles in under a
minute and prints five things: the win rate of every card against others of its
rarity (44 to 57% is healthy), how often thoughtful play beats always tapping the
biggest number, how many Standard packs it takes to beat each opponent on level 1 without
Legendaries, how many fights and packs each level takes in whole games, and what each
companion and passive adds. A simulated player who opens every pack at once and equips the strongest cards
typically needs 80 to 100 fights for each level and opens 65 to 125 packs on it. One game in
ten takes more than 110 fights for level 1. Always using the biggest number takes about 10%
more fights. Using only **Equip best** for the own race takes two to three times as many,
because a few cards for one race are much weaker: the two buttons on the Character screen
show the strength each would give, and the stronger one stands out.

Run the tool after changing `data/cards.js`, `data/opponents.js` or `data/balance.js`. There
are only two Epic heads and two Epic torsos, so a small difference between two of them reads
larger than it is. What an effect is worth next to a plain hit is set in `effectWorth` in
`js/core/game.js`. **Equip best** and the strength number use it, and opponents are matched
with that number, so it has to be right for the levels to stay fair.

## Sound

Every sound in `js/audio.js` is made from tones and noise, and `js/music.js`
composes the music as it plays, so there are no audio files. Settings has a switch
for all sound and one for music alone. Both stop when the game is in the background.

## Test mode

Open Settings and tap the version number seven times. Test mode can force a
rarity, companions or god packs, add packs and shards, unlock every card and shop item, and finish the current level,
with the wins and the cards it takes. It has its own save and never touches the real game. Its code is in `js/dev/`.

## Change the art and numbers

| File | Contents |
| --- | --- |
| `data/theme.js` | Title, rarity names, colours, icons |
| `data/cards.js` | All 114 cards, and which background each one uses |
| `data/opponents.js` | The five opponents: cards for low and high levels, share of the player's strength, rewards, pictures and movement |
| `data/races.js` | The five races, which beats which, and their emblems |
| `data/body.js` | How the character's limbs fit together |
| `data/companions.js` | The parts of each companion, how they move, and how it strikes |
| `data/effects.js` | What ability effects and passives do, in words |
| `data/attacks.js` | How each ability attacks: movement, sound and what it breaks into |
| `data/odds.js` | Pack types: size, price, odds and art, and the odds of a god pack |
| `data/balance.js` | Balance numbers, critical hits, how long a level is, card set prizes, what duplicates and sold cards pay |
| `data/items.js`, `data/celebrations.js` | The shards shop: items, prices and movements |
| `art/` | Card backgrounds and transparent subjects, `card-back.webp`, `shop.webp` (behind the shopkeeper), `shop-counter.webp` (in front), `keeper-*.webp` (her layers), `pack-*.webp` (foil packs and their highlights), `foe-*.webp` (opponents) |
| `art/small/` | The same card art at 40% size, for grids |
| `art/fx/` | Small pictures for attacks and effects |
| `art/body/`, `art/pet/` | The limbs of the characters, and the parts of the companions |

Replace a WebP file in `art/` with one of the same name and shape, and its copy in
`art/small/` too.

After any change, run `node tools/offline.mjs`, or phones will not notice it: the tests
check this.

`node tools/make-art.mjs [name ...]` drew the cards and
`node tools/make-packs.mjs` the packs. Both overwrite what is there, and need
Playwright. The game itself does not. For the cards, `tools/art-more.mjs` holds the
drawings, `tools/art-scenes.mjs` the backgrounds, `tools/art-finery.mjs` the gems and
metalwork and `tools/shine.mjs` the light. After changing the drawing of a body part, run
`node tools/make-art.mjs --body [card-id ...]` as well, so the character wears the new one.
`tools/art-pets.mjs` holds the companions, each drawn in parts, and
`node tools/make-art.mjs --pets [card-id ...]` makes the pictures of these parts.

The shop is a 3D scene rendered with Blender: `tools/shop-products.mjs` prints the
boxes and packs from the game's cards, `tools/make-shop-scene.py` renders them and
`tools/pack-shop.py` saves the result. `tools/make-packs.mjs` paints the foil
packs with their emblem, the banana sabre. `tools/cover-outfits.py` paints fuller
outfits onto copies of four character pictures, `tools/make-opponents.py` cuts
opponent pictures into layers, and `js/ui/portrait.js` moves them.

## Art direction

- **Cards:** hand-drawn gothic cartoon. Wobbly ink, cross-hatching, loose colour
  washes, crooked shapes and big hollow eyes. The rarer a card, the finer its art:

  | Rarity | Drawing | Background |
  | --- | --- | --- |
  | Common | Rough ink on stained paper | One of 3 bare graveyards |
  | Uncommon | Cleaner, with a little warm light | One of 6 in moss green and bronze |
  | Rare | Silver scrollwork, sapphires and cold light | One of 13 moonlit places, shared by two cards |
  | Epic | Gold, amethysts and a violet glow | Its own |
  | Legendary | Gold leaf, rubies and a golden outline | Its own, full height, under a band of rainbow foil |
  | Mythic | Bone, gold and rubies | Its own, full height, in a frame of bones |

- **Outside the cards:** semi-realistic people in a painted, cinematic style with
  clean linework. The shopkeeper and opponents were cut into moving
  layers from pictures supplied by the game's owner.
  `docs/art-prompts.md` has the shared style for new characters.
- **Characters**, the player's and each opponent's, are assembled from the card art
  of their body parts, so they share the cards' cartoon style.

## Updates and offline play

`sw.js` keeps the game on the phone. Code and data are always of one version: a mix of two
could fail to start, or start with the wrong rules.

- **Opening the game** asks the site for `sw.js` only. If it is the same, all files come from
  the phone. After an update they all come from the site, and are saved in the background.
- **Without an answer within 3 seconds**, the game opens as it was, and updates later.
- **A new version is saved as a whole or not at all.** `sw.js` holds a code for the content of
  all its files, written by `node tools/offline.mjs`, and saving stops if they do not match.
- **Art** is listed in `art/list.json` with a code for each picture, from the same command.
  An update only loads the pictures that changed.
- **If a file is lost on the way**, the game opens once more by itself (the short script in
  `index.html`), with the complete new version or with the saved one.

## Tests

    npm test

Needs Node 20 or newer and installs nothing.

## Ideas for later

Not planned yet, and not in the game:

- **Combos and limited-use abilities.** On hold.
- **Fights against strangers.** Moves and cards would have to be checked by a server,
  because anyone can change the save on their own phone.

## Credits

Fonts: Grenze and Grenze Gotisch by Omnibus-Type, SIL Open Font License (in `fonts/`).
