import {body,bodyOverlap,pointInBody} from './physics.js';
const CELL=24;
const key=(x,z)=>Math.floor(x/CELL)+','+Math.floor(z/CELL);
const specs={cart:{halfW:.64,halfL:1.04,height:2.25},planter:{halfW:.39,halfL:.85,height:.94},cabinet:{halfW:.37,halfL:.48,height:1.18},bollard:{halfW:.16,halfL:.16,height:.83}};
export function streetObstacles(){
 const cells=new Map(),items=[];
 function lookup(x,z){const result=[];for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)result.push(...(cells.get(key(x+i*CELL,z+j*CELL))||[]));return result;}
 function add(item){const k=key(item.x,item.z);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(item);items.push(item);}
 return {items,add,box:b=>lookup(b.x,b.z).some(a=>bodyOverlap(a.hull,b)),point:(x,z,y=0)=>lookup(x,z).some(a=>y<a.hull.h&&pointInBody(a.hull,x,z,.04))};
}
export function placeStreetProps(segments,nearest,blocked,markets=[],limit=850){
 const index=streetObstacles();let sequence=0;
 for(const s of segments){
  if(s.kind<2||s.len<12)continue;
  for(let t=7;t<s.len-5;t+=31){
   const px=s.ax+s.dx*t,pz=s.az+s.dz*t,isMarket=markets.some(p=>Math.hypot(p[0]-px,p[1]-pz)<300);
   const n=(Math.abs(Math.round(s.ax*31+s.az*17+t*11))%997);
   if(!isMarket&&n%4!==0)continue;
   const type=isMarket&&n%4<2?'cart':n%3===0?'planter':n%3===1?'cabinet':'bollard',spec=specs[type];
   for(const side of n%2?[1,-1]:[-1,1]){
    const offset=s.half+1.55+spec.halfW+(type==='cart'?.38:0),x=px-s.dz*side*offset,z=pz+s.dx*side*offset;
    const angle=Math.atan2(s.dx,-s.dz),hull=body({x,z,angle},spec,.08);
    if(blocked(hull)||index.box(hull))continue;
    // Test the full occupied rectangle and a safety border, not merely its centre.
    let clear=true;for(const a of [-1,0,1])for(const b of [-1,0,1]){
     let nx=x+a*hull.rx*(hull.w+.35)+b*hull.fx*(hull.l+.35),nz=z+a*hull.rz*(hull.w+.35)+b*hull.fz*(hull.l+.35),r=nearest(nx,nz,0);
     if(r&&r.d<r.s.half+.75)clear=false;
    }
    if(!clear)continue;
    index.add({x,z,type,angle,hull,design:sequence++%5});break;
   }
   if(index.items.length>=limit)return index;
  }
 }
 return index;
}
