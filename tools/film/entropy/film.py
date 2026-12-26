"""The Scatterstorm: entrance and defeat films. Original art, built by code, rendered with Cycles.
   python film.py stills 40 200 ...   |   python film.py render 0 434 [step offset]
   The bird is built from the same numbers as BUILD.entropy in boss-3d.js (x, y up, z front), then turned to z up."""
import bpy, bmesh, math, os, random, sys
from mathutils import Vector, Matrix, Euler, Quaternion, noise
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "raw"); TEX = os.path.join(HERE, "tex")
os.makedirs(OUT, exist_ok=True); os.makedirs(TEX, exist_ok=True)
FPS = 24
ENT_F, DEF_F = 256, 178                  # frames of the entrance and of the defeat
ENT = ENT_F / FPS
TOTAL = ENT_F + DEF_F
FONT = "/usr/share/fonts/truetype/dejavu/"
PI, TAU = math.pi, math.tau
def font(name, size): return ImageFont.truetype(FONT + name, size)
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def smooth(a, b, x):
    u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u)
def lerp(a, b, u): return a + (b - a) * u
def vl(a, b, u): return Vector(a).lerp(Vector(b), u)
def lin(hexv): return tuple(((c / 255) / 12.92 if c / 255 <= .04045 else (((c / 255) + .055) / 1.055) ** 2.4) for c in ((hexv >> 16) & 255, (hexv >> 8) & 255, hexv & 255))

# ---------------------------------------------------------------- scene
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
S.render.engine = "CYCLES"
S.cycles.device = "CPU"
S.cycles.use_adaptive_sampling = True
S.cycles.use_denoising = True
S.cycles.max_bounces = 4
S.cycles.transparent_max_bounces = 4
S.cycles.glossy_bounces = 2
S.cycles.diffuse_bounces = 2
S.cycles.caustics_reflective = False
S.cycles.caustics_refractive = False
S.cycles.sample_clamp_indirect = 5.0
S.render.resolution_x, S.render.resolution_y = 1024, 428
S.render.use_persistent_data = True
S.render.image_settings.file_format = "PNG"
S.view_settings.view_transform = "AgX"
S.view_settings.look = "AgX - Medium High Contrast"

# ---------------------------------------------------------------- the sky: a thunderstorm that can clear to evening
world = bpy.data.worlds.new("w"); S.world = world; world.use_nodes = True
world.cycles.sampling_method = "NONE"
nt = world.node_tree; nt.nodes.clear()
def N(kind, **kw):
    n = nt.nodes.new(kind)
    for k, v in kw.items(): setattr(n, k, v)
    return n
tc = N("ShaderNodeTexCoord"); sep = N("ShaderNodeSeparateXYZ"); nt.links.new(tc.outputs["Generated"], sep.inputs[0])
def ramp(stops, src):
    r = N("ShaderNodeValToRGB"); e = r.color_ramp.elements
    while len(e) < len(stops): e.new(0.5)
    for el, (p, c) in zip(e, stops): el.position = p; el.color = (*c, 1)
    nt.links.new(src, r.inputs[0]); return r
zr = N("ShaderNodeMapRange"); zr.inputs["From Min"].default_value = -1; zr.inputs["From Max"].default_value = 1
nt.links.new(sep.outputs["Z"], zr.inputs["Value"])
storm = ramp([(0.3, (0.012, 0.02, 0.045)), (0.5, (0.075, 0.115, 0.2)), (0.62, (0.026, 0.036, 0.085)), (0.9, (0.006, 0.008, 0.025))], zr.outputs[0])
calm = ramp([(0.3, (0.12, 0.05, 0.1)), (0.49, (1.0, 0.42, 0.14)), (0.56, (0.55, 0.19, 0.25)), (0.66, (0.09, 0.11, 0.33)), (0.9, (0.012, 0.025, 0.1))], zr.outputs[0])
def mix(a, b, fac, mode="MIX"):
    m = N("ShaderNodeMix", data_type="RGBA", blend_type=mode)
    for sock, v in ((m.inputs["A"], a), (m.inputs["B"], b)):
        if isinstance(v, tuple): sock.default_value = (*v, 1)
        else: nt.links.new(v, sock)
    if isinstance(fac, float): m.inputs["Factor"].default_value = fac
    else: nt.links.new(fac, m.inputs["Factor"])
    return m.outputs["Result"]
def clouds(scale, stretch, lo, hi, seed):
    mp = N("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1, 1, stretch); mp.inputs["Location"].default_value = (seed, 0, 0)
    nt.links.new(tc.outputs["Generated"], mp.inputs["Vector"])
    nz = N("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = scale; nz.inputs["Detail"].default_value = 8; nz.inputs["Roughness"].default_value = .62; nz.inputs["Distortion"].default_value = .7
    nt.links.new(mp.outputs[0], nz.inputs["Vector"])
    mr = N("ShaderNodeMapRange", interpolation_type="SMOOTHSTEP"); mr.inputs["From Min"].default_value = lo; mr.inputs["From Max"].default_value = hi
    nt.links.new(nz.outputs["Fac"], mr.inputs["Value"]); return mr.outputs[0], mp
c1, MAP_A = clouds(2.3, 3.0, .46, .72, 1.3)
c2, MAP_B = clouds(4.6, 3.2, .42, .74, 7.7)
st1 = mix(storm.outputs[0], (0.14, 0.18, 0.3), c1)
st2 = mix(st1, (0.004, 0.006, 0.018), c2)
ev = mix(calm.outputs[0], (1.0, 0.55, 0.42), c2)
CALM = N("ShaderNodeValue"); FLASH = N("ShaderNodeValue")
skyc = mix(st2, ev, CALM.outputs[0])
fm = N("ShaderNodeMath", operation="MULTIPLY"); nt.links.new(FLASH.outputs[0], fm.inputs[0])
ad = N("ShaderNodeMath", operation="ADD"); ad.inputs[1].default_value = .12; nt.links.new(c1, ad.inputs[0]); nt.links.new(ad.outputs[0], fm.inputs[1])
fc = N("ShaderNodeMix", data_type="RGBA", blend_type="ADD"); fc.clamp_factor = False
nt.links.new(skyc, fc.inputs["A"]); fc.inputs["B"].default_value = (0.42, 0.52, 0.9, 1); nt.links.new(fm.outputs[0], fc.inputs["Factor"])
bg = N("ShaderNodeBackground"); wo = N("ShaderNodeOutputWorld")
DARK = N("ShaderNodeValue"); DARK.outputs[0].default_value = 1; nt.links.new(DARK.outputs[0], bg.inputs["Strength"])
nt.links.new(fc.outputs["Result"], bg.inputs["Color"]); nt.links.new(bg.outputs[0], wo.inputs[0])

# ---------------------------------------------------------------- materials
MATS = {}
def mat(name, color, rough=0.45, emit=None, estr=0.0, coat=0.0, metal=0.0, image=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; p = t.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*color, 1); p.inputs["Roughness"].default_value = rough
    p.inputs["Coat Weight"].default_value = coat; p.inputs["Metallic"].default_value = metal
    if emit or estr:
        p.inputs["Emission Color"].default_value = (*(emit or color), 1); p.inputs["Emission Strength"].default_value = estr
    if image:
        tx = t.nodes.new("ShaderNodeTexImage"); tx.image = image
        t.links.new(tx.outputs["Color"], p.inputs["Base Color"]); t.links.new(tx.outputs["Color"], p.inputs["Emission Color"])
        p.inputs["Emission Strength"].default_value = estr
    return m
def hm(hexv, rough=.45, estr=0.0, **kw):
    key = (hexv, rough, estr, tuple(sorted(kw.items())))
    if key not in MATS: MATS[key] = mat("c%06x" % hexv, lin(hexv), rough, estr=estr, **kw)
    return MATS[key]

FOGS = []
def fogged(m, near=22, far=135):
    """Fade a far material into the air (cheap: no volume)."""
    t = m.node_tree; p = t.nodes["Principled BSDF"]; out = t.nodes["Material Output"]
    g = t.nodes.new("ShaderNodeNewGeometry"); ln = t.nodes.new("ShaderNodeVectorMath"); ln.operation = "LENGTH"
    t.links.new(g.outputs["Position"], ln.inputs[0])
    mr = t.nodes.new("ShaderNodeMapRange"); mr.interpolation_type = "SMOOTHSTEP"
    mr.inputs["From Min"].default_value = near; mr.inputs["From Max"].default_value = far; mr.inputs["To Max"].default_value = .93
    t.links.new(ln.outputs["Value"], mr.inputs["Value"])
    em = t.nodes.new("ShaderNodeEmission"); ms = t.nodes.new("ShaderNodeMixShader")
    t.links.new(mr.outputs[0], ms.inputs[0]); t.links.new(p.outputs[0], ms.inputs[1]); t.links.new(em.outputs[0], ms.inputs[2]); t.links.new(ms.outputs[0], out.inputs[0])
    FOGS.append(em); return m

# ---------------------------------------------------------------- textures: pages of notes, binder labels
def page_tex(path, seed, tint=(236, 240, 252), mark=None, mc=(42, 98, 216)):
    r = random.Random(seed); w, h = 256, 336
    im = Image.new("RGB", (w, h), tint); d = ImageDraw.Draw(im)
    hl = [(255, 240, 74), (255, 92, 168), (92, 255, 138), (74, 216, 255)]
    for k in range(3):
        y = 50 + r.randrange(9) * 30; x = 46 + r.randrange(50)
        d.rectangle([x, y - 16, x + 60 + r.randrange(110), y + 2], fill=hl[r.randrange(4)])
    for y in range(52, h - 6, 30): d.line([(6, y), (w - 6, y)], fill=(130, 160, 220), width=2)
    d.line([(38, 4), (38, h - 4)], fill=(224, 92, 110), width=3)
    for y in range(48, h - 14, 30):
        x = 48; end = r.randrange(120, 240)
        while x < end:                                     # words as little scribbles
            wl = r.randrange(14, 40)
            d.line([(x + i, y - 8 + r.uniform(-4, 4)) for i in range(0, wl, 4)], fill=(30, 44, 96), width=3)
            x += wl + 10
    if mark: d.text((150, 6), mark, font=font("DejaVuSans-Bold.ttf", 60), fill=mc)
    d.rectangle([0, 0, w - 1, h - 1], outline=(150, 164, 204), width=4)
    im.save(path); return bpy.data.images.load(path)
PAGE_MATS = [mat("pg%d" % i, (1, 1, 1), .7, image=page_tex(os.path.join(TEX, "p%d.png" % i), *a), estr=.16) for i, a in enumerate(
    ((3,), (9, (226, 236, 255)), (17, (255, 245, 214)), (23, (236, 240, 252), "B+"), (31, (236, 240, 252), "?", (214, 40, 80))))]

# ---------------------------------------------------------------- mesh helpers (three.js style, y up)
def bm_mesh(bm):
    bm.verts.ensure_lookup_table(); bm.verts.index_update()
    v = [x.co.copy() for x in bm.verts]; f = [[x.index for x in fc.verts] for fc in bm.faces]; bm.free(); return v, f
def g_rock(r, amp=.2, seed=0, sub=2):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    for v in bm.verts: v.co *= 1.0 + amp * 1.6 * noise.noise(v.co * (2 / r) + Vector((seed * 3.1, seed, -seed)))
    return bm_mesh(bm)
def g_cyl(top, bot, h, s=12):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=s, radius1=bot, radius2=top, depth=h)
    bmesh.ops.rotate(bm, verts=bm.verts, matrix=Matrix.Rotation(-PI / 2, 3, "X")); return bm_mesh(bm)
def g_cone(r, h, s=12): return g_cyl(0.0, r, h, s)
def g_sph(r, a=20, b=12):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=a, v_segments=b, radius=r); return bm_mesh(bm)
def g_box(w, h, d, bev=0.0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co.x *= w; v.co.y *= h; v.co.z *= d
    if bev: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bev, segments=2, affect="EDGES", profile=0.5)
    return bm_mesh(bm)
def g_torus(R, r, a=6, b=14):
    v, f = [], []
    for i in range(b):
        u = i / b * TAU
        for j in range(a):
            w = j / a * TAU
            v.append(Vector(((R + r * math.cos(w)) * math.cos(u), (R + r * math.cos(w)) * math.sin(u), r * math.sin(w))))
    for i in range(b):
        for j in range(a):
            p = lambda ii, jj: (ii % b) * a + jj % a
            f.append([p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)])
    return v, f
def g_tube(pts, rad, seg=14, sides=6):
    P = [Vector(p) for p in pts]; n = len(P) - 1; path = []
    for i in range(seg + 1):
        u = i / seg * n; k = min(n - 1, int(u)); s = u - k
        p0, p1, p2, p3 = P[max(0, k - 1)], P[k], P[k + 1], P[min(n, k + 2)]
        path.append(0.5 * ((2 * p1) + (-p0 + p2) * s + (2 * p0 - 5 * p1 + 4 * p2 - p3) * s * s + (-p0 + 3 * p1 - 3 * p2 + p3) * s ** 3))
    v, f = [], []
    for i, p in enumerate(path):
        d = (path[min(seg, i + 1)] - path[max(0, i - 1)]).normalized(); a = d.orthogonal().normalized() if i == 0 else (a - d * a.dot(d)).normalized(); b = d.cross(a)
        r = lerp(rad[0], rad[1], i / seg)
        v += [p + (a * math.cos(j / sides * TAU) + b * math.sin(j / sides * TAU)) * r for j in range(sides)]
    for i in range(seg):
        for j in range(sides):
            q = lambda ii, jj: ii * sides + jj % sides
            f.append([q(i, j), q(i, j + 1), q(i + 1, j + 1), q(i + 1, j)])
    f.append(list(range(sides))[::-1]); f.append([seg * sides + j for j in range(sides)])
    return v, f

UP = Matrix.Rotation(PI / 2, 4, "X")          # y-up (site) to z-up (film)
UPI = UP.inverted()
def B(v): return UP @ Vector(v)
def make(name, parts, parent=None, at=(0, 0, 0), convert=True):
    """parts: (geometry, material, position, rotation, scale, direction)"""
    V, F, MI, ml = [], [], [], []
    for p in parts:
        geo, m = p[0], p[1]
        pos = p[2] if len(p) > 2 else (0, 0, 0); rot = p[3] if len(p) > 3 and p[3] else (0, 0, 0)
        sc = p[4] if len(p) > 4 and p[4] else (1, 1, 1)
        q = Vector((0, 1, 0)).rotation_difference(Vector(p[5])) if len(p) > 5 else Euler(rot, "ZYX")
        M = Matrix.LocRotScale(Vector(pos), q, Vector(sc))
        if convert: M = UP @ M
        if m not in ml: ml.append(m)
        o = len(V); V += [M @ v for v in geo[0]]
        F += [[i + o for i in f] for f in geo[1]]; MI += [ml.index(m)] * len(geo[1])
    me = bpy.data.meshes.new(name); me.from_pydata(V, [], F)
    for m in ml: me.materials.append(m)
    me.polygons.foreach_set("material_index", MI); me.update()
    ob = bpy.data.objects.new(name, me); S.collection.objects.link(ob)
    if parent: ob.parent = parent
    ob.location = B(at) if convert else Vector(at)
    return ob
def empty(name, parent=None, at=(0, 0, 0)):
    o = bpy.data.objects.new(name, None); S.collection.objects.link(o)
    if parent: o.parent = parent
    o.location = B(at); return o
def inst(me, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    o = bpy.data.objects.new("i", me); S.collection.objects.link(o); o.location = loc; o.rotation_euler = rot; o.scale = scale; return o

def sheet_mesh(w, h, m, curl=.12, nx=4, nz=1, name="pg"):
    """A page standing in x-z, facing -y."""
    V, F, UV = [], [], []
    for j in range(nz + 1):
        for i in range(nx + 1):
            u, v = i / nx, j / nz
            V.append(((u - .5) * w, -curl * math.sin(u * PI) * w, (v - .5) * h)); UV.append((u, v))
    for j in range(nz):
        for i in range(nx):
            a = j * (nx + 1) + i; F.append([a, a + 1, a + nx + 2, a + nx + 1])
    me = bpy.data.meshes.new(name); me.from_pydata(V, [], F)
    uvl = me.uv_layers.new()
    for poly in me.polygons:
        for li in poly.loop_indices: uvl.data[li].uv = UV[me.loops[li].vertex_index]
    me.materials.append(m); me.update(); return me

# ---------------------------------------------------------------- the bird (same numbers as the site)
BL, DB, PAPER, GD, HL = 0x4a58a0, 0x1c2250, 0xdfe6ff, 0xffc648, [0xfff04a, 0xff5ca8, 0x5cff8a, 0x4ad8ff, 0xffa43a]
m_bl = hm(0x44529c, .38, .035, coat=.5); m_db = hm(0x262e66, .4, .03, coat=.4); m_hd = hm(0x55639f, .4, .04, coat=.4)
m_pa = hm(PAPER, .75, .06); m_gd = hm(GD, .28, .12, metal=.75); m_gd2 = hm(0xc08a20, .3, .08, metal=.75)
m_hl = [hm(c, .25, .5, coat=.6) for c in HL]; m_hle = [hm(c, .3, 4.0) for c in HL]
m_cap = hm(0x2a3060, .25, 0, coat=.6); m_dark = hm(0x080c22, .5)
m_red = hm(0xd83a5a, .55, .05); m_cream = hm(0xfff4dc, .7, .08); m_steel = hm(0xd8dce8, .2, 0, metal=1.0)
m_eye = mat("eye", (1, .95, .7), .3, emit=lin(0xfff09a), estr=7)
m_pup = hm(0x0a0c1c, .15)

BIRD = empty("bird")
bp = [(g_rock(1.55, .08, 5, 3), m_bl, (0, -.45, 0), None, (1.08, 1.38, .88)),
      (g_rock(1.0, .06, 9, 3), m_pa, (0, -.65, .9), None, (.95, 1.35, .55)),
      (g_cyl(.62, .95, 1.5, 7), m_bl, (0, 1.45, .35), (.2, 0, 0))]
for i in range(9):
    bp.append((g_cone(.22, 1.0, 4), m_pa if i % 2 else m_bl, (math.sin(i * .7 - 2.8) * .8, 1.05 - abs(i - 4) * .06, .9 + math.cos(i * .7 - 2.8) * .25), (PI - .35, 0, (i - 4) * .12)))
for s in (-1, 1):
    bp.append((g_tube([(s * .65, -1.9, .2), (s * .95, -2.6, .55), (s * .8, -3.05, 1.0)], (.24, .14), 12, 6), m_gd))
    for k in (-1, 0, 1):
        bp.append((g_tube([(s * .8, -3.05, 1.0), (s * .8 + k * .32, -3.4, 1.45), (s * .8 + k * .42, -3.85, 1.35)], (.13, .015), 10, 5), m_gd))
body = make("body", bp, BIRD)
bk = [(g_box(2.5, .95, .3, .06), m_red, (0, -3.45, 1.05), (.3, 0, -.08)), (g_box(2.3, .1, .34), m_cream, (0, -3.0, 1.18), (.3, 0, -.08))]
for i in range(-5, 6): bk.append((g_torus(.1, .028), m_steel, (i * .2, -2.95 - i * .016, 1.2), (0, PI / 2, 0)))
book = make("book", bk, BIRD)

HEAD = empty("head", BIRD, (0, 2.6, .8))
hp = [(g_rock(1.15, .06, 4, 3), m_hd, (0, 0, 0), None, (1.08, 1, .95))]
for s in (-1, 1):
    hp += [(g_sph(.46), m_dark, (s * .52, .16, .84), None, (1, 1, .5)),
           (g_box(1.0, .2, .3, .05), m_db, (s * .55, .66, 1.02), (0, s * .15, s * .42)),
           (g_cone(.3, 1.1, 4), m_pa, (s * 1.05, -.2, .1), (0, 0, -s * 1.9))]
make("headm", hp, HEAD)
CREST = []
for i in range(7):
    a = (i - 3) * .3; up = Vector((math.sin(a), math.cos(a), 0)) * (1.25 + (3 - abs(i - 3)) * .14)
    o = make("crest", [(g_box(.5, .92, .09, .04), m_hl[i % 5])], HEAD, (up.x, up.y, -.1 - abs(i - 3) * .09))
    CREST.append((o, a))
EYES, PUPS = [], []
for s in (-1, 1):
    eg = empty("eyeg", HEAD, (s * .52, .16, 1.08))
    make("eyeb", [(g_sph(.28), m_eye, (0, 0, 0), None, (1, 1, .7))], eg)
    PUPS.append((make("pup", [(g_sph(.12, 14, 10), m_pup)], eg, (0, 0, .22)), s))
    EYES.append(eg)
make("beak", [(g_cone(.5, 1.55, 4), m_gd, (0, -.38, 1.55), (PI / 2 + .42, 0, 0), (1.25, 1, .66)), (g_sph(.09, 8, 6), m_pup, (0, -.12, 1.34))], HEAD)
LOWBEAK = make("lowbeak", [(g_cone(.32, 1.0, 4), m_gd2, (0, -.12, .35), (PI / 2 + .25, PI / 4, 0), (1.2, 1, .45))], HEAD, (0, -.42, .9))

WINGS, FEATHERS = [], []
for s in (-1, 1):
    wing = empty("wing", BIRD, (s * 1.25, .75, -.25))
    hard = [(g_tube([(0, 0, 0), (s * 1.3, 1.0, .1), (s * 2.7, 1.55, .15)], (.36, .16), 18, 8), m_bl)]
    for i in range(12):
        k = i / 11; ang = 1.0 - k * 2.45; ln = 4.3 - k * 1.9
        root = (s * (2.5 - k * 2.4), 1.45 - k * 1.6, -.05 - i * .03)
        o = bpy.data.objects.new("feather", sheet_mesh(.72, ln, PAGE_MATS[i % 3], .08)); S.collection.objects.link(o); o.parent = wing
        pos = B((root[0] + s * math.cos(ang) * ln * .46, root[1] + math.sin(ang) * ln * .46, root[2]))
        o.matrix_basis = Matrix.Translation(pos) @ Matrix.Rotation(-(s * ang - s * PI / 2), 4, "Y")
        FEATHERS.append((o, o.matrix_basis.copy(), i, s))
    for i in range(5):
        a2 = 1.32 - i * .25; fr = Vector((s * (2.5 - i * .1), 1.5 - i * .08, .18 - i * .04)); l = 3.1 - i * .12; d = Vector((s * math.cos(a2), math.sin(a2), 0))
        hard += [(g_cyl(.19, .19, l * .72, 8), m_hl[i], fr + d * l * .36, None, None, d),
                 (g_cyl(.21, .21, l * .2, 8), m_cap, fr + d * l * .8, None, None, d),
                 (g_cyl(.05, .14, l * .11, 6), m_hle[i], fr + d * l * .955, None, None, d)]
    make("wingm", hard, wing)
    WINGS.append((wing, s))
TAIL = empty("tail", BIRD, (0, -1.6, -.9))
tp = []
for i in range(-2, 3):
    a3 = -PI / 2 + i * .34; d = Vector((math.cos(a3), math.sin(a3), -.25)).normalized()
    tp += [(g_cyl(.2, .2, 2.2, 8), m_hl[(i + 2) % 5], d * 1.5, None, None, d), (g_cyl(.22, .22, .7, 8), m_cap, d * .55, None, None, d),
           (g_cyl(.05, .15, .34, 6), m_hle[(i + 2) % 5], d * 2.75, None, None, d)]
make("tailm", tp, TAIL)

bpy.context.view_layer.update()
BIRD_OBJS = []
def walk(o):
    BIRD_OBJS.append(o)
    for c in o.children: walk(c)
walk(BIRD)
m_sil = mat("sil", (0.0, 0.0, 0.002), 1.0, emit=(0.002, 0.003, 0.012), estr=1.0)
m_sil.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = 0.0
ORIG = {o.name: list(o.data.materials) for o in BIRD_OBJS if o.type == "MESH"}
def silhouette(on):
    for o in BIRD_OBJS:
        if o.type != "MESH": continue
        for i, m in enumerate(ORIG[o.name]):
            want = m_sil if on else m
            if o.data.materials[i] != want: o.data.materials[i] = want

# ---------------------------------------------------------------- the city of bookshelves
rc = random.Random(4)
def fm_(hexv, estr=.02, rough=.6): return fogged(mat("city%06x" % hexv, lin(hexv), rough, estr=estr))
CW = [fm_(0x4a3426), fm_(0x3a2a3a), fm_(0x2c3148)]
CB = [fm_(c, .05) for c in (0xc0485a, 0x3f7fc0, 0x4ba070, 0xd0a04a, 0x7a5ab0, 0xc8c0b0)]
CLIT = fogged(mat("citylit", (1, .6, .2), .5, emit=(1.0, .55, .18), estr=4.0), 40, 170)
def tower_mesh(seed, wdt=5.0, hgt=30.0, levels=17):
    r = random.Random(seed); parts = []
    parts.append((g_box(wdt - .5, wdt - .5, hgt), CW[seed % 3], (0, 0, -hgt / 2)))
    step = 1.75
    for l in range(levels):
        z = -l * step
        parts.append((g_box(wdt + .15, wdt + .15, .16), CW[seed % 3], (0, 0, z)))
        for face in range(4):
            rot = Matrix.Rotation(face * PI / 2, 4, "Z")
            x = -wdt / 2 + .25
            while x < wdt / 2 - .3:
                bw = r.uniform(.18, .46); bh = r.uniform(.85, 1.45)
                if r.random() > .08:
                    lit = r.random() < .012
                    pos = rot @ Vector((x + bw / 2, -wdt / 2 + .17, z - step + .1 + bh / 2))
                    parts.append((g_box(bw * .92, .36, bh), CLIT if lit else CB[r.randrange(6)], tuple(pos), (0, 0, face * PI / 2)))
                x += bw
    for sx in (-1, 1):
        for sy in (-1, 1): parts.append((g_box(.28, .28, hgt), CW[seed % 3], (sx * wdt / 2, sy * wdt / 2, -hgt / 2)))
    parts.append((g_box(wdt + .6, wdt + .6, .35), CW[(seed + 1) % 3], (0, 0, .15)))
    ob = make("towerm%d" % seed, parts, convert=False)
    me = ob.data; bpy.data.objects.remove(ob); return me
towers = [tower_mesh(i, 5.0, 30.0) for i in range(4)]
roof_me = []
for k, col in enumerate((0x6a3a5a, 0x2f5a7a, 0x7a5a30)):
    ob = make("roof%d" % k, [(g_cone(4.0, 3.2, 4), fm_(col, .02), (0, 1.9, 0), (0, PI / 4, 0))]); roof_me.append(ob.data); bpy.data.objects.remove(ob)
lamp_ob = make("citylamp", [(g_sph(.35, 10, 8), CLIT)]); lamp_me = lamp_ob.data; bpy.data.objects.remove(lamp_ob)
for gx in range(-9, 10):
    for gy in range(-4, 14):
        x = gx * 9.5 + rc.uniform(-2.2, 2.2); y = gy * 9.5 + rc.uniform(-2.2, 2.2)
        d = math.hypot(x, y)
        if d < 13 or d > 125: continue
        front = y < -4
        top = rc.uniform(-20, -9) if (front or d < 30) else rc.uniform(-17, -3)
        if d > 60 and rc.random() < .18 and not front: top = rc.uniform(-3, 9)
        sc = rc.uniform(.8, 1.2); rz = rc.randrange(4) * PI / 2 + rc.uniform(-.2, .2)
        inst(towers[rc.randrange(4)], (x, y, top), (0, 0, rz), (sc, sc, 1))
        if rc.random() < .42: inst(roof_me[rc.randrange(3)], (x, y, top + .3), (0, 0, rz), (sc, sc, sc))
        elif rc.random() < .5: inst(lamp_me, (x + 2.2, y - 2.2, top + 1.0))
# cloud floor under the city
floor_m = fogged(mat("cloudfloor", (0.02, 0.03, 0.07), 1.0, emit=(0.012, 0.02, 0.05), estr=1.0), 20, 130)
make("floor", [(g_box(600, 600, .5), floor_m, (0, 0, -38))], convert=False)
# our tower and the reading deck on top of it
center = inst(tower_mesh(8, 7.0, 36.0, 19), (0, .6, -.55), (0, 0, 0))
m_deck = hm(0x6a4630, .5, .012, coat=.3); m_deck2 = hm(0x553826, .5, .012); m_brass = hm(0xc89a48, .3, .06, metal=.9)
deck = []
for i in range(18):
    x = -5.6 + i * .66
    deck.append((g_box(.62, 9.0, .3, .03), m_deck if i % 2 else m_deck2, (x, .2, -.17)))
for sx in (-5.9, 5.9):
    for k in range(7): deck.append((g_cyl(.08, .08, 1.1, 8), m_brass, (sx, -4.0 + k * 1.4, .55), (PI / 2, 0, 0)))
    deck.append((g_box(.14, 8.8, .12), m_brass, (sx, .2, 1.12)))
for k in range(9): deck.append((g_cyl(.08, .08, 1.1, 8), m_brass, (-5.6 + k * 1.4, 4.6, .55), (PI / 2, 0, 0)))
deck.append((g_box(11.8, .14, .12), m_brass, (0, 4.6, 1.12)))
make("deck", deck, convert=False)
# the desk
DTOP = 1.25
m_wood = hm(0x8a5a34, .35, .012, coat=.5); m_leather = hm(0x1f4f48, .55, .02)
desk = [(g_box(8.0, 2.9, .2, .05), m_wood, (0, 0, DTOP - .1)), (g_box(5.4, 2.2, .02), m_leather, (0, -.05, DTOP + .005))]
for sx in (-3.7, 3.7):
    for sy in (-1.15, 1.15): desk.append((g_box(.24, .24, DTOP - .2), m_wood, (sx, sy, (DTOP - .2) / 2)))
desk.append((g_box(7.6, .12, .4), m_wood, (0, 1.1, DTOP - .4)))
make("desk", desk, convert=False)
# lamp
m_shade = hm(0x2a7a5a, .3, .08, coat=.8); m_bulb = mat("bulb", (1, .7, .35), .5, emit=(1.0, .62, .25), estr=14)
make("lamp", [(g_cyl(.42, .5, .1, 24), m_brass, (0, .05, 0), (0, 0, 0)), (g_tube([(0, .1, 0), (-.15, 1.0, 0), (.2, 1.75, 0), (.75, 1.85, 0)], (.06, .05), 20, 8), m_brass),
              (g_cone(.55, .6, 24), m_shade, (.95, 1.68, 0), (0, 0, .5)), (g_sph(.17, 12, 8), m_bulb, (1.06, 1.45, 0))], at=(0, 0, 0)).location = (-3.45, .55, DTOP)
# book stack and a pen mug
stack = []
for k, (c, w_) in enumerate(((0x8a2a4a, 1.35), (0x2a5a9a, 1.2), (0xc08a30, 1.05))):
    stack += [(g_box(w_, .9, .24, .03), hm(c, .5, .02), (0, 0, .13 + k * .26), (0, 0, k * .17 - .1)), (g_box(w_ - .08, .92, .15), m_cream, (.04, 0, .13 + k * .26), (0, 0, k * .17 - .1))]
make("stack", stack, convert=False).location = (-3.1, -.75, DTOP)
MUG = Vector((3.35, -.25, DTOP))
mug = [(g_torus(.33, .05, 6, 24), m_red, (0, .72, 0), (PI / 2, 0, 0)), (g_torus(.2, .05, 6, 16), m_red, (.36, .36, 0))]
for i in range(14):
    a = i / 14 * TAU; mug.append((g_box(.16, .72, .06), m_red, (math.cos(a) * .32, .36, math.sin(a) * .32), (0, -a + PI / 2, 0)))
make("mug", mug).location = MUG

# open notebook the first page lifts from
nb = [(g_box(1.85, 1.35, .06, .02), m_red, (0, 0, .03))]
make("nbcover", nb, convert=False).location = (.1, -.45, DTOP)
for sx in (-1, 1):
    o = inst(sheet_mesh(.86, 1.24, PAGE_MATS[0 if sx < 0 else 1], 0), (.1 + sx * .44, -.45, DTOP + .075), (-PI / 2, 0, 0))
# the page that lifts
LIFT = inst(sheet_mesh(.86, 1.2, PAGE_MATS[2], 0, 10, 10, "lift"))
lift_base = [v.co.copy() for v in LIFT.data.vertices]

# ---------------------------------------------------------------- binders (the defeat)
def label_tex(path, word, col):
    im = Image.new("RGB", (256, 128), (246, 240, 222)); d = ImageDraw.Draw(im)
    d.rectangle([0, 0, 255, 22], fill=col)
    f = font("DejaVuSans-Bold.ttf", 46)
    if f.getlength(word) > 236: f = font("DejaVuSans-Bold.ttf", int(46 * 236 / f.getlength(word)))
    d.text(((256 - f.getlength(word)) / 2, 48), word, font=f, fill=(26, 34, 70))
    im.save(path); return bpy.data.images.load(path)
BIND = []
BX = [-1.9, -.95, 0.0, .95, 1.9]
for i, (word, col) in enumerate((("CELLS", 0x2a9a68), ("FORCES", 0x2a6ac8), ("ALGEBRA", 0xc83a6a), ("ACIDS", 0xd89020), ("POEMS", 0x7a4ac0))):
    m = hm(col, .35, .03, coat=.6); root = bpy.data.objects.new("bind%d" % i, None); S.collection.objects.link(root); root.location = (BX[i], .25, DTOP)
    covers = []
    for sx in (-1, 1):
        covers.append(make("cov", [(g_box(.09, 1.5, 2.1, .03), m, (0, 0, 1.05))], root, (0, 0, 0), False)); covers[-1].location = (sx * .33, 0, 0)
    spine = make("spine", [(g_box(.74, .1, 2.1, .03), m, (0, 0, 1.05)), (g_torus(.11, .03, 6, 18), m_brass, (0, -.07, .42), (PI / 2, 0, 0))], root, (0, 0, 0), False)
    spine.location = (0, -.75, 0)
    lm = mat("lab%d" % i, (1, 1, 1), .7, image=label_tex(os.path.join(TEX, "l%d.png" % i), word, ((col >> 16) & 255, (col >> 8) & 255, col & 255)), estr=.22)
    lab = inst(sheet_mesh(.62, .34, lm, 0), (0, -.81, 1.5)); lab.parent = root
    fill = make("fill", [(g_box(.54, 1.34, 1.0), m_cream, (0, 0, .5))], root, (0, 0, 0), False); fill.location = (0, 0, .04)
    BIND.append((root, covers, fill, spine, lab))
def all_of(o):
    yield o
    for c in o.children: yield from all_of(c)

# ---------------------------------------------------------------- flying things
rv = random.Random(12)
page_me = [sheet_mesh(.72, .95, PAGE_MATS[i], .14 if i % 2 else -.11) for i in range(5)]
VORT = []
for i in range(340):
    o = inst(page_me[i % 5]); VORT.append((o, [rv.random() for _ in range(8)]))
hl_me = []
for k in range(5):
    ob = make("hlp%d" % k, [(g_cyl(.11, .11, .8, 8), m_hl[k]), (g_cyl(.125, .125, .24, 8), m_cap, (0, .46, 0)), (g_cyl(.03, .09, .14, 6), m_hle[k], (0, -.47, 0))])
    hl_me.append(ob.data); bpy.data.objects.remove(ob)
PENS = [(inst(hl_me[i % 5]), [rv.random() for _ in range(8)]) for i in range(36)]
# rain
m_rain = mat("rain", (.3, .4, .6), .5, emit=(.35, .5, .85), estr=.4)
ob = make("rainm", [(g_box(.009, .009, .42), m_rain)], convert=False); rain_me = ob.data; bpy.data.objects.remove(ob)
RAIN = [(inst(rain_me), [rv.random() for _ in range(4)]) for i in range(800)]
# lightning bolts
m_bolt = mat("bolt", (1, .97, .8), .5, emit=(.75, .82, 1.0), estr=30)
def bolt(seed, x, y, top, bot):
    r = random.Random(seed); pts = [Vector((x + (r.uniform(-2.2, 2.2) if 0 < i else 0), y, lerp(top, bot, i / 11))) for i in range(12)]
    parts = []
    def seg(a, b, w):
        d = b - a; parts.append((g_cyl(w, w, d.length, 4), m_bolt, (a + b) / 2, None, None, d))
    for i in range(11): seg(pts[i], pts[i + 1], .14)
    for j in (3, 6):
        p = pts[j]
        for k in range(3):
            q = p + Vector((r.uniform(.5, 2.4) * (1 if j == 3 else -1), 0, -r.uniform(1, 2.6))); seg(p, q, .07); p = q
    return make("bolt%d" % seed, parts, convert=False)
BOLTS = [bolt(1, -30, 62, 38, -10), bolt(2, 25, 55, 36, -12), bolt(3, 6, 80, 45, -8), bolt(4, -52, 40, 34, -14)]
# the golden beam of the last blow, and sparks
m_gold = mat("beam", (1, .75, .25), .4, emit=(1.0, .62, .14), estr=8)
beam = make("beam", [(g_cyl(.09, .26, 1.0, 10), m_gold)], convert=False)
ob = make("sparkm", [(g_cone(.07, .5, 4), m_gold)], convert=False); spark_me = ob.data; bpy.data.objects.remove(ob)
SPARKS = [(inst(spark_me), [rv.random() for _ in range(6)]) for i in range(90)]
# the evening sun, and dizzy stars
sun_m = mat("sundisc", (1, .6, .2), .5, emit=(1.0, .5, .16), estr=5)
SUN_DISC = make("sundisc", [(g_sph(7, 32, 16), sun_m)]); SUN_DISC.location = (38, 190, 3)
STARS = []
for i in range(5):
    pts = []
    for k in range(10):
        a = k / 10 * TAU; r_ = .24 if k % 2 == 0 else .1; pts.append(Vector((math.sin(a) * r_, 0, math.cos(a) * r_)))
    pts.append(Vector((0, -.07, 0))); pts.append(Vector((0, .07, 0)))
    faces = [[k, (k + 1) % 10, 10] for k in range(10)] + [[(k + 1) % 10, k, 11] for k in range(10)]
    STARS.append(make("star", [((pts, faces), m_hle[0])], convert=False))

# ---------------------------------------------------------------- lights and camera
def light(name, kind, color, energy, loc, size=1.0, aim=(0, 0, 5)):
    l = bpy.data.lights.new(name, kind); l.color = color; l.energy = energy
    if kind == "AREA": l.size = size
    if kind == "POINT": l.shadow_soft_size = size
    o = bpy.data.objects.new(name, l); S.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o
KEY = light("key", "AREA", (.62, .74, 1.0), 1500, (-10, -13, 14), 6)
RIM = light("rim", "AREA", (.2, .75, 1.0), 2600, (9, 7, 11), 3)
RIM2 = light("rim2", "AREA", (.8, .3, 1.0), 1500, (-10, 6, 6), 3)
LAMP_L = light("lampl", "POINT", (1.0, .6, .25), 160, (-2.3, .45, DTOP + 1.2), .25)
MOON = light("moon", "SUN", (.45, .58, 1.0), .7, (0, 0, 20), aim=(8, 14, 0))
FLASH_L = light("flashl", "SUN", (.7, .8, 1.0), 0, (0, 0, 20), aim=(-6, -10, 0))
EVE = light("eve", "SUN", (1.0, .5, .22), 0, (0, 0, 10), aim=(-14, -6, 4))
GOLD_L = light("goldl", "POINT", (1.0, .65, .2), 0, (0, -3, 7), .6)

cam_d = bpy.data.cameras.new("cam"); cam = bpy.data.objects.new("cam", cam_d); S.collection.objects.link(cam); S.camera = cam
cam_d.sensor_width = 36; cam_d.clip_end = 1000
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
    return pos, tgt

# ---------------------------------------------------------------- story
FLASHES = [(.45, .35), (1.75, .3), (2.55, 1.0), (3.55, .8), (4.85, 1.7), (5.55, 2.1), (7.2, .5), (8.95, .9), (10.1, .5),
           (ENT + .12, .5), (ENT + 1.35, .45)]
def flash(t):
    v = 0.0
    for w, a in FLASHES:
        d = t - w
        if 0 <= d < .9: v += a * math.exp(-d * 8) * (1 if not .09 < d < .15 else .25)
    return v

def shake_at(t, when, amt, dur=.45): return amt * math.exp(-(t - when) * 3 / dur) if t >= when else 0.0
PERCH = Vector((0.0, .1, DTOP + 2.1 + .92))

def bird_state(t):
    """Where the bird is: position, rotation, size, how far its wings are spread, wing beat, visible."""
    pos, rot, sc, spread, beat, vis = Vector((0, 0, 7.0)), Euler((0, 0, 0)), 1.0, 1.0, math.sin(t * 5.0) * .2, True
    if t < ENT:
        if t < 4.6: vis = False
        elif t < 7.2:                                               # a shape inside the whirlwind, seen only by lightning
            vis = t >= 6.2 or flash(t) > .07
            pos = Vector((0, 0, 7.0 + math.sin(t * 2) * .2))
            beat = math.sin(t * 3.0) * .12
            if t >= 6.2: beat, spread = 0.0, .0
        elif t < 8.75:                                              # it bursts out, barrel-rolls, and rushes past
            spread = smooth(7.2, 7.5, t)
            a = smooth(7.2, 7.55, t)
            r_ = smooth(7.65, 8.4, t)
            k = clamp((t - 8.36) / .39); k = k * k
            pos = Vector((0, 0, 7.0 + .5 * a)).lerp(Vector((.6, -2.4, 7.2)), r_).lerp(Vector((17, -13, 5.6)), k)
            sc = .72 + .2 * a
            rot = Euler((.2 * math.sin(r_ * PI), TAU * smooth(7.68, 8.45, t), -.35 * k), "XZY")
            beat = math.sin((t - 7.2) * 11) * .3
        else:                                                       # swoops back down and holds over the city
            k = 1 - (1 - clamp((t - 8.75) / .9)) ** 3
            pos = vl((-11, 26, 11), (0, 0, 7.2), k) + Vector((0, 0, math.sin(t * 2.6) * .25))
            rot = Euler((.35 * (1 - k), -.5 * (1 - k), 0))
            beat = math.sin((t - 8.75) * 6.4 + .5) * (.3 - .08 * k)
    else:
        u = t - ENT
        hit = smooth(.55, .72, u) * (1 - smooth(1.3, 2.0, u))
        pos = Vector((0, 0, 7.0 + math.sin(t * 2.4) * .2)) + Vector((-.5, 2.6, .5)) * hit
        rot = Euler((-.38 * hit, .3 * hit * math.sin(u * 9) + .14 * math.sin(u * 5) * smooth(1.4, 1.9, u) * (1 - smooth(2.9, 3.4, u)), 0))
        beat = math.sin(t * 5) * .2 * (1 - smooth(.55, .8, u)) - .25 * smooth(1.6, 2.4, u) + math.sin(u * 13) * .1 * smooth(.8, 1.0, u) * (1 - smooth(1.5, 2, u))
        k = smooth(1.55, 4.45, u)
        if u >= 3.0:                                                # it shrinks as its pages go home, and settles
            pos = pos.lerp(PERCH, k) + Vector((math.sin(k * TAU) * .6, -math.sin(k * PI) * .4, math.sin(k * PI) * .35))
            sc = lerp(1.0, .24, k)
            spread = 1 - .8 * smooth(4.6, 5.2, u)
            beat = math.sin(u * 9) * .25 * (1 - smooth(4.8, 5.2, u))
            rot = Euler((0, 0, .25 * smooth(5.3, 5.9, u)))
    return pos, rot, sc, spread, beat, vis

def pose_bird(t):
    pos, rot, sc, spread, beat, vis = bird_state(t)
    u = t - ENT
    BIRD.location = pos; BIRD.rotation_euler = rot; BIRD.scale = (sc,) * 3
    for wing, s in WINGS:
        fold = 1 - spread
        wing.rotation_euler = (0, -s * (beat) + s * fold * 1.25, -s * (beat * .8 + .05) - s * fold * .5)
        wing.scale = (lerp(.5, 1, spread),) * 3
    TAIL.rotation_euler = (0, math.sin(t * 2.1) * .1, 0)
    dizzy = 0.0 if t < ENT else smooth(1.2, 1.7, u) * (1 - smooth(4.6, 5.0, u))
    content = 0.0 if t < ENT else smooth(5.6, 6.1, u)
    opened = 1.0
    if 6.0 <= t < 7.2: opened = smooth(6.62, 6.75, t)
    HEAD.rotation_euler = (.28 * dizzy * (1 - content) + .1 * content, .2 * math.sin(u * 4.2) * dizzy, math.sin(t * .9) * .16 * (1 - dizzy))
    HEAD.location = B((0, 2.6 + math.sin(t * 1.6) * .1, .8))
    for i, eg in enumerate(EYES):
        h = opened * (1 - .42 * dizzy) * (1 - .84 * content)
        eg.scale = (1, 1, max(.06, h))
    for p, s in PUPS:
        a = u * 9 * s
        p.location = B((math.cos(a) * .09 * dizzy, math.sin(a) * .09 * dizzy, .22))
    LOWBEAK.rotation_euler = (.55 * (smooth(7.3, 7.5, t) * (1 - smooth(8.3, 8.6, t)) + smooth(9.4, 9.6, t) * (1 - smooth(10.4, 10.6, t))) + (.0 if t < ENT else .3 * smooth(.6, .75, u) * (1 - smooth(1.2, 1.5, u)) + .18 * smooth(1.8, 2.0, u) * (1 - smooth(3, 3.3, u))), 0, 0)
    for o, a in CREST:
        droop = dizzy * .8 + content * .25
        aa = a * (1 + droop * .7)
        r_ = 1.25 + (3 - abs(a / .3)) * .14
        o.location = B((math.sin(aa) * r_, math.cos(aa) * r_ - droop * .1, -.1 - abs(a / .3) * .09 + droop * .35))
        o.rotation_euler = (.25 - droop * .5 - .4, aa, 0) if False else (droop * .5, aa, 0)
    # wing pages: in the defeat most of them peel away to be filed
    for o, base, i, s in FEATHERS:
        gone = 0.0 if t < ENT or i % 3 == 0 else smooth(2.0 + i * .2 + (s > 0) * .1, 2.15 + i * .2 + (s > 0) * .1, u)
        o.hide_render = not vis or gone > .5
        flut = Matrix.Rotation(math.sin(t * 9 + i * 1.3) * .035, 4, "Z")
        o.matrix_basis = base @ flut
    for o in BIRD_OBJS:
        if o.type == "MESH" and o.name[:4] != "feat": o.hide_render = not vis
    # stars going round its head when it is dizzy
    bpy.context.view_layer.update()
    hw = HEAD.matrix_world.translation
    for i, o in enumerate(STARS):
        a = u * 3.4 + i * TAU / 5
        o.hide_render = t < ENT or dizzy < .3 or u > 3.4
        o.location = hw + Vector((math.cos(a) * 1.9, math.sin(a) * 1.1 - .2, 1.45 + math.sin(a) * .2)) * sc
        o.rotation_euler = (0, a * 2, 0); o.scale = (sc,) * 3

# where the flying pages of the defeat start, and which binder each goes to
FILE_N = 130
def file_times(i):
    a = 2.15 + (i / FILE_N) * 2.45
    return a, a + .75

def shut_time(b): return 4.45 + b * .2           # each binder snaps shut in turn

def funnel(t, r, spin_t):
    """A place in the whirlwind for a page with random numbers r."""
    h = r[0]
    grow = smooth(2.25, 4.4, t)
    rad = (.5 + (h ** 1.4) * 7.0 + (r[2] - .3) * 1.6) * (.35 + .65 * grow)
    z = 1.3 + h * 13.5 * (.25 + .75 * grow)
    a = r[1] * TAU + spin_t * (4.2 - 2.4 * h + r[3] * .5)
    return Vector((math.cos(a) * rad + math.sin(spin_t * 1.7 + h * 4) * .5 * h, math.sin(a) * rad * .8, z + math.sin(spin_t * 3 + r[4] * 6) * .25)), a

def spin_time(t): return t if t < 6.2 else (6.2 + (t - 6.2) * .1 if t < 7.2 else 6.3 + (t - 7.2) * .8)

def flying(t):
    u = t - ENT
    for i, (o, r) in enumerate(VORT):
        show = False; loc = None; rot = (0, 0, 0); sc = 1.0
        if t < ENT:
            born = 2.2 + r[5] ** 1.3 * 2.0
            if i < 3: born = 1.5 + i * .25
            if born <= t < 8.75:
                k = smooth(born, born + .9, t)
                p, a = funnel(t, r, spin_time(t))
                src = Vector(((r[6] - .5) * 7, (r[7] - .5) * 5, 1.4)) if r[4] < .5 else Vector(((r[6] - .5) * 40, 6 + r[7] * 22, -8))
                if i < 3: src = Vector((-2.4 + i * 2.2, -.7, DTOP + .1))
                loc = src.lerp(p, k)
                rot = (spin_time(t) * (2 + r[5] * 3) + r[6] * 6, spin_time(t) * r[7] * 2.5, a + PI / 2)
                show = True
                if 4.6 <= t < 7.2:                                  # leave a window on the shape inside
                    open_ = smooth(4.6, 5.0, t)
                    front = loc.y < 1.5 and Vector((loc.x, loc.z - 7.4)).length < 7.5
                    if front and r[5] > .3: loc += Vector((loc.x, -2.0, loc.z - 7.4)).normalized() * 6.0 * open_
                if t >= 7.2:                                        # blown apart
                    tb = t - 7.2; d = Vector((loc.x, loc.y - .5, loc.z - 7.4)).normalized()
                    loc = loc + d * (9 + r[6] * 14) * (1 - math.exp(-tb * 2.6)) / 1.6 + Vector((0, 0, -1.5 * tb * tb))
                    rot = (tb * (4 + r[5] * 6), tb * r[7] * 5, a)
            elif t >= 8.75 and i < 120:                             # a loose ring round the bird for its title
                a = r[1] * TAU + t * (.55 + r[3] * .35)
                rad = 9.0 + r[2] * 7
                loc = Vector((math.cos(a) * rad, math.sin(a) * rad * .7 + 4.0, 1.5 + r[0] * 13 + math.sin(t * 2 + r[4] * 6) * .3))
                rot = (t * (1 + r[5] * 2) + r[6] * 6, t * r[7] * 1.5, a); show = True
        else:
            a = r[1] * TAU + t * (.6 + r[3] * .6)
            ring = Vector((math.cos(a) * (6.5 + r[2] * 6), math.sin(a) * (4 + r[2] * 4) + 3.0, 2.5 + r[0] * 11))
            tumble = (t * (1 + r[5] * 2) + r[6] * 6, t * r[7] * 1.5, a)
            if i < FILE_N:
                t0, t1 = file_times(i); b = i % 5
                slot = Vector((BX[b] + (r[2] - .5) * .34, .25, DTOP + 1.05))
                k = smooth(t0, t1, u)
                if u < t0:
                    if u < .6: loc = ring
                    else: loc = ring + Vector((ring.x, -1.0, ring.z - 7)).normalized() * 2.2 * smooth(.6, 1.2, u)
                    rot = tumble; show = i % 2 == 0 or u > .6
                elif u < t1:
                    above = Vector((slot.x, .25, DTOP + 3.9))
                    start = ring + Vector((ring.x, -1.0, ring.z - 7)).normalized() * 2.2
                    if r[4] < .55:                                  # many of them come off the bird itself
                        bpos = bird_state(ENT + t0)[0]; start = bpos + Vector(((r[6] - .5) * 8, .8 + r[7], (r[5] - .5) * 4)) * bird_state(ENT + t0)[2]
                    j = clamp((u - t0) / (t1 - t0))
                    if j < .72:
                        e = smooth(0, .72, j); ctrl = above + Vector(((r[3] - .5) * 3.0, -.3, 1.6))
                        loc = start * (1 - e) ** 2 + ctrl * 2 * e * (1 - e) + above * e * e
                    else:
                        e = smooth(.72, 1.0, j); loc = above.lerp(slot, e)
                    q = Euler(tumble).to_quaternion().slerp(Euler((0, 0, PI / 2)).to_quaternion(), smooth(0, .65, j))
                    rot = q.to_euler(); show = True
                    sc = 1.0
            elif i < 260:                                           # the rest of the storm blows away as the sky clears
                loc = ring + Vector((0, 8, 3)) * smooth(3.4, 5.6, u) * (1 + r[4])
                rot = tumble; sc = 1 - smooth(3.6, 5.4, u); show = sc > .02 and i % 2 == 0
        o.hide_render = not show
        if show: o.location = loc; o.rotation_euler = rot; o.scale = (sc,) * 3
    for i, (o, r) in enumerate(PENS):
        show = False
        if t < ENT:
            if 3.0 + r[5] <= t < 8.75:
                p, a = funnel(t, [r[0] * .85 + .1, r[1], r[2], r[3], r[4]], spin_time(t))
                if t >= 7.2: p = p + Vector((p.x, p.y, p.z - 7.4)).normalized() * 16 * (1 - math.exp(-(t - 7.2) * 2.2))
                o.location = p * 1.04; o.rotation_euler = (spin_time(t) * 3 + r[6] * 6, r[7] * 6, a); o.scale = (1,) * 3; show = True
        else:
            a = r[1] * TAU + t * .9
            ring = Vector((math.cos(a) * (5.5 + r[2] * 4), math.sin(a) * 3.5 + 2, 3 + r[0] * 9))
            if i < 7:                                               # they drop into the mug
                t0 = 3.0 + i * .24; k = smooth(t0, t0 + .9, u)
                end = MUG + Vector((math.cos(i * 2.4) * .16, math.sin(i * 2.4) * .16, .78 + (i % 3) * .06))
                p = ring.lerp(end, k) + Vector((0, -1.0, 2.4)) * math.sin(k * PI)
                q = Euler((t * 4 + r[6] * 6, r[7] * 6, a)).to_quaternion().slerp(Euler((-PI / 2 + math.sin(i * 2.4) * .2, math.cos(i * 2.4) * .2, 0)).to_quaternion(), smooth(.3, 1.0, k))
                o.location = p; o.rotation_euler = q.to_euler(); o.scale = (1,) * 3; show = True
            else:
                s = 1 - smooth(2.6, 4.6, u)
                o.location = ring + Vector((0, 6, 2)) * smooth(2.6, 4.6, u); o.rotation_euler = (t * 3 + r[6] * 6, r[7] * 6, a); o.scale = (s,) * 3; show = s > .02
        o.hide_render = not show

def lift_page(t):
    show = t < 2.35
    LIFT.hide_render = not show
    if not show: return
    k = smooth(.55, 2.3, t); curl = smooth(.3, .9, t)
    for v, c in zip(LIFT.data.vertices, lift_base):
        corner = clamp((c.x + .43) / .86 * .6 + (c.z + .6) / 1.2 * .4)
        wave = math.sin(c.z * 4.5 - t * 9) * .1 * k
        v.co = Vector((c.x, -(.42 * curl * corner ** 3 * (1 - .6 * k) + wave + .12 * k * math.cos(c.x * 5 + t * 6)), c.z))
    LIFT.data.update()
    LIFT.location = Vector((.54, -.45, DTOP + .095)).lerp(Vector((.0, -.3, 4.7)), k ** 1.5)
    LIFT.rotation_euler = (-PI / 2 + k * 1.75 + math.sin(t * 5) * .2 * k, math.sin(t * 3.3) * .35 * k, k * k * 1.7)

def camera(t):
    if t < ENT:
        if t < 2.3:                                                    # one page on a desk
            k = smooth(0, 2.3, t)
            return look(vl((2.6, -5.1, 3.5), (1.6, -6.6, 3.0), k), vl((.1, -.4, 1.45), (0, -.3, 3.9), smooth(.8, 2.3, t)), 42, 1.6, 0, t, lerp(-.05, .02, k))
        if t < 4.6:                                                    # wide: the whirlwind grows over the city
            k = smooth(2.3, 4.6, t)
            return look(vl((-20, -31, 12), (-9, -35, 4), k), vl((0, 0, 4.0), (0, 0, 7.0), k), 30, None, shake_at(t, 2.55, .25, .7) + shake_at(t, 3.55, .15), t, lerp(-.06, .02, k))
        if t < 6.2:                                                    # low angle: a wing inside the lightning
            k = smooth(4.6, 6.2, t)
            return look(vl((6.0, -23.5, 1.7), (3.0, -21.5, 1.5), k), vl((0, 0, 7.3), (0, 0, 7.7), k), 28, None, shake_at(t, 4.85, .12) + shake_at(t, 5.55, .16), t, lerp(.09, .02, k))
        if t < 7.2:                                                    # the quiet beat: eyes open
            k = smooth(6.2, 7.2, t)
            return look(vl((1.3, -10.6, 9.1), (.5, -8.4, 9.45), k), (0, -1.4, 10.0), 37, 1.6, 0, t, lerp(.04, 0, k))
        if t < 8.75:                                                   # out it comes
            yaw = smooth(8.3, 8.75, t)
            return look((0, -18.5, 6.2), vl((0, 0, 7.4), (2.0, -4, 7.0), yaw), 27, None, shake_at(t, 7.2, .45, .8) + shake_at(t, 8.35, .3), t, -.12 * math.sin(yaw * PI))
        k = smooth(8.75, ENT, t)
        return look(vl((-7.0, -23.5, 2.6), (-2.8, -25.0, 4.4), k), vl((0, 0, 6.3), (0, 0, 6.0), k), 29, None, shake_at(t, 9.45, .22, .6), t, lerp(-.05, 0, k))
    u = t - ENT
    if u < 1.55:                                                       # the last blow
        k = smooth(0, 1.55, u)
        return look(vl((8.5, -18, 5.0), (6.0, -17, 5.6), k), (0, 0, 7.4), 38, None, shake_at(u, .58, .5, .7), t, .04)
    if u < 3.0:                                                        # dizzy
        k = smooth(1.55, 3.0, u)
        return look(vl((-2.6, -10.8, 9.2), (-1.0, -9.4, 9.7), k), (0, -.9, 9.85), 29, 1.8, 0, t, lerp(-.08, .03, k))
    if u < 5.35:                                                       # everything files itself
        k = smooth(3.0, 5.35, u)
        return look(vl((-5.4, -13.4, 6.4), (1.2, -11.0, 4.9), k), vl((0, .2, 5.0), (0, .2, 3.45), k), lerp(29, 34, k), None, 0, t, lerp(.04, -.01, k))
    k = smooth(5.45, 7.2, u)                                           # the storm has gone
    return look(vl((1.2, -10.4, 4.8), (-3.2, -23, 6.2), k), vl((0, .2, 3.45), (0, 6, 1.7), k), lerp(36, 32, k), 2.8 if u < 5.9 else None, 0, t, 0)

def set_scene(f):
    t = f / FPS; u = t - ENT; ent = t < ENT
    fl = flash(t)
    calm_ = 0.0 if ent else smooth(3.9, 6.3, u)
    CALM.outputs[0].default_value = calm_
    FLASH.outputs[0].default_value = fl * (1.0 if not ent or not 4.6 <= t < 6.2 else 1.5) * (1 - calm_)
    for mp, sp in ((MAP_A, .02), (MAP_B, .045)):
        mp.inputs["Rotation"].default_value = (0, 0, t * sp * (1 + 2 * (ent and 2.3 < t < 8)))
    fog = tuple(lerp(a, b, calm_) + fl * c for a, b, c in zip((.04, .065, .125), (.42, .16, .17), (.12, .15, .26)))
    for em in FOGS: em.inputs["Color"].default_value = (*fog, 1)
    quiet = smooth(6.15, 6.35, t) * (1 - smooth(7.18, 7.22, t)) if ent else 0.0
    silhouette(ent and 4.6 <= t < 6.2)
    DARK.outputs[0].default_value = 1 - .86 * quiet
    S.view_settings.exposure = -1.25 * quiet
    pose_bird(t)
    flying(t)
    lift_page(t)
    pos, tgt = camera(t)
    if ent and 6.2 <= t < 7.2:                              # nothing may cross its face while the eyes open
        for o, r in VORT + PENS:
            if o.location.y < 0 and Vector((o.location.x, o.location.z - 9.4)).length < 4.2: o.hide_render = True
    if not ent and 3.0 <= u < 5.6:
        for o, r in VORT + PENS:
            if o.location.y < -3.5: o.hide_render = True
    if not ent and 1.55 <= u < 3.0:
        for o, r in VORT + PENS:
            if o.location.y < -2 and Vector((o.location.x, o.location.z - 9.6)).length < 4.5: o.hide_render = True
    dim = 1 - .9 * quiet
    sil = ent and 4.6 <= t < 6.2
    KEY.data.energy = (1600 * dim * (0 if sil else 1)) if ent else lerp(1700, 1100, calm_)
    KEY.data.color = (lerp(.62, 1.0, calm_), lerp(.74, .72, calm_), lerp(1.0, .55, calm_))
    RIM.data.energy = 2800 * dim * (1 - .75 * calm_); RIM2.data.energy = 1600 * dim * (1 - .7 * calm_)
    if sil: RIM.data.energy, RIM2.data.energy = 300, 300
    if quiet: RIM.data.energy, RIM2.data.energy, KEY.data.energy = 420, 220, 30
    MOON.data.energy = .7 * (1 - calm_) * dim
    FLASH_L.data.energy = fl * (.3 if sil else 2.2) * (1 - calm_)
    EVE.data.energy = 3.2 * calm_
    LAMP_L.data.energy = 190 * (1 if ent else lerp(1.0, 1.5, calm_))
    bsdf = m_eye.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Emission Strength"].default_value = (7 + 5 * quiet) if ent else lerp(7, 2.5, smooth(1.2, 2, u))
    for i, o in enumerate(BOLTS):
        which = -1
        for k, (w, a) in enumerate(FLASHES):
            if 0 <= t - w < .22 and not .09 < t - w < .14 and a > .4: which = k % len(BOLTS)
        o.hide_render = which != i or calm_ > .1
    SUN_DISC.hide_render = calm_ <= .1
    SUN_DISC.scale = (max(.01, smooth(.1, .7, calm_)),) * 3
    SUN_DISC.location = (38, 190, lerp(14, 3, calm_))
    # binders, filling and snapping shut
    for b, (root, covers, fill, spine, lab) in enumerate(BIND):
        done = sum(1 for i in range(FILE_N) if i % 5 == b and u >= file_times(i)[1]) / (FILE_N / 5)
        t_shut = shut_time(b)
        pop = math.exp(-((u - t_shut - .1) * 9) ** 2) if not ent else 0.0
        root.location = (BX[b], .25, DTOP + pop * .22)
        for o in all_of(root): o.hide_render = ent
        fill.hide_render = ent or done <= 0
        fill.scale = (1, 1, max(.01, done * 1.88))
        for o, sx in zip(covers, (-1, 1)):
            open_ = 1 - smooth(t_shut - .05, t_shut + .1, u) if not ent else 1
            o.location = (sx * (.33 + .07 * open_), 0, 0); o.rotation_euler = (0, sx * .09 * open_, 0)
    # rain
    wet = 0.0 if quiet > .5 else 1 - (0.0 if ent else smooth(2.6, 4.6, u))
    fwd = (tgt - pos).normalized(); c = pos + fwd * 13
    for i, (o, r) in enumerate(RAIN):
        o.hide_render = i >= len(RAIN) * wet
        if not o.hide_render:
            st_ = spin_time(t)
            o.location = (c.x - 13 + r[0] * 26, c.y - 9 + r[1] * 22, c.z - 8 + (r[2] * 17 - st_ * (15 + r[3] * 7)) % 17)
            o.rotation_euler = (0, .2, 0)
    # the last blow
    tip = bird_state(ENT + .62)[0] + Vector((0, -1.6, -.4)); src = Vector((-13, -5, -1.0))
    on = not ent and .28 <= u < .98
    beam.hide_render = not on
    if on:
        a = src.lerp(tip, smooth(.62, .98, u)); b_ = src.lerp(tip, smooth(.28, .6, u)); d = b_ - a
        if d.length > .05:
            beam.location = (a + b_) / 2; beam.rotation_euler = d.to_track_quat("Y", "Z").to_euler(); beam.scale = (1, d.length, 1)
    for o, r in SPARKS:
        d_ = -1 if ent else u - .6
        o.hide_render = not (0 <= d_ < 1.0)
        if not o.hide_render:
            a = r[0] * TAU; sp = 4 + r[1] * 12
            v = Vector((math.cos(a) * sp, -2 - r[2] * 4, math.sin(a) * sp))
            k = (1 - math.exp(-d_ * 3)) / 3
            o.location = tip + v * k + Vector((0, 0, -4 * d_ * d_))
            o.rotation_euler = v.to_track_quat("Y", "Z").to_euler(); o.scale = (max(.05, 1 - d_),) * 3
    GOLD_L.location = tip + Vector((0, -1.5, 0))
    GOLD_L.data.energy = 0 if ent else 1100 * math.exp(-((u - .66) * 6) ** 2) + 350 * smooth(3.0, 3.6, u) * (1 - smooth(5.2, 5.8, u))
    if not ent and u > 2.9: GOLD_L.location = (0, -2.2, 4.6)

def render(f, path=None, pct=100, samples=8):
    S.cycles.adaptive_threshold = 0.1
    set_scene(f)
    S.render.resolution_percentage = pct; S.cycles.samples = samples
    S.render.filepath = path or os.path.join(OUT, "%04d.png" % f)
    bpy.ops.render.render(write_still=True)

if __name__ == "__main__":
    mode = sys.argv[1]
    if mode == "stills":
        import time
        for f in map(int, sys.argv[2:]):
            a = time.time(); render(f, os.path.join(HERE, "still_%04d.png" % f), 60, 8); print("TIME", f, round(time.time() - a, 2), flush=True)
    else:
        first, last = int(sys.argv[2]), min(int(sys.argv[3]), TOTAL)
        step, off = (int(sys.argv[4]), int(sys.argv[5])) if len(sys.argv) > 5 else (1, 0)
        for f in range(first + off, last, step):
            p = os.path.join(OUT, "%04d.png" % f)
            if not os.path.exists(p):
                render(f, p + ".part.png"); os.replace(p + ".part.png", p)
