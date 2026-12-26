# Lagos in 3D

A scroll-driven, low-poly 3D map of Lagos for **Owa**, an invented same-day parcel service.
As you scroll, a danfo carries one parcel from a kiosk in Yaba, through Ojuelegba and over
Third Mainland Bridge, to Obalende, where a runner takes it on to a door on Victoria Island.

**Live:** https://owa-lagos-3d.web.app · **Case study:** https://daniel-iyoha.web.app/work/lagos-in-3d

Owa is not a real company. The site is a concept piece showing 3D and scroll motion on the web.

## How it works

- **Astro** static page. All the words are HTML; the 3D map sits behind them (`aria-hidden`).
- **Three.js** map (`src/scripts/world.ts`, `props.ts`, `geo.ts`): roads, lagoon, bridge, the danfo,
  kiosks and traders built in code, plus CC0 building and car models (see `ASSETS.md`) drawn as
  instanced meshes. It renders only when something changes, and only the buildings in view
  (`crowd.ts`), with a simpler version of each model once it is too far away to tell.
- **Scroll** (`src/scripts/stage.ts`): every `[data-anchor]` section is a camera keyframe. GSAP
  ScrollTrigger with Lenis turns scroll into a story position; the camera blends between keyframes
  and drops to street level at each stop. Touch screens scroll natively, without Lenis.
- **Loading screen** (`src/components/Intro.astro`, `src/scripts/intro.ts`): a flat map where the
  orange route is the progress bar. It draws as the 3D code, first frame and models arrive and each
  stop is drawn once out of sight (so the first scroll is smooth; 15 s at most), then the
  map tilts into the 3D view. Once a visit, skippable (button, Escape, scroll), never with reduced
  motion; `?intro=1` shows it again.
- **Theme switch**: the sun or moon rises out of the toggle and the new theme spreads from it (a view
  transition); the map passes through dusk or dawn before settling.
- **Fallbacks**: reduced motion and browsers without WebGL get still pictures of each stop and never
  download the 3D code. On a second look in the same visit there is no loading screen, so phones
  see a picture of the opening map first and start the 3D on the first touch or scroll.

## Run it

```sh
npm install
npm run dev        # http://localhost:4441
npm test           # builds, previews on :4442 and runs the Playwright tests in Chrome
npm run stills     # regenerates the still pictures (dev server running)
```

`npm run models` repacks the Kenney kits into `public/models/` and works out their simpler far-away
versions (`src/data/far-models.json`); it needs the original zips in
`_downloads/` (not in the repo, see `ASSETS.md`).

## Credits

Building and car models: [Kenney](https://kenney.nl) asset kits, CC0. Everything else, including the
danfo, is built in code.
