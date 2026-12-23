/* EduVerse · "You are the examiner" · English Language (O Level / IGCSE)
   Written by EduVerse. The short passages, the questions, the mark schemes and the sample answers are all original
   (not taken from any past paper or published text). The people in the passages are invented.
   The shape of an item is described at the top of data/examiner-physics.js. */
(function () {
  var P = (window.EV_EXAMINER = window.EV_EXAMINER || {});
  P.english = [
    {
      id: "en01", lv: "o", topic: "Finding information", m: 2,
      q: "Read the passage.\n\"The market opened before sunrise. By the time Rahim arrived, the best mangoes had already been sold, and the narrow lanes were so crowded that his cart could barely move.\"\nGive two reasons why Rahim found the market difficult that morning.",
      pts: [
        "The best mangoes had already been sold",
        "The lanes were so crowded that his cart could hardly move"
      ],
      s: [
        {
          a: "The best mangoes were gone before he got there.\nThe market opened before sunrise.",
          g: [1, 0],
          w: [
            "The best mangoes being gone is a reason from the passage.",
            "The opening time is a fact from the passage, but it is not given as a difficulty: the crowded lanes are the second reason."
          ],
          t: "wrong", l: "Not every detail in the passage answers the question: pick the ones that do."
        },
        {
          a: "The best mangoes had been sold already, and the lanes were too crowded for his cart to move easily.",
          g: [1, 1],
          w: [
            "The best mangoes were sold.",
            "The crowded lanes stopped his cart."
          ],
          t: "full", l: "Two reasons asked for, two reasons given, each taken from the passage."
        },
        {
          a: "Rahim found the market difficult because it was a hard morning for him and things did not go well.",
          g: [0, 0],
          w: [
            "No detail from the passage is used.",
            "'A hard morning' only repeats the question."
          ],
          t: "repeat", l: "The answer is in the passage: go back and find the exact details."
        }
      ]
    },
    {
      id: "en02", lv: "o", topic: "Own words", m: 2,
      q: "Read the sentence.\n\"The villagers were initially sceptical about the new well, but their doubts evaporated when clean water gushed out.\"\nUsing your own words, explain what the villagers felt about the new well at first, and how this changed.",
      pts: [
        "At first they did not trust or believe that the well would work (own words for 'sceptical')",
        "This feeling went away completely (own words for 'evaporated')"
      ],
      s: [
        {
          a: "The villagers were initially sceptical about the new well, but their doubts evaporated.",
          g: [0, 0],
          w: [
            "'Sceptical' is copied from the passage, and the question said to use your own words.",
            "'Evaporated' is copied too."
          ],
          t: "command", l: "'Use your own words' means copied key words earn nothing, even when they are right."
        },
        {
          a: "At the start they did not really believe the well would work. Their worries vanished once they saw the water.",
          g: [1, 1],
          w: [
            "'Did not really believe' is the meaning of sceptical, in the student's own words.",
            "'Vanished' is the meaning of evaporated, in the student's own words."
          ],
          t: "full", l: "Find the two key words, then say each one in a different way."
        },
        {
          a: "They were sceptical about it at first. Later their unsure feelings disappeared.",
          g: [0, 1],
          w: [
            "'Sceptical' is lifted from the passage, so the meaning has not been shown.",
            "'Disappeared' is an own-words way to say evaporated."
          ],
          t: "command", l: "Each key word has to be replaced: one copied word loses one mark."
        }
      ]
    },
    {
      id: "en03", lv: "o", topic: "Writer's effect", m: 3,
      q: "Read the sentence.\n\"The exam hall swallowed the students one by one.\"\nExplain how the word 'swallowed' helps the reader to imagine the scene.",
      pts: [
        "Meaning: the hall is described as if it were a living creature eating the students",
        "Effect: the hall seems huge, powerful or frightening",
        "Effect: the students seem small, helpless or nervous"
      ],
      s: [
        {
          a: "It is personification. It creates a vivid image in the reader's mind and makes the reader want to read on.",
          g: [0, 0, 0],
          w: [
            "The technique is named, but what the word means here is not explained.",
            "'A vivid image' could be said about any word: it does not say what the image is.",
            "'Makes the reader want to read on' fits every text ever written, so it earns nothing."
          ],
          t: "vague", l: "Naming a technique earns nothing by itself: say what this word makes you picture."
        },
        {
          a: "The word 'swallowed' makes the hall sound like a huge monster eating the students. This makes the hall seem frightening.",
          g: [1, 1, 0],
          w: [
            "The hall as a monster eating the students is the meaning.",
            "The hall seems frightening.",
            "Nothing is said about how the students seem."
          ],
          t: "partial", l: "After the effect on the place, add the effect on the people."
        },
        {
          a: "'Swallowed' describes the hall as if it were a giant creature gulping the students down. This makes the hall seem enormous and threatening, and it makes the students seem tiny and powerless, as if they have no choice about going in. It shows how nervous they feel.",
          g: [1, 1, 1],
          w: [
            "The hall is a giant creature gulping them down.",
            "Enormous and threatening.",
            "The students are tiny, powerless and nervous."
          ],
          t: "full", l: "What the word means, then what it makes you feel about the place and the people."
        }
      ]
    },
    {
      id: "en04", lv: "o", topic: "Summary points", m: 4,
      q: "Read the passage.\n\"Cycling to school has clear benefits. It costs nothing once you own a bicycle, it keeps you fit, and it produces no fumes. Cyclists also avoid traffic jams, so they often arrive sooner than those who travel by car.\"\nIdentify four advantages of cycling to school that are given in the passage.",
      pts: [
        "It costs nothing (it is free once you have a bicycle)",
        "It keeps you fit",
        "It produces no fumes (no pollution)",
        "Cyclists avoid traffic jams (they often arrive sooner)"
      ],
      s: [
        {
          a: "It is cheap.\nIt costs no money.\nIt keeps you fit.\nIt is good exercise.",
          g: [1, 1, 0, 0],
          w: [
            "Costing nothing is a point from the passage (written twice here).",
            "Keeping fit is a point from the passage (also written twice).",
            "Fumes are not mentioned.",
            "Traffic jams are not mentioned."
          ],
          t: "same", l: "Four lines are not four points: two of these say the same thing again."
        },
        {
          a: "Free to do\nKeeps you fit\nNo fumes\nNo traffic jams, so quicker",
          g: [1, 1, 1, 1],
          w: [
            "Free is the first advantage.",
            "Keeping fit is the second advantage.",
            "No fumes is the third advantage.",
            "Avoiding traffic jams is the fourth advantage."
          ],
          t: "full", l: "Summary points can be very short, as long as each one is clear."
        },
        {
          a: "It does not cost anything.\nIt makes you fit.\nIt does not cause pollution.\nIt is fun to ride with your friends.",
          g: [1, 1, 1, 0],
          w: [
            "Costing nothing is in the passage.",
            "Making you fit is in the passage.",
            "No pollution is the same point as no fumes.",
            "'Fun with friends' may be true, but it is not in the passage."
          ],
          t: "wrong", l: "A summary uses only what the passage says: your own ideas earn nothing."
        }
      ]
    },
    {
      id: "en05", lv: "o", topic: "Reading between the lines", m: 2,
      q: "Read the passage.\n\"When the results were given out, Sara folded the paper very small and pushed it to the bottom of her bag. She told her mother she had not been given it yet.\"\nWhat does the passage suggest about how Sara felt about her results? Support your answer with one detail from the passage.",
      pts: [
        "She was ashamed, disappointed or unhappy about her results",
        "A supporting detail: she hid the paper at the bottom of her bag, folded it very small, or lied to her mother"
      ],
      s: [
        {
          a: "She folded the paper very small and pushed it to the bottom of her bag.",
          g: [0, 1],
          w: [
            "No feeling is named: the question asked how Sara felt.",
            "This is a correct supporting detail."
          ],
          t: "command", l: "A quotation is evidence, not an answer: say what it shows."
        },
        {
          a: "Sara felt happy, because she wanted to keep the paper safe in her bag.",
          g: [0, 0],
          w: [
            "Hiding the paper and lying about it suggest shame or disappointment, not happiness.",
            "'Keeping it safe' is not what the passage says: she pushed it to the bottom and lied about having it."
          ],
          t: "wrong", l: "Read every detail before you decide: the lie to her mother changes the meaning."
        },
        {
          a: "Sara was ashamed of her results. We can tell because she hid the paper at the bottom of her bag and lied to her mother about it.",
          g: [1, 1],
          w: [
            "Ashamed is a fitting feeling.",
            "Hiding the paper and lying are details from the passage."
          ],
          t: "full", l: "Feeling first, then 'we can tell because' with a detail."
        }
      ]
    },
    {
      id: "en06", lv: "o", topic: "Similes", m: 2,
      q: "Read the sentence.\n\"The old bus coughed like a tired grandfather as it climbed the hill.\"\nIdentify the simile and explain what it tells the reader about the bus.",
      pts: [
        "The simile: 'like a tired grandfather' (or 'coughed like a tired grandfather')",
        "What it tells us: the bus is old and weak, and is struggling noisily up the hill"
      ],
      s: [
        {
          a: "The simile is 'coughed like a tired grandfather'. It is a simile because it uses the word 'like'.",
          g: [1, 0],
          w: [
            "The simile is identified correctly.",
            "This explains what a simile is, not what it tells us about the bus."
          ],
          t: "command", l: "The question asked what the simile tells us, not how to spot one."
        },
        {
          a: "The simile is 'the old bus'. It tells us the bus is a bus that coughs.",
          g: [0, 0],
          w: [
            "'The old bus' is not a comparison: the simile is 'like a tired grandfather'.",
            "'A bus that coughs' repeats the sentence without explaining it."
          ],
          t: "wrong", l: "A simile compares two things using 'like' or 'as': quote the comparison."
        },
        {
          a: "The simile is 'coughed like a tired grandfather'. It tells us that the bus is old and worn out, and that its engine is making rough, spluttering noises as it struggles to get up the hill.",
          g: [1, 1],
          w: [
            "The simile is identified.",
            "Old, worn out and struggling noisily is what it tells us."
          ],
          t: "full", l: "Quote it, then say what the comparison makes you understand."
        }
      ]
    },
    {
      id: "en07", lv: "o", topic: "Persuasive techniques", m: 4,
      q: "A student begins a speech to her school with this sentence:\n\"Friends, how many of us have walked past litter in our own playground and done nothing?\"\nExplain two ways in which this opening is written to involve the audience.",
      pts: [
        "First way: she speaks to the audience directly and includes herself ('Friends', 'us', 'our')",
        "Its effect: the listeners feel part of one group with the speaker",
        "Second way: she asks a question that needs no answer (a rhetorical question)",
        "Its effect: the listeners think about their own behaviour"
      ],
      s: [
        {
          a: "She uses direct address and a rhetorical question.",
          g: [1, 0, 1, 0],
          w: [
            "Direct address is one way.",
            "The effect of the direct address is not explained.",
            "The rhetorical question is the other way.",
            "The effect of the question is not explained."
          ],
          t: "list", l: "Spotting techniques is half the job: the other half is saying what each one does."
        },
        {
          a: "She calls the audience 'Friends' and says 'us' and 'our', so the listeners feel that she is one of them and that the problem belongs to everyone. She also asks a rhetorical question, which makes each listener think about the times they have walked past litter themselves.",
          g: [1, 1, 1, 1],
          w: [
            "'Friends', 'us' and 'our' are quoted.",
            "The listeners feel she is one of them.",
            "The rhetorical question is identified.",
            "It makes listeners think about what they have done themselves."
          ],
          t: "full", l: "Technique, quotation, effect: twice."
        },
        {
          a: "It uses a rhetorical question, which makes the reader want to read on.",
          g: [0, 0, 1, 0],
          w: [
            "Direct address is not mentioned.",
            "So there is no effect to credit.",
            "The rhetorical question is identified.",
            "'Makes the reader want to read on' is not an effect of this question, and this is a speech with listeners, not readers."
          ],
          t: "vague", l: "'Makes the reader want to read on' is never worth a mark."
        }
      ]
    },
    {
      id: "en08", lv: "o", topic: "Vocabulary", m: 2,
      q: "Read the sentence.\n\"The reluctant boy trudged to the stage.\"\nExplain the meaning of 'reluctant' and of 'trudged' as they are used here.",
      pts: [
        "Reluctant: unwilling, not wanting to do it",
        "Trudged: walked slowly and heavily"
      ],
      s: [
        {
          a: "Reluctant means he did not want to do it. Trudged means walked.",
          g: [1, 0],
          w: [
            "'Did not want to do it' is the meaning.",
            "'Walked' is too general: trudged is a particular kind of walking, slow and heavy."
          ],
          t: "precise", l: "Give the full meaning: how he walked is the point of the word."
        },
        {
          a: "Reluctant means relaxed. Trudged means ran quickly.",
          g: [0, 0],
          w: [
            "Reluctant means unwilling, not relaxed.",
            "Trudged means walked slowly, which is the opposite of running quickly."
          ],
          t: "wrong", l: "Use the sentence to check a guess: a boy who does not want to go would not run."
        },
        {
          a: "Reluctant: unwilling.\nTrudged: walked slowly with heavy steps.",
          g: [1, 1],
          w: [
            "Unwilling is the meaning.",
            "Walked slowly with heavy steps."
          ],
          t: "full", l: "A short, exact meaning is all that is needed."
        }
      ]
    },
    {
      id: "en09", lv: "o", topic: "Note-making", m: 5,
      q: "Read the passage.\n\"Bees are disappearing in many countries. Farmers spray chemicals that poison them, wild flowers are being replaced by buildings, and warmer winters confuse their life cycle. People can help by planting flowers on balconies and by buying honey from local beekeepers.\"\nMake notes under two headings: (a) three reasons why bees are disappearing; (b) two ways people can help.",
      pts: [
        "(a) Chemicals sprayed by farmers poison them",
        "(a) Wild flowers are being replaced by buildings",
        "(a) Warmer winters confuse their life cycle",
        "(b) Plant flowers (on balconies)",
        "(b) Buy honey from local beekeepers"
      ],
      s: [
        {
          a: "(a) Farmers\nFlowers\nWinters\n(b) Plant flowers\nBuy local honey",
          g: [0, 0, 0, 1, 1],
          w: [
            "'Farmers' does not say what farmers do: the chemicals are missing.",
            "'Flowers' is not a reason: the point is that wild flowers are being lost.",
            "'Winters' does not say that they are warmer.",
            "Plant flowers.",
            "Buy local honey."
          ],
          t: "vague", l: "Notes are short, but each one must still make its point without the passage beside it."
        },
        {
          a: "(a) Chemicals poison them\nWild flowers replaced by buildings\nWarmer winters confuse life cycle\n(b) Plant flowers on balconies\nBuy honey from local beekeepers",
          g: [1, 1, 1, 1, 1],
          w: [
            "Chemicals poison them.",
            "Wild flowers replaced by buildings.",
            "Warmer winters is the third reason.",
            "Plant flowers.",
            "Buy local honey."
          ],
          t: "full", l: "A few key words for each note: enough to carry the whole point."
        },
        {
          a: "(a) Chemicals poison bees\nBuildings replace wild flowers\nPeople do not plant flowers\n(b) Plant flowers on balconies\nBuy honey from local beekeepers",
          g: [1, 1, 0, 1, 1],
          w: [
            "Chemicals poison bees.",
            "Buildings replace wild flowers.",
            "The passage does not say this: the third reason is warmer winters.",
            "Plant flowers.",
            "Buy local honey."
          ],
          t: "wrong", l: "Each note must be found in the passage: do not turn a solution into a reason."
        }
      ]
    },
    {
      id: "en10", lv: "o", topic: "Fact and opinion", m: 2,
      q: "Read the passage.\n\"The library opened in 1998. It is the most beautiful building in the city, and it lends about 300 books a day.\"\nIdentify one fact and one opinion from the passage.",
      pts: [
        "A fact: it opened in 1998, or it lends about 300 books a day",
        "The opinion: it is the most beautiful building in the city"
      ],
      s: [
        {
          a: "Fact: it is the most beautiful building in the city.\nOpinion: it opened in 1998.",
          g: [0, 0],
          w: [
            "'Most beautiful' is what someone thinks: it cannot be checked, so it is not a fact.",
            "The opening year can be checked, so it is a fact, not an opinion."
          ],
          t: "wrong", l: "A fact can be checked. An opinion is what someone thinks."
        },
        {
          a: "Fact: the library opened in 1998.\nOpinion: it is the most beautiful building in the city.",
          g: [1, 1],
          w: [
            "The opening year is a fact.",
            "'Most beautiful' is an opinion."
          ],
          t: "full", l: "Label each one clearly so the examiner knows which is which."
        },
        {
          a: "Fact: it opened in 1998.\nOpinion: it lends about 300 books a day.",
          g: [1, 0],
          w: [
            "The opening year is a fact.",
            "The number of books lent can be counted, so it is another fact, not an opinion."
          ],
          t: "wrong", l: "A number that can be counted is a fact, even with the word 'about'."
        }
      ]
    },
    {
      id: "en11", lv: "o", topic: "Writing a report", m: 3, any: 1,
      q: "You are asked to write a report for your headteacher about a school trip. State three features of layout or style that a report should have.",
      pts: [
        "First correct feature",
        "Second correct feature",
        "Third correct feature"
      ],
      n: "Accept any three: a title or heading · who it is to and from, and the date · subheadings or sections · formal language · facts given clearly, without chatty comments · a conclusion or recommendation at the end.",
      s: [
        {
          a: "It should have a heading.\nIt should be in formal language.\nIt should start with 'Dear Sir' and end with 'Yours faithfully'.",
          g: [1, 1, 0],
          w: [
            "A heading is a feature of a report.",
            "Formal language is a feature of a report.",
            "'Dear Sir' and 'Yours faithfully' belong to a letter, not to a report."
          ],
          t: "wrong", l: "Each kind of writing has its own layout: do not mix a letter with a report."
        },
        {
          a: "A title.\nSubheadings for each section.\nA recommendation at the end.",
          g: [1, 1, 1],
          w: [
            "A title is a feature of a report.",
            "Subheadings are a feature of a report.",
            "A recommendation at the end."
          ],
          t: "full", l: "For 'state', three short correct points are a complete answer."
        },
        {
          a: "It should be well written with good paragraphs and no spelling mistakes. It should use formal language.",
          g: [0, 1, 0],
          w: [
            "Good writing and correct spelling are wanted in every task: they are not features of a report.",
            "Formal language is a feature of a report.",
            "No third feature is given."
          ],
          t: "vague", l: "Give features that belong to this kind of writing, not to all writing."
        }
      ]
    },
    {
      id: "en12", lv: "o", topic: "Finding information", m: 3,
      q: "Read the passage.\n\"Farah decided to walk to the interview. The buses were on strike, she could not afford a taxi, and besides, the morning air helped her to think clearly.\"\nGive three reasons why Farah walked to the interview.",
      pts: [
        "The buses were on strike (there were no buses)",
        "She could not afford a taxi",
        "The morning air helped her to think clearly"
      ],
      s: [
        {
          a: "The buses were on strike.\nShe did not have enough money for a taxi.\nIt was not very far to walk.",
          g: [1, 1, 0],
          w: [
            "The bus strike.",
            "Not enough money for a taxi.",
            "The passage does not say how far it was: this is a guess, not a reason from the text."
          ],
          t: "wrong", l: "A sensible guess is still a guess: every reason must be in the passage."
        },
        {
          a: "Because she had an interview and she decided to walk there. The buses were on strike.",
          g: [1, 0, 0],
          w: [
            "The bus strike.",
            "'She decided to walk there' repeats the question.",
            "No third reason is given."
          ],
          t: "repeat", l: "Count the reasons you have given against the number asked for."
        },
        {
          a: "There were no buses because of a strike. A taxi cost too much for her. Walking in the fresh morning air helped her to think.",
          g: [1, 1, 1],
          w: [
            "No buses is the first reason.",
            "A taxi cost too much.",
            "The air helped her to think."
          ],
          t: "full", l: "Three reasons, three short sentences."
        }
      ]
    }
  ];
  if (window.EV && EV.examiner && EV.examiner.loaded) EV.examiner.loaded("english");
})();
