"""Finishing: glow, movie bars, captions, titles, the boss's voice and a soundtrack made from scratch.
   FILM_WORK=<folder holding raw/> python post.py [picture|sound|both]   writes assets/cutscenes/glacius-in.mp4 and -out.mp4"""
import os, sys, math, wave, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.environ.get("FILM_WORK", HERE)
RAW = os.path.join(WORK, "raw"); FIN = os.path.join(WORK, "fin"); os.makedirs(FIN, exist_ok=True)
OUT = os.path.join(HERE, "..", "..", "..", "assets", "cutscenes"); VOICES = os.path.join(HERE, "..", "voices")
FPS, ENT, LAST, HOLD = 24, 12.5, 528, 36
STAY = 2.5                                         # the entrance lingers on the title while the golem finishes speaking
ENTF, STAYF = int(ENT * FPS), int(STAY * FPS)
TOTALF = LAST + STAYF + HOLD
def V(t): return t if t < ENT else t + STAY        # film time to video time (the defeat starts after the linger)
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
VIG = (1 - 0.42 * np.clip((((xx - W / 2) / (W * .62)) ** 2 + ((yy - PH / 2) / (PH * .72)) ** 2), 0, 1) ** 1.4).astype(np.float32)[..., None]

def glow(im):
    a = np.asarray(im, np.float32)
    hot = np.clip((a.max(axis=2) - 178) / 77, 0, 1)[..., None] * a
    small = Image.fromarray(hot.astype(np.uint8)).resize((W // 4, PH // 4), Image.BILINEAR)
    g1 = np.asarray(small.filter(ImageFilter.GaussianBlur(3)).resize((W, PH), Image.BILINEAR), np.float32)
    g2 = np.asarray(small.filter(ImageFilter.GaussianBlur(14)).resize((W, PH), Image.BILINEAR), np.float32)
    add = g1 * .42 + g2 * .5
    return 255 - (255 - a) * (255 - np.clip(add, 0, 255)) / 255

def text(layer, s, y, size, alpha, name="DejaVuSans-Bold.ttf", fill=(255, 255, 255), track=0, glowc=None):
    if alpha <= 0.01: return layer
    f = font(name, size)
    widths = [f.getlength(c) + track for c in s]; total = sum(widths) - track
    t = Image.new("RGBA", layer.size, (0, 0, 0, 0)); d = ImageDraw.Draw(t)
    x = (W - total) / 2
    for c, w in zip(s, widths):
        d.text((x, y), c, font=f, fill=(*fill, int(255 * alpha))); x += w
    if glowc:
        halo = Image.new("RGBA", layer.size, (*glowc, 0)); halo.putalpha(t.getchannel("A").filter(ImageFilter.GaussianBlur(9)).point(lambda v: min(255, int(v * 2.2))))
        layer.alpha_composite(halo)
    layer.alpha_composite(t)
    return layer

def picture(i):
    lingering = ENTF <= i < ENTF + STAYF
    f = i if i < ENTF else (ENTF - 1 if lingering else min(i - STAYF, LAST - 1))
    vt = i / FPS                                   # video time
    t = vt if vt < ENT else (ENT - .01 if lingering else vt - STAY)     # film time
    u = t - ENT
    im = Image.open(os.path.join(RAW, "%04d.png" % f)).convert("RGB")
    zoom = 1 + max(0, i - LAST - STAYF) / HOLD * .025
    if lingering: zoom = 1 + (i - ENTF) / STAYF * .05
    if zoom > 1:
        w, h = im.size; dw, dh = w * (1 - 1 / zoom) / 2, h * (1 - 1 / zoom) / 2
        im = im.crop((dw, dh, w - dw, h - dh))
    im = im.resize((W, PH), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 60, 2))
    a = glow(im) * VIG
    # flashes and fades
    white = 0.0
    for when, amt, fall in ((9.3, .35, 9), (10.75, .22, 8), (ENT + .66, .28, 8), (ENT + 6.15, .34, 6)):
        if t >= when: white = max(white, amt * math.exp(-(t - when) * fall))
    a = a + (255 - a) * white
    if i < ENTF + STAYF: dark = smooth(0, .7, vt) * (1 - smooth(ENT + STAY - .45, ENT + STAY - .04, vt))
    else: dark = smooth(ENT + STAY, ENT + STAY + .4, vt)
    a = a * dark
    cv = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    cv.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (0, TOPY))
    # which part is playing (top bar)
    cap = H - TOPY + 30
    it = "DejaVuSerif.ttf"
    text(cv, "You knew this a minute ago…", cap, 28, window(t, .7, 2.55), it, (206, 226, 245))
    text(cv, "“Your mind will freeze.”", cap, 28, window(vt, 8.75, 10.8), it, (160, 232, 255))
    text(cv, "“Only clear thinking saves you.”", cap, 28, window(vt, 12.3, 14.8), it, (160, 232, 255))
    text(cv, "The answer comes back.", cap, 28, window(u, 2.5, 4.3), it, (255, 228, 170))
    text(cv, "“Snow… remembers…”", cap, 28, window(u, 4.5, 6.1), it, (160, 232, 255))
    # titles over the picture
    k = window(vt, 12.05, ENT + STAY, .2, .25)
    s = 1 + .25 * (1 - smooth(12.05, 12.35, vt))
    text(cv, "THE BLANK-OUT", TOPY + PH - 122, int(62 * s), k, track=10, glowc=(30, 140, 255))
    text(cv, "THE BOSS OF EXAM BLANK-OUTS", TOPY + PH - 44, 17, k, track=6, fill=(200, 232, 255))
    k = smooth(8.85, 9.35, u)
    text(cv, "BOSS DEFEATED", TOPY + PH - 122, int(58 * (1 + .2 * (1 - k))), k, track=12, fill=(255, 236, 190), glowc=(255, 150, 20))
    text(cv, "CLEAR THINKING BREAKS THE FREEZE", TOPY + PH - 46, 17, k, track=6, fill=(255, 244, 222))
    cv.convert("RGB").save(os.path.join(FIN, "%04d.jpg" % i), quality=94)

# ---------------------------------------------------------------- sound
SR = 44100
DUR = TOTALF / FPS
N = int(SR * (DUR + .5))
rng = np.random.default_rng(4)
dry = np.zeros((N, 2), np.float32); wet = np.zeros((N, 2), np.float32)

vox = np.zeros((N, 2), np.float32)

def put(at, x, gain=1.0, pan=0.0, rev=0.25, raw=False):
    i = int((at if raw else V(at)) * SR)
    if i >= N: return
    x = x[: N - i]
    st = np.stack([x * math.cos((pan + 1) * math.pi / 4), x * math.sin((pan + 1) * math.pi / 4)], 1) * gain * 1.41
    dry[i:i + len(x)] += st; wet[i:i + len(x)] += st * rev

def tt(d): return np.arange(int(d * SR)) / SR
def noise(d, lo=20, hi=12000, soft=0.15):
    n = int(d * SR); X = np.fft.rfft(rng.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR)
    X *= 1 / (1 + np.exp(-(f - lo) / (lo * soft + 1))) / (1 + np.exp((f - hi) / (hi * soft + 1)))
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
    put(at, np.tanh(sine(f, d) * 1.8) * env(d, .004, .2, 2.6), .75 * g, pan, .18)
    put(at, noise(.45, 30, 900) * env(.45, .003, .05, 9), .5 * g, pan, .35)
def clank(at, g=1.0, base=900, pan=0):
    d = 1.1; x = sum(sine(base * m * (1 + rng.uniform(-.01, .01)), d) * a for m, a in ((1, 1), (2.76, .55), (5.4, .3), (8.93, .18)))
    put(at, x * env(d, .002, .1, 6), .13 * g, pan, .6)
def crackle(at, d, g=1.0, dens=60, pan=0):
    for _ in range(int(d * dens)):
        o = rng.uniform(0, d); ln = rng.uniform(.006, .03)
        put(at + o, noise(ln, 1800, 11000) * env(ln, .001, None, 150), g * rng.uniform(.08, .4), pan + rng.uniform(-.6, .6), .3)
def whoosh(at, d, g=1.0, lo=200, hi=3000, pan=0):
    e = np.sin(np.pi * np.clip(tt(d) / d, 0, 1)) ** 2
    put(at, noise(d, lo, hi, .5) * e.astype(np.float32), g, pan, .35)
def bell(at, f, g=1.0, d=2.6, pan=0):
    x = sine(f, d) + .5 * sine(f * 2.01, d) * env(d, .001, None, 2) + .25 * sine(f * 3.02, d) * env(d, .001, None, 4)
    put(at, x * env(d, .003, .2, 2.0), .13 * g, pan, .7)
def pad(at, d, notes, g=1.0, a=.8, r=1.0, bright=4):
    t = tt(d)
    for k, f in enumerate(notes):
        for det, pan in ((-.0035, -.6), (.0035, .6)):
            ff = f * (1 + det)
            x = sum(np.sin(2 * np.pi * ff * h * t + rng.uniform(0, 6)) / h ** 1.6 for h in range(1, bright + 1)).astype(np.float32)
            x *= 1 + .12 * np.sin(2 * np.pi * (.2 + k * .07) * t).astype(np.float32)
            put(at, x * env(d, a, r), .045 * g, pan, .45)

def sound():
    # wind all the way through, louder in the storm
    d = DUR; t = tt(d)
    level = np.interp(t, [V(x) for x in (0, 2.4, 2.6, 4.8, 8.4, 8.8, 9.4, 10.8, 11.2, 12.2, 12.5, 14, 18.6, 18.8, 20)] + [d], [.03, .05, .22, .34, .2, .05, .07, .12, .5, .25, .08, .1, .1, .22, .08, .05]).astype(np.float32)
    for pan, ph in ((-.7, 0), (.7, 2)):
        gust = (1 + .45 * np.sin(2 * np.pi * .31 * t + ph) * np.sin(2 * np.pi * .13 * t)).astype(np.float32)
        put(0, noise(d, 140, 1100, .6) * level * gust, .55, pan, .15)
    # --- the exam hall: clock ticking, pencil, then the frost
    for i in range(6):
        put(.15 + i * .42, noise(.03, 1500 if i % 2 else 1100, 5000) * env(.03, .001, None, 160), .5, .2 if i % 2 else -.2, .35)
    for a, ln in ((.2, .5), (.85, .35), (1.35, .3)):
        x = noise(ln, 2500, 7000) * (np.abs(np.sin(2 * np.pi * 9 * tt(ln))) ** .5).astype(np.float32) * env(ln, .03, .08)
        put(a, x, .07, -.1, .15)
    crackle(.45, 2.1, 1.0, 45, .4)
    whoosh(1.6, 1.05, .4, 600, 7000)
    pad(0, 3.0, [110, 130.8], .8, 1.2, .5)
    # --- the storm gathers
    boom(2.6, .85, 42, 2.4)
    pad(2.6, 6.2, [55, 82.4, 110, 116.5], 1.7, 1.5, .7, 6)
    for k in range(70):
        a = 2.8 + rng.uniform(0, 5.2); ln = rng.uniform(.05, .12)
        put(a, noise(ln, 900, 5000) * (np.abs(np.sin(2 * np.pi * 28 * tt(ln)))).astype(np.float32) * env(ln, .01, .03), rng.uniform(.06, .2), rng.uniform(-.9, .9), .35)
    crackle(3.0, 1.2, 1.3, 70)
    put(3.0, noise(2.2, 25, 160) * env(2.2, .8, .6), .55, 0, .2)
    # --- it builds itself: every piece slams home
    joins = [5.29, 5.49, 5.89, 6.09, 6.44, 6.84, 7.29, 7.44, 7.64, 7.74, 7.84, 7.94, 8.09, 8.24, 8.7]
    for k, w in enumerate(joins):
        big = w in (5.29, 5.49, 6.84, 8.7)
        whoosh(w - .4, .45, .18 if not big else .28, 300, 2600, (-1) ** k * .4)
        boom(w, .72 if big else .34, 46 if big else 70, 1.3 if big else .7, (-1) ** k * .3)
        clank(w, .9, 520 + 70 * k, (-1) ** k * .5)
        crackle(w, .2, .8, 60)
    # --- silence, a heartbeat, the eyes
    for a in (8.95, 9.13): boom(a, .28, 44, .5)
    bell(9.3, 1760, 1.4, 2.0); bell(9.3, 2637, .8, 1.6, .3); boom(9.3, .6, 36, 1.6)
    # --- the step and the roar
    boom(10.75, 1.25, 38, 2.6); crackle(10.75, .5, 1.4, 90)
    d = 1.65; t = tt(d)
    f0 = 74 + 22 * np.sin(np.pi * np.clip(t / d, 0, 1)) + 4 * np.sin(2 * np.pi * 23 * t)
    ph = 2 * np.pi * np.cumsum(f0) / SR
    saw = sum(np.sin(ph * h) / h * (1.0 + 2.2 * math.exp(-((h * 85 - 620) / 220) ** 2) + 1.3 * math.exp(-((h * 85 - 1150) / 260) ** 2)) for h in range(1, 30)).astype(np.float32)
    rough = (1 + .5 * np.sin(2 * np.pi * 31 * t) + .35 * noise(d, 20, 90)).astype(np.float32)
    put(10.9, np.tanh(saw * rough * 1.1) * env(d, .05, .55), .82, 0, .35)
    boom(10.9, 1.2, 31, 2.2)
    put(10.85, noise(d, 400, 6500, .4) * env(d, .1, .6), .42, 0, .3)
    pad(10.75, 1.9, [55, 58.3, 82.4, 164.8], 2.0, .05, .6, 7)
    # --- the linger on the title: a low chord and drifting frost
    put(12.3, sum(sine(f, 2.9) * a for f, a in ((55, 1), (82.4, .6), (116.5, .35))) * env(2.9, .4, .8), .2, 0, .4, raw=True)
    crackle(12.3, .8, .6, 30)
    # --- the defeat
    pad(12.55, 2.6, [73.4, 87.3, 110], 1.3, .3, .5, 5)
    whoosh(ENT + .2, .5, .7, 800, 9000, .6); bell(ENT + .2, 880, .7, 1.0, .6)
    boom(ENT + .66, 1.2, 40, 2.2); clank(ENT + .66, 2.0, 1200); crackle(ENT + .66, .5, 1.6, 100)
    bell(ENT + .66, 1318.5, 1.2); bell(ENT + .7, 1975.5, .8)
    d = 2.0; t = tt(d); f = 130 * np.exp(-t * .55) + 6 * np.sin(2 * np.pi * 11 * t); ph = 2 * np.pi * np.cumsum(f) / SR
    groan = sum(np.sin(ph * h) / h for h in range(1, 12)).astype(np.float32)
    put(ENT + .85, np.tanh(groan) * env(d, .15, .8), .34, 0, .4)
    # the answer is written: a note for every line, and the pencil
    pad(ENT + 2.1, 4.2, [130.8, 196, 261.6, 329.6], 1.0, 1.0, .8, 4)
    for i, n in enumerate((523.3, 659.3, 784, 1046.5)):
        bell(ENT + 2.35 + i * .47, n, 1.0, 2.2, -.3 + i * .2)
        ln = .4; put(ENT + 2.3 + i * .47, noise(ln, 2500, 7000) * (np.abs(np.sin(2 * np.pi * 10 * tt(ln))) ** .5).astype(np.float32) * env(ln, .03, .08), .08, 0, .1)
    # cracks spread, it kneels, it holds, it bursts
    crackle(ENT + 3.0, 3.0, 1.1, 30)
    boom(ENT + 5.55, .9, 40, 1.4); crackle(ENT + 5.55, .4, 1.3, 80)
    d = .85; t = tt(d)
    put(ENT + 5.3, sine(180 + 900 * (t / d) ** 2, d) * ((t / d) ** 2).astype(np.float32), .14, 0, .5)
    put(ENT + 5.3, noise(d, 1000, 9000) * ((t / d) ** 3).astype(np.float32), .25, 0, .3)
    b = ENT + 6.15
    boom(b, 1.35, 34, 3.0); put(b, noise(1.4, 1500, 12000) * env(1.4, .002, .3, 4.5), .65, 0, .5)
    for _ in range(150):
        o = rng.gamma(1.3, .22); bell(b + o, rng.uniform(1500, 6200), rng.uniform(.15, .55) * math.exp(-o), .5, rng.uniform(-1, 1))
    # the light comes back
    pad(b + .35, 5.2, [130.8, 196, 261.6, 329.6, 392, 523.3], 1.35, 1.1, 1.6, 5)
    for i, n in enumerate((392, 523.3, 659.3, 784)):
        bell(b + .9 + i * .22, n, 1.1, 2.6, -.4 + i * .27)
    for n in (523.3, 659.3, 784, 1046.5, 1568):
        bell(ENT + 8.8, n, 1.0, 3.0, rng.uniform(-.5, .5))
    boom(ENT + 8.85, .7, 52, 1.6)

    # a big hall around everything
    ir_n = int(2.4 * SR)
    out = dry.copy()
    for ch in range(2):
        ir = noise(2.4, 120, 6000) * np.exp(-tt(2.4) * 2.6).astype(np.float32); ir[: int(.018 * SR)] = 0
        ir /= np.sqrt((ir ** 2).sum())
        size = 1 << int(np.ceil(np.log2(N + ir_n)))
        tail = np.fft.irfft(np.fft.rfft(wet[:, ch], size) * np.fft.rfft(ir, size), size)[:N]
        out[:, ch] += tail.astype(np.float32) * .55
    out = out[: int(DUR * SR)]
    out = np.tanh(out * 1.15)
    out /= np.abs(out).max() / .93
    # the golem speaks: two halves of its first line round the roar, and its last words; the rest ducks under it
    def line(name):
        with wave.open(os.path.join(VOICES, name + ".wav")) as w:
            x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768; rate = w.getframerate()
        return np.interp(np.arange(int(len(x) * SR / rate)) * rate / SR, np.arange(len(x)), x).astype(np.float32)
    intro = line("glacius_intro1"); cut = int(2.3 * SR)
    for at, x in ((8.8, intro[:cut]), (12.35, intro[cut + int(.3 * SR):]), (V(ENT + 4.55), line("glacius_fall"))):
        i = int(at * SR); x = x[: len(out) - i] * .95
        vox[i:i + len(x)] += x[:, None]
    loud = (np.abs(vox[: len(out), 0]) > .015).astype(np.float32)
    k = int(.22 * SR); duck = np.minimum(1, np.convolve(loud, np.ones(k, np.float32) / k, "same") * 4)
    out = out * (1 - .62 * duck)[:, None] + vox[: len(out)]
    out = np.clip(out, -.97, .97)
    for a, b in ((ENT + STAY - .5, ENT + STAY), (DUR - 1.2, DUR)):
        i, j = int(a * SR), min(int(b * SR), len(out)); out[i:j] *= np.linspace(1, 0, j - i, dtype=np.float32)[:, None]
    with wave.open(os.path.join(WORK, "sound.wav"), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes())

def encode():
    os.makedirs(OUT, exist_ok=True)
    for name, first, n in (("glacius-in", 0, ENTF + STAYF), ("glacius-out", ENTF + STAYF, TOTALF - ENTF - STAYF)):
        subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-start_number", str(first), "-i", os.path.join(FIN, "%04d.jpg"),
                               "-ss", str(first / FPS), "-t", str(n / FPS), "-i", os.path.join(WORK, "sound.wav"), "-frames:v", str(n),
                               "-c:v", "libx264", "-preset", "slow", "-crf", "24", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", os.path.join(OUT, name + ".mp4")])

if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) > 1 else "both"
    if what in ("sound", "both"): sound(); print("sound ok")
    if what in ("picture", "both"):
        from multiprocessing import Pool
        with Pool(4) as p: p.map(picture, range(TOTALF))
        print("picture ok"); encode(); print("video ok")
