// SPDX-License-Identifier: LicenseRef-NULLIFY-Attribution-1.0
import * as T from './assets/three.module.js';
import {GLTFLoader} from './assets/loaders/GLTFLoader.js';
import {clone as cloneRig} from './assets/utils/SkeletonUtils.js';
import {b64Decode,validateAssets,parseGLB,sha256} from './project.js';
import {worldPosition} from './simulation.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function geometry(r){const rounded=r.shape==='sphere'?new T.SphereGeometry(.5,20,12):r.shape==='cylinder'?new T.CylinderGeometry(.5,.5,1,20):r.shape==='cone'?new T.ConeGeometry(.5,1,20):r.shape==='plane'?new T.PlaneGeometry(1,1):new T.BoxGeometry(1,1,1);
 if(r.shape==='plane')rounded.rotateX(-Math.PI/2);rounded.scale(...r.size);return rounded}
function free(root){root?.traverse(o=>{if(o.isMesh||o.isLine||o.isPoints){o.geometry?.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m?.dispose()}})}
export class Viewport{
 constructor(canvas,{onSelect=()=>{},onError=()=>{}}={}){
  this.canvas=canvas;this.onSelect=onSelect;this.onError=onError;this.generation=0;this.yaw=.8;this.pitch=.72;this.zoom=18;this.focus=new T.Vector3();this.mode='editor';this.groups=new Map();this.mixers=[];this.selected=null;this.drag=null;this.clock=0;this.pending=Promise.resolve();
  try{this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:true});this.renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio||1,1.5));this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.shadowMap.enabled=false;this.camera=new T.PerspectiveCamera(49,1,.1,500)}catch(e){this.renderer=null;this.ctx=canvas.getContext('2d');onError('WebGL unavailable; top-view rendering enabled')}
  canvas.addEventListener('pointerdown',e=>{this.drag={x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY};canvas.setPointerCapture?.(e.pointerId)});
  canvas.addEventListener('pointermove',e=>{if(!this.drag)return;this.yaw-=(e.clientX-this.drag.lastX)*.008;this.pitch=clamp(this.pitch+(e.clientY-this.drag.lastY)*.006,.25,1.35);this.drag.lastX=e.clientX;this.drag.lastY=e.clientY});
  canvas.addEventListener('pointerup',e=>{const d=this.drag;this.drag=null;if(d&&this.mode==='editor'&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<5)this.pick(e)});
  canvas.addEventListener('pointercancel',()=>this.drag=null);
  canvas.addEventListener('wheel',e=>{e.preventDefault();this.zoom=clamp(this.zoom*Math.exp(e.deltaY*.001),4,80)},{passive:false});
 }
 async setScene(project,scene,mode='editor'){
  const gen=++this.generation;this.project=project;this.sceneDef=scene;this.mode=mode;this.groups=new Map();this.mixers=[];this.clock=0;this.focus.set(0,0,0);this.zoom=mode==='editor'?18:12;
  if(!this.renderer)return;
  free(this.world);this.world=new T.Scene();this.world.background=new T.Color(scene.environment.sky);
  this.ambient=new T.HemisphereLight('#e6f5ff','#293d3f',1.3);this.sun=new T.DirectionalLight('#fff4db',2.2);this.sun.position.set(8,14,6);this.world.add(this.ambient,this.sun);
  const b=scene.environment.bounds;
  const ground=new T.Mesh(new T.PlaneGeometry(b*2,b*2),new T.MeshStandardMaterial({color:scene.environment.ground,roughness:1}));
  ground.rotation.x=-Math.PI/2;ground.position.y=-.02;this.world.add(ground);
  const grid=new T.GridHelper(b*2,Math.min(60,Math.round(b*2)),'#98b6bd','#526a69');grid.position.y=.015;grid.material.transparent=true;grid.material.opacity=mode==='editor'?.45:.12;this.world.add(grid);
  this.world.fog=null;
  const pts=new Float32Array(210*3);for(let i=0;i<210;i++){pts[i*3]=(Math.sin(i*78.233)*47233%1)*b*2-b;pts[i*3+1]=i%19*.6;pts[i*3+2]=(Math.sin(i*23.17)*52123%1)*b*2-b;}
  // A deterministic visual layer, independent of the simulation state.
  this.particles=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({color:'#ebf7ff',size:.09,transparent:true,opacity:.5,depthWrite:false}));this.particles.geometry.setAttribute('position',new T.BufferAttribute(pts,3));this.particles.visible=false;this.world.add(this.particles);
  for(const e of scene.entities){const g=new T.Group();g.name=e.name;g.userData.entityId=e.id;this.groups.set(e.id,g)}
  for(const e of scene.entities){const g=this.groups.get(e.id);(e.parent===null?this.world:this.groups.get(e.parent)).add(g)}
  const loaders=[];
  for(const e of scene.entities){
   const r=e.components.render,g=this.groups.get(e.id);if(!r)continue;
   if(r.shape==='asset'){
    const a=project.assets.find(x=>x.id===r.assetId);
    const placeholder=new T.Mesh(new T.BoxGeometry(...r.size),new T.MeshStandardMaterial({color:r.color,wireframe:true}));placeholder.userData.entityId=e.id;g.add(placeholder);
    loaders.push((async()=>{try{const bytes=b64Decode(a.data);if(await sha256(bytes)!==a.sha256)throw Error('Asset digest mismatch');parseGLB(bytes);
      const loader=new GLTFLoader(),glb=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
      if(gen!==this.generation){free(glb.scene);return}
      const model=cloneRig(glb.scene);model.traverse(o=>{if(o.isMesh)o.userData.entityId=e.id});const box=new T.Box3().setFromObject(model),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3()),m=Math.max(...size.toArray());
      if(!Number.isFinite(m)||m<=0)throw Error('Invalid GLB model bounds');
      const inner=new T.Group();model.position.sub(center);inner.add(model);inner.scale.set(r.size[0]/m,r.size[1]/m,r.size[2]/m);g.remove(placeholder);placeholder.geometry.dispose();placeholder.material.dispose();g.add(inner);
      if(r.clip){const clip=glb.animations.find(a=>a.name===r.clip);if(!clip)throw Error('Animation clip not found: '+r.clip);const mixer=new T.AnimationMixer(model);mixer.clipAction(clip).play();this.mixers.push(mixer)}
    }catch(err){if(gen===this.generation)this.onError('GLB '+e.name+': '+err.message)}})());
   }else{const mesh=new T.Mesh(geometry(r),new T.MeshStandardMaterial({color:r.color,roughness:.82,metalness:.05,side:T.DoubleSide}));mesh.userData.entityId=e.id;g.add(mesh)}
  }
  this.apply(null);this.pending=Promise.all(loaders);await this.pending;
 }
 apply(frame,dt=0){
  if(!this.sceneDef)return;
  this.frame=frame;this.clock+=dt;
  if(!this.renderer){this.draw2D(frame);return}
  for(const e of this.sceneDef.entities){const g=this.groups.get(e.id),tr=frame?.transforms?.[e.id]??e.transform;if(!g)continue;g.position.fromArray(tr.position);g.rotation.set(...tr.rotation.map(v=>v*Math.PI/180));g.scale.fromArray(tr.scale);g.visible=tr.visible!==false}
  for(const m of this.mixers)m.update(clamp(dt,0,.12));
  if(frame?.weather){const w=frame.weather.state;
   this.particles.visible=w.snow+w.rain+w.sleet>.1;this.particles.material.opacity=clamp(w.snow+w.rain+w.sleet,0,.85);this.particles.material.size=.04+.1*w.snow;
   if(this.particles.visible){const a=this.particles.geometry.attributes.position.array,b=this.sceneDef.environment.bounds;for(let i=0;i<a.length;i+=3){a[i]+=dt*(w.wind||0)*.5;a[i+1]-=dt*(.8+3*(w.rain||0));if(a[i]>b)a[i]=-b;if(a[i+1]<0)a[i+1]=10;}this.particles.geometry.attributes.position.needsUpdate=true;}
   const day=frame.sky?.daylight??.6;this.ambient.intensity=.8+day*.7;this.sun.intensity=.6+day*1.9;this.world.background.set(this.sceneDef.environment.sky).lerp(new T.Color('#21304f'),(1-day)*.45);
   this.world.fog=w.fog>.08?new T.FogExp2(this.world.background,.018+.045*w.fog):null;
  }
  if(this.mode==='play'){const p=this.sceneDef.entities.find(e=>e.components.player);if(p){const a=frame?.transforms?.[p.id]?.position??p.transform.position;this.focus.lerp(new T.Vector3(a[0],.7,a[2]),clamp(dt*8,.05,1))}}
  else if(this.selected){const g=this.groups.get(this.selected);if(g){const v=new T.Vector3();g.getWorldPosition(v);this.focus.lerp(v,clamp(dt*10,.06,1))}}
  const w=Math.max(1,this.canvas.clientWidth),h=Math.max(1,this.canvas.clientHeight),size=this.renderer.getSize(new T.Vector2());if(size.x!==w||size.y!==h){this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix()}
  this.camera.position.set(this.focus.x+Math.cos(this.yaw)*Math.cos(this.pitch)*this.zoom,this.focus.y+Math.sin(this.pitch)*this.zoom,this.focus.z+Math.sin(this.yaw)*Math.cos(this.pitch)*this.zoom);this.camera.lookAt(this.focus);
  if(this.outline){this.world.remove(this.outline);this.outline.geometry.dispose();this.outline.material.dispose();this.outline=null}
  if(this.mode==='editor'&&this.selected&&this.groups.has(this.selected)){const box=new T.Box3().setFromObject(this.groups.get(this.selected));if(!box.isEmpty()){this.outline=new T.Box3Helper(box,'#ffb858');this.world.add(this.outline)}}
  this.renderer.render(this.world,this.camera);
 }
 pick(e){
  if(!this.sceneDef)return;
  if(!this.renderer){const r=this.canvas.getBoundingClientRect(),scale=Math.min(r.width,r.height)/(this.sceneDef.environment.bounds*2),x=(e.clientX-r.left-r.width/2)/scale,z=(e.clientY-r.top-r.height/2)/scale;let hit=this.sceneDef.entities.map(q=>({q,d:Math.hypot(worldPosition(q.id,this.sceneDef)[0]-x,worldPosition(q.id,this.sceneDef)[2]-z)})).sort((a,b)=>a.d-b.d)[0];if(hit&&hit.d<2)this.onSelect(hit.q.id);return}
  const r=this.canvas.getBoundingClientRect(),mouse=new T.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),ray=new T.Raycaster();ray.setFromCamera(mouse,this.camera);
  for(const hit of ray.intersectObjects([...this.groups.values()],true)){if(hit.object.userData.entityId){this.onSelect(hit.object.userData.entityId);return}}
 }
 draw2D(frame){
  const ctx=this.ctx;if(!ctx)return;const w=this.canvas.clientWidth,h=this.canvas.clientHeight;if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h}
  const b=this.sceneDef.environment.bounds,scale=Math.min(w,h)/(b*2);ctx.fillStyle=this.sceneDef.environment.sky;ctx.fillRect(0,0,w,h);ctx.fillStyle=this.sceneDef.environment.ground;ctx.fillRect(w/2-b*scale,h/2-b*scale,2*b*scale,2*b*scale);
  for(const e of this.sceneDef.entities){const tr=frame?.transforms?.[e.id]??e.transform,r=e.components.render;if(!r||tr.visible===false)continue;const p=worldPosition(e.id,this.sceneDef,frame?.transforms);ctx.fillStyle=r.color;const x=w/2+p[0]*scale,y=h/2+p[2]*scale;ctx.fillRect(x-r.size[0]*scale/2,y-r.size[2]*scale/2,r.size[0]*scale,r.size[2]*scale);if(e.id===this.selected){ctx.strokeStyle='#ffbb66';ctx.lineWidth=2;ctx.strokeRect(x-r.size[0]*scale/2-2,y-r.size[2]*scale/2-2,r.size[0]*scale+4,r.size[2]*scale+4)}}
 }
}
