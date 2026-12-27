import * as THREE from './vendor/three.module.min.js';
export async function readFootprints(){
 const r=await fetch('./world.dat');if(!r.ok)throw Error('Building footprint data is unavailable');
 if(typeof DecompressionStream==='undefined')throw Error('This browser cannot open the compressed city geometry. Update your browser.');
 return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function randFor(n){let s=(n>>>0)||1234;return()=>{s=(1664525*s+1013904223)>>>0;return s/4294967296}}
function texture(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t}
function wallTexture(style){
 const colors=['#cbbda5','#bd9e81','#d8d2c5','#b78f72','#a8aaa4'],r=randFor(3211+style);
 return texture(512,512,(g,w,h)=>{
  g.fillStyle=colors[style];g.fillRect(0,0,w,h);
  // Render plaster, brick joints, subtle age marks and window recesses into repeatable facade textures.
  for(let i=0;i<9000;i++){g.fillStyle=r()>.5?'#2a21140b':'#ffffff13';g.fillRect(r()*w,r()*h,1+r()*12,1+r()*2)}
  if(style===1||style===3){g.strokeStyle='#50433536';g.lineWidth=1.3;for(let y=0;y<h;y+=18){g.beginPath();g.moveTo(0,y);g.lineTo(w,y);for(let x=(y/18%2)*26;x<w;x+=52){g.moveTo(x,y);g.lineTo(x,y+18)}g.stroke()}}
  g.fillStyle='#f0e4cd';g.fillRect(0,0,w,12);g.fillStyle='#756c5d';g.fillRect(0,12,w,3);g.fillStyle='#524a3f45';g.fillRect(0,245,w,8);g.fillStyle='#ead7b8';g.fillRect(0,253,w,8);
  for(let row=0;row<2;row++)for(let j=0;j<2;j++){
    let x=55+j*252,y=38+row*250;
    if(row===1&&style>=3){const bw=174;g.fillStyle='#51453a';g.fillRect(x-17,y-14,bw+34,208);g.fillStyle='#bbb6a2';g.fillRect(x-9,y-6,bw+18,36);g.fillStyle='#424b4b';g.fillRect(x,y+38,bw,144);for(let k=0;k<17;k++){g.fillStyle=k%2?'#777b72':'#666f68';g.fillRect(x,y+38+k*8,bw,2)}g.fillStyle='#202b2a';g.fillRect(x+5,y+38,8,144);g.fillRect(x+bw-11,y+38,8,144);g.fillStyle=style===3?'#8f583b':'#315a50';g.fillRect(x-8,y-8,bw+16,39);g.fillStyle='#dbccac';g.fillRect(x+5,y+1,bw-10,3);g.fillRect(x+20,y+20,bw-40,2);continue}
    g.fillStyle='#5c5042';g.fillRect(x-9,y-8,182,143);g.fillStyle='#eee2ce';g.fillRect(x-4,y-3,172,132);
    let gl=g.createLinearGradient(x,y,x+163,y+120);gl.addColorStop(0,'#7e999c');gl.addColorStop(.38,'#354e56');gl.addColorStop(1,'#24343d');g.fillStyle=gl;g.fillRect(x,y,164,125);
    g.fillStyle='#c2c8bc';g.fillRect(x+78,y,6,125);g.fillRect(x,y+58,164,5);g.fillStyle='#ffffff20';g.beginPath();g.moveTo(x+6,y+3);g.lineTo(x+30,y+3);g.lineTo(x+108,y+120);g.lineTo(x+80,y+120);g.closePath();g.fill();g.fillStyle='#a49579';g.fillRect(x-12,y+126,188,9);
    if(style===3&&row===0){g.fillStyle='#a57e49';g.fillRect(x-23,y+100,214,56);g.fillStyle='#60482c';for(let k=0;k<18;k++)g.fillRect(x-19+k*12,y+108,3,41);g.fillStyle='#e7c789';g.fillRect(x-27,y+98,224,7);g.fillRect(x-27,y+151,224,8)}
    if(style===2&&j===1){g.fillStyle='#bfc6bf';g.fillRect(x+125,y+132,63,40);g.fillStyle='#656f68';for(let q=0;q<7;q++)g.fillRect(x+131,y+138+q*4,49,2)}
  }
  g.fillStyle='#6b5f4d32';g.fillRect(0,486,w,26);g.fillStyle='#b7aa95';g.fillRect(0,495,w,5);
 });
}
const wallMats=Array.from({length:5},(_,i)=>new THREE.MeshStandardMaterial({map:wallTexture(i),roughness:.90,side:THREE.DoubleSide}));
export async function loadFacadeAtlas(){
 // Original AI-generated phototexture atlas representing local architectural styles, not imagery of specific real-world storefronts.
 try{
  const img=new Image();img.src='./assets/punjab-facades.webp';await img.decode();
  const positions=[[0,0],[1,0],[1,1],[0,1],[0,1]],w=img.naturalWidth/2,h=img.naturalHeight/2;
  for(let i=0;i<5;i++){const [x,y]=positions[i];const t=texture(512,512,(g)=>{g.drawImage(img,x*w,y*h,w,h,0,0,512,512)});wallMats[i].map.dispose();wallMats[i].map=t;wallMats[i].color.set([0xf3ead9,0xd9c2b0,0xcad0ce,0xeadeca,0xe9d5c3][i]);wallMats[i].needsUpdate=true;}
 }catch(e){console.warn('Phototexture unavailable; using procedural facades.',e)}
}
const roofTex=texture(128,128,(g,w,h)=>{let r=randFor(319);g.fillStyle='#aa9f8a';g.fillRect(0,0,w,h);for(let i=0;i<2500;i++){g.fillStyle=r()>.5?'#64605016':'#ffffff13';g.fillRect(r()*w,r()*h,r()*4+1,1+r()*2)}g.strokeStyle='#80776c66';g.strokeRect(1,1,w-2,h-2)});
const roofMat=new THREE.MeshStandardMaterial({map:roofTex,roughness:.95,side:THREE.DoubleSide});
const concrete=new THREE.MeshStandardMaterial({color:0xbdb69c,roughness:.95,side:THREE.DoubleSide});
const grassMat=new THREE.MeshStandardMaterial({color:0x798b56,roughness:1,side:THREE.DoubleSide});
const waterMat=new THREE.MeshStandardMaterial({color:0x608680,roughness:.42,metalness:.15,side:THREE.DoubleSide});
const gravelMat=new THREE.MeshBasicMaterial({color:0xb7a892,side:THREE.DoubleSide});
const steelMat=new THREE.MeshStandardMaterial({color:0x737572,metalness:.7,roughness:.47,side:THREE.DoubleSide});
const shadowMat=new THREE.MeshBasicMaterial({color:0x3c3932,transparent:true,opacity:.18,depthWrite:false,side:THREE.DoubleSide});
const wallGeometry=(v,uv)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();g.computeBoundingSphere();return g};
function roofTriangles(poly){try{return THREE.ShapeUtils.triangulateShape(poly.map(p=>new THREE.Vector2(p[0],p[1])),[])}catch{return []}}
function surface(parent,poly,y,mat){
 if(poly.length<3)return;let v=[],uv=[];for(let tri of roofTriangles(poly))for(let i of tri){let [x,z]=poly[i];v.push(x,y,z);uv.push(x/7,z/7)}if(v.length){let m=new THREE.Mesh(wallGeometry(v,uv),mat);parent.add(m)}
}
function strip(v,uv,a,b,w,y){let dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1,nx=-dz/l*w,nz=dx/l*w;let p=[[a[0]+nx,a[1]+nz],[b[0]+nx,b[1]+nz],[b[0]-nx,b[1]-nz],[a[0]-nx,a[1]-nz]];for(let i of [0,1,2,0,2,3]){v.push(p[i][0],y,p[i][1]);uv.push(p[i][0]/5,p[i][1]/5)}}
function inside(x,z,poly){let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [a,b]=poly[i],[q,r]=poly[j];if((b>z)!=(r>z)&&x<(q-a)*(z-b)/(r-b)+a)c=!c}return c}
function nearestEdge(x,z,p){let n=null,d=Infinity;for(let i=0;i<p.length;i++){let a=p[i],b=p[(i+1)%p.length],dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz;if(l<.001)continue;let t=clamp(((x-a[0])*dx+(z-a[1])*dz)/l,0,1),xx=a[0]+dx*t,zz=a[1]+dz*t,dd=Math.hypot(x-xx,z-zz);if(dd<d){d=dd;n={x:xx,z:zz,dx,dz,l:Math.sqrt(l),d:dd}}}return n}
function markerTexture(name,cat){
 const c=document.createElement('canvas');c.width=512;c.height=144;const g=c.getContext('2d');
 g.fillStyle='#1b3029ef';g.beginPath();g.roundRect(5,5,502,134,12);g.fill();g.strokeStyle='#e4c594';g.lineWidth=4;g.stroke();g.font='bold 40px Arial';g.fillStyle='#f2dfbb';g.textAlign='center';let title=name.length>30?name.slice(0,29)+'…':name;while(g.measureText(title).width>470&&title.length>6)title=title.slice(0,-2)+'…';g.fillText(title,256,60);g.font='23px Arial';g.fillStyle='#b5d2be';g.fillText(cat.toUpperCase(),256,105);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t
}
export function buildWorldScene(scene,world,data,findRoad){
 const TILE=world.tile,Q=world.q,active=new Map(),queued=[],geoTiles=world.tiles,places=data.places||[],plot=data.landuse||[],placeTiles=new Map();
 const excluded=[data.landmarks[2],data.landmarks[0]]; // detailed landmark models are rendered separately.
 function key(ix,iz){return ix+','+iz}
 for(const p of places){const k=key(Math.floor(p[1]/TILE),Math.floor(p[2]/TILE));if(!placeTiles.has(k))placeTiles.set(k,[]);placeTiles.get(k).push(p)}
 const parkGroup=new THREE.Group();scene.add(parkGroup);
 for(let [type,name,p] of plot){if(type==='park')surface(parkGroup,p,-.19,grassMat);else if(type==='water')surface(parkGroup,p,-.18,waterMat);else if(type==='commercial'||type==='education')surface(parkGroup,p,-.18,concrete)}
 let railV=[],railUV=[],steelV=[],steelUV=[];
 for(const p of data.railways||[])for(let i=1;i<p.length;i++){let a=p[i-1],b=p[i];strip(railV,railUV,a,b,1.6,-.12);for(let offset of [-.73,.73]){let dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1,nx=-dz/l*offset,nz=dx/l*offset;strip(steelV,steelUV,[a[0]+nx,a[1]+nz],[b[0]+nx,b[1]+nz],.065,.08)}}
 for(let [v,uv,mat] of [[railV,railUV,gravelMat],[steelV,steelUV,steelMat]])if(v.length)parkGroup.add(new THREE.Mesh(wallGeometry(v,uv),mat));
 const markerMaterials=new Map();
 function decode(k,row){let [ix,iz]=k.split(',').map(Number),poly=[];for(let j=2;j<row.length;j+=2)poly.push([row[j]/Q,row[j+1]/Q]);return{h:row[0]/10,style:row[1],p:poly,ix,iz}}
 function chunk(k){
  if(active.has(k)||!geoTiles[k])return;let [ix,iz]=k.split(',').map(Number),x0=ix*TILE,z0=iz*TILE,group=new THREE.Group();group.position.set(x0,0,z0);scene.add(group);
  let walls=Array.from({length:5},()=>({v:[],uv:[]})),rv=[],ru=[],shadowV=[],shadowUV=[],boxes=[],footprints=[],parapetV=[],parapetUV=[];
  for(let row of geoTiles[k]){
   let {p,h,style}=decode(k,row),cx=p.reduce((s,v)=>s+v[0],0)/p.length,cz=p.reduce((s,v)=>s+v[1],0)/p.length;
   if(excluded.some((m,i)=>Math.hypot(x0+cx-m[1],z0+cz-m[2])<(i===0?32:7)))continue;
   const maxX=Math.max(...p.map(q=>q[0])),minX=Math.min(...p.map(q=>q[0])),maxZ=Math.max(...p.map(q=>q[1])),minZ=Math.min(...p.map(q=>q[1]));footprints.push({p,h,minX,maxX,minZ,maxZ});
   let w=walls[style],floorH=style>=3?6.7:6.5;
   for(let i=0;i<p.length;i++){let A=p[i],B=p[(i+1)%p.length],len=Math.hypot(B[0]-A[0],B[1]-A[1]);if(len<.1)continue;
    // One coherent facade UV per wall; bricks and window patterns repeat at real-world scale.
    const U=Math.max(.42,len/8.5),V=Math.max(.5,h/floorH);
    let pts=[[A[0],-.25,A[1],0,0],[B[0],-.25,B[1],U,0],[B[0],h,B[1],U,V],[A[0],h,A[1],0,V]];
    for(let t of [0,1,2,0,2,3]){let q=pts[t];w.v.push(q[0],q[1],q[2]);w.uv.push(q[3],q[4])}
    if(h>3.4&&len>1.6){let p3=[[A[0],h,A[1]],[B[0],h,B[1]],[B[0],h+.28,B[1]],[A[0],h+.28,A[1]]];for(let t of [0,1,2,0,2,3]){parapetV.push(...p3[t]);parapetUV.push(t===0||t===3?0:len/4,t<2?0:.1)}}
   }
   for(let t of roofTriangles(p)){for(let i of t){let [x,z]=p[i];rv.push(x,h,z);ru.push(x/8,z/8);shadowV.push(x+h*.32,-.22,z+h*.24);shadowUV.push(0,0)}}
   boxes.push({cx,cz,h,maxX,minX,maxZ,minZ,style,p});
  }
  for(let i=0;i<5;i++){let w=walls[i];if(w.v.length){let m=new THREE.Mesh(wallGeometry(w.v,w.uv),wallMats[i]);m.receiveShadow=true;m.castShadow=true;group.add(m)}}
  if(rv.length){let m=new THREE.Mesh(wallGeometry(rv,ru),roofMat);m.receiveShadow=true;m.castShadow=true;group.add(m)}
  if(parapetV.length){let m=new THREE.Mesh(wallGeometry(parapetV,parapetUV),concrete);m.receiveShadow=true;group.add(m)}
  if(shadowV.length)group.add(new THREE.Mesh(wallGeometry(shadowV,shadowUV),shadowMat));
  // A few real-place plaques per local tile. Coordinates use the data source, not randomly assigned shop names.
  let local=(placeTiles.get(k)||[]).filter(p=>p[3]!=='Other').sort((a,b)=>(b[4]==='OSM')-(a[4]==='OSM')||b[5]-a[5]).slice(0,32);
  for(let p of local){
   let px=p[1]-x0,pz=p[2]-z0,nearest=null,d=Infinity;for(let b of boxes){if(inside(px,pz,b.p)){nearest=b;d=0;break}let dd=Math.hypot(px-b.cx,pz-b.cz);if(dd<d){d=dd;nearest=b}}
   let map=markerMaterials.get(p[0]+'|'+p[3]);if(!map){map=new THREE.SpriteMaterial({map:markerTexture(p[0],p[3]),transparent:true,depthTest:true});markerMaterials.set(p[0]+'|'+p[3],map)}
   const sprite=new THREE.Sprite(map);let hh=nearest&&d<16?nearest.h+2.0:4.8;sprite.position.set(px,hh,pz);sprite.scale.set(4.7,1.32,1);sprite.visible=false;sprite.userData.place=p;group.add(sprite)
  }
  // Shop awnings are explicitly modelled as illustrative street furniture in mapped retail clusters.
  let props=[];const rng=randFor((ix*83492791)^(iz*2971215073));
  for(let b of boxes){if(b.style<3||props.length>=24||rng()>.45)continue;let r=findRoad(x0+b.cx,z0+b.cz,0);if(!r||r.d>18)continue;let edge=nearestEdge(r.x-x0,r.z-z0,b.p);if(!edge||edge.d>11||edge.l<2.6)continue;let nx=(r.x-x0-edge.x),nz=(r.z-z0-edge.z),l=Math.hypot(nx,nz)||1;props.push({x:edge.x+nx/l*.72,z:edge.z+nz/l*.72,a:Math.atan2(edge.dz,edge.dx),w:Math.min(5.7,edge.l*.67),color:rng()})}
  const awningColors=[0xb75a41,0x547865,0xa88e57,0x406b7d],awnGeo=new THREE.BoxGeometry(1,.10,1);
  if(props.length){let mat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.85});let m=new THREE.InstancedMesh(awnGeo,mat,props.length),dummy=new THREE.Object3D();props.forEach((b,i)=>{dummy.position.set(b.x,2.85,b.z);dummy.rotation.set(.10,-b.a,0);dummy.scale.set(b.w,1,1.8);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);m.setColorAt(i,new THREE.Color(awningColors[Math.floor(b.color*4)%4]))});m.instanceMatrix.needsUpdate=true;group.add(m)}
  // Water storage tanks and occasional roof solar panels illustrate typical local roofs.
  const roofDetails=boxes.filter(b=>b.h>3.2&&(b.maxX-b.minX)>4&&(b.maxZ-b.minZ)>4&&rng()<.10&&inside(b.cx,b.cz,b.p)).slice(0,32);
  if(roofDetails.length){const tankGeo=new THREE.CylinderGeometry(.48,.52,.88,10);
   const tanks=new THREE.InstancedMesh(tankGeo,new THREE.MeshStandardMaterial({color:0x38464b,roughness:.79}),roofDetails.length);
   const cap=new THREE.InstancedMesh(new THREE.CylinderGeometry(.52,.52,.09,10),new THREE.MeshStandardMaterial({color:0x2b4246,roughness:.8}),roofDetails.length);
   const solar=new THREE.InstancedMesh(new THREE.BoxGeometry(1.45,.07,1.04),new THREE.MeshStandardMaterial({color:0x24435d,roughness:.32,metalness:.45}),Math.ceil(roofDetails.length/3));let q=new THREE.Object3D(),j=0;
   roofDetails.forEach((b,i)=>{q.position.set(b.cx,b.h+.48,b.cz);q.rotation.set(0,0,0);q.updateMatrix();tanks.setMatrixAt(i,q.matrix);q.position.y=b.h+.94;q.updateMatrix();cap.setMatrixAt(i,q.matrix);if(i%3===0){q.position.set(b.cx-1.6,b.h+.35,b.cz);q.rotation.x=.34;q.updateMatrix();solar.setMatrixAt(j++,q.matrix)}});group.add(tanks,cap,solar);}
  active.set(k,{group,footprints,ix,iz});
 }
 let lastKey='',ticks=0,radius=2;
 function update(x,z,force=false){
  const ix=Math.floor(x/TILE),iz=Math.floor(z/TILE),k=key(ix,iz);if(k!==lastKey||force){
   lastKey=k;queued.length=0;
   const candidates=[];for(let a=-radius;a<=radius;a++)for(let b=-radius;b<=radius;b++){let kk=key(ix+a,iz+b);if(geoTiles[kk]&&!active.has(kk))candidates.push({k:kk,d:a*a+b*b})}
   candidates.sort((a,b)=>a.d-b.d);for(let t of candidates){if(t.d<=2&&force)chunk(t.k);else queued.push(t.k)}
   for(let [kk,t] of active){if(Math.abs(t.ix-ix)>radius+1||Math.abs(t.iz-iz)>radius+1){scene.remove(t.group);t.group.traverse(o=>{if(o.isMesh)o.geometry.dispose()});active.delete(kk)}}
  }
  if(queued.length&&(force||++ticks%4===0))chunk(queued.shift());
  let nearby=[];for(let t of active.values())for(let o of t.group.children){if(o.isMesh&&o.receiveShadow){o.castShadow=Math.abs(t.ix-ix)<=1&&Math.abs(t.iz-iz)<=1}if(o.isSprite){let p=o.userData.place;o.visible=false;let d=Math.hypot(p[1]-x,p[2]-z);if(d<52)nearby.push({o,d,p})}}
  nearby.sort((a,b)=>a.d-b.d);let chosen=[];for(let n of nearby){if(chosen.length>=5)break;if(chosen.some(m=>Math.hypot(n.p[1]-m.p[1],n.p[2]-m.p[2])<8))continue;n.o.visible=true;chosen.push(n)}
 }
 function collision(x,z){let ix=Math.floor(x/TILE),iz=Math.floor(z/TILE);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){let t=active.get(key(ix+a,iz+b));if(!t)continue;let xx=x-t.ix*TILE,zz=z-t.iz*TILE;for(let f of t.footprints){if(xx<f.minX-.45||xx>f.maxX+.45||zz<f.minZ-.45||zz>f.maxZ+.45)continue;if(inside(xx,zz,f.p))return true;let edge=nearestEdge(xx,zz,f.p);if(edge&&edge.d<.42)return true}}return false}
 function drawMap(g,bx,bz){
  for(let [type,_,p] of plot){g.fillStyle=type==='park'?'#41634e':type==='water'?'#416d7b':type==='commercial'?'#685747':'#435c52';g.beginPath();p.forEach(([x,z],i)=>i?g.lineTo(bx(x),bz(z)):g.moveTo(bx(x),bz(z)));g.closePath();g.fill()}
  g.fillStyle='#97aca083';for(let [k,arr] of Object.entries(geoTiles)){let [ix,iz]=k.split(',').map(Number),x0=ix*TILE,z0=iz*TILE;g.beginPath();for(let row of arr){for(let i=2;i<row.length;i+=2){let x=bx(x0+row[i]/Q),z=bz(z0+row[i+1]/Q);i===2?g.moveTo(x,z):g.lineTo(x,z)}g.closePath()}g.fill()}
  g.strokeStyle='#d0b48f';g.lineWidth=1;for(let p of data.railways||[]){g.beginPath();p.forEach(([x,z],i)=>i?g.lineTo(bx(x),bz(z)):g.moveTo(bx(x),bz(z)));g.stroke()}
 }
 return{update,collision,drawMap,count:world.count,setQuality(low){radius=low?1:2;lastKey='';if(low){for(let [kk,t] of active){scene.remove(t.group);t.group.traverse(o=>{if(o.isMesh)o.geometry.dispose()});active.delete(kk)}}}};
}
