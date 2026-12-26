"""Finishing: glow, movie bars, captions, titles, the boss's voice and a soundtrack made from scratch.
   FILM_WORK=<folder holding raw/> python post.py [picture|sound|both]   writes assets/cutscenes/chronos-in.mp4 and -out.mp4"""
import os, sys, math, wave, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.environ.get("FILM_WORK", HERE)
RAW = os.path.join(WORK, "raw"); FIN = os.path.join(WORK, "fin"); os.makedirs(FIN, exist_ok=True)
OUT = os.path.join(HERE, "..", "..", "..", "assets", "cutscenes"); VOICES = os.path.join(HERE, "..", "voices")
FPS, ENT, DEF = 24, 10.7 + 7 / 24, 9.0
ENTF, TOTALF = int(round(ENT * FPS)), int(round((ENT + DEF) * FPS))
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

# where he speaks, film seconds -> (voice file, from, to): the same table film.py uses to move his mouth
VOICE = [(6.25, "chronos_intro1", 1.1, 2.45), (8.35, "chronos_intro1", 2.75, 4.1), (9.8, "chronos_intro1", 4.45, 5.35),
         (ENT + 2.55, "chronos_fall", 1.0, 3.55), (ENT + 5.2, "chronos_fall", 5.2, 6.75)]

def picture(i):
    t = i / FPS; u = t - ENT
    im = Image.open(os.path.join(RAW, "%04d.png" % i)).convert("RGB")
    im = im.resize((W, PH), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 60, 2))
    a = glow(im) * VIG
    white = 0.0
    for when, amt in ((4.25, .2), (8.02, .16), (ENT + 7.65, .25)):
        if t >= when: white = max(white, amt * math.exp(-(t - when) * 7))
    a = a + (np.array((255, 236, 190), np.float32) - a) * white
    dark = smooth(0, .6, t) * (1 - smooth(ENT - .35, ENT - .03, t)) if i < ENTF else smooth(ENT, ENT + .35, t) * (1 - smooth(ENT + DEF - .35, ENT + DEF - .02, t))
    a = a * dark
    cv = Image.new("RGBA", (W, H), (0, 0, 0, 255))
    cv.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (0, TOPY))
    cap = H - TOPY + 30; it = "DejaVuSerif.ttf"; gold = (255, 220, 140)
    text(cv, "Far away, in the land of Later…", cap, 28, window(t, .7, 2.9), it, (220, 208, 245))
    text(cv, "“Start tomorrow.”", cap, 28, window(t, 6.25, 7.9), it, gold)
    text(cv, "“Start never. Ha!”", cap, 28, window(t, 8.35, 10.9), it, gold)
    text(cv, "One small job… done. Then another.", cap, 28, window(u, .3, 2.2), it, (200, 240, 205))
    text(cv, "“I’ll start… tomorrow…”", cap, 28, window(u, 2.55, 6.6), it, gold)
    text(cv, "…or right now.", cap, 28, window(u, 6.9, 8.8), it, (255, 240, 210))
    k = window(t, 9.45, ENT, .15, .2); s = 1 + .25 * (1 - smooth(9.45, 9.75, t))
    text(cv, "THE DEADLINE KING", TOPY + PH - 122, int(60 * s), k, track=8, fill=(255, 238, 196), glowc=(190, 100, 20))
    text(cv, "THE BOSS OF PUTTING IT OFF", TOPY + PH - 44, 17, k, track=6, fill=(255, 232, 196), glowc=(20, 0, 40))
    k = smooth(7.65, 8.1, u)
    text(cv, "BOSS DEFEATED", TOPY + PH - 122, int(58 * (1 + .2 * (1 - k))), k, track=12, fill=(255, 236, 190), glowc=(255, 140, 20))
    text(cv, "STARTING BEATS LATER", TOPY + PH - 46, 17, k, track=6, fill=(255, 244, 222), glowc=(20, 0, 40))
    cv.convert("RGB").save(os.path.join(FIN, "%04d.jpg" % i), quality=94)

# ---------------------------------------------------------------- sound
SR = 44100
DUR = TOTALF / FPS
N = int(SR * (DUR + .5))
rng = np.random.default_rng(5)
dry = np.zeros((N, 2), np.float32); wet = np.zeros((N, 2), np.float32)

vox = np.zeros((N, 2), np.float32)

def put(at, x, gain=1.0, pan=0.0, rev=0.25):
    i = int(at * SR)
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

def reed(f, d):
    t = tt(d); ph = 2 * np.pi * f * t + .012 * f * np.sin(2 * np.pi * 5 * t) / 5
    return sum(np.sin(ph * h) / h for h in range(1, 10)).astype(np.float32)
def brass(at, f, d, g=1.0, pan=0):
    put(at, np.tanh(reed(f, d) + reed(f * 1.006, d)) * env(d, .06, .25), .075 * g, pan, .5)
def tick(at, g=1.0, hi=False, pan=0):
    put(at, noise(.035, 2200 if hi else 1300, 6500) * env(.035, .001, None, 150), .55 * g, pan, .4)
    put(at, sine(1900 if hi else 1350, .06) * env(.06, .001, None, 70), .1 * g, pan, .4)

def sound():
    E = ENT
    # --- a sleepy tune over a great slow clock
    pad(0, 6.2, [73.4, 110, 146.8], .9, 1.0, 1.0, 4)
    for i in range(6): tick(.2 + i * .5, .8, i % 2 == 0, .3 if i % 2 else -.3)
    for i, n in enumerate((293.7, 349.2, 440, 415.3, 349.2, 293.7)): bell(.4 + i * .42, n, .8, 1.6, -.4 + i * .15)
    for i in range(6):                                   # torches catch, one after another
        a = .35 + i * .38; pan = -.7 if i % 2 == 0 else .7
        whoosh(a, .35, .22, 200, 2400, pan)
        for _ in range(14): put(a + rng.uniform(.1, 1.2), noise(.012, 1800, 9000) * env(.012, .001, None, 200), rng.uniform(.05, .2), pan, .3)
    # the hourglass turns: a creak, a thud, then sand
    d = 1.0; t = tt(d); put(3.25, np.tanh(sine(120 + 60 * t + 8 * np.sin(2 * np.pi * 27 * t), d) * 3) * env(d, .1, .2), .1, -.5, .5)
    whoosh(3.25, 1.0, .5, 120, 1400, -.5); boom(4.25, .9, 46, 1.6, -.4); bell(4.25, 587, 1.1, 2.0, -.4)
    put(4.3, noise(6.2, 2600, 9000) * env(6.2, .3, .8), .05, -.5, .2)
    for _ in range(90):                                   # pages take flight
        a = 4.35 + rng.uniform(0, 2.4); ln = rng.uniform(.05, .14)
        put(a, noise(ln, 900, 7000, .5) * np.sin(np.pi * tt(ln) / ln).astype(np.float32) ** 2, rng.uniform(.06, .2), rng.uniform(-1, 1), .35)
    whoosh(4.3, 1.4, .3, 300, 4000)
    bell(5.42, 1174.7, 1.0, 1.4); bell(5.42, 1661, .6, 1.2, .3)          # quiet: the eyes open
    # he rises
    d = 1.9; t = tt(d); put(5.95, noise(d, 30, 180) * (t / d).astype(np.float32) * env(d, .2, .2), .5, 0, .3)
    pad(6.0, 1.4, [73.4, 87.3, 110, 146.8], 1.7, 1.0, .15, 6)
    for i, n in enumerate((146.8, 174.6, 220, 233.1)): brass(6.1 + i * .3, n, .5, 1.4)
    for i in range(10): tick(6.0 + 1.3 * (1 - (1 - i / 10) ** 1.6), .6, i % 2 == 0)
    tick(7.62, .9, False); whoosh(7.8, .22, .5, 500, 7000, .5)               # near silence before it
    # the sceptre comes down
    boom(8.02, 1.4, 36, 2.6, .3); clank(8.02, 2.2, 610, .4); clank(8.03, 1.2, 1240, .3); crackle(8.02, .5, 1.0, 80)
    put(8.02, noise(1.2, 150, 5000) * env(1.2, .004, .3, 3.5), .45, 0, .5)
    # the roar, into the lens
    d = 1.1; t = tt(d); f = 105 * (1 + .25 * np.exp(-t * 6)) * (1 - .18 * t); ph = 2 * np.pi * np.cumsum(f) / SR
    roar = sum(np.sin(ph * h) / h ** .8 for h in range(1, 18)).astype(np.float32) * (1 + .5 * np.sin(2 * np.pi * 34 * t)).astype(np.float32)
    put(8.38, np.tanh(roar + 1.6 * noise(d, 200, 2500)) * env(d, .03, .3), .42, 0, .45)
    boom(8.38, 1.2, 42, 1.8); whoosh(8.34, .5, .6, 200, 5000)
    for n, pan in ((146.8, -.3), (220, .3), (293.7, 0), (349.2, .1)): brass(9.45, n, 1.3, 1.5, pan)
    boom(9.45, .9, 45, 1.4)
    for at, n in ((10.1, 277.2), (10.35, 261.6)): brass(at, n, .24, 1.2)
    brass(10.6, 146.8, .4, 1.8); brass(10.6, 220, .4, 1.4)
    # --- the defeat: bright ticks climbing as jobs get done
    pad(E, 2.6, [87.3, 130.8, 174.6], .8, .4, .5, 4)
    for i, n in enumerate((523.3, 587.3, 659.3, 698.5, 784, 880, 987.8, 1046.5)):
        a = E + .22 + i * .17; tick(a, 1.0, True, -.5 + i * .14); bell(a, n, 1.0, 1.2, -.5 + i * .14)
        whoosh(a + .35, .4, .1, 800, 5000, -.5 + i * .14)
    put(E + 1.8, noise(1.55, 2600, 9000) * env(1.55, .1, .7), .09, -.4, .3)   # the last grains
    for a in (1.95, 2.45, 3.05): tick(E + a, .7, False)
    bell(E + 3.38, 196, 2.2, 2.4, -.3); bell(E + 3.38, 294, 1.0, 2.0, -.2)
    whoosh(E + 3.3, .7, .35, 400, 5000, -.3)             # the crown slips, drops and spins on the marble
    def ring_hit(a, g, pan=-.25):
        clank(a, g * 1.6, 1330, pan); clank(a + .004, g, 870, pan); tick(a, g * .8, True, pan)
    boom(E + 4.0, .55, 75, .7, -.3); ring_hit(E + 4.0, 1.3)
    a, gap = 4.19, .19
    while a < 5.45:
        ring_hit(E + a, .25 + .35 * (5.45 - a) / 1.3, -.25 + .2 * math.sin(a * 20)); a += gap; gap = max(.045, gap * .88)
    ring_hit(E + 5.46, .9)
    pad(E + 5.5, 3.5, [130.8, 196, 261.6, 329.6, 392], 1.3, 1.4, 1.0, 4)     # he picks up the pencil and starts
    bell(E + 6.3, 659.3, .9, 1.6, .3); tick(E + 6.25, .6, False, .3)
    for a, ln in ((7.2, .2), (7.42, .22)):
        put(E + a, noise(ln, 2500, 7000) * (np.abs(np.sin(2 * np.pi * 10 * tt(ln))) ** .5).astype(np.float32) * env(ln, .02, .06), .3, .1, .15)
    for i, n in enumerate((523.3, 659.3, 784, 1046.5, 1318.5)): bell(E + 7.65 + i * .09, n, 1.4, 2.4, -.4 + i * .2)
    boom(E + 7.65, .8, 52, 1.3)
    for n in (261.6, 329.6, 392): brass(E + 7.7, n, 1.2, 1.2)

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
    out /= np.abs(out).max() / .9
    def line(name, a, b):
        with wave.open(os.path.join(VOICES, name + ".wav")) as w:
            rate = w.getframerate(); w.setpos(int(a * rate))
            x = np.frombuffer(w.readframes(int((b - a) * rate)), np.int16).astype(np.float32) / 32768
        x = np.interp(np.arange(int(len(x) * SR / rate)) * rate / SR, np.arange(len(x)), x).astype(np.float32)
        k = int(.03 * SR); x[:k] *= np.linspace(0, 1, k); x[-k:] *= np.linspace(1, 0, k); return x
    for at, name, a, b in VOICE:
        x = line(name, a, b); i = int(at * SR); x = x[: len(out) - i]; vox[i:i + len(x)] += x[:, None]
    vox[:] *= .95 / max(1e-6, np.abs(vox).max())
    loud = (np.abs(vox[: len(out), 0]) > .015).astype(np.float32)
    k = int(.22 * SR); duck = np.minimum(1, np.convolve(loud, np.ones(k, np.float32) / k, "same") * 4)
    out = out * (1 - .62 * duck)[:, None] + vox[: len(out)]
    out = np.clip(out, -.97, .97)
    for a, b in ((ENT - .4, ENT), (DUR - .7, DUR)):
        i, j = int(a * SR), min(int(b * SR), len(out)); out[i:j] *= np.linspace(1, 0, j - i, dtype=np.float32)[:, None]
    with wave.open(os.path.join(WORK, "sound.wav"), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out * 32767).astype(np.int16).tobytes())

def encode():
    os.makedirs(OUT, exist_ok=True)
    for name, first, n in (("chronos-in", 0, ENTF), ("chronos-out", ENTF, TOTALF - ENTF)):
        subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-start_number", str(first), "-i", os.path.join(FIN, "%04d.jpg"),
                               "-ss", str(first / FPS), "-t", str(n / FPS), "-i", os.path.join(WORK, "sound.wav"), "-frames:v", str(n),
                               "-c:v", "libx264", "-preset", "slow", "-crf", "27" if name.endswith("-in") else "24", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", os.path.join(OUT, name + ".mp4")])

if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) > 1 else "both"
    if what in ("sound", "both"): sound(); print("sound ok")
    if what in ("picture", "both"):
        from multiprocessing import Pool
        with Pool(4) as p: p.map(picture, range(TOTALF))
        print("picture ok"); encode(); print("video ok")
