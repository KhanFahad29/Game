# Bahawalpur Open World

An original browser-based 3D free-roam driving game set in Bahawalpur, Pakistan. Built with JavaScript and Three.js, using open geographic data rather than an invented street grid.

## Project contributors

- [Hafiz Muhammad Fahad Ullah Khan (@KhanFahad29)](https://github.com/KhanFahad29) — project owner, original game concept and creative direction.
- [ChatGPT / Codex (@codex)](https://github.com/codex) — AI-assisted implementation, mapping and game development.

## Play locally

No API key or npm dependencies are needed. From the repository directory, run:

```sh
python -m http.server 8000 --directory dist
```

Open http://localhost:8000 in a modern WebGL browser. On Windows, use `py` in place of `python` if necessary. Allow the world to load, then select Start Engine.

| Key | Action |
| --- | --- |
| W / Up | Accelerate |
| S / Down | Brake or reverse |
| A / D or Left / Right | Steer |
| M | Map, search places, set GPS route, or fast travel |
| C | Change camera (chase, wide, driver cockpit) |
| T | Cycle day, sunset and night |
| V | Toggle clear weather/rain |
| L | Toggle headlights |
| H | Horn |
| U | Toggle engine sound |
| R | Reset car |
| P | Pause |

On-screen driving controls also support touch.

## Map and simulation

- 3,150 mapped road sections, 83,766 building footprint/roofprint polygons and approximately 1,487 named public places.
- Searchable markets, shops, schools, food places and other destinations, including Farid Gate, Noor Mahal, Shahi Bazar and Machli Bazaar.
- GPS route planning, fast travel, streamed city geometry, vehicle traffic and pedestrian models.
- Original photoreal-style facade atlas, reflective sedan with rotating wheels and steering, atmospheric sky, shadows, animated rain, wet-road handling, driver cockpit and responsive synthesized engine audio. The browser can automatically reduce graphics complexity on slower hardware.
- Actual mapped geometry is used within the game area; nearly all building heights, textures, detailed landmarks, shop fronts, simulated traffic and pedestrians are illustrative. The result is not an exact photographic recreation, live traffic feed, or authoritative navigation product. Geographic data can contain gaps and errors.

## Source structure

- `dist/` – complete playable build, JavaScript source, map assets, and vendored Three.js modules.
- `tools/build-world.py` – offline preprocessing of OSM XML and Overture GeoJSON extracts using the existing road database.
- `tools/verify-world.py` – structural integrity checks for the packaged datasets.

Run `python tools/verify-world.py` and `node --check dist/game.js && node --check dist/world.js && node --check dist/realism.js` for basic validation.

See [DATA-LICENSE.md](DATA-LICENSE.md) for map data sources and licensing. Three.js is distributed under its included MIT license.
