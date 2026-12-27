import * as THREE from './vendor/three.module.min.js';
import {polygon,sampleSurface} from './geo-model.js';
const limit=(n,a,b)=>Math.max(a,Math.min(b,n));
const roof=['#a79a85','#c5b49b','#aeada4','#bbab92','#a5a6a0','#c2ae97'];
export class CityMap3D{
 constructor(host,{world,data,roads,marks,geo,onPick}){
   Object.assign(this,{host,world,data,roads,marks,geo,onPick});
   this.bounds=data.bounds;this.span=720;this.center={x:322,z:-78};this.azimuth=0;this.tileMeshes=new Map();this.base=sampleSurface(geo?.terrain,data.origin,0,0);
   this.renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'low-power'});
   this.renderer.setPixelRatio(Math.min(1.5,devicePixelRatio));this.renderer.outputColorSpace=THREE.SRGBColorSpace;
   this.scene=new THREE.Scene();this.scene.background=new THREE.Color('#c5d1ca');
   this.camera=new THREE.OrthographicCamera(-1,1,1,-1,1,40000);
   this.scene.add(new THREE.HemisphereLight('#fff8ec','#87989b',2.1));
   let sun=new THREE.DirectionalLight('#fff2d7',2.6);sun.position.set(-400,700,-280);this.scene.add(sun);
   this.terrain=this.makeTerrain();this.scene.add(this.terrain);
   this.mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,side:THREE.DoubleSide});
   this.ray=new THREE.Raycaster();this.labels=document.createElement('div');this.labels.className='map3d-labels';
   this.status=document.createElement('div');this.status.className='map3d-status';
   host.append(this.renderer.domElement,this.labels,this.status);
   this.canvas=this.renderer.domElement;this.canvas.setAttribute('aria-label','Drag to pan the map, scroll to zoom, click to select a destination');this.canvas.style.touchAction='none';
   let drag=null;
   this.canvas.addEventListener('pointerdown',e=>{if(e.button!==0)return;drag={x:e.clientX,y:e.clientY,center:{...this.center},moved:false};this.canvas.setPointerCapture(e.pointerId)});
   this.canvas.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.hypot(dx,dy)>4)drag.moved=true;if(!drag.moved)return;const scale=this.span/this.canvas.clientWidth,s=Math.sin(this.azimuth),c=Math.cos(this.azimuth);this.centerAt({x:drag.center.x-dx*scale*c-dy*scale*s/Math.sin(Math.PI/3),z:drag.center.z+dx*scale*s-dy*scale*c/Math.sin(Math.PI/3)});this.render()});
   this.canvas.addEventListener('pointerup',e=>{if(!drag)return;const moved=drag.moved;drag=null;if(!moved){const p=this.point(e);if(p)this.onPick(p.x,p.z,Math.max(8,this.span/65));}});
   this.canvas.addEventListener('pointercancel',()=>drag=null);
   this.canvas.addEventListener('wheel',e=>{e.preventDefault();this.zoom(e.deltaY<0?.74:1.35);this.render()},{passive:false});
   this.resize=new ResizeObserver(()=>{if(host.clientWidth&&host.clientHeight)this.render()});this.resize.observe(host);
 }
 elevation(x,z){return sampleSurface(this.geo?.terrain,this.data.origin,x,z,this.base)-this.base;}
 makeTerrain(){
   const [x0,z0,x1,z1]=this.bounds,w=x1-x0,h=z1-z0;
   const c=document.createElement('canvas');c.width=4096;c.height=4096;const g=c.getContext('2d'),xp=x=>(x-x0)/w*c.width,zp=z=>(z-z0)/h*c.height;
   g.fillStyle='#d4cdb9';g.fillRect(0,0,c.width,c.height);
   const colors={park:'#aab69b',grass:'#aab69b',forest:'#92a68e',water:'#91b0b8',farmland:'#c3c69a',residential:'#d7cfc1',commercial:'#d2c6b2'};
   function path(p){g.beginPath();p.forEach(([x,z],i)=>i?g.lineTo(xp(x),zp(z)):g.moveTo(xp(x),zp(z)))}
   for(const [kind,,p] of this.data.landuse||[]){if(p.length<3)continue;path(p);g.closePath();g.fillStyle=colors[kind]||'#c8c4af';g.fill()}
   g.fillStyle='#a59e8d';for(const [key,rows] of Object.entries(this.world.tiles)){for(const row of rows){path(polygon(this.world,key,row));g.closePath();g.fill()}}
   g.lineCap='round';g.lineJoin='round';
   for(let kind=0;kind<5;kind++){const widths=[2.8,4.8,6.5,8.5,11.6];for(const [type,,p] of this.roads){if(type!==kind)continue;path(p);g.strokeStyle='#a39f93';g.lineWidth=Math.max(1,widths[kind]*c.width/w+.8);g.stroke();g.strokeStyle=kind>=3?'#f6f0db':'#eae6d8';g.lineWidth=Math.max(.65,widths[kind]*c.width/w);g.stroke()}}
   for(const p of this.data.railways||[]){path(p);g.lineWidth=1.2;g.strokeStyle='#746f64';g.stroke()}
   const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=Math.min(8,this.renderer.capabilities.getMaxAnisotropy());
   const N=160,positions=[],uv=[],indices=[];
   for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){const x=x0+w*i/N,z=z0+h*j/N;positions.push(x,this.elevation(x,z),z);uv.push(i/N,1-j/N)}
   for(let j=0;j<N;j++)for(let i=0;i<N;i++){let a=j*(N+1)+i,b=a+1,d=a+N+1;indices.push(a,d,b,b,d,d+1)}
   const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(indices);geometry.computeVertexNormals();
   return new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({map:texture,roughness:1}));
 }
 buildTile(key){
   const pos=[],col=[];
   const tri=(a,b,c,color)=>{pos.push(...a,...b,...c);for(let i=0;i<3;i++)col.push(color.r,color.g,color.b)};
   for(const row of this.world.tiles[key]||[]){
     const p=polygon(this.world,key,row);if(p.length<3)continue;const h=row[0]/10;
     let x=p.reduce((s,v)=>s+v[0],0)/p.length,z=p.reduce((s,v)=>s+v[1],0)/p.length,y=this.elevation(x,z)-.45,top=y+h;
     let r=new THREE.Color(roof[Math.abs(row[1])%roof.length]),wall=r.clone().multiplyScalar(.83);
     const vertices=p.map(v=>new THREE.Vector2(...v));
     for(const [a,b,c] of THREE.ShapeUtils.triangulateShape(vertices,[])){tri([p[a][0],top,p[a][1]],[p[b][0],top,p[b][1]],[p[c][0],top,p[c][1]],r)}
     for(let i=0;i<p.length;i++){const j=(i+1)%p.length,a=[p[i][0],y,p[i][1]],b=[p[j][0],y,p[j][1]],c=[p[j][0],top,p[j][1]],d=[p[i][0],top,p[i][1]];tri(a,b,c,wall);tri(a,c,d,wall);}
   }
   if(!pos.length)return null;
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(col,3));geo.computeVertexNormals();
   const mesh=new THREE.Mesh(geo,this.mat);this.scene.add(mesh);return mesh;
 }
 centerAt(p){const b=this.bounds;this.center={x:limit(p.x,b[0],b[2]),z:limit(p.z,b[1],b[3])}}
 zoom(f){this.span=limit(this.span*f,160,15000)}
 rotate(d){this.azimuth+=d*Math.PI/4}
 locate(p){this.centerAt(p);this.span=720}
 fit(){const b=this.bounds;this.centerAt({x:(b[0]+b[2])/2,z:(b[1]+b[3])/2});this.span=14500;this.azimuth=0}
 point(e){const b=this.canvas.getBoundingClientRect();this.ray.setFromCamera({x:(e.clientX-b.left)/b.width*2-1,y:1-(e.clientY-b.top)/b.height*2},this.camera);const hit=this.ray.intersectObject(this.terrain,false)[0];return hit?.point}
 update(state){this.state=state;if(!this.initialized){this.locate(state.position);this.initialized=true}this.render()}
 render(){
   const w=this.host.clientWidth,h=this.host.clientHeight;if(w<4||h<4)return;
   this.renderer.setSize(w,h,false);const half=this.span/2,v=half*h/w;Object.assign(this.camera,{left:-half,right:half,top:v,bottom:-v});
   const {x,z}=this.center,y=this.elevation(x,z),d=17000,a=this.azimuth;
   this.camera.position.set(x+Math.sin(a)*d*.5,y+d*Math.sqrt(.75),z+Math.cos(a)*d*.5);this.camera.lookAt(x,y,z);this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld();
   const active=new Set(),size=this.world.tile,r=this.span*Math.max(.8,h/w*.8)+size;
   if(this.span<=2250){for(let i=Math.floor((x-r)/size);i<=Math.floor((x+r)/size);i++)for(let j=Math.floor((z-r)/size);j<=Math.floor((z+r)/size);j++){const key=i+','+j;if(!this.world.tiles[key])continue;active.add(key);}}
   for(const [key,mesh] of this.tileMeshes){if(!active.has(key)){this.scene.remove(mesh);mesh.geometry.dispose();this.tileMeshes.delete(key)}}
   for(const key of active){if(!this.tileMeshes.has(key)){const mesh=this.buildTile(key);if(mesh)this.tileMeshes.set(key,mesh)}}
   if(this.routeLine){this.scene.remove(this.routeLine);this.routeLine.geometry.dispose();this.routeLine.material.dispose();this.routeLine=null}
   const route=this.state?.route||[];
   if(route.length>1){const geometry=new THREE.BufferGeometry().setFromPoints(route.map(([x,z])=>new THREE.Vector3(x,this.elevation(x,z)+2,z)));this.routeLine=new THREE.Line(geometry,new THREE.LineBasicMaterial({color:'#3570b3',depthTest:false}));this.scene.add(this.routeLine)}
   this.renderer.render(this.scene,this.camera);
   this.labels.replaceChildren();
   const used=[];
   const mark=(name,x,z,type)=>{const p=new THREE.Vector3(x,this.elevation(x,z)+1,z).project(this.camera),px=(p.x+1)*w/2,py=(1-p.y)*h/2;if(px<16||px>w-16||py<40||py>h-36)return;if(type==='place'&&used.some(([a,b])=>Math.hypot(a-px,b-py)<75))return;used.push([px,py]);const node=document.createElement('span');node.className='map3d-pin '+type;node.textContent=name;node.style.left=px+'px';node.style.top=py+'px';this.labels.append(node)}
   const player=this.state?.position,selected=this.state?.selected;
   if(player)mark('YOU',player.x,player.z,'player');if(selected)mark(selected.name,selected.x,selected.z,'selected');
   for(const m of this.marks)if(m[0]!==selected?.name)mark(m[0],m[1],m[2],'place');
   this.status.textContent=(this.span>2250?'Zoom in for full 3D buildings':'3D buildings · actual footprint geometry')+'  ·  '+Math.round(this.span)+' m across';
   this.host.dataset.rotation=Math.round(this.azimuth*180/Math.PI);
   this.host.dispatchEvent(new CustomEvent('mapviewchange',{detail:{span:this.span,azimuth:this.azimuth}}));
 }
}
