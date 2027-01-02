async (page) => {
  const BASE = 'http://127.0.0.1:8123/index.html';
  const browser = page.context().browser();
  const out = { env: { browser: browser.version(), note: 'headless Chromium, software rendering, no device' } };
  const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
  const stats = (d) => { const s = [...d].sort((a, b) => a - b); const q = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))]; return { frames: d.length, meanMs: +(d.reduce((a, b) => a + b, 0) / d.length).toFixed(2), p50: +q(0.5).toFixed(1), p95: +q(0.95).toFixed(1), p99: +q(0.99).toFixed(1), max: +s[s.length - 1].toFixed(1), over33ms: d.filter((x) => x > 33.4).length }; };
  // A. cold start (fresh profile each time, empty storage, service worker off)
  const SEED = () => { if (!localStorage.getItem('eggstillion_save_v1')) localStorage.setItem('eggstillion_save_v1', JSON.stringify({ coops: [{ own: true, chickens: 3 }], seenIntro: true, hatched: 20, total: 5000, tut: 99, name: 'Tester', lastSeen: Date.now() })); };
  // new player: time until the first-run rooster screen is up
  const fresh = [];
  for (let i = 0; i < 5; i++) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const p = await ctx.newPage(); const t0 = Date.now();
    await p.goto(BASE, { waitUntil: 'load' }); await p.waitForSelector('#play', { state: 'visible' }); const tp = Date.now() - t0;
    await p.click('#play'); await p.waitForSelector('.fullscreen', { state: 'visible' });
    fresh.push({ title: tp, intro: Date.now() - t0 }); await ctx.close();
  }
  out.coldStartNewPlayerMs = { medianTitleInteractive: med(fresh.map((c) => c.title)), medianIntroUp: med(fresh.map((c) => c.intro)) };
  const cold = [];
  for (let i = 0; i < 7; i++) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.addInitScript(SEED);
    const p = await ctx.newPage();
    const t0 = Date.now();
    await p.goto(BASE, { waitUntil: 'load' });
    const tLoad = Date.now() - t0;
    await p.waitForSelector('#play', { state: 'visible' });
    const tPlay = Date.now() - t0;
    await p.click('#play');
    await p.waitForFunction(() => document.getElementById('title').classList.contains('hide'));
    cold.push({ load: tLoad, playVisible: tPlay, inGame: Date.now() - t0 });
    await ctx.close();
  }
  out.coldStartReturningPlayerMs = { runs: cold.length, medianLoad: med(cold.map((c) => c.load)), medianTitleInteractive: med(cold.map((c) => c.playVisible)), medianInGame: med(cold.map((c) => c.inGame)), worstInGame: Math.max(...cold.map((c) => c.inGame)) };
  // B/C. frame time in normal play and in a pet game, plus D. heap
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.addInitScript(SEED);
  const p = await ctx.newPage();
  const errors = []; p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await p.goto(BASE); await p.waitForSelector('#play'); await p.click('#play');
  await p.waitForTimeout(1500);
  const sample = (ms) => p.evaluate((ms) => new Promise((res) => { const d = []; let last = performance.now(); const end = last + ms; const f = (t) => { d.push(t - last); last = t; if (t < end) requestAnimationFrame(f); else res(d); }; requestAnimationFrame(f); }), ms);
  // play normally for a while: tap the house and coops
  const tapper = setInterval(() => { p.mouse.click(120 + Math.random() * 150, 300 + Math.random() * 200).catch(() => {}); }, 400);
  out.frameNormal = stats(await sample(20000));
  clearInterval(tapper);
  // a pet game
  await p.evaluate(async () => { const S = await import('/js/state.js'); const D = await import('/js/data.js'); const id = D.PET_IDS[0]; S.G.s.owned['pet:' + id] = 1; S.G.s.look.pet = id; });
  const started = await p.evaluate(async () => { const P = await import('/js/petui.js'); return P.startMini('fox'); });
  out.petGameStarted = started;
  await p.waitForTimeout(3800);
  const petTap = setInterval(() => { p.mouse.click(60 + Math.random() * 270, 200 + Math.random() * 300).catch(() => {}); }, 300);
  out.framePetGame = stats(await sample(15000));
  clearInterval(petTap);
  await p.evaluate(async () => { const P = await import('/js/petui.js'); P.quitMini(); });
  // D. heap over 10 minutes of normal play (real time), sampled each minute
  const heap = [];
  const h = () => p.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 1024));
  const tap2 = setInterval(() => { p.mouse.click(120 + Math.random() * 150, 300 + Math.random() * 200).catch(() => {}); }, 700);
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('HeapProfiler.collectGarbage'); heap.push({ min: 0, kb: await h() });
  for (let m = 1; m <= 10; m++) { await p.waitForTimeout(60000); if (m % 5 === 0) await cdp.send('HeapProfiler.collectGarbage'); heap.push({ min: m, kb: await h() }); }
  clearInterval(tap2);
  await cdp.send('HeapProfiler.collectGarbage'); heap.push({ min: '10 (after GC)', kb: await h() });
  out.heapKB10min = heap;
  out.frameAfter10min = stats(await sample(8000));
  out.pageErrors = errors.slice(0, 10); out.pageErrorCount = errors.length;
  // E. offline progression: applyOffline for 7 and 30 days, timed in the page
  out.offline = await p.evaluate(async () => {
    const S = await import('/js/state.js'); const res = {};
    for (const days of [1, 7, 30]) {
      const now = Date.now();
      S.G.s.lastSeen = now - days * 86400e3; S.G.s.maxNow = now - days * 86400e3;
      const t0 = performance.now(); const r = S.applyOffline(now); const ms = performance.now() - t0;
      res[days + 'd'] = { ms: +ms.toFixed(2), paidAwaySeconds: r ? Math.round(r.elapsed) : 0, eggs: r ? Math.round(r.eggs) : 0 };
    }
    return res;
  });
  await ctx.close();
  return JSON.stringify(out, null, 1);
}
