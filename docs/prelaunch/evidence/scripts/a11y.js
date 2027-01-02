async (page) => {
  const BASE = 'http://127.0.0.1:8123/index.html';
  const browser = page.context().browser();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.addInitScript(() => { if (!localStorage.getItem('eggstillion_save_v1')) localStorage.setItem('eggstillion_save_v1', JSON.stringify({ coops: [{ own: true, chickens: 6 }, { own: true, chickens: 3 }], hu: { autocollect: 1 }, seenIntro: true, seenBuild: 99, hatched: 40, total: 5e6, tut: 99, name: 'Tester', cash: 1e6, coins: 50, farms: 3, lastSeen: Date.now(), maxNow: Date.now(), giftOffered: 'x', owned: {} })); });
  const p = await ctx.newPage();
  await p.goto(BASE); await p.waitForSelector('#play'); await p.click('#play'); await p.waitForTimeout(1500);
  // close popups
  for (let i = 0; i < 6; i++) { const open = await p.evaluate(() => !document.getElementById('modal').hidden); if (!open) break; await p.evaluate(() => { const b = document.querySelector('#modal button.alt, #modal button'); if (b) b.click(); }); await p.waitForTimeout(500); }
  const scan = () => p.evaluate(() => {
    const vis = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !e.closest('[hidden]') && !e.closest('[aria-hidden="true"]'); };
    const els = [...document.querySelectorAll('button, [role=button], a[href], input, select, [onclick]')].filter(vis);
    return els.map((e) => { const r = e.getBoundingClientRect(); const name = (e.getAttribute('aria-label') || e.innerText || e.title || e.value || '').trim().replace(/\s+/g, ' ').slice(0, 30); return { tag: e.tagName.toLowerCase() + (e.id ? '#' + e.id : ''), w: +r.width.toFixed(1), h: +r.height.toFixed(1), name, hasName: !!(e.getAttribute('aria-label') || e.innerText.trim() || e.title || e.labels && e.labels.length) }; });
  });
  const screens = { farm: async () => {} };
  const tabs = await p.evaluate(() => [...document.querySelectorAll('#tabs [data-tab]')].map((b) => b.dataset.tab));
  const all = []; const perScreen = {};
  perScreen.farm = await scan();
  for (const t of tabs) {
    await p.evaluate((t) => document.querySelector(`#tabs [data-tab="${t}"]`).click(), t); await p.waitForTimeout(500);
    perScreen[t] = await scan();
    // sub-tabs
    const subs = await p.evaluate(() => [...document.querySelectorAll('#sheetbody .subtabs button, #sheetbody [data-sub]')].map((b, i) => i));
    for (const i of subs.slice(0, 8)) { await p.evaluate((i) => [...document.querySelectorAll('#sheetbody .subtabs button, #sheetbody [data-sub]')][i].click(), i); await p.waitForTimeout(300); perScreen[t + '/sub' + i] = await scan(); }
    await p.evaluate(() => document.getElementById('sheetclose').click()); await p.waitForTimeout(300);
  }
  await p.evaluate(() => document.getElementById('settings').click()); await p.waitForTimeout(500); perScreen.settings = await scan();
  await p.evaluate(() => document.getElementById('sheetclose').click());
  for (const [k, v] of Object.entries(perScreen)) for (const e of v) all.push({ screen: k, ...e });
  const uniq = new Map(); for (const e of all) { const key = e.tag + '|' + e.name + '|' + e.w + 'x' + e.h; if (!uniq.has(key)) uniq.set(key, e); }
  const list = [...uniq.values()];
  const small = (lim) => list.filter((e) => Math.min(e.w, e.h) < lim);
  const res = { viewport: '390x844 CSS px (headless Chromium); targets measured by bounding box, not by device', screens: Object.keys(perScreen), controls: list.length,
    below48: small(48).length, below44: small(44).length, below24: small(24).length,
    smallest10: [...list].sort((a, b) => Math.min(a.w, a.h) - Math.min(b.w, b.h)).slice(0, 10),
    noAccessibleName: list.filter((e) => !e.hasName).slice(0, 20),
    canvases: await p.evaluate(() => [...document.querySelectorAll('canvas')].map((c) => ({ id: c.id, aria: c.getAttribute('aria-label'), hidden: c.getAttribute('aria-hidden'), role: c.getAttribute('role') }))),
    reducedMotionCss: await p.evaluate(() => [...document.styleSheets].flatMap((s) => { try { return [...s.cssRules]; } catch (e) { return []; } }).filter((r) => r.media && /prefers-reduced-motion/.test(r.media.mediaText)).length),
    settingsText: await p.evaluate(() => 0) };
  await ctx.close();
  return JSON.stringify(res, null, 1);
}
