// Synthicsoft Labs: portable world registry, fixed-step simulation and quests.
export class WorldRegistry {
 constructor(){this.worlds=new Map()}
 register(id,definition){if(!id||!Array.isArray(definition.locations))throw Error('Invalid world');this.worlds.set(id,definition);return this}
 load(id){if(!this.worlds.has(id))throw Error('Unknown world '+id);return this.worlds.get(id)}
}
export class Physics {
 constructor(blocked=()=>false){this.blocked=blocked;this.bodies=[];this.acc=0}
 add(body){const b={x:0,y:0,z:0,vx:0,vy:0,vz:0,radius:.2,bounce:.15,...body};this.bodies.push(b);return b}
 step(dt){this.acc+=Math.min(.12,Math.max(0,dt));while(this.acc>=1/60){this.acc-=1/60;for(const b of this.bodies){const h=1/60;b.vy-=9.81*h;for(const [p,v] of [['x','vx'],['z','vz']]){const n=b[p]+b[v]*h;if(!this.blocked(p==='x'?n:b.x,p==='z'?n:b.z))b[p]=n;else b[v]*=-b.bounce}b.y+=b.vy*h;if(b.y<b.radius){b.y=b.radius;b.vy=Math.abs(b.vy)<.3?0:-b.vy*b.bounce;b.vx*=.96;b.vz*=.96}}}}
}
export function createNPC(route,speed=.7){let i=0;const p={x:route[0][0],z:route[0][1]};return {p,step(dt,blocked=()=>false){const [x,z]=route[i],d=Math.hypot(x-p.x,z-p.z);if(d<.12){i=(i+1)%route.length;return}const k=Math.min(1,speed*dt/d),nx=p.x+(x-p.x)*k,nz=p.z+(z-p.z)*k;if(!blocked(nx,nz)){p.x=nx;p.z=nz}else i=(i+1)%route.length}}}
export function questState(visited,locations){return {total:locations.length,collected:locations.filter(l=>visited.includes(l.id)).length,complete:locations.every(l=>visited.includes(l.id))}}
