/* EduVerse · "You are the examiner" · Physics
   Written by EduVerse. Every question, mark scheme and sample answer here is original (not taken from any past paper).
   Shape of one item:
     id     unique id                     lv   "o" = O Level / IGCSE, "a" = A Level
     topic  short topic name              m    marks (always the number of mark points)
     q      the question                  pts  the mark points, one mark each
     n      optional examiner note        s    three sample answers:
       a  the sample answer (typed, written by EduVerse)     g  1/0 for each mark point (what an examiner awards)
       w  one plain reason for each mark point               t  the kind of answer (see TRAPS in examiner.js)
       l  the lesson in one line
   Check the whole set with:  node tools/examiner-check.js */
(function () {
  var P = (window.EV_EXAMINER = window.EV_EXAMINER || {});
  P.physics = [
    {
      id: "ph01", lv: "o", topic: "Density", m: 3,
      q: "A metal block has a mass of 540 g and a volume of 200 cm³. Calculate the density of the metal and give its unit.",
      pts: [
        "Uses density = mass ÷ volume",
        "540 ÷ 200 = 2.7",
        "Unit: g/cm³"
      ],
      s: [
        {
          a: "density = mass ÷ volume\n= 540 ÷ 200\n= 2.7 g/cm³",
          g: [1, 1, 1],
          w: [
            "The formula is written out and it is the right way up.",
            "The numbers go in correctly and 540 ÷ 200 is 2.7.",
            "g/cm³ matches the units of the mass and the volume that were used."
          ],
          t: "full", l: "Formula, numbers, answer with unit: three short lines, three marks."
        },
        {
          a: "540 ÷ 200 = 2.7",
          g: [1, 1, 0],
          w: [
            "Dividing mass by volume shows the right formula is being used, even though it is not written in words.",
            "The division is correct.",
            "There is no unit, and the question asked for it in so many words."
          ],
          t: "unit", l: "A number without its unit is only part of an answer."
        },
        {
          a: "density = volume ÷ mass\n= 200 ÷ 540\n= 0.37",
          g: [0, 0, 0],
          w: [
            "The formula is upside down: density is mass ÷ volume.",
            "The wrong numbers are divided, so 2.7 is never reached.",
            "No unit is given."
          ],
          t: "wrong", l: "Neat working cannot rescue a formula that is the wrong way up."
        }
      ]
    },
    {
      id: "ph02", lv: "o", topic: "Acceleration", m: 3,
      q: "A car speeds up steadily from 6 m/s to 21 m/s in 5 s. Calculate the acceleration of the car.",
      pts: [
        "Uses acceleration = change in speed ÷ time",
        "Change in speed = 21 − 6 = 15 m/s",
        "Acceleration = 3 m/s² (number and unit)"
      ],
      s: [
        {
          a: "a = (21 − 6) ÷ 5\n= 3 m/s",
          g: [1, 1, 0],
          w: [
            "The change in speed is divided by the time, which is the right formula.",
            "21 − 6 is inside the bracket, so the change of 15 m/s is there.",
            "The number 3 is right but m/s is the unit of speed: acceleration needs m/s²."
          ],
          t: "unit", l: "Check the unit matches the quantity: m/s is speed, m/s² is acceleration."
        },
        {
          a: "Change in speed = 21 − 6 = 15 m/s\nAcceleration = change in speed ÷ time = 15 ÷ 5 = 3 m/s²",
          g: [1, 1, 1],
          w: [
            "The formula is stated in words.",
            "The change in speed is worked out first and is correct.",
            "3 m/s² has the right number and the right unit."
          ],
          t: "full", l: "Find the change first, then divide: each line earns its own mark."
        },
        {
          a: "acceleration = change in speed ÷ time\n21 ÷ 5 = 4.2 m/s²",
          g: [1, 0, 0],
          w: [
            "The formula is written correctly, and that alone earns this mark.",
            "The final speed was used instead of the change in speed (21 − 6).",
            "4.2 m/s² is not the correct answer."
          ],
          t: "method", l: "A correct formula still scores when the numbers after it go wrong."
        }
      ]
    },
    {
      id: "ph03", lv: "o", topic: "Evaporation", m: 3,
      q: "Explain, using ideas about particles, why a liquid cools as it evaporates.",
      pts: [
        "The faster (more energetic) particles are the ones that escape",
        "They escape from the surface of the liquid",
        "The average kinetic energy of the particles left behind is lower, so the temperature falls"
      ],
      s: [
        {
          a: "When it evaporates the particles at the top leave and take the heat with them, so the liquid gets colder.",
          g: [0, 1, 0],
          w: [
            "It does not say which particles leave: the mark needs the faster or more energetic ones.",
            "'At the top' is the surface, so this point is there.",
            "'Take the heat with them' and 'gets colder' only repeat the question: nothing about the energy of the particles left behind."
          ],
          t: "vague", l: "Say which particles and what happens to their energy: 'takes the heat' earns nothing."
        },
        {
          a: "The fastest moving particles have enough energy to break away from the surface of the liquid. The particles that are left have a lower average kinetic energy, so the temperature of the liquid drops.",
          g: [1, 1, 1],
          w: [
            "'The fastest moving particles' is exactly the idea needed.",
            "The surface is named.",
            "Lower average kinetic energy is linked to the fall in temperature."
          ],
          t: "full", l: "Three linked steps for three marks: who escapes, from where, what is left."
        },
        {
          a: "The liquid cools when it evaporates because evaporation makes it lose heat energy and so its temperature goes down.",
          g: [0, 0, 0],
          w: [
            "Particles are not mentioned at all.",
            "Nothing about the surface.",
            "'Loses heat so its temperature goes down' is the question said again, not an explanation."
          ],
          t: "repeat", l: "Turning the question into a sentence is not an answer to it."
        }
      ]
    },
    {
      id: "ph04", lv: "o", topic: "Series circuits", m: 4,
      q: "A 12 V battery is connected to a 4.0 Ω resistor and a 2.0 Ω resistor in series.\n(i) Calculate the current in the circuit.\n(ii) Calculate the potential difference across the 4.0 Ω resistor.",
      pts: [
        "Total resistance = 4.0 + 2.0 = 6.0 Ω",
        "Current = 12 ÷ 6.0 = 2.0 A",
        "Uses V = I × R for the 4.0 Ω resistor",
        "Potential difference = current from (i) × 4.0 (8.0 V when the current is right)"
      ],
      n: "Error carried forward: a wrong current from (i) that is then used correctly in (ii) still earns the last mark.",
      s: [
        {
          a: "(i) R = 4 + 2 = 6 Ω\nI = V ÷ R = 12 ÷ 6 = 2 A\n(ii) V = I × R = 2 × 4 = 8 V",
          g: [1, 1, 1, 1],
          w: [
            "The two resistances are added, which is right for a series circuit.",
            "12 ÷ 6 gives 2 A.",
            "V = I × R is used with the 4 Ω resistor only.",
            "2 × 4 = 8 V."
          ],
          t: "full", l: "In series: add the resistances first, then use the same current everywhere."
        },
        {
          a: "(i) I = V ÷ R = 12 ÷ 4 = 3 A\n(ii) V = I × R = 3 × 4 = 12 V",
          g: [0, 0, 1, 1],
          w: [
            "The resistances were never added: only the 4 Ω resistor was used.",
            "3 A is not the current in this circuit.",
            "V = I × R is used correctly for the 4 Ω resistor.",
            "3 × 4 = 12 follows correctly from the student's own current, so the mark is given (error carried forward)."
          ],
          t: "method", l: "One early slip costs its own marks only: correct steps after it still score."
        },
        {
          a: "(i) Total resistance = 6 Ω\nCurrent = 12 × 6 = 72 A\n(ii) It is 12 V because the battery is 12 V.",
          g: [1, 0, 0, 0],
          w: [
            "The total resistance is right.",
            "Voltage was multiplied by resistance instead of divided.",
            "V = I × R is not used in part (ii).",
            "12 V is the battery voltage: it is shared between the two resistors."
          ],
          t: "wrong", l: "In a series circuit the battery voltage is shared, not copied to each part."
        }
      ]
    },
    {
      id: "ph05", lv: "o", topic: "Gas pressure", m: 3,
      q: "A gas is sealed in a container that cannot change its volume. Explain, using ideas about particles, why the pressure of the gas rises when it is heated.",
      pts: [
        "The particles gain kinetic energy (move faster)",
        "They hit the walls more often",
        "They hit the walls harder (with more force)"
      ],
      s: [
        {
          a: "Heating gives the particles more kinetic energy so they move faster. They collide with the walls of the container more frequently, and this raises the pressure.",
          g: [1, 1, 0],
          w: [
            "More kinetic energy and moving faster are both stated.",
            "'More frequently' means more often.",
            "Nothing says that each collision is harder, which is the third reason."
          ],
          t: "partial", l: "Three marks need three points: count yours before you move on."
        },
        {
          a: "The particles move around faster when the gas is hot, so the pressure goes up.",
          g: [1, 0, 0],
          w: [
            "'Move faster' earns the first mark.",
            "Collisions with the walls are never mentioned.",
            "The force of the collisions is never mentioned."
          ],
          t: "partial", l: "Pressure comes from particles hitting the walls: an answer that never mentions the walls stops at one mark."
        },
        {
          a: "The particles gain kinetic energy and speed up. So they strike the walls more times every second, and each hit pushes on the wall with a bigger force. More force on the same area means more pressure.",
          g: [1, 1, 1],
          w: [
            "Gaining kinetic energy and speeding up is the first point.",
            "'More times every second' is another way to say more often.",
            "'Each hit pushes with a bigger force' is the harder collision."
          ],
          t: "full", l: "Different words with the same meaning still earn the mark."
        }
      ]
    },
    {
      id: "ph06", lv: "o", topic: "Half-life", m: 3,
      q: "A radioactive sample has an activity of 800 Bq. Its half-life is 6 hours. Calculate the activity of the sample after 18 hours.",
      pts: [
        "18 ÷ 6 = 3 half-lives",
        "Halves the activity once for each half-life (three times)",
        "100 Bq"
      ],
      s: [
        {
          a: "18 ÷ 6 = 3\n800 ÷ 3 = 267 Bq",
          g: [1, 0, 0],
          w: [
            "Three half-lives is worked out correctly.",
            "The activity was divided by 3 instead of being halved three times.",
            "267 Bq is not the answer."
          ],
          t: "wrong", l: "A half-life halves the activity: you never divide by the number of half-lives."
        },
        {
          a: "Number of half-lives = 18 ÷ 6 = 3\n800 → 400 → 200 → 100\nActivity = 100 Bq",
          g: [1, 1, 1],
          w: [
            "Three half-lives.",
            "The chain shows three halvings.",
            "100 Bq is correct."
          ],
          t: "full", l: "Write the halving chain: it shows the method and stops slips."
        },
        {
          a: "3 half-lives, so 800 ÷ 2 ÷ 2 ÷ 2 = 200 Bq",
          g: [1, 1, 0],
          w: [
            "Three half-lives is stated.",
            "Dividing by 2 three times is the right method.",
            "The arithmetic slipped: 800 ÷ 2 ÷ 2 ÷ 2 is 100, not 200."
          ],
          t: "method", l: "Shown working keeps the method marks even when the last number is wrong."
        }
      ]
    },
    {
      id: "ph07", lv: "o", topic: "Transformers", m: 3,
      q: "Explain why a transformer works with an alternating current in its primary coil but not with a steady direct current.",
      pts: [
        "An alternating current makes a magnetic field in the core that keeps changing",
        "This changing field passes through (links with) the secondary coil",
        "A changing field induces a voltage in the secondary coil; a steady field from direct current induces none"
      ],
      s: [
        {
          a: "The a.c. in the primary coil makes a magnetic field in the iron core that is always changing. The changing field goes through the secondary coil and induces a voltage in it. With steady d.c. the field does not change, so no voltage is induced.",
          g: [1, 1, 1],
          w: [
            "A changing magnetic field in the core is stated.",
            "The field is said to go through the secondary coil.",
            "Induction is named, and the steady d.c. case is explained too."
          ],
          t: "full", l: "Follow the chain: changing current, changing field, induced voltage."
        },
        {
          a: "A transformer needs a.c. because a.c. keeps changing direction and d.c. does not. The electricity passes through the core to the other coil.",
          g: [0, 0, 0],
          w: [
            "It says the current changes, but never that this makes a changing magnetic field.",
            "Electricity does not pass through the core: only the magnetic field does.",
            "Induction is not mentioned."
          ],
          t: "wrong", l: "The two coils are joined by a magnetic field, never by a current through the core."
        },
        {
          a: "Alternating current makes a changing magnetic field. Direct current makes a magnetic field that stays the same, so the transformer does not work.",
          g: [1, 0, 0],
          w: [
            "A changing magnetic field from the a.c. is stated.",
            "The secondary coil is never mentioned.",
            "It says the transformer 'does not work' with d.c. but not that no voltage is induced."
          ],
          t: "partial", l: "Finish the story: say what the changing field does to the second coil."
        }
      ]
    },
    {
      id: "ph08", lv: "o", topic: "Light and sound", m: 2, any: 1,
      q: "State two ways in which light waves are different from sound waves.",
      pts: [
        "First correct difference",
        "Second correct difference"
      ],
      n: "Accept any two: light is transverse and sound is longitudinal · light can travel through a vacuum and sound needs a medium · light travels much faster · light is an electromagnetic wave and sound is a vibration of particles.",
      s: [
        {
          a: "Light is faster than sound.\nLight waves are transverse and sound waves are transverse too.",
          g: [1, 0],
          w: [
            "'Light is faster' is a correct difference.",
            "Sound waves are longitudinal, so this statement is wrong and cannot score."
          ],
          t: "wrong", l: "A wrong fact earns nothing, however sure it sounds."
        },
        {
          a: "You can see light and you can hear sound.",
          g: [0, 0],
          w: [
            "This is about our senses, not about the waves themselves.",
            "No second difference is given."
          ],
          t: "vague", l: "Answer about the waves: their type, their speed, what they can travel through."
        },
        {
          a: "Light is a transverse wave but sound is longitudinal.\nLight can travel through empty space; sound cannot.",
          g: [1, 1],
          w: [
            "Transverse and longitudinal is a correct difference, and both waves are described.",
            "'Empty space' means a vacuum, so this is the second difference."
          ],
          t: "full", l: "For a difference, say something about both things."
        }
      ]
    },
    {
      id: "ph09", lv: "a", topic: "Projectile motion", m: 4,
      q: "A ball is thrown horizontally at 12 m/s from the top of a cliff 45 m above the sea. Air resistance is negligible and g = 9.81 m/s².\nCalculate (i) the time the ball takes to reach the sea and (ii) the horizontal distance it travels in that time.",
      pts: [
        "Uses s = ½gt² for the vertical motion (starting vertical velocity is zero)",
        "t = √(2 × 45 ÷ 9.81) = 3.0 s (3.03 s)",
        "Horizontal distance = horizontal speed × time",
        "12 × time from (i) (36 m when the time is right)"
      ],
      n: "Accept 36.3 m or 36.4 m. Error carried forward: a wrong time from (i) used correctly in (ii) still earns the last mark.",
      s: [
        {
          a: "(i) Vertically u = 0, so s = ½gt²\n45 = ½ × 9.81 × t²\nt² = 9.17, t = 3.03 s\n(ii) x = 12 × 3.03 = 36.4 m",
          g: [1, 1, 1, 1],
          w: [
            "The right equation is chosen, with the starting vertical velocity taken as zero.",
            "t = 3.03 s is correct.",
            "Horizontal speed is multiplied by the time.",
            "12 × 3.03 = 36.4 m, which is within the accepted answers."
          ],
          t: "full", l: "Treat the vertical and the horizontal motion separately: time links the two."
        },
        {
          a: "(i) 45 = ½ × 9.81 × t²\nt = 9.17 s\n(ii) distance = speed × time = 12 × 9.17 = 110 m",
          g: [1, 0, 1, 1],
          w: [
            "The correct equation is set up.",
            "9.17 is t², not t: the square root was forgotten.",
            "Speed × time is the right method for the horizontal distance.",
            "12 × 9.17 = 110 m follows correctly from the student's own time (error carried forward)."
          ],
          t: "method", l: "Do not punish the same slip twice: mark what follows from it on its own merit."
        },
        {
          a: "(i) s = ½gt² so 45 = ½ × 9.81 × t²\nI could not find t.\n(ii) The horizontal distance will be more than 45 m because the ball is moving fast.",
          g: [1, 0, 0, 0],
          w: [
            "The correct equation is written with the numbers in place, and that is worth the method mark.",
            "No time is found.",
            "No method is given for the horizontal distance.",
            "A guess in words is not a calculated distance."
          ],
          t: "partial", l: "Write the equation even when you cannot finish: the first mark is for the method."
        }
      ]
    },
    {
      id: "ph10", lv: "a", topic: "Internal resistance", m: 3,
      q: "A cell has an e.m.f. E and an internal resistance r. Explain what is meant by internal resistance, and why the potential difference across the terminals of the cell falls when the current increases.",
      pts: [
        "Internal resistance is the resistance of the cell itself to the current passing through it",
        "A potential difference Ir is dropped across the internal resistance ('lost volts')",
        "A bigger current makes Ir bigger, so terminal potential difference V = E − Ir is smaller"
      ],
      s: [
        {
          a: "Internal resistance is the resistance inside the cell. When more current flows the voltage goes down because the cell is working harder.",
          g: [1, 0, 0],
          w: [
            "'The resistance inside the cell' is enough for the meaning.",
            "No potential difference across the internal resistance is mentioned.",
            "'Working harder' is not physics: the mark needs Ir increasing so that E − Ir decreases."
          ],
          t: "vague", l: "'Working harder' explains nothing: name the quantity that changes."
        },
        {
          a: "The materials of the cell have a resistance of their own, called the internal resistance. When there is a current I, a potential difference Ir is used up inside the cell. The terminal potential difference is V = E − Ir, so when I gets bigger, Ir gets bigger and V gets smaller.",
          g: [1, 1, 1],
          w: [
            "The resistance of the cell's own materials is the meaning.",
            "The potential difference Ir inside the cell is stated.",
            "V = E − Ir is used to show why a larger current gives a smaller terminal potential difference."
          ],
          t: "full", l: "An equation used in words makes an explanation easy to credit."
        },
        {
          a: "Internal resistance is the resistance of the cell itself. Some volts are lost across it, and these lost volts equal Ir.",
          g: [1, 1, 0],
          w: [
            "The meaning is correct.",
            "Lost volts equal to Ir is the second point.",
            "It stops before saying what happens when the current increases, which is what the question asked."
          ],
          t: "partial", l: "Read the question again at the end: has every part been answered?"
        }
      ]
    },
    {
      id: "ph11", lv: "a", topic: "Young modulus", m: 4,
      q: "A wire of length 2.0 m and cross-sectional area 5.0 × 10⁻⁷ m² extends by 1.2 mm when a load of 30 N hangs from it. Calculate the Young modulus of the material of the wire.",
      pts: [
        "Stress = force ÷ area = 30 ÷ (5.0 × 10⁻⁷) = 6.0 × 10⁷ Pa",
        "Strain = extension ÷ length = (1.2 × 10⁻³) ÷ 2.0 = 6.0 × 10⁻⁴",
        "Uses Young modulus = stress ÷ strain",
        "1.0 × 10¹¹ Pa"
      ],
      s: [
        {
          a: "stress = 30 ÷ 5.0 × 10⁻⁷ = 6.0 × 10⁷ Pa\nstrain = 1.2 ÷ 2.0 = 0.6\nE = stress ÷ strain = 6.0 × 10⁷ ÷ 0.6 = 1.0 × 10⁸ Pa",
          g: [1, 0, 1, 0],
          w: [
            "The stress is correct.",
            "The extension was left in millimetres: it must be 1.2 × 10⁻³ m, giving a strain of 6.0 × 10⁻⁴.",
            "Stress ÷ strain is the right method.",
            "The final answer is 1000 times too small because of the unit slip."
          ],
          t: "unit", l: "Change every length to metres before you divide."
        },
        {
          a: "E = F ÷ A = 30 ÷ (5.0 × 10⁻⁷) = 6.0 × 10⁷ Pa",
          g: [1, 0, 0, 0],
          w: [
            "This is the stress, correctly worked out, so the first mark is given.",
            "The strain is never found.",
            "Stress is not divided by strain.",
            "6.0 × 10⁷ Pa is the stress, not the Young modulus."
          ],
          t: "term", l: "Stress, strain and Young modulus are three different things: know which one you have found."
        },
        {
          a: "stress = F ÷ A = 30 ÷ (5.0 × 10⁻⁷) = 6.0 × 10⁷ Pa\nstrain = x ÷ L = (1.2 × 10⁻³) ÷ 2.0 = 6.0 × 10⁻⁴\nE = stress ÷ strain = (6.0 × 10⁷) ÷ (6.0 × 10⁻⁴) = 1.0 × 10¹¹ Pa",
          g: [1, 1, 1, 1],
          w: [
            "The stress is correct.",
            "The extension is changed to metres and the strain is correct.",
            "Stress is divided by strain.",
            "1.0 × 10¹¹ Pa is correct, with its unit."
          ],
          t: "full", l: "Stress, then strain, then divide: one line each."
        }
      ]
    },
    {
      id: "ph12", lv: "a", topic: "Stationary waves", m: 3,
      q: "A string is fixed at both ends and made to vibrate. Explain how a stationary wave forms on the string.",
      pts: [
        "The wave travelling along the string is reflected at the fixed end",
        "The incoming and reflected waves superpose (meet and combine)",
        "Nodes form where the two waves always cancel, and antinodes where they add together to give the largest vibration"
      ],
      s: [
        {
          a: "The wave bounces back from the end of the string and so a standing pattern with nodes and antinodes is made.",
          g: [1, 0, 0],
          w: [
            "'Bounces back from the end' is reflection.",
            "It never says that the two waves meet and combine.",
            "Nodes and antinodes are named but not explained: naming is not explaining."
          ],
          t: "term", l: "Using the right words is not enough: 'explain' needs how they come about."
        },
        {
          a: "A wave travels along the string and reflects at the fixed end. The reflected wave and the incoming wave have the same frequency and travel in opposite directions, so they superpose. At some points they always cancel, giving nodes, and halfway between they add up to give the biggest movement, the antinodes.",
          g: [1, 1, 1],
          w: [
            "Reflection at the fixed end is stated.",
            "The two waves are said to superpose.",
            "Nodes and antinodes are both explained."
          ],
          t: "full", l: "Reflect, superpose, then say where the nodes and antinodes come from."
        },
        {
          a: "The wave is reflected at the end of the string. The reflected wave superposes with the wave coming the other way.",
          g: [1, 1, 0],
          w: [
            "Reflection is stated.",
            "Superposition of the two waves is stated.",
            "Nodes and antinodes are not mentioned."
          ],
          t: "partial", l: "A good start that stops early earns only the marks it reached."
        }
      ]
    }
  ];
  if (window.EV && EV.examiner && EV.examiner.loaded) EV.examiner.loaded("physics");
})();
