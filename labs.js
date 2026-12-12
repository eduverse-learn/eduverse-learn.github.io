/* EduVerse Labs: virtual practicals for Physics, Chemistry, Biology and Computer Science.
   Flow: #lab (choose subject) -> #lab-physics (choose level) -> #lab-physics-o (choose a lab) -> #lab-open-<id>-<o|a>.
   Each experiment lives in labs/<id>.js and is loaded only when a student opens it.
   Free: one starter lab per subject. Lab Pass (or any EduVerse plan, or a verified educator) opens the rest,
   the paper-beside-the-lab pane, "your own practical" and teacher-made experiments.
   Server steps (Lab Pass gifts, teacher experiments): server-changes/labs.sql. Everything works without them except those two. */
(function () {
"use strict";
var EV = window.EV; if (!EV) return;
var $ = EV.$, esc = EV.esc, V = EV.views, LV = window.EVLive;
var L = window.EVLab = window.EVLab || {};
var BASE = (function () { var s = document.querySelector('script[src$="labs.js"]'); return s && s.src ? s.src.replace(/[^\/]*$/, '') : ''; })();

var SUBJ = L.SUBJ = [
  { k: 'physics', name: 'Physics', ic: '⚛️', codes: { o: '5054 · 0625', a: '9702 · Edexcel IAL' }, refs: { o: 'olevel/phys5054', a: 'alevel/ph9702' } },
  { k: 'chemistry', name: 'Chemistry', ic: '🧪', codes: { o: '5070 · 0620', a: '9701 · Edexcel IAL' }, refs: { o: 'olevel/chem5070', a: 'alevel/ch9701' } },
  { k: 'biology', name: 'Biology', ic: '🧬', codes: { o: '5090 · 0610', a: '9700 · Edexcel IAL' }, refs: { o: 'olevel/bio5090', a: 'alevel/bio9700' } },
  { k: 'cs', name: 'Computer Science', ic: '💻', codes: { o: '2210 · 0478', a: '9618' }, refs: { o: 'olevel/cs2210', a: 'alevel/cs9618' } }
];
var LEVELS = { o: 'O Level & IGCSE', a: 'A Level' };
/* The levels shown on the site. O Level labs are written but switched off for now: put 'o' back in this list to show them again. */
var ON = ['a'];
function subj(k) { return SUBJ.filter(function (s) { return s.k === k; })[0]; }

/* Every lab. lv: 'o', 'a' or 'oa'. free: open to every account. kw: words that match a pasted question to this lab. */
var CAT = L.CAT = [
  { id: 'phys-pendulum', cam: '17 Oscillations', s: 'physics', lv: 'oa', free: 1, min: 15, t: 'Simple pendulum and g', d: 'Time the swings yourself, plot T² against length and find the acceleration of free fall.', kw: ['pendulum', 'oscillation', 'period', 'bob', 'free fall'] },
  { id: 'phys-ohm', cam: '9 Electricity: resistivity', edx: 'CP7 Resistivity', s: 'physics', lv: 'oa', min: 15, t: 'Resistance of a wire', d: 'Measure current and p.d., plot V against I, then see how resistance changes with length.', kw: ['resistance', 'ammeter', 'voltmeter', 'ohm', 'resistivity', 'wire', 'current'] },
  { id: 'phys-hooke', cam: '6 Deformation of solids', s: 'physics', lv: 'oa', min: 12, t: 'Stretching a spring', d: 'Load a spring, measure the extension and find the spring constant and the limit of proportionality.', kw: ['spring', 'extension', 'hooke', 'load', 'spring constant'] },
  { id: 'phys-density', s: 'physics', lv: 'o', min: 12, t: 'Density of solids and liquids', d: 'Use a balance, a ruler and a measuring cylinder to find the density of regular and irregular objects.', kw: ['density', 'measuring cylinder', 'displacement', 'balance', 'volume'] },
  { id: 'phys-instruments', cam: '1 Physical quantities and units', s: 'physics', lv: 'oa', min: 10, t: 'Micrometer and vernier calipers', d: 'Practise reading a micrometer screw gauge and vernier calipers, with zero errors.', kw: ['micrometer', 'vernier', 'calipers', 'zero error', 'diameter'] },
  { id: 'phys-shc', cam: '14 Temperature: specific heat capacity', s: 'physics', lv: 'oa', min: 15, t: 'Specific heat capacity', d: 'Heat a metal block with an electrical heater and use the temperature rise to find its specific heat capacity.', kw: ['specific heat', 'heater', 'temperature rise', 'joulemeter', 'thermal'] },
  { id: 'phys-refraction', cam: '7 Waves', s: 'physics', lv: 'oa', min: 12, t: 'Refraction in a glass block', d: 'Trace a ray through a glass block, measure the angles and find the refractive index.', kw: ['refraction', 'refractive index', 'glass block', 'angle of incidence', 'snell'] },
  { id: 'phys-lens', s: 'physics', lv: 'o', min: 12, t: 'Focal length of a converging lens', d: 'Move the object and the screen to get a sharp image, then find the focal length.', kw: ['lens', 'focal length', 'image distance', 'object distance', 'converging'] },
  { id: 'phys-moments', s: 'physics', lv: 'o', min: 10, t: 'Principle of moments', d: 'Balance a metre rule with weights on each side and test the principle of moments.', kw: ['moment', 'pivot', 'metre rule', 'balance', 'turning effect'] },
  { id: 'phys-capacitor', cam: '19 Capacitance', edx: 'CP11 Capacitor charge and discharge', s: 'physics', lv: 'a', min: 15, t: 'Discharging a capacitor', d: 'Record the p.d. as a capacitor discharges and use a graph of ln V against t to find the time constant.', kw: ['capacitor', 'discharge', 'time constant', 'capacitance'] },
  { id: 'phys-young', cam: '6 Deformation of solids', edx: 'CP3 Young modulus', s: 'physics', lv: 'a', min: 15, t: 'Young modulus of a wire', d: 'Load a long wire, measure its extension and diameter, and find the Young modulus.', kw: ['young modulus', 'stress', 'strain', 'extension of a wire'] },
  { id: 'phys-emf', cam: '10 D.C. circuits', edx: 'CP8 E.m.f. and internal resistance', s: 'physics', lv: 'a', min: 12, t: 'E.m.f. and internal resistance', d: 'Vary the load on a cell, plot V against I and read off the e.m.f. and the internal resistance.', kw: ['internal resistance', 'e.m.f', 'emf', 'terminal p.d', 'cell'] },
  { id: 'phys-cooling', cam: '14 Temperature', s: 'physics', lv: 'oa', min: 12, t: 'Cooling and insulation', d: 'Record cooling curves for hot water in beakers with different insulation, lids and surface areas, and compare the rates of cooling.', kw: ['cooling', 'insulation', 'lagging', 'rate of cooling', 'cooling curve', 'thermal energy transfer'] },
  { id: 'phys-ramp', cam: '2 Kinematics', s: 'physics', lv: 'oa', min: 12, t: 'Acceleration down a ramp', d: 'Release a trolley on a ramp, time it through light gates and find how the acceleration depends on the slope.', kw: ['ramp', 'trolley', 'light gate', 'acceleration', 'inclined plane', 'ticker'] },
  { id: 'phys-iv', cam: '9 Electricity: I–V characteristics', s: 'physics', lv: 'oa', min: 15, t: 'I–V characteristics', d: 'Measure current and p.d. for a resistor, a filament lamp and a diode, and compare the shapes of their graphs.', kw: ['filament lamp', 'diode', 'characteristic', 'i-v', 'current-voltage'] },
  { id: 'phys-thermistor', cam: '10 D.C. circuits: potential dividers', edx: 'CP12 Thermistor in a potential divider', s: 'physics', lv: 'oa', min: 12, t: 'Thermistor and LDR', d: 'See how the resistance of a thermistor changes with temperature and an LDR with light, and use them in a potential divider.', kw: ['thermistor', 'ldr', 'light-dependent', 'potential divider', 'sensor'] },
  { id: 'phys-mirror', s: 'physics', lv: 'o', min: 10, t: 'Reflection in a plane mirror', d: 'Trace rays to a plane mirror with pins or a ray box, measure the angles and locate the image.', kw: ['mirror', 'reflection', 'angle of reflection', 'pins', 'image'] },
  { id: 'phys-electromagnet', s: 'physics', lv: 'o', min: 10, t: 'Strength of an electromagnet', d: 'Change the current and the number of turns on an electromagnet and count the paper clips it lifts.', kw: ['electromagnet', 'coil', 'turns', 'paper clips', 'solenoid', 'magnetic field'] },
  { id: 'phys-sound', cam: '8 Superposition: stationary waves', edx: 'CP4 Speed of sound', s: 'physics', lv: 'oa', min: 12, t: 'Speed of sound', d: 'Time echoes from a wall at O Level, and use a resonance tube and tuning forks at A Level, to find the speed of sound in air.', kw: ['speed of sound', 'echo', 'resonance', 'tuning fork', 'stationary wave'] },
  { id: 'phys-freefall', cam: '2 Kinematics', edx: 'CP1 Acceleration of free fall', s: 'physics', lv: 'a', min: 12, t: 'g by free fall', d: 'Drop a ball through light gates from different heights and find g from a graph of 2h against t².', kw: ['free fall', 'light gate', 'electromagnet', 'trapdoor', 'falling'] },
  { id: 'phys-halflife', cam: '23 Nuclear physics', s: 'physics', lv: 'oa', min: 10, t: 'Radioactive decay with dice', d: 'Throw a tray of dice again and again, remove the ones that decay and find the half-life from the decay curve.', kw: ['half-life', 'radioactive', 'decay', 'dice', 'count rate'] },
  { id: 'phys-grating', cam: '8 Superposition: diffraction grating', edx: 'CP6 Wavelength with a diffraction grating', s: 'physics', lv: 'a', min: 12, t: 'Diffraction grating', d: 'Shine a laser through a diffraction grating, measure the positions of the maxima and find the wavelength.', kw: ['diffraction grating', 'wavelength', 'laser', 'maxima', 'interference', 'double slit'] },
  { id: 'phys-latent', cam: '14 Temperature: specific latent heat', edx: 'CP13 Specific latent heat', s: 'physics', lv: 'oa', min: 12, t: 'Specific latent heat', d: 'Melt ice with an electrical heater, allow for ice melted by the room, and find the specific latent heat of fusion.', kw: ['latent heat', 'melting', 'ice', 'fusion', 'vaporisation'] },
  { id: 'phys-boyle', cam: '15 Ideal gases', edx: 'CP14 Pressure and volume of a gas', s: 'physics', lv: 'oa', min: 12, t: 'Boyle’s law', d: 'Compress trapped air, read the pressure and volume and show that pressure × volume stays constant.', kw: ['boyle', 'pressure', 'volume of gas', 'trapped air', 'gas law'] },
  { id: 'phys-shm', cam: '17 Oscillations', edx: 'CP16 Resonant oscillations of masses', s: 'physics', lv: 'a', min: 12, t: 'Oscillating mass on a spring', d: 'Time the oscillations of a mass on a spring and use a graph of T² against m to find the spring constant.', kw: ['simple harmonic', 'oscillat', 'mass-spring', 'damping'] },
  { id: 'phys-terminal', cam: '3 Dynamics: motion in a fluid', edx: 'CP2 Viscosity by falling ball', s: 'physics', lv: 'a', min: 12, t: 'Terminal velocity in a liquid', d: 'Time ball bearings falling through a viscous liquid and find the terminal velocity and the viscosity.', kw: ['terminal velocity', 'viscosity', 'stokes', 'ball bearing', 'drag'] },
  { id: 'phys-divider', cam: '10 D.C. circuits: potentiometer', s: 'physics', lv: 'a', min: 12, t: 'Potential divider and potentiometer', d: 'Slide the contact along a resistance wire, read the output p.d. and use the balance length to compare two e.m.f.s.', kw: ['potential divider', 'potentiometer', 'balance length', 'null method', 'galvanometer'] },
  { id: 'phys-string', cam: '8 Superposition: stationary waves', edx: 'CP5 Vibrating string', s: 'physics', lv: 'a', min: 12, t: 'Stationary waves on a string', d: 'Drive a stretched string with a vibration generator, find the resonant frequencies and get the wave speed from the tension.', kw: ['stationary wave', 'standing wave', 'vibration generator', 'node', 'antinode', 'tension'] },
  { id: 'phys-doubleslit', cam: '8 Superposition: interference', s: 'physics', lv: 'a', min: 12, t: 'Young’s double-slit experiment', d: 'Shine a laser through two slits, measure the fringe spacing on a screen and find the wavelength.', kw: ['double slit', 'fringe', 'interference', 'young', 'wavelength'] },
  { id: 'phys-photoelectric', cam: '22 Quantum physics', s: 'physics', lv: 'a', min: 12, t: 'Planck constant with LEDs', d: 'Find the p.d. at which LEDs of different colours just light and use a graph of V against 1/λ to find the Planck constant.', kw: ['planck', 'led', 'photon', 'threshold', 'photoelectric'] },
  { id: 'phys-hall', cam: '20 Magnetic fields', s: 'physics', lv: 'a', min: 12, t: 'Magnetic field with a Hall probe', d: 'Move a Hall probe along and away from a coil and see how the magnetic flux density changes with current and distance.', kw: ['hall probe', 'flux density', 'solenoid', 'magnetic field', 'coil'] },
  { id: 'phys-bil', cam: '20 Magnetic fields', s: 'physics', lv: 'a', min: 12, t: 'Force on a current-carrying wire', d: 'Put a wire between magnets on a balance, change the current and find the magnetic flux density from F = BIL.', kw: ['bil', 'current balance', 'motor effect', 'flux density', 'top-pan balance'] },
  { id: 'phys-charles', cam: '15 Ideal gases', s: 'physics', lv: 'a', min: 12, t: 'Gas laws and absolute zero', d: 'Heat a fixed mass of trapped air, record its pressure or volume against temperature and extrapolate to absolute zero.', kw: ['charles', 'pressure law', 'absolute zero', 'gas', 'kelvin'] },
  { id: 'phys-circular', cam: '12 Motion in a circle', s: 'physics', lv: 'a', min: 12, t: 'Centripetal force', d: 'Whirl a bung on a string in a horizontal circle, time the revolutions and test F = mω²r.', kw: ['centripetal', 'circular motion', 'bung', 'angular speed', 'revolutions'] },
  { id: 'phys-momentum', cam: '3 Dynamics: momentum', edx: 'CP10 Collisions', s: 'physics', lv: 'a', min: 12, t: 'Momentum in collisions', d: 'Collide trolleys on an air track through light gates and test conservation of momentum and kinetic energy.', kw: ['momentum', 'collision', 'air track', 'light gate', 'elastic', 'inelastic'] },
  { id: 'phys-resonance', cam: '17 Oscillations: resonance', s: 'physics', lv: 'a', min: 12, t: 'Damping and resonance', d: 'Drive a mass on a spring at different frequencies, plot the amplitude and see how damping changes the resonance curve.', kw: ['resonance', 'damping', 'forced oscillation', 'natural frequency', 'amplitude'] },
  { id: 'phys-inverse', cam: '23 Nuclear physics', s: 'physics', lv: 'a', min: 12, t: 'Inverse-square law for gamma radiation', d: 'Move a Geiger–Müller tube away from a gamma source, correct for background and test the inverse-square law.', kw: ['inverse square', 'gamma', 'geiger', 'count rate', 'background'] },
  { id: 'phys-cantilever', cam: '6 Deformation of solids', s: 'physics', lv: 'a', min: 12, t: 'Bending a loaded beam', d: 'Load the end of a clamped metre rule, measure the depression and find how it depends on the load and the length.', kw: ['cantilever', 'beam', 'depression', 'metre rule', 'deflection'] },
  { id: 'phys-charging', cam: '19 Capacitance', edx: 'CP11 Capacitor charge and discharge', s: 'physics', lv: 'a', min: 12, t: 'Charging a capacitor', d: 'Charge a capacitor through a resistor, record the current and p.d. against time and find the time constant.', kw: ['capacitor', 'charging', 'time constant', 'rc', 'exponential'] },
  { id: 'phys-absorption', cam: '23 Nuclear physics', edx: 'CP15 Absorption of gamma radiation by lead', s: 'physics', lv: 'a', min: 12, t: 'Absorption of gamma radiation by lead', d: 'Put lead sheets between a gamma source and a GM tube, correct for background and find the half-thickness of lead.', kw: ['gamma', 'absorption', 'lead', 'half-thickness', 'geiger', 'count rate'] },
  { id: 'phys-force', cam: '3 Dynamics: force and momentum', edx: 'CP9 Force and rate of change of momentum', s: 'physics', lv: 'a', min: 12, t: 'Force and rate of change of momentum', d: 'Pull a glider along an air track with a falling mass, time it through light gates and test Newton’s second law.', kw: ['newton', 'second law', 'momentum', 'air track', 'light gate', 'glider'] },

  { id: 'chem-titration', cam: '2 Atoms, molecules and stoichiometry · Paper 3 titration', s: 'chemistry', lv: 'oa', free: 1, min: 20, t: 'Acid–base titration', d: 'Fill the burette, run in acid to the end point, get concordant titres and calculate the concentration.', kw: ['titration', 'burette', 'pipette', 'indicator', 'titre', 'end point', 'neutralis'] },
  { id: 'chem-salts', cam: 'Paper 3 qualitative analysis', s: 'chemistry', lv: 'oa', min: 20, t: 'Identifying an unknown salt', d: 'Carry out the tests for cations, anions and gases, record what you see and name the salt.', kw: ['precipitate', 'qualitative', 'cation', 'anion', 'sodium hydroxide', 'ammonia', 'silver nitrate', 'barium', 'unknown'] },
  { id: 'chem-rates', cam: '8 Reaction kinetics', s: 'chemistry', lv: 'oa', min: 15, t: 'Rate of reaction', d: 'Collect gas from marble chips and acid, change the concentration, temperature or surface area and compare the curves.', kw: ['rate of reaction', 'gas syringe', 'marble chips', 'concentration', 'catalyst', 'surface area'] },
  { id: 'chem-enthalpy', cam: '5 Chemical energetics', s: 'chemistry', lv: 'oa', min: 15, t: 'Enthalpy change of a reaction', d: 'Measure the temperature change in a polystyrene cup and calculate the energy change per mole.', kw: ['enthalpy', 'temperature change', 'exothermic', 'endothermic', 'calorimet', 'polystyrene'] },
  { id: 'chem-chromatography', s: 'chemistry', lv: 'o', min: 10, t: 'Paper chromatography', d: 'Separate the dyes in inks, measure the distances and calculate Rf values.', kw: ['chromatography', 'rf value', 'solvent front', 'dye', 'baseline'] },
  { id: 'chem-electrolysis', s: 'chemistry', lv: 'o', min: 12, t: 'Electrolysis', d: 'Choose the electrolyte and electrodes, see what forms at each electrode and write the half-equations.', kw: ['electrolysis', 'electrode', 'anode', 'cathode', 'electrolyte'] },
  { id: 'chem-redox', cam: '6 Electrochemistry: redox titration', s: 'chemistry', lv: 'a', min: 20, t: 'Redox titration with manganate(VII)', d: 'Titrate iron(II) with potassium manganate(VII), which acts as its own indicator, and find the percentage of iron.', kw: ['manganate', 'redox titration', 'iron(ii)', 'permanganate', 'thiosulfate'] },
  { id: 'chem-thiosulfate', cam: '8 Reaction kinetics', s: 'chemistry', lv: 'oa', min: 12, t: 'The disappearing cross', d: 'Time how long sodium thiosulfate and acid take to hide a cross, at different concentrations and temperatures.', kw: ['thiosulfate', 'disappearing cross', 'cloudy', 'sulfur', 'precipitate forms'] },
  { id: 'chem-saltprep', s: 'chemistry', lv: 'o', min: 15, t: 'Preparing a pure salt', d: 'Make pure, dry crystals of a soluble salt from an acid and an insoluble base, and an insoluble salt by precipitation.', kw: ['crystallis', 'filter', 'evaporat', 'excess', 'soluble salt', 'insoluble salt', 'preparation'] },
  { id: 'chem-solubility', s: 'chemistry', lv: 'o', min: 12, t: 'Solubility curve', d: 'Find the temperature at which crystals first appear for different masses of salt and plot a solubility curve.', kw: ['solubility', 'saturated', 'crystals appear', 'solubility curve'] },
  { id: 'chem-reactivity', soon: 1, s: 'chemistry', lv: 'o', min: 12, t: 'Reactivity of metals', d: 'React metals with dilute acid and with solutions of other metal salts, and put them in order of reactivity.', kw: ['reactivity series', 'displacement', 'metal', 'more reactive'] },
  { id: 'chem-hydrate', cam: '2 Atoms, molecules and stoichiometry', s: 'chemistry', lv: 'oa', min: 12, t: 'Water of crystallisation', d: 'Heat a hydrated salt to constant mass and work out the number of moles of water of crystallisation.', kw: ['water of crystallisation', 'hydrated', 'anhydrous', 'constant mass', 'crucible'] },
  { id: 'chem-gases', soon: 1, s: 'chemistry', lv: 'o', min: 12, t: 'Making and testing gases', d: 'Prepare hydrogen, oxygen, carbon dioxide, ammonia and chlorine, choose how to collect each one and test it.', kw: ['test for', 'gas', 'lighted splint', 'glowing splint', 'limewater', 'litmus', 'collect'] },
  { id: 'chem-molarvolume', cam: '2 Atoms, molecules and stoichiometry', s: 'chemistry', lv: 'oa', min: 12, t: 'Molar volume of a gas', d: 'React magnesium ribbon with acid, collect the hydrogen and find the volume of one mole of gas.', kw: ['molar volume', 'magnesium ribbon', 'hydrogen', '24 dm', 'gas syringe'] },
  { id: 'chem-clock', cam: '26 Reaction kinetics: orders of reaction', s: 'chemistry', lv: 'a', min: 15, t: 'Iodine clock and order of reaction', d: 'Time an iodine clock reaction at different concentrations and find the order with respect to each reactant.', kw: ['iodine clock', 'order of reaction', 'rate equation', 'initial rate', 'rate constant'] },
  { id: 'chem-organic', cam: 'Organic chemistry: functional group tests', s: 'chemistry', lv: 'a', min: 15, t: 'Organic functional group tests', d: 'Use bromine water, acidified dichromate, 2,4-DNPH, Tollens’ and Fehling’s reagents and the iodoform test to identify an unknown.', kw: ['bromine water', 'tollens', 'fehling', '2,4-dnph', 'iodoform', 'functional group', 'aldehyde', 'ketone', 'alkene'] },
  { id: 'chem-phcurve', cam: '25 Equilibria: pH curves', s: 'chemistry', lv: 'a', min: 15, t: 'pH titration curves', d: 'Follow a titration with a pH meter for strong and weak acids and bases, and choose the right indicator.', kw: ['ph curve', 'ph meter', 'weak acid', 'equivalence point', 'buffer', 'pka'] },
  { id: 'chem-cells', cam: '24 Electrochemistry', s: 'chemistry', lv: 'a', min: 12, t: 'Electrochemical cells', d: 'Join two half-cells with a salt bridge, measure the cell e.m.f. and compare it with standard electrode potentials.', kw: ['half-cell', 'electrode potential', 'salt bridge', 'electrochemical cell', 'standard hydrogen'] },
  { id: 'chem-hess', cam: '5 Chemical energetics: Hess’s law', s: 'chemistry', lv: 'a', min: 12, t: 'Hess’s law: enthalpy of hydration', d: 'Dissolve anhydrous and hydrated copper(II) sulfate, measure the temperature changes and combine them with Hess’s law.', kw: ['hess', 'enthalpy', 'hydration', 'copper sulfate', 'calorimetry', 'energy cycle'] },
  { id: 'chem-back', cam: '2 Atoms, molecules and stoichiometry · Paper 3 titration', s: 'chemistry', lv: 'a', min: 15, t: 'Back titration: purity of limestone', d: 'React limestone with an excess of acid, titrate the acid left over and find the percentage of calcium carbonate.', kw: ['back titration', 'limestone', 'calcium carbonate', 'purity', 'excess acid'] },
  { id: 'chem-faraday', cam: '24 Electrochemistry: electrolysis', s: 'chemistry', lv: 'a', min: 12, t: 'Electrolysis and the Faraday constant', d: 'Electrolyse copper(II) sulfate with copper electrodes, weigh the copper deposited and find the Faraday constant.', kw: ['electrolysis', 'faraday', 'copper', 'cathode', 'charge', 'coulomb'] },
  { id: 'chem-colorimetry', cam: '26 Reaction kinetics: orders of reaction', s: 'chemistry', lv: 'a', min: 15, t: 'Rate by colorimetry: iodine and propanone', d: 'Follow the fading of iodine with a colorimeter and find the order of reaction for each reactant.', kw: ['colorimeter', 'absorbance', 'iodine', 'propanone', 'order of reaction', 'rate equation'] },
  { id: 'chem-buffer', cam: '25 Equilibria: buffer solutions', s: 'chemistry', lv: 'a', min: 12, t: 'Buffer solutions', d: 'Make ethanoic acid and sodium ethanoate buffers, measure their pH and see how they resist added acid and alkali.', kw: ['buffer', 'pH', 'ethanoic acid', 'sodium ethanoate', 'Ka', 'pKa'] },
  { id: 'chem-aspirin', cam: 'Organic chemistry: synthesis and purification', s: 'chemistry', lv: 'a', min: 15, t: 'Preparing aspirin', d: 'Make aspirin from 2-hydroxybenzoic acid, purify it by recrystallisation, and find the yield and the melting point.', kw: ['aspirin', 'recrystallisation', 'yield', 'melting point', 'esterification', 'purification'] },
  { id: 'chem-separation', soon: 1, s: 'chemistry', lv: 'o', min: 12, t: 'Separating mixtures', d: 'Choose and carry out filtration, crystallisation, simple and fractional distillation to separate mixtures.', kw: ['distillation', 'filtration', 'separat', 'mixture', 'condenser', 'residue', 'filtrate'] },

  { id: 'bio-microscope', cam: '1 Cell structure', s: 'biology', lv: 'oa', free: 1, min: 12, t: 'Microscope and magnification', d: 'Focus on a specimen, measure cells with a scale and calculate magnification and actual size.', kw: ['magnification', 'microscope', 'actual size', 'graticule', 'scale bar', 'image size'] },
  { id: 'bio-foodtests', cam: '2 Biological molecules', s: 'biology', lv: 'oa', min: 12, t: 'Food tests', d: 'Test food samples for starch, reducing sugar, protein and fat, and record the colour changes.', kw: ['benedict', 'biuret', 'iodine', 'starch', 'reducing sugar', 'food test', 'emulsion'] },
  { id: 'bio-osmosis', cam: '4 Cell membranes and transport', s: 'biology', lv: 'oa', min: 15, t: 'Osmosis in potato tissue', d: 'Put potato cylinders in sugar solutions, find the percentage change in mass and the point of no change.', kw: ['osmosis', 'potato', 'water potential', 'sucrose', 'percentage change in mass', 'plasmolysis'] },
  { id: 'bio-enzyme', cam: '3 Enzymes', s: 'biology', lv: 'oa', min: 15, t: 'Enzyme activity', d: 'Time how long amylase takes to digest starch at different temperatures or pH values and find the optimum.', kw: ['enzyme', 'amylase', 'catalase', 'optimum', 'denature', 'ph'] },
  { id: 'bio-photosynthesis', cam: '13 Photosynthesis', s: 'biology', lv: 'oa', min: 12, t: 'Rate of photosynthesis', d: 'Count the bubbles from pondweed as you move the lamp and plot the rate against light intensity.', kw: ['photosynthesis', 'pondweed', 'light intensity', 'bubbles', 'elodea', 'limiting factor'] },
  { id: 'bio-potometer', cam: '7 Transport in plants', s: 'biology', lv: 'oa', min: 12, t: 'Transpiration with a potometer', d: 'Measure how fast the bubble moves in a potometer in still air, wind, humidity and darkness.', kw: ['transpiration', 'potometer', 'water uptake', 'humidity', 'stomata'] },
  { id: 'bio-quadrat', cam: '18 Classification, biodiversity and conservation', s: 'biology', lv: 'a', min: 15, t: 'Sampling with quadrats', d: 'Place random quadrats, count the species and calculate Simpson’s index of diversity.', kw: ['quadrat', 'simpson', 'biodiversity', 'sampling', 'transect', 'species'] },
  { id: 'bio-respirometer', cam: '12 Energy and respiration', s: 'biology', lv: 'oa', min: 12, t: 'Respiration with a respirometer', d: 'Measure the oxygen taken up by germinating seeds or small animals at different temperatures.', kw: ['respirometer', 'respiration', 'germinating', 'soda lime', 'oxygen uptake', 'yeast'] },
  { id: 'bio-pulse', s: 'biology', lv: 'o', min: 10, t: 'Exercise and pulse rate', d: 'Measure pulse rate at rest, after exercise and during recovery, and plot how quickly it returns to normal.', kw: ['pulse', 'heart rate', 'exercise', 'recovery', 'breathing rate'] },
  { id: 'bio-diffusion', cam: '4 Cell membranes and transport', s: 'biology', lv: 'oa', min: 12, t: 'Diffusion and surface area', d: 'Time acid diffusing into agar cubes of different sizes and link the time to surface area to volume ratio.', kw: ['diffusion', 'agar', 'surface area to volume', 'cube', 'indicator'] },
  { id: 'bio-leafstarch', s: 'biology', lv: 'o', min: 12, t: 'Testing a leaf for starch', d: 'Destarch a plant, cover part of a leaf, then test it for starch to show that light, chlorophyll and carbon dioxide are needed.', kw: ['destarch', 'variegated', 'starch test', 'chlorophyll', 'leaf', 'ethanol'] },
  { id: 'bio-germination', soon: 1, s: 'biology', lv: 'o', min: 10, t: 'Conditions for germination', d: 'Set up seeds with and without water, oxygen and warmth, and count how many germinate each day.', kw: ['germinat', 'seeds', 'conditions', 'oxygen', 'warmth'] },
  { id: 'bio-reaction', s: 'biology', lv: 'o', min: 8, t: 'Reaction time', d: 'Catch a falling ruler on screen, measure your reaction time and test the effect of practice or caffeine.', kw: ['reaction time', 'ruler drop', 'reflex', 'stimulus', 'response'] },
  { id: 'bio-dcpip', cam: '2 Biological molecules', s: 'biology', lv: 'oa', min: 12, t: 'Vitamin C with DCPIP', d: 'Find how much fruit juice decolourises DCPIP and compare the vitamin C content of different juices.', kw: ['dcpip', 'vitamin c', 'ascorbic', 'fruit juice', 'decolouris'] },
  { id: 'bio-beetroot', cam: '4 Cell membranes and transport', s: 'biology', lv: 'a', min: 12, t: 'Membrane permeability in beetroot', d: 'Heat beetroot discs to different temperatures and measure the pigment that leaks out with a colorimeter.', kw: ['beetroot', 'membrane', 'permeability', 'colorimeter', 'betalain', 'absorbance'] },
  { id: 'bio-mitosis', cam: '5 The mitotic cell cycle', s: 'biology', lv: 'a', min: 12, t: 'Mitosis in a root tip', d: 'Identify the stages of mitosis in a root tip squash, count the cells in each stage and find the mitotic index.', kw: ['mitosis', 'root tip', 'mitotic index', 'prophase', 'metaphase', 'anaphase', 'telophase'] },
  { id: 'bio-genetics', cam: '16 Inheritance', s: 'biology', lv: 'oa', min: 12, t: 'Genetic crosses', d: 'Cross plants or fruit flies, count the offspring, compare with the expected ratio and, at A Level, test it with chi-squared.', kw: ['genetic', 'cross', 'ratio', 'chi-squared', 'phenotype', 'genotype', 'punnett', 'monohybrid', 'dihybrid'] },
  { id: 'bio-stomata', cam: '7 Transport in plants', s: 'biology', lv: 'oa', min: 10, t: 'Counting stomata', d: 'Make a leaf peel, count the stomata in several fields of view and work out the stomatal density.', kw: ['stomata', 'stomatal density', 'epidermis', 'nail varnish', 'guard cell'] },
  { id: 'bio-pigments', cam: '13 Photosynthesis', s: 'biology', lv: 'a', min: 12, t: 'Chromatography of leaf pigments', d: 'Separate the photosynthetic pigments from a leaf extract and identify them from their Rf values.', kw: ['pigment', 'chlorophyll a', 'carotene', 'xanthophyll', 'rf'] },
  { id: 'bio-benedict', cam: '2 Biological molecules: reducing sugars', s: 'biology', lv: 'a', min: 12, t: 'Glucose concentration with Benedict’s and a colorimeter', d: 'Make a calibration curve from glucose standards and use it to find the glucose in unknown samples.', kw: ['benedict', 'glucose', 'colorimeter', 'calibration', 'serial dilution', 'reducing sugar'] },
  { id: 'bio-antibiotic', soon: 1, cam: '10 Infectious diseases: antibiotics', s: 'biology', lv: 'a', min: 12, t: 'Antibiotics and zones of inhibition', d: 'Spread bacteria on agar, add antibiotic discs, incubate and measure the clear zones.', kw: ['antibiotic', 'zone of inhibition', 'agar', 'aseptic', 'bacteria', 'disc diffusion'] },
  { id: 'bio-gel', soon: 1, cam: '19 Genetic technology: gel electrophoresis', s: 'biology', lv: 'a', min: 12, t: 'Gel electrophoresis of DNA', d: 'Load DNA samples, run the gel, measure the bands and use a ladder to find the size of each fragment.', kw: ['gel electrophoresis', 'dna', 'fragment', 'ladder', 'base pairs', 'restriction'] },
  { id: 'bio-hill', soon: 1, cam: '13 Photosynthesis: the light-dependent stage', s: 'biology', lv: 'a', min: 12, t: 'The Hill reaction with DCPIP', d: 'Follow the reduction of DCPIP by chloroplasts at different light intensities with a colorimeter.', kw: ['hill reaction', 'dcpip', 'chloroplast', 'light intensity', 'colorimeter', 'electron acceptor'] },

  { id: 'cs-pseudocode', s: 'cs', lv: 'oa', free: 1, min: 20, t: 'Pseudocode lab', d: 'Write Cambridge-style pseudocode, run it, check it against test data and see the trace table.', kw: ['pseudocode', 'algorithm', 'procedure', 'function', 'array', 'loop', 'program'] },
  { id: 'cs-trace', s: 'cs', lv: 'oa', min: 12, t: 'Trace table drills', d: 'Dry-run an algorithm by hand: fill in the trace table yourself, then check every cell.', kw: ['trace table', 'dry run', 'dry-run'] },
  { id: 'cs-logic', s: 'cs', lv: 'oa', min: 12, t: 'Logic gates and truth tables', d: 'Build a logic circuit from a statement, switch the inputs and complete its truth table.', kw: ['logic gate', 'truth table', 'nand', 'nor', 'xor', 'logic circuit'] },
  { id: 'cs-assembly', s: 'cs', lv: 'a', min: 15, t: 'Assembly language tracer', d: 'Step through assembly language code and watch the accumulator, index register and memory change.', kw: ['assembly', 'accumulator', 'opcode', 'ldm', 'ldd', 'index register'] },
  { id: 'cs-python', s: 'cs', lv: 'oa', min: 20, t: 'Python workspace', d: 'Write and run real Python in the browser, with inputs, output and practical-paper style tasks that check your program.', kw: ['python', 'program code', 'paper 4', 'def ', 'print('] },
  { id: 'cs-sql', s: 'cs', lv: 'oa', min: 12, t: 'SQL query lab', d: 'Write SELECT queries on sample database tables and see the result at once, with exam-style tasks.', kw: ['sql', 'select', 'database', 'query', 'table', 'primary key'] },
  { id: 'cs-binary', s: 'cs', lv: 'oa', min: 10, t: 'Binary, hex and two’s complement', d: 'Flip the bits to convert between binary, denary and hexadecimal, add binary numbers and shift them.', kw: ['binary', 'hexadecimal', 'denary', 'two’s complement', "two's complement", 'overflow', 'logical shift'] },
  { id: 'cs-sorts', s: 'cs', lv: 'oa', min: 12, t: 'Searching and sorting step by step', d: 'Step through linear search, binary search, bubble sort and insertion sort on your own data and count the comparisons.', kw: ['bubble sort', 'binary search', 'linear search', 'insertion sort', 'sorting'] },
  { id: 'cs-adt', s: 'cs', lv: 'a', min: 12, t: 'Stacks, queues and linked lists', d: 'Push, pop, enqueue and insert, and watch the pointers and the arrays change as an exam question would show them.', kw: ['stack', 'queue', 'linked list', 'pointer', 'abstract data type', 'binary tree'] },
  { id: 'cs-flowchart', soon: 1, s: 'cs', lv: 'o', min: 10, t: 'Flowchart tracer', d: 'Follow a flowchart step by step with your own inputs and complete its trace table.', kw: ['flowchart', 'flow chart', 'decision box'] }
];
function cat(id) { return CAT.filter(function (c) { return c.id === id; })[0]; }
/* soon: 1 marks a lab that is planned but whose file is not finished; it is hidden everywhere until the flag is removed */
function live() { return CAT.filter(function (c) { return !c.soon && ON.some(function (l) { return c.lv.indexOf(l) >= 0; }); }); }
function labsFor(k, lv) { return live().filter(function (c) { return c.s === k && c.lv.indexOf(lv) >= 0; }); }

/* ---------- loading experiment files ---------- */
var DEFS = {}, loading = {};
L.add = function (def) { DEFS[def.id] = def; };
L.script = function (file) {
  if (loading[file]) return loading[file];
  return loading[file] = new Promise(function (ok, no) { var s = document.createElement('script'); s.src = BASE + 'labs/' + file + '.js?v=' + (L.VER || 1); s.onload = function () { ok(); }; s.onerror = function () { delete loading[file]; no(new Error('load')); }; document.head.appendChild(s); });
};
function loadDef(id) { if (DEFS[id]) return Promise.resolve(DEFS[id]); return L.script(id).then(function () { if (!DEFS[id]) throw new Error('missing'); return DEFS[id]; }); }

/* ---------- access ---------- */
function store() { try { return JSON.parse(localStorage.getItem('ev_lab_v1') || '{}') || {}; } catch (e) { return {}; } }
function setStore(fn) { try { var s = store(); fn(s); localStorage.setItem('ev_lab_v1', JSON.stringify(s)); } catch (e) {} }
function email() { var u = LV && LV.user && LV.user(); return (u && u.email) || ''; }
function passUntil() { var p = store().pass; return p && p.email === email() && p.until > Date.now() ? p.until : 0; }
/* The plan on this account. kind: subject (one subject, permanent), month, monthplus, season, annual. '' = free. */
var KIND = { subject: 'One subject, permanent', month: 'Monthly', monthplus: 'Monthly with experiments', season: 'Exam session', annual: 'Annual' };
function plan() {
  if (LV && LV.isOwner && LV.isOwner()) return { kind: 'owner' };
  var p = store().pass, u = passUntil();
  if (u) return { kind: KIND[p.kind] ? p.kind : 'month', until: u, subject: p.subject || '' };
  if (LV && LV.isPro && LV.isPro()) return { kind: 'month', pro: true };
  return { kind: '' };
}
var PAGE_LIMIT = 30;
function monthKey() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1); }
/* may this account put its own paper beside a lab of this subject? 'yes', 'free' (the one free paper this month) or 'no' */
function paperRight(k) {
  var p = plan();
  if (p.kind === 'owner' || p.kind === 'month' || p.kind === 'monthplus' || p.kind === 'season' || p.kind === 'annual') return 'yes';
  if (p.kind === 'subject' && p.subject === k) return 'yes';
  return store().freeDoc === monthKey() ? 'no' : 'free';
}
/* how many experiments this account may still create */
function createRoom() {
  var p = plan(), mine = store().mine || [], edu = !!(LV && LV.isEducator && LV.isEducator());
  if (p.kind === 'owner') return { left: 99, max: 99 };
  if (p.kind === 'monthplus') { var m = edu ? 8 : 5; return { left: Math.max(0, m - mine.length), max: m, per: 'in total' }; }
  if (p.kind === 'season') return { left: Math.max(0, 3 - mine.length), max: 3, per: 'in total' };
  if (p.kind === 'annual') { var mk = monthKey(), n = mine.filter(function (x) { return x.made === mk; }).length; return { left: Math.max(0, 2 - n), max: 2, per: 'each month' }; }
  return { left: 0, max: 0 };
}
L.hasPass = function () { return !!(LV && ((LV.isOwner && LV.isOwner()) || (LV.isPro && LV.isPro()) || (LV.isEducator && LV.isEducator()))) || !!passUntil(); };
L.isEducator = function () { return !!(LV && ((LV.isEducator && LV.isEducator()) || (LV.isOwner && LV.isOwner()))); };
function rpc(name, body) {
  if (!LV || !LV.rpc || !LV.hasSession || !LV.hasSession()) return Promise.reject({ setup: true });
  return LV.rpc(name, body || {}).catch(function (e) { var missing = e.status === 404 || e.code === 'PGRST202' || /could not find|schema cache/i.test(e.message || ''); var x = new Error(e.message || 'Something went wrong'); x.setup = missing; throw x; });
}
var passAsked = 0;
L.loadPass = function () {
  if (Date.now() - passAsked < 60000) return; passAsked = Date.now();
  rpc('eduverse_my_lab').then(function (r) { if (Array.isArray(r)) r = r[0]; var kd = '', sj = ''; if (r && typeof r === 'object') { kd = r.kind || ''; sj = r.subject || ''; r = r.until || r.eduverse_my_lab; } var t = r ? Date.parse(r) : 0, had = !!passUntil(); setStore(function (s) { s.pass = { until: t || 0, email: email(), kind: kd, subject: sj }; }); if (!had && t > Date.now() && EV.route.name === 'lab') { EV.toast('🧪 Your Labs plan is active'); EV.render(); } }).catch(function () {});
};
function passLine() {
  var p = plan();
  if (p.kind === 'owner') return 'Everything in Labs is open on your account.';
  if (p.kind === 'subject') return 'You have permanent paper access for ' + ((subj(p.subject) || {}).name || 'one subject') + '.';
  if (p.until) return 'Your Labs plan (' + KIND[p.kind] + ') is active until ' + new Date(p.until).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) + '.';
  if (p.pro) return 'Your EduVerse plan lets you put your own papers beside any lab.';
  return '';
}
function lockHTML(what, why) {
  return '<div class="lbLock"><b>🔒 ' + esc(what) + '</b><span class="muted">' + esc(why || 'Every lab is free, and you can put one past paper beside a lab each month. A Labs plan lets you add as many papers as you like, and some plans let you create your own experiments.') + '</span><div class="row"><a class="btn gold sm" href="#store-labs">See the Labs plans</a><a class="btn sm" href="#lab">All labs</a></div></div>';
}

/* ---------- hub pages ---------- */
function head(eyebrow, h1, sub, crumbs) {
  return '<div class="pageHead">' + (crumbs ? '<div class="lbCrumbs">' + crumbs + '</div>' : '<span class="eyebrow"><b>' + eyebrow + '</b></span>') + '<h1>' + h1 + '</h1>' + (sub ? '<p class="sub">' + sub + '</p>' : '') + '</div>';
}
function crumbs(parts) { var up = ''; parts.forEach(function (p) { if (p[1]) up = p[1]; }); return (up ? '<a class="btn sm" href="' + up + '" style="margin-right:6px">← Back</a>' : '') + parts.map(function (p) { return p[1] ? '<a href="' + p[1] + '">' + esc(p[0]) + '</a>' : '<span>' + esc(p[0]) + '</span>'; }).join('<span aria-hidden="true">›</span>'); }
function hubHome(el) {
  var pl = passLine();
  var h = '<div class="in page">' + head('🧪 Virtual practicals', 'Labs', 'Do the practical before the practical. Set up the apparatus, take your own readings, plot the graph and answer the questions examiners ask. Choose your subject to begin.') +
    '<div class="lbTiles">' + SUBJ.map(function (s) { var n = live().filter(function (c) { return c.s === s.k; }).length; return '<a class="lbTile" href="#lab-' + s.k + '"><span class="ic" aria-hidden="true">' + s.ic + '</span><b>' + esc(s.name) + '</b><span>' + n + ' labs · ' + ON.map(function (l) { return LEVELS[l]; }).join(' and ') + '</span></a>'; }).join('') + '</div>' +
    '<div class="lbBand"><p>' + (pl ? '🧪 <b>' + esc(pl) + '</b>' : '<b>All ' + live().length + ' labs are free.</b> You can put one past paper beside a lab each month. A Labs plan removes that limit.') + '</p>' + (pl ? '' : '<a class="btn gold sm" href="#store-labs">See the Labs plans</a>') + '</div>';
  h += '<h2 class="lbH">Make your own</h2><div class="lbList"><div class="lbCard"><h3>Create your own experiment</h3><p>Design a practical yourself: the aim, the method, the results table and the questions, with an EduVerse simulation attached if you like. It stays in your own list, and you can share it with a link that anyone can open for free.</p><div class="row"><span class="pill gold">' + (createRoom().max ? 'In your plan' : '🔒 Needs a plan with experiments') + '</span></div><div class="row"><a class="btn gold sm" href="#lab-make">Create an experiment</a></div></div></div>';
  el.innerHTML = h + '</div>';
}
function hubSubject(el, s) {
  if (ON.length === 1) return hubList(el, s, ON[0]);
  el.innerHTML = '<div class="in page">' + head('', esc(s.name) + ' labs', 'Which course are you studying?', crumbs([['Labs', '#lab'], [s.name]])) +
    '<div class="lbTiles">' + ON.map(function (lv) { return '<a class="lbTile" href="#lab-' + s.k + '-' + lv + '"><span class="ic" aria-hidden="true">' + (lv === 'o' ? '📘' : '📗') + '</span><b>' + LEVELS[lv] + '</b><span>' + esc(s.codes[lv]) + ' · ' + labsFor(s.k, lv).length + ' labs</span></a>'; }).join('') + '</div></div>';
}
var teacherCache = {};
function hubList(el, s, lv) {
  var pr = paperRight(s.k), pass = pr !== 'no', list = labsFor(s.k, lv);
  function card(c) {
    var open = true;
    return '<div class="lbCard' + (open ? '' : ' lock') + '"><h3>' + esc(c.t) + '</h3><p>' + esc(c.d) + '</p>' + (c.cam || c.edx ? '<div class="row lbSyl">' + sylPills(c) + '</div>' : '') + '<div class="row"><a class="btn sm' + (open ? ' gold' : '') + '" href="#lab-open-' + c.id + '-' + lv + '">' + (open ? 'Open the lab' : 'Preview') + '</a></div></div>';
  }
  var h = '<div class="in page">' + head('', esc(s.name) + ' · ' + LEVELS[lv], esc(s.codes[lv]) + '. Each lab has the method, the apparatus to work with, a results table, a graph and examiner questions.', crumbs([['Labs', '#lab'], [s.name, ON.length === 1 ? '' : '#lab-' + s.k], [LEVELS[lv]]])) +
    '<div class="lbList">' + list.map(card).join('') + '</div>' +
    '<h2 class="lbH">Your own practical</h2><div class="lbList"><div class="lbCard"><h3>Work from a past paper or any question</h3><p>' + (s.k === 'cs' ? 'Open your paper beside the pseudocode editor, or paste the question, and write and test your answer.' : 'Open your paper beside a blank bench: a results table you design, a graph plotter with best-fit line and gradient, a stopwatch and notes. EduVerse suggests the matching simulation.') + '</p><div class="row"><span class="pill gold">' + (pr === 'yes' ? 'In your plan' : pr === 'free' ? '1 free paper this month' : '🔒 Free paper used this month') + '</span></div><div class="row"><a class="btn sm' + (pass ? ' gold' : '') + '" href="#lab-own-' + s.k + '-' + lv + '">' + (pass ? 'Start' : 'Preview') + '</a></div></div></div>' +
    '<h2 class="lbH">Your experiments</h2><div class="lbList" id="lbTeach"></div></div>';
  el.innerHTML = h;
  var ck = s.k + ':' + lv;
  var mine = (store().mine || []).filter(function (m) { return m.subject === s.k && m.level === lv; }), box = $('#lbTeach', el);
  box.innerHTML = mine.length ? mine.map(function (m) { return '<div class="lbCard"><h3>' + esc(m.title) + '</h3><p>Made by you. Saved on this device.</p><div class="row"><a class="btn sm gold" href="#lab-t-' + esc(m.id) + '">Open</a><a class="btn sm" href="#lab-make-' + esc(m.id) + '">Edit</a><button type="button" class="btn sm teal" data-share="' + esc(m.id) + '">Copy share link</button></div></div>'; }).join('') : '<div class="lbCard"><p>You have not made an experiment for this course yet.</p><div class="row"><a class="btn sm' + (createRoom().left ? ' gold' : '') + '" href="#lab-make">' + (createRoom().left ? 'Create an experiment' : '🔒 Create an experiment') + '</a></div></div>';
  box.addEventListener('click', function (e) {
    var bt = e.target.closest('[data-share]'); if (!bt) return;
    var m = (store().mine || []).filter(function (x) { return x.id === bt.dataset.share; })[0]; if (!m) return;
    var link = location.origin + location.pathname + '#lab-x-' + pack({ t: m.title, s: m.subject, l: m.level, b: m.body });
    try { navigator.clipboard.writeText(link).then(function () { EV.toast('Link copied. Anyone with an EduVerse account can open it for free.'); }, function () { showLink(bt, link); }); } catch (x) { showLink(bt, link); }
  });
  function showLink(bt, link) { var i = document.createElement('input'); i.className = 'lbIn'; i.value = link; i.readOnly = true; bt.parentNode.parentNode.appendChild(i); i.select(); }
}
var teacherBodies = {};
/* an experiment packed into a link, so it can be shared without a server */
function pack(o) { return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function unpack(t) { try { var o = JSON.parse(decodeURIComponent(escape(atob(t.replace(/-/g, '+').replace(/_/g, '/'))))); return o && typeof o.t === 'string' && o.b && typeof o.b === 'object' ? o : null; } catch (e) { return null; } }

/* ---------- the lab page frame: title, tools, optional paper pane, then the lab ---------- */
var docUrls = [];
/* which part of each syllabus a lab belongs to: Cambridge topic number and Edexcel IAL core practical */
function sylPills(c) { return (c && c.cam ? '<span class="pill">Cambridge: ' + esc(c.cam) + '</span>' : '') + (c && c.edx ? '<span class="pill">Edexcel IAL: ' + esc(c.edx) + '</span>' : ''); }
function frame(el, o) {
  var pr = paperRight(o.subject), pass = pr !== 'no';
  el.innerHTML = '<div class="in page lbPage"><div class="lbTop"><div class="lbCrumbs">' + crumbs(o.crumbs) + '</div><h1>' + esc(o.title) + '</h1>' + (o.sub ? '<p class="sub">' + esc(o.sub) + '</p>' : '') +
    '<div class="lbBar">' + (o.pills || '') + '<button type="button" class="btn sm" id="lbDocBtn">📄 Put a paper beside the lab' + (pass ? '' : ' 🔒') + '</button>' + (o.method ? '<button type="button" class="btn sm" id="lbMethodBtn" aria-expanded="false">Show the method</button>' : '') + (o.onReset ? '<button type="button" class="btn sm" id="lbResetBtn">Start again</button>' : '') + '</div></div>' +
    '<div class="lbKnovo"><b>✦ Knovo can help</b><button type="button" class="btn sm teal" data-k="0">Explain this practical</button><button type="button" class="btn sm teal" data-k="1">What do I do first?</button><button type="button" class="btn sm teal" data-k="2">Check my results</button><button type="button" class="btn sm teal" data-k="3">Likely exam questions</button></div>' +
    (o.method ? '<div class="lbBox" id="lbMethod" hidden style="margin-bottom:14px">' + o.method + '</div>' : '') +
    '<div class="lbSplit" id="lbSplit"><aside class="lbDoc" id="lbDoc" hidden></aside><div class="lbMain" id="lbMain"></div></div>' +
    '<div class="lbBox" style="margin-top:14px"><h3><span>My notes for this lab</span><button type="button" class="btn sm teal" id="lbAsk">✦ Ask Knovo about this lab</button></h3><textarea class="lbNotes" id="lbNotes" placeholder="Write your conclusion, sources of error and improvements here. Saved on this device."></textarea></div></div>';
  var nk = o.key, notes = $('#lbNotes', el);
  notes.value = (store().notes || {})[nk] || '';
  notes.addEventListener('input', function () { setStore(function (s) { s.notes = s.notes || {}; s.notes[nk] = notes.value.slice(0, 6000); }); });
  $('#lbAsk', el).addEventListener('click', function () { EV.askKnovo('I am doing the "' + o.title + '" practical (' + o.course + ') in the EduVerse lab. ' + (notes.value.trim() ? 'My notes so far: ' + notes.value.trim().slice(0, 600) + '\n\n' : '') + 'Explain what examiners want to see for this practical: the variables, the main sources of error and how to improve accuracy.'); });
  [].forEach.call(el.querySelectorAll('.lbKnovo [data-k]'), function (bt) { bt.addEventListener('click', function () {
    var k = bt.getAttribute('data-k'), intro = 'I am doing the "' + o.title + '" practical (' + o.course + ') in the EduVerse virtual lab. ', tb = el.querySelector('.lbTable'), table = tb ? [].map.call(tb.rows, function (r) { return [].slice.call(r.cells, 0, -1).map(function (c) { var i = c.querySelector('input'); return (i ? i.value : c.textContent).trim(); }).join(' | '); }).join('\n').slice(0, 1800) : '';
    var ask = k === '0' ? 'Explain this practical simply: what it is for, the science behind it, the variables, and what the graph should look like.'
      : k === '1' ? 'Tell me, step by step and briefly, what to do first and what readings to take. Do not give me the results.'
      : k === '2' ? (table && tb.rows.length > 2 ? 'Here is my results table:\n' + table + '\n\nCheck my readings: are there enough, is the range wide enough, are any anomalous, and are the decimal places right? Then tell me how to work out the final answer myself.' : 'I have not taken enough readings yet. Tell me how many readings I need, over what range, and how to record them properly.')
      : 'Give me the questions examiners most often ask about this practical, one at a time, and mark my answers like an examiner.';
    EV.askKnovo(intro + ask);
  }); });
  if (o.method) $('#lbMethodBtn', el).addEventListener('click', function () { var m = $('#lbMethod', el); m.hidden = !m.hidden; this.textContent = m.hidden ? 'Show the method' : 'Hide the method'; this.setAttribute('aria-expanded', String(!m.hidden)); });
  if (o.onReset) $('#lbResetBtn', el).addEventListener('click', function () { o.onReset(); EV.toast('Lab reset'); });
  var doc = $('#lbDoc', el), split = $('#lbSplit', el);
  function closeDoc() { doc.hidden = true; split.classList.remove('on'); }
  function openDoc() {
    if (!pass) { doc.hidden = false; split.classList.add('on'); doc.innerHTML = '<div class="lbDocBar"><b>Paper beside the lab</b><button type="button" class="btn sm" data-x>Close</button></div><div class="lbDocBody"><div class="pad">' + lockHTML('You have used your free paper for this month', 'Free accounts can put one past paper beside a lab each month. A Labs plan lets you add as many as you like, in one subject or in all of them.') + '</div></div>'; doc.querySelector('[data-x]').addEventListener('click', closeDoc); return; }
    doc.hidden = false; split.classList.add('on');
    var sets = practicalSets(o.subject, o.level);
    doc.innerHTML = '<div class="lbDocBar"><b id="lbDocT">Your paper or question</b><button type="button" class="btn sm" data-new hidden>Change</button><button type="button" class="btn sm" data-x>Close</button></div><div class="lbDocBody" id="lbDocBody"></div>';
    doc.querySelector('[data-x]').addEventListener('click', closeDoc);
    var body = $('#lbDocBody', doc), chg = doc.querySelector('[data-new]');
    function chooser() {
      chg.hidden = true; $('#lbDocT', doc).textContent = 'Your paper or question';
      body.innerHTML = '<div class="pad"><label class="field">Open a PDF or a photo from this device<input type="file" id="lbFile" accept="application/pdf,image/*"></label>' +
        (sets.length ? '<label class="field">Or open an EduVerse practice set<select id="lbSet"><option value="">Choose a set…</option>' + sets.map(function (x, i) { return '<option value="' + i + '">' + esc(x.topic + ' · ' + x.paper) + '</option>'; }).join('') + '</select></label>' : '') +
        '<label class="field">Or paste or type the question<textarea id="lbPaste" placeholder="Paste the question here. It stays beside the lab while you work."></textarea></label><div class="row"><button type="button" class="btn sm gold" id="lbPasteGo">Keep this question beside the lab</button></div><p class="small muted" style="margin:0">Your file stays on this device. Nothing is uploaded. A paper can have up to ' + PAGE_LIMIT + ' pages.' + (pr === 'free' ? ' Free accounts can add one paper a month.' : '') + '</p></div>';
      var saved = (store().docs || {})[nk]; if (saved) $('#lbPaste', body).value = saved;
      $('#lbFile', body).addEventListener('change', function () { var f = this.files && this.files[0], inp = this; if (!f) return; pages(f).then(function (n) { if (n > PAGE_LIMIT) { inp.value = ''; EV.toast('That file has ' + n + ' pages. The limit is ' + PAGE_LIMIT + ' pages: open one paper at a time.'); return; } used(); var u = URL.createObjectURL(f); docUrls.push(u); show(f.name, /^image\//.test(f.type) ? '<img src="' + u + '" alt="Your question paper">' : '<iframe src="' + u + '" title="' + esc(f.name) + '"></iframe>'); }); });
      var st = $('#lbSet', body); if (st) st.addEventListener('change', function () { var x = sets[parseInt(this.value, 10)]; if (x) show(x.topic + ' · ' + x.paper, '<iframe src="' + esc(EV.pdfView(x.f)) + '" title="' + esc(x.topic) + '"></iframe>'); });
      $('#lbPasteGo', body).addEventListener('click', function () { var t = $('#lbPaste', body).value.trim(); if (!t) { EV.toast('Paste or type a question first'); return; } used(); setStore(function (s) { s.docs = s.docs || {}; s.docs[nk] = t.slice(0, 8000); }); showText(t); });
    }
    function used() { if (pr === 'free') { setStore(function (s) { s.freeDoc = monthKey(); }); EV.toast('This is your free paper for this month.'); } }
    function show(title, html) { $('#lbDocT', doc).textContent = title; chg.hidden = false; body.innerHTML = html; }
    function showText(t) {
      var sug = suggest(t, o.subject, o.level).filter(function (c) { return c.id !== o.labId; });
      show('Your question', '<div class="lbDocText">' + esc(t) + '</div><div class="lbPlan"><div class="row">' + sug.map(function (c) { return '<a class="btn sm" href="#lab-open-' + c.id + '-' + o.level + '">Matching lab: ' + esc(c.t) + '</a>'; }).join('') + '<button type="button" class="btn sm teal" id="lbPlanGo">✦ Plan this practical with Knovo</button></div><div id="lbPlanOut"></div></div>');
      $('#lbPlanGo', body).addEventListener('click', function () { planWithKnovo(t, o, $('#lbPlanOut', body), this); });
    }
    chg.addEventListener('click', chooser);
    chooser();
    if (o.startText) showText(o.startText);
  }
  $('#lbDocBtn', el).addEventListener('click', function () { if (doc.hidden) openDoc(); else closeDoc(); });
  return { main: $('#lbMain', el), openDoc: openDoc, showText: function (t) { o.startText = t; openDoc(); } };
}
/* EduVerse's own free practice sets for the practical papers of this course */
function practicalSets(k, lv) {
  var s = subj(k), sets = (window.EV_TOPICAL || {})[s.refs[lv]] || [];
  if (k === 'cs') return sets.filter(function (x) { return /2|4/.test(String(x.paper)); }).slice(0, 40);
  return sets.filter(function (x) { return /practical|planning|investigat|experiment|alternative/i.test(x.ptype + ' ' + x.topic); }).slice(0, 40);
}
function suggest(text, k, lv) {
  var t = String(text).toLowerCase();
  return labsFor(k, lv).map(function (c) { var n = 0; (c.kw || []).forEach(function (w) { if (t.indexOf(w) >= 0) n++; }); return { c: c, n: n }; }).filter(function (x) { return x.n > 0; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 2).map(function (x) { return x.c; });
}
function planWithKnovo(text, o, out, btn) {
  btn.disabled = true; out.innerHTML = '<p class="muted small">Knovo is writing your plan…</p>';
  var ask = o.subject === 'cs'
    ? 'A student is about to answer this ' + o.course + ' question in a pseudocode editor. Do not write the full answer. Give a short plan: 1) what the inputs, processing and outputs are, 2) the variables and data structures needed with their data types, 3) numbered steps for the algorithm in plain English, 4) three sets of test data (normal, boundary, erroneous) with the expected output. Under 220 words.\n\nQuestion:\n' + text.slice(0, 3500)
    : 'A student is about to do this ' + o.course + ' practical question in a virtual lab with a results table and a graph plotter. Give a short plan: 1) the independent, dependent and control variables, 2) the apparatus, 3) a numbered method, 4) the results table headings with units, 5) the graph to plot and what its gradient or shape shows, 6) two precautions for accuracy and one safety point. Under 250 words.\n\nQuestion:\n' + text.slice(0, 3500);
  EV.knovoAsk([{ role: 'user', content: ask }], {}).then(function (r) { out.innerHTML = EV.md(r.text || ''); btn.disabled = false; btn.textContent = '✦ Plan it again'; }, function (e) { out.innerHTML = '<p class="lbNote bad">' + esc(EV.knovoErr ? EV.knovoErr(e) : 'Knovo could not be reached. Try again.') + '</p>'; btn.disabled = false; });
}
function methodHTML(d) {
  function list(a, ord) { return a && a.length ? '<' + (ord ? 'ol' : 'ul') + '>' + a.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</' + (ord ? 'ol' : 'ul') + '>' : ''; }
  var h = '<div class="lbMethod">';
  if (d.aim) h += '<div><h4>Aim</h4><p>' + esc(d.aim) + '</p>' + (d.theory ? '<h4 style="margin-top:12px">The idea</h4><p>' + d.theory + '</p>' : '') + '</div>';
  if (d.apparatus && d.apparatus.length) h += '<div><h4>Apparatus</h4>' + list(d.apparatus) + '</div>';
  if (d.method && d.method.length) h += '<div><h4>Method</h4>' + list(d.method, true) + '</div>';
  if (d.safety && d.safety.length) h += '<div><h4>Accuracy and safety</h4>' + list(d.safety) + '</div>';
  return h + '</div>';
}
function pick(v, lv) { return v && typeof v === 'object' && !Array.isArray(v) && (v.o || v.a) ? (v[lv] || v.o || v.a) : v; }

/* ---------- running one EduVerse lab ---------- */
function runLab(el, id, lv, teacher) {
  var c = cat(id), s = c && subj(c.s);
  if (!c || c.soon || c.lv.indexOf(lv) < 0) { el.innerHTML = '<div class="in page"><div class="empty"><b>That lab was not found</b><a class="btn gold sm" href="#lab">All labs</a></div></div>'; return; }
  var open = true, course = s.name + ' ' + s.codes[lv];
  var cr = [['Labs', '#lab'], [s.name, '#lab-' + s.k], [LEVELS[lv], '#lab-' + s.k + '-' + lv], [teacher ? teacher.title : c.t]];
  if (!open) { el.innerHTML = '<div class="in page lbPage"><div class="lbTop"><div class="lbCrumbs">' + crumbs(cr) + '</div><h1>' + esc(c.t) + '</h1><p class="sub">' + esc(c.d) + '</p></div>' + lockHTML('This lab') + '</div>'; return; }
  el.innerHTML = '<div class="in page"><div class="empty"><b>Setting up the lab…</b></div></div>';
  loadDef(id).then(function (def) {
    if (!el.isConnected || EV.route.name !== 'lab') return;
    var d = { aim: pick(def.aim, lv), theory: pick(def.theory, lv), apparatus: pick(def.apparatus, lv), method: pick(def.method, lv), safety: pick(def.safety, lv) };
    if (teacher) { var tb = teacher.body || {}; d = { aim: tb.aim || d.aim, theory: '', apparatus: tb.apparatus && tb.apparatus.length ? tb.apparatus : d.apparatus, method: tb.method && tb.method.length ? tb.method : d.method, safety: tb.safety && tb.safety.length ? tb.safety : d.safety }; }
    var bench = null, F = frame(el, {
      crumbs: cr, title: teacher ? teacher.title : (pick(def.title, lv) || c.t), sub: teacher ? 'By ' + (teacher.teacher || 'an EduVerse educator') + ' · uses the ' + c.t + ' simulation' : c.d, key: (teacher ? 't:' + teacher.id : id) + ':' + lv, labId: id, subject: s.k, level: lv, course: course,
      pills: '<span class="pill teal">' + esc(course) + '</span>' + (def.papers ? '<span class="pill">' + esc(pick(def.papers, lv)) + '</span>' : '') + sylPills(c),
      method: (d.aim || d.method) ? methodHTML(d) : '', onReset: function () { if (bench && bench.reset) bench.reset(); else if (def.reset) def.reset(); }
    });
    var ctx = { level: lv, subject: s.k, course: course, hasPass: true, frame: F, teacher: teacher || null };
    if (def.setup) { bench = L.Bench(def, F.main, ctx); def.setup(bench, ctx); bench.redraw(); EV.cleanup = function () { bench.destroy(); freeDocs(); }; if (teacher && teacher.body && teacher.body.questions && teacher.body.questions.length) bench.questions(teacher.body.questions.map(function (q) { return { q: 'Your teacher asks: ' + q.q, a: q.a }; })); }
    else if (def.mount) { var un = def.mount(F.main, ctx); EV.cleanup = function () { if (typeof un === 'function') un(); freeDocs(); }; }
  }, function () { el.innerHTML = '<div class="in page"><div class="empty"><b>This lab is still being prepared</b><span>Please check back soon.</span><a class="btn gold sm" href="#lab-' + s.k + '-' + lv + '">Other ' + esc(s.name) + ' labs</a></div></div>'; });
}
/* number of pages in a PDF, counted from the file itself; 0 when it cannot be told (images, unusual files) */
function pages(f) { if (!/pdf$/i.test(f.type) && !/\.pdf$/i.test(f.name)) return Promise.resolve(0); return new Promise(function (ok) { var r = new FileReader(); r.onload = function () { var m = String(r.result).match(/\/Type\s*\/Page(?![s\w])/g); ok(m ? m.length : 0); }; r.onerror = function () { ok(0); }; r.readAsBinaryString(f); }); }
function freeDocs() { docUrls.forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) {} }); docUrls = []; }

/* ---------- a blank bench: a table the student designs, a graph plotter, a stopwatch ---------- */
L.dataBench = function (host, key, preset) {
  var st = (store().own || {})[key] || { cols: (preset && preset.columns) || ['x', 'y'], rows: [['', ''], ['', ''], ['', ''], ['', ''], ['', '']], gx: (preset && preset.gx) || 0, gy: (preset && preset.gy != null ? preset.gy : 1), fit: (preset && preset.fit) || 'linear' };
  function save() { setStore(function (s) { s.own = s.own || {}; s.own[key] = st; }); }
  host.innerHTML = '<div class="lbBench"><div class="lbCol"><div class="lbBox"><h3><span>Results table</span></h3><p class="small muted" style="margin:0">Type your own column headings with units, like <b>length / cm</b>. Numbers only in the cells you want on the graph.</p><div class="lbScroll"><table class="lbTable" id="obT"></table></div><div class="lbActions"><button type="button" class="btn sm" id="obRow">Add a row</button><button type="button" class="btn sm" id="obCol">Add a column</button><button type="button" class="btn sm" id="obColX">Remove the last column</button></div></div>' +
    '<div class="lbBox"><h3><span>Stopwatch</span><span class="lbWatch" id="obW">0.00 s</span></h3><div class="lbActions"><button type="button" class="btn sm gold" id="obGo">Start timing</button><button type="button" class="btn sm" id="obR">Reset</button></div></div></div>' +
    '<div class="lbCol"><div class="lbBox"><h3><span>Graph</span></h3><div class="lbControls"><label class="lbCtl"><span>x-axis</span><select id="obX"></select></label><label class="lbCtl"><span>y-axis</span><select id="obY"></select></label><label class="lbCtl"><span>Line</span><select id="obF"><option value="linear">Best-fit straight line</option><option value="origin">Straight line through the origin</option><option value="smooth">Smooth curve through the points</option><option value="none">Points only</option></select></label></div><canvas class="lbGraph" id="obG"></canvas><p class="lbResult" id="obRes"></p></div></div></div>';
  var T = $('#obT', host);
  function table() {
    T.innerHTML = '<tr>' + st.cols.map(function (c, i) { return '<th><input data-h="' + i + '" value="' + esc(c) + '" aria-label="Column ' + (i + 1) + ' heading"></th>'; }).join('') + '<th></th></tr>' + st.rows.map(function (r, i) { return '<tr>' + st.cols.map(function (c, j) { return '<td><input data-c="' + i + '|' + j + '" value="' + esc(r[j] == null ? '' : r[j]) + '" inputmode="decimal" aria-label="' + esc(c) + ' row ' + (i + 1) + '"></td>'; }).join('') + '<td><button type="button" class="x" data-del="' + i + '" aria-label="Delete this row">✕</button></td></tr>'; }).join('');
    ['#obX', '#obY'].forEach(function (id, k) { var sel = $(id, host), v = k ? st.gy : st.gx; sel.innerHTML = st.cols.map(function (c, i) { return '<option value="' + i + '"' + (i === v ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join(''); });
    $('#obF', host).value = st.fit;
  }
  function graph() {
    var pts = []; st.rows.forEach(function (r) { var x = parseFloat(r[st.gx]), y = parseFloat(r[st.gy]); if (isFinite(x) && isFinite(y)) pts.push({ x: x, y: y }); });
    var f = L.plot($('#obG', host), [{ name: '', pts: pts }], { xLabel: st.cols[st.gx], yLabel: st.cols[st.gy], fit: st.fit })[0], res = $('#obRes', host);
    res.innerHTML = f ? 'Gradient = <b>' + L.sig(f.m, 3) + '</b>' + (st.fit === 'origin' ? '' : ', y-intercept = <b>' + L.sig(f.c, 3) + '</b>') + ' (from ' + f.n + ' points). Remember to give the gradient its unit: the y unit divided by the x unit.' : '<span class="muted">' + (pts.length ? 'Add points at three or more different x values to get a best-fit line.' : 'Type numbers into two columns and they are plotted here.') + '</span>';
  }
  T.addEventListener('input', function (e) { var t = e.target; if (t.dataset.h != null) { st.cols[parseInt(t.dataset.h, 10)] = t.value; } else if (t.dataset.c) { var p = t.dataset.c.split('|'); st.rows[parseInt(p[0], 10)][parseInt(p[1], 10)] = t.value; } save(); graph(); });
  T.addEventListener('change', function (e) { if (e.target.dataset.h != null) table(); });
  T.addEventListener('click', function (e) { var x = e.target.closest('[data-del]'); if (x) { st.rows.splice(parseInt(x.dataset.del, 10), 1); save(); table(); graph(); } });
  $('#obRow', host).addEventListener('click', function () { st.rows.push(st.cols.map(function () { return ''; })); save(); table(); });
  $('#obCol', host).addEventListener('click', function () { if (st.cols.length >= 8) return; st.cols.push('column ' + (st.cols.length + 1)); st.rows.forEach(function (r) { r.push(''); }); save(); table(); });
  $('#obColX', host).addEventListener('click', function () { if (st.cols.length <= 2) return; st.cols.pop(); st.rows.forEach(function (r) { r.pop(); }); st.gx = Math.min(st.gx, st.cols.length - 1); st.gy = Math.min(st.gy, st.cols.length - 1); save(); table(); graph(); });
  $('#obX', host).addEventListener('change', function () { st.gx = parseInt(this.value, 10); save(); graph(); });
  $('#obY', host).addEventListener('change', function () { st.gy = parseInt(this.value, 10); save(); graph(); });
  $('#obF', host).addEventListener('change', function () { st.fit = this.value; save(); graph(); });
  var on = false, t0 = 0, raf = 0, W = $('#obW', host), go = $('#obGo', host);
  function tick() { if (!on) return; W.textContent = ((performance.now() - t0) / 1000).toFixed(2) + ' s'; raf = requestAnimationFrame(tick); }
  go.addEventListener('click', function () { on = !on; if (on) { t0 = performance.now(); go.textContent = 'Stop timing'; tick(); } else { go.textContent = 'Start timing'; W.textContent = ((performance.now() - t0) / 1000).toFixed(2) + ' s'; } });
  $('#obR', host).addEventListener('click', function () { on = false; go.textContent = 'Start timing'; W.textContent = '0.00 s'; });
  table(); graph();
  return { reset: function () { st.rows = st.rows.map(function (r) { return r.map(function () { return ''; }); }); save(); table(); graph(); }, destroy: function () { on = false; if (raf) cancelAnimationFrame(raf); } };
};
function runOwn(el, s, lv) {
  var course = s.name + ' ' + s.codes[lv], cr = [['Labs', '#lab'], [s.name, '#lab-' + s.k], [LEVELS[lv], '#lab-' + s.k + '-' + lv], ['Your own practical']];
  if (s.k === 'cs') {
    el.innerHTML = '<div class="in page"><div class="empty"><b>Setting up the editor…</b></div></div>';
    loadDef('cs-pseudocode').then(function (def) { if (!el.isConnected) return; var F = frame(el, { crumbs: cr, title: 'Your own question', sub: 'Open your paper or paste the question, then write and test your answer.', key: 'own:cs:' + lv, subject: 'cs', level: lv, course: course, pills: '<span class="pill teal">' + esc(course) + '</span>' }); var un = def.mount(F.main, { level: lv, subject: 'cs', course: course, hasPass: true, own: true, frame: F }); EV.cleanup = function () { if (typeof un === 'function') un(); freeDocs(); }; F.openDoc(); });
    return;
  }
  var db = null, F = frame(el, { crumbs: cr, title: 'Your own practical', sub: 'Open your paper or paste the question. Design the results table, plot the graph and get the gradient.', key: 'own:' + s.k + ':' + lv, subject: s.k, level: lv, course: course, pills: '<span class="pill teal">' + esc(course) + '</span>', onReset: function () { if (db) db.reset(); } });
  db = L.dataBench(F.main, 'own:' + s.k + ':' + lv); EV.cleanup = function () { db.destroy(); freeDocs(); };
  F.openDoc();
}

/* ---------- teacher-made experiments ---------- */
function getTeacher(id) {
  var loc = (store().mine || []).filter(function (m) { return m.id === id; })[0];
  if (loc) return Promise.resolve({ id: id, title: loc.title, subject: loc.subject, level: loc.level, teacher: 'You', body: loc.body, local: 1 });
  if (teacherBodies[id]) return Promise.resolve(teacherBodies[id]);
  return rpc('eduverse_lab_get', { p_id: id }).then(function (r) { if (Array.isArray(r)) r = r[0]; if (!r) throw new Error('missing'); return r; });
}
function runTeacher(el, id) {
  el.innerHTML = '<div class="in page"><div class="empty"><b>Opening the experiment…</b></div></div>';
  getTeacher(id).then(function (t) {
    if (!el.isConnected || EV.route.name !== 'lab') return;
    var s = subj(t.subject), lv = t.level === 'a' ? 'a' : 'o', b = t.body || {};
    if (!s) throw new Error('missing');
    if (false) { el.innerHTML = '<div class="in page lbPage"><div class="lbTop"><h1>' + esc(t.title) + '</h1><p class="sub">By ' + esc(t.teacher || 'an EduVerse educator') + '</p></div>' + lockHTML('A teacher-made experiment') + '</div>'; return; }
    if (b.base && cat(b.base)) { runLab(el, b.base, cat(b.base).lv.indexOf(lv) >= 0 ? lv : cat(b.base).lv[0], t); return; }
    var course = s.name + ' ' + s.codes[lv], db = null;
    var F = frame(el, { crumbs: [['Labs', '#lab'], [s.name, '#lab-' + s.k], [LEVELS[lv], '#lab-' + s.k + '-' + lv], [t.title]], title: t.title, sub: 'By ' + (t.teacher || 'an EduVerse educator'), key: 't:' + id, subject: s.k, level: lv, course: course, pills: '<span class="pill teal">' + esc(course) + '</span>', method: methodHTML(b), onReset: function () { if (db) db.reset(); } });
    db = L.dataBench(F.main, 't:' + id, { columns: b.columns && b.columns.length >= 2 ? b.columns.slice(0, 8) : null, gx: b.gx, gy: b.gy, fit: b.fit });
    if (b.questions && b.questions.length) { var q = document.createElement('div'); q.className = 'lbBox'; q.style.marginTop = '14px'; q.innerHTML = '<h3><span>Questions from your teacher</span></h3>' + b.questions.map(function (x) { return '<details class="lbQ"><summary>' + esc(x.q) + '</summary><p>' + esc(x.a) + '</p></details>'; }).join(''); F.main.appendChild(q); }
    if (b.video && /^https:\/\//.test(b.video)) { var v = document.createElement('p'); v.style.marginTop = '12px'; v.innerHTML = '<a class="btn sm" target="_blank" rel="noopener" href="' + esc(b.video) + '">▶ Watch your teacher’s video</a>'; F.main.appendChild(v); }
    EV.cleanup = function () { db.destroy(); freeDocs(); };
  }).catch(function () { el.innerHTML = '<div class="in page"><div class="empty"><b>That experiment could not be opened</b><span>It may have been removed, or you may be offline.</span><a class="btn gold sm" href="#lab">All labs</a></div></div>'; });
}
function lines(v) { return String(v || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 30); }
function makeForm(el, editId) {
  var room = createRoom(), editing = !!(editId && (store().mine || []).some(function (m) { return m.id === editId; }));
  if (!editing && !room.left) { el.innerHTML = '<div class="in page lbPage"><div class="lbTop"><div class="lbCrumbs">' + crumbs([['Labs', '#lab'], ['New experiment']]) + '</div><h1>Create your own experiment</h1><p class="sub">Design a practical, keep it in your own list and share it with a link. People you share it with open it for free.</p></div>' + (room.max ? lockHTML('You have made all ' + room.max + ' experiments your plan allows ' + room.per, 'Delete one of your experiments to make room, or wait for next month on the annual plan.') : lockHTML('Creating experiments needs a plan that includes them', 'The monthly plan with experiments, the exam session plan and the annual plan let you create your own experiments and share them by link.')) + '</div>'; return; }
  var old = editId ? ((store().mine || []).filter(function (m) { return m.id === editId; })[0] || (teacherBodies[editId] && teacherBodies[editId].mine ? { id: editId, title: teacherBodies[editId].title, subject: teacherBodies[editId].subject, level: teacherBodies[editId].level, body: teacherBodies[editId].body, remote: 1 } : null)) : null;
  var b = (old && old.body) || {};
  function ta(id, label, val, ph, rows) { return '<label class="field">' + label + '<textarea id="' + id + '" rows="' + (rows || 4) + '" placeholder="' + esc(ph || '') + '">' + esc(val || '') + '</textarea></label>'; }
  el.innerHTML = '<div class="in page">' + head('', old ? 'Edit your experiment' : 'Create an experiment', 'It is saved in your own list for the subject you choose. From there you can copy a link to share it. Write one item per line in the lists.', crumbs([['Labs', '#lab'], [old ? 'Edit experiment' : 'New experiment']])) +
    '<form class="lbForm" id="mkF"><div class="two"><label class="field">Subject<select id="mkS">' + SUBJ.filter(function (s) { return s.k !== 'cs'; }).map(function (s) { return '<option value="' + s.k + '"' + (old && old.subject === s.k ? ' selected' : '') + '>' + esc(s.name) + '</option>'; }).join('') + '</select></label><label class="field">Level<select id="mkL">' + (ON.indexOf('o') >= 0 ? '<option value="o"' + (old && old.level === 'o' ? ' selected' : '') + '>O Level &amp; IGCSE</option>' : '') + '<option value="a"' + (old && old.level === 'a' ? ' selected' : '') + '>A Level</option></select></label></div>' +
    '<label class="field">Title<input id="mkT" maxlength="90" required value="' + esc((old && old.title) || '') + '" placeholder="Example: Finding the density of cooking oil"></label>' +
    ta('mkAim', 'Aim', b.aim, 'What the students find out', 2) + '<div class="two">' + ta('mkApp', 'Apparatus (one per line)', (b.apparatus || []).join('\n'), 'measuring cylinder\nelectronic balance') + ta('mkSafe', 'Accuracy and safety points (one per line)', (b.safety || []).join('\n'), 'Read the meniscus at eye level') + '</div>' +
    ta('mkMeth', 'Method (one step per line)', (b.method || []).join('\n'), 'Place the empty cylinder on the balance and record its mass', 6) +
    '<div class="two">' + ta('mkCols', 'Results table headings with units (one per line, 2 to 8)', (b.columns || []).join('\n'), 'volume / cm³\nmass / g') + '<label class="field">Use an EduVerse simulation (optional)<select id="mkBase"><option value="">No simulation: students type their own readings</option></select><span class="small muted">With a simulation, students get its apparatus with your aim, method and questions.</span></label></div>' +
    ta('mkQ', 'Questions and answers (a question on one line, its answer on the next)', (b.questions || []).map(function (q) { return q.q + '\n' + q.a; }).join('\n'), 'Why must the cylinder be dry at the start?\nWater left inside adds to the mass, so the density is too high.', 6) +
    '<label class="field">Link to your video (optional, must start with https://)<input id="mkV" maxlength="200" value="' + esc(b.video || '') + '" placeholder="https://"></label>' +
    '<div class="row"><button class="btn gold" type="submit">Save my experiment</button>' + (old ? '<button class="btn bad" type="button" id="mkDel">Delete this experiment</button>' : '') + '<a class="btn" href="#lab">Cancel</a></div><p class="small muted" id="mkMsg" style="margin:0"></p></form></div>';
  var selS = $('#mkS', el), selL = $('#mkL', el), base = $('#mkBase', el);
  function fillBase() { var list = labsFor(selS.value, selL.value); base.innerHTML = '<option value="">No simulation: students type their own readings</option>' + list.map(function (c) { return '<option value="' + c.id + '"' + (b.base === c.id ? ' selected' : '') + '>' + esc(c.t) + '</option>'; }).join(''); }
  selS.addEventListener('change', fillBase); selL.addEventListener('change', fillBase); fillBase();
  $('#mkF', el).addEventListener('submit', function (e) {
    e.preventDefault();
    var ql = lines($('#mkQ', el).value), qs = []; for (var i = 0; i + 1 < ql.length; i += 2) qs.push({ q: ql[i].slice(0, 300), a: ql[i + 1].slice(0, 600) });
    var cols = lines($('#mkCols', el).value).slice(0, 8), vid = $('#mkV', el).value.trim();
    var rec = { made: (old && old.made) || monthKey(), id: (old && old.id) || ('loc' + Date.now().toString(36)), title: $('#mkT', el).value.trim().slice(0, 90), subject: selS.value, level: selL.value, body: { aim: $('#mkAim', el).value.trim().slice(0, 600), apparatus: lines($('#mkApp', el).value), safety: lines($('#mkSafe', el).value), method: lines($('#mkMeth', el).value), columns: cols.length >= 2 ? cols : [], base: base.value, questions: qs.slice(0, 12), video: /^https:\/\//.test(vid) ? vid : '' } };
    if (!rec.title) return;
    var msg = $('#mkMsg', el); msg.textContent = 'Saving…';
    (false ? rpc('eduverse_lab_save', { p_id: old && !/^loc/.test(old.id) ? old.id : null, p_subject: rec.subject, p_level: rec.level, p_title: rec.title, p_body: rec.body }) : Promise.reject({ local: true })).then(function (newId) {
      if (Array.isArray(newId)) newId = newId[0]; if (newId && typeof newId === 'object') newId = newId.id || newId.eduverse_lab_save;
      setStore(function (s) { s.mine = (s.mine || []).filter(function (m) { return m.id !== rec.id; }); }); teacherCache = {};
      EV.toast('Published. Students can open it now.'); location.hash = '#lab-' + rec.subject + '-' + rec.level;
    }, function (er) {
      setStore(function (s) { s.mine = (s.mine || []).filter(function (m) { return m.id !== rec.id; }); s.mine.push(rec); s.mine = s.mine.slice(-40); });
      EV.toast(er && er.local ? 'Saved. Find it under “Your experiments”, where you can copy its share link.' : er && er.setup ? 'Saved on this device. Publishing to students opens once the lab database step is done.' : 'Saved on this device. It could not be published: ' + ((er && er.message) || 'try again later'));
      location.hash = '#lab-' + rec.subject + '-' + rec.level;
    });
  });
  var del = $('#mkDel', el); if (del) del.addEventListener('click', function () {
    if (del.dataset.sure !== '1') { del.dataset.sure = '1'; del.textContent = 'Press again to delete for good'; return; }
    setStore(function (s) { s.mine = (s.mine || []).filter(function (m) { return m.id !== old.id; }); }); teacherCache = {};
    if (!/^loc/.test(old.id)) rpc('eduverse_lab_delete', { p_id: old.id }).catch(function () {});
    EV.toast('Experiment deleted'); location.hash = '#lab';
  });
}

/* ---------- route ---------- */
V.lab = function (el, r) {
  var a = String((r && r.arg) || ''), m;
  if (LV && LV.hasSession && LV.hasSession()) L.loadPass();
  if (!a) return hubHome(el);
  if (a === 'make' || /^make-/.test(a)) return makeForm(el, a.slice(5));
  if ((m = /^(?:open|own)-.*-(o|a)$/.exec(a)) && ON.indexOf(m[1]) < 0) return hubHome(el);
  if ((m = /^open-(.+)-(o|a)$/.exec(a))) return runLab(el, m[1], m[2]);
  if ((m = /^own-([a-z]+)-(o|a)$/.exec(a)) && subj(m[1])) return runOwn(el, subj(m[1]), m[2]);
  if ((m = /^x-(.+)$/.exec(a))) { var sh = unpack(m[1]); if (!sh) return hubHome(el); teacherBodies['shared'] = { id: 'shared', title: String(sh.t).slice(0, 90), subject: sh.s, level: sh.l, teacher: 'someone who shared it with you', body: sh.b, local: 1 }; return runTeacher(el, 'shared'); }
  if ((m = /^t-(.+)$/.exec(a))) return runTeacher(el, m[1]);
  if ((m = /^([a-z]+)-(o|a)$/.exec(a)) && subj(m[1])) return hubList(el, subj(m[1]), ON.indexOf(m[2]) >= 0 ? m[2] : ON[0]);
  if (subj(a)) return hubSubject(el, subj(a));
  hubHome(el);
};
/* what the Store shows for the Lab Pass (prices in US dollars) */
L.PLANS = [
  { id: 'lab:subject', t: 'Labs · One subject, permanent', d: 'Put as many of your own past papers as you like beside the labs of one subject of your choice, for good. Up to 30 pages a paper, with Knovo to help on each one.', usd: 2, kind: 'Labs plan' },
  { id: 'lab:month', t: 'Labs · Monthly', d: 'Unlimited past papers beside the labs in every subject for one month. Up to 30 pages a paper, with Knovo to help on each one.', usd: 5, kind: 'Labs plan' },
  { id: 'lab:monthplus', t: 'Labs · Monthly with experiments', d: 'Everything in Monthly, plus create up to 5 of your own experiments and share them by link.', usd: 7, kind: 'Labs plan' },
  { id: 'lab:season', t: 'Labs · Exam session', d: 'Unlimited past papers in every subject for 4 months, and create up to 3 of your own experiments.', usd: 10, kind: 'Labs plan' },
  { id: 'lab:annual', t: 'Labs · Annual', d: 'Unlimited past papers in every subject for 12 months, and create 2 of your own experiments every month.', usd: 15, kind: 'Labs plan' }
];
L.VER = 1;
})();
