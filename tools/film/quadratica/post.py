"""Finishing for Queen Quadratica: glow, movie bars, captions, titles, a soundtrack made from scratch, encode.
   python post.py [out_dir]     (voices: tools/film/voices/quadratica_intro1.wav and _fall.wav, if present)"""
import os, sys, math, wave, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from multiprocessing import Pool

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "raw"); FIN = os.path.join(HERE, "fin"); os.makedirs(FIN, exist_ok=True)
DEST = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "..", "..", "..", "assets", "cutscenes"))
VOICES = os.path.join(HERE, "..", "voices")
FPS, NIN, NOUT, HOLD = 24, 252, 200, 12
FONT = "/usr/share/fonts/truetype/dejavu/"
W, H, PH = 1280, 720, 536
TOPY = (H - PH) // 2
SR = 44100

def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def smooth(a, b, x):
    u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u)
def window(t, a, b, fi=.25, fo=.3): return smooth(a, a + fi, t) * (1 - smooth(b - fo, b, t))

# ---------------------------------------------------------------- voices
def voice(name):
    p = os.path.join(VOICES, "quadratica_%s.wav" % name)
    if not os.path.exists(p): return None
    raw = subprocess.check_output(["ffmpeg", "-v", "error", "-i", p, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"])
    x = np.frombuffer(raw, np.float32).copy()
    loud = np.nonzero(np.abs(x) > .02 * np.abs(x).max())[0]
    x = x[loud[0]: loud[-1] + int(.15 * SR)]
    return x / (np.abs(x).max() + 1e-9)
V_IN, V_OUT = voice("intro1"), voice("fall")
def place_voice(x, want, end):
    """Start time and caption window: as near `want` as lets the line finish by `end`."""
    ln = len(x) / SR if x is not None else 1.6
    start = max(.2, min(want, end - ln))
    return start, (start - .1, max(start + ln + .5, start + 1.9))
IN_AT, IN_CAP = place_voice(V_IN, 7.0, 9.1)
OUT_AT, OUT_CAP = place_voice(V_OUT, 4.55, 6.5)

# ---------------------------------------------------------------- picture
yy, xx = np.mgrid[0:PH, 0:W]
VIG = (1 - 0.4 * np.clip((((xx - W / 2) / (W * .62)) ** 2 + ((yy - PH / 2) / (PH * .72)) ** 2), 0, 1) ** 1.4).astype(np.float32)[..., None]
def glow(im):
    a = np.asarray(im, np.float32)
    hot = np.clip((a.max(axis=2) - 196) / 59, 0, 1)[..., None] * a
    small = Image.fromarray(hot.astype(np.uint8)).resize((W // 4, PH // 4), Image.BILINEAR)
    g1 = np.asarray(small.filter(ImageFilter.GaussianBlur(3)).resize((W, PH), Image.BILINEAR), np.float32)
    g2 = np.asarray(small.filter(ImageFilter.GaussianBlur(14)).resize((W, PH), Image.BILINEAR), np.float32)
    return 255 - (255 - a) * (255 - np.clip(g1 * .34 + g2 * .42, 0, 255)) / 255

def text(layer, s, y, size, alpha, name="DejaVuSans-Bold.ttf", fill=(255, 255, 255), track=0, glowc=None, cx=W / 2):
    if alpha <= 0.01: return
    f = ImageFont.truetype(FONT + name, size)
    widths = [f.getlength(c) + track for c in s]; total = sum(widths) - track
    t = Image.new("RGBA", layer.size, (0, 0, 0, 0)); d = ImageDraw.Draw(t)
    x = cx - total / 2
    for c, w in zip(s, widths):
        d.text((x, y), c, font=f, fill=(*fill, int(255 * alpha))); x += w
    if glowc:
        a = t.getchannel("A")
        shade = Image.new("RGBA", layer.size, (20, 0, 16, 0)); shade.putalpha(a.filter(ImageFilter.GaussianBlur(16)).point(lambda v: min(210, v * 4)))
        layer.alpha_composite(shade)
        halo = Image.new("RGBA", layer.size, (*glowc, 0)); halo.putalpha(a.filter(ImageFilter.GaussianBlur(7)).point(lambda v: min(255, int(v * 2.0))))
        layer.alpha_composite(halo)
    layer.alpha_composite(t)

def overlay_data():
    import json
    subprocess.check_call([sys.executable, os.path.join(HERE, "film.py"), "overlay"], stdout=subprocess.DEVNULL)
    return {int(k): v for k, v in json.load(open(os.path.join(HERE, "tex", "overlay.json"))).items()}

def lay_line(im, o):
    """A line of working, pasted again exactly where the render has it."""
    tex = Image.open(os.path.join(HERE, "tex", "a%d.png" % o["line"])).convert("RGBA")
    w, h = max(2, int(tex.width * o["k"])), tex.height
    tex = tex.crop((0, 0, w, h))
    a = tex.getchannel("A").point(lambda v: int(v * o["a"]))
    col = np.asarray(tex.convert("RGB"), np.float32)
    mixk = np.clip((col[..., 1] - 3) / 203, 0, 1)[..., None]
    tex = Image.fromarray((np.array([28, 6, 24]) * (1 - mixk) + np.array([250, 214, 132]) * mixk).astype(np.uint8)).convert("RGBA")
    tex.putalpha(a)
    pts = [(x * W, y * PH) for x, y in o["quad"]]                     # top left, bottom left, bottom right, top right
    src = [(0, 0), (0, h), (w, h), (w, 0)]
    A, b = [], []
    for (x, y), (u, v) in zip(pts, src):
        A += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]; b += [u, v]
    coef = np.linalg.solve(np.array(A, float), np.array(b, float))
    big = tex.transform((W, PH), Image.PERSPECTIVE, tuple(coef), Image.BICUBIC)
    out = im.convert("RGBA"); out.alpha_composite(big); return out.convert("RGB")

OVER = {}
def picture(job):
    kind, i = job
    t = i / FPS
    f = i if kind == "in" else NIN + min(i, NOUT - 1)
    im = Image.open(os.path.join(RAW, "%04d.png" % f)).convert("RGB")
    if kind == "out" and i >= NOUT:
        z = 1 + (i - NOUT + 1) / HOLD * .02; w, h = im.size; dw, dh = w * (1 - 1 / z) / 2, h * (1 - 1 / z) / 2
        im = im.crop((dw, dh, w - dw, h - dh))
    im = im.resize((W, PH), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 60, 2))
    if kind == "out" and i < NOUT:
        for line in OVER.get(i, ()): im = lay_line(im, line)
    a = glow(im) * VIG
    white = 0.0
    for when, amt, fall in (((3.9, .14, 7), (9.12, .42, 7)) if kind == "in" else ((7.56, .35, 6),)):
        if t >= when: white = max(white, amt * math.exp(-(t - when) * fall))
    a = a + (np.array([255, 232, 236], np.float32) - a) * white
    if kind == "in": a *= smooth(0, .6, t)
    else: a *= smooth(0, .25, t)
    cv = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    cv.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (0, TOPY))
    cap, it = H - TOPY + 28, "DejaVuSerif.ttf"
    if kind == "in":
        text(cv, "ENTRANCE", 32, 19, .6 * window(t, .3, 8.9), track=9, fill=(255, 170, 205))
        text(cv, "“Show. Every. Step.”", cap, 32, window(t, *IN_CAP), it, (255, 196, 224))
        k = smooth(9.2, 9.5, t); s = 1 + .22 * (1 - k)
        text(cv, "QUEEN QUADRATICA", TOPY + PH - 126, int(60 * s), k, track=8, fill=(255, 240, 246), glowc=(226, 40, 120))
        text(cv, "THE BOSS OF MISSING WORKING", TOPY + PH - 46, 18, k, track=6, fill=(255, 224, 236), glowc=(120, 10, 60))
    else:
        text(cv, "DEFEAT", 32, 19, .6 * window(t, .2, 20), track=9, fill=(255, 214, 130))
        text(cv, "“Full… marks…”", cap, 32, window(t, *OUT_CAP), it, (255, 196, 224))
        k = smooth(7.6, 8.0, t); s = 1 + .2 * (1 - k)
        text(cv, "BOSS DEFEATED", TOPY + 36, int(52 * s), k, track=7, fill=(255, 238, 196), glowc=(214, 130, 20), cx=880)
        text(cv, "EVERY STEP EARNS ITS MARK", TOPY + 108, 18, k, track=5, fill=(255, 246, 226), glowc=(120, 70, 10), cx=880)
    cv.convert("RGB").save(os.path.join(FIN, "%s%04d.jpg" % (kind, i)), quality=95)

# ---------------------------------------------------------------- sound
rng = np.random.default_rng(9)
def tt(d): return np.arange(int(d * SR)) / SR
def noise(d, lo=20, hi=12000, soft=0.15):
    n = int(d * SR); X = np.fft.rfft(rng.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR)
    X *= 1 / (1 + np.exp(-(f - lo) / (lo * soft + 1))) / (1 + np.exp(np.clip((f - hi) / (hi * soft + 1), -60, 60)))
    y = np.fft.irfft(X, n); return (y / (np.abs(y).max() + 1e-9)).astype(np.float32)
def env(d, a=.01, r=None, curve=None):
    t = tt(d); e = np.minimum(1, t / max(a, 1e-4))
    if curve: e *= np.exp(-t * curve)
    if r: e *= np.clip((d - t) / r, 0, 1)
    return e.astype(np.float32)
def sine(f, d):
    t = tt(d); return np.sin(2 * np.pi * np.cumsum(np.broadcast_to(f, t.shape)) / SR).astype(np.float32)
def note(n): return 440.0 * 2 ** ((n - 69) / 12)          # MIDI note number

class Mix:
    def __init__(self, dur):
        self.dur = dur; self.n = int(SR * (dur + .3))
        self.dry = np.zeros((self.n, 2), np.float32); self.wet = np.zeros((self.n, 2), np.float32)
    def put(self, at, x, gain=1.0, pan=0.0, rev=0.25):
        i = int(at * SR)
        if i >= self.n: return
        x = x[: self.n - i]
        st = np.stack([x * math.cos((pan + 1) * math.pi / 4), x * math.sin((pan + 1) * math.pi / 4)], 1) * gain * 1.41
        self.dry[i:i + len(x)] += st; self.wet[i:i + len(x)] += st * rev
    def pluck(self, at, n, g=1.0, pan=0, d=1.4):            # harpsichord-like
        f = note(n); x = sum(sine(f * h, d) * env(d, .002, .05, 2.2 + h * 1.1) / h ** .9 for h in range(1, 9) if f * h < 11000)
        self.put(at, x.astype(np.float32), .055 * g, pan, .4)
    def bell(self, at, f, g=1.0, d=2.2, pan=0):
        x = sine(f, d) + .5 * sine(f * 2.01, d) * env(d, .001, None, 2) + .22 * sine(f * 3.02, d) * env(d, .001, None, 4)
        self.put(at, x * env(d, .003, .2, 2.3), .11 * g, pan, .7)
    def mallet(self, at, n, g=1.0, pan=0):
        f = note(n); x = sine(f, .9) + .35 * sine(f * 3.93, .9) * env(.9, .001, None, 14)
        self.put(at, x * env(.9, .003, .1, 6), .2 * g, pan, .45)
    def thud(self, at, g=1.0, low=60, d=.8, pan=0):
        t = tt(d); f = low * (1 + 1.4 * np.exp(-t * 16))
        self.put(at, np.tanh(sine(f, d) * 1.6) * env(d, .004, .15, 5), .5 * g, pan, .2)
        self.put(at, noise(.2, 60, 1400) * env(.2, .002, .04, 18), .22 * g, pan, .35)
    def strings(self, at, d, notes, g=1.0, a=.6, r=.8, bright=6):
        t = tt(d)
        for k, n in enumerate(notes):
            for det, pan in ((-.004, -.6), (.004, .6)):
                ff = note(n) * (1 + det)
                vib = .004 * np.sin(2 * np.pi * (4.6 + k * .2) * t)
                ph = 2 * np.pi * np.cumsum(ff * (1 + vib)) / SR
                x = sum(np.sin(ph * h + h * k) / h ** 1.5 for h in range(1, bright + 1)).astype(np.float32)
                self.put(at, x * env(d, a, r), .03 * g, pan, .45)
    def whoosh(self, at, d, g=1.0, lo=200, hi=3000, pan=0):
        e = np.sin(np.pi * np.clip(tt(d) / d, 0, 1)) ** 2
        self.put(at, noise(d, lo, hi, .5) * e.astype(np.float32), g, pan, .35)
    def scribble(self, at, d, g=1.0, pan=0):
        x = noise(d, 2300, 7500) * (np.abs(np.sin(2 * np.pi * 8.5 * tt(d))) ** .6).astype(np.float32) * env(d, .02, .06)
        self.put(at, x, .1 * g, pan, .12)
    def sparkle(self, at, n=60, g=1.0):
        for _ in range(n):
            o = rng.gamma(1.4, .16); self.bell(at + o, rng.uniform(1800, 6000), g * rng.uniform(.1, .35) * math.exp(-o), .45, rng.uniform(-1, 1))

    def finish(self, path, vox=None, vat=0.0):
        ir_n = int(2.2 * SR); out = self.dry.copy()
        size = 1 << int(np.ceil(np.log2(self.n + ir_n)))
        irs = []
        for ch in range(2):
            ir = noise(2.2, 150, 6500) * np.exp(-tt(2.2) * 2.8).astype(np.float32); ir[: int(.02 * SR)] = 0
            ir /= np.sqrt((ir ** 2).sum()); irs.append(ir)
            out[:, ch] += np.fft.irfft(np.fft.rfft(self.wet[:, ch], size) * np.fft.rfft(ir, size), size)[:self.n].astype(np.float32) * .5
        out = out[: int(self.dur * SR)]
        out = np.tanh(out * 1.1); out *= .8 / max(np.abs(out).max(), 1e-6)
        if vox is not None:
            i = int(vat * SR); n = min(len(vox), len(out) - i)
            duck = np.ones(len(out), np.float32); tm = np.arange(len(out)) / SR
            duck -= .68 * np.clip((tm - (vat - .25)) / .25, 0, 1).astype(np.float32) * np.clip((vat + n / SR + .1 - tm) / .15, 0, 1).astype(np.float32)
            out *= duck[:, None]
            v = np.zeros(len(out), np.float32); v[i:i + n] = vox[:n]
            tail = np.fft.irfft(np.fft.rfft(v, size) * np.fft.rfft(irs[0], size), size)[:len(out)].astype(np.float32)
            out += (v * .82 + tail * .12)[:, None]
        out *= .95 / max(np.abs(out).max(), .95)
        fade = int(SR * .5); out[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)[:, None]
        with wave.open(path, "wb") as w:
            w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes())

def waltz(m, at, chords, beat, g=1.0):
    for k, (bass, a, b) in enumerate(chords):
        t = at + k * beat * 3
        m.pluck(t, bass, 1.3 * g, -.2);
        for j in (1, 2): m.pluck(t + j * beat, a, .7 * g, .25, .8); m.pluck(t + j * beat + .012, b, .6 * g, .45, .8)

def sound_in(path):
    m = Mix(NIN / FPS)
    m.strings(0, 4.2, [38, 50, 57], 1.0, 1.2, .8, 4)
    m.put(0, noise(10.5, 80, 500, .6) * env(10.5, 1.0, 1.0), .03, 0, .2)
    # each curve sings the shape of its own parabola while it draws
    for k, (start, dur, base) in enumerate(((.1, .9, 392), (.55, 1.2, 523.3), (.95, 1.15, 659.3), (1.25, 1.1, 784))):
        u = np.linspace(-1, 1, int(dur * SR)); f = base * (1 + .5 * u ** 2) if k != 2 else base * (1.5 - .5 * u ** 2)
        x = (np.sin(2 * np.pi * np.cumsum(f) / SR) + .3 * np.sin(4 * np.pi * np.cumsum(f) / SR)).astype(np.float32)
        x *= (np.sin(np.pi * np.linspace(0, 1, len(x))) ** .7).astype(np.float32)
        m.put(start, x, .05, -.6 + .4 * k, .7)
        m.bell(start + dur, base * 2, .7, 1.6, -.6 + .4 * k)
    for i, n in enumerate((62, 64, 65, 67, 69, 70, 73, 74, 76, 77, 79, 81)):      # a note for every step
        at = 2.0 + i * .15 + .28
        m.mallet(at, n, 1.0, -.5 + i / 11); m.thud(at, .28 + .015 * i, 70, .5, -.5 + i / 11)
    m.sparkle(3.86, 55, 1.1); m.whoosh(3.45, .5, .18, 500, 6000); m.bell(3.9, note(86), 1.2)
    waltz(m, 3.9, [(38, 62, 65), (43, 62, 67), (45, 61, 64), (38, 62, 65)], .3, 1.1)
    m.strings(3.9, 4.1, [50, 57, 62, 65], 1.2, 1.0, .25)
    for k in range(14):                                                           # the sheets unroll
        at = 4.3 + k * .11 + rng.uniform(0, .05)
        m.whoosh(at, .35, .07, 1800, 8500, rng.uniform(-.7, .7))
    m.put(4.3, noise(1.9, 2500, 9000) * (np.abs(noise(1.9, 8, 30)) * env(1.9, .2, .5)).astype(np.float32), .09, 0, .25)
    for k, at in enumerate((7.15, 7.2, 7.25, 7.35, 7.4, 7.5, 7.7)):               # the pencils make her crown
        pan = (-1) ** k * .5
        m.whoosh(at - .45, .46, .16, 700, 5000, pan)
        m.put(at, sine(1150 + k * 60, .09) * env(.09, .001, None, 55), .3, pan, .35)
        m.pluck(at, (74, 76, 77, 79, 81, 83, 86)[k], 1.5, pan, 1.0)
    m.bell(7.75, note(93), 1.0, 1.2)
    for at in (8.05, 8.3): m.thud(at, .42, 46, .4)                                 # the quiet beat
    m.bell(8.6, 2093, 1.3, 1.6); m.bell(8.62, 3136, .7, 1.2, .4)
    d = .5; x = noise(d, 800, 9000) * ((tt(d) / d) ** 3).astype(np.float32); m.put(8.62, x, .28, 0, .3)
    m.put(8.62, sine(220 + 660 * (tt(d) / d) ** 2, d) * ((tt(d) / d) ** 2).astype(np.float32), .14, 0, .4)
    b = 9.12                                                                      # the sceptre
    m.thud(b, 1.6, 40, 1.6); m.sparkle(b, 90, 1.2)
    m.put(b, noise(1.2, 3000, 13000) * env(1.2, .002, .4, 4), .2, 0, .5)
    m.strings(b, 1.4, [38, 50, 57, 62, 66, 69, 74], 2.3, .03, .5, 10)
    for k, n in enumerate((74, 78, 81, 86)): m.bell(b + k * .09, note(n), 1.2, 1.8, -.4 + .27 * k)
    for at, n in ((9.45, 50), (9.75, 57), (10.0, 62)): m.pluck(at, n, 1.6)
    m.finish(path, V_IN, IN_AT)

def sound_out(path):
    m = Mix((NOUT + HOLD) / FPS)
    m.strings(0, 3.6, [50, 57, 62], 1.0, .2, .8, 5)
    for i, n in enumerate((74, 76, 78, 81, 83, 86)):                              # one rising note for every line
        at = .3 + i * .46
        m.scribble(at, .42, 1.0, -.5 if i % 2 == 0 else .5)
        m.bell(at + .36, note(n), 1.15, 1.9, -.5 if i % 2 == 0 else .5)
        m.pluck(at + .36, n - 12, 1.1, 0)
    m.sparkle(3.0, 30, .7)
    m.strings(3.1, 2.0, [43, 55, 59, 62], 1.2, .4, .6, 5)                          # she reads it
    for at, n in ((3.3, 71), (3.65, 74), (4.0, 67)): m.pluck(at, n, .9, .2)
    d = .7; m.put(4.45, sine(620 * np.exp(-tt(d) * 1.1), d) * env(d, .08, .25), .09, .3, .5)   # the sceptre comes down
    m.strings(4.9, 2.2, [45, 57, 61, 64], 1.2, .4, .7, 5)
    for k, n in enumerate((81, 78, 76, 73, 69)): m.pluck(5.15 + k * .14, n, 1.2, .4 - .2 * k)   # the curtsy
    m.whoosh(5.15, .8, .08, 300, 2200)
    for k in range(10): m.bell(6.18 + k * .045, note(74 + k * 2), .35, .8, -.5 + k * .1)        # the crown lifts
    m.whoosh(6.55, 1.05, .22, 400, 4500, .3)
    b = 7.55
    m.put(b, sine(760, .12) * env(.12, .001, None, 40), .35, .3, .4); m.thud(b, .9, 55, 1.0, .2)
    m.sparkle(b, 70, 1.0)
    m.strings(b, 1.3, [38, 50, 57, 62, 66, 69, 74], 2.0, .05, .5, 8)
    for k, n in enumerate((74, 78, 81, 86)): m.bell(b + k * .11, note(n), 1.3, 1.8, -.3 + .2 * k)
    for at, n in ((7.95, 57), (8.2, 62)): m.pluck(at, n, 1.5)
    m.finish(path, V_OUT, OUT_AT)

def encode(kind, count, wav, name):
    os.makedirs(DEST, exist_ok=True)
    out = os.path.join(DEST, name)
    crf = 24
    while True:
        subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", os.path.join(FIN, kind + "%04d.jpg"), "-i", wav,
                               "-c:v", "libx264", "-preset", "slow", "-crf", str(crf), "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k",
                               "-frames:v", str(count), "-movflags", "+faststart", "-shortest", out])
        if os.path.getsize(out) < 4_000_000: break
        crf += 1
    print(name, os.path.getsize(out), "crf", crf)

if __name__ == "__main__":
    print("voices:", "intro" if V_IN is not None else "NO intro", IN_AT, "| fall" if V_OUT is not None else "| NO fall", OUT_AT)
    OVER.update(overlay_data())
    jobs = [("in", i) for i in range(NIN)] + [("out", i) for i in range(NOUT + HOLD)]
    with Pool(4) as p: p.map(picture, jobs)
    wi, wo = os.path.join(HERE, "sound_in.wav"), os.path.join(HERE, "sound_out.wav")
    sound_in(wi); sound_out(wo)
    encode("in", NIN, wi, "quadratica-in.mp4")
    encode("out", NOUT + HOLD, wo, "quadratica-out.mp4")
