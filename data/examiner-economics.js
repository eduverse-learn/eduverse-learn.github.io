/* EduVerse · "You are the examiner" · Economics
   Written by EduVerse. Original exam-style questions, mark schemes and sample answers (not taken from any past paper).
   The shape of an item is described at the top of data/examiner-physics.js. */
(function () {
  var P = (window.EV_EXAMINER = window.EV_EXAMINER || {});
  P.economics = [
    {
      id: "ec01", lv: "o", topic: "Opportunity cost", m: 2,
      q: "Define opportunity cost.",
      pts: [
        "The next best alternative",
        "that is given up (forgone) when a choice is made"
      ],
      s: [
        {
          a: "The cost of the thing you give up when you make a choice.",
          g: [0, 1],
          w: [
            "It does not say which thing: the mark needs the next best alternative, not just any alternative.",
            "Given up when a choice is made is correct."
          ],
          t: "precise", l: "'Next best' are the two words that earn the first mark."
        },
        {
          a: "It is the cost of an opportunity, such as the price you pay to buy something.",
          g: [0, 0],
          w: [
            "A price paid in money is not an alternative.",
            "Nothing is given up in this answer."
          ],
          t: "wrong", l: "Opportunity cost is about what you go without, not what you pay."
        },
        {
          a: "The next best alternative that is forgone when a choice is made.",
          g: [1, 1],
          w: [
            "Next best alternative.",
            "Forgone when a choice is made."
          ],
          t: "full", l: "A learned definition takes ten seconds and earns full marks."
        }
      ]
    },
    {
      id: "ec02", lv: "o", topic: "Price elasticity of demand", m: 4,
      q: "The price of a bus ticket rises from $2.00 to $2.50. The number of tickets sold each day falls from 800 to 720.\nCalculate the price elasticity of demand (PED), and state whether demand is price elastic or price inelastic.",
      pts: [
        "Percentage change in quantity demanded = 80 ÷ 800 × 100 = 10% (a fall)",
        "Percentage change in price = 0.50 ÷ 2.00 × 100 = 25% (a rise)",
        "PED = −10 ÷ 25 = −0.4 (accept 0.4)",
        "Demand is price inelastic"
      ],
      s: [
        {
          a: "% change in quantity = 80 ÷ 800 × 100 = 10%\n% change in price = 0.50 ÷ 2.50 × 100 = 20%\nPED = 10 ÷ 20 = 0.5\nDemand is inelastic.",
          g: [1, 0, 0, 1],
          w: [
            "10% is correct.",
            "The change in price was divided by the new price: it must be divided by the starting price, $2.00, which gives 25%.",
            "0.5 is not the PED, because the price change is wrong.",
            "Inelastic is the right description, and it also fits the student's own value."
          ],
          t: "method", l: "A percentage change is always measured from the starting value, not the new one."
        },
        {
          a: "% change in quantity demanded = (720 − 800) ÷ 800 × 100 = −10%\n% change in price = (2.50 − 2.00) ÷ 2.00 × 100 = 25%\nPED = −10 ÷ 25 = −0.4\nThis is between 0 and −1, so demand is price inelastic.",
          g: [1, 1, 1, 1],
          w: [
            "−10% is correct.",
            "25% is correct.",
            "−0.4 is correct.",
            "Inelastic is stated, with the reason."
          ],
          t: "full", l: "Two percentage changes, divide, then say what the number means."
        },
        {
          a: "Quantity: 80 ÷ 800 × 100 = 10%\nPrice: 0.50 ÷ 2.00 × 100 = 25%\nPED = 10 ÷ 25 = 0.4",
          g: [1, 1, 1, 0],
          w: [
            "10% is correct.",
            "25% is correct.",
            "0.4 is accepted without the minus sign.",
            "The question also asked whether demand is elastic or inelastic, and nothing is said."
          ],
          t: "partial", l: "'Calculate and state' is two instructions: the second one has its own mark."
        }
      ]
    },
    {
      id: "ec03", lv: "o", topic: "Demand and supply", m: 3,
      q: "Bad weather destroys part of the tea harvest. Explain what happens in the market for tea.",
      pts: [
        "The supply of tea decreases (the supply curve shifts to the left)",
        "The equilibrium price rises",
        "The equilibrium quantity falls"
      ],
      s: [
        {
          a: "There will be less tea, so it gets more expensive.",
          g: [0, 1, 0],
          w: [
            "'Less tea' is not economics language: the mark needs a decrease in supply.",
            "'More expensive' is a rise in price.",
            "It does not say what happens to the quantity bought and sold."
          ],
          t: "vague", l: "Use the subject's words: 'supply decreases', not 'there is less of it'."
        },
        {
          a: "The supply of tea falls, so the supply curve shifts to the left. With demand unchanged, the equilibrium price rises and the equilibrium quantity traded falls.",
          g: [1, 1, 1],
          w: [
            "Supply falls and the curve shifts left.",
            "The price is said to rise.",
            "The quantity is said to fall."
          ],
          t: "full", l: "Which curve moves, which way, then price and quantity."
        },
        {
          a: "Supply falls, so the price goes up. Because the price is higher, the demand curve shifts to the left.",
          g: [1, 1, 0],
          w: [
            "A fall in supply is stated.",
            "A rise in price is stated.",
            "A higher price causes a movement along the demand curve, not a shift, and the fall in quantity is never stated."
          ],
          t: "term", l: "A change in the good's own price never shifts its demand curve: it moves along it."
        }
      ]
    },
    {
      id: "ec04", lv: "o", topic: "Inflation", m: 4,
      q: "Explain two causes of inflation.",
      pts: [
        "Names a first cause, such as rising total demand (demand-pull)",
        "Explains how the first cause pushes prices up",
        "Names a second cause, such as rising costs of production (cost-push)",
        "Explains how the second cause pushes prices up"
      ],
      s: [
        {
          a: "Demand-pull inflation and cost-push inflation.",
          g: [1, 0, 1, 0],
          w: [
            "Demand-pull is a correct cause.",
            "Nothing explains how extra demand raises prices.",
            "Cost-push is a correct cause.",
            "Nothing explains how higher costs raise prices."
          ],
          t: "list", l: "For 'explain', naming a cause is half the marks: say how each one works."
        },
        {
          a: "One cause is demand-pull inflation. Total demand grows faster than firms can raise output, for example when incomes rise, so firms are able to put prices up. Another cause is cost-push inflation. Costs of production such as wages or oil rise, and firms raise their prices to protect their profits.",
          g: [1, 1, 1, 1],
          w: [
            "Demand-pull is named.",
            "Demand growing faster than output lets firms raise prices.",
            "Cost-push is named.",
            "Higher costs are passed on as higher prices."
          ],
          t: "full", l: "Name the cause, then the chain of events that ends in higher prices."
        },
        {
          a: "Inflation is caused by prices going up all the time because things get more expensive. It is also caused by the government printing too much money.",
          g: [1, 0, 0, 0],
          w: [
            "Printing too much money is a real cause, so one cause is named.",
            "It is not explained how more money leads to higher prices.",
            "'Prices going up because things get more expensive' is the meaning of inflation, not a cause of it.",
            "There is no second cause to explain."
          ],
          t: "repeat", l: "Do not give the definition as the cause: 'prices rise because prices rise' says nothing."
        }
      ]
    },
    {
      id: "ec05", lv: "o", topic: "Interest rates", m: 4,
      q: "Analyse how a rise in interest rates could reduce consumer spending.",
      pts: [
        "Borrowing becomes more expensive",
        "So consumers borrow less and buy fewer goods on credit (such as cars or houses)",
        "Saving becomes more rewarding",
        "So consumers save more of their income and spend less"
      ],
      s: [
        {
          a: "When interest rates rise everything costs more, so consumers have less money left and spending falls.",
          g: [0, 0, 0, 0],
          w: [
            "It is borrowing that costs more, not 'everything': that would be inflation.",
            "Nothing about buying on credit.",
            "Saving is not mentioned.",
            "Spending falls is stated, but the reason given is wrong."
          ],
          t: "wrong", l: "An interest rate is the price of borrowing and the reward for saving, not the price of goods."
        },
        {
          a: "Higher interest rates make loans more expensive, so people borrow less and buy fewer expensive goods such as cars on credit. Saving also earns more interest, so some people choose to save more of their income instead of spending it.",
          g: [1, 1, 1, 1],
          w: [
            "Loans are more expensive.",
            "Less borrowing and fewer goods bought on credit.",
            "Saving earns more.",
            "More is saved, so less is spent."
          ],
          t: "full", l: "Two routes, each with a 'so': borrowing and saving."
        },
        {
          a: "Borrowing costs more, so people take fewer loans and buy fewer expensive things like cars.",
          g: [1, 1, 0, 0],
          w: [
            "Borrowing costs more.",
            "Fewer loans and fewer big purchases.",
            "Saving is not mentioned.",
            "The second route to lower spending is missing."
          ],
          t: "partial", l: "One well-explained route is two marks: four marks need a second route."
        }
      ]
    },
    {
      id: "ec06", lv: "o", topic: "Unemployment", m: 2,
      q: "A country has a labour force of 25 million people. 23.5 million of them have a job. Calculate the unemployment rate.",
      pts: [
        "Unemployed = 25 − 23.5 = 1.5 million",
        "1.5 ÷ 25 × 100 = 6%"
      ],
      s: [
        {
          a: "25 − 23.5 = 1.5 million unemployed\n1.5 ÷ 23.5 × 100 = 6.4%",
          g: [1, 0],
          w: [
            "1.5 million unemployed is correct.",
            "The unemployed are divided by the labour force (25 million), not by the number employed."
          ],
          t: "method", l: "The unemployment rate is a share of the labour force."
        },
        {
          a: "23.5 ÷ 25 × 100 = 94%",
          g: [0, 0],
          w: [
            "The number of unemployed is never found.",
            "94% is the share of people with a job, which is not what was asked."
          ],
          t: "command", l: "Check that the number you found is the number the question asked for."
        },
        {
          a: "Unemployed = 25 − 23.5 = 1.5 million\nRate = 1.5 ÷ 25 × 100 = 6%",
          g: [1, 1],
          w: [
            "1.5 million people are unemployed.",
            "6% is correct."
          ],
          t: "full", l: "Find the unemployed, then divide by the labour force."
        }
      ]
    },
    {
      id: "ec07", lv: "o", topic: "External costs", m: 3,
      q: "Explain, with an example, what is meant by an external cost.",
      pts: [
        "A harmful effect of producing or using a product",
        "that falls on a third party (someone who is not the buyer or the seller)",
        "A fitting example, such as smoke from a factory harming the health of people living nearby"
      ],
      s: [
        {
          a: "A cost that has to be carried by other people who are not buying or selling the product.",
          g: [1, 1, 0],
          w: [
            "A cost of the product is the harmful effect.",
            "People who are not buying or selling are third parties.",
            "The question asked for an example, and none is given."
          ],
          t: "command", l: "'With an example' is an instruction with a mark attached."
        },
        {
          a: "An external cost is a bad effect of making or using a product, for example the cost of a firm's raw materials going up.",
          g: [1, 0, 0],
          w: [
            "A bad effect of making or using a product.",
            "It does not say that the effect falls on a third party.",
            "Raw materials are paid for by the firm itself: that is a private cost, not an external one."
          ],
          t: "wrong", l: "A wrong example shows the idea has not been understood: choose it with care."
        },
        {
          a: "An external cost is a harmful effect of production or consumption that is paid for by a third party, not by the producer or the consumer. For example, a factory that pollutes a river harms the fishermen downstream, who catch fewer fish.",
          g: [1, 1, 1],
          w: [
            "A harmful effect of production or consumption.",
            "It falls on a third party.",
            "The river example shows who is harmed and how."
          ],
          t: "full", l: "Meaning first, then an example that shows who is harmed."
        }
      ]
    },
    {
      id: "ec08", lv: "o", topic: "Exchange rates", m: 4,
      q: "The value of a country's currency falls against other currencies. Explain how this may affect the country's exports and its imports.",
      pts: [
        "Exports become cheaper for buyers in other countries",
        "So more exports are sold (demand for exports rises)",
        "Imports become more expensive for people in the country",
        "So fewer imports are bought (demand for imports falls)"
      ],
      s: [
        {
          a: "Exports become cheaper abroad, so more of them are sold. Imports cost more.",
          g: [1, 1, 1, 0],
          w: [
            "Exports are cheaper abroad.",
            "More exports are sold.",
            "Imports cost more.",
            "It stops there: what happens to the amount of imports bought is not stated."
          ],
          t: "partial", l: "Treat both halves of the question the same way: price, then quantity."
        },
        {
          a: "Exports become more expensive, so fewer are sold. Imports also become more expensive, so fewer are bought.",
          g: [0, 0, 1, 1],
          w: [
            "A weaker currency makes exports cheaper for foreign buyers, not dearer.",
            "So more exports are sold, not fewer.",
            "Imports are more expensive.",
            "Fewer imports are bought."
          ],
          t: "wrong", l: "Half right is half marks: the correct half is not cancelled by the wrong half."
        },
        {
          a: "A weaker currency means foreign buyers need less of their own money to buy the country's goods, so exports are cheaper for them and more are sold. Imports now cost more in the home currency, so people buy fewer imported goods.",
          g: [1, 1, 1, 1],
          w: [
            "Exports are cheaper for foreign buyers.",
            "More exports are sold.",
            "Imports cost more.",
            "Fewer imports are bought."
          ],
          t: "full", l: "Weaker currency: exports cheaper and up, imports dearer and down."
        }
      ]
    },
    {
      id: "ec09", lv: "a", topic: "Demand curves", m: 4,
      q: "Explain the difference between a movement along a demand curve and a shift of a demand curve.",
      pts: [
        "A movement along the curve is caused by a change in the price of the good itself",
        "It is a change in the quantity demanded (an extension or a contraction of demand)",
        "A shift is caused by a change in something other than the good's price (income, tastes, prices of other goods)",
        "After a shift, more or less is demanded at every price"
      ],
      s: [
        {
          a: "A movement along the curve happens when the price of the good changes. A shift happens when something else changes, such as income.",
          g: [1, 0, 1, 0],
          w: [
            "A change in the good's own price.",
            "The result (a change in quantity demanded) is not stated.",
            "A change in another factor, with income as an example.",
            "It does not say that demand is then different at every price."
          ],
          t: "partial", l: "Give the cause and the result for each: that is two marks for each half."
        },
        {
          a: "A movement along a demand curve is caused only by a change in the price of the good itself, and it is called an extension or a contraction of demand: the quantity demanded changes. A shift of the curve is caused by a change in a condition of demand, such as income or tastes. The whole curve moves, so a different quantity is demanded at every price.",
          g: [1, 1, 1, 1],
          w: [
            "Caused by the good's own price.",
            "Extension or contraction: the quantity demanded changes.",
            "Caused by a condition of demand.",
            "A different quantity at every price."
          ],
          t: "full", l: "Cause and result, for the movement and then for the shift."
        },
        {
          a: "A movement is when you move up or down the demand curve, and a shift is when the whole demand curve moves to the left or to the right.",
          g: [0, 0, 0, 0],
          w: [
            "It does not say what causes a movement.",
            "'Move up or down the curve' repeats the question.",
            "It does not say what causes a shift.",
            "'The whole curve moves' describes the drawing, not the change in demand at every price."
          ],
          t: "repeat", l: "Describing the picture is not explaining the economics behind it."
        }
      ]
    },
    {
      id: "ec10", lv: "a", topic: "The multiplier", m: 3,
      q: "In a closed economy with no government, the marginal propensity to consume is 0.8. Investment rises by $50 million. Calculate the value of the multiplier and the final rise in national income.",
      pts: [
        "Multiplier = 1 ÷ (1 − marginal propensity to consume)",
        "= 1 ÷ 0.2 = 5",
        "Rise in national income = 5 × $50 million = $250 million"
      ],
      s: [
        {
          a: "Multiplier = 1 ÷ MPC = 1 ÷ 0.8 = 1.25\nRise in income = 50 ÷ 1.25 = $40 million",
          g: [0, 0, 0],
          w: [
            "The formula divides by 1 minus the MPC (the share that is not spent), not by the MPC.",
            "The multiplier is 5, not 1.25.",
            "The injection should be multiplied by the multiplier, and $40 million is less than the investment itself."
          ],
          t: "wrong", l: "The multiplier uses what leaks out of spending: 1 − MPC."
        },
        {
          a: "k = 1 ÷ (1 − MPC) = 1 ÷ (1 − 0.8) = 1 ÷ 0.2 = 5\nRise in national income = 5 × $50 million = $250 million",
          g: [1, 1, 1],
          w: [
            "The formula is correct.",
            "The multiplier is 5.",
            "$250 million is correct."
          ],
          t: "full", l: "Formula, value, then multiply by the injection."
        },
        {
          a: "Multiplier = 1 ÷ (1 − 0.8) = 5\nRise in income = 50 + 5 = $55 million",
          g: [1, 1, 0],
          w: [
            "The formula is correct.",
            "The multiplier is 5.",
            "The injection is multiplied by the multiplier, not added to it."
          ],
          t: "method", l: "It is called a multiplier for a reason: multiply."
        }
      ]
    },
    {
      id: "ec11", lv: "a", topic: "Perfect competition", m: 3,
      q: "Explain why a firm in a perfectly competitive market is a price taker.",
      pts: [
        "There are very many firms, each one small compared with the whole market",
        "All the firms sell an identical (homogeneous) product",
        "So a firm that charged more than the market price would lose all its customers: it has to accept the market price"
      ],
      s: [
        {
          a: "Because it takes its price from the market and cannot set a price of its own.",
          g: [0, 0, 0],
          w: [
            "The number and size of firms are not mentioned.",
            "Identical products are not mentioned.",
            "This is what 'price taker' means: it says nothing about why."
          ],
          t: "repeat", l: "Giving the meaning of the term is not explaining why it is true."
        },
        {
          a: "There are a great many firms and each one is tiny compared with the market, so none of them can change the market price. Their products are identical, so if one firm put its price up, buyers would simply buy from another firm. The firm must therefore accept the market price.",
          g: [1, 1, 1],
          w: [
            "Many small firms.",
            "Identical products.",
            "Raising the price would lose all the buyers, so the market price is accepted."
          ],
          t: "full", l: "Use the features of the market to reach the conclusion."
        },
        {
          a: "In perfect competition there are many small firms and the products are all the same.",
          g: [1, 1, 0],
          w: [
            "Many small firms.",
            "The products are the same.",
            "The two features are stated but never linked to the price: what would happen if a firm charged more?"
          ],
          t: "list", l: "Facts about the market are not an explanation until you say what follows from them."
        }
      ]
    },
    {
      id: "ec12", lv: "a", topic: "Minimum wage", m: 4,
      q: "Discuss whether raising the minimum wage will reduce poverty.",
      pts: [
        "One way it can reduce poverty: low-paid workers earn more",
        "This is developed: for example, they can afford more of their basic needs",
        "One way it may not: firms may employ fewer workers, or people without jobs gain nothing",
        "A judgement that is supported: for example, it depends on how many jobs are lost"
      ],
      s: [
        {
          a: "Yes, it reduces poverty because workers on low pay get more money. So in conclusion it is a good idea.",
          g: [1, 0, 0, 0],
          w: [
            "Low-paid workers get more money.",
            "The point is not developed.",
            "There is no other side to the argument.",
            "The conclusion has no reason behind it, so it is not a supported judgement."
          ],
          t: "command", l: "'Discuss' needs both sides: a one-sided answer cannot reach the top marks."
        },
        {
          a: "A higher minimum wage raises the income of the lowest-paid workers, so they can afford more food, housing and other basic needs, and fewer working families are poor. However, labour costs rise for firms, and some may employ fewer workers; those who lose their jobs become poorer, and people with no job gain nothing. Overall it depends on how many jobs are lost: if the rise is small and few jobs go, poverty is likely to fall.",
          g: [1, 1, 1, 1],
          w: [
            "Low-paid workers earn more.",
            "They can afford more basic needs.",
            "Jobs may be lost, and people without jobs do not gain.",
            "The judgement is supported: it depends on how many jobs are lost."
          ],
          t: "full", l: "One side, the other side, then 'it depends on' with a reason."
        },
        {
          a: "Raising the minimum wage means the lowest-paid workers take home more each month. With this extra income they can pay for more of their basic needs, such as rent and food, so they are lifted out of poverty.",
          g: [1, 1, 0, 0],
          w: [
            "Low-paid workers take home more.",
            "The point is developed well.",
            "Nothing is said against the idea.",
            "There is no judgement."
          ],
          t: "command", l: "A strong one-sided answer still stops at half marks on a 'discuss' question."
        }
      ]
    }
  ];
  if (window.EV && EV.examiner && EV.examiner.loaded) EV.examiner.loaded("economics");
})();
