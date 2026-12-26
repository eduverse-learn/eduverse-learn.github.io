"""Sir Forget-a-Lot's two phase films, on the same set and creature as film.py (which this does not change).
   python phases.py stills p2 10 40 ...  |  render p2 [a b]  |  post p2 (or p3)
p2 "Angry": the spines forget their words and he splits into three.  p3 "Furious": a giant eraser rubs the world to blank paper."""
import os, sys, math, random, subprocess, wave
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import film as F
import post as P
import bpy
from mathutils import Vector, Euler, noise

HERE = F.HERE
P.VOICES = os.path.join(HERE, "..", "voices")
FPS = 24
S = F.S
LEN = {"p2": (126, 12), "p3": (132, 12)}                 # rendered frames, held frames
smooth, lerp, vl, clamp, setv, look = F.smooth, F.lerp, F.vl, F.clamp, F.setv, F.look
R = random.Random(23)
math_, value = F.math_, F.value

def emission_input(m):
    return next(n for n in m.node_tree.nodes if n.type == "EMISSION")

# ---------------------------------------------------------------- phase 2: lettering on the book spines
WORDS = ["OSMOSIS", "ALGEBRA", "ATOMS", "CELLS", "VERBS", "FORCES", "ANGLES", "IONS", "ENERGY", "POETRY"]
def spine_tex(word):
    w, h = 96, 512
    im = Image.new("L", (h, w), 0); d = ImageDraw.Draw(im)
    f = F.font(F.BOLD, 62)
    while f.getlength(word) > h - 70: f = F.font(F.BOLD, f.size - 3)
    d.text(((h - f.getlength(word)) / 2, 12), word, font=f, fill=255)
    d.line([(14, 6), (14, w - 6)], fill=200, width=7); d.line([(h - 14, 6), (h - 14, w - 6)], fill=200, width=7)
    p = os.path.join(F.TEX, "sp_%s.png" % word); im.rotate(90, expand=True).save(p)
    i = bpy.data.images.load(p); i.colorspace_settings.name = "Non-Color"; return i

def spine_mat(k):
    """gold lettering that flares and is gone as the forgetting passes over it, left to right"""
    m = bpy.data.materials.new("spine%d" % k); m.use_nodes = True
    t = m.node_tree; t.nodes.clear(); L = t.links.new
    o = t.nodes.new("ShaderNodeOutputMaterial")
    tx = t.nodes.new("ShaderNodeTexImage"); tx.image = spine_tex(WORDS[k]); tx.extension = "CLIP"
    g = t.nodes.new("ShaderNodeNewGeometry"); sp = t.nodes.new("ShaderNodeSeparateXYZ"); L(g.outputs["Position"], sp.inputs[0])
    nz = t.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 2.6; L(g.outputs["Position"], nz.inputs["Vector"])
    x = math_(t, "ADD", sp.outputs["X"], math_(t, "MULTIPLY", math_(t, "SUBTRACT", nz.outputs["Fac"], .5), 1.6))
    d = math_(t, "SUBTRACT", x, value(t.nodes, "front", -20.0))           # > 0: not reached yet
    keep = math_(t, "MULTIPLY", d, 5, True)
    hot = math_(t, "MULTIPLY", math_(t, "SUBTRACT", 1.0, math_(t, "MULTIPLY", math_(t, "ABSOLUTE", d), 3, True)), 1.0, True)
    a = math_(t, "MULTIPLY", tx.outputs["Color"], math_(t, "MAXIMUM", keep, hot), True)
    em = t.nodes.new("ShaderNodeEmission")
    cm = t.nodes.new("ShaderNodeMix"); cm.data_type = "RGBA"; cm.inputs["A"].default_value = (1.0, .66, .22, 1); cm.inputs["B"].default_value = (.4, 1.0, .9, 1)
    L(hot, cm.inputs["Factor"]); L(cm.outputs["Result"], em.inputs["Color"])
    L(math_(t, "ADD", 2.2, math_(t, "MULTIPLY", hot, 6.0)), em.inputs["Strength"])
    tr = t.nodes.new("ShaderNodeBsdfTransparent")
    mx = t.nodes.new("ShaderNodeMixShader"); L(a, mx.inputs["Fac"]); L(tr.outputs[0], mx.inputs[1]); L(em.outputs[0], mx.inputs[2])
    L(mx.outputs[0], o.inputs["Surface"]); return m

SPINES = []
BLOCKING = []                                   # the column and candle stand in front of the close-up shelf
def add_spines():
    mats = [spine_mat(k) for k in range(len(WORDS))]
    meshes = []
    for m in mats:
        me = F.plane_xz(1, 1); me.materials.append(m); meshes.append(me)
    for o in list(S.collection.objects):
        if o.name.startswith("bk") and o.parent and o.parent.name.startswith("case"):
            x, y, z = o.location; bw, _, bh = o.scale
            if bw < .1: continue
            s = F.obj("spine", R.choice(meshes), (), (x, y - .322, z), o.rotation_euler, (bw * .82, 1, bh * .88), o.parent)
            s.visible_shadow = False; SPINES.append(s)

# ---------------------------------------------------------------- three ghostly copies of him
def holo_copy(name, col):
    m = bpy.data.materials.new(name); m.use_nodes = True
    t = m.node_tree; t.nodes.clear(); L = t.links.new
    o = t.nodes.new("ShaderNodeOutputMaterial")
    lw = t.nodes.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = .45
    a = math_(t, "ADD", math_(t, "MULTIPLY", math_(t, "POWER", lw.outputs["Facing"], 1.8), .7), .05, True)
    a = math_(t, "MULTIPLY", a, value(t.nodes, "copies", 0.0), True)
    em = t.nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (*col, 1); em.inputs["Strength"].default_value = 1.15
    tr = t.nodes.new("ShaderNodeBsdfTransparent")
    mx = t.nodes.new("ShaderNodeMixShader"); L(a, mx.inputs["Fac"]); L(tr.outputs[0], mx.inputs[1]); L(em.outputs[0], mx.inputs[2])
    L(mx.outputs[0], o.inputs["Surface"]); return m

def family(o):
    for c in o.children:
        yield c; yield from family(c)

COPIES = []                       # (root, [(original, copy)])
def add_copies():
    orig = list(family(F.KNIGHT))
    eyem = F.emis("copyeye", (1.0, .55, 1.0), 4.0)
    cols = ((.4, .08, 1.0), (.95, .06, .5), (.06, .36, 1.0))
    for k, col in enumerate(cols):
        m = holo_copy("copy%d" % k, col)
        root = F.empty("copy%d" % k); pairs = []; table = {F.KNIGHT: root}
        for o in orig:
            c = o.copy(); S.collection.objects.link(c); c.parent = table[o.parent]; table[o] = c; pairs.append((o, c))
            if o.type == "MESH":
                c.visible_shadow = False
                for s in c.material_slots:
                    s.link = "OBJECT"; s.material = eyem if o in F.EYES else m
        COPIES.append((root, pairs))

def show_copy(k, pos, rz, sc):
    root, pairs = COPIES[k]
    root.location = pos; root.rotation_euler = (0, 0, rz); root.scale = (sc,) * 3
    for o, c in pairs:
        c.location = o.location; c.rotation_euler = o.rotation_euler; c.scale = o.scale
        c.hide_render = o.hide_render
def hide_copy(k):
    for o, c in COPIES[k][1]: c.hide_render = True

# ---------------------------------------------------------------- phase 3: the world rubbed to blank paper
def wipeable(m, world_=False):
    t = m.node_tree; L = t.links.new
    outn = next(n for n in t.nodes if n.type in ("OUTPUT_MATERIAL", "OUTPUT_WORLD"))
    src = outn.inputs["Surface"].links[0].from_socket
    if world_:
        v_ = t.nodes.new("ShaderNodeTexCoord").outputs["Generated"]
    else:
        v_ = t.nodes.new("ShaderNodeNewGeometry").outputs["Position"]
    sp = t.nodes.new("ShaderNodeSeparateXYZ"); L(v_, sp.inputs[0])
    if world_: depth, up = sp.outputs["Y"], sp.outputs["Z"]
    else: depth, up = math_(t, "ADD", sp.outputs["Y"], 14.0), math_(t, "SUBTRACT", sp.outputs["Z"], 3.2)
    depth = math_(t, "MAXIMUM", depth, .05)
    u = math_(t, "DIVIDE", sp.outputs["X"], depth); v = math_(t, "DIVIDE", up, depth)
    cb = t.nodes.new("ShaderNodeCombineXYZ"); L(u, cb.inputs["X"]); L(v, cb.inputs["Y"])
    nz = t.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 17; nz.inputs["Detail"].default_value = 4; L(cb.outputs[0], nz.inputs["Vector"])
    rag = math_(t, "MULTIPLY", math_(t, "SUBTRACT", nz.outputs["Fac"], .5), .2)
    ur = math_(t, "ADD", u, rag); vr = math_(t, "ADD", v, math_(t, "MULTIPLY", rag, .7))
    top = math_(t, "MULTIPLY", math_(t, "GREATER_THAN", vr, .085), math_(t, "LESS_THAN", ur, value(t.nodes, "w1", -3.0)))
    mid = math_(t, "MULTIPLY", math_(t, "MULTIPLY", math_(t, "LESS_THAN", vr, .085), math_(t, "GREATER_THAN", vr, -.085)),
                math_(t, "GREATER_THAN", ur, value(t.nodes, "w2", 3.0)))
    low = math_(t, "MULTIPLY", math_(t, "LESS_THAN", vr, -.085), math_(t, "LESS_THAN", ur, value(t.nodes, "w3", -3.0)))
    gone = math_(t, "ADD", math_(t, "ADD", top, mid), low, True)
    # the dark that opens round him, leaving a torn white edge
    a = math_(t, "POWER", math_(t, "DIVIDE", ur, .54), 2); b = math_(t, "POWER", math_(t, "DIVIDE", vr, .235), 2)
    d2 = math_(t, "ADD", math_(t, "POWER", a, 2.0), math_(t, "POWER", b, 2.0))     # a soft-cornered window
    dark = math_(t, "LESS_THAN", d2, value(t.nodes, "void", 0.0))
    paper = t.nodes.new("ShaderNodeMix"); paper.data_type = "RGBA"
    paper.inputs["A"].default_value = (.74, .70, .60, 1); paper.inputs["B"].default_value = (.006, .003, .012, 1); L(dark, paper.inputs["Factor"])
    em = t.nodes.new("ShaderNodeBackground" if world_ else "ShaderNodeEmission")
    L(paper.outputs["Result"], em.inputs["Color"])
    L(math_(t, "ADD", .95, math_(t, "MULTIPLY", math_(t, "SUBTRACT", nz.outputs["Fac"], .5), .25)), em.inputs["Strength"])
    mx = t.nodes.new("ShaderNodeMixShader"); L(math_(t, "MAXIMUM", gone, dark), mx.inputs["Fac"]); L(src, mx.inputs[1]); L(em.outputs[0], mx.inputs[2])
    L(mx.outputs[0], outn.inputs["Surface"])

def wipe_world():
    ms = [F.STONE, F.FLOOR, F.WOOD, F.PAGE, F.IRON, F.WAX, F.MOON, F.STAR, F.FLAME] + F.BOOKS
    ms += [bpy.data.materials[n] for n in ("pl", "pr")]
    for m in ms: wipeable(m)
    loose = {o for o, *_ in F.BURST} | {o for o, *_ in F.FLOATERS}
    SCENERY.extend(o for o in S.collection.objects if o.type == "MESH" and o not in loose and o.data.materials and o.data.materials[0] in ms)
    wipeable(F.world, True)

def giant_eraser():
    g = F.empty("giant")
    def pr(pts, d, m): return F.obj("g", F.prism(pts, d, .12), (m, m), parent=g)
    pr([(-2.9, -1.05), (.7, -1.05), (.7, 1.05), (-2.9, 1.05)], 1.3, F.BLUE)
    pr([(.85, -1.05), (2.4, -1.05), (3.0, -.3), (3.0, 1.05), (.85, 1.05)], 1.3, F.PINK)
    F.obj("gb", F.box(.2, 1.42, 2.2, .04), (F.CREAM, F.CREAM), (.78, 0, 0), parent=g)
    F.obj("gl", F.box(2.7, .06, 1.1), (F.tex_mat("gerase", F.erase_tex(), .5), F.BLUE), (-1.1, -.7, 0), parent=g)
    return g

SCENERY = []                                    # once all of it is paper, the painted sky alone shows it
CRUMB = []
def add_crumbs():
    m = F.mat("crumb", (.8, .28, .36), .7, emit=(.7, .2, .25), estr=.4)
    me = F.ico(.07, 1, .5, 3, False); me.materials.append(m)
    for _ in range(150):
        o = F.obj("crumb", me, ()); o.visible_shadow = False; CRUMB.append((o, [R.random() for _ in range(6)]))

# ---------------------------------------------------------------- shared state
GIANT = None
def setup(which):
    global GIANT
    for k in range(len(F.RINGS) // 2):
        n = emission_input(bpy.data.materials["ringin%d" % k])
        n.inputs["Color"].default_value = (.6, .12, 1.0, 1) if which == "p2" else (1.0, .05, .02, 1)
    if which == "p2":
        add_spines(); add_copies()
        for o in S.collection.objects:
            if o.parent is None and o.type in ("MESH", "LIGHT") and -6.3 < o.location.x < -3.2 and 1.2 < o.location.y < 4.3 and not o.name.startswith(("tile", "blk", "mist", "mote", "pg", "fb")):
                BLOCKING.append(o)
        C_ = S.cycles; C_.transparent_max_bounces = 28
    else:
        GIANT = giant_eraser(); add_crumbs(); wipe_world()

def common(t, rings_at):
    """everything that is the same in both: set the knight to rest, life in the room, rings and debris"""
    for n, (g, rest) in F.PIECES.items():
        g.location = rest + Vector((0, 0, math.sin(t * 2.1 + len(n)) * .07)); g.rotation_euler = (0, 0, 0); g.scale = (1, 1, 1)
        for o in g.children: o.hide_render = False
    for o in F.EYES: o.hide_render = False
    F.BELT.scale.y = .7
    for o, base in F.CLOAKS:
        o.hide_render = False; co = []
        for v in base:
            k = clamp((1.2 - v.z) / 6) ** 1.3; ph = t * 4.2 + v.z * 1.7 + v.x * .35
            co += (v.x + math.sin(ph) * .55 * k, v.y + math.cos(ph * 1.1) * .4 * k, v.z + (math.sin(math.atan2(v.y, v.x) * 7 + t * 3) * .4 if v.z < -4.4 else 0))
        o.data.vertices.foreach_set("co", co); o.data.update()
    for k, x in (("gone", 0), ("spirit", 1), ("solid", 0), ("solved", 0), ("warm", 0), ("forgot", 1.05), ("ribfade", 0), ("shaft", 0)):
        setv(k, x)
    for k in range(6): setv("rib%d" % k, 0)
    for o in F.RIBBONS: o.hide_render = True
    for o, r in F.GOLD + F.PUFFS: o.hide_render = True
    F.SHAFT.hide_render = True
    setv("drift", t * .5); setv("flow", -t * .9)
    for o, x, y, z, ph, sp_ in F.FLOATERS:
        o.location = (x + math.sin(t * sp_ + ph) * .8, y, z + math.sin(t * 1.4 * sp_ + ph * 2) * .45)
        o.rotation_euler = (t * sp_ * 2 + ph, math.sin(t + ph), ph + t * sp_)
    for n, (o, r) in enumerate(F.WISPS):
        life = (t * (.3 + r[0] * .3) + r[1]) % 1
        o.location = ((r[2] - .5) * 13, (r[3] - .5) * 8, life * (1.6 + r[4] * 4))
        o.scale = (math.sin(math.pi * life) * (.5 + r[5]),) * 3; o.hide_render = False
    # shockwaves and flying cards from the big beat
    for o, side, key, delay, big, upright in F.RINGS:
        a = t - rings_at - delay
        on = side == "in" and 0 <= a < .85
        o.hide_render = not on
        if on:
            r_ = .8 + big * (1 - math.exp(-a * 3.6))
            o.scale = (r_,) * 3; o.location = (0, 1.0, 3.5) if upright else (0, -2.4, .22); setv(key, max(0.0, 1 - a / .85) ** 1.3)
    for o, r in F.BURST:
        a = t - rings_at - r[5] * .08
        o.hide_render = not 0 <= a < 1.3
        if not o.hide_render:
            an = r[0] * math.tau; d = 2.0 + (4 + 7 * r[1]) * (1 - math.exp(-a * 2.6))
            o.location = (d * math.cos(an), .6 + r[2] * 2.6, 3.4 + d * .62 * math.sin(an) - a * a * .8)
            o.rotation_euler = (a * 7 * r[3], a * 5 * r[4], an); o.scale = (1 - smooth(.8, 1.3, a),) * 3

def candles(t, k_, col):
    F.FLAME.node_tree.nodes["Emission"].inputs["Color"].default_value = (*col, 1)
    for fl, li, power, ph, pos in F.CANDLES:
        flick = 1 + .4 * noise.noise((t * 9, ph, 0))
        fl.scale = (1.5 * k_, 1.5 * k_, 1.5 * k_ * (1 + .6 * noise.noise((t * 11, ph, 3)))); fl.hide_render = k_ < .02
        if li: li.data.energy = power * 1.5 * k_ * flick; li.data.color = col

def eyes(col, strength):
    n = F.EYE.node_tree.nodes["Emission"]
    n.inputs["Color"].default_value = (*col, 1); n.inputs["Strength"].default_value = strength

def cloak_colour(a, b):
    for name, col in (("ghost1", a), ("ghost2", b)):
        n = next(n for n in bpy.data.materials[name].node_tree.nodes if n.type == "MIX"); n.inputs["A"].default_value = (*col, 1)

def mist(col, amount):
    setv("mist", amount)
    for i in range(5):
        n = next(n for n in bpy.data.materials["mm%d" % i].node_tree.nodes if n.type == "MIX"); n.inputs["A"].default_value = (*col, 1)

def lights(**kw):
    table = {"moon": F.moonlight, "fill": F.fill, "wall": F.wallw, "inner": F.inner, "rimL": F.rimL, "rimR": F.rimR, "key": F.keyk, "warm": F.warmtop, "desk": F.desk_l}
    for k, l in table.items():
        e, c = kw.get(k, (0, None)); l.data.energy = e
        if c: l.data.color = c

# ---------------------------------------------------------------- phase 2
HIT2 = 3.62
def p2(t):
    common(t, HIT2)
    ramp = F.world.node_tree.nodes["Color Ramp"].color_ramp.elements
    ramp[0].color = (.07, .012, .09, 1); ramp[1].color = (.04, .008, .06, 1); ramp[2].color = (.008, .002, .024, 1)
    cloak_colour((.55, .14, 1.0), (.3, .03, .5)); mist((.2, .03, .36), .75)
    candles(t, 1.0, (.55, .12, 1.0))
    F.MOON.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 2.6
    pulse = math.exp(-(t - HIT2) * 3) if t >= HIT2 else 0
    lights(moon=(850, (.5, .2, 1.0)), fill=(70, (.45, .25, .85)), wall=(170, (.6, .1, .8)), inner=(110 * (1 + 1.5 * pulse), (.6, .2, 1.0)),
           rimL=(300 * (1 + 1.5 * pulse), (.9, .1, .65)), rimR=(280 * (1 + 1.5 * pulse), (.25, .25, 1.0)), key=(150, (.85, .72, 1.0)))
    front = lerp(-5.6, -3.0, smooth(.15, 1.3, t)) if t < 1.35 else lerp(-7.0, 11.0, smooth(1.4, 3.0, t))
    setv("front", front)
    for s in SPINES: s.hide_render = False
    for o in BLOCKING: o.hide_render = t < 1.35
    angry = smooth(.1, .5, t)
    eyes((1.0, .015, .3), .7 + .8 * angry + 1.0 * pulse)
    F.HEAD.scale = (1, 1, 1)
    plume = [o for o in F.HEAD.children if o.name.startswith(("fc", "ff"))]

    split = smooth(1.45, 2.05, t); back = smooth(3.0, 3.38, t); hero = smooth(HIT2 + .62, HIT2 + .72, t)
    rear = smooth(3.0, 3.4, t) * (1 - smooth(HIT2 - .04, HIT2 + .08, t))
    lunge = smooth(HIT2 - .04, HIT2 + .14, t) * (1 - hero)
    shake_ = math.sin(t * 46) * .09 * smooth(1.1, 1.45, t) * (1 - smooth(1.5, 1.9, t))
    F.KNIGHT.location = (shake_, .9 * rear - 3.0 * lunge, 2.9 + math.sin(t * 3) * .09 - .15 * rear)
    F.KNIGHT.rotation_euler = (-.14 * rear + .1 * lunge, 0, 0); F.KNIGHT.scale = (.5 * (1 + .12 * lunge),) * 3
    F.HEAD.location = F.PIECES["head"][1] + Vector((0, -.45 * lunge, 0)); F.HEAD.rotation_euler.x = .12 * lunge - .1 * rear
    # his armour stands off him, angrier
    spread = .45 * angry
    for n, dx in (("shL", -1), ("shR", 1)):
        F.PIECES[n][0].location += Vector((dx * spread, 0, spread * .7)); F.PIECES[n][0].rotation_euler.y = -dx * .2 * angry
    F.HEAD.location.z += .12 * angry
    rest_s = Vector((0, .42, 0))
    F.sword_pose(F.PIECES["sword"][1] + Vector((.3, -.6 * lunge, .2 * angry)), rest_s.lerp(Vector((1.0, .9, 0)), lunge))
    F.SHIELD.location = F.SHIELD.location.lerp(Vector((-5.6, -.2, .4)), lunge); F.SHIELD.rotation_euler = (0, -.08 - .35 * lunge, .35 + .35 * lunge)

    # the three copies: out of him, round in front of the lens, back into him, and at the end at his side
    seen = smooth(1.45, 1.75, t) * (1 - smooth(3.2, 3.4, t)) + smooth(HIT2 + .62, HIT2 + .9, t)
    setv("copies", min(1.0, seen))
    for k in range(3):
        if t < 1.45 or 3.4 <= t < HIT2 + .62: hide_copy(k); continue
        if t < 3.4:
            a = math.pi + k * math.tau / 3 + (t - 1.45) * 3.3
            ring = Vector((4.8 * math.sin(a), -3.6 + 3.8 * math.cos(a), 2.9 + math.sin(a * 2 + k) * .25))
            pos = Vector((0, .15 * k, 2.9)).lerp(ring, split * (1 - back))
            show_copy(k, pos, -.35 * math.sin(a) * (1 - back), .5 * (1 - .08 * back))
        else:
            spot = ((-4.0, 1.4, 3.3), (4.0, 1.4, 3.3), (0, 3.0, 4.6))[k]
            pos = Vector((0, .2, 2.9)).lerp(Vector(spot), smooth(HIT2 + .6, HIT2 + 1.0, t))
            show_copy(k, pos + Vector((0, 0, math.sin(t * 3 + k * 2) * .15)), (.3, -.3, 0)[k], .44 if k < 2 else .5)

    sh = lambda at, amt, fall=5: amt * math.exp(-(t - at) * fall) if t >= at else 0
    if t < 1.35:                                  # the spines forget
        k = smooth(0, 1.35, t)
        look(vl((-4.6, 2.4, 2.75), (-3.3, 2.65, 2.85), k), vl((-4.35, 5.0, 2.75), (-3.55, 5.0, 2.85), k), 46, 1.8, 0, t, roll=-.03)
    elif t < 3.0:                                 # one becomes three
        k = smooth(1.35, 3.0, t)
        look(vl((0, -14.6, 4.6), (0, -12.6, 3.3), k), vl((0, -1, 3.0), (0, -1, 3.3), k), 28, None, sh(1.45, .35), t)
    elif t < HIT2 - .05:                          # they rush home; a held breath
        k = smooth(3.0, 3.55, t)
        look(vl((0, -10.6, 2.6), (0, -11.4, 2.2), k), (0, 0, 4.1), 34, None, 0, t)
    elif t < HIT2 + .66:                          # face to the lens
        k = smooth(HIT2 - .05, HIT2 + .3, t); a = t - HIT2
        look(vl((.7, -10.4, 3.6), (.2, -8.3, 4.35), k), vl((.1, -2.4, 4.4), (.1, -3.2, 4.72), k), 40, None,
             .55 * math.exp(-max(0, a) * 4.2), t, roll=.09 * math.exp(-max(0, a) * 3) * math.sin(a * 26))
    else:                                         # four of him
        k = smooth(HIT2 + .66, 5.75, t)
        look(vl((.5, -13.0, 2.0), (0, -14.4, 2.5), k), vl((0, 0, 3.6), (0, 0, 3.5), k), 30, None, sh(HIT2 + .66, .12), t)

# ---------------------------------------------------------------- phase 3
HIT3 = 3.62
SWEEPS = ((1.05, 1.68, "w1", -.72, .72, .17), (1.75, 2.38, "w2", .72, -.72, -.01), (2.45, 3.08, "w3", -.72, .72, -.16))
def p3(t):
    common(t, HIT3)
    ramp = F.world.node_tree.nodes["Color Ramp"].color_ramp.elements
    ramp[0].color = (.05, .03, .035, 1); ramp[1].color = (.02, .012, .03, 1); ramp[2].color = (.006, .004, .016, 1)
    for a, b, k, u0, u1, v in SWEEPS:
        rest = (-3.0, 3.0, -3.0)[int(k[1]) - 1]
        setv(k, rest if t < a else lerp(u0, u1, (t - a) / (b - a)) if t < b else -rest)
    opened = smooth(3.05, 3.55, t)
    setv("void", 1.0 * opened if t >= 3.05 else 0.0)
    red = smooth(.0, .4, t)
    cloak_colour((1.0, .16, .1), (.45, .02, .05)); mist((.3, .04, .03), .45 * (1 - smooth(1.0, 1.6, t)))
    for o in [F.S.collection.objects[n] for n in F.S.collection.objects.keys() if n.startswith("mist")]:
        o.hide_render = t > 1.5
    candles(t, 1 - smooth(1.0, 1.5, t), (1.0, .2, .05))
    pulse = math.exp(-(t - HIT3) * 3) if t >= HIT3 else 0
    for o in SCENERY:
        if t >= 3.1: o.hide_render = True
    dk = 1 - .75 * opened
    near = .5 if HIT3 - .05 <= t < 4.4 else 1.0
    lights(moon=(700 * dk, (.8, .35, .35)), fill=(130 * dk, (.75, .45, .45)), wall=(150 * dk, (.8, .2, .15)), inner=(150 * (1 + 1.6 * pulse), (1.0, .25, .15)),
           rimL=(330 * near * (1 + pulse), (1.0, .1, .06)), rimR=(280 * near * (1 + pulse), (.6, .2, 1.0)), key=(170 * near, (1.0, .78, .7)))
    eyes((1.0, .02, .0), 1.5 * red + 1.2 * pulse + .15 * math.sin(t * 20))
    hover = smooth(.2, .9, t)
    lunge = smooth(HIT3 - .04, HIT3 + .14, t) * (1 - smooth(4.34, 4.44, t))
    rear = smooth(3.15, 3.5, t) * (1 - smooth(HIT3 - .04, HIT3 + .08, t))
    F.KNIGHT.location = (0, .9 * rear - 3.0 * lunge, 2.9 + .35 * hover + math.sin(t * 3) * .08)
    F.KNIGHT.rotation_euler = (-.14 * rear + .1 * lunge, 0, 0); F.KNIGHT.scale = (.55 * (1 + .1 * lunge),) * 3
    F.HEAD.location = F.PIECES["head"][1] + Vector((0, -.45 * lunge, 0)); F.HEAD.rotation_euler.x = .12 * lunge - .1 * rear
    for n, dx in (("shL", -1), ("shR", 1)):
        F.PIECES[n][0].location += Vector((dx * .7 * red, 0, .65 * red)); F.PIECES[n][0].rotation_euler.y = -dx * .42 * red
    # he orders it: the blade goes up, then points wherever the great eraser is rubbing
    up = smooth(.05, .45, t)
    loc = F.PIECES["sword"][1].lerp(Vector((3.9, -1.9, 1.0)), up); rot = Vector((0, .42, 0)).lerp(Vector((0, .05, 0)), up)
    for a, b, k, u0, u1, v in SWEEPS:
        if a <= t < b: rot.y = lerp(u0, u1, smooth(a, b, t)) * .8
    loc = loc.lerp(Vector((3.5, -2.4, .2)), lunge); rot = rot.lerp(Vector((1.25, .8, 0)), lunge)
    F.sword_pose(loc, rot)
    F.SHIELD.location = F.PIECES["shield"][1].lerp(Vector((-5.6, -.2, .4)), lunge); F.SHIELD.rotation_euler = (0, -.08 - .3 * lunge, .35 + .3 * lunge)

    # the great eraser
    tip = None
    pos, ry, sc = vl((0, 2.6, 13.0), (-9.0, 2.6, 6.4), smooth(.35, 1.05, t)), lerp(1.4, -.55, smooth(.35, 1.05, t)), 1.0
    for a, b, k, u0, u1, v in SWEEPS:
        if t >= a - .07:
            u = lerp(u0, u1, clamp((t - a) / (b - a)))
            rub = math.sin(t * 34)
            sgn = 1 if u1 > u0 else -1
            pos = Vector((u * 15.6 - sgn * 1.6 + sgn * rub * .4, 1.6, max(1.9, 3.2 + v * 15.6) + rub * .25))
            ry = -sgn * (.55 + rub * .08) + (0 if sgn > 0 else math.pi)
            sc = 1.35
    if t >= 3.1:                                  # it comes to rest behind him like a gravestone for everything
        k = smooth(3.1, 3.6, t)
        pos = pos.lerp(Vector((3.9 if t < 4.4 else 4.6, 4.0, 5.3 + math.sin(t * 2) * .2)), k); ry = lerp(ry % (2 * math.pi), 2 * math.pi - 1.15, k)
    if t >= 3.1: sc = lerp(1.35, 1.0, smooth(3.1, 3.6, t))
    GIANT.location = pos; GIANT.rotation_euler = (0, ry, 0); GIANT.scale = (sc,) * 3
    for n, (o, r) in enumerate(CRUMB):
        born = 1.05 + r[0] * 2.0
        a = t - born
        live = 0 < a < .8 and any(s[0] <= born < s[1] for s in SWEEPS)
        drifting = n < 60 and t > 4.4
        o.hide_render = not (live or drifting)
        if live:
            s = next(s for s in SWEEPS if s[0] <= born < s[1])
            u = lerp(s[3], s[4], (born - s[0]) / (s[1] - s[0]))
            o.location = (u * 16.6 + (r[1] - .5) * 2.2, 1.4 + r[2], 3.2 + s[5] * 16.6 + (r[3] - .5) * 2.4 + a * (r[4] * 2 - 1) - 5 * a * a)
            o.scale = (.6 + r[5] * 1.6,) * 3
        elif drifting:
            o.location = ((r[1] - .5) * 13, -1 + r[2] * 4, (r[3] * 6.5 + (t - 4.4) * (.3 + r[4])) % 6.8)
            o.scale = (.35 + r[5] * .6,) * 3
        o.rotation_euler = (t * 5 * r[1], t * 4 * r[2], r[3] * 6)
    for o, r in F.WISPS:
        if t > 1.2: o.hide_render = True
    if t > 1.4:
        for o, *_ in F.FLOATERS: o.hide_render = True
    else:
        for o, *_ in F.FLOATERS: o.hide_render = False

    sh = lambda at, amt, fall=5: amt * math.exp(-(t - at) * fall) if t >= at else 0
    if t < 1.02:                                  # up goes the blade
        k = smooth(0, 1.02, t)
        look(vl((-3.6, -8.6, 1.0), (-2.4, -9.4, .8), k), vl((.6, 0, 4.4), (.3, 0, 5.0), k), 31, None, sh(.05, .25), t, roll=.06)
    elif t < 3.3:                                 # everything is rubbed out
        shake_ = sum(sh(s[0], .22, 4) for s in SWEEPS) + .04
        look((0, -14.0, 3.2), (0, 0, 3.2), 28, None, shake_, t)
    elif t < HIT3 - .05:                          # silence in the dark
        k = smooth(3.3, 3.57, t)
        look(vl((0, -12.0, 3.2), (0, -12.6, 2.6), k), (0, 0, 4.4), 34, None, 0, t)
    elif t < 4.4:                                 # face to the lens
        k = smooth(HIT3 - .05, HIT3 + .3, t); a = t - HIT3
        look(vl((-.7, -10.6, 3.9), (-.2, -8.6, 4.7), k), vl((-.1, -2.4, 5.0), (-.1, -3.2, 5.4), k), 35, None,
             .55 * math.exp(-max(0, a) * 4.2), t, roll=-.09 * math.exp(-max(0, a) * 3) * math.sin(a * 26))
    else:                                         # alone
        k = smooth(4.4, 6.0, t)
        look(vl((0, -13.2, 3.2), (0, -14.0, 3.2), k), vl((0, 0, 3.3), (0, 0, 3.2), k), 28, None, sh(4.4, .12), t)

def render(which, f, path, pct=100):
    (p2 if which == "p2" else p3)(f / FPS)
    S.render.use_persistent_data = True
    S.render.resolution_percentage = pct; S.cycles.samples = 6
    S.render.filepath = path; bpy.ops.render.render(write_still=True)

# ---------------------------------------------------------------- finishing
def plen(which): return sum(LEN[which]) / FPS

def picture(args):
    which, i = args
    t = i / FPS; n, hold = LEN[which]
    im = Image.open(os.path.join(HERE, "raw", which, "%04d.png" % min(i, n - 1))).convert("RGB")
    hit = HIT2 if which == "p2" else HIT3
    zoom = 1 + max(0, i - n + 1) / hold * .022 + (.07 * math.exp(-(t - hit) * 7) if t >= hit else 0)
    if zoom > 1:
        w, h = im.size; dw, dh = w * (1 - 1 / zoom) / 2, h * (1 - 1 / zoom) / 2
        im = im.crop((dw, dh, w - dw, h - dh))
    im = im.resize((P.W, P.PH), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 55, 2))
    if which == "p2": a = P.glow(im) * P.VIG
    else:                                            # the white paper must stay paper, not glare
        raw = np.asarray(im, np.float32); paper = (raw.min(axis=2) > 150)[..., None]
        a = np.where(paper, raw, P.glow(im))
    a = a * smooth(-.12, .12, t)
    cv = Image.new("RGBA", (P.W, P.H), (0, 0, 0, 255))
    cv.paste(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), (0, P.TOPY))
    cap = P.H - P.TOPY + 30; it = "DejaVuSerif.ttf"
    tint = (214, 170, 255) if which == "p2" else (255, 170, 150)
    P.text(cv, "PHASE 2" if which == "p2" else "PHASE 3", 32, 19, .65 * smooth(.1, .4, t), track=9, fill=tint)
    if which == "p2":
        P.text(cv, "“Forgotten already?”", cap, 28, P.window(t, .35, 3.0), it, tint)
        at, title, glowc = 4.38, "PHASE 2 · ANGRY", (150, 40, 230)
    else:
        said = "“I will erase…" + (" everything.”" if t >= .25 + 2.25 else "”")
        P.text(cv, said, cap, 28, P.window(t, .25, 4.0), it, tint)
        at, title, glowc = 4.55, "PHASE 3 · FURIOUS", (225, 40, 20)
    k = smooth(at, at + .2, t)
    P.text(cv, title, P.TOPY + P.PH - 100, int(58 * (1 + .25 * (1 - k))), k, track=9, glowc=glowc)
    os.makedirs(os.path.join(HERE, "fin", which), exist_ok=True)
    cv.convert("RGB").save(os.path.join(HERE, "fin", which, "%04d.jpg" % i), quality=93)

def sound_p2(m, D):
    N = P.N
    P.drone(m, 0, D, 73.4, 1.1, .05, .5); P.drone(m, 0, 3.0, 77.8, .7, .2, .4)
    for i, n in enumerate(("D5", "F5", "A5", "Bb4", "D5")):          # the tune, sour and dropping out
        P.musicbox(m, .06 + i * .23, N[n], 1.1 - i * .18, (-1) ** i * .4, .4 + i * .25)
    for i in range(14):                                               # words leaving the spines
        a = .15 + i * .085
        x = P.sine(N["D6"] * (1 + .07 * i), .3) * (P.tt(.3) / .3).astype(np.float32) ** 2 * P.env(.3, .2, .03)
        m.put(a, x, .022, -.7 + i * .1, .9)
    P.whoosh(m, .05, 1.3, .25, 900, 6000, -.3)
    P.thud(m, 1.45, 1.5, 44, 1.5); P.chink(m, 1.45, 2.5, 700); P.flutter(m, 1.45, .6, 1.8)
    for k in range(6):                                                # the copies sweeping past
        a = 1.7 + k * .24
        P.whoosh(m, a, .42, .42, 250, 3200, math.sin(k * 2.1))
        x = P.sine(np.linspace(520 - k * 20, 300, int(.4 * P.SR)), .4) * P.env(.4, .12, .2); m.put(a, x, .05, math.cos(k * 2.1), .8)
    P.choir(m, 1.45, 1.8, [146.8, 155.6, 220.0], 1.6, .3, .2)
    x = P.sine(np.linspace(150, 800, int(.42 * P.SR)), .42) * ((P.tt(.42) / .42) ** 2).astype(np.float32); m.put(3.0, x, .11, 0, .4)
    P.hush(m, 3.42, HIT2)
    P.blow(m, HIT2, 1.0)
    P.choir(m, 4.3, D - 4.3, [146.8, 174.6, 220.0, 233.1], 1.5, .15, .5)
    P.thud(m, 4.38, 1.1, 40, 1.3)
    for n in ("D4", "F4", "A4"): P.bell(m, 4.38, N[n], 1.4, 1.3)
    for i, n in enumerate(("D5", "Bb4", "A4")): P.musicbox(m, 4.75 + i * .25, N[n], .9, 0, .3 * i)

def sound_p3(m, D):
    N = P.N
    P.drone(m, 0, 3.3, 55.0, 1.8, .05, .2); P.drone(m, 0, 3.3, 58.3, 1.0, .4, .2)
    P.thud(m, .05, 1.4, 46, 1.3); P.howl(m, .02, .75, 82, .55)
    x = P.sine(np.linspace(100, 640, int(.95 * P.SR)), .95) * ((P.tt(.95) / .95) ** 2).astype(np.float32); m.put(.1, x, .08, 0, .5)
    for (a, b, k, u0, u1, v) in SWEEPS:
        d = b - a; sgn = 1 if u1 > u0 else -1
        for j in range(7):                                            # scrubbing strokes, travelling across
            o = a + j * d / 7; ln = d / 7 * 1.15
            st = m.noise(ln, 250 if j % 2 else 420, 2600 if j % 2 else 3800, .4) * (np.sin(np.pi * np.clip(P.tt(ln) / ln, 0, 1)) ** .6).astype(np.float32)
            m.put(o, st, .5, sgn * (-1 + 2 * j / 6), .25)
        P.thud(m, a, 1.3, 52, .9); P.flutter(m, a, d, 1.5)
    P.whoosh(m, 3.0, .55, .5, 120, 1500)
    P.hush(m, 3.42, HIT3, .06)
    P.blow(m, HIT3, 1.15)
    P.drone(m, 4.4, D - 4.4, 36.7, 2.2, .1, .5)
    P.thud(m, 4.55, 1.5, 34, 1.4)
    for n in ("D4", "Bb4", "Cs5"): P.bell(m, 4.55, N[n], 1.3, 1.4)
    P.musicbox(m, 5.2, N["D5"], .7, 0, 1.0)

def sound(which):
    D = plen(which); m = P.Mix(D, 12 if which == "p2" else 13)
    (sound_p2 if which == "p2" else sound_p3)(m, D)
    ir_n = int(2.6 * P.SR); out = m.dry.copy()
    for ch in range(2):
        ir = m.noise(2.6, 150, 5500) * np.exp(-P.tt(2.6) * 2.4).astype(np.float32); ir[: int(.024 * P.SR)] = 0
        ir /= np.sqrt((ir ** 2).sum()); size = 1 << int(np.ceil(np.log2(m.n + ir_n)))
        out[:, ch] += np.fft.irfft(np.fft.rfft(m.wet[:, ch], size) * np.fft.rfft(ir, size), size)[:m.n].astype(np.float32) * .55
    out = out[: int(D * P.SR)]
    out = np.tanh(out * 1.1); out /= np.abs(out).max() / .9
    v = P.load_voice("ghost_ph2.wav" if which == "p2" else "ghost_ph3.wav")
    start = .35 if which == "p2" else .25
    a = int(start * P.SR); v = v[: len(out) - a]
    h = P.SR // 50; said = np.zeros(len(out) // h + 1)
    for k in range(len(v) // h):
        if np.sqrt((v[k * h:(k + 1) * h] ** 2).mean()) > .05: said[max(0, a // h + k - 8): a // h + k + 6] = 1
    said = np.convolve(said, np.ones(10) / 10, "same")
    out *= (1 - .66 * np.interp(np.arange(len(out)) / h, np.arange(len(said)), said)).astype(np.float32)[:, None]
    v = v * (.2 / (np.sqrt(np.mean(v[np.abs(v) > .05] ** 2)) + 1e-9)); v = np.tanh(v * 1.1) * .85
    out[a:a + len(v)] += v[:, None]
    out *= min(1.0, .8 / np.abs(out).max())                 # headroom for the AAC encoder
    fade = int(P.SR * .25); out[-fade:] *= np.linspace(1, 0, fade, dtype=np.float32)[:, None]
    os.makedirs(os.path.join(HERE, "fin"), exist_ok=True)
    with wave.open(os.path.join(HERE, "fin", which + ".wav"), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(P.SR); w.writeframes((out * 32767).astype(np.int16).tobytes())

def finish(which):
    sound(which)
    from multiprocessing import Pool
    with Pool(4) as pool: pool.map(picture, [(which, i) for i in range(sum(LEN[which]))])
    out = os.path.join(P.DEST, "ghost-%s.mp4" % which)
    subprocess.check_call(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", os.path.join(HERE, "fin", which, "%04d.jpg"), "-i", os.path.join(HERE, "fin", which + ".wav"),
                           "-c:v", "libx264", "-preset", "slow", "-crf", "25", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", "-shortest", out])
    print(which, os.path.getsize(out) // 1024, "KB", out)

if __name__ == "__main__":
    mode, which = sys.argv[1], sys.argv[2]
    raw = os.path.join(HERE, "raw", which); os.makedirs(raw, exist_ok=True)
    if mode == "post": finish(which)
    else:
        setup(which)
        if mode == "stills":
            for f in map(int, sys.argv[3:]): render(which, f, os.path.join(raw, "still_%04d.png" % f), 50)
        else:
            a, b = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (0, LEN[which][0])
            for f in range(a, b):
                if os.path.exists(os.path.join(raw, "%04d.png" % f)): continue
                render(which, f, os.path.join(raw, "tmp_%04d.png" % f))
                os.replace(os.path.join(raw, "tmp_%04d.png" % f), os.path.join(raw, "%04d.png" % f))
