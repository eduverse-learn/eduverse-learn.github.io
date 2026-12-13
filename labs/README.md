# EduVerse Labs: how an experiment file works

Every lab is one file, `labs/<id>.js`, loaded only when a student opens it. The id, title, blurb, subject and
levels of each lab are listed in `CAT` in `labs.js`. The file registers itself with `EVLab.add({...})`.

Reference experiments to copy from: `phys-pendulum.js` (student-timed, animated) and `phys-ohm.js` (instant
readings, two graphs, level differences). `cs-pseudocode.js` shows a free-form lab (`mount`).

## The experiment object

```js
EVLab.add({
  id: 'phys-hooke',                       // must match the file name and the CAT entry
  title: 'Stretching a spring',
  papers: { o: '...', a: '...' },         // one short line: which papers examine this practical
  aim: '...',                             // every text field may be a string or { o: '...', a: '...' }
  theory: '...',                          // 1 to 3 sentences with the key equation. Trusted HTML is allowed here only.
  apparatus: ['...'],                     // list
  method: ['...'],                        // numbered steps, written for the student
  safety: ['...'],                        // accuracy and safety points
  setup: function (b, ctx) { ... }        // build the bench. b.level is 'o' or 'a'.
});
```

A lab that is not apparatus + table + graph (for example an editor) uses `mount: function (host, ctx) { ...; return cleanupFn; }`
instead of `setup`, and fills `host` itself.

## The bench `b`

Stage (the drawing of the apparatus)
- `b.stageSize(w, h)`: stage size in its own units (default 640 x 400). Call before `b.draw`.
- `b.draw(function (g, t) { ... })`: paints the apparatus on the canvas context `g`. `t` is seconds. It is called again
  after every control change, button press and `b.redraw()`, and on every frame while animating.
- `b.redraw()`, `b.animate(true|false)`, `b.tween(ms, function (k) {...}, done)` (k runs 0 to 1).
- `b.onPointer(function (x, y, kind) {...})`: pointer on the stage in stage units; kind is 'down', 'drag', 'move', 'up'.
- `b.col`: the colour palette (`ink, dim, faint, rim, gold, teal, ok, bad, blue, violet, pink, glass, water, metal, dark, wood, series[]`).
- `b.art`: drawing helpers, all `fn(g, ...)`: `label, line, arrow, leader, rect, circle, beaker, tube, flask, cylinder,
  burette, zoom, thermometer, stand, bunsen, block, meter, cell, resistor, rheostat, lamp, gauge, swtch, spring, mass,
  ruler, bubbles, drop`. Read their signatures in `labs-kit.js`. `art.zoom` draws a magnified scale for reading practice.

Controls and messages (they appear under the stage, in the order you add them)
- `var get = b.control({ id, label, type: 'range'|'select'|'toggle', min, max, step, value, unit, dp, options: [[value, label]], onChange })`
  returns a function giving the current value; also `get.set(v)`, `get.disable(bool)`. The element id is `lb-<id>`.
- `var btn = b.action(label, function (btn) {...}, { gold: true, id })` adds a button (element id `lb-<id>`).
- `var r = b.readout(label); r.set('0.42 A')` adds a digital display.
- `b.note(html, 'ok'|'bad'|'gold')` shows one message; `b.note('')` hides it.
- `var T = b.timer({ label, speed, max, onTick(t, dt), onEnd })`: a lab clock that can run faster than real time.
  `T.start(), T.pause(), T.reset(), T.t(), T.running()`.
- `var sw = b.stopwatch({ hint, onStop(seconds) })`: a real-time stopwatch the student operates. `sw.t(), sw.running(), sw.reset()`.

Results
- `b.table({ columns: [...], title, empty, max })`. A column is `{ id, head, dp }` plus one of:
  `text: true` (words), `calc: function (row) {...}` (worked out from other columns), `edit: true` (the student types it),
  `read: { tol, hint }` (a scale reading the student may choose to type in; the lab checks it against the true value within `tol`).
- `b.record({ colId: value, ... })` adds a row. `b.rows()` returns all rows with calculated columns. `b.clear()`.
- `b.graph({ title, x, y, xLabel, yLabel, fit: 'linear'|'origin'|'smooth'|'none', series, seriesLabel, zeroX, zeroY, filter })`.
  `x` and `y` are column ids or functions of a row. Several graphs are allowed.
- `b.conclusion(function (rows, fit) { return html; })`: the result under the last graph. `fit` is `{ m, c, n }` or null;
  with several graphs or a `series` it is an array in graph order.
- `b.conclusion(fn, { hide: true })`: keeps the worked result behind a button so the student tries first.
- `b.work({ intro, items: [{ id, q, unit, dp, tol, abs, need, answer(rows, fit), how }] })`: "work it out yourself" boxes that check
  the student's own gradient, final value or percentage uncertainty against their readings.
- `b.evaluate({ parts: [{ head, options: [{ t, ok, why }] }] })`: the student ticks the limitations and improvements an examiner accepts.
- `b.raw()` gives the rows as recorded; `b.update(i, patch)` changes a row (for a repeat reading).
- `b.hotspot({ x, y, w, h, tip, onTap })` (or `rect()` returning the box): a part of the apparatus the student can touch.
  It shows a faint gold outline, glows on hover with its tip, and runs `onTap`. Use it so every button also has a
  matching place on the apparatus.
- `b.fit(x, y, { origin, filter })`: the best-fit line through the student's rows, for `b.work` answers.
- `b.scene({ bench: y })` moves the back edge of the bench drawn behind the stage; `b.scene({ bench: false })` leaves
  only the lit wall; `b.scene(false)` turns the backdrop off.
- Shaded parts for bench layouts: `A.supply`, `A.post`, `A.board`, `A.can`, `A.box3`, `A.ball`, `A.wire`, `A.shadow`,
  `A.glint`, `A.grad`, `A.metal`. See `labs/phys-emf.js` for a circuit laid out as real apparatus.
- `b.questions([{ q, a, marks }])`: examiner questions with answers the student can reveal.
- `b.panel(title, 'left'|'right')` returns an empty box for anything else.
- `b.onChange = function (rows) {...}` is called whenever the table changes (a reading added, deleted or cleared).
- `b.onReset(fn)`, `b.noise(sd)` (random error with standard deviation sd), `b.rand(lo, hi)`, `b.fmt(v, dp)`, `b.sig(v, n)`, `b.linfit(pts, throughOrigin)`.

## Rules for every experiment

- The science must be right: real equations, realistic values with units, and small random errors on readings so
  results look like a real lab (and repeat readings differ slightly). The final result must land near the accepted value.
- The student does the work: they set the independent variable, take each reading, and the table, graph and
  conclusion build from their readings. Never fill the table for them.
- Where reading a scale is the skill (burette, measuring cylinder, thermometer, ruler, newton meter), draw the scale
  with `art.zoom` and mark the column `read: { tol, hint }`.
- O Level / IGCSE and A Level differ where the syllabus does: use `b.level` for extra analysis, uncertainty and harder questions at A Level.
- Label the apparatus on the stage. Keep text on the stage short; explanations go in `b.note` or the method.
- Plain English, British spelling, Cambridge terms (p.d., e.m.f., cm³, mol/dm³ at O Level and mol dm⁻³ at A Level).
- No external libraries, no network requests, no `alert`. ES5 style (`var`, `function`) like the rest of the site.
- Escape anything that is not your own fixed text before putting it into HTML (`EV.esc`).
- Works at phone width: the page must not scroll sideways (the stage scales down by itself).
