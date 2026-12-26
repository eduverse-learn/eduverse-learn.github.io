"""Finishing for the Shortcut Bot's films: glow, movie bars, captions, titles, a soundtrack made from scratch.
   python post.py            (FILM_WORK = where the rendered frames are)
The boss's voice is mixed in from tools/film/voices/spider_intro1.wav and spider_fall.wav when they exist."""
import os, math, wave, subprocess
import numpy as np
from multiprocessing import Pool
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.environ.get("FILM_WORK", HERE)
RAW = os.path.join(WORK, "raw")
OUT = os.path.join(HERE, "..", "..", "..", "assets", "cutscenes")
VOICES = os.environ.get("FILM_VOICES", os.path.join(HERE, "..", "voices"))
FPS, ENT, DEF = 24, 10.25, 7.75
HOLD = {"in": 18, "out": 18}                        # still frames on the title card (entrance 11 s, defeat 8.5 s)
N_ENT, N_ALL = int(ENT * FPS), int((ENT + DEF) * FPS)
PARTS = {"in": (0, N_ENT), "out": (N_ENT, N_ALL)}
FONT = "/usr/share/fonts/truetype/dejavu/"
W, H, PH = 1280, 720, 536
TOPY = (H - PH) // 2

def font(n, s): return ImageFont.truetype(FONT + n, s)
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def smooth(a, b, x):
    u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u)
def window(t, a, b, fi=.25, fo=.3): return smooth(a, a + fi, t) * (1 - smooth(b - fo, b, t))

# ---------------------------------------------------------------- the voice (decides how long captions stay)
SR = 44100
def voice(name):
    p = os.path.join(VOICES, "spider_%s.wav" % name)
    if not os.path.exists(p): return None
    raw = subprocess.check_output(["ffmpeg", "-loglevel", "error", "-i", p, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"])
    x = np.frombuffer(raw, np.float32).copy()
    loud = np.nonzero(np.abs(x) > .015)[0]
    if len(loud): x = x[max(0, loud[0] - 400): loud[-1] + 2000]
    return x / (np.abs(x).max() + 1e-9)
VOICE = {"in": voice("intro1"), "out": voice("fall")}
SAY = {"in": 3.85, "out": 4.2}                   # the entrance line is over before the quiet beat
def voice_span(part):
    """when the voice starts and ends; a long line starts a little earlier so it finishes in the film"""
    v = VOICE[part]; at = SAY[part]
    length = len(v) / SR if v is not None else 2.3
    total = (PARTS[part][1] - PARTS[part][0] + HOLD[part]) / FPS
    at = max(.5, min(at, total - length - .2))
    return at, at + length

# ---------------------------------------------------------------- picture
yy, xx = np.mgrid[0:PH, 0:W]
VIG = (1 - 0.45 * np.clip((((xx - W / 2) / (W * .62)) ** 2 + ((yy - PH / 2) / (PH * .72)) ** 2), 0, 1) ** 1.4).astype(np.float32)[..., None]

def glow(im):
    a = np.asarray(im, np.float32)
    hot = np.clip((a.max(axis=2) - 165) / 80, 0, 1)[..., None] * a
    small = Image.fromarray(hot.astype(np.uint8)).resize((W // 4, PH // 4), Image.BILINEAR)
    g1 = np.asarray(small.filter(ImageFilter.GaussianBlur(3)).resize((W, PH), Image.BILINEAR), np.float32)
    g2 = np.asarray(small.filter(ImageFilter.GaussianBlur(15)).resize((W, PH), Image.BILINEAR), np.float32)
    return 255 - (255 - a) * (255 - np.clip(g1 * .38 + g2 * .55, 0, 255)) / 255

def text(layer, s, y, size, alpha, name="DejaVuSans-Bold.ttf", fill=(255, 255, 255), track=0, glowc=None, dx=0):
    if alpha <= 0.01: return
    f = font(name, size)
    widths = [f.getlength(c) + track for c in s]; total = sum(widths) - track
    t = Image.new("RGBA", layer.size, (0, 0, 0, 0)); d = ImageDraw.Draw(t)
    x = (W - total) / 2 + dx
    for c, w in zip(s, widths):
        d.text((x, y), c, font=f, fill=(*fill, int(255 * alpha))); x += w
    if glowc:
        dark = Image.new("RGBA", layer.size, (0, 0, 8, 0)); dark.putalpha(t.getchannel("A").filter(ImageFilter.GaussianBlur(14)).point(lambda v: min(225, int(v * 2.6))))
        layer.alpha_composite(dark)
        halo = Image.new("RGBA", layer.size, (*glowc, 0)); halo.putalpha(t.getchannel("A").filter(ImageFilter.GaussianBlur(8)).point(lambda v: min(255, int(v * 2.0))))
        layer.alpha_composite(halo)
    layer.alpha_composite(t)

def shift(a, px):
    """red and blue pull apart: the look of a glitching screen"""
    if px < 1: return a
    b = a.copy(); b[..., 0] = np.roll(a[..., 0], px, 1); b[..., 2] = np.roll(a[..., 2], -px, 1); return b

def ripple(a, k):
    """a ring that starts at the floor in front of the boss and rushes out past the lens"""
    dx, dy = xx - W / 2, (yy - PH * .92) * 1.7
    r = np.sqrt(dx * dx + dy * dy) + 1e-3
    d = (r - (60 + 1350 * k)) / 46
    ring = np.exp(-d * d) * (1 - k) ** .7
    push = 20 * ring * -d * 2.3
    sx = np.clip(xx + dx / r * push, 0, W - 1).astype(np.int32)
    sy = np.clip(yy + dy / r * push / 1.7, 0, PH - 1).astype(np.int32)
    b = a[sy, sx]
    return b + (255 - b) * (ring * .3)[..., None] * np.array((1.0, .75, .95), np.float32)

def picture(job):
    part, i = job
    a0, a1 = PARTS[part]; n = a1 - a0
    t = i / FPS
    f = a0 + min(i, n - 1)
    im = Image.open(os.path.join(RAW, "%04d.png" % f)).convert("RGB")
    zoom = 1 + max(0, i - n + 1) / HOLD[part] * .022
    if zoom > 1:
        w, h = im.size; dw, dh = w * (1 - 1 / zoom) / 2, h * (1 - 1 / zoom) / 2
        im = im.crop((dw, dh, w - dw, h - dh))
    im = im.resize((W, PH), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 55, 2))
    a = glow(im) * VIG
    rng = np.random.default_rng(f)
    flashes = ((2.12, .18, 11, (180, 220, 255)), (7.85, .14, 9, (255, 90, 80)), (9.16, .05, 9, (255, 170, 200))) if part == "in" else \
              ((1.75, .14, 10, (255, 190, 120)), (2.65, .12, 10, (150, 220, 255)), (3.45, .2, 8, (255, 200, 150)), (5.12, .3, 6, (255, 238, 210)))
    for when, amt, fall, col in flashes:
        if t >= when:
            k = amt * math.exp(-(t - when) * fall)
            a = a + (np.array(col, np.float32) - a) * k
    if part == "in" and 9.15 <= t < 9.75:                    # the shockwave of the stomp bends the picture
        a = ripple(a, (t - 9.15) / .6)
    if part == "in":
        if 8.3 <= t < 8.75:                                  # the scan line crosses your screen
            y = int(smooth(8.3, 8.75, t) * (PH - 8))
            a[max(0, y - 3):y + 4] = a[max(0, y - 3):y + 4] * .25 + np.array((90, 255, 200), np.float32) * .75
        a *= smooth(0, .45, t)
    else:
        g = window(t, 1.6, 3.6, .1, .1)
        if g > 0:
            kick = g * (1.0 if (int(t * 12) % 5 in (0, 3)) else .25)
            a = shift(a, int(kick * 5))
            for _ in range(int(kick * 4)):
                y = int(rng.integers(0, PH - 30)); hh = int(rng.integers(3, 22)); a[y:y + hh] = np.roll(a[y:y + hh], int(rng.integers(-36, 36) * kick), 1)
        a *= smooth(0, .25, t)
        lift = window(t, 3.4, 4.05, .2, .05)                 # keep the powered-down bot readable
        if lift > 0: a = 255 * (np.clip(a, 0, 255) / 255) ** (1 - .25 * lift)
        a *= 1 - window(t, 4.0, 4.3, .14, .14) * .9          # blink to black between scenes
        a *= 1 - window(t, 4.96, 5.24, .14, .14) * .55
    cv = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    cv.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (0, TOPY))
    at, end = voice_span(part)
    cap = H - TOPY + 30
    it = "DejaVuSerif.ttf"
    total = (n + HOLD[part]) / FPS
    last = min(end + .6, total + 1)
    if part == "in":
        text(cv, "ENTRANCE", 32, 19, .6 * window(t, .3, total + 1), track=9, fill=(160, 190, 255))
        text(cv, "Built to do your homework for you…", cap, 28, window(t, .6, min(3.5, at)), it, (200, 212, 245))
        text(cv, "“Press my buttons. Thinking not required.”", cap, 28, window(t, at - .1, last), it, (150, 255, 220))
        k = smooth(9.75, 10.0, t)
        if k > 0:
            s = 1 + .3 * (1 - k)
            text(cv, "THE SHORTCUT BOT", TOPY + PH - 126, int(60 * s), k, track=9, glowc=(235, 20, 130))
            text(cv, "COPYING WITHOUT UNDERSTANDING", TOPY + PH - 48, 19, k, track=6, fill=(190, 240, 255), glowc=(0, 90, 160))
    else:
        text(cv, "DEFEAT", 32, 19, .6 * window(t, .2, total + 1), track=9, fill=(255, 214, 130))
        text(cv, "A question it cannot copy.", cap, 28, window(t, .5, 2.9), it, (255, 228, 170))
        text(cv, "“Rebooting… as a student…”", cap, 28, window(t, at - .1, max(last, 6.3)), it, (150, 255, 220))
        k = smooth(6.75, 7.15, t)
        if k > 0:
            text(cv, "BOSS DEFEATED", TOPY + PH - 126, int(58 * (1 + .25 * (1 - k))), k, track=12, fill=(255, 236, 190), glowc=(255, 140, 20))
            text(cv, "UNDERSTANDING BEATS COPYING", TOPY + PH - 48, 19, k, track=6, fill=(255, 244, 222), glowc=(150, 80, 0))
    cv.convert("RGB").save(os.path.join(WORK, "fin_" + part, "%04d.jpg" % i), quality=94)

# ---------------------------------------------------------------- sound
rng = np.random.default_rng(10)
class Track:
    def __init__(self, dur):
        self.dur = dur; self.n = int(SR * dur)
        self.dry = np.zeros((self.n, 2), np.float32); self.wet = np.zeros((self.n, 2), np.float32)
    def put(self, at, x, gain=1.0, pan=0.0, rev=0.2):
        i = int(at * SR)
        if i >= self.n or i < 0: return
        x = x[: self.n - i]
        st = np.stack([x * math.cos((pan + 1) * math.pi / 4), x * math.sin((pan + 1) * math.pi / 4)], 1).astype(np.float32) * gain * 1.41
        self.dry[i:i + len(x)] += st; self.wet[i:i + len(x)] += st * rev
    def mix(self):
        out = self.dry.copy(); size = 1 << int(np.ceil(np.log2(self.n + int(1.4 * SR))))
        for ch in range(2):
            ir = noise(1.4, 150, 7000) * np.exp(-tt(1.4) * 4.2).astype(np.float32); ir[: int(.012 * SR)] = 0
            ir /= np.sqrt((ir ** 2).sum())
            out[:, ch] += np.fft.irfft(np.fft.rfft(self.wet[:, ch], size) * np.fft.rfft(ir, size), size)[:self.n].astype(np.float32) * .5
        return out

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
def phase(f, d):
    t = tt(d); return 2 * np.pi * np.cumsum(np.broadcast_to(f, t.shape)) / SR
def sine(f, d): return np.sin(phase(f, d)).astype(np.float32)
def square(f, d, harm=9):
    p = phase(f, d); return sum(np.sin(p * h) / h for h in range(1, harm + 1, 2)).astype(np.float32)
def saw(f, d, harm=10):
    p = phase(f, d); return sum(np.sin(p * h) / h for h in range(1, harm + 1)).astype(np.float32)
def hz(m): return 440 * 2 ** ((m - 69) / 12)

def beep(s, at, m, d=.07, g=.07, pan=0): s.put(at, square(hz(m), d) * env(d, .002, .02), g, pan, .15)
def boom(s, at, g=1.0, low=46, d=1.4):
    t = tt(d); f = low * (1 + 1.8 * np.exp(-t * 16))
    s.put(at, np.tanh(sine(f, d) * 2) * env(d, .003, .2, 3), .6 * g, 0, .15); s.put(at, noise(.3, 30, 1100) * env(.3, .002, .05, 14), .35 * g, 0, .3)
def clank(s, at, g=1.0, base=600, pan=0):
    d = .8; x = sum(sine(base * m * (1 + rng.uniform(-.01, .01)), d) * a for m, a in ((1, 1), (2.76, .5), (5.4, .28), (8.9, .15)))
    s.put(at, x * env(d, .001, .1, 8), .13 * g, pan, .45); s.put(at, noise(.05, 800, 8000) * env(.05, .001, None, 80), .35 * g, pan, .3)
def servo(s, at, d, f0, f1, g=1.0, pan=0):
    f = np.linspace(f0, f1, int(d * SR)); x = saw(f, d, 12) * (1 + .5 * np.sign(np.sin(2 * np.pi * 47 * tt(d)))).astype(np.float32)
    s.put(at, x * env(d, .03, .06), .06 * g, pan, .2)
def zap(s, at, g=1.0, pan=0):
    for _ in range(14):
        o = rng.uniform(0, .25); ln = rng.uniform(.004, .03)
        s.put(at + o, noise(ln, 1500, 12000) * env(ln, .001, None, 120), g * rng.uniform(.15, .55) * math.exp(-o * 6), pan + rng.uniform(-.4, .4), .25)
    s.put(at, square(np.linspace(2400, 200, int(.12 * SR)), .12) * env(.12, .001, .04), .09 * g, pan, .2)
def bell(s, at, m, g=1.0, d=2.0, pan=0):
    f = hz(m); x = sine(f, d) + .45 * sine(f * 2.0, d) * env(d, .001, None, 3) + .2 * sine(f * 3.01, d) * env(d, .001, None, 6)
    s.put(at, x * env(d, .004, .2, 2.4), .11 * g, pan, .55)
def chord(s, at, d, notes, g=1.0, a=.3, r=.6):
    for k, m in enumerate(notes):
        for det, pan in ((-.004, -.6), (.004, .6)):
            s.put(at, saw(hz(m) * (1 + det), d, 7) * env(d, a, r), .028 * g, pan, .4)

def groove(s, a, b, g=1.0):
    """the factory's own little tune: a machine bass, a chip arpeggio and a stamping beat"""
    step = 60 / 132 / 4
    bass = (33, 33, 45, 33, 36, 33, 43, 31); arp = (69, 72, 76, 81, 76, 72, 68, 72)
    k = 0; t = a
    while t < b:
        fade = min(1, (t - a) / .5 + .3)
        if k % 2 == 0:
            d = step * 1.7; s.put(t, np.tanh(square(hz(bass[(k // 2) % 8]), d, 11) * 1.5) * env(d, .004, .05, 5), .13 * g * fade, 0, .05)
        beep(s, t, arp[k % 8] + (12 if (k // 16) % 2 else 0), step * .8, .022 * g * fade, .55 * math.sin(k * .9))
        if k % 4 == 0: boom(s, t, .3 * g * fade, 55, .25)
        if k % 8 == 4: s.put(t, noise(.14, 900, 6000) * env(.14, .001, None, 30), .2 * g * fade, .1, .25)
        if k % 2 == 1: s.put(t, noise(.03, 6000, 14000) * env(.03, .001, None, 100), .12 * g * fade, -.3, .1)
        k += 1; t += step

def sound_in():
    s = Track((N_ENT + HOLD["in"]) / FPS)
    d = 6.95; s.put(0, (sine(55, d) + .4 * sine(110, d) + .2 * sine(165.5, d)).astype(np.float32) * env(d, .4, .08), .07, 0, .1)
    # the boot
    for k in range(40):
        beep(s, .16 + k * .036, int(rng.choice((88, 91, 95))), .018, .025, rng.uniform(-.3, .3))
    for i, m in enumerate((64, 71, 76, 83)): beep(s, 1.62 + i * .08, m, .16, .06)
    # the factory wakes: a switch for every lamp, the belts spin up
    for i in range(6): clank(s, 2.1 + i * .22, .55, 240 + 45 * i, (-1) ** i * .6); boom(s, 2.1 + i * .22, .25, 60, .3)
    d = 4.65; s.put(2.3, noise(d, 40, 260, .4) * env(d, 1.0, .08), .3, 0, .05)
    for k in range(34): s.put(2.5 + k * .13, noise(.025, 1200, 4500) * env(.025, .001, None, 150), .11 * min(1, k / 8), math.sin(k) * .7, .2)
    groove(s, 2.55, 6.9, 1.0)
    # the winch lets it down
    d = 1.75; f = np.linspace(520, 250, int(d * SR)) * (1 + .02 * np.sin(2 * np.pi * 17 * tt(d)))
    s.put(3.65, saw(f, d, 8) * env(d, .2, .25), .05, .1, .25)
    for k in range(12): clank(s, 3.7 + k * .14, .12, 1500, .2)
    # three legs, one by one
    for i, a in enumerate((5.45, 5.8, 6.15)):
        p = (-.6, .6, 0)[i]
        servo(s, a - .05, .3, 180 + 70 * i, 620 + 110 * i, 1.4, p)
        clank(s, a + .27, 1.3, 330 + 80 * i, p); boom(s, a + .27, .8 + .15 * i, 52, .9)
    servo(s, 6.35, .3, 500, 900, .9, -.5); clank(s, 6.65, .6, 900, -.5); servo(s, 6.6, .3, 550, 1000, .9, .5); clank(s, 6.9, .6, 980, .5)
    servo(s, 6.55, .35, 800, 300, .7)
    # quiet. a heartbeat. the eyes
    for at in (7.15, 7.34): boom(s, at, .28, 42, .35)
    bell(s, 7.85, 89, 1.3, 1.2); bell(s, 7.85, 90, .9, 1.2, .3); boom(s, 7.85, .65, 36, 1.0)
    # it scans you
    d = .78; f = np.linspace(380, 1900, int(d * SR)) * (1 + .09 * np.sin(2 * np.pi * 26 * tt(d)))
    s.put(7.95, sine(f, d) * env(d, .05, .03), .14, 0, .15)
    s.put(7.95, noise(d, 2500, 9000) * (np.linspace(0, 1, int(d * SR)) ** 2).astype(np.float32), .14, 0, .1)
    # one held breath (nearly silent), then it comes at you
    d = .22; s.put(8.84, noise(d, 500, 6000) * (np.linspace(0, 1, int(d * SR)) ** 3).astype(np.float32), .28, 0, .2)
    servo(s, 9.02, .2, 200, 1100, 2.2)
    d = .95; t = tt(d); f = 68 + 70 * np.sin(np.pi * np.clip(t / d, 0, 1)) + 7 * np.sin(2 * np.pi * 31 * t)
    voicebox = np.tanh(saw(f, d, 28) * (1 + .7 * np.sign(np.sin(2 * np.pi * 43 * t))).astype(np.float32) * 1.4)
    s.put(9.1, voicebox.astype(np.float32) * env(d, .04, .35), .5, 0, .35)
    s.put(9.1, square(np.linspace(900, 210, int(.8 * SR)) * (1 + .2 * np.sin(2 * np.pi * 19 * tt(.8))), .8, 11) * env(.8, .02, .3), .12, 0, .3)
    s.put(9.1, noise(d, 300, 7000, .4) * env(d, .03, .5), .3, 0, .3)
    boom(s, 9.15, 1.7, 34, 1.8); clank(s, 9.15, 2.0, 150); clank(s, 9.17, 1.0, 470, .4)
    for k in range(3):                                      # the shockwave
        d = .6; s.put(9.16 + k * .13, noise(d, 90, 900, .5) * np.sin(np.pi * tt(d) / d).astype(np.float32), .28, (-1, 1, 0)[k] * .7, .4)
    # the name
    boom(s, 9.77, .9, 40, 1.2)
    chord(s, 9.77, 1.23, (33, 45, 52, 57, 60, 64), 1.8, .02, .5)
    for i, m in enumerate((69, 72, 76, 81)): beep(s, 9.82 + i * .09, m, .2, .07, -.3 + i * .2)
    return s

def sound_out():
    s = Track((N_ALL - N_ENT + HOLD["out"]) / FPS)
    d = 3.4; s.put(0, (sine(55, d) + .4 * sine(110, d)).astype(np.float32) * env(d, .1, .1), .06, 0, .1)
    groove(s, 0, 1.55, .8)
    # the question comes down
    for i, m in enumerate((96, 93, 91, 88, 84)): bell(s, .2 + i * .14, m, .8, 1.6, .7 - i * .15)
    chord(s, .3, 1.6, (60, 64, 67), .8, .6, .5)
    # it tries to copy
    for k in range(11): beep(s, .78 + k * .075, 76 + k, .045, .05)
    for at in (1.6, 2.15, 2.7):
        s.put(at, square(92, .3, 15) * env(.3, .003, .04), .16, 0, .2); s.put(at, square(98, .3, 15) * env(.3, .003, .04), .12, 0, .2)
    for k in range(34):
        at = 1.6 + rng.uniform(0, 1.8); beep(s, at, int(rng.integers(45, 100)), rng.uniform(.012, .05), .045, rng.uniform(-.8, .8))
    for i, at in enumerate((1.75, 2.15, 2.65, 3.05, 3.45)): zap(s, at, 1.0 + .12 * i, (-.6, .6, -.5, .6, 0)[i])
    for k in range(6): beep(s, 2.72 + k * .12, 81 if k % 2 else 76, .1, .06)
    # everything goes out
    boom(s, 3.45, 1.1, 38, 1.4)
    d = 1.0; f = 340 * np.exp(-tt(d) * 3.2) + 25
    s.put(3.2, np.tanh(saw(f, d, 14)) * env(d, .02, .3), .2, 0, .3)
    for i in range(6): clank(s, 3.15 + i * .13, .35, 420 - 45 * i, (-1) ** i * .6)
    # a small light
    for k in range(7): beep(s, 4.22 + k * .1, 72 + k, .03, .035)
    beep(s, 4.95, 84, .1, .06); beep(s, 5.05, 91, .14, .06)
    # a student: a warm music box, the pencil, a tick
    chord(s, 5.12, s.dur - 5.12, (48, 55, 64, 67), 1.05, .7, .7)
    for i, m in enumerate((72, 76, 79, 76, 77, 81, 84)): bell(s, 5.25 + i * .22, m, .85, 1.6, -.3 + i * .1)
    k = 5.4
    while k < 7.15:
        ln = rng.uniform(.08, .17)
        s.put(k, noise(ln, 2500, 7500) * (np.abs(np.sin(2 * np.pi * 11 * tt(ln))) ** .5).astype(np.float32) * env(ln, .02, .03), .11, .25, .1)
        k += ln + rng.uniform(.02, .09)
    bell(s, 6.95, 88, 1.3, 1.4); bell(s, 7.05, 95, 1.1, 1.4, .3)
    boom(s, 6.78, .55, 55, .8)
    for i, m in enumerate((72, 76, 79, 84)): bell(s, 7.2 + i * .06, m, .9, 1.6, -.4 + i * .27)
    return s

def write_sound(part):
    s = sound_in() if part == "in" else sound_out()
    out = s.mix()
    v = VOICE[part]
    duck = np.ones(s.n, np.float32)
    if v is not None:
        at, end = voice_span(part)
        t = np.arange(s.n) / SR
        duck = 1 - (.5 if part == "in" else .68) * np.clip((t - (at - .2)) / .2, 0, 1) * np.clip(((end + .3) - t) / .3, 0, 1)
    out = np.tanh(out * 1.1); out /= np.abs(out).max() / .9
    out *= duck[:, None].astype(np.float32)
    if v is not None:
        i = int(at * SR); x = v[: s.n - i]
        x = np.tanh(x * 1.6) / np.tanh(1.6) * .82
        out[i:i + len(x)] += x[:, None]
    out = np.clip(out, -.98, .98)
    fade = int(SR * .5); out[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)[:, None]
    p = os.path.join(WORK, "sound_%s.wav" % part)
    with wave.open(p, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes())
    return p

def encode(part, wav):
    dst = os.path.abspath(os.path.join(OUT, "spider-%s.mp4" % part))
    subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", os.path.join(WORK, "fin_" + part, "%04d.jpg"), "-i", wav,
                           "-c:v", "libx264", "-preset", "slow", "-crf", "24", "-maxrate", "2600k", "-bufsize", "5200k", "-pix_fmt", "yuv420p",
                           "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-shortest", dst])
    return dst

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for part, (a0, a1) in PARTS.items():
        os.makedirs(os.path.join(WORK, "fin_" + part), exist_ok=True)
        with Pool(4) as p: p.map(picture, [(part, i) for i in range(a1 - a0 + HOLD[part])])
        dst = encode(part, write_sound(part))
        print(part, "voice" if VOICE[part] is not None else "NO VOICE", voice_span(part), dst, os.path.getsize(dst))
