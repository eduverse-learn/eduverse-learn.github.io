/* EduVerse — extra formula sheets for the sciences, geography, environmental and marine science and psychology.
   Adds to window.EV_FORMULAS (see data/formulas.js for the shape):
     window.EV_FORMULAS[<subject ref>] = [ { h: "Group heading", r: [ ["What it is", "formula (html)"], … ] }, … ]
   Where a sheet already exists (O Level Physics and Chemistry, A Level Chemistry) nothing is removed: new rows are added
   to the group with the same heading and new groups are put after the old ones.
   Original EduVerse sheets. In the exam, use the official formula list or data booklet you are given. */
(function () {
  var N = window.EVN, f = N.f, F = window.EV_FORMULAS = window.EV_FORMULAS || {};
  var ABOUT = { h: 'About this sheet', r: [['Source', 'EduVerse-written revision sheet built from the EduVerse notes. In the exam, use the official formula list or data booklet you are given.']] };

  /* copy a list of groups, dropping any third item ("C" = Cambridge only, "E" = Edexcel only) and keeping rows for this board */
  function pick(groups, board) {
    return groups.map(function (g) {
      return { h: g.h, r: g.r.filter(function (r) { return !r[2] || !board || r[2] === board; }).map(function (r) { return [r[0], r[1]]; }) };
    }).filter(function (g) { return g.r.length; });
  }
  /* put the About group first, keep every old row, add new rows to groups with the same heading, add new groups at the end */
  function extend(ref, groups) {
    var old = (F[ref] || []).filter(function (g) { return g.h !== ABOUT.h; });
    var out = old.map(function (g) { return { h: g.h, r: g.r.slice() }; });
    groups.forEach(function (g) {
      var hit = null;
      out.forEach(function (o) { if (o.h === g.h) hit = o; });
      if (!hit) { out.push({ h: g.h, r: g.r.slice() }); return; }
      g.r.forEach(function (r) {
        var dup = hit.r.some(function (x) { return x[0].toLowerCase() === r[0].toLowerCase(); });
        if (!dup) hit.r.push(r);
      });
    });
    F[ref] = [{ h: ABOUT.h, r: ABOUT.r.slice() }].concat(out);
  }
  function fresh(ref, groups) { F[ref] = [{ h: ABOUT.h, r: ABOUT.r.slice() }].concat(groups); }

  /* =====================================================================
     O LEVEL PHYSICS 5054 / 0625  (extends the existing sheet)
     ===================================================================== */
  extend('olevel/phys5054', [
    { h: 'Measurement and units', r: [
      ['Prefixes', 'n = 10<sup>−9</sup>;&nbsp; µ = 10<sup>−6</sup>;&nbsp; m = 10<sup>−3</sup>;&nbsp; c = 10<sup>−2</sup>;&nbsp; k = 10<sup>3</sup>;&nbsp; M = 10<sup>6</sup>;&nbsp; G = 10<sup>9</sup>'],
      ['Area and volume units', '1 m<sup>2</sup> = 10 000 cm<sup>2</sup>;&nbsp; 1 m<sup>3</sup> = 10<sup>6</sup> cm<sup>3</sup>;&nbsp; 1 g/cm<sup>3</sup> = 1000 kg/m<sup>3</sup>'],
      ['Speed units', '1 m/s = 3.6 km/h'],
      ['Average of timed swings', 'T = ' + f('total time', 'number of swings') + ' (time 20 swings, then divide)'],
      ['Zero error', 'true reading = reading shown − zero error'],
      ['Kelvin temperature', 'T (K) = θ (°C) + 273']
    ] },
    { h: 'Motion and forces', r: [
      ['Average speed', 'average speed = ' + f('total distance', 'total time')],
      ['Equations of constant acceleration', 'v = u + at;&nbsp; s = ut + ½at²;&nbsp; v² = u² + 2as;&nbsp; s = ½(u + v)t&nbsp; (u start, v end velocity)'],
      ['Reading motion graphs', 'distance–time: gradient = speed;&nbsp; speed–time: gradient = acceleration, area = distance travelled'],
      ['Gravitational field strength', 'g = ' + f('W', 'm') + ';&nbsp; about 9.8 N/kg near Earth (10 N/kg if the question says so)'],
      ['Conservation of momentum', 'm₁u₁ + m₂u₂ = m₁v₁ + m₂v₂&nbsp; (give opposite directions opposite signs)'],
      ['Impulse', 'FΔt = Δ(mv) = Δp;&nbsp; F = ' + f('Δp', 'Δt')],
      ['Resultant of two right-angled forces', 'R = √(F₁² + F₂²);&nbsp; components: F<sub>x</sub> = F cos θ,&nbsp; F<sub>y</sub> = F sin θ'],
      ['Principle of moments', 'sum of clockwise moments = sum of anticlockwise moments (same pivot, in equilibrium)'],
      ['Hydraulic system', 'p = ' + f('F₁', 'A₁') + ' = ' + f('F₂', 'A₂')],
      ['Energy stored in a spring', 'E = ½Fx = ½kx² (area under the force–extension graph)']
    ] },
    { h: 'Energy', r: [
      ['Work done and energy transferred', 'W = Fd = energy transferred (J)'],
      ['Power of a moving vehicle', 'P = Fv'],
      ['Falling without losses', 'mgΔh = ½mv²'],
      ['Electrical energy in kW h', 'energy (kW h) = power (kW) × time (h);&nbsp; cost = kW h × price of one kW h;&nbsp; 1 kW h = 3.6 MJ']
    ] },
    { h: 'Thermal physics', r: [
      ['Specific heat capacity', 'c = ' + f('ΔE', 'mΔθ') + ';&nbsp; E = mcΔθ&nbsp; (J, kg, °C; water about 4200 J/kg °C)'],
      ['Electric heater method', 'VIt = mcΔθ (if no energy is lost)'],
      ['Specific latent heat', 'E = ml;&nbsp; l = ' + f('E', 'm') + '&nbsp; (water: fusion about 334 kJ/kg, vaporisation about 2260 kJ/kg)'],
      ['Boyle\'s law (constant temperature)', 'p₁V₁ = p₂V₂'],
      ['Pressure law (constant volume)', f('p₁', 'T₁') + ' = ' + f('p₂', 'T₂') + '&nbsp; (T in kelvin)'],
      ['Charles\'s law (constant pressure)', f('V₁', 'T₁') + ' = ' + f('V₂', 'T₂') + '&nbsp; (T in kelvin)']
    ] },
    { h: 'Waves', r: [
      ['Frequency and period', 'f = ' + f('1', 'T') + ';&nbsp; v = fλ'],
      ['Echoes and sonar', 'distance to the reflector = ' + f('v × t', '2') + '&nbsp; (t = time there and back)'],
      ['Law of reflection', 'angle of incidence i = angle of reflection r&nbsp; (measured from the normal)'],
      ['Lens or mirror magnification', 'magnification = ' + f('image height', 'object height')],
      ['Wave speeds to remember', 'light in a vacuum 3.0 × 10⁸ m/s;&nbsp; sound in air about 330 m/s']
    ] },
    { h: 'Electricity', r: [
      ['Parallel resistors', f('1', 'R') + ' = ' + f('1', 'R₁') + ' + ' + f('1', 'R₂') + ';&nbsp; two resistors: R = ' + f('R₁R₂', 'R₁ + R₂')],
      ['Series and parallel rules', 'series: same I, V = V₁ + V₂;&nbsp; parallel: same V, I = I₁ + I₂'],
      ['Potential divider', f('V₁', 'V₂') + ' = ' + f('R₁', 'R₂') + ';&nbsp; V<sub>out</sub> = V<sub>in</sub> × ' + f('R₂', 'R₁ + R₂')],
      ['Energy and charge', 'E = QV;&nbsp; V = ' + f('E', 'Q')],
      ['Power forms', 'P = IV = I²R = ' + f('V²', 'R')],
      ['Choosing a fuse', 'I = ' + f('P', 'V') + ';&nbsp; choose the standard fuse just above this current'],
      ['Resistance of a wire', 'R ∝ length;&nbsp; R ∝ ' + f('1', 'cross-sectional area') + '&nbsp; (same material)'],
      ['Motor effect', 'F = BIL&nbsp; (current at right angles to the field)']
    ] },
    { h: 'Atomic and nuclear physics', r: [
      ['Particles in an atom', 'protons = proton number Z;&nbsp; neutrons = A − Z;&nbsp; electrons = Z (neutral atom)'],
      ['Alpha decay', 'nucleon number A falls by 4, proton number Z falls by 2'],
      ['Beta decay', 'A unchanged, Z rises by 1'],
      ['Gamma emission', 'A and Z unchanged'],
      ['Half-life', 'number of half-lives n = ' + f('time', 't<sub>½</sub>') + ';&nbsp; fraction left = (½)<sup>n</sup>'],
      ['Corrected count rate', 'corrected count rate = measured count rate − background count rate']
    ] },
    { h: 'Space (IGCSE)', r: [
      ['Orbital speed', 'v = ' + f('2πr', 'T') + '&nbsp; (r in m, T in s)'],
      ['Expanding Universe', 'H₀ = ' + f('v', 'd') + ';&nbsp; age of the Universe ≈ ' + f('1', 'H₀')]
    ] }
  ]);

  /* =====================================================================
     O LEVEL CHEMISTRY 5070 / 0620  (extends the existing sheet)
     ===================================================================== */
  extend('olevel/chem5070', [
    { h: 'Atoms and moles', r: [
      ['Particles in an atom', 'protons = proton number;&nbsp; neutrons = nucleon number − proton number;&nbsp; electrons = protons (neutral atom)'],
      ['Relative atomic mass from isotopes', 'A<sub>r</sub> = ' + f('Σ(% × mass number)', '100')],
      ['Relative formula mass', 'M<sub>r</sub> = sum of the A<sub>r</sub> of every atom in the formula'],
      ['Number of particles', 'particles = n × 6.02 × 10²³'],
      ['Concentration units', 'g/dm³ = mol/dm³ × M<sub>r</sub>;&nbsp; mol/dm³ = ' + f('g/dm³', 'M<sub>r</sub>') + ';&nbsp; dm³ = cm³ ÷ 1000'],
      ['Gas volume in cm³', 'volume (cm³) = n × 24 000 (r.t.p.)'],
      ['Gas volume ratio', 'gases measured under the same conditions react in the same ratio as the numbers in the equation'],
      ['Empirical formula', 'divide each mass (or %) by A<sub>r</sub>, divide all by the smallest, multiply to whole numbers'],
      ['Molecular formula', 'multiplier = ' + f('M<sub>r</sub>', 'empirical formula mass') + ' (a whole number)'],
      ['Percentage purity', f('mass of pure substance', 'mass of sample') + ' × 100'],
      ['Dilution', 'c₁V₁ = c₂V₂'],
      ['Titration', f('c<sub>A</sub>V<sub>A</sub>', 'a') + ' = ' + f('c<sub>B</sub>V<sub>B</sub>', 'b') + ' for aA + bB;&nbsp; titre = final reading − initial reading'],
      ['Water of crystallisation', 'x = ' + f('moles of water', 'moles of anhydrous salt') + ' in salt·xH₂O'],
      ['Limiting reactant', 'divide each amount in moles by its number in the equation: the smallest answer is the limiting reactant']
    ] },
    { h: 'Energy and rates', r: [
      ['Molar enthalpy change', 'ΔH = −' + f('q', 'n') + '&nbsp; (q = mcΔT in kJ; negative if the temperature rises)'],
      ['Using q = mcΔT in a solution', 'm = mass of liquid heated (1 cm³ water = 1 g), c = 4.18 J/g °C'],
      ['Sign of ΔH', 'exothermic: ΔH negative (temperature rises);&nbsp; endothermic: ΔH positive (temperature falls)'],
      ['Average rate', 'rate = ' + f('change in amount (or volume, or mass)', 'time taken') + '&nbsp; (e.g. cm³/s)'],
      ['Rate at one moment', 'rate = gradient of the tangent to the curve at that time'],
      ['Rate from a timed reaction', 'rate ∝ ' + f('1', 'time')]
    ] },
    { h: 'Electrolysis and redox', r: [
      ['Charge', 'Q = It (coulombs = amperes × seconds)'],
      ['Moles of electrons', 'n(e⁻) = ' + f('Q', '96 500') + '&nbsp; (e.g. Cu²⁺ needs 2 e⁻ per atom)'],
      ['Oxidation numbers', 'add up to 0 in a compound and to the charge in an ion;&nbsp; uncombined element = 0'],
      ['Half-equations', 'balance atoms, then charges;&nbsp; electrons on the left (gain) at the cathode, on the right (loss) at the anode']
    ] },
    { h: 'Organic chemistry', r: [
      ['General formulae', 'alkanes C<sub>n</sub>H<sub>2n+2</sub>;&nbsp; alkenes C<sub>n</sub>H<sub>2n</sub>;&nbsp; alcohols C<sub>n</sub>H<sub>2n+1</sub>OH;&nbsp; carboxylic acids C<sub>n</sub>H<sub>2n+1</sub>COOH'],
      ['Homologous series', 'neighbours differ by CH₂ (14 in M<sub>r</sub>)']
    ] }
  ]);

  /* =====================================================================
     A LEVEL CHEMISTRY: Cambridge 9701 and Edexcel IAL
     third item in a row: "C" = Cambridge only, "E" = Edexcel only
     ===================================================================== */
  var chemExtra = [
    { h: 'Atomic structure and spectra', r: [
      ['A<sub>r</sub> from a mass spectrum', 'A<sub>r</sub> = ' + f('Σ(isotopic mass × abundance)', 'Σ abundance')],
      ['Carbon atoms from the M+1 peak', 'n(C) = ' + f('100 × [M+1]', '1.1 × [M]') + '&nbsp; (use peak heights, not m/e values)'],
      ['Colour and d–d splitting', 'ΔE = hf = ' + f('hc', 'λ') + ';&nbsp; h = 6.63 × 10⁻³⁴ J s,&nbsp; c = 3.00 × 10⁸ m s⁻¹', 'C'],
      ['Proton NMR splitting', 'n equivalent H on the neighbouring carbon give n + 1 peaks;&nbsp; peak areas are in the ratio of the H atoms in each environment']
    ] },
    { h: 'Amount of substance', r: [
      ['Concentration units', 'c (mol dm⁻³) = ' + f('concentration in g dm⁻³', 'M') + ';&nbsp; volume in dm³ = cm³ ÷ 1000'],
      ['Gas volumes', 'r.t.p.: 24.0 dm³ per mole (24 000 cm³);&nbsp; s.t.p. (273 K, 101 kPa): 22.4 dm³ per mole'],
      ['Ideal gas equation: units', 'pV = nRT with p in Pa, V in m³ (1 dm³ = 10⁻³ m³), T in K, R = 8.31 J K⁻¹ mol⁻¹'],
      ['M<sub>r</sub> from gas data', 'M<sub>r</sub> = ' + f('mRT', 'pV') + '&nbsp; (m in g)'],
      ['Empirical formula', 'divide each mass (or %) by A<sub>r</sub>, divide all by the smallest, multiply to whole numbers'],
      ['Molecular formula', 'multiplier = ' + f('M<sub>r</sub>', 'empirical formula mass')],
      ['Titration', 'n = ' + f('c × V (cm³)', '1000') + ';&nbsp; ' + f('c<sub>A</sub>V<sub>A</sub>', 'a') + ' = ' + f('c<sub>B</sub>V<sub>B</sub>', 'b') + ' for aA + bB'],
      ['Dilution', 'c₁V₁ = c₂V₂'],
      ['Percentage purity', f('mass of pure substance', 'mass of sample') + ' × 100'],
      ['Water of crystallisation', 'x = ' + f('moles of H₂O', 'moles of anhydrous salt') + ' in salt·xH₂O'],
      ['Limiting reagent', 'divide each amount in moles by its coefficient: the smallest answer is the limiting reagent']
    ] },
    { h: 'Energetics', r: [
      ['Calorimetry: units and sign', 'q in J, then ΔH = −' + f('q ÷ 1000', 'n') + ' in kJ mol⁻¹;&nbsp; temperature rise ⇒ ΔH negative'],
      ['Hess\'s law cycle', 'ΔH is the same by any route: ΔH₁ = ΔH₂ + ΔH₃;&nbsp; reverse an arrow ⇒ change the sign'],
      ['From combustion data', 'ΔH = ΣΔH<sub>c</sub>(reactants) − ΣΔH<sub>c</sub>(products)'],
      ['Born–Haber cycle', 'ΔH<sub>f</sub> = ΔH<sub>at</sub>(M) + ΣIE + ΔH<sub>at</sub>(X) + ΣEA + LE&nbsp; (LE is negative; for X₂ use ½ bond energy for ΔH<sub>at</sub>)'],
      ['Enthalpy change of solution', 'ΔH<sub>sol</sub> = −LE + ΣΔH<sub>hyd</sub>(ions)&nbsp; (LE negative, so −LE is positive)'],
      ['Temperature when ΔG = 0', 'T = ' + f('ΔH', 'ΔS') + '&nbsp; (ΔH in J mol⁻¹; gives the changeover temperature)'],
      ['Feasibility (Cambridge)', 'feasible if ΔG &lt; 0', 'C'],
      ['Total entropy (Edexcel)', 'ΔS<sub>surr</sub> = −' + f('ΔH', 'T') + ';&nbsp; ΔS<sub>total</sub> = ΔS<sub>system</sub> + ΔS<sub>surr</sub>;&nbsp; feasible if ΔS<sub>total</sub> &gt; 0;&nbsp; ΔG = −TΔS<sub>total</sub>', 'E']
    ] },
    { h: 'Kinetics', r: [
      ['Order from initial rates', 'change one concentration only: rate unchanged ⇒ order 0;&nbsp; rate × 2 when [ ] × 2 ⇒ order 1;&nbsp; rate × 4 ⇒ order 2'],
      ['Units of k', 'order 0: mol dm⁻³ s⁻¹;&nbsp; 1: s⁻¹;&nbsp; 2: dm³ mol⁻¹ s⁻¹;&nbsp; 3: dm⁶ mol⁻² s⁻¹&nbsp; (units of rate ÷ units of concentrations)'],
      ['Rate from a graph', 'rate = gradient of the tangent on a concentration–time graph;&nbsp; initial rate = gradient at t = 0'],
      ['Rate constant from half-life', 'k = ' + f('0.693', 't<sub>½</sub>') + '&nbsp; (first order: successive half-lives are equal)'],
      ['Rate-determining step', 'the rate equation contains the species in the slowest step and in any step before it'],
      ['Arrhenius with logs (Cambridge)', 'lg k = −' + f('Eₐ', '2.303RT') + ' + lg A;&nbsp; gradient of lg k against 1/T = −' + f('Eₐ', '2.303R'), 'C'],
      ['Activation energy from a graph (Edexcel)', 'gradient of ln k against 1/T = −' + f('Eₐ', 'R') + ';&nbsp; Eₐ = −gradient × R&nbsp; (T in K)', 'E']
    ] },
    { h: 'Equilibria: Kc and Kp', r: [
      ['K<sub>c</sub> expression', 'aA + bB ⇌ cC + dD:&nbsp; K<sub>c</sub> = ' + f('[C]<sup>c</sup>[D]<sup>d</sup>', '[A]<sup>a</sup>[B]<sup>b</sup>') + '&nbsp; (equilibrium concentrations; leave out solids)'],
      ['Units of K<sub>c</sub>', 'put the units into the expression and cancel: N₂ + 3H₂ ⇌ 2NH₃ gives dm⁶ mol⁻²'],
      ['Equilibrium amounts', 'amount at equilibrium = initial amount − amount reacted (use the mole ratio);&nbsp; concentration = moles ÷ volume'],
      ['K<sub>p</sub> expression', 'K<sub>p</sub> = ' + f('p(C)<sup>c</sup> p(D)<sup>d</sup>', 'p(A)<sup>a</sup> p(B)<sup>b</sup>') + '&nbsp; (gases only; units from the pressures)'],
      ['Partial pressure', 'p(A) = x(A) × P<sub>total</sub>;&nbsp; x(A) = ' + f('moles of A', 'total moles of gas') + ';&nbsp; Σx = 1,&nbsp; Σp = P<sub>total</sub>'],
      ['What changes K', 'only temperature: exothermic ⇒ K falls as T rises, endothermic ⇒ K rises;&nbsp; catalyst, concentration and pressure do not change K'],
      ['Solubility product', 'K<sub>sp</sub> = product of [ion]<sup>power</sup> in a saturated solution: AgCl: [Ag⁺][Cl⁻];&nbsp; Ca(OH)₂: [Ca²⁺][OH⁻]²;&nbsp; a precipitate forms if the ionic product (mixed concentrations) is greater than K<sub>sp</sub>', 'C'],
      ['Solubility from K<sub>sp</sub>', 'AB: s = √K<sub>sp</sub>;&nbsp; AB₂ or A₂B: s = ∛(K<sub>sp</sub> ÷ 4)', 'C'],
      ['Partition coefficient', 'K<sub>partition</sub> = ' + f('[X] in solvent 1', '[X] in solvent 2') + '&nbsp; (same form of X in both, same temperature)', 'C']
    ] },
    { h: 'Acids, bases and buffers', r: [
      ['pH and [H⁺]', 'pH = −lg[H⁺];&nbsp; [H⁺] = 10<sup>−pH</sup> mol dm⁻³'],
      ['Strong acids and bases', 'strong monobasic acid: [H⁺] = c;&nbsp; strong base with one OH⁻: [OH⁻] = c and [H⁺] = ' + f('K<sub>w</sub>', '[OH⁻]')],
      ['pOH', 'pOH = −lg[OH⁻];&nbsp; pH + pOH = 14.0 at 298 K'],
      ['pH of a weak acid', '[H⁺] = √(K<sub>a</sub> × c);&nbsp; pH = ½(pK<sub>a</sub> − lg c)&nbsp; (assumes [H⁺] = [A⁻] and [HA] ≈ c)'],
      ['Buffer made by adding alkali', 'moles A⁻ = moles OH⁻ added;&nbsp; moles HA = initial moles HA − moles OH⁻;&nbsp; volume cancels, so moles can be used in the ratio'],
      ['Buffer: [H⁺] form (Edexcel)', '[H⁺] = K<sub>a</sub> × ' + f('[HA]', '[A⁻]'), 'E'],
      ['Titration curve points', 'half-equivalence: [HA] = [A⁻], pH = pK<sub>a</sub>;&nbsp; equivalence: strong–strong pH 7, weak acid–strong base pH &gt; 7, strong acid–weak base pH &lt; 7']
    ] },
    { h: 'Electrochemistry', r: [
      ['Feasibility from E°', 'E°<sub>cell</sub> &gt; 0 ⇒ feasible (it may still be slow);&nbsp; do not multiply E° by the number of electrons'],
      ['Nernst equation', 'E = E° + ' + f('0.059', 'z') + ' lg ' + f('[oxidised]', '[reduced]') + '&nbsp; (298 K, z = electrons transferred)', 'C'],
      ['Energy from E°', 'ΔG° = −nFE°<sub>cell</sub>&nbsp; (F = 96 500 C mol⁻¹, ΔG° in J mol⁻¹)', 'C'],
      ['E° and K (Edexcel)', 'nFE°<sub>cell</sub> = RT ln K;&nbsp; at 298 K: E°<sub>cell</sub> = ' + f('0.0592', 'n') + ' lg K', 'E'],
      ['Moles of electrons', 'n(e⁻) = ' + f('Q', 'F') + ' = ' + f('It', '96 500')],
      ['Product of electrolysis', 'moles of product = ' + f('n(e⁻)', 'electrons per atom or molecule') + ';&nbsp; Cu²⁺ + 2e⁻ → Cu;&nbsp; 2H⁺ + 2e⁻ → H₂;&nbsp; 4OH⁻ → O₂ + 2H₂O + 4e⁻;&nbsp; mass = moles × A<sub>r</sub>']
    ] },
    { h: 'Analysis and practical work', r: [
      ['R<sub>f</sub> value', f('distance moved by the spot', 'distance moved by the solvent front') + '&nbsp; (both from the baseline; no units; less than 1)'],
      ['Mean titre', 'average only the concordant titres (within 0.10 cm³);&nbsp; titre = final − initial burette reading'],
      ['Percentage uncertainty', f('uncertainty', 'measured value') + ' × 100;&nbsp; a titre uses two readings, so ±0.05 cm³ each gives ±0.10 cm³']
    ] }
  ];
  extend('alevel/ch9701', pick(chemExtra, 'C'));
  extend('alevel_edx/edx_chem_ych11', pick(chemExtra, 'E'));
  /* the old sheet uses the same array for both subjects: extend() copied it, so each subject now has its own */

  /* =====================================================================
     BIOLOGY
     ===================================================================== */
  fresh('olevel/bio5090', [
    { h: 'Microscopy and units', r: [
      ['Magnification', 'magnification = ' + f('image size', 'actual size') + ';&nbsp; actual size = ' + f('image size', 'magnification') + ';&nbsp; image size = actual size × magnification'],
      ['Magnification from a scale bar', 'magnification = ' + f('measured length of the scale bar', 'length the bar stands for') + '&nbsp; (same unit for both)'],
      ['Length units', '1 cm = 10 mm;&nbsp; 1 mm = 1000 µm;&nbsp; 1 µm = 1000 nm'],
      ['Volume and mass units', '1 dm³ = 1000 cm³;&nbsp; 1 kg = 1000 g']
    ] },
    { h: 'Working with data', r: [
      ['Mean and range', 'mean = ' + f('sum of readings', 'number of readings') + ';&nbsp; range = highest − lowest&nbsp; (leave out anomalous results)'],
      ['Percentage', f('part', 'total') + ' × 100'],
      ['Percentage change', f('final − initial', 'initial') + ' × 100&nbsp; (negative = decrease)'],
      ['Rate', 'rate = ' + f('amount', 'time') + ';&nbsp; or rate = ' + f('1', 'time') + ' for a timed change (e.g. starch disappearing)'],
      ['Gradient of a graph', f('change in y', 'change in x') + '&nbsp; (draw a large triangle; for a curve use a tangent)'],
      ['Area of a circle', 'A = πr²&nbsp; (r = half the diameter)']
    ] },
    { h: 'Transport and exchange', r: [
      ['Surface area : volume of a cube', 'surface area = 6 × side²;&nbsp; volume = side³;&nbsp; ratio falls as size increases'],
      ['Osmosis in potato', 'percentage change in mass = ' + f('final mass − initial mass', 'initial mass') + ' × 100;&nbsp; no change in mass = solution is the same concentration as the potato'],
      ['Water taken up in a potometer', 'volume = πr² × distance moved by the bubble&nbsp; (r = half the capillary diameter)'],
      ['Stomatal density', 'stomata per mm² = ' + f('number counted', 'area of field of view (πr²)')],
      ['Breathing or heart rate', 'rate per minute = ' + f('count', 'time in minutes')]
    ] },
    { h: 'Nutrition and respiration', r: [
      ['Energy in food (burning method)', 'energy (J) = mass of water (g) × 4.2 × temperature rise (°C);&nbsp; energy per gram = ' + f('energy', 'mass of food burnt')],
      ['Photosynthesis', '6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂&nbsp; (light, chlorophyll)'],
      ['Aerobic respiration', 'C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O&nbsp; (releases energy)'],
      ['Anaerobic respiration', 'muscles: glucose → lactic acid;&nbsp; yeast: C₆H₁₂O₆ → 2C₂H₅OH + 2CO₂']
    ] },
    { h: 'Inheritance', r: [
      ['Expected number of offspring', 'expected number = probability × total number of offspring&nbsp; (3 : 1 means ¾ and ¼)'],
      ['Two independent events', 'P(both) = P₁ × P₂&nbsp; (each birth is independent of the last)'],
      ['Monohybrid ratios', 'Aa × Aa ⇒ 3 dominant : 1 recessive (genotypes 1 AA : 2 Aa : 1 aa);&nbsp; Aa × aa ⇒ 1 : 1'],
      ['Sex of a child', 'XX female, XY male;&nbsp; P(boy) = ½']
    ] },
    { h: 'Ecology', r: [
      ['Population from quadrats', 'population = ' + f('mean number per quadrat', 'area of one quadrat') + ' × total area&nbsp; (0.5 m × 0.5 m = 0.25 m²)'],
      ['Percentage frequency', f('quadrats containing the species', 'total quadrats') + ' × 100'],
      ['Capture–mark–release–recapture', 'N = ' + f('n₁ × n₂', 'm₂') + '&nbsp; (n₁ first catch, n₂ second catch, m₂ marked in the second catch)'],
      ['Energy transfer efficiency', f('energy passed on', 'energy available') + ' × 100&nbsp; (about 10% between trophic levels)']
    ] }
  ]);

  var bioA = [
    { h: 'Microscopy and units', r: [
      ['Magnification', 'magnification = ' + f('image size', 'actual size') + ' (I = AM);&nbsp; convert to the same unit first'],
      ['Magnification from a scale bar', 'magnification = ' + f('measured length of the scale bar', 'length written on the bar')],
      ['Length units', '1 mm = 1000 µm;&nbsp; 1 µm = 1000 nm'],
      ['Calibrating an eyepiece graticule', '1 eyepiece division = ' + f('length on the stage micrometer', 'number of eyepiece divisions that cover it')],
      ['Mitotic index', 'mitotic index = ' + f('cells in mitosis', 'total cells counted') + '&nbsp; (count a large number of cells)', 'E']
    ] },
    { h: 'Data handling', r: [
      ['Percentage change', f('final − initial', 'initial') + ' × 100'],
      ['Rate', 'rate = ' + f('change', 'time') + ';&nbsp; initial rate = gradient of the tangent at t = 0'],
      ['Percentage uncertainty', f('absolute uncertainty', 'measured value') + ' × 100;&nbsp; add percentages when multiplying or dividing'],
      ['Standard deviation', 's = √' + f('Σ(x − x̄)²', 'n − 1')],
      ['Standard error and confidence interval', 'SE = ' + f('s', '√n') + ';&nbsp; 95% confidence interval ≈ mean ± 2SE&nbsp; (non-overlapping intervals suggest a real difference)'],
      ['Unpaired t-test', 't = ' + f('x̄₁ − x̄₂', '√(s₁²/n₁ + s₂²/n₂)') + ';&nbsp; degrees of freedom v = n₁ + n₂ − 2'],
      ['Spearman rank correlation', 'r<sub>s</sub> = 1 − ' + f('6ΣD²', 'n³ − n') + '&nbsp; (D = difference in ranks; ties share the mean rank)'],
      ['Pearson correlation', 'r = ' + f('Σxy − (ΣxΣy)/n', '√{[Σx² − (Σx)²/n][Σy² − (Σy)²/n]}'), 'C']
    ] },
    { h: 'Cells, membranes and enzymes', r: [
      ['Surface area : volume (cube)', '6 × side² : side³&nbsp; (ratio falls as size increases)'],
      ['Water potential', 'ψ = ψ<sub>s</sub> + ψ<sub>p</sub>&nbsp; (solute potential is negative; water moves to the lower, more negative ψ)'],
      ['Temperature coefficient Q₁₀', 'Q₁₀ = ' + f('rate at (T + 10) °C', 'rate at T °C') + '&nbsp; (valid below the optimum)', 'E'],
      ['Proportional dilution', 'volume of stock = ' + f('final concentration', 'stock concentration') + ' × final volume'],
      ['Serial dilution', '1 cm³ + 9 cm³ gives 10⁻¹;&nbsp; each further step is a factor of 10 weaker'],
      ['Viable count', 'cells per cm³ = ' + f('colonies counted', 'volume plated (cm³)') + ' × dilution factor']
    ] },
    { h: 'Transport and gas exchange', r: [
      ['Water taken up in a potometer', 'volume = πr² × distance moved by the bubble;&nbsp; rate = volume ÷ time'],
      ['Heart rate from an ECG', 'heart rate (beats per minute) = ' + f('60', 'time for one cardiac cycle (s)')],
      ['Cardiac output (Edexcel)', 'cardiac output = stroke volume × heart rate&nbsp; (convert cm³ to dm³ ÷ 1000)', 'E'],
      ['Minute ventilation (Edexcel)', 'minute ventilation = tidal volume × breathing rate', 'E'],
      ['Vital capacity', 'vital capacity = tidal volume + inspiratory reserve volume + expiratory reserve volume']
    ] },
    { h: 'Respiration and photosynthesis', r: [
      ['Respiratory quotient', 'RQ = ' + f('volume of CO₂ produced', 'volume of O₂ used') + ';&nbsp; carbohydrate ≈ 1.0, lipid ≈ 0.7, protein ≈ 0.9'],
      ['Respirometer reading', 'O₂ used = πr² × distance moved by the coloured drop (CO₂ absorbed by alkali)'],
      ['R<sub>f</sub> value (pigments)', f('distance moved by pigment', 'distance moved by solvent front')],
      ['Net primary productivity', 'NPP = GPP − R&nbsp; (R = respiratory loss in plants)'],
      ['Light intensity and distance', 'intensity ∝ ' + f('1', 'd²') + '&nbsp; (inverse square law for a lamp)']
    ] },
    { h: 'Genetics and evolution', r: [
      ['Hardy–Weinberg', 'p + q = 1;&nbsp; p² + 2pq + q² = 1&nbsp; (start from q² = frequency of the recessive phenotype, then take the square root)'],
      ['Chi-squared test', 'χ² = Σ' + f('(O − E)²', 'E') + ';&nbsp; degrees of freedom v = number of classes − 1&nbsp; (use counts, not percentages; reject H₀ if χ² ≥ the critical value at p = 0.05)'],
      ['Expected counts from a ratio', 'E = total × ' + f('share of the ratio', 'sum of the ratio')],
      ['Recombinant frequency', f('recombinants', 'total offspring') + ' × 100&nbsp; (parental types are the most numerous)'],
      ['Modified dihybrid ratios', 'recessive epistasis 9 : 3 : 4;&nbsp; complementary genes 9 : 7;&nbsp; dominant epistasis 12 : 3 : 1', 'C'],
      ['Copies after PCR or growth', 'copies = 2<sup>n</sup>;&nbsp; N = N₀ × 2<sup>n</sup>&nbsp; (n = cycles or generations)']
    ] },
    { h: 'Ecology and biodiversity', r: [
      ['Lincoln index', 'N = ' + f('n₁ × n₂', 'm₂') + '&nbsp; (assumes no births, deaths or migration)'],
      ['Simpson\'s index of diversity (Cambridge)', 'D = 1 − Σ(' + f('n', 'N') + ')²&nbsp; (higher D = more diverse)', 'C'],
      ['Simpson\'s index (Edexcel)', 'D = ' + f('N(N − 1)', 'Σn(n − 1)') + '&nbsp; (a different scale from the Cambridge form)', 'E'],
      ['Percentage cover and frequency', 'cover = ' + f('squares covered', 'total squares') + ' × 100;&nbsp; frequency = ' + f('quadrats with the species', 'total quadrats') + ' × 100'],
      ['Energy transfer efficiency', f('energy in this level', 'energy in the previous level') + ' × 100']
    ] }
  ];
  fresh('alevel/bio9700', pick(bioA, 'C'));
  fresh('alevel_edx/edx_bio_ybi11', pick(bioA, 'E'));

  /* =====================================================================
     ENVIRONMENTAL MANAGEMENT
     ===================================================================== */
  fresh('olevel/em5014', [
    { h: 'Population', r: [
      ['Population density', 'density = ' + f('number of people', 'area in km²') + '&nbsp; (people per km²)'],
      ['Natural increase', 'natural increase = birth rate − death rate&nbsp; (per 1000; ÷ 10 for % per year)'],
      ['Birth rate and death rate', 'rate per 1000 = ' + f('births (or deaths) in a year', 'total population') + ' × 1000'],
      ['Total population change', 'total change = natural increase + net migration;&nbsp; net migration = immigrants − emigrants'],
      ['Percentage change', f('new − old', 'old') + ' × 100&nbsp; (divide by the old value; say increase or decrease)']
    ] },
    { h: 'Fieldwork and data', r: [
      ['Mean and range', 'mean = ' + f('total', 'number of readings') + ';&nbsp; range = highest − lowest&nbsp; (remove the anomaly first)'],
      ['Percentage cover', f('squares covered', 'total squares') + ' × 100&nbsp; (gridded quadrat)'],
      ['Percentage frequency', f('quadrats with the species', 'total quadrats') + ' × 100'],
      ['Population from quadrats', 'population = mean per quadrat × ' + f('total area', 'quadrat area') + '&nbsp; (same units)'],
      ['Gradient of a graph', f('change in y', 'change in x') + '&nbsp; (large triangle over half the line; give units)'],
      ['Percentage of a total', f('part', 'whole') + ' × 100'],
      ['Pie chart angle', f('value', 'total') + ' × 360°']
    ] },
    { h: 'Energy and ecosystems', r: [
      ['The 10% rule', 'energy at the next level = 10% of the level below&nbsp; (× 0.1 for each arrow)'],
      ['Payback time', 'payback time = ' + f('cost', 'saving per year') + '&nbsp; (in years)'],
      ['Cost of electricity', 'cost = power (kW) × time (h) × price per kW h'],
      ['Efficiency', f('useful energy output', 'total energy input') + ' × 100%'],
      ['How long reserves will last', 'years left = ' + f('reserves', 'amount used per year') + '&nbsp; (if use stays the same)'],
      ['Photosynthesis', '6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂&nbsp; (light, chlorophyll);&nbsp; respiration is the reverse'],
      ['Cement making', 'CaCO₃ → CaO + CO₂&nbsp; (the CO₂ comes from the limestone as well as from fuel)']
    ] },
    { h: 'Hazards', r: [
      ['Earthquake magnitude', 'each whole step on the Moment Magnitude Scale ≈ 32 times more energy&nbsp; (the scale is logarithmic)']
    ] }
  ]);

  fresh('alevel/em8291', [
    { h: 'Population', r: [
      ['Population density', 'density = ' + f('number of people', 'area in km²')],
      ['Natural increase', 'natural increase = birth rate − death rate (per 1000);&nbsp; ÷ 10 for % per year'],
      ['Doubling time (rule of 70)', 'doubling time ≈ ' + f('70', 'growth rate in % per year') + '&nbsp; (if growth stays constant)'],
      ['Growth over time', 'N = N₀(1 + r)<sup>t</sup>&nbsp; (r = growth rate as a decimal, t in years)'],
      ['Dependency ratio', f('(aged 0–14) + (aged 65 and over)', 'aged 15–64') + ' × 100'],
      ['Total population change', 'total change = natural increase + net migration;&nbsp; net migration = immigrants − emigrants']
    ] },
    { h: 'Fieldwork and data', r: [
      ['Mean and range', 'mean = ' + f('total', 'number of readings') + ';&nbsp; range = highest − lowest'],
      ['Percentage of a total', f('part', 'whole') + ' × 100'],
      ['Percentage change', f('new − old', 'old') + ' × 100'],
      ['Percentage cover and frequency', 'cover = ' + f('squares covered', 'total squares') + ' × 100;&nbsp; frequency = ' + f('quadrats with the species', 'total quadrats') + ' × 100'],
      ['Population from quadrats', 'population = mean per quadrat × ' + f('total area', 'quadrat area')],
      ['Gradient of a graph', f('change in y', 'change in x')]
    ] },
    { h: 'Ecosystems and biodiversity', r: [
      ['Net primary productivity', 'NPP = GPP − R&nbsp; (R = energy lost in plant respiration)'],
      ['Energy transfer', 'about 10% passes to the next trophic level'],
      ['Lincoln index', 'N = ' + f('n₁ × n₂', 'm₂') + '&nbsp; (m₂ = marked animals in the second catch; state the assumptions)'],
      ['Simpson\'s index of diversity', 'D = 1 − Σ(' + f('n', 'N') + ')²&nbsp; (closer to 1 = more diverse)']
    ] },
    { h: 'Water and energy', r: [
      ['Water balance', 'P = Q + E ± ΔS&nbsp; (precipitation = runoff + evapotranspiration ± change in storage)'],
      ['Biochemical oxygen demand', 'BOD = oxygen at the start − oxygen after 5 days in the dark at 20 °C&nbsp; (mg per litre)'],
      ['Payback time', f('cost', 'saving per year') + '&nbsp; (years)'],
      ['Cost of electricity', 'cost = power (kW) × time (h) × price per kW h'],
      ['Efficiency', f('useful energy output', 'total energy input') + ' × 100%'],
      ['How long reserves will last', 'years left = ' + f('reserves', 'amount used per year') + '&nbsp; (if use stays the same)'],
      ['Carbon dioxide equivalent', 'CO₂e = tonnes of gas × global warming potential&nbsp; (CH₄ ≈ 28, N₂O ≈ 270)']
    ] }
  ]);

  /* =====================================================================
     MARINE SCIENCE 9693
     ===================================================================== */
  fresh('alevel/ms9693', [
    { h: 'Seawater and the ocean floor', r: [
      ['Salinity', 'salinity = ' + f('mass of dissolved salts (g)', 'mass of seawater (kg)') + ' in parts per thousand (‰);&nbsp; average ocean ≈ 35 ‰ = 3.5%'],
      ['Concentration units', '1 ppm = 1 mg per kg (or per litre);&nbsp; 1 ‰ = 1 g per kg'],
      ['Sea-floor spreading rate', 'rate = ' + f('distance from the ridge', 'age of the rock') + ';&nbsp; 1 km per million years = 0.1 cm per year'],
      ['Echo sounding', 'depth = ' + f('speed of sound × time', '2') + '&nbsp; (sound in seawater ≈ 1500 m s⁻¹; time is there and back)'],
      ['pH and acidity', 'pH = −lg[H⁺];&nbsp; one pH unit = 10 times the [H⁺];&nbsp; a fall of 0.1 pH ≈ 26% more H⁺']
    ] },
    { h: 'Waves and tides', r: [
      ['Wave speed', 'c = ' + f('λ', 'T') + ' = fλ;&nbsp; f = ' + f('1', 'T')],
      ['Tidal range', 'tidal range = height of high water − height of low water']
    ] },
    { h: 'Productivity and energy flow', r: [
      ['Net primary productivity', 'NPP = GPP − R'],
      ['Light and dark bottle method', 'R = initial O₂ − dark bottle O₂;&nbsp; NPP = light bottle O₂ − initial O₂;&nbsp; GPP = light bottle O₂ − dark bottle O₂'],
      ['Energy transfer', 'about 10% of energy passes to the next trophic level;&nbsp; efficiency = ' + f('energy in this level', 'energy in the level below') + ' × 100']
    ] },
    { h: 'Sampling and biodiversity', r: [
      ['Mark–recapture', 'N = ' + f('M × C', 'R') + '&nbsp; (M marked first, C second catch, R marked in the second catch)'],
      ['Simpson\'s index of diversity', 'D = 1 − Σ(' + f('n', 'N') + ')²'],
      ['Percentage cover (point method)', f('points on the organism', 'total points') + ' × 100'],
      ['Density from quadrats', 'density = ' + f('number counted', 'area sampled (m²)')],
      ['Volume filtered by a plankton net', 'volume = πr² × distance towed&nbsp; (r = radius of the net mouth)']
    ] },
    { h: 'Fisheries and aquaculture', r: [
      ['Catch per unit effort', 'CPUE = ' + f('catch', 'fishing effort') + '&nbsp; (e.g. kg per boat per day)'],
      ['Stock balance', 'change in stock = recruitment + growth − natural deaths − catch'],
      ['Food conversion ratio', 'FCR = ' + f('mass of feed given', 'mass gained by the fish')],
      ['Survival rate', f('number surviving', 'number stocked') + ' × 100']
    ] },
    { h: 'Pollution', r: [
      ['Biomagnification factor', f('concentration in the predator', 'concentration in its prey')],
      ['Percentage change', f('new − old', 'old') + ' × 100']
    ] },
    { h: 'Statistics used in practical work', r: [
      ['Mean and standard deviation', 'x̄ = ' + f('Σx', 'n') + ';&nbsp; s = √' + f('Σ(x − x̄)²', 'n − 1')],
      ['Standard error', 'SE = ' + f('s', '√n')],
      ['Chi-squared', 'χ² = Σ' + f('(O − E)²', 'E') + ';&nbsp; v = classes − 1'],
      ['Spearman rank correlation', 'r<sub>s</sub> = 1 − ' + f('6ΣD²', 'n³ − n')],
      ['Unpaired t-test', 't = ' + f('x̄₁ − x̄₂', '√(s₁²/n₁ + s₂²/n₂)')]
    ] }
  ]);

  /* =====================================================================
     GEOGRAPHY
     ===================================================================== */
  fresh('olevel/geo2217', [
    { h: 'Population', r: [
      ['Birth rate and death rate', 'rate per 1000 = ' + f('number of births (or deaths) in a year', 'total population') + ' × 1000'],
      ['Natural increase', 'natural increase = birth rate − death rate (per 1000);&nbsp; ÷ 10 for % per year'],
      ['Net migration and total change', 'net migration = immigrants − emigrants;&nbsp; total change = natural increase + net migration'],
      ['Population density', 'density = ' + f('people', 'area in km²')],
      ['Dependency ratio', f('(under 15) + (65 and over)', 'aged 15 to 64') + ' × 100'],
      ['Infant mortality rate', f('deaths of babies under 1 year', 'live births') + ' × 1000'],
      ['Percentage change', f('new − old', 'old') + ' × 100']
    ] },
    { h: 'Maps', r: [
      ['Real distance from a map', 'real distance = map distance × scale number;&nbsp; 1 : 50 000: 1 cm = 500 m = 0.5 km;&nbsp; 1 : 25 000: 1 cm = 250 m'],
      ['Gradient', 'gradient = ' + f('height difference', 'horizontal distance') + ' (same units), written 1 in x'],
      ['Grid references', 'four- or six-figure: eastings (along) first, then northings (up);&nbsp; in a six-figure reference the third and sixth figures are tenths of a square'],
      ['Back bearing', 'add 180°; if the answer is over 360°, subtract 180° instead&nbsp; (075° → 255°;&nbsp; 310° → 130°)']
    ] },
    { h: 'Rivers and fieldwork', r: [
      ['Cross-sectional area of a channel', 'area = width × mean depth'],
      ['River velocity (float method)', 'velocity = ' + f('distance', 'mean time') + '&nbsp; (m/s)'],
      ['Discharge', 'discharge = cross-sectional area × velocity&nbsp; (m³/s, cumecs)'],
      ['Systematic sampling interval', 'interval = ' + f('number of possible sites', 'number of samples wanted')]
    ] },
    { h: 'Weather and hazards', r: [
      ['Mean daily temperature', f('maximum + minimum', '2')],
      ['Temperature range', 'range = highest − lowest&nbsp; (daily, or hottest month − coldest month)'],
      ['Temperature and height', 'temperature falls about 6.5 °C for every 1000 m climbed'],
      ['Earthquake magnitude scale', 'each whole step = 10 times the wave amplitude and about 32 times the energy']
    ] },
    { h: 'Graphs and data', r: [
      ['Pie chart angle', f('value', 'total') + ' × 360°'],
      ['Mean, median, mode, range', 'mean = ' + f('total', 'number') + ';&nbsp; median = middle value when sorted;&nbsp; mode = most common;&nbsp; range = largest − smallest'],
      ['Percentage of a total', f('part', 'whole') + ' × 100']
    ] },
    { h: 'Development and economic data', r: [
      ['Income per person', 'GDP per capita = ' + f('GDP', 'population')],
      ['Balance of trade', 'balance = value of exports − value of imports']
    ] }
  ]);

  fresh('alevel/geo9696', [
    { h: 'Data and statistics', r: [
      ['Mean, median, mode, range', 'mean = ' + f('total', 'number') + ';&nbsp; median = middle value;&nbsp; mode = most common;&nbsp; range = largest − smallest'],
      ['Interquartile range', 'IQR = upper quartile − lower quartile&nbsp; (spread of the middle 50%)'],
      ['Percentage change', f('new − old', 'old') + ' × 100&nbsp; (divide by the old value)'],
      ['Times higher', 'A is ' + f('A', 'B') + ' times B'],
      ['Gradient', 'gradient = ' + f('vertical change', 'horizontal distance') + '&nbsp; (same units; 120 m over 2.5 km = 1 : 50)'],
      ['Spearman rank correlation (extra)', 'r<sub>s</sub> = 1 − ' + f('6Σd²', 'n(n² − 1)') + '&nbsp; (d = rank difference; for n = 10 the critical values are 0.65 at 5% and 0.79 at 1%; use the table you are given). Cambridge 9696 does not list statistical tests; Edexcel IAL does'],
      ['Chi-squared (extra)', 'χ² = Σ' + f('(O − E)²', 'E') + ';&nbsp; E = ' + f('row total × column total', 'grand total') + ';&nbsp; degrees of freedom = (rows − 1)(columns − 1)&nbsp; (only if your teacher uses it)']
    ] },
    { h: 'Rivers and flooding', r: [
      ['Water balance', 'P = Q + E ± ΔS&nbsp; (precipitation = discharge + evapotranspiration ± change in storage)'],
      ['Discharge', 'Q = A × v&nbsp; (cross-sectional area × mean velocity, m³/s)'],
      ['Lag time', 'lag time = time of peak discharge − time of peak rainfall'],
      ['Recurrence interval', 'T = ' + f('n + 1', 'm') + '&nbsp; (n years of record, m = rank with 1 the largest);&nbsp; probability in any year = ' + f('1', 'T')]
    ] },
    { h: 'Atmosphere and climate', r: [
      ['Albedo', 'albedo = ' + f('reflected radiation', 'incoming radiation') + '&nbsp; (fresh snow about 0.8–0.9, forest about 0.1)'],
      ['Carbon dioxide equivalent', 'CO₂e = tonnes of gas × global warming potential&nbsp; (CH₄ ≈ 28, N₂O ≈ 270)'],
      ['Temperature and height', 'environmental lapse rate ≈ 6.5 °C per 1000 m;&nbsp; dry adiabatic ≈ 10 °C per 1000 m;&nbsp; saturated adiabatic ≈ 5 °C per 1000 m (varies)']
    ] },
    { h: 'Hazards', r: [
      ['Risk', 'risk = ' + f('hazard × vulnerability', 'capacity to cope')],
      ['Earthquake magnitude', 'each whole step = 10 times the amplitude and about 32 times the energy'],
      ['Saffir–Simpson wind speeds', 'category 1: 119–153 km/h;&nbsp; 2: 154–177;&nbsp; 3: 178–208;&nbsp; 4: 209–251;&nbsp; 5: 252 and over']
    ] },
    { h: 'Population and settlement', r: [
      ['Density', 'density = ' + f('people', 'area in km²')],
      ['Natural increase', 'natural increase = crude birth rate − crude death rate (per 1000);&nbsp; ÷ 10 for % per year'],
      ['Doubling time (rule of 70)', 'doubling time ≈ ' + f('70', 'growth rate in % per year')],
      ['Net migration', 'net migration = immigrants − emigrants&nbsp; (per 1000 = net ÷ population × 1000)'],
      ['Dependency ratio', f('(aged 0–14) + (aged 65 and over)', 'aged 15–64') + ' × 100'],
      ['Replacement fertility', 'total fertility rate of 2.1 children per woman keeps a population steady'],
      ['Rank–size rule', 'population of the n<sup>th</sup> city ≈ ' + f('population of the largest city', 'n')]
    ] },
    { h: 'Water, trade and resources', r: [
      ['Water per person', f('renewable water (m³ per year)', 'population') + ';&nbsp; stress below 1700, scarcity below 1000, absolute scarcity below 500 m³ per person per year'],
      ['Terms of trade', f('export price index', 'import price index') + ' × 100']
    ] }
  ]);

  /* =====================================================================
     PSYCHOLOGY 9990
     ===================================================================== */
  fresh('alevel/psy9990', [
    { h: 'Descriptive statistics', r: [
      ['Mean', 'mean = ' + f('sum of the scores', 'number of scores')],
      ['Median', 'middle score when the scores are in order;&nbsp; with an even number, the mean of the middle two'],
      ['Mode', 'the most common score'],
      ['Range', 'range = highest score − lowest score&nbsp; (one extreme score changes it)'],
      ['Standard deviation', 'SD = √' + f('Σ(x − x̄)²', 'n') + '&nbsp; (the form in the EduVerse notes; if your teacher or calculator divides by n − 1 instead, use that, and say which)'],
      ['Variance', 'variance = (standard deviation)²'],
      ['Reading standard deviation', 'small SD: scores close to the mean;&nbsp; large SD: scores widely spread, so the mean is less typical'],
      ['Percentage', f('part', 'whole') + ' × 100'],
      ['Percentage change', f('new − old', 'old') + ' × 100'],
      ['Normal distribution', 'about 68% of scores lie within 1 SD of the mean and about 95% within 2 SD']
    ] },
    { h: 'Reading a correlation', r: [
      ['Correlation coefficient', 'always between −1 and +1:&nbsp; near +1 strong positive;&nbsp; near −1 strong negative;&nbsp; near 0 little or no link'],
      ['Correlation is not cause', 'a link between co-variables does not show that one causes the other']
    ] },
    { h: 'Planning a study', r: [
      ['Stratified sample', 'number from a group = ' + f('size of the group', 'size of the population') + ' × sample size'],
      ['Counterbalancing', 'number of possible orders of n conditions = n! (2 conditions: AB, BA;&nbsp; 3 conditions: 6 orders)'],
      ['Inter-observer reliability', 'compare the two observers\' scores (correlation or percentage agreement);&nbsp; about +0.80 or higher is usually taken as good']
    ] },
    { h: 'Statistical tests (only if your teacher uses them; Cambridge does not examine the names)', r: [
      ['Choosing a test', 'difference, unrelated groups: Mann–Whitney U;&nbsp; difference, related scores: Wilcoxon T;&nbsp; difference, related categories: sign test;&nbsp; link between co-variables: Spearman\'s rho;&nbsp; association between categories: chi-squared'],
      ['Spearman\'s rho', 'ρ = 1 − ' + f('6Σd²', 'n(n² − 1)') + '&nbsp; (d = difference between ranks; significant if ρ ≥ the critical value)'],
      ['Chi-squared', 'χ² = Σ' + f('(O − E)²', 'E') + ';&nbsp; E = ' + f('row total × column total', 'grand total') + ';&nbsp; degrees of freedom = (rows − 1)(columns − 1);&nbsp; significant if χ² ≥ the critical value'],
      ['Mann–Whitney U', 'U<sub>A</sub> = n<sub>A</sub>n<sub>B</sub> + ' + f('n<sub>A</sub>(n<sub>A</sub> + 1)', '2') + ' − R<sub>A</sub>;&nbsp; U<sub>B</sub> = n<sub>A</sub>n<sub>B</sub> + ' + f('n<sub>B</sub>(n<sub>B</sub> + 1)', '2') + ' − R<sub>B</sub>&nbsp; (R = sum of the ranks of that group in the combined ranking; check: U<sub>A</sub> + U<sub>B</sub> = n<sub>A</sub>n<sub>B</sub>);&nbsp; U = the smaller; significant if U ≤ the critical value'],
      ['Wilcoxon T', 'rank the differences (ignore zeros), T = the smaller of the sum of positive ranks and the sum of negative ranks;&nbsp; significant if T ≤ the critical value'],
      ['Sign test', 'S = the number of the less common sign among the non-zero differences;&nbsp; N = number of non-zero differences;&nbsp; significant if S ≤ the critical value'],
      ['Significance level', 'p ≤ 0.05: a result this extreme would happen 5% of the time or less if only chance were at work']
    ] }
  ]);
})();
