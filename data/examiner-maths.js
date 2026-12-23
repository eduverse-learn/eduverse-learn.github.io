/* EduVerse · "You are the examiner" · Mathematics (O Level / IGCSE)
   Written by EduVerse. Original exam-style questions, mark schemes and sample answers (not taken from any past paper).
   The shape of an item is described at the top of data/examiner-physics.js. */
(function () {
  var P = (window.EV_EXAMINER = window.EV_EXAMINER || {});
  P.maths = [
    {
      id: "ma01", lv: "o", topic: "Linear equations", m: 2,
      q: "Solve 5x − 7 = 2x + 11.",
      pts: [
        "Collects the terms correctly: 3x = 18",
        "x = 6"
      ],
      s: [
        {
          a: "5x − 2x = 11 + 7\n3x = 18\nx = 18 − 3 = 15",
          g: [1, 0],
          w: [
            "The x terms and the numbers are collected correctly to give 3x = 18.",
            "3x means 3 times x, so the last step is to divide by 3, not subtract 3."
          ],
          t: "method", l: "The method mark is already earned at 3x = 18, even though the last step is wrong."
        },
        {
          a: "5x − 2x = 11 − 7\n3x = 4\nx = 1.33",
          g: [0, 0],
          w: [
            "When −7 moves to the other side it becomes +7, so this should be 3x = 18.",
            "1.33 is not the solution."
          ],
          t: "wrong", l: "A sign error in the first line leaves nothing to credit afterwards."
        },
        {
          a: "5x − 7 = 2x + 11\n3x − 7 = 11\n3x = 18\nx = 6",
          g: [1, 1],
          w: [
            "3x = 18 is reached correctly.",
            "x = 6 is correct."
          ],
          t: "full", l: "One change on each line makes the method easy to follow and to mark."
        }
      ]
    },
    {
      id: "ma02", lv: "o", topic: "Reverse percentages", m: 3,
      q: "In a sale the price of a jacket is reduced by 15%. The sale price is $68. Find the price of the jacket before the sale.",
      pts: [
        "Recognises that $68 is 85% of the original price",
        "68 ÷ 0.85 (or 68 ÷ 85 × 100)",
        "$80"
      ],
      s: [
        {
          a: "15% of 68 = 10.20\n68 + 10.20 = $78.20",
          g: [0, 0, 0],
          w: [
            "The 15% was taken from the sale price: it was 15% of the original price.",
            "68 is never divided by 0.85.",
            "$78.20 is not the original price."
          ],
          t: "wrong", l: "A percentage change is always a percentage of the starting amount."
        },
        {
          a: "100% − 15% = 85%\n85% is $68\n68 ÷ 0.85 = $80",
          g: [1, 1, 1],
          w: [
            "$68 is seen as 85% of the original.",
            "68 ÷ 0.85 is the right calculation.",
            "$80 is correct."
          ],
          t: "full", l: "Ask first: what percentage of the original is the amount I have?"
        },
        {
          a: "85% = 68\n1% = 68 ÷ 85 = 0.08\n100% = 0.08 × 100 = $8",
          g: [1, 1, 0],
          w: [
            "$68 is seen as 85% of the original.",
            "Dividing by 85 and multiplying by 100 is a correct method.",
            "68 ÷ 85 is 0.8, not 0.08, so the answer should be $80."
          ],
          t: "method", l: "An arithmetic slip costs the answer mark only, if the method is on the page."
        }
      ]
    },
    {
      id: "ma03", lv: "o", topic: "Simultaneous equations", m: 3,
      q: "Solve the simultaneous equations.\n3x + 2y = 16\nx − y = 2",
      pts: [
        "Sets up a correct method to remove one letter (substitution or elimination)",
        "x = 4",
        "y = 2"
      ],
      s: [
        {
          a: "x = y + 2\n3(y + 2) + 2y = 16\n3y + 2 + 2y = 16\n5y = 14\ny = 2.8, x = 4.8",
          g: [1, 0, 0],
          w: [
            "Putting x = y + 2 into the first equation is a correct method.",
            "The bracket was expanded wrongly (3 × 2 is 6), so x is wrong.",
            "y is wrong for the same reason."
          ],
          t: "method", l: "Setting up the right method earns a mark before any answer appears."
        },
        {
          a: "Multiply the second equation by 2: 2x − 2y = 4\nAdd: 5x = 20, so x = 4\ny = x + 2 = 6",
          g: [1, 1, 0],
          w: [
            "Multiplying and adding removes y correctly.",
            "x = 4 is correct.",
            "From x − y = 2, y = x − 2 = 2, not x + 2."
          ],
          t: "method", l: "Put both answers back into both equations: it takes ten seconds and catches this."
        },
        {
          a: "From the second equation x = y + 2\n3(y + 2) + 2y = 16\n5y + 6 = 16\ny = 2\nx = 4",
          g: [1, 1, 1],
          w: [
            "Substitution is set up correctly.",
            "x = 4 is correct.",
            "y = 2 is correct."
          ],
          t: "full", l: "Substitute, solve, then find the other letter."
        }
      ]
    },
    {
      id: "ma04", lv: "o", topic: "Pythagoras' theorem", m: 3,
      q: "A ladder 6.5 m long leans against a vertical wall. The foot of the ladder is on horizontal ground, 2.5 m from the wall. Calculate how far up the wall the ladder reaches.",
      pts: [
        "Uses Pythagoras' theorem with a subtraction: h² = 6.5² − 2.5²",
        "h² = 42.25 − 6.25 = 36",
        "h = 6 m"
      ],
      s: [
        {
          a: "h² = 6.5² − 2.5² = 42.25 − 6.25 = 36\nh = 36 ÷ 2 = 18 m",
          g: [1, 1, 0],
          w: [
            "The squares are subtracted, which is right because the ladder is the longest side.",
            "36 is correct.",
            "The square root of 36 is 6: halving it is not the same thing."
          ],
          t: "method", l: "Ask if the answer makes sense: the ladder is 6.5 m, so it cannot reach 18 m."
        },
        {
          a: "6.5² + 2.5² = 48.5\n√48.5 = 6.96 m",
          g: [0, 0, 0],
          w: [
            "The squares were added: the ladder is the hypotenuse, so the squares must be subtracted.",
            "h² should be 36.",
            "6.96 m is longer than the ladder itself."
          ],
          t: "wrong", l: "Decide which side is the hypotenuse before you choose to add or subtract."
        },
        {
          a: "The ladder is the hypotenuse.\nh² + 2.5² = 6.5²\nh² = 42.25 − 6.25 = 36\nh = 6 m",
          g: [1, 1, 1],
          w: [
            "Pythagoras' theorem is set up with the ladder as the hypotenuse.",
            "h² = 36 is correct.",
            "h = 6 m is the height."
          ],
          t: "full", l: "Name the hypotenuse, write the theorem, then put the numbers in."
        }
      ]
    },
    {
      id: "ma05", lv: "o", topic: "Quadratic equations", m: 3,
      q: "Solve x² − 5x − 14 = 0 by factorising.",
      pts: [
        "(x − 7)(x + 2) = 0",
        "x = 7",
        "x = −2"
      ],
      s: [
        {
          a: "(x − 7)(x + 2) = 0\nx = 7",
          g: [1, 1, 0],
          w: [
            "The factorising is correct.",
            "x = 7 is one solution.",
            "A quadratic has two solutions here, and x = −2 is missing."
          ],
          t: "partial", l: "Two brackets give two solutions: write both."
        },
        {
          a: "(x − 7)(x + 2) = 0\nSo x = −7 or x = 2",
          g: [1, 0, 0],
          w: [
            "The factorising is correct.",
            "x − 7 = 0 gives x = 7, not −7.",
            "x + 2 = 0 gives x = −2, not 2."
          ],
          t: "wrong", l: "Each solution has the opposite sign to the number in its bracket."
        },
        {
          a: "x² − 5x − 14 = 0\n(x − 7)(x + 2) = 0\nx − 7 = 0 or x + 2 = 0\nx = 7 or x = −2",
          g: [1, 1, 1],
          w: [
            "The factorising is correct.",
            "x = 7 is one solution.",
            "x = −2 is the other solution."
          ],
          t: "full", l: "Set each bracket equal to zero and solve it."
        }
      ]
    },
    {
      id: "ma06", lv: "o", topic: "Probability", m: 2,
      q: "A bag holds 5 red counters and 3 blue counters. Two counters are taken out at random, one after the other, and not put back. Find the probability that both counters are red.",
      pts: [
        "5/8 × 4/7",
        "20/56 (or 5/14)"
      ],
      s: [
        {
          a: "5/8 × 5/8 = 25/64",
          g: [0, 0],
          w: [
            "The first counter is not put back, so the second probability is 4/7, not 5/8.",
            "25/64 is the answer to a different question (with the counter put back)."
          ],
          t: "wrong", l: "'Not put back' changes both numbers in the second fraction."
        },
        {
          a: "First red = 5/8\nSecond red = 4/7\n5/8 × 4/7 = 20/56 = 5/14",
          g: [1, 1],
          w: [
            "Both fractions are right and they are multiplied.",
            "20/56, which is 5/14."
          ],
          t: "full", l: "Write the probability of each pick, then multiply."
        },
        {
          a: "5/8 × 4/7 = 9/15",
          g: [1, 0],
          w: [
            "The correct product is written down.",
            "The tops and bottoms were added instead of multiplied: the answer is 20/56."
          ],
          t: "method", l: "Writing the product earns the method mark, even when it is worked out wrongly."
        }
      ]
    },
    {
      id: "ma07", lv: "o", topic: "Equation of a line", m: 3,
      q: "Find the equation of the straight line that passes through the points (1, 3) and (4, 9).",
      pts: [
        "Gradient = (9 − 3) ÷ (4 − 1) = 2",
        "Substitutes one of the points into y = mx + c, using their gradient",
        "y = 2x + 1"
      ],
      s: [
        {
          a: "gradient = (4 − 1) ÷ (9 − 3) = 0.5\ny = 0.5x + c\n3 = 0.5 × 1 + c, so c = 2.5\ny = 0.5x + 2.5",
          g: [0, 1, 0],
          w: [
            "The gradient is upside down: it is the change in y divided by the change in x.",
            "A point is substituted correctly into y = mx + c with the student's own gradient, and that method earns a mark.",
            "y = 0.5x + 2.5 is not the correct line."
          ],
          t: "method", l: "A correct method on a wrong number still earns its mark."
        },
        {
          a: "m = (9 − 3) ÷ (4 − 1) = 6 ÷ 3 = 2\ny = 2x + c\n3 = 2 + c\nc = 1",
          g: [1, 1, 0],
          w: [
            "The gradient is 2.",
            "The point (1, 3) is substituted correctly.",
            "The question asked for the equation, and the answer stops at c = 1: y = 2x + 1 is never written."
          ],
          t: "partial", l: "Finish with what the question asked for: here, the equation itself."
        },
        {
          a: "gradient = (9 − 3) ÷ (4 − 1) = 2\ny − 3 = 2(x − 1)\ny = 2x + 1",
          g: [1, 1, 1],
          w: [
            "The gradient is 2.",
            "The point (1, 3) is used in y − 3 = 2(x − 1), which is another correct form.",
            "y = 2x + 1 is the equation."
          ],
          t: "full", l: "A different correct method earns the same marks."
        }
      ]
    },
    {
      id: "ma08", lv: "o", topic: "Sectors", m: 3,
      q: "A sector of a circle has radius 6 cm and angle 80°. Calculate the area of the sector. Give your answer correct to 3 significant figures.",
      pts: [
        "Uses the fraction 80/360",
        "Multiplies by π × 6² (the area of the whole circle)",
        "25.1 cm²"
      ],
      s: [
        {
          a: "80/360 × π × 6² = 25.13274123",
          g: [1, 1, 0],
          w: [
            "The fraction 80/360 is used.",
            "It is multiplied by π × 6².",
            "The question asked for 3 significant figures, and the whole calculator display was copied instead: 25.1 cm² is needed."
          ],
          t: "precise", l: "Round to what the question asks for: the full display is not the answer."
        },
        {
          a: "80/360 × 2 × π × 6 = 8.38 cm",
          g: [1, 0, 0],
          w: [
            "The fraction 80/360 is used.",
            "2 × π × 6 is the circumference: this finds the arc length, not the area.",
            "8.38 cm is a length, not the area."
          ],
          t: "wrong", l: "Arc length uses 2πr. Sector area uses πr². Read which one is asked."
        },
        {
          a: "Area = 80/360 × π × 6²\n= 8π\n= 25.1 cm² (3 s.f.)",
          g: [1, 1, 1],
          w: [
            "The fraction 80/360 is used.",
            "It is multiplied by π × 6².",
            "25.1 cm², correctly rounded."
          ],
          t: "full", l: "Fraction of the circle, times the area of the circle, then round."
        }
      ]
    },
    {
      id: "ma09", lv: "o", topic: "Standard form", m: 2,
      q: "Work out (3 × 10⁵) × (4 × 10⁻²). Give your answer in standard form.",
      pts: [
        "12 × 10³ (or 12 000)",
        "1.2 × 10⁴"
      ],
      s: [
        {
          a: "3 × 4 = 12\n10⁵ × 10⁻² = 10³\n12 × 10³",
          g: [1, 0],
          w: [
            "12 × 10³ is the correct value.",
            "It is not in standard form: the first number must be at least 1 and less than 10, so 1.2 × 10⁴."
          ],
          t: "precise", l: "A correct value in the wrong form loses the final mark."
        },
        {
          a: "3 × 4 = 12\n5 × −2 = −10\n12 × 10⁻¹⁰",
          g: [0, 0],
          w: [
            "The powers were multiplied: when you multiply, the powers are added, giving 10³.",
            "12 × 10⁻¹⁰ is not the value and is not in standard form."
          ],
          t: "wrong", l: "Multiply the numbers, add the powers."
        },
        {
          a: "3 × 4 = 12 and 10⁵ × 10⁻² = 10³\n12 × 10³ = 1.2 × 10⁴",
          g: [1, 1],
          w: [
            "12 × 10³ is the value.",
            "Changed correctly to 1.2 × 10⁴."
          ],
          t: "full", l: "Do the multiplication, then tidy the answer into standard form."
        }
      ]
    },
    {
      id: "ma10", lv: "o", topic: "Changing the subject", m: 2,
      q: "Make r the subject of the formula V = πr²h.",
      pts: [
        "r² = V ÷ (πh)",
        "r = √(V ÷ (πh))"
      ],
      s: [
        {
          a: "V = πr²h\nr² = V ÷ (πh)\nr = √(V ÷ (πh))",
          g: [1, 1],
          w: [
            "Both sides are divided by πh.",
            "The square root is taken of the whole of the right-hand side."
          ],
          t: "full", l: "Undo one operation on each line."
        },
        {
          a: "r = V − πh ÷ 2",
          g: [0, 0],
          w: [
            "π and h multiply r², so they must be divided out, not subtracted.",
            "A square is undone by a square root, not by dividing by 2."
          ],
          t: "wrong", l: "Undo multiplying by dividing, and undo squaring by taking the square root."
        },
        {
          a: "V = πr²h\nV ÷ (πh) = r²",
          g: [1, 0],
          w: [
            "r² = V ÷ (πh) is correct.",
            "The subject has to be r, not r²: the square root step is missing."
          ],
          t: "partial", l: "'Make r the subject' is finished only when r stands alone."
        }
      ]
    },
    {
      id: "ma11", lv: "o", topic: "Mean from a table", m: 3,
      q: "A team recorded the goals it scored in 20 matches.\nGoals scored: 0, 1, 2, 3\nNumber of matches: 4, 7, 6, 3\nCalculate the mean number of goals scored per match.",
      pts: [
        "Multiplies each number of goals by its frequency: 0, 7, 12, 9",
        "Total 28 divided by 20",
        "1.4"
      ],
      s: [
        {
          a: "0 + 7 + 12 + 9 = 28\n28 ÷ 4 = 7",
          g: [1, 0, 0],
          w: [
            "The products 0, 7, 12 and 9 are correct.",
            "The total was divided by 4, the number of rows: it must be divided by the 20 matches.",
            "7 is more than the most goals scored in any match."
          ],
          t: "method", l: "Divide by the total frequency, not by the number of rows in the table."
        },
        {
          a: "1.4",
          g: [1, 1, 1],
          w: [
            "No working is shown, but a correct answer shows that the right products were used.",
            "The same is true for the division by 20.",
            "1.4 is correct."
          ],
          t: "working", l: "A correct answer alone earns full marks here. Had it been wrong, there would be nothing to credit."
        },
        {
          a: "(0 + 1 + 2 + 3) ÷ 4 = 1.5",
          g: [0, 0, 0],
          w: [
            "The frequencies are ignored completely.",
            "The sum of the row headings was divided by the number of rows.",
            "1.5 is not the mean."
          ],
          t: "wrong", l: "In a frequency table the frequencies are the data: never leave them out."
        }
      ]
    },
    {
      id: "ma12", lv: "o", topic: "Angles", m: 3,
      q: "In triangle ABC, AB = AC and angle BAC = 40°. Find angle ABC. Give a reason for each step of your working.",
      pts: [
        "Reason: the base angles of an isosceles triangle are equal",
        "Reason: the angles in a triangle add up to 180°",
        "Angle ABC = (180 − 40) ÷ 2 = 70°"
      ],
      s: [
        {
          a: "180 − 40 = 140\n140 ÷ 2 = 70°",
          g: [0, 0, 1],
          w: [
            "No reason is given for halving.",
            "No reason is given for using 180.",
            "70° is correct."
          ],
          t: "command", l: "When a question asks for reasons, the reasons carry marks of their own."
        },
        {
          a: "Angle ABC = angle ACB (base angles of an isosceles triangle are equal)\nAngles in a triangle add up to 180°, so ABC + ACB = 180 − 40 = 140°\nAngle ABC = 140 ÷ 2 = 70°",
          g: [1, 1, 1],
          w: [
            "The isosceles triangle reason is given in full.",
            "The angle sum of a triangle is given.",
            "70° is correct."
          ],
          t: "full", l: "Put each reason in brackets beside the step it explains."
        },
        {
          a: "ABC = ACB because the base angles of an isosceles triangle are equal.\nSo ABC = (180 − 40) ÷ 2 = 70°",
          g: [1, 0, 1],
          w: [
            "The isosceles triangle reason is given.",
            "180 is used but its reason (angles in a triangle add up to 180°) is not written.",
            "70° is correct."
          ],
          t: "partial", l: "Every step needs its own reason, even the one that feels obvious."
        }
      ]
    }
  ];
  if (window.EV && EV.examiner && EV.examiner.loaded) EV.examiner.loaded("maths");
})();
