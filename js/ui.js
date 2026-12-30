// DOM side: HUD, coop selector, tabs, store, rooster customiser, modals.
import {
  MAX_COOPS, MAX_FARMS, BUYABLE_FARMS, FARM_REWARDS, COIN_PACKS, ADS, COOP_UPG, HOUSE_UPG, SLOTS, ITEMS, THEMES, BRANCHES, SKILLS, ACHIEVEMENTS, STAT_TEXT, FARM_BONUS,
  farmName, farmStartCash, goldenValue, themeDef, itemOf, eggValue, priceText,
} from './data.js';
import {
  G, BUY_MODES, bulkCost, buyCoop, nextCoopCost, buyCoopUpgrade, buyHouseUpgrade, selectCoop, nextOpenCoop, coopFull, ownedCount,
  buyFarm, canBuyFarm, nextFarmCost, allFarmsOwned, farmCostAt, farmCoinsAt, equip, owns, claimDaily, dailyReward, resetSave, save, totalChickens,
  coopUpgradeCost, houseUpgradeCost, buySkill, skillState, skillLevels, statValue, adsLeftToday,
} from './state.js';
import { fmt, fmtTime } from './util.js';
import { drawRooster, ico } from './sprites.js';
import { loadBoard } from './leaderboard.js';
import { sfx, applyVolumes, unlockAudio } from './audio.js';
import { shop, onShopChange, priceOf, packOffer, adsEnabled, watchAd, buy as buyProduct, restorePurchases } from './shop.js';
import { buzz } from './native.js';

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
  const pct = allFarmsOwned() ? 100 : Math.min(100, (s.cash / cost) * 100);
  const key = [Math.floor(s.cash), s.coins, Math.floor(s.total), s.farms, pct.toFixed(1)].join('|');
  if (key !== lastHud) {
    lastHud = key;
    $('cash').textContent = fmt(s.cash);
    $('coins').textContent = fmt(s.coins);
    $('total').textContent = fmt(Math.floor(s.total));
    $('farmname').textContent = farmName(s.farms) + (s.farms ? ` (${s.farms + 1}/${MAX_FARMS})` : '');
    $('farmfill').style.width = pct + '%';
    $('farmpct').innerHTML = allFarmsOwned() ? 'All 100 farms owned!' : `Next farm ${ico('cash')} ${fmt(cost)}`;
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
      b.innerHTML = `+<small>${ico('cash')}${fmt(nextCoopCost())}</small>`;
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
    else { a.className = ''; txt.textContent = `Tap the house to hatch chickens. Tap a coop to collect eggs.`; }
  }
}

// ---------- panels ----------
const TITLES = { coops: 'Coops', house: 'Farmhouse', skills: 'Skill Tree', farms: 'Farms for Sale', daily: 'Daily Challenges', ranks: 'Top 100 Farmers', me: 'My Rooster', store: 'Store' };
const TAB_ICONS = { coops: 'coop', house: 'house', skills: 'skills', farms: 'farm', daily: 'daily', ranks: 'ranks', me: 'me' };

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
  const builders = { coops: panelCoops, house: panelHouse, skills: panelSkills, farms: panelFarms, daily: panelDaily, ranks: panelRanks, me: panelMe, store: panelStore };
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
      sendBtn.textContent = G.s.sel === i ? 'Chickens go here' : 'Send chickens here';
      sendBtn.classList.toggle('no', G.s.sel === i);
      COOP_UPG.forEach((u, k) => {
        const owned = c[u.id];
        const b = bulkCost((l) => coopUpgradeCost(u.id, i, l), owned, u.max, G.s.cash, buyMode);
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
      const b = bulkCost((l) => houseUpgradeCost(u, l), owned, u.max, G.s.cash, buyMode);
      btn.innerHTML = maxed ? (u.max === 1 ? `${ico('check')} Built` : 'MAX') : `Buy${b.n > 1 ? ' x' + b.n : ''}<small>${ico('cash')} ${fmt(b.total)}</small>`;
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
const FARM_ROWS = 12;   // how many upcoming farms are listed at once
function panelFarms() {
  const root = el('div');
  const card = el('div', 'farmcard');
  card.append(el('h3'), el('div', 'cur'), el('div', 'bar', '<i></i><em></em>'));
  const info = el('div', 'note');
  const list = el('div');
  root.append(card, info, el('div', 'branch', 'Farms for sale'), list);
  let built = -1;
  const ask = (j) => {
    const n = G.s.farms + j;
    if (j > 0) { toast('Buy the farm before it first.'); return; }
    if (!canBuyFarm()) { toast('You need more cash for a new farm.'); return; }
    confirmBox(`<h3>Buy ${farmName(n + 1)}?</h3><p>You start over on a fresh farm with one coop. Your skills, coins, cosmetics and daily streak stay.</p>` +
      `<p>Eggs will pay <b>x${(1 + FARM_BONUS).toFixed(2)}</b> more for each farm you own, you get <b>${farmCoinsAt(n)} ${ico('coin')}</b>, and you unlock <b>${itemOf(FARM_REWARDS[n].slot, FARM_REWARDS[n].id).name}</b>.</p>`,
      `Buy for ${ico('cash')} ${fmt(farmCostAt(n))}`, () => { buyFarm(); closeSheet(); });
  };
  const rebuild = () => {
    built = G.s.farms;
    list.innerHTML = '';
    if (allFarmsOwned()) { list.appendChild(el('div', 'note', 'You own all 100 farms and every farm reward. There is nothing left to buy. Enjoy your empire!')); return; }
    const last = Math.min(BUYABLE_FARMS, G.s.farms + FARM_ROWS);
    for (let n = G.s.farms, j = 0; n < last; n++, j++) {
      const row = el('div', 'row' + (j ? ' locked' : ''));
      const rw = FARM_REWARDS[n], item = itemOf(rw.slot, rw.id);
      if (rw.slot === 'theme') { const sw = el('div', 'swatch'); sw.style.background = `linear-gradient(${item.sky[0]} 0 28%, ${item.g1} 28% 70%, ${item.path} 70%)`; row.appendChild(sw); }
      else { row.appendChild(roosterCanvas({ ...G.s.look, [rw.slot]: rw.id }, 2, null, 24, 30)); row.lastChild.className = 'pv'; }
      row.appendChild(el('div', 'info', `<b>${farmName(n + 1)}</b><small>Farm ${n + 2} of ${MAX_FARMS} · eggs pay x${Math.pow(1 + FARM_BONUS, n + 1).toFixed(2)} in total</small><small>Unlocks <b>${item.name}</b> · ${farmCoinsAt(n)} ${ico('coin')} coins</small>`));
      const b = el('button', 'buy', `${j ? 'Locked' : 'Buy'}<small>${ico('cash')} ${fmt(farmCostAt(n))}</small>`);
      b.dataset.j = j;
      b.onclick = () => ask(j);
      row.appendChild(b);
      list.appendChild(row);
    }
    if (last < BUYABLE_FARMS) list.appendChild(el('div', 'note', `${BUYABLE_FARMS - last} more farms ahead, up to farm ${MAX_FARMS}.`));
  };
  const update = () => {
    const s = G.s, cost = nextFarmCost();
    if (built !== s.farms) rebuild();
    card.querySelector('h3').textContent = farmName(s.farms);
    card.querySelector('.cur').textContent = s.farms ? `Your farm ${s.farms + 1} of ${MAX_FARMS}. Eggs pay x${G.st.farmMult.toFixed(2)}.` : `Your first farm. There are ${MAX_FARMS} in all, and each one you buy unlocks a new look for your rooster.`;
    card.querySelector('.bar i').style.width = (allFarmsOwned() ? 100 : Math.min(100, (s.cash / cost) * 100)) + '%';
    card.querySelector('.bar em').innerHTML = allFarmsOwned() ? 'Complete' : `${ico('cash')} ${fmt(s.cash)} / ${fmt(cost)}`;
    const first = list.querySelector('button[data-j="0"]');
    if (first) first.classList.toggle('no', !canBuyFarm());
    list.querySelectorAll('button:not([data-j="0"])').forEach((b) => b.classList.add('no'));
    info.textContent = 'Buying a farm resets your cash, coops and farmhouse upgrades. Skills, coins, achievements and outfits stay, and every farm multiplies your egg cash.';
  };
  return { el: root, update };
}

// ---------- skill tree ----------
const effectText = (k, l) => {
  const parts = [];
  for (const [key, v] of Object.entries(k.add || {})) parts.push([key, v * l]);
  return parts.length ? 'Now: ' + parts.map(([key, v]) => {
    if (['value', 'tap', 'start', 'offline', 'daily'].includes(key)) return `+${Math.round(v * 100)}%`;
    if (key === 'nest') return `+${Math.round(v * 100)}% storage`;
    if (['gold', 'jackpot'].includes(key)) return `+${(v * 100).toFixed(1)}%`;
    if (['twin', 'crow'].includes(key)) return `+${Math.round(v * 100)}%`;
    if (['discount', 'coopdisc', 'farmdisc'].includes(key)) return `-${Math.round(v * 100)}%`;
    if (key === 'farmb') return `+${Math.round(v * 100)}% per farm`;
    return `+${v}`;
  }).join(', ') : `Now: -${Math.round((1 - Math.pow(Object.values(k.mul)[0], l)) * 100)}%`;
};
function panelSkills() {
  const root = el('div');
  const head = el('div', 'note');
  root.appendChild(head);
  const rows = [];
  BRANCHES.forEach((br) => {
    root.appendChild(el('div', 'branch', `${br.name}<span class="bdesc"> · ${br.desc}</span>`));
    SKILLS.filter((k) => k.b === br.id).forEach((k) => {
      const row = el('div', 'row skill');
      row.innerHTML = `<div class="info"><b class="nm"></b><small class="ds"></small><small class="ef"></small><small class="rq"></small></div>`;
      const btn = el('button', 'buy coin', '');
      row.appendChild(btn);
      btn.onclick = () => { if (buySkill(k.id)) { sfx.buy(); save(); update(); } };
      rows.push(() => {
        const st = skillState(k.id);
        row.classList.toggle('locked', !st.unlocked);
        row.classList.toggle('sub', !!st.need);
        row.querySelector('.nm').innerHTML = `${k.name}<span class="lvl"> ${st.l}/${k.max}</span>`;
        row.querySelector('.ds').textContent = k.desc;
        row.querySelector('.ef').textContent = st.l ? effectText(k, st.l) : '';
        row.querySelector('.rq').textContent = st.unlocked ? '' : `Needs ${SKILLS.find((x) => x.id === st.need.id).name} level ${st.need.lvl}`;
        btn.innerHTML = st.maxed ? 'MAX' : `Learn<small>${ico('coin')} ${fmt(st.cost)}</small>`;
        btn.classList.toggle('no', st.maxed || !st.unlocked || G.s.coins < st.cost);
      });
      root.appendChild(row);
    });
  });
  const update = () => {
    head.innerHTML = `You have <b>${fmt(G.s.coins)}</b> ${ico('coin')}. Skills stay when you buy a new farm. Earn coins from golden eggs, daily challenges, achievements and new farms. ${skillLevels()} levels learned.`;
    rows.forEach((f) => f());
  };
  return { el: root, update };
}

// ---------- store (in-app purchases for cosmetics) ----------
let storeSlot = 'coins';
let storeFocus = null;
function focusStoreItem() {
  if (!storeFocus) return;
  const row = document.querySelector(`#sheetbody [data-item="${storeFocus}"]`);
  storeFocus = null;
  if (row) { row.scrollIntoView({ block: 'center' }); row.classList.add('flash'); }
}
// The Store opens from the green plus next to the coins, or when you tap a purchasable item you do not own yet.
export function openStore(slotId, itemId) {
  storeSlot = slotId || 'coins';
  storeFocus = itemId ? `${slotId}:${itemId}` : null;
  if (current) closeSheet();
  openTab('store');
}
function storeRow(slotId, it, refresh) {
  const row = el('div', 'row');
  row.dataset.item = `${slotId}:${it.id}`;
  if (slotId === 'theme') {
    const sw = el('div', 'swatch');
    sw.style.background = `linear-gradient(${it.sky[0]} 0 28%, ${it.g1} 28% 70%, ${it.path} 70%)`;
    row.appendChild(sw);
  } else {
    row.appendChild(roosterCanvas({ ...G.s.look, [slotId]: it.id }, 2, null, 24, 30));
    row.lastChild.className = 'pv';
  }
  row.appendChild(el('div', 'info', `<b>${it.name}</b><small class="st"></small>`));
  const btn = el('button', 'buy', '');
  row.appendChild(btn);
  btn.onclick = async () => {
    if (owns(slotId, it.id)) { equip(slotId, it.id); sfx.cluck(); save(); refresh(); return; }
    if (!shop.available) { toast('Purchases are available in the Android app.'); return; }
    const r = await buyProduct(it);
    if (r.ok) { equip(slotId, it.id); sfx.unlock(); toast(`${it.name} is yours!`); save(); refresh(); }
    else if (r.message) toast(r.message);
  };
  return { row, btn, st: row.querySelector('.st') };
}
function packRow(pack, refresh) {
  const row = el('div', 'row');
  row.appendChild(el('div', 'ic', ico('coin')));
  const info = el('div', 'info', `<b>${fmt(pack.coins)} skill coins${pack.bonus ? ` <span class="bonus">+${pack.bonus}% bonus</span>` : ''}</b><small class="offer"></small>`);
  row.appendChild(info);
  const btn = el('button', 'buy coin', '');
  row.appendChild(btn);
  btn.onclick = async () => {
    if (!shop.available) { toast('Purchases are available in the Android app.'); return; }
    const offer = packOffer(pack);
    const r = await buyProduct({ id: offer.id });
    if (r.ok) { sfx.unlock(); toast(`+${fmt(pack.coins)} skill coins!`); save(); refresh(); }
    else if (r.message) toast(r.message);
  };
  return { row, btn, offer: info.querySelector('.offer') };
}
function adRow(refresh) {
  const row = el('div', 'row');
  row.appendChild(el('div', 'ic', ico('coin')));
  const info = el('div', 'info', `<b>Watch an ad for ${ADS.coins} skill coins</b><small class="adnote"></small>`);
  row.appendChild(info);
  const btn = el('button', 'buy coin', '');
  row.appendChild(btn);
  btn.onclick = async () => {
    const r = await watchAd();
    if (r.ok) { sfx.golden(); toast(`+${r.coins} skill coins!`); save(); refresh(); }
    else if (r.message) toast(r.message);
  };
  const update = () => {
    const left = adsLeftToday();
    info.querySelector('.adnote').textContent = !adsEnabled() ? 'Ads are available in the Android app.' : left > 0 ? `Only plays when you tap. ${left} left today.` : 'That is all the ads for today.';
    btn.className = 'buy coin' + (!adsEnabled() || left <= 0 || shop.adBusy ? ' no' : '');
    btn.innerHTML = `Watch<small>+${ADS.coins} ${ico('coin')}</small>`;
  };
  return { row, update };
}
function panelStore() {
  const root = el('div');
  const intro = el('div', 'note');
  const tabs = el('div', 'opts');
  const list = el('div');
  const foot = el('div', 'note');
  root.append(intro, tabs, list, foot);
  const restore = el('button', 'chip', 'Restore purchases');
  restore.onclick = async () => { const r = await restorePurchases(); if (r.message) toast(r.message); draw(); };
  root.appendChild(restore);
  let rows = [], packs = [], adUpdate = null;
  const draw = () => {
    list.innerHTML = ''; tabs.innerHTML = ''; rows = []; packs = []; adUpdate = null;
    [{ id: 'coins', label: 'Coins' }, ...SLOTS].forEach((sl) => {
      const b = el('button', 'chip' + (sl.id === storeSlot ? ' on' : ''), sl.label);
      b.onclick = () => { storeSlot = sl.id; draw(); };
      tabs.appendChild(b);
    });
    if (storeSlot === 'coins') {
      list.appendChild(el('div', 'branch', 'Free skill coins'));
      const ad = adRow(draw); adUpdate = ad.update; list.appendChild(ad.row);
      list.appendChild(el('div', 'branch', 'Skill coin packs'));
      COIN_PACKS.forEach((p) => { const r = packRow(p, draw); packs.push({ p, ...r }); list.appendChild(r.row); });
    } else {
      ITEMS[storeSlot].filter((it) => it.src === 'iap').forEach((it) => {
        const r = storeRow(storeSlot, it, () => { draw(); });
        rows.push({ it, ...r });
        list.appendChild(r.row);
      });
    }
    update();
  };
  const update = () => {
    intro.innerHTML = storeSlot === 'coins'
      ? `You have <b>${fmt(G.s.coins)}</b> ${ico('coin')}. Skill coins buy permanent skills in the Skills tab. You can also earn them for free from golden eggs, daily challenges, achievements and new farms.`
      : 'Outfits and farm themes for your rooster. They only change looks and never change how the game plays. Many more can be earned for free with achievements (Me tab).';
    foot.textContent = shop.available ? 'Purchases go through Google Play. Tap Restore purchases on a new phone.' : 'Purchases are available in the Android app. You can look at everything here.';
    if (adUpdate) adUpdate();
    packs.forEach(({ p, btn, offer }) => {
      const o = packOffer(p);
      btn.className = 'buy coin' + (!shop.available ? ' no' : '');
      btn.innerHTML = `Buy<small>${priceOf({ id: o.id, price: o.price })}</small>`;
      offer.textContent = o.discounted ? `First purchase 10% off (normally ${priceOf({ id: p.id, price: p.price })})` : 'Spend them in the Skills tab';
    });
    rows.forEach(({ it, row, btn, st }) => {
      const own = owns(storeSlot, it.id), on = G.s.look[storeSlot] === it.id;
      row.classList.toggle('equipped', on);
      st.textContent = own ? (on ? 'Equipped' : 'Owned') : 'In-app purchase';
      btn.className = 'buy' + (on ? ' on' : own ? ' owned' : ' coin') + (!own && !shop.available ? ' no' : '');
      btn.innerHTML = on ? 'Wearing' : own ? 'Equip' : `Buy<small>${priceOf(it)}</small>`;
    });
  };
  onShopChange(update);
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
      btn.innerHTML = tk.claimed ? `${ico('check')} Done` : `Claim<small>${ico('coin')} ${dailyReward(tk)}</small>`;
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
    const lockedWrap = el('div', 'opts');
    lockedWrap.hidden = true;
    const btns = [];
    let lockedCount = 0;
    ITEMS[sl.id].forEach((it) => {
      const own = owns(sl.id, it.id);
      if (!own && first) return;
      const how = it.src === 'iap' ? priceText(it.price) : it.src === 'farm' ? `Farm ${it.farm + 1}` : 'Achievement';
      const b = el('button', 'chip' + (own ? '' : ' locked'), own ? it.name : `${it.name}<small>${how}</small>`);
      if (own) {
        b.onclick = () => { equip(sl.id, it.id); btns.forEach((x) => x.b.classList.toggle('on', G.s.look[sl.id] === x.it.id)); redraw(); save(); };
        b.classList.toggle('on', G.s.look[sl.id] === it.id);
        btns.push({ b, it });
      } else if (it.src === 'iap') b.onclick = () => openStore(sl.id, it.id);
      else if (it.src === 'farm') b.onclick = () => toast(`Buy farm ${it.farm + 1} (the ${farmName(it.farm)}) to unlock ${it.name}.`);
      else b.onclick = () => { const a = ACHIEVEMENTS.find((x) => x.id === it.ach); toast(`Achievement: ${a.name}. ${achText(a)}.`); };
      if (own) wrap.appendChild(b); else { lockedWrap.appendChild(b); lockedCount++; }
    });
    root.appendChild(wrap);
    if (lockedCount) {
      const more = el('button', 'chip more', `Show ${lockedCount} locked`);
      more.onclick = () => { lockedWrap.hidden = !lockedWrap.hidden; more.textContent = lockedWrap.hidden ? `Show ${lockedCount} locked` : 'Hide locked'; };
      root.append(more, lockedWrap);
    }
  });
  if (first) root.appendChild(el('div', 'note', 'Win more outfits with achievements, or find them in the Store (the green plus at the top).'));
  else root.appendChild(el('div', 'note', 'Faded items are not yours yet. Tap one to see how to get it.'));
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
  if (b) b.innerHTML = ico(G.s.settings.muted ? 'muted' : 'sound');
}
export function toggleMute() {
  unlockAudio();
  G.s.settings.muted = !G.s.settings.muted;
  applyVolumes(); updateMuteButton(); save();
}
export function openSettings() {
  const card = $('modalcard');
  card.innerHTML = '<h3>Settings</h3>';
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
  const label = () => { mute.textContent = st.muted ? 'Sound is muted (tap to unmute)' : 'Mute all sound'; };
  mute.onclick = () => { toggleMute(); label(); };
  label();
  const fs = el('button', 'chip', fsEl() ? 'Exit fullscreen' : 'Fullscreen mode');
  fs.onclick = () => { toggleFullscreen(); setTimeout(() => { fs.textContent = fsEl() ? 'Exit fullscreen' : 'Fullscreen mode'; }, 300); };
  // vibration: only in the Android app (phones' browsers mostly ignore it)
  const vib = el('button', 'chip', '');
  const vibLabel = () => { vib.textContent = `Vibration: ${st.haptics ? 'on' : 'off'}`; };
  vib.onclick = () => { st.haptics = !st.haptics; vibLabel(); buzz('medium'); save(); };
  vibLabel();
  card.append(mute, vib, fs);
  if (!fullscreenSupported()) card.appendChild(el('div', 'note', 'On iPhone, fullscreen works by adding the game to your home screen (Share → Add to Home Screen).'));
  const close = el('button', 'big', 'Close');
  close.onclick = () => { $('modal').hidden = true; save(); };
  card.appendChild(close);
  $('modal').hidden = false;
}

export const achText = (a) => STAT_TEXT[a.stat].replace('{n}', fmt(a.goal)).replace('{s}', a.goal === 1 ? '' : 's');
const rewardText = (r) => (r.coins ? `${r.coins} skill coins` : itemOf(r.slot, r.id).name);
function panelAchievements() {
  const root = el('div');
  const head = el('div', 'note');
  root.appendChild(head);
  const rows = [];
  ACHIEVEMENTS.forEach((a) => {
    const row = el('div', 'row task');
    if (a.reward.slot) {
      row.appendChild(a.reward.slot === 'theme' ? el('div', 'swatch') : roosterCanvas({ ...G.s.look, [a.reward.slot]: a.reward.id }, 2, null, 24, 30));
      if (a.reward.slot !== 'theme') row.lastChild.className = 'pv';
      else { const t = itemOf('theme', a.reward.id); row.lastChild.style.background = `linear-gradient(${t.sky[0]} 0 28%, ${t.g1} 28% 70%, ${t.path} 70%)`; }
    } else row.appendChild(el('div', 'ic', ico('coin')));
    row.appendChild(el('div', 'info', `<b></b><small class="ds"></small><div class="bar"><i></i><em></em></div>`));
    row.querySelector('b').textContent = a.name;
    row.querySelector('.ds').textContent = `${achText(a)}. Reward: ${rewardText(a.reward)}`;
    const tag = el('div', 'tag', '');
    row.appendChild(tag);
    rows.push(() => {
      const v = Math.min(a.goal, statValue(a.stat)), done = !!G.s.ach[a.id];
      row.classList.toggle('done', done);
      row.querySelector('i').style.width = (v / a.goal) * 100 + '%';
      row.querySelector('em').textContent = `${fmt(Math.floor(v))} / ${fmt(a.goal)}`;
      tag.innerHTML = done ? `${ico('check')} Done` : '';
    });
    root.appendChild(row);
  });
  const update = () => { head.textContent = `${Object.keys(G.s.ach).length} of ${ACHIEVEMENTS.length} achievements earned. Rewards unlock by themselves.`; rows.forEach((f) => f()); };
  return { el: root, update };
}
let meView = 'wear';
function panelMe() {
  const root = el('div');
  const seg = el('div', 'seg');
  const body = el('div');
  root.append(seg, body);
  let sub = null;
  const show = (v) => {
    meView = v;
    seg.innerHTML = '';
    [['wear', 'Wardrobe'], ['ach', 'Achievements']].forEach(([id, name]) => {
      const b = el('button', id === v ? 'on' : '', name);
      b.onclick = () => show(id);
      seg.appendChild(b);
    });
    body.innerHTML = '';
    sub = v === 'ach' ? panelAchievements() : panelWardrobe();
    body.appendChild(sub.el);
    if (sub.update) sub.update();
  };
  show(meView);
  return { el: root, update: () => { if (sub && sub.update) sub.update(); } };
}
function panelWardrobe() {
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
