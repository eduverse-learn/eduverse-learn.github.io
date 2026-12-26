"""Finishing: glow, movie bars, captions, titles and a soundtrack made from scratch.
   python post.py [in|out|both] [folder with ghost_intro1.wav and ghost_fall.wav]
The idea of the music: a little music-box tune that forgets its own notes, and later remembers all of them."""
import os, sys, math, wave, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "raw"); FIN = os.path.join(HERE, "fin")
DEST = os.path.normpath(os.path.join(HERE, "..", "..", "..", "assets", "cutscenes"))
VOICES = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "..", "voices")
FPS, NIN, NOUT = 24, 240, 186
HOLD = {"in": 24, "out": 18}                       # still frames under the title
FONT = "/usr/share/fonts/truetype/dejavu/"
W, H = 1280, 720
PH = 536
TOPY = (H - PH) // 2
SR = 44100

def font(n, s): return ImageFont.truetype(FONT + n, s)
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def smooth(a, b, x):
    u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u)
def window(t, a, b, fi=.25, fo=.3): return smooth(a, a + fi, t) * (1 - smooth(b - fo, b, t))
def length(which): return ((NIN if which == "in" else NOUT) + HOLD[which]) / FPS

# ---------------------------------------------------------------- voices
def load_voice(name):
    p = os.path.join(VOICES, name)
    if not os.path.exists(p): return None
    raw = subprocess.check_output(["ffmpeg", "-loglevel", "error", "-i", p, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"])
    x = np.frombuffer(raw, np.float32).copy()
    x /= np.abs(x).max() + 1e-9
    h = SR // 20                                   # cut the long silent tail (and any stray click in it)
    rms = np.array([np.sqrt((x[i:i + h] ** 2).mean()) for i in range(0, len(x), h)])
    loud = np.nonzero(rms > .05)[0]
    a, b = max(0, loud[0] * h - int(.08 * SR)), min(len(x), (loud[-1] + 1) * h + int(.45 * SR))
    x = x[a:b].copy(); fade = int(.3 * SR)
    x[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)
    return x

def voice_plan(which):
    """(samples or None, start, caption start, caption end)"""
    D = length(which)
    if which == "in":                  # he asks in the close-up, the blow lands in his pause, then "Exactly."
        v = load_voice("ghost_intro1.wav")
        start = 6.65
        return v, start, start, D
    v = load_voice("ghost_fall.wav")   # after the salute, in the quiet
    d = len(v) / SR if v is not None else 1.8
    start = max(3.9, min(4.5, D - d - 1.2))
    return v, start, start, min(D - 1.9, start + d + .4)

# ---------------------------------------------------------------- picture
yy, xx = np.mgrid[0:PH, 0:W]
VIG = (1 - 0.42 * np.clip((((xx - W / 2) / (W * .62)) ** 2 + ((yy - PH / 2) / (PH * .72)) ** 2), 0, 1) ** 1.4).astype(np.float32)[..., None]

def glow(im):
    a = np.asarray(im, np.float32)
    hot = np.clip((a.max(axis=2) - 185) / 70, 0, 1)[..., None] * a
    small = Image.fromarray(hot.astype(np.uint8)).resize((W // 4, PH // 4), Image.BILINEAR)
    g1 = np.asarray(small.filter(ImageFilter.GaussianBlur(3)).resize((W, PH), Image.BILINEAR), np.float32)
    g2 = np.asarray(small.filter(ImageFilter.GaussianBlur(14)).resize((W, PH), Image.BILINEAR), np.float32)
    add = g1 * .38 + g2 * .48
    return 255 - (255 - a) * (255 - np.clip(add, 0, 255)) / 255

def text(layer, s, y, size, alpha, name="DejaVuSans-Bold.ttf", fill=(255, 255, 255), track=0, glowc=None):
    if alpha <= 0.01: return layer
    f = font(name, size)
    widths = [f.getlength(c) + track for c in s]; total = sum(widths) - track
    t = Image.new("RGBA", layer.size, (0, 0, 0, 0)); d = ImageDraw.Draw(t)
    x = (W - total) / 2
    for c, w in zip(s, widths):
        d.text((x, y), c, font=f, fill=(*fill, int(255 * alpha)), stroke_width=1 if glowc else 0, stroke_fill=(4, 14, 18, int(200 * alpha))); x += w
    if glowc:
        dark = Image.new("RGBA", layer.size, (0, 0, 0, 0)); dark.putalpha(t.getchannel("A").filter(ImageFilter.GaussianBlur(16)).point(lambda v: min(190, int(v * 2.4))))
        layer.alpha_composite(dark)
        halo = Image.new("RGBA", layer.size, (*glowc, 0)); halo.putalpha(t.getchannel("A").filter(ImageFilter.GaussianBlur(7)).point(lambda v: min(255, int(v * 1.9))))
        layer.alpha_composite(halo)
    layer.alpha_composite(t)
    return layer

def picture(args):
    which, i, cap0, cap1 = args
    t = i / FPS
    f = min(i, NIN - 1) if which == "in" else NIN + min(i, NOUT - 1)
    last = NIN if which == "in" else NOUT
    im = Image.open(os.path.join(RAW, "%04d.png" % f)).convert("RGB")
    zoom = 1 + max(0, i - last + 1) / HOLD[which] * .022
    hit_at = 9.15 if which == "in" else 3.75
    if t >= hit_at: zoom += (.07 if which == "in" else .045) * math.exp(-(t - hit_at) * 7)
    if zoom > 1:
        w, h = im.size; dw, dh = w * (1 - 1 / zoom) / 2, h * (1 - 1 / zoom) / 2
        im = im.crop((dw, dh, w - dw, h - dh))
    im = im.resize((W, PH), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 55, 2))
    a = glow(im) * VIG
    flashes = ((7.1, .08, 7, (190, 255, 235)),) if which == "in" else ((.35, .08, 9, (255, 244, 214)), (1.0, .1, 9, (255, 244, 214)), (3.75, .14, 6, (255, 232, 180)))
    for when, amt, fall, col in flashes:
        if t >= when:
            k = amt * math.exp(-(t - when) * fall)
            a = a + (np.array(col, np.float32) - a) * k
    a = a * smooth(-.04, .6 if which == "in" else .25, t)
    cv = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    cv.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (0, TOPY))
    cap = H - TOPY + 30
    it = "DejaVuSerif.ttf"
    if which == "in":
        text(cv, "ENTRANCE", 32, 19, .6 * window(t, .3, length(which) + 1), track=9, fill=(140, 240, 215))
        text(cv, "Wait… what was on that page?", cap, 28, window(t, .55, 2.45), it, (210, 232, 228))
        said = "“What did you learn yesterday?" + (" …Exactly.”" if t >= cap0 + 2.85 else "”")
        text(cv, said, cap, 28, window(t, cap0, cap1 + .3), it, (150, 250, 220))
        k = smooth(9.82, 10.08, t)
        s = 1 + .2 * (1 - k)
        text(cv, "SIR FORGET-A-LOT", TOPY + PH - 122, int(58 * s), k, track=9, glowc=(20, 190, 140))
        text(cv, "THE BOSS OF FORGETTING", TOPY + PH - 46, 18, k, track=7, fill=(214, 255, 242), glowc=(8, 70, 55))
    else:
        text(cv, "DEFEAT", 32, 19, .6 * window(t, .2, 40), track=9, fill=(255, 214, 130))
        text(cv, "Then it all comes back.", cap, 28, window(t, 1.6, min(3.9, cap0)), it, (255, 228, 170))
        text(cv, "“Remember… me…”", cap, 28, window(t, cap0, cap1), it, (150, 250, 220))
        k = smooth(6.55, 7.0, t)
        text(cv, "BOSS DEFEATED", TOPY + PH - 122, int(58 * (1 + .2 * (1 - k))), k, track=12, fill=(255, 238, 195), glowc=(230, 130, 10))
        text(cv, "WHAT YOU CAN RECALL, YOU KEEP", TOPY + PH - 46, 18, k, track=6, fill=(255, 244, 222), glowc=(90, 50, 0))
    os.makedirs(os.path.join(FIN, which), exist_ok=True)
    cv.convert("RGB").save(os.path.join(FIN, which, "%04d.jpg" % i), quality=93)

# ---------------------------------------------------------------- sound
class Mix:
    def __init__(self, dur, seed):
        self.dur = dur; self.n = int(SR * (dur + .5)); self.rng = np.random.default_rng(seed)
        self.dry = np.zeros((self.n, 2), np.float32); self.wet = np.zeros((self.n, 2), np.float32)
    def put(self, at, x, gain=1.0, pan=0.0, rev=0.3):
        i = int(at * SR)
        if i >= self.n or i < 0: return
        x = x[: self.n - i]; pan = clamp(pan, -1, 1)
        st = np.stack([x * math.cos((pan + 1) * math.pi / 4), x * math.sin((pan + 1) * math.pi / 4)], 1) * gain * 1.41
        self.dry[i:i + len(x)] += st; self.wet[i:i + len(x)] += st * rev
    def noise(self, d, lo=20, hi=12000, soft=0.15):
        n = int(d * SR); X = np.fft.rfft(self.rng.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR)
        X *= 1 / (1 + np.exp(-(f - lo) / (lo * soft + 1))) / (1 + np.exp((f - hi) / (hi * soft + 1)))
        y = np.fft.irfft(X, n); return (y / (np.abs(y).max() + 1e-9)).astype(np.float32)

def tt(d): return np.arange(int(d * SR)) / SR
def env(d, a=.01, r=None, curve=None):
    t = tt(d); e = np.minimum(1, t / max(a, 1e-4))
    if curve: e *= np.exp(-t * curve)
    if r: e *= np.clip((d - t) / r, 0, 1)
    return e.astype(np.float32)
def sine(f, d):
    t = tt(d); ph = 2 * np.pi * np.cumsum(np.broadcast_to(f, t.shape)) / SR; return np.sin(ph).astype(np.float32)

def musicbox(m, at, f, g=1.0, pan=0.0, sour=0.0):
    d = 1.8
    t = tt(d); bend = 1 - sour * np.clip(t / .7, 0, 1) * .045
    x = sine(f * bend, d) * env(d, .003, .2, 3.2) + .34 * sine(f * 3.0 * bend, d) * env(d, .001, .1, 9) + .12 * sine(f * 5.4 * bend, d) * env(d, .001, .1, 16)
    m.put(at, x, .17 * g, pan, .65)
def bell(m, at, f, g=1.0, d=2.6, pan=0):
    x = sine(f, d) + .45 * sine(f * 2.76, d) * env(d, .001, None, 3) + .2 * sine(f * 5.4, d) * env(d, .001, None, 6)
    m.put(at, x * env(d, .004, .2, 2.0), .1 * g, pan, .75)
def choir(m, at, d, notes, g=1.0, a=.8, r=1.0):
    """soft voices: detuned partials shaped like an 'ooh' """
    t = tt(d)
    for k, f in enumerate(notes):
        for det, pan in ((-.005, -.7), (0, .0), (.005, .7)):
            vib = 1 + .006 * np.sin(2 * np.pi * (4.6 + k * .23 + det * 90) * t + m.rng.uniform(0, 6))
            ph = 2 * np.pi * np.cumsum(f * (1 + det) * vib) / SR
            x = sum(np.sin(ph * h) * (math.exp(-((h * f - 420) / 300) ** 2) + .5 * math.exp(-((h * f - 900) / 350) ** 2) + .25 / h ** 2) for h in range(1, 9)).astype(np.float32)
            m.put(at, x * env(d, a, r), .02 * g, pan, .6)
def drone(m, at, d, f, g=1.0, a=1.0, r=.8):
    t = tt(d)
    for det, pan in ((-.004, -.5), (.004, .5)):
        x = sum(np.sin(2 * np.pi * f * (1 + det) * h * t) / h ** 1.8 for h in (1, 2, 3, 4)).astype(np.float32)
        x *= (1 + .18 * np.sin(2 * np.pi * .33 * t + det * 700)).astype(np.float32)
        m.put(at, x * env(d, a, r), .06 * g, pan, .3)
def thud(m, at, g=1.0, low=52, d=1.4):
    t = tt(d); f = low * (1 + 1.2 * np.exp(-t * 16))
    m.put(at, sine(f, d) * env(d, .006, .2, 3.4), .5 * g, 0, .25)
def whoosh(m, at, d, g=1.0, lo=200, hi=3000, pan=0):
    e = np.sin(np.pi * np.clip(tt(d) / d, 0, 1)) ** 2
    m.put(at, m.noise(d, lo, hi, .5) * e.astype(np.float32), g, pan, .4)
def flutter(m, at, d, g=1.0, pan=0):
    """a little flurry of flashcards"""
    for _ in range(int(d * 26)):
        o = m.rng.uniform(0, d); ln = m.rng.uniform(.012, .035)
        m.put(at + o, m.noise(ln, 1400, 6500) * env(ln, .002, None, 110), g * m.rng.uniform(.04, .16), pan + m.rng.uniform(-.3, .3), .25)
def chink(m, at, g=1.0, base=1400, pan=0):
    d = .9; x = sum(sine(base * k, d) * a for k, a in ((1, 1), (2.32, .5), (4.11, .3), (6.6, .14)))
    m.put(at, x * env(d, .002, .1, 7), .045 * g, pan, .7)

N = {"D4": 293.66, "E4": 329.63, "F4": 349.23, "Fs4": 369.99, "G4": 392.0, "A4": 440.0, "Bb4": 466.16, "B4": 493.88, "Cs5": 554.37, "D5": 587.33, "E5": 659.25, "F5": 698.46, "Fs5": 739.99, "G5": 783.99, "A5": 880.0, "B5": 987.77, "D6": 1174.7}
ORDER = [4, 7, 0, 5, 1, 6, 2, 3, 9, 8, 10]           # the candles, as in film.py

def sound_in(m, D):
    t = tt(D)
    wind = np.interp(t, [0, 2.3, 4.2, 6.3, 6.7, 7.0, 7.6, D], [.05, .07, .2, .22, .04, .03, .1, .07]).astype(np.float32)
    for pan, ph in ((-.7, 0), (.7, 2)):
        gust = (1 + .5 * np.sin(2 * np.pi * .23 * t + ph) * np.sin(2 * np.pi * .11 * t)).astype(np.float32)
        m.put(0, m.noise(D, 180, 800, .7) * wind * gust, .4, pan, .2)
    # the tune, losing its notes one by one
    tune = ["D5", "F5", "A5", "G5", "F5", "E5", "D5", "A4", "D5", "F5"]
    gains = [1, 1, 1, .95, .8, .6, 0, .45, 0, .22]; sour = [0, 0, 0, 0, .2, .5, 0, .9, 0, 1.2]
    for i, (n, g, s) in enumerate(zip(tune, gains, sour)):
        if g: musicbox(m, .15 + i * .31 + .05 * s, N[n], g, (-1) ** i * .25, s)
    for i in range(9):                                   # words slipping off the page
        a = .55 + i * .19 + m.rng.uniform(-.04, .04)
        x = sine(N["D6"] * (1 + .1 * i), .35) * (tt(.35) / .35).astype(np.float32) ** 2 * env(.35, .2, .03)
        m.put(a, x, .016, m.rng.uniform(-.7, .7), .9)
    whoosh(m, .9, 1.2, .1, 2000, 7000, -.2)
    drone(m, 0, 4.6, 73.4, .7, 1.2, .8)
    for gi, o in enumerate(ORDER):                        # pff... the candles
        a = 2.45 + o * .145; pan = math.sin(gi * 2.4) * .7
        m.put(a, m.noise(.22, 150, 2600, .4) * env(.22, .012, .08, 16), .34, pan, .35)
        m.put(a + .05, m.noise(.3, 3500, 9000) * env(.3, .02, .1, 12), .045, pan, .3)
    thud(m, 4.05, .8, 46, 2.0)
    # the armour lifts itself out of the mist
    drone(m, 4.0, 2.75, 55.0, 1.5, .6, .25); drone(m, 4.6, 2.15, 82.4, .7, .8, .2)
    choir(m, 4.1, 2.65, [146.8, 174.6, 220.0], 1.5, 1.4, .25)
    whoosh(m, 4.0, 2.6, .2, 150, 1400)
    for (a, b), pan in zip(((4.15, 5.05), (4.45, 5.55), (4.95, 5.95), (5.1, 6.1), (5.2, 6.25), (5.35, 6.35), (5.55, 6.55)), (0, 0, -.6, .6, -.7, .7, 0)):
        x = sine(np.linspace(220, 660, int((b - a) * SR)), b - a) * (np.sin(np.pi * tt(b - a) / (b - a)) ** 2).astype(np.float32)
        m.put(a, x, .03, pan, .8)
        flutter(m, a, (b - a) * .7, .9, pan); chink(m, b - .05, 1.1, 1100 + 180 * abs(pan) + 400 * (b - 5), pan)
    # quiet, one drop, then the visor
    musicbox(m, 6.75, N["A5"], .35, .3)
    thud(m, 6.8, .35, 44, .5)
    x = sine(np.linspace(200, 900, int(.45 * SR)), .45) * ((tt(.45) / .45) ** 3).astype(np.float32)
    m.put(6.65, x, .08, 0, .5)
    thud(m, 7.1, 1.0, 55, 1.6); bell(m, 7.1, N["D6"], 1.3, 2.4); bell(m, 7.1, N["A5"], 1.0, 2.4, -.3)
    choir(m, 7.1, D - 7.1, [146.8, 220.0, 293.7], .9, .25, .7)
    # the blade: a long bright scrape, then the sweep down
    d = .75; k = tt(d) / d
    m.put(7.72, m.noise(d, 3500, 11000) * (np.sin(np.pi * k) ** .7 * (1 + .3 * np.sin(2 * np.pi * 55 * tt(d)))).astype(np.float32), .17, .3, .5)
    for f0 in (2100, 3150, 4700):
        m.put(7.75, sine(np.linspace(f0, f0 * 1.22, int(1.3 * SR)), 1.3) * env(1.3, .25, .3, 2.6), .022, .35, .8)
    flutter(m, 7.75, .6, 1.3, .4)
    d = .6; k = tt(d) / d                              # the wind-up
    m.put(8.42, sine(np.linspace(110, 520, len(k)), d) * (k ** 2).astype(np.float32), .09, .2, .4)
    m.put(8.42, m.noise(d, 600, 6000) * (k ** 3).astype(np.float32), .16, 0, .3)
    hush(m, 8.98, STRIKE_IN)
    blow(m, STRIKE_IN, 1.0)
    # the title
    thud(m, 9.82, .7, 40, 1.1)
    for n, g in (("D4", 1.3), ("F4", 1.0), ("A4", .9), ("E5", .6)): bell(m, 9.82, N[n], g * 1.0, 1.15)
    drone(m, 9.7, D - 9.7, 73.4, 1.0, .1, .4)
    for i, n in enumerate(("D5", "F5", "E5")): musicbox(m, 10.05 + i * .27, N[n], .8, 0, .25 * i)

STRIKE_IN = 9.15
def hush(m, a, b, keep=.12):
    """the quiet beat: pull everything already playing right down until the hit"""
    i, j = int(a * SR), int(b * SR); n = j - i
    g = np.interp(np.arange(n), [0, int(.07 * SR), n - 1], [1, keep, keep]).astype(np.float32)[:, None]
    m.dry[i:j] *= g; m.wet[i:j] *= g
def howl(m, at, d, f0, g=1.0):
    """a hollow ghostly roar out of the empty helm"""
    t = tt(d); k = t / d
    f = f0 * (1 + .55 * np.sin(np.pi * np.clip(k * 1.6, 0, 1)) - .3 * k) * (1 + .03 * np.sin(2 * np.pi * 9 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = sum(np.sin(ph * h) * (math.exp(-((h * f0 - 520) / 260) ** 2) + .8 * math.exp(-((h * f0 - 1100) / 320) ** 2) + .35 / h) for h in range(1, 22)).astype(np.float32)
    x = np.tanh(x * (1 + .4 * np.sin(2 * np.pi * 29 * t)).astype(np.float32) * .9)
    m.put(at, x * env(d, .06, .4, 1.1), .3 * g, 0, .55)
    m.put(at, m.noise(d, 500, 4500, .4) * env(d, .05, .4, 2.4), .2 * g, 0, .5)
def blow(m, at, g):
    thud(m, at, 2.0 * g, 36, 1.6); thud(m, at + .02, 1.2 * g, 62, .8)
    m.put(at, m.noise(.5, 40, 1800) * env(.5, .002, .1, 8), .7 * g, 0, .5)
    for base, pan in ((430, -.3), (610, .3), (1270, 0)): chink(m, at, 4.0 * g, base, pan)
    howl(m, at + .03, .9, 98, g); howl(m, at + .03, .9, 147, .6 * g)
    whoosh(m, at + .02, .9, .5 * g, 200, 5000)
    flutter(m, at + .05, .8, 2.2 * g)

def sound_out(m, D):
    t = tt(D)
    wind = np.interp(t, [0, 1.5, 3.6, 4.6, 5.4, D], [.14, .09, .05, .02, .04, .03]).astype(np.float32)
    for pan in (-.7, .7): m.put(0, m.noise(D, 180, 800, .7) * wind, .4, pan, .2)
    drone(m, 0, 3.9, 73.4, 1.0, .1, .5)
    for at, f in ((.35, N["A5"]), (1.0, N["D6"])):        # two right answers land
        thud(m, at, 1.2, 58, 1.0); bell(m, at, f, 1.5, 1.6); flutter(m, at, .35, 1.8); chink(m, at, 2.0, 900)
    musicbox(m, .65, N["F5"], .6, -.3, .8); musicbox(m, 1.3, N["E5"], .45, .3, 1.0)
    # the memories write themselves around him: the tune returns, note by note
    for i, n in enumerate(("D5", "Fs5", "A5", "G5", "Fs5", "E5")):
        a = 1.48 + i * .22
        musicbox(m, a, N[n], 1.15, -.5 + i * .2); bell(m, a, N[n] / 2, .5, 1.8, .5 - i * .2)
        whoosh(m, a - .05, .55, .1, 900, 5000, (-1) ** i * .7)
        ln = .3; m.put(a, m.noise(ln, 2500, 7000) * (np.abs(np.sin(2 * np.pi * 11 * tt(ln))) ** .5).astype(np.float32) * env(ln, .03, .08), .07, (-1) ** i * .5, .2)
    choir(m, 1.6, 2.3, [146.8, 220.0, 293.7], 1.2, 1.6, .2)
    x = sine(np.linspace(300, 1200, int(.8 * SR)), .8) * ((tt(.8) / .8) ** 2).astype(np.float32)
    m.put(2.95, x, .07, 0, .6); whoosh(m, 3.0, .75, .4, 600, 8000)
    # solid for a moment
    hush(m, 3.5, 3.74, .2)
    thud(m, 3.75, 1.8, 40, 2.0); whoosh(m, 3.76, .9, .45, 300, 6000)
    m.put(3.75, m.noise(.4, 60, 2500) * env(.4, .002, .1, 9), .45, 0, .5)
    for i, n in enumerate(("D4", "A4", "D5", "Fs5", "A5")): bell(m, 3.75 + i * .02, N[n], 1.3, 2.4, -.4 + i * .2)
    choir(m, 3.75, 1.9, [146.8, 185.0, 220.0, 293.7], 1.5, .1, .8)
    for _ in range(40):
        o = m.rng.gamma(1.4, .18); bell(m, 3.75 + o, m.rng.uniform(2000, 6000), m.rng.uniform(.08, .3) * math.exp(-o), .5, m.rng.uniform(-1, 1))
    whoosh(m, 4.15, .7, .3, 250, 2400, .4); chink(m, 4.85, 1.8, 1320, .3)
    # the candles catch again
    for gi, o in enumerate(ORDER):
        a = 5.45 + o * .15; pan = math.sin(gi * 2.4) * .7
        m.put(a, m.noise(.28, 120, 1800, .4) * env(.28, .06, .12, 9), .24, pan, .35)
        bell(m, a + .05, N[("D5", "E5", "Fs5", "A5", "B5", "D6")[o % 6]], .45, 1.4, pan)
    # the whole tune, remembered
    choir(m, 5.4, D - 5.4, [196.0, 246.9, 293.7, 392.0], 1.2, .8, .3)
    choir(m, 6.6, D - 6.6, [146.8, 220.0, 293.7, 370.0], 1.4, .4, 1.0)
    drone(m, 5.4, D - 5.4, 73.4, .9, 1.0, 1.0)
    for i, n in enumerate(("D5", "Fs5", "A5", "G5", "Fs5", "E5", "D5")):
        musicbox(m, 5.55 + i * .27 + (.12 if i == 6 else 0), N[n], 1.2, (-1) ** i * .25)
    whoosh(m, 5.6, 2.0, .2, 700, 6000)
    thud(m, 6.6, .8, 52, 1.6)
    for n in ("D5", "Fs5", "A5", "D6"): bell(m, 7.6, N[n], 1.0, 1.2, m.rng.uniform(-.5, .5))

def sound(which):
    D = length(which)
    m = Mix(D, 5 if which == "in" else 8)
    (sound_in if which == "in" else sound_out)(m, D)
    ir_n = int(2.6 * SR); out = m.dry.copy()
    for ch in range(2):                                   # a tall stone room
        ir = m.noise(2.6, 150, 5500) * np.exp(-tt(2.6) * 2.4).astype(np.float32); ir[: int(.024 * SR)] = 0
        ir /= np.sqrt((ir ** 2).sum())
        size = 1 << int(np.ceil(np.log2(m.n + ir_n)))
        tail = np.fft.irfft(np.fft.rfft(m.wet[:, ch], size) * np.fft.rfft(ir, size), size)[:m.n]
        out[:, ch] += tail.astype(np.float32) * .55
    out = out[: int(D * SR)]
    out = np.tanh(out * 1.1)
    out /= np.abs(out).max() / .9
    v, start, _, _ = voice_plan(which)
    if v is not None:                                     # duck everything while he speaks
        a = int(start * SR); v = v[: len(out) - a]
        h = SR // 50                               # duck only while words are sounding
        said = np.zeros(len(out) // h + 1)
        for k in range(len(v) // h):
            if np.sqrt((v[k * h:(k + 1) * h] ** 2).mean()) > .05:
                said[max(0, (a // h) + k - 8): (a // h) + k + 14] = 1
        said = np.convolve(said, np.ones(12) / 12, "same")
        duck = 1 - .66 * np.interp(np.arange(len(out)) / h, np.arange(len(said)), said)
        out *= duck.astype(np.float32)[:, None]
        v = v * (.2 / (np.sqrt(np.mean(v[np.abs(v) > .05] ** 2)) + 1e-9))
        v = np.tanh(v * 1.1) * .85
        out[a:a + len(v)] += v[:, None]
        out /= max(1.0, np.abs(out).max() / .95)
    out *= min(1.0, .86 / np.abs(out).max())            # headroom for the AAC encoder
    fade = int(SR * .5)
    out[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)[:, None]
    os.makedirs(FIN, exist_ok=True)
    with wave.open(os.path.join(FIN, which + ".wav"), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes())
    return v is not None

def encode(which, crf=24):
    os.makedirs(DEST, exist_ok=True)
    out = os.path.join(DEST, "ghost-%s.mp4" % which)
    subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", os.path.join(FIN, which, "%04d.jpg"), "-i", os.path.join(FIN, which + ".wav"),
                           "-c:v", "libx264", "-preset", "slow", "-crf", str(crf), "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-shortest", out])
    return out

if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) > 1 else "both"
    from multiprocessing import Pool
    for which in (("in", "out") if what == "both" else (what,)):
        voiced = sound(which)
        _, _, cap0, cap1 = voice_plan(which)
        with Pool(4) as p: p.map(picture, [(which, i, cap0, cap1) for i in range(int(round(length(which) * FPS)))])
        out = encode(which)
        print(which, "voice" if voiced else "NO voice", os.path.getsize(out) // 1024, "KB", out)
