"""The Scroll Serpent: entrance and defeat film. Original art, built by code, rendered with Cycles.
   python film.py stills 40 200 ...   |   python film.py render 0 456"""
import bpy, bmesh, math, os, random, sys
import numpy as np
from mathutils import Vector, Matrix, Euler, noise
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "raw"); TEX = os.path.join(HERE, "tex")
os.makedirs(OUT, exist_ok=True); os.makedirs(TEX, exist_ok=True)
FPS, ENT, DEF = 24, 10.5, 8.5
TOTAL = int((ENT + DEF) * FPS)
W, H = 1024, 428
FONT = "/usr/share/fonts/truetype/dejavu/"
def font(n, s): return ImageFont.truetype(FONT + n, s)
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def smooth(a, b, x):
    u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u)
def nsmooth(a, b, x):
    u = np.clip((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u)
def lerp(a, b, u): return a + (b - a) * u
def vl(a, b, u): return Vector(a).lerp(Vector(b), u)

# ---------------------------------------------------------------- scene and sunset sky
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
S.render.engine = "CYCLES"; S.cycles.device = "CPU"
S.cycles.use_adaptive_sampling = True; S.cycles.use_denoising = True
S.cycles.max_bounces = 3; S.cycles.diffuse_bounces = 1; S.cycles.glossy_bounces = 2; S.cycles.transparent_max_bounces = 6
S.cycles.caustics_reflective = False; S.cycles.caustics_refractive = False; S.cycles.sample_clamp_indirect = 6.0
S.render.resolution_x, S.render.resolution_y = W, H
S.render.use_persistent_data = True
S.cycles.denoising_prefilter = "FAST"; S.cycles.denoising_quality = "FAST"
S.render.image_settings.file_format = "PNG"
S.view_settings.view_transform = "AgX"; S.view_settings.look = "AgX - Medium High Contrast"
SUNDIR = Vector((0.36, 1.0, 0.11)).normalized()

world = bpy.data.worlds.new("w"); S.world = world; world.use_nodes = True
nt = world.node_tree; nt.nodes.clear()
def nd(kind, **kw):
    n = nt.nodes.new(kind)
    for k, v in kw.items(): setattr(n, k, v)
    return n
def ln(a, b): nt.links.new(a, b)
tc = nd("ShaderNodeTexCoord"); sep = nd("ShaderNodeSeparateXYZ"); ln(tc.outputs["Generated"], sep.inputs[0])
ramp = nd("ShaderNodeValToRGB"); ln(sep.outputs["Z"], ramp.inputs[0])
cr = ramp.color_ramp
cr.elements[0].position = 0.0; cr.elements[0].color = (1.25, 0.46, 0.09, 1); cr.elements[1].position = 0.6; cr.elements[1].color = (0.012, 0.016, 0.07, 1)
for p, c in ((0.06, (1.05, 0.26, 0.09, 1)), (0.14, (0.55, 0.09, 0.19, 1)), (0.27, (0.15, 0.045, 0.22, 1))):
    cr.elements.new(p).color = c
mp = nd("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1.6, 1.6, 9.0); ln(tc.outputs["Generated"], mp.inputs["Vector"])
nz = nd("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 2.2; nz.inputs["Detail"].default_value = 6; nz.inputs["Distortion"].default_value = .8; ln(mp.outputs[0], nz.inputs["Vector"])
cl = nd("ShaderNodeValToRGB"); e = cl.color_ramp.elements; e[0].position = 0.5; e[0].color = (0, 0, 0, 1); e[1].position = 0.7; e[1].color = (1, 1, 1, 1); ln(nz.outputs["Fac"], cl.inputs[0])
band = nd("ShaderNodeValToRGB"); e = band.color_ramp.elements; e[0].position = 0.02; e[0].color = (0, 0, 0, 1); e[1].position = 0.1; e[1].color = (1, 1, 1, 1); band.color_ramp.elements.new(0.34).color = (0, 0, 0, 1); ln(sep.outputs["Z"], band.inputs[0])
am = nd("ShaderNodeMath", operation="MULTIPLY"); ln(cl.outputs[0], am.inputs[0]); ln(band.outputs[0], am.inputs[1])
mx = nd("ShaderNodeMix", data_type="RGBA"); ln(am.outputs[0], mx.inputs["Factor"]); ln(ramp.outputs[0], mx.inputs["A"]); mx.inputs["B"].default_value = (1.5, 0.5, 0.2, 1)
dot = nd("ShaderNodeVectorMath", operation="DOT_PRODUCT"); ln(tc.outputs["Generated"], dot.inputs[0]); dot.inputs[1].default_value = SUNDIR
def powr(sock, p, mul):
    a = nd("ShaderNodeMath", operation="POWER"); ln(sock, a.inputs[0]); a.inputs[1].default_value = p
    b = nd("ShaderNodeMath", operation="MULTIPLY"); ln(a.outputs[0], b.inputs[0]); b.inputs[1].default_value = mul
    return b.outputs[0]
halo = powr(dot.outputs["Value"], 40, 0.9)
disc = nd("ShaderNodeMath", operation="GREATER_THAN"); ln(dot.outputs["Value"], disc.inputs[0]); disc.inputs[1].default_value = math.cos(math.radians(3.4))
discm = nd("ShaderNodeMath", operation="MULTIPLY"); ln(disc.outputs[0], discm.inputs[0]); discm.inputs[1].default_value = 3.2
tot = nd("ShaderNodeMath", operation="ADD"); ln(halo, tot.inputs[0]); ln(discm.outputs[0], tot.inputs[1])
sunc = nd("ShaderNodeMix", data_type="RGBA", blend_type="ADD"); sunc.clamp_factor = False; ln(tot.outputs[0], sunc.inputs["Factor"]); ln(mx.outputs["Result"], sunc.inputs["A"]); sunc.inputs["B"].default_value = (1.0, 0.55, 0.2, 1)
bg = nd("ShaderNodeBackground"); ln(sunc.outputs["Result"], bg.inputs["Color"]); bg.inputs["Strength"].default_value = 0.85
wo = nd("ShaderNodeOutputWorld"); ln(bg.outputs[0], wo.inputs[0])

# ---------------------------------------------------------------- materials
def mat(name, color, rough=0.6, emit=None, estr=0.0, metal=0.0, image=None, bump=0.0, bscale=3.0, coat=0.0, alpha=False):
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; p = t.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*color, 1); p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal; p.inputs["Coat Weight"].default_value = coat
    if emit:
        p.inputs["Emission Color"].default_value = (*emit, 1); p.inputs["Emission Strength"].default_value = estr
    if image:
        tx = t.nodes.new("ShaderNodeTexImage"); tx.image = bpy.data.images.load(image)
        t.links.new(tx.outputs["Color"], p.inputs["Base Color"])
        t.links.new(tx.outputs["Color"], p.inputs["Emission Color"]); p.inputs["Emission Strength"].default_value = estr
        if alpha: t.links.new(tx.outputs["Alpha"], p.inputs["Alpha"])
    if bump:
        n = t.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = bscale; n.inputs["Detail"].default_value = 4
        g = t.nodes.new("ShaderNodeNewGeometry")
        b = t.nodes.new("ShaderNodeBump"); b.inputs["Strength"].default_value = bump; b.inputs["Distance"].default_value = 0.3
        t.links.new(g.outputs["Position"], n.inputs["Vector"]); t.links.new(n.outputs["Fac"], b.inputs["Height"]); t.links.new(b.outputs[0], p.inputs["Normal"])
    return m

# ---------------------------------------------------------------- textures (all drawn here)
def tp(n): return os.path.join(TEX, n)
def scribble(d, r, x, y, w, col, wd=3):
    cx = x
    while cx < x + w:
        L = r.uniform(12, 38); pts = [(cx + i * L / 6, y + r.uniform(-5, 4)) for i in range(7)]
        d.line(pts, fill=col, width=wd); cx += L + r.uniform(8, 16)
def body_tex():
    r = random.Random(4); w, h = 768, 512
    im = Image.new("RGB", (w, h), (238, 224, 182)); d = ImageDraw.Draw(im)
    for y in range(58, h - 30, 46):
        d.line([(0, y), (w, y)], fill=(132, 156, 190), width=3)
        if r.random() < .7: scribble(d, r, r.randrange(150, 330), y - 13, r.randrange(120, 300), (44, 52, 92))
    d.line([(196, 0), (196, h)], fill=(196, 60, 72), width=5); d.line([(590, 0), (590, h)], fill=(196, 60, 72), width=5)
    for x0, x1 in ((0, 108), (w - 108, w)):                       # belly (the seam side)
        d.rectangle([x0, 0, x1, h], fill=(196, 148, 80))
        for y in range(0, h, 64): d.line([(x0, y), (x1, y)], fill=(140, 96, 48), width=9)
    d.rectangle([0, h - 26, w, h], fill=(150, 112, 62)); d.rectangle([0, h - 40, w, h - 26], fill=(255, 244, 210))   # edge of each sheet
    im.save(tp("body.png")); return tp("body.png")
def sheet_tex(name, head=None, seed=1, mark=False):
    r = random.Random(seed); w, h = 384, 512
    im = Image.new("RGB", (w, h), (244, 236, 208)); d = ImageDraw.Draw(im)
    if head: d.text((w / 2, 42), head, font=font("DejaVuSerif-Bold.ttf", 40), fill=(38, 44, 80), anchor="mm")
    for y in range(96, h - 20, 36):
        d.line([(24, y), (w - 24, y)], fill=(150, 170, 200), width=2)
        if r.random() < .8: scribble(d, r, 60, y - 11, r.randrange(90, 260), (52, 60, 100))
    d.line([(48, 0), (48, h)], fill=(196, 60, 72), width=3)
    d.rectangle([0, 0, w - 1, h - 1], outline=(190, 160, 100), width=8)
    if mark:
        d.line([(92, 300), (168, 380), (316, 170)], fill=(24, 150, 76), width=34, joint="curve")
        d.text((w / 2, 448), "DONE", font=font("DejaVuSans-Bold.ttf", 74), fill=(20, 128, 66), anchor="mm")
    im.save(tp(name)); return tp(name)
def face_tex():
    w, h = 640, 440; r = random.Random(9)
    im = Image.new("RGB", (w, h), (248, 236, 196)); d = ImageDraw.Draw(im)
    for y in range(64, h, 46): d.line([(22, y), (w - 22, y)], fill=(158, 162, 184), width=4)
    d.text((w / 2, 40), "PAST PAPER", font=font("DejaVuSerif-Bold.ttf", 44), fill=(60, 56, 92), anchor="mm")
    for y in (340, 386): scribble(d, r, 50, y - 14, 380, (70, 70, 110), 4)
    d.ellipse([500, 310, 610, 420], outline=(186, 34, 54), width=9)
    d.text((555, 365), "0/80", font=font("DejaVuSans-Bold.ttf", 30), fill=(186, 34, 54), anchor="mm")
    d.rectangle([0, 0, w - 1, h - 1], outline=(196, 160, 92), width=18)
    im.save(tp("face.png")); return tp("face.png")
def stamp_tex():
    w, h = 512, 280
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    g = (10, 158, 70, 255)
    d.rounded_rectangle([10, 10, w - 10, h - 10], radius=46, outline=g, width=26, fill=(214, 255, 220, 255))
    d.rounded_rectangle([48, 48, w - 48, h - 48], radius=24, outline=g, width=8)
    d.text((w / 2, h / 2), "DONE", font=font("DejaVuSans-Bold.ttf", 122), fill=g, anchor="mm")
    im.save(tp("stamp.png")); return tp("stamp.png")

M_BODY = mat("body", (0.8, 0.7, 0.45), 0.7, image=body_tex(), estr=0.06, bump=0.25, bscale=2.5)
M_FACE = mat("face", (0.8, 0.75, 0.55), 0.65, image=face_tex(), estr=0.14)
M_SH = [mat("sh%d" % i, (0.8, 0.75, 0.6), 0.75, image=sheet_tex("sheet%d.png" % i, ("PAPER 1", "PAPER 2", "MOCK")[i], 20 + i), estr=0.05) for i in range(3)]
M_DONE = mat("done", (0.66, 0.66, 0.58), 0.7, image=sheet_tex("done.png", "PAPER 1", 5, True), estr=0.12)
M_STAMP = mat("stamp", (0.2, 0.8, 0.3), 0.5, image=stamp_tex(), estr=0.75, alpha=True)
M_CREAM = mat("cream", (0.82, 0.66, 0.36), 0.75)
M_SHADE = mat("shade", (0.52, 0.36, 0.17), 0.8)
M_TAN = mat("tan", (0.66, 0.46, 0.22), 0.8)
M_SAND = mat("sand", (0.55, 0.26, 0.095), 0.9, bump=0.7, bscale=2.2)
M_GOLD = mat("gold", (1.0, 0.62, 0.14), 0.3, metal=0.85, emit=(0.8, 0.4, 0.05), estr=0.15)
M_RED = mat("red", (0.62, 0.008, 0.035), 0.4, coat=0.5, emit=(0.5, 0.0, 0.02), estr=0.25)
M_EYE = mat("eye", (0.5, 0.02, 0.01), 0.3, emit=(1.0, 0.035, 0.015), estr=4)
M_DARK = mat("dark", (0.012, 0.006, 0.01), 0.5)
M_WOOD = mat("wood", (0.2, 0.075, 0.028), 0.45, coat=0.3, bump=0.2, bscale=5)
M_METAL = mat("metal", (0.25, 0.22, 0.25), 0.3, metal=1.0)
M_BULB = mat("bulb", (1.0, 0.75, 0.35), 0.5, emit=(1.0, 0.62, 0.2), estr=14)
M_SHADE_L = mat("lshade", (0.03, 0.16, 0.18), 0.35, coat=0.6)
M_GREEN = mat("gpad", (0.02, 0.42, 0.14), 0.45, emit=(0.02, 0.5, 0.15), estr=0.5)
M_MOTE = mat("mote", (1.0, 0.8, 0.4), 0.6, emit=(1.0, 0.62, 0.22), estr=2.2)
M_GLINT = mat("glint", (0.6, 1.0, 0.6), 0.5, emit=(0.3, 1.0, 0.4), estr=4)

def link(o): S.collection.objects.link(o); return o
def obj(name, me, mats=()):
    for m in mats: me.materials.append(m)
    return link(bpy.data.objects.new(name, me))
def inst(me, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    o = link(bpy.data.objects.new("i", me)); o.location = loc; o.rotation_euler = rot; o.scale = scale; return o
def done_mesh(bm, name, mats=()):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    return me
def box_mesh(sx, sy, sz, bev=0.0, front=None):
    bm = bmesh.new(); uv = bm.loops.layers.uv.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co.x *= sx; v.co.y *= sy; v.co.z *= sz
    for f in bm.faces:
        if front is not None: f.material_index = 0 if f.normal.dot(Vector(front)) > .9 else 1
        for l in f.loops:
            c = l.vert.co
            if front == (0, 0, 1): l[uv].uv = (c.x / sx + .5, c.y / sy + .5)
            else: l[uv].uv = (c.x / sx + .5, c.z / sz + .5)
    if bev: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bev, segments=2, affect="EDGES", profile=0.5)
    return done_mesh(bm, "box")
def cyl_mesh(r1, r2, h, sides=12):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=r1, radius2=r2, depth=h)
    return done_mesh(bm, "cyl")
def ball_mesh(r, sub=2, smooth_=True):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    for f in bm.faces: f.smooth = smooth_
    return done_mesh(bm, "ball")

# ---------------------------------------------------------------- the desert of paper
def dune(x, y):
    a = np.sin(x * .085 + 1.7 * np.sin(y * .052) + .6)
    b = np.sin(y * .11 + x * .045 + 1.1 * np.sin(x * .07))
    h = 3.6 * (1 - np.abs(a)) ** 1.7 + 1.5 * (1 - np.abs(b)) ** 2 - 1.3
    far = nsmooth(13, 34, np.hypot(x, y + 4))
    return h * far + .07 * np.sin(x * .9 + np.sin(y * .7) * 2) * (1 - far) * nsmooth(2.5, 6, np.hypot(x, y + 4))
def axis_pts():
    pos = [0.0]; x = 0.0
    while x < 120: x += max(.32, x * .045); pos.append(x)
    return np.array([-p for p in pos[:0:-1]] + pos)
gx = axis_pts(); gy = axis_pts() - 3.0
GX, GY = np.meshgrid(gx, gy)
GZ = dune(GX, GY)
def grid_mesh():
    ny, nx = GX.shape
    verts = np.stack([GX, GY, GZ], -1).reshape(-1, 3)
    idx = np.arange(nx * ny).reshape(ny, nx)
    faces = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], -1).reshape(-1, 4)
    me = bpy.data.meshes.new("ground"); me.from_pydata(verts.tolist(), [], faces.tolist())
    for p in me.polygons: p.use_smooth = True
    return me
ground_me = grid_mesh(); obj("ground", ground_me, (M_SAND,))
rg = random.Random(31)
flat_sheet = [box_mesh(.55, .75, .018, 0, (0, 0, 1)) for _ in range(5)]
for i, me in enumerate(flat_sheet):
    for m in ([M_SH[i % 3], M_CREAM] if i < 3 else [(M_CREAM, M_TAN)[i - 3]] * 2): me.materials.append(m)
LITTER = []
for i in range(2400):
    if i < 1500: a, d = rg.uniform(0, 6.283), 3 + rg.random() ** .8 * 24; x, y = math.cos(a) * d, math.sin(a) * d - 3
    else: x, y = rg.uniform(-55, 55), rg.uniform(-20, 70)
    z = float(dune(x, y))
    e = .5
    nrm = Vector((-(float(dune(x + e, y)) - z) / e, -(float(dune(x, y + e)) - z) / e, 1)).normalized()
    q = nrm.to_track_quat("Z", "Y") @ Euler((rg.uniform(-.14, .14), rg.uniform(-.14, .14), rg.uniform(0, 6.28))).to_quaternion()
    s = rg.uniform(.5, 1.15)
    o = inst(flat_sheet[rg.choice((0, 1, 2, 3, 3, 3, 4, 4))], (x, y, z + .06 + rg.random() * .05), scale=(s, s, 1))
    o.rotation_mode = "QUATERNION"; o.rotation_quaternion = q
    LITTER.append((o, x, y, o.location.z, q, rg.random(), rg.random()))

# ---------------------------------------------------------------- towers of past papers
def tower_mesh(height, w, d, seed, thick=.15):
    r = random.Random(seed); bm = bmesh.new(); z = 0.0
    while z < height:
        th = thick * r.uniform(.6, 1.5)
        res = bmesh.ops.create_cube(bm, size=1.0)
        M = Matrix.Translation((r.uniform(-.1, .1), r.uniform(-.1, .1), z + th / 2)) @ Matrix.Rotation(r.uniform(-.13, .13), 4, "Z") @ Matrix.Diagonal((w * r.uniform(.93, 1.05), d * r.uniform(.93, 1.05), th * .88, 1))
        bmesh.ops.transform(bm, matrix=M, verts=res["verts"])
        mi = r.choice((0, 0, 0, 1, 1, 2, 3 if r.random() < .25 else 0))
        for f in {f for v in res["verts"] for f in v.link_faces}: f.material_index = mi
        z += th
    return done_mesh(bm, "tower", (M_CREAM, M_TAN, M_SHADE, M_RED))
TH = 14.0
obj("maintower", tower_mesh(TH, 2.0, 2.4, 1))
top_sheet = obj("topsheet", box_mesh(2.0, 2.4, .05, 0, (0, 0, 1)), (M_SH[0], M_CREAM)); top_sheet.location = (0, 0, TH + .12)
towers = [tower_mesh(h, 2.2, 2.7, 40 + i, .24) for i, h in enumerate((6, 9, 12, 15))]
FIXED = [(-13.5, 10, 0, .15, -.05), (14, 13, 1, -.12, .08), (-19, -1, 0, -.17, 0), (19, 1, 0, .2, .04), (-19, 30, 3, -.07, 0), (7, 46, 2, .15, .1), (27, 26, 2, -.12, 0), (-4.5, 62, 3, .09, 0)]
for k, (x, y, i, lx, ly) in enumerate(FIXED):
    inst(towers[i], (x, y, float(dune(x, y)) - .5), (ly, lx, k * 1.7))
for k in range(24):
    a = rg.uniform(-1.9, 1.9); d = rg.uniform(46, 100)
    x, y = math.sin(a) * d, math.cos(a) * d
    s = rg.uniform(.7, 1.6)
    inst(towers[rg.randrange(4)], (x, y, float(dune(x, y)) - 1.0), (rg.uniform(-.13, .13), rg.uniform(-.2, .2), rg.uniform(0, 6)), (s, s, s))
for k in range(14):                                                           # and behind, for when the camera goes round
    a = rg.uniform(1.95, 4.33); d = rg.uniform(44, 90); x, y = math.sin(a) * d, math.cos(a) * d; s = rg.uniform(.7, 1.4)
    inst(towers[rg.randrange(4)], (x, y, float(dune(x, y)) - 1.0), (rg.uniform(-.13, .13), rg.uniform(-.2, .2), rg.uniform(0, 6)), (s, s, s))
for k, (x, y) in enumerate(((-8, 5), (9.6, 8), (-3, 2.4), (3.2, 3.0), (-14.5, -2))):   # little spilled stacks
    inst(towers[0], (x, y, -.1), (0, 0, k), (.42, .42, .1 + .05 * (k % 3)))

# ---------------------------------------------------------------- the tiny desk
DX, DY = 0.0, -8.0
def place(me, mats, loc, rot=(0, 0, 0)):
    o = obj("d", me, mats); o.location = (DX + loc[0], DY + loc[1], loc[2]); o.rotation_euler = rot; return o
place(box_mesh(1.7, 1.05, .09, .02), (M_WOOD,), (0, 0, .75))
for sx in (-.74, .74):
    for sy in (-.42, .42): place(cyl_mesh(.04, .05, .72, 8), (M_METAL,), (sx, sy, .36))
place(box_mesh(.66, .6, .07, .015), (M_WOOD,), (-.1, -.95, .46)); place(box_mesh(.66, .07, .55, .015), (M_WOOD,), (-.1, -1.24, .86))
for sx in (-.38, .18):
    for sy in (-.7, -1.2): place(cyl_mesh(.03, .03, .44, 8), (M_METAL,), (sx, sy, .22))
place(cyl_mesh(.16, .16, .05), (M_SHADE_L,), (.66, .2, .82))
place(cyl_mesh(.022, .022, .62, 8), (M_METAL,), (.66, .2, 1.13))
place(cyl_mesh(.022, .022, .34, 8), (M_METAL,), (.52, .15, 1.48), (0, math.radians(-62), .3))
place(cyl_mesh(.22, .07, .22, 16), (M_SHADE_L,), (.38, .1, 1.5), (0, math.radians(20), 0))
place(ball_mesh(.07), (M_BULB,), (.35, .1, 1.38))
place(cyl_mesh(.025, .025, .6, 6), (M_GOLD,), (-.55, -.1, .83), (math.pi / 2, 0, .5))
place(cyl_mesh(.11, .12, .22, 16), (M_RED,), (-.66, .28, .9))

# ---------------------------------------------------------------- the serpent's road
def catmull(pts, n=60):
    p = [Vector(pts[0])] + [Vector(x) for x in pts] + [Vector(pts[-1])]; out = []
    for i in range(1, len(p) - 2):
        a, b, c, d = p[i - 1], p[i], p[i + 1], p[i + 2]
        for k in range(n):
            t = k / n
            out.append(.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t ** 3))
    out.append(p[-2]); return out
HR = 2.12
def build_path():
    pts, belly, marks = [], [], {}
    approach = [(48, 30, -1.6), (34, 22, -1.6), (24, 8, -1.6), (17, -1, -1.6), (13.5, -5, .95), (10.5, -6.6, -1.5), (7.2, -6.0, -1.5), (5.2, -4.6, 1.15), (3.3, -3.0, -1.2), (2.35, -1.5, -.5), (HR, 0, .55)]
    for p in catmull(approach): pts.append(p); belly.append(Vector((0, 0, -1)))
    marks["base"] = len(pts) - 1
    turns = 2.5; z0, z1 = .55, TH - .4; n = 900
    for i in range(1, n + 1):
        u = i / n; a = -4 * math.pi - math.pi + turns * 2 * math.pi * u + 5 * math.pi - 0  # from angle 0 to 5 pi
        a = turns * 2 * math.pi * u
        k = min(1.0, u * 6)
        pts.append(Vector((HR * math.cos(a), HR * math.sin(a), lerp(z0, z1, u))))
        belly.append(Vector((-math.cos(a), -math.sin(a), 0)) * k + Vector((0, 0, -1)) * (1 - k))
    marks["helix"] = len(pts) - 1
    P0 = pts[-1]; P1 = P0 + Vector((0, -3.4, 2.2)); P2 = Vector((.4, -.6, 18.6)); P3 = Vector((0, -5.6, 9.2))
    for i in range(1, 401):
        t = i / 400; s = 1 - t
        pts.append(P0 * s ** 3 + P1 * 3 * s * s * t + P2 * 3 * s * t * t + P3 * t ** 3)
        belly.append(Vector((1, 0, 0)).lerp(Vector((0, -.6, -.8)), smooth(0, .8, t)))
    A = np.array([tuple(p) for p in pts]); B = np.array([tuple(b) for b in belly])
    S_ = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(A, axis=0), axis=1))])
    return A, B, S_, {k: float(S_[v]) for k, v in marks.items()}
PATH, BELLY, PS, MARK = build_path()
S_BASE, S_HELIX, S_END = MARK["base"], MARK["helix"], float(PS[-1])
LEN = 50.0
def pts_at(s, arr=PATH): return np.stack([np.interp(s, PS, arr[:, k]) for k in range(3)], -1)
def unit(a): return a / (np.linalg.norm(a, axis=-1, keepdims=True) + 1e-9)

NR, NV = 300, 26
D = np.linspace(0, 1, NR) * LEN                       # distance of each ring behind the head
PHI = np.linspace(0, 2 * math.pi, NV)
def body_mesh():
    idx = np.arange(NR * NV).reshape(NR, NV)
    faces = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], -1).reshape(-1, 4)
    me = bpy.data.meshes.new("snake"); me.from_pydata([(0, 0, 0)] * (NR * NV), [], faces.tolist())
    uv = me.uv_layers.new()
    co = np.zeros((len(faces), 4, 2), np.float32)
    ii = faces // NV; jj = faces % NV
    co[..., 0] = jj / (NV - 1); co[..., 1] = -D[ii] / 2.3
    uv.data.foreach_set("uv", co.ravel())
    for p in me.polygons: p.use_smooth = True
    return me
snake_me = body_mesh(); snake = obj("snake", snake_me, (M_BODY,))
RAD = np.interp(D, [0, 2.5, 7, 26, 40, LEN], [.46, .5, .74, .7, .46, .1])
RAD = RAD * (1 + .1 * ((D / 2.3) % 1.0))              # one sheet laid over the next

# ------------ where it lies once it is unrolled
def flat_path(d):
    x = 10.5 - 21.0 * np.asarray(d, float) / LEN
    y = -4.7 + 1.35 * np.sin(x * .6)
    return np.stack([x, y, dune(x, y) + .2], -1)
def unroll_start(d): return 1.2 + (1 - d / LEN) * 3.3
RIBBON = 2.3

def body_points(head_s, t, u):
    """Vertices of the body; u is seconds into the defeat, or None."""
    s = head_s - D
    C = pts_at(s)
    T = unit(pts_at(s + .25) - pts_at(s - .25))
    Bv = pts_at(s, BELLY); Bv = unit(Bv - T * (Bv * T).sum(-1, keepdims=True))
    Sv = np.cross(T, Bv)
    breathe = 1 + .035 * np.sin(t * 3.0 - D * .55)
    ring = Bv[:, None, :] * np.cos(PHI)[None, :, None] + Sv[:, None, :] * np.sin(PHI)[None, :, None]
    V = C[:, None, :] + ring * (RAD * breathe)[:, None, None]
    if u is not None:
        F = flat_path(D)
        Tf = unit(flat_path(D + .2) - flat_path(D - .2))
        across = unit(np.cross(Tf, np.array([0, 0, 1.0])))
        across *= np.where(across[:, 1:2] < 0, -1.0, 1.0)
        width = RIBBON * np.interp(D, [0, 3, LEN - 8, LEN], [.55, 1, 1, .6])
        gone = nsmooth(0, 1, (u - 5.25 - (D / LEN) * .25) / .55)
        off = (PHI / (2 * math.pi) - .5)[None, :]
        curl = (np.abs(off) * 2) ** 6 * .22
        flat = F[:, None, :] + across[:, None, :] * (off * (width * (1 - gone))[:, None])[..., None]
        flat[..., 2] += curl * (1 - gone)[:, None] - gone[:, None] * .6
        k = nsmooth(0, 1, (u - unroll_start(D)) / .75)[:, None, None]
        V = V * (1 - k) + flat * k
        V[..., 2] += (np.sin(math.pi * k[..., 0]) * 1.6)
    return C, T, Bv, Sv, V

# fins: loose papers sticking out along its back
fin_me = [box_mesh(.06, .92, .66, .03) for _ in range(3)]
for i, me in enumerate(fin_me): me.materials.append((M_SH[0], M_CREAM, M_TAN)[i])
FINS = []
for i in range(34):
    d = 2.2 + i * 1.32
    o = inst(fin_me[i % 3]); o.rotation_mode = "QUATERNION"
    FINS.append((o, d, (-1) ** i))
rattle_me = box_mesh(.95, .06, 1.25, .03, (0, -1, 0)); rattle_me.materials.append(M_SH[2]); rattle_me.materials.append(M_CREAM)
RATTLE = [inst(rattle_me) for _ in range(5)]
for o in RATTLE: o.rotation_mode = "QUATERNION"

# ---------------------------------------------------------------- the head
HEAD = link(bpy.data.objects.new("headroot", None)); HEAD.rotation_mode = "QUATERNION"
def part(me, mats, loc, rot=(0, 0, 0), scale=(1, 1, 1), parent=HEAD):
    o = obj("h", me, mats); o.parent = parent; o.location = loc; o.rotation_euler = rot; o.scale = scale; return o
part(box_mesh(2.5, .62, 1.72, .14), (M_TAN,), (0, .14, .1))
part(box_mesh(2.28, .07, 1.55, .0, (0, -1, 0)), (M_FACE, M_CREAM), (0, -.2, .12))
part(box_mesh(1.9, .55, .5, .2), (M_SHADE,), (0, .42, -.2))
EYES = []; BROWS = []
for s in (-1, 1):
    part(ball_mesh(.34, 3), (M_SHADE,), (s * .56, -.23, .32), scale=(1.12, .28, .95))
    part(box_mesh(.58, .06, .05, .015), (M_DARK,), (s * .56, -.34, .31))
    EYES.append(part(ball_mesh(.27, 3), (M_EYE,), (s * .56, -.3, .31), scale=(1.1, .36, .92)))
    EYES.append(part(ball_mesh(.2, 2), (M_DARK,), (s * .53, -.41, .31), scale=(.25, .16, .98)))
    BROWS.append((part(box_mesh(.86, .2, .17, .05), (M_SHADE,), (s * .6, -.34, .66), (0, s * -.36, 0)), s))
    part(cyl_mesh(.24, 0, .85, 4), (M_GOLD,), (s * .93, .1, 1.3), (0, s * .5, 0))
    part(cyl_mesh(.13, 0, .48, 4), (M_GOLD,), (s * .45, .2, 1.17), (0, s * .2, 0))
    part(cyl_mesh(0, .09, .42, 8), (M_CREAM,), (s * .66, -.27, -.82), scale=(1, .6, 1))      # little paper fangs
JAW = link(bpy.data.objects.new("jaw", None)); JAW.parent = HEAD; JAW.location = (0, .3, -.72)
part(box_mesh(2.1, .72, .3, .12), (M_CREAM,), (0, -.26, -.2), parent=JAW)
part(box_mesh(1.85, .6, .05), (M_DARK,), (0, -.28, -.035), parent=JAW)
for s in (-1, 1): part(cyl_mesh(.075, 0, .28, 8), (M_CREAM,), (s * .78, -.53, .1), (math.pi, 0, 0), parent=JAW)
MAW = part(box_mesh(1.86, .3, 1.0, .1), (M_DARK,), (0, .12, -.9))
M_THROAT = mat("throat", (0.16, 0.004, 0.012), 0.6, emit=(0.35, 0.0, 0.02), estr=.5)
THROAT = part(box_mesh(1.15, .1, .62, .2), (M_THROAT,), (0, -.06, -.9))
TONGUE = link(bpy.data.objects.new("tongue", None)); TONGUE.parent = HEAD
for s in (-1, 1): part(box_mesh(.13, .09, .72, .03), (M_RED,), (0, -.34, -.34), (0, s * .72, 0), parent=TONGUE)
part(box_mesh(.14, .5, .08, .02), (M_RED,), (0, 0, 0), parent=TONGUE)

# ---------------------------------------------------------------- stamps, the last paper, flying paper, motes
STAMPS = []
def quad_mesh(sx, sy):
    me = bpy.data.meshes.new("q"); me.from_pydata([(-sx / 2, -sy / 2, 0), (sx / 2, -sy / 2, 0), (sx / 2, sy / 2, 0), (-sx / 2, sy / 2, 0)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new()
    for l, c in zip(uv.data, ((0, 0), (1, 0), (1, 1), (0, 1))): l.uv = c
    return me
stamp_me = quad_mesh(2.5, 1.37); stamp_me.materials.append(M_STAMP)
glint_me = box_mesh(.07, .07, .36); glint_me.materials.append(M_GLINT)
rs = random.Random(12)
for i, fr in enumerate((.9, .74, .58, .42, .26, .1)):
    d = fr * LEN; when = float(unroll_start(d)) + .82
    q = inst(stamp_me); tool = link(bpy.data.objects.new("tool", None))
    part(box_mesh(2.3, 1.25, .32, .08), (M_WOOD,), (0, 0, .3), parent=tool); part(box_mesh(2.2, 1.15, .14), (M_GREEN,), (0, 0, .07), parent=tool)
    part(cyl_mesh(.2, .26, .7, 16), (M_WOOD,), (0, 0, .8), parent=tool); part(ball_mesh(.38, 3), (M_WOOD,), (0, 0, 1.3), parent=tool)
    glints = [inst(glint_me) for _ in range(14)]
    for g in glints: g.rotation_mode = "QUATERNION"
    STAMPS.append((q, tool, d, when, rs.uniform(-.14, .14), glints, [(rs.uniform(0, 6.28), rs.random(), rs.random()) for _ in range(14)]))
last = obj("last", box_mesh(.92, 1.24, .012, 0, (0, 0, 1)), (M_DONE, M_CREAM))

fly_me = [box_mesh(.5, .66, .012, 0, (0, 0, 1)) for _ in range(3)]
for i, me in enumerate(fly_me): me.materials.append(M_SH[i]); me.materials.append(M_CREAM)
FLY = [(inst(fly_me[i % 3]), [rg.random() for _ in range(8)]) for i in range(130)]
mote_me = ball_mesh(1.0, 1, False); mote_me.materials.append(M_MOTE)
MOTES = [(inst(mote_me), [rg.random() for _ in range(5)]) for i in range(420)]
SPRAY = [(inst(fly_me[i % 3]), [rg.random() for _ in range(8)]) for i in range(150)]

M_WAVE = mat("wave", (1.0, 0.8, 0.45), 0.5, emit=(1.0, 0.6, 0.2), estr=2.6)
def ring_mesh(minor):
    n, m = 96, 8; vs = []; fs = []
    for i in range(n):
        a = i / n * 2 * math.pi
        for j in range(m):
            b = j / m * 2 * math.pi; r = 1 + minor * math.cos(b)
            vs.append((r * math.cos(a), r * math.sin(a), minor * math.sin(b)))
    for i in range(n):
        for j in range(m):
            fs.append((i * m + j, ((i + 1) % n) * m + j, ((i + 1) % n) * m + (j + 1) % m, i * m + (j + 1) % m))
    me = bpy.data.meshes.new("ring"); me.from_pydata(vs, [], fs); me.materials.append(M_WAVE); return me
WAVES = [(inst(ring_mesh(m_)), d_) for m_, d_ in ((.022, 0.0), (.012, .14))]
for o, _ in WAVES: o.rotation_mode = "QUATERNION"
BLAST = [(inst(fly_me[i % 3]), [rg.random() for _ in range(6)]) for i in range(110)]

# ---------------------------------------------------------------- lights and camera
def light(name, kind, color, energy, loc, size=1.0, aim=(0, 0, 4)):
    l = bpy.data.lights.new(name, kind); l.color = color; l.energy = energy
    if kind == "AREA": l.size = size
    if kind == "POINT": l.shadow_soft_size = size
    if kind == "SUN": l.angle = math.radians(2.5)
    o = link(bpy.data.objects.new(name, l)); o.location = loc
    o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o
SUN = light("sun", "SUN", (1.0, 0.5, 0.2), 4.2, SUNDIR * 40 + Vector((0, 0, 5)), aim=(0, 0, 4))
KEY = light("key", "SUN", (1.0, 0.68, 0.45), 1.5, (-22, -26, 20), aim=(0, 0, 4))
COOL = light("cool", "AREA", (0.32, 0.3, 1.0), 2200, (-17, 3, 13), 7)
FACE_L = light("facel", "AREA", (1.0, 0.8, 0.6), 0, (4, -12, 13), 3, (0, -5, 11))
LAMP = light("lamp", "POINT", (1.0, 0.6, 0.22), 55, (DX + .33, DY + .08, 1.28), .08)
HIT = light("hit", "POINT", (0.5, 1.0, 0.45), 0, (1.0, -7.5, 11.5), .8)

cam_d = bpy.data.cameras.new("cam"); cam = link(bpy.data.objects.new("cam", cam_d)); S.camera = cam
cam_d.sensor_width = 36
def look(pos, tgt, lens, fstop=None, shake=0.0, t=0.0, roll=0.0, focus=None):
    pos, tgt = Vector(pos), Vector(tgt)
    if shake:
        pos += Vector((noise.noise(Vector((t * 21, 1, 0))), 0, noise.noise(Vector((t * 21, 9, 0))))) * shake
        tgt += Vector((noise.noise(Vector((t * 17, 4, 0))), 0, noise.noise(Vector((t * 17, 7, 0))))) * shake * .6
    cam.location = pos
    cam.rotation_euler = ((tgt - pos).to_track_quat("-Z", "Y").to_matrix() @ Matrix.Rotation(roll, 3, "Z")).to_euler()
    cam_d.lens = lens; cam_d.dof.use_dof = fstop is not None
    if fstop is not None: cam_d.dof.focus_distance = (Vector(focus or tgt) - pos).length; cam_d.dof.aperture_fstop = fstop

# ---------------------------------------------------------------- the story
def head_s(t):
    """How far along its road the head has got, at entrance time t."""
    if t < 3.9: return S_BASE - 27 + 27 * clamp((t - .9) / 3.0)
    if t < 7.1:
        k = (t - 3.9) / 3.2; return S_BASE + (S_HELIX - S_BASE) * (k * .7 + smooth(0, 1, k) * .3)
    k = clamp((t - 7.1) / 1.05); return S_HELIX + (S_END - S_HELIX) * (1 - (1 - k) ** 2)

def head_state(t):
    ent = t < ENT
    hs = head_s(t) if ent else S_END
    p = Vector(pts_at(hs)); tan = Vector(unit(pts_at(hs) - pts_at(hs - .6)))
    stare = smooth(S_END - 7, S_END - .5, hs)
    tgt = Vector((DX + .6, DY - 7, 2.5))
    f = tan.lerp((tgt - p).normalized(), stare).normalized()
    if f.length < .1: f = Vector((0, -1, 0))
    sway = Vector((math.sin(t * 1.7) * .28, 0, math.sin(t * 2.3) * .16)) * stare
    return hs, p + sway, f

def set_scene(f_):
    t = f_ / FPS; ent = t < ENT; u = None if ent else t - ENT
    hs, hp, fwd = head_state(t)
    roar = smooth(8.48, 8.62, t) * (1 - .35 * smooth(9.7, 10.4, t)) if ent else 0.0
    inhale = smooth(8.02, 8.42, t) * (1 - smooth(8.46, 8.56, t)) if ent else 0.0
    lunge = smooth(8.47, 8.66, t) * (1 - .7 * smooth(9.55, 9.6, t)) if ent else 0.0
    reach = fwd * (2.1 * lunge - 1.0 * inhale)
    hp = hp + reach
    hit = 0.0 if ent else smooth(.3, .42, u) * (1 - smooth(.8, 1.35, u))
    if not ent:
        hp = hp + Vector((0, 1.5 * hit, .6 * hit)) + Vector((0, .4, -1.0)) * smooth(1.3, 3.5, u)
    # ---- body
    C, T, Bv, Sv, V = body_points(hs, t, u)
    if ent: V = V + np.exp(-D / 4.0)[:, None, None] * np.array(reach)
    if not ent and hit > 0:
        push = np.exp(-D / 5.0)[:, None, None] * np.array([0, 1.5 * hit, .6 * hit])
        V = V + push
    if not ent:
        sag = np.exp(-D / 4.0)[:, None, None] * np.array([0, .4, -1.0]) * smooth(1.3, 3.5, u)
        V = V + sag * (1 - nsmooth(0, 1, (u - unroll_start(D)) / .75))[:, None, None]
    snake_me.vertices.foreach_set("co", V.astype(np.float32).ravel()); snake_me.update()
    for o, d, side in FINS:
        i = int(d / LEN * (NR - 1))
        k = 0.0 if ent else float(nsmooth(0, 1, (u - unroll_start(d)) / .45))
        out = -Bv[i] * .85 + Sv[i] * .55 * side
        o.location = Vector(C[i] + out * (RAD[i] + .2))
        o.rotation_quaternion = Matrix((Vector(Sv[i]).normalized(), Vector(T[i]).normalized(), Vector(unit(out)))).transposed().to_quaternion() @ Euler((-.35, 0, 0)).to_quaternion()
        s = float(np.clip(RAD[i] / .72, .3, 1)) * (1 - k)
        o.scale = (s, s, s); o.hide_render = s < .03
    for j, o in enumerate(RATTLE):
        i = NR - 3; a = (j - 2) * .42 + math.sin(t * (8 if ent else 5) + j * .7) * .08
        k = 0.0 if ent else float(nsmooth(0, 1, (u - unroll_start(LEN)) / .5))
        back = -Vector(T[i]).normalized(); upv = -Vector(Bv[i]).normalized()
        side_ = back.cross(upv).normalized()
        dirv = (back * math.cos(a) + side_ * math.sin(a)).normalized()
        o.location = Vector(C[i]) + dirv * .65
        o.rotation_quaternion = dirv.to_track_quat("Z", "Y")
        o.scale = (1 - k,) * 3; o.hide_render = k > .98
    # ---- head
    q = fwd.to_track_quat("-Y", "Z")
    pos = hp + fwd * .45
    sc = Vector((1, 1, 1))
    if not ent:
        k = smooth(4.45, 5.15, u)
        if k > 0:
            fp = Vector(flat_path(0.0)) + Vector((.5, 0, .25))
            pos = pos.lerp(fp, k) + Vector((0, 0, 2.2 * math.sin(math.pi * k)))
            q = q.slerp(Euler((math.radians(-90), 0, .15)).to_quaternion(), k)
            sc = Vector((1, lerp(1, .12, k), 1)) * lerp(1, .8, k)
        sc *= max(.001, 1 - smooth(5.3, 5.85, u))
        q = q @ Euler((-.35 * hit, .25 * math.sin(u * 17) * hit, 0)).to_quaternion()
    else:
        q = q @ Euler((-.12 * roar + .12 * inhale, math.sin(t * 31) * .035 * roar, 0)).to_quaternion()
        sc = Vector((1, 1, 1)) * (1 + .08 * lunge)
    HEAD.location = pos; HEAD.rotation_quaternion = q; HEAD.scale = sc
    hidden = (not ent and u > 5.85)
    for o in HEAD.children_recursive: o.hide_render = hidden
    if ent:
        opened = smooth(7.6, 7.76, t); glow = opened * (3.0 + 5 * math.exp(-max(0, t - 7.76) * 4) + 1.2 * roar)
        lid = (.1 + .9 * opened) * (1 - .45 * inhale)
        jaw = .05 + 1.05 * roar
    else:
        glow = 3.6 * (1 - smooth(1.6, 3.6, u)) * (1 if u < .4 else .4 + .9 * abs(noise.noise(Vector((u * 13, 0, 0)))) * 2)
        lid = 1 - .85 * smooth(1.6, 3.8, u)
        jaw = .06 + .55 * smooth(.35, .55, u) * (1 - smooth(1.0, 1.4, u)) + .2 * smooth(1.5, 1.8, u) * (1 - smooth(3.3, 3.8, u)) * abs(math.sin(u * 5))
    M_EYE.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = glow
    for i, o in enumerate(EYES): o.scale = Vector(((1.1, .36, .92), (.25, .16, .98))[i % 2]) * 1.0; o.scale.z *= lid
    JAW.rotation_euler = (jaw * .9, 0, 0); JAW.location = (0, .3, -.72 - .48 * roar)
    for o in (MAW, THROAT):
        o.location.z = -.76 - .36 * roar; o.scale = (1, 1, max(.02, roar * 1.05)); o.hide_render = hidden or roar < .03
    for o, side in BROWS:
        o.location.z = .66 - .07 * max(roar, inhale); o.rotation_euler = (0, side * -(.36 + .2 * max(roar, inhale)), 0)
    fl = max(0.0, math.sin(t * 7.0)) if (ent and 7.75 < t < 8.0) else 0.0
    fl = max(fl, roar)
    TONGUE.location = (math.sin(t * 34) * .12 * roar, -.1 - .85 * fl, -.78 - .32 * jaw - .42 * roar); s = .55 + .55 * fl
    if not ent: s *= 1 - smooth(1.0, 2.0, u)
    TONGUE.scale = (max(.001, s),) * 3
    # ---- the ground moves where it swims under the paper
    humps = []
    if ent and .9 <= t < 4.8:
        for k_ in range(14):
            s_ = head_s(t) - k_ * .75
            if s_ < S_BASE:
                p = pts_at(s_)
                humps.append((p[0], p[1], (.75 * math.exp(-k_ * .16) + .12) * (1 + .18 * math.sin(t * 13 - k_ * 1.4)) * (1 - smooth(4.0, 4.8, t)) * smooth(.9, 1.4, t)))
    Z = GZ.copy()
    lift = np.zeros_like(Z)
    for x, y, a in humps: lift = np.maximum(lift, a * np.exp(-((GX - x) ** 2 + (GY - y) ** 2) / 1.1))
    Z += lift
    ground_me.vertices.foreach_set("co", np.stack([GX, GY, Z], -1).astype(np.float32).ravel()); ground_me.update()
    lx = np.array([l[1] for l in LITTER]); ly = np.array([l[2] for l in LITTER]); la = np.zeros(len(LITTER))
    for x, y, a in humps: la = np.maximum(la, a * np.exp(-((lx - x) ** 2 + (ly - y) ** 2) / 1.6))
    for (o, x, y, z, q0, r1, r2), a in zip(LITTER, la):
        o.location.z = z + a * 1.25
        o.rotation_quaternion = q0 @ Euler(((r1 - .5) * 3 * a, (r2 - .5) * 3 * a, 0)).to_quaternion() if a > .02 else q0
    # ---- paper thrown up where it breaks out, and where its humps are
    for i, (o, r) in enumerate(SPRAY):
        show = False
        if ent:
            born = 1.3 + (i / len(SPRAY)) * 3.0 if i % 3 else 3.75 + r[0] * .5
            age = t - born
            if 0 <= age < 1.6:
                p = pts_at(min(head_s(born) - r[1] * 4, S_BASE + 1))
                a = r[2] * 6.28; sp = .8 + r[3] * 3.2
                z = .3 + (3 + r[4] * 6) * age - 5.0 * age * age
                if z > .05:
                    o.location = (p[0] + math.cos(a) * sp * age, p[1] + math.sin(a) * sp * age, z)
                    o.rotation_euler = (age * 8 * r[5], age * 7 * r[6], a); o.scale = (.4 + r[7] * .6,) * 3; show = True
        else:
            age = u - 5.25 - r[0] * .5
            if 0 <= age < 1.5:
                d = r[1] * LEN; p = flat_path(d)
                o.location = (p[0] + (r[2] - .5) * 2.4 + math.sin(age * 4 + r[5] * 6) * .3, p[1] + (r[3] - .5) * 2, p[2] + (1 + r[4] * 3) * age - .7 * age * age)
                o.rotation_euler = (age * 5 * r[5], age * 4 * r[6], r[7] * 6)
                o.scale = (max(.001, (.25 + r[7] * .4) * (1 - age / 1.5)),) * 3; show = True
        o.hide_render = not show
    # ---- loose papers on the wind
    storm = smooth(3.6, 5.0, t) if ent else 1 - smooth(.5, 2.0, u)
    for i, (o, r) in enumerate(FLY):
        if i < 45:                                           # always drifting, far and near
            x = -26 + ((r[0] * 52 + t * (1.2 + r[3] * 2)) % 52); y = -5 + r[1] * 34; z = 2 + r[2] * 15 + math.sin(t * 1.3 + r[4] * 6) * .6
            o.location = (x, y, z); show = True
        else:                                                # whipped round the tower
            a = r[0] * 6.28 + t * (1.1 + r[1] * .9); rad = 3.6 + r[2] * 4.5 + (0 if ent else u * 5)
            o.location = (math.cos(a) * rad, math.sin(a) * rad, .5 + r[3] * 16 + math.sin(t * 2 + r[4] * 6) * .3)
            show = storm > .02 and i % 2 == 0
        o.rotation_euler = (t * (.6 + r[5] * 2) + r[6] * 6, t * r[7] * 1.5, r[4] * 6 + t)
        s = (.5 + r[6] * .5) * (1 if i < 45 else max(.001, storm))
        o.scale = (s, s, s); o.hide_render = not show
    for i, (o, r) in enumerate(MOTES):
        o.location = (-20 + ((r[0] * 40 + t * (.5 + r[3])) % 40), -20 + r[1] * 36, (r[2] * 15 + t * (.1 + r[4] * .4)) % 15)
        s = .008 + r[4] * r[4] * .022; o.scale = (s, s, s)
    # ---- the DONE stamps
    for q_, tool, d, when, yaw, glints, rr in STAMPS:
        du = -9 if ent else u - when
        gone = 0.0 if ent else smooth(5.25 + d / LEN * .25, 5.75 + d / LEN * .25, u)
        p = Vector(flat_path(d)) + Vector((0, 0, .16))
        a0, a1 = flat_path(d + .8), flat_path(d - .8)
        ang = math.atan2(a1[1] - a0[1], a1[0] - a0[0]) * .55 + yaw
        q_.hide_render = not (du >= 0 and gone < .98)
        pop = 1 + .22 * math.exp(-max(0, du) * 12)
        q_.location = p - Vector((0, 0, gone * .4)); q_.rotation_euler = (0, 0, ang); q_.scale = (pop * (1 - gone),) * 3
        show = -.3 <= du < .42
        z = p.z + (4.5 * (min(0, du) / -.3) ** 2 if du < 0 else 5 * smooth(.08, .42, du))
        tool.location = (p.x, p.y, z - .1); tool.rotation_euler = (0, 0, ang)
        for o in tool.children: o.hide_render = not show
        for o, (a, r1, r2) in zip(glints, rr):
            o.hide_render = not (0 <= du < .55)
            if not o.hide_render:
                v = Vector((math.cos(a) * (2 + r1 * 3), math.sin(a) * (1.4 + r1 * 2), 1.5 + r2 * 3))
                o.location = p + v * du + Vector((0, 0, -5 * du * du)) + Vector((math.cos(a) * 1.2, math.sin(a) * .7, 0))
                o.rotation_quaternion = v.to_track_quat("Z", "Y"); o.scale = (max(.05, 1 - du * 1.8),) * 3
    # ---- the one finished paper
    show = (not ent) and u >= 5.8
    last.hide_render = not show
    if show:
        k = clamp((u - 5.8) / 1.55); e = 1 - (1 - k) ** 1.5; sw = (1 - k) ** 1.1
        last.location = (DX - .05 + math.sin(k * 8) * .8 * sw, DY + .03 + math.cos(k * 7) * .3 * sw, lerp(3.7, .815, e))
        last.rotation_euler = (1.05 * sw + math.sin(k * 9) * .18 * sw, math.sin(k * 8) * .35 * sw, lerp(.7, .12, e))
        last.scale = (1 + .5 * sw,) * 3
    # ---- light
    if ent:
        SUN.data.energy = 4.2; KEY.data.energy = lerp(1.1, 1.9, smooth(7.5, 8.6, t)); COOL.data.energy = 2200
        FACE_L.data.energy = 900 * smooth(7.6, 8.0, t); HIT.data.energy = 0; LAMP.data.energy = 55
    else:
        SUN.data.energy = 4.2 - 1.6 * smooth(5.4, 7.0, u); KEY.data.energy = 1.9 - 1.0 * smooth(5.4, 7.0, u)
        COOL.data.energy = 2200
        FACE_L.data.energy = 900 * (1 - smooth(2, 3.5, u))
        HIT.data.energy = 2600 * math.exp(-((u - .4) * 7) ** 2)
        LAMP.data.energy = 55 + 70 * smooth(5.4, 7.3, u)
    camera(t, hs, hp, fwd)
    centre = Vector(pts_at(S_END))
    side = fwd.cross(Vector((0, 0, 1))).normalized(); upv = side.cross(fwd).normalized()
    for o, delay in WAVES:
        k = (t - 8.52 - delay) / .85 if ent else -1
        o.hide_render = not (0 <= k < 1)
        if not o.hide_render:
            r = 1.8 + 12.5 * (1 - (1 - k) ** 2)
            o.location = centre + fwd * .2; o.rotation_quaternion = fwd.to_track_quat("Z", "Y"); o.scale = (r, r, r * (1 - k))
    for o, r in BLAST:
        age = t - 8.52 - r[0] * .12 if ent else -1
        o.hide_render = not (0 <= age < 1.5)
        if not o.hide_render:
            a = r[1] * 6.283; rad = 2.3 + (6 + 11 * r[2]) * (1 - math.exp(-age * 2.2)) / 1.3
            o.location = centre - fwd * (.8 + 2.5 * r[3] * age) + (side * math.cos(a) + upv * math.sin(a)) * rad
            o.rotation_euler = (age * 9 * r[4], age * 7 * r[5], a); o.scale = (max(.001, 1 - age / 1.5) * (.6 + .6 * r[3]),) * 3
    if ent and 3.9 <= t < 9.55:
        eye_ = cam.location.copy(); line = hp - eye_; reach_ = line.length; line.normalize()
        for o, _ in FLY + SPRAY + BLAST:
            v = o.location - eye_; along = v.dot(line)
            if 0 < along < reach_ + .3 and (v - line * along).length < .5 + along * .34: o.hide_render = True

def camera(t, hs, hp, fwd):
    def sh(x, when, amt, dur=.45): return amt * math.exp(-max(0, x - when) / (dur / 3)) if x >= when else 0
    if t < ENT:
        if t < 2.15:                                                  # the quiet desert
            k = smooth(0, 2.15, t)
            look(vl((-5.5, -20.5, 4.3), (-2.8, -16.8, 3.2), k), vl((.0, -6, 2.9), (1.4, -5, 2.3), k), 30, None, 0, t)
        elif t < 3.9:                                                 # something long under the paper
            k = smooth(2.15, 3.9, t)
            p = Vector(pts_at(min(head_s(t) - 3.0, S_BASE)))
            look(vl((11.5, -13.0, 1.5), (5.6, -10.4, 1.15), k), Vector((p.x * .7 + .8, p.y * .7 - 1.4, lerp(.4, 1.5, k))), 28, None, .05 + .08 * smooth(3.3, 3.9, t), t, lerp(.07, .02, k))
        elif t < 7.1:                                                 # up the tower, the camera circling with it
            k = (t - 3.9) / 3.2
            p_ = (-1.95, -.66, .48, 1.64, 2.91)                               # round the tower with it, head mostly in sight
            i = min(int(k * 4), 3); w = k * 4 - i
            a0, a1, a2, a3 = p_[max(i - 1, 0)], p_[i], p_[i + 1], p_[min(i + 2, 4)]
            a = .5 * (2 * a1 + (a2 - a0) * w + (2 * a0 - 5 * a1 + 4 * a2 - a3) * w * w + (3 * a1 - a0 - 3 * a2 + a3) * w ** 3)
            r = lerp(16.0, 13.5, k)
            x_, y_ = math.sin(a) * r, -math.cos(a) * r
            z = max(float(dune(x_, y_)) + 1.2, lerp(1.6, 13.0, smooth(0, 1, k) * .5 + k * .5))
            tz = lerp(2.8, 12.8, smooth(0, 1, k) * .4 + k * .6)
            look((x_, y_, z), (0, 0, tz), 28, None, sh(t, 3.9, .25, .8), t, lerp(-.05, .03, k))
        elif t < 9.55:
            end = Vector(pts_at(S_END))
            front = Vector((.12, -1, -.05)).normalized()
            if t < 8.48:                                              # hush, then the eyes open
                k = smooth(7.1, 8.0, t)
                off = vl((2.4, -1.0, .2), (.7, 0, -.5), k)
                look(end + front * lerp(11.0, 9.4, k) + off, hp + fwd * .45 + Vector((0, 0, -.1)), 30, 1.4, sh(t, 7.76, .03), t, lerp(.05, 0, k), focus=tuple(hp + fwd * .8))
            else:                                                     # THE ROAR, straight at the lens
                k = smooth(8.48, 9.55, t)
                look(end + front * lerp(10.7, 10.0, k) + Vector((-.4, 0, -1.25)), (hp + fwd * .45).lerp(end + fwd * 1.8 + Vector((0, 0, -.57)), smooth(8.48, 8.7, t)), 33, 2.0,
                     sh(t, 8.6, .42, .9) + .07, t, lerp(-.09, -.02, k) + math.sin(t * 29) * .012, focus=tuple(hp + fwd * .8))
        else:                                                         # it rears over the tiny desk
            k = smooth(9.55, 10.5, t)
            look(vl((3.6, -25.0, max(1.3, float(dune(3.6, -25.0)) + 1.0)), (2.4, -23.9, max(1.45, float(dune(2.4, -23.9)) + 1.0)), k), vl((-3.9, -6, 6.9), (-3.7, -6, 6.9), k), 20, None, sh(t, 9.55, .12, .9), t, lerp(-.04, -.015, k))
    else:
        u = t - ENT
        if u < 1.25:                                                  # the blow lands
            k = smooth(0, 1.25, u)
            look(vl((-7.0, -13.5, 9.0), (-6.0, -13.0, 9.6), k), (0, -3.5, 9.5), 33, None, sh(u, .4, .35, .7), t, -.04)
        elif u < 3.15:                                                # it unrolls, coil by coil
            k = smooth(1.25, 3.15, u)
            look(vl((-17, -21, 9.5), (-13.5, -20, 9.0), k), vl((-.5, -3, 6.4), (-1.8, -4, 4.4), k), 24, None, sh(u, 2.38, .18) + sh(u, 2.91, .18), t)
        elif u < 5.85:                                                # DONE, DONE, DONE
            k = smooth(3.15, 5.15, u)
            b = smooth(5.2, 5.85, u)
            x = lerp(-2.6, 5.8, k) - 3.5 * b
            look((x - 2.0, -13.6 - 4.5 * b, lerp(8.6, 7.6, k) + 2.5 * b), (x, -4.5, .5 + 1.2 * b), lerp(34, 29, b), None, sum(sh(u, w, .2) for w in (3.43, 3.96, 4.49, 5.02)), t)
        else:                                                         # one finished paper comes home
            k = smooth(5.85, 8.1, u)
            p = last.location if not last.hide_render else Vector((DX, DY, 6))
            tg = Vector(p).lerp(Vector((DX, DY, .9)), smooth(6.4, 7.4, u))
            aside = Vector((-.85 * smooth(6.2, 7.6, u), 0, 0))                    # room for the last words
            aim = tg.lerp(Vector((DX + .05, DY, 1.05)), .25)
            look(vl((3.8, -15.0, 2.6), (.9, -12.0, 3.15), k) + aside, aim + aside, lerp(38, 46, k), 1.4, 0, t, focus=tuple(aim))

def render(f, path=None, scale=100, samples=8):
    S.cycles.adaptive_threshold = 0.09
    set_scene(f)
    S.render.resolution_percentage = scale; S.cycles.samples = samples
    S.render.filepath = path or os.path.join(OUT, "%04d.png" % f)
    bpy.ops.render.render(write_still=True)

if __name__ == "__main__":
    if sys.argv[1] == "stills":
        for f in map(int, sys.argv[2:]):
            render(f, os.path.join(HERE, "still_%04d.png" % f), 60, 8)
    else:
        for f in range(int(sys.argv[2]), min(int(sys.argv[3]), TOTAL), int(sys.argv[4]) if len(sys.argv) > 4 else 1):
            p = os.path.join(OUT, "%04d.png" % f)
            if not os.path.exists(p): render(f, p + ".part.png"); os.replace(p + ".part.png", p)
