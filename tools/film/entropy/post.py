"""Finishing: glow, movie bars, captions, titles, and a soundtrack made from scratch. python post.py [picture|sound|encode|all]"""
import os, sys, math, wave, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "raw"); FIN = os.path.join(HERE, "fin"); os.makedirs(FIN, exist_ok=True)
VOICES = os.path.join(HERE, "..", "voices")
CUT = os.path.join(HERE, "..", "..", "..", "assets", "cutscenes")
FPS, ENT_F, DEF_F, HOLD = 24, 256, 178, 24
ENT_HOLD = 8                                       # the entrance holds its last picture a moment, so the voice can finish
ENT = ENT_F / FPS
EL = (ENT_F + ENT_HOLD) / FPS                      # length of the entrance film
DEF = (DEF_F + HOLD) / FPS
FONT = "/usr/share/fonts/truetype/dejavu/"
W, H = 1280, 720
PH = 536                                           # picture height between the bars
TOPY = (H - PH) // 2

def font(n, s): return ImageFont.truetype(FONT + n, s)
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def smooth(a, b, x):
    u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u)
def window(t, a, b, fi=.25, fo=.3): return smooth(a, a + fi, t) * (1 - smooth(b - fo, b, t))

# ---------------------------------------------------------------- picture
yy, xx = np.mgrid[0:PH, 0:W]
VIG = (1 - 0.4 * np.clip((((xx - W / 2) / (W * .62)) ** 2 + ((yy - PH / 2) / (PH * .72)) ** 2), 0, 1) ** 1.4).astype(np.float32)[..., None]

def glow(im):
    a = np.asarray(im, np.float32)
    hot = np.clip((a.max(axis=2) - 190) / 65, 0, 1)[..., None] * a
    small = Image.fromarray(hot.astype(np.uint8)).resize((W // 4, PH // 4), Image.BILINEAR)
    g1 = np.asarray(small.filter(ImageFilter.GaussianBlur(3)).resize((W, PH), Image.BILINEAR), np.float32)
    g2 = np.asarray(small.filter(ImageFilter.GaussianBlur(14)).resize((W, PH), Image.BILINEAR), np.float32)
    add = g1 * .32 + g2 * .42
    return 255 - (255 - a) * (255 - np.clip(add, 0, 255)) / 255

def text(layer, s, y, size, alpha, name="DejaVuSans-Bold.ttf", fill=(255, 255, 255), track=0, glowc=None, shadow=False):
    if alpha <= 0.01: return layer
    f = font(name, size)
    widths = [f.getlength(c) + track for c in s]; total = sum(widths) - track
    t = Image.new("RGBA", layer.size, (0, 0, 0, 0)); d = ImageDraw.Draw(t)
    x = (W - total) / 2
    for c, w in zip(s, widths):
        d.text((x, y), c, font=f, fill=(*fill, int(255 * alpha))); x += w
    if shadow:
        sh = Image.new("RGBA", layer.size, (6, 8, 24, 0)); sh.putalpha(t.getchannel("A").filter(ImageFilter.GaussianBlur(5)).point(lambda v: min(255, int(v * 2.6))))
        layer.alpha_composite(sh)
    if glowc:
        halo = Image.new("RGBA", layer.size, (*glowc, 0)); halo.putalpha(t.getchannel("A").filter(ImageFilter.GaussianBlur(9)).point(lambda v: min(255, int(v * 2.0))))
        layer.alpha_composite(halo)
    layer.alpha_composite(t)
    return layer

def picture(i):
    """Frame i of the whole film: entrance first, then the defeat."""
    ent = i < ENT_F + ENT_HOLD
    t = i / FPS
    if not ent: i -= ENT_HOLD
    u = i / FPS - ENT
    f = min(i, ENT_F - 1 if ent else ENT_F + DEF_F - 1)
    im = Image.open(os.path.join(RAW, "%04d.png" % f)).convert("RGB")
    zoom = 1 + max(0, i - f) / HOLD * .02
    if zoom > 1:
        w, h = im.size; dw, dh = w * (1 - 1 / zoom) / 2, h * (1 - 1 / zoom) / 2
        im = im.crop((dw, dh, w - dw, h - dh))
    im = im.resize((W, PH), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 60, 2))
    a = glow(im) * VIG
    white = 0.0
    for when, amt, fall in ((7.2, .18, 10), (ENT + .62, .2, 9)):
        tw = t if ent else u + ENT
        if tw >= when and (ent == (when < ENT)): white = max(white, amt * math.exp(-(tw - when) * fall))
    a = a + (np.array([235, 240, 255] if ent else [255, 236, 190], np.float32) - a) * white
    dark = smooth(-.12, .4, t) * (1 - .8 * smooth(EL - .2, EL, t)) if ent else smooth(-.1, .2, u)
    a = a * dark
    cv = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    cv.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (0, TOPY))
    cap = H - TOPY + 30
    it = "DejaVuSerif.ttf"
    if ent:
        text(cv, "ENTRANCE", 32, 19, .6 * window(t, .3, EL - .2), track=9, fill=(150, 215, 255))
        text(cv, "One loose page…", cap, 28, window(t, .6, 2.5), it, (206, 226, 245))
        text(cv, "“Your notes fly with ME now!”", cap, 28, window(t, 7.4, EL - .1), it, (160, 232, 255))
        k = window(t, 9.45, EL + 1, .2, .2)
        s = 1 + .25 * (1 - smooth(9.45, 9.75, t))
        text(cv, "THE SCATTERSTORM", TOPY + PH - 120, int(58 * s), k, track=9, glowc=(30, 150, 255), shadow=True)
        text(cv, "THE BOSS OF SCATTERED NOTES", TOPY + PH - 42, 18, k, track=6, fill=(214, 240, 255), shadow=True)
    else:
        text(cv, "DEFEAT", 32, 19, .6 * window(u, .2, 40), track=9, fill=(255, 214, 130))
        text(cv, "“File… me…”", cap, 28, window(u, 1.65, 4.25), it, (160, 232, 255))
        text(cv, "Every page flies home.", cap, 28, window(u, 4.4, 6.2), it, (255, 228, 170))
        k = smooth(6.35, 6.75, u)
        text(cv, "BOSS DEFEATED", TOPY + PH - 120, int(58 * (1 + .2 * (1 - k))), k, track=12, fill=(255, 238, 196), glowc=(230, 120, 20), shadow=True)
        text(cv, "EVERY PAGE HAS ITS PLACE", TOPY + PH - 44, 18, k, track=6, fill=(255, 244, 222), shadow=True)
    cv.convert("RGB").save(os.path.join(FIN, "%04d.jpg" % (i if ent else i + ENT_HOLD)), quality=94)

# ---------------------------------------------------------------- sound
SR = 44100
rng = np.random.default_rng(11)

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
def hz(midi): return 440 * 2 ** ((midi - 69) / 12)

class Track:
    def __init__(self, dur):
        self.dur = dur; self.n = int(SR * (dur + .5))
        self.dry = np.zeros((self.n, 2), np.float32); self.wet = np.zeros((self.n, 2), np.float32)
    def put(self, at, x, gain=1.0, pan=0.0, rev=0.25):
        i = max(0, int(at * SR))
        if i >= self.n: return
        x = x[: self.n - i]; pan = clamp(pan, -1, 1)
        st = np.stack([x * math.cos((pan + 1) * math.pi / 4), x * math.sin((pan + 1) * math.pi / 4)], 1) * gain * 1.41
        self.dry[i:i + len(x)] += st; self.wet[i:i + len(x)] += st * rev
    def boom(self, at, g=1.0, low=48, d=1.8, pan=0):
        t = tt(d); f = low * (1 + 1.6 * np.exp(-t * 14))
        self.put(at, np.tanh(sine(f, d) * 1.8) * env(d, .004, .2, 2.6), .6 * g, pan, .18)
        self.put(at, noise(.45, 30, 900) * env(.45, .003, .05, 9), .4 * g, pan, .35)
    def thunder(self, at, g=1.0, pan=0):
        self.put(at + .03, noise(.3, 900, 9000) * env(.3, .002, .05, 16), .32 * g, pan, .5)
        d = 2.2; roll = (1 + .7 * noise(d, 2, 14)).astype(np.float32)
        self.put(at + .08, noise(d, 25, 260) * roll * env(d, .02, .5, 1.6), .5 * g, pan * .6, .4)
    def flick(self, at, g=1.0, pan=0):                      # one sheet of paper turning over
        ln = rng.uniform(.03, .08)
        self.put(at, noise(ln, 1500, rng.uniform(5000, 10000), .4) * (np.abs(np.sin(2 * np.pi * rng.uniform(18, 40) * tt(ln)))).astype(np.float32) * env(ln, .004, .02), g, pan, .25)
    def pluck(self, at, midi, g=1.0, pan=0, d=.6):          # a wooden mallet
        f = hz(midi)
        x = sine(f, d) * env(d, .002, .05, 7) + .35 * sine(f * 3.93, d) * env(d, .001, None, 22) + .12 * sine(f * 9.2, d) * env(d, .001, None, 45)
        self.put(at, x, .17 * g, pan, .45)
    def bell(self, at, f, g=1.0, d=2.6, pan=0):
        x = sine(f, d) + .5 * sine(f * 2.01, d) * env(d, .001, None, 2) + .25 * sine(f * 3.02, d) * env(d, .001, None, 4)
        self.put(at, x * env(d, .003, .2, 2.0), .1 * g, pan, .7)
    def pad(self, at, d, notes, g=1.0, a=.8, r=1.0, bright=4):
        t = tt(d)
        for k, m in enumerate(notes):
            f = hz(m)
            for det, pan in ((-.0035, -.6), (.0035, .6)):
                ff = f * (1 + det)
                x = sum(np.sin(2 * np.pi * ff * h * t + rng.uniform(0, 6)) / h ** 1.7 for h in range(1, bright + 1)).astype(np.float32)
                x *= 1 + .12 * np.sin(2 * np.pi * (.2 + k * .07) * t).astype(np.float32)
                self.put(at, x * env(d, a, r), .032 * g, pan, .45)
    def whoosh(self, at, d, g=1.0, lo=200, hi=3000, pan=0, pan2=None):
        e = (np.sin(np.pi * np.clip(tt(d) / d, 0, 1)) ** 2).astype(np.float32)
        x = noise(d, lo, hi, .5) * e
        if pan2 is None: self.put(at, x, g, pan, .35)
        else:
            n = 12; L = len(x) // n
            for k in range(n):
                seg = np.zeros_like(x); seg[k * L:(k + 1) * L] = x[k * L:(k + 1) * L]
                self.put(at, seg, g, pan + (pan2 - pan) * k / (n - 1), .35)
    def chirp(self, at, d, f0, f1, g=1.0, pan=0, vib=28, depth=.05):   # the bird's voice: a bright whistle
        t = tt(d); k = t / d
        f = (f0 + (f1 - f0) * np.sin(np.pi * np.clip(k, 0, 1) * .8)) * (1 + depth * np.sin(2 * np.pi * vib * t))
        ph = 2 * np.pi * np.cumsum(f) / SR
        x = (np.sin(ph) + .4 * np.sin(2 * ph) + .18 * np.sin(3 * ph)).astype(np.float32)
        self.put(at, x * env(d, .02, d * .35), .16 * g, pan, .5)
    def mix(self, path, voices, fade_out=.6):
        ir_n = int(2.0 * SR); out = self.dry.copy()
        for ch in range(2):
            ir = noise(2.0, 120, 6000) * np.exp(-tt(2.0) * 3.0).astype(np.float32); ir[: int(.018 * SR)] = 0
            ir /= np.sqrt((ir ** 2).sum())
            size = 1 << int(np.ceil(np.log2(self.n + ir_n)))
            tail = np.fft.irfft(np.fft.rfft(self.wet[:, ch], size) * np.fft.rfft(ir, size), size)[: self.n]
            out[:, ch] += tail.astype(np.float32) * .5
        out = out[: int(self.dur * SR)]
        out = np.tanh(out * 1.1); out /= np.abs(out).max() / .9
        for at, name in voices:
            v = load_voice(name)
            if v is None: print("no voice", name); continue
            i = int(at * SR); v = v[: len(out) - i]
            duck = np.ones(len(out), np.float32)
            a, b = max(0, i - int(.15 * SR)), min(len(out), i + len(v) + int(.2 * SR))
            duck[a:b] = .34
            k = int(.12 * SR); duck = np.convolve(duck, np.ones(k, np.float32) / k, "same").astype(np.float32)
            duck[:k] = duck[k]; duck[-k:] = duck[-k - 1]
            out *= duck[:, None]
            out[i:i + len(v)] += v[:, None] * (.85 / (np.abs(v).max() + 1e-9))
            print("voice", name, "at", at, "lasts", round(len(v) / SR, 2))
        out = np.clip(out, -.98, .98)
        n = int(SR * fade_out); out[-n:] *= np.linspace(1, 0, n, dtype=np.float32)[:, None]
        with wave.open(path, "wb") as w:
            w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes())

def load_voice(name):
    p = os.path.join(VOICES, name)
    if not os.path.exists(p): return None
    raw = subprocess.check_output(["ffmpeg", "-loglevel", "error", "-i", p, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"])
    return np.frombuffer(raw, np.float32).copy()

def weather(T, gusts, levels, rain_pts, rain_levels):
    d = T.dur; t = tt(d)
    level = np.interp(t, gusts, levels).astype(np.float32)
    rain = np.interp(t, rain_pts, rain_levels).astype(np.float32)
    for pan, ph in ((-.7, 0), (.7, 2)):
        g = (1 + .45 * np.sin(2 * np.pi * .41 * t + ph) * np.sin(2 * np.pi * .17 * t)).astype(np.float32)
        T.put(0, noise(d, 160, 1200, .6) * level * g, .55, pan, .12)
        T.put(0, noise(d, 2500, 9000, .3) * rain, .2, pan, .05)

def sound_in():
    T = Track(EL)
    weather(T, [0, 2.2, 2.6, 4.6, 6.15, 6.35, 7.15, 7.25, 8.6, 9.4, EL], [.07, .1, .28, .5, .45, .03, .02, .5, .22, .14, .14],
            [0, 2.3, 6.15, 6.35, 7.15, 7.25, EL], [.3, .5, .5, .04, .04, .45, .3])
    T.thunder(.45, .5, -.5); T.thunder(1.75, .35, .4); T.thunder(2.55, 1.0, -.3); T.thunder(3.55, .7, .5); T.thunder(4.85, 1.1, .2); T.thunder(5.55, 1.3, -.2)
    # one page: rustle, flutter, and three lonely notes
    for k in range(34):
        a = .45 + k * .055 + rng.uniform(-.02, .02); T.flick(a, .1 + .25 * smooth(.4, 1.8, a), .2 * math.sin(k * .7))
    for a, m in ((.35, 74), (.95, 81), (1.55, 77), (1.95, 84)): T.pluck(a, m, .8, rng.uniform(-.3, .3), .9)
    T.pad(0, 2.7, [38, 45], 1.0, 1.0, .4)
    # the whirlwind: scattered mallets speeding up, paper everywhere, a rising drone
    T.boom(2.55, .8, 40, 2.2)
    T.pad(2.4, 3.9, [38, 45, 50, 53], 1.7, 1.2, .25, 6)
    a = 2.45; scale = [62, 65, 67, 69, 72, 74, 77, 79, 81, 84]
    while a < 6.1:
        T.pluck(a, int(rng.choice(scale)), .55 + .5 * smooth(2.5, 6, a), rng.uniform(-.9, .9))
        a += max(.075, .26 - (a - 2.4) * .055) * rng.uniform(.7, 1.35)
    for k in range(260):
        a = 2.3 + 3.9 * rng.beta(1.8, 1.0); T.flick(a, rng.uniform(.06, .24), math.sin(a * 5 + k % 3))
    d = 3.9; t = tt(d); swirl = (.55 + .45 * np.sin(2 * np.pi * np.cumsum(1.2 + 3.5 * t / d) / SR)).astype(np.float32)
    T.put(2.3, noise(d, 300, 1900, .5) * swirl * ((t / d) ** 1.3).astype(np.float32) * env(d, .1, .06), .36, 0, .3)
    T.boom(4.85, .9, 36, 1.4); T.boom(5.55, 1.0, 33, 1.0)
    T.put(5.0, sine(hz(62) * (1 + .5 * (tt(1.2) / 1.2) ** 2), 1.2) * ((tt(1.2) / 1.2) ** 2).astype(np.float32) * env(1.2, .1, .03), .08, 0, .5)
    # the quiet beat: a heartbeat, two eyes
    for a in (6.32, 6.48): T.boom(a, .22, 46, .4)
    T.bell(6.66, hz(93), 1.3, 1.6, -.3); T.bell(6.7, hz(100), .8, 1.4, .3); T.pluck(6.66, 50, 1.2, 0, 1.0)
    T.put(6.85, noise(.35, 1000, 9000) * ((tt(.35) / .35) ** 3).astype(np.float32), .28, 0, .3)
    # out it bursts, cries, rolls past
    T.boom(7.2, 1.25, 36, 2.6); T.thunder(7.2, 1.1, 0); T.whoosh(7.18, .7, .8, 300, 6000)
    for k in range(90): T.flick(7.2 + rng.gamma(1.4, .14), rng.uniform(.08, .34), rng.uniform(-1, 1))
    T.chirp(7.32, .38, 900, 1900, 1.2, -.1); T.chirp(7.72, .55, 1100, 2300, 1.3, .1)
    T.whoosh(7.85, .95, 1.0, 150, 2600, -.6, .9)
    for a in (7.6, 8.0): T.whoosh(a, .3, .35, 200, 1500)
    T.pad(7.2, 1.7, [38, 50, 57, 62, 65], 1.5, .03, .5, 7)
    # the hero shot: wing beats, the theme, the title
    for a in (8.9, 9.4, 9.9, 10.4): T.whoosh(a, .34, .34, 90, 900)
    for i, m in enumerate((62, 69, 65, 74, 72, 77, 76, 81)): T.pluck(8.85 + i * .085, m, 1.2, -.6 + i * .17, .8)
    T.boom(9.45, 1.1, 40, 1.8); T.thunder(10.1, .45, .5)
    T.pad(9.45, 1.25, [38, 50, 57, 62, 66, 69], 2.0, .02, .5, 7)
    for n in (74, 81, 86): T.bell(9.45, hz(n), .9, 1.4, rng.uniform(-.5, .5))
    T.chirp(10.35, .28, 1300, 2000, .6, .2)
    T.mix(os.path.join(HERE, "in.wav"), [(7.4, "entropy_intro1.wav")], .25)

def shut_time(b): return 4.45 + b * .2

def sound_out():
    T = Track(DEF)
    weather(T, [0, .6, 3.0, 5.4, DEF], [.4, .3, .22, .02, .01], [0, 3.0, 5.0, DEF], [.36, .26, 0, 0])
    T.thunder(.12, .5, -.4); T.thunder(1.35, .4, .5)
    T.pad(0, 1.8, [38, 45, 50, 53], 1.2, .1, .5, 5)
    # the golden answer: a rising shimmer, then the hit
    d = .36; T.put(.28, sine(500 + 2400 * (tt(d) / d) ** 2, d) * env(d, .05, .03), .16, -.4, .5)
    T.whoosh(.25, .45, .55, 1500, 10000, -.7, .1)
    T.boom(.62, 1.0, 42, 1.8)
    for n in (76, 83, 88, 92): T.bell(.62, hz(n), 1.1, 2.0, rng.uniform(-.5, .5))
    T.chirp(.7, .5, 1900, 900, 1.0, 0, 20, .1)
    for k in range(40): T.flick(.66 + rng.gamma(1.4, .14), rng.uniform(.08, .28), rng.uniform(-1, 1))
    # dizzy: a woozy slide whistle and little stars
    d = 1.55; t = tt(d); f = 620 - 180 * t / d + 110 * np.sin(2 * np.pi * 2.7 * t)
    T.put(1.45, sine(f, d) * env(d, .2, .4), .075, 0, .45)
    for i in range(12): T.bell(1.55 + i * .12, hz((88, 92, 95)[i % 3]), .35, .5, math.sin(i * 1.6))
    # everything files itself: a tidy run of mallets, then each binder snaps and sings its note
    for i in range(130):
        a = 2.15 + (i / 130) * 2.45 + .7; T.flick(a, .17, -.6 + (i % 5) * .3)
        if i % 4 == 0: T.flick(a - .45, .14, rng.uniform(-.8, .8))
    for i in range(20): T.pluck(2.9 + i * .12, (60, 62, 64, 67, 69)[i % 5] + 12 * (i // 10), .5, -.6 + (i % 5) * .3)
    for i in range(7): T.bell(3.0 + i * .24 + .9, hz(96 + (i % 3) * 2), .35, .4, .7)
    for b, n in enumerate((60, 64, 67, 72, 76)):
        a = shut_time(b) + .02
        T.put(a, noise(.07, 300, 3500) * env(.07, .001, .01, 50), .55, -.6 + b * .3, .2)
        T.boom(a, .25, 80, .4, -.6 + b * .3)
        T.pluck(a, n + 12, 1.7, -.6 + b * .3, 1.0); T.bell(a, hz(n + 12), .9, 1.6, -.6 + b * .3)
    T.pad(3.0, 2.6, [48, 55, 64], .9, 1.2, .8)
    # calm evening
    T.pad(4.9, DEF - 4.9, [48, 55, 60, 64, 67, 71], 1.25, 1.4, 1.2, 4)
    for k in range(int((DEF - 5.4) / .42)):                 # crickets
        a = 5.4 + k * .42
        for j in range(3): T.put(a + j * .045, sine(4300, .028) * env(.028, .006, .008), .018, .55 if k % 2 else -.55, .3)
    T.chirp(5.65, .3, 700, 880, .45, .1, 9, .02); T.chirp(6.0, .42, 660, 780, .35, .1, 7, .02)
    for n in (72, 76, 79, 84): T.bell(6.35, hz(n), 1.0, 2.0, rng.uniform(-.5, .5))
    for i, m in enumerate((72, 76, 79, 84, 83, 79, 84)): T.pluck(6.45 + i * .2 + (.2 if i == 6 else 0), m, 1.1, -.3 + i * .1, 1.2)
    T.boom(6.38, .45, 60, 1.2)
    T.mix(os.path.join(HERE, "out.wav"), [(1.7, "entropy_fall.wav")], .8)

# ---------------------------------------------------------------- encode
def encode():
    os.makedirs(CUT, exist_ok=True)
    for name, start, count in (("in", 0, ENT_F + ENT_HOLD), ("out", ENT_F + ENT_HOLD, DEF_F + HOLD)):
        dst = os.path.join(CUT, "entropy-%s.mp4" % name)
        for crf in (24, 25, 26, 27, 28, 29):
            subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-start_number", str(start), "-i", os.path.join(FIN, "%04d.jpg"),
                                   "-i", os.path.join(HERE, name + ".wav"), "-frames:v", str(count), "-vf", "hqdn3d=1.5:1.5:4:4", "-c:v", "libx264", "-preset", "veryslow", "-crf", str(crf), "-pix_fmt", "yuv420p",
                                   "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", "-shortest", dst])
            if os.path.getsize(dst) < 3_900_000: break
        print(dst, os.path.getsize(dst), "crf", crf)

if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) > 1 else "all"
    if what in ("sound", "all"): sound_in(); sound_out(); print("sound ok")
    if what in ("picture", "all"):
        from multiprocessing import Pool
        with Pool(4) as p: p.map(picture, range(ENT_F + ENT_HOLD + DEF_F + HOLD))
        print("picture ok")
    if what in ("encode", "picture", "all"): encode()
