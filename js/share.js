// Draws a Legendary or Mythic as a picture to share or save.
import { RACES } from '../data/races.js';
import { PACK_TYPES } from '../data/odds.js';
import { baseOf, cardOf, raceOf } from './core/copies.js';
import { GOD_PACK_ONE_IN, oneIn } from './core/packs.js';
import { GAME } from '../data/theme.js';
import { artUrl, describe, rarityOf } from './ui/card.js';

const W = 1080, H = 1350;

async function picture(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

export const when = (iso) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

/** The odds on the picture, or nothing for old pulls whose pack type is unknown. */
export function oddsText({ id, type, god }) {
  if (god) return `From a god pack, ${GOD_PACK_ONE_IN}`;
  return type ? `${oneIn(type, cardOf(id).rarity)} per card, ${PACK_TYPES[type].name}` : '';
}

const LOOKS = {
  legendary: { glow: '232,134,28', shade: '24,8,3', edge: '#ffd873', name: '#ffe9ae' },
  mythic: { glow: '190,20,34', shade: '14,3,6', frame: 'frame-mythic', name: '#fff0d8' },
};

async function draw(pull) {
  const { id, pack, date } = pull;
  const card = cardOf(id), rarity = rarityOf(card), look = LOOKS[rarity.id];
  const [scene, subject, frame] = await Promise.all([picture(artUrl(card.art.background)), picture(artUrl(card.art.subject)), look.frame && picture(artUrl(look.frame)), document.fonts.load('600 90px "Grenze Gotisch"'), document.fonts.load('400 40px Grenze')]);
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const g = canvas.getContext('2d');
  g.fillStyle = '#0b1013';
  g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W / 2, 560, 200, W / 2, 560, 760);
  glow.addColorStop(0, `rgb(${look.glow})`);
  glow.addColorStop(1, `rgba(${look.glow},0)`);
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);
  const x = 165, y = 60, w = 750, h = 1050;
  g.save();
  g.beginPath();
  g.roundRect(x, y, w, h, 30);
  g.clip();
  g.drawImage(scene, x, y, w, h);
  g.drawImage(subject, x, y, w, h);
  const shade = g.createLinearGradient(0, y + 620, 0, y + 800);
  shade.addColorStop(0, `rgba(${look.shade},0)`);
  shade.addColorStop(1, `rgba(${look.shade},.92)`);
  g.fillStyle = shade;
  g.fillRect(x, y + 620, w, h);
  g.restore();
  if (frame) g.drawImage(frame, x - 8, y - 10, w + 16, h + 20);
  else {
    g.strokeStyle = look.edge;
    g.lineWidth = 12;
    g.beginPath();
    g.roundRect(x, y, w, h, 30);
    g.stroke();
  }
  g.textAlign = 'center';
  const text = (words, size, top, colour, family) => {
    g.fillStyle = colour;
    do g.font = `${family} ${size}px ${family === 600 ? '"Grenze Gotisch"' : 'Grenze'}`;
    while (g.measureText(words).width > w - 110 && (size -= 2) > 20);
    g.fillText(words, W / 2, top);
  };
  text(card.name, 92, y + 850, look.name, 600);
  text(`${rarity.name} ${describe(card).toLowerCase()}, ${RACES[raceOf(id)].name}`, 42, y + 920, rarity.color, 400);
  text(oddsText(pull), 42, y + 985, '#ebe2cd', 400);
  text(`Pack ${pack}, ${when(date)}`, 46, 1200, '#ebe2cd', 400);
  text(GAME.title, 58, 1284, '#ffc648', 600);
  return new Promise((done) => canvas.toBlob(done, 'image/png'));
}

/** Offers a file through the phone's share sheet, or downloads it. */
export async function giveFile(blob, name, title) {
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

export async function shareLegend(record) {
  await giveFile(await draw(record), `${baseOf(record.id)}.png`, cardOf(record.id).name);
}
