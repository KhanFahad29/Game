import * as THREE from './vendor/three.module.min.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const hash=n=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v)};

export function facadePlan(length,height,style,seed,clearance){
 if(length<3.6||length>29||height<2.65||height>16||clearance<.24)return null;
 const floors=clamp(Math.round(height/3.25),1,4),floorH=height/floors;
 const commercial=style>=3,heritage=style===1||style===3;
 const bays=clamp(Math.round(length/(commercial?3.5:3.2)),1,7),bayW=length/bays,rows=[];
 for(let row=0;row<floors;row++){
  const y=row*floorH,openings=[];
  for(let i=0;i<bays;i++){
   const r=hash(seed+row*97+i*17),mid=(i+.5)*bayW;
   const entry=row===0&&(commercial||i===Math.floor(bays/2));
   const kind=entry?(commercial?(r<.68?'shutter':'shop'):'door'):'window';
   const w=Math.min(bayW-.48,entry?(commercial?bayW*.83:1.78):Math.min(commercial?2.10:1.65,bayW*(commercial?.70:.62)));
   const lo=entry?.18:y+Math.min(.88,floorH*.28),hi=entry?Math.min(y+floorH-.48,2.72):Math.min(y+floorH-.39,lo+1.46);
   if(hi-lo<.75||w<.72)continue;
   const balcony=row>0&&r<.42&&clearance>.85&&bayW>2.6;
   openings.push({a:mid-w/2,b:mid+w/2,lo,hi,kind,lit:hash(seed+row*113+i*19)>.63,balcony,heritage});
  }
  rows.push({bottom:y,top:y+floorH,openings});
 }
 return {length,height,rows,floors,commercial,heritage,seed,clearance,bayW,balconyDepth:Math.min(.58,clearance-.33)};
}

const batch=()=>({v:[],uv:[]});
export const facadeBatches=()=>Object.fromEntries(['trim','dark','glass','lit','door','shutter','shop','rail','ac','band','sign0','sign1','sign2','sign3'].map(k=>[k,batch()]));
function rect(out,a,b,c,d,uv=[[0,0],[1,0],[1,1],[0,1]]){
 const pts=[a,b,c,d];for(const i of [0,1,2,0,2,3]){out.v.push(...pts[i]);out.uv.push(...uv[i])}
}
export function buildFacade(plan,A,B,nx,nz,wall,details,shade=1){
 const dx=(B[0]-A[0])/plan.length,dz=(B[1]-A[1])/plan.length;
 const p=(u,y,d=0)=>[A[0]+dx*u+nx*d,y,A[1]+dz*u+nz*d];
 function face(out,a,b,y0,y1,depth=0,tile=0){
  if(b-a<.001||y1-y0<.001)return;
  const uv=tile?[[a/tile,y0/tile],[b/tile,y0/tile],[b/tile,y1/tile],[a/tile,y1/tile]]:undefined;
  const before=out.v.length;rect(out,p(a,y0,depth),p(b,y0,depth),p(b,y1,depth),p(a,y1,depth),uv);
  if(out===wall)for(let i=before;i<out.v.length;i+=3){const c=shade*(out.v[i+1]<.9?.80:1);wall.colors.push(c,c,c);wall.seeds.push(0)}
 }
 function box(out,a,b,y0,y1,d0,d1){
  if(b<=a||y1<=y0||d1<=d0)return;
  face(out,a,b,y0,y1,d1);face(out,a,b,y0,y1,d0);
  rect(out,p(a,y0,d0),p(a,y0,d1),p(a,y1,d1),p(a,y1,d0));
  rect(out,p(b,y0,d1),p(b,y0,d0),p(b,y1,d0),p(b,y1,d1));
  rect(out,p(a,y1,d0),p(b,y1,d0),p(b,y1,d1),p(a,y1,d1));
  rect(out,p(a,y0,d1),p(b,y0,d1),p(b,y0,d0),p(a,y0,d0));
 }
 face(wall,0,plan.length,-.25,0,0,1.75);
 const old=plan.heritage,band=details.band;
 // Architectural relief: story cornices, plinths and continuous parapet caps.
 box(details.trim,0,plan.length,.02,.21,0,.10);
 for(let r=1;r<=plan.floors;r++){
  const y=plan.height*r/plan.floors;
  box(band,0,plan.length,y-.19,y-.065,0,.10);
  box(details.trim,0,plan.length,y-.065,y+.035,0,.16);
  if(old)box(details.trim,0,plan.length,y-.26,y-.22,0,.09);
 }
 // Slim masonry pilasters visually separate individual shops and residential bays.
 for(let u=plan.bayW;u<plan.length-.3;u+=plan.bayW){
   const w=old?.18:.12;
   box(band,u-w/2,u+w/2,.23,plan.height-.22,0,.075);
 }

 for(const row of plan.rows){
  let cursor=0;
  for(const o of row.openings){
   const {a,b,lo,hi,kind}=o,r=o.heritage?.10:.075;
   face(wall,cursor,a,row.bottom,row.top,0,1.75);
   face(wall,a,b,row.bottom,lo,0,1.75);face(wall,a,b,hi,row.top,0,1.75);cursor=b;
   const recess=-.12;
   // Side and head reveals lead to the inset window/door surface.
   rect(details.dark,p(a,lo,0),p(a,lo,recess),p(a,hi,recess),p(a,hi,0));
   rect(details.dark,p(b,lo,recess),p(b,lo,0),p(b,hi,0),p(b,hi,recess));
   rect(details.dark,p(a,hi,recess),p(b,hi,recess),p(b,hi,0),p(a,hi,0));
   rect(details.dark,p(a,lo,0),p(b,lo,0),p(b,lo,recess),p(a,lo,recess));
   const panel=kind==='window'?(o.lit?'lit':'glass'):kind;
   face(details[panel],a,b,lo,hi,recess+.006);
   const metal=kind==='window'||kind==='shop'?details.rail:details.trim;
   box(details.trim,a-r,a,lo-r,hi+r,-.02,.055);box(details.trim,b,b+r,lo-r,hi+r,-.02,.055);
   box(details.trim,a-r,b+r,hi,hi+r,-.03,.11);box(details.trim,a-r-.025,b+r+.025,lo-r,lo,-.025,.13);
   if(kind==='window'||kind==='shop'){
    const mid=(a+b)/2;box(metal,mid-.024,mid+.024,lo,hi,recess,.008);
    box(metal,a,b,(lo+hi)/2-.023,(lo+hi)/2+.023,recess,.008);
    if(kind==='window'&&o.heritage){for(let j=1;j<5;j++){const u=a+(b-a)*j/5;box(details.rail,u-.011,u+.011,lo,hi,-.035,.018)}}
   }else if(kind==='door'){const mid=(a+b)/2;box(details.dark,mid-.014,mid+.014,lo+.03,hi-.03,recess+.01,-.025);box(details.rail,mid+.06,mid+.13,lo+.91,lo+1.03,-.06,.015)}
   if(row.bottom===0&&plan.commercial&&(kind==='shutter'||kind==='shop')&&row.top-hi>.26){
    const sign=details['sign'+Math.floor(hash(plan.seed+a*5.3)*4)],sy=Math.min(row.top-.22,hi+.33),sw=(b-a)*.92;
    if(sy-hi>.12){box(details.dark,(a+b-sw)/2,(a+b+sw)/2,sy-.125,sy+.125,.005,.083);face(sign,(a+b-sw)/2,(a+b+sw)/2,sy-.12,sy+.12,.089);}
    if(plan.clearance>.78&&hash(plan.seed+a*3.1)>.55){
      const dep=Math.min(.54,plan.clearance-.25);
      box(details.trim,a-.07,b+.07,hi+.025,hi+.095,0,dep);
      box(band,a-.07,b+.07,hi-.035,hi+.025,dep-.035,dep);
    }
   }
   if(row.bottom>0&&kind==='window'&&plan.clearance>.42&&hash(plan.seed+a*4.1+lo*2.9)>.80){
    const u=a-.30,y=lo+.12;if(u>=0){box(details.ac,u,a-.07,y,y+.36,0,.24);face(details.rail,u+.025,a-.095,y+.06,y+.29,.245);}
   }
   if(o.balcony){
    const dep=plan.balconyDepth,ba=a-.19,bb=b+.19,base=lo-.13;
    box(details.trim,ba,bb,base-.11,base,0,dep);
    box(details.rail,ba,bb,base+.62,base+.66,dep-.045,dep);
    for(let j=0,n=Math.ceil((bb-ba)/.22);j<=n;j++){const u=ba+(bb-ba)*j/n;box(details.rail,u-.015,u+.015,base,base+.63,dep-.045,dep-.005)}
    box(details.rail,ba,ba+.04,base,base+.63,.03,dep);box(details.rail,bb-.04,bb,base,base+.63,.03,dep);
   }
  }
  face(wall,cursor,plan.length,row.bottom,row.top,0,1.75);
 }
}

function crop(img,x,y,w,h){
 const c=document.createElement('canvas');c.width=256;c.height=256;const g=c.getContext('2d');
 g.drawImage(img,x*img.naturalWidth,y*img.naturalHeight,w*img.naturalWidth,h*img.naturalHeight,0,0,256,256);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;
}
export function facadeMaterials(){
 const mat=(color,roughness=.85,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness,side:THREE.DoubleSide});
 return {trim:mat(0xbfb19a),dark:mat(0x3b3530),glass:mat(0x3d5158,.23,.19),lit:mat(0x46595c,.26,.16),door:mat(0x857264,.77,.12),shutter:mat(0x777d77,.67,.30),shop:mat(0x3e4b49,.31,.10),rail:mat(0x514c45,.46,.38),ac:mat(0xcac7b7),band:mat(0x9e8f79),sign0:mat(0xdcd0b7),sign1:mat(0xffffff),sign2:mat(0xe1d9ba),sign3:mat(0xd4dfd0)};
}
export async function loadFacadeDetails(mats){
 try{const img=new Image();img.src='./assets/punjab-street-facades.webp';await img.decode();
  mats.door.map=crop(img,.049,.192,.108,.282);mats.door.color.set(0xc9b9af);
  mats.shutter.map=crop(img,.695,.833,.076,.151);mats.shutter.color.set(0xccccbd);
  mats.shop.map=crop(img,.415,.831,.085,.155);mats.shop.color.set(0xb9bebb);
  for(const k of ['door','shutter','shop'])mats[k].needsUpdate=true;
 }catch(e){console.warn('Facade panels fallback',e)}
 try{
  const img=new Image();img.src='./assets/punjab-wall-materials.webp';await img.decode();mats.trim.map=crop(img,.52,.02,.46,.46);mats.band.map=crop(img,.52,.52,.46,.46);mats.trim.needsUpdate=mats.band.needsUpdate=true;
 }catch{}
 const signs=[['جنرل سٹور','GENERAL STORE','#406457'],['چائے','TEA SHOP','#904b35'],['کپڑے','CLOTH HOUSE','#3c5364'],['بازار','MARKET','#b18a47']];
 for(let i=0;i<signs.length;i++){const c=document.createElement('canvas');c.width=512;c.height=96;const g=c.getContext('2d');const [ur,en,bg]=signs[i];g.fillStyle=bg;g.fillRect(0,0,512,96);g.strokeStyle='#d5c7aa';g.lineWidth=2;g.strokeRect(6,6,500,84);g.fillStyle='#f4ead5';g.textAlign='center';g.font='bold 39px Arial';g.fillText(ur,256,44);g.font='bold 20px Arial';g.fillText(en,256,76);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;mats['sign'+i].map=t;mats['sign'+i].needsUpdate=true;}
 mats.lit.emissive.set(0xffc787);mats.lit.emissiveIntensity=0;
}
export function addFacadeMeshes(group,batches,materials){
 for(const [name,out] of Object.entries(batches)){
  if(!out.v.length)continue;
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(out.v,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(out.uv,2));geo.computeVertexNormals();geo.computeBoundingSphere();
  const mesh=new THREE.Mesh(geo,materials[name]);mesh.receiveShadow=true;mesh.castShadow=name==='trim'||name==='band';group.add(mesh);
 }
}
