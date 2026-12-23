import bpy, math, os
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
def material(name,c):
 m=bpy.data.materials.new(name); m.diffuse_color=(*c,1); return m
snow=material("Snow",(.85,.92,1)); red=material("Red",(.65,.04,.06)); wood=material("Wood",(.28,.12,.05)); gold=material("Gold",(.95,.55,.1))
def cube(name,loc,scale,mat):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc); o=bpy.context.object; o.name=name; o.scale=scale; o.data.materials.append(mat); return o
cube("Snow base",(0,0,-.15),(6,6,.3),snow)
cube("Cottage",(0,0,1),(2,2,2),wood)
for x,a in [(-.55,-.65),(.55,.65)]:
 o=cube("Roof",(x,0,2.35),(1.5,2.5,.18),red); o.rotation_euler.y=a
 o=cube("Roof snow",(x,0,2.48),(1.5,2.5,.12),snow); o.rotation_euler.y=a
cube("Door",(0,-1.02,.55),(.55,.08,1.1),red)
for x in [-.65,.65]: cube("Window",(x,-1.03,1.3),(.4,.08,.45),gold)
bpy.ops.export_scene.gltf(filepath="/app/output/cottage.glb",export_format="GLB")
bpy.ops.object.camera_add(location=(5,-8,5)); cam=bpy.context.object; cam.rotation_euler=(Vector((0,0,1))-cam.location).to_track_quat('-Z','Y').to_euler()
s=bpy.context.scene; s.camera=cam; s.render.engine='CYCLES'; s.cycles.samples=8; s.cycles.device='CPU'; s.cycles.use_denoising=False; s.render.resolution_x=480; s.render.resolution_y=360; s.render.resolution_percentage=100
s.world=bpy.data.worlds.new("Winter sky"); s.world.color=(.3,.3,.3)
bpy.ops.object.light_add(type='AREA',location=(2,-4,6)); bpy.context.object.data.energy=900; bpy.context.object.data.shape='DISK'; bpy.context.object.data.size=5
s.render.filepath="/app/output/preview.png"; bpy.ops.render.render(write_still=True)
