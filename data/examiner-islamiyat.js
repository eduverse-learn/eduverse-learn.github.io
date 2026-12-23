/* EduVerse · "You are the examiner" · Islamiyat
   Written by EduVerse. Original exam-style questions, mark schemes and sample answers (not taken from any past paper).
   "(pbuh)" stands for "peace be upon him".
   The shape of an item is described at the top of data/examiner-physics.js. */
(function () {
  var P = (window.EV_EXAMINER = window.EV_EXAMINER || {});
  P.islamiyat = [
    {
      id: "is01", lv: "o", topic: "The first revelation", m: 4, any: 1,
      q: "Describe the events of the first revelation to the Prophet (pbuh).",
      pts: [
        "First correct fact",
        "Second correct fact",
        "Third correct fact",
        "Fourth correct fact"
      ],
      n: "Accept any four: he was in the Cave of Hira · it was in the month of Ramadan, when he was 40 years old · the Angel Jibril came and told him to read (Iqra) · he replied that he could not read · the angel pressed him three times · the first verses of Surah al-Alaq were revealed · he returned home shaken and asked to be covered · Hazrat Khadijah comforted him and took him to Waraqa bin Nawfal.",
      s: [
        {
          a: "The Prophet (pbuh) was in the Cave of Hira when the Angel Jibril came to him. The angel told him to read, and he answered that he could not read. The angel pressed him three times and then recited the first verses of Surah al-Alaq.",
          g: [1, 1, 1, 1],
          w: [
            "The Cave of Hira.",
            "The Angel Jibril came and told him to read.",
            "He answered that he could not read.",
            "He was pressed three times, and the first verses of Surah al-Alaq were revealed."
          ],
          t: "full", l: "Tell the events in order: where, who came, what was said, what was revealed."
        },
        {
          a: "The first revelation was a very important event in Islam. It happened in the Cave of Hira, where the Angel Jibril brought the first verses.",
          g: [1, 1, 0, 0],
          w: [
            "The Cave of Hira.",
            "The Angel Jibril brought the first verses.",
            "'A very important event' is a comment, not one of the events.",
            "No further fact is given."
          ],
          t: "vague", l: "'Describe the events' wants what happened, step by step, not how important it was."
        },
        {
          a: "It happened in the Cave of Hira. The angel gave the Prophet (pbuh) the whole Qur'an in that one night.",
          g: [1, 0, 0, 0],
          w: [
            "The Cave of Hira.",
            "Only the first few verses were revealed then: the Qur'an was revealed over about 23 years.",
            "No third fact is given.",
            "No fourth fact is given."
          ],
          t: "wrong", l: "One true statement earns one mark: the errors beside it earn nothing."
        }
      ]
    },
    {
      id: "is02", lv: "o", topic: "The Pillars of Islam", m: 3, any: 1,
      q: "State any three of the five Pillars of Islam.",
      pts: [
        "First correct pillar",
        "Second correct pillar",
        "Third correct pillar"
      ],
      n: "The five are: Shahadah (declaration of faith) · Salat (prayer) · Zakat (giving a share of wealth) · Sawm (fasting in Ramadan) · Hajj (pilgrimage to Makkah).",
      s: [
        {
          a: "Belief in angels, belief in the revealed books, and prayer.",
          g: [0, 0, 1],
          w: [
            "Belief in angels is an article of faith, not one of the five Pillars.",
            "Belief in the books is also an article of faith.",
            "Prayer (Salat) is a Pillar."
          ],
          t: "term", l: "Articles of faith are beliefs. Pillars are acts of worship. Keep the two lists apart."
        },
        {
          a: "Salat, Zakat and Hajj.",
          g: [1, 1, 1],
          w: [
            "Salat is a Pillar.",
            "Zakat is a Pillar.",
            "Hajj is a Pillar."
          ],
          t: "full", l: "For 'state', the three names are a complete answer."
        },
        {
          a: "Prayer five times a day. Fasting in Ramadan. Reading the Qur'an every day.",
          g: [1, 1, 0],
          w: [
            "Prayer is a Pillar.",
            "Fasting in Ramadan.",
            "Reading the Qur'an is a good deed, but it is not one of the five Pillars."
          ],
          t: "wrong", l: "A good deed is not always a Pillar: only the five count here."
        }
      ]
    },
    {
      id: "is03", lv: "o", topic: "Zakat", m: 4,
      q: "What is Zakat? State the rate at which it is paid on savings, and name two groups of people who may receive it.",
      pts: [
        "Zakat is a compulsory payment made by Muslims who have more than a set amount of wealth (it is a Pillar of Islam)",
        "The rate is 2.5% (one-fortieth) of savings kept for a year",
        "A first group who may receive it",
        "A second group who may receive it"
      ],
      n: "Groups: the poor · the needy · those who collect Zakat · those whose hearts are to be won over · freeing captives · people in debt · in the way of Allah · travellers in need.",
      s: [
        {
          a: "Zakat is the compulsory giving of wealth. It is given to the poor.",
          g: [1, 0, 1, 0],
          w: [
            "Compulsory giving of wealth.",
            "The rate is not given.",
            "The poor are one group.",
            "Only one group is named, and the question asked for two."
          ],
          t: "partial", l: "The question has three parts: tick each one off as you answer it."
        },
        {
          a: "Zakat is one of the Pillars of Islam. It is a payment that every Muslim with wealth above a fixed amount must make each year. The rate is 2.5% of savings. It can be given to the poor and to people who are in debt.",
          g: [1, 1, 1, 1],
          w: [
            "A compulsory payment and a Pillar of Islam.",
            "2.5% is the correct rate.",
            "The poor are one group.",
            "People in debt."
          ],
          t: "full", l: "What it is, the rate, and two groups: every part answered."
        },
        {
          a: "Zakat is a payment that Muslims must make if they have enough wealth. The rate is 10% of savings. It is given to the needy and to travellers who are in difficulty.",
          g: [1, 0, 1, 1],
          w: [
            "A compulsory payment for those with enough wealth.",
            "The rate on savings is 2.5%, not 10%.",
            "The needy are one group.",
            "Travellers in difficulty."
          ],
          t: "wrong", l: "One wrong number loses one mark: the rest of a good answer still scores."
        }
      ]
    },
    {
      id: "is04", lv: "o", topic: "Compilation of the Qur'an", m: 4, any: 1,
      q: "Describe how the Qur'an was compiled in the time of Hazrat Abu Bakr.",
      pts: [
        "First correct fact",
        "Second correct fact",
        "Third correct fact",
        "Fourth correct fact"
      ],
      n: "Accept any four: many of those who knew the Qur'an by heart were martyred at the Battle of Yamama · Hazrat Umar suggested that the Qur'an should be collected in one book · Hazrat Abu Bakr hesitated at first and then agreed · Hazrat Zayd bin Thabit was given the task · he collected it from written pieces and from people's memories · he asked for two witnesses for each part · the finished copy was kept by Hazrat Abu Bakr, then Hazrat Umar, then Hazrat Hafsa.",
      s: [
        {
          a: "Many people who had memorised the Qur'an were martyred at the Battle of Yamama. Hazrat Umar suggested to Hazrat Abu Bakr that it should be collected into one book. Hazrat Zayd bin Thabit was chosen to do this, and he gathered it from written pieces and from what people had memorised.",
          g: [1, 1, 1, 1],
          w: [
            "The martyrs of Yamama.",
            "Hazrat Umar's suggestion.",
            "Hazrat Zayd bin Thabit was chosen.",
            "Gathered from written pieces and from memory."
          ],
          t: "full", l: "The reason, who suggested it, who did it, and how."
        },
        {
          a: "Hazrat Abu Bakr collected the Qur'an into one book because it was needed.",
          g: [0, 0, 0, 0],
          w: [
            "That it was collected into one book in his time is what the question already says.",
            "'Because it was needed' does not say why: the martyrs of Yamama are the reason.",
            "It does not say who suggested it or who did the work.",
            "It does not say how it was collected."
          ],
          t: "repeat", l: "'Because it was needed' is true of everything: give the real reason, the people and the method."
        },
        {
          a: "After the Battle of Yamama, where many who knew the Qur'an by heart were martyred, Hazrat Abu Bakr asked Hazrat Zayd bin Thabit to collect it. Copies were then sent to all the provinces and the other copies were burnt.",
          g: [1, 1, 0, 0],
          w: [
            "The martyrs of Yamama.",
            "Hazrat Zayd bin Thabit was given the task.",
            "Sending copies to the provinces happened later, in the time of Hazrat Uthman.",
            "Burning the other copies also belongs to the time of Hazrat Uthman."
          ],
          t: "wrong", l: "Two compilations, two Caliphs: do not let the events of one slip into the other."
        }
      ]
    },
    {
      id: "is05", lv: "o", topic: "The Hijrah", m: 2,
      q: "What was the Hijrah, and in which year did it take place?",
      pts: [
        "The migration of the Prophet (pbuh) and the Muslims from Makkah to Madinah",
        "622 CE (the start of the Islamic calendar)"
      ],
      s: [
        {
          a: "It was when the Prophet (pbuh) migrated from Makkah to Madinah.",
          g: [1, 0],
          w: [
            "The migration from Makkah to Madinah.",
            "The year is not given, and the question asked for it."
          ],
          t: "partial", l: "A question with 'and' has two parts: here the second part is one easy mark."
        },
        {
          a: "The Hijrah is the pilgrimage to Makkah that Muslims make once in their life.",
          g: [0, 0],
          w: [
            "This describes the Hajj: the Hijrah was the migration to Madinah.",
            "No year is given."
          ],
          t: "term", l: "Words that sound alike (Hijrah, Hajj) are easy to mix up: read the question twice."
        },
        {
          a: "The Hijrah was the migration of the Prophet (pbuh) and his followers from Makkah to Madinah. It took place in 622 CE, and the Islamic calendar begins from it.",
          g: [1, 1],
          w: [
            "The migration from Makkah to Madinah.",
            "622 CE is the correct year."
          ],
          t: "full", l: "What it was, then the year."
        }
      ]
    },
    {
      id: "is06", lv: "o", topic: "Sources of Islamic law", m: 4,
      q: "Name the four sources of Islamic law.",
      pts: [
        "The Qur'an",
        "The Sunnah (Hadith)",
        "Ijma (the agreement of the scholars)",
        "Qiyas (analogy)"
      ],
      s: [
        {
          a: "The Qur'an, the Hadith, the Sunnah and Ijma.",
          g: [1, 1, 1, 0],
          w: [
            "The Qur'an is the first source.",
            "The Hadith and the Sunnah are counted together as one source.",
            "Ijma is a source.",
            "Qiyas is missing: writing the second source twice does not fill its place."
          ],
          t: "same", l: "Two names for one source earn one mark: the fourth source is Qiyas."
        },
        {
          a: "The Qur'an and the Hadith, and also the scholars and the imams.",
          g: [1, 1, 0, 0],
          w: [
            "The Qur'an is a source.",
            "The Hadith is accepted for the Sunnah.",
            "'The scholars' is not the name of a source: the mark needs Ijma, their agreement.",
            "'The imams' is not a source of law: the fourth source is Qiyas."
          ],
          t: "term", l: "Use the proper names: Ijma and Qiyas."
        },
        {
          a: "The Qur'an, the Sunnah, Ijma and Qiyas.",
          g: [1, 1, 1, 1],
          w: [
            "The Qur'an is named.",
            "The Sunnah is named.",
            "Ijma is named.",
            "Qiyas is named."
          ],
          t: "full", l: "Two primary sources, then two secondary ones."
        }
      ]
    },
    {
      id: "is07", lv: "o", topic: "Hadith", m: 4,
      q: "A Hadith has two parts. Name each part and say what it is.",
      pts: [
        "Names the sanad (isnad)",
        "It is the chain of people who passed the Hadith on",
        "Names the matn",
        "It is the text: the words of the Hadith itself"
      ],
      s: [
        {
          a: "The sanad and the matn.",
          g: [1, 0, 1, 0],
          w: [
            "The sanad is named.",
            "It does not say what the sanad is.",
            "The matn is named.",
            "It does not say what the matn is."
          ],
          t: "list", l: "'Name each part and say what it is' is two instructions for each part."
        },
        {
          a: "The first part is the sanad, which is the chain of narrators who passed the Hadith on, one to the next. The second part is the matn, which is the text of the Hadith: what the Prophet (pbuh) said or did.",
          g: [1, 1, 1, 1],
          w: [
            "The sanad is named.",
            "The chain of narrators.",
            "The matn is named.",
            "The text of the Hadith."
          ],
          t: "full", l: "Name, meaning, name, meaning."
        },
        {
          a: "The sanad is the list of narrators who reported the Hadith. The matn is the person who wrote the Hadith down in a book.",
          g: [1, 1, 1, 0],
          w: [
            "The sanad is named.",
            "The list of narrators.",
            "The matn is named.",
            "The matn is not a person: it is the text of the Hadith."
          ],
          t: "wrong", l: "A correct name with a wrong meaning earns the naming mark only."
        }
      ]
    },
    {
      id: "is08", lv: "o", topic: "The Battle of Badr", m: 4, any: 1,
      q: "Describe the Battle of Badr.",
      pts: [
        "First correct fact",
        "Second correct fact",
        "Third correct fact",
        "Fourth correct fact"
      ],
      n: "Accept any four: it was fought in 2 AH (624 CE) · in the month of Ramadan · at Badr, near Madinah · there were 313 Muslims · against about 1000 of the Quraish · the Muslims won · Abu Jahl was killed · 14 Muslims were martyred · about 70 of the Quraish were killed and about 70 were taken prisoner · the prisoners were treated well.",
      s: [
        {
          a: "The battle was fought at Badr, near Madinah. There were 1000 Muslims and 313 Quraish. The Muslims won the battle.",
          g: [1, 0, 1, 0],
          w: [
            "At Badr, near Madinah.",
            "The numbers are the wrong way round: 313 Muslims faced about 1000 Quraish.",
            "The Muslims won.",
            "No fourth fact is given."
          ],
          t: "wrong", l: "Swapped numbers are wrong numbers: check which side each belongs to."
        },
        {
          a: "It was fought in 2 AH at Badr, near Madinah. There were 313 Muslims against about 1000 of the Quraish. The Muslims won, and Abu Jahl was killed.",
          g: [1, 1, 1, 1],
          w: [
            "2 AH, at Badr.",
            "313 Muslims is correct.",
            "About 1000 Quraish.",
            "The Muslims won and Abu Jahl was killed."
          ],
          t: "full", l: "When, where, how many on each side, and how it ended."
        },
        {
          a: "It is a very famous battle. The Muslims were few but they were very brave, and they won because their faith was strong.",
          g: [1, 0, 0, 0],
          w: [
            "The Muslims won is a fact.",
            "'Very famous' is a comment, not a fact about the battle.",
            "'Few' is not a number: 313 is the fact.",
            "'Very brave' is praise, not a fact that can be marked."
          ],
          t: "vague", l: "Marks are for facts: dates, places, numbers, names and results."
        }
      ]
    },
    {
      id: "is09", lv: "o", topic: "Fasting", m: 2, any: 1,
      q: "State two benefits that fasting in Ramadan brings to a Muslim.",
      pts: [
        "First correct benefit",
        "Second correct benefit"
      ],
      n: "Accept any two: it builds self-control · it makes a person more aware of Allah (taqwa) · feeling hunger builds sympathy for the poor · it is obedience to Allah and earns reward · it teaches patience · it brings families and the community together.",
      s: [
        {
          a: "Fasting is when Muslims do not eat or drink from dawn until sunset in the month of Ramadan.",
          g: [0, 0],
          w: [
            "This says what fasting is, not what benefit it brings.",
            "No benefit is given."
          ],
          t: "command", l: "A correct description still scores nothing when the question asked for benefits."
        },
        {
          a: "It teaches self-control. It also makes a person feel the hunger of the poor, so they become more caring.",
          g: [1, 1],
          w: [
            "Self-control is a benefit.",
            "Sympathy for the poor."
          ],
          t: "full", l: "Two different benefits, each in a sentence of its own."
        },
        {
          a: "It teaches self-control. It also gives a person self-discipline.",
          g: [1, 0],
          w: [
            "Self-control is a benefit.",
            "Self-discipline is the same benefit in another word."
          ],
          t: "same", l: "Two words with one meaning make one point."
        }
      ]
    },
    {
      id: "is10", lv: "o", topic: "The Treaty of Hudaybiyah", m: 4, any: 1,
      q: "State four terms of the Treaty of Hudaybiyah.",
      pts: [
        "First correct term",
        "Second correct term",
        "Third correct term",
        "Fourth correct term"
      ],
      n: "Accept any four: the Muslims would go back to Madinah that year without performing Umrah · they could return the next year and stay in Makkah for three days · there would be peace for ten years · a person from the Quraish who went to Madinah without the permission of his guardian would be sent back · a Muslim who went to Makkah would not be sent back · the tribes were free to make an alliance with either side.",
      s: [
        {
          a: "The Muslims had to return to Madinah without performing Umrah that year. They could come back the next year for three days. There would be no fighting for ten years. The tribes could join whichever side they wished.",
          g: [1, 1, 1, 1],
          w: [
            "Return without Umrah that year.",
            "Come back next year for three days.",
            "Peace for ten years.",
            "Tribes free to join either side."
          ],
          t: "full", l: "Four terms, one sentence each."
        },
        {
          a: "The treaty was signed in 6 AH at Hudaybiyah, near Makkah. The Muslims would go back without Umrah. There would be peace for ten years.",
          g: [1, 1, 0, 0],
          w: [
            "Going back without Umrah is a term.",
            "Peace for ten years is a term.",
            "The year and the place are true, but they are not terms of the treaty.",
            "No further term is given."
          ],
          t: "command", l: "'State the terms' means what was agreed, not when or where it was signed."
        },
        {
          a: "The Muslims would be allowed to perform Umrah that same year. There would be peace for ten years. The Muslims could then stay in Makkah for one month. The Quraish would all accept Islam.",
          g: [0, 1, 0, 0],
          w: [
            "It was the opposite: they had to go back that year without performing Umrah.",
            "Peace for ten years is a term.",
            "The stay allowed, in the following year, was three days, not one month.",
            "This was not a term of the treaty."
          ],
          t: "wrong", l: "A term with the wrong detail is a wrong term."
        }
      ]
    },
    {
      id: "is11", lv: "o", topic: "Hajj", m: 4,
      q: "Describe what pilgrims do at Arafat and at Mina during Hajj.",
      pts: [
        "At Arafat (on the 9th of Dhul Hijjah) pilgrims stand from noon until sunset",
        "They pray and ask Allah for forgiveness there",
        "At Mina they throw pebbles at the pillars (the Jamarat)",
        "At Mina an animal is sacrificed (and the hair is shaved or cut)"
      ],
      s: [
        {
          a: "At Arafat the pilgrims stand from noon until sunset. At Mina they throw stones at the pillars.",
          g: [1, 0, 1, 0],
          w: [
            "Standing at Arafat from noon until sunset.",
            "It does not say what the pilgrims do while they stand there: they pray and ask for forgiveness.",
            "Throwing stones at the pillars.",
            "The sacrifice is not mentioned."
          ],
          t: "partial", l: "One action at each place is half the marks: there are two things to describe at each."
        },
        {
          a: "On the 9th of Dhul Hijjah the pilgrims gather at Arafat and stand there from noon until sunset, praying and asking Allah to forgive them. At Mina they throw seven pebbles at the pillars called the Jamarat, and then an animal is sacrificed.",
          g: [1, 1, 1, 1],
          w: [
            "Standing at Arafat from noon until sunset.",
            "Praying for forgiveness.",
            "Throwing pebbles at the Jamarat.",
            "The sacrifice."
          ],
          t: "full", l: "Two places, two actions at each."
        },
        {
          a: "At Arafat the pilgrims walk seven times around the Ka'bah. At Mina they throw pebbles at the pillars.",
          g: [0, 0, 1, 0],
          w: [
            "Walking around the Ka'bah (tawaf) is done in Makkah, not at Arafat.",
            "Nothing correct is said about what happens at Arafat.",
            "Throwing pebbles at the pillars.",
            "The sacrifice is not mentioned."
          ],
          t: "wrong", l: "Each act of Hajj belongs to its own place: learn them as pairs."
        }
      ]
    },
    {
      id: "is12", lv: "o", topic: "The Rightly Guided Caliphs", m: 4,
      q: "Name the four Rightly Guided Caliphs in the order in which they ruled.",
      pts: [
        "First: Hazrat Abu Bakr",
        "Second: Hazrat Umar",
        "Third: Hazrat Uthman",
        "Fourth: Hazrat Ali"
      ],
      n: "Each mark is for the right name in the right place.",
      s: [
        {
          a: "Hazrat Abu Bakr, Hazrat Uthman, Hazrat Umar, Hazrat Ali.",
          g: [1, 0, 0, 1],
          w: [
            "Hazrat Abu Bakr was first.",
            "Hazrat Umar was second, not Hazrat Uthman.",
            "Hazrat Uthman was third, not Hazrat Umar.",
            "Hazrat Ali was fourth."
          ],
          t: "wrong", l: "'In order' is part of the question: all four names are right, but only two are in the right place."
        },
        {
          a: "1. Hazrat Abu Bakr\n2. Hazrat Umar\n3. Hazrat Uthman\n4. Hazrat Ali",
          g: [1, 1, 1, 1],
          w: [
            "Hazrat Abu Bakr is first.",
            "Hazrat Umar is second.",
            "Hazrat Uthman is third.",
            "Hazrat Ali is fourth."
          ],
          t: "full", l: "Numbering a list makes the order clear."
        },
        {
          a: "Hazrat Abu Bakr, then Hazrat Umar, then Hazrat Uthman.",
          g: [1, 1, 1, 0],
          w: [
            "Hazrat Abu Bakr was first.",
            "Hazrat Umar was second.",
            "Hazrat Uthman was third.",
            "The fourth Caliph, Hazrat Ali, is missing."
          ],
          t: "partial", l: "Count your answers against the number in the question: four were asked for."
        }
      ]
    }
  ];
  if (window.EV && EV.examiner && EV.examiner.loaded) EV.examiner.loaded("islamiyat");
})();
