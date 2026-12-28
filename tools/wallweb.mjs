import sharp from 'sharp'; console.log(await sharp('art/out/wall.png').removeAlpha().webp({ quality: 74 }).toFile('public/snake/wall.webp'));
