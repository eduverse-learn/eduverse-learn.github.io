"""The Deadline King's two phase films, on the same set and creature as film.py.
   FILM_WORK=<folder> python phases.py stills p2 0 40 ...  |  render  |  post   (writes assets/cutscenes/chronos-p2.mp4 and -p3.mp4)"""
import math, os, random, sys, subprocess, time, wave
import film as F
from film import smooth, lerp, vl, clamp
import bpy, bmesh
from mathutils import Vector, Matrix

FPS = 24
LEN = {"p2": 5.6, "p3": 6.0}
VOICE = {"p2": (2.45, "chronos_ph2", 1.0, 3.2), "p3": (1.55, "chronos_ph3", 1.0, 4.3)}   # film second, file, from, to
CLOSE = {"p2": (2.4, 4.55), "p3": (2.75, 4.55)}

def talk(k, t):
    import array
    at, name, a, b = VOICE[k]
    if not at <= t < at + b - a: return 0.0
    with wave.open(os.path.join(F.HERE, "..", "voices", name + ".wav")) as w:
        w.setpos(int((a + t - at) * w.getframerate())); x = array.array("h", w.readframes(w.getframerate() // FPS))
    return clamp(sum(abs(v) for v in x) / max(1, len(x)) / 4500)

# ---------------------------------------------------------------- what only these films need
def show(o, on):
    o.hide_render = not on
    for c in o.children: show(c, on)

def build():
    g = {}
    g["ring"] = []
    r = random.Random(21)
    lit = []
    for m in F.NOTES:
        c = m.copy(); c.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = .75; lit.append(F.plane(1.0, 1.0, c))
    for i in range(84):
        o = F.obj(lit[i % 5])
        side = -1 if i % 2 else 1
        g["ring"].append((o, Vector((side * r.uniform(7, 15), 9.1, r.uniform(1.5, 12))), r.random(), r.random()))
    g["legs"] = []
    for s in (-1, 1):
        e = F.empty(F.king, (s * 1.1, -.3, 0))
        leg = F.obj(F.box(.85, .85, 1.0, F.ROY2, .2), e); band = F.obj(F.box(1.0, 1.0, .18, F.GOLD, .06), e)
        boot = F.obj(F.box(1.2, 1.7, .5, F.GOLD2, .2), e, (0, -.35, .25))
        g["legs"].append((e, leg, band, boot))
    # the giant clock, hands at midnight
    ck = F.empty()
    face = F.mat("clockface", F.hexc(0xf6e8c4), .6, emit=F.hexc(0xffd9a0), estr=.12)
    F.obj(F.cone(5.3, 5.3, .3, face, 64), ck, (0, 0, 0), (math.pi / 2, 0, 0))
    F.obj(F.torus(5.4, .35, F.GOLD, 80, 10), ck, (0, -.2, 0), (math.pi / 2, 0, 0))
    for i in range(60):
        a = i * math.tau / 60; big = i % 5 == 0
        F.obj(F.box(.3 if big else .1, .08, .9 if big else .35, F.DARK, .02), ck, (math.sin(a) * 4.55, -.2, math.cos(a) * 4.55), (0, a, 0))
    g["hands"] = []
    for w, ln, y in ((.5, 3.0, -.3), (.28, 4.3, -.38)):
        e = F.empty(ck, (0, y, 0)); F.obj(F.box(w, .1, ln, F.RED, .05), e, (0, 0, ln / 2 - .4)); g["hands"].append(e)
    g["clock"] = ck
    # blades of light shaped like clock hands
    bm = F.mat("blade", F.hexc(0xffe0a0), .4, emit=F.hexc(0xffa838), estr=4.5)
    g["blades"] = []
    for i in range(12):
        e = F.empty()
        ln = 5.2 if i % 2 == 0 else 3.8
        F.obj(F.box(.16, .05, ln, bm, .02), e, (0, 0, 1.7 + ln / 2))
        F.obj(F.cone(.34, 0, .9, bm, 4, sm=False), e, (0, 0, 1.7 + ln + .35), scale=(1, .2, 1))
        g["blades"].append(e)
    # the crown in two halves
    g["halves"] = []
    for s in (-1, 1):
        m = bmesh.new(); vs = []
        for i in range(17):
            a = -math.pi / 2 + math.pi * i / 16
            x, y = s * math.cos(a), math.sin(a)
            vs.append((m.verts.new((x * 1.3, y * 1.3, -.27)), m.verts.new((x * 1.15, y * 1.15, .28))))
        for a, b in zip(vs, vs[1:]): m.faces.new((a[0], b[0], b[1], a[1]))
        g["halves"].append(F.obj(F.done(m, F.GOLD, True), F.crown))
    g["parts"] = [(c, c.location.copy(), c.rotation_euler.copy()) for c in F.crown.children if c not in g["halves"]]
    g["cape"] = [c for c in F.body.children if c.type == "MESH" and c.data.materials[0] == F.RED]
    g["capes"] = [(c, c.location.copy(), c.scale.copy()) for c in g["cape"]]
    g["books"] = [(c, c.location.z) for c in F.body.children if c.type == "EMPTY" and c.location.z < 1]
    return g
G = build()

def setmat(m, color, strength=None):
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Emission Color"].default_value = (*F.hexc(color), 1)
    if strength is not None: p.inputs["Emission Strength"].default_value = strength

def set_frame(k, f):
    t = f / FPS; p3 = k == "p3"
    F.set_scene(252)                                     # the standing king after the slam; everything else is set here
    for o, r in F.PAGES: o.hide_render = True
    for o, r in F.DUST: o.hide_render = True
    say = talk(k, t)
    c0, c1 = CLOSE[k]; close = c0 <= t < c1
    roar = smooth(c0, c0 + .14, t) * (1 - smooth(c1 - .12, c1, t))
    up = 1.0 if p3 else smooth(-.15, 1.35, t)            # he leaves the throne
    lift = 2.1 * up
    F.king.location = vl((0, 3.9, .15), (0, 1.6, 1.0 + lift), up) + Vector((0, 0, math.sin(t * 2.4) * .05))
    F.body.scale = (1, 1, lerp(.76, 1.1, up)); F.body.rotation_euler = (0, 0, 0)
    for c, z in G["books"]: c.location.z = z - lift / F.body.scale.z
    for e, leg, band, boot in G["legs"]:
        h = max(.05, lift + .5)
        leg.location = (0, 0, h / 2 + .2); leg.scale = (1, 1, h); band.location = (0, 0, h * .55)
        e.location.z = -lift; show(e, up > .25)
    for c, loc, sc in G["capes"]:
        q = 1.0 + .35 * up; c.location = (loc.x * q, loc.y, loc.z); c.scale = (sc.x * q, sc.y, sc.z * (1 + .2 * up + .04 * math.sin(t * 7 + loc.x)))
    F.head.location = (0, -.35 - 1.6 * roar, 6.0); F.head.rotation_euler = (-.1 * roar, .06 * math.sin(t * 36) * roar, 0)
    for i, e in enumerate(F.EYES): e.scale = (1.1, 1, 1.25 if p3 else 1.1)
    for i, b in enumerate(F.BROWS): b.rotation_euler = (0, (1 if i == 0 else -1) * .52, 0)
    F.mouth.scale = (1 + .5 * roar, 1, 1 + 4.5 * say * (1 - roar) + (6.5 + 3.5 * say) * roar)
    F.mouth.location.z = lerp(.17, 0, roar); F.tongue.hide_render = roar < .5
    for i, a in enumerate(F.ARMS):
        s = 1 if i else -1
        a.location = (s * 2.45, -.4, 3.9 + .5 * up); a.rotation_euler = (-.2 * roar, s * (-.5 * roar - .12 * math.sin(t * 3)), 0)
    F.sceptre.rotation_euler = (0, .06, 0); F.sceptre.location = (1.45, -.75, -2.0)
    # ---- colours of the hall
    setmat(F.EYE, 0xff2a10 if p3 else 0xff6a14, 16)
    cols = dict(moon=(1, .08, .06), fill=(1, .22, .2), key=(1, .5, .38), rim=(1, .06, .05)) if p3 else dict(moon=(.8, .3, .55), fill=(.75, .42, .75), key=(1, .7, .42), rim=(1, .42, .2))
    for n, col in cols.items(): getattr(F, n).data.color = col
    pulse = 1 + (.3 * math.sin(t * 9) if p3 else 0)
    hush = smooth(c0 - .3, c0 - .15, t) * (1 - smooth(c0 - .04, c0 + .02, t))
    F.fill.data.energy = 430 * pulse * (1 - .5 * hush); F.moon.data.energy = 1100; F.key.data.energy = 3400 * (1 - .4 * hush); F.rim.data.energy = 2600 * pulse
    for f1, f2, lt, z, i in F.TORCH:
        lt.data.color = (1, .1, .04) if p3 else (1, .4, .1); lt.data.energy = 420 * pulse
        big = 1.35 + .15 * math.sin(t * 19 + i * 2); f1.scale = (big, big, big * (1.2 if p3 else 1)); f2.scale = (big,) * 3; f1.hide_render = f2.hide_render = False
    setmat(F.FLAME, 0xff1a08 if p3 else 0xff7a10); setmat(F.FLAME2, 0xff7040 if p3 else 0xffd060)
    setmat(F.MOON, 0xa00814 if p3 else 0xd0560c, .8)
    F.BG.inputs["Color"].default_value = (.05, .002, .004, 1) if p3 else (.035, .006, .04, 1)
    F.hgl.data.energy = 160
    # ---- the hourglass turns over
    flip = 1.0 if p3 else smooth(1.55, 2.25, t)
    F.hg.rotation_euler = (0, math.pi * (1 - flip), 0); F.hg.location = F.HG + Vector((0, 0, .8 * math.sin(math.pi * flip)))
    turning = flip < .97
    F.sand_top.hide_render = turning; F.stream.hide_render = turning
    for gr in F.GRAINS: gr.hide_render = True
    F.sand_bot.location = (0, 0, 3.52 if turning else -3.52); F.sand_bot.rotation_euler = (math.pi if turning else 0, 0, 0); F.sand_bot.scale = (1, 1, 1.2 if turning else .5)
    F.stream.location = (0, 0, -1.3); F.stream.scale = (1, 1, 2.6)
    # ---- a ring of sticky notes round him
    for i, (o, wall, a0, b0) in enumerate(G["ring"]):
        o.hide_render = p3
        if p3: continue
        go = smooth(1.3 + a0 * .8, 2.2 + a0 * .8, t)
        hi = i % 2
        a = i / 42 * math.tau + (1 if hi else -1) * t * 2.1
        rad = 5.6 + .5 * b0
        pos = Vector((math.cos(a) * rad, 2.0 + math.sin(a) * rad * .55, (7.4 if hi else 4.6) + math.sin(a) * (3.6 if hi else 2.4) + b0 * .4))
        o.location = wall.lerp(pos, go); o.rotation_euler = (math.sin(t * 5 + i) * .25, math.sin(t * 4 + i * 2) * .3, (a + math.pi / 2) * go * .35)
        o.scale = (1.05, 1.05, 1.05); o.hide_render = close and o.location.y < 3.2
    # ---- the clock drops
    drop = smooth(.2, 1.0, t)
    G["clock"].location = (0, 5.9, lerp(24, 9.6, drop * drop) + (math.sin((t - 1.0) * 24) * .35 * max(0, 1 - (t - 1.0) / .5) if t > 1.0 else 0))
    show(G["clock"], p3)
    G["hands"][0].rotation_euler = (0, -.5 * (1 - smooth(1.0, 1.6, t)), 0); G["hands"][1].rotation_euler = (0, -math.tau * 2 * (1 - smooth(.2, 1.6, t)), 0)
    bpy.context.view_layer.update()
    hp = F.head.matrix_world.translation.copy()
    # ---- the crown splits and the hands of light fan out
    split = smooth(1.5, 2.1, t) if p3 else 0.0
    F.crown.matrix_world = F.head.matrix_world @ Matrix.Translation((0, .15, 2.2 + .25 * split))
    for h, s in zip(G["halves"], (-1, 1)):
        h.hide_render = not p3; h.location = (s * .95 * split, 0, 0); h.rotation_euler = (0, s * .42 * split, 0)
    for c, loc, rot in G["parts"]:
        flat = abs(loc.x) < .01 and abs(loc.y) < .01            # the whole rings of the unbroken crown
        s = 1 if loc.x > .02 else (-1 if loc.x < -.02 else 0)
        c.hide_render = p3 and flat
        c.location = loc + Vector((s * .95 * split, 0, -abs(loc.x) * .42 * split)) if p3 else loc
        c.rotation_euler = (rot.x, rot.y + (s * .42 * split if p3 else 0), rot.z)
    for i, e in enumerate(G["blades"]):
        g = smooth(1.6 + i * .035, 2.2 + i * .035, t) if p3 else 0
        e.location = hp + Vector((0, 1.3, 1.4)); e.rotation_euler = (0, i * math.tau / 12 + (t - 1.6) * .5, 0); e.scale = (g, 1, g)
        show(e, g > .02)
    # ---- shockwaves
    hits = [1.0, c0 + .1] if p3 else [1.35, c0 + .1, 4.55]
    F.ring.hide_render = True; F.ring2.hide_render = True
    for h in hits:
        s = t - h
        if 0 <= s < .7:
            F.ring2.hide_render = False; F.ring2.location = (0, hp.y + 2.4, hp.z + .3); F.ring2.scale = (1 + s * 15,) * 3
    # ---- camera
    sh = lambda a, amp, ln: amp * max(0, 1 - (t - a) / ln) if t >= a else 0
    shake = sum(sh(h, .3 if h == c0 + .1 else .2, .7) for h in hits)
    if close:
        q = smooth(c0, c1, t)
        F.look(hp + vl((.6, -14.6, -.9), (-.2, -12.8, -1.1), smooth(c0, c0 + .5, t)), hp + Vector((0, 0, 1.45)), 42, None, shake + .04 * say, t, lerp(.08, -.03, q))
    elif not p3:
        if t < 1.5:    q = smooth(0, 1.5, t); F.look(vl((-6.0, -17, 1.0), (-3.4, -21, .9), q), vl((0, 3, 5.4), (0, 2, 7.9), q), 30, None, shake, t)
        elif t < c0:   q = smooth(1.5, c0, t); F.look(vl((-1.0, -29, 5.5), (-2.0, -26, 5.0), q), (-1.2, 2, 6.6), 32, None, shake, t)
        else:          q = smooth(c1, LEN[k], t); F.look(vl((0, -26, 2.4), (0, -30, 3.0), q), (0, 2, 7.0), 33, None, shake, t)
    else:
        if t < 1.5:    q = smooth(0, 1.5, t); F.look(vl((3.0, -27, 1.6), (1.5, -25, 2.2), q), (0, 3, 8.4), 31, None, shake, t)
        elif t < c0:   q = smooth(1.5, c0, t); F.look(vl((-1.5, -21, 6.0), (-.5, -19, 6.6), q), hp + Vector((0, 0, 1.8)), 40, None, shake, t, .05 * (1 - q))
        else:          q = smooth(c1, LEN[k], t); F.look(vl((0, -26, 2.0), (0, -30, 2.8), q), (0, 2, 8.3), 31, None, shake, t)

# ---------------------------------------------------------------- finishing
def finish():
    import post as P
    import numpy as np
    from PIL import Image, ImageFilter
    words = {"p2": ("“How DARE you start early!”", "PHASE 2 · ANGRY", (255, 150, 40)), "p3": ("“Midnight! Your time is mine!”", "PHASE 3 · FURIOUS", (255, 40, 20))}
    SR = P.SR
    for k, (line, title, glowc) in words.items():
        fin = os.path.join(F.WORK, k + "-fin"); os.makedirs(fin, exist_ok=True)
        n = int(round(LEN[k] * FPS)); dur = n / FPS
        at, name, a, b = VOICE[k]
        for i in range(n):
            t = i / FPS
            im = Image.open(os.path.join(F.WORK, k, "%04d.png" % i)).convert("RGB").resize((P.W, P.PH), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 60, 2))
            x = P.glow(im) * P.VIG * (.25 + .75 * smooth(0, .15, t)) * (1 - smooth(dur - .2, dur, t))
            cv = Image.new("RGBA", (P.W, P.H), (0, 0, 0, 255))
            cv.paste(Image.fromarray(np.clip(x, 0, 255).astype(np.uint8)), (0, P.TOPY))
            P.text(cv, line, P.H - P.TOPY + 30, 28, P.window(t, at - .05, at + b - a + .25), "DejaVuSerif.ttf", (255, 220, 140))
            st = CLOSE[k][1]
            al = P.window(t, st, dur, .12, .1); s = 1 + .25 * (1 - smooth(st, st + .25, t))
            P.text(cv, title, P.TOPY + P.PH - 108, int(58 * s), al, track=10, fill=(255, 240, 205), glowc=glowc)
            cv.convert("RGB").save(os.path.join(fin, "%04d.jpg" % i), quality=94)
        # sound
        P.dry[:] = 0; P.wet[:] = 0
        c0 = CLOSE[k][0]; put, noise, env, sine, tt = P.put, P.noise, P.env, P.sine, P.tt
        def roar(x):
            d = 1.0; t = tt(d); f = (92 if k == "p3" else 115) * (1 - .15 * t); ph = 2 * np.pi * np.cumsum(f) / SR
            y = sum(np.sin(ph * h) / h ** .8 for h in range(1, 18)).astype(np.float32) * (1 + .5 * np.sin(2 * np.pi * 34 * t)).astype(np.float32)
            put(x, np.tanh(y + 1.6 * noise(d, 200, 2500)) * env(d, .03, .3), .35, 0, .45)
        for i in range(int(c0 / .2)): P.tick(i * .2, .6, i % 2 == 0, .4 if i % 2 else -.4)
        P.boom(c0 + .1, 1.4, 36, 2.0); P.clank(c0 + .1, 1.6, 560); P.whoosh(c0 - .2, .35, .7, 300, 6000); roar(c0 + .05)
        for f, pan in ((146.8, -.3), (220, .3), (311.1 if k == "p3" else 293.7, 0)): P.brass(CLOSE[k][1], f, dur - CLOSE[k][1], 1.6, pan)
        P.boom(CLOSE[k][1], 1.1, 45, 1.4)
        if k == "p2":
            P.pad(0, c0, [73.4, 110, 146.8, 174.6], 1.8, .15, .2, 6)
            for i, f in enumerate((146.8, 174.6, 220, 261.6, 293.7)): P.brass(i * .27, f, .34, 1.4)
            P.boom(1.35, 1.2, 40, 1.8); P.whoosh(1.55, .7, .6, 150, 1800, -.5); P.boom(2.25, .7, 55, 1.0, -.4)
            for i in range(60): put(1.3 + i * .025, noise(.08, 900, 7000, .5) * np.sin(np.pi * tt(.08) / .08).astype(np.float32) ** 2, .16, math.sin(i * 1.7), .35)
        else:
            P.pad(0, c0, [65.4, 69.3, 130.8], 2.0, .1, .2, 7)
            P.whoosh(.2, .8, .8, 100, 2500); P.boom(1.0, 1.5, 30, 2.6); P.clank(1.0, 2.4, 300); P.clank(1.02, 1.6, 455)
            for i in range(4): P.bell(1.15 + i * .42, 220, 2.6, 2.0, -.2 + i * .13)      # midnight strikes
            P.crackle(1.5, .6, 1.5, 100)
            for i in range(12): P.bell(1.6 + i * .04, 660 * 2 ** (i / 12), .6, .7, math.sin(i))
        N = int(dur * SR); out = P.dry[:N].copy()
        for ch in range(2):
            ir = noise(2.4, 120, 6000) * np.exp(-tt(2.4) * 2.6).astype(np.float32); ir[: int(.018 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum())
            size = 1 << int(np.ceil(np.log2(len(P.wet) + len(ir))))
            out[:, ch] += np.fft.irfft(np.fft.rfft(P.wet[:, ch], size) * np.fft.rfft(ir, size), size)[:N].astype(np.float32) * .55
        out = np.tanh(out * 1.15); out /= np.abs(out).max() / .9
        with wave.open(os.path.join(F.HERE, "..", "voices", name + ".wav")) as w:
            rate = w.getframerate(); w.setpos(int(a * rate)); v = np.frombuffer(w.readframes(int((b - a) * rate)), np.int16).astype(np.float32) / 32768
        v = np.interp(np.arange(int(len(v) * SR / rate)) * rate / SR, np.arange(len(v)), v).astype(np.float32); v *= .95 / np.abs(v).max()
        vox = np.zeros(N, np.float32); j = int(at * SR); v = v[: N - j]; vox[j:j + len(v)] = v
        m = int(.22 * SR); duck = np.minimum(1, np.convolve((np.abs(vox) > .015).astype(np.float32), np.ones(m, np.float32) / m, "same") * 4)
        out = np.clip(out * (1 - .62 * duck)[:, None] + vox[:, None], -.97, .97)
        m = int(.25 * SR); out[-m:] *= np.linspace(1, 0, m, dtype=np.float32)[:, None]
        wav = os.path.join(F.WORK, k + ".wav")
        with wave.open(wav, "wb") as w:
            w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes())
        subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", os.path.join(fin, "%04d.jpg"), "-i", wav, "-shortest",
                               "-c:v", "libx264", "-preset", "slow", "-crf", "25", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart",
                               os.path.join(P.OUT, "chronos-%s.mp4" % k)])
        print("ok", k)

def render(k, f, path, pct=100):
    set_frame(k, f); F.C.samples = 8; F.S.render.resolution_percentage = pct; F.S.render.filepath = path
    bpy.ops.render.render(write_still=True)

if __name__ == "__main__":
    mode = sys.argv[1]
    if mode == "stills":
        for f in map(int, sys.argv[3:]): render(sys.argv[2], f, os.path.join(F.WORK, "still_%s_%04d.png" % (sys.argv[2], f)), 60); print("still", f, flush=True)
    elif mode == "render":
        for k in ("p2", "p3"):
            os.makedirs(os.path.join(F.WORK, k), exist_ok=True)
            for f in range(int(round(LEN[k] * FPS))):
                p = os.path.join(F.WORK, k, "%04d.png" % f)
                if not os.path.exists(p): render(k, f, p + ".tmp.png"); os.replace(p + ".tmp.png", p); print("done", k, f, flush=True)
    else: finish()
