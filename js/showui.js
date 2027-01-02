// The County Show panel: a ribbon button at the right of the farm bar drops it down over the farm (like the Collective and
// Pets menus; only one is open at a time). It shows this week's theme and tasks, the season's tier bar, the free and Show Pass
// reward rows with claim buttons, the looks of the season and a clear (never pushy) Buy button that opens the Store.
// Rules live in state.js (showSync, showClaim...), numbers in data.js (SHOW).
import { SHOW, treatsPerSeason, SHOW_TASKS, SHOW_ITEMS, seasonOf, seasonEnd, showSetOf, showThemeOf, weekInSeason, showReward, showActive, itemOf, DEFAULT_LOOK, themeDef } from './data.js';
import { G, save, showTier, showClaim, showClaimAll, showClaimable, showSync, ownsPass, takeShowSummary, seenNow } from './state.js';
import { toast, modal, closeSheet, openStore, coHooks, petHooks, showHooks, roosterCanvas, inMiniGameNow } from './ui.js';
import { ico } from './sprites.js';
import { fmt, fmtTime } from './util.js';
import { t } from './i18n.js';
import { sfx, unlockAudio } from './audio.js';
import { buzz } from './native.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const daysLeft = (sec) => { const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600); return d ? `${d}d ${h}h` : fmtTime(sec); };
let open = false, touching = false, sig = '', trackLeft = -1;

// what a reward looks like in a track cell: small icons with numbers, and the look (if any) as a little rooster
function rewardHTML(r) {
  const out = [];
  if (r.coins) out.push(`${ico('coin')}${r.coins}`);
  if (r.cash) out.push(`${ico('cash')}${r.cash}m`);
  if (r.xp) out.push(`${ico('paw')}${r.xp}`);
  if (r.rush) out.push(`${ico('cash')}x3`);
  if (r.warp) out.push(`${ico('star')}+2h`);
  if (r.treats) out.push(`${ico('treat')}${r.treats}`);
  return out.map((x) => `<span>${x}</span>`).join('');
}
export const lookPreview = (slot, id, scale = 2) => {
  if (slot === 'theme') { const t = themeDef(id), d = el('div', 'swatch'); d.style.background = `linear-gradient(${t.sky[0]} 0 28%, ${t.g1} 28% 70%, ${t.path} 70%)`; return d; }
  const cv = roosterCanvas({ ...DEFAULT_LOOK, ...G.s.look, pet: 'none', [slot]: id }, scale, null, 24, 30);
  cv.className = 'pv'; return cv;
};
function rewardCell(track, tier, season, state) {
  const r = showReward(track, tier, season), sh = G.s.show;
  const claimed = (track === 'free' ? sh.claimedFree : sh.claimedPaid).includes(tier);
  const reached = tier <= showTier(), pass = ownsPass(season);
  const ready = reached && !claimed && (track === 'free' || pass);
  const cell = el('button', `tcell ${track}${claimed ? ' claimed' : ''}${ready ? ' ready' : ''}${!reached ? ' far' : ''}${track === 'paid' && !pass ? ' nopass' : ''}`);
  cell.type = 'button';
  cell.innerHTML = rewardHTML(r);
  if (r.item) cell.prepend(lookPreview(r.item[0], r.item[1], 1));
  if (claimed) cell.insertAdjacentHTML('beforeend', `<i class="tick">${ico('check')}</i>`);
  else if (track === 'paid' && !pass) cell.insertAdjacentHTML('beforeend', `<i class="tick">${ico('lock')}</i>`);
  cell.onclick = () => {
    if (ready) { const got = showClaim(track, tier); if (got) { sfx.golden(); buzz('medium'); save(); toastGot(got); sig = ''; render(true); updateBadge(); } return; }
    if (claimed) return;
    if (!reached) { toast(`Reach tier ${tier} first.`); return; }
    if (track === 'paid' && !pass) toast('The Show Pass is optional. It opens this row for the season.');
  };
  return cell;
}
const itemName = (it) => (itemOf(it[0], it[1]) || {}).name || '';
function gotText(g) {
  const parts = [];   // each piece is translated on its own, so any mix of rewards reads right
  if (g.coins) parts.push(t(`${g.coins} skill coins`));
  if (g.cash) parts.push(t(`${fmt(g.cash)} cash`));
  if (g.xp) parts.push(t(`${g.xp} pet XP`));
  if (g.rush) parts.push(t(`${g.rush} Cash Rush`));
  if (g.warp) parts.push(t(`${g.warp} Time Warp`));
  if (g.treats) parts.push(t(`${g.treats} Mysterious Pet Treat${g.treats === 1 ? '' : 's'}`));
  for (const it of g.items) parts.push(t(itemName(it)));
  return parts.join(', ');
}
const toastGot = (g) => toast(`${t('Claimed:')} ${gotText(g)}`, 'ribbon');

function render(force) {
  const p = $('showpanel'), now = seenNow(), sh = G.s.show;
  if (!showActive(now) || sh.season < 1) return;
  const season = sh.season, set = showSetOf(season), pass = ownsPass(season), tier = showTier();
  const key = [season, sh.points, tier, sh.claimedFree.join(), sh.claimedPaid.join(), pass, sh.tasks.map((t) => `${Math.floor(t.prog)}${t.done}`).join(), daysLeft(Math.max(0, (seasonEnd(season) - now) / 1000)), G.s.look.hat, G.s.look.feather].join('|');
  if (!force && key === sig) return;
  sig = key;
  const top = p.scrollTop, track0 = p.querySelector('.showtrack');
  if (track0) trackLeft = track0.scrollLeft;
  p.innerHTML = '';
  const head = el('div', 'cohead');
  const tb = el('b', '', 'County Show');
  head.append(tb, el('small', '', `Season ${season}`));
  const x = el('button', 'cox', ico('close'));
  x.setAttribute('aria-label', 'Close'); x.onclick = () => toggleShow(false);
  head.append(x);
  p.append(head);
  const left = Math.max(0, (seasonEnd(season) - now) / 1000);
  const sname = el('div', 'note');
  sname.innerHTML = `<b>${set.name}</b> · Week ${weekInSeason(now)} of ${SHOW.weeks} · Ends in ${daysLeft(left)}`;
  p.append(sname);
  // Rosettes and the tier bar
  const into = sh.points - tier * SHOW.perTier;
  const bar = el('div', 'bar cobar', `<i style="width:${tier >= SHOW.tiers ? 100 : Math.min(100, (into / SHOW.perTier) * 100).toFixed(1)}%"></i><em>${ico('ribbon')} ${fmt(sh.points)}</em>`);
  p.append(el('div', 'branch', `${ico('ribbon')} Tier ${tier} of ${SHOW.tiers}`), bar);
  // the week
  const theme = showThemeOf(sh.week);
  p.append(el('div', 'branch', `${ico('daily')} ${theme.name}`));
  sh.tasks.forEach((t) => {
    const row = el('div', 'row task');
    row.innerHTML = `<div class="ic">${ico(t.done ? 'check' : 'ribbon')}</div><div class="info"><b></b><div class="bar"><i style="width:${(t.prog / t.target) * 100}%"></i><em>${fmt(Math.floor(t.prog))} / ${fmt(t.target)}</em></div></div><div class="tag">+${t.pts}</div>`;
    row.querySelector('b').textContent = SHOW_TASKS[t.kind].text(fmt(t.target));
    row.classList.toggle('done', t.done);
    p.append(row);
  });
  p.append(el('div', 'note', 'Rosettes come from daily challenges, the daily gift, pet games (the first 5 a day), time on the farm and these tasks. Ads never give Rosettes. New tasks every Monday; your Rosettes stay for the whole season.'));
  // claim all
  const n = showClaimable();
  const all = el('button', 'big wide', n ? `Claim all (${n})` : `${ico('check')} All claimed`);
  all.disabled = !n; all.classList.toggle('no', !n);
  all.onclick = () => { const g = showClaimAll(); if (g) { sfx.golden(); buzz('medium'); save(); toastGot(g); sig = ''; render(true); updateBadge(); } };
  p.append(all);
  // the track: a free row and a pass row
  const scroller = el('div', 'showtrack');
  const grid = el('div', 'tgrid');
  const labels = el('div', 'tcol tlab');
  labels.append(el('div', 'tnum', ''), el('div', 'tname', 'Free'), el('div', 'tname pass', 'Pass'));
  grid.append(labels);
  for (let t = 1; t <= SHOW.tiers; t++) {
    const col = el('div', 'tcol' + (t <= tier ? ' on' : ''));
    col.append(el('div', 'tnum', String(t)), rewardCell('free', t, season), rewardCell('paid', t, season));
    grid.append(col);
  }
  scroller.append(grid);
  p.append(scroller);
  scroller.scrollLeft = trackLeft >= 0 ? trackLeft : Math.max(0, (tier - 2) * 58);
  // this season's looks
  p.append(el('div', 'branch', `${ico('star')} ${set.name} looks`));
  const looks = el('div', 'showlooks');
  for (const [track, list] of [['free', set.free], ['paid', set.paid]]) for (const [t, slot, id] of list) {
    const it = itemOf(slot, id), c = el('div', `look ${track}`);
    c.append(lookPreview(slot, id, 2));
    c.append(el('b', '', it.name), el('small', '', `${track === 'free' ? 'Free' : 'Pass'} · tier ${t}`));
    looks.append(c);
  }
  p.append(looks);
  p.append(el('div', 'note', 'Season looks can only be earned in their season. Each one comes round again a year later.'));
  // the pass: one clear button, nothing louder
  const box = el('div', 'row passbox');
  box.append(el('div', 'ic', ico('ribbon')), el('div', 'info', pass ? '<b>Show Pass</b><small>You have this season\'s pass. Its row is open.</small>' : `<b>Show Pass</b><small>Optional. Opens the second row for this season: extra skill coins, 3 looks and ${treatsPerSeason()} Mysterious Pet Treats. The free row is complete without it.</small>`));
  const b = el('button', pass ? 'buy owned' : 'buy coin', pass ? `${ico('check')} Owned` : 'Buy<small>Open Store</small>');
  b.onclick = () => { if (pass) return; toggleShow(false); openStore('coins'); };
  box.append(b);
  p.append(box);
  p.scrollTop = top;
}

export const showPanelOpen = () => open;
export function toggleShow(force) {
  const on = force === undefined ? !open : force;
  if (on && (!showActive(seenNow()) || inMiniGameNow())) return;
  open = on;
  const p = $('showpanel');
  p.classList.toggle('open', open);
  $('showbtn').classList.toggle('on', open);
  p.setAttribute('aria-hidden', open ? 'false' : 'true');
  if (open) { showSync(); closeSheet(); coHooks.close(); petHooks.close(); sfx.cluck(); sig = ''; trackLeft = -1; p.scrollTop = 0; render(true); }
  updateBadge();
}
// a dot on the button when something can be claimed; the button only exists while a season is running
function updateBadge() {
  const b = $('showbtn'), on = showActive(seenNow());
  b.hidden = !on;
  if (!on) return;
  const dot = showClaimable() > 0 && !open;
  b.classList.toggle('codot', dot);
  b.setAttribute('aria-label', dot ? 'County Show (rewards to claim)' : 'County Show');
}
// Called every few seconds from main.js: keeps the season current and shows the end-of-season summary (once, after the game
// has been opened and no mini game is running: modal() waits for those)
export function showTick() {
  if (showSync()) save();
  updateBadge();
  const sum = G.s.show.pending && takeShowSummary();
  if (!sum) return;
  const lines = [];
  if (sum.coins) lines.push(`<p>${ico('coin')} ${sum.coins} skill coins</p>`);
  if (sum.cash) lines.push(`<p>${ico('cash')} ${fmt(sum.cash)} cash</p>`);
  if (sum.xp) lines.push(`<p>${ico('paw')} ${sum.xp} pet XP</p>`);
  if (sum.rush) lines.push(`<p>${ico('cash')} ${sum.rush} Cash Rush</p>`);
  if (sum.warp) lines.push(`<p>${ico('star')} ${sum.warp} Time Warp</p>`);
  if (sum.treats) lines.push(`<p>${ico('treat')} ${sum.treats} Mysterious Pet Treat${sum.treats === 1 ? '' : 's'}</p>`);
  const items = sum.items.map((it) => itemName(it)).filter(Boolean);
  const set = showSetOf(sum.season);
  save();
  modal(`<h3>${ico('ribbon')} Season ${sum.season} is over</h3><p>You reached tier <b>${sum.tier}</b> of ${SHOW.tiers} in the <b>${set.name}</b>.</p>`
    + (lines.length || items.length ? `<p>Everything you had not claimed yet has been given to you:</p>${lines.join('')}${items.map((n) => `<p>${ico('star')} <b>${n}</b></p>`).join('')}` : '<p>Everything was already claimed.</p>')
    + '<p class="note">A new season starts now, with new tasks every Monday.</p>', 'Great');
  if (open) render(true);
}
export function initShow() {
  showHooks.close = () => { if (open) toggleShow(false); };
  showHooks.isOpen = () => open;
  showHooks.open = () => toggleShow(true);
  const b = $('showbtn');
  b.innerHTML = ico('ribbon');
  b.onclick = () => { unlockAudio(); toggleShow(); };
  const p = $('showpanel');
  p.addEventListener('pointerdown', () => { touching = true; }, true);
  window.addEventListener('pointerup', () => { setTimeout(() => { touching = false; }, 60); }, true);
  window.addEventListener('pointercancel', () => { touching = false; }, true);
  setInterval(() => { if (open && !touching) render(false); updateBadge(); }, 1000);
  updateBadge();
}
