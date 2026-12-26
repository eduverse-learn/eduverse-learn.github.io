"""The Snooze Sloth's two mid-fight films: p2 "Angry" (a dream storm) and p3 "Furious" (three in the morning).
   python phases.py stills p2 0 40 ...  |  python phases.py render p2 [step offset]  |  python phases.py finish p2
   Uses the set and the creature from film.py; the finished entrance and defeat are not touched."""
import os, sys, math, random, shutil, subprocess, wave
import numpy as np
from PIL import Image, ImageFilter
import film as F
import post as P
from film import bpy, Vector, Matrix, Euler, noise, smooth, lerp, clamp, vl, lin

FPS = 24
LEN = {"p2": 142, "p3": 144}
HERE = F.HERE
MODE = sys.argv[1] if len(sys.argv) > 1 else "stills"
PH = sys.argv[2] if len(sys.argv) > 2 else "p2"
HL = F.HEAD

def show(o, on):
    o.hide_render = not on
    for c in o.children: show(c, on)
def copy_tree(o, parent=None):
    n = o.copy(); F.S.collection.objects.link(n)
    if parent: n.parent = parent; n.matrix_parent_inverse = o.matrix_parent_inverse.copy()
    for c in o.children: copy_tree(c, n)
    return n
def sky(cols):
    for el, pos, c in zip(F.ramp.color_ramp.elements, F.STOPS, cols):
        el.position = pos; el.color = (*c, 1)
def tint(m, c): m.node_tree.nodes["tint"].inputs["B"].default_value = (*c, 1)
def recolor(m, hexc, glow=None):
    p = m.node_tree.nodes["Principled BSDF"]; c = lin(hexc)
    p.inputs["Base Color"].default_value = (*c, 1); p.inputs["Emission Color"].default_value = (*c, 1)
    if glow is not None: p.inputs["Emission Strength"].default_value = glow

# the parts of the timetable (everything but the bough it hangs from)
BOARD = [o for o in F.S.collection.objects if o.parent is None and o.type == "MESH" and .85 <= o.location.y <= 1.1]
BOARD_Z = [o.location.z for o in BOARD]

# ---------------------------------------------------------------- phase 2: a dream storm
if PH == "p2":
    recolor(F.F_FUR, "#6d6ad0", .05); recolor(F.F_DARK, "#33307e", .03); recolor(F.M_SKIN, "#6d6ad0", .05); recolor(F.M_SKIND, "#33307e")
    recolor(F.F_BEL, "#c8e4ff", .07); recolor(F.M_SKINB, "#c8e4ff", .07)
    # a long starry nightcap grows on its head
    CAP = F.empty("cap", HL, (0, -.05, .98))
    def bez(a, b, c, d, u): return a * (1 - u) ** 3 + b * 3 * u * (1 - u) ** 2 + c * 3 * u * u * (1 - u) + d * u ** 3
    pts = [Vector((0, 0, 0)), Vector((.1, 0, 1.7)), Vector((1.5, -.2, 1.7)), Vector((2.15, -.5, .1))]
    N, SEG = 24, 32; vs, fs, mi = [], [], []
    for i in range(N + 1):
        u = i / N; c = bez(*pts, u); d = (bez(*pts, min(1, u + .02)) - bez(*pts, max(0, u - .02))).normalized()
        a = d.orthogonal().normalized(); a = Vector((0, 1, 0)).cross(d).normalized(); b = d.cross(a)
        r = lerp(.9, .09, u ** .8)
        for k in range(SEG):
            an = k / SEG * 2 * math.pi; vs.append(c + a * math.cos(an) * r + b * math.sin(an) * r)
    for i in range(N):
        for k in range(SEG):
            fs.append((i * SEG + k, i * SEG + (k + 1) % SEG, (i + 1) * SEG + (k + 1) % SEG, (i + 1) * SEG + k)); mi.append((i // 3) % 2)
    me = bpy.data.meshes.new("capm"); me.from_pydata(vs, [], fs)
    for m in (F.mat("capa", lin("#1fb6b0"), .7, emit=lin("#1fb6b0"), estr=.12, sheen=.5), F.mat("capb", lin("#ffd9f2"), .7, emit=lin("#ffd9f2"), estr=.1, sheen=.5)): me.materials.append(m)
    me.polygons.foreach_set("material_index", mi); F.smooth_faces(me)
    F.link(bpy.data.objects.new("capo", me), CAP)
    M_WHITE = F.furmat("white", "#f6f0ff", .12)
    band = F.mesh_obj("band", F.torus_mesh(.93, .2, 48, 12), (F.M_SATIN,), CAP, (0, 0, .02), (math.radians(90), 0, 0))
    F.fur(band, M_WHITE, 2600, .18, .015, .2)
    pom = F.mesh_obj("pom", F.blob_mesh(.34, .34, .34, sub=4), (F.M_SATIN,), CAP, pts[-1])
    F.fur(pom, M_WHITE, 1600, .24, .015, .2)

    # pillows that orbit it
    def pillow_mesh(col, n=18):
        vs, fs = [], []
        for side in (1, -1):
            base = len(vs)
            for j in range(n + 1):
                for i in range(n + 1):
                    x, y = i / n * 2 - 1, j / n * 2 - 1
                    h = .34 * max(0, (1 - x ** 4) * (1 - y ** 4)) ** .55
                    vs.append((x * (1 - .14 * (1 - y * y)), y * .72 * (1 - .14 * (1 - x * x)), side * h))
            for j in range(n):
                for i in range(n):
                    a = base + j * (n + 1) + i; q = (a, a + 1, a + n + 2, a + n + 1)
                    fs.append(q if side > 0 else q[::-1])
        me = bpy.data.meshes.new("pil"); me.from_pydata(vs, [], fs); F.smooth_faces(me)
        c = lin(col); me.materials.append(F.mat("pil" + col, c, .55, emit=c, estr=.1, sheen=.6)); return me
    rp = random.Random(4)
    meshes = [pillow_mesh(c) for c in ("#f4ecff", "#ff9ec4", "#7fe6dc", "#ffe6a0", "#a99cff")]
    PILLS = []
    for i in range(16):
        o = bpy.data.objects.new("pw", meshes[i % 5]); F.link(o)
        PILLS.append((o, i / 16 * 6.283, rp.uniform(5.0, 7.4), rp.uniform(.75, 1.15), rp.random()))

    # dream bubbles: thin soap films with a sleepy thought inside
    def bubble_mat(col):
        m = bpy.data.materials.new("bub"); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
        out = t.nodes.new("ShaderNodeOutputMaterial"); lw = t.nodes.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = .25
        em = t.nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (*lin(col), 1); em.inputs["Strength"].default_value = 2.0
        tr = t.nodes.new("ShaderNodeBsdfTransparent"); mx = t.nodes.new("ShaderNodeMixShader")
        t.links.new(lw.outputs["Facing"], mx.inputs[0]); t.links.new(tr.outputs[0], mx.inputs[1]); t.links.new(em.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], out.inputs[0])
        return m
    BUBS = []
    bm_ = [F.blob_mesh(1, 1, 1, sub=4) for _ in range(3)]
    for me_, col in zip(bm_, ("#8ffff2", "#ffb0ee", "#c9b8ff")): me_.materials.append(bubble_mat(col))
    F.M_Z.node_tree.nodes["em"].inputs["Color"].default_value = (*lin("#f2fbff"), 1)
    for i, (x, y, z, r) in enumerate(((-7.5, 1, 6.2, 1.2), (7.2, 0, 5.4, 1.45), (-6.2, -1, -.6, .8), (8.6, 2, .4, 1.0), (-10, 4, 2.6, 1.3), (4.6, 2, 8.6, .85), (-3.8, 3, 9.0, 1.0), (10.6, 4, 7.4, .9))):
        g = F.empty("bubg", None, (x, y, z))
        F.mesh_obj("bub", bm_[i % 3].copy(), (), g, scale=(r, r, r))
        for k, ch in enumerate(("Z", "z")):
            l = F.letter(ch, r * (.8 - .3 * k)); l.parent = g; l.location = (r * (-.18 + .46 * k), 0, r * (-.1 + .34 * k))
        BUBS.append((g, Vector((x, y, z)), i))

    # soft dream auroras
    AUR = []
    for x, y, z, w, col, k in ((-20, 40, 12, 36, (.1, 1.5, 1.35), 0), (22, 44, 3, 40, (1.6, .35, 1.2), 2), (2, 55, 24, 50, (.6, .5, 1.8), 4), (-14, 30, -4, 30, (1.4, .4, 1.3), 1), (16, 26, 12, 24, (.15, 1.3, 1.4), 3)):
        m = F.CLOUD_SOFT[k].copy(); tint(m, col)
        o = F.mesh_obj("aur", F.plane_mesh(w, w / 2), (m,), None, (x, y, z)); o.visible_shadow = False; o.visible_diffuse = False
        AUR.append((o, x, m, col))

    # clocks that sag and melt
    def grid_disc(r, rings=14, seg=72):
        vs = [(0.0, 0.0)]; fs = []
        for i in range(1, rings + 1):
            for k in range(seg):
                a = k / seg * 2 * math.pi; vs.append((math.cos(a) * r * i / rings, math.sin(a) * r * i / rings))
        for k in range(seg): fs.append((0, 1 + k, 1 + (k + 1) % seg))
        for i in range(rings - 1):
            for k in range(seg):
                a, b = 1 + i * seg + k, 1 + i * seg + (k + 1) % seg
                fs.append((a, a + seg, b + seg, b))
        return vs, fs
    def melt_xz(x, z, r, m, ph):
        low = max(0.0, -z / r + .15)
        drip = m * (.55 * low ** 1.6 + .75 * low * max(0, math.sin(x / r * 4.2 + ph)) ** 3)
        fold = m * .28 * (x / r) ** 2
        return x * (1 + .12 * m), z - (drip + fold) * r
    MELT = []
    def melting(loc, r, ph, minutes):
        parts = []
        vs, fs = grid_disc(r)
        me = bpy.data.meshes.new("mface"); me.from_pydata([(x, 0, z) for x, z in vs], [], fs)
        uv = me.uv_layers.new()
        for li in me.loops: x, z = vs[li.vertex_index]; uv.data[li.index].uv = (x / r / 2 + .5, z / r / 2 + .5)
        me.materials.append(F.M_CFACE); parts.append((me, [(x, -.02, z) for x, z in vs]))
        rim = F.torus_mesh(r * 1.03, r * .1, 96, 12); rim.materials.append(F.M_GOLD); parts.append((rim, [tuple(v.co) for v in rim.vertices]))
        for ang, L, w in ((minutes / 720 * 6.283, r * .52, r * .05), (minutes / 60 * 6.283, r * .8, r * .033)):
            hv = []; hf = []
            for i in range(9):
                u = i / 8; ww = w * (1 - .55 * u)
                for s in (-1, 1):
                    px, pz = s * ww, lerp(-.12, 1, u) * L
                    hv.append((px * math.cos(ang) + pz * math.sin(ang), -.12, -px * math.sin(ang) + pz * math.cos(ang)))
                if i: hf.append((i * 2 - 2, i * 2 - 1, i * 2 + 1, i * 2))
            h = bpy.data.meshes.new("mhand"); h.from_pydata(hv, [], hf); h.materials.append(F.M_INK); parts.append((h, hv))
        g = F.empty("melt", None, loc)
        for me_, _ in parts: F.link(bpy.data.objects.new("mp", me_), g)
        MELT.append((g, parts, r, ph, Vector(loc)))
    for i, (x, y, z, r) in enumerate(((-9.4, 2.0, 4.6, 1.9), (9.8, 1.5, 3.2, 1.7), (-12.5, 8, 10.5, 2.2), (13, 9, 9.6, 2.4), (-7.2, 6, -2.6, 1.3), (6.6, 4, -2.4, 1.1))):
        melting((x, y, z), r, i * 1.7, 35 + i * 97)
    def melt(t):
        for g, parts, r, ph, home in MELT:
            m = smooth(.3, 3.6, t) * (.85 + .25 * math.sin(t * 1.3 + ph))
            for me_, base in parts:
                co = []
                for x, y, z in base:
                    nx, nz = melt_xz(x, z, r, m, ph); co += [nx, y, nz]
                me_.vertices.foreach_set("co", co); me_.update()
            g.location = home + Vector((math.sin(t * .7 + ph) * .3, 0, math.sin(t * .9 + ph * 2) * .35))
            g.rotation_euler = (0, math.sin(t * .8 + ph) * .22, 0)

    # the timetable goes soft as well
    soft = [o for o in BOARD if o.data.materials and o.data.materials[0] == F.M_TT]
    for o in BOARD: o.hide_render = True
    NX, NZ = 60, 24
    bv = [((i / NX - .5) * 14.2, (j / NZ - .5) * 6.94) for j in range(NZ + 1) for i in range(NX + 1)]
    bf = [(j * (NX + 1) + i, j * (NX + 1) + i + 1, (j + 1) * (NX + 1) + i + 1, (j + 1) * (NX + 1) + i) for j in range(NZ) for i in range(NX)]
    SOFT = bpy.data.meshes.new("soft"); SOFT.from_pydata([(x, 0, z) for x, z in bv], [], bf)
    uv = SOFT.uv_layers.new()
    for li in SOFT.loops: x, z = bv[li.vertex_index]; uv.data[li.index].uv = (x / 14.2 + .5, z / 6.94 + .5)
    SOFT.materials.append(F.M_TT); F.link(bpy.data.objects.new("softb", SOFT)).location = (0, .9, 10.05)
    def sag(t):
        m = smooth(.2, 3.0, t); co = []
        for x, z in bv:
            top = max(0, z / 6.94 + .5)
            co += [x + m * .35 * math.sin(z * 1.1 + t * 2.0), 0, z - m * top * (1.7 * (x / 7.1) ** 2 + .55 * math.sin(x * .9 + t * 1.6) ** 2)]
        SOFT.vertices.foreach_set("co", co); SOFT.update()

# ---------------------------------------------------------------- phase 3: three in the morning
if PH == "p3":
    recolor(F.F_FUR, "#7c2f68", .04); recolor(F.F_DARK, "#33082c", .02); recolor(F.M_SKIN, "#7c2f68", .04); recolor(F.M_SKIND, "#33082c")
    recolor(F.F_BEL, "#f0c4d4", .05); recolor(F.M_SKINB, "#f0c4d4", .05); recolor(F.F_FACE, "#ffe4e8", .07); recolor(F.M_SKINF, "#ffe4e8", .07)
    recolor(F.M_PATCH, "#33082c")
    # fur standing on end
    M_SPIKE = F.furmat("spike", "#b02c58", .2)
    HACK = []
    for o, n, L, keep in ((bpy.data.objects["skull"], 1100, .85, lambda p, nn: (p[:, 1] > -.35) & (nn[:, 2] > -.35)),
                          (bpy.data.objects["hump"], 1000, 1.05, None), (bpy.data.objects["torso"], 1500, .8, lambda p, nn: (np.abs(nn[:, 0]) > .55) | (nn[:, 1] > .3))):
        HACK.append(F.fur(o, M_SPIKE, n, L, .045, .1, keep, seed=9))
    # long claws
    for s, upper, fore, elbow, hand in F.ARMS:
        for c in hand.children:
            if c.name.startswith("claw"): c.scale = (1.5, 1.7, 1.7)
    # cross brows
    M_BROW = F.mat("brow", lin("#22041e"), .8)
    BROWS = []
    for s in (-1, 1):
        g = F.empty("browg", HL, (s * .55, -1.55, .5))
        b = F.mesh_obj("brow", F.blob_mesh(.44, .13, .11, .08, 3 + s, 4), (M_BROW,), g)
        F.fur(b, F.F_DARK, 500, .1, .012, .1)
        BROWS.append((s, g))
    # every alarm clock there is
    F.set_time(F.ac, 180)
    rn = random.Random(6); SWARM = []
    spots = [(-7.6, 1.5, 7.4), (7.4, 2.0, 7.8), (-9.4, 0, 2.6), (9.2, .5, 2.2), (-6.4, 3, -.8), (6.6, 2.5, -1.2), (-12.6, 5, 6.0), (12.8, 6, 5.4), (-11.5, 7, -1.4), (11.8, 6, -.6), (-5.0, 6, 10.6), (5.4, 7, 10.8), (-15, 9, 2), (15.4, 9, 9.5)]
    ringme = F.torus_mesh(1.0, .03, 32, 6, math.pi * .42); ringme.materials.append(F.M_RING)
    for i, p in enumerate(spots):
        c = copy_tree(F.ALARM)
        arcs = [F.mesh_obj("sw_ring", ringme.copy(), ()) for _ in range(4)]
        SWARM.append((c, arcs, Vector(p), rn.uniform(.45, .72), rn.random()))
    # the giant shadow behind it
    def edge_mat():
        m = bpy.data.materials.new("shadow"); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
        out = t.nodes.new("ShaderNodeOutputMaterial"); lw = t.nodes.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = .12
        a = t.nodes.new("ShaderNodeEmission"); a.inputs["Color"].default_value = (*lin("#170414"), 1)
        b = t.nodes.new("ShaderNodeEmission"); b.inputs["Color"].default_value = (*lin("#e0482c"), 1); b.inputs["Strength"].default_value = 1.1
        mx = t.nodes.new("ShaderNodeMixShader")
        t.links.new(lw.outputs["Facing"], mx.inputs[0]); t.links.new(a.outputs[0], mx.inputs[1]); t.links.new(b.outputs[0], mx.inputs[2]); t.links.new(mx.outputs[0], out.inputs[0])
        return m
    M_SHADOW = edge_mat(); M_SEYE = F.emitter("seye", lin("#ffb020"), 5.0)
    SHADOW = F.empty("shadow", None, (0, 9, -30))
    def sb(rx, ry, rz, at, rot=(0, 0, 0)): return F.mesh_obj("sh", F.blob_mesh(rx, ry, rz, .06, 2, 4), (M_SHADOW,), SHADOW, at, rot)
    sb(2.3, .8, 2.4, (0, 0, 1.8)); sb(1.65, .9, 1.45, (0, -.3, 4.2))
    for s in (-1, 1):
        sb(.42, .3, .5, (s * 1.3, -.2, 5.3), (0, s * .5, 0))
        sb(.62, .4, 1.6, (s * 2.45, 0, 3.0), (0, s * 1.05, 0)); sb(.55, .4, 1.5, (s * 3.9, 0, 4.3), (0, s * .35, 0)); sb(.6, .4, .55, (s * 4.3, 0, 5.8))
        for i in (-1, 0, 1):
            F.mesh_obj("shc", F.cone_mesh(.16, 0, 1.1, 8), (M_SHADOW,), SHADOW, (s * 4.3 + i * .42, -.1, 6.6), (0, i * .35 + s * .1, 0))
        F.mesh_obj("she", F.blob_mesh(.46, .1, .17, sub=3), (M_SEYE,), SHADOW, (s * .66, -1.28, 4.45), (0, -s * .42, 0))
    F.M_Z.node_tree.nodes["em"].inputs["Color"].default_value = (*lin("#ffb060"), 1)

def eyes(col, strength):
    p = F.M_IRIS.node_tree.nodes["Principled BSDF"]; c = lin(col)
    p.inputs["Base Color"].default_value = (*c, 1); p.inputs["Emission Color"].default_value = (*c, 1); p.inputs["Emission Strength"].default_value = strength

def reset(t):
    F.rest_sloth(); F.night(t); F.big_yawn(0); HL.scale = (1, 1, 1); F.TTL.hide_render = True
    F.hide_tree(F.ALARM, True)
    for r in F.RINGS: r.hide_render = True
    for z in F.ZEDS: z.hide_render = True
    F.ALARM.location = (0, 0, -60)

def headw(local=(0, -1.2, 4.05)): return F.SL.location + F.SL.rotation_euler.to_quaternion() @ Vector(local)

# ---------------------------------------------------------------- p2: the acting
def scene_p2(f):
    t = f / FPS; reset(t)
    sky([lin(c) for c in ("#2a0f52", "#d0559f", "#5a3aa8", "#12618c", "#04203a")])
    for m in F.CLOUD_M + F.CLOUD_SOFT: tint(m, (.55, .62, 1.05))
    for o in (F.MOON, F.HALO): o.hide_render = False
    F.MOON.location = (-22, 70, 16); F.HALO.location = (-22, 71, 16); tint(F.M_MOON, (.75, 1.05, 1.1)); tint(F.M_HALO, (.4, 1.3, 1.4))
    F.KEY.data.color = (.8, .82, 1.0); F.KEY.data.energy = 850
    F.RIM1.data.color = (.2, 1.0, .95); F.RIM1.data.energy = 2100; F.RIM2.data.color = (1.0, .3, .75); F.RIM2.data.energy = 1900; F.FILL.data.color = (.8, .4, 1.0)
    for c in F.HANGING + [F.HERO]: show(c[0], False)
    melt(t); sag(t)
    for o, x, m, col in AUR:
        o.location.x = x + math.sin(t * .5 + x) * 2.5; tint(m, tuple(c * (.55 + .45 * smooth(0, 1.2, t)) for c in col))

    free = smooth(.35, 1.35, t)                              # it lets go, still asleep
    calm = smooth(3.0, 3.7, t)
    cen = vl((0, -.3, 2.4), (0, -1.9, 2.1), free) + Vector((0, 0, math.sin(t * 2.1) * .28 * free))
    tumble = (math.sin((t - .35) * 1.5) * .55) * free * (1 - calm) + .1 * calm
    F.swing(cen, (0, -.3, 2.4), tumble, -.08 * free * (1 - calm), 0)
    hit = smooth(4.02, 4.14, t)
    hop = math.sin(clamp((t - 4.02) / .4) * math.pi)
    hang = [Vector(h) for h in F.HANG]
    drift = [Vector((-3.2, -1.0, 4.4 + .4 * math.sin(t * 2.4))), Vector((3.1, -.8, 3.4 + .4 * math.cos(t * 2.0)))]
    angry = [Vector((-3.3, -1.7, 3.3)), Vector((3.3, -1.7, 3.3))]
    F.pose_arms([hang[i].lerp(drift[i], free).lerp(angry[i], hit) for i in range(2)], 1.0, -.25 * free)
    for s, leg in F.LEGS:
        leg.location = (s * (1.15 + .15 * free), -.55, .75 + .2 * math.sin(t * 2.6 + s) * free); leg.rotation_euler = (.25 * math.sin(t * 2 + s) * free, s * .2 * free, 0)
    grow = smooth(.9, 1.7, t)
    pop = 1 + .25 * math.sin(clamp((t - 1.5) / .35) * math.pi)
    CAP.scale = (grow * pop, grow * pop, grow * pop); show(CAP, grow > .02)
    CAP.rotation_euler = (0, math.sin(t * 3.1) * .12 * (1 - calm) - .18 * hit, 0)
    HL.rotation_euler = (.1 * (1 - hit) - .12 * hit, lerp(-.2 * math.sin(t * 1.3), 0, max(calm, hit)), 0)
    HL.location = (0, -1.2 - .45 * hit, 4.05)
    lid = lerp(1.0, .42, hit)
    mumble = max(0, math.sin((t - .5) * 16)) * .14 * (smooth(.45, .55, t) * (1 - smooth(1.0, 1.1, t)) + smooth(2.15, 2.25, t) * (1 - smooth(3.6, 3.75, t)))
    F.face(lid, mumble + .34 * hit, (0, 0), 1 - hit)
    eyes("#5dfff0", 1.6 + 4.5 * hit)
    for s, g in F.EYEG: g.scale = (1 + .12 * hit,) * 3
    for n_, ((up, dn), (s, g)) in enumerate(zip(F.LIDS, F.EYEG)):
        g.rotation_euler = (0, 0, s * .12); up.rotation_euler.y = -s * .5 * hit      # lids slant: a cross face

    burst = smooth(4.02, 4.3, t)
    for o, a0, rad, sc, ph in PILLS:
        a = a0 + t * (.9 + .3 * ph) + max(0, t - 4.02) * .8
        join = smooth(.0 + ph * .5, .9 + ph * .5, t)
        r = lerp(17, rad, join) + burst * 2.0 * math.exp(-max(0, t - 4.02) * .8) + burst * .9
        low = math.sin(a) < 0
        p = cen + Vector((math.cos(a) * r, math.sin(a) * 3.4 + .8, math.sin(a) * (2.6 if low else 3.4) + math.sin(a0 * 3) * .8))
        o.location = p; o.scale = (sc, sc, sc)
        o.rotation_euler = (1.2 + math.sin(t * 1.4 + a0) * .5, math.sin(t * 1.1 + ph * 6) * .6, a * .7)
    for g, home, i in BUBS:
        u = smooth(.5 + i * .12, 1.1 + i * .12, t)
        g.location = home + Vector((math.sin(t * .8 + i) * .5, 0, math.sin(t * 1.2 + i * 2) * .5 - (1 - u) * 3))
        s = u * (1 + .06 * math.sin(t * 4 + i)); g.scale = (s, s, s); show(g, u > .02)
    for i, (o, r) in enumerate(F.MOTES):                     # a swirl of sparks
        a = r[0] * 6.28 + t * (1.2 + r[1]); rr = 3.8 + r[2] * 8
        o.location = (math.cos(a) * rr, math.sin(a) * rr * .45 + 1, cen.z - 4 + (r[3] * 11 + t * (.8 + r[4])) % 11)
        k = .018 + r[4] * .04; o.scale = (k, k, k)

    hw = headw()
    if t < 1.35:
        k = smooth(0, 1.35, t)
        F.look(vl((3.2, -16.5, 1.2), (4.2, -21.5, 1.4), k), vl((0, -.6, 3.5), (0, -1.0, 2.9), k), 40, None, 0, t, lerp(-.08, -.02, k))
    elif t < 3.55:
        k = smooth(1.35, 3.55, t); a = lerp(-.42, .2, k)
        F.look((math.sin(a) * 24, -math.cos(a) * 24, lerp(.2, 2.4, k)), (0, -1, lerp(2.9, 2.6, k)), 38, None, 0, t, lerp(.09, -.04, k))
    elif t < 4.75:
        k = smooth(3.55, 4.0, t)
        d = lerp(15.4, 14.6, k) - 2.8 * smooth(4.02, 4.2, t)
        shake = .3 * math.exp(-max(0, t - 4.05) * 4.5) if t >= 4.02 else 0
        F.look(hw + Vector((lerp(.9, .2, k), -d, -.2)), hw + Vector((.2, -1.0, .2)), 48, 1.6, shake, t, lerp(.05, -.03, hit))
    else:
        k = smooth(4.75, 5.9, t)
        F.look(vl((-1.6, -23.0, .8), (-.4, -25.0, 1.0), k), vl((0, -1, 2.5), (0, -1, 2.5), k), 40, None, 0, t, lerp(.035, .005, k))
    F.FACEL.location = F.cam.location.lerp(Vector((0, -2, 2.5)), .4) + Vector((-1.5, 0, 1.0)); F.FACEL.data.color = (.85, .95, 1.0); F.FACEL.data.energy = 60

# ---------------------------------------------------------------- p3: the acting
def scene_p3(f):
    t = f / FPS; reset(t)
    red = smooth(.1, 1.3, t)
    night_ = [lin(c) for c in ("#120c34", "#4a2f78", "#2c2164", "#140f42", "#070720")]
    blood = [lin(c) for c in ("#2a0508", "#b8381a", "#6e1224", "#2a0618", "#0c0208")]
    sky([tuple(lerp(a, b, red) for a, b in zip(x, y)) for x, y in zip(night_, blood)])
    for m in F.CLOUD_M + F.CLOUD_SOFT: tint(m, (lerp(.5, .72, red), lerp(.45, .17, red), lerp(.75, .2, red)))
    F.MOON.location = (1.5, 70, 8); F.HALO.location = (1.5, 71, 8)
    tint(F.M_MOON, (1.0, lerp(.95, .42, red), lerp(.9, .12, red))); tint(F.M_HALO, (lerp(1, 1.9, red), lerp(1, .45, red), lerp(1, .12, red)))
    for i, (o, sc, ph) in enumerate(F.STARS):
        if i % 2: o.hide_render = True
    F.KEY.data.color = (lerp(.72, 1.0, red), lerp(.74, .72, red), lerp(1.0, .7, red)); F.KEY.data.energy = 850
    F.RIM1.data.color = (1.0, .28, .08); F.RIM1.data.energy = 900 + 1700 * red; F.RIM2.data.color = (1.0, .1, .25); F.RIM2.data.energy = 600 + 1400 * red
    F.FILL.data.color = (.3, .4, 1.0); F.FILL.data.energy = 420
    for k, c in enumerate(F.HANGING):
        F.set_time(c, 180); c[0].rotation_euler = (0, math.sin(t * 40 + k * 2) * (.12 if t > 3.65 else 0), 0)
    snap = smooth(3.0, 3.08, t)
    shout = smooth(3.62, 3.72, t) * (1 - smooth(4.3, 4.55, t))
    after = smooth(4.3, 4.6, t)
    rage = smooth(3.0, 3.2, t)
    breath = math.sin(t * 2.2) * .025 + .05 * rage
    F.swing((0, -.15, 6.0), (0, -.15, 6.0), math.sin(t * 2.0) * .04 * (1 - rage) + math.sin(t * 34) * .018 * rage)
    F.pose_arms(F.HANG, 1.0)
    F.BODY.scale = (1 + breath + .07 * rage, 1 + breath + .07 * rage, 1 + breath)
    for s, leg in F.LEGS:
        leg.location = (s * (1.15 + .25 * rage), -.55, .75); leg.rotation_euler = (0, s * .25 * rage, 0)
    for h in HACK: h.hide_render = rage <= .01
    jerk = math.sin(clamp((t - 3.0) / .3) * math.pi)
    HL.location = (0, -1.25 - .5 * rage - .4 * shout, 3.95 + .1 * jerk)
    HL.rotation_euler = (lerp(.2, -.08, rage) - .12 * shout, .05 * math.sin(t * 27) * rage, 0)
    F.face(lerp(1.0, .08, snap), .16 * rage, (0, 0), 1 - rage)
    F.big_yawn(.72 * shout)
    eyes("#ffa018", lerp(1.0, 6.5, snap))
    for s, g in F.EYEG:
        e = 1 + .3 * snap + .1 * jerk - .25 * shout; g.scale = (e, e, e)
        if shout < .05: g.location = (s * .53, -1.33, .03)
    for n_, ((up, dn), (s, g)) in enumerate(zip(F.LIDS, F.EYEG)): up.rotation_euler.y = -s * .42 * rage
    for s, g in BROWS:
        show(g, t >= 2.98); k = smooth(2.98, 3.12, t)
        g.location = (s * .56, -1.62, lerp(.82, .36, k) + .34 * shout); g.rotation_euler = (0, -s * .42 * k, 0)

    gone = smooth(4.3, 4.75, t)                              # the timetable is torn away upwards
    for o, z in zip(BOARD, BOARD_Z): o.location.z = z + gone * gone * 26; o.hide_render = gone >= .99
    for g, ph in F.NOTES:
        g.location.z = 5.75 + gone * gone * 20; show(g, gone < .99)
    for o in F.S.collection.objects:
        if o.parent is None and o.name.startswith("rope"): show(o, gone < .5)

    for i, (c, arcs, home, sc, ph) in enumerate(SWARM):
        on = smooth(3.62 + ph * .22, 3.8 + ph * .22, t)
        show(c, on > .01)
        jit = math.sin(t * 58 + ph * 9) if on > .5 else 0
        s = sc * on * (1 + .35 * math.sin(on * math.pi))
        c.location = Vector((home.x * 1.12, home.y, home.z - .6)) + Vector((jit * .14, 0, abs(math.sin(t * 29 + ph * 5)) * .2)); c.scale = (s, s, s); c.rotation_euler = (0, jit * .2 + (ph - .5) * .35, 0)
        for j, r in enumerate(arcs):
            side = j % 2 * 2 - 1; u = (t * 2.6 + ph + (j // 2) * .5) % 1
            r.hide_render = not (on > .9 and u < .85)
            r.location = Vector((home.x * 1.12, home.y, home.z - .6)) + Vector((side * 1.3 * sc, .1, 1.3 * sc)); rr = sc * (1.2 + u * 2.6); r.scale = (rr, 1, rr)
            r.rotation_euler = (0, -(math.pi * .25 if side > 0 else math.pi * .75) + math.pi * .21, 0)
    up_ = smooth(4.35, 5.25, t)
    SHADOW.location = (0, 9, lerp(-22, .3, up_)); ss = 2.05 * (1 + .03 * math.sin(t * 3)); SHADOW.scale = (ss, ss, ss)
    show(SHADOW, t >= 4.3)
    for i, (o, r) in enumerate(F.MOTES):                     # embers
        o.location = (-13 + r[0] * 26 + math.sin(t * 2 + r[3] * 6) * .3, -4 + r[1] * 12, -6 + (r[2] * 18 + t * (1.5 + r[3] * 2)) % 18)
        k = (.015 + r[4] * r[4] * .045) * red; o.scale = (k, k, k)
    show(F.PILLOW, False)
    F.M_MOTE.node_tree.nodes["em"].inputs["Color"].default_value = (*lin("#ff7a28"), 1)

    hw = headw()
    if t < 1.45:
        k = smooth(0, 1.45, t)
        F.look(vl((-5.0, -27.0, -3.6), (-2.6, -21.0, -.8), k), vl((0, 0, 4.6), (0, -.5, 3.8), k), 34, None, 0, t, lerp(.07, .02, k))
    elif t < 3.0:
        k = smooth(1.45, 2.8, t)
        F.look(hw + Vector((lerp(-2.0, -.3, k), -lerp(13.6, 11.6, k), lerp(-1.0, -.45, k))), hw + Vector((0, -1.0, .02)), 48, 1.6, 0, t, lerp(-.07, 0, k))
    elif t < 4.35:
        d = 12.0 - 2.0 * smooth(3.0, 3.14, t) + 2.8 * smooth(3.6, 3.72, t) - .5 * smooth(3.75, 4.3, t)
        shake = .28 * math.exp(-max(0, t - 3.03) * 4) + (.3 * math.exp(-max(0, t - 3.68) * 3.2) if t >= 3.68 else 0)
        F.look(hw + Vector((-.2, -d, -.45)), hw + Vector((0, -1.0, .12 - .2 * shout)), 48, 1.6, shake, t, .04 * shout)
    else:
        k = smooth(4.35, 5.3, t)
        F.look(vl((0, -21.0, -.6), (0, -30.0, -3.0), k), vl((0, 0, 3.0), (0, 0, 2.3), k), 36, None,
               .14 * math.exp(-max(0, t - 4.4) * 2.5), t)
    F.FACEL.location = F.cam.location.lerp(Vector((0, -2, 3)), .42) + Vector((-1.8, 0, .6)); F.FACEL.data.color = (1.0, .9, .85); F.FACEL.data.energy = 30 + 35 * rage

SCENE = {"p2": scene_p2, "p3": scene_p3}

def render(f, path, scale=80, samples=6):
    SCENE[PH](f)
    F.S.render.resolution_percentage = scale; F.S.cycles.samples = samples
    F.S.render.filepath = path
    bpy.ops.render.render(write_still=True)

# ---------------------------------------------------------------- finishing
LINE = {"p2": "“Wha… five more minutes…”", "p3": "“It's three in the morning. Sleep!”"}
TITLE = {"p2": ("PHASE 2 · ANGRY", 4.75, (30, 120, 150)), "p3": ("PHASE 3 · FURIOUS", 5.0, (170, 30, 30))}
VOICE = {"p2": ("mole_ph2.wav", .45), "p3": ("mole_ph3.wav", .35)}
P.WAVES["p2"] = ((4.05, .5, .52, 1.0), (4.3, .5, .52, .5))
P.WAVES["p3"] = ((3.03, .5, .48, .85), (3.68, .5, .6, 1.1), (4.42, .5, .5, .7))
P.VOICE.update(VOICE)

def picture(job):
    ph, i = job; t = i / FPS
    im = Image.open(os.path.join(F.OUT, "%s_%04d.png" % (ph, i))).convert("RGB")
    im = im.resize((P.W, P.PH), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 55, 2))
    im = P.shock(im, t, ph)
    a = P.glow(im, 190, .8) * P.VIG
    a = a * smooth(0, .12, t)
    cv = Image.new("RGBA", (P.W, P.H), (0, 0, 0, 255))
    cv.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (0, P.TOPY))
    end = LEN[ph] / FPS
    P.text(cv, LINE[ph], P.H - P.TOPY + 28, 28, P.window(t, VOICE[ph][1] - .1, min(end + 1, 4.3 if ph == "p2" else 4.75), .2), "DejaVuSerif.ttf",
           (170, 240, 235) if ph == "p2" else (255, 176, 140))
    name, at, halo = TITLE[ph]
    k = smooth(at, at + .12, t)
    P.text(cv, name, P.TOPY + P.PH - 96, int(60 * (1 + .3 * (1 - smooth(at, at + .28, t)))), k, track=9, fill=(255, 250, 240), glowc=halo, halo=3.6)
    cv.convert("RGB").save(os.path.join(P.FIN, ph, "%04d.jpg" % i), quality=94)

def sound_p2(m):
    bell, pad, thud, whoosh, voiced, box, hz, noise_, env, sine, tt = P.bell, P.pad, P.thud, P.whoosh, P.voiced, P.musicbox, P.hz, m.noise, P.env, P.sine, P.tt
    # a dream that will not stay still: wobbling pad, detuned music box, rising swirl
    pad(m, 0, 3.7, [49, 56, 61, 65], 1.5, .25, .4, 4)
    for k, n in enumerate((73, 77, 80, 85, 84, 80, 78, 73, 75, 80, 84, 87)):
        box(m, .08 + k * .28, n, .85, .7 * math.sin(k * 1.4))
    whoosh(m, .35, 1.0, .5, 150, 2600, -.5); whoosh(m, 1.2, 1.3, .35, 200, 2000, .6); whoosh(m, 2.4, 1.1, .35, 200, 2400, -.4)
    for at, f0, p in ((.9, 500, -.7), (1.3, 700, .7), (1.75, 420, -.3), (2.2, 820, .4), (2.8, 610, -.6)):           # bubbles
        d = .16; m.put(at, sine(f0 * (1 + 2.0 * (tt(d) / d) ** 2), d) * env(d, .01, .05), .09, p, .5)
    d = 1.8; m.put(1.3, sine(300 - 130 * (tt(d) / d) + 14 * np.sin(2 * np.pi * 6 * tt(d)), d) * env(d, .3, .5), .08, .3, .5)     # clocks melting
    # hush, then it glares
    d = .4; t = tt(d); m.put(3.62, noise_(d, 600, 4500) * ((t / d) ** 2.4).astype(np.float32) * env(d, .01, .02), .22, 0, .15)
    thud(m, 4.03, 2.0, 40, 1.7); whoosh(m, 3.98, .8, .9, 150, 6000)
    voiced(m, 4.04, .65, [180, 120, 95], [(500, 1000), (400, 850), (300, 700)], .5, 0, .4)
    for k, n in enumerate((49, 55, 61, 64)): bell(m, 4.05, hz(n), 1.3, 1.6, -.5 + .33 * k)
    pad(m, 4.05, m.dur - 4.05, [37, 44, 49, 55], 1.8, .03, .4, 6)
    thud(m, 4.77, 1.2, 48, 1.0)
    for k, n in enumerate((73, 79, 85, 91)): box(m, 4.82 + k * .1, n, 1.0, -.4 + .27 * k)

def sound_p3(m):
    bell, pad, thud, whoosh, voiced, hz, noise_, env, sine, tt = P.bell, P.pad, P.thud, P.whoosh, P.voiced, P.hz, m.noise, P.env, P.sine, P.tt
    thud(m, .02, 1.0, 44, 1.4)
    pad(m, 0, 2.9, [34, 40, 46, 49], 1.6, .2, .3, 6)
    for k in range(3): bell(m, .15 + k * .85, hz(46), 1.6, 1.8)                        # it strikes three
    d = 2.6; t = tt(d); m.put(.2, noise_(d, 30, 220) * ((t / d) ** 1.5).astype(np.float32) * env(d, .1, .15), .35, 0, .2)
    # eyes
    thud(m, 3.01, 2.0, 38, 1.3); whoosh(m, 2.98, .35, .9, 400, 7000)
    d = .6; m.put(3.0, sine(900 + 500 * (tt(d) / d), d) * env(d, .004, .4), .1, 0, .5)
    # the shout and every alarm at once
    voiced(m, 3.66, .7, [120, 100, 60], [(600, 1100), (500, 900), (300, 700)], .55, 0, .45)
    thud(m, 3.68, 1.8, 34, 1.8); whoosh(m, 3.62, .8, .8, 100, 4000)
    k, at = 0, 3.72
    while at < 5.9:
        for j, (f, pan) in enumerate(((1568, -.8), (1318.5, .8), (1760, -.2), (1175, .3))):
            x = sine(f, .18) + .6 * sine(f * 2.41, .18) + .3 * sine(f * 3.93, .18)
            m.put(at + j * .016, x * env(.18, .001, .03, 24), .045 * (1 - .55 * smooth(4.6, 5.6, at)), pan, .3)
        at += .066; k += 1
    # the shadow
    d = 1.3; t = tt(d); m.put(4.35, np.tanh(sine(38 + 34 * t / d, d) * 2.5) * env(d, .5, .3), .35, 0, .3)
    voiced(m, 4.45, 1.2, [52, 66, 44], [(280, 650), (420, 800), (240, 560)], .4, 0, .5)
    thud(m, 5.0, 1.7, 32, 1.0)
    pad(m, 4.4, m.dur - 4.4, [29, 41, 47, 53, 58], 2.0, .1, .35, 7)

def finish(ph):
    for i in range(LEN[ph]):
        p = os.path.join(F.OUT, "%s_%04d.png" % (ph, i))
        if not os.path.exists(p): raise SystemExit("missing frame " + p)
    d = os.path.join(P.FIN, ph); shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
    dur = LEN[ph] / FPS
    m = P.Mix(dur, 11 if ph == "p2" else 13)
    (sound_p2 if ph == "p2" else sound_p3)(m)
    out = m.dry.copy(); ir_n = int(1.6 * P.SR)
    for ch in range(2):
        ir = m.noise(1.6, 120, 5500) * np.exp(-P.tt(1.6) * 3.2).astype(np.float32); ir[: int(.018 * P.SR)] = 0; ir /= np.sqrt((ir ** 2).sum())
        size = 1 << int(np.ceil(np.log2(m.N + ir_n)))
        out[:, ch] += np.fft.irfft(np.fft.rfft(m.wet[:, ch], size) * np.fft.rfft(ir, size), size)[: m.N].astype(np.float32) * .45
    out = out[: int(dur * P.SR)]; out = np.tanh(out * 1.15); out /= np.abs(out).max() / .9
    ts = np.arange(len(out)) / P.SR                          # the hush before the big moment
    a, b = (3.62, 4.02) if ph == "p2" else (2.72, 3.0)
    hush = np.interp(ts, [a - .1, a, b - .02, b], [0, 1, 1, 0]).astype(np.float32)
    out *= (1 - hush * .82)[:, None]
    v = P.voice(ph)
    if v is None: raise SystemExit("voice missing")
    at = int(VOICE[ph][1] * P.SR); v = v[: len(out) - at]
    loud = np.sqrt(np.convolve(v ** 2, np.ones(2200) / 2200, "same"))
    gate = np.zeros(len(out), np.float32); gate[at: at + len(v)] = np.clip(loud / .08, 0, 1)
    gate = np.minimum(1, np.convolve(gate, np.ones(8800, np.float32) / 4400, "same"))
    out *= (1 - .62 * gate)[:, None]
    out[at: at + len(v)] += (v * .85)[:, None]
    out /= max(1.0, np.abs(out).max() / .95)
    out[-int(P.SR * .25):] *= np.linspace(1, 0, int(P.SR * .25), dtype=np.float32)[:, None]
    wav = os.path.join(P.FIN, ph + ".wav")
    with wave.open(wav, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(P.SR); w.writeframes((out * 32767).astype(np.int16).tobytes())
    from multiprocessing import Pool
    with Pool(4) as pool: pool.map(picture, [(ph, i) for i in range(LEN[ph])])
    name = os.path.join(P.DEST, "mole-%s.mp4" % ph)
    for crf in (24, 26, 28, 30, 32):
        subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", os.path.join(d, "%04d.jpg"), "-i", wav,
                               "-c:v", "libx264", "-preset", "slower", "-crf", str(crf), "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k",
                               "-movflags", "+faststart", "-shortest", name])
        if os.path.getsize(name) < 2_450_000: break
    print(ph, "video ok, crf", crf, os.path.getsize(name), "bytes, voice %.2f s" % (len(v) / P.SR))

if __name__ == "__main__":
    if MODE == "stills":
        for f in map(int, sys.argv[3:]):
            render(f, os.path.join(HERE, "still_%s_%04d.png" % (PH, f)), int(os.environ.get("SCALE", "40")))
    elif MODE == "render":
        step, off = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (1, 0)
        for f in range(LEN[PH]):
            path = os.path.join(F.OUT, "%s_%04d.png" % (PH, f))
            if f % step == off and not os.path.exists(path):
                render(f, path + ".tmp.png"); os.replace(path + ".tmp.png", path)
    else:
        finish(PH)
