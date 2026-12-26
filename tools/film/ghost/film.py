"""Sir Forget-a-Lot: entrance and defeat films. Original art, built by code, rendered with Cycles.
   python film.py stills 40 200 ...   |   python film.py render 0 426 [threads]"""
import bpy, bmesh, math, os, random, sys
from mathutils import Vector, Matrix, Euler, noise
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "raw"); TEX = os.path.join(HERE, "tex")
os.makedirs(OUT, exist_ok=True); os.makedirs(TEX, exist_ok=True)
FPS = 24
NIN, NOUT = 240, 186                      # rendered frames of the entrance and of the defeat
ENT = NIN / FPS
FONT = "/usr/share/fonts/truetype/"
def font(name, size): return ImageFont.truetype(FONT + name, size)
BOLD, SERIF, ITAL = "dejavu/DejaVuSans-Bold.ttf", "dejavu/DejaVuSerif.ttf", "liberation/LiberationSerif-BoldItalic.ttf"
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def smooth(a, b, x):
    u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u)
def lerp(a, b, u): return a + (b - a) * u
def vl(a, b, u): return Vector(a).lerp(Vector(b), u)
R = random.Random(11)

# ---------------------------------------------------------------- scene
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
S.render.engine = "CYCLES"; C = S.cycles
C.device = "CPU"; C.samples = 6; C.use_adaptive_sampling = True; C.adaptive_threshold = 0.1
C.use_denoising = True; C.max_bounces = 4; C.diffuse_bounces = 1; C.glossy_bounces = 2
C.transparent_max_bounces = 16; C.transmission_bounces = 2
C.caustics_reflective = False; C.caustics_refractive = False; C.sample_clamp_indirect = 4.0
S.render.resolution_x, S.render.resolution_y = 1024, 428
S.render.use_persistent_data = True
S.render.image_settings.file_format = "PNG"
S.view_settings.view_transform = "AgX"; S.view_settings.look = "AgX - Medium High Contrast"

world = bpy.data.worlds.new("w"); S.world = world; world.use_nodes = True
nt = world.node_tree; nt.nodes.clear()
N_ = nt.nodes.new
tc = N_("ShaderNodeTexCoord"); sep = N_("ShaderNodeSeparateXYZ"); ramp = N_("ShaderNodeValToRGB")
bg = N_("ShaderNodeBackground"); out = N_("ShaderNodeOutputWorld")
nt.links.new(tc.outputs["Generated"], sep.inputs[0]); nt.links.new(sep.outputs["Z"], ramp.inputs[0])
e = ramp.color_ramp.elements
e[0].position = 0.0; e[0].color = (0.012, 0.055, 0.06, 1); e[1].position = 0.6; e[1].color = (0.003, 0.006, 0.022, 1)
m2 = e.new(0.2); m2.color = (0.012, 0.035, 0.085, 1)
nt.links.new(ramp.outputs[0], bg.inputs["Color"]); nt.links.new(bg.outputs[0], out.inputs[0])

def coll(o): S.collection.objects.link(o); return o
def empty(name, loc=(0, 0, 0), parent=None):
    o = coll(bpy.data.objects.new(name, None)); o.location = loc; o.parent = parent; return o
def obj(name, mesh, mats=(), loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), parent=None):
    for m in mats:
        if m.name not in mesh.materials: mesh.materials.append(m)
    o = coll(bpy.data.objects.new(name, mesh)); o.location = loc; o.rotation_euler = rot; o.scale = scale; o.parent = parent; return o

# ---------------------------------------------------------------- materials
VALS = {}
def value(nodes, key, default):
    v = nodes.new("ShaderNodeValue"); v.outputs[0].default_value = default; VALS.setdefault(key, []).append(v.outputs[0]); return v.outputs[0]
def setv(key, x):
    for s in VALS[key]: s.default_value = x

def math_(t, op, a, b=None, clampit=False):
    n = t.nodes.new("ShaderNodeMath"); n.operation = op; n.use_clamp = clampit
    for i, x in enumerate((a, b)):
        if x is None: continue
        if isinstance(x, (int, float)): n.inputs[i].default_value = x
        else: t.links.new(x, n.inputs[i])
    return n.outputs[0]

def dissolvable(m):
    """knight materials: burn away into golden light when 'gone' rises"""
    t = m.node_tree; outn = next(n for n in t.nodes if n.type == "OUTPUT_MATERIAL")
    src = outn.inputs["Surface"].links[0].from_socket
    g = t.nodes.new("ShaderNodeNewGeometry")
    nz = t.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 3.2; nz.inputs["Detail"].default_value = 2
    t.links.new(g.outputs["Position"], nz.inputs["Vector"])
    gone = value(t.nodes, "gone", 0.0)
    f = math_(t, "MULTIPLY", math_(t, "SUBTRACT", nz.outputs["Fac"], 0.5), 2.2)
    f = math_(t, "ADD", f, 0.5)                                   # spread the noise to 0..1
    d = math_(t, "SUBTRACT", f, gone)
    edge = math_(t, "MULTIPLY", math_(t, "LESS_THAN", d, 0.09), math_(t, "GREATER_THAN", gone, 0.01))
    em = t.nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (1.0, 0.5, 0.1, 1); em.inputs["Strength"].default_value = 2.2
    mx = t.nodes.new("ShaderNodeMixShader"); t.links.new(edge, mx.inputs["Fac"]); t.links.new(src, mx.inputs[1]); t.links.new(em.outputs[0], mx.inputs[2])
    tr = t.nodes.new("ShaderNodeBsdfTransparent")
    cut = math_(t, "GREATER_THAN", d, 0.0)
    cut = math_(t, "MAXIMUM", cut, math_(t, "LESS_THAN", gone, 0.01))
    mx2 = t.nodes.new("ShaderNodeMixShader"); t.links.new(cut, mx2.inputs["Fac"]); t.links.new(tr.outputs[0], mx2.inputs[1]); t.links.new(mx.outputs[0], mx2.inputs[2])
    t.links.new(mx2.outputs[0], outn.inputs["Surface"])
    return m

def mat(name, color, rough=0.5, emit=None, estr=0.0, metal=0.0, bump=0.0, bscale=3.0, image=None, knight=False, vary=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; p = t.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*color, 1); p.inputs["Roughness"].default_value = rough; p.inputs["Metallic"].default_value = metal
    if emit:
        p.inputs["Emission Color"].default_value = (*emit, 1); p.inputs["Emission Strength"].default_value = estr
    if image:
        tx = t.nodes.new("ShaderNodeTexImage"); tx.image = image
        t.links.new(tx.outputs["Color"], p.inputs["Base Color"]); t.links.new(tx.outputs["Color"], p.inputs["Emission Color"]); p.inputs["Emission Strength"].default_value = estr
    if bump or vary:
        g = t.nodes.new("ShaderNodeNewGeometry")
        n = t.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = bscale; n.inputs["Detail"].default_value = 4
        t.links.new(g.outputs["Position"], n.inputs["Vector"])
        if bump:
            b = t.nodes.new("ShaderNodeBump"); b.inputs["Strength"].default_value = bump; b.inputs["Distance"].default_value = 0.2
            t.links.new(n.outputs["Fac"], b.inputs["Height"]); t.links.new(b.outputs[0], p.inputs["Normal"])
        if vary:
            mx = t.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"
            mx.inputs["A"].default_value = (*[c * (1 - vary) for c in color], 1); mx.inputs["B"].default_value = (*[c * (1 + vary) for c in color], 1)
            t.links.new(n.outputs["Fac"], mx.inputs["Factor"]); t.links.new(mx.outputs["Result"], p.inputs["Base Color"])
    if knight: dissolvable(m)
    return m

def emis(name, color, strength):
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; t.nodes.clear()
    o = t.nodes.new("ShaderNodeOutputMaterial"); em = t.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*color, 1); em.inputs["Strength"].default_value = strength
    t.links.new(em.outputs[0], o.inputs["Surface"]); return m

# ---------------------------------------------------------------- meshes
def finish(bm, name="m", smoothit=False):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    if smoothit:
        for p in me.polygons: p.use_smooth = True
    return me

def box(w, d, h, bev=0.0, uvfront=True):
    bm = bmesh.new(); uv = bm.loops.layers.uv.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co.x *= w; v.co.y *= d; v.co.z *= h
    for f in bm.faces:
        f.material_index = 0 if f.normal.y < -0.9 else 1
        for l in f.loops: l[uv].uv = (l.vert.co.x / w + 0.5, l.vert.co.z / h + 0.5)
    if bev: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bev, segments=1, affect="EDGES", profile=0.5)
    return finish(bm)

def cyl(r1, r2, h, sides=12, smoothit=False):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=r1, radius2=r2, depth=h)
    return finish(bm, "cyl", smoothit)

def ico(r, sub=2, rough=0.0, seed=0, smoothit=True):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    if rough:
        for v in bm.verts: v.co *= 1 + rough * 2.2 * noise.noise(v.co * (1.6 / r) + Vector((seed * 3.1, seed, -seed)))
    return finish(bm, "ico", smoothit)

def lathe(prof, seg=48, fold=0.0, nfold=9, sy=1.0, smoothit=True):
    bm = bmesh.new(); rows = []
    for r, z in prof:
        row = []
        for i in range(seg):
            a = i / seg * math.tau
            k = 1 + fold * math.sin(a * nfold) * clamp((1.2 - z) / 4)
            row.append(bm.verts.new((r * k * math.cos(a), r * k * math.sin(a) * sy, z)))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for i in range(seg):
            j = (i + 1) % seg; bm.faces.new((a[i], a[j], b[j], b[i]))
    return finish(bm, "lathe", smoothit)

def torus(r, tube, seg=48, sides=8):
    bm = bmesh.new()
    rows = [[bm.verts.new(((r + tube * math.cos(j / sides * math.tau)) * math.cos(i / seg * math.tau),
                           (r + tube * math.cos(j / sides * math.tau)) * math.sin(i / seg * math.tau),
                           tube * math.sin(j / sides * math.tau))) for j in range(sides)] for i in range(seg)]
    for i in range(seg):
        for j in range(sides):
            bm.faces.new((rows[i][j], rows[(i + 1) % seg][j], rows[(i + 1) % seg][(j + 1) % sides], rows[i][(j + 1) % sides]))
    return finish(bm, "torus", True)

def prism(pts, d, bev=0.06):
    bm = bmesh.new()
    f = bm.faces.new([bm.verts.new((x, -d / 2, z)) for x, z in pts])
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])["geom"]
    bmesh.ops.translate(bm, vec=(0, d, 0), verts=[v for v in ext if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bev: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bev, segments=1, affect="EDGES", profile=0.5)
    return finish(bm, "prism")

def plane_xz(w, h):
    bm = bmesh.new(); uv = bm.loops.layers.uv.new()
    vs = [bm.verts.new(p) for p in ((-w / 2, 0, -h / 2), (w / 2, 0, -h / 2), (w / 2, 0, h / 2), (-w / 2, 0, h / 2))]
    f = bm.faces.new(vs)
    for l, c in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): l[uv].uv = c
    return finish(bm, "plane")

# ---------------------------------------------------------------- textures
def centred(d, y, s, f, w, fill):
    d.text(((w - d.textlength(s, font=f)) / 2, y), s, font=f, fill=fill)

def save(im, name):
    p = os.path.join(TEX, name); im.save(p); i = bpy.data.images.load(p); return i

def chest_tex(name, solved):
    w, h = 660, 500
    im = Image.new("RGB", (w, h), (214, 232, 232) if not solved else (255, 241, 208)); d = ImageDraw.Draw(im)
    for y in range(110, h, 62): d.line([(20, y), (w - 20, y)], fill=(150, 186, 196) if not solved else (214, 170, 100), width=3)
    if not solved:
        centred(d, 42, "Q:  _ _ _ _ _ _ ?", font(BOLD, 50), w, (34, 70, 84))
        centred(d, 135, "?", font(BOLD, 230), w, (18, 122, 112))
        centred(d, 408, "A:  _ _ _ _ _ _", font(BOLD, 48), w, (78, 108, 118))
    else:
        centred(d, 42, "Q:  7 × 8 ?", font(BOLD, 56), w, (90, 60, 20))
        centred(d, 175, "56", font(BOLD, 200), w, (150, 90, 10))
        centred(d, 408, "A:  I remember!", font(BOLD, 50), w, (90, 60, 20))
    d.rectangle([0, 0, w - 1, h - 1], outline=(70, 96, 120) if not solved else (190, 140, 50), width=16)
    return save(im, name)

def small_card(name, words, paper=(188, 208, 216), ink=(50, 90, 104), seed=0):
    r = random.Random(seed); w, h = 200, 300
    im = Image.new("RGB", (w, h), paper); d = ImageDraw.Draw(im)
    for y in range(60, h - 20, 36):
        d.line([(16, y), (w - 16, y)], fill=tuple(int(c * .82) for c in paper), width=3)
        x = 22
        while x < w - 50 and r.random() < .8:
            ln = r.randrange(18, 46); d.line([(x, y - 10), (x + ln, y - 10)], fill=tuple(int(lerp(a, b, .35 + .4 * (y < 130))) for a, b in zip(paper, ink)), width=7); x += ln + 12
    if words: centred(d, 12, words, font(BOLD, 30), w, ink)
    d.rectangle([0, 0, w - 1, h - 1], outline=(72, 92, 116), width=10)
    return save(im, name)

def shield_tex():
    w, h = 420, 550
    im = Image.new("RGB", (w, h), (10, 58, 66)); d = ImageDraw.Draw(im)
    centred(d, 50, "photosynthesis", font(BOLD, 46), w, (200, 246, 236))
    d.rectangle([60, 122, w - 60, 128], fill=(130, 190, 180))
    centred(d, 170, "= light + CO\u2082 +", font(BOLD, 40), w, (130, 186, 178))
    centred(d, 270, "\u2026 ? \u2026", font(BOLD, 60), w, (84, 140, 136))
    centred(d, 360, "?", font(BOLD, 150), w, (216, 255, 246))
    return save(im, "shield.png")

def erase_tex():
    im = Image.new("RGB", (256, 96), (52, 92, 150)); d = ImageDraw.Draw(im)
    centred(d, 12, "ERASE", font(BOLD, 62), 256, (235, 240, 250))
    return save(im, "erase.png")

# ---------------------------------------------------------------- the ghost knight
ST = mat("steel", (0.36, 0.46, 0.56), 0.33, metal=0.85, bump=0.07, bscale=5, emit=(0.02, 0.09, 0.09), estr=0.3, knight=True)
DS = mat("dsteel", (0.07, 0.11, 0.16), 0.4, metal=0.7, knight=True)
GD = mat("gold", (0.85, 0.6, 0.22), 0.34, metal=1.0, emit=(0.5, 0.3, 0.05), estr=0.12, knight=True)
CARD = mat("card", (0.55, 0.66, 0.7), 0.7, emit=(0.08, 0.2, 0.2), estr=0.25, knight=True, vary=0.12, bscale=4)
PL = mat("plume", (0.55, 0.09, 0.16), 0.65, emit=(0.5, 0.05, 0.1), estr=0.18, knight=True, vary=0.2, bscale=4)
PL2 = mat("plume2", (0.72, 0.28, 0.34), 0.65, emit=(0.6, 0.15, 0.2), estr=0.16, knight=True)
BLK = mat("visor", (0.002, 0.004, 0.006), 0.25, knight=True)
CLOTH = mat("cloth", (0.012, 0.055, 0.065), 0.8, emit=(0.01, 0.09, 0.08), estr=0.5, knight=True)
EYE = emis("eye", (0.4, 1.0, 0.85), 0.0); dissolvable(EYE)
ORB = emis("orb", (0.22, 0.95, 0.72), 1.1); dissolvable(ORB)
TEAL = mat("teal", (0.012, 0.16, 0.19), 0.4, emit=(0.02, 0.3, 0.3), estr=0.25, knight=True)
BLUE = mat("eblue", (0.07, 0.17, 0.4), 0.6, emit=(0.05, 0.12, 0.35), estr=0.2, knight=True, bump=0.3, bscale=8, vary=0.25)
PINK = mat("epink", (0.66, 0.24, 0.32), 0.7, emit=(0.6, 0.15, 0.22), estr=0.16, knight=True, bump=0.4, bscale=7, vary=0.2)
CREAM = mat("cream", (0.8, 0.74, 0.55), 0.5, emit=(0.6, 0.5, 0.3), estr=0.3, knight=True)

def tex_mat(name, img, estr):
    return mat(name, (1, 1, 1), 0.65, image=img, estr=estr, knight=True)

# chest face: faded question, then the remembered answer
chest_a, chest_b = chest_tex("chest_a.png", False), chest_tex("chest_b.png", True)
CHEST = mat("chest", (1, 1, 1), 0.65, image=chest_a, estr=0.22)
_t = CHEST.node_tree; _p = _t.nodes["Principled BSDF"]; _a = next(n for n in _t.nodes if n.type == "TEX_IMAGE")
_b = _t.nodes.new("ShaderNodeTexImage"); _b.image = chest_b
_m = _t.nodes.new("ShaderNodeMix"); _m.data_type = "RGBA"
_t.links.new(value(_t.nodes, "solved", 0.0), _m.inputs["Factor"]); _t.links.new(_a.outputs["Color"], _m.inputs["A"]); _t.links.new(_b.outputs["Color"], _m.inputs["B"])
_t.links.new(_m.outputs["Result"], _p.inputs["Base Color"]); _t.links.new(_m.outputs["Result"], _p.inputs["Emission Color"])
dissolvable(CHEST)

WORDS = ["osmosis", "allele", "demand", "ionic bond", "E = mc²", "x² + 1", "verbs", "vectors"]
CARD_TEX = [tex_mat("sc%d" % i, small_card("sc%d.png" % i, w, seed=i), 0.16) for i, w in enumerate(WORDS)]

KSC = 0.5
KNIGHT = empty("knight", (0, 0, 2.9)); KNIGHT.scale = (KSC,) * 3
PIECES = {}                                   # name -> (group empty, rest location)
def group(name, loc):
    g = empty(name, loc, KNIGHT); PIECES[name] = (g, Vector(loc)); return g
def P(x, y, z): return Vector((x, -z, y))     # the site's model coordinates (y up, z front)

def flash(g, w, h, p, rot=(0, 0, 0), face=None, edge=None, at=Vector((0, 0, 0)), th=0.16):
    """a flashcard: dark edge with a face on it; p is in the knight's space, the group sits at 'at'"""
    eu = Euler((rot[0], -rot[2], rot[1]))
    o = obj("fc", box(w, th, h, 0.035), (edge or DS, edge or DS), P(*p) - at, eu, parent=g)
    n = eu.to_matrix() @ Vector((0, -(th / 2 + 0.02), 0))
    obj("ff", box(w - 0.17, 0.05, h - 0.17), (face or CARD, face or CARD), P(*p) - at + n, eu, parent=g)
    return o
def part(g, me, m, p, at, rot=(0, 0, 0), scale=(1, 1, 1)):
    return obj("p", me, (m, m), P(*p) - at, rot, scale, g)

# tassets and belt
at = P(0, -1.5, 0.3); g = group("tassets", at)
BELT = part(g, torus(1.5, 0.14), GD, (0, -1.15, 0.2), at, scale=(1, 0.7, 1))
for i in range(-2, 3):
    flash(g, .78, 1.3, (i * .72, -1.9 - abs(i) * .06, .95 - abs(i) * .2), (.1, i * .2, i * .1), CARD_TEX[i + 2], at=at)
# under-body and breastplate
at = P(0, 0.2, 0.3); g = group("chest", at)
part(g, lathe([(.2, -2.4), (.7, -1.4), (1.1, -.4), (1.5, .6), (1.7, 1.4), (.9, 1.9)], 32, sy=.72), CLOTH, (0, 0, 0), at)
part(g, torus(1.05, .16), DS, (0, 1.85, .25), at, scale=(1, 0.8, 1))
flash(g, 3.3, 2.5, (0, .35, 1.05), (-.06, 0, 0), CHEST, DS, at=at, th=0.2)
for sx in (-1, 1):
    for sz in (-1, 1): part(g, ico(0.13, 2), GD, (sx * 1.5, .35 + sz * 1.1, 1.22), at)
# shoulders
for s, nm in ((-1, "shL"), (1, "shR")):
    at = P(s * 2.2, 1.3, 0.2); g = group(nm, at)
    for i in range(5):
        flash(g, 1.55, 1.05, (s * (2.05 + i * .24), 1.9 - i * .38, .45 - i * .12), (-.55, 0, -s * (.12 + i * .24)), CARD if i % 2 else ST, DS, at=at)
    part(g, ico(.62, 3), ST, (s * 2.0, 1.3, .2), at, scale=(1.15, 1.0, .8))
    part(g, cyl(.26, 0, 1.3, 8), ST, (s * 2.55, 2.7, .1), at, rot=(0, s * .55, 0))
# helm and plume
at = P(0, 3.25, 0.3); HEAD = group("head", at)
def hp(me, m, p, **k): return obj("h", me, (m, m), P(*p), parent=HEAD, **k)
hp(lathe([(1.0, -1.15), (1.22, -.85), (1.28, .1), (1.14, .95), (.7, 1.45), (.03, 1.62)], 48), ST, (0, 0, 0))
hp(box(2.05, .4, .48, .05), BLK, (0, .12, 1.1)); hp(box(.34, .4, 1.3, .04), BLK, (0, -.55, 1.12))
hp(torus(1.3, .09), GD, (0, .42, 0)); hp(torus(1.14, .07), GD, (0, -.9, 0)); hp(cyl(.24, .24, .4, 10), GD, (0, 1.7, 0))
hp(box(.14, .22, 1.3, .04), DS, (0, 1.02, 1.08), rot=(-.42, 0, 0))
for i in (-2, -1, 1, 2): hp(box(.1, .12, .5), BLK, (i * .28, -.62, 1.17))
EYES = [hp(ico(.17, 3), EYE, (sx, .13, 1.3), scale=(1.45, .5, .85)) for sx in (-.55, .55)]
for i in range(6):
    p = (i * .42 - .1, 2.2 + math.sin(i * .7 + .4) * .5 - i * .1, -.2 - i * .24)
    flash(HEAD, .62, .95, p, (0, 0, .25 - i * .36), PL2 if i % 2 else PL, PL)
# shield
SH_AT = P(-4.5, -.2, 1.3); SHIELD = group("shield", SH_AT)
obj("sh", box(2.5, .18, 3.2, .06), (ST, ST), parent=SHIELD)
obj("shf", box(2.2, .06, 2.9), (tex_mat("shieldm", shield_tex(), 0.5), TEAL), (0, -.11, 0), parent=SHIELD)
obj("orbL", ico(.55, 3), (ORB,), (1.05, .35, -.1), scale=(1, .6, 1), parent=SHIELD)
# the great eraser he carries as a sword
SW_AT = P(4.5, -.6, 1.3); SWORD = group("sword", SW_AT)
def sp(me, m, loc=(0, 0, 0), **k): return obj("sw", me, (m, m), loc, parent=SWORD, **k)
sp(prism([(-.62, .55), (.62, .55), (.62, 2.3), (-.62, 2.3)], .55, .08), BLUE)
sp(prism([(-.62, 2.38), (.62, 2.38), (.62, 3.7), (.3, 4.35), (-.62, 3.6)], .55, .08), PINK)
sp(box(1.4, .72, .12, .03), CREAM, (0, 0, 2.34))
sp(box(1.8, .5, .26, .06), GD, (0, 0, .34)); sp(cyl(.15, .15, 1.1, 12), DS, (0, 0, -.28)); sp(ico(.26, 3), GD, (0, 0, -.93))
obj("orbR", ico(.55, 3), (ORB,), (0, .15, -.23), scale=(1, .9, .9), parent=SWORD)
obj("er", box(1.14, .04, .46), (tex_mat("erasem", erase_tex(), 0.35), BLUE), (0, -.3, 1.45), parent=SWORD)

# the spirit inside: a see-through teal cloak that turns solid and warm for one moment
def ghost_mat(name, col, base, power):
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; t.nodes.clear(); L = t.links.new
    o = t.nodes.new("ShaderNodeOutputMaterial")
    lw = t.nodes.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = 0.35
    tc = t.nodes.new("ShaderNodeTexCoord"); sp_ = t.nodes.new("ShaderNodeSeparateXYZ"); L(tc.outputs["Object"], sp_.inputs[0])
    mp = t.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1.4, 1.4, 0.35); L(tc.outputs["Object"], mp.inputs["Vector"])
    nz = t.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 1.3; nz.inputs["Detail"].default_value = 3; nz.inputs["Distortion"].default_value = 0.8
    L(mp.outputs[0], nz.inputs["Vector"])
    nv = value(t.nodes, "flow", 0.0); cb = t.nodes.new("ShaderNodeCombineXYZ"); L(nv, cb.inputs["Z"]); L(cb.outputs[0], mp.inputs["Location"])
    rim = math_(t, "POWER", lw.outputs["Facing"], power)
    a = math_(t, "ADD", math_(t, "MULTIPLY", rim, 0.85), base)
    a = math_(t, "MULTIPLY", a, math_(t, "MULTIPLY", math_(t, "SUBTRACT", nz.outputs["Fac"], 0.25), 2.2, True))
    fade = math_(t, "MULTIPLY", math_(t, "ADD", sp_.outputs["Z"], 5.1), 0.24, True)
    a = math_(t, "MULTIPLY", a, fade)
    a = math_(t, "MULTIPLY", a, value(t.nodes, "spirit", 1.0), True)
    solid = value(t.nodes, "solid", 0.0)
    colm = t.nodes.new("ShaderNodeMix"); colm.data_type = "RGBA"; colm.inputs["A"].default_value = (*col, 1); colm.inputs["B"].default_value = (1.0, 0.66, 0.26, 1); L(solid, colm.inputs["Factor"])
    em = t.nodes.new("ShaderNodeEmission"); L(colm.outputs["Result"], em.inputs["Color"]); em.inputs["Strength"].default_value = 1.25
    tr = t.nodes.new("ShaderNodeBsdfTransparent")
    mx = t.nodes.new("ShaderNodeMixShader"); L(a, mx.inputs["Fac"]); L(tr.outputs[0], mx.inputs[1]); L(em.outputs[0], mx.inputs[2])
    df = t.nodes.new("ShaderNodeBsdfPrincipled"); df.inputs["Base Color"].default_value = (0.42, 0.22, 0.07, 1); df.inputs["Roughness"].default_value = 0.45; df.inputs["Metallic"].default_value = 0.6
    df.inputs["Emission Color"].default_value = (1.0, 0.5, 0.14, 1); df.inputs["Emission Strength"].default_value = 0.12
    mx2 = t.nodes.new("ShaderNodeMixShader"); L(math_(t, "MULTIPLY", math_(t, "MULTIPLY", solid, fade), 0.92), mx2.inputs["Fac"]); L(mx.outputs[0], mx2.inputs[1]); L(df.outputs[0], mx2.inputs[2])
    L(mx2.outputs[0], o.inputs["Surface"]); dissolvable(m); return m

PROF = [(2.5, -5.1), (2.25, -4.55), (2.0, -4.0), (1.75, -3.3), (1.55, -2.6), (1.47, -1.9), (1.45, -1.2), (1.57, -.5), (1.75, .2), (2.0, .7), (2.2, 1.2), (1.8, 1.55), (1.3, 1.9)]
def cloak(name, sc, m):
    me = lathe(PROF, 64, 0.2, 9, 1.0)
    o = obj(name, me, (m,), scale=(sc, sc * .5, 1), parent=KNIGHT)
    o.visible_shadow = False
    return o, [v.co.copy() for v in me.vertices]
CLOAKS = [cloak("cloak", 1.12, ghost_mat("ghost1", (0.14, 0.95, 0.68), 0.16, 1.6)), cloak("core", .72, ghost_mat("ghost2", (0.04, 0.3, 0.62), 0.3, 1.2))]

# ---------------------------------------------------------------- the ruined library
STONE = mat("stone", (0.085, 0.105, 0.13), 0.85, bump=0.9, bscale=2.2, vary=0.45)
FLOOR = mat("floor", (0.05, 0.062, 0.072), 0.55, bump=0.5, bscale=1.6, vary=0.5)
WOOD = mat("wood", (0.075, 0.035, 0.016), 0.6, bump=0.6, bscale=7, vary=0.35)
BOOKS = [mat("bk%d" % i, c, 0.55, vary=0.25, bscale=9) for i, c in enumerate(((.14, .02, .025), (.02, .07, .1), (.05, .1, .04), (.18, .1, .025), (.07, .03, .11), (.1, .08, .06)))]
PAGE = mat("page", (0.55, 0.5, 0.36), 0.8, emit=(0.3, 0.28, 0.2), estr=0.05)
IRON = mat("iron", (0.02, 0.022, 0.025), 0.45, metal=0.8)
WAX = mat("wax", (0.7, 0.6, 0.42), 0.6, emit=(0.8, 0.45, 0.15), estr=0.06)

TILES = [box(1.55, 1.55, .3, .06) for _ in range(3)]
for ix in range(-10, 11):
    for iy in range(-12, 5):
        obj("tile", R.choice(TILES), (FLOOR, FLOOR), (ix * 1.6 + (iy % 2) * .5, iy * 1.6, -.16 + R.uniform(-.03, .02)), (R.uniform(-.012, .012), R.uniform(-.012, .012), R.uniform(-.02, .02)))

BLOCKS = [box(1.16, .8, .56, .07) for _ in range(3)]
def arch_hole(x, z):                    # the tall window in the back wall
    if abs(x) > 2.35 or z < 1.3: return False
    return z <= 5.6 or (abs(x) + 2.35) ** 2 + (z - 5.6) ** 2 <= 4.7 ** 2
for row in range(22):
    z = .3 + row * .58
    for i in range(-10, 11):
        x = i * 1.2 + (row % 2) * .6
        top = 8.2 + 2.6 * noise.noise(Vector((x * .35, 1.7, 0))) + (abs(x) > 6) * 1.0
        if arch_hole(x - .45, z) or arch_hole(x + .45, z) or arch_hole(x, z) or z > top: continue
        obj("blk", R.choice(BLOCKS), (STONE, STONE), (x, 6.4 + R.uniform(-.06, .06), z), (0, R.uniform(-.02, .02), R.uniform(-.03, .03)))
# window stonework
def rod(a, b, r, m, sides=8):
    a, b = Vector(a), Vector(b); d = b - a
    o = obj("rod", cyl(r, r, d.length, sides), (m,), (a + b) / 2); o.rotation_mode = "QUATERNION"; o.rotation_quaternion = d.to_track_quat("Z", "Y"); return o
for sx in (-1, 1):
    rod((sx * 2.38, 6.2, 1.2), (sx * 2.38, 6.2, 5.6), .2, STONE)
    pts = [Vector((sx * (-2.35 + 4.7 * math.cos(a)), 6.2, 5.6 + 4.7 * math.sin(a))) for a in [i / 10 * math.pi / 3 for i in range(11)]]
    for a, b in zip(pts, pts[1:]): rod(a, b, .2, STONE)
    rod((sx * .8, 6.35, 1.3), (sx * .8, 6.35, 7.4), .055, IRON)
for z in (3.2, 5.4): rod((-2.3, 6.35, z), (2.3, 6.35, z), .05, IRON)
rod((-2.6, 6.1, 1.25), (2.6, 6.1, 1.25), .22, STONE)
# the moon and a few stars outside
MOON = mat("moon", (0.1, 0.12, 0.14), 0.9, emit=(0.55, 0.8, 0.85), estr=3.4)
_t = MOON.node_tree; _n = _t.nodes.new("ShaderNodeTexNoise"); _n.inputs["Scale"].default_value = 1.4; _n.inputs["Detail"].default_value = 6
_g = _t.nodes.new("ShaderNodeNewGeometry"); _t.links.new(_g.outputs["Position"], _n.inputs["Vector"])
_r = _t.nodes.new("ShaderNodeValToRGB"); _e = _r.color_ramp.elements; _e[0].position = .35; _e[0].color = (.22, .36, .45, 1); _e[1].position = .65; _e[1].color = (.75, .92, .9, 1)
_t.links.new(_n.outputs["Fac"], _r.inputs[0]); _t.links.new(_r.outputs[0], _t.nodes["Principled BSDF"].inputs["Emission Color"])
obj("moon", ico(1.15, 4), (MOON,), (1.55, 14, 7.0))
STAR = emis("star", (0.7, 0.85, 1.0), 6); star_me = ico(.035, 1); star_me.materials.append(STAR)
for _ in range(120): obj("star", star_me, (), (R.uniform(-16, 16), R.uniform(16, 20), R.uniform(1, 18)), scale=(R.uniform(.4, 1.3),) * 3)

# broken columns
for x, y, h in ((-5.2, 3.6, 7.5), (5.2, 3.6, 5.2), (-6.6, -2.4, 3.0), (6.9, -1.0, 6.4)):
    obj("base", box(1.5, 1.5, .45, .08), (STONE, STONE), (x, y, .22))
    obj("col", cyl(.55, .5, h, 14), (STONE,), (x, y, h / 2 + .4))
    for k in range(3): obj("brk", ico(R.uniform(.28, .46), 1, .5, k + int(x), False), (STONE,), (x + R.uniform(-.2, .2), y + R.uniform(-.2, .2), h + .35 + R.uniform(-.1, .2)), (R.random(), R.random(), R.random()))
    for k in range(5): obj("rub", ico(R.uniform(.12, .34), 1, .4, k, False), (STONE,), (x + R.uniform(-1.4, 1.4), y + R.uniform(-1.4, .4), .12), (R.random() * 3, R.random() * 3, 0))

# bookcases
BOOKME = []
for i, m in enumerate(BOOKS):
    me = box(1, .62, 1, 0.0); me.materials.append(m); me.materials.append(m); BOOKME.append(me)
def bookcase(x, y, rz, w=3.0, h=6.0, tilt=0.0):
    root = empty("case", (x, y, 0)); root.rotation_euler = (0, tilt, rz)
    for sx in (-1, 1): obj("side", box(.18, .8, h, .02), (WOOD, WOOD), (sx * w / 2, 0, h / 2), parent=root)
    obj("back", box(w, .1, h), (WOOD, WOOD), (0, .42, h / 2), parent=root)
    z = .25
    while z < h - .2:
        obj("shelf", box(w, .82, .12, .02), (WOOD, WOOD), (0, 0, z), parent=root)
        if z < h - .9:
            bx = -w / 2 + .18
            while bx < w / 2 - .25:
                bw, bh = R.uniform(.1, .24), R.uniform(.55, .86)
                if R.random() < .12: bx += R.uniform(.2, .6); continue
                lean = R.uniform(-.25, .25) if R.random() < .1 else 0
                obj("bk", R.choice(BOOKME), (), (bx + bw / 2, R.uniform(-.08, .04), z + .06 + bh / 2), (0, lean, 0), (bw * .9, 1, bh), root)
                bx += bw
        z += 1.05
bookcase(-4.2, 5.2, .05, 2.6, 6.4)
bookcase(4.3, 5.3, -.04, 2.6, 4.4, .06)
bookcase(-7.6, 1.2, math.radians(58), 3.6, 6.4)
bookcase(7.7, 1.6, math.radians(-58), 3.6, 5.4, -.05)
bookcase(-9.0, -3.6, math.radians(80), 3.4, 5.4)
bookcase(9.2, -3.2, math.radians(-78), 3.4, 6.4)
for _ in range(70):                                    # fallen books and loose pages
    side = R.choice((-1, 1)); x = side * R.uniform(2.2, 8); y = R.uniform(-7, 5)
    obj("fb", R.choice(BOOKME), (), (x, y, .09), (math.pi / 2, 0, R.uniform(0, 6.3)), (R.uniform(.35, .6), R.uniform(.2, .34), R.uniform(.5, .75)))
pg = plane_xz(.42, .58); pg.materials.append(PAGE)
for _ in range(150):
    obj("pg", pg, (), (R.uniform(-8, 8), R.uniform(-9, 5), .02 + R.uniform(0, .02)), (math.pi / 2 + R.uniform(-.06, .06), 0, R.uniform(0, 6.3)))
FLOATERS = [(obj("fp", pg, (), (0, 0, 0)), R.uniform(-7, 7), R.uniform(-2, 5), R.uniform(.5, 6.5), R.random() * 6.3, R.uniform(.6, 1.4)) for _ in range(16)]

# ---------------------------------------------------------------- candles
FLAME = emis("flame", (1.0, 0.45, 0.09), 14)
flame_me = lathe([(.006, -.07), (.045, -.035), (.052, .0), (.036, .05), (.016, .11), (.002, .17)], 10); flame_me.materials.append(FLAME)
CANDLES = []
def candle(x, y, z, h=.45, power=28, lit=True):
    obj("wax", cyl(.075, .07, h, 10, False), (WAX,), (x, y, z + h / 2))
    f = obj("flame", flame_me, (), (x, y, z + h + .1), scale=(1.15,) * 3); f.visible_shadow = False
    li = None
    if lit:
        l = bpy.data.lights.new("c", "POINT"); l.color = (1.0, 0.5, 0.16); l.shadow_soft_size = .08; l.energy = power
        li = coll(bpy.data.objects.new("cl", l)); li.location = (x, y - .06, z + h + .2)
    CANDLES.append((f, li, power, R.random() * 9, Vector((x, y, z + h + .1))))
def stand(x, y, h, n=3, power=34):
    obj("foot", cyl(.34, .12, .14, 12), (IRON,), (x, y, .07))
    rod((x, y, .1), (x, y, h), .045, IRON); rod((x - .3, y, h), (x + .3, y, h), .03, IRON)
    for k, dx in enumerate((-.3, 0, .3)):
        candle(x + dx, y, h + (.16 if k == 1 else 0), .34, power, lit=(k == 1))
stand(-3.5, -.8, 2.0); stand(3.6, -.4, 2.3); stand(-4.7, 2.2, 3.0); stand(4.6, 2.4, 2.6); stand(5.0, -3.6, 1.5); stand(-2.3, 4.6, 2.1); stand(2.6, 4.7, 2.4)
candle(-3.55, -4.55, .0, .7, 30); candle(-3.75, -4.3, .0, .45, 8, False); candle(-5.6, -3.0, 0, .6, 24); candle(2.9, -4.6, 0, .4, 20)

# the lectern and the open book whose words fade
BOOK_AT = Vector((-2.35, -4.3, 1.42))
obj("lfoot", cyl(.45, .2, .18, 14), (WOOD,), (-2.35, -4.3, .09))
obj("lpost", cyl(.11, .11, 1.25, 10), (WOOD,), (-2.35, -4.3, .75))
LEC = empty("lec", BOOK_AT); LEC.rotation_euler = (math.radians(-58), 0, math.radians(-8))       # the book leans toward the reader
obj("desk", box(1.75, .09, 1.2, .025), (WOOD, WOOD), (0, .09, 0), parent=LEC)
obj("cover", box(1.66, .06, 1.1, .02), (BOOKS[0], BOOKS[0]), (0, .02, 0), parent=LEC)
obj("lip", box(1.75, .2, .07, .015), (WOOD, WOOD), (0, -.0, -.62), parent=LEC)

def page_mask(name, lines, seed):
    """red: ink; green: the order in which each word is forgotten"""
    w, h = 640, 840; r = random.Random(seed)
    ink = Image.new("L", (w, h), 0); order = Image.new("L", (w, h), 0); di = ImageDraw.Draw(ink); do = ImageDraw.Draw(order)
    y = 46
    for k, line in enumerate(lines):
        f = font("dejavu/DejaVuSerif-Bold.ttf", 56 if k == 0 else 44); x = 52
        for word in line.split():
            wl = di.textlength(word + " ", font=f)
            di.text((x, y), word, font=f, fill=255)
            do.rectangle([x - 6, y - 8, x + wl - 6, y + 62], fill=int(255 * r.uniform(.08, .92)))
            x += wl
        y += 104 if k == 0 else 74
    p = os.path.join(TEX, name); Image.merge("RGB", (ink, order, Image.new("L", (w, h), 0))).save(p)
    i = bpy.data.images.load(p); i.colorspace_settings.name = "Non-Color"; return i

def page_mat(name, img):
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; L = t.links.new; p = t.nodes["Principled BSDF"]; p.inputs["Roughness"].default_value = 0.8
    tx = t.nodes.new("ShaderNodeTexImage"); tx.image = img
    sc = t.nodes.new("ShaderNodeSeparateColor"); L(tx.outputs["Color"], sc.inputs[0])
    gone = value(t.nodes, "forgot", 0.0)
    keep = math_(t, "MULTIPLY", math_(t, "SUBTRACT", sc.outputs["Green"], gone), 9, True)       # 1 = still there
    ink = math_(t, "MULTIPLY", sc.outputs["Red"], keep, True)
    cm = t.nodes.new("ShaderNodeMix"); cm.data_type = "RGBA"; cm.inputs["A"].default_value = (0.66, 0.56, 0.36, 1); cm.inputs["B"].default_value = (0.02, 0.012, 0.008, 1); L(ink, cm.inputs["Factor"])
    L(cm.outputs["Result"], p.inputs["Base Color"])
    # ink that is just leaving glows teal for a moment
    d = math_(t, "ABSOLUTE", math_(t, "SUBTRACT", sc.outputs["Green"], gone))
    hot = math_(t, "MULTIPLY", math_(t, "SUBTRACT", 1.0, math_(t, "MULTIPLY", d, 11, True)), sc.outputs["Red"], True)
    hot = math_(t, "MULTIPLY", hot, math_(t, "GREATER_THAN", gone, 0.01))
    p.inputs["Emission Color"].default_value = (0.15, 1.0, 0.75, 1); L(math_(t, "MULTIPLY", hot, 5.0), p.inputs["Emission Strength"])
    return m

def leaf(name, m, sx):
    bm = bmesh.new(); uv = bm.loops.layers.uv.new(); n = 12; rows = []
    for j in (0, 1):
        row = []
        for i in range(n + 1):
            u = i / n
            row.append(bm.verts.new((sx * (.02 + u * .76), -.06 - .075 * math.sin(math.pi * min(1, u * 1.25)) - .0, -.52 + j * 1.04)))
        rows.append(row)
    for i in range(n):
        q = (rows[0][i], rows[0][i + 1], rows[1][i + 1], rows[1][i]); us = (i / n, (i + 1) / n, (i + 1) / n, i / n); vs = (0, 0, 1, 1)
        if sx < 0: q, us, vs = (q[1], q[0], q[3], q[2]), (us[1], us[0], us[3], us[2]), vs
        f = bm.faces.new(q)
        for l, uu, vv in zip(f.loops, us, vs): l[uv].uv = (uu if sx > 0 else 1 - uu, vv)
    obj(name, finish(bm, name, True), (m,), parent=LEC)
leaf("leafL", page_mat("pl", page_mask("pageL.png", ["Chapter 7", "Plants make their", "own food using", "light, water and", "carbon dioxide.", "This is called", "photosynthesis.", "Remember it!"], 3)), -1)
leaf("leafR", page_mat("pr", page_mask("pageR.png", ["The Cell", "Mitochondria", "release energy", "from glucose.", "7 × 8 = 56", "Water moves by", "osmosis.", "I know this."], 9)), 1)

# ---------------------------------------------------------------- mist, motes, writing, light
def mist_mat(name, col, scale, seed):
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; t.nodes.clear(); L = t.links.new
    o = t.nodes.new("ShaderNodeOutputMaterial")
    tc = t.nodes.new("ShaderNodeTexCoord"); g = t.nodes.new("ShaderNodeNewGeometry")
    mp = t.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (.34 * scale, .34 * scale, .9 * scale); L(g.outputs["Position"], mp.inputs["Vector"])
    cb = t.nodes.new("ShaderNodeCombineXYZ"); fl = value(t.nodes, "drift", 0.0); L(fl, cb.inputs["X"]); cb.inputs["Y"].default_value = seed; L(cb.outputs[0], mp.inputs["Location"])
    nz = t.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 1.0; nz.inputs["Detail"].default_value = 3; nz.inputs["Distortion"].default_value = 0.7; L(mp.outputs[0], nz.inputs["Vector"])
    sp_ = t.nodes.new("ShaderNodeSeparateXYZ"); L(tc.outputs["UV"], sp_.inputs[0])
    a = math_(t, "MULTIPLY", math_(t, "SUBTRACT", nz.outputs["Fac"], 0.42), 3.2, True)
    vfall = math_(t, "POWER", math_(t, "SUBTRACT", 1.0, sp_.outputs["Y"], True), 1.6)
    edge = math_(t, "MULTIPLY", math_(t, "MULTIPLY", sp_.outputs["X"], math_(t, "SUBTRACT", 1.0, sp_.outputs["X"])), 4.0, True)
    a = math_(t, "MULTIPLY", a, math_(t, "MULTIPLY", vfall, edge))
    a = math_(t, "MULTIPLY", a, value(t.nodes, "mist", 0.5), True)
    colm = t.nodes.new("ShaderNodeMix"); colm.data_type = "RGBA"; colm.inputs["A"].default_value = (*col, 1); colm.inputs["B"].default_value = (0.5, 0.26, 0.07, 1)
    L(value(t.nodes, "warm", 0.0), colm.inputs["Factor"])
    em = t.nodes.new("ShaderNodeEmission"); L(colm.outputs["Result"], em.inputs["Color"])
    tr = t.nodes.new("ShaderNodeBsdfTransparent")
    mx = t.nodes.new("ShaderNodeMixShader"); L(a, mx.inputs["Fac"]); L(tr.outputs[0], mx.inputs[1]); L(em.outputs[0], mx.inputs[2])
    L(mx.outputs[0], o.inputs["Surface"]); return m
for i, (y, h, sc) in enumerate(((-5.6, 1.1, 1.3), (-2.6, 1.7, 1.0), (.9, 2.6, .85), (3.0, 3.4, .7), (5.6, 4.4, .6))):
    o = obj("mist%d" % i, plane_xz(24, h), (mist_mat("mm%d" % i, (0.035, 0.32, 0.2), sc, i * 7.3),), (0, y, h / 2 - .05))
    o.visible_shadow = False; o.visible_diffuse = False; o.visible_glossy = False

MOTE_G = emis("moteg", (0.3, 1.0, 0.7), 5); MOTE_W = emis("motew", (1.0, 0.65, 0.22), 8)
def motes(n, m, r, seed):
    me = ico(r, 1); me.materials.append(m); rr = random.Random(seed)
    out_ = []
    for _ in range(n):
        o = obj("mote", me, ()); o.visible_shadow = False
        out_.append((o, [rr.random() for _ in range(6)]))
    return out_
WISPS = motes(170, MOTE_G, .016, 1); GOLD = motes(240, MOTE_W, .022, 2); PUFFS = motes(40, MOTE_G, .013, 3)

def ribbon_tex(name, text):
    f = font(ITAL, 92); w = int(f.getlength(text)) + 80; h = 150
    a = Image.new("L", (w, h), 0); d = ImageDraw.Draw(a); d.text((40, 16), text, font=f, fill=255)
    d.line([(10, 130), (w - 10, 130)], fill=110, width=3)
    halo = a.filter(ImageFilter.GaussianBlur(7)).point(lambda v: min(255, int(v * 1.1)))
    from PIL import ImageChops
    al = ImageChops.lighter(a, halo.point(lambda v: int(v * .55)))
    p = os.path.join(TEX, name); Image.merge("RGB", (al, a, al)).save(p)
    i = bpy.data.images.load(p); i.colorspace_settings.name = "Non-Color"; return i

LINES = ["Plants make food using light, water and carbon dioxide", "7 × 8 = 56   sin²x + cos²x = 1   E = mc²",
         "Mitochondria release energy from glucose", "Water moves by osmosis through a membrane",
         "I learned this yesterday and I still know it", "allele · demand · ionic bond · vector · metaphor"]
RIBBONS = []
def ribbon(k, text):
    img = ribbon_tex("r%d.png" % k, text)
    m = bpy.data.materials.new("rib%d" % k); m.use_nodes = True
    t = m.node_tree; t.nodes.clear(); L = t.links.new
    o = t.nodes.new("ShaderNodeOutputMaterial")
    tx = t.nodes.new("ShaderNodeTexImage"); tx.image = img; tx.extension = "CLIP"
    uvn = t.nodes.new("ShaderNodeTexCoord"); sp_ = t.nodes.new("ShaderNodeSeparateXYZ"); L(uvn.outputs["UV"], sp_.inputs[0]); L(uvn.outputs["UV"], tx.inputs["Vector"])
    sc = t.nodes.new("ShaderNodeSeparateColor"); L(tx.outputs["Color"], sc.inputs[0])
    head_ = value(t.nodes, "rib%d" % k, 0.0)
    shown = math_(t, "MULTIPLY", math_(t, "SUBTRACT", head_, sp_.outputs["X"]), 14, True)
    a = math_(t, "MULTIPLY", sc.outputs["Red"], shown, True)
    a = math_(t, "MULTIPLY", a, value(t.nodes, "ribfade", 1.0), True)
    cm = t.nodes.new("ShaderNodeMix"); cm.data_type = "RGBA"; cm.inputs["A"].default_value = (1.0, 0.42, 0.06, 1); cm.inputs["B"].default_value = (1.0, 0.72, 0.26, 1); L(sc.outputs["Green"], cm.inputs["Factor"])
    em = t.nodes.new("ShaderNodeEmission"); L(cm.outputs["Result"], em.inputs["Color"]); em.inputs["Strength"].default_value = 2.6
    tr = t.nodes.new("ShaderNodeBsdfTransparent")
    mx = t.nodes.new("ShaderNodeMixShader"); L(a, mx.inputs["Fac"]); L(tr.outputs[0], mx.inputs[1]); L(em.outputs[0], mx.inputs[2])
    L(mx.outputs[0], o.inputs["Surface"])
    bm = bmesh.new(); uv = bm.loops.layers.uv.new(); n = 130; turns = 1.35
    z0 = .4 + k * .52; rad = 2.25 - .16 * abs(k - 2.5); ph = k * 2.2; wdt = .34
    rows = []
    for i in range(n + 1):
        u = i / n; a_ = ph + u * turns * math.tau; z = z0 + u * .75
        rr = rad * (1 + .06 * math.sin(u * 17 + k))
        p = Vector((rr * math.cos(a_), rr * math.sin(a_), z))
        rows.append((bm.verts.new(p - Vector((0, 0, wdt / 2))), bm.verts.new(p + Vector((0, 0, wdt / 2)))))
    for i in range(n):
        f = bm.faces.new((rows[i][0], rows[i + 1][0], rows[i + 1][1], rows[i][1]))
        for l, uu, vv in zip(f.loops, (i / n, (i + 1) / n, (i + 1) / n, i / n), (0, 0, 1, 1)): l[uv].uv = (uu, vv)
    ob = obj("ribbon%d" % k, finish(bm, "rib", True), (m,)); ob.visible_shadow = False; RIBBONS.append(ob)
for k, s in enumerate(LINES): ribbon(k, s)

def light(kind, color, energy, loc, target=None, size=1.0):
    l = bpy.data.lights.new("l", kind); l.color = color; l.energy = energy
    if kind == "AREA": l.size = size
    if kind == "POINT": l.shadow_soft_size = size
    o = coll(bpy.data.objects.new("l", l)); o.location = loc
    if target is not None: o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o
moonlight = light("AREA", (0.3, 0.62, 0.95), 900, (2.2, 5.2, 7.6), (-.5, -1, 2), 2.2)
fill = light("AREA", (0.2, 0.55, 0.75), 160, (-6, -9, 6), (0, 0, 2.5), 5)
wallw = light("AREA", (0.1, 0.5, 0.45), 160, (0, 2.0, 8.5), (0, 6.4, 3), 4)
inner = light("POINT", (0.15, 1.0, 0.7), 0, (0, -.2, 2.6), size=.6)
rimL = light("AREA", (0.2, 1.0, 0.75), 0, (-4.5, 2.6, 4.5), (0, 0, 3.4), 1.5)
rimR = light("AREA", (0.35, 0.55, 1.0), 0, (4.5, 2.4, 5.0), (0, 0, 3.4), 1.5)
keyk = light("AREA", (0.6, 0.85, 0.95), 0, (2.6, -6.5, 6.4), (0, 0, 3.6), 1.8)
warmtop = light("AREA", (1.0, 0.64, 0.26), 0, (0, -1.2, 10.5), (0, 0, 2.5), 2.5)
desk_l = light("POINT", (1.0, 0.56, 0.2), 0, (-3.2, -5.3, 2.35), size=.15)

# soft shaft of warm light for the end
def shaft_mat():
    m = bpy.data.materials.new("shaft"); m.use_nodes = True
    t = m.node_tree; t.nodes.clear(); L = t.links.new
    o = t.nodes.new("ShaderNodeOutputMaterial"); tc = t.nodes.new("ShaderNodeTexCoord"); sp_ = t.nodes.new("ShaderNodeSeparateXYZ"); L(tc.outputs["UV"], sp_.inputs[0])
    x = sp_.outputs["X"]
    edge = math_(t, "POWER", math_(t, "MULTIPLY", math_(t, "MULTIPLY", x, math_(t, "SUBTRACT", 1.0, x)), 4.0, True), 2.0)
    a = math_(t, "MULTIPLY", math_(t, "MULTIPLY", edge, sp_.outputs["Y"]), value(t.nodes, "shaft", 0.0), True)
    em = t.nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (1.0, 0.66, 0.24, 1); em.inputs["Strength"].default_value = 1.6
    tr = t.nodes.new("ShaderNodeBsdfTransparent")
    mx = t.nodes.new("ShaderNodeMixShader"); L(a, mx.inputs["Fac"]); L(tr.outputs[0], mx.inputs[1]); L(em.outputs[0], mx.inputs[2]); L(mx.outputs[0], o.inputs["Surface"]); return m
SHAFT = obj("shaft", plane_xz(5.4, 11), (shaft_mat(),), (0, 1.5, 5.4)); SHAFT.visible_shadow = False

def ring_mat(key, col):
    m = bpy.data.materials.new(key); m.use_nodes = True
    t = m.node_tree; t.nodes.clear(); L = t.links.new
    o = t.nodes.new("ShaderNodeOutputMaterial"); em = t.nodes.new("ShaderNodeEmission"); tr = t.nodes.new("ShaderNodeBsdfTransparent")
    em.inputs["Color"].default_value = (*col, 1); em.inputs["Strength"].default_value = 4.5
    mx = t.nodes.new("ShaderNodeMixShader"); L(value(t.nodes, key, 0.0), mx.inputs["Fac"]); L(tr.outputs[0], mx.inputs[1]); L(em.outputs[0], mx.inputs[2]); L(mx.outputs[0], o.inputs["Surface"]); return m
RINGS = []                                   # (object, key, delay, biggest radius, upright)
for k, (delay, big, upright, col) in enumerate(((0.0, 13, False, (.3, 1.0, .75)), (.11, 10, False, (.3, 1.0, .75)), (0.0, 9, True, (.35, 1.0, .8)), (.13, 6.5, True, (.2, .6, 1.0)))):
    for side, c2 in (("in", col), ("out", (1.0, .66, .2))):
        key = "ring%s%d" % (side, k)
        o = obj(key, torus(1.0, .016, 96, 6), (ring_mat(key, c2),), rot=(math.pi / 2, 0, 0) if upright else (0, 0, 0))
        o.visible_shadow = False; o.hide_render = True; RINGS.append((o, side, key, delay, big, upright))
burst_me = [box(.3, .03, .42, .0) for _ in range(3)]
for me, m in zip(burst_me, (CARD_TEX[0], CARD_TEX[3], PAGE)): me.materials.append(m); me.materials.append(m)
BURST = []
for n in range(90):
    o = obj("burst", burst_me[n % 3], ()); o.visible_shadow = False; o.hide_render = True
    BURST.append((o, [R.random() for _ in range(6)]))
STRIKE, SOLID_AT = 9.15, 3.75

cam = bpy.data.cameras.new("cam"); CAM = coll(bpy.data.objects.new("cam", cam)); S.camera = CAM
def look(pos, target, lens, fstop=None, shake=0.0, t=0.0, roll=0.0):
    pos, target = Vector(pos), Vector(target)
    j = Vector((noise.noise((t * 13, 0, 0)), 0, noise.noise((0, t * 13, 5)))) * shake
    pos += j; target += j * .5
    CAM.location = pos
    q = (target - pos).to_track_quat("-Z", "Y")
    CAM.rotation_mode = "QUATERNION"; CAM.rotation_quaternion = q @ Euler((0, 0, roll)).to_quaternion()
    cam.lens = lens
    cam.dof.use_dof = fstop is not None
    if fstop is not None: cam.dof.aperture_fstop = fstop; cam.dof.focus_distance = (target - CAM.location).length

# ---------------------------------------------------------------- animation
OUT_ORDER = [4, 7, 0, 5, 1, 6, 2, 3, 9, 8, 10]      # which lit candle-group goes out when
GROUPS = []                                          # candle indices that go out together
_i = 0
while _i < len(CANDLES):
    if _i < 21: GROUPS.append([_i, _i + 1, _i + 2]); _i += 3
    else:
        GROUPS.append([_i]); _i += 1
# rise times for the armour: (start, end, depth it starts from, twist)
RISE = {"tassets": (4.15, 5.05, 4.6, .9), "chest": (4.45, 5.55, 7.6, -.7), "shL": (4.95, 5.95, 9.4, 1.4), "shR": (5.1, 6.1, 9.4, -1.4),
        "shield": (5.2, 6.25, 7.6, 2.2), "sword": (5.35, 6.35, 7.4, -.6), "head": (5.55, 6.55, 10.8, 1.8)}
SW_REST = (Vector(SW_AT), Vector((0, .42, 0)))

def sword_pose(loc, rot):
    SWORD.location = loc; SWORD.rotation_euler = rot

def set_scene(f):
    t = f / FPS
    entrance = f < NIN
    u = t - ENT

    # ---- the candles: out one by one, and later alight again
    for gi, idx in enumerate(GROUPS):
        order = OUT_ORDER[gi % len(OUT_ORDER)]
        if entrance:
            goes = 2.45 + order * .145
            k = 1 - smooth(goes, goes + .1, t)
        else:
            back = 5.45 + order * .15
            k = smooth(back, back + .16, u)
        for i in idx:
            fl, li, power, ph, pos = CANDLES[i]
            flick = 1 + .16 * noise.noise((t * 5.5, ph, 0))
            fl.scale = (1.15 * k, 1.15 * k, 1.15 * k * (1 + .28 * noise.noise((t * 8, ph, 3))))
            fl.hide_render = k < .02
            if li: li.data.energy = power * k * flick * (1.0 if entrance else 1.15)
    # little green puffs where a candle has just gone out
    for n, (o, r) in enumerate(PUFFS):
        gi = n % len(GROUPS); c = CANDLES[GROUPS[gi][0]][4]
        a = t - (2.45 + OUT_ORDER[gi % len(OUT_ORDER)] * .145)
        o.hide_render = not (entrance and 0 < a < 1.1)
        o.location = c + Vector(((r[0] - .5) * .4 * a, (r[1] - .5) * .3 * a, .1 + a * (.3 + r[2] * .5)))
        o.scale = (max(.05, 1 - a),) * 3

    gold_k = 0.0 if entrance else smooth(3.4, 6.6, u)
    warm = 0.0 if entrance else smooth(5.0, 7.2, u)
    setv("warm", warm)
    setv("drift", t * .22); setv("flow", -t * .55)
    mist = (lerp(.18, .95, smooth(2.3, 4.6, t))) if entrance else lerp(.7, .25, smooth(2.0, 6, u))
    setv("mist", mist)
    setv("forgot", smooth(.45, 2.15, t) * 1.05 if entrance else 1.05)

    for o, x, y, z, ph, sp_ in FLOATERS:
        o.location = (x + math.sin(t * .5 * sp_ + ph) * .5, y, z + math.sin(t * .7 * sp_ + ph * 2) * .3)
        o.rotation_euler = (math.sin(t * sp_ + ph) * .8, math.sin(t * .6 + ph) * .7, ph + t * .25 * sp_)

    # ---- the knight
    breathe = math.sin(t * 1.9) * .07
    KNIGHT.location = (0, 0, 2.9 + math.sin(t * 1.5) * .06); KNIGHT.scale = (KSC,) * 3; KNIGHT.rotation_euler = (0, 0, 0)
    for name, (g, rest) in PIECES.items():
        g.location = rest + Vector((0, 0, math.sin(t * 1.6 + len(name)) * .05)); g.rotation_euler = (0, 0, 0); g.scale = (1, 1, 1)
    HEAD.location = PIECES["head"][1] + Vector((0, 0, breathe))
    sword_pose(PIECES["sword"][1] + Vector((0, 0, math.sin(t * 1.6 + 2) * .12)), SW_REST[1])
    SHIELD.rotation_euler = (0, -.08, .35)
    spirit = 1.0; solid = 0.0; solved = 0.0; gone = 0.0; eye = 34.0

    visible = True
    BELT.scale.y = .5 if t < 5.54 else .7          # kept inside the chest card while the two rise past each other
    if entrance:
        visible = t >= 4.1
        for name, (a, b, depth, twist) in RISE.items():
            g, rest = PIECES[name]
            k = smooth(a, b, t)
            # it rises slowly out of the floor mist and turns into place, as if lifted by nobody
            g.location = g.location + Vector((0, 0, -depth * (1 - k) ** 1.6 + math.sin(math.pi * smooth(b - .25, b + .3, t)) * .18))
            if name == "head": g.location.y += 3.0 * smooth(.15, .9, depth * (1 - k) ** 1.6)      # comes up behind the breastplate
            g.rotation_euler = (g.rotation_euler.x + (1 - k) * twist * .2, g.rotation_euler.y + (1 - k) * twist * .25, g.rotation_euler.z + (1 - k) * twist)
        HEAD.rotation_euler.x += .2 * (1 - smooth(7.05, 7.5, t))            # head bowed until the visor lights
        spirit = smooth(5.0, 6.8, t)
        eye = 0.0 if t < 7.1 else 34 + 90 * math.exp(-(t - 7.1) * 5)
        # the draw: from low behind him, up over his head, a held breath, then the blow at the lens
        if t >= 6.35:
            low = (Vector((3.0, -.9, -1.6)), Vector((0, 2.55, 0)))
            high = (Vector((3.9, -1.9, 1.0)), Vector((0, .05, 0)))
            wind = (Vector((3.6, -.2, 1.9)), Vector((-.75, .28, 0)))
            blow = (Vector((3.5, -2.6, .1)), Vector((1.3, .8, 0)))
            k0 = smooth(6.35, 7.2, t); k1 = smooth(7.75, 8.35, t); k2 = smooth(8.45, 9.05, t); k3 = smooth(STRIKE - .04, STRIKE + .14, t); k4 = smooth(9.65, 9.8, t)
            loc, rot = SWORD.location.copy(), Vector(SWORD.rotation_euler)
            for (pl, pr), k in ((low, k0), (high, k1), (wind, k2), (blow, k3), (SW_REST, k4)):
                loc = loc.lerp(pl, k); rot = rot.lerp(pr, k)
            sword_pose(loc, rot)
        back = smooth(8.45, 9.05, t) * (1 - smooth(STRIKE - .03, STRIKE + .1, t))
        lunge = smooth(STRIKE - .03, STRIKE + .17, t) * (1 - smooth(9.7, 9.8, t))
        KNIGHT.location.y += .9 * back - 3.0 * lunge; KNIGHT.location.z -= .15 * back
        KNIGHT.rotation_euler.x = -.14 * back + .1 * lunge
        KNIGHT.scale = (KSC * (1 + .12 * lunge),) * 3
        HEAD.location.y -= .45 * lunge; HEAD.rotation_euler.x += -.1 * back + .1 * lunge
        SHIELD.location = SHIELD.location.lerp(Vector((-5.6, -.2, .4)), lunge)
        SHIELD.rotation_euler = (0, -.08 - .35 * lunge, .35 + .35 * lunge)
        eye = eye + 26 * lunge
    else:
        hit = math.exp(-max(0, u - .35) * 3.5) * (u > .35) + math.exp(-max(0, u - 1.0) * 4) * (u > 1.0)
        KNIGHT.location.x += .14 * hit * math.sin(u * 38); KNIGHT.location.y += .5 * hit
        KNIGHT.rotation_euler = (-.1 * hit, .05 * hit * math.sin(u * 21), 0)
        droop = smooth(.4, 1.5, u) * (1 - smooth(3.6, 4.1, u))
        HEAD.rotation_euler = (.3 * droop, 0, 0)
        KNIGHT.location.z -= .25 * droop
        sword_pose(SWORD.location.lerp(Vector((4.1, -1.6, -1.6)), droop), Vector((0, .42, 0)).lerp(Vector((0, 1.9, 0)), droop))
        eye = 34 * (1 - .75 * droop * (0.6 + .4 * (noise.noise((u * 9, 1, 2)) > 0)))
        solid = smooth(3.6, 4.05, u) * (1 - .35 * smooth(6.0, 7.0, u))
        solved = 1.0 if u >= 3.75 else 0.0
        # the salute
        sal = smooth(4.15, 4.85, u)
        if sal > 0:
            sword_pose(SWORD.location.lerp(Vector((1.75, -2.5, -.15)), sal), Vector(SWORD.rotation_euler).lerp(Vector((0, .02, 0)), sal))
            SHIELD.location = SHIELD.location.lerp(Vector((-3.6, -1.1, -1.4)), sal)
        nod = math.sin(math.pi * smooth(4.75, 5.6, u))
        HEAD.rotation_euler.x += .24 * nod
        rise = smooth(5.55, 7.75, u)
        KNIGHT.location.z += 2.3 * rise ** 1.4
        gone = smooth(6.0, 7.55, u) * 1.02
        visible = u < 7.6
    setv("spirit", spirit); setv("solid", solid); setv("solved", solved); setv("gone", gone)
    for name, (g, rest) in PIECES.items():
        for o in g.children: o.hide_render = not visible
    for o, _ in CLOAKS: o.hide_render = not visible or spirit < .02
    for o in EYES: o.hide_render = not visible or eye <= 0
    EYE.node_tree.nodes["Emission"].inputs["Strength"].default_value = max(0, eye) * .07

    for o, base in CLOAKS:
        co = []
        for v in base:
            k = clamp((1.2 - v.z) / 6) ** 1.3
            ph = t * 2.6 + v.z * 1.7 + v.x * .35
            co += (v.x + math.sin(ph) * .42 * k, v.y + math.cos(ph * 1.1) * .3 * k, v.z + (math.sin(math.atan2(v.y, v.x) * 7 + t * 2) * .35 if v.z < -4.4 else 0))
        o.data.vertices.foreach_set("co", co); o.data.update()

    if entrance:
        there = smooth(4.4, 6.6, t)
        inner.data.energy = 150 * there
        rimL.data.energy = 330 * there; rimR.data.energy = 300 * there
        keyk.data.energy = 190 * smooth(7.0, 7.6, t)
        warmtop.data.energy = 0
        fill.data.energy = lerp(150, 80, smooth(2.4, 4.2, t)) + 70 * smooth(7.1, 7.6, t)
        setv("shaft", 0.0); SHAFT.hide_render = True
        desk_l.data.energy = 46 * (1 - smooth(2.3, 2.6, t))
        hush = smooth(8.4, 9.0, t) * (1 - smooth(STRIKE - .02, STRIKE + .02, t))
        punch = math.exp(-(t - STRIKE) * 3.0) if t >= STRIKE else 0.0
        fill.data.energy *= 1 - .6 * hush; keyk.data.energy *= 1 - .45 * hush
        rimL.data.energy *= 1 + 2.2 * punch; rimR.data.energy *= 1 + 2.2 * punch; inner.data.energy *= 1 + 1.6 * punch
        inner.data.color = (.15, 1.0, .7)
        inner.location = (0, -.2 + KNIGHT.location.y, 2.6)          # stays inside him when he moves
        keyk.location = (2.6, -6.5 - 2.6 * smooth(STRIKE, STRIKE + .15, t) * (1 - smooth(9.7, 9.8, t)), 6.4)
    else:
        inner.location = (0, -.2, 2.6)
        inner.data.energy = 150 * (1 - smooth(6.2, 7.4, u)); inner.data.color = tuple(vl((.15, 1, .7), (1.0, .6, .2), smooth(3.6, 4.2, u)))
        rimL.data.energy = 300 * (1 - .5 * warm); rimR.data.energy = 280
        keyk.data.energy = 170 + 100 * solid
        keyk.data.color = tuple(vl((.6, .85, .95), (1.0, .78, .5), solid))
        warmtop.data.energy = 1500 * smooth(4.9, 6.6, u) + 500 * math.exp(-max(0, u - 3.75) * 4) * (u >= 3.75)
        fill.data.energy = 130 + 120 * warm
        fill.data.color = tuple(vl((.2, .55, .75), (1.0, .66, .36), warm))
        sh = smooth(4.9, 6.4, u) * .34
        setv("shaft", sh); SHAFT.hide_render = sh < .005
        desk_l.data.energy = 46 * smooth(6.8, 7.1, u)

    # green wisps: drifting from the floor, gathering where the armour forms
    gather = smooth(3.4, 5.4, t) * (1 - smooth(6.6, 7.6, t)) if entrance else 0
    for n, (o, r) in enumerate(WISPS):
        life = (t * (.12 + r[0] * .12) + r[1]) % 1
        p = Vector(((r[2] - .5) * 13, (r[3] - .5) * 9 - .5, life * (1.4 + r[4] * 3.5)))
        if n < 110 and gather > 0:
            a = r[2] * math.tau + t * (1.4 + r[4])
            rad = 1.0 + r[3] * 1.9 - life * .6
            p = p.lerp(Vector((rad * math.cos(a), rad * math.sin(a) * .7, life * 5.2)), gather)
        o.location = p
        o.scale = (math.sin(math.pi * life) * (.5 + r[5]) * (1 - warm),) * 3
        o.hide_render = (entrance and t < 2.4) or warm > .97
    # golden motes of memory
    for n, (o, r) in enumerate(GOLD):
        a = r[0] * math.tau + u * (.7 + r[1])
        start = 1.5 + r[2] * 4.8
        age = u - start
        o.hide_render = entrance or age < 0
        rad = 2.6 - 1.6 * smooth(0, 1.6, age) + r[3] * .8 + smooth(5.8, 8, u) * r[4] * 2.2
        z = .2 + r[5] * 4.6 + max(0, age) * (.25 + r[1] * .5) + smooth(5.6, 8, u) * 2.2 * r[2]
        o.location = (rad * math.cos(a), rad * math.sin(a), z)
        o.scale = (smooth(0, .3, age) * (.4 + r[3]),) * 3
        if not entrance and 3.4 < u < 5.9 and o.location.y < -.4 and abs(o.location.x) < 1.6 and 3.2 < o.location.z < 6.2:
            o.hide_render = True

    # shockwaves
    for o, side, key, delay, big, upright in RINGS:
        a = (t - STRIKE - delay) if side == "in" else (u - SOLID_AT - delay)
        on = (side == "in") == entrance and 0 <= a < .85
        o.hide_render = not on
        if on:
            r_ = .8 + big * (1 - math.exp(-a * 3.6)) * (1 if side == "in" else .75)
            o.scale = (r_, r_, r_)
            o.location = (0, 1.0, 3.5) if upright else (0, -2.4 if side == "in" else -.6, .22)
            setv(key, max(0.0, 1 - a / .85) ** 1.3)
    for o, r in BURST:
        a = t - STRIKE - r[5] * .08
        o.hide_render = not (entrance and 0 <= a < 1.3)
        if not o.hide_render:
            ang = r[0] * math.tau; d_ = 2.0 + (4 + 7 * r[1]) * (1 - math.exp(-a * 2.6))
            o.location = (d_ * math.cos(ang), .6 + r[2] * 2.6, 3.4 + d_ * .62 * math.sin(ang) - a * a * .8)
            o.rotation_euler = (a * 7 * r[3], a * 5 * r[4], ang)
            o.scale = (1 - smooth(.8, 1.3, a),) * 3

    # the lines of writing that bring it all back
    fade = 1 - smooth(3.4, 3.85, u)
    setv("ribfade", max(0.0, fade))
    for k, ob in enumerate(RIBBONS):
        a = 1.45 + k * .22
        setv("rib%d" % k, 0.0 if entrance else smooth(a, a + 1.25, u) * 1.1)
        ob.hide_render = entrance or u < a or fade <= 0
        tight = 1 - .42 * smooth(3.15, 3.8, u)
        ob.scale = (tight, tight, 1)
        ob.rotation_euler = (0, 0, -(u - a) * (.75 + k * .05))
        ob.location = (0, 0, .2 * smooth(3.3, 3.85, u))

    # ---- camera
    sh = lambda at_, amt=.1, fall=6: amt * math.exp(-(t - at_) * fall) if t >= at_ else 0
    if entrance:
        if t < 2.3:                                   # the book forgets
            k = smooth(0, 2.3, t)
            front = LEC.matrix_basis.to_3x3() @ Vector((0, -1, 0))
            tgt = BOOK_AT + Vector((0, 0, .05))
            look(tgt + front * lerp(4.5, 3.85, k) + Vector((lerp(.55, .15, k), 0, lerp(.1, .0, k))), tgt, 50, 0.7, roll=lerp(-.05, .0, k), t=t)
        elif t < 4.15:                                # wide: the candles die
            k = smooth(2.3, 4.15, t)
            look(vl((3.0, -16.5, 5.2), (1.2, -14.5, 3.9), k), vl((0, 0, 3.4), (0, 0, 3.0), k), 29, t=t)
        elif t < 6.6:                                 # low: armour rising out of the mist
            k = smooth(4.15, 6.6, t)
            look(vl((4.8, -9.4, .65), (2.4, -10.4, 1.15), k), vl((0, 0, 2.2), (0, 0, 3.4), k) + Vector((0, 0, .75 * smooth(5.4, 6.1, t))), 34, 1.6, t=t)
        elif t < 7.75:                                # the quiet beat: the empty visor, then light
            k = smooth(6.6, 7.75, t)
            look(vl((1.1, -7.6, 4.3), (.5, -6.0, 4.4), k), (0, -.3, 4.72), 58, 0.9, sh(7.1, .08), t, roll=lerp(.04, 0, k))
        elif t < STRIKE - .05:                        # he raises the faded blade and holds it
            k = smooth(7.75, 9.1, t)
            look(vl((3.4, -9.6, 1.3), (2.0, -11.0, .9), k), vl((.7, 0, 4.0), (.3, .3, 4.3), k), 31, None, 0, t, roll=-.04)
        elif t < 9.75:                                # the blow: he fills the lens
            k = smooth(STRIKE - .05, STRIKE + .3, t)
            a = t - STRIKE
            look(vl((.9, -12.6, 2.5), (.25, -9.7, 2.7), k), vl((.2, -1.4, 4.35), (.25, -3.1, 4.75), k), 27, None,
                 .5 * math.exp(-max(0, a) * 4.5), t, roll=.07 * math.exp(-max(0, a) * 3) * math.sin(a * 26))
        else:                                         # hero shot under the title
            k = smooth(9.75, 11.0, t)
            look(vl((-.6, -12.2, 1.9), (0, -13.6, 2.4), k), vl((0, 0, 3.4), (0, 0, 3.3), k), 30, t=t)
    else:
        if u < 1.5:                                   # he falters
            k = smooth(0, 1.5, u)
            look(vl((2.8, -12.4, 3.2), (1.8, -11.4, 2.9), k), (0, 0, 3.55), 31, 2.0, sh(ENT + .35, .2) + sh(ENT + 1.0, .16), t, roll=.03)
        elif u < 3.6:                                 # the memories circle in: the camera circles the other way
            k = smooth(1.5, 3.6, u)
            a = lerp(-.55, .3, k); d = lerp(13.2, 11.4, k)
            look((d * math.sin(a), -d * math.cos(a), lerp(2.0, 3.8, k)), (0, 0, lerp(3.1, 3.7, k)), 31, t=t)
        elif u < 5.5:                                 # solid for a moment: the salute
            k = smooth(3.6, 5.5, u)
            push = smooth(3.7, 4.0, u)                  # in at him as he turns solid
            look(vl((-2.6, -12.6, 2.4), (-1.5, -9.9, 2.8), push).lerp(Vector((-.9, -9.4, 3.3)), smooth(4.3, 5.5, u)), vl((.15, 0, 4.4), (.15, 0, 4.55), k), 34, 1.4, sh(ENT + 3.75, .3, 5), t)
        else:                                         # into the warm light
            k = smooth(5.5, 7.75, u)
            look(vl((0, -12.5, 2.2), (0, -17.0, 4.0), k), vl((0, 0, 4.0), (0, 0, 4.3), k), 30, t=t)

def render(f, path=None, pct=100, samples=6):
    set_scene(f)
    S.render.resolution_percentage = pct; C.samples = samples
    S.render.filepath = path or os.path.join(OUT, "%04d.png" % f)
    bpy.ops.render.render(write_still=True)

if __name__ == "__main__":
    mode = sys.argv[1]
    if mode == "stills":
        for f in map(int, sys.argv[2:]):
            render(f, os.path.join(HERE, "raw", "still_%04d.png" % f), 75, 8)
    else:
        if len(sys.argv) > 4: S.render.threads_mode = "FIXED"; S.render.threads = int(sys.argv[4])
        for f in range(int(sys.argv[2]), min(int(sys.argv[3]), NIN + NOUT)):
            if not os.path.exists(os.path.join(OUT, "%04d.png" % f)):
                render(f, os.path.join(OUT, "tmp_%04d.png" % f))
                os.replace(os.path.join(OUT, "tmp_%04d.png" % f), os.path.join(OUT, "%04d.png" % f))
