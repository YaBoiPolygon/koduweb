// Just enough WebGL and matrix work for one pool.
export type V3 = [number, number, number]; export type M4 = Float32Array;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mul = (a: M4, b: M4): M4 => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r]! += a[k * 4 + r]! * b[c * 4 + k]!; return o; };

export interface Pose { p: V3; yaw: number; pitch: number; fov: number }
export interface Cam extends Pose { r: V3; u: V3; f: V3; vp: M4; tan: number; aspect: number }
export const NEAR = 0.07, FAR = 90;
/** yaw 0 looks away from the viewer (-z), yaw 90 degrees to the right (+x). */
export function camera(s: Pose, aspect: number): Cam {
  const cy = Math.cos(s.yaw), sy = Math.sin(s.yaw), cp = Math.cos(s.pitch), sp = Math.sin(s.pitch), f: V3 = [sy * cp, sp, -cy * cp], r: V3 = [cy, 0, sy], u: V3 = [-sy * sp, cp, cy * sp], tan = Math.tan(s.fov / 2), p = s.p;
  const d = (a: V3) => -(a[0] * p[0] + a[1] * p[1] + a[2] * p[2]), k = 1 / tan;
  const view = new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, d(r), d(u), -d(f), 1]);
  const proj = new Float32Array([k / aspect, 0, 0, 0, 0, k, 0, 0, 0, 0, (FAR + NEAR) / (NEAR - FAR), -1, 0, 0, (2 * FAR * NEAR) / (NEAR - FAR), 0]);
  return { ...s, f, r, u, tan, aspect, vp: mul(proj, view) };
}
export const at = (c: Cam, x: number, y: number, d: number): V3 => [0, 1, 2].map((i) => c.p[i]! + d * (c.f[i]! + c.r[i]! * x * c.tan * c.aspect + c.u[i]! * y * c.tan)) as V3;

type M3 = number[];
const m3 = (a: M3, b: M3): M3 => { const o: M3 = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o.push(a[r * 3]! * b[c]! + a[r * 3 + 1]! * b[3 + c]! + a[r * 3 + 2]! * b[6 + c]!); return o; };
const inv = (m: M3): M3 => { const [a, b, c, d, e, f, g, h, i] = m as [number, number, number, number, number, number, number, number, number], A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, k = 1 / (a * A + b * B + c * C); return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map((x) => x * k); };
/** Where a flat thing (a point and two directions on it) lands on the screen, in pixels. */
function plane(c: Cam, o: V3, a: V3, b: V3, w: number, h: number): M3 {
  const col = (v: V3, s: number) => [0, 1, 3].map((r) => c.vp[r]! * v[0] + c.vp[4 + r]! * v[1] + c.vp[8 + r]! * v[2] + s * c.vp[12 + r]!), A = col(a, 0), B = col(b, 0), O = col(o, 1);
  const row = (i: number) => [A[i]!, B[i]!, O[i]!], X = row(0), Y = row(1), W = row(2); return [...X.map((x, i) => (x + W[i]!) * w / 2), ...Y.map((y, i) => (W[i]! - y) * h / 2), ...W];
}
/** The CSS transform that keeps a full-screen layer, laid out for camera `home`, fixed to its plane while the camera is at `now`. */
/** False once any corner of that layer has come beside or behind the lens. */
export const ahead = (now: Cam, home: Cam, o: V3) => { const n = (home.f[0] * (o[0] - home.p[0]) + home.f[1] * (o[1] - home.p[1]) + home.f[2] * (o[2] - home.p[2])); return [[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([x, y]) => { const c = at(home, x!, y!, n); return [0, 1, 2].reduce((s, i) => s + (c[i]! - now.p[i]!) * now.f[i]!, 0) > 0.12; }); };
export function pinned(now: Cam, home: Cam, o: V3, a: V3, b: V3, w: number, h: number): string {
  const m = m3(plane(now, o, a, b, w, h), inv(plane(home, o, a, b, w, h))), k = 1 / m[8]!; if (!Number.isFinite(k)) return 'none';
  const [A, B, C, D, E, F, G, H] = m.map((x) => +(x * k).toPrecision(9)); return `matrix3d(${A},${D},0,${G},${B},${E},0,${H},0,0,1,0,${C},${F},0,1)`;
}

export type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation> };
export function program(gl: WebGL2RenderingContext, vs: string, fs: string, attributes: string[]) {
  const p = gl.createProgram()!; for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) { const h = gl.createShader(t)!; gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); }
  attributes.forEach((a, i) => gl.bindAttribLocation(p, i, a)); gl.linkProgram(p);
  return (): Prog => { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error((gl.getAttachedShaders(p) ?? []).map((s) => gl.getShaderInfoLog(s)).join('\n') + gl.getProgramInfoLog(p)); const u: Prog['u'] = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i)!.name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n)!; } return { p, u }; };
}
export async function picture(gl: WebGL2RenderingContext, url: string, repeat = true) {
  const b = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none' }), t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, b); b.close(); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const w = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
  const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t;
}
export function target(gl: WebGL2RenderingContext, w: number, h: number, format: number, mip = false) {
  const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, mip ? 6 : 1, format, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const f = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h, free() { gl.deleteTexture(t); gl.deleteFramebuffer(f); } };
}
export type Target = ReturnType<typeof target>;
