"""The Careless Kraken: the two phase films, built on the set and creature of film.py and post.py.
   python phases.py stills p2 10 40 ...   |   python phases.py render p2   |   python phases.py post"""
import os, sys, math, random, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
FPS, COUNT, HOLD = 24, 126, 12
def rawdir(p): return os.path.join(HERE, "raw", p)
def findir(p): return os.path.join(HERE, "fin", p)

# ================================================================ the scene
def build():
    global F, bpy, Vector, Quaternion, noise
    import film as F, bpy
    from mathutils import Vector, Quaternion, noise
    g = globals()
    # skin that splits into glowing veins when it is enraged
    g["VEINS"] = []; g["VGLOW"] = []
    for m, base, col in ((F.M_SKIN, 0x2c4cc0, 0x1a2a90), (F.M_LT, 0x4a76e0, 0x24409a), (F.M_COVER, 0xc22844, 0x6a0c28)):
        t = m.node_tree; p = t.nodes["Principled BSDF"]
        tc = F.N(t, "ShaderNodeTexCoord")
        v = F.N(t, "ShaderNodeTexVoronoi", feature="DISTANCE_TO_EDGE"); v.inputs["Scale"].default_value = 1.15; t.links.new(tc.outputs["Object"], v.inputs["Vector"])
        line = F.math_(t, "POWER", F.math_(t, "MAXIMUM", F.math_(t, "SUBTRACT", 1.0, F.math_(t, "MULTIPLY", v.outputs["Distance"], 11.0)), 0.0), 2.0)
        amount = F.val(t, 0.0); vein = F.rgb(t, F.lin(0xff30a0)); calm = F.rgb(t, F.lin(col))
        fac = F.math_(t, "MULTIPLY", line, amount.outputs[0])
        t.links.new(F.mixc(t, fac, calm.outputs[0], vein.outputs[0]), p.inputs["Emission Color"])
        e0 = p.inputs["Emission Strength"].default_value
        glow = F.val(t, 1.0); base_e = F.val(t, e0); VGLOW.append((glow, base_e, e0))
        t.links.new(F.math_(t, "MULTIPLY", F.math_(t, "ADD", base_e.outputs[0], F.math_(t, "MULTIPLY", fac, 3.2)), glow.outputs[0]), p.inputs["Emission Strength"])
        g["VEINS"].append((m, base, amount, vein))
    # horns of folded paper that push out of the cover
    mh = F.mat("horn", F.lin(0x12081e), 0.3, coat=1.0, emit=F.lin(0x40106a), estr=0.3)
    g["HORNS"] = []
    for x, h, tilt in ((-2.0, 1.5, -.55), (-1.05, 1.05, -.28), (1.05, 1.05, .28), (2.0, 1.5, .55), (-2.55, .9, -1.2), (2.55, .9, 1.2)):
        e = F.empty((x, 0, 2.55 if abs(x) < 2.3 else 1.4), F.HEAD); e.rotation_euler = (0, tilt, 0)
        o = F.part(F.cone_mesh(.36, .0, h * 1.6, 5), mh, (0, 0, h * .7), parent=e); g["HORNS"].append(e)
    # red crosses that light up in the black water
    g["M_X"] = F.mat("xred", (0.5, 0.002, 0.002), 0.4, emit=(1.0, 0.004, 0.002), estr=1.5)
    bar = F.rbox(2.3, .22, .34, .15); bar.materials.append(M_X)
    g["CROSSES"] = []
    for x, y, z, s, at in ((-6.6, -1.0, 7.6, 1.0, 3.15), (6.4, -.5, 3.4, .85, 3.36), (-5.6, -2.0, 2.6, .75, 3.56), (6.9, 1.0, 8.4, 1.15, 3.74),
                           (-8.8, 3.0, 4.6, 1.2, 3.9), (9.2, 3.0, 5.9, .9, 4.02), (-4.6, 2.5, 9.6, .8, 4.13), (4.4, 2.0, 9.8, 1.0, 4.22), (10.6, 5.0, 8.8, 1.3, 4.3), (-10.8, 5.0, 9.0, 1.3, 4.36)):
        e = F.empty((x, y, z))
        for a in (.785, -.785):
            F.inst(bar, e, (0, 0, 0), (0, a, 0))
        g["CROSSES"].append((e, s, at))
    g["REDL"] = []
    for loc in ((-6.5, -4, 8), (6.5, -4, 4), (-7, -3, 2), (7, -1, 9)):
        g["REDL"].append(F.light("redx", "POINT", (1.0, 0.03, 0.02), 0, loc))
    g["INKS"] = [(F.puff(), [random.Random(77 + i).random() for _ in range(8)]) for i in range(70)]
    # ---- phase 3: the whirlpool
    seg, rings = 96, 30; vs, fs = [], []
    for j in range(rings + 1):
        z = -1 + j / rings * 30; r = 9.5 + max(0, z) * .42 + max(0, 3 - z) * .6
        for i in range(seg):
            a = i / seg * 6.28318; vs.append((math.cos(a) * r, math.sin(a) * r, z))
    for j in range(rings):
        for i in range(seg):
            if math.sin((i + .5) / seg * 6.28318) < -.45: continue          # open towards the camera
            a, b = j * seg + i, j * seg + (i + 1) % seg; fs.append((a, b, b + seg, a + seg))
    me = bpy.data.meshes.new("funnel"); me.from_pydata(vs, [], fs)
    m = bpy.data.materials.new("vortex"); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    tc = F.N(t, "ShaderNodeTexCoord"); sp = F.N(t, "ShaderNodeSeparateXYZ"); t.links.new(tc.outputs["Object"], sp.inputs[0])
    ang = F.math_(t, "ARCTAN2", sp.outputs["Y"], sp.outputs["X"]); phase = F.val(t, 0.0); g["VPHASE"] = phase
    nz = F.N(t, "ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = .35; t.links.new(tc.outputs["Object"], nz.inputs["Vector"])
    arg = F.math_(t, "ADD", F.math_(t, "ADD", F.math_(t, "MULTIPLY", ang, 7.0), F.math_(t, "MULTIPLY", sp.outputs["Z"], .85)), F.math_(t, "ADD", F.math_(t, "MULTIPLY", nz.outputs["Fac"], 7.0), phase.outputs[0]))
    band = F.math_(t, "POWER", F.math_(t, "MAXIMUM", F.math_(t, "SINE", arg), 0.0), 4.0)
    em = F.N(t, "ShaderNodeEmission"); em.inputs["Color"].default_value = (1.0, 0.09, 0.14, 1); em.inputs["Strength"].default_value = 1.1
    tr = F.N(t, "ShaderNodeBsdfTransparent"); mx = F.N(t, "ShaderNodeMixShader")
    t.links.new(F.math_(t, "MULTIPLY", band, .42), mx.inputs[0]); t.links.new(tr.outputs[0], mx.inputs[1]); t.links.new(em.outputs[0], mx.inputs[2])
    out = F.N(t, "ShaderNodeOutputMaterial"); t.links.new(mx.outputs[0], out.inputs[0])
    g["FUNNEL"] = F.obj("funnel", me, (m,))
    rr = random.Random(12)
    g["SWIRL"] = [(F.inst(F.leaf_me), [rr.random() for _ in range(6)]) for _ in range(150)]
    # notebook leaves flipping over at the front of the page
    mats = [F.mat("flip%d" % k, (0.3, 0.3, 0.36), 0.8, image=F.tpath("page%d.png" % (2 * k)), estr=0.07) for k in (0, 1)]
    g["FLIPS"] = []
    for k in range(10):
        side = -1 if k % 2 else 1
        e = F.empty((side * 10.6, -6.5 + (k // 2) * .35, .5 + k * .02))
        lf = F.grid(0, 4.6, -2.6, 2.6, 12, 2, lambda x, y: .4 * math.sin(x / 4.6 * math.pi))
        F.obj("flip", lf, (mats[k % 2],), e); g["FLIPS"].append(e)
    # more arms, each with a red marking pen
    g["MORE"] = []
    pen_parts = [o for o in F.PEN.children]
    for i, (bx, by, tx, ty, tz, t0) in enumerate(((-4.2, 1.5, -8.6, -1.0, 7.2, 1.2), (4.2, 1.5, 8.6, -1.0, 7.2, 1.34), (-6.0, -2.5, -9.6, -3.0, 3.8, 1.48),
                                                  (6.0, -2.5, 9.6, -3.0, 3.8, 1.6), (-2.6, 3.5, -4.8, 2.0, 9.6, 1.72), (2.6, 3.5, 4.8, 2.0, 9.6, 1.84))):
        pts = [(bx, by, -.6), (bx * 1.5, by, tz * .3), (tx * .72, ty + .4, tz * .55), (tx * .95, ty, tz * .85), (tx, ty, tz)]
        tb = F.Tube(pts, lambda t: .62 * (1 - t) ** .8 + .14, F.M_SKIN, 40, 12, suckers=14, sm=F.SUCK)
        e = F.empty((tx, ty, tz))
        for o in pen_parts:
            c = bpy.data.objects.new("pc", o.data); F.S.collection.objects.link(c); c.parent = e
            c.location = (o.location.x, o.location.y, o.location.z - 3.6); c.rotation_euler = o.rotation_euler
        side = -1 if tx < 0 else 1
        g["MORE"].append((tb, e, t0, side, i))
    g["RINGF"] = F.inst(F.torus_mesh(1.0, .012, 80, 8))
    rm = F.mat("ringf", (1, .5, .3), .4, emit=(1.0, 0.35, 0.15), estr=3.0); RINGF.data.materials.append(rm)

def dim(k, veins):
    """turn every self-lit surface down to k (the eyes and the crosses stay)"""
    g = globals()
    if "LIT" not in g:
        g["LIT"] = [(p, p.inputs["Emission Strength"].default_value) for m in bpy.data.materials if m.use_nodes and m not in (F.M_EYE, M_X)
                    for p in [m.node_tree.nodes.get("Principled BSDF")] if p and not p.inputs["Emission Strength"].is_linked]
    for p, v in LIT: p.inputs["Emission Strength"].default_value = v * k
    for glow, base_e, e0 in VGLOW: glow.outputs[0].default_value = veins
def transform(amount, skin, vein, eye, suck, horns, size):
    """how far the creature has changed: colours, glowing veins, eye colour, horns and size"""
    for m, base, a, v in VEINS:
        p = m.node_tree.nodes["Principled BSDF"]
        k = amount if m != F.M_COVER else amount * .75
        c0, c1 = F.lin(base), F.lin(skin)
        p.inputs["Base Color"].default_value = (*[F.lerp(x, y, k) for x, y in zip(c0, c1)], 1)
        a.outputs[0].default_value = amount; v.outputs[0].default_value = (*F.lin(vein), 1)
    for mat_, c0, c1 in ((F.M_EYE, 0xffc22a, eye), (F.M_SUC, 0xe0a8ff, suck)):
        p = mat_.node_tree.nodes["Principled BSDF"]
        c = tuple(F.lerp(x, y, amount) for x, y in zip(F.lin(c0), F.lin(c1)))
        p.inputs["Base Color"].default_value = (*c, 1); p.inputs["Emission Color"].default_value = (*c, 1)
    for e in HORNS:
        e.scale = (horns, horns, horns)
        for o in e.children: o.hide_render = horns < .03
    F.KRAK.scale = (size, size, size)

def reset(t):
    dim(1.0, 1.0)
    for o in F.RINGS: o.hide_render = True
    for tr in F.TRAILS:
        for o in tr: o.hide_render = True
    for o, *_ in F.SYMS: o.hide_render = True
    for o, _ in F.EXTRA + F.BLOOM + F.HAZE + INKS + F.FLOATS: o.hide_render = True
    F.MINUS.hide_render = True; F.ML.energy = 0; F.PEN.location = (0, 0, -60)
    for o in F.PEN.children: o.hide_render = True
    for tk in F.TICKS: tk.update(p=0)
    for tb, _, _ in F.RISE: tb.update(p=0)
    F.SEA.hide_render = True; F.SUNL.data.energy = 0; F.WAVER.update(p=0)
    for mpp, kv, c0 in F.CAUS:
        mpp.inputs["Location"].default_value = (t * .9, t * .6, 0); kv.outputs[0].default_value = c0
    for o in F.KRAK.children_recursive: o.hide_render = False
    F.KRAK.location = (0, 0, 0); F.HEAD.location = (0, .1, 1.35 + F.Z0 + math.sin(t * 2.1) * .15); F.HEAD.rotation_euler = (0, math.sin(t * 1.4) * .05, math.sin(t * 1.1) * .05)
    for pu, s in zip(F.PUPILS, (-1, 1)): pu.scale = (1, 1, 1); pu.location.x = s * F.EX
    for _, a, b, _s in F.PAPERS: a.hide_render = False; b.hide_render = True
    F.LAB_X.hide_render = False; F.LAB_V.hide_render = True
    F.mouth(0)
    for e, s, at in CROSSES:
        for o in e.children: o.hide_render = True
    for l in REDL: l.data.energy = 0
    FUNNEL.hide_render = True; RINGF.hide_render = True
    for o, _ in SWIRL: o.hide_render = True
    for e in FLIPS:
        for o in e.children: o.hide_render = True
    for tb, e, *_ in MORE:
        tb.update(p=0)
        for o in e.children: o.hide_render = True
    F.KEY.data.energy, F.RIM.data.energy, F.RIM2.data.energy, F.TOPL.data.energy = 1600, 2500, 900, 2200
    F.KEY.data.color = (0.5, 0.85, 1.0); F.RIM.data.color = (0.25, 0.4, 1.0); F.RIM2.data.color = (0.6, 0.2, 1.0); F.TOPL.data.color = (0.3, 0.8, 0.95)
    F.SUNDIR.default_value = Vector((.1, .55, .83)).normalized()

def clear_front():
    """nothing drifts between the lens and the face in a close-up"""
    for o, _ in F.SNOW + F.BUBBLES + F.LEAVES:
        if o.location.y < 1 and abs(o.location.x) < 6: o.hide_render = True
def burst(t, t0, n=44, z=4.6):
    for i, (o, r) in enumerate(F.BUBBLES[:n]):
        a = r[0] * 6.283; d = 3.2 + (t - t0) * (7 + 9 * r[1])
        o.location = (math.cos(a) * d * 1.35, -4.2 - (t - t0) * 2 * r[2], z + math.sin(a) * d * .8); s = .05 + r[3] * .17; o.scale = (s, s, s); o.hide_render = False

# ---------------------------------------------------------------- phase 2: ink everywhere
def scene_p2(t):
    reset(t); lerp, smooth, vl = F.lerp, F.smooth, F.vl
    ch = smooth(.15, 1.0, t)
    transform(ch, 0x1c0c46, 0xff2a9a, 0xff5a12, 0xff2a60, smooth(.35, 1.05, t), lerp(1.0, 1.1, ch))
    dark = smooth(2.15, 2.75, t); lit = smooth(3.1, 4.4, t)
    deep = tuple(lerp(a, b, dark) for a, b in zip((0.004, 0.006, 0.03), (0.0004, 0.0001, 0.0012)))
    mid = tuple(lerp(a, b, dark) for a, b in zip((0.03, 0.03, 0.14), (0.0012, 0.0004, 0.004)))
    F.water(deep, mid, (0.4, 0.3, 1.0), .35 * (1 - dark), .2 * (1 - dark), fog=deep, den=lerp(.02, .012, dark), t=t)
    off = 1 - dark * .99
    F.KEY.data.energy = 1500 * off; F.RIM.data.energy = 3800 * off + 900 * lit; F.RIM2.data.energy = 2600 * off; F.TOPL.data.energy = 2200 * off
    F.RIM.data.color = (0.45, 0.2, 1.0); F.RIM2.data.color = (1.0, 0.1, 0.5)
    M_X.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 1.5
    F.M_SUC.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = .6 * (1 - dark) + .55 * lit
    INK, INK2 = (0.004, 0.001, 0.014), (0.03, 0.006, 0.075)
    dim(1 - dark * (1 - .6 * lit), 1 - dark * (1 - .55 * lit))
    for mpp, kv, c0 in F.CAUS: kv.outputs[0].default_value = c0 * (1 - dark)
    if t < 1.0:                                     # it rears up and the ink starts to pour
        k = smooth(0, 1.0, t)
        F.kraken(t * 2.4, .7, spread=.5 * k)
        F.KRAK.location = (0, 0, .5 * math.sin(k * math.pi))
        F.HEAD.rotation_euler = (-.12 * k, .07 * math.sin(t * 19) * k, .06 * math.sin(t * 13))
        F.eyes(1.0, 1.6 + k, angry=1.0 + .6 * k)
        F.look(vl((-7.5, -20, 8.5), (-3.0, -16.0, 6.0), k), (0, -.5, 5.6), 34, .02 + .05 * k, t, roll=lerp(.09, .02, k))
    elif t < 2.1:                                   # close up: the shout
        a = smooth(1.0, 1.14, t); over = math.sin(max(0, t - 1.14) * 13) * math.exp(-max(0, t - 1.14) * 5) * (t > 1.14)
        F.KRAK.location = (0, lerp(.6, -2.4, a) - .35 * over, 0)
        F.HEAD.location = (0, .1, 1.35 + F.Z0 + .3 * a); F.HEAD.rotation_euler = (.04 + .03 * over, .06 * math.sin(t * 37), .03 * math.sin(t * 29))
        F.kraken(t * 2.0, .7, spread=a)
        F.eyes(1.0, 2.4, angry=1.8)
        F.mouth(smooth(1.0, 1.1, t) * (1 + .09 * math.sin(t * 34)))
        k = smooth(1.0, 2.1, t)
        F.look(vl((-3.4, -13.0, 8.6), (-1.6, -12.0, 7.4), k), (0, -2.7, 5.2), lerp(27, 31, k), .015 + .24 * math.exp(-max(0, t - 1.1) * 2.4), t, roll=lerp(.16, .06, k))
    else:                                           # flood, blackness, the eyes... then the crosses
        k = smooth(2.1, 3.0, t); j = smooth(3.0, 5.25, t)
        F.KRAK.location = (0, lerp(-1.5, 0, k), 0)
        F.HEAD.location = (0, .1, 1.35 + F.Z0 + math.sin(t * 2) * .08); F.HEAD.rotation_euler = (0, 0, 0)
        F.kraken(t, lerp(.6, .3, k), spread=1 - .4 * k)
        flare = math.exp(-((t - 4.45) / .18) ** 2)
        F.eyes(1.0, 2.0 + 1.6 * smooth(2.5, 2.9, t) + 1.4 * flare, angry=1.8)
        for l in F.EYEL: l.energy *= 1 - dark * (1 - .5 * lit)
        F.mouth(.55 * smooth(4.3, 4.5, t))
        sh = .1 * sum(math.exp(-(t - at) * 14) for _, _, at in CROSSES if t >= at) * .5 + .14 * math.exp(-max(0, t - 4.4) * 6) * (t >= 4.4)
        p = vl((0, -17.0, 4.6), (0, -21.0, 4.0), k) if t < 3.0 else vl((0, -22.5, 4.0), (0, -21.5, 3.4), j)
        F.look(p, (0, 0, 5.4), 34, sh, t)
    cp = F.CAM.location.copy(); F.drift(t, 0, cp)
    for o, _ in F.LEAVES: o.hide_render = True
    if t > 2.3:
        for o, _ in F.SNOW + F.BUBBLES: o.hide_render = True
    if 1.0 <= t < 2.1:
        clear_front(); burst(t, 1.05)
    # ink: jets from under it, then walls of it closing in
    for i, (o, r) in enumerate(INKS):
        a = r[0] * 6.283
        if i < 34:                                  # jets
            u = ((t - .1) * (.9 + r[1] * .6) + r[2]) % 1.0 if t > .1 + r[2] * .3 else 0
            side = -1 if i % 2 else 1
            pos = (side * (1.5 + u * (7 + r[3] * 5)), .5 + r[4] * 3, 2.6 + math.sin(a) * 2.5 * u - u * 1.0)
            F.set_puff(o, pos, (.5 + u * 2.8) * smooth(.05, .5, t), INK2 if i % 3 else INK, .92 * (1 - u ** 3) * (1 - smooth(2.6, 3.0, t)), r[5] * 6 + t * (r[6] - .5) * 2)
        else:                                       # walls closing in behind and at the sides
            g = smooth(1.5 + r[1] * .5, 2.6 + r[1] * .3, t)
            side = -1 if i % 2 else 1
            pos = (side * lerp(16, 5.0 + r[2] * 6, g), 2.5 + r[3] * 6, r[4] * 13)
            F.set_puff(o, pos, 2.0 + g * (2.5 + r[5] * 2), INK if i % 3 else INK2, .95 * g * (1 - .5 * lit), r[6] * 6 + t * (r[7] - .5))
    # crosses
    for e, s, at in CROSSES:
        if t < at: continue
        pop = 1 + .9 * math.exp(-(t - at) * 16)
        e.scale = (s * pop, s * pop, s * pop); e.rotation_euler = (0, .06 * math.sin(t * 6 + at * 9), 0)
        for o in e.children: o.hide_render = False
    n = sum(1 for _, _, at in CROSSES if t >= at)
    for i, l in enumerate(REDL): l.data.energy = 420 * min(1, n / (2.0 + i)) if n else 0

# ---------------------------------------------------------------- phase 3: drown in your own mistakes
def scene_p3(t):
    reset(t); lerp, smooth, vl = F.lerp, F.smooth, F.vl
    ch = smooth(.05, .9, t)
    transform(ch, 0x6e0826, 0xffa000, 0xff2408, 0xffc020, lerp(.8, 1.35, ch), lerp(1.08, 1.15, ch))
    quiet = smooth(2.15, 2.25, t) * (1 - smooth(2.42, 2.48, t))
    deep, mid = (0.012, 0.0008, 0.008), (0.11, 0.006, 0.045)
    F.water(deep, mid, (1.0, 0.28, 0.2), .55 * (1 - .8 * quiet), .5 * (1 - .8 * quiet), fog=(0.03, 0.002, 0.016), den=.014, t=t * 3)
    off = 1 - .8 * quiet
    F.KEY.data.color = (1.0, 0.66, 0.6); F.KEY.data.energy = 2100 * off
    F.RIM.data.color = (1.0, 0.16, 0.08); F.RIM.data.energy = 4600 * off
    F.RIM2.data.color = (1.0, 0.45, 0.02); F.RIM2.data.energy = 2600 * off
    F.TOPL.data.color = (1.0, 0.3, 0.35); F.TOPL.data.energy = 2800 * off
    F.M_SUC.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = .8
    speed = 1.0 - .92 * quiet
    swirl_t = t - .2 * smooth(2.15, 2.45, t)
    slam = smooth(3.82, 3.96, t)
    if t < 1.2:                                     # high above the whirlpool
        k = smooth(0, 1.2, t)
        F.kraken(t * 3, .8, spread=.6)
        F.HEAD.rotation_euler = (.05 * math.sin(t * 9), .06 * math.sin(t * 7), .06 * math.sin(t * 11))
        F.eyes(1.0, 2.2, angry=1.8); F.mouth(.4 * smooth(.5, .9, t))
        a = lerp(-.55, -.12, k)
        F.look((math.sin(a) * 25, -math.cos(a) * 25, lerp(17, 11, k)), (0, 0, 4.4), 30, .05, t, roll=lerp(-.22, -.04, k))
    elif t < 2.45:                                  # low: more arms come up with red pens; then everything holds its breath
        k = smooth(1.2, 2.2, t)
        F.kraken(swirl_t * 2, .6 * speed + .1, spread=.3)
        F.HEAD.rotation_euler = (-.1 * smooth(2.15, 2.3, t), 0, 0)
        F.KRAK.location = (0, 1.4 * smooth(2.15, 2.4, t), 0)
        F.eyes(1.0 - .45 * quiet, 2.0, angry=1.8)
        F.look(vl((2.5, -24, .9), (0, -27, 2.6), k), vl((0, 0, 4.6), (0, 0, 6.2), k), 30, .02 * (1 - quiet) + sum(.1 * math.exp(-(t - x[2]) * 10) for x in MORE if t >= x[2]), t)
    elif t < 3.7:                                   # close up from below: the shout at the lens
        a = smooth(2.45, 2.6, t); over = math.sin(max(0, t - 2.6) * 13) * math.exp(-max(0, t - 2.6) * 5) * (t > 2.6)
        F.KRAK.location = (0, lerp(1.4, -3.0, a) - .4 * over, 0)
        F.HEAD.location = (0, .1, 1.35 + F.Z0 + .35 * a); F.HEAD.rotation_euler = (-.14 + .04 * over, .03 * math.sin(t * 43), .035 * math.sin(t * 31))
        F.kraken(t * 2.6, .85, spread=a)
        F.eyes(1.0, 2.6, angry=1.25)
        for br, s_ in F.BROWS: br.location.z = .42
        F.mouth(smooth(2.45, 2.56, t) * (.9 + .09 * math.sin(t * 38)))
        k = smooth(2.45, 3.7, t)
        F.look(vl((.4, -13.8, 3.9), (-.2, -13.0, 4.3), k), (0, -3.2, 6.2), lerp(26, 28, k), .02 + .3 * math.exp(-max(0, t - 2.55) * 2.2), t, roll=lerp(.13, .02, k))
    else:                                           # the pens slam down; the whole storm
        k = smooth(3.7, 4.5, t)
        F.kraken(t * 2.2, .55, spread=.35)
        F.KRAK.location = (0, lerp(-1.8, 0, k), 0)
        F.HEAD.location = (0, .1, 1.35 + F.Z0 + math.sin(t * 2.5) * .1); F.HEAD.rotation_euler = (-.05 * (1 - k), .03 * math.sin(t * 8), 0)
        F.eyes(1.0, 2.5, angry=1.8); F.mouth(lerp(.95, .6, k))
        F.look(vl((-3.0, -22, 2.2), (0, -28.5, 4.4), k), vl((0, -1, 5.6), (0, 0, 5.4), k), 31, .28 * math.exp(-max(0, t - 3.96) * 5) * (t >= 3.9) + .012, t, roll=lerp(-.07, 0, k))
        if t >= 3.96:
            a = t - 3.96
            if a < .8:
                RINGF.hide_render = False; s = 2 + a * 26; RINGF.location = (0, -1, .9); RINGF.scale = (s, s, max(.1, 6 * (1 - a)))
    closeup = 2.45 <= t < 3.7
    cp = F.CAM.location.copy(); F.drift(t * 2.5, 0, cp)
    for o, _ in F.LEAVES: o.hide_render = True
    if closeup: clear_front(); burst(t, 2.5, 30)
    # the whirlpool and everything caught in it
    FUNNEL.hide_render = False; VPHASE.outputs[0].default_value = -swirl_t * 7.5
    for i, (o, r) in enumerate(SWIRL):
        a = r[0] * 6.283 + swirl_t * (1.5 + r[1] * 1.6)
        rad = 5.5 + r[2] * 9.0 + (slam * (t - 3.96) * 3 if t > 3.96 else 0)
        z = (r[3] * 16 + swirl_t * (1.0 + r[4] * 2.0)) % 16
        o.location = (math.cos(a) * rad, math.sin(a) * rad * .8, z)
        o.rotation_euler = (a * 2 + r[5] * 6, r[4] * 6 + swirl_t * 5, a + math.pi / 2)
        s = .5 + r[5] * .7; o.scale = (s, s, s)
        o.hide_render = math.sin(a) < 0 and (abs(o.location.x) < 6.5 or closeup)
    for i, (o, r) in enumerate(INKS[:34]):
        a = r[0] * 6.283 + swirl_t * (.9 + r[1])
        rad = 7 + r[2] * 6
        pos = (math.cos(a) * rad, abs(math.sin(a)) * rad * .7 + 1, r[3] * 11)
        F.set_puff(o, pos, 2.0 + r[4] * 2.5, (0.09, 0.004, 0.03) if i % 2 else (0.012, 0.001, 0.008), .6, r[5] * 6 + swirl_t * 2)
    if not closeup:
        for i, e in enumerate(FLIPS):
            a = ((swirl_t * 2.3 + (i // 2) / 5 + .1 * (i % 2)) % 1.0) * math.pi
            e.rotation_euler = (0, -a if i % 2 else -(math.pi - a), 0)
            for o in e.children: o.hide_render = False
    for tb, e, t0, side, i in MORE:
        p = smooth(t0 - .05, t0 + .5, t)
        c = tb.update(swirl_t * 3, .35, p, offs=(side * 1.6 * slam * 0, 0, -slam * (1.6 if i < 4 else 2.4) * (1 - .5 * smooth(4.3, 5.0, t))), phase=i * 1.9)
        if c is None: continue
        tip = c[-1]; e.location = (tip[0], tip[1] - .5, tip[2])
        lean = side * (.55 if i < 4 else .28)
        e.rotation_euler = (0, lerp(lean, side * 2.5, slam * (1 - smooth(4.35, 4.9, t))) if i < 4 else lean, 0)
        s = .62 * smooth(t0 + .15, t0 + .5, t); e.scale = (s, s, s)
        for o in e.children: o.hide_render = s < .05 or closeup

SCENES = {"p2": scene_p2, "p3": scene_p3}
def render(part, f, path=None):
    SCENES[part](f / FPS)
    F.S.render.resolution_percentage = 100; F.C.samples = 5
    F.S.render.filepath = path or os.path.join(rawdir(part), "%04d.png" % f)
    bpy.ops.render.render(write_still=True)

# ================================================================ captions, title, sound, video
INFO = {"p2": dict(line="“Ink everywhere!”", title="PHASE 2 · ANGRY", sub="INK EVERYWHERE", voice="kraken_ph2.wav", trim=(.45, 1.9), at=1.02, tt=4.4,
                   shocks=((1.06, .5, .55, 1.0), (4.4, .5, .5, .7)), col=(255, 60, 120), glow=(200, 0, 60), cap=(150, 215, 255)),
        "p3": dict(line="“Drown in your own mistakes!”", title="PHASE 3 · FURIOUS", sub="THE WHOLE NOTEBOOK TURNS ON YOU", voice="kraken_ph3.wav", trim=(.5, 2.1), at=2.52, tt=4.22,
                   shocks=((2.5, .5, .58, 1.0), (3.96, .5, .7, .9)), col=(255, 176, 60), glow=(210, 40, 0), cap=(255, 190, 150))}

def picture(job):
    import post as P
    from PIL import Image, ImageDraw, ImageFilter
    np = P.np
    part, i = job; I = INFO[part]; t = i / FPS
    n = min(i, COUNT - 1)
    im = Image.open(os.path.join(rawdir(part), "%04d.png" % n)).convert("RGB")
    zoom = 1 + max(0, i - COUNT + 1) / HOLD * .02
    if zoom > 1:
        w, h = im.size; dw, dh = w * (1 - 1 / zoom) / 2, h * (1 - 1 / zoom) / 2
        im = im.crop((int(dw), int(dh), int(w - dw), int(h - dh)))
    im = im.resize((P.W, P.PH), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 60, 2))
    a = P.glow(im)
    if part == "p3": a = P.rays(a, t * 2, .14 if not 2.2 < t < 3.7 else 0, (255, 110, 90))
    for when, cx, cy, st in I["shocks"]:
        for delay, k in ((0.0, 1.0), (.17, .55)):
            if 0 <= t - when - delay < .8: a = P.shockwave(a, t - when - delay, P.W * cx, P.PH * cy, st * k)
    a = a * P.VIG * P.smooth(-.25, .15, t)
    cv = Image.new("RGBA", (P.W, P.H), (0, 0, 0, 255))
    cv.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (0, P.TOPY))
    P.text(cv, I["title"].split(" · ")[1], 32, 19, .7, track=9, fill=I["col"])
    end = I["at"] + (I["trim"][1] - I["trim"][0]) + .5
    P.text(cv, I["line"], P.H - P.TOPY + 28, 28, P.window(t, I["at"] - .1, end, .12, .3), "DejaVuSerif.ttf", I["cap"])
    k = P.smooth(I["tt"], I["tt"] + .2, t)
    if k > 0:
        band = np.zeros((P.PH, P.W), np.float32); band[P.PH - 180:] = np.linspace(0, 1, 180)[:, None] ** .7 * 180 * k
        sh = Image.new("RGBA", (P.W, P.PH), (8, 0, 10, 0)); sh.putalpha(Image.fromarray(band.astype(np.uint8))); cv.alpha_composite(sh, (0, P.TOPY))
        s = 1 + .3 * (1 - P.smooth(I["tt"], I["tt"] + .25, t))
        P.text(cv, I["title"], P.TOPY + P.PH - 118, int(56 * s), k, track=8, glowc=I["glow"])
        P.text(cv, I["sub"], P.TOPY + P.PH - 42, 17, k, track=6, fill=(255, 230, 230))
    d = findir(part); os.makedirs(d, exist_ok=True)
    cv.convert("RGB").save(os.path.join(d, "%04d.jpg" % i), quality=93)

def roar(m, at, P, base, g=1.0):
    np = P.np; d = 1.1; t = P.tt(d)
    f0 = base + base * .45 * np.sin(np.pi * np.clip(t / d, 0, 1) ** .6) + 9 * np.sin(2 * np.pi * 15 * t)
    ph = 2 * np.pi * np.cumsum(f0) / P.SR
    for det, pan in ((1.0, -.4), (1.013, .4), (.5, 0)):
        saw = sum(np.sin(ph * det * h) / h * (1 + 2.6 * math.exp(-((h * base * det - 620) / 230) ** 2) + 1.3 * math.exp(-((h * base * det - 1250) / 320) ** 2)) for h in range(1, 24)).astype(np.float32)
        gur = (1 + .6 * np.sin(2 * np.pi * 27 * t + 3 * np.sin(2 * np.pi * 7 * t))).astype(np.float32)
        m.put(at, np.tanh(saw * gur * 1.2) * P.env(d, .035, .45), .34 * g, pan, .35)

def sound(part):
    import post as P
    np = P.np; I = INFO[part]; m = P.Mix((COUNT + HOLD) / FPS); P.sea(m, m.dur)
    if part == "p2":
        m.thump(0.02, 1.1, 44, 1.2); m.slide(0, 1.0, 90, 420, 1.3, 0, 16); m.whoosh(.05, 1.0, .8, 60, 900); m.bubbles(.1, .9, 40, .12)
        for k, at in enumerate(np.arange(0, 2.1, .2)): m.marimba(at, (146.8, 155.6)[k % 2], 1.5, (-1) ** k * .3)
        m.thump(1.06, 1.6, 36, 1.8); roar(m, 1.06, P, 120); m.put(1.06, P.noise(.8, 200, 6000) * P.env(.8, .004, .2, 4), .45, 0, .45)
        m.whoosh(1.9, 1.0, 1.2, 40, 500); m.bubbles(2.0, .7, 50, .1)
        for at in (2.72, 2.94): m.thump(at, .5, 40, .45)
        for k, at in enumerate((3.15, 3.36, 3.56, 3.74, 3.9, 4.02, 4.13, 4.22, 4.3, 4.36)):
            m.thump(at, .5 + k * .05, 70 - k * 3, .5, (-1) ** k * .6); m.marimba(at, 220 * 1.0595 ** k, 2.0, (-1) ** k * .6)
            m.put(at, P.noise(.12, 1200, 7000) * P.env(.12, .002, .05, 30), .25, (-1) ** k * .6, .4)
        m.thump(4.4, 1.6, 34, 2.0); m.brass(4.4, 1.2, [73.4, 77.8, 146.8, 220], 1.6, .02, .5)
        hush = [0, 2.3, 2.65, 3.1, 3.15, 9], [1, 1, .25, .25, 1, 1]
    else:
        m.thump(0.02, 1.2, 40, 1.4); m.whoosh(0, 1.3, 1.2, 80, 1800, -.5); m.whoosh(.7, 1.4, 1.0, 100, 2400, .5); m.whoosh(1.5, .9, .9, 100, 2000)
        for k, at in enumerate(np.arange(0, 2.15, .16)): m.marimba(at, (146.8, 174.6, 207.7, 174.6)[k % 4], 1.3 + k * .06, (-1) ** k * .35)
        for k in range(16): m.put(.1 + k * .12, P.noise(.09, 900, 6000) * P.env(.09, .004, .04, 25), .28, math.sin(k), .3)
        for k, at in enumerate((1.2, 1.34, 1.48, 1.6, 1.72, 1.84)):
            m.slide(at, .45, 140 + k * 25, 520 + k * 60, 1.0, (-1) ** k * .7, 12); m.thump(at, .5, 60, .5, (-1) ** k * .6)
        m.brass(1.2, 1.0, [73.4, 87.3, 103.8], 1.0, .5, .1)
        m.thump(2.5, 1.9, 34, 2.0); roar(m, 2.5, P, 138, 1.15); m.put(2.5, P.noise(.9, 200, 7000) * P.env(.9, .004, .2, 4), .55, 0, .45); m.bubbles(2.5, .9, 60, .12)
        m.whoosh(3.6, .35, 1.0, 300, 6000)
        m.thump(3.96, 1.9, 30, 2.0); m.thump(3.99, 1.1, 70, .8); m.put(3.96, P.noise(1.0, 300, 9000) * P.env(1.0, .002, .3, 4), .5, 0, .5)
        for k in range(6): m.bell(3.96 + k * .015, 196 * (1 + k * .41), 1.3, 1.6, -.7 + k * .28)
        m.brass(4.22, 1.3, [73.4, 103.8, 146.8, 207.7, 293.7], 1.5, .03, .5)
        hush = [0, 2.14, 2.22, 2.44, 2.49, 9], [1, 1, .1, .1, 1, 1]
    g = np.interp(np.arange(m.n) / P.SR, *hush).astype(np.float32)[:, None]; m.dry *= g; m.wet *= g
    P.TRIM[I["voice"]] = I["trim"]
    m.finish(os.path.join(HERE, "sound_%s.wav" % part), P.voice(I["voice"]), I["at"])

def post():
    import post as P
    from multiprocessing import Pool
    dst = os.path.join(P.ROOT, "assets", "cutscenes")
    for part in SCENES:
        sound(part)
        with Pool(4) as pool: pool.map(picture, [(part, i) for i in range(COUNT + HOLD)])
        subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", os.path.join(findir(part), "%04d.jpg"), "-i", os.path.join(HERE, "sound_%s.wav" % part),
            "-c:v", "libx264", "-preset", "slow", "-crf", "24", "-maxrate", "2600k", "-bufsize", "4000k", "-pix_fmt", "yuv420p", "-af", "volume=-1.2dB", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", "-shortest",
            os.path.join(dst, "kraken-%s.mp4" % part)])
        os.remove(os.path.join(HERE, "sound_%s.wav" % part))
        print(part, "video ok")

if __name__ == "__main__":
    mode = sys.argv[1]
    if mode == "post": post()
    else:
        build()
        if mode == "stills":
            part = sys.argv[2]
            for f in map(int, sys.argv[3:]):
                render(part, f, os.path.join(HERE, "still_%s_%04d.png" % (part, f))); print("STILL", part, f, flush=True)
        else:
            step, offs = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (1, 0)
            for part in sys.argv[2].split(","):
                os.makedirs(rawdir(part), exist_ok=True)
                for f in range(offs, COUNT, step):
                    p = os.path.join(rawdir(part), "%04d.png" % f)
                    if not os.path.exists(p):
                        render(part, f, p + ".tmp.png"); os.replace(p + ".tmp.png", p); print("FRAME", part, f, flush=True)
