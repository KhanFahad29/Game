import * as THREE from './vendor/three.module.min.js';
import {batchStaticMeshes} from './mesh-batch.js';
import {createNightEnvironment} from './environment-fx.js';

const TAU=Math.PI*2,clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
export function canvasTexture(w,h,paint,repeat=false){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  paint(canvas.getContext('2d',{willReadFrequently:true}),w,h);
  const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;
  if(repeat)t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.anisotropy=4;return t;
}
function material(color,roughness=.65,metalness=0){return new THREE.MeshStandardMaterial({color,roughness,metalness});}
const boxGeo=new THREE.BoxGeometry(1,1,1);
function box(p,mat,x,y,z,w,h,d){const m=new THREE.Mesh(boxGeo,mat);m.position.set(x,y,z);m.scale.set(w,h,d);p.add(m);return m;}
function roundedShape(w,h,r){const s=new THREE.Shape();s.moveTo(-w/2+r,-h/2);s.lineTo(w/2-r,-h/2);s.quadraticCurveTo(w/2,-h/2,w/2,-h/2+r);s.lineTo(w/2,h/2-r);s.quadraticCurveTo(w/2,h/2,w/2-r,h/2);s.lineTo(-w/2+r,h/2);s.quadraticCurveTo(-w/2,h/2,-w/2,h/2-r);s.lineTo(-w/2,-h/2+r);s.quadraticCurveTo(-w/2,-h/2,-w/2+r,-h/2);return s;}
function lens(p,mat,x,y,z,w,h,r=.04){let g=new THREE.ExtrudeGeometry(roundedShape(w,h,r),{depth:.025,curveSegments:6,bevelEnabled:true,bevelSize:.012,bevelThickness:.008,bevelSegments:2});const m=new THREE.Mesh(g,mat);m.position.set(x,y,z);p.add(m);return m;}
function curveTube(p,points,r,mat){const c=new THREE.CatmullRomCurve3(points.map(v=>new THREE.Vector3(...v)));let m=new THREE.Mesh(new THREE.TubeGeometry(c,20,r,6,false),mat);p.add(m);return m;}
function loft(sections,segments=24,wheelWells=false){
  const verts=[],indices=[];
  for(const [z,w,bottom,top] of sections)for(let i=0;i<segments;i++){
    const a=i/segments*TAU,cos=Math.cos(a),sin=Math.sin(a);
    // Superellipse: flatter sides and shoulders with curved body corners.
    const x=w*Math.sign(cos)*Math.pow(Math.abs(cos),.43);
    let y=(bottom+top)/2+(top-bottom)/2*Math.sign(sin)*Math.pow(Math.abs(sin),.5);
    if(wheelWells){
      // The actual body skin lifts around both tyres rather than intersecting them.
      const dz=Math.min(Math.abs(z+1.38),Math.abs(z-1.39)),arch=dz<.445?.38+Math.sqrt(.445*.445-dz*dz):bottom;
      const side=clamp((Math.abs(x)-.57)/.22,0,1);
      y=Math.max(y,bottom+side*(arch-bottom));
    }
    verts.push(x,y,z);
  }
  for(let j=0;j<sections.length-1;j++)for(let i=0;i<segments;i++){
    const a=j*segments+i,b=j*segments+(i+1)%segments,c=a+segments,d=b+segments;
    indices.push(a,b,c,b,d,c);
  }
  for(let i=1;i<segments-1;i++){indices.push(0,i+1,i);const a=(sections.length-1)*segments;indices.push(a,a+i,a+i+1);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));g.setIndex(indices);g.computeVertexNormals();return g;
}
const bodySections=[[-2.20,.73,.42,.83],[-2.16,.87,.38,.91],[-1.98,.93,.32,.98],[-1.70,.958,.29,1.025],[-1.38,.985,.28,1.035],[-.94,.968,.28,1.035],[-.43,.967,.27,1.035],[.38,.967,.26,1.03],[1.01,.97,.28,1.02],[1.39,.989,.29,1.025],[1.72,.968,.30,1.014],[1.99,.95,.34,.987],[2.15,.89,.39,.945],[2.20,.81,.43,.89]];
function denseSections(input){
 const out=[];
 for(let i=1;i<input.length;i++){const a=input[i-1],b=input[i],n=Math.ceil((b[0]-a[0])/.075);for(let j=0;j<n;j++){const t=j/n;out.push(a.map((v,k)=>v+(b[k]-v)*t));}}
 out.push(input.at(-1));return out;
}
const bodyGeo=loft(denseSections(bodySections),40,true);

const cabinGeo=loft(denseSections([[-1.28,.77,.97,1.03],[-1.02,.79,.99,1.18],[-.64,.71,1.04,1.49],[-.29,.67,1.05,1.55],[.34,.67,1.05,1.55],[.62,.71,1.03,1.47],[.98,.77,1.00,1.22],[1.30,.766,.99,1.03]]),32);
const roofGeo=loft([[-.64,.59,1.43,1.48],[-.45,.655,1.48,1.56],[0,.67,1.50,1.57],[.43,.65,1.47,1.54],[.65,.59,1.39,1.46]],24);
const black=material(0x101316,.76),rubber=material(0x171919,.94),rim=material(0xbec4c8,.29,.82),darkRim=material(0x34383b,.5,.50),chrome=material(0xa7b0b5,.24,.75);
const windowMat=new THREE.MeshPhysicalMaterial({color:0x304657,roughness:.12,metalness:.16,clearcoat:1,clearcoatRoughness:.06,envMapIntensity:1.55,side:THREE.DoubleSide});
const tireProfile=[new THREE.Vector2(.23,-.113),new THREE.Vector2(.31,-.122),new THREE.Vector2(.365,-.086),new THREE.Vector2(.381,-.04),new THREE.Vector2(.381,.04),new THREE.Vector2(.365,.086),new THREE.Vector2(.31,.122),new THREE.Vector2(.23,.113),new THREE.Vector2(.23,-.113)];
const tireGeo=new THREE.LatheGeometry(tireProfile,28),rimGeo=new THREE.CylinderGeometry(.252,.252,.19,24),brakeGeo=new THREE.CylinderGeometry(.18,.18,.20,24);
const shadowTex=canvasTexture(128,128,(g,w,h)=>{const d=g.createRadialGradient(w/2,h/2,9,w/2,h/2,w*.48);d.addColorStop(0,'rgba(0,0,0,.8)');d.addColorStop(.59,'rgba(0,0,0,.37)');d.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=d;g.fillRect(0,0,w,h)});
const shadowMat=new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
export function vehicleContactShadow(w,d){const sh=new THREE.Mesh(new THREE.PlaneGeometry(w,d),shadowMat);sh.rotation.x=-Math.PI/2;sh.position.y=.018;return sh;}
export function realisticCar(color,player=false){
  const car=new THREE.Group(),shell=new THREE.Group();car.add(shell);
  const paint=new THREE.MeshPhysicalMaterial({color,metalness:.32,roughness:.26,clearcoat:1,clearcoatRoughness:.11,envMapIntensity:1.12,side:THREE.DoubleSide});
  const sh=new THREE.Mesh(new THREE.PlaneGeometry(3.3,5.5),shadowMat);sh.rotation.x=-Math.PI/2;sh.position.y=.012;car.add(sh);
  for(const [geo,mat] of [[bodyGeo,paint],[cabinGeo,windowMat],[roofGeo,paint]]){const m=new THREE.Mesh(geo,mat);m.castShadow=player;m.receiveShadow=true;shell.add(m);}
  const head=new THREE.MeshStandardMaterial({color:0xe8f2ff,emissive:0xcbdfff,emissiveIntensity:.04,roughness:.23});
  const tail=new THREE.MeshStandardMaterial({color:0x861923,emissive:0xcf1027,emissiveIntensity:.045,roughness:.20});
  const white=new THREE.MeshStandardMaterial({color:0xd7dce1,roughness:.21,metalness:.32});
  const turnSignal=new THREE.MeshStandardMaterial({color:0xd58628,roughness:.25,metalness:.17});
  const darkLens=new THREE.MeshStandardMaterial({color:0x5e131b,roughness:.23,metalness:.22});
  const trim=material(0x42494c,.48,.27);
  // Integrated body-colour bumper lips, recessed grille and shaped light lenses.
  if(player){lens(shell,paint,0,.46,2.16,1.64,.22,.055);lens(shell,trim,0,.433,2.20,1.35,.095,.035);lens(shell,black,0,.63,2.208,.64,.19,.04);}

  const reflector=material(0x8e2023,.35,.3);
  if(player){lens(shell,black,0,.60,-2.185,1.25,.235,.08);lens(shell,black,0,.43,-2.18,1.18,.12,.05);}
  if(player)lens(shell,black,0,.389,2.17,1.21,.12,.045);
  for(const x of [-.66,.66]){
    if(player){
      // Clear-lens housing, inner projector, running light and indicator.
      lens(shell,trim,x,.83,-2.145,.47,.17,.055);
      lens(shell,white,x,.83,-2.170,.425,.135,.045);
      for(const d of [-.087,.087]){const p=new THREE.Mesh(new THREE.SphereGeometry(.049,14,10),head);p.position.set(x+d,.83,-2.183);p.scale.z=.28;shell.add(p);}
      lens(shell,turnSignal,x+Math.sign(x)*.15,.825,-2.192,.09,.075,.024);
      lens(shell,head,x,.894,-2.165,.36,.024,.011);
      // Lamps sit against the rear panel and follow the trunk rather than floating outside it.
      lens(shell,darkLens,x*.95,.82,2.164,.46,.164,.047);
      lens(shell,tail,x*.95,.841,2.183,.423,.082,.028);
      lens(shell,tail,x*.95,.78,2.179,.42,.028,.013);
      lens(shell,white,x*.95-.047*Math.sign(x),.806,2.203,.25,.028,.01);
      lens(shell,reflector,x,.49,2.125,.20,.04,.015);
    }else{box(shell,head,x,.83,-2.14,.39,.10,.05);box(shell,tail,x,.82,2.17,.39,.097,.045);}
    if(player)box(shell,chrome,x,.966,1.86,.44,.011,.038);
  }
  if(player){
    curveTube(shell,[[-.75,.94,2.036],[-.66,.975,1.68],[-.61,1.01,1.39],[.61,1.01,1.39],[.66,.975,1.68],[.75,.94,2.036]],.008,trim);
    curveTube(shell,[[-.70,1.041,-1.26],[-.58,1.071,-1.05],[.58,1.071,-1.05],[.70,1.041,-1.26]],.012,black);
    // Back window perimeter and slim rear-window heating traces.
    curveTube(shell,[[-.68,1.06,1.30],[-.60,1.27,1.00],[-.48,1.48,.62],[.48,1.48,.62],[.60,1.27,1.00],[.68,1.06,1.30]],.017,black);
    box(shell,tail,0,1.13,1.20,.29,.024,.045);
    box(shell,chrome,0,.868,2.197,.14,.028,.022);
    for(const d of [-1,1]){box(shell,trim,d*.48,.397,2.15,.20,.05,.04);box(shell,white,d*.27,.738,2.207,.07,.024,.023);}
  }

  if(player)for(let i=0;i<7;i++)box(shell,chrome,0,.503+i*.026,-2.188,1.08,.013,.022);
  if(player)for(const side of [-1,1]){
    for(const z of [-.56,.58]){let h=box(shell,chrome,side*.957,.87,z,.028,.038,.18);h.rotation.z=-side*.07;}
    curveTube(shell,[[side*.71,1.04,-1.17],[side*.73,1.21,-.92],[side*.66,1.48,-.48]],.032,paint);
    curveTube(shell,[[side*.78,1.04,1.20],[side*.72,1.26,.91],[side*.62,1.48,.43]],.038,paint);
    curveTube(shell,[[side*.78,1.05,-.04],[side*.68,1.51,-.05]],.037,black);
    curveTube(shell,[[side*.80,1.02,-1.21],[side*.82,1.03,-.43],[side*.81,1.03,.38],[side*.79,1.01,1.25]],.014,chrome);
    // Character crease, lower sill, dark panel gaps, mirror housing.
    curveTube(shell,[[side*.935,.76,-1.08],[side*.977,.78,-.28],[side*.98,.77,.50],[side*.96,.78,1.05]],.008,black);
    for(const z of [-.76,.17,1.02])curveTube(shell,[[side*.978,.79,z],[side*.965,.56,z],[side*.90,.35,z]],.006,black);
    box(shell,black,side*.91,.35,0,.09,.085,1.98);
    let mirror=new THREE.Mesh(new THREE.SphereGeometry(1,16,10),paint);mirror.scale.set(.17,.082,.135);mirror.position.set(side*1.04,1.13,-.88);shell.add(mirror);box(shell,black,side*.90,1.09,-.87,.16,.05,.08);
  }
  const wheels=[];
  for(const z of [-1.38,1.39])for(const side of [-1,1]){
    const steer=new THREE.Group(),spin=new THREE.Group();steer.position.set(side*.92,.38,z);steer.add(spin);car.add(steer);
    const tire=new THREE.Mesh(tireGeo,rubber);tire.rotation.z=Math.PI/2;tire.castShadow=player;spin.add(tire);
    if(player){let brake=new THREE.Mesh(brakeGeo,darkRim);brake.rotation.z=Math.PI/2;spin.add(brake);}
    let wheel=new THREE.Mesh(rimGeo,player?darkRim:rim);wheel.rotation.z=Math.PI/2;spin.add(wheel);
    if(player){const circle=new THREE.Mesh(new THREE.TorusGeometry(.228,.022,8,28),rim);circle.rotation.y=Math.PI/2;circle.position.x=side*.126;spin.add(circle);
    for(let i=0;i<10;i++){let a=i*TAU/10;let sp=box(spin,rim,side*.13,Math.cos(a)*.137,Math.sin(a)*.137,.024,.17,.034);sp.rotation.x=a;}
    let hub=new THREE.Mesh(new THREE.CylinderGeometry(.074,.074,.035,18),rim);hub.rotation.z=Math.PI/2;hub.position.x=side*.136;spin.add(hub);}
    if(player)for(let i=0;i<26;i++){const a=i*TAU/26;let groove=box(spin,black,0,Math.cos(a)*.38,Math.sin(a)*.38,.208,.005,.013);groove.rotation.x=a;}
    wheels.push({steer,spin,front:z<0});
    const archPoints=[];for(let i=0;i<=14;i++){let a=.10+i*(Math.PI-.20)/14;archPoints.push([side*.935,.38+Math.sin(a)*.414,z+Math.cos(a)*.425]);}
    if(player)curveTube(shell,archPoints,.026,black);
  }
  const plate=canvasTexture(256,76,(g,w,h)=>{g.fillStyle='#e8ecd9';g.fillRect(0,0,w,h);g.fillStyle='#266143';g.fillRect(0,0,42,h);g.fillStyle='#eef2e7';g.font='bold 20px Arial';g.textAlign='center';g.fillText('PK',21,34);g.fillStyle='#18392a';g.font='bold 42px Arial';g.fillText(player?'BWP 2026':'BWP 875',148,55);g.strokeStyle='#35473b';g.lineWidth=3;g.strokeRect(2,2,w-4,h-4)});
  box(shell,new THREE.MeshStandardMaterial({map:plate,roughness:.72}),0,.635,2.260,.51,.132,.012);
  if(player){let exhaust=new THREE.Mesh(new THREE.CylinderGeometry(.045,.052,.14,12),chrome);exhaust.rotation.x=Math.PI/2;exhaust.position.set(-.56,.37,2.11);shell.add(exhaust);}
  car.userData={tailMat:tail,headMat:head,wheels,shell};
  car.userData.batchStats=batchStaticMeshes(car);
  return car;
}
export function animateVehicle(car,speed,steer,dt,braking,lights){
  const u=car.userData;if(!u.wheels)return;
  for(const w of u.wheels){w.spin.rotation.x-=speed*dt/(w.radius||.38);if(w.front)w.steer.rotation.y=THREE.MathUtils.lerp(w.steer.rotation.y,-steer*.48,Math.min(1,dt*10));}
  u.tailMat.emissiveIntensity=braking?1.8:lights?.65:.045;u.headMat.emissiveIntensity=lights?2.6:.04;
  u.shell.rotation.z=THREE.MathUtils.lerp(u.shell.rotation.z,steer*clamp(Math.abs(speed)/70,0,.09),Math.min(1,dt*5));
}
export function createAtmosphere(renderer,scene,sun,hemi){
 const env=canvasTexture(1024,512,(g,w,h)=>{
   const grad=g.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#577ca5');grad.addColorStop(.35,'#a7ccdf');grad.addColorStop(.5,'#e4ded1');grad.addColorStop(.51,'#776c57');grad.addColorStop(1,'#35332d');g.fillStyle=grad;g.fillRect(0,0,w,h);
   const glow=g.createRadialGradient(w*.32,h*.3,4,w*.32,h*.3,95);glow.addColorStop(0,'#fffce7');glow.addColorStop(.12,'#fff3d4');glow.addColorStop(1,'rgba(255,220,180,0)');g.fillStyle=glow;g.fillRect(0,0,w,h);
   for(let i=0;i<12;i++){let x=(i*137)%w,y=h*.32+(i*17)%50;let cloud=g.createRadialGradient(x,y,4,x,y,53);cloud.addColorStop(0,'#e9e7dc88');cloud.addColorStop(1,'#ffffff00');g.fillStyle=cloud;g.fillRect(x-55,y-55,110,110);}
 });env.mapping=THREE.EquirectangularReflectionMapping;
 const pmrem=new THREE.PMREMGenerator(renderer);const rt=pmrem.fromEquirectangular(env);scene.environment=rt.texture;scene.environmentIntensity=.68;let nightRT=null;try{nightRT=createNightEnvironment(pmrem)}catch(e){console.warn('Night HDR environment fallback',e)}pmrem.dispose();env.dispose();
 const uniforms={top:{value:new THREE.Color('#4b92c8')},horizon:{value:new THREE.Color('#dfd9c6')},ground:{value:new THREE.Color('#9d977f')},sunColor:{value:new THREE.Color('#fff0bf')},sunDir:{value:new THREE.Vector3(-.50,.79,-.37).normalize()},cloud:{value:.20},clock:{value:0},night:{value:0}};
 const mat=new THREE.ShaderMaterial({uniforms,side:THREE.BackSide,depthWrite:false,fog:false,vertexShader:'varying vec3 vDir; void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position.z=gl_Position.w*.9999;}',fragmentShader:`
 varying vec3 vDir; uniform vec3 top,horizon,ground,sunColor,sunDir; uniform float cloud,clock,night;
 float hash(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
 float fbm(vec2 x){float a=.52,v=0.;for(int i=0;i<5;i++){v+=noise(x)*a;x=x*2.03+vec2(11.3,7.4);a*=.48;}return v;}
 void main(){vec3 d=normalize(vDir);float alt=max(0.,d.y);vec3 col=mix(horizon,top,pow(alt,.29));
  if(d.y<0.)col=mix(horizon,ground,min(1.,-d.y*3.));
  float s=max(0.,dot(d,sunDir));col+=sunColor*(pow(s,38.)*.12+pow(s,1000.)*.75+smoothstep(.99975,.99995,s)*2.5)*(1.-night*.8);
  vec2 p=d.xz/(max(.04,d.y)+.18)*2.6+vec2(clock*.008,clock*.003);float n=fbm(p);
  float c=smoothstep(.65-cloud*.37,.81-cloud*.28,n)*smoothstep(.025,.22,d.y);
  vec3 cloudDay=mix(vec3(.47,.52,.58),vec3(.87,.86,.80),smoothstep(.3,.8,n));vec3 cloudNight=mix(vec3(.006,.012,.025),vec3(.024,.038,.057),smoothstep(.3,.8,n));col=mix(col,mix(cloudDay,cloudNight,night),clamp(c*cloud*1.4,0.,1.));
  float stars=step(.9985,hash(floor(d.xz/(d.y+.4)*290.)))*night*smoothstep(.12,.60,d.y);
  col+=stars*.45;gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`});
 const sky=new THREE.Mesh(new THREE.SphereGeometry(1250,36,20),mat);sky.frustumCulled=false;sky.renderOrder=-100;scene.add(sky);scene.background=null;
 const conditions=[
  {label:'Day',top:'#3d8ec5',horizon:'#d9e1e2',fog:'#d0d8d6',sun:'#fff1d5',sunPower:3.15,hemi:.83,env:.82,exposure:1.10,dir:[-.56,.67,-.49],night:0},
  {label:'Sunset',top:'#526d9c',horizon:'#e2af78',fog:'#d2a791',sun:'#ffb56c',sunPower:2.1,hemi:.75,env:.45,exposure:1.08,dir:[-.86,.24,-.45],night:0},
  {label:'Night',top:'#070e24',horizon:'#293f54',fog:'#202d3b',sun:'#b1c8f4',sunPower:.33,hemi:.37,env:.24,exposure:1.14,dir:[.23,.74,-.63],night:1}
 ];
 let mode=0,weather=0;const weatherNames=['Clear','Mist','Rain'];let raining=false,misting=false;
 function apply(){
  const c=conditions[mode];raining=weather===2;misting=weather===1;scene.environment=mode===2&&nightRT?nightRT.texture:rt.texture;uniforms.top.value.set(raining?(mode===2?'#101b30':'#7e8c98'):c.top);uniforms.horizon.value.set(raining?(mode===2?'#253649':'#b3b9b7'):c.horizon);
  uniforms.sunDir.value.set(...c.dir).normalize();uniforms.sunColor.value.set(c.sun);uniforms.cloud.value=raining?.92:mode===0?.19:.29;uniforms.night.value=c.night;
  scene.fog.color.set(raining?(mode===2?'#233344':'#adb4b2'):c.fog);scene.fog.density=raining?.0038:misting?.0105:.00165;if(misting)scene.fog.color.set(mode===2?'#263746':'#c3c4b8');sun.color.set(c.sun);sun.intensity=c.sunPower*(raining?.30:misting?.59:1);
  hemi.color.set(mode===2?0x96abd7:0xe1efff);hemi.groundColor.set(mode===2?0x38384c:0x9f9079);hemi.intensity=c.hemi;scene.environmentIntensity=mode===2&&nightRT?1.08:c.env;renderer.toneMappingExposure=c.exposure;
 }
 const rainCount=1300,rainVerts=new Float32Array(rainCount*6),rainGeo=new THREE.BufferGeometry();rainGeo.setAttribute('position',new THREE.BufferAttribute(rainVerts,3));
 const rain=new THREE.LineSegments(rainGeo,new THREE.LineBasicMaterial({color:0xc6e1f3,transparent:true,opacity:.38,depthWrite:false}));rain.frustumCulled=false;rain.visible=false;scene.add(rain);
 for(let i=0;i<rainCount;i++){let j=i*6;rainVerts[j]=(Math.random()-.5)*76;rainVerts[j+1]=Math.random()*24;rainVerts[j+2]=(Math.random()-.5)*76;}
 apply();
 return {get mode(){return mode},get rain(){return raining},get mist(){return misting},get weatherLabel(){return weatherNames[weather]},get isNight(){return mode===2},get label(){return conditions[mode].label},cycle(){mode=(mode+1)%3;apply();return conditions[mode].label},toggleRain(){weather=(weather+1)%3;apply();rain.visible=raining;return raining},update(camera,x,z,dt,offset=1){
  sky.position.copy(camera.position);uniforms.clock.value+=dt;const d=uniforms.sunDir.value;sun.position.set(x+d.x*145,d.y*145,z+d.z*145);sun.target.position.set(x,0,z);sun.target.updateMatrixWorld();
  
  if(raining){rain.position.set(x,0,z);for(let i=0;i<rainCount;i++){let j=i*6;rainVerts[j]+=.9*dt;rainVerts[j+1]-=19*dt;if(rainVerts[j+1]<.3){rainVerts[j]=(Math.random()-.5)*76;rainVerts[j+1]=23+Math.random()*6;rainVerts[j+2]=(Math.random()-.5)*76;}
    rainVerts[j+3]=rainVerts[j]-.14;rainVerts[j+4]=rainVerts[j+1]+.75;rainVerts[j+5]=rainVerts[j+2]+.02;}rainGeo.attributes.position.needsUpdate=true;}
 }};
}
export function createRoadTextures(){
 let n=2683;const rand=()=>{n=(1664525*n+1013904223)>>>0;return n/4294967296};
 const asphalt=canvasTexture(512,512,(g,w,h)=>{
  g.fillStyle='#50504e';g.fillRect(0,0,w,h);
  for(let i=0;i<26;i++){let x=rand()*w,y=rand()*h,sz=25+rand()*73;let d=g.createRadialGradient(x,y,2,x,y,sz);d.addColorStop(0,i%2?'#19191846':'#c7b99d34');d.addColorStop(1,'#5a514c00');g.fillStyle=d;g.fillRect(x-sz,y-sz,sz*2,sz*2)}

  for(let i=0;i<42000;i++){let v=36+Math.floor(rand()*95),s=.6+rand()*2.2;g.fillStyle='rgba('+v+','+v+','+(v-2)+','+(.13+rand()*.42)+')';g.fillRect(rand()*w,rand()*h,s,s*.8);}
  for(let i=0;i<32;i++){let x=rand()*w,y=rand()*h;g.strokeStyle='rgba(23,23,21,.40)';g.lineWidth=.4+rand();g.beginPath();g.moveTo(x,y);for(let k=0;k<6;k++){x+=(rand()-.48)*35;y+=(rand()-.52)*22;g.lineTo(x,y);}g.stroke();}
 },true);
 const paving=canvasTexture(256,256,(g,w,h)=>{
  g.fillStyle='#a69983';g.fillRect(0,0,w,h);for(let row=0;row<8;row++){for(let col=-1;col<5;col++){let x=col*64+(row%2)*32,y=row*32,v=130+Math.floor(rand()*35);g.fillStyle='rgb('+v+','+(v-9)+','+(v-24)+')';g.fillRect(x+1,y+1,62,30);g.fillStyle='#ded7be44';g.fillRect(x+1,y+1,62,2);}}
  for(let i=0;i<6500;i++){g.fillStyle=rand()<.5?'#1c211c17':'#f6f0e518';g.fillRect(rand()*w,rand()*h,1+rand()*2,1+rand()*3);}
 },true);
 const result={asphalt,paving,concrete:null,soil:null};
 result.loadDetail=async()=>{try{
  const img=new Image();img.src='./assets/punjab-road-materials.webp';await img.decode();
  const w=img.naturalWidth/2,h=img.naturalHeight/2;
  const tile=(x,y)=>canvasTexture(512,512,g=>g.drawImage(img,x*w+3,y*h+3,w-6,h-6,0,0,512,512),true);
  result.asphalt=tile(0,0);result.paving=tile(1,0);result.concrete=tile(0,1);result.soil=tile(1,1);
  asphalt.dispose();paving.dispose();
 }catch(e){console.warn('Road material atlas unavailable; using procedural surfaces',e)}};
 return result;
}
export function createCockpit(camera){
 const g=new THREE.Group();camera.add(g);const black=material(0x202324,.91),trim=material(0x3f4240,.63),leather=material(0x171a1d,.96);
 box(g,black,0,-.46,-.78,2.8,.40,.82);box(g,trim,.03,-.33,-.77,2.45,.08,.65);
 const wheel=new THREE.Group();wheel.position.set(.30,-.29,-.60);wheel.rotation.x=-.23;g.add(wheel);
 let tyre=new THREE.Mesh(new THREE.TorusGeometry(.205,.036,12,36),leather);wheel.add(tyre);box(wheel,black,0,0,0,.17,.12,.04);for(let a of [0,TAU/3,2*TAU/3]){let s=box(wheel,trim,Math.sin(a)*.12,Math.cos(a)*.12,0,.065,.18,.03);s.rotation.z=-a;}
 let instrument=canvasTexture(512,180,(c,w,h)=>{c.fillStyle='#111716';c.fillRect(0,0,w,h);for(let [x,label] of [[112,'RPM'],[399,'KM/H']]){c.strokeStyle='#d9e6dc';c.lineWidth=4;c.beginPath();c.arc(x,91,65,.7*Math.PI,2.3*Math.PI);c.stroke();for(let k=0;k<13;k++){let a=.7*Math.PI+k/12*1.6*Math.PI;c.beginPath();c.moveTo(x+56*Math.cos(a),91+56*Math.sin(a));c.lineTo(x+67*Math.cos(a),91+67*Math.sin(a));c.stroke()}c.font='bold 18px Arial';c.textAlign='center';c.fillStyle='#e3efe5';c.fillText(label,x,135);c.strokeStyle='#f16248';c.beginPath();c.moveTo(x,91);c.lineTo(x-48,118);c.stroke();}c.fillStyle='#9dceab';c.font='bold 25px Arial';c.fillText('BWP',256,92)});
 let panel=new THREE.Mesh(new THREE.PlaneGeometry(.54,.19),new THREE.MeshBasicMaterial({map:instrument}));panel.position.set(.30,-.19,-.91);g.add(panel);
 box(g,black,0,.49,-.65,2.8,.07,.45);box(g,leather,-1.1,.06,-.80,.10,.98,.15).rotation.z=-.21;box(g,leather,1.1,.06,-.80,.10,.98,.15).rotation.z=.21;
 const mirror=box(g,trim,0,.38,-.85,.36,.105,.04);box(g,new THREE.MeshStandardMaterial({color:0x829197,roughness:.24,metalness:.75}),0,.38,-.816,.33,.08,.008);
 g.visible=false;return {group:g,wheel};
}
export function engineSound(){
 let ctx,osc1,osc2,filter,master,windGain,enabled=true,tone;
 function init(){if(ctx){ctx.resume().catch(()=>{});return;}try{
  ctx=new (window.AudioContext||window.webkitAudioContext)();master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);
  filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=190;filter.Q.value=.55;filter.connect(master);
  osc1=ctx.createOscillator();osc2=ctx.createOscillator();osc1.type='sawtooth';osc2.type='triangle';osc1.frequency.value=40;osc2.frequency.value=80;
  const gain=ctx.createGain();gain.gain.value=.32;osc2.connect(gain);gain.connect(filter);osc1.connect(filter);osc1.start();osc2.start();
  const b=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),a=b.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
  const wind=ctx.createBufferSource();wind.buffer=b;wind.loop=true;const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=650;windGain=ctx.createGain();windGain.gain.value=0;wind.connect(f);f.connect(windGain);windGain.connect(master);wind.start();
 }catch(e){enabled=false;}}
 return{init,toggle(){enabled=!enabled;if(enabled)init();return enabled},update(speed,gas,running){if(!ctx||!master)return;const s=Math.abs(speed),rpm=36+(s%10)*4.2+s*.8+(gas?12:0),t=ctx.currentTime;
  master.gain.setTargetAtTime(enabled&&running?.12:0,t,.18);osc1.frequency.setTargetAtTime(rpm,t,.09);osc2.frequency.setTargetAtTime(rpm*2.013,t,.1);filter.frequency.setTargetAtTime(145+s*11+(gas?90:0),t,.12);windGain.gain.setTargetAtTime(clamp(s/90,0,.38),t,.2);
 },horn(){if(!enabled)return;init();if(!ctx)return;let o=ctx.createOscillator(),g=ctx.createGain();o.type='triangle';o.frequency.value=390;g.gain.value=.17;o.connect(g);g.connect(ctx.destination);let t=ctx.currentTime;g.gain.setTargetAtTime(.0001,t+.22,.05);o.start(t);o.stop(t+.41);}};
}

// Optional cinematic pass: mild bloom, anti-aliasing and filmic grading at full monitor resolution.
export function createCinematicRenderer(renderer){
 const supported=!!renderer.extensions.has('EXT_color_buffer_float');
 let enabled=supported,target=null,history=false;const oldMatrix=new THREE.Matrix4(),curr=new THREE.Matrix4(),inverse=new THREE.Matrix4(),oldPosition=new THREE.Vector3();
 const postScene=new THREE.Scene(),postCamera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
 const uniform={frame:{value:null},pixel:{value:new THREE.Vector2(1/1280,1/720)},night:{value:0},depth:{value:null},previousVP:{value:oldMatrix},inverseVP:{value:inverse},blur:{value:0}};
 const shader=new THREE.ShaderMaterial({uniforms:uniform,depthTest:false,depthWrite:false,vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`
 varying vec2 vUv;uniform sampler2D frame;uniform vec2 pixel;uniform float night,blur;uniform sampler2D depth;uniform mat4 inverseVP,previousVP;
 float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
 void main(){
 vec3 c=texture2D(frame,vUv).rgb;
 if(blur>.0){float d=texture2D(depth,vUv).r;if(d<.99999){
 vec4 wp=inverseVP*vec4(vUv*2.-1.,d*2.-1.,1.);wp/=wp.w;
 vec4 prev=previousVP*wp;if(prev.w>0.){vec2 motion=(vUv-(prev.xy/prev.w*.5+.5))*blur;
 motion=clamp(motion,vec2(-.009),vec2(.009));vec3 trail=vec3(0.);
 for(int i=1;i<=3;i++)trail+=texture2D(frame,clamp(vUv-motion*float(i)/3.,0.,1.)).rgb;
 c=mix(c,trail/3.,.38);}}}
 vec3 n=texture2D(frame,vUv+vec2(0.,pixel.y)).rgb,s=texture2D(frame,vUv-vec2(0.,pixel.y)).rgb,e=texture2D(frame,vUv+vec2(pixel.x,0.)).rgb,w=texture2D(frame,vUv-vec2(pixel.x,0.)).rgb;
 float edge=max(max(abs(lum(n)-lum(s)),abs(lum(e)-lum(w))),0.);
 c=mix(c,(c*2.+n+s+e+w)/6.,smoothstep(.15,.65,edge)*.24);
 vec3 halo=vec3(0.);
 halo+=max(texture2D(frame,vUv+pixel*vec2(4.,2.)).rgb-vec3(1.1),0.);
 halo+=max(texture2D(frame,vUv+pixel*vec2(-4.,2.)).rgb-vec3(1.1),0.);
 halo+=max(texture2D(frame,vUv+pixel*vec2(1.,-4.)).rgb-vec3(1.1),0.);
 halo+=max(texture2D(frame,vUv+pixel*vec2(-2.,-3.)).rgb-vec3(1.1),0.);
 c+=halo*(.023+.045*night);
 c*=mix(vec3(1.035,1.015,.985),vec3(.96,1.01,1.055),night);
 vec2 p=(vUv-.5)*vec2(1.0,.78);float v=1.-smoothstep(.24,.64,length(p))*.09;c*=v;
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),shader));
 function resize(){const size=renderer.getDrawingBufferSize(new THREE.Vector2());if(!target){target=new THREE.WebGLRenderTarget(size.x,size.y,{type:THREE.HalfFloatType,depthBuffer:true});uniform.frame.value=target.texture;target.depthTexture=new THREE.DepthTexture(size.x,size.y,THREE.UnsignedIntType);uniform.depth.value=target.depthTexture;history=false;}
 else{target.setSize(size.x,size.y);history=false;}uniform.pixel.value.set(1/size.x,1/size.y);}
 return{setEnabled(v){enabled=!!v&&supported;history=false;if(!enabled&&target){target.dispose();target=null;uniform.frame.value=null;}},render(scene,camera,night,allowBlur=false,dt=.032){if(!enabled){renderer.render(scene,camera);return;}const size=renderer.getDrawingBufferSize(new THREE.Vector2());if(!target||size.x!==target.width||size.y!==target.height)resize();camera.updateMatrixWorld();curr.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);inverse.copy(curr).invert();uniform.blur.value=history&&allowBlur&&dt<.12&&oldPosition.distanceTo(camera.position)<6?.26:0;uniform.night.value=night?1:0;renderer.setRenderTarget(target);renderer.render(scene,camera);renderer.setRenderTarget(null);renderer.render(postScene,postCamera);oldMatrix.copy(curr);oldPosition.copy(camera.position);history=true;},supported};
}
