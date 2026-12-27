import * as THREE from './vendor/three.module.min.js';
import {batchStaticMeshes} from './mesh-batch.js';
import {canvasTexture,realisticCar} from './realism.js';
const std=(c,r=.8,m=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});
const unitBox=new THREE.BoxGeometry(1,1,1),sphere=new THREE.SphereGeometry(1,16,12);
function box(parent,mat,x,y,z,w,h,d){let o=new THREE.Mesh(unitBox,mat);o.position.set(x,y,z);o.scale.set(w,h,d);o.receiveShadow=true;parent.add(o);return o}
function ellipse(parent,mat,x,y,z,w,h,d){let o=new THREE.Mesh(sphere,mat);o.position.set(x,y,z);o.scale.set(w,h,d);parent.add(o);return o}
function cylinder(parent,mat,x,y,z,r,h){let o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,16),mat);o.position.set(x,y,z);parent.add(o);return o}
const rubber=std(0x1b1b1b),chrome=std(0xaeb0a7,.37,.72),black=std(0x243237,.7),white=std(0xe3dfcc,.6),glass=new THREE.MeshPhysicalMaterial({color:0x223c46,metalness:.32,roughness:.16,clearcoat:.8});
const shTex=canvasTexture(128,128,(g,w,h)=>{let d=g.createRadialGradient(w/2,h/2,7,w/2,h/2,w*.49);d.addColorStop(0,'#302d27c0');d.addColorStop(.62,'#302d274c');d.addColorStop(1,'#302d2700');g.fillStyle=d;g.fillRect(0,0,w,h)});
const shMat=new THREE.MeshBasicMaterial({map:shTex,transparent:true,depthWrite:false});
function shadow(g,w,d){let m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),shMat);m.rotation.x=-Math.PI/2;m.position.y=.012;g.add(m)}
export function cityBus(color=0x456d4e){
 const g=new THREE.Group(),shell=new THREE.Group();g.add(shell);shadow(g,3.6,11.1);
 const paint=new THREE.MeshPhysicalMaterial({color,roughness:.4,metalness:.26,clearcoat:.65}),trim=std(0xe1c78b,.7);
 const outline=new THREE.Shape();let w=2.43,h=2.48,r=.19;outline.moveTo(-w/2+r,0);outline.lineTo(w/2-r,0);outline.quadraticCurveTo(w/2,0,w/2,r);outline.lineTo(w/2,h-r);outline.quadraticCurveTo(w/2,h,w/2-r,h);outline.lineTo(-w/2+r,h);outline.quadraticCurveTo(-w/2,h,-w/2,h-r);outline.lineTo(-w/2,r);outline.quadraticCurveTo(-w/2,0,-w/2+r,0);
 let body=new THREE.Mesh(new THREE.ExtrudeGeometry(outline,{depth:9.38,bevelEnabled:true,bevelSize:.07,bevelThickness:.12,bevelSegments:3,curveSegments:5}),paint);body.position.set(0,.55,-4.69);shell.add(body);
 box(shell,white,0,3.09,0,2.37,.20,9.42);
 box(shell,paint,0,2.83,0,2.48,.22,9.55);box(shell,black,0,.65,0,2.35,.22,9.70);
 for(let side of [-1,1]){
  box(shell,trim,side*1.300,1.12,0,.025,.21,9.55);
  for(let n=0;n<6;n++){let z=-3.64+n*1.42;box(shell,glass,side*1.303,2.22,z,.035,.97,1.25);box(shell,white,side*1.325,2.22,z,.035,.96,.042);}
  for(let n=0;n<5;n++)box(shell,trim,side*1.309,1.47,-3.3+n*1.54,.02,.035,1.2);
  box(shell,paint,side*1.302,1.56,-3.72,.045,2.36,.89);box(shell,glass,side*1.328,2.23,-3.72,.035,.92,.70);
  box(shell,chrome,side*1.44,2.45,-4.47,.27,.36,.14);box(shell,black,side*1.34,2.41,-4.35,.33,.07,.07);
 }
 for(let z of [-4.838,4.838]){box(shell,glass,0,2.26,z,2.27,1.06,.05);box(shell,white,0,2.25,z+Math.sign(z)*.035,.06,1.08,.025);box(shell,black,0,.82,z,2.40,.22,.11);box(shell,chrome,0,.67,z,2.27,.045,.12);}
 const head=new THREE.MeshStandardMaterial({color:0xfff4d5,emissive:0xffe1b6,emissiveIntensity:.35}),tail=new THREE.MeshStandardMaterial({color:0x9c2926,emissive:0xd41613,emissiveIntensity:.6});
 for(let x of [-.87,.87]){box(shell,black,x,1.10,-4.884,.58,.30,.045);box(shell,head,x,1.10,-4.918,.48,.19,.04);box(shell,black,x,1.10,4.884,.31,.42,.042);box(shell,tail,x,1.10,4.918,.22,.29,.035);}
 // Vent slats, separate glass seals, windscreen wipers and practical rear details.
 for(let i=0;i<6;i++)box(shell,black,0,.93+i*.052,-4.884,1.18,.022,.035);
 for(let side of [-1,1]){
  box(shell,black,side*1.155,2.25,-4.881,.045,1.13,.045);
  const wiper=box(shell,black,side*.58,1.96,-4.905,.035,.62,.035);wiper.rotation.z=side*.68;
  for(let z of [-3.1,3.15]){let hub=cylinder(shell,black,side*1.300,.52,z,.56,.025);hub.rotation.z=Math.PI/2;}
  for(let z of [-4.09,-3.30])box(shell,black,side*1.335,1.53,z,.03,1.70,.024);
 }
 for(let i=0;i<8;i++)box(shell,black,0,1.55+i*.047,4.886,1.10,.018,.03);
 const plate=canvasTexture(256,64,(c,w,h)=>{c.fillStyle='#e1e6d4';c.fillRect(0,0,w,h);c.fillStyle='#347352';c.fillRect(0,0,48,h);c.fillStyle='#263f31';c.font='bold 31px Arial';c.textAlign='center';c.fillText('BWP 0641',153,43);});
 const plateMat=new THREE.MeshStandardMaterial({map:plate,roughness:.7});for(let z of [-4.945,4.945]){let p=new THREE.Mesh(new THREE.PlaneGeometry(.55,.13),plateMat);p.position.set(0,.73,z);p.rotation.y=z<0?Math.PI:0;shell.add(p);}
 const label=canvasTexture(512,128,(c,w,h)=>{c.fillStyle='#24382e';c.fillRect(0,0,w,h);c.fillStyle='#eee5ba';c.font='bold 38px Arial';c.textAlign='center';c.fillText('BAHAWALPUR',w/2,52);c.font='25px Arial';c.fillText('سٹی بس  •  CITY BUS',w/2,100);});
 const lab=new THREE.MeshStandardMaterial({map:label,roughness:.8});for(let z of [-4.87,4.87]){let p=new THREE.Mesh(new THREE.PlaneGeometry(1.70,.42),lab);p.position.set(0,2.93,z);p.rotation.y=z<0?Math.PI:0;shell.add(p);}
 let wheels=[];for(let z of [-3.1,3.15])for(let s of [-1,1]){let steer=new THREE.Group(),spin=new THREE.Group();shell.add(steer);steer.position.set(s*1.215,.51,z);steer.add(spin);let w=cylinder(spin,rubber,0,0,0,.51,.25);w.rotation.z=Math.PI/2;let hub=cylinder(spin,chrome,s*.135,0,0,.30,.035);hub.rotation.z=Math.PI/2;wheels.push({steer,spin,front:z<0,radius:.51});}
 box(shell,white,0,3.29,.9,1.55,.20,2.13);
 g.userData={wheels,headMat:head,tailMat:tail,shell};batchStaticMeshes(g);return g;
}
export const airportGeo={center:[3685.7,5201.1],runwayA:[2287.9,5476.0],runwayB:[5079.8,4926.1],terminal:[3020,4970],arrival:[3020,4910]};
export const airportRoads=[
 [4,'Airport access (simulated)',[[1357.2,3618.7],[1545,3950],[1830,4200],[2240,4480],[2660,4690],[2940,4810],[3020,4910]]],
 [2,'Airport terminal forecourt (simulated)',[[2940,4810],[2860,4900],[2860,4950],[2970,4950],[3020,4910],[3130,4910],[3190,4950],[3190,4880],[3130,4830],[2940,4810]]]
];
export function buildAirport(scene,roadTextures){
 const root=new THREE.Group();scene.add(root);const a=airportGeo.runwayA,b=airportGeo.runwayB,c=airportGeo.center,dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),angle=-Math.atan2(dz,dx);
 const field=new THREE.Group();root.add(field);field.position.set(c[0],0,c[1]);field.rotation.y=angle;
 // Distinct textured crop parcels in the unsurveyed airport outskirts (illustrative scenery).
 const cropMaps=[['#74844b','#536937'],['#97914e','#6e713d'],['#9b906c','#736641']].map(([base,line],i)=>canvasTexture(256,256,(g,w,h)=>{g.fillStyle=base;g.fillRect(0,0,w,h);let n=27+i;for(let y=0;y<h;y+=8){g.fillStyle=line;g.fillRect(0,y,w,2);for(let x=0;x<w;x+=3){n=(1664525*n+1013904223)>>>0;g.fillStyle=n%2?'#d5d29f38':'#233c2328';g.fillRect(x+(n%3),y+n%6,2,1+n%5)}}},true));
 const crops=cropMaps.map(map=>new THREE.MeshStandardMaterial({map,roughness:1,color:0xdfdfc4}));const plotGeo=new THREE.PlaneGeometry(1,1);
 for(let i=0;i<8;i++)for(let j=0;j<5;j++){let x=1660+i*475,z=3630+j*440;if(Math.hypot(x-airportGeo.terminal[0],z-airportGeo.terminal[1])<570||Math.abs((x-c[0])*dz-(z-c[1])*dx)/len<250)continue;
 let m=new THREE.Mesh(plotGeo,crops[(i+j*2)%3]);m.rotation.set(-Math.PI/2,0,0);m.position.set(x,-.22,z);m.scale.set(435,399,1);root.add(m);
 }
 const ground=std(0x929a64,.97),asphalt=new THREE.MeshStandardMaterial({map:roadTextures.asphalt,color:0xa3a6a5,roughness:.9}),mark=std(0xd9d7c8,.95),taxi=std(0xc4b283),pavement=std(0xb4b1a5,.95);
 box(field,ground,0,-.16,0,len+260,.1,300);box(field,asphalt,0,.075,0,len,.06,30);
 for(let x=-len/2+42;x<len/2-33;x+=48)box(field,mark,x,.112,0,24,.011,.25);
 for(let z of [-14.3,14.3])box(field,mark,0,.111,z,len-16,.011,.18);
 for(let s of [-1,1])for(let i=0;i<8;i++)box(field,mark,s*(len/2-12),.113,-11+i*3.1,15,.011,.65);
 // Broad original apron and taxiway, schematic rather than a surveyed airport layout.
 const terminal=new THREE.Group();root.add(terminal);terminal.position.set(...[airportGeo.terminal[0],0,airportGeo.terminal[1]]);
 box(terminal,pavement,0,.04,91,180,.11,150);box(terminal,asphalt,0,.08,255,21,.08,230);
 box(terminal,pavement,0,.04,-28,168,.1,57);const lotTex=roadTextures.paving.clone();lotTex.repeat.set(18,7);lotTex.needsUpdate=true;let lot=new THREE.Mesh(new THREE.PlaneGeometry(168,57),new THREE.MeshStandardMaterial({map:lotTex,roughness:.94,color:0xc7c2af}));lot.rotation.x=-Math.PI/2;lot.position.set(0,.103,-28);terminal.add(lot);
 const wallTexture=canvasTexture(256,256,(g,w,h)=>{g.fillStyle='#d2c6af';g.fillRect(0,0,w,h);let n=17;for(let i=0;i<16000;i++){n=(1664525*n+1013904223)>>>0;let x=n%w;n=(1664525*n+1013904223)>>>0;let y=n%h;g.fillStyle=i%2?'#4b403022':'#fef9e324';g.fillRect(x,y,1+i%3,1)}for(let i=0;i<h;i+=64){g.fillStyle='#77664e35';g.fillRect(0,i,w,2)}},true);const cream=new THREE.MeshStandardMaterial({map:wallTexture,color:0xe0d4bb,roughness:.88}),terracotta=std(0xad7751,.85),frame=std(0xb6af97,.75),canopy=std(0xded3b9),metal=std(0x475359,.45,.4);
 box(terminal,cream,0,4.1,0,112,8.2,32);box(terminal,terracotta,0,8.67,0,116,.7,34);box(terminal,cream,0,9.5,0,46,2.0,29);
 for(let s of [-1,1]){for(let i=0;i<18;i++){let x=-51+i*6;box(terminal,glass,x,4.0,s*16.06,4.7,5.9,.10);box(terminal,frame,x,4.0,s*16.14,.13,5.9,.09);box(terminal,frame,x,4.0,s*16.14,4.7,.13,.09)}
  box(terminal,canopy,0,3.6,s*20.6,94,.38,9);for(let x=-42;x<=42;x+=12)cylinder(terminal,frame,x,1.72,s*24.5,.22,3.42);}
 const sign=canvasTexture(1024,128,(g,w,h)=>{g.fillStyle='#344941';g.fillRect(0,0,w,h);g.fillStyle='#e6dbba';g.font='bold 46px Arial';g.textAlign='center';g.fillText('BAHAWALPUR AIRPORT',w/2,51);g.font='32px Arial';g.fillText('بہاولپور ایئرپورٹ',w/2,104);});
 const signPlane=new THREE.Mesh(new THREE.PlaneGeometry(39,4.87),new THREE.MeshStandardMaterial({map:sign,roughness:.84}));signPlane.position.set(0,6.40,-16.17);signPlane.rotation.y=Math.PI;terminal.add(signPlane);
 // Car park stalls, baggage carts, check-in frontage.
 for(let x=-74;x<=74;x+=3.4){box(terminal,mark,x,.113,-46,.075,.012,5.3);}
 for(let i=0;i<11;i++){let g=realisticCar([0x71828a,0xcdc6b1,0x625840,0x4c655e][i%4]);terminal.add(g);g.position.set(-67+i*12,.115,-43);g.rotation.y=i%2===0?0:Math.PI;}
 const landscapeMat=std(0x687b47,.94),border=std(0xafa38c,.95),trunk=std(0x66513a,1),leaf=std(0x4e713e,.93);
 for(let s of [-1,1])for(let i=0;i<4;i++){let x=s*(59+i*8),z=-20;box(terminal,border,x,.17,z,6.2,.30,9.2);box(terminal,landscapeMat,x,.33,z,5.6,.06,8.6);
 let t=cylinder(terminal,trunk,x,1.3,z,.15,2.7);ellipse(terminal,leaf,x,3.45,z,1.66,1.70,1.53);ellipse(terminal,leaf,x-.75,3.15,z+.5,1.05,1.25,1.1);ellipse(terminal,leaf,x+.65,3.32,z-.63,1.10,1.15,1.07);}
 const walkway=std(0xa7a092,.96);for(let i=0;i<8;i++)box(terminal,walkway,-46+i*13,.12,-26,8.4,.13,.20);
 // Fictional control tower and generic aircraft, all original models.
 let tower=new THREE.Group();terminal.add(tower);tower.position.set(84,0,35);box(tower,cream,0,8,0,5.8,16,5.8);box(tower,glass,0,17.8,0,8,3.8,8);box(tower,terracotta,0,20,0,8.8,.6,8.8);cylinder(tower,chrome,0,21.4,0,.07,2.3);
 const plane=new THREE.Group(),airframe=new THREE.Group();plane.add(airframe);field.add(plane);
 const paint=std(0xdeddd2,.38,.22),stripe=std(0x36634f,.45,.24),win=std(0x334b59,.40,.35);
 ellipse(airframe,paint,0,0,0,1.45,1.65,13.6);ellipse(airframe,win,0,.85,-10.75,1.13,.46,1.78);
 box(airframe,stripe,0,-.47,0,2.60,.21,21);const propellers=[],landingGear=[];
 for(let side of [-1,1]){
  for(let z=-8;z<9;z+=.93)ellipse(airframe,win,side*1.30,.38,z,.053,.16,.23);
  let wing=box(airframe,paint,side*6.2,-.16,0,13,.22,3.55);wing.rotation.y=-side*.28;
  ellipse(airframe,paint,side*5.2,-.04,-1.2,.75,.75,2);let prop=new THREE.Group();prop.position.set(side*5.2,-.04,-3.05);airframe.add(prop);box(prop,black,0,0,0,.09,2.45,.055);box(prop,black,0,0,0,2.45,.09,.055);ellipse(prop,chrome,0,0,-.10,.18,.18,.24);propellers.push(prop);
  let tail=box(airframe,stripe,side*2.8,.3,10.2,5.6,.17,2.1);tail.rotation.y=side*.2;
  let w=cylinder(airframe,rubber,side*.95,-1.74,1.3,.46,.3);w.rotation.z=Math.PI/2;landingGear.push(w);
 }
 let tail=box(airframe,stripe,0,2.2,10.3,.24,4.2,2.6);tail.rotation.x=-.20;
 const gear=cylinder(airframe,rubber,0,-1.63,-8.1,.34,.24);gear.rotation.z=Math.PI/2;landingGear.push(gear);
 let clock=0,touring=false,flightInfo={phase:'Taxi',speed:0,altitude:0};return{
 get flightInfo(){return flightInfo},
  startTour(){clock=0;touring=true;plane.visible=true;},endTour(){touring=false;},get tourDone(){return touring&&clock>=48;},getPose(){plane.updateWorldMatrix(true,false);return{position:plane.getWorldPosition(new THREE.Vector3()),forward:new THREE.Vector3(0,0,-1).applyQuaternion(plane.getWorldQuaternion(new THREE.Quaternion()))}},
  update(x,z,dt){root.visible=touring||Math.hypot(x-c[0],z-c[1])<2300;if(!root.visible)return;clock=touring?Math.min(48.1,clock+dt):(clock+dt)%112;
   // A looped illustrative departure and approach animation, not live flight traffic.
   let t=clock,px,pz=0,alt=2.3,pitch=0,heading=-Math.PI/2,speed=0,phase='Taxi';
   const origin=-len/2+55;
   if(t<8){speed=6;px=origin+t*speed;}
   else if(t<28){let u=t-8;speed=6+2.75*u;px=origin+48+6*u+1.375*u*u;phase='Takeoff roll';}
   else if(t<48.2){let u=t-28;speed=61+Math.min(19,u*.8);px=origin+48+670+61*u+.36*u*u;alt=2.3+u*3.10+u*u*.13;pitch=Math.min(.12,u*.065);phase=u<3?'Rotation':'Climb';}
   else if(t<67){plane.visible=false;return;}
   else{let u=t-67;speed=Math.max(10,66-u*1.3);px=len/2-u*66+.55*u*u;alt=2.3+Math.max(0,1-u/22)**2*132;pitch=.045;heading=Math.PI/2;phase=alt>3?'Approach':'Landing roll';}
   plane.visible=true;plane.position.set(px,alt,pz);plane.rotation.set(0,heading,0);airframe.rotation.x=pitch;flightInfo={phase,speed,altitude:Math.max(0,alt-2.3)};
   for(let p of propellers)p.rotation.z+=dt*(16+speed*.43);for(let w of landingGear)w.visible=alt<30;
  },
  collision(x,z){let tx=x-airportGeo.terminal[0],tz=z-airportGeo.terminal[1];return Math.abs(tx)<56.4&&Math.abs(tz)<16.3;}
 };
}
