"""The Final Examiner: entrance and defeat films. Original art built by code, rendered with Cycles.
   FILM_WORK=<scratch folder> python film.py stills 40 200 ...   |   FILM_WORK=... python film.py render 0 432"""
import bpy, bmesh, json, math, os, random, sys, time
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector, Matrix, Euler, Quaternion, noise
from PIL import Image, ImageDraw, ImageFont

WORK = os.environ.get("FILM_WORK") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "work")
OUT = os.path.join(WORK, "raw"); TEX = os.path.join(WORK, "tex")
os.makedirs(OUT, exist_ok=True); os.makedirs(TEX, exist_ok=True)
FPS = 24
ENT = 10.25                      # rendered seconds of the entrance; the defeat follows
DEF = 8.0
TOTAL = int((ENT + DEF) * FPS)
FONT = "/usr/share/fonts/truetype/dejavu/"
def font(name, size): return ImageFont.truetype(FONT + name, size)
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def smooth(a, b, x):
    u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u)
def lerp(a, b, u): return a + (b - a) * u
def vl(a, b, u): return Vector(a).lerp(Vector(b), u)
def lin(h):                      # site colour (sRGB hex) to linear
    return tuple(((c / 255) / 12.92 if c / 255 <= .04045 else (((c / 255) + .055) / 1.055) ** 2.4) for c in ((h >> 16) & 255, (h >> 8) & 255, h & 255))

# ---------------------------------------------------------------- scene
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
S.render.engine = "CYCLES"; S.cycles.device = "CPU"
C = S.cycles
C.samples = 10; C.use_adaptive_sampling = True; C.adaptive_threshold = 0.09; C.use_denoising = True
C.max_bounces = 3; C.diffuse_bounces = 1; C.glossy_bounces = 2; C.transmission_bounces = 2; C.transparent_max_bounces = 6
C.caustics_reflective = False; C.caustics_refractive = False; C.sample_clamp_indirect = 5.0; C.blur_glossy = 1.0
C.denoising_prefilter = "FAST"
SCALE, SAMPLES = 90, 6              # picture is 922x385, finished at 1280x536
S.render.resolution_x, S.render.resolution_y = 1024, 428
S.render.use_persistent_data = True
S.render.image_settings.file_format = "PNG"
S.view_settings.view_transform = "AgX"
S.view_settings.look = "AgX - Medium High Contrast"

# ---------------------------------------------------------------- the sky: night stars, then dawn
world = bpy.data.worlds.new("w"); S.world = world; world.use_nodes = True
nt = world.node_tree; nt.nodes.clear()
def N(tree, kind, **kw):
    n = tree.nodes.new(kind)
    for k, v in kw.items(): setattr(n, k, v)
    return n
def L(tree, a, b): tree.links.new(a, b)
def ramp_node(tree, stops):
    r = N(tree, "ShaderNodeValToRGB"); e = r.color_ramp.elements
    e[0].position, e[0].color = stops[0][0], (*stops[0][1], 1); e[1].position, e[1].color = stops[-1][0], (*stops[-1][1], 1)
    for p, c in stops[1:-1]:
        m = e.new(p); m.color = (*c, 1)
    return r
def mix(tree, blend="MIX"):
    m = N(tree, "ShaderNodeMix"); m.data_type = "RGBA"; m.blend_type = blend; return m
def math_node(tree, op, v=None):
    m = N(tree, "ShaderNodeMath", operation=op)
    if v is not None: m.inputs[1].default_value = v
    return m
tc = N(nt, "ShaderNodeTexCoord"); sep = N(nt, "ShaderNodeSeparateXYZ"); L(nt, tc.outputs["Generated"], sep.inputs[0])
night = ramp_node(nt, [(0, (0.035, 0.022, 0.09)), (0.25, (0.012, 0.01, 0.055)), (0.8, (0.002, 0.002, 0.016))])
dawn = ramp_node(nt, [(0.14, (1.0, 0.36, 0.06)), (0.32, (0.85, 0.2, 0.17)), (0.5, (0.33, 0.1, 0.36)), (0.85, (0.04, 0.09, 0.4))])
L(nt, sep.outputs["Z"], night.inputs[0]); L(nt, sep.outputs["Z"], dawn.inputs[0])
neb = N(nt, "ShaderNodeTexNoise"); neb.inputs["Scale"].default_value = 2.4; neb.inputs["Detail"].default_value = 7; neb.inputs["Distortion"].default_value = .8
L(nt, tc.outputs["Generated"], neb.inputs["Vector"])
nr = ramp_node(nt, [(0.48, (0, 0, 0)), (0.78, (1, 1, 1))]); L(nt, neb.outputs["Fac"], nr.inputs[0])
m1 = mix(nt, "ADD"); L(nt, nr.outputs[0], m1.inputs["Factor"]); L(nt, night.outputs[0], m1.inputs["A"]); m1.inputs["B"].default_value = (0.05, 0.018, 0.12, 1)
def star_layer(scale, size, bright, prev):
    v = N(nt, "ShaderNodeTexVoronoi"); v.inputs["Scale"].default_value = scale; L(nt, tc.outputs["Generated"], v.inputs["Vector"])
    lt = math_node(nt, "LESS_THAN", size); L(nt, v.outputs["Distance"], lt.inputs[0])
    wh = N(nt, "ShaderNodeSeparateColor"); L(nt, v.outputs["Color"], wh.inputs[0])
    pw = math_node(nt, "POWER", 3.0); L(nt, wh.outputs[0], pw.inputs[0])
    mu = math_node(nt, "MULTIPLY"); L(nt, lt.outputs[0], mu.inputs[0]); L(nt, pw.outputs[0], mu.inputs[1])
    mu2 = math_node(nt, "MULTIPLY", bright); L(nt, mu.outputs[0], mu2.inputs[0])
    sc = N(nt, "ShaderNodeVectorMath", operation="SCALE"); sc.inputs[0].default_value = (0.8, 0.85, 1.0); L(nt, mu2.outputs[0], sc.inputs["Scale"])
    ad = N(nt, "ShaderNodeVectorMath", operation="ADD"); L(nt, prev, ad.inputs[0]); L(nt, sc.outputs[0], ad.inputs[1])
    return ad.outputs[0]
sk = star_layer(70, 0.09, 5.0, m1.outputs["Result"]); sk = star_layer(190, 0.13, 1.6, sk)
cl = N(nt, "ShaderNodeTexNoise"); cl.inputs["Scale"].default_value = 3.0; cl.inputs["Detail"].default_value = 6
mp = N(nt, "ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1, 1, 4.5); L(nt, tc.outputs["Generated"], mp.inputs["Vector"]); L(nt, mp.outputs[0], cl.inputs["Vector"])
cr = ramp_node(nt, [(0.5, (0, 0, 0)), (0.7, (1, 1, 1))]); L(nt, cl.outputs["Fac"], cr.inputs[0])
m2 = mix(nt); L(nt, cr.outputs[0], m2.inputs["Factor"]); L(nt, dawn.outputs[0], m2.inputs["A"]); m2.inputs["B"].default_value = (1.3, 0.55, 0.2, 1)
DAWN = mix(nt); DAWN.inputs["Factor"].default_value = 0; L(nt, sk, DAWN.inputs["A"]); L(nt, m2.outputs["Result"], DAWN.inputs["B"])
bg = N(nt, "ShaderNodeBackground"); wo = N(nt, "ShaderNodeOutputWorld")
L(nt, DAWN.outputs["Result"], bg.inputs["Color"]); L(nt, bg.outputs[0], wo.inputs[0])

# ---------------------------------------------------------------- materials
def mat(name, color, rough=0.5, emit=None, estr=0.0, metal=0.0, coat=0.0, image=None, bump=0.0, bscale=3.0, sheen=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; p = t.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*color, 1); p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal; p.inputs["Coat Weight"].default_value = coat
    p.inputs["Sheen Weight"].default_value = sheen
    if emit:
        p.inputs["Emission Color"].default_value = (*emit, 1); p.inputs["Emission Strength"].default_value = estr
    if image:
        tx = N(t, "ShaderNodeTexImage"); tx.image = image
        L(t, tx.outputs["Color"], p.inputs["Base Color"])
        L(t, tx.outputs["Color"], p.inputs["Emission Color"]); p.inputs["Emission Strength"].default_value = estr
    if bump:
        n = N(t, "ShaderNodeTexNoise"); n.inputs["Scale"].default_value = bscale; n.inputs["Detail"].default_value = 4
        g = N(t, "ShaderNodeNewGeometry")
        b = N(t, "ShaderNodeBump"); b.inputs["Strength"].default_value = bump; b.inputs["Distance"].default_value = 0.3
        L(t, g.outputs["Position"], n.inputs["Vector"]); L(t, n.outputs["Fac"], b.inputs["Height"]); L(t, b.outputs[0], p.inputs["Normal"])
    return m
def pval(m, name, v): m.node_tree.nodes["Principled BSDF"].inputs[name].default_value = v
def objcolor_mat(name, base, strength, rough=0.4, metal=0.0):
    """Glow comes from each object's own colour, so shared meshes can light up one by one."""
    m = mat(name, base, rough, metal=metal)
    t = m.node_tree; p = t.nodes["Principled BSDF"]; oi = N(t, "ShaderNodeObjectInfo")
    L(t, oi.outputs["Color"], p.inputs["Emission Color"]); p.inputs["Emission Strength"].default_value = strength
    return m
def robe_mat(name, low, high, z0, z1, emit=0.05):
    m = mat(name, high, 0.72, sheen=0.35, bump=0.25, bscale=2.2)
    t = m.node_tree; p = t.nodes["Principled BSDF"]
    co = N(t, "ShaderNodeTexCoord"); sp = N(t, "ShaderNodeSeparateXYZ"); mr = N(t, "ShaderNodeMapRange")
    mr.inputs["From Min"].default_value = z0; mr.inputs["From Max"].default_value = z1
    r = ramp_node(t, [(0, low), (1, high)])
    L(t, co.outputs["Object"], sp.inputs[0]); L(t, sp.outputs["Z"], mr.inputs["Value"]); L(t, mr.outputs[0], r.inputs[0])
    L(t, r.outputs[0], p.inputs["Base Color"]); L(t, r.outputs[0], p.inputs["Emission Color"]); p.inputs["Emission Strength"].default_value = emit
    return m

GD = lin(0xffc648)
M_ROBE = robe_mat("robe", lin(0x0c0826), lin(0x6a54d8), 0.0, 7.4)
M_HOOD = robe_mat("hood", lin(0x2a1e72), lin(0x6a54d8), -1.3, 2.2)
M_SLEEVE = robe_mat("sleeve", lin(0x392a92), lin(0x6a54d8), -1.6, 0.4)
M_GOLD = mat("gold", GD, 0.28, metal=1.0, emit=GD, estr=0.12)
M_VOID = mat("void", (0.0015, 0.001, 0.005), 0.9)
M_GLOVE = mat("glove", lin(0x140c30), 0.5)
M_EYE = mat("eye", (1.0, 0.85, 0.4), 0.4, emit=(1.0, 0.56, 0.06), estr=0)
M_PEN = mat("pen", lin(0xe42442), 0.16, coat=1.0, emit=lin(0x7a0a20), estr=0.12)
M_STEEL = mat("steel", lin(0xf2ecde), 0.2, metal=1.0)
M_NIB = mat("nib", lin(0xff3a4a), 0.3, emit=(1.0, 0.05, 0.09), estr=6)
M_COVER = mat("cover", lin(0x8a1630), 0.45, coat=0.3, bump=0.3, bscale=6, emit=lin(0x8a1630), estr=0.05)
M_LEAF = mat("leaf", lin(0xfff4dc), 0.8)
M_RING = objcolor_mat("ringgold", (0.5, 0.32, 0.08), 3.2, 0.3, 1.0)
M_MARKRED = mat("spike", lin(0xff5068), 0.3, emit=(1.0, 0.07, 0.14), estr=0)
M_STONE = mat("stone", (0.085, 0.062, 0.14), 0.75, bump=0.7, bscale=0.55)
M_STONE2 = mat("stone2", (0.05, 0.038, 0.09), 0.6, bump=0.5, bscale=1.2)
M_WALL = mat("wall", (0.2, 0.16, 0.27), 0.85, bump=0.35, bscale=0.8)
M_FLOOR = mat("floor", (0.014, 0.011, 0.028), 0.16, bump=0.04, bscale=0.5)
M_CARPET = mat("carpet", (0.2, 0.008, 0.03), 0.95, bump=0.6, bscale=7)
M_WOOD = mat("wood", (0.12, 0.052, 0.022), 0.35, coat=0.5, bump=0.2, bscale=4)
M_DWOOD = mat("dwood", (0.04, 0.016, 0.012), 0.3, coat=0.6, bump=0.25, bscale=2)
M_LEG = mat("leg", (0.02, 0.018, 0.03), 0.3, metal=0.8)
M_PAPER = mat("paper", (0.78, 0.75, 0.66), 0.75, emit=(0.5, 0.48, 0.42), estr=0.03)
M_RIB = mat("rib", (0.45, 0.3, 0.09), 0.35, metal=1.0, emit=(1.0, 0.62, 0.2), estr=0.035)
M_BRASS = mat("brass", (0.55, 0.36, 0.11), 0.3, metal=1.0)
M_BULB = objcolor_mat("bulb", (0.05, 0.04, 0.03), 9.0, 0.5)
M_SUN = mat("sun", (1, 0.8, 0.5), 0.5, emit=(1.0, 0.62, 0.24), estr=30)
M_MOTE = mat("mote", (1.0, 0.8, 0.4), 0.5, emit=(1.0, 0.66, 0.24), estr=4)
M_WAVE = mat("wave", (0.6, 0.02, 0.05), 0.5, emit=(1.0, 0.0, 0.035), estr=5)
M_RINGRED = mat("lensring", (0.3, 0.005, 0.02), 0.5, emit=(1.0, 0.0, 0.03), estr=2.2)
M_INK = mat("inkdrop", (0.8, 0.02, 0.05), 0.3, emit=(1.0, 0.03, 0.08), estr=6)
M_STAMPGOLD = mat("stampgold", (0.75, 0.33, 0.02), 0.3, metal=0.8, emit=(1.0, 0.32, 0.0), estr=1.1)

def link(o, parent=None):
    S.collection.objects.link(o)
    if parent is not None: o.parent = parent
    return o
def empty(name, loc=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, None); link(o, parent); o.location = loc; return o
def put_obj(me, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), parent=None, name="o"):
    o = bpy.data.objects.new(name, me); link(o, parent); o.location = loc; o.rotation_euler = rot; o.scale = scale; return o
def mesh(name, verts, faces, m=None, smooth_=False, uvs=None):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces)
    if uvs:
        uv = me.uv_layers.new(); k = 0
        for poly in me.polygons:
            for li in poly.loop_indices: uv.data[li].uv = uvs[me.loops[li].vertex_index]
    if smooth_:
        for p in me.polygons: p.use_smooth = True
    if m: me.materials.append(m)
    me.update(); return me
def bm_mesh(bm, mats, smooth_=False):
    me = bpy.data.meshes.new("m"); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    if smooth_:
        for p in me.polygons: p.use_smooth = True
    return me
def box(bm, sx, sy, sz, at, mi=0):
    r = bmesh.ops.create_cube(bm, size=1.0)
    for v in r["verts"]: v.co.x = v.co.x * sx + at[0]; v.co.y = v.co.y * sy + at[1]; v.co.z = v.co.z * sz + at[2]
    for f in {f for v in r["verts"] for f in v.link_faces}: f.material_index = mi
    return r["verts"]
def box_me(sx, sy, sz, m, bev=0.0):
    bm = bmesh.new(); box(bm, sx, sy, sz, (0, 0, 0))
    if bev: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bev, segments=2, affect="EDGES", profile=0.5)
    return bm_mesh(bm, [m])
def cyl_me(r1, r2, h, m, seg=24, smooth_=True):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r1, radius2=r2, depth=h)
    me = bm_mesh(bm, [m])
    if smooth_:
        for p in me.polygons: p.use_smooth = len(p.vertices) == 4 and seg > 8
    return me
def sph_me(r, m, seg=32, rings=20):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r); return bm_mesh(bm, [m], True)
def tube_me(pts, radius, m, sides=8, closed=False):
    pts = [Vector(p) for p in pts]; n = len(pts); verts = []; faces = []
    prev = None
    for i, p in enumerate(pts):
        a = pts[(i - 1) % n] if (closed or i > 0) else p
        b = pts[(i + 1) % n] if (closed or i < n - 1) else p
        t = (b - a).normalized()
        if prev is None: prev = t.orthogonal().normalized()
        u = (prev - t * prev.dot(t)).normalized(); w = t.cross(u); prev = u
        r = radius(i / max(1, n - 1)) if callable(radius) else radius
        for k in range(sides):
            an = k / sides * math.tau; verts.append(p + (u * math.cos(an) + w * math.sin(an)) * r)
    for i in range(n if closed else n - 1):
        j = (i + 1) % n
        for k in range(sides):
            faces.append((i * sides + k, i * sides + (k + 1) % sides, j * sides + (k + 1) % sides, j * sides + k))
    return mesh("tube", verts, faces, m, True)
def catmull(p, steps=8):
    p = [Vector(x) for x in p]; p = [p[0] * 2 - p[1]] + p + [p[-1] * 2 - p[-2]]; out = []
    for i in range(1, len(p) - 2):
        for k in range(steps):
            t = k / steps; a, b, c, d = p[i - 1], p[i], p[i + 1], p[i + 2]
            out.append(.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t))
    out.append(p[-2]); return out
FONTB = bpy.data.fonts.load(FONT + "DejaVuSerif-Bold.ttf")
def text_obj(body, size, m, parent=None, loc=(0, 0, 0), rot=(math.pi / 2, 0, 0), depth=0.03):
    cu = bpy.data.curves.new("t", "FONT"); cu.body = body; cu.font = FONTB; cu.size = size; cu.extrude = depth
    cu.align_x = "CENTER"; cu.align_y = "CENTER"; cu.materials.append(m)
    o = bpy.data.objects.new("text", cu); link(o, parent); o.location = loc; o.rotation_euler = rot; return o

# ---------------------------------------------------------------- the Examiner (the shapes and colours of the site's model)
K = 2.2                                    # how much bigger than the site model
BY = 60.0                                  # where he stands
def T(x, y, z): return Vector((x, -z, y + 5.1))        # site coordinates (y up) to this scene (z up, facing -y)
BOSS = empty("boss", (0, BY, 0)); BOSS.scale = (K, K, K)
BODY = empty("body", (0, 0, 0), BOSS)
BOSS_PARTS = []
def part(me, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), parent=None, name="b"):
    o = put_obj(me, loc, rot, scale, parent or BODY, name); BOSS_PARTS.append(o); return o

def lathe(profile, seg, phi0=0.0, phil=math.tau, fn=None):
    """Profile of (radius, height) turned round the up axis; angle 0 faces the front."""
    verts = []; faces = []; n = len(profile)
    closed = phil >= math.tau - 1e-3; m_ = seg if closed else seg + 1
    for i in range(m_):
        a = phi0 + phil * i / seg
        for r, y in profile:
            x, z = r * math.sin(a), r * math.cos(a)
            if fn: x, y2, z = fn(x, y, z)
            else: y2 = y
            verts.append((x, y2, z))
    for i in range(seg):
        j = (i + 1) % m_
        for k in range(n - 1): faces.append((i * n + k, j * n + k, j * n + k + 1, i * n + k + 1))
    return verts, faces

def robe():
    prof = [(3.7, -5.1), (3.35, -4.4), (3.0, -3.7), (2.65, -2.9), (2.35, -2.1), (2.05, -1.25), (1.85, -.4), (1.84, .3), (1.9, .9), (2.25, 1.6), (1.95, 1.95), (1.55, 2.2), (.55, 2.5)]
    def folds(x, y, z):
        a = math.atan2(x, z); w = 1 + .13 * math.sin(a * 11) * clamp((1.8 - y) / 5, .1, 1)
        return x * w, y + (abs(math.sin(a * 8)) * .5 if y < -4.5 else 0), z * w
    v, f = lathe(prof, 132, fn=folds)
    part(mesh("robe", [T(x, y, z * .74) for x, y, z in v], f, M_ROBE, True))
robe()
for s in (-1, 1):
    pts = catmull([T(s * .42, 1.9, 1.2), T(s * .62, .6, 1.55), T(s * .75, -1.6, 1.82), T(s * 1.0, -3.4, 2.42), T(s * 1.25, -4.9, 2.98)])
    part(tube_me(pts, lambda u: lerp(.15, .21, u), M_GOLD, 8))
    part(sph_me(.95, M_HOOD), T(s * 1.95, 1.55, .1), scale=(1.25, .8, 1))
    part(tube_me([T(s * 2.05 + math.cos(a) * .95 * math.cos(s * .35), 1.2 - s * math.cos(a) * .95 * math.sin(s * .35), .1 + math.sin(a) * .76) for a in [i / 40 * math.tau for i in range(40)]], .1, M_GOLD, 8, True))
# hem of gold
part(tube_me([T(3.62 * math.sin(a) * (1 + .12 * math.sin(a * 11)), -4.86 + abs(math.sin(a * 8)) * .5, 3.62 * .74 * math.cos(a) * (1 + .12 * math.sin(a * 11))) for a in [i / 200 * math.tau for i in range(200)]], .08, M_GOLD, 6, True))
part(cyl_me(.62, .62, .14, M_GOLD, 40, False), T(0, .72, 1.72), (math.pi / 2, 0, 0))
part(cyl_me(.52, .52, .16, mat("medal", lin(0x2a1c72), .4, emit=lin(0x2a1c72), estr=.2), 40, False), T(0, .72, 1.73), (math.pi / 2, 0, 0))
part(tube_me([T(.62 * math.cos(a), .72 + .62 * math.sin(a), 1.8) for a in [i / 40 * math.tau for i in range(40)]], .08, M_GOLD, 8, True))
M_MEDTXT = mat("medtxt", lin(0xffd66a), .4, emit=lin(0xffd66a), estr=1.4)
med = text_obj("A*", .52, M_MEDTXT, BODY, T(0, .7, 1.83)); BOSS_PARTS.append(med)

HEAD = empty("head", T(0, 3.15, .2), BODY)
def H(x, y, z): return Vector((x, -z, y))           # head space
hood_prof = [(1.45, -1.25), (1.72, -.95), (1.9, -.55), (1.98, -.1), (1.95, .35), (1.82, .85), (1.6, 1.3), (1.3, 1.66), (.95, 1.95), (.6, 2.17), (.3, 2.3), (.02, 2.5)]
v, f = lathe(hood_prof, 56, .72, math.tau - 1.44)
part(mesh("hood", [H(*p) for p in v], f, M_HOOD, True), parent=HEAD)
for ang in (.72, -.72):                                                   # gold edge of the opening
    part(tube_me([H(r * math.sin(ang), y, r * math.cos(ang)) for r, y in hood_prof], .075, M_GOLD, 8), parent=HEAD)
part(sph_me(1.4, M_VOID, 40, 24), H(0, -.02, -.08), scale=(1, .78, 1.05), parent=HEAD)
ring_pts = []
for i in range(60):
    a = i / 59 * math.pi * 1.55; x, y = 1.3 * math.cos(a), 1.3 * math.sin(a); c, s_ = math.cos(-.86), math.sin(-.86)
    x, y = x * c - y * s_, x * s_ + y * c
    ring_pts.append(H(x, y * 1.14 + .14, 1.12))
part(tube_me(ring_pts, .1, M_GOLD, 8), parent=HEAD)
EYES = []
for s in (-1, 1):
    e = part(sph_me(.21, M_EYE), H(s * .46, .18, 1.08), scale=(1.25, .5, .85), parent=HEAD, name="eye"); EYES.append(e)
SPEC = empty("spec", H(0, -.06, 1.3), HEAD)
for s in (-1, 1):
    part(tube_me([H(s * .48 + .42 * math.cos(a), .42 * math.sin(a), 0) for a in [math.pi + i / 24 * math.pi for i in range(25)]], .05, M_GOLD, 8), parent=SPEC)
    part(box_me(.9, .06, .06, M_GOLD), H(s * .48, 0, 0), parent=SPEC)
part(box_me(.14, .05, .05, M_GOLD), parent=SPEC)

HANDREST = {s: Vector((s * 1.75 + s * .25, -(1.3 - .25) - .0, -1.2)) for s in (-1, 1)}     # hand, seen from the shoulder
SHOULDER = {s: T(s * 2.0, 1.25, .25) for s in (-1, 1)}
ARMS = {}
for s in (-1, 1):
    arm = empty("arm%d" % s, SHOULDER[s], BODY); ARMS[s] = arm
    def A(x, y, z): return Vector((x, -z, y))
    HANDREST[s] = A(s * 2.0, -1.2, 1.3)
    pts = catmull([A(0, 0, 0), A(s * 1.0, -.2, .5), A(s * 1.75, -1.0, 1.1)], 10)
    part(tube_me(pts, lambda u: .55 + u * u * .6, M_SLEEVE, 20), parent=arm)
    d = (pts[-1] - pts[-2]).normalized(); q = d.to_track_quat("Z", "Y")
    part(tube_me([pts[-1] + q @ Vector((1.14 * math.cos(a), 1.14 * math.sin(a), 0)) for a in [i / 36 * math.tau for i in range(36)]], .1, M_GOLD, 8, True), parent=arm)
    part(sph_me(.42, M_GLOVE), A(s * 2.0, -1.2, 1.3), scale=(1, 1, .92), parent=arm)

def aim_arm(s, target):
    """Turn (and stretch a little) a sleeve so its hand is at `target` (body space)."""
    want = Vector(target) - SHOULDER[s]; rest = HANDREST[s]
    q = rest.rotation_difference(want)
    k = clamp(want.length / rest.length, .75, 1.55)
    d = rest.normalized()
    stretch = Matrix.Identity(3) + (k - 1) * Matrix([[d[i] * d[j] for j in range(3)] for i in range(3)])
    ARMS[s].matrix_basis = Matrix.Translation(SHOULDER[s]) @ (q.to_matrix() @ stretch).to_4x4()

# the great red pen; its own up axis is +z, the nib at z = -3.16
PEN = empty("pen", (0, 0, 0), BODY)
part(cyl_me(.34, .34, 5.4, M_PEN, 24), (0, 0, .6), parent=PEN)
for z, h in ((2.4, .34), (-1.55, .34), (-2.02, .12)): part(cyl_me(.37, .37, h, M_GOLD, 24), (0, 0, z), parent=PEN)
part(sph_me(.36, M_PEN), (0, 0, 3.3), scale=(1, 1, .6), parent=PEN)
part(box_me(.14, .1, 2.0, M_GOLD), (.42, 0, 2.2), parent=PEN)
part(box_me(.2, .1, .18, M_GOLD), (.34, 0, 3.1), parent=PEN)
part(cyl_me(0, .34, .95, M_STEEL, 24), (0, 0, -2.58), parent=PEN)
part(cyl_me(0, .14, .38, M_NIB, 12), (0, 0, -3.0), parent=PEN)
def set_pen(center, axis, hold=True):
    """center and axis in site coordinates."""
    c = T(*center); a = Vector((axis[0], -axis[2], axis[1])).normalized()
    PEN.location = c; PEN.rotation_mode = "QUATERNION"; PEN.rotation_quaternion = a.to_track_quat("Z", "Y")
    if hold: aim_arm(1, c + Vector((-.12, .12, 0)))
    return c - a * 3.16                                                   # where the nib is

# the mark book, two covers on a spine so it can close
BOOK = empty("book", (0, 0, 0), BODY); LEAVES = []
for s in (-1, 1):
    half = empty("half%d" % s, (0, 0, 0), BOOK); LEAVES.append((half, s))
    part(box_me(1.5, .12, 1.95, M_COVER, .03), (s * .76, .09, 0), parent=half)
    part(box_me(1.4, .12, 1.84, M_LEAF, .02), (s * .72, -.03, 0), parent=half)
    for i in range(9):
        part(box_me(1.0 - (i % 3) * .2, .012, .035, M_GLOVE), (s * .72 - (i % 3) * .1, -.095, .62 - i * .15), parent=half)
    for a in (.8, -.8):   # gold cross on the outside of each cover
        part(box_me(.95, .04, .14, M_GOLD), (s * .76, .17, 0), (0, a, 0), parent=half)
def set_book(pos, open_, tilt=0.0, turn=.4):
    BOOK.location = T(*pos); BOOK.rotation_euler = (tilt, .12, turn)
    ang = (1 - open_) * math.radians(89)
    for half, s in LEAVES: half.rotation_euler = (0, 0, -s * ang)

# the great clock behind him: the exam is always running
CLOCK = empty("clock", T(0, 2.2, -2.1), BOSS)
TICKS = []
def ring_part(me, loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    o = part(me, loc, rot, parent=parent or CLOCK); o.color = (0, 0, 0, 1); return o
RING1 = ring_part(tube_me([(4.1 * math.sin(a), 0, 4.1 * math.cos(a)) for a in [i / 96 * math.tau for i in range(96)]], .13, M_RING, 8, True))
RING2 = ring_part(tube_me([(3.55 * math.sin(a), 0, 3.55 * math.cos(a)) for a in [i / 96 * math.tau for i in range(96)]], .045, M_RING, 6, True))
for i in range(24):
    a = i / 24 * math.tau; big = i % 6 == 0
    TICKS.append(ring_part(box_me(.18 if big else .08, .08, .8 if big else .42, M_RING), (3.8 * math.sin(a), 0, 3.8 * math.cos(a)), (0, a, 0)))
def hand_me(w, ln):
    return mesh("hand", [(-w, 0, -.4), (w, 0, -.4), (0, 0, ln)], [(0, 1, 2)], M_RING)
HAND1 = ring_part(hand_me(.1, 3.35)); HAND2 = ring_part(hand_me(.17, 2.3), (0, -.05, 0))
OUTER = empty("outer", (0, 0, 0), CLOCK)
SPIKES = []
for i in range(12):
    a = i / 12 * math.tau
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=False, segments=4, radius1=.17, radius2=0, depth=.6)
    bmesh.ops.create_cone(bm, cap_ends=False, segments=4, radius1=.0, radius2=.17, depth=.4, matrix=Matrix.Translation((0, 0, -.5)))
    SPIKES.append(part(bm_mesh(bm, [M_MARKRED]), (4.75 * math.sin(a), 0, 4.75 * math.cos(a)), (0, a, 0), parent=OUTER))

# ---------------------------------------------------------------- the hall
R = random.Random(12)
put_obj(box_me(200, 240, .4, M_FLOOR), (0, 50, -.2))
put_obj(box_me(6.4, 57, .03, M_CARPET), (0, 21.5, .015))
for x in (-3.35, 3.35): put_obj(box_me(.16, 57, .05, M_BRASS), (x, 21.5, .03))

def paper_img(path, seed, title=None, w=600, h=800, rows=12):
    r = random.Random(seed)
    im = Image.new("RGB", (w, h), (238, 232, 214)); d = ImageDraw.Draw(im)
    d.line([(70, 0), (70, h)], fill=(196, 90, 110), width=4)
    y = 40
    if title:
        d.text((95, y), title, font=font("DejaVuSerif-Bold.ttf", 38), fill=(30, 32, 60)); y += 70
        d.text((95, y), "Name:  YOU", font=font("DejaVuSerif.ttf", 34), fill=(30, 32, 60)); y += 66
    words = ["because", "the", "energy", "rises", "so", "therefore", "each", "value", "shows", "that", "when", "rate", "is", "equal", "to", "which", "means", "proof", "cells", "force", "x = 4", "y = 2x", "hence", "this"]
    step = (h - y - 40) / rows
    f = font("DejaVuSerif.ttf", int(step * .55))
    for i in range(rows):
        yy = y + i * step
        d.line([(30, yy + step * .8), (w - 30, yy + step * .8)], fill=(150, 170, 205), width=2)
        s = ""
        while f.getlength(s) < (w - 170) * r.uniform(.55, 1.0): s += r.choice(words) + " "
        if i % 5 == 0: s = "%d (%s)  " % (i // 5 + 1 + seed % 7, "abc"[seed % 3]) + s[:28]
        d.text((95, yy), s, font=f, fill=(30, 40, 96))
    im.save(path); return bpy.data.images.load(path)
def page_mat(name, img, estr=.12): return mat(name, (1, 1, 1), .8, image=img, estr=estr)
M_YOURS = page_mat("yours", paper_img(os.path.join(TEX, "yours.png"), 3, "FINAL EXAMINATION"), .06)
def quad(w, h, m, flat=False, nx=1):
    """A sheet with its picture: upright facing -y, or flat on a desk facing up."""
    verts = []; uvs = []; faces = []
    for j, v_ in enumerate((0, 1)):
        for i in range(nx + 1):
            u = i / nx
            verts.append(((u - .5) * w, (v_ - .5) * h, 0) if flat else ((u - .5) * w, 0, (v_ - .5) * h)); uvs.append((u, v_))
    for i in range(nx): faces.append((i, i + 1, nx + 2 + i, nx + 1 + i))
    return mesh("quad", verts, faces, m, False, uvs)

def desk_mesh(seed):
    bm = bmesh.new(); r = random.Random(seed)
    box(bm, 1.5, .95, .08, (0, 0, .92), 0)
    for sx in (-.66, .66):
        for sy in (-.38, .38): box(bm, .06, .06, .9, (sx, sy, .45), 1)
    box(bm, 1.38, .05, .18, (0, .39, .78), 0)
    box(bm, .7, .62, .06, (0, -.86, .55), 0); box(bm, .7, .06, .55, (0, -1.15, .98), 0)
    for sx in (-.3, .3):
        for sy in (-.6, -1.12): box(bm, .05, .05, .55, (sx, sy, .27), 1)
    rz_ = r.uniform(-.2, .2); m_ = Matrix.Rotation(rz_, 3, "Z")
    for v in box(bm, .46, .62, .012, (0, 0, 0), 2): v.co = m_ @ v.co + Vector((r.uniform(-.25, .2), r.uniform(-.06, .06), .97))
    for v in box(bm, .035, .48, .035, (0, 0, 0), 3): v.co = m_ @ v.co + Vector((.42, 0, .98))
    return bm_mesh(bm, [M_WOOD, M_LEG, M_PAPER, M_PEN])
DESKS = [desk_mesh(i) for i in range(5)]
for row in range(44):
    y = -1.0 + row * 2.75
    for col in range(-13, 14):
        x = col * 2.45
        if abs(x) < 4.2: continue
        if 45 < y < 72 and abs(x) < 17: continue
        if y >= 68 and abs(x) < 30: continue
        put_obj(DESKS[R.randrange(5)], (x + R.uniform(-.08, .08), y + R.uniform(-.1, .1), 0), (0, 0, R.uniform(-.04, .04)))
# your own desk, alone in the middle of the aisle
YD = Vector((0, 13.0, 0))
bm = bmesh.new()
box(bm, 2.0, 1.3, .1, (0, 0, 1.0), 0)
for sx in (-.9, .9):
    for sy in (-.55, .55): box(bm, .09, .09, .96, (sx, sy, .48), 1)
box(bm, .9, .8, .08, (0, -1.15, .62), 0); box(bm, .9, .08, .8, (0, -1.55, 1.05), 0)
for sx in (-.38, .38):
    for sy in (-.83, -1.52): box(bm, .07, .07, .62, (sx, sy, .31), 1)
put_obj(bm_mesh(bm, [M_WOOD, M_LEG]), YD)
put_obj(quad(.76, 1.0, M_YOURS, True), YD + Vector((-.15, 0, 1.062)), (0, 0, .06))
put_obj(cyl_me(.035, .035, .8, M_PEN, 10), YD + Vector((.52, -.05, 1.09)), (math.pi / 2, 0, -.2))
your_tick = []
for o in (text_obj("A*", .26, M_STAMPGOLD, None, YD + Vector((.02, .24, 1.068)), (0, 0, .2), .004),
          put_obj(tube_me([(.23 * math.cos(a), .23 * math.sin(a), 0) for a in [i / 40 * math.tau for i in range(40)]], .014, M_STAMPGOLD, 6, True), YD + Vector((.02, .24, 1.072)))):
    your_tick.append(o)

# columns and their arches down both sides
col_me = cyl_me(1.25, 1.05, 24, M_STONE, 14)
cap_me = box_me(3.0, 3.0, 1.0, M_STONE2, .15); ring_me = cyl_me(1.4, 1.4, .35, M_BRASS, 14, False)
for i in range(12):
    y = -4 + i * 9.0
    for s in (-1, 1):
        x = s * 33.0
        put_obj(col_me, (x, y, 12)); put_obj(cap_me, (x, y, .5)); put_obj(cap_me, (x, y, 24.3)); put_obj(ring_me, (x, y, 1.3)); put_obj(ring_me, (x, y, 23.5))
        if i < 11:
            put_obj(tube_me([(x, y + 4.5 - 4.5 * math.cos(a), 24.5 + 3.4 * math.sin(a)) for a in [k / 20 * math.pi for k in range(21)]], .5, M_STONE2, 8))
    
# the starry dome: golden ribs over everything
DC, DR = Vector((0, 35, 0)), 60.0
def dome(az, el): return DC + Vector((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el))) * DR
for i in range(20):
    az = (i + .5) / 20 * math.tau
    put_obj(tube_me([dome(az, lerp(.18, 1.45, k / 30)) for k in range(31)], .3, M_RIB, 8))
    for k in range(1, 8):
        put_obj(sph_me(.42, M_RIB, 10, 6), dome(az, .18 + k * .17))
for el, r in ((.47, .26), (.86, .2), (1.45, .7)):
    put_obj(tube_me([dome(i / 140 * math.tau, el) for i in range(140)], r, M_RIB, 8, True))

# the great back wall, where his shadow falls
WY = 68.0
top = [(x, 26 + 11 * math.sqrt(max(0, 1 - (x / 25.0) ** 2))) for x in [-25 + i * 50 / 48 for i in range(49)]]
verts = [(x, WY, 0) for x, z in top] + [(x, WY, z) for x, z in top]
faces = [(i, i + 1, 49 + i + 1, 49 + i) for i in range(48)]
put_obj(mesh("wall", verts, faces, M_WALL))
put_obj(tube_me([(x, WY - .3, z) for x, z in top], .55, M_BRASS, 10))
for s in (-1, 1):
    for x, h in ((25.0, 26.0), (19.5, 32.0)):
        put_obj(cyl_me(.9, .8, h, M_STONE, 12), (s * x, WY - .7, h / 2)); put_obj(cap_me, (s * x, WY - .7, h), (0, 0, 0), (.75, .75, .8))
        put_obj(cyl_me(.9, 0, 3.2, M_BRASS, 8, False), (s * x, WY - .7, h + 2.0))

# the bench he judges from
def plank(sx, sy, sz, at, m=M_DWOOD, bev=.12): return put_obj(box_me(sx, sy, sz, m, bev), at)
plank(20, 2.4, 4.6, (0, 52.3, 2.3)); plank(21.2, 3.0, .5, (0, 52.2, 4.85), M_WOOD)
for s in (-1, 1):
    plank(6.5, 2.2, 3.2, (s * 13.4, 52.8, 1.6)); plank(7.0, 2.7, .4, (s * 13.4, 52.7, 3.4), M_WOOD)
    plank(1.3, 1.3, 6.4, (s * 10.4, 51.6, 3.2), M_WOOD)
    put_obj(sph_me(.75, M_BRASS), (s * 10.4, 51.6, 7.0))
for i in range(-2, 3):
    x = i * 3.8
    plank(3.0, .18, 2.9, (x, 51.05, 2.35), M_WOOD, .05)
    for dx, dz, w, h in ((0, 1.5, 3.1, .12), (0, -1.5, 3.1, .12), (-1.55, 0, .12, 3.1), (1.55, 0, .12, 3.1)):
        plank(w, .14, h, (x + dx, 50.95, 2.35 + dz), M_BRASS, 0)
for i in range(3): plank(12 - i * 1.2, 1.0, .35, (0, 50.4 - (2 - i) * .9, .18 + i * .0 - 0.0), M_STONE2, .05) if i == 2 else plank(14 - i * 1.6, 1.0, .35 + i * .0, (0, 48.6 + i * .9, .18 + i * .2), M_STONE2, .05)
emb = text_obj("A*", 1.7, M_STAMPGOLD, None, (0, 50.82, 2.35))

# hanging lamps, row on row
shade_me = cyl_me(1.15, .3, .85, M_BRASS, 16)
bulb_me = cyl_me(.82, .82, .16, M_BULB, 16, False); globe_me = sph_me(.42, M_BULB, 16, 10)
chain_me = cyl_me(.05, .05, 26, M_LEG, 6)
ROWS = 9
LAMPS = [[] for _ in range(ROWS)]; ROWL = []
for i in range(ROWS):
    y = 4 + i * 6.6
    for x in (-21.0, -11.5, 11.5, 21.0):
        z = 12.5 if abs(x) < 15 else 13.5
        put_obj(shade_me, (x, y, z)); put_obj(chain_me, (x, y, z + 13.4))
        for me, dz in ((bulb_me, -.45), (globe_me, -.55)):
            o = put_obj(me, (x, y, z + dz)); o.color = (0, 0, 0, 1); LAMPS[i].append(o)

LAMP_LEFT = [o for o in bpy.data.objects if o.data and o.location.x < -5 and o.location.x > -25 and o.data.name in (shade_me.name, chain_me.name, bulb_me.name, globe_me.name)]
# the sun, waiting behind the wall
SUN_O = put_obj(sph_me(7.0, M_SUN, 32, 18), (0, 150, 60))

# ---------------------------------------------------------------- marked papers round him, motes, the wave
def mark_img(path, mark, col):
    im = Image.new("RGB", (192, 256), (240, 165, 30) if mark in ("tick", "A*", "A") else (240, 236, 224)); d = ImageDraw.Draw(im)
    for y in range(30, 236, 22): d.line([(18, y), (174 - (y % 3) * 14, y)], fill=(96, 110, 156), width=5)
    f = font("DejaVuSans-Bold.ttf", 120 if len(mark) < 3 else 72)
    if mark == "tick": d.line([(40, 140), (82, 190), (158, 66)], fill=col, width=26, joint="curve")
    else:
        w = f.getlength(mark); d.text(((192 - w) / 2, 70), mark, font=f, fill=col, stroke_width=4, stroke_fill=(255, 250, 240))
    im.save(path); return bpy.data.images.load(path)
MARKS = ["X", "D", "?", "U", "E", "7/40", "C-"]
card_red = [quad(2.0, 2.66, page_mat("mk%d" % i, mark_img(os.path.join(TEX, "mk%d.png" % i), m, (214, 26, 52)), .3)) for i, m in enumerate(MARKS)]
card_gold = [quad(1.3, 1.73, page_mat("gk%d" % i, mark_img(os.path.join(TEX, "gk%d.png" % i), m, (90, 45, 0)), .22)) for i, m in enumerate(["tick", "A*", "A"])]
PAPERS = [(put_obj(card_red[i % len(card_red)]), [R.random() for _ in range(8)]) for i in range(70)]
GOLDS = [(put_obj(card_gold[i % 3]), [R.random() for _ in range(8)]) for i in range(96)]
mote_me = sph_me(1.0, M_MOTE, 6, 4)
MOTES = [(put_obj(mote_me), [R.random() for _ in range(5)]) for i in range(420)]
WAVE = put_obj(tube_me([(math.cos(a), math.sin(a), 0) for a in [i / 96 * math.tau for i in range(96)]], .012, M_WAVE, 6, True))
WAVE2 = put_obj(tube_me([(math.cos(a), math.sin(a), 0) for a in [i / 96 * math.tau for i in range(96)]], .007, M_WAVE, 6, True))
ink_me = sph_me(1.0, M_INK, 8, 5)
def ring_obj(m, thick): return put_obj(tube_me([(math.cos(a), math.sin(a), 0) for a in [i / 96 * math.tau for i in range(96)]], thick, m, 8, True))
LENSWAVE = ring_obj(M_RINGRED, .017); LENSWAVE2 = ring_obj(M_RINGRED, .009)
GOLDWAVE = ring_obj(M_STAMPGOLD, .035); GOLDWAVE2 = ring_obj(M_STAMPGOLD, .015)
INK = [(put_obj(ink_me), [R.random() for _ in range(5)]) for i in range(150)]

# ---------------------------------------------------------------- your paper in his hands
spreads = [paper_img(os.path.join(TEX, "p%d.png" % i), 11 + i) for i in range(6)]
pmats = [page_mat("pg%d" % i, im, .16) for i, im in enumerate(spreads)]
SHEAF = empty("sheaf", (0, 0, 0), BODY)
PW, PHH = 1.75, 2.35
L_PAGE = [put_obj(quad(PW, PHH, pmats[i]), (-PW / 2 - .02, 0, 0), parent=SHEAF) for i in (0, 2, 4)]
R_PAGE = [put_obj(quad(PW, PHH, pmats[i]), (PW / 2 + .02, 0, 0), parent=SHEAF) for i in (1, 3, 5)]
TURN = [put_obj(quad(PW, PHH, pmats[i], nx=10), (0, -.03, 0), parent=SHEAF) for i in (1, 3)]
BOARD = put_obj(box_me(PW * 2 + .24, .06, PHH + .2, M_DWOOD, .02), (0, .07, 0), parent=SHEAF)
SHEAF_ALL = [BOARD] + L_PAGE + R_PAGE + TURN
def curl(o, k):
    """Turn one leaf from the right-hand side to the left."""
    me = o.data; n = 10; a = k * math.pi
    for j, z in enumerate((-PHH / 2, PHH / 2)):
        x_ = 0.0; y_ = 0.0
        for i in range(n + 1):
            me.vertices[j * (n + 1) + i].co = (x_, y_ - .02, z)
            an = a - math.sin(a) * (i / n - .35) * 1.3 * (1 if k < .5 else .6)
            x_ += math.cos(an) * PW / n; y_ -= math.sin(an) * PW / n
    me.update()

# the paper laid on the bench, the golden stamp, and the grade it leaves
M_BIG = page_mat("bigpage", paper_img(os.path.join(TEX, "big.png"), 3, "FINAL EXAMINATION", 750, 960, 11), .03)
BIG = put_obj(quad(6.0, 7.4, M_BIG, True), (0, 52.0, 5.25))
STAMP = empty("stamp")
for me, z in ((cyl_me(1.75, 1.75, .35, M_STAMPGOLD, 40, False), .18), (cyl_me(1.9, 1.6, .7, M_DWOOD, 40, False), .7), (cyl_me(.55, .4, 1.5, M_BRASS, 20), 1.75), (sph_me(.95, M_DWOOD), 2.9), (cyl_me(.62, .62, .22, M_BRASS, 20), 2.3)):
    put_obj(me, (0, 0, z), parent=STAMP)
STAMP_PARTS = list(STAMP.children)
GRADE = empty("grade", (0, 52.0, 5.3))
M_SEAL = mat("seal", (0.018, 0.006, 0.07), 0.6, emit=(0.03, 0.01, 0.12), estr=0.5)
M_GRADE = mat("grade", (0.6, 0.27, 0.0), 0.35, metal=0.6, emit=(1.0, 0.27, 0.0), estr=1.5)
put_obj(cyl_me(2.1, 2.1, .03, M_SEAL, 64, False), (0, 0, .005), parent=GRADE)
text_obj("A*", 2.3, M_GRADE, GRADE, (0, 0, .05), (0, 0, 0), .03)
for r, w in ((2.05, .11), (1.72, .045)):
    put_obj(tube_me([(r * math.cos(a), r * math.sin(a), .04) for a in [i / 64 * math.tau for i in range(64)]], w, M_GRADE, 8, True), parent=GRADE)
for i in range(20):
    a = i / 20 * math.tau
    put_obj(sph_me(.07, M_GRADE, 8, 6), (1.89 * math.cos(a), 1.89 * math.sin(a), .04), parent=GRADE)
GRADE_PARTS = list(GRADE.children)

# ---------------------------------------------------------------- lights and camera
def light(name, kind, color, energy, loc, size=1.0, aim=(0, 0, 3.5), spot=55, size_y=None):
    l = bpy.data.lights.new(name, kind); l.color = color; l.energy = energy
    if kind == "AREA":
        l.size = size
        if size_y: l.shape = "RECTANGLE"; l.size_y = size_y
    if kind in ("POINT", "SPOT"): l.shadow_soft_size = size
    if kind == "SPOT": l.spot_size = math.radians(spot); l.spot_blend = 0.6
    if kind == "SUN": l.angle = math.radians(3)
    o = bpy.data.objects.new(name, l); S.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o
for i in range(ROWS):
    y = 4 + i * 6.6
    ROWL.append(light("row%d" % i, "AREA", (1.0, 0.66, 0.34), 0, (0, y, 11.5), 32, (0, y, 0), size_y=1.6))
MOON = light("moon", "SUN", (0.4, 0.45, 1.0), 0.35, (-20, -30, 50), aim=(0, 30, 0))
KEY = light("key", "AREA", (0.8, 0.74, 1.0), 0, (-18, 36, 30), 9, (0, 60, 13))
FILL = light("fill", "AREA", (0.45, 0.35, 1.0), 0, (22, 42, 12), 8, (0, 60, 12))
RIM1 = light("rim1", "AREA", (0.55, 0.35, 1.0), 0, (-17, 66, 24), 5, (0, 60, 16))
RIM2 = light("rim2", "AREA", (1.0, 0.12, 0.3), 0, (17, 66, 8), 5, (0, 60, 10))
SHADOW = light("shadow", "SPOT", (0.95, 0.72, 0.5), 0, (0, 39.0, 5.8), .12, (0, WY, 18), spot=100)
FACE = light("face", "POINT", (1.0, 0.68, 0.25), 0, (0, 54, 19), .6)
DESK = light("desk", "SPOT", (1.0, 0.9, 0.72), 0, (YD.x + .6, YD.y - 1.5, 14), .4, (YD.x, YD.y, 1.0), spot=21)
STAMPL = light("stampl", "AREA", (1.0, 0.86, 0.66), 0, (-7, 45, 15), 4, (0, 52, 5.3))
BURSTL = light("burstl", "POINT", (1.0, 0.6, 0.15), 0, (0, 51.0, 8), 1.0)
INKL = light("inkl", "POINT", (1.0, 0.05, 0.1), 0, (6, 50, 7), .8)
DAWNL = light("dawnl", "SUN", (1.0, 0.55, 0.3), 0, (30, 80, 50), aim=(0, 30, 0))
DAWNF = light("dawnf", "AREA", (1.0, 0.72, 0.5), 0, (-20, -10, 40), 30, (0, 45, 6))

LIGHTS = [o for o in S.objects if o.type == "LIGHT"]
cam_d = bpy.data.cameras.new("cam"); cam = bpy.data.objects.new("cam", cam_d); S.collection.objects.link(cam); S.camera = cam
cam_d.sensor_width = 36; cam_d.clip_end = 1000
def look(pos, tgt, lens, fstop=None, shake=0.0, t=0.0, roll=0.0):
    pos, tgt = Vector(pos), Vector(tgt)
    if shake:
        pos += Vector((noise.noise(Vector((t * 23, 1, 0))), 0, noise.noise(Vector((t * 23, 9, 0))))) * shake
        tgt += Vector((noise.noise(Vector((t * 19, 4, 0))), 0, noise.noise(Vector((t * 19, 7, 0))))) * shake * 0.6
    cam.location = pos
    cam.rotation_euler = ((tgt - pos).to_track_quat("-Z", "Y").to_matrix() @ Matrix.Rotation(roll, 3, "Z")).to_euler()
    cam_d.lens = lens
    cam_d.dof.use_dof = fstop is not None
    if fstop is not None: cam_d.dof.focus_distance = (tgt - pos).length; cam_d.dof.aperture_fstop = fstop

# ---------------------------------------------------------------- the film
STRIKE = 9.25
HUSH, SWING, DESKCUT = 8.7, 9.08, 9.75        # the quiet beat, the blow, your desk
STAMP_AT = 3.85
def show(o, v):
    o.hide_render = not v
NIB = Vector((.2, 45.0, 8.6))                                  # where the blow ends, right in front of the lens
def _site(v): return Vector((v.x / K, v.z / K - 5.1, -(v.y - BY) / K))          # world -> site coordinates
_axis = Vector((.45, .65, .6)).normalized()
T_PEN_C = _site(NIB + _axis * (3.16 * 1.45 * K))
T_PEN_A = Vector((_axis.x, _axis.z, -_axis.y))
def set_scene(f):
    t = f / FPS; ent = t < ENT; u = t - ENT
    # ---------- which shot
    shadow_phase = ent and 2.5 <= t < 4.5
    hidden_boss = ent and t < 2.5
    face_dark = ent and 4.5 <= t < 5.9
    # ---------- the lamps
    dawn_k = 0.0 if ent else smooth(5.5, 7.7, u)
    for i in range(ROWS):
        if ent:
            on = 0.3 + i * 0.21
            k = 0.0 if t < on else min(1.0, .35 + (t - on) * 4) * (1 + .5 * math.exp(-(t - on) * 9))
            if on + .06 < t < on + .11: k *= .25                              # a flicker as it catches
            if shadow_phase: k *= .07
            if face_dark: k *= .02
            if 5.9 <= t < STRIKE: k *= lerp(.12, .6, smooth(5.9, 7.2, t))
            if HUSH <= t < STRIKE: k = .12
            if t >= STRIKE:
                d = t - STRIKE - i * .03
                k = .6 * (1 - .85 * smooth(.12, .5, t - STRIKE)) * (1 if not (0 < d < .25) else abs(math.sin(d * 60)))
            warm = 0.0
        else:
            warm = smooth(5.7 + (ROWS - 1 - i) * .12, 6.5 + (ROWS - 1 - i) * .12, u)
            k = lerp(.32, .7, warm) if u < 3.3 else lerp(.4, .7, warm)
            if 2.1 <= u < 3.3: k = .18
        col = (1.0, lerp(.62, .46, warm), lerp(.26, .1, warm))
        for o in LAMPS[i]: o.color = (col[0] * k, col[1] * k, col[2] * k, 1)
        ROWL[i].data.energy = k * lerp(1500, 2600, warm)
        ROWL[i].data.color = (1.0, lerp(.66, .56, warm), lerp(.34, .2, warm))
    for o in LAMP_LEFT: o.visible_camera = not (not ent and 4.6 <= u < 6.2)
    # ---------- the sky
    DAWN.inputs["Factor"].default_value = dawn_k
    MOON.data.energy = 0.45 * (1 - dawn_k) * (0.25 if (shadow_phase or face_dark) else 1)
    DAWNL.data.energy = 2.6 * dawn_k
    DAWNF.data.energy = 6500 * dawn_k
    pval(M_RIB, "Emission Strength", .035 + .35 * dawn_k)
    show(SUN_O, not ent and u > 5.4)
    SUN_O.location = (0, 150, lerp(56, 73, smooth(5.8, 8.4, u)))
    # ---------- the Examiner: where he stands and how
    rise = 0.0
    if ent and t < 4.5: rise = -20 * (1 - smooth(2.7, 4.25, t))
    elif ent and t < 7.6: rise = -1.6 * (1 - smooth(6.0, 7.3, t))
    BOSS.location = (0, BY, rise)
    for o in BOSS_PARTS:
        o.hide_render = hidden_boss
        o.visible_camera = not shadow_phase
        o.visible_glossy = not shadow_phase
    breath = math.sin(t * 2.0)
    BODY.location = (0, 0, breath * .03)
    lean = 0.0
    if ent: lean = -.09 * smooth(7.6, 8.5, t) * (1 - smooth(STRIKE - .13, STRIKE, t)) + .2 * smooth(STRIKE - .11, STRIKE, t)
    bow = 0.0 if ent else smooth(5.15, 5.9, u) * (1 - .35 * smooth(7.0, 8.0, u))
    tilt = lean + .34 * bow; pivot = Vector((0, 0, 4.6))
    BODY.rotation_euler = (tilt, 0, 0); BODY.location += pivot - Matrix.Rotation(tilt, 3, "X") @ pivot
    # head
    hx = .04 + .02 * math.sin(t * .9); hz = .0
    if ent:
        hx += .25 * (1 - smooth(5.15, 5.8, t)) * (1 if t >= 4.5 else 0)
        hx += .16 * smooth(7.3, 7.6, t) * (1 - smooth(7.9, 8.3, t)) - .12 * smooth(8.0, 8.6, t) * (1 - smooth(8.7, 8.9, t)) + .1 * smooth(8.7, 9.0, t) - .06 * smooth(STRIKE - .1, STRIKE, t)
    else:
        if u < 2.1: hx += .2; hz = .14 * math.sin(u * 3.6) * (1 - smooth(1.8, 2.1, u))     # reading along the lines
        elif u < 3.3: hx += .16 * (1 - smooth(2.6, 3.0, u))                                 # he looks up from the page
        elif u < 4.6: hx += .2
        hx += .3 * bow
    HEAD.rotation_euler = (hx, 0, hz)
    # eyes
    if ent:
        opened = smooth(5.2, 5.34, t)
        if 5.46 < t < 5.56: opened = .08                                   # one slow blink
        if HUSH + .04 <= t < 9.0: opened = .42
        elif 9.0 <= t < STRIKE + .5: opened = 1.15
        eye = 0 if hidden_boss else (opened if t >= 4.5 else 1.0)
        power = 2.4 + 9 * math.exp(-max(0, t - 5.3) * 5) * (t > 5.2) + 3 * smooth(8.98, 9.04, t) * (1 - smooth(STRIKE + .1, STRIKE + .5, t))
    else:
        soft = smooth(2.65, 2.95, u)
        eye = 1.0 - .38 * soft - .25 * bow                                  # his eyes soften into a smile
        if 2.55 < u < 2.68: eye = .1
        power = 2.0
    for e in EYES:
        e.scale = (1.25, .5, .85 * max(.06, eye))
        e.hide_render = e.hide_render or eye < .02
    pval(M_EYE, "Emission Strength", power)
    fx = 0.0
    if ent: fx = 900 * smooth(5.2, 5.4, t) * (1 - smooth(5.9, 7.0, t)) if 4.5 <= t < 7.0 else 0
    else: fx = 250 if u < 6.2 else 0
    FACE.data.energy = fx
    FACE.location = (0, BY - 5.4, 18.6 + rise - 1.5 * bow)
    SPEC.location = (0, -1.3, -.06)
    # ---------- the clock behind him
    for i, o in enumerate(TICKS):
        if ent:
            when = 5.98 + i * .048
            k = 0 if t < when else 1 + 2.5 * math.exp(-(t - when) * 8)
            if shadow_phase: k = 0
        else:
            k = lerp(.55, 1.2, dawn_k) if u < 2.1 or u > 3.3 else .2
        o.color = (GD[0] * k, GD[1] * k, GD[2] * k, 1)
    rk = (smooth(6.2, 7.2, t) + 1.5 * math.exp(-((t - 7.18) * 6) ** 2) if ent else lerp(.5, 1.3, dawn_k))
    if shadow_phase or face_dark: rk = 0 if ent and t < 5.9 else rk
    for o in (RING1, RING2, HAND1, HAND2): o.color = (GD[0] * rk * .8, GD[1] * rk * .8, GD[2] * rk * .8, 1)
    pval(M_MARKRED, "Emission Strength", 5 * smooth(6.9, 7.3, t) if ent else 3 * (1 - smooth(4.0, 5.0, u)))
    spin = min(t, HUSH) * .9 if ent else ENT * .9 + min(u, 2.45) * .9          # the hands stop for the quiet beat
    if ent and t > STRIKE: spin += (t - STRIKE) * 6
    HAND1.rotation_euler = (0, spin * 1.6, 0); HAND2.rotation_euler = (0, spin / 5 + 2.1, 0)
    OUTER.rotation_euler = (0, t * .35, 0)
    CLOCK.location = T(0, 2.2, -2.1)
    CLOCK.scale = (1, 1, 1) if ent else (1 + .1 * smooth(5.6, 7.0, u),) * 3
    # ---------- his lights
    lit = (smooth(5.95, 7.1, t) if ent else 1.0)
    quiet = 0.0 if ent else smooth(1.95, 2.15, u) * (1 - smooth(3.25, 3.4, u))
    KEY.data.energy = (5200 * lit + (260 if face_dark else 0)) * (1 - .8 * quiet)
    FILL.data.energy = 2200 * lit * (1 - quiet)
    RIM1.data.energy = 0 if shadow_phase else 7000 * lit + (900 * smooth(4.6, 5.6, t) if face_dark else 0)
    RIM2.data.energy = 0 if shadow_phase else 4200 * lit * (1 - .7 * dawn_k) + (350 if face_dark else 0)
    KEY.data.color = (lerp(.8, 1.0, dawn_k), lerp(.74, .72, dawn_k), lerp(1.0, .5, dawn_k))
    if ent and HUSH <= t < DESKCUT:
        dim = .38 if t < STRIKE - .1 else .6
        KEY.data.energy *= dim; FILL.data.energy *= .3
    SHADOW.data.energy = 26000 * smooth(2.55, 2.7, t) if shadow_phase else 0
    # ---------- the pen, the book, the arms
    REST_C, REST_A = Vector((4.45, -.1, 1.65)), Vector((.14, 1, 0))
    HI_C, HI_A = Vector((3.7, 4.0, 2.4)), Vector((-.25, 1, .15))
    HIT_C, HIT_A = T_PEN_C, T_PEN_A
    bob = Vector((0, math.sin(t * 1.5) * .12, 0))
    if ent:
        up = smooth(7.55, 8.6, t); down = clamp((t - (STRIKE - .14)) / .14) ** 2
        c = REST_C.lerp(HI_C, up).lerp(HIT_C, down); a = REST_A.lerp(HI_A, up).lerp(HIT_A, down)
        c = c + bob * (1 - up)
        if t >= STRIKE: c = c + HIT_A.normalized() * .35 * math.exp(-(t - STRIKE) * 9) * math.cos((t - STRIKE) * 30)
        set_pen(c, a)
        PEN.scale = (lerp(1, 1.3, down), lerp(1, 1.3, down), lerp(1, 1.45, down))
        aim_arm(-1, T(-4.0, .0 + math.sin(t * 1.3) * .1 + .5 * up * (1 - down), 1.55))
        set_book((-4.3, .3 + math.sin(t * 1.3) * .1 + .5 * up * (1 - down), 1.9), .8, -.1, .35)
    else:
        reading = u < 3.3; stamping = 3.3 <= u < 4.62
        if reading:
            set_pen((6.3, -.2 + math.sin(t * 1.5) * .15, .4), (.1, 1, 0), False)
            for s in (-1, 1): aim_arm(s, T(s * 1.95, -.05, 2.75))
        elif stamping:
            set_pen((6.3, -.2, .4), (.1, 1, 0), False)
            aim_arm(-1, T(-4.0, .0, 1.55))
        else:
            set_pen((5.4, -.2 + math.sin(t * 1.5) * .15, .9), (.1, 1, 0), False)
            close = smooth(4.85, 5.02, u)
            to_heart = smooth(5.1, 5.8, u)
            bp = Vector((-2.7, .3, 2.7)).lerp(Vector((-1.5, -.2, 2.4)), to_heart)
            set_book(bp, 1 - close, -.05, lerp(.15, .5, close))
            aim_arm(-1, T(*(bp + Vector((-.55, -.5, -.3)))))
            aim_arm(1, T(*Vector((4.0, .0, 1.55)).lerp(Vector((.7, .4, 2.3)), to_heart)))
    if not ent: PEN.scale = (1, 1, 1)
    reading = (not ent) and u < 3.3
    for o in BOOK.children_recursive:
        if o.type == "MESH": o.hide_render = hidden_boss or (not ent and u < 4.62); o.visible_camera = not shadow_phase
    # the sheaf of pages
    for o in SHEAF_ALL: o.hide_render = not reading
    if reading:
        SHEAF.location = T(0, .5, 3.05); SHEAF.rotation_euler = (-.42, 0, 0)
        turns = (.45, 1.3)
        stage = sum(1 for w in turns if u >= w)            # how many leaves have started to turn
        done = sum(1 for w in turns if u >= w + .42)
        for i, o in enumerate(L_PAGE): o.hide_render = i != done
        for i, o in enumerate(R_PAGE): o.hide_render = i != stage
        for i, o in enumerate(TURN):
            k = smooth(turns[i], turns[i] + .42, u)
            o.hide_render = not (0 < k < 1)
            curl(o, k)
    # ---------- the stamp
    stamping = (not ent) and 3.3 <= u < 4.62
    BIG.hide_render = not stamping
    for o in STAMP_PARTS: o.hide_render = not stamping
    for o in GRADE_PARTS: o.hide_render = not (stamping and u >= STAMP_AT)
    if stamping:
        if u < STAMP_AT:
            k = smooth(3.3, 3.56, u); hit = clamp((u - (STAMP_AT - .11)) / .11) ** 2
            hang = vl((0, 51.5, 7.6), (-.9, 48.9, 10.6), k)
            pos = hang.lerp(Vector((0, 52.0, 5.3)), hit)
        else: pos = Vector((0, 52.0, lerp(5.3, 11.5, smooth(STAMP_AT + .14, STAMP_AT + .55, u))))
        x = pos.x + lerp(0, 5.6, smooth(STAMP_AT + .22, STAMP_AT + .7, u)); z = pos.z
        STAMP.location = (x, pos.y, z); STAMP.rotation_euler = (0, .25 * smooth(STAMP_AT + .2, STAMP_AT + .7, u), 0)
        aim_arm(1, (Vector((x, pos.y - BY, z + 2.9)) / K))
        GRADE.scale = (1 + .16 * math.exp(-(u - STAMP_AT) * 7),) * 3 if u >= STAMP_AT else (1, 1, 1)
        for o in LEG_HIDE: o.hide_render = True
    else:
        for o in LEG_HIDE: o.hide_render = False
    STAMPL.data.energy = 420 if stamping else 0
    BURSTL.data.energy = (900 * math.exp(-((u - STAMP_AT - .03) * 6) ** 2) + 60 * smooth(STAMP_AT, STAMP_AT + .2, u)) if stamping else 0
    # ---------- shockwaves and ink where the blow lands
    d = t - STRIKE
    for o, delay, sp in ((WAVE, 0, 62), (WAVE2, .12, 48)):
        a = d - delay
        o.hide_render = not (ent and 0 < a < 1.0)
        if not o.hide_render:
            r = 1 + sp * (1 - math.exp(-a * 2.2)) / 1.6
            o.location = (NIB.x, NIB.y, .25); o.scale = (r, r, r * (1 - a) * .5 + 1)
    facing = (Vector((0, 31.6, 8.1)) - NIB).to_track_quat("Z", "Y")
    for o, delay, sp in ((LENSWAVE, 0, 9.0), (LENSWAVE2, .09, 7.0)):
        a = d - delay
        o.hide_render = not (ent and 0 < a < .42 and t < DESKCUT)
        if not o.hide_render:
            r = .6 + sp * (1 - math.exp(-a * 6))
            o.location = NIB; o.rotation_mode = "QUATERNION"; o.rotation_quaternion = facing
            o.scale = (r, r, r * (1 - a / .42) * .9 + .2)
    g = -1 if ent else u - STAMP_AT
    for o, delay, sp in ((GOLDWAVE, 0, 9.0), (GOLDWAVE2, .08, 7.0)):
        a = g - delay
        o.hide_render = not (0 < a < .5)
        if not o.hide_render:
            r = 1.9 + sp * (1 - math.exp(-a * 5))
            o.location = (0, 52, 5.45); o.scale = (r, r, max(.05, r * (1 - a / .5) * .7))
    INKL.data.energy = 2200 * math.exp(-max(0, d) * 4) if ent and d >= 0 else (60 * smooth(7.6, 8.4, t) if ent else 0)
    INKL.location = NIB + Vector((0, -1.5, 1.0))
    for i, (o, r) in enumerate(INK):
        ok = ent and 0 <= d < .7
        o.hide_render = not ok
        if ok:
            a = r[0] * math.tau; sp = 5 + r[1] * 12
            k = (1 - math.exp(-d * 5)) / 5
            p = NIB + Vector((math.cos(a) * sp * 1.6, math.sin(a) * sp * .5, math.sin(a) * sp * (.5 if math.sin(a) < 0 else .18))) * k
            p.z = max(.1, p.z - 12 * d * d)
            o.location = p; o.scale = ((.05 + .09 * r[4]) * (1 - d / .7),) * 3
    # ---------- marked papers circle him, hang in the hush, then are blown down the hall
    tp = t if t < HUSH else (HUSH + (t - HUSH) * .04 if t < STRIKE else HUSH + .02 + (t - STRIKE))
    for i, (o, r) in enumerate(PAPERS):
        ok = ent and t >= 6.2
        o.hide_render = not ok
        if not ok: continue
        rise_ = smooth(6.2 + r[0] * .7, 7.3 + r[0] * .7, t)
        a = r[1] * math.tau + tp * (.55 + r[2] * .4)
        rad = 11 + r[3] * 9
        p = Vector((math.cos(a) * rad, BY + math.sin(a) * rad * .55 - 2, lerp(.3, 3 + r[4] * 25, rise_)))
        if t > STRIKE:
            b = t - STRIKE; push = (1 - math.exp(-b * 2.5)) / 2.5
            dirv = (p - NIB).normalized() + Vector((0, -.4, .1))
            p += dirv * push * (14 + r[5] * 30)
        o.location = p
        o.rotation_euler = (math.sin(tp * 2 + r[6] * 6) * .5, math.sin(tp * 1.5 + r[7] * 6) * .5, math.cos(a) * .6 + (t - STRIKE if t > STRIKE else 0) * (r[5] - .5) * 8)
        o.scale = (1, 1, 1) if rise_ > .03 else (0, 0, 0)
    for i, (o, r) in enumerate(GOLDS):
        start = 5.9 + r[0] * .9
        ok = (not ent) and u >= start
        o.hide_render = not ok
        if not ok: continue
        a = u - start
        p = Vector((math.copysign(5 + abs(r[1] - .5) * 38, r[1] - .5), -4 + r[2] * 58, 1 + r[3] * 4 + a * (2.5 + r[4] * 5)))
        p.x += math.sin(a * 2 + r[5] * 6) * 1.2
        o.location = p; o.rotation_euler = (math.sin(a * 3 + r[6] * 6) * .9, math.sin(a * 2.4 + r[7] * 6) * .7, a * (r[5] - .5) * 3)
        s = smooth(0, .3, a) * (.35 + .4 * r[6]); o.scale = (s, s, s)
    # ---------- motes of gold in the lamplight
    for i, (o, r) in enumerate(MOTES):
        close = i < 80
        x = -18 + r[0] * 36 if not close else -5 + r[0] * 10
        y = -6 + r[1] * 58 if not close else -3 + r[1] * 16
        z = (r[2] * 16 + (tp if ent else t) * (.15 + r[3] * .3) * (1 if ent else 1 + 3 * dawn_k)) % 16 + .3
        o.location = (x + math.sin((tp if ent else t) * .7 + r[4] * 6) * .3, y, z)
        o.scale = ((.008 + .02 * r[4] * r[4]) * (1 if not close else .7),) * 3
        o.hide_render = bool(shadow_phase or face_dark or (ent and HUSH <= t < DESKCUT) or (not ent and 2.1 <= u < 4.6))
    # ---------- your desk
    for o in your_tick: o.hide_render = not (not ent and u >= 6.2)
    DESK.data.energy = (60000 * smooth(STRIKE + .25, STRIKE + .45, t) + 500 * (1 - smooth(.6, 1.6, t)) + 120 if ent else 5000 * smooth(6.2, 7.0, u))
    camera(t)
    if ent and 7.55 <= t < DESKCUT:                       # nothing drifts across his face at the big moment
        bpy.context.view_layer.update()
        for o, _ in PAPERS:
            if o.hide_render: continue
            v = world_to_camera_view(S, cam, o.location)
            if t < HUSH:
                face = world_to_camera_view(S, cam, Vector((0, BY - 3, 18.2)))
                if abs(v.x - face.x) < .17 and abs(v.y - face.y) < .34 and v.z < face.z + 2: o.hide_render = True
            wide = .3 if t >= HUSH else .14
            if abs(v.x - .5) < wide and .12 < v.y < 1.1 and v.z < (Vector((0, BY, 18)) - cam.location).length + 2: o.hide_render = True
            if t >= HUSH and v.z < 9: o.hide_render = True

LEG_HIDE = []

def camera(t):
    if t < ENT:
        def sh(when, amt, dur=.6): return amt * math.exp(-(t - when) / (dur / 3)) if t >= when else 0
        if t < 2.5:                                                    # the lamps run away down the hall
            k = smooth(-.3, 2.6, t)
            look(vl((2.6, -6.6, 3.4), (.0, -10.5, 9.0), k), vl((-.4, 6, 1.2), (0, 45, 7.5), smooth(.3, 2.3, t)), lerp(34, 24, k), None, 0, t, lerp(-.05, 0, k))
        elif t < 4.5:                                                  # the shadow climbs the wall
            k = smooth(2.5, 4.5, t)
            look(vl((-6, 6, 2.4), (-2.0, 14, 3.0), k), vl((0, WY, 10), (0, WY, 20), k), 27, None, .04 * smooth(3.0, 4.2, t), t)
        elif t < 5.9:                                                  # eyes in the dark
            k = smooth(4.5, 5.9, t)
            hz = (3.15 + 5.1) * K - 1.6 * 1
            look(vl((5.0, BY - 33, hz - 2.6), (1.8, BY - 26, hz - 1.0), k), (0, BY - 2.5, hz), 52, 1.6, sh(5.24, .06, .4), t, lerp(.05, 0, k))
        elif t < 7.55:                                                 # low: the clock lights and he stands to his height
            k = smooth(5.9, 7.55, t)
            look(vl((-3.9, 34, 1.7), (-2.6, 30.5, 2.0), k), vl((0, BY, 13.0), (0, BY, 15.5), k), 23, None, sh(7.18, .1), t, lerp(-.07, -.02, k))
        elif t < HUSH:                                                 # the red pen goes up
            k = smooth(7.55, HUSH, t)
            look(vl((1.0, 33, 6), (3.0, 34, 8), k), vl((4.8, BY - 4, 19.0), (5.4, BY - 4, 20.6), k), lerp(36, 32, k), 2.6, 0, t, lerp(.03, .09, k))
        elif t < SWING:                                                # the hush: close on his face
            k = smooth(HUSH, SWING, t)
            look(vl((-1.8, BY - 25, 16.2), (-1.0, BY - 22, 16.8), k), (.5, BY - 3, 18.4), 44, 2.0, 0, t, lerp(-.02, 0, k))
        elif t < DESKCUT:                                              # the pen comes straight at the lens
            k = smooth(STRIKE, DESKCUT, t); punch = math.exp(-((t - STRIKE - .03) * 9) ** 2)
            look(vl((0, 31.0, 8.0), (.4, 33.0, 8.3), k), (1.2, 56, 13.4), 25 + 4 * punch, None, sh(STRIKE, 1.25, .7), t, -.04 + .06 * sh(STRIKE, 1, .5) * math.sin(t * 40))
        else:                                                          # your desk, alone in the light
            k = smooth(DESKCUT, ENT + .8, t)
            look(vl((1.8, 1.2, 4.7), (2.5, -1.0, 5.2), k), vl((-9.0, 40, 2.5), (-10.0, 40, 2.8), k), 19.5, None, sh(STRIKE, .3, 1.0), t)
    else:
        u = t - ENT
        def sh(when, amt, dur=.5): return amt * math.exp(-(u - when) / (dur / 3)) if u >= when else 0
        hz = (3.15 + 5.1) * K - 1.0
        if u < 2.1:                                                    # he reads
            k = smooth(0, 2.1, u)
            look(vl((11.5, 30.5, 17.5), (6.5, 32.5, 18.6), k), vl((0, BY - 6, 14.8), (0, BY - 6, 15.2), k), 42, 2.0, 0, t, lerp(.03, 0, k))
        elif u < 3.3:                                                  # the long quiet beat
            k = smooth(2.1, 3.3, u)
            look(vl((-2.2, BY - 31, hz - 1.6), (-1.0, BY - 26, hz - 1.0), k), (0, BY - 3, hz - .2), 58, 1.6, 0, t)
        elif u < 4.6:                                                  # the golden grade
            k = smooth(3.3, 3.75, u); back = smooth(STAMP_AT + .1, 4.6, u)
            look(vl(vl((-3.6, 41.5, 18.0), (-2.6, 43.0, 17.0), k), (-1.6, 41.0, 19.0), back), (0, 52.0, lerp(6.6, 5.5, back)), 42, None, sh(STAMP_AT, .75, .6), t, lerp(-.06, -.02, k))
        elif u < 6.2:                                                  # the book shuts; he bows
            k = smooth(4.6, 6.2, u)
            look(vl((-23, 39, 8.0), (-19, 34, 9.5), k), vl((0, BY - 3, 15.6), (0, BY - 3, 15.4), k), 26.5, None, sh(5.0, .08), t)
        else:                                                          # dawn
            k = smooth(6.2, 8.6, u)
            look(vl((-.5, -6.0, 5.6), (0, -11.0, 8.0), k), vl((0, BY, 5.0), (0, BY, 19), smooth(6.35, 7.7, u)), 23, None, 0, t)

def screen(points):
    """Where things fall in the picture (0..1 from the top left), for the light added afterwards."""
    bpy.context.view_layer.update()
    out = {}
    for k, p in points.items():
        v = world_to_camera_view(S, cam, Vector(p))
        out[k] = [round(v.x, 4), round(1 - v.y, 4), round(v.z, 2)]
    return out

def render(f, path=None, scale=SCALE, samples=SAMPLES):
    set_scene(f)
    for o in LIGHTS: o.hide_render = o.data.energy <= 0          # dark lamps cost time for nothing
    with open(os.path.join(OUT, "%04d.json" % f), "w") as fh:
        json.dump(screen({"desk": YD + Vector((0, 0, 1.1)), "sun": SUN_O.location}), fh)
    S.render.resolution_percentage = scale; C.samples = samples
    S.render.filepath = path or os.path.join(OUT, "%04d.png" % f)
    bpy.ops.render.render(write_still=True)

def order():
    """Every fourth frame first, then every second, so a whole film exists early; then the gaps, fast action first."""
    even = list(range(0, TOTAL, 4)) + list(range(2, TOTAL, 4)); odd = list(range(1, TOTAL, 2))
    def urgency(f):
        t = f / FPS
        for k, (a, b) in enumerate(((8.6, 9.6), (13.3, 14.6), (10.4, 11.9), (5.1, 5.6), (5.9, 7.3), (14.8, 15.2), (15.0, 16.0), (0, 2.5), (2.5, 4.5), (16.2, 18.0))):
            if a <= t < b: return k
        return 20
    return even + sorted(odd, key=lambda f: (urgency(f), f))

if __name__ == "__main__":
    mode = sys.argv[1]
    if mode == "stills":
        scale = int(os.environ.get("SCALE", "50"))
        for f in map(int, sys.argv[2:]):
            render(f, os.path.join(WORK, "still_%04d.png" % f), scale, 10)
    else:                                   # render [stop-at, seconds since 1970]; finished frames are kept
        stop = float(sys.argv[2]) if len(sys.argv) > 2 else 1e12
        for f in order():
            out = os.path.join(OUT, "%04d.png" % f)
            if time.time() > stop: break
            if not os.path.exists(out):
                render(f, out + ".tmp.png"); os.replace(out + ".tmp.png", out)
                print("done", f, int(time.time()), flush=True)
