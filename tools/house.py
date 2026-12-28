"""A small wooden house by the pool (kodu is Estonian for home), with all light baked in, plus its shadow on the stone.

  blender -b --python tools/house.py -- out_dir [samples]

Writes house.obj (triangles, uv), house.png and shadow.png. Blender X right, Y away from the viewer, Z up.
The sun is the one in src/pool.ts. After Prosegrain's type block (tools/blender/type_block.py there).
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector
a = sys.argv[sys.argv.index("--") + 1:]; out = a[0]; samples = int(a[1]) if len(a) > 1 else 128
SUN = Vector((-0.50, 0.42, 0.76)).normalized(); W, D, H, R = 1.10, 1.30, .78, 1.42       # width, depth, eaves, ridge
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"; sc.cycles.samples = samples; sc.cycles.use_denoising = True; sc.view_settings.view_transform = "Standard"

def mat(name, build):
    m = bpy.data.materials.new(name); m.use_nodes = True; build(m.node_tree.nodes, m.node_tree.links, m.node_tree.nodes["Principled BSDF"]); return m
def wood(dark, light, rough=.55, scale=(5, .5, 5)):
    def b(n, l, p):
        co = n.new("ShaderNodeTexCoord"); mp = n.new("ShaderNodeMapping"); mp.inputs["Location"].default_value = (1.7, .3, 1.1); mp.inputs["Rotation"].default_value = (.05, .09, 0)
        wv = n.new("ShaderNodeTexWave"); wv.wave_type = "RINGS"; wv.rings_direction = "Y"; wv.inputs["Scale"].default_value = 3.0; wv.inputs["Distortion"].default_value = 2.4; wv.inputs["Detail"].default_value = 3
        sm = n.new("ShaderNodeMapping"); sm.inputs["Scale"].default_value = scale; ns = n.new("ShaderNodeTexNoise"); ns.inputs["Scale"].default_value = 9; ns.inputs["Detail"].default_value = 6
        mx = n.new("ShaderNodeMath"); mx.operation = "MULTIPLY_ADD"; mx.inputs[1].default_value = .5; ad = n.new("ShaderNodeMath"); ad.operation = "MULTIPLY"; ad.inputs[1].default_value = .6
        rp = n.new("ShaderNodeValToRGB"); rp.color_ramp.elements[0].color = (*dark, 1); rp.color_ramp.elements[1].color = (*light, 1)
        for x, y in ((co.outputs["Object"], mp.inputs[0]), (mp.outputs[0], wv.inputs["Vector"]), (co.outputs["Object"], sm.inputs[0]), (sm.outputs[0], ns.inputs["Vector"]), (ns.outputs[0], ad.inputs[0]), (wv.outputs["Fac"], mx.inputs[0]), (ad.outputs[0], mx.inputs[2]), (mx.outputs[0], rp.inputs[0]), (rp.outputs[0], p.inputs["Base Color"])): l.new(x, y)
        p.inputs["Roughness"].default_value = rough
    return b
def paint(n, l, p):
    co = n.new("ShaderNodeTexCoord"); sm = n.new("ShaderNodeMapping"); sm.inputs["Scale"].default_value = (6, 1, 6); ns = n.new("ShaderNodeTexNoise"); ns.inputs["Scale"].default_value = 7; ns.inputs["Detail"].default_value = 8
    rp = n.new("ShaderNodeValToRGB"); rp.color_ramp.elements[0].position = .30; rp.color_ramp.elements[0].color = (.34, .026, .010, 1); rp.color_ramp.elements[1].position = .50; rp.color_ramp.elements[1].color = (.66, .058, .016, 1)
    l.new(co.outputs["Object"], sm.inputs[0]); l.new(sm.outputs[0], ns.inputs["Vector"]); l.new(ns.outputs[0], rp.inputs[0]); l.new(rp.outputs[0], p.inputs["Base Color"]); p.inputs["Roughness"].default_value = .38
body, red, dark = mat("body", wood((.30, .145, .055), (.62, .37, .17))), mat("red", paint), mat("dark", wood((.055, .022, .010), (.13, .055, .022)))

def solid(name, pts, y0, y1, m, bevel=.014):
    """A profile in x z, pulled along y."""
    bm = bmesh.new(); f = [bm.verts.new((x, y0, z)) for x, z in pts]; b = [bm.verts.new((x, y1, z)) for x, z in pts]; n = len(pts); bm.faces.new(f); bm.faces.new(b[::-1])
    for i in range(n): bm.faces.new((f[i], b[i], b[(i + 1) % n], f[(i + 1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(name); bm.to_mesh(me); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); me.materials.append(m)
    if bevel:
        bpy.context.view_layer.objects.active = o; o.select_set(True); md = o.modifiers.new("b", "BEVEL"); md.width = bevel; md.segments = 2; bpy.ops.object.modifier_apply(modifier="b"); o.select_set(False)
    return o
w, d = W / 2, D / 2; sl = (R - H) / w; t = .10; e = .11
parts = [solid("walls", [(-w, 0), (w, 0), (w, H), (0, R), (-w, H)], -d, d, body)]
for s in (-1, 1):       # two roof boards that meet at the ridge
    parts.append(solid("roof", [(0, R + .004), (s * (w + e), H - e * sl + .004), (s * (w + e), H - e * sl + .004 + t), (0, R + t + .02)][::s], -d - .09, d + .09, red))
parts.append(solid("chimney", [(.20, 1.0), (.40, 1.0), (.40, 1.72), (.20, 1.72)], .12, .34, body))
parts.append(solid("door", [(-.15, .002), (.15, .002), (.15, .40), (.10, .49), (0, .53), (-.10, .49), (-.15, .40)], -d - .022, -d + .01, dark, .006))
parts.append(solid("window", [(-.09, .82), (.09, .82), (.09, 1.00), (-.09, 1.00)], -d - .018, -d + .01, dark, .005))
bpy.ops.object.select_all(action="DESELECT")
for o in parts: o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]; bpy.ops.object.join(); house = bpy.context.object
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.01); bpy.ops.object.mode_set(mode="OBJECT")
bpy.ops.mesh.primitive_plane_add(size=30); ground = bpy.context.object; ground.data.materials.append(mat("stone", lambda n, l, p: setattr(p.inputs["Base Color"], "default_value", (.62, .59, .52, 1))))
L = bpy.data.lights.new("sun", "SUN"); L.energy, L.angle, L.color = 3.6, .03, (1, .95, .86); so = bpy.data.objects.new("sun", L); so.rotation_euler = SUN.to_track_quat("Z", "Y").to_euler(); sc.collection.objects.link(so)
wd = bpy.data.worlds.new("w"); sc.world = wd; wd.use_nodes = True; bg = wd.node_tree.nodes["Background"]; bg.inputs[0].default_value = (.70, .83, 1, 1); bg.inputs[1].default_value = .75

def bake(o, size, path, kind="COMBINED"):
    img = bpy.data.images.new("bake", size, size)
    for sl in o.data.materials:
        n = sl.node_tree.nodes.new("ShaderNodeTexImage"); n.image = img; sl.node_tree.nodes.active = n
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o; sc.render.bake.margin = 6; bpy.ops.object.bake(type=kind); sc.render.image_settings.file_format = "PNG"; img.save_render(path, scene=sc)
bake(house, 1024, os.path.join(out, "house.png"))
bpy.ops.object.select_all(action="DESELECT"); house.select_set(True); bpy.context.view_layer.objects.active = house; bpy.ops.wm.obj_export(filepath=os.path.join(out, "house.obj"), export_selected_objects=True, export_materials=False, export_normals=False)
# the stone around it: red is the light that is left, 1 where nothing is in the way. 6 x 6 units, centred on the house
bpy.ops.mesh.primitive_plane_add(size=6, location=(0, 0, .0005)); p = bpy.context.object; p.data.materials.append(mat("white", lambda n, l, q: setattr(q.inputs["Base Color"], "default_value", (.5, .5, .5, 1)))); ground.hide_render = True; bake(p, 512, os.path.join(out, "shadow.png"))
# a photograph, to look at
c = bpy.data.cameras.new("c"); c.lens = 60; co = bpy.data.objects.new("c", c); co.location = (1.2, -5, 6.4); co.rotation_euler = (Vector((0, 0, .5)) - co.location).to_track_quat("-Z", "Y").to_euler(); sc.collection.objects.link(co); sc.camera = co; ground.hide_render = False; p.hide_render = True; sc.render.resolution_x = 700; sc.render.resolution_y = 600; sc.render.filepath = os.path.join(out, "photo.png"); bpy.ops.render.render(write_still=True)
