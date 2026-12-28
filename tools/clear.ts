import { Path, layOut } from '../src/track.ts'; import fs from 'node:fs';
// The ride must keep off the wall and clear of itself.  node tools/clear.ts
const parts = eval(fs.readFileSync('src/main.ts', 'utf8').match(/const RIDE[^=]*= (\[[\s\S]*?\n\]);/)![1]), p = new Path(layOut([0, 0, -0.75], 0, parts)); let back = 9, front = -9, at = 0, gap = 9, g = 0;
p.p.forEach((q, i) => { if (i > 20) { if (q[2] < back) { back = q[2]; at = i / 10; } front = Math.max(front, q[2]); } });
for (let i = 0; i < p.p.length; i += 2) for (let j = i + 22; j < p.p.length; j += 2) { const a = p.p[i], b = p.p[j], d = Math.abs(a[1] - b[1]); if (Math.hypot(a[0] - b[0], a[2] - b[2]) < 0.7 && d < gap) { gap = d; g = i / 10; } }
console.log({ back: +back.toFixed(2), at, front: +front.toFixed(2), length: p.length, headroom: +gap.toFixed(2), g }); if (back < -0.45 || gap < 1.05) { console.log('FAIL'); process.exitCode = 1; }
