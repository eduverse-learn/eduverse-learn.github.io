/* EduVerse · "You are the examiner" · Biology
   Written by EduVerse. Original exam-style questions, mark schemes and sample answers (not taken from any past paper).
   The shape of an item is described at the top of data/examiner-physics.js. */
(function () {
  var P = (window.EV_EXAMINER = window.EV_EXAMINER || {});
  P.biology = [
    {
      id: "bi01", lv: "o", topic: "Osmosis", m: 3,
      q: "A strip of potato is left in a concentrated sugar solution. After 30 minutes the strip is shorter and feels soft. Explain why.",
      pts: [
        "Water leaves the potato cells by osmosis",
        "Because the solution outside is more concentrated than the cell contents (it has a lower water potential)",
        "The cells lose volume and become flaccid, so the strip shrinks and softens"
      ],
      s: [
        {
          a: "The water goes out of the potato because the outside has much more sugar in it than the inside of the potato.",
          g: [0, 1, 0],
          w: [
            "Water going out is right, but the process is never named: the mark needs osmosis.",
            "The outside having more sugar is the more concentrated solution.",
            "Nothing is said about what happens to the cells."
          ],
          t: "term", l: "Name the process. Water moving across a membrane is osmosis, and the word carries the mark."
        },
        {
          a: "Water moves out of the potato cells by osmosis, through their partially permeable membranes. This is because the sugar solution has a lower water potential than the cell sap. The cells lose water, shrink and become flaccid, which makes the strip shorter and soft.",
          g: [1, 1, 1],
          w: [
            "Water leaving by osmosis.",
            "The lower water potential outside is the reason.",
            "Flaccid cells are linked to the strip being shorter and soft."
          ],
          t: "full", l: "Process, direction and reason, then the effect on the cells."
        },
        {
          a: "Osmosis happens. Water moves out of the cells of the potato, so the cells become flaccid and the potato goes soft.",
          g: [1, 0, 1],
          w: [
            "Osmosis is named and the water moves out of the cells.",
            "It never says why the water moves out: nothing compares the two concentrations.",
            "Flaccid cells explain the softness."
          ],
          t: "partial", l: "Always say why the water moves: compare the two sides of the membrane."
        }
      ]
    },
    {
      id: "bi02", lv: "o", topic: "Enzymes", m: 3,
      q: "An enzyme works well at 37 °C. Explain why it stops working when it is heated to 70 °C.",
      pts: [
        "The enzyme is denatured",
        "The shape of its active site changes",
        "The substrate no longer fits the active site"
      ],
      s: [
        {
          a: "The high temperature kills the enzyme, so it cannot do its job any more.",
          g: [0, 0, 0],
          w: [
            "Enzymes are not alive, so they cannot be killed: the word needed is denatured.",
            "Nothing about the active site.",
            "Nothing about the substrate."
          ],
          t: "term", l: "Enzymes are molecules, not living things: they are denatured, never killed."
        },
        {
          a: "The enzyme is denatured because its active site changes shape.",
          g: [1, 1, 0],
          w: [
            "Denatured is the correct term.",
            "The active site changing shape is stated.",
            "It does not finish: the substrate can no longer fit."
          ],
          t: "partial", l: "Carry the explanation to the end: what can the enzyme no longer do?"
        },
        {
          a: "At 70 °C the enzyme denatures. The bonds holding its shape break, so the active site is no longer the right shape and the substrate molecule cannot fit into it.",
          g: [1, 1, 1],
          w: [
            "The enzyme is said to denature.",
            "The active site loses its shape.",
            "The substrate cannot fit."
          ],
          t: "full", l: "Denatured, active site changes shape, substrate cannot fit."
        }
      ]
    },
    {
      id: "bi03", lv: "o", topic: "Respiration", m: 2,
      q: "Write the word equation for aerobic respiration.",
      pts: [
        "Glucose and oxygen on the left (the substances used)",
        "Carbon dioxide and water on the right (the substances made)"
      ],
      n: "Ignore 'energy' written on the right-hand side.",
      s: [
        {
          a: "glucose + oxygen → carbon dioxide + water (+ energy released)",
          g: [1, 1],
          w: [
            "Glucose and oxygen are on the left.",
            "Carbon dioxide and water are on the right. Adding 'energy released' does no harm."
          ],
          t: "full", l: "Two substances in, two substances out."
        },
        {
          a: "carbon dioxide + water → glucose + oxygen",
          g: [0, 0],
          w: [
            "This is the equation for photosynthesis: carbon dioxide and water are used there, not in respiration.",
            "Glucose and oxygen are the substances used in respiration, not the ones made."
          ],
          t: "wrong", l: "Respiration is photosynthesis backwards: check which way round you have written it."
        },
        {
          a: "glucose + oxygen → carbon dioxide + energy",
          g: [1, 0],
          w: [
            "Glucose and oxygen are on the left.",
            "Water is missing. Energy is not a substance, so it cannot take the place of water."
          ],
          t: "partial", l: "Energy is released, but it is not one of the two products the mark needs."
        }
      ]
    },
    {
      id: "bi04", lv: "o", topic: "Blood", m: 3,
      q: "Explain how a red blood cell is adapted to carry oxygen.",
      pts: [
        "Contains haemoglobin, which joins with (carries) oxygen",
        "Has no nucleus, so there is more room for haemoglobin",
        "Biconcave shape gives a large surface area, so oxygen diffuses in and out quickly"
      ],
      n: "Each mark needs the feature and what it does.",
      s: [
        {
          a: "It has haemoglobin that carries the oxygen. It is also biconcave and has no nucleus.",
          g: [1, 0, 0],
          w: [
            "Haemoglobin is linked to carrying oxygen.",
            "'No nucleus' is only named: it does not say that this leaves more room for haemoglobin.",
            "'Biconcave' is only named: nothing about surface area or diffusion."
          ],
          t: "list", l: "For 'explain', every feature needs its 'so that'."
        },
        {
          a: "Red blood cells contain haemoglobin to carry oxygen round the body. They have no nucleus so that more haemoglobin can fit inside. They are also very small.",
          g: [1, 1, 0],
          w: [
            "Haemoglobin carries oxygen.",
            "No nucleus is linked to more haemoglobin.",
            "'Very small' is not the shape and is not linked to anything."
          ],
          t: "partial", l: "Two explained features earn two marks: a third fact with no reason adds nothing."
        },
        {
          a: "The cell is full of haemoglobin, which binds to oxygen. It has no nucleus, so there is space for more haemoglobin. Its biconcave disc shape gives it a large surface area for its volume, so oxygen can diffuse in and out faster.",
          g: [1, 1, 1],
          w: [
            "Haemoglobin binds oxygen.",
            "No nucleus means more space for haemoglobin.",
            "The shape is linked to surface area and faster diffusion."
          ],
          t: "full", l: "Feature, then what it does: three times."
        }
      ]
    },
    {
      id: "bi05", lv: "o", topic: "Inheritance", m: 4,
      q: "In pea plants the allele for tall (T) is dominant to the allele for dwarf (t). Two heterozygous plants are crossed. Use a genetic diagram to work out the expected ratio of tall plants to dwarf plants in the offspring.",
      pts: [
        "Parent genotypes: Tt and Tt",
        "Gametes: T and t from each parent",
        "Offspring genotypes: TT, Tt, Tt, tt",
        "Ratio: 3 tall to 1 dwarf"
      ],
      s: [
        {
          a: "Tt × Tt\nOffspring: TT, Tt, Tt, tt\nRatio 1 : 2 : 1",
          g: [1, 0, 1, 0],
          w: [
            "Both parents are Tt.",
            "The gametes are not shown, and the question asked for a genetic diagram.",
            "The four offspring genotypes are correct.",
            "1 : 2 : 1 is the ratio of genotypes: the question asked for tall to dwarf, which is 3 : 1."
          ],
          t: "command", l: "Give the ratio that was asked for: tall to dwarf, not the three genotypes."
        },
        {
          a: "Parents: Tt × Tt\nGametes: T, t and T, t\nOffspring: TT, Tt, Tt, tt\nTT and Tt are tall, tt is dwarf, so the ratio is 3 tall : 1 dwarf.",
          g: [1, 1, 1, 1],
          w: [
            "Both parents are Tt.",
            "Each parent gives T and t gametes.",
            "The four offspring genotypes are correct.",
            "3 tall : 1 dwarf, with each genotype matched to its appearance."
          ],
          t: "full", l: "Parents, gametes, offspring, ratio: one line each in a genetic diagram."
        },
        {
          a: "Parents: TT × tt\nGametes: T and t\nOffspring: all Tt, so all the plants are tall.",
          g: [0, 0, 0, 0],
          w: [
            "Heterozygous means Tt: these parents are both homozygous.",
            "With the wrong parents, each one gives only one kind of gamete, not T and t.",
            "The offspring should be TT, Tt, Tt and tt.",
            "'All tall' is not the 3 : 1 ratio."
          ],
          t: "wrong", l: "One misread word (heterozygous) can cost every mark: underline it first."
        }
      ]
    },
    {
      id: "bi06", lv: "o", topic: "Breathing and exercise", m: 3,
      q: "Explain why a person breathes faster and more deeply during hard exercise.",
      pts: [
        "The muscles respire faster (they need more energy)",
        "More oxygen has to be taken in for this",
        "More carbon dioxide is made and has to be removed"
      ],
      s: [
        {
          a: "Because the body needs more oxygen when you are exercising.",
          g: [0, 1, 0],
          w: [
            "It does not say why more oxygen is needed: faster respiration in the muscles.",
            "Needing more oxygen is the second point.",
            "Carbon dioxide is not mentioned."
          ],
          t: "partial", l: "One short sentence can only hold one mark: three marks need three ideas."
        },
        {
          a: "The muscles are working harder, so they respire more to release more energy. This uses more oxygen, so more has to be breathed in. It also makes more carbon dioxide, which has to be breathed out.",
          g: [1, 1, 1],
          w: [
            "More respiration for more energy.",
            "More oxygen breathed in.",
            "More carbon dioxide breathed out."
          ],
          t: "full", l: "Link breathing to respiration: oxygen in and carbon dioxide out."
        },
        {
          a: "Because you get out of breath when you exercise, so you have to breathe in more air to keep going.",
          g: [0, 0, 0],
          w: [
            "Respiration and energy are not mentioned.",
            "'More air' is not the same as more oxygen.",
            "Carbon dioxide is not mentioned."
          ],
          t: "repeat", l: "Getting out of breath is the thing to explain, not the explanation."
        }
      ]
    },
    {
      id: "bi07", lv: "o", topic: "Food chains", m: 3,
      q: "Explain why food chains rarely have more than four or five stages.",
      pts: [
        "Energy is lost at each stage of the chain",
        "One way the energy is lost: respiration (as heat), movement, waste, or parts that are not eaten",
        "Too little energy is left to support another stage"
      ],
      s: [
        {
          a: "Only about 10% of the energy passes on to the next animal each time, so after four or five stages there is not enough energy left to keep another animal alive.",
          g: [1, 0, 1],
          w: [
            "Only 10% passing on shows that energy is lost at each stage.",
            "It does not say how the energy is lost.",
            "Not enough energy left for another stage."
          ],
          t: "partial", l: "Say where the lost energy goes: respiration, heat, movement or waste."
        },
        {
          a: "Energy is lost as you go along the chain.",
          g: [1, 0, 0],
          w: [
            "Energy being lost along the chain is the first point.",
            "No way of losing energy is given.",
            "It does not say why this limits the length of the chain."
          ],
          t: "partial", l: "A true sentence is one mark. Ask yourself 'how?' and 'so what?' for the other two."
        },
        {
          a: "At every stage most of the energy is lost, for example as heat from respiration and in waste. So only a small part is passed on, and after a few stages there is too little energy for another level to live on.",
          g: [1, 1, 1],
          w: [
            "Energy lost at every stage.",
            "Heat from respiration and waste are two ways it is lost.",
            "Too little energy for another level."
          ],
          t: "full", l: "Lost at each stage, how it is lost, and why that limits the chain."
        }
      ]
    },
    {
      id: "bi08", lv: "o", topic: "Blood glucose", m: 3,
      q: "After a meal rich in carbohydrate, the concentration of glucose in the blood rises. Describe how the body brings it back to normal.",
      pts: [
        "Insulin is released (by the pancreas)",
        "The liver takes glucose out of the blood",
        "The glucose is changed into glycogen and stored"
      ],
      s: [
        {
          a: "The pancreas makes insulin. The insulin makes the liver take in glucose and turn it into glucagon, which is stored.",
          g: [1, 1, 0],
          w: [
            "Insulin from the pancreas.",
            "The liver takes in glucose.",
            "Glucagon is a hormone: the storage substance is glycogen. The two words are not the same."
          ],
          t: "term", l: "Glycogen is the store. Glucagon is a hormone. One letter group changes the meaning."
        },
        {
          a: "Insulin is released and it lowers the blood sugar back to normal.",
          g: [1, 0, 0],
          w: [
            "Insulin being released is the first point.",
            "'Lowers the blood sugar' repeats the question: it does not say that the liver takes up glucose.",
            "Nothing about glycogen."
          ],
          t: "vague", l: "'Describe how' means the steps: saying it happens is not describing how."
        },
        {
          a: "The pancreas detects the rise and releases insulin into the blood. Insulin makes the liver cells take up more glucose from the blood. In the liver the glucose is converted to glycogen, which is stored.",
          g: [1, 1, 1],
          w: [
            "The pancreas releases insulin.",
            "The liver takes up glucose.",
            "Glucose is converted to glycogen and stored."
          ],
          t: "full", l: "Hormone, organ, what the glucose becomes."
        }
      ]
    },
    {
      id: "bi09", lv: "a", topic: "Cell membranes", m: 4,
      q: "Describe the structure of a cell surface membrane, as explained by the fluid mosaic model.",
      pts: [
        "A bilayer (double layer) of phospholipids",
        "Hydrophilic heads face outwards and hydrophobic tails face inwards",
        "Protein molecules are scattered in or through the bilayer (this is the 'mosaic')",
        "The phospholipid (and protein) molecules can move within the layer (this is the 'fluid')"
      ],
      s: [
        {
          a: "The membrane is a phospholipid bilayer with proteins in it. It is called fluid mosaic because it is fluid and looks like a mosaic.",
          g: [1, 0, 1, 0],
          w: [
            "Phospholipid bilayer.",
            "Nothing about which way the heads and tails face.",
            "Proteins in the bilayer.",
            "'Because it is fluid' repeats the name: the mark needs molecules moving within the layer."
          ],
          t: "repeat", l: "Explaining a name with the same word earns nothing: say what 'fluid' means."
        },
        {
          a: "It has a bilayer of phospholipids. It controls what enters and leaves the cell and it is partially permeable.",
          g: [1, 0, 0, 0],
          w: [
            "Bilayer of phospholipids.",
            "Heads and tails are not described.",
            "Proteins are not mentioned.",
            "The rest is about what the membrane does, and the question asked for its structure."
          ],
          t: "command", l: "Structure means what it is made of and how it is arranged, not what it does."
        },
        {
          a: "The membrane is a double layer of phospholipid molecules. Their hydrophilic heads point outwards towards the water on each side and their hydrophobic tails point inwards. Protein molecules are dotted about in it, some going right through and some on the surface, like the pieces of a mosaic. The phospholipids are free to move sideways within their layer, which is why the model is called fluid.",
          g: [1, 1, 1, 1],
          w: [
            "A double layer of phospholipids.",
            "Heads outwards, tails inwards.",
            "Proteins dotted through the layer, linked to 'mosaic'.",
            "Molecules moving within the layer, linked to 'fluid'."
          ],
          t: "full", l: "Bilayer, heads and tails, proteins, movement: four points for four marks."
        }
      ]
    },
    {
      id: "bi10", lv: "a", topic: "Enzyme inhibition", m: 3,
      q: "Explain how a competitive inhibitor reduces the rate of an enzyme-controlled reaction.",
      pts: [
        "The inhibitor has a shape similar to the substrate",
        "It binds to (occupies) the active site of the enzyme",
        "The substrate cannot bind, so fewer enzyme-substrate complexes form"
      ],
      s: [
        {
          a: "The inhibitor fits into the active site of the enzyme and blocks it, so the substrate cannot get in and fewer enzyme-substrate complexes are made.",
          g: [0, 1, 1],
          w: [
            "It does not say why the inhibitor can fit: its shape is similar to the substrate.",
            "The inhibitor is in the active site.",
            "The substrate cannot enter and fewer complexes form."
          ],
          t: "partial", l: "Start one step earlier: why is the inhibitor able to enter the active site at all?"
        },
        {
          a: "It attaches to the enzyme at another site, not the active site, and this changes the enzyme so the reaction is slower.",
          g: [0, 0, 0],
          w: [
            "Nothing about a shape similar to the substrate.",
            "This describes a non-competitive inhibitor: a competitive one binds at the active site.",
            "The reason given for the slower reaction belongs to the wrong kind of inhibitor."
          ],
          t: "wrong", l: "A correct description of the wrong thing scores nothing: check which kind was asked for."
        },
        {
          a: "A competitive inhibitor has a similar shape to the substrate, so it can fit into the active site. While it is there the substrate cannot bind, so fewer enzyme-substrate complexes form and the rate falls.",
          g: [1, 1, 1],
          w: [
            "Similar shape to the substrate.",
            "It fits into the active site.",
            "The substrate cannot bind and fewer complexes form."
          ],
          t: "full", l: "Similar shape, takes the active site, substrate shut out."
        }
      ]
    },
    {
      id: "bi11", lv: "a", topic: "Magnification", m: 3,
      q: "In an electron micrograph a mitochondrion is 45 mm long. The magnification of the micrograph is ×15 000. Calculate the actual length of the mitochondrion in micrometres (µm).",
      pts: [
        "Uses actual size = image size ÷ magnification",
        "45 ÷ 15 000 = 0.003 mm",
        "Converts to micrometres: 0.003 × 1000 = 3 µm"
      ],
      s: [
        {
          a: "actual size = image size ÷ magnification\n= 15 000 ÷ 45\n= 333 µm",
          g: [1, 0, 0],
          w: [
            "The formula is written correctly.",
            "The numbers were then put in upside down: it should be 45 ÷ 15 000.",
            "333 µm is far too large for a mitochondrion, and no conversion was done."
          ],
          t: "method", l: "The formula mark is safe once it is written: then take care putting the numbers in."
        },
        {
          a: "actual = image ÷ magnification = 45 ÷ 15 000 = 0.003 mm\n0.003 mm × 1000 = 3 µm",
          g: [1, 1, 1],
          w: [
            "The formula is correct.",
            "0.003 mm is correct.",
            "There are 1000 µm in 1 mm, so 3 µm."
          ],
          t: "full", l: "Divide first, then change the unit: 1 mm is 1000 µm."
        },
        {
          a: "45 ÷ 15 000 = 0.003 µm",
          g: [1, 1, 0],
          w: [
            "Dividing the image size by the magnification is the right method.",
            "0.003 is the correct value in millimetres.",
            "The answer was not converted: 0.003 mm is 3 µm, so 0.003 µm is 1000 times too small."
          ],
          t: "unit", l: "Look at the unit the question asks for before writing the answer."
        }
      ]
    },
    {
      id: "bi12", lv: "a", topic: "Transport in plants", m: 3,
      q: "Explain how water is moved up the xylem from the roots to the leaves of a tall tree.",
      pts: [
        "Water evaporates from the leaves (transpiration)",
        "This creates a tension (a pull) on the water in the xylem",
        "Cohesion between water molecules keeps the column together, so the whole column is pulled up"
      ],
      s: [
        {
          a: "Water evaporates from the leaves in transpiration, and so more water moves up the stem by osmosis to replace it.",
          g: [1, 0, 0],
          w: [
            "Evaporation from the leaves, named as transpiration.",
            "Osmosis is not how water travels up the xylem: the mark needs the tension, or pull, from above.",
            "Cohesion is not mentioned."
          ],
          t: "term", l: "Osmosis moves water into the root. Tension and cohesion move it up the xylem."
        },
        {
          a: "Water evaporates from the surfaces of the cells in the leaf and diffuses out through the stomata. This transpiration pulls on the water in the xylem, putting it under tension. Water molecules stick to each other by cohesion, because of hydrogen bonds, so the whole column of water is drawn up.",
          g: [1, 1, 1],
          w: [
            "Evaporation from the leaf, named as transpiration.",
            "A pull that puts the water under tension.",
            "Cohesion keeps the column together."
          ],
          t: "full", l: "Evaporation at the top, tension in the xylem, cohesion holding the column."
        },
        {
          a: "Transpiration takes place in the leaves, where water is lost as vapour. This loss of water creates a pull, called the transpiration pull, which draws water up the xylem vessels.",
          g: [1, 1, 0],
          w: [
            "Water lost as vapour from the leaves.",
            "The transpiration pull is the tension.",
            "It does not say why the water column does not break: cohesion is missing."
          ],
          t: "partial", l: "Ask what holds the water column together: cohesion is its own mark."
        }
      ]
    }
  ];
  if (window.EV && EV.examiner && EV.examiner.loaded) EV.examiner.loaded("biology");
})();
