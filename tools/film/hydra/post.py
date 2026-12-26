"""Finishing: glow, movie bars, captions, titles, and a soundtrack made from scratch.
   python post.py [picture|sound|encode|all]      (the voices are read from ../voices if they are there)"""
import os, sys, math, wave, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "raw"); FIN = os.path.join(HERE, "fin"); os.makedirs(FIN, exist_ok=True)
OUTDIR = os.path.abspath(os.path.join(HERE, "..", "..", "..", "assets", "cutscenes"))
VOICES = os.path.join(HERE, "..", "voices")
FPS, ENT, DEF, HOLD = 24, 10.5, 8.5, 12            # HOLD: frames the last picture stays
NE, ND = int(ENT * FPS), int(DEF * FPS)
FONT = "/usr/share/fonts/truetype/dejavu/"
W, H, PH = 1280, 720, 536
TOPY = (H - PH) // 2
SR = 44100

def font(n, s): return ImageFont.truetype(FONT + n, s)
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def smooth(a, b, x):
    u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u)
def window(t, a, b, fi=.25, fo=.3): return smooth(a, a + fi, t) * (1 - smooth(b - fo, b, t))

def voice(name):
    """The boss's voice as mono float samples at SR, or None."""
    p = os.path.join(VOICES, name)
    if not os.path.exists(p): return None
    raw = subprocess.check_output(["ffmpeg", "-loglevel", "error", "-i", p, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"])
    x = np.frombuffer(raw, np.float32).copy()
    return x / (np.abs(x).max() + 1e-9)
# (from, to) seconds in the voice file, and when in the film it is heard: one word per beat of the entrance
SPEECH = {"in": ("hydra_intro1.wav", [(0, 1.85, 5.15), (2.2, 3.38, 6.95), (3.84, 4.8, 9.92)]),
          "out": ("hydra_fall.wav", [(0, 4.14, .7)])}
INTRO_AT, FALL_AT = 5.15, .7

# ---------------------------------------------------------------- picture
yy, xx = np.mgrid[0:PH, 0:W]
VIG = (1 - 0.36 * np.clip((((xx - W / 2) / (W * .62)) ** 2 + ((yy - PH / 2) / (PH * .72)) ** 2), 0, 1) ** 1.4).astype(np.float32)[..., None]

def glow(im):
    a = np.asarray(im, np.float32)
    mx = a.max(axis=2); sat = (mx - a.min(axis=2)) / (mx + 1)
    hot = (np.clip((mx - 222) / 33, 0, 1) * (.45 + .55 * sat))[..., None] * a
    small = Image.fromarray(hot.astype(np.uint8)).resize((W // 4, PH // 4), Image.BILINEAR)
    g1 = np.asarray(small.filter(ImageFilter.GaussianBlur(3)).resize((W, PH), Image.BILINEAR), np.float32)
    g2 = np.asarray(small.filter(ImageFilter.GaussianBlur(14)).resize((W, PH), Image.BILINEAR), np.float32)
    return 255 - (255 - a) * (255 - np.clip(g1 * .3 + g2 * .42, 0, 255)) / 255

def text(layer, s, x, y, size, alpha, name="DejaVuSans-Bold.ttf", fill=(255, 255, 255), track=0, halo=None):
    """x = None centres the line."""
    if alpha <= 0.01: return
    f = font(name, size)
    widths = [f.getlength(c) + track for c in s]
    if x is None: x = (W - (sum(widths) - track)) / 2
    t = Image.new("RGBA", layer.size, (0, 0, 0, 0)); d = ImageDraw.Draw(t)
    for c, w in zip(s, widths):
        d.text((x, y), c, font=f, fill=(*fill, int(255 * alpha))); x += w
    if halo:
        h = Image.new("RGBA", layer.size, (*halo, 0)); h.putalpha(t.getchannel("A").filter(ImageFilter.GaussianBlur(8)).point(lambda v: min(255, int(v * 2.4))))
        layer.alpha_composite(h)
    layer.alpha_composite(t)

def picture(job):
    part, i = job
    n = NE if part == "in" else ND
    t = i / FPS
    f = min(i, n - 1) + (0 if part == "in" else NE)
    im = Image.open(os.path.join(RAW, "%04d.png" % f)).convert("RGB")
    zoom = 1 + max(0, i - n + 1) / HOLD * .012
    if zoom > 1:
        w, h = im.size; dw, dh = w * (1 - 1 / zoom) / 2, h * (1 - 1 / zoom) / 2
        im = im.crop((dw, dh, w - dw, h - dh))
    im = im.resize((W, PH), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 60, 2))
    a = glow(im) * VIG
    if part == "in":
        white = 0.0
        for when, amt, fall, col in ((7.76, .10, 8, (255, 120, 90)),):
            if t >= when: a = a + (np.array(col, np.float32) - a) * amt * math.exp(-(t - when) * fall)
        a = a * smooth(0, .8, t)
    else:
        if t >= .4: a = a + (np.array((215, 255, 205), np.float32) - a) * .18 * math.exp(-(t - .4) * 9)
        a = a * (.25 + .75 * smooth(0, .18, t))
    if part == "out" and t > 6.6:                           # keep the lit paper on the desk readable
        k = smooth(6.6, 7.1, t)
        grey = a.mean(axis=2, keepdims=True); a = grey + (a - grey) * (1 + .18 * k)
        a = np.where(a > 150, 150 + (a - 150) * (1 - .42 * k), a)
    cv = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    cv.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (0, TOPY))
    it = "DejaVuSerif.ttf"; cap = H - TOPY + 30
    end = n / FPS + HOLD / FPS
    if part == "in":
        text(cv, "ENTRANCE", None, 34, 19, .6 * window(t, .3, end + 1), track=9, fill=(255, 206, 140))
        text(cv, "Every past paper you left for later is out here somewhere…", None, cap, 27, window(t, .6, 3.6), it, (244, 226, 196))
        text(cv, "…and it has been waiting.", None, cap, 27, window(t, 3.85, 5.1), it, (244, 226, 196))
        said = "“More papers…" + (" always…" if t >= 6.95 else "") + (" more…”" if t >= 9.92 else "")
        text(cv, said, None, cap, 29, smooth(INTRO_AT, INTRO_AT + .25, t), it, (255, 222, 140))
        k = smooth(9.62, 9.9, t); s = 1 + .14 * (1 - k)
        for j, word in enumerate(("THE SCROLL", "SERPENT")):
            text(cv, word, 66, TOPY + 176 + j * 66, int(54 * s), k, track=6, fill=(255, 244, 214), halo=(176, 60, 10))
        text(cv, "THE BOSS OF PAST PAPERS PILING UP", 70, TOPY + 322, 17, smooth(9.85, 10.15, t), track=2, fill=(255, 232, 190), halo=(60, 14, 40))
    else:
        text(cv, "DEFEAT", None, 34, 19, .6 * window(t, .2, end + 1), track=9, fill=(150, 240, 170))
        text(cv, "“One… was… enough…”", None, cap, 29, window(t, FALL_AT, 5.0), it, (255, 222, 140))
        text(cv, "One paper. Then the next one.", None, cap, 27, window(t, 5.3, 7.1), it, (214, 244, 214))
        k = smooth(7.2, 7.6, t); s = 1 + .14 * (1 - k)
        for j, word in enumerate(("BOSS", "DEFEATED")):
            text(cv, word, 74, TOPY + 180 + j * 68, int(56 * s), k, track=8, fill=(232, 255, 224), halo=(16, 130, 60))
        text(cv, "ONE PAPER AT A TIME", 78, TOPY + 334, 18, smooth(7.5, 7.9, t), track=4, fill=(244, 255, 236), halo=(30, 60, 20))
    cv.convert("RGB").save(os.path.join(FIN, "%s%04d.jpg" % (part, i)), quality=95)

# ---------------------------------------------------------------- sound
class Mix:
    def __init__(self, dur, seed):
        self.dur = dur; self.N = int(SR * (dur + .5)); self.rng = np.random.default_rng(seed)
        self.dry = np.zeros((self.N, 2), np.float32); self.wet = np.zeros((self.N, 2), np.float32)
    def put(self, at, x, gain=1.0, pan=0.0, rev=0.2):
        i = int(at * SR)
        if i >= self.N: return
        x = x[: self.N - i]
        st = np.stack([x * math.cos((pan + 1) * math.pi / 4), x * math.sin((pan + 1) * math.pi / 4)], 1).astype(np.float32) * gain * 1.41
        self.dry[i:i + len(x)] += st; self.wet[i:i + len(x)] += st * rev
    def noise(self, d, lo=20, hi=12000, soft=.15):
        n = int(d * SR); X = np.fft.rfft(self.rng.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR)
        X *= 1 / (1 + np.exp(np.clip(-(f - lo) / (lo * soft + 1), -60, 60))) / (1 + np.exp(np.clip((f - hi) / (hi * soft + 1), -60, 60)))
        y = np.fft.irfft(X, n); return (y / (np.abs(y).max() + 1e-9)).astype(np.float32)

def tt(d): return np.arange(int(d * SR)) / SR
def env(d, a=.01, r=None, curve=None):
    t = tt(d); e = np.minimum(1, t / max(a, 1e-4))
    if curve: e *= np.exp(-t * curve)
    if r: e *= np.clip((d - t) / r, 0, 1)
    return e.astype(np.float32)
def hz(semi): return 146.83 * 2 ** (semi / 12)        # from D

# the instruments: a hand drum, a reedy pipe, a drone, plucked strings, paper
def dum(m, at, g=1.0, pan=0):
    d = .7; t = tt(d); f = 72 * (1 + .9 * np.exp(-t * 30))
    m.put(at, np.sin(2 * np.pi * np.cumsum(f) / SR) * env(d, .003, .1, 6), .55 * g, pan, .2)
    m.put(at, m.noise(.08, 80, 700) * env(.08, .002, None, 50), .3 * g, pan, .2)
def tek(m, at, g=1.0, pan=.2):
    d = .14; m.put(at, m.noise(d, 1500, 6000) * env(d, .001, None, 45) + np.sin(2 * np.pi * 420 * tt(d)).astype(np.float32) * env(d, .001, None, 40) * .5, .2 * g, pan, .25)
def reed(m, at, d, semi, g=1.0, pan=0, slide=0.0):
    t = tt(d); f = hz(semi + 12) * 2 ** (-slide * np.exp(-t * 11) / 12) * (1 + .012 * np.sin(2 * np.pi * 5.6 * t) * np.clip(t * 3, 0, 1))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = sum(np.sin(ph * h) * (1.0 if h % 2 else .35) / h ** 1.1 for h in range(1, 12))
    m.put(at, (x * env(d, .05, .1)).astype(np.float32), .085 * g, pan, .5)
def drone(m, at, d, semi, g=1.0, a=1.0, r=1.0):
    t = tt(d)
    for det, pan in ((-.004, -.6), (.004, .6)):
        f = hz(semi) * (1 + det)
        x = sum(np.sin(2 * np.pi * f * h * t + h) / h ** 1.4 * (1 + .5 * np.sin(2 * np.pi * (.13 * h) * t + h)) for h in range(1, 9))
        m.put(at, (x * env(d, a, r)).astype(np.float32), .03 * g, pan, .3)
def pluck(m, at, semi, g=1.0, pan=0, d=1.6):
    f = hz(semi); n = int(SR / f); buf = m.rng.uniform(-1, 1, n); out = np.empty(int(d * SR), np.float32)
    for k in range(0, len(out), n):
        out[k:k + n] = buf[: len(out[k:k + n])]; buf = .496 * (buf + np.roll(buf, -1))
    m.put(at, out * env(d, .002, .3), .2 * g, pan, .5)
def bell(m, at, f, g=1.0, d=2.0, pan=0):
    t = tt(d); x = np.sin(2 * np.pi * f * t) + .4 * np.sin(2 * np.pi * f * 2.76 * t) * np.exp(-t * 5)
    m.put(at, x.astype(np.float32) * env(d, .002, .2, 2.6), .1 * g, pan, .6)
def rustle(m, at, d, g=1.0, dens=50, pan=0, spread=.5):
    for _ in range(int(d * dens)):
        o = m.rng.uniform(0, d); ln_ = m.rng.uniform(.01, .06)
        m.put(at + o, m.noise(ln_, 1400, 9000) * env(ln_, .004, None, 60), g * m.rng.uniform(.03, .16), pan + m.rng.uniform(-spread, spread), .2)
def whoosh(m, at, d, g=1.0, lo=200, hi=3000, pan=0):
    m.put(at, m.noise(d, lo, hi, .5) * (np.sin(np.pi * np.clip(tt(d) / d, 0, 1)) ** 2).astype(np.float32), g, pan, .35)
def hiss(m, at, d, g=1.0, pan=0):
    m.put(at, m.noise(d, 3200, 10000, .25) * env(d, .08, d * .6), .2 * g, pan, .3)
def rumble(m, at, d, g=1.0, a=.4, r=.4):
    x = m.noise(d, 25, 140, .4) * env(d, a, r) * (1 + .5 * np.sin(2 * np.pi * 9 * tt(d))).astype(np.float32)
    m.put(at, x, .42 * g, 0, .15)
def thunk(m, at, note, g=1.0, pan=0):
    dum(m, at, 1.25 * g, pan)
    m.put(at, m.noise(.12, 200, 2600) * env(.12, .001, None, 35), .55 * g, pan, .3)
    bell(m, at + .02, hz(note + 24), 1.2 * g, 1.6, pan); bell(m, at + .07, hz(note + 31), .7 * g, 1.3, -pan)

def wind(m, pts, gains):
    t = tt(m.dur); level = np.interp(t, pts, gains).astype(np.float32)
    for pan, ph in ((-.7, 0), (.7, 2)):
        gust = (1 + .5 * np.sin(2 * np.pi * .23 * t + ph) * np.sin(2 * np.pi * .11 * t + 1)).astype(np.float32)
        m.put(0, m.noise(m.dur, 180, 900, .7) * level * gust, .5, pan, .1)

def entrance(m):
    wind(m, [0, 1, 4, 7, 7.3, 8.6, 9.2, m.dur], [.02, .13, .2, .2, .05, .04, .14, .08])
    drone(m, 0, 7.2, -12, 1.0, 1.2, .4)
    for at, d, n, sl in ((.3, .75, 7, 2), (1.05, .3, 8, 0), (1.35, .3, 7, 0), (1.65, .95, 4, 1)): reed(m, at, d, n, .6, -.25, sl)
    rumble(m, .9, 3.1, .9, 1.6, .1); rustle(m, 1.2, 2.6, .9, 50, .5, .3)
    for i in range(10): dum(m, 1.9 + i * .42 * (1 - i * .025), .25 + i * .065)
    # it breaks out
    dum(m, 3.9, 1.6); whoosh(m, 3.6, .8, .5, 200, 3500); rustle(m, 3.85, .8, 2.2, 130); rumble(m, 3.85, 1.0, 1.1, .02, .6)
    beat = .4
    for i in range(8):                                  # climbing: drum and pipe going up
        at = 4.05 + i * beat
        dum(m, at, .9); tek(m, at + .2, .9); tek(m, at + .3, .5, -.2)
    for i, n in enumerate((0, 1, 4, 5, 7, 8, 7, 8, 11, 12, 13, 12, 13, 16, 17, 19)):
        reed(m, 4.05 + i * .2, .22, n, .8 + i * .02, .2 * math.sin(i), 1.0 if i % 4 == 0 else 0)
    rustle(m, 4.2, 2.9, 1.0, 45); drone(m, 4.0, 3.2, -5, 1.0, .5, .3)
    # the eyes
    drone(m, 7.0, 1.1, -23, 1.5, .4, .25)
    bell(m, 7.76, hz(25), 1.4, .7, -.2); bell(m, 7.76, hz(26), 1.0, .7, .2); dum(m, 7.76, .7)
    # the quiet beat: one breath in
    m.put(8.08, m.noise(.4, 500, 3000, .4) * (np.linspace(0, 1, int(.4 * SR)) ** 3).astype(np.float32), .22, 0, .1)
    # THE ROAR
    m.roar_at = 8.5
    rumble(m, 8.5, 1.3, .9, .02, .8); rustle(m, 8.52, .9, 1.8, 110); whoosh(m, 8.52, .7, .6, 300, 5000)
    drone(m, 9.55, m.dur - 9.55, -12, 1.9, .35, .5); drone(m, 9.55, m.dur - 9.55, -5, 1.0, .35, .5)
    dum(m, 9.62, 1.3); reed(m, 9.66, m.dur - 9.75, 12, .7, 0, 1)
def roar(m, at, out):
    """Laid on after everything else, over a music bed that has dropped away before it."""
    d = 1.45; t = tt(d)
    f0 = 92 + 70 * np.exp(-t * 2.2) * np.minimum(1, t * 14) + 5 * np.sin(2 * np.pi * 19 * t)
    ph = 2 * np.pi * np.cumsum(f0) / SR
    saw = sum(np.sin(ph * h) / h * (1 + 2.4 * math.exp(-((h * 110 - 700) / 230) ** 2) + 1.5 * math.exp(-((h * 110 - 1350) / 300) ** 2)) for h in range(1, 28))
    x = np.tanh(saw * (1 + .55 * np.sin(2 * np.pi * 34 * t) + .4 * m.noise(d, 20, 90)) * 1.1).astype(np.float32)
    y = x * env(d, .03, .6) * .55 + m.noise(d, 1800, 9000, .3) * env(d, .03, .7) * .3
    sub = np.tanh(np.sin(2 * np.pi * np.cumsum(38 * (1 + 2 * np.exp(-t * 12))) / SR) * 2).astype(np.float32) * env(d, .004, .4, 2.2) * .8
    y = (y + sub + m.noise(d, 40, 800) * env(d, .003, .3, 6) * .5).astype(np.float32)
    i = int(at * SR); y = y[: len(out) - i]
    out[i:i + len(y)] += y[:, None]

def defeat(m):
    wind(m, [0, 1, 5, 6, m.dur], [.14, .09, .07, .05, .03])
    whoosh(m, .05, .4, .5, 900, 8000); dum(m, .4, 1.7); bell(m, .4, hz(31), 1.6, 1.8); bell(m, .42, hz(38), 1.0, 1.5, .3); rustle(m, .4, .6, 2.0, 120)
    t = tt(1.5); f = 300 * np.exp(-t * .9) * (1 + .04 * np.sin(2 * np.pi * 10 * t)); ph = 2 * np.pi * np.cumsum(f) / SR
    m.put(.6, (sum(np.sin(ph * h) / h for h in range(1, 9)) * env(1.5, .1, .6)).astype(np.float32), .11, 0, .4)
    drone(m, 0, 5.4, -12, 1.0, .3, .8)
    whoosh(m, 1.2, 1.2, .3, 500, 5000, -.4)
    rustle(m, 1.2, 4.1, 1.4, 70, 0, .7)                      # the long scroll unrolling
    for i, (at, n) in enumerate(zip((2.38, 2.91, 3.43, 3.96, 4.49, 5.02), (0, 4, 7, 12, 16, 19))):
        whoosh(m, at - .3, .3, .25, 300, 2500, -.5 + i * .2); thunk(m, at, n, 1.0 + i * .06, -.5 + i * .2)
    for i in range(12): tek(m, 1.9 + i * .265, .35, -.4 if i % 2 else .4)
    whoosh(m, 5.3, .9, .4, 800, 9000); rustle(m, 5.3, .8, 1.8, 110)
    # the one paper comes down: a quiet plucked tune
    for at, n in ((5.55, 16), (5.85, 19), (6.2, 14), (6.5, 16), (6.85, 12)): pluck(m, at, n, .9, .15 * math.sin(at * 7))
    rustle(m, 5.7, 1.5, .35, 14, .3, .2)
    m.put(7.33, m.noise(.16, 300, 3500) * env(.16, .003, None, 30), .35, .2, .3); dum(m, 7.33, .45)
    drone(m, 5.9, m.dur - 5.9, 0, 1.2, 1.2, .8); drone(m, 6.2, m.dur - 6.2, 4, .9, 1.2, .8); drone(m, 6.5, m.dur - 6.5, 7, .8, 1.0, .8)
    for i, n in enumerate((0, 4, 7, 12, 16)): pluck(m, 7.4 + i * .09, n, 1.1, -.4 + i * .2, 1.6)
    bell(m, 7.45, hz(36), 1.2, 1.6); bell(m, 7.6, hz(43), .8, 1.4, .3)

def sound(part):
    dur = (NE if part == "in" else ND) / FPS + HOLD / FPS
    m = Mix(dur, 5 if part == "in" else 9)
    (entrance if part == "in" else defeat)(m)
    ir_n = int(1.9 * SR); out = m.dry.copy(); size = 1 << int(np.ceil(np.log2(m.N + ir_n)))
    for ch in range(2):
        ir = m.noise(1.9, 120, 6000) * np.exp(-tt(1.9) * 3.0).astype(np.float32); ir[: int(.022 * SR)] = 0; ir /= np.sqrt((ir ** 2).sum())
        tail = np.fft.irfft(np.fft.rfft(m.wet[:, ch], size) * np.fft.rfft(ir, size), size)[: m.N]
        out[:, ch] += tail.astype(np.float32) * .5
    out = out[: int(dur * SR)]
    out = np.tanh(out * 1.1); out /= np.abs(out).max() / .9
    if part == "in":
        tl = np.arange(len(out)) / SR
        out *= np.interp(tl, [0, 8.0, 8.12, 8.47, 8.5, m.dur], [1, 1, .14, .14, 1, 1]).astype(np.float32)[:, None]
        out *= np.interp(tl, [0, 8.49, 8.5, 9.6, 10.0, m.dur], [1, 1, .45, .5, 1, 1]).astype(np.float32)[:, None]
        roar(m, m.roar_at, out)
        out = np.tanh(out * 1.05)
    name, cuts = SPEECH[part]; v = voice(name)
    if v is not None:                                       # music and effects step back while it speaks
        duck = np.ones(len(out), np.float32); r = int(.16 * SR); words = []
        for a_, b_, at in cuts:
            w = v[int(a_ * SR): int(b_ * SR)].copy(); e = int(.03 * SR)
            w[:e] *= np.linspace(0, 1, e, dtype=np.float32); w[-e:] *= np.linspace(1, 0, e, dtype=np.float32)
            i = int(at * SR); w = w[: len(out) - i]; words.append((i, w))
            duck[max(0, i - r): i + len(w)] = .42
            print(part, "voice %.2f-%.2f of %.2f" % (at, at + len(w) / SR, dur))
        duck = np.convolve(np.pad(duck, r, mode="edge"), np.ones(r, np.float32) / r, "same")[r:-r]
        out *= duck[:, None]
        for i, w in words: out[i:i + len(w)] += (w * .85)[:, None]
    else: print(part, "no voice file")
    out = np.clip(out, -.98, .98)
    fade = int(SR * .45); out[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)[:, None]; out[:400] *= np.linspace(0, 1, 400, dtype=np.float32)[:, None]
    with wave.open(os.path.join(HERE, "sound_%s.wav" % part), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes())

def encode(part, crf=24):
    os.makedirs(OUTDIR, exist_ok=True)
    out = os.path.join(OUTDIR, "hydra-%s.mp4" % part)
    while True:
        subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", os.path.join(FIN, part + "%04d.jpg"), "-i", os.path.join(HERE, "sound_%s.wav" % part),
                               "-c:v", "libx264", "-preset", "slow", "-crf", str(crf), "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-shortest", out])
        if os.path.getsize(out) < 3.9e6: break
        crf += 1
    print(out, os.path.getsize(out), "crf", crf)

if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) > 1 else "all"
    if what in ("picture", "all"):
        from multiprocessing import Pool
        with Pool(4) as p: p.map(picture, [("in", i) for i in range(NE + HOLD)] + [("out", i) for i in range(ND + HOLD)])
        print("picture ok")
    if what in ("sound", "all"):
        for part in ("in", "out"): sound(part)
    if what in ("encode", "all"):
        for part in ("in", "out"): encode(part)
