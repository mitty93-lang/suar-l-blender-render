import bpy, math, sys, json, random
random.seed(42)
from pathlib import Path
from mathutils import Vector
out=Path("/app/output")
def mat(n,c):
 m=bpy.data.materials.new(n); m.diffuse_color=(*c,1); m.use_nodes=True; p=m.node_tree.nodes.get("Principled BSDF"); p.inputs["Base Color"].default_value=(*c,1); p.inputs["Roughness"].default_value=.38 if n=="Gold" else .72; p.inputs["Metallic"].default_value=.75 if n=="Gold" else 0; return m
def detail_material(m):
 if m.name not in ("Timber","Fur","Snow","Pine"): return
 nt=m.node_tree; p=nt.nodes.get("Principled BSDF")
 tex=nt.nodes.new("ShaderNodeTexNoise"); tex.inputs["Scale"].default_value=18 if m.name=="Snow" else 7; tex.inputs["Detail"].default_value=4
 coord=nt.nodes.new("ShaderNodeTexCoord"); mapping=nt.nodes.new("ShaderNodeVectorMath"); mapping.operation="MULTIPLY"; mapping.inputs[1].default_value=(3,3,.35) if m.name=="Timber" else (1,1,1)
 nt.links.new(coord.outputs["Generated"],mapping.inputs[0]); nt.links.new(mapping.outputs[0],tex.inputs["Vector"])
 ramp=nt.nodes.new("ShaderNodeValToRGB"); base=m.diffuse_color
 for i,factor in enumerate((.55,1.25)): ramp.color_ramp.elements[i].color=tuple(min(1,v*factor) for v in base[:3])+(1,)
 nt.links.new(tex.outputs["Fac"],ramp.inputs[0]); nt.links.new(ramp.outputs[0],p.inputs["Base Color"])
 bump=nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value=.22; bump.inputs["Distance"].default_value=.025
 nt.links.new(tex.outputs["Fac"],bump.inputs["Height"]); nt.links.new(bump.outputs[0],p.inputs["Normal"])
def part(n,p,s,m,shape="cube"):
 if shape=="sphere": bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=12,location=p)
 elif shape=="cone": bpy.ops.mesh.primitive_cone_add(vertices=32,location=p)
 else: bpy.ops.mesh.primitive_cube_add(size=1,location=p)
 o=bpy.context.object;o.name=n;o.scale=s;o.data.materials.append(m)
 if shape=="sphere":
  for f in o.data.polygons:f.use_smooth=True
 if shape=="cube":
  bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); b=o.modifiers.new("Soft crafted edges","BEVEL"); b.width=.035; b.segments=3; o.modifiers.new("Weighted normals","WEIGHTED_NORMAL")
 return o
def rod(n,a,b,r,m):
 a,b=Vector(a),Vector(b); d=b-a; bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=r,depth=d.length,location=(a+b)/2); o=bpy.context.object; o.name=n; o.rotation_euler=d.to_track_quat("Z","Y").to_euler(); o.data.materials.append(m); return o
def build(kind):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 snow=mat("Snow",(.9,.95,1)); wood=mat("Timber",(.25,.09,.035)); red=mat("Crimson",(.65,.025,.04)); gold=mat("Gold",(.9,.55,.12)); green=mat("Pine",(.035,.22,.12)); brown=mat("Fur",(.45,.22,.09)); dark=mat("Dark",(.045,.025,.02))
 if kind=="tree":
  part("Trunk",(0,0,.5),(.3,.3,1),wood)
  for i in range(4):
   z=1+i*.65;r=1.2-i*.22
   part("Pine tier",(0,0,z),(r,r,.65),green,"cone")
   part("Snow tier",(0,0,z+.12),(r*.78,r*.78,.54),snow,"cone")
  for j in range(9):
   z=.75+j*.28; radius=1.15*(1-j/11)
   for k in range(16):
    a=k*math.tau/16+j*.35; x,y=math.cos(a),math.sin(a)
    rod("Pine bough",(0,0,z+.35),(x*radius,y*radius,z),.055,green)
    for q in range(1,5):
     t=q/5; p=(x*radius*t,y*radius*t,z+.35*(1-t))
     for side in [-1,1]:
      rod("Needle spray",p,(p[0]+.22*math.cos(a+side*.65),p[1]+.22*math.sin(a+side*.65),p[2]-.08),.023,green)
    if k%4==0: part("Glass bauble",(x*radius,y*radius,z-.07),(.075,.075,.075),red if j%2 else gold,"sphere")
  for k in range(5):
   a=math.pi/2+k*math.tau/5; b=a+math.tau/5*2
   rod("Star ray",(.0,0,3.6),(.25*math.cos(a),0,3.6+.25*math.sin(a)),.045,gold)
   rod("Star outline",(.25*math.cos(a),0,3.6+.25*math.sin(a)),(.25*math.cos(b),0,3.6+.25*math.sin(b)),.035,gold)
 elif kind=="player":
  skin=mat("Skin",(.62,.36,.23)); coat=mat("Coat",(.035,.18,.29))
  bpy.ops.object.armature_add(location=(0,0,0)); rig=bpy.context.object;rig.name="PlayerRig"
  bpy.ops.object.mode_set(mode="EDIT"); bones=rig.data.edit_bones; bones.remove(bones[0])
  specs=[("root",(0,0,0),(0,0,.2),None),("hips",(0,0,.85),(0,0,1.05),"root"),("spine",(0,0,1.05),(0,0,1.48),"hips"),("head",(0,0,1.48),(0,0,1.83),"spine")]
  for side,x in [("L",1),("R",-1)]:
   specs.extend([("arm."+side,(x*.23,0,1.43),(x*.43,0,1.16),"spine"),("forearm."+side,(x*.43,0,1.16),(x*.48,0,.94),"arm."+side),("leg."+side,(x*.13,0,.9),(x*.13,0,.48),"hips"),("shin."+side,(x*.13,0,.48),(x*.13,0,.09),"leg."+side)])
  for n,a,b,parent in specs:
   bone=bones.new(n);bone.head=a;bone.tail=b
   if parent:bone.parent=bones[parent]
  bpy.ops.object.mode_set(mode="OBJECT")
  def bind(o,n):
   g=o.vertex_groups.new(name=n);g.add(list(range(len(o.data.vertices))),1,"REPLACE")
   mod=o.modifiers.new("Skin","ARMATURE");mod.object=rig;o.parent=rig
  trim=mat("Shearling",(.83,.76,.62)); leather=mat("Leather",(.12,.075,.045)); hair=mat("Hair",(.12,.055,.025)); iris=mat("Iris",(.08,.24,.19)); white=mat("Eye white",(.88,.87,.8))
  def ell(n,p,scale,m,bone):
   o=part(n,p,scale,m,"sphere");bind(o,bone);return o
  def ring(n,p,major,minor,m,bone,scale=(1,1,1)):
   bpy.ops.mesh.primitive_torus_add(major_segments=32,minor_segments=8,location=p,major_radius=major,minor_radius=minor)
   o=bpy.context.object;o.name=n;o.scale=scale;o.data.materials.append(m)
   for face in o.data.polygons:face.use_smooth=True
   bind(o,bone)
  ell("Tailored parka",(0,0,1.23),(.235,.145,.31),coat,"spine")
  ell("Shoulder yoke",(0,0,1.42),(.27,.15,.13),coat,"spine")
  ring("Shearling collar",(0,0,1.49),.135,.035,trim,"spine",(1.15,.95,1))
  ring("Waist belt",(0,0,1.06),.19,.025,leather,"spine",(1,.73,1))
  for x in [-.115,.115]:
   ell("Pocket flap",(x,-.134,1.17),(.078,.022,.055),leather,"spine")
  for z in [1.12,1.21,1.30,1.39]:
   ell("Brass fastening",(0,-.151,z),(.017,.012,.017),gold,"spine")
  ell("Belt buckle",(0,-.15,1.06),(.045,.025,.035),gold,"spine")
  ell("Backpack",(0,.15,1.25),(.17,.09,.22),leather,"spine")
  for x in [-.13,.13]:
   ell("Harness strap",(x,-.13,1.32),(.024,.018,.16),leather,"spine")
  bind(part("Pelvis",(0,0,.95),(.22,.15,.17),dark,"sphere"),"hips")
  ell("Face",(0,-.008,1.65),(.118,.108,.155),skin,"head")
  ell("Jaw",(0,-.018,1.59),(.092,.09,.084),skin,"head")
  ell("Nose bridge",(0,-.105,1.65),(.025,.036,.043),skin,"head")
  ell("Nose tip",(0,-.133,1.63),(.031,.024,.022),skin,"head")
  ell("Lower lip",(0,-.101,1.584),(.042,.014,.012),mat("Lip",(.38,.14,.11)),"head")
  ell("Hair cap",(0,.025,1.73),(.126,.115,.095),hair,"head")
  for x in [-.055,.055]:
   ell("Eye white",(x,-.101,1.678),(.032,.019,.018),white,"head")
   ell("Iris",(x,-.119,1.678),(.014,.009,.015),iris,"head")
   ell("Pupil",(x,-.126,1.678),(.007,.004,.009),dark,"head")
   ell("Brow",(x,-.102,1.708),(.035,.012,.009),hair,"head")
   ell("Ear",(x*2.05,0,1.65),(.025,.032,.045),skin,"head")
  ell("Wool cap",(0,.014,1.78),(.137,.125,.085),coat,"head")
  ring("Cap ribbed brim",(0,.01,1.755),.12,.018,trim,"head",(1.05,.95,1))
  ell("Cap pompom",(0,.018,1.866),(.043,.043,.043),trim,"head")
  for n,a,b,parent in specs[4:]:
   mid=(Vector(a)+Vector(b))/2; length=(Vector(b)-Vector(a)).length
   o=ell(n,mid,(.078 if "arm" in n else .092,.077 if "arm" in n else .085,length*.61),coat if "arm" in n else dark,n)
   o.rotation_euler=(Vector(b)-Vector(a)).to_track_quat("Z","Y").to_euler()
  for side,x in [("L",1),("R",-1)]:
   ell("Boot",(x*.13,-.065,.09),(.092,.15,.085),leather,"shin."+side)
   ell("Boot sole",(x*.13,-.065,.035),(.097,.155,.025),dark,"shin."+side)
   ring("Boot cuff",(x*.13,0,.19),.087,.018,trim,"shin."+side)
   ell("Glove",(x*.48,0,.94),(.065,.055,.085),leather,"forearm."+side)
   ell("Glove thumb",(x*.44,-.035,.96),(.028,.033,.048),leather,"forearm."+side)
  rig.animation_data_create()
  for clip,amp,frames in [("Idle",.035,60),("Walk",.45,30),("Run",.8,20),("Jump",.55,30),("Interact",.3,36)]:
   action=bpy.data.actions.new(clip);rig.animation_data.action=action
   for frame in [1,1+frames//4,1+frames//2,1+3*frames//4,1+frames]:
    phase=(frame-1)/frames*math.tau
    for bone in rig.pose.bones:
     bone.rotation_mode="XYZ";bone.rotation_euler=(0,0,0);bone.location=(0,0,0)
     if bone.name.startswith(("arm.","leg.","shin.")):
      sign=1 if bone.name.endswith(".L") else -1
      bone.rotation_euler.x=amp*math.sin(phase)*sign*(-1 if bone.name.startswith("arm.") else 1)
     if clip=="Jump" and bone.name=="root":bone.location.y=.35*math.sin(phase/2)
     if clip=="Interact" and bone.name=="arm.R":bone.rotation_euler.x=-1.2*math.sin(phase/2)
     bone.keyframe_insert(data_path="rotation_euler",frame=frame,group=bone.name)
     bone.keyframe_insert(data_path="location",frame=frame,group=bone.name)
   rig.animation_data.action=None
   track=rig.animation_data.nla_tracks.new();track.name=clip;track.strips.new(clip,1,action);track.mute=True
  for track in rig.animation_data.nla_tracks:track.mute=False
  bpy.context.scene.render.fps=30
  bpy.context.scene.frame_set(1)
 elif kind=="reindeer":
  part("Body",(0,0,1.25),(.48,.85,.48),brown,"sphere")
  part("Neck",(0,-.65,1.65),(.26,.32,.58),brown,"sphere")
  part("Head",(0,-.88,2.02),(.31,.45,.31),brown,"sphere")
  part("Nose",(0,-1.28,1.97),(.15,.16,.15),red,"sphere")
  for x in [-.32,.32]:
   for y in [-.5,.5]:
    rod("Upper leg",(x,y,1.2),(x,y+.09,.62),.105,brown)
    rod("Lower leg",(x,y+.09,.62),(x,y,.2),.065,brown)
    part("Hoof",(x,y,.13),(.2,.25,.25),dark)
   part("Eye",(x*.85,-1.05,2.1),(.06,.07,.07),dark,"sphere")
   part("Ear",(x,-.75,2.25),(.18,.12,.24),brown,"sphere")
   sign=1 if x>0 else -1
   pts=[(x,-.75,2.2),(x*1.5,-.65,2.5),(x*2,-.55,2.8),(x*2.2,-.45,3.05)]
   for i in range(3): rod("Antler beam",pts[i],pts[i+1],.055-i*.01,wood)
   for i in [1,2]: rod("Antler tine",pts[i],(pts[i][0]+sign*.12,pts[i][1]-.25,pts[i][2]+.28),.028,wood)
  part("Chest ruff",(0,-.58,1.48),(.3,.28,.43),snow,"sphere")
  part("Tail",(0,.78,1.45),(.18,.28,.18),brown,"sphere")
 elif kind=="sleigh":
  part("Chassis",(0,0,.65),(1.5,2.5,.25),red)
  part("Seat",(0,.45,1),(1.25,.65,.35),red)
  part("Back",(0,.85,1.35),(1.4,.2,.9),red)
  for x in [-.7,.7]:
   part("Side",(x,0,1),(.15,2.5,.65),red)
   pts=[(x,-1.65,.65),(x,-1.45,.32),(x,-1.15,.15),(x,.9,.15),(x,1.35,.25)]
   for a,b in zip(pts,pts[1:]): rod("Curved runner",a,b,.065,gold)
   for y in [-1,-.5,0,.5,1]: part("Gilt ornament",(x*1.06,y,1.15),(.045,.095,.095),gold,"sphere")
   for y in [-.8,.8]:part("Support",(x,y,.4),(.12,.12,.5),gold)
 elif kind=="observatory":
  part("Tower",(0,0,1.3),(1.6,1.6,2.6),wood)
  part("Dome",(0,0,2.6),(.95,.95,.65),snow,"sphere")
  for j in range(12):
   z=.12+j*.2
   for k in range(8):
    x=-.7+k*.2
    part("Masonry joint",(x,-.805,z),(.18,.025,.015),dark)
  for k in range(12):
   a=k*math.tau/12
   rod("Dome rib",(.9*math.cos(a),.9*math.sin(a),2.6),(0,0,3.24),.025,gold)
  part("Door",(0,-.81,.55),(.55,.08,1.1),red)
  for x in [-.5,.5]:part("Window",(x,-.82,1.8),(.3,.08,.5),gold)
 else:
  part("Walls",(0,0,1),(2,2,2),wood)
  for x,a in [(-.55,-.65),(.55,.65)]:
   o=part("Roof",(x,0,2.35),(1.5,2.5,.18),red);o.rotation_euler.y=a
   o=part("Roof snow",(x,0,2.48),(1.5,2.5,.12),snow);o.rotation_euler.y=a
  for j in range(12):
   z=.08+j*.16
   for sign in [-1,1]:
    spans=[(-1,1)]
    if sign==-1:
     holes=[]
     if z<1.13: holes.append((-.32,.32))
     if 1.04<z<1.56: holes.extend([(-.91,-.39),(.39,.91)])
     spans=[]; left=-1
     for lo,hi in sorted(holes):
      if lo>left: spans.append((left,lo))
      left=max(left,hi)
     if left<1: spans.append((left,1))
    for lo,hi in spans:
     rod("Log course",(lo,sign*1.01,z),(hi,sign*1.01,z),.075,wood)
    rod("Log course",(sign*1.01,-1,z),(sign*1.01,1,z),.075,wood)
  for x in [-.65,.65]:
   for dx in [-.23,.23]: part("Window jamb",(x+dx,-1.09,1.3),(.065,.09,.55),snow)
   for dz in [-.25,.25]: part("Window lintel",(x,-1.09,1.3+dz),(.52,.09,.065),snow)
   part("Mullion",(x,-1.1,1.3),(.035,.09,.48),wood)
  part("Chimney",(.65,.55,2.65),(.35,.38,1.1),wood)
  part("Chimney cap",(.65,.55,3.22),(.48,.48,.12),snow)
  part("Door",(0,-1.09,.55),(.55,.12,1.1),red)
  for x in [-.32,.32]: part("Door jamb",(x,-1.13,.57),(.08,.15,1.16),snow)
  part("Door lintel",(0,-1.13,1.15),(.72,.15,.09),snow)
  part("Door handle",(.18,-1.17,.57),(.045,.045,.045),gold,"sphere")
  part("Threshold",(0,-1.18,.05),(.78,.38,.1),dark)
  for i in range(7):
   part("Door plank seam",(-.24+i*.08,-1.157,.55),(.008,.009,1.03),dark)
  for x in [-.65,.65]:
   part("Window sill",(x,-1.16,1.02),(.57,.22,.09),snow)
  for x in [-.94,.94]:
   for j in range(5):
    z=.24+j*.36
    part("Corner peg",(x,-1.09,z),(.055,.035,.055),dark,"sphere")
  for j in range(7):
   for k in range(5):
    x=-.16+k*.07; z=2.48+j*.095
    part("Chimney brick seam",(.65+x,.354,z),(.008,.012,.075),dark)
  for x in [-.8,-.4,0,.4,.8]:
   part("Foundation stone",(x,-1.04,.07),(.36,.16,.14),dark)
  rod("Snow ridge",(0,-1.27,2.96),(0,1.27,2.96),.09,snow)
  for z in [2.72,2.88,3.04]:
   part("Chimney mortar",(.65,.35,z),(.35,.025,.018),dark)
  for x in [-.65,.65]:
   part("Rear window",(x,1.09,1.3),(.42,.12,.46),gold)
   for dx in [-.23,.23]: part("Rear jamb",(x+dx,1.13,1.3),(.065,.09,.55),snow)
   for dz in [-.25,.25]: part("Rear lintel",(x,1.13,1.3+dz),(.52,.09,.065),snow)
  for x in [-.65,.65]:part("Window",(x,-1.03,1.3),(.4,.08,.45),gold)
def qualify(kind):
 meshes=[o for o in bpy.context.scene.objects if o.type=="MESH"]
 assert meshes and all(len(o.data.polygons)>0 for o in meshes)
 assert all(all(math.isfinite(v) for v in o.matrix_world.translation) for o in meshes)
 return {"asset":kind,"meshes":len(meshes),"polygons":sum(len(o.data.polygons) for o in meshes)}
kind=sys.argv[-1]
build(kind)
for m in bpy.data.materials: detail_material(m)
report=qualify(kind)
if kind=="player":
 rig=bpy.data.objects["PlayerRig"]
 assert len(rig.data.bones)==12
 assert len(rig.animation_data.nla_tracks)==5
 report["rig"]={"bones":len(rig.data.bones),"clips":[t.name for t in rig.animation_data.nla_tracks]}
report["quality"]={"visual_review":"required","procedural_surface_detail":True,"geometry_checks":[]}
if kind=="cottage":
 for o in bpy.context.scene.objects:
  if o.name.startswith("Log course"):
   from mathutils import Vector
   corners=[o.matrix_world@Vector(v) for v in o.bound_box]
   xmin,xmax=min(v.x for v in corners),max(v.x for v in corners)
   ymin,ymax=min(v.y for v in corners),max(v.y for v in corners)
   zmin,zmax=min(v.z for v in corners),max(v.z for v in corners)
   if ymin< -0.95 and ymax<-.85 and zmin<1.05 and zmax>.12:
    assert xmax<=-.27 or xmin>=.27, "Door obstructed by timber"
 report["quality"]["geometry_checks"].append("door clearance")
bpy.ops.wm.save_as_mainfile(filepath=str(out/(kind+".blend")))
bpy.ops.export_scene.gltf(filepath=str(out/(kind+".glb")),export_format="GLB")
if kind=="player":
 import struct
 raw=(out/(kind+".glb")).read_bytes(); size=struct.unpack_from("<I",raw,12)[0]; doc=json.loads(raw[20:20+size])
 assert doc.get("skins"), "Missing skin"
 assert set(["Idle","Walk","Run","Jump","Interact"]).issubset({a["name"] for a in doc.get("animations",[])}), "Missing animation clips"
 report["export_validation"]={"skins":len(doc["skins"]),"animations":[a["name"] for a in doc["animations"]]}
s=bpy.context.scene;s.render.engine="CYCLES";s.cycles.samples=24;s.cycles.device="CPU"; s.cycles.use_denoising=False;s.render.resolution_x=800;s.render.resolution_y=600;s.render.resolution_percentage=100
s.world=bpy.data.worlds.new("Sky");s.world.color=(.3,.3,.3)
bpy.ops.object.light_add(type="AREA",location=(2,-4,6));bpy.context.object.data.energy=900;bpy.context.object.data.size=5
bpy.ops.object.light_add(type="AREA",location=(-4,2,5));bpy.context.object.data.energy=650;bpy.context.object.data.size=4
bpy.ops.object.camera_add(location=(5,-8,5));cam=bpy.context.object;s.camera=cam
for label,pos in [("front",(5,-8,5)),("back",(-5,8,5))]:
 cam.location=pos;cam.rotation_euler=(Vector((0,0,1.5))-cam.location).to_track_quat("-Z","Y").to_euler()
 s.render.filepath=str(out/(kind+"-"+label+".png"));bpy.ops.render.render(write_still=True)
(out/(kind+".json")).write_text(json.dumps(report))
