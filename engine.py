import bpy, math, sys, json
from pathlib import Path
from mathutils import Vector
out=Path("/app/output")
def mat(n,c):
 m=bpy.data.materials.new(n); m.diffuse_color=(*c,1); return m
def part(n,p,s,m,shape="cube"):
 if shape=="sphere": bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=12,location=p)
 elif shape=="cone": bpy.ops.mesh.primitive_cone_add(vertices=32,location=p)
 else: bpy.ops.mesh.primitive_cube_add(size=1,location=p)
 o=bpy.context.object;o.name=n;o.scale=s;o.data.materials.append(m)
 if shape=="sphere":
  for f in o.data.polygons:f.use_smooth=True
 return o
def build(kind):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 snow=mat("Snow",(.9,.95,1)); wood=mat("Timber",(.25,.09,.035)); red=mat("Crimson",(.65,.025,.04)); gold=mat("Gold",(.9,.55,.12)); green=mat("Pine",(.035,.22,.12)); brown=mat("Fur",(.45,.22,.09)); dark=mat("Dark",(.045,.025,.02))
 if kind=="tree":
  part("Trunk",(0,0,.5),(.3,.3,1),wood)
  for i in range(4):
   z=1+i*.65;r=1.2-i*.22
   part("Pine tier",(0,0,z),(r,r,.65),green,"cone")
   part("Snow tier",(0,0,z+.12),(r*.78,r*.78,.54),snow,"cone")
  part("Star",(0,0,3.6),(.18,.18,.24),gold,"sphere")
 elif kind=="reindeer":
  part("Body",(0,0,1.25),(.48,.85,.48),brown,"sphere")
  part("Neck",(0,-.65,1.65),(.26,.32,.58),brown,"sphere")
  part("Head",(0,-.88,2.02),(.31,.45,.31),brown,"sphere")
  part("Nose",(0,-1.28,1.97),(.15,.16,.15),red,"sphere")
  for x in [-.32,.32]:
   for y in [-.5,.5]:
    part("Leg",(x,y,.65),(.15,.18,1.1),brown)
    part("Hoof",(x,y,.13),(.2,.25,.25),dark)
   part("Eye",(x*.85,-1.05,2.1),(.06,.07,.07),dark,"sphere")
   part("Ear",(x,-.75,2.25),(.18,.12,.24),brown,"sphere")
   o=part("Antler",(x,-.75,2.55),(.09,.09,.65),wood);o.rotation_euler.y=x
   for z in [2.45,2.65]:
    o=part("Tine",(x*1.3,-.75,z),(.35,.08,.08),wood);o.rotation_euler.y=-x
 elif kind=="sleigh":
  part("Chassis",(0,0,.65),(1.5,2.5,.25),red)
  part("Seat",(0,.45,1),(1.25,.65,.35),red)
  part("Back",(0,.85,1.35),(1.4,.2,.9),red)
  for x in [-.7,.7]:
   part("Side",(x,0,1),(.15,2.5,.65),red)
   part("Runner",(x,0,.15),(.12,3,.15),gold)
   for y in [-.8,.8]:part("Support",(x,y,.4),(.12,.12,.5),gold)
 elif kind=="observatory":
  part("Tower",(0,0,1.3),(1.6,1.6,2.6),wood)
  part("Dome",(0,0,2.6),(.95,.95,.65),snow,"sphere")
  part("Door",(0,-.81,.55),(.55,.08,1.1),red)
  for x in [-.5,.5]:part("Window",(x,-.82,1.8),(.3,.08,.5),gold)
 else:
  part("Walls",(0,0,1),(2,2,2),wood)
  for x,a in [(-.55,-.65),(.55,.65)]:
   o=part("Roof",(x,0,2.35),(1.5,2.5,.18),red);o.rotation_euler.y=a
   o=part("Roof snow",(x,0,2.48),(1.5,2.5,.12),snow);o.rotation_euler.y=a
  part("Door",(0,-1.02,.55),(.55,.08,1.1),red)
  for x in [-.65,.65]:part("Window",(x,-1.03,1.3),(.4,.08,.45),gold)
def qualify(kind):
 meshes=[o for o in bpy.context.scene.objects if o.type=="MESH"]
 assert meshes and all(len(o.data.polygons)>0 for o in meshes)
 assert all(all(math.isfinite(v) for v in o.matrix_world.translation) for o in meshes)
 return {"asset":kind,"meshes":len(meshes),"polygons":sum(len(o.data.polygons) for o in meshes)}
kind=sys.argv[-1]
build(kind)
report=qualify(kind)
bpy.ops.wm.save_as_mainfile(filepath=str(out/(kind+".blend")))
bpy.ops.export_scene.gltf(filepath=str(out/(kind+".glb")),export_format="GLB")
s=bpy.context.scene;s.render.engine="CYCLES";s.cycles.samples=8;s.cycles.device="CPU"; s.cycles.use_denoising=False;s.render.resolution_x=480;s.render.resolution_y=360;s.render.resolution_percentage=100
s.world=bpy.data.worlds.new("Sky");s.world.color=(.3,.3,.3)
bpy.ops.object.light_add(type="AREA",location=(2,-4,6));bpy.context.object.data.energy=900;bpy.context.object.data.size=5
bpy.ops.object.camera_add(location=(5,-8,5));cam=bpy.context.object;s.camera=cam
for label,pos in [("front",(5,-8,5)),("back",(-5,8,5))]:
 cam.location=pos;cam.rotation_euler=(Vector((0,0,1.5))-cam.location).to_track_quat("-Z","Y").to_euler()
 s.render.filepath=str(out/(kind+"-"+label+".png"));bpy.ops.render.render(write_still=True)
(out/(kind+".json")).write_text(json.dumps(report))
