"""Prepare Bahawalpur game assets from local Overture GeoJSON and OSM XML extracts.
Run: python tools/build-world.py --osm '/path/*.osm' --buildings building-real.json --places place-real.json --out dist
Overture release 2026-12-16.0. Input extracts are not distributed with the code.
Output footprint database is ODbL; derived game building elevations are estimates unless source supplied height.
"""
import argparse, glob, xml.etree.ElementTree as ET, math, json, gzip, pathlib, re, hashlib, collections
p=argparse.ArgumentParser()
p.add_argument('--osm',required=True);p.add_argument('--buildings',required=True);p.add_argument('--places',required=True);p.add_argument('--out',default='dist')
a=p.parse_args();out=pathlib.Path(a.out);origin=[29.395,71.680]
def xy(lat,lon):return [round((float(lon)-origin[1])*111320*math.cos(math.radians(origin[0])),2),round((origin[0]-float(lat))*110900,2)]
def area(pts):return abs(sum(x*z2-x2*z for (x,z),(x2,z2) in zip(pts,pts[1:]+pts[:1])))/2
nodes={};ways={}
for f in glob.glob(a.osm):
 for e in ET.parse(f).getroot():
  if e.tag=='node':nodes[e.attrib['id']]=e
  elif e.tag=='way':ways[e.attrib['id']]=e
coords={k:xy(t.attrib['lat'],t.attrib['lon']) for k,t in nodes.items()}
def tags(t):return {u.attrib['k']:u.attrib['v'] for u in t.findall('tag')}
def points(t):return [coords[u.attrib['ref']] for u in t.findall('nd') if u.attrib['ref'] in coords]
def center(p):return [sum(x[0] for x in p)/len(p),sum(x[1] for x in p)/len(p)]
def category(value,name=''):
 v=(value+' '+name).lower()
 if any(k in v for k in ['marketplace','bazaar','bazar','mandi','market','mall','shopping']):return 'Market'
 if any(k in v for k in ['restaurant','fast_food','eatery','cafe','food_and','tea','bakery','ice_cream','juice','pizza','burger']):return 'Food'
 if any(k in v for k in ['store','shop','retail','fashion','electronics','pharmacy','supermarket','chemist','beauty','clothes','karyana']):return 'Shop'
 if any(k in v for k in ['hospital','clinic','health_care','doctor','medical','dental']):return 'Hospital'
 if any(k in v for k in ['school','college','university','learning','education','academy']):return 'Education'
 if any(k in v for k in ['mosque','masjid','worship','religious']):return 'Mosque'
 if any(k in v for k in ['park','garden','zoo','playground','stadium','sports']):return 'Park'
 if any(k in v for k in ['station','railway','bus','transport','fuel','petrol']):return 'Transport'
 if any(k in v for k in ['historic','monument','castle','palace','museum','library','tourism','attraction','landmark','gate','chowk']):return 'Landmark'
 if any(k in v for k in ['hotel','lodging','guest_house']):return 'Hotel'
 if any(k in v for k in ['bank','financial','atm']):return 'Bank'
 return 'Other'
def clean(s):return ' '.join(str(s).split())[:110]
places=[];land=[];rail=[];dedup=set();marketzones=[]
def add(name,x,z,cat,src,confidence=1):
 name=clean(name)
 if not name or len(name)<2 or name.casefold()=='lal suhanra national park':return
 if not(-4000<x<4000 and -3450<z<3450):return
 k=(name.casefold(),round(x/40),round(z/40))
 if k in dedup:return
 dedup.add(k);places.append([name,round(x,1),round(z,1),cat,src,round(confidence,2)])
for e in list(nodes.values())+list(ways.values()):
 t=tags(e);name=t.get('name:en',t.get('name',''))
 pos=coords[e.attrib['id']] if e.tag=='node' else center(points(e)) if points(e) else None
 v=' '.join(t.get(k,'') for k in ['shop','amenity','tourism','leisure','historic','public_transport','railway','office','natural','landuse'])
 if pos and name and v.strip() and 'military' not in v:add(name,*pos,category(v,name),'OSM')
 if e.tag!='way':continue
 pp=points(e)
 if len(pp)>=2 and t.get('railway')=='rail':rail.append(pp)
 l=t.get('landuse','');l2=t.get('leisure','');nat=t.get('natural','');amen=t.get('amenity','')
 typ='park' if l2 in ['park','garden','pitch','playground','golf_course','sports_centre','stadium'] or l in ['recreation_ground','grass','cemetery'] else 'water' if nat=='water' else 'commercial' if l=='commercial' or amen=='marketplace' else 'education' if l=='education' else ''
 if typ and len(pp)>=4 and pp[0]==pp[-1]:
  land.append([typ,name,pp[:-1]])
  if typ=='commercial':marketzones.append((center(pp),max(35,min(170,math.sqrt(area(pp))*1.3))))
# Overture provides business locations and category names; discard weak records and personal contact details.
for r in json.load(open(a.places)):
 props=r['properties'];geo=r['geometry'];name=(props.get('names') or {}).get('primary','');confidence=props.get('confidence',0);cat=props.get('basic_category') or ''
 if confidence<.48 or geo.get('type')!='Point' or not name:continue
 if props.get('operating_status') in ['closed','permanently_closed']:continue
 group=category(cat,name)
 if group=='Other' and confidence<.77:continue
 lon,lat=geo['coordinates'][:2];x,z=xy(lat,lon);add(name,x,z,group,'Overture',confidence)
city=json.load(open(out/'city.json'));featured=city['landmarks'][:9]
# Use only real coordinates from the extracts for featured markets and public destinations.
for needle in ['shahi bazar','al-muhafiz market','takbeer shopping mall','green market','grain market','women hospital','bahawal victoria hospital','general library','dring stadium','fatimah jinnah park','sadiq public school','islamia university','ss world park']:
 choices=[r for r in places if needle in r[0].casefold()]
 if choices:
  r=sorted(choices,key=lambda q:(q[4]!='OSM',-q[5]))[0]
  if not any(math.dist([r[1],r[2]],m[1:3])<16 and r[0].casefold()==m[0].casefold() for m in featured):featured.append([r[0],r[1],r[2],r[3]])
# Individually verified public points (game coordinates from the geographic references).
featured.extend([
 ['Jamia Masjid Al-Sadiq (Chowk Bazaar)',-551.4,-73.5,'Mosque'],
 ['Machli Bazaar (Haji Naeem Fish Point)',-395.4,-295.5,'Market'],
])
city['additionalPlaceSources']=['https://doam.gov.pk/public/sites/10087','https://pk.near-place.com/haji-naeem-fish-point-machli-bazaar-bahawalpur']
# Mark commercial street surroundings from mapped POIs and polygons without inventing shop names.
commercial=collections.defaultdict(list)
for r in places:
 if r[3] in ['Market','Food','Shop','Bank','Hotel']:
  k=(math.floor(r[1]/40),math.floor(r[2]/40));commercial[k].append(r)
# Real footprint polygons. Tile-relative 0.25m quantization substantially reduces transfer size.
TILE=240;Q=4;tiles=collections.defaultdict(list);exact_count=0;known=0;seen=set()
raw=json.load(open(a.buildings))
for i,r in enumerate(raw):
 g=r['geometry'];props=r['properties'];polygons=[g['coordinates']] if g['type']=='Polygon' else g['coordinates'] if g['type']=='MultiPolygon' else []
 for polygon in polygons:
  if not polygon:continue
  pp=[xy(lat,lon) for lon,lat,*_ in polygon[0]][:-1]
  if len(pp)<3:continue
  ar=area(pp)
  if ar<2.2:continue
  x,z=center(pp)
  if not(-3880<x<3880 and -3327<z<3327):continue
  # Remove duplicate quantized outlines only.
  key=(round(x*2),round(z*2),round(ar))
  if key in seen:continue
  seen.add(key)
  ix,iz=math.floor(x/TILE),math.floor(z/TILE);x0,z0=ix*TILE,iz*TILE
  q=[]
  for xx,zz in pp:
   u,v=round((xx-x0)*Q),round((zz-z0)*Q)
   if not q or q[-2:]!=[u,v]:q.extend([u,v])
  if len(q)<6:continue
  # Deterministic estimated heights; the Overture source has almost no actual heights for this city.
  has_height=props.get('height') is not None or props.get('num_floors') is not None
  n=(int(hashlib.blake2b(str(key).encode(),digest_size=4).hexdigest(),16)%1000)/1000
  close_shop=False
  kx,kz=math.floor(x/40),math.floor(z/40)
  for ii in range(kx-1,kx+2):
   for jj in range(kz-1,kz+2):
    if any((x-v[1])**2+(z-v[2])**2<19**2 for v in commercial.get((ii,jj),[])):close_shop=True
  inmarket=any((x-c[0])**2+(z-c[1])**2<r*r for c,r in marketzones)
  style=3+int(n>.5) if close_shop or inmarket else int(n*3)%3
  if has_height:
   h=props.get('height') or float(props.get('num_floors') or 1)*3.1;known+=1
  else:
   h=(3.4 if ar<38 else 6.1 if style>=3 else 3.5+(3 if n>.68 else 0))
   h+=n*.6
  h=max(2.5,min(34,float(h)))
  tiles[f'{ix},{iz}'].append([round(h*10),style,*q]);exact_count+=1
world={'tile':TILE,'q':Q,'tiles':tiles,'count':exact_count,'measuredHeights':known,'source':'Overture Maps Foundation, 2026-12-16.0, Buildings','license':'ODbL 1.0'}
with gzip.open(out/'world.dat','wt',encoding='utf-8',compresslevel=9) as f:json.dump(world,f,separators=(',',':'))
city['landmarks']=featured;city['places']=places;city['landuse']=land;city['railways']=rail;city['footprintCount']=exact_count;city['knownHeightCount']=known;city['overtureRelease']='2026-12-16.0';city['note']='Street lines, mapped public place positions and real roof/footprint outlines use open geographic data. Most building heights, facade textures, traffic, vendors and interiors are illustrative game art. Places may be incomplete or outdated.'
(out/'city.json').write_text(json.dumps(city,ensure_ascii=False,separators=(',',':')))
print('World footprints',exact_count,'tiles',len(tiles),'measured/known heights',known,'places',len(places),'featured',len(featured),'landuse',len(land),'rail lines',len(rail))
print('Markets:',[(r[0],r[1],r[2]) for r in featured if r[3]=='Market'])
