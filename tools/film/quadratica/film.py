"""Queen Quadratica: entrance and defeat films. Original art built by code, rendered with Cycles.
   python film.py stills 40 200 ...
   python film.py render 0 452 1 0    (start end step offset; two at once: step 2 with offsets 0 and 1)
   python post.py                     (after every frame is rendered: writes assets/cutscenes/)"""
import bpy, bmesh, math, os, random, sys
from mathutils import Vector, Matrix, noise
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "raw"); TEX = os.path.join(HERE, "tex")
os.makedirs(OUT, exist_ok=True); os.makedirs(TEX, exist_ok=True)
FPS = 24
NIN, NOUT = 252, 200          # frames: entrance (10.5 s), then defeat (8.33 s)
TOTAL = NIN + NOUT
FONT = "/usr/share/fonts/truetype/dejavu/"
TAU = math.tau
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def smooth(a, b, x):
    u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u)
def lerp(a, b, u): return a + (b - a) * u
def vl(a, b, u): return Vector(a).lerp(Vector(b), u)

# ---------------------------------------------------------------- render settings
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
S.render.engine = "CYCLES"; C = S.cycles
C.device = "CPU"; C.samples = 8; C.use_adaptive_sampling = True; C.adaptive_threshold = 0.1
C.use_denoising = True; C.max_bounces = 3; C.glossy_bounces = 2; C.diffuse_bounces = 2; C.transparent_max_bounces = 8
C.transmission_bounces = 0; C.caustics_reflective = False; C.caustics_refractive = False; C.sample_clamp_indirect = 4.0
S.render.resolution_x, S.render.resolution_y = 1024, 428
S.render.use_persistent_data = True
S.render.image_settings.file_format = "PNG"
S.view_settings.view_transform = "AgX"; S.view_settings.look = "AgX - Medium High Contrast"
world = bpy.data.worlds.new("w"); S.world = world; world.use_nodes = True
BG = world.node_tree.nodes["Background"]; BG.inputs["Color"].default_value = (0.045, 0.008, 0.035, 1)

# ---------------------------------------------------------------- materials
def mat(name, color, rough=0.4, emit=None, estr=0.0, metal=0.0, coat=0.0, image=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; p = t.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*color, 1); p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal; p.inputs["Coat Weight"].default_value = coat
    if emit:
        p.inputs["Emission Color"].default_value = (*emit, 1); p.inputs["Emission Strength"].default_value = estr
    if image:
        tx = t.nodes.new("ShaderNodeTexImage"); tx.image = image
        t.links.new(tx.outputs["Color"], p.inputs["Base Color"])
        t.links.new(tx.outputs["Color"], p.inputs["Emission Color"]); p.inputs["Emission Strength"].default_value = estr
    return m
def emat(name, color, strength):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    e = t.nodes.new("ShaderNodeEmission"); o = t.nodes.new("ShaderNodeOutputMaterial")
    e.inputs["Color"].default_value = (*color, 1); e.inputs["Strength"].default_value = strength
    t.links.new(e.outputs[0], o.inputs[0]); return m
def estr(m, v):
    n = m.node_tree.nodes
    if "Emission" in n: n["Emission"].inputs["Strength"].default_value = v
    else: n["Principled BSDF"].inputs["Emission Strength"].default_value = v

M_VIOLET = mat("violet", (0.22, 0.012, 0.36), 0.34, emit=(0.14, 0.004, 0.2), estr=0.25, coat=0.3)
M_ROSE = mat("rose", (0.8, 0.07, 0.28), 0.36, emit=(0.5, 0.02, 0.18), estr=0.15, coat=0.4)
M_HAIR = mat("hair", (0.5, 0.025, 0.22), 0.22, coat=0.8, emit=(0.25, 0.008, 0.1), estr=0.18)
M_GOLD = mat("gold", (1.0, 0.66, 0.2), 0.24, metal=1.0, emit=(1.0, 0.5, 0.1), estr=0.18)
M_SKIN = mat("skin", (0.82, 0.48, 0.66), 0.48, emit=(0.5, 0.2, 0.38), estr=0.08)
M_INK = mat("ink", (0.03, 0.001, 0.03), 0.25)
M_LIP = mat("lip", (0.45, 0.02, 0.18), 0.3, emit=(0.4, 0.02, 0.16), estr=0.3)
M_EYE = emat("eye", (1.0, 0.06, 0.42), 2)
M_GLINT = emat("glint", (1.0, 0.85, 0.95), 7)
M_CYAN = emat("cyan", (0.1, 0.75, 1.0), 3)
M_CROSE = emat("crose", (1.0, 0.12, 0.48), 3.5)
M_CGOLD = emat("cgold", (1.0, 0.55, 0.08), 3.5)
M_SPARK = emat("spark", (1.0, 0.9, 0.75), 14)
M_GEM = emat("gem", (0.25, 0.85, 1.0), 2.6)
M_WOODTIP = mat("woodtip", (0.6, 0.34, 0.15), 0.6)
M_PEN_R = mat("penr", (0.85, 0.06, 0.3), 0.25, coat=0.8, emit=(0.6, 0.02, 0.2), estr=0.2)
M_PEN_G = mat("peng", (1.0, 0.52, 0.06), 0.25, coat=0.8, emit=(0.8, 0.35, 0.02), estr=0.2)

# ---------------------------------------------------------------- mesh helpers
def link(name, me, parent=None):
    o = bpy.data.objects.new(name, me); S.collection.objects.link(o)
    if parent: o.parent = parent
    return o
def mesh(name, verts, faces, mats=(), smooth_=False, uvs=None):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces)
    for m in mats: me.materials.append(m)
    if uvs:
        lay = me.uv_layers.new()
        i = 0
        for p in me.polygons:
            for li in p.loop_indices: lay.data[li].uv = uvs[me.loops[li].vertex_index]
    if smooth_:
        for p in me.polygons: p.use_smooth = True
    me.update(); return me
def lathe(prof, seg=48, m=None, smooth_=True):
    V, F = [], []
    for r, z in prof:
        for k in range(seg): V.append((math.cos(k / seg * TAU) * r, math.sin(k / seg * TAU) * r, z))
    for i in range(len(prof) - 1):
        for k in range(seg):
            a, b = i * seg + k, i * seg + (k + 1) % seg
            F.append((a, b, b + seg, a + seg))
    return mesh("lathe", V, F, (m,) if m else (), smooth_)
def ico(r, sub=2, m=None, smooth_=True):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    me = bpy.data.meshes.new("ico"); bm.to_mesh(me); bm.free()
    if m: me.materials.append(m)
    for p in me.polygons: p.use_smooth = smooth_
    return me
def box(sx, sy, sz, m, bev=0.0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co.x *= sx; v.co.y *= sy; v.co.z *= sz
    if bev: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bev, segments=2, affect="EDGES", profile=0.5)
    me = bpy.data.meshes.new("box"); bm.to_mesh(me); bm.free(); me.materials.append(m); return me
def prism(pts, th, m, bev=0.0):
    """A flat shape in the x/z plane, given a thickness along y."""
    n = len(pts)
    V = [(x, -th / 2, z) for x, z in pts] + [(x, th / 2, z) for x, z in pts]
    F = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    me = mesh("prism", V, F, (m,))
    if bev:
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bev, segments=2, affect="EDGES", profile=0.5); bm.to_mesh(me); bm.free()
    return me
def tube(pts, r, m, parent=None, res=3, taper=False):
    cu = bpy.data.curves.new("tube", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = r; cu.bevel_resolution = res; cu.use_fill_caps = True
    sp = cu.splines.new("POLY"); sp.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        sp.points[i].co = (*p, 1)
        if taper: sp.points[i].radius = .35 + .65 * math.sin(math.pi * (i + .5) / len(pts))
    cu.materials.append(m)
    return link("tube", cu, parent)
def empty(name, parent=None):
    o = bpy.data.objects.new(name, None); S.collection.objects.link(o)
    if parent: o.parent = parent
    return o
def at(o, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    o.location = loc; o.rotation_euler = rot; o.scale = scale; return o
def along(o, a, b):
    a, b = Vector(a), Vector(b); d = b - a
    o.location = (a + b) / 2; o.rotation_euler = d.to_track_quat("Z", "Y").to_euler(); return d.length

# ---------------------------------------------------------------- the queen (same creature as the site's 3D model)
def P(x, y, z): return Vector((x, -z, y + 4.9))          # site coordinates -> film coordinates
QUEEN = empty("queen")
QOBJ = []
def q(o):
    QOBJ.append(o); return o
def gownR(u): return .5 + 3.15 * math.sqrt(max(u, 0))
SKIRT = empty("skirt", QUEEN)
q(link("gown", lathe([(gownR(i / 24), 4.9 * (1 - i / 24)) for i in range(25)], 72, M_VIOLET), SKIRT))
q(link("hem", lathe([(gownR(1) + .14 * math.cos(a / 8 * TAU), .14 + .14 * math.sin(a / 8 * TAU)) for a in range(9)], 72, M_GOLD), SKIRT))
for i in range(12):
    a = i / 12 * TAU + .13
    pts = [(math.sin(a) * (gownR((k / 10) ** 2) + .05), -math.cos(a) * (gownR((k / 10) ** 2) + .05), 4.9 - (k / 10) ** 2 * 4.9) for k in range(11)]
    q(tube(pts, .05, M_GOLD, SKIRT, 2))

def formula_tex(i, big, sub):
    w, h = 400, 336
    im = Image.new("RGB", (w, h), (244, 238, 226)); d = ImageDraw.Draw(im)
    for y in range(36, h, 34): d.line([(0, y), (w, y)], fill=(178, 198, 224), width=2)
    for x in range(36, w, 34): d.line([(x, 0), (x, h)], fill=(214, 224, 238), width=1)
    d.line([(34, 0), (34, h)], fill=(224, 86, 106), width=3)
    def fit(s, size, y, col):
        f = ImageFont.truetype(FONT + "DejaVuSans-Bold.ttf", size)
        while f.getlength(s) > w - 56: size -= 2; f = ImageFont.truetype(FONT + "DejaVuSans-Bold.ttf", size)
        d.text(((w + 34 - f.getlength(s)) / 2, y), s, font=f, fill=col)
    fit(big, 72, 80, (26, 30, 70)); fit(sub, 52, 200, (176, 22, 58))
    d.rectangle([0, 0, w - 1, h - 1], outline=(236, 180, 70), width=9)
    p = os.path.join(TEX, "f%d.png" % i); im.save(p); return p
FS = [("x = (−b ± √Δ) / 2a", "Δ = b² − 4ac"), ("(a+b)²", "a² + 2ab + b²"), ("y = xⁿ", "dy/dx = nxⁿ⁻¹"),
      ("sin²θ + cos²θ", "= 1"), ("y = mx + c", "gradient m"), ("A = πr²", "C = 2πr")]
M_F = [mat("f%d" % i, (.6, .55, .55), .5, image=bpy.data.images.load(formula_tex(i, *s)), estr=.22) for i, s in enumerate(FS)]
SHEETS = []
NC, NR = 8, 22
def sheet_verts(a, uc, w, h, k, lean):
    """A sheet lying on the gown, unrolled down to the share k of its length; the rest is still a little roll."""
    V = []
    u0 = uc - h / 2 / 5.2
    def surf(s, col, off=0.0):
        u = u0 + s * h / 5.2
        r = gownR(u) + .12 + off
        ang = a + (col - .5) * w / r + lean * (s - .5) * .25
        return (math.sin(ang) * r, -math.cos(ang) * r, 4.9 * (1 - u))
    for i in range(NR + 1):
        s = i / NR
        for j in range(NC + 1):
            col = j / NC
            if s <= k: V.append(surf(s, col))
            else:
                th = (s - k) * h / .13
                rho = .13 * max(.45, 1 - th * .04)
                x, y, z = surf(k, col, rho * (1 - math.cos(th)))
                V.append((x, y, z - rho * math.sin(th)))
    return V
for ri, (u, n, w, h) in enumerate(((.42, 8, 1.35, 1.2), (.8, 11, 1.7, 1.45))):
    for i in range(n):
        a = i / n * TAU + ri * .3; lean = .5 if i % 2 else -.5
        F = [(r * (NC + 1) + c, (r + 1) * (NC + 1) + c, (r + 1) * (NC + 1) + c + 1, r * (NC + 1) + c + 1) for r in range(NR) for c in range(NC)]
        uvs = [(c / NC, 1 - r / NR) for r in range(NR + 1) for c in range(NC + 1)]
        me = mesh("sheet", sheet_verts(a, u, w, h, 1, lean), F, (M_F[(i + ri * 3) % 6],), True, uvs)
        front = abs(math.atan2(math.sin(a), math.cos(a)))           # the sheets facing us unroll first
        SHEETS.append((q(link("sheet", me, SKIRT)), a, u, w, h, lean, ri * .45 + front * .22))

UPPER = empty("upper", QUEEN)
q(link("bodice", lathe([(.55, 4.9), (.62, 5.3), (1.05, 6.05), (.92, 6.5), (.36, 6.85), (.0, 6.9)], 40, M_ROSE), UPPER))
def ring(r, th, z, m, parent, y=0.0):
    o = q(link("ring", lathe([(r + th * math.cos(a / 10 * TAU), th * math.sin(a / 10 * TAU)) for a in range(11)], 48, m), parent))
    o.location = (0, y, z); return o
ring(.62, .13, 4.95, M_GOLD, UPPER); ring(.34, .08, 6.82, M_GOLD, UPPER)
for s, zz, yy, r in ((0, 4.98, -.72, .24), (1, 6.35, -1.0, .17)):
    at(q(link("gem", ico(r, 1, M_GEM, False), UPPER)), (0, yy, zz), (0, 0, 0), (1, .7, 1.15))
at(q(link("neck", lathe([(.24, -.33), (.18, .33)], 16, M_SKIN), UPPER)), (0, 0, 7.05))
cl = [(i / 12 * 3.0, 6.4 + (i / 12 * 3.0) ** 2 * .36) for i in range(-12, 13)]
q(link("collar", prism(cl[::-1] + [(0, 5.7)], .14, M_VIOLET), UPPER)).location = (0, .75, 0)
q(tube([(x, .66, z + .02) for x, z in cl], .11, M_GOLD, UPPER))
for x, z in cl[::3]:
    q(link("cgem", ico(.11, 1, M_GEM, False), UPPER)).location = (x, .55, z + .02)

HEAD = empty("head", UPPER); HEAD.location = (0, -.1, 7.9)
at(q(link("skull", ico(.82, 4, M_SKIN), HEAD)), scale=(.88, .86, 1.06))
EYES, GLINTS = [], []
def face_y(x, z): return -.86 * math.sqrt(max(.05, .82 ** 2 - (x / .88) ** 2 - (z / 1.06) ** 2)) - .03
def patch(pts, m, lift, parent):
    V = [(x, face_y(x, z) - lift, z) for x, z in pts]
    return q(link("patch", mesh("patch", V, [tuple(range(len(V)))], (m,)), parent))
def poly(cx, cz, pts): return [(cx + x, cz + z) for x, z in pts]
for s in (-1, 1):
    ey = empty("eyeg", HEAD); ey.location = (0, 0, .07); EYES.append(ey)
    shape = [(.28 * s, .15), (.06 * s, .085), (-.19 * s, .03), (-.08 * s, -.11), (.11 * s, -.1)]
    o = q(link("eyed", mesh("e", [(x + s * .3, face_y(x + s * .3, z + .07) - .012, z) for x, z in shape], [tuple(range(5))], (M_INK,)), ey))
    inner = [(x * .62, z * .62 - .004) for x, z in shape]
    q(link("eyel", mesh("e2", [(x + s * .3, face_y(x + s * .3, z + .07) - .028, z) for x, z in inner], [tuple(range(5))], (M_EYE,)), ey))
    g = q(link("glint", ico(.026, 1, M_GLINT), ey)); g.location = (s * .3, face_y(s * .3, .07) - .045, 0); GLINTS.append((g, s))
    q(tube([(s * x, face_y(x, z) - .03, z) for x, z in ((.1, .24), (.24, .3), (.4, .34), (.52, .33))], .022, M_HAIR, HEAD, 2))
patch([(-.17, -.4), (-.07, -.365), (0, -.385), (.07, -.365), (.17, -.4), (.06, -.475), (-.06, -.475)], M_LIP, .015, HEAD)
q(tube([(0, face_y(0, .02) - .02, .02), (0, face_y(0, -.16) - .07, -.17)], .03, M_SKIN, HEAD, 2))
def quad(p0, c, p1, n=10):
    return [((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * c[0] + t * t * p1[0], (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * c[1] + t * t * p1[1]) for t in (i / n for i in range(1, n + 1))]
for s in (-1, 1):
    pts = [(0, .75)]
    for end, ctl in (((1.25, .35), (1.05, .95)), ((1.35, -1.5), (1.75, -.55)), ((.75, -.85), (.95, -1.0)), ((.55, .1), (.45, -.5)), ((0, .75), (.55, .55))):
        pts += quad(pts[-1], (s * ctl[0], ctl[1]), (s * end[0], end[1]))
    pts = pts[:-1]
    if s < 0: pts = pts[::-1]
    o = q(link("hair", prism(pts, .5, M_HAIR, .16), HEAD)); o.location = (s * .12, .25, .05)
    q(link("earring", ico(.13, 1, M_GOLD, False), HEAD)).location = (s * .82, -.25, -.5)
at(q(link("hairback", ico(.9, 3, M_HAIR), HEAD)), (0, .28, .08), scale=(.98, .72, 1.05))

# the crown of pencils: its own group so it can fly in, and later be given away
CROWN = empty("crown")
RING = q(link("cring", lathe([(.74 + .14 * math.cos(a / 10 * TAU), .14 * math.sin(a / 10 * TAU)) for a in range(11)], 44, M_GOLD), CROWN)); RING.location = (0, .04, .78)
def pencil_group(length, r, body):
    g = empty("pencil")
    q(link("pb", lathe([(0, -length / 2), (r, -length / 2), (r, length / 2 - .42)], 6, body, False), g))
    q(link("pw", lathe([(r, length / 2 - .42), (r * .32, length / 2 - .12)], 6, M_WOODTIP, False), g))
    q(link("pl", lathe([(r * .32, length / 2 - .12), (0, length / 2)], 6, M_INK, False), g))
    q(link("pf", lathe([(r * 1.08, -length / 2 + .02), (r * 1.08, -length / 2 + .2)], 6, M_GOLD, False), g))
    return g
PENS = []
for i in range(-3, 4):
    an = i * .24
    a = Vector((math.sin(an) * .62, -(.1 - abs(i) * .07), .55 + math.cos(an) * .12))
    b = Vector((math.sin(an) * (2.05 - abs(i) * .12), -(.1 - abs(i) * .1), .55 + math.cos(an) * (1.85 - abs(i) * .17)))
    g = pencil_group((b - a).length, .13, M_PEN_R if i % 2 else M_PEN_G); g.parent = CROWN
    PENS.append((g, (a + b) / 2, (b - a).to_track_quat("Z", "Y"), i))

# arms, the ruler sceptre, the set square
ARMS = []
for s in (-1, 1):
    sh = P(s * .78, 1.5, .1); arm = empty("arm", UPPER); arm.location = sh
    elbow = P(s * 1.9, .75, .5) - sh; hand = P(s * 2.9, 1.0, 1.0) - sh
    pts = [Vector((0, 0, 0)).lerp(elbow, t).lerp(elbow.lerp(hand, t), t) for t in (i / 14 for i in range(15))]
    cu = tube(pts, .2, M_SKIN, arm, 4)
    for i, pt in enumerate(cu.data.splines[0].points): pt.radius = lerp(1.15, .55, i / 14)
    q(cu)
    q(link("hand", ico(.22, 3, M_SKIN), arm)).location = hand
    q(link("puff", ico(.36, 3, M_ROSE), arm)).location = (s * .15, 0, -.02)
    ARMS.append((arm, hand, s))
M_RULER = mat("ruler", (1.0, 0.72, 0.28), 0.3, metal=.85, emit=(1.0, 0.55, 0.1), estr=.35)
SCEPTRE = empty("sceptre", ARMS[1][0]); SCEPTRE.location = ARMS[1][1] + Vector((0, -.22, 0))
q(link("blade", box(.46, .1, 4.4, M_RULER, .02), SCEPTRE)).location = (0, 0, .9)
for i in range(29):
    L = .22 if i % 4 == 0 else .12
    q(link("tick", box(L, .02, .026, M_INK), SCEPTRE)).location = (-.23 + L / 2, -.062, -1.05 + i * .14)
M_TOP = emat("topgem", (1.0, 0.3, 0.65), 3)
at(q(link("topg", ico(.34, 1, M_TOP, False), SCEPTRE)), (0, 0, 3.55), scale=(1, .6, 1.25))
q(tube([(math.sin(a / 20 * TAU) * .5, 0, 3.55 + math.cos(a / 20 * TAU) * .56) for a in range(21)], .06, M_GOLD, SCEPTRE))
SQ = empty("setsq", UPPER); SQ.location = P(-3.55, 1.0, 1.15)
for a, b in (((0, 2.1), (0, -.55)), ((0, -.55), (-1.9, -.55)), ((-1.9, -.55), (0, 2.1))):
    q(tube([(a[0], 0, a[1]), (b[0], 0, b[1])], .085, M_CYAN, SQ))
q(tube([(-.42, 0, .9), (-.42, 0, -.15), (-1.15, 0, -.15), (-.42, 0, .9)], .035, M_CYAN, SQ))
for i in range(8): q(link("t", box(.16 if i % 2 else .26, .03, .03, M_CYAN), SQ)).location = (-.14, 0, -.3 + i * .28)

# ---------------------------------------------------------------- the ballroom
rnd = random.Random(9)
M_FLOOR = mat("floor", (0.3, 0.1, 0.18), 0.09)
t = M_FLOOR.node_tree; p = t.nodes["Principled BSDF"]
geo = t.nodes.new("ShaderNodeNewGeometry"); ck = t.nodes.new("ShaderNodeTexChecker"); ck.inputs["Scale"].default_value = .5
mp = t.nodes.new("ShaderNodeMapping"); mp.inputs["Location"].default_value = (0, 0, .37)
ck.inputs["Color1"].default_value = (0.62, 0.34, 0.42, 1); ck.inputs["Color2"].default_value = (0.022, 0.004, 0.028, 1)
t.links.new(geo.outputs["Position"], mp.inputs["Vector"]); t.links.new(mp.outputs[0], ck.inputs["Vector"]); t.links.new(ck.outputs["Color"], p.inputs["Base Color"])
link("floor", mesh("floor", [(-30, -34, 0), (30, -34, 0), (30, 22, 0), (-30, 22, 0)], [(0, 1, 2, 3)], (M_FLOOR,)))
M_WALL = mat("wall", (0.09, 0.012, 0.075), 0.6, emit=(0.03, 0.002, 0.025), estr=.5)
M_MIRROR = mat("mirror", (0.62, 0.36, 0.5), 0.035, metal=1.0, emit=(0.14, 0.015, 0.085), estr=.22)
M_COL = mat("column", (0.5, 0.22, 0.34), 0.22, coat=.5)
M_ARCH = mat("archgold", (1.0, 0.62, 0.22), 0.28, metal=1.0, emit=(1.0, 0.42, 0.12), estr=.4)
M_STEP = mat("step", (0.5, 0.24, 0.36), 0.16, coat=.6)
M_CARPET = mat("carpet", (0.3, 0.01, 0.09), 0.7, emit=(0.2, 0.0, 0.05), estr=.15)
M_DRAPE = mat("drape", (0.22, 0.006, 0.09), 0.55, emit=(0.1, 0.0, 0.04), estr=.2)
M_FLAME = emat("flame", (1.0, 0.55, 0.32), 9)
M_CRYS = mat("crystal", (0.9, 0.7, 0.82), 0.05, metal=1.0, emit=(1.0, 0.4, 0.6), estr=.5)

def arch_pts(w, hs, ha, n=20):
    """Upright sides up to hs, then a true parabola of height ha."""
    return [(-w, 0)] + [(x, hs + ha * (1 - (x / w) ** 2)) for x in (-w + 2 * w * i / n for i in range(n + 1))] + [(w, 0)]
def bay(origin, rotz):
    g = empty("bay"); g.location = origin; g.rotation_euler = (0, 0, rotz)
    pts = arch_pts(2.3, 7.2, 4.2)
    link("mir", mesh("mir", [(x, 0, z + .5) for x, z in pts], [tuple(range(len(pts)))], (M_MIRROR,)), g)
    tube([(x, -.08, z + .5) for x, z in pts], .17, M_ARCH, g)
    tube([(x * 1.16, -.05, z * 1.07 + .5) for x, z in pts], .06, M_ARCH, g)
    for x in (-.77, .77):
        tube([(x, -.06, .5), (x, -.06, 7.7 + 4.2 * (1 - (x / 2.3) ** 2) - .5)], .035, M_ARCH, g)
link("backwall", mesh("bw", [(-30, 19.3, 0), (30, 19.3, 0), (30, 19.3, 26), (-30, 19.3, 26)], [(0, 1, 2, 3)], (M_WALL,)))
for s in (-1, 1):
    link("side", mesh("sw", [(s * 19.3, -20, 0), (s * 19.3, 19.3, 0), (s * 19.3, 19.3, 26), (s * 19.3, -20, 26)], [(0, 1, 2, 3)], (M_WALL,)))
for x in (-13.4, -7.2, 7.2, 13.4): bay((x, 19.15, 0), 0)
for y in (-6, 1, 8, 15):
    bay((-19.15, y, 0), math.pi / 2); bay((19.15, y, 0), -math.pi / 2)
bm_col = lathe([(1.0, 0), (1.0, .5), (.62, .7), (.5, 9.2), (.72, 9.5), (.95, 10.0), (.95, 10.3)], 20, M_COL)
for x, y in ((-10.3, 18.2), (10.3, 18.2), (-16.5, 18.2), (16.5, 18.2), (-17.6, 11.5), (17.6, 11.5), (-17.6, 4.5), (17.6, 4.5)):
    at(link("col", bm_col), (x, y, 0))
    at(link("capg", ico(.45, 2, M_ARCH)), (x, y, 10.6))
# the great mirror at the head of the stairs, and the parabolas that span the hall
big = arch_pts(4.4, 9.0, 5.0)
M_BIGM = mat("bigmirror", (0.62, 0.34, 0.48), 0.2, metal=1.0, emit=(0.5, 0.12, 0.24), estr=.16)
link("bigmir", mesh("bm", [(x, 19.1, z + 3.6) for x, z in big], [tuple(range(len(big)))], (M_BIGM,)))
tube([(x, 18.95, z + 3.6) for x, z in big], .24, M_ARCH); tube([(x * 1.13, 19.0, z * 1.06 + 3.6) for x, z in big], .08, M_CROSE)
M_DADO = mat("dado", (0.42, 0.14, 0.27), 0.25, coat=.5, emit=(0.3, 0.06, 0.16), estr=.22)
link("dado", mesh("dado", [(-4.6, 19.02, 0), (4.6, 19.02, 0), (4.6, 19.02, 3.6), (-4.6, 19.02, 3.6)], [(0, 1, 2, 3)], (M_DADO,)))
for z in (.25, 3.45): tube([(-4.6, 18.95, z), (4.6, 18.95, z)], .08, M_ARCH)
for x in (-4.5, -1.5, 1.5, 4.5): tube([(x, 18.95, .25), (x, 18.95, 3.45)], .06, M_ARCH)
for cx in (-3.0, 0.0, 3.0): tube([(cx - 1.2 + 2.4 * i / 24, 18.94, .6 + 2.4 * (1 - (i / 12 - 1) ** 2)) for i in range(25)], .05, M_ARCH)
for y, w, h in ((15.5, 9.5, 14.5), (7.5, 14.5, 15.5)):
    tube([(x, y, h * (1 - (x / w) ** 2)) for x in (-w + 2 * w * i / 48 for i in range(49))], .2, M_ARCH)
for s in (-1, 1):                                            # drapes
    V, F, n = [], [], 48
    for i in range(n + 1):
        u = i / n; x = s * (15.2 + u * 4.0); y = 10.0 - u * 2 + math.sin(u * 34) * .42
        V += [(x, y, 0), (x + s * math.sin(u * 34) * .2, y, 8.0), (x, y, 16)]
    for i in range(n):
        for j in range(2): a = i * 3 + j; F.append((a, a + 3, a + 4, a + 1))
    link("drape", mesh("drape", V, F, (M_DRAPE,), True))

# chandeliers hung on parabolas
crys = ico(.13, 1, M_CRYS, False); flame = ico(.09, 1, M_FLAME)
def chandelier(x, y, z, s):
    for rr, zz, n in ((1.5, 0, 10), (.85, .7, 7)):
        tube([(x + math.cos(a / 24 * TAU) * rr * s, y + math.sin(a / 24 * TAU) * rr * s, z + zz * s) for a in range(25)], .04, M_ARCH, None, 1)
        for i in range(n):
            a = i / n * TAU
            at(link("fl", flame), (x + math.cos(a) * rr * s, y + math.sin(a) * rr * s, z + (zz + .25) * s), scale=(s, s, s * 1.8))
        for i in range(n * 3):
            a = i / (n * 3) * TAU; sag = 1 - (2 * ((i % 3) / 3) - 1) ** 2
            at(link("cr", crys), (x + math.cos(a) * rr * s, y + math.sin(a) * rr * s, z + (zz - .25 - sag * .35) * s), scale=(s * .7, s * .7, s))
    tube([(x, y, z + .7 * s), (x, y, 22)], .03, M_ARCH, None, 1)
    at(link("cr", crys), (x, y, z - .9 * s), scale=(s * 1.6, s * 1.6, s * 2.6))
for x, y, z, s in ((-10.5, 9, 10.0, 1.0), (10.5, 9, 10.0, 1.0), (-12, -1, 9.0, .8), (12, -1, 9.0, .8)):
    chandelier(x, y, z, s)

# the staircase: each step is built in turn
NS, RISE, RUN, Y0 = 12, .3, .85, 2.5
STEPS = []
for i in range(NS + 1):
    top = RISE * min(i + 1, NS)
    depth = RUN if i < NS else 5.6
    half = 6.6 - i * .16 if i < NS else 5.6
    g = empty("stepg")
    link("step", box(half * 2, depth, top, M_STEP, .04), g).location = (0, 0, top / 2)
    link("carpet", box(4.6, depth, .03, M_CARPET), g).location = (0, -.012, top + .02)
    edge = emat("edge%d" % i, (1.0, 0.45, 0.3), 2.0)
    link("nose", box(half * 2 + .08, .07, .07, edge), g).location = (0, -depth / 2 - .03, top - .02)
    for s in (-1, 1):
        link("post", lathe([(.11, 0), (.07, .7), (.14, .8), (0, .98)], 10, M_ARCH), g).location = (s * (half - .2), 0, top)
    y = Y0 + i * RUN + depth / 2
    STEPS.append((g, y, edge))
def stair_z(y):
    return RISE * clamp((y - Y0) / RUN + .5, 0, NS)

# the graph that draws itself in light
CURVES = []
def curve(fn, x0, x1, y, m, r, start, dur, n=80):
    pts = [(x, y, fn(x)) for x in (x0 + (x1 - x0) * i / n for i in range(n + 1))]
    o = tube(pts, r, m, None, 2)
    spark = link("tip", ico(r * 2.6, 2, M_SPARK))
    CURVES.append((o, pts, spark, start, dur))
curve(lambda x: .12, -11, 11, 1.2, M_CGOLD, .035, .1, .9)
curve(lambda z: 0, 0, 0, 1.2, M_CGOLD, .001, 9, 1)
ax = [(0, 1.2, .1 + i * .11 * 1) for i in range(81)]
o = tube(ax, .035, M_CGOLD, None, 2); sp = link("tip", ico(.09, 2, M_SPARK)); CURVES.append((o, ax, sp, .3, .9))
curve(lambda x: .5 + .2 * x * x, -6.4, 6.4, 1.2, M_CROSE, .07, .55, 1.2)
curve(lambda x: 8.6 - .16 * x * x, -7.2, 7.2, 2.4, M_CYAN, .06, .95, 1.15)
curve(lambda x: 1.2 + .085 * (x - 2) ** 2, -8.5, 10.5, 4.0, M_CGOLD, .05, 1.25, 1.1)
TICKS = [link("atick", box(.04, .04, .3, M_CGOLD)) for _ in range(17)]
for i, o in enumerate(TICKS): o.location = (-9.6 + i * 1.2, 1.2, .12)

# the student's desk that will be crowned
DESKP = Vector((4.6, -3.4, 0)); DTOP = 1.9
M_DESK = mat("desk", (0.3, 0.12, 0.05), 0.25, coat=.7)
DESK = empty("desk"); DESK.location = DESKP
link("top", box(2.7, 1.8, .16, M_DESK, .05), DESK).location = (0, 0, DTOP - .08)
for x in (-1.15, 1.15):
    for y in (-.7, .7): link("leg", box(.14, .14, DTOP - .16, M_DESK, .02), DESK).location = (x, y, (DTOP - .16) / 2)
link("apron", box(2.35, .08, .34, M_DESK, .02), DESK).location = (0, -.7, DTOP - .33)
M_PAPER = mat("paper", (.8, .77, .7), .6, emit=(.8, .75, .65), estr=.12)
at(link("paper", box(.9, .7, .012, M_PAPER), DESK), (-.75, -.45, DTOP + .012), (0, 0, .25))
DOBJ = list(DESK.children)

# light motes, rose petals
mote = ico(1.0, 1, emat("mote", (1.0, 0.5, 0.65), 4))
MOTES = []
for i in range(260):
    o = link("mote", mote); MOTES.append((o, [rnd.random() for _ in range(5)]))
BURSTS = []
bm_star = [ico(1.0, 1, M_SPARK, False), ico(1.0, 1, M_CROSE, False), ico(1.0, 1, M_CGOLD, False)]
for i in range(150):
    o = link("burst", bm_star[i % 3]); BURSTS.append((o, [rnd.random() for _ in range(5)]))

# the worked answer, in gold
ANSWER = [("Solve  x² − 5x + 6 = 0", -8.2, 6.75), ("(x − 2)(x − 3) = 0", 7.6, 6.1), ("x − 2 = 0  or  x − 3 = 0", -8.35, 5.45),
          ("x = 2  or  x = 3", 7.4, 4.8), ("check:  4 − 10 + 6 = 0  ✓", -8.35, 4.15), ("9 − 15 + 6 = 0  ✓", 7.5, 3.5)]
def gold_tex(i, s):
    f = ImageFont.truetype(FONT + "DejaVuSans-Bold.ttf", 72)
    w, h = int(f.getlength(s)) + 90, 150
    txt = Image.new("L", (w, h), 0); ImageDraw.Draw(txt).text((45, 28), s, font=f, fill=255)
    plate = Image.new("L", (w, h), 0); ImageDraw.Draw(plate).rounded_rectangle([14, 16, w - 14, h - 14], 44, fill=205)
    col = Image.composite(Image.new("RGB", (w, h), (255, 206, 88)), Image.new("RGB", (w, h), (30, 3, 24)), txt)
    im = col.convert("RGBA"); im.putalpha(ImageChops.lighter(txt, plate.filter(ImageFilter.GaussianBlur(7))))
    p = os.path.join(TEX, "a%d.png" % i); im.save(p); return p, w / h
def text_mat(name, path, strength):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    tx = t.nodes.new("ShaderNodeTexImage"); tx.image = bpy.data.images.load(path); tx.extension = "CLIP"
    e = t.nodes.new("ShaderNodeEmission"); e.inputs["Strength"].default_value = strength
    tr = t.nodes.new("ShaderNodeBsdfTransparent"); mx = t.nodes.new("ShaderNodeMixShader"); o = t.nodes.new("ShaderNodeOutputMaterial")
    fade = t.nodes.new("ShaderNodeMath"); fade.operation = "MULTIPLY"; fade.name = "fade"; fade.inputs[1].default_value = 1.0
    t.links.new(tx.outputs["Color"], e.inputs["Color"]); t.links.new(tx.outputs["Alpha"], fade.inputs[0]); t.links.new(fade.outputs[0], mx.inputs["Fac"])
    t.links.new(tr.outputs[0], mx.inputs[1]); t.links.new(e.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], o.inputs[0])
    return m
LINES = []
for i, (s, x, z) in enumerate(ANSWER):
    path, asp = gold_tex(i, s)
    h = .98; w = h * asp
    me = mesh("line", [(0, 0, 0), (w, 0, 0), (w, 0, h), (0, 0, h)], [(0, 1, 2, 3)], (text_mat("a%d" % i, path, 1.7),), False, [(0, 0), (1, 0), (1, 1), (0, 1)])
    o = link("line", me); o.visible_glossy = False; o.visible_diffuse = False; o.visible_shadow = False; o.location = (x - w / 2, -1.0, z - h / 2)
    nib = link("nib", ico(.11, 2, M_SPARK))
    LINES.append((o, w, h, x, z, nib))
def reveal(o, w, h, k):
    me = o.data
    me.vertices[1].co.x = me.vertices[2].co.x = w * k
    uv = me.uv_layers[0].data
    uv[1].uv = (k, 0); uv[2].uv = (k, 1)
    me.update()

# ---------------------------------------------------------------- lights and camera
def light(name, color, energy, loc, size, aim):
    l = bpy.data.lights.new(name, "AREA"); l.color = color; l.energy = energy; l.size = size
    o = link(name, l); o.location = loc
    o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); return o
KEY = light("key", (1.0, 0.82, 0.78), 1200, (-9, -13, 12), 6, (0, 0, 4))
FILL = light("fill", (0.6, 0.55, 1.0), 350, (12, -9, 4), 5, (0, 0, 4))
RIM1 = light("rim1", (1.0, 0.25, 0.55), 1700, (9, 7, 11), 3, (0, 0, 5))
RIM2 = light("rim2", (0.35, 0.55, 1.0), 1200, (-10, 6, 8), 3, (0, 0, 5))
HALL = light("hall", (1.0, 0.45, 0.6), 2600, (0, 8, 17), 10, (0, 11, 0))
BACK = light("backl", (1.0, 0.55, 0.45), 900, (0, 17.5, 9), 4, (0, 6, 4))

cam_d = bpy.data.cameras.new("cam"); cam = link("cam", cam_d); S.camera = cam; cam_d.sensor_width = 36
def look(pos, tgt, lens, fstop=None):
    pos, tgt = Vector(pos), Vector(tgt)
    cam.location = pos; cam.rotation_euler = (tgt - pos).to_track_quat("-Z", "Y").to_euler(); cam_d.lens = lens
    cam_d.dof.use_dof = fstop is not None
    if fstop is not None: cam_d.dof.focus_distance = (tgt - pos).length; cam_d.dof.aperture_fstop = fstop

# ---------------------------------------------------------------- the story
SC = .8
def show(o, v): o.hide_render = not v
def lights(main, hall, warm=0.0):
    KEY.data.energy = 1200 * main; FILL.data.energy = 350 * main
    RIM1.data.energy = 1700 * (.25 + .75 * main); RIM2.data.energy = 1200 * (.3 + .7 * main)
    HALL.data.energy = 2600 * hall; BACK.data.energy = 900 * hall
    RIM1.data.color = (1.0, lerp(.25, .62, warm), lerp(.55, .2, warm)); HALL.data.color = (1.0, lerp(.45, .68, warm), lerp(.6, .3, warm))
    estr(M_FLAME, 2 + 9 * hall)
    BG.inputs["Color"].default_value = (0.045 * (.3 + .7 * hall), 0.008 * (.3 + .7 * hall), 0.035, 1)

def bez(a, b, c, u): return a * (1 - u) ** 2 + b * 2 * u * (1 - u) + c * u * u
def set_queen(pos, yaw, skirt_w, skirt_h, bow, head_rot, arm_r, arm_l, sc_tilt, eyes_open, look_x, visible):
    Q = Matrix.LocRotScale(Vector(pos), Matrix.Rotation(yaw, 3, "Z").to_quaternion(), Vector((SC, SC, SC)))
    QUEEN.matrix_world = Q
    SKIRT.scale = (skirt_w, skirt_w, skirt_h)
    drop = 4.9 * (skirt_h - 1)
    pivot = Vector((0, 0, 4.9))
    U = Matrix.Translation((0, 0, drop)) @ Matrix.Translation(pivot) @ Matrix.Rotation(bow, 4, "X") @ Matrix.Translation(-pivot)
    UPPER.matrix_basis = U
    HEAD.rotation_euler = head_rot
    for (arm, hand, s), a in zip(ARMS, (arm_l, arm_r)):
        arm.rotation_euler = (0, -s * a, 0)
    SCEPTRE.rotation_euler = (0, arm_r + sc_tilt, 0)
    for e in EYES: e.scale = (1, 1, max(.08, eyes_open)); e.location.z = .07
    for g, s in GLINTS: g.location.x = s * .3 + look_x
    for o in QOBJ: show(o, visible)
    return Q @ U @ Matrix.LocRotScale(HEAD.location, HEAD.rotation_euler, None)

def motes(t, energy, gather=0.0):
    for o, r in MOTES:
        o.location = (-15 + r[0] * 30 + math.sin(t * .6 + r[3] * 6) * .5, -8 + r[1] * 24, (r[2] * 12 + t * (.25 + r[3] * .5)) % 12)
        s = (.012 + r[4] * r[4] * .035) * energy * (.7 + .3 * math.sin(t * 3 + r[0] * 30)); o.scale = (s, s, s)
def burst(t0, t, centre, speed, size):
    d = t - t0
    for o, r in BURSTS:
        if d < 0 or d > 2.0: show(o, False); continue
        show(o, True)
        a = r[0] * TAU; el = math.acos(2 * r[1] - 1)
        v = Vector((math.cos(a) * math.sin(el), math.sin(a) * math.sin(el) * .5, math.cos(el)))
        k = (1 - math.exp(-d * 2.2)) / 2.2 * speed * (.35 + .65 * r[2])
        o.location = Vector(centre) + v * k + Vector((0, 0, -.9 * d * d))
        s = size * (.4 + r[3]) * max(0, 1 - d / 2.0); o.scale = (s, s, s * 1.8)

def crown_pose(M, t, arrive=None):
    CROWN.matrix_world = M
    if arrive is None:
        show(RING, True)
        for g, mid, rot, i in PENS:
            g.location = mid; g.rotation_mode = "QUATERNION"; g.rotation_quaternion = rot
            for c in g.children: show(c, True)
        return
    ringk = smooth(6.35, 6.75, t); show(RING, ringk > 0); RING.scale = (ringk, ringk, ringk)
    inv = M.inverted()
    for n, (g, mid, rot, i) in enumerate(PENS):
        land = arrive[n]; k = clamp((t - (land - .75)) / .75); e = 1 - (1 - k) ** 2.2
        side = -1 if n % 2 else 1
        start = Vector((side * (7 + n * .4), -3.0 + n * .3, -1.5 + (n % 3) * 1.2))
        top = Vector((side * 3.0, -1.5, 4.6 + (n % 3) * .4))
        p = bez(start, top, mid, e)
        spin = Matrix.Rotation((1 - e) * (9 + n) * side, 3, "Y").to_quaternion()
        g.location = p; g.rotation_mode = "QUATERNION"; g.rotation_quaternion = spin @ rot
        for c in g.children: show(c, k > 0)

def entrance(t):
    # the hall wakes, hushes before the sceptre, then blazes
    hush = smooth(7.9, 8.2, t) * (1 - smooth(8.9, 9.1, t))
    blaze = smooth(9.08, 9.16, t)
    hall = lerp(.07, .55, smooth(1.8, 4.2, t)) + .45 * blaze - .38 * hush
    main = lerp(.05, .75, smooth(2.6, 5.0, t)) + .4 * blaze - .5 * hush
    lights(main, hall)
    for o in DOBJ: show(o, False)
    for o, w, h, x, z, nib in LINES: show(o, False); show(nib, False)
    # graph
    for o, pts, spark, start, dur in CURVES:
        k = smooth(start, start + dur, t); gone = smooth(3.15 + start * .2, 3.75 + start * .2, t)
        o.data.bevel_factor_end = max(.0001, k); o.data.bevel_factor_start = min(gone, k)
        show(o, k > 0 and gone < 1)
        show(spark, 0 < k < 1)
        spark.location = pts[min(len(pts) - 1, int(k * (len(pts) - 1)))]
    for i, o in enumerate(TICKS): show(o, .15 + i * .05 < t < 3.55)
    # stairs
    for i, (g, y, edge) in enumerate(STEPS):
        s = 2.0 + i * .15
        k = clamp((t - s) / .4); e = 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2
        g.location = (0, y, -(1 - e) * (RISE * (i + 1) + 1.2))
        for c in g.children: show(c, k > 0)
        estr(edge, 1.3 + 14 * math.exp(-max(0, t - s - .35) * 4) * (t > s) + 3 * blaze * math.exp(-max(0, t - 9.1 - i * .04) * 3))
    # she comes down
    d = smooth(4.0, 6.35, t)
    y = lerp(14.0, -.2, d)
    z = stair_z(y - .3) + (math.sin(t * 5.2) * .05 * (1 - smooth(6.1, 6.4, t)))
    unfurl = smooth(3.95, 5.6, t)
    raise_ = smooth(8.62, 9.12, t); over = math.sin(clamp((t - 9.12) / .4) * math.pi) * .06
    bow = .06 * hush
    head_rot = (.2 * hush - .1 * raise_, 0, .12 * math.sin(t * 1.3) * (1 - smooth(7.6, 8.2, t)))
    eyes = 1 - .95 * smooth(7.9, 8.1, t) * (1 - smooth(8.55, 8.66, t))
    H = set_queen((0, y, z), 0, lerp(.5, 1, unfurl), lerp(1.0, 1.0, unfurl), bow, head_rot,
                  lerp(-.12, .7, raise_) + over, lerp(-.1, .2, raise_), lerp(.1, -.22, raise_), eyes, 0, t > 3.88)
    for o, a, u, w, h, lean, delay in SHEETS:
        k = smooth(4.25 + delay, 5.25 + delay, t)
        co = sheet_verts(a, u, w, h, max(.02, k), lean)
        o.data.vertices.foreach_set("co", [c for v in co for c in v]); o.data.update()
        show(o, t > 4.2 + delay)
    crown_pose(H, t, [7.15, 7.25, 7.4, 7.7, 7.5, 7.35, 7.2])
    flare = math.exp(-max(0, t - 9.12) * 3) * (t > 9.12)
    estr(M_TOP, 3 + 25 * flare + 3 * blaze); estr(M_EYE, 2 + 9 * math.exp(-max(0, t - 8.6) * 3) * (t > 8.6))
    estr(M_GEM, 2.6)
    motes(t if t < 7.9 else 7.9 + (t - 7.9) * (.15 if t < 9.1 else 1), smooth(.2, 2.5, t) * (1 - .6 * hush) + blaze)
    if t < 5.6: burst(3.88, t, (0, 14.2, 7.0), 7, .09)
    elif t < 9.0: burst(7.45, t, (0, .2, 8.0), 3.4, .022)
    else: burst(9.12, t, (4.0, -1.0, 9.0), 11, .08)
    # camera
    zq = z
    if t < 2.15:
        k = smooth(0, 2.15, t); look(vl((-2.5, -21, 1.3), (0, -16.5, 2.6), k), vl((0, 3, 4.6), (0, 3, 4.2), k), 28)
    elif t < 3.85:
        k = smooth(2.15, 3.85, t); look(vl((-14, -6, 7.5), (-10, -9, 4.6), k), vl((0, 8, 2.0), (0, 8.5, 3.0), k), 32)
    elif t < 5.15:
        k = smooth(3.85, 5.15, t); look(vl((0, -10, .9), (0, -9, 1.2), k), (0, y, zq + 4.1), lerp(35, 27, k))
    elif t < 6.3:
        k = smooth(5.15, 6.3, t); look((lerp(-7.0, -3.0, k), y - 13.0, zq + lerp(1.6, 2.8, k)), (0, y, zq + 4.1), 25, 2.0)
    elif t < 7.85:
        k = smooth(6.3, 7.85, t); look(vl((2.6, -11, 5.4), (.9, -9.4, 6.2), k), (0, -.2, 6.85), lerp(40, 46, k), 1.4)
    elif t < 8.62:
        k = smooth(7.85, 8.62, t); look(vl((.4, -10.2, 6.4), (.15, -9.2, 6.5), k), (0, -.4, 6.98), lerp(48, 51, k), 1.0)
    else:
        k = smooth(8.62, 10.5, t); look(vl((0, -19.5, 1.0), (0, -21.5, 1.4), k), (0, 0, lerp(4.5, 4.35, k)), 29)

def defeat(u):
    warm = smooth(1.0, 4.0, u)
    hush = smooth(5.95, 6.2, u) * (1 - smooth(7.5, 7.7, u))
    lights(.85 - .3 * hush + .15 * smooth(7.6, 7.8, u), .65 - .3 * hush + .35 * smooth(7.6, 7.9, u), warm)
    for o in DOBJ: show(o, True)
    for o, pts, spark, start, dur in CURVES: show(o, False); show(spark, False)
    for o in TICKS: show(o, False)
    for i, (g, y, edge) in enumerate(STEPS):
        g.location = (0, y, 0)
        for c in g.children: show(c, True)
        estr(edge, 1.3 + 2.5 * warm)
    for o, a, u_, w, h, lean, delay in SHEETS:
        o.data.vertices.foreach_set("co", [c for v in sheet_verts(a, u_, w, h, 1, lean) for c in v]); o.data.update()
        show(o, True)
    # the answer writes itself
    front = None
    for i, (o, w, h, x, z, nib) in enumerate(LINES):
        s = .3 + i * .46
        k = clamp((u - s) / .42)
        gone = smooth(5.8, 6.1, u)
        o.data.materials[0].node_tree.nodes["fade"].inputs[1].default_value = 1 - gone
        show(o, k > 0 and gone < 1); reveal(o, w, h, max(.001, k))
        o.location = (x - w / 2, -1.0, z - h / 2 + math.sin(u * 1.6 + i * 1.9) * .06)
        show(nib, 0 < k < 1)
        if 0 < k < 1:
            nib.location = (x - w / 2 + w * k, -1.15, z + math.sin(u * 55) * .22); front = (x, z)
    lower = smooth(4.45, 5.15, u)
    curtsy = smooth(5.1, 5.9, u)
    # her eyes read each line
    reading = smooth(3.2, 3.4, u) * (1 - smooth(4.4, 4.6, u))
    lx = math.sin((u - 3.2) * 9) * .06 * reading
    if u < 3.2:
        n = int(clamp((u - .3) / .46, 0, 5)); side = -1 if ANSWER[n][1] < 0 else 1
        prev = -1 if ANSWER[max(0, n - 1)][1] < 0 else 1
        turn = lerp(prev, side, smooth(0, .25, (u - .3) - n * .46)) if u > .3 else 0
        head_rot = (-.03, 0, .3 * turn); lx = .05 * turn
    else:
        nod = smooth(4.0, 4.25, u) * (1 - smooth(4.4, 4.65, u))
        head_rot = (.16 * nod + .26 * curtsy, -.1 * curtsy, .2 * math.sin((u - 3.2) * 3.4) * reading)
    eyes = 1 - .45 * smooth(4.0, 4.3, u) - .47 * curtsy
    H = set_queen((0, -.2, 0), 0, 1 + .2 * curtsy, 1 - .28 * curtsy, .3 * curtsy, head_rot,
                  lerp(.62, -.75, lower), lerp(.2, -.75, curtsy), lerp(-.2, .5, lower), eyes, lx, True)
    # and she crowns the desk
    goal = Matrix.LocRotScale(DESKP + Vector((.15, 0, DTOP - .62 * SC + .02)), None, Vector((SC, SC, SC)))
    lift = smooth(6.15, 6.6, u); fly = smooth(6.55, 7.55, u)
    loc, rot, sc = H.decompose()
    a = loc + Vector((0, -.2, 1.0 * lift)); b = goal.translation
    mid = (a + b) / 2 + Vector((0, -1.0, 1.4))
    p = bez(a, mid, b, fly)
    rot = rot.slerp(goal.to_quaternion(), fly) @ Matrix.Rotation(fly * TAU, 3, "Z").to_quaternion()
    crown_pose(Matrix.LocRotScale(p, rot, sc), 99)
    estr(M_TOP, lerp(3, .6, lower)); estr(M_EYE, lerp(2, 1.1, curtsy)); estr(M_GEM, 2.6)
    motes(u + 3, .8 + .8 * smooth(7.6, 7.9, u))
    burst(7.55, 7.55 + (u - 7.55) * 2.3, (DESKP.x, DESKP.y - .3, DTOP + 1.0), 6, .032)
    if u < 3.2:
        k = smooth(0, 3.2, u); look(vl((0, -23.0, 3.4), (0, -21.5, 3.9), k), (0, 0, 4.5), 30)
    elif u < 4.4:
        k = smooth(3.2, 4.4, u); look(vl((-1.8, -10.0, 5.9), (-.8, -9.0, 6.2), k), (0, -.3, 6.65), 50, 1.4)
    elif u < 6.1:
        k = smooth(4.4, 6.1, u); look(vl((-.6, -22.0, 3.2), (.3, -20.5, 3.6), k), vl((0, 0, 4.3), (0, 0, 3.9), k), 30)
    else:
        k = smooth(6.1, 7.6, u); look(vl((1.0, -19.0, 4.4), (4.2, -14.0, 4.4), k), vl((.8, -1, 4.6), (2.4, -2.4, 3.9), k), lerp(32, 34, k), 2.2)

def set_scene(f):
    if f < NIN: entrance(f / FPS)
    else: defeat((f - NIN) / FPS)

def render(f, path=None, samples=8):
    set_scene(f); C.samples = samples
    S.render.filepath = path or os.path.join(OUT, "%04d.png" % f)
    bpy.ops.render.render(write_still=True)

if __name__ == "__main__":
    mode = sys.argv[1]
    if mode == "overlay":
        # where each line of working sits in each defeat frame: post.py lays them on again, so a passing
        # mote of light cannot look like a decimal point and the chandeliers cannot wash them out
        import json
        from bpy_extras.object_utils import world_to_camera_view
        out = {}
        for i in range(NOUT):
            set_scene(NIN + i); bpy.context.view_layer.update()
            if cam_d.dof.use_dof: continue
            for n, (o, w, h, *_) in enumerate(LINES):
                if o.hide_render: continue
                k = o.data.vertices[1].co.x / w
                pts = [world_to_camera_view(S, cam, o.matrix_world @ Vector(c)) for c in ((0, 0, h), (0, 0, 0), (w * k, 0, 0), (w * k, 0, h))]
                out.setdefault(i, []).append({"line": n, "quad": [[v.x, 1 - v.y] for v in pts], "k": k,
                                              "a": o.data.materials[0].node_tree.nodes["fade"].inputs[1].default_value})
        json.dump(out, open(os.path.join(HERE, "tex", "overlay.json"), "w"))
    elif mode == "list":      # python film.py list <out dir> <frames...>: render these, in this order
        os.makedirs(sys.argv[2], exist_ok=True)
        for f in map(int, sys.argv[3:]):
            out = os.path.join(sys.argv[2], "%04d.png" % f)
            if not os.path.exists(out):
                render(f, out + ".tmp.png"); os.replace(out + ".tmp.png", out)
    elif mode == "stills":
        import time
        for f in map(int, sys.argv[2:]):
            t0 = time.time(); render(f, os.path.join(HERE, "still_%04d.png" % f)); print("TIME", f, round(time.time() - t0, 2), flush=True)
    else:
        a, b, step, off = int(sys.argv[2]), min(int(sys.argv[3]), TOTAL), int(sys.argv[4]), int(sys.argv[5])
        for f in range(a + off, b, step):
            out = os.path.join(OUT, "%04d.png" % f)
            if not os.path.exists(out):
                render(f, out + ".tmp.png"); os.replace(out + ".tmp.png", out)
