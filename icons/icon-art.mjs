// The Eggstillion icon as pixel art: a happy hen on her straw nest, with a white egg and a golden egg,
// on the game's Green Meadow farm. A 32 x 32 grid in two layers, so Android's adaptive icon can keep the
// farm behind and the hen in front. tools/make-icons.mjs turns it into every icon file.
export const N = 32;
export const EYE = '#2a1a11'; // the eyes (a hair different from the outline, so the themed icon can leave them as holes)
export function iconArt() {
  const bg = Array.from({ length: N }, () => Array(N).fill('#7ec8f0'));
  const fg = Array.from({ length: N }, () => Array(N).fill(null));
  const K = '#2a1a10';
  let layer = bg;
  const set = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < N && y < N) layer[y][x] = c; };
  let seed = 11; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  // a shape: mask(x, y) -> bool; fill(x, y) -> colour; outlined with K. only(x, y): which part to paint
  const shape = (mask, fill, outline = K, only = () => true) => {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (!mask(x, y) || !only(x, y)) continue;
      const edge = !mask(x - 1, y) || !mask(x + 1, y) || !mask(x, y - 1) || !mask(x, y + 1);
      set(x, y, edge && outline ? outline : fill(x, y));
    }
  };
  const ell = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

  // ---- background: sky, clouds, fence, grass, sparkles ----
  for (let y = 0; y < 20; y++) for (let x = 0; x < N; x++) set(x, y, y < 9 ? '#7ec8f0' : y < 15 ? '#97d5f2' : '#bfe6f5');
  for (const [x, y, w] of [[2, 4, 5], [3, 3, 3], [21, 2, 4], [22, 1, 2]]) for (let i = 0; i < w; i++) set(x + i, y, '#ffffff');
  for (let x = 0; x < N; x++) { set(x, 16, '#d8b878'); set(x, 18, '#d8b878'); }
  for (let x = 1; x < N; x += 6) for (let y = 15; y < 21; y++) { set(x, y, '#d8b878'); set(x + 1, y, '#b08a50'); }
  for (let y = 20; y < N; y++) for (let x = 0; x < N; x++) set(x, y, '#5fa341');
  for (let k = 0; k < 40; k++) { const x = Math.floor(rnd() * N), y = 20 + Math.floor(rnd() * 12); set(x, y, '#548f38'); set(x, y - 1, '#548f38'); }
  for (const [x, y] of [[27, 4], [4, 7], [29, 21]]) { set(x, y, '#fff3a0'); set(x - 1, y, '#ffe070'); set(x + 1, y, '#ffe070'); set(x, y - 1, '#ffe070'); set(x, y + 1, '#ffe070'); }

  // ---- foreground: the nest, the hen and her eggs ----
  layer = fg;
  const nest = ell(16, 26, 13, 4.6);
  const straw = (x, y) => ((x * 3 + y * 5) % 7 === 0 ? '#b8862e' : (x + y * 2) % 5 === 0 ? '#f2cf6a' : '#deae4c');
  shape(nest, straw, '#5a3a18', (x, y) => y <= 25);
  // the hen: round body and head, white like the game's hens
  const hen = (x, y) => ell(15.5, 18, 9.2, 6.6)(x, y) || ell(15.5, 11, 6.4, 5.8)(x, y);
  shape(hen, (x, y) => (x - 15.5 + (y - 15) * 0.7 > 7 || y >= 22 ? '#e4dccd' : x < 11 && y < 15 ? '#ffffff' : '#fbf6ee'));
  // red comb
  const COMB = ['.kk.kk..', 'kLrkLrk.', 'krrrrrrk', 'krrrrrrk'];
  const CMB = { k: K, r: '#e0402a', L: '#ff7a5a' };
  COMB.forEach((row, dy) => [...row].forEach((ch, dx) => { if (CMB[ch]) set(12 + dx, 2 + dy, CMB[ch]); }));
  // folded wings
  shape(ell(8.6, 18, 2.4, 3.4), (x, y) => (y < 17 ? '#ffffff' : '#ece4d6'));
  shape(ell(23.4, 18, 2.4, 3.4), (x, y) => (y < 17 ? '#fbf6ee' : '#e4dccd'));
  // eggs peeking out of the nest, one of them golden
  shape(ell(10.5, 22, 2.8, 3.3), (x, y) => (x <= 10 && y <= 21 ? '#ffffff' : x >= 12 || y >= 24 ? '#e8dcc0' : '#fff3dc'));
  shape(ell(21.5, 22, 2.8, 3.3), (x, y) => (x <= 21 && y <= 21 ? '#ffe070' : x >= 23 || y >= 24 ? '#e8a810' : '#ffd030'));
  shape(nest, straw, '#5a3a18', (x, y) => y >= 25);
  // face: big eyes, rosy cheeks, orange beak and a red wattle
  for (const ex of [12, 18]) for (let dy = 0; dy < 3; dy++) { set(ex, 10 + dy, EYE); set(ex + 1, 10 + dy, EYE); }
  for (const cx of [10, 20]) { set(cx, 13, '#f59a9a'); set(cx + 1, 13, '#f59a9a'); }
  set(15, 13, '#f0a020'); set(16, 13, '#f0a020'); set(15, 14, '#c87010'); set(16, 14, '#c87010');
  set(15, 15, '#e0402a'); set(16, 15, '#e0402a'); set(15, 16, '#b02a1c');
  return { bg, fg };
}
