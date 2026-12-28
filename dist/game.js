import * as THREE from './vendor/three.module.min.js';
import {calibrateBuildings,sampleSurface} from './geo-model.js';
import {CityMap3D} from './map3d.js';
import {applySurfaceMaps,createBeam,createAmbientParticles,chooseHeroPatches,createHeroPuddle} from './environment-fx.js';
import {readFootprints,buildWorldScene,loadFacadeAtlas,replacedFootprint} from './world.js';
import {VEHICLE_SIZE,body,bodyOverlap,pointInBody,radiusAlong,circleHitsBody,footprintIndex,sweepPose,wrapAngle} from './physics.js';
import {realisticCar,animateVehicle,createAtmosphere,createRoadTextures,createCockpit,engineSound,createCinematicRenderer} from './realism.js';
import {cityBus,airportGeo,airportRoads,buildAirport} from './transport.js';
import {Operations,TANKS,FUEL_PRICE} from './operations.js';
import {makeServices} from './services.js';
import {makePedestrian,animatePedestrian} from './people.js';
import {createStreetscape} from './streetscape.js';
import {batchStaticMeshes} from './mesh-batch.js';
import {buildLandmarks,createVegetation,motorcycle,createSignals,createMotionFX} from './citydetail.js';
const $=id=>document.getElementById(id), clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), TAU=Math.PI*2;
const data=await fetch('./city.json').then(r=>{if(!r.ok)throw Error('Map unavailable');return r.json()}).catch(e=>{$('loadingText').textContent='Could not load the city map. Please reload.';throw e});
$('loadingText').textContent='Loading real building footprints and mapped places…';
const footprints=await readFootprints().catch(e=>{$('loadingText').textContent=e.message;throw e});
$('loadingText').textContent='Calibrating buildings with satellite-derived height data…';
const geoData=await fetch('./geodata.json').then(r=>{if(!r.ok)throw Error('Geodata unavailable');return r.json()}).catch(()=>null);
const heightStats=calibrateBuildings(footprints,data.origin,geoData?.height);
console.info('Geographic height calibration',heightStats);
const coordGroups=new Map(),pois=data.places||[];
const coordKey=p=>Math.round(p[1]/7)+','+Math.round(p[2]/7);
for(let p of pois)if(p[4]==='Overture'){const k=coordKey(p);coordGroups.set(k,(coordGroups.get(k)||0)+1);}
data.isApprox=p=>p[4]==='Overture'&&(coordGroups.get(coordKey(p))>=5||p[5]<.58);
const precisePlaces=pois.filter(p=>!data.isApprox(p));
await loadFacadeAtlas();
let seed=1947;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
// The airport is positioned using mapped public coordinates; access roads outside
// the source extract are explicitly marked simulated. Preserve the original dataset.
data.bounds=[-3880,-3327,5500,6200];
const roads=[...data.roads,...airportRoads],marks=[...data.landmarks,['Bahawalpur Airport',...airportGeo.arrival,'Transport']],HALF=[1.9,2.8,3.7,4.6,5.6],segments=[],graph=[],nodeMap=new Map(),roadGrid=new Map(),cell=48;
const key=(x,z)=>Math.floor(x/cell)+','+Math.floor(z/cell);
function put(grid,k,v){if(!grid.has(k))grid.set(k,[]);grid.get(k).push(v)}
function idFor(x,z){const k=x+','+z;if(!nodeMap.has(k)){nodeMap.set(k,graph.length);graph.push({x,z,adj:[]})}return nodeMap.get(k)}
for(const [kind,name,p] of roads)for(let i=1;i<p.length;i++){
 const [ax,az]=p[i-1],[bx,bz]=p[i],len=Math.hypot(bx-ax,bz-az);if(len<.12)continue;const a=idFor(ax,az),b=idFor(bx,bz),s={ax,az,bx,bz,len,kind,name,half:HALF[kind],a,b,dx:(bx-ax)/len,dz:(bz-az)/len};segments.push(s);graph[a].adj.push({id:b,l:len,s});graph[b].adj.push({id:a,l:len,s});
 for(let ix=Math.floor((Math.min(ax,bx)-16)/cell);ix<=Math.floor((Math.max(ax,bx)+16)/cell);ix++)for(let iz=Math.floor((Math.min(az,bz)-16)/cell);iz<=Math.floor((Math.max(az,bz)+16)/cell);iz++)put(roadGrid,ix+','+iz,s);
}
function nearest(x,z,range=0){let best=null,dist=Infinity,ix=Math.floor(x/cell),iz=Math.floor(z/cell);for(let i=-range;i<=range;i++)for(let j=-range;j<=range;j++)for(const s of roadGrid.get((ix+i)+','+(iz+j))||[]){const t=clamp(((x-s.ax)*s.dx+(z-s.az)*s.dz)/s.len,0,1),xx=s.ax+t*(s.bx-s.ax),zz=s.az+t*(s.bz-s.az),d=Math.hypot(x-xx,z-zz);if(d<dist){dist=d;best={s,x:xx,z:zz,t,d}}}return best}
const view=$('viewport');let renderer;
try{renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});}catch(e){$('loadingText').textContent='WebGL is unavailable. Use a browser with hardware acceleration.';throw e}
const gl=renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info'),gpuName=debug?String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)):'';const softwareGPU=/swiftshader|llvmpipe|software|lavapipe/i.test(gpuName)||(!gpuName&&navigator.hardwareConcurrency<=4);
renderer.setPixelRatio(softwareGPU?.82:Math.min(devicePixelRatio,1.10));renderer.setSize(view.clientWidth,view.clientHeight);renderer.shadowMap.enabled=!softwareGPU;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.03;view.appendChild(renderer.domElement);renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();$('loadingText').textContent='Graphics device lost. Reload or choose Performance mode.';document.getElementById('graphicsAlert').hidden=false;});renderer.domElement.addEventListener('webglcontextrestored',()=>{document.getElementById('graphicsAlert').hidden=true;});
const scene=new THREE.Scene();scene.background=texCanvas(4,512,(g,w,h)=>{let d=g.createLinearGradient(0,0,0,h);d.addColorStop(0,"#76b7dc");d.addColorStop(.48,"#c2dbea");d.addColorStop(.75,"#e5e6d7");d.addColorStop(1,"#ddcfad");g.fillStyle=d;g.fillRect(0,0,w,h)});scene.fog=new THREE.FogExp2(0xd2d9cd,.00165);
const camera=new THREE.PerspectiveCamera(65,view.clientWidth/view.clientHeight,.08,1550);scene.add(camera);
const hemi=new THREE.HemisphereLight(0xd7edff,0x9f9277,1.65);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffead0,3.2);scene.add(sun,sun.target);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-65,right:65,top:65,bottom:-65,near:1,far:240});sun.shadow.bias=-.00015;sun.shadow.normalBias=.045;sun.shadow.radius=3;
const atmosphere=createAtmosphere(renderer,scene,sun,hemi),cockpit=createCockpit(camera),sound=engineSound(),cinematic=createCinematicRenderer(renderer);let lowQuality=softwareGPU,qualityMode=softwareGPU?'performance':'balanced';cinematic.setEnabled(false);renderer.shadowMap.enabled=!softwareGPU;sun.shadow.mapSize.set(1536,1536);
function texCanvas(w,h,fn){let c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d',{willReadFrequently:true}),w,h);let t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}
const soilTex=texCanvas(512,512,(g,w,h)=>{
 g.fillStyle='#b1a287';g.fillRect(0,0,w,h);
 for(let i=0;i<65;i++){const x=rand()*w,y=rand()*h,r=15+rand()*88,d=g.createRadialGradient(x,y,1,x,y,r);d.addColorStop(0,i%2?'#856f5240':'#eee1c04a');d.addColorStop(1,'#b1a28700');g.fillStyle=d;g.fillRect(x-r,y-r,r*2,r*2)}
 for(let i=0;i<26000;i++){let v=rand();g.fillStyle=v<.4?'#9c896b':v<.8?'#d8c8a5':'#817f68';g.globalAlpha=.10+rand()*.31;g.fillRect(rand()*w,rand()*h,.6+rand()*3,.5+rand()*2)}
 g.globalAlpha=1;
});
soilTex.wrapS=soilTex.wrapT=THREE.RepeatWrapping;soilTex.repeat.set(1900,1900);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(16000,16000),new THREE.MeshStandardMaterial({map:soilTex,roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.y=-.28;ground.receiveShadow=true;scene.add(ground);
const roadTextures=createRoadTextures();
await roadTextures.loadDetail();
if(roadTextures.soil){ground.material.map=roadTextures.soil;ground.material.map.repeat.set(3200,3200);ground.material.needsUpdate=true;soilTex.dispose();}
const airport=buildAirport(scene,roadTextures);
const roadMat=new THREE.MeshStandardMaterial({map:roadTextures.asphalt,bumpMap:roadTextures.asphalt,bumpScale:.020,color:0xcac9c5,roughness:.90,metalness:.04,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
applySurfaceMaps(roadMat,'road');
const shoulderMat=new THREE.MeshStandardMaterial({map:roadTextures.paving,roughness:.95,color:0xd2c8b4}),lineMat=new THREE.MeshStandardMaterial({color:0xe5e0ce,roughness:.8,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
const markingTex=texCanvas(64,64,(g,w,h)=>{g.fillStyle='#e5e0ce';g.fillRect(0,0,w,h);for(let i=0;i<380;i++){g.fillStyle=rand()<.6?'#726f6537':'#b8b09d70';g.fillRect(rand()*w,rand()*h,1+rand()*3,1+rand()*2)}});markingTex.wrapS=markingTex.wrapT=THREE.RepeatWrapping;lineMat.map=markingTex;lineMat.color.set(0xffffff);
const sidewalkMat=new THREE.MeshStandardMaterial({map:roadTextures.paving,roughness:.96,color:0xbeb9ab});
const curbMat=new THREE.MeshStandardMaterial({map:roadTextures.concrete||null,color:0xb0a99a,roughness:.92,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
const edgeMat=new THREE.MeshStandardMaterial({color:0xbcb9aa,roughness:.92,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
let asphaltVerts=[],shoulderVerts=[],lineVerts=[],edges=[],curbVerts=[],curbSides=[],walkVerts=[],roadWear=[],drainPoints=[];
function nearParallel(s,x,z){
 const list=roadGrid.get(key(x,z))||[];
 for(const o of list){if(o===s||o.kind<2||Math.abs(o.dx*s.dx+o.dz*s.dz)<.94)continue;
  const t=((x-o.ax)*o.dx+(z-o.az)*o.dz)/o.len;if(t<0||t>1)continue;
  if(Math.hypot(x-o.ax-t*(o.bx-o.ax),z-o.az-t*(o.bz-o.az))<o.half+.5)return true;
 }return false;
}
function quad(arr,x1,z1,x2,z2,half,y){let dx=x2-x1,dz=z2-z1,l=Math.hypot(dx,dz);if(l<.02)return;let nx=-dz/l*half,nz=dx/l*half;arr.push(x1+nx,y,z1+nz,x2+nx,y,z2+nz,x2-nx,y,z2-nz,x1+nx,y,z1+nz,x2-nx,y,z2-nz,x1-nx,y,z1-nz)}
function curbFace(arr,ax,az,bx,bz,y0,y1){arr.push(ax,y0,az,bx,y0,bz,bx,y1,bz,ax,y0,az,bx,y1,bz,ax,y1,az)}
function disk(arr,x,z,r,y){for(let i=0;i<9;i++){let a=i/9*TAU,b=(i+1)/9*TAU;arr.push(x,y,z,x+Math.sin(a)*r,y,z+Math.cos(a)*r,x+Math.sin(b)*r,y,z+Math.cos(b)*r)}}
for(let s of segments){quad(shoulderVerts,s.ax,s.az,s.bx,s.bz,s.half+(s.kind>=3?1.06:s.kind>=1?.56:.2),.045);quad(asphaltVerts,s.ax,s.az,s.bx,s.bz,s.half,.095);
 if(s.kind>=3&&s.len>8){for(let side of [-1,1]){
  const cx=-s.dz*side*(s.half+.10),cz=s.dx*side*(s.half+.10),mx=(s.ax+s.bx)/2+cx,mz=(s.az+s.bz)/2+cz;
  if(nearParallel(s,mx,mz))continue;
  const a=graph[s.a].adj.length>2?Math.min(4,s.len*.28):0,b=graph[s.b].adj.length>2?Math.min(4,s.len*.28):0;
  if(s.len>a+b+1){
   const ax=s.ax+cx+s.dx*a,az=s.az+cz+s.dz*a,bx=s.bx+cx-s.dx*b,bz=s.bz+cz-s.dz*b;
   quad(curbVerts,ax,az,bx,bz,.12,.153);
   const nx=-s.dz*side,nz=s.dx*side;
   curbFace(curbSides,ax-nx*.12,az-nz*.12,bx-nx*.12,bz-nz*.12,.096,.153);
   curbFace(curbSides,ax+nx*.12,az+nz*.12,bx+nx*.12,bz+nz*.12,.046,.153);
   quad(walkVerts,ax+nx*.51,az+nz*.51,bx+nx*.51,bz+nz*.51,.40,.139);
   if(s.kind===4){const dx=-s.dz*side*(s.half-.18),dz=s.dx*side*(s.half-.18);quad(edges,s.ax+dx+s.dx*a,s.az+dz+s.dz*a,s.bx+dx-s.dx*b,s.bz+dz-s.dz*b,.045,.129);}
  }
  if(s.len>16&&drainPoints.length<1800&&Math.abs(Math.round(s.ax+s.az))%3===0)drainPoints.push({x:mx+s.dz*side*.32,z:mz-s.dx*side*.32,angle:Math.atan2(s.dz,s.dx)});
 }}
 if(s.kind>=2&&s.len>8){for(let side of [-1,1]){let offset=s.half-.27,dx=-s.dz*side*offset,dz=s.dx*side*offset;quad(roadWear,s.ax+dx,s.az+dz,s.bx+dx,s.bz+dz,.23,.119);}}
 if(s.kind>=3&&s.len>1.5&&!nearParallel(s,(s.ax+s.bx)/2,(s.az+s.bz)/2)){let phase=((s.ax+s.az)%8+8)%8;for(let t=-phase;t<s.len;t+=8){let a=Math.max(0,t),b=Math.min(s.len,t+3.6);if(graph[s.a].adj.length>2)a=Math.max(a,2.6);if(graph[s.b].adj.length>2)b=Math.min(b,s.len-2.6);if(b-a>.7)quad(lineVerts,s.ax+s.dx*a,s.az+s.dz*a,s.ax+s.dx*b,s.az+s.dz*b,.055,.126)}}
}
for(let v of graph){let max=0;for(let e of v.adj)max=Math.max(max,e.s.half);if(max){disk(shoulderVerts,v.x,v.z,max+.4,.046);disk(asphaltVerts,v.x,v.z,max,.096)}}

function groundMesh(vertices,mat){let geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));let uv=[];const scale=mat===roadMat?2.6:mat===shoulderMat||mat===sidewalkMat?1.35:mat===curbMat?1.1:mat===lineMat?1.1:7.5;for(let i=0;i<vertices.length;i+=3)uv.push(vertices[i]/scale,(vertices[i+2]+(mat===curbMat?vertices[i+1]*.65:0))/scale);geom.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geom.computeVertexNormals();geom.computeBoundingSphere();let m=new THREE.Mesh(geom,mat);m.material.side=THREE.DoubleSide;m.material.needsUpdate=true;m.receiveShadow=true;scene.add(m);return m}
function chunkGround(vertices,mat){const tiles=new Map();for(let i=0;i<vertices.length;i+=9){const k=Math.floor(vertices[i]/200)+','+Math.floor(vertices[i+2]/200);if(!tiles.has(k))tiles.set(k,[]);let a=tiles.get(k);for(let j=0;j<9;j++)a.push(vertices[i+j])}for(const a of tiles.values())groundMesh(a,mat)}
chunkGround(roadWear,new THREE.MeshBasicMaterial({color:0x9d8c73,transparent:true,opacity:.11,depthWrite:false}));chunkGround(shoulderVerts,shoulderMat);chunkGround(asphaltVerts,roadMat);chunkGround(lineVerts,lineMat);chunkGround(edges,edgeMat);chunkGround(walkVerts,sidewalkMat);chunkGround(curbVerts,curbMat);chunkGround(curbSides,curbMat);asphaltVerts=shoulderVerts=lineVerts=edges=curbVerts=curbSides=walkVerts=null;
// Flush drainage grates placed just inside the road edge; no raised collision obstacles.
const drainTexture=texCanvas(128,64,(g,w,h)=>{g.fillStyle='#756e60';g.fillRect(0,0,w,h);g.fillStyle='#2b2c28';g.fillRect(5,5,w-10,h-10);for(let i=0;i<10;i++){g.fillStyle='#656559';g.fillRect(9+i*11,8,5,h-16);g.fillStyle='#969181';g.fillRect(9+i*11,8,1,h-16);}g.strokeStyle='#aaa18d';g.lineWidth=2;g.strokeRect(3,3,w-6,h-6)});
const drainMat=new THREE.MeshStandardMaterial({map:drainTexture,roughness:.85,metalness:.23});
const drainsByTile=new Map();for(const p of drainPoints)put(drainsByTile,Math.floor(p.x/200)+','+Math.floor(p.z/200),p);
for(const pts of drainsByTile.values()){const mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(.78,.39),drainMat,pts.length),obj=new THREE.Object3D();pts.forEach((p,i)=>{obj.position.set(p.x,.123,p.z);obj.rotation.set(-Math.PI/2,0,-p.angle,'XYZ');obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);});mesh.receiveShadow=true;mesh.computeBoundingSphere();scene.add(mesh);}
const footprintPhysics=footprintIndex(footprints,(x,z)=>replacedFootprint(marks,x,z));
const realWorld=buildWorldScene(scene,footprints,data,nearest);if(softwareGPU){realWorld.setQuality(true);camera.far=710;camera.updateProjectionMatrix();scene.fog.density=.0034;}
const boxgeo=new THREE.BoxGeometry(1,1,1),dummy=new THREE.Object3D();
function instanced(geo,mat,objects,fn){if(!objects.length)return;const tiles=new Map();for(let i=0;i<objects.length;i++){let b=objects[i],k=Math.floor(b.x/240)+','+Math.floor(b.z/240);if(!tiles.has(k))tiles.set(k,[]);tiles.get(k).push([b,i])}
 for(const list of tiles.values()){let mesh=new THREE.InstancedMesh(geo,mat,list.length);mesh.receiveShadow=true;for(let i=0;i<list.length;i++){dummy.position.set(0,0,0);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);fn(dummy,list[i][0],list[i][1]);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)}mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();scene.add(mesh)}}
function insidePoly(x,z,poly){let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){let [a,b]=poly[i],[q,r]=poly[j];if((b>z)!=(r>z)&&x<(q-a)*(z-b)/(r-b)+a)c=!c}return c}
const trees=[];for(const [type,name,p] of data.landuse||[]){if(type!=='park'||p.length<3)continue;let minX=Math.min(...p.map(a=>a[0])),maxX=Math.max(...p.map(a=>a[0])),minZ=Math.min(...p.map(a=>a[1])),maxZ=Math.max(...p.map(a=>a[1]));let N=Math.min(160,Math.ceil((maxX-minX)*(maxZ-minZ)/210));for(let i=0;i<N;i++){let x=minX+rand()*(maxX-minX),z=minZ+rand()*(maxZ-minZ);if(insidePoly(x,z,p))trees.push({x,z,h:3.5+rand()*4})}}
// Fill park and roadside gaps with locally appropriate tree species while keeping the road and actual footprints clear.
const treeGrid=new Map(),treeKey=(x,z)=>Math.floor(x/6)+','+Math.floor(z/6);
function addTree(x,z,h){const k=treeKey(x,z);if(treeGrid.has(k)||realWorld.staticCollision(x,z))return;let n=nearest(x,z,0);if(n&&n.d<n.s.half+1.05)return;if(Math.hypot(x-marks[0][1],z-marks[0][2])<15)return;const t={x,z,h,r:Math.max(.16,Math.min(.27,h*.034))};treeGrid.set(k,t);trees.push(t);}
const parkTrees=trees.splice(0);for(let t of parkTrees)addTree(t.x,t.z,t.h);
for(let i=0;i<segments.length;i+=3){let s=segments[i];if(s.kind<2||s.len<7||rand()<.16)continue;for(let t=6;t<s.len-4;t+=23){let side=rand()<.5?-1:1;let x=s.ax+s.dx*t-s.dz*side*(s.half+2.15),z=s.az+s.dz*t+s.dx*side*(s.half+2.15);addTree(x,z,4.6+rand()*4);}}
const vegetation=await createVegetation(scene,trees);
function nearbyTrees(x,z){const result=[],ix=Math.floor(x/6),iz=Math.floor(z/6);for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){const t=treeGrid.get((ix+u)+','+(iz+v));if(t)result.push(t)}return result;}
function treeBox(b){return nearbyTrees(b.x,b.z).some(t=>circleHitsBody(t.x,t.z,t.r,b));}
function treePoint(x,z,y=0){return nearbyTrees(x,z).some(t=>y<t.h*.55&&Math.hypot(t.x-x,t.z-z)<t.r+.12);}

const lampMat=new THREE.MeshStandardMaterial({color:0x777e76,metalness:.45,roughness:.6}),lightMat=new THREE.MeshStandardMaterial({color:0xdfdecf,emissive:0x595342,emissiveIntensity:.12});
const poles=[];for(let s of segments){if(s.kind<3||s.len<18)continue;for(let t=12;t<s.len-4;t+=42){let side=rand()<.5?1:-1;poles.push({x:s.ax+s.dx*t-s.dz*side*(s.half+.8),z:s.az+s.dz*t+s.dx*side*(s.half+.8),a:Math.atan2(s.dz,s.dx),side,dx:-s.dz*side,dz:s.dx*side})}}
instanced(new THREE.CylinderGeometry(.065,.085,1,6),lampMat,poles,(o,b)=>{o.position.set(b.x,3.5,b.z);o.scale.set(1,7,1)});instanced(boxgeo,lampMat,poles,(o,b)=>{o.position.set(b.x-b.dx*.48,6.94,b.z-b.dz*.48);o.rotation.y=Math.atan2(b.dx,b.dz);o.scale.set(.08,.07,1.04)});instanced(boxgeo,lightMat,poles,(o,b)=>{o.position.set(b.x-b.dx*.95,6.92,b.z-b.dz*.95);o.rotation.y=Math.atan2(b.dx,b.dz);o.scale.set(.24,.12,.52)});
const wireChunks=new Map();
for(let s of segments){if(s.kind<3||s.len<42||s.len>340)continue;
 const side=((Math.floor(s.ax+s.az)&1)?-1:1),offset=s.half+1.15,nx=-s.dz*side,nz=s.dx*side;
 let k=Math.floor(s.ax/240)+','+Math.floor(s.az/240),v=wireChunks.get(k)||[];wireChunks.set(k,v);
 for(let w=0;w<2;w++)for(let i=0;i<12;i++){for(let j of [i,i+1]){let t=j/12;v.push(s.ax+s.dx*(s.len*t)+nx*(offset+w*.27),5.65-Math.sin(Math.PI*t)*Math.min(1.4,s.len/75)-w*.33,s.az+s.dz*(s.len*t)+nz*(offset+w*.27));}}
}
const wireMat=new THREE.LineBasicMaterial({color:0x4b4b43,transparent:true,opacity:.60});
for(let v of wireChunks.values()){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.computeBoundingSphere();scene.add(new THREE.LineSegments(g,wireMat))}
const ambientParticles=createAmbientParticles(scene),heroPuddle=createHeroPuddle(renderer,scene,chooseHeroPatches(marks,segments));
const poolGlow=texCanvas(96,96,(g,w,h)=>{let t=g.createRadialGradient(w/2,h/2,1,w/2,h/2,w*.48);t.addColorStop(0,'rgba(255,206,127,.34)');t.addColorStop(.48,'rgba(255,202,126,.14)');t.addColorStop(1,'rgba(255,195,104,0)');g.fillStyle=t;g.fillRect(0,0,w,h);});
const glowMat=new THREE.MeshBasicMaterial({map:poolGlow,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-5});
const pools=Array.from({length:10},()=>{let m=new THREE.Mesh(new THREE.PlaneGeometry(11.2,11.2),glowMat);m.rotation.x=-Math.PI/2;m.visible=false;scene.add(m);return m;});
const practicalLights=Array.from({length:3},()=>{const l=new THREE.SpotLight(0xffc278,0,22,Math.PI/3,.80,2);l.visible=false;scene.add(l,l.target);return l;});
const lampBeams=Array.from({length:3},()=>createBeam(scene,0xf4c78f,7.4,2.9));
const lampFrom=new THREE.Vector3(),lampTo=new THREE.Vector3();
let glowTick=1;
function updateStreetLighting(x,z,dt){
 glowTick+=dt;if(glowTick<.30)return;glowTick=0;
 let local=atmosphere.isNight?poles.filter(p=>Math.hypot(p.x-x,p.z-z)<120).sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z)).slice(0,pools.length):[];
 pools.forEach((m,i)=>{m.visible=!!local[i];if(local[i]){let p=local[i];m.position.set(p.x-p.dx*2.2,.143,p.z-p.dz*2.2);}});
 practicalLights.forEach((l,i)=>{
  const p=local[i],on=!!p&&!lowQuality&&Math.hypot(p.x-x,p.z-z)<54;
  l.visible=on;l.intensity=on?330:0;
  if(p){l.position.set(p.x-p.dx*.97,6.82,p.z-p.dz*.97);l.target.position.set(p.x-p.dx*2.4,.1,p.z-p.dz*2.4);l.target.updateMatrixWorld();}
  if(p&&Math.hypot(p.x-x,p.z-z)<38&&(atmosphere.mist||atmosphere.rain)){
   lampFrom.set(p.x-p.dx*.97,6.78,p.z-p.dz*.97);lampTo.set(p.x-p.dx*2.4,.12,p.z-p.dz*2.4);lampBeams[i].set(lampFrom,lampTo,atmosphere.mist?.073:.032);
  }else lampBeams[i].hide();
 });
}


function meshBox(parent,w,h,d,x,y,z,mat,cast=true){let m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.castShadow=cast;m.receiveShadow=true;parent.add(m);return m}
const landmarks=buildLandmarks(scene,marks,nearest),signals=createSignals(scene,graph),motionFX=createMotionFX(scene);
const streetProps=createStreetscape(scene,segments,nearest,b=>footprintPhysics.box(b)||landmarks.collisionBox(b)||airport.collisionBox?.(b)||treeBox(b)||Math.hypot(b.x-marks[0][1],b.z-marks[0][2])<18,[...marks.filter(p=>p[3]==='Market'||p[3]==='Old City').map(p=>[p[1],p[2]]),...precisePlaces.filter(p=>p[3]==='Market').map(p=>[p[1],p[2]])]);

const tireMat=new THREE.MeshStandardMaterial({color:0x202326,roughness:.98}),glassMat=new THREE.MeshPhysicalMaterial({color:0x536c7a,roughness:.2,metalness:.55,clearcoat:1}),rimMat=new THREE.MeshStandardMaterial({color:0xaeb9bc,metalness:.7,roughness:.3}),bumperMat=new THREE.MeshStandardMaterial({color:0x30373a,roughness:.6});
function makeRickshaw(){
 let group=new THREE.Group();group.scale.setScalar(.92);let green=new THREE.MeshStandardMaterial({color:0x267249,roughness:.6}),yellow=new THREE.MeshStandardMaterial({color:0xe6b22d,roughness:.6}),black=new THREE.MeshStandardMaterial({color:0x27322b,roughness:.85});
 meshBox(group,1.47,.60,2.55,0,.62,.15,green);meshBox(group,1.55,.23,1.72,0,1.84,.35,yellow);meshBox(group,1.26,.72,.13,0,1.30,-.82,glassMat);meshBox(group,1.4,.65,.12,0,1.30,1.38,green);
 for(let x of [-.70,.70])for(let z of [-.72,1.15])meshBox(group,.075,.86,.08,x,1.37,z,black);
 for(let [x,z] of [[-.73,.90],[.73,.90],[0,-1.08]]){let w=new THREE.Mesh(new THREE.CylinderGeometry(.32,.32,.17,15),tireMat);w.rotation.z=Math.PI/2;w.position.set(x,.32,z);group.add(w)}
 meshBox(group,.45,.20,.12,0,.75,-1.18,new THREE.MeshStandardMaterial({color:0xd8e0d7,emissive:0x4e593a,emissiveIntensity:.2}));for(let x of [-.52,.52])meshBox(group,.19,.13,.08,x,.75,1.47,new THREE.MeshStandardMaterial({color:0x9c2525}));batchStaticMeshes(group);return group
}
const player=new THREE.Group();scene.add(player);
const vehicleModels={car:realisticCar(0xcbd1d7,true),bike:motorcycle(0x942e27),bus:cityBus(0x4a7356)};
const vehicleSpec={car:{title:'Sedan',max:49,accel:7.7,base:2.75,front:1.5,camera:7.5,height:3.3},bike:{title:'Motorbike',max:40,accel:8.7,base:1.48,front:.82,camera:5.9,height:3.5},bus:{title:'City bus',max:25,accel:3.4,base:6.2,front:4.65,camera:13.6,height:5.9}};
const operations=new Operations();let flightActive=false,walking=false,walk={x:0,z:0,angle:0,speed:0};let vehicleType='car';for(let [name,model] of Object.entries(vehicleModels)){player.add(model);model.visible=name===vehicleType;}
function changeVehicle(type){
 if(!vehicleModels[type]||vehicleType===type)return;
 if(walking||flightActive||Math.abs(car.speed)>.7||operations.refueling){$('vehicleSelect').value=vehicleType;notify('Stop and enter your vehicle before switching');return;}
 if(!canFitVehicle(type)){notify('Not enough clear space for '+vehicleSpec[type].title+' · move to a wider road');$('vehicleSelect').value=vehicleType;return;}
 if(operations.job){operations.cancel();route=[];routeDest=null;notify('Current service cancelled');}
 vehicleType=type;operations.engine=operations.fuel[type]>.01;car.speed=0;car.slip=0;car.steer=0;car.health=100;cameraInit=false;cameraMode=0;headLamp.position.set(0,type==='bus'?1.05:.68,type==='bus'?-4.8:type==='bike'?-.90:-2.0);
 $('vehicleSelect').value=type;$('vehicleBtn').textContent=type.toUpperCase();$('vehicleLabel').textContent=type.toUpperCase();
 notify(vehicleSpec[type].title+' selected');if(state==='paused')render(.016);
}

const headBeam=createBeam(scene,0xcadfff,15,2.2),headFrom=new THREE.Vector3(),headTo=new THREE.Vector3();
const headLamp=new THREE.SpotLight(0xeaf3ff,0,64,Math.PI/7,.62,1.1);headLamp.position.set(0,.68,-2.0);headLamp.target.position.set(0,-.24,-26);player.add(headLamp,headLamp.target);
let lightsManual=null;let wheelTurn=0;
function activeLights(){return lightsManual===null?atmosphere.isNight:lightsManual}
function applyVisualControls(){renderer.shadowMap.needsUpdate=true;realWorld.setLighting(atmosphere.mode,atmosphere.rain,renderer.shadowMap.enabled);const time=$('timeBtn'),weather=$('weatherBtn'),lights=$('lightBtn');time.textContent=atmosphere.label.toUpperCase();weather.textContent=atmosphere.weatherLabel.toUpperCase();lights.textContent=activeLights()?'LIGHTS ON':'LIGHTS OFF';lights.setAttribute('aria-pressed',String(activeLights()));weather.setAttribute('aria-pressed',String(atmosphere.rain||atmosphere.mist));roadMat.roughness=atmosphere.rain?.21:.94;roadMat.envMapIntensity=atmosphere.rain?1.55:.8;roadMat.color.set(atmosphere.rain?0x929c9e:0xcac9c5);roadMat.normalScale.setScalar(atmosphere.rain?.22:.42);glowTick=1;lightMat.emissiveIntensity=atmosphere.isNight?2.6:.13;}
function toggleTime(){atmosphere.cycle();lightsManual=null;applyVisualControls();notify(atmosphere.label+' lighting');if(state==='paused')render(.016);}
function toggleWeather(){atmosphere.toggleRain();applyVisualControls();notify(atmosphere.rain?'Rain · wet roads':atmosphere.mist?'Winter mist · limited visibility':'Clear weather');if(state==='paused')render(.016)}
function toggleLights(){lightsManual=!activeLights();applyVisualControls();notify('Headlights '+(activeLights()?'on':'off'))}

let car={x:0,z:0,angle:0,speed:0,health:100,trip:0,steer:0,slip:0},keys={},state='ready',cameraMode=0,selected=null,route=[],routeDest=null,last=performance.now(),toastTimer=0,camPos=new THREE.Vector3(),look=new THREE.Vector3(),traffic=[],cameraInit=false,mapWasPaused=false,crashCooldown=0;
function notify(text){const t=$('toast');t.textContent=text;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),2300)}
function placeAt(x,z,facing=null){let n=nearest(x,z,3);if(!n)return false;
 const size=VEHICLE_SIZE[vehicleType],candidates=[];for(let seg of nearbySegments(x,z,110)){
  if(vehicleType==='bus'&&seg.kind<3)continue;
  const t=clamp(((x-seg.ax)*seg.dx+(z-seg.az)*seg.dz)/seg.len,0,1);
  for(let shift of [0,5,-5,12,-12,21,-21]){let along=clamp(t*seg.len+shift,0,seg.len),cx=seg.ax+seg.dx*along,cz=seg.az+seg.dz*along;
   for(let sign of [1,-1]){let off=Math.min(seg.half*.50,seg.half-size.halfW-.15);if(off<0)continue;let p={x:cx+seg.dz*off*sign,z:cz-seg.dx*off*sign,angle:Math.atan2(seg.dx*sign,-seg.dz*sign)};let score=Math.hypot(p.x-x,p.z-z)+(seg.kind<2?5:0);if(facing){const wanted=Math.atan2(facing.x-p.x,-(facing.z-p.z));score+=Math.abs(wrapAngle(p.angle-wanted))*9;}candidates.push({p,score});}
  }
 }
 candidates.sort((a,b)=>a.score-b.score);let chosen=candidates.slice(0,300).find(({p})=>!vehicleBlocked(body(p,size,.10),null,true));
 if(!chosen)return false;
 if(walking){walking=false;avatar.mesh.visible=false;$('exitBtn').textContent='EXIT';}
 Object.assign(car,chosen.p,{speed:0,steer:0,slip:0});camPos.set(0,0,0);cameraInit=false;realWorld.update(car.x,car.z,true);return true
}
function snapPoint(name,x,z){let n=nearest(x,z,3);return n?{name,x:n.x,z:n.z}:null;}
const fuelStations=precisePlaces.filter(p=>/^(Shell|TOTAL PARCO)$|petrol pump|patrol pump|petroleum|filling station/i.test(p[0])).map(p=>snapPoint(p[0],p[1],p[2])).filter(Boolean);
function landmarkPoint(name){const m=marks.find(p=>p[0]===name);return m?snapPoint(name,m[1],m[2]):null;}
const busStops=['University Chowk','Farid Gate','Fawara Chowk','Bahawalpur Railway Station'].map(landmarkPoint).filter(Boolean);
const taxiStops=['Farid Gate','Bahawalpur Airport'].map(landmarkPoint).filter(Boolean);
const services=makeServices(scene,fuelStations,busStops,nearest,(x,z)=>realWorld.staticCollision(x,z));
const avatar=makePedestrian(scene,23);avatar.mesh.visible=false;
const focus=()=>walking?walk:car;
const fuelNear=()=>fuelStations.find(p=>Math.hypot(p.x-car.x,p.z-car.z)<25)||null;
function nearestFuel(){return [...fuelStations].sort((a,b)=>Math.hypot(a.x-car.x,a.z-car.z)-Math.hypot(b.x-car.x,b.z-car.z))[0]}
function fuelGPS(){for(const p of [...fuelStations].sort((a,b)=>Math.hypot(a.x-car.x,a.z-car.z)-Math.hypot(b.x-car.x,b.z-car.z)))if(routeTo({...p,name:'Fuel · '+p.name}))return true;return false;}
function enterExit(){
 if(flightActive)return;
 if(walking){if(Math.hypot(car.x-walk.x,car.z-walk.z)>3.8){notify('Walk back to your parked vehicle');return;}walking=false;avatar.mesh.visible=false;cameraInit=false;keys={};$('exitBtn').textContent='EXIT';notify('Entered '+vehicleSpec[vehicleType].title+' · I to start engine');return;}
 if(Math.abs(car.speed)>.60||operations.refueling||operations.job?.boarding){notify('Stop the vehicle before exiting');return;}
 let ca=Math.cos(car.angle),sa=Math.sin(car.angle),side=VEHICLE_SIZE[vehicleType].halfW+.65;
 let candidates=[[car.x-ca*side,car.z-sa*side],[car.x+ca*side,car.z+sa*side],[car.x-sa*2.7,car.z+ca*2.7]];
 let p=candidates.find(([x,z])=>!vehicleBlocked(body({x,z,angle:car.angle},VEHICLE_SIZE.person,.04),null));if(!p){notify('No space to exit safely');return;}
 walking=true;walk={x:p[0],z:p[1],angle:car.angle,speed:0};car.speed=0;operations.engine=false;cameraInit=false;keys={};$('exitBtn').textContent='ENTER';notify('On foot · W/S walk, A/D turn · E to enter');
}
function walkUpdate(dt){
 let turn=(keys.right?1:0)-(keys.left?1:0),movement=(keys.gas?1:0)-(keys.brake?1:0);walk.angle+=turn*dt*2.05;
 const speed=movement*(keys.hand?4.3:1.85);let nx=walk.x+Math.sin(walk.angle)*speed*dt,nz=walk.z-Math.cos(walk.angle)*speed*dt;
 if(nx>=data.bounds[0]&&nx<=data.bounds[2]&&nz>=data.bounds[1]&&nz<=data.bounds[3]&&!vehicleBlocked(body({x:nx,z:nz,angle:walk.angle},VEHICLE_SIZE.person,.02),walk)){walk.x=nx;walk.z=nz;walk.speed=Math.abs(speed)}else walk.speed=0;
 avatar.mesh.position.set(walk.x,.14,walk.z);avatar.mesh.rotation.y=-walk.angle;avatar.mesh.visible=true;avatar.pace=keys.hand?1.75:.95;animatePedestrian(avatar,dt,walk.speed>.1);
 signals.update(walk.x,walk.z,dt);progressTraffic(dt);walkPeople(dt);
}
function engineToggle(){
 if(walking||flightActive||operations.refueling){notify('Enter the vehicle to control its engine');return;}
 if(operations.fuel[vehicleType]<.01){notify('Fuel empty · use recovery or refuel');return;}
 operations.engine=!operations.engine;notify(operations.engine?'Engine started':'Ignition off');updateServiceHUD();
}
function serviceAction(){
 if(walking||flightActive){notify('Enter your vehicle to use transport services');return;}
 if(Math.abs(car.speed)>.55){notify('Park and stop before interacting');return;}
 if(operations.refueling){operations.refueling=null;notify('Refueling stopped');return;}
 if(operations.nearTarget(car.x,car.z)&&operations.board(car.x,car.z,car.speed)){notify('Doors open · passengers boarding');return;}
 let s=fuelNear();
 if(s){if(operations.startFuel(vehicleType,s.name)){notify('Refueling at '+s.name+' · ignition off');}else notify('Tank full or not enough game cash');return;}
 if(operations.target)notify('Drive to '+operations.target.name+' and park inside the marker');
 else notify('No service nearby · J opens city jobs');
}
function startWork(type){
 if(walking||flightActive||operations.refueling||Math.abs(car.speed)>.6){notify('Stop your vehicle before accepting a job');return;}
 if(operations.job){notify('Cancel the current job first');return;}
 const required=type==='bus'?'bus':'car';if(vehicleType!==required)changeVehicle(required);
 const stops=type==='bus'?busStops:taxiStops;
 if(!operations.start(type,stops,vehicleType)){notify('Unable to start service');return;}
 operations.engine=operations.fuel[vehicleType]>.01;routeTo(operations.target);closeJobs();notify(type==='bus'?'Bus service started · drive to the first stop':'Airport taxi accepted · pick up at Farid Gate');
}
function updateServiceHUD(){
 const fuel=Math.round(operations.fuel[vehicleType]*10)/10;$('fuelText').textContent=fuel.toFixed(1)+' L';$('fuelBar').style.width=operations.percent(vehicleType)+'%';$('cashText').textContent='Rs '+Math.floor(operations.cash).toLocaleString('en-PK');
 $('engineText').textContent=operations.engine?'ENGINE ON':'ENGINE OFF';$('engineText').classList.toggle('engine-off',!operations.engine);
 const target=operations.target,j=operations.job,near=fuelNear();
 $('serviceStatus').textContent=flightActive?'Scenic flight · F to exit':walking?(Math.hypot(car.x-walk.x,car.z-walk.z)<3.8?'E · Enter vehicle':'On foot · Return to vehicle'):operations.refueling?'Refueling · '+operations.refueling.litres.toFixed(1)+' L added':j?.boarding?'Boarding / unloading · '+Math.ceil(j.boarding)+'s':target?((j.type==='bus'?'Bus':'Taxi')+' · '+target.name+' · '+Math.round(Math.hypot(target.x-car.x,target.z-car.z))+' m'+(j.type==='bus'?' · '+j.passengers+' pax':'')):near?'Fuel station nearby · X to refuel':'Free roam · J for jobs';
 $('serviceBtn').textContent=operations.refueling?'STOP FUEL':j?.boarding?'BOARDING':operations.nearTarget(car.x,car.z)?'BOARD':near?'REFUEL':'SERVICE';
 $('jobsBalance').textContent='Rs '+Math.floor(operations.cash).toLocaleString('en-PK')+' · '+operations.completed+' jobs completed';
 $('currentJob').textContent=j?(j.type.toUpperCase()+' · stop '+(j.index+1)+'/'+j.stops.length+' · '+target.name):'No active job';
 $('jobCancel').disabled=!j;$('jobResume').disabled=!j;$('jobBus').disabled=!!j;$('jobTaxi').disabled=!!j;
}
function operationsTick(dt,distance){
 operations.consume(vehicleType,distance,dt,!!keys.gas);
 const job=operations.tickJob(car.x,car.z,car.speed,dt);
 if(job?.kind==='complete'){route=[];routeDest=null;notify('Service complete · earned Rs '+job.reward);}
 else if(job?.kind==='next'){routeTo(job.target);notify('Passengers on board · '+job.target.name)}
 else if(job?.kind==='interrupted')notify('Boarding interrupted · stop inside the marker');
 const fill=operations.tickFuel(dt,Math.abs(car.speed)<.55,!!fuelNear(),vehicleType);
 if(fill){if(fill.kind==='complete')notify('Refueled '+fill.litres.toFixed(1)+' L · Rs '+Math.round(fill.paid)+' · I to start engine');else notify('Refueling interrupted')}
}
// Vehicle state never uses mesh-centre distance alone. Both cars and AI use full
// oriented metre-scale hulls, swept poses and geographic building polygons.
function trafficSize(t){return VEHICLE_SIZE[t.isBus?'bus':t.isBike?'bike':t.isRik?'rickshaw':'car'];}
function staticVehicleBlocked(b){if(streetProps.box(b)||treeBox(b)||footprintPhysics.box(b))return true;if(landmarks.collisionBox(b)||airport.collisionBox?.(b))return true;
 // Airports outside the extract have illustrated geometry and a separate collision function.
 for(let s of [-1,0,1])for(let q of [-1,0,1]){let x=b.x+b.fx*b.l*s+b.rx*b.w*q,z=b.z+b.fz*b.l*s+b.rz*b.w*q;if(airport.collision(x,z))return true;}
 return false;
}
function vehicleBlocked(b,ignore=null,ignorePlayer=false){
 if(staticVehicleBlocked(b)||b.x<data.bounds[0]||b.x>data.bounds[2]||b.z<data.bounds[1]||b.z>data.bounds[3])return true;
 if(!ignorePlayer&&ignore!==car&&bodyOverlap(b,body(car,VEHICLE_SIZE[vehicleType],.09)))return true;
 if(walking&&ignore!==walk&&bodyOverlap(b,body(walk,VEHICLE_SIZE.person,.15)))return true;
 for(let t of traffic)if(t!==ignore&&t.visible&&bodyOverlap(b,body(t,trafficSize(t),.06)))return true;
 return false;
}
function canFitVehicle(type){return !vehicleBlocked(body(car,VEHICLE_SIZE[type],.085),car,true);}
if(!placeAt(marks[0][1]+45,marks[0][2]+8,{x:marks[0][1],z:marks[0][2]}))placeAt(marks[6][1],marks[6][2]);
function reset(){let n=nearest(car.x,car.z,3);if(!(n&&placeAt(n.x,n.z))&&!placeAt(marks[1][1],marks[1][2])){notify('No safe recovery point nearby');return;}car.health=100;car.speed=0;crashCooldown=0;operations.recover(vehicleType);operations.cancel();route=[];routeDest=null;notify('Recovered and repaired · emergency fuel restored')}
function nearbySegments(x,z,r){let ix=Math.floor(x/cell),iz=Math.floor(z/cell),n=Math.ceil(r/cell),set=new Set();for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++)for(const s of roadGrid.get((ix+i)+','+(iz+j))||[])if(s.kind>0&&s.len>.3)set.add(s);return [...set]}
const colors=[0x9aa8b4,0x9e493a,0xe3e0d5,0x3a5567,0x666960,0xc2c7cb,0x4e5e4d];
function lanePose(aId,bId,progress,t,previous=null){const a=graph[aId],b=graph[bId],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz)||1,edge=a.adj.find(e=>e.id===bId),half=edge.s.half;
 const width=trafficSize(t).halfW,off=Math.max(0,Math.min(half*.49,half-width-.23));let angle=Math.atan2(dx,-dz),ox=dz/len*off,oz=-dx/len*off;
 // Blend the previous edge's left-hand lane vector at a connected bend; no
 // lateral teleport when the road polyline crosses a junction.
 if(previous!=null&&previous!==bId){let q=graph[previous],vx=a.x-q.x,vz=a.z-q.z,ll=Math.hypot(vx,vz)||1,oldAngle=Math.atan2(vx,-vz),k=clamp(progress*len/Math.max(3,trafficSize(t).halfL*1.35),0,1);ox=THREE.MathUtils.lerp(vz/ll*off,ox,k);oz=THREE.MathUtils.lerp(-vx/ll*off,oz,k);angle=oldAngle+wrapAngle(angle-oldAngle)*k}
 return{x:a.x+dx*progress+ox,z:a.z+dz*progress+oz,angle};
}
function syncTraffic(t){t.mesh.position.set(t.x,.115,t.z);t.mesh.rotation.y=-t.angle;t.mesh.visible=t.visible&&Math.hypot(t.x-focus().x,t.z-focus().z)<(lowQuality?125:210);}
function spawnTraffic(t){
 t.visible=false;t.mesh.visible=false;const f=focus(),size=trafficSize(t);
 const opts=nearbySegments(f.x,f.z,210).filter(s=>{if((t.isBus&&s.kind<3)||s.half<size.halfW+.25)return false;let d=Math.hypot((s.ax+s.bx)/2-f.x,(s.az+s.bz)/2-f.z);return d>27&&d<220&&s.len>size.halfL*2+1});
 if(!opts.length)return false;
 for(let attempt=0;attempt<28;attempt++){const s=opts[Math.floor(rand()*opts.length)];let a=s.a,b=s.b;if(rand()<.5)[a,b]=[b,a];let progress=.15+rand()*.70,p=lanePose(a,b,progress,t);
  if(Math.hypot(p.x-car.x,p.z-car.z)<Math.max(18,size.halfL+6)||vehicleBlocked(body(p,size,.48),t))continue;
  Object.assign(t,p,{a,b,progress,previous:null,desired:(t.isBus?5:t.isBike?7:t.isRik?4:7)+rand()*(t.isBus?5:t.isRik?5:9),speed:0,visible:true,stalled:0});syncTraffic(t);return true;
 }return false;
}
for(let i=0;i<23;i++){let isBus=i%8===2,isBike=i%5===1&&!isBus,isRik=i%5===0&&!isBus,mesh=isBus?cityBus(colors[i%colors.length]):isBike?motorcycle(colors[i%colors.length]):isRik?makeRickshaw():realisticCar(colors[i%colors.length]);scene.add(mesh);let t={mesh,visible:false,isRik,isBike,isBus};traffic.push(t);spawnTraffic(t)}
function progressTraffic(dt){
 for(let t of traffic){
  if(!t.visible||Math.hypot(t.x-focus().x,t.z-focus().z)>290){if(!t.visible&&rand()>.15)continue;spawnTraffic(t);continue;}
  const size=trafficSize(t),a=graph[t.a],b=graph[t.b],edge=a.adj.find(e=>e.id===t.b),len=edge.l,remaining=(1-t.progress)*len;
  let target=Math.min(t.desired,edge.s.kind>=3?15:edge.s.kind>=2?9:5.5);if(t.isBus)target=Math.min(target,10);
  if(signals.shouldStop(t.a,t.b))target=Math.min(target,Math.sqrt(Math.max(0,remaining-size.halfL-1.3)*5));
  const hull=body(t,size),forwardX=hull.fx,forwardZ=hull.fz;
  for(const other of [...traffic,car,...(walking?[walk]:[])]){
   if(other===t||(other!==car&&other!==walk&&!other.visible))continue;
   const ob=body(other,other===car?VEHICLE_SIZE[vehicleType]:other===walk?VEHICLE_SIZE.person:trafficSize(other));
   const ox=ob.x-t.x,oz=ob.z-t.z,forward=ox*forwardX+oz*forwardZ,side=Math.abs(ox*hull.rx+oz*hull.rz);
   const clearance=forward-radiusAlong(hull,forwardX,forwardZ)-radiusAlong(ob,forwardX,forwardZ);
   if(forward>0&&forward<28&&side<hull.w+radiusAlong(ob,hull.rx,hull.rz)+.30)target=Math.min(target,Math.sqrt(Math.max(0,clearance-1.1)*5));
  }
  if(atmosphere.rain)target*=.76;
  const old=t.speed;t.speed=Math.max(0,target<t.speed?Math.max(target,t.speed-dt*7.5):Math.min(target,t.speed+dt*(t.isBus?1.45:2.8)));
  let dist=t.speed*dt,loops=0,blocked=false;
  while(dist>.0001&&loops++<24){
   const edge=graph[t.a].adj.find(e=>e.id===t.b),len=edge.l,step=Math.min(.32,dist),remaining=(1-t.progress)*len;
   if(remaining<=.001){
    let options=graph[t.b].adj.filter(e=>e.id!==t.a&&(!t.isBus||e.s.kind>=3)&&e.s.half>=size.halfW+.20);if(!options.length)options=graph[t.b].adj.filter(e=>!t.isBus||e.s.kind>=3);
    let prev=t.a,node=t.b,choices=options.map(e=>{let p=lanePose(node,e.id,Math.min(.15,1.8/e.l),t,prev);return{e,p,score:Math.cos(wrapAngle(p.angle-t.angle))+rand()*.42+e.s.kind*.03}}).sort((a,b)=>b.score-a.score);
    let next=choices.find(({p})=>!vehicleBlocked(body(p,size,.12),t));if(!next){blocked=true;break;}
    t.a=node;t.b=next.e.id;t.progress=0;t.previous=prev;continue;
   }
   const moved=Math.min(step,remaining),progress=t.progress+moved/len,p=lanePose(t.a,t.b,progress,t,t.previous);
   const check=sweepPose(t,p,size,h=>vehicleBlocked(h,t));if(check.hit){blocked=true;break;}
   Object.assign(t,p);t.progress=progress;dist-=moved;
  }
  if(blocked)t.speed=0;t.stalled=t.speed<.15?t.stalled+dt:0;
  if(t.stalled>12&&Math.hypot(t.x-focus().x,t.z-focus().z)>58){spawnTraffic(t);continue;}
  syncTraffic(t);if(Math.hypot(t.x-focus().x,t.z-focus().z)<130)animateVehicle(t.mesh,t.speed,0,dt,t.speed<old-.2||t.speed<.3,atmosphere.isNight);
 }
}
const pedestrians=[];
function spawnPedestrian(p){
 let list=nearbySegments(focus().x,focus().z,82).filter(s=>s.len>4&&s.kind>=1);
 if(!list.length){p.mesh.visible=false;return}
 for(let attempt=0;attempt<16;attempt++){
  let s=list[Math.floor(rand()*list.length)],t=Math.min(s.len-1,Math.max(1,rand()*s.len)),side=rand()<.5?-1:1;let off=s.half+.63+rand()*.4;
  let x=s.ax+s.dx*t-s.dz*side*off,z=s.az+s.dz*t+s.dx*side*off;
  let n=nearest(x,z,0),dist=Math.hypot(x-focus().x,z-focus().z);if((n&&n.d<n.s.half+.1)||dist<7||dist>95||realWorld.staticCollision(x,z)||streetProps.point(x,z)||treePoint(x,z)||pedestrians.some(o=>o!==p&&o.mesh.visible&&Math.hypot(o.mesh.position.x-x,o.mesh.position.z-z)<1.35))continue;
  p.mesh.position.set(x,.15,z);let dir=rand()<.5?1:-1;p.dx=s.dx*dir;p.dz=s.dz*dir;p.mesh.rotation.y=-Math.atan2(p.dx,-p.dz);p.mesh.visible=true;return
 }
 p.mesh.visible=false;
}
for(let i=0;i<34;i++){let p=makePedestrian(scene,i);pedestrians.push(p);spawnPedestrian(p)}
function walkPeople(dt){
 for(let i=0;i<pedestrians.length;i++){
  let p=pedestrians[i],d=Math.hypot(p.mesh.position.x-focus().x,p.mesh.position.z-focus().z);
  if(!p.mesh.visible||d>99){if(i%8===Math.floor(performance.now()/180)%8)spawnPedestrian(p);continue}
  if(d>(lowQuality?48:88)){p.mesh.visible=false;continue}
  let x=p.mesh.position.x+p.dx*p.pace*dt,z=p.mesh.position.z+p.dz*p.pace*dt,nd=nearest(x,z,0),walkingNow=!p.standing&&d>2.3&&Math.hypot(x-car.x,z-car.z)>2.1;
  if(walkingNow){if(realWorld.collision(x,z)||streetProps.point(x,z)||treePoint(x,z)||(nd&&nd.d<nd.s.half+.07)){p.dx=-p.dx;p.dz=-p.dz;p.mesh.rotation.y+=Math.PI}else{p.mesh.position.x=x;p.mesh.position.z=z}}
  animatePedestrian(p,dt,walkingNow)
 }
}
function collision(x,z){return streetProps.point(x,z)||treePoint(x,z)||landmarks.collision(x,z)||airport.collision(x,z)||footprintPhysics.point(x,z);}
function crash(impact){if(crashCooldown>0)return;crashCooldown=.75;car.health=clamp(car.health-Math.max(2,impact*.68),0,100);notify(car.health<=0?'Vehicle damaged — reset to repair':'Collision · Vehicle condition '+Math.round(car.health)+'%')}
function update(dt){if(state!=='running'||flightActive)return;if(walking){walkUpdate(dt);return;}const oldTrip=car.trip;crashCooldown=Math.max(0,crashCooldown-dt);
 let n=nearest(car.x,car.z,0);let onRoad=n&&n.d<n.s.half+.65;let spec=vehicleSpec[vehicleType],max=onRoad?spec.max*(atmosphere.rain?.80:1):vehicleType==='bus'?8:13.5;let speed=car.speed;
 if(keys.gas&&car.health>0&&operations.engine&&operations.fuel[vehicleType]>.01&&!operations.refueling&&!operations.job?.boarding){if(speed<0)speed=Math.min(0,speed+12*dt);else speed+=Math.max(.8,spec.accel-speed*.10)*dt}
 else if(keys.brake){if(speed>.3)speed=Math.max(0,speed-(atmosphere.rain?9.5:13.5)*dt);else if(operations.engine&&!operations.refueling&&!operations.job?.boarding)speed=Math.max(-6.5,speed-3.2*dt);else speed=0}
 else{let drag=.65+Math.abs(speed)*(onRoad?.018:.11);speed=Math.abs(speed)<=drag*dt?0:speed-Math.sign(speed)*drag*dt}
 if(operations.refueling||operations.job?.boarding)speed=0;
 if(keys.hand){speed*=Math.pow(.08,dt)}
 if(speed>max)speed=Math.max(max,speed-(onRoad?5:9)*dt);
 if(car.health===0)speed*=Math.pow(.08,dt);
 let turn=(keys.right?1:0)-(keys.left?1:0);car.steer=THREE.MathUtils.lerp(car.steer,turn,1-Math.exp(-dt*6.5));
 let steeringAngle=car.steer*(.49/(1+Math.abs(speed)*.039));let yaw=clamp(speed/spec.base*Math.tan(steeringAngle),-1.30,1.30);
 if(keys.hand&&Math.abs(speed)>6)yaw*=1.22;const nextAngle=car.angle+yaw*dt;
 car.slip=THREE.MathUtils.lerp(car.slip,(keys.hand?.21:atmosphere.rain?.085:.025)*car.steer*Math.min(speed,17),1-Math.exp(-dt*4));
 let nx=car.x+(Math.sin(nextAngle)*speed+Math.cos(nextAngle)*car.slip)*dt,nz=car.z+(-Math.cos(nextAngle)*speed+Math.sin(nextAngle)*car.slip)*dt;
 const sweep=sweepPose(car,{x:nx,z:nz,angle:nextAngle},VEHICLE_SIZE[vehicleType],b=>vehicleBlocked(b,car,true));let hit=sweep.hit;
 const distance=Math.hypot(sweep.pose.x-car.x,sweep.pose.z-car.z);Object.assign(car,sweep.pose);car.trip+=distance;
 if(hit){if(Math.abs(speed)>1.3)crash(Math.abs(speed));car.speed=0;car.slip=0;}else car.speed=speed;
 animateVehicle(vehicleModels[vehicleType],car.speed,car.steer,dt,keys.brake||keys.hand,activeLights());if(vehicleType==='bike')vehicleModels.bike.rotation.z=THREE.MathUtils.lerp(vehicleModels.bike.rotation.z,-car.steer*Math.min(.32,Math.abs(car.speed)*.016),Math.min(1,dt*6));headLamp.intensity=activeLights()?155:0;
 signals.update(car.x,car.z,dt);progressTraffic(dt);walkPeople(dt);motionFX.update(car,dt,onRoad,atmosphere.rain,!!keys.hand);
 operationsTick(dt,car.trip-oldTrip);
 if(routeDest&&Math.hypot(car.x-routeDest.x,car.z-routeDest.z)<18){if(operations.target&&operations.nearTarget(car.x,car.z))notify('Stop and press X to board passengers');else if(fuelNear())notify('Park and press X to refuel');else notify('Destination reached: '+routeDest.name);route=[];routeDest=null}
}
let shadowX=Infinity,shadowZ=Infinity,shadowTime=0;
function toggleFlight(){
 if(flightActive){flightActive=false;airport.endTour();cameraInit=false;car.speed=0;notify('Returned to your vehicle');$('flightBtn').textContent='FLIGHT';return}
 if(walking){notify('Enter the vehicle before starting a flight tour');return;}
 if(Math.abs(car.speed)>.55||operations.refueling||operations.job?.boarding){notify('Park the vehicle before the flight tour');return;}
 if(Math.hypot(car.x-airportGeo.terminal[0],car.z-airportGeo.terminal[1])>420){notify('Visit Bahawalpur Airport first (M → Fast travel)');return}
 flightActive=true;car.speed=0;keys={};cameraInit=false;airport.startTour();$('flightBtn').textContent='EXIT FLIGHT';notify('Scenic takeoff tour · press F to return');
}
function cameraBlocked(x,y,z){
 if(footprintPhysics.point(x,z,y)||streetProps.point(x,z,y)||treePoint(x,z,y))return true;
 if(y<8&&landmarks.collision(x,z))return true;
 if(y<7&&airport.collision(x,z))return true;
 for(let t of traffic)if(t.visible&&y<trafficSize(t).height+.32&&pointInBody(body(t,trafficSize(t)),x,z,.24))return true;
 return false;
}
function safeCamera(origin,eye,minDistance){
 const delta=eye.clone().sub(origin),length=delta.length();if(length<.01)return eye;let last=origin.clone(),blocked=false;
 const steps=Math.ceil(length/.30);for(let i=1;i<=steps;i++){let q=origin.clone().addScaledVector(delta,i/steps);if(cameraBlocked(q.x,q.y,q.z)){blocked=true;break;}last.copy(q);}
 if(!blocked)return eye;
 if(last.distanceTo(origin)>minDistance)return last;
 // When a bus is directly behind a bike, move up instead of inside the bus.
 for(let y of [4.3,5.6,7.2,9.0]){let elevated=eye.clone();elevated.y=Math.max(elevated.y,y);const vec=elevated.clone().sub(origin),count=Math.ceil(vec.length()/.35);let safe=true;for(let i=1;i<=count;i++){let q=origin.clone().addScaledVector(vec,i/count);if(cameraBlocked(q.x,q.y,q.z)){safe=false;break;}}if(safe)return elevated;}
 return new THREE.Vector3(origin.x,Math.max(origin.y+4.2,6.0),origin.z);
}
function render(dt){let viewPos=focus();realWorld.update(viewPos.x,viewPos.z);vegetation.update(viewPos.x,viewPos.z,lowQuality);landmarks.update(viewPos.x,viewPos.z,atmosphere.isNight);airport.update(viewPos.x,viewPos.z,dt);services.update(viewPos.x,viewPos.z,(routeDest?.name?.startsWith('Fuel')?routeDest:operations.target||fuelNear()),performance.now()/1000);if(airport.tourDone)toggleFlight();$('flightBtn').hidden=!flightActive&&Math.hypot(car.x-airportGeo.terminal[0],car.z-airportGeo.terminal[1])>420;updateStreetLighting(viewPos.x,viewPos.z,dt);player.position.set(car.x,.115,car.z);player.rotation.y=-car.angle;let sx=Math.sin(car.angle),cz=Math.cos(car.angle),spec=vehicleSpec[vehicleType],dist=cameraMode===0?spec.camera+Math.min(2,Math.abs(car.speed)*.05):cameraMode===1?spec.camera+10:cameraMode===2?(vehicleType==='bus'?-3.7:-.28):vehicleType==='bus'?-4.8:-1.48,height=cameraMode===0?spec.height:cameraMode===1?spec.height+6.5:cameraMode===2?(vehicleType==='bus'?2.45:1.48):vehicleType==='bus'?2.4:1.23;
 let goal=new THREE.Vector3(car.x-sx*dist,height,car.z+cz*dist);if(cameraMode===2){goal.x+=cz*.34;goal.z+=sx*.34;}let target=new THREE.Vector3(car.x+sx*(cameraMode>=2?25:7),cameraMode>=2?1.5:1.0,car.z-cz*(cameraMode>=2?25:7));
 if(walking){let ws=Math.sin(walk.angle),wc=Math.cos(walk.angle);goal.set(walk.x-ws*4.1,2.65,walk.z+wc*4.1);target.set(walk.x+ws*1.8,1.12,walk.z-wc*1.8);}
 const chase=walking||cameraMode<2,origin=new THREE.Vector3(viewPos.x,walking?1.25:vehicleType==='bus'?3.7:vehicleType==='bike'?1.95:1.9,viewPos.z),minDistance=walking?1.2:VEHICLE_SIZE[vehicleType].halfL+.65;
 if(chase)goal=safeCamera(origin,goal,minDistance);
 if(!cameraInit){camPos.copy(goal);look.copy(target);cameraInit=true}else{camPos.lerp(goal,1-Math.exp(-dt*9));look.lerp(target,1-Math.exp(-dt*9))}
 if(chase)camPos.copy(safeCamera(origin,camPos,minDistance));
 if(flightActive){const pose=airport.getPose(),eye=pose.position.clone().addScaledVector(pose.forward,-38).add(new THREE.Vector3(0,12,0));camera.position.copy(eye);camera.lookAt(pose.position.clone().addScaledVector(pose.forward,12));}else{camera.position.copy(camPos);camera.lookAt(look);}player.visible=true;for(const [name,child] of Object.entries(vehicleModels))child.visible=name===vehicleType&&(walking||cameraMode<2);cockpit.group.visible=!walking&&!flightActive&&cameraMode===2&&vehicleType==='car';avatar.mesh.visible=walking;cockpit.wheel.rotation.z=-car.steer*.8;atmosphere.update(camera,flightActive?camera.position.x:viewPos.x,flightActive?camera.position.z:viewPos.z,dt);if(renderer.shadowMap.enabled&&(Math.hypot(viewPos.x-shadowX,viewPos.z-shadowZ)>4||performance.now()-shadowTime>480)){renderer.shadowMap.needsUpdate=true;shadowX=viewPos.x;shadowZ=viewPos.z;shadowTime=performance.now();}ambientParticles.update(viewPos.x,viewPos.z,dt,atmosphere.mist,atmosphere.rain,atmosphere.isNight,lowQuality);
 if(activeLights()&&(atmosphere.mist||atmosphere.rain)&&!walking&&!flightActive){player.updateMatrixWorld();headLamp.getWorldPosition(headFrom);headLamp.target.getWorldPosition(headTo);headBeam.set(headFrom,headTo,atmosphere.mist?.062:.028)}else headBeam.hide();
 heroPuddle.update(camera,viewPos.x,viewPos.z,atmosphere.rain,!softwareGPU&&cinematic.supported&&!flightActive?qualityMode:'performance',dt);
 cinematic.render(scene,camera,atmosphere.isNight,!walking&&!flightActive&&cameraMode<2&&Math.abs(car.speed)>4,dt)
}
const mapBase=document.createElement('canvas');mapBase.width=1700;mapBase.height=Math.ceil(1700*(data.bounds[3]-data.bounds[1])/(data.bounds[2]-data.bounds[0]));let mg=mapBase.getContext('2d',{willReadFrequently:true}),bounds=data.bounds;let mapScale=mapBase.width/(bounds[2]-bounds[0]);
const bx=x=>(x-bounds[0])*mapScale,bz=z=>(z-bounds[1])*mapScale;
mg.fillStyle='#243b35';mg.fillRect(0,0,mapBase.width,mapBase.height);
realWorld.drawMap(mg,bx,bz);
mg.lineWidth=5;mg.strokeStyle='#9faaa1';mg.beginPath();mg.moveTo(bx(airportGeo.runwayA[0]),bz(airportGeo.runwayA[1]));mg.lineTo(bx(airportGeo.runwayB[0]),bz(airportGeo.runwayB[1]));mg.stroke();
mg.fillStyle='#d7ba83';mg.fillRect(bx(airportGeo.terminal[0])-5,bz(airportGeo.terminal[1])-2,10,4);

for(let kind=0;kind<=4;kind++){mg.strokeStyle=['#76877b','#8a9790','#a2b0a4','#b2bbaa','#d5c19d'][kind];mg.lineWidth=[.65,.75,1.15,1.7,2.6][kind];mg.lineCap='round';mg.lineJoin='round';mg.beginPath();for(const r of roads){if(r[0]!==kind)continue;r[2].forEach((p,i)=>i?mg.lineTo(bx(p[0]),bz(p[1])):mg.moveTo(bx(p[0]),bz(p[1])))}mg.stroke()}
mg.save();mg.setLineDash([5,3]);mg.lineWidth=1.8;mg.strokeStyle='#d9a86e';for(const r of airportRoads){mg.beginPath();r[2].forEach((p,i)=>i?mg.lineTo(bx(p[0]),bz(p[1])):mg.moveTo(bx(p[0]),bz(p[1])));mg.stroke()}mg.restore();
function routePath(g,projX,projZ){if(!route.length)return;g.lineWidth=4;g.strokeStyle='#f1c580';g.lineJoin='round';g.lineCap='round';g.beginPath();route.forEach((p,i)=>i?g.lineTo(projX(p[0]),projZ(p[1])):g.moveTo(projX(p[0]),projZ(p[1])));g.stroke()}
function carArrow(g,x,y,a,s){g.save();g.translate(x,y);g.rotate(a);g.fillStyle='#101c1b';g.beginPath();g.arc(0,0,s*1.1,0,TAU);g.fill();g.fillStyle='#a5e1c1';g.beginPath();g.moveTo(0,-s);g.lineTo(s*.72,s*.76);g.lineTo(0,s*.37);g.lineTo(-s*.72,s*.76);g.closePath();g.fill();g.restore()}
function mini(){let canvas=$('miniMap'),g=canvas.getContext('2d',{willReadFrequently:true}),w=canvas.width,h=canvas.height,scale=.46;let position=focus(),sx=bx(position.x)-w*scale/2,sy=bz(position.z)-h*scale/2;g.fillStyle='#243b35';g.fillRect(0,0,w,h);g.drawImage(mapBase,sx,sy,w*scale,h*scale,0,0,w,h);let xp=x=>(bx(x)-sx)/scale,yp=z=>(bz(z)-sy)/scale;routePath(g,xp,yp);
 for(let m of marks){let x=xp(m[1]),y=yp(m[2]);if(x<7||y<7||x>w-7||y>h-7)continue;g.beginPath();g.arc(x,y,4.5,0,TAU);g.fillStyle='#e8bc80';g.fill();g.strokeStyle='#243b35';g.lineWidth=1.4;g.stroke()}
 if(walking){g.fillStyle='#f2d49a';g.beginPath();g.arc(xp(car.x),yp(car.z),4,0,TAU);g.fill();}carArrow(g,w/2,h/2,focus().angle,10)}
const full=$('fullMap'),fg=full.getContext('2d',{willReadFrequently:true});let mapTransform=null,mapZoom=1,mapCenter={x:(bounds[0]+bounds[2])/2,z:(bounds[1]+bounds[3])/2};
let mapMode='3d',map3d=null;
const mapHost=$('map3dHost');
function displayMapMode(){
 const is3d=mapMode==='3d';
 mapHost.hidden=!is3d;full.hidden=is3d;
 $('mapModeBtn').textContent=is3d?'2D MAP':'3D MAP';
 $('mapRotateLeft').hidden=$('mapRotateRight').hidden=!is3d;
 $('mapNorth').textContent='↑ N';
}
function update3d(){
 if(!map3d){try{
    map3d=new CityMap3D(mapHost,{world:footprints,data,roads,marks,geo:geoData,onPick:selectMapPoint});
    mapHost.addEventListener('mapviewchange',e=>{
       $('mapZoomIn').disabled=e.detail.span<=160;$('mapZoomOut').disabled=e.detail.span>=15000;
       $('mapNorth').style.transform='rotate('+(-e.detail.azimuth*180/Math.PI)+'deg)';
    });
 }catch(error){console.warn('3D map unavailable',error);mapMode='2d';displayMapMode();notify('3D map unavailable. Using the real 2D map.');return false}}
 map3d.update({position:focus(),selected,route});updateMapReference();return true;
}
$('mapModeBtn').onclick=()=>{mapMode=mapMode==='3d'?'2d':'3d';displayMapMode();$('mapNorth').style.transform='';drawFull()};
$('mapRotateLeft').onclick=()=>{if(map3d){map3d.rotate(-1);drawFull()}};
$('mapRotateRight').onclick=()=>{if(map3d){map3d.rotate(1);drawFull()}};
function worldCoord(x,z){return [data.origin[0]-z/110900,data.origin[1]+x/(111320*Math.cos(data.origin[0]*Math.PI/180))];}
function updateMapReference(){
 const p=selected||focus(),[lat,lon]=worldCoord(p.x,p.z);$('mapCoords').textContent=lat.toFixed(5)+'° N, '+lon.toFixed(5)+'° E'+(geoData?.terrain?' · '+sampleSurface(geoData.terrain,data.origin,p.x,p.z).toFixed(1)+' m surface elevation':'');
 $('realMapLink').href='https://www.openstreetmap.org/?mlat='+lat.toFixed(6)+'&mlon='+lon.toFixed(6)+'#map='+Math.min(19,Math.round(14+Math.log2(mapZoom)))+'/'+lat.toFixed(6)+'/'+lon.toFixed(6);
}
function clampMapCenter(){mapCenter.x=clamp(mapCenter.x,bounds[0],bounds[2]);mapCenter.z=clamp(mapCenter.z,bounds[1],bounds[3]);}
function mapProjection(){
 let w=full.width,h=full.height,ratio=Math.min(w/mapBase.width,h/mapBase.height)*mapZoom,ox=w/2-bx(mapCenter.x)*ratio,oy=h/2-bz(mapCenter.z)*ratio;
 mapTransform={ox,oy,ratio};return {w,h,ratio,ox,oy,xp:x=>ox+bx(x)*ratio,yp:z=>oy+bz(z)*ratio};
}
function drawFull(){
 displayMapMode();if(mapMode==='3d'&&update3d())return;
 const {w,h,ratio,ox,oy,xp,yp}=mapProjection(),region={minX:(-ox/ratio)/mapScale+bounds[0],maxX:((w-ox)/ratio)/mapScale+bounds[0],minZ:(-oy/ratio)/mapScale+bounds[1],maxZ:((h-oy)/ratio)/mapScale+bounds[1]};
 fg.fillStyle='#192d2b';fg.fillRect(0,0,w,h);
 if(mapZoom===1){fg.drawImage(mapBase,ox,oy,mapBase.width*ratio,mapBase.height*ratio);}
 else{
  fg.fillStyle='#243b35';fg.fillRect(0,0,w,h);realWorld.drawMap(fg,xp,yp,region);
  const meter=mapScale*ratio;
  for(let k=0;k<=4;k++){fg.strokeStyle=['#849287','#a6b4a5','#bec4b5','#d4cfc0','#e3d5ab'][k];fg.lineWidth=Math.max(1,2*HALF[k]*meter);fg.lineCap='round';fg.lineJoin='round';fg.beginPath();
   for(let r of roads){if(r[0]!==k)continue;r[2].forEach((p,i)=>i?fg.lineTo(xp(p[0]),yp(p[1])):fg.moveTo(xp(p[0]),yp(p[1])))}fg.stroke()
  }
  fg.save();fg.strokeStyle='#dcab78';fg.lineWidth=Math.max(1.6,3*meter);fg.setLineDash([6,4]);for(let r of airportRoads){fg.beginPath();r[2].forEach((p,i)=>i?fg.lineTo(xp(p[0]),yp(p[1])):fg.moveTo(xp(p[0]),yp(p[1])));fg.stroke()}fg.restore();
  // Render named mapped streets in their actual direction at street zoom.
  if(mapZoom>=3){let labels=[],used=new Set();for(let s of segments){if(!s.name||used.has(s.name)||s.len*meter<48)continue;let x=xp((s.ax+s.bx)/2),y=yp((s.az+s.bz)/2);if(x<45||x>w-45||y<24||y>h-24||labels.some(p=>Math.hypot(x-p.x,y-p.y)<54))continue;labels.push({x,y});used.add(s.name);fg.save();fg.translate(x,y);let a=Math.atan2(s.dz,s.dx);if(a>Math.PI/2||a< -Math.PI/2)a+=Math.PI;fg.rotate(a);fg.font='bold 10px system-ui';fg.textAlign='center';fg.lineWidth=2.8;fg.strokeStyle='#2a3731';fg.strokeText(s.name,0,-4);fg.fillStyle='#f1eadb';fg.fillText(s.name,0,-4);fg.restore();}}
 }
 for(let p of data.places||[]){if(p[3]==='Other'||data.isApprox(p))continue;let x=xp(p[1]),y=yp(p[2]);if(x<0||x>w||y<0||y>h)continue;fg.fillStyle=p[3]==='Market'||p[3]==='Shop'?'#cba477a6':p[3]==='Food'?'#daa06a83':p[3]==='Park'?'#80c38a':p[3]==='Hospital'?'#e28e8c':'#89b5b4a6';fg.fillRect(x-1,y-1,2,2)}
 routePath(fg,xp,yp);
 for(let i=0;i<marks.length;i++){let m=marks[i],x=xp(m[1]),y=yp(m[2]);if(x<0||x>w||y<0||y>h)continue;fg.beginPath();fg.arc(x,y,selected?.name===m[0]?8:5,0,TAU);fg.fillStyle=selected?.name===m[0]?'#f4d89d':'#deb477';fg.fill();fg.strokeStyle='#26362e';fg.lineWidth=2;fg.stroke();fg.font='bold 12px system-ui';fg.lineWidth=3;fg.strokeStyle='#1b3027';if(i<9||mapZoom>=3||selected?.name===m[0]){fg.strokeText(m[0],x+9,y-7);fg.fillStyle='#f7e3c4';fg.fillText(m[0],x+9,y-7);}}
 if(selected&&!marks.some(m=>m[0]===selected.name)){fg.fillStyle='#f0cf95';fg.beginPath();fg.arc(xp(selected.x),yp(selected.z),6,0,TAU);fg.fill();}
 for(let p of fuelStations){fg.fillStyle='#a1d5af';fg.fillRect(xp(p.x)-3,yp(p.z)-3,6,6)}if(operations.target){let t=operations.target;fg.strokeStyle='#f3ce87';fg.lineWidth=3;fg.beginPath();fg.arc(xp(t.x),yp(t.z),8,0,TAU);fg.stroke();}
 carArrow(fg,xp(focus().x),yp(focus().z),focus().angle,10);
 const meters=Math.max(20,Math.round(84/(mapScale*ratio)/10)*10),pixels=meters*mapScale*ratio;fg.strokeStyle='#efe1c6';fg.lineWidth=2;fg.beginPath();fg.moveTo(w-20-pixels,h-25);fg.lineTo(w-20,h-25);fg.moveTo(w-20-pixels,h-30);fg.lineTo(w-20-pixels,h-20);fg.moveTo(w-20,h-30);fg.lineTo(w-20,h-20);fg.stroke();fg.font='11px system-ui';fg.textAlign='right';fg.fillStyle='#efe1c6';fg.fillText(meters>=1000?(meters/1000).toFixed(1)+' km':meters+' m',w-20,h-33);fg.textAlign='left';
 $('mapZoomIn').disabled=mapZoom>=16;$('mapZoomOut').disabled=mapZoom<=1;updateMapReference();
}
function setMapZoom(z,center){mapZoom=clamp(z,1,16);if(mapZoom===1)mapCenter={x:(bounds[0]+bounds[2])/2,z:(bounds[1]+bounds[3])/2};else if(center)mapCenter={x:center.x,z:center.z};clampMapCenter();drawFull();}
$('mapZoomIn').onclick=()=>{if(mapMode==='3d'&&map3d){map3d.zoom(.65);drawFull()}else setMapZoom(mapZoom*2,mapZoom===1?(selected||focus()):null)};
$('mapZoomOut').onclick=()=>{if(mapMode==='3d'&&map3d){map3d.zoom(1.55);drawFull()}else setMapZoom(mapZoom/2)};
$('mapLocate').onclick=()=>{if(mapMode==='3d'&&map3d){map3d.locate(focus());drawFull()}else setMapZoom(8,focus())};
$('mapFit').onclick=()=>{if(mapMode==='3d'&&map3d){map3d.fit();drawFull()}else setMapZoom(1)};
function canvasXY(e){const r=full.getBoundingClientRect(),ratio=Math.min(r.width/full.width,r.height/full.height),rw=full.width*ratio,rh=full.height*ratio;return {x:(e.clientX-r.left-(r.width-rw)/2)/ratio,y:(e.clientY-r.top-(r.height-rh)/2)/ratio};}
function worldAt(x,y){const {ox,oy,ratio}=mapTransform;return{x:(x-ox)/ratio/mapScale+bounds[0],z:(y-oy)/ratio/mapScale+bounds[1]};}
let mapDrag=null,suppressMapClick=false;
full.addEventListener('pointerdown',e=>{if(mapZoom<=1)return;suppressMapClick=false;const p=canvasXY(e);mapDrag={x:p.x,y:p.y,cx:mapCenter.x,cz:mapCenter.z,moved:false};full.setPointerCapture(e.pointerId)});
full.addEventListener('pointermove',e=>{if(!mapDrag)return;const p=canvasXY(e),dx=p.x-mapDrag.x,dz=p.y-mapDrag.y;if(Math.hypot(dx,dz)>5)mapDrag.moved=true;if(mapDrag.moved){mapCenter={x:mapDrag.cx-dx/(mapTransform.ratio*mapScale),z:mapDrag.cz-dz/(mapTransform.ratio*mapScale)};clampMapCenter();drawFull();}});
full.addEventListener('pointerup',()=>{suppressMapClick=!!mapDrag?.moved;mapDrag=null;});full.addEventListener('pointercancel',()=>{mapDrag=null;});
full.addEventListener('wheel',e=>{e.preventDefault();const q=canvasXY(e),p=worldAt(q.x,q.y);setMapZoom(mapZoom*(e.deltaY<0?2:.5),e.deltaY<0?p:null);},{passive:false});
class Heap{constructor(){this.a=[]}push(x){let a=this.a;a.push(x);let i=a.length-1;while(i>0){let p=(i-1)>>1;if(a[p][0]<=a[i][0])break;[a[p],a[i]]=[a[i],a[p]];i=p}}pop(){let a=this.a,out=a[0],x=a.pop();if(a.length){a[0]=x;let i=0;while(1){let l=i*2+1,r=l+1,k=i;if(l<a.length&&a[l][0]<a[k][0])k=l;if(r<a.length&&a[r][0]<a[k][0])k=r;if(k===i)break;[a[k],a[i]]=[a[i],a[k]];i=k}}return out}}
function routeTo(dest){let from=nearest(focus().x,focus().z,4),to=nearest(dest.x,dest.z,4);if(!from||!to)return false;let start=from.t<.5?from.s.a:from.s.b,end=to.t<.5?to.s.a:to.s.b;let ds=new Float64Array(graph.length).fill(Infinity),prev=new Int32Array(graph.length).fill(-1),heap=new Heap;ds[start]=0;heap.push([0,start]);while(heap.a.length){let [d,u]=heap.pop();if(d!==ds[u])continue;if(u===end)break;for(let e of graph[u].adj){let nd=d+e.l;if(nd<ds[e.id]){prev[e.id]=u;ds[e.id]=nd;heap.push([nd,e.id])}}}if(!Number.isFinite(ds[end]))return false;let path=[];for(let at=end;at!==-1;at=prev[at]){path.push([graph[at].x,graph[at].z]);if(at===start)break}path.reverse();route=[[focus().x,focus().z],...path,[to.x,to.z]];routeDest={...dest,x:to.x,z:to.z};return true}
function select(dest){selected=dest;$('chosenDest').textContent=dest.name+(dest.approx?' · approximate area':'');$('routeBtn').disabled=false;$('travelBtn').disabled=false;document.querySelectorAll('.dest').forEach(b=>b.classList.toggle('selected',b.dataset.name===dest.name));drawFull()}
const featuredPlaces=marks.map(m=>({name:m[0],x:m[1],z:m[2],category:m[3],featured:true,approx:m[0]==='Bahawalpur Airport'}));const allPlaces=[...featuredPlaces,...(data.places||[]).filter(p=>!featuredPlaces.some(m=>m.name.toLowerCase()===p[0].toLowerCase()&&Math.hypot(m.x-p[1],m.z-p[2])<60)).map(p=>({name:p[0],x:p[1],z:p[2],category:p[3],source:p[4],approx:data.isApprox(p)}))];
function destinationList(){let q=($('placeSearch').value||'').trim().toLowerCase(),cat=$('placeCategory').value,results=allPlaces.filter(p=>(!q||(p.name+' '+p.category).toLowerCase().includes(q))&&(!cat||p.category===cat));if(!q&&!cat)results=results.filter(p=>p.featured);else results=results.sort((a,b)=>(Number(a.approx)-Number(b.approx))+(b.name.toLowerCase().startsWith(q)?-2:0)+(a.name.toLowerCase().startsWith(q)?2:0));
 $('destList').replaceChildren();for(let p of results.slice(0,55)){let b=document.createElement('button');b.className='dest';b.dataset.name=p.name;b.innerHTML='<span>◆</span><div></div>';b.querySelector('div').textContent=p.name+(p.approx?' · approx.':'');b.title=p.category+(p.approx?' · source location may be approximate':'');b.classList.toggle('selected',selected?.name===p.name);b.onclick=()=>{if(mapMode==='3d'&&map3d)map3d.locate(p);else if(mapZoom>1)mapCenter={x:p.x,z:p.z};select(p)};$('destList').appendChild(b)}$('resultCount').textContent=results.length+' places'+(results.length>55?' · first 55':'');if(!results.length){let e=document.createElement('p');e.textContent='No matching places.';$('destList').appendChild(e)}}
$('placeSearch').addEventListener('input',destinationList);$('placeCategory').addEventListener('change',destinationList);destinationList();
function selectMapPoint(x,z,distance){let m=marks.find(m=>Math.hypot(m[1]-x,m[2]-z)<distance);if(m){select({name:m[0],x:m[1],z:m[2],category:m[3]});return}let pp=allPlaces.reduce((best,p)=>Math.hypot(p.x-x,p.z-z)<Math.hypot(best.x-x,best.z-z)?p:best,{name:'',x:1e9,z:1e9});if(Math.hypot(pp.x-x,pp.z-z)<distance){select(pp);return}let n=nearest(x,z,3);if(n)select({name:n.s.name||'Selected road',x:n.x,z:n.z})}
full.addEventListener('click',e=>{if(suppressMapClick){suppressMapClick=false;return;}if(!mapTransform)return;let q=canvasXY(e),{x,z}=worldAt(q.x,q.y);selectMapPoint(x,z,mapZoom>1?Math.max(7,50/mapZoom):100)});
function openMap(){if(state==='ready')return;if(state==='services')closeJobs();if(flightActive)toggleFlight();mapWasPaused=state==='paused';state='map';keys={};$('paused').classList.add('hidden');$('cityMap').classList.remove('hidden');drawFull()}
function closeMap(){if(state!=='map')return;$('cityMap').classList.add('hidden');state=mapWasPaused?'paused':'running';if(mapWasPaused)$('paused').classList.remove('hidden');keys={}}
$('mapBtn').onclick=openMap;$('miniExpand').onclick=openMap;$('closeMap').onclick=closeMap;$('pauseMap').onclick=openMap;
$('routeBtn').onclick=()=>{if(!selected)return;if(routeTo(selected)){notify('GPS set: '+selected.name);mapWasPaused=false;closeMap()}else notify('No connected mapped route. You can fast travel or free drive.')};
$('travelBtn').onclick=()=>{if(!selected)return;if(operations.job){operations.cancel();notify('Fast travel cancels active service');}operations.refueling=null;if(placeAt(selected.x,selected.z)){traffic.forEach(spawnTraffic);pedestrians.forEach(spawnPedestrian);route=[];routeDest=null;mapWasPaused=false;closeMap();notify('Arrived near '+selected.name)}else notify('No mapped road nearby')};
$('clearRoute').onclick=()=>{route=[];routeDest=null;drawFull();notify('GPS route cleared')};
function openJobs(){if(state==='ready'||state==='map'||state==='services')return;if(flightActive){notify('Exit the flight first');return;}state='services';keys={};$('paused').classList.add('hidden');$('jobs').classList.remove('hidden');updateServiceHUD();}
function closeJobs(){if(state!=='services')return;$('jobs').classList.add('hidden');state='running';keys={};}
$('jobsBtn').onclick=openJobs;$('jobClose').onclick=closeJobs;$('jobBus').onclick=()=>startWork('bus');$('jobTaxi').onclick=()=>startWork('taxi');
$('jobFuel').onclick=()=>{if(fuelGPS()){closeJobs();notify('GPS set to closest mapped fuel station')}else notify('No connected fuel route; open map to travel')};
$('jobResume').onclick=()=>{if(operations.target){routeTo(operations.target);closeJobs()}};
$('jobCancel').onclick=()=>{operations.cancel();route=[];routeDest=null;updateServiceHUD();notify('Service cancelled')};
$('engineBtn').onclick=engineToggle;$('exitBtn').onclick=()=>{if(state==='running')enterExit()};$('serviceBtn').onclick=()=>{if(state==='running')serviceAction()};
function pause(){if(state==='running'){state='paused';keys={};$('paused').classList.remove('hidden')}else if(state==='paused'){state='running';keys={};$('paused').classList.add('hidden')}}
$('pauseBtn').onclick=pause;$('resumeBtn').onclick=pause;$('repairBtn').onclick=()=>{reset();pause()};$('resetBtn').onclick=()=>{if(state!=='ready')reset()};$('camBtn').onclick=()=>{cameraMode=(cameraMode+1)%4;cameraInit=false;notify(['Chase camera','Wide camera','Driver view','Hood view'][cameraMode])};
const keymap={ArrowUp:'gas',w:'gas',ArrowDown:'brake',s:'brake',ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right',' ':'hand'};
window.addEventListener('keydown',e=>{if(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement||e.target instanceof HTMLTextAreaElement){if(e.key==='Escape'&&state==='map')closeMap();return;}let k=e.key.length===1?e.key.toLowerCase():e.key;if(keymap[k]){e.preventDefault();if(state==='running')keys[keymap[k]]=true}if(e.repeat)return;if(k==='m'){e.preventDefault();if(state==='services')closeJobs();state==='map'?closeMap():openMap()}if(k==='p'||k==='Escape'){e.preventDefault();state==='map'?closeMap():state==='services'?closeJobs():pause()}if(k==='r'&&state==='running')reset();if(k==='c'&&state==='running')$('camBtn').click();if(state==='running'){if(k==='t')toggleTime();if(k==='v')toggleWeather();if(k==='l')toggleLights();if(k==='h')sound.horn();if(k==='u')$('soundBtn').click();if(k==='b')$('labelBtn').click();if(k==='g'&&!flightActive)$('vehicleBtn').click();if(k==='f')toggleFlight();if(k==='e')enterExit();if(k==='x')serviceAction();if(k==='i')engineToggle();if(k==='j')openJobs()}});
window.addEventListener('keyup',e=>{let k=e.key.length===1?e.key.toLowerCase():e.key;if(keymap[k]){e.preventDefault();keys[keymap[k]]=false}});window.addEventListener('blur',()=>{keys={};document.querySelectorAll('.active').forEach(b=>b.classList.remove('active'))});
document.querySelectorAll('[data-key]').forEach(b=>{let k=b.dataset.key;b.addEventListener('pointerdown',e=>{e.preventDefault();if(state!=='running')return;b.setPointerCapture(e.pointerId);keys[k]=true;b.classList.add('active')});for(let ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>{keys[k]=false;b.classList.remove('active')})});
let headings=['N','NE','E','SE','S','SW','W','NW'];let lastHUD=0;
function hud(){updateServiceHUD();let speed=Math.round(Math.abs(focus().speed)*3.6),gear=walking?'W':car.speed<-.4?'R':speed===0?'N':speed<27?'1':speed<55?'2':speed<85?'3':speed<115?'4':speed<145?'5':'6';$('speed').textContent=speed;$('gear').textContent=gear;$('distance').textContent=(car.trip/1000).toFixed(2)+' km';$('health').textContent=Math.round(car.health)+'%';$('condition').style.width=car.health+'%';$('condition').style.background=car.health<40?'#e28d73':'#8ed1a0';
 let road=nearest(focus().x,focus().z,0);$('speedLimit').textContent=walking?'WALK':road?['20','30','40','50','60'][road.s.kind]:'20';$('speedLimit').classList.toggle('over-limit',!flightActive&&!walking&&speed>Number($('speedLimit').textContent));
 const rpm=gear==='N'?1:Math.floor(2+(speed%30)/30*10);$('rpm').querySelectorAll('i').forEach((x,i)=>x.style.background=i<rpm?(i>9?'#dc8568':'#a5d6b3'):'#ffffff1b');let idx=((Math.round(focus().angle/(Math.PI/4))%8)+8)%8;$('compass').innerHTML=[-2,-1,0,1,2].map(n=>{let v=headings[(idx+n+8)%8];return n===0?'<b>'+v+'</b>':'<span>'+v+'</span>'}).join('');
 let n=nearest(focus().x,focus().z,1);$('roadName').textContent=n&&n.d<n.s.half+8?(n.s.name||'Local street'):'Bahawalpur · off road';$('navDetail').textContent=routeDest?routeDest.name+' · '+(Math.hypot(routeDest.x-focus().x,routeDest.z-focus().z)/1000).toFixed(2)+' km away':'Free roam · '+headings[idx];let close=null,cd=65;for(let p of data.places||[]){let d=Math.hypot(p[1]-focus().x,p[2]-focus().z);if(d<cd&&p[3]!=='Other'&&!data.isApprox(p)){close=p;cd=d}}
 $('mapStatus').textContent=routeDest?'Route active':close?close[0].slice(0,34):'GPS active';$('mapStatus').title=close?.[0]||'';
 if(flightActive){const info=airport.flightInfo;$('roadName').textContent='Bahawalpur Airport';$('navDetail').textContent=info.phase+' · '+Math.round(info.altitude)+' m altitude';$('speed').textContent=Math.round(info.speed*3.6);$('gear').textContent='FL';$('speedLimit').textContent='AIR';}else if(!routeDest&&close&&cd<35)$('navDetail').textContent=close[0];mini()}
function resize(){let w=view.clientWidth,h=view.clientHeight;renderer.setSize(w,h);camera.aspect=w/h;camera.fov=w<h?73:65;camera.updateProjectionMatrix();render(.016)}
window.addEventListener('resize',resize);resize();
$('startBtn').disabled=false;$('loadingText').textContent='Real 3D city loaded · 3D architectural details and upgraded street materials';$('startBtn').onclick=()=>{state='running';sound.init();$('welcome').classList.add('hidden');keys={};notify('WASD to drive · T lighting · V weather · M map')};
$('timeBtn').onclick=toggleTime;$('weatherBtn').onclick=toggleWeather;$('lightBtn').onclick=toggleLights;$('soundBtn').onclick=()=>{const on=sound.toggle();$('soundBtn').textContent=on?'SOUND ON':'SOUND OFF';$('soundBtn').setAttribute('aria-pressed',String(on))};applyVisualControls();
let lastDraw=0,slowFrames=0,manualQuality=false,showLabels=false;
function setQuality(mode,explicit=false){
 qualityMode=mode;lowQuality=mode==='performance';if(explicit){manualQuality=true;slowFrames=0;}
 renderer.setPixelRatio(lowQuality?.82:mode==='balanced'?Math.min(devicePixelRatio,1.10):Math.min(devicePixelRatio,1.5));renderer.setSize(view.clientWidth,view.clientHeight);renderer.shadowMap.enabled=mode!=='performance'&&!softwareGPU;sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(mode==='cinematic'?2048:1536,mode==='cinematic'?2048:1536);renderer.shadowMap.needsUpdate=true;realWorld.setLighting(atmosphere.mode,atmosphere.rain,renderer.shadowMap.enabled);camera.far=lowQuality?720:1550;camera.updateProjectionMatrix();cinematic.setEnabled(mode==='cinematic');realWorld.setQuality(lowQuality);realWorld.update(focus().x,focus().z,true);scene.fog.density=atmosphere.mist?.0105:lowQuality?.0034:atmosphere.rain?.0038:.00165;$('qualityStatus').textContent=mode==='cinematic'?'Cinematic graphics':mode==='balanced'?'Balanced graphics':'Performance graphics';$('qualitySelect').value=mode;if(state==='paused')render(.016);
}
$('flightBtn').onclick=()=>{if(state==='running')toggleFlight()};$('vehicleBtn').onclick=()=>{let types=Object.keys(vehicleModels);changeVehicle(types[(types.indexOf(vehicleType)+1)%types.length])};$('vehicleSelect').onchange=e=>changeVehicle(e.target.value);
$('qualitySelect').onchange=e=>setQuality(e.target.value,true);$('labelBtn').onclick=()=>{showLabels=!showLabels;realWorld.setLabels(showLabels);$('labelBtn').textContent=showLabels?'PLACE TAGS ON':'PLACE TAGS OFF';$('labelBtn').setAttribute('aria-pressed',String(showLabels));if(state==='paused')render(.016);};
$('qualitySelect').value=qualityMode;$('qualityStatus').textContent=softwareGPU?'Performance graphics':'Balanced graphics';
function reduceQuality(){if(manualQuality)return;if(qualityMode==='cinematic')setQuality('balanced');else if(qualityMode==='balanced')setQuality('performance');slowFrames=0;}

function frame(t){if(state==='running'&&t-lastDraw>(lowQuality?48:29)){let dt=Math.min(.20,(t-lastDraw)/1000);lastDraw=t;if(dt>.095)slowFrames++;else slowFrames=Math.max(0,slowFrames-1);if(slowFrames>=3&&!lowQuality&&!manualQuality)reduceQuality();update(dt);sound.update(car.speed,keys.gas,!walking&&!flightActive&&operations.engine);render(dt);if(t-lastHUD>100){hud();lastHUD=t}}else if(state!=='running'){lastDraw=t;sound.update(0,false,false)}requestAnimationFrame(frame)}
render(.016);hud();requestAnimationFrame(frame);
console.log('Bahawalpur ready:',data.roads.length,'mapped road sections; airport extension enabled;',segments.length,'segments;',realWorld.count,'mapped building footprints;',trees.length,'trees;',signals.count,'simulated intersections;',precisePlaces.length,'non-clustered POIs;',fuelStations.length,'mapped fuel locations;',services.count,'roadside service structures');
