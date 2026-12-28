"""House (kodu = home) and bowl for the marble run. Blender 5, headless:
  _tools/blender/bin/blender -b -P tools/props.py -- [px] [samples]
Site axes: x right, y up, z towards the reader. Blender: (x, -z, y). Light is baked, so the browser only draws a picture on them."""
import bpy, bmesh, sys, math, json, struct, os
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]; PX, SPP = int(a[0]), int(a[1])
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = R + '/art/out/'
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = SPP; S.cycles.max_bounces = 5

def mat(name, tint, image=True, scale=.28, rough=.55):
    m = bpy.data.materials.new(name); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']; b.inputs['Roughness'].default_value = rough
    if not image: b.inputs['Base Color'].default_value = (*tint, 1); return m
    t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(R + '/art/src/maple.jpg', check_existing=True); t.projection = 'BOX'; t.projection_blend = .1
    c, mp = n.new('ShaderNodeTexCoord'), n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale,) * 3; mp.inputs['Rotation'].default_value = (0, math.pi / 2, 0)
    mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; mx.inputs[7].default_value = (*tint, 1)
    l.new(c.outputs['Object'], mp.inputs[0]); l.new(mp.outputs[0], t.inputs[0]); l.new(t.outputs[0], mx.inputs[6]); l.new(mx.outputs[2], b.inputs['Base Color']); return m
birch, dark = mat('birch', (1, .93, .82)), mat('dark', (.075, .07, .075), rough=.4)

def prism(name, pts, y0, y1, m):
    me = bpy.data.meshes.new(name); bm = bmesh.new(); lo = [bm.verts.new((x, y0, z)) for x, z in pts]; hi = [bm.verts.new((x, y1, z)) for x, z in pts]; k = len(pts)
    bm.faces.new(lo); bm.faces.new(hi[::-1]); [bm.faces.new((lo[i], hi[i], hi[(i + 1) % k], lo[(i + 1) % k])) for i in range(k)]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); o = bpy.data.objects.new(name, me); me.materials.append(m); S.collection.objects.link(o); return o
def mod(o, kind, **k):
    m = o.modifiers.new(kind, kind); [setattr(m, x, v) for x, v in k.items()]; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier=m.name)

# House: back on the wall (z = -1), front at z = .55. The track leaves through the door at (0, 0).
W, B, E, G = 1.3, -.95, 1.15, 2.3
house = prism('house', [(-W, B), (W, B), (W, E), (0, G), (-W, E)], 1.0, -.55, birch)
door = [(-.62, -.78), (.62, -.78)] + [(.62 * math.cos(t * math.pi / 24), .32 + .62 * math.sin(t * math.pi / 24)) for t in range(25)]
cut = prism('cut', door, .75, -1, birch); mod(house, 'BOOLEAN', object=cut, operation='DIFFERENCE', solver='EXACT'); bpy.data.objects.remove(cut)
mod(house, 'BEVEL', width=.035, segments=3, limit_method='ANGLE', angle_limit=math.radians(35))
sl = (G - E) / W; t, over = .2, .24; n = math.hypot(1, sl); up = t * n
roof = prism('roof', [(-W - over, E - over * sl), (0, G), (W + over, E - over * sl), (W + over, E - over * sl + up), (0, G + up), (-W - over, E - over * sl + up)], 1.0, -.78, dark)
mod(roof, 'BEVEL', width=.03, segments=3, limit_method='ANGLE', angle_limit=math.radians(20))
chim = prism('chimney', [(.5, 1.9), (.88, 1.9), (.88, 2.85), (.5, 2.85)], .35, -.05, birch); mod(chim, 'BEVEL', width=.03, segments=2)

# Bowl: turned on a lathe, centre of the rim at the origin.
prof = [(0, -1.0), (.55, -1.0), (.62, -1.03), (.7, -1.0), (1.15, -.78), (1.5, -.42), (1.68, -.02), (1.70, .03), (1.66, .06), (1.60, .04), (1.56, -.02), (1.38, -.38), (1.05, -.66), (.6, -.82), (0, -.87)]
me = bpy.data.meshes.new('bowl'); bm = bmesh.new(); vs = [bm.verts.new((r, 0, z)) for r, z in prof]; es = [bm.edges.new((vs[i], vs[i + 1])) for i in range(len(vs) - 1)]
bmesh.ops.spin(bm, geom=vs + es, axis=(0, 0, 1), cent=(0, 0, 0), steps=48, angle=2 * math.pi, use_duplicate=False); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); me.materials.append(birch)
bowl = bpy.data.objects.new('bowl', me); S.collection.objects.link(bowl); [setattr(p, 'use_smooth', True) for p in me.polygons]; mod(bowl, 'SUBSURF', levels=1)
OFF = Vector((14, -.9, 0)); bowl.location = OFF

for o in S.objects: o.select_set(False)
def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); objs[0].name = name; return objs[0]
house = join([house, roof, chim], 'house'); [setattr(p, 'use_smooth', True) for p in house.data.polygons]
bpy.ops.object.select_all(action='DESELECT'); house.select_set(True); bpy.context.view_layer.objects.active = house; bpy.ops.object.shade_auto_smooth(angle=math.radians(40)) if hasattr(bpy.ops.object, 'shade_auto_smooth') else None
[(bpy.ops.object.modifier_apply(modifier=m.name)) for m in list(house.modifiers)]

wall = prism('wall', [(-40, -40), (40, -40), (40, 40), (-40, 40)], 1.0, 1.1, mat('wall', (.07, .16, .62), False))
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 3.1; sun.angle = math.radians(5); sun.color = (1, .95, .87); so = bpy.data.objects.new('sun', sun); S.collection.objects.link(so)
L = Vector((-.5, .72, .62)).normalized(); so.rotation_euler = Vector((L.x, -L.z, L.y)).to_track_quat('Z', 'Y').to_euler()
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; e = w.node_tree.nodes.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(R + '/art/src/studio.hdr'); w.node_tree.links.new(e.outputs[0], w.node_tree.nodes['Background'].inputs[0]); w.node_tree.nodes['Background'].inputs[1].default_value = .55

img = bpy.data.images.new('bake', PX, PX, float_buffer=True)
def only(*os_): bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in os_]; bpy.context.view_layer.objects.active = os_[0]
only(house); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.012, scale_to_bounds=False); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.012); bpy.ops.object.mode_set(mode='OBJECT')
for q in house.data.uv_layers.active.data: q.uv.y = q.uv.y * .48 + .52
# The bowl is seen from above and from below, so it gets two round pictures without seams: inside left, outside right.
me = bowl.data; lay = me.uv_layers.new(name=house.data.uv_layers.active.name)
for f in me.polygons:
    cx = .25 if f.normal.z > 0 else .75
    for li in f.loop_indices: v = me.vertices[me.loops[li].vertex_index].co; lay.data[li].uv = (cx + v.x / 1.76 * .235, .25 + v.y / 1.76 * .235)
only(house, bowl)
for m in (birch, dark): t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img; m.node_tree.nodes.active = t
S.render.bake.use_pass_glossy = False; S.render.bake.margin = 12
bpy.ops.object.bake(type='COMBINED', pass_filter={'DIRECT', 'INDIRECT', 'DIFFUSE', 'EMIT'})
out = bpy.data.images.new('png', PX, PX); px = list(img.pixels); enc = lambda c: 0 if c <= 0 else min(1, 12.92 * c if c < .0031308 else 1.055 * c ** (1 / 2.4) - .055)
out.pixels = [enc(v) if i % 4 != 3 else 1 for i, v in enumerate(px)]; out.filepath_raw = OUT + 'props.png'; out.file_format = 'PNG'; out.save()

head, pos, uv, idx, base = {}, [], [], [], 0
for o, off in ((house, Vector()), (bowl, OFF)):
    me = o.data; me.calc_loop_triangles(); key, start = {}, len(idx); lay = me.uv_layers.active.data
    for tri in me.loop_triangles:
        for li in tri.loops:
            v = me.loops[li].vertex_index; q = lay[li].uv; k = (v, round(q.x, 5), round(q.y, 5))
            if k not in key: key[k] = len(pos) // 3; c = o.matrix_world @ me.vertices[v].co - off; pos += [c.x, c.z, -c.y]; uv += [q.x, 1 - q.y]
            idx.append(key[k])
    head[o.name] = [start, len(idx) - start]
    # a plain copy for MeshLab's report
    with open(OUT + o.name + '.obj', 'w') as f: [f.write('v %f %f %f\n' % tuple(v.co)) for v in me.vertices]; [f.write('f ' + ' '.join(str(i + 1) for i in p.vertices) + '\n') for p in me.polygons]
N = len(pos) // 3; assert N < 65536
with open(OUT + 'props.bin', 'wb') as f: f.write(struct.pack('<6I', N, len(idx), *head['house'], *head['bowl'])); f.write(struct.pack('<%dh' % len(pos), *[round(v * 8000) for v in pos])); f.write(b'\0' * (-f.tell() % 4)); f.write(struct.pack('<%dH' % len(uv), *[min(65535, max(0, round(v * 65535))) for v in uv])); f.write(struct.pack('<%dH' % len(idx), *idx))
print('PROPS', N, len(idx) // 3, head)
