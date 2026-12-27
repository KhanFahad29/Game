import * as THREE from './vendor/three.module.min.js';
import {batchStaticMeshes} from './mesh-batch.js';
import {canvasTexture} from './realism.js';
import {vehicleContactShadow} from './realism.js';
import {body as collisionBody,bodyOverlap,circleHitsBody,pointInBody} from './physics.js';
const TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const std=(c,r=.8,m=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});
const boxGeo=new THREE.BoxGeometry(1,1,1);
const dummy=new THREE.Object3D();
function mesh(parent,geo,mat,x=0,y=0,z=0){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.receiveShadow=true;parent.add(m);return m;}
function box(parent,mat,x,y,z,w,h,d){const m=mesh(parent,boxGeo,mat,x,y,z);m.scale.set(w,h,d);return m;}
function cylinder(parent,mat,x,y,z,r1,r2,h,n=16){return mesh(parent,new THREE.CylinderGeometry(r1,r2,h,n),mat,x,y,z);}
function setMatrix(target,i,x,y,z,w,h,d,ry=0,rx=0){dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,0);dummy.scale.set(w,h,d);dummy.updateMatrix();target.setMatrixAt(i,dummy.matrix);}
function fromInstances(parent,geo,mat,items,cast=false){if(!items.length)return;const m=new THREE.InstancedMesh(geo,mat,items.length);items.forEach((b,i)=>setMatrix(m,i,...b));m.instanceMatrix.needsUpdate=true;m.castShadow=cast;m.receiveShadow=true;m.computeBoundingSphere();parent.add(m);return m;}
function seeded(n){let s=n>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
function arcPoints(w,h,scallops=0,steps=48){
 const a=w/2,base=h-a,out=[];for(let i=0;i<=steps;i++){let t=i/steps*Math.PI,rr=1+(scallops?.040*Math.cos(t*scallops*2):0);out.push([Math.cos(t)*a*rr,base+Math.sin(t)*a*rr]);}return out;
}
function solidArch(w,h,depth,mat){const s=new THREE.Shape();s.moveTo(-w/2,0);s.lineTo(w/2,0);for(const [x,y] of arcPoints(w,h,0,28))s.lineTo(x,y);s.closePath();return new THREE.Mesh(new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:false}),mat);}
function archBand(w,h,th,depth,mat,scallop=0){const s=new THREE.Shape();s.moveTo(-w/2-th,0);for(let [x,y] of arcPoints(w+2*th,h+th,scallop).reverse())s.lineTo(x,y);s.lineTo(w/2+th,0);s.lineTo(w/2,0);for(let [x,y] of arcPoints(w,h,scallop))s.lineTo(x,y);s.lineTo(-w/2,0);s.closePath();return new THREE.Mesh(new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:false}),mat);}
function portal(w,h,openingW,openingH,depth,mat){const s=new THREE.Shape();s.moveTo(-w/2,0);s.lineTo(-w/2,h);s.lineTo(w/2,h);s.lineTo(w/2,0);s.lineTo(openingW/2,0);for(const [x,y] of arcPoints(openingW,openingH,7,80))s.lineTo(x,y);s.lineTo(-openingW/2,0);s.closePath();return new THREE.Mesh(new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:false,curveSegments:20}),mat);}
function mosaicTexture(){
 const tex=canvasTexture(256,256,(g,w,h)=>{
  g.fillStyle='#c9d7cf';g.fillRect(0,0,w,h);
  for(let y=0;y<=h;y+=32)for(let x=0;x<=w;x+=32){let px=x+(y/32%2)*16,py=y;
   g.strokeStyle='#316b96';g.lineWidth=2.1;g.beginPath();for(let i=0;i<16;i++){let a=i*TAU/16,r=i%2?6:13;let xx=px+Math.sin(a)*r,yy=py+Math.cos(a)*r;i?g.lineTo(xx,yy):g.moveTo(xx,yy);}g.closePath();g.stroke();g.fillStyle='#668ea0';g.fillRect(px-2,py-2,4,4);g.strokeStyle='#8b9f9d';g.strokeRect(px-16,py-16,32,32);}
  let r=seeded(29);for(let i=0;i<1600;i++){g.fillStyle=r()<.5?'#241a1618':'#fff4ce18';g.fillRect(r()*w,r()*h,r()*3+1,1+r()*3);}
 },true);tex.repeat.set(.75,.75);return tex;
}
function stoneTexture(color){return canvasTexture(256,256,(g,w,h)=>{g.fillStyle=color;g.fillRect(0,0,w,h);let r=seeded(239);for(let i=0;i<12000;i++){g.fillStyle=r()<.5?'#3a2c2021':'#ffffff17';g.fillRect(r()*w,r()*h,1+r()*4,1+r()*3);}for(let y=0;y<h;y+=64){g.fillStyle='#533b2412';g.fillRect(0,y,w,1);}},true);}
function dome(parent,mat,x,y,z,r,height){let points=[];for(let i=0;i<=22;i++){let t=i/22*Math.PI/2;points.push(new THREE.Vector2(Math.cos(t)*r,Math.sin(t)*height));}let m=mesh(parent,new THREE.LatheGeometry(points,32),mat,x,y,z);return m;}
function placeArchitecturalArch(parent,x,y,z,w,h,mat,trim){const a=solidArch(w,h,.07,mat);a.position.set(x,y,z);parent.add(a);const b=archBand(w,h,.10,.09,trim);b.position.set(x,y-.025,z+.04);parent.add(b);}
export function buildLandmarks(scene,marks,nearest){
 const ivory=std(0xded1b6,.92),ivoryMap=new THREE.MeshStandardMaterial({map:stoneTexture('#d9cfb6'),roughness:.94}),mosaic=new THREE.MeshStandardMaterial({map:mosaicTexture(),roughness:.82,side:THREE.DoubleSide}),blue=std(0x487b9d,.82),plinth=std(0x98563a,.90),recess=std(0x2f3530,.94),gold=std(0x9b853b,.35,.6),brass=std(0x514739,.55,.35),warmLight=new THREE.MeshStandardMaterial({color:0xffcc7c,emissive:0xffa538,emissiveIntensity:.02,roughness:.6});
 const gate=new THREE.Group(),ng=nearest(marks[0][1],marks[0][2],1);gate.position.set(marks[0][1],0,marks[0][2]);if(ng)gate.rotation.y=Math.atan2(ng.s.dx,ng.s.dz);
 const body=portal(10.8,8.95,7.6,7.3,1.90,ivoryMap);body.position.z=-.95;body.castShadow=true;gate.add(body);
 // The blue patterned spandrels and scalloped inner arch are modelled in three dimensions.
 for(let side of [-1,1]){
  const front=portal(9.86,8.37,7.60,7.3,.045,mosaic);front.position.set(0,.21,side*1.005);gate.add(front);
  let band=archBand(7.57,7.29,.13,.065,ivory,7);band.position.z=side*1.065;gate.add(band);
  box(gate,blue,0,8.57,side*1.03,10.16,.15,.085);box(gate,ivory,0,8.90,side*1.01,10.85,.32,.25);
  for(let x of [-4.95,4.95])box(gate,blue,x,4.50,side*1.04,.15,8.12,.08);
 }
 const parapet=[];for(let i=-5;i<=5;i++){let a=solidArch(.65,.88,.43,ivory);a.position.set(i*.86,8.97,-.23);gate.add(a);let b=solidArch(.34,.54,.45,blue);b.position.set(i*.86,9.06,-.225);gate.add(b);}
 for(let x of [-5.44,5.44]){
  box(gate,plinth,x,.72,0,2.35,1.44,3.0);box(gate,ivoryMap,x,5.30,0,2.40,8.35,2.58);box(gate,ivory,x,9.35,0,2.8,.34,2.88);
  for(let z of [-1.335,1.335]){
   for(let y of [1.58,4.38,7.32]){
    box(gate,blue,x,y+1.02,z,1.82,2.22,.09);placeArchitecturalArch(gate,x,y+.04,z+Math.sign(z)*.065,1.38,1.75,recess,ivory);
    if(y<7){box(gate,ivory,x,y+.15,z+Math.sign(z)*.24,1.68,.20,.32);const lattice=[];for(let i=0;i<8;i++)for(let j=0;j<2;j++)lattice.push([x-.67+i*.19,y+.31+j*.15,z+Math.sign(z)*.28,.055,.14,.06]);fromInstances(gate,boxGeo,ivory,lattice);}
   }
   for(let y of [1.44,4.19,7.12,9.1])box(gate,ivory,x,y,z,2.52,.17,.18);
  }
  cylinder(gate,ivory,x,9.56,0,1.27,1.39,.25,24);dome(gate,ivoryMap,x,9.68,0,1.38,1.32);
  for(let i=0;i<12;i++){let a=i*TAU/12,pts=[];for(let j=0;j<=16;j++){let q=j/16*Math.PI/2;pts.push(new THREE.Vector3(x+Math.cos(a)*Math.cos(q)*1.39,9.68+Math.sin(q)*1.33,Math.sin(a)*Math.cos(q)*1.39));}mesh(gate,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),14,.025,4,false),ivory);}
  cylinder(gate,gold,x,11.2,0,.07,.17,.76,10);for(let k=0;k<3;k++)mesh(gate,new THREE.SphereGeometry(.12-k*.024,10,7),gold,x,11.10+k*.23,0);
 }
 const letter=canvasTexture(512,144,(g,w,h)=>{g.clearRect(0,0,w,h);g.fillStyle='#527a6b';g.strokeStyle='#e8dfcb';g.lineWidth=7;g.font='bold 64px Arial';g.textAlign='center';g.strokeText('بابِ فرید',w/2,76);g.fillText('بابِ فرید',w/2,76);g.font='bold 23px Arial';g.fillText('FAREED GATE',w/2,120);});
 const signage=new THREE.MeshStandardMaterial({map:letter,transparent:true,roughness:.85,depthWrite:false});for(let side of [-1,1]){const s=mesh(gate,new THREE.PlaneGeometry(3.2,.9),signage,0,7.94,side*1.108);s.rotation.y=side===1?0:Math.PI;}
 // Historically inspired clock monument in the mapped roundabout; modelling details are illustrative.
 // Original model refined to match the photographed real Fareed Gate roundabout.
 scene.add(gate);
 const clock=new THREE.Group();clock.position.set(335.75,.11,-67.30);
 const stone=std(0xa17d61,.88),paint=std(0x314b40,.82),goldStone=std(0xc79548,.75),black=std(0x232723,.88),terra=std(0x91513b,.86),stucco=std(0xe5c6a2,.89);
 // Circular tiled island, red masonry and exposed ironwork below the clock.
 cylinder(clock,stone,0,.20,0,4.25,4.38,.40,48);cylinder(clock,terra,0,.43,0,4.04,4.14,.18,48);cylinder(clock,std(0x6f7848,.95),0,.54,0,3.92,3.92,.08,48);
 const curb=[];for(let i=0;i<44;i++){let a=i*TAU/44;curb.push([Math.cos(a)*4.19,.23,Math.sin(a)*4.19,.60,.24,.23,-a+Math.PI/2,0]);}fromInstances(clock,boxGeo,black,curb.filter((_,i)=>i%2===0));fromInstances(clock,boxGeo,goldStone,curb.filter((_,i)=>i%2!==0));
 cylinder(clock,terra,0,.88,0,2.05,2.26,.72,32);cylinder(clock,stucco,0,1.29,0,2.05,2.1,.16,32);
 for(let i=0;i<8;i++){let a=i*TAU/8,pivot=new THREE.Group();pivot.rotation.y=a;clock.add(pivot);box(pivot,terra,0,.84,1.98,1.12,.69,.12);placeArchitecturalArch(pivot,0,.57,2.063,.63,.53,terra,stucco)}
 box(clock,terra,0,1.53,0,2.10,.28,2.10);box(clock,stucco,0,1.72,0,1.89,.13,1.89);
 for(let side of [-1,1])for(let q of [-1,1]){box(clock,terra,side*.55,4.38,q*.55,.19,5.15,.19);box(clock,paint,side*.55,4.38,q*.55,.095,4.82,.095)}
 for(let y of [2.22,3.60,4.98,6.20]){box(clock,terra,0,y,0,1.49,.20,1.49);for(let a of [0,Math.PI/2,Math.PI,3*Math.PI/2]){let detail=new THREE.Group();detail.rotation.y=a;clock.add(detail);let arch=archBand(.70,.65,.07,.085,terra,3);arch.position.set(0,y+.13,.57);detail.add(arch);box(detail,paint,0,y+.40,.58,.10,.55,.08)}}
 box(clock,terra,0,6.96,0,1.79,.22,1.79);box(clock,terra,0,7.70,0,1.74,1.32,1.74);box(clock,stucco,0,8.38,0,1.88,.14,1.88);
 let dialTexture=canvasTexture(192,192,(g,w,h)=>{g.fillStyle='#e5c9a0';g.beginPath();g.arc(w/2,h/2,89,0,TAU);g.fill();g.strokeStyle='#473728';g.lineWidth=7;g.stroke();g.fillStyle='#342e25';g.textAlign='center';g.textBaseline='middle';g.font='bold 20px Georgia';for(let i=1;i<=12;i++){let a=i*TAU/12;g.fillText(i,96+Math.sin(a)*66,96-Math.cos(a)*66)}g.lineWidth=6;g.strokeStyle='#342e25';g.beginPath();g.moveTo(96,96);g.lineTo(74,55);g.moveTo(96,96);g.lineTo(141,101);g.stroke();g.beginPath();g.arc(96,96,5,0,TAU);g.fill();});
 const dialMat=new THREE.MeshStandardMaterial({map:dialTexture,roughness:.72});for(let a of [0,Math.PI/2,Math.PI,Math.PI*1.5]){const face=new THREE.Group();face.rotation.y=a;clock.add(face);let d=mesh(face,new THREE.PlaneGeometry(1.31,1.31),dialMat,0,7.71,.883);box(face,terra,-.83,7.72,.90,.15,1.42,.14);box(face,terra,.83,7.72,.90,.15,1.42,.14);}
 for(let x of [-.85,.85])for(let z of [-.85,.85]){cylinder(clock,terra,x,8.73,z,.09,.16,.68,8);}
 dome(clock,terra,0,8.45,0,.68,.66);cylinder(clock,brass,0,9.40,0,.04,.10,.84,10);let crescent=mesh(clock,new THREE.TorusGeometry(.16,.028,6,24,Math.PI*1.55),brass,0,9.94,0);crescent.rotation.z=-.4;scene.add(clock);
 // Noor Mahal: symmetrical brick-and-plaster colonnade, five domes, central pediment and arched windows.
 const palace=new THREE.Group();palace.position.set(marks[2][1],0,marks[2][2]);const sand=new THREE.MeshStandardMaterial({map:stoneTexture('#c68a62'),roughness:.93}),ornate=std(0xe6c69c,.87),white=std(0xe3dfd0,.89),brown=std(0x81523c,.92);
 box(palace,brown,0,.46,0,70,.92,36);box(palace,sand,0,5.9,0,64,10.8,31);box(palace,sand,0,13.2,0,20,14,28);
 for(let y of [1.07,9.90,10.85])box(palace,ornate,0,y,-15.8,66,.28,1.02);
 for(let side of [-1,1])for(let i=0;i<10;i++){let x=-30+i*6.66;placeArchitecturalArch(palace,x,1.2,side*15.58,4.55,7.85,recess,ornate);cylinder(palace,ornate,x-2.8,4.8,side*16.8,.34,.46,7.55,12);box(palace,ornate,x-2.8,8.6,side*16.8,1.0,.34,1.0);}
 for(let x of [-32,-17,0,17,32]){
  const central=x===0;let y=central?20.2:11.5,ww=central?11:6.4;
  box(palace,sand,x,y-2.0,0,ww,4.6,ww);box(palace,ornate,x,y+.35,0,ww+.65,.36,ww+.65);
  for(let s of [-1,1])for(let j=-1;j<=1;j++)placeArchitecturalArch(palace,x+j*ww*.25,y-4.12,s*(ww/2+.06),ww*.18,3.12,recess,ornate);
  dome(palace,white,x,y+.52,0,central?5.25:3.2,central?6.5:3.4);cylinder(palace,brown,x,y+(central?7.36:4.22),0,.075,.18,1.36,10);
 }
 for(let i=-1;i<=1;i++){placeArchitecturalArch(palace,i*4.85,10.95,-14.3,3.35,7.65,recess,ornate);cylinder(palace,ornate,i*4.85-2.1,14.6,-14.8,.34,.42,7.4,12);}
 const pediment=new THREE.Shape();pediment.moveTo(-10,0);pediment.lineTo(0,4);pediment.lineTo(10,0);pediment.closePath();mesh(palace,new THREE.ExtrudeGeometry(pediment,{depth:1,bevelEnabled:false}),ornate,0,8.6,-18.3);
 box(palace,sand,0,8.5,-17.4,21,.55,4.25);for(let i=-2;i<=2;i++)cylinder(palace,ornate,i*4.1,4.5,-18.8,.43,.56,8.05,14);scene.add(palace);
 const fountain=new THREE.Group();fountain.position.set(marks[1][1],.1,marks[1][2]);cylinder(fountain,stone,0,.24,0,3.8,3.9,.48,36);cylinder(fountain,new THREE.MeshStandardMaterial({color:0x537f80,roughness:.21,metalness:.14}),0,.48,0,3.2,3.2,.05,36);cylinder(fountain,ivory,0,1.02,0,.56,.70,1.48,18);cylinder(fountain,ivory,0,1.77,0,1.53,.82,.31,24);cylinder(fountain,ivory,0,2.3,0,.19,.22,.81,14);scene.add(fountain);
 const lights=new THREE.Group();gate.add(lights);for(let x of [-4.72,-1.8,1.8,4.72])box(lights,warmLight,x,.45,1.26,.16,.12,.20);
 const spot=new THREE.SpotLight(0xffcf91,0,24,Math.PI/4,.9,1.4);spot.position.set(0,.7,9.2);spot.target.position.set(0,5.4,0);gate.add(spot,spot.target);
 gate.updateMatrixWorld(true);const landmarkBodies=[];
 for(let side of [-1,1]){let q=gate.localToWorld(new THREE.Vector3(side*5.45,0,0));landmarkBodies.push(collisionBody({x:q.x,z:q.z,angle:-gate.rotation.y},{halfW:1.23,halfL:1.48,height:10}));}
 landmarkBodies.push(collisionBody({x:palace.position.x,z:palace.position.z,angle:0},{halfW:35,halfL:18,height:26}));
 const circles=[{x:clock.position.x,z:clock.position.z,r:4.34},{x:fountain.position.x,z:fountain.position.z,r:3.92}];
 return {update(x,z,night){const d=Math.hypot(x-gate.position.x,z-gate.position.z);spot.intensity=night&&d<130?66:0;warmLight.emissiveIntensity=night?1.4:.02;},
 collision(x,z){return circles.some(c=>Math.hypot(x-c.x,z-c.z)<c.r)||landmarkBodies.some(b=>pointInBody(b,x,z));},
 collisionBox(b){return circles.some(c=>circleHitsBody(c.x,c.z,c.r,b))||landmarkBodies.some(other=>bodyOverlap(b,other));}
 };

}
export async function createVegetation(scene,trees){
 const shadowTexture=canvasTexture(64,64,(g,w,h)=>{let t=g.createRadialGradient(w/2,h/2,2,w/2,h/2,w*.48);t.addColorStop(0,'rgba(29,37,22,.36)');t.addColorStop(1,'rgba(29,37,22,0)');g.fillStyle=t;g.fillRect(0,0,w,h)});
 const shadowMat=new THREE.MeshBasicMaterial({map:shadowTexture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
 let img;try{img=new Image();img.src='./assets/punjab-trees.webp';await img.decode()}catch(e){console.warn('Tree textures not loaded.',e);}
 const geo=new THREE.PlaneGeometry(1,1),grass=new THREE.MeshStandardMaterial({color:0x4a6b34,roughness:.94});
 const mats=[];if(img){for(let i=0;i<4;i++){const w=img.naturalWidth/2,h=img.naturalHeight/2;const tex=canvasTexture(512,512,g=>g.drawImage(img,(i%2)*w,Math.floor(i/2)*h,w,h,0,0,512,512));mats.push(new THREE.MeshStandardMaterial({map:tex,alphaTest:.48,side:THREE.DoubleSide,roughness:1,metalness:0,depthWrite:true,color:0xe7f2df}));}}
 const tiles=new Map();trees.forEach((t,i)=>{let k=Math.floor(t.x/240)+','+Math.floor(t.z/240);if(!tiles.has(k))tiles.set(k,[]);tiles.get(k).push({...t,i});});
 const chunks=[];for(const [k,arr] of tiles){const group=new THREE.Group();const [ix,iz]=k.split(',').map(Number);scene.add(group);
  if(img){for(let type=0;type<4;type++){let subset=arr.filter(t=>(t.i%13===0?2:t.i%2===0?0:t.i%3===0?1:3)===type),items=[];for(let b of subset){let a=(b.i*1.237)%TAU,w=b.h*(type===2?.55:.91);items.push([b.x,b.h*.51,b.z,w,b.h,1,a,0],[b.x,b.h*.51,b.z,w,b.h,1,a+Math.PI/2,0]);}fromInstances(group,geo,mats[type],items)}
  }else{fromInstances(group,new THREE.SphereGeometry(1,8,7),grass,arr.map(b=>[b.x,b.h*.7,b.z,b.h*.32,b.h*.38,b.h*.32,0,0]));}
  const shadows=arr.map(b=>[b.x+.35,b.h*.014,b.z+.15,b.h*1.04,b.h*.91,1,0,-Math.PI/2]);fromInstances(group,geo,shadowMat,shadows);chunks.push({group,ix,iz});}
 return {update(x,z,low){const ix=Math.floor(x/240),iz=Math.floor(z/240),dist=low?1:3;for(let c of chunks)c.group.visible=Math.abs(c.ix-ix)<=dist&&Math.abs(c.iz-iz)<=dist;}}
}
export function motorcycle(color=0x9e3328){
 const m=new THREE.Group(),shell=new THREE.Group();m.add(shell,vehicleContactShadow(1.1,2.55));
 const rubber=std(0x191b1b,.96),chrome=std(0xb0b0a6,.35,.82),body=new THREE.MeshPhysicalMaterial({color,roughness:.34,metalness:.38,clearcoat:.7}),seat=std(0x262624,.91),black=std(0x333533,.78),cloth=std(0x9caa9d,.97),trousers=std(0xb6aea0),skin=std(0xa98262),helmet=std(0x373a40,.44,.2),visor=new THREE.MeshPhysicalMaterial({color:0x243947,roughness:.15,metalness:.55});
 const ell=(g,mat,x,y,z,sx,sy,sz)=>{let o=mesh(g,new THREE.SphereGeometry(1,14,10),mat,x,y,z);o.scale.set(sx,sy,sz);return o};
 const tube=(g,mat,a,b,r)=>{const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b),d=q.clone().sub(p),o=mesh(g,new THREE.CylinderGeometry(r,r,d.length(),8),mat,...p.add(q).multiplyScalar(.5).toArray());o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return o;};
 const wheels=[];
 for(let z of [-.76,.76]){
  let steer=new THREE.Group(),spin=new THREE.Group();shell.add(steer);steer.position.set(0,.38,z);steer.add(spin);
  const wheel=mesh(spin,new THREE.TorusGeometry(.309,.074,10,24),rubber);wheel.rotation.y=Math.PI/2;
  const rim=mesh(spin,new THREE.TorusGeometry(.255,.018,6,24),chrome);rim.rotation.y=Math.PI/2;
  let hub=cylinder(spin,chrome,0,0,0,.080,.080,.095,12);hub.rotation.z=Math.PI/2;
  for(let i=0;i<12;i++){let a=i*TAU/12,t=i%2?.038:-.038;tube(spin,chrome,[t,.045*Math.sin(a+.5),.045*Math.cos(a+.5)],[0,.249*Math.sin(a),.249*Math.cos(a)],.007);}
  let fender=mesh(steer,new THREE.TorusGeometry(.378,.043,8,18,Math.PI*.78),body,0,.015,0);fender.rotation.set(0,Math.PI/2,Math.PI*.11);
  wheels.push({steer,spin,front:z<0,radius:.38});
 }
 ell(shell,body,0,.81,-.20,.235,.195,.39);box(shell,chrome,0,.98,-.20,.10,.032,.13);
 const saddle=ell(shell,seat,0,.82,.34,.20,.077,.49);
 tube(shell,black,[0,.57,.56],[0,.64,-.48],.055);tube(shell,black,[0,.52,.24],[0,.90,-.51],.05);
 box(shell,black,0,.55,.01,.30,.33,.30);for(let i=0;i<7;i++)box(shell,chrome,0,.52+i*.032,.04,.32,.014,.32);
 for(let side of [-1,1]){
  tube(shell,chrome,[side*.105,.39,-.76],[side*.105,1.04,-.53],.038);
  tube(shell,chrome,[side*.16,.43,.69],[side*.18,.80,.12],.029);
  for(let i=0;i<5;i++)box(shell,chrome,side*.16,.51+i*.042,.49-i*.063,.087,.022,.075);
  tube(shell,chrome,[side*.20,.47,.02],[side*.33,.45,.02],.028);
  box(shell,seat,side*.255,.46,.03,.17,.049,.075);
  tube(shell,chrome,[side*.12,1.02,-.53],[side*.31,1.13,-.64],.022);
  box(shell,seat,side*.30,1.13,-.64,.15,.05,.05);
  tube(shell,chrome,[side*.29,1.15,-.65],[side*.38,1.30,-.66],.014);ell(shell,chrome,side*.38,1.31,-.67,.085,.04,.026);
 }
 tube(shell,chrome,[.16,.48,-.13],[.20,.32,.30],.04);tube(shell,chrome,[.20,.32,.30],[.20,.36,.83],.058);box(shell,black,0,.68,.50,.26,.15,.54);
 let torso=ell(shell,cloth,0,1.17,.17,.20,.30,.126);torso.rotation.x=-.28;
 ell(shell,cloth,0,1.02,.20,.187,.16,.134);box(shell,cloth,0,1.36,.10,.11,.08,.13);
 for(let side of [-1,1]){
   tube(shell,trousers,[side*.13,.91,.28],[side*.24,.68,-.02],.082);ell(shell,trousers,side*.24,.68,-.02,.077,.082,.088);tube(shell,trousers,[side*.24,.68,-.02],[side*.23,.49,.20],.064);ell(shell,seat,side*.25,.465,.13,.070,.05,.13);
   tube(shell,cloth,[side*.17,1.33,.07],[side*.24,1.13,-.24],.071);tube(shell,cloth,[side*.24,1.13,-.24],[side*.30,1.13,-.57],.052);ell(shell,skin,side*.30,1.13,-.59,.046,.043,.064);
 }
 cylinder(shell,skin,0,1.40,.045,.061,.069,.10,12);ell(shell,helmet,0,1.56,.025,.117,.14,.123);ell(shell,visor,0,1.56,-.086,.109,.067,.038);box(shell,helmet,0,1.477,-.086,.169,.063,.06);
 const lamp=new THREE.MeshStandardMaterial({color:0xf3ecdc,emissive:0xfff1bf,emissiveIntensity:.45}),tail=new THREE.MeshStandardMaterial({color:0x9f2026,emissive:0xe82022,emissiveIntensity:.55});
 let light=cylinder(shell,chrome,0,.99,-.78,.119,.119,.13,18);light.rotation.x=Math.PI/2;ell(shell,lamp,0,.99,-.852,.107,.107,.023);box(shell,tail,0,.76,.90,.21,.093,.052);
 const plate=canvasTexture(128,48,(g,w,h)=>{g.fillStyle='#dce0cc';g.fillRect(0,0,w,h);g.fillStyle='#34513e';g.fillRect(0,0,22,h);g.fillStyle='#25352b';g.font='bold 19px Arial';g.textAlign='center';g.fillText('BWP',73,21);g.fillText('7412',73,41)});mesh(shell,new THREE.PlaneGeometry(.195,.075),new THREE.MeshStandardMaterial({map:plate,roughness:.8}),0,.63,.929);
 m.userData={wheels,headMat:lamp,tailMat:tail,shell};batchStaticMeshes(m);return m;
}
export function createSignals(scene,graph){
 // Signals are a simulated traffic-control layer, not an inventory of installed real-world signals.
 const candidates=[],ids=new Map();for(let i=0;i<graph.length;i++){const n=graph[i];const arms=n.adj.filter(a=>a.s.kind>=3&&a.l>5);if(arms.length<3)continue;if(candidates.some(s=>Math.hypot(s.x-n.x,s.z-n.z)<115))continue;
  let item={id:i,x:n.x,z:n.z,phase:(i*17)%40,arms:arms.slice(0,4)};candidates.push(item);ids.set(i,item);if(candidates.length>=150)break;
 }
 const pole=std(0x6d746c,.63,.3),caseMat=std(0x252926,.85),off=[std(0x563230,.75),std(0x756138,.75),std(0x264a2d,.75)],on=[new THREE.MeshStandardMaterial({color:0xff3529,emissive:0xff2016,emissiveIntensity:2.1}),new THREE.MeshStandardMaterial({color:0xffcf45,emissive:0xffae13,emissiveIntensity:1.8}),new THREE.MeshStandardMaterial({color:0x399d5e,emissive:0x24ff77,emissiveIntensity:1.9})];
 const pool=[];for(let k=0;k<6;k++){let g=new THREE.Group();scene.add(g);g.visible=false;let arms=[];for(let j=0;j<4;j++){let a=new THREE.Group();g.add(a);cylinder(a,pole,0,1.8,0,.055,.075,3.6,8);box(a,caseMat,0,3.8,0,.27,.77,.24);const lamps=[];for(let b=0;b<3;b++)lamps.push(mesh(a,new THREE.SphereGeometry(.101,10,7,0,TAU,0,Math.PI/2),off[b],0,4.06-b*.23,.132));arms.push({group:a,lamps});}
 pool.push({group:g,arms,item:null});}
 let clock=0,refresh=0,local=[];
 function phase(item,dx,dz){const axis=Math.abs(dx)>Math.abs(dz)?0:1,p=(clock+item.phase)%36;const v=axis===0?p:(p+18)%36;return v<14?2:v<17?1:0;}
 return{update(x,z,dt){clock+=dt;refresh+=dt;if(refresh>.65||!local.length){refresh=0;local=candidates.filter(a=>Math.hypot(a.x-x,a.z-z)<105).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z)).slice(0,pool.length);
  for(let k=0;k<pool.length;k++){let p=pool[k],it=local[k];p.item=it;p.group.visible=!!it;if(!it)continue;p.group.position.set(it.x,0,it.z);p.arms.forEach((ar,j)=>{let a=it.arms[j];ar.group.visible=!!a;if(!a)return;let n=graph[a.id],dx=n.x-it.x,dz=n.z-it.z,len=Math.hypot(dx,dz)||1;dx/=len;dz/=len;let side=a.s.half+.42;ar.group.position.set(dx*5-dz*side,.12,dz*5+dx*side);ar.group.rotation.y=Math.atan2(dx,dz);ar.dx=dx;ar.dz=dz;});}}
  for(let p of pool){if(!p.item)continue;for(let a of p.arms)if(a.group.visible){let c=phase(p.item,a.dx,a.dz);a.lamps.forEach((l,i)=>l.material=i===c?on[i]:off[i]);}}
 },shouldStop(from,to){const t=ids.get(to);if(!t)return false;let n=graph[from];return phase(t,n.x-t.x,n.z-t.z)!==2;},count:candidates.length};
}
export function createMotionFX(scene){
 const N=100,positions=new Float32Array(N*3),colors=new Float32Array(N*3),particles=Array.from({length:N},()=>({life:0,x:0,y:-30,z:0,vx:0,vy:0,vz:0}));let index=0,accum=0;
 let geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(positions,3));geo.setAttribute('color',new THREE.BufferAttribute(colors,3));
 let map=canvasTexture(64,64,(g,w,h)=>{let a=g.createRadialGradient(w/2,h/2,0,w/2,h/2,w*.5);a.addColorStop(0,'#ffffffb0');a.addColorStop(.45,'#ffffff68');a.addColorStop(1,'#ffffff00');g.fillStyle=a;g.fillRect(0,0,w,h)});
 const points=new THREE.Points(geo,new THREE.PointsMaterial({size:.62,map,transparent:true,opacity:.38,vertexColors:true,depthWrite:false,sizeAttenuation:true}));points.frustumCulled=false;scene.add(points);
 return{update(car,dt,onRoad,rain,hand){let speed=Math.abs(car.speed),sx=Math.sin(car.angle),cz=Math.cos(car.angle);accum+=dt*(speed>6?Math.min(40,speed*.85):0);
  if((!onRoad||rain||hand)&&speed>4){while(accum>=1){accum--;let p=particles[index++%N],side=index%2===0?1:-1;p.life=.65+Math.random()*.55;p.x=car.x-sx*1.47+cz*.75*side;p.z=car.z+cz*1.47+sx*.75*side;p.y=.28;p.vx=-sx*speed*.20+cz*side*(Math.random()*.8);p.vz=cz*speed*.20+sx*side*(Math.random()*.8);p.vy=rain?.28+Math.random()*.48:.6+Math.random()*.5;}}
  else accum=0;
  particles.forEach((p,i)=>{const j=i*3;if(p.life>0){p.life-=dt;p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=p.vy*dt;positions[j]=p.x;positions[j+1]=p.y;positions[j+2]=p.z;const a=clamp(p.life,0,1);colors[j]=a*(rain?.68:.82);colors[j+1]=a*(rain?.78:.69);colors[j+2]=a*(rain?.87:.46);}else{positions[j]=car.x;positions[j+1]=-30;positions[j+2]=car.z;colors[j]=colors[j+1]=colors[j+2]=0;}});
  geo.attributes.position.needsUpdate=true;geo.attributes.color.needsUpdate=true;
 }};
}
