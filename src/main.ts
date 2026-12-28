import { ahead, clamp, lerp, pinned, smooth } from './gl'; import { Pool, SPLASH, STOPS, type Layout } from './pool'; import './page';
const root = document.documentElement, canvas = document.querySelector<HTMLCanvasElement>('#pool')!, lip = document.querySelector<HTMLElement>('.lip')!, panels = [...document.querySelectorAll<HTMLElement>('.panel')], q = new URLSearchParams(location.search);
const wide = matchMedia('(min-width: 900px)'), calm = matchMedia('(prefers-reduced-motion: reduce)'), IDLE = 60000;
const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !q.has('soft') });

function start(gl: WebGL2RenderingContext) {
  const pool = new Pool(canvas, gl); let W = 0, H = 0, u = 0, v = 0, goal = 0, stop = 0, ready = false, raf = 0, last = 0, busy = performance.now(), live = false, dead = false;
  let rest = 1, dash = 0.8, frames = 0, sum = 0, tries = 0, calmed = 0;
  const layers: ReturnType<Pool['layer']>[] = []; let step = 1;
  /** Scroll positions: the page belongs to the first few pixels, then every fish gets the same stretch. */
  const first = 14, edge = (i: number) => (i <= 0 ? 0 : first + (i - 1) * step), middle = (i: number) => (i <= 0 ? 0 : edge(i) + step * (i === STOPS ? 0.5 : 0.35));
  const go = (i: number, smoothly = true) => scrollTo({ top: middle(i), behavior: smoothly && !calm.matches ? 'smooth' : 'instant' });

  function read() {
    const y = Math.max(0, scrollY); let i = 0; while (i < STOPS && y > edge(i + 1)) i++;
    stop = i; goal = i + (i > 0 && i < STOPS ? 0.05 * smooth(0.1, 1, (y - edge(i)) / step) : 0); busy = performance.now(); wake();
  }
  function place() {
    W = innerWidth; H = canvas.parentElement!.clientHeight; const w = wide.matches, x = lip.offsetLeft, y = lip.offsetTop;
    const L: Layout = w ? { left: x, top: y, bottom: null, house: { x: x - 104, y: 158, size: Math.min(0.92, 740 / H) }, wide: true } : { left: null, top: null, bottom: y, house: { x: W - Math.max(50, W * 0.12), y: y + 74, size: (0.55 * 844) / H }, wide: false };
    pool.resize(W, H, Math.min(devicePixelRatio || 1, w ? 1.5 : 2), L); for (let i = 0; i <= STOPS; i++) layers[i] = pool.layer(i);
    step = Math.round(H * 0.8); document.body.style.height = `${Math.ceil(edge(STOPS) + step * 0.6 + H)}px`;
  }
  function show() {
    root.classList.toggle('under', u > 0.42); const at = Math.round(u);
    panels.forEach((p, i) => {
      const d = Math.abs(u - i), o = i === 0 ? 1 - smooth(0.455, 0.5, u) : i > u ? 1 - (i === 1 ? smooth(0.12, 0.4, d) : smooth(0.4, 0.74, d)) : 1 - (wide.matches ? smooth(0.25, 0.6, d) : smooth(0.14, 0.38, d)), on = o > 0.004;
      p.classList.toggle('off', i !== at || d > 0.3); if (!on) { p.style.opacity = '0'; return; } p.style.opacity = o > 0.996 ? '' : o.toFixed(3);
      const [c, a, b, n] = layers[i]!; if (i && d > 0.001 && !ahead(pool.now, c, a)) { p.style.opacity = '0'; return; } p.style.transform = d < 0.0004 ? '' : pinned(pool.now, c, a, b, n, W, H);
    });
  }
  function frame(now: number) {
    raf = 0; if (dead || document.hidden) return; const gap = now - last, moving = Math.abs(goal - u) > 0.0004 || Math.abs(v) > 0.0008;
    if (!moving && now - busy > 6000 && gap < 30) return wake(); // quiet water needs half the frames
    last = now; const dt = Math.min(gap, 50) / 1000;
    if (calm.matches) { u = goal = stop; v = 0; }
    else if (moving) { const w = u < 1 && goal <= 1.1 ? 3.7 : 3.3, n = 4; for (let k = 0; k < n; k++) { const h = dt / n; v += (w * w * (goal - u) - 2 * w * v) * h; u += v * h; } u = clamp(u, 0, STOPS); if (Math.abs(goal - u) < 0.0004 && Math.abs(v) < 0.0008) { u = goal; v = 0; } }
    pace(gap, moving); pool.scale = lerp(rest, Math.min(dash, rest), smooth(0.03, 0.4, Math.abs(v))); pool.draw(u, calm.matches ? 0 : dt); show(); document.body.classList.toggle('moving', moving); if (!canvas.dataset.ready) canvas.dataset.ready = '';
    if (!calm.matches && (moving || now - busy < IDLE)) wake();
  }
  /** Fewer pixels when the device cannot keep up, and back again if that did not help. */
  function pace(gap: number, moving: boolean) {
    if (gap > 400 || (!moving && performance.now() - busy > 5000)) return; frames++; sum += gap; if (sum < 900) return; const ms = sum / frames; frames = sum = 0;
    if (moving) dash = ms > 22 ? Math.max(0.5, dash - 0.1) : ms < 17.5 ? Math.min(1, dash + 0.04) : dash;
    else if (ms > 38 && tries < 3) { tries++; rest = Math.max(0.7, rest - 0.15); } else if (ms < 30 && rest < 1 && ++calmed > 8) { calmed = 0; rest = Math.min(1, rest + 0.15); }
  }
  function wake() { if (ready && !raf && live) raf = requestAnimationFrame(frame); }
  /** Text that does not fit on one screen (very large type, a phone on its side) gets the ordinary page instead. */
  function fit() {
    root.classList.add('live'); live = true; panels.forEach((p) => { p.style.transform = ''; }); place();
    if (panels.some((p) => p.scrollHeight > H + 2)) { live = false; root.classList.remove('live', 'under'); document.body.style.height = ''; panels.forEach((p) => { p.style.transform = p.style.opacity = ''; p.classList.remove('off'); }); u = v = goal = stop = 0; pool.scale = 1; if (ready) { pool.draw(0, 0); canvas.dataset.ready = ''; } return; }
    read(); show();
  }
  fit(); document.fonts.ready.then(fit);
  const passive = { passive: true } as const; let from: { x: number; y: number } | null = null;
  addEventListener('scroll', () => live && read(), passive); let late = 0; addEventListener('resize', () => { clearTimeout(late); late = window.setTimeout(() => { if (innerWidth !== W || Math.abs(innerHeight - H) > 90 || wide.matches) fit(); }, 80); });
  addEventListener('pointermove', (e) => { busy = performance.now(); wake(); if (u > 0.3 || !live) { from = null; return; } const d = from ? Math.hypot(e.clientX - from.x, e.clientY - from.y) : 0; if (from && d < 7) return; if (from && d < 260) pool.stroke(from.x, from.y, e.clientX, e.clientY, Math.min(0.02, 0.006 + d * 0.0003)); from = { x: e.clientX, y: e.clientY }; }, passive);
  addEventListener('pointerdown', (e) => { busy = performance.now(); if (u < 0.3 && live) pool.stroke(e.clientX, e.clientY, e.clientX + 1, e.clientY, 0.045); wake(); }, passive);
  addEventListener('keydown', () => { busy = performance.now(); wake(); }, passive); document.addEventListener('visibilitychange', () => { last = performance.now(); wake(); }); calm.addEventListener('change', wake);
  document.addEventListener('click', (e) => { const a = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]'); if (!a || !live) return; const p = document.getElementById(a.hash.slice(1)); if (!p?.dataset.stop) return; e.preventDefault(); go(+p.dataset.stop); history.replaceState(null, '', a.hash === '#top' ? location.pathname + location.search : a.hash); if (a.classList.contains('skip')) p.querySelector<HTMLElement>('a:not([tabindex]), button')?.focus({ preventScroll: true }); });
  document.addEventListener('focusin', (e) => { const p = (e.target as Element).closest<HTMLElement>('.panel'); if (live && p && +p.dataset.stop! !== stop) go(+p.dataset.stop!); });
  canvas.addEventListener('webglcontextlost', () => { dead = true; root.classList.remove('live', 'under'); document.body.style.height = ''; panels.forEach((p) => { p.style.transform = p.style.opacity = ''; }); delete canvas.dataset.ready; });
  const hash = document.getElementById(location.hash.slice(1)); if (hash?.dataset.stop && live) { go(+hash.dataset.stop, false); u = goal = +hash.dataset.stop; }
  pool.load(new URL(import.meta.env.BASE_URL + 'pool/', location.href.replace(/(et|ru)\/[^/]*$/, '')).href).then(async () => {
    // Draw both worlds once, very small, so nothing has to be prepared in the middle of the dive.
    pool.scale = 0.05; pool.draw(1, 0); pool.draw(SPLASH, 0); const px = new Uint8Array(4), wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); wait(); pool.scale = 1; const took = [0, 1, 2].map(() => { const t = performance.now(); pool.draw(1, 0); wait(); return performance.now() - t; }); dash = Math.min(...took) > 9 ? 0.62 : 1; ready = true; document.querySelectorAll('img').forEach((i) => void i.decode().catch(() => {})); last = performance.now(); if (live) { u = goal = stop; wake(); } else { pool.draw(0, 0); canvas.dataset.ready = ''; }
    Object.assign(window, { __run: { get still() { return Math.abs(goal - u) < 0.001; }, get u() { return u; }, get stop() { return stop; }, get scale() { return pool.scale; }, pool, go, seek(x: number, t = pool.time) { cancelAnimationFrame(raf); raf = -1; u = goal = x; pool.time = t; pool.scale = 1; pool.draw(x, 0.016); show(); canvas.dataset.ready = ''; }, tired() { busy = -1e6; }, get awake() { return raf > 0; }, resume() { raf = 0; wake(); } } });
  }).catch((e) => { console.error(e); dead = true; root.classList.remove('live', 'under'); document.body.style.height = ''; });
}
if (gl) try { start(gl); } catch (e) { console.error(e); root.classList.remove('live'); }
