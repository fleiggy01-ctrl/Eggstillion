// The Collective menu: a button at the left of the farm bar slides a panel down over the whole
// farm (the farm keeps its size); a dot on the button and a popup say when it opens. Join, the week's goal, members (visit, send a
// boost, vote), boosts the group sent you, DNA Boosts and the outfits for 25 and 50 wins.
import { CO, CO_BOOSTS, DNA, DNA_MAX, CO_OUTFITS } from './data.js';
import { G, save, onCoFarm, mainFarms } from './state.js';
import {
  coUnlocked, inCollective, joinCollective, coSwap, leaveCollective, members, memberEggs, groupEggs, counted, weekLeft, nextWeekIn, collecting, votesOpen,
  freeLeft, paidLeft, sendBoost, useGift, frenzyLeft, vote, dnaChoices, pickDNA, visitState, publicName, coCheck, grantOutfits,
  myName, memberName, memberPetName, reportName, isReported,
} from './collective.js';
import { toast, choice, customModal, modal, roosterCanvas, closeSheet, updateHud, coHooks, petHooks, showHooks, nameDialog } from './ui.js';
import { setName, customName } from './state.js';
import { fmt, fmtTime } from './util.js';
// "3d 4h" for the time left in the week
const daysLeft = (sec) => { const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600); return d ? `${d}d ${h}h` : fmtTime(sec); };
import { ico } from './sprites.js';
import { sfx, unlockAudio } from './audio.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
// the small tag on every other member (P4-1): they are practice farmers run by the game, not real players
const practiceTag = () => el('span', 'ptag', 'Practice');
const name = (txt) => { const s = el('span', 'who', ''); s.textContent = txt; s.setAttribute('data-noi18n', ''); return s; };
let open = false, built = '', touching = false, sig = '';

export function initCollective() {
  updateBadge();
  coHooks.close = () => { if (open) toggle(false); };
  coHooks.isOpen = () => open;
  const b = $('cobtn');
  b.innerHTML = ico('flock');
  b.onclick = () => { unlockAudio(); toggle(); };
  const p = $('copanel');
  // never rebuild under a finger: a tap that starts on a button must land on the same button
  p.addEventListener('pointerdown', () => { touching = true; }, true);
  window.addEventListener('pointerup', () => { setTimeout(() => { touching = false; }, 60); }, true);
  window.addEventListener('pointercancel', () => { touching = false; }, true);
  setInterval(() => { if (open && !touching) render(false); }, 1000);
}
export function toggle(force) {
  open = force === undefined ? !open : force;
  const p = $('copanel');
  p.classList.toggle('open', open);
  $('cobtn').classList.toggle('on', open);
  p.setAttribute('aria-hidden', open ? 'false' : 'true');
  if (open && !G.s.coSeen) { G.s.coSeen = true; save(); }
  updateBadge();
  if (open) { closeSheet(); petHooks.close(); showHooks.close(); sfx.cluck(); render(true); } else sfx.cluck();
}
export const coPanelOpen = () => open;

// ---------- the weekly check (called from the game loop) ----------
// The menu button shows a dot from the moment Collectives open until the player has looked
function updateBadge() {
  const b = $('cobtn'), on = coUnlocked() && !G.s.co && !G.s.coSeen;
  b.classList.toggle('codot', on);
  b.setAttribute('aria-label', on ? 'Collective (new)' : 'Collective');
}
// Reaching farm ${CO.unlockFarms + 1}: a popup says Collectives are open, once
function unlockedPopup() {
  if (G.s.coIntro || G.s.co || !coUnlocked()) return;
  G.s.coIntro = true;
  save();
  choice(`<h3>${ico('star')} Congratulations!</h3><p>You reached farm ${CO.unlockFarms + 1}, so you can now join a <b>Collective</b>: team up with other farmers for a weekly egg goal and win lasting bonuses for your farms.</p><p>Tap the button at the left of the bar above your farm to join.</p>`,
    [{ text: 'Show me', onClick: () => toggle(true) }, { text: 'Later', alt: true, cancel: true, onClick: () => {} }]);
}
export function coTick(now = Date.now()) {
  unlockedPopup();
  updateBadge();
  if (!G.s.co) return;
  const r = coCheck(now);
  if (!r) return;
  if (r.settled) {
    save();
    const s = r.settled;
    modal(s.won && !s.helped
      ? `<h3>Your Collective did it!</h3><p>Together you collected ${ico('egg')} <b>${fmt(s.total)}</b> of ${fmt(CO.target)} eggs last week.</p><p>You farmed on the Collective farm for less than ${CO.minPlay / 60} minutes, so there is no DNA Boost for you this time. Help out this week to share the next one!</p>`
      : s.won
      ? `<h3>Your Collective did it!</h3><p>Together you collected ${ico('egg')} <b>${fmt(s.total)}</b> of ${fmt(CO.target)} eggs last week.</p><p>You won a DNA Boost: pick a lasting bonus for your own farms. You have won ${G.s.coWins} weeks.</p>`
      : `<h3>The Collective week is over</h3><p>The Collective collected ${ico('egg')} <b>${fmt(s.total)}</b> of ${fmt(CO.target)} eggs, not quite enough.</p><p>Sunday is collection day. A fresh Collective farm opens on Monday. Good luck next week!</p>`,
    s.won && s.helped ? 'Pick my DNA Boost' : 'OK', () => { if (G.s.co && G.s.co.picks > 0) pickModal(); });
    for (const o of grantOutfits()) toast(`You earned the ${o.name}!`, 'star');
    if (s.sentHome) { toast('Farming is over for this week, so you are back on your own farm.', 'flock'); updateHud(); }
    if (open) render(true);
  }
  for (const g of r.gifts) toast(`${g.from} sent you a Laying Frenzy! Use it on the Collective farm.`, 'flock');
  for (const m of r.joinedNew) toast(`${memberName(m)} joined your Collective.`, 'flock');
  if (r.gifts.length || r.joinedNew.length) { save(); if (open) render(true); }
}

// ---------- the panel ----------
function render(force) {
  const p = $('copanel'), now = Date.now();
  const key = inCollective() ? 'in' : !coUnlocked() ? 'locked' : 'join';   // members always see their group (also after Reset all progress)
  // what's on screen, rounded the way it is shown: only rebuild when it would look different
  const c = G.s.co, look = key !== 'in' ? '' : [fmt(groupEggs(now)), fmt(c.eggs), daysLeft(weekLeft(now)), onCoFarm(), c.gifts.frenzy, c.gifts.crate, Math.ceil(frenzyLeft(now) / 60), c.picks, G.s.coWins,
    members(now).map((m) => m.id + fmt(counted(memberEggs(m, now)))).join(','), votesOpen(now), c.voted.length, onCoFarm() ? G.s.farms : c.other.farms, Math.ceil((CO.minPlay - (c.playT || 0)) / 60), collecting(), daysLeft(nextWeekIn(now)), myName(), (G.s.reported || []).length, G.s.look.pet].join('|');
  if (force || key !== built || look !== sig) {
    sig = look;
    // rebuild in place, keeping the scroll position
    const top = p.scrollTop;
    p.innerHTML = '';
    built = key;
    if (key === 'locked') lockedView(p);
    else if (key === 'join') joinView(p);
    else memberView(p, now);
    p.scrollTop = top;
  }
}
function head(p, title, sub) {
  const h = el('div', 'cohead');
  const tb = el('b', '');
  tb.textContent = title;
  if (title.startsWith('The ')) tb.setAttribute('data-noi18n', '');   // a group's name stays as it is
  h.append(tb);
  if (sub) h.append(el('small', '', sub));
  const x = el('button', 'cox', ico('close'));
  x.setAttribute('aria-label', 'Close');
  x.onclick = () => toggle(false);
  h.append(x);
  p.append(h);
}
function lockedView(p) {
  head(p, 'Collectives');
  p.append(el('p', 'note', `Collectives open on farm ${CO.unlockFarms + 1}. You are on farm ${mainFarms() + 1}.`),
    el('p', 'note', 'In a Collective, 4 to 6 farmers share a weekly egg goal. Everyone farms a fresh Collective farm, sends each other boosts, and the whole group wins a DNA Boost for their own farms.'));
}
function joinView(p) {
  head(p, 'Join a Collective');
  p.append(el('p', 'note', 'Team up with 3 to 5 other farmers for a weekly egg goal. Each of you gets a fresh Collective farm at level 1 that can grow to level 100. Your skills and DNA Boosts work there too.'),
    el('p', 'note', `When the group's eggs reach the goal by Saturday night, everyone wins a DNA Boost: a lasting bonus for their own farms. Send each other one free boost a day, or more with skill coins. You also win a full outfit for your rooster at ${CO_OUTFITS[0].wins} and ${CO_OUTFITS[1].wins} wins.`));
  p.append(el('p', 'note', 'Farming runs Monday to Saturday (Australian eastern time), and Sunday is collection day.'));
  const who = el('p', 'note', 'In your Collective you appear as ');
  who.append(name(myName()));
  who.append('.');
  p.append(who, nameButton());
  const b = el('button', 'big', 'Join a Collective');
  b.onclick = () => {
    if (!joinCollective()) return;
    sfx.unlock(); save();
    toast(`Welcome to ${G.s.co.group.name}!`, 'flock');
    render(true);
  };
  p.append(b);
}
function memberView(p, now) {
  const c = G.s.co, g = c.group;
  const done = collecting();   // Sunday: collection day
  head(p, g.name, done ? `Collection day: the next week starts in ${daysLeft(nextWeekIn(now))}` : `Farming ends in ${daysLeft(weekLeft(now))}`);
  // the goal
  const got = groupEggs(now), pct = Math.min(100, (got / CO.target) * 100);
  const goal = el('div', 'cogoal');
  goal.append(el('div', 'bar', `<i style="width:${pct.toFixed(1)}%"></i><em>${ico('egg')} ${fmt(got)} / ${fmt(CO.target)}</em>`));
  if (done) goal.append(el('small', 'note', c.result && c.result.won ? 'The group reached the goal this week!' : 'The group did not reach the goal this week.'));
  else goal.append(el('small', 'note', got >= CO.target ? 'Goal reached! Everyone wins a DNA Boost when the week ends.' : `Each farmer's eggs count up to ${fmt(CO.target * CO.shareCap)}, so it takes the whole group.`));
  p.append(goal);
  // the Collective farm
  const farm = el('div', 'row corow mine');
  const lvl = onCoFarm() ? G.s.farms : c.other.farms;
  farm.append(el('div', 'info', `<b>${onCoFarm() ? 'You are on the Collective farm' : 'Your Collective farm'}</b><small>Level ${lvl + 1} of ${CO.maxLevel + 1} · your eggs this week ${fmt(c.eggs)}</small>`));
  const go = el('button', 'buy', onCoFarm() ? 'Back to my farm' : 'Go there');
  go.onclick = () => {
    const off = coSwap();
    sfx.cluck(); save(); updateHud();
    toast(onCoFarm() ? 'Welcome to the Collective farm! Eggs here count for the group.' : 'Back on your own farm.', 'flock');
    if (off && off.eggs >= 1) toast(`While you were away: ${fmt(off.eggs)} eggs${off.collected ? `, ${fmt(off.cash)} cash` : ' in the nests'}.`, 'egg');
    render(true);
  };
  if (done) farm.append(el('small', 'note', 'Sunday is collection day. The Collective farm opens again on Monday.'));
  else farm.append(go);
  p.append(farm);
  const needMin = Math.ceil((CO.minPlay - (c.playT || 0)) / 60);
  if (needMin > 0 && !done) p.append(el('div', 'note', `Farm on the Collective farm for ${needMin} more minutes this week to share the prize.`));
  // boosts sent to the player
  const fl = frenzyLeft(now);
  if (c.gifts.frenzy > 0 || c.gifts.crate > 0 || fl > 0) {
    p.append(el('div', 'branch', 'Boosts from your group'));
    if (fl > 0) p.append(el('div', 'note', `Laying Frenzy on: hens lay twice as fast for ${fmtTime(fl)}.`));
    for (const b of CO_BOOSTS) {
      if (!(c.gifts[b.id] > 0)) continue;
      const row = el('div', 'row corow');
      row.append(el('div', 'info', `<b>${b.name} x${c.gifts[b.id]}</b><small>${b.id === 'frenzy' ? `Hens lay x${b.mult} for ${b.mins} minutes on the Collective farm` : `${b.hours} hour of the Collective farm's eggs and cash, now`}</small>`));
      const u = el('button', 'buy', 'Use');
      u.onclick = () => {
        if (!onCoFarm()) { toast('Go to the Collective farm to use it.'); return; }
        const r = useGift(b.id);
        if (r) { sfx.golden(); save(); toast(b.id === 'frenzy' ? `Laying Frenzy for ${fmtTime(r / 1000)}!` : `+${fmt(r)} eggs for the group!`, 'egg'); render(true); }
      };
      row.append(u);
      p.append(row);
    }
  }
  // DNA Boost to pick
  if (c.picks > 0) {
    const b = el('button', 'big', `Pick your DNA Boost (${c.picks})`);
    b.onclick = pickModal;
    p.append(b);
  }
  // members
  p.append(el('div', 'branch', `Members (${members(now).length + 1} of ${CO.maxMembers})`));
  const me = el('div', 'row corow');
  me.append(roosterCanvas(G.s.look, 1, null, 24, 30));
  me.lastChild.className = 'pv';
  const mi = el('div', 'info');
  const mb = el('b', '', 'You · ');
  mb.append(name(myName()));
  mi.append(mb, el('small', '', `Farm ${mainFarms() + 1} · ${ico('egg')} ${fmt(counted(c.eggs))} this week`));
  me.append(mi);
  const meBtns = el('div', 'btns');
  meBtns.append(nameButton(true));
  me.append(meBtns);
  p.append(me);
  const open3 = votesOpen(now);
  for (const m of members(now)) {
    const row = el('div', 'row corow');
    row.append(roosterCanvas(m.look, 1, null, 24, 30));
    row.lastChild.className = 'pv';
    const info = el('div', 'info');
    const nb = el('b', '');
    nb.append(name(memberName(m)), ' ', practiceTag());
    info.append(nb, el('small', '', `Farm ${m.level} · ${ico('egg')} ${fmt(counted(memberEggs(m, now)))} this week`));
    const pn = memberPetName(m);
    if (pn) { const ps = el('small', 'petname', `${ico('paw')} `); ps.append(m.pet && m.pet.name && !isReported(m) ? name(pn) : el('span', '', pn)); info.append(ps); }   // a typed pet name stays as it is; a pet's kind is translated
    row.append(info);
    const btns = el('div', 'btns');
    const v = el('button', 'buy alt', 'Visit');
    v.onclick = () => startVisit(m);
    const s = el('button', 'buy', 'Boost');
    s.onclick = () => boostMenu(m);
    btns.append(v);
    if (!done) btns.append(s);   // no boosts on collection day
    if (!isReported(m)) {
      const rp = el('button', 'buy alt report', ico('flag'));
      rp.setAttribute('aria-label', 'Report name');
      rp.onclick = () => reportMenu(m);
      btns.append(rp);
    }
    if (open3 && !c.voted.includes(m.id)) {
      const vo = el('button', 'buy alt', 'Vote');
      vo.onclick = () => voteMenu(m);
      btns.append(vo);
    }
    row.append(btns);
    p.append(row);
  }
  if (!open3) p.append(el('div', 'note', 'From Wednesday you can vote to replace a member who is far behind.'));
  // DNA and outfits
  p.append(el('div', 'branch', 'Your DNA Boosts'));
  const have = DNA.filter((d) => G.s.dna[d.id]);
  const dn = el('div', 'note dnalist');
  if (have.length) for (const d of have) dn.append(el('span', '', `${d.name} +${+(d.per * 100 * G.s.dna[d.id]).toFixed(1)}%`));
  else dn.textContent = 'None yet. Win a Collective week to pick your first.';
  p.append(dn);
  const nextO = CO_OUTFITS.find((o) => (G.s.coWins || 0) < o.wins);
  p.append(el('div', 'note', `Weeks won: ${G.s.coWins || 0}. ${nextO ? `${nextO.name} at ${nextO.wins} wins.` : 'You have both Collective outfits!'}`));
  const lv = el('button', 'chip', 'Leave this Collective');
  lv.onclick = () => choice('<h3>Leave this Collective?</h3><p>Your Collective farm and this week\'s eggs are lost. You keep your DNA Boosts, wins and outfits, and can join a new Collective any time.</p>',
    [{ text: 'Stay', cancel: true, alt: true, onClick: () => {} }, { text: 'Leave', danger: true, onClick: () => { leaveCollective(); save(); updateHud(); render(true); } }]);
  p.append(el('div', 'note', 'For now the other members are practice farmers on your phone. Online Collectives with real players arrive with the full launch.'), lv);
}

// ---------- members: boosts, votes, visits ----------
function boostMenu(m) {
  const fr = CO_BOOSTS[0], cr = CO_BOOSTS[1], left = paidLeft();
  const send = (kind, free) => {
    const r = sendBoost(m.id, kind, free);
    if (r.r === 'ok') { sfx.golden(); save(); updateHud(); toast(kind === 'frenzy' ? `You sent ${memberName(m)} a Laying Frenzy!` : `You sent ${memberName(m)} an Egg Crate!`, 'flock'); render(true); }
    else toast(r.r === 'coins' ? 'Not enough skill coins.' : r.r === 'limit' ? `You can send ${CO.paidPerDay} bought boosts a day. More tomorrow!` : 'Your free boost for today is used.');
  };
  const buttons = [];
  if (freeLeft() > 0) buttons.push({ text: `Free ${fr.name}`, onClick: () => send('frenzy', true) });
  buttons.push({ text: `${fr.name} · ${ico('coin')} ${fr.coins}`, onClick: () => send('frenzy', false) });
  buttons.push({ text: `${cr.name} · ${ico('coin')} ${cr.coins}`, onClick: () => send('crate', false) });
  buttons.push({ text: 'Cancel', alt: true, cancel: true, onClick: () => {} });
  const h = `<h3>Send a boost</h3><p><b>${fr.name}:</b> their hens lay x${fr.mult} for ${fr.mins} minutes on the Collective farm.<br><b>${cr.name}:</b> ${cr.hours} hour of their Collective farm's eggs and cash, at once.</p><p>Free boosts left today: ${Math.max(0, freeLeft())}. Bought boosts left today: ${Math.max(0, left)}.</p>`;
  choice(h, buttons);
  nameInModal(memberName(m));
}
function voteMenu(m) {
  choice(`<h3>Vote to replace this member?</h3><p>If most of the group agrees, someone new takes their place for the rest of the week. Their eggs this week: ${fmt(counted(memberEggs(m)))}.</p>`,
    [{ text: 'Cancel', alt: true, cancel: true, onClick: () => {} }, { text: 'Vote to replace', danger: true, onClick: () => {
      const r = vote(m.id);
      save();
      if (r.r === 'out') toast(`${r.yes} of ${r.of} voted yes. ${r.name} was replaced, and a new farmer joined.`, 'flock');
      else if (r.r === 'stays') toast(`${r.yes} of ${r.of} voted yes. ${r.name} stays in the group.`, 'flock');
      render(true);
    } }]);
  nameInModal(memberName(m));
}
// the member's name in a popup, kept as it is (it is not translated)
// The player's name in the Collective: pick one (it goes through the name filter) or keep the made-up one
function nameButton(small = false) {
  const b = el('button', small ? 'buy alt' : 'chip', small ? ico('pencil') : `${ico('pencil')} Pick your Collective name`);
  b.type = 'button';
  b.setAttribute('aria-label', 'Change my name');
  b.onclick = () => nameDialog({
    title: 'Your name',
    value: customName(),
    note: `This name is used in your Collective. Keep it friendly: names with unkind words are not allowed. Once online Collectives launch, other players will see it and can report it. Leave it empty to be ${publicName()}.`,
    save: (v) => {
      if (!v.trim()) { G.s.name = 'Rooster'; save(); render(true); return { r: 'ok' }; }
      const r = setName(v);
      if (r.r === 'ok') { save(); toast('Name saved.'); render(true); }
      return r;
    },
  });
  return b;
}
// Report a name that got past the filter: it's hidden on this phone at once (Stage 2 also sends it to us)
function reportMenu(m) {
  const who = el('div', ''), pn = m.pet && m.pet.name ? m.pet.name : '';
  who.append(el('p', '', pn ? "Report this player's name and their pet's name?" : "Report this player's name?"));
  const n1 = el('p', 'who', ''); n1.textContent = memberName(m); n1.setAttribute('data-noi18n', ''); who.append(n1);
  if (pn) { const n2 = el('p', 'who', ''); n2.textContent = pn; n2.setAttribute('data-noi18n', ''); who.append(n2); }
  choice(`<h3>${ico('flag')} Report a name</h3>${who.innerHTML}<p class="note">Report names that are unkind, rude or not right for players of every age. The names are hidden on this phone straight away. Reports will be checked once online Collectives launch.</p>`,
    [{ text: 'Report', danger: true, onClick: () => { if (reportName(m)) { save(); toast('Thanks for the report. That name is hidden for you now.'); render(true); } } },
      { text: 'Cancel', alt: true, cancel: true, onClick: () => {} }]);
}
function nameInModal(n) { const h = $('modalcard') && $('modalcard').querySelector('h3'); if (h) { h.append(' '); h.append(name(n)); } }
export function pickModal() {
  const c = G.s.co;
  if (!c || c.picks < 1) return;
  const opts = dnaChoices();
  if (!opts.length) { c.picks = 0; save(); modal('<h3>Every DNA Boost is full</h3><p>You have all of them at the top level. Your wins still count toward the outfits.</p>'); return; }
  customModal((card, close) => {
    card.innerHTML = `<h3>Pick a DNA Boost</h3><p>It lasts for good and works on all your farms, the Collective farm too. Each can be picked up to ${DNA_MAX} times.</p>`;
    for (const d of opts) {
      const b = el('button', 'big wide alt', `${d.name} <small>${d.desc} · now +${+(d.per * 100 * (G.s.dna[d.id] || 0)).toFixed(1)}%</small>`);
      b.onclick = () => { if (pickDNA(d.id)) { close(); sfx.unlock(); save(); updateHud(); toast(`${d.name} is now +${+(d.per * 100 * G.s.dna[d.id]).toFixed(1)}%!`, 'star'); if (G.s.co.picks > 0) pickModal(); render(true); } };
      card.appendChild(b);
    }
  });
}
// Visiting: the member's farm takes over the screen until Back
function startVisit(m) {
  G.visit = visitState(m);
  toggle(false);
  document.getElementById('app').classList.add('visiting');
  const bar = $('visitbar');
  bar.innerHTML = '';
  const t = el('span', '', 'Visiting ');
  t.append(name(memberName(m)));
  t.append(` · Farm ${m.level} `, practiceTag());
  const back = el('button', '', 'Back');
  back.onclick = endVisit;
  bar.append(t, back);
  bar.hidden = false;
  sfx.cluck();
}
export function endVisit() {
  if (!G.visit) return false;
  G.visit = null;
  document.getElementById('app').classList.remove('visiting');
  $('visitbar').hidden = true;
  sfx.cluck();
  return true;
}

