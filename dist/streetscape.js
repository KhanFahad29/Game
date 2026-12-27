import * as THREE from './vendor/three.module.min.js';
import {canvasTexture} from './realism.js';
import {placeStreetProps} from './street-placement.js';
const std=(color,roughness=.85,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
const box=new THREE.BoxGeometry(1,1,1),cyl=new THREE.CylinderGeometry(.5,.5,1,12),sphere=new THREE.SphereGeometry(.5,8,6),wheel=new THREE.TorusGeometry(.29,.047,8,18);
const wood=std(0x72563b,.91),metal=std(0x5b625a,.67,.33),rubber=std(0x292d29,.97),rims=std(0xa8a9a0,.53,.6),concrete=std(0x9f9782,.97),soil=std(0x4c412b,1),leaf=std(0x475b35,1),fruit=std(0xffffff,.85),fabric=std(0xffffff,.91),cabinet=std(0x657166,.74,.28),hinge=std(0x323a32,.57,.3),bollard=std(0x3c4242,.8),reflector=std(0xd4b86c,.55,.1);
const canopyMap=canvasTexture(128,128,(g,w,h)=>{g.fillStyle='#dad2bd';g.fillRect(0,0,w,h);for(let i=0;i<8;i++){g.fillStyle=i%2?'#9e9b8d34':'#e6dfcd';g.fillRect(i*16,0,16,h)}for(let y=0;y<h;y+=4){g.fillStyle='#3d372717';g.fillRect(0,y,w,1)}});
fabric.map=canopyMap;
const shadowMap=canvasTexture(64,64,(g,w,h)=>{const r=g.createRadialGradient(w/2,h/2,1,w/2,h/2,w*.48);r.addColorStop(0,'#38302999');r.addColorStop(.6,'#38302944');r.addColorStop(1,'#38302900');g.fillStyle=r;g.fillRect(0,0,w,h)});
const shadowMat=new THREE.MeshBasicMaterial({map:shadowMap,transparent:true,depthWrite:false});
const plane=new THREE.PlaneGeometry(1,1);
export function createStreetscape(scene,segments,nearest,blocked,markets){
 const index=placeStreetProps(segments,nearest,blocked,markets),tiles=new Map(),dummy=new THREE.Object3D();
 function add(p,geo,mat,x,y,z,w,h,d,rx=0,ry=0,rz=0,color=null){
  const c=Math.cos(p.angle),s=Math.sin(p.angle),wx=p.x+x*c-z*s,wz=p.z+x*s+z*c,k=Math.floor(p.x/200)+','+Math.floor(p.z/200);
  if(!tiles.has(k))tiles.set(k,new Map());const bins=tiles.get(k),key=geo.uuid+mat.uuid;if(!bins.has(key))bins.set(key,{geo,mat,list:[]});bins.get(key).list.push([wx,y,wz,w,h,d,rx,ry-p.angle,rz,color]);
 }
 const canopies=[0x8a4e37,0x315d54,0xa38b54,0x536a79,0xc3af8a],produce=[0xbb7d2c,0xaa5333,0x73934c,0xc8ab54,0x486e36];
 for(const p of index.items){
  const B=(geo,mat,x,y,z,w,h,d,rx=0,ry=0,rz=0,color=null)=>add(p,geo,mat,x,y,z,w,h,d,rx,ry,rz,color);
  B(plane,shadowMat,0,.137,0,p.hull.w*2.8,p.hull.l*2.8,1,-Math.PI/2);
  if(p.type==='cart'){
   // Traditional illustrated produce cart with four wheels, wood trays and cloth shade.
   B(box,wood,0,.81,0,1.06,.11,1.68);B(box,wood,0,.58,0,.90,.36,1.49);
   for(let x of [-.48,.48])for(let z of [-.62,.62]){
    B(wheel,rubber,x,.38,z,1,1,1,0,Math.PI/2);B(cyl,rims,x,.38,z,.29,.065,.29,0,0,Math.PI/2);
    B(box,metal,x*.91,1.43,z,.038,1.12,.038);
   }
   B(box,fabric,0,2.02,0,1.18,.052,1.90,.03,0,0,canopies[p.design]);
   for(let side of [-1,1]){
    B(box,fabric,side*.57,1.925,0,.055,.18,1.89,0,0,0,canopies[p.design]);
    B(box,wood,side*.51,.94,0,.055,.17,1.62);
   }
   for(let z of [-.80,-.25,.25,.80])B(box,wood,0,.93,z,1.01,.16,.055);
   for(let j=0;j<3;j++)for(let k=0;k<5;k++)for(let a of [-1,1]){
    const zz=(j-1)*.49+(k%2?.06:-.08),xx=a*.22+(k-2)*.075,scale=.105+((k+j)%3)*.008;
    B(sphere,fruit,xx,1.01,zz,scale,scale,scale,0,0,0,produce[(p.design+j)%produce.length]);
   }
  }else if(p.type==='planter'){
   B(box,concrete,0,.26,0,.68,.43,1.52);B(box,concrete,0,.52,0,.74,.13,1.64);B(box,soil,0,.595,0,.58,.025,1.47);
   for(let i=0;i<5;i++)B(sphere,leaf,Math.sin(i*4)*.10,.72,(i-2)*.27,.52,.40,.40);
  }else if(p.type==='cabinet'){
   B(box,concrete,0,.16,0,.74,.16,.90);B(box,cabinet,0,.67,0,.60,.93,.76);B(box,hinge,0,.66,.386,.008,.82,.013);B(box,hinge,.16,.72,.397,.065,.025,.023);
   for(let i=0;i<4;i++)B(box,hinge,0,.92-i*.051,.393,.32,.016,.015);
  }else{
   B(cyl,concrete,0,.15,0,.33,.12,.33);B(cyl,bollard,0,.48,0,.20,.66,.20);B(cyl,reflector,0,.68,0,.217,.105,.217);B(sphere,bollard,0,.82,0,.20,.13,.20);
  }
 }
 for(const bins of tiles.values())for(const {geo,mat,list} of bins.values()){
  const mesh=new THREE.InstancedMesh(geo,mat,list.length);
  for(let i=0;i<list.length;i++){let [x,y,z,w,h,d,rx,ry,rz,color]=list[i];dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz,'YXZ');dummy.scale.set(w,h,d);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);if(color!==null)mesh.setColorAt(i,new THREE.Color(color));}
  mesh.instanceMatrix.needsUpdate=true;mesh.receiveShadow=!mat.transparent;mesh.computeBoundingSphere();if(mat.transparent)mesh.renderOrder=2;scene.add(mesh);
 }
 return index;
}
