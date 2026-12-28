import './page'; import { makeSnake } from './snake';
const root = document.documentElement, canvas = document.querySelector<HTMLCanvasElement>('#snake')!, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const snaps = [...document.querySelectorAll<HTMLElement>('.snap')], plates = [...document.querySelectorAll<HTMLElement>('.plate, .browser')], clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
// ---- text and plates: they slam in as soon as they are on screen
root.classList.add('js'); const seen = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; const t = e.target as HTMLElement; t.classList.add('in'); seen.unobserve(t); setTimeout(() => t.classList.add('set'), 420); }), { rootMargin: '9999px 0px -8% 0px' }); snaps.forEach((s) => seen.observe(s));
/** Only what is on screen leans; the rest of the page is left alone. */
const near = new Set<HTMLElement>(), nearby = new IntersectionObserver((es) => es.forEach((e) => { const t = e.target as HTMLElement; if (e.isIntersecting) near.add(t); else { near.delete(t); t.style.removeProperty('--v'); } })); snaps.forEach((s) => nearby.observe(s));

async function start() {
  const base = new URL(root.lang === 'en' ? './' : '../', location.href), snake = await makeSnake(canvas, (f) => new URL('snake/' + f, base).href); if (!snake) return;
  let vw = 0, vh = 0, unit = 100, max = 1, spots: { el: HTMLElement; y: number }[] = [], key = '';
  const box = (el: Element) => { const r = el.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top + scrollY, b: r.bottom + scrollY }; };
  function measure() {
    vw = canvas.clientWidth; vh = canvas.clientHeight; snake!.resize(); max = Math.max(1, root.scrollHeight - innerHeight); unit = vh / 9; const small = vw < 900;
    const now = [vw, vh, root.scrollHeight].join(); if (now === key) return; key = now;
    // Where it passes, as [across 0-1, down in px]. On wide screens it takes the free side, on phones it dives under the plates and shows in the gaps.
    const w: [number, number][] = [[1.16, -vh * 1.6]], q = (s: string) => [...document.querySelectorAll(s)].map(box);
    const hero = q('.hero')[0], facts = q('.fact'), intro = q('.intro')[0], jobs = q('.project'), talk = q('.talk')[0], end = root.scrollHeight;
    if (small) w.push([1.14, hero.t + (hero.b - hero.t) * 0.28], [0.8, hero.t + (hero.b - hero.t) * 0.58], [0.24, hero.b - vh * 0.16]); else w.push([1.1, hero.t + 50], [0.7, hero.t + (hero.b - hero.t) * 0.4], [0.86, hero.t + (hero.b - hero.t) * 0.72]);
    facts.forEach((f, i) => w.push([small ? (i % 2 ? 0.14 : 0.88) : i % 2 ? 0.26 : 0.74, (f.t + f.b) / 2])); w.push([small ? 0.84 : 0.8, (intro.t + intro.b) / 2 - 10]);
    jobs.forEach((j, i) => { const a = i % 2 ? 0.12 : 0.88; w.push([small ? a : i % 2 ? 0.5 : 0.52, (j.t + j.b) / 2], [small ? 1 - a : i % 2 ? 0.8 : 0.2, j.b + vh * 0.09]); });
    w.push([small ? 0.8 : 0.72, talk.t - vh * 0.03], [small ? 0.16 : 0.84, (talk.t + talk.b) / 2], [small ? 0.6 : 0.7, talk.b + vh * 0.05], [0.4, end + vh]);
    w.sort((a, b) => a[1] - b[1]); const pts: [number, number][] = [], g = (i: number) => w[clamp(i, 0, w.length - 1)];
    for (let i = 0; i < w.length - 1; i++) { const n = Math.ceil((w[i + 1][1] - w[i][1]) / 6); for (let k = 0; k < n; k++) { const t = k / n, h = t * t * (3 - 2 * t), y = w[i][1] + (w[i + 1][1] - w[i][1]) * t, x = g(i)[0] + (g(i + 1)[0] - g(i)[0]) * h; pts.push([((x - 0.5) * vw) / unit + Math.sin((y / unit) * 2.3) * (small ? 0.3 : 0.42), -y / unit]); } }
    snake!.path(pts, small ? 9.5 : 11.5, small); spots = plates.map((el) => { const b = box(el); return { el, y: b.t + 30 }; });
  }
  let raf = 0, last = 0, head = 0, v = 0, was = scrollY, look = 0, px = 0.5, py = 0.5, busy = performance.now(), wrote = 0, n = 0, sum = 0, before = 0, done = false, clock = 0, prev = 0;
  const goal = () => { const f = clamp(scrollY / max, 0, 1); return scrollY + vh * (0.66 + (vw < 900 ? 0.09 : -0.08) * f ** 6) + (1 - clamp(scrollY / vh, 0, 1)) * vh * 0.04; };
  function frame(now: number) {
    raf = 0; const gap = now - last, dt = Math.min(0.05, gap / 1000 || 0.016); last = now; clock += dt;
    if (gap < 200 && !done) { n++; sum += gap; if (n === 45) { const ms = sum / 45; if (before && ms > before * 0.88) { snake!.quality = Math.min(1, snake!.quality + 0.2); done = true; } else if (ms > 21 && snake!.quality > 0.5) { before = ms; snake!.quality -= 0.2; } else before = 0; snake!.resize(); n = sum = 0; } }
    const to = goal(); head += (to - head) * (1 - Math.exp(-dt * 12)); if (Math.abs(to - head) > vh * 1.5) head = to - Math.sign(to - head) * vh * 1.5;
    v += ((scrollY - was) / dt / 1000 - v) * (1 - Math.exp(-dt * 14)); was = scrollY;
    const aim = calm ? 0 : clamp((px - 0.5) * 0.7, -0.35, 0.35) + Math.sin(clock * 1.3) * 0.07; look += (aim - look) * (1 - Math.exp(-dt * 7)); const beat = clock % 2.6, tongue = calm ? 0 : beat < 0.5 ? Math.sin((beat / 0.5) * Math.PI) : 0;
    snake!.draw(-head / unit, -(scrollY + vh / 2) / unit, look, calm ? 0 : clock, tongue, clamp(Math.abs(v), 0, 2));
    // the whole page leans with the speed, and a plate jolts when the head gets to it
    if (!calm) { const tilt = +clamp(-v * 3.2, -7, 7).toFixed(1); if (tilt !== wrote) { wrote = tilt; for (const t of near) t.style.setProperty('--v', String(tilt)); }
      for (const s of spots) if ((prev < s.y) !== (head < s.y) && Math.abs(s.y - scrollY - vh / 2) < vh) { s.el.classList.remove('hit'); requestAnimationFrame(() => s.el.classList.add('hit')); } } prev = head;
    if (Math.abs(to - head) > 0.3 || Math.abs(v) > 0.01 || (!calm && now - busy < 15000)) wake();
  }
  function wake() { if (!raf && !document.hidden) raf = requestAnimationFrame(frame); }
  const stir = () => { busy = performance.now(); wake(); }; addEventListener('scroll', stir, { passive: true }); addEventListener('pointermove', (e) => { px = e.clientX / vw; py = e.clientY / vh; stir(); }, { passive: true }); void py; document.addEventListener('visibilitychange', stir);
  const again = () => { measure(); stir(); }; new ResizeObserver(again).observe(document.body); addEventListener('resize', again); document.fonts?.ready.then(again); canvas.addEventListener('webglcontextlost', () => root.classList.remove('drawn'));
  measure(); head = prev = goal(); frame(performance.now()); root.classList.add('drawn');
  (window as { __run?: unknown }).__run = { get quality() { return snake.quality; }, get still() { return Math.abs(goal() - head) < 0.5; }, frame: () => frame(performance.now()), idle: () => (busy = -1e9) };
}
start().catch((e) => console.error(e));
