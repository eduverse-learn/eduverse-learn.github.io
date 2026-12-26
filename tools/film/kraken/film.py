"""The Careless Kraken: entrance and defeat film. Original art, built by code, rendered with Cycles.
   python film.py stills 40 200 ...   |   python film.py render 0 444 [step offset]"""
import bpy, bmesh, math, os, random, sys
import numpy as np
from mathutils import Vector, Matrix, Euler, Quaternion, noise
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "raw"); TEX = os.path.join(HERE, "tex")
os.makedirs(OUT, exist_ok=True); os.makedirs(TEX, exist_ok=True)
FPS = 24
ENT, DEF = 10.5, 8.0
ENTF, TOTAL = int(ENT * FPS), int((ENT + DEF) * FPS)
W, H = 1024, 428
FONT = "/usr/share/fonts/truetype/dejavu/"
def font(name, size): return ImageFont.truetype(FONT + name, size)
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def smooth(a, b, x):
    u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u)
def lerp(a, b, u): return a + (b - a) * u
def vl(a, b, u): return Vector(a).lerp(Vector(b), u)
def lin(c):
    """web colour -> linear"""
    return tuple(((v / 255) / 12.92 if v / 255 <= .04045 else (((v / 255) + .055) / 1.055) ** 2.4) for v in ((c >> 16) & 255, (c >> 8) & 255, c & 255))

# ---------------------------------------------------------------- scene
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
S.render.engine = "CYCLES"; C = S.cycles
C.device = "CPU"; C.samples = 5; C.use_adaptive_sampling = True; C.adaptive_threshold = 0.2; C.adaptive_min_samples = 1; C.use_light_tree = False
C.use_denoising = True; C.max_bounces = 2; C.diffuse_bounces = 1; C.glossy_bounces = 1; C.transmission_bounces = 2
C.transparent_max_bounces = 16; C.caustics_reflective = False; C.caustics_refractive = False; C.sample_clamp_indirect = 4.0
S.render.resolution_x, S.render.resolution_y = W, H
S.render.use_persistent_data = True
S.render.image_settings.file_format = "PNG"
S.view_settings.view_transform = "AgX"; S.view_settings.look = "AgX - Medium High Contrast"

# ---------------------------------------------------------------- the water (world)
world = bpy.data.worlds.new("w"); S.world = world; world.use_nodes = True
nt = world.node_tree; nt.nodes.clear()
def N(tree, kind, **kw):
    n = tree.nodes.new(kind)
    for k, v in kw.items(): setattr(n, k, v)
    return n
def math_(tree, op, a, b=None):
    n = N(tree, "ShaderNodeMath", operation=op)
    for i, v in enumerate((a, b)):
        if v is None: continue
        if isinstance(v, (int, float)): n.inputs[i].default_value = v
        else: tree.links.new(v, n.inputs[i])
    return n.outputs[0]
def mixc(tree, fac, a, b, blend="MIX"):
    n = N(tree, "ShaderNodeMix", data_type="RGBA", blend_type=blend)
    for name, v in (("Factor", fac), ("A", a), ("B", b)):
        sock = [s for s in n.inputs if s.name == name and (s.type == "RGBA" or (name == "Factor" and s.type == "VALUE"))][0]
        if isinstance(v, (int, float)): sock.default_value = v
        elif isinstance(v, tuple): sock.default_value = (*v, 1)
        else: tree.links.new(v, sock)
    return [s for s in n.outputs if s.type == "RGBA"][0]
def rgb(tree, c):
    n = N(tree, "ShaderNodeRGB"); n.outputs[0].default_value = (*c, 1); return n
def val(tree, v):
    n = N(tree, "ShaderNodeValue"); n.outputs[0].default_value = v; return n

W_LOW = rgb(nt, (0.004, 0.012, 0.035)); W_TOP = rgb(nt, (0.01, 0.07, 0.14)); W_SUNC = rgb(nt, (0.3, 0.8, 1.0))
W_RIP = val(nt, 0.3); W_SUN = val(nt, 0.0); W_PHASE = val(nt, 0.0)
tc = N(nt, "ShaderNodeTexCoord"); sep = N(nt, "ShaderNodeSeparateXYZ"); nt.links.new(tc.outputs["Generated"], sep.inputs[0])
up = math_(nt, "MAXIMUM", sep.outputs["Z"], 0.0)
W_STEEP = val(nt, 1.5)
base = mixc(nt, math_(nt, "MINIMUM", math_(nt, "MULTIPLY", up, W_STEEP.outputs[0]), 1.0), W_LOW.outputs[0], W_TOP.outputs[0])
mp = N(nt, "ShaderNodeMapping"); nt.links.new(tc.outputs["Generated"], mp.inputs["Vector"]); mp.inputs["Scale"].default_value = (1, 1, .35)
cz = N(nt, "ShaderNodeCombineXYZ"); nt.links.new(W_PHASE.outputs[0], cz.inputs["X"]); nt.links.new(cz.outputs[0], mp.inputs["Location"])
vo = N(nt, "ShaderNodeTexNoise"); vo.inputs["Scale"].default_value = 7; vo.inputs["Detail"].default_value = 2; vo.inputs["Distortion"].default_value = 1.5
nt.links.new(mp.outputs[0], vo.inputs["Vector"])
rip = math_(nt, "POWER", math_(nt, "MAXIMUM", math_(nt, "SUBTRACT", 1.0, math_(nt, "MULTIPLY", math_(nt, "ABSOLUTE", math_(nt, "SUBTRACT", vo.outputs["Fac"], 0.5)), 9.0)), 0.0), 2.0)
rip = math_(nt, "MULTIPLY", math_(nt, "MULTIPLY", rip, math_(nt, "POWER", up, 1.6)), W_RIP.outputs[0])
base = mixc(nt, rip, base, W_SUNC.outputs[0], "ADD")
dt = N(nt, "ShaderNodeVectorMath", operation="DOT_PRODUCT"); nt.links.new(tc.outputs["Generated"], dt.inputs[0])
SUNDIR = dt.inputs[1]; SUNDIR.default_value = Vector((0, .5, .85)).normalized()
d0 = math_(nt, "MAXIMUM", dt.outputs["Value"], 0.0)
sun = math_(nt, "ADD", math_(nt, "MULTIPLY", math_(nt, "POWER", d0, 900.0), 12.0), math_(nt, "ADD", math_(nt, "MULTIPLY", math_(nt, "POWER", d0, 40.0), 0.9), math_(nt, "MULTIPLY", math_(nt, "POWER", d0, 6.0), 0.18)))
base = mixc(nt, math_(nt, "MULTIPLY", sun, W_SUN.outputs[0]), base, W_SUNC.outputs[0], "ADD")
# clamp of the mix factor is off so the sun can be bright
for n in nt.nodes:
    if n.bl_idname == "ShaderNodeMix": n.clamp_factor = False
bg = N(nt, "ShaderNodeBackground"); out = N(nt, "ShaderNodeOutputWorld")
nt.links.new(base, bg.inputs["Color"]); nt.links.new(bg.outputs[0], out.inputs[0])

# ---------------------------------------------------------------- materials, all seen through water
FOG = bpy.data.node_groups.new("fog", "ShaderNodeTree")
FOG.interface.new_socket("Shader", in_out="INPUT", socket_type="NodeSocketShader")
FOG.interface.new_socket("Shader", in_out="OUTPUT", socket_type="NodeSocketShader")
gi = N(FOG, "NodeGroupInput"); go = N(FOG, "NodeGroupOutput")
F_COL = rgb(FOG, (0.004, 0.02, 0.05)); F_DEN = val(FOG, 0.018)
cam = N(FOG, "ShaderNodeCameraData"); lp = N(FOG, "ShaderNodeLightPath")
fd = math_(FOG, "MAXIMUM", math_(FOG, "SUBTRACT", cam.outputs["View Distance"], 8.0), 0.0)
fk = math_(FOG, "SUBTRACT", 1.0, math_(FOG, "POWER", 2.718, math_(FOG, "MULTIPLY", math_(FOG, "MULTIPLY", fd, F_DEN.outputs[0]), -1.0)))
fk = math_(FOG, "MULTIPLY", fk, lp.outputs["Is Camera Ray"])
fe = N(FOG, "ShaderNodeEmission"); FOG.links.new(F_COL.outputs[0], fe.inputs["Color"])
ms = N(FOG, "ShaderNodeMixShader"); FOG.links.new(fk, ms.inputs[0]); FOG.links.new(gi.outputs[0], ms.inputs[1]); FOG.links.new(fe.outputs[0], ms.inputs[2])
FOG.links.new(ms.outputs[0], go.inputs[0])

def fogged(m, shader_out):
    t = m.node_tree; g = N(t, "ShaderNodeGroup"); g.node_tree = FOG
    o = t.nodes.get("Material Output") or N(t, "ShaderNodeOutputMaterial")
    t.links.new(shader_out, g.inputs[0]); t.links.new(g.outputs[0], o.inputs["Surface"])

CAUS = []
def mat(name, color, rough=0.4, emit=None, estr=0.0, coat=0.0, metal=0.0, image=None, bump=0.0, bscale=3.0, caustic=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; p = t.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*color, 1); p.inputs["Roughness"].default_value = rough
    p.inputs["Coat Weight"].default_value = coat; p.inputs["Coat Roughness"].default_value = 0.1; p.inputs["Metallic"].default_value = metal
    if emit: p.inputs["Emission Color"].default_value = (*emit, 1); p.inputs["Emission Strength"].default_value = estr
    tx = None
    if image:
        tx = N(t, "ShaderNodeTexImage"); tx.image = bpy.data.images.load(image)
        t.links.new(tx.outputs["Color"], p.inputs["Base Color"]); t.links.new(tx.outputs["Color"], p.inputs["Emission Color"]); p.inputs["Emission Strength"].default_value = estr
    if bump:
        n = N(t, "ShaderNodeTexNoise"); n.inputs["Scale"].default_value = bscale; n.inputs["Detail"].default_value = 4
        tcx = N(t, "ShaderNodeTexCoord")
        b = N(t, "ShaderNodeBump"); b.inputs["Strength"].default_value = bump; b.inputs["Distance"].default_value = 0.25
        t.links.new(tcx.outputs["Object"], n.inputs["Vector"]); t.links.new(n.outputs["Fac"], b.inputs["Height"]); t.links.new(b.outputs[0], p.inputs["Normal"])
    if caustic:
        geo = N(t, "ShaderNodeNewGeometry"); mpp = N(t, "ShaderNodeMapping"); t.links.new(geo.outputs["Position"], mpp.inputs["Vector"])
        mpp.inputs["Scale"].default_value = (1, 1, 0)
        v = N(t, "ShaderNodeTexVoronoi", feature="DISTANCE_TO_EDGE"); v.inputs["Scale"].default_value = 0.55; t.links.new(mpp.outputs[0], v.inputs["Vector"])
        k = math_(t, "POWER", math_(t, "MAXIMUM", math_(t, "SUBTRACT", 1.0, math_(t, "MULTIPLY", v.outputs["Distance"], 7.0)), 0.0), 3.0)
        kv = val(t, caustic); k = math_(t, "MULTIPLY", k, kv.outputs[0])
        base_col = tx.outputs["Color"] if tx else (*color, 1)
        em = mixc(t, k, (0.0, 0.0, 0.0), (0.12, 0.55, 0.75), "ADD")
        if tx: em = mixc(t, estr, em, tx.outputs["Color"], "ADD")
        t.links.new(em, p.inputs["Emission Color"]); p.inputs["Emission Strength"].default_value = 1.0
        CAUS.append((mpp, kv, caustic))
    fogged(m, p.outputs[0]); return m

def obj(name, mesh, mats=(), parent=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    for m in mats: mesh.materials.append(m)
    o = bpy.data.objects.new(name, mesh); S.collection.objects.link(o)
    o.location = loc; o.rotation_euler = rot; o.scale = scale
    if parent: o.parent = parent
    return o
def inst(mesh, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)): return obj("i", mesh, (), parent, loc, rot, scale)
def empty(loc=(0, 0, 0), parent=None):
    o = bpy.data.objects.new("e", None); S.collection.objects.link(o); o.location = loc
    if parent: o.parent = parent
    return o
def finish(bm, name, smooth_=True):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    if smooth_:
        for p in me.polygons: p.use_smooth = True
    return me
def ico(r, sub=2, rough=0.0, seed=0, smooth_=True):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    if rough:
        for v in bm.verts: v.co *= 1.0 + rough * noise.noise(v.co * (1.6 / r) + Vector((seed * 3.1, seed, -seed))) * 2.2
    return finish(bm, "ico", smooth_)
def cone_mesh(r1, r2, h, seg=20, smooth_=False):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r1, radius2=r2, depth=h); return finish(bm, "cone", smooth_)
def rbox(w, d, h, r, seg=4):
    """rounded box: w across x, d deep (y), h tall (z); corners round seen from the front"""
    bm = bmesh.new(); pts = []
    for cx, cz, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(seg + 1):
            a = math.radians(a0 + 90 * i / seg); pts.append((cx + math.cos(a) * r, cz + math.sin(a) * r))
    f = [bm.verts.new((x, -d / 2, z)) for x, z in pts]; b = [bm.verts.new((x, d / 2, z)) for x, z in pts]; n = len(pts)
    bm.faces.new(f); bm.faces.new(b[::-1])
    for i in range(n): bm.faces.new((f[i], b[i], b[(i + 1) % n], f[(i + 1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = finish(bm, "rbox", False); return me
def bevel(o, w=0.08, seg=2):
    md = o.modifiers.new("b", "BEVEL"); md.width = w; md.segments = seg; md.limit_method = "ANGLE"
def plane_xz(w, h):
    """a picture facing the front (-y)"""
    bm = bmesh.new(); uv = bm.loops.layers.uv.new()
    vs = [bm.verts.new((x * w / 2, 0, z * h / 2)) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    f = bm.faces.new(vs)
    for l, c in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): l[uv].uv = c
    return finish(bm, "pl", False)

# ---------------------------------------------------------------- tubes: tentacles, brows, strokes
def catmull(pts, n):
    P = [2 * np.array(pts[0]) - np.array(pts[1])] + [np.array(p, float) for p in pts] + [2 * np.array(pts[-1]) - np.array(pts[-2])]
    segs = len(pts) - 1; out = np.zeros((n, 3))
    for i, s in enumerate(np.linspace(0, segs, n)):
        k = min(int(s), segs - 1); u = s - k; p0, p1, p2, p3 = P[k:k + 4]
        out[i] = .5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u ** 3)
    return out
class Tube:
    def __init__(self, pts, radius, m, n=44, seg=12, suckers=0, parent=None, sm=None, front=(0, -1, -.3)):
        self.path = catmull(pts, 90); self.radius, self.n, self.seg = radius, n, seg; self.front = np.array(front, float)
        faces = []
        for i in range(n - 1):
            for j in range(seg):
                a, b = i * seg + j, i * seg + (j + 1) % seg; faces.append((a, b, b + seg, a + seg))
        tip = n * seg
        for j in range(seg): faces.append(((n - 1) * seg + j, (n - 1) * seg + (j + 1) % seg, tip))
        faces.append(tuple(range(seg))[::-1])
        me = bpy.data.meshes.new("tube"); me.from_pydata([(0, 0, 0)] * (tip + 1), [], faces)
        for p in me.polygons: p.use_smooth = True
        self.me = me; self.o = obj("tube", me, (m,), parent)
        self.su = [inst(sm, parent) for _ in range(suckers)] if suckers else []
        self.update()
    def centres(self, t, wave, p, offs, phase):
        s = np.linspace(0, 1, self.n) * p
        idx = s * 89; i0 = np.minimum(idx.astype(int), 88); u = (idx - i0)[:, None]
        c = self.path[i0] * (1 - u) + self.path[i0 + 1] * u
        if wave:
            ph = t * 1.9 + s * 3.6 + self.path[0, 0] * .6 + phase; a = wave * s * s
            c = c + np.stack([np.sin(ph) * a, -np.sin(ph * .8 + 1.7) * .6 * a, np.cos(ph * 1.1) * .5 * a], 1)
        return c + np.array(offs)
    def update(self, t=0.0, wave=0.0, p=1.0, offs=(0, 0, 0), phase=0.0):
        hide = p < .02
        for o in [self.o] + self.su: o.hide_render = hide
        if hide: return None
        c = self.centres(t, wave, p, offs, phase); n, seg = self.n, self.seg
        tan = np.gradient(c, axis=0); tan /= np.linalg.norm(tan, axis=1)[:, None] + 1e-9
        nor = np.zeros_like(c); ref = np.array((1.0, 0, 0)) if abs(tan[0, 0]) < .9 else np.array((0, 1.0, 0))
        for i in range(n):
            v = ref - tan[i] * np.dot(ref, tan[i]); v /= np.linalg.norm(v) + 1e-9; nor[i] = v; ref = v
        bi = np.cross(tan, nor)
        rad = np.array([self.radius(x) for x in np.linspace(0, 1, n)]) * (.35 + .65 * min(1, p * 1.6))
        a = np.linspace(0, 2 * np.pi, seg, endpoint=False)
        V = c[:, None, :] + rad[:, None, None] * (nor[:, None, :] * np.cos(a)[None, :, None] + bi[:, None, :] * np.sin(a)[None, :, None])
        V = np.vstack([V.reshape(-1, 3), c[-1] + tan[-1] * rad[-1]])
        self.me.vertices.foreach_set("co", V.astype(np.float32).ravel()); self.me.update()
        for k, o in enumerate(self.su):
            u = (k + 2) / (len(self.su) + 3); i = int(u * (n - 1))
            d = self.front - tan[i] * np.dot(self.front, tan[i]); d /= np.linalg.norm(d) + 1e-9
            o.location = c[i] + d * rad[i] * .86; r = rad[i] * .36; o.scale = (r, r, r)
        return c

# ---------------------------------------------------------------- painted textures
def tpath(n): return os.path.join(TEX, n)
def words(d, s, x, y, size, fill, name="DejaVuSans-Bold.ttf"):
    d.text((x, y), s, font=font(name, size), fill=fill, anchor="mm")
def cross(d, x, y, r, col, w): d.line([(x - r, y - r), (x + r, y + r)], fill=col, width=w); d.line([(x + r, y - r), (x - r, y + r)], fill=col, width=w)
def check(d, x, y, r, col, w): d.line([(x - r, y), (x - r * .25, y + r * .75), (x + r, y - r * .8)], fill=col, width=w, joint="curve")
def label_tex(path, good):
    im = Image.new("RGB", (640, 256), (253, 247, 228)); d = ImageDraw.Draw(im)
    d.rectangle([10, 10, 629, 245], outline=(138, 20, 48), width=12)
    words(d, "MY MISTAKES", 320, 96, 68, (122, 16, 40))
    for i in range(4):
        x = 190 + i * 87
        (check if good else cross)(d, x, 188, 24, (22, 150, 76) if good else (227, 36, 60), 13)
    im.save(path); return path
def sum_tex(path, rows, good):
    im = Image.new("RGB", (384, 288), (246, 242, 228)); d = ImageDraw.Draw(im)
    for y in range(52, 288, 52): d.line([(10, y), (374, y)], fill=(170, 190, 220), width=2)
    for i, s in enumerate(rows): words(d, s, 192, 90 + i * 104, 62, (42, 52, 106))
    if good: check(d, 200, 150, 120, (22, 158, 82), 34)
    else: cross(d, 192, 144, 118, (227, 36, 60), 18)
    im.save(path); return path
# the stolen symbols: page position of each gap (x, y on the sea floor), symbol, colour
GAPS = [("−", -5.0, -4.2), ("cm", 4.6, -4.4), ("NOT", -2.6, -6.6), ("²", 2.9, -6.8), ("+", -5.4, -8.6), ("m/s", 5.2, -8.6), ("−", 1.6, -3.6), ("kg", -1.6, -9.6)]
SUMS_ON_PAGE = [(-5.0, -4.2, "", "3 × 2 = −6"), (4.6, -4.4, "5 m = 500 ", ""), (-2.6, -6.6, "it is ", " equal"), (2.9, -6.8, "x", " + 4"), (-5.4, -8.6, "7 ", " 5 = 12"),
                (5.2, -8.6, "v = 9 ", ""), (1.6, -3.6, "(", "4) + 7 = 3"), (-1.6, -9.6, "mass = 2 ", "")]
PW, PD = 9.6, 26.0                       # one page: width across x, depth along y
def page_tex(path, side):
    sc = 90; w, h = int(PW * sc), int(PD * sc)
    im = Image.new("RGB", (w, h), (176, 190, 204)); d = ImageDraw.Draw(im)
    X = lambda x: (x - (-PW - .3 if side < 0 else .3)) * sc
    Y = lambda y: (PD / 2 - y) * sc
    r = random.Random(side + 5)
    for y in range(130, h, 100): d.line([(0, y), (w, y)], fill=(84, 126, 180), width=5)
    mx = 110 if side < 0 else w - 110; d.line([(mx, 0), (mx, h)], fill=(200, 80, 104), width=8)
    for k, s in enumerate(("7 × 8 = 54", "−3² = 9", "5 m = 5 cm", "2 + 2 = 5", "is NOT? is!", "½ + ⅓ = ⅖")):
        x, y = r.uniform(230, w - 230), Y(r.uniform(-1.0, 11))
        words(d, s, x, y, 74, (60, 72, 120), "DejaVuSerif.ttf")
        d.line([(x - 180, y + r.uniform(-20, 20)), (x + 180, y + r.uniform(-20, 20))], fill=(196, 44, 62), width=9)
    fnt = font("DejaVuSerif-Bold.ttf", 66)
    for gx, gy, left, right in SUMS_ON_PAGE:
        if (gx < 0) != (side < 0): continue
        cx, cy = X(gx), Y(gy)
        for x0 in range(int(cx - 64), int(cx + 64), 30):
            for yy in (cy - 50, cy + 50): d.line([(x0, yy), (x0 + 16, yy)], fill=(196, 44, 62), width=7)
        d.text((cx - 76, cy), left, font=fnt, fill=(22, 30, 64), anchor="rm")
        d.text((cx + 76, cy), right, font=fnt, fill=(22, 30, 64), anchor="lm")
    for _ in range(26):
        x, y = r.uniform(0, w), r.uniform(0, h); rr = r.uniform(10, 60)
        for _ in range(14):
            dx, dy, s = r.gauss(0, rr), r.gauss(0, rr), r.uniform(2, rr / 3)
            d.ellipse([x + dx - s, y + dy - s, x + dx + s, y + dy + s], fill=(30, 26, 80))
    im.save(path); return path

def fbm(n, seed, base=4, octs=5):
    r = np.random.default_rng(seed); out = np.zeros((n, n)); amp, tot = 1.0, 0.0
    for o in range(octs):
        g = Image.fromarray((r.random((base << o, base << o)) * 255).astype(np.uint8)).resize((n, n), Image.BICUBIC)
        out += np.asarray(g, float) / 255 * amp; tot += amp; amp *= .55
    return out / tot
def puff_tex(path, seed):
    n = 256; yy, xx = np.mgrid[0:n, 0:n] / n * 2 - 1
    a, b, c = fbm(n, seed), fbm(n, seed + 50), fbm(n, seed + 90, 6)
    wx = xx + (a - .5) * 1.1; wy = yy + (b - .5) * 1.1
    r = np.sqrt(wx * wx + wy * wy)
    al = np.clip(1.05 - r * 1.35 + (c - .5) * 1.5, 0, 1) ** 1.3 * np.clip((1 - np.sqrt(xx * xx + yy * yy)) * 3.2, 0, 1)
    shade = np.clip(.5 + (c - .5) * 2.2 + (-yy) * .25, 0, 1)
    Image.fromarray((np.stack([shade, shade, shade, al], 2) * 255).astype(np.uint8), "RGBA").save(path); return path

PUFFM = []
for k in range(5):
    m = bpy.data.materials.new("puff%d" % k); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    tx = N(t, "ShaderNodeTexImage"); tx.image = bpy.data.images.load(puff_tex(tpath("puff%d.png" % k), 11 + k * 7)); tx.extension = "CLIP"
    oi = N(t, "ShaderNodeObjectInfo")
    sh = math_(t, "ADD", math_(t, "MULTIPLY", tx.outputs["Color"], 1.5), 0.25)
    cm = N(t, "ShaderNodeVectorMath", operation="SCALE"); t.links.new(oi.outputs["Color"], cm.inputs[0]); t.links.new(sh, cm.inputs["Scale"])
    em = N(t, "ShaderNodeEmission"); t.links.new(cm.outputs[0], em.inputs["Color"])
    tr = N(t, "ShaderNodeBsdfTransparent"); mx_ = N(t, "ShaderNodeMixShader")
    t.links.new(math_(t, "MULTIPLY", tx.outputs["Alpha"], oi.outputs["Alpha"]), mx_.inputs[0]); t.links.new(tr.outputs[0], mx_.inputs[1]); t.links.new(em.outputs[0], mx_.inputs[2])
    o_ = N(t, "ShaderNodeOutputMaterial"); t.links.new(mx_.outputs[0], o_.inputs[0])
    bm = bmesh.new(); uv = bm.loops.layers.uv.new()
    vs = [bm.verts.new((x, y, 0)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; f = bm.faces.new(vs)
    for l, c in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): l[uv].uv = c
    me = finish(bm, "puffm", False); me.materials.append(m); PUFFM.append(me)

# ---------------------------------------------------------------- colours of the creature (as on the site)
M_SKIN = mat("skin", lin(0x2c4cc0), 0.24, coat=0.7, bump=0.25, bscale=2.2, emit=lin(0x1a2a90), estr=0.09)
M_LT = mat("lt", lin(0x4a76e0), 0.24, coat=0.7, bump=0.2, bscale=2.5, emit=lin(0x24409a), estr=0.09)
M_DK = mat("dk", lin(0x14206a), 0.3, coat=0.5)
M_SUC = mat("suc", lin(0xe0a8ff), 0.35, emit=lin(0xb070ff), estr=0.6)
M_COVER = mat("cover", lin(0xc22844), 0.42, coat=0.25, bump=0.55, bscale=7, emit=lin(0x6a0c28), estr=0.12)
M_BACK = mat("back", lin(0x8a1430), 0.45, bump=0.5, bscale=7)
M_PAGES = mat("pages", lin(0xf4e8cc), 0.75, emit=lin(0xc8b890), estr=0.05)
M_LINE = mat("lines", lin(0x9a8c68), 0.8)
M_RING = mat("ring", lin(0xd8dcec), 0.22, metal=1.0, emit=(0.05, 0.1, 0.2), estr=0.3)
M_SOCK = mat("sock", lin(0x0a0c24), 0.5)
M_EYE = mat("eye", lin(0xffc22a), 0.35, coat=0.5, emit=lin(0xffb818), estr=1.0)
M_PUP = mat("pup", (0.002, 0.001, 0.008), 1.0)
M_PUP.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = 0.0
M_SPEC = mat("spec", (1, 1, 1), 0.3, emit=(1, 1, 1), estr=5)
M_YEL = mat("yel", lin(0xffd23c), 0.35, coat=0.5, emit=lin(0xffb000), estr=0.2)
TABS = [mat("tab%d" % i, lin(c), 0.5, emit=lin(c), estr=0.25) for i, c in enumerate((0xffd23c, 0x40d8a0, 0x4aa8ff, 0xff7ac0))]
SUCK = ico(1.0, 2); SUCK.materials.append(M_SUC)

# ---------------------------------------------------------------- the Kraken
Z0 = 4.9
def B(p): return (p[0], -p[2], p[1])          # site coordinates (y up) -> film (z up)
KRAK = empty((0, 0, 0))
HEAD = empty((0, .1, 1.35 + Z0), KRAK)
def part(mesh, m, loc, rot=(0, 0, 0), scale=(1, 1, 1), bv=0, parent=None):
    o = obj("k", mesh, (m,), parent or HEAD, loc, rot, scale)
    if bv: bevel(o, bv, 3)
    return o
part(rbox(4.7, 1.5, 5.0, .34), M_COVER, (0, 0, .1), bv=.13)
part(rbox(4.62, 1.2, 4.74, .12), M_PAGES, (.2, 0, .1))
part(rbox(4.7, .13, 5.0, .34), M_BACK, (-.05, .84, .08), bv=.04)
for i in range(-5, 6): part(rbox(.04, .012, 4.5, .004, 1), M_LINE, (2.515, i * .1, .1))
def torus_mesh(R_, r, a=28, b=10):
    vs, fs = [], []
    for i in range(a):
        u = i / a * 6.28318
        for j in range(b):
            v = j / b * 6.28318; vs.append(((R_ + r * math.cos(v)) * math.cos(u), (R_ + r * math.cos(v)) * math.sin(u), r * math.sin(v)))
    for i in range(a):
        for j in range(b): fs.append((i * b + j, (i + 1) % a * b + j, (i + 1) % a * b + (j + 1) % b, i * b + (j + 1) % b))
    me = bpy.data.meshes.new("torus"); me.from_pydata(vs, [], fs)
    for p in me.polygons: p.use_smooth = True
    return me
ringm = torus_mesh(.36, .085); ringm.materials.append(M_RING)
for i in range(9): inst(ringm, HEAD, (-2.36, -.06, 1.95 - i * .49), scale=(1.15, 1.35, 1))
for j in range(4): part(rbox(.75, .1, .55, .08), TABS[j], (2.72, .15 - j * .08, 1.6 - j * .85), bv=.02)
Tube([B(p) for p in ((1.45, 2.45, .3), (1.65, 3.2, .4), (2.25, 3.35, .35), (2.7, 2.8, .25))], lambda t: .17 - .03 * t, M_YEL, 24, 10, parent=HEAD)
part(cone_mesh(.0, .62, 1.0, 4), M_DK, (0, -.95, -2.2), (0, 0, math.pi / 4))
LAB_X = part(plane_xz(3.4, 1.35), mat("labx", (0.5, 0.5, 0.5), 0.7, image=label_tex(tpath("labx.png"), False), estr=0.16), (.12, -.905, 1.35), (0, -.035, 0))
LAB_V = part(plane_xz(3.4, 1.35), mat("labv", (0.5, 0.5, 0.5), 0.7, image=label_tex(tpath("labv.png"), True), estr=0.5), (.12, -.906, 1.35), (0, -.035, 0))
EX, EZ, ER = 1.1, -.75, .56
def quarter(r, top):
    """an eyelid: the front quarter of a ball"""
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=40, v_segments=24, radius=r)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y > .02 or (v.co.z < -.02 if top else v.co.z > .02)], context="VERTS")
    return finish(bm, "lid")
LIDS, PUPILS, BROWS, SMILES = [], [], [], []
for s in (-1, 1):
    part(ico(.84, 3), M_SOCK, (s * EX, -.74, EZ), scale=(1, .4, 1))
    part(ico(ER, 4), M_EYE, (s * EX, -1.08, EZ), scale=(1, .85, 1))
    pup = empty((s * EX, -1.08, EZ), HEAD); PUPILS.append(pup)
    part(rbox(.62, .1, .17, .08), M_PUP, (0, -.50, 0), parent=pup, bv=.02)
    part(ico(.05, 2), M_SPEC, (-.19, -.53, .14), parent=pup)
    for top in (True, False):
        e = empty((s * EX, -1.08, EZ), HEAD)
        o = part(quarter(ER * 1.1, top), M_SKIN, (0, 0, 0), scale=(1, .93, 1), parent=e)
        md = o.modifiers.new("t", "SOLIDIFY"); md.thickness = .05; md.offset = 1
        LIDS.append((e, top))
    br = empty((s * 1.15, -1.45, .2), HEAD); BROWS.append((br, s))
    Tube([(s * .9, .2, .1), (0, -.15, .05), (-s * .9, -.05, -.45)], lambda t: .14 + .18 * math.sin(t * math.pi), M_DK, 24, 12, parent=br)
EYEL = []
for s in (-1, 1):
    l = bpy.data.lights.new("eyel", "POINT"); l.color = (1.0, 0.7, 0.2); l.energy = 14; l.shadow_soft_size = .4
    o = bpy.data.objects.new("eyel", l); S.collection.objects.link(o); o.parent = HEAD; o.location = (s * EX, -2.6, EZ - .3); EYEL.append(l)
M_SMILE = mat("smile", (0.7, 0.85, 1.0), 0.4, emit=(0.55, 0.75, 1.0), estr=1.1)
for s in (-1, 1):
    SMILES.append(Tube([(s * EX - .34, -1.69, EZ - .12), (s * EX, -1.73, EZ + .16), (s * EX + .34, -1.69, EZ - .12)], lambda t: .03 + .035 * math.sin(t * math.pi), M_SMILE, 24, 8, parent=HEAD))
M_SEAM = mat("seam", (1.0, 0.6, 0.1), 0.4, emit=(1.0, 0.55, 0.08), estr=0.9)
SEAMS = [Tube([(s * EX - .46, -1.62, EZ + .03), (s * EX, -1.72, EZ - .03), (s * EX + .46, -1.62, EZ + .03)], lambda t: .012 + .022 * math.sin(t * math.pi), M_SEAM, 24, 8, parent=HEAD) for s in (-1, 1)]
def eyes(open_, glow, angry=1.0, happy=0.0):
    """open_: 0 shut .. 1 wide"""
    for e, top in LIDS:
        a = lerp(0, 72 if top else 64, open_) * (1 if top else -1)
        e.rotation_euler = (math.radians(a) * -1, 0, 0)
    M_EYE.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = glow * .5
    for l in EYEL: l.energy = 18 * glow * open_
    for pu in PUPILS:
        for c in pu.children: c.hide_render = open_ < .16 or pu.parent.children[0].hide_render
    for sm in SMILES: sm.o.hide_render = not (happy > .99)
    for sm in SEAMS: sm.o.hide_render = not (open_ < .05 and happy < .1)
    for br, s in BROWS:
        br.rotation_euler = (0, s * -.22 * (angry - 1) + s * .25 * happy * -1, 0); br.location.z = .2 + .25 * happy

# arms
ARMS = []
for i in range(8):
    s = -1 if i < 4 else 1; n = i % 4; x1 = s * (1.0 + n * .5); z = (1.3, .6, -.5, -1.2)[n]
    pts = [B(p) for p in ((s * (.35 + n * .4), -.9, z * .45), (x1 * 1.3, -2.3, z), (s * (2.0 + n * 1.25), -3.7 - (n % 2) * .6, z * 1.15), (s * (2.6 + n * 1.45), -4.4 + n * .22, z + .4), (s * (3.5 + n * 1.2), -3.4 + n * .2, z + 1.0))]
    pts = [(p[0], p[1], p[2] + Z0) for p in pts]
    r0 = .7 - n * .05
    ARMS.append(Tube(pts, lambda t, r0=r0: r0 * (1 - t) ** .85 + .05, M_SKIN, suckers=17, parent=KRAK, sm=SUCK))
FRONT, PAPERS = [], []
SUMS = [("2+2 = 5", "7×8 = 54"), ("−3² = 9", "5 m = 5 cm")]
for j, s in enumerate((-1, 1)):
    pts = [B(p) for p in ((s * 1.6, -1.0, .8), (s * 3.3, -2.0, 1.9), (s * 4.8, -1.1, 2.2), (s * 5.2, .6, 2.0))]
    pts = [(p[0], p[1], p[2] + Z0) for p in pts]
    FRONT.append(Tube(pts, lambda t: .5 * (1 - t) + .13, M_LT, suckers=12, parent=KRAK, sm=SUCK))
    e = empty((0, 0, 0), KRAK)
    a = part(plane_xz(1.95, 1.45), mat("sx%d" % j, (0.45, 0.45, 0.45), 0.8, image=sum_tex(tpath("sx%d.png" % j), SUMS[j], False), estr=0.2), (0, 0, 0), parent=e)
    b = part(plane_xz(1.95, 1.45), mat("sv%d" % j, (0.45, 0.45, 0.45), 0.8, image=sum_tex(tpath("sv%d.png" % j), SUMS[j], True), estr=0.45), (0, -.004, 0), parent=e)
    PAPERS.append((e, a, b, s))

M_GUM = mat("gum", (0.02, 0.001, 0.025), 0.9)
M_TONG = mat("tongue", (0.55, 0.05, 0.22), 0.45, emit=(0.5, 0.03, 0.18), estr=0.35)
MOUTH = empty((0, -1.75, -2.1), HEAD)
MPARTS = [part(ico(1.0, 4), M_GUM, (0, 0, 0), scale=(1.3, .22, .86), parent=MOUTH),
          part(torus_mesh(1.0, .15, 48, 12), M_LT, (0, -.16, 0), (math.pi / 2, 0, 0), (1.3, .86, 1), parent=MOUTH),
          part(ico(1.0, 3), M_TONG, (0, -.2, -.46), scale=(.7, .14, .27), parent=MOUTH)]
for x in (-.72, -.36, 0, .36, .72):
    MPARTS.append(part(cone_mesh(.0, .15, .34, 12, True), M_PAGES, (x, -.27, .86 * math.sqrt(1 - (x / 1.3) ** 2) - .26), parent=MOUTH))
for x in (-.54, -.18, .18, .54):
    MPARTS.append(part(cone_mesh(.13, .0, .26, 12, True), M_PAGES, (x, -.3, -.86 * math.sqrt(1 - (x / 1.3) ** 2) + .24), parent=MOUTH))
BEAK = [o for o in HEAD.children if o.type == "MESH" and abs(o.location.z + 2.2) < .01]
def mouth(open_):
    MOUTH.scale = (lerp(.55, 1.0, min(1, open_)), 1, max(.02, open_))
    for o in MPARTS: o.hide_render = open_ < .04
    for o in BEAK: o.hide_render = open_ >= .04
def kraken(t, wave=.42, droop=0.0, wave_front=0.0, spread=0.0):
    for i, a in enumerate(ARMS): a.update(t, wave * (1 + .25 * (i % 3)), offs=((-1 if i < 4 else 1) * spread * .7, 0, -droop * .15 - spread * (1.15 if i % 4 < 2 else .4)), phase=i * .9)
    for j, (a, (e, _, _, s)) in enumerate(zip(FRONT, PAPERS)):
        off = (s * (wave_front * .2 * math.sin(t * 7 + j) + spread * .5), 0, -droop * .2 + spread * .5)
        c = a.update(t, wave * .5 + wave_front * .7, offs=off, phase=j * 3.0)
        tip = c[-1]; e.location = (tip[0], tip[1] - .25, tip[2] + .45); e.rotation_euler = (0, s * .18 + math.sin(t * 1.9 + s) * .14, s * .2)

# ---------------------------------------------------------------- the sunken notebook and the sea floor
M_SAND = mat("sand", (0.012, 0.022, 0.05), 0.85, bump=0.8, bscale=1.6, caustic=0.12)
def grid(x0, x1, y0, y1, nx, ny, zf):
    bm = bmesh.new(); uv = bm.loops.layers.uv.new()
    V = [[bm.verts.new((lerp(x0, x1, i / nx), lerp(y0, y1, j / ny), zf(lerp(x0, x1, i / nx), lerp(y0, y1, j / ny)))) for j in range(ny + 1)] for i in range(nx + 1)]
    for i in range(nx):
        for j in range(ny):
            f = bm.faces.new((V[i][j], V[i + 1][j], V[i + 1][j + 1], V[i][j + 1]))
            for l, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))): l[uv].uv = (a / nx, b / ny)
    return finish(bm, "grid")
obj("sand", grid(-70, 70, -50, 90, 140, 140, lambda x, y: -.75 + 1.1 * noise.noise(Vector((x * .11, y * .11, 0))) * clamp((math.hypot(x * .8, y * .6) - 9) / 6) + max(0, math.hypot(x, y) - 30) * .09), (M_SAND,))
def page_z(x, y): return .05 + .5 * math.sin(clamp((abs(x) - .3) / 3.2) * math.pi / 2) * (1 - clamp((abs(x) - 3) / 7) * .85) - .5 * (1 - clamp((abs(x) - .3) / 1.2)) * .5
for side in (-1, 1):
    x0, x1 = (-PW - .3, -.3) if side < 0 else (.3, PW + .3)
    obj("page", grid(x0, x1, -PD / 2, PD / 2, 36, 8, page_z), (mat("page%d" % (side + 1), (0.22, 0.28, 0.36), 0.8, image=page_tex(tpath("page%d.png" % (side + 1)), side), estr=0.012, caustic=0.12),))
    o = obj("cov", rbox(PW + .7, .5, PD + .8, .5), (M_BACK,), loc=(side * (PW / 2 + .55), 0, -.3), rot=(math.pi / 2, 0, 0)); bevel(o, .1)
    for k in range(1, 5):
        obj("leaf", grid(x0 + side * k * .12, x1 + side * k * .12, -PD / 2 - k * .03, PD / 2 + k * .03, 24, 2, lambda x, y, k=k: page_z(x, y) - k * .09), (M_PAGES,))
spine_ring = torus_mesh(.62, .12); spine_ring.materials.append(M_RING)
for i in range(17): inst(spine_ring, None, (0, -11.5 + i * 1.45, .05), (math.pi / 2, 0, 0))

rr = random.Random(5)
M_ROCK = mat("rock", (0.02, 0.035, 0.08), 0.8, bump=1.0, bscale=1.3)
rocks = [ico(1.0, 3, .28, k, False) for k in range(4)]
for me in rocks: me.materials.append(M_ROCK)
for i in range(70):
    a = rr.uniform(0, 6.28); d = rr.uniform(15, 40); x, y = math.sin(a) * d, math.cos(a) * d
    if abs(x) < 11 and y < 14: continue
    s = rr.uniform(.6, 2.6) * (1 + max(0, d - 28) * .1)
    inst(rocks[i % 4], None, (x, y, s * .2 - .5), (rr.uniform(-.3, .3), rr.uniform(-.3, .3), rr.uniform(0, 6)), (s, s, s * rr.uniform(.6, 2.2)))
# far rock towers, so the sea has walls
for i, (x, y, s) in enumerate(((-26, 26, 5), (-17, 40, 7), (-34, 48, 9), (24, 28, 6), (16, 46, 8), (36, 40, 10), (-6, 62, 8), (8, 70, 10), (-30, 8, 4), (31, 6, 5))):
    for k in range(4): inst(rocks[(i + k) % 4], None, (x + rr.uniform(-1, 1), y, k * s * .9), (0, 0, rr.uniform(0, 6)), (s * (1 - k * .18), s * (1 - k * .18), s * .8))
M_WEED = mat("weed", (0.008, 0.11, 0.1), 0.5, emit=(0.0, 0.14, 0.13), estr=0.25)
WEEDS = []
for i in range(46):
    a = rr.uniform(0, 6.28); d = rr.uniform(11.5, 26); x, y = math.sin(a) * d, math.cos(a) * d
    if abs(x) < 10.6 and y < 13: x = math.copysign(rr.uniform(11, 16), x)
    hh = rr.uniform(2.5, 8)
    tb = Tube([(0, 0, -.6), (.5, 0, hh * .33), (-.4, .2, hh * .66), (.3, 0, hh)], lambda t: .2 * (1 - t) + .03, M_WEED, 16, 5)
    tb.o.location = (x, y, 0); WEEDS.append((tb.o, rr.random() * 6))
# things that sank with it
def prop(mesh, m, loc, rot, bv=0, scale=(1, 1, 1), parent=None):
    o = obj("p", mesh, (m,), parent, loc, rot, scale)
    if bv: bevel(o, bv)
    return o
M_PENY = mat("peny", (0.5, 0.24, 0.02), 0.4, coat=0.5)
M_WOOD = mat("wood", lin(0xc89a6a), 0.7); M_PINK = mat("pink", lin(0xff8aa4), 0.6)
def pencil(loc, yaw, lift):
    e = empty(loc); e.rotation_euler = (0, lift, yaw)
    ry = (0, math.pi / 2, 0)
    prop(cone_mesh(.45, .45, 8, 6), M_PENY, (0, 0, 0), ry, .03, parent=e)
    prop(cone_mesh(.47, .47, .6, 20, True), M_RING, (4.3, 0, 0), ry, parent=e)
    prop(cone_mesh(.45, .42, .6, 20, True), M_PINK, (4.9, 0, 0), ry, parent=e)
    prop(cone_mesh(.0, .45, 1.2, 6), M_WOOD, (-4.6, 0, 0), ry, parent=e)
pencil((-13.5, 2, .6), 1.1, -.08); pencil((13.0, 9, 1.4), -.5, .22); pencil((11.5, -6, .2), 2.0, .02)
M_RULER = mat("ruler", (0.02, 0.22, 0.26), 0.25, coat=1.0, emit=(0.01, 0.12, 0.16), estr=0.4)
e = empty((-12.5, 12, 2.2)); e.rotation_euler = (0, -1.05, .35)
prop(rbox(11, .25, 1.6, .15), M_RULER, (0, 0, 0), (0, 0, 0), .04, parent=e)
for i in range(31): prop(rbox(.05, .02, .65 if i % 5 == 0 else .35, .004, 1), M_PAGES, (-5.1 + i * .34, -.14, .62 if i % 5 == 0 else .77), (0, 0, 0), parent=e)
clipm = torus_mesh(1.0, .09); clipm.materials.append(M_RING)
for x, y, a in ((-10.8, -5, .4), (12, 2, 1.9), (-11, 8, 2.6)): inst(clipm, None, (x, y, .1), (0, 0, a), (1.3, .55, 1))
M_BOTTLE = mat("bottle", (0.012, 0.02, 0.09), 0.08, coat=1.0, emit=(0.03, 0.05, 0.25), estr=0.3)
e = empty((13.2, -1.5, .9)); e.rotation_euler = (0, -1.25, -.4)
prop(rbox(2.6, 2.6, 2.8, .6), M_BOTTLE, (0, 0, 0), (0, 0, 0), .35, parent=e)
prop(cone_mesh(.7, .7, .9, 24, True), M_RING, (0, 0, 1.8), (0, 0, 0), .05, parent=e)

# ---------------------------------------------------------------- drifting things
puffs_r = random.Random(9)
def puff():
    o = inst(PUFFM[puffs_r.randrange(5)]); o.rotation_mode = "QUATERNION"; return o
BLOOM = [(puff(), [puffs_r.random() for _ in range(8)]) for _ in range(46)]
HAZE = [(puff(), [puffs_r.random() for _ in range(8)]) for _ in range(26)]
snow_me = ico(1.0, 1); snow_me.materials.append(mat("msnow", (0.4, 0.6, 0.8), 0.7, emit=(0.25, 0.55, 0.8), estr=0.7))
SNOW = [(inst(snow_me), [rr.random() for _ in range(5)]) for _ in range(420)]
def bubble_mat():
    m = bpy.data.materials.new("bubble"); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    lw = N(t, "ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = .35
    k = math_(t, "POWER", lw.outputs["Facing"], 2.5)
    em = N(t, "ShaderNodeEmission"); em.inputs["Color"].default_value = (0.35, 0.8, 1.0, 1); em.inputs["Strength"].default_value = 1.4
    tr = N(t, "ShaderNodeBsdfTransparent"); mx_ = N(t, "ShaderNodeMixShader"); t.links.new(k, mx_.inputs[0]); t.links.new(tr.outputs[0], mx_.inputs[1]); t.links.new(em.outputs[0], mx_.inputs[2])
    o_ = N(t, "ShaderNodeOutputMaterial"); t.links.new(mx_.outputs[0], o_.inputs[0]); return m
bub_me = ico(1.0, 3); bub_me.materials.append(bubble_mat())
BUBBLES = [(inst(bub_me), [rr.random() for _ in range(5)]) for _ in range(90)]
leaf_tex = sum_tex(tpath("leaf.png"), ("x = −4", "9 cm"), False)
leaf_me = plane_xz(1.0, .75); leaf_me.materials.append(mat("leafp", (0.25, 0.27, 0.35), 0.8, image=leaf_tex, estr=0.06))
LEAVES = [(inst(leaf_me), [rr.random() for _ in range(6)]) for _ in range(16)]

# the single minus sign, and the stolen symbols
M_MINUS = mat("minus", (0.8, 0.95, 1.0), 0.3, coat=1.0, emit=(0.3, 0.75, 1.0), estr=1.5)
MINUS = obj("minus", rbox(1.7, .36, .36, .17), (M_MINUS,)); bevel(MINUS, .08, 3)
ML = bpy.data.lights.new("ml", "POINT"); ML.color = (0.4, 0.8, 1.0); ML.shadow_soft_size = .5
MLo = bpy.data.objects.new("ml", ML); S.collection.objects.link(MLo)
FNT = bpy.data.fonts.load(FONT + "DejaVuSans-Bold.ttf")
M_SYM = mat("sym", (1.0, 0.8, 0.3), 0.3, emit=(1.0, 0.45, 0.02), estr=1.3)
M_SYMB = mat("symb", (0.3, 0.9, 1.0), 0.3, emit=(0.05, 0.55, 1.0), estr=1.3)
def text3d(s, m, size=1.0):
    cu = bpy.data.curves.new("t", "FONT"); cu.body = s; cu.font = FNT; cu.size = size; cu.align_x = "CENTER"; cu.align_y = "CENTER"
    cu.extrude = .1 * size; cu.bevel_depth = .018 * size; cu.materials.append(m)
    o = bpy.data.objects.new("t", cu); S.collection.objects.link(o); return o
SYMS = []
for k, (s, x, y) in enumerate(GAPS): SYMS.append((text3d(s, M_SYM if k % 2 == 0 else M_SYMB, 1.5), k, Vector((x, y, page_z(x, y) + .22))))
glow_ring = torus_mesh(1.0, .06); glow_ring.materials.append(M_SYM)
RINGS = [inst(glow_ring) for _ in GAPS]
dot_me = ico(1.0, 1); dot_me.materials.append(M_SYM)
TRAILS = [[inst(dot_me) for _ in range(9)] for _ in GAPS]
EXTRA = [(text3d(rr.choice(("−", "−", "+", "cm", "not", "²", "=", "kg")), M_SYM if i % 3 else M_SYMB, rr.uniform(.45, .8)), [rr.random() for _ in range(6)]) for i in range(26)]

# the eight tentacles that rise around the camera (same skin, same suckers)
RC = Vector((0, -5.0, 0))
RISE = []
for i, (ang, d, hh, t0) in enumerate(((-38, 7.5, 8.0, 4.35), (33, 8.0, 7.4, 4.65), (-78, 5.5, 6.6, 5.35), (8, 11.0, 10.0, 5.65), (70, 5.8, 7.0, 5.95), (-14, 13.0, 11.0, 6.2))):
    a = math.radians(ang); base_ = RC + Vector((math.sin(a) * d, math.cos(a) * d, -1.0))
    inward = (RC - base_); inward.z = 0; inward.normalize(); side = Vector((-inward.y, inward.x, 0)) * (1 if i % 2 else -1)
    pts = [base_, base_ + Vector((0, 0, hh * .4)) - inward * .7 + side * .5, base_ + Vector((0, 0, hh * .78)) + inward * .3 - side * .4,
           base_ + Vector((0, 0, hh)) + inward * 1.9, base_ + Vector((0, 0, hh * .86)) + inward * 2.5 + side * .8, base_ + Vector((0, 0, hh * .9)) + inward * 1.8 + side * 1.2]
    RISE.append((Tube([tuple(p) for p in pts], lambda t: .85 * (1 - t) ** .9 + .07, M_SKIN if i % 3 else M_LT, 54, 14, suckers=20, sm=SUCK, front=tuple(inward * 1 + Vector((0, -.5, -.3)))), t0, base_))

# the red pen that marks everything right
M_RED = mat("redpen", (0.55, 0.008, 0.02), 0.18, coat=1.0, emit=(0.4, 0.0, 0.01), estr=0.35)
M_REDI = mat("redink", (0.6, 0.004, 0.004), 0.5, emit=(1.0, 0.0, 0.0), estr=0.85)
PEN = empty()                      # the nib is the origin, the body goes up +z
prop(cone_mesh(.02, .16, .6, 20, True), M_RING, (0, 0, .3), (0, 0, 0), parent=PEN)
prop(cone_mesh(.16, .5, 1.0, 28, True), M_RED, (0, 0, 1.1), (0, 0, 0), parent=PEN)
prop(cone_mesh(.55, .55, 5.4, 32, True), M_RED, (0, 0, 4.3), (0, 0, 0), .06, parent=PEN)
prop(cone_mesh(.58, .58, .45, 32, True), M_RING, (0, 0, 1.75), (0, 0, 0), .04, parent=PEN)
prop(cone_mesh(.6, .6, 2.0, 32, True), M_RED, (0, 0, 7.9), (0, 0, 0), .2, parent=PEN)
prop(rbox(.24, .14, 2.6, .07), M_RING, (0, -.72, 7.2), (0, 0, 0), .03, parent=PEN)
TICK_AT = [Vector((-5.0, -3.6, 5.9)), Vector((1.55, -2.3, 7.0)), Vector((5.0, -3.6, 5.9))]
TICK_T = [1.9, 2.42, 2.94]
TICKS = []
for p in TICK_AT:
    pts = [(p.x - .9, p.y, p.z + .15), (p.x - .55, p.y, p.z - .3), (p.x - .22, p.y, p.z - .65), (p.x + .45, p.y, p.z + .2), (p.x + 1.25, p.y, p.z + 1.05)]
    TICKS.append(Tube(pts, lambda t: .2 - .07 * t, M_REDI, 40, 8))

# ---------------------------------------------------------------- above the water
SX = 600.0
def wz(x, y): return .16 * noise.noise(Vector((x * .5, y * .7, 0))) + .07 * noise.noise(Vector((x * 1.7, y * 2.1, 3)))
def mirror_mat():
    m = bpy.data.materials.new("sea"); m.use_nodes = True; p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (0.004, 0.09, 0.14, 1); p.inputs["Roughness"].default_value = .08; p.inputs["IOR"].default_value = 1.6
    p.inputs["Coat Weight"].default_value = 1.0; p.inputs["Coat Roughness"].default_value = .05
    return m
SEA = obj("sea", grid(SX - 60, SX + 60, -20, 100, 360, 360, lambda x, y: wz(x - SX, y)), (mirror_mat(),))
M_SKIN2 = mat("skin2", lin(0x3a62d8), 0.2, coat=0.8, emit=lin(0x1a2a90), estr=0.15)
suck2 = ico(1.0, 2); suck2.materials.append(M_SUC)
WAVER = Tube([(SX + 3.0, 10, -.8), (SX + 3.3, 10, 1.0), (SX + 2.6, 10, 2.4), (SX + 3.2, 10, 3.3), (SX + 3.9, 10, 3.0)], lambda t: .5 * (1 - t) + .08, M_SKIN2, suckers=12, sm=suck2)
pagef = plane_xz(1.6, 1.2); pagef.materials.append(mat("floatp", (0.5, 0.5, 0.5), 0.8, image=sum_tex(tpath("float.png"), ("−3 × 2 = −6", "5 m = 500 cm"), True), estr=0.3))
FLOATS = [(inst(pagef, None, (SX + x, y, .12), (-math.pi / 2 + .05, 0, a)), y) for x, y, a in ((-3.6, 9, .4), (-1.0, 15, -.7), (5.5, 17, 1.1))]

# ---------------------------------------------------------------- lights and camera
def light(name, kind, color, energy, loc, size=1.0, aim=(0, 0, 4)):
    l = bpy.data.lights.new(name, kind); l.color = color; l.energy = energy
    if kind == "AREA": l.size = size
    if kind == "SUN": l.angle = .05
    o = bpy.data.objects.new(name, l); S.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); return o
KEY = light("key", "AREA", (0.5, 0.85, 1.0), 1600, (-9, -13, 15), 6)
RIM = light("rim", "AREA", (0.25, 0.4, 1.0), 2500, (8, 9, 12), 4)
RIM2 = light("rim2", "AREA", (0.6, 0.2, 1.0), 900, (-11, 5, 4), 3)
TOPL = light("top", "AREA", (0.3, 0.8, 0.95), 2200, (0, 0, 24), 16, (0, 0, 0))
SUNL = light("sun", "SUN", (1.0, 0.72, 0.4), 0.0, (SX, 40, 12), aim=(SX, 0, 0))
camd = bpy.data.cameras.new("c"); CAM = bpy.data.objects.new("c", camd); S.collection.objects.link(CAM); S.camera = CAM
def look(pos, tgt, lens, shake=0.0, t=0.0, roll=0.0, focus=None, fstop=None):
    p = Vector(pos) + Vector((noise.noise(Vector((t * 9, 0, 0))), noise.noise(Vector((0, t * 9, 3))), noise.noise(Vector((5, 0, t * 9))))) * shake
    q = (Vector(tgt) - p).to_track_quat("-Z", "Y") @ Quaternion((0, 0, 1), roll)
    CAM.location = p; CAM.rotation_mode = "QUATERNION"; CAM.rotation_quaternion = q; camd.lens = lens
    camd.dof.use_dof = fstop is not None
    if fstop: camd.dof.focus_distance = focus; camd.dof.aperture_fstop = fstop

def water(low, top, sunc, rip, sun, fog=None, den=.018, t=0.0):
    W_LOW.outputs[0].default_value = (*low, 1); W_TOP.outputs[0].default_value = (*top, 1); W_SUNC.outputs[0].default_value = (*sunc, 1)
    W_STEEP.outputs[0].default_value = 1.5; W_RIP.outputs[0].default_value = rip; W_SUN.outputs[0].default_value = sun; W_PHASE.outputs[0].default_value = t * .25
    F_COL.outputs[0].default_value = (*(fog or low), 1); F_DEN.outputs[0].default_value = den

def set_puff(o, pos, size, color, alpha, roll):
    o.hide_render = alpha < .012 or size < .05
    o.location = pos; o.scale = (size, size, size)
    o.rotation_quaternion = CAM.rotation_quaternion @ Quaternion((0, 0, 1), roll); o.color = (*color, alpha)

def drift(t, clarity, cam_pos):
    for o, r in SNOW:
        o.location = (-18 + r[0] * 36 + math.sin(t * .7 + r[3] * 6) * .3, -20 + r[1] * 36, (r[2] * 16 - t * (.12 + r[3] * .25)) % 16)
        s = .008 + r[4] ** 3 * .028; o.scale = (s, s, s)
        o.hide_render = (Vector(o.location) - cam_pos).length < 1.6
    for o, r in BUBBLES:
        o.location = (-13 + r[0] * 26 + math.sin(t * 2.2 + r[3] * 9) * .22, -13 + r[1] * 22, (r[2] * 16 + t * (.9 + r[3] * 1.4)) % 16)
        s = .03 + r[4] ** 3 * .2; o.scale = (s, s, s)
        o.hide_render = (Vector(o.location) - cam_pos).length < 2.0
    for o, r in LEAVES:
        side = -1 if r[0] < .5 else 1
        o.location = (side * (6.5 + r[1] * 7) + math.sin(t * .5 + r[5] * 6), -2 + r[2] * 14, (r[3] * 14 - t * (.25 + r[4] * .3)) % 14 + .5)
        o.rotation_euler = (math.sin(t * .8 + r[5] * 6) * .7, t * .3 + r[4] * 6, math.sin(t * .6 + r[1] * 6) * .9)
    for o, ph in WEEDS: o.rotation_euler = (math.sin(t * .9 + ph) * .07, math.sin(t * 1.2 + ph) * .1, 0)

def haze(t, amount, color):
    """slow ink banks far behind"""
    for i, (o, r) in enumerate(HAZE):
        a = -1.6 + r[0] * 3.2; d = 13 + r[1] * 16
        set_puff(o, (math.sin(a) * d + math.sin(t * .2 + r[5] * 6) * 1.2, math.cos(a) * d * .9 + 3, 1 + r[2] * 10), 3.5 + r[3] * 4.5, color, amount * (.35 + r[4] * .5), r[6] * 6 + t * (r[7] - .5) * .12)

INK = (0.0035, 0.002, 0.016); INK2 = (0.012, 0.006, 0.06)

def set_scene(f):
    t = f / FPS
    for o in RINGS: o.hide_render = True
    for tr in TRAILS:
        for o in tr: o.hide_render = True
    for o, *_ in SYMS: o.hide_render = True
    for o, _ in EXTRA: o.hide_render = True
    for o, _ in BLOOM: o.hide_render = True
    MINUS.hide_render = True; ML.energy = 0
    PEN.location = (0, 0, -60)
    for tk in TICKS: tk.update(p=0)
    for tb, _, _ in RISE: tb.update(p=0)
    SEA.hide_render = True; SUNL.data.energy = 0
    for o, _ in FLOATS: o.hide_render = True
    WAVER.update(p=0)
    KEY.data.energy, RIM.data.energy, RIM2.data.energy, TOPL.data.energy = 1600, 2500, 900, 2200
    KEY.data.color = (0.5, 0.85, 1.0); TOPL.data.color = (0.3, 0.8, 0.95)
    for mpp, kv, c0 in CAUS:
        mpp.inputs["Location"].default_value = (t * .5 + math.sin(t * .7) * .4, t * .32, 0); kv.outputs[0].default_value = c0
    for o in KRAK.children_recursive: o.hide_render = False
    KRAK.location = (0, 0, 0); HEAD.rotation_euler = (0, math.sin(t * .65) * .05, math.sin(t * .5) * .05); HEAD.location = (0, .1, 1.35 + Z0 + math.sin(t * 1.1) * .18)
    for pu in PUPILS: pu.scale = (1, 1, 1); pu.location.x = EX * (-1 if pu is PUPILS[0] else 1)
    for _, a, b, _s in PAPERS: a.hide_render = False; b.hide_render = True
    LAB_X.hide_render = False; LAB_V.hide_render = True
    mouth(0)
    DEEP, MID, SC = (0.0022, 0.009, 0.03), (0.008, 0.075, 0.15), (0.25, 0.75, 1.0)

    if f < ENTF:                                   # ---------------- the entrance
        water(DEEP, MID, SC, .35, .25, t=t)
        SUNDIR.default_value = Vector((.1, .55, .83)).normalized()
        show_kraken = t >= 6.85
        if not show_kraken:
            for o in KRAK.children_recursive: o.hide_render = True
        if t < 2.55:                               # one minus sign sinks past the lens
            k = t / 2.55
            cp = vl((0, -17, 10.6), (0, -16.2, 9.8), k)
            look(cp, vl((0, -8, 10.4), (0, -7, 6.5), smooth(1.2, 2.55, t)), 34, .012, t, focus=3.4, fstop=.45)
            MINUS.hide_render = False; MINUS.scale = (.7, .7, .7)
            bpy.context.view_layer.update(); R_ = CAM.rotation_quaternion
            MINUS.location = CAM.location + R_ @ Vector((.45 - .55 * k + math.sin(t * 2.3) * .1, lerp(.3, -.34, k), -3.4))
            MINUS.rotation_euler = (.35 * math.sin(t * 2), -.55 + t * .42, .5 * math.sin(t * 1.4))
            ML.energy = 90; MLo.location = MINUS.location + Vector((0, -.6, .3))
            KEY.data.energy = 500
        elif t < 4.6:                              # wide: it lands on the giant notebook, and ink blooms
            k = smooth(2.55, 4.6, t)
            look(vl((-9, -23, 14.5), (-4.5, -19, 9.5), k), vl((0, -3.5, .5), (0, -2, 2.2), k), 30, .008, t)
            d = smooth(2.55, 3.35, t)
            MINUS.hide_render = t > 3.75
            MINUS.location = (math.sin(t * 3) * .2 * (1 - d), -4.0, lerp(8.0, page_z(.9, -4) + .35, d))
            MINUS.rotation_euler = (lerp(.6, math.pi / 2, d), lerp(-.6, .15, d), lerp(.5, 0, d)); MINUS.scale = (1.5, 1.5, 1.5)
            ML.energy = 260 * (1 - smooth(3.4, 3.8, t)); MLo.location = MINUS.location + Vector((0, 0, 1.0))
        elif t < 6.85:                             # low among the tentacles as they rise one at a time
            k = smooth(4.6, 6.85, t)
            look(vl((.6, -9.6, 1.5), (-.4, -11.0, 2.3), k), vl((-2.6, -2, 3.6), (1.0, 0, 5.2), k), 21, .02 + sum(.12 * math.exp(-(t - t0) * 9) for _, t0, _ in RISE if t >= t0), t, roll=lerp(-.06, .05, k))
            for i, (tb, t0, base_) in enumerate(RISE):
                p = smooth(t0 - .05, t0 + .95, t)
                tb.update(t, .5, p, phase=i * 1.7)
            KEY.data.energy = 1100; TOPL.data.energy = 3200
        elif t < 8.0:                              # silence; a huge eye opens
            op = smooth(7.45, 7.65, t)
            dim = smooth(6.85, 7.0, t)
            water((0.001, 0.003, 0.012), (0.003, 0.025, 0.06), SC, .15, .05, den=.03, t=t)
            KEY.data.energy = 130 + 500 * op; RIM.data.energy = 500 + 1500 * op; TOPL.data.energy = 300; RIM2.data.energy = 500
            HEAD.location = (0, .1, 1.35 + Z0); HEAD.rotation_euler = (0, 0, 0)
            kraken(t, .2)
            for pu, s in zip(PUPILS, (-1, 1)):
                pu.scale = (lerp(1.3, 1.0, smooth(7.65, 7.95, t)), 1, lerp(2.2, 1.0, smooth(7.6, 7.85, t)))
                pu.location.x = s * EX + .09 * smooth(7.8, 7.9, t) * -s
            k = smooth(6.85, 8.0, t)
            ez = 1.35 + Z0 + EZ
            look(vl((4.6, -10.0, ez - .7), (3.0, -7.8, ez - .3), k), (.75, -.9, ez + .05), 56, .002 + .06 * math.exp(-max(0, t - 7.45) * 7) * (t > 7.45), t)
            eyes(op, .25 + 2.0 * op)
            mouth(0)
        elif t < 8.55:                             # the quiet beat: it draws back and takes a breath
            k = smooth(8.0, 8.5, t)
            water((0.001, 0.004, 0.016), (0.004, 0.035, 0.085), SC, .2, .08, den=.025, t=t)
            KEY.data.energy = 800; RIM.data.energy = 2600; TOPL.data.energy = 900
            KRAK.location = (0, 1.7 * k, .25 * k)
            HEAD.location = (0, .1, 1.35 + Z0 + .25 * k); HEAD.rotation_euler = (-.1 * k, 0, 0)
            kraken(t * .4, .16)
            eyes(1.0 - .5 * k, 1.6)
            mouth(0)
            look(vl((0, -14.0, 4.8), (0, -13.2, 4.8), k), (0, 0, 5.6), 33, 0.0, t)
        elif t < 9.55:                             # THE ROAR: it lunges at the lens, mouth wide open
            a_ = smooth(8.55, 8.72, t); over = math.sin(max(0, t - 8.72) * 13) * math.exp(-max(0, t - 8.72) * 5) * (t > 8.72)
            m = smooth(8.55, 8.68, t) * (1 + .09 * math.sin(t * 34) * (t > 8.68))
            KEY.data.energy = 2600; RIM.data.energy = 4200; RIM2.data.energy = 1800
            KRAK.location = (0, lerp(1.7, -2.7, a_) - .35 * over, lerp(.25, 0, a_))
            HEAD.location = (0, .1, 1.35 + Z0 + .35 * a_); HEAD.rotation_euler = (-.1 * (1 - a_) - .06 * a_ + .03 * over, .02 * math.sin(t * 41), .025 * math.sin(t * 29))
            kraken(t * 1.8, .75, spread=a_)
            eyes(1.0, 2.0, angry=1.6)
            mouth(m)
            k = smooth(8.55, 9.55, t)
            sh = .26 * math.exp(-max(0, t - 8.66) * 2.6) * (t > 8.6) + .015
            look(vl((.9, -12.4, 3.5), (.35, -11.7, 3.7), k), (0, -2.6, 5.05), lerp(27, 29, k), sh, t, roll=lerp(-.08, -.02, k))
        else:                                      # pull back: the whole Kraken, the hero shot
            k = smooth(9.55, 10.15, t)
            kraken(t, .45)
            KRAK.location = (0, lerp(-1.6, 0, k), 0)
            HEAD.location = (0, .1, 1.35 + Z0 + math.sin(t * 1.1) * .12); HEAD.rotation_euler = (-.04 * (1 - k), math.sin(t * .65) * .05, math.sin(t * .5) * .05)
            eyes(1.0, 2.2, angry=1.3)
            mouth(lerp(.75, .34, smooth(9.55, 10.3, t)))
            look(vl((-2.6, -17.5, 2.4), (-.3, -21.5, 4.2), k), vl((0, -1, 5.2), (0, 0, 4.6), k), lerp(32, 37, k), .09 * math.exp(-(t - 9.55) * 7), t, roll=lerp(.05, 0, k))
    else:                                          # ---------------- the defeat
        u = t - ENT
        clear = smooth(4.7, 6.3, u)
        water(tuple(lerp(a, b, clear) for a, b in zip(DEEP, (0.008, 0.085, 0.18))), tuple(lerp(a, b, clear) for a, b in zip(MID, (0.035, 0.31, 0.5))),
              tuple(lerp(a, b, clear) for a, b in zip(SC, (0.85, 0.8, 0.6))), lerp(.35, .5, clear), lerp(.25, .5, clear), den=lerp(.018, .014, clear), t=t)
        SUNDIR.default_value = Vector((0, .5, .86)).normalized()
        TOPL.data.color = tuple(lerp(a, b, clear) for a, b in zip((0.3, 0.8, 0.95), (1.0, 0.82, 0.52))); TOPL.data.energy = 2200 + 3000 * clear
        KEY.data.color = tuple(lerp(a, b, clear) for a, b in zip((0.5, 0.85, 1.0), (1.0, 0.88, 0.68))); KEY.data.energy = 1600 + 900 * clear
        calm = smooth(3.4, 5.2, u)
        hits = [smooth(x, x + .06, u) for x in TICK_T]
        jolt = sum(math.exp(-(u - x) * 7) for x in TICK_T if u >= x)
        kraken(t, lerp(.55, .22, calm), droop=calm * 2.0, wave_front=smooth(5.0, 5.6, u))
        HEAD.location = (0, .1, 1.35 + Z0 - .5 * calm + math.sin(t * 1.1) * .12 + .12 * jolt * math.sin(u * 45))
        recoil = smooth(.7, 1.3, u) * (1 - smooth(1.6, 2.2, u))
        HEAD.rotation_euler = (.18 * recoil, .06 * jolt * math.sin(u * 30) + .1 * smooth(5.0, 5.8, u), 0)
        closed = smooth(4.7, 5.05, u)
        eyes((1 - closed) * (1 - .25 * calm), lerp(2.2, 1.1, calm), angry=lerp(1, -.4, smooth(2.0, 3.4, u)), happy=closed)
        for i, (e, a, b, s) in enumerate(PAPERS):
            h = hits[0 if s < 0 else 2]; a.hide_render = h > .5; b.hide_render = h <= .5
        LAB_X.hide_render = hits[1] > .5; LAB_V.hide_render = hits[1] <= .5
        # the pen: swoops in, writes three ticks, leaves upward
        if u < 3.45:
            if u < TICK_T[0]:
                k = smooth(.15, 1.75, u)
                p = Vector((9.0, -8, 4.0)).lerp(TICK_AT[0] + Vector((-.9, 0, .15)), k) + Vector((0, -2.2, -.9)) * math.sin(k * math.pi)
                tilt = (0, lerp(1.35, .65, k), 0)
            else:
                tilt = (0, .65, 0)
                for i, x in enumerate(TICK_T):
                    if u >= x: cur = i
                i = cur; k = (u - TICK_T[i]) / .3
                if k <= 1:
                    tb = TICKS[i]; j = min(89, int(clamp(k) * 89)); p = Vector(tb.path[j])
                else:
                    a = Vector(TICKS[i].path[89]); b = TICK_AT[i + 1] + Vector((-.9, 0, .15)) if i < 2 else Vector((12, -6, 16))
                    g = smooth(1, (TICK_T[i + 1] - TICK_T[i]) / .3 if i < 2 else 2.6, k)
                    p = a.lerp(b, g) + Vector((0, -1.2, .8)) * math.sin(g * math.pi)
            PEN.location = p; PEN.rotation_euler = tilt
        for i, x in enumerate(TICK_T):
            if u >= x and u < 3.6: TICKS[i].update(p=clamp((u - x) / .3))
        # the stolen things fly home
        start = Vector((0, -1.6, 4.6 + Z0 * .25))
        for o, k, goal in SYMS:
            t0 = 3.35 + k * .09; q = clamp((u - t0) / .75)
            if u < t0 or u > 6.6: continue
            e = q * q * (3 - 2 * q)
            def at(e): return start.lerp(goal, e) + Vector((math.sin(k * 2.3) * 4.0, -1.0, 5.0 + (k % 3))) * math.sin(e * math.pi) * (1 - e * .3)
            o.hide_render = False; o.location = at(e)
            o.rotation_euler = (math.radians(90) * (1 - e) + math.radians(22) * e, (1 - e) * (k - 3.5) * 2.2, 0)
            pop = 1 + .5 * math.exp(-max(0, u - t0 - .75) * 9) * (q >= 1); s = lerp(.5, 1.0, e) * pop; o.scale = (s, s, s)
            if q < 1:
                for j, d in enumerate(TRAILS[k]):
                    e2 = max(0, e - (j + 1) * .028); d.hide_render = False; d.location = at(e2); r = .1 * (1 - j / 10); d.scale = (r, r, r)
            else:
                a = u - t0 - .75
                if a < .45:
                    rg = RINGS[k]; rg.hide_render = False; rg.location = goal + Vector((0, 0, -.1)); s = .3 + a * 3.2; rg.scale = (s, s, 1 - a * 2)
        for i, (o, r) in enumerate(EXTRA):
            t0 = 3.3 + r[0] * .7; q = (u - t0) / (.9 + r[1] * .5)
            if not 0 < q < 1: continue
            a = -1.4 + r[2] * 2.8; goal = Vector((math.sin(a) * (8 + r[3] * 8), -3 + r[4] * 16, .4))
            o.hide_render = False; e = q ** 1.5
            o.location = start.lerp(goal, e) + Vector((0, 0, 4 + r[5] * 5)) * math.sin(q * math.pi)
            o.rotation_euler = (math.pi / 2 + math.sin(u * 9 + i) * .4, q * 7 * (r[1] - .5), a * .3); s = 1 - max(0, q - .8) * 5; o.scale = (s, s, s)
        if u < 1.75:                               # the pen arrives
            k = smooth(0, 1.75, u)
            look(vl((6.5, -19.5, 1.8), (3.0, -20.5, 3.6), k), vl((0, 0, 6.4), (-.6, 0, 5.9), k), lerp(30, 35, k), .015 + .07 * math.exp(-((u - .9) / .3) ** 2), t, roll=lerp(-.06, 0, k))
        elif u < 3.4:                              # three ticks
            k = smooth(1.75, 3.4, u)
            look(vl((-1.0, -21.0, 5.8), (.5, -19.0, 5.6), k), (0, -1.5, 5.7), 40, .05 * jolt, t)
        elif u < 4.9:                              # high up: the symbols go back where they belong
            k = smooth(3.4, 4.9, u)
            look(vl((3.0, -28.0, 19.5), (-1.0, -26.5, 18.0), k), vl((0, -1.9, 4.0), (0, -4.4, 2.4), k), 30, .01, t)
        elif u < 6.0:                              # quiet: it closes its eyes, the water clears
            k = smooth(4.9, 6.0, u)
            look(vl((-4.6, -17.6, 5.2), (-3.0, -19.0, 5.8), k), (0, -.5, 5.5), 39, .004, t)
        elif u < 7.0:                              # up, towards the light
            k = smooth(6.0, 7.05, u) ** 1.3
            look(vl((-1.0, -17, 6), (0, -8, 25), k), vl((0, 0, 6), (0, -2, 40), smooth(6.0, 6.6, u)), 26, .01, t)
        else:                                      # above the water, in the sun
            k = smooth(7.0, 8.0, u)
            water((0.9, 0.28, 0.06), (0.015, 0.09, 0.45), (1.0, 0.5, 0.12), 0.0, 1.1, fog=(0.7, 0.3, 0.15), den=0.003, t=t)
            SUNDIR.default_value = Vector((-.12, 1, .08)).normalized(); W_STEEP.outputs[0].default_value = 6.0
            for o in KRAK.children_recursive: o.hide_render = True
            SEA.hide_render = False; SUNL.data.energy = 2.5
            SEA.location = (0, -((t * .6) % 1.0), 0)
            for o, _ in SNOW + BUBBLES + LEAVES + HAZE: o.hide_render = True
            for i, (o, y) in enumerate(FLOATS): o.hide_render = False; o.location.z = .2 + wz(o.location.x - SX, y) + .05 * math.sin(t * 2 + i)
            WAVER.update(t * 2.6, .55, smooth(7.0, 7.6, u))
            look(vl((SX, -5, .9), (SX, -6.5, 3.0), k), vl((SX, 12, 2.4), (SX, 12, 2.0), k), 34, .003, t)
            return
    cp = CAM.location.copy()
    drift(t, 0, cp)
    if f < ENTF and 8.0 <= t < 9.75:
        for o, _ in SNOW + BUBBLES + LEAVES:
            if o.location.y < 1 and abs(o.location.x) < 6: o.hide_render = True
        if t >= 8.6:
            for i, (o, r) in enumerate(BUBBLES[:44]):
                a = r[0] * 6.283; d = 2.9 + (t - 8.6) * (7 + 9 * r[1])
                o.location = (math.cos(a) * d * 1.35, -4.2 - (t - 8.6) * 2 * r[2], 4.6 + math.sin(a) * d * .8); s = .05 + r[3] * .17; o.scale = (s, s, s); o.hide_render = False
    # ink
    if f < ENTF:
        hz = .15 if t < 2.55 else lerp(.15, .75, smooth(2.8, 4.4, t))
        haze(t, hz, INK2)
        if 3.25 < t < 4.6:
            for i, (o, r) in enumerate(BLOOM):
                t0 = 3.27 + r[0] * .4; g = smooth(t0, t0 + .75, t)
                a = r[1] * 6.283; d = (r[2] ** .6) * 8.5 * g
                pos = (math.cos(a) * d, -4.0 + math.sin(a) * d * .8, .7 + r[3] * 3.6 * g)
                set_puff(o, pos, (1.2 + r[4] * 3.0) * g, INK if i % 3 else INK2, .96 * smooth(t0, t0 + .15, t), r[5] * 6 + (r[6] - .5) * t * 1.2)
        elif 4.6 <= t < 6.85:
            for i, (tb, t0, base_) in enumerate(RISE):
                for j in range(6):
                    o, r = BLOOM[i * 6 + j]; g = smooth(t0 - .2, t0 + .7, t)
                    a = j * 1.05 + r[0]
                    set_puff(o, base_ + Vector((math.cos(a) * 1.7 * g, math.sin(a) * 1.3 * g, 1.3 + r[1] * 1.3 * g)), (.8 + r[2] * 1.3) * (.3 + g), INK if j % 2 else INK2, .9 * smooth(t0 - .2, t0, t), r[3] * 6 + t * (r[4] - .5))
        elif t >= 6.85:
            op = smooth(8.55, 9.0, t)
            for i, (o, r) in enumerate(BLOOM):
                side = -1 if i % 2 else 1
                if t < 8.0 and i < 18: pos = (side * (2.6 + r[0] * 4), 1.5 + r[1] * 3, r[2] * 9)
                elif t < 8.0: continue
                else: pos = (side * (4.0 + r[0] * 5 + op * 3.0), -1.0 + r[1] * 7, .3 + r[2] * 2.4 - op * .5 + (6 * r[3] if i % 5 == 0 else 0))
                set_puff(o, pos, 1.2 + r[4] * 2.2 + op, INK if i % 3 else INK2, .9 - .35 * op, r[5] * 6 + t * (r[6] - .5) * .5)
    else:
        u = t - ENT
        clear = smooth(4.3, 5.9, u)
        col = tuple(lerp(a, b, clear) for a, b in zip(INK2, (0.22, 0.75, 0.85)))
        haze(t, .7 * (1 - smooth(4.6, 6.2, u)), col)
        for i, (o, r) in enumerate(BLOOM):
            side = -1 if i % 2 else 1
            pos = (side * (4.5 + r[0] * 6 + u * .25), -.5 + r[1] * 8, .3 + r[2] * 2.2 + clear * 3 * r[3])
            set_puff(o, pos, (1.1 + r[4] * 2.3) * (1 + clear * .5), col, .85 * (1 - smooth(4.8 + r[5] * .6, 6.0 + r[5] * .6, u)), r[6] * 6 + t * (r[7] - .5) * .5)

def render(f, path=None, pct=100, samples=5):
    MINUS.scale = (1, 1, 1)
    set_scene(f)
    S.render.resolution_percentage = pct; C.samples = samples
    S.render.filepath = path or os.path.join(OUT, "%04d.png" % f)
    bpy.ops.render.render(write_still=True)

if __name__ == "__main__":
    mode = sys.argv[1]
    if mode == "stills":
        import time
        for f in map(int, sys.argv[2:]):
            t0 = time.time(); render(f, os.path.join(HERE, "still_%04d.png" % f)); print("STILL", f, round(time.time() - t0, 1), flush=True)
    else:
        a, b = int(sys.argv[2]), min(int(sys.argv[3]), TOTAL)
        step, offs = (int(sys.argv[4]), int(sys.argv[5])) if len(sys.argv) > 4 else (1, 0)
        for f in range(a + offs, b, step):
            p = os.path.join(OUT, "%04d.png" % f)
            if not os.path.exists(p):
                render(f, p + ".tmp.png"); os.replace(p + ".tmp.png", p); print("FRAME", f, flush=True)
