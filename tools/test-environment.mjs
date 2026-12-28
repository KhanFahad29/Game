import assert from 'node:assert/strict';
import {surfacePixels,nightRadiance,chooseHeroPatches} from '../dist/environment-fx.js';
import fs from 'node:fs';
const src=new Uint8Array([39,68,80,255,166,100,63,255,165,155,144,255,70,90,102,255]);
const a=surfacePixels(src,2,2,'facade');
assert.equal(a.normal.length,16);
assert.ok(a.emissive[0]>0);
assert.equal(a.emissive[4],0);
assert.equal(a.orm[2],0);
assert.ok(a.orm[1]<a.orm[5]);
const road=surfacePixels(src,2,2,'road');assert.ok(road.emissive.every((x,i)=>i%4===3?x===255:x===0));
const night=nightRadiance();assert.equal(night.length,512*256*4);assert.ok(night.every(Number.isFinite));let peak=0;for(let i=0;i<night.length;i+=4)peak=Math.max(peak,night[i],night[i+1],night[i+2]);assert.ok(peak>1,'HDR radiance');
const city=JSON.parse(fs.readFileSync(new URL('../dist/city.json',import.meta.url)));let segments=[];
for(const [kind,,pts] of city.roads)for(let i=1;i<pts.length;i++){const [ax,az]=pts[i-1],[bx,bz]=pts[i],len=Math.hypot(bx-ax,bz-az);if(len>.01)segments.push({ax,az,bx,bz,len,dx:(bx-ax)/len,dz:(bz-az)/len,kind,half:[1.9,2.8,3.7,4.6,5.6][kind]})}
const patches=chooseHeroPatches(city.landmarks,segments);assert.ok(patches.length>=2&&patches.length<=3);assert.ok(patches.every(p=>p.length<=5.5&&p.w<=1.6&&p.d<85));
console.log('PASS: packed PBR channels, dielectric materials, HDR night radiance, landmark-local puddles:',patches.map(p=>p.name).join(', '));
