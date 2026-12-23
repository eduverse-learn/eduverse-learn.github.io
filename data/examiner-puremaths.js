/* EduVerse · "You are the examiner" · Additional Mathematics (O Level / IGCSE) and Pure Mathematics (A Level)
   Written by EduVerse. Original exam-style questions, mark schemes and sample answers (not taken from any past paper).
   The shape of an item is described at the top of data/examiner-physics.js. */
(function () {
  var P = (window.EV_EXAMINER = window.EV_EXAMINER || {});
  P.puremaths = [
    {
      id: "pm01", lv: "o", topic: "Differentiation", m: 3,
      q: "The equation of a curve is y = 4x³ − 6x + 5. Find dy/dx, and use it to find the gradient of the curve at the point where x = 2.",
      pts: [
        "Differentiates 4x³ to get 12x²",
        "Differentiates −6x + 5 to get −6 (the constant disappears)",
        "Gradient at x = 2 is 12 × 2² − 6 = 42"
      ],
      s: [
        {
          a: "dy/dx = 12x² − 6\nAt x = 2: gradient = 12 × 2 − 6 = 18",
          g: [1, 1, 0],
          w: [
            "12x² is correct.",
            "−6 is correct and the 5 has gone.",
            "The 2 was not squared: 12 × 2² − 6 = 42."
          ],
          t: "method", l: "Substitute slowly: the power is the easiest thing to drop."
        },
        {
          a: "dy/dx = 12x² − 6 + 5\nAt x = 2: 48 − 6 + 5 = 47",
          g: [1, 0, 0],
          w: [
            "12x² is correct.",
            "The constant 5 should disappear when you differentiate.",
            "47 is not the gradient."
          ],
          t: "wrong", l: "A constant differentiates to zero: it must not stay in dy/dx."
        },
        {
          a: "dy/dx = 12x² − 6\nWhen x = 2, dy/dx = 12(4) − 6 = 42",
          g: [1, 1, 1],
          w: [
            "12x² is correct.",
            "−6, with no constant.",
            "42 is the gradient."
          ],
          t: "full", l: "Differentiate term by term, then substitute."
        }
      ]
    },
    {
      id: "pm02", lv: "o", topic: "Discriminant", m: 3,
      q: "Find the values of k for which the equation x² + kx + 9 = 0 has two equal roots.",
      pts: [
        "Uses the condition b² − 4ac = 0 for equal roots",
        "b² − 4ac = k² − 36",
        "k = 6 or k = −6"
      ],
      s: [
        {
          a: "b² − 4ac > 0\nk² − 36 > 0\nk > 6",
          g: [0, 1, 0],
          w: [
            "'Greater than 0' is the condition for two different roots: equal roots need b² − 4ac = 0.",
            "k² − 36 is the correct discriminant.",
            "The answer should be the two values 6 and −6, not an inequality."
          ],
          t: "wrong", l: "Equal roots: discriminant equals zero. Learn the three cases apart."
        },
        {
          a: "For equal roots b² − 4ac = 0\nk² − 4(1)(9) = 0\nk² = 36\nk = 6 or k = −6",
          g: [1, 1, 1],
          w: [
            "The condition for equal roots is stated.",
            "k² − 36 is the discriminant.",
            "Both values of k are given."
          ],
          t: "full", l: "State the condition first, then solve."
        },
        {
          a: "b² − 4ac = 0\nk² − 36 = 0\nk² = 36\nk = 6",
          g: [1, 1, 0],
          w: [
            "The condition for equal roots is stated.",
            "k² − 36 is the discriminant.",
            "k² = 36 has two solutions, and −6 is missing. The question asked for 'values'."
          ],
          t: "partial", l: "When you take a square root, remember the negative answer too."
        }
      ]
    },
    {
      id: "pm03", lv: "o", topic: "Logarithms", m: 3,
      q: "Solve the equation log₂(x + 3) − log₂ x = 3.",
      pts: [
        "Combines the logarithms: log₂((x + 3) ÷ x) = 3",
        "Removes the logarithm: (x + 3) ÷ x = 2³ = 8",
        "x = 3/7"
      ],
      s: [
        {
          a: "log₂((x + 3)/x) = 3\n(x + 3)/x = 3² = 9\nx + 3 = 9x\nx = 3/8",
          g: [1, 0, 0],
          w: [
            "The two logarithms are combined correctly.",
            "The base is 2 and the power is 3, so the right-hand side is 2³ = 8, not 3².",
            "3/8 is not the solution."
          ],
          t: "wrong", l: "log₂(A) = 3 means A = 2³: the base is raised to the power."
        },
        {
          a: "log₂((x + 3)/x) = 3\n(x + 3)/x = 2³ = 8\nx + 3 = 8x\n3 = 9x\nx = 1/3",
          g: [1, 1, 0],
          w: [
            "The two logarithms are combined correctly.",
            "2³ = 8 is correct.",
            "8x − x is 7x, not 9x, so x should be 3/7."
          ],
          t: "method", l: "Two method marks are safe before the algebra slip."
        },
        {
          a: "log₂((x + 3)/x) = 3\n(x + 3)/x = 8\nx + 3 = 8x\n7x = 3\nx = 3/7",
          g: [1, 1, 1],
          w: [
            "The two logarithms are combined.",
            "The logarithm is removed correctly, with 8 on the right.",
            "x = 3/7 is correct."
          ],
          t: "full", l: "Combine, remove the log, solve."
        }
      ]
    },
    {
      id: "pm04", lv: "o", topic: "Binomial expansion", m: 3,
      q: "Find the coefficient of x² in the expansion of (2 + 3x)⁵.",
      pts: [
        "Picks the right term: ⁵C₂ × 2³ × (3x)²",
        "⁵C₂ = 10 and 2³ = 8",
        "(3x)² = 9x², so the coefficient is 10 × 8 × 9 = 720"
      ],
      s: [
        {
          a: "⁵C₂ × 2³ × (3x)²\n= 10 × 8 × 3x²\n= 240x²\nCoefficient = 240",
          g: [1, 1, 0],
          w: [
            "The right term is chosen.",
            "10 and 8 are correct.",
            "(3x)² is 9x², not 3x²: the 3 must be squared as well."
          ],
          t: "method", l: "The bracket means everything inside is squared, the number too."
        },
        {
          a: "x² term = ⁵C₂ × 2³ × (3x)²\n= 10 × 8 × 9x²\n= 720x²\nThe coefficient is 720.",
          g: [1, 1, 1],
          w: [
            "The right term is chosen.",
            "10 and 8 are correct.",
            "9x² is correct and the coefficient is 720."
          ],
          t: "full", l: "Write the term in full before you work anything out."
        },
        {
          a: "⁵C₂ × 2³ × (3x)²\n= 5 × 8 × 9x²\n= 360x²",
          g: [1, 0, 0],
          w: [
            "The right term is chosen.",
            "⁵C₂ is 10, not 5.",
            "The coefficient should be 720."
          ],
          t: "method", l: "Choosing the correct term is worth a mark by itself."
        }
      ]
    },
    {
      id: "pm05", lv: "o", topic: "Trigonometric equations", m: 3,
      q: "Solve the equation 2 cos x + 1 = 0 for 0° ≤ x ≤ 360°.",
      pts: [
        "cos x = −½",
        "x = 120°",
        "x = 240°"
      ],
      s: [
        {
          a: "2 cos x = −1\ncos x = −0.5\nx = 120°",
          g: [1, 1, 0],
          w: [
            "cos x = −0.5 is correct.",
            "120° is correct.",
            "There is a second angle in the range, 240°, and it is missing."
          ],
          t: "partial", l: "Check the whole range: a trig equation usually has more than one answer."
        },
        {
          a: "cos x = −1/2\nx = cos⁻¹(1/2) = 60°\nand 360 − 60 = 300°",
          g: [1, 0, 0],
          w: [
            "cos x = −1/2 is correct.",
            "The minus sign was dropped: 60° has a cosine of +½.",
            "300° also has a cosine of +½."
          ],
          t: "wrong", l: "Cosine is negative in the second and third quadrants: check where your angles are."
        },
        {
          a: "cos x = −½\nThe basic angle is 60°. Cosine is negative in the second and third quadrants.\nx = 180 − 60 = 120° and x = 180 + 60 = 240°",
          g: [1, 1, 1],
          w: [
            "cos x = −½ is correct.",
            "120° is the first angle.",
            "240° is the second angle."
          ],
          t: "full", l: "Basic angle first, then use the sign to choose the quadrants."
        }
      ]
    },
    {
      id: "pm06", lv: "o", topic: "Integration", m: 3,
      q: "Find ∫ (6x² − 4x + 1) dx.",
      pts: [
        "6x² integrates to 2x³",
        "−4x + 1 integrates to −2x² + x",
        "+ c (the constant of integration)"
      ],
      s: [
        {
          a: "2x³ − 2x² + x",
          g: [1, 1, 0],
          w: [
            "2x³ is correct.",
            "−2x² + x is correct.",
            "The constant of integration is missing, and it has a mark of its own."
          ],
          t: "partial", l: "No limits on the integral sign means + c, every time."
        },
        {
          a: "6x³ − 4x² + x + c",
          g: [0, 0, 1],
          w: [
            "The power was raised but the term was not divided by the new power: 6x³ ÷ 3 = 2x³.",
            "The same slip: −4x² ÷ 2 = −2x².",
            "+ c is there."
          ],
          t: "wrong", l: "Raise the power by one, then divide by the new power."
        },
        {
          a: "∫ (6x² − 4x + 1) dx = 2x³ − 2x² + x + c",
          g: [1, 1, 1],
          w: [
            "2x³ is correct.",
            "−2x² + x is correct.",
            "+ c is included."
          ],
          t: "full", l: "Differentiate your answer in your head: you should get the question back."
        }
      ]
    },
    {
      id: "pm07", lv: "a", topic: "Product rule", m: 3,
      q: "Differentiate y = x² e^(3x) with respect to x.",
      pts: [
        "Uses the product rule: (first × derivative of second) + (second × derivative of first)",
        "The derivative of e^(3x) is 3e^(3x)",
        "dy/dx = 2x e^(3x) + 3x² e^(3x)"
      ],
      n: "Accept any correct form, for example x e^(3x) (2 + 3x).",
      s: [
        {
          a: "u = x², v = e^(3x)\nu' = 2x, v' = 3e^(3x)\ndy/dx = u'v + uv'\n= 2x e^(3x) + 3x e^(3x)",
          g: [1, 1, 0],
          w: [
            "The product rule is written and used.",
            "3e^(3x) is correct.",
            "The second term lost its square: x² × 3e^(3x) is 3x² e^(3x)."
          ],
          t: "method", l: "Copy each part carefully into the rule: slips happen in the copying."
        },
        {
          a: "u = x², v = e^(3x)\ndu/dx = 2x, dv/dx = 3e^(3x)\ndy/dx = 2x × 3e^(3x) = 6x e^(3x)",
          g: [0, 1, 0],
          w: [
            "The two derivatives were multiplied together: that is not the product rule.",
            "3e^(3x) is correct.",
            "6x e^(3x) is not the derivative."
          ],
          t: "wrong", l: "The derivative of a product is not the product of the derivatives."
        },
        {
          a: "dy/dx = x² × 3e^(3x) + e^(3x) × 2x\n= x e^(3x) (3x + 2)",
          g: [1, 1, 1],
          w: [
            "The product rule is used correctly.",
            "3e^(3x) is correct.",
            "The factorised answer is the same as 2x e^(3x) + 3x² e^(3x)."
          ],
          t: "full", l: "A correct answer in a different form is still correct."
        }
      ]
    },
    {
      id: "pm08", lv: "a", topic: "Arithmetic progressions", m: 3,
      q: "The first term of an arithmetic progression is 7 and the common difference is 4. Find the sum of the first 20 terms.",
      pts: [
        "States or uses Sₙ = n/2 [2a + (n − 1)d]",
        "S₂₀ = 20/2 × (2 × 7 + 19 × 4)",
        "900"
      ],
      s: [
        {
          a: "Sₙ = n/2 [2a + (n − 1)d]\nS₂₀ = 20/2 × (14 + 20 × 4)\n= 10 × 94 = 940",
          g: [1, 0, 0],
          w: [
            "The formula is stated correctly.",
            "n − 1 is 19, but 20 was used.",
            "940 is not the sum."
          ],
          t: "method", l: "Writing the formula first earns a mark even if the substitution slips."
        },
        {
          a: "20th term = a + 19d = 7 + 19 × 4 = 83",
          g: [0, 0, 0],
          w: [
            "This is the formula for a term, not for a sum.",
            "The sum is never worked out.",
            "83 is the 20th term: the question asked for the sum of the first 20 terms."
          ],
          t: "command", l: "A correct answer to a different question earns nothing: 'sum' and 'term' are not the same."
        },
        {
          a: "S₂₀ = 20/2 × [2(7) + 19(4)]\n= 10 × (14 + 76)\n= 10 × 90\n= 900",
          g: [1, 1, 1],
          w: [
            "The sum formula is used.",
            "The numbers are substituted correctly.",
            "900 is the sum."
          ],
          t: "full", l: "Substitute, simplify the bracket, multiply."
        }
      ]
    },
    {
      id: "pm09", lv: "a", topic: "Definite integration", m: 4,
      q: "Find the exact value of the integral of 3√x with respect to x, between the limits x = 1 and x = 4.",
      pts: [
        "Writes √x as x^(1/2)",
        "Integrates 3x^(1/2) to get 2x^(3/2)",
        "Substitutes both limits and subtracts: 2 × 4^(3/2) − 2 × 1^(3/2)",
        "14"
      ],
      s: [
        {
          a: "3√x = 3x^(1/2)\nIntegral = 3x^(3/2) ÷ (3/2) = 2x^(3/2)\n= 2 × 4^(3/2) = 16",
          g: [1, 1, 0, 0],
          w: [
            "The root is written as a power.",
            "2x^(3/2) is correct.",
            "Only the upper limit was used: the value at x = 1 must be subtracted.",
            "16 is not the answer."
          ],
          t: "partial", l: "A definite integral needs both limits: top value minus bottom value."
        },
        {
          a: "3√x = 3x^(1/2)\n3 × ½ x^(−1/2) = 1.5x^(−1/2)\nAt x = 4: 0.75. At x = 1: 1.5\n0.75 − 1.5 = −0.75",
          g: [1, 0, 0, 0],
          w: [
            "The root is written as a power.",
            "This is differentiation: the power went down instead of up.",
            "The limits were put into the wrong expression, so this cannot score.",
            "−0.75 is not the answer."
          ],
          t: "wrong", l: "Integrating raises the power. Differentiating lowers it. Check which you are doing."
        },
        {
          a: "∫ 3x^(1/2) dx = 2x^(3/2)\nBetween 1 and 4: 2(4)^(3/2) − 2(1)^(3/2)\n= 2(8) − 2(1)\n= 14",
          g: [1, 1, 1, 1],
          w: [
            "The root is written as a power.",
            "2x^(3/2) is correct.",
            "Both limits are substituted and subtracted.",
            "14 is the exact value."
          ],
          t: "full", l: "Rewrite, integrate, substitute both limits, subtract."
        }
      ]
    },
    {
      id: "pm10", lv: "a", topic: "Circles", m: 3,
      q: "A circle has equation x² + y² − 6x + 4y − 12 = 0. Find the coordinates of its centre and its radius.",
      pts: [
        "Completes the square: (x − 3)² and (y + 2)²",
        "Centre (3, −2)",
        "Radius 5"
      ],
      s: [
        {
          a: "(x − 3)² + (y + 2)² = 12\nCentre (−3, 2), radius √12",
          g: [1, 0, 0],
          w: [
            "Both squared brackets are correct.",
            "The signs are the wrong way round: (x − 3)² gives x = 3 and (y + 2)² gives y = −2.",
            "The 9 and the 4 were not added to the 12: the right-hand side should be 25, so the radius is 5."
          ],
          t: "wrong", l: "The centre takes the opposite signs to the numbers in the brackets."
        },
        {
          a: "(x − 3)² − 9 + (y + 2)² − 4 − 12 = 0\n(x − 3)² + (y + 2)² = 25\nCentre (3, −2), radius 25",
          g: [1, 1, 0],
          w: [
            "The square is completed correctly.",
            "Centre (3, −2).",
            "25 is the radius squared: the radius is √25 = 5."
          ],
          t: "method", l: "The number on the right is r², not r."
        },
        {
          a: "(x − 3)² − 9 + (y + 2)² − 4 − 12 = 0\n(x − 3)² + (y + 2)² = 25\nCentre (3, −2) and radius 5",
          g: [1, 1, 1],
          w: [
            "The square is completed correctly.",
            "Centre (3, −2).",
            "The radius is 5."
          ],
          t: "full", l: "Complete the square for x and for y, then read off the centre and r²."
        }
      ]
    },
    {
      id: "pm11", lv: "a", topic: "Trigonometric identities", m: 3,
      q: "Show that (1 − cos²θ) ÷ (sin θ cos θ) ≡ tan θ.",
      pts: [
        "Replaces 1 − cos²θ with sin²θ",
        "Cancels sin θ to reach sin θ ÷ cos θ",
        "Finishes with = tan θ, with no step missing"
      ],
      s: [
        {
          a: "1 − cos²θ = sin²θ, so it equals tan θ.",
          g: [1, 0, 0],
          w: [
            "The identity sin²θ + cos²θ = 1 is used correctly.",
            "No cancelling is shown.",
            "The answer was given in the question, so writing it down proves nothing: the steps are the marks."
          ],
          t: "working", l: "In a 'show that' question the answer is free: every mark is for the steps."
        },
        {
          a: "(1 − cos²θ) ÷ (sin θ cos θ)\n= sin²θ ÷ (sin θ cos θ)\n= sin θ ÷ cos θ",
          g: [1, 1, 0],
          w: [
            "sin²θ replaces 1 − cos²θ.",
            "One sin θ is cancelled correctly.",
            "It stops one line early: '= tan θ' is never written."
          ],
          t: "partial", l: "A proof ends on the thing you were asked to show: write the last line."
        },
        {
          a: "Left-hand side = (1 − cos²θ) ÷ (sin θ cos θ)\n= sin²θ ÷ (sin θ cos θ)   (using sin²θ + cos²θ = 1)\n= sin θ ÷ cos θ\n= tan θ = right-hand side",
          g: [1, 1, 1],
          w: [
            "sin²θ replaces 1 − cos²θ, with the identity quoted.",
            "sin θ is cancelled.",
            "The last line reaches tan θ."
          ],
          t: "full", l: "Start from one side and work, line by line, to the other."
        }
      ]
    },
    {
      id: "pm12", lv: "a", topic: "Geometric progressions", m: 3,
      q: "The first term of a geometric progression is 12 and the second term is 9. Find the sum to infinity.",
      pts: [
        "Common ratio r = 9 ÷ 12 = 0.75",
        "Uses sum to infinity = a ÷ (1 − r)",
        "48"
      ],
      s: [
        {
          a: "r = 12 ÷ 9 = 1.33\nS = a ÷ (1 − r) = 12 ÷ (1 − 1.33) = −36",
          g: [0, 1, 0],
          w: [
            "The ratio is upside down: it is the second term divided by the first.",
            "The sum to infinity formula is correct.",
            "−36 is wrong. A ratio bigger than 1 would have no sum to infinity at all, which is a sign to go back and check."
          ],
          t: "method", l: "The common ratio is a term divided by the one before it."
        },
        {
          a: "The terms go down by 3 each time: 12, 9, 6, 3, 0\nSum = 12 + 9 + 6 + 3 = 30",
          g: [0, 0, 0],
          w: [
            "A common difference was found, but a geometric progression has a common ratio.",
            "The sum to infinity formula is not used.",
            "30 is not the answer."
          ],
          t: "term", l: "Geometric means multiply by a ratio. Arithmetic means add a difference."
        },
        {
          a: "r = 9/12 = 3/4\nS∞ = a ÷ (1 − r) = 12 ÷ (1 − 3/4) = 12 ÷ 1/4 = 48",
          g: [1, 1, 1],
          w: [
            "r = 3/4 is correct.",
            "The formula is used.",
            "48 is the sum to infinity."
          ],
          t: "full", l: "Find r, check it is between −1 and 1, then use a ÷ (1 − r)."
        }
      ]
    }
  ];
  if (window.EV && EV.examiner && EV.examiner.loaded) EV.examiner.loaded("puremaths");
})();
