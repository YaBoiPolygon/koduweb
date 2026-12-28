// Packs what Blender, Poly Haven and Filament's cmgen produced into public/run.
import sharp from 'sharp'; import fs from 'node:fs';
fs.mkdirSync('public/run', { recursive: true });
await sharp('art/src/maple.jpg').resize(1024, 1024).webp({ quality: 76 }).toFile('public/run/wood.webp');
await sharp('art/out/props.png').removeAlpha().webp({ quality: 86 }).toFile('public/run/props.webp');
await sharp('art/out/env/studio/skybox.png').removeAlpha().resize(256, 256).webp({ quality: 80 }).toFile('public/run/light.webp');
fs.copyFileSync('art/out/props.bin', 'public/run/props.bin');
for (const f of fs.readdirSync('public/run')) console.log(f, (fs.statSync('public/run/' + f).size / 1024).toFixed(0) + ' KB');
