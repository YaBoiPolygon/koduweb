// Every language at four sizes: errors, sideways overflow, cards that fit and hold still, the marble's page parts, links, no-3D and calm versions. ~1 min.
import { launch, serve, URL_, drawn, jump } from './browser.mjs'; const stop = await serve(), b = await launch(); let bad = 0; const say = (ok, t) => { if (!ok) bad++; if (!ok || process.env.ALL) console.log(ok ? 'ok  ' : 'FAIL', t); };
const settle = async (p) => { await p.waitForTimeout(150); await p.waitForFunction(() => window.__run.still, null, { timeout: 9000 }).catch(() => {}); await p.waitForTimeout(120); };
const part = process.argv[2] ?? 'all', sizes = [[360, 640], [390, 844], [820, 1180], [1024, 700], [1440, 900], [1920, 1080]], langs = part === 'all' ? ['', 'et/', 'ru/'] : part === 'rest' ? [] : [part === 'en' ? '' : part + '/'];
const one = async (l, [w, h]) => {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 900 }), p = await c.newPage(), id = `${l || 'en/'} ${w}x${h}`, errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text())); p.on('response', (r) => r.status() >= 400 && errs.push(r.status() + ' ' + r.url()));
  await p.goto(URL_ + l); const up = await drawn(p).then(() => true, () => false); say(up, id + ' draws');
  if (up) {
    const g = await p.evaluate(() => { const q = (s) => document.querySelector(s).getBoundingClientRect(), H = q('.hero'), n = q('header'); return { wide: document.documentElement.scrollWidth - innerWidth, ride: document.querySelector('.ride').offsetHeight - innerHeight, hero: H.top >= n.bottom - 8 && H.bottom < innerHeight && H.right <= innerWidth, lang: document.documentElement.lang }; });
    say(g.wide <= 0, `${id} no sideways overflow (${g.wide})`); say(g.hero, id + ' hero fits'); say(g.lang === (l.slice(0, 2) || 'en'), id + ' language');
    for (let i = 1; i <= 4; i++) { await jump(p, (g.ride * i) / 5); await settle(p);
      const r = await p.evaluate((i) => { const e = document.querySelectorAll('.card')[i - 1], r = e.getBoundingClientRect(); return { o: +e.style.opacity, in: r.top >= 0 && r.bottom <= innerHeight + 1 && r.left >= 0 && r.right <= innerWidth + 1, s: r.width / e.offsetWidth, box: [r.left, r.top, r.right, r.bottom].map(Math.round), others: [...document.querySelectorAll('.card')].filter((x, j) => j !== i - 1 && +x.style.opacity > 0.05).length }; }, i);
      say(r.o > 0.98 && r.in && Math.abs(r.s - 1) < 0.03 && !r.others, `${id} card ${i} ${JSON.stringify(r)}`); }
    await jump(p, 1e6); await p.waitForTimeout(500); say(await p.evaluate(() => { const r = document.querySelector('.talk .btn').getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; }), id + ' contact button visible at the end');
  }
  say(!errs.length, `${id} no errors ${errs.join(' | ')}`); await c.close();
};
const jobs = langs.flatMap((l) => sizes.filter((s) => !process.argv[3] || process.argv[3].split(',').includes(String(s[0]))).map((s) => [l, s])), pull = async () => { for (let j; (j = jobs.shift()); ) await one(...j); };
try {
  await Promise.all([pull(), pull()]);
  if (part === 'all' || part === 'rest') {
  { const p = await b.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' }); await p.goto(URL_); await drawn(p); say(await p.evaluate(() => !document.documentElement.classList.contains('live') && [...document.querySelectorAll('.card')].every((c) => c.offsetHeight > 50 && getComputedStyle(c).visibility === 'visible')), 'calm version shows every card'); await p.close(); }
  { const p = await b.newPage(); await p.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; }); await p.goto(URL_ + 'ru/'); await p.waitForTimeout(500); say(await p.evaluate(() => [...document.querySelectorAll('.card')].every((c) => getComputedStyle(c).visibility === 'visible')), 'without 3D every card shows'); await p.close(); }
  { const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); await p.goto(URL_); await drawn(p); await p.click('.lang a[hreflang=ru]'); await p.waitForLoadState(); say(new URL(p.url()).pathname.endsWith('/ru/'), 'language link ' + p.url()); await drawn(p); await p.click('.lang a[hreflang=et]'); await p.waitForLoadState(); say(p.url().endsWith('/et/'), 'et link ' + p.url()); await drawn(p); await p.click('.lang a[hreflang=en]'); await p.waitForLoadState(); say(!/\/(et|ru)\//.test(p.url()), 'en link ' + p.url()); await drawn(p);
    await p.click('.house'); await p.click('nav a[href="#contact"]'); await p.waitForTimeout(2500); say(await p.evaluate(() => scrollY > 5000), 'menu goes to contact'); await p.context().grantPermissions(['clipboard-read', 'clipboard-write']); await p.click('[data-copy]'); say((await p.evaluate(() => navigator.clipboard.readText())) === 'pol.koduweb@gmail.com', 'copies the address'); 
    await p.waitForTimeout(16000); const n = await p.evaluate(() => new Promise((ok) => { let k = 0; const was = WebGL2RenderingContext.prototype.clear; WebGL2RenderingContext.prototype.clear = function (...a) { k++; return was.apply(this, a); }; setTimeout(() => ok(k), 1500); })); say(n === 0, 'rests when nothing moves: frames ' + n); await p.close(); }
  }
} finally { await b.close(); stop(); } console.log(bad ? bad + ' problems' : 'all good'); process.exitCode = bad ? 1 : 0;
