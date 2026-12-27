// Geographic sources use WGS84; the city coordinates are metres east/south of origin.
export function worldToGeo(origin,x,z){return [origin[0]-z/110900,origin[1]+x/(111320*Math.cos(origin[0]*Math.PI/180))]}
function xy(grid,lat,lon){return [(lon-grid.gt[0])/grid.gt[1],(lat-grid.gt[3])/grid.gt[5]]}
export function gridCell(grid,lat,lon){if(!grid)return -1;let [a,b]=xy(grid,lat,lon),i=Math.floor(a),j=Math.floor(b);return i>=0&&j>=0&&i<grid.w&&j<grid.h?j*grid.w+i:-1}
export function sampleSurface(grid,origin,x,z,fallback=117){
 if(!grid)return fallback;
 const [a,b]=xy(grid,...worldToGeo(origin,x,z));
 if(a<0||b<0||a>grid.w||b>grid.h)return fallback;
 const u=Math.max(0,Math.min(grid.w-1,a-.5)),v=Math.max(0,Math.min(grid.h-1,b-.5)),i=Math.floor(u),j=Math.floor(v),I=Math.min(i+1,grid.w-1),J=Math.min(j+1,grid.h-1);
 const get=(i,j)=>grid.values[j*grid.w+i]/10;
 const s=(get(i,j)*(1-u+i)+get(I,j)*(u-i))*(1-v+j)+(get(i,J)*(1-u+i)+get(I,J)*(u-i))*(v-j);
 return s>0?s:fallback;
}
export function polygon(world,key,row){
 const [i,j]=key.split(',').map(Number),x0=i*world.tile,z0=j*world.tile,p=[];
 for(let n=2;n<row.length;n+=2)p.push([x0+row[n]/world.q,z0+row[n+1]/world.q]);return p;
}
export function calibrateBuildings(world,origin,grid){
 const stats={calibrated:0,fallback:0,sourceKnown:0,cells:0,changed:0};
 const groups=new Map();
 for(const [key,rows] of Object.entries(world.tiles)){
   for(const row of rows){
     // The original extract has one explicitly tagged 12 m building (other height estimates <= 7.1 m).
     if(world.measuredHeights===1&&row[0]===120){stats.sourceKnown++;continue}
     const p=polygon(world,key,row),n=p.length;let x=0,z=0,area=0;
     for(let i=0;i<n;i++){x+=p[i][0];z+=p[i][1];const j=(i+1)%n;area+=(p[i][0]-p[0][0])*(p[j][1]-p[0][1])-(p[j][0]-p[0][0])*(p[i][1]-p[0][1]);}
     const index=gridCell(grid,...worldToGeo(origin,x/n,z/n)),target=index>=0?grid.values[index]/10:0;
     if(target<1.5||target>50){stats.fallback++;continue}
     const weight=Math.max(1,Math.abs(area)*.5);
     if(!groups.has(index))groups.set(index,{target,area:0,weighted:0,items:[]});
     const g=groups.get(index);g.area+=weight;g.weighted+=weight*row[0]/10;g.items.push(row);
   }
 }
 stats.cells=groups.size;
 for(const g of groups.values()){
   const f=Math.max(.55,Math.min(2.3,g.target/(g.weighted/g.area)));
   for(const row of g.items){const next=Math.round(Math.max(2.5,Math.min(18,row[0]/10*f))*10);stats.changed+=Number(next!==row[0]);row[0]=next;stats.calibrated++}
 }
 return stats;
}
