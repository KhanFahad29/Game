# Bahawalpur Open World

An original browser-based 3D free-roam driving game set in Bahawalpur, Pakistan. Built with JavaScript and Three.js, using open geographic data rather than an invented street grid.

## Project contributors

- [Hafiz Muhammad Fahad Ullah Khan (@KhanFahad29)](https://github.com/KhanFahad29) — project owner, original game concept and creative direction.
- [ChatGPT / Codex (@codex)](https://github.com/codex) — AI-assisted implementation, mapping and game development.

## Play online

[Open Bahawalpur Open World](https://bahawalpur-open-world-drive.wittymural128.chatgpt.site) (owner-private preview).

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
| M | Map, zoom to individual mapped outlines, search places, set GPS route, or fast travel |
| G | Switch between sedan, motorcycle and city bus |
| E | Exit a parked vehicle, walk around, and re-enter nearby |
| I | Vehicle ignition |
| J | City service jobs, fuel GPS, and active job |
| X | Board/unload passengers at stops or refuel at stations |
| Space | Handbrake while driving; sprint on foot |
| F | Start or exit the scenic aircraft takeoff tour near the airport |
| B | Toggle mapped place labels |
| C | Change camera (chase, wide, driver cockpit, hood) |
| T | Cycle day, sunset and night |
| V | Cycle clear, winter mist and rain |
| L | Toggle headlights |
| H | Horn |
| U | Toggle engine sound |
| R | Reset car |
| P | Pause |

On-screen driving controls also support touch.

## Map and simulation

- 3,150 mapped road sections, 83,766 building footprint/roofprint polygons and 1,487 source place records in the original city extract; airport area extends the simulation beyond the extract.
- Searchable markets, shops, schools, food places and other destinations, including Farid Gate, Noor Mahal, Shahi Bazar and Machli Bazaar. The zoomable city map draws individual source outlines and named streets, displays geographic coordinates, and links to the corresponding external OpenStreetMap position for comparison. Farid Gate and the clock monument are original 3D interpretations based on public reference photos; house heights and appearance remain approximations.
- GPS route planning, safe-position fast travel, streamed city geometry, motorcycle, rickshaw and bus traffic, articulated pedestrians with varied clothing, and simulated traffic signals. Full-length oriented vehicle hulls, swept collision tests, lane spacing, and camera obstacle handling prevent many vehicle and wall clipping cases; collision and simulation tests cover the reported bike/bus overlap. Drivable sedan, motorbike and city bus with distinct handling.
- On-foot control, per-vehicle fuel tank and fuel consumption, ignition, cash balance, refueling at mapped stations, fictional city bus route and airport taxi jobs with passenger boarding, drop-off, fare rewards and GPS waypoints. Route endpoints snap to the road network; fares, routes and prices are invented gameplay parameters, not actual service information.
- Bahawalpur Airport area based on public airport/runway coordinates, with original schematic terminal, parking, apron, aircraft and scenic flight with takeoff, climb and landing, altitude and speed displays. The orange dashed airport road connector, terminal and flight animation are explicitly simulated.
- Three original photoreal-style facade atlases, an original photoreal wall-material atlas, full-storey texture UVs, subtle per-building colour variation, six extra Punjab-style residential and shopfront designs, road-facing wall selection, modelled ledges, directional facade shadows with GPU and low-cost rendering paths, correctly scaled paving and flush road drains, vegetation atlases, textured architectural materials, rooftop details, shop awnings, street signs, power wires, a reflective sedan with wheel-well body geometry, integrated lamps, shaped bumpers and rotating steerable wheels, atmospheric sky, shadows, animated rain, wet-road handling, driver cockpit and responsive synthesized engine audio. Vehicle and pedestrian static meshes are batched per material without merging moving pivots. Illustrated roadside produce carts, planters, utility cabinets and bollards are placed only where road and footprint checks permit; their geometry and tree trunks participate in collision checks. The browser can automatically reduce graphics complexity on slower hardware.
- Actual mapped geometry is used within the original city extract; airport access and buildings outside that extract are illustrative; nearly all building heights, textures, detailed landmarks, shop fronts, simulated traffic and pedestrians are illustrative. The result is not an exact photographic recreation, live traffic feed, or authoritative navigation product. Geographic data can contain gaps and errors.

## Source structure

- `dist/` – complete playable build, JavaScript source, map assets, and vendored Three.js modules.
- `tools/build-world.py` – offline preprocessing of OSM XML and Overture GeoJSON extracts using the existing road database.
- `tools/verify-world.py` – structural integrity checks for the packaged datasets.

Run `node tools/test-visual-world.mjs`, `python tools/verify-world.py`, `python tools/verify-transport.py`, `node tools/test-physics.mjs` and `node tools/test-operations.mjs` for data, connected route and simulation-state validation. Run `node --check dist/game.js` (and the other JS modules) for syntax checking. Balanced graphics are the default on hardware GPUs; software renderers start in Performance mode.

See [DATA-LICENSE.md](DATA-LICENSE.md) for map data sources and licensing. Three.js is distributed under its included MIT license.

## Geographic 3D city explorer

Open the city map (M) for a rotatable, zoomable perspective map centered on the current vehicle. It uses all 83,766 original mapped footprints and the existing geographic road network; at neighborhood scale, actual polygons are extruded into 3D. Zoomed-out city overview uses the footprint texture for performance. Map locations can be selected for GPS and fast travel, or compared with OpenStreetMap coordinates.

The local GHSL 2018 average net building-height raster calibrates estimates for 83,674 footprints in 5,726 grid cells; 91 estimates have no usable raster value and one original tagged height is preserved. Individual heights, roof designs, and facades remain approximations, not scans. Copernicus GLO-30 provides a smoothed, 30-m-source-resolution digital surface model for the aerial explorer (not a surveyed ground model). Street driving retains a level navigation/collision plane and simulated airport connector for stability. No claim is made that every real building, place or road is captured.

Reproducibility: `tools/prepare-geodata.py HEIGHT.tif DEM.tif dist/geodata.json` packages the clipped WGS84 rasters; `node tools/test-geodata.mjs` checks building identities, calibration counts and sample elevations. See DATA-LICENSE.md for original dataset links.

## Night and wet-weather rendering

Press T twice from daytime, V once for winter mist or again for rain, and P to select Cinematic graphics. The new rendering modules are intentionally independent of the geographic data and driving physics.

| Module | Responsibility |
| --- | --- |
| `dist/environment-fx.js` | Linear floating-point procedural night environment, packed AO/roughness/metalness maps, derived tangent-space normals, emissive masks, soft shafts, GPU particles and bounded planar reflection |
| `dist/world.js` | Geographic footprint extrusion, facade selection, heritage relief, sector streaming, stable randomized window emissivity and instanced props |
| `dist/realism.js` | Exposure, night/environment switching, mist and rain, bloom and cinematic camera-motion blur |
| `dist/game.js` | Graphics presets, nearby light pooling, weather input and render orchestration |
| `tools/test-environment.mjs` | Material-channel, HDR radiance and wet-patch placement tests |

The environment is an authored 32-bit floating-point sky (not a photographed HDRI); original sRGB facade colors drive approximate linear PBR maps. Night window masks are inferred from atlas colors rather than surveyed window geometry. The shader cones approximate participating-media scattering. Wet surfaces use environment reflections; one selected nearby landmark road puddle can additionally use a 384 × 256 mirrored render at approximately 7 Hz on hardware GPUs in Cinematic rain. No SSR or per-object velocity pass is implemented. The depth-reprojected blur is camera-only. Native Unreal Nanite, HISM, Niagara and World Partition require a separate engine project.

Performance controls: the 3 × 3 sector neighborhood in Performance mode expands to 5 × 5 in Balanced/Cinematic (a retention margin avoids streaming churn). The camera far plane is 720 m or 1,550 m respectively. The directional shadow box is 130 × 130 m, with 1024² Balanced or 2048² Cinematic maps; shadows are disabled in Performance mode and on software GPUs. Three nearby streetlights and one player headlight provide bounded lighting, and the particle shader uses 90 or 280 points with a 54 m fade limit. These are configured budgets, not measured FPS or draw-call guarantees. For validation, run `node tools/test-environment.mjs`.

## Street-level architectural quality

The street-detail pass adds actual rectangular openings, inset glazing, photographed-style shutter and entrance panels, projecting cornices, shop fascias, balcony rails, and masonry trim to selected road-facing footprint walls (up to 72 detailed facades per 240 m tile). Other walls retain the lighter facade-atlas approach. These original procedural designs are illustrative, not surveyed fenestration. The mapped footprint outlines and collision tests remain unchanged; extra trim, raised sidewalk surfaces and curbs are visual details, not new collision obstacles.

The original generated road-material atlas contains asphalt, interlocking paving, concrete and roadside soil. The game converts shared tileable color maps to appropriate PBR normal/roughness maps, preserves real geographic alignment and improves pavement and curb geometry. Balanced rendering uses up to 1.10 device pixel ratio and 1536² directional shadow maps on hardware GPUs; Cinematic uses up to 1.5 device pixel ratio and 2048² shadows. Performance uses 0.82 pixel ratio and no GPU shadows on software renderers. Performance depends on the device.

Run `node tools/test-facade-detail.mjs` to validate facade opening geometry and exterior panel bounds.
