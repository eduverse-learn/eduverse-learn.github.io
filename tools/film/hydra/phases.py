"""The Scroll Serpent's phase films, shown mid-fight. Same desert and creature as film.py, transformed.
   python phases.py stills p2 0 40 ...   |   python phases.py render p2   |   python phases.py finish p2
p2 (Angry): red ink spreads over it, a second head unrolls from the tower, the two cross the lens.
p3 (Furious): it turns to black ink under a night storm, a third head rises, the tower avalanches, all three roar."""
import os, sys, math, random, subprocess, wave
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

PH_ = sys.argv[2]                                   # "p2" or "p3"
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
RAW = os.path.join(HERE, "raw", PH_); FIN = os.path.join(HERE, "fin", PH_)
for d in (RAW, FIN): os.makedirs(d, exist_ok=True)
FPS = 24
DUR = {"p2": 5.5, "p3": 6.0}[PH_]
N = int(DUR * FPS)

if sys.argv[1] != "finish":
    import bpy
    from mathutils import Vector, Euler, noise
    import film as F
    from film import smooth, lerp, clamp, vl, nsmooth
    V3 = Vector
    P2 = PH_ == "p2"

    # ------------------------------------------------------------ the place changes: sky, sand, light
    def sky(stops, clouds, sun, disc):
        for e, (p, c) in zip(F.cr.elements, stops): e.color = (*c, 1)
        F.mx.inputs["B"].default_value = (*clouds, 1); F.sunc.inputs["B"].default_value = (*sun, 1); F.discm.inputs[1].default_value = disc
    def tint(m, col, emit=None, estr=None):
        p = m.node_tree.nodes["Principled BSDF"]; p.inputs["Base Color"].default_value = (*col, 1)
        if emit: p.inputs["Emission Color"].default_value = (*emit, 1); p.inputs["Emission Strength"].default_value = estr
    if P2:     # a blood-red dust storm
        sky([(0, (.95, .09, .015)), (0, (.55, .025, .012)), (0, (.2, .006, .02)), (0, (.055, .003, .028)), (0, (.006, .001, .008))], (.9, .1, .02), (1.0, .16, .03), 4.0)
        tint(F.M_SAND, (.3, .055, .022))
        F.SUN.data.color = (1.0, .22, .07); F.SUN.data.energy = 4.6; F.KEY.data.color = (1.0, .66, .5); F.KEY.data.energy = 1.7
        F.COOL.data.color = (.55, .08, .5); F.COOL.data.energy = 2600
    else:      # a storm at night
        sky([(0, (.07, .09, .3)), (0, (.035, .03, .16)), (0, (.018, .01, .085)), (0, (.008, .005, .045)), (0, (.001, .001, .01))], (.14, .1, .45), (.45, .55, 1.0), 2.6)
        tint(F.M_SAND, (.045, .04, .11))
        F.SUN.data.color = (.35, .5, 1.0); F.SUN.data.energy = 3.6; F.KEY.data.color = (.66, .72, 1.0); F.KEY.data.energy = 1.5
        F.COOL.data.color = (1.0, .12, .06); F.COOL.data.energy = 4200

    # ------------------------------------------------------------ the creature changes: its paper, its face, its horns
    def skin(name, ground, line, ink, margin, edge, seed):
        r = random.Random(seed); w, h = 768, 512
        im = Image.new("RGB", (w, h), ground); d = ImageDraw.Draw(im)
        for y in range(58, h - 30, 46):
            d.line([(0, y), (w, y)], fill=line, width=3); F.scribble(d, r, r.randrange(130, 300), y - 13, r.randrange(180, 340), ink, 6)
        for x in (196, 590): d.line([(x, 0), (x, h)], fill=margin, width=8)
        for k in range(7):                                       # furious crosses
            x, y, s = r.randrange(230, 540), r.randrange(40, h - 60), r.randrange(26, 46)
            d.line([(x - s, y - s), (x + s, y + s)], fill=margin, width=11); d.line([(x - s, y + s), (x + s, y - s)], fill=margin, width=11)
        d.rectangle([0, h - 30, w, h], fill=edge)
        im.save(F.tp(name)); return F.tp(name)
    def face(name, ground, line, head, mark, edge):
        w, h = 640, 440; r = random.Random(9)
        im = Image.new("RGB", (w, h), ground); d = ImageDraw.Draw(im)
        for y in range(64, h, 46): d.line([(22, y), (w - 22, y)], fill=line, width=4)
        d.text((w / 2, 40), "PAST PAPER", font=F.font("DejaVuSerif-Bold.ttf", 50), fill=head, anchor="mm")
        for y in (340, 386): F.scribble(d, r, 50, y - 14, 380, head, 6)
        d.ellipse([496, 306, 614, 424], outline=mark, width=13)
        d.text((555, 365), "0/80", font=F.font("DejaVuSans-Bold.ttf", 32), fill=mark, anchor="mm")
        d.rectangle([0, 0, w - 1, h - 1], outline=edge, width=26)
        im.save(F.tp(name)); return F.tp(name)
    if P2:
        NEW = F.mat("body2", (.8, .2, .1), .65, image=skin("body2.png", (196, 62, 34), (255, 170, 120), (60, 6, 10), (255, 214, 90), (80, 8, 10), 4), estr=.2, bump=.25, bscale=2.5)
        FACE = F.mat("face2", (.8, .5, .4), .65, image=face("face2.png", (240, 168, 130), (180, 80, 70), (90, 8, 14), (200, 10, 30), (120, 10, 14)), estr=.14)
        BLOCK, JAWM, BACK = F.mat("b2", (.42, .035, .018), .6), F.mat("j2", (.62, .13, .045), .65), F.mat("k2", (.16, .01, .01), .7)
        HORN = F.mat("h2", (1.0, .35, .04), .3, metal=.7, emit=(1.0, .2, .01), estr=.8)
        eye_col, FINM = (1.0, .28, .015), F.mat("fin2", (.55, .02, .015), .6, emit=(.5, .01, .0), estr=.25)
    else:
        NEW = F.mat("body3", (.1, .08, .2), .5, image=skin("body3.png", (22, 18, 48), (84, 62, 150), (255, 150, 30), (255, 44, 24), (255, 108, 20), 8), estr=1.5, bump=.25, bscale=2.5)
        FACE = F.mat("face3", (.2, .15, .3), .5, image=face("face3.png", (44, 32, 80), (100, 76, 168), (255, 188, 70), (255, 50, 30), (255, 118, 24)), estr=.9)
        BLOCK, JAWM, BACK = F.mat("b3", (.035, .022, .09), .45, coat=.6), F.mat("j3", (.07, .045, .16), .5), F.mat("k3", (.012, .008, .03), .6)
        HORN = F.mat("h3", (1.0, .3, .02), .3, emit=(1.0, .22, .01), estr=4.0)
        eye_col, FINM = (1.0, .75, .06), F.mat("fin3", (.05, .02, .12), .5, emit=(.9, .12, .02), estr=.7)
    tint(F.M_EYE, (.4, .1, .01), eye_col, 4.0)
    swap = {F.M_TAN.name: BLOCK, F.M_CREAM.name: JAWM, F.M_SHADE.name: BACK, F.M_GOLD.name: HORN, F.M_FACE.name: FACE}
    done = set()
    for o in F.HEAD.children_recursive:
        if o.type == "MESH" and o.data.name not in done:
            done.add(o.data.name)
            for i, m in enumerate(o.data.materials):
                if m.name in swap: o.data.materials[i] = swap[m.name]
    for me in F.fin_me:
        for i in range(len(me.materials)): me.materials[i] = FINM
    for i in range(len(F.rattle_me.materials)): F.rattle_me.materials[i] = FINM

    for k in range(5):
        x = -.5 + k * .25
        F.part(F.cyl_mesh(0, .085, .26, 8), (JAWM,), (x, -.26, -.83))
        F.part(F.cyl_mesh(.09, 0, .28, 8), (JAWM,), (x, -.56, .08), parent=F.JAW)
    TOOTH = F.mat("tooth", (.9, .85, .7), .4, emit=(.6, .5, .3), estr=.25)
    for o in [c for c in F.HEAD.children_recursive if c.type == "MESH"]:
        if max(o.dimensions) < .5 and o.data.materials[0].name == JAWM.name: o.data.materials[0] = TOOTH

    # ------------------------------------------------------------ heads and necks
    class Head:
        def __init__(self, root):
            self.root = root
            kids = root.children_recursive
            src = F.HEAD.children_recursive
            of = lambda o: kids[src.index(o)]
            self.eyes = [of(o) for o in F.EYES]; self.brows = [(of(o), s) for o, s in F.BROWS]
            self.jaw, self.maw, self.throat, self.tongue = of(F.JAW), of(F.MAW), of(F.THROAT), of(F.TONGUE)
            self.all = kids
        def pose(self, show, pos, look_at, t, roar=0.0, draw=0.0, scale=1.0):
            for o in self.all: o.hide_render = not show
            if not show: return V3((0, -1, 0))
            f = (V3(look_at) - V3(pos)).normalized()
            q = f.to_track_quat("-Y", "Z") @ Euler((-.12 * roar + .12 * draw, math.sin(t * 29 + pos[0]) * .04 * roar, math.sin(t * 2.1 + pos[0]) * .08)).to_quaternion()
            self.root.location = pos; self.root.rotation_quaternion = q; self.root.scale = (scale,) * 3
            self.jaw.rotation_euler = ((.1 + 1.02 * roar) * .9, 0, 0); self.jaw.location = (0, .3, -.72 - .48 * roar)
            for o in (self.maw, self.throat):
                o.location.z = -.76 - .36 * roar; o.scale = (1 if o is self.maw else .72, 1, max(.02, roar * (1.05 if o is self.maw else .7))); o.hide_render = roar < .03
            for o, s in self.brows: o.location.z = .57; o.rotation_euler = (0, s * -(.56 + .12 * max(roar, draw)), 0)
            for i, o in enumerate(self.eyes): o.scale = V3(((1.1, .36, .92), (.25, .16, .98))[i % 2]); o.scale.z *= 1 - .4 * draw
            self.tongue.location = (math.sin(t * 34) * .1 * roar, -.12 - .5 * roar, -.82 - .3 * roar); self.tongue.scale = (.55 + .2 * roar,) * 3
            return f
    def clone(o, parent):
        c = o.copy(); F.link(c); c.parent = parent
        for ch in o.children: clone(ch, c)
        return c
    H1 = Head(F.HEAD)
    def another():
        r = clone(F.HEAD, None); r.rotation_mode = "QUATERNION"; return Head(r)
    H2 = another(); H3 = another()

    NR, NV = 150, 26
    PHI = np.linspace(0, 2 * math.pi, NV)
    class Tube:
        def __init__(self, length):
            idx = np.arange(NR * NV).reshape(NR, NV)
            faces = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], -1).reshape(-1, 4)
            me = bpy.data.meshes.new("tube"); me.from_pydata([(0, 0, 0)] * (NR * NV), [], faces.tolist())
            uv = me.uv_layers.new(); co = np.zeros((len(faces), 4, 2), np.float32)
            co[..., 0] = (faces % NV) / (NV - 1); co[..., 1] = -(faces // NV) / (NR - 1) * length / 2.3
            uv.data.foreach_set("uv", co.ravel())
            me.materials.append(F.M_BODY); me.materials.append(NEW)
            for p in me.polygons: p.use_smooth = True
            self.me = me; self.o = F.link(bpy.data.objects.new("tube", me))
            self.ring = faces[:, 0] // NV
        def set(self, C, rad, belly, spread):
            """C: ring centres from the head end; spread: how far (0..1) the new skin has run up from the tail."""
            T = F.unit(np.gradient(C, axis=0))
            B = F.unit(belly - T * (belly * T).sum(-1, keepdims=True)); Sv = np.cross(T, B)
            ring = B[:, None, :] * np.cos(PHI)[None, :, None] + Sv[:, None, :] * np.sin(PHI)[None, :, None]
            V = C[:, None, :] + ring * rad[:, None, None]
            self.me.vertices.foreach_set("co", V.astype(np.float32).ravel())
            self.me.polygons.foreach_set("material_index", (self.ring / (NR - 1) >= 1 - spread).astype(np.int32)); self.me.update()
    def bez(P0, P1, P2_, P3, n):
        t = np.linspace(0, 1, n)[:, None]; s = 1 - t
        return np.array(P0) * s ** 3 + np.array(P1) * 3 * s * s * t + np.array(P2_) * 3 * s * t * t + np.array(P3) * t ** 3
    def arc(C): return np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))])
    def resample(C, n, upto=1.0):
        s = arc(C); q = np.linspace(0, s[-1] * upto, n)
        return np.stack([np.interp(q, s, C[:, k]) for k in range(3)], -1)
    def radius(n, neck=.5, thick=.74, tail=.7):
        u = np.linspace(0, 1, n)
        return np.interp(u, [0, .1, .25, .8, 1], [neck, neck * 1.1, thick, thick, tail]) * (1 + .09 * ((u * 14) % 1.0))

    MAIN = Tube(52); NECK2 = Tube(16); NECK3 = Tube(16)
    for o in (F.snake, *[x for x, _ in F.WAVES], *[x for x, _ in F.BLAST], *[x for x, _ in F.SPRAY], F.last): o.hide_render = True
    for q, tool, d, when, yaw, glints, rr in F.STAMPS:
        for o in (q, *tool.children, *glints): o.hide_render = True
    BLAST = F.BLAST
    # the scroll a new head unrolls from
    roll_me = F.cyl_mesh(1, 1, 2.0, 24); roll_me.materials.append(NEW)
    end_me = F.cyl_mesh(.3, .3, 2.5, 12); end_me.materials.append(HORN)
    ROLL = F.inst(roll_me); ROLL.rotation_mode = "QUATERNION"; END = F.inst(end_me); END.rotation_mode = "QUATERNION"

    # ------------------------------------------------------------ the main body: coiled on the tower, or slumped into a great coil
    helix_from = F.S_END - F.S_HELIX
    def main_body(headpos, fwd, t, collapse):
        Dm = np.linspace(0, 1, NR) * 46.0
        neck_len = 12.0
        C = F.pts_at(F.S_END - np.maximum(Dm, neck_len) - (helix_from - neck_len))
        belly = F.unit(F.pts_at(F.S_END - np.maximum(Dm, neck_len) - (helix_from - neck_len), F.BELLY))
        if collapse > 0:
            a = (Dm - neck_len) / 3.3 + .4; r = 3.3 + (Dm - neck_len) * .025
            coil = np.stack([r * np.cos(a), r * np.sin(a) * .8 + .2, np.maximum(.7, 3.4 - (Dm - neck_len) * .13)], -1)
            C = C * (1 - collapse) + coil * collapse
        nk = Dm < neck_len
        start = C[np.argmax(~nk)]
        h = np.array(headpos) - np.array(fwd) * .6
        curve = bez(h, h - np.array(fwd) * 3.4 + [0, 0, .8], start + np.array([0, .3, 3.2]), start, 400)
        C[nk] = resample(curve, 400)[(Dm[nk] / neck_len * 399).astype(int)]
        C = C + np.stack([np.sin(t * 4 - Dm * .35) * .16, np.zeros(NR), np.sin(t * 3 - Dm * .3) * .08], -1) * np.clip(Dm / 6, 0, 1)[:, None]
        rad = np.interp(Dm, [0, 2.5, 7, 30, 46], [.48, .55, .78, .72, .2]) * (1 + .09 * ((Dm / 2.3) % 1.0))
        return C, rad, belly, Dm
    def fins(C, rad, Dm, shown):
        T = F.unit(np.gradient(C, axis=0))
        for o, d, side in F.FINS:
            i = int(min(d * 1.0, 45) / 46 * (NR - 1))
            up = F.unit(np.cross(T[i], np.cross(np.array([0, 0, 1.0]), T[i])) + np.array([0, .01, 0]))
            sd = F.unit(np.cross(T[i], up)); out = F.unit(up * .7 + sd * .8 * side)
            o.location = V3(C[i] + out * (rad[i] + .22))
            o.rotation_quaternion = V3(out).to_track_quat("Z", "Y")
            o.scale = (1.15,) * 3; o.hide_render = not (shown and d < 44)
        for o in F.RATTLE: o.hide_render = True

    def neck(tube, base, headpos, fwd, grow, spread):
        """A new neck running from the tower to a head; grow < 1: it is still unrolling."""
        h = np.array(headpos) - np.array(fwd) * .6; b = np.array(base, float)
        side = 1.0 if h[0] > .5 else -1.0 if h[0] < -.5 else .6
        curve = bez(b, b + [side * 3.0, 0, 2.6], h - np.array(fwd) * 3.6 + [-side * 2.0, 0, .2], h, 300)
        g = max(.02, grow)
        C = resample(curve, NR, g)[::-1]
        tube.o.hide_render = grow <= .01
        tube.set(C, radius(NR, .48, .66, .6), np.tile([0, 0, -1.0], (NR, 1)), spread)
        return C
    def scroll(C, grow, t):
        show = .02 < grow < 1
        ROLL.hide_render = END.hide_render = not show
        if show:
            p = V3(C[0]); tan = V3(F.unit(C[0] - C[3]))
            axis = tan.cross(V3((0, 0, 1))).normalized() if abs(tan.z) < .95 else V3((1, 0, 0))
            q = axis.to_track_quat("Z", "Y") @ Euler((0, 0, t * 22)).to_quaternion()
            r = lerp(1.25, .62, grow)
            ROLL.location = p + tan * .4; ROLL.rotation_quaternion = q; ROLL.scale = (r, r, 1)
            END.location = ROLL.location; END.rotation_quaternion = q
    def waves(t, when, centre, facing, big=13.0):
        for (o, delay) in F.WAVES:
            k = (t - when - delay) / .85
            o.hide_render = not (0 <= k < 1)
            if not o.hide_render:
                r = 2.4 + big * (1 - (1 - k) ** 2)
                o.location = V3(centre); o.rotation_quaternion = V3(facing).to_track_quat("Z", "Y"); o.scale = (r, r, r * (1 - k))
    def debris(t, when, centre, hole=3.0):
        for o, r in BLAST:
            age = t - when - r[0] * .25
            o.hide_render = not (0 <= age < 1.6)
            if not o.hide_render:
                a = r[1] * 6.283; rad = hole + (5 + 10 * r[2]) * (1 - math.exp(-age * 2.2))
                o.location = V3(centre) + V3((math.cos(a) * rad, .5 + 2 * r[3] * age, math.sin(a) * rad * .7))
                o.rotation_euler = (age * 9 * r[4], age * 7 * r[5], a); o.scale = (max(.001, 1 - age / 1.6) * (.7 + .6 * r[3]),) * 3
    def wind(t, speed, rise):
        for i, (o, r) in enumerate(F.FLY):
            a = r[0] * 6.28 + t * (speed + r[1]); rad = 7 + r[2] * 12
            o.location = (math.cos(a) * rad, math.sin(a) * rad * .8 + 3, (r[3] * 17 + t * rise * r[4]) % 17 + .3)
            o.rotation_euler = (t * (2 + r[5] * 4) + r[6] * 6, t * r[7] * 3, a)
            o.hide_render = o.location.y < -7
        for i, (o, r) in enumerate(F.MOTES):
            o.location = (-20 + ((r[0] * 40 + t * (3 + 5 * r[3])) % 40), -14 + r[1] * 30, (r[2] * 15 + t * r[4]) % 15)
            s = .01 + r[4] * r[4] * .028; o.scale = (s, s, s)

    # ------------------------------------------------------------ p3 only: the tower comes down, lightning
    STACK, WAVE_, BOLTS = [], [], []
    if not P2:
        rr = random.Random(77)
        slab = [F.box_mesh(2.0, 2.4, .2, 0, (0, 0, 1)) for _ in range(3)]
        for i, me in enumerate(slab):
            for m in ((F.M_SH[0], F.M_CREAM), (F.M_CREAM, F.M_CREAM), (F.M_TAN, F.M_TAN))[i]: me.materials.append(m)
        z = .1
        while z < F.TH:
            STACK.append((F.inst(slab[rr.choice((0, 1, 1, 2))], (0, 0, z)), z, [rr.random() for _ in range(6)])); z += .2
        for i in range(520):
            WAVE_.append((F.inst(F.fly_me[i % 3]), [rr.random() for _ in range(8)]))
        bolt_m = F.mat("lbolt", (.7, .75, 1.0), .5, emit=(.6, .66, 1.0), estr=16)
        for k, x0 in enumerate((-30, 24, -12, 36)):
            x, z = x0, 34.0; parts = []
            while z > 2:
                nx, nz = x + rr.uniform(-3.5, 3.5), z - rr.uniform(3, 5.5)
                a, b = V3((x, 62, z)), V3((nx, 62, nz)); me = F.box_mesh(.22, .22, (b - a).length); me.materials.append(bolt_m)
                o = F.inst(me, (a + b) / 2); o.rotation_mode = "QUATERNION"; o.rotation_quaternion = (b - a).to_track_quat("Z", "Y")
                parts.append(o); x, z = nx, nz
            BOLTS.append(parts)
    FLASH = F.light("flash", "SUN", (.6, .66, 1.0), 0, (0, 60, 40), aim=(0, 0, 4))
    RIM = F.light("phrim", "AREA", (1.0, .2, .05) if P2 else (1.0, .35, .08), 0, (0, -4, 2.0), 4, (0, -5.5, 9))
    FILL = F.light("phfill", "AREA", (1.0, .82, .7) if P2 else (.75, .8, 1.0), 0, (-3, -15, 11), 4, (0, -5.5, 9))

    def shake_after(t, when, amt, dur=.8): return amt * math.exp(-(t - when) / (dur / 3)) if t >= when else 0

    # ------------------------------------------------------------ phase 2
    def set_p2(t):
        spread = smooth(.05, 1.0, t)
        draw = smooth(2.85, 3.05, t) * (1 - smooth(3.12, 3.2, t))
        roar = max(.45 * (1 - smooth(.55, .85, t)), smooth(3.12, 3.28, t) * (1 - .25 * smooth(4.6, 5.3, t)))
        k = smooth(1.85, 3.0, t)
        def swoop(a, c, b): return V3(a) * (1 - k) ** 2 + V3(c) * 2 * k * (1 - k) + V3(b) * k * k
        bob = V3((0, .9 * draw, math.sin(t * 3.4) * .18))
        p1 = swoop((3.4, -4.6, 9.9), (.8, -25.0, 7.3), (-2.45, -6.0, 9.0)) + bob
        p2 = swoop((-5.0, -4.6, 9.0), (-.6, -17.5, 9.9), (2.45, -6.0, 8.9)) + V3((0, .9 * draw, math.sin(t * 3.4 + 2) * .18))
        grow = smooth(.2, 1.6, t)
        look_ = V3((0, -18, 7.6))
        f1 = H1.pose(True, p1, look_, t, roar, draw, 1.05 + .08 * smooth(3.12, 3.3, t))
        f2n = (look_ - p2).normalized()
        C2 = neck(NECK2, (-.9, .7, 6.0), p2, f2n, grow, 1.0)
        H2.pose(grow >= 1, p2, look_, t + .3, roar, draw, (1.05 + .08 * smooth(3.12, 3.3, t)) * (1 + .25 * math.exp(-max(0, t - 1.6) * 9)))
        H3.pose(False, p1, look_, t)
        scroll(C2, grow, t); NECK3.o.hide_render = True
        C, rad, belly, Dm = main_body(p1, f1, t, 0.0)
        MAIN.set(C, rad, belly, spread); fins(C, rad, Dm, spread > .6)
        wind(t, 1.6, 3.0)
        waves(t, 3.18, (0, -5.0, 9.0), (0, -1, 0))
        debris(t, 1.62 if t < 3.1 else 3.18, p2 if t < 3.1 else (0, -5.0, 9.0), .6 if t < 3.1 else 4.6)
        M = F.M_EYE.node_tree.nodes["Principled BSDF"]; M.inputs["Emission Strength"].default_value = 2.4 + 2.2 * roar
        RIM.data.energy = 700 * smooth(.2, 1.0, t) + 600 * roar
        FILL.data.energy = 500 * smooth(1.8, 2.8, t)
        for x, _, *r in []: pass
        if t < 1.85:                                            # it turns; a second head unrolls
            q = smooth(0, 1.85, t)
            F.look(vl((3.5, -23, 5.0), (.4, -19.5, 7.0), q), vl((-.6, -3, 8.2), (-.8, -4, 8.8), q), 30, None, .05 + .12 * math.exp(-t * 4) + shake_after(t, 1.6, .2), t, lerp(.05, -.02, q))
        elif t < 3.0:                                           # they cross in front of the lens
            q = smooth(1.85, 3.0, t)
            F.look(vl((0, -20.8, 8.2), (0, -19.9, 8.4), q), (0, -6, 9.0), 31, None, .1, t, lerp(-.05, .03, q))
        else:                                                   # both faces
            q = smooth(3.0, 5.5, t)
            F.look(vl((0, -16.8, 8.0), (0, -15.8, 8.1), q), (0, -6, 8.82), 32, None, shake_after(t, 3.18, .4, 1.2) + .035, t, math.sin(t * 27) * .012 * roar)

    # ------------------------------------------------------------ phase 3
    def set_p3(t):
        spread = smooth(.03, .85, t)
        collapse = smooth(1.45, 2.55, t)
        draw = smooth(2.72, 3.0, t) * (1 - smooth(3.08, 3.16, t))
        roar = max(.4 * (1 - smooth(.45, .75, t)), smooth(3.08, 3.26, t) * (1 - .2 * smooth(5.2, 5.9, t)))
        grow = smooth(.3, 1.45, t)
        look_ = V3((0, -19, 7.0))
        def bob(ph): return V3((math.sin(t * 2.2 + ph) * .16, .9 * draw - .7 * smooth(3.08, 3.3, t), math.sin(t * 3.1 + ph) * .16))
        s = 1.06 + .1 * smooth(3.08, 3.3, t)
        p1 = V3((3.75, -5.6, 8.45)) + bob(0); p2 = V3((-3.75, -5.6, 8.45)) + bob(2)
        p3 = vl((0, -3.6, 12.4), (0, -5.0, 9.8), smooth(1.3, 2.2, t)) + bob(4)
        f1 = H1.pose(True, p1, look_, t, roar, draw, s)
        H2.pose(True, p2, look_, t + .2, roar, draw, s)
        H3.pose(grow >= 1, p3, look_, t + .4, roar, draw, s * 1.04 * (1 + .25 * math.exp(-max(0, t - 1.45) * 9)))
        NECK2.o.hide_render = False
        neck(NECK2, vl((-.9, .7, 6.0), (-2.2, -.3, 2.6), collapse), p2, (look_ - p2).normalized(), 1.0, spread)
        C3 = neck(NECK3, vl((-.3, -1.9, 4.5), (0, .6, 2.8), collapse), p3, (look_ - p3).normalized(), grow, spread)
        scroll(C3, grow, t)
        C, rad, belly, Dm = main_body(p1, f1, t, collapse)
        MAIN.set(C, rad, belly, spread); fins(C, rad, Dm, spread > .6)
        # the tower of papers gives way
        F.maintower = bpy.data.objects.get("maintower"); F.maintower.hide_render = True; F.top_sheet.hide_render = True
        for o, z, r in STACK:
            age = t - 1.4 - (1 - z / F.TH) * .28
            if age <= 0:
                o.location = ((r[4] - .5) * .2, (r[5] - .5) * .2, z); o.rotation_euler = (0, 0, (r[3] - .5) * .25)
            else:
                a = r[0] * 6.28; sp = 1.2 + r[1] * 6
                zz = z + (1 + r[2] * 3) * age - 7.5 * age * age
                reach = min(age, .5 + math.sqrt(z / 7.5))
                o.location = (math.cos(a) * sp * reach * 1.6, math.sin(a) * sp * reach + 1.0 * reach, max(.12 + r[3] * .5, zz))
                o.rotation_euler = (reach * (r[4] - .5) * 9, reach * (r[5] - .5) * 9, reach * 3 * r[0])
        for i, (o, r) in enumerate(WAVE_):
            age = t - 1.65 - r[0] * .55
            o.hide_render = age < 0
            if age >= 0:
                k = 1 - math.exp(-age * 1.9)
                x = (r[1] - .5) * (5 + 26 * k); y = 1.0 - (7 + 15 * r[2]) * k
                z = .12 + r[3] * .7 + math.sin(math.pi * min(1, age / 1.25)) * (.6 + 3.6 * r[4] ** 1.5)
                o.location = (x, y, z)
                spin = max(0, 1.4 - age)
                o.rotation_euler = (spin * 6 * r[5], spin * 5 * r[6], r[7] * 6); o.scale = (1.3 + r[2],) * 3
        flash = 0.0
        for when, k in ((.12, 0), (.75, 1), (1.55, 2), (3.1, 3), (3.14, 0), (4.3, 1)):
            if when <= t < when + .2 and int((t - when) * 24) % 3 != 1: flash = max(flash, 1 - (t - when) / .2)
        for i, parts in enumerate(BOLTS):
            on = any(when <= t < when + .2 and k == i for when, k in ((.12, 0), (.75, 1), (1.55, 2), (3.1, 3), (3.14, 0), (4.3, 1))) and int(t * 24) % 4 != 2
            for o in parts: o.hide_render = not on
        FLASH.data.energy = 2.2 * flash
        wind(t, 2.6, 5.0)
        waves(t, 3.12, (0, -4.4, 9.0), (0, -1, 0), 15.0)
        debris(t, 1.45 if t < 3.1 else 3.12, (0, -3, 11.0) if t < 3.1 else (0, -4.6, 9.2), 1.0 if t < 3.1 else 6.0)
        M = F.M_EYE.node_tree.nodes["Principled BSDF"]; M.inputs["Emission Strength"].default_value = 3.0 + 2.5 * roar
        RIM.data.energy = 900 * smooth(.1, .8, t) + 700 * roar
        FILL.data.energy = 650 * smooth(.3, 1.0, t)
        F.LAMP.data.energy = 90
        if t < 1.4:                                             # black ink, and a third scroll
            q = smooth(0, 1.4, t)
            F.look(vl((-9, -20.5, 2.6), (-5, -20.5, 3.6), q), vl((-.4, -3, 8.6), (-.2, -3.5, 10.2), q), 26, None, .05 + .1 * math.exp(-t * 4), t, lerp(-.07, -.02, q))
        elif t < 2.72:                                          # the paper tower avalanches at the lens
            q = smooth(1.4, 2.72, t)
            F.look(vl((2.0, -24.5, 3.2), (.4, -22.5, 4.4), q), vl((0, -3, 7.2), (0, -4, 7.0), q), 27, None, .08 + shake_after(t, 1.55, .35, 1.3), t, lerp(.03, -.02, q))
        else:                                                   # three mouths at once
            q = smooth(3.08, 6.0, t)
            F.look(vl((0, -18.6, 7.6), (0, -17.6, 7.8), q), (0, -5.5, 8.98), 31, None, shake_after(t, 3.12, .48, 1.4) + .03 * smooth(3.0, 3.1, t), t, math.sin(t * 27) * .012 * roar)

    def render(f, path=None, scale=100):
        set_p2(f / FPS) if P2 else set_p3(f / FPS)
        F.S.cycles.adaptive_threshold = .09; F.S.cycles.samples = 8; F.S.render.resolution_percentage = scale
        F.S.render.filepath = path or os.path.join(RAW, "%04d.png" % f)
        bpy.ops.render.render(write_still=True)

# ---------------------------------------------------------------- finishing: bars, caption, title, voice, sound
def finish():
    import post as P
    W, H, PHh, TOPY, SR = P.W, P.H, P.PH, P.TOPY, P.SR
    p2 = PH_ == "p2"
    said = [(3.14, "“Another one!”")] if p2 else [(1.0, "“Three heads."), (3.14, " Three times the papers.”")]
    cuts = [(0, 1.45, 3.14)] if p2 else [(0, 1.5, 1.0), (2.1, 4.08, 3.14)]
    title, at_title = ("PHASE 2 · ANGRY", 4.3) if p2 else ("PHASE 3 · FURIOUS", 5.0)
    roar_at = 3.14 if p2 else 3.1
    for i in range(N):
        t = i / FPS
        im = Image.open(os.path.join(RAW, "%04d.png" % i)).convert("RGB").resize((W, PHh), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 60, 2))
        a = P.glow(im) * P.VIG
        a = a * (.3 + .7 * smooth(0, .12, t))
        cv = Image.new("RGBA", (W, H), (0, 0, 0, 255)); cv.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (0, TOPY))
        P.text(cv, "THE SCROLL SERPENT", None, 34, 19, .65, track=8, fill=(255, 150, 110) if p2 else (176, 170, 255))
        s = "".join(x for w, x in said if t >= w)
        P.text(cv, s, None, H - TOPY + 30, 29, smooth(said[0][0], said[0][0] + .2, t), "DejaVuSerif.ttf", (255, 214, 140))
        k = smooth(at_title, at_title + .22, t)
        P.text(cv, title, None, TOPY + PHh - 62, int(44 * (1 + .18 * (1 - k))), k, track=8, fill=(255, 240, 222), halo=(190, 30, 10) if p2 else (96, 40, 200))
        cv.convert("RGB").save(os.path.join(FIN, "%04d.jpg" % i), quality=95)
    # sound
    dur = N / FPS
    m = P.Mix(dur, 21 if p2 else 33)
    if p2:                                               # quick war drums, the red-ink hiss, the scroll, the pass
        P.drone(m, 0, dur, -14, 2.0, .05, .5); P.hiss(m, .02, 1.0, 1.4); P.rustle(m, 0, 1.1, 1.6, 80)
        for k in range(22):
            at = k * .24
            if at < 2.8 or at > 4.5: P.dum(m, at, .75 if k % 2 == 0 else .45); P.tek(m, at + .12, .7)
        for k, n in enumerate((0, 1, 4, 1, 5, 4, 7, 8, 7, 11, 12)): P.reed(m, .25 + k * .14, .16, n, .9, .3 * math.sin(k), .8)
        P.rustle(m, .2, 1.5, 2.0, 90, -.5); P.thunk(m, 1.6, 1, 1.0, -.5)
        P.whoosh(m, 1.95, .75, .8, 200, 3200, .6); P.whoosh(m, 2.25, .75, .8, 300, 4200, -.6)
        P.rumble(m, roar_at, 1.4, .9, .02, .8); P.rustle(m, roar_at, 1.0, 1.8, 110)
        P.drone(m, 4.3, dur - 4.3, -13, 2.2, .05, .4); P.dum(m, 4.3, 1.6); P.reed(m, 4.34, dur - 4.45, 13, .8, 0, 2)
    else:                                                # low choir-like drone, thunder, the fall, then everything
        P.drone(m, 0, dur, -24, 2.4, .05, .5); P.drone(m, 0, dur, -17, 1.2, .3, .5)
        for at in (.12, .75, 1.55, 4.3): m.put(at, m.noise(.5, 700, 9000) * P.env(.5, .002, .1, 9), .35, 0, .5); P.rumble(m, at + .05, 1.0, .7, .02, .6)
        P.rustle(m, .3, 1.2, 1.8, 90); P.thunk(m, 1.45, 4, 1.0)
        for k in range(10): P.dum(m, k * .27, .55 + k * .05)
        P.rumble(m, 1.45, 1.4, 1.5, .1, .4); P.rustle(m, 1.55, 1.4, 3.0, 200, 0, .8); P.whoosh(m, 1.75, 1.0, .9, 150, 3000)
        P.rumble(m, roar_at, 1.9, 1.2, .02, 1.0); P.rustle(m, roar_at, 1.2, 2.0, 120)
        for k, n in enumerate((0, 1, 6)): P.reed(m, roar_at + k * .06, 1.6, n - 12, .9, -.5 + k * .5, 4)
        P.dum(m, 5.0, 1.8); P.drone(m, 5.0, dur - 5.0, -11, 2.0, .03, .4)
    ir_n = int(1.6 * SR); out = m.dry.copy(); size = 1 << int(np.ceil(np.log2(m.N + ir_n)))
    for ch in range(2):
        ir = m.noise(1.6, 120, 6000) * np.exp(-P.tt(1.6) * 3.4).astype(np.float32); ir[: int(.02 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum())
        out[:, ch] += np.fft.irfft(np.fft.rfft(m.wet[:, ch], size) * np.fft.rfft(ir, size), size)[: m.N].astype(np.float32) * .45
    out = out[: int(dur * SR)]; out = np.tanh(out * 1.1); out /= np.abs(out).max() / .9
    tl = np.arange(len(out)) / SR                        # a held breath, then the roar
    out *= np.interp(tl, [0, roar_at - .34, roar_at - .24, roar_at - .03, roar_at, roar_at + 1.3, roar_at + 1.7, dur], [1, 1, .15, .15, .5, .55, 1, 1]).astype(np.float32)[:, None]
    P.roar(m, roar_at, out)
    if not p2: P.roar(m, roar_at + .07, out)
    out = np.tanh(out * 1.05)
    raw = subprocess.check_output(["ffmpeg", "-loglevel", "error", "-i", os.path.join(P.VOICES, "hydra_ph%s.wav" % PH_[1]), "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"])
    v = np.frombuffer(raw, np.float32).copy(); v /= np.abs(v).max()
    duck = np.ones(len(out), np.float32); r = int(.12 * SR); words = []
    for a_, b_, at in cuts:
        w = v[int(a_ * SR): int(b_ * SR)].copy(); e = int(.03 * SR)
        w[:e] *= np.linspace(0, 1, e, dtype=np.float32); w[-e:] *= np.linspace(1, 0, e, dtype=np.float32)
        i = int(at * SR); w = w[: len(out) - i]; words.append((i, w)); duck[max(0, i - r): i + len(w)] = .4
        print(PH_, "voice %.2f-%.2f of %.2f" % (at, at + len(w) / SR, dur))
    out *= np.convolve(np.pad(duck, r, mode="edge"), np.ones(r, np.float32) / r, "same")[r:-r][:, None]
    for i, w in words: out[i:i + len(w)] += (w * .9)[:, None]
    out = np.clip(out, -.98, .98)
    fade = int(SR * .25); out[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)[:, None]; out[:300] *= np.linspace(0, 1, 300, dtype=np.float32)[:, None]
    wav = os.path.join(FIN, "sound.wav")
    with wave.open(wav, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes())
    dst = os.path.join(P.OUTDIR, "hydra-%s.mp4" % PH_); crf = 24
    while True:
        subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", os.path.join(FIN, "%04d.jpg"), "-i", wav, "-c:v", "libx264", "-preset", "slow", "-crf", str(crf),
                               "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "144k", "-movflags", "+faststart", "-shortest", dst])
        if os.path.getsize(dst) < 2.45e6: break
        crf += 1
    print(dst, os.path.getsize(dst), "crf", crf)

def smooth(a, b, x):
    u = max(0.0, min(1.0, (x - a) / (b - a))); return u * u * (3 - 2 * u)

if __name__ == "__main__":
    mode = sys.argv[1]
    if mode == "finish": finish()
    elif mode == "stills":
        for f in map(int, sys.argv[3:]): render(f, os.path.join(HERE, "still_%s_%04d.png" % (PH_, f)), 50)
    else:
        for f in range(N):
            p = os.path.join(RAW, "%04d.png" % f)
            if not os.path.exists(p): render(f, p + ".part.png"); os.replace(p + ".part.png", p)
