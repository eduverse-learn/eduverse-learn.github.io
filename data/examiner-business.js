/* EduVerse · "You are the examiner" · Business
   Written by EduVerse. Original exam-style questions, mark schemes and sample answers (not taken from any past paper).
   The businesses and people in the questions are invented.
   The shape of an item is described at the top of data/examiner-physics.js. */
(function () {
  var P = (window.EV_EXAMINER = window.EV_EXAMINER || {});
  P.business = [
    {
      id: "bu01", lv: "o", topic: "Limited liability", m: 2,
      q: "What is meant by 'limited liability'?",
      pts: [
        "The owners (shareholders) can lose only the money they invested in the business",
        "Their personal possessions cannot be taken to pay the debts of the business"
      ],
      s: [
        {
          a: "The owners can only lose the money they put into the business.",
          g: [1, 0],
          w: [
            "Losing only what was invested is the first point.",
            "It does not add that their personal possessions are safe."
          ],
          t: "partial", l: "Two marks for a meaning: give the idea, then one more detail."
        },
        {
          a: "It means the business has a limit on how much debt it is allowed to have.",
          g: [0, 0],
          w: [
            "The limit is on what the owners can lose, not on how much the business can borrow.",
            "Personal possessions are not mentioned."
          ],
          t: "wrong", l: "The words of a term can mislead: learn what it means, do not guess from the name."
        },
        {
          a: "If the business fails, the shareholders lose only the amount they invested. Their own belongings, such as a house or a car, cannot be taken to pay the debts of the business.",
          g: [1, 1],
          w: [
            "They lose only the amount invested.",
            "Their own belongings cannot be taken."
          ],
          t: "full", l: "What the owners can lose, and what they cannot."
        }
      ]
    },
    {
      id: "bu02", lv: "o", topic: "Break-even", m: 3,
      q: "Sana sells handmade candles for $8 each. The variable cost of one candle is $3. Her fixed costs are $2000 a month. Calculate how many candles Sana must sell each month to break even.",
      pts: [
        "Contribution per candle = 8 − 3 = $5",
        "Break-even output = fixed costs ÷ contribution per candle = 2000 ÷ 5",
        "400 candles"
      ],
      s: [
        {
          a: "8 − 3 = 5\nBreak-even = 2000 × 5 = 10 000 candles",
          g: [1, 0, 0],
          w: [
            "The contribution of $5 is correct.",
            "Fixed costs are divided by the contribution, not multiplied.",
            "10 000 candles is not the break-even output."
          ],
          t: "method", l: "The first step earns its mark even when the next step goes wrong."
        },
        {
          a: "Contribution = selling price − variable cost = 8 − 3 = $5\nBreak-even = fixed costs ÷ contribution = 2000 ÷ 5 = 400 candles",
          g: [1, 1, 1],
          w: [
            "Contribution is $5.",
            "2000 ÷ 5 is the right calculation.",
            "400 candles is correct."
          ],
          t: "full", l: "Contribution first, then fixed costs ÷ contribution."
        },
        {
          a: "Contribution = $5\n2000 ÷ 5 = 40 candles",
          g: [1, 1, 0],
          w: [
            "Contribution is $5.",
            "2000 ÷ 5 is the right calculation.",
            "2000 ÷ 5 is 400, not 40."
          ],
          t: "method", l: "Check the size of the answer: 40 candles at $5 each would cover only $200."
        }
      ]
    },
    {
      id: "bu03", lv: "o", topic: "Motivation", m: 4,
      q: "Ali owns a small bakery with four workers. He cannot afford to raise their wages. Identify and explain two non-financial ways Ali could motivate his workers.",
      pts: [
        "First non-financial way, such as job rotation, praise, training or more responsibility",
        "Explains how the first way would motivate the bakery workers",
        "Second non-financial way",
        "Explains how the second way would motivate the bakery workers"
      ],
      s: [
        {
          a: "Job rotation and training.",
          g: [1, 0, 1, 0],
          w: [
            "Job rotation is a correct non-financial way.",
            "Nothing explains how job rotation would motivate the workers.",
            "Training is a correct non-financial way.",
            "Nothing explains how training would motivate them either."
          ],
          t: "list", l: "'Identify and explain' is two jobs: the list is only the first one."
        },
        {
          a: "He could give them a bonus when they sell more bread. He could also praise them.",
          g: [0, 0, 1, 0],
          w: [
            "A bonus is money, and the question asked for non-financial ways.",
            "There is nothing here to explain, because the way is not accepted.",
            "Praise is a correct non-financial way.",
            "It does not say how praise would motivate the workers."
          ],
          t: "command", l: "One word in the question (non-financial) rules out half of this answer."
        },
        {
          a: "Ali could use job rotation, so the workers swap between baking, decorating and serving customers. Their day is less boring, so they work with more interest. He could also give more responsibility, for example letting one worker plan the day's baking. Being trusted makes workers feel valued, so they try harder.",
          g: [1, 1, 1, 1],
          w: [
            "Job rotation is a non-financial way.",
            "Less boredom in the bakery leads to more interest in the work.",
            "More responsibility is a second non-financial way.",
            "Feeling trusted and valued leads to more effort."
          ],
          t: "full", l: "Name the way, then use the business in the question to explain it."
        }
      ]
    },
    {
      id: "bu04", lv: "o", topic: "Pricing", m: 3,
      q: "A new company begins selling mobile phones in a market that already has several strong competitors. It sets a low price at first to win customers quickly. Name this pricing method and explain one disadvantage of it for the company.",
      pts: [
        "Penetration pricing",
        "A disadvantage: the low price means little or no profit on each phone sold",
        "Developed: for example, revenue may not cover the costs of entering the market, or customers may leave when the price is raised later"
      ],
      s: [
        {
          a: "Price skimming. The disadvantage is that the company makes less profit on each phone.",
          g: [0, 1, 0],
          w: [
            "Skimming is a high starting price: a low starting price is penetration pricing.",
            "Less profit on each phone is a correct disadvantage of the low price.",
            "The disadvantage is not developed."
          ],
          t: "term", l: "The wrong name loses only its own mark: the rest is marked for what it says."
        },
        {
          a: "This is penetration pricing. A disadvantage is that the low price gives a very small profit on each phone. The company has high costs when it starts, such as advertising, so it may make a loss until it can raise the price, and then some customers may switch back to competitors.",
          g: [1, 1, 1],
          w: [
            "Penetration pricing.",
            "A very small profit on each phone.",
            "The risk of a loss, and of losing customers when the price rises."
          ],
          t: "full", l: "Name it, give the disadvantage, then say what that means for this company."
        },
        {
          a: "Penetration pricing. The disadvantage is low profit.",
          g: [1, 1, 0],
          w: [
            "Penetration pricing.",
            "Low profit is the disadvantage.",
            "'Explain' needs one more step: why low profit is a problem for a new company."
          ],
          t: "context", l: "After a point, add 'which means that, for this company...' to earn the development mark."
        }
      ]
    },
    {
      id: "bu05", lv: "o", topic: "Profit", m: 2,
      q: "Explain the difference between gross profit and net profit (profit for the year).",
      pts: [
        "Gross profit = revenue − cost of sales",
        "Net profit = gross profit − expenses (overheads)"
      ],
      s: [
        {
          a: "Gross profit is revenue minus the cost of sales, so it is all the money from sales before anything is taken off. Net profit is what is left.",
          g: [0, 0],
          w: [
            "The first half is right, but then it says nothing is taken off. The two halves disagree, so the mark cannot be given.",
            "'What is left' does not say after taking away what."
          ],
          t: "contra", l: "Do not add a second sentence that undoes the first: a contradiction loses the mark."
        },
        {
          a: "Gross profit is revenue minus the cost of sales. Net profit is the gross profit minus all the other expenses, such as rent and wages.",
          g: [1, 1],
          w: [
            "Revenue minus cost of sales.",
            "Gross profit minus the other expenses."
          ],
          t: "full", l: "Two short formulas in words answer this completely."
        },
        {
          a: "Gross profit is the profit before the expenses are taken off, and net profit is the profit after the expenses are taken off.",
          g: [0, 1],
          w: [
            "It does not say how gross profit is worked out: revenue minus cost of sales.",
            "Net profit as the profit after expenses is correct."
          ],
          t: "vague", l: "Say how each one is worked out, not just which comes first."
        }
      ]
    },
    {
      id: "bu06", lv: "o", topic: "Recruitment", m: 3, any: 1,
      q: "State three stages of the recruitment and selection process.",
      pts: [
        "First correct stage",
        "Second correct stage",
        "Third correct stage"
      ],
      n: "Accept any three: job analysis · job description · person specification · advertising the vacancy · shortlisting · interviewing · selecting and appointing.",
      s: [
        {
          a: "Write a job description.\nAdvertise the job.\nInterview the best applicants.",
          g: [1, 1, 1],
          w: [
            "A job description is a stage.",
            "Advertising is a stage.",
            "Interviewing is a stage."
          ],
          t: "full", l: "For 'state', a short correct answer is a full answer: no explanation is needed."
        },
        {
          a: "First the business advertises the job, perhaps in a newspaper or online, so that many people see it, which is important because the business wants a wide choice of people. After this it holds interviews, where managers ask the applicants questions to find out who is best.",
          g: [1, 1, 0],
          w: [
            "Advertising is a stage.",
            "Interviewing is a stage.",
            "Only two stages are given. The extra explanation is true but earns nothing in a 'state' question."
          ],
          t: "command", l: "Long writing does not earn more than the points inside it: count the points."
        },
        {
          a: "Hire someone, train them and pay them.",
          g: [1, 0, 0],
          w: [
            "Hiring is the appointing stage.",
            "Training comes after recruitment has finished.",
            "Paying a worker is not a stage of recruitment."
          ],
          t: "wrong", l: "Keep inside the topic asked: recruitment ends when the person is appointed."
        }
      ]
    },
    {
      id: "bu07", lv: "o", topic: "Stakeholders", m: 4,
      q: "A supermarket company plans to open a large new store on the edge of a small town. Explain how two stakeholder groups might be affected by the new store.",
      pts: [
        "A first stakeholder group and an effect on it (for example: local people may get jobs)",
        "The first effect is developed",
        "A second stakeholder group and an effect on it (for example: small local shops may lose customers)",
        "The second effect is developed"
      ],
      s: [
        {
          a: "Stakeholders are people or groups with an interest in a business, such as owners, workers and customers.",
          g: [0, 0, 0, 0],
          w: [
            "Groups are named, but no effect of the new store on any of them is given.",
            "With no effect stated, there is nothing to develop.",
            "No effect on a second group is given.",
            "So there is no second development."
          ],
          t: "command", l: "A definition nobody asked for earns nothing: answer the question that was set."
        },
        {
          a: "People living in the town may get jobs at the new store. This gives them an income, so their standard of living improves. Owners of small shops in the town may lose customers to the supermarket, because it can sell at lower prices. Their sales fall and some may have to close.",
          g: [1, 1, 1, 1],
          w: [
            "Local people, with the effect of new jobs.",
            "Jobs bring income and a better standard of living.",
            "Small shop owners, with the effect of losing customers.",
            "Lower sales, and some may close."
          ],
          t: "full", l: "Group, effect, then what that effect leads to."
        },
        {
          a: "Local people will be affected because the store will create new jobs for them. These jobs give families a regular wage, so they have more money to spend.",
          g: [1, 1, 0, 0],
          w: [
            "Local people, with the effect of new jobs.",
            "A regular wage and more money to spend.",
            "There is no second stakeholder group.",
            "So there is no second effect to develop."
          ],
          t: "partial", l: "'Two groups' means the marks are split: one group, however well done, is half."
        }
      ]
    },
    {
      id: "bu08", lv: "o", topic: "Cash flow", m: 3,
      q: "Explain why a business that makes a profit can still run short of cash.",
      pts: [
        "Profit is recorded when a sale is made, even if the cash has not yet been received (sales on credit)",
        "Customers may take a long time to pay",
        "Meanwhile the business must pay its own bills (wages, suppliers, rent), so cash going out is more than cash coming in"
      ],
      s: [
        {
          a: "A business can sell on credit, so it counts the profit now but does not have the cash yet. The customers may take two or three months to pay.",
          g: [1, 1, 0],
          w: [
            "Profit is counted before the cash arrives.",
            "Customers may take months to pay.",
            "It does not finish the point: the business still has bills to pay in the meantime."
          ],
          t: "partial", l: "Finish the chain: late cash coming in matters because cash must still go out."
        },
        {
          a: "Because it might spend more money than it has on things it does not need, so the cash runs out even when it has a profit.",
          g: [0, 0, 0],
          w: [
            "Nothing about sales on credit or the timing of cash.",
            "Customers are not mentioned.",
            "'Spends more than it has' repeats the idea of running short of cash."
          ],
          t: "vague", l: "'It spends too much' fits every business question, so it earns marks in none."
        },
        {
          a: "Profit is counted when goods are sold, but if they are sold on credit the cash comes later. If customers are slow to pay, the business can be waiting for its money while it still has to pay wages, rent and suppliers. More cash is going out than coming in, so it runs short even though it is profitable.",
          g: [1, 1, 1],
          w: [
            "Profit is counted at the sale, before the cash comes.",
            "Customers are slow to pay.",
            "Bills still have to be paid, so more cash goes out than comes in."
          ],
          t: "full", l: "Profit is about sales and costs. Cash is about timing."
        }
      ]
    },
    {
      id: "bu09", lv: "a", topic: "Liquidity ratios", m: 4,
      q: "A business has current assets of $180 000, which include inventory of $60 000. Its current liabilities are $90 000. Calculate the current ratio and the acid test ratio.",
      pts: [
        "Current ratio = current assets ÷ current liabilities",
        "180 000 ÷ 90 000 = 2 (or 2 : 1)",
        "Acid test ratio = (current assets − inventory) ÷ current liabilities",
        "120 000 ÷ 90 000 = 1.33 (or 1.33 : 1)"
      ],
      s: [
        {
          a: "Current ratio = current assets ÷ current liabilities = 180 000 ÷ 90 000 = 2\nAcid test = inventory ÷ current liabilities = 60 000 ÷ 90 000 = 0.67",
          g: [1, 1, 0, 0],
          w: [
            "The formula is correct.",
            "The current ratio is 2.",
            "Inventory is taken away from current assets: it is not the top of the fraction by itself.",
            "0.67 is not the acid test ratio."
          ],
          t: "wrong", l: "The acid test removes inventory from the current assets: it does not use inventory alone."
        },
        {
          a: "Current ratio = current assets ÷ current liabilities\n= 180 000 ÷ 90 000 = 0.5",
          g: [1, 0, 0, 0],
          w: [
            "The formula is written correctly.",
            "180 000 ÷ 90 000 is 2, not 0.5.",
            "The acid test ratio is not attempted.",
            "No acid test value is given."
          ],
          t: "method", l: "A formula written correctly keeps its mark even when the sum goes wrong."
        },
        {
          a: "Current ratio = 180 000 ÷ 90 000 = 2 : 1\nAcid test = (180 000 − 60 000) ÷ 90 000 = 120 000 ÷ 90 000 = 1.33 : 1",
          g: [1, 1, 1, 1],
          w: [
            "Current assets are divided by current liabilities.",
            "2 : 1 is correct.",
            "Inventory is taken away first.",
            "1.33 : 1 is correct."
          ],
          t: "full", l: "Same bottom line for both ratios: only the top changes."
        }
      ]
    },
    {
      id: "bu10", lv: "a", topic: "Herzberg", m: 4,
      q: "Explain the difference between hygiene factors and motivators in Herzberg's two-factor theory. Give one example of each.",
      pts: [
        "Hygiene factors prevent dissatisfaction, but they do not motivate",
        "An example of a hygiene factor: pay, working conditions, job security or company rules",
        "Motivators give job satisfaction and make workers want to work harder",
        "An example of a motivator: achievement, recognition, responsibility or promotion"
      ],
      s: [
        {
          a: "Hygiene factors stop workers from being unhappy, such as safe working conditions. Motivators make workers want to work harder, such as higher pay.",
          g: [1, 1, 1, 0],
          w: [
            "Stopping unhappiness is the role of hygiene factors.",
            "Working conditions is a correct example.",
            "Making workers want to work harder is the role of motivators.",
            "In Herzberg's theory pay is a hygiene factor, not a motivator."
          ],
          t: "wrong", l: "For Herzberg, pay is a hygiene factor. This is the most common slip in the topic."
        },
        {
          a: "Hygiene factors are things that stop workers being dissatisfied but do not make them work harder. Motivators are things that give workers satisfaction and make them more productive.",
          g: [1, 0, 1, 0],
          w: [
            "The role of hygiene factors is correct.",
            "No example of a hygiene factor is given.",
            "The role of motivators is correct.",
            "No example of a motivator is given."
          ],
          t: "command", l: "'Give one example of each' is worth two of the four marks here."
        },
        {
          a: "Hygiene factors, such as pay and working conditions, do not motivate workers, but if they are poor the workers become dissatisfied. Motivators, such as recognition for good work or being given more responsibility, give real job satisfaction and make workers want to do better.",
          g: [1, 1, 1, 1],
          w: [
            "Hygiene factors prevent dissatisfaction and do not motivate.",
            "Pay and working conditions are correct examples.",
            "Motivators give satisfaction.",
            "Recognition and responsibility are correct examples."
          ],
          t: "full", l: "For each: what it does, then an example."
        }
      ]
    },
    {
      id: "bu11", lv: "a", topic: "Price elasticity", m: 3,
      q: "The price elasticity of demand for a company's product is −0.3. Explain what this means, and one way it could affect the company's pricing decision.",
      pts: [
        "Demand is price inelastic",
        "A change in price causes a smaller percentage change in the quantity demanded (a 10% rise in price cuts demand by only 3%)",
        "So raising the price would increase sales revenue"
      ],
      s: [
        {
          a: "Demand is inelastic, so the company can raise its price and its revenue will go up.",
          g: [1, 0, 1],
          w: [
            "Inelastic is correct.",
            "It does not explain what inelastic means for the quantity demanded.",
            "Raising the price raises revenue."
          ],
          t: "partial", l: "'Explain what this means' needs the meaning, not just the label."
        },
        {
          a: "Demand is inelastic, so if the price goes up customers will buy much less and revenue will fall.",
          g: [1, 0, 0],
          w: [
            "Inelastic is correct.",
            "'Buy much less' describes elastic demand: it contradicts the word inelastic.",
            "With inelastic demand a higher price raises revenue, so this conclusion is wrong."
          ],
          t: "contra", l: "A correct label followed by its opposite earns the label mark and nothing more."
        },
        {
          a: "A value of −0.3 means demand is price inelastic: if the price rises by 10%, the quantity demanded falls by only 3%. Because the fall in sales is smaller than the rise in price, the company could raise its price and its sales revenue would increase.",
          g: [1, 1, 1],
          w: [
            "Price inelastic.",
            "A 10% rise gives only a 3% fall in demand.",
            "A higher price would increase revenue."
          ],
          t: "full", l: "Label it, show what the number means, then use it."
        }
      ]
    },
    {
      id: "bu12", lv: "a", topic: "Sources of finance", m: 4,
      q: "Hassan Furniture is a small family-owned company with steady orders. It needs $200 000 for a new machine. The family wants to keep full control of the company. Recommend whether it should use a bank loan or sell shares to a new investor. Justify your answer.",
      pts: [
        "A correct point about a bank loan (for example: ownership is not shared, but interest must be paid)",
        "A correct point about selling shares (for example: nothing to repay, but control and profits are shared)",
        "Uses the case: the family wants full control, or steady orders can cover the repayments",
        "A clear recommendation that follows from the argument"
      ],
      s: [
        {
          a: "A bank loan has to be repaid with interest, but the owners keep all of the business. Selling shares brings in money that never has to be repaid, but the new shareholder gets a share of the profits and a say in decisions.",
          g: [1, 1, 0, 0],
          w: [
            "A correct point about a bank loan.",
            "A correct point about selling shares.",
            "This could be about any business: Hassan Furniture is never used.",
            "There is no recommendation, and the question asked for one."
          ],
          t: "context", l: "Textbook knowledge is half the marks: the rest are for using the case and deciding."
        },
        {
          a: "A bank loan must be repaid with interest, but ownership is not shared. Selling shares means no repayments, but a new investor would get votes and part of the profit. The family wants to keep full control, which a new shareholder would reduce. The company's steady orders bring in regular cash, which would help with loan repayments.",
          g: [1, 1, 1, 0],
          w: [
            "A correct point about a bank loan.",
            "A correct point about selling shares.",
            "The family's wish for control and the steady orders are both used.",
            "Both options are weighed against the case, but the answer stops without choosing one: there is no recommendation."
          ],
          t: "partial", l: "After weighing the options, write your choice as a plain sentence: 'I recommend...'."
        },
        {
          a: "A loan means paying interest, but the family would still own all of the company. Selling shares avoids repayments, but the new investor would share control and profits. Because the family wants to keep full control, and steady orders mean the repayments can be met, I recommend the bank loan.",
          g: [1, 1, 1, 1],
          w: [
            "A correct point about a bank loan.",
            "A correct point about selling shares.",
            "The case is used: control and steady orders.",
            "A clear recommendation that follows from the argument."
          ],
          t: "full", l: "Both options, the case, then a decision in one clear sentence."
        }
      ]
    }
  ];
  if (window.EV && EV.examiner && EV.examiner.loaded) EV.examiner.loaded("business");
})();
