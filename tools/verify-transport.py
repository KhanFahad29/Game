import ast
import json
import math
import re
from pathlib import Path
from collections import defaultdict, deque

dist=Path(__file__).resolve().parents[1]/"dist"
city=json.loads((dist/"city.json").read_text())
source=(dist/"transport.js").read_text()
airport=ast.literal_eval(re.search(r"export const airportRoads=(\[.*?\n\]);",source,re.S).group(1))
segments=[]
adj=defaultdict(set)
for _,name,points in city["roads"]+airport:
    for a,b in zip(points,points[1:]):
        a,b=tuple(a),tuple(b)
        if math.dist(a,b)<.12: continue
        adj[a].add(b); adj[b].add(a);segments.append((a,b))
def snap(p):
    best=(float("inf"), None, None)
    for a,b in segments:
        dx,dz=b[0]-a[0],b[1]-a[1]
        t=max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz)))
        dist=math.dist(p,(a[0]+dx*t,a[1]+dz*t))
        if dist<best[0]:best=(dist,a if t<.5 else b,(a[0]+dx*t,a[1]+dz*t))
    return best
points={p[0]:p[1:3] for p in city["landmarks"]}
points["Bahawalpur Airport"]=[3020,4910]
start=snap((points["Farid Gate"][0]+40,points["Farid Gate"][1]+8))[1]
visited={start};q=deque([start])
while q:
    a=q.popleft()
    for b in adj[a]-visited:visited.add(b);q.append(b)
for name in ["University Chowk","Farid Gate","Fawara Chowk","Bahawalpur Railway Station","Bahawalpur Airport"]:
    distance,node,position=snap(points[name])
    assert distance<150, (name,distance)
    assert node in visited, (name,node,"disconnected")
    print(f"{name}: connected, road {distance:.1f} m from source point")
print(f"Verified connected transport routes over {len(visited)} reachable graph nodes.")
