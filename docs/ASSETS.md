# Assets

Only CC0 textures and models are used in the world. CC0 means free for any use, with no credit required. Add a line before using one.

All of these come from Poly Haven (https://polyhaven.com, licence: https://polyhaven.com/license). Each page is `https://polyhaven.com/a/` plus the name.

| Name | Used for |
|---|---|
| `aerial_rocks_02` | Cliffs and rock, cut stone (bridge, steps, path, tower) |
| `forrest_ground_01` | Moss and short grass |
| `forest_ground_04` | Soil, garden beds, sand on building sites |
| `ganges_river_pebbles` | Beach |
| `castle_wall_slates` | Stone walls of every building, chimneys, footings |
| `roof_slates_02` | Roofs |
| `pine_bark` | Bark and wood |
| `fir_tree_01` (twig pictures only) | Fir boughs |
| `tree_small_02` (leaf pictures only) | Leaf clusters |
| `rock_moss_set_01`, `rock_moss_set_02` | Stones, simplified |
| `belfast_sunset_puresky` | Sky and evening light, mirrored |

## Pictures for Today
`public/today` holds still pictures of the World itself, made with `prototype/valley` from made-up entries. They use only the assets above.

## Fonts
From Google Fonts, all under the SIL Open Font License 1.1, which allows use in any app. The files in `src/fonts` hold one script and only the weights in use.

| Font | Designed by | Used for |
|---|---|---|
| Anek Latin, Anek Bangla | Ek Type | The whole app; type option 1 for Today |
| Tiro Bangla | Tiro Typeworks | Titles and Wrapped |
| Alkatra | Suman Bhandary | Type option 2 for Today |
| Ysabeau | Christian Thalmann | Type option 3 for Today |
| Noto Serif Bengali | Google | Type option 3 for Today, Bangla |

## How the World's files are made
The files in `public/world` are made from these by `scripts/world/assets.mjs`. The mountains are made by `scripts/world/land.mjs` and use no outside data. Trees, grass, reeds, flowers and the library are made in `src/world/shapes.ts`, the other places in `src/world/places.ts`, and buildings that are still going up in `src/world/site.ts`. Wood, plaster, cloth, paint, leather, glass and posters use no pictures: they are worked out in `src/world/built.ts`.
