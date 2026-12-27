"""Queen Quadratica's two phase films. Same ballroom and creature as film.py, which it imports and leaves as it is.
   python phases.py stills 20 60 ...      (frames 0-131 are phase 2, 132-263 are phase 3)
   python phases.py render 2 0 & python phases.py render 2 1     (step, offset)
   python phases.py post                  (glow, captions, titles, sound, encode into assets/cutscenes/)"""
import os, sys, math, random, subprocess
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "raw_p"); FIN = os.path.join(HERE, "fin")
VOICES = os.path.join(HERE, "..", "voices")
FPS, N = 24, 132                          # 5.5 s each
SR = 44100
# when each line is spoken, and its caption
SPEAK = {"ph2": (1.55, "“WHERE is your working?!”"), "ph3": (1.45, "“Zero marks! Zero!”")}
SLAM = 3.6

def voice(name):
    raw = subprocess.check_output(["ffmpeg", "-v", "error", "-i", os.path.join(VOICES, "quadratica_%s.wav" % name), "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"])
    x = np.frombuffer(raw, np.float32).copy()
    loud = np.nonzero(np.abs(x) > .02 * np.abs(x).max())[0]
    x = x[loud[0]: loud[-1] + int(.1 * SR)]
    return x / (np.abs(x).max() + 1e-9)

# ================================================================ the scene
def build():
    global F, bpy, Vector, Matrix, noise
    sys.path.insert(0, HERE)
    import film as F
    import bpy
    from mathutils import Vector, Matrix, noise
    S = F.S
    rnd = random.Random(31)
    G = {}
    for o in F.DOBJ + [l[0] for l in F.LINES] + [l[5] for l in F.LINES] + F.TICKS + [c[0] for c in F.CURVES] + [c[2] for c in F.CURVES]:
        o.hide_render = True
    for i, (g, y, edge) in enumerate(F.STEPS): g.location = (0, y, 0)
    for o, a, u, w, h, lean, delay in F.SHEETS:
        o.data.vertices.foreach_set("co", [c for v in F.sheet_verts(a, u, w, h, 1, lean) for c in v]); o.data.update()
    G["stairs"] = [c for g, y, e in F.STEPS for c in g.children]
    G["mirrors"] = [o for o in S.collection.objects if o.type == "MESH" and o.data.materials and o.data.materials[0] in (F.M_MIRROR, F.M_BIGM)]
    G["dado"] = [o for o in S.collection.objects if o.data and getattr(o.data, "materials", None) and len(o.data.materials) and o.data.materials[0] == F.M_DADO]
    G["floor"] = bpy.data.objects["floor"]
    F.SCEPTRE.parent = None                                  # posed by hand each frame, so that it can leave hers

    # ---- angry brows and a mouth that moves with her voice
    for o in F.HEAD.children:
        if o.type == "CURVE" and o.data.materials[0] == F.M_HAIR: o.hide_render = True
    brows = []
    for s in (-1, 1):
        pts = [(s * x, F.face_y(x, z) - .045, z) for x, z in ((.07, .15), (.2, .23), (.36, .33), (.53, .39))]
        brows.append(F.tube(pts, .036, F.M_INK, F.HEAD, 2))
    my = F.face_y(0, -.43) - .035
    mouth = F.empty("mouth", F.HEAD); mouth.location = (0, my, -.43)
    ring = [(math.cos(a / 20 * F.TAU) * .17, math.sin(a / 20 * F.TAU) * .11) for a in range(20)]
    F.link("maw", F.mesh("maw", [(x, 0, z) for x, z in ring], [tuple(range(20))], (F.M_INK,)), mouth)
    F.tube([(x, -.008, z) for x, z in ring + ring[:1]], .026, F.M_LIP, mouth, 2)
    G["mouth"] = mouth

    # ---- phase 2: the cage of parabolas
    cage = []
    R, H = 4.7, 11.0
    M_CAGE = [F.emat("cage1", (1.0, 0.08, 0.3), 4.5), F.emat("cage2", (1.0, 0.45, 0.05), 4.0)]
    for i, th in enumerate((22, 58, 122, 158)):
        c, s = math.cos(math.radians(th)), math.sin(math.radians(th))
        for side in (-1, 1):
            pts = [(side * R * (1 - k / 40) * c, -.2 + side * R * (1 - k / 40) * s, H * (1 - (1 - k / 40) ** 2)) for k in range(41)]
            cage.append((F.tube(pts, .085, M_CAGE[i % 2], None, 3), pts, F.link("tip", F.ico(.2, 2, F.M_SPARK))))
    base = F.tube([(math.cos(a / 72 * F.TAU) * R, -.2 + math.sin(a / 72 * F.TAU) * R, .07) for a in range(73)], .07, M_CAGE[0])
    G["cage"], G["cagebase"] = cage, base

    # ---- phase 2: the long cape of formula sheets
    TA, TD, C, Rn = 10, 5, 4, 6
    faces = [(r * (C + 1) + c, (r + 1) * (C + 1) + c, (r + 1) * (C + 1) + c + 1, r * (C + 1) + c + 1) for r in range(Rn) for c in range(C)]
    uvs = [(c / C, 1 - r / Rn) for r in range(Rn + 1) for c in range(C + 1)]
    tiles = []
    for i in range(TA):
        for j in range(TD):
            me = F.mesh("cape", [(0, 0, 0)] * len(uvs), faces, (F.M_F[(i + j * 2) % 6],), True, uvs)
            tiles.append((F.link("cape", me), i, j))
    BC, BR = 40, 24
    bfaces = [(r * (BC + 1) + c, (r + 1) * (BC + 1) + c, (r + 1) * (BC + 1) + c + 1, r * (BC + 1) + c + 1) for r in range(BR) for c in range(BC)]
    M_CAPE = F.mat("capeback", (0.28, 0.008, 0.2), 0.4, emit=(0.3, 0.004, 0.16), estr=.3)
    back = F.link("capeback", F.mesh("capeback", [(0, 0, 0)] * ((BC + 1) * (BR + 1)), bfaces, (M_CAPE,), True))
    hems = [F.tube([(0, 0, 0)] * 25, .1, F.M_GOLD) for _ in range(3)]
    G["cape"] = (tiles, back, hems, TA, TD, C, Rn, BC, BR)

    # ---- shockwaves and paper debris
    waves = []
    for col in ((1.0, 0.15, 0.4), (1.0, 0.55, 0.1)):
        w = F.link("wave", F.lathe([(1 + .035 * math.cos(a / 8 * F.TAU), .035 * math.sin(a / 8 * F.TAU)) for a in range(9)], 96, F.emat("wv", col, 7)))
        waves.append(w)
    G["waves"] = waves
    scrap = [F.box(.32, .02, .22, F.M_PAPER) for i in range(6)]
    G["debris"] = [(F.link("scrap", scrap[i % 6]), [rnd.random() for _ in range(8)]) for i in range(170)]

    # ---- phase 3: the mirrors break into triangles
    M_SHARD = F.mat("shard", (0.85, 0.55, 0.75), 0.04, metal=1.0, emit=(1.0, 0.25, 0.55), estr=.45)
    bpy.context.view_layer.update()
    shards = []
    for m in G["mirrors"]:
        vs = [v.co for v in m.data.vertices]
        poly = [(v.x, v.z) for v in vs]; y = vs[0].y
        x0, x1 = min(p[0] for p in poly), max(p[0] for p in poly); z0, z1 = min(p[1] for p in poly), max(p[1] for p in poly)
        def inside(px, pz):
            c = False
            for (ax, az), (bx, bz) in zip(poly, poly[1:] + poly[:1]):
                if (az > pz) != (bz > pz) and px < ax + (pz - az) / (bz - az) * (bx - ax): c = not c
            return c
        nx, nz = max(3, int((x1 - x0) / 1.25)), max(4, int((z1 - z0) / 1.35))
        grid = [[(x0 + (x1 - x0) * i / nx + (rnd.uniform(-.4, .4) if 0 < i < nx else 0), z0 + (z1 - z0) * j / nz + (rnd.uniform(-.4, .4) if 0 < j < nz else 0))
                 for j in range(nz + 1)] for i in range(nx + 1)]
        for i in range(nx):
            for j in range(nz):
                a, b, c, d = grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]
                for tri in ((a, b, c), (a, c, d)) if rnd.random() < .5 else ((a, b, d), (b, c, d)):
                    cx, cz = sum(p[0] for p in tri) / 3, sum(p[1] for p in tri) / 3
                    if not inside(cx, cz): continue
                    me = F.mesh("sh", [((p[0] - cx) * .97, 0, (p[1] - cz) * .97) for p in tri], [(0, 1, 2)], (M_SHARD,))
                    o = F.link("shard", me)
                    base_m = m.matrix_world @ Matrix.Translation((cx, y, cz))
                    shards.append((o, base_m, m.matrix_world.to_3x3().copy(), (cx, cz), [rnd.random() for _ in range(8)]))
    G["shards"] = shards

    # ---- phase 3: the floor becomes a coordinate grid that heaves
    STEP = 1.5
    xs = [-18 + STEP * i for i in range(25)]; ys = [-18.2 + STEP * i for i in range(26)]
    fx = np.linspace(-18, 18, 73); fy = np.linspace(-18.2, 19.3, 76)
    M_LX = F.emat("gridx", (0.05, 0.6, 1.0), 2.6); M_LY = F.emat("gridy", (1.0, 0.08, 0.42), 2.6); M_AX = F.emat("axis", (1.0, 0.6, 0.1), 6)
    lines = []
    for y in ys:
        lines.append((F.tube([(x, y, 0) for x in fx], .09 if abs(y + .2) < .1 else .032, M_AX if abs(y + .2) < .1 else M_LX, None, 1), fx, np.full(len(fx), y)))
    for x in xs:
        lines.append((F.tube([(x, y, 0) for y in fy], .09 if abs(x) < .1 else .032, M_AX if abs(x) < .1 else M_LY, None, 1), np.full(len(fy), x), fy))
    SX, SY = np.meshgrid(fx, fy)
    n, m_ = len(fx), len(fy)
    sfaces = [(r * n + c, r * n + c + 1, (r + 1) * n + c + 1, (r + 1) * n + c) for r in range(m_ - 1) for c in range(n - 1)]
    M_GF = F.mat("gridfloor", (0.035, 0.008, 0.07), 0.14, emit=(0.05, 0.004, 0.06), estr=.5)
    surf = F.link("gfloor", F.mesh("gfloor", [(x, y, -.05) for x, y in zip(SX.ravel(), SY.ravel())], sfaces, (M_GF,), True))
    G["grid"] = (lines, surf, SX.ravel(), SY.ravel())
    G["v"] = {k: voice(k) for k in SPEAK}
    return G

# ================================================================ animation
def shake(t, hits):
    v = Vector((0, 0, 0))
    for t0, amp in hits:
        if t >= t0:
            a = amp * math.exp(-(t - t0) * 4.5)
            v += Vector((noise.noise(Vector((t * 21, t0, 1))), 0, noise.noise(Vector((t * 21, t0, 7))))) * a * 2
    return v

def look(pos, tgt, lens, sh=(0, 0, 0), fstop=None, roll=0.0):
    F.look(Vector(pos) + Vector(sh), Vector(tgt) + Vector(sh) * .6, lens, fstop)
    if roll: F.cam.rotation_euler = (F.cam.rotation_euler.to_matrix() @ Matrix.Rotation(roll, 3, "Z")).to_euler()

def mouth_open(G, name, t):
    x = G["v"][name]; i = int((t - SPEAK[name][0]) * SR); w = int(.03 * SR)
    if i < -w or i >= len(x): return 0.0
    seg = x[max(0, i - w): i + w]
    return F.clamp(float(np.sqrt((seg ** 2).mean())) * 4.5) if len(seg) else 0.0

def wave(G, n, t, t0, z=.15, reach=17.0):
    w = G["waves"][n]; d = t - t0
    if d < 0 or d > .9: w.hide_render = True; return
    w.hide_render = False
    r = 1.0 + reach * (1 - (1 - d / .9) ** 2.2)
    w.location = (0, -.2, z); w.scale = (r, r, max(.3, (1 - d / .9) * 4))

def debris(G, t, t0, centre, power):
    d = t - t0
    for o, r in G["debris"]:
        if d < 0: o.hide_render = True; continue
        o.hide_render = False
        a = r[0] * F.TAU; sp = (.35 + r[1]) * power
        x = centre[0] + math.cos(a) * (1.5 + sp * (1 - math.exp(-d * 1.6)) / 1.6 * 2.2)
        y = centre[1] + math.sin(a) * (1.2 + sp * (1 - math.exp(-d * 1.6)) / 1.6 * 1.6)
        z = centre[2] + (3 + r[2] * power) * (1 - math.exp(-d * 2)) / 2 * 1.9 - 1.1 * d * d * (.6 + r[3])
        o.location = (x, y, max(.12, z + math.sin(d * 7 + r[4] * 9) * .15))
        o.rotation_euler = (d * (r[5] - .5) * 12, d * (r[6] - .5) * 12, r[7] * 6 + d * 3)

def cape_point(u, v, k, t):
    """u -1..1 across, v 0..1 down from her shoulders; rows below k are still rolled up."""
    def surf(vv):
        au = abs(u)
        top = 5.5 + 3.4 * au ** 1.5
        bot = .55 + .5 * au
        x = u * F.lerp(1.9, 9.8, vv ** .65)
        z = F.lerp(top, bot, vv)
        y = .75 + 1.5 * vv + .5 * au + .42 * math.sin(vv * 7 - t * 7.5 + u * 3.2) * (.25 + vv) * min(1, au * 2 + .3)
        return x, y, z
    if v <= k: return surf(v)
    th = (v - k) * 5.0 / .22
    rho = .22 * max(.45, 1 - th * .03)
    x, y, z = surf(k)
    return x, y - rho * (1 - math.cos(th)), z - rho * math.sin(th)

def set_cape(G, k, t, visible):
    tiles, back, hems, TA, TD, C, Rn, BC, BR = G["cape"]
    for o, i, j in tiles:
        o.hide_render = not (visible and k > j / TD + .02)
        if o.hide_render: continue
        co = []
        for r in range(Rn + 1):
            v = (j + .06 + .88 * r / Rn) / TD
            for c in range(C + 1):
                u = -1 + 2 * (i + .07 + .86 * c / C) / TA
                x, y, z = cape_point(u, v, max(.02, k), t)
                co += [x, y - .09, z]
        o.data.vertices.foreach_set("co", co); o.data.update()
    back.hide_render = not visible
    for h in hems: h.hide_render = not visible
    if not visible: return
    co = []
    for r in range(BR + 1):
        for c in range(BC + 1):
            x, y, z = cape_point(-1 + 2 * c / BC, r / BR, max(.02, k), t)
            co += [x, y, z]
    back.data.vertices.foreach_set("co", co); back.data.update()
    for h, pts in zip(hems, ([(-1, i / 24) for i in range(25)], [(1, i / 24) for i in range(25)], [(-1 + i / 12, 1.0) for i in range(25)])):
        flat = []
        for u, v in pts:
            x, y, z = cape_point(u, min(v, max(.02, k)), max(.02, k), t); flat += [x, y - .1, z, 1]
        h.data.splines[0].points.foreach_set("co", flat); h.data.update_tag()

def set_grid(G, t, rise, slam):
    lines, surf, SX, SY = G["grid"]
    def height(x, y):
        d = np.hypot(x - 3.6, y + 2.2)
        amp = rise * (.75 - .45 * np.exp(-((x ** 2 + y ** 2) / 30.0)))
        z = amp * np.sin(.52 * x - 4.4 * t) * np.cos(.44 * y + 3.1 * t)
        if t >= slam:
            s = t - slam
            z = z + 2.3 * math.exp(-s * 1.1) * np.exp(-((d - 13 * s) ** 2) / 2.6)
        return np.maximum(z, -.55) + .55 * rise
    for o, xs, ys in lines:
        z = height(xs, ys) + .03
        o.data.splines[0].points.foreach_set("co", np.stack([xs, ys, z, np.ones_like(z)], 1).astype(np.float32).ravel()); o.data.update_tag()
    z = height(SX, SY) - .04
    surf.data.vertices.foreach_set("co", np.stack([SX, SY, z], 1).astype(np.float32).ravel()); surf.data.update()

def sceptre_matrix(arm_r, tilt):
    """The sceptre in her hand, worked out from the pose (it is not parented here, so it can leave the hand)."""
    arm, hand, s = F.ARMS[1]
    A = Matrix.LocRotScale(arm.location, Matrix.Rotation(-arm_r, 3, "Y").to_quaternion(), None)
    hp = hand + Vector((0, -.22, 0))
    return F.QUEEN.matrix_world @ F.UPPER.matrix_basis @ A @ Matrix.Translation(hp) @ Matrix.Rotation(arm_r + tilt, 4, "Y")

def mood(main, hall, key, rim1, rim2, hallc, bg):
    F.lights(main, hall)
    F.KEY.data.color = key; F.RIM1.data.color = rim1; F.RIM2.data.color = rim2; F.HALL.data.color = hallc
    F.BACK.data.color = hallc; F.BG.inputs["Color"].default_value = (*bg, 1)

def colour(mat_, c):
    n = mat_.node_tree.nodes["Emission"]; n.inputs["Color"].default_value = (*c, 1)

def common_hide(G, p3):
    for o, *_ in G["cage"]: o.hide_render = p3
    for _, _, tip in G["cage"]: tip.hide_render = p3
    G["cagebase"].hide_render = p3
    for o, *_ in G["shards"]: o.hide_render = not p3
    lines, surf, *_ = G["grid"]
    for o, *_ in lines: o.hide_render = not p3
    surf.hide_render = not p3
    for o, r in F.BURSTS: o.hide_render = True

def phase2(G, t):
    common_hide(G, False)
    for o in G["mirrors"] + G["dado"] + G["stairs"] + [G["floor"]]: o.hide_render = False
    anger = F.smooth(0, .45, t)
    mood(.8 - .25 * anger, .75, (1.0, F.lerp(.82, .62, anger), F.lerp(.78, .55, anger)), (1.0, .05, .2), (.5, .2, 1.0), (1.0, F.lerp(.45, .14, anger), .22),
         (.06 * anger + .02, .003, .012))
    for i, (o, pts, tip) in enumerate(G["cage"]):
        k = F.smooth(.08 + (i // 2) * .14, .95 + (i // 2) * .16, t)
        o.data.bevel_factor_end = max(.0001, k); o.hide_render = k <= 0
        tip.hide_render = not 0 < k < 1
        tip.location = pts[min(40, int(k * 40))]
    G["cagebase"].data.bevel_factor_end = max(.001, F.smooth(.05, .6, t))
    set_cape(G, F.smooth(.25, 2.3, t), t, t > .25)
    raise_ = F.smooth(3.2, 3.55, t); over = math.sin(F.clamp((t - 3.55) / .4) * math.pi) * .08
    op = mouth_open(G, "ph2", t)
    head_rot = (-.06 * raise_ + .05 * math.sin(t * 13) * op, 0, .07 * math.sin(t * 9) * op)
    H = F.set_queen((0, -.2, 0), 0, 1 + .07 * anger, 1, -.05 * anger, head_rot, F.lerp(.12, .78, raise_) + over, F.lerp(.05, .35, anger), -.2 * raise_, 1, 0, True)
    F.SCEPTRE.matrix_world = sceptre_matrix(F.lerp(.12, .78, raise_) + over, -.2 * raise_)
    G["mouth"].scale = (1, 1, max(.02, op)); G["mouth"].hide_render = op < .04
    for o in G["mouth"].children: o.hide_render = op < .04
    F.crown_pose(H, 99)
    F.estr(F.M_EYE, 1.0 + .5 * anger + 1.2 * math.exp(-max(0, t - 1.5) * 2.5) * (t > 1.5))
    F.estr(F.M_GEM, 3); F.estr(F.M_TOP, 4 + 18 * math.exp(-max(0, t - 3.55) * 3) * (t > 3.55))
    F.motes(t * 3, .9)
    wave(G, 0, t, .12); wave(G, 1, t, 3.5)
    if t < 3.5: debris(G, t, .12, (0, -.2, .2), 7)
    else: debris(G, t, 3.5, (0, -.2, .2), 8)
    if 1.5 <= t < 3.15:                                      # nothing drifts across her face in the close-up
        for o, r in G["debris"]: o.hide_render = True
    sh = shake(t, ((.12, .22), (1.5, .09), (3.5, .28)))
    if t < 1.5:
        k = F.smooth(-.3, 1.5, t); look(F.vl((-8, -15.5, 1.6), (-3.2, -13.5, 2.6), k), (0, -.2, 4.9), 27, sh)
    elif t < 3.15:
        k = F.smooth(1.5, 3.15, t); look(F.vl((.55, -7.6, 6.05), (.1, -6.3, 6.2), k), (0, -.6, 6.33), 55, sh * .35, 1.6)
    else:
        k = F.smooth(3.15, 5.5, t); look(F.vl((1.8, -22.5, .9), (0, -21.0, 1.4), k), (0, 0, 5.25), 28, sh)

def phase3(G, t):
    common_hide(G, True)
    set_cape(G, 0, t, False)
    broken = t >= .12
    for o in G["mirrors"]: o.hide_render = broken
    gridded = t >= .3
    for o in G["dado"] + G["stairs"] + [G["floor"]]: o.hide_render = gridded
    lines, surf, *_ = G["grid"]
    for o, *_ in lines: o.hide_render = not gridded
    surf.hide_render = not gridded
    pulse = .5 + .5 * math.sin(t * 9)
    mood(.62, .5 + .2 * pulse, (1.0, .38, .34), (1.0, .02, .04), (.08, .14, 1.0), (1.0, .02, .04), (.03, .002, .03))
    # the shards
    d = t - .12
    for o, base_m, rot, (cx, cz), r in G["shards"]:
        o.hide_render = not broken
        if not broken: continue
        lag = max(0.0, d - r[0] * .22)
        v = Vector((cx * (.5 + r[1]) + (r[2] - .5) * 3, -(2.5 + r[3] * 9), (cz - 5) * .25 + r[4] * 2))
        move = v * ((1 - math.exp(-lag * 1.3)) / 1.3) + Vector((0, 0, -.9 * lag * lag * (.5 + r[5])))
        loc, q, sc = base_m.decompose()
        p = loc + rot @ move
        if p.z < .15: p.z = .15
        spin = Matrix.Rotation(lag * (2 + r[6] * 7), 3, Vector((r[5] - .5, r[6] - .5, r[7] - .5)).normalized()).to_quaternion()
        o.matrix_world = Matrix.LocRotScale(p, q @ spin, None)
    set_grid(G, t, F.smooth(.3, 1.3, t), SLAM)
    # she rises, then brings the sceptre down
    up = F.smooth(.6, 2.6, t); drop = F.smooth(SLAM - .2, SLAM, t)
    zq = 3.7 * up + math.sin(t * 3.4) * .1 * up - .7 * drop
    raise_ = F.smooth(2.5, 3.2, t)
    arm_r = F.lerp(F.lerp(.2, .95, raise_), -.6, drop)
    arm_l = F.lerp(F.lerp(.0, .7, up), .15, drop)
    op = mouth_open(G, "ph3", t)
    head_rot = (-.08 * raise_ * (1 - drop) + .22 * drop + .06 * math.sin(t * 15) * op, 0, .08 * math.sin(t * 10) * op)
    H = F.set_queen((0, -.2, zq), .06 * math.sin(t * 1.7), 1 + .2 * up, 1 - .04 * up, .1 * drop, head_rot, arm_r, arm_l, -.15, 1, 0, True)
    held = sceptre_matrix(arm_r, -.15)
    fly = F.clamp((t - (SLAM - .22)) / .22) ** 2
    if fly <= 0: F.SCEPTRE.matrix_world = held
    else:
        a, qa, sa = held.decompose()
        goal = Vector((3.6, -2.6, .55 + 1.3))
        F.SCEPTRE.matrix_world = Matrix.LocRotScale(a.lerp(goal, fly), qa.slerp(Matrix.Rotation(0, 3, "Y").to_quaternion(), fly), sa.lerp(Vector((1.05, 1.05, 1.05)), fly))
    G["mouth"].scale = (1.1, 1, max(.02, op)); G["mouth"].hide_render = op < .04
    for o in G["mouth"].children: o.hide_render = op < .04
    F.crown_pose(H, 99)
    colour(F.M_EYE, (1.0, .004, .012))
    F.estr(F.M_EYE, 2.0 + 1.2 * F.smooth(1.2, 1.6, t))
    F.estr(F.M_GEM, 3.5); F.estr(F.M_TOP, 5 + 22 * math.exp(-max(0, t - SLAM) * 2.5) * (t > SLAM))
    F.motes(t * 4, 1.1)
    wave(G, 0, t, SLAM, 2.1, 19); wave(G, 1, t, SLAM + .18, 1.7, 17)
    if t < SLAM: debris(G, t, .15, (0, 9, 3), 8)
    else: debris(G, t, SLAM, (3.6, -2.6, .3), 7)
    sh = shake(t, ((.12, .3), (1.4, .08), (SLAM, .55)))
    if t < 1.4:
        k = F.smooth(-.3, 1.4, t); look(F.vl((9.5, -19.0, 7.5), (4.0, -20.0, 6.0), k), (0, 1, 4.2), 27, sh)
    elif t < 2.7:
        k = F.smooth(1.4, 2.7, t); hz = zq + 6.32
        look((F.lerp(-2.1, -1.2, k), F.lerp(-7.0, -6.1, k), hz - 1.3), (0, -.6, hz + .05), 55, sh * .35, 1.6, roll=F.lerp(-.17, -.08, k))
    else:
        k = F.smooth(2.7, 5.5, t); look(F.vl((-5.0, -23.0, 4.5), (0, -25.5, 6.5), k), F.vl((0, 0, 6.4), (0, 0, 5.3), k), 24.5, sh)

def render(G, f, path=None):
    t = (f % N) / FPS
    (phase2 if f < N else phase3)(G, t)
    F.S.render.filepath = path or os.path.join(RAW, "%04d.png" % f)
    bpy.ops.render.render(write_still=True)

# ================================================================ finishing
def post_all():
    from PIL import Image, ImageFilter
    from multiprocessing import Pool
    sys.argv = sys.argv[:1]
    sys.path.insert(0, HERE)
    import post as P
    os.makedirs(FIN, exist_ok=True)
    global _P
    _P = P
    with Pool(4) as pool: pool.map(picture, range(2 * N))
    dest = os.path.abspath(os.path.join(HERE, "..", "..", "..", "assets", "cutscenes"))
    for ph, key, snd in ((2, "ph2", sound2), (3, "ph3", sound3)):
        wav = os.path.join(HERE, "sound_p%d.wav" % ph)
        snd(P, wav)
        out = os.path.join(dest, "quadratica-p%d.mp4" % ph); crf = 24
        while True:
            subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", os.path.join(FIN, "p%d_%%04d.jpg" % ph), "-i", wav,
                                   "-c:v", "libx264", "-preset", "slow", "-crf", str(crf), "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k",
                                   "-movflags", "+faststart", "-shortest", out])
            if os.path.getsize(out) < 2_450_000: break
            crf += 1
        os.remove(wav)
        print(os.path.basename(out), os.path.getsize(out), "crf", crf)

def picture(f):
    from PIL import Image, ImageFilter
    P = _P
    ph, i = (2, f) if f < N else (3, f - N)
    t = i / FPS
    key = "ph%d" % ph
    im = Image.open(os.path.join(RAW, "%04d.png" % f)).convert("RGB").resize((P.W, P.PH), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 60, 2))
    a = P.glow(im) * P.VIG * P.smooth(-.05, .12, t)
    cv = Image.new("RGBA", (P.W, P.H), (0, 0, 0, 255))
    cv.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (0, P.TOPY))
    at, line = SPEAK[key]
    ln = len(voice_cache(key)) / SR
    P.text(cv, line, P.H - P.TOPY + 28, 32, P.window(t, at - .1, min(5.5, at + max(ln + .4, 1.9)), .15, .25), "DejaVuSerif.ttf", (255, 196, 224))
    k = P.smooth(4.2, 4.5, t); s = 1 + .3 * (1 - k)
    title, col, halo = ("PHASE 2 · ANGRY", (255, 236, 242), (232, 30, 100)) if ph == 2 else ("PHASE 3 · FURIOUS", (255, 232, 222), (240, 30, 20))
    P.text(cv, title, P.TOPY + P.PH - 96, int(56 * s), k, track=8, fill=col, glowc=halo)
    cv.convert("RGB").save(os.path.join(FIN, "p%d_%04d.jpg" % (ph, i)), quality=95)

_VC = {}
def voice_cache(key):
    if key not in _VC: _VC[key] = voice(key)
    return _VC[key]

def sound2(P, path):
    m = P.Mix(N / FPS); note = P.note
    m.thud(.02, 1.8, 42, 1.4); m.whoosh(.02, .7, .3, 200, 4000)
    m.strings(.02, 2.0, [38, 41, 44, 50], 1.8, .05, .4, 9)
    for i, at in enumerate((.1, .24, .38, .52)):                                  # the cage rises
        d = .9; f = note(62 + i * 3) * (1 + 1.2 * (P.tt(d) / d) ** 2)
        m.put(at, P.sine(f, d) * P.env(d, .05, .3), .06, -.6 + .4 * i, .6)
        m.bell(at + .85, note(74 + i * 3), 1.0, 1.4, -.6 + .4 * i)
    for k in range(18): m.whoosh(.3 + k * .11, .3, .09, 1500, 8000, (-1) ** k * .6)    # the cape unfurls
    for k in range(22):                                                           # an angry pulse
        at = .2 + k * .24
        m.thud(at, .55 if k % 4 == 0 else .25, 55, .35)
        m.pluck(at + .12, 38 + (0, 0, 1, 0)[k % 4], 1.5, (-1) ** k * .3, .5)
    m.strings(1.5, 2.0, [50, 51, 57], 1.0, .3, .4, 6)
    d = .45; m.put(3.05, P.noise(d, 600, 9000) * ((P.tt(d) / d) ** 3).astype(np.float32), .3, 0, .3)
    m.thud(3.52, 2.0, 36, 1.6); m.sparkle(3.52, 50, 1.0)
    m.strings(3.52, 1.9, [38, 45, 50, 53, 57, 62], 2.2, .03, .6, 10)
    for k, n in enumerate((74, 77, 81)): m.bell(4.22 + k * .09, note(n), 1.3, 1.3, -.3 + .3 * k)
    m.thud(4.22, 1.2, 48, 1.0)
    m.finish(path, voice_cache("ph2"), SPEAK["ph2"][0])

def sound3(P, path):
    m = P.Mix(N / FPS); note = P.note; rng = np.random.default_rng(5)
    m.thud(.1, 1.6, 40, 1.2)
    m.put(.12, P.noise(1.1, 2500, 14000) * P.env(1.1, .002, .2, 3.5), .5, 0, .4)    # glass
    for _ in range(170):
        o = rng.gamma(1.4, .2); m.bell(.12 + o, rng.uniform(2000, 7500), rng.uniform(.25, .8) * math.exp(-o * 1.3), .35, rng.uniform(-1, 1))
    m.put(.3, P.noise(5.0, 25, 140) * P.env(5.0, .6, .6), .4, 0, .2)                # the floor heaves
    m.strings(.1, 3.4, [37, 43, 49, 50], 1.7, .2, .3, 10)
    d = 2.2; m.put(.6, P.sine(90 * (1 + 3 * (P.tt(d) / d) ** 2), d) * ((P.tt(d) / d) ** 1.4).astype(np.float32) * P.env(d, .01, .1), .11, 0, .5)
    for k in range(13): m.thud(.35 + k * .25, .42, 62 - k, .3, (-1) ** k * .4)
    d = .55; m.put(SLAM - .55, P.noise(d, 400, 9000) * ((P.tt(d) / d) ** 3).astype(np.float32), .4, 0, .3)
    m.thud(SLAM, 2.6, 30, 1.9); m.thud(SLAM + .02, 1.4, 70, .6)
    m.put(SLAM, P.noise(1.5, 200, 9000) * P.env(1.5, .002, .4, 3), .4, 0, .5)
    m.strings(SLAM, 1.9, [26, 38, 44, 50, 53, 56], 2.4, .02, .6, 12)
    for k, n in enumerate((73, 76, 80)): m.bell(4.3 + k * .09, note(n), 1.3, 1.2, -.3 + .3 * k)
    m.thud(4.3, 1.2, 46, 1.0)
    m.finish(path, voice_cache("ph3"), SPEAK["ph3"][0])

if __name__ == "__main__":
    mode = sys.argv[1]
    if mode == "post": post_all()
    else:
        os.makedirs(RAW, exist_ok=True)
        G = build()
        if mode == "stills":
            import time
            for f in map(int, sys.argv[2:]):
                t0 = time.time(); render(G, f, os.path.join(HERE, "still_%04d.png" % f)); print("TIME", f, round(time.time() - t0, 1), flush=True)
        else:
            step, off = int(sys.argv[2]), int(sys.argv[3])
            for f in range(off, 2 * N, step):
                out = os.path.join(RAW, "%04d.png" % f)
                if not os.path.exists(out):
                    render(G, f, out + ".tmp.png"); os.replace(out + ".tmp.png", out)
