#!/usr/bin/env python3
"""Turn the EduVerse mock PDFs (mocks/<subject>/*-Question-Paper.pdf + *-Mark-Scheme.pdf) into the data
the interactive timed mocks run on.

    python3 tools/mock-extract/extract.py            # every mock
    python3 tools/mock-extract/extract.py ph9702     # one subject folder
    python3 tools/mock-extract/extract.py --check    # only print the consistency report

For each pair it writes mocks/<subject>/<name>.json (questions, parts, marks, mark scheme) and the figures
as mocks/<subject>/<name>-f<N>.<ext>, and it rebuilds data/mock-index.js.  Needs PyMuPDF (pip install pymupdf).

The PDFs were all produced by one ReportLab template, which is what makes this reliable:
  question number   bold integer alone on its line at the left margin
  part labels       "(a)" / "(i)" alone on their line, text indented one step further
  marks             bold "[n]" at the right margin
  answer lines      dashed rules (ignored)
  tables            solid grey grid lines
  mark scheme       one grid table: Question | Answer | Marks | Guidance   (or Question | Answer | Why)
"""
import sys, os, re, json, glob, html, collections
import pymupdf

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
MOCKS = os.path.join(ROOT, 'mocks')
TOP, BOT = 46, 796          # header and footer bands of every inner page
LM = 54                     # left margin of the template


def esc(s):
    return html.escape(s, quote=False)


# ---------------------------------------------------------------- lines
class Line:
    __slots__ = ('x0', 'y0', 'x1', 'y1', 'base', 'spans', 'text', 'bold', 'ital', 'mono', 'size', 'used')

    def __init__(self, l):
        self.x0, self.y0, self.x1, self.y1 = l['bbox']
        sp = [s for s in l['spans'] if s['text']]
        self.spans = sp
        for s_ in sp:
            s_['text'] = s_['text'].replace(chr(0x200b), '').replace(chr(0xfeff), '')
        self.text = ''.join(s['text'] for s in sp).replace('&nbsp;', ' ').replace(' ', ' ').strip()
        main = max(sp, key=lambda s: len(s['text'].strip()) * 100 + s['size']) if sp else None
        self.size = main['size'] if main else 10
        self.base = main['origin'][1] if main else self.y1
        first = next((s for s in sp if s['text'].strip()), None)
        self.bold = bool(first and 'Bold' in first['font'])
        self.ital = bool(first and ('Italic' in first['font'] or 'Oblique' in first['font']))
        self.mono = bool(main and re.search(r'Mono|Courier', main['font']))
        self.used = False

    def allbold(self):
        return all('Bold' in s['font'] for s in self.spans if s['text'].strip())

    def html(self):
        out = []
        for s in self.spans:
            t = s['text'].replace('&nbsp;', ' ').replace(' ', ' ')
            if not t:
                continue
            h = esc(t)
            small = s['size'] < self.size * 0.9
            if small and t.strip():
                dy = s['origin'][1] - self.base
                if (s['flags'] & 1) or dy < -1.2:
                    h = '<sup>' + h + '</sup>'
                elif dy > 0.8:
                    h = '<sub>' + h + '</sub>'
            if 'Bold' in s['font'] and t.strip():
                h = '<b>' + h + '</b>'
            if ('Italic' in s['font'] or 'Oblique' in s['font']) and t.strip():
                h = '<i>' + h + '</i>'
            out.append(h)
        r = ''.join(out)
        r = re.sub(r'</(b|i|sup|sub)>(\s*)<\1>', r'\2', r)
        return r.strip()


def near(a, b, tol=3.0):
    return abs(a - b) <= tol


def join_lines(lines):
    """Lines of one column (sorted) -> list of paragraph html strings."""
    paras, cur, prev = [], None, None
    for ln in lines:
        h = ln.html()
        if not h:
            continue
        bullet = re.match(r'^(•|–|-)\s', ln.text) is not None
        gap = (ln.y0 - prev.y1) if prev else 99
        same = prev is not None and gap < max(5.0, prev.size * 0.62) and not bullet and not (ln.mono or prev.mono) \
            and ln.x0 >= prev.x0 - 14 and not (prev.allbold() and not ln.allbold() and len(prev.text) < 60)
        if ln.mono and prev is not None and prev.mono and gap < 9:
            cur['h'] += '\n' + ' ' * max(0, int(round((ln.x0 - cur['x']) / 5.4))) + h
        elif same:
            cur['h'] += ('' if cur['h'].endswith('-') and False else ' ') + h
        else:
            cur = {'h': h, 'x': ln.x0, 'mono': ln.mono, 'y': ln.y0}
            paras.append(cur)
        prev = ln
    return paras


# ---------------------------------------------------------------- page model
def page_model(page):
    d = page.get_text('dict')
    lines, imgs = [], []
    for b in d['blocks']:
        if b['type'] == 1:
            x0, y0, x1, y1 = b['bbox']
            if TOP < y0 and y1 < BOT + 6 and x1 - x0 > 12 and y1 - y0 > 12:
                imgs.append(b)
            continue
        for l in b['lines']:
            ln = Line(l)
            if not ln.text or ln.y1 < TOP or ln.y0 > BOT:
                continue
            lines.append(ln)
    hs, vs, dashed, fills = [], [], [], []
    for g in page.get_drawings():
        r = g['rect']
        if g['type'] == 'f' or (g.get('fill') and g['type'] in ('f', 'fs')):
            if r.width > 8 and r.height > 6:
                fills.append((r.x0, r.y0, r.x1, r.y1, g.get('fill')))
            if g['type'] == 'f':
                continue
        if r.y0 < TOP or r.y1 > BOT:
            continue
        dash = g.get('dashes') or ''
        isdash = bool(re.search(r'\d', dash.split(']')[0])) if dash else False
        if r.height < 1.5 and r.width > 6:
            (dashed if isdash else hs).append((r.x0, r.x1, (r.y0 + r.y1) / 2))
        elif r.width < 1.5 and r.height > 6:
            if not isdash:
                vs.append((r.y0, r.y1, (r.x0 + r.x1) / 2))
    return lines, imgs, hs, vs, dashed, fills


def find_tables(hs, vs):
    """Grid tables: clusters of solid vertical rules; each returns (x0,y0,x1,y1, xs, ys, vsegs)."""
    vs = sorted(vs)
    groups = []
    for v in vs:
        for g in groups:
            if v[0] <= g['y1'] + 1.5 and v[1] >= g['y0'] - 1.5:
                g['v'].append(v); g['y0'] = min(g['y0'], v[0]); g['y1'] = max(g['y1'], v[1]); break
        else:
            groups.append({'v': [v], 'y0': v[0], 'y1': v[1]})
    # merge groups that overlap after growth
    merged = True
    while merged:
        merged = False
        for i in range(len(groups)):
            for j in range(i + 1, len(groups)):
                a, b = groups[i], groups[j]
                if a['y0'] <= b['y1'] + 1.5 and b['y0'] <= a['y1'] + 1.5:
                    a['v'] += b['v']; a['y0'] = min(a['y0'], b['y0']); a['y1'] = max(a['y1'], b['y1']); groups.pop(j); merged = True; break
            if merged:
                break
    tabs = []
    for g in groups:
        xs = sorted(set(round(v[2], 0) for v in g['v']))
        if len(xs) < 2:
            continue
        x0, x1 = xs[0], xs[-1]
        ys = sorted(set(round(h[2], 0) for h in hs if g['y0'] - 2 <= h[2] <= g['y1'] + 2 and h[0] < x1 and h[1] > x0))
        ys = sorted(set([round(g['y0'], 0)] + ys + [round(g['y1'], 0)]))
        ys2 = []
        for y in ys:
            if not ys2 or y - ys2[-1] > 2.5:
                ys2.append(y)
        if len(ys2) < 2:
            continue
        tabs.append({'x0': x0, 'y0': ys2[0], 'x1': x1, 'y1': ys2[-1], 'xs': xs, 'ys': ys2, 'v': g['v'], 'h': [h for h in hs if ys2[0] - 2 <= h[2] <= ys2[-1] + 2]})
    return sorted(tabs, key=lambda t: t['y0'])


def table_rows(t, lines, fills):
    """-> rows: list of list of cells {h, cs, th}; consumes the lines inside the table."""
    xs, ys = t['xs'], t['ys']
    inside = [l for l in lines if not l.used and t['y0'] - 2 <= (l.y0 + l.y1) / 2 <= t['y1'] + 2 and t['x0'] - 3 <= l.x0 <= t['x1'] + 3]
    for l in inside:
        l.used = True
    rows = []
    for i in range(len(ys) - 1):
        ya, yb = ys[i], ys[i + 1]
        mid = (ya + yb) / 2
        head = any(f[1] <= mid <= f[3] and f[0] <= xs[0] + 4 and f[2] >= xs[-1] - 4 and f[4] and sum(f[4]) < 1.2 for f in fills)
        # which interior column boundaries exist in this band
        bounds = [xs[0]]
        for x in xs[1:-1]:
            if any(near(v[2], x, 1.5) and v[0] <= mid <= v[1] for v in t['v']):
                bounds.append(x)
        bounds.append(xs[-1])
        cells = []
        for j in range(len(bounds) - 1):
            xa, xb = bounds[j], bounds[j + 1]
            cl = sorted([l for l in inside if ya - 1 <= (l.y0 + l.y1) / 2 < yb + 1 and xa - 2 <= l.x0 < xb - 2], key=lambda l: (round(l.base), l.x0))
            ps = join_lines(cl)
            cs = sum(1 for x in xs if xa - 1 <= x < xb - 1)
            cells.append({'h': '<br>'.join(('<pre>' + p['h'] + '</pre>') if p['mono'] else p['h'] for p in ps), 'cs': cs, 'th': 1 if head else 0})
        rows.append(cells)
    return rows


# ---------------------------------------------------------------- cover
def read_cover(doc):
    page = doc[0]
    info = {}
    lines = [Line(l) for b in page.get_text('dict')['blocks'] if b['type'] == 0 for l in b['lines']]
    lines = [l for l in lines if l.text]
    for l in lines:
        if l.bold and l.x0 < 120 and l.text in ('Subject', 'Paper', 'Mock', 'Time', 'Total marks', 'Calculator', 'You will need'):
            vals = sorted([m for m in lines if m is not l and m.x0 > l.x1 + 4 and abs(m.base - l.base) < 40 and m.y0 >= l.y0 - 3], key=lambda m: (m.y0, m.x0))
            got = []
            for m in vals:
                if got and m.y0 - got[-1].y1 > 6:
                    break
                if not got and m.y0 - l.y0 > 6:
                    break
                got.append(m)
            info[l.text] = ' '.join(m.text for m in got)
    sec, cur = {}, None
    for l in sorted(lines, key=lambda l: (l.y0, l.x0)):
        if l.bold and l.text.isupper() and len(l.text) < 40 and l.y0 > 200:
            cur = l.text; sec[cur] = []
        elif cur and l.text.startswith('•'):
            sec[cur].append(l.html()[1:].strip())
        elif cur and sec[cur] and not l.ital:
            sec[cur][-1] += ' ' + l.html()
    return info, sec


def minutes(t):
    t = t or ''
    h = re.search(r'(\d+)\s*h', t)
    m = re.search(r'(\d+)\s*m', t)
    v = (int(h.group(1)) * 60 if h else 0) + (int(m.group(1)) if m else 0)
    return v or 60


# ---------------------------------------------------------------- question paper
LAB = re.compile(r'^\(([a-z]{1,4})\)$')
ROMAN = re.compile(r'^(i|ii|iii|iv|v|vi|vii|viii|ix|x)$')
MARK = re.compile(r'^\[\s*(\d{1,3})\s*\]$')
DROP = re.compile(r'^(END OF (QUESTION )?PAPER|BLANK PAGE|TURN OVER|\[Turn over\]?|Please turn over)\.?$', re.I)


def parse_qp(doc, name, outdir, write):
    """-> dict(pre, ctx, qs) ; figures written next to the json."""
    events = []          # (page, y, kind, payload) in reading order
    figs = 0
    for pi in range(1, len(doc)):
        page = doc[pi]
        lines, imgs, hs, vs, dashed, fills = page_model(page)
        tabs = find_tables(hs, vs)
        ev = []
        for t in tabs:
            rows = table_rows(t, lines, fills)
            if rows:
                ev.append((t['y0'], t['x0'], 'tbl', {'rows': rows, 'x': t['x0']}))
        for b in imgs:
            x0, y0, x1, y1 = b['bbox']
            figs += 1
            ext = b.get('ext') or 'png'
            fn = '%s-f%d.%s' % (name, figs, 'jpg' if ext in ('jpeg', 'jpg') else 'png')
            if write:
                data = b.get('image')
                if ext not in ('png', 'jpeg', 'jpg') or not data:
                    pm = page.get_pixmap(clip=pymupdf.Rect(x0, y0, x1, y1), dpi=160); data = pm.tobytes('png'); fn = '%s-f%d.png' % (name, figs)
                open(os.path.join(outdir, fn), 'wb').write(data)
            ev.append((y0, x0, 'img', {'src': fn, 'w': round((x1 - x0) / 487.0, 3), 'x': x0, 'ar': round((x1 - x0) / max(1, y1 - y0), 3)}))
            for l in lines:
                if not l.used and y0 - 1 <= (l.y0 + l.y1) / 2 <= y1 + 1 and x0 - 1 <= l.x0 <= x1:
                    l.used = True
        nd = collections.Counter()
        for l in lines:
            if not l.used:
                ev.append((l.base - l.size * 0.8, l.x0, 'ln', l))
        for dl in dashed:
            ev.append((dl[2], dl[0], 'dash', None))
        ev.sort(key=lambda e: (round(e[0] / 3.0), e[1]))
        events += [(pi,) + e for e in ev]

    pre, qs = [], []
    state = {'q': None}

    def new_block(kind, **kw):
        b = {'t': kind}; b.update(kw); return b

    q = None
    pend_ctx = []        # left-margin material waiting to see which question it belongs to
    buf = []             # consecutive text lines of one column
    bufx = [None]

    def flush():
        if not buf:
            return
        lv = level_of(bufx[0])
        for p in join_lines(buf):
            blk = new_block('pre' if p['mono'] else 'p', h=p['h'], lv=lv)
            target().append(blk)
        buf.clear(); bufx[0] = None

    def level_of(x):
        if x is None:
            return 0
        if x < LM + 12:
            return -1
        if x < LM + 42:
            return 0
        if x < LM + 70:
            return 1
        return 2

    def target():
        if q is None:
            return pre
        return q['b']

    def emit_pend():
        if q is not None and q['pend']:
            q['b'] += q['pend']; q['pend'] = []

    expect = 1
    for (pi, y, x, kind, obj) in events:
        if kind == 'dash':
            if q is not None:
                q['dash'] = q.get('dash', 0) + 1
            continue
        if kind == 'ln':
            l = obj
            t = l.text
            # question number: bold integer alone at the margin, in sequence
            if l.x0 < LM + 8 and l.bold and re.fullmatch(r'\d{1,2}', t) and int(t) == expect and l.x1 < LM + 24:
                flush()
                if q is not None:
                    emit_pend(); close_q(q)
                q = {'n': t, 'b': [], 'path': [], 'labx': {}, 'leaf': collections.OrderedDict(), 'left': [], 'p': pi, 'pend': [], 'pendx': 0}
                qs.append(q); expect += 1
                continue
            if DROP.match(t):
                continue
            m = MARK.match(t)
            if m and l.x0 > 470 and q is not None:
                # the mark sits beside the first line of its part: the answer box goes where that part ends
                lid = q['n'] + ''.join('(%s)' % s for s in q['path'])
                while lid in q['leaf']:
                    lid += "'"
                q['leaf'][lid] = int(m.group(1))
                if q['pend']:
                    flush(); emit_pend()
                q['pend'].append({'t': 'ans', 'id': lid, 'm': int(m.group(1))})
                q['pendx'] = bufx[0] if buf else LM + 28 * (len(q['path']) + 1)
                continue
            m = LAB.match(t)
            if m and q is not None and l.x0 > LM + 12 and l.x1 - l.x0 < 30:
                flush(); emit_pend()
                lab = m.group(1)
                xs = q['labx']
                # level: by indent against the labels already seen in this question
                lv = None
                for k, xv in xs.items():
                    if near(l.x0, xv, 6):
                        lv = k
                if lv is None:
                    lv = 1 if not xs else (max(xs) + 1 if l.x0 > max(xs.values()) + 6 else (1 if l.x0 <= min(xs.values()) + 6 else 2))
                    xs[lv] = l.x0
                q['path'] = q['path'][:lv - 1] + [lab]
                q['b'].append({'t': 'lab', 'l': '(%s)' % lab, 'lv': lv})
                continue
            # MCQ option: bold A-D then text, at stem indent
            sp0 = next((s for s in l.spans if s['text'].strip()), None)
            if q is not None and sp0 is not None and 'Bold' in sp0['font'] and sp0['text'].strip() in ('A', 'B', 'C', 'D') and len(l.text) > 1 and not l.allbold() and not q['path']:
                flush()
                h = l.html()
                h = re.sub(r'^<b>([A-D])</b>\s*', '', h)
                q['b'].append({'t': 'opt', 'l': sp0['text'].strip(), 'h': h, 'y1': l.y1, 'x': l.x0})
                continue
            if q is not None and q['b'] and q['b'][-1]['t'] == 'opt' and l.y0 - q['b'][-1]['y1'] < 5 and l.x0 > LM + 12 and not l.bold:
                q['b'][-1]['h'] += ' ' + l.html(); q['b'][-1]['y1'] = l.y1
                continue
            # marks printed at the end of the line: "Define 'protectionism'. [2]"
            inl = re.search(r'\s\[\s*(\d{1,3})\s*\]$', t) if q is not None else None
            if inl:
                for s_ in reversed(l.spans):
                    if s_['text'].strip():
                        s_['text'] = re.sub(r'\s*\[\s*\d{1,3}\s*\]\s*$', '', s_['text']); break
                l.text = t[:inl.start()].strip()
            # an answer line: "acceleration = ............ m/s2 [2]" (the mark is often printed at the margin as well)
            if q is not None and re.search(r'\.{6,}', l.text):
                flush()
                lid = q['n'] + ''.join('(%s)' % s_ for s_ in q['path'])
                prompt = re.sub(r'\s*\.{6,}\s*', ' … ', l.html()).strip()
                lastans = next((x for x in reversed(q['b'] + q['pend']) if x['t'] in ('ans', 'lab')), None)
                if lastans is not None and lastans['t'] == 'ans':
                    if prompt != '…':
                        lastans['u'] = (lastans.get('u', '') + ' ; ' if lastans.get('u') else '') + prompt
                elif inl:
                    while lid in q['leaf']:
                        lid += "'"
                    q['leaf'][lid] = int(inl.group(1))
                    emit_pend()
                    q['b'].append({'t': 'ans', 'id': lid, 'm': int(inl.group(1))})
                    if prompt != '…':
                        q['b'][-1]['u'] = prompt
                else:
                    # a line with gaps to fill in (for example pseudocode to complete): keep it, gaps shown as blanks
                    for s_ in l.spans:
                        s_['text'] = re.sub(r'\.{6,}', ' ______ ', s_['text'])
                    l.text = re.sub(r'\.{6,}', ' ______ ', l.text)
                    if buf and (not near(l.x0, bufx[0], 16) or (l.x0 < LM + 12) != (bufx[0] < LM + 12)):
                        flush()
                    if not buf:
                        bufx[0] = l.x0
                    buf.append(l)
                continue
            if q is not None and q['pend'] and l.x0 < q['pendx'] - 10:
                flush(); emit_pend()          # back out to a wider indent: the part with the pending mark is over
            if buf and (not near(l.x0, bufx[0], 16) or (l.x0 < LM + 12) != (bufx[0] < LM + 12)):
                flush()
            if not buf:
                bufx[0] = l.x0
            if l.text:
                buf.append(l)
            if inl:
                flush(); emit_pend()
                lid = q['n'] + ''.join('(%s)' % s_ for s_ in q['path'])
                while lid in q['leaf']:
                    lid += "'"
                q['leaf'][lid] = int(inl.group(1))
                q['b'].append({'t': 'ans', 'id': lid, 'm': int(inl.group(1))})
            continue
        flush()
        if kind == 'tbl':
            body_cells = [c for r in obj['rows'] for c in r if not c['th']]
            fill = bool(body_cells) and sum(1 for c in body_cells if not c['h']) * 10 >= len(body_cells) * 4
            target().append({'t': 'tbl', 'rows': obj['rows'], 'fill': 1 if fill else 0, 'lv': level_of(obj['x'] + 2) if obj['x'] > LM + 12 else (0 if q is not None and obj['x'] > LM + 2 else level_of(obj['x']))})
        elif kind == 'img':
            target().append({'t': 'img', 'src': obj['src'], 'w': min(1.0, obj['w']), 'ar': obj['ar'], 'lv': level_of(obj['x']) if obj['x'] > LM + 12 else (0 if q is not None else -1)})
    flush()
    if q is not None:
        emit_pend(); close_q(q)
    CAP = re.compile(r'^(?:Fig\.?|Figure|Table|Diagram|Graph|Chart|Source|Extract)\s*(?:for\s+[Qq]uestion\s*)?(\d{1,2})(?:[.\s:]|$)')
    for i, qq in enumerate(qs):
        b = qq['b']; lead = []
        if any(x['t'] == 'opt' for x in b):
            # multiple choice: whatever follows option D introduces the next question (its figure or table)
            last = max(j for j, x in enumerate(b) if x['t'] == 'opt')
            lead = b[last + 1:]; del b[last + 1:]
        else:
            # a figure or table whose caption names another question number
            for j, x in enumerate(b):
                if x['t'] in ('img', 'tbl') and j > 0:
                    cap = next((y for y in b[j + 1:j + 3] if y['t'] == 'p'), None) or (b[j - 1] if b[j - 1]['t'] == 'p' else None)
                    m = CAP.match(re.sub('<[^>]+>', '', cap['h'])) if cap else None
                    if m and m.group(1) != qq['n'] and i + 1 < len(qs) and m.group(1) == qs[i + 1]['n']:
                        start = j - 1 if (cap is b[j - 1]) else j
                        lead = [y for y in b[start:] if y['t'] != 'ans']
                        qq['b'] = b[:start] + [y for y in b[start:] if y['t'] == 'ans']
                        break
        if lead:
            if i + 1 < len(qs):
                for y in lead:
                    if y.get('lv', 0) < 0:
                        y['lv'] = 0
                qs[i + 1]['b'] = lead + qs[i + 1]['b']
            else:
                qq['tail'] = (qq.get('tail') or []) + [y for y in lead if y['t'] != 'ans']
    return pre, qs


def close_q(q):
    """Split off trailing left-margin material: it introduces the next question(s)."""
    b = q['b']
    # only a clean A, B, C, D run is a set of options; "A = ..." in a maths question is ordinary text
    if [x['l'] for x in b if x['t'] == 'opt'] != ['A', 'B', 'C', 'D']:
        for x in b:
            if x['t'] == 'opt':
                x['t'] = 'p'; x['h'] = '<b>%s</b> %s' % (x.pop('l'), x['h']); x['lv'] = 0
    # index of the last mark-bearing / option block
    last = max([i for i, x in enumerate(b) if x['t'] in ('ans', 'opt', 'lab')] or [-1])
    tail = []
    if last >= 0:
        k = len(b)
        while k - 1 > last and b[k - 1].get('lv', 0) == -1:
            k -= 1
        # only whole runs of left-margin blocks after the last answer
        if k < len(b) and all(x.get('lv', 0) == -1 for x in b[k:]):
            tail = b[k:]; del b[k:]
    q['tail'] = tail
    # a part that carries a mark and is then split into sub-parts with their own marks: its mark is only the subtotal
    ids = [x['id'] for x in b if x['t'] == 'ans']
    for x in list(b):
        if x['t'] == 'ans' and any(o != x['id'] and o.startswith(x['id'] + '(') for o in ids):
            kids = sum(y['m'] for y in b if y['t'] == 'ans' and y['id'].startswith(x['id'] + '('))
            if kids == x['m']:
                b.remove(x); q['leaf'].pop(x['id'], None)
    for x in b:
        x.pop('y1', None); x.pop('x', None)
    if not q['leaf'] and not any(x['t'] == 'opt' for x in b):
        pass


# ---------------------------------------------------------------- mark scheme
def parse_ms(doc):
    """-> rows {label: {a, m, g}} in order, extras (html blocks)."""
    rows, order, extras = {}, [], []
    cols = None
    last = None
    for pi in range(1, len(doc)):
        page = doc[pi]
        lines, imgs, hs, vs, dashed, fills = page_model(page)
        tabs = find_tables(hs, vs)
        ev = []
        for t in tabs:
            ev.append((t['y0'], 'tbl', (t, table_rows(t, lines, fills))))
        rest = sorted([l for l in lines if not l.used], key=lambda l: (round(l.base / 3.0), l.x0))
        if rest:
            grp, py = [], None
            for l in rest:
                if grp and l.y0 - py > 14:
                    ev.append((grp[0].y0, 'txt', grp)); grp = []
                grp.append(l); py = l.y1
            if grp:
                ev.append((grp[0].y0, 'txt', grp))
        ev.sort(key=lambda e: e[0])
        for y, kind, obj in ev:
            if kind == 'txt':
                for p in join_lines(obj):
                    if re.match(r'^Paper .{0,40}(Mark Scheme|Answer Key)$', re.sub('<[^>]+>', '', p['h'])):
                        continue
                    extras.append({'t': 'p', 'h': p['h']})
                continue
            t, trs = obj
            if not trs:
                continue
            head = [re.sub('<[^>]+>', '', c['h']).replace(' ', '').lower() for c in trs[0]]
            is_main = len(head) >= 3 and head[0].startswith('questio') and head[1].startswith('answer')
            cont = cols is not None and not trs[0][0]['th'] and len(trs[0]) == cols and last is not None
            if is_main:
                cols = len(head); body = trs[1:]; kind3 = head[2]
                state_kind[0] = 'why' if head[2].startswith('why') else 'marks'
            elif cont and near(t['x0'], main_x[0], 4):
                body = trs
            else:
                extras.append({'t': 'tbl', 'rows': trs}); continue
            main_x[0] = t['x0']
            for r in body:
                if len(r) < 3:
                    continue
                lab = re.sub('<[^>]+>', '', r[0]['h']).replace(' ', '').replace('–', '-').strip()
                if not lab and last is not None:
                    rows[last]['a'] += '<br>' + r[1]['h']
                    if len(r) > 3:
                        rows[last]['g'] += ' ' + r[3]['h']
                    continue
                if not lab:
                    continue
                if state_kind[0] == 'why':
                    row = {'a': r[1]['h'], 'm': 1, 'g': r[2]['h']}
                else:
                    mt = re.sub('<[^>]+>', '', r[2]['h']).strip()
                    row = {'a': r[1]['h'], 'm': int(mt) if mt.isdigit() else None, 'g': r[3]['h'] if len(r) > 3 else ''}
                key = lab
                while key in rows:
                    key += "'"
                rows[key] = row; order.append(key); last = key
    return rows, order, extras


state_kind = ['marks']
main_x = [0]


def norm_label(s):
    return re.sub(r'[\s.]', '', s)


def attach_ms(qs, rows, order):
    """Give every answer block its mark scheme; return stats."""
    st = collections.Counter()
    used = set()
    byq = collections.defaultdict(list)
    for k in order:
        m = re.match(r'^(\d+)', k)
        if m:
            byq[m.group(1)].append(k)
    for q in qs:
        leaves = [b for b in q['b'] if b['t'] == 'ans']
        opts = [b for b in q['b'] if b['t'] == 'opt']
        keys = byq.get(q['n'], [])
        row0 = rows.get(q['n'])
        letter = re.sub('<[^>]+>', '', row0['a']).strip() if row0 else ''
        if row0 is not None and re.fullmatch(r'[A-D]', letter) and (len(opts) == 4 or (not q['leaf']) or (len(leaves) == 1 and leaves[0]['m'] == 1 and not q['path'] and not any(b['t'] == 'lab' for b in q['b']))):
            q['key'] = letter; q['why'] = row0['g']; used.add(q['n']); st['mcq'] += 1
            q['b'] = [b for b in q['b'] if b['t'] != 'ans']
            q['m'] = 1
            continue
        if opts and not leaves:
            st['opts_without_key'] += 1
        if not leaves:
            # a question printed without a mark: give it one answer box, marks from the mark scheme
            tot = sum((rows[k]['m'] or 0) for k in keys)
            if keys:
                q['b'].append({'t': 'ans', 'id': q['n'], 'm': tot or 1}); leaves = [q['b'][-1]]; st['leaf_added'] += 1
            else:
                st['q_no_marks'] += 1
        for b in leaves:
            lid = b['id'].rstrip("'")
            got = []
            same = [k for k in keys if k.rstrip("'") == lid and k not in used]   # one part, several mark scheme rows
            if b['id'] in rows and b['id'] not in same and b['id'] not in used:
                got = [b['id']]
            elif same:
                got = same
            else:
                finer = [k for k in keys if k.startswith(lid) and k not in used and re.match(r'^[(\']', k[len(lid):] or '(')]
                if finer:
                    got = finer; st['ms_finer'] += 1
            if got:
                for k in got:
                    used.add(k)
                def tag(k):
                    extra = k[len(lid):].strip("'")
                    mk = (' <span class="mk">[%d]</span>' % rows[k]['m']) if (len(got) > 1 and rows[k]['m']) else ''
                    return (('<b>%s</b> ' % esc(extra)) if extra else '') + rows[k]['a'] + mk
                b['a'] = '<br>'.join(tag(k) for k in got)
                g = ' '.join(rows[k]['g'] for k in got if rows[k]['g'])
                if g:
                    b['g'] = g
                mm = sum((rows[k]['m'] or 0) for k in got)
                if mm and mm != b['m']:
                    st['marks_differ'] += 1
                st['leaf_ok'] += 1
            else:
                st['leaf_no_ms'] += 1
        # mark scheme rows of this question that no answer box took: show them at question level
        left = [k for k in keys if k not in used]
        if left:
            anc = [b for b in leaves if 'a' not in b]
            txt = '<br>'.join('<b>%s</b> %s%s' % (esc(k), rows[k]['a'], (' <i>' + rows[k]['g'] + '</i>') if rows[k]['g'] else '') for k in left)
            if anc and len(anc) == len([b for b in leaves if 'a' not in b]) and anc:
                for b in anc:
                    b['a'] = txt
                st['leaf_no_ms'] -= len(anc); st['leaf_coarse'] += len(anc)
            else:
                q['more'] = txt
            for k in left:
                used.add(k)
        # alternatives ("Either ... Or ...") printed with the same mark share one mark scheme entry
        have = [b for b in leaves if 'a' in b]
        for b in leaves:
            if 'a' not in b:
                src = next((h for h in have if h['m'] == b['m'] and h['id'].rstrip("'") == b['id'].rstrip("'")), None)
                if src is not None:
                    b['a'] = src['a']; b['alt'] = 1; src['alt'] = 1
                    if src.get('g'):
                        b['g'] = src['g']
                    st['leaf_no_ms'] -= 1; st['leaf_alt'] += 1
        q['m'] = sum(b['m'] for b in q['b'] if b['t'] == 'ans')
    # last resort: the same number of answers without a mark scheme as mark scheme rows nobody took -> pair them in order
    lone = [b for q in qs for b in q['b'] if b['t'] == 'ans' and 'a' not in b]
    free = [k for k in order if k not in used]
    if lone and len(lone) == len(free):
        for b, k in zip(lone, free):
            b['a'] = rows[k]['a']
            if rows[k]['g']:
                b['g'] = rows[k]['g']
            used.add(k); st['leaf_no_ms'] -= 1; st['leaf_paired'] += 1
    st['ms_rows_unused'] = len([k for k in order if k not in used])
    return st


# ---------------------------------------------------------------- driver
def build(qp_path, write=True):
    name = os.path.basename(qp_path)[:-len('-Question-Paper.pdf')]
    outdir = os.path.dirname(qp_path)
    ms_path = qp_path.replace('-Question-Paper.pdf', '-Mark-Scheme.pdf')
    doc = pymupdf.open(qp_path)
    if os.path.basename(outdir).startswith('art'):
        return None, {'skip': 'art component: portfolio or practical, not a written paper'}
    if not (doc.metadata.get('producer') or '').startswith('ReportLab'):
        return None, {'skip': 'not the standard template'}
    info, sec = read_cover(doc)
    if write:
        for old in glob.glob(os.path.join(outdir, name + '-f*.*')):
            os.remove(old)
    pre, qs = parse_qp(doc, name, outdir, write)
    state_kind[0] = 'marks'; main_x[0] = 0
    rows, order, extras = parse_ms(pymupdf.open(ms_path)) if os.path.exists(ms_path) else ({}, [], [])
    st = attach_ms(qs, rows, order)
    # contexts: the front matter, then whatever left-margin material follows a question
    ctx = []
    cur = None
    if pre:
        ctx.append(pre); cur = 0
    out_q = []
    for q in qs:
        o = {'n': q['n'], 'b': q['b'], 'm': q.get('m', 0)}
        if cur is not None:
            o['c'] = cur
        if 'key' in q:
            o['key'] = q['key']; o['why'] = q.get('why', '')
        if q.get('more'):
            o['more'] = q['more']
        if q.get('dash'):
            o['ln'] = q['dash']
        out_q.append(o)
        if q.get('tail'):
            ctx.append(q['tail']); cur = len(ctx) - 1
    if not qs or sum(1 for q in qs if not q.get('m')) * 2 > len(qs):
        return None, {'skip': 'no marked questions (practical or portfolio component)'}
    total = int(re.sub(r'\D', '', info.get('Total marks', '') or '0') or 0)
    summ = sum(q['m'] for q in out_q)
    kinds = set('mcq' if 'key' in q else 'written' for q in out_q)
    data = {
        'id': name, 'subject': info.get('Subject', ''), 'paper': info.get('Paper', ''), 'mock': info.get('Mock', ''),
        'time': info.get('Time', ''), 'mins': minutes(info.get('Time', '')), 'total': total or summ, 'sum': summ,
        'calc': info.get('Calculator', ''), 'need': info.get('You will need', ''),
        'ins': sec.get('INSTRUCTIONS', []), 'inf': sec.get('INFORMATION', []),
        'kind': 'mcq' if kinds == {'mcq'} else ('written' if kinds == {'written'} else 'mixed'),
        'ctx': ctx, 'qs': out_q, 'x': extras,
    }
    st['questions'] = len(out_q); st['sum'] = summ; st['total'] = total; st['ctx'] = len(ctx)
    if write:
        with open(os.path.join(outdir, name + '.json'), 'w', encoding='utf8') as f:
            json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
    return data, st


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    check = '--check' in sys.argv
    files = sorted(glob.glob(os.path.join(MOCKS, '*', '*-Question-Paper.pdf')))
    if args:
        files = [f for f in files if any(a in f for a in args)]
    index = collections.OrderedDict()
    tot = collections.Counter()
    report = []
    for f in files:
        try:
            data, st = build(f, write=not check)
        except Exception as e:  # keep going: one odd paper must not stop the rest
            report.append((os.path.basename(f), 'ERROR ' + repr(e)[:160])); tot['error'] += 1; continue
        if data is None:
            tot['skipped'] += 1; report.append((os.path.basename(f), 'skipped: ' + st['skip'])); continue
        tot['built'] += 1
        for k, v in st.items():
            if isinstance(v, int) and k not in ('sum', 'total'):
                tot[k] += v
        flags = []
        if st['questions'] == 0: flags.append('NO QUESTIONS')
        if st['total'] and st['sum'] != st['total']: flags.append('marks %d vs cover %d' % (st['sum'], st['total']))
        if st.get('leaf_no_ms'): flags.append('%d answers without mark scheme' % st['leaf_no_ms'])
        if st.get('ms_rows_unused'): flags.append('%d mark scheme rows unused' % st['ms_rows_unused'])
        if st.get('marks_differ'): flags.append('%d marks differ from mark scheme' % st['marks_differ'])
        if st.get('q_no_marks'): flags.append('%d questions without marks' % st['q_no_marks'])
        if st.get('opts_without_key'): flags.append('%d option sets without key' % st['opts_without_key'])
        if flags:
            report.append((data['id'], '; '.join(flags)))
        sub = os.path.basename(os.path.dirname(f))
        index.setdefault(sub, []).append({'f': data['id'], 'p': data['paper'], 'k': data['mock'], 't': data['time'], 'mins': data['mins'], 'm': data['total'], 'n': len(data['qs']), 'kind': data['kind'], 'sum': data['sum']})
    print(dict(tot))
    for r in report:
        print('  %-58s %s' % r)
    if not check and not args:
        with open(os.path.join(ROOT, 'data', 'mock-index.js'), 'w', encoding='utf8') as f:
            f.write('/* Interactive timed mocks: one entry per mock paper that tools/mock-extract/extract.py could read. Generated file. */\nwindow.EV_IMOCKS=' + json.dumps(index, ensure_ascii=False, separators=(',', ':')) + ';\n')
        print('wrote data/mock-index.js for', len(index), 'subjects')


if __name__ == '__main__':
    main()
