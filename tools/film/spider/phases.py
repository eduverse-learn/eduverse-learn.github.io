"""The Shortcut Bot: the two phase films, built on the set and creature of film.py and post.py.
   python phases.py stills p2 10 40 ...   |   python phases.py render p2   |   python phases.py post      (FILM_WORK = frames)"""
import os, sys, math, random, subprocess, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
FPS, COUNT, HOLD = 24, 126, 12                      # 5.25 s of action + 0.5 s on the title card
WORK = os.environ.get("FILM_WORK", HERE)
def rawdir(p): return os.path.join(WORK, "raw_" + p)
def findir(p): return os.path.join(WORK, "fin_" + p)

# ================================================================ the scene
def build(part):
    global F, bpy, Vector, Matrix, noise, G
    import film as F, bpy
    from mathutils import Vector, Matrix, noise
    from PIL import Image, ImageDraw
    G = {}
    F.set_scene(int(F.ENT * F.FPS))                  # the factory running, the bot standing
    # angry brows over both eyes
    mb = F.mat("brow", (0.25, 0.004, 0.004), 0.3, coat=1.0, emit=(1.0, 0.03, 0.01), estr=1.2)
    G["brows"] = []
    for s, e in zip((-1, 1), F.EYES):
        o = F.obj(F.box(.95, .3, .2, .07), mb, e, (0, -.22, 1.3), (0, s * .45, 0)); o.hide_render = True; G["brows"].append(o)
    G["floor"] = [o for o in bpy.data.objects if o.type == "MESH" and o.data.materials and o.data.materials[0] == F.M_FLOOR]
    for o in G["floor"]: o.scale.y = 2.0             # the camera steps further back than in the entrance
    for o in F.RINGS:
        for i, v in enumerate(o.data.vertices):
            if v.co.length > 0:
                if i < 144 and i % 2 == 0: v.co.x, v.co.y = v.co.x * 1.075, v.co.y * 1.075     # inner edge out: .9 -> .97
                v.co.z *= .35
    if part == "p2": build_copies()
    else: build_overclock()
    for m in bpy.data.materials:
        if hasattr(m, "cycles"): m.cycles.emission_sampling = "NONE"

def screen(state, p=0.0):
    """faces only the phase films use"""
    from PIL import Image, ImageDraw
    key = (part_, state, round(p, 2))
    if G.get("key") == key: return
    G["key"] = key; F.set_screen_key[0] = None
    if state == "roar": F.swap(F.M_SCREEN, F.screen_image("roar", p)); return
    im = Image.new("RGB", (760, 520), (4, 12, 28)); d = ImageDraw.Draw(im)
    bold = "DejaVuSans-Bold.ttf"; rnd = random.Random(int(p * 997) + len(state))
    def mid(s, y, size, col):
        f = F.font(bold, size)
        while f.getlength(s) > 690: size -= 4; f = F.font(bold, size)
        d.text(((760 - f.getlength(s)) / 2, y - size * .6), s, font=f, fill=col)
    def glitch(amount):
        for _ in range(int(14 * amount)):
            y = rnd.randrange(0, 470); h = rnd.randrange(8, 40); dx = int((rnd.random() - .5) * 170 * amount)
            im.paste(im.crop((0, y, 760, y + h)), (dx, y))
            if rnd.random() < .3:
                x = rnd.randrange(0, 480); d.rectangle([x, y, x + rnd.randrange(80, 240), y + 6], fill=(rnd.randrange(255), 40, rnd.randrange(255)))
    if state == "err":
        d.rectangle([0, 0, 759, 519], fill=(92, 6, 14)); mid("ERROR", 185, 190, (255, 235, 225)); mid("LEARNING DETECTED", 370, 62, (255, 196, 60)); glitch(p)
    elif state in ("angry", "copyface"):
        green = state == "copyface"; col = (60, 255, 150) if green else (255, 80, 60)
        d.rectangle([14, 14, 745, 505], outline=col, width=14)
        d.polygon([(90, 90), (320, 175), (320, 235), (90, 165)], fill=col); d.polygon([(670, 90), (440, 175), (440, 235), (670, 165)], fill=col)
        if green: mid("COPY", 380, 165, (220, 255, 235))
        else:
            pts = [(120 + i * 74, 340 if i % 2 else 430) for i in range(8)]
            d.line(pts, fill=col, width=26, joint="curve")
    elif state == "key":         # p 0 = CTRL C, 1 = CTRL V
        d.rectangle([0, 0, 759, 519], fill=(2, 40, 22))
        mid("CTRL + " + ("V" if p >= 1 else "C"), 215, 150, (170, 255, 200)); mid("PASTE" if p >= 1 else "COPY", 380, 90, (60, 255, 150))
    elif state == "oc":          # p = how hot
        d.rectangle([0, 0, 759, 519], fill=(40, 3, 4)); mid("OVERCLOCKING", 150, 84, (255, 214, 190))
        d.rectangle([80, 250, 680, 340], outline=(255, 90, 40), width=8)
        d.rectangle([94, 264, 94 + int(572 * F.clamp(p)), 326], fill=(255, 60 + int(120 * (1 - p)), 20))
        mid("%d%%" % int(100 + p * 300), 420, 100, (255, 120, 60)); glitch(.05 + .18 * p)
    elif state == "copyx":       # p = 1, 2, 3 (+ fraction for the shake)
        n = int(p); d.rectangle([0, 0, 759, 519], fill=(60 + 40 * n, 2, 6))
        mid("COPY.", 250, 230, (255, 238, 200)); mid("● " * n + "○ " * (3 - n), 430, 60, (255, 180, 40)); glitch(.35 if p % 1 > .3 else .9)
    for y in range(0, 520, 8): d.line([(0, y), (759, y)], fill=(0, 0, 0), width=2)
    path = os.path.join(F.TEX, "screen.png"); im.save(path); F.swap(F.M_SCREEN, path)

# ---------------------------------------------------------------- phase 2: copy, paste
def clone(o, parent):
    c = o.copy(); F.link(c); c.parent = parent
    if o.data is not None and o.data == F.scr.data: G["scr_now"].append(c)
    if o == F.slip: c.hide_render = True; G["skip"].append(c)
    G["clone"].append(c)
    for ch in list(o.children): clone(ch, c)
    return c

def build_copies():
    from PIL import Image, ImageDraw
    for o in G["brows"]: o.hide_render = False
    screen("copyface")
    im_on = bpy.data.images.load(os.path.join(F.TEX, "screen.png"), check_existing=False); im_on.pack()
    on = F.mat("copy_on", (0, 0, 0), .75, image=im_on, estr=1.6); off = F.mat("copy_off", (0.004, 0.008, 0.012), .4)
    me_on = F.scr.data.copy(); me_on.materials[0] = on
    me_off = F.scr.data.copy(); me_off.materials[0] = off
    G["me"] = (me_off, me_on)
    spots = []
    for y in (-3.6, -.2, 6.2, 9.2):                  # on the two conveyors, clear of the printing presses
        for s in (-1, 1): spots.append((s * 6.3, y, 1.31, .46, -s * 1.35))
    for x in (-10.4, -6.6, -3.0, 3.0, 6.6, 10.4):    # and on the belt that crosses at the back
        spots.append((x, 10.5, 3.56, .44, math.pi - .35 * (1 if x > 0 else -1)))
    order = sorted(range(len(spots)), key=lambda i: (spots[i][1], spots[i][0]))
    ring = F.torus(1.0, .05, 40, 6); ring.transform(Matrix.Rotation(math.radians(90), 4, "X"))
    rm = F.mat("paste", (0, 1, .5), .4, emit=(0.05, 1.0, 0.45), estr=6); ring.materials.append(rm)
    G["copies"] = []
    for k, i in enumerate(order):
        x, y, z, sc, face = spots[i]
        root = F.empty(None, (x, y, z))
        G["scr_now"] = []; G["clone"] = []; G["skip"] = []
        clone(F.BOT, root).location = (0, 0, 0)
        r = F.obj(ring, None, loc=(x, y, z + .05)); r.hide_render = True
        G["copies"].append(dict(root=root, scr=G["scr_now"], parts=[(c, c.hide_render) for c in G["clone"]], ring=r, at=2.3 + k * .082, sc=sc, face=face, x=x, y=y, z=z))
    # the light bar of a photocopier, sweeping over the real one
    mc = F.mat("copier", (0.2, 1.0, 0.5), .4, emit=(0.1, 1.0, 0.45), estr=7)
    G["bar"] = F.empty()
    for y in (-2.3, 2.1): F.obj(F.box(5.8, .09, .09), mc, G["bar"], (0, y, 0))
    for x in (-2.9, 2.9): F.obj(F.box(.09, 4.4, .09), mc, G["bar"], (x, -.1, 0))

# ---------------------------------------------------------------- phase 3: overclocked
def build_overclock():
    for o in G["brows"]: o.hide_render = False
    steel = F.M_STEEL; dark = F.M_MACH
    mred = F.mat("hot", (0.8, 0.02, 0.01), .3, emit=(1.0, 0.03, 0.005), estr=4)
    mamb = F.mat("warn", (1.0, 0.45, 0.02), .3, coat=1.0, emit=(1.0, 0.35, 0.0), estr=.5)
    mblk = F.mat("stripe", (0.008, 0.008, 0.008), .4)
    parts = []
    def part(pos, at, source):
        e = F.empty(F.UB, pos); parts.append(dict(e=e, pos=Vector(pos), at=at, src=Vector(source))); return e
    for s, at in ((-1, .5), (1, .85)):               # two printing presses become shoulders
        e = part((s * 3.05, 0, 4.55), at, (s * 12, -5, 9))
        F.obj(F.box(1.55, 2.5, 1.75, .2, 3), dark, e)
        F.obj(F.box(1.1, .08, .16), mred, e, (0, -1.3, .25)); F.obj(F.box(1.1, .08, .16), mred, e, (0, -1.3, -.15))
        F.obj(F.cyl(.42, 1.7, sides=20), steel, e, (s * .1, 0, 1.0), (0, math.pi / 2, 0))
        for i in range(4): F.obj(F.box(.22, 2.56, .2, .03), mamb if i % 2 == 0 else mblk, e, (-.6 + i * .4, 0, -.95))
        for i in range(3): F.obj(F.sph(.13, 2), steel, e, (-.5 + i * .5, -1.3, .65))
    e = part((0, 1.35, 5.9), 1.25, (0, -2, 15))      # chimneys and a cooling fan on its back
    for s in (-1, 1):
        F.obj(F.cyl(.3, 2.1), steel, e, (s * 1.85, 0, .35)); F.obj(F.cyl(.4, .3), dark, e, (s * 1.85, 0, 1.5)); F.obj(F.torus(.34, .06, 20, 8), mred, e, (s * 1.85, 0, 1.75), (math.pi / 2, 0, 0))
    F.obj(F.box(4.6, .5, .55, .1), dark, e, (0, 0, -.55))
    e = part((0, -1.62, .98), 1.65, (0, -9, -1.5))   # a heavy bumper under the buttons
    F.obj(F.box(5.5, .55, .62, .12), dark, e)
    for i in range(11): F.obj(F.box(.26, .1, .58, .02), mamb if i % 2 == 0 else mblk, e, (-2.5 + i * .5, -.3, 0), (0, .5, 0))
    for s in (-1, 1):                                # pincers clamp over both hands
        e = F.empty(F.ARMS[s], (s * .68, -.9, -2.55))
        F.obj(F.box(.95, .95, .5, .1), dark, e)
        for k in (-1, 1):
            F.obj(F.box(.22, .5, .95, .07), steel, e, (k * .38, 0, -.6), (0, k * -.28, 0)); F.obj(F.box(.2, .45, .5, .05), mred, e, (k * .28, 0, -1.2), (0, k * .55, 0))
        parts.append(dict(e=e, pos=Vector((s * .68, -.9, -2.55)), at=2.0, src=Vector((s * 5, -4, -3))))
    G["parts"] = parts
    # the factory's own arms, which carry them in
    G["robot"] = []
    for p in parts[:4]:
        segs = [F.rod((0, 0, 0), (0, 0, 1), .3, dark), F.rod((0, 0, 0), (0, 0, 1), .22, mamb)]
        balls = [F.obj(F.sph(.45, 2), steel) for _ in range(2)]
        base = Vector((p["src"].x * 1.1, 4.0, 14.0)) if p["src"].y > -8 else Vector((7.0, -3.0, -1.0))
        G["robot"].append((p, segs, balls, base))
    # warning beacons
    G["beacons"] = []
    for i, (x, y, z) in enumerate(((-7.5, 2.0, 7.0), (7.5, 2.0, 7.0), (-4.5, 14.0, 12.0), (4.5, 14.0, 12.0))):
        F.obj(F.cyl(.5, .3), dark, loc=(x, y, z - .35)); F.obj(F.sph(.42, 2), mred, loc=(x, y, z))
        l = bpy.data.lights.new("beacon%d" % i, "SPOT"); l.color = (1.0, 0.03, 0.01); l.energy = 0; l.spot_size = math.radians(42); l.spot_blend = .6; l.shadow_soft_size = .2
        o = bpy.data.objects.new("beacon%d" % i, l); F.link(o); o.location = (x, y, z); G["beacons"].append(o)
    G["lamps_near"] = [o for o in bpy.data.objects if abs(abs(o.location.x) - 6.3) < .1 and abs(o.location.y + .5) < .1 and o.location.z > 7]

# ---------------------------------------------------------------- shared movement
def machines(run):
    for kind, o, s0, lo, L, other, rz in F.MOVERS:
        p = lo + (s0 - lo - run * (2.6 if kind == "y" else 3.2)) % L
        if kind == "y": o.location.x = other; o.location.y = p
        else: o.location.x = p
    for r in F.ROLLERS: r.rotation_euler = (run * 8, math.pi / 2, 0)
    for i, h in enumerate(F.PRESS):
        ph = (run * 1.1 + i * .27) % 1; h.location.z = 2.9 - 1.25 * max(0, 1 - abs(ph - .5) * 5)
    for i, g in enumerate(F.GEARS): g.rotation_euler = (0, run * (.9 if i % 2 else -.55), 0)

def papers(run, blasts, t, spread=1.0):
    for i, (o, r) in enumerate(F.FLY):
        a = r[0] * 6.283 + run * (.3 + r[1] * .3); rad = (4.5 + r[2] * 8) * spread
        k = sum(1 - math.exp(-(t - b) * 5) for b in blasts if t >= b)
        kick = sum(F.hit(t, b, 1, .9) for b in blasts)
        z = (r[3] * 11 - run * (.35 + r[4] * .4) + k * 1.4) % 11 + .4
        o.location = (math.cos(a) * (rad + kick * 5), max(1.0, math.sin(a) * rad * .5 + 6), z)
        o.rotation_euler = (math.sin(run * 1.7 + r[5] * 6) * .9 + 1.1 + kick * 3 * r[6], run * (r[6] - .5) * 2, a)
    for o, r in F.DUST:
        o.location = ((r[0] - .5) * 16, -5 + r[1] * 14, (r[2] * 9 + t * (.3 + r[4] * .5)) % 9)

def rings(t, starts, colour, grow=17.0, at=(0, -1.0)):
    for i, o in enumerate(F.RINGS):
        live = [b for b in starts if 0 <= t - b - i * .09 < .42]
        o.hide_render = not live
        if live:
            age = t - live[-1] - i * .09
            r = 2.0 + grow * (1 - math.exp(-age * 2.6)); o.location = (at[0], at[1], .08 + i * .02); o.scale = (r, r, 1)
            F.ecol(o.data.materials[0], colour); F.estr(o.data.materials[0], 1.3 * (1 - F.smooth(.1, .42, age)))

def sparks(t, bursts):
    """bursts: (when, where, size)"""
    n = len(F.SPARKS); used = 0
    for o, r in F.SPARKS: o.hide_render = True
    per = n // max(1, len(bursts))
    for j, (when, org, size) in enumerate(bursts):
        for i in range(j * per, (j + 1) * per):
            o, r = F.SPARKS[i]; age = t - when - r[5] * .05
            if 0 <= age < .25 + r[4] * .45:
                a = r[0] * 6.283; sp = (3 + r[1] * 9) * size
                v = Vector((math.cos(a) * sp, -1 - r[2] * 4, math.sin(a) * sp * .7 + 2))
                p = Vector(org) + v * age + Vector((0, 0, -8 * age * age))
                if p.z > 0:
                    o.location = p; o.rotation_quaternion = (v + Vector((0, 0, -16 * age))).to_track_quat("Z", "Y")
                    o.scale = (size, size, max(.2, size * (1.4 - age * 2))); o.hide_render = False

def neon(texts):
    for o, s in zip(F.NEON, texts):
        if o.data.body != s: o.data.body = s

def tint(cols, strength):
    for m, c, k in zip((F.M_CYAN, F.M_MAG, F.M_PINK, F.M_VIO, F.M_N1, F.M_N2, F.M_N3), cols, strength):
        F.ecol(m, c); F.estr(m, k)

# ---------------------------------------------------------------- phase 2
def scene_p2(t):
    look, hit, smooth, lerp, vl = F.look, F.hit, F.smooth, F.lerp, F.vl
    run = 10 + t * (1.6 if t < 2.3 else 2.6)
    machines(run); papers(run, (.12, 3.95), t)
    GRN, AMB, DK = (0.04, 1.0, 0.35), (1.0, 0.42, 0.02), (0.0, 0.5, 0.45)
    k = smooth(.05, .45, t); flick = 1.0 if (t > .5 or int(t * 24) % 3) else .15
    tint((GRN, AMB, GRN, DK, AMB, GRN, AMB), [v * flick for v in (4, 3.5, 2.5, 3.5, 3.2, 3.2, 3.0)])
    neon(("CTRL + C", "CTRL + V", "COPY", "PASTE", "x14  x14", "PASTED!"))
    F.KEY.data.energy = 650; F.RIMM.data.energy = 1700; F.RIMC.data.energy = 1900; F.BACK.data.energy = 1500
    F.RIMM.data.color = (1.0, 0.45, 0.02); F.RIMC.data.color = (0.05, 1.0, 0.4); F.BACK.data.color = (0.02, 0.5, 0.35)
    for m in F.LAMPS: F.ecol(m, (0.6, 1.0, 0.75)); F.estr(m, 5 * flick)
    F.bg.inputs["Color"].default_value = (0.002, 0.012, 0.008, 1)
    # the real one
    jolt = hit(t, .1, 1, .5); stomp = smooth(3.78, 3.9, t) * (1 - smooth(3.9, 4.15, t))
    lift = .12 + .35 * jolt - .25 * stomp + .25 * smooth(4.0, 4.5, t)
    F.BOT.location = (noise.noise(Vector((t * 22, 0, 0))) * .35 * (jolt + hit(t, 1.02, .8)), 0, lift); F.BOT.scale = (1,) * 3
    F.UP.rotation_euler = (.1 * smooth(.9, 1.05, t) * (1 - smooth(1.7, 1.9, t)) - .06 * smooth(4.0, 4.4, t), 0, 0)
    F.pose_legs([1, 1, 1], lift, run * 2)
    slam = smooth(1.72, 1.9, t) * (1 - smooth(2.2, 2.45, t)); wide = smooth(4.05, 4.3, t)
    for s, a in F.ARMS.items():
        a.location = F.T(s * 2.45, -.6, .3)
        if s > 0: a.rotation_euler = (-.55 * slam - .3 * wide, s * (.95 * slam * (1 if int(t * 12) % 4 < 2 else .6) - 1.2 * wide - .7 * jolt), 0)
        else: a.rotation_euler = (-.3 * wide, s * (-.35 * slam - 1.2 * wide - .7 * jolt), 0)
    for e, side in zip(F.EYES, (-1, 1)):
        e.location = F.T(side * .8, 1.8 + .2 * smooth(.9, 1.05, t), .4); e.rotation_euler = (0, 0, 0); e.scale = (1 + .25 * hit(t, 1.02, 1, .9),) * 3
    on = .2 if (t < .5 and int(t * 24) % 4 < 2) else 1.0
    F.ecol(F.M_EYE, (1.0, 0.22, 0.01)); F.estr(F.M_EYE, 3.0 * on); F.ecol(F.M_TIP, (1.0, 0.3, 0.0)); F.estr(F.M_TIP, 6 if int(t * 8) % 2 else .5)
    for m, base in ((F.M_RED, 1.1), (F.M_BLU, 1.6), (F.M_GRN, 1.1), (F.M_AMB, 1.1)): F.estr(m, base)
    if m_on(t, 1.8, 2.3): F.estr(F.M_GRN, 8)
    if t < 1.2: screen("err", math.floor(t * 12) % 3 / 20 + (.4 if t < .25 else 0))
    elif t < 1.75: screen("angry")
    elif t < 2.05: screen("key", 0)
    elif t < 2.35: screen("key", 1)
    elif t < 3.9: screen("copyface")
    else: screen("copyface" if int(t * 6) % 2 == 0 or t > 4.6 else "angry")
    F.estr(F.M_SCREEN, 1.6)
    F.slip.hide_render = True
    # the copier bar
    z = -10.0
    if .12 <= t < .8: z = lerp(.4, 7.6, (t - .12) / .68)
    if 2.05 <= t < 2.35: z = lerp(7.6, .4, (t - 2.05) / .3)
    G["bar"].location = (0, 0, z if z > 0 else -10)
    for o in G["bar"].children: o.hide_render = z < 0
    # pasted copies, one by one; then every screen turns to you at once
    turn = smooth(3.72, 3.92, t)
    over = math.sin(math.pi * F.clamp((t - 3.92) / .22)) * .12
    for c in G["copies"]:
        age = t - c["at"]; shown = age >= 0
        for o, hidden in c["parts"]: o.hide_render = hidden or not shown
        grow = smooth(0, .16, age)
        c["root"].scale = (c["sc"] * (1.5 - .5 * grow), c["sc"] * (1.5 - .5 * grow), c["sc"] * max(.04, grow))
        face = c["face"]
        aim = math.atan2(-c["x"], c["y"] + 17) * -1.0          # towards the camera
        if aim - face > math.pi: face += 2 * math.pi
        if face - aim > math.pi: face -= 2 * math.pi
        c["root"].rotation_euler = (0, 0, lerp(face, aim, turn) + over * (1 if c["x"] > 0 else -1))
        c["root"].location = (c["x"], c["y"], c["z"] + .5 * math.sin(math.pi * F.clamp((t - 3.72) / .2)) + (.12 * abs(math.sin((t - 4.2) * 7)) if t > 4.2 else 0))
        me = G["me"][1 if (age > .2 and not (t > 4.0 and int(t * 8) % 5 == 0)) else 0]
        for o in c["scr"]: o.data = me
        r = c["ring"]; r.hide_render = not 0 <= age < .35
        if not r.hide_render: r.scale = ((.4 + age * 5) * c["sc"] * 2.4,) * 3; F.estr(r.data.materials[0], 6 * (1 - age / .35))
    rings(t, (.12, 3.92), GRN, 18)
    sparks(t, [(.14, (-2.4, -1.6, 4.5), .8), (.2, (2.4, -1.6, 2.4), .8), (1.95, (1.0, -2.2, 1.6), .5), (3.92, (-3.0, -.8, .2), 1.0), (3.92, (3.0, -.8, .2), 1.0)])
    # camera
    if t < .85:
        k = smooth(0, .85, t)
        look(vl((-7.0, -17.5, 1.6), (-4.2, -16.0, 2.6), k), vl((0, 0, 3.9), (0, 0, 4.1), k), 33, None, hit(t, .1, .35, .7), t, lerp(.09, .02, k))
    elif t < 1.75:                                   # the face, filling the frame
        k = smooth(.85, 1.75, t)
        look(vl((1.4, -15.6, 3.9), (.5, -14.4, 4.3), k), (0, -1.5, 4.9 + lift - .12), lerp(41, 44, k), None, hit(t, 1.02, .32, .8) + .02, t, lerp(-.07, -.02, k))
    elif t < 2.3:                                    # its own buttons
        k = smooth(1.75, 2.3, t)
        look(vl((6.0, -14.0, 1.4), (4.6, -14.6, 1.8), k), (.3, -1, 3.4), 36, None, hit(t, 1.92, .12) + hit(t, 2.08, .12), t, .06)
    elif t < 4.12:                                   # rows of them
        k = smooth(2.3, 4.12, t)
        look(vl((-3.0, -24.0, 10.5), (0, -22.0, 7.2), k), vl((0, 4, 3.2), (0, 3, 3.3), k), 31, None, hit(t, 3.92, .45, .8), t, lerp(.03, 0, k))
    else:
        k = smooth(4.12, 5.25, t)
        look(vl((3.2, -20.0, 2.4), (1.4, -22.5, 3.2), k), vl((0, 1, 3.9), (0, 1, 3.8), k), 30, None, hit(t, 4.12, .15) + hit(t, 4.3, .2), t, lerp(-.05, -.015, k))

def m_on(t, a, b): return a <= t < b and int(t * 12) % 2 == 0

# ---------------------------------------------------------------- phase 3
GROW = (2.3, 2.85, 3.4)
def scene_p3(t):
    look, hit, smooth, lerp, vl = F.look, F.hit, F.smooth, F.lerp, F.vl
    run = 30 + t * 3.0 + t * t * .5
    steps = sum(smooth(a, a + .16, t) for a in GROW)
    size = 1 + steps / 3 + sum(.09 * math.sin(math.pi * F.clamp((t - a - .1) / .25)) for a in GROW)
    machines(run); papers(run, (.08,) + GROW + (4.55,), t, 1.0 + steps * .12)
    RED, ORA, DRED = (1.0, 0.015, 0.008), (1.0, 0.18, 0.0), (0.45, 0.0, 0.03)
    pulse = .55 + .45 * math.sin(t * 2 * math.pi * 1.8)
    tint((RED, ORA, RED, DRED, RED, ORA, ORA), [v * (.45 + .55 * pulse) for v in (4.5, 4, 3, 4, 3.6, 3.2, 3.2)])
    neon(("OVERCLOCK", "TOO MANY COPIES", "HOT!", "HOT!", "! ! !", "DANGER"))
    F.KEY.data.color = (1.0, 0.75, 0.68); F.KEY.data.energy = 800 + 700 * (size - 1); F.KEY.location = (-9, -16, 12)
    F.RIMM.data.color = (1.0, 0.04, 0.01); F.RIMC.data.color = (1.0, 0.3, 0.0); F.BACK.data.color = (0.8, 0.02, 0.03)
    F.RIMM.data.energy = 1600 + 2600 * (size - 1); F.RIMC.data.energy = 1500 + 2600 * (size - 1); F.BACK.data.energy = 1200 + 900 * pulse
    F.RIMM.location = (11, 1, 10); F.RIMC.location = (-11, 1, 8)
    for o, tx in ((F.RIMM, 1), (F.RIMC, -1)): o.rotation_euler = (Vector((0, 0, 4 * size)) - o.location).to_track_quat("-Z", "Y").to_euler()
    F.KEY.rotation_euler = (Vector((0, 0, 4 * size)) - F.KEY.location).to_track_quat("-Z", "Y").to_euler()
    for m in F.LAMPS: F.ecol(m, (1.0, 0.25, 0.1)); F.estr(m, 1.5 + 4 * pulse)
    F.bg.inputs["Color"].default_value = (0.014 + .01 * pulse, 0.001, 0.002, 1)
    for i, o in enumerate(G["beacons"]):
        o.data.energy = 3500
        a = t * 7.5 + i * 1.9
        o.rotation_euler = (math.radians(68), 0, a)
    for o in G["lamps_near"]: o.hide_render = size > 1.1
    # it takes the parts
    bursts = []
    for p in G["parts"]:
        age = t - (p["at"] - .42)
        k = F.clamp(age / .42); k = k * k
        p["e"].location = p["src"].lerp(p["pos"], k) if t < p["at"] else p["pos"] * (1 + .05 * math.sin(math.pi * F.clamp((t - p["at"]) / .14)))
        p["e"].rotation_euler = ((1 - k) * 2.0, (1 - k) * 1.2, 0)
        for o in p["e"].children: o.hide_render = age < 0
    for p in G["parts"][:5]:
        w = Vector((p["pos"].x, -1.6, p["pos"].z))
        bursts.append((p["at"], (w.x, w.y, max(.6, w.z)), .9))
    sh = sum(hit(t, p["at"], 1, .3) for p in G["parts"][:5])
    # the body
    stomp = hit(t, 4.55, 1, .5)
    lift = .12 + .1 * pulse * (t < 2.2) + .45 * smooth(2.2, 3.5, t) - .3 * stomp
    jit = (.12 * sh + .1 * smooth(0, .3, t) * (1 - smooth(2.0, 2.3, t)))
    F.BOT.location = (noise.noise(Vector((t * 27, 0, 0))) * jit, noise.noise(Vector((t * 27, 4, 0))) * jit * .5, lift * size)
    F.BOT.scale = (size,) * 3
    F.UP.rotation_euler = (-.05 * sh + .1 * smooth(3.85, 4.0, t) * (1 - smooth(4.45, 4.6, t)) - .04 * smooth(4.6, 5.0, t), 0, 0)
    F.pose_legs([1, 1, 1], lift, run * 2)
    for s, a in F.ARMS.items():
        a.location = F.T(s * 2.45, -.6, .3)
        out = .55 * smooth(.1, .5, t) + .45 * smooth(2.25, 3.55, t) + .5 * stomp
        pump = sum(hit(t, b, .45, .5) for b in GROW)
        a.rotation_euler = (-.25 * smooth(3.85, 4.0, t) - .1, -s * (out + pump), 0)
    for e, side in zip(F.EYES, (-1, 1)):
        e.location = F.T(side * .8, 1.9, .4); e.rotation_euler = (0, 0, 0); e.scale = (1.15 + .25 * sum(hit(t, b, 1, .4) for b in GROW + (3.85,)),) * 3
    F.ecol(F.M_EYE, (1.0, 0.02, 0.005)); F.estr(F.M_EYE, 3.5 + 2 * pulse); F.ecol(F.M_TIP, (1.0, 0.03, 0.02)); F.estr(F.M_TIP, 8 if int(t * 12) % 2 else .5)
    for i, m in enumerate((F.M_RED, F.M_BLU, F.M_GRN, F.M_AMB)): F.estr(m, 5.0 if int(t * 14 + i) % 4 == 0 else .5)
    if t < 2.27: screen("oc", math.floor(F.clamp(t / 2.1) * 24) / 24)
    elif t < 3.85: n = sum(t >= a - .03 for a in GROW); screen("copyx", max(1, n) + (.5 if t - GROW[max(0, n - 1)] > .12 else .05 * (int(t * 24) % 3)))
    else: screen("roar", 1.0 - (.14 if int(t * 12) % 2 else 0))
    F.estr(F.M_SCREEN, 1.6)
    F.slip.hide_render = True
    # factory arms
    for p, segs, balls, base in G["robot"]:
        tgt_local = p["e"].location
        tip = Vector(F.BOT.location) + tgt_local * size
        tip = tip + Vector((math.copysign(.9, p["pos"].x) if p["pos"].x else 0, .7, .2))
        back = smooth(p["at"] + .06, p["at"] + .5, t)
        tip = tip.lerp(base, back)
        on = p["at"] - .42 <= t < p["at"] + .5
        mid = (base + tip) / 2 + Vector((0, 1.5, 2.5 if base.z > 5 else -.5))
        F.stick(segs[0], base, mid, .32); F.stick(segs[1], mid, tip, .24); balls[0].location = mid; balls[1].location = tip
        for o in segs + balls: o.hide_render = not on
    sparks(t, bursts + [(a + .1, (s * 3.2 * (1 + i / 3), -2.0, .25), 1.2) for i, a in enumerate(GROW) for s in (-1, 1)] + [(4.56, (0, -5, .3), 1.6)])
    rings(t, (.08,) + GROW + (4.55,), RED, 22, (0, -2.0))
    # camera
    if t < 2.05:                                     # bolted together
        k = smooth(0, 2.05, t)
        look(vl((9.0, -20.0, 2.2), (4.0, -19.0, 4.2), k), vl((0, 0, 4.0), (0, 0, 4.1), k), 33, None, sh * .22 + hit(t, .08, .3, .6), t, lerp(-.09, -.02, k))
    elif t < 3.85:                                   # it grows, one word at a time
        k = smooth(2.05, 3.7, t)
        look(vl((-5.0, -23.0, 1.2), (-5.5, -31.5, 1.0), k), vl((0, 0, 4.5), (0, 0, 7.8), k), 29, None, sum(hit(t, a + .08, .55, .6) for a in GROW), t, lerp(.05, -.05, k))
    elif t < 4.55:                                   # face to face
        k = smooth(3.85, 4.55, t)
        sz = (4.07 + lift) * 2
        look(vl((2.6, -27.0, sz - 2.6), (1.0, -23.5, sz - 1.4), k), (0, -3.2, sz + 1.55), lerp(35, 37, k), None, hit(t, 3.88, .6, .8) + .05, t, lerp(.11, .04, k))
    else:                                            # towering
        k = smooth(4.55, 5.25, t)
        look(vl((5.0, -31.0, .9), (3.4, -33.0, 1.1), k), vl((0, 0, 7.2), (0, 0, 7.3), k), 29, None, hit(t, 4.56, 1.0, .8), t, lerp(-.06, -.025, k))

# ---------------------------------------------------------------- rendering
def render(part, f, path, scale=100):
    t = f / FPS
    F.R.seed(f * 131 + 7)
    (scene_p2 if part == "p2" else scene_p3)(t)
    F.S.render.resolution_percentage = scale
    F.S.render.filepath = path
    bpy.ops.render.render(write_still=True)

# ---------------------------------------------------------------- finishing
INFO = {"p2": dict(line="“Error: learning detected.”", title="PHASE 2 · ANGRY", sub="COPY. PASTE. REPEAT.", voice="ph2", cut=3.0, at=.15, tt=4.2,
                   col=(20, 190, 90), cap=(160, 255, 200)),
        "p3": dict(line="“Overclocking. Copy. Copy. Copy.”", title="PHASE 3 · FURIOUS", sub="TWICE THE SIZE. TWICE THE COPIES.", voice="ph3", cut=3.75, at=.25, tt=4.58,
                   col=(225, 30, 10), cap=(255, 200, 170))}
FLASH = {"p2": ((.1, .1, (120, 255, 170)), (1.02, .08, (255, 120, 60)), (3.92, .12, (120, 255, 170))),
         "p3": ((.08, .12, (255, 80, 50)), (2.3, .08, (255, 90, 40)), (2.85, .08, (255, 90, 40)), (3.4, .1, (255, 90, 40)), (4.56, .08, (255, 120, 80)))}
RIPPLES = {"p2": (3.92,), "p3": (2.36, 2.91, 3.46, 4.56)}
GLITCH = {"p2": ((.0, .45),), "p3": ((2.27, 2.5), (2.82, 3.05), (3.37, 3.6))}

def picture(job):
    import post as P
    np, Image, ImageFilter = P.np, P.Image, P.ImageFilter
    part, i = job; I = INFO[part]; t = i / FPS
    im = Image.open(os.path.join(rawdir(part), "%04d.png" % min(i, COUNT - 1))).convert("RGB")
    zoom = 1 + max(0, i - COUNT + 1) / HOLD * .02
    if zoom > 1:
        w, h = im.size; dw, dh = w * (1 - 1 / zoom) / 2, h * (1 - 1 / zoom) / 2
        im = im.crop((dw, dh, w - dw, h - dh))
    im = im.resize((P.W, P.PH), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 55, 2))
    a = P.glow(im) * P.VIG
    for b in RIPPLES[part]:
        if b <= t < b + .45: a = P.ripple(a, (t - b) / .45)
    for lo, hi in GLITCH[part]:
        if lo <= t < hi: a = P.shift(a, 5 if int(t * 24) % 3 else 2)
    for when, amt, col in FLASH[part]:
        if t >= when:
            k = amt * math.exp(-(t - when) * 10); a = a + (np.array(col, np.float32) - a) * k
    a *= P.smooth(-.05, .12, t)
    shade = P.smooth(I["tt"], I["tt"] + .22, t)               # darken the floor behind the title card
    if shade > 0: a = a * (1 - .72 * shade * np.clip((P.yy - P.PH * .62) / (P.PH * .24), 0, 1).astype(np.float32))[..., None]
    cv = Image.new("RGBA", (P.W, P.H), (0, 0, 0, 255))
    cv.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (0, P.TOPY))
    P.text(cv, "PHASE " + part[1], 32, 19, .65, track=9, fill=I["cap"])
    P.text(cv, I["line"], P.H - P.TOPY + 30, 28, P.window(t, I["at"] - .1, 9, .15, .2), "DejaVuSerif.ttf", I["cap"])
    k = P.smooth(I["tt"], I["tt"] + .22, t)
    if k > 0:
        P.text(cv, I["title"], P.TOPY + P.PH - 126, int(60 * (1 + .3 * (1 - k))), k, track=9, glowc=I["col"])
        P.text(cv, I["sub"], P.TOPY + P.PH - 48, 19, k, track=6, fill=(255, 250, 240), glowc=tuple(v // 2 for v in I["col"]))
    cv.convert("RGB").save(os.path.join(findir(part), "%04d.jpg" % i), quality=94)

def sound(part):
    import post as P
    np = P.np; I = INFO[part]; SR = P.SR
    s = P.Track((COUNT + HOLD) / FPS)
    def drone(a, b, f, g):
        d = b - a; s.put(a, (P.sine(f, d) + .4 * P.sine(f * 2.01, d) + .25 * P.saw(f * 3, d, 6)).astype(np.float32) * P.env(d, .05, .2), g, 0, .1)
    def roar(at, d, base, g):
        t = P.tt(d); f = base + base * np.sin(np.pi * np.clip(t / d, 0, 1)) + 7 * np.sin(2 * np.pi * 31 * t)
        v = np.tanh(P.saw(f, d, 26) * (1 + .7 * np.sign(np.sin(2 * np.pi * 43 * t))).astype(np.float32) * 1.4)
        s.put(at, v.astype(np.float32) * P.env(d, .04, .25), .42 * g, 0, .35); s.put(at, P.noise(d, 300, 7000, .4) * P.env(d, .03, .3), .22 * g, 0, .3)
    def alarm(a, b, g):
        k = 0
        while a + k * .28 < b:
            s.put(a + k * .28, P.square(880 if k % 2 else 660, .24, 7) * P.env(.24, .01, .04), g, -.5 if k % 2 else .5, .25); k += 1
    if part == "p2":
        P.boom(s, .08, 1.4, 40, 1.2); P.zap(s, .1, 1.3); P.clank(s, .1, 1.6, 200)
        d = .7; s.put(.12, P.sine(np.linspace(300, 1500, int(d * SR)), d) * P.env(d, .02, .1), .08, 0, .3)       # the copier
        for k in range(9): s.put(.1 + k * .11, P.square(95, .08, 15) * P.env(.08, .002, .02), .12, 0, .1)
        P.groove(s, .5, 3.6, 1.05); drone(0, 5.6, 55, .06)
        P.boom(s, 1.02, 1.1, 46, .9); roar(1.02, .6, 75, .7)
        for at, m in ((1.82, 76), (2.08, 83)): P.beep(s, at, m, .09, .12); P.clank(s, at, .9, 700)
        d = .3; s.put(2.05, P.sine(np.linspace(1500, 300, int(d * SR)), d) * P.env(d, .02, .05), .09, 0, .3)
        for k in range(14):                                                                                    # one "pop" per copy
            at = 2.3 + k * .082; m = 60 + (k % 5) * 3 + k // 2
            P.beep(s, at, m, .06, .075, (-1) ** k * .7); P.clank(s, at, .3, 900 + 60 * k, (-1) ** k * .6)
        P.servo(s, 3.66, .28, 250, 1100, 2.2)
        P.boom(s, 3.92, 1.7, 34, 1.6); P.clank(s, 3.92, 1.8, 160); P.zap(s, 3.93, 1.0)
        for k in range(4):
            for m in (64, 71, 76): P.beep(s, 4.05 + k * .2, m, .1, .045)
        P.boom(s, 4.22, .9, 46, 1.0); P.chord(s, 4.22, 1.5, (33, 45, 52, 57, 60, 64), 1.9, .02, .4)
    else:
        P.boom(s, .05, 1.3, 36, 1.3); alarm(0, 2.2, .085); drone(0, 5.7, 41, .11)
        d = 2.2; s.put(0, P.saw(np.linspace(60, 420, int(d * SR)), d, 9) * np.linspace(.3, 1, int(d * SR)).astype(np.float32) * P.env(d, .1, .1), .07, 0, .2)
        for i, at in enumerate((.5, .85, 1.25, 1.65, 2.0)):
            P.servo(s, at - .36, .34, 200 + 60 * i, 800 + 80 * i, 1.6, (-1) ** i * .6)
            P.clank(s, at, 1.9, 240 + 50 * i, (-1) ** i * .5); P.boom(s, at, .9, 50, .7); P.zap(s, at, .9, (-1) ** i * .5)
        for i, at in enumerate(GROW):
            P.boom(s, at + .06, 1.3 + .2 * i, 40 - 5 * i, 1.2); roar(at + .04, .42, 62 - 7 * i, .85 + .12 * i); P.clank(s, at + .06, 1.4, 200 - 30 * i)
            d = .2; s.put(at - .04, P.saw(np.linspace(150, 900 - 150 * i, int(d * SR)), d, 12) * P.env(d, .01, .03), .12, 0, .3)
        roar(3.87, .85, 52, 1.25); P.boom(s, 3.87, 1.2, 36, 1.0); alarm(3.4, 4.5, .05)
        P.boom(s, 4.56, 1.9, 28, 1.8); P.clank(s, 4.56, 2.0, 120)
        d = .8; s.put(4.56, P.noise(d, 60, 900, .5) * np.sin(np.pi * P.tt(d) / d).astype(np.float32), .35, 0, .4)
        P.chord(s, 4.58, 1.17, (29, 41, 44, 48, 53, 56), 2.2, .02, .4)
    out = s.mix()
    raw = subprocess.check_output(["ffmpeg", "-loglevel", "error", "-t", str(I["cut"]), "-i", os.path.join(P.VOICES, "spider_%s.wav" % I["voice"]), "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"])
    v = np.frombuffer(raw, np.float32).copy(); v /= np.abs(v).max() + 1e-9
    fade = int(.04 * SR); v[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)
    at = I["at"]; end = at + len(v) / SR
    t = np.arange(s.n) / SR
    duck = 1 - .55 * np.clip((t - (at - .12)) / .12, 0, 1) * np.clip(((end + .2) - t) / .2, 0, 1)
    out = np.tanh(out * 1.1); out /= np.abs(out).max() / .9
    out *= duck[:, None].astype(np.float32)
    i = int(at * SR); x = v[: s.n - i]; x = np.tanh(x * 1.6) / np.tanh(1.6) * .85
    out[i:i + len(x)] += x[:, None]
    out = np.clip(out * .72, -.98, .98)              # as loud as the entrance and defeat films, not louder
    fade = int(SR * .25); out[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)[:, None]
    path = os.path.join(WORK, "sound_%s.wav" % part)
    with P.wave.open(path, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes())
    return path

def post(parts=("p2", "p3")):
    import post as P
    from multiprocessing import Pool
    for part in parts:
        os.makedirs(findir(part), exist_ok=True)
        with Pool(4) as pool: pool.map(picture, [(part, i) for i in range(COUNT + HOLD)])
        dst = os.path.abspath(os.path.join(P.OUT, "spider-%s.mp4" % part))
        subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", os.path.join(findir(part), "%04d.jpg"), "-i", sound(part),
                               "-c:v", "libx264", "-preset", "slow", "-crf", "24", "-maxrate", "2500k", "-bufsize", "4000k", "-pix_fmt", "yuv420p",
                               "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-shortest", dst])
        print(part, dst, os.path.getsize(dst))

if __name__ == "__main__":
    mode = sys.argv[1]
    if mode == "post": post(tuple(sys.argv[2:]) or ("p2", "p3"))
    else:
        part_ = sys.argv[2]
        build(part_)
        os.makedirs(rawdir(part_), exist_ok=True)
        if mode == "stills":
            for f in map(int, sys.argv[3:]):
                a = time.time(); render(part_, f, os.path.join(WORK, "%s_%04d.png" % (part_, f)), 60); print("frame", f, "%.1fs" % (time.time() - a), flush=True)
        else:
            lo, hi = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (0, COUNT)
            for f in range(lo, hi):
                p = os.path.join(rawdir(part_), "%04d.png" % f)
                if mode == "redo" or not os.path.exists(p):
                    render(part_, f, p + ".tmp.png"); os.replace(p + ".tmp.png", p)
