# KoduWeb

The site of KoduWeb Solutions, a one-person web studio in Estonia: https://yaboipolygon.github.io/koduweb/

A metal snake goes straight down the page with you, under the steel plates that carry the text. The marble run that came before is on the branch `marble-draft`.

- **Text in English, Estonian and Russian:** `tools/copy.mjs`. Each language is its own complete page and works without scripts.
- **The three demos:** pictures in `public/work`, links and text in `tools/copy.mjs`.
- **The snake:** `src/snake.ts`. The graphics chip bends one strip of mesh along a path; `src/main.ts` lays that path around the text on the page.
- **Engine:** plain WebGL2, no 3D library. The metal wall is a picture. Drawing stops 15 seconds after the last movement, and the resolution drops if the device is slow. With reduced motion nothing flips or sways.

## Commands
`npm run dev` · `npm run build` · `npm run check` · `node tools/fps.mjs 1440x900`

Pushing to `main` publishes the site; GitHub also runs the checks and photographs every page (artifact `look`). Remake the snake with `tools/snake.py`, the wall with the workflow "Render the wall" and `tools/wallweb.mjs`.

## Made with
From the list "20 GitHub repos for 3D":
- **Infinigen** (princeton-vl/infinigen, BSD-3): the outline, tilt and lift of the snake's scales, from its `snake_scale.py`.
- **Filament**: `cmgen` prepared the reflections, and the metal follows its material guide.
- **Poly Haven**: the wall's metal (blue_metal_plate) and the studio light (studio_small_09), CC0.
- **MeshLab** (PyMeshLab): thinned and checked the head.
- **Blender Skills** and **Open 3D Skills**: the scripted Blender render, and the photograph-and-check routine.

Not used: Blender MCP (a script did the job). Babylon.js, Spark, Three Geospatial, Blosm and HunyuanWorld would add a heavy engine, skies, cities or whole worlds. TripoSG, TRELLIS.2, VGGT, Depth Anything 3, Dream Textures, Kimodo, Mesh2Motion and MoonRay need a big graphics card, photos, or a character with legs.

Font: Geologica (SIL Open Font License).
