"""Finishing: glow, movie bars, captions, titles, light shafts, a soundtrack made from scratch and the boss's voice.
   FILM_WORK=<scratch folder> VOICES=<folder of examiner_*.wav> python post.py [picture|sound|both]"""
import os, sys, json, math, wave, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
WORK = os.environ.get("FILM_WORK") or os.path.join(HERE, "work")
VOICES = os.environ.get("VOICES") or os.path.join(HERE, "..", "voices")
RAW = os.path.join(WORK, "raw"); FIN = os.path.join(WORK, "fin"); CUTS = os.path.join(REPO, "assets", "cutscenes")
for d in (FIN, CUTS): os.makedirs(d, exist_ok=True)
FPS = 24
ENT, DEF = 10.25, 8.0                                  # rendered seconds
NE, ND = int(ENT * FPS), int(DEF * FPS)
HOLD_E, HOLD_D = 18, 24                               # the last picture is held, drifting in, under the title
STRIKE, STAMP_AT = 9.25, 3.85
HUSH, SWING, DESKCUT = 8.7, 9.08, 9.75
VOICE_IN, VOICE_OUT = 4.45, 4.75
FONT = "/usr/share/fonts/truetype/dejavu/"
W, H, PH = 1280, 720, 536
TOPY = (H - PH) // 2

def font(n, s): return ImageFont.truetype(FONT + n, s)
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def smooth(a, b, x):
    u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u)
def window(t, a, b, fi=.25, fo=.3): return smooth(a, a + fi, t) * (1 - smooth(b - fo, b, t))

# ---------------------------------------------------------------- picture
yy, xx = np.mgrid[0:PH, 0:W].astype(np.float32)
VIG = (1 - 0.45 * np.clip((((xx - W / 2) / (W * .62)) ** 2 + ((yy - PH / 2) / (PH * .72)) ** 2), 0, 1) ** 1.4).astype(np.float32)[..., None]

def glow(a, amount=1.0):
    hot = np.clip((a.max(axis=2) - 172) / 83, 0, 1)[..., None] * a
    small = Image.fromarray(hot.astype(np.uint8)).resize((W // 4, PH // 4), Image.BILINEAR)
    g1 = np.asarray(small.filter(ImageFilter.GaussianBlur(3)).resize((W, PH), Image.BILINEAR), np.float32)
    g2 = np.asarray(small.filter(ImageFilter.GaussianBlur(14)).resize((W, PH), Image.BILINEAR), np.float32)
    add = (g1 * .4 + g2 * .55) * amount
    return 255 - (255 - a) * (255 - np.clip(add, 0, 255)) / 255

def screen_add(a, mask, colour):
    add = mask[..., None] * np.array(colour, np.float32)
    return 255 - (255 - a) * (255 - np.clip(add, 0, 255)) / 255

def desk_shaft(a, pos, k):
    """A warm cone of lamplight falling on your desk."""
    px, py = pos[0] * W, pos[1] * PH
    down = np.clip(yy / max(py, 1), 0, 1)
    half = 14 + 62 * down
    m = np.exp(-((xx - px - (1 - down) * 40) / half) ** 2 * 1.6) * (.25 + .75 * down) * (yy < py + 6)
    pool = np.exp(-(((xx - px) / 92) ** 2 + ((yy - py - 6) / 30) ** 2))
    return screen_add(screen_add(a, m.astype(np.float32) * .26 * k, (255, 214, 150)), pool.astype(np.float32) * .4 * k, (255, 206, 130))

def sun_rays(a, pos, k):
    """Dawn light streaming out from behind the wall."""
    px, py = pos[0] * W / 4, pos[1] * PH / 4
    lum = a.mean(axis=2)
    near = np.exp(-(((xx - px * 4) / 420) ** 2 + ((yy - py * 4) / 250) ** 2))
    src = Image.fromarray((np.clip((lum - 150) / 90, 0, 1) * near * 255).astype(np.uint8)).resize((W // 4, PH // 4), Image.BILINEAR)
    acc = np.asarray(src, np.float32); z = src
    for i, s in enumerate((1.06, 1.14, 1.3, 1.62)):
        z = Image.blend(z, z.transform(z.size, Image.AFFINE, (1 / s, 0, px * (1 - 1 / s), 0, 1 / s, py * (1 - 1 / s)), Image.BILINEAR), .5)
    rays = np.asarray(z.filter(ImageFilter.GaussianBlur(1.2)).resize((W, PH), Image.BILINEAR), np.float32) / 255
    return screen_add(a, rays * .9 * k, (255, 196, 120))

def text(layer, s, y, size, alpha, name="DejaVuSans-Bold.ttf", fill=(255, 255, 255), track=0, glowc=None, cx=W / 2):
    if alpha <= 0.01: return
    f = font(name, size)
    widths = [f.getlength(c) + track for c in s]; total = sum(widths) - track
    t = Image.new("RGBA", layer.size, (0, 0, 0, 0)); d = ImageDraw.Draw(t)
    x = cx - total / 2
    for c, w in zip(s, widths):
        d.text((x, y), c, font=f, fill=(*fill, int(255 * alpha))); x += w
    if glowc:
        dark = Image.new("RGBA", layer.size, (0, 0, 0, 0)); dark.putalpha(t.getchannel("A").filter(ImageFilter.GaussianBlur(5)).point(lambda v: min(255, int(v * 1.6))))
        halo = Image.new("RGBA", layer.size, (*glowc, 0)); halo.putalpha(t.getchannel("A").filter(ImageFilter.GaussianBlur(14)).point(lambda v: min(255, int(v * 1.7))))
        layer.alpha_composite(halo); layer.alpha_composite(dark)
    layer.alpha_composite(t)

def rule(layer, cx, y, half, alpha):
    if alpha <= 0.01: return
    d = ImageDraw.Draw(layer)
    for i in range(int(half)):
        a = int(255 * alpha * (1 - i / half) ** .6)
        for x in (cx - i, cx + i): d.line([(x, y), (x, y + 1)], fill=(255, 206, 110, a))
    d.polygon([(cx - 6, y), (cx, y - 6), (cx + 6, y), (cx, y + 6)], fill=(255, 220, 140, int(255 * alpha)))

# first frame of each shot, so a frame that was never rendered is only ever made from its own shot
SHOTS = [0] + [math.ceil(x * FPS - 1e-6) for x in (2.5, 4.5, 5.9, 7.55, HUSH, SWING, DESKCUT, ENT, ENT + 2.1, ENT + 3.3, ENT + 4.6, ENT + 6.2)] + [NE + ND]

def have(i): return os.path.exists(os.path.join(RAW, "%04d.png" % i))
def read(i): return Image.open(os.path.join(RAW, "%04d.png" % i)).convert("RGB"), json.load(open(os.path.join(RAW, "%04d.json" % i)))
def load(i):
    if have(i): return read(i)
    lo = max(s for s in SHOTS if s <= i); hi = min(s for s in SHOTS if s > i)
    a = next((k for k in range(i - 1, lo - 1, -1) if have(k)), None); b = next((k for k in range(i + 1, hi) if have(k)), None)
    if a is None or b is None: return read(a if a is not None else b)
    ia, ma = read(a); ib, _ = read(b)
    return Image.blend(ia, ib, (i - a) / (b - a)), ma

def picture(job):
    part, n = job
    ent = part == "in"
    t = n / FPS
    last = (NE if ent else ND) - 1
    i = min(n, last) + (0 if ent else NE)
    im, meta = load(i)
    zoom = 1 + max(0, n - last) / (HOLD_E if ent else HOLD_D) * .03
    if zoom > 1:
        w, h = im.size; dw, dh = w * (1 - 1 / zoom) / 2, h * (1 - 1 / zoom) / 2
        im = im.resize((w, h), Image.LANCZOS, box=(dw, dh, w - dw, h - dh))
    im = im.resize((W, PH), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.4, 70, 2))
    a = np.asarray(im, np.float32)
    if ent and t >= DESKCUT:
        a = desk_shaft(a, meta["desk"], smooth(DESKCUT - .05, DESKCUT + .25, t))
    if not ent:
        k = smooth(6.25, 7.4, t)
        if k > 0: a = sun_rays(a, meta["sun"], k)
    a = glow(a) * VIG
    flashes = ((5.26, .1, 9, (255, 214, 120)), (7.18, .28, 7, (255, 220, 140)), (STRIKE, .14, 12, (255, 90, 110))) if ent else ((STAMP_AT, .16, 10, (255, 208, 110)), (6.2, .18, 3, (255, 196, 140)))
    for when, amt, fall, col in flashes:
        if t >= when:
            k = amt * math.exp(-(t - when) * fall)
            a = a + (np.array(col, np.float32) - a) * k
    if ent: a = a * smooth(0, .5, t) * (1 - .95 * window(t, 4.34, 4.68, .14, .2))
    else: a = a * smooth(0, .35, t)
    cv = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    cv.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (0, TOPY))
    cap = H - TOPY + 30
    it = "DejaVuSerif.ttf"
    if ent:
        text(cv, "ENTRANCE", 36, 18, .55 * window(t, .3, 4.4), track=9, fill=(190, 172, 255))
        text(cv, "“Begin. Show me what you truly understand.”", cap, 28, window(t, VOICE_IN, 8.95), it, (232, 222, 255))
        k = smooth(DESKCUT, DESKCUT + .22, t)
        s = 1 + .14 * (1 - k)
        cx = 310
        text(cv, "THE FINAL", TOPY + 150, int(58 * s), k, "DejaVuSerif-Bold.ttf", (255, 232, 180), 7, (110, 60, 220), cx)
        text(cv, "EXAMINER", TOPY + 224, int(66 * s), k, "DejaVuSerif-Bold.ttf", (255, 222, 150), 7, (110, 60, 220), cx)
        rule(cv, cx, TOPY + 316, 210 * k, k)
        text(cv, "THE LAST TEST OF THE YEAR", TOPY + 332, 18, smooth(DESKCUT + .15, DESKCUT + .4, t), fill=(226, 214, 255), track=4, glowc=(60, 30, 130), cx=cx)
    else:
        text(cv, "DEFEAT", 36, 18, .55 * window(t, .3, 3.2), track=9, fill=(255, 214, 130))
        text(cv, "“Class… dismissed…”", cap, 28, window(t, VOICE_OUT, 7.4), it, (255, 232, 190))
        k = smooth(7.05, 7.5, t)
        text(cv, "BOSS DEFEATED", TOPY + PH - 128, int(60 * (1 + .18 * (1 - k))), k, "DejaVuSerif-Bold.ttf", (255, 238, 196), 11, (210, 100, 10))
        rule(cv, W / 2, TOPY + PH - 50, 300 * k, k)
        text(cv, "YOU SHOWED WHAT YOU UNDERSTAND", TOPY + PH - 36, 17, smooth(7.4, 7.9, t), track=5, fill=(255, 246, 226), glowc=(120, 50, 10))
    cv.convert("RGB").save(os.path.join(FIN, "%s%04d.jpg" % (part, n)), quality=94)

# ---------------------------------------------------------------- sound
SR = 44100
rng = np.random.default_rng(12)
def tt(d): return np.arange(int(d * SR)) / SR
def noise(d, lo=20, hi=12000, soft=0.15):
    n = int(d * SR); X = np.fft.rfft(rng.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR)
    X *= 1 / (1 + np.exp(np.clip(-(f - lo) / (lo * soft + 1), -50, 50))) / (1 + np.exp(np.clip((f - hi) / (hi * soft + 1), -50, 50)))
    y = np.fft.irfft(X, n); return (y / (np.abs(y).max() + 1e-9)).astype(np.float32)
def env(d, a=.01, r=None, curve=None):
    t = tt(d); e = np.minimum(1, t / max(a, 1e-4))
    if curve: e *= np.exp(-t * curve)
    if r: e *= np.clip((d - t) / r, 0, 1)
    return e.astype(np.float32)
def sine(f, d):
    t = tt(d); ph = 2 * np.pi * np.cumsum(np.broadcast_to(f, t.shape)) / SR; return np.sin(ph).astype(np.float32)

class Mix:
    def __init__(self, dur):
        self.dur = dur; n = int(SR * (dur + 3))
        self.fx = np.zeros((n, 2), np.float32); self.mu = np.zeros((n, 2), np.float32); self.wet = np.zeros((n, 2), np.float32)
    def put(self, at, x, gain=1.0, pan=0.0, rev=0.25, bus="fx"):
        i = int(at * SR); dst = getattr(self, bus)
        if i >= len(dst): return
        x = x[: len(dst) - i]
        st = np.stack([x * math.cos((pan + 1) * math.pi / 4), x * math.sin((pan + 1) * math.pi / 4)], 1) * gain * 1.41
        dst[i:i + len(x)] += st; self.wet[i:i + len(x)] += st * rev

def boom(m, at, g=1.0, low=44, d=2.0, pan=0):
    t = tt(d); f = low * (1 + 1.6 * np.exp(-t * 14))
    m.put(at, np.tanh(sine(f, d) * 1.9) * env(d, .004, .3, 2.3), .7 * g, pan, .2)
    m.put(at, noise(.5, 30, 900) * env(.5, .003, .05, 9), .45 * g, pan, .4)
def timpani(m, at, f=73.4, g=1.0):
    d = 1.3; t = tt(d); fr = f * (1 + .06 * np.exp(-t * 20))
    x = sine(fr, d) + .5 * sine(fr * 1.5, d) * env(d, .001, None, 5) + .3 * sine(fr * 1.99, d) * env(d, .001, None, 8)
    m.put(at, x * env(d, .004, .2, 3.4), .3 * g, -.15, .45, "mu")
    m.put(at, noise(.09, 80, 1400) * env(.09, .001, None, 45), .18 * g, -.15, .4, "mu")
def bell(m, at, f, g=1.0, d=2.6, pan=0, bus="fx"):
    x = sine(f, d) + .55 * sine(f * 2.01, d) * env(d, .001, None, 2) + .3 * sine(f * 2.99, d) * env(d, .001, None, 4) + .15 * sine(f * 4.17, d) * env(d, .001, None, 6)
    m.put(at, x * env(d, .003, .2, 1.9), .11 * g, pan, .65, bus)
def chime(m, at, f, g=1.0, d=4.0):
    """A big tubular bell."""
    x = sum(sine(f * r, d) * env(d, .001, None, c) * a for r, a, c in ((.5, .5, .7), (1, 1, 1.0), (1.19, .45, 1.6), (1.5, .35, 2), (2.0, .6, 1.8), (2.74, .3, 3), (3.76, .18, 4)))
    m.put(at, x * env(d, .003, .4), .14 * g, 0, .6, "fx")
def clunk(m, at, g=1.0, f=180, pan=0):
    m.put(at, noise(.12, 300, 3500) * env(.12, .001, None, 45), .42 * g, pan, .6)
    m.put(at, sine(f, .25) * env(.25, .002, .05, 18), .3 * g, pan, .6)
    m.put(at + .02, sine(f * 8.3, .5) * env(.5, .002, .1, 10), .05 * g, pan, .7)
def tick(m, at, g=1.0, hi=True):
    m.put(at, noise(.035, 1800 if hi else 1200, 5500) * env(.035, .001, None, 140), .42 * g, .12, .5)
    m.put(at, sine(1900 if hi else 1500, .06) * env(.06, .001, None, 70), .07 * g, .12, .5)
def whoosh(m, at, d, g=1.0, lo=200, hi=3000, pan=0):
    e = np.sin(np.pi * np.clip(tt(d) / d, 0, 1)) ** 2
    m.put(at, noise(d, lo, hi, .5) * e.astype(np.float32), g, pan, .4)
def saw_voice(f, d, weights, vib=5.0, depth=.006, drift=0.0):
    t = tt(d); f_ = f * (1 + drift + depth * np.sin(2 * np.pi * vib * t + rng.uniform(0, 6)) * np.clip(t / .5, 0, 1))
    ph = 2 * np.pi * np.cumsum(f_) / SR + rng.uniform(0, 6)
    out = np.zeros_like(t)
    for h, w in weights: out += np.sin(ph * h) * w
    return out.astype(np.float32)
def formant(f):
    w = []
    for h in range(1, int(4200 / f) + 1):
        fr = h * f
        a = (math.exp(-((fr - 730) / 190) ** 2) + .55 * math.exp(-((fr - 1150) / 220) ** 2) + .2 * math.exp(-((fr - 2750) / 350) ** 2) + .1) / h ** .65
        w.append((h, a))
    n = sum(a * a for h, a in w) ** .5
    return [(h, a / n) for h, a in w]
def choir(m, at, d, notes, g=1.0, a=.5, r=.8):
    for k, f in enumerate(notes):
        w = formant(f)
        for j, pan in enumerate((-.75, -.25, .3, .8)):
            x = saw_voice(f, d, w, 4.6 + j * .35, .008, (j - 1.5) * .0028)
            m.put(at + j * .012, x * env(d, a, r), .026 * g, pan, .6, "mu")
def brass(m, at, d, notes, g=1.0, a=.12, r=.5):
    for f in notes:
        for det, pan in ((-.003, -.4), (.003, .4)):
            low = saw_voice(f, d, [(h, 1 / h) for h in range(1, 6)], 5.2, .003, det)
            high = saw_voice(f, d, [(h, 1 / h) for h in range(6, 16) if h * f < 6000] or [(6, .1)], 5.2, .003, det)
            e = env(d, a, r)
            m.put(at, np.tanh((low + high * env(d, a * 2.5, None) * .8) * .9) * e, .04 * g, pan, .4, "mu")
def strings(m, at, d, notes, g=1.0, a=.8, r=1.0):
    for k, f in enumerate(notes):
        for det, pan in ((-.004, -.7), (.004, .7), (0, 0)):
            x = saw_voice(f, d, [(h, 1 / h ** 1.5) for h in range(1, 9)], 5.6 + k * .1, .004, det)
            m.put(at, x * env(d, a, r), .022 * g, pan, .45, "mu")
def pluck(m, at, f, g=1.0, d=.3):
    x = saw_voice(f, d, [(h, 1 / h ** 1.3) for h in range(1, 10)], 0, 0)
    m.put(at, x * env(d, .008, .05, 9), .1 * g, 0, .3, "mu")
def rustle(m, at, g=1.0):
    d = .42; x = noise(d, 1500, 9000) * (np.abs(noise(d, 15, 60)) ** .8).astype(np.float32)
    m.put(at, x * (np.sin(np.pi * tt(d) / d) ** 1.5).astype(np.float32), .4 * g, .1, .3)
    m.put(at + .36, noise(.06, 600, 4000) * env(.06, .001, None, 70), .2 * g, -.2, .3)

D2, A2, Bb1, G2, A1, D3, F3, A3, Bb2, C3, E3, G3 = 73.42, 110.0, 58.27, 98.0, 55.0, 146.83, 174.61, 220.0, 116.54, 130.81, 164.81, 196.0

def sound_in():
    m = Mix((NE + HOLD_E) / FPS)
    # the empty hall at night
    m.put(0, noise(4.8, 80, 500, .6) * env(4.8, .8, .3), .06, 0, .3)
    strings(m, 0, 4.6, [D2, A2], .85, 1.2, .3)
    for i in range(9):
        at = .3 + i * .21
        clunk(m, at, 1.0 - i * .06, 190 - i * 7, -.5 + (i % 2))
        bell(m, at + .02, 293.66 * (1, 1.189, 1.335, 1.498, 1.782, 2, 2.378, 2.67, 2.997)[i], .8 - i * .03, 1.8, -.5 + (i % 2))
    # the shadow climbs the wall
    clunk(m, 2.58, 2.0, 95); boom(m, 2.6, .7, 40, 1.8)
    brass(m, 2.7, 1.85, [D2, D3], 1.0, 1.4, .1); brass(m, 3.45, 1.1, [Bb1 * 2, F3], 1.0, .8, .1)
    choir(m, 2.9, 1.65, [D3, F3], .8, 1.2, .1)
    for k in range(26):
        at = 3.0 + 1.5 * (k / 26) ** .8; timpani(m, at, D2, .12 + .55 * (k / 26) ** 2)
    m.put(2.6, noise(1.95, 25, 140) * env(1.95, 1.5, .08), .6, 0, .2)
    # nothing at all, then the eyes
    boom(m, 5.24, .55, 36, 1.8); bell(m, 5.24, 1174.7, 1.2, 2.4, -.2); bell(m, 5.3, 1760, .8, 2.0, .3)
    strings(m, 5.0, 2.2, [D2 / 2, D2], 1.1, .8, .3); choir(m, 5.3, 1.9, [D3], .55, 1.0, .4)
    # the clock lights, tick by tick, and the low strings begin to march
    scale = (293.66, 349.23, 392, 440, 523.25, 587.33)
    for i in range(24):
        at = 5.98 + i * .048
        tick(m, at, .55 + i * .025, i % 2 == 0); bell(m, at, scale[i % 6] * (1 + i // 6 * .5), .28 + i * .014, .7, math.sin(i / 24 * math.tau) * .8)
    for i in range(9):
        at = 6.0 + i * .2; pluck(m, at, (D2, D2, A2, D2, D2, F3 / 2, D2, A2, C3 / 2)[i], 1.6 + i * .12); pluck(m, at, (D3, D3, A3, D3, D3, F3, D3, A3, C3)[i], .7)
    chime(m, 7.18, 293.66, 1.6); boom(m, 7.18, .8, 36, 2.2); timpani(m, 7.18, D2, 1.3)
    choir(m, 7.15, 1.0, [D3, A3, 293.66, 349.23], 1.25, .12, .15); brass(m, 7.18, .9, [D2, A2, D3], 1.0, .06, .2)
    # the pen is raised
    choir(m, 8.0, .8, [A2, E3, A3, 277.18, 329.63], 1.3, .7, .04); brass(m, 8.0, .8, [A1, A2, E3], 1.3, .9, .03); strings(m, 7.9, .9, [A3, 277.18, 440], 1.2, 1.0, .03)
    for k in range(14): timpani(m, 7.75 + .95 * (1 - (1 - k / 14) ** 1.5), A1, .25 + k * .06)
    d = 1.05; t = tt(d)
    m.put(7.75, sine(160 + 1100 * (t / d) ** 2.4, d) * ((t / d) ** 2).astype(np.float32) * env(d, .1, .03), .12, 0, .5)
    m.put(7.75, noise(d, 900, 9000) * ((t / d) ** 3).astype(np.float32), .2, 0, .3)
    tick(m, 8.98, 1.3)
    whoosh(m, STRIKE - .18, .22, 1.4, 300, 6000, .3)
    # it comes down
    boom(m, STRIKE, 1.5, 30, 2.8); boom(m, STRIKE + .03, .8, 62, 1.0)
    m.put(STRIKE, noise(1.1, 700, 10000) * env(1.1, .002, .2, 5), .5, .15, .6)
    for k in range(60):
        o = rng.uniform(0, .55); m.put(STRIKE + o, noise(.02, 1500, 9000) * env(.02, .001, None, 160), rng.uniform(.08, .3) * (1 - o), rng.uniform(-1, 1), .4)
    whoosh(m, STRIKE + .02, .9, .55, 100, 1600)
    clunk(m, STRIKE + .28, 1.5, 120)
    brass(m, STRIKE + .25, 1.75, [D2, A2, D3, F3], 1.15, .25, .8); choir(m, STRIKE + .25, 1.75, [D3, A3, 293.66, 440], 1.25, .3, .9)
    chime(m, STRIKE + .3, 146.83, 1.7); bell(m, STRIKE + .34, 1174.7, .7, 2.0); timpani(m, STRIKE + .3, D2, 1.2)
    return m

def sound_out():
    m = Mix((ND + HOLD_D) / FPS)
    m.put(0, noise(3.7, 90, 420, .6) * env(3.7, .5, .4), .035, 0, .3)
    strings(m, 0, 2.2, [D3, A3], .28, .9, .9)
    for i, at in enumerate((.2, .72, 1.24, 1.76)): tick(m, at, 1.15, i % 2 == 0)
    rustle(m, .45, 1.8); rustle(m, 1.3, 1.8)
    tick(m, 2.3, 1.4, True); tick(m, 2.92, 1.4, False)                       # the long quiet beat
    whoosh(m, STAMP_AT - .16, .18, .9, 150, 3500)
    boom(m, STAMP_AT, 1.35, 40, 2.0); clunk(m, STAMP_AT, 2.2, 140)
    for i, f in enumerate((587.33, 739.99, 880, 1174.66, 1479.98, 1760)): bell(m, STAMP_AT + .03 + i * .055, f, 1.15, 2.6, -.6 + i * .24)
    for _ in range(70):
        o = rng.gamma(1.4, .14); bell(m, STAMP_AT + .05 + o, rng.uniform(2500, 6500), rng.uniform(.08, .3) * math.exp(-o * 2), .4, rng.uniform(-1, 1))
    strings(m, STAMP_AT, 1.5, [D3, A3, 369.99], 1.0, .25, .5)
    clunk(m, 5.0, 1.3, 110); m.put(5.0, noise(.09, 200, 2500) * env(.09, .001, None, 50), .5, -.2, .5)
    strings(m, 4.9, 1.0, [Bb2, F3, 293.66], 1.1, .4, .25); choir(m, 4.9, 1.0, [Bb2, D3, F3], .7, .5, .2)
    strings(m, 5.7, .75, [C3, G3, 329.63], 1.3, .25, .2); choir(m, 5.7, .75, [C3, E3, G3, 261.63], 1.0, .3, .15)
    for k in range(13): timpani(m, 5.65 + k * .044, D2, .1 + k * .04)
    # dawn
    end = m.dur - 6.2
    timpani(m, 6.2, D2, 1.3); boom(m, 6.2, .6, 46, 2.0); chime(m, 6.2, 293.66, 1.1)
    choir(m, 6.2, end, [D3, A3, 293.66, 369.99, 440], 1.3, .45, 1.1); strings(m, 6.2, end, [D2, A2, D3, 369.99], 1.3, .4, 1.1)
    brass(m, 6.2, 1.0, [D3, F3 * 1.0595, A3], .85, .3, .3); brass(m, 7.05, m.dur - 7.05, [D2, D3, A3, 369.99], 1.0, .1, 1.0)
    for i, f in enumerate((587.33, 739.99, 880, 1174.66, 880, 1174.66, 1479.98)): bell(m, 6.35 + i * .12, f, .75, 2.2, -.6 + i * .2)
    for f in (587.33, 880, 1174.66, 1479.98): bell(m, 7.08, f, .9, 3.0, rng.uniform(-.5, .5))
    timpani(m, 7.05, D2, 1.2)
    for _ in range(14):                                                        # birds at first light
        at = rng.uniform(6.6, 8.4); d = rng.uniform(.06, .13); t = tt(d); f0 = rng.uniform(2800, 4600)
        m.put(at, sine(f0 + rng.uniform(-900, 1200) * t / d, d) * np.sin(np.pi * t / d).astype(np.float32), .035, rng.uniform(-1, 1), .5)
    return m

def voice(name):
    path = os.path.join(VOICES, name)
    if not os.path.exists(path): print("NO VOICE", path); return None
    raw = subprocess.check_output(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"])
    x = np.frombuffer(raw, np.float32).copy(); x /= np.abs(x).max() + 1e-9
    return x

def finish(m, vname, vat, out, tail=.5, hush=()):
    n = int(m.dur * SR)
    v = voice(vname)
    duck = np.ones(len(m.mu), np.float32)
    if v is not None:
        level = np.zeros(len(m.mu), np.float32); i = int(vat * SR); seg = np.abs(v[: len(level) - i]); level[i:i + len(seg)] = seg
        k = int(.18 * SR); c = np.cumsum(np.concatenate([np.zeros(k // 2), level, np.zeros(k)]))
        e = (c[k:k + len(level)] - c[:len(level)]) / k
        duck = (1 - .62 * np.clip(e / .05, 0, 1)).astype(np.float32)
    bed = (m.mu + m.fx) * duck[:, None]
    wet = m.wet * duck[:, None]
    ir_n = int(3.0 * SR)
    mixv = bed.copy()
    for ch in range(2):
        ir = noise(3.0, 120, 6000) * np.exp(-tt(3.0) * 2.2).astype(np.float32); ir[: int(.022 * SR)] = 0
        ir /= np.sqrt((ir ** 2).sum())
        size = 1 << int(np.ceil(np.log2(len(bed) + ir_n)))
        rev = np.fft.irfft(np.fft.rfft(wet[:, ch], size) * np.fft.rfft(ir, size), size)[:len(bed)]
        mixv[:, ch] += rev.astype(np.float32) * .55
    mixv = mixv[:n]
    for a_, b_ in hush:
        e_ = np.ones(n, np.float32); i0, i1, f_ = int(a_ * SR), int(b_ * SR), int(.08 * SR)
        e_[i0:i0 + f_] = np.linspace(1, .12, f_); e_[i0 + f_:i1] = .12; mixv *= e_[:, None]
    mixv /= np.percentile(np.abs(mixv), 99.6) + 1e-9
    mixv = np.tanh(mixv * .85) * .82
    if v is not None:
        i = int(vat * SR); seg = v[: n - i]
        echo = np.zeros(len(seg) + int(.5 * SR), np.float32); echo[:len(seg)] += seg
        for delay, g in ((.071, .2), (.137, .14), (.233, .09), (.351, .05)):
            j = int(delay * SR); echo[j:j + len(seg)] += seg * g
        echo = echo[: n - i]
        mixv *= .8
        mixv[i:i + len(echo)] += echo[:, None] * .78
    mixv /= max(1.0, np.abs(mixv).max() / .95)
    f = int(SR * tail); mixv[-f:] *= np.linspace(1, 0, f, dtype=np.float32)[:, None]
    mixv[:int(SR * .02)] *= np.linspace(0, 1, int(SR * .02), dtype=np.float32)[:, None]
    with wave.open(out, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mixv * 32767).astype(np.int16).tobytes())

def sound():
    finish(sound_in(), "examiner_intro1.wav", VOICE_IN, os.path.join(WORK, "in.wav"), hush=((8.82, STRIKE - .17),))
    finish(sound_out(), "examiner_fall.wav", VOICE_OUT, os.path.join(WORK, "out.wav"), .9, hush=((3.42, STAMP_AT - .15),))

def encode(part):
    out = os.path.join(CUTS, "examiner-%s.mp4" % part)
    for crf in (24, 27, 30):
        subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", os.path.join(FIN, part + "%04d.jpg"), "-i", os.path.join(WORK, part + ".wav"),
                               "-c:v", "libx264", "-preset", "slow", "-crf", str(crf), "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-shortest", out])
        if os.path.getsize(out) < 4_000_000: break
    print(out, os.path.getsize(out), "crf", crf)

if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) > 1 else "both"
    if what in ("sound", "both"): sound(); print("sound ok")
    if what in ("picture", "both"):
        from multiprocessing import Pool
        with Pool(4) as p: p.map(picture, [("in", n) for n in range(NE + HOLD_E)] + [("out", n) for n in range(ND + HOLD_D)])
        print("picture ok"); encode("in"); encode("out")
