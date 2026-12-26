"""The Distraction Dragon: entrance and defeat films. Original art, built by code, rendered with Cycles on CPU.
   python film.py stills 40 200 ...   |   python film.py render 0 456 [first step]
Set: a crystal cave whose hoard is hundreds of plain glowing phone screens.
The dragon is the one in boss-3d.js (BUILD.dragon), modelled in the same y-up coordinates and stood up by C."""
import bpy, bmesh, math, os, random, sys
from mathutils import Vector, Matrix, Euler, noise
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "raw"); TEX = os.path.join(HERE, "tex")
os.makedirs(OUT, exist_ok=True); os.makedirs(TEX, exist_ok=True)
FPS = 24
ENTF, DEFF = 270, 204
ENT = ENTF / FPS
TOTAL = ENTF + DEFF
W, H = 1024, 428
FONT = "/usr/share/fonts/truetype/dejavu/"
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def smooth(a, b, x):
    u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u)
def lerp(a, b, u): return a + (b - a) * u
def vl(a, b, u): return Vector(a).lerp(Vector(b), u)
def V(*a): return Vector(a)
def lin(h):
    def c(v):
        v /= 255.0
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return (c(h >> 16 & 255), c(h >> 8 & 255), c(h & 255))

# ---------------------------------------------------------------- scene
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
S.render.engine = "CYCLES"
C_ = S.cycles
C_.device = "CPU"; C_.samples = 10; C_.use_adaptive_sampling = True; C_.adaptive_threshold = 0.1; C_.use_denoising = True
C_.max_bounces = 4; C_.transmission_bounces = 2; C_.glossy_bounces = 2; C_.diffuse_bounces = 2; C_.transparent_max_bounces = 4
C_.caustics_reflective = False; C_.caustics_refractive = False; C_.sample_clamp_indirect = 4.0
S.render.resolution_x, S.render.resolution_y = W, H
S.render.use_persistent_data = True
S.render.image_settings.file_format = "PNG"
S.view_settings.view_transform = "AgX"
S.view_settings.look = "AgX - Medium High Contrast"
world = bpy.data.worlds.new("w"); S.world = world; world.use_nodes = True
bg = world.node_tree.nodes["Background"]; bg.inputs["Color"].default_value = (0.004, 0.003, 0.011, 1)

# ---------------------------------------------------------------- materials
def mat(name, color, rough=0.45, emit=None, estr=0.0, coat=0.0, metal=0.0, sample=False):
    m = bpy.data.materials.new(name); m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*color, 1); p.inputs["Roughness"].default_value = rough
    p.inputs["Coat Weight"].default_value = coat; p.inputs["Coat Roughness"].default_value = 0.1
    p.inputs["Metallic"].default_value = metal
    if emit:
        p.inputs["Emission Color"].default_value = (*emit, 1); p.inputs["Emission Strength"].default_value = estr
    if not sample: m.cycles.emission_sampling = "NONE"
    return m

def math_node(t, op, a=None, b=None):
    n = t.nodes.new("ShaderNodeMath"); n.operation = op
    for i, v in enumerate((a, b)):
        if v is None: continue
        if isinstance(v, (int, float)): n.inputs[i].default_value = v
        else: t.links.new(v, n.inputs[i])
    return n.outputs[0]

def scaly(name, c1, c2, scale, uvmap=False, rough=0.34, strength=0.75, rim=lin(0x8affb4), rimk=0.5):
    """Dragon hide: bumped scales, two greens in patches, and a soft rim of its own light."""
    m = mat(name, c1, rough, coat=0.35); t = m.node_tree; p = t.nodes["Principled BSDF"]
    tc = t.nodes.new("ShaderNodeTexCoord"); src = tc.outputs["UV" if uvmap else "Object"]
    vo = t.nodes.new("ShaderNodeTexVoronoi"); vo.inputs["Scale"].default_value = scale; t.links.new(src, vo.inputs["Vector"])
    height = math_node(t, "SUBTRACT", 1.0, math_node(t, "POWER", vo.outputs["Distance"], 2.0))
    bu = t.nodes.new("ShaderNodeBump"); bu.inputs["Strength"].default_value = strength; bu.inputs["Distance"].default_value = 0.16
    t.links.new(height, bu.inputs["Height"]); t.links.new(bu.outputs[0], p.inputs["Normal"])
    nz = t.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = scale * .16; t.links.new(src, nz.inputs["Vector"])
    fac = math_node(t, "MULTIPLY", math_node(t, "SUBTRACT", nz.outputs["Fac"], 0.4), 4.0); fac.node.use_clamp = True
    mx = t.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.inputs["A"].default_value = (*c2, 1); mx.inputs["B"].default_value = (*c1, 1)
    t.links.new(fac, mx.inputs["Factor"])
    mx2 = t.nodes.new("ShaderNodeMix"); mx2.data_type = "RGBA"; mx2.blend_type = "MULTIPLY"; mx2.inputs["Factor"].default_value = 0.6
    shade = t.nodes.new("ShaderNodeValToRGB"); e = shade.color_ramp.elements; e[0].position = 0.35; e[0].color = (1, 1, 1, 1); e[1].position = 0.95; e[1].color = (0.25, 0.3, 0.35, 1)
    t.links.new(vo.outputs["Distance"], shade.inputs[0])
    t.links.new(mx.outputs["Result"], mx2.inputs["A"]); t.links.new(shade.outputs[0], mx2.inputs["B"]); t.links.new(mx2.outputs["Result"], p.inputs["Base Color"])
    lw = t.nodes.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = 0.22
    p.inputs["Emission Color"].default_value = (*rim, 1)
    t.links.new(math_node(t, "MULTIPLY", math_node(t, "POWER", lw.outputs["Facing"], 4.0), rimk), p.inputs["Emission Strength"])
    return m

SKIN = scaly("skin", lin(0x22b088), lin(0x0f6a5c), 4.2)
SKIN_T = scaly("skintube", lin(0x22b088), lin(0x0f6a5c), 1.0, uvmap=True)
HEADS = scaly("headskin", lin(0x25b890), lin(0x128068), 5.5, strength=0.45)
BELLY = mat("belly", lin(0xf4d868), 0.42, coat=0.3, emit=lin(0xc89a30), estr=0.05)
HORN = mat("horn", lin(0xfff0c8), 0.25, coat=0.6)
TOOTH = mat("tooth", lin(0xfffdf0), 0.22, emit=(0.8, 0.8, 0.7), estr=0.25)
WING = mat("wing", lin(0x8a48d8), 0.5, emit=lin(0x4a1c90), estr=0.28)
SPIKE = mat("spike", lin(0x9a58e8), 0.35, coat=0.5, emit=lin(0x5a28a8), estr=0.25)
BONE = mat("bone", lin(0x2fc090), 0.3, coat=0.6)
DARKG = mat("darkg", lin(0x0a4a44), 0.45, coat=0.3)
TONGUE = mat("tongue", lin(0x8a1c3c), 0.4, emit=lin(0xff5a20), estr=0.2)
BLACK = mat("black", (0.002, 0.004, 0.003), 0.15, coat=1.0)
EYE = mat("eye", lin(0xffe24a), 0.3, emit=lin(0xffd21c), estr=2.2)
GLINT = mat("glint", (1, 1, 1), 0.3, emit=(1, 1, 1), estr=8)
PLUG = mat("plug", lin(0xe8ecf8), 0.25, coat=0.8)
PRONG = mat("prong", lin(0xffc848), 0.25, metal=1.0, emit=lin(0xffc848), estr=0.3)
FLAME_M = mat("flame", (1.0, 0.6, 0.2), 0.5, emit=(1.0, 0.45, 0.1), estr=9)
WAX = mat("wax", (0.75, 0.6, 0.42), 0.45, emit=(1.0, 0.5, 0.2), estr=0.12)
ROCK = mat("rock", (0.022, 0.016, 0.045), 0.6)
MOUND = mat("mound", (0.008, 0.007, 0.02), 0.4)
def bumpy(m, scale, strength, dist=0.5):
    t = m.node_tree; p = t.nodes["Principled BSDF"]
    g = t.nodes.new("ShaderNodeNewGeometry"); n = t.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = scale; n.inputs["Detail"].default_value = 4
    b = t.nodes.new("ShaderNodeBump"); b.inputs["Strength"].default_value = strength; b.inputs["Distance"].default_value = dist
    t.links.new(g.outputs["Position"], n.inputs["Vector"]); t.links.new(n.outputs["Fac"], b.inputs["Height"]); t.links.new(b.outputs[0], p.inputs["Normal"])
bumpy(ROCK, 0.55, 1.0, 1.2)

# the screens: colour and brightness come from each object's own colour (alpha = how lit)
def screen_mat(name, white, gain):
    m = mat(name, (0.004, 0.005, 0.012), 0.12, coat=0.6); t = m.node_tree; p = t.nodes["Principled BSDF"]
    at = t.nodes.new("ShaderNodeAttribute"); at.attribute_type = "OBJECT"; at.attribute_name = "color"
    tc = t.nodes.new("ShaderNodeTexCoord"); sp = t.nodes.new("ShaderNodeSeparateXYZ"); t.links.new(tc.outputs["Generated"], sp.inputs[0])
    grad = math_node(t, "ADD", 0.35, math_node(t, "MULTIPLY", sp.outputs["Y"], 0.9))
    mx = t.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.inputs["Factor"].default_value = white; mx.inputs["B"].default_value = (1, 1, 1, 1)
    t.links.new(at.outputs["Color"], mx.inputs["A"]); t.links.new(mx.outputs["Result"], p.inputs["Emission Color"])
    s = math_node(t, "MULTIPLY", at.outputs["Alpha"], gain)
    t.links.new(s if white else math_node(t, "MULTIPLY", s, grad), p.inputs["Emission Strength"])
    return m
SCREEN = screen_mat("screen", 0.0, 1.9)
BAR = screen_mat("bar", 0.62, 2.6)
CASE = mat("case", (0.03, 0.035, 0.06), 0.22, metal=0.6, coat=0.5)

# ---------------------------------------------------------------- mesh helpers
def link(o): S.collection.objects.link(o); return o
def obj(name, me, m=None):
    if m is not None and not me.materials: me.materials.append(m)
    return link(bpy.data.objects.new(name, me))
def done(bm, name, smoothed=True):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    if smoothed:
        for p in me.polygons: p.use_smooth = True
    return me
def ball(bm, r, p=(0, 0, 0), s=(1, 1, 1), sub=3, mi=0, rot=None):
    vs = bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)["verts"]
    R = rot.to_matrix() if rot else Matrix.Identity(3)
    for v in vs: v.co = R @ Vector((v.co.x * s[0], v.co.y * s[1], v.co.z * s[2])) + Vector(p)
    for f in {f for v in vs for f in v.link_faces}: f.material_index = mi
def cone(bm, r, h, p, d=(0, 1, 0), seg=8, mi=0, r2=0.0):
    vs = bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r2, depth=h)["verts"]
    q = Vector(d).normalized().to_track_quat("Z", "Y")
    for v in vs: v.co = q @ v.co + Vector(p)
    for f in {f for v in vs for f in v.link_faces}: f.material_index = mi
def slab(bm, pts, th, p=(0, 0, 0), mi=0, rot=None):
    """A flat shape in the XY plane, given a thickness."""
    R = rot.to_matrix() if rot else Matrix.Identity(3)
    a = [bm.verts.new(R @ Vector((x, y, th / 2)) + Vector(p)) for x, y in pts]
    b = [bm.verts.new(R @ Vector((x, y, -th / 2)) + Vector(p)) for x, y in pts]
    fs = [bm.faces.new(a), bm.faces.new(b[::-1])]
    for i in range(len(pts)): fs.append(bm.faces.new((a[i], b[i], b[(i + 1) % len(pts)], a[(i + 1) % len(pts)])))
    for f in fs: f.material_index = mi
def rrect(w, h, r, seg=4):
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(seg + 1):
            a = math.radians(a0 + 90 * i / seg); pts.append((cx + math.cos(a) * r, cy + math.sin(a) * r))
    return pts
def remeshed(me, voxel, m):
    o = obj("tmp", me); md = o.modifiers.new("r", "REMESH"); md.mode = "VOXEL"; md.voxel_size = voxel
    dg = bpy.context.evaluated_depsgraph_get()
    new = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    bpy.data.objects.remove(o)
    new.materials.clear(); new.materials.append(m)
    for p in new.polygons: p.use_smooth = True
    return new

def catmull(P, t):
    n = len(P) - 1; x = clamp(t) * n; i = min(int(x), n - 1); u = x - i
    p0 = P[i - 1] if i > 0 else P[0] * 2 - P[1]; p1 = P[i]; p2 = P[i + 1]; p3 = P[i + 2] if i + 2 <= n else P[n] * 2 - P[n - 1]
    return 0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u)

class Tube:
    """A tapering tube along a spline that can be reshaped every frame."""
    def __init__(self, name, radius, m, n=48, seg=16, uvscale=4.2):
        self.radius, self.n, self.seg = radius, n, seg
        verts = [(0, 0, 0)] * ((n + 1) * seg + 2); faces = []
        for i in range(n):
            for j in range(seg):
                a = i * seg + j; b = i * seg + (j + 1) % seg
                faces.append((a, b, b + seg, a + seg))
        c0, c1 = (n + 1) * seg, (n + 1) * seg + 1
        for j in range(seg):
            faces.append((c0, (j + 1) % seg, j)); faces.append((c1, n * seg + j, n * seg + (j + 1) % seg))
        me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces)
        uv = me.uv_layers.new(name="UVMap").data; li = 0
        for p in me.polygons:
            p.use_smooth = True
            js = [v % seg for v in p.vertices if v < c0]; wrap = js and max(js) == seg - 1 and min(js) == 0
            for k in p.loop_indices:
                v = me.loops[k].vertex_index
                if v >= c0: uv[k].uv = (0, 0); continue
                i, j = divmod(v, seg)
                if wrap and j == 0: j = seg
                uv[k].uv = (j / seg * 5.0 * uvscale, i / n * 7.0 * uvscale)
        self.me = me; self.o = obj(name, me, m); self.P = []; self.frames = []
    def shape(self, pts, rk=1.0):
        P = [Vector(p) for p in pts]; n, seg = self.n, self.seg
        co = [catmull(P, i / n) for i in range(n + 1)]; flat = []; self.frames = []
        side = None
        for i in range(n + 1):
            d = (co[min(i + 1, n)] - co[max(i - 1, 0)]).normalized()
            if side is None:
                side = d.cross(Vector((0, 0, 1)))
                if side.length < .1: side = d.cross(Vector((1, 0, 0)))
            side = (side - d * side.dot(d)).normalized(); up = d.cross(side)
            r = self.radius(i / n) * rk; self.frames.append((co[i], d, side, up, r))
            for j in range(seg):
                a = j / seg * 2 * math.pi
                q = co[i] + (side * math.cos(a) + up * math.sin(a)) * r; flat.extend(q)
        for i in (0, n):
            r = self.radius(i / n) * rk; d = self.frames[i][1]
            flat.extend(co[i] + d * (r * .6 if i else -r * .6))
        self.me.vertices.foreach_set("co", flat); self.me.update()
    def at(self, t): return self.frames[int(round(clamp(t) * self.n))]

# ---------------------------------------------------------------- the dragon (site coordinates, y up, +z to the front)
C = Matrix.Rotation(math.pi / 2, 4, "X") @ Matrix.Translation((0, 4.9, 0))
def T(x, y, z): return Matrix.Translation((x, y, z))
def RX(a): return Matrix.Rotation(a, 4, "X")
def RY(a): return Matrix.Rotation(a, 4, "Y")
def RZ(a): return Matrix.Rotation(a, 4, "Z")
DRAGON = []                                        # every dragon object, to hide it
def dr(o): DRAGON.append(o); return o
BODY, HEAD, JAW = [], [], []                       # (object, local matrix)

def build_body():
    bm = bmesh.new()
    ball(bm, 2.1, (0, -2.0, -.15), (1.08, 1.18, .9), 4)
    ball(bm, 1.25, (0, -.95, .05), (1.1, 1, .9))
    for s in (-1, 1):
        ball(bm, 1.1, (s * 1.95, -3.7, .4), (1, 1.15, 1.2), 4)
        ball(bm, .62, (s * 2.25, -4.6, 1.45), (1.25, .62, 1.5))
        ball(bm, .6, (s * 1.6, -.95, .9))
        for i in range(11):                         # the arm, to the claws round the timer
            u = i / 10
            p = V(s * 1.6, -.95, 1.0).lerp(V(s * 2.2, -1.75, 2.0), u).lerp(V(s * 2.2, -1.75, 2.0).lerp(V(s * 1.4, -2.05, 2.7), u), u)
            ball(bm, lerp(.52, .32, u), p, sub=2)
        ball(bm, .44, (s * 1.45, -2.05, 2.7), (1, 1.2, .9))
    ball(bm, .9, (0, -3.5, -1.2), (1.1, .9, 1.2))
    BODY.append((dr(obj("body", remeshed(done(bm, "b0"), 0.085, SKIN))), Matrix()))
    bm = bmesh.new()
    for i in range(6):
        y = -3.6 + i * .56; w = 1.25 - abs(i - 2.5) * .13
        ball(bm, 1.0, (0, y, 1.53 + math.sin((i + .5) / 6.5 * math.pi) * .5), (w, .25, .42))
    for s in (-1, 1):
        for i in (-1, 0, 1):
            cone(bm, .17, .7, (s * 2.25 + i * .42, -4.85, 2.45), (0, -.18, 1), mi=1)
            cone(bm, .13, .66, (s * 1.08, -2.0 + i * .4, 2.98), (-s, 0, .15), mi=1)
    me = done(bm, "bel"); me.materials.append(BELLY); me.materials.append(HORN)
    BODY.append((dr(obj("bellyclaws", me)), Matrix()))

def build_head():
    bm = bmesh.new()
    ball(bm, 1.05, (0, 0, 0), (1.12, .9, 1), 4)
    ball(bm, .72, (0, -.12, 1.05), (1.05, .72, 1.5), 4)
    ball(bm, .3, (0, .2, 1.95), (1.5, .7, 1))
    for s in (-1, 1): ball(bm, .34, (s * .55, .56, .62), (1.15, .55, 1.0), rot=Euler((0, 0, s * .34)))   # brow
    HEAD.append((dr(obj("head", remeshed(done(bm, "h0"), 0.055, HEADS))), Matrix()))
    bm = bmesh.new()                                                    # 0 horn 1 wing 2 black 3 tooth
    for s in (-1, 1):
        ball(bm, .1, (s * .26, .26, 2.2), sub=2, mi=2)
        hp = [V(s * .5, .6, -.2), V(s * 1.05, 1.45, -.8), V(s * 1.25, 1.7, -1.75), V(s * 1.0, 2.3, -2.2)]
        for i in range(13):
            a, b = catmull(hp, i / 13), catmull(hp, (i + 1) / 13)
            cone(bm, lerp(.29, .03, i / 13), (b - a).length * 1.15, (a + b) / 2, b - a, 10, 0, lerp(.29, .03, (i + 1) / 13))
        frill = [(0, .5), (1.35, .85), (.85, .2), (1.45, -.15), (.8, -.25), (1.0, -.8), (0, -.5)]
        slab(bm, [(s * x, y) for x, y in frill][::s], .1, (s * .85, .05, -.45), 1, Euler((0, -s * .45, 0)))
        for i in range(3): cone(bm, .085, .36, (s * (.52 - i * .1), -.55, 1.1 + i * .42), (0, -1, 0), 6, 3)
    me = done(bm, "hp", False)
    for m in (HORN, SPIKE, BLACK, TOOTH): me.materials.append(m)
    HEAD.append((dr(obj("headparts", me)), Matrix()))
    bm = bmesh.new()
    ball(bm, .62, (0, -.14, .95), (1.0, .36, 1.75), mi=0)
    ball(bm, .5, (0, .02, .95), (.85, .2, 1.65), mi=1)
    for s in (-1, 1):
        for i in range(2): cone(bm, .07, .32, (s * (.4 - i * .08), .2, 1.2 + i * .5), (0, 1, 0), 6, 2)
    me = done(bm, "jaw")
    for m in (HEADS, TONGUE, TOOTH): me.materials.append(m)
    JAW.append(dr(obj("jaw", me)))

EYES, PUPILS, LIDS = [], [], []
def build_eyes():
    for s in (-1, 1):
        bm = bmesh.new(); ball(bm, .28, s=(1.05, 1, .8)); EYES.append((dr(obj("eye", done(bm, "e"), EYE)), s))
        bm = bmesh.new(); ball(bm, .27, s=(.2, .82, .22), sub=2, mi=0); ball(bm, .045, (.08, .1, .05), sub=1, mi=1)
        me = done(bm, "pu"); me.materials.append(BLACK); me.materials.append(GLINT); PUPILS.append((dr(obj("pupil", me)), s))
        bm = bmesh.new()                                                # a shut lid: a soft curved line
        for i in range(9):
            u = i / 8 * 2 - 1; ball(bm, .06 * (1 - .4 * u * u), (u * .3, -.09 + .1 * u * u, .02 - .08 * u * u), sub=1)
        LIDS.append((dr(obj("lid", done(bm, "li"), BLACK)), s))

# neck and tail: reshaped every frame
NECK = Tube("neck", lambda t: 1.05 - t * .42, SKIN_T, 44, 24); dr(NECK.o)
TAIL = Tube("tail", lambda t: .85 * (1 - t) + .17, SKIN_T, 60, 16); dr(TAIL.o)
def spikes_mesh():
    bm = bmesh.new(); cone(bm, .22, .85, (0, .3, 0), (0, 1, 0), 4); return done(bm, "nsp", False)
def plate_mesh():
    bm = bmesh.new(); ball(bm, 1.0, s=(.62, .34, .52)); return done(bm, "npl")
_sm, _pm = spikes_mesh(), plate_mesh()
NSPIKES = [dr(obj("ns", _sm, SPIKE)) for _ in range(7)]
TSPIKES = [dr(obj("ts", _sm, SPIKE)) for _ in range(10)]
NPLATES = [dr(obj("np", _pm, BELLY)) for _ in range(9)]
def build_plug():
    bm = bmesh.new()
    slab(bm, rrect(.95, .9, .2), .5, (0, .45, 0), 0)
    for x in (-.22, .22): slab(bm, rrect(.16, .62, .06), .16, (x, 1.2, 0), 1)
    me = done(bm, "plug", False); me.materials.append(PLUG); me.materials.append(PRONG)
    return dr(obj("plug", me))
PLUGO = build_plug()

# ---- phones
def phone_mesh(w, h, th=.07, m_screen=SCREEN):
    bm = bmesh.new()
    slab(bm, rrect(w, h, w * .17, 3), th, mi=0)
    sw, sh = w * .84, h * .88
    for pts, z, mi in ((rrect(sw, sh, w * .09, 2), th / 2 + .004, 1), (rrect(sw * .76, h * .09, h * .035, 2), th / 2 + .008, 2), (rrect(sw * .5, h * .045, h * .02, 2), th / 2 + .008, 2)):
        dy = 0 if mi == 1 else (h * .2 if pts[0][0] > sw * .3 else h * .07)
        f = bm.faces.new([bm.verts.new((x, y + dy, z)) for x, y in pts]); f.material_index = mi
    me = done(bm, "phone", False)
    for m in (CASE, m_screen, BAR): me.materials.append(m)
    return me
PAL = [lin(c) for c in (0x22d8c0, 0x3a8cff, 0x9a5cff, 0xff4a92, 0xffb02a, 0x44e070, 0x2ab8ff, 0x7a6cff)]

# ---- wings: fingers round a wrist, folding like a fan
def pol(a, L): a = math.radians(a); return Vector((math.cos(a) * L, math.sin(a) * L, 0))
FINGERS = [(17, 3.75, -100), (-33, 4.05, -106), (-68, 3.9, -112), (-102, 4.3, -118)]
class Wing:
    NU, NV = 8, 7
    def __init__(self, s, r):
        self.s = s
        nu, nv = self.NU, self.NV; faces = []
        for panel in range(4):
            base = panel * (nu + 1) * (nv + 1)
            for i in range(nu):
                for j in range(nv):
                    a = base + i * (nv + 1) + j; f = (a, a + 1, a + nv + 2, a + nv + 1)
                    faces.append(f)
        me = bpy.data.meshes.new("memb"); me.from_pydata([(0, 0, 0)] * (4 * (nu + 1) * (nv + 1)), [], faces)
        self.me = me; self.o = dr(obj("memb", me, WING))
        self.bones = [Tube("bone", (lambda a, b: (lambda t: lerp(a, b, t)))(*rr), BONE, 14, 8) for rr in ((.34, .24), (.14, .03), (.13, .03), (.13, .03), (.13, .03))]
        for b in self.bones: dr(b.o)
        bm = bmesh.new(); cone(bm, .17, .85, (0, .35, 0), (0, 1, 0), 8); self.claw = dr(obj("wclaw", done(bm, "wc"), HORN))
        ph = phone_mesh(.66, 1.12, .06)
        self.phones = []
        for j, (panel, u, v, a) in enumerate(((0, .42, .5, -.5), (0, .55, .8, -.15), (1, .4, .55, .2), (1, .62, .84, .45), (2, .45, .6, -.05), (2, .5, .88, .25), (3, .4, .62, .55), (0, .2, .85, -.4))):
            o = dr(obj("wph", ph)); self.phones.append((o, panel, u, v, a, PAL[(j + (3 if s > 0 else 0)) % len(PAL)], r.random()))
    def set(self, M, fold):
        s = self.s; W_ = Vector((2.1, 2.7, 0)).lerp(Vector((1.0, 2.0, 0)), fold); S0 = Vector((0, 0, 0)); root = Vector((0, -.9, 0))
        tips = [W_ + pol(lerp(a, fa, fold), L * lerp(1, .62, fold)) for a, L, fa in FINGERS]
        def m(p): return Vector((p.x * s, p.y, p.z))
        def point(panel, u, v):
            a = tips[panel]
            b = tips[panel + 1] if panel < 3 else root
            edge = a.lerp(b, u) + (W_ - a.lerp(b, u)) * (.2 * math.sin(math.pi * u))
            start = W_ if panel < 3 else W_.lerp(S0, u)
            p = start.lerp(edge, v)
            p.z = -.16 * math.sin(math.pi * u) * v * (1 + fold * 2)
            return p
        flat = []
        for panel in range(4):
            for i in range(self.NU + 1):
                for j in range(self.NV + 1): flat.extend(m(point(panel, i / self.NU, j / self.NV)))
        self.me.vertices.foreach_set("co", flat); self.me.update(); self.o.matrix_world = M
        up = Vector((0, 0, .07))
        self.bones[0].shape([m(S0 + up), m(S0.lerp(W_, .5) + Vector((-.25, .25, .12))), m(W_ + up)])
        for k in range(4): self.bones[k + 1].shape([m(W_ + up), m(W_.lerp(tips[k], .5) + Vector((0, .18, .1))), m(tips[k] + up)])
        for b in self.bones: b.o.matrix_world = M
        self.claw.matrix_world = M @ T(*m(W_ + up)) @ RZ(-s * .25)
        self.ph_world = []
        for o, panel, u, v, a, col, rnd in self.phones:
            p = m(point(panel, u, v)) + Vector((0, 0, .11))
            o.matrix_world = M @ T(*p) @ RZ(s * a) @ Matrix.Scale(lerp(1, .55, fold), 4)
            o.color = (col[0], col[1], col[2], .6 * ST.get("wlit", 1.0) * (.75 + .25 * math.sin(rnd * 40 + ST.get("t", 0) * (2 + rnd * 3))))

_wr = random.Random(9)
WINGS = [Wing(s, _wr) for s in (-1, 1)]
build_body(); build_head(); build_eyes()

# ---- the focus timer it has stolen (the same card as on the site: FOCUS 25:00, cracked until it is given back)
def timer_image(path, cracked):
    im = Image.new("RGB", (512, 304), (6, 35, 28)); d = ImageDraw.Draw(im)
    def words(s, y, size, col):
        f = ImageFont.truetype(FONT + "DejaVuSans-Bold.ttf", size); d.text((256 - f.getlength(s) / 2, y), s, font=f, fill=col)
    words("FOCUS", 26, 56, (122, 255, 200)); words("25:00", 104, 142, (200, 255, 232))
    if cracked:
        for a, b in (((392, 0), (340, 88)), ((340, 88), (392, 140)), ((392, 140), (320, 304)), ((340, 88), (240, 112))):
            d.line([a, b], fill=(235, 245, 245), width=6)
    im.save(path); return bpy.data.images.load(path)
def timer_obj(name, cracked):
    img = timer_image(os.path.join(TEX, name + ".png"), cracked)
    face = mat(name, (0.0, 0.0, 0.0), 0.25); t = face.node_tree; p = t.nodes["Principled BSDF"]
    tx = t.nodes.new("ShaderNodeTexImage"); tx.image = img; tx.extension = "EXTEND"
    t.links.new(tx.outputs["Color"], p.inputs["Emission Color"]); p.inputs["Emission Strength"].default_value = 2.0
    bm = bmesh.new(); slab(bm, rrect(2.5, 1.55, .26), .3, mi=0)
    uv = bm.loops.layers.uv.new()
    f = bm.faces.new([bm.verts.new((x, y, .156)) for x, y in rrect(2.3, 1.36, .14)]); f.material_index = 1
    for l in f.loops: l[uv].uv = (l.vert.co.x / 2.3 + .5, l.vert.co.y / 1.36 + .5)
    me = done(bm, name, False); me.materials.append(CASE); me.materials.append(face)
    return obj(name, me)
TIMER_A = timer_obj("timer_cracked", True); TIMER_B = timer_obj("timer_whole", False)

# ---------------------------------------------------------------- the cave and the hoard
rc = random.Random(12)
def mound_h(x, y):
    r = math.hypot(x, y * 1.1)
    return 1.25 * (1 - smooth(2.6, 10.5, r)) + .28 * noise.noise(Vector((x * .35, y * .35, 1.7))) * smooth(2.0, 4.0, r) + 3.2 * smooth(12.5, 19, math.hypot(x, y)) * clamp((y + 6) / 8)
def mound_mesh():
    n = 110; verts = []; faces = []
    for i in range(n + 1):
        for j in range(n + 1):
            x = -30 + 60 * i / n; y = -30 + 60 * j / n; verts.append((x, y, mound_h(x, y) - .12))
    for i in range(n):
        for j in range(n):
            a = i * (n + 1) + j; faces.append((a, a + n + 1, a + n + 2, a + 1))
    me = bpy.data.meshes.new("mound"); me.from_pydata(verts, [], faces)
    for p in me.polygons: p.use_smooth = True
    return me
obj("mound", mound_mesh(), MOUND)

BUZZ = Vector((-1.3, -7.6, 0))                      # the one phone that buzzes first
PH_ME = []
for i in range(len(PAL)): PH_ME.append(phone_mesh(.56, .98))
PHONES = []                                         # [object, x, y, yaw, tiltx, tilty, lift, colour, rnd]
def add_phone(x, y, lift=None, yaw=None, tx=None, ty=None, col=None):
    o = link(bpy.data.objects.new("ph", PH_ME[0]))
    PHONES.append([o, x, y, rc.uniform(0, 6.28) if yaw is None else yaw, rc.gauss(0, .28) if tx is None else tx, rc.gauss(0, .28) if ty is None else ty,
                   rc.uniform(.02, .2) if lift is None else lift, PAL[rc.randrange(len(PAL))] if col is None else col, rc.random(), rc.uniform(.85, 1.25)])
add_phone(BUZZ.x, BUZZ.y, .42, .35, .22, -.08, PAL[0])
PHONES[0][9] = 1.2
cell = .66
for i in range(-22, 23):
    for j in range(-19, 20):
        x = i * cell + rc.uniform(-.3, .3); y = j * cell + rc.uniform(-.3, .3)
        r = math.hypot(x, y * 1.05)
        if r > 13.5 or math.hypot(x - BUZZ.x, y - BUZZ.y) < .85 or rc.random() < smooth(8, 14, r) * .65: continue
        add_phone(x, y)
for _ in range(260):                                # heaps
    a = rc.uniform(0, 6.28); d = abs(rc.gauss(5.0, 2.2))
    x, y = math.cos(a) * d, math.sin(a) * d
    if math.hypot(x - BUZZ.x, y - BUZZ.y) < 1.6: continue
    add_phone(x, y, rc.uniform(.2, .6), tx=rc.gauss(0, .6), ty=rc.gauss(0, .6))

# crystals
def crystal_mesh():
    bm = bmesh.new()
    cone(bm, 1.0, 4.0, (0, 0, 2.0), (0, 0, 1), 6, 0, .82)
    cone(bm, .82, 1.1, (0, 0, 4.55), (0, 0, 1), 6, 0, 0.0)
    return done(bm, "xtal", False)
def crystal_mat(name, c, e):
    m = mat(name, (c[0] * .25, c[1] * .25, c[2] * .25), 0.08, coat=1.0, metal=0.35); t = m.node_tree; p = t.nodes["Principled BSDF"]
    tc = t.nodes.new("ShaderNodeTexCoord"); sp = t.nodes.new("ShaderNodeSeparateXYZ"); t.links.new(tc.outputs["Object"], sp.inputs[0])
    lw = t.nodes.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = .35
    g = math_node(t, "ADD", math_node(t, "MULTIPLY", math_node(t, "POWER", math_node(t, "DIVIDE", sp.outputs["Z"], 5.0), 2.2), 1.0), math_node(t, "MULTIPLY", math_node(t, "POWER", lw.outputs["Facing"], 2.5), .55))
    p.inputs["Emission Color"].default_value = (*c, 1)
    t.links.new(math_node(t, "MULTIPLY", g, e), p.inputs["Emission Strength"])
    return m
XCOL = [lin(0x35d8c8), lin(0x8a58ff), lin(0x4a7cff), lin(0xc060e8)]
XME = []
for k, c in enumerate(XCOL):
    me = crystal_mesh(); me.materials.append(crystal_mat("x%d" % k, c, .9)); XME.append(me)
def inst(me, loc, rot=(0, 0, 0), scale=(1, 1, 1), name="i"):
    o = link(bpy.data.objects.new(name, me)); o.location = loc; o.rotation_euler = rot; o.scale = scale; return o
XL = []
clusters = [(-13, 5, 1.25, 0), (12.5, 6.5, 1.35, 1), (-8, 13, 1.0, 1), (7, 14.5, 1.1, 2), (0, 19, 1.5, 3), (-17, -3, 1.0, 2), (16.5, -2, .9, 0), (-18, 12, 1.4, 3), (18, 13, 1.3, 2), (-13.5, -11, .7, 1), (13.5, -10.5, .7, 3)]
for k, (x, y, s, c) in enumerate(clusters):
    for i in range(7):
        dx, dy = rc.uniform(-1.7, 1.7), rc.uniform(-1.4, 1.4)
        ss = s * (rc.uniform(.3, .62) if i else .95)
        inst(XME[c if i % 3 else (c + 1) % 4], (x + dx, y + dy, mound_h(x, y) - .6), (-dy * .28 + rc.uniform(-.15, .15), dx * .28 + rc.uniform(-.15, .15), rc.uniform(0, 3)), (ss * .8, ss * .8, ss))
for i in range(70):                                  # small shards among the screens at the edges and on the roof
    a = rc.uniform(0, 6.28); d = rc.uniform(10, 17); x, y = math.cos(a) * d, math.sin(a) * d
    if y < -6 and abs(x) < 9: continue
    s = rc.uniform(.1, .34)
    inst(XME[rc.randrange(4)], (x, y, mound_h(x, y) - .2), (rc.uniform(-.6, .6), rc.uniform(-.6, .6), 0), (s, s, s))
def cave_wall():
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=6, radius=1.0)
    for v in bm.verts:
        d = v.co.normalized()
        n = noise.fractal(d * 3.2, 1.0, 2.0, 4)
        rad = 1 + n * .22 + abs(noise.noise(d * 9)) * .07
        v.co = Vector((d.x * 31 * rad, d.y * 31 * rad, d.z * 19 * rad))
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    return done(bm, "cave", False)
obj("cave", cave_wall(), ROCK)
bm = bmesh.new(); cone(bm, 1.0, 1.0, (0, 0, -.5), (0, 0, -1), 9); TITE = done(bm, "tite", False); TITE.materials.append(ROCK)
for i in range(90):
    x, y = rc.uniform(-22, 22), rc.uniform(-8, 24)
    z = 19 * math.sqrt(max(.05, 1 - (x * x + y * y) / (31 * 31))) + .3
    h = rc.uniform(1.5, 6.5)
    if z - h < 11.5 and abs(x) < 9 and y < 8: h = max(.8, z - 11.5)
    inst(TITE, (x, y, z), scale=(rc.uniform(.25, .8), rc.uniform(.25, .8), h))
for i in range(34):
    a = rc.uniform(-.2, 3.35); d = rc.uniform(14, 24)
    inst(XME[rc.randrange(4)], (math.cos(a) * d, math.sin(a) * d, rc.uniform(6, 13)), (math.pi + rc.uniform(-.6, .6), rc.uniform(-.6, .6), 0), (rc.uniform(.2, .45),) * 3) if i % 2 else None

# dust motes
bm = bmesh.new(); ball(bm, 1.0, sub=1); MOTE = done(bm, "mote", False); MOTE.materials.append(mat("motem", (0.3, 0.8, 0.7), 0.5, emit=(0.35, 0.9, 0.75), estr=2.0))
MOTES = [(inst(MOTE, (0, 0, 0)), [rc.random() for _ in range(5)]) for _ in range(260)]
WMOTE = MOTE.copy(); WMOTE.materials[0] = mat("wmote", (1, 0.6, 0.2), 0.5, emit=(1.0, 0.55, 0.18), estr=4.0)
WARMS = [(inst(WMOTE, (0, 0, 0)), [rc.random() for _ in range(5)]) for _ in range(60)]

# the little shake lines of the first buzz
BUZZM = mat("buzzm", (0.2, 0.9, 0.8), 0.5, emit=(0.3, 1.0, 0.85), estr=2.4)
ARCS = []
for side in (-1, 1):
    for rad in (.56, .74):
        bm = bmesh.new()
        for i in range(41):
            a = (i / 40 - .5) * 1.25
            ball(bm, .017 * (1 - .65 * abs(i / 20 - 1)) + .004, (side * math.cos(a) * rad, math.sin(a) * rad * 1.1, 0), sub=1)
        o = obj("arc", done(bm, "arcm"), BUZZM); o.location = (BUZZ.x, BUZZ.y, mound_h(BUZZ.x, BUZZ.y) + .46); o.rotation_euler = (.22, -.08, .35); ARCS.append(o)

# notification bubbles
def bubble_mesh(sym, col, k):
    bm = bmesh.new()
    slab(bm, rrect(1.25, .95, .34, 5), .18, mi=0)
    slab(bm, [(-.42, -.36), (-.5, -.76), (-.06, -.42)], .14, mi=0)
    me = done(bm, "bub%d" % k, False)
    me.materials.append(mat("bub%d" % k, col, 0.2, emit=col, estr=1.25, coat=1.0))
    cu = bpy.data.curves.new("t", "FONT"); cu.body = sym; cu.size = .62; cu.align_x = "CENTER"; cu.align_y = "CENTER"; cu.extrude = .02; cu.offset = .012
    cu.font = bpy.data.fonts.load(FONT + "DejaVuSans-Bold.ttf", check_existing=True)
    o = obj("t", cu); dg = bpy.context.evaluated_depsgraph_get()
    tm = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o)
    tm.transform(T(0, 0, .12)); tm.materials.clear(); tm.materials.append(mat("bubt%d" % k, (1, 1, 1), 0.4, emit=(1, 1, 1), estr=2.4))
    a, b = obj("a", me), obj("b", tm)
    with bpy.context.temp_override(active_object=a, selected_editable_objects=[a, b]): bpy.ops.object.join()
    res = a.data; bpy.data.objects.remove(a); return res
BUBS = [bubble_mesh(s, lin(c), k) for k, (s, c) in enumerate((("!", 0xff4a6a), ("+1", 0x3a9cff), (":)", 0x2ac870), ("…", 0xa060ff), ("@", 0xf09a18), ("♥", 0xff4a9a), ("99+", 0xff4a4a), ("▶", 0x1ac0c0)))]
rb = random.Random(31)
BUBBLES = [(inst(BUBS[i % 8], (0, 0, 0)), [rb.random() for _ in range(8)]) for i in range(78)]

# the candle left beside the sleeping dragon
CANDLE = []
def build_candle(x, y):
    z = mound_h(x, y) + .05
    bm = bmesh.new(); cone(bm, .2, .7, (0, 0, .35), (0, 0, 1), 16, 0, .2); ball(bm, .26, (0, 0, .03), (1.2, 1.2, .35))
    o = obj("candle", done(bm, "cnd"), WAX); o.location = (x, y, z); CANDLE.append(o)
    bm = bmesh.new(); ball(bm, .1, s=(1, 1, 2.0))
    for v in bm.verts:
        if v.co.z > 0: k = v.co.z / .2; v.co.x *= 1 - .8 * k; v.co.y *= 1 - .8 * k; v.co.z *= 1.25
    f = obj("flame", done(bm, "fl"), FLAME_M); f.location = (x, y, z + .9); CANDLE.append(f)
    return Vector((x, y, z + 1.0)), f
CPOS, FLAME = build_candle(2.35, -2.3)

# ---------------------------------------------------------------- lights and camera
def light(name, kind, color, energy, loc, size=1.0, aim=(0, 0, 3.5), spot=50):
    l = bpy.data.lights.new(name, kind); l.color = color; l.energy = energy
    if kind == "AREA": l.size = size
    if kind in ("POINT", "SPOT"): l.shadow_soft_size = size
    if kind == "SPOT": l.spot_size = math.radians(spot); l.spot_blend = 0.85
    o = link(bpy.data.objects.new(name, l)); o.location = loc
    o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o
KEY = light("key", "AREA", (0.6, 0.85, 1.0), 0, (-9, -12, 10), 4, (0, 0, 5))
RIMG = light("rimg", "AREA", (0.2, 1.0, 0.55), 0, (10, 6, 8), 3, (0, 0, 5))
RIMV = light("rimv", "AREA", (0.55, 0.25, 1.0), 0, (-11, 6, 5), 3, (0, 0, 4))
HOARD = [light("hoard%d" % i, "AREA", c, 0, p, 5, (p[0] * .5, p[1] * .5, 9)) for i, (p, c) in enumerate((((-6, -4, 2.6), (0.15, 0.85, 0.8)), ((6, -4, 2.6), (0.6, 0.3, 1.0)), ((0, -7, 2.4), (0.25, 0.55, 1.0)), ((0, 6, 3.0), (0.9, 0.25, 0.65))))]
CAVEL = [light("cave%d" % i, "POINT", c, e, p, 1.5) for i, (p, c, e) in enumerate((((-12, 4, 6), (0.2, 0.9, 0.8), 900), ((12, 5, 6), (0.55, 0.3, 1.0), 1100), ((0, 17, 8), (0.7, 0.3, 0.9), 1800)))]
BUZZL = light("buzz", "AREA", (0.15, 0.9, 0.75), 0, (BUZZ.x, BUZZ.y, mound_h(BUZZ.x, BUZZ.y) + 1.0), .7, (BUZZ.x, BUZZ.y, 0))
EYEL = light("eyel", "POINT", (1.0, 0.75, 0.15), 0, (0, 0, 0), .2)
MOUTHL = light("mouthl", "POINT", (1.0, 0.5, 0.2), 0, (0, 0, 0), .5)
HIT = light("hit", "SPOT", (0.85, 1.0, 0.95), 0, (7, -12, 13), .3, (0, -1, 5), 34)
CANDLEL = light("candlel", "POINT", (1.0, 0.52, 0.18), 0, CPOS + Vector((0, -.1, .25)), .22)
WARM = light("warm", "AREA", (1.0, 0.62, 0.3), 0, (6, -7, 5), 3, (0, 0, 2))
TIMERL = light("timerl", "POINT", (0.45, 1.0, 0.75), 0, (0, 0, 0), .5)

cam_d = bpy.data.cameras.new("cam"); cam = link(bpy.data.objects.new("cam", cam_d)); S.camera = cam
cam_d.sensor_width = 36
def look(pos, tgt, lens, fstop=None, shake=0.0, t=0.0, roll=0.0, focus=None):
    pos, tgt = Vector(pos), Vector(tgt)
    if shake:
        pos += Vector((noise.noise(Vector((t * 23, 1, 0))), 0, noise.noise(Vector((t * 23, 9, 0))))) * shake
        tgt += Vector((noise.noise(Vector((t * 19, 4, 0))), 0, noise.noise(Vector((t * 19, 7, 0))))) * shake * 0.6
    cam.location = pos
    cam.rotation_euler = ((tgt - pos).to_track_quat("-Z", "Y").to_matrix() @ Matrix.Rotation(roll, 3, "Z")).to_euler()
    cam_d.lens = lens
    cam_d.dof.use_dof = fstop is not None
    if fstop is not None: cam_d.dof.focus_distance = (Vector(focus or tgt) - pos).length; cam_d.dof.aperture_fstop = fstop

# ---------------------------------------------------------------- posing the dragon
NECK_UP = [V(0, -.9, .1), V(-1.1, .4, .7), V(-.7, 1.8, .7), V(.35, 2.45, 1.1), V(.55, 2.95, 1.7)]
NECK_ROAR = [V(0, -.9, .1), V(-.6, .5, .2), V(-.5, 1.7, .8), V(.1, 1.9, 2.0), V(.3, 1.75, 2.9)]
NECK_HURT = [V(0, -.9, .1), V(-.4, .7, -.3), V(.3, 2.0, -.7), V(.9, 3.0, -.3), V(1.1, 3.6, .2)]
NECK_CURL = [V(0, -.9, .1), V(1.9, -.6, .6), V(3.4, -2.3, 1.2), V(3.3, -3.5, 2.5), V(2.1, -3.55, 3.5)]
NECK_INHALE = [V(0, -.9, .1), V(-.6, .8, -.5), V(-.35, 2.2, -1.0), V(.25, 3.25, -.55), V(.5, 3.8, .25)]
NECK_LUNGE = [V(0, -.9, .1), V(-.6, .6, .5), V(-.35, 1.8, 1.4), V(.3, 2.35, 2.8), V(.55, 2.55, 3.85)]
NECK_BELLOW = [V(0, -.9, .1), V(-1.0, .5, .4), V(-.65, 2.0, .7), V(.3, 2.5, 1.5), V(.55, 2.6, 2.6)]
TAIL_UP = [V(0, -3.3, -.9), V(-2.8, -4.4, -.6), V(-5.0, -3.6, .2), V(-5.6, -1.6, .5), V(-4.7, -.4, .7)]
TAIL_CURL = [V(0, -3.9, -1.6), V(-3.6, -4.4, -.6), V(-3.8, -4.5, 2.6), V(-1.6, -4.55, 4.2), V(.6, -4.45, 4.5)]
ST = {}
def pose(root_pos, scale, t, neck, neck_w, head_rot, jaw, eye_open, fold, flap, tail_k, show):
    """Everything about the dragon for one frame."""
    R = T(*root_pos) @ Matrix.Scale(scale, 4) @ C
    ST["t"] = t
    br = 1 + .012 * math.sin(t * 2.6)
    for o, L in BODY: o.matrix_world = R @ T(0, -4.9, 0) @ Matrix.Diagonal((br, br, br, 1)) @ T(0, 4.9, 0) @ L
    pts = [sum((p[i] * w for p, w in zip(neck, neck_w)), Vector((0, 0, 0))) for i in range(5)]
    for i in (2, 3, 4): pts[i] = pts[i] + Vector((math.sin(t * 1.1 + i) * .06 * i / 2, math.sin(t * 1.5 + i) * .05 * i / 2, 0))
    NECK.shape(pts); NECK.o.matrix_world = R
    front = Vector((0, 0, 1))
    for i, o in enumerate(NSPIKES):
        co, d, side, up, r = NECK.at((i + 1) / 8)
        back = -(front - d * front.dot(d)).normalized()
        o.matrix_world = R @ T(*(co + back * r * .85)) @ back.to_track_quat("Y", "Z").to_matrix().to_4x4()
    for i, o in enumerate(NPLATES):
        co, d, side, up, r = NECK.at(.06 + i * .1)
        fr = (front - d * front.dot(d)).normalized(); sd = d.cross(fr)
        M3 = Matrix((sd, d, fr)).transposed()
        o.matrix_world = R @ T(*(co + fr * r * .66)) @ M3.to_4x4() @ Matrix.Scale(r * .98 * (1 - .45 * ST.get("curl", 0.0)), 4)
    # tail
    tp = [a.lerp(b, tail_k) for a, b in zip(TAIL_UP, TAIL_CURL)]
    for i in (2, 3, 4):
        tp[i] = tp[i] + Vector((math.sin(t * 2.0 + i) * .12, math.cos(t * 1.7 + i) * .12, math.sin(t * 1.4 + i * 2) * .2)) * (i - 1) * (1 - tail_k) * .8
        if tail_k > .5: tp[i] = tp[i] + Vector((0, 0, 0))
    TAIL.shape(tp); TAIL.o.matrix_world = R
    for i, o in enumerate(TSPIKES):
        co, d, side, up, r = TAIL.at((i + 2) / 12.5)
        u = Vector((0, 1, 0)); u = (u - d * u.dot(d)).normalized()
        o.matrix_world = R @ T(*(co + u * r * .8)) @ u.to_track_quat("Y", "Z").to_matrix().to_4x4() @ Matrix.Scale(.85 * (1 - (i + 2) / 14) + .25, 4)
    co, d, side, up, r = TAIL.at(1.0)
    PLUGO.matrix_world = R @ T(*co) @ d.to_track_quat("Y", "Z").to_matrix().to_4x4()
    # head
    hp = pts[4] + Vector((.07, .3, .3))
    HM = R @ T(*hp) @ RY(head_rot[1]) @ RX(head_rot[0]) @ RZ(head_rot[2])
    for o, L in HEAD: o.matrix_world = HM @ L
    for o in JAW: o.matrix_world = HM @ T(0, -.5, .1) @ RX(jaw)
    for (o, s), (p, _), (l, _) in zip(EYES, PUPILS, LIDS):
        o.matrix_world = HM @ T(s * .55, .36, .84) @ RY(s * .35) @ Matrix.Diagonal((1, max(.06, eye_open), 1, 1))
        p.matrix_world = HM @ T(s * .55, .36, .84) @ RY(s * .35) @ T(0, 0, .25) @ Matrix.Diagonal((1, max(.06, eye_open), 1, 1))
        l.matrix_world = HM @ T(s * .57, .36, 1.1) @ RY(s * .35)
    # wings
    for w in WINGS:
        s = w.s
        WM = R @ T(s * 1.35, .1, -1.0) @ RX(.06 - .25 * fold) @ RY(-s * (flap + .1 + .75 * fold)) @ RZ(s * (flap * .55 - .45 * fold))
        w.set(WM, fold)
    for o in DRAGON: o.hide_render = not show
    for o, s in EYES + PUPILS:
        if eye_open < .08: o.hide_render = True
    for o, s in LIDS:
        if eye_open >= .08: o.hide_render = True
    ST["R"], ST["HM"] = R, HM
    ST["mouth"] = HM @ Vector((0, -.5, 2.0)); ST["eyes"] = HM @ Vector((0, .36, 1.6)); ST["head"] = HM @ Vector((0, .1, .5))
    ST["claws"] = R @ Vector((0, -1.75, 2.8))

def set_timer(o_show, M):
    for o in (TIMER_A, TIMER_B):
        o.hide_render = o is not o_show
    if o_show: o_show.matrix_world = M

def screens(on_of, t, coil=None, burst=0.0, shock=None):
    for i, p in enumerate(PHONES):
        o, x, y, yaw, tx, ty, lift, col, rnd, sc = p
        z = mound_h(x, y) + lift
        r = math.hypot(x, y)
        if i and r < 4.6 and burst > 0:                              # shoved aside as it climbs out
            k = (1 - r / 4.6); a = math.atan2(y, x)
            d = k * 3.0 * smooth(0, 1, burst)
            x2, y2 = x + math.cos(a) * d, y + math.sin(a) * d
            hop = math.sin(math.pi * clamp(burst * 1.15 - rnd * .15)) * (1.0 + rnd * 3.2) * k
            z = mound_h(x2, y2) + lift + hop
            x, y = x2, y2
            tx += hop * (rnd - .5) * 2.2; ty += hop * (.5 - (rnd * 7 % 1)) * 2.2
        if coil and i:
            dmin = min((math.hypot(x - cx, y - cy) for cx, cy in coil))
            if dmin < 2.2:
                k = (1 - dmin / 2.2) ** 1.5; z += k * 1.25; tx += k * (rnd - .5) * 2.0; ty += k * ((rnd * 5 % 1) - .5) * 2.0
        lit = on_of(i, x, y, rnd)
        if shock is not None and i:
            rr = math.hypot(x, y + 1.5); d = shock - max(0.0, rr - 2.5) / 11.0
            if d > 0:
                hop = math.sin(math.pi * clamp(d / .8)) * (.35 + rnd * rnd * rnd * 3.2) * (1 - smooth(9, 14, rr) * .6) * (.3 if y < -3.5 and abs(x) < 9 else 1.0)
                push = smooth(0, 1.0, d) * 1.1 / max(rr, 1.0)
                x += x * push; y += (y + 1.5) * push; z += hop
                tx += hop * (rnd - .5) * 2.4; ty += hop * ((rnd * 7 % 1) - .5) * 2.4
                lit *= 1 + 1.4 * math.exp(-d * 3.5)
        jx = 0.0
        if i == 0:
            buzzing = (0.55 < t < 1.05) or (1.45 < t < 1.8)
            if buzzing: jx = math.sin(t * 190) * .03; z += abs(math.sin(t * 97)) * .03; yaw += math.sin(t * 173) * .045
        o.location = (x + jx, y, z); o.rotation_euler = (tx, ty, yaw); o.scale = (sc, sc, sc)
        o.color = (col[0], col[1], col[2], lit)
        o.data = PH_ME[0]

def dust(t):
    for o, r in MOTES:
        o.location = (-13 + r[0] * 26 + math.sin(t * .5 + r[3] * 6) * .5, -11 + r[1] * 24, 1.2 + (r[2] * 10 + t * (.12 + r[3] * .3)) % 10)
        s = (.008 + r[4] * r[4] * .028) * (.6 + .4 * math.sin(t * 3 + r[0] * 30))
        o.scale = (s, s, s)

# ---------------------------------------------------------------- the entrance
def entrance(t):
    ST["curl"] = 0.0; ST["wlit"] = 1.0
    def on(i, x, y, rnd):
        if i == 0: return smooth(.62, .72, t) * (1.0 + .5 * math.exp(-max(0, t - .7) * 4)) * (.82 if t < 2.3 else 1)
        d = math.hypot(x - BUZZ.x, y - BUZZ.y)
        t0 = 2.3 + d * .115 + rnd * .28
        flick = .8 + .2 * math.sin(t * (2 + rnd * 4) + rnd * 40)
        dim = 1 - .45 * smooth(5.85, 6.1, t) * (1 - smooth(6.65, 7.0, t))
        return smooth(t0, t0 + .12, t) * (.28 + .72 * (rnd * 3.7 % 1)) * flick * dim + .006
    # the coil that moves under the screens
    coil = None
    COIL.o.hide_render = True
    for o in CSPIKES: o.hide_render = True
    if 4.2 < t < 5.95:
        g = smooth(4.2, 4.9, t) * (1 - smooth(5.65, 5.95, t))
        a0 = -2.55 + (t - 4.4) * 1.15
        pts = []; coil = []
        for k in range(8):
            a = a0 + k * .3; rad = 4.3 + .5 * math.sin(k * .9)
            x, y = math.cos(a) * rad, math.sin(a) * rad * .9
            h = math.sin(k * 1.75 - t * 5.0)
            pts.append(Vector((x, y, mound_h(x, y) - 1.3 + g * (2.0 + h * 1.55) * math.sin((k + .4) / 7.8 * math.pi))))
            if k % 2 == 0: coil.append((x, y))
        coil = [(c[0], c[1]) for c in coil] if g > .2 else None
        COIL.shape(pts); COIL.o.hide_render = False
        for i, o in enumerate(CSPIKES):
            co, d, side, up, r = COIL.at(.08 + i * .075)
            u = Vector((0, 0, 1)); u = (u - d * u.dot(d)).normalized()
            o.matrix_world = T(*(co + u * r * .9)) @ u.to_track_quat("Y", "Z").to_matrix().to_4x4() @ Matrix.Scale(1.25, 4)
            o.hide_render = False
    for k, o in enumerate(ARCS):
        a, b = (.62, 1.08) if t < 1.3 else (1.45, 1.85)
        o.hide_render = not (a + (k % 2) * .07 < t < b)
        o.scale = (1 + .12 * smooth(a, b, t),) * 3
    burst = smooth(5.9, 6.8, t) * .3 + smooth(7.0, 8.0, t) * .7
    screens(on, t, coil, burst, t - SHOCK if t >= SHOCK else None)
    # the dragon climbs out, draws breath, and roars
    z = -7.6 + 2.6 * smooth(5.9, 6.6, t) + 6.0 * smooth(7.05, 7.95, t) + .25 * math.sin(math.pi * smooth(7.6, 8.3, t))
    fold = 1 - smooth(9.9, 10.14, t) - .12 * math.sin(math.pi * smooth(10.1, 10.45, t))
    flap = math.sin((t - 10.2) * 6.0) * .16 * smooth(10.15, 10.35, t)
    eye = smooth(6.62, 6.74, t)
    inhale = smooth(7.85, 8.55, t)
    lunge = smooth(8.8, 9.12, t)
    ST["curl"] = 0.0
    nk = [NECK_UP, NECK_INHALE, NECK_LUNGE, NECK_BELLOW]
    if t < 8.75: w = [1 - inhale, inhale, 0, 0]
    elif t < 9.85:
        more = .26 * smooth(9.1, 9.85, t) + .09 * math.sin(math.pi * smooth(9.12, 9.6, t))
        w = [0, 1 - lunge - more, lunge + more, 0]
    else: w = [0, 0, 0, 1]
    tot = sum(w); w = [a / tot for a in w]
    hr = (.1 + .16 * (1 - smooth(6.3, 6.8, t)) - .28 * inhale, -.06 + math.sin(t * .9) * .05 * (1 - inhale) - .1 * smooth(6.6, 7.2, t), -.04)
    gape = smooth(8.79, 8.99, t)
    jaw = .1 + .12 * inhale
    up = 0.0
    if t >= 8.75:
        shk = math.sin(t * 41) * .035 * gape
        hr = (lerp(-.2, -.02, lunge), -.03 + shk, -.04 + math.sin(t * 29) * .03)
        jaw = .14 + 1.0 * gape + .06 * math.sin(t * 38) * gape
        up = .5 * gape + .03 * math.sin(t * 33) * gape
    if t >= 9.85:
        hr = (-.12 + .03 * math.sin(t * 30), -.05 + math.sin(t * 24) * .03, -.04)
        jaw = .98 - .2 * smooth(10.5, 11.2, t) + .05 * math.sin(t * 34); up = .34 - .1 * smooth(10.5, 11.2, t)
    pose((0, 0, z), 1.0, t, nk, w, hr, jaw, eye, fold, flap, 0.0, t >= 5.9)
    swell = 1 + .075 * inhale * (1 - gape)
    if swell > 1.001:
        for o, L in BODY: o.matrix_world = o.matrix_world @ T(0, -3.0, 0) @ Matrix.Diagonal((swell, swell, swell, 1)) @ T(0, 3.0, 0)
    maw(t >= 8.75, t, jaw, up)
    set_timer(TIMER_A if t >= 5.9 else None, ST["R"] @ T(0, -1.75, 2.8) @ RZ(math.sin(t * 1.4) * .04))
    # lights
    wave = smooth(2.4, 4.6, t); quiet = smooth(5.8, 6.1, t) * (1 - smooth(6.7, 7.4, t))
    hush = smooth(7.85, 8.5, t) * (1 - smooth(8.76, 8.86, t))
    roar = smooth(8.8, 8.95, t)
    pulse = (math.exp(-(t - 8.95) * 2.6) if t >= 8.95 else 0) + (1.2 * math.exp(-(t - SHOCK) * 2.0) if t >= SHOCK else 0)
    BUZZL.data.energy = 14 * smooth(.62, .72, t) * (1 - smooth(2.4, 3.2, t)) * (1 + .8 * math.exp(-max(0, t - .7) * 4))
    for l, e in zip(HOARD, (650, 650, 420, 650)): l.data.energy = e * wave * (1 - .7 * quiet) * (1 - .65 * hush) * (1 + .7 * pulse) + 1
    KEY.data.energy = 1500 * smooth(7.0, 8.2, t) * (1 - .65 * hush) * (1 - .25 * roar) + 120 * smooth(4.0, 5.0, t) * (1 - quiet)
    RIMG.data.energy = 3200 * smooth(4.2, 5.2, t) * (1 - .5 * quiet) * (1 - .45 * hush) * (1 + .35 * pulse)
    RIMV.data.energy = 2600 * smooth(3.4, 4.6, t) * (1 - .4 * quiet) * (1 - .45 * hush) * (1 + .5 * pulse)
    for l, e in zip(CAVEL, (900, 1100, 1800)): l.data.energy = e * (.04 + .96 * smooth(2.8, 4.8, t)) * (1 - .5 * quiet) * (1 - .6 * hush) * (1 + 2.2 * pulse)
    for mt, k in XM: mt.default_value = k * (.06 + .94 * smooth(2.6, 4.8, t)) * (1 - .45 * quiet) * (1 - .6 * hush) * (1 + 2.0 * pulse)
    flare = smooth(8.25, 8.6, t)
    EYEL.location = ST["eyes"]; EYEL.data.energy = 35 * eye * (1 - smooth(7.2, 7.8, t)) + 45 * flare * (1 - roar)
    EYE.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 1.7 + 6 * math.exp(-((t - 6.78) * 6) ** 2) + 5.5 * flare * (1 - .65 * roar)
    MOUTHL.location = ST["HM"] @ Vector((0, -.42, 1.25)); MOUTHL.data.color = (1.0, 0.36, 0.08)
    MOUTHL.data.energy = 34 * gape * (1 + .25 * math.sin(t * 47))
    RING.hide_render = not (SHOCK <= t < SHOCK + 1.3)
    if not RING.hide_render:
        rad = 3.0 + (t - SHOCK) * 11.0
        RING.location = (0, -1.5, 1.75 - .8 * clamp((t - SHOCK) / 1.0)); RING.scale = (rad, rad, 3.0)
        RINGM.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 7 * (1 - smooth(SHOCK + .5, SHOCK + 1.3, t))
    HIT.data.energy = 0; CANDLEL.data.energy = 0; WARM.data.energy = 0; TIMERL.data.energy = 25 if t >= 5.9 else 0
    TIMERL.location = ST["claws"] + Vector((0, -.8, 0))
    for o in CANDLE: o.hide_render = True
    for o, r in WARMS: o.hide_render = True
    camera_in(t)
    # the notification bubbles stream out of its mouth to both sides, placed on screen so that they never cross the face
    bpy.context.view_layer.update()
    camM = cam.rotation_euler.to_matrix().to_4x4(); camM.translation = cam.location
    half = 18.0 / cam_d.lens                                        # half width of the view per unit of distance
    mc = camM.inverted() @ (ST["HM"] @ Vector((0, -.75, 1.7)))
    md = max(1.0, -mc.z); mx = mc.x / (md * half); my = mc.y / (md * half / 2.39)
    for i, (o, r) in enumerate(BUBBLES):
        born = 10.12 + (i / 52) * 1.05
        age = t - born
        o.hide_render = not (i < 52 and t >= 10.12 and age >= 0)
        if o.hide_render: continue
        k = 1 - (1 - clamp(age / (.75 + r[0] * .45))) ** 2
        side = -1 if i % 2 else 1
        endx = side * (.52 + .46 * r[1])
        lo = -.42 if abs(endx) < .74 else -.85
        endy = lerp(lo, .85 if abs(endx) > .68 else -.05, r[2])
        sx = mx + side * .025; sy = my - .06
        nx = lerp(sx, endx, k ** .7) + side * max(0, age - 1.0) * .06
        ny = lerp(sy, endy, k ** 2.2) + math.sin(t * 3 + i) * .015 * k
        d = md * lerp(1.0, .72 + .3 * r[3], k)
        size = (.012 + (.022 + .03 * r[5]) * smooth(.1, .9, k)) * min(1, age * 9)
        p = camM @ Vector((nx * d * half, ny * d * half / 2.39, -d))
        q = (cam.location - p).to_track_quat("Z", "Y") @ Euler((0, 0, (r[6] - .5) * .7 + math.sin(t * 2 + i) * .08)).to_quaternion()
        s_ = size * 2 * d * half / 1.25
        o.matrix_world = Matrix.LocRotScale(p, q, Vector((s_, s_, s_)))
    dust(t)

def camera_in(t):
    def sh(when, amt, dur=.45): return amt * math.exp(-max(0, t - when) / (dur / 3)) if t >= when else 0
    bz = mound_h(BUZZ.x, BUZZ.y) + .42
    if t < 2.35:                                                        # one tiny buzz in the dark
        k = smooth(0, 2.35, t); tgt = (BUZZ.x, BUZZ.y, bz)
        look(vl((BUZZ.x + 2.0, BUZZ.y - 4.2, bz + 2.9), (BUZZ.x + 1.1, BUZZ.y - 3.0, bz + 2.2), k), tgt, 55, 0.5, sh(.62, .02, .5) + sh(1.45, .015, .4), t, lerp(.1, .03, k))
    elif t < 4.35:                                                      # the glow spreads across the hoard
        k = smooth(2.35, 4.35, t)
        look(vl((-2.6, -11.5, 4.2), (-.5, -19.5, 12.5), k), vl((BUZZ.x, BUZZ.y + 1.0, 1.0), (0, 1.0, 1.6), k), lerp(36, 26, k), None, 0, t, lerp(.05, -.02, k))
    elif t < 5.9:                                                       # a coil stirs
        k = smooth(4.35, 5.9, t)
        look(vl((-7.8, -10.6, 2.7), (-4.0, -12.2, 3.5), k), vl((-1.8, -2.5, 1.6), (.3, -1.5, 2.0), k), 33, 2.0, sh(4.5, .06) + .025, t, lerp(-.07, -.02, k), focus=(-1.0, -4.0, 1.5))
    elif t < 7.05:                                                      # the quiet beat: a head, then eyes
        k = smooth(5.9, 7.05, t)
        h = ST["head"]; zz = -7.6 + 2.6 * smooth(5.9, 6.6, t)
        tgt = Vector((.55, -2.0, zz + 8.55))
        look(tgt + vl((3.4, -11.5, .1), (2.2, -9.6, .15), k), tgt, 55, 1.0, sh(6.7, .03), t, lerp(.05, 0, k))
    elif t < 7.75:                                                      # up and out, low angle
        k = smooth(7.05, 8.55, t)
        look(vl((-7.0, -16.0, 1.6), (-3.0, -22.0, 2.4), k), vl((0, 0, 4.2), (0, 0, 6.3), k), lerp(32, 29, k), None, .14 * (1 - smooth(7.7, 8.2, t)) + sh(7.1, .2, .6), t, lerp(-.07, -.02, k))
    elif t < 8.75:                                                      # it draws breath
        k = smooth(7.75, 8.75, t)
        tgt = ST["HM"] @ Vector((0, -.1, .7))
        look(vl((-3.2, -13.4, 7.6), (-2.0, -11.0, 8.2), k), tgt, lerp(42, 50, k), None, 0, t, lerp(-.06, -.02, k))
    elif t < 9.85:                                                      # THE ROAR: right under the jaws
        k = smooth(8.75, 9.85, t)
        sk = (.2 * math.exp(-max(0, t - 8.95) * 2.2) + .05) * smooth(8.8, 8.95, t)
        tgt = (ST["HM"] @ Vector((0, -.4, 1.1))) * .6 + Vector((.62, -5.2, 8.35)) * .4
        look(vl((2.9, -13.4, 6.1), (2.3, -12.9, 5.9), k), tgt + Vector((0, 0, -.12)), lerp(31, 30, k), None, sk, t, .24 + .02 * math.sin(t * 9))
    else:                                                               # pull back: the wings snap open
        k = smooth(9.85, 10.75, t)
        look(vl((-2.0, -22.5, 3.2), (.5, -26.0, 3.8), k), vl((0, -1.0, 6.8), (0, -.5, 6.2), k), lerp(30, 29, k), None, sh(9.85, .45, .9) + sh(10.1, .16, .5) + .03, t, lerp(-.05, .012, k))

# ---------------------------------------------------------------- the defeat
def defeat(u):
    t = 10.5 + u                                                       # a clock of its own for flicker and dust
    def on(i, x, y, rnd):
        r = math.hypot(x, y)
        t0 = 1.45 + clamp((12.5 - r) / 12.5) * 2.2 + rnd * .12          # off in a ring closing in on it
        flick = .8 + .2 * math.sin(t * (2 + rnd * 4) + rnd * 40)
        hurt = 1 + .7 * math.sin(u * 40 + rnd * 9) * math.exp(-((u - .7) * 3) ** 2)
        lit = (.28 + .72 * (rnd * 3.7 % 1)) * flick * hurt
        off = smooth(t0, t0 + .09, u)
        blink = .7 * math.exp(-((u - t0) * 16) ** 2)
        return lit * (1 - off) + blink + .014 * off * (1 if rnd > .5 else .3)
    screens(on, t, None, 1.0)
    for o in CSPIKES + ARCS: o.hide_render = True
    COIL.o.hide_render = True
    RING.hide_render = True
    shrink = smooth(1.55, 3.85, u)
    scale = lerp(1.0, .34, shrink)
    hit = smooth(.5, .68, u) * (1 - smooth(1.2, 1.8, u))
    curl = smooth(5.2, 6.7, u)
    ST["curl"] = curl; ST["wlit"] = 1 - .85 * smooth(1.6, 3.6, u)
    droop = smooth(1.6, 3.0, u) * (1 - curl)
    z = lerp(1.0, mound_h(0, 0) - .02, shrink) - curl * .12
    fold = smooth(2.0, 3.8, u) * .5 + smooth(4.9, 6.3, u) * .5
    flap = .16 * math.sin(u * 3) * (1 - smooth(1.0, 2.0, u)) - .25 * hit
    nk = [NECK_UP, NECK_HURT, NECK_CURL, NECK_ROAR]
    w = [clamp(1 - hit - curl - droop * .3), hit * (1 - curl), curl, droop * .3 * (1 - hit)]
    tot = sum(w); w = [a / tot for a in w]
    give = smooth(4.0, 5.3, u)
    eye = (1 - .75 * hit) * (1 - .35 * droop) * (1 - smooth(6.55, 7.2, u))
    hr = (.1 - .35 * hit + .15 * droop + .12 * curl, -.06 - .85 * curl + .2 * math.sin(u * 9) * hit, -.04 + .2 * curl)
    jaw = .12 + .5 * hit + .03 * math.sin(u * 2.4) - .1 * curl
    pose((0, 0, z), scale, t, nk, w, hr, jaw, eye, fold, flap, curl, True)
    maw(False, t, jaw, 0.0); MOUTHL.data.color = (1.0, 0.5, 0.2)
    # it gives the timer back: up out of its claws, towards you, to rest in the warm light
    in_claws = ST["R"] @ T(0, -1.75, 2.8)
    s0 = in_claws.to_scale().x
    p0, q0 = in_claws.translation, in_claws.to_quaternion()
    p1 = Vector((-1.85, -4.0, mound_h(-1.85, -4.0) + 1.75 + math.sin(u * 2.2) * .06))
    p = p0.lerp(p1, give) + Vector((0, 0, math.sin(math.pi * give) * .7))
    q1 = Euler((math.radians(86), 0, math.radians(-14))).to_quaternion()
    sc = lerp(s0, .6, give)
    set_timer(TIMER_B if u > 4.15 else TIMER_A, Matrix.LocRotScale(p, q0.slerp(q1, give), Vector((sc, sc, sc))))
    TIMERL.location = p + Vector((0, -.7, .2))
    TIMERL.data.energy = 25 + 120 * math.exp(-((u - 4.2) * 3.5) ** 2) + 30 * give
    # lights: the cold glow goes, the candle stays
    cold = 1 - smooth(1.8, 3.9, u)
    BUZZL.data.energy = 0
    for l, e in zip(HOARD, (650, 650, 420, 650)): l.data.energy = e * cold + 2
    KEY.data.energy = 1400 * (1 - .9 * smooth(2.6, 4.4, u))
    RIMG.data.energy = 3200 * (1 - .93 * smooth(2.6, 4.4, u))
    RIMV.data.energy = 2600 * (1 - .8 * smooth(2.6, 4.4, u))
    for l, e in zip(CAVEL, (900, 1100, 1800)): l.data.energy = e * (1 - .72 * smooth(2.0, 4.4, u))
    for mt, k in XM: mt.default_value = k * (1 - .6 * smooth(2.0, 4.4, u))
    HIT.data.energy = 26000 * math.exp(-((u - .62) * 3.2) ** 2)
    lit = smooth(3.5, 4.3, u)
    fl = 1 + .09 * noise.noise(Vector((u * 7, 3, 0))) + .05 * noise.noise(Vector((u * 17, 8, 0)))
    for o in CANDLE: o.hide_render = u < 3.5
    FLAME.scale = (lit * (2 - fl), lit * (2 - fl), lit * fl * 1.05)
    CANDLEL.data.energy = 230 * lit * fl
    WARM.data.energy = 1300 * smooth(3.8, 6.0, u)
    EYE.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = lerp(1.7, 1.2, smooth(2, 4, u))
    EYEL.data.energy = 0; MOUTHL.data.energy = 0
    for o, r in BUBBLES[:40]:                                        # the last bubbles pop
        tp = .7 + r[0] * 1.6
        o.hide_render = not (u < tp)
        if not o.hide_render:
            a = r[1] * 6.28 + u * (.5 + r[2])
            rad = 5.0 + r[3] * 3.5
            p = Vector((math.cos(a) * rad, math.sin(a) * rad * .5 - 1.0, 3.5 + r[4] * 6 + math.sin(u * 3 + r[5] * 6) * .2))
            s = (.3 + r[6] * .35) * (1 + .6 * smooth(tp - .12, tp, u))
            o.matrix_world = Matrix.LocRotScale(p, Euler((math.radians(90), 0, (r[7] - .5) * .5)).to_quaternion(), Vector((s, s, s)))
    for o, r in BUBBLES[40:]: o.hide_render = True
    for o, r in WARMS:
        o.hide_render = u < 4.0
        o.location = (-4 + r[0] * 8 + math.sin(u + r[3] * 6) * .25, -5 + r[1] * 6, 1.3 + (r[2] * 4 + u * (.15 + r[3] * .25)) % 4)
        s = (.006 + r[4] * .016) * smooth(4.0, 5.2, u); o.scale = (s, s, s)
    dust(t)
    camera_out(u)

def camera_out(u):
    t = 10.5 + u
    def sh(when, amt, dur=.45): return amt * math.exp(-max(0, u - when) / (dur / 3)) if u >= when else 0
    if u < 1.3:                                                         # the last blow
        k = smooth(0, 1.3, u)
        look(vl((6.8, -22.0, 2.4), (5.6, -20.5, 2.8), k), vl((0, 0, 7.0), (0, 0, 7.05), k), 28, None, sh(.62, .4, .7), t, .05)
    elif u < 3.95:                                                      # the screens go out; it shrinks
        k = smooth(1.3, 3.95, u)
        look(vl((-3.0, -21.0, 10.0), (-1.0, -16.5, 6.5), k), vl((0, 0, 4.0), (0, -.5, 2.7), k), lerp(24, 34, k), None, 0, t, lerp(-.02, 0, k))
    elif u < 5.6:                                                       # here is your timer
        k = smooth(3.95, 5.6, u)
        look(vl((1.0, -11.8, 4.2), (-.1, -11.0, 3.9), k), vl((-.2, -1.4, 3.4), (-.55, -2.2, 3.2), k), 40, 1.3, 0, t, 0, focus=(-.5, -2.6, 2.6))
    else:                                                               # curled up, candle-warm
        k = smooth(5.6, 8.5, u)
        look(vl((.5, -10.8, 4.5), (.9, -13.4, 5.3), k), vl((-.05, -1.6, 1.9), (0, -1.0, 2.0), k), 42, 1.8, 0, t, 0, focus=(-.2, -2.4, 2.0))

# ---- the roar: the upper snout hinges up, and the inside of the mouth gets teeth, tongue and a burning throat
MAW = mat("maw", (0.05, 0.002, 0.012), 0.55, coat=0.15, emit=(0.5, 0.03, 0.02), estr=0.3)
TONG = mat("tong", (0.6, 0.03, 0.09), 0.3, coat=0.8, emit=(1.0, 0.12, 0.08), estr=0.3)
THROAT = mat("throat", (0.2, 0.03, 0.0), 0.5, emit=(1.0, 0.2, 0.015), estr=2.5)
MAW.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = 0.08
def soft_glow(m, col, k):                           # a glow with no hard edge: clear at the rim, bright in the middle
    t = m.node_tree; t.nodes.clear()
    lw = t.nodes.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = 0.5
    fac = math_node(t, "POWER", math_node(t, "SUBTRACT", 1.0, lw.outputs["Facing"]), 2.0)
    em = t.nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (*col, 1); em.inputs["Strength"].default_value = k
    tr = t.nodes.new("ShaderNodeBsdfTransparent"); mx = t.nodes.new("ShaderNodeMixShader"); out = t.nodes.new("ShaderNodeOutputMaterial")
    t.links.new(fac, mx.inputs["Fac"]); t.links.new(tr.outputs[0], mx.inputs[1]); t.links.new(em.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], out.inputs[0])
soft_glow(THROAT, (1.0, 0.24, 0.02), 5.0)
def build_maw():
    bm = bmesh.new(); ball(bm, 1.0, (0, -.6, 1.38), (.6, .13, .68), 3)
    up = [dr(obj("palate", done(bm, "pal"), MAW))]
    bm = bmesh.new()
    for i in range(13):
        a = math.radians(-105 + 210 * i / 12); big = i in (4, 8); h = .66 if big else .3 + .05 * (i % 2)
        cone(bm, .125 if big else .08, h, (.66 * math.sin(a), -.62 - h * .4, 1.1 + .93 * math.cos(a)), (0, -1, .08), 8)
    up.append(dr(obj("ufangs", done(bm, "uf", False), TOOTH)))
    bm = bmesh.new()
    for i in range(11):
        a = math.radians(-100 + 200 * i / 10); big = i in (3, 7); h = .56 if big else .25 + .05 * (i % 2)
        cone(bm, .11 if big else .075, h, (.57 * math.sin(a), .04 + h * .45, .95 + .98 * math.cos(a)), (0, 1, .05), 8)
    low = [dr(obj("lfangs", done(bm, "lf", False), TOOTH))]
    bm = bmesh.new(); ball(bm, 1.0, (0, .1, .95), (.52, .12, .98), 3)
    low.append(dr(obj("floor", done(bm, "fl2"), MAW)))
    tongue = Tube("tongue", lambda t: .3 * (1 - t * .55), TONG, 20, 12); dr(tongue.o)
    bm = bmesh.new(); ball(bm, .5, (0, -.7, .72), (1.15, .6, 1.0), 4)
    throat = dr(obj("throatglow", done(bm, "thr"), THROAT))
    return up, low, tongue, throat
MAW_UP, MAW_LOW, TONGUE_T, THROAT_O = build_maw()
UPPER_REST = [(o, [v.co.copy() for v in o.data.vertices]) for o in [h for h, _ in HEAD] + MAW_UP]
def hinge_upper(a, force=False):
    """Lift the front of the head (snout, nostrils, upper teeth) by angle a."""
    if not force and abs(a - ST.get("up", 0.0)) < 1e-4: return
    ST["up"] = a
    for o, rest in UPPER_REST:
        flat = []
        for co in rest:
            w = smooth(.45, 1.35, co.z) if co.y < .75 else 0.0
            c, sn = math.cos(a * w), math.sin(a * w); dy, dz = co.y, co.z - .5
            flat.extend((co.x, dy * c + dz * sn, .5 - dy * sn + dz * c))
        o.data.vertices.foreach_set("co", flat); o.data.update()
def maw(show, t, jaw, up):
    hinge_upper(up if show else 0.0)
    HM = ST["HM"]; J = HM @ T(0, -.5, .1) @ RX(jaw)
    for o in MAW_UP: o.matrix_world = HM; o.hide_render = not show
    for o in MAW_LOW: o.matrix_world = J; o.hide_render = not show
    w = math.sin(t * 23) * .07
    TONGUE_T.shape([(0, .05, .25), (0, .3, .85), (w, .2, 1.5), (w * 2, .5 + w, 2.05)]); TONGUE_T.o.matrix_world = J; TONGUE_T.o.hide_render = not show
    THROAT_O.matrix_world = HM; THROAT_O.hide_render = not show
def ring_mesh():
    bm = bmesh.new(); n, m = 96, 6
    vs = [[bm.verts.new(((1 + .025 * math.cos(j / m * 6.283)) * math.cos(i / n * 6.283), (1 + .025 * math.cos(j / m * 6.283)) * math.sin(i / n * 6.283), .02 * math.sin(j / m * 6.283))) for j in range(m)] for i in range(n)]
    for i in range(n):
        for j in range(m): bm.faces.new((vs[i][j], vs[(i + 1) % n][j], vs[(i + 1) % n][(j + 1) % m], vs[i][(j + 1) % m]))
    return done(bm, "ring")
RINGM = mat("ringm", (0.1, 0.8, 0.5), 0.5, emit=(0.35, 1.0, 0.7), estr=6)
RING = obj("shockring", ring_mesh(), RINGM); RING.hide_render = True
SHOCK = 9.82

# the coil for the third shot, and the crystals' brightness knobs
COIL = Tube("coil", lambda t: .7 * math.sin(math.pi * (.08 + .84 * t)) + .12, SKIN_T, 56, 16)
CSPIKES = [obj("cs", _sm, SPIKE) for _ in range(12)]
XM = []
for me in XME:
    t_ = me.materials[0].node_tree
    for n in t_.nodes:
        if n.type == "MATH" and n.operation == "MULTIPLY" and n.outputs[0].links and n.outputs[0].links[0].to_node.type == "BSDF_PRINCIPLED":
            XM.append((n.inputs[1], n.inputs[1].default_value))

def set_scene(f):
    if f < ENTF: entrance(f / FPS)
    else: defeat((f - ENTF) / FPS)

def render(f, path=None, scale=100, samples=8):
    set_scene(f)
    C_.samples = samples; S.render.resolution_percentage = scale
    S.render.filepath = path or os.path.join(OUT, "%04d.png" % f)
    bpy.ops.render.render(write_still=True)

if __name__ == "__main__":
    import time
    mode = sys.argv[1]
    if mode == "stills":
        for f in map(int, sys.argv[2:]):
            a = time.time(); render(f, os.path.join(HERE, "tex", "still_%04d.png" % f), 75, 8)
            print("STILL", f, round(time.time() - a, 1), flush=True)
    else:
        first = int(sys.argv[4]) if len(sys.argv) > 4 else 0
        step = int(sys.argv[5]) if len(sys.argv) > 5 else 1
        for f in range(int(sys.argv[2]) + first, min(int(sys.argv[3]), TOTAL), step):
            p = os.path.join(OUT, "%04d.png" % f)
            if not os.path.exists(p):
                a = time.time(); render(f, p + ".part.png"); os.replace(p + ".part.png", p)
                print("F", f, round(time.time() - a, 1), flush=True)
