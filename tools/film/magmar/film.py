"""The Cramosaurus: entrance and defeat film. Original art, built by code, rendered with Cycles.
   FILM_WORK=<folder> python film.py stills 40 200 ...   |   python film.py render [first last]
The creature is the site's own (BUILD.magmar in boss-3d.js), in the same coordinates: y up, facing +z."""
import bpy, bmesh, math, os, random, sys
from mathutils import Vector, Matrix, Euler, noise
import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.environ.get("FILM_WORK", os.path.join(HERE, "work"))
OUT = os.path.join(WORK, "raw"); TEX = os.path.join(WORK, "tex")
os.makedirs(OUT, exist_ok=True); os.makedirs(TEX, exist_ok=True)
FPS = 24
ENT, DEF = 10.5, 8.5
NENT = int(ENT * FPS); TOTAL = int((ENT + DEF) * FPS)
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def smooth(a, b, x):
    u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u)
def lerp(a, b, u): return a + (b - a) * u
def vl(a, b, u): return Vector(a).lerp(Vector(b), u)
def mix3(a, b, u): return tuple(lerp(x, y, u) for x, y in zip(a, b))
def lin(h):
    return tuple(((c / 255) / 12.92 if c / 255 <= .04045 else (((c / 255) + .055) / 1.055) ** 2.4) for c in ((h >> 16) & 255, (h >> 8) & 255, h & 255))
def pulse(x, at, up, down):
    return 0.0 if x < at - up else (smooth(at - up, at, x) if x < at else math.exp(-(x - at) / down))

# ---------------------------------------------------------------- scene
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
S.render.engine = "CYCLES"
C = S.cycles
C.device = "CPU"; C.samples = 8; C.use_adaptive_sampling = True; C.adaptive_threshold = 0.1; C.adaptive_min_samples = 4
C.use_denoising = True
C.max_bounces = 2; C.diffuse_bounces = 1; C.glossy_bounces = 1; C.transmission_bounces = 1; C.transparent_max_bounces = 24
C.caustics_reflective = False; C.caustics_refractive = False; C.sample_clamp_indirect = 4.0
S.render.resolution_x, S.render.resolution_y = 1024, 428
S.render.use_persistent_data = True
S.render.image_settings.file_format = "PNG"
S.view_settings.view_transform = "AgX"
S.view_settings.look = "AgX - Medium High Contrast"

# ---------------------------------------------------------------- sky: red night that can turn into morning
world = bpy.data.worlds.new("w"); S.world = world; world.use_nodes = True
nt = world.node_tree; nt.nodes.clear()
def N(tree, kind, **kw):
    n = tree.nodes.new(kind)
    for k, v in kw.items(): setattr(n, k, v)
    return n
tc = N(nt, "ShaderNodeTexCoord"); sep = N(nt, "ShaderNodeSeparateXYZ"); nt.links.new(tc.outputs["Generated"], sep.inputs[0])
ramp = N(nt, "ShaderNodeValToRGB"); nt.links.new(sep.outputs["Z"], ramp.inputs[0])
el = ramp.color_ramp.elements
el[0].position = 0.0; el[1].position = 0.55
m1 = el.new(0.09); m2 = el.new(0.24)
SKYSTOPS = list(ramp.color_ramp.elements)
NIGHT = ((0.46, 0.075, 0.006), (0.19, 0.016, 0.008), (0.042, 0.006, 0.028), (0.006, 0.003, 0.018))
DAWN = ((1.0, 0.55, 0.16), (0.85, 0.27, 0.17), (0.25, 0.27, 0.46), (0.05, 0.12, 0.32))
RAINY = ((0.05, 0.075, 0.12), (0.032, 0.05, 0.1), (0.012, 0.022, 0.055), (0.004, 0.008, 0.025))
mp = N(nt, "ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1.4, 1.4, 4.2)
nz = N(nt, "ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 2.4; nz.inputs["Detail"].default_value = 7; nz.inputs["Distortion"].default_value = .8
cr = N(nt, "ShaderNodeValToRGB"); ce = cr.color_ramp.elements; ce[0].position = .46; ce[0].color = (0, 0, 0, 1); ce[1].position = .72; ce[1].color = (1, 1, 1, 1)
nt.links.new(tc.outputs["Generated"], mp.inputs["Vector"]); nt.links.new(mp.outputs[0], nz.inputs["Vector"]); nt.links.new(nz.outputs["Fac"], cr.inputs[0])
cmix = N(nt, "ShaderNodeMix", data_type="RGBA", blend_type="MIX")
nt.links.new(cr.outputs[0], cmix.inputs["Factor"]); nt.links.new(ramp.outputs[0], cmix.inputs["A"])
bg = N(nt, "ShaderNodeBackground"); wout = N(nt, "ShaderNodeOutputWorld")
nt.links.new(cmix.outputs["Result"], bg.inputs["Color"]); nt.links.new(bg.outputs[0], wout.inputs[0])
def set_sky(rain, dawn, flare):
    cols = [mix3(mix3(n, r, rain), d, dawn) for n, r, d in zip(NIGHT, RAINY, DAWN)]
    for e, c, k in zip(SKYSTOPS, cols, (1, 1, .8, .4)):
        e.color = (c[0] + flare * .5 * k, c[1] + flare * .14 * k, c[2] + flare * .02 * k, 1)
    cloud = mix3(mix3((0.11, 0.018, 0.012), (0.045, 0.06, 0.095), rain), (1.0, 0.55, 0.36), dawn)
    cmix.inputs["B"].default_value = (cloud[0] + flare * .9, cloud[1] + flare * .3, cloud[2] + flare * .05, 1)

# ---------------------------------------------------------------- materials
def principled(name, color, rough=0.5, metal=0.0, emit=None, estr=0.0, coat=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*color, 1); p.inputs["Roughness"].default_value = rough; p.inputs["Metallic"].default_value = metal
    p.inputs["Coat Weight"].default_value = coat
    if emit: p.inputs["Emission Color"].default_value = (*emit, 1); p.inputs["Emission Strength"].default_value = estr
    m.cycles.emission_sampling = "NONE"
    return m
world.cycles.sampling_method = "NONE"
def bsdf(m): return m.node_tree.nodes["Principled BSDF"]
def estr(m, v): bsdf(m).inputs["Emission Strength"].default_value = v

def add_bump(m, scale, strength, dist=.25, coord="Object"):
    t = m.node_tree; c = N(t, "ShaderNodeTexCoord"); n = N(t, "ShaderNodeTexNoise"); n.inputs["Scale"].default_value = scale; n.inputs["Detail"].default_value = 2
    b = N(t, "ShaderNodeBump"); b.inputs["Strength"].default_value = strength; b.inputs["Distance"].default_value = dist
    t.links.new(c.outputs[coord], n.inputs["Vector"]); t.links.new(n.outputs["Fac"], b.inputs["Height"]); t.links.new(b.outputs[0], bsdf(m).inputs["Normal"])

def cracks_emission(m, coord, scale, width, color, mask_scale=None, mask_lo=.45, mask_hi=.6, fog=False):
    """Lava veins: thin lines between voronoi cells, shining by the value node called 'heat'."""
    t = m.node_tree; c = N(t, "ShaderNodeTexCoord") if coord == "Object" else N(t, "ShaderNodeNewGeometry")
    src = c.outputs["Object" if coord == "Object" else "Position"]
    warp = N(t, "ShaderNodeTexNoise"); warp.inputs["Scale"].default_value = scale * 1.7; warp.inputs["Detail"].default_value = 1
    add = N(t, "ShaderNodeVectorMath", operation="MULTIPLY_ADD"); add.inputs[1].default_value = (.55 / scale,) * 3
    t.links.new(src, warp.inputs["Vector"]); t.links.new(warp.outputs["Color"], add.inputs[0]); t.links.new(src, add.inputs[2])
    vo = N(t, "ShaderNodeTexVoronoi", feature="DISTANCE_TO_EDGE"); vo.inputs["Scale"].default_value = scale
    t.links.new(add.outputs[0], vo.inputs["Vector"])
    line = N(t, "ShaderNodeMapRange", interpolation_type="SMOOTHSTEP"); line.inputs["From Min"].default_value = width; line.inputs["From Max"].default_value = width * .25
    t.links.new(vo.outputs["Distance"], line.inputs["Value"])
    heat = N(t, "ShaderNodeValue"); heat.name = heat.label = "heat"; heat.outputs[0].default_value = 1
    mul = N(t, "ShaderNodeMath", operation="MULTIPLY"); t.links.new(line.outputs[0], mul.inputs[0]); t.links.new(heat.outputs[0], mul.inputs[1])
    out = mul.outputs[0]
    if mask_scale:
        nz_ = N(t, "ShaderNodeTexNoise"); nz_.inputs["Scale"].default_value = mask_scale; nz_.inputs["Detail"].default_value = 1
        mr = N(t, "ShaderNodeMapRange", interpolation_type="SMOOTHSTEP"); mr.inputs["From Min"].default_value = mask_lo; mr.inputs["From Max"].default_value = mask_hi
        t.links.new(src, nz_.inputs["Vector"]); t.links.new(nz_.outputs["Fac"], mr.inputs["Value"])
        mul2 = N(t, "ShaderNodeMath", operation="MULTIPLY"); t.links.new(out, mul2.inputs[0]); t.links.new(mr.outputs[0], mul2.inputs[1]); out = mul2.outputs[0]
    bsdf(m).inputs["Emission Color"].default_value = (*color, 1)
    t.links.new(out, bsdf(m).inputs["Emission Strength"])
def set_heat(m, v): m.node_tree.nodes["heat"].outputs[0].default_value = v

LAVA = (1.0, 0.17, 0.008)
COL = [0xc8344e, 0x2a6ac8, 0x1f9a6a, 0x8a3ac0, 0xd8862a]
M_COVER = []
for i, h in enumerate(COL):
    m = principled("cover%d" % i, lin(h), 0.42, coat=.25)
    add_bump(m, 5.0, .25, .12); cracks_emission(m, "Object", 1.05, .048, (1.0, 0.24, 0.015), .7, .4, .55); M_COVER.append(m)
M_PAGES = principled("pages", lin(0xf0dfb6), 0.75)
def stripes(m, a, b, freq):
    t = m.node_tree; c = N(t, "ShaderNodeTexCoord"); s = N(t, "ShaderNodeSeparateXYZ"); t.links.new(c.outputs["Object"], s.inputs[0])
    mu = N(t, "ShaderNodeMath", operation="MULTIPLY"); mu.inputs[1].default_value = freq; t.links.new(s.outputs["Y"], mu.inputs[0])
    sn = N(t, "ShaderNodeMath", operation="SINE"); t.links.new(mu.outputs[0], sn.inputs[0])
    mr = N(t, "ShaderNodeMapRange"); mr.inputs["From Min"].default_value = .55; mr.inputs["From Max"].default_value = .95; t.links.new(sn.outputs[0], mr.inputs["Value"])
    mx = N(t, "ShaderNodeMix", data_type="RGBA"); mx.inputs["A"].default_value = (*a, 1); mx.inputs["B"].default_value = (*b, 1)
    t.links.new(mr.outputs[0], mx.inputs["Factor"]); t.links.new(mx.outputs["Result"], bsdf(m).inputs["Base Color"])
stripes(M_PAGES, lin(0xf4e6c4), lin(0x9a8660), 75)
M_GOLD = principled("gold", lin(0xffc040), 0.3, metal=0.9, emit=lin(0xffb030), estr=.25)
M_LV = principled("lv", lin(0x401004), 0.5, emit=LAVA, estr=3.2)
M_HOT = principled("hot", lin(0x4a1006), 0.6, emit=(1.0, 0.46, 0.05), estr=3.2)
M_HORN = principled("horn", lin(0xffc858), 0.35, emit=(1.0, 0.45, 0.06), estr=1.0)
M_TOOTH = principled("tooth", lin(0xfff6e0), 0.3, emit=(0.6, 0.45, 0.3), estr=.14, coat=.5)
M_DARK = principled("dark", lin(0x1c060c), 0.3)
M_BROW = principled("brow", lin(0x35101a), 0.55)
M_EYE = principled("eye", lin(0xffdc5a), 0.3, emit=(1.0, 0.66, 0.05), estr=7)
M_GLINT = principled("glint", (1, 1, 1), 0.3, emit=(1, 1, 1), estr=4)
M_MUG = principled("mug", lin(0xf2f2f8), 0.2, coat=1.0, emit=(.4, .4, .45), estr=.06)
M_COFFEE = principled("coffee", lin(0x3a1c0c), 0.08)
M_CAP = principled("cap", lin(0x2c4ab8), 0.8, emit=lin(0x1a2a70), estr=.15)
M_CAPW = principled("capw", lin(0xf2f2f8), 0.85, emit=(.5, .5, .55), estr=.15)

def page_texture(path):
    w, h = 384, 512
    im = Image.new("RGB", (w, h), (246, 232, 196)); d = ImageDraw.Draw(im)
    d.line([(52, 0), (52, h)], fill=(214, 80, 96), width=5)
    r = random.Random(8)
    for i in range(11):
        y = 70 + i * 38; x = 74
        while x < 70 + 270 * (.55 + .45 * r.random()):
            ln = r.randint(18, 52); d.rounded_rectangle([x, y, x + ln, y + 9], 4, fill=(74, 82, 120)); x += ln + 10
    d.rectangle([0, 0, w - 1, h - 1], outline=(150, 120, 70), width=6)
    im.save(path); return path
M_SHEET = principled("sheet", (0.6, 0.55, 0.4), 0.8)
tx = N(M_SHEET.node_tree, "ShaderNodeTexImage"); tx.image = bpy.data.images.load(page_texture(os.path.join(TEX, "page.png")))
M_SHEET.node_tree.links.new(tx.outputs["Color"], bsdf(M_SHEET).inputs["Base Color"]); M_SHEET.node_tree.links.new(tx.outputs["Color"], bsdf(M_SHEET).inputs["Emission Color"]); estr(M_SHEET, .22)

# ---------------------------------------------------------------- meshes
def mesh_from(bm, name, mats):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    return me
def obj(me, name="o"):
    o = bpy.data.objects.new(name, me); S.collection.objects.link(o); return o
def add_box(bm, sx, sy, sz, at=(0, 0, 0), mi=0, bev=0.0):
    tmp = bmesh.new(); bmesh.ops.create_cube(tmp, size=1.0)
    for v in tmp.verts: v.co = Vector((v.co.x * sx + at[0], v.co.y * sy + at[1], v.co.z * sz + at[2]))
    if bev: bmesh.ops.bevel(tmp, geom=list(tmp.edges), offset=min(bev, min(sx, sy, sz) * .45), segments=2, affect="EDGES", profile=.5)
    new = {v: bm.verts.new(v.co) for v in tmp.verts}
    for f in tmp.faces: bm.faces.new([new[v] for v in f.verts]).material_index = mi
    tmp.free()
BOOKS = {}
def book_mesh(w, t, d, cover):
    k = (round(w, 3), round(t, 3), round(d, 3), cover.name)
    if k in BOOKS: return BOOKS[k]
    bm = bmesh.new(); b = min(.07, t * .09)
    add_box(bm, w, t * .2, d, (0, t * .4, 0), 0, b); add_box(bm, w, t * .2, d, (0, -t * .4, 0), 0, b)
    add_box(bm, w * .14, t * .96, d * .995, (-w * .44, 0, 0), 0, b)
    add_box(bm, w * .9, t * .62, d * .93, (w * .03, 0, 0), 1)
    add_box(bm, w * .035, t * 1.03, d * 1.02, (-w * .34, 0, 0), 2)
    add_box(bm, w * .02, t * 1.02, d * 1.015, (-w * .475, 0, 0), 2)
    BOOKS[k] = mesh_from(bm, "book", (cover, M_PAGES, M_GOLD)); return BOOKS[k]
def box_mesh(sx, sy, sz, m, bev=0.02):
    bm = bmesh.new(); add_box(bm, sx, sy, sz, bev=bev); return mesh_from(bm, "box", (m,))
def cone_mesh(r, h, seg, m, r2=0.0):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r2, depth=h)
    bmesh.ops.rotate(bm, verts=bm.verts, matrix=Matrix.Rotation(-math.pi / 2, 3, "X"))     # point along +y
    return mesh_from(bm, "cone", (m,))
def ball_mesh(r, m, sub=3, rough=0.0, seed=0):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    if rough:
        for v in bm.verts: v.co *= 1 + rough * noise.noise(v.co * (1.7 / r) + Vector((seed * 3.1, seed, -seed))) * 2.2
    else:
        for f in bm.faces: f.smooth = True
    return mesh_from(bm, "ball", (m,))
def torus_mesh(R, r, m, a0=0.0, a1=math.tau, n=28, k=10):
    bm = bmesh.new(); rings = []
    closed = a1 - a0 > 6.2
    for i in range(n if closed else n + 1):
        a = a0 + (a1 - a0) * i / n
        rings.append([bm.verts.new(((R + r * math.cos(j / k * math.tau)) * math.cos(a), (R + r * math.cos(j / k * math.tau)) * math.sin(a), r * math.sin(j / k * math.tau))) for j in range(k)])
    for i in range(len(rings) if closed else len(rings) - 1):
        p, q = rings[i], rings[(i + 1) % len(rings)]
        for j in range(k): f = bm.faces.new((p[j], q[j], q[(j + 1) % k], p[(j + 1) % k])); f.smooth = True
    return mesh_from(bm, "torus", (m,))

# ---------------------------------------------------------------- the creature (three.js coordinates: y up, front +z)
def rot(x=0, y=0, z=0): return Matrix.Rotation(x, 4, "X") @ Matrix.Rotation(y, 4, "Y") @ Matrix.Rotation(z, 4, "Z")
def tr(x, y, z): return Matrix.Translation((x, y, z))
GROUPS = {}                    # name -> (parent, base position)
def group(name, parent, pos): GROUPS[name] = (parent, Vector(pos))
def absolute(name):
    p = Vector((0, 0, 0))
    while name: par, q = GROUPS[name]; p += q; name = par
    return p
PARTS = []                     # (object, group, local matrix)
def part(g, me, p, r=(0, 0, 0), s=(1, 1, 1), name="p"):
    """p is in the creature's own coordinates (or the sub-group's, for head, jaws, arms and tail)."""
    o = obj(me, name); PARTS.append((o, g, tr(*p) @ rot(*r) @ Matrix.Diagonal((*s, 1)))); return o
def book(g, w, t, d, p, r, ci): return part(g, book_mesh(w, t, d, M_COVER[ci]), p, r)

PIV = Vector((0, -3.3, 0)); NECK = Vector((0, .5, .2))
group("body", None, PIV)
group("neck", "body", NECK - PIV)
group("head", "neck", Vector((0, 2.95, 1.75)) - NECK)
group("upper", "head", (0, 0, -.7)); group("lower", "head", (0, -.35, -.7))
def rel(g, p):                 # creature coordinates -> local to group g
    return tuple(Vector(p) - absolute(g))

R = random.Random(111)
TORSO = [(3.0, .72, 2.5, -2.85), (3.8, .78, 3.0, -2.05), (4.1, .74, 3.2, -1.24), (3.8, .7, 3.0, -.46), (3.2, .66, 2.6, .28)]
M_SEAM = [M_LV, M_HOT]
for j, (w, t, d, y) in enumerate(TORSO):
    book("body", w, t, d, rel("body", ((R.random() - .5) * .35, y, 0)), (0, (R.random() - .5) * .45, (R.random() - .5) * .07), j % 5)
    part("body", box_mesh(w * .7, .2, d * .72, M_SEAM[j % 2]), rel("body", (0, y + t * .55, 0)))
for i in range(3):             # the neck
    book("neck", 2.2 - i * .18, .52, 1.9 - i * .1, rel("neck", (0, .85 + i * .6, .35 + i * .42)), (-.42, (R.random() - .5) * .3, 0), (i + 1) % 5)
    part("neck", box_mesh(1.4, .14, 1.2, M_LV), rel("neck", (0, 1.13 + i * .6, .55 + i * .42)), (-.42, 0, 0))
# legs and feet
for s, side in ((-1, "L"), (1, "R")):
    group("leg" + side, None, (s * 1.8, -3.2, .25))
    for i in range(3):
        group("leg%s%d" % (side, i), "leg" + side, rel("leg" + side, (s * (1.75 + i * .03), -3.45 - i * .55, .25)))
        book("leg%s%d" % (side, i), 1.55 - i * .1, .5, 1.6, (0, 0, 0), (0, (R.random() - .5) * .6, 0), (i + 2 + (s > 0)) % 5)
    group("foot" + side, "leg" + side, rel("leg" + side, (s * 1.85, -5.05, .75)))
    book("foot" + side, 1.9, .5, 2.3, (0, 0, 0), (0, s * .12, 0), 3 if s > 0 else 1)
    for k in (-1, 0, 1):
        part("foot" + side, cone_mesh(.16, .75, 8, M_TOOTH), (k * .5, -.1, 1.3), (math.pi / 2 + .15, 0, 0))
# the exam pages standing up along its back
def sheet_mesh(w, h):
    bm = bmesh.new(); uv = bm.loops.layers.uv.new()
    vs = [bm.verts.new((x * w / 2, y * h / 2, 0)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    f = bm.faces.new(vs)
    for l, c in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): l[uv].uv = c
    return mesh_from(bm, "sheet", (M_SHEET,))
PLATES = []
for j, (x, y, z, q) in enumerate(((0, 1.75, -1.15, 1.2), (0, .6, -1.75, 1.35), (0, -.7, -2.0, 1.25), (0, -2.0, -2.0, 1.0))):
    name = "plate%d" % j; group(name, "body", rel("body", (x, y, z))); PLATES.append(name)
    for s in (-1, 1):
        group(name + str(s), name, (s * q * .42, q * .5, 0))
        part(name + str(s), sheet_mesh(q, q * 1.35), (0, 0, 0), (0, -s * .5, -s * .42))
    part(name, box_mesh(.16, q * 1.5, .16, M_COVER[0]), (0, q * .45, -.1))
# the tail
prev = "body"; TAIL = []; tail_base = Vector((0, -3.2, -1.3))
for i in range(9):
    u = i / 8; x = -u * 3.9; y = -1.5 * math.sin(u * math.pi * .75) + u * u * 2.0; z = -u * .8 + math.sin(u * 3) * .4; s0 = 2.05 - u * 1.25
    name = "tail%d" % i; group(name, prev, rel(prev, tail_base + Vector((x - .5, y, z)))); TAIL.append(name); prev = name
    book(name, s0, s0 * .42, s0 * .95, (0, 0, 0), (0, u * 1.2, -u * .5 + (R.random() - .5) * .25), i % 5)
    if i % 2 == 0 and i < 8: part(name, cone_mesh(.16 + (1 - u) * .1, .8 - u * .3, 4, M_HORN), (0, s0 * .38, 0))
TAIL_END = absolute("tail8")
# arms, claws and the mug
for s, side in ((-1, "L"), (1, "R")):
    g = "arm" + side; group(g, "body", rel("body", (s * 1.9, -.55, 1.1)))
    book(g, 1.3, .42, .8, (s * .5, -.3, .35), (0, -s * .5, -s * .55), 4 if s > 0 else 2)
    book(g, 1.0, .36, .65, (s * .95, -.85, 1.0), (.3, -s * .8, -s * .2), 0 if s > 0 else 3)
    for k in (-1, 0, 1):
        part(g, cone_mesh(.1, .48, 8, M_TOOTH), (s * .95 + k * .26, -1.05, 1.55), (math.pi / 2 + .5, 0, 0))
group("mug", "armR", (.95, -.55, 1.35))
part("mug", cone_mesh(.4, .85, 28, M_MUG, .46), (0, 0, 0))
part("mug", torus_mesh(.27, .085, M_MUG), (.5, 0, 0))
part("mug", cone_mesh(.4, .03, 28, M_COFFEE, .4), (0, .43, 0))
# the head
book("upper", 2.75, .85, 3.1, (0, .25, 1.35), (0, 0, 0), 0); book("upper", 2.1, .6, 1.8, (0, .93, .55), (0, .12, 0), 1)
EYE_AT = {}
for s in (-1, 1):
    group("brow%d" % s, "upper", (s * .72, 1.4, 1.62))
    part("brow%d" % s, box_mesh(.82, .22, .5, M_BROW, .08), (0, 0, 0), (0, s * .2, 0), name="brow")
    part("upper", ball_mesh(.42, M_DARK), (s * .68, .92, 1.75), s=(1, .85, .8))
    part("upper", cone_mesh(.2, .9, 8, M_HORN), (s * 1.1, 1.55, .25), (-.55, 0, -s * .5))
    part("upper", ball_mesh(.13, M_DARK, 2), (s * .45, .5, 2.92))
    for i in range(4): part("upper", cone_mesh(.13, .48 - (i % 2) * .12, 6, M_TOOTH), (s * 1.16, -.38, 1.0 + i * .5), (math.pi, 0, 0))
    EYE_AT[s] = Vector((s * .68, .92, 2.14))
for i in range(-2, 3): part("upper", cone_mesh(.13, .42 + (.12 if i % 2 else 0), 6, M_TOOTH), (i * .46, -.36, 2.82), (math.pi, 0, 0))
part("upper", box_mesh(2.3, .08, 2.7, M_LV), (0, -.17, 1.35))
book("lower", 2.45, .55, 2.75, (0, -.28, 1.2), (0, 0, 0), 0)
for i in range(-2, 3): part("lower", cone_mesh(.12, .4, 6, M_TOOTH), (i * .44, .14, 2.45))
for s in (-1, 1):
    for i in range(3): part("lower", cone_mesh(.12, .36, 6, M_TOOTH), (s * 1.05, .12, .9 + i * .55))
part("lower", box_mesh(1.9, .1, 2.2, M_HOT), (0, .02, 1.15))
TONGUE_PART = part("lower", ball_mesh(1.0, principled("tongue", lin(0xa81c3c), 0.4, emit=lin(0xa81c3c), estr=.06)), (0, .08, 1.55), s=(.55, .13, 1.0))
M_THROAT = principled("throat", lin(0x1c0406), 0.7, emit=lin(0x8a1004), estr=.25)
part("head", ball_mesh(1.0, M_THROAT), (0, -.3, -.35), s=(1.15, 1.05, .55), name="throat")
M_FURNACE = principled("furnace", (.1, .01, 0), 0.5, emit=(1.0, .16, .002), estr=1.5)
part("head", ball_mesh(1.0, M_FURNACE), (0, -.35, .1), s=(.42, .3, .22), name="furnace")
TEETH = [o for o, g, l in PARTS if g in ("upper", "lower") and o.data.materials[0] == M_TOOTH]
# eyes with slit pupils, and lids that can close
def dome_mesh(r, m):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -.02], context="VERTS")
    for f in bm.faces: f.smooth = True
    return mesh_from(bm, "dome", (m,))
M_LID = principled("lid", lin(0xa82840), 0.75)
M_LASH = principled("lash", lin(0xffe0c0), 0.5, emit=lin(0xffd0a0), estr=.35)
EYES, LIDS, LASH = [], [], []
for s in (-1, 1):
    p = EYE_AT[s]
    group("eye%d" % s, "upper", p); group("lid%d" % s, "eye%d" % s, (0, 0, 0))
    EYES.append(part("eye%d" % s, ball_mesh(.27, M_EYE), (0, 0, 0), name="eye"))
    EYES.append(part("eye%d" % s, ball_mesh(.082, M_DARK, 2), (0, 0, .25), s=(.6, 2.4, .6), name="pupil"))
    EYES.append(part("eye%d" % s, ball_mesh(.045, M_GLINT, 1), (.08, .09, .268), name="glint"))
    LIDS.append(part("lid%d" % s, dome_mesh(.315, M_LID), (0, 0, 0)))
    LASH.append(part("eye%d" % s, torus_mesh(.25, .058, M_LASH, math.pi * 1.12, math.pi * 1.88, 16, 8), (0, .09, .34), name="lash"))
# the night cap it gets when it goes to sleep
group("cap", "upper", (0, 1.25, .55))
part("cap", torus_mesh(.72, .17, M_CAPW), (0, 0, 0), (math.pi / 2, 0, 0), name="cap")
part("cap", cone_mesh(.72, 1.0, 20, M_CAP, .4), (0, .5, 0), name="cap")
part("cap", cone_mesh(.4, .95, 20, M_CAP, .2), (-.3, 1.25, 0), (0, 0, .65), name="cap")
part("cap", cone_mesh(.2, .85, 16, M_CAP, .05), (-.95, 1.45, 0), (0, 0, 1.7), name="cap")
part("cap", ball_mesh(.24, M_CAPW, 2), (-1.4, 1.38, 0), name="cap")
CAPS = [o for o, g, l in PARTS if g == "cap"]

# ---------------------------------------------------------------- the valley
rv = random.Random(31)
def fog(m, near, far, amount):
    """distant things fade into the sky's glow (cheap haze)"""
    t = m.node_tree; g = N(t, "ShaderNodeNewGeometry"); s = N(t, "ShaderNodeSeparateXYZ"); t.links.new(g.outputs["Position"], s.inputs[0])
    mr = N(t, "ShaderNodeMapRange", interpolation_type="SMOOTHSTEP"); mr.inputs["From Min"].default_value = near; mr.inputs["From Max"].default_value = far; mr.inputs["To Max"].default_value = amount
    t.links.new(s.outputs["Y"], mr.inputs["Value"])
    em = N(t, "ShaderNodeEmission"); em.name = "haze"; em.inputs["Color"].default_value = (.2, .03, .006, 1)
    mx = N(t, "ShaderNodeMixShader"); t.links.new(mr.outputs[0], mx.inputs["Fac"]); t.links.new(bsdf(m).outputs[0], mx.inputs[1]); t.links.new(em.outputs[0], mx.inputs[2])
    t.links.new(mx.outputs[0], t.nodes["Material Output"].inputs["Surface"])
    FOGGED.append(m)
FOGGED = []
M_GROUND = principled("ground", (0.022, 0.012, 0.012), 0.55)
add_bump(M_GROUND, .9, .9, .5, "Object"); cracks_emission(M_GROUND, "Position", .3, .018, LAVA, .085, .5, .62)
gm = bpy.data.meshes.new("ground"); bm = bmesh.new(); bmesh.ops.create_circle(bm, cap_ends=True, segments=48, radius=220); bm.to_mesh(gm); bm.free(); gm.materials.append(M_GROUND)
obj(gm, "ground"); fog(M_GROUND, 25, 110, .85)
CLIFF = []
for i, h in enumerate((0x5e2130, 0x223a66, 0x1e4a3a, 0x3e2258, 0x6a421a, 0x2c1a20)):
    m = principled("cliff%d" % i, tuple(c * .34 for c in lin(h)), 0.65); add_bump(m, 1.3, .5, .3); fog(m, 8, 90, .92); CLIFF.append(m)
M_CPAGE = principled("cpages", lin(0x6a5844), 0.9); stripes(M_CPAGE, lin(0x6e5a44), lin(0x2a2018), 26); fog(M_CPAGE, 14, 95, .9)
def cliff_mesh(cover):
    bm = bmesh.new()
    add_box(bm, 6, .34, 4.6, (0, .68, 0), 0, .1); add_box(bm, 6, .34, 4.6, (0, -.68, 0), 0, .1); add_box(bm, .7, 1.66, 4.56, (-2.66, 0, 0), 0, .12)
    add_box(bm, 5.5, 1.04, 4.3, (.15, 0, 0), 1); add_box(bm, .22, 1.73, 4.68, (-2.0, 0, 0), 2)
    me = mesh_from(bm, "cliff", (cover, M_CPAGE, M_GOLD))
    me.transform(Matrix.Rotation(math.pi / 2, 4, "X"))       # this one is set straight into the z-up world
    return me
# stripes() reads the mesh's y; after the turn above, a cliff book's thickness runs along z
sep_z = [n for n in M_CPAGE.node_tree.nodes if n.bl_idname == "ShaderNodeSeparateXYZ"][0]
M_CPAGE.node_tree.links.new(sep_z.outputs["Z"], [n for n in M_CPAGE.node_tree.nodes if n.bl_idname == "ShaderNodeMath" and n.operation == "MULTIPLY"][0].inputs[0])
cliffs = [cliff_mesh(m) for m in CLIFF]
def stack(x, y, n, s, yaw):
    z = 0.0
    for k in range(n):
        o = obj(cliffs[rv.randrange(6)], "cl"); th = s * rv.uniform(.7, 1.3)
        o.scale = (s * rv.uniform(.85, 1.2), s * rv.uniform(.85, 1.15), th); o.rotation_euler = (0, 0, yaw + rv.uniform(-.28, .28))
        z += th * .85; o.location = (x + rv.uniform(-.5, .5) * s, y + rv.uniform(-.5, .5) * s, z); z += th * .85
for side in (-1, 1):
    for j in range(17):
        y = -10 + j * 4.6
        stack(side * (19 + 3.5 * math.sin(j * 1.7) + max(0, 14 - y) * .35), y, rv.randrange(2, 5) + j // 4, 1.05, side * 1.45 + math.pi)
        stack(side * (27 + 3 * math.sin(j * 2.3)), y + 2, rv.randrange(5, 9) + j // 4, 1.3, side * 1.3)
        if j % 2 == 0: stack(side * (37 + rv.uniform(-3, 3)), y, rv.randrange(8, 13), 1.7, rv.uniform(0, 6))
for x in (-18, 11, 18):
    stack(x + rv.uniform(-2, 2), 56 + rv.uniform(-4, 4), rv.randrange(3, 7), 1.3, rv.uniform(-.4, .4))
for x, y, n in ((-13, 17, 2), (14, 13, 1), (-15, 2, 1), (16.5, 26, 3), (-14, 30, 1)): stack(x, y, n, .6, rv.uniform(0, 3))
# volcano far behind, with lava running down it
M_VOLC = principled("volc", (0.028, 0.008, 0.008), 0.85); add_bump(M_VOLC, .2, 1.0, 2.0); cracks_emission(M_VOLC, "Position", .09, .03, LAVA, .05, .42, .58); fog(M_VOLC, 40, 210, .55)
def peak(x, y, r, h, top, seed, m):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=False, segments=48, radius1=r, radius2=r * top, depth=h)
    bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > h * .5], cuts=14)
    for v in bm.verts:
        k = (v.co.z + h / 2) / h
        n = noise.fractal(v.co * (2.6 / r) + Vector((seed, seed * 2, 0)), 1.0, 2.0, 4)
        flare = 1 + (1 - k) ** 2 * .55
        v.co.x *= (1 + n * .2) * flare; v.co.y *= (1 + n * .2) * flare; v.co.z += n * h * .04 * (1 - k)
    o = obj(mesh_from(bm, "peak", (m,)), "peak"); o.location = (x, y, h / 2 - .5); return o
peak(9, 135, 34, 40, .2, 2, M_VOLC)
M_CRATER = principled("crater", (0.1, 0.02, 0.0), 0.6, emit=(1.0, 0.25, 0.01), estr=6)
o = obj(ball_mesh(1, M_CRATER, 3), "crater"); o.location = (9, 135, 39.3); o.scale = (6.2, 6.2, 1.1)
for x, y, r, h, k in ((-52, 120, 26, 26, 5), (56, 110, 24, 22, 7), (-64, 170, 30, 24, 9), (48, 160, 34, 30, 11)): peak(x, y, r, h, .05, k, M_VOLC)
M_ROCK = principled("rock", (0.03, 0.016, 0.016), 0.6); add_bump(M_ROCK, 2.5, .8, .2)
rocks = [ball_mesh(1.0, M_ROCK, 2, .3, i) for i in range(4)]
for i in range(150):
    x, y = rv.uniform(-18, 18), rv.uniform(-20, 40)
    if abs(x) < 6 and -9 < y < 6: continue
    if y < -12 and abs(x) < 9: continue
    o = obj(rocks[i % 4], "rk"); s = rv.uniform(.12, .65) * (1.8 if abs(x) > 11 else 1); o.location = (x, y, s * .18); o.scale = (s, s * rv.uniform(.7, 1.4), s * rv.uniform(.35, .8)); o.rotation_euler = (0, 0, rv.uniform(0, 6))
M_SUN = principled("sun", (1, .6, .2), 0.5, emit=(1.0, 0.55, 0.18), estr=8)
sun_ball = obj(ball_mesh(6.0, M_SUN, 4), "sun")
star_me = ball_mesh(1.0, principled("star", (1, 1, 1), .5, emit=(.9, .85, 1.0), estr=2.0), 1)
STARS = []
for i in range(260):
    a = rv.uniform(-1.6, 1.6); el_ = rv.uniform(.09, .7); d = 190; s = rv.uniform(.07, .2)
    o = obj(star_me, "star"); o.location = (math.sin(a) * math.cos(el_) * d, math.cos(a) * math.cos(el_) * d, math.sin(el_) * d); o.scale = (s, s, s); STARS.append(o)

# ground that cracks open where it stands up
M_GCRACK = principled("gcrack", (0.2, 0.04, 0.0), 0.5, emit=(1.0, 0.26, 0.012), estr=6)
GCRACKS = []
def crack_seg(a, b, w1, w2):
    d = b - a; bm = bmesh.new()
    n = Vector((-d.y, d.x, 0)).normalized()
    vs = [bm.verts.new(a + n * w1), bm.verts.new(a - n * w1), bm.verts.new(b - n * w2), bm.verts.new(b + n * w2)]
    bm.faces.new(vs); return mesh_from(bm, "crk", (M_GCRACK,))
for k in range(13):
    a = k * math.tau / 13 + rv.uniform(-.2, .2); prev_p = Vector((math.sin(a) * 1.6, math.cos(a) * 1.6, .03 + k * .001)); dist = 0.0
    total = rv.uniform(7, 12)
    while dist < total:
        step = rv.uniform(.6, 1.3); a2 = a + rv.uniform(-.7, .7)
        nxt = prev_p + Vector((math.sin(a2) * step, math.cos(a2) * step, 0))
        w1 = .16 * (1 - dist / total) + .02; w2 = .16 * max(0, 1 - (dist + step) / total) + .01
        o = obj(crack_seg(prev_p, nxt, w1, w2), "gc"); GCRACKS.append((o, dist))
        if rv.random() < .28:
            a3 = a2 + rv.choice((-1, 1)) * rv.uniform(.7, 1.2); e = nxt + Vector((math.sin(a3), math.cos(a3), 0)) * rv.uniform(.6, 1.5)
            GCRACKS.append((obj(crack_seg(nxt, e, w2 * .7, .008), "gc"), dist + step))
        prev_p = nxt; dist += step
M_SLAB = principled("slabrock", (0.04, 0.02, 0.018), 0.65); add_bump(M_SLAB, 2.0, .9, .25)
slab_me = [ball_mesh(1.0, M_SLAB, 1, .25, 20 + i) for i in range(3)]
HEAVE = []
for i in range(46):
    a = rv.uniform(0, math.tau); d = rv.uniform(3.0, 6.8)
    o = obj(slab_me[i % 3], "slab"); HEAVE.append((o, a, d, [rv.random() for _ in range(6)]))

# loose textbooks on the floor: at the end they sort themselves into one small stack for each day
LOOSE = []
STACK_X = [(-9.0 + 3.0 * i, -11.5 + abs(i - 3) * .35) for i in range(7)]
slots = [(d, k) for d in range(7) for k in range(4)]; rv.shuffle(slots)
for i, (d, k) in enumerate(slots):
    while True:
        x, y = rv.uniform(-13, 13), rv.uniform(-13, 2)
        if not (abs(x) < 6.2 and y > -7.5) and not (y < -12 and abs(x) < 4): break
    ci = (d + k) % 5
    o = obj(book_mesh(1.75 - .07 * k, .42, 1.25 - .04 * k, M_COVER[ci]), "loose")
    LOOSE.append((o, Vector((x, y, .22)), rv.uniform(0, 6.28), (rv.uniform(-.2, .2), rv.uniform(-.2, .2)), d, k, rv.random()))
M_TICK = principled("tick", (0.02, 0.25, 0.08), 0.4, emit=(0.08, 1.0, 0.3), estr=3.5)
bm = bmesh.new()
def bar(bm, a, b, th):
    a, b = Vector((a[0], 0, a[1])), Vector((b[0], 0, b[1])); d = (b - a).normalized(); n = Vector((-d.z, 0, d.x)) * th
    front = [a - d * th + n, b + d * th + n, b + d * th - n, a - d * th - n]
    v1 = [bm.verts.new(p + Vector((0, -.07, 0))) for p in front]; v2 = [bm.verts.new(p + Vector((0, .07, 0))) for p in front]
    bm.faces.new(v1); bm.faces.new(v2[::-1])
    for i in range(4): bm.faces.new((v1[i], v2[i], v2[(i + 1) % 4], v1[(i + 1) % 4]))
bar(bm, (-.38, .05), (-.1, -.25), .085); bar(bm, (-.1, -.25), (.42, .38), .085)
tick_me = mesh_from(bm, "tickm", (M_TICK,))
TICKS = [obj(tick_me, "tickm") for _ in range(7)]

# ---------------------------------------------------------------- soft sprites: fire, smoke, steam, dust
def puff_texture(path, seed, stretch):
    n = 128; yy, xx = np.mgrid[0:n, 0:n] / (n - 1) * 2 - 1
    rng = np.random.default_rng(seed); acc = np.zeros((n, n))
    for octv, amp in ((5, .55), (10, .3), (22, .15)):
        small = (rng.random((octv, octv)) * 255).astype(np.uint8)
        acc += np.asarray(Image.fromarray(small).resize((n, n), Image.BICUBIC), float) / 255 * amp
    r = np.sqrt((xx * stretch) ** 2 + yy ** 2) + (acc - .5) * .9
    a = np.clip((1 - r) / .75, 0, 1) ** 1.3 * np.clip((1 - np.sqrt(xx ** 2 + yy ** 2)) * 4, 0, 1)
    Image.fromarray((a * 255).astype(np.uint8)).convert("RGB").save(path); return path
def sprite_mat(path):
    m = bpy.data.materials.new("sp"); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    tx_ = N(t, "ShaderNodeTexImage"); tx_.image = bpy.data.images.load(path); tx_.image.colorspace_settings.name = "Non-Color"; tx_.extension = "CLIP"
    at = N(t, "ShaderNodeAttribute", attribute_type="OBJECT", attribute_name="color")
    em = N(t, "ShaderNodeEmission"); t.links.new(at.outputs["Color"], em.inputs["Color"])
    fac = N(t, "ShaderNodeMath", operation="MULTIPLY"); t.links.new(tx_.outputs["Color"], fac.inputs[0]); t.links.new(at.outputs["Alpha"], fac.inputs[1])
    tp = N(t, "ShaderNodeBsdfTransparent"); mx = N(t, "ShaderNodeMixShader"); o = N(t, "ShaderNodeOutputMaterial")
    t.links.new(fac.outputs[0], mx.inputs["Fac"]); t.links.new(tp.outputs[0], mx.inputs[1]); t.links.new(em.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], o.inputs["Surface"])
    m.cycles.emission_sampling = "NONE"
    return m
def quad(m, name):
    bm = bmesh.new(); uv = bm.loops.layers.uv.new()
    vs = [bm.verts.new((x, y, 0)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    f = bm.faces.new(vs)
    for l, c in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): l[uv].uv = c
    return mesh_from(bm, name, (m,))
PUFF = [quad(sprite_mat(puff_texture(os.path.join(TEX, "puff%d.png" % i), i + 3, 1.0)), "puff%d" % i) for i in range(3)]
TONGUE = quad(sprite_mat(puff_texture(os.path.join(TEX, "tongue.png"), 11, 1.9)), "tongue")
class Pool:
    def __init__(self, n, mesh, seed):
        r = random.Random(seed); self.items = []
        for i in range(n):
            o = obj(mesh if mesh else PUFF[i % 3], "s"); o.visible_shadow = False; o.visible_diffuse = False; o.visible_glossy = False
            o.hide_render = True
            self.items.append((o, [r.random() for _ in range(8)]))
def put(o, pos, size, color, alpha, camq, roll=0.0, tall=1.0):
    if alpha <= .012 or size <= .01: o.hide_render = True; return
    o.hide_render = False
    o.matrix_world = Matrix.LocRotScale(pos, camq @ Euler((0, 0, roll)).to_quaternion(), Vector((size, size * tall, size)))
    o.color = (color[0], color[1], color[2], clamp(alpha))
BREATH = Pool(170, None, 3); BODYFIRE = Pool(54, TONGUE, 4); STEAM = Pool(80, None, 5); DUST = Pool(100, None, 6); SMOKE = Pool(26, None, 7)
ember_me = ball_mesh(1.0, principled("ember", (.3, .05, 0), .5, emit=(1.0, .3, .02), estr=7), 0 + 1)
EMBERS = [(obj(ember_me, "em"), [rv.random() for _ in range(6)]) for _ in range(330)]
M_RAIN = principled("rain", (.3, .4, .55), .2, emit=(.45, .62, .9), estr=.75)
rain_me = box_mesh(.014, .014, 1.0, M_RAIN, 0)
RAIN = [(obj(rain_me, "rn"), [rv.random() for _ in range(5)]) for _ in range(900)]
paper_me = sheet_mesh(.55, .75)
PAPERS = [(obj(paper_me, "pp"), [rv.random() for _ in range(8)]) for _ in range(46)]

# ---------------------------------------------------------------- lights and camera
def light(name, kind, color, energy, loc, size=1.0, aim=(0, 0, 4)):
    l = bpy.data.lights.new(name, kind); l.color = color; l.energy = energy
    if kind == "AREA": l.size = size
    if kind == "POINT": l.shadow_soft_size = size
    if kind == "SUN": l.angle = math.radians(3)
    o = bpy.data.objects.new(name, l); S.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o
KEY = light("key", "AREA", (1.0, 0.74, 0.62), 2600, (-13, -18, 17), 7)
FILL = light("fill", "AREA", (0.36, 0.42, 1.0), 900, (16, -14, 7), 6)
RIM = light("rim", "AREA", (1.0, 0.3, 0.05), 5200, (10, 11, 9), 4)
RIM2 = light("rim2", "AREA", (1.0, 0.16, 0.12), 2600, (-12, 9, 6), 4)
UP = light("up", "AREA", (1.0, 0.25, 0.02), 500, (0, -5.0, .25), 7, (0, -2, 6))
MOUTH = light("mouth", "POINT", (1.0, 0.45, 0.08), 0, (0, -3, 8), 1.0)
VALLEY = light("valley", "AREA", (1.0, 0.22, 0.03), 26000, (0, 34, 3), 20, (0, 60, 14))
SUNL = light("sunl", "SUN", (1.0, 0.62, 0.3), 0, (8, 30, 10), 1, (0, 0, 4))
MORN = light("morn", "AREA", (1.0, 0.7, 0.45), 0, (10, -16, 12), 8)

cam_d = bpy.data.cameras.new("cam"); cam = bpy.data.objects.new("cam", cam_d); S.collection.objects.link(cam); S.camera = cam
cam_d.sensor_width = 36
CAMQ = [None]
def look(pos, tgt, lens, fstop=None, shake=0.0, t=0.0, roll=0.0):
    pos, tgt = Vector(pos), Vector(tgt)
    if shake:
        pos += Vector((noise.noise(Vector((t * 21, 1.3, 0))), 0, noise.noise(Vector((t * 21, 9.7, 0))))) * shake
        tgt += Vector((noise.noise(Vector((t * 17, 4.1, 0))), 0, noise.noise(Vector((t * 17, 7.9, 0))))) * shake * .7
    cam.location = pos
    q = (tgt - pos).to_track_quat("-Z", "Y")
    cam.rotation_euler = (q.to_matrix() @ Matrix.Rotation(roll, 3, "Z")).to_euler()
    CAMQ[0] = cam.rotation_euler.to_quaternion()
    cam_d.lens = lens
    cam_d.dof.use_dof = fstop is not None
    if fstop is not None: cam_d.dof.focus_distance = (tgt - pos).length; cam_d.dof.aperture_fstop = fstop

# ---------------------------------------------------------------- how the creature moves
YAW = .34
STEPS = (7.72, 8.08)
RISE, EYES_OPEN, CLOSE, ROAR, SKYCUT = 4.05, 6.86, 8.25, 8.72, 9.66     # rise, eyes, cut to close-up, the roar, cut to the sky
def state(t):
    """Everything about the pose at film time t."""
    s = dict(bury=0.0, crouch=0.0, neck=0.0, head=0.0, jaw=.08, lids=1.0, brow=0.0, heave=0.0, lift={"L": 0.0, "R": 0.0}, fwd=0.0,
             arms=0.0, turn=0.0, lean=0.0, shakex=0.0, wag=0.0, cap=0.0, heat=1.0, fire=1.0, mugdown=0.0, back=0.0, gape=0.0, lunge=0.0, tremble=0.0)
    if t < ENT:
        rise = smooth(4.2, 6.0, t)
        s["bury"] = lerp(-2.3, 0, smooth(4.0, 5.4, t))
        s["crouch"] = 1 - smooth(4.4, 6.05, t)
        s["heave"] = (.5 + .5 * math.sin((t - 2.2) * 7.0)) * smooth(2.3, 3.2, t) * (1 - rise) + .12 * math.sin(t * 1.7) * (1 - smooth(2.0, 2.4, t))
        s["head"] = .25 * (1 - smooth(5.2, 6.2, t))
        s["lids"] = 1 - smooth(EYES_OPEN - .06, EYES_OPEN + .05, t)
        s["brow"] = smooth(EYES_OPEN, EYES_OPEN + .25, t)
        s["jaw"] = .05 + .06 * smooth(EYES_OPEN + .3, EYES_OPEN + .6, t) * (1 - smooth(CLOSE, CLOSE + .2, t))
        for side, when in zip("RL", STEPS):
            x = clamp((t - (when - .4)) / .4)
            s["lift"][side] = math.sin(x * math.pi) * (1 - .35 * x)
        s["fwd"] = .55 * smooth(STEPS[0] - .3, STEPS[0], t) + .55 * smooth(STEPS[1] - .3, STEPS[1], t)
        draw = smooth(CLOSE, ROAR - .08, t) * (1 - smooth(ROAR - .06, ROAR + .05, t))     # the quiet breath in
        hit = smooth(ROAR - .05, ROAR + .09, t)                                            # ROAR
        over = math.exp(-max(0, t - ROAR - .09) * 9) * hit                                 # it overshoots, then holds
        sky = smooth(SKYCUT - .06, SKYCUT + .02, t)                                        # then up to the sky
        s["neck"] = -.2 * draw + (1 - sky) * (.12 * hit + .08 * over) - .26 * sky
        s["head"] += -.16 * draw + (1 - sky) * (.44 * hit + .08 * over) - .56 * sky
        s["lean"] = -.11 * draw + (1 - sky) * .13 * hit - .08 * sky
        s["back"] = .35 * draw
        s["jaw"] += .6 * hit * (1 - .08 * sky)
        s["gape"] = hit * (1 + .18 * over) * (1 - .55 * sky)
        s["lunge"] = hit * (1 + .2 * over) * (1 - sky)
        s["tremble"] = hit * (1 - .6 * sky) * (1 - .3 * smooth(10.3, 10.6, t))
        s["brow"] *= 1 + .35 * hit
        s["arms"] = hit
        s["shakex"] = hit * .03
        s["turn"] = .1 * math.sin(t * 1.1) * smooth(6.1, 6.8, t) * (1 - smooth(7.6, CLOSE, t))
        s["wag"] = smooth(5.6, 6.6, t) * (1 + hit)
        s["heat"] = .3 + .25 * smooth(2.4, 4.2, t) + .45 * smooth(EYES_OPEN - .1, EYES_OPEN + .3, t) - .3 * draw + .7 * hit
        s["fire"] = .1 * smooth(2.8, 4.8, t) + .2 * smooth(5.2, 6.2, t) + .7 * smooth(EYES_OPEN, EYES_OPEN + .45, t) - .45 * draw + .6 * hit
    else:
        u = t - ENT
        hit = pulse(u, .55, .1, .5)
        s["back"] = .9 * smooth(.45, .8, u)
        s["lean"] = -.17 * hit
        s["neck"] = -.14 * hit
        s["head"] = -.2 * hit + .12 * smooth(1.4, 2.6, u)
        s["shakex"] = .05 * hit
        yawn = smooth(2.75, 3.25, u) * (1 - smooth(3.9, 4.4, u))
        s["head"] += -.07 * yawn
        s["neck"] += -.03 * yawn
        s["jaw"] = .08 + .45 * pulse(u, .55, .08, .25) + .55 * yawn
        s["lids"] = max(.0, .42 * smooth(1.7, 2.7, u) + .6 * yawn + .25 * smooth(4.2, 4.8, u) + .6 * smooth(4.8, 5.2, u))
        s["lids"] = min(1.0, s["lids"])
        s["brow"] = 1 - smooth(1.0, 2.0, u)
        s["crouch"] = smooth(4.25, 5.85, u)
        s["neck"] += 1.16 * smooth(4.55, 6.0, u)
        s["head"] += -1.22 * smooth(4.55, 6.0, u)
        s["lean"] += .3 * smooth(4.4, 5.9, u)
        s["arms"] = -.3 * smooth(1.6, 2.6, u)
        s["mugdown"] = smooth(4.2, 5.3, u)
        breathe = math.sin((u - 5.8) * 2.6) * smooth(5.8, 6.4, u)
        s["heave"] = .35 * breathe
        s["cap"] = smooth(5.55, 6.25, u)
        s["wag"] = 1 - smooth(2.0, 4.0, u)
        s["heat"] = lerp(1.0, .03, smooth(1.3, 4.3, u))
        flick = 1.0 if u < 1.4 else .55 + .9 * abs(noise.noise(Vector((u * 11, 3, 0))))
        s["fire"] = (1 - smooth(1.2, 3.6, u)) * flick
    return s

GM = {}
def place_creature(t):
    s = state(t); c = s["crouch"]
    wob = .12 * math.sin(t * 13) * smooth(4.1, 4.5, t) * (1 - smooth(5.5, 6.1, t)) if t < ENT else 0.0
    root = Matrix.Translation((0, -s["fwd"] + s["back"], s["bury"])) @ Matrix.Rotation(YAW + wob * .3, 4, "Z") @ Matrix.Rotation(math.pi / 2, 4, "X") @ tr(noise.noise(Vector((t * 31, 2, 0))) * s["shakex"] * 2.0, 5.3, 0)
    breath = math.sin(t * 2.2) * .05 * (1 - c)
    step_dip = -.22 * (pulse(t, STEPS[0], .06, .16) + pulse(t, STEPS[1], .06, .16))
    pose = {}
    pose["body"] = tr(wob * .4, -1.85 * c + breath + s["heave"] * .22 + step_dip, 0) @ rot(s["lean"], s["turn"] * .4, wob * .25)
    pose["neck"] = rot(s["neck"] + .02 * math.sin(t * 1.5), 0, 0)
    pose["head"] = tr(0, .1 * math.sin(t * 1.5) * (1 - c) + s["heave"] * .1, 0) @ rot(s["head"], s["turn"], 0)
    jaw = s["jaw"] + .02 * math.sin(t * 2.6) * (1 - c)
    pose["upper"] = rot(-jaw * .55 - .36 * s["gape"], 0, 0); pose["lower"] = rot(jaw - .3 * s["gape"], 0, 0)
    pose["neck"] = tr(1.15 * s["lunge"], -.2 * s["lunge"], 1.9 * s["lunge"]) @ rot(0, .22 * s["lunge"], -.07 * s["lunge"]) @ pose["neck"]
    if s["tremble"]:                                  # the whole head shudders with the roar
        k = s["tremble"]
        pose["head"] = pose["head"] @ rot(.035 * k * noise.noise(Vector((t * 34, 3, 0))), .05 * k * noise.noise(Vector((t * 29, 6, 0))), .06 * k * noise.noise(Vector((t * 31, 9, 0))))
    for sgn, side in ((-1, "L"), (1, "R")):
        lift = s["lift"][side]
        pose["leg" + side] = tr(sgn * .55 * c, .95 * lift, .5 * c + .9 * lift)
        for i in range(3):
            pose["leg%s%d" % (side, i)] = tr(sgn * c * (.25 * i), c * (.42 * i + .02), c * (.3 - .25 * i)) @ rot(0, sgn * c * .3 * i, 0)
        pose["foot" + side] = tr(sgn * .2 * c, .42 * c, 1.15 * c) @ rot(-.3 * lift, sgn * .2 * c, 0)
        a = s["arms"]
        md = s["mugdown"]
        pose["arm" + side] = tr(sgn * .35 * c, -.55 * c, .35 * c) @ rot(-.75 * a * (a > 0) - .35 * a * (a <= 0) - .25 * c + .05 * math.sin(t * 1.8 + sgn), 0, sgn * (.38 * max(0, a) + .04 * math.sin(t * 1.3 + sgn)))
    md = s["mugdown"]
    pose["mug"] = tr(1.15 * md, -.35 * md, .5 * md)
    for j, name in enumerate(PLATES):
        unfold = smooth(5.1 + j * .18, 5.9 + j * .18, t) if t < ENT else 1 - .55 * smooth(4.6, 6.0, t - ENT)
        pose[name] = rot(math.sin(t * 2.2 - j * .7) * .07 - .2 * (1 - unfold), 0, 0)
        for sg in (-1, 1): pose[name + str(sg)] = rot(0, sg * 1.0 * (1 - unfold), sg * .25 * (1 - unfold))
    for i, name in enumerate(TAIL):
        curl = .16 * c
        pose[name] = rot(0, math.sin(t * 2.1 - i * .55) * .045 * s["wag"] + curl, -.05 * c)
        if i == 0: pose[name] = tr(0, 1.1 * c, .2 * c) @ pose[name]
    lids = s["lids"]
    for sg in (-1, 1):
        pose["eye%d" % sg] = Matrix.Identity(4)
        pose["lid%d" % sg] = rot(lerp(-1.95, 0.02, lids), 0, -sg * .2 * s["brow"])
        angry = s["brow"]
        pose["brow%d" % sg] = tr(0, lerp(.2, 0, angry), 0) @ rot(0, 0, sg * lerp(-.2, .4, angry))
    pose["cap"] = tr(0, (1 - s["cap"]) * 3.5, 0) @ rot(0, 0, (1 - s["cap"]) * 1.2)
    GM.clear()
    def mat_of(n):
        if n not in GM:
            par, p = GROUPS[n]
            GM[n] = (mat_of(par) if par else root) @ Matrix.Translation(p) @ pose.get(n, Matrix.Identity(4))
        return GM[n]
    for n in GROUPS: mat_of(n)
    mug_drop = None
    for o, g, local in PARTS:
        if g == "mug" and md > 0:
            # the mug is set down on the floor beside it
            here = GM["mug"] @ local
            rest = Matrix.Translation((5.0, -5.0, .45)) @ Matrix.Rotation(math.pi / 2, 4, "X") @ (tr(0, 0, 0) @ local)
            a, b = here.decompose(), rest.decompose()
            p = a[0].lerp(b[0], md); p.z += math.sin(md * math.pi) * 1.0
            o.matrix_world = Matrix.LocRotScale(p, a[1].slerp(b[1], md), a[2])
            continue
        o.matrix_world = GM[g] @ local
    for o in TEETH: o.matrix_world = o.matrix_world @ Matrix.Diagonal((1 + .15 * s["gape"], 1 + .65 * s["gape"], 1 + .15 * s["gape"], 1))
    g = s["gape"]                                     # the tongue lolls out over the teeth when it roars
    TONGUE_PART.matrix_world = GM["lower"] @ tr(0, .08 + .06 * g, 1.55 + .2 * g) @ rot(.06 * g, 0, 0) @ Matrix.Diagonal((.55 - .09 * g, .13 + .04 * g, 1.0 + .35 * g, 1))
    for o in CAPS: o.hide_render = s["cap"] <= .001
    closed = lids > .93
    for o in EYES: o.hide_render = closed
    for o in LASH: o.hide_render = not closed
    return s

def world_of(g, p=(0, 0, 0)): return GM[g] @ Vector(p)

# ---------------------------------------------------------------- the camera work
ROAR_AT = []
def find_roar():
    """where the mouth will be when it roars: the close-up camera stands still there and lets the head lunge at it"""
    if not ROAR_AT:
        place_creature(ROAR + .35)
        ROAR_AT.append(world_of("head", (0, .72, 1.55)))

def camera(t):
    def sh(when, amt, dur=.45): return amt * math.exp(-(t - when) / (dur / 3)) if t >= when else 0
    if t < ENT:
        shake = .05 * smooth(2.3, 3.2, t) * (1 - smooth(5.9, 6.4, t)) + sh(RISE, .25, .7) + sh(STEPS[0], .34, .4) + sh(STEPS[1], .4, .4)
        if t < 2.2:                                    # the valley, late at night
            k = smooth(0, 2.2, t)
            look(vl((9.5, -40, 10.5), (4.0, -29, 5.2), k), vl((0, 0, 5.0), (0, 0, 3.2), k), 48, None, 0, t, lerp(.035, 0, k))
        elif t < 3.95:                                 # the ground cracks
            k = smooth(2.2, 3.95, t)
            look(vl((-9.6, -13.6, 5.4), (-7.0, -12.0, 2.3), k), vl((0, -1.2, .4), (0, -.6, 1.9), k), 34, None, shake, t, lerp(-.06, -.02, k))
        elif t < 6.05:                                 # it stands up
            k = smooth(3.95, 6.05, t)
            look(vl((10.5, -18.5, 1.7), (7.0, -22.5, 1.6), k), vl((0, -.5, 2.4), (0, -.8, 6.0), k), 32, None, shake, t, lerp(.07, .02, k))
        elif t < 7.45:                                 # the face, and the eyes snap open
            k = smooth(6.05, 7.45, t)
            head = world_of("head", (0, .45, .9))
            off = Matrix.Rotation(YAW, 3, "Z") @ vl((3.3, -10.2, -.5), (2.1, -8.5, -.25), k)
            look(head + off, head + Vector((0, 0, .3)), 52, 1.4, sh(EYES_OPEN, .06), t, lerp(.05, 0, k))
        elif t < CLOSE:                                # two heavy steps
            k = smooth(7.45, CLOSE, t)
            look(vl((-15.5, -19.0, .9), (-16.5, -20.5, 1.0), k), vl((-.5, -.8, 5.3), (-.5, -1.0, 5.6), k), 31, None, shake, t, -.05)
        elif t < SKYCUT:                               # THE ROAR: low, close, right down its throat
            a = smooth(CLOSE, ROAR, t); after = max(0.0, t - ROAR)
            at = ROAR_AT[0]; front = Vector((math.sin(YAW + .7), -math.cos(YAW + .7), 0))
            dist = lerp(13.4, 12.0, a) + .6 * smooth(0, .12, after) - .7 * smooth(.2, .9, after)
            kick = (.34 * math.exp(-after / .3) + .09) if t >= ROAR else 0.0
            look(at + front * dist + Vector((0, 0, -1.2)), at, 36 + (5.0 * math.exp(-after * 5) if t >= ROAR else 0), lerp(.3, .16, a), kick, t, lerp(.0, -.04, a) + (.075 * math.exp(-after * 5) * math.sin(after * 40) if t >= ROAR else 0))
        else:                                          # fire into the sky
            k = smooth(SKYCUT, 10.5, t)
            look(vl((-17.0, -18.5, .9), (-18.5, -21.0, 1.0), k), vl((-3.0, .6, 6.5), (-2.7, 1.0, 7.0), k), 30, None, sh(SKYCUT, .3, .9) + .09, t, lerp(-.05, -.02, k))
    else:
        u = t - ENT
        def shu(when, amt, dur=.45): return amt * math.exp(-(u - when) / (dur / 3)) if u >= when else 0
        if u < 2.05:                                   # the last answer lands; the first drops
            k = smooth(0, 2.05, u)
            look(vl((-12.5, -21.0, 3.2), (-10.0, -20.0, 4.4), k), vl((0, -1, 5.6), (0, -1, 5.3), k), 33, None, shu(.55, .3, .6), t, .025)
        elif u < 4.45:                                 # the fire goes out; a great big yawn
            k = smooth(2.05, 4.45, u)
            head = world_of("head", (0, .35, .8))
            off = Matrix.Rotation(YAW, 3, "Z") @ vl((-9.0, -14.0, 3.0), (-5.6, -15.0, 3.4), k)
            look(head + off, head + Vector((0, 0, .45)), 45, 2.0, 0, t, lerp(-.03, 0, k))
        elif u < 6.2:                                  # it settles down
            k = smooth(4.45, 6.2, u)
            look(vl((11.0, -18.0, 2.2), (8.0, -19.5, 3.3), k), vl((0, -1.6, 5.0), (0, -2.6, 2.2), k), 30, None, shu(5.75, .08), t, 0)
        else:                                          # morning, and one small stack a day
            k = smooth(6.2, 8.5, u)
            look(vl((3.0, -30.0, 5.0), (0, -37.0, 8.2), k), vl((0, -5.0, 2.4), (0, -5.0, 3.7), k), 36, None, 0, t, lerp(.02, 0, k))

# ---------------------------------------------------------------- one frame
def fire_colour(a):
    keys = ((0.0, (3.6, 2.4, .9)), (.18, (3.2, 1.25, .12)), (.45, (2.0, .42, .02)), (.75, (.75, .07, .005)), (1.0, (.12, .015, .01)))
    for (a0, c0), (a1, c1) in zip(keys, keys[1:]):
        if a <= a1: return mix3(c0, c1, (a - a0) / (a1 - a0))
    return keys[-1][1]

def set_scene(f):
    t = f / FPS; u = t - ENT; ent = t < ENT
    find_roar()
    s = place_creature(t)
    camera(t); q = CAMQ[0]
    rain = 0.0 if ent else smooth(.7, 2.0, u) * (1 - smooth(5.9, 6.7, u))
    cool = 0.0 if ent else smooth(.7, 2.6, u)
    dawn = 0.0 if ent else smooth(5.9, 8.2, u)
    roar = smooth(ROAR - .02, ROAR + .12, t) if ent else 0.0
    hush = smooth(CLOSE, CLOSE + .3, t) * (1 - roar) if ent else 0.0
    sky = smooth(SKYCUT - .04, SKYCUT + .1, t) if ent else 0.0
    close = ent and CLOSE <= t < SKYCUT
    flare = sky * (.2 + .1 * noise.noise(Vector((t * 9, 0, 0))))
    set_sky(cool, dawn, flare)
    # heat: books, seams, mouth, ground, volcano
    heat = s["heat"]; flick = 1 + .18 * noise.noise(Vector((t * 7, 5, 0)))
    for m in M_COVER: set_heat(m, 2.6 * heat * flick if (ent or u < 4.6) else 2.6 * .03 * (1 - smooth(4.6, 5.6, u)))
    estr(M_LV, (.05 + 2.4 * heat * flick) * (1 - .75 * roar)); estr(M_HOT, (.02 + 2.7 * heat * flick) * (1 - .9 * roar)); estr(M_HORN, .15 + .9 * heat)
    estr(M_FURNACE, lerp(.3 + 1.2 * heat, 1.15, roar) * flick if (ent or u < 1.4) else 3.0 * (1 - smooth(1.2, 3.0, u)))
    estr(M_THROAT, .25 * min(1.0, heat))
    bsdf(M_HOT).inputs["Emission Color"].default_value = (*mix3((1.0, .46, .05), (1.0, .09, .004), roar * (1 - sky)), 1)
    lava = (lerp(.55, 1.25, smooth(2.3, 4.0, t)) if ent else 1 - .9 * cool) * (1 - .6 * dawn)
    set_heat(M_GROUND, 2.4 * lava); set_heat(M_VOLC, 2.6 * (1 - .75 * cool)); estr(M_CRATER, 6 * (1 - .8 * cool))
    eyes = 7.0 if ent else lerp(7.0, 2.2, smooth(1.0, 3.0, u))
    estr(M_EYE, eyes * (1 + 1.2 * pulse(t, EYES_OPEN, .03, .25)) * (1 - .35 * hush))
    haze = mix3(mix3((.2, .03, .006), (.022, .036, .07), cool), (.75, .36, .2), dawn)
    for m in FOGGED: m.node_tree.nodes["haze"].inputs["Color"].default_value = (*haze, 1)
    bg.inputs["Strength"].default_value = 1.0
    # lights
    hit = 0.0 if ent else pulse(u, .55, .06, .3)
    KEY.data.color = mix3(mix3((1.0, .74, .62), (.6, .74, 1.0), cool), (1.0, .8, .58), dawn)
    KEY.data.energy = (lerp(1100, 2200, smooth(2.0, 6.0, t)) * (1 - .55 * hush) * (.55 if close else 1) if ent else 2400 + 8000 * hit) * (1 + .1 * dawn)
    FILL.data.energy = 900 + 500 * cool
    RIM.data.color = mix3(mix3((1.0, .3, .05), (.3, .55, 1.0), cool), (1.0, .6, .25), dawn)
    RIM.data.energy = 5200 * (1 - .4 * hush + .7 * roar)
    RIM2.data.color = mix3(mix3((1.0, .16, .12), (.35, .3, 1.0), cool), (1.0, .45, .5), dawn)
    UP.data.energy = (lerp(150, 900, smooth(2.3, 4.1, t)) * (1 - .6 * hush) * (1 + .5 * roar) if ent else 700 * (1 - smooth(1.0, 3.5, u))) * flick
    VALLEY.data.energy = 26000 * (1 - .85 * cool) * (1 - dawn)
    SUNL.data.energy = 3.2 * dawn
    MORN.data.energy = 3200 * dawn
    # sun and stars
    sun_ball.hide_render = dawn <= 0.02
    sun_ball.location = (-27, 168, lerp(-2, 17, smooth(5.9, 8.4, u)) if not ent else -40)
    for o in STARS: o.hide_render = (not ent) and (cool > .5 or dawn > .2)
    # ---- the ground opens
    for o, dist in GCRACKS:
        g = smooth(2.35 + dist * .12, 2.6 + dist * .12, t) if ent else 1 - smooth(1.5, 3.8, u)
        o.hide_render = g <= .02
    estr(M_GCRACK, (3.5 + 3 * smooth(2.8, 4.1, t) * (1 - .5 * smooth(6.1, 7.5, t))) if ent else 3.5 * (1 - .92 * smooth(.9, 3.6, u)))
    for o, a, d, r in HEAVE:
        x, y = math.sin(a) * d, math.cos(a) * d - (0.6)
        up = smooth(2.6 + r[0] * 1.3, 3.0 + r[0] * 1.3, t) if ent else 1.0
        jump = 0.0
        if ent:
            for when in (RISE, ROAR) + STEPS:
                dt = t - when
                if 0 <= dt < .8: jump += max(0, 3.4 * dt - 5.0 * dt * dt) * (.6 + r[1] * 2.0)
        s_ = .25 + r[2] * .7
        o.location = (x, y, -s_ * .7 + up * s_ * (.75 + .3 * r[3]) + jump)
        o.scale = (s_ * 1.3, s_, s_ * .5); o.rotation_euler = ((r[4] - .5) * 1.1 * up + jump * r[0], (r[5] - .5) * 1.1 * up, a * 3)
        o.hide_render = up <= 0.01
    # ---- loose books, and the daily stacks
    for i, (o, home, yaw, tilt, day, k, r) in enumerate(LOOSE):
        hop = 0.0
        if ent:
            for when in (RISE, ROAR) + STEPS:
                dt = t - when - r * .05
                if 0 <= dt < .8: hop += max(0, 2.6 * dt - 6 * dt * dt) * (.6 + r) * (.35 if home.y < -9 else 1)
            p = home + Vector((0, 0, hop)); e = Euler((tilt[0] + hop * r, tilt[1], yaw + hop * 2 * (r - .5)))
        else:
            start = 6.0 + day * .09 + k * .2
            x = smooth(start, start + .62, u)
            sx, sy = STACK_X[day]
            goal = Vector((sx, sy, .23 + k * .43))
            p = home.lerp(goal, x); p.z += math.sin(x * math.pi) * (2.2 + r * 1.2)
            e = Euler((lerp(tilt[0], 0, x), lerp(tilt[1], 0, x) + math.sin(x * math.pi) * (r - .5), lerp(yaw, math.pi * 2 * (yaw > math.pi) + (r - .5) * .14, x)))
        o.matrix_world = Matrix.LocRotScale(p, (e.to_matrix() @ Matrix.Rotation(math.pi / 2, 3, "X")).to_quaternion(), Vector((1, 1, 1)))
    for d, o in enumerate(TICKS):
        x = 0.0 if ent else smooth(7.35 + d * .09, 7.6 + d * .09, u)
        o.hide_render = x <= .01
        sx, sy = STACK_X[d]
        over = 1 + .45 * math.sin(x * math.pi)
        o.matrix_world = Matrix.LocRotScale(Vector((sx, sy - .2, 2.55 + .06 * math.sin(t * 3 + d))), None, Vector((x * over,) * 3))
    # ---- papers drifting down the valley like leaves
    for i, (o, r) in enumerate(PAPERS):
        fall = (r[0] * 17 - t * (.5 + r[1] * .7)) % 17
        x = -15 + r[2] * 30 + math.sin(t * .8 + r[3] * 6) * 1.4
        y = -8 + r[4] * 30
        if not ent and u > 1.0: fall -= (u - 1.0) * (2.0 + r[5] * 2)
        o.hide_render = fall < .05 or (y < -2 and abs(x) < 4)
        o.location = (x, y, max(.05, fall)); o.rotation_euler = (1.2 + math.sin(t * 1.3 + r[5] * 6) * .9, math.sin(t * .9 + r[6] * 6) * .8, r[7] * 6 + t * (r[5] - .5))
    # ---- embers
    fire = s["fire"]
    for i, (o, r) in enumerate(EMBERS):
        life = 1 if ent else 1 - smooth(.8 + r[5] * 2.2, 1.6 + r[5] * 2.2, u)
        z = (r[0] * 16 + t * (.7 + r[1] * 1.6)) % 16
        x = -17 + r[2] * 34 + math.sin(t * 1.3 + r[3] * 9) * .9; y = -10 + r[3] * 36
        if ent and i % 3 == 0 and t > 2.6:             # a ring of them bursts from the cracks
            a = r[2] * math.tau; rad = 1.5 + r[3] * 6
            z = (r[0] * 9 + (t - 2.6) * (1.4 + r[1] * 3)) % 9; x = math.sin(a) * rad + math.sin(t * 3 + i) * .3; y = math.cos(a) * rad
        sz = (.016 + r[4] * r[4] * .038) * life * clamp(z * 2)
        o.hide_render = sz < .006
        o.location = (x, y, z); o.scale = (sz, sz, sz * 1.8)
    # ---- rain
    for i, (o, r) in enumerate(RAIN):
        o.hide_render = not (rain > 0 and i / len(RAIN) < rain)
        if o.hide_render: continue
        z = (r[0] * 20 - t * (15 + r[1] * 6)) % 20
        o.location = (-20 + r[2] * 40 + z * .12, -22 + r[3] * 36, z)
        if (o.location - cam.location).length < 11: o.hide_render = True
        o.rotation_euler = (0, .12, 0); o.scale = (1, 1, .35 + r[4] * .5)
    # ---- fire in its mouth and straight up into the sky
    mouth = world_of("head", (0, -.3, 2.0))
    throat = world_of("head", (0, -.3, .25))
    aim = (GM["head"].to_3x3() @ Vector((0, .18, 1))).normalized()
    side = aim.orthogonal().normalized(); side2 = aim.cross(side)
    for i, (o, r) in enumerate(BREATH.items):
        born = SKYCUT - .45 + (i / len(BREATH.items)) * 1.35 + r[0] * .03
        age = (t - born) / .72
        if not (ent and t >= SKYCUT and 0 <= age < 1): o.hide_render = True; continue
        a = r[1] * math.tau; spread = (r[2] ** .5) * (.3 + age * 2.6)
        p = mouth + aim * (age * (11.5 + r[3] * 4) * (1 - .25 * age)) + (side * math.cos(a) + side2 * math.sin(a)) * spread + Vector((0, 0, age * age * 1.5))
        put(o, p, .85 + age * (2.6 + r[4] * 1.4), fire_colour(clamp(age * 1.1 + (r[5] - .5) * .25)), (1 - age ** 2) * .9 * clamp(age * 12 + .3), q, r[6] * 6 + t * (r[7] - .5) * 5)
    glow_ = smooth(EYES_OPEN, EYES_OPEN + .4, t) * .25 * (1 - hush) + roar * .9
    MOUTH.location = mouth + aim * 3.4 if (ent and t >= SKYCUT) else throat + (mouth - throat) * .35
    MOUTH.data.energy = (260 * glow_ * (.35 if close else 1) + 3000 * sky) * (1 + .3 * noise.noise(Vector((t * 15, 8, 0)))) if ent else 260 * fire
    # ---- flames burning on it
    anchors = (("upper", (-.6, 1.3, .2)), ("upper", (.5, 1.35, -.1)), ("upper", (.0, 1.3, .9)), ("body", None), ("plate0", (0, 1.0, -.2)), ("plate1", (.3, 1.0, -.2)),
               ("tail8", (0, .3, 0)), ("tail8", (-.2, .5, 0)), ("tail4", (0, .5, 0)))
    for i, (o, r) in enumerate(BODYFIRE.items):
        g, p = anchors[i % len(anchors)]
        if close and g == "upper": o.hide_render = True; continue      # nothing may burn in front of the face
        if p is None:
            sg = -1 if (i // len(anchors)) % 2 else 1
            p = tuple(Vector((sg * (1.5 + r[0] * .35), .55 - r[1] * .5, -.4)) - absolute("body"))
        big = .62 if g.startswith("tail8") else .5
        age = (t * (1.5 + r[2] * .9) + r[3]) % 1.0
        base = world_of(g, p)
        pos = base + Vector(((r[4] - .5) * .8 + math.sin(t * 7 + i) * .12, (r[5] - .5) * .5, age * (1.3 + r[6])))
        size = big * (1 - age * .7) * (.6 + r[7] * .6) * (.4 + .75 * min(1.4, fire))
        if close: size *= 1 + .5 * roar; pos.z += age * 1.6 * roar       # flames rear up behind the head
        put(o, pos, size, fire_colour(.1 + age * .75), fire * math.sin(min(1, age * 1.15 + .08) * math.pi) * .8, q, math.sin(t * 5 + i * 2) * .3, 1.9)
    # ---- steam as the rain cools it
    spots = (("upper", (0, 1.4, .8)), ("upper", (-.9, .7, 1.8)), ("body", (1.6, 3.0, .4)), ("body", (-1.6, 2.6, .4)), ("body", (0, 3.6, 1.2)), ("neck", (0, 1.3, .2)), ("tail3", (0, .5, 0)), (None, (4.2, -3.0, 0)), (None, (-4.5, -2.0, 0)), (None, (2.0, -5.5, 0)))
    for i, (o, r) in enumerate(STEAM.items):
        g, p = spots[i % len(spots)]
        life = 1.5
        k = math.floor((t + r[0] * life) / life); age = ((t + r[0] * life) % life) / life
        born = t - age * life - ENT
        amt = 0.0 if ent else smooth(1.0, 1.9, born) * (1 - smooth(2.9, 4.8, born))
        if amt <= .01: o.hide_render = True; continue
        base = world_of(g, p) if g else Vector(p)
        pos = base + Vector(((r[1] - .5) * 1.6 + age * (r[2] - .3) * 1.6, (r[3] - .5) * 1.0 - .5, age * (2.6 + r[4] * 1.6)))
        put(o, pos, .45 + age * (1.2 + r[5]), (.34, .39, .5), amt * math.sin(age * math.pi) * .42, q, r[6] * 6 + age * (r[7] - .5) * 3)
    # ---- dust and sparks thrown by the rising and the steps
    events = ((RISE + .1, 0, -.5, 2.0, 3.0, .9), (STEPS[0], 2.3, -2.2, .7, 3.0, .06), (STEPS[1], -1.2, -3.0, .7, 3.0, .06), (ROAR, 0, -2.0, 3.0, 17.0, .04))
    for i, (o, r) in enumerate(DUST.items):
        when, cx, cy, rad0, reach, spread_t = events[i % 4]
        d = (t - when - r[0] * spread_t) / 1.25
        if not (ent and 0 <= d < 1) or (close and i % 4 == 3): o.hide_render = True; continue
        a = r[1] * math.tau; rad = rad0 + r[2] * 1.5 * (i % 4 != 3) + (1 - (1 - d) ** 2) * (reach + r[3] * 2.5 * (i % 4 != 3))
        pos = Vector((cx + math.cos(a) * rad * 1.15, cy + math.sin(a) * rad * .8, .3 + r[4] * .8 + d * 1.4))
        put(o, pos, .5 + d * (1.1 + r[5]), (.16 + .1 * (r[6] > .7), .048, .026), (1 - d) * .6 * clamp(d * 14), q, r[7] * 6)
    # ---- smoke over the volcano
    for i, (o, r) in enumerate(SMOKE.items):
        age = (i / len(SMOKE.items) + t * .025) % 1.0
        pos = Vector((9 - age * 26 + (r[0] - .5) * 8, 133 + (r[1] - .5) * 8, 40 + age * 34))
        c = mix3(mix3((.16, .03, .014), (.03, .04, .065), cool), (.75, .42, .32), dawn)
        put(o, pos, 4 + age * 13, mix3(c, (c[0] * .4, c[1] * .4, c[2] * .6), age), (1 - age) * .8 * clamp(age * 8), q, r[2] * 6 + t * .1 * (r[3] - .5))
    for l in (MOUTH, SUNL, MORN, UP, VALLEY): l.hide_render = l.data.energy < 1
    if ent and (EYES_OPEN - 1.0 <= t < 7.45 or close):
        face = world_of("head", (0, .2, 1.8)); ray = face - cam.location; far = ray.length + 1.5; ray.normalize()
        for o in [o for o, r in PAPERS] + [o for o, r in EMBERS] + [o for o, r in STEAM.items]:
            v = o.location - cam.location; along = v.dot(ray)
            if along < far and (v - ray * along).length < along * .42: o.hide_render = True
    return s

def render(f, path=None, scale=100, samples=8):
    set_scene(f)
    S.render.resolution_percentage = scale; C.samples = samples
    S.render.filepath = path or os.path.join(OUT, "%04d.png" % f)
    bpy.ops.render.render(write_still=True)

if __name__ == "__main__":
    import time
    mode = sys.argv[1]
    if mode == "stills":
        for f in map(int, sys.argv[2:]):
            a = time.time(); render(f, os.path.join(WORK, "still_%04d.png" % f), int(os.environ.get("SCALE", "50")), 8)
            print("STILL", f, round(time.time() - a, 1), flush=True)
    else:
        first = int(sys.argv[2]) if len(sys.argv) > 2 else 0; last = int(sys.argv[3]) if len(sys.argv) > 3 else TOTAL
        todo = list(range(first, min(last, TOTAL)))
        stop = float(os.environ.get("STOP_AT", "0"))   # optional: after this time (epoch seconds) skip the in-between frames
        for f in todo[0::2] + todo[1::2]:              # every other frame first, so a whole film exists early
            p = os.path.join(OUT, "%04d.png" % f)
            if stop and f % 2 != first % 2 and time.time() > stop: break
            if not os.path.exists(p):
                a = time.time(); render(f, p + ".part.png"); os.replace(p + ".part.png", p)
                print("FRAME", f, round(time.time() - a, 1), flush=True)
