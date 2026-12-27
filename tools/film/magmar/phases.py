"""The Cramosaurus: the two films shown when it gets stronger in a fight (phase 2 "Angry", phase 3 "Furious").
The creature and the valley come from film.py; the pictures and sound plumbing come from post.py.
   FILM_WORK=<folder> python phases.py stills 2:0.3 3:4.0 ...    (phase:seconds)
   FILM_WORK=<folder> python phases.py render                     (skips frames that exist)
   FILM_WORK=<folder> python phases.py post                       (sound, captions, the two mp4 files)"""
import math, os, random, sys, subprocess
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
WORK = os.environ.get("FILM_WORK", os.path.join(HERE, "work"))
FPS = 24
DUR = {2: 5.6, 3: 6.0}
NF = {k: int(round(v * FPS)) for k, v in DUR.items()}

def scene():
    """Builds film.py's scene, then adds what only the phase films need."""
    import bpy, bmesh
    from mathutils import Vector, Matrix, Euler, noise
    import film as F
    S, C = F.S, F.C
    smooth, lerp, clamp, vl, mix3, pulse = F.smooth, F.lerp, F.clamp, F.vl, F.mix3, F.pulse
    F.ENT = 1000.0; F.STEPS = (-50.0, -50.0); F.RISE = -50.0; F.ROAR = -50.0
    T0 = 100.0
    rv = random.Random(77)

    # ------------------------------------------------ how it moves
    POSE = {"ph": 2}
    def state(t):
        u = t - T0; ph = POSE["ph"]
        s = dict(bury=0.0, crouch=0.0, neck=0.0, head=0.0, jaw=.1, lids=0.0, brow=1.2, heave=0.0, lift={"L": 0.0, "R": 0.0}, fwd=0.0,
                 arms=0.0, turn=0.0, lean=0.0, shakex=0.0, wag=1.6, cap=0.0, heat=1.0, fire=1.0, mugdown=0.0, back=0.0, gape=0.0, lunge=0.0, tremble=0.0)
        if ph == 2:
            jolt = pulse(u, .35, .15, .45)
            roar = smooth(3.02, 3.2, u) * (1 - smooth(4.25, 4.7, u))
            last = smooth(4.5, 4.75, u)
            s["heave"] = .5 + .5 * math.sin(u * 9)
            s["neck"] = -.18 * jolt + .1 * roar
            s["head"] = -.25 * jolt + .22 * roar - .1 * last
            s["lean"] = -.14 * jolt + .1 * roar
            s["jaw"] = .12 + .35 * jolt + .55 * roar + .42 * last
            s["gape"] = .8 * roar + .25 * last
            s["tremble"] = .8 * roar + .3 * last
            s["arms"] = max(jolt, roar, last)
            s["shakex"] = .035 * max(jolt, roar)
            s["lift"]["R"] = math.sin(clamp(u / .35) * math.pi)
            s["heat"] = 1.1 + .4 * smooth(1.5, 2.9, u)
        else:
            swell = smooth(1.5, 3.9, u)
            charge = smooth(4.3, 5.25, u)
            s["heave"] = .5 + .5 * math.sin(u * 11)
            s["neck"] = -.15 * pulse(u, .3, .2, .5) + .1 * charge
            s["head"] = .12 * smooth(.2, 1.0, u) - .2 * pulse(u, 1.8, .3, .5) + .05 * charge
            s["lean"] = .14 * charge
            s["head"] += .26 * smooth(4.3, 4.6, u)
            s["jaw"] = .1 + .3 * pulse(u, .5, .2, .5) + .12 * swell + .38 * smooth(4.25, 4.6, u)
            s["gape"] = .15 * swell + .55 * smooth(4.3, 4.7, u)
            s["tremble"] = .25 * swell + .75 * smooth(4.3, 4.6, u)
            s["arms"] = smooth(.2, .8, u)
            s["shakex"] = .015 + .025 * charge
            s["fwd"] = -4.0 + 9.0 * charge ** 1.2 if u >= 4.3 else 0.0
            for k, side in enumerate("RLRL"):
                x = clamp((u - 4.3 - k * .24) / .24)
                s["lift"][side] = max(s["lift"][side], math.sin(x * math.pi))
            s["heat"] = 1.2 + .5 * swell
        return s
    F.state = state

    # ------------------------------------------------ the book volcano (phase 2)
    VC = Vector((-13.0, 40.0, 0.0))
    VOLC = []
    def vol(o): VOLC.append(o); return o
    H = 0.0
    for k in range(13):
        rad = 21.0 - k * 1.45; n = max(5, int(math.tau * rad / 4.3))
        th = 1.0
        for i in range(n):
            a = i / n * math.tau + k * .37 + rv.uniform(-.05, .05)
            if math.cos(a) > .35 and k < 11: continue                      # the far side is never seen
            o = vol(F.obj(F.cliffs[rv.randrange(6)], "vb"))
            o.location = VC + Vector((math.sin(a) * rad, math.cos(a) * rad, H + 1.05 + rv.uniform(-.15, .15)))
            o.rotation_euler = (rv.uniform(-.08, .08), rv.uniform(-.08, .08), -a + rv.uniform(-.2, .2))
            o.scale = (.8 * rv.uniform(.85, 1.1), .9 * rv.uniform(.85, 1.1), th * 1.25 * rv.uniform(.85, 1.05))
        H += 1.95
    TOP = VC + Vector((0, 0, H))
    M_MELT = F.principled("melt", (.2, .04, 0), .5, emit=(1.0, .25, .01), estr=7)
    o = vol(F.obj(F.ball_mesh(1.0, M_MELT, 3), "vcr")); o.location = TOP; o.scale = (4.2, 4.2, 1.0)
    for i in range(7):                                                      # lava running down the pages
        a = math.pi + (i - 3) * .42 + rv.uniform(-.1, .1); pts = []
        for j in range(15):
            q = j / 14; rad = lerp(2.8, 23.2, q); aa = a + rv.uniform(-.07, .07) + math.sin(q * 7 + i) * .05
            pts.append(VC + Vector((math.sin(aa) * rad, math.cos(aa) * rad, lerp(H + .5, .6, q))))
        for j in range(14):
            bm = bmesh.new(); d = pts[j + 1] - pts[j]; nn = d.cross(Vector((0, 0, 1))).normalized()
            w1 = .85 * (1 - j / 18) * rv.uniform(.7, 1.3); w2 = w1 * .85
            vs = [bm.verts.new(p) for p in (pts[j] + nn * w1, pts[j] - nn * w1, pts[j + 1] - nn * w2, pts[j + 1] + nn * w2)]
            bm.faces.new(vs); vol(F.obj(F.mesh_from(bm, "lr", (M_MELT,)), "lr"))

    VLIGHT = F.light("vlight", "AREA", (1.0, .45, .12), 0, (-14, 17, 30), 8, (-13, 38, 8))

    # ------------------------------------------------ burning highlighters, paper, books flung from the crater
    def pen_mesh(name, col):
        m = F.principled(name, col, .3, emit=col, estr=1.6, coat=.5)
        bm = bmesh.new()
        F.add_box(bm, .34, 1.25, .26, (0, 0, 0), 0, .1); F.add_box(bm, .36, .46, .28, (0, -.82, 0), 1, .08)
        F.add_box(bm, .2, .2, .16, (0, .72, 0), 1, .03); F.add_box(bm, .13, .2, .1, (0, .9, 0), 0, .02)
        F.add_box(bm, .07, .5, .05, (.19, -.7, 0), 1, .02)
        return F.mesh_from(bm, name, (m, F.M_DARK))
    pens = [pen_mesh("penY", (1.0, .85, .02)), pen_mesh("penG", (.15, 1.0, .15)), pen_mesh("penP", (1.0, .06, .4))]
    HL = [(F.obj(pens[i % 3], "hl"), [rv.random() for _ in range(9)]) for i in range(54)]
    burnt = F.principled("burnt", (.5, .35, .15), .8, emit=(1.0, .4, .05), estr=.8)
    bpaper = F.sheet_mesh(.6, .8); bpaper.materials[0] = burnt
    BP = [(F.obj(bpaper, "bp"), [rv.random() for _ in range(9)]) for i in range(70)]
    BOMB = [(F.obj(F.book_mesh(1.5, .42, 1.1, F.M_COVER[i % 5]), "bk"), [rv.random() for _ in range(9)]) for i in range(34)]
    FLAME = F.Pool(170, F.TONGUE, 21)        # flames on falling things and the back
    BACK = F.Pool(80, F.TONGUE, 25)
    PILLAR = F.Pool(150, None, 22)           # the eruption
    SOOT = F.Pool(34, None, 23)

    # ------------------------------------------------ rivers of glowing ink (phase 3)
    M_INK = F.principled("inklava", (.02, .004, .08), .25, emit=(.18, .04, 1.0), estr=6)
    M_INKC = F.principled("inkcore", (.1, .02, .1), .3, emit=(1.0, .12, .75), estr=6)
    RIV = []
    def ribbon(a, b, w1, w2, z, m):
        d = b - a; nn = Vector((-d.y, d.x, 0)).normalized(); bm = bmesh.new()
        vs = [bm.verts.new(p + Vector((0, 0, z))) for p in (a + nn * w1, a - nn * w1, b - nn * w2, b + nn * w2)]
        bm.faces.new(vs); return F.obj(F.mesh_from(bm, "rv", (m,)), "rv")
    def river(start, ang, total, width, dist0, zz):
        p = start.copy(); dist = 0.0
        while dist < total:
            step = rv.uniform(.9, 1.7); a = ang + rv.uniform(-.65, .65)
            q = p + Vector((math.sin(a) * step, math.cos(a) * step, 0))
            w1 = width * (1 - dist / total) + .08; w2 = width * max(0, 1 - (dist + step) / total) + .06
            RIV.append((ribbon(p, q, w1, w2, zz, M_INK), dist0 + dist))
            RIV.append((ribbon(p, q, w1 * .28, w2 * .28, zz + .03, M_INKC), dist0 + dist))
            if width > .4 and rv.random() < .4: river(q, a + rv.choice((-1, 1)) * rv.uniform(.8, 1.3), rv.uniform(3, 7), width * .5, dist0 + dist + step, zz + .004)
            p = q; dist += step
    for k in range(9):
        a = k * math.tau / 9 + rv.uniform(-.2, .2)
        river(Vector((math.sin(a) * 2.6, math.cos(a) * 2.6, 0)), a, rv.uniform(17, 30), rv.uniform(.7, 1.15), 0.0, .07 + k * .006)
    drop_me = F.ball_mesh(1.0, M_INKC, 1)
    drop_me2 = F.ball_mesh(1.0, M_INK, 1)
    DROPS = [(F.obj(drop_me if i % 2 else drop_me2, "dr"), [rv.random() for _ in range(7)]) for i in range(260)]

    # ------------------------------------------------ the burning clock behind it (phase 3)
    CLOCK = []
    CC = Vector((-2.2, 10.5, 9.5))
    def disc_mesh(r, depth, m, seg=64):
        bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=depth)
        bmesh.ops.rotate(bm, verts=bm.verts, matrix=Matrix.Rotation(math.pi / 2, 3, "X")); return F.mesh_from(bm, "disc", (m,))
    M_FACE = F.principled("clockface", (.2, .06, .02), .7, emit=(1.0, .24, .02), estr=.5)
    M_MARK = F.principled("clockmark", (.015, .004, .002), .6)
    M_RIMC = F.principled("clockrim", (.25, .03, 0), .4, emit=(1.0, .2, .005), estr=2)
    def cadd(me, loc, ang=0.0):
        o = F.obj(me, "ck"); CLOCK.append(o); return o
    FACE = cadd(disc_mesh(8.2, .5, M_FACE), CC)
    RIMS = [cadd(F.torus_mesh(8.4, .55, M_RIMC, n=72), CC), cadd(F.torus_mesh(7.0, .14, M_MARK, n=72), CC)]
    MARKS = [cadd(F.box_mesh(.34 if i % 3 else .7, .2, 1.2 if i % 3 else 2.0, M_MARK, .05), CC) for i in range(12)]
    HANDS = [cadd(F.box_mesh(.62, .2, 4.6, M_MARK, .1), CC), cadd(F.box_mesh(.38, .2, 6.8, M_MARK, .08), CC), cadd(disc_mesh(.8, .5, M_RIMC, 24), CC)]
    RING = F.Pool(130, F.TONGUE, 24)

    HEADG = ("head", "upper", "lower", "brow-1", "brow1", "eye-1", "eye1", "lid-1", "lid1", "cap")
    PLATEG = [n + e for n in F.PLATES for e in ("", "-1", "1")]
    front = Vector((math.sin(F.YAW), -math.cos(F.YAW), 0)); side = Vector((math.cos(F.YAW), math.sin(F.YAW), 0))
    cover_col = tuple(F.bsdf(F.M_COVER[0]).inputs["Emission Color"].default_value)

    def set_scene(ph, u):
        POSE["ph"] = ph; t = T0 + u
        s = F.place_creature(t)
        p2 = ph == 2
        # ---- it transforms: the head swells, the back plates grow
        def about(g, k):
            c = F.GM[g] @ Vector((0, 0, 0))
            return Matrix.Translation(c) @ Matrix.Diagonal((k, k, k, 1)) @ Matrix.Translation(-c)
        hk = 1.06 if p2 else 1.1 + .42 * smooth(1.5, 3.9, u) * (1 + .03 * math.sin(u * 14))
        hm = about("head", hk)
        for o, g, l in F.PARTS:
            if g in HEADG: o.matrix_world = hm @ o.matrix_world
        for j, name in enumerate(F.PLATES):
            lit = smooth(1.6 + j * .24, 1.8 + j * .24, u) if p2 else 1.0
            pk = 1.15 + .75 * lit + .2 * pulse(u, 1.8 + j * .24, .1, .2) if p2 else 1.5
            pm = about(name, pk)
            for o, g, l in F.PARTS:
                if g in (name, name + "-1", name + "1"): o.matrix_world = pm @ o.matrix_world
        def hw(p): return hm @ F.world_of("head", p)
        face = hw((0, .72, 1.55))
        # ---- hide what belongs to the other film, and film.py's own extras
        for o in VOLC: o.hide_render = not p2
        for o in CLOCK: o.hide_render = p2
        for o, r in F.LOOSE and [(x[0], 0) for x in F.LOOSE]: o.hide_render = False
        for o in F.TICKS: o.hide_render = True
        F.sun_ball.hide_render = True
        for o, r in F.RAIN: o.hide_render = True
        for pool in (F.BREATH, F.BODYFIRE, F.STEAM, F.SMOKE):
            for o, r in pool.items: o.hide_render = True
        for i, (o, home, yaw, tilt, day, k, r) in enumerate(F.LOOSE):
            hop = 0.0
            for when in ((.35, 3.05) if p2 else (.3, 1.7, 4.35)):
                dt = u - when - r * .08
                if 0 <= dt < .9: hop += max(0, 4.0 * dt - 6 * dt * dt) * (.5 + r)
            o.matrix_world = Matrix.LocRotScale(home + Vector((0, 0, hop)), (Euler((tilt[0] + hop * r, tilt[1], yaw + hop)).to_matrix() @ Matrix.Rotation(math.pi / 2, 3, "X")).to_quaternion(), Vector((1, 1, 1)))
        # ---- camera
        def sh(when, amt, d=.5): return amt * math.exp(-(u - when) / (d / 3)) if u >= when else 0
        closeup = False
        if p2:
            if u < 1.5:                                  # the book volcano blows
                k = smooth(0, 1.5, u)
                F.look(vl((-6.0, -28, 1.4), (-4.2, -24, 1.2), k), vl((.2, 4, 10.6), (.2, 3, 11.0), k), 27, None, .05 + sh(.35, .55, .9), t, lerp(-.07, -.03, k))
            elif u < 3.0:                                # its back plates catch fire one by one
                k = smooth(1.5, 3.0, u); c = F.world_of("plate1")
                pos = c + side * lerp(15.5, 14.0, k) - front * lerp(8.5, 6.5, k) + Vector((0, 0, lerp(.5, 2.0, k)))
                F.look(pos, c + Vector((0, 0, 1.0)), 36, 1.8, .07 + sum(sh(1.8 + j * .24, .12, .25) for j in range(4)), t, lerp(.06, .02, k))
            elif u < 4.5:                                # the face, filling the frame
                closeup = True; k = smooth(3.0, 4.5, u)
                d = (front * .93 - side * .36).normalized()
                F.look(face + d * lerp(13.4, 11.4, k) + Vector((0, 0, -1.3)), face + Vector((0, 0, .9)), 42, .5, .06 + sh(3.12, .35, .6), t, lerp(-.08, -.02, k))
            else:                                        # the whole burning valley, and the name
                k = smooth(4.5, 5.6, u)
                F.look(vl((-13, -26, 1.8), (-15, -29, 2.2), k), vl((-4.0, 3, 10.5), (-4.0, 3, 11.0), k), 26, None, .06 + sh(4.5, .4, .7), t, -.035)
        else:
            if u < 1.6:                                  # the floor splits
                k = smooth(0, 1.6, u)
                F.look(vl((-12, -17, 20), (-9, -19, 24), k), vl((0, -1.0, 2.0), (0, -1.5, 1.0), k), 26, None, .09 + sh(.3, .45, .8), t, lerp(.12, -.02, k))
            elif u < 3.2:                                # the clock burns up behind it
                k = smooth(1.6, 3.2, u)
                F.look(vl((5.5, -27, 1.3), (3.6, -23, 1.2), k), vl((-.6, 2, 8.0), (-.7, 2, 8.6), k), 30, None, .06 + sh(1.75, .35, .6), t, lerp(.05, .0, k))
            elif u < 4.3:                                # the head, swelling
                closeup = True; k = smooth(3.2, 4.3, u)
                d = (front * .9 + side * .43).normalized()
                F.look(face + d * lerp(14.0, 11.6, k) + Vector((0, 0, -1.6)), face + Vector((0, 0, .25)), 52, .6, .04 + .08 * k, t, lerp(.09, .03, k))
            else:                                        # it charges the lens
                closeup = True; k = smooth(4.3, 6.0, u)
                if "face" not in POSE:
                    now = face.copy(); F.place_creature(T0 + 5.4); POSE["face"] = about("head", 1.52) @ F.world_of("head", (0, .7, 1.8))
                    return set_scene(ph, u)
                at = POSE["face"]
                F.look(at + front * 16.0 + Vector((0, 0, -3.2)), at + Vector((0, 0, .7)), lerp(34, 43, k), None,
                       .12 + sum(sh(4.55 + i * .24, .3, .25) for i in range(4)), t, -.05 + .025 * math.sin(u * 9))
        q = F.CAMQ[0]; cam = F.cam
        def clear(o):
            if not closeup: return
            ray = face - cam.location; far = ray.length + 2.5; ray.normalize()
            v = o.location - cam.location; along = v.dot(ray)
            if along < far and (v - ray * along).length < max(1.0, along * .34): o.hide_render = True
        # ---- sky, haze, colours of the fire inside it
        flick = 1 + .2 * noise.noise(Vector((t * 8, 5, 0)))
        if p2:
            cols = ((1.0, .42, .02), (.5, .11, .004), (.09, .018, .012), (.012, .004, .008)); cloud = (.035, .008, .004); haze = (.36, .1, .008)
        else:
            cols = ((.12, .02, .42), (.04, .008, .2), (.012, .003, .075), (.002, .001, .016)); cloud = (.13, .012, .2); haze = (.055, .008, .17)
        boom = pulse(u, .35, .05, .5) if p2 else pulse(u, .3, .05, .5)
        for e, c, k in zip(F.SKYSTOPS, cols, (1, 1, .8, .4)): e.color = (c[0] + boom * .35 * k * p2, c[1] + boom * .12 * k, c[2] + boom * .4 * k * (not p2), 1)
        F.cmix.inputs["B"].default_value = (*cloud, 1)
        for m in F.FOGGED: m.node_tree.nodes["haze"].inputs["Color"].default_value = (*haze, 1)
        for o in F.STARS: o.hide_render = p2
        heat = s["heat"]
        for m in F.M_COVER:
            F.set_heat(m, (2.7 if p2 else 1.05) * heat * flick)
            F.bsdf(m).inputs["Emission Color"].default_value = cover_col if p2 else (1.0, .04, .55, 1)
        F.bsdf(F.M_LV).inputs["Emission Color"].default_value = (*(F.LAVA if p2 else (.9, .03, .7)), 1)
        F.bsdf(F.M_HOT).inputs["Emission Color"].default_value = (*((1.0, .2, .008) if p2 else (.7, .05, 1.0)), 1)
        F.bsdf(F.M_FURNACE).inputs["Emission Color"].default_value = (*((1.0, .16, .002) if p2 else (.6, .02, 1.0)), 1)
        F.bsdf(F.M_HORN).inputs["Emission Color"].default_value = (*((1.0, .45, .06) if p2 else (1.0, .08, .6)), 1)
        F.estr(F.M_LV, (2.0 if p2 else 1.0) * heat * flick); F.estr(F.M_HOT, 1.4 * heat); F.estr(F.M_HORN, 1.5); F.estr(F.M_FURNACE, 1.3 * flick); F.estr(F.M_THROAT, .25)
        F.bsdf(F.M_EYE).inputs["Emission Color"].default_value = (*((1.0, .66, .05) if p2 else (.0, .65, 1.0)), 1)
        F.bsdf(F.M_EYE).inputs["Base Color"].default_value = (*(F.lin(0xffdc5a) if p2 else (.01, .2, .4)), 1)
        F.estr(F.M_EYE, 7 + 5 * pulse(u, 3.1, .08, .3) if p2 else 1.7 + 2.0 * pulse(u, 3.5, .2, .5))
        catch = smooth(1.65, 2.6, u) if p2 else 1.0                      # the exam pages on its back catch fire
        sb = F.bsdf(F.M_SHEET)
        F.estr(F.M_SHEET, .22 + (.2 if p2 else .65) * catch * flick)
        tint = F.M_SHEET.node_tree.nodes.get("tint")
        if tint is None:
            nt = F.M_SHEET.node_tree; tint = F.N(nt, "ShaderNodeMix", data_type="RGBA", blend_type="MULTIPLY"); tint.name = "tint"
            tex = [n for n in nt.nodes if n.bl_idname == "ShaderNodeTexImage"][0]
            nt.links.new(tex.outputs["Color"], tint.inputs["A"]); nt.links.new(tint.outputs["Result"], sb.inputs["Emission Color"]); nt.links.new(tint.outputs["Result"], sb.inputs["Base Color"])
        tint.inputs["Factor"].default_value = catch
        tint.inputs["B"].default_value = (1.0, .2, .015, 1) if p2 else (.8, .08, 1.0, 1)
        lava = 1.35 if p2 else 1.0
        F.set_heat(F.M_GROUND, 2.4 * lava)
        gcol = [n for n in F.M_GROUND.node_tree.nodes if n.bl_idname == "ShaderNodeBsdfPrincipled"][0].inputs["Emission Color"]
        gcol.default_value = (*(F.LAVA if p2 else (.3, .03, 1.0)), 1)
        F.set_heat(F.M_VOLC, 2.6 if p2 else .6)
        F.bsdf(F.M_VOLC).inputs["Emission Color"].default_value = (*(F.LAVA if p2 else (.4, .03, 1.0)), 1)
        F.bsdf(F.M_CRATER).inputs["Emission Color"].default_value = (*((1.0, .25, .01) if p2 else (.5, .03, 1.0)), 1)
        F.estr(F.M_MELT if hasattr(F, "M_MELT") else M_MELT, (6 + 6 * boom) * flick)
        # the small cracks and the broken slabs round its feet
        for o, dist in F.GCRACKS: o.hide_render = not p2
        F.estr(F.M_GCRACK, 5.5)
        for o, a, d, r in F.HEAVE:
            x, y = math.sin(a) * d, math.cos(a) * d - .6
            jump = 0.0
            for when in ((.35, 3.05) if p2 else (.3, 1.7)):
                dt = u - when - r[0] * .1
                if 0 <= dt < 1.1: jump += max(0, 6 * dt - 7 * dt * dt) * (.5 + r[1] * 1.6)
            sz = .25 + r[2] * .7
            o.location = (x, y, sz * .05 + jump); o.scale = (sz * 1.3, sz, sz * .5); o.rotation_euler = ((r[4] - .5) + jump * r[0], r[5] - .5, a * 3)
            o.hide_render = False
        # ---- lights
        K, Fl, R1, R2, UP, VA, MO = F.KEY.data, F.FILL.data, F.RIM.data, F.RIM2.data, F.UP.data, F.VALLEY.data, F.MOUTH.data
        if p2:
            K.color = (1.0, .66, .4); K.energy = (2100 + 3500 * boom) * (.35 if closeup else .55 if 1.5 <= u < 3.0 else 1); Fl.color = (.36, .42, 1.0); Fl.energy = 800
            R1.color = (1.0, .34, .02); R1.energy = 7500; R2.color = (1.0, .1, .06); R2.energy = 3600
            UP.color = (1.0, .28, .02); UP.energy = 1100 * flick; VA.color = (1.0, .28, .02); VA.energy = 30000 + 60000 * boom
        else:
            K.color = (.62, .55, 1.0); K.energy = 1500 * (.6 if closeup else 1); Fl.color = (.1, .8, 1.0); Fl.energy = 1300
            R1.color = (1.0, .05, .6); R1.energy = 4200; R2.color = (.2, .1, 1.0); R2.energy = 4200
            UP.color = (.55, .05, 1.0); UP.energy = 700 * flick; VA.color = (.3, .04, 1.0); VA.energy = 17000
        F.MOUTH.location = hw((0, -.3, .9))
        MO.color = (1.0, .45, .08) if p2 else (.8, .1, 1.0); MO.energy = (250 if p2 else 90) * s["gape"] * flick + 10
        VLIGHT.data.energy = (16000 + 20000 * boom) * flick if p2 else 0; VLIGHT.hide_render = not p2
        F.SUNL.hide_render = F.MORN.hide_render = True; F.SUNL.data.energy = F.MORN.data.energy = 0
        for l in (F.MOUTH, F.UP, F.VALLEY): l.hide_render = l.data.energy < 1
        # ---- falling burning things
        fi = 0
        bi = 0
        for o, r in BACK.items: o.hide_render = True
        def flame(pos, size, col, alpha, roll=0.0, tall=1.8):
            nonlocal fi
            if fi >= len(FLAME.items): return
            o = FLAME.items[fi][0]; fi += 1
            F.put(o, pos, size, col, alpha, q, roll, tall);
            if not o.hide_render: clear(o)
        for o, r in FLAME.items: o.hide_render = True
        rain = smooth(.4, 1.1, u)
        for i, (o, r) in enumerate(HL):
            z = (r[0] * 19 - u * (5.5 + r[1] * 4)) % 19
            o.location = (-15 + r[2] * 30 + z * .1, -15 + r[3] * 29, z)
            o.rotation_euler = (r[4] * 6 + u * (r[5] - .5) * 7, r[6] * 6 + u * 2, r[7] * 6)
            o.scale = (1.15,) * 3
            o.hide_render = not p2 or i / len(HL) > rain or (o.location - cam.location).length < 10 or (abs(o.location.x) < 4.5 and -6 < o.location.y < 3)
            if p2: clear(o)
            if not o.hide_render:
                for j in range(2):
                    flame(o.location + Vector((0, 0, .55 + j * .5)), .46 - j * .12, F.fire_colour(.12 + j * .3), .85 - j * .25, math.sin(u * 9 + i + j) * .3)
        for i, (o, r) in enumerate(BP):
            z = (r[0] * 18 - u * (2.0 + r[1] * 1.8)) % 18
            o.location = (-17 + r[2] * 34 + math.sin(u * 2 + r[3] * 6) * 1.2, -14 + r[4] * 34, z)
            o.rotation_euler = (1.2 + math.sin(u * 3 + r[5] * 6), math.sin(u * 2 + r[6] * 6), r[7] * 6 + u * 2)
            o.hide_render = not p2 or i / len(BP) > rain or (o.location - cam.location).length < 10 or (abs(o.location.x) < 4.5 and -6 < o.location.y < 3)
            if p2: clear(o)
        for i, (o, r) in enumerate(BOMB):
            age = u - .35 - r[0] * (.25 if i < 22 else 3.5)
            a = math.pi + (r[1] - .5) * 3.6; v = 5 + r[2] * 14
            o.hide_render = not p2 or age < 0 or age > 3.2
            if o.hide_render: continue
            p = TOP + Vector((math.sin(a) * v * age, math.cos(a) * v * age, (9 + r[3] * 16) * age - 6.5 * age * age + 1))
            o.matrix_world = Matrix.LocRotScale(p, Euler((age * 4 * (r[4] - .5), age * 5 * (r[5] - .5), r[6] * 6)).to_quaternion(), Vector((1.4,) * 3))
            if p.z < .3 or (p - cam.location).length < 6: o.hide_render = True; continue
            for j in range(3):
                flame(p + Vector((0, 0, .5 + j * .8)), 1.1 - j * .25, F.fire_colour(.15 + j * .25), .9 - j * .2, math.sin(u * 8 + i) * .3)
        # ---- flames on the back plates and along the spine
        for j, name in enumerate(F.PLATES):
            lit = smooth(1.62 + j * .24, 1.82 + j * .24, u) if p2 else 1.0
            if lit <= .01: continue
            for k in range(14):
                age = (u * (1.7 + (k % 3) * .4) + k * .173 + j * .31) % 1.0
                sg = -1 if k % 2 else 1
                base = F.world_of(name, (sg * (.5 + (k % 4) * .28), .6 + (k % 3) * .35, -.25))
                pos = base + Vector((math.sin(u * 8 + k) * .15, 0, age * 2.3))
                if p2: pos += side * .9 - front * .3 + Vector((0, 0, .5))
                if closeup and (pos - cam.location).length < (face - cam.location).length + 1.0: continue
                o = BACK.items[bi][0]; bi += 1
                F.put(o, pos, (1.0 - age * .6) * (1 + .7 * pulse(u, 1.8 + j * .24, .08, .3) * p2), mix3((3.0, .7, .01), (.5, .03, .0), age) if p2 else mix3((2.4, .7, 3.0), (.25, .02, .9), age),
                      lit * math.sin(min(1, age * 1.15 + .08) * math.pi) * (.8 if p2 else .55), q, math.sin(u * 6 + k) * .25, 1.9)
        # ---- the eruption
        for i, (o, r) in enumerate(PILLAR.items):
            age = ((u - .35) / 1.25 - i / len(PILLAR.items) * 1.0) if u < 1.6 else ((u * .75 + i / len(PILLAR.items)) % 1.0)
            if not p2 or u < .35 or not 0 <= age < 1: o.hide_render = True; continue
            a = r[1] * math.tau; spread = r[2] ** .5 * (1.2 + age * 9)
            p = TOP + Vector((math.cos(a) * spread, math.sin(a) * spread * .5, age * (20 + r[3] * 8) * (1 - .3 * age) + 1))
            F.put(o, p, 2.0 + age * (3.4 + r[4] * 2), F.fire_colour(clamp(age * 1.0 + (r[5] - .5) * .25)), (1 - age ** 2) * .95 * clamp(age * 10 + .3), q, r[6] * 6 + u * (r[7] - .5) * 4)
        for i, (o, r) in enumerate(SOOT.items):
            age = (i / len(SOOT.items) + u * .2) % 1.0
            if not p2: o.hide_render = True; continue
            p = TOP + Vector(((r[0] - .5) * 9 - age * 20 * (r[1] - .3), r[2] * 5, 13 + age * 20))
            F.put(o, p, 3.5 + age * 9, mix3((.22, .045, .01), (.012, .006, .008), age), clamp(age * 5) * (1 - age) * .9 * smooth(.6, 1.4, u), q, r[3] * 6 + u * (r[4] - .5))
        # ---- embers
        for i, (o, r) in enumerate(F.EMBERS):
            z = (r[0] * 16 + u * (2.0 + r[1] * 3.5)) % 16
            o.location = (-17 + r[2] * 34 + math.sin(u * 2 + r[3] * 9), -12 + r[3] * 38, z)
            sz = (.02 + r[4] * r[4] * .045) * clamp(z * 2)
            o.scale = (sz, sz, sz * 2.2); o.hide_render = not p2;
            if p2: clear(o)
        # ---- ink rivers and drops
        for o, dist in RIV:
            o.hide_render = p2 or u < .12 + dist * .045
        F.estr(M_INK, (2.4 + 4 * boom) * flick); F.estr(M_INKC, 3.0 * (1 + .3 * math.sin(u * 7)))
        for i, (o, r) in enumerate(DROPS):
            life = .9 + r[0] * .7
            age = (u + r[1] * life) % life
            a = r[2] * math.tau; rad = 3.5 + r[3] ** .7 * 17
            z = max(0, (5 + r[4] * 9) * age - 7 * age * age)
            o.location = (math.sin(a) * rad, math.cos(a) * rad, z + .1)
            sz = .05 + r[5] * r[5] * .13
            o.scale = (sz, sz, sz * 1.7); o.hide_render = p2 or u < .35 or z < .05 or (o.location - cam.location).length < 5
            if not p2: clear(o)
        # ---- the clock
        if not p2:
            up = smooth(1.55, 2.3, u)
            c = CC + Vector((0, 0, (up - 1) * 17)); k = 1 + .1 * pulse(u, 2.3, .1, .3) + .12 * smooth(4.3, 5.5, u)
            def at(o, off=Vector((0, 0, 0)), rz=0.0):
                o.matrix_world = Matrix.Translation(c) @ Matrix.Diagonal((k, k, k, 1)) @ Matrix.Rotation(rz, 4, "Y") @ Matrix.Translation(off)
                o.hide_render = u < 1.5
            at(FACE); at(RIMS[1], Vector((0, -.4, 0))); at(RIMS[0], Vector((0, -.3, 0)))
            for o in RIMS: o.matrix_world = o.matrix_world @ Matrix.Rotation(math.pi / 2, 4, "X")
            for i, o in enumerate(MARKS): at(o, Vector((0, -.4, 6.0)), i / 12 * math.tau)
            spin = u * 3 + 7 * smooth(2.3, 6.0, u) ** 2 * 3
            at(HANDS[0], Vector((0, -.55, 2.0)), spin / 6); at(HANDS[1], Vector((0, -.75, 3.0)), spin); at(HANDS[2], Vector((0, -.8, 0)))
            F.estr(M_RIMC, 2.2 * flick); F.estr(M_FACE, (.2 + .35 * smooth(1.8, 2.4, u)) * flick)
            for i, (o, r) in enumerate(RING.items):
                a = i / len(RING.items) * math.tau
                age = (u * (1.4 + r[0]) + r[1]) % 1.0
                p = c + Vector((math.sin(a), 0, math.cos(a))) * (8.9 + age * 1.6 + r[2] * .5) * k + Vector((0, -.6, age * 1.6))
                F.put(o, p, (1.1 - age * .7) * (.6 + r[3] * .6), mix3((2.4, .65, .03), (.8, .02, .5), age), smooth(1.9, 2.5, u) * math.sin(min(1, age * 1.1 + .08) * math.pi) * .9, q, -a * .5 + math.sin(u * 6 + i) * .2, 1.8)
        else:
            for o, r in RING.items: o.hide_render = True
        # ---- dust rings
        events = ((.35, 0, -1.0), (3.05, 0, -2.0), (1.8, -2, 1.0)) if p2 else ((.3, 0, 0), (1.75, 0, 2.0), (4.4, 0, -3.0))
        for i, (o, r) in enumerate(F.DUST.items):
            when, cx, cy = events[i % 3]
            d = (u - when - r[0] * .06) / 1.1
            if not 0 <= d < 1: o.hide_render = True; continue
            a = r[1] * math.tau; rad = 2.5 + (1 - (1 - d) ** 2) * (13 + r[3] * 3)
            pos = Vector((cx + math.cos(a) * rad, cy + math.sin(a) * rad * .85, .4 + r[4] * .8 + d * 1.6))
            col = (.3, .08, .025) if p2 else (.12, .03, .28)
            F.put(o, pos, .7 + d * (1.3 + r[5]), col, (1 - d) * .6 * clamp(d * 14), q, r[7] * 6)
            if (pos - cam.location).length < 8: o.hide_render = True
            clear(o)

    def render(ph, u, path, scale=100):
        set_scene(ph, u)
        S.render.resolution_percentage = scale; C.samples = 8
        S.render.filepath = path
        bpy.ops.render.render(write_still=True)
    return render

# ---------------------------------------------------------------- captions, sound, encoding
def finish():
    import post as P
    from PIL import Image, ImageFilter
    smooth, window, SR = P.smooth, P.window, P.SR
    for ph in (2, 3):
        raw = os.path.join(WORK, "p%d" % ph); fin = os.path.join(WORK, "fin%d" % ph); os.makedirs(fin, exist_ok=True)
        have = sorted(int(n[:4]) for n in os.listdir(raw) if len(n) == 8 and n.endswith(".png"))
        n = NF[ph]; T = n / FPS
        for i in range(n):
            t = i / FPS
            near = min(have, key=lambda g: abs(g - i))
            im = Image.open(os.path.join(raw, "%04d.png" % near)).convert("RGB").resize((P.W, P.PH), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 60, 2))
            a = np.asarray(im, np.float32)
            if ph == 2:
                a = P.heat_haze(a, t, .55 * (1 - smooth(2.9, 3.0, t)) + .6 * smooth(4.5, 4.7, t))
                a = P.shockwave(a, t - .36); a = P.shockwave(a, t - 3.14)
            else:
                a = P.shockwave(a, t - .3); a = P.shockwave(a, t - 1.76); a = P.shockwave(a, t - 4.58)
            if ph == 2 and 1.5 <= t < 3.0: a = 255 * (np.clip(a / 255, 0, 1) ** 1.35) * .9     # hold back the glare of the burning pages
            a = P.glow(a) * P.VIG
            a = a * (.45 + .55 * smooth(0, .14, t)) * (1 - .9 * smooth(T - .18, T, t))
            cv = Image.new("RGBA", (P.W, P.H), (0, 0, 0, 255))
            cv.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (0, P.TOPY))
            cap = P.H - P.TOPY + 30; bold = "DejaVuSerif-Bold.ttf"
            if ph == 2:
                P.text(cv, "“Burn the midnight oil!”", cap, 30, window(t, 1.0, 4.45, .2, .2), bold, (255, 176, 92))
                k = smooth(4.55, 4.75, t); s = 1 + .22 * (1 - smooth(4.55, 4.85, t)); cx = P.W * .28
                P.text(cv, "THE CRAMOSAURUS", P.TOPY + 208, int(22 * s), k, track=7, fill=(255, 232, 200), cx=cx, shadow=True)
                P.text(cv, "PHASE 2 · ANGRY", P.TOPY + 244, int(44 * s), k, track=4, fill=(255, 244, 224), glowc=(255, 92, 0), cx=cx, shadow=True)
            else:
                P.text(cv, "“No sleep until it’s ALL in!”", cap, 30, window(t, 1.0, 5.1, .2, .2), bold, (236, 150, 255))
                k = smooth(5.0, 5.2, t); s = 1 + .22 * (1 - smooth(5.0, 5.3, t))
                P.text(cv, "THE CRAMOSAURUS", P.TOPY + 396, int(22 * s), k, track=7, fill=(240, 220, 255), shadow=True)
                P.text(cv, "PHASE 3 · FURIOUS", P.TOPY + 432, int(52 * s), k, track=6, fill=(255, 238, 255), glowc=(190, 20, 255), shadow=True)
            cv.convert("RGB").save(os.path.join(fin, "%04d.jpg" % i), quality=94)
        wav = os.path.join(WORK, "sound_p%d.wav" % ph)
        (sound2 if ph == 2 else sound3)(P, wav)
        out = os.path.join(P.ROOT, "assets", "cutscenes", "magmar-p%d.mp4" % ph)
        crf = 24
        while True:
            subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", os.path.join(fin, "%04d.jpg"), "-i", wav, "-c:v", "libx264", "-preset", "slow",
                                   "-crf", str(crf), "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", "-shortest", out])
            size = os.path.getsize(out); print(out, round(size / 1e6, 2), "MB, crf", crf, "rendered", len(have), "of", n)
            if size < 2.45e6 or crf >= 36: break
            crf += 2

def sound2(P, path):
    P.begin(DUR[2]); d = P.DUR; t = P.tt(d); put, rng = P.put, P.rng
    put(0, P.noise(d, 24, 110) * .3, .9, 0, .15); put(0, P.noise(d, 200, 1100, .6) * .12, .8, 0, .2)
    P.crackle(0, d, .7, 55)
    P.whoosh(0, .4, .5, 100, 1500); P.boom(.35, 1.3, 38, 2.2); P.crackle(.35, 1.0, 1.5, 110)
    P.brass(.35, .9, [73.4, 110, 146.8], 1.2); P.growl(.2, .8, 66, .5, ((480, 170), (950, 240)), 18)
    for i in range(14): P.whoosh(.5 + i * .34 + rng.uniform(0, .1), .4, .14, 700, 6000, rng.uniform(-.8, .8))     # things falling
    at = 0.0
    while at < d - .4:                                     # war drums
        P.drum(at, .8, 80, -.2); P.drum(at + .19, .5, 104, .3); at += .38
    for j in range(4):                                     # each back plate catches
        a = 1.7 + j * .24
        P.whoosh(a, .3, .55, 300, 4000, -.6 + .4 * j); P.boom(a + .1, .35, 55 + j * 8, .7); P.bell(a + .1, (293.7, 349.2, 440, 587.3)[j], 1.1, 1.0)
    P.brass(2.0, 1.0, [87.3, 130.8, 174.6], 1.0)
    P.boom(3.1, 1.2, 38, 1.6); P.growl(3.08, 1.35, 60, 1.0, ((430, 160), (900, 240)), 17); P.growl(3.1, 1.25, 91, .75, ((700, 220), (1350, 350)), 23)
    P.boom(4.55, 1.2, 41, 1.0); P.brass(4.55, 1.0, [73.4, 110, 146.8, 220, 293.7], 1.4); P.drum(4.55, 1.3, 70)
    P.master(path, os.path.join(P.VOICES, "magmar_ph2.wav"), 1.0, 3.25)

def sound3(P, path):
    P.begin(DUR[3]); d = P.DUR; put, rng = P.put, P.rng
    put(0, P.noise(d, 22, 100) * .35, .9, 0, .15)
    P.pad(0, d, [65.4, 98, 103.8], 1.5, .05, .4, 6)
    P.boom(.3, 1.3, 34, 2.0); P.crackle(.3, 1.3, 1.3, 90)
    for _ in range(70): P.bubble(rng.uniform(.3, 5.8), rng.uniform(.5, 1.3), rng.uniform(-.8, .8))
    at, gap, k = .1, .3, 0
    while at < 4.3:                                        # the clock racing
        P.tick(at, .8 + .15 * at, k % 2 == 1); at += gap; gap = max(.07, gap * .93); k += 1
    at = 0.0
    while at < 4.2:
        P.drum(at, .8, 68, 0); P.drum(at + .16, .5, 92, .25); at += .42
    P.whoosh(1.4, .7, .6, 80, 1800); P.boom(1.75, 1.1, 40, 1.6); P.bell(1.75, 146.8, 2.6, 2.6); P.bell(1.75, 207.7, 1.8, 2.4, .3)
    P.brass(1.75, 1.1, [65.4, 98, 138.6], 1.1); P.brass(3.2, 1.0, [69.3, 103.8, 146.8], 1.2)
    put(2.8, P.sine(np.linspace(180, 900, int(1.5 * P.SR)), 1.5) * (P.tt(1.5) / 1.5).astype(np.float32) ** 2, .07, 0, .5)    # the head swelling
    for i in range(4):                                     # it charges
        a = 4.42 + i * .24; P.boom(a, .7 + .15 * i, 36, .6, (-1) ** i * .4); P.crackle(a, .2, 1.0, 90)
    P.growl(4.4, 1.55, 55, 1.15, ((430, 160), (900, 240)), 19); P.growl(4.42, 1.5, 84, .9, ((700, 220), (1350, 350)), 27); P.growl(4.45, 1.4, 168, .45, ((1100, 300), (2400, 600)), 33)
    P.whoosh(4.4, 1.1, .7, 200, 5000)
    P.boom(5.05, 1.4, 38, .9); P.brass(5.05, .9, [36.7, 55, 73.4, 77.8], 1.8)
    P.master(path, os.path.join(P.VOICES, "magmar_ph3.wav"), 1.0, 3.9)

if __name__ == "__main__":
    import time
    mode = sys.argv[1]
    if mode == "post": finish()
    else:
        render = scene()
        if mode == "stills":
            for a in sys.argv[2:]:
                ph, u = a.split(":"); x = time.time()
                render(int(ph), float(u), os.path.join(WORK, "s%s_%s.png" % (ph, u)), int(os.environ.get("SCALE", "50")))
                print("STILL", a, round(time.time() - x, 1), flush=True)
        else:
            for ph in (2, 3): os.makedirs(os.path.join(WORK, "p%d" % ph), exist_ok=True)
            todo = [(ph, i) for ph in (2, 3) for i in range(NF[ph])]
            for ph, i in todo[0::2] + todo[1::2]:          # every other frame first, so both films exist early
                p = os.path.join(WORK, "p%d" % ph, "%04d.png" % i)
                if not os.path.exists(p):
                    x = time.time(); render(ph, i / FPS, p + ".part.png"); os.replace(p + ".part.png", p)
                    print("FRAME", ph, i, round(time.time() - x, 1), flush=True)
