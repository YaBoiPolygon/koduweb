/** The water. Above the surface it is Prosegrain's pool (same author, MIT), with fish and a shadow map added; below is new.
    World units: the page is 10 units tall at the deck; y is up, z points at the viewer. */
const HEAD = /* glsl */ `#version 300 es
precision highp float;
precision highp sampler2D;
`;
const SWELL = /* glsl */ `
uniform float uTime;
vec2 swell(vec2 p) {
  p += 0.35 * vec2(sin(p.y * 0.9 + uTime * 0.31), cos(p.x * 0.8 - uTime * 0.27));
  vec2 g = vec2(0.0);
  g += 0.036 * vec2( 0.86,  0.50) * cos(dot(p, vec2( 0.86,  0.50)) * 2.1 + uTime * 0.90);
  g += 0.046 * vec2(-0.42,  0.91) * cos(dot(p, vec2(-0.42,  0.91)) * 3.0 - uTime * 1.05);
  g += 0.050 * vec2( 0.97, -0.24) * cos(dot(p, vec2( 0.97, -0.24)) * 4.3 + uTime * 1.30);
  g += 0.044 * vec2( 0.31,  0.95) * cos(dot(p, vec2( 0.31,  0.95)) * 5.9 - uTime * 1.55);
  g += 0.026 * vec2(-0.78, -0.62) * cos(dot(p, vec2(-0.78, -0.62)) * 8.3 + uTime * 1.90);
  return g;
}
uniform sampler2D uSim;
uniform vec4 uDomain;   // min.xz, size.xz of the simulated water
uniform vec2 uTexel;
vec2 slope(vec2 p) {
  vec2 uv = (p - uDomain.xy) / uDomain.zw, e = uTexel * 1.6;
  float l = texture(uSim, uv - vec2(e.x, 0.0)).r, r = texture(uSim, uv + vec2(e.x, 0.0)).r;
  float d = texture(uSim, uv - vec2(0.0, e.y)).r, u = texture(uSim, uv + vec2(0.0, e.y)).r;
  return vec2(r - l, u - d) / (2.0 * e * uDomain.zw) + swell(p);
}
`;
export const FULL_VERT = /* glsl */ `${HEAD}
in vec3 position;
out vec2 vUv;
void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

/** Height-field wave equation: r = height, g = velocity. One capsule-shaped push per step. */
export const SIM_FRAG = /* glsl */ `${HEAD}
in vec2 vUv;
out vec4 o;
uniform sampler2D uSim;
uniform vec2 uTexel;
uniform vec2 uSize;
uniform vec4 uPush;     // segment a.xz, b.xz relative to the domain
uniform vec2 uPushAmt;  // radius, strength
void main() {
  vec2 s = texture(uSim, vUv).rg;
  float avg = 0.25 * (
    texture(uSim, vUv + vec2(uTexel.x, 0.0)).r + texture(uSim, vUv - vec2(uTexel.x, 0.0)).r +
    texture(uSim, vUv + vec2(0.0, uTexel.y)).r + texture(uSim, vUv - vec2(0.0, uTexel.y)).r);
  s.g = (s.g + (avg - s.r) * 1.1) * 0.986;
  s.r = (s.r + s.g) * 0.9985;
  if (uPushAmt.y != 0.0) {
    vec2 p = vUv * uSize, ab = uPush.zw - uPush.xy;
    float t = clamp(dot(p - uPush.xy, ab) / max(dot(ab, ab), 1e-5), 0.0, 1.0);
    float d = length(p - uPush.xy - ab * t) / uPushAmt.x;
    s.r -= uPushAmt.y * exp(-d * d * 2.0);
  }
  o = vec4(s, 0.0, 1.0);
}
`;

/** Each surface cell is carried along its refracted sun ray to the floor; light = old area / new area. */
export const CAUSTIC_VERT = /* glsl */ `${HEAD}
in vec3 position;
${SWELL}
uniform vec4 uLit;      // min.xz, size.xz of the water the sun reaches
uniform vec3 uSun;
uniform float uDepth;
out vec2 vOld;
out vec2 vNew;
void main() {
  vec2 p = uLit.xy + position.xy * uLit.zw;
  vec2 g = slope(p);
  vec3 r0 = refract(-uSun, vec3(0.0, 1.0, 0.0), 0.75);
  vec3 r1 = refract(-uSun, normalize(vec3(-g.x, 1.0, -g.y)), 0.75);
  vOld = p + r0.xz / -r0.y * uDepth;
  vNew = p + r1.xz / -r1.y * uDepth;
  gl_Position = vec4((vNew - uDomain.xy) / uDomain.zw * 2.0 - 1.0, 0.0, 1.0);
}
`;
export const CAUSTIC_FRAG = /* glsl */ `${HEAD}
in vec2 vOld;
in vec2 vNew;
out vec4 o;
void main() {
  vec2 ox = dFdx(vOld), oy = dFdy(vOld), nx = dFdx(vNew), ny = dFdy(vNew);
  float a = abs(ox.x * oy.y - ox.y * oy.x) / max(abs(nx.x * ny.y - nx.y * ny.x), 1e-7);
  o = vec4(vec3(min(a, 7.0) * 0.14), 1.0);
}
`;

/** Shared by everything seen by the moving camera: the ray of a pixel, and which side of the surface it starts on. */
const RAY = /* glsl */ `
uniform vec3 uEye, uRight, uUp, uFwd;   // right and up are scaled to the edge of the picture
uniform float uLevel;
vec3 ray(vec2 uv) { return uFwd + uRight * (uv.x * 2.0 - 1.0) + uUp * (uv.y * 2.0 - 1.0); }
// height above the water line where this ray enters the lens
float dry(vec3 r) { vec3 s = uEye + r * 0.07; return s.y - uLevel - 0.012 * sin(s.x * 21.0 + uTime * 3.0) * sin(s.z * 17.0 - uTime * 2.0); }
`;
const OUT = /* glsl */ `
vec3 screen(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  return c + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
}
`;
const STONE = /* glsl */ `
uniform sampler2D uStone;
const vec3 SUNLIGHT = vec3(1.00, 0.95, 0.85);
const vec3 SKYLIGHT = vec3(0.36, 0.41, 0.46);
vec3 stone(vec2 p, vec2 dx, vec2 dy) {
  vec3 c = textureGrad(uStone, p, dx, dy).rgb;
  c *= c;
  float l = dot(c, vec3(0.3, 0.6, 0.1));
  return mix(vec3(l), c, 0.20) / 0.36;
}
`;

/** From above: limestone, pool walls and floor through the surface, the fish, and the sky in the reflection. */
export const ABOVE_FRAG = /* glsl */ `${HEAD}
in vec2 vUv;
out vec4 o;
${SWELL}${RAY}${OUT}${STONE}
uniform vec3 uSun;
uniform vec4 uPool;     // min.xz, max.xz
uniform float uDepth;
uniform sampler2D uCaustic, uSky, uKoi, uShadow, uLight;
uniform vec4 uHouse;    // x, z, cos and sin of its turn, times 1/size
uniform float uSplit;
// 1 inside the simulated water, 0 outside it
float inside(vec2 p) { vec2 a = p - uDomain.xy, b = uDomain.xy + uDomain.zw - p; a += 9.0 * (1.0 - step(uPool.xy + 0.01, uDomain.xy)); b += 9.0 * step(uPool.zw - 0.01, uDomain.xy + uDomain.zw); return smoothstep(0.05, 0.8, min(min(a.x, a.y), min(b.x, b.y))); }
vec3 sky(vec3 d) {
  vec2 uv = vec2(atan(d.z, d.x) / 6.28318 + 0.62, 0.5 + asin(clamp(d.y, -1.0, 1.0)) / 3.14159);
  vec3 c = textureLod(uSky, uv, 0.0).rgb;
  c *= c;
  return c / max(1.0 - c, 0.06);
}
void main() {
  vec3 r = ray(vUv);
  if (uSplit > 0.5 && dry(r) < 0.0) discard;
  vec3 rd = normalize(r);
  rd.y = min(rd.y, -0.02);
  vec3 p = uEye + rd * (-uEye.y / rd.y);
  if (uEye.y <= 0.0) p = uEye + rd * 0.05;
  vec2 dx = dFdx(p.xz), dy = dFdy(p.xz);
  vec2 q = max(uPool.xy - p.xz, p.xz - uPool.zw);
  float rim = max(q.x, q.y);           // > 0 on the deck
  vec3 col;
  if (rim > 0.0 && uEye.y > 0.0) {
    const float S = 1.0 / 8.5;
    bool coping = rim < 0.62;
    vec2 st = coping ? vec2(q.x > q.y ? p.z : p.x, rim * 0.7 + 3.1) * S * 1.3 : (p.xz - vec2(0.0, 0.52)) * S;
    vec3 a = stone(st, dx * S, dy * S);
    float joint = smoothstep(0.0, 0.022, abs(rim - 0.62));
    float run = q.x > q.y ? p.z : p.x;
    if (coping) joint *= smoothstep(0.0, 0.020, abs(fract(run / 2.35 + 0.3) - 0.5) * 2.35);
    a *= mix(0.62, 1.0, joint);
    if (coping) a *= vec3(1.03, 1.03, 1.02);
    a *= mix(vec3(0.60, 0.61, 0.60), vec3(1.0), smoothstep(0.015, 0.085, rim)); // damp lip
    vec2 h = p.xz - uHouse.xy;
    h = vec2(uHouse.z * h.x - uHouse.w * h.y, uHouse.w * h.x + uHouse.z * h.y) / 6.0;
    vec3 lit = vec3(1.0);
    if (max(abs(h.x), abs(h.y)) < 0.5) { lit = textureLod(uShadow, h + 0.5, 0.0).rgb; lit *= lit; }
    col = a * vec3(0.640, 0.645, 0.622) * (SKYLIGHT + SUNLIGHT * 0.72) * lit;
  } else {
    vec3 w = uEye + rd * ((uLevel - uEye.y) / rd.y);
    if (w.z < uPool.y) {               // dry strip of the far wall
      vec3 h = uEye + rd * ((uPool.y - uEye.z) / rd.z);
      col = stone(h.xy * vec2(0.12, 0.3), dx * 0.12, dy * 0.12) * vec3(0.30, 0.32, 0.30) * mix(0.5, 1.0, smoothstep(uLevel, uLevel + 0.1, h.y));
    } else {
      vec2 g = slope(w.xz);
      vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
      vec3 rr = refract(rd, n, 0.75);
      float tf = uDepth / -rr.y;
      float tw = rr.z < 0.0 ? (uPool.y - w.z) / rr.z : 1e3;
      float t = min(tf, tw);
      vec3 h = w + rr * t;
      vec3 bed;
      if (tw < tf) {
        bed = stone(vec2(h.x, h.y * 1.4) * 0.12, dx * 0.12, dy * 0.12) * vec3(0.13, 0.155, 0.15);
        bed *= 1.0 - 0.35 * smoothstep(0.03, 0.0, abs(fract((h.y - uLevel) / 0.85) - 0.02));
      } else {
        vec3 sw = refract(-uSun, vec3(0.0, 1.0, 0.0), 0.75);
        float shade = textureLod(uKoi, (h.xz - sw.xz / sw.y * -1.5 - uDomain.xy) / uDomain.zw, 3.2).a;
        float c = texture(uCaustic, (h.xz - uDomain.xy) / uDomain.zw).r / 0.14, here = inside(h.xz);
        if (here < 1.0) { // further out, a ready-made net of light takes over
          float a = min(textureLod(uLight, h.xz * 0.22 + 0.012 * uTime, 0.0).r, textureLod(uLight, h.zx * vec2(-0.19, 0.19) - 0.011 * uTime, 0.0).r);
          c = mix(a * a * 6.4, c, here);
        }
        shade *= here;
        c *= 1.0 - 0.85 * shade;
        bed = stone(h.xz * 0.135 + 0.37, dx * 0.135, dy * 0.135) * vec3(0.66, 0.67, 0.60);
        float corner = smoothstep(0.0, 1.1, h.z - uPool.y) * smoothstep(-0.1, 0.9, h.x - uPool.x);
        bed *= vec3(0.13, 0.16, 0.17) * mix(0.55, 1.0, corner) * (1.0 - 0.3 * shade) + SUNLIGHT * (0.16 * c + 0.13 * c * c);
      }
      float path = t + 0.55 * uDepth;  // sun and eye both travel through the water
      vec3 T = exp(-path * vec3(0.46, 0.125, 0.170));
      vec3 under = bed * T + vec3(0.004, 0.066, 0.062) * (1.0 - T);
      // the koi swim a little under the surface; ripples bend them
      float tk = 0.62 / -rr.y;
      if (tk < tw) {
        vec4 k = texture(uKoi, (w.xz + rr.xz * tk - uDomain.xy) / uDomain.zw, 0.55) * step(0.01, inside(w.xz + rr.xz * tk));
        vec3 Tk = exp(-(tk + 0.45) * vec3(0.30, 0.10, 0.13));
        under = under * (1.0 - k.a) + (k.rgb * Tk + k.a * vec3(0.004, 0.066, 0.062) * (1.0 - Tk));
      }
      vec3 rl = reflect(rd, n);
      rl.y = abs(rl.y);
      float f = 0.02 + 0.98 * pow(1.0 - max(dot(-rd, n), 0.0), 5.0);
      vec3 refl = sky(rl) * 1.5;
      float sp = max(dot(rl, uSun), 0.0);
      col = under * (1.0 - f) + refl * f + SUNLIGHT * (pow(sp, 900.0) * 1.6 + pow(sp, 60.0) * 0.035) * smoothstep(0.0, 6.0, uEye.y);
      vec2 in2 = p.xz - uPool.xy;
      if (uEye.y > 0.0) col *= mix(0.42, 1.0, smoothstep(0.0, 0.16, min(in2.x + 0.06, in2.y + 0.06)));
    }
  }
  o = vec4(screen(col), 1.0);
}
`;

/** Light under water: a moving net of sunlight, what the water swallows, and what it glows with. */
const SEA = /* glsl */ `
uniform sampler2D uLight;
uniform vec3 uSunW;     // towards the sun, as seen from under the surface
vec2 lid(vec3 p) { return p.xz + uSunW.xz / uSunW.y * (uLevel - p.y); }
float net(vec3 p, float lod) {
  vec2 q = lid(p) * 0.36;
  float a = textureLod(uLight, q + vec2(0.021, 0.013) * uTime, lod).r, b = textureLod(uLight, vec2(q.y, -q.x) * 0.83 + vec2(-0.017, 0.019) * uTime + 0.37, lod).r;
  a = min(a, b);
  return a * a * 7.6;
}
vec3 glow(vec3 d) {
  float up = d.y * 0.5 + 0.5, s = max(dot(d, uSunW), 0.0);
  return mix(vec3(0.002, 0.034, 0.036), vec3(0.010, 0.165, 0.147), smoothstep(0.30, 0.90, up)) + vec3(0.06, 0.16, 0.13) * pow(s, 5.0);
}
const vec3 SWALLOW = vec3(0.50, 0.150, 0.175);
`;

export const BELOW_FRAG = /* glsl */ `${HEAD}
in vec2 vUv;
out vec4 o;
uniform float uTime;
${RAY}${OUT}${STONE}${SEA}
uniform vec4 uPool;
uniform float uDepth, uSplit, uFoam;
uniform vec4 uKoiAt;    // the nearest fish: x, z and its direction, for the shadow on the floor
vec2 chop(vec2 p) {
  p += 0.35 * vec2(sin(p.y * 0.9 + uTime * 0.31), cos(p.x * 0.8 - uTime * 0.27));
  return 0.11 * vec2(0.86, 0.50) * cos(dot(p, vec2(0.86, 0.50)) * 2.1 + uTime * 0.9) + 0.12 * vec2(-0.42, 0.91) * cos(dot(p, vec2(-0.42, 0.91)) * 3.4 - uTime * 1.05)
       + 0.11 * vec2(0.97, -0.24) * cos(dot(p, vec2(0.97, -0.24)) * 5.3 + uTime * 1.4) + 0.09 * vec2(0.31, 0.95) * cos(dot(p, vec2(0.31, 0.95)) * 7.9 - uTime * 1.7);
}
void main() {
  vec3 r = ray(vUv);
  if (uSplit > 0.5 && dry(r) >= 0.0) discard;
  vec3 rd = normalize(r), inv = 1.0 / rd;
  float bed = uLevel - uDepth;
  vec3 lo = vec3(uPool.x, bed, uPool.y), hi = vec3(uPool.z, uLevel, uPool.w);
  vec3 far = (mix(lo, hi, step(0.0, rd)) - uEye) * inv;
  float t = min(min(far.x, far.z), max(far.y, 0.0));
  vec3 h = uEye + rd * t, col;
  vec3 air = glow(rd), T = exp(-t * SWALLOW);
  vec2 g2 = vec2(t * 0.0016);           // blur of the stone with distance
  if (t == far.y && rd.y > 0.0) {       // the surface from below: a window to the sky, a mirror around it
    vec2 g = chop(h.xz);
    vec3 n = normalize(vec3(g.x, -1.0, g.y));
    vec3 up = refract(rd, n, 1.333);
    float s = max(dot(up, vec3(-0.499, 0.758, -0.419)), 0.0);
    vec3 day = vec3(0.42, 0.66, 0.70) + vec3(1.0, 0.95, 0.8) * (pow(s, 6.0) * 0.5 + pow(s, 90.0) * 3.0);
    vec3 m = reflect(rd, n);
    vec3 mirror = glow(m) * 1.1 + vec3(0.02, 0.10, 0.085) * net(h + m * 0.8, 2.0);
    col = up == vec3(0.0) ? mirror : mix(mirror, day, smoothstep(0.0, 0.45, up.y));
  } else {
    float c = net(h, clamp(t * 0.35, 0.0, 4.0));
    bool ground = t == far.y;
    vec2 st = ground ? h.xz * 0.27 + 0.37 : vec2(t == far.x ? h.z : h.x, h.y * 1.2) * 0.24;
    vec3 a = stone(st, vec2(g2.x, 0.0), vec2(0.0, g2.y * (ground ? 3.0 : 1.0)));
    float shade = 1.0;
    if (ground) {
      vec2 d = h.xz - uKoiAt.xy;
      d = vec2(dot(d, uKoiAt.zw), dot(d, vec2(-uKoiAt.w, uKoiAt.z)));
      shade = 1.0 - 0.72 * exp(-dot(d * vec2(2.6, 6.5), d * vec2(2.6, 6.5)));
    }
    float deep = exp(-(uLevel - h.y) * 0.22);
    col = a * vec3(0.43, 0.49, 0.445) * (vec3(0.10, 0.20, 0.20) + SUNLIGHT * (ground ? 1.0 : 0.55) * shade * (0.14 * c + 0.085 * c * c)) * deep;
    if (!ground) col *= mix(0.72, 1.0, smoothstep(0.0, 0.04, abs(fract((h.y - bed) / 0.62) - 0.5) * 0.62));
    col *= mix(0.55, 1.0, smoothstep(0.0, 0.5, min(min(h.x - lo.x, hi.x - h.x), min(h.z - lo.z, hi.z - h.z)) + (ground ? 0.0 : h.y - bed)));
  }
  col = col * T + air * (1.0 - T);
  // sunbeams: the same light, gathered along the ray
  float beam = 0.0, jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  for (int i = 0; i < 4; i++) {
    float s = (float(i) + 0.12 * jit) * 0.72 + 0.25;
    if (s < t) { vec3 p = uEye + rd * s; beam += max(net(p, 3.3) - 0.72, 0.0) * exp(-s * 0.38) * exp((p.y - uLevel) * 0.55); }
  }
  col += vec3(0.050, 0.155, 0.128) * beam * 0.56;
  if (uFoam > 0.002) {                  // the second you break the surface
    vec2 q = (vUv - 0.5) * vec2(length(uRight) / length(uUp), 1.0);
    float grow = 0.45 + 0.55 * uFoam;    // a cloud of fine bubbles that spreads and thins out
    float f = textureLod(uLight, q * 0.55 * grow + 0.13, 3.6).r * 0.6 + textureLod(uLight, q.yx * 1.3 * grow - 0.2, 2.6).r * 0.4;
    float white = uFoam * clamp(0.40 + 2.6 * (f - 0.42), 0.0, 0.80);
    col = mix(col, vec3(0.30, 0.60, 0.56), white);
  }
  col *= 1.0 - 0.30 * dot(vUv - 0.5, vUv - 0.5);
  o = vec4(screen(col), 1.0);
}
`;

/** One koi: the body swings behind the head in a travelling wave. */
export const KOI_VERT = /* glsl */ `${HEAD}
in vec3 position;
in vec3 normal;
in vec2 uv;
in float kind;
uniform mat4 uVP;
uniform vec3 uPos, uF, uU, uS;   // where it is, and its own forward, up and side
uniform vec4 uSwim;              // phase, strength, bend, fins
uniform float uSize;
out vec3 vPos;
out vec3 vNor;
out vec2 vUvk;
flat out float vKind;
void main() {
  vec3 p = position;
  float s = 0.5 - p.x, k = 5.4;
  if (kind > 1.5 && kind < 4.5) {       // paired fins row slowly
    float a = kind < 3.5 ? 1.0 : 0.45, side = p.z > 0.0 ? 1.0 : -1.0;
    float w = sin(uSwim.w + side * 0.5 - uv.y * 0.9);
    p.y += uv.x * uv.x * 0.055 * a * w;
    p.x -= uv.x * 0.030 * a * cos(uSwim.w + side * 0.5);
  }
  float e = 0.012 + 0.105 * s * s, w = k * s - uSwim.x;
  float L = uSwim.y * (e * sin(w) - 0.02 * sin(-uSwim.x)) + uSwim.z * (s - 0.3) * (s - 0.3);
  float D = uSwim.y * (0.21 * s * sin(w) + e * k * cos(w)) + uSwim.z * 2.0 * (s - 0.3);
  float q = 1.0 / sqrt(1.0 + D * D);
  vec3 side = vec3(D, 0.0, 1.0) * q, fwd = vec3(1.0, 0.0, -D) * q;
  vec3 b = vec3(0.5 - s, 0.0, L) + side * p.z + vec3(0.0, p.y, 0.0);
  vec3 n = fwd * normal.x + vec3(0.0, normal.y, 0.0) + side * normal.z;
  vPos = uPos + uSize * (uF * b.x + uU * b.y + uS * b.z);
  vNor = uF * n.x + uU * n.y + uS * n.z;
  vUvk = uv;
  vKind = kind;
  gl_Position = uVP * vec4(vPos, 1.0);
}
`;
export const KOI_FRAG = /* glsl */ `${HEAD}
in vec3 vPos;
in vec3 vNor;
in vec2 vUvk;
flat in float vKind;
out vec4 o;
uniform float uTime;
${RAY}${OUT}${SEA}
uniform sampler2D uSkin;
uniform vec3 uFin, uFinRoot;
uniform float uTop, uSplit, uSheen;   // uTop: drawn from above into the map that the surface shader bends
void main() {
  vec3 v = uEye - vPos;
  float dist = length(v);
  v /= dist;
  if (uTop > 0.5) v = vec3(0.0, 1.0, 0.0);
  if (uSplit > 0.5) { vec3 r = vPos - uEye; if (dry(r / dot(r, uFwd)) >= 0.0) discard; }
  vec3 n = normalize(vNor), base;
  float alpha = 1.0, thin = 0.0, wet = uSheen;
  if (vKind < 0.5) {
    base = texture(uSkin, vUvk).rgb;
    base *= base;
    // the relief of the scales, from the brightness of the skin
    float l = dot(base, vec3(0.33)); vec3 px = dFdx(vPos), py = dFdy(vPos);
    n = normalize(n - 0.010 * (dFdx(l) * cross(py, n) + dFdy(l) * cross(n, px)) / max(abs(dot(n, cross(px, py))), 1e-9) * 0.6);
  } else if (vKind > 4.5 && vKind < 5.5) {
    base = mix(vec3(0.004), mix(vec3(0.42, 0.27, 0.08), vec3(0.03, 0.02, 0.015), smoothstep(0.30, 0.36, vUvk.x)), smoothstep(0.215, 0.24, vUvk.x));
    wet = 0.9;
  } else if (vKind > 5.5) {
    base = uFinRoot;
  } else {
    if (!gl_FrontFacing) n = -n;
    float ray = abs(fract(vUvk.y * 21.0 + 0.12 * sin(vUvk.x * 9.0)) - 0.5) * 2.0, fork = abs(fract(vUvk.y * 42.0) - 0.5) * 2.0;
    float bone = mix(smoothstep(0.35, 0.95, ray), smoothstep(0.3, 0.9, fork), smoothstep(0.45, 0.8, vUvk.x));
    base = mix(uFinRoot, uFin, smoothstep(0.02, 0.45, vUvk.x)) * mix(0.80, 1.10, bone);
    alpha = mix(0.96, 0.50, smoothstep(0.0, 0.85, vUvk.x)) + 0.20 * bone;
    alpha *= smoothstep(1.0, 0.93, vUvk.x + 0.05 * bone) * smoothstep(0.0, 0.03, vUvk.y) * smoothstep(1.0, 0.97, vUvk.y);
    thin = 0.75;
    wet *= 0.25;
  }
  float c = uTop > 0.5 ? 1.0 : net(vPos, 0.6), nl = dot(n, uSunW);
  float sun = mix(smoothstep(-0.25, 1.0, nl), 0.45 + 0.35 * abs(nl), thin);
  float hemi = n.y * 0.5 + 0.5;
  vec3 light = mix(vec3(0.055, 0.13, 0.115), vec3(0.37, 0.44, 0.42), hemi * hemi) + vec3(1.0, 0.95, 0.84) * sun * (0.42 + 0.58 * c);
  vec3 col = base * light;
  vec3 hv = normalize(v + uSunW);
  float f = pow(1.0 - max(dot(n, v), 0.0), 4.0);
  col += wet * (vec3(0.9, 0.95, 0.85) * (pow(max(dot(n, hv), 0.0), 46.0) * 0.34 + pow(max(dot(n, hv), 0.0), 9.0) * 0.05) * (0.4 + 0.6 * c) + vec3(0.05, 0.19, 0.17) * f);
  if (uTop > 0.5) { o = vec4(col * alpha, alpha); return; }
  vec3 T = exp(-max(dist - 0.9, 0.0) * SWALLOW);
  o = vec4(screen(col * T + glow(-v) * (1.0 - T)), alpha);
}
`;

/** Dust in the water, and the bubbles of the dive. */
export const DOTS_VERT = /* glsl */ `${HEAD}
in vec4 seed;
uniform mat4 uVP;
uniform vec3 uEye, uRight, uUp, uFwd;
uniform float uTime, uLevel, uBurst, uPx, uDepth;   // burst: 0 before the surface breaks, 1 when the bubbles are gone
out float vA;
flat out float vBubble;
void main() {
  vec3 p; float size;
  vBubble = step(0.5, seed.w);
  if (vBubble < 0.5) {
    vec3 box = vec3(4.2, uDepth, 4.2);
    p = vec3(seed.xyz * box) + vec3(-0.10, 0.02, 0.03) * uTime + 0.05 * sin(uTime * 0.4 + seed.zxy * 40.0);
    p = uEye + mod(p - uEye + box * 0.5, box) - box * 0.5;
    float d = length(p - uEye);
    size = 0.0025 + 0.004 * fract(seed.x * 91.7);
    vA = 0.42 * smoothstep(3.4, 1.0, d) * smoothstep(0.12, 0.4, d) * step(p.y, uLevel);
  } else {
    float a = seed.x * 6.28318, r = sqrt(seed.y) * (0.5 + 0.9 * fract(seed.x * 13.7)), b = clamp(uBurst * (1.0 + 0.5 * seed.z), 0.0, 1.0);
    vec3 R = normalize(uRight), U = normalize(uUp);
    float z = 0.30 + 1.6 * seed.z;
    p = uEye + uFwd * z + (R * cos(a) + U * sin(a)) * r * z * (0.28 + 0.75 * b) + vec3(0.0, 0.10 + 0.9 * b * b, 0.0);
    p.y = min(p.y, uLevel - 0.02);
    size = (0.0035 + 0.022 * pow(fract(seed.x * 57.3), 7.0)) * (0.7 + 0.3 * b);
    vA = uBurst <= 0.0 || uBurst >= 1.0 ? 0.0 : smoothstep(0.0, 0.06, b) * (1.0 - smoothstep(0.35, 1.0, b));
  }
  gl_Position = uVP * vec4(p, 1.0);
  gl_PointSize = max(size * uPx / gl_Position.w, 1.5);
  if (vA <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;
export const DOTS_FRAG = /* glsl */ `${HEAD}
in float vA;
flat in float vBubble;
out vec4 o;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float d = length(q);
  if (d > 1.0) discard;
  float soft = 1.0 - smoothstep(0.2, 1.0, d);
  float rim = smoothstep(0.55, 0.92, d) * (1.0 - smoothstep(0.92, 1.0, d)), hot = 1.0 - smoothstep(0.0, 0.32, length(q - vec2(-0.32, -0.36)));
  float a = vBubble > 0.5 ? 0.12 + 0.62 * rim + 0.85 * hot : soft;
  o = vec4(0.80, 0.97, 0.90, a * vA);
}
`;

export const HOUSE_VERT = /* glsl */ `${HEAD}
in vec3 position;
in vec2 uv;
uniform mat4 uVP;
uniform vec4 uHouse;
uniform float uSize;
out vec2 vT;
void main() {
  vec3 p = position * uSize;
  float k = length(uHouse.zw), c = uHouse.z / k, s = uHouse.w / k;
  gl_Position = uVP * vec4(uHouse.x + c * p.x + s * p.z, p.y, uHouse.y - s * p.x + c * p.z, 1.0);
  vT = uv;
}
`;
export const HOUSE_FRAG = /* glsl */ `${HEAD}
in vec2 vT;
out vec4 o;
uniform sampler2D uMap;
void main() { o = vec4(texture(uMap, vT).rgb * vec3(0.90, 0.875, 0.85), 1.0); }
`;
