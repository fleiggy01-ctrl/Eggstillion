async (page) => {
  const BASE = 'http://127.0.0.1:8123/index.html';
  const browser = page.context().browser();
  const out = {};
  const then = Date.now() - 3 * 3600e3;
  const save = { coops: [{ own: true, chickens: 12 }], hu: { autocollect: 1 }, seenIntro: true, hatched: 30, total: 50000, tut: 99, name: 'Tester', lastSeen: then, maxNow: then, cash: 0 };
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.addInitScript((s) => { if (!localStorage.getItem('eggstillion_save_v1')) localStorage.setItem('eggstillion_save_v1', JSON.stringify(s)); }, save);
  const p = await ctx.newPage();
  const errors = []; p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(BASE); await p.waitForSelector('#play'); await p.click('#play');
  await p.waitForTimeout(1500);
  const modalState = () => p.evaluate(() => { const m = document.getElementById('modal'); return { open: !m.hidden, text: m.hidden ? '' : m.innerText.slice(0, 80).replace(/\n/g, ' | '), cards: document.querySelectorAll('#modal .card').length, welcomeCount: (document.body.innerText.match(/Welcome back/g) || []).length }; });
  out.coldLaunchWithPendingPayout = await modalState();
  out.cashAfterLaunch = await p.evaluate(async () => (await import('/js/state.js')).G.s.cash);
  // close it
  out.modalSequenceAtLaunch = [];
  for (let i = 0; i < 8; i++) {
    const m = await modalState(); if (!m.open) break;
    out.modalSequenceAtLaunch.push(m.text.slice(0, 40));
    await p.evaluate(() => { const b = document.querySelector('#modal button.alt, #modal button'); if (b) b.click(); });
    await p.waitForTimeout(700);
  }
  out.afterClose = await modalState();
  // pause/resume x5 quickly (visibility changes), with no time passing: no popup, no payout
  const cash0 = await p.evaluate(async () => (await import('/js/state.js')).G.s.cash);
  for (let i = 0; i < 5; i++) {
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
  }
  await p.waitForTimeout(1500);
  out.afterFiveQuickResumes = await modalState();
  // resume after a long background: fake the time away by moving lastSeen back 2 hours in the page state, then resume twice
  await p.evaluate(async () => { const S = await import('/js/state.js'); S.G.s.lastSeen = Date.now() - 2 * 3600e3; S.G.s.maxNow = Date.now() - 2 * 3600e3; });
  for (let i = 0; i < 3; i++) {
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
  }
  await p.waitForTimeout(1500);
  out.afterResumeWith2hAway_3events = await modalState();
  out.cashGrowth = { before: cash0, after: await p.evaluate(async () => (await import('/js/state.js')).G.s.cash) };
  // a modal already open when the app resumes must not stack a second one
  await p.evaluate(() => { const b = document.querySelector('#modal button'); if (b) b.click(); });
  await p.evaluate(async () => { const S = await import('/js/state.js'); S.G.s.lastSeen = Date.now() - 2 * 3600e3; S.G.s.maxNow = Date.now() - 2 * 3600e3; });
  await p.evaluate(() => document.getElementById('settings').click()); await p.waitForTimeout(300);
  await p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
  await p.waitForTimeout(1200);
  out.resumeWhileSettingsOpen = await p.evaluate(() => ({ sheetOpen: !document.getElementById('sheet').hidden, modalOpen: !document.getElementById('modal').hidden, modalCards: document.querySelectorAll('#modal .card').length }));
  // reload: the save written on hide is read back
  await p.reload(); await p.waitForSelector('#play');
  out.afterReload = await p.evaluate(async () => { const S = await import('/js/state.js'); return { title: !document.getElementById('title').classList.contains('hide'), total: Math.round(S.G.s.total) }; });
  out.pageErrors = errors;
  await ctx.close();
  return JSON.stringify(out, null, 1);
}
