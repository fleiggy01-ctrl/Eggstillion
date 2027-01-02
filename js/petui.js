// The Pets menu (the paw button at the right of the farm bar drops it down over the farm, like the Collective menu)
// and the three pet games drawn over the farm: Fox Watch, Egg Drop and Rooster Chorus.
// Rules live in state.js (levels, XP, pet skills, names) and foxgame.js, eggdrop.js and chorus.js (the games themselves, no DOM);
// this file is the runner they share: HUD, Stop button, countdown, results popup, and the drawing of Fox Watch.
import { MINI, MINIS, MINI_IDS, PET_RARITY, PET_SKILLS, PET_SKILL_MAX, TREAT_COST, nextRarity, PET_IDS, LEGEND_PETS, MAX_COOPS, W, HOME, slot, petXpFor, itemOf, ACHIEVEMENTS } from './data.js';
import {
  G, save, recalc, owns, petInfo, isMythical, treatsLeft, upgradeState, upgradePet, petMaxed, petRecord, petLevel, petPoints, wornPet, buyPetSkill, namePet, petShownName, petGamesLeft, petBest, xpForResult, awardPetXp, legendProgress,
} from './state.js';
import { newGame as foxNew, step as foxStep, tapAt as foxTap, foxAt, timeLeft } from './foxgame.js';
import { newGame as eggNew, step as eggStep, moveTo as eggMove, CATCH_Y } from './eggdrop.js';
import { newGame as chorusNew, step as chorusStep, tapPad } from './chorus.js';
import { drawEggDrop, drawChorus, padAt } from './minidraw.js';
import { drawPetAt, drawFox, ico } from './sprites.js';
import { celebrate } from './fx.js';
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
// the games, as rows in the Pets menu (names and how-to lines are translated by the page)
const GAME_ROWS = [
  { id: 'fox', icon: 'paw', name: 'Fox Watch', how: 'Tap the foxes before they reach the coops.' },
  { id: 'egg', icon: 'egg', name: 'Egg Drop', how: 'Drag the basket to catch the eggs. Skip the rotten ones.' },
  { id: 'chorus', icon: 'coop', name: 'Rooster Chorus', how: 'Watch the coops light up, then tap them in the same order.' },
];
const skillOf = (id) => PET_SKILLS.find((k) => k.id === id);
const rarityName = (id) => PET_RARITY[petInfo(id).rarity].name;
function petCanvas(id, scale = 3, cls = 'pv') {
  const cv = document.createElement('canvas');
  cv.width = 20 * scale; cv.height = 18 * scale; cv.className = cls;
  const c = cv.getContext('2d');
  c.imageSmoothingEnabled = false; c.scale(scale, scale);
  drawPetAt(c, id, 10, 16, 0, 1, true, isMythical(id));
  return cv;
}
function earnText(lp) {
  const [have, need] = legendProgress(lp), e = lp.earn;
  if (e.farms) return `Buy ${need} farms (so far: ${have})`;
  if (e.coWins) return `Win ${need} Collective weeks (so far: ${have})`;
  return `Get any pet to level ${need} (best so far: level ${have})`;
}
export const ownedPets = () => PET_IDS.filter((id) => owns('pet', id));

// ---------- Mysterious Pet Treats: upgrade the worn pet to its next rarity ----------
const treatsText = (n) => `${n} Treat${n === 1 ? '' : 's'}`;
function upgradeRow(id, redraw) {
  const u = upgradeState(id), row = el('div', 'row treatrow');
  row.appendChild(el('div', 'ic', ico('treat')));
  if (!u) {
    row.appendChild(el('div', 'info', `<b>Mysterious Pet Treat</b><small>This pet is Mythical, the top rarity. Each skill level past ${PET_SKILL_MAX} costs 1 Treat.</small>`));
    return row;
  }
  const to = PET_RARITY[u.to].name;
  const need = !u.maxed ? `<small class="treathow">Max every skill first: ${u.at} of ${u.of} at level ${PET_SKILL_MAX}.</small>` : u.ok ? '' : '<small class="treathow">From the Show Pass</small>';
  row.appendChild(el('div', 'info', `<b>Mysterious Pet Treat</b><small>Lifts this pet to its next rarity for good.</small>${need}`));
  const b = el('button', 'buy', `Upgrade to ${to}<small>${treatsText(u.cost)}</small>`);
  b.classList.toggle('poor', !u.ok);
  b.disabled = !u.ok;
  b.onclick = () => {
    const why = u.to === 'mythical'
      ? `Your pet keeps its new rarity for good. Its skills get no level limit (each level past ${PET_SKILL_MAX} costs 1 Treat), and it adds ${pct(PET_RARITY.mythical.own)} to everything your farm earns while worn.`
      : 'Your pet keeps its new rarity for good and learns a new skill. Treats are not given back.';
    choice(`<h3>Upgrade to ${to} for ${u.cost} Treats?</h3><p>${why}</p>`, [
      { text: 'Upgrade', onClick: () => {
        if (!upgradePet(id)) { toast('Not enough Treats.'); return; }
        sfx.unlock(); buzz('medium'); celebrate('big'); save(); toast(`Your pet is now ${to}!`, 'treat'); redraw();
      } },
      { text: 'Cancel', alt: true, cancel: true, onClick: () => {} },
    ]);
  };
  row.appendChild(b);
  if (u.maxed && !u.enough) {
    const more = el('button', 'linkbtn', 'Open the Show');
    more.type = 'button';
    more.onclick = () => { togglePets(false); showHooks.open(); };
    row.querySelector('.info').appendChild(more);
  }
  return row;
}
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
      meta.appendChild(el('small', 'treatline', `${ico('treat')} Treats: ${treatsLeft()}`));
      card.appendChild(meta);
    } else {
      card.appendChild(el('div', 'note', 'No pet yet. Collect 500 eggs to get the kitten. The puppy comes with an achievement, and rare and mythical pets are in the Store.'));
    }
    root.appendChild(card);
    if (id) root.appendChild(upgradeRow(id, draw));
    const left = petGamesLeft();
    const none = ownedPets().length === 0;
    root.appendChild(el('div', 'note', left > 0
      ? `XP from ${left} more games today, shared by all three games: ${xpForResult('done')} XP for finishing, ${xpForResult('fail')} XP if you run out of lives, ${xpForResult('great')} XP for a great score and ${xpForResult('perfect')} XP for a perfect game (no lives lost).`
      : `You have had today's ${MINI.perDay} games with XP, shared by all three games. Play for fun, or come back tomorrow for more XP.`));
    if (none) root.appendChild(el('div', 'note bad', 'Get a pet first'));   // the games pay their XP to the worn pet, so with no pet it would be lost
    for (const g of GAME_ROWS) {
      const row = el('div', 'row minirow'), best = petBest(g.id), great = MINIS[g.id].greatScore;
      row.appendChild(el('div', 'ic', ico(g.icon)));
      row.appendChild(el('div', 'info', `<b>${g.name}</b><small>${g.how}</small><small>${best ? `Best: ${fmt(best)} · ${fmt(great)} points for x1.5 XP` : `No score yet · ${fmt(great)} points for x1.5 XP`}</small>`));
      const play = el('button', 'buy', 'Play');
      play.disabled = none;
      play.onclick = () => { if (!wornPet()) { toast('Wear a pet first: it plays along and gets the XP.'); return; } startMini(g.id); };
      row.appendChild(play);
      root.appendChild(row);
    }
    if (id) {
      const info = petInfo(id), p = petRecord(id), pts = petPoints(id);
      root.appendChild(el('div', 'branch', `${ico('star')} Pet skills: ${pts} point${pts === 1 ? '' : 's'} to spend`));
      // a maxed pet keeps its points: they wait for its next rarity (Mysterious Pet Treat), when new skills open up
      if (pts > 0 && petMaxed(id).done && nextRarity(petInfo(id).rarity)) root.appendChild(el('div', 'note', `Every skill is maxed. This pet saves its ${pts} point${pts === 1 ? '' : 's'} for the new skills its next rarity brings.`));
      const cap = PET_RARITY[info.rarity].max, myth = cap === Infinity;
      root.appendChild(el('div', 'note', myth
        ? `${rarityName(id)} pets learn ${PET_RARITY[info.rarity].skills} skills. Every level gives 1 skill point, up to level ${PET_SKILL_MAX}. Past that, each level costs 1 Treat. The skills work while your rooster wears this pet.`
        : `${rarityName(id)} pets learn ${PET_RARITY[info.rarity].skills} skills. Every level gives 1 skill point. The skills work while your rooster wears this pet.`));
      for (const k of info.skills) {
        const sk = skillOf(k), lv = p.sk[k] || 0, pastTen = myth && lv >= PET_SKILL_MAX, maxed = lv >= cap;
        const row = el('div', 'row');
        row.innerHTML = `<div class="info"><b>${sk.name}<span class="lvl"> ${pastTen ? '' : `${lv}/${PET_SKILL_MAX}`}</span></b><small>${sk.desc}</small>${pastTen ? `<small class="nexttreat">Level ${lv} · next: 1 Treat</small>` : ''}</div>`;
        const need = pastTen ? treatsLeft() < 1 : pts < 1;
        const b = el('button', 'buy', maxed ? 'MAX' : pastTen ? 'Learn<small>1 Treat</small>' : 'Learn<small>1 point</small>');
        b.disabled = maxed;
        b.classList.toggle('poor', need && !maxed);
        b.onclick = () => {
          if (buyPetSkill(id, k)) { sfx.buy(); buzz('light'); save(); draw(); return; }
          sfx.full(); toast(pastTen ? 'No Treats left. Mysterious Pet Treats come with the Show Pass.' : 'No pet skill points yet. Play the pet games to level your pet up.');
        };
        row.appendChild(b);
        root.appendChild(row);
      }
      const team = PET_RARITY[info.rarity].team;
      root.appendChild(el('div', 'note', inCollective()
        ? `Collective bonus: your pet adds ${pct(team)} to everyone's Collective farm. All the group's pets together: +${pct(teamPetBonus())}.`
        : `In a Collective, your pet adds ${pct(team)} to everyone's Collective farm.`));
      if (PET_RARITY[info.rarity].own) root.appendChild(el('div', 'note', `Mythical bonus: +${pct(PET_RARITY[info.rarity].own)} to everything your own farm earns while you wear this pet.`));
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
      root.appendChild(el('div', 'branch', `${ico('star')} Mythical pets`));
      root.appendChild(el('div', 'note', 'Mythical pets learn 4 skills, have no skill level limit and add 5% to everything your farm earns. Earn them late in the game, or get one in the Store on its own or in a seasonal pack.'));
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
    root.appendChild(el('div', 'note', 'Normal pets learn 2 skills, rare pets 3, legendary and mythical pets 4. Every pet adds to your Collective: 1% for a normal pet, 2% for a rare one, 3% for a legendary one and 5% for a mythical one. Mysterious Pet Treats from the Show Pass lift a pet to its next rarity.'));
  };
  const look = () => [wornPet(), petGamesLeft(), JSON.stringify(G.s.petBest), JSON.stringify(G.s.pets), JSON.stringify(G.s.treats), ownedPets().join(','), G.s.look.pet, inCollective() && teamPetBonus()].join('|');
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
  const b = $('petbtn'), val = wornPet(), on = !!val && petPoints(val) > 0 && !petMaxed(val).done && !open;   // saved points on a maxed pet are not a reminder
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

// ---------- the pet games (the runner they share) ----------
let game = null, kind = 'fox', count = 0, floats = [], pet = null, hud = null, dragging = false;
export const miniActive = () => !!game;
// which game to start: 'fox', 'egg' or 'chorus'
export function startMini(k = 'fox') {
  if (game || !wornPet() || !MINIS[k]) return false;
  if (G.visit) { toast('Go back to your own farm to play.'); return false; }
  unlockAudio();
  closeSheet(); coHooks.close(); showHooks.close(); if (open) togglePets(false);
  kind = k; dragging = false;
  // foxes go for any of the six coop spots, so it plays the same however many coops the farm has
  game = k === 'egg' ? eggNew() : k === 'chorus' ? chorusNew() : foxNew([...Array(MAX_COOPS).keys()]);
  count = 3.4; floats = [];
  pet = { x: HOME.x + 2, y: HOME.y + 24, fx: 0, fy: 0, tx: 0, ty: 0, jump: 0, face: 1 };
  if (k === 'egg') { pet.x = game.basket; pet.y = CATCH_Y + 31; }
  if (k === 'chorus') { pet.x = W / 2; pet.y = 324; }
  document.body.classList.add('minigame');
  hud = $('minihud');
  hud.hidden = false;
  $('minilives').previousElementSibling.innerHTML = ico(k === 'egg' ? 'egg' : k === 'chorus' ? 'coop' : 'hen');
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
const float = (x, y, text, col, life = 0.8) => floats.push({ x, y, text, col, life });
export function stepMini(dt) {
  if (!game) return;
  for (const f of floats) { f.life -= dt; f.y -= 12 * dt; }
  floats = floats.filter((f) => f.life > 0);
  if (pet.jump > 0) { pet.jump = Math.max(0, pet.jump - dt / 0.24); const k = 1 - pet.jump; pet.x = pet.fx + (pet.tx - pet.fx) * k; pet.y = pet.fy + (pet.ty - pet.fy) * k; }
  if (kind === 'egg') {   // the pet runs along under the basket
    const d = game.basket - pet.x;
    if (Math.abs(d) > 0.5) { pet.face = d > 0 ? 1 : -1; pet.walking = true; } else pet.walking = false;
    pet.x += Math.sign(d) * Math.min(Math.abs(d), 440 * dt);
  }
  if (count > 0) { count -= dt; if (Math.ceil(count) !== Math.ceil(count + dt) && count > 0.4) sfx.cluck(); return; }
  if (kind === 'fox') {
    const out = foxStep(game, dt);
    for (const x of out.escaped) { const p = foxAt(game, x); float(p.x, p.y - 14, '-1', '#ff6a5a', 0.9); sfx.full(); buzz('light'); }
  } else if (kind === 'egg') {
    const out = eggStep(game, dt);
    for (const e of out.caught) { float(e.x, CATCH_Y - 12, `+${e.points}`, e.kind === 'gold' ? '#ffd84a' : '#ffffff'); e.kind === 'gold' ? sfx.golden() : sfx.collect(); buzz(e.kind === 'gold' ? 'medium' : 'light'); }
    for (const e of [...out.missed, ...out.bad]) { float(e.x, CATCH_Y - 10, '-1', '#ff6a5a', 0.9); sfx.full(); buzz('light'); }
  } else {
    const out = chorusStep(game, dt);
    for (const pad of out.show) sfx.note(pad);
  }
  updateHudText();
  if (game.over) endMini(false);
}
export function tapMini(p) {
  if (!game) return;
  if (kind === 'egg') { dragging = true; eggMove(game, p.x); return; }   // a tap moves the basket; dragging it follows the finger
  if (count > 0) return;
  if (kind === 'chorus') {
    const pad = padAt(p.x, p.y);
    if (pad < 0) return;
    const r = tapPad(game, pad), sl = slot(MINIS.chorus.pads[pad]);
    if (r.ignored) { sfx.cluck(); return; }
    pet.fx = pet.x; pet.fy = pet.y; pet.tx = sl.x + 30; pet.ty = sl.y + 84; pet.jump = 1; pet.face = pet.tx >= pet.fx ? 1 : -1;
    sfx.note(pad);
    if (r.wrong) { float(sl.x + 30, sl.y + 40, '-1', '#ff6a5a', 0.9); setTimeout(() => sfx.full(), 120); buzz('light'); }
    else if (r.done) { float(W / 2, 76, `+${r.points}`, r.quick > 0.5 ? '#ffd84a' : '#ffffff', 1.1); setTimeout(() => sfx.collect(), 150); buzz('medium'); }
    updateHudText();
    return;
  }
  const r = foxTap(game, p.x, p.y);
  pet.fx = pet.x; pet.fy = pet.y; pet.tx = Math.max(4, Math.min(W - 4, p.x)); pet.ty = Math.max(60, p.y + 6); pet.jump = 1; pet.face = pet.tx >= pet.fx ? 1 : -1;
  if (r.hit) {
    const at = r.hit.hitPos;
    float(at.x, at.y - 14, `+${r.points}`, r.hit.gold ? '#ffd84a' : '#ffffff');
    r.hit.gold ? sfx.golden() : sfx.collect();
    buzz(r.hit.gold ? 'medium' : 'light');
  } else sfx.cluck();
  updateHudText();
}
// a finger dragging across the farm (Egg Drop: the basket follows it)
export function dragMini(p) { if (game && kind === 'egg' && dragging) eggMove(game, p.x); }
export function releaseMini() { dragging = false; }
// label(text, x, y, colour, align, size): main.js's sharp text layer
export function drawMini(c, time, label) {
  if (!game) return;
  if (kind === 'fox') {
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
  } else if (kind === 'egg') drawEggDrop(c, game, time, label);
  else drawChorus(c, game, time, label);
  const hop = pet.jump > 0 ? Math.sin(pet.jump * Math.PI) * 10 : 0;
  drawPetAt(c, G.s.look.pet, pet.x, pet.y - hop, pet.jump > 0 || (kind === 'egg' && !pet.walking) ? 0 : time, pet.face, false, isMythical(G.s.look.pet));
  for (const f of floats) label(f.text, f.x, f.y, f.col, 'center', 11);
  if (count > 0) {
    const n = Math.ceil(count - 0.4);
    label(n > 0 ? String(n) : t('GO!'), W / 2, 150, '#ffe07a', 'center', 22);
    if (count > 2.4) label(kind === 'egg' ? 'DRAG THE BASKET!' : kind === 'chorus' ? 'WATCH AND REPEAT!' : 'TAP THE FOXES!', W / 2, 124, '#ffffff', 'center', 14);
  }
}
// the results popup's words for each game
function endText(k, g) {
  if (k === 'egg') return {
    fail: `${ico('egg')} Too many eggs lost!`, perfect: `${ico('star')} All eggs caught!`, great: `${ico('star')} Amazing catching!`, done: `${ico('check')} Eggs caught!`,
    stats: `<p>Score <b>${fmt(g.score)}</b> · ${g.caught} eggs caught · best run ${g.best}</p>`,
    half: 'Half XP: next time, keep the basket under the good eggs.', keep: 'Catch every good egg and skip the rotten ones for x2 XP.',
  };
  if (k === 'chorus') return {
    fail: `${ico('coop')} The chorus lost its tune!`, perfect: `${ico('star')} Perfect chorus!`, great: `${ico('star')} Amazing chorus!`, done: `${ico('check')} Well sung!`,
    stats: `<p>Score <b>${fmt(g.score)}</b> · ${g.rounds} rounds · longest ${g.best} coops</p>`,
    half: 'Half XP: next time, listen closely to the order of the coops.', keep: 'Repeat every sequence without a mistake for x2 XP.',
  };
  return {
    fail: `${ico('hen')} The foxes ran off with ${MINIS.fox.lives} hens!`, perfect: `${ico('star')} Perfect watch!`, great: `${ico('star')} Amazing watch!`, done: `${ico('check')} Foxes shooed away!`,
    stats: `<p>Score <b>${fmt(g.score)}</b> · ${g.hits} foxes shooed · best run ${g.best}</p>`,
    half: 'Half XP: next time, shoo the foxes before they reach the coops.', keep: 'Keep every hen safe for x2 XP.',
  };
}
function endMini(quit) {
  const g = game, k = kind;
  game = null; dragging = false;
  document.body.classList.remove('minigame');
  if (hud) hud.hidden = true;
  if (quit || !g) { holdForMiniGame(false); return; }
  const id = wornPet(), before = id ? petLevel(id) : 1;
  const a = awardPetXp(g.result, g.score, k);
  save();
  const name = id ? petShownName(id) : '', id0 = id, T = endText(k, g);
  const lines = [T.stats];
  if (a.xp > 0) lines.push(`${G.s.pets[id0] && G.s.pets[id0].name ? `<p class="who" data-noi18n>${escapeHtml(name)}</p>` : ''}<p>${g.result === 'fail' ? `+${a.xp} XP for your pet. ${T.half}` : g.result === 'perfect' ? `+${a.xp} XP for your pet: x2 for a perfect game!` : g.result === 'great' ? `+${a.xp} XP for your pet: x1.5 for a great score!` : `+${a.xp} XP for your pet.`}</p>`);
  else lines.push(`<p class="note">No XP for this game: ${id ? `you have had today's ${MINI.perDay} games with XP.` : 'wear a pet to earn XP.'}</p>`);
  if (a.levels > 0) lines.push(`<p>${ico('star')} Your pet reached level <b>${before + a.levels}</b>! +${a.levels} pet skill point${a.levels === 1 ? '' : 's'}.</p>`);
  if (g.result === 'done' || g.result === 'fail') lines.push(`<p class="note">Score ${fmt(MINIS[k].greatScore)} or more for x1.5 XP.</p>`);
  if (g.result !== 'perfect') lines.push(`<p class="note">${T.keep}</p>`);
  const btns = [{ text: 'Pet skills', onClick: () => togglePets(true) }, { text: 'Play again', hold: true, onClick: () => { if (!startMini(k)) holdForMiniGame(false); } }, { text: 'Done', alt: true, cancel: true, onClick: () => {} }];
  if (!(a.levels > 0)) btns.shift();
  if (g.result === 'great' || g.result === 'perfect') sfx.unlock(); else sfx.collect();
  choice(`<h3>${T[g.result]}</h3>${lines.join('')}`, btns, { first: true });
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
