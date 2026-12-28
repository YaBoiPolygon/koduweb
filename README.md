# KoduWeb

The website of KoduWeb Solutions, a web developer in Estonia who builds sites for local businesses. You start by a pool. Scroll, and the camera lifts off, dives in and swims from koi to koi: each one is a website I built, and the last, still unpainted, could be yours.

Live: https://yaboipolygon.github.io/koduweb/ (English, Estonian, Russian)

## How it works

- `tools/copy.mjs` holds every word in three languages. `tools/pages.mjs` turns it into three plain HTML pages that work without scripts.
- `src/pool.ts` is the scene in plain WebGL 2, without a library (17 KB of script, compressed). Above the surface it uses the water of [Prosegrain](https://github.com/YaBoiPolygon/prosegrain) (same author): rippling height field, traced light on the floor, limestone. Below it there is a second, lighter shader. Both are split along the water line while the lens passes through it.
- `src/main.ts` turns scrolling into the flight. A few pixels of scroll start the dive, which then runs on its own spring, so it is equally smooth with a wheel, a trackpad or a thumb. The page sections are real HTML, pinned into the scene with the same camera.
- The picture gets less sharp for a moment if a device cannot keep up. Everything rests after a minute without input. Reduced motion, missing WebGL and very large text get a calm version with the same content.

## Commands

    npm run dev                 # work on it
    npm run build               # pages, types, bundle
    node tools/check.mjs        # tests (en, et, ru or modes for one part)
    node tools/cost.mjs         # drawing cost and frame rate
    node tools/dive.mjs name 1440 900 0,0.5,1    # photographs of the journey
    node tools/posters.mjs      # still pictures and the share image

`tools/fish.py` computes the koi (mesh, fins and four skins) with NumPy. `tools/house.py` bakes the wooden house in Blender on GitHub's machines (`bake.yml`), `tools/house.mjs` packs it. Pushing to `main` publishes the site.

## Credits

Stone and sky: Poly Haven (CC0). Fonts: Besley, Schibsted Grotesk, Bitter, Onest (OFL). House: Blender. No stock pictures, no generated images.

Earlier versions are kept in the branches `marble-draft` and `snake-draft`.
