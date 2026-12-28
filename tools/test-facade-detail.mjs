import assert from 'node:assert/strict';
import {facadePlan,facadeBatches,buildFacade} from '../dist/facade-detail.js';
for(let h of [2.8,3.25,5.8,6.7,9.4,12.8,15.9])for(let L of [3.8,6,10,18,28])for(let style=0;style<5;style++){
 const plan=facadePlan(L,h,style,113+L*h,1.2);assert(plan);
 assert(plan.floors>=1&&plan.floors<=4);
 for(const row of plan.rows){let edge=0;for(const o of row.openings){assert(o.a>=edge&&o.b<=L);assert(o.lo>=row.bottom&&o.hi<=row.top);assert(o.b>o.a&&o.hi>o.lo);edge=o.b;}}
 const wall={v:[],uv:[],colors:[],seeds:[]},batches=facadeBatches();
 buildFacade(plan,[12,21],[12+L,21],0,1,wall,batches);
 assert.equal(wall.v.length,wall.colors.length);
 assert.equal(wall.v.length/3,wall.uv.length/2);
 assert.equal(wall.v.length/3,wall.seeds.length);
 for(const b of [wall,...Object.values(batches)]){assert(b.v.every(Number.isFinite));assert.equal(b.v.length%9,0);assert.equal(b.v.length/3,b.uv.length/2);}
 for(let i=0;i<wall.v.length;i+=9){
  let center=0,cy=0;for(let k=i;k<i+9;k+=3){center+=wall.v[k]-12;cy+=wall.v[k+1];}
  center/=3;cy/=3;
  for(const r of plan.rows)for(const o of r.openings)assert(!(center>o.a+1e-5&&center<o.b-1e-5&&cy>o.lo+1e-5&&cy<o.hi-1e-5),'wall triangle covers a recess');
 }
}
assert.equal(facadePlan(8,6,1,2,.1),null);assert.equal(facadePlan(1,6,1,2,2),null);
console.log('PASS: 175 facade variants, 1–4 storeys, bounded opening and correct batch geometry; no wall triangles cover modeled recesses.');
