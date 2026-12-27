"""The Distraction Dragon: the two films shown mid-fight. Same cave and creature as film.py, both transformed.
   python phases.py stills p2 10 40 ...   |   python phases.py render p2   |   python phases.py finish p2 p3
p2 "Angry": the cave turns notification red, the wing phones light one by one, a ring of bubbles spins round it.
p3 "Furious": it takes off in an electric-blue cave, breathes a beam of screen light, the roof cracks, phones rain down."""
import os, sys, math, random, subprocess, wave
import numpy as np
from PIL import Image, ImageFilter
import post as P

HERE = os.path.dirname(os.path.abspath(__file__))
FPS = 24
LEN = {"p2": 132, "p3": 142}
RAWDIR = {k: os.path.join(HERE, "raw", k) for k in LEN}
VOICE_AT = {"p2": .1, "p3": .15}

def voice_env(key):
    """How loud the dragon is speaking at time t (moves its jaw)."""
    v = P.voice("dragon_ph2" if key == "p2" else "dragon_ph3")
    def env(t):
        i = int((t - VOICE_AT[key]) * P.SR)
        if v is None or i < 0 or i >= len(v) or (t - VOICE_AT[key]) > P.spoken(v): return 0.0
        return float(min(1.0, np.abs(v[max(0, i - 900): i + 900]).mean() * 4.5))
    return env

# ================================================================ picture: the 3D scene (needs Blender)
def build():
    global F, bpy, bmesh, Vector, Matrix, Euler, noise
    import film as F
    import bpy, bmesh
    from mathutils import Vector, Matrix, Euler, noise
    global smooth, clamp, lerp, vl, T, RX, RY, RZ
    smooth, clamp, lerp, vl, T, RX, RY, RZ = F.smooth, F.clamp, F.lerp, F.vl, F.T, F.RX, F.RY, F.RZ
    extras()

def extras():
    global SHIELD, BEAM, CORE, FLARE, CEIL_O, CRACKS, HANG, RAIN, ROCKS, BEAML, CEIL
    CEIL = 19.5
    rr = random.Random(77)
    # the shield: two thin rings of light under the orbiting bubbles
    m = F.mat("shieldm", (0.2, 0.0, 0.05), 0.5, emit=(1.0, 0.16, 0.3), estr=3.5)
    SHIELD = [F.obj("shield%d" % i, F.ring_mesh(), m) for i in range(2)]
    # the beam of screen light: a white-hot core inside a soft blue sheath
    def rod(name, mat_):
        bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=False, segments=32, radius1=1.0, radius2=1.0, depth=1.0)
        for v in bm.verts: v.co.z += .5
        return F.obj(name, F.done(bm, name), mat_)
    sheath = F.bpy.data.materials.new("sheath"); sheath.use_nodes = True; F.soft_glow(sheath, (0.05, 0.55, 1.0), 4.0)
    core = F.mat("beamcore", (0.1, 0.4, 0.5), 0.5, emit=(0.6, 0.95, 1.0), estr=7)
    BEAM = rod("beam", sheath); CORE = rod("beamcore", core)
    fl = F.bpy.data.materials.new("flare"); fl.use_nodes = True; F.soft_glow(fl, (0.25, 0.75, 1.0), 6.0)
    bm = bmesh.new(); F.ball(bm, 1.0, sub=4); FLARE = F.obj("flare", F.done(bm, "flare"), fl)
    BEAML = F.light("beaml", "POINT", (0.3, 0.8, 1.0), 0, (0, 0, 14), 1.2)
    # the roof it cracks
    n = 70; verts = []; faces = []
    for i in range(n + 1):
        for j in range(n + 1):
            x = -40 + 80 * i / n; y = -40 + 74 * j / n
            verts.append((x, y, CEIL + .55 * noise.noise(Vector((x * .3, y * .3, 4.0))) + .25 * noise.noise(Vector((x, y, 2.0))) + .35))
    for i in range(n):
        for j in range(n):
            a = i * (n + 1) + j; faces.append((a, a + 1, a + n + 2, a + n + 1))
    me = F.bpy.data.meshes.new("roof"); me.from_pydata(verts, [], faces)
    CEIL_O = F.obj("roof", me, F.ROCK)
    HANG = []
    for i in range(70):
        x, y = rr.uniform(-22, 22), rr.uniform(-6, 22); h = rr.uniform(.6, 2.6)
        o = F.inst(F.TITE, (x, y, CEIL + .5), scale=(rr.uniform(.25, .7), rr.uniform(.25, .7), h)); HANG.append(o)
    crack = F.mat("crackm", (0.0, 0.2, 0.3), 0.5, emit=(0.35, 0.9, 1.0), estr=6)
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=5, radius1=1.0, radius2=.6, depth=1.0)
    seg = F.done(bm, "seg", False); seg.materials.append(crack)
    CRACKS = []                                        # (object, start, direction, length, distance from the hit)
    for arm in range(11):
        a = arm / 11 * 6.283 + rr.uniform(-.2, .2); p = Vector((0, 0, 0)); dist = 0.0
        while dist < rr.uniform(6, 12):
            a2 = a + rr.uniform(-.7, .7); L = rr.uniform(.6, 1.5)
            d = Vector((math.cos(a2), math.sin(a2), 0))
            CRACKS.append((F.obj("crk", seg), p.copy(), d, L, dist, max(.03, .17 * (1 - dist / 13))))
            p += d * L; dist += L
    # what falls out of it
    ph = F.PH_ME[0]
    RAIN = [(F.link(F.bpy.data.objects.new("rain", ph)), [rr.random() for _ in range(8)]) for _ in range(230)]
    rocks = []
    for k in range(3):
        bm = bmesh.new(); F.ball(bm, 1.0, sub=2)
        for v in bm.verts: v.co *= 1 + noise.noise(v.co * 2.0 + Vector((k * 7, 0, 0))) * .7
        rocks.append(F.done(bm, "chunk%d" % k, False)); rocks[-1].materials.append(F.ROCK)
    ROCKS = [(F.link(F.bpy.data.objects.new("chunk", rocks[i % 3])), [rr.random() for _ in range(8)]) for i in range(55)]

def emis(m, color=None, strength=None):
    p = m.node_tree.nodes["Principled BSDF"]
    if color: p.inputs["Emission Color"].default_value = (*color, 1)
    if strength is not None and not p.inputs["Emission Strength"].links: p.inputs["Emission Strength"].default_value = strength

THEMES = {
    "p2": dict(world=(0.022, 0.001, 0.006), screens=[0xff2a3a, 0xff3d86, 0xff6a1a, 0xe81e5a, 0xff9a20], crystal=[0xff2f55, 0xd8206a, 0xff5a2a, 0xb0188a],
               rim=0xff4a78, spike=0xff3a80, belly=0xff8a1a, hoard=[(1.0, .12, .2), (1.0, .3, .06), (1.0, .08, .4), (.8, .05, .25)], cave=[(1.0, .12, .15), (1.0, .2, .35), (.9, .08, .2)],
               key=(1.0, .8, .78), rimg=(1.0, .12, .3), rimv=(1.0, .38, .08), mote=(1.0, .25, .15)),
    "p3": dict(world=(0.001, 0.004, 0.016), screens=[0x28e8ff, 0xc8f4ff, 0x2a78ff, 0x8a6aff, 0x18b8e8], crystal=[0x18d8ff, 0x3a5cff, 0x9adcff, 0x5a2ae0],
               rim=0x1a70ff, spike=0x10c8ff, belly=0x0850a0, hoard=[(.08, .7, 1.0), (.25, .3, 1.0), (.05, .4, 1.0), (.5, .2, 1.0)], cave=[(.1, .7, 1.0), (.35, .25, 1.0), (.15, .4, 1.0)],
               key=(.95, .97, .95), rimg=(.05, .55, 1.0), rimv=(.4, .2, 1.0), mote=(.4, .85, 1.0)),
}

def theme(key):
    """Repaint the cave and the creature."""
    th = THEMES[key]; rr = random.Random(5)
    F.bg.inputs["Color"].default_value = (*th["world"], 1)
    k = 1.2 if key == "p2" else 1.35
    F.bpy.data.objects["cave"].scale = (k, k, k)
    pal = [F.lin(c) for c in th["screens"]]
    for p in F.PHONES: p[7] = pal[rr.randrange(len(pal))]
    for me, c in zip(F.XME, th["crystal"]):
        col = F.lin(c); m = me.materials[0]; emis(m, col)
        m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (col[0] * .25, col[1] * .25, col[2] * .25, 1)
    for m in (F.SKIN, F.SKIN_T, F.HEADS): emis(m, F.lin(th["rim"]))
    emis(F.SPIKE, F.lin(th["spike"]), 1.6); emis(F.WING, F.lin(0x3414b0) if key == "p3" else F.lin(0x9a1c80), .35)
    emis(F.BELLY, F.lin(th["belly"]), .25 if key == "p3" else .4); emis(F.MOTE.materials[0], th["mote"])
    emis(F.EYE, (1.0, .09, .01) if key == "p2" else (.45, .95, 1.0))
    for l, c in zip(F.HOARD, th["hoard"]): l.data.color = c
    for l, c in zip(F.CAVEL, th["cave"]): l.data.color = c
    F.KEY.data.color = th["key"]; F.RIMG.data.color = th["rimg"]; F.RIMV.data.color = th["rimv"]
    for o, _ in F.BUBBLES[:8]:                         # calmer bubble colours, so their marks stay readable
        for m in o.data.materials: emis(m, strength=.8 if m.name.startswith("bub") and not m.name.startswith("bubt") else 1.8)
    if key == "p3":                                     # its throat burns screen-blue
        for n in F.THROAT.node_tree.nodes:
            if n.type == "EMISSION": n.inputs["Color"].default_value = (0.2, 0.75, 1.0, 1)
        emis(F.MAW, (0.02, .15, .5)); emis(F.TONG, (0.2, .5, 1.0))

def hide_extras():
    for o in F.ARCS + F.CSPIKES + [F.COIL.o, F.RING] + F.CANDLE: o.hide_render = True
    for o, r in F.WARMS: o.hide_render = True
    for o, r in F.BUBBLES: o.hide_render = True
    for o in SHIELD + [BEAM, CORE, FLARE, CEIL_O] + HANG: o.hide_render = True
    for c in CRACKS: c[0].hide_render = True
    for o, r in RAIN + ROCKS: o.hide_render = True
    BEAML.data.energy = 0
    for l in (F.BUZZL, F.EYEL, F.MOUTHL, F.HIT, F.CANDLEL, F.WARM): l.data.energy = 0

def facing(p, spin=0.0):
    return (F.cam.location - p).to_track_quat("Z", "Y") @ Euler((0, 0, spin)).to_quaternion()

def world_base(t, level=1.0, shock=None):
    def on(i, x, y, rnd):
        pulse = .65 + .35 * math.sin(t * 9.4 - math.hypot(x, y) * .9)          # waves of alerts run out from it
        return (.2 + .8 * (rnd * 3.7 % 1)) * pulse * level
    F.screens(on, 3.0 + t, None, 1.0, shock)
    F.dust(t)

def lights(k=1.0, pulse=0.0):
    for l, e in zip(F.HOARD, (700, 700, 480, 700)): l.data.energy = e * k * (1 + .8 * pulse)
    F.KEY.data.energy = 1100 * k
    F.RIMG.data.energy = 3400 * k * (1 + .4 * pulse); F.RIMV.data.energy = 2800 * k * (1 + .4 * pulse)
    for l, e in zip(F.CAVEL, (1000, 1200, 1900)): l.data.energy = e * (1 + 1.8 * pulse)
    for mt, base in F.XM: mt.default_value = base * (.85 + 2.0 * pulse)

def shockring(t, t0, speed=12.0, z=1.8, color=(1.0, .25, .35)):
    F.RING.hide_render = not (t0 <= t < t0 + 1.1)
    if not F.RING.hide_render:
        rad = 3.0 + (t - t0) * speed
        F.RING.location = (0, -1.5, z - .8 * clamp((t - t0))); F.RING.scale = (rad, rad, 3.0)
        emis(F.RINGM, color, 7 * (1 - smooth(t0 + .4, t0 + 1.1, t)))

# ---------------------------------------------------------------- phase 2: Angry
def phase2(t, env):
    hide_extras()
    talk = env(t)
    grow = 1.0 + .16 * smooth(2.95, 3.3, t)
    shot = 0 if t < 1.75 else (1 if t < 2.95 else 2)
    world_base(t, 1.0, t - 3.1 if t >= 3.1 else None)
    nk = [F.NECK_UP, F.NECK_LUNGE, F.NECK_BELLOW]
    snarl = smooth(1.75, 2.1, t)
    if shot == 0: w = [.55, 0, .45]; hr = (.02 - .1 * talk, -.12 + .1 * math.sin(t * 2), -.04); jaw = .14 + .55 * talk; up = .08 * talk
    elif shot == 1:
        w = [0, .25 + .5 * snarl, .75 - .5 * snarl]
        hr = (.12 - .06 * snarl, -.05 + math.sin(t * 33) * .02 * snarl, -.04 + math.sin(t * 27) * .03 * snarl)
        jaw = .18 + .45 * snarl + .35 * talk; up = .12 + .22 * snarl + .08 * talk
    else:
        roar = smooth(3.02, 3.18, t) * (1 - .5 * smooth(4.3, 5.2, t))
        w = [0, 0, 1]; hr = (-.1 + math.sin(t * 31) * .03 * roar, math.sin(t * 2.2) * .07, -.04)
        jaw = .25 + .75 * roar + .04 * math.sin(t * 34); up = .1 + .28 * roar
    tot = sum(w); w = [a / tot for a in w]
    fold = .3 * (1 - smooth(0, .45, t)) - .12 * math.sin(math.pi * smooth(2.95, 3.45, t))
    flap = math.sin(t * 3.0) * .05 + math.sin((t - 3.0) * 8.0) * .15 * smooth(3.0, 3.2, t) * (1 - .6 * smooth(4.0, 5.0, t))
    F.ST["curl"] = 0.0; F.ST["wlit"] = 1.0
    F.pose((0, 0, 1.0), grow, t, nk, w, hr, jaw, 1.0, fold, flap, 0.0, True)
    F.maw(True, t, jaw, up)
    F.set_timer(F.TIMER_A, F.ST["R"] @ T(0, -1.75, 2.8))
    # the phones on its wings wake one by one
    pal = [F.lin(c) for c in THEMES["p2"]["screens"]]
    for wg in F.WINGS:
        order = sorted(range(len(wg.phones)), key=lambda j: abs(wg.phones[j][0].matrix_world.translation.x))
        for rank, j in enumerate(order):
            o = wg.phones[j][0]; t0 = .16 + rank * .19; d = t - t0
            col = pal[(rank + (2 if wg.s > 0 else 0)) % len(pal)]
            a = .012 if d < 0 else 1.0 + 2.2 * math.exp(-d * 5) + .2 * math.sin(t * 12 + rank)
            o.color = (*col, a)
            if 0 <= d < .5: o.matrix_world = o.matrix_world @ Matrix.Scale(1 + .4 * math.exp(-d * 9), 4)
    lit = smooth(.1, 1.8, t)
    pulse = .25 * max(0, math.sin(t * 9.4)) + (1.3 * math.exp(-(t - 3.1) * 2.4) if t >= 3.1 else 0)
    lights(.45 + .55 * lit, pulse)
    F.EYE.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 2.2 + 4.0 * math.exp(-((t - 2.1) * 4) ** 2)
    F.EYEL.location = F.ST["eyes"]; F.EYEL.data.color = (1.0, .1, .02); F.EYEL.data.energy = 45
    F.MOUTHL.location = F.ST["HM"] @ Vector((0, -.42, 1.25)); F.MOUTHL.data.color = (1.0, .25, .06); F.MOUTHL.data.energy = 26 * smooth(.3, .8, jaw)
    F.TIMERL.data.energy = 20; F.TIMERL.location = F.ST["claws"] + Vector((0, -.8, 0))
    shockring(t, 3.1)
    # cameras
    if shot == 0:                                                     # along the right wing as it lights up
        pts = sorted((o[0].matrix_world.translation.copy() for o in F.WINGS[1].phones), key=lambda p: p.x)
        inner = (pts[0] + pts[1] + pts[2]) / 3; outer = (pts[-1] + pts[-2] + pts[-3]) / 3
        k = smooth(-.1, 1.75, t); tgt = inner.lerp(outer, k * .85 + .08)
        sh = sum(.07 * math.exp(-(t - (.16 + i * .19)) * 14) for i in range(8) if t >= .16 + i * .19)
        F.look(tgt + vl((-3.6, -8.6, -1.4), (-1.2, -7.6, -.6), k), tgt, lerp(42, 46, k), None, sh, t, lerp(-.14, .06, k))
    elif shot == 1:                                                   # face filling the frame
        k = smooth(1.75, 2.95, t)
        tgt = F.ST["HM"] @ Vector((0, -.05, .9))
        F.look(tgt + vl((1.6, -11.2, -1.2), (.7, -9.4, -.9), k), tgt, 43, None, .03 + .12 * snarl * math.exp(-max(0, t - 2.1) * 2), t, .16 - .05 * k)
    else:
        k = smooth(2.95, 5.5, t)
        F.look(vl((-3.0, -24.0, 3.2), (1.6, -28.0, 4.4), k), vl((0, -1.0, 7.6), (0, -.8, 6.8), k), 27, None,
               (.4 * math.exp(-max(0, t - 3.1) * 3) if t >= 3.05 else 0) + .025, t, lerp(-.06, .02, k))
    # the shield of notifications: it spins low round its body and behind its head, never across the face
    if t >= 3.05:
        for ring, (rad, z0, tilt, speed, off) in enumerate(((7.0, 5.2, 2.2, 1.5, 0), (8.6, 3.1, -1.1, -1.15, 24))):
            grown = smooth(3.05 + ring * .15, 3.75 + ring * .15, t); r = lerp(2.0, rad, grown)
            sq = .72
            S_ = SHIELD[ring]; S_.hide_render = False
            S_.matrix_world = T(0, -1.5, z0) @ RX(math.atan2(tilt, rad * sq)) @ Matrix.Diagonal((r, r * sq, 1.6, 1))
            for i in range(24):
                o, rn = F.BUBBLES[off + i]
                a = i / 24 * 6.283 + (t - 3.0) * speed * (1 + 1.2 * math.exp(-(t - 3.0) * 1.8))
                p = Vector((math.cos(a) * r, -1.5 + math.sin(a) * r * sq, z0 + tilt * math.sin(a) + math.sin(t * 5 + i) * .08))
                s = (.62 + rn[5] * .25) * smooth(3.05 + i * .012, 3.35 + i * .012, t)
                o.hide_render = s < .02
                o.matrix_world = Matrix.LocRotScale(p, facing(p, math.sin(t * 3 + i) * .12), Vector((s, s, s)))

# ---------------------------------------------------------------- phase 3: Furious
BEAM_AT, CALM_AT = 2.9, 4.3
def phase3(t, env):
    hide_extras()
    talk = env(t)
    shot = 0 if t < 1.5 else (1 if t < BEAM_AT else (2 if t < CALM_AT else 3))
    world_base(t, 1.0 - .25 * smooth(2.0, 2.8, t) * (1 - smooth(2.9, 3.0, t)), t - .2 if .2 <= t < 2.4 else None)
    CEIL_O.hide_render = False
    for o in HANG: o.hide_render = False
    grow = 1.0 + .18 * smooth(.05, 1.3, t)
    lift = 2.9 * smooth(.08, 1.35, t) - 1.5 * (1 if BEAM_AT <= t < CALM_AT else 0) + .38 * math.sin(t * 6.6) * smooth(.9, 1.5, t)
    flap = math.sin(t * 6.6 + 1.2) * (.46 if shot == 0 else .24)
    charge = smooth(1.5, 2.85, t)
    nk = [F.NECK_UP, F.NECK_BELLOW, F.NECK_INHALE]
    gape = smooth(1.6, 2.1, t)
    if shot == 0: w = [.6, .4, 0]; hr = (-.08 - .25 * talk, -.1, -.04); jaw = .18 + .55 * talk; up = .1 * talk
    elif shot == 1:
        w = [0, .7, .3]; shk = math.sin(t * 40) * .025 * charge
        hr = (-.12 - .06 * charge, -.05 + shk, -.04 + shk); jaw = .25 + .65 * gape + .06 * talk; up = .1 + .34 * gape
    elif shot == 2:
        swing = smooth(BEAM_AT, CALM_AT, t)
        w = [0, .55, .45]; hr = (-.5 + math.sin(t * 37) * .02 - .08 * swing, 1.05 + .2 * swing, 0); jaw = .95 + .04 * math.sin(t * 38); up = .42
    else:
        roar = smooth(CALM_AT, CALM_AT + .15, t) * (1 - .35 * smooth(5.2, 5.9, t))
        w = [0, 1, 0]; hr = (-.08 + math.sin(t * 29) * .03 * roar, math.sin(t * 2.4) * .08, -.04); jaw = .3 + .7 * roar + .04 * math.sin(t * 33); up = .12 + .26 * roar
    tot = sum(w); w = [a / tot for a in w]
    F.ST["curl"] = 0.0; F.ST["wlit"] = 1.9
    F.pose((0, 0, 1.0 + lift), grow, t, nk, w, hr, jaw, 1.0, 0.0, flap, .0, True)
    span = 1.0 + .28 * smooth(.15, 1.2, t)
    for wg in F.WINGS:                                                # the wings swell
        M = wg.o.matrix_world.copy(); wg.set(M @ Matrix.Scale(span, 4), 0.0)
        for j, entry in enumerate(wg.phones):
            col = F.lin(THEMES["p3"]["screens"][(j + (2 if wg.s > 0 else 0)) % 5])
            entry[0].color = (*col, 1.0 + .8 * max(0, math.sin(t * 17 + j * 2.3)))
    F.maw(shot > 0 or talk > .15, t, jaw, up)
    F.set_timer(F.TIMER_A, F.ST["R"] @ T(0, -1.75, 2.8))
    HM = F.ST["HM"]; mouth = HM @ Vector((0, -.4, 1.75))
    hitp = (1.3 * math.exp(-(t - .25) * 2.5) if t >= .25 else 0) + (.9 if BEAM_AT <= t < CALM_AT else 0) + (.8 * math.exp(-(t - CALM_AT) * 2) if t >= CALM_AT else 0)
    lights(.72 - .35 * charge * (1 - smooth(BEAM_AT, BEAM_AT + .05, t)), hitp * .7)
    F.EYE.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 2.0 + 2.5 * charge
    F.EYEL.location = F.ST["eyes"]; F.EYEL.data.color = (.3, .85, 1.0); F.EYEL.data.energy = 55
    F.MOUTHL.location = HM @ Vector((0, -.42, 1.25)); F.MOUTHL.data.color = (.2, .7, 1.0)
    F.MOUTHL.data.energy = 20 * smooth(.3, .8, jaw) + 90 * charge * (1 - smooth(BEAM_AT, CALM_AT, t))
    F.TIMERL.data.energy = 25; F.TIMERL.location = F.ST["claws"] + Vector((0, -.8, 0))
    shockring(t, .25, 13.0, 1.9, (.3, .85, 1.0))
    # cameras
    if shot == 0:                                                     # it leaves the ground
        k = smooth(0, 1.5, t)
        F.look(vl((-8.0, -21.0, 1.4), (-4.5, -23.5, 1.9), k), Vector((0, -.5, 6.0 + lift * 1.15)), lerp(26, 25, k), None,
               .06 + (.35 * math.exp(-max(0, t - .25) * 3.5) if t >= .25 else 0), t, lerp(.1, .02, k))
    elif shot == 1:                                                   # the throat fills with light
        k = smooth(1.5, BEAM_AT, t)
        tgt = HM @ Vector((0, -.4, 1.1))
        F.look(tgt + vl((3.6, -13.0, -2.3), (2.4, -11.4, -1.8), k), tgt + Vector((0, 0, .15)), 37, None, .015 + .09 * charge ** 2, t, -.2 + .04 * k)
    elif shot == 2:
        k = smooth(BEAM_AT, CALM_AT, t)
        F.look(vl((-4.0, -31.0, 4.0), (-1.0, -32.0, 4.6), k), vl((3.6, -2.0, 11.9), (4.4, -2.0, 12.3), k), 23.5, None,
               .12 + .4 * math.exp(-(t - BEAM_AT) * 3), t, lerp(-.06, .0, k))
    else:
        k = smooth(CALM_AT, 5.92, t)
        F.look(vl((2.2, -28.0, 2.6), (-.6, -30.5, 3.4), k), vl((0, -.5, 9.4), (0, -.5, 9.0), k), 29, None,
               .04 + .3 * math.exp(-(t - CALM_AT) * 3), t, lerp(.04, -.01, k))
    # sparks of light drawn into its mouth before the beam
    if 1.5 <= t < BEAM_AT:
        for i, (o, r) in enumerate(F.MOTES):
            u = (t * (1.1 + r[3]) + r[4]) % 1.0
            a = r[0] * 6.283; el = (r[1] - .5) * 2.6; rad = (1 - u) ** 1.3 * (2.0 + r[2] * 3.5)
            o.location = mouth + Vector((math.cos(a) * math.cos(el), -abs(math.sin(a)) * math.cos(el) * .7, math.sin(el))) * rad
            s = (.012 + .03 * r[4]) * charge * (.4 + u); o.scale = (s, s, s)
    # the beam, and the roof giving way
    d = (HM.to_3x3() @ Vector((0, 0, 1))).normalized()
    if BEAM_AT <= t < CALM_AT:
        L = min(20.0, (CEIL - mouth.z) / max(.3, d.z)) + .3
        on = smooth(BEAM_AT, BEAM_AT + .1, t) * (1 - smooth(CALM_AT - .18, CALM_AT, t))
        q = d.to_track_quat("Z", "Y")
        r = .62 * on * (1 + .12 * math.sin(t * 57))
        BEAM.matrix_world = Matrix.LocRotScale(mouth - d * .2, q, Vector((r, r, L)))
        CORE.matrix_world = Matrix.LocRotScale(mouth, q, Vector((r * .34, r * .34, L)))
        FLARE.matrix_world = Matrix.LocRotScale(mouth + d * (L - .5), q, Vector((1, 1, .6)) * (2.1 * on * (1 + .15 * math.sin(t * 43))))
        for o in (BEAM, CORE, FLARE): o.hide_render = on < .05
        BEAML.location = mouth + d * (L - 2.0); BEAML.data.energy = 5000 * on
    m0 = F.ST.get("hit")
    if BEAM_AT <= t < BEAM_AT + .2 or m0 is None:
        L0 = (CEIL - mouth.z) / max(.3, d.z); F.ST["hit"] = Vector((mouth.x + d.x * L0, mouth.y + d.y * L0, CEIL)) if t >= BEAM_AT else Vector((9.0, -5.0, CEIL))
    hit = F.ST["hit"]
    if t >= BEAM_AT + .1:
        front = (t - BEAM_AT - .1) * 13.0
        for o, p, dr_, L, dist, th in CRACKS:
            g = clamp((front - dist) / L)
            o.hide_render = g <= .01
            if g > .01:
                a = Vector((hit.x, hit.y, CEIL - .42)) + p
                o.matrix_world = Matrix.LocRotScale(a + dr_ * (L * g / 2), dr_.to_track_quat("Z", "Y"), Vector((th, th, L * g)))
        for i, (o, r) in enumerate(RAIN):
            born = BEAM_AT + .25 + r[0] * 1.9
            d_ = t - born
            if d_ < 0: continue
            spread = 3.0 + 11.0 * smooth(3.1, 4.3, born)
            x = hit.x * .7 * (1 - smooth(3.1, 4.3, born)) + (r[1] - .5) * 2 * spread; y = hit.y * .5 - 2 + (r[2] - .5) * spread
            if abs(x) < 2.6 and y < 1.0: x += 5.2 if x >= 0 else -5.2                   # not in front of its face
            z = CEIL - .5 - 3.0 * d_ - 7.0 * d_ * d_
            floor = F.mound_h(x, y) + .15 + r[3] * .3
            if z < floor: z = floor + max(0, math.sin(min(3.14, (floor - z) * .5))) * .35; spin = 0
            else: spin = d_ * (3 + r[4] * 5)
            o.location = (x, y, z); o.rotation_euler = (spin * (r[5] - .5) * 2, spin * (r[6] - .5) * 2, r[7] * 6.3)
            s = 1.0 + r[3] * .5; o.scale = (s, s, s); o.hide_render = False
            col = F.lin(THEMES["p3"]["screens"][i % 5]); o.color = (*col, 1.3 + .7 * math.sin(t * 15 + i))
        for i, (o, r) in enumerate(ROCKS):
            born = BEAM_AT + .15 + r[0] * 1.6; d_ = t - born
            if d_ < 0: continue
            x = hit.x + (r[1] - .5) * (6 + 14 * r[0]); y = hit.y + (r[2] - .5) * 9
            if abs(x) < 2.6 and y < 1.0: x += 5.2 if x >= 0 else -5.2
            z = CEIL - .4 - 4.0 * d_ - 8.0 * d_ * d_
            floor = F.mound_h(x, y) + .1
            o.location = (x, y, max(floor, z)); s = .12 + r[3] * r[3] * .55; o.scale = (s, s * .8, s * 1.2)
            o.rotation_euler = (d_ * r[4] * 6, d_ * r[5] * 6, r[6] * 6) if z > floor else (r[4] * 3, r[5] * 3, r[6] * 6)
            o.hide_render = False

def render(key, f, path=None, samples=8, scale=100):
    t = f / FPS
    (phase2 if key == "p2" else phase3)(t, ENV[key])
    F.C_.samples = samples; F.S.render.resolution_percentage = scale
    F.S.render.filepath = path or os.path.join(RAWDIR[key], "%04d.png" % f)
    F.bpy.ops.render.render(write_still=True)

# ================================================================ finishing: captions, title, sound, encode
INFO = {
    "p2": dict(voice="dragon_ph2", line="“Ping! Ping! Ping!”", linec=(255, 196, 200), label="PHASE 2", labelc=(255, 120, 140),
               title="PHASE 2 · ANGRY", sub="THE DISTRACTION DRAGON", titleat=3.9, glowc=(255, 30, 70)),
    "p3": dict(voice="dragon_ph3", line="“Every screen… is mine!”", linec=(190, 235, 255), label="PHASE 3", labelc=(120, 215, 255),
               title="PHASE 3 · FURIOUS", sub="THE DISTRACTION DRAGON", titleat=4.5, glowc=(20, 140, 255)),
}

def picture(job):
    key, i, span = job
    I = INFO[key]; t = i / FPS; dur = LEN[key] / FPS
    im = Image.open(os.path.join(RAWDIR[key], "%04d.png" % i)).convert("RGB")
    im = im.resize((P.W, P.PH), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 55, 2))
    a = P.glow(im) * P.VIG
    k = P.smooth(I["titleat"] - .15, I["titleat"] + .3, t)
    a = np.minimum(a * (1 - P.SHADE * .62 * k), 255) * P.smooth(-.05, .14, t)
    cv = Image.new("RGBA", (P.W, P.H), (0, 0, 0, 255))
    cv.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (0, P.TOPY))
    P.text(cv, I["label"], 32, 19, .6 * P.window(t, .1, dur), track=9, fill=I["labelc"])
    P.text(cv, I["line"], P.H - P.TOPY + 28, 30, P.window(t, *span), "DejaVuSerif.ttf", I["linec"])
    k = P.smooth(I["titleat"], I["titleat"] + .28, t)
    s = 1 + .25 * (1 - k)
    P.text(cv, I["title"], P.TOPY + P.PH - 118, int(58 * s), k, track=9, glowc=I["glowc"])
    P.text(cv, I["sub"], P.TOPY + P.PH - 40, 17, k, track=6, fill=(240, 244, 255))
    cv.convert("RGB").save(os.path.join(HERE, "fin", key, "%04d.jpg" % i), quality=94)

def score_p2(m):
    d = m.dur; t = P.tt(d)
    m.put(0, (np.tanh(np.sin(2 * np.pi * 55 * t) * 2) * (.5 + .5 * np.abs(np.sin(2 * np.pi * 2.6 * t)))).astype(np.float32), .09, 0, .1)
    P.pad(m, 0, 3.0, [73.4, 77.8, 110], 1.1, .2, .4, 6)
    notes = (523.3, 622.3, 698.5, 830.6, 932.3, 1046.5, 1244.5, 1396.9)
    for k, n in enumerate(notes):                      # a phone wakes, a little louder each time
        P.ping(m, .16 + k * .19, n, 1.0 + k * .12, (-1) ** k * .6)
        P.buzz(m, .16 + k * .19, .09, .6)
    P.whoosh(m, 1.55, .35, .5, 200, 3000)
    P.boom(m, 1.75, .9, 42, 1.2)
    P.rattle(m, 1.8, 1.0, 40, .8)
    for a in (2.0, 2.35, 2.7): P.buzz(m, a, .22, 1.0)
    P.boom(m, 3.1, 1.3, 32, 1.6); P.whoosh(m, 2.95, .7, .55, 120, 2600); P.rattle(m, 3.1, 1.0, 120, 1.7)
    for k in range(34):                                # the shield spins up
        u = k / 34
        P.ping(m, 3.2 + u * 1.9, notes[(k * 3) % 8] * (2 if k % 6 == 0 else 1), .6 - .25 * u, math.sin(k * .8))
    for a in (3.35, 3.85, 4.35, 4.85): P.whoosh(m, a, .5, .22, 400, 4000, math.sin(a * 4) * .8)
    P.boom(m, 3.9, .9, 44, 1.0)
    P.pad(m, 3.85, 1.65, [73.4, 110, 146.8, 155.6, 220], 1.6, .03, .35, 6)

def score_p3(m):
    d = m.dur
    P.pad(m, 0, 2.9, [55, 82.4, 110, 130.8], 1.1, .3, .2, 6)
    P.boom(m, .25, 1.3, 34, 1.8); P.rattle(m, .25, 1.2, 130, 1.6)
    for k, a in enumerate((.05, .5, .95, 1.42, 1.9, 2.38)): P.whoosh(m, a, .42, .5 if k < 4 else .25, 90, 1200, (-1) ** k * .4)
    d2 = 1.4; t2 = P.tt(d2)                            # the charge climbs
    rise = ((t2 / d2) ** 2 * np.clip((d2 - t2) / .03, 0, 1)).astype(np.float32)
    m.put(1.5, P.sine(180 + 1500 * (t2 / d2) ** 2, d2) * rise, .16, 0, .3)
    m.put(1.5, m.noise(d2, 1200, 9000) * rise, .2, 0, .2)
    # the beam
    d3 = CALM_AT - BEAM_AT; t3 = P.tt(d3)
    saw = sum(np.sin(2 * np.pi * 92 * h * t3 + h) / h for h in range(1, 30)).astype(np.float32)
    e = (np.clip(t3 / .03, 0, 1) * np.clip((d3 - t3) / .2, 0, 1)).astype(np.float32)
    m.put(BEAM_AT, np.tanh(saw * (1 + .5 * np.sin(2 * np.pi * 43 * t3)).astype(np.float32) * 1.6) * e, .36, 0, .25)
    m.put(BEAM_AT, m.noise(d3, 800, 9000, .4) * e, .25, 0, .2)
    m.put(BEAM_AT, P.sine(1760 + 40 * np.sin(2 * np.pi * 31 * t3), d3) * e, .07, 0, .4)
    P.boom(m, BEAM_AT, 1.4, 30, 1.6)
    for k in range(90):                                # the roof splits
        o = 3.05 + m.rng.uniform(0, 1.5); ln = m.rng.uniform(.01, .05)
        m.put(o, m.noise(ln, 900, 9000) * P.env(ln, .001, None, 90), m.rng.uniform(.06, .3), m.rng.uniform(-.8, .8), .5)
    P.rattle(m, 3.6, 2.2, 110, 1.6)
    for a in (3.55, 3.85, 4.2, 4.6, 5.05): P.boom(m, a, .5, m.rng.uniform(46, 70), .7, m.rng.uniform(-.7, .7))
    P.boom(m, 4.5, .9, 44, 1.0)
    P.pad(m, 4.45, 1.45, [55, 110, 164.8, 220, 261.6], 1.6, .03, .35, 6)

def finish(key):
    from multiprocessing import Pool
    I = INFO[key]; n = LEN[key]; dur = n / FPS
    os.makedirs(os.path.join(HERE, "fin", key), exist_ok=True)
    m = P.Mix(dur, 31 if key == "p2" else 47)
    (score_p2 if key == "p2" else score_p3)(m)
    out = m.dry.copy(); ir_n = int(2.6 * P.SR)
    for ch in range(2):
        ir = m.noise(2.6, 150, 5500) * np.exp(-P.tt(2.6) * 2.4).astype(np.float32); ir[: int(.022 * P.SR)] = 0
        ir /= np.sqrt((ir ** 2).sum()); size = 1 << int(np.ceil(np.log2(m.N + ir_n)))
        out[:, ch] += np.fft.irfft(np.fft.rfft(m.wet[:, ch], size) * np.fft.rfft(ir, size), size)[:m.N].astype(np.float32) * .55
    out = out[: int(dur * P.SR)]; out = np.tanh(out * 1.1); out /= np.abs(out).max() / .9
    big = P.roar(m)                                    # the same three-throated roar as its entrance
    at, gain = (3.1, .75) if key == "p2" else (CALM_AT, .8)
    i = int(at * P.SR); big = big[: len(out) - i]
    out[i:i + len(big)] += (big * gain)[:, None]
    out = np.tanh(out * 1.05); out /= np.abs(out).max() / .95
    v = P.voice(I["voice"]); a = VOICE_AT[key]; words = P.spoken(v)
    tm = np.arange(len(out)) / P.SR
    duck = 1 - .68 * (np.clip((tm - a + .15) / .15, 0, 1) * np.clip((a + words + .25 - tm) / .25, 0, 1))
    out *= duck[:, None].astype(np.float32)
    j = int(a * P.SR); v = v[: len(out) - j]; out[j:j + len(v)] += (v * .86)[:, None]
    out /= max(1.0, np.abs(out).max() / .97)
    fade = int(P.SR * .2); out[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)[:, None]
    wav = os.path.join(HERE, "sound_%s.wav" % key)
    with wave.open(wav, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(P.SR); w.writeframes((out * .68 * 32767).astype(np.int16).tobytes())
    span = (max(0, a - .05), a + max(words + .5, 2.0))
    with Pool(4) as pool: pool.map(picture, [(key, i, span) for i in range(n)])
    dst = os.path.join(P.DEST, "dragon-%s.mp4" % key)
    for crf in (25, 27, 29, 31):
        subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", os.path.join(HERE, "fin", key, "%04d.jpg"), "-i", wav,
                               "-c:v", "libx264", "-preset", "slow", "-crf", str(crf), "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", "-shortest", dst])
        if os.path.getsize(dst) < 2_450_000: break
    print(dst, os.path.getsize(dst), "crf", crf, "caption", span, flush=True)

if __name__ == "__main__":
    import time
    mode = sys.argv[1]
    if mode == "finish":
        for key in sys.argv[2:]: finish(key)
    else:
        key = sys.argv[2]; os.makedirs(RAWDIR[key], exist_ok=True)
        build(); theme(key); ENV = {key: voice_env(key)}
        if mode == "stills":
            for f in map(int, sys.argv[3:]):
                a = time.time(); render(key, f, os.path.join(HERE, "tex", "%s_%04d.png" % (key, f)), 8, 60)
                print("STILL", f, round(time.time() - a, 1), flush=True)
        else:
            for f in range(LEN[key]):
                p = os.path.join(RAWDIR[key], "%04d.png" % f)
                if not os.path.exists(p):
                    a = time.time(); render(key, f, p + ".part.png"); os.replace(p + ".part.png", p)
                    print("F", f, round(time.time() - a, 1), flush=True)
