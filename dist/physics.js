// Metre-based collision primitives used by both player and simulated traffic.
// All poses use X east, Z south, heading 0 north.
export const VEHICLE_SIZE=Object.freeze({
 car:Object.freeze({halfW:1.00,halfL:2.38,height:1.63}),
 bike:Object.freeze({halfW:.39,halfL:1.02,height:1.76}),
 bus:Object.freeze({halfW:1.30,halfL:4.96,height:3.33}),
 rickshaw:Object.freeze({halfW:.77,halfL:1.40,height:1.86}),
 person:Object.freeze({halfW:.27,halfL:.26,height:1.80})
});
export const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
export function body(p,size,margin=0){
 const a=p.angle||0,fx=Math.sin(a),fz=-Math.cos(a),rx=Math.cos(a),rz=Math.sin(a);
 return {x:p.x,z:p.z,angle:a,fx,fz,rx,rz,w:size.halfW+margin,l:size.halfL+margin,h:size.height};
}
export function extents(b){return {x:Math.abs(b.rx)*b.w+Math.abs(b.fx)*b.l,z:Math.abs(b.rz)*b.w+Math.abs(b.fz)*b.l};}
export function radiusAlong(b,x,z){return Math.abs(b.rx*x+b.rz*z)*b.w+Math.abs(b.fx*x+b.fz*z)*b.l;}
export function bodyOverlap(a,b){
 const dx=b.x-a.x,dz=b.z-a.z;
 if(Math.hypot(dx,dz)>Math.hypot(a.w,a.l)+Math.hypot(b.w,b.l))return false;
 for(const [x,z] of [[a.rx,a.rz],[a.fx,a.fz],[b.rx,b.rz],[b.fx,b.fz]])if(Math.abs(dx*x+dz*z)>=radiusAlong(a,x,z)+radiusAlong(b,x,z)-1e-5)return false;
 return true;
}
export function pointInBody(b,x,z,pad=0){const dx=x-b.x,dz=z-b.z;return Math.abs(dx*b.rx+dz*b.rz)<b.w+pad&&Math.abs(dx*b.fx+dz*b.fz)<b.l+pad}
function pointInPolygon(x,z,p){let inside=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside}
function lineHitsRectangle(x,z,nx,nz,w,l){
 let lo=0,hi=1;const dx=nx-x,dz=nz-z;
 for(const [c,d,h] of [[x,dx,w],[z,dz,l]]){
  if(Math.abs(d)<1e-9){if(c<-h||c>h)return false;continue;}
  let a=(-h-c)/d,b=(h-c)/d;if(a>b)[a,b]=[b,a];lo=Math.max(lo,a);hi=Math.min(hi,b);if(lo>hi)return false;
 }return true;
}
export function polygonHitsBody(poly,b){
 let prev=null,first=null;
 for(const [x,z] of poly){
  const dx=x-b.x,dz=z-b.z,px=dx*b.rx+dz*b.rz,pz=dx*b.fx+dz*b.fz;
  const q=[px,pz];
  if(Math.abs(px)<=b.w&&Math.abs(pz)<=b.l)return true;
  if(prev&&lineHitsRectangle(prev[0],prev[1],px,pz,b.w,b.l))return true;
  if(!first)first=q;prev=q;
 }
 if(first&&prev&&lineHitsRectangle(prev[0],prev[1],first[0],first[1],b.w,b.l))return true;
 return pointInPolygon(b.x,b.z,poly);
}
export function circleHitsBody(x,z,r,b){
 const dx=x-b.x,dz=z-b.z,px=Math.max(0,Math.abs(dx*b.rx+dz*b.rz)-b.w),pz=Math.max(0,Math.abs(dx*b.fx+dz*b.fz)-b.l);return px*px+pz*pz<r*r;
}
export function sweepPose(from,to,size,blocked){
 const delta=wrapAngle((to.angle||0)-(from.angle||0)),distance=Math.hypot(to.x-from.x,to.z-from.z),steps=Math.max(1,Math.ceil((distance+Math.abs(delta)*Math.hypot(size.halfW,size.halfL))/.30));
 let last={x:from.x,z:from.z,angle:from.angle};
 for(let i=1;i<=steps;i++){const t=i/steps,p={x:from.x+(to.x-from.x)*t,z:from.z+(to.z-from.z)*t,angle:(from.angle||0)+delta*t};if(blocked(body(p,size,.035)))return {pose:last,hit:true,fraction:(i-1)/steps};last=p;}
 return {pose:last,hit:false,fraction:1};
}
// Spatial lookup: decode only nearby source tiles. Same exclusion predicate as renderer.
export function footprintIndex(world,excluded=()=>false){
 const cache=new Map(),T=world.tile,Q=world.q,C=24;
 function bucket(ix,iz){
  const k=ix+','+iz;if(cache.has(k))return cache.get(k);
  const out=new Map();
  for(const row of world.tiles[k]||[]){let p=[],cx=0,cz=0,minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
   for(let i=2;i<row.length;i+=2){const x=row[i]/Q+ix*T,z=row[i+1]/Q+iz*T;p.push([x,z]);cx+=x;cz+=z;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);}
   if(p.length<3||excluded(cx/p.length,cz/p.length))continue;
   const f={p,minX,maxX,minZ,maxZ,height:row[0]/10+.28};
   for(let u=Math.floor(minX/C);u<=Math.floor(maxX/C);u++)for(let v=Math.floor(minZ/C);v<=Math.floor(maxZ/C);v++){const ck=u+','+v;if(!out.has(ck))out.set(ck,[]);out.get(ck).push(f);}
  }
  if(cache.size>48)cache.delete(cache.keys().next().value);
  cache.set(k,out);return out;
 }
 function query(x,z,ex,ez,match){
  const ix=Math.floor(x/T),iz=Math.floor(z/T);
  for(let i=ix-1;i<=ix+1;i++)for(let j=iz-1;j<=iz+1;j++){const b=bucket(i,j);for(let u=Math.floor((x-ex)/C);u<=Math.floor((x+ex)/C);u++)for(let v=Math.floor((z-ez)/C);v<=Math.floor((z+ez)/C);v++)for(const f of b.get(u+','+v)||[]){if(x+ex<f.minX||x-ex>f.maxX||z+ez<f.minZ||z-ez>f.maxZ)continue;if(match(f))return true;}}return false;
 }
 return {
   box(b){const e=extents(b);return query(b.x,b.z,e.x,e.z,f=>polygonHitsBody(f.p,b))},
   point(x,z,height=0,pad=0){return query(x,z,pad,pad,f=>height<f.height&&pointInPolygon(x,z,f.p))}
 };
}
