// Pure simulation state. Prices and routes are fictional game mechanics, not live service information.
export const TANKS=Object.freeze({car:48,bike:12,bus:110});
export const CONSUMPTION=Object.freeze({car:.085,bike:.034,bus:.26}); // L/km at steady cruise.
export const FUEL_PRICE=220; // fictional PKR per litre
export const STOP_RADIUS=19;
export const BOARD_SECONDS=3;
export class Operations {
 constructor(){this.cash=4500;this.fuel={car:36,bike:9,bus:82.5};this.job=null;this.completed=0;this.engine=true;this.refueling=null;}
 percent(type){return Math.round(100*this.fuel[type]/TANKS[type]);}
 consume(type,distance,dt,throttle){
   if(!this.engine)return;
   const idle=type==='bus'?.0015:type==='bike'?.00015:.0005;
   this.fuel[type]=Math.max(0,this.fuel[type]-Math.max(0,distance)*CONSUMPTION[type]/1000*(throttle?1.28:1)-dt*idle);
   if(this.fuel[type]===0)this.engine=false;
 }
 start(type,stops,vehicle){
   if(!Array.isArray(stops)||stops.length<2||!['bus','taxi'].includes(type))return false;
   if((type==='bus'&&vehicle!=='bus')||(type==='taxi'&&vehicle!=='car'))return false;
   this.job={type,stops:stops.map(p=>({...p})),index:0,boarding:0,passengers:0,reward:0};return true
 }
 cancel(){this.job=null;}
 get target(){return this.job?.stops[this.job.index]??null}
 nearTarget(x,z){const s=this.target;return !!s&&Math.hypot(x-s.x,z-s.z)<=STOP_RADIUS;}
 board(x,z,speed){
   if(!this.job||this.job.boarding||Math.abs(speed)>.55||!this.nearTarget(x,z))return false;
   this.job.boarding=BOARD_SECONDS;return true
 }
 tickJob(x,z,speed,dt){
   const j=this.job;if(!j||!j.boarding)return null;
   if(Math.abs(speed)>.75||!this.nearTarget(x,z)){j.boarding=0;return {kind:'interrupted'}}
   j.boarding=Math.max(0,j.boarding-dt);if(j.boarding>0)return null;
   const stop=j.stops[j.index],last=j.index===j.stops.length-1;
   const riders=j.type==='taxi'?(last?0:2):last?0:Math.min(24,j.passengers+(j.index===0?7:4));
   j.passengers=riders;j.reward+=j.type==='taxi'?(last?1300:0):last?450:220;
   j.index++;
   if(last){const reward=j.reward;this.cash+=reward;this.completed++;this.job=null;return{kind:'complete',stop,reward}}
   return{kind:'next',stop,passengers:riders,target:this.target}
 }
 startFuel(type,name){
   if(this.refueling||this.fuel[type]>=TANKS[type]-.05||this.cash<FUEL_PRICE*.05)return false;
   this.engine=false;this.refueling={type,name,litres:0,paid:0};return true
 }
 tickFuel(dt,stopped,near,type){
   const f=this.refueling;if(!f)return null;
   if(!stopped||!near||f.type!==type){this.refueling=null;return{kind:'interrupted',paid:f.paid,litres:f.litres}}
   const add=Math.min(dt*2.1,TANKS[type]-this.fuel[type],this.cash/FUEL_PRICE);
   this.fuel[type]+=Math.max(0,add);this.cash-=Math.max(0,add)*FUEL_PRICE;f.litres+=Math.max(0,add);f.paid+=Math.max(0,add)*FUEL_PRICE;
   if(this.fuel[type]>=TANKS[type]-.01||this.cash<.1){this.refueling=null;return{kind:'complete',paid:f.paid,litres:f.litres}}
   return null
 }
 recover(type){this.fuel[type]=Math.max(this.fuel[type],TANKS[type]*.15);this.engine=true;this.refueling=null}
}
