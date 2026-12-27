import * as THREE from './vendor/three.module.min.js';
import {canvasTexture} from './realism.js';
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
 const clock=new THREE.Group();clock.position.set(335.75,.11,-67.30);
 const stone=std(0x8f8164,.88),paint=std(0x334c3e,.82),goldStone=std(0xb89954,.75),black=std(0x232723,.88);
 cylinder(clock,stone,0,.22,0,4.28,4.4,.44,36);cylinder(clock,std(0x8b9369,.95),0,.43,0,3.92,3.92,.10,36);
 const curb=[];for(let i=0;i<36;i++){let a=i*TAU/36;curb.push([Math.cos(a)*4.15,.32,Math.sin(a)*4.15,.70,.28,.23,-a+Math.PI/2,0]);}fromInstances(clock,boxGeo,black,curb.filter((_,i)=>i%2===0));fromInstances(clock,boxGeo,goldStone,curb.filter((_,i)=>i%2!==0));
 box(clock,stone,0,.85,0,2.1,.93,2.1);box(clock,ivory,0,1.4,0,1.86,.24,1.86);box(clock,paint,0,3.14,0,1.14,3.42,1.14);
 for(let x of [-.6,.6])for(let z of [-.6,.6])box(clock,goldStone,x,3.18,z,.14,3.7,.14);
 box(clock,ivory,0,5.07,0,1.55,.32,1.55);box(clock,paint,0,5.84,0,1.35,1.30,1.35);box(clock,goldStone,0,6.52,0,1.62,.21,1.62);
 let dialTexture=canvasTexture(192,192,(g,w,h)=>{g.fillStyle='#ece2bf';g.beginPath();g.arc(w/2,h/2,89,0,TAU);g.fill();g.strokeStyle='#655b39';g.lineWidth=6;g.stroke();g.strokeStyle='#2f3328';g.lineWidth=3;for(let i=0;i<12;i++){let a=i*TAU/12;g.beginPath();g.moveTo(96+Math.cos(a)*71,96+Math.sin(a)*71);g.lineTo(96+Math.cos(a)*83,96+Math.sin(a)*83);g.stroke()}g.lineWidth=6;g.beginPath();g.moveTo(96,96);g.lineTo(75,57);g.moveTo(96,96);g.lineTo(142,103);g.stroke();g.fillStyle='#413c2d';g.beginPath();g.arc(96,96,6,0,TAU);g.fill();});
 let dialMat=new THREE.MeshStandardMaterial({map:dialTexture,roughness:.72});for(let a of [0,Math.PI/2,Math.PI,Math.PI*1.5]){let m=mesh(clock,new THREE.PlaneGeometry(.91,.91),dialMat,Math.sin(a)*.689,5.87,Math.cos(a)*.689);m.rotation.y=a;}
 dome(clock,goldStone,0,6.64,0,.68,.72);cylinder(clock,brass,0,7.56,0,.05,.11,.88,12);scene.add(clock);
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
 return {update(x,z,night){const d=Math.hypot(x-gate.position.x,z-gate.position.z);spot.intensity=night&&d<130?66:0;warmLight.emissiveIntensity=night?1.4:.02;},collision(x,z){
  if(Math.hypot(x-clock.position.x,z-clock.position.z)<4.34)return true;
  const v=gate.worldToLocal(new THREE.Vector3(x,0,z));if(Math.abs(v.z)<1.6&&Math.abs(v.x)>4.20&&Math.abs(v.x)<6.9)return true;return false;
 }};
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
 const m=new THREE.Group(),rubber=std(0x15191a,.95),chrome=std(0xb5b5ab,.35,.75),body=std(color,.4,.38),seat=std(0x222322,.88),cloth=std(0x6d777a,.95),skin=std(0x95745f,.94),head=std(0x333c42,.42);
 let wheelGeo=new THREE.TorusGeometry(.31,.08,8,16);for(let z of [-.78,.76]){let w=mesh(m,wheelGeo,rubber,0,.39,z);w.rotation.y=Math.PI/2;let r=mesh(m,new THREE.CylinderGeometry(.22,.22,.08,12),chrome,0,.39,z);r.rotation.z=Math.PI/2;}
 const tank=mesh(m,new THREE.SphereGeometry(1,12,7),body,0,.78,-.12);tank.scale.set(.25,.24,.47);box(m,seat,0,.80,.39,.28,.12,.5);box(m,chrome,0,.54,0,.16,.19,1.1);
 for(let s of [-1,1]){let fork=box(m,chrome,s*.10,.64,-.72,.047,.67,.05);fork.rotation.x=-.28;box(m,chrome,s*.17,.99,-.68,.19,.045,.065);box(m,seat,s*.13,.46,.20,.27,.04,.14);}
 let torso=mesh(m,new THREE.CapsuleGeometry(.17,.34,3,7),cloth,0,1.13,.24);torso.rotation.x=-.26;
 for(let s of [-1,1]){let leg=mesh(m,new THREE.CapsuleGeometry(.063,.30,2,6),cloth,s*.16,.72,.41);leg.rotation.x=-.63;let arm=mesh(m,new THREE.CapsuleGeometry(.057,.39,2,6),cloth,s*.20,1.15,-.28);arm.rotation.x=.98;}
 mesh(m,new THREE.SphereGeometry(.134,12,8),head,0,1.57,.06);box(m,skin,0,1.54,-.112,.18,.07,.05);
 const lamp=new THREE.MeshStandardMaterial({color:0xf3ecdc,emissive:0xfff1bf,emissiveIntensity:.45});mesh(m,new THREE.SphereGeometry(.10,10,7),lamp,0,.93,-.85);const tail=new THREE.MeshStandardMaterial({color:0x9f2026,emissive:0xe82022,emissiveIntensity:.55});box(m,tail,0,.79,.88,.20,.10,.06);
 return m;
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
