// SPDX-License-Identifier: LicenseRef-NULLIFY-Attribution-1.0
import * as T from './assets/three.module.js';
import {Physics,createNPC,questState,WorldRegistry} from './runtime.js';
import {skyClock,weatherLabel,weatherGameplay,navigationCue} from './weather-world.js';
import {winterClimate} from './climate.js';
import {copy,validateProject,sceneOf} from './project.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const validNumber=x=>typeof x==='number'&&Number.isFinite(x);
const transform=(x)=>({...copy(x.transform),visible:true});
const M=(tr)=>new T.Matrix4().compose(new T.Vector3(...tr.position),new T.Quaternion().setFromEuler(new T.Euler(...tr.rotation.map(v=>v*Math.PI/180))),new T.Vector3(...tr.scale));
export function worldMatrix(id,scene,transforms,cache=new Map()){
 if(cache.has(id))return cache.get(id);
 const e=scene.entities.find(x=>x.id===id);if(!e)throw Error('Unknown entity transform');
 const m=M(transforms?.[id]??e.transform);if(e.parent!==null)m.premultiply(worldMatrix(e.parent,scene,transforms,cache));cache.set(id,m);return m;
}
export function worldPosition(id,scene,transforms){return new T.Vector3().setFromMatrixPosition(worldMatrix(id,scene,transforms)).toArray()}
export function createCollision(scene){
 const boxes=[];const matrices=new Map();
 for(const e of scene.entities){const c=e.components.collider;if(c){const size=new T.Vector3(...c.size).multiplyScalar(.5);const box=new T.Box3(size.clone().negate(),size);box.applyMatrix4(worldMatrix(e.id,scene,null,matrices));boxes.push({id:e.id,box})}}
 return (x,z,r=.2,excluded=null)=>boxes.some(({id,box:b})=>id!==excluded&&x+r>b.min.x&&x-r<b.max.x&&z+r>b.min.z&&z-r<b.max.z);
}
export function initialGame(p){return {schema:'synthic.world-engine.play.v1',projectId:p.id,sceneId:p.activeScene,credits:0,scenes:{}}}
export function sanitizeState(p,state){
 if(!state||state.schema!=='synthic.world-engine.play.v1'||state.projectId!==p.id||!p.scenes.some(s=>s.id===state.sceneId))throw Error('Save belongs to another project');
 const c=initialGame(p);c.sceneId=state.sceneId;c.credits=0;
 for(const s of p.scenes){
  const item=state.scenes?.[s.id];if(!item)continue;
  const by=new Map(s.entities.map(e=>[e.id,e]));
  const visits=Array.isArray(item.visits)?[...new Set(item.visits.filter(v=>by.get(v)?.components.interaction?.kind==='collect'||by.get(v)?.components.interaction?.kind==='talk'))]:[];
  const completed=Array.isArray(item.completed)?s.quests.filter(q=>item.completed.includes(q.id)&&q.steps.every(v=>visits.includes(v))).map(q=>q.id):[];
  c.credits+=s.quests.filter(q=>completed.includes(q.id)).reduce((a,q)=>a+q.reward,0);
  const pos=item.position;
  c.scenes[s.id]={visits,completed,position:Array.isArray(pos)&&pos.length===3&&pos.every(validNumber)?[clamp(pos[0],-s.environment.bounds,s.environment.bounds),clamp(pos[1],-.1,20),clamp(pos[2],-s.environment.bounds,s.environment.bounds)]:null};
 }
 return c;
}
export class Simulation {
 constructor(project,saved=null){this.project=validateProject(project);this.registry=new WorldRegistry();this.project.scenes.forEach(s=>this.registry.register(s.id,{locations:s.entities.map(e=>({id:e.id})),scene:s}));this.state=saved?sanitizeState(this.project,saved):initialGame(this.project);this.acc=0;this.time=0;this.message='Ready';this.enter(this.state.sceneId)}
 enter(id){
  this.scene=this.registry.load(id).scene;this.state.sceneId=id;this.acc=0;this.time=0;
  this.save=this.state.scenes[id]??={visits:[],completed:[],position:null};this.transforms=Object.fromEntries(this.scene.entities.map(e=>[e.id,transform(e)]));
  this.player=this.scene.entities.find(e=>e.components.player);this.blocked=createCollision(this.scene);
  if(this.player&&this.save.position&&!this.blocked(this.save.position[0],this.save.position[2],this.player.components.player.radius,this.player.id))this.transforms[this.player.id].position=[...this.save.position];
  this.climate=winterClimate(this.scene.environment.seed);this.mode=this.scene.environment.mode;
  if(this.mode!=='clear')this.climate.setMode(this.mode);
  this.effects={traction:1,exposure:0};this.sky=skyClock(0);this.weather=null;
  this.physics=new Map();
  this.bodies=new Map();this.npcs=new Map();
  for(const e of this.scene.entities){
   const pos=this.transforms[e.id].position;
   if(e.components.rigidBody){const c=e.components.rigidBody;const world=new Physics((x,z)=>this.blocked(x,z,c.radius,e.id)||Math.abs(x)>this.scene.environment.bounds-c.radius||Math.abs(z)>this.scene.environment.bounds-c.radius);this.physics.set(e.id,world);this.bodies.set(e.id,world.add({x:pos[0],y:pos[1],z:pos[2],vx:c.velocity[0],vy:c.velocity[1],vz:c.velocity[2],radius:c.radius,bounce:c.bounce}))}
   if(e.components.npc){const c=e.components.npc;this.npcs.set(e.id,createNPC(c.route,c.speed))}
   if(e.components.interaction?.kind==='collect'&&this.save.visits.includes(e.id))this.transforms[e.id].visible=false;
  }
  this.message='Entered '+this.scene.name;
 }
 setWeather(mode){if(!['clear','auto','snow','blizzard','rain','fog','sleet','calm'].includes(mode))return false;this.mode=mode;if(mode!=='clear')this.climate.setMode(mode);return true}
 playerPosition(){return this.player?this.transforms[this.player.id].position:null}
 advance(dt,input={}){
  if(!validNumber(dt)||dt<0)throw Error('Invalid frame delta');
  const bounded=Math.min(.2,dt);this.acc+=bounded;
  while(this.acc>=1/60){this.acc-=1/60;this.tick(1/60,input)}
  return this.frame();
 }
 tick(h,input){
  this.time+=h;this.sky=skyClock(this.time);
  const w=this.mode==='clear'?{temperature:18,snow:0,rain:0,sleet:0,fog:0,wind:.05,drift:0,cloud:0}:this.climate.tick(h);
  this.weather={state:{...w},label:this.mode==='clear'?'Clear skies':weatherLabel(w),...weatherGameplay(w)};
  this.effects={traction:this.weather.traction,exposure:this.weather.exposure};
  if(this.player){const pos=this.playerPosition(),c=this.player.components.player,bounds=this.scene.environment.bounds;
   let dx=clamp(validNumber(input.x)?input.x:0,-1,1),dz=clamp(validNumber(input.z)?input.z:0,-1,1),l=Math.max(1,Math.hypot(dx,dz)),speed=c.speed*(input.sprint?1.5:1)*this.effects.traction;
   const x=clamp(pos[0]+dx/l*speed*h,-bounds+c.radius,bounds-c.radius),z=clamp(pos[2]+dz/l*speed*h,-bounds+c.radius,bounds-c.radius);
   if(!this.blocked(x,pos[2],c.radius,this.player.id))pos[0]=x;if(!this.blocked(pos[0],z,c.radius,this.player.id))pos[2]=z;
   if(Math.hypot(dx,dz)>.001)this.transforms[this.player.id].rotation[1]=Math.atan2(dx,dz)*180/Math.PI;
   this.save.position=[...pos];
  }
  for(const world of this.physics.values())world.step(h);for(const [id,b] of this.bodies)this.transforms[id].position=[b.x,b.y,b.z];
  for(const [id,n] of this.npcs){const tr=this.transforms[id],ox=n.p.x,oz=n.p.z;n.step(h,(x,z)=>this.blocked(x,z,.2,id));tr.position[0]=n.p.x;tr.position[2]=n.p.z;if(Math.hypot(n.p.x-ox,n.p.z-oz)>.001)tr.rotation[1]=Math.atan2(n.p.x-ox,n.p.z-oz)*180/Math.PI}
  for(const e of this.scene.entities){const c=e.components.script;if(!c)continue;const tr=this.transforms[e.id];if(c.kind==='spin')tr.rotation[1]=e.transform.rotation[1]+this.time*c.speed*180/Math.PI;if(c.kind==='bob')tr.position[1]=e.transform.position[1]+Math.sin(this.time*c.speed)*c.amplitude}
 }
 near(){if(!this.player)return[];const pos=this.playerPosition();
  return this.scene.entities.filter(e=>e.components.interaction&&this.transforms[e.id].visible).map(e=>({entity:e,distance:Math.hypot(...(()=>{const a=worldPosition(e.id,this.scene,this.transforms);return [a[0]-pos[0],a[2]-pos[2]]})())})).filter(v=>v.distance<=v.entity.components.interaction.radius).sort((a,b)=>a.distance-b.distance||a.entity.id.localeCompare(b.entity.id))
 }
 interact(id=null){
  const nearest=this.near(),n=id===null?nearest[0]:nearest.find(v=>v.entity.id===id);
  if(!n)return {ok:false,message:'Move closer to an interaction'};
  const e=n.entity,c=e.components.interaction;
  if(c.kind==='portal'){this.enter(c.targetScene);return {ok:true,portal:true,message:c.message}}
  if(this.save.visits.includes(e.id)){this.message=c.message;return {ok:true,repeated:true,message:c.message};}
  const related=this.scene.quests.filter(q=>q.steps.includes(e.id)&&!this.save.completed.includes(q.id));
  if(related.some(q=>q.steps.find(v=>!this.save.visits.includes(v))!==e.id)){this.message='Complete earlier quest steps first';return {ok:false,message:this.message}}
  this.save.visits.push(e.id);if(c.kind==='collect')this.transforms[e.id].visible=false;
  const completes=[];
  for(const q of related){if(questState(this.save.visits,q.steps.map(id=>({id}))).complete&&!this.save.completed.includes(q.id)){this.save.completed.push(q.id);this.state.credits+=q.reward;completes.push(q.id)}}
  this.message=c.message+(completes.length?' · Quest complete!':'');return {ok:true,completed:completes,message:this.message};
 }
 frame(){
  const quests=this.scene.quests.map(q=>{const s=questState(this.save.visits,q.steps.map(id=>({id}))),next=q.steps.find(v=>!this.save.visits.includes(v));let cue=null;if(next&&this.player){const to=worldPosition(next,this.scene,this.transforms),p=this.playerPosition();cue=navigationCue({x:p[0],z:p[2]},{x:to[0],z:to[2]})}
   return {id:q.id,name:q.name,complete:s.complete,progress:s.collected,total:s.total,next:next?this.scene.entities.find(e=>e.id===next)?.name:null,cue}});
  return {sceneId:this.scene.id,transforms:this.transforms,weather:this.weather,sky:this.sky,mode:this.mode,quests,credits:this.state.credits,message:this.message,near:this.near().map(v=>({id:v.entity.id,name:v.entity.name,kind:v.entity.components.interaction.kind}))}
 }
 saveState(){return copy(this.state)}
}
