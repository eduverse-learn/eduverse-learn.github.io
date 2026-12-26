"""The Scatterstorm's two phase films, played in the middle of a fight. Same city and bird as film.py.
   p2 "Scatter!": a sea-green sky, it spins into a tornado that rips the roofs off the city, then bursts out.
   p3 "No page goes home tonight!": the violet eye of the storm, binders torn open, lightning doubles its wings.
   python phases.py stills p2 0 60 ...  |  render p2 0 132 [step offset]  |  post p2"""
import os, sys, math, random, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
FPS = 24
LEN = {"p2": 132, "p3": 144}
def raw_dir(k): d = os.path.join(HERE, "raw", k); os.makedirs(d, exist_ok=True); return d

# ================================================================ scene
def build(which):
    global F, bpy, Vector, Euler, noise, S, X
    import bpy
    from mathutils import Vector, Euler, noise
    sys.path.insert(0, HERE)
    import film as F
    S = F.S; X = {}
    clamp, smooth, lerp, lin, TAU, PI, B = F.clamp, F.smooth, F.lerp, F.lin, F.TAU, F.PI, F.B
    rnd = random.Random(31)
    for o in [F.LIFT, F.beam, F.SUN_DISC] + F.STARS + [o for o, r in F.SPARKS]: o.hide_render = True
    for root, covers, fill, spine, lab in F.BIND:
        for o in F.all_of(root): o.hide_render = which == "p2"
        fill.hide_render = True

    # ---- angry brows in place of the calm ones
    headm = [o for o in F.HEAD.children if o.name.startswith("headm")][0]
    import bmesh
    bm = bmesh.new(); bm.from_mesh(headm.data); mi = list(headm.data.materials).index(F.m_db)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index == mi], context="FACES"); bm.to_mesh(headm.data); bm.free()
    brow_m = F.hm(0x151a44, .3, .0, coat=.6); rim_m = F.mat("browrim", (1, .5, .1), .4, emit=lin(0xff7a1a if which == "p2" else 0x66f0ff), estr=3.0)
    brows = []
    for s in (-1, 1):
        brows.append(F.make("brow", [(F.g_box(1.12, .27, .36, .05), brow_m), (F.g_box(1.12, .06, .38), rim_m, (0, .17, 0))], F.HEAD, (s * .52, .66, 1.1)))
    X["brows"] = brows

    # ---- eyes
    eb = F.m_eye.node_tree.nodes["Principled BSDF"]
    X["eye"] = eb
    eb.inputs["Base Color"].default_value = (.02, .02, .02, 1)

    # ---- shockwave rings
    ring_m = F.mat("ring", (1, .8, .4), .5, emit=lin(0x3affb8 if which == "p2" else 0xffa820), estr=2.2)
    X["rings"] = [F.make("ring", [(F.g_torus(1.0, .006 if i else .01, 6, 96), ring_m)], convert=False) for i in range(2)]

    # ---- sky and air
    def sky(stops, hi, lo):
        for el, (p, c) in zip(F.storm.color_ramp.elements, stops): el.color = (*c, 1)
        F.st1.node.inputs["B"].default_value = (*hi, 1); F.st2.node.inputs["B"].default_value = (*lo, 1)
    if which == "p2":
        sky([(0, (.006, .025, .025)), (0, (.055, .2, .165)), (0, (.012, .058, .066)), (0, (.002, .01, .018))], (.13, .34, .26), (.001, .009, .01))
        F.fc.inputs["B"].default_value = (.35, .85, .65, 1)
        for em in F.FOGS: em.inputs["Color"].default_value = (.022, .085, .08, 1)
        roofs = [o for o in list(S.collection.objects) if o.data in F.roof_me]
        roofs = sorted(roofs, key=lambda o: math.hypot(o.location.x, o.location.y))[:34]
        X["roofs"] = [(o, o.location.copy(), o.rotation_euler.copy(), [rnd.random() for _ in range(6)]) for o in roofs]
        books = []
        for i, col in enumerate((0xc0485a, 0x3f7fc0, 0x4ba070, 0xd0a04a, 0x7a5ab0)):
            ob = F.make("bk%d" % i, [(F.g_box(.9, 1.25, .26, .03), F.hm(col, .5, .05)), (F.g_box(.82, 1.27, .16), F.m_cream, (.06, 0, 0))])
            books.append(ob.data); bpy.data.objects.remove(ob)
        X["books"] = [(F.inst(books[i % 5]), [rnd.random() for _ in range(8)]) for i in range(150)]
    else:
        sky([(0, (.014, .004, .035)), (0, (.11, .035, .23)), (0, (.028, .009, .085)), (0, (.0015, .001, .01))], (.15, .055, .3), (.004, 0, .014))
        F.fc.inputs["B"].default_value = (.75, .5, 1.0, 1)
        for em in F.FOGS: em.inputs["Color"].default_value = (.05, .018, .115, 1)
        # the wall of the storm around its eye: a turning drum of cloud
        V, Fc = [], []
        for i in range(97):
            a = i / 96 * TAU
            for z in (-45, 34): V.append((math.cos(a) * 68, math.sin(a) * 68, z))
        for i in range(96): Fc.append([i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2])
        me = bpy.data.meshes.new("wall"); me.from_pydata(V, [], Fc)
        wm = bpy.data.materials.new("wall"); wm.use_nodes = True; t = wm.node_tree; t.nodes.clear()
        tc = t.nodes.new("ShaderNodeTexCoord"); mp = t.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (.035, .035, .11)
        t.links.new(tc.outputs["Object"], mp.inputs["Vector"])
        nz = t.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 1.0; nz.inputs["Detail"].default_value = 7; nz.inputs["Distortion"].default_value = 1.4
        t.links.new(mp.outputs[0], nz.inputs["Vector"])
        cr = t.nodes.new("ShaderNodeValToRGB"); e = cr.color_ramp.elements
        e[0].position = .42; e[0].color = (.012, .003, .035, 1); e[1].position = .72; e[1].color = (.2, .085, .42, 1)
        t.links.new(nz.outputs["Fac"], cr.inputs[0])
        sep = t.nodes.new("ShaderNodeSeparateXYZ"); t.links.new(tc.outputs["Object"], sep.inputs[0])
        def mrange(src, a, b, c=0.0, d=1.0):
            m = t.nodes.new("ShaderNodeMapRange"); m.interpolation_type = "SMOOTHSTEP"
            for k, v in zip(("From Min", "From Max", "To Min", "To Max"), (a, b, c, d)): m.inputs[k].default_value = v
            t.links.new(src, m.inputs["Value"]); return m.outputs[0]
        mul = t.nodes.new("ShaderNodeMath"); mul.operation = "MULTIPLY"
        t.links.new(mrange(nz.outputs["Fac"], .36, .6), mul.inputs[0]); t.links.new(mrange(sep.outputs["Z"], 6, 34, 1, 0), mul.inputs[1])
        em = t.nodes.new("ShaderNodeEmission"); tr = t.nodes.new("ShaderNodeBsdfTransparent"); ms = t.nodes.new("ShaderNodeMixShader"); out = t.nodes.new("ShaderNodeOutputMaterial")
        t.links.new(cr.outputs[0], em.inputs["Color"]); t.links.new(mul.outputs[0], ms.inputs[0]); t.links.new(tr.outputs[0], ms.inputs[1]); t.links.new(em.outputs[0], ms.inputs[2]); t.links.new(ms.outputs[0], out.inputs[0])
        me.materials.append(wm); wall = bpy.data.objects.new("wall", me); S.collection.objects.link(wall); X["wall"] = wall; X["wall_em"] = em
        star_m = F.mat("star", (.8, .85, 1), .5, emit=(.8, .85, 1.0), estr=5)
        ob = F.make("st", [(F.g_sph(1.0, 6, 4), star_m)]); sm = ob.data; bpy.data.objects.remove(ob)
        for i in range(260):
            a = rnd.uniform(-1.6, 1.6); el = rnd.uniform(.25, 1.25); d = 170; s = rnd.uniform(.09, .3)
            F.inst(sm, (math.sin(a) * math.cos(el) * d, math.cos(a) * math.cos(el) * d, math.sin(el) * d), scale=(s, s, s))
        # charged pages for its wings, and a second, longer row that grows behind
        elec = []
        for i in range(3):
            m = F.PAGE_MATS[i].copy(); t = m.node_tree; p = t.nodes["Principled BSDF"]
            for l in list(t.links):
                if l.to_socket == p.inputs["Emission Color"]: t.links.remove(l)
            p.inputs["Emission Color"].default_value = (*lin((0xffa800, 0x00b8ff, 0x8a2cff)[i]), 1); p.inputs["Emission Strength"].default_value = .55
            elec.append(m)
        X["elec"] = elec
        extra = []
        for o, base, i, s in F.FEATHERS:
            me2 = o.data.copy(); me2.materials[0] = elec[(i + 1) % 3]
            d = bpy.data.objects.new("grown", me2); S.collection.objects.link(d); d.parent = o.parent; extra.append((d, base, i, s))
        X["extra"] = extra
        arc_m = F.mat("arc", (.8, .95, 1), .5, emit=lin(0x4fdcff), estr=6)
        arcs = []
        for k in range(14):
            r = random.Random(70 + k); pts = [Vector((r.uniform(-.28, .28) if 0 < i < 7 else 0, r.uniform(-.28, .28) if 0 < i < 7 else 0, i / 7 - .5)) for i in range(8)]
            parts = []
            for a, b in zip(pts, pts[1:]):
                d = b - a; parts.append((F.g_cyl(.008, .008, d.length, 4), arc_m, (a + b) / 2, None, None, d))
            arcs.append(F.make("arc%d" % k, parts, convert=False))
        X["arcs"] = arcs

def place(o, loc, rot=(0, 0, 0), sc=1.0, show=True):
    o.hide_render = not show
    if show: o.location = loc; o.rotation_euler = rot; o.scale = (sc,) * 3

def bird(t, pos=(0, 0, 7), rot=(0, 0, 0), sc=1.0, spread=1.0, beat=0.0, vis=True, angry=1.0, beak=0.0, wing=1.0, crest=1.0):
    B, lerp = F.B, F.lerp
    F.BIRD.location = pos; F.BIRD.rotation_euler = rot; F.BIRD.scale = (sc,) * 3
    for w, s in F.WINGS:
        fold = 1 - spread
        w.rotation_euler = (0, -s * beat + s * fold * 1.25, -s * (beat * .8 + .05) - s * fold * .5)
        w.scale = (lerp(.55, 1, spread) * wing,) * 3
    F.TAIL.rotation_euler = (0, math.sin(t * 3) * .12, 0); F.TAIL.scale = (lerp(1, wing, .6),) * 3
    F.HEAD.rotation_euler = (.1 * angry, 0, math.sin(t * 1.7) * .08); F.HEAD.location = B((0, 2.6 + math.sin(t * 2) * .06, .8))
    for eg in F.EYES: eg.scale = (1, 1, lerp(1.0, .8, angry))
    for p, s in F.PUPS: p.location = B((-.03 * s * angry, -.03 * angry, .24)); p.scale = (lerp(1, .8, angry),) * 3
    for s, o in zip((-1, 1), X["brows"]):
        o.location = B((s * .52, lerp(.72, .52, angry), 1.14))
        o.rotation_euler = (0, -s * lerp(.3, .6, angry), s * .15)
    F.LOWBEAK.rotation_euler = (.6 * beak, 0, 0)
    for o, a in F.CREST:
        r_ = (1.25 + (3 - abs(a / .3)) * .14) * lerp(1, crest, .55); aa = a * lerp(1, 1.18, crest - 1)
        o.location = B((math.sin(aa) * r_, math.cos(aa) * r_, -.1 - abs(a / .3) * .09)); o.rotation_euler = (0, aa, 0); o.scale = (crest,) * 3
    for o, base, i, s in F.FEATHERS:
        o.matrix_basis = base @ F.Matrix.Rotation(math.sin(t * 14 + i * 1.3) * .05, 4, "Z"); o.hide_render = not vis
    for o in F.BIRD_OBJS:
        if o.type == "MESH" and not o.name.startswith("feat"): o.hide_render = not vis
    for o in X["brows"]: o.hide_render = not vis

def rain(t, pos, tgt, amount=1.0, speed=20.0, tilt=.35):
    c = pos + (tgt - pos).normalized() * 13
    for i, (o, r) in enumerate(F.RAIN):
        o.hide_render = i >= len(F.RAIN) * amount
        if not o.hide_render:
            o.location = (c.x - 13 + (r[0] * 26 + t * speed * tilt) % 26, c.y - 9 + r[1] * 22, c.z - 8 + (r[2] * 17 - t * (speed + r[3] * 7)) % 17)
            o.rotation_euler = (0, -tilt, 0)

def bolts(on):
    for i, o in enumerate(F.BOLTS): o.hide_render = i not in on

def ring(o, k, centre, r0, r1, tilt=0.0):
    show = 0 < k < 1
    o.hide_render = not show
    if show:
        rad = F.lerp(r0, r1, 1 - (1 - k) ** 2)
        o.location = centre; o.rotation_euler = (tilt, 0, 0); o.scale = (rad, rad, rad * max(.05, 1 - k))

def lights(key, key_c, rim, rim_c, rim2, rim2_c, moon=.6, flash=0.0, lamp=120):
    F.KEY.data.energy, F.KEY.data.color = key, key_c
    F.RIM.data.energy, F.RIM.data.color = rim, rim_c
    F.RIM2.data.energy, F.RIM2.data.color = rim2, rim2_c
    F.MOON.data.energy = moon; F.FLASH_L.data.energy = flash * 1.6; F.EVE.data.energy = 0; F.GOLD_L.data.energy = 0; F.LAMP_L.data.energy = lamp
    F.FLASH.outputs[0].default_value = flash * .7

def flashes(t, lst):
    v = 0.0
    for w, a in lst:
        d = t - w
        if 0 <= d < .8: v += a * math.exp(-d * 8) * (1 if not .09 < d < .15 else .3)
    return v

# ---------------------------------------------------------------- phase 2: the tornado
def twister(t, h, r1, r2, spin, grow=1.0):
    """A place in the tornado: h is height 0..1, r1 and r2 random."""
    rad = (.8 + h ** 1.6 * 11.0 + (r2 - .5) * 2.2) * grow
    z = -1.0 + h * 21.0
    a = r1 * F.TAU + spin * (7.5 - 3.5 * h)
    sway = math.sin(t * 2.3 + h * 4.5) * 2.2 * h
    return Vector((math.cos(a) * rad + sway, math.sin(a) * rad * .85, z)), a

def scene_p2(t):
    smooth, lerp, clamp, vl, PI = F.smooth, F.lerp, F.clamp, F.vl, F.PI
    A, Bm, C = 1.25, 2.3, 3.85                                  # shot boundaries: face, spin, tornado, burst
    fl = flashes(t, [(.12, .7), (1.3, .5), (2.4, .9), (3.0, .7), (3.9, .8), (4.9, .5)])
    spin = t * .6 + max(0, t - .9) ** 2 * .55 if t < C else C * .6 + (C - .9) ** 2 * .55 + (t - C) * 1.2
    angry = smooth(.12, .4, t)
    eb = X["eye"]
    eb.inputs["Emission Color"].default_value = (1.0, lerp(.82, .11, angry), lerp(.35, .0, angry), 1)
    eb.inputs["Emission Strength"].default_value = lerp(4, 1.7, angry)
    tb = t - C
    if t < A:
        bird(t, pos=(0, 0, 7 + .15 * math.sin(t * 9)), beat=math.sin(t * 13) * .2, angry=angry,
             beak=smooth(.12, .3, t) * (1 - .35 * abs(math.sin(t * 15))) * (1 - smooth(1.05, 1.22, t)), crest=1 + .35 * angry)
    elif t < Bm:
        k = smooth(A, Bm, t)
        turn = (t - A) ** 2 * 9.5
        bird(t, pos=(0, 0, 7 + 1.2 * k), rot=(0, 0, turn), spread=1 - .45 * smooth(1.6, Bm, t), beat=.25, angry=1, crest=1.35)
    elif t < C:
        bird(t, vis=False)
    else:
        k = 1 - (1 - clamp(tb / .55)) ** 3
        bird(t, pos=(0, lerp(1.5, -1.0, k), lerp(4.5, 7.3, k) + .2 * math.sin(tb * 6)), rot=(0, 0, (1 - k) * 9.0), sc=lerp(.45, 1.05, k),
             spread=smooth(0, .3, tb), beat=math.sin(tb * 7.5 + .8) * .3, angry=1, crest=1.35, wing=1.12,
             beak=smooth(.2, .35, tb) * (1 - smooth(1.0, 1.15, tb)))
    # pages and highlighters caught in it
    for i, (o, r) in enumerate(F.VORT):
        h = r[0]; show = True; sc = 1.15
        if t < A:
            a = r[1] * F.TAU + spin * 3
            rad = 5.5 + r[2] * 11
            p = Vector((math.cos(a) * rad, math.sin(a) * rad * .5 + 4.5, 2 + h * 16))
            rot = (t * 5 * r[5] + r[6] * 6, t * 4 * r[7], a)
            show = i < 190 and not (abs(p.x) < 4.5 and 6.5 < p.z < 13.5)    # nothing across its face
        elif t < C:
            p, a = twister(t, h, r[1], r[2], spin, smooth(.9, 2.6, t) * .75 + .25)
            rot = (spin * (2 + r[5] * 2) + r[6] * 6, spin * r[7] * 2, a + PI / 2)
            if t >= Bm: sc = 1.9
            if t < Bm:                                          # leave the spinning bird visible
                if p.y < 0 and abs(p.x) < 6 and r[4] > .12: show = False
        else:
            p0, a = twister(C, h, r[1], r[2], C * .6 + (C - .9) ** 2 * .55, 1.0)
            d = Vector((p0.x, p0.y - .5, p0.z - 7)).normalized()
            p = p0 + d * (8 + r[6] * 16) * (1 - math.exp(-tb * 2.4)) / 1.3 + Vector((0, 0, -.8 * tb * tb))
            rot = (tb * (3 + r[5] * 5) + r[6], tb * r[7] * 4, a)
            if p.y < -9: show = False
            sc = 1.1
        place(o, p, rot, sc, show)
    for i, (o, r) in enumerate(F.PENS):
        if t < A: p = Vector((math.cos(r[1] * 6 + spin * 3) * (6 + r[2] * 7), math.sin(r[1] * 6 + spin * 3) * 3 + 4, 4 + r[0] * 12)); a = r[1] * 6
        elif t < C: p, a = twister(t, r[0] * .9 + .05, r[1], r[2], spin * 1.1, smooth(.9, 2.6, t) * .75 + .25)
        else:
            p0, a = twister(C, r[0], r[1], r[2], C * .6 + (C - .9) ** 2 * .55)
            p = p0 + Vector((p0.x, p0.y, p0.z - 7)).normalized() * 18 * (1 - math.exp(-tb * 2.4))
        show = not (A <= t < Bm and p.y < 0 and abs(p.x) < 6) and p.y > -10 and not (t < A and abs(p.x) < 4.5 and 6.5 < p.z < 13.5)
        place(o, p, (spin * 3 + r[6] * 6, r[7] * 6, a), 2.0 if Bm <= t < C else 1.2, show)
    # roofs torn off the city, books sucked off the shelves
    for o, home, rot0, r in X["roofs"]:
        t0 = 1.9 + r[0] * 1.3
        if t < t0: o.location = home + Vector((0, 0, .25 * abs(math.sin(t * 25 + r[1] * 6)) * smooth(1.0, t0, t))); o.rotation_euler = rot0; continue
        k = smooth(t0, t0 + 1.7 + r[2], t)
        goal, a = twister(t, .3 + r[3] * .7, r[4], r[5], spin * .55, 1.35)
        p = home.lerp(goal, k) + Vector((0, 0, math.sin(k * PI) * 9 + 3 * smooth(t0, t0 + .3, t)))
        if tb > 0: p = p + Vector((p.x, p.y + 6, 0)).normalized() * 30 * (1 - math.exp(-tb * 1.8))
        d = t - t0
        o.location = p; o.scale = (1 - .5 * smooth(0, .5, k),) * 3; o.rotation_euler = (d * (1 + r[1] * 2), d * (r[2] * 3 - 1.5), rot0.z + d * 3)
    for i, (o, r) in enumerate(X["books"]):
        t0 = 1.7 + r[0] * 1.8
        show = t >= t0
        p = Vector((0, 0, 0))
        if show:
            a0 = r[1] * F.TAU; d0 = 14 + r[2] * 34
            home = Vector((math.cos(a0) * d0, math.sin(a0) * d0 * .8 + 4, -14 + r[3] * 8))
            k = smooth(t0, t0 + 1.5, t)
            goal, a = twister(t, r[4] * .85, r[5], r[6], spin, 1.1)
            p = home.lerp(goal, k)
            if tb > 0: p = p + Vector((p.x, p.y, p.z - 7)).normalized() * 22 * (1 - math.exp(-tb * 2.2))
            show = p.y > -12
        place(o, p, (t * 4 * r[5] + r[6] * 6, t * 5 * r[7], r[1] * 6), 1.0 + r[7] * .5, show)
    ring(X["rings"][0], tb / .9, (0, 0, 6.6), 1.5, 30, .12)
    ring(X["rings"][1], (tb - .18) / .95, (0, 0, 5.6), 1.0, 24, -.1)
    bolts({0} if .12 <= t < .3 else {2} if 2.4 <= t < 2.6 else {1} if 3.0 <= t < 3.18 else {0, 1} if C <= t < C + .2 else {3} if 4.9 <= t < 5.05 else set())
    # camera
    sh = lambda w, a, d=.5: F.shake_at(t, w, a, d)
    if t < A:
        k = smooth(0, A, t)
        pos, tgt = F.look(vl((2.0, -9.4, 8.8), (.5, -7.6, 9.5), k), (0, -1.2, 9.75), 31, 1.8, sh(.12, .3, .9) + .03, t, lerp(-.12, -.04, k))
        lights(900, (1.0, .82, .66), 2600, (.2, 1.0, .75), 2200, (1.0, .2, .55), .4, fl * .35)
    elif t < Bm:
        k = smooth(A, Bm, t)
        pos, tgt = F.look(vl((-1, -24, 6.0), (3, -22, 3.5), k), vl((0, 0, 7.2), (0, 0, 8.4), k), 30, None, sh(1.3, .2) + .06 * k, t, lerp(.03, .12, k))
        lights(1900, (1.0, .86, .72), 3200, (.2, 1.0, .75), 2600, (1.0, .2, .55), .5, fl)
    elif t < C:
        k = smooth(Bm, C, t)
        pos, tgt = F.look(vl((-26, -60, 21), (-12, -68, 6), k), vl((0, 0, 7), (0, 0, 8.5), k), 33, None, .16 + sh(2.4, .5), t, lerp(.13, -.06, k))
        lights(2600, (.85, 1.0, .9), 6000, (.2, 1.0, .75), 6000, (1.0, .25, .6), 1.6, fl, 200)
    else:
        k = smooth(C, 5.5, t)
        pos, tgt = F.look(vl((-3.5, -21.5, 2.2), (-1.4, -25, 3.8), k), vl((0, 0, 6.8), (0, 0, 6.4), k), 26, None, sh(C, .6, 1.0), t, lerp(-.1, 0, k))
        lights(2200, (1.0, .88, .75), 3000, (.2, 1.0, .75), 2600, (1.0, .22, .55), .7, fl)
    F.cam_d.clip_end = 1000
    rain(t, pos, tgt, 1.0, 24, .55)
    return pos

# ---------------------------------------------------------------- phase 3: the eye of the storm
def scene_p3(t):
    smooth, lerp, clamp, vl, PI = F.smooth, F.lerp, F.clamp, F.vl, F.PI
    A, Bm, C, D = 1.15, 2.2, 3.4, 4.6                           # sky, binders, charging, face, giant wings
    fl = flashes(t, [(.05, .8), (.7, .5), (1.15, .5), (2.28, 1.1), (2.75, .6), (3.45, .5), (4.62, .9), (5.3, .5)])
    charge = smooth(2.3, 3.3, t)
    eb = X["eye"]
    eb.inputs["Emission Color"].default_value = (lerp(1.0, .02, charge), lerp(.3, .55, charge), lerp(.02, 1.0, charge), 1)
    eb.inputs["Emission Strength"].default_value = lerp(2.2, 1.5, charge)
    wing = 1 + .62 * (smooth(2.45, 3.3, t) + .08 * math.sin(clamp((t - 3.0) / .4) * PI))
    crest = 1.25 + .45 * charge
    beak = smooth(3.45, 3.6, t) * (1 - smooth(5.3, 5.5, t)) * (.55 + .45 * abs(math.sin(t * 9)))
    if t < Bm: bird(t, pos=(0, 0, 7 + .35 * math.sin(t * 3) + (5.5 if t >= A else 0)), beat=math.sin(t * 6) * .24, angry=1, crest=crest, wing=wing)
    elif t < C:
        jolt = math.exp(-max(0, t - 2.28) * 4) if t >= 2.28 else 0
        bird(t, pos=(math.sin(t * 61) * .12 * jolt, 0, 7 + .8 * charge), beat=math.sin(t * 7) * .12 - .1 * charge, angry=1, crest=crest, wing=wing)
    elif t < D: bird(t, pos=(0, 0, 7), beat=math.sin(t * 7) * .1, angry=1, crest=crest, wing=wing, beak=beak)
    else: bird(t, pos=(0, 0, 7.4 + .2 * math.sin(t * 4)), beat=math.sin((t - D) * 4.6 + 1.2) * .24, angry=1, crest=crest, wing=wing, beak=beak)
    # feathers light up one after another; the second row grows
    elec = X["elec"]
    for o, base, i, s in F.FEATHERS:
        lit = t >= 2.35 + i * .07
        want = elec[i % 3] if lit else F.PAGE_MATS[i % 3]
        if o.data.materials[0] != want: o.data.materials[0] = want
    for d, base, i, s in X["extra"]:
        g = smooth(2.6 + i * .05, 3.05 + i * .05, t)
        d.hide_render = g <= .02
        d.matrix_basis = F.Matrix.Rotation(s * .11 * g, 4, "Y") @ F.Matrix.Translation((0, .14, 0)) @ base @ F.Matrix.Diagonal((1 + .15 * g, 1, lerp(.3, 1.42, g), 1)) @ F.Matrix.Rotation(math.sin(t * 13 + i) * .05, 4, "Z")
    # binders: rattle, then tear open
    for b, (root, covers, fill, spine, lab) in enumerate(F.BIND):
        t0 = 1.42 + (b * 7 % 5) * .09
        d = max(0.0, t - t0); rattle = math.sin(t * 55 + b * 2) * .045 * smooth(.6, 1.3, t) * (d == 0)
        root.location = (F.BX[b], .25, F.DTOP + abs(rattle)); root.rotation_euler = (0, rattle, 0)
        out = 1 - math.exp(-d * 2.2)
        for o, sx in zip(covers, (-1, 1)):
            o.location = (sx * (.33 + out * (3.0 + b * .2)), -sx * out * .8, out * (2.0 + (b % 3)) + d * .5); o.rotation_euler = (d * 3 * sx, sx * (.2 * (d > 0) + d * 4), d * 2); o.hide_render = t > 3.4
        spine.location = (0, -.75 - out * 2.2, out * .8); spine.rotation_euler = (d * 4, d * 2, d * (b - 2)); spine.hide_render = t > 3.4
        lab.location = (0, -.81 - out * 3.0, 1.5 + out * 2.0); lab.rotation_euler = (d * 3, d * (b - 2) * 2, d * 4); lab.hide_render = t > 3.4
        fill.hide_render = d > 0 or t > 3.4; fill.scale = (1, 1, 1.85)
    for i, (o, r) in enumerate(F.VORT):
        show = True; sc = 1.0
        a = r[1] * F.TAU + t * (1.1 + r[3] * .5)
        ringp = Vector((math.cos(a) * (19 + r[2] * 15), math.sin(a) * (15 + r[2] * 12) + 6, -3 + r[0] * 22))
        rot = (t * (2 + r[5] * 3) + r[6] * 6, t * r[7] * 3, a)
        p = ringp
        if i < 150:                                              # these burst out of the binders
            b = i % 5; t0 = 1.42 + (b * 7 % 5) * .09 + r[4] * .5
            if t < t0: show = False
            else:
                d = t - t0
                start = Vector((F.BX[b] + (r[2] - .5) * .4, .25 + (r[3] - .5), F.DTOP + 1.4))
                burst = start + Vector(((r[6] - .5) * 9, (r[7] - .35) * 6, 3 + r[5] * 9)) * (1 - math.exp(-d * 2.0))
                p = burst.lerp(ringp, smooth(.7, 2.2, d))
                sc = .8 + .3 * r[2]
        if p.y < -7 or (t >= C and p.y < 2 and abs(p.x) < 14 and p.z < 18): show = False
        place(o, p, rot, sc, show)
    for i, (o, r) in enumerate(F.PENS):
        a = r[1] * F.TAU + t * 1.6
        if i < 14:                                               # highlighters circle close, charged
            p = Vector((math.cos(a) * (8 + r[2] * 4), math.sin(a) * 4 + 3, 3 + r[0] * 11))
        else: p = Vector((math.cos(a) * (18 + r[2] * 12), math.sin(a) * 14 + 6, r[0] * 20))
        show = not (C <= t < D) or p.y > 4
        place(o, p, (t * 3 + r[6] * 6, r[7] * 6, a), 1.2, show)
    # crackling arcs over its wings and crest
    rr = random.Random(int(t * 24) // 2 * 977 + 5)
    centre = Vector(F.BIRD.location)
    for k, o in enumerate(X["arcs"]):
        on = charge > .05 and rr.random() < (.75 if t >= 2.28 else 0)
        s = 1 if k % 2 else -1
        x = s * rr.uniform(1.6, 5.0 * wing); z = rr.uniform(-.5, 3.6) + abs(x) * .18
        p = centre + Vector((x, rr.uniform(-1.3, -.4), z)); L = rr.uniform(1.0, 3.0)
        if C <= t < D:                                           # in the close-up they stay round the face
            p = centre + Vector((s * rr.uniform(1.25, 2.1), rr.uniform(-1.6, -.9), rr.uniform(1.6, 4.3))); L = rr.uniform(.6, 1.3)
        o.hide_render = not on
        if on: o.location = p; o.rotation_euler = (rr.uniform(-.7, .7), rr.uniform(-1.4, 1.4), rr.uniform(0, 3)); o.scale = (L, L, L)
    tb = t - D
    ring(X["rings"][0], tb / 1.0, (0, 0, 7.0), 2, 36, .1)
    ring(X["rings"][1], (t - 2.3) / .8, (0, 0, 7.0), 1.5, 22, -.08)
    bolts({3} if .05 <= t < .25 else {1} if .7 <= t < .85 else {0, 1} if D <= t < D + .2 else {2} if 5.3 <= t < 5.45 else set())
    strike = X.get("strike")
    if strike is None:                                           # the bolt that hits it
        X["strike"] = strike = F.bolt(9, 0, .6, 40, 11.5)
    strike.hide_render = not (2.28 <= t < 2.55 and not 2.37 < t < 2.41 or 2.75 <= t < 2.87)
    X["wall"].rotation_euler = (0, 0, t * .22)
    X["wall_em"].inputs["Strength"].default_value = 1 + 1.6 * fl
    sh = lambda w, a, d=.5: F.shake_at(t, w, a, d)
    violet, gold, cyan = (.55, .25, 1.0), (1.0, .7, .25), (.25, .9, 1.0)
    if t < A:
        k = smooth(0, A, t)
        pos, tgt = F.look(vl((-9, -40, -6), (-2, -33, 2), k), vl((0, 0, 10), (0, 0, 9), k), 28, None, sh(.05, .4, .8), t, lerp(-.2, -.04, k))
        lights(2400, (.8, .72, 1.0), 4200, violet, 3200, gold, .7, fl)
    elif t < Bm:
        k = smooth(A, Bm, t)
        pos, tgt = F.look(vl((-5.0, -12.0, 6.4), (-2.6, -10.6, 5.0), k), vl((0, .2, 3.1), (0, .2, 3.3), k), 33, None, sh(1.45, .3, .8), t, lerp(.09, .02, k))
        lights(1100, (1.0, .84, .66), 2400, violet, 2000, gold, .6, fl, 260)
    elif t < C:
        k = smooth(Bm, C, t)
        pos, tgt = F.look(vl((3.0, -31, 4.5), (0, -34, 4.0), k), vl((0, 0, 8.2), (0, 0, 8.4), k), 30, None, sh(2.28, .7, .9) + sh(2.75, .3), t, lerp(.05, 0, k))
        lights(1500, (.82, .76, 1.0), 3400, violet, 2800, cyan, .5, fl * .8)
    elif t < D:
        k = smooth(C, D, t)
        head = centre + Vector((0, -1.2, 2.95))
        pos, tgt = F.look(vl((-1.7, -9.6, 9.0), (-.4, -8.3, 9.5), k), head, 27, 1.8, sh(C, .14) + .045, t, lerp(.11, .02, k))
        lights(520, (1.0, .82, .6), 1800, violet, 1500, cyan, .35, fl * .25)
    else:
        k = smooth(D, 6.0, t)
        pos, tgt = F.look(vl((4.5, -30, -2.5), (.5, -37, 0.5), k), vl((0, 0, 7.8), (0, 0, 7.6), k), 28, None, sh(D, .8, 1.1), t, lerp(.08, 0, k))
        lights(1500, (.9, .8, 1.0), 5000, violet, 4200, gold, .7, fl)
    rain(t, pos, tgt, .25 if t < C or t >= D else .1, 9, .15)    # it is calmer inside the eye
    return pos

def render(which, f, path, pct=100):
    S.cycles.adaptive_threshold = 0.1; S.cycles.samples = 8
    t = f / FPS
    F.CALM.outputs[0].default_value = 0; F.DARK.outputs[0].default_value = 1; S.view_settings.exposure = 0
    for mp, sp in ((F.MAP_A, .12), (F.MAP_B, .25)): mp.inputs["Rotation"].default_value = (0, 0, t * sp)
    (scene_p2 if which == "p2" else scene_p3)(t)
    S.render.resolution_percentage = pct; S.render.filepath = path
    bpy.ops.render.render(write_still=True)

# ================================================================ finishing
CARDS = {"p2": ("PHASE 2 · ANGRY", "“Scatter!”", 4.3, (.15, 2.85), (60, 235, 180), (190, 255, 232)),
         "p3": ("PHASE 3 · FURIOUS", "“No page goes home tonight!”", 4.85, (2.25, 5.9), (170, 90, 255), (240, 220, 255))}
VOICE_AT = {"p2": .15, "p3": 2.25}

def picture(job):
    which, i = job
    import post as P
    from PIL import Image, ImageFilter
    n = LEN[which]; t = i / FPS
    title, line, t_title, cap, gc, sub = CARDS[which]
    im = Image.open(os.path.join(raw_dir(which), "%04d.png" % i)).convert("RGB")
    im = im.resize((P.W, P.PH), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 60, 2))
    a = P.glow(im) * P.VIG * P.smooth(-.1, .12, t)
    cv = Image.new("RGBA", (P.W, P.H), (0, 0, 0, 255))
    cv.paste(Image.fromarray(a.clip(0, 255).astype("uint8")), (0, P.TOPY))
    P.text(cv, line, P.H - P.TOPY + 30, 30, P.window(t, cap[0], cap[1], .1, .2), "DejaVuSerif.ttf", sub)
    k = P.window(t, t_title, n / FPS + 1, .12, .1)
    s = 1 + .35 * (1 - P.smooth(t_title, t_title + .22, t))
    P.text(cv, title, P.TOPY + P.PH - 100, int(56 * s), k, track=8, glowc=gc, shadow=True)
    out = os.path.join(HERE, "fin", which); os.makedirs(out, exist_ok=True)
    cv.convert("RGB").save(os.path.join(out, "%04d.jpg" % i), quality=94)

def sound(which):
    import post as P, numpy as np
    rng = P.rng
    d_all = LEN[which] / FPS
    T = P.Track(d_all)
    if which == "p2":
        P.weather(T, [0, 1.2, 2.3, 3.8, 3.9, d_all], [.25, .35, .6, .7, .3, .18], [0, d_all], [.34, .3])
        T.boom(.1, 1.1, 40, 1.4); T.thunder(.12, .9, -.3); T.chirp(.18, .4, 900, 2100, 1.0, 0, 34, .1)
        T.pad(0, 2.4, [40, 47, 52, 55], 1.5, .05, .4, 7)
        # the tornado: a roar that climbs, mallets racing, paper and timber
        dd = 2.8; tt = P.tt(dd); swirl = (.6 + .4 * np.sin(2 * np.pi * np.cumsum(2.5 + 7 * tt / dd) / P.SR)).astype(np.float32)
        T.put(1.15, P.noise(dd, 180, 1600, .5) * swirl * ((tt / dd) ** .9).astype(np.float32) * P.env(dd, .1, .05), .6, 0, .2)
        T.put(1.15, P.sine(70 + 160 * (tt / dd) ** 2, dd) * ((tt / dd) ** 1.5).astype(np.float32) * P.env(dd, .1, .05), .14, 0, .3)
        a = 1.25; notes = [64, 67, 70, 71, 76, 79, 82, 83]
        while a < 3.75:
            T.pluck(a, notes[int(rng.integers(8))], 1.0, rng.uniform(-.8, .8)); a += max(.065, .15 - (a - 1.25) * .035)
        for k in range(200): T.flick(1.1 + 2.7 * rng.beta(1.6, 1.0), rng.uniform(.1, .3), rng.uniform(-1, 1))
        for k in range(18):
            a = 1.9 + rng.uniform(0, 1.8); T.put(a, P.noise(.12, 120, 1800) * P.env(.12, .002, .02, 30), rng.uniform(.15, .35), rng.uniform(-1, 1), .4)
        T.thunder(2.4, 1.1, .4); T.thunder(3.0, .7, -.5)
        # burst
        T.boom(3.86, 1.5, 34, 2.0); T.thunder(3.88, 1.0); T.whoosh(3.82, .8, 1.0, 250, 7000)
        for k in range(70): T.flick(3.88 + rng.gamma(1.4, .13), rng.uniform(.1, .36), rng.uniform(-1, 1))
        T.chirp(4.0, .55, 1100, 2400, 1.3, 0, 30, .08)
        T.pad(3.86, 1.65, [40, 52, 59, 64, 67], 1.9, .02, .4, 7)
        T.boom(4.3, 1.1, 44, 1.2)
        for m in (76, 79, 83): T.bell(4.32, P.hz(m), .8, 1.2, rng.uniform(-.5, .5))
        voice = "entropy_ph2.wav"
    else:
        P.weather(T, [0, 1.0, 2.2, 2.4, 3.4, 4.6, d_all], [.35, .15, .2, .4, .12, .4, .2], [0, 2.2, d_all], [.12, .08, .08])
        T.boom(.03, 1.4, 33, 2.2); T.thunder(.05, 1.1); T.thunder(.7, .6, .6)
        T.pad(0, 2.3, [37, 44, 49, 52, 56], 1.6, .08, .4, 7)
        for i, m in enumerate((61, 64, 68, 73)): T.pluck(.15 + i * .2, m, 1.2, -.5 + i * .33, 1.0)
        # binders rip
        for k in range(5):
            a = 1.42 + (k * 7 % 5) * .09
            T.put(a, P.noise(.22, 600, 8000) * (np.abs(np.sin(2 * np.pi * 55 * P.tt(.22)))).astype(np.float32) * P.env(.22, .003, .05, 8), .5, -.6 + k * .3, .3)
            T.boom(a, .35, 85, .4, -.6 + k * .3); T.pluck(a, 49 - k, 1.3, -.6 + k * .3, .7)
        for k in range(120): T.flick(1.45 + rng.gamma(1.6, .2), rng.uniform(.1, .3), rng.uniform(-1, 1))
        # the strike, then the charge: zaps and a note for every feather
        T.boom(2.28, 1.5, 30, 2.4); T.thunder(2.28, 1.4); T.thunder(2.75, .8, -.4)
        def zap(a, ln, g, pan):
            tt = P.tt(ln); buzz = np.sign(np.sin(2 * np.pi * rng.uniform(55, 140) * tt)).astype(np.float32)
            T.put(a, P.noise(ln, 1800, 11000) * buzz * P.env(ln, .002, .02, 9), g, pan, .3)
        for k in range(46): zap(2.3 + rng.uniform(0, 2.2), rng.uniform(.04, .14), rng.uniform(.08, .26), rng.uniform(-1, 1))
        for k in range(12): T.bell(2.35 + k * .07, P.hz(73 + k * 2), .55, .8, -.7 + k * .12)
        dd = 1.0; tt = P.tt(dd); T.put(2.4, P.sine(110 + 700 * (tt / dd) ** 2, dd) * ((tt / dd) ** 1.3).astype(np.float32) * P.env(dd, .05, .05), .13, 0, .4)
        T.pad(2.3, 2.3, [37, 49, 56, 61], 1.3, .6, .3, 6)
        for a in (3.45, 4.0): T.boom(a, .5, 42, .8)
        # the giant wings
        T.boom(4.6, 1.6, 30, 2.4); T.thunder(4.62, 1.2); T.whoosh(4.58, .9, 1.0, 100, 3500)
        for a in (4.75, 5.4): T.whoosh(a, .5, .6, 60, 700)
        T.chirp(5.55, .4, 800, 1700, .8, 0, 26, .12)
        T.pad(4.6, 1.4, [37, 49, 56, 61, 64, 68], 2.1, .02, .4, 7)
        for m in (73, 80, 85): T.bell(4.86, P.hz(m), .9, 1.2, rng.uniform(-.5, .5))
        voice = "entropy_ph3.wav"
    real = P.load_voice
    def trimmed(name):                                           # cut the silent tail
        v = real(name)
        if v is None: return None
        loud = np.where(np.abs(v) > np.abs(v).max() * .03)[0]
        return v[: loud[-1] + int(.08 * P.SR)]
    P.load_voice = trimmed
    T.mix(os.path.join(HERE, which + ".wav"), [(VOICE_AT[which], voice)], .15)
    P.load_voice = real

def post(which):
    import post as P
    from multiprocessing import Pool
    with Pool(4) as pool: pool.map(picture, [(which, i) for i in range(LEN[which])])
    sound(which)
    dst = os.path.join(P.CUT, "entropy-%s.mp4" % which); wav = os.path.join(HERE, which + ".wav")
    for crf in (23, 24, 25, 26, 27, 28, 29, 30):
        subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", os.path.join(HERE, "fin", which, "%04d.jpg"), "-i", wav,
                               "-frames:v", str(LEN[which]), "-vf", "hqdn3d=1.5:1.5:4:4", "-c:v", "libx264", "-preset", "veryslow", "-crf", str(crf), "-pix_fmt", "yuv420p",
                               "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", "-shortest", dst])
        if os.path.getsize(dst) < 2_450_000: break
    os.remove(wav)
    print(dst, os.path.getsize(dst), "crf", crf)

if __name__ == "__main__":
    mode, which = sys.argv[1], sys.argv[2]
    if mode == "post": post(which)
    else:
        build(which)
        if mode == "stills":
            for f in map(int, sys.argv[3:]): render(which, f, os.path.join(HERE, "still_%s_%04d.png" % (which, f)), 60)
        else:
            first, last = int(sys.argv[3]), min(int(sys.argv[4]), LEN[which])
            step, off = (int(sys.argv[5]), int(sys.argv[6])) if len(sys.argv) > 6 else (1, 0)
            for f in range(first + off, last, step):
                p = os.path.join(raw_dir(which), "%04d.png" % f)
                if not os.path.exists(p): render(which, f, p + ".part.png"); os.replace(p + ".part.png", p)
