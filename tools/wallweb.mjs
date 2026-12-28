// Turns the render into the page background: dark steel, bright edges kept, so white text is easy to read.
import sharp from 'sharp'; const { data, info } = await sharp(process.argv[2] ?? 'art/out/wall.png').removeAlpha().raw().toBuffer({ resolveWithObject: true });
const lut = Uint8Array.from({ length: 256 }, (_, v) => Math.round(8 + 158 * (v / 255) ** 3.3)); for (let i = 0; i < data.length; i++) data[i] = lut[data[i]];
const r = await sharp(data, { raw: info }).webp({ quality: 80 }).toFile('public/snake/wall.webp'); console.log(r.width, (r.size / 1024) | 0, 'KB');
