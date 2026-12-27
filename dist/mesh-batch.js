import * as THREE from './vendor/three.module.min.js';

// Merge same-material static siblings, leaving articulated groups as independent
// moving transforms. Mesh geometry and shared material objects are never mutated.
export function batchStaticMeshes(root){
 let before=0,after=0;
 function visit(group){
  const bins=new Map();
  for(const child of [...group.children]){
   if(child.isGroup){visit(child);continue;}
   if(!child.isMesh||child.isInstancedMesh||child.isSkinnedMesh||Array.isArray(child.material)||child.material.transparent||!child.visible||child.geometry.morphAttributes?.position){if(child.isMesh){before++;after++;}continue;}
   const g=child.geometry;if(!g.attributes.position||!g.attributes.normal){before++;after++;continue;}
   const key=[child.material.uuid,child.castShadow,child.receiveShadow,child.renderOrder].join('|');
   if(!bins.has(key))bins.set(key,[]);bins.get(key).push(child);before++;
  }
  for(const items of bins.values()){
   if(items.length<2){after+=items.length;continue;}
   let n=0,m=0;for(const child of items){const g=child.geometry;n+=g.attributes.position.count;m+=g.index?.count||g.attributes.position.count;}
   const pos=new Float32Array(n*3),norm=new Float32Array(n*3),uv=new Float32Array(n*2),index=n>65535?new Uint32Array(m):new Uint16Array(m);
   const v=new THREE.Vector3(),normalMatrix=new THREE.Matrix3();let off=0,at=0;
   for(const child of items){
    child.updateMatrix();normalMatrix.getNormalMatrix(child.matrix);
    const g=child.geometry,p=g.attributes.position,q=g.attributes.normal,t=g.attributes.uv;
    for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(child.matrix).toArray(pos,(off+i)*3);v.fromBufferAttribute(q,i).applyNormalMatrix(normalMatrix).toArray(norm,(off+i)*3);if(t){uv[(off+i)*2]=t.getX(i);uv[(off+i)*2+1]=t.getY(i);}}
    for(let i=0;i<(g.index?.count||p.count);i++)index[at++]=off+(g.index?g.index.getX(i):i);
    off+=p.count;
   }
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('normal',new THREE.BufferAttribute(norm,3));geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));geo.setIndex(new THREE.BufferAttribute(index,1));geo.computeBoundingSphere();geo.computeBoundingBox();
   const a=items[0],merged=new THREE.Mesh(geo,a.material);merged.castShadow=a.castShadow;merged.receiveShadow=a.receiveShadow;merged.renderOrder=a.renderOrder;group.add(merged);for(const child of items)group.remove(child);after++;
  }
 }
 visit(root);return{before,after};
}
