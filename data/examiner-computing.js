/* EduVerse · "You are the examiner" · Computer Science
   Written by EduVerse. Original exam-style questions, mark schemes and sample answers (not taken from any past paper).
   The shape of an item is described at the top of data/examiner-physics.js. */
(function () {
  var P = (window.EV_EXAMINER = window.EV_EXAMINER || {});
  P.computing = [
    {
      id: "cs01", lv: "o", topic: "Number systems", m: 3,
      q: "Convert the denary number 156 into 8-bit binary, and then write that binary number in hexadecimal.",
      pts: [
        "Binary: 10011100",
        "Splits the binary into two groups of four bits: 1001 and 1100",
        "Hexadecimal: 9C"
      ],
      s: [
        {
          a: "156 = 128 + 16 + 8 + 4\nBinary = 10011100\n1001 = 9 and 1100 = 12\nHex = 912",
          g: [1, 1, 0],
          w: [
            "10011100 is correct.",
            "The binary is split into 1001 and 1100.",
            "12 has to be written as the single hexadecimal digit C: 912 is a different number."
          ],
          t: "term", l: "In hexadecimal 10 to 15 are the letters A to F: 12 is C."
        },
        {
          a: "Binary = 10011100\nHex: 156 ÷ 10 = 15 remainder 6, so F6",
          g: [1, 0, 0],
          w: [
            "10011100 is correct.",
            "The binary was not split into groups of four bits.",
            "Dividing by 10 is not how hexadecimal works: it is base 16."
          ],
          t: "wrong", l: "Hexadecimal is base 16: the quickest way from binary is four bits at a time."
        },
        {
          a: "128 64 32 16 8 4 2 1\n 1   0  0  1 1 1 0 0\nBinary: 10011100\n1001 = 9, 1100 = 12 = C\nHexadecimal: 9C",
          g: [1, 1, 1],
          w: [
            "10011100 is correct, with the place values shown.",
            "Split into 1001 and 1100.",
            "9C is correct."
          ],
          t: "full", l: "Write the place values above the bits: it shows the method and stops slips."
        }
      ]
    },
    {
      id: "cs02", lv: "o", topic: "Memory", m: 2, any: 1,
      q: "State two differences between RAM and ROM.",
      pts: [
        "First correct difference",
        "Second correct difference"
      ],
      n: "Accept any two: RAM is volatile and ROM is non-volatile · RAM can be written to and read, ROM can only be read · RAM holds the programs and data in use, ROM holds the start-up instructions (boot program).",
      s: [
        {
          a: "RAM is volatile but ROM is not.\nRAM loses what is in it when the power is switched off and ROM keeps it.",
          g: [1, 0],
          w: [
            "Volatile against non-volatile is a correct difference.",
            "Losing its contents without power is what volatile means, so this is the first difference written again."
          ],
          t: "same", l: "The same point in new words is still one point: one mark."
        },
        {
          a: "RAM is volatile and ROM is non-volatile.\nThe contents of RAM can be changed, but ROM can only be read.",
          g: [1, 1],
          w: [
            "Volatile against non-volatile.",
            "Can be changed against read only: a second, different point."
          ],
          t: "full", l: "For two marks, make two points that are really different."
        },
        {
          a: "RAM is faster and bigger than ROM.",
          g: [0, 0],
          w: [
            "'Faster' and 'bigger' are not the differences that matter: nothing about what each one stores or whether it keeps it.",
            "No second difference is given."
          ],
          t: "vague", l: "'Faster' and 'bigger' are almost never worth a mark by themselves."
        }
      ]
    },
    {
      id: "cs03", lv: "o", topic: "Algorithms", m: 4,
      q: "Write pseudocode for an algorithm that inputs 10 numbers and then outputs the largest of them.",
      pts: [
        "A loop, so that 10 numbers are input in all",
        "A number is input inside the loop",
        "Each number is compared with the largest so far, and the largest is updated when needed",
        "The largest is output once, after the loop has finished"
      ],
      s: [
        {
          a: "FOR Count ← 1 TO 10\n   INPUT Num\nNEXT Count\nOUTPUT Num",
          g: [1, 1, 0, 0],
          w: [
            "The loop runs 10 times, so 10 numbers are input.",
            "A number is input on each pass.",
            "Nothing compares the numbers or remembers the largest.",
            "This outputs the last number typed in, which may not be the largest."
          ],
          t: "partial", l: "A program that runs is not the same as a program that does the task."
        },
        {
          a: "INPUT Largest\nFOR Count ← 2 TO 10\n   INPUT Num\n   IF Num > Largest THEN\n      Largest ← Num\n   ENDIF\nNEXT Count\nOUTPUT Largest",
          g: [1, 1, 1, 1],
          w: [
            "One input before the loop and nine inside it make 10 numbers.",
            "A number is input inside the loop.",
            "Each number is compared with Largest, which is updated.",
            "Largest is output after the loop."
          ],
          t: "full", l: "Using the first number as the starting 'largest' is a neat way to begin."
        },
        {
          a: "INPUT Largest\nFOR Count ← 2 TO 10\n   INPUT Num\n   IF Num > Largest THEN\n      Largest ← Num\n   ENDIF\n   OUTPUT Largest\nNEXT Count",
          g: [1, 1, 1, 0],
          w: [
            "One input before the loop and nine inside it make 10 numbers.",
            "A number is input inside the loop.",
            "Each number is compared and Largest is updated.",
            "The output is inside the loop, so it prints again and again instead of once at the end."
          ],
          t: "method", l: "Where a line sits matters: inside the loop it runs every time."
        }
      ]
    },
    {
      id: "cs04", lv: "o", topic: "Security", m: 3,
      q: "Explain how a firewall helps to protect a computer from unauthorised access.",
      pts: [
        "It examines the data (traffic) coming into and going out of the computer or network",
        "It compares the data with a set of rules (criteria) that has been set",
        "It blocks data that does not meet the rules"
      ],
      s: [
        {
          a: "A firewall stops hackers and viruses from getting into the computer and keeps it safe.",
          g: [0, 0, 0],
          w: [
            "It does not say that the firewall examines the traffic.",
            "Rules or criteria are not mentioned.",
            "'Stops hackers' is the aim, not how it is done: the mark needs blocking data that breaks the rules."
          ],
          t: "vague", l: "'Explain how' wants the way it works, not the reason for having it."
        },
        {
          a: "It checks the data coming into and going out of the network and blocks anything that is not allowed.",
          g: [1, 0, 1],
          w: [
            "Checking incoming and outgoing data.",
            "It does not say what decides whether data is 'allowed': the set of rules is missing.",
            "Blocking what is not allowed."
          ],
          t: "partial", l: "Ask 'how does it decide?': the answer (a set of rules) is the missing mark."
        },
        {
          a: "A firewall monitors the traffic going into and out of the computer. It checks each packet against rules that the user or the network manager has set. If a packet does not meet the rules, the firewall blocks it.",
          g: [1, 1, 1],
          w: [
            "It monitors traffic in both directions.",
            "It checks against a set of rules.",
            "It blocks packets that do not meet the rules."
          ],
          t: "full", l: "Examine, compare with rules, block: three steps."
        }
      ]
    },
    {
      id: "cs05", lv: "o", topic: "Logic", m: 3,
      q: "A logic circuit gives the output X = (A AND B) OR (NOT C).\nState the value of X for each set of inputs:\n(i) A = 1, B = 0, C = 1\n(ii) A = 1, B = 1, C = 1\n(iii) A = 0, B = 0, C = 0",
      pts: [
        "(i) X = 0",
        "(ii) X = 1",
        "(iii) X = 1"
      ],
      s: [
        {
          a: "(i) A AND B = 0, NOT C = 0, so X = 0\n(ii) A AND B = 1, NOT C = 0, so X = 1\n(iii) A AND B = 0, NOT C = 1, so X = 1",
          g: [1, 1, 1],
          w: [
            "0 OR 0 is 0.",
            "1 OR 0 is 1.",
            "0 OR 1 is 1."
          ],
          t: "full", l: "Work out each bracket first, then combine them."
        },
        {
          a: "(i) 0\n(ii) 1\n(iii) 0",
          g: [1, 1, 0],
          w: [
            "(i) is correct: 0 OR 0 is 0.",
            "(ii) is correct: 1 OR 0 is 1.",
            "When C = 0, NOT C is 1, so X is 1: the NOT was missed."
          ],
          t: "partial", l: "Two of three right earns two marks: each row is marked by itself."
        },
        {
          a: "(i) 1\n(ii) 1\n(iii) 0",
          g: [0, 1, 0],
          w: [
            "1 AND 0 is 0, and NOT 1 is 0, so X is 0.",
            "(ii) is correct: 1 OR 0 is 1.",
            "NOT 0 is 1, so X is 1."
          ],
          t: "wrong", l: "AND needs both inputs to be 1. Do not treat it like OR."
        }
      ]
    },
    {
      id: "cs06", lv: "o", topic: "Databases", m: 4,
      q: "A database table called STUDENT has the fields StudentID, Name, Form and Mark.\nWrite an SQL query to show the Name and Mark of every student in form 10A who has a mark above 70, with the highest mark first.",
      pts: [
        "SELECT Name, Mark",
        "FROM STUDENT",
        "WHERE Form = '10A' AND Mark > 70",
        "ORDER BY Mark DESC"
      ],
      s: [
        {
          a: "SELECT * FROM STUDENT\nWHERE Form = '10A' AND Mark > 70",
          g: [0, 1, 1, 0],
          w: [
            "The star shows every field: the question asked for Name and Mark only.",
            "FROM STUDENT names the table.",
            "Both conditions are correct and joined with AND.",
            "Nothing puts the highest mark first."
          ],
          t: "partial", l: "Check the question line by line: which fields, which rows, what order."
        },
        {
          a: "SELECT Name, Mark\nWHERE Form = 10A, Mark > 70\nORDER descending",
          g: [1, 0, 0, 0],
          w: [
            "SELECT Name, Mark is correct.",
            "The table is never named: FROM STUDENT is missing.",
            "10A needs quotation marks and the two conditions need AND, not a comma.",
            "The mark needs ORDER BY Mark DESC: the field is missing."
          ],
          t: "precise", l: "SQL is marked on exact keywords: nearly right is not right."
        },
        {
          a: "SELECT Name, Mark\nFROM STUDENT\nWHERE Form = '10A' AND Mark > 70\nORDER BY Mark DESC;",
          g: [1, 1, 1, 1],
          w: [
            "SELECT Name, Mark shows only the two fields asked for.",
            "The table is named with FROM STUDENT.",
            "Both conditions, joined with AND.",
            "ORDER BY Mark DESC puts the highest mark first."
          ],
          t: "full", l: "SELECT, FROM, WHERE, ORDER BY: one line each."
        }
      ]
    },
    {
      id: "cs07", lv: "o", topic: "File size", m: 3,
      q: "A bitmap image is 800 pixels wide and 600 pixels high. Its colour depth is 16 bits. Calculate the file size of the image in kibibytes (KiB). 1 KiB = 1024 bytes.",
      pts: [
        "800 × 600 × 16 = 7 680 000 bits",
        "÷ 8 = 960 000 bytes",
        "÷ 1024 = 937.5 KiB"
      ],
      s: [
        {
          a: "800 × 600 × 16 = 7 680 000 bits\n7 680 000 ÷ 8 = 960 000 bytes\n960 000 ÷ 1000 = 960 KiB",
          g: [1, 1, 0],
          w: [
            "7 680 000 bits.",
            "960 000 bytes.",
            "The question says 1 KiB is 1024 bytes, and 1000 was used: the answer is 937.5 KiB."
          ],
          t: "unit", l: "Use the conversion the question gives you: 1024, not 1000."
        },
        {
          a: "800 × 600 × 16 = 7 680 000 bits = 7680 KiB",
          g: [1, 0, 0],
          w: [
            "7 680 000 bits.",
            "The bits were never changed to bytes (÷ 8).",
            "Bits were divided by 1000 and called KiB."
          ],
          t: "unit", l: "Bits to bytes (÷ 8) comes before bytes to kibibytes (÷ 1024)."
        },
        {
          a: "Pixels = 800 × 600 = 480 000\nBits = 480 000 × 16 = 7 680 000\nBytes = 7 680 000 ÷ 8 = 960 000\nKiB = 960 000 ÷ 1024 = 937.5",
          g: [1, 1, 1],
          w: [
            "7 680 000 bits.",
            "960 000 bytes.",
            "937.5 KiB is correct."
          ],
          t: "full", l: "Pixels, bits, bytes, kibibytes: one step on each line."
        }
      ]
    },
    {
      id: "cs08", lv: "o", topic: "Checking data", m: 2,
      q: "Describe the difference between validation and verification of data.",
      pts: [
        "Validation checks that data is sensible (reasonable, or follows the rules set for it)",
        "Verification checks that data has been entered or copied correctly (it matches the original)"
      ],
      s: [
        {
          a: "Validation validates the data and verification verifies that it is right.",
          g: [0, 0],
          w: [
            "'Validates' just repeats the word in the question.",
            "'Verifies' repeats the word too: nothing says what is actually checked."
          ],
          t: "repeat", l: "Never define a word with itself."
        },
        {
          a: "Validation is an automatic check that the data is reasonable, for example that an age is between 0 and 120. Verification checks that the data typed in is the same as the original, for example by entering it twice.",
          g: [1, 1],
          w: [
            "Reasonable data, with a range check as an example.",
            "Matches the original, with double entry as an example."
          ],
          t: "full", l: "A short example beside each meaning makes it clear which is which."
        },
        {
          a: "Validation checks that the data is correct. Verification is when you type the data in twice to see that both copies match.",
          g: [0, 1],
          w: [
            "Validation cannot tell that data is correct, only that it is sensible: a wrong age of 25 passes a range check.",
            "Typing it twice to see that the copies match is verification."
          ],
          t: "term", l: "Validation checks 'sensible', never 'correct': the two words are not the same."
        }
      ]
    },
    {
      id: "cs09", lv: "a", topic: "Translators", m: 4,
      q: "Explain the differences between a compiler and an interpreter.",
      pts: [
        "A compiler translates the whole of the source code before the program is run",
        "A compiler produces an executable (object code) file that can be run without the compiler",
        "An interpreter translates and runs the program one statement at a time",
        "An interpreter stops when it meets an error; a compiler reports all the errors together at the end"
      ],
      s: [
        {
          a: "A compiler translates all of the code in one go. An interpreter does it one line at a time and runs each line straight away.",
          g: [1, 0, 1, 0],
          w: [
            "The whole code translated in one go.",
            "The executable file is not mentioned.",
            "One line at a time, run straight away.",
            "Nothing about how errors are reported."
          ],
          t: "partial", l: "Four marks need four differences: two good ones are half the marks."
        },
        {
          a: "A compiler translates the whole program into machine code before it runs and makes an executable file, so the program can be run later without the compiler. It gives a list of all the errors at the end. An interpreter translates and executes one statement at a time, and it stops as soon as it finds an error.",
          g: [1, 1, 1, 1],
          w: [
            "The whole program is translated before running.",
            "An executable file is made.",
            "One statement at a time.",
            "The way each one reports errors is compared."
          ],
          t: "full", l: "Compare the same things for both: when, what is produced, how errors show."
        },
        {
          a: "A compiler is faster than an interpreter. A compiler translates the whole of the code before it is run.",
          g: [1, 0, 0, 0],
          w: [
            "The whole code is translated before running.",
            "No executable file is mentioned.",
            "The interpreter is never described.",
            "'Faster' is not explained, and errors are not mentioned."
          ],
          t: "vague", l: "'Faster' with no reason earns nothing: say what makes the difference."
        }
      ]
    },
    {
      id: "cs10", lv: "a", topic: "Two's complement", m: 3,
      q: "Show how the denary number −75 is stored as an 8-bit two's complement binary integer.",
      pts: [
        "+75 in binary is 01001011",
        "Inverts every bit: 10110100",
        "Adds 1: 10110101"
      ],
      s: [
        {
          a: "75 = 01001011\nSo −75 = 11001011",
          g: [1, 0, 0],
          w: [
            "01001011 is correct for +75.",
            "The bits were not inverted.",
            "Changing only the first bit is sign and magnitude, not two's complement."
          ],
          t: "wrong", l: "Two's complement: flip every bit, then add 1."
        },
        {
          a: "+75 = 01001011\nFlip the bits: 10110100\nAdd 1: 10110101",
          g: [1, 1, 1],
          w: [
            "01001011 is +75 in binary.",
            "Every bit is inverted.",
            "1 is added to give 10110101."
          ],
          t: "full", l: "Positive number, flip, add 1: three lines for three marks."
        },
        {
          a: "75 = 01001011\nInvert: 10110100\n−75 = 10110100",
          g: [1, 1, 0],
          w: [
            "01001011 is correct for +75.",
            "Every bit is inverted correctly.",
            "The last step, adding 1, was left out: this is the one's complement."
          ],
          t: "partial", l: "The method has two steps after the binary: stopping after one loses the answer."
        }
      ]
    },
    {
      id: "cs11", lv: "a", topic: "Stacks and queues", m: 3,
      q: "Describe how a stack is different from a queue, and give one use of a stack.",
      pts: [
        "Stack: last in, first out (items are added and removed at the same end)",
        "Queue: first in, first out (items are added at one end and removed from the other)",
        "A correct use of a stack, such as holding return addresses for subroutine calls, undo, or recursion"
      ],
      s: [
        {
          a: "A stack is first in first out and a queue is last in first out. A stack is used for the undo button in a program.",
          g: [0, 0, 1],
          w: [
            "The two have been swapped: a stack is last in, first out.",
            "A queue is first in, first out.",
            "Undo is a correct use of a stack."
          ],
          t: "term", l: "Stack of plates: the last one put on is the first one taken off."
        },
        {
          a: "A stack is LIFO: the last item pushed on is the first one popped off, so everything happens at the top. A queue is FIFO: items join at the back and leave from the front. A stack is used to store return addresses when subroutines are called.",
          g: [1, 1, 1],
          w: [
            "Last in, first out, at one end.",
            "First in, first out, with two ends.",
            "Return addresses for subroutine calls."
          ],
          t: "full", l: "Give the rule for each, then the use."
        },
        {
          a: "In a stack the last item in is the first out. In a queue the first item in is the first out.",
          g: [1, 1, 0],
          w: [
            "Last in, first out.",
            "First in, first out.",
            "No use of a stack is given, and the question asked for one."
          ],
          t: "partial", l: "'And give one use' is a separate mark: answer every part of the question."
        }
      ]
    },
    {
      id: "cs12", lv: "a", topic: "Recursion", m: 3,
      q: "Explain what is meant by a recursive function, and what it needs so that it stops correctly.",
      pts: [
        "A function that calls itself",
        "It needs a base case (a stopping condition)",
        "Each call must move towards the base case (otherwise it never stops and the stack overflows)"
      ],
      s: [
        {
          a: "A recursive function is a function that calls itself. It must have a base case so that it stops.",
          g: [1, 1, 0],
          w: [
            "A function that calls itself.",
            "A base case is named.",
            "It does not say that each call has to move towards the base case."
          ],
          t: "partial", l: "A base case is no use if the calls never reach it: say that they must."
        },
        {
          a: "Recursion is when a function calls itself over and over again.",
          g: [1, 0, 0],
          w: [
            "Calling itself is the meaning.",
            "'Over and over again' gives no way of stopping: the base case is missing.",
            "Nothing about moving towards a stopping point."
          ],
          t: "partial", l: "The question had two parts joined by 'and': this answers only the first."
        },
        {
          a: "A recursive function is one that calls itself from inside its own code. It needs a base case, which is a condition where it returns an answer without calling itself again. Every call must use a smaller or simpler value so that the base case is reached in the end; if not, the calls go on until the stack overflows.",
          g: [1, 1, 1],
          w: [
            "It calls itself.",
            "The base case is named and explained.",
            "Each call gets closer to the base case, and the result of failing is given."
          ],
          t: "full", l: "Calls itself, base case, gets closer each time."
        }
      ]
    }
  ];
  if (window.EV && EV.examiner && EV.examiner.loaded) EV.examiner.loaded("computing");
})();
