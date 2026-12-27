import gzip
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1] / "dist"
city = json.loads((root / "city.json").read_text())
with gzip.open(root / "world.dat", "rt", encoding="utf-8") as stream:
    world = json.load(stream)
assert len(city["roads"]) == 3150
assert len(city["landmarks"]) == 24
assert len(city["places"]) >= 1400
assert sum(map(len, world["tiles"].values())) == world["count"] == city["footprintCount"] == 83766
assert all(len(row) >= 8 and len(row) % 2 == 0 and 0 <= row[1] <= 4
           for rows in world["tiles"].values() for row in rows)
assert all(len(row[2]) >= 2 for row in city["roads"])
assert any("Machli Bazaar" in row[0] for row in city["landmarks"])
assert any("Shahi Bazar" in row[0] for row in city["landmarks"])
print(f"Validated {len(city['roads'])} roads, {world['count']} footprints, {len(city['places'])} places, {len(city['landmarks'])} destinations.")
