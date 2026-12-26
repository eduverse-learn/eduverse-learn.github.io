"""Finishing: light shafts, glow, movie bars, captions, titles, a soundtrack made from scratch, and the two videos.
   python post.py [picture|sound|encode|all]"""
import os, sys, math, wave, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
VOICES = os.path.join(HERE, "..", "voices")
RAW = os.path.join(HERE, "raw"); FIN = os.path.join(HERE, "fin")
FPS, ENT, DEF = 24, 10.5, 8.0
ENTF, DEFF = int(ENT * FPS), int(DEF * FPS)
PARTS = {"in": (0, ENTF, 12), "out": (ENTF, DEFF, 18)}          # first raw frame, how many, still frames held at the end
FONT = "/usr/share/fonts/truetype/dejavu/"
W, H, PH = 1280, 720, 536
TOPY = (H - PH) // 2
INTRO = "Every mistake of yours… I keep them ALL."
FALL = "Corrected… at last…"
AT_INTRO, AT_FALL = 4.5, 4.85
ROAR = 8.58
TRIM = {"kraken_intro1.wav": (.35, 4.0), "kraken_fall.wav": (.35, 3.0)}      # the spoken part of each file

def font(n, s): return ImageFont.truetype(FONT + n, s)
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def smooth(a, b, x):
    u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u)
def window(t, a, b, fi=.25, fo=.3): return smooth(a, a + fi, t) * (1 - smooth(b - fo, b, t))

def voice(name):
    p = os.path.join(VOICES, name)
    if not os.path.exists(p): return None
    raw = subprocess.check_output(["ffmpeg", "-loglevel", "error", "-i", p, "-f", "f32le", "-ac", "1", "-ar", "44100", "-"])
    x = np.frombuffer(raw, np.float32).copy()
    a, b = TRIM[name]; x = x[int(a * 44100):int(b * 44100)]
    f = min(len(x), 8820); x[-f:] *= np.linspace(1, 0, f, dtype=np.float32)
    return x / (np.abs(x).max() + 1e-9)
def voice_len(name, default):
    x = voice(name); return len(x) / 44100 if x is not None else default

# ---------------------------------------------------------------- picture
yy, xx = np.mgrid[0:PH, 0:W].astype(np.float32)
VIG = (1 - 0.45 * np.clip((((xx - W / 2) / (W * .62)) ** 2 + ((yy - PH / 2) / (PH * .72)) ** 2), 0, 1) ** 1.4).astype(np.float32)[..., None]
ANG = np.arctan2(xx - W * .56, yy + PH * .9)
FALLOFF = np.clip(1 - yy / (PH * 1.05), 0, 1) ** 1.5

def rays(a, t, amount, color):
    if amount <= 0: return a
    r = np.sin(ANG * 23 + t * .7) * np.sin(ANG * 37 - t * .45 + 1.3) + .6 * np.sin(ANG * 61 + t * 1.1 + 4)
    r = np.clip(r - .15, 0, 1) * FALLOFF * amount
    return a + (255 - a) * (r[..., None] * (np.array(color, np.float32) / 255))

def glow(im):
    a = np.asarray(im, np.float32)
    hot = np.clip((a.max(axis=2) - 185) / 70, 0, 1)[..., None] * a
    small = Image.fromarray(hot.astype(np.uint8)).resize((W // 4, PH // 4), Image.BILINEAR)
    g1 = np.asarray(small.filter(ImageFilter.GaussianBlur(3)).resize((W, PH), Image.BILINEAR), np.float32)
    g2 = np.asarray(small.filter(ImageFilter.GaussianBlur(14)).resize((W, PH), Image.BILINEAR), np.float32)
    return 255 - (255 - a) * (255 - np.clip(g1 * .34 + g2 * .42, 0, 255)) / 255

def text(layer, s, y, size, alpha, name="DejaVuSans-Bold.ttf", fill=(255, 255, 255), track=0, glowc=None):
    if alpha <= 0.01: return
    f = font(name, size)
    widths = [f.getlength(c) + track for c in s]; total = sum(widths) - track
    t = Image.new("RGBA", layer.size, (0, 0, 0, 0)); d = ImageDraw.Draw(t)
    x = (W - total) / 2
    for c, w in zip(s, widths):
        d.text((x, y), c, font=f, fill=(*fill, int(255 * alpha)), stroke_width=0); x += w
    if glowc:
        halo = Image.new("RGBA", layer.size, (*glowc, 0)); halo.putalpha(t.getchannel("A").filter(ImageFilter.GaussianBlur(9)).point(lambda v: min(255, int(v * 2.6))))
        layer.alpha_composite(halo)
    layer.alpha_composite(t)

def raw_frame(n):
    while n > 0 and not os.path.exists(os.path.join(RAW, "%04d.png" % n)): n -= 1
    return Image.open(os.path.join(RAW, "%04d.png" % n)).convert("RGB")

def shockwave(a, age, cx, cy, strength):
    """a ring that bends the water as it spreads, and speed lines of blur round the edges; the face stays sharp"""
    dx, dy = xx - cx, yy - cy; r = np.sqrt(dx * dx + dy * dy) + 1e-3
    R = 270 + age * 1500
    ring = np.exp(-((r - R) / (26 + age * 70)) ** 2) * strength * math.exp(-age * 2.6)
    d = ring * 22
    sx = np.clip(xx - dx / r * d, 0, W - 1).astype(np.int32); sy = np.clip(yy - dy / r * d, 0, PH - 1).astype(np.int32)
    a = a[sy, sx]
    push = strength * math.exp(-age * 3.2)
    if push > .03:
        base = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); acc = a.copy()
        for k in range(1, 5):
            z = 1 + .018 * k * push
            acc += np.asarray(base.transform((W, PH), Image.AFFINE, (1 / z, 0, cx - cx / z, 0, 1 / z, cy - cy / z), Image.BILINEAR), np.float32)
        m = np.clip((r - 290) / 320, 0, 1)[..., None]
        a = a * (1 - m) + (acc / 5) * m
    return a + (255 - a) * (np.clip(ring, 0, 1) * .3)[..., None] * (np.array((150, 215, 255), np.float32) / 255)

def picture(job):
    part, i = job
    first, count, hold = PARTS[part]
    t = i / FPS
    im = raw_frame(first + min(i, count - 1))
    zoom = 1 + max(0, i - count + 1) / hold * .025
    if zoom > 1:
        w, h = im.size; dw, dh = w * (1 - 1 / zoom) / 2, h * (1 - 1 / zoom) / 2
        im = im.crop((int(dw), int(dh), int(w - dw), int(h - dh)))
    im = im.resize((W, PH), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 60, 2))
    a = glow(im)
    if part == "in":
        amt = .16 * (1 - window(t, 6.8, 9.8, .15, .25))
        a = rays(a, t, amt, (90, 200, 255))
        for delay, st in ((0.0, 1.0), (.2, .6)):
            if 0 <= t - ROAR - delay < .9: a = shockwave(a, t - ROAR - delay, W * .5, PH * .55, st)
        flashes = ((7.47, .06, 9),)
        dark = smooth(-.3, .35, t)
    else:
        clear = smooth(4.7, 6.3, t)
        if t < 7.0: a = rays(a, t, .16 + .34 * clear, (int(90 + 165 * clear), int(200 + 30 * clear), int(255 - 85 * clear)))
        flashes = ((1.96, .04, 12), (2.48, .04, 12), (3.0, .05, 12), (7.0, .28, 7.0))
        dark = smooth(0, .25, t)
    a = a * VIG
    white = 0.0
    for when, amt, fall in flashes:
        if t >= when: white = max(white, amt * math.exp(-(t - when) * fall))
    if part == "out" and 6.75 < t < 7.0: white = max(white, smooth(6.8, 7.0, t) * .3)
    a = (a + (255 - a) * white) * dark
    cv = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    cv.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (0, TOPY))
    cap = H - TOPY + 28; it = "DejaVuSerif.ttf"
    if part == "in":
        text(cv, "ENTRANCE", 32, 19, .6 * window(t, .3, ENT + 1), track=9, fill=(140, 200, 255))
        text(cv, "One tiny sign goes missing…", cap, 28, window(t, .5, 2.5), it, (206, 230, 248))
        text(cv, "…and the ink swallows it.", cap, 28, window(t, 3.1, 4.6), it, (206, 230, 248))
        end = AT_INTRO + voice_len("kraken_intro1.wav", 3.9) + .4
        text(cv, "“" + INTRO + "”", cap, 28, window(t, AT_INTRO - .05, end), it, (150, 215, 255))
        k = smooth(9.68, 9.95, t); s = 1 + .25 * (1 - smooth(9.68, 10.0, t))
        if k > 0:                                                    # a soft dark band so the title reads
            band = np.zeros((PH, W), np.float32); band[PH - 190:] = np.linspace(0, 1, 190)[:, None] ** .7 * 175 * k
            sh = Image.new("RGBA", (W, PH), (2, 4, 20, 0)); sh.putalpha(Image.fromarray(band.astype(np.uint8))); cv.alpha_composite(sh, (0, TOPY))
        text(cv, "THE CARELESS KRAKEN", TOPY + PH - 118, int(58 * s), k, track=8, glowc=(70, 90, 255))
        text(cv, "THE BOSS OF CARELESS MISTAKES", TOPY + PH - 42, 17, k, track=6, fill=(196, 226, 255))
    else:
        text(cv, "DEFEAT", 32, 19, .6 * window(t, .2, 40), track=9, fill=(255, 214, 130))
        text(cv, "Check it. Mark it. Fix it.", cap, 28, window(t, 1.5, 3.4), it, (255, 228, 180))
        text(cv, "Every sign goes back where it belongs.", cap, 28, window(t, 3.5, 4.8), it, (255, 228, 180))
        text(cv, "“" + FALL + "”", cap, 28, window(t, AT_FALL, 7.1), it, (150, 215, 255))
        k = smooth(7.2, 7.65, t)
        if k > 0:
            band = np.zeros((PH, W), np.float32); band[PH - 180:] = np.linspace(0, 1, 180)[:, None] ** .7 * 150 * k
            sh = Image.new("RGBA", (W, PH), (20, 6, 12, 0)); sh.putalpha(Image.fromarray(band.astype(np.uint8))); cv.alpha_composite(sh, (0, TOPY))
        text(cv, "BOSS DEFEATED", TOPY + PH - 122, int(60 * (1 + .2 * (1 - k))), k, track=11, fill=(255, 240, 200), glowc=(210, 90, 10))
        text(cv, "EVERY MISTAKE LEAVES A CLUE", TOPY + PH - 46, 18, k, track=6, fill=(255, 248, 232), glowc=(90, 30, 10))
    d = os.path.join(FIN, part); os.makedirs(d, exist_ok=True)
    cv.convert("RGB").save(os.path.join(d, "%04d.jpg" % i), quality=93)

# ---------------------------------------------------------------- sound
SR = 44100
rng = np.random.default_rng(31)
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
    t = tt(d); return np.sin(2 * np.pi * np.cumsum(np.broadcast_to(f, t.shape)) / SR).astype(np.float32)

class Mix:
    def __init__(self, dur):
        self.dur = dur; self.n = int(SR * (dur + .5))
        self.dry = np.zeros((self.n, 2), np.float32); self.wet = np.zeros((self.n, 2), np.float32)
    def put(self, at, x, gain=1.0, pan=0.0, rev=0.3):
        i = int(at * SR)
        if i >= self.n or i < 0: return
        x = x[: self.n - i]; pan = clamp(pan, -1, 1)
        st = np.stack([x * math.cos((pan + 1) * math.pi / 4), x * math.sin((pan + 1) * math.pi / 4)], 1) * gain * 1.41
        self.dry[i:i + len(x)] += st; self.wet[i:i + len(x)] += st * rev

    # the instruments of the deep
    def bubble(self, at, f=500, g=.12, pan=0, d=.09):
        t = tt(d); self.put(at, sine(f * (1 + 2.2 * (t / d) ** 2), d) * env(d, .006, d * .5, 18), g, pan, .35)
    def bubbles(self, at, d, n, g=.1):
        for _ in range(n): self.bubble(at + rng.uniform(0, d), rng.uniform(220, 1100), g * rng.uniform(.3, 1), rng.uniform(-.9, .9), rng.uniform(.05, .13))
    def thump(self, at, g=1.0, low=46, d=1.4, pan=0):
        t = tt(d); f = low * (1 + 1.4 * np.exp(-t * 12))
        self.put(at, np.tanh(sine(f, d) * 1.7) * env(d, .005, .2, 2.8), .7 * g, pan, .2)
        self.put(at, noise(.4, 30, 600) * env(.4, .004, .05, 9), .4 * g, pan, .4)
    def marimba(self, at, f, g=1.0, pan=0):
        d = .7; x = sine(f, d) * env(d, .003, .1, 6) + .35 * sine(f * 3.93, d) * env(d, .002, .1, 16)
        self.put(at, x, .16 * g, pan, .45)
    def bell(self, at, f, g=1.0, d=2.4, pan=0):
        x = sine(f, d) + .45 * sine(f * 2.76, d) * env(d, .001, None, 3) + .2 * sine(f * 5.4, d) * env(d, .001, None, 6)
        self.put(at, x * env(d, .003, .25, 2.0), .11 * g, pan, .75)
    def sonar(self, at, f=880, g=1.0, pan=0):
        d = 1.4; x = sine(f, d) * env(d, .012, .3, 4.5)
        for k in range(3): self.put(at + k * .3, x, .13 * g * .45 ** k, pan * (-1) ** k, .8)
    def brass(self, at, d, notes, g=1.0, a=.06, r=.4, bright=9):
        t = tt(d)
        for k, f in enumerate(notes):
            for det, pan in ((-.004, -.5), (.004, .5)):
                ph = 2 * np.pi * f * (1 + det) * t + .25 * np.sin(2 * np.pi * 5.2 * t + k)
                x = sum(np.sin(ph * h + h) / h ** 1.15 for h in range(1, bright + 1)).astype(np.float32)
                self.put(at, x * env(d, a, r), .04 * g, pan, .4)
    def pad(self, at, d, notes, g=1.0, a=.8, r=1.0, bright=3, wobble=.9):
        t = tt(d)
        for k, f in enumerate(notes):
            for det, pan in ((-.004, -.7), (.004, .7)):
                ph = 2 * np.pi * f * (1 + det) * t + wobble * np.sin(2 * np.pi * (.45 + .11 * k) * t + det * 900)
                x = sum(np.sin(ph * h) / h ** 1.8 for h in range(1, bright + 1)).astype(np.float32)
                self.put(at, x * env(d, a, r), .05 * g, pan, .5)
    def slide(self, at, d, f0, f1, g=1.0, pan=0, vib=0):
        t = tt(d); f = f0 * (f1 / f0) ** (t / d) + vib * np.sin(2 * np.pi * 9 * t)
        x = (sine(f, d) + .3 * sine(f * 2, d)) * np.sin(np.pi * np.clip(t / d, 0, 1)).astype(np.float32) ** .7
        self.put(at, x, .12 * g, pan, .5)
    def whoosh(self, at, d, g=1.0, lo=150, hi=1800, pan=0):
        self.put(at, noise(d, lo, hi, .5) * (np.sin(np.pi * np.clip(tt(d) / d, 0, 1)) ** 2).astype(np.float32), g, pan, .4)

    def finish(self, path, speech=None, at=0.0):
        ir_n = int(2.8 * SR); out = self.dry.copy()
        for ch in range(2):
            ir = noise(2.8, 90, 3800) * np.exp(-tt(2.8) * 2.2).astype(np.float32); ir[: int(.024 * SR)] = 0
            ir /= np.sqrt((ir ** 2).sum())
            size = 1 << int(np.ceil(np.log2(self.n + ir_n)))
            out[:, ch] += np.fft.irfft(np.fft.rfft(self.wet[:, ch], size) * np.fft.rfft(ir, size), size)[:self.n].astype(np.float32) * .6
        out = out[: int(self.dur * SR)]
        out = np.tanh(out * 1.1); out *= .86 / np.abs(out).max()
        if speech is not None:                                        # music and effects make room for the boss
            i = int(at * SR); x = speech[: len(out) - i]
            duck = np.ones(len(out), np.float32)
            a, b = max(0, i - int(.2 * SR)), min(len(out), i + len(x) + int(.35 * SR))
            duck[a:b] = .4
            k = int(.18 * SR); duck = np.convolve(np.pad(duck, k, mode="edge"), np.ones(k) / k, mode="same")[k:-k].astype(np.float32)
            out *= duck[:, None]
            # a little water round the voice
            v = np.zeros(len(out), np.float32); v[i:i + len(x)] = x
            for delay, g in ((.055, .2), (.13, .12), (.23, .06)):
                n = int(delay * SR); v[i + n:] += x[: max(0, len(out) - i - n)][: len(v[i + n:])] * g if len(x) >= len(v[i + n:]) else np.pad(x, (0, len(v[i + n:]) - len(x))) * g
            out += (v * .8)[:, None]
        out = np.clip(out, -.98, .98)
        f = int(SR * .5); out[-f:] *= np.linspace(1, 0, f, dtype=np.float32)[:, None]
        with wave.open(path, "wb") as w:
            w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes())

def sea(m, d, level=1.0):
    t = tt(d)
    for pan, ph in ((-.8, 0), (.8, 2.1)):
        sw = (1 + .4 * np.sin(2 * np.pi * .23 * t + ph)).astype(np.float32)
        m.put(0, noise(d, 25, 210, .6) * sw * env(d, .8, .5), .2 * level, pan, .15)
    m.bubbles(0, d, int(d * 5), .045 * level)

def sound_in():
    m = Mix((ENTF + PARTS["in"][2]) / FPS); sea(m, m.dur)
    D2, F2, A2, Bb2, D3 = 73.4, 87.3, 110.0, 116.5, 146.8
    # one minus sign sinks
    m.pad(0, 3.2, [D2, A2], 1.0, 1.2, .8)
    for at, f in ((.25, 987.8), (1.35, 932.3)): m.sonar(at, f, 1.0, .5)
    m.slide(.35, 2.1, 1300, 520, .55, .1, 9)
    # it lands, the ink blooms
    m.thump(3.33, .8, 58, 1.0); m.marimba(3.33, 293.7, 1.4)
    m.whoosh(3.4, 1.5, .9, 60, 700); m.bubbles(3.4, 1.2, 45, .11)
    m.pad(3.3, 2.0, [D2, Bb2, D3 * 1.06], 1.5, .7, .5, 5, 2.4)
    # the tentacles rise, one at a time, over a creeping bass
    for k, at in enumerate(np.arange(4.3, 6.8, .25)):
        m.marimba(at, [D3, D3, F2 * 2, D3, A2, D3, Bb2, D3, A2 * .944, D3][k % 10] / 1.0, 1.2 + k * .07, -.2 + .4 * (k % 2))
    for i, t0 in enumerate((4.35, 4.65, 5.35, 5.65, 5.95, 6.2)):
        pan = (-.7, .7, -.9, .1, .9, -.3)[i]
        m.thump(t0, .55 + i * .07, 52 - i * 2, .9, pan)
        m.slide(t0 + .03, .55, 110 + 18 * i, 300 + 35 * i, .9, pan, 14)
        m.whoosh(t0 - .1, .7, .35, 120, 1300, pan); m.bubbles(t0, .5, 14, .1)
    # quiet... two heartbeats... the eye
    for at in (7.02, 7.22): m.thump(at, .42, 42, .45)
    m.slide(6.95, .55, 180, 720, .25)
    m.bell(7.47, 293.7, 2.6, 2.0); m.bell(7.47, 440 * .944, 1.4, 1.6, .3); m.thump(7.47, .8, 38, 1.2)
    m.whoosh(8.12, .46, .35, 500, 3500)                                    # one breath in
    # silence the hall for the quiet beat, then the roar
    g = np.interp(np.arange(m.n) / SR, [0, 7.95, 8.12, 8.52, 8.56, m.dur + 1], [1, 1, .07, .07, 1, 1]).astype(np.float32)[:, None]
    m.dry *= g; m.wet *= g
    R = ROAR
    m.thump(R, 1.9, 34, 2.4); m.thump(R + .03, 1.3, 62, 1.0); m.whoosh(R - .04, .8, 1.3, 80, 5000)
    m.put(R, noise(.9, 200, 7000) * env(.9, .004, .2, 4.0), .6, 0, .45); m.bubbles(R, 1.0, 70, .13)
    d = 1.3; t = tt(d)
    f0 = 118 + 55 * np.sin(np.pi * np.clip(t / d, 0, 1) ** .6) + 9 * np.sin(2 * np.pi * 14 * t)
    ph = 2 * np.pi * np.cumsum(f0) / SR
    for det, pan in ((1.0, -.4), (1.012, .4), (.5, 0)):
        saw = sum(np.sin(ph * det * h) / h * (1 + 2.8 * math.exp(-((h * 140 * det - 620) / 230) ** 2) + 1.4 * math.exp(-((h * 140 * det - 1250) / 320) ** 2)) for h in range(1, 26)).astype(np.float32)
        gurgle = (1 + .6 * np.sin(2 * np.pi * 27 * t + 3 * np.sin(2 * np.pi * 7 * t))).astype(np.float32)
        m.put(R, np.tanh(saw * gurgle * 1.2) * env(d, .035, .5), .46, pan, .35)
    m.brass(R, 1.0, [73.4, 146.8, 174.6, 220], 1.5, .02, .4)
    # the title
    m.thump(9.68, 1.1, 40, 1.6); m.brass(9.68, 1.3, [73.4, 146.8, 220, 293.7, 349.2], 1.2, .03, .6)
    m.bell(9.68, 587.3, 1.2, 1.3, -.3); m.bell(9.72, 880, .9, 1.2, .3)
    for k, at in enumerate(np.arange(9.68, 10.9, .2)): m.marimba(at, (146.8, 110, 174.6, 110)[k % 4], 1.3, (-1) ** k * .3)
    m.finish(os.path.join(HERE, "sound_in.wav"), voice("kraken_intro1.wav"), AT_INTRO)

def sound_out():
    m = Mix((DEFF + PARTS["out"][2]) / FPS); sea(m, 7.05)
    m.pad(0, 2.2, [73.4, 87.3, 103.8], 1.3, .2, .4, 5, 2.0)
    # the red pen swoops in
    m.whoosh(.2, 1.5, .8, 300, 4200, .6); m.slide(.3, 1.4, 240, 880, .7, .5)
    m.thump(1.72, .5, 55, .7)
    # three ticks, three notes up
    for k, (at, f) in enumerate(zip((1.9, 2.42, 2.94), (523.3, 659.3, 784.0))):
        for off, ln in ((0, .09), (.11, .19)):
            m.put(at + off, noise(ln, 1800, 7500) * (np.abs(np.sin(2 * np.pi * 26 * tt(ln))) ** .5).astype(np.float32) * env(ln, .008, .05), .22, (k - 1) * .5, .2)
        m.thump(at + .2, .55, 70, .5, (k - 1) * .5); m.bell(at + .26, f * 2, 1.7, 1.6, (k - 1) * .5); m.marimba(at + .26, f, 2.0, (k - 1) * .5)
    m.pad(1.8, 2.0, [130.8, 196.0, 261.6], .9, .5, .5)
    # the stolen symbols shoot home: each lands on the next note
    scale = (523.3, 587.3, 659.3, 784, 880, 1046.5, 1174.7, 1318.5)
    for k, f in enumerate(scale):
        t0 = 3.35 + k * .09
        m.whoosh(t0, .65, .16, 600, 6000, -.8 + k * .23); m.slide(t0, .72, 260 + k * 30, f, .45, -.8 + k * .23)
        m.marimba(t0 + .75, f, 2.2, -.8 + k * .23); m.bell(t0 + .75, f * 2, .7, 1.2, -.8 + k * .23)
    m.pad(3.4, 1.7, [146.8, 220, 293.7], 1.0, .5, .5)
    # quiet: it closes its eyes, and the water clears to a music box
    m.pad(4.75, 2.4, [130.8, 196, 246.9, 329.6], 1.1, 1.0, .7, 3, .5)
    for k, (at, f) in enumerate(((5.0, 1318.5), (5.35, 1174.7), (5.7, 1046.5), (6.05, 1568))): m.bell(at, f, 1.0, 1.8, -.3 + k * .2)
    # up to the light
    m.whoosh(5.95, 1.15, 1.0, 200, 5000); m.slide(6.0, 1.05, 200, 1050, .8)
    for k in range(14): m.bubble(6.0 + k * .07, 300 + k * 90, .11, (-1) ** k * .5)
    m.put(6.98, noise(1.1, 500, 9000) * env(1.1, .01, .3, 4.0), .5, 0, .5); m.thump(7.0, .8, 60, 1.2)
    # the surface: sun, small waves, a warm chord
    d = m.dur - 7.0; t = tt(d)
    for pan, p in ((-.7, 0), (.7, 2.4)):
        m.put(7.0, noise(d, 250, 2600, .6) * (.55 + .45 * np.sin(2 * np.pi * .8 * t + p)).astype(np.float32) * env(d, .4, .3), .09, pan, .2)
    m.pad(7.0, m.dur - 7.0, [130.8, 196, 261.6, 329.6, 392, 523.3], 1.6, .25, .8, 4, .3)
    for k, f in enumerate((523.3, 659.3, 784, 1046.5, 1318.5)): m.bell(7.2 + k * .12, f, 1.4, 1.8, -.5 + k * .25)
    m.brass(7.3, 1.4, [261.6, 329.6, 392], .7, .2, .6, 5)
    m.finish(os.path.join(HERE, "sound_out.wav"), voice("kraken_fall.wav"), AT_FALL)

def encode():
    dst = os.path.join(ROOT, "assets", "cutscenes"); os.makedirs(dst, exist_ok=True)
    for part in PARTS:
        subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", os.path.join(FIN, part, "%04d.jpg"), "-i", os.path.join(HERE, "sound_%s.wav" % part),
            "-c:v", "libx264", "-preset", "slow", "-crf", "24", "-maxrate", "2500k", "-bufsize", "5000k", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "144k", "-movflags", "+faststart", "-shortest",
            os.path.join(dst, "kraken-%s.mp4" % part)])

if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) > 1 else "all"
    if what in ("sound", "all"): sound_in(); sound_out(); print("sound ok, voices:", [voice(n) is not None for n in ("kraken_intro1.wav", "kraken_fall.wav")])
    if what in ("picture", "all"):
        from multiprocessing import Pool
        jobs = [(p, i) for p, (_, count, hold) in PARTS.items() for i in range(count + hold)]
        with Pool(4) as pool: pool.map(picture, jobs)
        print("picture ok")
    if what in ("encode", "all"): encode(); print("video ok")
