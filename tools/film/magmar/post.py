"""The Cramosaurus: glow, heat haze, movie bars, captions, titles, a soundtrack made from scratch, and the two videos.
   FILM_WORK=<folder> VOICES=<folder> python post.py [picture|sound|encode|all]"""
import os, sys, math, wave, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
WORK = os.environ.get("FILM_WORK", os.path.join(HERE, "work"))
VOICES = os.environ.get("VOICES", os.path.join(os.path.dirname(HERE), "voices"))
RAW = os.path.join(WORK, "raw"); FIN = os.path.join(WORK, "fin"); os.makedirs(FIN, exist_ok=True)
FPS, ENT, DEF, HOLD = 24, 10.5, 8.5, 12
NENT, NDEF = int(ENT * FPS), int(DEF * FPS)
FONT = "/usr/share/fonts/truetype/dejavu/"
W, H, PH = 1280, 720, 536
TOPY = (H - PH) // 2
SR = 44100

def font(n, s): return ImageFont.truetype(FONT + n, s)
def clamp(x, a=0.0, b=1.0): return max(a, min(b, x))
def smooth(a, b, x):
    u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u)
def window(t, a, b, fi=.22, fo=.3): return smooth(a, a + fi, t) * (1 - smooth(b - fo, b, t))

# ---------------------------------------------------------------- picture
yy, xx = np.mgrid[0:PH, 0:W]
VIG = (1 - 0.42 * np.clip((((xx - W / 2) / (W * .62)) ** 2 + ((yy - PH / 2) / (PH * .72)) ** 2), 0, 1) ** 1.4).astype(np.float32)[..., None]

def glow(a):
    hot = np.clip((a.max(axis=2) - 185) / 70, 0, 1)[..., None] * a
    small = Image.fromarray(hot.astype(np.uint8)).resize((W // 4, PH // 4), Image.BILINEAR)
    g1 = np.asarray(small.filter(ImageFilter.GaussianBlur(3)).resize((W, PH), Image.BILINEAR), np.float32)
    g2 = np.asarray(small.filter(ImageFilter.GaussianBlur(15)).resize((W, PH), Image.BILINEAR), np.float32)
    add = g1 * .36 + g2 * .46
    return 255 - (255 - a) * (255 - np.clip(add, 0, 255)) / 255

def heat_haze(a, t, k):
    """the air wobbles above the fire"""
    if k <= .02: return a
    fall = np.clip(1 - yy / PH * .7, 0, 1)
    dx = np.clip(np.rint((np.sin(yy * .085 - t * 17 + xx * .012) + .6 * np.sin(yy * .19 - t * 29 + xx * .03)) * 2.2 * k * fall).astype(int) + xx, 0, W - 1)
    dy = np.clip(np.rint(np.sin(xx * .05 + t * 13 + yy * .05) * 1.3 * k * fall).astype(int) + yy, 0, PH - 1)
    return a[dy, dx]

def text(layer, s, y, size, alpha, name="DejaVuSans-Bold.ttf", fill=(255, 255, 255), track=0, glowc=None, cx=W / 2, shadow=False):
    if alpha <= 0.01: return
    f = font(name, size)
    widths = [f.getlength(c) + track for c in s]; total = sum(widths) - track
    t = Image.new("RGBA", layer.size, (0, 0, 0, 0)); d = ImageDraw.Draw(t)
    x = cx - total / 2
    for c, w in zip(s, widths):
        d.text((x, y), c, font=f, fill=(*fill, int(255 * alpha))); x += w
    if shadow:
        sh = Image.new("RGBA", layer.size, (0, 0, 0, 0)); sh.putalpha(t.getchannel("A").filter(ImageFilter.GaussianBlur(5)).point(lambda v: min(215, int(v * 2.4))))
        layer.alpha_composite(sh)
    if glowc:
        halo = Image.new("RGBA", layer.size, (*glowc, 0)); halo.putalpha(t.getchannel("A").filter(ImageFilter.GaussianBlur(10)).point(lambda v: min(255, int(v * 2.0))))
        layer.alpha_composite(halo)
    layer.alpha_composite(t)

HAVE = sorted(int(n[:4]) for n in os.listdir(RAW) if n.endswith(".png") and len(n) == 8) if os.path.isdir(RAW) else []
def raw(f):
    lo, hi = (0, NENT) if f < NENT else (NENT, NENT + NDEF)
    near = min((g for g in HAVE if lo <= g < hi), key=lambda g: abs(g - f))
    return Image.open(os.path.join(RAW, "%04d.png" % near)).convert("RGB")

CY = PH * .52
_R = np.sqrt((xx - W / 2.0) ** 2 + (yy - CY) ** 2) + 1e-6
def shockwave(a, s):
    """the air itself jumps when it roars: two rings bend the picture outwards from the mouth, leaving the face clear"""
    if not 0 <= s < .75: return a
    off = np.zeros_like(_R); rim = np.zeros_like(_R)
    for late, power in ((0.0, 1.0), (.2, .55)):
        q = s - late
        if q < 0: continue
        r = 170 + q * 1500; band = np.exp(-((_R - r) / (26 + q * 70)) ** 2); k = power * max(0, 1 - q / .55)
        off += band * 34 * k; rim += band * .22 * k
    sx = np.clip(np.rint(xx - (xx - W / 2.0) / _R * off).astype(int), 0, W - 1)
    sy = np.clip(np.rint(yy - (yy - CY) / _R * off).astype(int), 0, PH - 1)
    b = a[sy, sx]
    smear = max(0, 1 - s / .3)                      # the edges of the frame smear on impact
    if smear > 0:
        edge = np.clip((_R - 300) / 340, 0, 1)[..., None] * smear
        acc = np.zeros_like(b)
        for z in (1.012, 1.028, 1.046):
            acc += b[np.clip(np.rint(CY + (yy - CY) / z).astype(int), 0, PH - 1), np.clip(np.rint(W / 2.0 + (xx - W / 2.0) / z).astype(int), 0, W - 1)]
        b = b * (1 - edge) + acc / 3 * edge
    return b + (np.array((255, 190, 110), np.float32) - b) * np.clip(rim, 0, .3)[..., None]

def flash(a, t, when, colour, amt, fall):
    if t < when: return a
    k = amt * math.exp(-(t - when) * fall)
    return a + (np.array(colour, np.float32) - a) * k

def picture(job):
    part, i = job
    n = NENT if part == "in" else NDEF
    t = i / FPS
    f = min(i, n - 1) + (0 if part == "in" else NENT)
    im = raw(f)
    zoom = 1 + max(0, i - n + 1) / HOLD * .02
    if zoom > 1:
        w, h = im.size; dw, dh = w * (1 - 1 / zoom) / 2, h * (1 - 1 / zoom) / 2
        im = im.crop((dw, dh, w - dw, h - dh))
    im = im.resize((W, PH), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 60, 2))
    a = np.asarray(im, np.float32)
    if part == "in":
        a = heat_haze(a, t, .25 * smooth(2.4, 3.2, t) * (1 - smooth(6.0, 6.4, t)) + .8 * smooth(9.66, 9.8, t))
        a = shockwave(a, t - 8.72)
    a = glow(a) * VIG
    if part == "in":
        a = flash(a, t, 4.05, (255, 170, 80), .24, 7)
        a = flash(a, t, 6.87, (255, 214, 90), .12, 9)
        a = a * (smooth(0, .8, t) * (1 - smooth(n / FPS + HOLD / FPS - .28, n / FPS + HOLD / FPS, t)))
    else:
        a = flash(a, t, .55, (225, 242, 255), .8, 6)
        a = a * smooth(0, .3, t) * (1 - smooth((n + HOLD) / FPS - .2, (n + HOLD) / FPS, t) * .6)
    cv = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    cv.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (0, TOPY))
    cap = H - TOPY + 30
    it = "DejaVuSerif.ttf"
    if part == "in":
        text(cv, "ENTRANCE", 32, 19, .6 * window(t, .3, 10.7), track=9, fill=(255, 164, 92))
        text(cv, "You left it all for later…", cap, 28, window(t, .6, 2.7), it, (238, 214, 196))
        text(cv, "“Everything… TONIGHT!”", cap, 30, window(t, 6.1, 8.35), "DejaVuSerif-Bold.ttf", (255, 176, 92))
        k = window(t, 9.74, 11.0, .15, .18); s = 1 + .22 * (1 - smooth(9.74, 10.0, t)); cx = W * .27
        text(cv, "THE", TOPY + 190, int(30 * s), k, track=14, fill=(255, 232, 200), cx=cx, shadow=True)
        text(cv, "CRAMOSAURUS", TOPY + 232, int(52 * s), k, track=5, fill=(255, 244, 224), glowc=(255, 82, 6), cx=cx, shadow=True)
        text(cv, "THE BOSS OF CRAMMING", TOPY + 310, 18, k, track=6, fill=(255, 224, 190), cx=cx, shadow=True)
    else:
        text(cv, "DEFEAT", 32, 19, .6 * window(t, .2, 40), track=9, fill=(255, 214, 140))
        text(cv, "“Bed… time…”", cap, 30, window(t, 2.95, 5.1), "DejaVuSerif-Bold.ttf", (255, 196, 130))
        text(cv, "One small stack a day.", cap, 28, window(t, 6.35, 9.0), it, (255, 232, 196))
        k = smooth(7.15, 7.6, t)
        text(cv, "BOSS DEFEATED", TOPY + 26, int(58 * (1 + .2 * (1 - k))), k, track=12, fill=(255, 240, 200), glowc=(200, 92, 0), shadow=True)
        text(cv, "A LITTLE EVERY DAY BEATS ONE LONG NIGHT", TOPY + 104, 18, k, track=5, fill=(255, 248, 230), shadow=True)
    cv.convert("RGB").save(os.path.join(FIN, "%s_%04d.jpg" % (part, i)), quality=94)

# ---------------------------------------------------------------- sound
rng = np.random.default_rng(11)
N = 0; dry = wet = None
def begin(dur):
    global N, dry, wet, DUR
    DUR = dur; N = int(SR * (dur + .5)); dry = np.zeros((N, 2), np.float32); wet = np.zeros((N, 2), np.float32)
def put(at, x, gain=1.0, pan=0.0, rev=0.25):
    i = int(at * SR)
    if i >= N or i < 0: return
    x = x[: N - i]; pan = clamp(pan, -1, 1)
    st = np.stack([x * math.cos((pan + 1) * math.pi / 4), x * math.sin((pan + 1) * math.pi / 4)], 1) * gain * 1.41
    dry[i:i + len(x)] += st; wet[i:i + len(x)] += st * rev
def tt(d): return np.arange(int(d * SR)) / SR
def noise(d, lo=20, hi=12000, soft=0.15):
    n = int(d * SR); X = np.fft.rfft(rng.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR)
    X *= 1 / (1 + np.exp(np.minimum(60, -(f - lo) / (lo * soft + 1)))) / (1 + np.exp(np.minimum(60, (f - hi) / (hi * soft + 1))))
    y = np.fft.irfft(X, n); return (y / (np.abs(y).max() + 1e-9)).astype(np.float32)
def env(d, a=.01, r=None, curve=None):
    t = tt(d); e = np.minimum(1, t / max(a, 1e-4))
    if curve: e *= np.exp(-t * curve)
    if r: e *= np.clip((d - t) / r, 0, 1)
    return e.astype(np.float32)
def sine(f, d):
    t = tt(d); ph = 2 * np.pi * np.cumsum(np.broadcast_to(f, t.shape)) / SR; return np.sin(ph).astype(np.float32)
def boom(at, g=1.0, low=48, d=1.8, pan=0):
    t = tt(d); f = low * (1 + 1.6 * np.exp(-t * 14))
    put(at, np.tanh(sine(f, d) * 1.8) * env(d, .004, .2, 2.6), .7 * g, pan, .2)
    put(at, noise(.45, 30, 900) * env(.45, .003, .05, 9), .45 * g, pan, .35)
def drum(at, g=1.0, f0=78, pan=0):
    d = .55; t = tt(d)
    put(at, np.tanh(sine(f0 * (1 + .9 * np.exp(-t * 30)), d) * 2.2) * env(d, .002, .05, 7), .42 * g, pan, .35)
    put(at, noise(.09, 200, 2400) * env(.09, .001, None, 45), .22 * g, pan, .3)
def crackle(at, d, g=1.0, dens=60, pan=0, spread=.6):
    for _ in range(int(d * dens)):
        o = rng.uniform(0, d); ln = rng.uniform(.006, .03)
        put(at + o, noise(ln, 1500, 10000) * env(ln, .001, None, 150), g * rng.uniform(.06, .3), pan + rng.uniform(-spread, spread), .2)
def whoosh(at, d, g=1.0, lo=200, hi=3000, pan=0):
    e = np.sin(np.pi * np.clip(tt(d) / d, 0, 1)) ** 2
    put(at, noise(d, lo, hi, .5) * e.astype(np.float32), g, pan, .35)
def bell(at, f, g=1.0, d=2.4, pan=0, rev=.7):
    x = sine(f, d) + .4 * sine(f * 3.0, d) * env(d, .001, None, 5) + .2 * sine(f * 5.4, d) * env(d, .001, None, 9)
    put(at, x * env(d, .003, .2, 2.4), .13 * g, pan, rev)
def pad(at, d, notes, g=1.0, a=.8, r=1.0, bright=4):
    t = tt(d)
    for k, f in enumerate(notes):
        for det, pan in ((-.004, -.6), (.004, .6)):
            ff = f * (1 + det)
            x = sum(np.sin(2 * np.pi * ff * h * t + rng.uniform(0, 6)) / h ** 1.5 for h in range(1, bright + 1)).astype(np.float32)
            x *= 1 + .12 * np.sin(2 * np.pi * (.25 + k * .07) * t).astype(np.float32)
            put(at, x * env(d, a, r), .042 * g, pan, .45)
def brass(at, d, notes, g=1.0):
    t = tt(d)
    for f in notes:
        for det, pan in ((-.006, -.5), (.006, .5)):
            x = sum(np.sin(2 * np.pi * f * (1 + det) * h * t) / h * np.clip(1.6 - h * .1 + 1.2 * np.exp(-t * 4) - .6, 0, 1) for h in range(1, 14)).astype(np.float32)
            put(at, np.tanh(x * 1.3) * env(d, .03, .25, .8), .085 * g, pan, .4)
def tick(at, g=1.0, hi=False):
    put(at, noise(.035, 1900 if hi else 1300, 6000) * env(.035, .001, None, 150), .55 * g, .25 if hi else -.25, .3)
    put(at, sine(2100 if hi else 1600, .05) * env(.05, .001, None, 90), .12 * g, .25 if hi else -.25, .3)
def bubble(at, g=1.0, pan=0):
    d = rng.uniform(.06, .16); t = tt(d); f = rng.uniform(90, 240) * (1 + 1.5 * t / d)
    put(at, sine(f, d) * env(d, .01, .03), .2 * g, pan, .2)
def growl(at, d, f0, g=1.0, formants=((520, 200), (980, 260)), wob=19):
    t = tt(d); f = f0 + 26 * np.sin(np.pi * np.clip(t / d, 0, 1)) + 3 * np.sin(2 * np.pi * wob * t)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = sum(np.sin(ph * h) / h * (1 + sum(2.4 * math.exp(-((h * (f0 + 13) - c) / w) ** 2) for c, w in formants)) for h in range(1, 34)).astype(np.float32)
    rough = (1 + .55 * np.sin(2 * np.pi * 27 * t) + .4 * noise(d, 20, 80)).astype(np.float32)
    put(at, np.tanh(x * rough * .7) * env(d, .09, d * .35), g, 0, .3)
def thud(at, g=1.0, pan=0):
    d = .18; put(at, sine(150 * np.exp(-tt(d) * 6), d) * env(d, .002, .02, 18), .3 * g, pan, .25)
    put(at, noise(.06, 800, 5000) * env(.06, .001, None, 80), .14 * g, pan, .25)

def master(path, voice=None, at=0.0, keep=9.0):
    ir_n = int(2.2 * SR); out = dry.copy()
    for ch in range(2):
        ir = noise(2.2, 120, 6000) * np.exp(-tt(2.2) * 2.8).astype(np.float32); ir[: int(.018 * SR)] = 0
        ir /= np.sqrt((ir ** 2).sum())
        size = 1 << int(np.ceil(np.log2(N + ir_n)))
        out[:, ch] += np.fft.irfft(np.fft.rfft(wet[:, ch], size) * np.fft.rfft(ir, size), size)[:N].astype(np.float32) * .5
    out = out[: int(DUR * SR)]
    out = np.tanh(out * 1.1); out /= np.abs(out).max() / .9
    if voice and os.path.exists(voice):
        v = np.frombuffer(subprocess.check_output(["ffmpeg", "-loglevel", "error", "-i", voice, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"]), np.float32).copy()
        v = v[: int(keep * SR)]; fade = int(.45 * SR); v[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)     # drop its long echo tail
        v /= np.abs(v).max() + 1e-9
        i = int(at * SR); v = v[: len(out) - i]
        duck = np.ones(len(out), np.float32)
        a, b = max(0, i - int(.15 * SR)), min(len(out), i + len(v) + int(.3 * SR))
        ramp = np.minimum(1, np.minimum(np.arange(b - a) / (.15 * SR), (b - a - np.arange(b - a)) / (.3 * SR)))
        duck[a:b] = 1 - .62 * ramp.astype(np.float32)
        out *= duck[:, None]
        out[i:i + len(v)] += (v * .92)[:, None]
        print("voice", os.path.basename(voice), round(len(v) / SR, 2), "s at", at)
    elif voice: print("NO VOICE", voice)
    out /= max(1.0, np.abs(out).max() / .95)
    out[-int(SR * .35):] *= np.linspace(1, 0, int(SR * .35), dtype=np.float32)[:, None]
    with wave.open(path, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes())

def sound_in():
    begin((NENT + HOLD) / FPS)
    d = DUR; t = tt(d)
    # the valley: a deep rumble, lava and fire
    level = np.interp(t, [0, 2.1, 2.8, 4.0, 4.6, 6.0, 6.3, 7.2, 7.7, 8.2, 8.3, 8.7, 8.75, 10.6, d], [.07, .09, .28, .55, .36, .2, .03, .04, .14, .12, .004, .004, .45, .3, .12]).astype(np.float32)
    put(0, noise(d, 24, 110) * level, .8, 0, .15)
    put(0, noise(d, 200, 900, .6) * level, .12, 0, .2)
    for _ in range(42): bubble(rng.uniform(.1, 5.9), rng.uniform(.4, 1.0), rng.uniform(-.8, .8))
    crackle(0, 6.0, .42, 22); crackle(7.0, 1.2, .5, 35); crackle(9.7, 1.3, .7, 45)
    for a in (.3, 1.05, 1.7): whoosh(a, .35, .1, 2500, 8000, rng.uniform(-.6, .6))       # pages
    # the clock of the last night, ticking faster and faster
    at, gap, k = .2, .52, 0
    while at < 6.02:
        tick(at, .55 + .45 * smooth(0, 5.5, at), k % 2 == 1); at += gap; gap = max(.11, gap * .915); k += 1
    pad(0, 4.1, [73.4, 110, 146.8], 1.0, 1.5, .5)
    # the ground cracks
    for a, g in ((2.35, 1.0), (2.8, .7), (3.2, .85), (3.62, 1.0)):
        boom(a, .38 * g, 55, 1.0); crackle(a, .4, 1.2 * g, 105)
    whoosh(3.1, .95, .28, 80, 700)
    # it stands up: war drums
    boom(4.05, 1.0, 40, 2.2); crackle(4.05, .9, 1.2, 90)
    for a, g in ((4.05, 1), (4.45, .6), (4.65, .7), (4.85, 1), (5.2, .65), (5.37, .7), (5.55, .95), (5.72, .7), (5.89, 1.0)):
        drum(a, .85 * g, 82 if g > .8 else 104, -.2 if g > .8 else .3)
    brass(4.05, .9, [73.4, 110, 146.8], .9); brass(5.05, .5, [87.3, 130.8, 174.6], .9); brass(5.55, .6, [77.8, 116.5, 155.6], 1.0)
    for a in (4.3, 4.8, 5.2, 5.7): thud(a, 1.0, rng.uniform(-.5, .5)); crackle(a, .12, .7, 70)
    # silence; a heartbeat; the eyes
    for a in (6.3, 6.5): boom(a, .26, 46, .5)
    put(6.15, sine(np.linspace(300, 1200, int(.7 * SR)), .7) * (tt(.7) / .7).astype(np.float32) ** 3, .05, 0, .6)
    bell(6.87, 1174.7, 1.1, 1.2); bell(6.87, 1760, .6, 1.0, .3); brass(6.87, .6, [146.8, 207.7, 293.7], .65); boom(6.87, .4, 36, 1.0)
    # two steps
    for a, p in zip((7.72, 8.08), (.45, -.3)):
        boom(a, .8, 36, .75, p); crackle(a, .25, 1.0, 90, p); drum(a, .8, 62, p)
    # ---- everything stops; it draws breath
    cut = int(8.3 * SR); fade = int(.07 * SR)
    for bus in (dry, wet):
        bus[cut - fade:cut] *= np.linspace(1, 0, fade, dtype=np.float32)[:, None]; bus[cut:] *= .04
    breath = noise(.42, 300, 2600, .5) * (tt(.42) / .42).astype(np.float32) ** 2.2
    put(8.28, breath, .2, 0, .05)
    boom(8.32, .2, 44, .3)
    early = dry.copy(), wet.copy()                    # keep what came before, so the roar can tower over it
    dry[:] = 0; wet[:] = 0
    # ---- ROAR
    R = 8.72
    d = 1.9; t = tt(d)
    put(R, (np.sin(2 * np.pi * np.cumsum(28 + 55 * np.exp(-t * 5)) / SR) * np.exp(-t * 1.7)).astype(np.float32), 1.0, 0, .1)    # the floor drops
    boom(R, 1.5, 38, 2.0); put(R, noise(.3, 60, 7000) * env(.3, .002, .05, 11), .7, 0, .4)                                    # impact
    growl(R, 1.75, 58, 1.0, ((430, 160), (900, 240)), 17)
    growl(R + .015, 1.65, 87, .85, ((700, 220), (1350, 350)), 23)
    growl(R + .03, 1.35, 174, .45, ((1100, 300), (2400, 600)), 31)
    fire = np.interp(tt(2.0), [0, .04, .35, 1.3, 2.0], [0, 1, .75, .65, 0]).astype(np.float32)
    put(R, noise(2.0, 110, 1100, .5) * fire, .8, -.3, .3); put(R, noise(2.0, 700, 3800, .5) * fire, .42, .3, .3); put(R, noise(2.0, 3500, 9000) * fire, .14, 0, .2)
    crackle(R, 1.7, 1.6, 120); whoosh(R, .6, .7, 200, 5000)
    brass(R, 1.1, [36.7, 55, 73.4, 77.8], 2.2)
    # ---- the fire climbs into the sky, and the name
    whoosh(9.55, .8, .6, 150, 2500); boom(9.74, .9, 41, 1.3); brass(9.74, 1.25, [73.4, 110, 146.8, 220, 293.7], 1.2); drum(9.74, 1.2, 74)
    roar_at = int(R * SR)
    dry[roar_at:] = np.tanh(dry[roar_at:] * .9) * 1.35; wet[roar_at:] *= 1.1
    dry[:] += early[0] * .55; wet[:] += early[1] * .55
    master(os.path.join(WORK, "sound_in.wav"), os.path.join(VOICES, "magmar_intro1.wav"), 6.02, 2.32)

def sound_out():
    begin((NDEF + HOLD) / FPS)
    d = DUR; t = tt(d)
    crackle(0, 1.6, 1.0, 50); put(0, noise(d, 24, 110) * np.interp(t, [0, .5, 2, 4, d], [.3, .3, .1, .02, 0]).astype(np.float32), .7, 0, .15)
    pad(0, .7, [73.4, 116.5], 1.2, .05, .3, 6)
    # the right answer lands
    whoosh(.15, .45, .45, 800, 9000, .6)
    boom(.55, 1.0, 44, 1.8); bell(.55, 1318.5, 1.5); bell(.58, 1975.5, 1.0, pan=.4); crackle(.55, .25, 1.2, 100)
    growl(.66, .9, 82, .22, ((600, 220), (1100, 300)), 9)
    # the first drops, then the rain
    for a, f in ((.86, 2100), (1.02, 1700), (1.13, 2350), (1.24, 1500), (1.31, 1950)): put(a, sine(np.linspace(f, f * .6, int(.07 * SR)), .07) * env(.07, .002, None, 45), .16, rng.uniform(-.7, .7), .5)
    rain = np.interp(t, [0, .9, 2.0, 5.6, 6.7, d], [0, 0, 1, .85, 0, 0]).astype(np.float32)
    for pan in (-.8, .8): put(0, noise(d, 900, 8500, .4) * rain, .1, pan, .15); put(0, noise(d, 150, 700, .5) * rain, .07, pan, .15)
    for _ in range(220):
        a = rng.uniform(1.0, 6.3); f = rng.uniform(1400, 4200)
        put(a, sine(f, .03) * env(.03, .001, None, 130), rng.uniform(.015, .06), rng.uniform(-.9, .9), .35)
    # steam: the fire hisses out
    hiss = np.interp(t, [0, 1.1, 1.9, 3.2, 4.8, d], [0, 0, 1, .55, 0, 0]).astype(np.float32) * (1 + .4 * np.sin(2 * np.pi * 7 * t)).astype(np.float32)
    put(0, noise(d, 3200, 11000) * hiss, .09, 0, .2)
    crackle(1.6, 1.8, .55, 18)
    # a lullaby on a music box (three beats to a bar)
    pad(2.2, 4.2, [130.8, 196, 261.6, 329.6], .75, 1.2, 1.0, 3)
    beat = .36
    tune = ((0, 783.99), (1, 659.25), (2, 523.25), (3, 587.33), (4, 698.46), (5, 880.0), (6, 783.99), (8, 659.25), (9, 698.46), (10, 587.33), (11, 493.88), (12, 523.25))
    for b, f in tune: bell(2.45 + b * beat, f, .75, 1.6, -.25 + .04 * b, .6)
    for b, f in ((0, 261.63), (3, 293.66), (6, 261.63), (9, 196.0), (12, 261.63)): bell(2.45 + b * beat, f, .5, 1.8, -.4)
    # it lies down and snores
    boom(5.72, .45, 46, 1.0); crackle(5.72, .15, .5, 60)
    for a in (5.95, 7.55):
        ln = .95; e = np.sin(np.pi * np.clip(tt(ln) / ln, 0, 1)) ** 2
        put(a, (noise(ln, 90, 480) * (.6 + .4 * np.sin(2 * np.pi * 26 * tt(ln))) * e).astype(np.float32), .2, -.1, .2)
        put(a + 1.0, noise(.45, 500, 1800) * env(.45, .15, .25), .045, -.1, .3)
    put(6.0, sine(np.linspace(500, 900, int(.3 * SR)), .3) * env(.3, .05, .1), .045, .2, .5)   # the cap arrives
    # morning: the books land, one stack for each day, and each day gets its tick
    pad(6.2, DUR - 6.2, [130.8, 196, 261.6, 329.6, 392, 523.3], 1.25, 1.1, .8, 4)
    for day in range(7):
        for k in range(4):
            if (day + k) % 2 == 0: thud(6.0 + day * .09 + k * .2 + .62, .55, -.7 + day * .23)
        bell(7.45 + day * .09, (523.25, 587.33, 659.25, 698.46, 783.99, 880.0, 987.77)[day], 1.0, 1.4, -.7 + day * .23, .5)
    for f in (1046.5, 1318.5, 1568.0): bell(8.14, f, .9, 2.0, rng.uniform(-.4, .4))
    for a, p in ((6.55, .6), (6.72, .65), (7.0, -.7), (8.0, .5), (8.18, .55), (8.5, -.5)):
        ln = .11; put(a, sine(np.linspace(2600, 4300, int(ln * SR)) + 250 * np.sin(2 * np.pi * 38 * tt(ln)), ln) * env(ln, .012, .03), .06, p, .6)
    master(os.path.join(WORK, "sound_out.wav"), os.path.join(VOICES, "magmar_fall.wav"), 2.95, 2.1)

def encode(part, crf=24):
    out = os.path.join(ROOT, "assets", "cutscenes", "magmar-%s.mp4" % part)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    while True:
        subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", os.path.join(FIN, part + "_%04d.jpg"), "-i", os.path.join(WORK, "sound_%s.wav" % part),
                               "-c:v", "libx264", "-preset", "slow", "-crf", str(crf), "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", "-shortest", out])
        size = os.path.getsize(out)
        print(out, round(size / 1e6, 2), "MB, crf", crf)
        if size < 3.9e6 or crf >= 34: break
        crf += 2

if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) > 1 else "all"
    if what in ("sound", "all"): sound_in(); sound_out(); print("sound ok")
    if what in ("picture", "all"):
        jobs = [("in", i) for i in range(NENT + HOLD)] + [("out", i) for i in range(NDEF + HOLD)]
        if len(sys.argv) > 2: jobs = [(j.split(":")[0], int(j.split(":")[1])) for j in sys.argv[2:]]
        from multiprocessing import Pool
        with Pool(4) as p: p.map(picture, jobs)
        print("picture ok,", len(HAVE), "rendered frames")
    if what in ("encode", "all"): encode("in"); encode("out")
