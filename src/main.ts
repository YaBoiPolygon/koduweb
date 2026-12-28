import { Mesh, Path, Shade, cast, even, layOut, pegs, peg, shadowOf, sweep, R, type Chunk, type V3 } from './track';
import { programs, texture, type Programs } from './gl';
import './page';

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!, all = <T extends HTMLElement>(s: string) => [...document.querySelectorAll<T>(s)];
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a: number, b: number, t: number) => a + (b - a) * t, smooth = (x: number) => { x = clamp(x); return x * x * (3 - 2 * x); };
type M4 = number[]; // column-major
const mul = (a: M4, b: M4): M4 => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const move = (x: number, y: number, z: number): M4 => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
const turnY = (a: number): M4 => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; };
const turnX = (a: number): M4 => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };
/** Inverse of a rotation plus a shift. */
const back = (m: M4): M4 => { const [a, b, c, , d, e, f, , g, h, i, , x, y, z] = m; return [a, d, g, 0, b, e, h, 0, c, f, i, 0, -(a * x + b * y + c * z), -(d * x + e * y + f * z), -(g * x + h * y + i * z), 1]; };

/** How many units of the track fit the height of the window, and how far the camera stands for that. */
let TALL = 9, FAR = 0;
const HALF = Math.tan((16 * Math.PI) / 180), TILT = 0.34, NEAR_CARD = 6;

/** The ride: out of the door, a corkscrew, along the wall, a corkscrew the other way, and off to the right. */
const RIDE: [number, number, number?][] = [
  [1.9, 0, 0.16], [2.1, 88], [0.7, 0], [8.8, 360], [1.5, 0], [1.5, 42], [1.9, 0], [1.5, -42], [0.8, 0],
  [4.3, -180], [3.2, 0], [4.3, -180], [0.4, 0], [8.2, -360], [2.0, 0], [4.3, -180], [2.2, 0], [1.4, 24], [1.4, -24], [0.4, 0], [4.5, -180], [24, 0],
];
const ride = new Path(layOut([0, 0, -0.75], 0, RIDE));
/** Where the marble is, how the camera stands, and where the marble sits on screen (-1…1), for: start, four cards, end. */
type Pose = { s: number; yaw: number; pitch: number; dist: number; x: number; y: number };
const WIDE: Pose[] = [
  { s: 0.55, yaw: 0.36, pitch: 0.3, dist: 13.4, x: 0.4, y: 0.06 },
  { s: 8.6, yaw: -0.42, pitch: 0.46, dist: 8.4, x: -0.42, y: 0.12 }, { s: 22.8, yaw: 0.5, pitch: 0.36, dist: 7.6, x: 0.42, y: 0.14 },
  { s: 36, yaw: -0.5, pitch: 0.5, dist: 8.2, x: -0.44, y: 0.1 }, { s: 48, yaw: 0.46, pitch: 0.34, dist: 7.6, x: 0.42, y: 0.1 },
  { s: 68, yaw: 0, pitch: TILT, dist: 15.7, x: 0, y: 0 },
];
const TALLP: Pose[] = WIDE.map((p, i) => (i === 5 ? p : i === 0 ? { ...p, yaw: 0.3, dist: 14, x: 0.08, y: -0.24 } : { ...p, dist: p.dist * 1.12, x: 0, y: 0.42, yaw: p.yaw * 0.8 }));

const canvas = $<HTMLCanvasElement>('#run'), root = document.documentElement, stage = $('.stage'), rideEl = $('.ride'), cards = all('.card'), hero = $('.hero'), house = $<HTMLButtonElement>('.house');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

async function start() {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !location.search.includes('soft') });
  if (!gl) return;
  const base = new URL(import.meta.env.BASE_URL === './' ? (document.documentElement.lang === 'en' ? './' : '../') : '/', location.href), file = (f: string) => new URL('run/' + f, base).href;
  const [pr, wood, props, light, bin] = await Promise.all([programs(gl), texture(gl, file('wood.webp'), true), texture(gl, file('props.webp'), false), texture(gl, file('light.webp'), false), fetch(file('props.bin')).then((r) => r.arrayBuffer())]);
  run(gl, pr, { wood, props, light }, bin);
}

function run(gl: WebGL2RenderingContext, pr: Programs, tex: Record<'wood' | 'props' | 'light', WebGLTexture>, bin: ArrayBuffer) {
  const live = !calm.matches; if (live) root.classList.add('live');
  // ---- buffers
  const buf = (kind: number, data: AllowSharedBufferSource | null, b = gl.createBuffer(), use: number = gl.STATIC_DRAW) => { gl.bindBuffer(kind, b); gl.bufferData(kind, data as never, use); return b; };
  const vao = (f: () => void) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); f(); gl.bindVertexArray(null); return v; };
  const attr = (i: number, n: number, type: number, norm: boolean, stride: number, off: number) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, norm, stride, off); };
  const model = () => { const vb = gl.createBuffer(), ib = gl.createBuffer(); return { vb, ib, n: 0, parts: [] as Chunk[], vao: vao(() => { gl.bindBuffer(gl.ARRAY_BUFFER, vb); attr(0, 3, gl.FLOAT, false, 40, 0); attr(1, 3, gl.FLOAT, false, 40, 12); attr(2, 4, gl.FLOAT, false, 40, 24); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); }) }; };
  const shadeModel = () => { const vb = gl.createBuffer(), ib = gl.createBuffer(); return { vb, ib, n: 0, parts: [] as Chunk[], vao: vao(() => { gl.bindBuffer(gl.ARRAY_BUFFER, vb); attr(0, 3, gl.FLOAT, false, 20, 0); attr(1, 2, gl.FLOAT, false, 20, 12); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); }) }; };
  type Model = ReturnType<typeof model>;
  const fill = (m: Model, d: { v: number[]; i: number[]; parts?: Chunk[] }) => { gl.bindVertexArray(null); buf(gl.ARRAY_BUFFER, new Float32Array(d.v), m.vb); buf(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(d.i), m.ib); m.n = d.i.length; m.parts = d.parts ?? []; };
  const head = new Uint32Array(bin, 0, 6), [N, K] = head, uvAt = Math.ceil((24 + N * 6) / 4) * 4, part = { house: [head[2], head[3]], bowl: [head[4], head[5]] };
  const propVao = vao(() => { buf(gl.ARRAY_BUFFER, new Uint8Array(bin, 24, N * 6)); attr(0, 3, gl.SHORT, true, 6, 0); buf(gl.ARRAY_BUFFER, new Uint8Array(bin, uvAt, N * 4)); attr(1, 2, gl.UNSIGNED_SHORT, true, 4, 0); buf(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(bin, uvAt + N * 4, K * 2)); });
  const ball: number[] = [], bi: number[] = [], BU = 28, BV = 18; for (let v = 0; v <= BV; v++) for (let u = 0; u <= BU; u++) { const a = (v / BV) * Math.PI, b = (u / BU) * 2 * Math.PI; ball.push(Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)); }
  for (let v = 0; v < BV; v++) for (let u = 0; u < BU; u++) { const a = v * (BU + 1) + u; bi.push(a, a + 1, a + BU + 1, a + 1, a + BU + 2, a + BU + 1); }
  const ballVao = vao(() => { buf(gl.ARRAY_BUFFER, new Float32Array(ball)); attr(0, 3, gl.FLOAT, false, 12, 0); buf(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(bi)); });
  const rideModel = model(), restModel = model(), rideShade = shadeModel(), restShade = shadeModel();
  { const m = new Mesh(); sweep(m, ride, false); pegs(m, ride); fill(rideModel, m); const s = new Shade(); shadowOf(s, ride);
    const hb: [number, number, number, number, number][] = []; for (let i = 0; i <= 20; i++) { const y = -1.05 + (3.7 * i) / 20, w = y < 1.1 ? 1.32 : 1.6 * (1 - (y - 0.95) / 1.75), [x, yy] = cast([0, y, -0.1]); hb.push([x, yy, Math.max(0.02, w), 0.3, i === 0 || i === 20 ? 0 : 0.36]); } s.band(hb); fill(rideShade, s); }

  // ---- page measurements → world
  const end = ride.at(WIDE[5].s).p; let vw = 1, vh = 1, unit = 100, rideTop = 0, rideLen = 1, release = 0, docH = 1, poses = WIDE, ratio = 1, quality = 1;
  type Run = { path: Path; from: number; to: number }; let runs: Run[] = [], bowl: V3 = [0, 0, 0];
  const cos = Math.cos(TILT), tan = Math.tan(TILT);
  /** World height of a spot on the page, once the page scrolls plainly past the camera. */
  const worldY = (doc: number) => end[1] - (doc - release) / (unit * cos);
  const place = (el: HTMLElement) => { const r = el.getBoundingClientRect(); return { x: (r.left + r.width / 2 - vw / 2) / unit, y: r.top + scrollY + r.height / 2, h: r.height }; };
  let shape = '';
  function measure() {
    vw = canvas.clientWidth; vh = canvas.clientHeight; const upright = vw / vh < 1; TALL = upright ? 10.6 : 9; FAR = TALL / 2 / HALF; unit = vh / TALL; poses = (upright ? TALLP : WIDE).map((p) => ({ ...p })); poses[5].dist = FAR;
    if (upright && live) { // the house takes the room that the headline leaves
      const top = hero.offsetTop + hero.offsetHeight + 8, px = Math.min((vh - top) / 5.6, vw / 3.9); poses[0].dist = vh / 2 / HALF / px; poses[0].y = 1 - (top + 3.1 * px) / (vh / 2);
      Object.assign(house.style, { left: `${vw * 0.54 - 1.7 * px}px`, top: `${top}px`, width: `${3.2 * px}px`, height: `${4 * px}px` });
    } else house.style.cssText = '';
    ratio = Math.min(devicePixelRatio || 1, vw < 700 ? 2 : 1.5); size();
    rideTop = rideEl.offsetTop; rideLen = rideEl.offsetHeight - (live ? stage.offsetHeight : vh); release = rideTop + rideLen + vh / 2; docH = root.scrollHeight;
    if (live) { stage.style.perspective = `${(FAR * unit).toFixed(1)}px`; stage.style.perspectiveOrigin = `50% ${vh / 2}px`; } cards.forEach((c, i) => { spots[i] = [c.offsetLeft + c.offsetWidth / 2 - vw / 2, c.offsetTop + c.offsetHeight / 2 - vh / 2]; });
    const gaps = all('.gap').map(place), b = place($('.bowl')), key = [vw, vh, ...gaps.map((g) => g.y | 0), b.x.toFixed(2), b.y | 0].join(); if (key === shape || !live) return; shape = key;
    const m = new Mesh(), sh = new Shade(), side = vw / unit / 2 + 2.4, X = end[0]; runs = [];
    gaps.forEach((g, i) => {
      const y = worldY(g.y); let path: Path;
      if (i === 0) { const w = side - 1.7; path = new Path(layOut([X + side + 0.6, y + 0.26 * (w + 4.4) + 1.6, 0.5], -90, [[w, 0], [0.9, 12], [0.9, -12], [8.4, 360], [w + 3, 0]], 0.24)); }
      else if (i === 1) { const w = side - 2.1; path = new Path(layOut([X - side - 0.6, y + 0.2 * (w + 3) + 0.7, 0.5], 90, [[w, 0], [1.6, -62], [1.5, 0], [2.6, 112], [1.6, 0], [1.4, -50], [w + 3, 0]], 0.2)); }
      else {
        bowl = [X + b.x, worldY(b.y) + 0.9 * tan, 0.9]; const [bx, by, bz] = bowl, x1 = bx + 0.75, len = X + side + 0.6 - x1, wood = layOut([x1 + len, by + 0.72 + len * 0.2, bz], -90, [[len * 1.02, 0]], 0.2), t = wood[wood.length - 1], free: V3[] = [t];
        for (let k = 1; k <= 14; k++) { const q = k / 14; free.push([t[0] - 1.35 * q, t[1] - 0.2 * q - 0.78 * q * q, bz + 0.12 * q]); }
        const l = free[free.length - 1], r0 = Math.hypot(l[0] - bx, l[2] - bz), a0 = Math.atan2(l[2] - bz, l[0] - bx);
        for (let k = 1; k <= 170; k++) { const q = k / 170, r = r0 * (1 - q) ** 0.8 * (1 + 0.55 * Math.sin(Math.PI * Math.min(1, q * 2.2)) * (1 - q)), a = a0 + q * 15; free.push([bx + Math.cos(a) * r, mix(by - 0.87 + R + 0.2 * r * r, l[1], (1 - q) ** 14), bz + Math.sin(a) * r]); }
        path = new Path([...wood, ...even(free).slice(1)], wood.length);
        for (const dx of [-0.6, 0.6]) peg(m, [bx + dx, by - 1.06, bz + 0.3], 0.1);
        const bb: [number, number, number, number, number][] = [], [cx, cy] = cast([bx, by - 0.45, bz]); for (let k = 0; k <= 18; k++) { const q = -1 + k / 9, e = Math.sqrt(1 - q * q); bb.push([cx + q * 1.95, cy + q * 0.05, Math.max(0.03, 0.95 * e), 0.5, 0.34 * Math.min(1, e * 2)]); } sh.band(bb);
      }
      sweep(m, path, i === 2); pegs(m, path, 38, 30); shadowOf(sh, path);
      const mid = g.y - vh / 2; runs.push({ path, from: mid - vh * 0.62, to: i === 2 ? docH - vh : mid + vh * 0.5 });
    });
    fill(restModel, m); fill(restShade, sh);
  }
  const size = () => { const w = Math.round(vw * ratio * quality), h = Math.round(vh * ratio * quality); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } };

  // ---- camera
  const spots: [number, number][] = []; let peekX = 0, peekY = 0, aimX = 0, aimY = 0;
  function view(p: Pose, at: V3, look = 0): M4 { const hh = p.dist * HALF; return mul(move(p.x * hh * (vw / vh), p.y * hh, -p.dist), mul(turnX(p.pitch + peekY * look), mul(turnY(p.yaw + peekX * look), move(-at[0], -at[1], -at[2])))); }
  const eased = (u: number) => { const k = Math.min(4, Math.floor(u)), t = u - k; return k + 0.16 * t + 0.84 * t * t * t * (t * (t * 6 - 15) + 10); };
  function pose(u: number): Pose { // smooth through every key
    const k = Math.min(4, Math.floor(u)), t = u - k, g = (i: number) => poses[clamp(i, 0, 5)], o = {} as Pose;
    for (const f of ['s', 'yaw', 'pitch', 'dist', 'x', 'y'] as const) { const b = g(k)[f], c = g(k + 1)[f]; o[f] = b + (c - b) * t; } return o;
  }
  /** What the camera follows: the marble at the start, the middle of the page at the end. */
  const focus = (u: number, s: number, scroll: number): V3 => { const p = ride.at(s).p, w = smooth(u - 4), y = worldY(scroll + vh / 2); return [mix(p[0], end[0], w), mix(p[1], y, w), mix(p[2], 0, w)]; };
  const eyeOf = (m: M4): V3 => { const b = back(m); return [b[12], b[13], b[14]]; };

  // ---- marbles
  type Loose = { s: number; v: number; age: number; c: number }; const loose: Loose[] = [], COLOURS: [V3, V3][] = [[[0.7, 0.7, 0.69], [0.012, 0.012, 0.018]], [[0.012, 0.013, 0.02], [0.85, 0.85, 0.85]], [[0.05, 0.15, 0.62], [0.9, 0.9, 0.9]], [[0.82, 0.46, 0.03], [0.95, 0.9, 0.8]]];
  let next = 1; const drop = () => { if (loose.length < 5) loose.push({ s: 1.0, v: 0.5, age: 0, c: 1 + (next++ % 3) }); wake(); };
  house.addEventListener('click', drop);
  type Ball = { p: V3; r: number; m: number[]; c: number; dim: number };
  function ballAt(path: Path, s: number, c: number, r = R, dim = 1): Ball {
    const f = path.at(s), a = -s / R, co = Math.cos(a), si = Math.sin(a), { side: x, up: y, dir: d } = f, col = (i: number) => [x[i], y[i] * co - d[i] * si, y[i] * si + d[i] * co];
    const [a0, a1, a2] = [col(0), col(1), col(2)], lift = s / 0.1 >= path.solid ? 0 : 0.02;
    return { p: [f.p[0] + y[0] * lift, f.p[1] + y[1] * lift, f.p[2] + y[2] * lift], r, m: [a0[0], a1[0], a2[0], a0[1], a1[1], a2[1], a0[2], a1[2], a2[2]], c, dim };
  }

  // ---- drawing
  gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0);
  const use = (k: keyof Programs, M: M4) => { const { p, u } = pr[k]; gl.useProgram(p); gl.uniformMatrix4fv(u.M, false, M); return u; };
  /** Is this ball-shaped piece of space in the picture? */
  const seen = (V: M4, { c: [x, y, z], r }: Chunk) => { const d = -(V[2] * x + V[6] * y + V[10] * z + V[14]), sx = Math.abs(V[0] * x + V[4] * y + V[8] * z + V[12]), sy = Math.abs(V[1] * x + V[5] * y + V[9] * z + V[13]), a = vw / vh, k = HALF * a; return d > -r && sx - d * k < r * Math.hypot(1, k) && sy - d * HALF < r * Math.hypot(1, HALF); };
  function draw(V: M4, balls: Ball[], showRide: boolean, showRest: boolean) {
    const near = 0.8, far = 40, f = 1 / HALF, P = [f / (vw / vh), 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0], M = mul(P, V), E = eyeOf(V);
    gl.viewport(0, 0, canvas.width, canvas.height); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.depthMask(false); use('shade', M); // shadows never add up where two overlap
    for (const [on, m] of [[showRide, rideShade], [showRest, restShade]] as const) if (on && m.n) { gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); }
    gl.disable(gl.BLEND); gl.depthMask(true); const B = new Float32Array(24); balls.slice(0, 6).forEach((b, i) => B.set([...b.p, b.r], i * 4));
    let u = use('ball', M); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.light); gl.uniform3fv(u.E, E); gl.bindVertexArray(ballVao);
    for (const b of balls) { gl.uniformMatrix3fv(u.O, false, b.m); gl.uniform4f(u.C, ...b.p, b.r); gl.uniform3fv(u.A, COLOURS[b.c][0]); gl.uniform3fv(u.K, COLOURS[b.c][1]); gl.uniform1f(u.dim, b.dim); gl.drawElements(gl.TRIANGLES, bi.length, gl.UNSIGNED_SHORT, 0); }
    u = use('wood', M); gl.bindTexture(gl.TEXTURE_2D, tex.wood); gl.uniform4fv(u.B, B); gl.uniform3fv(u.E, E);
    for (const [on, m] of [[showRide, rideModel], [showRest, restModel]] as const) if (on && m.n) { gl.bindVertexArray(m.vao); let at = 0, n = 0; for (const c of [...m.parts, null]) { const see = c && seen(V, c); if (see && at + n === c.at) n += c.n; else { if (n) gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_INT, at * 4); at = see ? c.at : 0; n = see ? c.n : 0; } } }
    u = use('prop', M); gl.bindTexture(gl.TEXTURE_2D, tex.props); gl.uniform4fv(u.B, B); gl.bindVertexArray(propVao);
    const prop = (k: 'house' | 'bowl', at: V3) => { gl.uniform3fv(u.at, at); gl.drawElements(gl.TRIANGLES, part[k][1], gl.UNSIGNED_SHORT, part[k][0] * 2); };
    if (showRide) prop('house', [0, 0, 0]); if (showRest) prop('bowl', bowl);
  }

  // ---- cards: real pieces of the page, hung in the same space as the track
  const show = (el: HTMLElement, a: number) => { const v = a > 0.01; el.style.visibility = v ? 'visible' : 'hidden'; el.style.opacity = a.toFixed(3); el.style.pointerEvents = a > 0.5 ? '' : 'none'; };
  function hang(V: M4, u: number) {
    const k = (FAR / NEAR_CARD) * unit;
    cards.forEach((el, i) => {
      const d = u - (i + 1), a = d < 0 ? smooth((d + 0.62) / 0.4) : smooth((0.52 - d) / 0.3); show(el, a); if (a <= 0.01) return;
      const at = poses[i + 1], hold = view(at, focus(i + 1, at.s, 0)), A = mul(V, back(hold)); // how far the camera has moved since this card hung still
      const [x, y] = spots[i], F = (m: M4) => m.map((v, j) => ((j % 4 === 1) !== ((j / 4 | 0) === 1) ? -v : v)); const Q = [...A]; Q[12] *= k; Q[13] *= k; Q[14] *= k;
      const C = mul(move(0, 0, FAR * unit), mul(F(Q), move(x, y, -FAR * unit))); C[12] -= x; C[13] -= y;
      // transform-origin is the card's own centre; perspective needs the stage's centre, so the matrix is moved there and back
      el.style.transform = C[15] && Math.abs(d) < 0.004 ? 'none' : `matrix3d(${mul(C, move(0, 0, 0)).map((v) => +v.toFixed(5)).join()})`;
    });
    const h = 1 - smooth(u / 0.34); show(hero, h); hero.style.transform = u > 0.001 ? `translate3d(0,${(-u * vh * 0.5).toFixed(1)}px,0)` : ''; house.style.visibility = u < 0.1 ? '' : 'hidden';
  }

  // ---- the loop runs only while something moves
  let raf = 0, last = 0, at = scrollY, slow = 0, count = 0, before = 0, settled = false, touched = performance.now(), auto = 1.2;
  function frame(now: number) {
    raf = 0; const gapMs = now - last, dt = Math.min(0.05, gapMs / 1000 || 0.016); last = now;
    // Too slow? Draw fewer pixels, and keep that only if it really helped: on a busy computer the picture is not what is slow.
    if (gapMs < 200 && !settled) { count++; slow += gapMs; if (count === 45) { const ms = slow / 45; if (before && ms > before * 0.88) { quality = Math.min(1, quality + 0.2); settled = true; size(); } else if (ms > 21 && quality > 0.5) { before = ms; quality -= 0.2; size(); } else before = 0; count = slow = 0; } }
    at += (scrollY - at) * (1 - Math.exp(-dt * 11)); if (Math.abs(scrollY - at) < 0.2 || !live) at = scrollY;
    peekX += (aimX - peekX) * (1 - Math.exp(-dt * 5)); peekY += (aimY - peekY) * (1 - Math.exp(-dt * 5));
    const u = eased(clamp((at - rideTop) / rideLen) * 5), p = pose(u), s = Math.min(ride.length - 1, p.s + Math.max(0, at - rideTop - rideLen) / unit * 1.9), scroll = u > 4 ? mix(at, scrollY, smooth(u - 4)) : at, V = view(p, focus(u, s, scroll), 1 - smooth(u - 4)), tip = runs[2] ? 0.42 * smooth(((at - runs[2].from) / (runs[2].to - runs[2].from) - 0.35) / 0.5) : 0, past = scrollY > rideTop + rideLen + vh * 1.2;
    const atHome = live && at < rideTop + rideLen * 0.12 && now - touched < 60000; if (atHome) { auto -= dt; if (auto < 0) { auto = 5.5; drop(); } }
    const balls: Ball[] = [];
    if (!past) balls.push(ballAt(ride, s, 0, R, mix(0.55, 1, smooth((s - 0.5) / 0.9))));
    for (const b of loose) { const sl = -ride.at(b.s).dir[1]; b.v += (9 * sl - 0.62 * b.v) * dt; b.s += b.v * dt; b.age += dt; const r = R * Math.min(smooth(b.age / 0.3), smooth((ride.length - 1 - b.s) / 2)); if (!past) balls.push(ballAt(ride, b.s, b.c, Math.max(0.001, r), mix(0.5, 1, smooth((b.s - 0.9) / 0.6)))); }
    for (let i = loose.length - 1; i >= 0; i--) if (loose[i].s > ride.length - 1.2) loose.splice(i, 1);
    for (const r of runs) { const t = (at - r.from) / (r.to - r.from); if (t > 0 && (t < 1 || r === runs[2])) balls.push(ballAt(r.path, clamp(t) * r.path.length, 0)); }
    // at the end the camera leans over the bowl
    if (past) loose.length = 0;
    draw(tip > 0 ? mul(V, mul(move(...bowl), mul(turnX(tip), move(-bowl[0], -bowl[1], -bowl[2])))) : V, balls, !past, u > 4.2); if (live) hang(V, u);
    if (at !== scrollY || loose.length || atHome || Math.abs(aimX - peekX) + Math.abs(aimY - peekY) > 0.002) wake();
  }
  function wake() { if (!raf && !document.hidden) { raf = requestAnimationFrame(frame); } }
  addEventListener('scroll', () => { touched = performance.now(); wake(); }, { passive: true });
  addEventListener('pointermove', (e) => { touched = performance.now(); if (e.pointerType !== 'mouse' || !live) return; aimX = (e.clientX / vw - 0.5) * 0.16; aimY = (e.clientY / vh - 0.5) * 0.1; if (scrollY < rideTop + rideLen) wake(); }, { passive: true });
  document.addEventListener('visibilitychange', wake); canvas.addEventListener('webglcontextlost', () => root.classList.remove('live', 'drawn'));
  const again = () => { measure(); wake(); }; new ResizeObserver(again).observe(document.body); addEventListener('resize', again); document.fonts?.ready.then(again);
  measure(); at = scrollY; frame(performance.now()); root.classList.add('drawn'); (window as { __run?: unknown }).__run = { get quality() { return quality; }, get still() { return at === scrollY; }, bench(q: number) { const was = quality, px = new Uint8Array(4), t: number[] = []; quality = q; size(); settled = true; for (let i = 0; i < 40; i++) { const a = performance.now(); at = scrollY; frame(a); const c = performance.now(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); t.push(performance.now() - a, c - a); } quality = was; size(); const mid = (o: number) => t.filter((_, i) => i % 2 === o).sort((x, y) => x - y)[14].toFixed(1); return { total: mid(0), script: mid(1) }; } };
}
start().catch((e) => { console.error(e); root.classList.remove('live'); });
