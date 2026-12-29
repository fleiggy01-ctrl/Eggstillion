// DOM side: HUD, coop selector, tabs, store, rooster customiser, modals.
import {
  MAX_COOPS, COOP_UPG, HOUSE_UPG, SLOTS, ITEMS, THEMES, GOLDEN_CHANCE, FARM_BONUS,
  coopUpgCost, houseUpgCost, farmCost, farmName, farmCoins, farmStartCash, goldenValue, themeDef, eggValue,
} from './data.js';
import {
  G, BUY_MODES, bulkCost, buyCoop, nextCoopCost, buyCoopUpgrade, buyHouseUpgrade, selectCoop, nextOpenCoop, coopFull, ownedCount,
  buyFarm, canBuyFarm, nextFarmCost, buyItem, equip, owns, claimDaily, dailyReward, resetSave, save, totalChickens,
} from './state.js';
import { fmt, fmtTime } from './util.js';
import { drawRooster, ico } from './sprites.js';
import { loadBoard } from './leaderboard.js';
import { sfx, applyVolumes, unlockAudio } from './audio.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

let buyMode = 1;
let current = null;   // { tab, panel }
let tickHandle = 0;

// ---------- toasts / modal ----------
export function toast(msg) {
  const t = el('div', 'toast');
  t.textContent = msg;
  $('toasts').appendChild(t);
  while ($('toasts').children.length > 3) $('toasts').firstChild.remove();
  setTimeout(() => t.remove(), 2600);
}
export function modal(html, buttonText = 'OK', onClose) {
  const card = $('modalcard');
  card.innerHTML = html;
  const b = el('button', 'big', buttonText);
  b.onclick = () => { $('modal').hidden = true; if (onClose) onClose(); };
  card.appendChild(b);
  $('modal').hidden = false;
}
export function confirmBox(html, okText, onOk) {
  const card = $('modalcard');
  card.innerHTML = html;
  const ok = el('button', 'big', okText);
  ok.onclick = () => { $('modal').hidden = true; onOk(); };
  const no = el('button', 'chip', 'Cancel');
  no.onclick = () => { $('modal').hidden = true; };
  card.append(ok, no);
  $('modal').hidden = false;
}

// ---------- coops: ask before building ----------
export function askBuyCoop() {
  const n = ownedCount();
  if (n >= MAX_COOPS) { toast('All six coops are built!'); return; }
  const cost = nextCoopCost();
  confirmBox(`<h3>${ico('coop')} Build Coop ${n + 1}?</h3><p>Costs <b>${ico('cash')} ${fmt(cost)}</b>. Eggs from this coop are worth ${eggValue(n)}x the first coop's.</p>`,
    G.s.cash >= cost ? 'Build it' : `Need ${ico('cash')} ${fmt(cost)}`, () => {
      if (buyCoop()) sfx.buy(); else toast('Not enough cash yet');
    });
}

// ---------- rooster preview ----------
export function roosterCanvas(look, scale, bgColor, w = 24, h = 30, o = {}) {
  const cv = el('canvas');
  cv.width = w * scale; cv.height = h * scale;
  const c = cv.getContext('2d');
  c.imageSmoothingEnabled = false;
  if (bgColor) { c.fillStyle = bgColor; c.fillRect(0, 0, cv.width, cv.height); }
  c.scale(scale, scale);
  drawRooster(c, look, (w - 24) / 2 + (o.dx || 0), (h - 30) / 2 + (o.dy || 0), { t: 0, facing: 1 });
  return cv;
}

// ---------- HUD, coop selector and alert ----------
let lastHud = '', lastBar = '';
export function updateHud() {
  const s = G.s, st = G.st;
  const cost = nextFarmCost();
  const pct = Math.min(100, (s.cash / cost) * 100);
  const key = [Math.floor(s.cash), s.coins, Math.floor(s.total), s.farms, pct.toFixed(1)].join('|');
  if (key !== lastHud) {
    lastHud = key;
    $('cash').textContent = fmt(s.cash);
    $('coins').textContent = fmt(s.coins);
    $('total').textContent = fmt(Math.floor(s.total));
    $('farmname').textContent = farmName(s.farms) + (s.farms ? ` (farm ${s.farms + 1})` : '');
    $('farmfill').style.width = pct + '%';
    $('farmpct').innerHTML = `Next farm ${ico('cash')} ${fmt(cost)}`;
  }
  // coop chips and the alert banner
  const n = ownedCount();
  const nests = s.coops.map((c, i) => (c.own ? `${c.chickens}/${st.coop[i].cap}/${Math.floor(c.eggs) >= st.coop[i].eggCap ? 1 : 0}` : '')).join(',');
  const bk = [s.sel, n, nests, s.cash >= nextCoopCost() ? 1 : 0, st.autoCollect ? 1 : 0].join('|');
  if (bk === lastBar) return;
  lastBar = bk;
  const bar = $('coopbar');
  bar.innerHTML = '';
  s.coops.forEach((c, i) => {
    const b = el('button', '');
    if (c.own) {
      const full = coopFull(i);
      b.className = (s.sel === i ? 'sel ' : '') + (full ? 'full' : '');
      b.innerHTML = `${i + 1}<small>${full ? 'FULL' : `${c.chickens}/${st.coop[i].cap}`}</small>`;
      b.onclick = () => { unlockAudio(); selectCoop(i); sfx.cluck(); lastBar = ''; };
    } else if (i === n) {
      b.className = 'next';
      b.innerHTML = `＋<small>${ico('cash')}${fmt(nextCoopCost())}</small>`;
      b.onclick = () => { unlockAudio(); askBuyCoop(); };
    } else {
      b.className = 'locked';
      b.innerHTML = `–<small>&nbsp;</small>`;
      b.onclick = () => toast(`Build Coop ${n + 1} first.`);
    }
    b.setAttribute('aria-label', c.own ? `Send chickens to coop ${i + 1}` : `Coop ${i + 1}`);
    bar.appendChild(b);
  });
  const a = $('alert'), txt = $('alerttext');
  a.querySelectorAll('button').forEach((x) => x.remove());
  const sel = s.sel;
  if (coopFull(sel)) {
    const nx = nextOpenCoop(sel);
    a.className = 'warn';
    if (nx >= 0) {
      txt.textContent = `Coop ${sel + 1} is full! Send chickens to Coop ${nx + 1}?`;
      const b = el('button', '', `Send to ${nx + 1}`);
      b.onclick = () => { unlockAudio(); selectCoop(nx); sfx.cluck(); lastBar = ''; };
      a.appendChild(b);
    } else {
      txt.textContent = `All your coops are full! Upgrade space${n < MAX_COOPS ? ' or build the next coop' : ''}.`;
      const b = el('button', '', n < MAX_COOPS ? 'Build' : 'Upgrade');
      b.onclick = () => { if (n < MAX_COOPS) askBuyCoop(); else openTab('coops'); };
      a.appendChild(b);
    }
  } else {
    const full = s.coops.findIndex((c, i) => c.own && Math.floor(c.eggs) >= st.coop[i].eggCap);
    if (full >= 0 && !st.autoCollect) { a.className = 'warn'; txt.textContent = `Nests in Coop ${full + 1} are full. Tap it to collect eggs!`; }
    else { a.className = ''; txt.textContent = `Tap the house to hatch chickens for Coop ${sel + 1}. Tap a coop to collect eggs.`; }
  }
}

// ---------- panels ----------
const TITLES = { coops: 'Coops', house: 'Farmhouse', farms: 'Farms for Sale', daily: 'Daily Challenges', ranks: 'Top 100 Farmers', me: 'My Rooster', store: 'Store' };
const TAB_ICONS = { coops: 'coop', house: 'house', farms: 'farm', daily: 'daily', ranks: 'ranks', me: 'me' };

export function initTabs() {
  document.querySelectorAll('#tabs button').forEach((b) => { b.onclick = () => openTab(b.dataset.tab); b.querySelector('span').innerHTML = ico(TAB_ICONS[b.dataset.tab]); });
  document.querySelectorAll('[data-ico]').forEach((e) => { e.innerHTML = ico(e.dataset.ico); });
  $('sheetclose').onclick = closeSheet;
}
export function closeSheet() {
  $('sheet').hidden = true;
  current = null;
  clearInterval(tickHandle);
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.remove('on'));
}
export function openTab(tab) {
  if (current && current.tab === tab) { closeSheet(); return; }
  const builders = { coops: panelCoops, house: panelHouse, farms: panelFarms, daily: panelDaily, ranks: panelRanks, me: panelMe, store: panelStore };
  const panel = builders[tab]();
  current = { tab, panel };
  $('sheettitle').textContent = TITLES[tab];
  const body = $('sheetbody');
  body.innerHTML = '';
  body.appendChild(panel.el);
  body.scrollTop = 0;
  $('sheet').hidden = false;
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  if (tab === 'store') focusStoreItem();
  clearInterval(tickHandle);
  if (panel.update) { panel.update(); tickHandle = setInterval(panel.update, 250); }
}

function buyModeBar(onChange) {
  const bar = el('div', 'seg');
  const btns = BUY_MODES.map((m) => {
    const b = el('button', m === buyMode ? 'on' : '', m === 'max' ? 'Max' : 'x' + m);
    b.onclick = () => { buyMode = m; btns.forEach((x, i) => x.classList.toggle('on', BUY_MODES[i] === m)); onChange(); };
    bar.appendChild(b);
    return b;
  });
  return bar;
}

function panelCoops() {
  const root = el('div');
  const rows = [];
  root.appendChild(buyModeBar(() => update()));
  root.appendChild(el('div', 'note', 'Each coop you build costs more than the last, and so do its upgrades. Later coops lay more valuable eggs. Pick where new chickens walk with the numbers under the farm.'));
  for (let i = 0; i < MAX_COOPS; i++) {
    const row = el('div', 'row coop');
    row.innerHTML = `<div class="ic">${ico('coop')}</div><div class="info"><b class="t"></b><small class="a"></small><small class="b"></small></div>`;
    const sendBtn = el('button', 'buy alt', '');
    const btns = el('div', 'btns');
    const bs = COOP_UPG.map((u) => {
      const b = el('button', 'buy', '');
      b.onclick = () => { if (buyCoopUpgrade(i, u.id, buyMode)) { sfx.buy(); update(); } };
      btns.appendChild(b);
      return b;
    });
    const buyNew = el('button', 'buy', '');
    buyNew.onclick = () => { if (i === ownedCount()) askBuyCoop(); };
    row.append(sendBtn, btns, buyNew);
    sendBtn.onclick = () => { if (selectCoop(i)) { sfx.cluck(); toast(`New chickens go to Coop ${i + 1}`); update(); } };
    rows.push(() => {
      const c = G.s.coops[i], q = G.st.coop[i], n = ownedCount();
      row.classList.toggle('locked', !c.own && i !== n);
      row.querySelector('.t').textContent = `Coop ${i + 1}`;
      sendBtn.hidden = !c.own; btns.hidden = !c.own; buyNew.hidden = c.own || i !== n;
      if (!c.own) {
        row.querySelector('.a').textContent = i === n ? `Eggs worth ${eggValue(i)}x the first coop's.` : 'Build the coop before it first.';
        row.querySelector('.b').textContent = '';
        buyNew.innerHTML = `Build<small>${ico('cash')} ${fmt(nextCoopCost())}</small>`;
        buyNew.classList.toggle('no', G.s.cash < nextCoopCost());
        return;
      }
      row.querySelector('.a').innerHTML = `${ico('hen')} ${c.chickens}/${q.cap} chickens · ${ico('egg')} ${Math.floor(c.eggs)}/${q.eggCap} in nests`;
      row.querySelector('.b').innerHTML = `${q.eggRate.toFixed(2)} eggs/s · ${ico('cash')} ${fmt(q.value)} each · ${fmt(q.cashRate)}/s`;
      sendBtn.textContent = G.s.sel === i ? '✔ Chickens go here' : 'Send chickens here';
      sendBtn.classList.toggle('no', G.s.sel === i);
      COOP_UPG.forEach((u, k) => {
        const owned = c[u.id];
        const b = bulkCost((l) => coopUpgCost(u.id, i, l), owned, u.max, G.s.cash, buyMode);
        const maxed = owned >= u.max;
        bs[k].innerHTML = maxed ? `${u.name}<small>MAX</small>` : `${u.name} Lv${owned}${b.n > 1 ? ' x' + b.n : ''}<small>${u.desc} · ${ico('cash')} ${fmt(b.total)}</small>`;
        bs[k].classList.toggle('no', maxed || b.total > G.s.cash);
      });
    });
    root.appendChild(row);
  }
  const update = () => rows.forEach((f) => f());
  return { el: root, update };
}

function panelHouse() {
  const root = el('div');
  const rows = [];
  const effect = (id) => {
    const st = G.st, s = G.s;
    switch (id) {
      case 'batch': return `${st.batch} chicken${st.batch > 1 ? 's' : ''} per hatch`;
      case 'hatch': return `One hatch every ${st.hatchTime.toFixed(2)}s`;
      case 'market': return `x${st.valueMult.toFixed(2)} cash per egg`;
      case 'autohatch': return s.hu.autohatch ? 'Active' : 'Not built';
      case 'autocollect': return s.hu.autocollect ? 'Active' : 'Not built';
      case 'collector': return s.hu.autocollect ? `Collects every ${st.collectEvery.toFixed(1)}s` : 'Needs the Egg Collector';
      default: return '';
    }
  };
  const icons = { batch: ico('hen'), hatch: ico('egg'), market: ico('cash'), autohatch: ico('coop'), autocollect: ico('egg'), collector: ico('daily') };
  root.appendChild(buyModeBar(() => update()));
  const mk = (u) => {
    const row = el('div', 'row');
    row.innerHTML = `<div class="ic">${icons[u.id]}</div><div class="info"><b>${u.name}<span class="lvl"></span></b><small>${u.desc}</small><small class="eff"></small></div>`;
    const btn = el('button', 'buy', '');
    row.appendChild(btn);
    btn.onclick = () => { if (buyHouseUpgrade(u.id, buyMode)) { sfx.buy(); update(); } };
    rows.push(() => {
      const owned = G.s.hu[u.id] || 0, maxed = owned >= u.max;
      row.querySelector('.lvl').textContent = u.max === 1 ? '' : ` Lv ${owned}`;
      row.querySelector('.eff').textContent = effect(u.id);
      const b = bulkCost((l) => houseUpgCost(u, l), owned, u.max, G.s.cash, buyMode);
      btn.innerHTML = maxed ? (u.max === 1 ? 'Built ✔' : 'MAX') : `Buy${b.n > 1 ? ' x' + b.n : ''}<small>${ico('cash')} ${fmt(b.total)}</small>`;
      btn.classList.toggle('no', maxed || b.total > G.s.cash);
    });
    return row;
  };
  root.appendChild(el('div', 'branch', 'Hatching'));
  HOUSE_UPG.filter((u) => u.kind === 'hatch').forEach((u) => root.appendChild(mk(u)));
  root.appendChild(el('div', 'branch', 'Selling'));
  HOUSE_UPG.filter((u) => u.kind === 'market').forEach((u) => root.appendChild(mk(u)));
  root.appendChild(el('div', 'branch', 'Automation'));
  HOUSE_UPG.filter((u) => u.kind === 'auto').forEach((u) => root.appendChild(mk(u)));
  const update = () => rows.forEach((f) => f());
  return { el: root, update };
}

function farmThumb(k) {
  const th = THEMES[k % THEMES.length];
  const cv = el('canvas', 'pv');
  cv.width = 24; cv.height = 26;
  const c = cv.getContext('2d');
  c.imageSmoothingEnabled = false;
  c.fillStyle = th.sky[0]; c.fillRect(0, 0, 24, 8);
  c.fillStyle = th.g1; c.fillRect(0, 8, 24, 18);
  c.fillStyle = th.path; c.fillRect(10, 16, 4, 10);
  c.fillStyle = th.wall; c.fillRect(5, 11, 14, 8);
  c.fillStyle = th.roof; c.fillRect(3, 8, 18, 3); c.fillRect(6, 6, 12, 2);
  c.fillStyle = '#4a2a18'; c.fillRect(10, 14, 4, 5);
  c.fillStyle = th.tree; c.fillRect(0, 14, 3, 5); c.fillRect(21, 14, 3, 5);
  return cv;
}
function panelFarms() {
  const root = el('div');
  const card = el('div', 'farmcard');
  card.append(el('h3'), el('div', 'cur'), el('div', 'bar', '<i></i><em></em>'));
  const info = el('div', 'note');
  const list = el('div');
  root.append(card, info, el('div', 'branch', 'Farms for sale'), list);
  let built = -1;
  const ask = (j) => {
    const n = G.s.farms + j, cost = farmCost(n);
    if (j > 0) { toast('Buy the farm before it first.'); return; }
    if (!canBuyFarm()) { toast('You need more cash for a new farm.'); return; }
    confirmBox(`<h3>Buy ${farmName(n + 1)}?</h3><p>You start over on a fresh farm with one coop. Your coins, cosmetics and daily streak stay.</p>` +
      `<p>Eggs will pay <b>+${Math.round(FARM_BONUS * 100)}%</b> more for each farm you have, and you get <b>${farmCoins(n)} ${ico('coin')}</b>.</p>`,
      `Buy for ${ico('cash')} ${fmt(cost)}`, () => { buyFarm(); closeSheet(); });
  };
  const rebuild = () => {
    built = G.s.farms;
    list.innerHTML = '';
    for (let j = 0; j < 4; j++) {
      const n = G.s.farms + j;
      const row = el('div', 'row' + (j ? ' locked' : ''));
      row.appendChild(farmThumb(n + 1));
      row.appendChild(el('div', 'info', `<b>${farmName(n + 1)}</b><small>Eggs pay +${Math.round(FARM_BONUS * 100 * (n + 1))}% in total</small><small>${farmCoins(n)} ${ico('coin')} coins and ${ico('cash')} ${fmt(farmStartCash(n + 1))} to start</small>`));
      const b = el('button', 'buy', `${j ? 'Locked' : 'Buy'}<small>${ico('cash')} ${fmt(farmCost(n))}</small>`);
      b.dataset.j = j;
      b.onclick = () => ask(j);
      row.appendChild(b);
      list.appendChild(row);
    }
  };
  const update = () => {
    const s = G.s, cost = nextFarmCost();
    if (built !== s.farms) rebuild();
    card.querySelector('h3').textContent = farmName(s.farms);
    card.querySelector('.cur').textContent = s.farms ? `Your farm #${s.farms + 1}. Eggs pay +${Math.round(FARM_BONUS * 100 * s.farms)}%.` : 'Your first farm.';
    card.querySelector('.bar i').style.width = Math.min(100, (s.cash / cost) * 100) + '%';
    card.querySelector('.bar em').innerHTML = `${ico('cash')} ${fmt(s.cash)} / ${fmt(cost)}`;
    list.querySelector('button[data-j="0"]').classList.toggle('no', !canBuyFarm());
    list.querySelectorAll('button:not([data-j="0"])').forEach((b) => b.classList.add('no'));
    info.textContent = 'Buying a new farm resets your cash, coops and farmhouse upgrades. Your coins, rooster outfits and themes stay.';
  };
  return { el: root, update };
}

// ---------- store ----------
let storeSlot = 'hat';
let storeFocus = null;
function focusStoreItem() {
  if (!storeFocus) return;
  const row = document.querySelector(`#sheetbody [data-item="${storeFocus}"]`);
  storeFocus = null;
  if (row) { row.scrollIntoView({ block: 'center' }); row.classList.add('flash'); }
}
// The Store opens from the button in the top bar, or when you pick something you do not own yet.
export function openStore(slotId, itemId) {
  if (slotId) storeSlot = slotId;
  storeFocus = itemId ? `${slotId}:${itemId}` : null;
  if (current) closeSheet();
  openTab('store');
}
function itemRow(slotId, it, refresh) {
  const row = el('div', 'row');
  row.dataset.item = `${slotId}:${it.id}`;
  if (slotId === 'theme') {
    const sw = el('div', 'swatch');
    sw.style.background = `linear-gradient(${it.sky[0]} 0 28%, ${it.g1} 28% 70%, ${it.path} 70%)`;
    row.appendChild(sw);
  } else {
    row.appendChild(roosterCanvas({ ...G.s.look, [slotId]: it.id }, 2, null, 24, 30, { dy: 0 }));
    row.lastChild.className = 'pv';
  }
  const info = el('div', 'info', `<b>${it.name}</b><small class="st"></small>`);
  row.appendChild(info);
  const btn = el('button', 'buy', '');
  row.appendChild(btn);
  btn.onclick = () => {
    if (owns(slotId, it.id)) { equip(slotId, it.id); sfx.cluck(); save(); refresh(); return; }
    if (buyItem(slotId, it.id)) { equip(slotId, it.id); sfx.unlock(); toast(`${it.name} bought and equipped!`); save(); refresh(); }
    else toast(`Not enough coins. Golden eggs and daily challenges pay coins.`);
  };
  return { row, btn, st: info.querySelector('.st') };
}
function panelStore() {
  const root = el('div');
  const coins = el('div', 'note');
  root.appendChild(coins);
  const tabs = el('div', 'opts');
  root.appendChild(tabs);
  const list = el('div');
  root.appendChild(list);
  let rows = [];
  const draw = () => {
    list.innerHTML = '';
    rows = [];
    tabs.innerHTML = '';
    SLOTS.forEach((sl) => {
      const b = el('button', 'chip' + (sl.id === storeSlot ? ' on' : ''), sl.label);
      b.onclick = () => { storeSlot = sl.id; draw(); };
      tabs.appendChild(b);
    });
    ITEMS[storeSlot].forEach((it) => {
      const r = itemRow(storeSlot, it, () => { draw(); update(); });
      rows.push({ it, ...r });
      list.appendChild(r.row);
    });
    update();
  };
  const update = () => {
    coins.innerHTML = `You have ${fmt(G.s.coins)} ${ico('coin')}. Find golden eggs (${GOLDEN_CHANCE * 100}% of taps on a coop, worth ${goldenValue(G.s.farms)} ${ico('coin')}), complete daily challenges, and buy new farms to earn more.`;
    rows.forEach(({ it, row, btn, st }) => {
      const own = owns(storeSlot, it.id), on = G.s.look[storeSlot] === it.id;
      row.classList.toggle('equipped', on);
      st.textContent = own ? (on ? 'Equipped' : 'Owned') : `Costs ${it.cost} coins`;
      btn.className = 'buy' + (on ? ' on' : own ? ' owned' : ' coin') + (!own && G.s.coins < it.cost ? ' no' : '');
      btn.innerHTML = on ? 'Wearing' : own ? 'Equip' : `Buy<small>${ico('coin')} ${it.cost}</small>`;
    });
  };
  draw();
  return { el: root, update };
}

// ---------- daily / ranks ----------
function panelDaily() {
  const root = el('div');
  const head = el('div', 'note');
  root.appendChild(head);
  const rows = G.s.daily.tasks.map((t, i) => {
    const row = el('div', 'row task');
    row.innerHTML = `<div class="ic">${ico('daily')}</div><div class="info"><b></b><div class="bar"><i></i><em></em></div></div>`;
    const btn = el('button', 'buy coin', '');
    row.appendChild(btn);
    btn.onclick = () => { const r = claimDaily(i); if (r) { sfx.golden(); toast(`+${r} coins`); save(); update(); } };
    root.appendChild(row);
    return () => {
      const tk = G.s.daily.tasks[i];
      row.querySelector('b').textContent = tk.text;
      row.querySelector('i').style.width = (tk.prog / tk.target) * 100 + '%';
      row.querySelector('em').textContent = `${fmt(Math.floor(tk.prog))} / ${fmt(tk.target)}`;
      const done = tk.prog >= tk.target;
      btn.innerHTML = tk.claimed ? 'Done ✔' : `Claim<small>${ico('coin')} ${dailyReward(tk)}</small>`;
      btn.classList.toggle('no', tk.claimed || !done);
    };
  });
  const update = () => {
    const now = new Date(), end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    head.textContent = `New challenges in ${fmtTime((end - now) / 1000)}. Streak: ${G.s.daily.streak} day${G.s.daily.streak === 1 ? '' : 's'} (bonus coins on every claim).`;
    rows.forEach((f) => f());
  };
  return { el: root, update };
}

function panelRanks() {
  const root = el('div', '', '<div class="note">Loading…</div>');
  loadBoard(G.s, Date.now()).then((b) => {
    root.innerHTML = '';
    root.appendChild(el('div', 'note', `You are ranked #${b.rank} with ${fmt(Math.floor(G.s.total))} eggs collected.` +
      (b.simulated ? ' This board uses simulated rivals until an online server is configured.' : '')));
    const mkRow = (r) => el('div', 'rank' + (r.me ? ' me' : ''), `<span class="n">#${r.rank}</span><span class="nm"></span><b>${fmt(r.total)}</b>`);
    b.top.forEach((r) => { const row = mkRow(r); row.querySelector('.nm').textContent = r.name; root.appendChild(row); });
    if (b.rank > 100) { const row = mkRow({ ...b.me, rank: b.rank }); row.querySelector('.nm').textContent = b.me.name; root.appendChild(row); }
  });
  return { el: root };
}

// ---------- rooster customiser (Me tab) ----------
export function buildCustomiser({ first = false, onDone, doneText } = {}) {
  const root = el('div', 'creator');
  const prevWrap = el('div');
  prevWrap.style.alignSelf = 'center';
  root.appendChild(prevWrap);
  const redraw = () => {
    prevWrap.innerHTML = '';
    const th = themeDef(G.s.look.theme);
    const cv = roosterCanvas(G.s.look, 6, th.g1, 24, 27, { dy: -1 });
    cv.className = 'preview';
    prevWrap.appendChild(cv);
  };
  root.appendChild(el('label', '', 'Name'));
  const name = el('input');
  name.type = 'text'; name.maxLength = 16; name.value = G.s.name;
  name.oninput = () => { G.s.name = name.value.trim().slice(0, 16) || 'Rooster'; };
  root.appendChild(name);
  const slots = first ? SLOTS.filter((s) => s.id === 'feather') : SLOTS;
  slots.forEach((sl) => {
    const have = ITEMS[sl.id].filter((it) => owns(sl.id, it.id));
    root.appendChild(el('label', '', `${sl.label} (${have.length} of ${ITEMS[sl.id].length} owned)`));
    const wrap = el('div', 'opts');
    const btns = [];
    ITEMS[sl.id].forEach((it) => {
      const own = owns(sl.id, it.id);
      if (!own && first) return;
      const b = el('button', 'chip' + (own ? '' : ' locked'), own ? it.name : `${it.name}<small>${it.cost} coins</small>`);
      if (own) {
        b.onclick = () => { equip(sl.id, it.id); btns.forEach((x) => x.b.classList.toggle('on', G.s.look[sl.id] === x.it.id)); redraw(); save(); };
        b.classList.toggle('on', G.s.look[sl.id] === it.id);
        btns.push({ b, it });
      } else b.onclick = () => openStore(sl.id, it.id);
      wrap.appendChild(b);
    });
    root.appendChild(wrap);
  });
  if (first) root.appendChild(el('div', 'note', 'Earn coins from golden eggs and daily challenges, then spend them in the Store (the shop button at the top) on hats, costumes and farm themes.'));
  else root.appendChild(el('div', 'note', 'Faded items are not yours yet. Tap one to see it in the Store.'));
  if (onDone) {
    const d = el('button', 'big', doneText || 'Done');
    d.style.marginTop = '12px';
    d.onclick = () => { save(); onDone(); };
    root.appendChild(d);
  }
  redraw();
  return root;
}

export function buildIntro(onDone) {
  const scr = el('div', 'fullscreen');
  scr.appendChild(el('h2', '', 'Meet your rooster'));
  scr.appendChild(buildCustomiser({ first: true, doneText: 'Start farming!', onDone: () => { scr.remove(); onDone(); } }));
  $('app').appendChild(scr);
}

// ---------- settings ----------
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
export const fullscreenSupported = () => !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
export function toggleFullscreen() {
  const d = document, e = d.documentElement;
  if (!fullscreenSupported()) {
    toast('This browser has no fullscreen mode. On iPhone, use Share → Add to Home Screen for fullscreen play.');
    return;
  }
  try {
    const r = fsEl() ? (d.exitFullscreen || d.webkitExitFullscreen).call(d) : (e.requestFullscreen || e.webkitRequestFullscreen).call(e, { navigationUI: 'hide' });
    if (r && r.catch) r.catch(() => toast('Fullscreen was blocked by the browser.'));
  } catch (err) { toast('Fullscreen was blocked by the browser.'); }
}
export function updateMuteButton() {
  const b = $('mute');
  if (b) b.textContent = G.s.settings.muted ? '🔇' : '🔊';
}
export function toggleMute() {
  unlockAudio();
  G.s.settings.muted = !G.s.settings.muted;
  applyVolumes(); updateMuteButton(); save();
}
export function openSettings() {
  const card = $('modalcard');
  card.innerHTML = '<h3>⚙ Settings</h3>';
  const st = G.s.settings;
  const slider = (label, key) => {
    const row = el('div', 'setting', `<span>${label}</span>`);
    const inp = el('input');
    inp.type = 'range'; inp.min = 0; inp.max = 100; inp.value = Math.round(st[key] * 100);
    const out = el('output', '', inp.value + '%');
    inp.oninput = () => { unlockAudio(); st[key] = inp.value / 100; out.textContent = inp.value + '%'; applyVolumes(); };
    inp.onchange = save;
    row.append(inp, out);
    card.appendChild(row);
  };
  slider('Master', 'master'); slider('Music', 'music'); slider('Effects', 'sfx');
  const mute = el('button', 'chip', '');
  const label = () => { mute.textContent = st.muted ? '🔇 Sound is muted (tap to unmute)' : '🔊 Mute all sound'; };
  mute.onclick = () => { toggleMute(); label(); };
  label();
  const fs = el('button', 'chip', fsEl() ? '⤡ Exit fullscreen' : '⤢ Fullscreen mode');
  fs.onclick = () => { toggleFullscreen(); setTimeout(() => { fs.textContent = fsEl() ? '⤡ Exit fullscreen' : '⤢ Fullscreen mode'; }, 300); };
  card.append(mute, fs);
  if (!fullscreenSupported()) card.appendChild(el('div', 'note', 'On iPhone, fullscreen works by adding the game to your home screen (Share → Add to Home Screen).'));
  const close = el('button', 'big', 'Close');
  close.onclick = () => { $('modal').hidden = true; save(); };
  card.appendChild(close);
  $('modal').hidden = false;
}

function panelMe() {
  const root = el('div');
  root.appendChild(buildCustomiser());
  const s = G.s;
  root.appendChild(el('div', 'stats',
    `Eggs collected: ${fmt(Math.floor(s.total))} · Chickens hatched: ${fmt(s.hatched)} · Chickens now: ${fmt(totalChickens())}<br>` +
    `Coop taps: ${fmt(s.taps)} · Golden eggs: ${fmt(s.goldens)} · Farms bought: ${s.farms}<br>Playing on ${farmName(s.farms)}`));
  const set = el('button', 'chip', 'Sound & fullscreen settings');
  set.onclick = openSettings;
  root.appendChild(set);
  const danger = el('div', 'danger');
  danger.style.marginTop = '12px';
  danger.innerHTML = '<b>Reset game</b><div class="note">Deletes your save on this device, including coins and cosmetics.</div>';
  const rb = el('button', 'chip', 'Delete my save');
  rb.onclick = () => confirmBox('<h3>Delete everything?</h3><p>This cannot be undone.</p>', 'Yes, delete', () => { resetSave(); location.reload(); });
  danger.appendChild(rb);
  root.appendChild(danger);
  return { el: root };
}
