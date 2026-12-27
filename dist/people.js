import * as THREE from './vendor/three.module.min.js';
import {batchStaticMeshes} from './mesh-batch.js';
import {canvasTexture} from './realism.js';
const std=(color,roughness=.95)=>new THREE.MeshStandardMaterial({color,roughness});
const sphere=new THREE.SphereGeometry(1,14,10),cube=new THREE.BoxGeometry(1,1,1);
const profile=(rows)=>new THREE.LatheGeometry(rows.map(([r,y])=>new THREE.Vector2(r,y)),14);
const kurtaGeo=profile([[.18,.02],[.19,.08],[.157,.36],[.185,.50],[.202,.58],[.153,.65],[.10,.69],[.07,.69]]);
const shortGeo=profile([[.154,.0],[.17,.05],[.15,.32],[.18,.44],[.19,.51],[.11,.58],[.075,.58]]);
const pantsGeo=profile([[.055,-.37],[.077,-.30],[.098,-.12],[.11,0],[.09,.12],[.07,.15]]);
const sleeveGeo=profile([[.048,-.22],[.061,-.20],[.074,-.04],[.067,.09],[.047,.10]]);
const skinColors=[0xb78965,0x96694e,0xc79872,0x805840,0xa67554];
const hairColors=[0x22221e,0x25221f,0x40332a,0x161917];
const garments=[0xc7c8ba,0xdcd5c1,0x617d8a,0x9caa8e,0xb6a28e,0xa96450,0x647d68,0xc4b28c,0x4e5866,0x8c6b7d,0xd3bb88];
const shoes=std(0x302a24),sole=std(0x625043),eyeMat=std(0x332721),white=std(0xe1d9c5);
const fabric=canvasTexture(96,96,(g,w,h)=>{g.fillStyle='#d0cfc7';g.fillRect(0,0,w,h);for(let y=0;y<h;y+=3){g.fillStyle=y%2?'#faf9ef35':'#322d2921';g.fillRect(0,y,w,1)}for(let x=0;x<w;x+=4){g.fillStyle='#827b7525';g.fillRect(x,0,1,h)}},true);
const clothMats=garments.map(c=>new THREE.MeshStandardMaterial({color:c,map:fabric,bumpMap:fabric,bumpScale:.012,roughness:1}));
const shadow=canvasTexture(64,64,(g,w,h)=>{const d=g.createRadialGradient(w/2,h/2,2,w/2,h/2,w*.48);d.addColorStop(0,'#342b247f');d.addColorStop(.55,'#342b2434');d.addColorStop(1,'#342b2400');g.fillStyle=d;g.fillRect(0,0,w,h)});
const shadowMat=new THREE.MeshBasicMaterial({map:shadow,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
function part(group,geo,mat,x,y,z,sx=1,sy=1,sz=1){let m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.receiveShadow=true;group.add(m);return m}
function ell(group,mat,x,y,z,sx,sy,sz){return part(group,sphere,mat,x,y,z,sx,sy,sz)}
function pivot(parent,x,y,z){const p=new THREE.Group();p.position.set(x,y,z);parent.add(p);return p}
export function makePedestrian(scene,i){
 const root=new THREE.Group(),body=pivot(root,0,0,0),skin=std(skinColors[i%skinColors.length]),hair=std(hairColors[i%hairColors.length]),cloth=clothMats[i%clothMats.length],lower=clothMats[(i%3===0?i+3:i)%clothMats.length];
 const long=i%5!==0, scarf=i%6===4, cap=i%7===2, beard=i%4===1&&!scarf;
 const h=.93+(i*13%19)*.009;body.scale.setScalar(h);
 const sh=part(root,new THREE.PlaneGeometry(1.05,.85),shadowMat,0,.018,0);sh.rotation.x=-Math.PI/2;
 const torso=part(body,long?kurtaGeo:shortGeo,cloth,0,long?.60:.72,0,1,1,.67);
 ell(body,cloth,0,1.18,0,.201,.11,.129); // natural shoulder silhouette
 part(body,new THREE.CylinderGeometry(.061,.068,.115,12),skin,0,1.277,0);
 // Central placket and collar, with contrasting seams.
 const collar=std(garments[i%garments.length]);part(body,cube,collar,0,1.184,-.118,.062,.22,.014);
 for(let j=0;j<3;j++)ell(body,white,0,1.25-j*.058,-.132,.007,.008,.004);
 const head=pivot(body,0,1.39,-.007);
 ell(head,skin,0,.025,0,.089,.131,.089);
 ell(head,skin,0,-.055,-.016,.071,.064,.071);
 ell(head,skin,0,.003,-.085,.022,.037,.026);
 for(let s of [-1,1]){
   ell(head,skin,s*.089,.005,0,.018,.037,.022);
   ell(head,white,s*.037,.035,-.079,.022,.012,.008);
   ell(head,eyeMat,s*.037,.035,-.086,.009,.010,.004);
   ell(head,hair,s*.036,.054,-.076,.024,.005,.006);
 }
 ell(head,std(0x694839),0,-.042,-.079,.029,.006,.005);
 if(beard)ell(head,hair,0,-.071,-.021,.072,.052,.062);
 if(scarf){
   const drape=clothMats[(i+5)%clothMats.length];
   ell(head,drape,0,.043,.022,.105,.145,.101);
   ell(head,skin,0,.009,-.061,.070,.102,.039);
   ell(body,drape,0,1.20,.022,.19,.14,.15);part(body,cube,drape,-.153,.96,.027,.10,.43,.17);
 }else if(cap){part(head,new THREE.CylinderGeometry(.098,.102,.083,16),white,0,.128,0);ell(head,hair,0,.062,.025,.096,.082,.084);}
 else ell(head,hair,0,.112,.016,.096,.064,.094);
 const arms=[],legs=[],knees=[],elbows=[];
 for(let s of [-1,1]){
   const a=pivot(body,s*.189,1.18,0);a.rotation.z=s*.10;
   part(a,sleeveGeo,cloth,0,-.102,0,1,1,1);
   const e=pivot(a,0,-.224,0);part(e,sleeveGeo,cloth,0,-.058,0,.78,.72,.78);ell(e,skin,0,-.24,-.002,.038,.069,.030);arms.push(a);elbows.push(e);
   const l=pivot(body,s*.087,.718,0);part(l,pantsGeo,lower,0,-.115,0,long?1:.78,.84,.82);
   const k=pivot(l,0,-.315,0);part(k,pantsGeo,lower,0,-.04,0,.76,.76,.72);ell(k,shoes,0,-.335,-.040,.069,.052,.125);ell(k,sole,0,-.361,-.044,.071,.021,.126);legs.push(l);knees.push(k);
 }
 if(i%7===3){let bag=part(body,cube,std(0x755337),.19,.78,.12,.18,.25,.13);let strap=part(body,cube,std(0x56402d),.10,1.03,.12,.032,.50,.025);strap.rotation.z=.3;}
 batchStaticMeshes(root);scene.add(root);return{mesh:root,body,arms,legs,knees,elbows,head,phase:i*2.31,pace:.80+(i%5)*.10,standing:i%7===0};
}
export function animatePedestrian(p,dt,walking){
 const speed=walking?p.pace:0;p.phase+=dt*(3.2+speed*1.55);let amp=walking?.46:.025;
 for(let j=0;j<2;j++){let w=Math.sin(p.phase+j*Math.PI);p.legs[j].rotation.x=w*amp;p.knees[j].rotation.x=walking?Math.max(0,-w)*.60:.035;p.arms[j].rotation.x=-w*amp*.64;p.elbows[j].rotation.x=-.12-Math.max(0,w)*amp*.35;}
 p.body.position.y=walking?.013*(1-Math.cos(p.phase*2)):0;p.body.rotation.z=Math.sin(p.phase)*amp*.043;p.head.rotation.y=Math.sin(p.phase*.21)*.16;
}
