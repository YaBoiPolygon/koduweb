"""The metal wall behind the page: one picture that repeats downwards.  blender -b -P tools/wall.py -- [px] [samples]"""
import bpy, bmesh, sys, math, os, random
a = sys.argv[sys.argv.index('--') + 1:]; PX, SPP = int(a[0]), int(a[1]); R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.samples = SPP; S.cycles.use_denoising = True; S.cycles.max_bounces = 4
T = 16.0 # the picture is 16 x 16 units and repeats in y
def steel(name, tint, rough, tex=True, rep=1):
    m = bpy.data.materials.new(name); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']; b.inputs['Metallic'].default_value = 1; b.inputs['Base Color'].default_value = (*tint, 1); b.inputs['Roughness'].default_value = rough
    if tex:
        g = n.new('ShaderNodeNewGeometry'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (rep / 8,) * 3; l.new(g.outputs['Position'], mp.inputs[0])
        def im(f, space):
            t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{R}/art/src/blue_metal_plate{f_(f)}.jpg', check_existing=True); t.image.colorspace_settings.name = space; l.new(mp.outputs[0], t.inputs[0]); return t
        f_ = lambda f: f
        r = im('_r', 'Non-Color'); mr = n.new('ShaderNodeMapRange'); mr.inputs[1].default_value = .1; mr.inputs[2].default_value = .55; mr.inputs[3].default_value = rough - .12; mr.inputs[4].default_value = rough + .22; l.new(r.outputs[0], mr.inputs[0]); l.new(mr.outputs[0], b.inputs['Roughness'])
        nm = n.new('ShaderNodeNormalMap'); nm.inputs[0].default_value = .8; l.new(im('_n', 'Non-Color').outputs[0], nm.inputs[1]); l.new(nm.outputs[0], b.inputs['Normal'])
    return m
base, plate, bright, black = steel('base', (.17, .19, .22), .42), steel('plate', (.25, .27, .31), .34, rep=2), steel('bright', (.62, .64, .68), .2, False), steel('black', (.02, .022, .026), .5, False)
def add(bm, m, z=0, bevel=0):
    me = bpy.data.meshes.new('m'); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); me.materials.append(m); o = bpy.data.objects.new('o', me); S.collection.objects.link(o)
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 3; b.limit_method = 'ANGLE'
    return o
def slab(pts, z0, z1, m, bevel=.03):
    bm = bmesh.new(); lo = [bm.verts.new((x, y, z0)) for x, y in pts]; hi = [bm.verts.new((x, y, z1)) for x, y in pts]; k = len(pts); bm.faces.new(lo); bm.faces.new(hi); [bm.faces.new((lo[i], lo[(i + 1) % k], hi[(i + 1) % k], hi[i])) for i in range(k)]; return add(bm, m, bevel=bevel)
def round_(x, y, r, z0, z1, m, n=6, bevel=.02): return slab([(x + r * math.cos(i / n * 2 * math.pi + .3), y + r * math.sin(i / n * 2 * math.pi + .3)) for i in range(n)], z0, z1, m, bevel)
def bolt(x, y, z=0, r=.13): round_(x, y, r * 1.55, z, z + .03, black, 24, .008); round_(x, y, r, z + .03, z + .13, bright, 6, .02)
def tube(x, r, z, m):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, segments=40, radius1=r, radius2=r, depth=T * 3, cap_ends=False); bmesh.ops.rotate(bm, verts=bm.verts, matrix=__import__('mathutils').Matrix.Rotation(math.pi / 2, 3, 'X')); bmesh.ops.translate(bm, verts=bm.verts, vec=(x, 0, z)); o = add(bm, m); [setattr(p, 'use_smooth', True) for p in o.data.polygons]
slab([(-20, -30), (20, -30), (20, 30), (-20, 30)], -.3, -.12, black, 0)
for k in (-1, 0, 1):
    Y = k * T; o = lambda pts: [(x, y + Y) for x, y in pts]
    # the calm middle: four large sheets with thin gaps
    for (x0, x1, y0, y1) in ((-4.9, .9, -8, -1.4), (.96, 4.9, -8, -3.2), (-4.9, -1.2, -1.34, 8), (-1.14, 4.9, -3.14, 8)):
        if x0 == -1.14: slab(o([(x0, -1.34), (.96, -1.34), (.96, y0), (x1, y0), (x1, y1 - .06), (x0, y1 - .06)]), -.1, 0, base, .02)
        else: slab(o([(x0, y0), (x1, y0), (x1, y1 - (.06 if y1 == 8 else 0)), (x0, y1 - (.06 if y1 == 8 else 0))]), -.1, 0, base, .02)
    for x, y in ((-4.6, -7.7), (.6, -7.7), (1.26, -7.7), (4.6, -7.7), (-4.6, -1.7), (.6, -1.7), (-4.6, -1.04), (4.6, -2.84), (4.6, 7.64), (-4.6, 7.64), (-1.5, 7.64), (-.84, 7.64), (4.6, -3.5), (1.26, -3.5)): bolt(x, y + Y, 0, .085)
    for s in (-1, 1): # machined side armour
        q = lambda pts: o([(s * x, y * s) for x, y in pts])
        slab(q([(5.75, -7.9), (8.4, -7.9), (8.4, -.4), (6.5, -.4), (5.75, -1.3)]), -.1, .3, plate, .06); slab(q([(5.75, .9), (6.5, 0), (8.4, 0), (8.4, 7.9), (5.75, 7.9)]), -.1, .22, plate, .06)
        for i in range(7): slab(q([(6.25, 2 + i * .42), (7.7, 2 + i * .42 + .3), (7.7, 2 + i * .42 + .5), (6.25, 2 + i * .42 + .2)]), .2, .235, black, .008)
        for x, y in ((6.05, -7.55), (7.75, -7.55), (6.05, -1.6), (6.75, -.75), (6.75, .35), (6.05, 1.2), (6.05, 7.55), (7.75, 7.55)): bolt(s * x, s * y + Y, .3 if y < 0 else .22)
        slab(q([(6.2, -6.6), (7.7, -6.6), (7.7, -2.4), (6.2, -2.4)]), .3, .36, base, .03)
        for y in (-5.2, -.2, 5.4): slab(o([(s * 5.05, y), (s * 5.72, y), (s * 5.72, y + .5), (s * 5.05, y + .5)]), -.1, .42, plate, .05); bolt(s * 5.385, y + .25 + Y, .42, .09)
for s in (-1, 1): tube(s * 5.24, .13, .16, bright); tube(s * 5.54, .12, .16, steel('cu', (.75, .36, .16), .25, False))
c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = T; co = bpy.data.objects.new('c', c); co.location = (0, 0, 20); S.collection.objects.link(co); S.camera = co
sun = bpy.data.lights.new('s', 'SUN'); sun.energy = 2.2; sun.angle = .12; so = bpy.data.objects.new('s', sun); so.rotation_euler = (math.radians(-38), math.radians(-34), 0); S.collection.objects.link(so)
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; n, l = w.node_tree.nodes, w.node_tree.links; e = n.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(R + '/art/src/studio.hdr'); g = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (math.radians(70), .3, .5); l.new(g.outputs['Generated'], mp.inputs[0]); l.new(mp.outputs[0], e.inputs[0]); l.new(e.outputs[0], n['Background'].inputs[0]); n['Background'].inputs[1].default_value = .75
S.view_settings.view_transform = 'Standard'; S.render.resolution_x = S.render.resolution_y = PX; S.render.filepath = R + '/art/out/wall.png'; bpy.ops.render.render(write_still=True)
