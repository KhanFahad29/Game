import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.min.js';
import {batchStaticMeshes} from '../dist/mesh-batch.js';
import {placeStreetProps} from '../dist/street-placement.js';
import {body,VEHICLE_SIZE} from '../dist/physics.js';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {footprintIndex} from '../dist/physics.js';

const root=new THREE.Group(),mat=new THREE.MeshStandardMaterial(),pivot=new THREE.Group();
root.add(pivot);
for(let i=0;i<5;i++){const m=new THREE.Mesh(new THREE.BoxGeometry(1,2,3),mat);m.position.set(i*2,.5,0);m.rotation.y=i*.1;root.add(m);}
for(let i=0;i<3;i++){const m=new THREE.Mesh(new THREE.SphereGeometry(.4,12,8),mat);m.position.set(i,0,0);pivot.add(m);}
const beforeBounds=new THREE.Box3().setFromObject(root,true),stats=batchStaticMeshes(root),afterBounds=new THREE.Box3().setFromObject(root,true);
assert.equal(stats.before,8);assert.equal(stats.after,2);assert(beforeBounds.min.distanceTo(afterBounds.min)<1e-5);assert(beforeBounds.max.distanceTo(afterBounds.max)<1e-5);
assert.equal(pivot.children.length,1);pivot.rotation.x=1.25;assert.equal(pivot.rotation.x,1.25);
assert.equal(root.children.filter(m=>m.isMesh).length,1);
assert(root.children.find(m=>m.isMesh).geometry.attributes.normal.count>0);

const data=JSON.parse(readFileSync(new URL('../dist/city.json',import.meta.url),'utf8')),world=JSON.parse(gunzipSync(readFileSync(new URL('../dist/world.dat',import.meta.url))));
const HALF=[1.9,2.8,3.7,4.6,5.6],segments=[],grid=new Map(),CELL=48;
for(const [kind,name,p] of data.roads)for(let i=1;i<p.length;i++){
 const [ax,az]=p[i-1],[bx,bz]=p[i],len=Math.hypot(bx-ax,bz-az);if(len<.12)continue;
 const s={ax,az,bx,bz,len,kind,name,half:HALF[kind],dx:(bx-ax)/len,dz:(bz-az)/len};segments.push(s);
 for(let x=Math.floor((Math.min(ax,bx)-16)/CELL);x<=Math.floor((Math.max(ax,bx)+16)/CELL);x++)for(let z=Math.floor((Math.min(az,bz)-16)/CELL);z<=Math.floor((Math.max(az,bz)+16)/CELL);z++){const k=x+','+z;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(s);}
}
function nearest(x,z){let best=null;for(const s of grid.get(Math.floor(x/CELL)+','+Math.floor(z/CELL))||[]){let t=Math.min(1,Math.max(0,((x-s.ax)*s.dx+(z-s.az)*s.dz)/s.len)),d=Math.hypot(x-s.ax-t*(s.bx-s.ax),z-s.az-t*(s.bz-s.az));if(!best||best.d>d)best={s,d};}return best;}
const footprints=footprintIndex(world),markets=data.landmarks.filter(p=>p[3]==='Market'||p[3]==='Old City').map(p=>[p[1],p[2]]);
const props=placeStreetProps(segments,nearest,b=>footprints.box(b),markets);
assert(props.items.length>100);assert(props.items.some(p=>p.type==='cart'));assert(props.items.some(p=>p.type==='planter'));
for(const item of props.items){
 assert(!footprints.box(item.hull));assert(props.box(body({x:item.x,z:item.z,angle:item.angle},VEHICLE_SIZE.car)));
 assert(props.point(item.x,item.z));assert(!props.point(item.x,item.z,10));
 const b=item.hull;for(const a of [-1,0,1])for(const c of [-1,0,1]){const x=b.x+a*b.rx*(b.w+.35)+c*b.fx*(b.l+.35),z=b.z+a*b.rz*(b.w+.35)+c*b.fz*(b.l+.35),r=nearest(x,z);assert(!r||r.d>=r.s.half+.75-1e-6);}
}
console.log('PASS:',stats.before,'drawables reduced to',stats.after,'without changing bounds or pivots;',props.items.length,'road-safe, footprint-clear street props.');
