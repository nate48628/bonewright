# Bonewright

A dark fantasy character-building card game for phones held upright. Plain HTML,
CSS and JavaScript modules, with no framework, build step, accounts or purchases.
"Bonewright" is a placeholder title: change it in `data/theme.js`, `index.html`
and `manifest.webmanifest`.

**Status: Milestone 1 of 5, the card showcase.**

## Run it on a computer

The game must be served over HTTP. Opening `index.html` directly will not work.

    python3 -m http.server 8000

Then open http://localhost:8000. Any other static file server works too.

| Key | Action |
| --- | --- |
| Left / Right | Change rarity |
| Up / Down | Switch between body part and ability |
| T | Thumbnails or full size |
| E | Full or low effects |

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
online. Replaced art shows the second time you open it.

### Same Wi-Fi (quick look only)

Run the server as above and open `http://<computer-ip>:8000` on the phone. Cards
and dragging work. Tilt, installation and offline play do not, as this is not HTTPS.

### Install it

- **iPhone:** in Safari, Share > Add to Home Screen.
- **Android:** in Chrome, menu > Add to Home screen > Install.

On iPhone the installed app keeps its own storage, separate from Safari. Once
saving arrives, play in one place or move progress with export and import.

### Tilt

Tap **Tilt off** to turn it on. iPhones ask for motion access. If you refuse,
close the page fully and reopen it to be asked again.

### Frame rate

The counter at the top right shows the average and the slowest frame over the
last second. The aim is 60 fps. iPhones in Low Power Mode are capped at 30 fps.
After three seconds below 45 fps, the game drops some effects for that visit and
the button reads **Auto effects**.

## Change the art and numbers

| File | Contents |
| --- | --- |
| `data/theme.js` | Title, rarity names, colours, icons |
| `data/cards.js` | Cards and the art files they use |
| `data/balance.js` | Balance numbers |
| `art/` | A background and a transparent subject for each card |

Replace a file in `art/`, or point a card at a new SVG, PNG or WebP. Add new
files to the lists in `sw.js`, or they will be missing offline: the tests check
this. `node tools/make-art.mjs` drew
the placeholders and overwrites them if run. It needs Playwright, but the game
does not.

## Art direction

- **Cards:** hand-drawn gothic cartoon. Wobbly ink, cross-hatching, loose colour
  washes, crooked shapes and big hollow eyes.
- **Outside the cards:** semi-realistic. The card shop and the NPCs in it arrive
  with Milestone 2, and the NPCs you battle with Milestone 4.

## Tests

    npm test

Needs Node 20 or newer and installs nothing.

## Credits

Fonts: Grenze and Grenze Gotisch by Omnibus-Type, SIL Open Font License (in `fonts/`).
