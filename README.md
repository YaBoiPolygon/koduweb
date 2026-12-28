# KoduWeb

The site of KoduWeb Solutions, a one-person web studio in Estonia: https://yaboipolygon.github.io/koduweb/

A marble leaves a small wooden house (*kodu* is Estonian for home) and rolls down a birch track past the text, between three demo sites, and into a bowl next to the contact details. Only the track exists. There is no world behind it.

- **Text in English, Estonian and Russian:** `tools/copy.mjs`. Each language is its own complete page and works without scripts.
- **The three demos:** pictures in `public/work`, links and text in `tools/copy.mjs`.
- **The track:** `RIDE` in `src/main.ts` is a list of straights and bends, like a toy track. `node tools/clear.ts` checks that it keeps off the wall and clear of itself.
- **Engine:** plain WebGL2, no 3D library. It draws only while something moves, draws only the pieces in view, and lowers its resolution if the device is slow. With reduced motion, or without a graphics chip, the page is a normal scrolling page.

## Commands
`npm run dev` · `npm run build` · `npm run check` (also `en`, `et`, `ru` or `rest` for a part) · `node tools/gpu.mjs` (time per frame) · `node tools/fps.mjs 1440x900` · `node tools/shots.mjs 390x844 name`

Pushing to `main` publishes the site. The house and bowl are rebuilt with `blender -b -P tools/props.py -- 1024 64`, then `node tools/assets.mjs`.

## Made with
From the list "20 GitHub repos for 3D":
- **Blender Skills** (EL4CTEO/blender-skills): the baking and export method for the house and bowl.
- **Open 3D Skills** (Moh4696/open-3d-skills): the pinned scroll with rests where there is text, and the checking routine.
- **Poly Haven**: the wood (white_maple_veneer) and the studio light (studio_small_09), both CC0.
- **Filament**: its `cmgen` tool turned the studio light into the ambient light and reflections; its clear-coat model is on the marbles.
- **MeshLab** (through PyMeshLab): both models checked, closed and without holes.

Not used: Blender MCP (Blender was run by a script instead). Three Geospatial, Blosm, Infinigen and HunyuanWorld make landscapes, cities and skies, which this site leaves out on purpose. Babylon.js and Spark would add a large download. TripoSG, TRELLIS.2, VGGT, Depth Anything 3, Dream Textures, MoonRay, Kimodo and Mesh2Motion need a large graphics card or make things the site does not have.

Font: Geologica (SIL Open Font License).
