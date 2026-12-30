// Generates every app icon from the pixel-art rooster in icons/icon.svg (no dependencies; PNGs are encoded by hand).
//   icons/icon-192.png, icons/icon-512.png       web / PWA
//   store/icon-512.png                           Google Play listing icon
//   android/app/src/main/res/mipmap-*/...        Android launcher icons (legacy, round, adaptive layers, themed)
// Usage: node tools/make-icons.mjs
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const root = new URL('../', import.meta.url);
// icons/icon.svg is a 64x64 grid of plain rectangles: the first two are the sky and the grass,
// the rest are the rooster.
const svg = readFileSync(new URL('icons/icon.svg', root), 'utf8');
const rects = [...svg.matchAll(/<rect([^>]*)\/>/g)].map((m) => {
  const a = (k, d = 0) => { const r = m[1].match(new RegExp(`\\b${k}="([^"]+)"`)); return r ? r[1] : d; };
  return { x: +a('x'), y: +a('y'), w: +a('width'), h: +a('height'), c: a('fill') };
});
const BG = rects.slice(0, 2), BIRD = rects.slice(2);
const rgb = (hex) => { const h = hex.replace('#', ''); const f = h.length === 3 ? h.split('').map((x) => x + x).join('') : h; return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16)); };
// colour of the 64-grid cell (gx, gy) in a list of rects, or null
const at = (list, gx, gy) => { let c = null; for (const r of list) if (gx >= r.x && gx < r.x + r.w && gy >= r.y && gy < r.y + r.h) c = r.c; return c; };
const EYE = '#111';

// ---- PNG encoding ----
const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
}
function png(size, pixel) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) raw.set(pixel(x, y), y * (size * 4 + 1) + 1 + x * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const write = (rel, buf) => { const url = new URL(rel, root); mkdirSync(new URL('./', url), { recursive: true }); writeFileSync(url, buf); };

// The rooster drawn into a box of `box` px centred at (cx, cy); returns rgba or null.
function birdAt(x, y, box, cx, cy, mono = false) {
  const gx = Math.floor(((x - (cx - box / 2)) / box) * 64), gy = Math.floor(((y - (cy - box / 2)) / box) * 64);
  if (gx < 0 || gy < 0 || gx >= 64 || gy >= 64) return null;
  const c = at(BIRD, gx, gy);
  if (!c) return null;
  if (mono) return c === EYE || c === '#fff' ? null : [255, 255, 255, 255]; // the eye stays a hole so the face reads
  return [...rgb(c), 255];
}
const bgAt = (x, y, size) => [...rgb(at(BG, Math.floor((x / size) * 64), Math.floor((y / size) * 64)) || '#7ec8f0'), 255];
const fullIcon = (size) => png(size, (x, y) => birdAt(x, y, size, size / 2, size / 2) || bgAt(x, y, size));

write('icons/icon-192.png', fullIcon(192));
write('icons/icon-512.png', fullIcon(512));
write('store/icon-512.png', fullIcon(512));

const DENS = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
if (existsSync(new URL('android/app/src/main/res/', root))) {
  for (const [d, k] of Object.entries(DENS)) {
    const legacy = Math.round(48 * k), layer = Math.round(108 * k);
    write(`android/app/src/main/res/mipmap-${d}/ic_launcher.png`, fullIcon(legacy));
    write(`android/app/src/main/res/mipmap-${d}/ic_launcher_round.png`, png(legacy, (x, y) => {
      const r = legacy / 2, dx = x + 0.5 - r, dy = y + 0.5 - r;
      if (dx * dx + dy * dy > r * r) return [0, 0, 0, 0];
      return birdAt(x, y, legacy, r, r) || bgAt(x, y, legacy);
    }));
    // adaptive layers (108dp canvas; launchers show the centre ~72dp): the rooster stays inside the safe zone
    write(`android/app/src/main/res/mipmap-${d}/ic_launcher_foreground.png`, png(layer, (x, y) => birdAt(x, y, layer * 0.66, layer / 2, layer / 2) || [0, 0, 0, 0]));
    write(`android/app/src/main/res/mipmap-${d}/ic_launcher_background.png`, png(layer, (x, y) => bgAt(x, y, layer)));
    // themed icon (Android 13+): one colour, tinted by the phone
    write(`android/app/src/main/res/mipmap-${d}/ic_launcher_monochrome.png`, png(layer, (x, y) => birdAt(x, y, layer * 0.66, layer / 2, layer / 2, true) || [0, 0, 0, 0]));
  }
}
console.log('icons written');
