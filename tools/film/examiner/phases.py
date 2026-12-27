"""The Final Examiner: the two films shown when he gets stronger in a fight. Same hall and creature as film.py.
   FILM_WORK=<scratch folder> python phases.py stills p2 0 40 ...   |   render   |   post"""
import os, sys, json, math, random, subprocess, time
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
WORK = os.environ.get("FILM_WORK") or os.path.join(HERE, "work")
FPS = 24
LEN = {"p2": int(5.6 * FPS), "p3": int(5.8 * FPS)}
RAW = {p: os.path.join(WORK, p, "raw") for p in LEN}; FIN = {p: os.path.join(WORK, p, "fin") for p in LEN}
for d in list(RAW.values()) + list(FIN.values()): os.makedirs(d, exist_ok=True)
SHOTS = {"p2": (0, 1.45, 2.6, 4.1, 5.6), "p3": (0, 1.35, 2.75, 3.85, 5.8)}
HIT = {"p2": 1.62, "p3": 3.95}

# ================================================================ the scene
def build():
    global F, bpy, Vector, Matrix, noise, DESKOBJ, SHEETS, CROSSES, BIGPEN, FAN, DIAL, HM, HH, CAP, DEBRIS, RAMPS, BASE
    import film as F
    import bpy
    from mathutils import Vector, Matrix, noise
    R = random.Random(41)
    names = {m.name for m in F.DESKS}
    DESKOBJ = [(o, o.location.copy(), o.rotation_euler.copy(), [R.random() for _ in range(6)]) for o in F.S.objects if o.type == "MESH" and o.data.name in names]
    # answer sheets, one for every desk that can be seen
    mats = [F.page_mat("sheet%d" % i, F.paper_img(os.path.join(F.TEX, "s%d.png" % i), 31 + i, w=300, h=400, rows=8), .34) for i in range(4)]
    quads = [F.quad(.9, 1.2, m, True) for m in mats]
    SHEETS = []
    for o, loc, rot, r in DESKOBJ:
        if loc.y < 62 and abs(loc.x) < 24:
            for k in range(2 if loc.y < 28 else 1):
                SHEETS.append((F.put_obj(quads[len(SHEETS) % 4]), loc.copy(), [R.random() for _ in range(8)], k))
    # the giant red crosses: brush strokes drawn from one end
    ink = F.mat("crossink", (.5, .0, .02), .4, emit=(1.0, .0, .012), estr=1.7)
    CROSSES = []
    stroke = [F.tube_me([(0, 0, i / 24) for i in range(25)], lambda u, w=w: w * (.35 + .65 * math.sin(math.pi * (.08 + .8 * u)) ** .5) * (1 + .12 * math.sin(u * 37)), ink, 10) for w in (.6, .55)]
    for start, (cx, cz, s, y) in zip((2.68, 3.05, 3.4), ((-10.5, 20.5, 5.0, 46), (11.0, 16.0, 4.4, 44), (9.0, 29.0, 3.6, 50))):
        for k, (a, b) in enumerate((((-1, 1), (1, -1)), ((1, 1), (-1, -1)))):
            p0 = Vector((cx + a[0] * s, y - k * .3, cz + a[1] * s)); p1 = Vector((cx + b[0] * s, y - k * .3, cz + b[1] * s))
            o = F.put_obj(stroke[k]); o.location = p0; o.rotation_mode = "QUATERNION"; o.rotation_quaternion = (p1 - p0).to_track_quat("Z", "Y")
            CROSSES.append((o, p0, p1, start + k * .17, .16))
    def pen_copy(name, parent=None):
        e = F.empty(name, (0, 0, 0), parent)
        for c in F.PEN.children:
            F.put_obj(c.data, c.location.copy(), c.rotation_euler.copy(), c.scale.copy(), e)
        return e
    BIGPEN = pen_copy("bigpen")
    FAN = [pen_copy("fan%d" % i, F.BOSS) for i in range(8)]
    # the hall clock, huge, on the back wall
    DIAL = F.empty("dial", (0, F.WY - 1.0, 27.0))
    face = F.mat("dialface", (.012, .016, .05), .5, emit=(.02, .045, .16), estr=1.0)
    gold = F.mat("dialgold", (.7, .42, .06), .3, metal=.8, emit=(1.0, .5, .05), estr=2.0)
    white = F.mat("dialwhite", (.9, .9, 1.0), .3, emit=(.75, .85, 1.0), estr=3.2)
    F.put_obj(F.cyl_me(14, 14, .2, face, 96, False), (0, .2, 0), (math.pi / 2, 0, 0), parent=DIAL)
    for r, w in ((14.0, .4), (12.6, .1)):
        F.put_obj(F.tube_me([(r * math.sin(a), 0, r * math.cos(a)) for a in [i / 128 * math.tau for i in range(128)]], w, gold, 8, True), parent=DIAL)
    for i in range(60):
        a = i / 60 * math.tau; big = i % 5 == 0
        F.put_obj(F.box_me(.34 if big else .11, .15, 1.5 if big else .6, gold), (11.6 * math.sin(a), -.1, 11.6 * math.cos(a)), (0, a, 0), parent=DIAL)
    for n in range(1, 13):
        a = n / 12 * math.tau
        F.text_obj(str(n), 1.9, white, DIAL, (9.3 * math.sin(a), -.15, 9.3 * math.cos(a)), depth=.05)
    def hand(w, ln, y):
        return F.put_obj(F.mesh("bighand", [(-w, 0, -2), (w, 0, -2), (w * .45, 0, ln * .86), (0, 0, ln), (-w * .45, 0, ln * .86)], [(0, 1, 2, 3, 4)], white), (0, y, 0), parent=DIAL)
    HM = hand(.42, 12.0, -.55); HH = hand(.7, 7.6, -.4)
    F.put_obj(F.sph_me(.9, gold, 20, 12), (0, -.6, 0), parent=DIAL)
    # his square cap, only when furious
    CAP = F.empty("cap", F.H(0, 2.5, -.1), F.HEAD)
    black = F.mat("capblack", (.008, .008, .02), .5)
    F.put_obj(F.box_me(3.5, 3.5, .14, black, .03), (0, 0, .12), (0, 0, math.radians(8)), parent=CAP)
    F.put_obj(F.cyl_me(.9, .8, .45, black, 32), (0, 0, -.14), parent=CAP)
    c = [(x * math.cos(.14) - y * math.sin(.14), x * math.sin(.14) + y * math.cos(.14), .12) for x, y in ((-1.75, -1.75), (1.75, -1.75), (1.75, 1.75), (-1.75, 1.75))]
    F.put_obj(F.tube_me(c, .07, gold, 8, True), parent=CAP)
    F.put_obj(F.sph_me(.22, gold, 12, 8), (0, 0, .26), parent=CAP)
    F.put_obj(F.tube_me([(0, 0, .26), (1.2, -1.0, .24), (1.85, -1.65, .1), (2.0, -1.8, -.6), (2.05, -1.85, -1.4)], .05, gold, 6), parent=CAP)
    F.put_obj(F.cyl_me(.24, .06, .6, gold, 12), (2.05, -1.85, -1.65), parent=CAP)
    chip = [F.box_me(1, .7, .5, F.M_STONE2, .08), F.box_me(.8, .8, .35, F.M_STONE, .06), F.box_me(.5, .3, .9, F.M_BRASS, .04)]
    DEBRIS = [(F.put_obj(chip[i % 3]), [R.random() for _ in range(7)]) for i in range(150)]
    RAMPS = []
    for m in (F.M_ROBE, F.M_HOOD, F.M_SLEEVE):
        r = next(n for n in m.node_tree.nodes if n.type == "VALTORGB")
        RAMPS.append((r, m))
    BASE = {"night": [tuple(e.color) for e in F.night.color_ramp.elements]}

def look_of(p):
    """The colours of each phase: robe, hall stone, sky."""
    lin = F.lin
    robe = (lin(0x14000a), lin(0xa8102c)) if p == "p2" else (lin(0x02030c), lin(0x16307e))
    for r, m in RAMPS:
        e = r.color_ramp.elements
        e[0].color = (*robe[0], 1); e[1].color = (*robe[1], 1)
    sky = ((.012, .09, .075), (.004, .035, .035), (0, .006, .008)) if p == "p2" else ((.05, .12, .42), (.012, .035, .17), (.001, .003, .025))
    for e, c in zip(F.night.color_ramp.elements, sky): e.color = (*c, 1)
    F.m1.inputs["B"].default_value = (.01, .11, .08, 1) if p == "p2" else (.03, .08, .3, 1)
    for m, a, b in ((F.M_STONE, (.03, .1, .085), (.04, .055, .14)), (F.M_STONE2, (.02, .06, .055), (.02, .03, .09)), (F.M_WALL, (.055, .17, .14), (.05, .08, .22))):
        F.pval(m, "Base Color", (*(a if p == "p2" else b), 1))
    F.pval(F.M_EYE, "Emission Color", (1.0, .035, .005, 1) if p == "p2" else (.75, .9, 1.0, 1))

def wpos(o): return o.matrix_world.translation.copy()
def puff(t, when, amt, dur=.6): return amt * math.exp(-(t - when) / (dur / 3)) if t >= when else 0

def set_phase(p, n):
    t = n / FPS; two = p == "p2"; hit = HIT[p]; sm, cl, lerp, T = F.smooth, F.clamp, F.lerp, F.T
    F.set_scene(int(7.5 * FPS))
    look_of(p)
    for o, _ in F.PAPERS + F.GOLDS: o.hide_render = True
    for o in F.BOOK.children_recursive:
        if o.type == "MESH": o.hide_render = not two
    grow = 1.0 if two else 1 + .72 * (.12 * sm(0, 1.3, t) + .88 * sm(1.4, 2.75, t))
    K = F.K * grow
    F.BOSS.location = (0, F.BY, 0); F.BOSS.scale = (K, K, K)
    for o in F.BOSS_PARTS: o.visible_camera = True; o.visible_glossy = True
    anger = sm(.25, 1.5, t) if two else sm(.2, 2.6, t)
    # ---------- lamps and light
    for i in range(F.ROWS):
        on = .05 + i * .07
        k = (.55 + .35 * math.exp(-max(0, t - on) * 7)) if t >= on else .08
        if 0 < t - hit - i * .035 < .22: k *= .15 + abs(math.sin((t - hit) * 70))
        if two: col = (lerp(1.0, .03, sm(on - .05, on, t)), lerp(.6, .95, sm(on - .05, on, t)), lerp(.26, .6, sm(on - .05, on, t))); area = 1500
        else: col = (.14, .34, 1.0); k *= .8; area = 2100
        for o in F.LAMPS[i]: o.color = (col[0] * k, col[1] * k, col[2] * k, 1)
        F.ROWL[i].data.energy = k * area; F.ROWL[i].data.color = col
    F.MOON.data.energy = .35 if two else 1.1; F.MOON.data.color = (.1, .8, .55) if two else (.25, .4, 1.0)
    F.DAWNL.data.energy = 0; F.DAWNF.data.energy = 0; F.SHADOW.data.energy = 0; F.DESK.data.energy = 250; F.STAMPL.data.energy = 0; F.BURSTL.data.energy = 0
    big = grow ** 2
    for L, c2, c3, e2, e3, x, y, z in ((F.KEY, (.55, 1.0, .82), (.6, .75, 1.0), 4200, 3600, -18, 36, 30), (F.FILL, (.05, .7, .55), (1.0, .55, .12), 2600, 2400, 22, 42, 12),
                                       (F.RIM1, (.05, 1.0, .7), (.15, .4, 1.0), 6500, 7500, -17, 66, 24), (F.RIM2, (1.0, .02, .08), (1.0, .5, .08), 6500, 6000, 17, 66, 8)):
        L.data.color = c2 if two else c3; L.data.energy = (e2 if two else e3) * big * (1 + puff(t, hit, .8, .5))
        L.location = (x * grow ** .7, y - (grow - 1) * 14, z * grow)
        L.rotation_euler = (Vector((0, 60, 13 * grow)) - L.location).to_track_quat("-Z", "Y").to_euler()
    F.pval(F.M_RIB, "Emission Strength", .12 if two else .2); F.pval(F.M_RIB, "Emission Color", (.05, .9, .6, 1) if two else (.15, .35, 1.0, 1))
    # ---------- his pose
    F.BODY.location = (0, 0, math.sin(t * 3) * .03)
    lean = .12 * sm(hit - .2, hit, t) - .06 * sm(hit + .3, hit + .9, t)
    pivot = Vector((0, 0, 4.6)); F.BODY.rotation_euler = (lean, 0, 0); F.BODY.location += pivot - Matrix.Rotation(lean, 3, "X") @ pivot
    F.HEAD.rotation_euler = (.12 - .12 * sm(hit - .3, hit, t), 0, 0)
    eye = (.35 if t < .5 else 1.1) if two else (.6 + .6 * sm(hit - .15, hit, t))
    for e in F.EYES: e.scale = (1.3, .5, .85 * eye); e.hide_render = False
    F.pval(F.M_EYE, "Emission Strength", (.75 + .7 * anger + puff(t, hit, 3, .5)) if two else (2 + 2 * anger + puff(t, hit, 5, .5)))
    F.SPEC.location = (0, -1.3, -.06 - .12 * anger)
    F.FACE.data.color = (1.0, .08, .03) if two else (.45, .65, 1.0)
    F.FACE.data.energy = (450 + puff(t, hit, 900, .5)) * big
    F.FACE.location = (0, F.BY - 3.6 * K, 8.0 * K)
    if two:
        up = sm(2.45, 2.7, t)
        F.set_pen(Vector((4.45, -.1, 1.65)).lerp(Vector((3.9, 2.6, 2.2)), up), Vector((.14, 1, 0)).lerp(Vector((-.3, 1, .1)), up)); F.PEN.scale = (1, 1, 1)
        F.aim_arm(-1, T(-4.0, .4 + .9 * anger, 1.55))
        F.set_book((-4.3, .7 + .9 * anger, 1.9), sm(.2, .8, t), -.1, .35)
    else:
        a = sm(1.2, 2.7, t); slam = sm(hit - .16, hit, t)
        F.set_pen(Vector((4.45, 0, 1.65)).lerp(Vector((4.3, 2.3, 2.0)), a).lerp(Vector((4.6, .6, 2.6)), slam), (.12, 1, .1)); F.PEN.scale = (1.15,) * 3
        F.aim_arm(-1, T(*Vector((-4.0, .2, 1.6)).lerp(Vector((-4.4, 3.0, 1.9)), a).lerp(Vector((-4.6, .2, 2.6)), slam)))
    # ---------- the ring behind him
    rk = 1.0 + puff(t, hit, 2.0, .5)
    col = (1.0, .03, .05) if two else (1.0, .56, .1)
    for o in [F.RING1, F.RING2, F.HAND1, F.HAND2] + F.TICKS: o.color = (col[0] * rk, col[1] * rk, col[2] * rk, 1)
    F.pval(F.M_MARKRED, "Emission Strength", 6 * anger)
    F.pval(F.M_MARKRED, "Emission Color", (1.0, .07, .14, 1) if two else (1.0, .55, .1, 1))
    spin = t * (1.4 + 2.5 * anger) if two else t * t * 2.2
    F.HAND1.rotation_euler = (0, spin * 1.6, 0); F.HAND2.rotation_euler = (0, spin / 5 + 2.1, 0); F.OUTER.rotation_euler = (0, spin * .5, 0)
    F.CLOCK.scale = (1 + .15 * anger,) * 3
    # ---------- a fan of red pens opens behind him (angry)
    for i, e in enumerate(FAN):
        k = sm(hit - .05 + (i % 4) * .05, hit + .35 + (i % 4) * .05, t) if two else 0
        show = k > .01
        for c in e.children: c.hide_render = not show
        if not show: continue
        side = -1 if i < 4 else 1; ang = side * math.radians(38 + (i % 4) * 27 + 4 * math.sin(t * 2 + i))
        rad = 4.4 + 1.7 * k
        e.location = T(math.sin(ang) * rad, 2.2 + math.cos(ang) * rad, -2.5)
        d = Vector((math.sin(ang), 0, math.cos(ang)))
        e.rotation_mode = "QUATERNION"; e.rotation_quaternion = (-d).to_track_quat("Z", "Y"); e.scale = (.72 * k,) * 3
    for c in CAP.children: c.hide_render = two or t < 1.5
    k = sm(1.5, 2.0, t); CAP.location = F.H(0, 2.5 + 4 * (1 - k) ** 2, -.1); CAP.rotation_euler = (-.14, .09, (1 - k) * 2.5)
    # ---------- the giant clock (furious)
    for o in DIAL.children: o.hide_render = two
    DIAL.location = (0, F.WY - 1.0, 27.0)
    race = 1.0 - sm(hit - .25, hit, t)
    # the hands race, then snap to five minutes before twelve
    am = math.radians(330) - race * (26 * (hit - .1 - t) + 3 * (hit - .1 - t) ** 2) if t < hit else math.radians(330) + .05 * math.sin((t - hit) * 45) * math.exp(-(t - hit) * 7)
    HM.rotation_euler = (0, am, 0); HH.rotation_euler = (0, math.radians(357.5) - (math.radians(330) - am) / 12, 0)
    # ---------- desks float (furious)
    for o, loc, rot, r in DESKOBJ:
        if two: o.location = loc; o.rotation_euler = rot; continue
        k = sm(.1 + r[0] * .9 + loc.y * .004, 2.0 + r[0] * .9 + loc.y * .004, t)
        o.location = loc + Vector((0, 0, k * (1.2 + r[1] * r[1] * 11) + math.sin(t * 2 + r[2] * 6) * .25 * k + puff(t, hit + loc.y * .002, 1.8, .6) * k))
        o.rotation_euler = (rot.x + (r[3] - .5) * 1.1 * k + math.sin(t + r[2] * 6) * .12 * k, rot.y + (r[4] - .5) * 1.1 * k, rot.z + (r[5] - .5) * 2 * k + t * (r[2] - .5) * .5 * k)
    # ---------- answer sheets lift off every desk
    for o, loc, r, layer in SHEETS:
        start = -.25 + max(0, loc.y - 4) * .012 + r[0] * .35 + layer * .5
        a = max(0, t - start)
        k = sm(0, 1.7, a)
        hgt = 1.02 + k * (2.5 + r[1] * r[1] * 22) + a * (.3 + r[2]) * (1 if two else 2.2)
        if not two: hgt += sm(.1, 2.3, t) * 5
        sw = a * (.25 + .35 * r[3]) * (1 if loc.x > 0 else -1)
        x = loc.x * math.cos(sw * .25) + math.sin(t * 2 + r[4] * 6) * k * .8
        y = loc.y + math.sin(sw) * 2.0 * k
        o.location = (x, y, hgt)
        o.rotation_euler = (math.sin(a * (2 + r[5] * 3) + r[6] * 6) * 1.4 * k, math.sin(a * (1.5 + r[7] * 3)) * 1.0 * k, r[4] * 6 + a * (r[6] - .5) * 3)
        o.hide_render = False
    # ---------- the crosses and the pen that writes them
    tip = None
    for o, p0, p1, start, dur in CROSSES:
        k = cl((t - start) / dur)
        o.hide_render = not two or k <= 0
        o.scale = (1, 1, max(.001, (p1 - p0).length * k))
        if two and 0 < k < 1: tip = p0.lerp(p1, k)
    show = two and 2.55 < t < 3.82
    for c in BIGPEN.children: c.hide_render = not show
    if show:
        if tip is None:
            prev = [c for c in CROSSES if c[3] + c[4] <= t]; nxt = [c for c in CROSSES if c[3] > t]
            a0 = prev[-1][2] if prev else Vector((-22, 40, 30)); t0 = prev[-1][3] + prev[-1][4] if prev else 2.55
            a1 = nxt[0][1] if nxt else Vector((26, 40, 34)); t1 = nxt[0][3] if nxt else 3.82
            tip = a0.lerp(a1, sm(t0, t1, t)) + Vector((0, -2, 0))
        axis = Vector((.45, -.55, .7)).normalized(); s = 2.0
        BIGPEN.location = tip + axis * 3.16 * s; BIGPEN.rotation_mode = "QUATERNION"; BIGPEN.rotation_quaternion = axis.to_track_quat("Z", "Y"); BIGPEN.scale = (s, s, s)
    # ---------- shockwave, broken stone and ink
    d = t - hit
    wm = F.M_WAVE if two else F.M_STAMPGOLD
    for o, delay, sp in ((F.WAVE, 0, 62), (F.WAVE2, .13, 46)):
        a = d - delay; o.hide_render = not (0 < a < 1.1)
        o.data.materials[0] = wm
        if not o.hide_render:
            r = 4 + sp * (1 - math.exp(-a * 2.2)) / 1.6
            o.location = (0, F.BY - 5 * grow, .4); o.scale = (r, r, r * max(0, 1 - a) * .6 + 1)
    for o in (F.LENSWAVE, F.LENSWAVE2, F.GOLDWAVE, F.GOLDWAVE2): o.hide_render = True
    for o, _ in F.INK: o.hide_render = True
    F.INKL.data.energy = 3000 * math.exp(-d * 3) * big if d >= 0 else 0
    F.INKL.data.color = (1.0, .05, .08) if two else (1.0, .55, .12); F.INKL.location = (0, F.BY - 9 * grow, 2)
    for o, r in DEBRIS:
        o.hide_render = not (0 <= d < 1.7)
        if o.hide_render: continue
        a = r[0] * math.tau; rad = 5 * grow + r[1] * 14
        v = 6 + r[2] * 20
        z = max(.2, v * d - 13 * d * d)
        o.location = (math.cos(a) * (rad + d * r[3] * 8), F.BY - 8 - abs(math.sin(a)) * rad * 1.3 - d * r[4] * 6, z)
        o.rotation_euler = (d * r[4] * 9, d * r[5] * 9, a); o.scale = ((.2 + r[6] * r[6] * .9),) * 3
    for i, (o, r) in enumerate(F.MOTES):
        o.hide_render = False
        o.location = (-18 + r[0] * 36, -6 + r[1] * 60, (r[2] * 18 + t * (1 + r[3] * 3) * (1 if two else 2.5)) % 18 + .3)
        o.scale = (.01 + .03 * r[4] * r[4],) * 3
    F.pval(F.M_MOTE, "Emission Color", (1.0, .05, .06, 1) if two else (.3, .6, 1.0, 1))
    camera(p, t, grow)

def camera(p, t, grow):
    sm, vl, lerp, look, BY = F.smooth, F.vl, F.lerp, F.look, F.BY
    bpy.context.view_layer.update()
    eyes = (wpos(F.EYES[0]) + wpos(F.EYES[1])) / 2
    shake = puff(t, HIT[p], 1.0, .65); s = SHOTS[p]
    close = False
    if p == "p2":
        if t < s[1]:       # low down the aisle as every sheet takes off
            k = sm(-.2, s[1], t)
            look(vl((-4.5, 3, 3.2), (-1.5, 17, 4.4), k), vl((0, BY, 8), (0, BY, 14), k), 24, None, .05, t, lerp(-.09, -.02, k))
        elif t < s[2]:     # hard on the face: the eyes catch fire
            close = True; k = sm(s[1], s[2], t)
            look(eyes + vl((3.4, -23, -2.6), (1.0, -17.5, -1.0), k), eyes + Vector((0, 0, .1)), 62, 2.2, shake * .3 + .02, t, lerp(.11, .02, k))
        elif t < s[3]:     # the giant pen marks the air
            k = sm(s[2], s[3], t)
            look(vl((-5, 6, 8), (3, 8, 9.5), k), vl((-1, BY - 8, 18), (1, BY - 8, 18.5), k), 29, None, sum(puff(t, w, .22, .3) for w in (2.84, 3.21, 3.56)), t, lerp(.04, -.04, k))
        else:              # he towers over the storm of paper
            k = sm(s[3], s[4], t)
            look(vl((1.5, 16, 2.6), (.5, 7, 3.0), k), vl((0, BY - 6, 16.5), (0, BY - 6, 17), k), 25, None, puff(t, s[3], .2, .5), t, lerp(-.03, 0, k))
    else:
        if t < s[1]:       # the hands race
            k = sm(-.3, s[1], t)
            look(vl((3.0, 18, 13), (1.0, 27, 15), k), vl((0, BY, 24), (0, BY, 27), k), lerp(33, 38, k), None, .05 + .12 * k, t, lerp(.08, 0, k))
        elif t < s[2]:     # from the floor, as he grows to the roof
            k = sm(s[1], s[2], t)
            look(vl((-12, 13, 2.2), (-9, 3, 2.0), k), vl((0, BY, 12), (0, BY, 23), k), 24, None, .25, t, lerp(-.12, -.05, k))
        elif t < s[3]:     # face to face
            close = True; k = sm(s[2], s[3], t)
            look(eyes + vl((-4.5, -34, -5.0), (-1.4, -26, -2.4), k), eyes + Vector((0, 0, .25)), 58, 2.4, .03 + .16 * k, t, lerp(-.09, -.01, k))
        else:              # the whole hall is his
            k = sm(s[3], s[4], t)
            look(vl((0, -5, 2.4), (0, -15, 3.0), k), vl((0, BY, 22.5), (0, BY, 23.5), k), 21, None, shake * 1.3, t, shake * .05 * math.sin(t * 38))
    bpy.context.view_layer.update()
    # nothing flies straight into the lens, and nothing crosses his face
    cam = F.cam.location; face = F.world_to_camera_view(F.S, F.cam, eyes)
    for o, _, _, _ in SHEETS:
        v = F.world_to_camera_view(F.S, F.cam, o.location)
        if 0 < v.z < 5 or (v.z < face.z + 2 and abs(v.x - .5) < (.34 if close else .09) and abs(v.y - face.y) < (.5 if close else .16)): o.hide_render = True
    if p == "p3":
        for o, _, _, _ in DESKOBJ:
            v = F.world_to_camera_view(F.S, F.cam, o.location)
            o.hide_render = bool((0 < v.z < 9) or (v.z < face.z + 2 and abs(v.x - face.x) < (.4 if close else .11) and abs(v.y - face.y) < (.6 if close else .22)))

def render(p, n, path, scale=90, samples=6):
    set_phase(p, n)
    for o in F.LIGHTS: o.hide_render = o.data.energy <= 0
    F.S.render.resolution_percentage = scale; F.C.samples = samples; F.S.render.filepath = path
    bpy.ops.render.render(write_still=True)

# ================================================================ finishing
def picture(job):
    import post as P
    p, n = job; t = n / FPS; two = p == "p2"; total = LEN[p]
    have = lambda i: os.path.join(RAW[p], "%04d.png" % i)
    if os.path.exists(have(n)): im = Image.open(have(n)).convert("RGB")
    else:                                    # a frame that was not rendered in time: made from its own shot only
        lo = max(math.ceil(x * FPS) for x in SHOTS[p] if math.ceil(x * FPS) <= n); hi = min([math.ceil(x * FPS) for x in SHOTS[p] if math.ceil(x * FPS) > n] + [total])
        a = next((i for i in range(n - 1, lo - 1, -1) if os.path.exists(have(i))), None); b = next((i for i in range(n + 1, hi) if os.path.exists(have(i))), None)
        im = Image.open(have(a if a is not None else b)).convert("RGB")
        if a is not None and b is not None: im = Image.blend(im, Image.open(have(b)).convert("RGB"), (n - a) / (b - a))
    im = im.resize((P.W, P.PH), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.4, 70, 2))
    a = P.glow(np.asarray(im, np.float32)) * P.VIG
    # a coloured pulse at the edges with the blow; the middle of the picture is left alone
    d = t - HIT[p]
    if d >= 0:
        edge = np.clip(((P.xx - P.W / 2) / (P.W * .5)) ** 2 + ((P.yy - P.PH / 2) / (P.PH * .5)) ** 2 - .35, 0, 1)
        a = P.screen_add(a, edge.astype(np.float32) * .55 * math.exp(-d * 5), (255, 20, 40) if two else (255, 180, 60))
    a = a * (.25 + .75 * P.smooth(0, .18, t))
    cv = Image.new("RGBA", (P.W, P.H), (0, 0, 0, 255))
    cv.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (0, P.TOPY))
    end = 4.15 if two else 3.9
    line = "“Interesting approach…”" if two else "“Five minutes remaining.”"
    P.text(cv, line, P.H - P.TOPY + 30, 28, P.window(t, .25, end - .1, .15, .2), "DejaVuSerif.ttf", (255, 214, 214) if two else (255, 232, 190))
    st = 4.3 if two else 4.35
    k = P.smooth(st, st + .22, t)
    halo = (190, 6, 40) if two else (20, 70, 220)
    y = P.TOPY + P.PH - 112
    P.text(cv, "PHASE 2 · ANGRY" if two else "PHASE 3 · FURIOUS", y, int((56 if two else 54) * (1 + .2 * (1 - k))), k, "DejaVuSerif-Bold.ttf", (255, 236, 230) if two else (255, 232, 170), 8, halo)
    P.rule(cv, P.W / 2, y + 82, 300 * k, k)
    cv.convert("RGB").save(os.path.join(FIN[p], "%04d.jpg" % n), quality=94)

def sound(p):
    import post as P
    two = p == "p2"; dur = LEN[p] / FPS; hit = HIT[p]
    m = P.Mix(dur)
    if two:
        P.boom(m, 0, .8, 48, 1.4)
        P.strings(m, 0, 4.4, [P.D2, P.A2, 155.56], 1.1, .15, .5)
        for i in range(16):                                        # an angry march
            at = i * .165; P.pluck(m, at, (P.D2, P.D2, 77.78, P.D2)[i % 4] * 2, 2.2 + i * .06); P.pluck(m, at, (P.D2, P.D2, 77.78, P.D2)[i % 4], 2.0)
            if i % 4 == 0: P.timpani(m, at, P.D2, .7)
        for k in range(60): P.rustle(m, k * .045 + P.rng.uniform(0, .05), .3 + .2 * P.rng.random()) if k % 3 == 0 else P.tick(m, .1 + k * .05, .12, False)
        P.whoosh(m, .1, 1.5, .5, 300, 5000)
        P.boom(m, hit, 1.4, 34, 2.2); P.brass(m, hit, 1.0, [P.D2, P.D3, 155.56, P.A3], 1.5, .04, .4); P.choir(m, hit, 1.0, [P.D3, 155.56, P.A3], 1.0, .08, .4)
        for w, pan in ((2.68, -.6), (3.05, .6), (3.4, .45)):         # each cross: two hard strokes
            for k in (0, .17):
                P.whoosh(m, w + k - .03, .22, 1.3, 900, 7000, pan)
                m.put(w + k, P.noise(.17, 1800, 6500) * P.env(.17, .004, .05, 6), .4, pan, .45)
            P.boom(m, w + .33, .7, 55, .8, pan); P.clunk(m, w + .33, 1.4, 110, pan)
        P.boom(m, 4.3, 1.2, 36, 1.8); P.chime(m, 4.3, 155.56, 1.6)
        P.brass(m, 4.3, dur - 4.3, [P.D2, P.A2, P.D3, P.F3], 1.4, .06, .5); P.choir(m, 4.3, dur - 4.3, [P.D3, P.A3, 311.13], 1.2, .1, .5); P.timpani(m, 4.3, P.D2, 1.3)
    else:
        at = 0.0; gap = .24; i = 0
        while at < 2.7:                                            # the clock, faster and faster
            P.tick(m, at, .9 + at * .25, i % 2 == 0); at += gap; gap = max(.055, gap * .91); i += 1
        P.strings(m, 0, 3.0, [P.Bb1, P.Bb2, P.F3], 1.2, .2, .2)
        for w in (.05, .75, 1.35): P.chime(m, w, 233.08, 1.2)
        P.boom(m, 0, .7, 40, 1.4)
        d = 2.6; x = P.tt(d)
        m.put(1.3, P.sine(55 + 190 * (x / d) ** 2, d) * ((x / d) ** 1.5).astype(np.float32) * P.env(d, .2, .05), .3, 0, .3)
        m.put(1.3, P.noise(d, 25, 160) * ((x / d) ** 1.2).astype(np.float32), .55, 0, .2)
        P.choir(m, 1.4, 2.4, [P.Bb2, P.F3, 277.18], 1.2, 1.6, .1)
        for k in range(22): P.timpani(m, 2.75 + 1.1 * (k / 22) ** .75, P.A1, .15 + .6 * (k / 22) ** 2)
        for k in range(14): P.clunk(m, .5 + k * .17, .45, 90 + P.rng.uniform(0, 110), P.rng.uniform(-1, 1))   # desks knock in the air
        P.boom(m, hit, 1.7, 28, 2.6); P.boom(m, hit + .06, .9, 60, 1.0)
        m.put(hit, P.noise(1.1, 500, 9000) * P.env(1.1, .002, .2, 4), .45, 0, .6)
        P.chime(m, hit, 116.54, 2.2); P.chime(m, hit + .42, 116.54, 1.4)
        P.brass(m, hit, dur - hit, [P.Bb1, P.Bb2, P.D3, P.F3], 1.5, .05, .5); P.choir(m, hit, dur - hit, [P.Bb2, P.F3, 293.66, 466.16], 1.35, .1, .5)
        P.strings(m, hit, dur - hit, [233.08, 349.23, 587.33], 1.1, .1, .5)
        for _ in range(40): P.clunk(m, hit + P.rng.gamma(1.5, .2), .3, P.rng.uniform(120, 300), P.rng.uniform(-1, 1))
    wav = os.path.join(WORK, p + ".wav")
    raw = P.voice("examiner_ph%d.wav" % (2 if two else 3))
    assert raw is not None, "voice missing"
    P.finish(m, "examiner_ph%d.wav" % (2 if two else 3), .3, wav, .25)
    return wav

def post_all():
    import post as P
    from multiprocessing import Pool
    for p in LEN:
        wav = sound(p)
        with Pool(4) as pool: pool.map(picture, [(p, n) for n in range(LEN[p])])
        out = os.path.join(P.CUTS, "examiner-%s.mp4" % p)
        for crf in (24, 26, 28, 30, 33):
            subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", os.path.join(FIN[p], "%04d.jpg"), "-i", wav, "-c:v", "libx264", "-preset", "slow",
                                   "-crf", str(crf), "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "144k", "-movflags", "+faststart", "-shortest", out])
            if os.path.getsize(out) < 2_450_000: break
        print(out, os.path.getsize(out), "crf", crf)

if __name__ == "__main__":
    mode = sys.argv[1]
    if mode == "post": post_all()
    else:
        build()
        if mode == "stills":
            p = sys.argv[2]
            for n in map(int, sys.argv[3:]):
                t0 = time.time(); render(p, n, os.path.join(WORK, "%s_%04d.png" % (p, n)), int(os.environ.get("SCALE", "50"))); print("TIME", n, time.time() - t0, flush=True)
        else:                                       # every other frame first, so both films exist early
            jobs = [(p, n) for start in (0, 1) for p in LEN for n in range(start, LEN[p], 2)]
            for p, n in jobs:
                out = os.path.join(RAW[p], "%04d.png" % n)
                if not os.path.exists(out):
                    render(p, n, out + ".tmp.png"); os.replace(out + ".tmp.png", out); print("done", p, n, int(time.time()), flush=True)
