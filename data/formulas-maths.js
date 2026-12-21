/* EduVerse — formula sheets for the maths subjects (group J1).
   Extends O Level Mathematics 4024 and adds Additional Mathematics 4037, Statistics 4040,
   Further Mathematics 9231 (Cambridge) and Further Mathematics (Edexcel IAL).
   window.EV_FORMULAS[<subject ref>] = [ { h: "Group heading", r: [ ["What it is", "formula (html)"], … ] }, … ]
   Original EduVerse sheets built from the EduVerse notes. In the exam, use the official formula list you are given. */
(function () {
  var N = window.EVN, f = N.f, F = window.EV_FORMULAS = window.EV_FORMULAS || {};
  var S = ';&nbsp; ';
  function j() { return Array.prototype.join.call(arguments, S); }
  /* a small matrix: M(columns, cell, cell, …) fills row by row */
  function M(cols) {
    var cells = Array.prototype.slice.call(arguments, 1);
    return '<span class="fsMx" style="grid-template-columns:repeat(' + cols + ',auto)">' + cells.map(function (c) { return '<span>' + c + ' </span>'; }).join('') + '</span>';
  }
  if (!document.getElementById('fsMxStyle')) {
    var st = document.createElement('style'); st.id = 'fsMxStyle';
    st.textContent = '.fsMx{display:inline-grid;gap:2px 14px;text-align:center;vertical-align:middle;padding:1px 8px;margin:0 3px;border-left:2px solid currentColor;border-right:2px solid currentColor;border-radius:8px;line-height:1.35}';
    document.head.appendChild(st);
  }
  var ABOUT = { h: 'About this sheet', r: [['Source', 'EduVerse-written revision sheet built from the EduVerse notes. In the exam, use the official formula list or data booklet you are given.']] };
  /* add groups to a subject; where a group with the same heading exists, new rows are appended and nothing is removed */
  function put(ref, groups, order) {
    var cur = (F[ref] || []).slice(), out = [];
    cur.forEach(function (g) { out.push({ h: g.h, r: g.r.slice() }); });
    /* keep a minus sign with the stacked fraction that follows it (no line break between them) */
    groups.forEach(function (g) { g.r.forEach(function (row) { row[1] = row[1].replace(/−(<span class="frc">)/g, '−\u2060$1'); }); });
    groups.forEach(function (g) {
      var have = null;
      out.forEach(function (x) { if (x.h === g.h) have = x; });
      if (!have) { out.push({ h: g.h, r: g.r.slice() }); return; }
      g.r.forEach(function (row) { if (!have.r.some(function (y) { return y[0] === row[0]; })) have.r.push(row); });
    });
    if (!out.length || out[0].h !== ABOUT.h) out.unshift({ h: ABOUT.h, r: ABOUT.r.slice() });
    if (order) { /* put the groups in the order of the key given for each heading (equal keys keep their order) */
      out = out.map(function (g, i) { return { g: g, k: order(g.h), i: i }; })
        .sort(function (a, b) { return a.k - b.k || a.i - b.i; }).map(function (x) { return x.g; });
    }
    F[ref] = out;
  }
  var sq = '√', pm = '±';

  /* ============ O Level Mathematics 4024 (extends the existing sheet) ============ */
  put('olevel/math4024', [
    { h: 'Number and percentages', r: [
      ['Percentage change', f('new value − original value', 'original value') + ' × 100%'],
      ['Reverse percentage (find the original)', 'original = new value ÷ (1 + ' + f('r', '100') + ') after an increase of r%;&nbsp; original = new value ÷ (1 − ' + f('r', '100') + ') after a decrease of r%'],
      ['Simple interest', 'I = ' + f('PRT', '100') + ' (P = amount invested, R = % per year, T = years)'],
      ['Depreciation (value after n years)', 'value = P(1 − ' + f('r', '100') + ')<sup>n</sup> (P = starting value, r = % lost each year)'],
      ['Percentage profit or loss', f('profit (or loss)', 'cost price') + ' × 100%'],
      ['Speed, distance and time', j('speed = ' + f('distance', 'time'), 'distance = speed × time', 'average speed = ' + f('total distance', 'total time'))],
      ['Density', j('density = ' + f('mass', 'volume'), '1 g/cm³ = 1000 kg/m³')],
      ['Standard form', 'a × 10<sup>n</sup> where 1 ≤ a &lt; 10 and n is an integer'],
      ['Bounds of a rounded number', 'rounded to the nearest d: lower bound = value − ' + f('d', '2') + ', upper bound = value + ' + f('d', '2')],
      ['Bounds in a calculation', 'upper bound of a + b = UB a + UB b;&nbsp; of a − b = UB a − LB b;&nbsp; of a × b = UB a × UB b;&nbsp; of a ÷ b = UB a ÷ LB b (for a lower bound, swap UB and LB)'],
      ['Sharing in a ratio', 'for a : b, first share = ' + f('a', 'a + b') + ' × total;&nbsp; second share = ' + f('b', 'a + b') + ' × total'],
      ['Direct and inverse proportion', j('y ∝ x: y = kx', 'y ∝ x²: y = kx²', 'y ∝ ' + f('1', 'x') + ': y = ' + f('k', 'x'), 'find k from one pair of values first')]
    ] },
    { h: 'Indices and surds', r: [
      ['Laws of indices', j('a<sup>m</sup> × a<sup>n</sup> = a<sup>m+n</sup>', 'a<sup>m</sup> ÷ a<sup>n</sup> = a<sup>m−n</sup>', '(a<sup>m</sup>)<sup>n</sup> = a<sup>mn</sup>')],
      ['Zero, negative and fractional indices', j('a⁰ = 1', 'a<sup>−n</sup> = ' + f('1', 'a<sup>n</sup>'), 'a<sup>1/n</sup> = <sup>n</sup>√a', 'a<sup>m/n</sup> = (<sup>n</sup>√a)<sup>m</sup>')],
      ['Surds', j('√a × √b = √(ab)', '√a ÷ √b = √(a ÷ b)')],
      ['Rationalising the denominator', j(f('1', '√a') + ' = ' + f('√a', 'a'), f('1', 'a + √b') + ' = ' + f('a − √b', 'a² − b'))]
    ] },
    { h: 'Algebra', r: [
      ['Expanding a squared bracket', j('(a + b)² = a² + 2ab + b²', '(a − b)² = a² − 2ab + b²')],
      ['Completing the square', 'x² + bx + c = (x + ' + f('b', '2') + ')² + c − ' + f('b²', '4')],
      ['Turning point of a quadratic', j('y = ax² + bx + c has its turning point at x = −' + f('b', '2a'), 'y = c − ' + f('b²', '4a') + ' there')],
      ['Nature of the roots of ax² + bx + c = 0', j('b² − 4ac &gt; 0: two different real roots', 'b² − 4ac = 0: one repeated root', 'b² − 4ac &lt; 0: no real roots')],
      ['nth term of a linear sequence', 'u<sub>n</sub> = a + (n − 1)d = dn + (a − d) (a = first term, d = common difference)'],
      ['nth term of a quadratic sequence', 'u<sub>n</sub> = An² + Bn + C where 2A = second difference, 3A + B = u₂ − u₁ and A + B + C = u₁'],
      ['Sum of an arithmetic series (Edexcel Higher, given)', 'S<sub>n</sub> = ' + f('n', '2') + '[2a + (n − 1)d]'],
    ] },
    { h: 'Coordinate geometry', r: [
      ['Midpoint and length of a line segment', j('midpoint = (' + f('x₁ + x₂', '2') + ', ' + f('y₁ + y₂', '2') + ')', 'length = √[(x₂ − x₁)² + (y₂ − y₁)²]')],
      ['Parallel and perpendicular lines', j('parallel: m₁ = m₂', 'perpendicular: m₁ × m₂ = −1 (the perpendicular gradient is −' + f('1', 'm') + ')')],
      ['Equation of a line through a point', 'y − y₁ = m(x − x₁)'],
      ['Distance–time and speed–time graphs', j('gradient of a distance–time graph = speed', 'gradient of a speed–time graph = acceleration', 'area under a speed–time graph = distance travelled')]
    ] },
    { h: 'Mensuration', r: [
      ['Triangle, parallelogram and trapezium', j('triangle ½bh', 'parallelogram bh', 'trapezium ½(a + b)h (Edexcel gives the trapezium; Cambridge does not)')],
      ['Cylinder surface area', j('curved surface = 2πrh', 'closed cylinder = 2πr² + 2πrh')],
      ['Slant height of a cone', 'l = √(r² + h²)'],
      ['Similar shapes', 'scale factor k: lengths × k;&nbsp; areas × k²;&nbsp; volumes × k³ (from a volume ratio, take the cube root to get k)'],
      ['Units of area and volume', j('1 m² = 10 000 cm²', '1 m³ = 1 000 000 cm³', '1 litre = 1000 cm³', '1 cm³ of water has mass 1 g')],
      ['Diagonal of a cuboid', 'd = √(l² + w² + h²)']
    ] },
    { h: 'Geometry and trigonometry', r: [
      ['Regular polygon angles', j('exterior angle = ' + f('360°', 'n'), 'interior angle = 180° − exterior angle = ' + f('(n − 2) × 180°', 'n'))],
      ['Circle theorems with numbers', j('angle at the centre = 2 × angle at the circumference (same arc)', 'angle in a semicircle = 90°', 'opposite angles of a cyclic quadrilateral add to 180°', 'a tangent meets the radius at 90°')],
      ['Bearings', 'measured clockwise from north, with three figures (for example 045°);&nbsp; back bearing = bearing ± 180°'],
      ['Exact trigonometric values', j('sin 30° = cos 60° = ½', 'sin 45° = cos 45° = ' + f('√2', '2'), 'sin 60° = cos 30° = ' + f('√3', '2'), 'tan 30° = ' + f('1', '√3'), 'tan 45° = 1', 'tan 60° = √3')],
      ['Angles of any size', j('sin θ = sin(180° − θ)', 'cos θ = −cos(180° − θ)', 'tan θ = −tan(180° − θ)', 'sin and cos repeat every 360°, tan every 180°')],
      ['Length of a vector', 'for the column vector with top number x and bottom number y: |a| = √(x² + y²)'],
      ['Vector between points', j('AB = <b>b</b> − <b>a</b> (end minus start)', 'midpoint of AB = ½(<b>a</b> + <b>b</b>)', 'parallel vectors: <b>a</b> = k<b>b</b>')]
    ] },
    { h: 'Calculus (Cambridge 4024)', r: [
      ['Differentiating a power', j('y = ax<sup>n</sup> ⟹ ' + f('dy', 'dx') + ' = anx<sup>n−1</sup>', 'the derivative of a constant is 0')],
      ['Gradient, tangent and normal', j('gradient of the curve = ' + f('dy', 'dx') + ' at that point', 'tangent: y − y₁ = m(x − x₁)', 'normal gradient = −' + f('1', 'm'))],
      ['Stationary points', j(f('dy', 'dx') + ' = 0', f('d²y', 'dx²') + ' &gt; 0: minimum', f('d²y', 'dx²') + ' &lt; 0: maximum')],
      ['Rates of change in motion', j('velocity v = ' + f('ds', 'dt'), 'acceleration a = ' + f('dv', 'dt') + ' (s = displacement, t = time)')]
    ] },
    { h: 'Statistics and probability', r: [
      ['Mean of grouped data (estimate)', f('Σ(frequency × mid-point)', 'Σ frequency')],
      ['Median and quartiles of a list', j('median is the ' + f('n + 1', '2') + 'th value', 'Q₁ is the ' + f('n + 1', '4') + 'th value', 'Q₃ is the ' + f('3(n + 1)', '4') + 'th value', 'IQR = Q₃ − Q₁')],
      ['Quartiles from a cumulative frequency graph', 'Q₁ at ' + f('n', '4') + ',&nbsp; median at ' + f('n', '2') + ',&nbsp; Q₃ at ' + f('3n', '4') + ' on the cumulative frequency axis'],
      ['Frequency from a histogram bar', 'frequency = frequency density × class width (the area of a bar is the frequency)'],
      ['Pie chart angle', f('frequency', 'total') + ' × 360°'],
      ['Relative and expected frequency', j('relative frequency = ' + f('number of times it happens', 'number of trials'), 'expected number = probability × number of trials', 'P(not A) = 1 − P(A)')],
      ['Tree diagrams (events that depend on each other)', 'P(A then B) = P(A) × P(B after A has happened); without replacement the second fraction changes'],
      ['Overlapping events and Venn diagrams', j('n(A ∪ B) = n(A) + n(B) − n(A ∩ B)', 'P(A or B) = P(A) + P(B) − P(A and B)')]
    ] }
  ], function (h) {
    var o = ['About this sheet', 'Number and percentages', 'Indices and surds', 'Number and algebra', 'Algebra', 'Coordinate geometry', 'Mensuration', 'Geometry and trigonometry', 'Calculus (Cambridge 4024)', 'Statistics and probability'];
    return o.indexOf(h);
  });

  /* ============ O Level Additional Mathematics 4037 / 0606 ============ */
  put('olevel/am4037', [
    { h: 'Functions', r: [
      ['Composite function', j('fg(x) = f(g(x)): apply g first, then f', 'f²(x) means f(f(x))')],
      ['Inverse function', j('swap x and y in y = f(x) and rearrange', 'f(f⁻¹(x)) = x', 'domain of f⁻¹ = range of f', 'the graph of f⁻¹ is the reflection of f in y = x')],
      ['Modulus', j('|x| = x if x ≥ 0 and −x if x &lt; 0', '|A| = c ⟹ A = ±c', '|A| &lt; c ⟺ −c &lt; A &lt; c', '|A| &gt; c ⟺ A &lt; −c or A &gt; c')]
    ] },
    { h: 'Quadratics and polynomials', r: [
      ['Quadratic formula', 'x = ' + f('−b ± √(b² − 4ac)', '2a')],
      ['Completing the square', 'ax² + bx + c = a(x + p)² + q where p = ' + f('b', '2a') + ' and q = c − ' + f('b²', '4a') + ';&nbsp; turning point (−p, q)'],
      ['Discriminant', j('b² − 4ac &gt; 0: two real roots', 'b² − 4ac = 0: repeated root (a line touches the curve)', 'b² − 4ac &lt; 0: no real roots (a line misses the curve)')],
      ['Sum and product of roots', 'ax² + bx + c = 0 with roots α and β: α + β = −' + f('b', 'a') + ' and αβ = ' + f('c', 'a') + ' (useful for the second point where a line meets a curve)'],
      ['Line meeting a curve', 'substitute the line into the curve to get a quadratic in x, then use b² − 4ac: &gt; 0 two points;&nbsp; = 0 tangent;&nbsp; &lt; 0 no meeting'],
      ['Quadratic inequalities', 'with roots α &lt; β and a positive x² coefficient: (x − α)(x − β) &lt; 0 ⟺ α &lt; x &lt; β;&nbsp; (x − α)(x − β) &gt; 0 ⟺ x &lt; α or x &gt; β'],
      ['Remainder theorem', j('remainder when f(x) is divided by (x − a) is f(a)', 'for (px − q) the remainder is f(' + f('q', 'p') + ')')],
      ['Factor theorem', 'f(a) = 0 ⟺ (x − a) is a factor of f(x)'],
      ['Sum and difference of two cubes', j('a³ + b³ = (a + b)(a² − ab + b²)', 'a³ − b³ = (a − b)(a² + ab + b²)')]
    ] },
    { h: 'Indices, surds, logarithms and exponentials', r: [
      ['Laws of indices', j('a<sup>m</sup> × a<sup>n</sup> = a<sup>m+n</sup>', 'a<sup>m</sup> ÷ a<sup>n</sup> = a<sup>m−n</sup>', '(a<sup>m</sup>)<sup>n</sup> = a<sup>mn</sup>', 'a<sup>−n</sup> = ' + f('1', 'a<sup>n</sup>'), 'a<sup>m/n</sup> = (<sup>n</sup>√a)<sup>m</sup>')],
      ['Rationalising a denominator', j(f('1', '√a') + ' = ' + f('√a', 'a'), f('1', 'a + √b') + ' = ' + f('a − √b', 'a² − b'))],
      ['Laws of logarithms', j('log<sub>a</sub>x + log<sub>a</sub>y = log<sub>a</sub>(xy)', 'log<sub>a</sub>x − log<sub>a</sub>y = log<sub>a</sub>(' + f('x', 'y') + ')', 'log<sub>a</sub>x<sup>k</sup> = k log<sub>a</sub>x')],
      ['Index form and log form', j('a<sup>x</sup> = b ⟺ x = log<sub>a</sub>b', 'log<sub>a</sub>a = 1', 'log<sub>a</sub>1 = 0', 'e<sup>ln x</sup> = x', 'ln e<sup>x</sup> = x')],
      ['Change of base', 'log<sub>a</sub>b = ' + f('lg b', 'lg a') + ' = ' + f('1', 'log<sub>b</sub>a')],
      ['Solving a<sup>x</sup> = b', 'x = ' + f('lg b', 'lg a') + ' (if you divide an inequality by the log of a number below 1, reverse the inequality sign)'],
      ['Linear law: power law', 'y = Ax<sup>n</sup> ⟹ lg y = n lg x + lg A: plot lg y against lg x;&nbsp; gradient = n,&nbsp; intercept = lg A'],
      ['Linear law: exponential law', 'y = Ab<sup>x</sup> ⟹ lg y = (lg b)x + lg A: plot lg y against x;&nbsp; gradient = lg b,&nbsp; intercept = lg A'],
      ['Linear law: y = ae<sup>kx</sup>', 'ln y = kx + ln a: plot ln y against x;&nbsp; gradient = k,&nbsp; intercept = ln a']
    ] },
    { h: 'Coordinate geometry and circles', r: [
      ['Gradient, midpoint and length', j('m = ' + f('y₂ − y₁', 'x₂ − x₁'), 'midpoint = (' + f('x₁ + x₂', '2') + ', ' + f('y₁ + y₂', '2') + ')', 'length = √[(x₂ − x₁)² + (y₂ − y₁)²]')],
      ['Parallel and perpendicular lines', 'parallel: m₁ = m₂;&nbsp; perpendicular: m₁m₂ = −1'],
      ['Equation of a straight line', j('y − y₁ = m(x − x₁)', 'y = mx + c')],
      ['Circle: centre and radius form', '(x − a)² + (y − b)² = r² has centre (a, b) and radius r'],
      ['Circle: expanded form', 'x² + y² + 2gx + 2fy + c = 0 has centre (−g, −f) and r² = g² + f² − c'],
      ['Tangent to a circle', 'the tangent is perpendicular to the radius, so its gradient = −' + f('1', 'gradient of the radius') + ';&nbsp; or substitute the line into the circle and set b² − 4ac = 0'],
      ['Two circles touching', j('touch externally: distance between centres = r₁ + r₂', 'touch internally: distance between centres = |r₁ − r₂|')]
    ] },
    { h: 'Circular measure and trigonometry', r: [
      ['Degrees and radians', j('π radians = 180°', 'degrees to radians: × ' + f('π', '180'), 'radians to degrees: × ' + f('180', 'π'))],
      ['Arc length and sector area', j('s = rθ', 'A = ½r²θ', '(θ in radians)')],
      ['Area of a segment', 'A = ½r²(θ − sin θ) (θ in radians)'],
      ['Reciprocal functions', j('sec θ = ' + f('1', 'cos θ'), 'cosec θ = ' + f('1', 'sin θ'), 'cot θ = ' + f('1', 'tan θ') + ' = ' + f('cos θ', 'sin θ'))],
      ['Identities', j('sin²θ + cos²θ = 1', 'sec²θ = 1 + tan²θ', 'cosec²θ = 1 + cot²θ', 'tan θ = ' + f('sin θ', 'cos θ'))],
      ['Exact values', j('sin 30° = cos 60° = ½', 'sin 45° = cos 45° = ' + f('√2', '2'), 'sin 60° = cos 30° = ' + f('√3', '2'), 'tan 30° = ' + f('1', '√3'), 'tan 45° = 1', 'tan 60° = √3', '(30° = ' + f('π', '6') + ', 45° = ' + f('π', '4') + ', 60° = ' + f('π', '3') + ')')],
      ['Angles of any size', j('sin θ = sin(180° − θ)', 'cos θ = cos(360° − θ) = −cos(180° − θ)', 'tan θ = tan(θ + 180°)')],
      ['Amplitude and period', j('y = a sin bx + c: amplitude |a|, period ' + f('360°', 'b') + ' (' + f('2π', 'b') + ' in radians), range c − |a| to c + |a|', 'y = a tan bx + c: period ' + f('180°', 'b') + ' (' + f('π', 'b') + ')')]
    ] },
    { h: 'Permutations, binomial theorem and series', r: [
      ['Arrangements in a line', j('n different things: n! ways', 'with p alike and q alike: ' + f('n!', 'p! q!'))],
      ['Permutations', '<sup>n</sup>P<sub>r</sub> = ' + f('n!', '(n − r)!') + ' (order matters)'],
      ['Combinations', j('<sup>n</sup>C<sub>r</sub> = ' + f('n!', 'r!(n − r)!') + ' (order does not matter)', '<sup>n</sup>C<sub>r</sub> = <sup>n</sup>C<sub>n−r</sub>')],
      ['Binomial expansion', j('(a + b)<sup>n</sup> = a<sup>n</sup> + <sup>n</sup>C<sub>1</sub>a<sup>n−1</sup>b + <sup>n</sup>C<sub>2</sub>a<sup>n−2</sup>b² + … + b<sup>n</sup>', 'general term T<sub>r+1</sub> = <sup>n</sup>C<sub>r</sub>a<sup>n−r</sup>b<sup>r</sup>')],
      ['Arithmetic progression', j('u<sub>n</sub> = a + (n − 1)d', 'S<sub>n</sub> = ' + f('n', '2') + '[2a + (n − 1)d] = ' + f('n', '2') + '(a + l)')],
      ['Geometric progression', j('u<sub>n</sub> = ar<sup>n−1</sup>', 'S<sub>n</sub> = ' + f('a(1 − r<sup>n</sup>)', '1 − r') + ' (r ≠ 1)')],
      ['Sum to infinity', 'S<sub>∞</sub> = ' + f('a', '1 − r') + ' only when −1 &lt; r &lt; 1']
    ] },
    { h: 'Vectors', r: [
      ['Magnitude and unit vector', j('|x<b>i</b> + y<b>j</b>| = √(x² + y²)', 'unit vector in the direction of <b>a</b> = ' + f('<b>a</b>', '|<b>a</b>|'))],
      ['Vector between points', j('AB = <b>b</b> − <b>a</b> (end minus start)', 'midpoint of AB = ½(<b>a</b> + <b>b</b>)')],
      ['Direction of a vector', 'for x<b>i</b> + y<b>j</b>: tan θ = ' + f('y', 'x') + ' (θ from the <b>i</b> direction; check which quadrant it is in)'],
      ['Position and velocity', j('<b>r</b> = <b>r</b>₀ + <b>v</b>t', 'speed = |<b>v</b>|', 'two moving objects meet when their position vectors are equal at the same time t')],
      ['Resultant velocity', 'actual velocity = velocity in still water (or air) + velocity of the current (or wind): add the vectors']
    ] },
    { h: 'Differentiation', r: [
      ['Derivatives of powers, exponentials and logs', j(f('d', 'dx') + '(x<sup>n</sup>) = nx<sup>n−1</sup>', f('d', 'dx') + '(e<sup>kx</sup>) = ke<sup>kx</sup>', f('d', 'dx') + '(ln x) = ' + f('1', 'x'), f('d', 'dx') + '(ln(ax + b)) = ' + f('a', 'ax + b'))],
      ['Derivatives of trigonometric functions (radians)', j('(sin kx)′ = k cos kx', '(cos kx)′ = −k sin kx', '(tan kx)′ = k sec²kx')],
      ['Chain rule', f('dy', 'dx') + ' = ' + f('dy', 'du') + ' × ' + f('du', 'dx')],
      ['Product rule', '(uv)′ = u′v + uv′'],
      ['Quotient rule', '(' + f('u', 'v') + ')′ = ' + f('u′v − uv′', 'v²')],
      ['Tangent and normal', j('tangent at (x₁, y₁): y − y₁ = f′(x₁)(x − x₁)', 'normal gradient = −' + f('1', 'f′(x₁)'))],
      ['Stationary points', j(f('dy', 'dx') + ' = 0', f('d²y', 'dx²') + ' &gt; 0: minimum', f('d²y', 'dx²') + ' &lt; 0: maximum')],
      ['Connected rates of change', f('dy', 'dt') + ' = ' + f('dy', 'dx') + ' × ' + f('dx', 'dt')],
      ['Small changes', 'δy ≈ ' + f('dy', 'dx') + ' × δx (for a small change δx)']
    ] },
    { h: 'Integration and kinematics', r: [
      ['Integrating powers and linear brackets', j('∫x<sup>n</sup> dx = ' + f('x<sup>n+1</sup>', 'n + 1') + ' + c (n ≠ −1)', '∫(ax + b)<sup>n</sup> dx = ' + f('(ax + b)<sup>n+1</sup>', 'a(n + 1)') + ' + c')],
      ['Integrating exponentials and reciprocals', j('∫e<sup>kx</sup> dx = ' + f('e<sup>kx</sup>', 'k') + ' + c', '∫' + f('1', 'ax + b') + ' dx = ' + f('1', 'a') + ' ln|ax + b| + c')],
      ['Integrating trigonometric functions (radians)', j('∫sin kx dx = −' + f('cos kx', 'k') + ' + c', '∫cos kx dx = ' + f('sin kx', 'k') + ' + c', '∫sec²kx dx = ' + f('tan kx', 'k') + ' + c')],
      ['Area under a curve and between curves', j('area = ∫<sub>a</sub><sup>b</sup> y dx (a part below the x-axis counts as negative)', 'area between two curves = ∫(top − bottom) dx')],
      ['Motion in a straight line (calculus)', j('v = ' + f('ds', 'dt'), 'a = ' + f('dv', 'dt') + ' = ' + f('d²s', 'dt²'), 's = ∫v dt', 'v = ∫a dt')],
      ['Displacement and distance', j('displacement = ∫v dt', 'distance travelled = ∫|v| dt', 'gradient of a displacement–time graph = velocity', 'area under a velocity–time graph = displacement')]
    ] }
  ]);

  /* ============ O Level Statistics 4040 ============ */
  put('olevel/stat4040', [
    { h: 'Sampling and data', r: [
      ['Systematic sampling', j('sampling interval k = ' + f('N', 'n') + ' (N = population, n = sample size)', 'choose a random start from 1 to k, then take every kth member')],
      ['Stratified sample', 'number from a group = ' + f('size of the group', 'size of the population') + ' × total sample size (round, then check the parts add to the sample size)'],
      ['Rounded values (limits of accuracy)', 'a value given to the nearest d lies from (value − ' + f('d', '2') + ') up to (but not including) (value + ' + f('d', '2') + ')'],
      ['Class boundaries for whole-number classes', '60 to 64 kg has boundaries 59.5 and 64.5: subtract and add ½ of the gap to the next class']
    ] },
    { h: 'Tables and diagrams', r: [
      ['Pie chart angle', f('frequency', 'total') + ' × 360°;&nbsp; frequency = ' + f('angle', '360°') + ' × total'],
      ['Comparative pie charts', 'radius ratio = √(total ratio): r₂ = r₁ × √(' + f('T₂', 'T₁') + ') (the area is proportional to the total)'],
      ['Venn diagrams', j('n(A ∪ B) = n(A) + n(B) − n(A ∩ B)', 'neither = total − n(A ∪ B)', 'fill the overlap first')]
    ] },
    { h: 'Grouped data and histograms', r: [
      ['Class width', 'upper boundary − lower boundary'],
      ['Class mid-point', f('lower boundary + upper boundary', '2')],
      ['Frequency density', j('frequency density = ' + f('frequency', 'class width'), 'frequency = frequency density × class width (the area of a bar is the frequency)')],
      ['Modal class with unequal widths', 'the class with the highest frequency density (the tallest bar), not the highest frequency']
    ] },
    { h: 'Cumulative frequency, quartiles and percentiles', r: [
      ['Positions on a cumulative frequency graph', j('Q₁ at ' + f('n', '4'), 'median at ' + f('n', '2'), 'Q₃ at ' + f('3n', '4'), 'Pth percentile at ' + f('P', '100') + ' × n')],
      ['Positions in a list', j('median is the ' + f('n + 1', '2') + 'th value', 'Q₁ is the ' + f('n + 1', '4') + 'th value', 'Q₃ is the ' + f('3(n + 1)', '4') + 'th value (if the position is not a whole number, go that fraction of the way between the two values either side)')],
      ['Interpolation in a cumulative frequency table', 'value = L + ' + f('position − cumulative frequency before the class', 'frequency of the class') + ' × class width (L = lower boundary of the class)'],
      ['Range and interquartile range', j('range = highest − lowest', 'IQR = Q₃ − Q₁')]
    ] },
    { h: 'Averages and spread', r: [
      ['Mean of a list', 'mean = ' + f('Σx', 'n')],
      ['Mean from a frequency table', 'mean = ' + f('Σfx', 'Σf') + ' (use class mid-points for x in a grouped table: the answer is an estimate)'],
      ['Combined mean of two groups', f('n₁m₁ + n₂m₂', 'n₁ + n₂') + ' (never average the two means directly)'],
      ['Variance of a list', 'σ² = ' + f('Σx²', 'n') + ' − (mean)² = ' + f('Σ(x − mean)²', 'n')],
      ['Variance from a frequency table', 'σ² = ' + f('Σfx²', 'Σf') + ' − (mean)²'],
      ['Standard deviation', 'σ = √(variance)'],
      ['Coding: y = a + bx', j('mean of y = a + b × mean of x', 'σ<sub>y</sub> = |b| × σ<sub>x</sub> (adding a does not change the spread)')],
      ['Scaling to a new mean and standard deviation', j('b = ' + f('new σ', 'old σ'), 'a = new mean − b × old mean')],
      ['Combined standard deviation', j('Σx² for a group = n(σ² + mean²)', 'combined σ² = ' + f('Σx² of both groups', 'n₁ + n₂') + ' − (combined mean)²')],
      ['Skewness from the mean and median', j('mean &gt; median: positive (right) skew', 'mean &lt; median: negative (left) skew', 'mean ≈ median: roughly symmetrical')]
    ] },
    { h: 'Rates and index numbers', r: [
      ['Crude rate', 'rate = ' + f('number of events', 'population') + ' × 1000 (for example per 1000 people)'],
      ['Standardised rate', f('Σ(age-group rate × standard population)', 'Σ standard population')],
      ['Index number (price relative)', f('current value', 'base value') + ' × 100 (index 120 means 20% above the base)'],
      ['Weighted index', f('Σ(weight × price relative)', 'Σ weights') + ' (divide by the sum of the weights, not by the number of items)'],
      ['Changing the base year', 'new index = ' + f('old index', 'old index of the new base year') + ' × 100'],
      ['Real value (removing the effect of prices)', 'real value = ' + f('money value', 'price index') + ' × 100']
    ] },
    { h: 'Correlation and time series', r: [
      ['Line of best fit through two points', j('m = ' + f('y₂ − y₁', 'x₂ − x₁'), 'y = mx + c')],
      ['Semi-averages method', 'order the points by x, split them into a lower and an upper half (leave out the middle point if the number is odd), find the mean point of each half; the line passes through both and through the mean point of all the data'],
      ['3-point moving average', 'average of three consecutive values, placed at the time of the middle one: ' + f('x₁ + x₂ + x₃', '3')],
      ['Centred 4-point moving average', f('½x₁ + x₂ + x₃ + x₄ + ½x₅', '4') + ' placed at the time of x₃'],
      ['Seasonal variation', j('seasonal variation = actual − trend (additive model)', 'average each season, then adjust so the seasonal variations add up to 0')],
      ['Forecast and seasonally adjusted value', j('forecast = trend + seasonal variation', 'seasonally adjusted value = actual − seasonal variation')]
    ] },
    { h: 'Probability', r: [
      ['Equally likely outcomes', j('P(A) = ' + f('number of favourable outcomes', 'total number of outcomes'), 'P(not A) = 1 − P(A)')],
      ['Expected frequency', 'expected number = probability × number of trials'],
      ['Either event happening', j('P(A or B) = P(A) + P(B) − P(A and B)', 'for mutually exclusive events the last term is 0')],
      ['Both events happening', j('independent: P(A and B) = P(A) × P(B)', 'not independent: P(A and B) = P(A) × P(B given A)')],
      ['“At least one” events', 'P(at least one) = 1 − P(none)'],
      ['Conditional probability', 'P(A given B) = ' + f('P(A and B)', 'P(B)')],
      ['Expected value of a distribution', j('E(X) = Σx p(x)', 'Var(X) = E(X²) − [E(X)]²', 'the probabilities add to 1')],
      ['Expected profit of a game', 'expected profit = E(prize) − stake;&nbsp; a game is fair when the expected profit is 0']
    ] }
  ]);

  /* ============ A Level Further Mathematics 9231 (Cambridge) ============ */
  var BR = '<br>';
  put('alevel/fm9231', [
    { h: 'Paper 1 · Roots of polynomial equations', r: [
      ['Sums and products of roots (degrees 2, 3, 4)', 'ax² + bx + c = 0: α + β = −' + f('b', 'a') + ',&nbsp; αβ = ' + f('c', 'a') + BR +
        'ax³ + bx² + cx + d = 0: Σα = −' + f('b', 'a') + ',&nbsp; Σαβ = ' + f('c', 'a') + ',&nbsp; αβγ = −' + f('d', 'a') + BR +
        'ax⁴ + bx³ + cx² + dx + e = 0: Σα = −' + f('b', 'a') + ',&nbsp; Σαβ = ' + f('c', 'a') + ',&nbsp; Σαβγ = −' + f('d', 'a') + ',&nbsp; αβγδ = ' + f('e', 'a')],
      ['Powers and reciprocals of the roots', j('Σα² = (Σα)² − 2Σαβ', 'cubic: Σα³ = (Σα)³ − 3(Σα)(Σαβ) + 3αβγ', 'cubic: Σα²β² = (Σαβ)² − 2(αβγ)(Σα)', 'cubic: Σ' + f('1', 'α') + ' = ' + f('Σαβ', 'αβγ') + ', quartic: Σ' + f('1', 'α') + ' = ' + f('Σαβγ', 'αβγδ')) + BR + 'or use the fact that each root satisfies the equation, and add'],
      ['New equation from old roots', j('roots kα: replace x by ' + f('y', 'k'), 'roots α + k: replace x by y − k', 'roots ' + f('1', 'α') + ': replace x by ' + f('1', 'y'), 'roots α²: x = √y, then separate odd and even powers and square') + BR + 'simplify to a polynomial in y'],
      ['Complex and repeated roots', j('real coefficients: non-real roots come in conjugate pairs p ± qi', 'a repeated root α of f(x) = 0 satisfies f(α) = 0 and f′(α) = 0')]
    ] },
    { h: 'Paper 1 · Rational functions and graphs', r: [
      ['Asymptotes of a rational function', j('vertical: where the denominator is 0 (and the numerator is not)', 'horizontal: y = the value approached as x → ±∞', 'oblique: if the numerator has degree one more than the denominator, divide to get y = ax + b + ' + f('remainder', 'denominator') + ', asymptote y = ax + b')],
      ['Range of values of a rational function', 'write y = f(x), rearrange into a quadratic in x, and require b² − 4ac ≥ 0 for x to be real']
    ] },
    { h: 'Paper 1 · Series and proof by induction', r: [
      ['Standard sums (r = 1 to n)', j('Σr = ½n(n + 1)', 'Σr² = ⅙n(n + 1)(2n + 1)', 'Σr³ = ¼n²(n + 1)²')],
      ['Sum from r = m to n', 'Σ<sub>r=m</sub><sup>n</sup> f(r) = Σ<sub>r=1</sub><sup>n</sup> f(r) − Σ<sub>r=1</sub><sup>m−1</sup> f(r) (take off the first m − 1 terms, not m)'],
      ['Method of differences', j('if f(r) = g(r) − g(r + 1): Σ<sub>r=1</sub><sup>n</sup> f(r) = g(1) − g(n + 1)', 'if f(r) = g(r) − g(r + 2): Σ<sub>r=1</sub><sup>n</sup> f(r) = g(1) + g(2) − g(n + 1) − g(n + 2)', 'the series converges if g(n) → 0 as n → ∞')],
      ['Differences from partial fractions', j(f('1', 'r(r + 1)') + ' = ' + f('1', 'r') + ' − ' + f('1', 'r + 1'), f('1', 'r(r + 2)') + ' = ' + f('1', '2') + '(' + f('1', 'r') + ' − ' + f('1', 'r + 2') + ')', f('1', 'r(r + 1)(r + 2)') + ' = ' + f('1', '2') + '(' + f('1', 'r(r + 1)') + ' − ' + f('1', '(r + 1)(r + 2)') + ')')],
      ['Rectangle bounds for a sum (f decreasing)', '∫<sub>1</sub><sup>n+1</sup> f(x) dx &lt; Σ<sub>r=1</sub><sup>n</sup> f(r) &lt; f(1) + ∫<sub>1</sub><sup>n</sup> f(x) dx'],
      ['Proof by induction', j('Basis: show it is true for n = 1 (or the first value)', 'Assume it is true for n = k', 'Step: show it is then true for n = k + 1', 'Conclude: true for all positive integers n') + BR + j('series: add f(k + 1) to the assumed sum and factorise', 'divisibility: write f(k + 1) − f(k), or f(k + 1) = a·f(k) + a multiple of m', 'recurrence: put the assumed formula into u<sub>k+1</sub> = g(u<sub>k</sub>)', 'matrix power: A<sup>k+1</sup> = A<sup>k</sup>A')]
    ] },
    { h: 'Paper 1 · Matrices', r: [
      ['2 × 2 determinant and inverse', 'A = ' + M(2, 'a', 'b', 'c', 'd') + ':&nbsp; det A = ad − bc;&nbsp; A⁻¹ = ' + f('1', 'ad − bc') + M(2, 'd', '−b', '−c', 'a') + ';&nbsp; singular if det A = 0'],
      ['3 × 3 determinant and matrix products', 'for ' + M(3, 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i') + ': det = a(ei − fh) − b(di − fg) + c(dh − eg)' + BR + j('det(AB) = det A × det B', '(AB)⁻¹ = B⁻¹A⁻¹', '(AB)ᵀ = BᵀAᵀ')],
      ['Area and volume scale factors', j('area scale factor = |det M| (2 × 2 matrix)', 'volume scale factor = |det M| (3 × 3 matrix)', 'det M &lt; 0 means the orientation is reversed')],
      ['Rotation and reflection matrices', 'rotation anticlockwise through θ about O: ' + M(2, 'cos θ', '−sin θ', 'sin θ', 'cos θ') + BR + 'reflection in the line y = x tan θ: ' + M(2, 'cos 2θ', 'sin 2θ', 'sin 2θ', '−cos 2θ')],
      ['Enlargement, stretch and shear matrices', 'enlargement, scale factor k, centre O: ' + M(2, 'k', '0', '0', 'k') + BR + 'stretch parallel to the x-axis, scale factor k: ' + M(2, 'k', '0', '0', '1') + BR + 'shear with the x-axis fixed: ' + M(2, '1', 'k', '0', '1') + BR + 'area scale factors |k|², |k|, 1']
    ] },
    { h: 'Paper 1 · Polar coordinates', r: [
      ['Polar and Cartesian coordinates', j('x = r cos θ', 'y = r sin θ', 'r² = x² + y²', 'tan θ = ' + f('y', 'x'))],
      ['Area enclosed by a polar curve', 'A = ½∫<sub>α</sub><sup>β</sup> r² dθ'],
      ['Tangents and standard polar circles', j('tangent parallel to the initial line where ' + f('d', 'dθ') + '(r sin θ) = 0', 'tangent perpendicular to the initial line where ' + f('d', 'dθ') + '(r cos θ) = 0', 'r = 2a cos θ is the circle (x − a)² + y² = a²', 'r = 2a sin θ is the circle x² + (y − a)² = a²')]
    ] },
    { h: 'Paper 1 · Vectors: lines and planes', r: [
      ['Vector product', j('<b>a</b> × <b>b</b> = (a₂b₃ − a₃b₂, a₃b₁ − a₁b₃, a₁b₂ − a₂b₁)', '|<b>a</b> × <b>b</b>| = |<b>a</b>||<b>b</b>| sin θ', '<b>a</b> × <b>b</b> is perpendicular to both <b>a</b> and <b>b</b>')],
      ['Areas and volumes from vectors', j('triangle = ½|<b>a</b> × <b>b</b>|', 'parallelogram = |<b>a</b> × <b>b</b>|', 'parallelepiped = |<b>a</b>·(<b>b</b> × <b>c</b>)|', 'tetrahedron = ⅙|<b>a</b>·(<b>b</b> × <b>c</b>)|')],
      ['Equation of a line in 3D', j('<b>r</b> = <b>a</b> + λ<b>b</b>', f('x − a₁', 'b₁') + ' = ' + f('y − a₂', 'b₂') + ' = ' + f('z − a₃', 'b₃'))],
      ['Equation of a plane', j('<b>r</b>·<b>n</b> = <b>a</b>·<b>n</b>', 'ax + by + cz = d, normal (a, b, c)', '<b>r</b> = <b>a</b> + λ<b>b</b> + μ<b>c</b>, normal <b>b</b> × <b>c</b>')],
      ['Angles between lines and planes', j('two lines: cos θ = ' + f('|<b>b₁</b>·<b>b₂</b>|', '|<b>b₁</b>||<b>b₂</b>|'), 'line and plane: sin θ = ' + f('|<b>b</b>·<b>n</b>|', '|<b>b</b>||<b>n</b>|'), 'two planes: cos φ = ' + f('|<b>n₁</b>·<b>n₂</b>|', '|<b>n₁</b>||<b>n₂</b>|'))],
      ['Shortest distances', j('point (x₁, y₁, z₁) to plane ax + by + cz = d: ' + f('|ax₁ + by₁ + cz₁ − d|', '√(a² + b² + c²)'), 'point P to the line <b>r</b> = <b>a</b> + λ<b>b</b>: ' + f('|(<b>p</b> − <b>a</b>) × <b>b</b>|', '|<b>b</b>|'), 'skew lines: ' + f('|(<b>a₂</b> − <b>a₁</b>)·(<b>b₁</b> × <b>b₂</b>)|', '|<b>b₁</b> × <b>b₂</b>|'))]
    ] },
    { h: 'Paper 3 · Projectiles, equilibrium and circular motion', r: [
      ['Projectile motion', j('x = (V cos α)t', 'y = (V sin α)t − ½gt²', 'v<sub>x</sub> = V cos α', 'v<sub>y</sub> = V sin α − gt', 'speed = √(v<sub>x</sub>² + v<sub>y</sub>²)')],
      ['Projectile on level ground', j('time of flight T = ' + f('2V sin α', 'g'), 'range R = ' + f('V² sin 2α', 'g'), 'greatest height H = ' + f('V² sin²α', '2g'), 'path y = x tan α − ' + f('gx²', '2V² cos²α'))],
      ['Equilibrium of a rigid body', j('ΣF = 0 in two perpendicular directions', 'total moment about any point = 0', 'friction F ≤ μR, and F = μR when about to slip')],
      ['Circular motion', j('v = rω', 'ω = ' + f('2π', 'T'), 'acceleration a = ' + f('v²', 'r') + ' = rω² towards the centre', 'force F = ' + f('mv²', 'r') + ' = mrω²')],
      ['Vertical circle (speed u at the lowest point)', j('string of length r, tension T; at angle θ from the downward vertical: v² = u² − 2gr(1 − cos θ)', 'T − mg cos θ = ' + f('mv²', 'r'), 'a string stays taut all the way round if u² ≥ 5gr')],
      ['Conical pendulum', j('T cos θ = mg', 'T sin θ = mrω² with r = l sin θ', 'so T = mlω² and ω² = ' + f('g', 'l cos θ'))]
    ] },
    { h: 'Paper 3 · Hooke’s law, variable force and momentum', r: [
      ['Hooke’s law and elastic energy', j('T = ' + f('λx', 'l'), 'elastic energy = ' + f('λx²', '2l') + ' = ½Tx', '(λ = modulus of elasticity, l = natural length, x = extension)')],
      ['Variable force', j('work done = ∫F dx = change in kinetic energy', 'a = v ' + f('dv', 'dx') + ' = ' + f('dv', 'dt'), '½v² = ∫a dx', 'impulse = ∫F dt')],
      ['Momentum and impulse', j('p = mv', 'impulse I = mv − mu', 'conservation: m₁u₁ + m₂u₂ = m₁v₁ + m₂v₂')],
      ['Restitution and energy lost (direct collision)', j('e = ' + f('v₂ − v₁', 'u₁ − u₂') + ' = speed of separation ÷ speed of approach, 0 ≤ e ≤ 1', 'kinetic energy lost = ½ · ' + f('m₁m₂', 'm₁ + m₂') + ' (1 − e²)(u₁ − u₂)²')],
      ['Bouncing off a smooth wall or floor', j('speed across the wall becomes e × (speed before), direction reversed', 'speed along the wall is unchanged', 'dropped from height h: rebound height = e²h')]
    ] },
    { h: 'Paper 4 · Continuous random variables', r: [
      ['Probability density and distribution functions', j('f(x) ≥ 0 and ∫f(x) dx = 1', 'F(x) = P(X ≤ x) = ∫<sub>−∞</sub><sup>x</sup> f(t) dt', 'f(x) = F′(x)', 'P(a &lt; X &lt; b) = F(b) − F(a)')],
      ['Mean, variance, median and mode', j('E(X) = ∫x f(x) dx', 'E(g(X)) = ∫g(x) f(x) dx', 'Var(X) = E(X²) − [E(X)]²', 'median m: F(m) = ½', 'mode: the x where f(x) is greatest')],
      ['Distribution of a function of X', j('Y = g(X), g increasing: G(y) = P(Y ≤ y) = F(g⁻¹(y))', 'g decreasing: G(y) = 1 − F(g⁻¹(y))', 'then the density of Y is G′(y)')],
      ['Combinations of random variables', j('E(aX + bY) = aE(X) + bE(Y)', 'Var(aX ± bY) = a²Var(X) + b²Var(Y) for independent X, Y', 'independent normal variables combine into a normal variable')]
    ] },
    { h: 'Paper 4 · Inference', r: [
      ['Confidence interval for a mean (σ known)', 'x̄ ± z ' + f('σ', '√n') + ' (z = 1.645 for 90%, 1.960 for 95%, 2.576 for 99%)'],
      ['One-sample t-test and interval (σ unknown)', j('t = ' + f('x̄ − μ₀', 's/√n') + ', ν = n − 1', 's² = ' + f('Σx² − n x̄²', 'n − 1'), 'interval: x̄ ± t<sub>ν</sub> ' + f('s', '√n'))],
      ['Two independent samples (equal variances)', j('t = ' + f('x̄₁ − x̄₂', '√[s<sub>p</sub>²(1/n₁ + 1/n₂)]'), 's<sub>p</sub>² = ' + f('(n₁ − 1)s₁² + (n₂ − 1)s₂²', 'n₁ + n₂ − 2'), 'ν = n₁ + n₂ − 2')],
      ['Paired samples', 'form the differences d, then t = ' + f('d̄', 's<sub>d</sub>/√n') + ' with ν = n − 1'],
      ['Chi-squared goodness of fit', j('χ² = Σ' + f('(O − E)²', 'E'), 'ν = (number of classes after combining) − 1 − (number of parameters estimated)', 'every expected frequency should be at least 5')],
      ['Chi-squared contingency table', j('E = ' + f('row total × column total', 'grand total'), 'ν = (r − 1)(c − 1)')],
      ['Sign test', j('under H₀ the number of positive signs is B(n, ½)', 'large n: use N(' + f('n', '2') + ', ' + f('n', '4') + ') with a continuity correction')],
      ['Wilcoxon signed-rank test', j('rank the |differences|; P = sum of the ranks of the positive differences, Q = sum for the negative ones', 'P + Q = ' + f('n(n + 1)', '2'), 'T = the smaller of P and Q: reject H₀ if T ≤ the critical value', 'large n: mean ' + f('n(n + 1)', '4') + ', variance ' + f('n(n + 1)(2n + 1)', '24'))],
      ['Wilcoxon rank-sum test (sample sizes m ≤ n)', j('W = sum of the ranks of the smaller sample', 'both rank-sums add to ' + f('(m + n)(m + n + 1)', '2'), 'reject H₀ if W ≤ the critical value', 'large samples: mean ' + f('m(m + n + 1)', '2') + ', variance ' + f('mn(m + n + 1)', '12'))]
    ] },
    { h: 'Paper 4 · Probability generating functions', r: [
      ['Probability generating function (PGF)', j('G(t) = E(t<sup>X</sup>) = Σp<sub>r</sub>t<sup>r</sup>', 'G(1) = 1', 'E(X) = G′(1)', 'Var(X) = G″(1) + G′(1) − [G′(1)]²')],
      ['PGFs of standard distributions and sums', j('independent X, Y: G<sub>X+Y</sub>(t) = G<sub>X</sub>(t) G<sub>Y</sub>(t)', 'B(n, p): (q + pt)<sup>n</sup>', 'Poisson(λ): e<sup>λ(t−1)</sup>', 'geometric (first success on trial r): ' + f('pt', '1 − qt') + ', mean ' + f('1', 'p') + ', variance ' + f('q', 'p²'))]
    ] },
    { h: 'Paper 2 · Hyperbolic functions', r: [
      ['Definitions', j('sinh x = ' + f('eˣ − e⁻ˣ', '2'), 'cosh x = ' + f('eˣ + e⁻ˣ', '2'), 'tanh x = ' + f('sinh x', 'cosh x'), 'cosh x + sinh x = eˣ')],
      ['Identities', j('cosh²x − sinh²x = 1', '1 − tanh²x = sech²x', 'sinh 2x = 2 sinh x cosh x', 'cosh 2x = cosh²x + sinh²x = 2cosh²x − 1 = 1 + 2sinh²x')],
      ['Inverse hyperbolic functions (logarithmic forms)', j('arsinh x = ln(x + √(x² + 1))', 'arcosh x = ln(x + √(x² − 1)), x ≥ 1', 'artanh x = ½ ln(' + f('1 + x', '1 − x') + '), |x| &lt; 1')],
      ['Derivatives of hyperbolic and inverse functions', j('(sinh x)′ = cosh x', '(cosh x)′ = sinh x', '(tanh x)′ = sech²x', '(arcsin x)′ = ' + f('1', '√(1 − x²)'), '(arccos x)′ = −' + f('1', '√(1 − x²)'), '(arctan x)′ = ' + f('1', '1 + x²'), '(arsinh x)′ = ' + f('1', '√(x² + 1)'), '(arcosh x)′ = ' + f('1', '√(x² − 1)'), '(artanh x)′ = ' + f('1', '1 − x²'))]
    ] },
    { h: 'Paper 2 · Maclaurin series, matrices and integration', r: [
      ['Maclaurin series', 'f(x) = f(0) + xf′(0) + ' + f('x²', '2!') + 'f″(0) + … + ' + f('x<sup>r</sup>', 'r!') + 'f<sup>(r)</sup>(0) + …'],
      ['Standard series', j('eˣ = 1 + x + ' + f('x²', '2!') + ' + ' + f('x³', '3!') + ' + …', 'sin x = x − ' + f('x³', '3!') + ' + ' + f('x⁵', '5!') + ' − …', 'cos x = 1 − ' + f('x²', '2!') + ' + ' + f('x⁴', '4!') + ' − …', 'ln(1 + x) = x − ' + f('x²', '2') + ' + ' + f('x³', '3') + ' − … (−1 &lt; x ≤ 1)', '(1 + x)<sup>n</sup> = 1 + nx + ' + f('n(n − 1)', '2!') + 'x² + … (|x| &lt; 1)')],
      ['Eigenvalues and eigenvectors', j('eigenvalues: det(A − λI) = 0', 'eigenvectors: (A − λI)<b>v</b> = 0', 'sum of the eigenvalues = trace of A', 'product of the eigenvalues = det A', '2 × 2: λ² − (trace)λ + det = 0')],
      ['Cayley–Hamilton theorem', 'a square matrix satisfies its own characteristic equation: for 2 × 2, A² − (trace A)A + (det A)I = O;&nbsp; use it to find A⁻¹ and powers of A'],
      ['Diagonalisation', j('A = PDP⁻¹ (columns of P are eigenvectors, D has the eigenvalues on its diagonal)', 'Aⁿ = PDⁿP⁻¹')],
      ['Standard integrals', j('∫' + f('dx', '√(a² − x²)') + ' = arcsin(x/a)', '∫' + f('dx', 'a² + x²') + ' = ' + f('1', 'a') + 'arctan(x/a)', '∫' + f('dx', '√(x² + a²)') + ' = arsinh(x/a) = ln(x + √(x² + a²))', '∫' + f('dx', '√(x² − a²)') + ' = arcosh(x/a) = ln(x + √(x² − a²))', '∫' + f('dx', 'a² − x²') + ' = ' + f('1', '2a') + ' ln|' + f('a + x', 'a − x') + '|', '∫√(a² − x²) dx = ½[x√(a² − x²) + a² arcsin(x/a)]')],
      ['Reduction formulae (examples)', j('I<sub>n</sub> = ∫<sub>0</sub><sup>π/2</sup> sin<sup>n</sup>x dx: I<sub>n</sub> = ' + f('n − 1', 'n') + 'I<sub>n−2</sub>', 'I<sub>n</sub> = ∫x<sup>n</sup>e<sup>−x</sup> dx on [0, 1]: I<sub>n</sub> = nI<sub>n−1</sub> − e⁻¹') + BR + 'method: integrate by parts to link I<sub>n</sub> to I<sub>n−1</sub> or I<sub>n−2</sub>, then work down to I₀ or I₁'],
      ['Arc length', j('y = f(x): L = ∫√(1 + (' + f('dy', 'dx') + ')²) dx', 'parametric: L = ∫√((' + f('dx', 'dt') + ')² + (' + f('dy', 'dt') + ')²) dt', 'polar: L = ∫√(r² + (' + f('dr', 'dθ') + ')²) dθ')],
      ['Surface area of revolution', j('about the x-axis: S = 2π∫y√(1 + (' + f('dy', 'dx') + ')²) dx', 'parametric: S = 2π∫y√((' + f('dx', 'dt') + ')² + (' + f('dy', 'dt') + ')²) dt', 'about the y-axis: S = 2π∫x ds')]
    ] },
    { h: 'Paper 2 · Complex numbers and differential equations', r: [
      ['De Moivre’s theorem', j('(cos θ + i sin θ)<sup>n</sup> = cos nθ + i sin nθ', 'e<sup>iθ</sup> = cos θ + i sin θ', 'with z = e<sup>iθ</sup>: z<sup>n</sup> + z<sup>−n</sup> = 2 cos nθ and z<sup>n</sup> − z<sup>−n</sup> = 2i sin nθ')],
      ['nth roots of a complex number', j('z<sup>n</sup> = re<sup>iθ</sup> has roots z = r<sup>1/n</sup> e<sup>i(θ + 2πk)/n</sup>, k = 0, 1, …, n − 1', 'the roots are equally spaced round a circle of radius r<sup>1/n</sup>', 'the n roots of 1 add up to 0 (n &gt; 1)')],
      ['First-order equations: integrating factor', 'y′ + P(x)y = Q(x): integrating factor I = e<sup>∫P dx</sup>;&nbsp; then y·I = ∫Q·I dx'],
      ['Second-order equations: complementary function', 'ay″ + by′ + cy = f(x): auxiliary equation am² + bm + c = 0' + BR + j('different real roots α, β: y = Ae<sup>αx</sup> + Be<sup>βx</sup>', 'repeated root α: y = (A + Bx)e<sup>αx</sup>', 'complex roots p ± qi: y = e<sup>px</sup>(A cos qx + B sin qx)') + BR + 'general solution = complementary function + particular integral'],
      ['Particular integrals (trial forms)', j('f(x) = constant: try λ', 'f(x) = kx + m: try λx + μ', 'f(x) = ke<sup>px</sup>: try λe<sup>px</sup>', 'f(x) = k cos qx or k sin qx: try λ cos qx + μ sin qx') + BR + 'if the trial form is already in the complementary function, multiply it by x']
    ] }
  ], function (h) { var m = /^Paper (\d)/.exec(h); return m ? +m[1] : 0; });

  /* ============ A Level Further Mathematics, Pearson Edexcel IAL (FP1, FP2, FP3) ============ */
  put('alevel_edx/edx_fmaths_yfm01', [
    { h: 'FP1 · Complex numbers', r: [
      ['Complex numbers and conjugates', j('i² = −1', 'z = x + iy', 'z* = x − iy', 'zz* = x² + y² = |z|²', 'z₁ ÷ z₂ = ' + f('z₁z₂*', 'z₂z₂*') + ' (multiply top and bottom by the conjugate)')],
      ['Modulus and argument', j('|z| = √(x² + y²)', 'tan θ = ' + f('y', 'x') + ' (check the quadrant), −π &lt; θ ≤ π', 'z = r(cos θ + i sin θ)')],
      ['Products and quotients in modulus–argument form', j('|z₁z₂| = |z₁||z₂|', 'arg(z₁z₂) = arg z₁ + arg z₂', '|' + f('z₁', 'z₂') + '| = ' + f('|z₁|', '|z₂|'), 'arg(' + f('z₁', 'z₂') + ') = arg z₁ − arg z₂')],
      ['Complex roots of polynomials', j('real coefficients: non-real roots come in conjugate pairs', 'a quadratic with roots z and z*: x² − 2Re(z)x + |z|² = 0')],
      ['Square root of a complex number', 'put (a + bi)² = x + iy: a² − b² = x and 2ab = y;&nbsp; also a² + b² = |x + iy|']
    ] },
    { h: 'FP1 · Roots of quadratic equations and numerical methods', r: [
      ['Sum and product of the roots', 'ax² + bx + c = 0 with roots α and β: α + β = −' + f('b', 'a') + ' and αβ = ' + f('c', 'a')],
      ['Symmetric expressions in α and β', j('α² + β² = (α + β)² − 2αβ', 'α³ + β³ = (α + β)³ − 3αβ(α + β)', f('1', 'α') + ' + ' + f('1', 'β') + ' = ' + f('α + β', 'αβ'), '(α − β)² = (α + β)² − 4αβ')],
      ['Equation with new roots', 'roots p and q: x² − (p + q)x + pq = 0 (find p + q and pq from α + β and αβ)'],
      ['Locating a root', 'if f is continuous and f(a), f(b) have opposite signs, there is a root between a and b (interval bisection halves the interval each time)'],
      ['Linear interpolation', 'root ≈ ' + f('a|f(b)| + b|f(a)|', '|f(a)| + |f(b)|') + ' (similar triangles, with f(a) and f(b) of opposite signs)'],
      ['Newton–Raphson method', 'x<sub>n+1</sub> = x<sub>n</sub> − ' + f('f(x<sub>n</sub>)', 'f′(x<sub>n</sub>)')]
    ] },
    { h: 'FP1 · Coordinate systems', r: [
      ['Parabola y² = 4ax', j('focus (a, 0), directrix x = −a', 'parametric form (at², 2at)', 'for a point P: distance to the focus = distance to the directrix')],
      ['Tangent and normal to the parabola', j('tangent at (at², 2at): ty = x + at²', 'normal: y + tx = 2at + at³', 'gradient of the tangent = ' + f('1', 't'))],
      ['Rectangular hyperbola xy = c²', j('parametric form (ct, ' + f('c', 't') + ')', 'gradient = −' + f('1', 't²'), 'tangent: x + t²y = 2ct', 'normal: t³x − ty = c(t⁴ − 1)')]
    ] },
    { h: 'FP1 · Matrices and transformations', r: [
      ['2 × 2 determinant and inverse', 'A = ' + M(2, 'a', 'b', 'c', 'd') + ':&nbsp; det A = ad − bc;&nbsp; A⁻¹ = ' + f('1', 'ad − bc') + M(2, 'd', '−b', '−c', 'a') + ';&nbsp; (AB)⁻¹ = B⁻¹A⁻¹'],
      ['Matrices of standard transformations', 'reflection in the x-axis ' + M(2, '1', '0', '0', '−1') + ', in the y-axis ' + M(2, '−1', '0', '0', '1') + BR +
        'reflection in y = x ' + M(2, '0', '1', '1', '0') + ', in y = −x ' + M(2, '0', '−1', '−1', '0') + BR +
        'rotation anticlockwise θ about O ' + M(2, 'cos θ', '−sin θ', 'sin θ', 'cos θ') + BR +
        'enlargement, scale factor k, centre O ' + M(2, 'k', '0', '0', 'k') + ';&nbsp; stretch, scale factor k, parallel to the x-axis ' + M(2, 'k', '0', '0', '1')],
      ['Area scale factor and combined transformations', j('area of image = |det M| × area of object', 'A followed by B is the single matrix BA (the first transformation is written on the right)', 'the inverse transformation has matrix M⁻¹')]
    ] },
    { h: 'FP1 · Series and proof by induction', r: [
      ['Standard sums (r = 1 to n)', j('Σr = ½n(n + 1)', 'Σr² = ⅙n(n + 1)(2n + 1)', 'Σr³ = ¼n²(n + 1)²')],
      ['Sum from r = m to n', 'Σ<sub>r=m</sub><sup>n</sup> f(r) = Σ<sub>r=1</sub><sup>n</sup> f(r) − Σ<sub>r=1</sub><sup>m−1</sup> f(r)'],
      ['Proof by induction', j('Basis: show it is true for n = 1', 'Assume it is true for n = k', 'Step: show it is then true for n = k + 1', 'Conclude: true for all positive integers n') + BR +
        j('series: add f(k + 1) and factorise', 'divisibility: f(k + 1) − f(k) is a multiple', 'recurrence: substitute into u<sub>k+1</sub> = g(u<sub>k</sub>)', 'matrix powers: A<sup>k+1</sup> = A<sup>k</sup>A')]
    ] },
    { h: 'FP2 · Inequalities and the method of differences', r: [
      ['Inequalities with fractions and modulus', j(f('f(x)', 'g(x)') + ' &gt; k ⟺ f(x)g(x) &gt; k[g(x)]² (multiplying by the positive [g(x)]²)', '|f(x)| &lt; k ⟺ −k &lt; f(x) &lt; k', '|x − a| &lt; b ⟺ a − b &lt; x &lt; a + b')],
      ['Method of differences', j('if f(r) = g(r) − g(r + 1): Σ<sub>r=1</sub><sup>n</sup> f(r) = g(1) − g(n + 1)', f('1', 'r(r + 1)') + ' = ' + f('1', 'r') + ' − ' + f('1', 'r + 1'), f('1', 'r(r + 2)') + ' = ' + f('1', '2') + '(' + f('1', 'r') + ' − ' + f('1', 'r + 2') + ')')]
    ] },
    { h: 'FP2 · Further complex numbers', r: [
      ['Exponential form', j('e<sup>iθ</sup> = cos θ + i sin θ', 'z = re<sup>iθ</sup>', 'cos θ = ' + f('e<sup>iθ</sup> + e<sup>−iθ</sup>', '2'), 'sin θ = ' + f('e<sup>iθ</sup> − e<sup>−iθ</sup>', '2i'))],
      ['De Moivre and multiple angles', j('(cos θ + i sin θ)<sup>n</sup> = cos nθ + i sin nθ', 'with z = cos θ + i sin θ: z<sup>n</sup> + z<sup>−n</sup> = 2 cos nθ', 'z<sup>n</sup> − z<sup>−n</sup> = 2i sin nθ') + BR + 'cos nθ and sin nθ in powers: expand (cos θ + i sin θ)<sup>n</sup>;&nbsp; powers of cos θ and sin θ in multiple angles: expand (z + z⁻¹)<sup>n</sup> or (z − z⁻¹)<sup>n</sup>'],
      ['nth roots of a complex number', j('z<sup>n</sup> = re<sup>iθ</sup>: z = r<sup>1/n</sup> e<sup>i(θ + 2πk)/n</sup>, k = 0, 1, …, n − 1', 'the roots are equally spaced round a circle of radius r<sup>1/n</sup>')],
      ['Loci in the Argand diagram', j('|z − a| = r: circle, centre a, radius r', '|z − a| = |z − b|: perpendicular bisector of a and b', 'arg(z − a) = θ: half-line from a', 'arg(' + f('z − a', 'z − b') + ') = β: arc of a circle through a and b')],
      ['The circle |z − a| = k|z − b| (k ≠ 1)', 'centre ' + f('a − k²b', '1 − k²') + ', radius ' + f('k|a − b|', '|1 − k²|')],
      ['Transformations of the complex plane', 'to find the image of a locus under w = f(z): write z in terms of w, then substitute into the equation of the locus (for w = z², |w| = |z|² and arg w = 2 arg z)']
    ] },
    { h: 'FP2 · Differential equations', r: [
      ['First-order: separable and integrating factor', j('separable: ∫' + f('1', 'g(y)') + ' dy = ∫f(x) dx', 'y′ + P(x)y = Q(x): integrating factor I = e<sup>∫P dx</sup>, then y·I = ∫Q·I dx')],
      ['Second-order: complementary function', 'ay″ + by′ + cy = f(x): auxiliary equation am² + bm + c = 0' + BR + j('different real roots α, β: y = Ae<sup>αx</sup> + Be<sup>βx</sup>', 'repeated root α: y = (A + Bx)e<sup>αx</sup>', 'imaginary roots ±qi: y = A cos qx + B sin qx', 'complex roots p ± qi: y = e<sup>px</sup>(A cos qx + B sin qx)') + BR + 'general solution = complementary function + particular integral'],
      ['Second-order: particular integrals', j('f(x) = k: try λ', 'f(x) = kx + m: try λx + μ', 'f(x) = ke<sup>px</sup>: try λe<sup>px</sup>', 'f(x) = k cos qx or k sin qx: try λ cos qx + μ sin qx') + BR + 'if the trial form is part of the complementary function, multiply it by x (by x² for a repeated root)']
    ] },
    { h: 'FP2 · Maclaurin, Taylor and polar coordinates', r: [
      ['Maclaurin series', 'f(x) = f(0) + xf′(0) + ' + f('x²', '2!') + 'f″(0) + ' + f('x³', '3!') + 'f‴(0) + …'],
      ['Taylor series about x = a', 'f(x) = f(a) + (x − a)f′(a) + ' + f('(x − a)²', '2!') + 'f″(a) + ' + f('(x − a)³', '3!') + 'f‴(a) + …'],
      ['Standard series', j('eˣ = 1 + x + ' + f('x²', '2!') + ' + ' + f('x³', '3!') + ' + …', 'sin x = x − ' + f('x³', '3!') + ' + ' + f('x⁵', '5!') + ' − …', 'cos x = 1 − ' + f('x²', '2!') + ' + ' + f('x⁴', '4!') + ' − …', 'ln(1 + x) = x − ' + f('x²', '2') + ' + ' + f('x³', '3') + ' − … (−1 &lt; x ≤ 1)', '(1 + x)<sup>n</sup> = 1 + nx + ' + f('n(n − 1)', '2!') + 'x² + … (|x| &lt; 1)')],
      ['Polar and Cartesian coordinates', j('x = r cos θ', 'y = r sin θ', 'r² = x² + y²', 'tan θ = ' + f('y', 'x'))],
      ['Area enclosed by a polar curve', 'A = ½∫<sub>α</sub><sup>β</sup> r² dθ'],
      ['Tangents and standard polar curves', j('tangent parallel to the initial line where ' + f('d', 'dθ') + '(r sin θ) = 0', 'tangent perpendicular to the initial line where ' + f('d', 'dθ') + '(r cos θ) = 0', 'r = 2a cos θ is the circle (x − a)² + y² = a²', 'r = 2a sin θ is the circle x² + (y − a)² = a²')]
    ] },
    { h: 'FP3 · Hyperbolic functions', r: [
      ['Definitions', j('sinh x = ' + f('eˣ − e⁻ˣ', '2'), 'cosh x = ' + f('eˣ + e⁻ˣ', '2'), 'tanh x = ' + f('sinh x', 'cosh x'), 'sech x = ' + f('1', 'cosh x'), 'cosech x = ' + f('1', 'sinh x'), 'coth x = ' + f('1', 'tanh x'))],
      ['Identities', j('cosh²x − sinh²x = 1', '1 − tanh²x = sech²x', 'sinh 2x = 2 sinh x cosh x', 'cosh 2x = cosh²x + sinh²x = 2cosh²x − 1 = 1 + 2sinh²x', 'cosh x + sinh x = eˣ', 'cosh x − sinh x = e⁻ˣ')],
      ['Inverse hyperbolic functions (logarithmic forms)', j('arsinh x = ln(x + √(x² + 1))', 'arcosh x = ln(x + √(x² − 1)), x ≥ 1', 'artanh x = ½ ln(' + f('1 + x', '1 − x') + '), |x| &lt; 1')]
    ] },
    { h: 'FP3 · Further coordinate systems', r: [
      ['Ellipse x²/a² + y²/b² = 1', j('parametric form (a cos t, b sin t)', 'b² = a²(1 − e²), 0 &lt; e &lt; 1', 'foci (±ae, 0), directrices x = ±' + f('a', 'e'), 'PS + PS′ = 2a')],
      ['Hyperbola x²/a² − y²/b² = 1', j('parametric form (a sec t, b tan t) or (a cosh t, b sinh t)', 'b² = a²(e² − 1), e &gt; 1', 'foci (±ae, 0), directrices x = ±' + f('a', 'e'), 'asymptotes y = ±' + f('b', 'a') + 'x', '|PS − PS′| = 2a')],
      ['Tangent and normal to the ellipse', j('tangent at (a cos t, b sin t): ' + f('x cos t', 'a') + ' + ' + f('y sin t', 'b') + ' = 1', 'normal: ' + f('ax', 'cos t') + ' − ' + f('by', 'sin t') + ' = a² − b²')],
      ['Tangent and normal to the hyperbola', j('at (a cosh t, b sinh t): tangent bx cosh t − ay sinh t = ab', 'normal ax sinh t + by cosh t = (a² + b²) sinh t cosh t', 'at (a sec t, b tan t): tangent ' + f('x sec t', 'a') + ' − ' + f('y tan t', 'b') + ' = 1')],
      ['Line y = mx + c touching an ellipse or hyperbola', j('ellipse: c² = a²m² + b²', 'hyperbola: c² = a²m² − b²')]
    ] },
    { h: 'FP3 · Differentiation and integration', r: [
      ['Derivatives of inverse trigonometric functions', j('(arcsin x)′ = ' + f('1', '√(1 − x²)'), '(arccos x)′ = −' + f('1', '√(1 − x²)'), '(arctan x)′ = ' + f('1', '1 + x²'))],
      ['Derivatives of hyperbolic and inverse hyperbolic functions', j('(sinh x)′ = cosh x', '(cosh x)′ = sinh x', '(tanh x)′ = sech²x', '(arsinh x)′ = ' + f('1', '√(x² + 1)'), '(arcosh x)′ = ' + f('1', '√(x² − 1)'), '(artanh x)′ = ' + f('1', '1 − x²'))],
      ['Integrals of hyperbolic functions', j('∫sinh x dx = cosh x + c', '∫cosh x dx = sinh x + c', '∫sech²x dx = tanh x + c', '∫tanh x dx = ln(cosh x) + c', 'sinh²x = ½(cosh 2x − 1)', 'cosh²x = ½(cosh 2x + 1)')],
      ['Standard integrals giving inverse functions', j('∫' + f('dx', '√(a² − x²)') + ' = arcsin(x/a) + c', '∫' + f('dx', 'a² + x²') + ' = ' + f('1', 'a') + 'arctan(x/a) + c', '∫' + f('dx', '√(x² + a²)') + ' = arsinh(x/a) + c', '∫' + f('dx', '√(x² − a²)') + ' = arcosh(x/a) + c', '∫' + f('dx', 'a² − x²') + ' = ' + f('1', '2a') + ' ln|' + f('a + x', 'a − x') + '| + c')],
      ['Substitutions that work', j('√(a² − x²): x = a sin θ', 'a² + x²: x = a tan θ', '√(x² + a²): x = a sinh u', '√(x² − a²): x = a cosh u') + BR + 'for a quadratic under the root, complete the square first'],
      ['Integrating inverse functions by parts (dv = 1 dx)', j('∫arctan x dx = x arctan x − ½ ln(1 + x²) + c', '∫arcsin x dx = x arcsin x + √(1 − x²) + c', '∫arsinh x dx = x arsinh x − √(x² + 1) + c')],
      ['Reduction formulae (examples)', j('I<sub>n</sub> = ∫<sub>0</sub><sup>π/2</sup> sin<sup>n</sup>x dx: I<sub>n</sub> = ' + f('n − 1', 'n') + 'I<sub>n−2</sub>', 'I<sub>n</sub> = ∫x<sup>n</sup>e<sup>x</sup> dx: I<sub>n</sub> = x<sup>n</sup>e<sup>x</sup> − nI<sub>n−1</sub>') + BR + 'method: integrate by parts to link I<sub>n</sub> to an earlier member, then work down to I₀ or I₁'],
      ['Arc length', j('y = f(x): L = ∫√(1 + (' + f('dy', 'dx') + ')²) dx', 'parametric: L = ∫√((' + f('dx', 'dt') + ')² + (' + f('dy', 'dt') + ')²) dt')],
      ['Area of a surface of revolution', j('about the x-axis: S = 2π∫y√(1 + (' + f('dy', 'dx') + ')²) dx', 'parametric: S = 2π∫y√((' + f('dx', 'dt') + ')² + (' + f('dy', 'dt') + ')²) dt')]
    ] },
    { h: 'FP3 · Vectors', r: [
      ['Vector product and areas', j('<b>a</b> × <b>b</b> = (a₂b₃ − a₃b₂, a₃b₁ − a₁b₃, a₁b₂ − a₂b₁)', '|<b>a</b> × <b>b</b>| = |<b>a</b>||<b>b</b>| sin θ', 'triangle = ½|<b>a</b> × <b>b</b>|', 'parallelogram = |<b>a</b> × <b>b</b>|')],
      ['Scalar triple product and volumes', j('<b>a</b>·(<b>b</b> × <b>c</b>)', 'parallelepiped = |<b>a</b>·(<b>b</b> × <b>c</b>)|', 'tetrahedron = ⅙|<b>a</b>·(<b>b</b> × <b>c</b>)|')],
      ['Equation of a line in 3D', j('<b>r</b> = <b>a</b> + λ<b>b</b>', f('x − a₁', 'b₁') + ' = ' + f('y − a₂', 'b₂') + ' = ' + f('z − a₃', 'b₃'))],
      ['Equation of a plane', j('<b>r</b>·<b>n</b> = <b>a</b>·<b>n</b>', 'ax + by + cz = d, normal (a, b, c)', '<b>r</b> = <b>a</b> + λ<b>b</b> + μ<b>c</b>, normal <b>b</b> × <b>c</b>')],
      ['Angles between lines and planes', j('two lines: cos θ = ' + f('|<b>b₁</b>·<b>b₂</b>|', '|<b>b₁</b>||<b>b₂</b>|'), 'line and plane: sin θ = ' + f('|<b>b</b>·<b>n</b>|', '|<b>b</b>||<b>n</b>|'), 'two planes: cos φ = ' + f('|<b>n₁</b>·<b>n₂</b>|', '|<b>n₁</b>||<b>n₂</b>|'))],
      ['Shortest distances', j('point to plane ax + by + cz = d: ' + f('|ax₁ + by₁ + cz₁ − d|', '√(a² + b² + c²)'), 'point P to the line <b>r</b> = <b>a</b> + λ<b>b</b>: ' + f('|(<b>p</b> − <b>a</b>) × <b>b</b>|', '|<b>b</b>|'), 'skew lines: ' + f('|(<b>a₂</b> − <b>a₁</b>)·(<b>b₁</b> × <b>b₂</b>)|', '|<b>b₁</b> × <b>b₂</b>|'))]
    ] },
    { h: 'FP3 · Further matrix algebra', r: [
      ['3 × 3 determinant, transpose and inverse', 'for ' + M(3, 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i') + ': det = a(ei − fh) − b(di − fg) + c(dh − eg)' + BR + j('(AB)ᵀ = BᵀAᵀ', 'A⁻¹ = ' + f('1', 'det A') + ' × (transpose of the matrix of cofactors)', 'a symmetric matrix has Aᵀ = A')],
      ['Eigenvalues and eigenvectors', j('eigenvalues: det(M − λI) = 0', 'eigenvectors: (M − λI)<b>v</b> = 0', 'normalised eigenvector: ' + f('<b>v</b>', '|<b>v</b>|'), 'sum of the eigenvalues = trace of M, product = det M')],
      ['Diagonalising a symmetric matrix', j('P has the normalised eigenvectors as columns and is orthogonal: PᵀP = I', 'PᵀMP = D, the diagonal matrix of eigenvalues', 'M = PDPᵀ and Mⁿ = PDⁿPᵀ')]
    ] }
  ]);
})();
