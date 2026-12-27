# Bone-er-Battles

A dark fantasy character-building card game for phones held upright. Plain HTML,
CSS and JavaScript modules, with no framework, build step, accounts or purchases.
Its working title was Bonewright, which is still the name of the repository and of the
saved data in the browser. To change the title, edit `data/theme.js`, `index.html`
and `manifest.webmanifest`.

**Status: all five milestones are built. Packs, 100 cards, collection, shop, saving,
races, the character builder, battles, music and a balance pass.**

## Run it on a computer

The game must be served over HTTP. Opening `index.html` directly will not work.

    python3 -m http.server 8000

Then open http://localhost:8000. Any other static file server works too.

| Key | Action |
| --- | --- |
| 1 to 4 | Switch tab |
| Space, Enter or Right | Tear the pack, flip, skip an animation, next card |
| Escape | Close a panel |

## Test it on a phone

Tilt, installation and offline play need an `https://` address. (`localhost`
is exempt, but only on the same device.)

### GitHub Pages (recommended)

1. In the repository on GitHub, open **Settings > Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**, then `main`
   and `/ (root)`, and save.
3. After a minute or two, open `https://<your-username>.github.io/<repository>/`
   on your phone.

Each push to `main` updates the site. The game loads new code when it is opened
online. Replaced art shows the second time you open it. For offline play, open the
game once online and leave it open for a minute while it saves the art (about 9 MB).

### Same Wi-Fi (quick look only)

Run the server as above and open `http://<computer-ip>:8000` on the phone. Cards
and dragging work. Tilt, installation and offline play do not, as this is not HTTPS.

### Install it

- **iPhone:** in Safari, Share > Add to Home Screen.
- **Android:** in Chrome, menu > Add to Home screen > Install.

On iPhone the installed app keeps its own storage, separate from Safari. Play in
one place, or move your game with Export and Import in Settings.

### Tilt

Turn on **Tilt to move foil** in Settings. iPhones ask for motion access. If you refuse,
close the page fully and reopen it to be asked again.

### Frame rate

Test mode shows the average and the slowest frame over the last second. The aim
is 60 fps. iPhones in Low Power Mode are capped at 30 fps. After three seconds
below 45 fps on a large card, the game drops some effects for that visit.

## Saving

The game is kept in the browser's local storage. A pack is rolled, added to the
collection and saved in one step before its first animation, so closing the game
never loses or rerolls a card: reopening it continues at the next unflipped card.

## Odds

`data/odds.js` holds the odds, and the in-game odds page is calculated from the
same numbers. Every card is an independent roll in `js/core/packs.js`. The tests
simulate a million cards for each pack type and check that no normal code path
can choose a rarity.

## Packs

Standard packs are free and hold 10 cards. Gilded packs cost 200 shards and hold 5,
with better odds and no Commons. New players start with 200 shards.

Each card pulled is attuned to one of the five races at random. It is 20% stronger
(part stats or ability power) while the player is that race. The same card for
another race is a separate card, but only one of them can be equipped at a time.
A duplicate, the same card for the same race, is sold for shards at once and raises
the card's level, up to 5. Any card not equipped can be sold for a fifth of that from
its details, or several at a time from the Collection. Winning a battle pays
Gilded packs and shards, more for stronger opponents.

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
toughness, where a new player has 100 (`js/core/strength.js`). **Undo** brings back
the previous build until something else is changed.

## Races

Knight beats Archer, Archer beats Wizard, Wizard beats Orc, Orc beats Succubus and
Succubus beats Knight: ×1.25 damage one way and ×0.8 the other. Other pairings are
even. Players can change race at any time. An opponent's race is drawn at random as
the fight starts, so it cannot be known before. The selection screen shows its
average strength next to the player's: its cards, stats and strength are the same as
any race, and only the match-up changes.

## Battles

`js/core/battle.js` holds the rules, and nothing in them is random. The faster side
goes first each round, and the player wins ties. A turn uses one ability that is
ready, or the basic attack.

    damage = power × part multiplier × race × (1 + attack / 100) × 100 / (100 + defense)

The buttons show exactly the damage that will be dealt. The same effect does not
stack: the stronger one stays. Every turn is saved before it is shown. A win pays
the listed prizes and a loss pays 10 shards. Giving up pays nothing.

## Balance

`node tools/balance.mjs [fights]` plays thousands of automatic battles in under a
minute and prints three things: the win rate of every card against others of its
rarity (45 to 57% is healthy), how often thoughtful play beats always tapping the
biggest number, and how many free packs it takes to beat each opponent without
Legendaries. Run it after changing `data/cards.js`, `data/opponents.js` or
`data/balance.js`. With few cards in a rarity, one that only fits a single slot can
read high because decks holding it simply have more abilities: Abyssal Eye does.

## Sound

Every sound in `js/audio.js` is made from tones and noise, and `js/music.js`
composes the music as it plays, so there are no audio files. Settings has a switch
for all sound and one for music alone. Both stop when the game is in the background.

## Test mode

Open Settings and tap the version number seven times. Test mode can force a
rarity, add packs and shards, and unlock every card. It has its own save and
never touches the real game. Its code is in `js/dev/`.

## Change the art and numbers

| File | Contents |
| --- | --- |
| `data/theme.js` | Title, rarity names, colours, icons |
| `data/cards.js` | All 100 cards and the art they use |
| `data/opponents.js` | The five opponents: cards, rewards, pictures and movement |
| `data/races.js` | The five races, which beats which, and their emblems |
| `data/body.js` | How the character's limbs fit together |
| `data/effects.js` | What ability effects do, in words |
| `data/odds.js` | Pack types: size, price, odds and art |
| `data/balance.js` | Balance numbers |
| `art/` | Card backgrounds and transparent subjects, `card-back.webp`, `shop.webp` (behind the shopkeeper), `shop-counter.webp` (in front), `keeper-*.webp` (her layers), `pack-*.webp` (foil packs and their highlights), `foe-*.webp` (opponents) |
| `art/small/` | The same card art at 40% size, for grids |

Replace a WebP file in `art/` with one of the same name and shape, and its copy in
`art/small/` too. After adding or removing files, run `node tools/art-list.mjs`,
or they will be missing offline: the tests check this.

`node tools/make-art.mjs [name ...]` drew the card placeholders and
`node tools/make-packs.mjs` the packs. Both overwrite what is there, and need
Playwright. The game itself does not.

The shop is a 3D scene rendered with Blender: `tools/shop-products.mjs` prints the
boxes and packs from the game's cards, `tools/make-shop-scene.py` renders them and
`tools/pack-shop.py` saves the result. `tools/cover-outfits.py` paints
fuller outfits onto copies of four character pictures, and `tools/make-opponents.py` cuts opponent
pictures into layers, and `js/ui/portrait.js` moves them.

## Art direction

- **Cards:** hand-drawn gothic cartoon. Wobbly ink, cross-hatching, loose colour
  washes, crooked shapes and big hollow eyes.
- **Outside the cards:** semi-realistic people in a painted, cinematic style with
  clean linework. The shopkeeper and opponents were cut into moving
  layers from pictures supplied by the game's owner.
  `docs/art-prompts.md` has the shared style for new characters.
- **Characters**, the player's and each opponent's, are assembled from the card art
  of their body parts, so they share the cards' cartoon style.

## Tests

    npm test

Needs Node 20 or newer and installs nothing.

## Ideas for later

Not planned yet, and not in the game:

- **A cost for giving up a fight.** It is free, and the opponent's race is drawn
  again each time, so a patient player can quit until the match-up suits them. It
  could count as a loss or cost a few shards.
- **Combos and limited-use abilities.** On hold.

## Credits

Fonts: Grenze and Grenze Gotisch by Omnibus-Type, SIL Open Font License (in `fonts/`).
