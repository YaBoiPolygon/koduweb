import { at, camera, clamp, lerp, picture, program, smooth, target, type Cam, type M4, type Pose, type Prog, type Target, type V3 } from './gl';
import * as S from './shaders';

/** Where things sit on the page, in CSS pixels; null when the pool runs off that side. */
export interface Layout { left: number | null; top: number | null; bottom: number | null; house: { x: number; y: number; size: number } | null; wide: boolean }
const LEVEL = -0.34, DEPTH = 2.5, RAD = Math.PI / 180, STEP = 1 / 60;
const norm = (v: V3): V3 => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const SUN = norm([-0.5, 0.76, -0.42]), SUNW: V3 = (() => { const y = Math.sqrt(1 - 0.75 ** 2 * (1 - SUN[1] ** 2)); return [SUN[0] * 0.75, y, SUN[2] * 0.75]; })();
/** When the lens meets the water, on the way from the page (0) to the first fish (1). */
export const SPLASH = 0.52;
export const STOPS = 4;

/** A smooth curve through keys [time, value]. */
function keys(k: [number, number][], t: number) {
  const n = k.length; if (t <= k[0]![0]) return k[0]![1]; if (t >= k[n - 1]![0]) return k[n - 1]![1]; let i = 0; while (k[i + 1]![0] < t) i++;
  const d = (j: number) => (k[j + 1]![1] - k[j]![1]) / (k[j + 1]![0] - k[j]![0]), m = (j: number) => { if (j === 0 || j === n - 1) return 0; const a = d(j - 1), b = d(j); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); };
  const [t0, a] = k[i]!, [t1, b] = k[i + 1]!, h = t1 - t0, s = (t - t0) / h; return (2 * s ** 3 - 3 * s * s + 1) * a + (s ** 3 - 2 * s * s + s) * h * m(i) + (3 * s * s - 2 * s ** 3) * b + (s ** 3 - s * s) * h * m(i + 1);
}
const turn = (a: number, b: number, t: number) => a + (((((b - a) % 6.28318) + 9.42478) % 6.28318) - 3.14159) * t;

interface Fish { skin: number; pos: V3; head: number; pitch: number; roll: number; size: number; phase: number; power: number; bend: number; fins: number }
const SKINS = ['cor', 'portfolio', 'ibfy', 'yours'], FIN: [V3, V3][] = [[[0.95, 0.72, 0.32], [0.62, 0.30, 0.06]], [[0.80, 0.86, 0.92], [0.62, 0.20, 0.06]], [[0.92, 0.42, 0.14], [0.03, 0.025, 0.03]], [[0.93, 0.95, 0.95], [0.86, 0.85, 0.82]]], SHEEN = [1.15, 0.8, 1.25, 1.0];

export class Pool {
  readonly gl: WebGL2RenderingContext;
  private pr!: Record<'sim' | 'caustic' | 'above' | 'below' | 'koi' | 'dots' | 'house', Prog>;
  private tex: Record<string, WebGLTexture> = {};
  private vao!: Record<'full' | 'net' | 'koi' | 'dots' | 'house', WebGLVertexArrayObject>;
  private count = { net: 0, koi: 0, body: 0, house: 0, dots: 0 };
  private sim: [Target, Target] | null = null; private caustic!: Target; private koiMap!: Target;
  private fbo: { f: WebGLFramebuffer; c: WebGLRenderbuffer; d: WebGLRenderbuffer; r: Target | null } | null = null;
  private pushes: { a: [number, number]; b: [number, number]; r: number; s: number }[] = [];
  private domain = [0, 0, 1, 1]; private lit = [0, 0, 1, 1]; private pool = [0, 0, 1, 1]; private grid: [number, number] = [1, 1]; private house = [0, 0, 1, 0]; private houseSize = 0;
  private view = { x0: 0, x1: 1, z0: 0, z1: 1 }; private enter: [number, number] = [0, 0]; private stops: Pose[] = []; private at: [number, number, number][] = [];
  private owed = 0; private wide = true; private fish: Fish[] = [];
  w = 1; h = 1; pw = 1; ph = 1; time = 40; scale = 1; samples = 4; home!: Cam; now!: Cam;

  constructor(readonly canvas: HTMLCanvasElement, gl: WebGL2RenderingContext) { this.gl = gl; if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('no float targets'); gl.getExtension('OES_texture_float_linear'); }

  async load(base: string) {
    const gl = this.gl, A = ['position', 'normal', 'uv', 'kind'], par = gl.getExtension('KHR_parallel_shader_compile');
    const wait = { sim: program(gl, S.FULL_VERT, S.SIM_FRAG, A), caustic: program(gl, S.CAUSTIC_VERT, S.CAUSTIC_FRAG, A), above: program(gl, S.FULL_VERT, S.ABOVE_FRAG, A), below: program(gl, S.FULL_VERT, S.BELOW_FRAG, A), koi: program(gl, S.KOI_VERT, S.KOI_FRAG, A), dots: program(gl, S.DOTS_VERT, S.DOTS_FRAG, ['seed']), house: program(gl, S.HOUSE_VERT, S.HOUSE_FRAG, A) };
    const [koi, hut] = await Promise.all([...['koi.bin', 'house.bin'].map((f) => fetch(base + f).then((r) => r.arrayBuffer())), ...['stone', 'sky', 'light', 'house', 'shadow', ...SKINS.map((s) => 'koi-' + s)].map(async (n) => { this.tex[n] = await picture(gl, base + n + '.webp', !['shadow', 'house'].includes(n)); })]) as [ArrayBuffer, ArrayBuffer];
    if (par) await new Promise((r) => setTimeout(r, 120)); // let the driver finish off the main thread
    this.pr = Object.fromEntries(Object.entries(wait).map(([k, f]) => [k, f()])) as typeof this.pr;
    const buf = (kind: number, d: BufferSource) => { const b = gl.createBuffer()!; gl.bindBuffer(kind, b); gl.bufferData(kind, d, gl.STATIC_DRAW); }, vao = (f: () => void) => { const v = gl.createVertexArray()!; gl.bindVertexArray(v); f(); gl.bindVertexArray(null); return v; };
    const attr = (i: number, n: number, type: number, nrm: boolean, stride: number, off: number) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, nrm, stride, off); };
    const mesh = (raw: ArrayBuffer) => { const [n, m, body] = new Uint32Array(raw, 0, 3) as unknown as [number, number, number]; return { count: m, body, v: vao(() => { buf(gl.ARRAY_BUFFER, new Uint8Array(raw, 12, n * 18)); attr(0, 3, gl.SHORT, true, 18, 0); attr(1, 3, gl.SHORT, true, 18, 6); attr(2, 2, gl.SHORT, true, 18, 12); attr(3, 1, gl.SHORT, false, 18, 16); buf(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(raw, 12 + n * 18, m * 2)); }) }; };
    const k = mesh(koi), hs = mesh(hut), nx = 120, ny = 150, pos: number[] = [], idx: number[] = []; for (let y = 0; y <= ny; y++) for (let x = 0; x <= nx; x++) { pos.push(x / nx, y / ny, 0); if (x < nx && y < ny) { const a = y * (nx + 1) + x; idx.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1); } }
    let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, seeds: number[] = []; for (let i = 0; i < 900; i++) seeds.push(rnd(), rnd(), rnd(), i < 240 ? 0 : 1);
    this.count = { net: idx.length, koi: k.count, body: k.body, house: hs.count, dots: 900 };
    this.vao = { koi: k.v, house: hs.v, full: vao(() => { buf(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0])); attr(0, 3, gl.FLOAT, false, 0, 0); }), net: vao(() => { buf(gl.ARRAY_BUFFER, new Float32Array(pos)); attr(0, 3, gl.FLOAT, false, 0, 0); buf(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx)); }), dots: vao(() => { buf(gl.ARRAY_BUFFER, new Float32Array(seeds)); attr(0, 4, gl.FLOAT, false, 0, 0); }) };
    this.koiMap = target(gl, MAP, MAP, gl.RGBA8, true);
  }

  /** Page pixel to a point on a horizontal plane, seen from the page's own camera. */
  ground(x: number, y: number, h = 0): [number, number] { const c = this.home, v = at(c, (x / this.w) * 2 - 1, 1 - (y / this.h) * 2, 1).map((a, i) => a - c.p[i]!) as V3, t = (h - c.p[1]) / v[1]; return [c.p[0] + v[0] * t, c.p[2] + v[2] * t]; }

  resize(w: number, h: number, ratio: number, L: Layout) {
    const gl = this.gl; this.w = w; this.h = h; this.wide = L.wide; const pw = Math.round(w * ratio), ph = Math.round(h * ratio), dist = 5 / Math.tan(14 * RAD), tilt = 27 * RAD;
    this.home = camera({ p: [0, dist * Math.cos(tilt), dist * Math.sin(tilt)], yaw: 0, pitch: tilt - Math.PI / 2, fov: 28 * RAD }, w / h); this.now ??= this.home;
    const OFF = 60, x0 = L.left === null ? -OFF : this.ground(L.left, h / 2)[0], z0 = L.top === null ? -OFF : this.ground(w / 2, L.top)[1], z1 = L.bottom === null ? OFF : this.ground(w / 2, L.bottom)[1]; this.pool = [x0, z0, OFF, z1];
    const c = [[0, 0], [w, 0], [0, h], [w, h]].map(([x, y]) => this.ground(x!, y!, -DEPTH)), lx = Math.max(x0, Math.min(...c.map((v) => v[0])) - 1.2), hx = Math.min(OFF, Math.max(...c.map((v) => v[0])) + 0.6), lz = Math.max(z0, Math.min(...c.map((v) => v[1])) - 1.2), hz = Math.min(z1, Math.max(...c.map((v) => v[1])) + 0.6), sx = Math.max(1, hx - lx), sz = Math.max(1, hz - lz);
    const top = this.ground(w / 2, 0, LEVEL)[1], right = this.ground(w, h * 0.5, LEVEL)[0], left = this.ground(0, h * 0.5, LEVEL)[0], low = this.ground(w / 2, h, LEVEL)[1]; this.view = { x0: Math.max(x0, left), x1: right, z0: Math.max(z0, top), z1: Math.min(z1, low) };
    const v = this.view; this.enter = L.wide ? [v.x0 + Math.min(2.3, (v.x1 - v.x0) * 0.5), lerp(v.z0, v.z1, 0.5)] : [-0.6, v.z1 - Math.min(1.3, (v.z1 - v.z0) * 0.5)];
    const n: [number, number] = [Math.min(256, Math.round(sx / 0.05)), Math.min(256, Math.round(sz / 0.05))], dx = (-LEVEL * -SUN[0]) / SUN[1], dz = (-LEVEL * -SUN[2]) / SUN[1], k = 640 / Math.max(sx, sz);
    const same = this.sim && n[0] === this.grid[0] && n[1] === this.grid[1]; this.domain = [lx, lz, sx, sz]; this.lit = [lx + dx, lz + dz, sx - dx, sz - dz];
    if (!same) { this.sim?.forEach((t) => t.free()); this.caustic?.free(); this.grid = n; this.sim = [target(gl, ...n, gl.RGBA16F), target(gl, ...n, gl.RGBA16F)]; gl.clearColor(0, 0, 0, 1); for (const t of this.sim) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.f); gl.clear(gl.COLOR_BUFFER_BIT); } this.caustic = target(gl, Math.round(sx * k), Math.round(sz * k), gl.RGBA8); }
    this.houseSize = 0; if (L.house) { const p = this.ground(L.house.x, L.house.y), a = -0.24, s = L.house.size; this.houseSize = s; this.house = [p[0], p[1], Math.cos(a) / s, Math.sin(a) / s]; }
    if (pw !== this.pw || ph !== this.ph || !this.fbo) {
      this.canvas.width = this.pw = pw; this.canvas.height = this.ph = ph; if (this.fbo) { gl.deleteFramebuffer(this.fbo.f); gl.deleteRenderbuffer(this.fbo.c); gl.deleteRenderbuffer(this.fbo.d); this.fbo.r?.free(); }
      const f = gl.createFramebuffer()!, cb = gl.createRenderbuffer()!, d = gl.createRenderbuffer()!, s = this.samples; gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.bindRenderbuffer(gl.RENDERBUFFER, cb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, gl.RGBA8, pw, ph); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, cb); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, gl.DEPTH_COMPONENT24, pw, ph); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
      this.fbo = { f, c: cb, d, r: s ? target(gl, pw, ph, gl.RGBA8) : null };
    }
    // Four places to stop, along the pool. The fish swims on one side, its website hangs on the other.
    const [ex, ez] = this.enter, fov = (L.wide ? 46 : 56) * RAD; this.stops = [0, 1, 2, 3].map((i) => { const s = i % 2 ? 1 : -1; return { p: [ex + 1.5 + i * 4.1, LEVEL - 0.98 - 0.05 * s, ez + (L.wide ? 0.4 : -0.9) + s * 0.35], yaw: (91 + s * 7) * RAD, pitch: -11 * RAD, fov }; });
    this.at = L.wide ? [[0.50, 0.20, 1.55], [-0.50, 0.20, 1.55], [0.50, 0.20, 1.55], [-0.52, 0.10, 1.5]] : [[0.02, 0.56, 1.75], [-0.02, 0.56, 1.75], [0.02, 0.56, 1.75], [0, 0.60, 1.8]];
    this.now = this.camera(0);
  }

  /** The whole journey: 0 is the page by the pool, 1 to 4 are the fish. */
  pose(u: number): Pose {
    const H = this.home; if (u <= 0) return H; const s = this.stops;
    if (u < 1) {
      const [ex, ez] = this.enter, t = s[0]!, k = (...v: [number, number][]) => keys(v, u);
      return { p: [k([0, 0], [0.2, ex * 0.22], [SPLASH, ex], [0.70, ex + 0.35], [1, t.p[0]]), k([0, H.p[1]], [0.17, H.p[1] + 1.7], [SPLASH, LEVEL], [0.68, LEVEL - 1.45], [1, t.p[1]]), k([0, H.p[2]], [0.2, H.p[2] + 0.2], [SPLASH, ez + 0.15], [0.7, ez], [1, t.p[2]])],
        yaw: k([0, 0], [0.18, 3 * RAD], [0.42, 34 * RAD], [0.62, 72 * RAD], [1, t.yaw]), pitch: k([0, H.pitch], [0.17, H.pitch + 5 * RAD], [0.42, -81 * RAD], [0.55, -74 * RAD], [0.78, -20 * RAD], [1, t.pitch]), fov: k([0, H.fov], [0.18, 30 * RAD], [0.48, 58 * RAD], [0.62, 60 * RAD], [1, t.fov]) };
    }
    const i = Math.min(STOPS - 2, Math.floor(u) - 1), t = clamp(u - 1 - i), a = s[i]!, b = s[i + 1]!, e = t * t * (3 - 2 * t), arc = Math.sin(Math.PI * e), side = i % 2 ? 1 : -1;
    return { p: [lerp(a.p[0], b.p[0], e), lerp(a.p[1], b.p[1], e) - (this.wide ? 0.22 : 0.34) * arc, lerp(a.p[2], b.p[2], e) + side * (this.wide ? 0.42 : 0.2) * arc], yaw: lerp(a.yaw, b.yaw, e) + side * 9 * RAD * Math.sin(2 * Math.PI * e), pitch: lerp(a.pitch, b.pitch, e) + 5 * RAD * arc, fov: lerp(a.fov, b.fov, e) + 5 * RAD * arc };
  }
  camera(u: number) { return camera(this.pose(u), this.w / this.h); }
  /** A full-screen layer laid out at stop i: on the stone for the page, in the water beside its fish for the others. */
  layer(i: number): [Cam, V3, V3, V3] { if (i === 0) return [this.home, [0, 0, 0], [1, 0, 0], [0, 0, 1]]; const c = this.camera(i); return [c, at(c, 0, 0, 1.45), c.r, c.u]; }

  private swim(u: number) {
    const t = this.time, v = this.view, out: Fish[] = [], cx = (v.x0 + v.x1) / 2, cz = (v.z0 + v.z1) / 2, rx = Math.max(0.5, (v.x1 - v.x0) / 2 - 0.95), rz = Math.max(0.35, (v.z1 - v.z0) / 2 - 0.9);
    const go = smooth(0.18, 0.72, u), fast = Math.sin(Math.PI * smooth(0.12, 0.9, u));
    for (let i = 0; i < STOPS; i++) {
      const loiter = (t: number): V3 => { const a = t * 0.17 + i * 1.571 + 0.35 * Math.sin(t * 0.11 + i * 2.2); return [cx + rx * (0.80 * Math.cos(a) + 0.17 * Math.cos(1.7 * a + i * 2.4)), LEVEL - 0.55 - 0.05 * i, cz + rz * (0.80 * Math.sin(a) + 0.18 * Math.sin(2.1 * a + 2 * i))]; };
      const p = loiter(t), q = loiter(t + 0.4), r = loiter(t + 1.2), h0 = Math.atan2(q[0] - p[0], -(q[2] - p[2])), h1 = Math.atan2(r[0] - q[0], -(r[2] - q[2])), bend = clamp(turn(0, h1 - h0, 1), -0.8, 0.8);
      const c = this.camera(i + 1), [nx, ny, d] = this.at[i]!, side = nx >= 0 && (this.wide || i % 2 === 0) ? 1 : -1, w = at(c, nx + 0.015 * Math.sin(t * 0.5 + i), ny + 0.02 * Math.sin(t * 0.8 + i * 2), d + 0.03 * Math.sin(t * 0.37)), face = c.yaw - side * (Math.PI / 2 + 0.42) + 0.07 * Math.sin(t * 0.45 + i * 3);
      const off = smooth(0, 0.42, u - i - 1); if (off) { const a = off * (this.wide ? 0.55 : 0.2) * side, b = off * (this.wide ? 0.12 : 0.42); for (let k = 0; k < 3; k++) w[k] = w[k]! + c.r[k]! * a + c.u[k]! * b; } // lets you pass
      const near = 1 - clamp(Math.abs(u - i - 1)), size = this.wide ? 0.98 : 0.80;
      out.push({ skin: i, pos: [lerp(p[0], w[0], go), lerp(p[1], w[1], go) - 0.3 * Math.sin(Math.PI * go), lerp(p[2], w[2], go)], head: turn(h0, face, smooth(0.25, 0.8, u)), pitch: 0.05 * Math.sin(t * 0.6 + i) * go, roll: lerp(0, side * 0.24, go), size: lerp(this.wide ? 1.5 : 1.15, size, go), phase: t * (3.0 + 0.3 * i) + fast * 5 + 3 * Math.min(u, 5) + i * 2, power: lerp(0.95, 0.62, go) + 0.5 * fast + 0.35 * (1 - near) * go, bend: lerp(-bend * 0.5, 0.05 * Math.sin(t * 0.45 + i * 3 + 1), go), fins: t * 2.1 + i });
    }
    if (u > SPLASH - 0.1) for (let i = 0; i < 5; i++) { // others further off, for company
      const a = t * (0.10 + 0.02 * (i % 3)) * (i % 2 ? 1 : -1) + i * 1.9, s = this.stops[Math.min(3, i >> 1)]!, f = Math.sign(Math.cos(i * 2.1)) || 1, R = 1.1 + 0.25 * (i % 3), o: V3 = [s.p[0] + 4.3 + (i % 2) * 1.1 + R * Math.cos(a), LEVEL - 0.75 - 0.27 * (i % 4), s.p[2] + f * 1.6 + R * 0.8 * Math.sin(a)], dir = i % 2 ? 1 : -1;
      out.push({ skin: [3, 2, 0, 1, 2, 0][i]!, pos: o, head: Math.atan2(-Math.sin(a) * dir, -0.8 * Math.cos(a) * dir), pitch: 0, roll: 0, size: 0.55 + 0.07 * (i % 3), phase: t * 4.2 + i * 2, power: 0.95, bend: -dir * 0.22, fins: t * 2.5 + i });
    }
    return out;
  }

  private use(p: Prog, tex: Record<string, WebGLTexture | null> = {}) { const gl = this.gl; gl.useProgram(p.p); let i = 0; for (const [n, t] of Object.entries(tex)) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(p.u[n] ?? null, i++); } if (p.u.uTime) gl.uniform1f(p.u.uTime, this.time); if (p.u.uLevel) gl.uniform1f(p.u.uLevel, LEVEL); if (p.u.uDepth) gl.uniform1f(p.u.uDepth, DEPTH); return p.u; }
  private lens(u: Prog['u'], c: Cam) { const gl = this.gl; gl.uniform3fv(u.uEye ?? null, c.p); gl.uniform3fv(u.uFwd ?? null, c.f); gl.uniform3fv(u.uRight ?? null, c.r.map((x) => x * c.tan * c.aspect)); gl.uniform3fv(u.uUp ?? null, c.u.map((x) => x * c.tan)); }

  /** Pointer path in page pixels. */
  stroke(ax: number, ay: number, bx: number, by: number, s: number) { if (this.pushes.length < 6) this.pushes.push({ a: this.ground(ax, ay, LEVEL), b: this.ground(bx, by, LEVEL), r: 0.2, s }); }
  private ripple(dt: number) {
    const gl = this.gl, d = this.domain; this.owed = Math.min(this.owed + dt, STEP * 3); gl.bindVertexArray(this.vao.full);
    while (this.owed >= STEP) { this.owed -= STEP; const p = this.pushes.shift(), [a, b] = this.sim!, u = this.use(this.pr.sim, { uSim: a.t }); gl.uniform2f(u.uTexel!, 1 / a.w, 1 / a.h); gl.uniform2f(u.uSize!, d[2]!, d[3]!); if (p) gl.uniform4f(u.uPush!, p.a[0] - d[0]!, p.a[1] - d[1]!, p.b[0] - d[0]!, p.b[1] - d[1]!); gl.uniform2f(u.uPushAmt!, p ? p.r : 1, p ? p.s : 0); gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); gl.drawArrays(gl.TRIANGLES, 0, 3); this.sim!.reverse(); }
    const u = this.use(this.pr.caustic, { uSim: this.sim![0].t }); gl.uniform4fv(u.uDomain!, d); gl.uniform2f(u.uTexel!, 1 / this.grid[0], 1 / this.grid[1]); gl.uniform4fv(u.uLit!, this.lit); gl.uniform3fv(u.uSun!, SUN); gl.bindFramebuffer(gl.FRAMEBUFFER, this.caustic.f); gl.viewport(0, 0, this.caustic.w, this.caustic.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(this.vao.net); gl.drawElements(gl.TRIANGLES, this.count.net, gl.UNSIGNED_SHORT, 0); gl.disable(gl.BLEND);
  }
  private shoal(list: Fish[], c: Cam, vp: M4, top: boolean, split: boolean) {
    const gl = this.gl, u = this.use(this.pr.koi, { uLight: this.tex.light!, uSkin: null }); this.lens(u, c); gl.uniformMatrix4fv(u.uVP!, false, vp); gl.uniform3fv(u.uSunW!, SUNW); gl.uniform1f(u.uTop!, +top); gl.uniform1f(u.uSplit!, +split); gl.bindVertexArray(this.vao.koi); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.activeTexture(gl.TEXTURE1);
    const dist = (f: Fish) => (f.pos[0] - c.p[0]) * c.f[0] + (f.pos[1] - c.p[1]) * c.f[1] + (f.pos[2] - c.p[2]) * c.f[2], order = list.map((f) => [f, dist(f)] as const).filter(([f, d]) => top ? f.pos[1] > LEVEL - 1.2 : d > -0.6 && d < 9.5).sort((a, b) => b[1] - a[1]);
    for (const fins of [false, true]) {
      gl.depthMask(!fins); if (top) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      for (const [f] of order) {
        const cp = Math.cos(f.pitch), F: V3 = [Math.sin(f.head) * cp, Math.sin(f.pitch), -Math.cos(f.head) * cp], S0 = norm(cross(F, [0, 1, 0])), U0 = cross(S0, F), cr = Math.cos(f.roll), sr = Math.sin(f.roll), U = U0.map((x, i) => x * cr + S0[i]! * sr) as V3, D = S0.map((x, i) => x * cr - U0[i]! * sr) as V3;
        gl.bindTexture(gl.TEXTURE_2D, this.tex['koi-' + SKINS[f.skin]]!); gl.uniform3fv(u.uPos!, f.pos); gl.uniform3fv(u.uF!, F); gl.uniform3fv(u.uU!, U); gl.uniform3fv(u.uS!, D); gl.uniform4f(u.uSwim!, f.phase, f.power, f.bend, f.fins); gl.uniform1f(u.uSize!, f.size); gl.uniform3fv(u.uFin!, FIN[f.skin]![0]); gl.uniform3fv(u.uFinRoot!, FIN[f.skin]![1]); gl.uniform1f(u.uSheen!, SHEEN[f.skin]!);
        if (fins) gl.drawElements(gl.TRIANGLES, this.count.koi - this.count.body, gl.UNSIGNED_SHORT, this.count.body * 2); else gl.drawElements(gl.TRIANGLES, this.count.body, gl.UNSIGNED_SHORT, 0);
      }
    }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
  }

  draw(u: number, dt: number) {
    const gl = this.gl, c = (this.now = this.camera(u)), sw = Math.max(2, Math.round(this.pw * this.scale)), sh = Math.max(2, Math.round(this.ph * this.scale)); this.time += dt; this.fish = this.swim(u);
    const lens = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => at(c, x!, y!, 0.07)[1] - LEVEL), above = Math.max(...lens) > -0.014, below = Math.min(...lens) < 0.014, split = above && below; gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    if (above) {
      if (u < 0.44) this.ripple(dt); const d = this.domain; gl.bindFramebuffer(gl.FRAMEBUFFER, this.koiMap.f); gl.viewport(0, 0, MAP, MAP); gl.clearColor(0, 0, 0, 0);
      if (!this.koiDepth) { this.koiDepth = gl.createRenderbuffer()!; gl.bindRenderbuffer(gl.RENDERBUFFER, this.koiDepth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, MAP, MAP); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.koiDepth); } gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const sx = 2 / d[2]!, sz = 2 / d[3]!; this.shoal(this.fish, this.home, new Float32Array([sx, 0, 0, 0, 0, 0, -0.3, 0, 0, sz, 0, 0, -1 - d[0]! * sx, -1 - d[1]! * sz, -0.4, 1]), true, false); gl.bindTexture(gl.TEXTURE_2D, this.koiMap.t); gl.generateMipmap(gl.TEXTURE_2D);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo!.f); gl.viewport(0, 0, sw, sh); gl.clear(gl.DEPTH_BUFFER_BIT);
    if (below) {
      const p = this.use(this.pr.below, { uStone: this.tex.stone!, uLight: this.tex.light! }), foam = u < 1 ? Math.max(0, 1 - Math.max(0, u - SPLASH) / 0.20) ** 1.3 : 0; this.lens(p, c); gl.uniform3fv(p.uSunW!, SUNW); gl.uniform4fv(p.uPool!, this.pool); gl.uniform1f(p.uSplit!, +split); gl.uniform1f(p.uFoam!, foam);
      const i = clamp(Math.round(u) - 1, 0, 3), f = this.fish[i]!; gl.uniform4f(p.uKoiAt!, f.pos[0] - (SUNW[0] / SUNW[1]) * 1.2, f.pos[2] - (SUNW[2] / SUNW[1]) * 1.2, Math.sin(f.head) / f.size, -Math.cos(f.head) / f.size); gl.bindVertexArray(this.vao.full); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    if (above) {
      const p = this.use(this.pr.above, { uSim: this.sim![0].t, uStone: this.tex.stone!, uCaustic: this.caustic.t, uSky: this.tex.sky!, uLight: this.tex.light!, uKoi: this.koiMap.t, uShadow: this.tex.shadow! }); this.lens(p, c); gl.uniform4fv(p.uDomain!, this.domain); gl.uniform2f(p.uTexel!, 1 / this.grid[0], 1 / this.grid[1]); gl.uniform3fv(p.uSun!, SUN); gl.uniform4fv(p.uPool!, this.pool); gl.uniform1f(p.uSplit!, +split); gl.uniform4f(p.uHouse!, this.houseSize ? this.house[0]! : 999, this.house[1]!, this.house[2]!, this.house[3]!); gl.bindVertexArray(this.vao.full); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (this.houseSize && c.p[1] > 2) { const q = this.use(this.pr.house, { uMap: this.tex.house! }); gl.uniformMatrix4fv(q.uVP!, false, c.vp); gl.uniform4fv(q.uHouse!, this.house); gl.uniform1f(q.uSize!, this.houseSize * HOUSE); gl.enable(gl.DEPTH_TEST); gl.bindVertexArray(this.vao.house); gl.drawElements(gl.TRIANGLES, this.count.house, gl.UNSIGNED_SHORT, 0); gl.disable(gl.DEPTH_TEST); }
    }
    if (below) {
      this.shoal(this.fish, c, c.vp, false, split); const q = this.use(this.pr.dots); this.lens(q, c); gl.uniformMatrix4fv(q.uVP!, false, c.vp); gl.uniform1f(q.uPx!, sh / c.tan); gl.uniform1f(q.uBurst!, u < 1 ? (u - SPLASH) / 0.43 : 1); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(this.vao.dots); gl.drawArrays(gl.POINTS, 0, this.count.dots); gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
    }
    let from = this.fbo!.f; const r = this.fbo!.r; if (r) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, r.f); gl.blitFramebuffer(0, 0, sw, sh, 0, 0, sw, sh, gl.COLOR_BUFFER_BIT, gl.NEAREST); from = r.f; }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); gl.blitFramebuffer(0, 0, sw, sh, 0, 0, this.pw, this.ph, gl.COLOR_BUFFER_BIT, sw === this.pw ? gl.NEAREST : gl.LINEAR); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  private koiDepth: WebGLRenderbuffer | null = null;
}
/** The house is stored between -1 and 1. */
const HOUSE = 2;
/** Size of the picture of the fish from above. */
const MAP = 1024;
