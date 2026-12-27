import * as THREE from './vendor/three.module.min.js';
import {canvasTexture} from './realism.js';
const std=(color,r=.78,m=0)=>new THREE.MeshStandardMaterial({color,roughness:r,metalness:m});
const cube=new THREE.BoxGeometry(1,1,1);
function box(g,m,x,y,z,w,h,d){let o=new THREE.Mesh(cube,m);o.position.set(x,y,z);o.scale.set(w,h,d);o.receiveShadow=true;g.add(o);return o}
const cream=std(0xd6cfc0),green=std(0x456d52),black=std(0x313a39),metal=std(0x8e9692,.52,.35),glass=new THREE.MeshPhysicalMaterial({color:0x849e9d,roughness:.22,metalness:.17,transparent:true,opacity:.56});
const labelMap=canvasTexture(256,96,(g,w,h)=>{g.fillStyle='#254b3a';g.fillRect(0,0,w,h);g.fillStyle='#f2e9ce';g.font='bold 31px Arial';g.textAlign='center';g.fillText('FUEL',w/2,39);g.font='27px Arial';g.fillText('پیٹرول',w/2,78);});
const busMap=canvasTexture(256,96,(g,w,h)=>{g.fillStyle='#325b52';g.fillRect(0,0,w,h);g.fillStyle='#e8e4ce';g.textAlign='center';g.font='bold 28px Arial';g.fillText('CITY BUS',128,37);g.font='23px Arial';g.fillText('بس اسٹاپ',128,75);});
function plaque(g,map,x,y,z,w,h){let m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map,roughness:.85,side:THREE.DoubleSide}));m.position.set(x,y,z);g.add(m);return m}
export function makeServices(scene,stations,stops,nearest,blocked){
 const root=new THREE.Group();scene.add(root);const objects=[];
 // Place small original roadside structures only in a clear setback. If its footprint
 // is not clear the service stays a GPS/interaction point rather than overwriting a building.
 function location(p,wide){
  const n=nearest(p.x,p.z,2);if(!n)return null;
  for(let side of [1,-1])for(let shift of [0,6,-6,12,-12]){let x=n.x+n.s.dx*shift-n.s.dz*side*(n.s.half+4.3),z=n.z+n.s.dz*shift+n.s.dx*side*(n.s.half+4.3);
   let rad=wide?3.1:1.3;let safe=true;for(let a of [-rad,0,rad])for(let b of [-rad,0,rad])if(blocked(x+a,z+b)||nearest(x+a,z+b,0)?.d<(nearest(x+a,z+b,0)?.s.half||0)+.28)safe=false;
   if(safe)return{x,z,a:Math.atan2(n.s.dx,n.s.dz)};
  }return null;
 }
 for(let s of stations){
  let p=location(s,true);if(!p)continue;let g=new THREE.Group();g.position.set(p.x,.12,p.z);g.rotation.y=p.a;root.add(g);objects.push({g,x:p.x,z:p.z});
  box(g,cream,0,.045,0,7.0,.09,6.4);box(g,green,0,3.55,0,7.1,.25,6.2);box(g,cream,0,3.39,0,6.8,.12,5.9);
  for(let x of [-2.75,2.75])for(let z of [-2.35,2.35])box(g,metal,x,1.72,z,.13,3.42,.13);
  for(let x of [-1.6,1.6]){box(g,green,x,.12,0,1.3,.20,1.7);box(g,cream,x,.93,0,.77,1.58,.48);box(g,black,x,1.26,.25,.60,.55,.025);box(g,metal,x,.66,.265,.51,.08,.03);let pts=[new THREE.Vector3(x+.35,1.04,.25),new THREE.Vector3(x+.68,.43,.31),new THREE.Vector3(x+.65,.19,.26),new THREE.Vector3(x+.42,.35,.25),new THREE.Vector3(x+.42,.76,.26)];g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),12,.037,5,false),black))}
  plaque(g,labelMap,0,3.68,3.13,2.45,.79);
 }
 for(let s of stops){
  let p=location(s,false);if(!p)continue;let g=new THREE.Group();g.position.set(p.x,.12,p.z);g.rotation.y=p.a;root.add(g);objects.push({g,x:p.x,z:p.z});
  box(g,cream,0,.06,0,3.6,.12,1.65);box(g,green,0,2.5,0,3.65,.17,1.8);
  for(let x of [-1.65,1.65])for(let z of [-.66,.66])box(g,metal,x,1.24,z,.09,2.47,.09);
  box(g,glass,0,1.27,-.72,3.27,1.86,.035);box(g,metal,0,.47,-.27,2.8,.10,.42);box(g,black,0,.25,-.27,2.7,.39,.10);plaque(g,busMap,0,2.55,.93,1.4,.48);
 }
 const markerMat=new THREE.MeshBasicMaterial({color:0xf3c46b,transparent:true,opacity:.84,side:THREE.DoubleSide,depthWrite:false});
 const circle=new THREE.Mesh(new THREE.RingGeometry(3.9,4.25,48),markerMat);circle.rotation.x=-Math.PI/2;circle.position.y=.20;circle.visible=false;scene.add(circle);
 const pole=new THREE.Mesh(new THREE.CylinderGeometry(.075,.075,2.2,10),new THREE.MeshBasicMaterial({color:0xe9b86a,transparent:true,opacity:.80}));pole.visible=false;scene.add(pole);
 return{update(x,z,target,clock){for(let p of objects)p.g.visible=Math.hypot(x-p.x,z-p.z)<240;circle.visible=!!target&&Math.hypot(x-target.x,z-target.z)<240;pole.visible=circle.visible;if(circle.visible){circle.position.set(target.x,.19,target.z);circle.scale.setScalar(1+Math.sin(clock*2)*.045);pole.position.set(target.x,1.2,target.z)}},count:objects.length}
}
