"""Finishing for the dragon films: glow, movie bars, captions, titles, and a soundtrack made from scratch.
   python post.py [in|out|both]   writes assets/cutscenes/dragon-in.mp4 and dragon-out.mp4
The boss's voice is read from tools/film/voices/ when it is there."""
import os, sys, math, wave, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "raw"); FIN = os.path.join(HERE, "fin")
ROOT = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
VOICES = os.path.join(ROOT, "tools", "film", "voices"); DEST = os.path.join(ROOT, "assets", "cutscenes")
FPS, ENTF, DEFF = 24, 270, 204
FONT = "/usr/share/fonts/truetype/dejavu/"
W, H = 1280, 720
PH = 536; TOPY = (H - PH) // 2
SR = 44100

def font(n, s): return ImageFont.truetype(FONT + n, s)
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def smooth(a, b, x):
    u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u)
def window(t, a, b, fi=.22, fo=.28): return smooth(a, a + fi, t) * (1 - smooth(b - fo, b, t))

# ---------------------------------------------------------------- voice
def voice(name):
    p = os.path.join(VOICES, name + ".wav")
    if not os.path.exists(p): return None
    raw = subprocess.check_output(["ffmpeg", "-loglevel", "error", "-i", p, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"])
    x = np.frombuffer(raw, np.float32).copy()
    loud = np.nonzero(np.abs(x) > .015 * np.abs(x).max())[0]
    x = x[max(0, loud[0] - 400): loud[-1] + int(.12 * SR)]
    return x / (np.abs(x).max() + 1e-9)

PARTS = {
    "in": dict(first=0, n=ENTF, hold=14, label="ENTRANCE", labelc=(140, 240, 200), voice="dragon_intro1", at=5.6,
               line="“Your focus belongs to me.”", linec=(170, 255, 210),
               title="THE DISTRACTION DRAGON", sub="IT GROWS EVERY TIME YOUR PHONE BUZZES", titleat=10.1, tsize=54, glowc=(30, 210, 130), titlec=(255, 255, 255)),
    "out": dict(first=ENTF, n=DEFF, hold=0, label="DEFEAT", labelc=(255, 214, 130), voice="dragon_fall", at=1.35,
                line="“Silence… at last…”", linec=(255, 232, 185),
                title="BOSS DEFEATED", sub="YOUR FOCUS TIMER IS BACK", titleat=6.9, tsize=58, glowc=(255, 150, 20), titlec=(255, 236, 190)),
}

def spoken(v):
    """Seconds until the words end (the echo after them does not count)."""
    k = SR // 20; loud = [i for i in range(0, len(v), k) if np.abs(v[i:i + k]).max() > .2]
    return (loud[-1] + k) / SR

def caption_span(P):
    v = voice(P["voice"])
    d = spoken(v) if v is not None else 1.8
    return P["at"] - .05, P["at"] + max(d + .5, 2.0)

# ---------------------------------------------------------------- picture
yy, xx = np.mgrid[0:PH, 0:W]
VIG = (1 - 0.4 * np.clip((((xx - W / 2) / (W * .62)) ** 2 + ((yy - PH / 2) / (PH * .72)) ** 2), 0, 1) ** 1.4).astype(np.float32)[..., None]
SHADE = np.clip((yy - PH * .6) / (PH * .4), 0, 1).astype(np.float32)[..., None]

def glow(im):
    a = np.asarray(im, np.float32)
    hot = np.clip((a.max(axis=2) - 165) / 90, 0, 1)[..., None] * a
    small = Image.fromarray(hot.astype(np.uint8)).resize((W // 4, PH // 4), Image.BILINEAR)
    g1 = np.asarray(small.filter(ImageFilter.GaussianBlur(3)).resize((W, PH), Image.BILINEAR), np.float32)
    g2 = np.asarray(small.filter(ImageFilter.GaussianBlur(15)).resize((W, PH), Image.BILINEAR), np.float32)
    add = g1 * .32 + g2 * .42
    return 255 - (255 - a) * (255 - np.clip(add, 0, 255)) / 255

def text(layer, s, y, size, alpha, name="DejaVuSans-Bold.ttf", fill=(255, 255, 255), track=0, glowc=None):
    if alpha <= 0.01: return
    f = font(name, size)
    widths = [f.getlength(c) + track for c in s]; total = sum(widths) - track
    t = Image.new("RGBA", layer.size, (0, 0, 0, 0)); d = ImageDraw.Draw(t)
    x = (W - total) / 2
    for c, w in zip(s, widths):
        d.text((x, y), c, font=f, fill=(*fill, int(255 * alpha))); x += w
    if glowc:
        dark = Image.new("RGBA", layer.size, (0, 0, 0, 0)); dark.putalpha(t.getchannel("A").filter(ImageFilter.GaussianBlur(5)).point(lambda v: min(215, v * 3)))
        halo = Image.new("RGBA", layer.size, (*glowc, 0)); halo.putalpha(t.getchannel("A").filter(ImageFilter.GaussianBlur(12)).point(lambda v: min(255, int(v * 2.4))))
        layer.alpha_composite(halo); layer.alpha_composite(dark)
    layer.alpha_composite(t)

def picture(job):
    key, i, span = job
    P = PARTS[key]; t = i / FPS; dur = (P["n"] + P["hold"]) / FPS
    im = Image.open(os.path.join(RAW, "%04d.png" % (P["first"] + min(i, P["n"] - 1)))).convert("RGB")
    if i >= P["n"]:                                   # the title card lingers on a slow push in
        w, h = im.size; z = 1 + .03 * (i - P["n"] + 1) / P["hold"]; dw, dh = w * (1 - 1 / z) / 2, h * (1 - 1 / z) / 2
        im = im.crop((dw, dh, w - dw, h - dh))
    im = im.resize((W, PH), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 55, 2))
    a = glow(im) * VIG
    k = smooth(P["titleat"] - .15, P["titleat"] + .35, t)
    a = a * (1 - SHADE * .62 * k)
    if key == "out":
        for when, amt, fall in ((.62, .45, 7), (4.2, .1, 6)):
            if t >= when: a = a * (1 + amt * math.exp(-(t - when) * fall))
        a = np.minimum(a, 255)
    a = a * (smooth(0, .35, t) * (1 - smooth(dur - (.22 if key == "in" else .55), dur + .02, t)))
    cv = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    cv.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (0, TOPY))
    text(cv, P["label"], 32, 19, .6 * window(t, .3, dur - .15), track=9, fill=P["labelc"])
    text(cv, P["line"], H - TOPY + 28, 30, window(t, *span), "DejaVuSerif.ttf", P["linec"])
    k = smooth(P["titleat"], P["titleat"] + .3, t) * (1 - smooth(dur - .18, dur, t))
    s = 1 + .22 * (1 - smooth(P["titleat"], P["titleat"] + .3, t))
    text(cv, P["title"], TOPY + PH - 118, int(P["tsize"] * s), k, track=7, glowc=P["glowc"], fill=P["titlec"])
    text(cv, P["sub"], TOPY + PH - 40, 17, k, track=5, fill=(235, 250, 245))
    cv.convert("RGB").save(os.path.join(FIN, key, "%04d.jpg" % i), quality=94)

# ---------------------------------------------------------------- sound
class Mix:
    def __init__(self, dur, seed):
        self.dur = dur; self.N = int(SR * (dur + .5)); self.rng = np.random.default_rng(seed)
        self.dry = np.zeros((self.N, 2), np.float32); self.wet = np.zeros((self.N, 2), np.float32)
    def put(self, at, x, gain=1.0, pan=0.0, rev=0.25):
        i = int(at * SR)
        if i >= self.N or i < 0: return
        x = x[: self.N - i]
        st = np.stack([x * math.cos((pan + 1) * math.pi / 4), x * math.sin((pan + 1) * math.pi / 4)], 1) * gain * 1.41
        self.dry[i:i + len(x)] += st; self.wet[i:i + len(x)] += st * rev
    def noise(self, d, lo=20, hi=12000, soft=0.15):
        n = int(d * SR); X = np.fft.rfft(self.rng.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR)
        X *= 1 / (1 + np.exp(np.clip(-(f - lo) / (lo * soft + 1), -40, 40))) / (1 + np.exp(np.clip((f - hi) / (hi * soft + 1), -40, 40)))
        y = np.fft.irfft(X, n); return (y / (np.abs(y).max() + 1e-9)).astype(np.float32)

def tt(d): return np.arange(int(d * SR)) / SR
def env(d, a=.01, r=None, curve=None):
    t = tt(d); e = np.minimum(1, t / max(a, 1e-4))
    if curve: e *= np.exp(-t * curve)
    if r: e *= np.clip((d - t) / r, 0, 1)
    return e.astype(np.float32)
def sine(f, d):
    t = tt(d); ph = 2 * np.pi * np.cumsum(np.broadcast_to(f, t.shape)) / SR; return np.sin(ph).astype(np.float32)

def buzz(m, at, d, g=1.0):
    """A phone buzzing on a heap of other phones."""
    t = tt(d); x = np.tanh(3.5 * np.sin(2 * np.pi * 168 * t)) * (.65 + .35 * np.sign(np.sin(2 * np.pi * 31 * t)))
    m.put(at, x.astype(np.float32) * env(d, .012, .04), .2 * g, 0, .12)
    m.put(at, m.noise(d, 2000, 7000) * (np.abs(np.sin(2 * np.pi * 31 * t))).astype(np.float32) * env(d, .012, .04), .07 * g, .1, .2)
def ping(m, at, f, g=1.0, pan=0.0):                 # a soft two-note notification of our own
    for k, (mul, dl) in enumerate(((1.0, 0), (1.5, .065))):
        d = .5; x = sine(f * mul, d) + .3 * sine(f * mul * 2.76, d) * env(d, .001, None, 18)
        m.put(at + dl, x * env(d, .003, .05, 11), .1 * g, pan, .45)
def bell(m, at, f, g=1.0, d=2.4, pan=0.0):          # music box
    x = sine(f, d) + .35 * sine(f * 3.0, d) * env(d, .001, None, 5) + .15 * sine(f * 5.04, d) * env(d, .001, None, 11)
    m.put(at, x * env(d, .003, .2, 2.4), .12 * g, pan, .6)
def boom(m, at, g=1.0, low=48, d=1.8, pan=0.0):
    t = tt(d); f = low * (1 + 1.6 * np.exp(-t * 14))
    m.put(at, np.tanh(sine(f, d) * 1.8) * env(d, .004, .2, 2.6), .7 * g, pan, .18)
    m.put(at, m.noise(.45, 30, 900) * env(.45, .003, .05, 9), .4 * g, pan, .35)
def whoosh(m, at, d, g=1.0, lo=200, hi=3000, pan=0.0):
    e = np.sin(np.pi * np.clip(tt(d) / d, 0, 1)) ** 2
    m.put(at, m.noise(d, lo, hi, .5) * e.astype(np.float32), g, pan, .35)
def pad(m, at, d, notes, g=1.0, a=.8, r=1.0, bright=4):
    t = tt(d)
    for k, f in enumerate(notes):
        for det, pan in ((-.004, -.6), (.004, .6)):
            ff = f * (1 + det)
            x = sum(np.sin(2 * np.pi * ff * h * t + m.rng.uniform(0, 6)) / h ** 1.8 for h in range(1, bright + 1)).astype(np.float32)
            x *= 1 + .14 * np.sin(2 * np.pi * (.23 + k * .07) * t).astype(np.float32)
            m.put(at, x * env(d, a, r), .04 * g, pan, .45)
def drip(m, at, f, pan, g=1.0):
    d = .16; t = tt(d); m.put(at, sine(f * (1 + 1.2 * t / d), d) * env(d, .002, .03, 24), .09 * g, pan, .95)
def rattle(m, at, d, dens, g=1.0, pan=0.0):         # screens clattering over each other
    for _ in range(int(d * dens)):
        o = m.rng.uniform(0, d); ln = m.rng.uniform(.008, .03); f = m.rng.uniform(1800, 5200)
        x = (sine(f, ln) * .5 + m.noise(ln, 1500, 9000)) * env(ln, .001, None, 160)
        m.put(at + o, x, g * m.rng.uniform(.04, .16), pan + m.rng.uniform(-.6, .6), .4)

def sound_in(m):
    d = m.dur; t = tt(d)
    # the cave: a low breath of air and water falling somewhere
    m.put(0, m.noise(d, 60, 380, .6) * np.interp(t, [0, 2.4, 4.5, 6.0, 7.0, 9, d], [.06, .09, .16, .03, .14, .2, .1]).astype(np.float32), .6, 0, .3)
    for at, f, pan in ((.15, 1500, -.6), (1.2, 1900, .5), (2.1, 1300, .2), (6.05, 1700, -.4)): drip(m, at, f, pan)
    # one tiny buzz in the dark
    buzz(m, .55, .5, 1.3); ping(m, .66, 880, .9); buzz(m, 1.45, .35, 1.1)
    # the glow spreads: pings running over the hoard, quicker and quicker
    scale = (523.3, 587.3, 698.5, 784, 880, 1046.5, 1174.7, 1396.9, 1568)
    for k in range(46):
        u = (k / 46) ** .72
        ping(m, 2.35 + u * 2.1 + m.rng.uniform(0, .05), scale[(k * 4) % len(scale)] * (2 if k % 11 == 0 else 1), .25 + .35 * u, m.rng.uniform(-.9, .9))
    pad(m, 2.3, 3.7, [73.4, 110, 146.8], 1.3, 1.6, .5, 5)
    # something moves underneath
    d2 = 1.75; t2 = tt(d2)
    m.put(4.3, m.noise(d2, 35, 240) * (env(d2, .5, .4) * (1 + .7 * np.sin(2 * np.pi * 2.6 * t2))).astype(np.float32), .42, 0, .25)
    m.put(4.45, m.noise(1.3, 500, 2600, .5) * (env(1.3, .4, .5) * (.5 + .5 * np.sin(2 * np.pi * 5 * tt(1.3)))).astype(np.float32), .13, -.3, .45)
    rattle(m, 4.4, 1.5, 55, 1.0)
    boom(m, 4.55, .45, 42, 1.4); boom(m, 5.2, .55, 40, 1.4)
    # the quiet beat: the head rises, a heartbeat, the eyes
    rattle(m, 5.9, .5, 50, .9)
    for a in (6.12, 6.3): boom(m, a, .25, 46, .5)
    bell(m, 6.66, 1318.5, 1.5, 1.8, -.2); bell(m, 6.69, 1975.5, 1.0, 1.6, .2); boom(m, 6.66, .45, 36, 1.4)
    # up out of the hoard, wings open
    boom(m, 7.1, 1.0, 38, 2.2); rattle(m, 7.05, 1.0, 90, 1.5); whoosh(m, 7.0, .9, .35, 150, 2200)
    for k, a in enumerate((7.75, 8.05, 8.35)): whoosh(m, a, .42, .34 + .05 * k, 180, 1700, (-1) ** k * .5)
    pad(m, 7.0, 1.9, [73.4, 87.3, 110, 146.8], 1.7, .6, .35, 6)
    # it draws breath: the cave goes quiet and air is pulled in
    d3 = .8; t3 = tt(d3)
    m.put(7.8, m.noise(d3, 250, 3200, .5) * ((t3 / d3) ** 2.2 * np.clip((d3 - t3) / .05, 0, 1)).astype(np.float32), .34, 0, .1)
    m.put(7.8, sine(60 + 150 * (t3 / d3) ** 2, d3) * ((t3 / d3) ** 2 * np.clip((d3 - t3) / .05, 0, 1)).astype(np.float32), .14, 0, .1)
    bell(m, 8.3, 2093, .8, .5)
    after_roar(m)

def roar(m):
    """The roar itself, laid on after the cave mix so that the silence before it stays silent."""
    d = 2.2; t = tt(d); n = len(t)
    shape = np.interp(t, [0, .05, .25, .9, 1.25, 1.6, d], [0, 1, .95, .85, 1.0, .55, 0]).astype(np.float32)
    out = np.zeros(n, np.float32)
    for f_base, bend, wob, gain in ((58, 24, 17, 1.0), (87.5, 34, 23, .7), (131, 55, 31, .45)):      # three throats at once
        f = f_base + bend * np.interp(t, [0, .18, .8, d], [0, 1, .55, -.2]) + 4 * np.sin(2 * np.pi * wob * t) + 2.5 * m.noise(d, 5, 40)
        ph = 2 * np.pi * np.cumsum(f) / SR
        v = sum(np.sin(ph * h) / h ** .8 * (1.0 + 2.4 * math.exp(-((h * f_base - 560) / 200) ** 2) + 1.6 * math.exp(-((h * f_base - 1150) / 300) ** 2)) for h in range(1, int(3600 / f_base)))
        out += (v / np.abs(v).max() * gain).astype(np.float32)
    rough = (1 + .55 * np.sin(2 * np.pi * 27 * t) + .45 * m.noise(d, 15, 80)).astype(np.float32)
    growl = np.tanh(out * rough * 2.6) * shape
    rasp = m.noise(d, 600, 5200, .4) * (shape * (.7 + .3 * np.abs(np.sin(2 * np.pi * 37 * t)))).astype(np.float32)
    sub = np.tanh(sine(31 + 26 * np.exp(-t * 3.5), d) * 2.4) * np.interp(t, [0, .02, 1.2, d], [0, 1, .6, 0]).astype(np.float32)
    return growl * .62 + rasp * .26 + sub * .5

def after_roar(m):
    scale = (523.3, 587.3, 698.5, 784, 880, 1046.5, 1174.7, 1396.9, 1568)
    # the shockwave: phones leaving the floor, then the wings
    boom(m, 9.82, 1.25, 30, 1.4); whoosh(m, 9.7, .7, .55, 100, 2400); rattle(m, 9.85, 1.2, 130, 1.8)
    for a in (9.9, 10.0): whoosh(m, a, .3, .6, 150, 2600, (a - 9.95) * 10)
    for k in range(46):
        u = k / 46
        ping(m, 10.12 + u * 1.0, scale[m.rng.integers(len(scale))] * (2 if k % 5 == 0 else 1), .55 - .25 * u, m.rng.uniform(-1, 1))
    # its name
    boom(m, 10.2, .9, 44, 1.0)
    pad(m, 10.15, 1.6, [73.4, 110, 146.8, 174.6, 220], 1.7, .03, .4, 6)
    for i, n in enumerate((587.3, 698.5, 880, 1174.7)): bell(m, 10.2 + i * .09, n, 1.0, 1.5, -.5 + i * .33)

def sound_out(m):
    d = m.dur; t = tt(d)
    m.put(0, m.noise(d, 60, 340, .6) * np.interp(t, [0, 1.5, 4, d], [.14, .1, .05, .04]).astype(np.float32), .55, 0, .3)
    # the last blow: a clear bright strike
    whoosh(m, .12, .52, .5, 700, 9000, .5)
    boom(m, .62, 1.2, 40, 2.0)
    for i, n in enumerate((1046.5, 1318.5, 1568, 2093)): bell(m, .62 + i * .03, n, 1.2, 1.8, -.4 + i * .27)
    d2 = .8; t2 = tt(d2); f = 210 * np.exp(-t2 * 1.1) + 9 * np.sin(2 * np.pi * 9 * t2); ph = 2 * np.pi * np.cumsum(f) / SR
    m.put(.72, np.tanh(sum(np.sin(ph * h) / h for h in range(1, 9))).astype(np.float32) * env(d2, .08, .35), .24, 0, .4)
    # screens going out, one little falling note each; it gets smaller
    notes = (1568, 1396.9, 1174.7, 1046.5, 880, 784, 698.5, 587.3, 523.3, 440, 392, 349.2, 293.7)
    for k in range(34):
        u = k / 34
        f0 = notes[min(len(notes) - 1, int(u * len(notes)))]
        d3 = .2; x = sine(f0 * (1 - .22 * tt(d3) / d3), d3) * env(d3, .003, .04, 16)
        m.put(1.45 + u * 2.2 + m.rng.uniform(0, .05), x, .09, m.rng.uniform(-.9, .9), .5)
    d4 = 2.3; t4 = tt(d4)
    m.put(1.55, sine(520 * np.exp(-t4 * .8), d4) * env(d4, .3, .7), .075, 0, .5)
    pad(m, 1.4, 2.9, [87.3, 130.8, 174.6], .8, .6, 1.0, 3)
    # the timer comes back
    whoosh(m, 4.0, 1.1, .12, 600, 5000, -.4)
    for i, n in enumerate((523.3, 659.3, 784, 1046.5)): bell(m, 4.18 + i * .12, n, 1.25, 2.4, -.5 + i * .2)
    pad(m, 3.9, 4.6, [130.8, 196, 261.6, 329.6], 1.05, 1.0, 1.4, 3)
    # candle light and a music-box lullaby
    for _ in range(46):
        o = m.rng.uniform(4.1, d - .2); ln = m.rng.uniform(.004, .012)
        m.put(o, m.noise(ln, 1500, 8000) * env(ln, .001, None, 250), m.rng.uniform(.015, .06), .35, .2)
    for at, n in ((5.25, 784), (5.62, 659.3), (5.99, 523.3), (6.45, 587.3), (6.82, 659.3), (7.3, 523.3)):
        bell(m, at, n, .85, 2.0, .15)
    bell(m, 6.9, 261.6, .8, 1.6, -.2); bell(m, 6.9, 392, .6, 1.6, .2)
    for a in (6.2, 7.45):                                     # two small sleepy breaths
        m.put(a, m.noise(.8, 200, 900, .5) * (np.sin(np.pi * tt(.8) / .8) ** 2).astype(np.float32), .07, -.1, .3)

def make_sound(key, path):
    P = PARTS[key]; dur = (P["n"] + P["hold"]) / FPS
    m = Mix(dur, 11 if key == "in" else 23)
    (sound_in if key == "in" else sound_out)(m)
    ir_n = int(2.6 * SR); out = m.dry.copy()                  # a stone cave around everything
    for ch in range(2):
        ir = m.noise(2.6, 150, 5500) * np.exp(-tt(2.6) * 2.4).astype(np.float32); ir[: int(.022 * SR)] = 0
        ir /= np.sqrt((ir ** 2).sum())
        size = 1 << int(np.ceil(np.log2(m.N + ir_n)))
        out[:, ch] += np.fft.irfft(np.fft.rfft(m.wet[:, ch], size) * np.fft.rfft(ir, size), size)[:m.N].astype(np.float32) * .6
    out = out[: int(dur * SR)]
    out = np.tanh(out * 1.1); out /= np.abs(out).max() / .9
    if key == "in":
        tm = np.arange(len(out)) / SR
        hush = np.clip((tm - 8.55) / .08, 0, 1) * np.clip((8.79 - tm) / .02, 0, 1)      # a short silence
        under = np.clip((tm - 8.75) / .05, 0, 1) * np.clip((10.1 - tm) / .3, 0, 1)      # everything else stands back
        out *= ((1 - .93 * hush) * (1 - .5 * under) * .62).astype(np.float32)[:, None]
        big = roar(m); i = int(8.79 * SR); big = big[: len(out) - i]
        room = np.zeros(len(out), np.float32); room[i:i + len(big)] = big
        out += room[:, None] * .9
        for delay, g, side in ((.11, .22, 0), (.19, .16, 1), (.31, .1, 0)):              # off the cave walls
            k = int(delay * SR); out[k:, side] += room[:-k] * g
        out = np.tanh(out * 1.25); out /= np.abs(out).max() / .97
    v = voice(P["voice"])
    if v is not None:
        i = int(P["at"] * SR); v = v[: len(out) - i]
        duck = np.ones(len(out), np.float32)
        t = np.arange(len(out)) / SR; a, b = P["at"], P["at"] + spoken(v)
        duck -= .68 * (np.clip((t - a + .18) / .18, 0, 1) * np.clip((b + .3 - t) / .3, 0, 1)).astype(np.float32)
        out *= duck[:, None]
        out[i:i + len(v)] += (v * .86)[:, None]
        out /= max(1.0, np.abs(out).max() / .95)
    fade = int(SR * (.25 if key == "in" else .7))
    out[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)[:, None]
    out *= .68                                              # headroom, so the encoder never clips
    with wave.open(path, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes())
    print(key, "sound ok, voice:", "yes" if v is not None else "NO", flush=True)

def make(key):
    P = PARTS[key]; os.makedirs(os.path.join(FIN, key), exist_ok=True); os.makedirs(DEST, exist_ok=True)
    wav = os.path.join(HERE, "sound_%s.wav" % key); make_sound(key, wav)
    span = caption_span(P)
    from multiprocessing import Pool
    with Pool(4) as pool: pool.map(picture, [(key, i, span) for i in range(P["n"] + P["hold"])])
    out = os.path.join(DEST, "dragon-%s.mp4" % key)
    for crf in (24, 26, 28):
        subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", os.path.join(FIN, key, "%04d.jpg"), "-i", wav,
                               "-c:v", "libx264", "-preset", "slow", "-crf", str(crf), "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-shortest", out])
        if os.path.getsize(out) < 3_900_000: break
    print(out, os.path.getsize(out), "crf", crf, flush=True)

if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) > 1 else "both"
    for key in (("in", "out") if what == "both" else (what,)): make(key)
