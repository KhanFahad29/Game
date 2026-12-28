import * as THREE from './vendor/three.module.min.js';
import {applySurfaceMaps} from './environment-fx.js';
import {facadePlan,facadeBatches,buildFacade,facadeMaterials,loadFacadeDetails,addFacadeMeshes} from './facade-detail.js';
export async function readFootprints(){
 const r=await fetch('./world.dat');if(!r.ok)throw Error('Building footprint data is unavailable');
 if(typeof DecompressionStream==='undefined')throw Error('This browser cannot open the compressed city geometry. Update your browser.');
 return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function randFor(n){let s=(n>>>0)||1234;return()=>{s=(1664525*s+1013904223)>>>0;return s/4294967296}}
function texture(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d',{willReadFrequently:true}),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t}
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
const plainMats=Array.from({length:4},(_,i)=>new THREE.MeshStandardMaterial({map:texture(256,256,(g,w,h)=>{const r=randFor(737+i);g.fillStyle=['#b8ab99','#cfc6b5','#a58268','#c7c1b3'][i];g.fillRect(0,0,w,h);for(let j=0;j<8500;j++){g.fillStyle=r()>.5?'#32251b16':'#fff9e91b';g.fillRect(r()*w,r()*h,1+r()*6,1+r()*2)}if(i===2){g.strokeStyle='#66544348';g.lineWidth=1;for(let y=0;y<h;y+=14){g.beginPath();g.moveTo(0,y);g.lineTo(w,y);for(let x=(y/14%2)*23;x<w;x+=46){g.moveTo(x,y);g.lineTo(x,y+14)}g.stroke()}}}),roughness:.96,side:THREE.DoubleSide}));
const wallMats=Array.from({length:9},(_,i)=>new THREE.MeshStandardMaterial({map:wallTexture(i%5),roughness:.90,side:THREE.DoubleSide}));
// The source gives footprint shape; the facade atlas is a locally inspired illustration.
const streetMats=Array.from({length:6},(_,i)=>new THREE.MeshStandardMaterial({map:wallTexture(i<3?i:3+i%2),roughness:.92,side:THREE.DoubleSide}));
const detailMats=facadeMaterials();
let streetAtlasReady=false;
export async function loadFacadeAtlas(){
 const materials=(async()=>{try{
  const img=new Image();img.src='./assets/punjab-wall-materials.webp';await img.decode();
  const w=img.naturalWidth/2,h=img.naturalHeight/2;
  for(let i=0;i<4;i++){
   const t=texture(512,512,g=>g.drawImage(img,(i%2)*w+3,Math.floor(i/2)*h+3,w-6,h-6,0,0,512,512));
   const m=plainMats[i];m.map.dispose();m.map=t;m.bumpMap=t;m.bumpScale=i===2?.042:.026;m.needsUpdate=true;
  }
 }catch(e){console.warn('Wall material atlas unavailable; using procedural finish',e)}})();

 const streets=(async()=>{try{
  const img=new Image();img.src='./assets/punjab-street-facades.webp';await img.decode();
  const w=img.naturalWidth/3,h=img.naturalHeight/2;
  for(let i=0;i<6;i++){
   const t=texture(512,512,g=>g.drawImage(img,(i%3)*w+3,Math.floor(i/3)*h+3,w-6,h-6,0,0,512,512));t.anisotropy=8;
   const m=streetMats[i];m.map.dispose();m.map=t;m.bumpMap=t;m.bumpScale=.014;m.needsUpdate=true;
  }
  streetAtlasReady=true;
 }catch(e){console.warn('Additional facade atlas unavailable',e)}})();

 const atlas=[['./assets/punjab-facades.webp',[[0,0],[1,0],[1,1],[0,1],[0,1]]],['./assets/punjab-facades-2.webp',[[0,0],[1,0],[0,1],[1,1]]]];
 await Promise.all(atlas.map(async ([url,positions],atlasIdx)=>{try{
 const img=new Image();img.src=url;await img.decode();let w=img.naturalWidth/2,h=img.naturalHeight/2;
 for(let i=0;i<positions.length;i++){const [x,y]=positions[i],idx=atlasIdx?5+i:i;const t=texture(512,512,g=>g.drawImage(img,x*w,y*h,w,h,0,0,512,512));wallMats[idx].map.dispose();wallMats[idx].map=t;wallMats[idx].bumpMap=t;wallMats[idx].bumpScale=.025;wallMats[idx].color.set([0xf3ead9,0xd9c2b0,0xcad0ce,0xeadeca,0xe9d5c3,0xe9ebd9,0xe3d4b9,0xe4ddd0,0xe0d5bc][idx]);wallMats[idx].needsUpdate=true;}
 }catch(e){console.warn('Phototexture unavailable; using procedural facades.',e);}}));
 await Promise.all([streets,materials,loadFacadeDetails(detailMats)]);
 for(const m of [...wallMats,...streetMats])applySurfaceMaps(m,'facade');
 for(const m of plainMats)applySurfaceMaps(m,'wall');
 applySurfaceMaps(roofMat,'roof');
}
const roofTex=texture(128,128,(g,w,h)=>{let r=randFor(319);g.fillStyle='#aa9f8a';g.fillRect(0,0,w,h);for(let i=0;i<2500;i++){g.fillStyle=r()>.5?'#64605016':'#ffffff13';g.fillRect(r()*w,r()*h,r()*4+1,1+r()*2)}g.strokeStyle='#80776c66';g.strokeRect(1,1,w-2,h-2)});
const roofMat=new THREE.MeshStandardMaterial({map:roofTex,roughness:.95,side:THREE.DoubleSide});
const concrete=new THREE.MeshStandardMaterial({color:0xbdb69c,roughness:.95,side:THREE.DoubleSide});
const grassMap=texture(256,256,(g,w,h)=>{let r=randFor(542);g.fillStyle='#6b793e';g.fillRect(0,0,w,h);for(let i=0;i<14000;i++){let a=r(),v=Math.floor(59+85*a);g.fillStyle='rgba('+Math.floor(v*.82)+','+v+','+Math.floor(v*.45)+',.35)';g.fillRect(r()*w,r()*h,.6+r()*1.6,2+r()*3)}});const grassMat=new THREE.MeshStandardMaterial({map:grassMap,color:0xd8e2b6,roughness:1,side:THREE.DoubleSide});
const waterMat=new THREE.MeshStandardMaterial({color:0x608680,roughness:.42,metalness:.15,side:THREE.DoubleSide});
const gravelMat=new THREE.MeshBasicMaterial({color:0xb7a892,side:THREE.DoubleSide});
const steelMat=new THREE.MeshStandardMaterial({color:0x737572,metalness:.7,roughness:.47,side:THREE.DoubleSide});
const baseMat=new THREE.MeshStandardMaterial({color:0x928779,roughness:.97,side:THREE.DoubleSide});
const shadowMat=new THREE.MeshBasicMaterial({color:0x39362f,transparent:true,opacity:.26,depthWrite:false,side:THREE.DoubleSide});
const sunShadowMat=new THREE.MeshBasicMaterial({color:0x45464b,transparent:true,opacity:.28,depthWrite:false,side:THREE.DoubleSide,vertexColors:true});
const sunShadowDirection=new THREE.Vector2(.56/.67,.49/.67);
function frontStyle(style,h,variant){
 if(h<4.4&&style<3)return variant%2;
 if(h<8.5&&style<3)return 2;
 if(h>=4.4&&h<9.2&&style>=3)return 3+variant%3;
 return -1;
}
// A low-cost baked shadow from the wall silhouette gives depth even on software rendering.
function shadowStrip(v,colors,A,B,dx,dz,h){
 const pts=[[A[0],.139,A[1]],[B[0],.139,B[1]],[B[0]+dx*h,.139,B[1]+dz*h],[A[0]+dx*h,.139,A[1]+dz*h]];
 for(const i of [0,1,2,0,2,3]){v.push(...pts[i]);colors.push(1,1,1,i<2?.96:.55);}
}

const wallGeometry=(v,uv)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();g.computeBoundingSphere();return g};
function roofTriangles(poly){try{return THREE.ShapeUtils.triangulateShape(poly.map(p=>new THREE.Vector2(p[0],p[1])),[])}catch{return []}}
function surface(parent,poly,y,mat){
 if(poly.length<3)return;let v=[],uv=[];for(let tri of roofTriangles(poly))for(let i of tri){let [x,z]=poly[i];v.push(x,y,z);uv.push(x/7,z/7)}if(v.length){let m=new THREE.Mesh(wallGeometry(v,uv),mat);parent.add(m)}
}
function strip(v,uv,a,b,w,y){let dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1,nx=-dz/l*w,nz=dx/l*w;let p=[[a[0]+nx,a[1]+nz],[b[0]+nx,b[1]+nz],[b[0]-nx,b[1]-nz],[a[0]-nx,a[1]-nz]];for(let i of [0,1,2,0,2,3]){v.push(p[i][0],y,p[i][1]);uv.push(p[i][0]/5,p[i][1]/5)}}
function inside(x,z,poly){let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [a,b]=poly[i],[q,r]=poly[j];if((b>z)!=(r>z)&&x<(q-a)*(z-b)/(r-b)+a)c=!c}return c}
function nearestEdge(x,z,p){let n=null,d=Infinity;for(let i=0;i<p.length;i++){let a=p[i],b=p[(i+1)%p.length],dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz;if(l<.001)continue;let t=clamp(((x-a[0])*dx+(z-a[1])*dz)/l,0,1),xx=a[0]+dx*t,zz=a[1]+dz*t,dd=Math.hypot(x-xx,z-zz);if(dd<d){d=dd;n={x:xx,z:zz,dx,dz,l:Math.sqrt(l),d:dd}}}return n}
function markerTexture(name,cat){
 const c=document.createElement('canvas');c.width=512;c.height=144;const g=c.getContext('2d',{willReadFrequently:true});
 g.fillStyle='#1b3029ef';g.beginPath();g.roundRect(5,5,502,134,12);g.fill();g.strokeStyle='#e4c594';g.lineWidth=4;g.stroke();g.font='bold 40px Arial';g.fillStyle='#f2dfbb';g.textAlign='center';let title=name.length>30?name.slice(0,29)+'…':name;while(g.measureText(title).width>470&&title.length>6)title=title.slice(0,-2)+'…';g.fillText(title,256,60);g.font='23px Arial';g.fillStyle='#b5d2be';g.fillText(cat.toUpperCase(),256,105);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t
}
export function replacedFootprint(marks,x,z){
 const palace=marks[2],gate=marks[0];return (Math.abs(x-palace[1])<33&&Math.abs(z-palace[2])<17)||Math.hypot(x-gate[1],z-gate[2])<6.3;
}
export function buildWorldScene(scene,world,data,findRoad){
 const TILE=world.tile,Q=world.q,active=new Map(),queued=[],geoTiles=world.tiles,places=(data.places||[]).filter(p=>!data.isApprox?.(p)),plot=data.landuse||[],placeTiles=new Map();
 // Exact source outlines are retained except where the separately rendered landmark occupies them.
 function key(ix,iz){return ix+','+iz}
 for(const p of places){const k=key(Math.floor(p[1]/TILE),Math.floor(p[2]/TILE));if(!placeTiles.has(k))placeTiles.set(k,[]);placeTiles.get(k).push(p)}
 const parkGroup=new THREE.Group();scene.add(parkGroup);
 for(let [type,name,p] of plot){if(type==='park')surface(parkGroup,p,-.19,grassMat);else if(type==='water')surface(parkGroup,p,-.18,waterMat);else if(type==='commercial'||type==='education')surface(parkGroup,p,-.18,concrete)}
 let railV=[],railUV=[],steelV=[],steelUV=[];
 for(const p of data.railways||[])for(let i=1;i<p.length;i++){let a=p[i-1],b=p[i];strip(railV,railUV,a,b,1.6,-.12);for(let offset of [-.73,.73]){let dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1,nx=-dz/l*offset,nz=dx/l*offset;strip(steelV,steelUV,[a[0]+nx,a[1]+nz],[b[0]+nx,b[1]+nz],.065,.08)}}
 for(let [v,uv,mat] of [[railV,railUV,gravelMat],[steelV,steelUV,steelMat]])if(v.length)parkGroup.add(new THREE.Mesh(wallGeometry(v,uv),mat));
 const markerMaterials=new Map();let labels=false;let buildingNight=false;const signMats=new Set();
 const sharedMaterials=new Set([...wallMats,...plainMats,...streetMats,sunShadowMat,roofMat,concrete,grassMat,waterMat,gravelMat,steelMat,shadowMat,baseMat,...Object.values(detailMats)]);
 function releaseTile(t){const mats=new Set();scene.remove(t.group);t.group.traverse(o=>{if(o.isMesh){o.geometry.dispose();if(o.isInstancedMesh)o.dispose();let a=Array.isArray(o.material)?o.material:[o.material];for(let m of a)if(m&&!sharedMaterials.has(m))mats.add(m)}if(o.isSprite){const m=o.material,k=o.userData.place[0]+'|'+o.userData.place[3];m.userData.refs=(m.userData.refs||1)-1;if(m.userData.refs<=0){m.map?.dispose();m.dispose();markerMaterials.delete(k)}}});
 for(let m of mats){signMats.delete(m);m.map?.dispose();m.dispose()}
 }
 function decode(k,row){let [ix,iz]=k.split(',').map(Number),poly=[];for(let j=2;j<row.length;j+=2)poly.push([row[j]/Q,row[j+1]/Q]);return{h:row[0]/10,style:row[1],p:poly,ix,iz}}
 function chunk(k){
  if(active.has(k)||!geoTiles[k])return;let [ix,iz]=k.split(',').map(Number),x0=ix*TILE,z0=iz*TILE,group=new THREE.Group();group.position.set(x0,0,z0);scene.add(group);
  let walls=Array.from({length:19},()=>({v:[],uv:[],colors:[],seeds:[]})),rv=[],ru=[],shadowV=[],shadowUV=[],sunV=[],sunColors=[],boxes=[],footprints=[],parapetV=[],parapetUV=[],baseV=[],baseUV=[],capV=[],capUV=[],archV=[],archUV=[],details=facadeBatches();let detailedCount=0;
  for(let row of geoTiles[k]){
   let {p,h,style}=decode(k,row),cx=p.reduce((s,v)=>s+v[0],0)/p.length,cz=p.reduce((s,v)=>s+v[1],0)/p.length;
   if(replacedFootprint(data.landmarks,x0+cx,z0+cz))continue;
   const maxX=Math.max(...p.map(q=>q[0])),minX=Math.min(...p.map(q=>q[0])),maxZ=Math.max(...p.map(q=>q[1])),minZ=Math.min(...p.map(q=>q[1]));footprints.push({p,h,minX,maxX,minZ,maxZ});
   let variant=((Math.floor(cx*3)+Math.floor(cz*5)+ix*11+iz*7)&3),materialIndex=variant<2?(style>=3?(style===3?7:8):style===1?6:5):style;let floorH=style>=3?6.5:6.2;
   for(let i=0;i<p.length;i++){let A=p[i],B=p[(i+1)%p.length],len=Math.hypot(B[0]-A[0],B[1]-A[1]);if(len<.1)continue;
    // One coherent facade UV per wall; bricks and window patterns repeat at real-world scale.
    const mx=(A[0]+B[0])/2,mz=(A[1]+B[1])/2;let facing=findRoad(x0+mx,z0+mz,0);
    let nx=-(B[1]-A[1])/len,nz=(B[0]-A[0])/len;
    if(inside(mx+nx*.2,mz+nz*.2,p)){nx=-nx;nz=-nz}
    let front=facing&&facing.d<Math.min(16,facing.s.half+8.0)&&len>2.5&&((facing.x-x0-mx)*nx+(facing.z-z0-mz)*nz)>.3;
    const cell=front&&streetAtlasReady?frontStyle(style,h,variant):-1,photoreal=cell>=0;
    const clearance=front?facing.d-facing.s.half:0;
    const facade=front&&facing.s.kind>=2&&detailedCount<72?facadePlan(len,h,style,cx*17.31+cz*23.77+ix*53+iz*89+i*5.2,clearance):null;
    const plainIndex=style===1||style===3?2:variant===2?1:variant===3?3:0;
    let w=walls[facade?9+plainIndex:photoreal?13+cell:front?materialIndex:9+variant];
    // Whole storeys stay whole: no cropped doorways or vertically repeated balconies.
    const U=photoreal?Math.max(1,Math.round(len/(cell<2?4.9:7.4))):front?Math.max(.65,Math.round(len/8.5)):len/(variant===2?3.8:4.8);
    const V=photoreal?1:front?Math.max(1,Math.round(h/floorH)):h/(variant===2?3.8:4.8);
    if(nx*sunShadowDirection.x+nz*sunShadowDirection.y>.08)shadowStrip(sunV,sunColors,A,B,sunShadowDirection.x,sunShadowDirection.y,Math.min(h,18));

    let pts=[[A[0],-.25,A[1],0,0],[B[0],-.25,B[1],U,0],[B[0],h,B[1],U,V],[A[0],h,A[1],0,V]];
    if(facade){buildFacade(facade,A,B,nx,nz,w,details,.94+(variant-1.5)*.025);detailedCount++;}
    else for(let t of [0,1,2,0,2,3]){let q=pts[t];w.v.push(q[0],q[1],q[2]);w.uv.push(q[3],q[4]);const v=(.94+(variant-1.5)*.025)*(q[1]<1?.82:1);w.colors.push(v,v,v);w.seeds.push((Math.abs(Math.sin(cx*18.31+cz*71.43+ix*8.53+iz*4.39+i*2.7))*1000)%1)}
    if(len>1.5&&h>2.6){
     // Physical sills and roof coping yield a real silhouette and baked contact shadows even without GPU shadows.
     let off=.17,AA=[A[0]+nx*off,A[1]+nz*off],BB=[B[0]+nx*off,B[1]+nz*off];
     let tris=[0,1,2,0,2,3],plate=[[A[0],h+.24,A[1]],[B[0],h+.24,B[1]],[BB[0],h+.24,BB[1]],[AA[0],h+.24,AA[1]]];
     for(let q of tris){capV.push(...plate[q]);capUV.push(plate[q][0]/5,plate[q][2]/5)}
     let band=[[AA[0],h-.045,AA[1]],[BB[0],h-.045,BB[1]],[BB[0],h+.24,BB[1]],[AA[0],h+.24,AA[1]]];
     for(let q of tris){capV.push(...band[q]);capUV.push(q%2?len/5:0,q<2?0:.06)}
     // Lower plinth, actual curbside wall depth rather than a texture-only facade.
     const low=[[AA[0],.10,AA[1]],[BB[0],.10,BB[1]],[BB[0],.32,BB[1]],[AA[0],.32,AA[1]]];for(let q of tris){baseV.push(...low[q]);baseUV.push(q%2?len/5:0,q<2?0:.06)}
     // Narrow contact shadow beyond the foundation.
     let ss=[[A[0],.138,A[1]],[B[0],.138,B[1]],[B[0]+nx*.43,.138,B[1]+nz*.43],[A[0]+nx*.43,.138,A[1]+nz*.43]];for(let q of tris){shadowV.push(...ss[q]);shadowUV.push(0,0)}
     // Render actual wall ledges/cornices at the story break, aligning the 3D shape with the photograph.
     if(!facade&&photoreal&&cell>=2&&h>4.4&&facing.d>facing.s.half+.35){
      const y=h*.52,depth=cell===2?.38:.19;
      const a=[A[0]+nx*depth,A[1]+nz*depth],b=[B[0]+nx*depth,B[1]+nz*depth];
      for(const face of [[[A[0],y,A[1]],[B[0],y,B[1]],[b[0],y,b[1]],[a[0],y,a[1]]],[[a[0],y-.11,a[1]],[b[0],y-.11,b[1]],[b[0],y,b[1]],[a[0],y,a[1]]]]){
       for(let q of tris){capV.push(...face[q]);capUV.push(face[q][0]/3,face[q][2]/3);}
      }
     }
    }
    // Small masonry arch surrounds on selected heritage-district street edges.
    if(!facade&&front&&!photoreal&&style===1&&len>=3.2&&h>3.1&&facing.d>facing.s.half+.75&&Math.hypot(x0+cx-data.landmarks[0][1],z0+cz-data.landmarks[0][2])<430){
      let count=Math.min(3,Math.max(1,Math.floor(len/3.6))),bay=len/count,dx=(B[0]-A[0])/len,dz=(B[1]-A[1])/len;
      const point=(u,y,depth=.09)=>[A[0]+dx*u+nx*depth,y,A[1]+dz*u+nz*depth];
      const face=(a,b,c,d)=>{for(let p of [a,b,c,a,c,d]){archV.push(...p);archUV.push(p[0]/2+p[2]/2,p[1]/2)}};
      for(let j=0;j<count;j++){const mid=(j+.5)*bay,r=Math.min(.78,bay*.30),t=.15,y=1.95;
        for(let sign of [-1,1]){const u=mid+sign*r,v=u+sign*t;face(point(u,.35),point(v,.35),point(v,y),point(u,y))}
        for(let k=0;k<10;k++){const a=k*Math.PI/10,b=(k+1)*Math.PI/10;face(point(mid+Math.cos(a)*r,y+Math.sin(a)*r),point(mid+Math.cos(a)*(r+t),y+Math.sin(a)*(r+t)),point(mid+Math.cos(b)*(r+t),y+Math.sin(b)*(r+t)),point(mid+Math.cos(b)*r,y+Math.sin(b)*r))}
      }
    }
    if(h>3.4&&len>1.6){let p3=[[A[0],h,A[1]],[B[0],h,B[1]],[B[0],h+.28,B[1]],[A[0],h+.28,A[1]]];for(let t of [0,1,2,0,2,3]){parapetV.push(...p3[t]);parapetUV.push(t===0||t===3?0:len/4,t<2?0:.1)}}
   }
   for(let t of roofTriangles(p)){for(let i of t){let [x,z]=p[i];rv.push(x,h,z);ru.push(x/8,z/8);}}
   boxes.push({cx,cz,h,maxX,minX,maxZ,minZ,style,p});
  }
  for(let i=0;i<walls.length;i++){let w=walls[i];if(w.v.length){let geo=wallGeometry(w.v,w.uv);geo.setAttribute('color',new THREE.Float32BufferAttribute(w.colors,3));geo.setAttribute('facadeSeed',new THREE.Float32BufferAttribute(w.seeds,1));let mat=i<9?wallMats[i]:i<13?plainMats[i-9]:streetMats[i-13];mat.vertexColors=true;let m=new THREE.Mesh(geo,mat);m.receiveShadow=true;m.castShadow=true;group.add(m)}}
  addFacadeMeshes(group,details,detailMats);
  if(rv.length){let m=new THREE.Mesh(wallGeometry(rv,ru),roofMat);m.receiveShadow=true;m.castShadow=true;group.add(m)}
  if(parapetV.length){let m=new THREE.Mesh(wallGeometry(parapetV,parapetUV),concrete);m.receiveShadow=true;group.add(m)}
  if(capV.length){let m=new THREE.Mesh(wallGeometry(capV,capUV),concrete);m.receiveShadow=true;group.add(m)}
  if(archV.length){const m=new THREE.Mesh(wallGeometry(archV,archUV),concrete);m.receiveShadow=true;group.add(m)}
  if(baseV.length)group.add(new THREE.Mesh(wallGeometry(baseV,baseUV),baseMat));
  if(sunV.length){const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(sunV,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(sunColors,4));geo.computeBoundingSphere();const m=new THREE.Mesh(geo,sunShadowMat);m.renderOrder=1;group.add(m);}
  if(shadowV.length){const m=new THREE.Mesh(wallGeometry(shadowV,shadowUV),shadowMat);m.renderOrder=2;group.add(m);}
  // A few real-place plaques per local tile. Coordinates use the data source, not randomly assigned shop names.
  let local=(placeTiles.get(k)||[]).filter(p=>p[3]!=='Other').sort((a,b)=>(b[4]==='OSM')-(a[4]==='OSM')||b[5]-a[5]).slice(0,32);
  for(let p of local){
   let px=p[1]-x0,pz=p[2]-z0,nearest=null,d=Infinity;for(let b of boxes){if(inside(px,pz,b.p)){nearest=b;d=0;break}let dd=Math.hypot(px-b.cx,pz-b.cz);if(dd<d){d=dd;nearest=b}}
   let map=markerMaterials.get(p[0]+'|'+p[3]);if(!map){map=new THREE.SpriteMaterial({map:markerTexture(p[0],p[3]),transparent:true,depthTest:true});markerMaterials.set(p[0]+'|'+p[3],map)}
   map.userData.refs=(map.userData.refs||0)+1;const sprite=new THREE.Sprite(map);let hh=nearest&&d<16?nearest.h+2.0:4.8;sprite.position.set(px,hh,pz);sprite.scale.set(4.7,1.32,1);sprite.visible=false;sprite.userData.place=p;group.add(sprite)
  }
  // Shop awnings are explicitly modelled as illustrative street furniture in mapped retail clusters.
  let props=[];const rng=randFor((ix*83492791)^(iz*2971215073));
  for(let b of boxes){if(b.style<3||props.length>=35||rng()>.25)continue;let r=findRoad(x0+b.cx,z0+b.cz,0);if(!r||r.d>18)continue;let edge=nearestEdge(r.x-x0,r.z-z0,b.p);if(!edge||edge.d>11||edge.l<2.6)continue;let nx=(r.x-x0-edge.x),nz=(r.z-z0-edge.z),l=Math.hypot(nx,nz)||1;if(edge.d<r.s.half+.25)continue;props.push({x:edge.x+nx/l*.55,z:edge.z+nz/l*.55,a:Math.atan2(edge.dz,edge.dx),nx:nx/l,nz:nz/l,gap:edge.d-r.s.half,w:Math.min(5.7,edge.l*.67),color:rng()})}
  // Local shop furniture, weathered awnings, signs and crates. Only placed where a mapped
  // facade has clearance from a road; generic graphics are not assertions about the actual business.
  const awningColors=[0xb75a41,0x547865,0xa88e57,0x406b7d],mat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.85});
  if(props.length){let dummy=new THREE.Object3D(),awning=new THREE.InstancedMesh(new THREE.BoxGeometry(1,.10,1),mat,props.length),valance=new THREE.InstancedMesh(new THREE.BoxGeometry(1,.10,1),mat,props.length),support=new THREE.InstancedMesh(new THREE.CylinderGeometry(.038,.038,1,6),new THREE.MeshStandardMaterial({color:0x57574c,roughness:.87}),props.length*2);
   const signTypes=['جنرل سٹور','چائے','بازار','کپڑے','سبزی و پھل'],signs=[],crates=[],produce=[];
   props.forEach((b,i)=>{let depth=Math.min(1.6,Math.max(.42,b.gap-.20));let a=-b.a,color=new THREE.Color(awningColors[Math.floor(b.color*4)%4]);dummy.position.set(b.x,2.72,b.z);dummy.rotation.set(.10,a,0);dummy.scale.set(b.w,1,depth);dummy.updateMatrix();awning.setMatrixAt(i,dummy.matrix);awning.setColorAt(i,color);
    dummy.position.set(b.x+b.nx*depth*.43,2.61,b.z+b.nz*depth*.43);dummy.rotation.set(0,a,0);dummy.scale.set(b.w,.95,.14);dummy.updateMatrix();valance.setMatrixAt(i,dummy.matrix);valance.setColorAt(i,color);
    for(let side of [-1,1]){let j=i*2+(side===1?1:0);dummy.position.set(b.x+b.nx*depth*.43+Math.cos(b.a)*side*b.w*.44,1.38,b.z+b.nz*depth*.43+Math.sin(b.a)*side*b.w*.44);dummy.rotation.set(0,0,0);dummy.scale.set(1,2.60,1);dummy.updateMatrix();support.setMatrixAt(j,dummy.matrix);}
    if(b.gap>1.6&&i%3===0){let x=b.x+b.nx*.48,z=b.z+b.nz*.48;crates.push({x,z,y:.30,r:a,w:1.1,d:.48});crates.push({x:x+Math.cos(b.a)*.8,z:z+Math.sin(b.a)*.8,y:.30,r:a,w:.51,d:.48});for(let q=0;q<5;q++)for(let k=0;k<2;k++)produce.push({x:x+Math.cos(b.a)*(q*.18-.36)+b.nx*(k*.19-.09),z:z+Math.sin(b.a)*(q*.18-.36)+b.nz*(k*.19-.09),y:.63,c:(q+i)%3});}
    if(i%2===0)signs.push({x:b.x-b.nx*.31,z:b.z-b.nz*.31,r:Math.atan2(b.nx,b.nz),w:Math.min(3.9,b.w),color:i%5,t:signTypes[i%5]});
   });group.add(awning,valance,support);
   const signColors=['#27463b','#b05837','#e3c78b','#36546a','#a83b2f'];
   for(let j=0;j<signTypes.length;j++){let a=signs.filter(s=>s.color===j);if(!a.length)continue;
    const tex=texture(384,84,(g,w,h)=>{g.fillStyle=signColors[j];g.fillRect(0,0,w,h);g.strokeStyle='#d8ceac';g.lineWidth=3;g.strokeRect(4,4,w-8,h-8);g.fillStyle=j===2?'#493821':'#f0e6c8';g.textAlign='center';g.font='bold 39px Arial';g.fillText(signTypes[j],w/2,54);});
    let m=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,.55),new THREE.MeshStandardMaterial({map:tex,roughness:.76,side:THREE.DoubleSide,emissiveMap:tex,emissive:0xffd4a1,emissiveIntensity:buildingNight?.65:0}),a.length);signMats.add(m.material);
    a.forEach((b,i)=>{dummy.position.set(b.x,3.05,b.z);dummy.rotation.set(0,b.r,0);dummy.scale.set(b.w,1,1);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);});group.add(m);
   }
   if(crates.length){let m=new THREE.InstancedMesh(new THREE.BoxGeometry(1,.52,1),new THREE.MeshStandardMaterial({color:0x805d3d,roughness:.90}),crates.length);crates.forEach((b,i)=>{dummy.position.set(b.x,b.y,b.z);dummy.rotation.set(0,b.r,0);dummy.scale.set(b.w,1,b.d);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);});group.add(m);}
   if(produce.length){let m=new THREE.InstancedMesh(new THREE.SphereGeometry(.087,6,5),mat,produce.length),cols=[0xb4b74c,0xcc8b36,0xa1442e];produce.forEach((b,i)=>{dummy.position.set(b.x,b.y,b.z);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);m.setColorAt(i,new THREE.Color(cols[b.c]));});group.add(m);}
  }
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
   for(let [kk,t] of active){if(Math.abs(t.ix-ix)>radius+1||Math.abs(t.iz-iz)>radius+1){releaseTile(t);active.delete(kk)}}
  }
  if(queued.length&&(force||++ticks%4===0))chunk(queued.shift());
  let nearby=[];for(let t of active.values())for(let o of t.group.children){if(o.isMesh&&o.receiveShadow){o.castShadow=Math.abs(t.ix-ix)<=1&&Math.abs(t.iz-iz)<=1}if(o.isSprite){let p=o.userData.place;o.visible=false;let d=Math.hypot(p[1]-x,p[2]-z);if(labels&&d<34)nearby.push({o,d,p})}}
  nearby.sort((a,b)=>a.d-b.d);let chosen=[];for(let n of nearby){if(chosen.length>=3)break;if(chosen.some(m=>Math.hypot(n.p[1]-m.p[1],n.p[2]-m.p[2])<8))continue;n.o.visible=true;chosen.push(n)}
 }
 function collision(x,z){let ix=Math.floor(x/TILE),iz=Math.floor(z/TILE);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){let t=active.get(key(ix+a,iz+b));if(!t)continue;let xx=x-t.ix*TILE,zz=z-t.iz*TILE;for(let f of t.footprints){if(xx<f.minX-.45||xx>f.maxX+.45||zz<f.minZ-.45||zz>f.maxZ+.45)continue;if(inside(xx,zz,f.p))return true;let edge=nearestEdge(xx,zz,f.p);if(edge&&edge.d<.42)return true}}return false}
 function staticCollision(x,z){
 let ix=Math.floor(x/TILE),iz=Math.floor(z/TILE);
 for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){let keyStr=key(ix+a,iz+b),rows=geoTiles[keyStr];if(!rows)continue;let xx=(x-(ix+a)*TILE)*Q,zz=(z-(iz+b)*TILE)*Q;
 for(let row of rows){let minx=Infinity,minz=Infinity,maxx=-Infinity,maxz=-Infinity;for(let j=2;j<row.length;j+=2){minx=Math.min(minx,row[j]);maxx=Math.max(maxx,row[j]);minz=Math.min(minz,row[j+1]);maxz=Math.max(maxz,row[j+1]);}if(xx<minx-2||xx>maxx+2||zz<minz-2||zz>maxz+2)continue;let p=[];for(let j=2;j<row.length;j+=2)p.push([row[j],row[j+1]]);if(inside(xx,zz,p))return true;}
 }return false;
 }
 function drawMap(g,bx,bz,region=null){
  for(let [type,_,p] of plot){g.fillStyle=type==='park'?'#41634e':type==='water'?'#416d7b':type==='commercial'?'#685747':'#435c52';g.beginPath();p.forEach(([x,z],i)=>i?g.lineTo(bx(x),bz(z)):g.moveTo(bx(x),bz(z)));g.closePath();g.fill()}
  g.fillStyle='#97aca083';for(let [k,arr] of Object.entries(geoTiles)){let [ix,iz]=k.split(',').map(Number),x0=ix*TILE,z0=iz*TILE;if(region&&(x0>region.maxX+TILE||x0+TILE<region.minX-TILE||z0>region.maxZ+TILE||z0+TILE<region.minZ-TILE))continue;g.beginPath();for(let row of arr){for(let i=2;i<row.length;i+=2){let x=bx(x0+row[i]/Q),z=bz(z0+row[i+1]/Q);i===2?g.moveTo(x,z):g.lineTo(x,z)}g.closePath()}g.fill()}
  g.strokeStyle='#d0b48f';g.lineWidth=1;for(let p of data.railways||[]){g.beginPath();p.forEach(([x,z],i)=>i?g.lineTo(bx(x),bz(z)):g.moveTo(bx(x),bz(z)));g.stroke()}
 }
 return{update,collision,staticCollision,drawMap,count:world.count,setLabels(v){labels=v;},setLighting(mode,raining,gpu){buildingNight=mode===2;detailMats.lit.emissiveIntensity=buildingNight?1.35:0;for(const m of [...wallMats,...streetMats])m.emissiveIntensity=buildingNight?.38:0;for(const m of signMats)m.emissiveIntensity=buildingNight?.65:0;sunShadowMat.opacity=mode===2?0:raining?.035:gpu?.075:mode===1?.17:.28;shadowMat.opacity=mode===2?.12:raining?.16:.25;},setQuality(low){radius=low?1:2;lastKey='';if(low){for(let [kk,t] of active){releaseTile(t);active.delete(kk)}}}};
}
