# 3D assets: licence log

Every downloaded model gets a row here before it goes into the build. Checked 19 Dec 2026.

## Shortlist (all CC0 1.0, no attribution required)

| Pack | Source | Licence on the page | Models | Use for | Formats |
|---|---|---|---|---|---|
| City Kit (Roads) | https://kenney.nl/assets/city-kit-roads | "CC0 License" → CC0 1.0 deed | 90 | road tiles, kerbs, bridge pieces, lamp posts | check the download for GLB |
| City Kit (Commercial) | https://kenney.nl/assets/city-kit-commercial | "CC0 License" | 50 | VI towers, shopfront blocks | check the download for GLB |
| City Kit (Suburban) | https://kenney.nl/assets/city-kit-suburban | "CC0 License" | 40 | low houses for Yaba side streets | check the download for GLB |
| Car Kit | https://kenney.nl/assets/car-kit | "CC0 License" | 45 | background traffic (recoloured, no brand marks) | check the download for GLB |
| Ultimate Buildings (backup) | https://quaternius.com/packs/ultimatetexturedbuildings.html | "CC0" → CC0 1.0 deed | 76 | extra building variety | FBX / OBJ / Blend only: needs conversion to GLB |

Kenney's support page: "all game assets on the asset pages are public domain licensed (CC0)… Attribution is not required."
Quaternius FAQ: kits are "either CC0 or the QAL License" — the per-kit licence .txt in each download must say CC0 before it is used.

## Built in code (not from kits)

The danfo (hero), kiosk with umbrella, rooftop water tanks, roof-rack parcels, invented shop and street signs, runner figure, Third Mainland deck details. The kits are generic Western city pieces, so they get recoloured and dressed with these Lagos props.

## Downloaded files

Downloaded 19 Dec 2026 from kenney.nl with Daniel's OK, into `_downloads/` (gitignored). Each zip's own `License.txt` says "License: (Creative Commons Zero, CC0)" and "crediting … is not a requirement".

| Zip | Version in License.txt | Size | GLB? |
|---|---|---|---|
| kenney_city-kit-roads.zip | City Kit Roads 2.2 | 2.9 MB | yes |
| kenney_city-kit-commercial_2.1.zip | City Kit Commercial 2.1 | 4.1 MB | yes |
| kenney_city-kit-suburban_20.zip | City Kit Suburban 2.0 | 3.0 MB | yes |
| kenney_car-kit.zip | Car Kit 3.1 | 4.8 MB | yes |

`node scripts/pack-models.mjs` packs only the models the page uses (list in that script) into `public/models/{roads,commercial,suburban,cars}.glb`, meshopt-compressed, 680 KB in all. The footer credits Kenney anyway.

## Rasters

`public/stills/*.webp` are screenshots of this page's own 3D scene, made by `scripts/stills.mjs` (Playwright + ffmpeg). No generated or stock images.
