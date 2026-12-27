"""Finishing: glow, sleepy eyelids, movie bars, captions, titles, and a soundtrack made from scratch.
   python post.py [in|out|both]      voices: put mole_intro1.wav and mole_fall.wav in ../voices/ first."""
import os, sys, math, wave, subprocess, shutil
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "raw"); FIN = os.path.join(HERE, "fin")
DEST = os.path.join(HERE, "..", "..", "..", "assets", "cutscenes")
VOICES = os.path.join(HERE, "..", "voices")
FPS = 24
LAST = {"in": 264, "out": 216}
HOLD = {"in": 0, "out": 0}
FONT = "/usr/share/fonts/truetype/dejavu/"
W, H = 1280, 720
PH = 536
TOPY = (H - PH) // 2
SR = 44100
INTRO, FALL = "“Shhh… five more minutes won't hurt…”", "“Just… five… more…”"
VOICE = {"in": ("mole_intro1.wav", 4.75), "out": ("mole_fall.wav", 4.42)}

def font(n, s): return ImageFont.truetype(FONT + n, s)
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def smooth(a, b, x):
    u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u)
def window(t, a, b, fi=.25, fo=.3): return smooth(a, a + fi, t) * (1 - smooth(b - fo, b, t))

def voice(part):
    """The spoken line, as mono samples (or None if it has not arrived)."""
    p = os.path.join(VOICES, VOICE[part][0])
    if not os.path.exists(p): return None
    raw = subprocess.check_output(["ffmpeg", "-loglevel", "error", "-i", p, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"])
    x = np.frombuffer(raw, np.float32).copy()
    loud = np.where(np.abs(x) > .02 * np.abs(x).max())[0]
    x = x[max(0, loud[0] - 800): loud[-1] + 4000]
    return x / (np.abs(x).max() + 1e-9)

# ---------------------------------------------------------------- picture
yy, xx = np.mgrid[0:PH, 0:W]
VIG = (1 - 0.36 * np.clip((((xx - W / 2) / (W * .62)) ** 2 + ((yy - PH / 2) / (PH * .72)) ** 2), 0, 1) ** 1.4).astype(np.float32)[..., None]
XN = ((xx - W / 2) / (W / 2)).astype(np.float32)

def glow(im, thresh, amount):
    a = np.asarray(im, np.float32)
    hot = np.clip((a.max(axis=2) - thresh) / (255 - thresh), 0, 1)[..., None] * a
    small = Image.fromarray(hot.astype(np.uint8)).resize((W // 4, PH // 4), Image.BILINEAR)
    g1 = np.asarray(small.filter(ImageFilter.GaussianBlur(3)).resize((W, PH), Image.BILINEAR), np.float32)
    g2 = np.asarray(small.filter(ImageFilter.GaussianBlur(14)).resize((W, PH), Image.BILINEAR), np.float32)
    add = (g1 * .34 + g2 * .5) * amount
    return 255 - (255 - a) * (255 - np.clip(add, 0, 255)) / 255

# the shockwaves of the big moments: when, where in the picture, how hard
WAVES = {"in": ((9.06, .5, .6, 1.0), (9.34, .5, .6, .55)), "out": ((1.56, .47, .52, .9), (2.12, .5, .5, .6))}
def shock(im, t, part):
    """A ring of bent air rushing outwards, and a short smear of the edges. The middle stays sharp."""
    for t0, cx, cy, power in WAVES[part]:
        u = t - t0
        if not 0 <= u < .6: continue
        dx, dy = xx - cx * W, yy - cy * PH; r = np.sqrt(dx * dx + dy * dy) + 1e-3
        if u < .3:                                        # smear, only far from the face
            amt = power * (1 - u / .3)
            blur = np.asarray(im, np.float32)
            for z in (1.025, 1.05, 1.075):
                k = 1 + (z - 1) * amt * 1.3; w, h = W / k, PH / k; x0, y0 = cx * (W - w), cy * (PH - h)
                blur = blur + np.asarray(im.resize((W, PH), Image.BILINEAR, box=(x0, y0, x0 + w, y0 + h)), np.float32)
            edge = np.clip((r - 250) / 230, 0, 1)[..., None]
            im = Image.fromarray((np.asarray(im, np.float32) * (1 - edge) + blur / 4 * edge).astype(np.uint8))
        a = np.asarray(im)
        front = 190 + 1350 * u ** .85; band = np.exp(-((r - front) / 34.0) ** 2)
        push = band * 34 * power * math.exp(-u * 3.2)
        sx = np.clip(xx - dx / r * push, 0, W - 1).astype(np.int32); sy = np.clip(yy - dy / r * push, 0, PH - 1).astype(np.int32)
        out = a[sy, sx].astype(np.float32)
        lit = (band ** 2 * .5 * power * math.exp(-u * 4.5))[..., None]
        out = out + (np.array([222, 200, 255], np.float32) - out) * lit
        im = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))
    return im

def lids(t):
    """How far the screen's sleepy eyelids are shut (entrance only)."""
    return float(np.interp(t, [0, 3.95, 4.24, 4.4, 4.64, 4.97, 5.15, 5.27, 5.55], [0, 0, .55, .34, 1, 1, .45, .6, 0]))

def eyelids(a, e):
    bulge = .26 * (1 - e)
    top = (-.04 + .64 * e) * PH - XN ** 2 * bulge * PH
    bot = PH - (-.04 + .50 * e) * PH + XN ** 2 * bulge * PH
    open_ = np.clip((yy - top) / 26, 0, 1) * np.clip((bot - yy) / 26, 0, 1)
    rim = np.exp(-((yy - top) / 12.0) ** 2) + np.exp(-((yy - bot) / 12.0) ** 2)
    shade = (.35 + .65 * np.clip(np.minimum(yy - top, bot - yy) / 130, 0, 1)) ** e
    out = a * (open_ * shade)[..., None].astype(np.float32)
    if e < .98: out += (rim * (1 - e) * min(1, e * 5) * .55)[..., None] * np.array([120, 84, 190], np.float32)
    return out

def text(layer, s, y, size, alpha, name="DejaVuSans-Bold.ttf", fill=(255, 255, 255), track=0, glowc=None, halo=2.2):
    if alpha <= 0.01: return
    f = font(name, size)
    widths = [f.getlength(c) + track for c in s]; total = sum(widths) - track
    t = Image.new("RGBA", layer.size, (0, 0, 0, 0)); d = ImageDraw.Draw(t)
    x = (W - total) / 2
    for c, w in zip(s, widths):
        d.text((x, y), c, font=f, fill=(*fill, int(255 * alpha))); x += w
    if glowc:
        h = Image.new("RGBA", layer.size, (*glowc, 0)); h.putalpha(t.getchannel("A").filter(ImageFilter.GaussianBlur(9)).point(lambda v: min(255, int(v * halo))))
        layer.alpha_composite(h)
    layer.alpha_composite(t)

def raw(part, f):
    p = os.path.join(RAW, "%s_%04d.png" % (part, f))
    if not os.path.exists(p):
        if part == "in" and 4.6 <= f / FPS <= 4.98: return Image.new("RGB", (1024, 428))
        raise SystemExit("missing frame " + p)
    return Image.open(p).convert("RGB")

def picture(job):
    part, i, vlen = job
    t = i / FPS; last = LAST[part]
    im = raw(part, min(i, last - 1))
    zoom = 1 + max(0, i - last + 1) / max(1, HOLD[part]) * .022
    if zoom > 1:
        w, h = im.size; dw, dh = w * (1 - 1 / zoom) / 2, h * (1 - 1 / zoom) / 2
        im = im.resize((W, PH), Image.LANCZOS, box=(dw, dh, w - dw, h - dh))
    else:
        im = im.resize((W, PH), Image.LANCZOS)
    im = im.filter(ImageFilter.UnsharpMask(1.2, 55, 2))
    im = shock(im, t, part)
    e = lids(t) if part == "in" else 0.0
    if e > .02: im = im.filter(ImageFilter.GaussianBlur(e * 5))
    dawn = smooth(2.8, 4.2, t) if part == "out" else 0.0
    a = glow(im, 178 + 60 * dawn, 1 - .65 * dawn)
    if dawn:                                              # keep the morning rich rather than washed out
        grey = a.mean(axis=2, keepdims=True)
        a = grey + (a - grey) * (1 + .18 * dawn)
        a = np.clip((a - 150) * (1 + .14 * dawn) + 150 - 6 * dawn, 0, 255)
    a = a * VIG
    white, tint = 0.0, np.array([255, 240, 210], np.float32)
    flashes = ((3.7, .16, 8),) if part == "in" else ((1.55, .08, 9),)
    for when, amt, fall in flashes:
        if t >= when: white = max(white, amt * math.exp(-(t - when) * fall))
    a = a + (tint - a) * white
    if e > 0: a = eyelids(a, e)
    a = a * smooth(0, .5, t)
    cv = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    cv.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (0, TOPY))
    cap, it = H - TOPY + 28, "DejaVuSerif.ttf"
    end = (last + HOLD[part]) / FPS
    if part == "in":
        text(cv, "ENTRANCE", 32, 19, .6 * window(t, .3, 10.0), track=9, fill=(201, 162, 255))
        text(cv, "Just one more page…", cap, 28, window(t, .5, 2.3), it, (222, 210, 245))
        text(cv, "Midnight came… and went.", cap, 28, window(t, 2.6, 4.35), it, (222, 210, 245))
        text(cv, INTRO, cap, 28, window(t, VOICE["in"][1] - .1, min(end - .05, VOICE["in"][1] + max(2.6, vlen) + .5)), it, (206, 176, 255))
        k = window(t, 9.95, 30, .15)
        s = 1 + .25 * (1 - smooth(9.95, 10.22, t))
        text(cv, "THE SNOOZE SLOTH", TOPY + PH - 112, int(60 * s), k, track=9, glowc=(96, 40, 180), halo=3.0)
        text(cv, "THE BOSS OF TIRED ALL-NIGHTERS", TOPY + PH - 37, 17, k, track=6, fill=(236, 224, 255), glowc=(40, 14, 90), halo=4.0)
    else:
        text(cv, "DEFEAT", 32, 19, .6 * window(t, .2, 7.6), track=9, fill=(255, 214, 130))
        text(cv, "Time's up, sleepyhead.", cap, 28, window(t, 1.6, 3.2), it, (255, 228, 170))
        text(cv, FALL, cap, 28, window(t, VOICE["out"][1] - .1, VOICE["out"][1] + max(1.9, vlen) + .35), it, (206, 176, 255))
        k = smooth(7.8, 8.12, t)
        text(cv, "BOSS DEFEATED", TOPY + PH - 112, int(60 * (1 + .2 * (1 - k))), k, track=10, fill=(255, 244, 205), glowc=(90, 36, 130), halo=3.6)
        text(cv, "A GOOD NIGHT'S SLEEP BEATS THE ALL-NIGHTER", TOPY + PH - 37, 17, k, track=5, fill=(255, 255, 255), glowc=(74, 28, 110), halo=5.0)
    cv.convert("RGB").save(os.path.join(FIN, part, "%04d.jpg" % i), quality=94)

# ---------------------------------------------------------------- sound
def tt(d): return np.arange(int(d * SR)) / SR

class Mix:
    def __init__(self, dur, seed):
        self.dur = dur; self.N = int(SR * (dur + .5)); self.rng = np.random.default_rng(seed)
        self.dry = np.zeros((self.N, 2), np.float32); self.wet = np.zeros((self.N, 2), np.float32)
    def put(self, at, x, gain=1.0, pan=0.0, rev=0.25):
        i = int(at * SR)
        if i >= self.N: return
        x = x[: self.N - i]
        st = np.stack([x * math.cos((pan + 1) * math.pi / 4), x * math.sin((pan + 1) * math.pi / 4)], 1).astype(np.float32) * gain * 1.41
        self.dry[i:i + len(x)] += st; self.wet[i:i + len(x)] += st * rev
    def noise(self, d, lo=20, hi=12000, soft=0.15):
        n = int(d * SR); X = np.fft.rfft(self.rng.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR)
        X *= 1 / (1 + np.exp(np.clip(-(f - lo) / (lo * soft + 1), -50, 50))) / (1 + np.exp(np.clip((f - hi) / (hi * soft + 1), -50, 50)))
        y = np.fft.irfft(X, n); return (y / (np.abs(y).max() + 1e-9)).astype(np.float32)

def env(d, a=.01, r=None, curve=None):
    t = tt(d); e = np.minimum(1, t / max(a, 1e-4))
    if curve: e *= np.exp(-t * curve)
    if r: e *= np.clip((d - t) / r, 0, 1)
    return e.astype(np.float32)
def sine(f, d):
    t = tt(d); ph = 2 * np.pi * np.cumsum(np.broadcast_to(f, t.shape)) / SR; return np.sin(ph).astype(np.float32)
def hz(n): return 440 * 2 ** ((n - 69) / 12)

def musicbox(m, at, note, g=1.0, pan=0.0, d=1.8):
    f = hz(note)
    x = sine(f, d) + .35 * sine(f * 3.0, d) * env(d, .001, None, 7) + .18 * sine(f * 5.4, d) * env(d, .001, None, 14) + .25 * sine(f * 1.003, d)
    m.put(at, x * env(d, .002, .2, 3.0), .09 * g, pan, .65)
def bell(m, at, f, g=1.0, d=2.6, pan=0):
    x = sine(f, d) + .5 * sine(f * 2.01, d) * env(d, .001, None, 2) + .3 * sine(f * 2.76, d) * env(d, .001, None, 4)
    m.put(at, x * env(d, .003, .2, 2.0), .12 * g, pan, .6)
def pad(m, at, d, notes, g=1.0, a=.8, r=1.0, bright=4):
    t = tt(d)
    for k, n in enumerate(notes):
        for det, pan in ((-.003, -.6), (.003, .6)):
            f = hz(n) * (1 + det)
            x = sum(np.sin(2 * np.pi * f * h * t + m.rng.uniform(0, 6)) / h ** 1.8 for h in range(1, bright + 1)).astype(np.float32)
            x *= 1 + .12 * np.sin(2 * np.pi * (.25 + k * .07) * t).astype(np.float32)
            m.put(at, x * env(d, a, r), .04 * g, pan, .45)
def thud(m, at, g=1.0, low=55, d=1.0):
    t = tt(d); f = low * (1 + 1.4 * np.exp(-t * 16))
    m.put(at, np.tanh(sine(f, d) * 1.6) * env(d, .004, .15, 4.5), .6 * g, 0, .2)
    m.put(at, m.noise(.3, 40, 700) * env(.3, .004, .05, 12), .35 * g, 0, .3)
def whoosh(m, at, d, g=1.0, lo=200, hi=3000, pan=0):
    e = np.sin(np.pi * np.clip(tt(d) / d, 0, 1)) ** 2
    m.put(at, m.noise(d, lo, hi, .5) * e.astype(np.float32), g, pan, .35)
def tick(m, at, high, g=1.0):
    ln = .05; x = m.noise(ln, 1800 if high else 1100, 6000) * env(ln, .001, None, 150) + .6 * sine(2100 if high else 1500, ln) * env(ln, .001, None, 120)
    m.put(at, x, .24 * g, .25 if high else -.25, .35)
def voiced(m, at, d, f0, formants, g, pan=0, breath=.12):
    """A wordless creature sound: a buzz shaped by mouth resonances that move from one vowel to another."""
    t = tt(d); u = t / d
    f = np.interp(u, np.linspace(0, 1, len(f0)), f0) * (1 + .012 * np.sin(2 * np.pi * 5.5 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    F1 = np.interp(u, [0, .45, 1], [formants[0][0], formants[1][0], formants[2][0]]); F2 = np.interp(u, [0, .45, 1], [formants[0][1], formants[1][1], formants[2][1]])
    x = np.zeros_like(t)
    for h in range(1, 22):
        amp = (np.exp(-((f * h - F1) / 130) ** 2) + .6 * np.exp(-((f * h - F2) / 190) ** 2) + .06) / h ** .6
        x += amp * np.sin(ph * h)
    x = x / (np.abs(x).max() + 1e-9) + breath * m.noise(d, 500, 3000)
    e = np.sin(np.pi * np.clip(u, 0, 1)) ** .8
    m.put(at, (x * e).astype(np.float32), g, pan, .35)
def chirp(m, at, base, g=1.0, pan=0):
    for k in range(3):
        d = .09; t = tt(d); f = base * (1 + .35 * np.sin(np.pi * t / d)) * (1 + .06 * k)
        m.put(at + k * .13, sine(f, d) * env(d, .012, .03), .06 * g, pan, .6)
def wind(m, level_t, level_v):
    t = tt(m.dur); level = np.interp(t, level_t, level_v).astype(np.float32)
    for pan, ph in ((-.7, 0), (.7, 2)):
        gust = (1 + .4 * np.sin(2 * np.pi * .29 * t + ph) * np.sin(2 * np.pi * .11 * t)).astype(np.float32)
        m.put(0, m.noise(m.dur, 140, 900, .6) * level * gust, .5, pan, .15)

def entrance(m):
    wind(m, [0, 2.3, 2.6, 4.2, 4.9, 6, m.dur], [.1, .12, .05, .02, .02, .08, .05])
    # crickets
    for k in range(9):
        at = .2 + k * .42 + m.rng.uniform(0, .1)
        for j in range(3): m.put(at + j * .045, sine(4300 + 80 * (k % 3), .03) * env(.03, .005, .01), .02, .6 if k % 2 else -.6, .3)
    # a music box lullaby, and the moon racing by
    for k, n in enumerate((76, 79, 83, 81, 79, 76, 78, 74, 76)):
        musicbox(m, .15 + k * .34, n, 1.0, -.3 + .075 * k)
    pad(m, 0, 3.0, [52, 59, 64, 67], .9, .8, .7)
    whoosh(m, .2, 2.1, .3, 250, 2200, .2)
    for k in range(9): bell(m, .5 + k * .17, hz(88 + [0, 3, 7, 10, 12, 10, 7, 12, 15][k]), .25, .8, -.8 + .2 * k)
    # the clock: tick, tock, midnight
    for k in range(7): tick(m, 2.3 + k * .2, k % 2 == 0, 1.5)
    pad(m, 2.3, 2.5, [40, 46, 52], 1.0, 1.0, .6, 5)
    bell(m, 3.7, hz(52), 2.4, 2.4); bell(m, 3.7, hz(64), 1.0, 2.0); thud(m, 3.7, .8, 48, 1.6)
    k, at = 0, 3.78
    while at < 4.55:
        tick(m, at, k % 2 == 0, .8); at += .045 + .1 * ((at - 3.78) / .8) ** 2; k += 1
    # the eyelids droop: the lullaby slows and sags
    for at, n, g in ((3.95, 76, .9), (4.2, 72, .7), (4.55, 67, .55)): musicbox(m, at, n, g)
    d = .7; m.put(4.0, sine(np.linspace(330, 110, int(d * SR)), d) * env(d, .2, .3), .07, 0, .5)
    voiced(m, 4.52, .5, [105, 85], [(350, 800), (300, 700), (260, 650)], .05, 0, .5)     # one tiny snore
    # it swings down
    d = .6; m.put(4.93, sine(1150 * np.exp(-tt(d) * 2.4) + 180, d) * env(d, .02, .2), .14, -.3, .45)
    whoosh(m, 4.92, .7, .75, 180, 2400, -.5); thud(m, 5.42, .55, 70, .6)
    for at, g, p in ((5.5, .55, .5), (6.18, .36, -.5), (6.9, .2, .3)): whoosh(m, at, .6, g, 160, 1600, p)
    for at in (5.45, 6.1):                                   # the beam creaks
        d = .4; f = 190 + 30 * np.sin(2 * np.pi * 7 * tt(d))
        x = np.sign(sine(f, d)) * (m.rng.random(int(d * SR)) > .3)
        m.put(at, (x * env(d, .05, .2)).astype(np.float32) * m.noise(d, 200, 1400), .2, .3, .4)
    pad(m, 4.95, 3.55, [45, 52, 57, 60], .8, .7, .5)
    for k, n in enumerate((69, 72, 76, 75, 72, 69)): musicbox(m, 5.6 + k * .42, n, .7, .4 - .16 * k)
    # the quiet beat: one long breath in
    d = .42; t = tt(d); m.put(8.55, m.noise(d, 700, 4200) * ((t / d) ** 2.2).astype(np.float32) * env(d, .01, .03), .2, 0, .15)
    d = .4; m.put(8.56, sine(240 + 420 * (tt(d) / d) ** 2, d) * env(d, .2, .05), .05, 0, .3)
    # THE YAWN
    voiced(m, 8.96, 1.05, [120, 215, 170, 85], [(420, 950), (780, 1180), (330, 700)], .75, 0, .35)
    voiced(m, 8.98, 1.0, [60, 108, 85, 43], [(300, 700), (520, 900), (250, 600)], .45, 0, .3)
    thud(m, 9.03, 2.0, 36, 1.9); thud(m, 9.34, .9, 46, 1.0)
    whoosh(m, 8.95, .8, .9, 120, 5000)
    for k, n in enumerate((45, 52, 57)): bell(m, 9.05, hz(n), 1.1, 1.8, -.4 + .4 * k)
    # the title
    whoosh(m, 9.6, .4, .45, 400, 7000)
    thud(m, 9.97, 1.2, 44, 1.2)
    for k, n in enumerate((64, 71, 76, 79, 83)): bell(m, 9.98 + k * .03, hz(n), 1.1, 1.4, -.5 + .25 * k)
    pad(m, 9.95, m.dur - 9.95, [40, 52, 59, 64, 67, 71], 1.4, .05, .4, 5)
    for k, n in enumerate((88, 86, 83, 79)): musicbox(m, 10.15 + k * .16, n, .9, .3 - .15 * k)

def defeat(m):
    wind(m, [0, 1.3, 1.6, 3.0, m.dur], [.07, .06, .03, .03, .04])
    # quiet: a slow snore, a slow clock, the lullaby far away
    voiced(m, .1, .75, [95, 115], [(320, 750), (380, 850), (300, 700)], .1, -.1, .6)
    d = .45; m.put(.9, m.noise(d, 900, 3500) * (np.sin(np.pi * tt(d) / d) ** 2).astype(np.float32), .05, .1, .3)
    for k in range(2): tick(m, .2 + k * .5, k % 2 == 0, .8)
    for at, n in ((.15, 76), (.6, 79)): musicbox(m, at, n, .5)
    # RING
    whoosh(m, 1.36, .3, .65, 300, 6000, -.4); thud(m, 1.54, 1.8, 46, 1.4); bell(m, 1.56, 660, 2.0, 1.0, -.3)
    thud(m, 2.12, 1.3, 52, .9)
    k, at = 0, 1.55
    while at < 3.7:
        f = 1318.5 if k % 2 else 1568
        g = 1.0 - .75 * smooth(2.9, 3.7, at)
        x = sine(f, .2) + .6 * sine(f * 2.41, .2) + .35 * sine(f * 3.93, .2)
        m.put(at, x * env(.2, .001, .03, 22), .13 * g, -.55, .3)
        at += .058; k += 1
    d = .45; t = tt(d); m.put(2.08, sine(220 + 500 * (t / d) + 90 * np.sin(2 * np.pi * 14 * t), d) * env(d, .02, .15), .13, .3, .3)     # boing
    voiced(m, 2.1, .45, [230, 330], [(600, 1200), (800, 1300), (500, 1000)], .14, .2)
    pad(m, 1.5, 1.6, [46, 52, 58], 1.2, .05, .6, 6)
    # sunrise
    pad(m, 2.75, 3.4, [48, 55, 60, 64, 67, 72], 1.35, 1.2, 1.0, 4)
    for k, n in enumerate((60, 64, 67, 72, 76, 79, 84, 88)): musicbox(m, 2.95 + k * .1, n, .9, -.7 + .2 * k)
    thud(m, 3.3, .45, 50, 1.4)
    for at, f, p in ((3.35, 3100, -.6), (3.8, 3600, .5), (4.15, 2900, .1), (5.0, 3400, -.4), (6.9, 3200, .6), (7.8, 3700, -.5)): chirp(m, at, f, 1.0, p)
    # yawn, let go, float down, curl up
    voiced(m, 4.4, 1.35, [140, 215, 185, 100], [(350, 900), (720, 1100), (320, 700)], .17, 0, .2)
    d = .85; m.put(5.55, sine(620 * np.exp(-tt(d) * 1.3) + 90, d) * env(d, .05, .3), .09, .1, .45)
    whoosh(m, 5.55, .9, .3, 200, 1800)
    thud(m, 6.42, .5, 68, .6); m.put(6.4, m.noise(.5, 200, 2200) * env(.5, .01, .2, 8), .25, 0, .4)        # poof
    pad(m, 6.0, m.dur - 6.0, [43, 55, 60, 64, 71], 1.1, .8, 1.4, 3)
    for at, n in ((6.25, 79), (6.6, 76), (6.95, 72)): musicbox(m, at, n, .9)
    for k, n in enumerate((84, 88, 91, 96)): musicbox(m, 7.0 + k * .11, n, .9, -.5 + .33 * k)
    for k, n in enumerate((72, 76, 79, 84)): bell(m, 7.82 + k * .04, hz(n), 1.0, 2.0, -.4 + .27 * k)
    for k, n in enumerate((76, 74, 72)): musicbox(m, 8.2 + k * .24, n, .8, .2)
    for at in (6.85, 8.25): voiced(m, at, .7, [92, 108], [(320, 750), (380, 850), (300, 700)], .055, -.1, .7)

def sound(part):
    dur = (LAST[part] + HOLD[part]) / FPS
    m = Mix(dur, 4 if part == "in" else 7)
    (entrance if part == "in" else defeat)(m)
    out = m.dry.copy()
    ir_n = int(1.8 * SR)
    for ch in range(2):
        ir = m.noise(1.8, 120, 5500) * np.exp(-tt(1.8) * 3.0).astype(np.float32); ir[: int(.018 * SR)] = 0
        ir /= np.sqrt((ir ** 2).sum())
        size = 1 << int(np.ceil(np.log2(m.N + ir_n)))
        out[:, ch] += np.fft.irfft(np.fft.rfft(m.wet[:, ch], size) * np.fft.rfft(ir, size), size)[: m.N].astype(np.float32) * .5
    out = out[: int(dur * SR)]
    out = np.tanh(out * 1.15)
    out /= np.abs(out).max() / .9
    ts = np.arange(len(out)) / SR
    a_, b_ = (8.45, 8.95) if part == "in" else (1.05, 1.5)
    hush = np.interp(ts, [a_ - .12, a_, b_ - .03, b_], [0, 1, 1, 0]).astype(np.float32)
    keep = np.interp(ts, [a_, a_ + .1, b_ - .45, b_], [.1, .1, .1, .55 if part == "in" else .1]).astype(np.float32)
    out *= (1 - hush * (1 - keep))[:, None]
    v = voice(part)
    if v is not None:
        at = int(VOICE[part][1] * SR); v = v[: len(out) - at]
        gate = np.zeros(len(out), np.float32); gate[max(0, at - int(.12 * SR)): at + len(v) + int(.2 * SR)] = 1
        k = int(.2 * SR); gate = np.convolve(gate, np.ones(k, np.float32) / k, "same")
        out *= (1 - (.68 if part == "in" else .58) * gate)[:, None]
        out[at: at + len(v)] += (v * .82)[:, None]
        out /= max(1.0, np.abs(out).max() / .95)
    out[-int(SR * .7):] *= np.linspace(1, 0, int(SR * .7), dtype=np.float32)[:, None]
    path = os.path.join(FIN, part + ".wav")
    with wave.open(path, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes())
    return path, (0 if v is None else len(v) / SR), v is not None

def make(part):
    shutil.rmtree(os.path.join(FIN, part), ignore_errors=True); os.makedirs(os.path.join(FIN, part), exist_ok=True)
    wav, vlen, spoke = sound(part)
    print(part, "sound ok, voice", "%.2f s" % vlen if spoke else "MISSING")
    from multiprocessing import Pool
    with Pool(4) as p: p.map(picture, [(part, i, vlen) for i in range(LAST[part] + HOLD[part])])
    os.makedirs(DEST, exist_ok=True)
    name = os.path.join(DEST, "mole-%s.mp4" % part)
    for crf in (24, 26, 28, 30):
        subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", os.path.join(FIN, part, "%04d.jpg"), "-i", wav,
                               "-c:v", "libx264", "-preset", "slower", "-crf", str(crf), "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k",
                               "-movflags", "+faststart", "-shortest", name])
        if os.path.getsize(name) < 3_900_000: break
    print(part, "video ok, crf", crf, os.path.getsize(name), "bytes")

if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) > 1 else "both"
    for part in (("in", "out") if what == "both" else (what,)): make(part)
