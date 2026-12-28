// Contact sheet: node tools/shots.mjs 1440x900 name [lang/] [positions in screens, or fractions of the ride as r0.2]
import { launch, serve, URL_, drawn, jump } from './browser.mjs'; import sharp from 'sharp'; import fs from 'node:fs';
const [, , sz, name, lang = '', ...at] = process.argv, [w, h] = sz.split('x').map(Number); fs.mkdirSync('shots', { recursive: true });
const stop = await serve(), b = await launch(), p = await b.newPage({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: w < 700 }); p.on('console', (m) => m.type() === 'error' && console.log('ERR', m.text())); p.on('pageerror', (e) => console.log('ERR', e.message));
try {
  await p.goto(URL_ + (lang === '-' ? '' : lang)); await drawn(p).catch(() => console.log('NOT DRAWN')); await p.waitForTimeout(700);
  const ride = await p.evaluate(() => document.querySelector('.ride').offsetHeight - innerHeight), max = await p.evaluate(() => document.documentElement.scrollHeight - innerHeight), list = at.length ? at : ['r0', 'r.1', 'r.2', 'r.3', 'r.4', 'r.5', 'r.6', 'r.7', 'r.8', 'r.9', 'r1'];
  const pics = []; for (const a of list) { const y = a[0] === 'r' ? +a.slice(1) * ride : a === 'end' ? max : ride + +a * h; await jump(p, y); await p.waitForTimeout(900); pics.push(await p.screenshot({ type: 'png' })); }
  const cols = w < 700 ? Math.min(6, pics.length) : Math.min(pics.length, 3), cw = pics.length === 1 ? w : w < 700 ? 330 : 640, ch = Math.round((cw * h) / w), rows = Math.ceil(pics.length / cols);
  const small = await Promise.all(pics.map((x) => sharp(x).resize(cw, ch).toBuffer()));
  await sharp({ create: { width: cols * cw, height: rows * ch, channels: 3, background: '#000' } }).composite(small.map((input, i) => ({ input, left: (i % cols) * cw, top: Math.floor(i / cols) * ch }))).jpeg({ quality: 84 }).toFile(`shots/${name}.jpg`); console.log('ride', ride, 'max', max);
} finally { await b.close(); stop(); }
