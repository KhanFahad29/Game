import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
const source=await readFile(new URL('../dist/physics.js',import.meta.url));
const {VEHICLE_SIZE,body,bodyOverlap,sweepPose,footprintIndex,pointInBody,circleHitsBody,polygonHitsBody}=await import('data:text/javascript;base64,'+source.toString('base64'));
const pose=(x,z,angle=0)=>({x,z,angle});
const check=(a,ak,b,bk)=>bodyOverlap(body(a,VEHICLE_SIZE[ak]),body(b,VEHICLE_SIZE[bk]));
// A bike nearly 5m from a bus can still overlap its front bumper.
assert.equal(check(pose(0,0),'bus',pose(0,-5.2),'bike'),true);
assert.equal(check(pose(0,0),'bus',pose(0,-6.1),'bike'),false);
assert.equal(check(pose(0,0),'bus',pose(2.05,0),'bike'),false);
assert.equal(check(pose(0,0),'bus',pose(4.5,0,Math.PI/2),'bus'),true);
assert.equal(check(pose(0,0),'car',pose(3,0),'car'),false);
// Swept contact cannot tunnel through a stationary vehicle at fast speed.
let parked=body(pose(0,0),VEHICLE_SIZE.bus);
let result=sweepPose(pose(0,15),pose(0,-20),VEHICLE_SIZE.bike,b=>bodyOverlap(b,parked));
assert.equal(result.hit,true);assert.ok(result.pose.z>=5.96);assert.ok(result.pose.z<6.35);
assert.equal(bodyOverlap(body(result.pose,VEHICLE_SIZE.bike),parked),false);
// A small diagonal setback is safe; turning the full bus must hit a nearby obstacle.
result=sweepPose(pose(0,0),pose(0,0,Math.PI/2),VEHICLE_SIZE.bus,b=>circleHitsBody(3.8,0,.3,b));
assert.equal(result.hit,true);assert.ok(result.fraction<1);
// Concave and thin source polygon edges cannot clip through the bumper.
const wall=[[-3,-.12],[3,-.12],[3,.12],[-3,.12]];
assert.equal(polygonHitsBody(wall,body(pose(0,0),VEHICLE_SIZE.car)),true);
assert.equal(polygonHitsBody(wall,body(pose(0,4),VEHICLE_SIZE.car)),false);
assert.equal(pointInBody(parked,0,4.8),true);
const city=JSON.parse(await readFile(new URL('../dist/city.json',import.meta.url)));
const world=JSON.parse(gunzipSync(await readFile(new URL('../dist/world.dat',import.meta.url))));
const index=footprintIndex(world);
let checked=0;
for(const [key,rows] of Object.entries(world.tiles).slice(0,25)){
 const [ix,iz]=key.split(',').map(Number);
 for(const row of rows.slice(0,5)){let x=ix*world.tile+row[2]/world.q,z=iz*world.tile+row[3]/world.q;assert.equal(index.box(body(pose(x,z),VEHICLE_SIZE.person)),true);checked++;}
}
assert.ok(checked>=50);
assert.equal(index.point(99999,99999),false);
assert.equal(city.knownHeightCount,world.measuredHeights);
console.log('PASS: vehicle hulls, swept braking, turn clearance, polygon intersections, '+checked+' real footprint collision samples.');
