// EGG-012a: background for 2 h on a fake clock (timers keep firing while hidden). Run against a static server:
//   BASE=http://localhost:8123/index.html PLAYWRIGHT_BROWSERS_PATH=/inner_container/opt/playwright node /projects/sandbox/qa/run-pw.cjs docs/prelaunch/evidence/scripts/lifecycle-fakeclock.js
// Prints PASS/FAIL per check and throws if one fails. Adapted from Spudillion test/browser/lifecycle.js.
async (page) => {
  const browser = page.context().browser();
  const BASE = process.env.BASE || 'http://localhost:8123/index.html';
  const START = new Date(2027, 0, 13, 10, 0, 0);
  const base = { coops: [{ own: true, chickens: 12 }], hu: { autocollect: 1 }, seenIntro: true, hatched: 30, total: 50000, tut: 99, name: 'Tester', lastSeen: START.getTime(), maxNow: START.getTime(), cash: 0 };
  const results = []; const check = (n, ok, d = '') => results.push(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? '  (' + d + ')' : ''}`);
  async function open() {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    await ctx.addInitScript((s) => { if (!localStorage.getItem('eggstillion_save_v1')) localStorage.setItem('eggstillion_save_v1', s); }, JSON.stringify(base));
    const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    await pg.clock.install({ time: START }); await pg.goto(BASE); await pg.clock.runFor(1500);
    await pg.waitForSelector('#play', { state: 'visible' }); await pg.click('#play'); await pg.clock.runFor(1500);
    return { ctx, pg, errs };
  }
  const text = (pg) => pg.evaluate(() => { const m = document.getElementById('modal'); return m.hidden ? '' : m.innerText.replace(/\s+/g, ' '); });
  async function drain(pg) { const seen = []; for (let i = 0; i < 12; i++) { await pg.clock.runFor(500); const t = await text(pg); if (!t) break; seen.push(t); await pg.evaluate(() => { const b = document.querySelector('#modal button.big, #modal button'); if (b) b.click(); }); } return seen; }
  const setHidden = (pg, h) => pg.evaluate((v) => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }, h);
  const cash = (pg) => pg.evaluate(async () => (await import('/js/state.js')).G.s);
  for (const mode of ['visibility']) {   // (Android's appStateChange calls the same save/applyOffline; covered in test/lifecycle-test.mjs)
    const { ctx, pg, errs } = await open(); await drain(pg);
    await pg.clock.runFor(3000);
    const before = await cash(pg); const c0 = before.cash, tot0 = before.total;
    await setHidden(pg, true);
    await pg.clock.fastForward(2 * 3600e3);   // the page's 10 s save, 30 s daily check etc. fire once while hidden
    await setHidden(pg, false);
    await pg.clock.runFor(800);
    const seen = await drain(pg); const w = seen.filter((x) => /Welcome back/.test(x));
    const after = await cash(pg);
    check(`${mode}: 2 h hidden then shown: one Welcome back for about 2h`, w.length === 1 && /2h/.test(w[0]), `${seen.length} popups: ` + seen.map((x) => x.slice(0, 60)).join(' || '));
    check(`${mode}: the farm was paid for the time away`, after.total - tot0 > 1000, `total ${Math.round(tot0)} -> ${Math.round(after.total)}`);
    check(`${mode}: no page errors`, errs.length === 0, errs.join('; ').slice(0, 200));
    await ctx.close();
  }
  const fails = results.filter((r) => r.startsWith('FAIL'));
  const report = results.join('\n') + `\n${results.length - fails.length}/${results.length} passed`;
  if (fails.length) throw new Error(report);
  return report;
}
