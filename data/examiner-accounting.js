/* EduVerse · "You are the examiner" · Accounting
   Written by EduVerse. Original exam-style questions, mark schemes and sample answers (not taken from any past paper).
   The businesses and figures are invented. The shape of an item is described at the top of data/examiner-physics.js. */
(function () {
  var P = (window.EV_EXAMINER = window.EV_EXAMINER || {});
  P.accounting = [
    {
      id: "ac01", lv: "o", topic: "The accounting equation", m: 2,
      q: "A business has assets of $85 000 and liabilities of $32 000. Calculate the owner's capital.",
      pts: [
        "Uses capital = assets − liabilities",
        "$53 000"
      ],
      s: [
        {
          a: "Capital = assets − liabilities\n= 85 000 − 32 000\n= $43 000",
          g: [1, 0],
          w: [
            "The equation is correct.",
            "85 000 − 32 000 is 53 000, not 43 000."
          ],
          t: "method", l: "The equation earns a mark of its own: write it before the numbers."
        },
        {
          a: "$58 000",
          g: [0, 0],
          w: [
            "No working is shown, so there is no method to credit.",
            "The answer is wrong, and with nothing else on the page no mark can be given."
          ],
          t: "working", l: "A wrong answer with no working earns nothing: one line of working could have saved a mark."
        },
        {
          a: "Capital = assets − liabilities = 85 000 − 32 000 = $53 000",
          g: [1, 1],
          w: [
            "The equation is correct.",
            "$53 000 is correct."
          ],
          t: "full", l: "Equation, numbers, answer."
        }
      ]
    },
    {
      id: "ac02", lv: "o", topic: "Double entry", m: 2,
      q: "A business buys a motor van for $12 000 and pays by cheque. State the double entry for this transaction.",
      pts: [
        "Debit the Motor van (Motor vehicles) account with $12 000",
        "Credit the Bank account with $12 000"
      ],
      s: [
        {
          a: "Debit Motor van $12 000\nCredit Cash $12 000",
          g: [1, 0],
          w: [
            "The van account is debited.",
            "Payment was by cheque, so the Bank account is credited, not the Cash account."
          ],
          t: "term", l: "Cheque means Bank. Notes and coins mean Cash. They are two different accounts."
        },
        {
          a: "Debit Bank $12 000\nCredit Motor van $12 000",
          g: [0, 0],
          w: [
            "The entries are the wrong way round: an asset that increases is debited.",
            "Money leaving the bank is a credit to the Bank account."
          ],
          t: "wrong", l: "Debit what comes in, credit what goes out."
        },
        {
          a: "Debit: Motor vehicles account $12 000\nCredit: Bank account $12 000",
          g: [1, 1],
          w: [
            "Motor vehicles is debited.",
            "Bank is credited."
          ],
          t: "full", l: "Name both accounts, with the side and the amount."
        }
      ]
    },
    {
      id: "ac03", lv: "o", topic: "Depreciation", m: 3,
      q: "A machine cost $20 000. It is depreciated at 25% a year using the reducing balance method. Calculate the depreciation charge for the second year.",
      pts: [
        "Year 1 depreciation = 25% × 20 000 = $5000",
        "Net book value at the start of year 2 = 20 000 − 5000 = $15 000",
        "Year 2 depreciation = 25% × 15 000 = $3750"
      ],
      s: [
        {
          a: "25% of 20 000 = 5000\nSo the depreciation is $5000 in year 2 as well.",
          g: [1, 0, 0],
          w: [
            "$5000 for year 1 is correct.",
            "The net book value is not worked out.",
            "The same amount every year is the straight-line method: reducing balance uses the reduced value."
          ],
          t: "term", l: "Reducing balance: the percentage is taken from the value left, not from the cost."
        },
        {
          a: "Year 1: 20 000 × 25% = 5000\nValue after year 1 = 15 000\nYear 2: 15 000 × 75% = $11 250",
          g: [1, 1, 0],
          w: [
            "$5000 for year 1.",
            "$15 000 net book value.",
            "$11 250 is the value left at the end of year 2. The question asked for the depreciation charge, which is 25% of 15 000 = $3750."
          ],
          t: "command", l: "Value left and depreciation charge are two different numbers: give the one that was asked for."
        },
        {
          a: "Year 1 depreciation = 25% × 20 000 = $5000\nNet book value = 20 000 − 5000 = $15 000\nYear 2 depreciation = 25% × 15 000 = $3750",
          g: [1, 1, 1],
          w: [
            "$5000 for year 1.",
            "$15 000 net book value.",
            "$3750 for year 2."
          ],
          t: "full", l: "One line for each year, with a label on every number."
        }
      ]
    },
    {
      id: "ac04", lv: "o", topic: "Accounting principles", m: 2,
      q: "Explain the principle of prudence.",
      pts: [
        "Profits and assets should not be overstated (profit is recorded only when it is certain)",
        "Losses and liabilities should be recorded as soon as they are expected"
      ],
      s: [
        {
          a: "The accountant should be prudent and honest when preparing the accounts.",
          g: [0, 0],
          w: [
            "'Be prudent' repeats the word being explained.",
            "Losses are not mentioned."
          ],
          t: "repeat", l: "An explanation cannot use the word it is explaining."
        },
        {
          a: "It means being careful: the profit should not be overstated.",
          g: [1, 0],
          w: [
            "Not overstating profit is the first point.",
            "The second half is missing: expected losses are recorded straight away."
          ],
          t: "partial", l: "Prudence has two halves: do not count profits early, do count losses early."
        },
        {
          a: "Profits should not be overstated, so revenue is only recorded when it is reasonably certain. Losses should be provided for as soon as they are expected, for example by making a provision for doubtful debts.",
          g: [1, 1],
          w: [
            "Profits are not overstated.",
            "Expected losses are provided for at once, with an example."
          ],
          t: "full", l: "State both halves, and add an example if you know one."
        }
      ]
    },
    {
      id: "ac05", lv: "o", topic: "Bank reconciliation", m: 3,
      q: "The cash book of a business shows a debit bank balance of $4200. Cheques of $650 written by the business have not yet been presented to the bank. A deposit of $300 has not yet been credited by the bank. Calculate the balance shown on the bank statement.",
      pts: [
        "Adds the unpresented cheques: 4200 + 650",
        "Subtracts the deposit not yet credited: − 300",
        "$4550"
      ],
      s: [
        {
          a: "4200 − 650 + 300 = $3850",
          g: [0, 0, 0],
          w: [
            "Unpresented cheques have not left the bank yet, so the bank shows more: they are added.",
            "The deposit has not reached the bank yet, so the bank shows less: it is subtracted.",
            "$3850 is not the bank statement balance."
          ],
          t: "wrong", l: "Ask what the bank knows so far: it has not seen the cheques or the deposit."
        },
        {
          a: "Balance as in cash book 4200\nAdd unpresented cheques 650\n4850\nLess deposit not yet credited 300\nBalance as on bank statement $4550",
          g: [1, 1, 1],
          w: [
            "Unpresented cheques are added.",
            "The uncredited deposit is subtracted.",
            "$4550 is correct."
          ],
          t: "full", l: "Set it out as a statement with a label on each line."
        },
        {
          a: "4200 + 650 = $4850",
          g: [1, 0, 0],
          w: [
            "The unpresented cheques are added correctly.",
            "The deposit not yet credited is ignored.",
            "$4850 is not the final balance."
          ],
          t: "partial", l: "Use every figure in the question: each one is there for a reason."
        }
      ]
    },
    {
      id: "ac06", lv: "o", topic: "Gross profit", m: 4,
      q: "A trader has revenue of $90 000 for the year. Opening inventory was $8000, purchases were $52 000 and closing inventory was $10 000. Calculate the cost of sales and the gross profit.",
      pts: [
        "Cost of sales = opening inventory + purchases − closing inventory",
        "8000 + 52 000 − 10 000 = $50 000",
        "Gross profit = revenue − cost of sales",
        "90 000 − their cost of sales ($40 000 when the cost of sales is right)"
      ],
      n: "Own figure rule: a wrong cost of sales that is then used correctly still earns the last mark.",
      s: [
        {
          a: "Cost of sales = 8000 + 52 000 + 10 000 = 70 000\nGross profit = revenue − cost of sales = 90 000 − 70 000 = $20 000",
          g: [0, 0, 1, 1],
          w: [
            "Closing inventory is subtracted, not added.",
            "$70 000 is not the cost of sales.",
            "Revenue minus cost of sales is the right method.",
            "90 000 − 70 000 = 20 000 is correct for the student's own cost of sales (own figure rule)."
          ],
          t: "method", l: "An early error is punished once: later steps that use it correctly still score."
        },
        {
          a: "Cost of sales = opening inventory + purchases − closing inventory\n= 8000 + 52 000 − 10 000 = $50 000\nGross profit = revenue − cost of sales = 90 000 − 50 000 = $40 000",
          g: [1, 1, 1, 1],
          w: [
            "The formula is correct.",
            "$50 000 is the cost of sales.",
            "Revenue minus cost of sales.",
            "$40 000 is the gross profit."
          ],
          t: "full", l: "Cost of sales first, then take it from revenue."
        },
        {
          a: "Cost of sales = opening inventory + purchases − closing inventory\n= 8000 + 52 000 − 10 000 = 50 000\nGross profit = revenue − cost of sales = 90 000 − 50 000 = $30 000",
          g: [1, 1, 1, 0],
          w: [
            "The formula is correct.",
            "$50 000 is the cost of sales.",
            "Revenue minus cost of sales.",
            "90 000 − 50 000 is 40 000: the last subtraction slipped."
          ],
          t: "method", l: "Check the final sum once more: three good marks here, and the easiest one was lost."
        }
      ]
    },
    {
      id: "ac07", lv: "o", topic: "Errors", m: 3,
      q: "Name two types of error that are not shown up by a trial balance, and describe one of them.",
      pts: [
        "First correct type of error",
        "Second correct type of error",
        "A correct description of one of the errors named"
      ],
      n: "Accept: omission · commission · principle · original entry · complete reversal · compensating errors.",
      s: [
        {
          a: "An error of omission, and adding up the trial balance wrongly.",
          g: [1, 0, 0],
          w: [
            "Omission is a correct type.",
            "An adding-up mistake makes the totals disagree, so the trial balance does show it.",
            "Neither error is described."
          ],
          t: "wrong", l: "Read the 'not': the question wants errors that the trial balance cannot find."
        },
        {
          a: "Error of omission and error of principle. An error of omission is when a transaction is left out of the books completely, so neither the debit nor the credit is entered.",
          g: [1, 1, 1],
          w: [
            "Omission is a correct type.",
            "Principle is a second correct type.",
            "The description of omission is correct."
          ],
          t: "full", l: "Name two, then describe one in a full sentence."
        },
        {
          a: "Error of commission and error of original entry.",
          g: [1, 1, 0],
          w: [
            "Commission is a correct type.",
            "Original entry is a second correct type.",
            "No description is given, and the question asked for one."
          ],
          t: "command", l: "'Name... and describe' has two instructions: both must be answered."
        }
      ]
    },
    {
      id: "ac08", lv: "o", topic: "Capital and revenue expenditure", m: 4,
      q: "A shop buys a delivery van and also pays for petrol for the van. Explain which of these is capital expenditure and which is revenue expenditure.",
      pts: [
        "The van is capital expenditure",
        "Reason: it is a non-current asset that will be used for more than one year",
        "The petrol is revenue expenditure",
        "Reason: it is a day-to-day running cost that is used up within the year"
      ],
      s: [
        {
          a: "The van is capital expenditure and the petrol is revenue expenditure.",
          g: [1, 0, 1, 0],
          w: [
            "The van is capital expenditure.",
            "No reason is given for the van.",
            "The petrol is revenue expenditure.",
            "No reason is given for the petrol."
          ],
          t: "list", l: "'Explain which' wants the choice and the reason: the choice alone is half marks."
        },
        {
          a: "The van is revenue expenditure because it helps the shop to earn revenue by delivering goods. The petrol is capital expenditure because it is paid for out of the owner's capital.",
          g: [0, 0, 0, 0],
          w: [
            "The van is capital expenditure.",
            "The reason is built on the wrong meaning of 'revenue'.",
            "The petrol is revenue expenditure.",
            "The reason is built on the wrong meaning of 'capital'."
          ],
          t: "wrong", l: "Do not guess a term from its everyday meaning: learn the accounting meaning."
        },
        {
          a: "The van is capital expenditure because it is a non-current asset: the shop will use it for several years. The petrol is revenue expenditure because it is a running cost of the van that is used up in a short time.",
          g: [1, 1, 1, 1],
          w: [
            "The van is capital expenditure.",
            "It is a non-current asset used for several years.",
            "The petrol is revenue expenditure.",
            "It is a running cost that is quickly used up."
          ],
          t: "full", l: "Capital: lasts for years. Revenue: used up in running the business."
        }
      ]
    },
    {
      id: "ac09", lv: "a", topic: "Partnerships", m: 4,
      q: "Asif and Bina are partners who share profits and losses in the ratio 3 : 2. The profit for the year is $60 000. Interest on capital is $4000 for Asif and $2000 for Bina. Bina also receives a salary of $9000. Calculate each partner's share of the residual profit.",
      pts: [
        "Interest on capital and salary total 4000 + 2000 + 9000 = $15 000",
        "Residual profit = 60 000 − 15 000 = $45 000",
        "Asif: 3/5 × 45 000 = $27 000",
        "Bina: 2/5 × 45 000 = $18 000"
      ],
      s: [
        {
          a: "Residual profit = 60 000 − 4000 − 2000 − 9000 = 45 000\nAsif = 45 000 ÷ 2 = $22 500\nBina = $22 500",
          g: [1, 1, 0, 0],
          w: [
            "All three items, $15 000 in total, are taken away.",
            "The residual profit of $45 000 is correct.",
            "The profit was shared equally: the ratio is 3 : 2, so Asif gets $27 000.",
            "Bina gets $18 000."
          ],
          t: "method", l: "Underline the ratio in the question so that it is used at the end."
        },
        {
          a: "Interest and salary = 4000 + 2000 + 9000 = 15 000\nResidual profit = 60 000 + 15 000 = 75 000\nAsif = 2/5 × 75 000 = $30 000\nBina = 3/5 × 75 000 = $45 000",
          g: [1, 0, 0, 0],
          w: [
            "The total of $15 000 is correct.",
            "It must be taken away from the profit, not added to it.",
            "The ratio is the wrong way round as well: Asif has the 3 in 3 : 2.",
            "Bina has the 2 in 3 : 2, so her share is the smaller one."
          ],
          t: "wrong", l: "Interest and salaries are paid out of the profit: they reduce what is left to share."
        },
        {
          a: "Interest on capital 4000 + 2000 = 6000, salary 9000, total 15 000\nResidual profit = 60 000 − 15 000 = $45 000\nAsif 3/5 × 45 000 = $27 000\nBina 2/5 × 45 000 = $18 000",
          g: [1, 1, 1, 1],
          w: [
            "$15 000 in total.",
            "$45 000 residual profit.",
            "Asif receives $27 000.",
            "Bina receives $18 000."
          ],
          t: "full", l: "Take off interest and salaries first, then share what is left in the ratio."
        }
      ]
    },
    {
      id: "ac10", lv: "a", topic: "Costing methods", m: 4,
      q: "Explain two differences between marginal costing and absorption costing.",
      pts: [
        "Marginal costing charges only the variable costs to each unit",
        "In marginal costing, fixed costs are treated as costs of the period",
        "Absorption costing includes a share of the fixed production overheads in the cost of each unit",
        "So inventory is valued higher under absorption costing (and the reported profit can differ)"
      ],
      s: [
        {
          a: "Marginal costing only uses the variable costs for each unit. Absorption costing also includes fixed production overheads in the cost of a unit.",
          g: [1, 0, 1, 0],
          w: [
            "Only variable costs in marginal costing.",
            "It does not say what happens to fixed costs in marginal costing.",
            "Fixed production overheads are included in absorption costing.",
            "The effect on the value of inventory is not mentioned."
          ],
          t: "partial", l: "One difference, stated from both sides, is two marks: the question asked for two."
        },
        {
          a: "Marginal costing is used for making decisions and absorption costing is used in the final accounts.",
          g: [0, 0, 0, 0],
          w: [
            "It does not say which costs are charged to a unit.",
            "Fixed costs are not mentioned.",
            "Overheads are not mentioned.",
            "Inventory is not mentioned. What each method is used for is not a difference in how it works."
          ],
          t: "vague", l: "Answer about how the two methods treat costs: that is where the marks are."
        },
        {
          a: "In marginal costing only variable costs are charged to each unit, and the fixed costs are written off in full in the period they belong to. In absorption costing each unit also carries a share of the fixed production overheads. This means closing inventory has a higher value under absorption costing, so the two methods can show different profits.",
          g: [1, 1, 1, 1],
          w: [
            "Only variable costs are charged to units.",
            "Fixed costs are written off in the period.",
            "Units carry a share of fixed production overheads.",
            "Inventory is valued higher, and profits can differ."
          ],
          t: "full", l: "How costs are treated, then what that does to inventory and profit."
        }
      ]
    },
    {
      id: "ac11", lv: "a", topic: "Variances", m: 3,
      q: "The standard for one month's production is 500 kg of material at $4.00 per kg. In the month the business actually bought and used 520 kg at $3.80 per kg. Calculate the material price variance, and state whether it is favourable or adverse.",
      pts: [
        "Uses (standard price − actual price) × actual quantity",
        "(4.00 − 3.80) × 520 = $104",
        "Favourable"
      ],
      s: [
        {
          a: "(4.00 − 3.80) × 520 = $104 adverse",
          g: [1, 1, 0],
          w: [
            "The right formula is used.",
            "$104 is the right value.",
            "The business paid less than the standard price, so the variance is favourable."
          ],
          t: "wrong", l: "Paying less than standard is good news: favourable."
        },
        {
          a: "The price was lower than standard, so the variance is favourable.\n0.20 × 500 = $100",
          g: [0, 0, 1],
          w: [
            "The price difference has to be multiplied by the actual quantity (520 kg), not the standard quantity.",
            "$100 is not the variance.",
            "Favourable is correct, with the reason."
          ],
          t: "method", l: "A price variance always uses the actual quantity."
        },
        {
          a: "Material price variance = (standard price − actual price) × actual quantity\n= (4.00 − 3.80) × 520\n= $104 favourable",
          g: [1, 1, 1],
          w: [
            "The formula is correct.",
            "$104 is correct.",
            "Favourable is the right direction."
          ],
          t: "full", l: "Formula, value, direction: three marks."
        }
      ]
    },
    {
      id: "ac12", lv: "a", topic: "Goodwill", m: 3,
      q: "Explain what is meant by goodwill, and why an adjustment for goodwill is made when a new partner joins a partnership.",
      pts: [
        "Goodwill is the amount by which the value of the whole business is more than the value of its separate net assets",
        "It comes from things such as reputation, loyal customers, location or skilled staff",
        "The new partner will benefit from goodwill that the existing partners built up, so the adjustment rewards the existing partners for it"
      ],
      s: [
        {
          a: "Goodwill is the good name of the business.",
          g: [0, 1, 0],
          w: [
            "It does not say that goodwill is a value: the extra worth of the business above its net assets.",
            "A good name (reputation) is one of the things goodwill comes from.",
            "The new partner is not mentioned."
          ],
          t: "vague", l: "In accounting, goodwill is an amount of money: say what the amount measures."
        },
        {
          a: "Goodwill is the extra amount a business is worth above the value of its net assets. It exists because of things like a good reputation and regular customers.",
          g: [1, 1, 0],
          w: [
            "The extra worth above the net assets.",
            "Reputation and regular customers.",
            "The second part of the question, about the new partner, is not answered."
          ],
          t: "partial", l: "Questions with 'and why' have two parts: check that both are answered."
        },
        {
          a: "Goodwill is the difference between what the business as a whole is worth and the value of its separate net assets. It comes from things such as its reputation and its loyal customers. The existing partners built this up, and a new partner will share in the profits it brings, so an adjustment is made to credit the existing partners with its value.",
          g: [1, 1, 1],
          w: [
            "The whole business is worth more than its separate net assets.",
            "Reputation and loyal customers.",
            "The existing partners are credited because the new partner will share the benefit."
          ],
          t: "full", l: "What it is, where it comes from, why the old partners are rewarded."
        }
      ]
    }
  ];
  if (window.EV && EV.examiner && EV.examiner.loaded) EV.examiner.loaded("accounting");
})();
