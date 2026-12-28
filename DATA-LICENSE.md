# Geographic data and third-party notices

## OpenStreetMap
Road network and relevant mapped points, land-use and railway information are derived from © OpenStreetMap contributors. The database is available under the Open Database License (ODbL) 1.0: https://opendatacommons.org/licenses/odbl/1-0/. Attribution and more information: https://www.openstreetmap.org/copyright.

## Overture Maps Foundation – December 2026 release (2026-12-16.0)
Building outlines/roofprints in `dist/world.dat` are derived from the Buildings theme (ODbL 1.0). Named public places in `dist/city.json` include data from the Places theme; source license information includes CDLA-Permissive 2.0, Apache 2.0 and CC0 1.0. OSM-derived information remains subject to the ODbL. The geographic database files are made available under the applicable original data licenses; the accompanying game renderer and art are separate from those databases.
- Attribution: https://docs.overturemaps.org/attribution/
- Licensing: https://docs.overturemaps.org/attribution/licensing/
- Buildings: https://docs.overturemaps.org/guides/buildings/
- Places: https://docs.overturemaps.org/guides/places/
- CDLA-Permissive 2.0: https://cdla.dev/permissive-2-0/
- Apache 2.0: https://www.apache.org/licenses/LICENSE-2.0
- CC0: https://creativecommons.org/publicdomain/zero/1.0/

The supplied extracted game databases are offline snapshots; they are not guaranteed to reflect real-time conditions. Approximate building heights, simulated facade designs, marker placements and procedurally generated details are not surveying or photographic data.

Additional individually verified public-place references:
- https://doam.gov.pk/public/sites/10087
- https://pk.near-place.com/haji-naeem-fish-point-machli-bazaar-bahawalpur

## Three.js
Three.js is MIT-licensed; see `dist/vendor/THREE-LICENSE.txt`. https://threejs.org/

## Original visual and audio assets

`dist/assets/punjab-facades.webp`, `dist/assets/punjab-facades-2.webp` and `dist/assets/punjab-street-facades.webp` are original generated architectural texture atlases depicting illustrative local styles, not photographic records of actual individual buildings or businesses. `dist/assets/punjab-trees.webp` is an original generated vegetation texture atlas. `dist/assets/punjab-wall-materials.webp` is an original generated photoreal-style surface material atlas. Street produce carts, planters, utility cabinets and bollards are illustrative gameplay scenery rather than a surveyed inventory. Vehicle and environment geometry and the procedural engine/horn sounds are original game assets.

## Airport extension

Public Bahawalpur Airport position and runway endpoint coordinates: https://www.pilotnav.com/airport/OPBW and https://airportguide.com/airport/info/BHV . These are used only to locate an illustrative game environment; no chart or recording is reproduced. The access link, terminal, apron, furniture, airport traffic and scenic takeoff route outside the original OSM/Overture extract are original simulated geometry, not verified infrastructure or aviation guidance.

## City services
Fuel locations derive from source place records; bus stop locations snap to roads near mapped landmarks. The bus and taxi itineraries, service structures, fuel prices, fares, passengers and flight progression are fictional game mechanics, not verified real operations.

## Farid Gate reference modelling
The landmark gate and clock monument are original mesh interpretations guided by public visual references, not measurements or a photographic scan. Reference photographs: [Punjab Tourism, Fareed Gate and Clock Tower](https://x.com/PunjabTourismPK/status/1423089370123362305), [Fareed Gate photographs](https://commons.wikimedia.org/wiki/Category:Fareed_Gate,_Bahawalpur). Reference images are not bundled. The data contains one source-measured/known building-height record; other heights and individual house facades are estimated. The in-game map offers a comparison link using the actual geographic coordinate to OpenStreetMap.

## Geographic heights and surface elevation

- **European Commission Joint Research Centre, GHSL GHS-BUILT-H ANBH R2023A, 2018, 3 arc-second WGS84**: [dataset](https://human-settlement.emergency.copernicus.eu/ghs_buH2023.php), [source raster](https://jrc-ghsl.s3.eu-central-1.amazonaws.com/ghs-built-h-anbh/r2023a/4326/3asec/2018/GHS_BUILT_H_ANBH_E2018_GLOBE_R2023A_4326_3ss_V1_0.tif). CC BY 4.0. The raster is cropped to longitude 71.63–71.74 / latitude 29.34–29.44 and quantized to decimetres; area-average heights are used to calibrate approximate individual extrusions.
- **Copernicus DEM GLO-30**: [source and license](https://registry.opendata.aws/copernicus-dem/), [source tile](https://copernicus-dem-30m.s3.eu-central-1.amazonaws.com/Copernicus_DSM_COG_10_N29_00_E071_00_DEM/Copernicus_DSM_COG_10_N29_00_E071_00_DEM.tif). Source: © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. Contains modified Copernicus DEM data; clipped to longitude 71.63–71.74 / latitude 29.33–29.44, averaged, smoothed and quantized for visual terrain. Use subject to the Copernicus DEM license.

The `dist/assets/punjab-road-materials.webp` atlas is an original AI-generated material illustration created for this project (asphalt, paving, concrete and soil). It is not a surveyed or scanned source. The facade panel crops use the project's existing original authored facade atlas.
