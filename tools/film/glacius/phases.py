"""The Blank-Out's two phase films: whiteout (phase 2) and absolute zero (phase 3).
The creature and the frozen exam hall are imported from film.py; everything that changes is built here.
   python phases.py stills p2 10 60 ...  |  render p2  |  render p3  |  post
FILM_WORK=<folder> holds frames and sound (default: this folder)."""
import os, sys, math, random, wave, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.environ.get("FILM_WORK", HERE)
OUT = os.path.join(HERE, "..", "..", "..", "assets", "cutscenes")
FPS = 24
LEN = {"p2": int(5.6 * FPS), "p3": int(6.0 * FPS)}

def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def smooth(a, b, x):
    u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u)
def lerp(a, b, u): return a + (b - a) * u
def pop(t, at, d=.28):
    """0 to 1 with a small overshoot, starting at `at`."""
    u = clamp((t - at) / d); s = 1.9
    return 0.0 if u <= 0 else 1 + (s + 1) * (u - 1) ** 3 + s * (u - 1) ** 2
def hit(t, at, amt, dur=.45): return amt * math.exp(-(t - at) / (dur / 3)) if t >= at else 0.0

# ====================================================================== the pictures
def build(which):
    import bpy, bmesh
    from mathutils import Vector, Matrix, Euler, noise
    from PIL import Image, ImageDraw
    import film as F
    S = F.S; V = Vector; tr, rx, ry, rz, about = F.tr, F.rx, F.ry, F.rz, F.about
    p2 = which == "p2"
    R = random.Random(11 if p2 else 29)

    def bsdf(m): return m.node_tree.nodes["Principled BSDF"]
    def emit(m, strength, color=None):
        bsdf(m).inputs["Emission Strength"].default_value = strength
        if color: bsdf(m).inputs["Emission Color"].default_value = (*color, 1)
    def base(m, color): bsdf(m).inputs["Base Color"].default_value = (*color, 1)

    # ---- the sky
    nt = F.world.node_tree
    tc = nt.nodes.new("ShaderNodeTexCoord"); mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1.4, 1.4, 4.0) if p2 else (2.0, 2.0, 2.0)
    nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 2.4; nz.inputs["Detail"].default_value = 7; nz.inputs["Distortion"].default_value = 1.2
    ramp = nt.nodes.new("ShaderNodeValToRGB"); el = ramp.color_ramp.elements
    if p2: el[0].position = .34; el[0].color = (.12, .18, .27, 1); el[1].position = .72; el[1].color = (.5, .6, .7, 1)
    else:
        el[0].position = .45; el[0].color = (.0008, .0006, .004, 1); el[1].position = .78; el[1].color = (.03, .012, .1, 1)
    nt.links.new(tc.outputs["Generated"], mp.inputs["Vector"]); nt.links.new(mp.outputs[0], nz.inputs["Vector"])
    nt.links.new(nz.outputs["Fac"], ramp.inputs[0]); nt.links.new(ramp.outputs[0], F.bg.inputs["Color"])

    # ---- put away what belongs to the other films
    for o in S.collection.objects:
        if o.name.split(".")[0] in ("sheet", "desk", "pp", "bolt", "trail", "spk", "br", "tick", "maw", "throat", "jaw", "lip", "fang", "ring", "sh", "fly", "gc", "crack"):
            o.hide_render = True
    stars = [o for o in S.collection.objects if o.type == "MESH" and o.data is F.star_me]
    moon = [o for o in S.collection.objects if o.name.split(".")[0] == "moon"]
    for o in stars + (moon if p2 else []): o.hide_render = True
    pencil = [o for o, part, rest, r in F.PARTS if o.name.split(".")[0] == "pen"]

    def plain(name, loc=(0, 0, 0), mesh=None):
        o = bpy.data.objects.new(name, mesh); S.collection.objects.link(o); o.location = loc; return o
    def tinted(me, *mats):
        me = me.copy(); me.materials.clear()
        for m in mats: me.materials.append(m)
        return me

    spikes = [F.spike_mesh(1.0, 1.0, n) for n in (5, 6, 7)]
    M_RINGW = F.mat("ringw", (.6, .85, 1.0), .4, emit=(.45, .8, 1.0), estr=5)
    def rings(times, centre):
        out = []
        for w in times:
            o = plain("shock", mesh=tinted(F.ring_me, M_RINGW)); out.append((o, w))
        def move(t):
            for o, w in out:
                d = t - w
                o.hide_render = not (0 <= d < .7)
                if not o.hide_render:
                    r = 1.2 + d * 19
                    o.matrix_world = tr(*centre) @ Matrix.Diagonal((r, r, 1, 1))
        return move

    deb_me = [tinted(F.shard_me[i], F.M_ICE if i else F.M_DEEP) for i in range(3)]
    def debris(bursts, n=70):
        """Chunks of ice thrown up at (time, x, y, z, strength)."""
        out = [(plain("deb", mesh=deb_me[i % 3]), bursts[i % len(bursts)], [R.random() for _ in range(7)]) for i in range(n * len(bursts))]
        def move(t):
            for o, (w, x, y, z, amt), r in out:
                d = t - w
                o.hide_render = not (0 <= d < 1.3)
                if not o.hide_render:
                    a = r[0] * 6.28; sp = (1.5 + r[1] * 6) * amt
                    o.location = (x + math.cos(a) * sp * d, y + math.sin(a) * sp * d * .7, max(.06, z + (2 + r[2] * 7) * amt * d - 7 * d * d))
                    o.rotation_euler = (d * 9 * r[3], d * 8 * r[4], a)
                    o.scale = ((.5 + r[5] * 1.3) * (1 - smooth(.8, 1.3, d)),) * 3
        return move

    # ---- the body, posed by hand
    state = {"lean": 0.0, "head": 0.0, "crouch": 0.0, "arms": 0.0, "spread": 0.0, "shake": 0.0, "t": 0.0, "roar": 0.0}
    def pose(part, t=0):
        s = state; m = Matrix.Identity(4); side = -1 if part.endswith("L") else 1
        if part in F.UPPER or part == "pelvis": m = tr(0, 0, -s["crouch"]) @ m
        if part.startswith("leg"): m = tr(0, 0, -s["crouch"] * .55) @ m
        if part in F.UPPER:
            m = tr(noise.noise(V((s["t"] * 31, 2, 0))) * s["shake"], 0, math.sin(s["t"] * 3) * .035) @ m @ about(F.PIVOT["torso"], rx(s["lean"]))
        if part == "head": m = m @ about(F.PIVOT["head"], rx(s["head"])) @ tr(0, -.12 * s["roar"], .28)
        if part[:-1] in ("arm", "fore", "hand"):
            m = m @ about((side * 2.0, 0, 4.7), ry(-side * s["spread"]) @ rx(s["arms"]))
        return m
    F.pose = pose
    F.roar_amount = lambda t: state["roar"]

    def golem():
        for o, part, rest, r in F.PARTS:
            o.matrix_world = pose(part) @ rest
            o.hide_render = not p2 and o in pencil
        F.mouth.hide_render = state["roar"] > .03
        F.set_maw(0.0)

    def face(frost):
        """His face is a blank page now: the header and every line are gone, frost creeps in."""
        if state.get("face") == frost: return
        state["face"] = frost; state["new_face"] = True
        im = Image.new("RGB", (640, 720), (222, 236, 250)); d = ImageDraw.Draw(im); r = random.Random(8)
        ink = tuple(int(lerp(c, p, smooth(0, .6, frost))) for c, p in zip((40, 60, 100), (222, 236, 250)))
        d.text((104, 34), "EXAM PAPER", font=F.font("DejaVuSans-Bold.ttf", 44), fill=ink)
        for y in range(110, 720, 58):
            d.line([(20, y), (620, y)], fill=tuple(int(lerp(c, p, smooth(.2, 1, frost))) for c, p in zip((120, 152, 196), (214, 230, 248))), width=3)
        for k in range(int(260 * frost)):
            x = r.choice((r.gauss(0, 90), 640 - abs(r.gauss(0, 90)))); y = r.uniform(0, 720); L = r.uniform(8, 34)
            for a in (0, 1.05, 2.1):
                d.line([(x - math.cos(a) * L, y - math.sin(a) * L), (x + math.cos(a) * L, y + math.sin(a) * L)], fill=(168, 208, 244), width=2)
        d.rectangle([0, 0, 639, 719], outline=(190, 225, 255), width=20)
        p = os.path.join(WORK, "face_%s.png" % which); im.save(p); F.swap(F.M_FACE, p)

    # the floor, flakes and lamps
    flakes = F.FLAKES
    for o in (F.throat,): pass

    # ================================================================ phase 2: whiteout
    if p2:
        base(F.M_MOUNT, (.25, .33, .45)); emit(F.M_MOUNT, .55, (.22, .31, .43))
        base(F.M_FAR, (.35, .45, .57)); emit(F.M_FAR, .85, (.3, .4, .53))
        base(F.M_GROUND, (.09, .14, .22)); bsdf(F.M_GROUND).inputs["Roughness"].default_value = .28
        emit(F.M_FLAKE, .8, (.8, .9, 1.0))
        emit(F.M_ICE, .2); emit(F.M_DEEP, .22)
        F.KEY.data.energy = 1500; F.KEY.data.color = (.85, .92, 1.0); F.RIM1.data.energy = 2400; F.RIM2.data.energy = 1600
        F.TOP.data.energy = 1400; F.WARM.data.energy = 0; F.DESKL.data.energy = 0; F.DESKC.data.energy = 0

        M_WOODW = F.mat("warmwood", (.34, .14, .04), .4, coat=.5, emit=(.3, .11, .02), estr=.25)
        M_FROZ = F.mat("frozwood", (.42, .62, .82), .2, coat=1.0, emit=(.2, .42, .65), estr=.35, bump=.7, bscale=7)
        im = Image.new("RGB", (300, 400), (250, 232, 190)); d = ImageDraw.Draw(im); r = random.Random(4)
        for y in range(46, 380, 30):
            x = 24
            while x < 260:
                w = r.randrange(16, 52); d.line([(x, y), (min(x + w, 276), y)], fill=(24, 32, 66), width=11); x += w + 13
        pp = os.path.join(WORK, "written.png"); im.save(pp)
        M_WRIT = F.mat("written", (.8, .75, .6), .6, image=bpy.data.images.load(pp), estr=.3)
        M_BLANK = F.mat("blank", (.72, .82, .92), .45, emit=(.55, .72, .9), estr=.22, bump=.15, bscale=9)
        M_BEDGE = F.mat("bedge", (.12, .35, .65), .25, emit=(.1, .4, .8), estr=.6)

        warm, froz = [], []
        for me in F.desks:
            bm = bmesh.new(); bm.from_mesh(me)
            bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index > 1], context="FACES")
            w = bpy.data.meshes.new("warm"); bm.to_mesh(w); bm.free()
            w.materials.append(M_WOODW); w.materials.append(F.M_LEG); warm.append(w)
            froz.append(tinted(me, M_FROZ, M_FROZ, F.M_SNOW, F.M_ICE))
        desks = [(o, F.desks.index(o.data)) for o in S.collection.objects if o.type == "MESH" and o.data in F.desks]
        for y in (-6.1, -3.0, .1, 3.2, 6.3):                       # desks close round him too
            for x in (-7.6, -5.0, 5.0, 7.6):
                k = R.randrange(4); o = F.inst(F.desks[k], (x + R.uniform(-.2, .2), y, 0), (0, 0, R.uniform(-.14, .14))); desks.append((o, k))
        sheet_w, sheet_b = F.card_mesh(.92, .025, .64, .003), None
        sheet_b = tinted(sheet_w, M_BLANK, M_BEDGE); sheet_w = tinted(sheet_w, M_WRIT, M_WRIT)
        # card_mesh maps its picture on the y faces: lay the sheet flat
        DESKS = []
        for o, k in desks:
            when = .12 + clamp((o.location.y + 6.1) / 28) * 1.55
            sheets = []
            for me in (sheet_w, sheet_b):
                s = plain("paper", mesh=me); s.matrix_world = o.matrix_basis @ tr(0, -.02, 1.072) @ rx(-math.pi / 2); sheets.append(s)
            ice = []
            for i in range(3):
                q = plain("dice", mesh=tinted(spikes[i], F.M_ICE))
                q.location = o.location + V((R.uniform(-.8, .8), R.uniform(-.55, .55), 0))
                q.rotation_euler = (R.uniform(-.4, .4), R.uniform(-.4, .4), R.uniform(0, 6))
                ice.append((q, R.uniform(.1, .24), R.uniform(.7, 2.0)))
            DESKS.append((o, k, when + R.uniform(-.05, .05), sheets, ice))

        M_FRONT = F.mat("front", (.6, .85, 1.0), .4, emit=(.4, .75, 1.0), estr=3)
        front = plain("front", mesh=tinted(F.card_mesh(36, .5, .1, 0), M_FRONT, M_FRONT))

        # the flashcards in the air turn blank too
        F.storm_me.materials[0] = M_BLANK; F.storm_me.materials[1] = M_BEDGE

        # armour of blank pages, sprouting out of him
        ARMOUR = []
        page_me = {}
        def page(part, loc, w, h, at, rot=(0, 0, 0), hinge=-1.3):
            key = (round(w, 2), round(h, 2))
            if key not in page_me: page_me[key] = tinted(F.card_mesh(w, .06, h, .012), M_BLANK, M_BEDGE)
            o = plain("armour", mesh=page_me[key])
            ARMOUR.append((o, part, Matrix.LocRotScale(V(loc), Euler(rot), None), h, at, hinge))
        for row, (z, n) in enumerate(((3.05, 4), (3.6, 5), (4.55, 5))):        # chest scales, core left open
            for i in range(n):
                u = (i - (n - 1) / 2)
                if row == 2 or abs(u) > .6: page("torso", (u * .56, -1.02 - row * .05 - abs(i % 2) * .03, z), .62, .78, 1.55 + row * .13 + abs(u) * .06, (-.12, u * .1, 0))
        for s, side in ((-1, "L"), (1, "R")):
            for i in range(7):                                                # great fanned pauldrons
                a = s * (.0 + i * .27)
                page("shoulder" + side, (s * 1.8 + math.sin(a) * 1.25, -.45 + i * .1, 4.95 + math.cos(a) * 1.25), .72, 1.5 - i * .06, 1.75 + i * .07, (0, a, 0))
            for i in range(5):
                page("shoulder" + side, (s * (1.45 + i * .33), -.95, 4.75 - i * .12), .7, .8, 2.0 + i * .05, (-.35, s * (.2 + i * .17), 0))
            for i in range(6):                                                # forearm wraps
                page("fore" + side, (s * (2.62 + i * .08), -.86 - i * .03, 3.1 - i * .24), 1.0, .5, 2.2 + i * .06, (-.2, -s * .12 + (i % 2 - .5) * .25, s * .1))
            for i in range(3):
                page("fore" + side, (s * (3.3 + i * .05), -.2, 3.0 - i * .4), .12, .8, 2.45 + i * .06, (0, s * (1.0 + i * .2), 0))
            for i in range(3):
                page("leg" + side, (s * (1.05 + i * .03), -.75, 2.05 - i * .5), 1.05, .62, 2.05 + i * .09, (-.25, (i % 2 - .5) * .18, 0))
            for i in range(3):                                                # cheek guards
                page("head", (s * (.93 + i * .06), -.3 + i * .14, 6.1 - i * .34), .24, .72, 3.0 + i * .09, (0, s * (.2 + i * .16), s * .35))
        for i in range(13):                                                   # a high collar behind the head
            u = (i - 6) / 6.0
            page("head", (math.sin(u * 2.0) * 1.55, .55 - abs(u) * .2, 5.75 + math.cos(u * 2.0) * 1.45), .5, 1.5 - abs(u) * .4, 2.35 + abs(u) * .35, (0, u * 2.0, 0))

        SPIKES = []
        for i in range(150):
            ring = i % 3
            for _ in range(20):
                a = R.uniform(0, 6.283); d = (3.6, 5.4, 7.6)[ring] + R.uniform(-.6, .6)
                x, y = math.sin(a) * d, -math.cos(a) * d * .85
                if not (y < -1.5 and abs(x) < 2.6 + ring): break
            else: continue
            h = R.uniform(1.0, 2.0) + ring * .7
            o = plain("burst", mesh=tinted(spikes[i % 3], F.M_ICE if i % 4 else F.M_DEEP))
            tilt = Euler((0, R.uniform(.15, .5), math.atan2(y, x))).to_quaternion()
            SPIKES.append((o, V((x, y, 0)), tilt, R.uniform(.16, .34) * (1 + ring * .25), h, 4.22 + ring * .14 + R.uniform(0, .1)))
        ring_move = rings((4.22, 4.42), (0, -.4, .12))
        deb_move = debris([(4.24, -3.6, -1.5, .2, 1.1), (4.3, 3.6, -1.5, .2, 1.1), (4.4, 0, 3.5, .2, 1.4), (1.55, 0, -1.2, 3.8, .5)], 55)

        def frame(t):
            state.update(t=t, lean=.3 * (1 - smooth(1.4, 3.0, t)) - .1 * smooth(4.1, 4.35, t),
                         head=.25 * (1 - smooth(2.2, 3.0, t)) - .16 * smooth(3.55, 3.8, t) * (1 - smooth(4.05, 4.3, t)) - .15 * smooth(4.2, 4.4, t),
                         spread=.3 * smooth(1.6, 2.6, t) + .18 * pop(t, 4.15), arms=-.25 * smooth(1.6, 2.6, t),
                         crouch=.3 * (1 - smooth(1.5, 2.8, t)), shake=.04 * smooth(3.55, 3.8, t) * (1 - smooth(5.0, 5.4, t)) + .02 * smooth(1.5, 2, t),
                         roar=.62 * smooth(3.55, 3.75, t) * (1 - smooth(4.9, 5.4, t)))
            golem()
            flare = smooth(1.4, 2.4, t)
            emit(F.M_EYE, 9 + 8 * flare + hit(t, 3.55, 9, 1.2), (.1, .5, 1.0))
            for o in F.eyes: o.matrix_world = o.matrix_world @ tr(0, -.03, 0) @ Matrix.Diagonal((1.1, 1, 1.35 - .45 * smooth(2.9, 3.3, t), 1))
            emit(F.M_CORE, 2 + 4 * flare); F.CORE_L.data.energy = 60 + 140 * flare
            face(round(smooth(.5, 2.6, t), 2))
            for o, part, rest, h, at, hinge in ARMOUR:
                k = pop(t, at, .3)
                o.hide_render = k <= .02
                o.matrix_world = pose(part) @ rest @ tr(0, 0, -h / 2) @ rx(hinge * (1 - min(k, 1.15))) @ Matrix.Diagonal((max(k, .01), 1, max(k, .01), 1)) @ tr(0, 0, h / 2)
            for o, k, when, (sw, sb), ice in DESKS:
                on = t >= when
                o.data = froz[k] if on else warm[k]
                sw.hide_render = on; sb.hide_render = not on
                g = pop(t, when, .3)
                for q, rad, h in ice:
                    q.hide_render = g <= .02
                    q.scale = (rad, rad, max(.01, h * g)); q.location.z = h * g * .42
            front.hide_render = not (0 < t < 1.75)
            front.location = (0, -6.1 + clamp((t - .12) / 1.55) * 28, .06)
            # flying pages, whipped round him
            for i, (o, r) in enumerate(F.STORM):
                a = r[1] * 6.28 + t * (1.5 + r[2] * 1.5); rad = 5.2 + r[3] * 9
                o.location = (math.cos(a) * rad, math.sin(a) * rad * .75 + 2.5, .8 + r[4] * 9 + math.sin(t * 3 + r[5] * 6) * .3)
                o.rotation_euler = (t * (2 + r[5] * 3) + r[6] * 6, t * r[7] * 3, a)
                o.scale = (.8, .8, .8)
                o.hide_render = i % 2 == 1 or r[6] > smooth(0, 1.6, t) + .15
            for o, part, rest, delay in F.CRACKS: o.hide_render = True
            for o, start, tilt, rad, h, when in SPIKES:
                g = pop(t, when, .22)
                o.hide_render = g <= .02
                o.matrix_world = Matrix.LocRotScale(start + tilt @ V((0, 0, h * g * .4)), tilt, V((rad, rad, max(.01, h * g))))
            ring_move(t); deb_move(t)

        def camera(t):
            if t < 1.55:            # skimming the rows as the frost runs down them
                k = t / 1.55; k = lerp(k, smooth(0, 1, k), .5)
                F.look((lerp(-12.5, -9.5, k), lerp(-13.5, -9.5, k), lerp(7.8, 5.6, k)), (lerp(1.5, .3, k), lerp(2.5, 3.0, k), 1.6), 32, None, .03, t, lerp(-.05, 0, k))
            elif t < 3.25:          # the armour grows
                k = smooth(1.55, 3.25, t)
                F.look(V((4.4, -9.8, 1.9)).lerp(V((-1.6, -11.8, 3.0)), k), (0, -.3, lerp(4.3, 4.9, k)), 36, None, .025, t, lerp(.05, -.01, k))
            elif t < 4.18:          # face to face
                k = smooth(3.25, 4.18, t)
                F.look(V((1.3, -6.4, 5.55)).lerp(V((.35, -5.25, 5.85)), k), (0, -.5, 6.02), 55, 1.8, .012 + hit(t, 3.6, .09, .7), t, lerp(.07, .02, k))
            else:                   # the floor bursts
                k = smooth(4.18, 5.6, t)
                F.look(V((-2.0, -15.0, .8)).lerp(V((-.6, -18.0, 2.1)), k), (0, 0, lerp(3.6, 3.7, k)), 30, None, hit(t, 4.22, .45, .9) + .02, t, lerp(-.07, -.01, k))

        def snow(t):
            for i, (o, r) in enumerate(flakes):
                s = .02 + r[4] * r[4] * .05
                o.location = (((r[0] * 40 - t * (13 + r[3] * 9)) % 40) - 20, -9 + r[1] * 28, (r[2] * 12 - t * (2 + r[3] * 2)) % 12)
                o.rotation_euler = (0, .16, 0)
                o.scale = (s * 9, s * .7, s * .7)

    # ================================================================ phase 3: absolute zero
    else:
        for o in pencil: o.hide_render = True
        base(F.M_MOUNT, (.02, .02, .06)); emit(F.M_MOUNT, .5, (.012, .006, .04))
        base(F.M_FAR, (.01, .01, .04)); emit(F.M_FAR, .8, (.008, .004, .03))
        base(F.M_GROUND, (.004, .005, .014)); bsdf(F.M_GROUND).inputs["Roughness"].default_value = .08
        base(F.M_DEEP, (.008, .03, .14)); emit(F.M_DEEP, .12, (.05, .08, .4))
        emit(F.M_MOON, .5, (.4, .35, .9))
        emit(F.M_FLAKE, 1.3, (.8, .86, 1.0))
        F.KEY.data.energy = 260; F.KEY.data.color = (.35, .4, 1.0); F.RIM1.data.energy = 3200; F.RIM1.data.color = (.5, .85, 1.0)
        F.RIM2.data.energy = 2600; F.RIM2.data.color = (.35, .12, 1.0); F.TOP.data.energy = 600
        F.WARM.data.energy = 0; F.DESKL.data.energy = 0; F.DESKC.data.energy = 0
        CLOCKL = F.light("clockl", "AREA", (.55, .7, 1.0), 900, (0, 11, 13), 4, (0, 19, 10.6))
        face(1.0)
        emit(F.M_GOLD, 10, (.35, .7, 1.0)); base(F.M_GOLD, (.5, .8, 1.0))
        CY, CZ, CR = F.CY, F.CZ, F.CR
        hands = [(o, o.matrix_world.copy(), i) for i, o in enumerate(x for x in S.collection.objects if x.name.split(".")[0] == "hand")]
        STOP = .8
        M_CC = F.mat("ccrack", (.8, .9, 1.0), .4, emit=(.55, .8, 1.0), estr=7)
        CC = []
        for k in range(11):
            a = k * .571 + .25; prev = V((.3, 0, -.2)); dist = 0.0; r = random.Random(90 + k)
            while dist < CR + .9:
                step = r.uniform(.55, 1.1); a2 = a + r.uniform(-.6, .6)
                nxt = prev + V((math.sin(a2) * step, 0, math.cos(a2) * step)); d = nxt - prev
                th = .11 * max(.25, 1 - dist / (CR + 1.5))
                o = plain("cc", mesh=tinted(F.cyl_mesh(th, th * .7, d.length, 4), M_CC))
                m = Matrix.LocRotScale(V((0, CY - .42, CZ)) + (prev + nxt) / 2, d.to_track_quat("Z", "Y"), V((1, 1, 1)))
                CC.append((o, m, STOP + dist * .045)); prev = nxt; dist += step
        falling = [(plain("cf", mesh=tinted(F.shard_me[i % 3], F.M_RIM if i % 3 else F.M_CLOCK)), [R.random() for _ in range(6)]) for i in range(90)]

        CROWN = []                  # a mantle of long ice from his back and shoulders
        for s, side in ((-1, "L"), (1, "R")):
            for i in range(7):
                a = s * (.12 + i * .25)
                CROWN.append(("shoulder" + side, V((s * 1.6 + math.sin(a) * .8, .2 + (i % 2) * .25, 5.0 + math.cos(a) * .8)), a, .25, 2.9 - i * .2, .9 + i * .07 + R.random() * .1))
            for i in range(3):
                CROWN.append(("fore" + side, V((s * (3.1 + i * .05), -.3, 2.9 - i * .45)), s * (1.25 + i * .3), .17, 1.2, 1.7 + i * .08))
        for i in range(5):
            a = (i - 2) * .3
            CROWN.append(("head", V((math.sin(a) * .75, .35, 6.75 + math.cos(a) * .45)), a, .2, 2.1 - abs(i - 2) * .3, 1.2 + abs(i - 2) * .1))
        CROWN = [(plain("crown", mesh=tinted(spikes[i % 3], F.M_ICE)),) + c for i, c in enumerate(CROWN)]

        SLAM = 3.95
        WALL = []
        wall_me = [tinted(F.rock_mesh(1.0, .2, 70, 1), F.M_ICE), tinted(F.rock_mesh(1.0, .25, 71, 1), F.M_DEEP)]
        tall = [tinted(spikes[i], (F.M_ICE, F.M_ICE, F.M_DEEP)[i]) for i in range(3)]
        for row in range(11):
            y = -2.2 - row * 1.18
            when = SLAM + .2 + row * .125
            h = .8 + row * .38
            width = 4.2 + row * .28
            for i in range(13):
                x = (i / 12 - .5) * 2 * width + R.uniform(-.35, .35)
                o = plain("wall", mesh=tall[i % 3])
                q = Euler((R.uniform(.2, .62), R.uniform(-.28, .28), R.uniform(0, 6)), "XYZ").to_quaternion()
                hh = h * R.uniform(.6, 1.35) * (.75 if abs(x) < 1.2 and row < 5 else 1)
                WALL.append((o, V((x, y + R.uniform(-.4, .4), 0)), q, R.uniform(.34, .7), hh, when + R.uniform(0, .06)))
        CREST = [(plain("crest", mesh=tall[i % 3]), (i / 22 - .5) * 8 + R.uniform(-.2, .2), R.uniform(-.6, .6), R.uniform(1.9, 3.0) + (.35 if i % 4 == 0 else 0),
                  R.uniform(.22, .42), Euler((R.uniform(.12, .45), R.uniform(-.3, .3), R.uniform(0, 6))).to_quaternion()) for i in range(23)]
        M_AURA = F.mat("aura", (.7, .85, 1.0), .4, emit=(.55, .75, 1.0), estr=6)
        motes = [(plain("mote", mesh=tinted(F.shard_me[2], M_AURA)), [R.random() for _ in range(4)]) for i in range(90)]
        ring_move = rings((2.0, 2.45, SLAM, SLAM + .18), (0, -1.6, .14))
        deb_move = debris([(SLAM, -2.6, -2.6, .2, 1.3), (SLAM, 2.6, -2.6, .2, 1.3), (SLAM + .7, 0, -7.0, .4, 1.1), (SLAM + 1.2, 0, -11.5, .8, .9)], 55)

        def frame(t):
            up = smooth(2.85, 3.5, t); down = clamp((t - (SLAM - .16)) / .16) ** 2
            state.update(t=t, arms=lerp(lerp(-.12, -2.55, up), -.72, down), spread=.16 * smooth(.9, 2.0, t) * (1 - up) + .28 * up * (1 - down) - .08 * down,
                         lean=-.14 * smooth(1.6, 2.4, t) * (1 - down) - .12 * up * (1 - down) + .5 * down,
                         head=-.2 * smooth(1.7, 2.2, t) * (1 - down) - .34 * down, crouch=.85 * down,
                         shake=.02 + .045 * smooth(1.5, 2.6, t) * (1 - smooth(2.9, 3.3, t)) + hit(t, SLAM, .07),
                         roar=max(.5 * smooth(2.35, 2.6, t) * (1 - smooth(2.9, 3.1, t)), .85 * smooth(SLAM - .1, SLAM + .08, t)))
            golem()
            charge = smooth(1.0, 2.7, t)
            pulse = 1 + .16 * math.sin(t * 16) * charge
            emit(F.M_CORE, (1.6 + 3.6 * charge) * pulse, (.35, .68, 1.0)); F.CORE_L.data.energy = (50 + 130 * charge) * pulse
            F.core.matrix_world = F.core.matrix_world @ Matrix.Diagonal([(1 + .6 * charge) * pulse] * 3 + [1])
            emit(F.M_EYE, 16 + 12 * charge, (.75, .9, 1.0))
            for o in F.eyes: o.matrix_world = o.matrix_world @ Matrix.Diagonal((1.12, 1, 1.15, 1))
            for o, part, rest, delay in F.CRACKS:
                g = smooth(1.45 + delay * .55, 1.8 + delay * .55, t)
                o.hide_render = g <= .02
                o.matrix_world = pose(part) @ rest @ Matrix.Diagonal((.55 + .5 * g, .55 + .5 * g, g, 1))
            for o, part, loc, a, rad, h, at in CROWN:
                g = pop(t, at, .3)
                o.hide_render = g <= .02
                q = Euler((0, a, 0)).to_quaternion()
                o.matrix_world = pose(part) @ Matrix.LocRotScale(loc + q @ V((0, 0, h * g * .45)), q, V((rad, rad, max(.01, h * g))))
            # the clock: racing hands, then a crack, then nothing moves
            for o, rest, i in hands:
                spin = (7.0 if i else 19.0) * (min(t, STOP) - STOP)
                o.matrix_world = about((0, CY, CZ), ry(spin)) @ rest
            for o, m, when in CC:
                o.hide_render = t < when
                o.matrix_world = m
            emit(F.M_CLOCK, .55 + hit(t, STOP, 2.4, .8) - .3 * smooth(1.2, 2, t))
            for o, r in falling:
                d = t - STOP - r[0] * .25
                o.hide_render = not (0 <= d < 1.6)
                if not o.hide_render:
                    a = r[1] * 6.28; rad = r[2] * CR
                    o.location = (math.sin(a) * (rad + d * 2.5 * r[3]), CY - .7 - d * (1 + 4 * r[4]), CZ + math.cos(a) * rad + 2 * r[5] * d - 5.5 * d * d)
                    o.rotation_euler = (d * 7 * r[3], d * 6 * r[4], a); o.scale = (1.3 + r[5] * 2,) * 3
            for o, r in motes:                  # light being drawn into the core
                k = (r[0] + t * (.9 + r[1])) % 1.0
                a = r[2] * 6.28; rad = (1 - k) * (1.6 + r[3] * 2.2)
                o.location = (math.cos(a) * rad, -1.15 - (1 - k) * .6, 3.95 + math.sin(a) * rad)
                o.scale = (.12 + .18 * k,) * 3
                o.hide_render = not (1.3 < t < 2.95 and rad > .3)
            for o, start, q, rad, h, when in WALL:
                g = pop(t, when, .2)
                o.hide_render = g <= .02
                o.matrix_world = Matrix.LocRotScale(start + q @ V((0, 0, h * g * .4)), q, V((rad, rad, max(.01, h * g))))
            for o, x, dy, h, rad, q in CREST:     # the front of the wall breaks loose and rolls into the lens
                k = smooth(4.9, 5.95, t)
                o.hide_render = k <= .01
                hh = h * (.35 + .65 * k)
                o.matrix_world = Matrix.LocRotScale(V((x * (1 - .45 * k), lerp(-8.0, -14.7, k) + dy, 0)) + q @ V((0, 0, hh * .42)), q, V((rad, rad, hh)))
            ring_move(t); deb_move(t)

        def camera(t):
            if t < 1.4:             # up at the great clock
                k = t / 1.4; k = lerp(k, smooth(0, 1, k), .5)
                F.look(V((-6.5, -7.0, 6.2)).lerp(V((-3.0, 4.0, 8.6)), k), (0, 19, lerp(9.4, 10.5, k)), lerp(36, 44, k), None, hit(t, STOP, .3, .8), t, lerp(.1, .02, k))
            elif t < 2.85:          # the core
                k = smooth(1.4, 2.85, t)
                F.look(V((2.9, -9.8, 3.0)).lerp(V((.8, -8.4, 3.6)), k), (0, -1.0, lerp(5.05, 4.95, k)), 40, 2.2, .008 + .03 * smooth(1.8, 2.7, t) + hit(t, 2.45, .07), t, lerp(-.09, -.02, k))
            elif t < 4.25:          # fists up, and down
                k = smooth(2.85, SLAM, t)
                F.look(V((-5.6, -13.6, 1.0)).lerp(V((-3.8, -14.4, 1.4)), k), (0, -1.0, lerp(5.4, 4.7, k) - 1.2 * smooth(SLAM - .15, SLAM + .1, t)), 32, None, hit(t, SLAM, .5, .8), t, lerp(.08, .04, k))
            else:                   # the wall comes for the lens
                k = smooth(4.25, 6.0, t)
                F.look((lerp(.9, .2, k), lerp(-17.0, -17.6, k), lerp(3.3, 2.7, k)), (0, -2, lerp(3.2, 3.4, k)), 33, None, .05 + .2 * smooth(4.6, 5.4, t) * (1 - .6 * smooth(5.5, 6, t)), t, -.02)

        def snow(t):
            slow = .35 * min(t, STOP) + .05 * max(0, t - STOP)          # at absolute zero the snow hangs still
            for o, r in flakes:
                s = .012 + r[4] * r[4] * .03
                o.location = (-16 + r[0] * 32, -9 + r[1] * 28, (r[2] * 13 - slow * (.6 + r[3])) % 13)
                o.rotation_euler = (0, 0, 0); o.scale = (s, s, s)

    def render(f, path, samples=7):
        t = f / FPS
        state["new_face"] = False
        frame(t); snow(t); camera(t)
        for o, r in flakes:
            o.hide_render = (o.location - F.cam.location).length < 4.5
        for o, r in F.STORM:
            if (o.location - F.cam.location).length < 8.5: o.hide_render = True
        S.render.use_persistent_data = not state["new_face"]
        S.cycles.samples = samples; S.cycles.adaptive_threshold = .12
        S.cycles.max_bounces = 4; S.cycles.transmission_bounces = 4
        S.render.resolution_percentage = 80
        S.render.filepath = path
        bpy.ops.render.render(write_still=True)
    return render

# ====================================================================== captions, titles, sound
def finish():
    import numpy as np
    from PIL import Image, ImageFilter
    os.environ.setdefault("FILM_WORK", WORK)
    import post as P
    W, H, PH, TOPY = P.W, P.H, P.PH, P.TOPY
    films = {
        "p2": dict(voice="glacius_ph2", at=1.85, words="“Cold… colder…”", title="PHASE 2  ·  ANGRY", sub="THE WHITEOUT", on=4.45, glow=(20, 110, 235)),
        "p3": dict(voice="glacius_ph3", at=.55, words="“Now… freeze completely.”", title="PHASE 3  ·  FURIOUS", sub="ABSOLUTE ZERO", on=4.6, glow=(105, 50, 255)),
    }
    def sfx(which):
        if which == "p2":
            P.boom(.02, .9, 44, 1.6)
            P.whoosh(0, 1.7, .55, 500, 7000, -.3)
            for i in range(16): P.crackle(.12 + i * .1, .18, 1.1, 75, -.6 + i * .08); P.bell(.12 + i * .1, 1400 + i * 110, .35, .7, -.6 + i * .08)
            P.pad(0, 3.3, [55, 82.4, 116.5], 1.6, .15, .5, 6)
            for k in range(34):
                a = 1.55 + k * .048
                P.put(a, P.noise(.07, 900, 6000) * P.env(.07, .004, .03), .16, (-1) ** k * .5, .3)
                if k % 5 == 0: P.clank(a, .55, 600 + 30 * k, (-1) ** k * .4)
            P.boom(3.6, 1.0, 36, 1.4); P.whoosh(3.45, .7, .6, 300, 5000)
            d = .85; t = P.tt(d)
            f0 = 68 + 16 * np.sin(np.pi * t / d) + 4 * np.sin(2 * np.pi * 23 * t); ph = 2 * np.pi * np.cumsum(f0) / P.SR
            P.put(3.58, np.tanh(sum(np.sin(ph * h) / h for h in range(1, 24)).astype(np.float32)) * P.env(d, .05, .4), .38, 0, .4)
            P.boom(4.22, 1.35, 32, 1.8); P.boom(4.42, .8, 44, 1.2); P.crackle(4.22, .8, 1.8, 130)
            for i in range(8): P.clank(4.22 + i * .06, .8, 420 + 130 * i, (-1) ** i * .7)
            P.pad(4.3, 1.3, [65.4, 98, 130.8, 155.6], 1.9, .03, .5, 6)
        else:
            for i in range(9):                                  # the clock racing
                a = .8 * (1 - (1 - i / 9) ** 1.4)
                P.put(a, P.noise(.03, 1400, 6000) * P.env(.03, .001, None, 150), .6, (-1) ** i * .3, .4)
            P.pad(0, .8, [220, 233], 1.0, .05, .05, 5)
            P.boom(.8, 1.2, 40, 2.0); P.clank(.8, 2.4, 1100); P.clank(.84, 1.8, 310); P.crackle(.8, .6, 1.8, 120)
            P.bell(.8, 196, 2.2, 2.8)
            P.pad(1.3, 1.7, [41.2, 55, 61.7], 2.0, .4, .2, 7)
            d = 1.6; t = P.tt(d)
            P.put(1.35, P.sine(110 + 700 * (t / d) ** 2, d) * ((t / d) ** 1.5 * np.clip((d - t) / .08, 0, 1)).astype(np.float32), .17, 0, .4)
            for a in (1.5, 2.0, 2.45, 2.75): P.boom(a, .5 + (a - 1.5) * .3, 50, .7)
            P.whoosh(2.85, .75, .6, 200, 2500); P.whoosh(3.6, .4, .9, 300, 6000)
            P.boom(3.95, 1.5, 30, 2.4); P.boom(3.97, 1.0, 55, 1.2); P.clank(3.95, 1.8, 260); P.crackle(3.95, 1.9, 1.8, 110)
            for i in range(11): P.boom(4.15 + i * .125, .25 + i * .06, 75 - i * 2, .5, (-1) ** i * .5); P.clank(4.15 + i * .125, .4 + i * .08, 350 + i * 90, (-1) ** i * .6)
            P.put(4.0, P.noise(1.95, 60, 3000) * (np.linspace(.15, 1, len(P.tt(1.95))) ** 1.6).astype(np.float32), .5, 0, .2)
            P.pad(4.5, 1.5, [55, 58.3, 82.4, 164.8], 1.6, .05, .4, 7)

    for which, c in films.items():
        n = LEN[which]; dur = n / FPS
        raw = os.path.join(WORK, "raw_" + which); fin = os.path.join(WORK, "fin_" + which); os.makedirs(fin, exist_ok=True)
        for i in range(n):
            t = i / FPS
            src = os.path.join(raw, "%04d.png" % i)
            if not os.path.exists(src): src = os.path.join(raw, "%04d.png" % (i - 1))     # held frame, if time ran out
            im = Image.open(src).convert("RGB").resize((W, PH), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 60, 2))
            a = P.glow(im) * P.VIG * (.35 + .65 * smooth(0, .15, t)) * (1 - .9 * smooth(dur - .14, dur, t))
            cv = Image.new("RGBA", (W, H), (0, 0, 0, 255))
            cv.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (0, TOPY))
            P.text(cv, c["words"], H - TOPY + 30, 28, P.window(t, c["at"], min(dur, c["at"] + 3.3), .2, .2), "DejaVuSerif.ttf", (160, 232, 255))
            k = smooth(c["on"], c["on"] + .22, t)
            if k > .01:                                          # a dark band so the name reads over ice and snow
                shade = Image.new("RGBA", (W, H), (0, 0, 0, 0))
                grad = np.zeros((H, W, 4), np.uint8); y0, y1 = TOPY + PH - 170, TOPY + PH
                grad[y0:y1, :, 3] = (np.linspace(0, 1, y1 - y0) ** .6 * 175 * k).astype(np.uint8)[:, None]
                shade = Image.fromarray(grad, "RGBA"); cv.alpha_composite(shade)
                P.text(cv, c["title"], TOPY + PH - 112, int(52 * (1 + .25 * (1 - k))), k, track=8, glowc=c["glow"])
                P.text(cv, c["sub"], TOPY + PH - 42, 18, k, track=8, fill=(206, 234, 255))
            cv.convert("RGB").save(os.path.join(fin, "%04d.jpg" % i), quality=94)

        P.dry[:] = 0; P.wet[:] = 0; P.rng = np.random.default_rng(5 if which == "p2" else 9)
        m = int(dur * P.SR)
        wind = P.noise(dur, 140, 1300, .6)
        if which == "p2": P.put(0, wind * np.interp(P.tt(dur), [0, 1.5, 4.2, 5.6], [.4, .3, .22, .18]).astype(np.float32), .55, 0, .15)
        else: P.put(0, wind * np.interp(P.tt(dur), [0, .8, .9, 4, 6], [.14, .14, .01, .02, .18]).astype(np.float32), .55, 0, .15)
        sfx(which)
        out = P.dry[:m].copy()
        for ch in range(2):
            ir = P.noise(2.0, 120, 6000) * np.exp(-P.tt(2.0) * 3.0).astype(np.float32); ir[: int(.018 * P.SR)] = 0
            ir /= np.sqrt((ir ** 2).sum())
            size = 1 << int(np.ceil(np.log2(m + len(ir))))
            out[:, ch] += np.fft.irfft(np.fft.rfft(P.wet[:m, ch], size) * np.fft.rfft(ir, size), size)[:m].astype(np.float32) * .55
        out = np.tanh(out * 1.15); out /= np.abs(out).max() / .93
        with wave.open(os.path.join(P.VOICES, c["voice"] + ".wav")) as w:
            x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768; rate = w.getframerate()
        x = np.interp(np.arange(int(len(x) * P.SR / rate)) * rate / P.SR, np.arange(len(x)), x).astype(np.float32)
        x = x[: np.nonzero(np.abs(x) > .01)[0][-1] + int(.08 * P.SR)]
        vox = np.zeros(m, np.float32); j = int(c["at"] * P.SR); x = x[: m - j] * (.95 / max(.3, np.abs(x).max()))
        vox[j:j + len(x)] = x
        k = int(.22 * P.SR); duck = np.minimum(1, np.convolve((np.abs(vox) > .015).astype(np.float32), np.ones(k, np.float32) / k, "same") * 4)
        out = np.clip(out * (1 - .62 * duck)[:, None] + vox[:, None], -.97, .97)
        tail = int(.25 * P.SR); out[-tail:] *= np.linspace(1, 0, tail, dtype=np.float32)[:, None]
        snd = os.path.join(WORK, "sound_%s.wav" % which)
        with wave.open(snd, "wb") as w:
            w.setnchannels(2); w.setsampwidth(2); w.setframerate(P.SR); w.writeframes((out * 32767).astype(np.int16).tobytes())
        os.makedirs(OUT, exist_ok=True)
        subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", os.path.join(fin, "%04d.jpg"), "-i", snd, "-frames:v", str(n), "-t", str(dur),
                               "-c:v", "libx264", "-preset", "slow", "-crf", "25", "-maxrate", "2800k", "-bufsize", "5600k", "-pix_fmt", "yuv420p",
                               "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", os.path.join(OUT, "glacius-%s.mp4" % which)])
        print(which, "done")

if __name__ == "__main__":
    sys.path.insert(0, HERE)
    mode = sys.argv[1]
    if mode == "post": finish()
    else:
        which = sys.argv[2]
        render = build(which)
        if mode == "stills":
            for f in map(int, sys.argv[3:]):
                import time; a = time.time()
                render(f, os.path.join(WORK, "still_%s_%04d.png" % (which, f)))
                print("STILL", f, round(time.time() - a, 1), flush=True)
        else:
            raw = os.path.join(WORK, "raw_" + which); os.makedirs(raw, exist_ok=True)
            for f in list(range(0, LEN[which], 2)) + list(range(1, LEN[which], 2)):
                p = os.path.join(raw, "%04d.png" % f)
                if not os.path.exists(p): render(f, p); print("FRAME", which, f, flush=True)
