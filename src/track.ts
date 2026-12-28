// Geometry of the marble run. A path is laid out like a toy track (straight pieces and bends), then a birch profile is swept along it.
export type V3 = [number, number, number];
export const WALL = -1, R = 0.3;
/** Direction towards the sun; the same as in tools/props.py. */
export const SUN: V3 = (() => { const l = Math.hypot(0.5, 0.72, 0.62); return [-0.5 / l, 0.72 / l, 0.62 / l]; })();
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

const STEP = 0.1;
/** Evenly spaced points with a frame each. `solid` is how many of them carry wood; the rest is free fall. */
export class Path {
  side: V3[] = []; up: V3[] = []; dir: V3[] = []; length: number; p: V3[]; solid: number;
  constructor(p: V3[], solid = p.length) { this.p = p; this.solid = solid;
    const n = p.length, at = (i: number) => p[Math.max(0, Math.min(n - 1, i))]; this.length = (n - 1) * STEP;
    const lean: number[] = [];
    for (let i = 0; i < n; i++) {
      const a = at(i - 1), b = at(i + 1); this.dir.push(unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]));
      const u = at(i - 4), v = at(i), w = at(i + 4); lean.push(((v[0] - u[0]) * (w[2] - v[2]) - (v[2] - u[2]) * (w[0] - v[0])) / 0.064 * 0.32);
    }
    for (let i = 0; i < n; i++) {
      const s = unit(cross(this.dir[i], [0, 1, 0])), u = cross(s, this.dir[i]); let k = 0, c = 0;
      for (let j = Math.max(0, i - 6); j <= Math.min(n - 1, i + 6); j++) { k += lean[j]; c++; }
      const r = Math.max(-0.34, Math.min(0.34, k / c)), co = Math.cos(r), si = Math.sin(r); // bends are banked
      this.side.push([s[0] * co + u[0] * si, s[1] * co + u[1] * si, s[2] * co + u[2] * si]); this.up.push([u[0] * co - s[0] * si, u[1] * co - s[1] * si, u[2] * co - s[2] * si]);
    }
  }
  at(s: number): { p: V3; side: V3; up: V3; dir: V3 } {
    const f = Math.max(0, Math.min(this.p.length - 1.001, s / STEP)), i = f | 0, t = f - i, m = (a: V3[]): V3 => [mix(a[i][0], a[i + 1][0], t), mix(a[i][1], a[i + 1][1], t), mix(a[i][2], a[i + 1][2], t)];
    return { p: m(this.p), side: unit(m(this.side)), up: unit(m(this.up)), dir: unit(m(this.dir)) };
  }
}
/** [length, turn in degrees, slope]. A turn of +90 goes from "towards you" to "right". */
export function layOut(start: V3, heading: number, parts: [number, number, number?][], slope = 0.25): V3[] {
  const D = 0.02, bend: number[] = [], drop: number[] = [];
  for (const [l, turn, sl] of parts) for (let i = 0, n = Math.round(l / D); i < n; i++) { bend.push((turn * Math.PI) / 180 / l); drop.push(sl ?? slope); }
  const soft = (a: number[], w: number) => { const o: number[] = []; let sum = 0; const g = (i: number) => a[Math.max(0, Math.min(a.length - 1, i))]; for (let i = -w; i <= w; i++) sum += g(i); for (let i = 0; i < a.length; i++) { o.push(sum / (2 * w + 1)); sum += g(i + w + 1) - g(i - w); } return o; };
  const b = soft(soft(bend, 14), 14), d = soft(soft(drop, 20), 20); let h = (heading * Math.PI) / 180, [x, y, z] = start; const out: V3[] = [[x, y, z]];
  for (let i = 0; i < b.length; i++) { h += b[i] * D; const c = 1 / Math.hypot(1, d[i]); x += Math.sin(h) * D * c; z += Math.cos(h) * D * c; y -= d[i] * D * c; if ((i + 1) % (STEP / D) === 0) out.push([x, y, z]); }
  return out;
}
/** Evenly spaced points along a loose list of points. */
export function even(q: V3[]): V3[] {
  const out: V3[] = [q[0]]; let need = STEP;
  for (let i = 1; i < q.length; i++) { let a = q[i - 1]; const b = q[i]; for (;;) { const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (l < need) { need -= l; break; } const t = need / l; a = [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]; out.push(a); need = STEP; } }
  return out;
}

// position 3f · normal 3f · (along, across, kind, shade) 4f. kind 0 birch face, 1 plywood edge, 2 dark dowel.
export type Chunk = { at: number; n: number; c: V3; r: number };
export class Mesh { v: number[] = []; i: number[] = []; parts: Chunk[] = []; get n() { return this.v.length / 10; } }
type P = [x: number, y: number, nx: number, ny: number, kind: number, shade: number];
const PROFILE: P[][] = (() => {
  const arc: P[] = []; for (let k = 0; k <= 9; k++) { const a = Math.PI + 0.22 + ((Math.PI - 0.44) * k) / 9, y = Math.sin(a), rim = k === 0 || k === 9; arc.push([rim ? (k ? 0.362 : -0.362) : 0.37 * Math.cos(a), rim ? 0 : 0.08 + 0.37 * y, -Math.cos(a), -y, 0, 0.62 + 0.38 * (1 + y) * 1.05]); }
  return [[[-0.5, -0.42, -1, 0, 1, 0.8], [-0.5, -0.03, -1, 0, 1, 1]], [[-0.5, -0.03, -1, 0.3, 0, 1], [-0.47, 0, -0.3, 1, 0, 1]], [[-0.47, 0, 0, 1, 0, 1], [-0.362, 0, 0, 1, 0, 1]], arc,
    [[0.362, 0, 0, 1, 0, 1], [0.47, 0, 0, 1, 0, 1]], [[0.47, 0, 0.3, 1, 0, 1], [0.5, -0.03, 1, 0.3, 0, 1]], [[0.5, -0.03, 1, 0, 1, 1], [0.5, -0.42, 1, 0, 1, 0.8]], [[0.5, -0.42, 0, -1, 0, 0.62], [-0.5, -0.42, 0, -1, 0, 0.62]]];
})();
export function sweep(m: Mesh, path: Path, cap: boolean) {
  const n = path.solid, ring: number[] = []; for (let i = 0; i < n - 1; i += 2) ring.push(i); ring.push(n - 1);
  const bases: number[] = [];
  for (const strip of PROFILE) {
    bases.push(m.n);
    for (const i of ring) { const p = path.p[i], s = path.side[i], u = path.up[i]; for (const [x, y, nx, ny, k, sh] of strip) m.v.push(p[0] + s[0] * x + u[0] * y, p[1] + s[1] * x + u[1] * y, p[2] + s[2] * x + u[2] * y, s[0] * nx + u[0] * ny, s[1] * nx + u[1] * ny, s[2] * nx + u[2] * ny, i * STEP, k === 1 ? y : x + y * 0.6, k, sh); }
  }
  // stored in short lengths, so that only what the camera sees is drawn
  for (let from = 0; from < ring.length - 1; from += 12) {
    const to = Math.min(ring.length - 1, from + 12), at = m.i.length, a = path.p[ring[from]], b = path.p[ring[to]], c: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; let r = 0;
    for (let i = from; i <= to; i++) { const p = path.p[ring[i]]; r = Math.max(r, Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2])); }
    PROFILE.forEach((strip, k) => { const w = strip.length; for (let i = from; i < to; i++) for (let j = 0; j < w - 1; j++) { const q = bases[k] + i * w + j; m.i.push(q, q + 1, q + w, q + 1, q + w + 1, q + w); } });
    m.parts.push({ at, n: m.i.length - at, c, r: r + 0.75 });
  }
  if (cap) { // the sawn end shows the plies
    const i = n - 1, p = path.p[i], s = path.side[i], u = path.up[i], d = path.dir[i], base = m.n, top = [[-0.5, 0], [-0.362, 0], ...PROFILE[3].map((q) => [q[0], q[1]]), [0.362, 0], [0.5, 0]];
    for (const [x, y] of top) for (const yy of [y, -0.42]) m.v.push(p[0] + s[0] * x + u[0] * yy, p[1] + s[1] * x + u[1] * yy, p[2] + s[2] * x + u[2] * yy, ...d, x, yy, 1, 1);
    const at = m.i.length; for (let k = 0; k < top.length - 1; k++) { const a = base + k * 2; m.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    m.parts.push({ at, n: m.i.length - at, c: p, r: 1 });
  }
}
/** A round peg from the wall to a point. */
export function peg(m: Mesh, [x, y, z]: V3, r = 0.085) {
  const base = m.n, at = m.i.length, k = 10; for (let j = 0; j <= k; j++) { const a = (j / k) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); m.v.push(x + c * r, y + s * r, WALL, c, s, 0, 0, 0, 2, 1, x + c * r, y + s * r, z, c, s, 0, 1, 0, 2, 1); }
  for (let j = 0; j < k; j++) { const a = base + j * 2; m.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const f = m.n; m.v.push(x, y, z, 0, 0, 1, 1, 0, 2, 1); for (let j = 0; j <= k; j++) { const a = (j / k) * 2 * Math.PI; m.v.push(x + Math.cos(a) * r, y + Math.sin(a) * r, z, 0, 0, 1, 1, 0, 2, 1); if (j < k) m.i.push(f, f + 1 + j, f + 2 + j); }
  m.parts.push({ at, n: m.i.length - at, c: [x, y, (z + WALL) / 2], r: (z - WALL) / 2 + r });
}
export function pegs(m: Mesh, path: Path, every = 34, from = 24) { 
  // a peg must not run through another part of the track on its way to the wall
  const free = (x: number, y: number, z: number, own: number) => { for (let j = 0; j < path.solid; j += 2) { const q = path.p[j]; if (Math.abs(j - own) > 9 && q[2] < z + 0.6 && Math.hypot(q[0] - x, q[1] - 0.1 - y) < 0.85) return false; } return true; };
  for (let i = from, had = -99; i < path.solid; i += 2) { const p = path.p[i], u = path.up[i]; if (i - had >= every && p[2] > 0.1 && free(p[0], p[1] - 0.4, p[2], i)) had = i, peg(m, [p[0] - u[0] * 0.47, p[1] - u[1] * 0.47, p[2] + 0.2]); } }

/** Shadow on the wall: a band with soft edges. x y z · (across, strength) */
export class Shade { v: number[] = []; i: number[] = [];
  band(c: [x: number, y: number, half: number, soft: number, a: number][]) {
    const base = this.v.length / 5, n = c.length; let px = 1, py = 0;
    for (let k = 0; k < n; k++) {
      const a = c[Math.max(0, k - 2)], b = c[Math.min(n - 1, k + 2)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l > 0.03) { px = -dy / l; py = dx / l; }
      const [x, y, h, s, al] = c[k], core = Math.max(0, h - s * 0.5), out = h + s * 0.5, g = al * Math.min(1, (2 * h) / s);
      for (const [o, q] of [[-out, 0], [-core, 1], [core, 1], [out, 0]]) this.v.push(x + px * o, y + py * o, WALL, q, g);
    }
    for (let k = 0; k < n - 1; k++) for (let j = 0; j < 3; j++) { const a = base + k * 4 + j; this.i.push(a, a + 1, a + 4, a + 1, a + 5, a + 4); }
  }
}
export const cast = ([x, y, z]: V3): [number, number, number] => { const h = z - WALL; return [x - (SUN[0] / SUN[2]) * h, y - (SUN[1] / SUN[2]) * h, h]; };
export function shadowOf(s: Shade, path: Path) {
  const n = path.solid, c: [number, number, number, number, number][] = [];
  for (let i = 0; i < n; i += 2) { const p = path.p[i], [x, y, h] = cast([p[0], p[1] - 0.2, p[2]]), end = Math.min(1, i / 6, (n - 1 - i) / 4); c.push([x, y, 0.46, 0.1 + 0.2 * h, (0.42 / (1 + 0.16 * h)) * end]); }
  s.band(c);
}
