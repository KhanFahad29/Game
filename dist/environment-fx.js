import * as THREE from './vendor/three.module.min.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function surfacePixels(rgba,w,h,kind='wall'){
 const orm=new Uint8Array(w*h*4),normal=new Uint8Array(w*h*4),emissive=new Uint8Array(w*h*4),luma=new Float32Array(w*h);
 for(let i=0;i<luma.length;i++){let j=i*4;luma[i]=(.2126*rgba[j]+.7152*rgba[j+1]+.0722*rgba[j+2])/255;}
 const sample=(x,y)=>luma[((y+h)%h)*w+(x+w)%w];
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,j=i*4,v=luma[i],dx=sample(x+1,y)-sample(x-1,y),dy=sample(x,y+1)-sample(x,y-1),strength=kind==='road'?1.3:1.6;
  const a=-dx*strength,b=dy*strength,len=Math.hypot(a,b,1);normal[j]=Math.round((a/len*.5+.5)*255);normal[j+1]=Math.round((b/len*.5+.5)*255);normal[j+2]=Math.round((1/len*.5+.5)*255);normal[j+3]=255;
  let r=rgba[j],g=rgba[j+1],bl=rgba[j+2],window=kind==='facade'&&v>.055&&v<.47&&bl>r*.91&&g>r*.93&&Math.max(r,g,bl)-Math.min(r,g,bl)<80;
  orm[j]=Math.round(clamp(.80+v*.25,0,1)*255);orm[j+1]=Math.round((window?.24:kind==='road'?.86:kind==='roof'?.87:.76+v*.12)*255);orm[j+2]=0;orm[j+3]=255;
  emissive[j]=emissive[j+1]=emissive[j+2]=window?Math.round(clamp((.49-v)*4,0,1)*230):0;emissive[j+3]=255;
 }
 return{orm,normal,emissive};
}
function pixelsTexture(data,w,h){
 const t=new THREE.DataTexture(data,w,h,THREE.RGBAFormat,THREE.UnsignedByteType);
 t.colorSpace=THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.flipY=true;t.anisotropy=4;t.needsUpdate=true;return t;
}
export function applySurfaceMaps(mat,kind){
 if(!mat.map?.image)return;
 const size=256,c=document.createElement('canvas');c.width=c.height=size;
 const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(mat.map.image,0,0,size,size);
 const maps=surfacePixels(g.getImageData(0,0,size,size).data,size,size,kind);
 const normal=pixelsTexture(maps.normal,size,size),orm=pixelsTexture(maps.orm,size,size);
 mat.bumpMap=null;mat.normalMap=normal;mat.normalScale.set(kind==='road'?.42:.30,kind==='road'?.42:.30);
 mat.roughnessMap=orm;mat.aoMap=orm;mat.aoMapIntensity=.32;mat.metalnessMap=orm;mat.metalness=0;
 if(kind==='facade'){
   mat.emissiveMap=pixelsTexture(maps.emissive,size,size);mat.emissive.set('#ffca84');mat.emissiveIntensity=0;
   mat.onBeforeCompile=shader=>{
     shader.vertexShader='attribute float facadeSeed; varying float vFacadeSeed;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFacadeSeed=facadeSeed;');
     shader.fragmentShader='varying float vFacadeSeed;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nfloat windowSeed=fract(sin(vFacadeSeed*913.71+dot(floor(vEmissiveMapUv*vec2(2.,2.)),vec2(12.9898,78.233)))*43758.5453); totalEmissiveRadiance*=smoothstep(.51,.61,windowSeed);');
   };
   mat.customProgramCacheKey=()=> 'facade-lit-v1';
 }
 mat.needsUpdate=true;
}
export function nightRadiance(w=512,h=256){
 const values=new Float32Array(w*h*4),moon=new THREE.Vector3(.23,.74,-.63).normalize();
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const phi=(x+.5)/w*Math.PI*2,theta=(y+.5)/h*Math.PI,dy=Math.cos(theta),dx=-Math.sin(theta)*Math.cos(phi),dz=Math.sin(theta)*Math.sin(phi);
  const horizon=Math.exp(-Math.abs(dy)*7),dot=Math.max(0,dx*moon.x+dy*moon.y+dz*moon.z);
  const halo=Math.pow(dot,210)*.19,disc=Math.pow(dot,8000)*24, ground=dy<0?.014:0,j=(y*w+x)*4;
  values[j]=.012+horizon*.030+halo*.56+disc*.70+ground;
  values[j+1]=.020+horizon*.028+halo*.75+disc*.82+ground;
  values[j+2]=.046+horizon*.030+halo+disc+ground;values[j+3]=1;
 }
 return values;
}
export function createNightEnvironment(pmrem){
 const w=512,h=256,tex=new THREE.DataTexture(nightRadiance(w,h),w,h,THREE.RGBAFormat,THREE.FloatType);
 tex.colorSpace=THREE.LinearSRGBColorSpace;tex.mapping=THREE.EquirectangularReflectionMapping;tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearFilter;tex.needsUpdate=true;tex.flipY=true;
 try{return pmrem.fromEquirectangular(tex)}finally{tex.dispose()}
}

export function createBeam(scene,color,length=15,radius=3.5){
 const geo=new THREE.ConeGeometry(radius,length,20,1,true);geo.translate(0,-length/2,0);
 const uniforms={tint:{value:new THREE.Color(color)},power:{value:0},length:{value:length}};
 const material=new THREE.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
 vertexShader:`varying vec3 vP;varying vec3 vN;varying vec3 vV;
 void main(){vP=position;vec4 p=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-p.xyz);gl_Position=projectionMatrix*p;}`,
 fragmentShader:`uniform vec3 tint;uniform float length,power;varying vec3 vP,vN,vV;
 void main(){float t=clamp(-vP.y/length,0.,1.);float facing=abs(dot(normalize(vN),normalize(vV)));float a=smoothstep(.0,.36,facing)*smoothstep(.01,.13,t)*(1.-smoothstep(.40,1.,t));gl_FragColor=vec4(tint,a*power);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 const m=new THREE.Mesh(geo,material);m.visible=false;scene.add(m);
 const up=new THREE.Vector3(0,1,0),axis=new THREE.Vector3();
 return {set(from,to,intensity){m.visible=intensity>0;if(!m.visible)return;axis.subVectors(from,to).normalize();m.position.copy(from);m.quaternion.setFromUnitVectors(up,axis);uniforms.power.value=intensity;},hide(){m.visible=false}};
}
export function createAmbientParticles(scene){
 const N=280,positions=new Float32Array(N*3),seed=new Float32Array(N);
 let state=991;const r=()=>((state=(1664525*state+1013904223)>>>0)/4294967296);
 for(let i=0;i<N;i++){positions[i*3]=r()*2-1;positions[i*3+1]=r();positions[i*3+2]=r()*2-1;seed[i]=r();}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(positions,3));g.setAttribute('seed',new THREE.BufferAttribute(seed,1));
 const u={anchor:{value:new THREE.Vector3()},clock:{value:0},strength:{value:0},tint:{value:new THREE.Color()},scale:{value:1}};
 const mat=new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,
 vertexShader:`attribute float seed;uniform vec3 anchor;uniform float clock,scale;varying float a;
 void main(){vec2 q=fract(position.xz*.5+.5+vec2(clock*.010,clock*.006)+vec2(seed*.07,seed*.05))*2.-1.;vec3 p=anchor+vec3(q.x*45.,.3+position.y*4.5+sin(clock*.26+seed*19.)*.35,q.y*45.);vec4 v=viewMatrix*vec4(p,1.);float d=length(v.xyz);a=(1.-smoothstep(30.,54.,d))*(.45+.55*sin(seed*30.+clock*.6)*sin(seed*30.+clock*.6));gl_Position=projectionMatrix*v;gl_PointSize=clamp((6.+28.*seed)*scale/max(-v.z,1.),1.,9.);}`,
 fragmentShader:`uniform float strength;uniform vec3 tint;varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(tint,(1.-smoothstep(.08,1.,r))*a*strength);
 #include <colorspace_fragment>
 }`});
 const m=new THREE.Points(g,mat);m.frustumCulled=false;scene.add(m);
 return {update(x,z,dt,mist,rain,night,low){m.visible=!rain&&(mist||!night);if(!m.visible)return;u.clock.value+=dt;u.anchor.value.set(x,0,z);u.strength.value=mist?.16:.10;u.scale.value=mist?2.1:.8;u.tint.value.set(mist?'#c0ced3':'#c2ab83');g.setDrawRange(0,low?90:N);}};
}

export function chooseHeroPatches(marks,segments){
 const result=[];
 for(const mark of marks.slice(0,3)){
   let best=null;
   for(const s of segments){
    if(s.kind<2||s.len<13)continue;
    const t=clamp((mark[1]-s.ax)*s.dx+(mark[2]-s.az)*s.dz,6,s.len-6),x=s.ax+s.dx*t,z=s.az+s.dz*t,d=Math.hypot(mark[1]-x,mark[2]-z);
    if(d<85&&(!best||d<best.d))best={x:x-s.dz*s.half*.40,z:z+s.dx*s.half*.40,dx:s.dx,dz:s.dz,w:Math.min(1.6,s.half*.7),length:Math.min(5.5,s.len*.4),d,name:mark[0]};
   }
   if(best)result.push(best);
 }
 return result;
}
export function createHeroPuddle(renderer,scene,patches){
 const y=.114,geo=new THREE.PlaneGeometry(1,1),camera=new THREE.PerspectiveCamera(),projection=new THREE.Matrix4(),bias=new THREE.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
 const mat=new THREE.ShaderMaterial({uniforms:{reflection:{value:null},texMatrix:{value:projection},eye:{value:new THREE.Vector3()},clock:{value:0}},transparent:true,depthWrite:false,side:THREE.DoubleSide,
 vertexShader:`uniform mat4 texMatrix;varying vec4 coord;varying vec2 q;varying vec3 wp;
 void main(){vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;coord=texMatrix*p;q=uv;gl_Position=projectionMatrix*viewMatrix*p;}`,
 fragmentShader:`uniform sampler2D reflection;uniform vec3 eye;uniform float clock;varying vec4 coord;varying vec2 q;varying vec3 wp;
 void main(){vec2 v=coord.xy/coord.w;vec2 p=(q-.5)*2.;float mask=1.-smoothstep(.58,1.,length(p*vec2(1.,.91))+.065*sin(p.y*17.)+.035*sin(p.x*27.));float fresnel=pow(1.-abs(normalize(eye-wp).y),2.);v+=vec2(sin(p.y*22.+clock*2.),cos(p.x*17.+clock*1.7))*.001;vec3 col=texture2D(reflection,clamp(v,.005,.995)).rgb;gl_FragColor=vec4(col*.74,mask*(.22+.50*fresnel));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 const mesh=new THREE.Mesh(geo,mat);mesh.visible=false;mesh.renderOrder=2;scene.add(mesh);
 let target=null,active=null,timer=0,clock=0;
 const direction=new THREE.Vector3(),look=new THREE.Vector3(),up=new THREE.Vector3(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),-y),clip=new THREE.Vector4(),q=new THREE.Vector4();
 function hide(){mesh.visible=false;active=null;}
 return {update(main,x,z,rain,quality,dt){
  if(!rain||quality!=='cinematic'){hide();return;}
  let p=null,best=52;for(const a of patches){let d=Math.hypot(a.x-x,a.z-z);if(d<best){best=d;p=a}}
  if(!p){hide();return;}
  if(!target){target=new THREE.WebGLRenderTarget(384,256,{type:THREE.HalfFloatType,depthBuffer:true});mat.uniforms.reflection.value=target.texture;}
  if(active!==p){active=p;timer=1;mesh.position.set(p.x,y,p.z);mesh.rotation.set(-Math.PI/2,0,Math.atan2(-p.dx,-p.dz),'XYZ');mesh.scale.set(p.w,p.length,1);mesh.updateMatrixWorld();}
  mat.uniforms.eye.value.copy(main.position);clock+=dt;mat.uniforms.clock.value=clock;mesh.visible=true;timer+=dt;if(timer<.14)return;timer=0;
  main.updateMatrixWorld();main.getWorldDirection(direction);direction.y*=-1;camera.position.copy(main.position);camera.position.y=2*y-main.position.y;
  up.set(0,1,0).applyQuaternion(main.quaternion);up.y*=-1;camera.up.copy(up);camera.lookAt(look.copy(camera.position).add(direction));camera.near=main.near;camera.far=main.far;camera.projectionMatrix.copy(main.projectionMatrix);camera.updateMatrixWorld();
  projection.multiplyMatrices(bias,camera.projectionMatrix).multiply(camera.matrixWorldInverse);
  const cp=plane.clone().applyMatrix4(camera.matrixWorldInverse);clip.set(cp.normal.x,cp.normal.y,cp.normal.z,cp.constant);const m=camera.projectionMatrix.elements;
  q.set((Math.sign(clip.x)+m[8])/m[0],(Math.sign(clip.y)+m[9])/m[5],-1,(1+m[10])/m[14]);
  const dot=clip.dot(q);if(Math.abs(dot)<.0001){mesh.visible=false;return;}clip.multiplyScalar(2/dot);m[2]=clip.x;m[6]=clip.y;m[10]=clip.z+1-.003;m[14]=clip.w;
  const old=renderer.getRenderTarget(),shadow=renderer.shadowMap.autoUpdate,update=renderer.shadowMap.needsUpdate;
  mesh.visible=false;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;
  try{renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,camera);}
  finally{renderer.setRenderTarget(old);renderer.shadowMap.autoUpdate=shadow;renderer.shadowMap.needsUpdate=update;mesh.visible=true;}
 }};
}
