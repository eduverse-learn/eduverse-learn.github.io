"""The Blank-Out: entrance and defeat film (prototype). Original art, built by code, rendered with Cycles.
   python film.py stills 40 200 ...   |   python film.py render 0 516"""
import bpy, bmesh, math, os, random, sys
from mathutils import Vector, Matrix, Euler, noise
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "raw"); TEX = os.path.join(HERE, "tex")
os.makedirs(OUT, exist_ok=True); os.makedirs(TEX, exist_ok=True)
FPS = 24
ENT = 12.5          # seconds of entrance; the defeat follows
TOTAL = int((ENT + 9.5) * FPS)
W, H = 1280, 536
FONT = "/usr/share/fonts/truetype/dejavu/"
def font(name, size): return ImageFont.truetype(FONT + name, size)
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def smooth(a, b, x):
    u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u)
def lerp(a, b, u): return a + (b - a) * u
def vl(a, b, u): return Vector(a).lerp(Vector(b), u)

# ---------------------------------------------------------------- scene
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
S.render.engine = "CYCLES"
S.cycles.device = "CPU"
S.cycles.samples = 20
S.cycles.use_adaptive_sampling = True
S.cycles.adaptive_threshold = 0.04
S.cycles.use_denoising = True
S.cycles.max_bounces = 5
S.cycles.transmission_bounces = 5
S.cycles.glossy_bounces = 3
S.cycles.diffuse_bounces = 2
S.cycles.caustics_reflective = False
S.cycles.caustics_refractive = False
S.cycles.sample_clamp_indirect = 6.0
S.render.resolution_x, S.render.resolution_y = W, H
S.render.use_persistent_data = True
S.render.image_settings.file_format = "PNG"
S.view_settings.view_transform = "AgX"
S.view_settings.look = "AgX - Medium High Contrast"
world = bpy.data.worlds.new("w"); S.world = world; world.use_nodes = True
nt = world.node_tree; nt.nodes.clear()
tc = nt.nodes.new("ShaderNodeTexCoord"); sep = nt.nodes.new("ShaderNodeSeparateXYZ"); ramp = nt.nodes.new("ShaderNodeValToRGB")
bg = nt.nodes.new("ShaderNodeBackground"); out = nt.nodes.new("ShaderNodeOutputWorld")
nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 2.2; nz.inputs["Detail"].default_value = 6
mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = "ADD"
mul = nt.nodes.new("ShaderNodeMath"); mul.operation = "POWER"; mul.inputs[1].default_value = 3.0
nt.links.new(tc.outputs["Generated"], sep.inputs[0]); nt.links.new(sep.outputs["Z"], ramp.inputs[0])
e = ramp.color_ramp.elements
e[0].position = 0.0; e[0].color = (0.035, 0.085, 0.16, 1); e[1].position = 0.45; e[1].color = (0.002, 0.004, 0.014, 1)
m2 = ramp.color_ramp.elements.new(0.14); m2.color = (0.012, 0.028, 0.075, 1)
nt.links.new(tc.outputs["Generated"], nz.inputs["Vector"]); nt.links.new(nz.outputs["Fac"], mul.inputs[0])
nt.links.new(mul.outputs[0], mx.inputs["Factor"]); nt.links.new(ramp.outputs[0], mx.inputs["A"]); mx.inputs["B"].default_value = (0.02, 0.09, 0.14, 1)
mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (2.4, 2.4, 0.35)
n2 = nt.nodes.new("ShaderNodeTexNoise"); n2.inputs["Scale"].default_value = 2.6; n2.inputs["Detail"].default_value = 7; n2.inputs["Distortion"].default_value = 1.6
band = nt.nodes.new("ShaderNodeValToRGB"); be = band.color_ramp.elements; be[0].position = 0.06; be[0].color = (0, 0, 0, 1); be[1].position = 0.2; be[1].color = (1, 1, 1, 1)
bm2 = band.color_ramp.elements.new(0.55); bm2.color = (0, 0, 0, 1)
sharp = nt.nodes.new("ShaderNodeValToRGB"); se = sharp.color_ramp.elements; se[0].position = 0.5; se[0].color = (0, 0, 0, 1); se[1].position = 0.72; se[1].color = (1, 1, 1, 1)
am = nt.nodes.new("ShaderNodeMath"); am.operation = "MULTIPLY"
mx2 = nt.nodes.new("ShaderNodeMix"); mx2.data_type = "RGBA"; mx2.blend_type = "ADD"
nt.links.new(tc.outputs["Generated"], mp.inputs["Vector"]); nt.links.new(mp.outputs[0], n2.inputs["Vector"]); nt.links.new(n2.outputs["Fac"], sharp.inputs[0])
nt.links.new(sep.outputs["Z"], band.inputs[0]); nt.links.new(sharp.outputs[0], am.inputs[0]); nt.links.new(band.outputs[0], am.inputs[1])
nt.links.new(am.outputs[0], mx2.inputs["Factor"]); nt.links.new(mx.outputs["Result"], mx2.inputs["A"]); mx2.inputs["B"].default_value = (0.02, 0.2, 0.19, 1)
nt.links.new(mx2.outputs["Result"], bg.inputs["Color"]); nt.links.new(bg.outputs[0], out.inputs[0])

# ---------------------------------------------------------------- materials
def mat(name, color, rough=0.4, emit=None, estr=0.0, trans=0.0, ior=1.45, coat=0.0, metal=0.0, image=None, bump=0.0, bscale=3.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; p = t.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*color, 1); p.inputs["Roughness"].default_value = rough
    p.inputs["IOR"].default_value = ior; p.inputs["Transmission Weight"].default_value = trans
    p.inputs["Coat Weight"].default_value = coat; p.inputs["Coat Roughness"].default_value = 0.08
    p.inputs["Metallic"].default_value = metal
    if emit:
        p.inputs["Emission Color"].default_value = (*emit, 1); p.inputs["Emission Strength"].default_value = estr
    if image:
        tx = t.nodes.new("ShaderNodeTexImage"); tx.image = image; tx.name = "img"
        t.links.new(tx.outputs["Color"], p.inputs["Base Color"])
        t.links.new(tx.outputs["Color"], p.inputs["Emission Color"]); p.inputs["Emission Strength"].default_value = estr
    if bump:
        n = t.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = bscale; n.inputs["Detail"].default_value = 5
        g = t.nodes.new("ShaderNodeNewGeometry")
        b = t.nodes.new("ShaderNodeBump"); b.inputs["Strength"].default_value = bump; b.inputs["Distance"].default_value = 0.3
        t.links.new(g.outputs["Position"], n.inputs["Vector"]); t.links.new(n.outputs["Fac"], b.inputs["Height"]); t.links.new(b.outputs[0], p.inputs["Normal"])
    return m

def ruled(path, w=512, h=512, seed=1):
    r = random.Random(seed)
    im = Image.new("RGB", (w, h), (168, 200, 226)); d = ImageDraw.Draw(im)
    for y in range(70, h, 52): d.line([(14, y), (w - 14, y)], fill=(72, 112, 166), width=4)
    d.line([(76, 8), (76, h - 8)], fill=(190, 92, 120), width=5)
    for _ in range(2600):                                  # frost speckle
        x, y = r.randrange(w), r.randrange(h); edge = min(x, y, w - x, h - y) / (w / 2)
        if r.random() > edge * 1.4:
            s = r.choice((1, 1, 2, 3)); d.ellipse([x, y, x + s, y + s], fill=(232, 248, 255))
    d.rectangle([0, 0, w - 1, h - 1], outline=(214, 240, 255), width=14)
    im.save(path); return path

ruled(os.path.join(TEX, "card.png"))
card_img = bpy.data.images.load(os.path.join(TEX, "card.png"))
M_CARD = mat("card", (0.5, 0.65, 0.8), 0.34, image=card_img, coat=1.0, estr=0.05)
M_EDGE = mat("edge", (0.02, 0.12, 0.36), 0.18, coat=1.0, emit=(0.05, 0.3, 0.8), estr=0.25)
M_ICE = mat("ice", (0.45, 0.78, 1.0), 0.1, trans=0.88, ior=1.31, emit=(0.1, 0.45, 0.9), estr=0.22, bump=0.35, bscale=2.5)
M_DEEP = mat("deepice", (0.035, 0.2, 0.5), 0.22, coat=1.0, emit=(0.03, 0.2, 0.55), estr=0.3, bump=0.6, bscale=4)
M_EYE = mat("eye", (0.8, 0.95, 1.0), 0.3, emit=(0.55, 0.88, 1.0), estr=30)
M_DARK = mat("dark", (0.004, 0.012, 0.035), 0.5)
M_CORE = mat("core", (0.3, 0.8, 1.0), 0.4, emit=(0.25, 0.75, 1.0), estr=6)
M_GOLD = mat("gold", (1.0, 0.7, 0.25), 0.4, emit=(1.0, 0.55, 0.12), estr=0)
M_GROUND = mat("ground", (0.006, 0.02, 0.045), 0.13, bump=0.12, bscale=0.7, coat=0.4)
M_MOUNT = mat("mount", (0.05, 0.13, 0.24), 0.6, bump=1.0, bscale=0.45, emit=(0.012, 0.035, 0.072), estr=0.75)
M_FAR = mat("far", (0.04, 0.1, 0.2), 0.7, emit=(0.017, 0.048, 0.098), estr=1.0)
M_PEN = mat("pen", (0.012, 0.03, 0.22), 0.22, coat=1.0)
M_METAL = mat("metal", (0.6, 0.65, 0.72), 0.25, metal=1.0)
M_PINK = mat("pink", (0.6, 0.16, 0.22), 0.6)
M_WOOD = mat("wood", (0.42, 0.24, 0.1), 0.6)

def obj(name, mesh, mats=()):
    for m in mats: mesh.materials.append(m)
    o = bpy.data.objects.new(name, mesh); S.collection.objects.link(o); return o

def card_mesh(w, h, th, bev=0.03):
    bm = bmesh.new(); uv = bm.loops.layers.uv.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co.x *= w; v.co.y *= th; v.co.z *= h
    for f in bm.faces:
        front = abs(f.normal.y) > 0.9
        f.material_index = 0 if front else 1
        for l in f.loops: l[uv].uv = (l.vert.co.x / w + 0.5, l.vert.co.z / h + 0.5)
    if bev: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bev, segments=1, affect="EDGES", profile=0.5)
    me = bpy.data.meshes.new("card"); bm.to_mesh(me); bm.free(); return me

def rock_mesh(r, rough=0.22, seed=0, sub=2):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    for v in bm.verts:
        n = noise.noise(v.co * (1.6 / r) + Vector((seed * 3.1, seed, -seed)))
        v.co *= 1.0 + rough * n * 2.2
    me = bpy.data.meshes.new("rock"); bm.to_mesh(me); bm.free(); return me

def spike_mesh(r, h, sides=6):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=r, radius2=0.0, depth=h)
    me = bpy.data.meshes.new("spike"); bm.to_mesh(me); bm.free(); return me

def cyl_mesh(r1, r2, h, sides=6):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=r1, radius2=r2, depth=h)
    me = bpy.data.meshes.new("cyl"); bm.to_mesh(me); bm.free(); return me

# ---------------------------------------------------------------- the golem
R = random.Random(7)
PARTS = []          # (object, part, rest matrix, random numbers)
def add(part, o, loc, rot=(0, 0, 0), scale=(1, 1, 1)):
    rest = Matrix.LocRotScale(Vector(loc), Euler(rot), Vector(scale))
    o.matrix_world = rest
    PARTS.append((o, part, rest, [R.random() for _ in range(8)]))
    return o
def card(part, loc, w, h, th=0.16, rot=(0, 0, 0)):
    return add(part, obj("c", card_mesh(w, h, th), (M_CARD, M_EDGE)), loc, rot)
def rock(part, loc, r, seed, m=M_ICE, rot=(0, 0, 0), scale=(1, 1, 1), rough=0.22):
    return add(part, obj("r", rock_mesh(r, rough, seed), (m,)), loc, rot, scale)
def spike(part, loc, r, h, rot=(0, 0, 0), m=M_ICE):
    return add(part, obj("s", spike_mesh(r, h), (m,)), loc, rot)

for s, side in ((-1, "L"), (1, "R")):
    x = s * 1.05
    foot = "foot" + side
    rock(foot, (x, -0.2, 0.32), 0.62, 3 + s, M_DEEP, scale=(1.15, 1.45, 0.6))
    for i in range(3): card(foot, (x + s * 0.02 * i, -0.3, 0.66 + i * 0.13), 1.35 - i * 0.1, 0.11, 1.55 - i * 0.14, (0, 0, R.uniform(-0.1, 0.1)))
    for i in range(3): spike(foot, (x + (i - 1) * 0.42, -1.15, 0.28), 0.16, 0.6, (math.radians(105), 0, 0))
    leg = "leg" + side
    for i in range(6):
        card(leg, (x * (1 - i * 0.045), -0.05, 1.12 + i * 0.25), 1.02 - (0.12 if i == 3 else 0), 0.19, 1.0, (0, R.uniform(-0.06, 0.06), R.uniform(-0.3, 0.3)))
    rock(leg, (x * 0.9, -0.3, 1.8), 0.38, 11 + s)
    rock(leg, (x * 0.8, 0, 2.45), 0.55, 15 + s, M_DEEP)
    spike(leg, (x * 1.35, -0.2, 1.9), 0.2, 0.9, (0, s * math.radians(55), 0))

rock("pelvis", (0, 0.1, 2.75), 0.82, 21, M_DEEP, scale=(1.45, 0.9, 0.7))
for i in range(3): card("pelvis", (0, -0.45 - i * 0.04, 2.5 + i * 0.22), 1.7 - i * 0.1, 0.2, 0.5, (0, R.uniform(-0.05, 0.05), 0))

rock("torso", (0, 0.25, 3.95), 1.22, 31, M_DEEP, scale=(1.15, 0.72, 1.05))
for j, (dy, rz, dx) in enumerate(((0.62, -0.1, -0.16), (0.4, 0.09, 0.14), (-0.62, -0.04, -0.05), (-0.82, 0.015, 0.02))):
    card("torso", (dx, dy, 3.95 + 0.04 * j), 2.6 - j * 0.07, 2.35 - j * 0.04, 0.16, (0, rz, 0))
for s in (-1, 1):
    rock("torso", (s * 1.25, -0.15, 3.3), 0.42, 33 + s)
    rock("torso", (s * 0.85, -0.55, 4.95), 0.3, 35 + s)
core = add("torso", obj("core", rock_mesh(0.3, 0.15, 5), (M_CORE,)), (0, -0.95, 3.95), scale=(1, 0.35, 1))

for s, side in ((-1, "L"), (1, "R")):
    sh = "shoulder" + side
    rock(sh, (s * 1.85, 0.05, 4.95), 0.72, 41 + s)
    for i in range(6):
        a = s * (0.1 + i * 0.3)
        cx, cz = s * 1.75 + math.sin(a) * 1.0, 4.85 + math.cos(a) * 1.0
        card(sh, (cx, 0.15 + i * 0.07, cz), 0.82, 1.45, 0.09, (0, a, 0))
    for i in range(3):
        a = s * (0.35 + i * 0.45)
        spike(sh, (s * 2.05 + math.sin(a) * 1.05, -0.2, 4.95 + math.cos(a) * 1.05), 0.24, 1.5 - i * 0.2, (0, a, 0))
    arm = "arm" + side
    for i in range(4):
        card(arm, (s * (2.18 + i * 0.09), -0.02, 4.35 - i * 0.26), 0.82, 0.21, 0.82, (0, s * -0.2, R.uniform(-0.35, 0.35)))
    rock(arm, (s * 2.55, -0.1, 3.25), 0.45, 43 + s)
    fore = "fore" + side
    for i in range(5):
        card(fore, (s * (2.68 + i * 0.05), -0.2 - i * 0.04, 2.95 - i * 0.24), 1.02 + i * 0.05, 0.2, 1.02, (0, s * -0.1, R.uniform(-0.3, 0.3)))
    hand = "hand" + side
    rock(hand, (s * 2.95, -0.45, 1.55), 0.66, 47 + s, M_ICE, rough=0.26)
    for i in range(3): card(hand, (s * 2.98, -1.0 - i * 0.05, 1.55 + (i - 1) * 0.04), 0.95, 0.95, 0.08, (0, R.uniform(-0.2, 0.2), 0))
    for i in range(4):
        spike(hand, (s * (2.55 + i * 0.27), -0.7, 0.92), 0.13, 0.75, (math.radians(180 - 18), s * 0.1 * i, 0))

# the pencil it carries
def pencil():
    base = Matrix.Translation((3.12, -1.05, 2.5)) @ Matrix.Rotation(0.2, 4, "Y")
    for me, m, z in ((cyl_mesh(0.2, 0.2, 3.3), M_PEN, 0.0), (cyl_mesh(0.215, 0.215, 0.36), M_METAL, 1.83), (cyl_mesh(0.2, 0.19, 0.3), M_PINK, 2.16),
                     (cyl_mesh(0.035, 0.2, 0.5), M_WOOD, -1.9), (cyl_mesh(0.0, 0.05, 0.14), M_DARK, -2.2)):
        o = obj("pen", me, (m,)); w = base @ Matrix.Translation((0, 0, z))
        o.matrix_world = w; PARTS.append((o, "handR", w.copy(), [R.random() for _ in range(8)]))
pencil()

# the head: a block of card with an exam page for a face
def face_texture(path, written=0.0, warm=0.0):
    w, h = 640, 720
    paper = (int(lerp(206, 252, warm)), int(lerp(226, 242, warm)), int(lerp(244, 216, warm)))
    im = Image.new("RGB", (w, h), paper); d = ImageDraw.Draw(im)
    d.line([(78, 0), (78, h)], fill=(196, 90, 110), width=5)
    for y in range(110, h, 58): d.line([(20, y), (w - 20, y)], fill=(120, 152, 196), width=3)
    ink = (26, 42, 82)
    d.text((104, 34), "EXAM PAPER", font=font("DejaVuSans-Bold.ttf", 44), fill=(96, 122, 160) if written < 0.02 else ink)
    lines = ["Ice floats because", "it is less dense", "than water.", "I remember now!"]
    f = font("DejaVuSerif-Bold.ttf", 50); shown = written * sum(len(x) for x in lines)
    y = 392
    for x in lines:
        if shown <= 0: break
        d.text((98, y), x[:int(shown) + 1], font=f, fill=ink); shown -= len(x); y += 62
    d.rectangle([0, 0, w - 1, h - 1], outline=(220, 244, 255), width=18)
    im.save(path)

face_texture(os.path.join(TEX, "face.png"))
face_img = bpy.data.images.load(os.path.join(TEX, "face.png"))
M_FACE = mat("face", (0.8, 0.85, 0.9), 0.5, image=face_img, estr=0.09)
card("head", (0, 0.08, 5.92), 1.66, 1.82, 0.78)
add("head", obj("face", card_mesh(1.5, 1.66, 0.05, 0.008), (M_FACE, M_EDGE)), (0, -0.335, 5.92))
rock("head", (0, 0.2, 5.0), 0.5, 51, M_DEEP, scale=(1.3, 0.8, 0.6))
eyes = []
for s in (-1, 1):
    socket = add("head", obj("sock", card_mesh(0.6, 0.29, 0.04, 0.02), (M_DARK, M_DARK)), (s * 0.36, -0.37, 6.06), (0, -s * 0.2, 0))
    eyes.append(add("head", obj("eye", card_mesh(0.46, 0.13, 0.05, 0.03), (M_EYE, M_EYE)), (s * 0.36, -0.4, 6.05), (0, -s * 0.2, 0)))
    add("head", obj("brow", card_mesh(0.74, 0.15, 0.16, 0.03), (M_DEEP, M_DEEP)), (s * 0.4, -0.42, 6.32), (0, -s * 0.34, 0))
mouth = add("head", obj("mouth", card_mesh(0.74, 0.085, 0.05, 0.02), (M_DARK, M_DARK)), (0, -0.375, 5.16))
for i in range(9):
    u = (i - 4) / 4.0
    spike("head", (u * 0.82, 0.1 + abs(u) * 0.1, 7.22 - abs(u) * 0.24), 0.15 + (1 - abs(u)) * 0.07, 0.6 + (1 - abs(u)) * 0.85, (0, u * 0.55, 0))

# golden cracks that open across it when it is beaten
CRACKS = []
def crack_line(pts, part, delay):
    for a, b in zip(pts, pts[1:]):
        a, b = Vector(a), Vector(b); d = b - a
        o = obj("crack", cyl_mesh(0.035, 0.012, d.length, 4), (M_GOLD,))
        w = Matrix.LocRotScale((a + b) / 2, d.to_track_quat("Z", "Y"), Vector((1, 1, 1)))
        o.matrix_world = w; CRACKS.append((o, part, w.copy(), delay)); delay += 0.09
def zig(a, b, n, j, seed):
    r = random.Random(seed); a, b = Vector(a), Vector(b)
    return [a.lerp(b, i / n) + Vector((r.uniform(-j, j), 0, r.uniform(-j, j))) * (0 if i in (0, n) else 1) for i in range(n + 1)]
for k, end in enumerate(((-1.2, -0.93, 4.95), (1.15, -0.93, 5.0), (-1.05, -0.93, 2.9), (1.2, -0.93, 3.05), (0.15, -0.93, 5.05), (-0.3, -0.93, 2.8))):
    crack_line(zig((0, -0.99, 3.95), end, 6, 0.16, k), "torso", k * 0.1)
for k, end in enumerate(((-0.72, -0.39, 6.7), (0.7, -0.39, 5.2))):
    crack_line(zig((0.05, -0.39, 5.15 + k), end, 5, 0.1, 30 + k), "head", 1.55 + k * 0.15)

# ---------------------------------------------------------------- the world around it
ground = obj("ground", cyl_mesh(160, 160, 0.2, 64), (M_GROUND,)); ground.location = (0, 0, -0.1)
rm = random.Random(3)
def peak_mesh(r, h, seed):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=False, segments=28, radius1=r, radius2=0.0, depth=h)
    bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > h * .5], cuts=9)
    for v in bm.verts:
        k = 1 - (v.co.z + h / 2) / h
        n = noise.fractal(v.co * (1.7 / r) + Vector((seed, seed * 2, 0)), 1.0, 2.0, 4)
        v.co.x *= 1 + n * .45; v.co.y *= 1 + n * .45; v.co.z += noise.noise(v.co * (2.6 / r) + Vector((0, seed, 5))) * h * .12 * k
    me = bpy.data.meshes.new("peak"); bm.to_mesh(me); bm.free(); return me
for i in range(52):
    a = rm.uniform(-2.0, 2.0); d = rm.uniform(30, 75)
    ht = rm.uniform(4, 13) * (1.3 if d > 52 else 1)
    o = obj("mt", peak_mesh(rm.uniform(4, 9), ht, i), (M_FAR if d > 50 else M_MOUNT,))
    o.location = (math.sin(a) * d, math.cos(a) * d, ht / 2 - .6); o.rotation_euler = (0, 0, rm.uniform(0, 6))
for i in range(34):                                       # ice teeth round the arena
    a = rm.uniform(0, 6.28); d = rm.uniform(6.5, 17)
    if -2.4 < a < -0.7 or 3.9 < a < 5.5: d += 4
    x, y = math.sin(a) * d, math.cos(a) * d
    if y < -3 and abs(x) < 7: continue
    o = obj("tooth", spike_mesh(rm.uniform(.15, .5), rm.uniform(.6, 2.4)), (M_DEEP if i % 3 else M_ICE,))
    o.location = (x, y, .25); o.rotation_euler = (rm.uniform(-.35, .35), rm.uniform(-.35, .35), rm.uniform(0, 6))

# loose flashcards in the storm
storm_me = card_mesh(0.62, 0.44, 0.025, 0.0); storm_me.materials.append(M_CARD); storm_me.materials.append(M_EDGE)
STORM = []
for i in range(230):
    o = bpy.data.objects.new("fly", storm_me); S.collection.objects.link(o)
    STORM.append((o, [rm.random() for _ in range(8)]))
# splinters for the end
SHARDS = []
shard_me = [spike_mesh(0.07, 0.32, 4), spike_mesh(0.12, 0.3, 3), rock_mesh(0.11, 0.4, 9, 1)]
for me in shard_me: me.materials.append(M_ICE)
for i in range(330):
    o = bpy.data.objects.new("sh", shard_me[i % 3]); S.collection.objects.link(o)
    SHARDS.append((o, [rm.random() for _ in range(8)]))

# the exam paper of the first shot, far away from the golem
PX = 320.0
def paper_texture(path, t):
    w, h = 900, 1200
    im = Image.new("RGB", (w, h), (226, 224, 214)); d = ImageDraw.Draw(im)
    fb, fr = font("DejaVuSerif-Bold.ttf", 46), font("DejaVuSerif.ttf", 38)
    rows = [("CHEMISTRY  ·  PAPER 2", fb), ("Answer all the questions.", fr), ("", fr), ("1 (a) Explain why ice floats", fr), ("      on water.          [4]", fr),
            ("", fr), ("Ice is less dense than", fr), ("water because the", fr), ("molecules are further", fr), ("apart. They are held by", fr), ("hydrogen bonds in an", fr), ("open structure which", fr)]
    y = 70; rr = random.Random(2)
    front = smooth(0.35, 2.25, t)
    for i, (s, f) in enumerate(rows):
        x = 90
        for ch in s:
            u = math.hypot(x - w * 1.05, y - h * 1.0) / math.hypot(w, h)          # frost comes from the corner
            gone = clamp((front * 1.35 - u + rr.uniform(-.09, .09)) * 5)
            col = tuple(int(lerp(c0, c1, gone)) for c0, c1 in zip((22, 30, 52), (222, 236, 248)))
            d.text((x, y), ch, font=f, fill=col); x += f.getlength(ch)
        y += 84 if i < 6 else 78
        d.line([(70, y - 20), (w - 70, y - 20)], fill=(176, 186, 204), width=2)
    frost = Image.new("L", (w, h), 0); fd = ImageDraw.Draw(frost)
    rf = random.Random(5)
    for k in range(700):
        x, y = w * 1.05 - abs(rf.gauss(0, w * .62)), h * 1.02 - abs(rf.gauss(0, h * .6))
        u = math.hypot(x - w * 1.05, y - h) / math.hypot(w, h)
        g = clamp((front * 1.35 - u) * 3)
        if g <= 0: continue
        for arm in range(6):
            a = arm * math.pi / 3 + k; L = rf.uniform(14, 62) * g
            x2, y2 = x + math.cos(a) * L, y + math.sin(a) * L
            fd.line([(x, y), (x2, y2)], fill=int(190 * g), width=2)
            for bt in (.45, .7):
                bx, by = x + math.cos(a) * L * bt, y + math.sin(a) * L * bt
                for sg in (-1, 1): fd.line([(bx, by), (bx + math.cos(a + sg) * L * .25, by + math.sin(a + sg) * L * .25)], fill=int(150 * g), width=1)
    im.paste(Image.new("RGB", (w, h), (206, 236, 255)), (0, 0), frost)
    im.save(path)

paper_texture(os.path.join(TEX, "paper.png"), 0)
paper_img = bpy.data.images.load(os.path.join(TEX, "paper.png"))
M_PAPER = mat("paper", (0.8, 0.8, 0.78), 0.62, image=paper_img, estr=0.035)
sheet = obj("sheet", card_mesh(4.5, 6.0, 0.03, 0.004), (M_PAPER, M_PAPER))
sheet.rotation_euler = (math.radians(-90), 0, math.radians(-7)); sheet.location = (PX, 0, 0.04)
desk = obj("desk", cyl_mesh(14, 14, 0.1, 48), (mat("desk", (0.012, 0.016, 0.028), 0.35, bump=0.2, bscale=1.5),)); desk.location = (PX, 0, -0.04)
pe = []
for me, m, z in ((cyl_mesh(0.13, 0.13, 3.0), M_PEN, 0.0), (cyl_mesh(0.14, 0.14, 0.25), M_METAL, 1.62), (cyl_mesh(0.13, 0.12, 0.22), M_PINK, 1.86), (cyl_mesh(0.02, 0.13, 0.4), M_WOOD, -1.7)):
    o = obj("pp", me, (m,)); o.matrix_world = Matrix.Translation((PX + 2.45, -0.5, 0.2)) @ Matrix.Rotation(0.42, 4, "Z") @ Matrix.Rotation(math.radians(90), 4, "X") @ Matrix.Translation((0, 0, z))

M_GCRACK = mat("gcrack", (0.3, 0.8, 1.0), 0.4, emit=(0.2, 0.7, 1.0), estr=5)
GCRACKS = []
for k in range(9):
    a = k * 0.7 + 0.2; prev = Vector((0, 0, 0.012)); rr = random.Random(60 + k); dist = 0.0
    while dist < 6.5:
        step = rr.uniform(.5, 1.1); a2 = a + rr.uniform(-.55, .55)
        nxt = prev + Vector((math.sin(a2) * step, math.cos(a2) * step, 0))
        o = obj("gc", cyl_mesh(0.026 * (1 - dist / 8), 0.016 * (1 - dist / 8), step, 4), (M_GCRACK,))
        w = Matrix.LocRotScale((prev + nxt) / 2, (nxt - prev).to_track_quat("Z", "Y"), Vector((1, 1, 1)))
        o.matrix_world = w; GCRACKS.append((o, w.copy(), dist)); prev = nxt; dist += step
M_BOLT = mat("bolt", (1.0, 0.85, 0.5), 0.3, emit=(1.0, 0.68, 0.2), estr=45)
bolt = obj("bolt", spike_mesh(0.2, 1.0, 6), (M_BOLT,))
trail = obj("trail", cyl_mesh(0.02, 0.11, 1.0, 6), (M_BOLT,))
SPARKS = []
spark_me = spike_mesh(0.035, 0.3, 4); spark_me.materials.append(M_BOLT)
for i in range(110):
    o = bpy.data.objects.new("spk", spark_me); S.collection.objects.link(o); SPARKS.append((o, [rm.random() for _ in range(6)]))
BREATH = []
br_me = spike_mesh(0.022, 0.5, 4); br_me.materials.append(mat("snow", (0.9, 0.96, 1.0), 0.6, emit=(0.6, 0.85, 1.0), estr=0.9))
for i in range(260):
    o = bpy.data.objects.new("br", br_me); S.collection.objects.link(o); BREATH.append((o, [rm.random() for _ in range(6)]))

def tick_texture(path):
    im = Image.new("RGB", (640, 460), (250, 244, 228)); d = ImageDraw.Draw(im)
    for y in range(80, 460, 56): d.line([(20, y), (620, y)], fill=(150, 176, 208), width=3)
    d.line([(150, 250), (270, 370), (505, 90)], fill=(20, 158, 82), width=52, joint="curve")
    d.rectangle([0, 0, 639, 459], outline=(236, 180, 60), width=18)
    im.save(path); return path
M_TICK = mat("tick", (0.6, 0.6, 0.55), 0.5, image=bpy.data.images.load(tick_texture(os.path.join(TEX, "tick.png"))), estr=0.8)
tick = obj("tick", card_mesh(1.6, 1.15, 0.04, 0.01), (M_TICK, M_GOLD))

# ---------------------------------------------------------------- the setting: a frozen exam hall under the northern lights
rh = random.Random(21)
M_STONE = mat("stone", (0.045, 0.1, 0.2), 0.55, bump=0.9, bscale=1.4, emit=(0.006, 0.018, 0.04), estr=1.0)
M_SNOW = mat("snowcap", (0.62, 0.75, 0.9), 0.75, bump=0.5, bscale=6, emit=(0.05, 0.1, 0.2), estr=0.25)
M_DWOOD = mat("dwood", (0.05, 0.085, 0.14), 0.35, coat=0.8, bump=0.2, bscale=5)
M_LEG = mat("dleg", (0.03, 0.05, 0.09), 0.3, metal=0.7)
M_CLOCK = mat("clockface", (0.3, 0.48, 0.66), 0.35, emit=(0.16, 0.38, 0.62), estr=0.55, bump=0.3, bscale=1.2)
M_HAND = mat("clockhand", (0.004, 0.012, 0.035), 0.4)
M_RIM = mat("clockrim", (0.3, 0.55, 0.85), 0.2, metal=0.6, emit=(0.15, 0.45, 0.9), estr=0.5)
M_MOON = mat("moon", (0.5, 0.6, 0.7), 0.9, emit=(0.62, 0.76, 0.95), estr=2.2, bump=1.0, bscale=0.5)
M_STAR = mat("star", (0.8, 0.9, 1.0), 0.5, emit=(0.75, 0.87, 1.0), estr=3.0)
M_FLAKE = mat("flake", (0.85, 0.92, 1.0), 0.7, emit=(0.55, 0.75, 1.0), estr=0.9)
M_LAMP = mat("lamp", (1.0, 0.7, 0.35), 0.5, emit=(1.0, 0.55, 0.18), estr=7)

def box(bm, sx, sy, sz, at, mi):
    r = bmesh.ops.create_cube(bm, size=1.0)
    for v in r["verts"]: v.co.x = v.co.x * sx + at[0]; v.co.y = v.co.y * sy + at[1]; v.co.z = v.co.z * sz + at[2]
    for f in {f for v in r["verts"] for f in v.link_faces}: f.material_index = mi
def desk_mesh(seed):
    bm = bmesh.new(); r = random.Random(seed)
    box(bm, 1.5, 0.95, 0.09, (0, 0, 1.0), 0)
    for sx in (-.66, .66):
        for sy in (-.39, .39): box(bm, .07, .07, .96, (sx, sy, .49), 1)
    box(bm, 1.38, .05, .22, (0, .4, .84), 0)
    box(bm, .72, .66, .07, (0, -.92, .62), 0); box(bm, .72, .07, .7, (0, -1.24, 1.02), 0)
    for sx in (-.3, .3):
        for sy in (-.63, -1.2): box(bm, .06, .06, .6, (sx, sy, .3), 1)
    top = bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0)["verts"]
    for v in top:
        n = 1 + noise.noise(v.co * 2.2 + Vector((seed, 0, 0))) * .5
        v.co.x *= .7 * n; v.co.y *= .42 * n; v.co.z = max(0, v.co.z) * .13 * n + 1.045
    for f in {f for v in top for f in v.link_faces}: f.material_index = 2
    for i in range(14):
        c = bmesh.ops.create_cone(bm, cap_ends=False, segments=5, radius1=0.0, radius2=r.uniform(.018, .04), depth=r.uniform(.12, .4))
        x, y = r.uniform(-.72, .72), r.choice((-.46, .46)); d = max(v.co.z for v in c["verts"]) * 2
        for v in c["verts"]: v.co += Vector((x, y, .96 - d / 2))
        for f in {f for v in c["verts"] for f in v.link_faces}: f.material_index = 3
    me = bpy.data.meshes.new("desk%d" % seed); bm.to_mesh(me); bm.free()
    for m in (M_DWOOD, M_LEG, M_SNOW, M_ICE): me.materials.append(m)
    return me
def inst(me, loc, rot=(0, 0, 0), scale=(1, 1, 1), name="i"):
    o = bpy.data.objects.new(name, me); S.collection.objects.link(o); o.location = loc; o.rotation_euler = rot; o.scale = scale; return o
desks = [desk_mesh(i) for i in range(4)]
for row in range(9):
    y = -3.0 + row * 3.1
    for col in range(-8, 9):
        x = col * 2.5
        if y < 8 and abs(x) < (10 if y < 1 else 7.4): continue
        if y >= 8 and abs(x) < 3.6: continue
        tipped = rh.random() < .1
        inst(desks[rh.randrange(4)], (x + rh.uniform(-.25, .25), y + rh.uniform(-.3, .3), .45 if tipped else 0),
             (rh.uniform(1.2, 1.6) if tipped else 0, 0, rh.uniform(-.16, .16) + (rh.uniform(-2, 2) if tipped else 0)))

def icicles(x, y, z, span, n, seed):
    r = random.Random(seed)
    for i in range(n):
        h = r.uniform(.3, 1.5)
        o = obj("ic", spike_mesh(r.uniform(.05, .14), h, 5), (M_ICE,))
        o.location = (x + r.uniform(-span, span), y + r.uniform(-.2, .2), z - h / 2); o.rotation_euler = (math.pi, 0, 0)
def pillar(x, y, h, seed):
    inst(cyl_mesh(.85, .62, h, 9), (x, y, h / 2), (0, 0, seed))


    for m, z, s in ((M_STONE, .3, (1.2, 1.2, .6)), (M_STONE, h, (1.05, 1.05, .55)), (M_SNOW, h + .35, (.95, .95, .3))):
        obj("cap", rock_mesh(1.0, .2, seed + int(z), 2), (m,)).matrix_world = Matrix.LocRotScale(Vector((x, y, z)), None, Vector(s))
    icicles(x, y - .7, h - .1, .9, 9, seed)
    obj("lamp", rock_mesh(.14, .1, seed, 1), (M_LAMP,)).location = (x - math.copysign(.95, x), y - .5, 3.0)
for i, (x, y, h) in enumerate(((-11.5, 2, 9.5), (11.5, 2, 9.5), (-12.5, 9, 11), (12.5, 9, 11), (-13.5, 17, 12), (13.5, 17, 12), (-15, -5, 7), (15.5, -5, 5))):
    pillar(x, y, h, 40 + i)
for me_ in bpy.data.meshes:
    if me_.name.startswith("cyl") and not me_.materials: me_.materials.append(M_STONE)

# the great clock, stopped one minute before the end of the exam
CY, CZ, CR = 19.0, 10.6, 4.3
def place(o, loc, rot=(0, 0, 0), scale=(1, 1, 1)):
    o.matrix_world = Matrix.LocRotScale(Vector(loc), Euler(rot), Vector(scale)); return o
tower = obj("tower", cyl_mesh(5.2, 4.2, CZ, 8), (M_STONE,)); tower.location = (0, CY + 6.0, CZ / 2 - 1.0)
place(obj("towerhead", cyl_mesh(5.4, 5.4, 1.8, 40), (M_STONE,)), (0, CY + 1.0, CZ), (math.pi / 2, 0, 0))
place(obj("face", cyl_mesh(CR, CR, .2, 64), (M_CLOCK,)), (0, CY, CZ), (math.pi / 2, 0, 0))
bm = bmesh.new()
for i in range(72):
    a0, a1 = i / 72 * 6.2832, (i + 1) / 72 * 6.2832
    q = [bm.verts.new((math.sin(a) * rr_, yy, math.cos(a) * rr_)) for a, rr_, yy in ((a0, CR, -.3), (a1, CR, -.3), (a1, CR + .45, -.3), (a0, CR + .45, -.3))]
    bm.faces.new(q)
rim_me = bpy.data.meshes.new("rim"); bm.to_mesh(rim_me); bm.free()
place(obj("rim", rim_me, (M_RIM,)), (0, CY, CZ))
for i in range(60):
    a = i / 60 * 6.2832; big = i % 5 == 0; L = .75 if big else .25
    place(obj("mark", card_mesh(.22 if big else .07, L, .08, 0), (M_HAND, M_HAND)), (math.sin(a) * (CR - .25 - L / 2), CY - .16, CZ + math.cos(a) * (CR - .25 - L / 2)), (0, a, 0))
for a, L, wd in ((-6 / 60 * 6.2832 * .2, 2.5, .34), (-1 / 60 * 6.2832, 3.5, .2)):
    place(obj("hand", card_mesh(wd, L, .1, .03), (M_HAND, M_HAND)), (math.sin(a) * L * .42, CY - .26, CZ + math.cos(a) * L * .42), (0, a, 0))
place(obj("pin", rock_mesh(.34, .05, 1, 2), (M_RIM,)), (0, CY - .3, CZ))
for x, z, hh in ((0, CZ + 5.6, 4.0), (-4.3, CZ + 3.9, 2.6), (4.3, CZ + 3.9, 2.6)):
    place(obj("spire", spike_mesh(.9, hh, 8), (M_STONE,)), (x, CY + 1.4, z + hh / 2 - .5))
icicles(0, CY - .4, CZ - CR - .1, 3.4, 30, 77)

# snow drifts, moon, stars
for i in range(44):
    a = rh.uniform(0, 6.28); d = rh.uniform(9, 24)
    x, y = math.sin(a) * d, math.cos(a) * d
    if y < -2 and abs(x) < 11: continue
    place(obj("drift", rock_mesh(1.0, .25, i, 3), (M_SNOW,)), (x, y, -.12), (0, 0, rh.uniform(0, 6)), (rh.uniform(.9, 2.6), rh.uniform(.6, 1.6), rh.uniform(.2, .45)))
place(obj("moon", rock_mesh(3.6, .02, 4, 4), (M_MOON,)), (-31, 78, 27))
star_me = rock_mesh(1.0, 0, 1, 1); star_me.materials.append(M_STAR)
for i in range(420):
    a = rh.uniform(-2.3, 2.3); el = rh.uniform(.08, .75); d = 130
    s = rh.uniform(.05, .16)
    inst(star_me, (math.sin(a) * math.cos(el) * d, math.cos(a) * math.cos(el) * d, math.sin(el) * d), scale=(s, s, s))
flake_me = rock_mesh(1.0, .1, 3, 1); flake_me.materials.append(M_FLAKE)
FLAKES = []
for i in range(650):
    o = inst(flake_me, (0, 0, 0), name="flake")
    FLAKES.append((o, [rh.random() for _ in range(5)]))
def snowfall(t):
    for o, r in FLAKES:
        o.location = (-16 + r[0] * 32 + math.sin(t * .8 + r[3] * 6) * .35, -9 + r[1] * 28, (r[2] * 13 - t * (.55 + r[3] * .7)) % 13)
        s = .012 + r[4] * r[4] * .032
        o.scale = (s, s, s)

def swap(material, path):
    node = material.node_tree.nodes["img"]; old = node.image
    node.image = bpy.data.images.load(path, check_existing=False)
    material.node_tree.update_tag(); material.update_tag()

M_MAW = mat("maw", (0.003, 0.012, 0.04), 0.6, emit=(0.02, 0.18, 0.5), estr=0.16)
M_TOOTH = mat("tooth", (0.85, 0.95, 1.0), 0.18, coat=1.0, emit=(0.5, 0.8, 1.0), estr=0.5)
M_THROAT = mat("throat", (0.3, 0.8, 1.0), 0.4, emit=(0.3, 0.75, 1.0), estr=9)
MOUTH_Z = 5.52
maw = obj("maw", card_mesh(1.24, 1.0, 0.12, 0.05), (M_MAW, M_MAW))
throat = obj("throat", rock_mesh(0.2, 0.2, 8, 2), (M_THROAT,)); throat.scale = (1, 1, 1)
jaw = obj("jaw", card_mesh(1.56, 0.3, 0.34, 0.08), (M_DEEP, M_DEEP))
lip = obj("lip", card_mesh(1.4, 0.13, 0.22, 0.04), (M_DEEP, M_DEEP))
TEETH = []
for row in (1, -1):                                    # 1: hanging from the top, -1: standing on the jaw
    for i in range(7 if row == 1 else 6):
        u = (i - 3) / 3.0 if row == 1 else (i - 2.5) / 2.9
        big = 0.36 if abs(u) > .55 else 0.24
        TEETH.append((obj("fang", spike_mesh(0.085, big, 5), (M_TOOTH,)), row, u * .55, big))
ring_me = bpy.data.meshes.new("ring")
bm = bmesh.new()
for i in range(96):
    a0, a1 = i / 96 * 6.2832, (i + 1) / 96 * 6.2832
    bm.faces.new([bm.verts.new((math.cos(a) * r_, math.sin(a) * r_, 0)) for a, r_ in ((a0, .93), (a1, .93), (a1, 1.0), (a0, 1.0))])
bm.to_mesh(ring_me); bm.free()
RINGS = []
for when in (10.75, 10.98):
    o = obj("ring", ring_me.copy(), (mat("ringm%d" % len(RINGS), (0.5, 0.85, 1.0), 0.4, emit=(0.45, 0.82, 1.0), estr=6),)); RINGS.append((o, when))

def roar_amount(t): return smooth(10.88, 11.05, t) * (1 - smooth(12.2, 12.5, t))
def set_maw(t):
    ent = t < ENT
    k = roar_amount(t) if ent else 0.0
    hm = pose("head", t)
    show = ent and k > 0.03
    h = max(0.03, 0.92 * k)
    for o in (maw, throat, jaw, lip): o.hide_render = not show
    maw.matrix_world = hm @ tr(0, -0.47, MOUTH_Z - h / 2) @ Matrix.Diagonal((1, 1, h, 1))
    throat.matrix_world = hm @ tr(0, -0.49, MOUTH_Z - h * .6) @ Matrix.Diagonal((1.25, .22, .15 + .45 * k, 1))
    jaw.matrix_world = hm @ tr(0, -0.55, MOUTH_Z - h - 0.14)
    lip.matrix_world = hm @ tr(0, -0.55, MOUTH_Z + 0.05)
    for o, row, x, big in TEETH:
        o.hide_render = not show
        z = MOUTH_Z - big / 2 * min(1, k * 2) if row == 1 else MOUTH_Z - h + big / 2 * min(1, k * 2)
        o.matrix_world = hm @ tr(x, -0.6, z) @ (rx(math.pi) if row == 1 else Matrix.Identity(4)) @ Matrix.Diagonal((1, 1, min(1, k * 2), 1))
    M_THROAT.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 1.2 + 3 * k
    for o, when in RINGS:
        d = t - when
        o.hide_render = not (ent and 0 <= d < 0.9)
        if not o.hide_render:
            r_ = 1.0 + d * 17
            o.matrix_world = tr(0, -1.8, 0.08 + d * .15) @ Matrix.Diagonal((r_, r_, 1, 1))
            o.data.materials[0].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 7 * (1 - d / .9) ** 2

# ---------------------------------------------------------------- lights and camera
def light(name, kind, color, energy, loc, size=1.0, aim=(0, 0, 3.5)):
    l = bpy.data.lights.new(name, kind); l.color = color; l.energy = energy
    if kind == "AREA": l.size = size
    if kind == "POINT": l.shadow_soft_size = size
    if kind == "SPOT": l.spot_size = math.radians(55); l.spot_blend = 0.9; l.shadow_soft_size = size
    o = bpy.data.objects.new(name, l); S.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o
KEY = light("key", "AREA", (0.55, 0.72, 1.0), 900, (-9, -10, 11), 5)
RIM1 = light("rim1", "AREA", (0.2, 0.75, 1.0), 2600, (8.5, 6.5, 8), 3)
RIM2 = light("rim2", "AREA", (0.45, 0.3, 1.0), 1700, (-9, 6, 4.5), 3)
TOP = light("top", "SPOT", (0.75, 0.9, 1.0), 2500, (0, 1.5, 16), 0.6, (0, 0, 2))
CORE_L = light("corel", "POINT", (0.3, 0.8, 1.0), 120, (0, -1.6, 3.9), 0.4)
GOLD_L = light("goldl", "POINT", (1.0, 0.62, 0.2), 0, (0, -1.8, 3.9), 0.7)
WARM = light("warm", "AREA", (1.0, 0.72, 0.42), 0, (6, -9, 9), 4)
DESKL = light("deskl", "AREA", (0.95, 0.93, 0.85), 260, (PX - 4, -3, 6), 3, (PX, 0, 0))
DESKC = light("deskc", "AREA", (0.3, 0.7, 1.0), 0, (PX + 5, 2.5, 2.2), 2, (PX, 0, 0))

cam_d = bpy.data.cameras.new("cam"); cam = bpy.data.objects.new("cam", cam_d); S.collection.objects.link(cam); S.camera = cam
cam_d.sensor_width = 36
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

# ---------------------------------------------------------------- movement
JOIN = {"footL": 5.15, "footR": 5.35, "legL": 5.75, "legR": 5.95, "pelvis": 6.3, "torso": 6.7, "shoulderL": 7.15, "shoulderR": 7.3,
        "armL": 7.5, "armR": 7.6, "foreL": 7.7, "foreR": 7.8, "handL": 7.95, "handR": 8.1, "head": 8.55}
PIVOT = {"head": (0, 0, 5.1), "torso": (0, 0, 2.9), "armL": (-2.0, 0, 4.7), "armR": (2.0, 0, 4.7), "footL": (-1.05, 0, 0), "footR": (1.05, 0, 0),
         "legL": (-0.9, 0, 2.5), "legR": (0.9, 0, 2.5)}
UPPER = ("torso", "head", "shoulderL", "shoulderR", "armL", "armR", "foreL", "foreR", "handL", "handR")
def about(p, m): return Matrix.Translation(p) @ m @ Matrix.Translation(-Vector(p))
def rx(a): return Matrix.Rotation(a, 4, "X")
def ry(a): return Matrix.Rotation(a, 4, "Y")
def rz(a): return Matrix.Rotation(a, 4, "Z")
def tr(x, y, z): return Matrix.Translation((x, y, z))

def pose(part, t):
    """How a part moves as a whole, at film time t."""
    m = Matrix.Identity(4)
    side = -1 if part.endswith("L") else 1
    breath = math.sin(t * 2.3) * 0.035
    if part in UPPER: m = tr(0, 0, breath) @ m
    if t < ENT:
        roar = smooth(10.75, 11.2, t) * (1 - smooth(12.1, 12.5, t))
        step = smooth(10.1, 10.75, t)
        lift = math.sin(clamp((t - 10.1) / 0.65) * math.pi)
        fwd = tr(0, -1.0 * step, 0)
        if part == "footR": m = tr(0, -1.3 * step, lift * 0.7) @ m
        elif part == "legR": m = tr(0, -1.15 * step, lift * 0.45) @ m
        elif part == "footL": pass
        elif part == "legL": m = tr(0, -0.35 * step, 0) @ m
        else: m = fwd @ m
        if part in UPPER: m = m @ about(PIVOT["torso"], rx(0.16 * roar))
        if part == "head": m = m @ about(PIVOT["head"], rx(-0.3 * roar + 0.22 * (1 - smooth(8.9, 9.45, t))))
        if part[:-1] in ("arm", "fore", "hand"): m = m @ about((side * 2.0, 0, 4.7), ry(-side * 0.34 * roar) @ rx(-0.25 * roar))
        if part in UPPER and roar > 0: m = tr(noise.noise(Vector((t * 30, 2, 0))) * .05 * roar, 0, 0) @ m
    else:
        u = t - ENT
        hit = smooth(0.62, 0.78, u) * (1 - smooth(1.2, 2.0, u))
        kneel = smooth(4.5, 5.7, u)
        if part in UPPER or part == "pelvis": m = tr(0, 0.55 * hit, -1.05 * kneel) @ m
        if part.startswith("leg"): m = tr(0, 0, -0.55 * kneel) @ m
        if part in UPPER: m = m @ about(PIVOT["torso"], rx(-0.2 * hit + 0.3 * kneel))
        if part == "head": m = m @ about(PIVOT["head"], rx(-0.18 * hit + 0.3 * kneel - 0.22 * smooth(3.7, 4.3, u) * (1 - kneel)) @ ry(0.1 * math.sin(u * 7) * smooth(2.2, 3, u) * (1 - smooth(3.6, 4.0, u))))
        if part[:-1] in ("arm", "fore", "hand"): m = m @ about((side * 2.0, 0, 4.7), ry(-side * (0.45 * hit - 0.1 * kneel)) @ rx(-0.5 * kneel))
    if part == "head":
        m = m @ tr(0, 0, 0.28)
        if t < ENT:                                    # draws back, then lunges out over its chest and shakes
            back = smooth(10.45, 10.8, t) * (1 - smooth(10.82, 10.98, t))
            lunge = smooth(10.84, 11.06, t) * (1 - smooth(12.15, 12.5, t))
            m = tr(noise.noise(Vector((t * 34, 3, 0))) * .07 * lunge, .45 * back - 1.45 * lunge, .3 * lunge) @ m
    return m

BURST = ENT + 6.15
def burst_move(centre, r, t, gravity=5.5):
    """Where a broken piece is, `t` seconds after the burst (slow motion)."""
    dirv = Vector(centre) - Vector((0, 0.3, 3.3))
    dirv = dirv.normalized() + Vector((r[0] - .5, r[1] - .75, r[2] * .6)) * 0.9
    k = (1 - math.exp(-t * 1.35)) / 1.35                     # fast at first, then it hangs in the air
    off = dirv * (4.2 + r[3] * 5.0) * k
    off.z -= gravity * max(0.0, t - 0.35) ** 2 * (0.2 + 0.22 * r[4])
    return off

def set_scene(f):
    t = f / FPS
    u = t - ENT
    ent = t < ENT
    # ---- the golem
    visible = not (ent and t < 5.0)
    for o, part, rest, r in PARTS:
        m = pose(part, t) @ rest
        show = visible
        if ent:
            join = JOIN[part] + r[0] * 0.28
            start = join - 0.95 - r[1] * 0.3
            if t < join:
                if t < start: show = False
                else:
                    k = clamp((t - start) / (join - start)); e = k * k * k
                    a = r[2] * 6.28 + t * 2.2
                    rad = 5.5 + r[3] * 3.5
                    loc0 = Vector((math.cos(a) * rad, math.sin(a) * rad * .6 + 1, 0.8 + r[4] * 7.5))
                    loc, rot, sc = m.decompose()
                    spin = Euler(((r[5] - .5) * 9 * (1 - e), (r[6] - .5) * 9 * (1 - e), (r[7] - .5) * 9 * (1 - e))).to_quaternion()
                    m = Matrix.LocRotScale(loc0.lerp(loc, e), spin @ rot, sc)
        elif t >= BURST:
            loc, rot, sc = m.decompose()
            tb = t - BURST
            p = loc + burst_move(loc, r, tb)
            ang = tb * (1.2 + r[5] * 3.5) * math.exp(-tb * .25)
            q = Matrix.Rotation(ang, 4, Vector((r[6] - .5, r[7] - .5, r[2] - .3)).normalized()).to_quaternion()
            if p.z < 0.18: p.z = 0.18
            m = Matrix.LocRotScale(p, q @ rot, sc * (1 - 0.25 * smooth(1.2, 3.2, tb)))
        o.matrix_world = m
        o.hide_render = not show
    # eyes and mouth
    if ent:
        opened = smooth(9.28, 9.36, t)
        eye_s = opened * (34 + 26 * math.exp(-max(0, t - 9.3) * 4))
        roar = smooth(10.8, 11.15, t) * (1 - smooth(12.1, 12.5, t))
    else:
        flick = 1.0 if u < 2.0 else (0.35 + 0.65 * abs(noise.noise(Vector((u * 14, 0, 0)))) * 2 if u < 4.0 else 1.0)
        eye_s = 30 * flick * (1 - smooth(5.3, 6.0, u))
        roar = smooth(0.65, 0.85, u) * (1 - smooth(1.5, 2.0, u))
    bsdf = M_EYE.node_tree.nodes["Principled BSDF"]
    warmth = 0.0 if ent else smooth(2.2, 4.0, u)
    bsdf.inputs["Emission Strength"].default_value = eye_s
    bsdf.inputs["Emission Color"].default_value = (lerp(0.55, 1.0, warmth), lerp(0.88, 0.72, warmth), lerp(1.0, 0.3, warmth), 1)
    for o, part, rest, r in PARTS:
        if o is mouth: o.hide_render = o.hide_render or (ent and roar_amount(t) > .03)
        if o in eyes and not o.hide_render:
            o.matrix_world = o.matrix_world @ Matrix.Diagonal((1, 1, 0.12 + 0.88 * (smooth(9.28, 9.4, t) if ent else 1), 1))
    core_on = smooth(8.2, 8.9, t) if ent else 1 - smooth(1.0, 2.5, u)
    M_CORE.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 0.4 + 7 * core_on
    CORE_L.data.energy = 140 * core_on
    # cracks of gold
    gold = 0.0 if ent else smooth(0.6, 0.75, u) * 0.25 + smooth(2.6, 6.0, u) * 0.75
    for o, part, rest, delay in CRACKS:
        g = 0.0 if ent else smooth(0.65 + delay * 2.6, 1.0 + delay * 2.6, u)
        o.hide_render = g <= 0.01 or t >= BURST
        o.matrix_world = pose(part, t) @ rest @ Matrix.Diagonal((0.5 + g * 1.1, 0.5 + g * 1.1, g, 1))
    M_GOLD.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 3 + 14 * gold
    page = smooth(1.9, 2.2, u) * (1 - smooth(4.15, 4.5, u)) if not ent else 0.0
    GOLD_L.data.energy = 0 if ent else 1100 * gold * (1 - .85 * page) * (1 - smooth(6.6, 8.6, u)) + 650 * math.exp(-((u - BURST + ENT - .05) * 6) ** 2) + 350 * math.exp(-((u - .68) * 9) ** 2)
    WARM.data.energy = 0 if ent else 2200 * smooth(6.2, 8.4, u)
    # ---- flashcards in the air
    for i, (o, r) in enumerate(STORM):
        show = False
        if ent and t >= 2.5:
            rise = smooth(2.6 + r[0] * 1.4, 4.2 + r[0] * 1.4, t)
            a = r[1] * 6.28 + t * (0.9 + r[2] * 1.3)
            calm = smooth(8.0, 9.2, t)
            rad = lerp(1.5 + r[3] * 8, 4.6 + r[3] * 7, max(calm, smooth(5.0, 7.5, t) * .5))
            z = lerp(0.06, 0.6 + r[4] * 9, rise)
            blow = smooth(10.95, 12.3, t)
            p = Vector((math.cos(a) * rad, math.sin(a) * rad * 0.75 + 1.0, z + math.sin(t * 2 + r[5] * 6) * .2))
            p += Vector((math.cos(a), math.sin(a) * .7 - .8, .1)) * blow * (6 + r[6] * 8)
            o.location = p
            o.rotation_euler = (t * (1 + r[5] * 3) + r[6] * 6, t * (r[7] * 2), a) if rise > .02 else (math.radians(90), 0, a)
            o.scale = (1, 1, 1) if i % 3 else (.6, .6, .6)
            show = True
        elif (not ent) and u > 6.3:
            tb = u - 6.15
            a = r[1] * 6.28 + tb * .5
            rad = (1.0 + r[3] * 7.5) * (1 - math.exp(-tb * 2.2))
            z = 3.2 + (r[4] - .35) * 7 * (1 - math.exp(-tb * 2)) - tb * (0.35 + r[5] * .5)
            o.location = (math.cos(a) * rad, math.sin(a) * rad * .7, max(0.05, z))
            o.rotation_euler = (math.sin(tb * 2 + r[6] * 6) * .9, tb * (r[7] - .5) * 3, a)
            o.scale = (1, 1, 1)
            show = i % 2 == 0
        o.hide_render = not show
    for o, r in SHARDS:
        tb = t - BURST
        if ent:                                             # splinters thrown up by the feet and the step
            show = False
            for when, cx, cy, amt in ((5.35, -1.1, -0.4, 1.0), (5.55, 1.1, -0.4, 1.0), (10.75, 1.1, -1.7, 1.6)):
                d = t - when
                if 0 <= d < 1.1 and r[7] < 0.34 * (1 if when != 10.75 else 2) and int(r[6] * 3) == (0 if when == 5.35 else 1 if when == 5.55 else 2):
                    a = r[0] * 6.28; sp = (1.5 + r[1] * 4) * amt
                    o.location = (cx + math.cos(a) * sp * d, cy + math.sin(a) * sp * d * .6, max(.05, (2 + r[2] * 4) * d - 6 * d * d))
                    o.rotation_euler = (d * 9 * r[3], d * 7 * r[4], a); o.scale = (1 - d * .7,) * 3; show = True
            o.hide_render = not show
        else:
            if tb < 0: o.hide_render = True; continue
            start = Vector(((r[0] - .5) * 4.2, (r[1] - .5) * 1.4, 1.0 + r[2] * 5.2 - 1.0))
            p = start + burst_move(start, [r[3], r[4], r[5], r[6], r[7]], tb, 6.5) * 1.15
            p.z = max(.08, p.z)
            o.location = p; o.rotation_euler = (tb * 5 * r[5], tb * 4 * r[6], r[7] * 6)
            o.scale = ((0.6 + r[1]) * (1 - smooth(1.6, 3.2, tb)) + .05,) * 3
            o.hide_render = False
    # ---- cracks in the floor where it rises
    for o, rest, dist in GCRACKS:
        g = smooth(3.0 + dist * .2, 3.5 + dist * .2, t) if ent else 0.0
        o.hide_render = not (ent and g > .01)
        o.matrix_world = rest @ Matrix.Diagonal((g, g, g, 1))
    M_GCRACK.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 1 + 3 * smooth(3, 5, t) * (1 - .8 * smooth(8.4, 9.5, t))
    # ---- the golden answer flying into its chest
    tip = Vector((0, -1.15, 3.95)); src = Vector((5.5, -11.0, 5.4))
    fly = 0.0 if ent else clamp((u - 0.2) / 0.45)
    on = (not ent) and 0.2 <= u < 0.66
    for o in (bolt, trail): o.hide_render = not on
    if on:
        d = (tip - src).normalized(); head = src.lerp(tip, fly ** 1.6); q = d.to_track_quat("Z", "Y")
        bolt.matrix_world = Matrix.LocRotScale(head, q, Vector((1, 1, 1.4)))
        L = 1.0 + 3.5 * fly
        trail.matrix_world = Matrix.LocRotScale(head - d * (L / 2 + .5), q, Vector((1, 1, L)))
    for o, r in SPARKS:
        d_ = -1 if ent else u - 0.66
        o.hide_render = not (0 <= d_ < 1.1)
        if not o.hide_render:
            a = r[0] * 6.28; sp = 3 + r[1] * 9
            v = Vector((math.cos(a) * sp, -2 - r[2] * 4, math.sin(a) * sp))
            k = (1 - math.exp(-d_ * 3)) / 3
            p = tip + v * k + Vector((0, 0, -4 * d_ * d_))
            o.matrix_world = Matrix.LocRotScale(p, v.to_track_quat("Z", "Y"), Vector((1, 1, 1)) * max(.05, 1 - d_))
    # ---- snow from its roar
    mouth_at = pose("head", t) @ Vector((0, -0.7, 5.15))
    for i, (o, r) in enumerate(BREATH):
        born = 10.95 + i / len(BREATH) * 1.15
        age = t - born
        o.hide_render = not (ent and 0 <= age < 0.9)
        if not o.hide_render:
            a = r[0] * 6.28; wide = r[1] * age * 6
            v = Vector((math.cos(a) * r[1] * 6, -(9 + r[2] * 7), math.sin(a) * r[1] * 3.6 - 1.2))
            o.location = mouth_at + v * age
            o.rotation_mode = "QUATERNION"; o.rotation_quaternion = v.to_track_quat("Z", "Y")
            o.scale = ((.5 + r[3]) ,) * 3
    # ---- the card with the tick, coming to the camera at the end
    k = 0.0 if ent else smooth(7.35, 8.75, u)
    tick.hide_render = ent or u < 7.35
    # ---- the paper of the first shot
    if ent and t < 2.6:
        paper_texture(os.path.join(TEX, "paper.png"), t); swap(M_PAPER, os.path.join(TEX, "paper.png"))
    DESKL.data.energy = 330 * (1 - 0.72 * smooth(.7, 2.4, t)); DESKC.data.energy = 520 * smooth(.3, 2.2, t)
    # the face: the answer comes back when the freeze breaks
    written = 0.0 if ent else smooth(2.25, 4.15, u)
    key = (round(written, 3), round(warmth, 2))
    if set_scene.face != key:
        face_texture(os.path.join(TEX, "face.png"), *key); swap(M_FACE, os.path.join(TEX, "face.png")); set_scene.face = key
    TOP.data.energy = 2500 if not ent else 2500 * smooth(8.2, 9.6, t) + 500
    KEY.data.energy = 900 if not ent else lerp(260, 900, smooth(8.6, 10.2, t))
    snowfall(t)
    set_maw(t)
    camera(t)
    if ent and t >= 10.0:
        for o, r in STORM:
            if (o.location - cam.location).length < 7.5: o.hide_render = True
        for o, r in BREATH:
            if (o.location - cam.location).length < 5.5: o.hide_render = True
            o.scale = (.4, .4, .7)
    if not tick.hide_render:
        fwd = cam.matrix_world.to_quaternion() if False else cam.rotation_euler.to_quaternion()
        near = cam.location + fwd @ Vector((lerp(1.6, 0.0, k), lerp(-1.4, -0.12, k), -lerp(9.0, 5.2, k)))
        face_cam = fwd @ Euler((math.radians(-90), 0, 0)).to_quaternion()
        spin = Euler((math.sin(u * 2) * .12, (1 - k) * 5.5, math.sin(u * 1.4) * .08)).to_quaternion()
        tick.matrix_world = Matrix.LocRotScale(near, face_cam @ spin, Vector((1, 1, 1)))
set_scene.face = None

def camera(t):
    if t < ENT:
        def sh(when, amt, dur=.45): return amt * math.exp(-max(0, t - when) / (dur / 3)) if t >= when else 0
        slam = sum(sh(w, .13) for w in (5.4, 5.6, 6.0, 6.2, 6.55, 6.95)) + sh(8.75, .2) + sh(10.75, .34, .7) + (0.07 * smooth(10.85, 11.1, t) * (1 - smooth(12, 12.4, t)))
        if t < 2.6:                                                    # the paper
            k = smooth(0, 2.6, t)
            look(vl((PX - 1.3, -6.2, 7.6), (PX + .2, -3.9, 4.6), k), vl((PX - .1, .3, 0), (PX + .55, -.7, 0), k), lerp(44, 58, k), 0.7, 0, t, lerp(.06, -.03, k))
        elif t < 5.1:                                                  # the storm gathers
            k = smooth(2.6, 5.1, t)
            look(vl((-2.6, -9.5, .45), (-4.6, -15.5, 3.4), k), vl((0, 0, .5), (0, 0, 3.4), k), 30, None, sh(4.6, .06), t, lerp(-.08, 0, k))
        elif t < 8.6:                                                  # it builds itself
            k = smooth(5.1, 8.6, t)
            a = lerp(.72, -.16, k); d = lerp(14.5, 13.2, k)
            look((math.sin(a) * d, -math.cos(a) * d, lerp(.7, 2.2, k)), (0, 0, lerp(2.1, 4.0, k)), 36, None, slam, t)
        elif t < 10.0:                                                 # the face; the eyes open
            k = smooth(8.6, 10.0, t)
            look(vl((.85, -5.6, 5.7), (.25, -4.2, 6.02), k), (0, -.3, 6.14), 60, 1.1, sh(9.3, .07), t, lerp(.05, 0, k))
        elif 10.86 <= t < 12.02:                                       # the roar, right in its face
            k = smooth(10.86, 12.02, t)
            boom = .3 * math.exp(-(t - 10.86) * 5) + .085
            look(vl((-2.3, -11.0, 4.3), (-1.3, -9.7, 4.55), k), vl((0, -3.2, 5.93), (0, -3.3, 5.95), k), lerp(42, 47, k), None, boom, t, lerp(-.11, -.06, k))
        else:                                                          # one step, then back out for the name
            k = smooth(10.0, 12.5, t)
            look(vl((-4.2, -15.4, .8), (-2.0, -17.6, 1.7), k), vl((0, -.8, 3.95), (0, -.8, 4.2), k), 33, None, slam, t, lerp(-.045, -.015, k))
    else:
        u = t - ENT
        def sh(when, amt, dur=.45): return amt * math.exp(-max(0, u - when) / (dur / 3)) if u >= when else 0
        if u < 2.05:                                                   # the last blow lands
            k = smooth(0, 2.05, u)
            look(vl((4.6, -12.5, 2.4), (3.4, -11.2, 2.8), k), (0, 0, 3.9), 40, None, sh(.66, .35, .6), t, .03)
        elif u < 4.2:                                                  # the page fills again
            k = smooth(2.05, 4.2, u)
            look(vl((-1.5, -5.4, 5.75), (-.35, -4.5, 6.0), k), (0, -.3, 6.08), 58, 1.4, 0.012, t, lerp(-.05, 0, k))
        elif u < 6.15:                                                 # down on its knees
            k = smooth(4.2, 6.15, u)
            look(vl((-5.4, -11.5, 1.0), (-2.6, -12.4, 1.5), k), vl((0, 0, 3.7), (0, 0, 2.7), k), 35, None, sh(5.55, .2) + .03 * smooth(5.4, 6.1, u), t)
        else:                                                          # it shatters, and the light comes back
            k = smooth(6.15, 9.5, u)
            look(vl((0, -12.0, 2.6), (.8, -18.0, 4.2), k), vl((0, 0, 3.0), (0, 0, 2.8), k), 32, None, sh(6.15, .4, .8), t, lerp(.02, 0, k))

def render(f, path=None, scale=80, samples=10):
    S.cycles.adaptive_threshold = 0.08
    set_scene(f)
    t = f / FPS
    S.render.use_persistent_data = not (t < 2.8 or ENT + 2.0 <= t <= ENT + 4.6)   # textures are moving: no cache
    S.render.resolution_percentage = scale; S.cycles.samples = samples
    S.render.filepath = path or os.path.join(OUT, "%04d.png" % f)
    bpy.ops.render.render(write_still=True)

if __name__ == "__main__":
    mode = sys.argv[1]
    if mode == "stills":
        for f in map(int, sys.argv[2:]):
            render(f, os.path.join(HERE, "still_%04d.png" % f), 60, 16)
    else:
        for f in range(int(sys.argv[2]), min(int(sys.argv[3]), TOTAL)):
            if not os.path.exists(os.path.join(OUT, "%04d.png" % f)): render(f)
