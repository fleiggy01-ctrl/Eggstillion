// The Pets menu (the paw button at the right of the farm bar drops it down over the farm, like the Collective menu)
// and Fox Watch, the pet mini game drawn over the farm.
// Rules live in state.js (levels, XP, pet skills, names) and foxgame.js (the game itself).
import { MINI, PET_RARITY, PET_SKILLS, PET_SKILL_MAX, PET_IDS, LEGEND_PETS, MAX_COOPS, W, HOME, petInfo, petXpFor, itemOf, ACHIEVEMENTS } from './data.js';
import {
  G, save, recalc, owns, petRecord, petLevel, petPoints, wornPet, buyPetSkill, namePet, petShownName, petGamesLeft, xpForResult, awardPetXp, legendProgress,
} from './state.js';
import { newGame, step, tapAt, foxAt, timeLeft } from './foxgame.js';
import { drawPetAt, drawFox, ico } from './sprites.js';
import { toast, choice, closeSheet, holdForMiniGame, openStore, achText, petHooks, nameDialog, coHooks, showHooks } from './ui.js';
import { teamPetBonus, inCollective } from './collective.js';
import { priceOf } from './shop.js';
import { t } from './i18n.js';
import { sfx, unlockAudio } from './audio.js';
import { buzz } from './native.js';
import { fmt } from './util.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const plain = (tag, cls, txt) => { const e = el(tag, cls); e.textContent = txt; e.setAttribute('data-noi18n', ''); return e; };   // a name the player typed
// a pet's name: the one the player gave it (kept as typed), or its kind (translated)
const petNameEl = (val) => { const rec = G.s.pets[val]; if (rec && rec.name) return plain('span', 'who', rec.name); const e = el('span', 'who'); e.textContent = petShownName(val); return e; };
const pct = (x) => `${+(x * 100).toFixed(1)}%`;
const skillOf = (id) => PET_SKILLS.find((k) => k.id === id);
const rarityName = (id) => PET_RARITY[petInfo(id).rarity].name;
function petCanvas(id, scale = 3, cls = 'pv') {
  const cv = document.createElement('canvas');
  cv.width = 20 * scale; cv.height = 18 * scale; cv.className = cls;
  const c = cv.getContext('2d');
  c.imageSmoothingEnabled = false; c.scale(scale, scale);
  drawPetAt(c, id, 10, 16, 0, 1, true);
  return cv;
}
function earnText(lp) {
  const [have, need] = legendProgress(lp), e = lp.earn;
  if (e.farms) return `Buy ${need} farms (so far: ${have})`;
  if (e.coWins) return `Win ${need} Collective weeks (so far: ${have})`;
  return `Get any pet to level ${need} (best so far: level ${have})`;
}
export const ownedPets = () => PET_IDS.filter((id) => owns('pet', id));

// ---------- the Pets screen ----------
function panelPets() {
  const root = el('div', 'petpanel');
  let sig = '';
  const draw = () => {
    root.innerHTML = '';
    const id = wornPet();
    const card = el('div', 'petcard');
    if (id) {
      const info = petInfo(id), p = petRecord(id);
      card.appendChild(petCanvas(id, 4, 'petbig'));
      const meta = el('div', 'info');
      const nm = el('b', '');
      nm.appendChild(petNameEl(id));
      const rn = el('button', 'iconbtn', ico('pencil'));
      rn.type = 'button'; rn.setAttribute('aria-label', 'Name your pet');
      rn.onclick = () => renameDialog(id);
      nm.appendChild(rn);
      meta.appendChild(nm);
      meta.appendChild(el('small', `rarity ${info.rarity}`, `${p.name ? `${info.name} · ` : ''}${rarityName(id)} · Level ${p.lvl}`));
      const need = petXpFor(p.lvl);
      meta.appendChild(el('div', 'bar', `<i style="width:${Math.min(100, (p.xp / need) * 100).toFixed(1)}%"></i><em>${fmt(Math.floor(p.xp))} / ${fmt(need)} XP</em>`));
      card.appendChild(meta);
    } else {
      card.appendChild(el('div', 'note', 'No pet yet. The kitten comes with farm 2, the puppy with an achievement, and rare and legendary pets are in the Store.'));
    }
    root.appendChild(card);
    const left = petGamesLeft();
    const none = ownedPets().length === 0;
    const play = el('button', 'big wide', none ? 'Get a pet first' : `${ico('paw')} Play Fox Watch`);
    play.disabled = none;   // Fox Watch pays its XP to the worn pet, so with no pet it would be lost
    play.onclick = () => { if (!wornPet()) { toast('Wear a pet first: it helps you chase the foxes and gets the XP.'); return; } startMini(); };
    root.appendChild(play);
    root.appendChild(el('div', 'note', left > 0
      ? `Foxes are sneaking around the coops! Tap them to shoo them away for ${MINI.secs} seconds. XP from ${left} more games today: ${xpForResult('done')} XP for finishing, half if the foxes run off with ${MINI.lives} hens, ${xpForResult('great')} XP for ${fmt(MINI.greatScore)} points or more, and ${xpForResult('perfect')} XP for a perfect game (no hens lost).`
      : `You have had today's ${MINI.perDay} games with XP. Play for fun, or come back tomorrow for more XP.`));
    if (G.s.petBest) root.appendChild(el('div', 'note', `Your best score: ${fmt(G.s.petBest)}`));
    if (id) {
      const info = petInfo(id), p = petRecord(id), pts = petPoints(id);
      root.appendChild(el('div', 'branch', `${ico('star')} Pet skills: ${pts} point${pts === 1 ? '' : 's'} to spend`));
      root.appendChild(el('div', 'note', `${rarityName(id)} pets learn ${PET_RARITY[info.rarity].skills} skills. Every level gives 1 skill point. The skills work while your rooster wears this pet.`));
      for (const k of info.skills) {
        const sk = skillOf(k), lv = p.sk[k] || 0;
        const row = el('div', 'row');
        row.innerHTML = `<div class="info"><b>${sk.name}<span class="lvl"> ${lv}/${PET_SKILL_MAX}</span></b><small>${sk.desc}</small></div>`;
        const b = el('button', 'buy', lv >= PET_SKILL_MAX ? 'MAX' : 'Learn<small>1 point</small>');
        b.disabled = lv >= PET_SKILL_MAX;
        b.classList.toggle('poor', pts < 1 && lv < PET_SKILL_MAX);
        b.onclick = () => {
          if (buyPetSkill(id, k)) { sfx.buy(); buzz('light'); save(); draw(); return; }
          sfx.full(); toast('No pet skill points yet. Play Fox Watch to level your pet up.');
        };
        row.appendChild(b);
        root.appendChild(row);
      }
      const team = PET_RARITY[info.rarity].team;
      root.appendChild(el('div', 'note', inCollective()
        ? `Collective bonus: your pet adds ${pct(team)} to everyone's Collective farm. All the group's pets together: +${pct(teamPetBonus())}.`
        : `In a Collective, your pet adds ${pct(team)} to everyone's Collective farm.`));
    }
    root.appendChild(el('div', 'branch', `${ico('paw')} Your pets`));
    const have = ownedPets();
    if (!have.length) root.appendChild(el('div', 'note', 'None yet.'));
    for (const v of have) {
      const info = petInfo(v), row = el('div', 'row petrow');
      row.appendChild(petCanvas(v, 2));
      const inf = el('div', 'info');
      const b1 = el('b', '');
      b1.appendChild(petNameEl(v));
      inf.appendChild(b1);
      inf.appendChild(el('small', `rarity ${info.rarity}`, `${G.s.pets[v] && G.s.pets[v].name ? `${info.name} · ` : ''}${rarityName(v)} · Level ${petLevel(v)}`));
      row.appendChild(inf);
      const on = G.s.look.pet === v;
      const b = el('button', on ? 'buy alt' : 'buy', on ? 'Wearing' : 'Wear');
      b.onclick = () => { G.s.look.pet = on ? 'none' : v; recalc(); save(); sfx.cluck(); draw(); };
      row.appendChild(b);
      root.appendChild(row);
    }
    const todo = LEGEND_PETS.filter((lp) => !owns('pet', lp.id));
    if (todo.length) {
      root.appendChild(el('div', 'branch', `${ico('star')} Legendary pets`));
      root.appendChild(el('div', 'note', 'Legendary pets learn 4 skills. Earn them late in the game, or get one in the Store on its own or in a seasonal pack.'));
      for (const lp of todo) {
        const it = itemOf('pet', lp.id), row = el('div', 'row petrow notyet');
        row.appendChild(petCanvas(lp.id, 2));
        row.appendChild(el('div', 'info', `<b>${it.name}</b><small>${earnText(lp)}</small>`));
        const b = el('button', 'buy', priceOf(it));
        b.onclick = () => { togglePets(false); openStore('pet', lp.id); };
        row.appendChild(b);
        root.appendChild(row);
      }
    }
    // the other pets, and how to get them
    const more = PET_IDS.filter((v) => !owns('pet', v) && !LEGEND_PETS.some((lp) => lp.id === v));
    if (more.length) {
      root.appendChild(el('div', 'branch', `${ico('lock')} More pets`));
      for (const v of more) {
        const info = petInfo(v), it = itemOf('pet', v), row = el('div', 'row petrow notyet');
        row.appendChild(petCanvas(v, 2));
        const a = it.src === 'ach' && ACHIEVEMENTS.find((x) => x.id === it.ach);
        row.appendChild(el('div', 'info', `<b>${info.name}</b><small class="rarity ${info.rarity}">${rarityName(v)}</small><small>${a ? achText(a) : it.src === 'farm' ? `Reach farm ${it.farm + 1} to unlock this.` : 'In the Store'}</small>`));
        if (it.src === 'iap') {
          const b = el('button', 'buy', priceOf(it));
          b.onclick = () => { togglePets(false); openStore('pet', v); };
          row.appendChild(b);
        }
        root.appendChild(row);
      }
    }
    root.appendChild(el('div', 'note', 'Normal pets learn 2 skills, rare pets 3 and legendary pets 4. Every pet adds to your Collective: 1% for a normal pet, 2% for a rare one and 3% for a legendary one.'));
  };
  const look = () => [wornPet(), petGamesLeft(), JSON.stringify(G.s.pets), ownedPets().join(','), G.s.look.pet, inCollective() && teamPetBonus()].join('|');
  const update = () => { const k = look(); if (k !== sig) { sig = k; draw(); } };
  update();
  return { el: root, update };
}
// ---------- the drop-down menu ----------
let open = false, touching = false, body = null;
export const petPanelOpen = () => open;
export function togglePets(force) {
  open = force === undefined ? !open : force;
  const p = $('petpanel');
  p.classList.toggle('open', open);
  $('petbtn').classList.toggle('on', open);
  p.setAttribute('aria-hidden', open ? 'false' : 'true');
  if (open) {
    closeSheet(); coHooks.close(); showHooks.close(); sfx.cluck();
    p.innerHTML = '';
    const h = el('div', 'cohead');
    h.append(el('b', '', 'Pets'));
    const x = el('button', 'cox', ico('close'));
    x.setAttribute('aria-label', 'Close');
    x.onclick = () => togglePets(false);
    h.append(x);
    body = panelPets();
    p.append(h, body.el);
    p.scrollTop = 0;
  } else { body = null; }
  updatePetBadge();
}
// the button shows a dot when the worn pet has skill points to spend
function updatePetBadge() {
  const b = $('petbtn'), val = wornPet(), on = !!val && petPoints(val) > 0 && !open;
  b.classList.toggle('codot', on);
  b.setAttribute('aria-label', on ? 'Pets (skill points to spend)' : 'Pets');
}
function renameDialog(id) {
  const p = petRecord(id), first = !p.name;
  nameDialog({
    title: first ? 'Name your pet' : 'Rename your pet',
    value: p.name || '',
    note: first ? 'Other players will see it once online Collectives launch. The first name is free.' : `Changing the name costs 1 pet skill point (you have ${petPoints(id)}).`,
    save: (v) => { const r = namePet(id, v); if (r.r === 'ok') { save(); sfx.buy(); toast('Your pet has a new name!'); } return r.r === 'same' ? { r: 'ok' } : r; },
  });
}

// ---------- Fox Watch ----------
let game = null, count = 0, floats = [], pet = null, hud = null;
export const miniActive = () => !!game;
export function startMini() {
  if (game || !wornPet()) return false;
  if (G.visit) { toast('Go back to your own farm to play.'); return false; }
  unlockAudio();
  closeSheet(); coHooks.close(); showHooks.close(); if (open) togglePets(false);
  // foxes go for any of the six coop spots, so it plays the same however many coops the farm has
  game = newGame([...Array(MAX_COOPS).keys()]);
  count = 3.4; floats = [];
  pet = { x: HOME.x + 2, y: HOME.y + 24, fx: 0, fy: 0, tx: 0, ty: 0, jump: 0, face: 1 };
  document.body.classList.add('minigame');
  hud = $('minihud');
  hud.hidden = false;
  const quit = $('miniquit');
  quit.textContent = 'Stop'; quit._armed = 0;
  quit.onclick = () => {
    if (!game) return;
    if (performance.now() - quit._armed < 2500) { endMini(true); return; }
    quit._armed = performance.now(); quit.textContent = 'Stop? No XP';
    setTimeout(() => { if (performance.now() - quit._armed >= 2400) quit.textContent = 'Stop'; }, 2500);
  };
  holdForMiniGame(true);
  updateHudText();
  sfx.crow();
  return true;
}
// Android back button during a game: same as the Stop button (no XP, no confirmation)
export function quitMini() {
  if (!game) return false;
  endMini(true);
  return true;
}
function updateHudText() {
  if (!hud || !game) return;
  const set = (id, txt) => { const e = $(id); if (e._t !== txt) { e._t = txt; e.textContent = txt; } };
  set('minitime', `${Math.ceil(timeLeft(game))}s`);
  set('miniscore', `Score ${fmt(game.score)}`);
  set('minilives', `${game.lives}`);
}
export function stepMini(dt) {
  if (!game) return;
  for (const f of floats) { f.life -= dt; f.y -= 12 * dt; }
  floats = floats.filter((f) => f.life > 0);
  if (pet.jump > 0) { pet.jump = Math.max(0, pet.jump - dt / 0.24); const k = 1 - pet.jump; pet.x = pet.fx + (pet.tx - pet.fx) * k; pet.y = pet.fy + (pet.ty - pet.fy) * k; }
  if (count > 0) { count -= dt; if (Math.ceil(count) !== Math.ceil(count + dt) && count > 0.4) sfx.cluck(); return; }
  const out = step(game, dt);
  for (const x of out.escaped) { const p = foxAt(game, x); floats.push({ x: p.x, y: p.y - 14, text: '-1', col: '#ff6a5a', life: 0.9 }); sfx.full(); buzz('light'); }
  updateHudText();
  if (game.over) endMini(false);
}
export function tapMini(p) {
  if (!game || count > 0) return;
  const r = tapAt(game, p.x, p.y);
  pet.fx = pet.x; pet.fy = pet.y; pet.tx = Math.max(4, Math.min(W - 4, p.x)); pet.ty = Math.max(60, p.y + 6); pet.jump = 1; pet.face = pet.tx >= pet.fx ? 1 : -1;
  if (r.hit) {
    const at = r.hit.hitPos;
    floats.push({ x: at.x, y: at.y - 14, text: `+${r.points}`, col: r.hit.gold ? '#ffd84a' : '#ffffff', life: 0.8 });
    r.hit.gold ? sfx.golden() : sfx.collect();
    buzz(r.hit.gold ? 'medium' : 'light');
  } else sfx.cluck();
  updateHudText();
}
// label(text, x, y, colour, align, size): main.js's sharp text layer
export function drawMini(c, time, label) {
  if (!game) return;
  c.fillStyle = 'rgba(30,18,8,.3)';
  c.fillRect(-40, 80, W + 80, 260);
  for (const x of game.foxes) {
    let p;
    if (x.hit) { // shooed: runs back off the farm, fast
      const d = (game.t - x.hitAt) * 260, face = x.hitPos.face >= 0 ? -1 : 1;
      p = { x: x.hitPos.x + face * d, y: x.hitPos.y, face };
    } else if (x.gone) { // got a hen: runs off with it
      const at = foxAt(game, x), d = (game.t - x.goneAt) * 200;
      p = { x: at.x + (at.x < W / 2 ? -d : d), y: at.y, face: at.x < W / 2 ? -1 : 1 };
    } else p = foxAt(game, x);
    const sniff = !x.hit && !x.gone && game.t - x.born > x.life - 0.35;
    drawFox(c, p.x, p.y + (sniff ? Math.round(Math.sin(time * 30)) : 0), { face: p.face || 1, t: time, gold: x.gold, dazed: x.hit });
  }
  const hop = pet.jump > 0 ? Math.sin(pet.jump * Math.PI) * 10 : 0;
  drawPetAt(c, G.s.look.pet, pet.x, pet.y - hop, pet.jump > 0 ? 0 : time, pet.face);
  for (const f of floats) label(f.text, f.x, f.y, f.col, 'center', 11);
  if (count > 0) {
    const n = Math.ceil(count - 0.4);
    label(n > 0 ? String(n) : t('GO!'), W / 2, 150, '#ffe07a', 'center', 22);
    if (count > 2.4) label(t('TAP THE FOXES!'), W / 2, 124, '#ffffff', 'center', 14);
  }
}
function endMini(quit) {
  const g = game;
  game = null;
  document.body.classList.remove('minigame');
  if (hud) hud.hidden = true;
  if (quit || !g) { holdForMiniGame(false); return; }
  const id = wornPet(), before = id ? petLevel(id) : 1;
  const a = awardPetXp(g.result, g.score);
  save();
  const name = id ? petShownName(id) : '', id0 = id;
  const head = g.result === 'fail' ? `${ico('hen')} The foxes ran off with ${MINI.lives} hens!` : g.result === 'perfect' ? `${ico('star')} Perfect watch!` : g.result === 'great' ? `${ico('star')} Amazing watch!` : `${ico('check')} Foxes shooed away!`;
  const lines = [`<p>Score <b>${fmt(g.score)}</b> · ${g.hits} foxes shooed · best run ${g.best}</p>`];
  if (a.xp > 0) lines.push(`${G.s.pets[id0] && G.s.pets[id0].name ? `<p class="who" data-noi18n>${escapeHtml(name)}</p>` : ''}<p>${g.result === 'fail' ? `+${a.xp} XP for your pet. Half XP: next time, shoo the foxes before they reach the coops.` : g.result === 'perfect' ? `+${a.xp} XP for your pet: x2 for a perfect game!` : g.result === 'great' ? `+${a.xp} XP for your pet: x1.5 for a great score!` : `+${a.xp} XP for your pet.`}</p>`);
  else lines.push(`<p class="note">No XP for this game: ${id ? `you have had today's ${MINI.perDay} games with XP.` : 'wear a pet to earn XP.'}</p>`);
  if (a.levels > 0) lines.push(`<p>${ico('star')} Your pet reached level <b>${before + a.levels}</b>! +${a.levels} pet skill point${a.levels === 1 ? '' : 's'}.</p>`);
  if (g.result === 'done' || g.result === 'fail') lines.push(`<p class="note">Score ${fmt(MINI.greatScore)} or more for x1.5 XP.</p>`);
  if (g.result !== 'perfect') lines.push(`<p class="note">Keep every hen safe for x2 XP.</p>`);
  const btns = [{ text: 'Pet skills', onClick: () => togglePets(true) }, { text: 'Play again', hold: true, onClick: () => { if (!startMini()) holdForMiniGame(false); } }, { text: 'Done', alt: true, cancel: true, onClick: () => {} }];
  if (!(a.levels > 0)) btns.shift();
  if (g.result === 'great' || g.result === 'perfect') sfx.unlock(); else sfx.collect();
  choice(`<h3>${head}</h3>${lines.join('')}`, btns, { first: true });
  holdForMiniGame(false);
}
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

export function initPets() {
  petHooks.open = () => togglePets(true);
  petHooks.close = () => { if (open) togglePets(false); };
  petHooks.isOpen = () => open;
  const b = $('petbtn');
  b.innerHTML = ico('paw');
  b.onclick = () => { unlockAudio(); if (game) return; togglePets(); };
  const p = $('petpanel');
  // never rebuild under a finger: a tap that starts on a button must land on the same button
  p.addEventListener('pointerdown', () => { touching = true; }, true);
  window.addEventListener('pointerup', () => { setTimeout(() => { touching = false; }, 60); }, true);
  window.addEventListener('pointercancel', () => { touching = false; }, true);
  setInterval(() => { if (open && body && !touching) body.update(); updatePetBadge(); }, 1000);
  updatePetBadge();
}
