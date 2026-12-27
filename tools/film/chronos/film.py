"""The Deadline King: entrance and defeat film. Original art, built by code, rendered with Cycles.
   FILM_WORK=<folder> python film.py stills 40 200 ...   |   python film.py render 0 473"""
import bpy, bmesh, math, os, random, sys
from mathutils import Vector, Matrix, Euler
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.environ.get("FILM_WORK", HERE)
OUT = os.path.join(WORK, "raw"); TEX = os.path.join(WORK, "tex")
os.makedirs(OUT, exist_ok=True); os.makedirs(TEX, exist_ok=True)
FPS = 24
ENT, DEF = 10.7 + 7 / 24, 9.0                      # seconds of entrance and of defeat
TOTAL = int(round((ENT + DEF) * FPS))
FONT = "/usr/share/fonts/truetype/dejavu/"
def font(s, name="DejaVuSans-Bold.ttf"): return ImageFont.truetype(FONT + name, s)
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def smooth(a, b, x):
    u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u)
def lerp(a, b, u): return a + (b - a) * u
def vl(a, b, u): return Vector(a).lerp(Vector(b), u)
R = random.Random(11)

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
S.render.engine = "CYCLES"; C = S.cycles
C.device = "CPU"; C.use_adaptive_sampling = True; C.adaptive_threshold = 0.1; C.use_denoising = True
C.max_bounces = 4; C.diffuse_bounces = 2; C.glossy_bounces = 2; C.transmission_bounces = 2; C.transparent_max_bounces = 8
C.caustics_reflective = False; C.caustics_refractive = False; C.sample_clamp_indirect = 4.0; C.use_light_tree = True
S.render.resolution_x, S.render.resolution_y = 1024, 428
S.render.use_persistent_data = True
S.render.image_settings.file_format = "PNG"
S.view_settings.view_transform = "AgX"; S.view_settings.look = "AgX - Medium High Contrast"
world = bpy.data.worlds.new("w"); S.world = world; world.use_nodes = True
BG = world.node_tree.nodes["Background"]; BG.inputs["Color"].default_value = (0.02, 0.008, 0.06, 1)

def lin(c): return tuple(((v / 255) / 12.92 if v / 255 <= .04045 else (((v / 255) + .055) / 1.055) ** 2.4) for v in c)
def hexc(h): return lin(((h >> 16) & 255, (h >> 8) & 255, h & 255))
def mat(name, color, rough=0.4, metal=0.0, emit=None, estr=0.0, image=None, coat=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; p = t.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*color, 1); p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal; p.inputs["Coat Weight"].default_value = coat
    if emit: p.inputs["Emission Color"].default_value = (*emit, 1); p.inputs["Emission Strength"].default_value = estr
    if image:
        tx = t.nodes.new("ShaderNodeTexImage"); tx.image = image
        t.links.new(tx.outputs["Color"], p.inputs["Base Color"]); t.links.new(tx.outputs["Color"], p.inputs["Emission Color"])
        p.inputs["Emission Strength"].default_value = estr
    return m

GOLD = mat("gold", hexc(0xf4c45a), .24, 1.0, emit=hexc(0xc48a2e), estr=.04)
GOLD2 = mat("gold2", hexc(0xc48a2e), .34, 1.0)
ROY = mat("roy", hexc(0x5a2ea8), .42, coat=.3, emit=hexc(0x3a1c78), estr=.12)
ROY2 = mat("roy2", hexc(0x6a3ac8), .42, coat=.3, emit=hexc(0x3a1c78), estr=.1)
RED = mat("red", hexc(0xb01c3a), .55)
CREAM = mat("cream", hexc(0xf0e2bc), .7)
DARK = mat("dark", hexc(0x160a28), .4)
EYE = mat("eye", hexc(0xffd45a), .4, emit=hexc(0xffc02a), estr=14)
B1 = mat("b1", hexc(0x8a2a4a), .5); B2 = mat("b2", hexc(0x2a6ac8), .5); B3 = mat("b3", hexc(0x1f9a6a), .5)
STONE = mat("stone", hexc(0x3a2560), .6)
CARPET = mat("carpet", hexc(0x7a1c52), .9)
SAND = mat("sand", hexc(0xffcf5e), .8, emit=hexc(0xffb020), estr=1.4)
FLAME = mat("flame", hexc(0xffa030), .5, emit=hexc(0xff8a18), estr=14)
FLAME2 = mat("flame2", hexc(0xfff0b0), .5, emit=hexc(0xffe080), estr=20)
MOON = mat("moon", hexc(0x2a3a9a), .8, emit=hexc(0x3048b0), estr=.6)
RING = mat("ring", hexc(0xffd45a), .5, emit=hexc(0xffc040), estr=8)
TICK = mat("tick", hexc(0x20c060), .4, emit=hexc(0x10d050), estr=2.5)
MOTE = mat("mote", hexc(0xffe0a0), .5, emit=hexc(0xffd070), estr=5)
WOOD = mat("wood", hexc(0xd8a060), .6)
PINK = mat("pink", hexc(0xff7a94), .6)
PEN = mat("pen", hexc(0xffc820), .3, coat=1.0, emit=hexc(0xffb000), estr=.15)

def glassmat():                                     # cheap glass: mostly see-through with a sheen
    m = bpy.data.materials.new("glass"); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    o = t.nodes.new("ShaderNodeOutputMaterial"); mx = t.nodes.new("ShaderNodeMixShader")
    tr = t.nodes.new("ShaderNodeBsdfTransparent"); gl = t.nodes.new("ShaderNodeBsdfGlossy"); lw = t.nodes.new("ShaderNodeLayerWeight")
    gl.inputs["Roughness"].default_value = .08; gl.inputs["Color"].default_value = (.7, .8, 1, 1); lw.inputs["Blend"].default_value = .25
    mr = t.nodes.new("ShaderNodeMapRange"); mr.inputs["To Min"].default_value = .05; mr.inputs["To Max"].default_value = .75
    t.links.new(lw.outputs["Facing"], mr.inputs["Value"]); t.links.new(mr.outputs[0], mx.inputs["Fac"])
    t.links.new(tr.outputs[0], mx.inputs[1]); t.links.new(gl.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], o.inputs["Surface"])
    return m
GLASS = glassmat()

def marble(path):
    r = random.Random(4); im = Image.new("RGB", (1024, 1024)); d = ImageDraw.Draw(im)
    for i in range(8):
        for j in range(8):
            d.rectangle([i * 128, j * 128, i * 128 + 127, j * 128 + 127], fill=(196, 176, 150) if (i + j) % 2 else (52, 30, 82))
    for _ in range(170):
        x, y = r.randrange(1024), r.randrange(1024); pts = [(x, y)]
        for k in range(9): x += r.randint(-8, 26); y += r.randint(-20, 20); pts.append((x, y))
        d.line(pts, fill=r.choice(((226, 212, 196), (120, 96, 150), (160, 130, 90))), width=r.choice((1, 1, 2)))
    for i in range(9): d.line([(i * 128, 0), (i * 128, 1024)], fill=(190, 150, 70), width=4); d.line([(0, i * 128), (1024, i * 128)], fill=(190, 150, 70), width=4)
    im.save(path)

def img(name, w, h, draw):
    p = os.path.join(TEX, name + ".png"); im = Image.new("RGB", (w, h), (255, 255, 255)); draw(ImageDraw.Draw(im), w, h); im.save(p)
    return bpy.data.images.load(p)
def centred(d, x, y, s, size, fill): d.text((x, y), s, font=font(size), fill=fill, anchor="mm")

marble(os.path.join(TEX, "marble.png"))
FLOOR = mat("floor", (1, 1, 1), .1, image=bpy.data.images.load(os.path.join(TEX, "marble.png")))

def note_mat(k, word, bg):
    def dr(d, w, h):
        d.rectangle([0, 0, w, h], fill=bg); d.rectangle([0, h - 18, w, h], fill=tuple(int(v * .82) for v in bg))
        if word: centred(d, w / 2, h * .44, word, 30 if len(word) > 6 else 38, (100, 60, 10))
        else:
            for i in range(4): d.rectangle([18, 26 + i * 22, 110 - i * 13 % 37, 31 + i * 22], fill=(120, 90, 60))
    return mat("note%d" % k, (1, 1, 1), .75, image=img("note%d" % k, 128, 128, dr), estr=.09)
NOTES = [note_mat(i, w, c) for i, (w, c) in enumerate((("LATER", (255, 233, 138)), ("", (255, 158, 196)), ("", (158, 232, 255)), ("tomorrow", (255, 233, 138)), ("", (190, 250, 160))))]

def todo(d, w, h):
    d.rectangle([0, 0, w, h], fill=(251, 243, 216)); d.rectangle([0, 0, w, 68], fill=(200, 176, 96)); centred(d, w / 2, 36, "TO DO", 48, (74, 48, 6))
    for i in range(6):
        y = 104 + i * 74; d.rectangle([36, y, 72, y + 36], outline=(138, 106, 32), width=6); d.rectangle([96, y + 14, w - 44 - (i * 58) % 80, y + 24], fill=(89, 97, 142))
    centred(d, w / 2, h - 34, "due: yesterday", 34, (192, 28, 58))
def planner(d, w, h):
    d.rectangle([0, 0, w, h], fill=(253, 246, 224)); d.rectangle([0, 0, w, 60], fill=(232, 216, 168)); centred(d, w / 2, 31, "PLANNER", 38, (106, 74, 8))
    for k in range(5): d.rectangle([40, 104 + k * 64, w - 40, 108 + k * 64], fill=(202, 222, 246))
def calpage(d, w, h):
    d.rectangle([0, 0, w, h], fill=(250, 244, 226)); d.rectangle([0, 0, w, 60], fill=(208, 40, 70)); centred(d, w / 2, 31, "SOME DAY", 28, (255, 255, 255))
    for i in range(5):
        for j in range(4): d.rectangle([14 + i * 46, 76 + j * 40, 52 + i * 46, 108 + j * 40], outline=(150, 140, 170), width=3)
    centred(d, w / 2, 150, "LATER", 56, (110, 40, 130))
TODO = mat("todo", (1, 1, 1), .7, image=img("todo", 480, 560, todo), estr=.1)
PLAN = mat("plan", (1, 1, 1), .7, image=img("plan", 440, 480, planner), estr=.1)
CAL = mat("cal", (1, 1, 1), .7, image=img("cal", 256, 256, calpage), estr=.2)
LATERM = note_mat(9, "LATER", (255, 233, 138))
def stampd(d, w, h): d.rectangle([0, 0, w, h], fill=(224, 52, 74)); centred(d, w / 2, h / 2, "DUE", 56, (255, 255, 255))
DUE = mat("due", (1, 1, 1), .4, image=img("due", 160, 120, stampd), estr=.15)

# ---------------------------------------------------------------- meshes
def empty(parent=None, loc=(0, 0, 0)):
    o = bpy.data.objects.new("e", None); S.collection.objects.link(o); o.parent = parent; o.location = loc; return o
def obj(me, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    o = bpy.data.objects.new("o", me); S.collection.objects.link(o); o.parent = parent
    o.location = loc; o.rotation_euler = rot; o.scale = scale; return o
def done(bm, m, smooth_=False):
    me = bpy.data.meshes.new("m"); bm.to_mesh(me); bm.free(); me.materials.append(m)
    if smooth_:
        for p in me.polygons: p.use_smooth = True
    return me
def box(x, y, z, m, bev=0.04):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co.x *= x; v.co.y *= y; v.co.z *= z
    if bev: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bev, segments=2, affect="EDGES", profile=.5)
    return done(bm, m)
def cone(r1, r2, h, m, sides=24, caps=True, sm=True):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=caps, segments=sides, radius1=r1, radius2=r2, depth=h)
    me = done(bm, m)
    if sm:
        for p in me.polygons: p.use_smooth = abs(p.normal.z) < .95
    return me
def ball(r, m, sub=3):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r); return done(bm, m, True)
def lathe(pts, m, seg=48):
    bm = bmesh.new()
    rings = [[bm.verts.new((math.cos(a * math.tau / seg) * r, math.sin(a * math.tau / seg) * r, z)) for a in range(seg)] for r, z in pts]
    for a, b in zip(rings, rings[1:]):
        for i in range(seg): bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    return done(bm, m, True)
def torus(r, t, m, seg=48, ts=10):
    bm = bmesh.new()
    rings = []
    for i in range(seg):
        a = i * math.tau / seg
        rings.append([bm.verts.new(((r + t * math.cos(j * math.tau / ts)) * math.cos(a), (r + t * math.cos(j * math.tau / ts)) * math.sin(a), t * math.sin(j * math.tau / ts))) for j in range(ts)])
    for i in range(seg):
        a, b = rings[i], rings[(i + 1) % seg]
        for j in range(ts): bm.faces.new((a[j], b[j], b[(j + 1) % ts], a[(j + 1) % ts]))
    return done(bm, m, True)
def plane(w, h, m):
    """a sheet standing upright, facing -Y, with its picture the right way round"""
    bm = bmesh.new(); uv = bm.loops.layers.uv.new()
    vs = [bm.verts.new((x * w / 2, 0, z * h / 2)) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    f = bm.faces.new(vs)
    for l, c in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): l[uv].uv = c
    return done(bm, m)
def light(kind, loc, color, energy, size=.5, rot=(0, 0, 0)):
    l = bpy.data.lights.new("l", kind); l.color = color; l.energy = energy
    if kind == "AREA": l.size = size
    elif kind == "SPOT": l.spot_size = size; l.spot_blend = .6; l.shadow_soft_size = .3
    elif kind == "POINT": l.shadow_soft_size = size
    o = bpy.data.objects.new("l", l); S.collection.objects.link(o); o.location = loc; o.rotation_euler = rot; return o
def aim(o, target): o.rotation_euler = (Vector(target) - o.location).to_track_quat("-Z", "Y").to_euler()

# ---------------------------------------------------------------- the throne hall
fm = plane(48, 48, FLOOR); obj(fm, loc=(0, -6, 0), rot=(-math.pi / 2, 0, 0))
wall = box(48, .6, 24, STONE); obj(wall, loc=(0, 9.6, 12))
note_me = [plane(1.0, 1.0, m) for m in NOTES]
rw = random.Random(8)
for side in (-1, 1):                                       # two great walls of sticky notes
    for i in range(12):
        for j in range(11):
            x = side * (7.0 + i * 1.12 + rw.uniform(-.12, .12)); z = 1.2 + j * 1.14 + rw.uniform(-.12, .12)
            obj(note_me[rw.randrange(5)], loc=(x, 9.2 - rw.random() * .06, z), rot=(0, rw.uniform(-.16, .16), 0))
# tall windows of evening sky behind the throne
win = box(3.0, .1, 9, MOON); arch = torus(1.6, .16, GOLD2)
for x in (-4.9, 4.9):
    obj(win, loc=(x, 9.25, 8.2)); obj(arch, loc=(x, 9.15, 12.7), rot=(math.pi / 2, 0, 0))
    for dx in (-1.6, 0, 1.6): obj(box(.16, .2, 9.2, GOLD2), loc=(x + dx, 9.1, 8.2))
# pillars, torches
shaft = cone(.75, .68, 17, STONE, 20); band = torus(.78, .12, GOLD); base = box(2.1, 2.1, .7, GOLD2, .1)
fl1 = cone(.3, 0.0, 1.0, FLAME, 10); fl2 = cone(.14, 0.0, .55, FLAME2, 8); bowl = cone(.18, .45, .45, GOLD, 16)
TORCH = []
for i, (x, y) in enumerate(((-6.4, 7.6), (6.4, 7.6), (-10.2, 3.2), (10.2, 3.2), (-11.6, -2.4), (11.6, -2.4))):
    obj(shaft, loc=(x, y, 8.5)); obj(base, loc=(x, y, .35))
    for z in (1.1, 6.6, 13.5): obj(band, loc=(x, y, z))
    tx, ty = x - math.copysign(.6, x), y - .75
    obj(bowl, loc=(tx, ty, 4.6))
    f1 = obj(fl1, loc=(tx, ty, 5.3)); f2 = obj(fl2, loc=(tx, ty - .12, 5.1))
    lt = light("POINT", (tx, ty - .5, 5.6), (1.0, .5, .16), 0, .35)
    TORCH.append((f1, f2, lt, 5.3, i))
# dais and carpet
obj(box(12, 8.4, .5, STONE, .08), loc=(0, 4.8, .25)); obj(box(10.4, 7.4, .5, STONE, .08), loc=(0, 5.1, .75))
for y, z, w in ((.6, .5, 12), (1.4, 1.0, 10.4)): obj(box(w, .14, .14, GOLD, .03), loc=(0, y, z))
obj(box(3.6, 14, .03, CARPET, 0), loc=(0, -6.5, .02))
for s in (-1, 1): obj(box(.16, 14, .05, GOLD, 0), loc=(s * 1.85, -6.5, .03))
# the throne
obj(box(5.6, .5, 11.0, ROY, .2), loc=(0, 6.6, 6.5))
for s in (-1, 1):
    obj(box(.6, .7, 11.8, GOLD, .12), loc=(s * 3.05, 6.55, 6.9)); obj(ball(.55, GOLD), loc=(s * 3.05, 6.55, 13.1))
    obj(box(.9, 3.0, .6, GOLD2, .15), loc=(s * 3.2, 5.0, 3.0)); obj(box(.6, .6, 2.0, GOLD, .1), loc=(s * 3.2, 3.8, 2.0))
obj(box(6.7, .7, .6, GOLD, .15), loc=(0, 6.55, 12.1)); obj(torus(1.5, .22, GOLD), loc=(0, 6.55, 13.2), rot=(math.pi / 2, 0, 0))
obj(plane(2.2, 2.2, LATERM), loc=(0, 6.28, 13.2))
obj(box(5.8, 2.8, .7, GOLD2, .15), loc=(0, 5.2, 1.4))

# ---------------------------------------------------------------- the giant hourglass
HG = Vector((-8.2, 1.2, 4.6))
hg = empty(loc=HG)
gl = lathe([(.18, 0), (.5, .35), (1.5, 1.2), (2.05, 2.2), (2.05, 3.0), (1.6, 3.55)], GLASS)
obj(gl, hg); obj(gl, hg, scale=(1, 1, -1))
for s in (-1, 1):
    obj(cone(2.5, 2.5, .5, GOLD, 40), hg, (0, 0, s * 3.8)); obj(torus(2.5, .14, GOLD2), hg, (0, 0, s * 3.52)); obj(torus(.3, .12, GOLD), hg, (0, 0, s * .06))
for k in range(4):
    a = math.pi / 4 + k * math.pi / 2
    obj(cone(.14, .14, 7.4, GOLD, 12), hg, (math.cos(a) * 2.28, math.sin(a) * 2.28, 0))
sand_top = obj(lathe([(.12, 0), (.45, .35), (1.4, 1.2), (1.75, 1.9), (.01, 1.92)], SAND), hg)
sand_bot = obj(lathe([(1.55, 0), (1.3, .3), (.5, 1.1), (.01, 1.5)], SAND), hg, (0, 0, -3.52))
stream = obj(cone(.07, .07, 1.0, SAND, 8), hg)
grain = ball(.075, SAND, 1)
GRAINS = [obj(grain, hg) for _ in range(40)]

# ---------------------------------------------------------------- the king (same creature as on the site)
king = empty()
body = empty(king)
robe = obj(lathe([(.7, 0), (2.35, .25), (3.15, 1.3), (3.35, 2.5), (2.3, 3.3), (1.15, 3.55)], ROY), body, (0, 0, 1.1), scale=(1, .55, 1))
for r, t, z, m in ((3.28, .17, 3.45, GOLD), (1.3, .16, 4.54, GOLD), (2.4, .1, 2.15, GOLD2), (2.36, .14, 1.35, GOLD)):
    obj(torus(r, t, m), body, (0, 0, z), scale=(1, .57, 1))
for w, h, d, loc, a, m in ((2.7, .55, 2.0, (-1.35, -.55, .42), .32, B1), (2.4, .5, 1.8, (1.4, -.35, .52), -.24, B2), (2.2, .45, 1.7, (.15, .6, .23), .1, B3)):
    bk = empty(body, loc); bk.rotation_euler = (0, 0, a)
    obj(box(w - .12, d - .12, h - .16, CREAM), bk)
    for s in (-1, 1): obj(box(w, d, .1, m, .02), bk, (0, 0, s * (h / 2 - .06)))
    obj(box(.16, d, h, m, .03), bk, (-w / 2 + .05, 0, 0))
chest = empty(body, (0, -2.02, 3.5)); chest.rotation_euler = (math.radians(-10), 0, 0)
obj(box(2.95, .16, 3.4, GOLD2), chest, (0, .1, 0)); obj(plane(2.75, 3.2, TODO), chest, (0, -.01, 0))
for i in range(-2, 3):
    obj(box(1.15, .1, 3.6 - abs(i) * .3, RED, .2), body, (i * 1.05, 1.5 + abs(i) * .2, 4.0 + abs(i) * .1), (math.radians(-6), 0, -i * .22))
ARMS = []
for s in (-1, 1):
    arm = empty(body, (s * 2.35, -.4, 3.9))
    for i in range(3):
        obj(box(.9 - i * .05, .2, .9, ROY if i % 2 else ROY2, .12), arm, (s * (.3 + i * .4), -i * .16, -.42 - i * .6), (math.radians(12), s * .55, 0))
        obj(box(.98 - i * .05, .12, .98, GOLD2, .05), arm, (s * (.3 + i * .4), .02 - i * .16, -.42 - i * .6), (math.radians(12), s * .55, 0))
    obj(ball(.45, GOLD), arm, (s * 1.45, -.5, -2.0))
    ARMS.append(arm)
sceptre = empty(ARMS[1], (1.45, -.75, -2.0))
obj(cone(.11, .11, 4.6, GOLD, 12), sceptre, (0, 0, .4)); obj(ball(.22, GOLD2), sceptre, (0, 0, -1.95)); obj(ball(.3, GOLD), sceptre, (0, 0, 2.7))
obj(box(1.35, .1, 1.35, GOLD2), sceptre, (0, 0, 3.55)); obj(plane(1.25, 1.25, LATERM), sceptre, (0, -.06, 3.55))
stmp = empty(ARMS[0], (-1.45, -.75, -2.0))
obj(cone(.22, .16, .8, GOLD2, 12), stmp, (0, 0, -.1)); obj(box(.9, .9, .5, RED, .08), stmp, (0, 0, -.7)); obj(plane(.82, .45, DUE), stmp, (0, -.46, -.7))
head = empty(body, (0, -.35, 6.0))
obj(box(2.5, .5, 2.5, GOLD2, .24), head, (0, .25, .55)); obj(plane(2.15, 2.35, PLAN), head, (0, -.02, .55))
for i in (-1, 0, 1): obj(cone(.22, 0, 1.5 - abs(i) * .25, GOLD, 5, sm=False), head, (i * .8, .3, 1.37), (0, i * .3, 0))
EYES, BROWS = [], []
for s in (-1, 1):
    obj(box(.62, .08, .4, DARK, .1), head, (s * .46, -.06, .8))
    EYES.append(obj(box(.44, .1, .2, EYE, .08), head, (s * .46, -.11, .8)))
    BROWS.append(obj(box(.78, .14, .14, DARK, .05), head, (s * .48, -.14, 1.14)))
mouth = obj(box(.8, .08, .1, DARK, .03), head, (0, -.08, .17))
# the crown of postponed work
crown = empty()
obj(cone(1.15, 1.3, .55, GOLD, 32, False), crown, (0, 0, 0)); obj(torus(1.27, .1, GOLD2), crown, (0, 0, -.24)); obj(torus(1.15, .07, GOLD2), crown, (0, 0, .28))
for i in range(12):
    a = -math.pi / 2 + i * math.tau / 12; h = .85 if i % 2 == 0 else .6
    obj(cone(.2, 0, h, GOLD, 4, sm=False), crown, (math.cos(a) * 1.15, math.sin(a) * 1.15, .27 + h / 2))
    obj(ball(.09, EYE, 1), crown, (math.cos(a) * 1.15, math.sin(a) * 1.15, .3 + h))
for i, m in zip((-1, 0, 1), (NOTES[0], NOTES[1], NOTES[2])):
    a = -math.pi / 2 + i * .6
    obj(plane(.55, .55, m), crown, (math.cos(a) * 1.34, math.sin(a) * 1.34, .04), (0, i * .12, i * .6))
# the pencil and the first tick
pencil = empty()
obj(cone(.17, .17, 2.4, PEN, 6, sm=False), pencil); obj(cone(.18, .18, .26, GOLD2, 12), pencil, (0, 0, 1.33)); obj(cone(.17, .17, .26, PINK, 12), pencil, (0, 0, 1.58))
obj(cone(.04, .17, .42, WOOD, 6, sm=False), pencil, (0, 0, -1.41)); obj(cone(0, .045, .12, DARK, 6, sm=False), pencil, (0, 0, -1.67))
def tickmark(parent, loc, k):
    e = empty(parent, loc); e.scale = (k, k, k)
    obj(box(.42, .08, .14, TICK, .04), e, (-.17, 0, -.08), (0, math.radians(45), 0)); obj(box(.82, .08, .14, TICK, .04), e, (.24, 0, .06), (0, math.radians(-50), 0))
    return e
chest_tick = tickmark(chest, (-1.06, -.06, .93), .45)

# notes that get ticked off, up close in front of the camera
PROPS = empty(loc=(11.0, -9.0, 0))
BIG = []
obj(box(9.0, .3, 6.2, ROY, .2), PROPS, (0, .25, 3.6)); obj(box(9.5, .2, .25, GOLD, .08), PROPS, (0, .1, 6.8)); obj(box(9.5, .2, .25, GOLD, .08), PROPS, (0, .1, .4))
for i in range(8):
    x, z = -2.7 + (i % 4) * 1.8, 4.6 - (i // 4) * 2.0
    e = empty(PROPS, (x, 0, z)); obj(plane(1.45, 1.45, note_me[i % 5].materials[0]), e)
    BIG.append((e, tickmark(e, (0, -.12, 0), 1.35), Vector((x, 0, z)), R.uniform(-.14, .14)))

# calendar pages, dust, the shock ring
page_me = plane(.8, .8, CAL)
PAGES = [(obj(page_me), [R.random() for _ in range(8)]) for _ in range(110)]
mote_me = ball(.028, MOTE, 1)
MOTES = [(obj(mote_me), [R.random() for _ in range(6)]) for _ in range(150)]
ring = obj(torus(1.0, .025, RING, 80, 6))
ring2 = obj(torus(1.0, .022, RING, 80, 6), rot=(math.pi / 2, 0, 0))
tongue = obj(box(.5, .06, .22, mat("tongue", hexc(0xd0486a), .6, emit=hexc(0xd0486a), estr=.5), .08), head, (0, -.13, -.22))
dust_me = ball(.12, mat("dust", hexc(0x8a70a0), .9, emit=hexc(0x6a4a80), estr=.25), 1)
DUST = [(obj(dust_me), [R.random() for _ in range(5)]) for _ in range(110)]

# ---------------------------------------------------------------- lights
moon = light("AREA", (0, 6.0, 13), (.35, .42, 1.0), 900, 5); aim(moon, (0, 1, 3))
fill = light("AREA", (-9, -14, 9), (.6, .5, 1.0), 420, 8); aim(fill, (0, 2, 4))
key = light("SPOT", (6, -9, 14), (1.0, .82, .5), 0, math.radians(42)); aim(key, (0, 1.5, 5))
rim = light("SPOT", (-6, 7, 13), (.75, .5, 1.0), 1200, math.radians(55)); aim(rim, (0, 1, 5))
hgl = light("POINT", HG + Vector((0, -2.8, -1)), (1.0, .66, .2), 40, .6)
dawn = light("AREA", (12, -6, 10), (1.0, .72, .42), 0, 6); aim(dawn, (0, -1, 2))
sparkle = light("AREA", (2, -9, 4), (1.0, .9, .7), 0, 2.5); aim(sparkle, (-2.6, -4.4, .5))

cam_d = bpy.data.cameras.new("c"); cam = bpy.data.objects.new("c", cam_d); S.collection.objects.link(cam); S.camera = cam
def look(pos, target, lens, fstop=None, shake=0.0, t=0.0, roll=0.0, focus=None):
    pos, target = Vector(pos), Vector(target)
    if shake: pos += Vector((math.sin(t * 71), 0, math.sin(t * 93 + 1))) * shake
    cam.location = pos; q = (target - pos).to_track_quat("-Z", "Y")
    cam.rotation_euler = (q.to_matrix() @ Matrix.Rotation(roll, 3, "Z")).to_euler()
    cam_d.lens = lens; cam_d.dof.use_dof = fstop is not None
    if fstop: cam_d.dof.aperture_fstop = fstop; cam_d.dof.focus_distance = ((focus and Vector(focus)) or target).__sub__(pos).length

# where he speaks, film seconds -> (voice file, from, to)
VOICE = [(6.25, "chronos_intro1", 1.1, 2.45), (8.15, "chronos_intro1", 2.75, 4.1), (9.4, "chronos_intro1", 4.45, 5.35),
         (ENT + 2.55, "chronos_fall", 1.0, 3.55), (ENT + 5.2, "chronos_fall", 5.2, 6.75)]
def talking(t):
    import wave, array
    for at, name, a, b in VOICE:
        if at <= t < at + b - a:
            with wave.open(os.path.join(HERE, "..", "voices", name + ".wav")) as w:
                w.setpos(int((a + t - at) * w.getframerate())); x = array.array("h", w.readframes(w.getframerate() // FPS))
            return clamp(sum(abs(v) for v in x) / max(1, len(x)) / 4500)
    return 0.0

def set_scene(f):
    t = f / FPS
    d = t >= ENT
    u = t - ENT                                   # seconds into the defeat
    # torches light one after another
    for f1, f2, lt, z, i in TORCH:
        on = 1.0 if d else smooth(.35 + i * .38, .6 + i * .38, t)
        flick = 1 + .14 * math.sin(t * 17 + i * 3) + .09 * math.sin(t * 29 + i)
        f1.scale = (on * (1 + .08 * math.sin(t * 23 + i)),) * 2 + (on * flick,); f2.scale = (on, on, on * (2 - flick))
        f1.location.z = z + .12 * (flick - 1); f1.hide_render = f2.hide_render = on < .01
        lt.data.energy = 330 * on * flick * (1 - (.55 * smooth(6.2, 8.5, u) if d else 0))
    # the hourglass
    if not d:
        flip = smooth(3.25, 4.25, t)
        hg.rotation_euler = (0, math.pi * (1 - flip), 0); hg.location = HG + Vector((0, 0, .7 * math.sin(math.pi * flip)))
        run, amt = smooth(4.2, 4.35, t), lerp(1.0, .86, smooth(4.2, ENT, t))
    else:
        hg.rotation_euler = (0, 0, 0); hg.location = HG
        amt = .2 * (1 - smooth(1.75, 3.35, u)); run = 1 - smooth(3.1, 3.4, u)
    flipping = not d and t < 4.2
    k = max(amt, .001)
    sand_top.scale = (k ** .45, k ** .45, k ** .7); sand_top.hide_render = flipping or amt < .004
    sand_bot.scale = (lerp(.45, 1.0, 1 - amt),) * 2 + (lerp(.25, 1.25, 1 - amt),)
    if flipping:                                  # before the turn the sand rests in the end that is down
        sand_bot.location = (0, 0, 3.52); sand_bot.rotation_euler = (math.pi, 0, 0); sand_bot.scale = (1, 1, 1.25)
    else: sand_bot.location = (0, 0, -3.52); sand_bot.rotation_euler = (0, 0, 0)
    h = 3.52 - 1.5 * sand_bot.scale.z
    stream.location = (0, 0, -h / 2); stream.scale = (run, run, max(.01, h)); stream.hide_render = run < .05 or flipping
    for i, g in enumerate(GRAINS):
        p = (t * 1.9 + i / 40) % 1
        g.location = (math.sin(i * 7.1) * .09, math.cos(i * 3.3) * .09, -p * p * h); g.hide_render = run < .05 or flipping
    hgl.data.energy = 60 if not d else lerp(220, 30, smooth(3.0, 3.6, u))
    # the king: seated, rising, slamming; in the defeat slumped, then at work
    talk = talking(t)
    breathe = math.sin(t * 2.1) * .04
    if not d:
        rise = smooth(6.05, 7.3, t)
        roar = smooth(8.34, 8.5, t) * (1 - smooth(10.02, 10.14, t))
        ha = smooth(9.45, 9.55, t) * (1 - smooth(10.02, 10.14, t))
        king.location = vl((0, 4.3, -.35), (0, 1.9, 1.0), rise) + Vector((0, 0, breathe))
        body.scale = (1, 1, lerp(.76, 1.0, rise)); body.rotation_euler = (0, 0, 0)
        eyes = smooth(5.35, 5.6, t)
        head.rotation_euler = (lerp(.3, 0, smooth(5.0, 5.7, t)) - .1 * roar, .06 * math.sin(t * 38) * roar, 0)
        head.location = (0, -.35 - 1.7 * roar * (.75 + .25 * smooth(8.5, 9.2, t)) - .5 * ha, 6.0 + .15 * roar)
        lift = smooth(7.35, 7.8, t) * (1 - smooth(7.93, 8.04, t))
        for i, a in enumerate(ARMS):
            s = 1 if i else -1
            a.location = (s * 2.35, -.4, 3.9 + (lift * 2.0 if i else 0))
            a.rotation_euler = (-.25 * lift if i else 0, s * (-.1 * math.sin(t * 1.5) - .5 * roar), 0)
        sceptre.rotation_euler = (0, -.25 * lift + .06, 0); sceptre.location = (1.45, -.75, -2.0 - .25 * smooth(7.93, 8.04, t))
        brow = .3
    else:
        roar = ha = 0.0; head.location = (0, -.35, 6.0)
        slump = smooth(.9, 2.6, u) * (1 - smooth(6.9, 7.7, u))
        king.location = (0, 1.9 - .5 * smooth(4.6, 6.0, u), 1.0 + breathe)
        body.scale = (1, 1, 1 - .07 * slump); body.rotation_euler = (.07 * slump, 0, 0)
        eyes = 1.0 - .62 * slump
        head.rotation_euler = (.26 * slump, .08 * math.sin(u * 2) * slump, 0)
        for i, a in enumerate(ARMS):
            s = 1 if i else -1
            a.location = (s * 2.35, -.4, 3.9 - .4 * slump); a.rotation_euler = (0, s * -.12 * slump, 0)
        sceptre.rotation_euler = (0, .06, 0); sceptre.location = (1.45, -.75, -2.0)
        brow = lerp(lerp(.3, -.3, smooth(.9, 2.0, u)), -.04, smooth(7.5, 7.9, u))
    blink = 1 if (t % 2.9) > .13 else .15
    for i, e in enumerate(EYES): e.scale = (1, 1, max(.08, eyes * blink))
    for i, b in enumerate(BROWS): b.rotation_euler = (0, (1 if i == 0 else -1) * brow, 0)
    mouth.scale = (1 - .25 * talk + .55 * roar, 1, 1 + 4.5 * talk * (1 - roar) + (7.5 + 2.5 * talk + 2.2 * ha) * roar)
    mouth.location.z = lerp(.17, .05, roar) - .06 * ha; tongue.hide_render = roar < .5
    sceptre.hide_render = False
    for o in sceptre.children: o.hide_render = d and u > 4.6
    # pencil: waiting on the marble, then picked up, then writing
    floorp = Vector((1.7, -4.3, .18))
    pencil.hide_render = not d or u < 3.6
    for o in pencil.children: o.hide_render = pencil.hide_render
    pencil.location = floorp; pencil.rotation_euler = (0, math.pi / 2, .5)
    for o in chest_tick.children: o.hide_render = True
    if d and u > 4.6:
        bpy.context.view_layer.update()
        inv = body.matrix_world.inverted()
        reach, up, write = smooth(5.3, 6.2, u), smooth(6.35, 7.15, u), smooth(7.2, 7.7, u)
        rest = Vector((3.8, -.9, 1.9))
        hand = rest.lerp(inv @ (floorp + Vector((.25, 0, .3))), reach)
        at_list = Vector((.2, -2.9, 3.25)) + Vector((math.sin(u * 22) * .14, 0, math.cos(u * 17) * .09)) * write * (1 - smooth(8.0, 8.3, u))
        hand = hand.lerp(at_list, up)
        a = ARMS[1]; a.rotation_euler = (0, 2.3 * up, 0)
        a.location = hand - a.rotation_euler.to_matrix() @ Vector((1.45, -.5, -2.0))
        if u >= 6.2:
            wp = body.matrix_world @ (hand + Vector((-.3, -.25, -.1)))
            pencil.location = floorp.lerp(wp, smooth(6.2, 6.5, u))
            pencil.rotation_euler = Vector((0, math.pi / 2, .5)).lerp(Vector((0, 2.15, .12)), up)
        if u >= 7.65:
            k = .95 * (1 + .8 * (1 - smooth(7.65, 7.9, u)))
            chest_tick.scale = (k, k, k)
            for o in chest_tick.children: o.hide_render = False
    bpy.context.view_layer.update()
    # the crown: on his head until it tips off and spins on the marble
    on_head = head.matrix_world @ Matrix.Translation((0, .15, 2.2))
    if not d or u < 3.3:
        wob = 0 if not d else math.sin(u * 14) * .08 * smooth(2.6, 3.3, u)
        crown.matrix_world = on_head @ Matrix.Rotation(wob, 4, "Y")
    else:
        land = Vector((-2.6, -4.4, 0))
        if u < 4.0:
            p = (u - 3.3) / .7; a = on_head.translation; b = land + Vector((0, 0, .75))
            pos = a.lerp(b, p); pos.z = a.z + (b.z - a.z) * p * p + 1.0 * math.sin(math.pi * p) * (1 - p)
            crown.matrix_world = Matrix.Translation(pos) @ Matrix.Rotation(.55 * p + 6.28 * 0 , 4, "Y") @ Matrix.Rotation(-.3 * p, 4, "X")
        else:                                     # like a spinning coin, faster and flatter until it rests
            v = clamp((u - 4.0) / 1.45)
            tilt = .5 * (1 - v) ** 1.3
            phi = 7 * (u - 4.0) + 9 * (u - 4.0) ** 2 * (1 - .5 * v) if u < 5.45 else 29.07
            hop = .45 * abs(math.sin((u - 4.0) * 11)) * max(0, 1 - (u - 4.0) / .45)
            crown.matrix_world = (Matrix.Translation(land + Vector((0, 0, .28 + 1.3 * math.sin(tilt) + hop))) @ Matrix.Rotation(phi, 4, "Z")
                                  @ Matrix.Rotation(tilt, 4, "X") @ Matrix.Rotation(-phi * .85, 4, "Z"))
    # the big notes being ticked off
    for i, (e, tk, rest, r0) in enumerate(BIG):
        when = .22 + i * .17
        hide = not d or u > 2.0
        for o in list(e.children): o.hide_render = hide
        for o in tk.children: o.hide_render = hide or u < when
        k = 1.35 * (1 + .9 * (1 - smooth(when, when + .14, u))); tk.scale = (k, k, k)
        fall = max(0, u - when - .35)
        e.location = rest + Vector((math.sin(fall * 6 + i) * .3 * min(1, fall * 2), -.4 * fall, -3.6 * fall * fall))
        e.rotation_euler = (fall * 2.2, r0 + fall * (1.4 if i % 2 else -1.4), 0)
    for o in PROPS.children:
        if o.type == "MESH": o.hide_render = not d or u > 2.0
    # calendar pages
    for i, (o, r) in enumerate(PAGES):
        o.hide_render = True
        if not d and 4.3 < t:
            burst = t > 8.0
            start = 4.3 + r[0] * 1.8
            if t > start:
                tp = t if t < 7.35 else (7.35 + .12 * (t - 7.35) if t < 8.02 else t - .58)
                a = r[1] * math.tau + (tp - start) * (.9 + r[2])
                rad = 5.0 + r[3] * 6 + (3.5 * smooth(8.0, 9.0, t) if burst else 0)
                z = (r[4] * 11 + (tp - start) * (1.2 + r[5])) % 12.5
                pos = Vector((math.cos(a) * rad, 1.0 + math.sin(a) * rad * .55, z))
                p = clamp((t - start) / .5); pos = Vector((-14 if r[6] < .5 else 14, 0, z)).lerp(pos, p)
                if pos.y > (5.5 if 8.34 <= t < 10.1 else -.5 if t >= 7.35 else -6.5): o.location = pos; o.rotation_euler = (math.sin(t * 3 + i) * .8, t * 2 + i, a); o.scale = (1, 1, 1); o.hide_render = False
        elif d and u > 7.0 and i < 40:
            z = 11 - (u - 7.0) * (1.4 + r[1]) - r[2] * 4
            if z > .1:
                o.location = ((r[3] - .5) * 18, -1 + r[4] * 6, z); o.rotation_euler = (u * 2 + i, i, u + i); o.scale = (.45, .45, .45); o.hide_render = False
    for i, (o, r) in enumerate(MOTES):
        o.location = ((r[0] - .5) * 24 + math.sin(t * .5 + i) * .4, -9 + r[1] * 17, (r[2] * 12 + t * (.15 + r[3] * .3)) % 12)
        o.hide_render = o.location.y < (4 if not d and 7.35 < t else -6) or (not d and t < .5 + r[4] * 2)
    # the sceptre slam: ring and dust
    s = t - 8.02
    hit = Vector((3.8, .3, 1.05))
    ring.hide_render = d or not 0 <= s < .9
    if not ring.hide_render: ring.location = hit; ring.scale = (1 + s * 16, 1 + s * 16, 1.5)
    s2 = t - 9.5 if t >= 9.5 else t - 8.4
    ring2.hide_render = d or not 0 <= s2 < .8
    if not ring2.hide_render: ring2.location = (0, 3.6, 7.6); ring2.scale = (1 + s2 * 13, 1 + s2 * 13, 1 + s2 * 13)
    for o, r in DUST:
        o.hide_render = d or not 0 <= s < 1.5
        if not o.hide_render:
            a = r[0] * math.tau; sp = 2 + r[1] * 7
            o.location = hit + Vector((math.cos(a) * sp * (1 - math.exp(-s * 2.2)), math.sin(a) * sp * .6 * (1 - math.exp(-s * 2.2)), r[2] * 1.6 * s - .7 * s * s))
            o.scale = (max(.05, .6 * (1 - s / 1.5)),) * 3
    # ---- light moods
    if not d:
        hush = smooth(7.35, 7.55, t) * (1 - smooth(7.96, 8.04, t))
        fill.data.energy = lerp(50, 420, smooth(.5, 3.0, t)) * (1 - .6 * smooth(5.0, 5.4, t) * (1 - smooth(5.9, 6.4, t))) * (1 - .65 * hush)
        moon.data.energy = 900
        key.data.energy = (2600 * smooth(5.9, 7.2, t) + 1500 * smooth(8.0, 8.1, t)) * (1 - .5 * hush)
        rim.data.energy = 1200 + 1500 * smooth(5.2, 6.0, t)
        dawn.data.energy = 0; sparkle.data.energy = 0
        BG.inputs["Color"].default_value = (0.02, 0.008, 0.06, 1)
    else:
        warm = smooth(6.3, 8.4, u)
        fill.data.energy = 420; moon.data.energy = 900
        key.data.energy = lerp(2000, 700, smooth(1.5, 3.0, u)) + 1800 * warm
        rim.data.energy = 1800
        dawn.data.energy = 2600 * warm
        sparkle.data.energy = 260 * smooth(3.6, 4.1, u) * (1 - smooth(5.4, 5.6, u))
        MOON.node_tree.nodes["Principled BSDF"].inputs["Emission Color"].default_value = (*[lerp(a, b, warm) for a, b in zip(hexc(0x3048b0), hexc(0xffb460))], 1)
    if not d: MOON.node_tree.nodes["Principled BSDF"].inputs["Emission Color"].default_value = (*hexc(0x3048b0), 1)
    # ---- camera
    sh = lambda a, amp, ln=.5: amp * max(0, 1 - (t - a) / ln) if t >= a else 0
    if not d:
        if t < 3.0:        # wide: the hall wakes, torch by torch
            k = smooth(0, 3.0, t); look(vl((0, -30, 10), (0, -22, 6.5), k), vl((0, 4, 6), (0, 4, 5), k), 28)
        elif t < 4.5:      # the hourglass turns over
            k = smooth(3.0, 4.5, t); look(vl((-2.0, -20, 1.6), (-5.0, -17, 2.6), k), HG + Vector((.6, 0, .4)), 40, 1.6)
        elif t < 6.0:      # pages fly; close on his face as the eyes open
            k = smooth(4.5, 6.0, t); look(vl((5.0, -13, 7.5), (1.2, -5.5, 6.9), k), (0, 3.9, 6.5), lerp(34, 55, k), 1.4)
        elif t < 7.35:     # seen from the floor: he rises
            k = smooth(6.0, 7.35, t); look(vl((-4.6, -13.0, .5), (-2.8, -13.5, .4), k), (0, 2, 5.7), 29)
        elif t < 8.0:      # one quiet beat: the sceptre goes up
            k = smooth(7.35, 8.0, t); look(vl((7.5, -20, 2.2), (6.8, -18.5, 2.0), k), (1.6, 1, 6.8), 36)
        elif t < 8.36:     # it strikes
            look((8.5, -10.5, 1.5), (3.5, .3, 2.5), 36, None, sh(8.02, .4, .45), t, -.07)
        elif t < 10.1:     # the roar, right into the lens
            k = smooth(8.36, 9.3, t); j = smooth(9.46, 9.62, t)
            look(vl((.5, -15.0, 6.2), (.2, -13.4, 6.3), k).lerp(Vector((-.2, -13.0, 5.9)), j), (0, 0, 8.45), 42, None, sh(8.4, .22, 1.0) + sh(9.5, .3, .6), t, lerp(.07, .03, k) - .08 * j)
        else:              # the king of Later
            k = smooth(10.1, ENT, t); look(vl((0, -20, 2.4), (0, -24, 3.2), k), vl((0, 2, 5.6), (0, 2, 5.4), k), 33, None, sh(10.1, .12, .5), t)
    else:
        if u < 1.9:        # the notes tick off one by one
            k = smooth(0, 1.9, u); look((11.0 + lerp(-1.3, 1.2, k), -22.5 + 1.0 * k, 3.7), (11.0 + lerp(-.6, .5, k), -9, lerp(3.8, 3.2, k)), 45, 1.4)
        elif u < 3.2:      # the sand runs out
            k = smooth(1.9, 3.2, u); look(vl((-5.4, -20.5, 5.4), (-6.6, -18.5, 5.0), k), HG + Vector((0, 0, .2)), 37, 1.8)
        elif u < 3.95:     # the crown slips
            look((-3.8, -17, 4.0), (-1.0, -1, 7.4 - 3.4 * smooth(3.5, 3.95, u)), 35)
        elif u < 5.4:      # close-up: it spins on the marble
            k = smooth(3.95, 5.4, u); look(vl((1.8, -14.5, 4.6), (-.4, -12.6, 3.0), k), (-2.6, -4.4, .8), 55, 1.0)
        elif u < 6.5:      # the pencil
            k = smooth(5.4, 6.5, u); look(vl((5.6, -10.6, 1.0), (5.0, -10.0, 1.5), k), vl((2.2, -4.0, .9), (2.4, -3.5, 1.4), k), 42, 1.4)
        else:              # and he starts
            k = smooth(6.5, DEF, u); look(vl((2.4, -16.5, 4.2), (.4, -22, 4.0), k), vl((.2, -.6, 5.5), (0, 1, 5.4), k), 38)

def render(f, path=None, pct=100, samples=8):
    set_scene(f); C.samples = samples; S.render.resolution_percentage = pct
    S.render.filepath = path or os.path.join(OUT, "%04d.png" % f)
    bpy.ops.render.render(write_still=True)

if __name__ == "__main__":
    import time
    if sys.argv[1] == "stills":
        for f in map(int, sys.argv[2:]):
            a = time.time(); render(f, os.path.join(WORK, "still_%04d.png" % f), 75); print("frame", f, round(time.time() - a, 1), flush=True)
    else:
        for f in range(int(sys.argv[2]), min(int(sys.argv[3]), TOTAL)):
            p = os.path.join(OUT, "%04d.png" % f)
            if not os.path.exists(p): render(f, p + ".tmp.png"); os.replace(p + ".tmp.png", p); print("done", f, flush=True)
