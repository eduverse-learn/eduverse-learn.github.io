/* EduVerse · "You are the examiner" · Chemistry
   Written by EduVerse. Original exam-style questions, mark schemes and sample answers (not taken from any past paper).
   The shape of an item is described at the top of data/examiner-physics.js. */
(function () {
  var P = (window.EV_EXAMINER = window.EV_EXAMINER || {});
  P.chemistry = [
    {
      id: "ch01", lv: "o", topic: "Reacting masses", m: 3,
      q: "Calcium carbonate decomposes when heated: CaCO₃ → CaO + CO₂\nCalculate the mass of calcium oxide formed when 25 g of calcium carbonate decomposes completely.\n(Relative atomic masses: Ca = 40, C = 12, O = 16)",
      pts: [
        "Relative formula masses: CaCO₃ = 100 and CaO = 56",
        "Moles of CaCO₃ = 25 ÷ 100 = 0.25",
        "Mass of CaO = 0.25 × 56 = 14 g"
      ],
      s: [
        {
          a: "Mr of CaCO₃ = 40 + 12 + 48 = 100\nMr of CaO = 40 + 16 = 56\nmoles of CaCO₃ = 25 ÷ 100 = 0.25\n1 : 1 ratio, so moles of CaO = 0.25\nmass of CaO = 0.25 × 56 = 14 g",
          g: [1, 1, 1],
          w: [
            "Both formula masses are correct.",
            "25 ÷ 100 = 0.25 mol.",
            "0.25 × 56 = 14 g, with the 1 : 1 ratio shown."
          ],
          t: "full", l: "Mass to moles, use the ratio, moles back to mass."
        },
        {
          a: "CaCO₃ = 100, CaO = 56\nmoles = 25 ÷ 100 = 0.25\nmass of CaO = 0.25 × 100 = 25 g",
          g: [1, 1, 0],
          w: [
            "Both formula masses are correct.",
            "The moles are correct.",
            "The moles were multiplied by the formula mass of CaCO₃ instead of CaO, so 25 g is wrong."
          ],
          t: "method", l: "Two correct steps keep their marks when the third step slips."
        },
        {
          a: "25 g, because mass is conserved in a reaction so the mass stays the same.",
          g: [0, 0, 0],
          w: [
            "No formula masses are worked out.",
            "No moles are worked out.",
            "25 g is the mass of CaO and CO₂ together: the carbon dioxide escapes as a gas."
          ],
          t: "wrong", l: "'Calculate' needs a calculation: a sentence of reasoning cannot replace it."
        }
      ]
    },
    {
      id: "ch02", lv: "o", topic: "Rates of reaction", m: 3,
      q: "Explain, in terms of particles, why a reaction goes faster when the temperature is raised.",
      pts: [
        "The particles have more kinetic energy (move faster)",
        "The particles collide more often",
        "More of the collisions have the activation energy or more (more collisions are successful)"
      ],
      s: [
        {
          a: "At a higher temperature the particles have more energy, so there are more collisions and the reaction is faster.",
          g: [1, 0, 0],
          w: [
            "'More energy' is accepted for the first mark.",
            "'More collisions' is not enough: the mark needs more often (more in each second).",
            "Nothing about collisions having enough energy to react."
          ],
          t: "vague", l: "Write 'collide more often', never just 'more collisions'."
        },
        {
          a: "The particles gain kinetic energy and move faster. They collide more frequently, and a bigger share of the collisions have energy equal to or above the activation energy, so there are more successful collisions each second.",
          g: [1, 1, 1],
          w: [
            "Kinetic energy and speed are both stated.",
            "'More frequently' means more often.",
            "The activation energy is named and linked to successful collisions."
          ],
          t: "full", l: "Rate answers need two ideas: how often particles collide and how many collisions succeed."
        },
        {
          a: "The particles move faster, so they collide with each other more often.",
          g: [1, 1, 0],
          w: [
            "Moving faster earns the first mark.",
            "'More often' earns the second.",
            "The activation energy idea is missing: this is the main reason and it is worth its own mark."
          ],
          t: "partial", l: "For temperature, always add: more particles have the activation energy."
        }
      ]
    },
    {
      id: "ch03", lv: "o", topic: "Giant covalent structures", m: 3,
      q: "Explain why diamond has a very high melting point.",
      pts: [
        "Diamond has a giant covalent structure (a giant lattice of carbon atoms)",
        "Strong covalent bonds between the carbon atoms (each atom is bonded to four others)",
        "A very large amount of energy is needed to break these many bonds"
      ],
      s: [
        {
          a: "Diamond has strong intermolecular forces between its molecules, which need a lot of energy to overcome.",
          g: [0, 0, 1],
          w: [
            "Diamond is not made of molecules: the mark needs a giant covalent structure.",
            "'Intermolecular forces' is the wrong term: the forces in diamond are covalent bonds between atoms.",
            "A lot of energy being needed is the idea for the last mark."
          ],
          t: "term", l: "One wrong word (intermolecular) can lose the bonding marks: choose the term with care."
        },
        {
          a: "Diamond is a giant covalent structure. Every carbon atom is joined to four other carbon atoms by strong covalent bonds. To melt it, a huge number of these bonds have to be broken, and that takes a very large amount of energy.",
          g: [1, 1, 1],
          w: [
            "Giant covalent structure is named.",
            "Strong covalent bonds between carbon atoms, four for each atom.",
            "Breaking many bonds needs a very large amount of energy."
          ],
          t: "full", l: "Structure, bonding, energy: the three parts of every melting point answer."
        },
        {
          a: "Diamond has a giant structure of carbon atoms held together by strong covalent bonds, so it is very hard to melt.",
          g: [1, 1, 0],
          w: [
            "A giant structure of carbon atoms with covalent bonds is the giant covalent structure.",
            "Strong covalent bonds between the carbon atoms is correct.",
            "'Very hard to melt' repeats the question: the mark needs the energy to break the bonds."
          ],
          t: "repeat", l: "'Hard to melt' is the question again: say what the energy is needed for."
        }
      ]
    },
    {
      id: "ch04", lv: "o", topic: "Testing for ions", m: 2,
      q: "Describe a test for chloride ions in a solution, and give the result of the test.",
      pts: [
        "Add aqueous silver nitrate (acidified with dilute nitric acid)",
        "A white precipitate forms"
      ],
      s: [
        {
          a: "Add dilute nitric acid and then silver nitrate solution. A white precipitate is seen.",
          g: [1, 1],
          w: [
            "The acid and the silver nitrate are both named.",
            "White precipitate is the correct result."
          ],
          t: "full", l: "A test answer has two halves: what you add and what you see."
        },
        {
          a: "Add silver nitrate solution. A precipitate forms.",
          g: [1, 0],
          w: [
            "Silver nitrate is the right reagent.",
            "The colour is missing: several ions give a precipitate, and only white shows chloride."
          ],
          t: "precise", l: "For a precipitate, the colour is the result."
        },
        {
          a: "Add sodium hydroxide solution and the solution turns white.",
          g: [0, 0],
          w: [
            "Sodium hydroxide is used to test for metal ions, not for chloride.",
            "The result does not belong to the chloride test, and a solution cannot 'turn white': a solid precipitate forms."
          ],
          t: "wrong", l: "Learn each test as a pair: the reagent and its result."
        }
      ]
    },
    {
      id: "ch05", lv: "o", topic: "Alkanes and alkenes", m: 3,
      q: "Ethane and ethene are both colourless gases. Describe a chemical test to tell them apart. Give the result of the test for each gas.",
      pts: [
        "Add bromine water (aqueous bromine)",
        "Ethene: the bromine water changes from orange (or brown) to colourless",
        "Ethane: the bromine water stays orange (no change)"
      ],
      s: [
        {
          a: "Shake each gas with bromine water. With ethene it goes clear. With ethane there is no change.",
          g: [1, 0, 1],
          w: [
            "Bromine water is the right reagent.",
            "'Clear' is not a colour: bromine water is already clear. The mark needs colourless.",
            "'No change' is accepted for ethane."
          ],
          t: "term", l: "Clear means see-through. Colourless means no colour. Examiners want colourless."
        },
        {
          a: "Use bromine water. Ethene is unsaturated because it has a double bond, and ethane is saturated.",
          g: [1, 0, 0],
          w: [
            "Bromine water is the right reagent.",
            "No result is given for ethene: the theory is true but it is not what you would see.",
            "No result is given for ethane."
          ],
          t: "command", l: "'Give the result' means what you would see, not why it happens."
        },
        {
          a: "Bubble each gas through bromine water. Ethene turns it from orange to colourless. With ethane the bromine water stays orange.",
          g: [1, 1, 1],
          w: [
            "Bromine water is the right reagent.",
            "Orange to colourless is the full result for ethene.",
            "Staying orange is the result for ethane."
          ],
          t: "full", l: "Give a result for each substance the question names."
        }
      ]
    },
    {
      id: "ch06", lv: "o", topic: "Titration calculations", m: 3,
      q: "25.0 cm³ of sodium hydroxide solution is exactly neutralised by 20.0 cm³ of hydrochloric acid of concentration 0.100 mol/dm³.\nNaOH + HCl → NaCl + H₂O\nCalculate the concentration of the sodium hydroxide solution in mol/dm³.",
      pts: [
        "Moles of HCl = 0.100 × 20.0 ÷ 1000 = 0.00200",
        "Moles of NaOH = 0.00200 (1 : 1 ratio)",
        "Concentration of NaOH = 0.00200 ÷ 0.0250 = 0.0800 mol/dm³"
      ],
      s: [
        {
          a: "moles HCl = 0.100 × 0.0200 = 0.00200 mol\nratio is 1 : 1 so moles NaOH = 0.00200 mol\nconcentration = 0.00200 × 0.0250 = 0.00005 mol/dm³",
          g: [1, 1, 0],
          w: [
            "The moles of acid are correct (20.0 cm³ is 0.0200 dm³).",
            "The 1 : 1 ratio is used.",
            "Moles should be divided by the volume, not multiplied: the answer is 0.0800 mol/dm³."
          ],
          t: "method", l: "Concentration is moles ÷ volume. Check the last step as carefully as the first."
        },
        {
          a: "moles of HCl = 0.100 × 20.0 ÷ 1000 = 0.00200 mol\nI think the NaOH is also 0.100 mol/dm³ because it is a 1 : 1 reaction.",
          g: [1, 0, 0],
          w: [
            "The moles of acid are correct.",
            "The 1 : 1 ratio is about moles, and the moles of NaOH are never stated.",
            "The ratio does not make the concentrations equal, because the two volumes are different."
          ],
          t: "wrong", l: "A 1 : 1 ratio means equal moles, not equal concentrations."
        },
        {
          a: "n(HCl) = 0.100 × 20.0 ÷ 1000 = 0.00200\nn(NaOH) = 0.00200\nc(NaOH) = 0.00200 ÷ (25.0 ÷ 1000) = 0.0800 mol/dm³",
          g: [1, 1, 1],
          w: [
            "Moles of acid are correct.",
            "Moles of alkali follow from the 1 : 1 ratio.",
            "Dividing by 0.0250 dm³ gives 0.0800 mol/dm³."
          ],
          t: "full", l: "Three lines: moles of the known, moles of the unknown, concentration."
        }
      ]
    },
    {
      id: "ch07", lv: "o", topic: "Group I", m: 3,
      q: "Explain why the Group I metals become more reactive going down the group.",
      pts: [
        "Going down, the atoms are larger (more electron shells), so the outer electron is further from the nucleus",
        "The attraction between the nucleus and the outer electron is weaker",
        "The outer electron is lost more easily"
      ],
      s: [
        {
          a: "Going down the group the atoms have more shells, so the outer electron is lost more easily.",
          g: [1, 0, 1],
          w: [
            "More shells is the first point.",
            "It jumps over the reason: the weaker attraction from the nucleus is not stated.",
            "Losing the outer electron more easily is the last point."
          ],
          t: "partial", l: "Do not skip the middle step of an explanation: each link is a mark."
        },
        {
          a: "Down the group the atoms get bigger, so the nucleus holds the outer electron more strongly and it is lost more easily.",
          g: [1, 0, 0],
          w: [
            "The atoms getting bigger is the first point.",
            "It is the other way round: a bigger atom holds its outer electron less strongly.",
            "'Held more strongly' and 'lost more easily' cannot both be true, so this mark cannot be given."
          ],
          t: "contra", l: "Read your sentence back: if two parts of it disagree, the examiner cannot give the mark."
        },
        {
          a: "Down the group each atom has more electron shells, so the outer electron is further away from the nucleus. The pull of the nucleus on that electron is weaker, so the atom gives the electron away more easily when it reacts.",
          g: [1, 1, 1],
          w: [
            "More shells and further from the nucleus.",
            "A weaker pull from the nucleus.",
            "The electron is given away more easily."
          ],
          t: "full", l: "Bigger atom, weaker pull, easier to lose the electron."
        }
      ]
    },
    {
      id: "ch08", lv: "o", topic: "Electrolysis", m: 2,
      q: "Explain why solid sodium chloride does not conduct electricity but molten sodium chloride does.",
      pts: [
        "In the solid the ions are held in fixed positions (they cannot move)",
        "When molten the ions are free to move"
      ],
      s: [
        {
          a: "In solid sodium chloride the ions are fixed in place. When it melts the electrons are free to move and carry the current.",
          g: [1, 0],
          w: [
            "Ions fixed in place is correct for the solid.",
            "It is the ions that move in molten sodium chloride, not electrons."
          ],
          t: "term", l: "Ions carry the charge in a molten salt. Electrons carry it in a metal."
        },
        {
          a: "In the solid the ions are held tightly in a lattice and cannot move. When it is melted the ions can move about, so they can carry the charge.",
          g: [1, 1],
          w: [
            "Ions that cannot move in the solid.",
            "Ions that can move when molten."
          ],
          t: "full", l: "Name the particle that moves: here it is the ion."
        },
        {
          a: "Solid sodium chloride has no free electrons, but when it melts it gets free electrons, so it conducts.",
          g: [0, 0],
          w: [
            "The solid does not conduct because its ions cannot move: electrons are not the reason.",
            "Melting does not free any electrons: it frees the ions."
          ],
          t: "term", l: "Do not borrow the metal explanation (free electrons) for a salt."
        }
      ]
    },
    {
      id: "ch09", lv: "a", topic: "Enthalpy definitions", m: 2,
      q: "Define the term standard enthalpy change of formation.",
      pts: [
        "The enthalpy change when one mole of a compound is formed from its elements",
        "With all substances in their standard states, under standard conditions"
      ],
      s: [
        {
          a: "The energy change when 1 mole of a substance is made from its elements.",
          g: [1, 0],
          w: [
            "One mole, formed from its elements: this part is complete.",
            "'Standard' is in the term being defined, and nothing explains it: standard states and conditions are missing."
          ],
          t: "partial", l: "In a definition, every word of the term needs to be explained, 'standard' included."
        },
        {
          a: "It is the enthalpy change of a reaction that forms a compound.",
          g: [0, 0],
          w: [
            "No 'one mole' and no 'from its elements'.",
            "Nothing about standard states or conditions."
          ],
          t: "vague", l: "Definitions are learned word for word: a rough idea scores nothing."
        },
        {
          a: "The enthalpy change when one mole of a compound is formed from its elements, with every substance in its standard state, under standard conditions.",
          g: [1, 1],
          w: [
            "One mole of a compound from its elements.",
            "Standard states and standard conditions are both there."
          ],
          t: "full", l: "One mole, from its elements, standard states: three things to check."
        }
      ]
    },
    {
      id: "ch10", lv: "a", topic: "Bond energies", m: 4,
      q: "CH₄ + 2O₂ → CO₂ + 2H₂O\nUse the bond energies to calculate the enthalpy change of this reaction.\nBond energies in kJ/mol: C–H 410, O=O 496, C=O 805, O–H 460",
      pts: [
        "Energy to break bonds = (4 × 410) + (2 × 496) = 2632 kJ",
        "Energy released making bonds = (2 × 805) + (4 × 460) = 3450 kJ",
        "Enthalpy change = bonds broken − bonds made",
        "−818 kJ/mol (the negative sign is needed)"
      ],
      s: [
        {
          a: "Bonds broken: 4 × 410 + 2 × 496 = 2632\nBonds made: 2 × 805 + 4 × 460 = 3450\nΔH = 3450 − 2632 = 818 kJ/mol",
          g: [1, 1, 0, 0],
          w: [
            "The energy to break the bonds is correct.",
            "The energy from making the bonds is correct.",
            "The subtraction is the wrong way round: it should be broken minus made.",
            "The reaction is exothermic, so the answer must be −818: the sign is part of the answer."
          ],
          t: "wrong", l: "An enthalpy change without its sign is a different answer."
        },
        {
          a: "Bonds broken = 410 + 496 = 906\nBonds made = 805 + 460 = 1265\nΔH = 906 − 1265 = −359 kJ/mol",
          g: [0, 0, 1, 0],
          w: [
            "The number of each bond was ignored: there are four C–H and two O=O bonds.",
            "There are two C=O and four O–H bonds.",
            "Broken minus made is the right method and earns its mark.",
            "−359 is not the correct value."
          ],
          t: "method", l: "Count every bond in the equation before you add."
        },
        {
          a: "Bonds broken: 4(C–H) + 2(O=O) = 1640 + 992 = 2632 kJ\nBonds made: 2(C=O) + 4(O–H) = 1610 + 1840 = 3450 kJ\nΔH = 2632 − 3450 = −818 kJ/mol",
          g: [1, 1, 1, 1],
          w: [
            "2632 kJ is correct.",
            "3450 kJ is correct.",
            "Broken minus made.",
            "−818 kJ/mol, with the sign."
          ],
          t: "full", l: "Broken minus made, and keep the sign."
        }
      ]
    },
    {
      id: "ch11", lv: "a", topic: "Intermolecular forces", m: 3,
      q: "Water (H₂O) boils at 100 °C. Hydrogen sulfide (H₂S) boils at −60 °C. Explain why water has the higher boiling point.",
      pts: [
        "Water has hydrogen bonds between its molecules",
        "Hydrogen sulfide has only weaker forces between its molecules (no hydrogen bonding)",
        "More energy is needed to overcome the stronger forces between water molecules"
      ],
      s: [
        {
          a: "Water molecules are joined to each other by hydrogen bonds. These are strong, so it takes more energy to separate the molecules.",
          g: [1, 0, 1],
          w: [
            "Hydrogen bonds between water molecules.",
            "Hydrogen sulfide is never mentioned: a comparison needs both substances.",
            "More energy to separate the molecules."
          ],
          t: "partial", l: "A 'why is A higher than B' question needs a sentence about B as well."
        },
        {
          a: "Water has hydrogen bonds. The O–H bonds in water are stronger than the S–H bonds in hydrogen sulfide, so more energy is needed to break them when it boils.",
          g: [1, 0, 0],
          w: [
            "Water having hydrogen bonds is stated.",
            "This compares the bonds inside the molecules, not the forces between them.",
            "Boiling does not break O–H bonds: the molecules stay whole and only move apart."
          ],
          t: "wrong", l: "Boiling separates molecules from each other: no covalent bond breaks."
        },
        {
          a: "There are hydrogen bonds between water molecules because oxygen is very electronegative. Sulfur is not electronegative enough, so hydrogen sulfide has only weaker forces between its molecules. More energy is needed to overcome the hydrogen bonds, so water boils at a higher temperature.",
          g: [1, 1, 1],
          w: [
            "Hydrogen bonds between water molecules.",
            "Only weaker forces in hydrogen sulfide.",
            "More energy to overcome the hydrogen bonds."
          ],
          t: "full", l: "Name the force in each substance, then compare the energy needed."
        }
      ]
    },
    {
      id: "ch12", lv: "a", topic: "Equilibrium", m: 2,
      q: "N₂(g) + 3H₂(g) ⇌ 2NH₃(g)\nState and explain the effect of increasing the pressure on the yield of ammonia at equilibrium.",
      pts: [
        "The yield of ammonia increases (the equilibrium position moves to the right)",
        "Because there are fewer gas molecules on the right-hand side (2 moles compared with 4)"
      ],
      s: [
        {
          a: "The yield goes up, because at high pressure the particles collide more often so ammonia is made faster.",
          g: [1, 0],
          w: [
            "The yield increasing is correct.",
            "This explains the rate, not the yield: the mark needs fewer gas molecules on the right."
          ],
          t: "wrong", l: "Rate is how fast. Yield is how much. They have different explanations."
        },
        {
          a: "Increasing the pressure moves the equilibrium to the left, so the yield of ammonia increases.",
          g: [0, 0],
          w: [
            "'To the left' and 'more ammonia' cannot both be true, because ammonia is on the right. An examiner does not pick the correct half for you.",
            "No reason is given: nothing about the number of gas molecules on each side."
          ],
          t: "contra", l: "When two parts of an answer disagree, neither part earns the mark."
        },
        {
          a: "The position of equilibrium moves to the right, so the yield of ammonia increases. This is because there are 4 moles of gas on the left but only 2 on the right, and the system moves to the side with fewer gas molecules.",
          g: [1, 1],
          w: [
            "Moves right, so more ammonia.",
            "4 moles of gas against 2 is the reason."
          ],
          t: "full", l: "State the direction, then count the gas molecules on each side."
        }
      ]
    }
  ];
  if (window.EV && EV.examiner && EV.examiner.loaded) EV.examiner.loaded("chemistry");
})();
