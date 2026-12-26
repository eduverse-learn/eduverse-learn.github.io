"""The Shortcut Bot: entrance and defeat films. A neon answer factory, built by code and rendered with Cycles.
   python film.py stills 40 200 ...   |   python film.py render 0 420      (FILM_WORK = where frames go)"""
import bpy, bmesh, math, os, random, sys
from mathutils import Vector, Matrix, Euler, noise
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.environ.get("FILM_WORK", HERE)
OUT = os.path.join(WORK, "raw"); TEX = os.path.join(WORK, "tex_%d" % os.getpid())
os.makedirs(OUT, exist_ok=True); os.makedirs(TEX, exist_ok=True)
FPS = 24
ENT = 10.25                     # seconds of entrance; the defeat follows
DEF = 7.75
TOTAL = int((ENT + DEF) * FPS)
W, H = 1024, 428
FONT = "/usr/share/fonts/truetype/dejavu/"
def font(name, size): return ImageFont.truetype(FONT + name, size)
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def smooth(a, b, x):
    u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u)
def lerp(a, b, u): return a + (b - a) * u
def vl(a, b, u): return Vector(a).lerp(Vector(b), u)
R = random.Random(11)

# ---------------------------------------------------------------- scene
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
S.render.engine = "CYCLES"
C = S.cycles
C.device = "CPU"; C.samples = 8; C.use_adaptive_sampling = True; C.adaptive_threshold = 0.12
C.use_denoising = True; C.max_bounces = 3; C.glossy_bounces = 2; C.diffuse_bounces = 1; C.transmission_bounces = 2
C.use_light_tree = False                # many small glowing things: they glow, but lamps do the lighting
C.transparent_max_bounces = 8; C.caustics_reflective = False; C.caustics_refractive = False; C.sample_clamp_indirect = 4.0
S.render.resolution_x, S.render.resolution_y = W, H
S.render.use_persistent_data = False          # the screen texture changes between frames
if os.environ.get("FILM_THREADS"):
    S.render.threads_mode = "FIXED"; S.render.threads = int(os.environ["FILM_THREADS"])
S.render.image_settings.file_format = "PNG"
S.view_settings.view_transform = "AgX"
S.view_settings.look = "AgX - Medium High Contrast"
world = bpy.data.worlds.new("w"); S.world = world; world.use_nodes = True
bg = world.node_tree.nodes["Background"]; bg.inputs["Color"].default_value = (0.006, 0.006, 0.022, 1)

# ---------------------------------------------------------------- materials
def mat(name, color, rough=0.4, emit=None, estr=0.0, metal=0.0, coat=0.0, image=None, bump=0.0, bscale=3.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; p = t.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*color, 1); p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal; p.inputs["Coat Weight"].default_value = coat
    if emit:
        p.inputs["Emission Color"].default_value = (*emit, 1); p.inputs["Emission Strength"].default_value = estr
    if image:
        tx = t.nodes.new("ShaderNodeTexImage"); tx.image = image; tx.name = "img"
        t.links.new(tx.outputs["Color"], p.inputs["Base Color"])
        t.links.new(tx.outputs["Color"], p.inputs["Emission Color"]); p.inputs["Emission Strength"].default_value = estr
    if bump:
        n = t.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = bscale; n.inputs["Detail"].default_value = 4
        g = t.nodes.new("ShaderNodeNewGeometry"); b = t.nodes.new("ShaderNodeBump")
        b.inputs["Strength"].default_value = bump; b.inputs["Distance"].default_value = 0.2
        t.links.new(g.outputs["Position"], n.inputs["Vector"]); t.links.new(n.outputs["Fac"], b.inputs["Height"]); t.links.new(b.outputs[0], p.inputs["Normal"])
    return m
def estr(m, v): m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = v
def ecol(m, c): m.node_tree.nodes["Principled BSDF"].inputs["Emission Color"].default_value = (*c, 1)
def lin(h):
    def f(v): v /= 255; return v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4
    return (f(h >> 16 & 255), f(h >> 8 & 255), f(h & 255))

M_SHELL = mat("shell", lin(0xe8ecf4), 0.3, metal=0.55, coat=0.6, bump=0.04, bscale=14)
M_SHADE = mat("shade", lin(0x9aa8c4), 0.32, metal=0.8)
M_DARK = mat("dark", lin(0x1c2436), 0.25, coat=1.0)
M_BLACK = mat("black", (0.004, 0.005, 0.01), 0.4)
M_RED = mat("red", lin(0xe0344a), 0.2, coat=1.0, emit=lin(0xe0344a), estr=1.1)
M_BLU = mat("blu", lin(0x2a6ac8), 0.2, coat=1.0, emit=lin(0x2a6ac8), estr=1.6)
M_GRN = mat("grn", lin(0x2ac080), 0.2, coat=1.0, emit=lin(0x2ac080), estr=1.1)
M_AMB = mat("amb", lin(0xffc850), 0.2, coat=1.0, emit=lin(0xffc850), estr=1.1)
M_EYE = mat("eye", (1.0, 0.15, 0.12), 0.3, emit=(1.0, 0.04, 0.03), estr=7)
M_TIP = mat("tip", lin(0xe0344a), 0.3, emit=(1.0, 0.03, 0.02), estr=5)
M_FLOOR = mat("floor", (0.012, 0.013, 0.024), 0.22, metal=0.35, bump=0.12, bscale=0.9)
M_WALL = mat("wall", (0.016, 0.018, 0.04), 0.55, metal=0.3, bump=0.2, bscale=0.5)
M_MACH = mat("mach", (0.04, 0.045, 0.085), 0.35, metal=0.7)
M_STEEL = mat("steel", (0.3, 0.33, 0.42), 0.3, metal=1.0)
M_BELT = mat("belt", (0.012, 0.012, 0.016), 0.6)
M_CYAN = mat("cyan", (0.0, 0.6, 0.8), 0.4, emit=(0.0, 0.75, 1.0), estr=4)
M_MAG = mat("mag", (0.8, 0.0, 0.5), 0.4, emit=(1.0, 0.02, 0.45), estr=4)
M_PINK = mat("pink2", (0.8, 0.1, 0.4), 0.4, emit=(1.0, 0.12, 0.55), estr=3)
M_VIO = mat("vio", (0.3, 0.1, 0.8), 0.4, emit=(0.28, 0.08, 1.0), estr=4)
M_LAMP = mat("lamp", (1.0, 0.9, 0.75), 0.4, emit=(0.75, 0.82, 1.0), estr=6)
M_WOOD = mat("wood", (0.22, 0.095, 0.03), 0.4, coat=0.4, bump=0.1, bscale=9)
M_PEN = mat("pen", (0.85, 0.5, 0.02), 0.3, coat=1.0, emit=(0.85, 0.5, 0.02), estr=0.12)
M_GRAPH = mat("graph", (0.02, 0.02, 0.025), 0.3, metal=0.5)
M_ERASE = mat("eraser", (0.7, 0.2, 0.25), 0.6)
M_SPARK = mat("spark", (1.0, 0.6, 0.2), 0.4, emit=(1.0, 0.45, 0.08), estr=14)
M_SPARK2 = mat("spark2", (0.3, 0.8, 1.0), 0.4, emit=(0.15, 0.7, 1.0), estr=14)
M_DUST = mat("dust", (0.4, 0.5, 1.0), 0.4, emit=(0.3, 0.45, 1.0), estr=2.0)

# ---------------------------------------------------------------- mesh helpers
def link(o): S.collection.objects.link(o); return o
def obj(mesh, m=None, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), name="o"):
    if m is not None and not mesh.materials: mesh.materials.append(m)
    o = bpy.data.objects.new(name, mesh); link(o)
    o.parent = parent; o.location = loc; o.rotation_euler = rot; o.scale = scale
    return o
def empty(parent=None, loc=(0, 0, 0)):
    o = bpy.data.objects.new("e", None); link(o); o.parent = parent; o.location = loc; return o
def finish(bm, smooth_=True, name="m"):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    if smooth_:
        for p in me.polygons: p.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(38))
    return me
_cache = {}
def box(w, d, h, bev=0.0, seg=2):
    key = ("b", w, d, h, bev, seg)
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co.x *= w; v.co.y *= d; v.co.z *= h
    if bev: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bev, segments=seg, affect="EDGES", profile=0.5)
    return finish(bm, bool(bev))
def cyl(r1, h, r2=None, sides=20, caps=True):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=caps, segments=sides, radius1=r1, radius2=r1 if r2 is None else r2, depth=h)
    return finish(bm)
def sph(r, sub=3):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r); return finish(bm)
def torus(R_, r_, n=28, k=10):
    v = []; f = []
    for i in range(n):
        a = i / n * 2 * math.pi
        for j in range(k):
            b = j / k * 2 * math.pi
            v.append(((R_ + r_ * math.cos(b)) * math.cos(a), r_ * math.sin(b), (R_ + r_ * math.cos(b)) * math.sin(a)))
    for i in range(n):
        for j in range(k):
            f.append((i * k + j, ((i + 1) % n) * k + j, ((i + 1) % n) * k + (j + 1) % k, i * k + (j + 1) % k))
    me = bpy.data.meshes.new("torus"); me.from_pydata(v, [], f); me.update()
    for p in me.polygons: p.use_smooth = True
    return me
def stick(o, a, b, r=1.0):
    """stretch a unit cylinder (radius 1, height 1) between two points of its parent"""
    a, b = Vector(a), Vector(b); d = b - a
    o.location = (a + b) / 2; o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = d.to_track_quat("Z", "Y"); o.scale = (r, r, max(d.length, .001))
UCYL = cyl(1, 1, sides=14)
def rod(a, b, r, m, parent=None):
    me = UCYL.copy(); me.materials.clear(); o = obj(me, m, parent); stick(o, a, b, r); return o

# ---------------------------------------------------------------- textures
def swap(material, path):
    node = material.node_tree.nodes["img"]
    old = node.image
    node.image = bpy.data.images.load(path, check_existing=False)
    if old and old.users == 0: bpy.data.images.remove(old)

def screen_image(state, p):
    """the face of the bot, 760 x 520"""
    im = Image.new("RGB", (760, 520), (4, 12, 28)); d = ImageDraw.Draw(im)
    d.rectangle([10, 10, 749, 509], outline=(50, 86, 150), width=8)
    mono = "DejaVuSansMono-Bold.ttf"; bold = "DejaVuSans-Bold.ttf"
    def mid(s, y, size, col, name=bold):
        f = font(name, size); d.text(((760 - f.getlength(s)) / 2, y - size * .6), s, font=f, fill=col)
    def bar(y, k, col):
        d.rectangle([120, y, 640, y + 34], outline=col, width=4)
        d.rectangle([128, y + 8, 128 + int(504 * clamp(k)), y + 26], fill=col)
    green = (42, 255, 192); amber = (255, 176, 32); red = (255, 70, 60); blue = (138, 184, 255)
    if state == "boot":          # p = seconds
        lines = [("> BOOTING SHORTCUT-OS", green), ("> LOADING ANSWERS....", green), ("> THINKING.......NONE", amber)]
        shown = max(0, p - .15) * 34
        f = font(mono, 40); y = 140
        for s, col in lines:
            if shown <= 0: break
            d.text((70, y), s[:int(shown) + 1], font=f, fill=col); shown -= len(s); y += 76
        if int(p * 5) % 2 == 0: d.rectangle([70, y + 4, 96, y + 44], fill=green)
        bar(392, p / 1.75, green)
    elif state == "offer":
        mid("HOMEWORK?", 190, 70, blue); mid("COPY  [Y/n]", 318, 84, green)
    elif state == "quiet":
        mid(". " * (1 + int(p) % 3), 250, 90, (80, 130, 220))
    elif state == "scan":
        mid("SCANNING", 190, 80, red); mid("YOUR BRAIN", 310, 74, red)
    elif state == "roar":        # p = how far the mouth is open
        d.rectangle([20, 20, 739, 499], fill=(46, 4, 18))
        hh = int(40 + 200 * clamp(p)); top, bot = 260 - hh, 260 + hh
        d.rounded_rectangle([50, top, 710, bot], radius=min(110, hh), fill=(8, 0, 6), outline=(255, 70, 90), width=20)
        for i in range(7):
            x = 100 + i * 80; th = int(24 + 46 * clamp(p))
            d.polygon([(x, top + 14), (x + 72, top + 14), (x + 36, top + 14 + th)], fill=(255, 244, 222))
            d.polygon([(x, bot - 14), (x + 72, bot - 14), (x + 36, bot - 14 - th)], fill=(255, 244, 222))
        if p > .6: mid("COPY!", 262, 150, (255, 196, 40))
    elif state == "copying":
        mid("COPYING…", 215, 80, green); bar(320, p, green)
    elif state == "fail":
        mid("COPY FAILED", 190, 78, red); mid("NOTHING TO COPY", 320, 56, amber)
    elif state == "nosource":
        mid("WHY ???", 190, 110, amber); mid("NO SOURCE FOUND", 330, 54, red)
    elif state == "error":
        d.rectangle([20, 20, 739, 499], fill=(70, 6, 12)); mid("ERROR", 190, 130, (255, 230, 225)); mid("LEARNING DETECTED", 340, 50, (255, 190, 170))
    elif state == "off":
        d.rectangle([0, 0, 759, 519], fill=(2, 3, 6))
        if p > 0: d.rectangle([370, 258, 390, 262], fill=(60, 90, 140))
    elif state == "reboot":      # p = 0..1
        mid("REBOOTING…", 180, 76, blue); bar(260, p * 1.5, blue)
        if p > .5: mid("AS A STUDENT", 380, 64, green)
    elif state == "learn":       # p = how much is written
        lines = ["WHY? Let me think…", "First: what do I know?", "Then: try it myself."]
        shown = p * sum(map(len, lines)); f = font(bold, 50); y = 100
        for s in lines:
            if shown <= 0: break
            d.text((60, y), s[:int(shown) + 1], font=f, fill=(200, 255, 232)); shown -= len(s); y += 90
        if p >= 1: d.line([(300, 420), (355, 470), (470, 372)], fill=green, width=22)
    if state in ("fail", "nosource", "error", "copying") and p is not None:
        g = R.random
        amount = {"fail": .5, "nosource": .8, "error": 1.0, "copying": .15}[state]
        for _ in range(int(9 * amount)):
            y = int(g() * 480); h = 6 + int(g() * 34); dx = int((g() - .5) * 150 * amount)
            strip = im.crop((0, y, 760, y + h)); im.paste(strip, (dx, y))
            if g() < .35:
                x = int(g() * 500); d.rectangle([x, y, x + 120 + int(g() * 140), y + 5], fill=(int(g() * 255), 40, int(g() * 255)))
    for y in range(0, 520, 8): d.line([(0, y), (759, y)], fill=(0, 0, 0), width=2)
    path = os.path.join(TEX, "screen.png"); im.save(path); return path

def paper_tex(path, seed):
    r = random.Random(seed)
    im = Image.new("RGB", (256, 340), (236, 238, 232)); d = ImageDraw.Draw(im)
    for y in range(56, 300, 28): d.line([(14, y), (242, y)], fill=(160, 184, 214), width=2)
    for y in range(50, 270, 28):
        x = 24
        while x < 220 - r.randrange(80):
            w = r.randrange(10, 36); d.line([(x + i * 4, y - r.randrange(0, 8)) for i in range(w // 4)] or [(x, y), (x + 4, y)], fill=(30, 40, 90), width=3); x += w + 9
    d.text((20, 10), "HOMEWORK", font=font("DejaVuSans-Bold.ttf", 28), fill=(40, 50, 90))
    d.ellipse([150, 250, 240, 330], outline=(220, 30, 60), width=7); d.text((165, 266), "A+", font=font("DejaVuSans-Bold.ttf", 46), fill=(220, 30, 60))
    im.save(path); return bpy.data.images.load(path)

def sheet(w, h, m):
    me = bpy.data.meshes.new("sheet")
    me.from_pydata([(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new()
    for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): uv.data[i].uv = c
    me.materials.append(m); me.update(); return me

PAPERS = []
for k in range(3):
    img = paper_tex(os.path.join(TEX, "paper%d.png" % k), k)
    m = mat("paper%d" % k, (0.7, 0.7, 0.7), 0.6, image=img, estr=0.16)
    PAPERS.append(sheet(0.9, 1.2, m))

M_SCREEN = mat("screen", (0, 0, 0), 0.75, image=bpy.data.images.load(screen_image("off", 0)), estr=1.5)
def screen_mesh(w, h):
    me = sheet(w, h, M_SCREEN)
    me.transform(Matrix.Rotation(math.radians(90), 4, "X")); return me

# ---------------------------------------------------------------- the Shortcut Bot (same shapes and colours as on the site)
def T(x, y, z): return Vector((x, -z, y + 3.72))     # site coordinates -> here
BOT = empty()
UP = empty(BOT, (0, 0, 1.12)); UB = empty(UP, (0, 0, -1.12))          # everything above the hips tilts about UP
def B(mesh, m, p, rot=(0, 0, 0), parent=None): return obj(mesh, m, parent or UB, p, rot)
B(box(4.6, 3.0, 4.4, .72, 5), M_SHELL, T(0, -.4, 0))
B(box(4.05, .12, 2.92, .05), M_DARK, T(0, .35, 1.50))
scr = B(screen_mesh(3.8, 2.68), None, T(0, .35, 1.575))
B(box(3.9, .34, 1.1, .14, 3), M_DARK, T(0, -2.3, 1.47))
for x, m in zip((-1.5, -.5, .5, 1.5), (M_RED, M_BLU, M_GRN, M_AMB)):
    B(torus(.28, .09), m, T(x, -2.3, 1.68)); B(cyl(.2, .08), M_BLACK, T(x, -2.3, 1.63), (math.pi / 2, 0, 0))
B(box(4.9, 2.9, .5, .1), M_SHADE, T(0, -2.75, 0))
for s in (-1, 1):                                            # side vents and bolts
    for i in range(4): B(box(.1, 1.5, .11, .04), M_DARK, T(s * 2.31, .5 - i * .34, 0))
    for y in (1.35, -1.6): B(sph(.09, 2), M_STEEL, T(s * 2.0, y, 1.5))
EYES = []
for s in (-1, 1):
    e = empty(UB, T(s * .8, 1.8, .4))
    obj(cyl(.08, .9), M_SHADE, e, (0, 0, .4))
    obj(sph(.31), M_EYE, e, (0, 0, .9)); obj(torus(.33, .05, 24, 8), M_STEEL, e, (0, 0, .9))
    EYES.append(e)
B(cyl(.06, 1.5), M_SHADE, T(0, 2.55, -.6)); B(sph(.19), M_TIP, T(0, 3.4, -.6))
for i in range(4):                                           # the tray of homework on its back
    B(box(2.4 - i * .1, .09, 1.5, .03), mat("tray%d" % i, lin(0xf0f2f8), .7), T((R.random() - .5) * .3, .9 + i * .5, -1.6 - i * .12), (.2 + i * .06, 0, (R.random() - .5) * .3))
B(torus(.3, .07, 20, 8), M_STEEL, T(0, 1.95, 0))             # the eye the cable hooks into
slip = B(sheet(.9, 1.5, PAPERS[0].materials[0]), None, T(0, -2.2, 1.8), (math.pi / 2, 0, 0))
ARMS = {}
def tube(parent, pts, r0, r1):
    cu = bpy.data.curves.new("t", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = 1.0; cu.bevel_resolution = 4; cu.use_fill_caps = True
    sp = cu.splines.new("BEZIER"); sp.bezier_points.add(len(pts) - 1)
    for i, (p, bp) in enumerate(zip(pts, sp.bezier_points)):
        bp.co = p; bp.handle_left_type = bp.handle_right_type = "AUTO"; bp.radius = lerp(r0, r1, i / (len(pts) - 1))
    cu.materials.append(M_STEEL); o = bpy.data.objects.new("tube", cu); link(o); o.parent = parent; return o
for s in (-1, 1):
    a = empty(UB, T(s * 2.45, -.6, .3))
    tube(a, [(0, 0, 0), (s * .8, -.3, -.9), (s * .72, -.7, -1.9)], .3, .22)
    obj(sph(.34), M_STEEL, a, (0, 0, 0)); obj(sph(.34), M_SHELL, a, (s * .72, -.7, -1.9))
    obj(box(.52, .52, .72, .08), M_RED if s > 0 else M_BLU, a, (s * .68, -.9, -2.37))
    ARMS[s] = a
# legs: three wheels, each on a folding two-part strut
LEGS = []
HIPS = {-1.4: Vector((-1.75, -.2, 1.0)), 0: Vector((0, .75, 1.0)), 1.4: Vector((1.75, -.2, 1.0))}
for x in (-1.4, 0, 1.4):
    w = empty(BOT)
    wm = empty(w)
    obj(cyl(.62, .5, sides=28), M_DARK, wm, rot=(math.pi / 2, 0, 0))
    obj(torus(.5, .06), M_CYAN, wm, (0, -.27, 0))
    obj(cyl(.3, .56, sides=16), M_SHADE, wm, rot=(math.pi / 2, 0, 0))
    for i in range(3): obj(box(.1, .06, .5, .02), M_STEEL, wm, (0, -.29, 0), (0, i * math.pi / 3, 0))
    a = rod((0, 0, 0), (0, 0, 1), .14, M_STEEL, BOT); b = rod((0, 0, 0), (0, 0, 1), .11, M_SHELL, BOT)
    k = obj(sph(.3), M_AMB, BOT); h = obj(sph(.24), M_DARK, BOT)
    LEGS.append((x, w, wm, a, b, k, h))

def pose_legs(ks, lift, spin):
    """ks: 0 folded .. 1 unfolded for each leg; lift: how high the bot stands above its normal height"""
    for (x, w, wm, a, b, knee, hipb), k in zip(LEGS, ks):
        hip = HIPS[x]
        folded = Vector((x * 1.05, -.45 if x else .1, 1.12))
        stand = Vector((x * (1.0 + .72 * min(1, lift)), (-.55 - .6 * min(1, lift) if x else .9), .62 - lift))
        over = math.sin(clamp(k) * math.pi) * .5
        p = folded.lerp(stand, k) + Vector((x * .5 * over, -.3 * over, 0))
        w.location = p; wm.rotation_euler = (0, spin, 0)
        d = p - hip; L = max(1.15 + .35 * min(1, lift), d.length / 2 + .02); mid = (hip + p) / 2
        bend = math.sqrt(max(0, L * L - (d.length / 2) ** 2))
        out = Vector((math.copysign(1, x) if x else 0, 0 if x else 1, .55)).normalized()
        out = (out - d.normalized() * out.dot(d.normalized())).normalized()
        kn = mid + out * bend * (.25 + .75 * k) * .8
        stick(a, hip, kn, .21); stick(b, kn, p, .16); knee.location = kn; hipb.location = hip
        for o in (a, b, knee): o.hide_render = k < .03

def ring_mesh():
    n = 72; v = []; f = []
    for i in range(n):
        a = i / n * 2 * math.pi
        v += [(.9 * math.cos(a), .9 * math.sin(a), 0), (math.cos(a), math.sin(a), 0)]
    for i in range(n):
        j = (i + 1) % n; f.append((2 * i, 2 * i + 1, 2 * j + 1, 2 * j))
    for i in range(n):
        a = i / n * 2 * math.pi; v.append((math.cos(a), math.sin(a), .22))
    for i in range(n):
        j = (i + 1) % n; f.append((2 * i + 1, 2 * n + i, 2 * n + j, 2 * j + 1))
    me = bpy.data.meshes.new("ring"); me.from_pydata(v, [], f); me.update(); return me
RINGS = []
for i, col in enumerate(((1.0, .08, .5), (0.05, .8, 1.0), (1.0, .6, .1))):
    rm_ = ring_mesh(); rm_.materials.append(mat("ring%d" % i, col, .4, emit=col, estr=7)); RINGS.append(obj(rm_))
# the cable it comes down on
CABLE = rod((0, 0, 0), (0, 0, 1), .07, M_STEEL); HOOK = obj(torus(.34, .08, 20, 8), M_AMB)
CLAW = obj(box(.7, .5, .35, .08), M_MACH)

# the scanning beam
def beam_mat(name, col, strength, alpha):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    out = t.nodes.new("ShaderNodeOutputMaterial"); mix = t.nodes.new("ShaderNodeMixShader")
    tr = t.nodes.new("ShaderNodeBsdfTransparent"); em = t.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*col, 1); em.inputs["Strength"].default_value = strength; mix.inputs[0].default_value = alpha
    t.links.new(tr.outputs[0], mix.inputs[1]); t.links.new(em.outputs[0], mix.inputs[2]); t.links.new(mix.outputs[0], out.inputs[0]); return m
def fan():
    me = bpy.data.meshes.new("fan")
    me.from_pydata([(0, 0, 0), (-.05, -1, -.16), (.05, -1, -.16), (.05, -1, .02), (-.05, -1, .02)], [], [(0, 1, 2), (0, 3, 4), (0, 2, 3), (0, 4, 1)])
    me.update(); return me
BEAM = obj(fan(), beam_mat("beam", (0.1, 1.0, 0.75), 1.4, .018))
BEAM_E = [rod((0, 0, 0), (0, 0, 1), .025, mat("beamline", (0, 1, .7), .4, emit=(0.15, 1.0, 0.7), estr=8)) for _ in range(2)]

# ---------------------------------------------------------------- the factory
obj(box(90, 70, .2), M_FLOOR, loc=(0, 10, -.1))
obj(box(110, .5, 66), M_WALL, loc=(0, 17, 33))
for i in range(-9, 10):                                      # wall ribs
    obj(box(.35, .4, 66, .08), M_MACH, loc=(i * 3.2, 16.6, 33))
for z, m in ((2.3, M_VIO), (13.6, M_CYAN)):
    obj(box(60, .08, .09), m, loc=(0, 16.3, z))
FONT_B = bpy.data.fonts.load(FONT + "DejaVuSans-Bold.ttf")
def neon(text, size, loc, m):
    cu = bpy.data.curves.new("n", "FONT"); cu.body = text; cu.font = FONT_B; cu.size = size
    cu.align_x = "CENTER"; cu.align_y = "CENTER"; cu.extrude = .03; cu.offset = -.012 * size
    cu.materials.append(m); o = bpy.data.objects.new("neon", cu); link(o); o.location = loc; o.rotation_euler = (math.pi / 2, 0, 0); return o
M_N1 = mat("neon1", (1, .05, .5), .4, emit=(1.0, 0.03, 0.42), estr=3.2)
M_N2 = mat("neon2", (0, .7, 1), .4, emit=(0.0, 0.62, 1.0), estr=3.2)
M_N3 = mat("neon3", (1, .6, .1), .4, emit=(1.0, 0.42, 0.03), estr=3.0)
NEON = [neon("ANSWER FACTORY", 1.55, (0, 16.2, 9.6), M_N1), neon("NO THINKING NEEDED", .72, (0, 16.2, 8.0), M_N2),
        neon("COPY", 1.2, (-12.2, 16.2, 6.4), M_N2), neon("PASTE", 1.2, (-12.2, 16.2, 4.7), M_N3),
        neon("A+  A+  A+", 1.0, (12.0, 16.2, 6.0), M_N3), neon("INSTANT!", .95, (12.0, 16.2, 4.4), M_N1)]
for cx, cz, wdt, hgt, m in ((0, 8.95, 16.4, 3.5, M_VIO), (-12.2, 5.55, 5.6, 3.6, M_MAG), (12.0, 5.2, 7.6, 3.2, M_CYAN)):
    for dz in (-hgt / 2, hgt / 2): obj(box(wdt, .07, .07), m, loc=(cx, 16.2, cz + dz))
    for dx in (-wdt / 2, wdt / 2): obj(box(.07, .07, hgt), m, loc=(cx + dx, 16.2, cz))

ROLLERS = []; MOVERS = []
ROLL = cyl(.3, 2.3, sides=12)
def belt(x, y0, y1, z, glowm):
    L = y1 - y0
    obj(box(2.2, L, .12), M_BELT, loc=(x, (y0 + y1) / 2, z))
    for s in (-1, 1):
        obj(box(.16, L, .34, .05), M_MACH, loc=(x + s * 1.19, (y0 + y1) / 2, z - .06))
        obj(box(.05, L, .05), glowm, loc=(x + s * 1.29, (y0 + y1) / 2, z + .02))
        for i in range(int(L / 4) + 1): obj(box(.18, .18, z), M_MACH, loc=(x + s * 1.05, y0 + .4 + i * 4, z / 2))
    for i in range(int(L / .9) + 1):
        ROLLERS.append(obj(ROLL, M_STEEL, loc=(x, y0 + i * .9, z - .36), rot=(0, math.pi / 2, 0)))
    n = int(L / 1.75)
    for i in range(n):
        o = obj(PAPERS[(i + int(x > 0)) % 3], None, loc=(x, 0, z + .09 + (i % 2) * .005))
        MOVERS.append(("y", o, y0 + i * L / n, y0, L, x + R.uniform(-.25, .25), R.uniform(-.2, .2)))
belt(-6.3, -9, 13, 1.25, M_CYAN)
belt(6.3, -9, 13, 1.25, M_MAG)
obj(box(40, 1.6, .12), M_BELT, loc=(0, 10.5, 3.5))           # the crossing belt at the back
for s in (-1, 1): obj(box(40, .08, .08), M_PINK, loc=(0, 10.5 + s * .86, 3.55))
for i in range(-9, 10): obj(box(.15, .15, 3.5), M_MACH, loc=(i * 2.1 + .9, 10.9, 1.75))
for i in range(22):
    o = obj(PAPERS[i % 3], None, loc=(0, 10.5, 3.58), rot=(0, 0, math.pi / 2))
    MOVERS.append(("x", o, -20 + i * 40 / 22, -20, 40, 10.5, R.uniform(-.2, .2)))
PRESS = []
def printer(x, y, m):
    for s in (-1, 1): obj(box(.5, 1.8, 3.8, .12), M_MACH, loc=(x + s * 1.6, y, 1.9))
    obj(box(3.9, 2.0, 1.2, .2, 3), M_MACH, loc=(x, y, 4.3))
    obj(box(2.6, .06, .12), m, loc=(x, y - 1.02, 4.0)); obj(box(2.6, .06, .05), m, loc=(x, y - 1.02, 4.62))
    for i in range(5): obj(sph(.09, 2), (M_GRN, M_AMB, M_RED, M_BLU, M_GRN)[i], loc=(x - .8 + i * .4, y - 1.02, 4.34))
    obj(cyl(.35, 1.6), M_STEEL, loc=(x - .9, y + .2, 5.6)); obj(cyl(.45, .25), M_MACH, loc=(x - .9, y + .2, 6.45))
    head = empty(loc=(x, y, 2.9))
    obj(box(2.0, 1.4, .45, .1), M_STEEL, head); obj(cyl(.22, 1.6), M_STEEL, head, (0, 0, .9)); obj(box(2.02, 1.42, .06), m, head, (0, 0, -.22))
    PRESS.append(head)
printer(-6.3, 3.5, M_CYAN); printer(6.3, 3.5, M_MAG); printer(-6.3, 13, M_MAG); printer(6.3, 13, M_CYAN)
GEARS = []
def gear(loc, r, teeth, m):
    g = empty(loc=loc)
    obj(torus(r * .82, r * .16, 36, 8), m, g); obj(cyl(r * .24, .3), m, g, rot=(math.pi / 2, 0, 0))
    for i in range(teeth):
        a = i / teeth * 6.283
        obj(box(r * .2, .25, r * .3, .03), m, g, (math.cos(a) * r, 0, math.sin(a) * r), (0, math.pi / 2 - a, 0))
    for i in range(3): obj(box(r * 1.6, .14, r * .12), m, g, rot=(0, i * 1.047, 0))
    GEARS.append(g)
gear((-8.6, 16.0, 10.6), 2.1, 16, M_MACH); gear((-6.0, 16.0, 8.6), 1.2, 10, M_STEEL)
gear((9.4, 16.0, 10.2), 2.4, 18, M_MACH); gear((6.9, 16.0, 12.6), 1.1, 9, M_STEEL)
for y, z in ((12, 12.4), (6, 13.6)):                         # gantry rails and pipes
    obj(box(44, .35, .5, .08), M_MACH, loc=(0, y, z)); obj(cyl(.18, 44), M_STEEL, loc=(0, y - .5, z - .55), rot=(0, math.pi / 2, 0))
    for i in range(-10, 11): obj(box(.1, .1, .7), M_STEEL, loc=(i * 2.1, y, z - .3), rot=(0, .6 * (-1) ** i, 0))
rod((-10.5, 14, 0), (-10.5, 14, 16), .4, M_MACH); rod((10.5, 14, 0), (10.5, 14, 16), .4, M_MACH)
LAMPS = []
for i, (x, y) in enumerate(((-6.3, 8.0), (6.3, 8.0), (-3.4, 12.0), (3.4, 12.0), (-6.3, -.5), (6.3, -.5))):
    m = mat("lamp%d" % i, (.8, .8, .9), .4, emit=(0.6, 0.72, 1.0), estr=6)
    obj(cyl(.9, .7, .2, 24), M_MACH, loc=(x, y, 7.8)); obj(cyl(.78, .05), m, loc=(x, y, 7.43)); rod((x, y, 8.1), (x, y, 16), .05, M_BLACK)
    LAMPS.append(m)
for k in range(40):                                          # stacks of finished homework
    x, y = R.choice((-1, 1)) * R.uniform(8.3, 13), R.uniform(-4, 14)
    n = R.randrange(3, 14)
    for i in range(n):
        obj(box(.9, 1.2, .09, .015), M_SHADE if i % 4 == 0 else bpy.data.materials.get("tray0"), loc=(x + R.uniform(-.06, .06), y + R.uniform(-.06, .06), .05 + i * .1), rot=(0, 0, R.uniform(-.2, .2)))
FLY = []
for i in range(46):
    o = obj(PAPERS[i % 3], None)
    FLY.append((o, [R.random() for _ in range(8)]))
DUST = []
dm = sph(.022, 1); dm.materials.append(M_DUST)
for i in range(150):
    o = obj(dm); DUST.append((o, [R.random() for _ in range(5)]))
SPARKS = []
s1 = box(.05, .05, .36); s1.materials.append(M_SPARK); s2 = box(.05, .05, .36); s2.materials.append(M_SPARK2)
for i in range(170):
    o = obj(s1 if i % 3 else s2); o.rotation_mode = "QUATERNION"; SPARKS.append((o, [R.random() for _ in range(6)]))

# the question it cannot copy
def question_tex():
    im = Image.new("RGB", (900, 560), (255, 214, 120)); d = ImageDraw.Draw(im)
    d.rectangle([22, 22, 877, 537], fill=(34, 20, 4)); d.rectangle([40, 40, 859, 519], outline=(255, 190, 70), width=6)
    def mid(s, y, size, col):
        f = font("DejaVuSans-Bold.ttf", size); d.text(((900 - f.getlength(s)) / 2, y), s, font=f, fill=col)
    mid("WHY?", 70, 190, (255, 226, 140)); mid("Explain it in", 300, 76, (255, 246, 220)); mid("your own words.", 400, 76, (255, 246, 220))
    p = os.path.join(TEX, "q.png"); im.save(p); return bpy.data.images.load(p)
M_Q = mat("q", (0, 0, 0), .4, image=question_tex(), estr=2.0)
def qmesh():
    me = sheet(3.6, 2.24, M_Q); me.transform(Matrix.Rotation(math.radians(90), 4, "X")); return me
QCARD = obj(qmesh())
QRIM = [obj(box(3.75, .08, .08, .02), M_AMB, QCARD, (0, 0, s * 1.16)) for s in (-1, 1)] + [obj(box(.08, .08, 2.4, .02), M_AMB, QCARD, (s * 1.84, 0, 0)) for s in (-1, 1)]

# ---------------------------------------------------------------- the school desk (end of the defeat)
DESK = []
def D(o): DESK.append(o); return o
SM = 0.42                                                    # how small it comes back
D(obj(box(3.9, 1.9, .14, .04), M_WOOD, loc=(0, -1.95, 1.34)))
for sx in (-1.75, 1.75):
    for sy in (-2.75, -1.15): D(rod((sx, sy, 0), (sx, sy, 1.3), .07, M_STEEL))
D(obj(box(1.9, 1.5, .16, .05), M_WOOD, loc=(0, -.05, .78)))
for sx in (-.8, .8):
    for sy in (-.65, .6): D(rod((sx, sy, 0), (sx, sy, .74), .06, M_STEEL))
note = D(obj(sheet(1.25, 1.0, mat("note", (.75, .73, .68), .8, emit=(.75, .73, .68), estr=.08)), None, loc=(.75, -1.72, 1.425), rot=(0, 0, -.12)))
INK = []
for i in range(5):
    x = .0
    for j in range(9):
        w_ = R.uniform(.04, .1)
        o = D(obj(box(w_, .025, .004), M_GRAPH, loc=(.28 + x + w_ / 2, -1.38 - i * .16 - x * .12, 1.432), rot=(0, 0, -.12))); INK.append(o); x += w_ + .03
        if x > .9: break
for i, m in enumerate((M_BLU, M_GRN, M_RED)):
    D(obj(box(.95 - i * .06, .7, .16, .03), mat("book%d" % i, tuple(c * .35 for c in m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value[:3]), .5), loc=(-1.35, -2.0, 1.5 + i * .165), rot=(0, 0, .1 * i - .1)))
D(obj(cyl(.2, .42, sides=20), M_STEEL, loc=(1.85, -1.3, 1.62)))
for i in range(3): D(rod((1.85, -1.3, 1.6), (1.77 + i * .1, -1.3 + (i - 1) * .12, 2.2), .028, (M_PEN, M_RED, M_GRN)[i]))
# the pencil and the writing arm
PENG = D(empty())
for me, m, z in ((cyl(.075, .9, sides=8), M_PEN, .62), (cyl(.012, .17, .075, 8), M_WOOD, .085), (cyl(0, .06, .02, 8), M_GRAPH, .0), (cyl(.082, .1), M_STEEL, 1.12), (cyl(.075, .13), M_ERASE, 1.23)):
    D(obj(me, m, PENG, (0, 0, z)))
WARM1 = D(rod((0, 0, 0), (0, 0, 1), .085, M_STEEL)); WARM2 = D(rod((0, 0, 0), (0, 0, 1), .075, M_STEEL))
ELB = D(obj(sph(.12), M_SHELL)); HAND = D(obj(box(.24, .22, .26, .05), M_RED))
# a desk lamp
D(obj(cyl(.3, .08), M_DARK, loc=(-1.7, -1.25, 1.45))); D(rod((-1.7, -1.25, 1.45), (-1.95, -1.15, 2.55), .04, M_STEEL))
D(rod((-1.95, -1.15, 2.55), (-1.4, -1.4, 3.05), .04, M_STEEL))
D(obj(cyl(.36, .36, .12, 24), M_AMB, loc=(-1.33, -1.43, 2.96), rot=(0, -.45, 0)))

# ---------------------------------------------------------------- lights and camera
def light(name, kind, color, energy, loc, size=1.0, aim=(0, 0, 3)):
    l = bpy.data.lights.new(name, kind); l.color = color; l.energy = energy
    if kind == "AREA": l.size = size
    else: l.shadow_soft_size = size
    if kind == "SPOT": l.spot_size = math.radians(48); l.spot_blend = 0.8
    o = bpy.data.objects.new(name, l); link(o); o.location = loc
    o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o
KEY = light("key", "AREA", (0.7, 0.8, 1.0), 700, (-7, -11, 9), 5)
RIMM = light("rimm", "AREA", (1.0, 0.1, 0.55), 1400, (7.5, 3.5, 6), 2.5)
RIMC = light("rimc", "AREA", (0.05, 0.75, 1.0), 1400, (-7.5, 3.5, 5), 2.5)
BACK = light("back", "AREA", (0.35, 0.25, 1.0), 1800, (0, 11, 13), 8, (0, 14, 0))
SPOT = light("spot", "SPOT", (0.8, 0.88, 1.0), 4000, (0, -1, 15), .5, (0, 0, 2))
GOLD = light("gold", "POINT", (1.0, 0.62, 0.15), 0, (0, -3, 3.4), .8)
WARMK = light("warmk", "AREA", (1.0, 0.68, 0.36), 0, (-4.5, -5.5, 5.5), 2.0, (0, -1, 1.5))
DESKL = light("deskl", "POINT", (1.0, 0.72, 0.38), 0, (-1.3, -1.55, 2.75), .15)
SPKL = light("spkl", "POINT", (1.0, 0.55, 0.2), 0, (0, -2.6, 3.5), .3)

cam_d = bpy.data.cameras.new("cam"); cam = bpy.data.objects.new("cam", cam_d); link(cam); S.camera = cam
cam_d.sensor_width = 36
def look(pos, tgt, lens, fstop=None, shake=0.0, t=0.0, roll=0.0):
    pos, tgt = Vector(pos), Vector(tgt)
    if shake:
        pos += Vector((noise.noise(Vector((t * 23, 1, 0))), 0, noise.noise(Vector((t * 23, 9, 0))))) * shake
        tgt += Vector((noise.noise(Vector((t * 19, 4, 0))), 0, noise.noise(Vector((t * 19, 7, 0))))) * shake * .6
    cam.location = pos
    cam.rotation_euler = ((tgt - pos).to_track_quat("-Z", "Y").to_matrix() @ Matrix.Rotation(roll, 3, "Z")).to_euler()
    cam_d.lens = lens
    cam_d.dof.use_dof = fstop is not None
    if fstop is not None: cam_d.dof.focus_distance = (tgt - pos).length; cam_d.dof.aperture_fstop = fstop

def hit(t, when, amt, dur=.45): return amt * math.exp(-(t - when) / (dur / 3)) if t >= when else 0.0

# ---------------------------------------------------------------- the story
STAND = 1.6                                   # extra height when first standing on its new legs
LEG_AT = (5.45, 5.8, 6.15)                     # the three legs unfold, one by one
def belt_clock(t):
    """how far the belts have run: they start, hold still for the quiet beat, and die in the defeat"""
    def going(x): return smooth(2.25, 3.4, x) * (1 - smooth(6.85, 7.05, x)) + smooth(8.75, 9.0, x)
    if t < ENT: return sum(going(i / FPS) for i in range(int(t * FPS))) / FPS
    before = sum(going(i / FPS) for i in range(234)) / FPS
    return before + sum(1 - smooth(3.0, 3.9, i / FPS) for i in range(int((t - ENT) * FPS + .01))) / FPS

set_screen_key = [None]
def set_screen(state, p):
    key = (state, round(p, 2) if p is not None else None)
    if key == set_screen_key[0]: return
    set_screen_key[0] = key
    swap(M_SCREEN, screen_image(state, p))

def show(objs, on):
    for o in objs: o.hide_render = not on

def descendants(o):
    out = []
    for c in o.children: out.append(c); out += descendants(c)
    return out
BOT_PARTS = descendants(BOT)

def set_scene(f):
    t = f / FPS; u = t - ENT; ent = t < ENT
    R.seed(f * 7919 + 5)
    run = belt_clock(t)
    desk = (not ent) and u >= 5.1
    # ---- machines
    for kind, o, s0, lo, L, other, rz in MOVERS:
        p = lo + (s0 - lo - run * (2.6 if kind == "y" else 3.2)) % L
        if kind == "y": o.location.x = other; o.location.y = p; o.rotation_euler = (0, 0, rz)
        else: o.location.x = p; o.rotation_euler = (0, 0, math.pi / 2 + rz)
    for i, r_ in enumerate(ROLLERS): r_.rotation_euler = (run * 8, math.pi / 2, 0)
    for i, h in enumerate(PRESS):
        ph = (run * 1.1 + i * .27) % 1
        h.location.z = 2.9 - 1.25 * max(0, 1 - abs(ph - .5) * 5)
    for i, g in enumerate(GEARS): g.rotation_euler = (0, run * (.9 if i % 2 else -.55), 0)
    # ---- power: which lights are on
    if ent:
        amb = smooth(1.9, 2.6, t) * (1 - .72 * (smooth(6.9, 7.1, t) - smooth(8.1, 8.5, t)))
        lampk = [1.0 if t > 2.1 + i * .22 else 0.0 for i in (0, 1, 2, 3, 4, 5)]
        neonk = [1.0 if (t > 2.3 + i * .24 and not (2.36 + i * .24 < t < 2.46 + i * .24)) else 0.0 for i in range(3)]
        if 7.0 < t < 8.2: neonk = [n_ * .25 for n_ in neonk]; lampk = [l * .12 for l in lampk]
        amb *= 1 - .6 * smooth(8.75, 8.85, t) * (1 - smooth(9.05, 9.12, t))        # the held breath
        boost = 1 + hit(t, 9.15, .35, .5); amb *= boost; lampk = [l * boost for l in lampk]
    else:
        die = [1 - smooth(3.15 + i * .13, 3.2 + i * .13, u) for i in range(6)]
        lampk = die
        flick = 1.0 if u < 1.9 else (0.15 if noise.noise(Vector((u * 14, 3, 0))) > .12 else 1.0)
        neonk = [die[1] * flick, die[2] * flick, die[4]]
        amb = 1 - .93 * smooth(3.2, 4.0, u)
        if desk: amb = .28; lampk = [0, 0, .12, .12, 0, 0]; neonk = [.12, .1, .1]
    for m, k in zip(LAMPS, lampk): estr(m, .05 + 6 * k)
    for m, k in zip((M_N1, M_N2, M_N3), neonk): estr(m, .06 + 3.0 * k)
    for m, base in ((M_CYAN, 4), (M_MAG, 4), (M_PINK, 3), (M_VIO, 4)): estr(m, .12 + base * (amb if not desk else .1))
    KEY.data.energy = 60 + 650 * amb
    RIMM.data.energy = 80 + 1500 * amb
    RIMC.data.energy = 120 + 1400 * amb
    BACK.data.energy = 90 + 1700 * amb
    WARMK.data.energy = 420 * smooth(5.1, 5.8, u) if desk else 0
    DESKL.data.energy = 110 * smooth(5.1, 5.4, u) if desk else 0
    bg.inputs["Color"].default_value = (0.002 + .006 * amb, 0.002 + .005 * amb, 0.008 + .02 * amb, 1)
    # ---- the bot: where it is and how it stands
    spin = run * 2.2
    pos = Vector((0, 0, 0)); tilt = 0.0; sway = 0.0; slump = 0.0; scale = 1.0
    ks = [1, 1, 1]; lift = 0.0; armk = {-1: 1.0, 1: 1.0}; eyek = 1.0; eyeup = [1.0, 1.0]
    cable_top = None
    if ent:
        if t < 3.7: h = 17.0
        elif t < 5.35: h = lerp(9.0, STAND + .25, smooth(3.7, 5.35, t) ** .8)
        else: h = STAND + .25 * (1 - smooth(5.35, 5.6, t))
        ks = [smooth(a, a + .28, t) for a in LEG_AT]
        if t < 6.55: lift = h
        else:
            k = smooth(6.55, 6.9, t)
            lift = lerp(STAND, .12, k) - .16 * math.sin(math.pi * clamp((t - 6.85) / .3))
        if t >= 8.8: lift = .12 + .35 * smooth(8.8, 9.2, t)
        pos.z = lift
        back = smooth(8.75, 9.02, t); go = smooth(9.04, 9.2, t); settle = smooth(9.75, 10.1, t)
        if t >= 8.75:
            lift = .12 - .2 * back * (1 - go) + .75 * go - .3 * settle; pos.z = lift
            pos.y = .7 * back * (1 - go) - (3.6 - 1.6 * settle) * go
        sway = math.sin(t * 2.4) * .035 * (1 - smooth(5.0, 5.6, t))
        armk = {-1: smooth(6.35, 6.65, t), 1: smooth(6.6, 6.9, t)}
        eyek = 0 if t < 3.6 else (1.0 if t < 6.95 else (0.0 if t < 7.85 else 1.0 + 1.4 * math.exp(-(t - 7.85) * 5)))
        if 1.75 < t < 2.0: eyek = smooth(1.75, 2.0, t)
        tilt = -.14 * back * (1 - go) + (.13 - .09 * settle) * go
        if t >= 9.04: eyek = 1.35
        if t < 6.4:   # the legs take the weight from the cable
            cable_top = True
        else: cable_top = smooth(6.4, 7.3, t)
    else:
        shakek = smooth(1.5, 2.6, u) * (1 - smooth(3.3, 3.55, u))
        pos = Vector((noise.noise(Vector((u * 17, 0, 0))), 0, noise.noise(Vector((u * 17, 5, 0))) * .4)) * shakek * .3
        pos.z = max(pos.z, 0) + .12
        down = smooth(3.45, 4.1, u)
        slump = .2 * down; lift = .12 - .25 * down; pos.z = lift if down > 0 else pos.z
        tilt = -.05 * (1 - smooth(1.2, 1.7, u))
        eyek = 1.0
        if 1.7 < u < 3.45: eyek = 1.6 if noise.noise(Vector((u * 21, 2, 0))) > 0 else .15
        if u >= 3.45: eyek = max(0, .6 - (u - 3.45))
        eyeup = [1 - .5 * down, 1 - .75 * down]
        armk = {-1: 1.0, 1: 1.0}
        if u >= 4.1: pos.z = -.13
        if desk:
            scale = SM; pos = Vector((0, .05, .86 - .97 * SM)); lift = 0; slump = 0; sway = 0
            eyek = 1.0; eyeup = [1, 1]; tilt = .07 + .015 * math.sin(u * 3)
    roar = smooth(9.04, 9.2, t) if ent else 0.0
    for e in EYES: e.scale = (1 + .4 * roar * (1 - .5 * smooth(9.75, 10.1, t)),) * 3
    BOT.location = pos; BOT.scale = (scale,) * 3; BOT.rotation_euler = (0, sway, 0)
    UP.rotation_euler = (tilt + slump, slump * .35, 0)
    if desk:      # sitting on the stool: little wheels dangle in front
        for i, (x, w, wm, a, b, knee, hipb) in enumerate(LEGS):
            hip = HIPS[x]; p = Vector((x * 1.35, -1.5 if x else .9, -.15 + .22 * math.sin(u * 3.2 + i * 2)))
            w.location = p; wm.rotation_euler = (0, u * .6, 0); kn = Vector((x * 1.45, -1.5 if x else 1.2, .95))
            stick(a, hip, kn, .17); stick(b, kn, p, .13); knee.location = kn; hipb.location = hip
            for o in (a, b, knee): o.hide_render = False
    else:
        pose_legs(ks, lift if ent else max(lift, -.13), spin)
    for s, a in ARMS.items():
        k = armk[s]
        a.location = T(s * lerp(1.7, 2.45, k), -.6, .3)
        swing = math.sin(t * 2.3 + s) * .05
        a.rotation_euler = (lerp(.9, 0, k), s * (lerp(2.5, 0, k) + swing - .25 * math.sin(math.pi * k)), 0)
        a.scale = (lerp(.55, 1, k),) * 3
        if ent and t >= 8.75:
            back = smooth(8.75, 9.02, t); go = smooth(9.04, 9.2, t); settle = smooth(9.75, 10.1, t)
            out = (1.55 - .55 * settle + .08 * math.sin(t * 40) * (1 - settle)) * go
            a.rotation_euler = (.3 * back * (1 - go) - (.45 - .25 * settle) * go, -s * out + s * .35 * back * (1 - go), 0)
            a.scale = (1 + .12 * go,) * 3
        if not ent and not desk: a.rotation_euler = (0, s * (swing - .32 * smooth(3.45, 4.1, u)) - s * .5 * smooth(1.6, 2.2, u) * (1 - smooth(3.0, 3.6, u)) * abs(math.sin(u * 13)), 0)
    for e, k, side in zip(EYES, eyeup, (-1, 1)):
        e.location = T(side * .8, 1.8 - .5 * (1 - k), .4); e.rotation_euler = ((1 - k) * .5, side * (1 - k) * .9, 0)
    if desk:
        ecol(M_EYE, (0.05, 0.9, 0.55)); estr(M_EYE, 2.0); ecol(M_TIP, (0.05, 1.0, 0.4)); estr(M_TIP, 4)
    else:
        ecol(M_EYE, (1.0, 0.04, 0.03)); estr(M_EYE, .08 + 2.8 * eyek); ecol(M_TIP, (1.0, 0.03, 0.02))
        estr(M_TIP, 6 if (math.sin(t * 9) > 0 and eyek > .2) else .2)
    ak = 1.6 if desk else (amb if ent and t > 1.9 else (0 if ent else 1 - smooth(3.3, 3.9, u)))
    for m, base in ((M_RED, 1.1), (M_BLU, 1.6), (M_GRN, 1.1), (M_AMB, 1.1)): estr(m, .06 + base * ak)
    # ---- the screen face
    if ent:
        if t < 2.0: set_screen("boot", math.floor(t * 12) / 12)
        elif t < 6.95: set_screen("offer", None)
        elif t < 7.85: set_screen("quiet", math.floor((t - 6.95) * 4))
        elif t < 8.75: set_screen("scan", None)
        elif t < 9.04: set_screen("quiet", 2)
        elif t < 10.0: set_screen("roar", math.floor(smooth(9.04, 9.22, t) * 6) / 6 - (.12 if int(t * 12) % 2 and t > 9.3 else 0))
        else: set_screen("offer", None)
        estr(M_SCREEN, 1.5)
    else:
        e = 1.5
        if u < .75: set_screen("offer", None)
        elif u < 1.6: set_screen("copying", math.floor((u - .75) / .85 * 9) / 10)
        elif u < 2.15: set_screen("fail", math.floor(u * 12))
        elif u < 2.7: set_screen("nosource", math.floor(u * 12))
        elif u < 3.45: set_screen("error", math.floor(u * 12))
        elif u < 4.1: set_screen("off", 0); e = 1.0
        elif u < 5.1: set_screen("reboot", math.floor((u - 4.1) * 12) / 12)
        else: set_screen("learn", math.floor(smooth(5.4, 6.9, u) * 30) / 30 if u < 6.95 else 1.0)
        estr(M_SCREEN, e)
    # ---- the homework slip it feeds out
    sl = (run * .7) % 1
    slip.location = T(0, -2.55 - sl * .75, 1.8 + sl * .2); slip.scale = (1, max(.2, min(1, sl * 3)), 1)
    slip.hide_render = desk or (ent and (t < 6.9 or 8.75 < t < 10.0)) or (not ent and u > 1.6)
    # ---- the cable
    on = ent and t < 7.6
    for o in (CABLE, HOOK, CLAW): o.hide_render = not on
    if on:
        top = pos + Vector((0, 0, 5.52 + .2))
        if t >= 6.45: top = Vector((0, 0, 5.52 + .2 + STAND + smooth(6.45, 7.5, t) * 12))
        HOOK.location = top; CLAW.location = top + Vector((0, 0, .45)); stick(CABLE, top + Vector((0, 0, .5)), top + Vector((0, 0, 40)), .07)
    SPOT.data.energy = 0
    if ent and t > 3.4:
        SPOT.data.energy = 5000 * smooth(3.4, 3.9, t) * (1 - .4 * smooth(6.8, 7.1, t)) + hit(t, 7.85, 2000) + 600 * smooth(9.04, 9.2, t)
        SPOT.rotation_euler = (Vector((0, pos.y, pos.z + 3)) - SPOT.location).to_track_quat("-Z", "Y").to_euler()
    elif not ent and not desk:
        SPOT.data.energy = 3500 * (1 - smooth(3.35, 3.5, u))
        SPOT.rotation_euler = (Vector((0, 0, 3)) - SPOT.location).to_track_quat("-Z", "Y").to_euler()
    # ---- the scanning beam
    on = ent and 7.95 <= t < 8.75
    for o in [BEAM] + BEAM_E: o.hide_render = not on
    if on:
        origin = pos + Vector((0, -1.75, 5.15))
        target = cam_scan_pos
        base = (target - origin)
        sw = lerp(-.95, 0.0, smooth(7.95, 8.6, t)) + (math.sin((t - 7.95) * 9) * .06)
        d = Matrix.Rotation(sw, 3, "Z") @ base
        L = d.length * .93
        q = d.to_track_quat("-Y", "Z")
        BEAM.location = origin; BEAM.rotation_mode = "QUATERNION"; BEAM.rotation_quaternion = q; BEAM.scale = (L * 1.6, L, L * .32)
        for rd, sx in zip(BEAM_E, (-1, 1)):
            stick(rd, origin, origin + q @ Vector((sx * .06 * L * 1.6, -L, -.0)), .018)
    # ---- the question it cannot copy
    QCARD.hide_render = not ((not ent) and .15 <= u < 3.45) or 1.5 <= u < 2.75
    for o in QRIM: o.hide_render = QCARD.hide_render
    GOLD.data.energy = 0
    if not QCARD.hide_render:
        k = smooth(.15, 1.0, u)
        QCARD.location = vl((5.0, -5.0, 10.0), (4.35, -3.2, 3.9), k) + Vector((0, 0, math.sin(u * 3) * .09))
        QCARD.rotation_euler = (math.sin(u * 2) * .05, 0, lerp(2.5, -.3, k))
        QCARD.scale = (lerp(.5, .82, k),) * 3
        estr(M_Q, 1.6 + .5 * math.sin(u * 7))
        GOLD.location = QCARD.location + Vector((-.6, -.8, 0)); GOLD.data.energy = 250 * k
    if desk:
        GOLD.location = Vector((2.6, -1.0, 3.6)); GOLD.data.energy = 90
    # ---- sparks
    SPKL.data.energy = 0
    for i, (o, r) in enumerate(SPARKS):
        live = False
        if not ent and 1.7 <= u < 4.3:
            group = i % 5
            born = (1.75, 2.15, 2.65, 3.05, 3.45)[group] + r[5] * .18
            age = u - born
            if 0 <= age < .35 + r[4] * .55:
                org = Vector((((-1, 1, -1, 1, 0)[group]) * 2.3, -1.4, (4.6, 2.6, 2.2, 4.9, 5.6)[group]))
                a = r[0] * 6.283; sp = 2 + r[1] * 7
                v = Vector((math.cos(a) * sp * .7 + org.x * .9, -1 - r[2] * 4, math.sin(a) * sp * .6 + 2))
                p = org + v * age + Vector((0, 0, -7 * age * age))
                if p.z > 0:
                    o.location = p; o.rotation_quaternion = (v + Vector((0, 0, -14 * age))).to_track_quat("Z", "Y")
                    o.scale = (1, 1, max(.2, 1 - age)); live = True
        if ent:       # a puff of light where each leg hits the floor
            group = i % 3; age = t - (LEG_AT[group] + .26)
            if 0 <= age < .4 and i < 60:
                c = Vector(((group - 1) * 1.8, -.6 if group != 1 else .5, .15))
                a = r[0] * 6.283; sp = 2 + r[1] * 5
                v = Vector((math.cos(a) * sp, math.sin(a) * sp, 1 + r[2] * 3))
                o.location = c + v * age + Vector((0, 0, -9 * age * age)); o.rotation_quaternion = v.to_track_quat("Z", "Y")
                o.scale = (.7, .7, max(.1, 1 - age * 2.4)); live = o.location.z > 0
        o.hide_render = not live
    if not ent:
        SPKL.data.energy = sum(hit(u, w, 600, .25) for w in (1.75, 2.15, 2.65, 3.05, 3.45))
    # ---- paper and dust in the air
    for i, (o, r) in enumerate(FLY):
        a = r[0] * 6.283 + run * (.25 + r[1] * .3); rad = 4.5 + r[2] * 8
        z = (r[3] * 11 - run * (.35 + r[4] * .4)) % 11 + .4
        o.location = (math.cos(a) * rad, math.sin(a) * rad * .5 + 6, z)
        if ent and t >= 8.75:
            k = 1 - math.exp(-max(0, t - 9.15) * 4)
            o.location.x += math.cos(a) * 5 * k; o.location.z += (z - 4) * .5 * k
            o.location.y = max(1.0, o.location.y)
        o.rotation_euler = (math.sin(run * 1.7 + r[5] * 6) * .9 + 1.1, run * (r[6] - .5) * 2, a)
        o.scale = (.62,) * 3
        o.hide_render = i % 2 == 1 and desk
    for o, r in DUST:
        o.location = ((r[0] - .5) * 16, -5 + r[1] * 14 + math.sin(t * .7 + r[3] * 6) * .2, (r[2] * 9 + t * (.1 + r[4] * .25)) % 9)
        o.hide_render = ent and t < 2.0
    # ---- the desk
    show(DESK, desk)
    for i, o in enumerate(RINGS):
        age = t - (9.16 + i * .13)
        o.hide_render = not (ent and 0 <= age < .6)
        if not o.hide_render:
            r_ = 1.5 + 17 * (1 - math.exp(-age * 2.4)); o.location = (0, -2.6, .06 + i * .02); o.scale = (r_, r_, 1)
            estr(o.data.materials[0], 3.5 * (1 - smooth(.15, .6, age)))
    if desk:
        written = smooth(5.4, 7.2, u)
        n = written * len(INK)
        for i, o in enumerate(INK): o.hide_render = i > n
        cur = INK[min(int(n), len(INK) - 1)].location
        tipz = 1.445 + (.0 if written < 1 else .25 * smooth(7.2, 7.5, u))
        tip = Vector((cur.x + math.sin(u * 31) * .025 * (written < 1), cur.y + math.cos(u * 23) * .03 * (written < 1), tipz))
        axis = Vector((.74, .05, .66)).normalized()
        PENG.location = tip; PENG.scale = (.85,) * 3; PENG.rotation_mode = "QUATERNION"; PENG.rotation_quaternion = axis.to_track_quat("Z", "Y")
        hand = tip + axis * .42
        sh = BOT.location + Vector((2.45 * SM, -.3 * SM, 3.12 * SM))
        el = (sh + hand) / 2 + Vector((.55, -.1, -.05))
        stick(WARM1, sh, el, .09); stick(WARM2, el, hand, .075); ELB.location = el; HAND.location = hand + Vector((.06, 0, 0))
        ARMS[1].scale = (.001,) * 3
    camera(t)

cam_scan_pos = Vector((0.6, -15.0, 3.4))

def camera(t):
    if t < ENT:
        if t < 2.0:                                     # the boot screen, hanging in the dark
            k = smooth(0, 2.0, t)
            z = 17.0 + 4.07
            look(vl((-1.3, -9.6, z - .3), (.0, -11.8, z + .1), k ** 1.6), vl((-.15, -1.5, z + .12), (0, -1.5, z + .25), k), lerp(57, 53, k), 1.6, 0, t, lerp(.03, 0, k))
        elif t < 3.7:                                   # the factory wakes
            k = smooth(2.0, 3.7, t)
            look(vl((-9.0, -17.0, 7.4), (-2.6, -19.0, 4.2), k), vl((0, 6, 4.3), (0, 6, 5.2), k), 28, None, 0, t, lerp(.03, 0, k))
        elif t < 5.35:                                  # down on its cable, seen from below
            k = smooth(3.7, 5.35, t)
            h = BOT.location.z
            look(vl((6.6, -18.5, .8), (5.0, -19.5, 1.2), k), (0, 0, lerp(h + 5.0, h + 4.2, k)), 30, None, 0, t, lerp(-.09, -.03, k))
        elif t < 6.95:                                  # three legs, one by one
            k = smooth(5.35, 6.95, t)
            look(vl((-7.8, -17.5, 1.0), (-2.6, -19.0, 1.5), k), vl((0, 0, 4.25), (0, 0, 4.0), k), 28, None, sum(hit(t, a + .27, .12) for a in LEG_AT), t, lerp(.04, 0, k))
        elif t < 7.95:                                  # quiet. then the eyes
            k = smooth(6.95, 7.95, t)
            look(vl((2.0, -15.0, 4.9), (.9, -13.0, 5.2), k), vl((0, -1, 4.85), (0, -1, 4.95), k), 50, 1.2, hit(t, 7.85, .08), t, lerp(-.05, 0, k))
        elif t < 8.75:                                  # it scans you
            look(cam_scan_pos, (0, 0, 3.95), lerp(29, 32, smooth(7.95, 8.8, t)), None, 0, t)
        elif t < 9.75:                                  # it comes right at you
            k = smooth(8.75, 9.75, t)
            look(vl((1.8, -18.0, 2.6), (.7, -16.4, 2.4), k), vl((0, -1.0, 4.45), (0, -3.2, 5.1), smooth(9.04, 9.2, t)),
                 lerp(25.5, 26.5, k), None, hit(t, 9.15, .5, .9) + hit(t, 9.45, .12), t, lerp(.0, -.07, smooth(9.04, 9.2, t)))
        else:                                           # hero
            k = smooth(9.75, 10.25, t)
            look(vl((-5.4, -20.5, .9), (-4.6, -21.6, 1.1), k), vl((0, -1.5, 3.95), (0, -1.5, 3.85), k), 30, None, hit(t, 9.75, .12), t, lerp(-.05, -.025, k))
    else:
        u = t - ENT
        if u < 1.5:                                     # a question comes down
            k = smooth(0, 1.5, u)
            look(vl((-3.6, -20.0, 5.0), (-1.4, -18.5, 3.8), k), vl((.6, 0, 3.45), (.8, -1, 3.45), k), 31, None, 0, t)
        elif u < 2.75:                                  # it cannot copy this
            k = smooth(1.5, 2.75, u)
            look(vl((-1.8, -12.6, 4.0), (-.3, -11.0, 4.2), k), (0, -1.5, 4.15), 42, 2.0, .02 + .06 * k, t, lerp(.09, -.07, k))
        elif u < 4.1:                                   # power down
            k = smooth(2.75, 4.1, u)
            look(vl((7.0, -17.0, 1.0), (5.0, -18.0, 2.4), k), vl((0, 0, 3.6), (0, 0, 2.9), k), 33, None, hit(u, 3.05, .2) + hit(u, 3.45, .35, .6), t, lerp(.08, .0, k))
        elif u < 5.1:                                   # dark, and a small light
            k = smooth(4.1, 5.1, u)
            z = 3.55
            look(vl((0, -10.2, z + .1), (0, -8.8, z + .1), k), (0, -1.5, z), 52, 1.8, 0, t)
        else:                                           # a student
            k = smooth(5.1, 7.75, u)
            look(vl((2.6, -6.6, 3.0), (3.9, -10.4, 4.2), k), vl((0, -1.2, 2.05), (0, -1.0, 2.0), k), lerp(31, 40, k), 2.8 if u < 6.4 else None, 0, t)

for m_ in bpy.data.materials: m_.cycles.emission_sampling = "NONE"

def render(f, path=None, scale=100, samples=8):
    set_scene(f)
    S.render.resolution_percentage = scale; C.samples = samples
    S.render.filepath = path or os.path.join(OUT, "%04d.png" % f)
    bpy.ops.render.render(write_still=True)

if __name__ == "__main__":
    mode = sys.argv[1]
    if mode == "stills":
        import time
        for f in map(int, sys.argv[2:]):
            a = time.time(); render(f, os.path.join(WORK, "still_%04d.png" % f), 70); print("frame", f, "%.1fs" % (time.time() - a), flush=True)
    elif mode == "redo":                                  # render these again, even if they exist
        for f in range(int(sys.argv[2]), int(sys.argv[3])):
            p = os.path.join(OUT, "%04d.png" % f)
            render(f, p + ".tmp.png"); os.replace(p + ".tmp.png", p)
    else:
        for f in range(int(sys.argv[2]), min(int(sys.argv[3]), TOTAL), int(sys.argv[4]) if len(sys.argv) > 4 else 1):
            p = os.path.join(OUT, "%04d.png" % f)
            if not os.path.exists(p):
                render(f, p + ".tmp.png"); os.replace(p + ".tmp.png", p)
