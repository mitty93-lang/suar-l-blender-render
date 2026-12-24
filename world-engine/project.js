// SPDX-License-Identifier: LicenseRef-NULLIFY-Attribution-1.0
// Adam Joseph Rivers, CEO & Founder, Synthicsoft Labs LLC.
export const VERSION='1.0.0';
export const CREDIT='Adam Joseph Rivers · CEO & Founder · Synthicsoft Labs LLC';
export const SCHEMA='synthic.world-engine.project.v1';
export const PIPELINE_BASE='f29e502b220c4fb678ed8b80fd6ed6a2c146a42d';
export const PIPELINE_KINDS=['player','cottage','tree','reindeer','sleigh','observatory'];
export const MAX_ASSET=16*1024*1024, MAX_PROJECT=48*1024*1024;
const ident=/^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;
const digest=/^[a-f0-9]{64}$/;
const colors=/^#[0-9a-fA-F]{6}$/;
export const copy=x=>JSON.parse(JSON.stringify(x));
const fail=(msg)=>{throw new Error(msg)};
function obj(x,msg){if(!x||typeof x!=='object'||Array.isArray(x))fail(msg);return x}
function only(x,keys,msg){obj(x,msg);for(const k of Object.keys(x))if(!keys.includes(k))fail(msg+': unexpected '+k)}
function id(x,msg){if(typeof x!=='string'||(!ident.test(x)||(x==='prototype'||Object.prototype.hasOwnProperty.call(Object.prototype,x))))fail(msg);return x}
function str(x,msg,max=120){if(typeof x!=='string'||x.length===0||x.length>max||/[\x00-\x1f\x7f]/.test(x))fail(msg);return x}
function num(x,min,max,msg){if(typeof x!=='number'||!Number.isFinite(x)||x<min||x>max)fail(msg);return x}
function integer(x,min,max,msg){if(!Number.isSafeInteger(x))fail(msg);return num(x,min,max,msg)}
function arr(x,max,msg){if(!Array.isArray(x)||x.length>max)fail(msg);return x}
function vec(x,min,max,msg){if(!Array.isArray(x)||x.length!==3)fail(msg);x.forEach(v=>num(v,min,max,msg));return x}
function choice(x,values,msg){if(!values.includes(x))fail(msg);return x}
function color(x,msg){if(!colors.test(x))fail(msg);return x}
function uniq(xs,msg){const seen=new Set();for(const x of xs){if(seen.has(x))fail(msg);seen.add(x)}return seen}
export function parse(text){if(typeof text!=='string'||text.length>MAX_PROJECT)fail('Project exceeds maximum serialized size');return JSON.parse(text)}
export function entity(id_,name,position=[0,0,0],components={render:{shape:'box',color:'#7ca8d1',size:[1,1,1]}}){
 return {id:id_,name,parent:null,transform:{position,rotation:[0,0,0],scale:[1,1,1]},components}
}
export function scene(id_,name){return {id:id_,name,environment:{mode:'clear',seed:12345,bounds:18,ground:'#243e43',sky:'#95b7d0'},entities:[],quests:[]}}
export function newProject(name='Untitled world'){
 const s=scene('scene-1','Scene 1');s.entities.push(entity('player','Player',[0,0.5,4],{render:{shape:'sphere',color:'#f3c55f',size:[1,1,1]},player:{speed:3,radius:0.4}}));
 return validateProject({schema:SCHEMA,version:VERSION,id:'project-'+Date.now().toString(36),name,activeScene:s.id,assets:[],scenes:[s]});
}
export function validateProject(raw){
 const p=copy(raw);only(p,['schema','version','id','name','activeScene','assets','scenes'],'Project');
 if(p.schema!==SCHEMA||p.version!==VERSION)fail('Unsupported project schema/version');
 id(p.id,'Project ID');str(p.name,'Project name');
 const assets=arr(p.assets,64,'Asset registry');let assetTotal=0;
 const assetIds=uniq(assets.map(a=>id(a.id,'Asset ID')),'Duplicate asset ID');
 for(const a of assets){
  only(a,['id','name','kind','filename','bytes','sha256','data','source','rights','qualification'],'Asset');
  str(a.name,'Asset name');choice(a.kind,['glb'],'Asset kind');str(a.filename,'Asset filename');
  if(!/^[^/\\]{1,120}\.glb$/i.test(a.filename))fail('Invalid GLB filename');
  integer(a.bytes,20,MAX_ASSET,'Asset bytes');assetTotal+=a.bytes;
  if(typeof a.data!=='string'||a.data.length!==Math.ceil(a.bytes/3)*4||!/^[A-Za-z0-9+/]*={0,2}$/.test(a.data)||!digest.test(a.sha256))fail('Invalid embedded asset bytes/digest');
  str(a.source,'Asset provenance',300);str(a.rights,'Asset rights declaration',300);
  if(a.qualification!==null){only(a.qualification,['pipelineVersion','kind','status','visualReview','base'],'Pipeline qualification');
   if(a.qualification.pipelineVersion!=='0.3.0'||a.qualification.base!==PIPELINE_BASE||!PIPELINE_KINDS.includes(a.qualification.kind)||a.qualification.status!=='structural_pass'||a.qualification.visualReview!=='required')fail('Invalid pipeline qualification');
  }
 }
 if(assetTotal>32*1024*1024)fail('Project asset budget exceeded');
 const scenes=arr(p.scenes,24,'Scenes');if(!scenes.length)fail('Project requires a scene');
 const sceneIds=uniq(scenes.map(s=>id(s.id,'Scene ID')),'Duplicate scene ID');
 if(!sceneIds.has(p.activeScene))fail('Unknown active scene');
 for(const s of scenes){
  only(s,['id','name','environment','entities','quests'],'Scene');str(s.name,'Scene name');
  const e=s.environment;only(e,['mode','seed','bounds','ground','sky'],'Environment');
  choice(e.mode,['clear','auto','snow','blizzard','rain','fog','sleet','calm'],'Weather mode');integer(e.seed,0,0xffffffff,'Weather seed');num(e.bounds,5,100,'Scene bounds');color(e.ground,'Ground color');color(e.sky,'Sky color');
  const es=arr(s.entities,400,'Entities');const eids=uniq(es.map(x=>id(x.id,'Entity ID')),'Duplicate entity ID');const by=new Map(es.map(e=>[e.id,e]));let players=0;
  for(const x of es){
   only(x,['id','name','parent','transform','components'],'Entity');str(x.name,'Entity name');
   if(x.parent!==null&&!eids.has(x.parent))fail('Unknown parent');
   only(x.transform,['position','rotation','scale'],'Transform');vec(x.transform.position,-500,500,'Position');vec(x.transform.rotation,-36000,36000,'Rotation');vec(x.transform.scale,.05,100,'Scale');
   const c=x.components;only(c,['render','player','collider','rigidBody','npc','interaction','script'],'Components');
   if(c.render){
    only(c.render,['shape','color','size','assetId','clip'],'Render component');choice(c.render.shape,['box','sphere','cylinder','cone','plane','asset'],'Render shape');color(c.render.color,'Render color');vec(c.render.size,.05,100,'Render size');
    if(c.render.shape==='asset'&&!assetIds.has(c.render.assetId))fail('Unknown render asset');
    if(c.render.shape!=='asset'&&(c.render.assetId!==undefined||c.render.clip!==undefined))fail('Primitive cannot have GLB fields');
    if(c.render.clip!==undefined)str(c.render.clip,'Animation clip',100);
   }
   if(c.player){only(c.player,['speed','radius'],'Player component');num(c.player.speed,.2,12,'Player speed');num(c.player.radius,.1,3,'Player radius');players++}
   if(c.collider){only(c.collider,['size'],'Collider');vec(c.collider.size,.05,100,'Collider size')}
   if(c.rigidBody){only(c.rigidBody,['radius','bounce','velocity'],'Rigid body');num(c.rigidBody.radius,.05,5,'Body radius');num(c.rigidBody.bounce,0,.95,'Bounce');vec(c.rigidBody.velocity,-20,20,'Velocity')}
   if(c.npc){only(c.npc,['speed','route'],'NPC');num(c.npc.speed,.1,10,'NPC speed');arr(c.npc.route,40,'NPC route');if(c.npc.route.length<2)fail('NPC needs two route points');c.npc.route.forEach(v=>{if(!Array.isArray(v)||v.length!==2)fail('NPC route point');v.forEach(q=>num(q,-e.bounds,e.bounds,'NPC route bounds'))})}
   if([c.player,c.rigidBody,c.npc].filter(Boolean).length>1)fail('Only one motion controller per entity');
   if(c.collider&&(c.player||c.rigidBody||c.npc||c.script))fail('Colliders are static; moving entities use their motion radius');
   if(x.parent!==null&&(c.player||c.rigidBody||c.npc))fail('Moving entities must be scene roots');
   if(c.interaction){
    only(c.interaction,['kind','radius','message','targetScene'],'Interaction');choice(c.interaction.kind,['collect','talk','portal'],'Interaction kind');num(c.interaction.radius,.2,8,'Interaction radius');str(c.interaction.message,'Interaction message',240);
    if(c.interaction.kind==='portal'){if(!sceneIds.has(c.interaction.targetScene)||c.interaction.targetScene===s.id)fail('Invalid portal destination')}else if(c.interaction.targetScene!==undefined)fail('Unexpected portal destination');
   }
   if(c.script){only(c.script,['kind','speed','amplitude'],'Script');choice(c.script.kind,['spin','bob'],'Script type');num(c.script.speed,-10,10,'Script speed');num(c.script.amplitude,0,3,'Script amplitude');if(c.player||c.npc||c.rigidBody)fail('Animation scripts cannot override moving transforms')}
   let ancestors=new Set([x.id]),parent=x.parent;
   while(parent!==null){if(ancestors.has(parent))fail('Entity hierarchy cycle');ancestors.add(parent);const ancestor=by.get(parent);if(c.collider&&(ancestor?.components.player||ancestor?.components.rigidBody||ancestor?.components.npc||ancestor?.components.script))fail('Static collider cannot descend from moving entity');parent=ancestor?.parent??null}
  }
  if(players>1)fail('Each scene supports one player');
  const quests=arr(s.quests,64,'Quests');uniq(quests.map(q=>id(q.id,'Quest ID')),'Duplicate quest ID');const assignedTargets=new Set();
  for(const q of quests){only(q,['id','name','steps','reward'],'Quest');str(q.name,'Quest title');arr(q.steps,80,'Quest steps');if(!q.steps.length)fail('Quest needs steps');uniq(q.steps,'Duplicate quest target');for(const step of q.steps){if(assignedTargets.has(step))fail('Quest target cannot be shared by different quests');assignedTargets.add(step);const goal=by.get(step);if(!goal?.components.interaction||goal.components.interaction.kind==='portal')fail('Quest target must be a collect/talk interaction')}integer(q.reward,0,100000,'Quest reward')}
 }
 for(const s of scenes)for(const e of s.entities)if(e.components.interaction?.kind==='portal'&&!scenes.find(t=>t.id===e.components.interaction.targetScene)?.entities.some(x=>x.components.player))fail('Portal destination needs a player');
 return p;
}
export function sceneOf(p,id_=p.activeScene){const s=p.scenes.find(x=>x.id===id_);if(!s)fail('Unknown scene');return s}
export function unusedId(ids,prefix){const used=new Set(ids);let n=1;while(used.has(prefix+'-'+n))n++;return prefix+'-'+n}
export function addScene(p,name){p=copy(p);const s=scene(unusedId(p.scenes.map(s=>s.id),'scene'),name);s.entities.push(entity('player','Player',[0,.5,4],{render:{shape:'sphere',color:'#f3c55f',size:[1,1,1]},player:{speed:3,radius:.4}}));p.scenes.push(s);p.activeScene=s.id;return validateProject(p)}
export function deleteScene(p,id_){p=copy(p);if(p.scenes.length<2)fail('Cannot delete last scene');if(p.scenes.some(s=>s.entities.some(e=>e.components.interaction?.targetScene===id_)))fail('A portal references this scene');p.scenes=p.scenes.filter(s=>s.id!==id_);if(p.activeScene===id_)p.activeScene=p.scenes[0].id;return validateProject(p)}
export function addEntity(p,template='box'){
 p=copy(p);const s=sceneOf(p),k=unusedId(s.entities.map(x=>x.id),template);
 let e=entity(k,'New '+template,[0,.5,0]);
 if(template==='player')e.components={render:{shape:'sphere',color:'#f3c55f',size:[1,1,1]},player:{speed:3,radius:.4}};
 else if(template==='wall')e.components={render:{shape:'box',color:'#627080',size:[3,2,1]},collider:{size:[3,2,1]}};
 else if(template==='npc')e.components={render:{shape:'cylinder',color:'#7ce8c5',size:[.8,1.6,.8]},npc:{speed:1,route:[[-2,0],[2,0],[2,-2]]},interaction:{kind:'talk',radius:2,message:'Hello, traveler.'}};
 else if(template==='collectible')e.components={render:{shape:'sphere',color:'#ffd369',size:[.6,.6,.6]},interaction:{kind:'collect',radius:1.8,message:'Item collected.'},script:{kind:'bob',speed:2,amplitude:.2}};
 else if(template==='physics')e.components={render:{shape:'sphere',color:'#83b9fc',size:[.8,.8,.8]},rigidBody:{radius:.4,bounce:.55,velocity:[1,0,0]}},e.transform.position=[0,4,0];
 else if(template==='portal'){if(p.scenes.length<2)fail('Add a destination scene first');e.components={render:{shape:'cylinder',color:'#a17ce8',size:[1.2,.7,1.2]},interaction:{kind:'portal',radius:2,message:'Travel',targetScene:p.scenes.find(x=>x.id!==s.id).id}}}
 s.entities.push(e);return {project:validateProject(p),entityId:k}
}
export function deleteEntity(p,id_){p=copy(p);const s=sceneOf(p);if(s.entities.some(x=>x.parent===id_))fail('Reparent child entities first');if(s.quests.some(q=>q.steps.includes(id_)))fail('Quest references this entity');s.entities=s.entities.filter(e=>e.id!==id_);return validateProject(p)}
export function saveJSON(p){return JSON.stringify(validateProject(p),null,2)}
export function b64Decode(s){const bin=atob(s),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u}
export function b64Encode(bytes){let out='';for(let i=0;i<bytes.length;i+=16384)out+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(out)}
export async function sha256(bytes){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')}
export function parseGLB(bytes){
 const u=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);if(u.length<20||u.length>MAX_ASSET)fail('Invalid GLB byte size');
 const v=new DataView(u.buffer,u.byteOffset,u.byteLength);
 if(v.getUint32(0,true)!==0x46546c67||v.getUint32(4,true)!==2||v.getUint32(8,true)!==u.length)fail('Invalid GLB header');
 let j=null,bin=0,binStart=0,pos=12,seen=[];
 while(pos<u.length){if(pos+8>u.length)fail('Truncated GLB chunk');const len=v.getUint32(pos,true),type=v.getUint32(pos+4,true);pos+=8;if(len%4||len>u.length-pos)fail('Invalid GLB chunk length');seen.push(type);
  if(type===0x4e4f534a){if(j||seen.length!==1)fail('Invalid GLB JSON chunk order');j=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(u.subarray(pos,pos+len)).trim())}
  else if(type===0x004e4942){if(bin||!j)fail('Unexpected GLB binary chunk');bin=len;binStart=pos}
  else fail('Unsupported GLB chunk');pos+=len;
 }
 if(!j||!bin||j.asset?.version!=='2.0'||!Array.isArray(j.scenes)||!j.scenes.length||!Array.isArray(j.nodes)||j.nodes.length>2000||!Array.isArray(j.meshes)||!j.meshes.length)fail('GLB needs mesh scenes and embedded binary data');
 if(j.extensionsRequired?.length)fail('GLB requires unsupported extensions');
 if(!Array.isArray(j.buffers)||j.buffers.length!==1||j.buffers[0].uri!==undefined||!Number.isSafeInteger(j.buffers[0].byteLength)||j.buffers[0].byteLength<1||j.buffers[0].byteLength>bin||bin-j.buffers[0].byteLength>3)fail('Only one embedded GLB buffer supported');
 if((j.images||[]).some(im=>im.uri!==undefined||!Number.isInteger(im.bufferView)||!['image/png','image/jpeg'].includes(im.mimeType)))fail('Only embedded PNG/JPEG images supported');
 const views=j.bufferViews||[],accessors=j.accessors||[];
 if(views.length>5000||accessors.length>10000)fail('GLB complexity limit');
 for(const w of views){if(w.buffer!==0||!Number.isSafeInteger(w.byteLength)||w.byteLength<1||!Number.isSafeInteger(w.byteOffset||0)||(w.byteOffset||0)<0||(w.byteOffset||0)+w.byteLength>j.buffers[0].byteLength)fail('GLB buffer view out of bounds')}
 const comps={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT2:4,MAT3:9,MAT4:16},sizes={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4};
 for(const a of accessors){const w=views[a.bufferView],size=sizes[a.componentType],arity=comps[a.type],offset=a.byteOffset||0;
  if(a.sparse||!w||!size||!arity||!Number.isSafeInteger(a.count)||a.count<1||a.count>2e6||!Number.isSafeInteger(offset)||offset<0)fail('Unsupported or invalid GLB accessor');
  const stride=w.byteStride||size*arity;if(!Number.isSafeInteger(stride)||stride<size*arity||offset+(a.count-1)*stride+size*arity>w.byteLength)fail('GLB accessor out of bounds');
 }
 let primitives=0,vertices=0;
 for(const m of j.meshes)for(const p of m.primitives||[]){const a=accessors[p.attributes?.POSITION];if(!a||a.type!=='VEC3'||a.componentType!==5126||p.mode!==undefined&&p.mode!==4)fail('Only uncompressed triangular mesh primitives supported');if(p.indices!==undefined){const ix=accessors[p.indices];if(!ix||ix.type!=='SCALAR'||![5121,5123,5125].includes(ix.componentType)||ix.normalized===true||ix.count%3!==0)fail('Invalid GLB mesh indices');const iw=views[ix.bufferView],size=sizes[ix.componentType],start=binStart+(iw.byteOffset||0)+(ix.byteOffset||0),stride=iw.byteStride||size;for(let i=0;i<ix.count;i++){const offset=start+i*stride,index=size===1?v.getUint8(offset):size===2?v.getUint16(offset,true):v.getUint32(offset,true);if(index>=a.count)fail('GLB mesh index out of range');}}else if(a.count%3!==0)fail('Invalid GLB mesh vertex count');for(const n of Object.values(p.attributes||{}))if(!accessors[n])fail('Invalid GLB mesh attribute');const w=views[a.bufferView],start=binStart+(w.byteOffset||0)+(a.byteOffset||0),stride=w.byteStride||12;for(let i=0;i<a.count;i++)for(let k=0;k<3;k++)if(!Number.isFinite(v.getFloat32(start+i*stride+k*4,true)))fail('Non-finite mesh vertex');primitives++;vertices+=a.count;}
 if(!primitives||primitives>1000||vertices>1500000)fail('GLB mesh complexity exceeded');
 const visit=(i,stack=new Set(),visited=new Set())=>{if(!Number.isInteger(i)||i<0||i>=j.nodes.length||stack.has(i)||stack.size>100||visited.has(i))fail('Invalid GLB node hierarchy');visited.add(i);const n=j.nodes[i];if(n.mesh!==undefined&&!j.meshes[n.mesh])fail('GLB node mesh unavailable');const next=new Set(stack);next.add(i);for(const q of n.children||[])visit(q,next,visited)};
 for(const s of j.scenes){if(!Array.isArray(s.nodes))fail('Invalid GLB scene');const visited=new Set();s.nodes.forEach(n=>visit(n,new Set(),visited))}
 return {json:j,bytes:u.length,primitives,vertices,animations:(j.animations||[]).map(a=>a.name??'Unnamed animation')};
}
export async function validateAssets(p){for(const a of p.assets){const b=b64Decode(a.data);if(b.length!==a.bytes||await sha256(b)!==a.sha256)fail('Asset digest mismatch: '+a.name);parseGLB(b)}return p}
export async function importAsset(p,{bytes,filename,name,rights,source='User-selected local file',qualification=null}){
 p=copy(p);const u=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);parseGLB(u);str(rights,'Rights declaration required',300);
 const a={id:unusedId(p.assets.map(x=>x.id),'asset'),name:name||filename,kind:'glb',filename,bytes:u.length,sha256:await sha256(u),data:b64Encode(u),source,rights,qualification};
 p.assets.push(a);return {project:validateProject(p),assetId:a.id};
}
export async function importPipelineAsset(p,{status,kind,bytes,rights,filename=kind+'.glb'}){
 if(!PIPELINE_KINDS.includes(kind))fail('Unknown SUARL pipeline kind');
 const item=status?.assets?.[kind],f=item?.files?.[kind+'.glb'];
 const u=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
 if(item?.status!=='structural_pass'||!f||u.length!==f.bytes||await sha256(u)!==f.sha256)fail('SUARL status and file digest do not match a structural pass');
 for(const n of [kind+'.blend',kind+'-front.png',kind+'-back.png',kind+'.json'])if(!item.files[n]||!Number.isSafeInteger(item.files[n].bytes)||item.files[n].bytes<1||!digest.test(item.files[n].sha256))fail('Incomplete SUARL file manifest');
 return importAsset(p,{bytes:u,filename,name:kind,rights,source:'SUARL Blender Render /status structural receipt',qualification:{pipelineVersion:'0.3.0',kind,status:'structural_pass',visualReview:'required',base:PIPELINE_BASE}});
}
export function handoff(p){p=validateProject(p);return {schema:'synthic.world-engine.asset-handoff.v1',project:p.id,version:VERSION,producer:{repository:'mitty93-lang/suar-l-blender-render',base:PIPELINE_BASE,pipelineVersion:'0.3.0',endpoint:'/status',stages:['generate','geometry_validate','export','render_two_views','file_validate','visual_review']},assets:p.assets.map(({data,...a})=>a),policy:'Local asset intake only; structural pass is not artistic acceptance. No pipeline remote scene submission.'}}
export function demoProjects(){
 const p={schema:SCHEMA,version:VERSION,id:'studio-examples',name:'World Engine example worlds',activeScene:'field-lab',assets:[],scenes:[]};
 const s=scene('field-lab','Botanical field lab');s.environment={mode:'auto',seed:420,bounds:14,ground:'#426b55',sky:'#9bcfd0'};
 const t=scene('orbital-depot','Orbital depot');t.environment={mode:'clear',seed:812,bounds:14,ground:'#28344a',sky:'#485678'};
 const player=(at)=>entity('player','Surveyor',at,{render:{shape:'sphere',color:'#f0cb64',size:[.85,.85,.85]},player:{speed:4,radius:.4}});
 const block=(i,n,at,size,c)=>entity(i,n,at,{render:{shape:'box',color:c,size},collider:{size}});
 const portal=(id_,at,to)=>entity(id_,'Transit beacon',at,{render:{shape:'cylinder',color:'#9872df',size:[1.1,.8,1.1]},interaction:{kind:'portal',radius:2,message:'Travel to the next world',targetScene:to},script:{kind:'spin',speed:.4,amplitude:0}});
 const collect=(i,n,at,c)=>entity(i,n,at,{render:{shape:'sphere',color:c,size:[.65,.65,.65]},interaction:{kind:'collect',radius:1.6,message:n+' recorded'},script:{kind:'bob',speed:2,amplitude:.22}});
 const a=entity('lab-frame','Laboratory assembly',[-4,0,-1],{}),child=entity('lab-roof','Observation canopy',[0,2.2,0],{render:{shape:'box',color:'#7cc9a1',size:[3,.2,2]}});child.parent='lab-frame';
 s.entities.push(player([0,.5,5]),a,child,block('lab-wall','Lab bench',[-4,.6,-1],[3,1.2,1.5],'#586b55'),block('plant-bed','Planter',[4,.45,-2],[3,.9,2],'#445e3e'),collect('sample-a','Amber seed',[-1,1,-1],'#f9c85c'),collect('sample-b','Blue seed',[4,1,2],'#55b7e4'),entity('guide','Field researcher',[-4,.8,3],{render:{shape:'cylinder',color:'#1dcfa7',size:[.8,1.6,.8]},npc:{speed:.7,route:[[-4,3],[-4,4],[-3,4]]},interaction:{kind:'talk',radius:2.2,message:'Samples logged. Use the transit beacon.'}}),entity('wind-ball','Weather marker',[1,4,-3],{render:{shape:'sphere',color:'#81ccf0',size:[.8,.8,.8]},rigidBody:{radius:.4,bounce:.6,velocity:[1,0,0]}}),portal('beacon',[0,.5,-7],t.id));
 s.quests.push({id:'field-survey',name:'Collect both samples and report to the researcher',steps:['sample-a','sample-b','guide'],reward:25});
 t.entities.push(player([0,.5,5]),block('cargo-left','Cargo platform',[-3,.5,-2],[2,1,3],'#6785a2'),block('cargo-right','Cargo platform',[3,.5,-2],[2,1,3],'#a27b62'),collect('signal','Signal crystal',[0,1,0],'#98cdf5'),entity('robot','Maintenance robot',[4,.8,3],{render:{shape:'cylinder',color:'#c1e0eb',size:[.9,1.6,.9]},npc:{speed:1,route:[[4,3],[5,3],[5,4]]},interaction:{kind:'talk',radius:2.2,message:'Depot signal restored.'}}),portal('return-beacon',[0,.5,-7],s.id));
 t.quests.push({id:'depot-signal',name:'Recover the signal and check in with maintenance',steps:['signal','robot'],reward:15});
 p.scenes.push(s,t);return validateProject(p);
}
