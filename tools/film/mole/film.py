"""The Snooze Sloth: entrance and defeat films. Original art, built by code, rendered with Cycles.
   python film.py stills in:40 out:100 ...   |   python film.py render in 0 240 [step offset]"""
import bpy, bmesh, math, os, random, sys
import numpy as np
import subprocess
from mathutils import Vector, Matrix, Euler, Quaternion, noise
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "raw"); TEX = os.path.join(HERE, "tex")
os.makedirs(OUT, exist_ok=True); os.makedirs(TEX, exist_ok=True)
FPS = 24
LEN = {"in": 264, "out": 216}
W, H = 1280, 536
FONT = "/usr/share/fonts/truetype/dejavu/"
def font(name, size): return ImageFont.truetype(FONT + name, size)
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def smooth(a, b, x):
    u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u)
def lerp(a, b, u): return a + (b - a) * u
def vl(a, b, u): return Vector(a).lerp(Vector(b), u)
def lin(c):                                             # "#rrggbb" to linear light
    c = c.lstrip("#"); return tuple(((int(c[i:i+2], 16) / 255) ** 2.2) for i in (0, 2, 4))

VOICE_AT = 4.75                                      # when the entrance line starts
def voice_env():
    """How loud the spoken line is in each film frame, to move the mouth with it."""
    p = os.path.join(HERE, "..", "voices", "mole_intro1.wav")
    if not os.path.exists(p): return np.zeros(1)
    x = np.frombuffer(subprocess.check_output(["ffmpeg", "-loglevel", "error", "-i", p, "-f", "f32le", "-ac", "1", "-ar", "24000", "-"]), np.float32)
    loud = np.where(np.abs(x) > .02 * np.abs(x).max())[0]; x = x[max(0, loud[0] - 435): loud[-1]]
    e = np.array([np.sqrt((x[i:i + 1000] ** 2).mean()) for i in range(0, len(x), 1000)])
    return e / (np.percentile(e, 95) + 1e-9)
VENV = voice_env()
def talk(t):
    i = (t - VOICE_AT) * 24
    if i < 0 or i >= len(VENV) - 1: return 0.0
    return clamp((float(VENV[int(i)]) - .12) * 1.3) * .5

# ---------------------------------------------------------------- scene
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
S.render.engine = "CYCLES"; S.cycles.device = "CPU"
S.cycles.use_adaptive_sampling = True; S.cycles.adaptive_threshold = 0.1
S.cycles.use_denoising = True
S.cycles.max_bounces = 3; S.cycles.diffuse_bounces = 1; S.cycles.glossy_bounces = 2
S.cycles.transmission_bounces = 2; S.cycles.transparent_max_bounces = 24
S.cycles.caustics_reflective = False; S.cycles.caustics_refractive = False
if os.environ.get("THREADS"): S.render.threads_mode = "FIXED"; S.render.threads = int(os.environ["THREADS"])
S.cycles.sample_clamp_indirect = 5.0
S.cycles_curves.shape = "RIBBONS"
S.render.resolution_x, S.render.resolution_y = W, H
S.render.use_persistent_data = True
S.render.image_settings.file_format = "PNG"
S.view_settings.view_transform = "Standard"

# ---------------------------------------------------------------- the sky
world = bpy.data.worlds.new("w"); S.world = world; world.use_nodes = True
nt = world.node_tree; nt.nodes.clear()
tc = nt.nodes.new("ShaderNodeTexCoord"); sep = nt.nodes.new("ShaderNodeSeparateXYZ")
mr = nt.nodes.new("ShaderNodeMapRange"); mr.inputs["From Min"].default_value = -0.3; mr.inputs["From Max"].default_value = 0.7
ramp = nt.nodes.new("ShaderNodeValToRGB")
bg = nt.nodes.new("ShaderNodeBackground"); outw = nt.nodes.new("ShaderNodeOutputWorld")
nt.links.new(tc.outputs["Generated"], sep.inputs[0]); nt.links.new(sep.outputs["Z"], mr.inputs["Value"])
nt.links.new(mr.outputs["Result"], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bg.inputs["Color"]); nt.links.new(bg.outputs[0], outw.inputs[0])
els = ramp.color_ramp.elements
els.new(0.3); els.new(0.45); els.new(0.65)
STOPS = (0.0, 0.26, 0.36, 0.55, 1.0)
NIGHT = [lin(c) for c in ("#120c34", "#4a2f78", "#2c2164", "#140f42", "#070720")]
DAWN = [lin(c) for c in ("#ffb27a", "#ffd9a0", "#ff9d8c", "#9a86d8", "#3f62b8")]
def set_sky(k):
    for el, pos, a, b in zip(ramp.color_ramp.elements, STOPS, NIGHT, DAWN):
        el.position = pos; el.color = (*[lerp(x, y, k) for x, y in zip(a, b)], 1)
set_sky(0)

# ---------------------------------------------------------------- materials
def mat(name, color, rough=0.55, emit=None, estr=0.0, metal=0.0, coat=0.0, image=None, sheen=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; p = t.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*color, 1); p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal; p.inputs["Coat Weight"].default_value = coat
    p.inputs["Sheen Weight"].default_value = sheen; p.inputs["Sheen Tint"].default_value = (0.8, 0.65, 1, 1)
    if emit:
        p.inputs["Emission Color"].default_value = (*emit, 1); p.inputs["Emission Strength"].default_value = estr
    if image:
        tx = t.nodes.new("ShaderNodeTexImage"); tx.image = image; tx.name = "img"
        t.links.new(tx.outputs["Color"], p.inputs["Base Color"])
        t.links.new(tx.outputs["Color"], p.inputs["Emission Color"]); p.inputs["Emission Strength"].default_value = estr
    return m

def emitter(name, color=(1, 1, 1), strength=1.0, image=None):
    """Flat light with no shading; an image with alpha is cut out of the air."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; t.nodes.clear()
    out = t.nodes.new("ShaderNodeOutputMaterial"); em = t.nodes.new("ShaderNodeEmission"); em.name = "em"
    em.inputs["Color"].default_value = (*color, 1); em.inputs["Strength"].default_value = strength
    if image:
        tx = t.nodes.new("ShaderNodeTexImage"); tx.image = image; tx.extension = "CLIP"
        tint = t.nodes.new("ShaderNodeMix"); tint.data_type = "RGBA"; tint.blend_type = "MULTIPLY"; tint.name = "tint"
        tint.inputs["Factor"].default_value = 1; tint.inputs["B"].default_value = (*color, 1)
        t.links.new(tx.outputs["Color"], tint.inputs["A"]); t.links.new(tint.outputs["Result"], em.inputs["Color"])
        tr = t.nodes.new("ShaderNodeBsdfTransparent"); mx = t.nodes.new("ShaderNodeMixShader")
        al = t.nodes.new("ShaderNodeMath"); al.operation = "MULTIPLY"; al.name = "alpha"; al.inputs[1].default_value = 1
        t.links.new(tx.outputs["Alpha"], al.inputs[0]); t.links.new(al.outputs[0], mx.inputs[0])
        t.links.new(tr.outputs[0], mx.inputs[1]); t.links.new(em.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], out.inputs[0])
    else:
        t.links.new(em.outputs[0], out.inputs[0])
    return m
def estr(m, v): m.node_tree.nodes["em"].inputs["Strength"].default_value = v
def pstr(m, v): m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = v

def furmat(name, hexc, glow=0.02):
    c = lin(hexc)
    return mat(name, c, 0.75, emit=c, estr=glow, sheen=0.3)
F_FUR = furmat("fur", "#8a66b4"); F_DARK = furmat("furdark", "#4e3276"); F_BEL = furmat("belly", "#d8c4f0", 0.05)
F_FACE = furmat("facefur", "#ece0f8", 0.07)
M_SKIN = mat("skin", lin("#8a66b4"), 0.8, emit=lin("#8a66b4"), estr=0.02)
M_SKIND = mat("skind", lin("#4e3276"), 0.8)
M_SKINB = mat("skinb", lin("#d8c4f0"), 0.8, emit=lin("#d8c4f0"), estr=0.05)
M_SKINF = mat("skinf", lin("#ece0f8"), 0.8, emit=lin("#ece0f8"), estr=0.07)
M_PATCH = mat("patch", lin("#4e3276"), 0.85)
M_NOSE = mat("nose", lin("#2a1540"), 0.25, coat=0.6)
M_EYEW = mat("eyeball", lin("#1c0f34"), 0.06, coat=1.0)
M_IRIS = mat("iris", lin("#b49aff"), 0.3, emit=lin("#b49aff"), estr=1.6)
M_PUP = mat("pupil", (0.004, 0.002, 0.012), 0.1, coat=1.0)
M_GLINT = emitter("glint", (1, 1, 1), 3.0)
M_MOUTH = mat("mouth", lin("#3a1438"), 0.7)
M_TONGUE = mat("tongue", lin("#e87aa0"), 0.45, emit=lin("#e87aa0"), estr=0.08)
M_CLAW = mat("claw", lin("#f0e2bc"), 0.3, coat=0.5)
M_PENCIL = mat("pencil", lin("#ffc93a"), 0.3, coat=0.6, emit=lin("#ffc93a"), estr=0.06)
M_WOODT = mat("woodtip", lin("#e0b380"), 0.6)
M_LEAD = mat("lead", lin("#2a2a34"), 0.3, metal=0.5)
M_BAR = mat("bar", lin("#7a5238"), 0.55, coat=0.3, emit=lin("#7a5238"), estr=0.03)
M_ROPE = mat("rope", lin("#b89a70"), 0.9)
M_GOLD = mat("gold", lin("#ffd45a"), 0.22, metal=0.85, emit=lin("#ffb52a"), estr=0.12)
M_RED = mat("red", lin("#e0344a"), 0.22, coat=1.0, emit=lin("#e0344a"), estr=0.08)
M_STEEL = mat("steel", lin("#9aa8c4"), 0.25, metal=0.8)
M_INK = mat("ink", lin("#22183a"), 0.4)
M_SATIN = mat("satin", lin("#f4ecff"), 0.45, sheen=0.5, emit=lin("#c9a2ff"), estr=0.04)

def link(o, parent=None):
    S.collection.objects.link(o)
    if parent: o.parent = parent
    return o
def mesh_obj(name, me, mats=(), parent=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    for m in mats: me.materials.append(m)
    o = bpy.data.objects.new(name, me); link(o, parent); o.location = loc; o.rotation_euler = rot; o.scale = scale; return o
def empty(name, parent=None, loc=(0, 0, 0)):
    o = bpy.data.objects.new(name, None); link(o, parent); o.location = loc; return o
def smooth_faces(me):
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))

def blob_mesh(rx, ry, rz, rough=0.0, seed=0, sub=4):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)
    for v in bm.verts:
        n = 1 + rough * noise.noise(v.co * 2.2 + Vector((seed * 3.1, seed, -seed))) * 1.6
        v.co = Vector((v.co.x * rx * n, v.co.y * ry * n, v.co.z * rz * n))
    me = bpy.data.meshes.new("blob"); bm.to_mesh(me); bm.free(); smooth_faces(me); return me
def cone_mesh(r1, r2, h, sides=12, caps=True, sm=False):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=caps, segments=sides, radius1=r1, radius2=r2, depth=h)
    me = bpy.data.meshes.new("cone"); bm.to_mesh(me); bm.free()
    if sm: smooth_faces(me)
    return me
def box_mesh(sx, sy, sz, bev=0.0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co.x *= sx; v.co.y *= sy; v.co.z *= sz
    if bev: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bev, segments=2, affect="EDGES", profile=0.5)
    me = bpy.data.meshes.new("box"); bm.to_mesh(me); bm.free(); return me
def plane_mesh(w, h):
    """A picture standing up, facing -y (towards the camera)."""
    me = bpy.data.meshes.new("pl")
    me.from_pydata([(-w/2, 0, -h/2), (w/2, 0, -h/2), (w/2, 0, h/2), (-w/2, 0, h/2)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new()
    for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): uv.data[i].uv = c
    return me
def lathe_mesh(profile, seg=32):
    vs, fs = [], []
    for r, z in profile:
        for i in range(seg):
            a = i / seg * 2 * math.pi; vs.append((math.cos(a) * r, math.sin(a) * r, z))
    for k in range(len(profile) - 1):
        for i in range(seg):
            a, b = k * seg + i, k * seg + (i + 1) % seg
            fs.append((a, b, b + seg, a + seg))
    me = bpy.data.meshes.new("lathe"); me.from_pydata(vs, [], fs); smooth_faces(me); return me
def torus_mesh(R, r, seg=48, side=10, arc=2 * math.pi):
    vs, fs = [], []
    n = seg if arc > 6.2 else seg + 1
    for i in range(n):
        a = i / seg * arc
        for j in range(side):
            b = j / side * 2 * math.pi; d = R + r * math.cos(b)
            vs.append((math.cos(a) * d, r * math.sin(b), math.sin(a) * d))        # stands in the x-z plane
    for i in range(seg):
        for j in range(side):
            a, b = i * side + j, i * side + (j + 1) % side
            c, d = ((i + 1) % n) * side + (j + 1) % side, ((i + 1) % n) * side + j
            fs.append((a, b, c, d))
    me = bpy.data.meshes.new("torus"); me.from_pydata(vs, [], fs); smooth_faces(me); return me

# ---------------------------------------------------------------- fur
def fur(o, hair_mat, count, length, width=0.016, droop=0.6, keep=None, seed=1, down=(0, 0, -1)):
    """Soft strands growing out of a mesh, as hair curves in the mesh's own space."""
    me = o.data; me.calc_loop_triangles()
    rng = np.random.default_rng(seed)
    co = np.array([v.co for v in me.vertices], np.float32)
    nor = np.array([v.normal for v in me.vertices], np.float32)
    tri = np.array([t.vertices for t in me.loop_triangles], np.int32)
    a, b, c = co[tri[:, 0]], co[tri[:, 1]], co[tri[:, 2]]
    area = np.linalg.norm(np.cross(b - a, c - a), axis=1)
    pick = rng.choice(len(tri), count, p=area / area.sum())
    u, v = rng.random(count), rng.random(count); flip = u + v > 1; u[flip], v[flip] = 1 - u[flip], 1 - v[flip]
    w = 1 - u - v; t = tri[pick]
    root = co[t[:, 0]] * w[:, None] + co[t[:, 1]] * u[:, None] + co[t[:, 2]] * v[:, None]
    nn = nor[t[:, 0]] * w[:, None] + nor[t[:, 1]] * u[:, None] + nor[t[:, 2]] * v[:, None]
    if keep is not None:
        k = keep(root, nn); root, nn = root[k], nn[k]; count = len(root)
    jit = rng.normal(0, 0.42, (count, 3)).astype(np.float32)
    d = nn + jit; d /= np.linalg.norm(d, axis=1)[:, None] + 1e-6
    ln = (length * rng.uniform(.6, 1.25, count)).astype(np.float32)[:, None]
    dn = np.array(down, np.float32) * droop
    P = np.stack([root - nn * .02, root + (d * .42 + dn * .06) * ln, root + (d * .72 + dn * .32) * ln, root + (d * .88 + dn * .75) * ln], 1)
    cu = bpy.data.hair_curves.new("fur"); cu.add_curves([4] * count)
    cu.attributes["position"].data.foreach_set("vector", P.astype(np.float32).ravel())
    rad = cu.attributes.get("radius") or cu.attributes.new("radius", "FLOAT", "POINT")
    rad.data.foreach_set("value", np.tile(np.array([1.0, .85, .55, .08], np.float32) * width, count))
    cu.materials.append(hair_mat)
    h = bpy.data.objects.new("hair", cu); link(h, o); return h

def part(name, me, skin, hair, parent, loc=(0, 0, 0), rot=(0, 0, 0), count=0, length=.2, **kw):
    o = mesh_obj(name, me, (skin,), parent, loc, rot)
    if count: fur(o, hair, count, length, **kw)
    return o

# ---------------------------------------------------------------- the sloth
SL = empty("sloth")                                    # hangs by its hands at z = 6 when at rest
BODY = empty("body", SL, (0, 0, 2.15))
part("torso", blob_mesh(2.05, 1.6, 2.1, .06, 3, 5), M_SKIN, F_FUR, BODY, count=30000, length=.36, width=.017,
     keep=lambda p, n: ~((n[:, 1] < -.55) & (p[:, 0] ** 2 / 1.7 + (p[:, 2] + .4) ** 2 / 2.3 < 1)))
part("hump", blob_mesh(1.7, 1.3, 1.2, .08, 5, 4), M_SKIND, F_DARK, BODY, (0, .65, .75), count=6000, length=.38)
part("belly", blob_mesh(1.38, .5, 1.6, .03, 7, 4), M_SKINB, F_BEL, BODY, (0, -1.21, -.4), count=9000, length=.24,
     keep=lambda p, n: n[:, 1] < .2)

HEAD = empty("head", SL, (0, -1.2, 4.05))
part("skull", blob_mesh(1.45, 1.22, 1.24, .03, 8, 5), M_SKIN, F_FUR, HEAD, count=15000, length=.27,
     keep=lambda p, n: ~((n[:, 1] < -.5) & (p[:, 0] ** 2 / 1.35 + (p[:, 2] + .12) ** 2 / .85 < 1)))
FACE = part("face", blob_mesh(1.17, .46, .98, .015, 9, 5), M_SKINF, F_FACE, HEAD, (0, -.87, -.13), count=10000, length=.1, width=.011,
            droop=.3, keep=lambda p, n: n[:, 1] < .2)
# the dark sloth stripes running from the eyes to the sides
for s in (-1, 1):
    part("patch", blob_mesh(.56, .13, .34, .05, 11 + s, 4), M_PATCH, F_DARK, HEAD, (s * .64, -1.25, -.02), (0, s * .36, s * .25),
         count=2600, length=.085, width=.01, droop=.2, keep=lambda p, n: (n[:, 1] < .2) & ((p[:, 0] * -s) ** 2 < 9))
    part("tuft", blob_mesh(.3, .25, .3, .1, 15, 3), M_SKIND, F_DARK, HEAD, (s * 1.3, -.1, .55), count=900, length=.3)
for i in range(7):                                      # a sleepy mop on top
    mesh_obj("lock", cone_mesh(.09, 0.0, .55 + .25 * (i % 3), 6), (F_DARK,), HEAD, ((i - 3) * .12, -.45 + .03 * abs(i - 3), 1.27), (math.radians(28), math.radians((i - 3) * 17), 0))

EYES, LIDS, SHUT, EYEG = [], [], [], []
def cap_mesh(r, z0):
    """The top of a ball above z0 (unit height): an eyelid."""
    a0 = math.asin(z0); prof = [(r * math.cos(a0 + (math.pi / 2 - a0) * i / 8), r * math.sin(a0 + (math.pi / 2 - a0) * i / 8)) for i in range(9)]
    return lathe_mesh(prof, 28)
for s in (-1, 1):
    g = empty("eye", HEAD, (s * .5, -1.3, .02)); g.rotation_euler = (0, 0, s * .12); EYEG.append((s, g))
    mesh_obj("ball", blob_mesh(.29, .21, .29, sub=4), (M_EYEW,), g)
    iris = empty("irisg", g)
    mesh_obj("iris", blob_mesh(.19, .06, .19, sub=4), (M_IRIS,), iris, (0, -.185, 0))
    mesh_obj("pup", blob_mesh(.11, .04, .115, sub=3), (M_PUP,), iris, (0, -.23, 0))
    mesh_obj("gl", blob_mesh(.045, .02, .045, sub=2), (M_GLINT,), iris, (-.065, -.265, .07))
    mesh_obj("gl2", blob_mesh(.022, .012, .022, sub=2), (M_GLINT,), iris, (.06, -.262, -.05))
    EYES.append(iris)
    # eyelids: two shells that turn around the eye
    up = empty("lidu", g); dn = empty("lidd", g)
    for piv, flip in ((up, 0), (dn, math.pi)):
        sh = mesh_obj("lid", cap_mesh(.318, 0.0), (M_SKINF if flip else M_PATCH,), piv, rot=(flip, 0, 0), scale=(1.03, .84 if not flip else .82, 1.02))
    mesh_obj("lash", torus_mesh(.326, .022, 32, 6, math.pi), (M_PATCH,), up, rot=(math.radians(90), 0, math.pi), scale=(1.03, 1.0, .84))
    LIDS.append((up, dn))
    SHUT.append(mesh_obj("shut", torus_mesh(.21, .03, 24, 6, math.pi * .76), (M_SKINF,), g, (0, -.31, .08), (0, math.radians(158), 0)))
# muzzle, nose, mouth
MUZ = empty("muzzle", HEAD, (0, -1.3, -.5))
MUZM = part("muz", blob_mesh(.56, .3, .38, sub=4), M_SKINF, F_FACE, MUZ, count=2200, length=.06, width=.008, droop=.2)
NOSE = mesh_obj("nose", blob_mesh(.23, .16, .15, sub=4), (M_NOSE,), MUZ, (0, -.3, .2))
mesh_obj("noseg", blob_mesh(.05, .025, .03, sub=2), (M_GLINT,), MUZ, (-.08, -.455, .25))
MOUTH = empty("mouth", MUZ, (0, -.3, -.13))
mesh_obj("hole", blob_mesh(1.0, .05, 1.0, sub=4), (emitter("mouthin", lin("#32102e"), 1.0),), MOUTH)
mesh_obj("lips", torus_mesh(1.0, .05, 48, 8), (mat("lip", lin("#6a3a78"), .6),), MOUTH, (0, -.04, 0))
TONGUE = mesh_obj("tongue", blob_mesh(.62, .07, .32, sub=3), (M_TONGUE,), MOUTH, (0, -.07, -.56))
SMILE = empty("smile", MUZ, (0, -.31, -.02))
mesh_obj("sm", torus_mesh(.2, .026, 24, 6, math.pi * .7), (M_NOSE,), SMILE, rot=(0, math.radians(153), 0))
# the enormous yawn: jaw, throat, teeth and tongue, only for the big moment
BIG = empty("bigmouth", HEAD, (0, -1.6, -.74))
jaw_me = lathe_mesh([(.6, -.62), (.9, -.42), (1.12, -.16), (1.13, 0.02)], 48)
jaw = mesh_obj("jaw", jaw_me, (M_SKINF,), BIG, rot=(math.radians(90), 0, 0))
fur(jaw, F_FACE, 5000, .13, .012, .2)
mesh_obj("throat", blob_mesh(1.02, .05, 1.02, sub=4), (emitter("throat", lin("#4a1236"), 1.0),), BIG, (0, .01, 0))
mesh_obj("deep", blob_mesh(.56, .03, .5, sub=4), (emitter("deep", lin("#1e0618"), 1.0),), BIG, (0, -.045, .1))
mesh_obj("biglips", torus_mesh(1.03, .1, 64, 12), (mat("biglip", lin("#b0629c"), .45, emit=lin("#b0629c"), estr=.08),), BIG, (0, -.05, 0))
mesh_obj("bigtongue", blob_mesh(.7, .13, .36, sub=4), (M_TONGUE,), BIG, (0, -.05, -.56))
mesh_obj("crease", box_mesh(.04, .03, .4, .012), (M_MOUTH,), BIG, (0, -.19, -.46))
mesh_obj("uvula", blob_mesh(.11, .05, .2, sub=3), (M_TONGUE,), BIG, (0, -.1, .34))
M_TOOTH = mat("tooth", lin("#fdfaf0"), .2, coat=.6, emit=lin("#fdfaf0"), estr=.18)
for s in (-1, 1): mesh_obj("tooth", box_mesh(.3, .12, .3, .1), (M_TOOTH,), BIG, (s * .17, -.13, .8))

# a rosy blush
M_BLUSH = mat("blush", lin("#c884c4"), 0.9, emit=lin("#c884c4"), estr=0.06)
for s in (-1, 1):
    mesh_obj("blush", blob_mesh(.13, .025, .065, sub=3), (M_BLUSH,), HEAD, (s * .82, -1.33, -.46), (0, 0, s * .45))

def limb(name, r0, r1, length, skin, hair, n, hl):
    """A furry tapered limb one unit long on z, stretched into place each frame."""
    prof = [(r0 * .5, -.06), (r0, .04)] + [(lerp(r0, r1, i / 10), .04 + .92 * i / 10) for i in range(1, 11)] + [(r1 * .5, 1.04)]
    me = lathe_mesh([(r, z * length) for r, z in prof], 20)
    o = part(name, me, skin, hair, SL, count=n, length=hl)
    o.rotation_mode = "QUATERNION"; o["L"] = length; return o
ARMS = []
for s in (-1, 1):
    upper = limb("uarm", .62, .42, 1.8, M_SKIN, F_FUR, 3600, .3)
    fore = limb("farm", .46, .36, 1.8, M_SKIN, F_FUR, 3600, .3)
    elbow = part("elbow", blob_mesh(.45, .45, .45, sub=3), M_SKIN, F_FUR, SL, count=900, length=.26)
    hand = empty("hand", SL)
    part("paw", blob_mesh(.44, .42, .4, .05, 3, 3), M_SKIND, F_DARK, hand, count=1400, length=.2)
    for i in range(3):                                   # hooked claws that curl over the beam
        c = empty("claw", hand, ((i - 1) * .24, 0, .2))
        mesh_obj("c", torus_mesh(.27, .062, 20, 8, math.pi * .95), (M_CLAW,), c, (0, -.02, .02), (0, 0, math.radians(90)))
    ARMS.append((s, upper, fore, elbow, hand))

def pencil(parent, p0, p1, r):
    p0, p1 = Vector(p0), Vector(p1); d = p1 - p0; L = d.length
    g = empty("pencil", parent, p0); g.rotation_mode = "QUATERNION"; g.rotation_quaternion = d.to_track_quat("Z", "Y")
    mesh_obj("p", cone_mesh(r, r, L * .68, 6), (M_PENCIL,), g, (0, 0, L * .34))
    mesh_obj("w", cone_mesh(r, r * .3, L * .24, 6), (M_WOODT,), g, (0, 0, L * .8))
    mesh_obj("t", cone_mesh(r * .3, 0, L * .08, 6), (M_LEAD,), g, (0, 0, L * .96))
LEGS = []
for s in (-1, 1):
    leg = empty("leg", SL, (s * 1.15, -.55, .75))
    part("thigh", blob_mesh(.8, .78, .7, .05, 4 + s, 4), M_SKIND, F_DARK, leg, (s * .1, -.05, -.05), count=3600, length=.3)
    part("foot", blob_mesh(.6, .66, .42, .04, 6 + s, 4), M_SKIND, F_DARK, leg, (s * .2, -.62, -.5), count=2000, length=.18)
    for i in (-1, 0, 1):
        pencil(leg, (s * .2 + i * .27, -1.0, -.6), (s * .2 + i * .33, -1.55, -1.05), .085)
    LEGS.append((s, leg))

def bone(o, a, b):
    d = b - a; o.location = a; o.rotation_quaternion = d.to_track_quat("Z", "Y"); o.scale = (1, 1, d.length / o["L"])
def pose_arms(hands, bend=1.0, forward=0.0):
    for (s, upper, fore, elbow, hand), h in zip(ARMS, hands):
        sh = Vector((s * 1.4, -.2, 3.0)); h = Vector(h)
        d = h - sh; mid = (sh + h) / 2
        out = Vector((s, forward, 0)); out -= d * (out.dot(d) / max(d.length_squared, .01)); out.normalize()
        need = max(0.0, (3.45 ** 2 - min(d.length, 3.45) ** 2)) ** .5 / 2
        e = mid + out * (need * bend + .15)
        bone(upper, sh, e); bone(fore, e, h); elbow.location = e; hand.location = h
        hand.rotation_euler = (0, s * .08, 0)

HANG = [(-2.25, -.15, 6.0), (2.25, -.15, 6.0)]

# ---------------------------------------------------------------- textures made here
def save(im, name):
    p = os.path.join(TEX, name); im.save(p); return bpy.data.images.load(p)

def timetable_texture(name, lit=False):
    w, h = 1800, 880
    im = Image.new("RGB", (w, h), (30, 24, 66)); d = ImageDraw.Draw(im)
    fb, fs, ft = font("DejaVuSans-Bold.ttf", 32), font("DejaVuSans-Bold.ttf", 26), font("DejaVuSans-Bold.ttf", 54)
    d.text((w / 2, 48), "MY STUDY TIMETABLE", font=ft, fill=(236, 226, 255), anchor="mm")
    days = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"]; times = ["4 PM", "6 PM", "8 PM", "10 PM", "12 AM", "2 AM"]
    cols = [(255, 233, 138), (255, 158, 196), (158, 232, 255), (200, 255, 200), (201, 162, 255)]
    x0, y0, cw, rh = 170, 140, 230, 122
    for i, s in enumerate(days): d.text((x0 + cw * i + cw / 2, y0 - 28), s, font=fb, fill=(190, 176, 236), anchor="mm")
    r = random.Random(12)
    for j, tm in enumerate(times):
        d.text((88, y0 + rh * j + rh / 2), tm, font=fb, fill=(190, 176, 236), anchor="mm")
        for i in range(7):
            x, y = x0 + cw * i + 6, y0 + rh * j + 6
            if j < 3: c, label = cols[r.randrange(5)], r.choice(["MATHS", "BIOLOGY", "HISTORY", "PHYSICS", "ENGLISH", "BREAK", "REVISE"])
            elif lit: c, label = (255, 214, 110), "SLEEP ✓"
            elif j == 3: c, label = (110, 96, 170), "sleep?"
            else: c, label = (84, 50, 122), r.choice(["one more…", "5 mins…", "cram!", "so tired", "still up"])
            d.rounded_rectangle([x, y, x + cw - 12, y + rh - 12], 18, fill=c)
            d.text((x + (cw - 12) / 2, y + (rh - 12) / 2), label, font=fs, fill=(40, 26, 74) if (j < 3 or lit) else (226, 210, 255), anchor="mm")
            if j == 3 and not lit: d.line([(x + 40, y + rh / 2 - 6), (x + cw - 52, y + rh / 2 - 6)], fill=(230, 90, 120), width=6)
    return save(im, name)

def clock_texture(name, numbers=True):
    n = 900; im = Image.new("RGB", (n, n), (250, 240, 222)); d = ImageDraw.Draw(im); c = n / 2
    d.ellipse([20, 20, n - 20, n - 20], outline=(201, 162, 255), width=16)
    f = font("DejaVuSerif-Bold.ttf", 82)
    for i in range(60):
        a = i / 60 * 2 * math.pi; L = 46 if i % 5 == 0 else 18
        d.line([(c + math.sin(a) * 420, c - math.cos(a) * 420), (c + math.sin(a) * (420 - L), c - math.cos(a) * (420 - L))], fill=(60, 40, 96), width=12 if i % 5 == 0 else 4)
    for i in range(1, 13):
        a = i / 12 * 2 * math.pi
        d.text((c + math.sin(a) * 310, c - math.cos(a) * 310), str(i), font=f, fill=(48, 30, 84), anchor="mm")
    return save(im, name)

def moon_texture():
    w, h = 1024, 1024; rng = np.random.default_rng(5)
    base = np.full((h, w), .86, np.float32)
    for cells, amp in ((6, .16), (14, .09), (40, .05), (120, .035)):
        g = Image.fromarray((rng.random((cells, cells)) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)
        base += (np.asarray(g, np.float32) / 255 - .5) * amp * 2
    im = Image.fromarray((np.clip(base, 0, 1) * 255).astype(np.uint8)); d = ImageDraw.Draw(im, "L")
    r = random.Random(9)
    for _ in range(110):
        x, y, s = r.uniform(0, w), r.uniform(0, h), r.paretovariate(1.6) * 9
        s = min(s, 90); v = r.randint(165, 200)
        d.ellipse([x - s, y - s, x + s, y + s], fill=v, outline=245, width=max(1, int(s / 12)))
    a = np.asarray(im.filter(ImageFilter.GaussianBlur(1.6)), np.float32) / 255
    yy, xx = np.mgrid[0:h, 0:w]; rr = np.hypot(xx - w / 2, yy - h / 2) / (w / 2)
    limb_ = 1 - .28 * np.clip(rr, 0, 1) ** 3
    a = a * limb_
    rgb = np.stack([a * 255, a * 243, a * 226], -1)
    al = np.clip((.985 - rr) * 90, 0, 1) * 255
    return save(Image.fromarray(np.dstack([rgb, al]).clip(0, 255).astype(np.uint8), "RGBA"), "moon.png")

def cloud_texture(i):
    w, h = 640, 320; rng = np.random.default_rng(40 + i); r = random.Random(40 + i)
    dens = np.zeros((h, w), np.float32); lit = np.zeros((h, w), np.float32)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    puffs = []
    for k in range(34):
        u = r.uniform(-1, 1); x = w / 2 + u * w * .36; rad = (1 - abs(u) * .65) * r.uniform(38, 82)
        y = h * .66 - rad * r.uniform(.15, .75)
        puffs.append((y, x, rad))
    n = np.zeros((h, w), np.float32)
    for cells, amp in ((8, 1.0), (18, .55), (44, .3), (100, .15)):
        g = Image.fromarray((rng.random((cells, cells * 2)) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)
        n += (np.asarray(g, np.float32) / 255 - .5) * amp
    wx = np.clip(xx + n * 38, 0, w - 1); wy = np.clip(yy + np.roll(n, 97, 1) * 38, 0, h - 1)
    for y, x, rad in sorted(puffs):
        dx, dy = (wx - x) / rad, (wy - y) / rad; q = dx * dx + dy * dy
        m = np.clip((1.12 - np.sqrt(q)) * 3.2, 0, 1)
        sh = np.clip(.52 - dy * .55 + dx * .18, 0, 1)
        lit = lit * (1 - m) + sh * m; dens = 1 - (1 - dens) * (1 - m * .95)
    dens *= np.clip((h * .86 - yy) / (h * .2), 0, 1) * np.clip(np.minimum(xx, w - 1 - xx) / 40, 0, 1) * np.clip(yy / 30, 0, 1)
    lo = np.array([92, 74, 150], np.float32); hi = np.array([226, 214, 255], np.float32)
    k = np.clip(lit + n * .12, 0, 1)[..., None] ** 1.5
    rgb = lo + (hi - lo) * k
    al = np.asarray(Image.fromarray((dens * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3)), np.float32)
    return save(Image.fromarray(np.dstack([rgb, al]).clip(0, 255).astype(np.uint8), "RGBA"), "cloud%d.png" % i)

# ---------------------------------------------------------------- the timetable it hangs from
rope_top = 34
def beam(z, length, r, y=0.0, m=M_BAR):
    return mesh_obj("beam", cone_mesh(r, r, length, 20, True), (m,), None, (0, y, z), (0, math.radians(90), 0))
beam(6.0, 15.8, .3)
TT_DARK = timetable_texture("tt.png"); TT_LIT = timetable_texture("ttlit.png", True)
M_TT = emitter("tt", (1, 1, 1), .5, TT_DARK)
M_TTL = emitter("ttlit", (1, 1, 1), 1.0, TT_LIT); M_TTL.node_tree.nodes["alpha"].inputs[1].default_value = 0
mesh_obj("board", plane_mesh(14.2, 6.94), (M_TT,), None, (0, .9, 10.05))
TTL = mesh_obj("boardlit", plane_mesh(14.2, 6.94), (M_TTL,), None, (0, .88, 10.05))
mesh_obj("back", box_mesh(14.6, .2, 7.3, .08), (M_BAR,), None, (0, 1.08, 10.05))
for z in (13.75, 6.45): beam(z, 15.4, .24, .9)
for x in (-7.35, 7.35): mesh_obj("side", cone_mesh(.22, .22, 7.8, 16), (M_BAR,), None, (x, .9, 10.0))
for x in (-7.35, 7.35):
    mesh_obj("rope", cone_mesh(.08, .08, rope_top, 8), (M_ROPE,), None, (x, .9, 13.7 + rope_top / 2))
    mesh_obj("rope2", cone_mesh(.07, .07, 3.6, 8), (M_ROPE,), None, (x, .45, 7.8), (math.radians(14), 0, 0))
    mesh_obj("knob", blob_mesh(.38, .38, .38, sub=3), (M_GOLD,), None, (x, .9, 14.0))
NOTES = []
rn = random.Random(3)
for i, x in enumerate((-7.0, -5.7, -4.35, -3.25, 3.3, 4.4, 5.6, 6.9)):
    hexc = ("#ffe98a", "#ff9ec4", "#9ee8ff", "#c8ffc8")[i % 4]
    im = Image.new("RGB", (128, 128), hexc); d = ImageDraw.Draw(im)
    d.text((64, 46), ["quiz Fri!", "ch. 4??", "read p.52", "essay!", "revise", "tomorrow", "flashcards", "nap?"][i], font=font("DejaVuSans-Bold.ttf", 19), fill=(90, 60, 20), anchor="mm")
    for y in (76, 96): d.line([(20, y), (108 - rn.randrange(30), y)], fill=(150, 120, 60), width=4)
    nm = mat("note%d" % i, (1, 1, 1), .8, image=save(im, "note%d.png" % i), estr=.32)
    hz = rn.uniform(.55, .95)
    g = empty("noteg", None, (x, -.05, 5.75))
    mesh_obj("thread", cone_mesh(.015, .015, hz, 5), (M_ROPE,), g, (0, 0, -hz / 2))
    mesh_obj("note", plane_mesh(.85, .85), (nm,), g, (0, -.02, -hz - .4))
    NOTES.append((g, rn.random()))

# pillow of flashcards, floating on its own cloud
PILLOW = empty("pillow", None, (0, -.3, -3.6))
mesh_obj("cush", blob_mesh(3.4, 2.3, .95, .05, 6, 5), (mat("cushion", lin("#a77fe8"), .5, sheen=.6, emit=lin("#a77fe8"), estr=.08),), PILLOW)
im = Image.new("RGB", (256, 192), "#f4ecff"); d = ImageDraw.Draw(im)
d.rectangle([0, 0, 255, 191], outline=(201, 162, 255), width=10)
d.text((128, 58), "revision", font=font("DejaVuSans-Bold.ttf", 38), fill=(110, 80, 160), anchor="mm")
d.text((128, 128), "zzz", font=font("DejaVuSans-Bold.ttf", 58), fill=(160, 126, 210), anchor="mm")
M_CARD = mat("card", (1, 1, 1), .6, image=save(im, "card.png"), estr=.25)
for i, (x, y, z, rz, ry) in enumerate(((-2.7, -1.75, .25, -.3, -.3), (-1.3, -2.25, .05, -.1, -.1), (2.5, -1.85, .2, .28, .25), (1.2, -2.3, -.1, .08, .1), (3.3, -.9, .55, .5, .4))):
    mesh_obj("fc", plane_mesh(1.25, .92), (M_CARD,), PILLOW, (x, y, z), (-.45, ry, rz))

# ---------------------------------------------------------------- the night around it
CLOUD_M = [emitter("cl%d" % i, (.5, .45, .75), 1.0, cloud_texture(i)) for i in range(5)]
CLOUD_SOFT = []
for i in range(5):
    m = CLOUD_M[i].copy(); m.node_tree.nodes["alpha"].inputs[1].default_value = .55; CLOUD_SOFT.append(m)
CLOUDS = []
def cloud(x, y, z, w, k=0, soft=False, speed=0.0, flip=1):
    o = mesh_obj("cloud", plane_mesh(w, w / 2), (), None, (x, y, z))
    o.data.materials.append((CLOUD_SOFT if soft else CLOUD_M)[k % 5]); o.scale.x = flip
    o.visible_shadow = False; o.visible_diffuse = False
    CLOUDS.append((o, x, speed)); return o
rc = random.Random(8)
for i in range(26):                                      # the sea of clouds far below
    y = -2 + i * 3.4
    cloud(rc.uniform(-30, 30), y, rc.uniform(-12, -8) - y * .03, rc.uniform(22, 36), i, False, rc.uniform(-.4, .4), rc.choice((-1, 1)))
for i, x in enumerate((-22, -8, 8, 22)):
    cloud(x, 3 + i * .3, -8.0, 20, i + 2, False, .3)
for x, y, z, w, k in ((-24, 26, 6, 24, 0), (25, 32, 13, 26, 1), (-16, 46, 22, 30, 2), (19, 52, 2, 34, 3), (0, 60, -1, 46, 4), (-40, 55, 9, 34, 1), (41, 50, 24, 30, 0)):
    cloud(x, y, z, w, k, False, rc.uniform(-.5, .5), rc.choice((-1, 1)))
for x, y, z, w, k in ((-13, -6, -5.4, 11, 1), (13, -5, -5.6, 12, 3), (-10, 4, 13, 9, 2), (12, 6, 4, 10, 4)):
    cloud(x, y, z, w, k, True, rc.uniform(-.3, .3))
cloud(0, .9, -5.0, 11.5, 2); cloud(-3.4, -2.4, -6.2, 6.5, 1, True); cloud(3.8, -2.2, -6.1, 6.0, 3, True)

M_MOON = emitter("moon", (1.05, 1.0, .95), 1.15, moon_texture())
MOON = mesh_obj("moon", plane_mesh(22, 22), (M_MOON,), None, (10, 70, 14))
MOON.visible_shadow = False; MOON.visible_diffuse = False
# soft halo round the moon
n = 512; yy, xx = np.mgrid[0:n, 0:n]; rr = np.hypot(xx - n / 2, yy - n / 2) / (n / 2)
halo = np.zeros((n, n, 4), np.uint8); halo[..., 0] = 214; halo[..., 1] = 196; halo[..., 2] = 255
halo[..., 3] = (np.clip(1 - rr, 0, 1) ** 2.2 * 170).astype(np.uint8)
HALO_IMG = save(Image.fromarray(halo, "RGBA"), "halo.png")
M_HALO = emitter("halo", (1, 1, 1), 1.0, HALO_IMG)
HALO = mesh_obj("halo", plane_mesh(52, 52), (M_HALO,), None, (10, 71, 14))
HALO.visible_shadow = False; HALO.visible_diffuse = False
M_SUN = emitter("sun", lin("#ffe2a0"), 2.2)
SUN_DISC = mesh_obj("sundisc", blob_mesh(5.5, 1, 5.5, sub=5), (M_SUN,), None, (-6, 75, -20))
M_SUNHALO = emitter("sunhalo", (1.25, .8, .45), 1.3, HALO_IMG)
SUNHALO = mesh_obj("sunhalo", plane_mesh(70, 70), (M_SUNHALO,), None, (-6, 73, -20))
for o in (SUN_DISC, SUNHALO): o.visible_shadow = False; o.visible_diffuse = False

M_STAR = emitter("star", (.85, .88, 1), 2.4)
star_me = blob_mesh(1, 1, 1, sub=1); star_me.materials.append(M_STAR)
rs = random.Random(21); STARS = []
for i in range(520):
    o = bpy.data.objects.new("star", star_me); link(o)
    o.location = (rs.uniform(-110, 110), rs.uniform(90, 100), rs.uniform(-20, 75)); sc = rs.uniform(.05, .17) * (2 if i % 37 == 0 else 1)
    o.scale = (sc,) * 3; STARS.append((o, sc, rs.random()))
M_MOTE = emitter("mote", lin("#c9a2ff"), 2.2)
mote_me = blob_mesh(1, 1, 1, sub=1); mote_me.materials.append(M_MOTE)
MOTES = []
for i in range(170):
    o = bpy.data.objects.new("mote", mote_me); link(o); MOTES.append((o, [rs.random() for _ in range(5)]))

# hanging clocks in the night
M_CFACE = mat("cface", (1, 1, 1), .5, image=clock_texture("clock.png"), estr=.45)
def disc_mesh(r, seg=64):
    vs = [(math.cos(i / seg * 6.2832) * r, 0, math.sin(i / seg * 6.2832) * r) for i in range(seg)]
    me = bpy.data.meshes.new("disc"); me.from_pydata(vs, [], [tuple(range(seg))])
    uv = me.uv_layers.new()
    for li in me.loops:
        v = vs[li.vertex_index]; uv.data[li.index].uv = (v[0] / r / 2 + .5, v[2] / r / 2 + .5)
    return me
def hand_mesh(length, w):
    me = bpy.data.meshes.new("hand")
    me.from_pydata([(-w, 0, -length * .15), (w, 0, -length * .15), (w * .55, 0, length * .85), (0, 0, length), (-w * .55, 0, length * .85)], [], [(0, 1, 2, 3, 4)])
    return me
def clock(parent_loc, r, body=M_GOLD, chain=0.0):
    g = empty("clock", None, parent_loc)
    mesh_obj("face", disc_mesh(r), (M_CFACE,), g, (0, -.02, 0))
    mesh_obj("case", cone_mesh(r * 1.08, r * 1.08, r * .42, 56), (M_STEEL if body is M_STEEL else body,), g, (0, r * .24, 0), (math.radians(90), 0, 0))
    mesh_obj("rim", torus_mesh(r * 1.04, r * .085, 64, 12), (body,), g, (0, -.03, 0))
    hh = empty("hh", g, (0, -.07, 0)); mh = empty("mh", g, (0, -.1, 0))
    mesh_obj("h", hand_mesh(r * .5, r * .055), (M_INK,), hh)
    mesh_obj("m", hand_mesh(r * .76, r * .036), (M_INK,), mh)
    mesh_obj("pin", blob_mesh(r * .07, r * .05, r * .07, sub=3), (M_GOLD,), g, (0, -.12, 0))
    if chain: mesh_obj("chain", cone_mesh(.05, .05, chain, 6), (M_ROPE,), g, (0, .2, r + chain / 2))
    return g, hh, mh
def set_time(c, minutes):                                # minutes after midnight (may be negative)
    c[1].rotation_euler = (0, minutes / 720 * 2 * math.pi, 0); c[2].rotation_euler = (0, minutes / 60 * 2 * math.pi, 0)
HANGING = [clock((-10.5, 1.5, 2.6), 1.15, chain=30), clock((10.8, 2.5, 4.6), .95, chain=30), clock((-14, 8, 10), 1.5, chain=30),
           clock((14.5, 10, -.5), 1.3, chain=30), clock((9.6, -1, -.6), .6, chain=30)]
HERO = clock((60, 0, 4), 2.6, M_GOLD, 30)
for x, y, z, w, k in ((52, 8, -1, 16, 0), (70, 12, 7, 18, 2), (60, 22, 1, 30, 4)):
    cloud(x, y, z, w, k, False, .5)

# the giant alarm clock that ends it
ALARM = empty("alarm", None, (0, 0, -40))
ac = clock((0, 0, 0), 1.8, M_RED); ac[0].parent = ALARM
mesh_obj("button", cone_mesh(.18, .18, .5, 20), (M_STEEL,), ALARM, (0, .3, 2.1))
BELLS = []
for s in (-1, 1):
    g = empty("bellg", ALARM, (s * 1.35, .3, 1.6)); g.rotation_euler = (0, s * .7, 0)
    mesh_obj("bell", lathe_mesh([(1.0, 0), (.92, .12), (.82, .42), (.6, .68), (.3, .82), (0.01, .86)], 40), (M_GOLD,), g, (0, 0, .15))
    mesh_obj("lip", torus_mesh(1.0, .06, 40, 8), (M_GOLD,), g, (0, 0, .15), (math.radians(90), 0, 0))
    mesh_obj("stem", cone_mesh(.09, .09, .6, 10), (M_STEEL,), g, (0, 0, .1))
    BELLS.append((s, g))
    mesh_obj("foot", cone_mesh(.16, .1, 1.0, 14), (M_STEEL,), ALARM, (s * 1.3, .3, -1.95), (0, -s * .6, 0))
HAMMER = empty("hammer", ALARM, (0, .3, 1.95))
mesh_obj("hstem", cone_mesh(.07, .07, 1.0, 10), (M_STEEL,), HAMMER, (0, 0, .5))
mesh_obj("hhead", blob_mesh(.3, .25, .25, sub=3), (M_STEEL,), HAMMER, (0, 0, 1.05))
M_RING = emitter("ring", lin("#ffd45a"), 2.0)
RINGS = [mesh_obj("ring", torus_mesh(1.0, .012, 48, 6, math.pi * .42), (M_RING,)) for _ in range(12)]

# sleepy letters
M_Z = emitter("zed", lin("#d8c0ff"), 1.6)
def letter(ch, size):
    cu = bpy.data.curves.new("z", "FONT"); cu.body = ch; cu.size = size; cu.align_x = "CENTER"; cu.align_y = "CENTER"
    cu.extrude = size * .08; cu.offset = size * .018
    cu.font = bpy.data.fonts.load(FONT + "DejaVuSans-Bold.ttf", check_existing=True)
    cu.materials.append(M_Z)
    o = bpy.data.objects.new("z", cu); link(o); o.rotation_euler = (math.radians(90), 0, 0); return o
ZEDS = [letter("Z" if i % 2 else "z", .55 + i * .14) for i in range(5)]

# ---------------------------------------------------------------- lights and camera
def light(name, kind, color, energy, loc, size=1.0, aim=(0, 0, 3)):
    l = bpy.data.lights.new(name, kind); l.color = color; l.energy = energy
    if kind == "AREA": l.size = size
    if kind == "POINT": l.shadow_soft_size = size
    o = bpy.data.objects.new(name, l); link(o); o.location = loc
    o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o
KEY = light("key", "AREA", (.72, .74, 1.0), 900, (-7, -12, 8), 6)
FILL = light("fill", "AREA", (.62, .45, 1.0), 260, (9, -9, -1), 7)
RIM1 = light("rim1", "AREA", (.66, .72, 1.0), 1500, (7.5, -.6, 6.2), 2, (0, -.6, 2.5))
RIM2 = light("rim2", "AREA", (.8, .5, 1.0), 1100, (-7.5, -.5, 3.0), 2, (0, -.6, 2.5))
FACEL = light("facel", "AREA", (.95, .88, 1.0), 40, (-1.5, -6.5, 3.2), 2.5, (0, -2, 3.6))
SUNL = light("sunl", "AREA", (1.0, .62, .3), 0, (-9, -.5, 8), 3, (0, -.5, 1))
HEROL = light("herol", "AREA", (.9, .86, 1.0), 260, (56, -7, 8), 4, (60, 0, 4))
cam_d = bpy.data.cameras.new("cam"); cam = bpy.data.objects.new("cam", cam_d); link(cam); S.camera = cam
cam_d.sensor_width = 36
def look(pos, tgt, lens, fstop=None, shake=0.0, t=0.0, roll=0.0, focus=None):
    pos, tgt = Vector(pos), Vector(tgt)
    if shake:
        pos += Vector((noise.noise(Vector((t * 23, 1, 0))), 0, noise.noise(Vector((t * 23, 9, 0))))) * shake
        tgt += Vector((noise.noise(Vector((t * 19, 4, 0))), 0, noise.noise(Vector((t * 19, 7, 0))))) * shake * .6
    cam.location = pos
    cam.rotation_euler = ((tgt - pos).to_track_quat("-Z", "Y").to_matrix() @ Matrix.Rotation(roll, 3, "Z")).to_euler()
    cam_d.lens = lens
    cam_d.dof.use_dof = fstop is not None
    if fstop is not None: cam_d.dof.focus_distance = focus or (tgt - pos).length; cam_d.dof.aperture_fstop = fstop

# ---------------------------------------------------------------- acting
def face(lid=0.55, yawn=0.0, gaze=(0, 0), smile=1.0, brow=0.0):
    """lid: 0 wide open .. 1 shut."""
    for (up, dn), iris in zip(LIDS, EYES):
        # the upper shell starts turned back (open) and rolls down over the eye
        up.rotation_euler = (lerp(math.radians(-62), math.radians(66), lid), 0, 0)
        dn.rotation_euler = (lerp(math.radians(60), math.radians(20), smooth(.6, 1, lid)), 0, 0)
        iris.location = (gaze[0] * .07, 0, gaze[1] * .06)
    o = yawn
    MOUTH.scale = (.14 + .2 * o, 1, .02 + .39 * o)
    MOUTH.location = (0, -.27 - .05 * o, -.13 - .24 * o)
    MUZM.scale = (1, 1, 1 + .65 * o); MUZM.location = (0, 0, -.2 * o)
    for sh in SHUT: sh.hide_render = lid < .93
    MOUTH.hide_render = o < .04
    for c in MOUTH.children: c.hide_render = o < .04
    TONGUE.hide_render = o < .2
    SMILE.location = (0, -.31, -.02 + .02 * o)
    for c in SMILE.children: c.hide_render = o > .12
    MUZ.location = (0, -1.3, -.5 + .12 * o)

def big_yawn(k):
    """After face(): k 0..1 drops the jaw as far as it will go."""
    def show(o, h):
        o.hide_render = h
        for c in o.children: show(c, h)
    show(BIG, k < .03)
    BIG.scale = (.8 * k + .02, .8, .78 * k + .02)
    NOSE.location = (0, -.3 - .12 * k, .2)
    for s, g in EYEG: g.location = (s * (.5 + .1 * k), -1.3, .02 + .44 * k); g.scale = (1, 1, 1)
    if k < .03: return
    MOUTH.hide_render = True
    for c in MOUTH.children: c.hide_render = True
    for c in SMILE.children: c.hide_render = True
    MUZ.location = (0, -1.3, -.5 + .66 * k); MUZM.scale = (1, 1, 1 - .32 * k)

def zeds(t, at, on=1.0, spread=1.0):
    for j, z in enumerate(ZEDS):
        u = (t * .32 + j * .2) % 1
        z.hide_render = on <= .01
        z.location = Vector(at) + Vector((u * 2.2 * spread + math.sin(u * 7 + j) * .25, -.4, u * 3.0 * spread))
        s = (.35 + u * .8) * min(1, u * 6) * (1 - smooth(.82, 1, u)) * on
        z.scale = (s, s, s); z.rotation_euler = (math.radians(90), math.sin(t + j) * .25, 0)

def rest_sloth():
    SL.location = (0, 0, 0); SL.rotation_euler = (0, 0, 0)
    BODY.scale = (1, 1, 1); HEAD.location = (0, -1.2, 4.05); HEAD.rotation_euler = (0, 0, 0)
    for s, leg in LEGS: leg.location = (s * 1.15, -.55, .75); leg.rotation_euler = (0, 0, 0)

def swing(pivot_world, pivot_local, ang_y, ang_x=0.0, z_turn=0.0):
    """Turn the whole sloth about one of its own points, held at a place in the world."""
    q = Euler((ang_x, ang_y, z_turn)).to_quaternion()
    SL.rotation_euler = q.to_euler()
    SL.location = Vector(pivot_world) - q @ Vector(pivot_local)

def night(t, sun=0.0):
    set_sky(sun)
    for i, (o, x, sp) in enumerate(CLOUDS): o.location.x = x + sp * t
    for m in CLOUD_M + CLOUD_SOFT:
        m.node_tree.nodes["tint"].inputs["B"].default_value = (lerp(.5, 1.25, sun), lerp(.45, .82, sun), lerp(.75, .72, sun), 1)
    for o, sc, ph in STARS:
        k = sc * (1 + .45 * math.sin(t * 3 + ph * 30)) * max(0, 1 - sun * 1.3); o.scale = (k, k, k); o.hide_render = k <= .001
    M_MOON.node_tree.nodes["alpha"].inputs[1].default_value = 1 - .85 * sun
    M_HALO.node_tree.nodes["alpha"].inputs[1].default_value = 1 - sun
    for o, r in MOTES:
        o.location = (-13 + r[0] * 26 + math.sin(t * .6 + r[3] * 6) * .4, -5 + r[1] * 12, -6 + (r[2] * 18 + t * (.25 + r[3] * .5)) % 18)
        k = (.012 + r[4] * r[4] * .03) * (.7 + .3 * math.sin(t * 2 + r[0] * 9)); o.scale = (k, k, k)
    up = smooth(0, 1, sun)
    SUN_DISC.location = (-9, 75, lerp(-32, -1, up)); SUNHALO.location = (-9, 73, lerp(-32, -1, up))
    SUN_DISC.hide_render = SUNHALO.hide_render = sun <= .001
    SUNL.data.energy = 1700 * sun
    KEY.data.color = (lerp(.72, 1.0, sun), lerp(.74, .82, sun), lerp(1.0, .66, sun)); KEY.data.energy = lerp(900, 1300, sun)
    RIM1.data.color = (lerp(.66, 1.0, sun), lerp(.72, .66, sun), lerp(1.0, .4, sun))
    RIM2.data.color = (lerp(.8, 1.0, sun), .5, lerp(1.0, .55, sun))
    for n_, (g, ph) in enumerate(NOTES): g.rotation_euler = (0, math.sin(t * 1.7 + ph * 6) * .14, 0)

def hide_tree(o, h):
    o.hide_render = h
    for c in o.children: hide_tree(c, h)

def scene_in(f):
    t = f / FPS
    rest_sloth(); night(t); big_yawn(0); HEAD.scale = (1, 1, 1)
    TTL.hide_render = True
    hide_tree(ALARM, True)
    for r in RINGS: r.hide_render = True
    ALARM.location = (0, 0, -60)
    breath = math.sin(t * 2.2) * .03
    MOON.location = (16, 70, 13); HALO.location = (16, 71, 13)
    for k, c in enumerate(HANGING):
        set_time(c, -16 + t * 7 + k * 11); c[0].rotation_euler = (0, math.sin(t * 1.3 + k * 2) * .1, 0)
    hide = False
    if t < 2.3:                                              # the night world: the moon races across the sky
        k = smooth(0, 2.3, t)
        mk = smooth(.15, 2.25, t)
        MOON.location = (lerp(-46, 30, mk), 70, 2 + math.sin(mk * math.pi) * 20); HALO.location = MOON.location + Vector((0, 1, 0))
        hide = True
        look(vl((-7, -44, -4), (1, -35, 2), k), vl((0, 0, 8.5), (0, 0, 5.5), k), 31, None, 0, t, lerp(-.035, 0, k))
        zeds(t, (0, 0, 0), 0)
    elif t < 4.7:                                            # the clock ticks past midnight
        k = smooth(2.3, 4.7, t)
        if t < 3.7:
            m = -13 + (math.floor((t - 2.3) * 5) + smooth(.0, .35, ((t - 2.3) * 5) % 1)) * 13 / 7
        else:
            m = smooth(3.75, 4.6, t) * 167
        set_time(HERO, min(m, 167))
        hit = math.exp(-max(0, t - 3.7) * 7) if t >= 3.7 else 0
        HERO[0].rotation_euler = (0, math.sin(t * 2.2) * .05, 0)
        MOON.location = (lerp(33, 28, k), 70, 15); HALO.location = MOON.location + Vector((0, 1, 0))
        look(vl((56.0, -21.0, 2.0), (59.2, -18.6, 3.4), k) + Vector((0, 2.0 * hit, 0)), vl((60.4, 0, 4.3), (60, 0, 4.1), k), 42, 1.2, hit * .2, t, lerp(.1, -.03, k))
        hide = True
        zeds(t, (0, 0, 0), 0)
    elif t < 6.85:                                           # it swings down, upside down
        u = t - 4.95
        drop = smooth(-.2, .45, u)
        w = max(0, u)
        ang = 1.5 * math.cos(w * 4.3) * math.exp(-w * 1.25)
        z_pivot = lerp(16.5, 6.0, drop)
        swing((0, -.45, z_pivot), (0, -.45, .15), math.pi + ang, 0, 0)
        pose_arms([(-2.0 - ang * .5, -1.0, 5.3), (2.0 - ang * .5, -1.0, 5.3)], .8, -.3)
        for s, leg in LEGS: leg.location = (s * 1.2, -.45, .55)
        face(lerp(1.0, .6, smooth(.9, 1.5, u)), talk(t), (0, 0))
        k = smooth(4.7, 6.85, t)
        MOON.location = (-13, 70, 6); HALO.location = (-13, 71, 6)
        look(vl((-5.5, -21, -3.0), (-2.4, -19.5, -.6), k), vl((0, -.5, 3.9), (0, -.8, 3.4), k), 33, None, .12 * math.exp(-max(0, u - .55) * 6) if u > .55 else 0, t, lerp(.13, .02, k))
        zeds(t, (.6, -1.5, 1.5), 0)
    elif t < 9.85:                                           # close: it whispers, turns its head, and YAWNS
        u = t - 6.85
        ang = .12 * math.sin(u * 2.4 + .4) * math.exp(-u * .8)
        swing((0, -.95, 6.0), (0, -.45, .15), math.pi + ang, 0, 0)
        still = smooth(8.45, 8.7, t)                         # the quiet beat
        inhale = smooth(8.5, 8.92, t) * (1 - smooth(8.95, 9.05, t))
        turn = smooth(8.5, 8.93, t)                          # sloths can turn their heads right round
        big = smooth(8.95, 9.14, t) * (1 - .12 * smooth(9.6, 9.85, t))
        lunge = smooth(8.95, 9.2, t)
        pop = math.sin(clamp((t - 8.95) / .4) * math.pi)
        spread = lunge
        pose_arms([(-2.2 - 1.3 * spread, -1.2, 5.2 - .4 * spread), (2.2 + 1.3 * spread, -1.2, 5.2 - .4 * spread)], .9, -.3)
        for s_, leg in LEGS: leg.location = (s_ * 1.2, -.45, .55)
        HEAD.location = (0, -1.2 + .55 * inhale - 1.2 * lunge, 4.05)
        HEAD.rotation_euler = (.12 * inhale - .1 * lunge, math.pi * turn, 0)
        k_ = 1 + .1 * pop + .05 * big
        HEAD.scale = (k_, k_, k_)
        face(lerp(.5, .97, smooth(8.45, 8.7, t)), talk(t) * (1 - still), (0, 0))
        big_yawn(big)
        HEADW = SL.location + SL.rotation_euler.to_quaternion() @ Vector((0, -1.2, 4.05))
        k = smooth(6.85, 8.5, t)
        MOON.location = (13, 70, -5); HALO.location = (13, 71, -5)
        dist = lerp(15.5, 13.4, k) + 2.4 * inhale + .2 * lunge - .5 * smooth(9.15, 9.85, t)
        jolt = .34 * math.exp(-max(0, t - 9.08) * 3.2) if t >= 9.08 else 0
        look(HEADW + Vector((lerp(1.8, .2, k) * (1 - turn), -dist, lerp(-.9, -.2, k))), HEADW + Vector((0, -1.0, -.28 * big)), 46, 1.8, jolt, t,
             lerp(.09, -.02, k) * (1 - lunge) - .04 * lunge)
        zeds(t, (0, 0, 0), 0)
        if t >= 9.05:                                        # sleepy letters blown out past the lens, clear of the face
            p = smooth(9.05, 9.85, t)
            for j, (z, (dx, dz)) in enumerate(zip(ZEDS, ((-1, .55), (1, .65), (-1.15, -.35), (1.2, -.3), (.75, 1.0)))):
                z.hide_render = False
                r_ = 2.3 + p * 2.6 + .15 * j
                z.location = HEADW + Vector((dx * r_, -2.0 - 2.2 * p, dz * r_ * .55))
                sc = (.45 + 1.1 * p) * (1 - .6 * smooth(.75, 1, p)); z.scale = (sc, sc, sc)
                z.rotation_euler = (math.radians(90), dx * p * .9, 0)
    else:                                                    # title: hanging by its arms under the timetable
        u = t - 9.85
        k = smooth(0, 1.15, u)
        sway = .05 * math.sin(u * 2.6)
        swing((0, -.15, 6.0), (0, -.15, 6.0), sway)
        BODY.scale = (1 + breath, 1 + breath, 1 - breath * .5)
        pose_arms([SL.matrix_basis.inverted() @ Vector(h) if False else h for h in HANG], 1.0)
        HEAD.rotation_euler = (.04, .1 * math.sin(u * 1.8), 0)
        face(.56 - .14 * smooth(.25, .5, u), 0, (0, -.2))
        MOON.location = (9.5, 70, 6); HALO.location = (9.5, 71, 6)
        look(vl((6.4, -25.5, -3.4), (3.4, -24.0, -2.0), k), vl((0, 0, 1.75), (0, 0, 1.7), k), 40, None, .14 * math.exp(-u * 8), t, lerp(-.04, -.012, k))
        zeds(t, (1.4, -1.6, 4.3), smooth(.2, .7, u) * .85)
    hide_tree(SL, hide)
    FACEL.location = cam.location.lerp(Vector((0, -2, 3)), .35) + Vector((-1.5, 0, 1.0))

def scene_out(f):
    t = f / FPS
    rest_sloth()
    set_time(ac, 360)                                      # the alarm goes at six in the morning
    sun = smooth(2.75, 4.3, t)
    night(t, sun); big_yawn(0); HEAD.scale = (1, 1, 1)
    MOON.location = (lerp(12, 30, sun), 70, lerp(10, -6, sun)); HALO.location = MOON.location + Vector((0, 1, 0))
    for k, c in enumerate(HANGING):
        set_time(c, 175 + t * 5 + k * 9); c[0].rotation_euler = (0, math.sin(t * 1.3 + k * 2) * .1, 0)
    set_time(HERO, 180)
    lit = smooth(6.98, 7.45, t)
    TTL.hide_render = lit <= .01; M_TTL.node_tree.nodes["alpha"].inputs[1].default_value = lit
    breath = math.sin(t * 2.0) * .035
    for r in RINGS: r.hide_render = True
    ringing = 1.45 <= t < 3.7
    alarm_at = None
    # the alarm clock: it rises, it rings, it stays low as the sun comes up
    if 1.3 <= t < 4.4:
        rise = smooth(1.3, 1.55, t)
        over = math.sin(clamp((t - 1.3) / .5) * math.pi) * .8
        away = smooth(3.7, 4.4, t)
        punch = smooth(1.5, 1.68, t) * (1 - smooth(2.0, 2.1, t))
        alarm_at = Vector((-6.3 - 5 * away, -3.0 - 3.0 * punch, lerp(-10, .6, rise) + over - 6 * away + 1.7 * punch))
    startled = 2.02 <= t < 2.75
    if startled: alarm_at = None
    hide_tree(ALARM, alarm_at is None)
    if alarm_at is not None:
        jit = math.sin(t * 2 * math.pi * 9.3) if ringing else 0
        ALARM.location = alarm_at + Vector((jit * .09, 0, abs(jit) * .06))
        ALARM.rotation_euler = (0, .12 + jit * .07, 0)
        HAMMER.rotation_euler = (0, math.sin(t * 2 * math.pi * 8.2) * .62 if ringing else 0, 0)
        for s, g in BELLS: g.rotation_euler = (0, s * .7 + jit * .06 * s, 0)
        if ringing and t >= 1.55 and not startled:
            for i, r in enumerate(RINGS):
                s = i % 2 * 2 - 1; ph = ((t - 1.55) * 2.2 + (i // 2) / 6) % 1
                c = alarm_at + Vector((s * 1.6, .1, 2.0))
                rad = .8 + ph * 2.4
                r.hide_render = ph > .85
                r.location = c; r.scale = (rad, 1, rad)
                r.rotation_euler = (0, -(math.pi * .25 if s > 0 else math.pi * .75) + math.pi * .21, 0)
    if t < 1.35:                                             # quiet: fast asleep on its feet, so to speak
        k = smooth(0, 1.35, t)
        swing((0, -.15, 6.0), (0, -.15, 6.0), .035 * math.sin(t * 2.1))
        BODY.scale = (1 + breath, 1 + breath, 1 - breath * .5)
        pose_arms(HANG, 1.0)
        HEAD.location = (0, -1.25, 3.95); HEAD.rotation_euler = (.16, -.16, 0)
        face(1.0, 0)
        look(vl((4.4, -17.0, 2.0), (2.8, -14.5, 2.9), k), vl((0, -.6, 3.45), (0, -.8, 3.7), k), 46, 2.0, 0, t, lerp(.05, .02, k))
        zeds(t, (1.25, -2.0, 3.55), 1.0, .36)
    elif t < 2.02:                                           # RING: the clock leaps at the lens
        k = smooth(1.35, 2.02, t)
        jolt = smooth(1.55, 1.68, t)
        swing((0, -.15, 6.0), (0, -.15, 6.0), math.sin(t * 55) * .06 * jolt + .1 * jolt)
        pose_arms(HANG, 1.0)
        HEAD.location = (0, -1.25, 3.95); HEAD.rotation_euler = (.16, -.16, 0)
        face(1.0 - .75 * smooth(1.8, 1.95, t), 0)
        a_ = Vector((-6.3, -3.0 - 3.0 * smooth(1.5, 1.68, t), 2.3))     # the frame holds still; the clock slams up into it
        look(a_ + Vector((2.6 - 1.2 * k, -lerp(20.0, 15.5, k), .5)), a_ + Vector((.5, 0, .2)), 42, 1.6,
             .3 * math.exp(-max(0, t - 1.62) * 3) if t >= 1.55 else .02, t, -.09 + .03 * math.sin(t * 30) * jolt)
        zeds(t, (1.25, -2.0, 3.55), 1 - smooth(1.45, 1.6, t), .36)
    elif t < 2.75:                                           # it wakes with a jump
        k = smooth(2.02, 2.75, t)
        snap = smooth(2.06, 2.16, t)
        hop = math.sin(clamp((t - 2.06) / .35) * math.pi)
        swing((0, -.15, 6.0), (0, -.15, 6.0), math.sin(t * 50) * .025 * (1 - .6 * k))
        pose_arms(HANG, 1.0)
        SL.location.z += .25 * hop
        HEAD.location = (0, -1.25 - .5 * snap, 3.95 + .2 * snap); HEAD.rotation_euler = (-.06 * snap, -.16 * (1 - snap), 0)
        face(.3 * (1 - snap), .75 * snap, (-.3 * smooth(2.45, 2.65, t), -.2), 0 if snap > .5 else 1)
        e_ = 1 + .32 * snap + .12 * hop
        for s_, g in EYEG: g.scale = (e_, e_, e_); g.location = (s_ * .53, -1.33, .05)
        BODY.scale = (1 + .06 * hop, 1 + .06 * hop, 1 + .05 * hop)
        punch = smooth(2.02, 2.2, t)
        look(vl((1.2, -15.0, 3.3), (.4, -12.0, 3.9), punch), (0, -1.4, 4.05), lerp(46, 50, k), 2.0,
             .24 * math.exp(-max(0, t - 2.1) * 5), t, lerp(-.08, -.02, punch))
        zeds(t, (0, 0, 0), 0)
    elif t < 4.35:                                           # sunrise floods the sky
        k = smooth(2.75, 4.35, t)
        wob = math.sin(t * 30) * .05 * (1 - smooth(3.3, 3.9, t))
        swing((0, -.15, 6.0), (0, -.15, 6.0), wob)
        pose_arms(HANG, 1.0)
        squint = smooth(3.2, 3.9, t)
        HEAD.rotation_euler = (-.04, -.2 * smooth(3.0, 3.6, t), -.18 * smooth(3.0, 3.6, t))
        face(.05 + .65 * squint, .2 * (1 - smooth(3.3, 3.7, t)), (-.8 * (1 - squint), 0))
        look(vl((4.5, -20, -3.6), (1.0, -23, -2.6), k), vl((-1.0, 0, 2.6), (-1.2, 0, 2.6), k), 34, None,
             .05 * (1 - smooth(3.0, 3.7, t)), t, lerp(.035, 0, k))
        zeds(t, (0, 0, 0), 0)
    else:                                                    # a huge yawn, it lets go, curls up and sleeps
        yawn = smooth(4.4, 4.95, t) * (1 - smooth(5.5, 5.85, t))
        fall = smooth(5.55, 6.45, t)
        curl = smooth(5.75, 6.75, t)
        hang = 1 - smooth(5.45, 5.75, t)
        squash = math.sin(clamp((t - 6.4) / .55) * math.pi) * .12
        # rests on the pillow, rolled onto its side
        piv = Vector((0, -.4, 2.4))
        at = Vector((lerp(0, .2, fall), -.4, lerp(2.4, -1.55, fall * fall * (3 - 2 * fall) if fall < 1 else 1) - squash * 2))
        swing(at, piv, .72 * curl + math.sin(fall * math.pi) * -.18, .1 * curl, 0)
        BODY.scale = (1 + breath * curl + squash, 1 + breath * curl + squash, 1 - squash - breath * .4 * curl)
        h0 = [Vector((-2.25 - .5 * yawn * 0, -.15, 6.0)), Vector((2.25, -.15, 6.0))]
        h_float = [Vector((-3.3, -1.0, 4.4)), Vector((3.3, -1.0, 4.4))]
        h_curl = [Vector((-.15, -2.5, 2.35)), Vector((1.05, -2.35, 2.05))]
        hs = []
        for i in range(2):
            h = h0[i].lerp(h_float[i], 1 - hang).lerp(h_curl[i], smooth(6.05, 6.85, t))
            if t < 5.55:                                     # hands stay on the beam while it yawns
                h = SL.matrix_basis.inverted() @ h0[i] if False else h0[i]
            hs.append(h)
        pose_arms(hs, 1.0, -1.2 * curl)
        for s, leg in LEGS:
            leg.location = Vector((s * 1.15, -.55, .75)).lerp(Vector((s * .95, -1.15, 1.05)), curl)
            leg.rotation_euler = (-.5 * curl, 0, 0)
        HEAD.location = vl((0, -1.2, 4.05), (-.15, -1.55, 3.55), curl)
        HEAD.rotation_euler = (-.3 * yawn + .22 * curl, .25 * curl + .06 * math.sin(t * 3) * yawn, 0)
        face(lerp(.7, 1.0, max(smooth(4.4, 4.8, t), curl)) if not 5.6 <= t < 6.0 else lerp(1.0, .78, math.sin((t - 5.6) / .4 * math.pi)), yawn, (0, 0))
        if t < 5.85:                                         # close on the yawn
            k = smooth(4.35, 5.85, t)
            look(vl((-2.6, -13.5, 2.0), (-1.4, -11.0, 2.9), k), vl((0, -.8, 3.6), (0, -1.0, lerp(3.7, at.z + .9, smooth(5.5, 5.7, t))), k), 44, 2.0, 0, t, lerp(-.04, -.01, k))
        elif t < 6.85:                                       # fast asleep on the flashcard pillow
            k = smooth(5.85, 6.85, t)
            look(vl((-3.0, -18.0, .8), (-1.4, -16.5, .2), k), vl((.2, -.5, -1.4), (.2, -.5, -1.9), k), 40, 2.4, 0, t, lerp(-.03, -.01, k))
        elif t < 7.75:                                       # the timetable changes its mind: time to sleep
            k = smooth(6.85, 7.75, t)
            look(vl((-1.4, -22.5, 8.9), (-.5, -21.0, 9.3), k), vl((0, .9, 9.75), (0, .9, 9.85), k), 40, None, 0, t)
        else:                                                # and it sleeps
            k = smooth(7.75, 9.0, t)
            look(vl((-2.2, -23.0, -.4), (-.6, -24.8, -.8), k), vl((.2, -.5, -2.05), (.2, -.5, -2.0), k), 38, 2.8, 0, t, lerp(-.015, 0, k))
        zeds(t, (1.0, -2.4, .6), smooth(6.0, 6.5, t), .9 if t < 7.75 else .8)
    hide_tree(SL, False)
    FACEL.location = cam.location.lerp(Vector((0, -2, 2)), .4) + Vector((-1.5, 0, 1.0))
    FACEL.data.energy = lerp(40, 70, sun)

def render(part_, f, path=None, scale=80, samples=6):
    (scene_in if part_ == "in" else scene_out)(f)
    S.render.resolution_percentage = scale; S.cycles.samples = samples
    S.render.filepath = path or os.path.join(OUT, "%s_%04d.png" % (part_, f))
    bpy.ops.render.render(write_still=True)

def hidden(part_, f):                                    # frames the closed eyelids cover completely
    return part_ == "in" and 4.66 <= f / FPS <= 4.95

if __name__ == "__main__":
    mode = sys.argv[1]
    if mode == "stills":
        import time
        scale = int(os.environ.get("SCALE", "50"))
        for a in sys.argv[2:]:
            p, f = a.split(":"); t0 = time.time()
            render(p, int(f), os.path.join(HERE, "still_%s_%04d.png" % (p, int(f))), scale, 8)
            print("STILL", a, round(time.time() - t0, 1), flush=True)
    else:
        p = sys.argv[2]; a, b = int(sys.argv[3]), int(sys.argv[4])
        step, off = (int(sys.argv[5]), int(sys.argv[6])) if len(sys.argv) > 5 else (1, 0)
        for f in range(a, min(b, LEN[p])):
            if f % step != off or hidden(p, f): continue
            path = os.path.join(OUT, "%s_%04d.png" % (p, f))
            if not os.path.exists(path):
                render(p, f, path + ".tmp.png"); os.replace(path + ".tmp.png", path)
