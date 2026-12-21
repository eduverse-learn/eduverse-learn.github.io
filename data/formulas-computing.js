/* EduVerse — formula sheets for the computing, ICT, food, design, sociology and thinking-skills subjects.
   Adds to window.EV_FORMULAS (see data/formulas.js for the format):
   F[<subject ref>] = [ { h: "Group heading", r: [ ["What it is", "formula (html)"], … ] }, … ]
   Original EduVerse sheets built from the EduVerse notes. In the exam, use the official formula list or data booklet you are given. */
(function () {
  var N = window.EVN, f = N.f, F = window.EV_FORMULAS = window.EV_FORMULAS || {};
  function about() { return { h: 'About this sheet', r: [['Source', 'EduVerse-written revision sheet built from the EduVerse notes. In the exam, use the official formula list or data booklet you are given.']] }; }
  var sp = '&nbsp;&nbsp;';

  /* ───────────── Cambridge O Level Computer Science 2210 ───────────── */
  F['olevel/cs2210'] = [
    about(),
    { h: 'Binary, hexadecimal and number limits', r: [
      ['8-bit place values', '128' + sp + '64' + sp + '32' + sp + '16' + sp + '8' + sp + '4' + sp + '2' + sp + '1 (write them above the bits and start from the right)'],
      ['Number of different values in n bits', '2<sup>n</sup> (8 bits: 256 values, 0 to 255)'],
      ['Largest unsigned value in n bits', '2<sup>n</sup> − 1 (8 bits: 255; 16 bits: 65 535)'],
      ['Bits needed for N different values', 'the smallest n with 2<sup>n</sup> ≥ N (1 200 students: 2<sup>10</sup> = 1 024 is too small, 2<sup>11</sup> = 2 048 is enough, so 11 bits)'],
      ['Hexadecimal digits', 'A = 10, B = 11, C = 12, D = 13, E = 14, F = 15; one hex digit = 4 bits (a nibble)'],
      ['Hex to denary (two digits)', 'first digit × 16 + second digit (7C = 7 × 16 + 12 = 124)'],
      ['Denary to hex (up to 255)', 'first digit = N DIV 16; second digit = N MOD 16 (171: 10 and 11, so AB)'],
      ['Binary addition rules', '0 + 1 = 1;' + sp + '1 + 1 = 10 (write 0, carry 1);' + sp + '1 + 1 + 1 = 11 (write 1, carry 1)'],
      ['Overflow (unsigned, n bits)', 'a carry out of the left-hand bit means the answer needs more than n bits; the stored result is the true answer − 2<sup>n</sup> (208 + 112 = 320 is stored as 64 in 8 bits)'],
      ['Logical shift left by n places', 'multiplies by 2<sup>n</sup> (zeros enter on the right); wrong if a 1 is shifted off the left end'],
      ['Logical shift right by n places', 'divides by 2<sup>n</sup> and keeps the whole-number part (zeros enter on the left)'],
      ['Two’s complement, 8 bits: place values', '−128' + sp + '64' + sp + '32' + sp + '16' + sp + '8' + sp + '4' + sp + '2' + sp + '1; range −128 to +127'],
      ['Range of n-bit two’s complement', '−2<sup>n−1</sup> to 2<sup>n−1</sup> − 1'],
      ['Make a negative number (two’s complement)', 'write the positive number, flip every bit, then add 1 (−45: 00101101 → 11010010 → 11010011)'],
      ['Subtraction by adding', 'a − b = a + (−b); drop the carry out of the ninth bit (52 − 19 = 33)']
    ] },
    { h: 'Units, text, images and sound', r: [
      ['Data units', '1 nibble = 4 bits;' + sp + '1 byte = 8 bits;' + sp + '1 KiB = 1 024 bytes;' + sp + '1 MiB = 1 024 KiB;' + sp + '1 GiB = 1 024 MiB;' + sp + '1 TiB = 1 024 GiB'],
      ['Changing unit', 'bits ÷ 8 = bytes; going up a unit ÷ 1 024; going down a unit × 1 024 (3.5 GiB = 3.5 × 1 024 = 3 584 MiB)'],
      ['ASCII', '7 bits, 128 characters; A = 65, a = 97, 0 = 48; a lower-case code = the upper-case code + 32 (the character 0 is not the number 0)'],
      ['Text size', 'characters × bits per character (use the bits the question gives; 1 byte = 8 bits, so “HI!” = 3 bytes)'],
      ['Colours from colour depth', 'number of colours = 2<sup>colour depth</sup> (8 bits: 256; 24 bits: 16 777 216)'],
      ['Image file size', 'bits = width × height × colour depth; ÷ 8 for bytes; ÷ 1 024 for KiB; ÷ 1 024 again for MiB (1280 × 720 × 24 = 22 118 400 bits = 2.64 MiB)'],
      ['Sound file size', 'bits = sample rate (Hz) × sample resolution (bits) × length (seconds); × 2 if stereo; then ÷ 8, ÷ 1 024 … (44 100 × 16 × 60 = 42 336 000 bits for one minute, mono)'],
      ['Sound levels', 'a sample resolution of n bits gives 2<sup>n</sup> possible levels (4 bits: 16 levels)'],
      ['How long fits in free space', 'seconds = free bits ÷ (sample rate × resolution) (10 MiB at 8 000 Hz and 8 bits: 1 310.72 s, about 21.8 minutes)'],
      ['Run length encoding (RLE)', 'store each run as a count and a value: 5W 2B 6W 4B replaces 17 pixels. Compression ratio = original size ' + '÷' + ' compressed size. It only helps when there are long runs (ABCDEF becomes 1A1B1C1D1E1F, which is bigger)']
    ] },
    { h: 'Data transmission and checking', r: [
      ['Even parity', 'make the number of 1s in the byte, including the parity bit, even: 1011001 has four 1s, so the parity bit is 0'],
      ['Odd parity', 'make the number of 1s odd: 1011001 has four 1s, so the parity bit is 1'],
      ['What parity can and cannot do', 'it detects a single wrong bit but cannot say which one; two flipped bits cancel out and are missed. A parity block (rows and columns) can find and fix one flipped bit'],
      ['Simple checksum (EduVerse notes)', 'sum of the byte values MOD 256 (bytes 200, 100, 50: 350 − 256 = 94); the receiver recalculates and compares'],
      ['ISBN-13 / EAN-13 check digit', 'weights 1, 3, 1, 3 … on the first 12 digits; add; check digit = (10 − sum MOD 10) MOD 10, so that all 13 digits give a multiple of 10 (978-0-306-40615-7: sum 93, check digit 7)'],
      ['Caesar cipher', 'shift every letter along by the key; decrypt by shifting back; after Z go back to A (key 3: HELLO becomes KHOOR)'],
      ['Transmission time', 'time (seconds) = file size in bits ÷ speed in bits per second']
    ] },
    { h: 'Hardware and networks', r: [
      ['Clock speed', '1 Hz = 1 cycle per second; 1 MHz = 1 million; 1 GHz = 1 billion cycles per second'],
      ['Fetch stage', 'PC → MAR;' + sp + 'PC + 1;' + sp + 'contents of that RAM address → MDR → CIR'],
      ['IPv4 and IPv6', 'IPv4: 32 bits, 2<sup>32</sup> = 4 294 967 296 addresses, four numbers from 0 to 255. IPv6: 128 bits, 2<sup>128</sup> addresses, eight groups of four hex digits'],
      ['IPv4 address in binary', 'each of the four numbers is 8 bits: 192.168.1.1 = 11000000.10101000.00000001.00000001'],
      ['MAC address size', '6 pairs of hex digits = 12 hex digits × 4 bits = 48 bits'],
      ['Storage needed or discs needed', 'number of discs = total size ÷ size of one disc, rounded UP; whole files that fit = capacity ÷ file size, rounded DOWN (2 GiB onto 700 MiB discs: 2 048 ÷ 700 = 2.93, so 3 discs)']
    ] },
    { h: 'Algorithms and programming (pseudocode)', r: [
      ['DIV and MOD', 'DIV(a, b) = whole-number quotient; MOD(a, b) = remainder (DIV(17, 5) = 3 and MOD(17, 5) = 2)'],
      ['Even or odd', 'MOD(N, 2) = 0 means even; MOD(N, 2) = 1 means odd'],
      ['Last digit and removing it', 'MOD(N, 10) gives the last digit; DIV(N, 10) removes it (4725: 5, then 472)'],
      ['Hours and minutes', 'Hours ← DIV(M, 60);' + sp + 'Minutes ← MOD(M, 60) (135 minutes = 2 hours 15 minutes)'],
      ['ROUND and RANDOM', 'ROUND(value, places) rounds to that many decimal places. A whole number from 1 to 6 (EduVerse notes’ method): Throw ← ROUND(RANDOM() * 5, 0) + 1'],
      ['Totalling and counting', 'before the loop: Total ← 0 and Count ← 0; inside: Total ← Total + Value and Count ← Count + 1; after: Average ← Total / Count'],
      ['Maximum or minimum', 'start Highest ← the first value (not 0); IF Value &gt; Highest THEN Highest ← Value; store the position too if it is asked for'],
      ['Swap two values', 'Temp ← A;' + sp + 'A ← B;' + sp + 'B ← Temp'],
      ['Linear search', 'checks the items one by one from the start; at most n comparisons for n items; the data need not be sorted'],
      ['Bubble sort', 'compare neighbours and swap if the left one is bigger; one pass over n items makes n − 1 comparisons; stop only after a pass with no swaps'],
      ['Validation loop', 'REPEAT … UNTIL uses the condition for VALID data; WHILE … DO uses the opposite condition (invalid data)'],
      ['Test data', 'normal, abnormal, extreme (the end values that are allowed) and boundary (the end values and the values just outside). Range 11 to 16: normal 13; abnormal 99; extreme 11 and 16; boundary 11, 10, 16 and 17']
    ] },
    { h: 'Databases and logic', r: [
      ['SQL query order', 'SELECT fields FROM table WHERE condition ORDER BY field ASC (or DESC); always in this order, text in quotes'],
      ['SQL totals', 'COUNT(field) counts the selected records; SUM(field) adds up a number field (SELECT SUM(Stock) FROM Gadgets WHERE Category = "Audio";)'],
      ['Truth table rows', '2<sup>n</sup> rows for n inputs (3 inputs: 8 rows, counted in binary from 000 to 111)'],
      ['Logic gates', 'AND: 1 only if both inputs are 1;' + sp + 'OR: 1 if either input is 1;' + sp + 'NOT: flips the input;' + sp + 'NAND = NOT AND;' + sp + 'NOR = NOT OR;' + sp + 'XOR: 1 only if the inputs differ'],
      ['Expression from a truth table', 'for every row with output 1 write an AND-term (put NOT on each input that is 0 in that row), then OR all the terms together']
    ] }
  ];

  /* ───────────── Cambridge A Level Computer Science 9618 ───────────── */
  F['alevel/cs9618'] = [
    about(),
    { h: 'Number systems and bit manipulation', r: [
      ['Binary and decimal prefixes', 'kibi (Ki) = 2<sup>10</sup> = 1 024; mebi (Mi) = 2<sup>20</sup>; gibi (Gi) = 2<sup>30</sup>; tebi (Ti) = 2<sup>40</sup>. kilo = 10<sup>3</sup>; mega = 10<sup>6</sup>; giga = 10<sup>9</sup>; tera = 10<sup>12</sup>'],
      ['Bytes in n MiB', 'n × 1 024 × 1 024 = n × 1 048 576 bytes'],
      ['Unsigned range, n bits', '0 to 2<sup>n</sup> − 1'],
      ['Two’s complement range, n bits', '−2<sup>n−1</sup> to 2<sup>n−1</sup> − 1 (8 bits: −128 to +127; 12 bits: largest +2 047); the left bit has the place value −2<sup>n−1</sup>'],
      ['Negative number (two’s complement)', 'flip every bit, then add 1 (not add 1 then flip). Check: the left bit is worth −128 in 8 bits'],
      ['One’s complement', 'a negative number is made by flipping every bit; it gives two zeros (00000000 and 11111111)'],
      ['Overflow in two’s complement', 'both numbers have the same sign but the result has the opposite sign (01100100 + 00111100 = 10100000, which reads −96 instead of +160). A carry out of the sign bit alone is not overflow'],
      ['Binary Coded Decimal (BCD)', 'each denary digit is stored in its own 4-bit group, 0000 to 1001 (592 = 0101 1001 0010; 1010 to 1111 are never used)'],
      ['Hexadecimal and binary', '4 bits per hex digit, grouped from the right; A to F = 10 to 15 (237 = 11101101 = ED)'],
      ['ASCII', '7 bits, 128 characters; A = 65, a = 97 (lower case = upper case + 32)'],
      ['Logical shifts', 'left by n: × 2<sup>n</sup>; right by n: ÷ 2<sup>n</sup> (whole part). Zeros enter and the bits shifted out are lost. Assembly: LSL #n and LSR #n'],
      ['Arithmetic right shift', 'the sign bit is copied back in, so the sign is kept (11010110 = −42 shifted right by 2 gives 11110101 = −11)'],
      ['Cyclic shift', 'the bit that leaves one end enters at the other end, so no bits are lost'],
      ['Bit masks', 'AND with a 1 keeps or tests a bit, AND with a 0 clears it; OR with a 1 sets it; XOR with a 1 toggles it. Bit 0 is the rightmost bit (test bit 3: AND 00001000, non-zero means the bit is 1)']
    ] },
    { h: 'Floating-point numbers', r: [
      ['Value of a floating-point number', 'mantissa × 2<sup>exponent</sup>. The mantissa is a two’s complement fraction with the point after the sign bit; the exponent is a two’s complement integer'],
      ['Mantissa place values', '−1' + sp + '½' + sp + '¼' + sp + '⅛' + sp + '1/16 … (01011000 = 0.6875; with exponent 0011 the value is 0.6875 × 8 = 5.5)'],
      ['Normalised number', 'the first two bits of the mantissa differ: 01… for a positive number, 10… for a negative number'],
      ['To normalise', 'shift the mantissa left until the first two bits differ; subtract 1 from the exponent for every place shifted'],
      ['Denary to floating point', 'write the number in binary, move the point to just after the sign bit and count the places moved (= the exponent). 7.25 = 111.01 = 0.11101 × 2<sup>3</sup>, so 01110100 and 0011. For a negative number take the two’s complement of the positive mantissa'],
      ['Range of an 8-bit mantissa with a 4-bit exponent', 'largest positive = 0.1111111 × 2<sup>7</sup> = 127; smallest positive normalised = 0.1 × 2<sup>−8</sup> = 0.001953125'],
      ['Precision against range', 'more mantissa bits give more precision; more exponent bits give a bigger range. Each increase of the exponent by 1 doubles the gap between neighbouring values'],
      ['Comparing real numbers', 'do not test equality; test that the difference is smaller than a small tolerance (|a − b| &lt; tolerance), because many decimal fractions (such as 0.1) cannot be stored exactly']
    ] },
    { h: 'Images, sound and compression', r: [
      ['Bitmap file size', 'bits = width × height × colour depth (plus a small header); ÷ 8 for bytes; ÷ 1 024 for each step up (1920 × 1080 × 24 = 49 766 400 bits = 5.93 MiB)'],
      ['Colours', 'number of colours = 2<sup>colour depth</sup> (12 bits: 4 096)'],
      ['Changing the size of an image', 'halving both the width and the height makes the file a quarter of the size'],
      ['Sound file size', 'bits = sampling rate (Hz) × resolution (bits) × channels × seconds; stereo = 2 channels; ÷ 8 for bytes'],
      ['Run length encoding', 'replace each run by a count and a value (15 white, 10 black, 15 white: 15W 10B 15W). Lossless; it can make a file bigger when there are no runs']
    ] },
    { h: 'Networks and IP addressing', r: [
      ['IPv4 and IPv6', 'IPv4: 32 bits, four octets, 2<sup>32</sup> ≈ 4.3 billion addresses. IPv6: 128 bits, eight groups of four hex digits'],
      ['Network address', 'IP address AND subnet mask, bit by bit (192.168.1.130 AND 255.255.255.192 = 192.168.1.128)'],
      ['Host bits', '32 − the number of 1s in the mask (mask 255.255.255.192 has 26 ones, so 6 host bits)'],
      ['Usable hosts', '2<sup>host bits</sup> − 2 (network address and broadcast address are not used): 2<sup>6</sup> − 2 = 62'],
      ['Broadcast address', 'the network address with every host bit set to 1 (192.168.1.128 with 6 host bits gives 192.168.1.191)'],
      ['Splitting into subnets', 'for S equal subnets borrow b bits with 2<sup>b</sup> ≥ S; the mask gets b more 1s (192.168.5.0 /24 into 4: 2 bits, mask 255.255.255.192, 62 hosts each)'],
      ['Transfer time', 'time (seconds) = file size in bits ÷ bit rate in bits per second'],
      ['Cables in a full mesh', 'n(n − 1) ÷ 2 for n devices (6 devices: 15 links)']
    ] },
    { h: 'Processors and operating systems', r: [
      ['Pipeline cycles', 'k stages and n instructions: k + (n − 1) cycles with a pipeline; k × n without (5 stages, 100 instructions: 104 against 500, speed-up about 4.8)'],
      ['Waiting time (scheduling)', 'waiting time = finish time − arrival time − CPU (run) time; average = total waiting ÷ number of processes (FCFS example: 0, 7 and 10 give 17 ÷ 3 = 5.67)']
    ] },
    { h: 'Boolean logic', r: [
      ['Half adder', 'Sum = A XOR B;' + sp + 'Carry = A AND B'],
      ['Full adder', 'Sum = A XOR B XOR C<sub>in</sub>;' + sp + 'C<sub>out</sub> = A·B + (A XOR B)·C<sub>in</sub>'],
      ['De Morgan’s laws', '¬(A·B) = ¬A + ¬B;' + sp + '¬(A + B) = ¬A·¬B (break the bar, change the sign)'],
      ['Other Boolean laws', 'A + A·B = A;' + sp + 'A·(A + B) = A;' + sp + 'A + ¬A = 1;' + sp + 'A·¬A = 0;' + sp + 'A + 0 = A;' + sp + 'A·1 = A;' + sp + '¬¬A = A'],
      ['NAND as the universal gate', 'NOT A = A NAND A;' + sp + 'A AND B = NOT (A NAND B);' + sp + 'A OR B = (NOT A) NAND (NOT B)'],
      ['Truth table rows', '2<sup>n</sup> rows for n inputs'],
      ['Karnaugh map', 'label rows and columns in Gray code order 00, 01, 11, 10; group the 1s in rectangles of 1, 2, 4, 8 or 16; groups may wrap round the edges and overlap']
    ] },
    { h: 'Data structures and algorithms', r: [
      ['Size of an array', 'upper bound − lower bound + 1 (ARRAY[0:24] has 25 elements)'],
      ['Binary search', 'Mid ← (Low + High) DIV 2; the data must be sorted; at most ⌊log<sub>2</sub> n⌋ + 1 comparisons for n items'],
      ['Circular queue', 'Rear ← (Rear MOD MaxSize) + 1 (positions numbered from 1); keep a Count to tell a full queue from an empty one'],
      ['Hash address', 'address = key MOD number of slots; on a collision use the next free slot and wrap round to the start (25 MOD 11 = 3)'],
      ['Big O (time)', 'O(1) array access; O(log n) binary search; O(n) linear search; O(n log n) merge sort; O(n²) bubble sort and insertion sort (worst case); O(2<sup>n</sup>) trying every subset'],
      ['Bubble sort, worst case', 'n(n − 1) ÷ 2 comparisons in total when each pass skips the items already in place: (n − 1) + (n − 2) + … + 1 (n = 5: 10 comparisons)'],
      ['Dijkstra’s algorithm', 'for each neighbour: new distance = distance to this node + edge weight; keep it if it is smaller than the recorded distance'],
      ['A* algorithm', 'f(n) = g(n) + h(n): g = cost so far, h = estimated cost to the goal; h must never overestimate'],
      ['Reverse Polish Notation', 'push numbers; an operator pops two values and pushes the result; the second value popped is the left operand (3 4 + 2 × = 14)']
    ] },
    { h: 'Checking data and security', r: [
      ['Even parity', 'the number of 1s including the parity bit is even; it detects an odd number of wrong bits only'],
      ['ISBN-13 check digit', 'weights 1, 3, 1, 3 … on the first 12 digits; check digit = (10 − sum MOD 10) MOD 10'],
      ['Number of possible keys', 'an n-bit key has 2<sup>n</sup> possible values; each extra bit doubles the work needed to try every key']
    ] }
  ];

  /* ───────────── Cambridge IGCSE ICT 0417 ───────────── */
  F['olevel/ict0417'] = [
    about(),
    { h: 'File sizes and storage', r: [
      ['Units of data', '1 byte = 8 bits; 1 kB ≈ 1 000 bytes; 1 MB ≈ 1 000 kB; 1 GB ≈ 1 000 MB; 1 TB ≈ 1 000 GB (the notes use 1 000; a sensible answer using 1 024 is accepted)'],
      ['Image file size', 'bytes = width × height × bytes per pixel; 24-bit colour = 3 bytes per pixel (1000 × 800 × 3 = 2 400 000 bytes = 2.4 MB)'],
      ['Resize and keep the shape', 'new height = old height × new width ÷ old width (12 × 9 resized to 8 wide: 9 × 8 ÷ 12 = 6 high); lock the aspect ratio'],
      ['Sound file size', 'bits = sampling rate (Hz) × resolution (bits) × channels × seconds; ÷ 8 for bytes (60 s stereo, 44 100 Hz, 16 bits: 84 672 000 bits = 10 584 000 bytes)'],
      ['Stereo to mono', 'halves the file size (one channel instead of two)'],
      ['How many files fit, how many discs', 'files that fit = capacity ÷ file size, rounded DOWN; discs needed = total ÷ capacity of one disc, rounded UP'],
      ['Transfer time', 'time (seconds) = file size in bits ÷ speed in bits per second; megabytes × 8 = megabits'],
      ['Printer break-even', 'total cost = price of the printer + cost per page × number of pages. Two printers cost the same when 220 + 0.02n = 50 + 0.10n, so n = 2 125 pages']
    ] },
    { h: 'Spreadsheet formulae and functions', r: [
      ['Order of calculation', 'brackets, then indices (^), then × and ÷, then + and −: =2+3*4^2 gives 50; =(2+3)*4^2 gives 80. Average of B2 and B3 is =(B2+B3)/2'],
      ['Sum, average, highest, lowest', '=SUM(C2:C7)' + sp + '=AVERAGE(C2:C7)' + sp + '=MAX(C2:C7)' + sp + '=MIN(C2:C7) (they return a value, not the name of the row)'],
      ['Rounding and whole part', '=ROUND(number, decimal places): ROUND(2.4567, 2) gives 2.46;' + sp + '=INT(number) rounds down: INT(7.8) gives 7'],
      ['Counting cells', '=COUNT(range) counts numbers only;' + sp + '=COUNTA(range) counts any non-empty cell'],
      ['Count with a condition', '=COUNTIF(range, condition): COUNTIF(F2:F9,"Pass"); text conditions need quotes'],
      ['Add with a condition', '=SUMIF(C2:C9,"Paper",F2:F9) adds the F cells where C is “Paper”'],
      ['IF', '=IF(test, if true, if false); text in quotes; use a cell reference, not a typed number, in the test'],
      ['IF with AND / OR', '=IF(AND(test1, test2), yes, no) when both must be true; use OR when either is enough'],
      ['Nested IF (three outcomes)', '=IF(test1, a, IF(test2, b, c)); test the highest band first and use &gt;='],
      ['VLOOKUP', '=VLOOKUP(value, table, column number, FALSE): the search value must be in the first column; FALSE = exact match; fix the table before copying: =VLOOKUP(B2,$F$2:$H$6,3,FALSE)'],
      ['HLOOKUP', '=HLOOKUP(value, table, row number, FALSE) when the table runs across and the search values are in the first row'],
      ['XLOOKUP', '=XLOOKUP(value, search range, return range, message if not found)'],
      ['Absolute and mixed references', '$B$2 never moves when copied (=B2*$J$1 copied down keeps $J$1); $B2 fixes only the column; B$2 fixes only the row; F4 cycles through the forms'],
      ['Price with VAT', '=D2*E2*(1+$J$1) with the VAT rate (20%) in J1; percentage cells: enter 0.2 and format as 20%'],
      ['Percentage change', '(new − old) ÷ old × 100'],
      ['Wildcards', '* stands for any number of characters, ? for one character: Sm* finds Smith and Smythe; Sm?th finds Smith only']
    ] },
    { h: 'Databases, data checking and the web', r: [
      ['Search operators', 'AND, OR, NOT, &gt;, &lt;, =, &gt;=, &lt;=, &lt;&gt;; “50 or more” is &gt;=50; AND narrows the result, OR widens it'],
      ['Query grid', 'conditions on the same row mean AND; conditions on different rows mean OR; text in quotes, numbers without'],
      ['Test data for a range', 'normal (typical valid), extreme (valid, on the limits) and abnormal (invalid, rejected). Marks 0 to 100: normal 56; extreme 0 and 100; abnormal −5, 105 and “fifty”'],
      ['EAN-13 barcode check digit', 'multiply the digits by 1, 3, 1, 3 …; add them; the check digit is what makes the total a multiple of 10 (0 if it already is)'],
      ['Image in HTML', '&lt;img src="images/pic.jpg" alt="…" width="300" height="200"&gt; (relative path, always an alt, keep the aspect ratio)'],
      ['Hyperlink in HTML', '&lt;a href="page2.html"&gt;text&lt;/a&gt;;' + sp + 'bookmark: href="#top" with id="top" on the target;' + sp + 'email: href="mailto:…"'],
      ['CSS rule', 'selector { property: value; } (braces, and a semicolon after every property; hex colours start with #)'],
      ['Attach a style sheet', '&lt;link rel="stylesheet" href="styles/main.css"&gt; inside head, with a relative path']
    ] },
    { h: 'Exam timing', r: [
      ['Time per mark', 'minutes ÷ marks. Paper 1: 90 ÷ 80 ≈ 1.1 minutes a mark; practical papers: 135 ÷ 70 ≈ 1.9 minutes a mark']
    ] }
  ];

  /* ───────────── Cambridge A Level Information Technology 9626 ───────────── */
  F['alevel/it9626'] = [
    about(),
    { h: 'Checking and processing data', r: [
      ['Hash total and control total', 'hash total = sum of a field that is meaningless to add (employee numbers: 2201 + 2202 + 2210 = 6613); control total = sum of a meaningful field (hours: 35 + 40 + 38 = 113). Compare before and after the data is moved'],
      ['Checksum', 'sum of the bytes MOD 256 (bytes 45, 200, 17 total 262; 262 − 256 = 6); the receiver recalculates and compares'],
      ['Even parity', 'the parity bit makes the number of 1s even; two flipped bits cancel and are missed'],
      ['Modulus 11 check digit', 'multiply each digit by its weight, add, take the remainder after ÷ 11; check digit = 11 − remainder (weights 7 6 5 4 3 2 on 384156: 120, remainder 10, check digit 1, code 3841561). To test a whole code the weighted sum must divide by 11'],
      ['Test data for a range', 'range 18 to 65: normal 40; extreme (valid, on the limits) 18 and 65; abnormal (invalid) 17, 66 and text'],
      ['Risk score', 'risk score = likelihood × impact (each scored 1 to 5): power failure 4 × 3 = 12; flood 1 × 4 = 4. Expected loss = likelihood × impact in money, with the likelihood as a decimal (5% = 0.05)']
    ] },
    { h: 'Sensors and calibration', r: [
      ['One-point calibration', 'offset = sensor reading − true value; corrected value = raw reading − offset (reads 21.5 in a 20.0 bath: offset 1.5; later reading 24.0 gives 22.5)'],
      ['Two-point calibration', 'true value = (raw − low reading) × true range ' + '÷' + ' (high reading − low reading). Reads 2 at 0 and 98 at 100: true = (raw − 2) × 100 ÷ 96, so a reading of 30 gives 29.2']
    ] },
    { h: 'Images, sound and video', r: [
      ['Image file size', 'bytes = width × height × bits per pixel ÷ 8; 24-bit colour = 3 bytes per pixel'],
      ['Colours', 'number of colours = 2<sup>bits per pixel</sup> (8 bits: 256; 24 bits: 16 777 216)'],
      ['Audio file size', 'bytes = sampling rate × resolution × channels × seconds ÷ 8 (90 s stereo, 44 100 Hz, 16 bits: 127 008 000 bits = 15 876 000 bytes, about 15.9 MB)'],
      ['Sampling rate limit', 'the sampling rate must be at least twice the highest frequency to be captured'],
      ['Video file size', 'bytes = bit rate × seconds ÷ 8 (Mbps are megabits, so ÷ 8 for MB)'],
      ['Frames', 'frames = frames per second × seconds; duration = frames ÷ frames per second'],
      ['Crop to an aspect ratio', 'a 1600 × 1200 (4:3) photo cropped to 16:9 keeps the width and has height 1600 × 9 ÷ 16 = 900 px'],
      ['Units in questions', 'use the unit size the question states: the EduVerse notes’ questions use 1 kilobyte = 1 000 bytes']
    ] },
    { h: 'Networks', r: [
      ['Transfer time', 'time (seconds) = file size in bits ÷ bit rate in bits per second. 600 MB × 8 = 4 800 Mbit; 4 800 ÷ 50 Mbit/s = 96 seconds. Megabytes × 8 = megabits'],
      ['Bandwidth and bit rate', 'bandwidth = the most a channel can carry; bit rate = what is actually sent per second. Streams need roughly a few Mbit/s (standard), 5 to 10 (HD) and 15 to 25 (4K)'],
      ['Links in a full mesh', 'n(n − 1) ÷ 2 for n nodes (6 nodes: 15 links)'],
      ['Address sizes', 'IPv4 = 32 bits (2<sup>32</sup> = 4 294 967 296 addresses); IPv6 = 128 bits; MAC address = 48 bits'],
      ['Performance measures', 'MIPS = millions of instructions per second; FLOPS = floating-point operations per second']
    ] },
    { h: 'Spreadsheet functions', r: [
      ['Counting and adding with conditions', 'COUNTIF and SUMIF for one condition; COUNTIFS and SUMIFS for several (criteria with operators go in quotes): =COUNTIFS(B2:B7,"North",C2:C7,"&gt;10")'],
      ['Decisions', '=IF(AND(test1, test2), result if true, result if false); use OR when either condition is enough'],
      ['VLOOKUP', '=VLOOKUP(A2, Prices!$A$2:$C$20, 3, FALSE): the search column must be first; lock the table; FALSE = exact match'],
      ['INDEX and MATCH', '=INDEX($B$2:$B$7, MATCH("Dana", $A$2:$A$7, 0)); MATCH gives the position, 0 = exact match'],
      ['Error handling', '=IFERROR(formula, value if error) replaces #N/A, #DIV/0!, #VALUE!, #REF! and #NAME?'],
      ['Text functions', 'first name =LEFT(A2,FIND(" ",A2)-1); surname =MID(A2,FIND(" ",A2)+1,LEN(A2)); join with &amp; or CONCAT; tidy with TRIM and PROPER'],
      ['INT and rounding', '=INT(7.9) gives 7 and =INT(-7.9) gives −8 (INT rounds down); =ROUND(value, places)'],
      ['MOD and DIV in pseudocode', 'n MOD m = remainder; n DIV m = whole-number part (17 MOD 5 = 2, 17 DIV 5 = 3)']
    ] },
    { h: 'Databases', r: [
      ['Query criteria', 'criteria on the same row mean AND; on separate rows mean OR; untick Show for fields used only for criteria'],
      ['Third normal form', 'every non-key field depends on the key, the whole key and nothing but the key; a many-to-many link needs a link table']
    ] },
    { h: 'Project management', r: [
      ['Three-point estimate', 'expected time = (optimistic + 4 × most likely + pessimistic) ÷ 6'],
      ['Forward pass', 'ES = the largest EF of all predecessors (0 for the first task);' + sp + 'EF = ES + duration. The largest EF at the end is the project time'],
      ['Backward pass', 'LF = the smallest LS of all successors (the project time for the last task);' + sp + 'LS = LF − duration'],
      ['Float and critical path', 'float = LS − ES (or LF − EF). Zero float means critical; the critical path is the longest path and there can be more than one (example: A, B, D, F, G = 3 + 5 + 4 + 2 + 1 = 15 days)']
    ] }
  ];

  /* ───────────── Cambridge O Level Food and Nutrition 6065 ───────────── */
  F['olevel/fn6065'] = [
    about(),
    { h: 'Energy from food', r: [
      ['Energy per gram', 'carbohydrate 16 kJ (about 4 kcal);' + sp + 'protein 17 kJ (about 4 kcal);' + sp + 'fat 37 kJ (about 9 kcal);' + sp + 'alcohol 29 kJ. Some books use 17 kJ for carbohydrate: use the values on the paper'],
      ['Energy in a food', 'energy (kJ) = g protein × 17 + g fat × 37 + g carbohydrate × 16 (20 g protein, 10 g fat, 30 g carbohydrate: 340 + 370 + 480 = 1 190 kJ)'],
      ['Energy in a portion', 'energy in a portion = energy per 100 g × portion in g ÷ 100 (1 190 kJ per 100 g; 250 g gives 2 975 kJ)'],
      ['Percentage of energy from a nutrient', 'nutrient kJ ÷ total kJ × 100 (fat: 370 ÷ 1 190 × 100 = 31%). Use kJ in both numbers, never grams'],
      ['Kilojoules and kilocalories', '1 kcal ≈ 4.2 kJ: kJ = kcal × 4.2;' + sp + 'kcal = kJ ÷ 4.2 (1 190 kJ ÷ 4.2 = 283 kcal);' + sp + '1 MJ = 1 000 kJ'],
      ['Energy balance', 'energy in − energy out = surplus (stored as fat) or deficit (12 500 − 11 000 = 1 500 kJ surplus)'],
      ['Reference intake on labels', 'about 8 400 kJ (2 000 kcal) a day for an average adult']
    ] },
    { h: 'Healthy eating figures', r: [
      ['Body mass index (BMI)', 'BMI = weight (kg) ÷ height (m)² (70 kg, 1.75 m: 70 ÷ 3.0625 = 22.9). Under 18.5 underweight; 18.5 to 24.9 healthy; 25 to 29.9 overweight; 30 and over obese. A guide only: not for children, athletes or pregnant women'],
      ['WHO guidance (as in the notes)', 'fat below about 30% of energy; saturated fat below about 10%; free sugars below 10% of energy; salt below 5 g a day; at least 400 g of fruit and vegetables a day'],
      ['Fibre and fluid', 'adult fibre about 30 g a day (UK); fluid about 1.5 to 2 litres a day'],
      ['Basal metabolic rate (BMR)', 'about 60 to 70% of the daily energy use in most people; higher in children, men and people with more muscle']
    ] },
    { h: 'Planning, scaling and costing', r: [
      ['Scale a recipe', 'new amount = old amount × (new servings ÷ old servings) (for 4 people 200 g rice; for 6 people: 200 × 6 ÷ 4 = 300 g); scale every ingredient, including liquids'],
      ['Cost of an ingredient', 'cost = price per kg × mass in kg; change grams to kilograms first (300 g of rice at 1.20 per kg: 1.20 × 0.3 = 0.36)'],
      ['Cost per portion', 'total cost ÷ number of portions (7.20 ÷ 6 = 1.20)'],
      ['Total cost and change', 'total = add all the prices; change = money given − total'],
      ['Food label amount', 'amount in a portion = amount per 100 g × portion in g ÷ 100. Check whether the label shows per 100 g or per portion']
    ] },
    { h: 'Basic proportions', r: [
      ['Victoria sandwich cake (creaming)', 'equal weights of fat, sugar and flour; 2 eggs to 100 g of each (225 g flour: ratio 2.25, so 225 g fat, 225 g sugar, 4.5 eggs, 4 or 5 in practice)'],
      ['Rock cakes (rubbing in)', 'fat is about half the weight of the flour'],
      ['Scones (rubbing in)', 'fat is about a quarter of the weight of the flour (50 g fat to 225 g flour)'],
      ['Shortbread', 'about 1 part sugar : 2 parts fat : 3 parts flour by weight'],
      ['Fatless sponge (whisking)', 'about 25 g sugar and 25 g flour per egg'],
      ['Shortcrust pastry', 'fat : flour = 1 : 2 (200 g flour, 100 g fat)'],
      ['Flaky and rough puff pastry', 'fat : flour about 3 : 4'],
      ['Puff pastry', 'fat : flour = 1 : 1'],
      ['Pouring white sauce', '25 g fat : 25 g flour : 500 ml milk'],
      ['Pouring batter', 'about 100 g plain flour, 1 egg, 250 to 300 ml milk'],
      ['Coating batter', 'about 100 g plain flour, 1 egg, about 150 ml liquid']
    ] },
    { h: 'Temperatures and food safety', r: [
      ['Bacteria danger zone', 'about 5 °C to 63 °C (UK guidance); fastest growth near 37 °C; use the figures your teacher gives'],
      ['Storage temperatures', 'fridge 0 to 5 °C; freezer −18 °C or below; hot holding above 63 °C; core temperature 70 °C for 2 minutes (some books say 75 °C)'],
      ['Bacterial growth', 'bacteria divide in two by binary fission: after n divisions there are 2<sup>n</sup> bacteria, where n = total time ÷ time for one division'],
      ['Changes when cooking', 'starch gelatinises from about 60 °C; egg white sets at 60 to 65 °C; water boils at 100 °C; Maillard browning from about 140 °C; sugar caramelises above about 160 °C; deep frying at about 180 °C'],
      ['Pressure cooker', 'steam under pressure raises the boiling point to about 120 °C, so food cooks in about a third of the time']
    ] }
  ];

  /* ───────────── Cambridge O Level Design and Technology 6043 ───────────── */
  F['olevel/dt6043'] = [
    about(),
    { h: 'Measuring, drawing and production', r: [
      ['Scale', 'real size ÷ scale number for 1 : n (1 : 5 makes the drawing smaller); drawn size × n for n : 1 (2 : 1 makes it bigger)'],
      ['Micrometer reading', 'sleeve reading + thimble reading × 0.01 mm (7.5 + 28 × 0.01 = 7.78 mm)'],
      ['Vernier caliper reading', 'main scale reading + aligned vernier line × 0.02 mm for a 0.02 mm vernier (15 + 8 × 0.02 = 15.16 mm)'],
      ['Tapping drill size', 'tapping drill = thread diameter − pitch (M6 × 1.0: 5.0 mm; M8 × 1.25: 6.75 mm, use a 6.8 mm drill)'],
      ['Standard board size', 'manufactured boards are 2440 × 1220 mm; plan the cutting layout to avoid waste'],
      ['Cost per item', 'cost per item = (set-up cost + cost each × N) ÷ N: set-up cost is shared over all N, so mass production has the lowest cost per item'],
      ['Area of a circle', 'A = π d² ÷ 4 (a 10 mm rod: 78.5 mm²)']
    ] },
    { h: 'Structures: moments, stress and safety', r: [
      ['Moment of a force', 'moment (N m) = force (N) × perpendicular distance from the pivot (m); change mm to m (÷ 1 000) or give N mm'],
      ['Principle of moments', 'balanced: total clockwise moments = total anticlockwise moments about the same pivot (40 N at 0.5 m balances F at 0.25 m: F = 80 N)'],
      ['Beam on two supports', 'R<sub>A</sub> + R<sub>B</sub> = total load; take moments about one support: R<sub>B</sub> × span = load × distance from A (600 N, 1 m from A, span 4 m: R<sub>B</sub> = 150 N, R<sub>A</sub> = 450 N)'],
      ['Stress', 'stress = force ÷ cross-sectional area (N/mm² = MPa; N/m² = Pa); 1 N/mm² = 1 MPa = 1 000 000 Pa (7 850 N on 78.5 mm²: 100 N/mm²)'],
      ['Strain', 'strain = change in length ÷ original length (no unit; × 100 for a percentage); 1.5 mm on 2 000 mm = 0.00075'],
      ['Factor of safety', 'failing (breaking) load ÷ safe working load, or breaking stress ÷ working stress (24 kN ÷ 4 kN = 6). It is always more than 1 for a safe design'],
      ['Size a part for a safety factor', 'working stress = breaking stress ÷ factor of safety; area = force ÷ working stress (400 N/mm², factor 4, 10 kN: area = 10 000 ÷ 100 = 100 mm², diameter 11.3 mm)']
    ] },
    { h: 'Mechanisms: ratios, gears and efficiency', r: [
      ['Mechanical advantage (MA)', 'MA = load ÷ effort (no unit)'],
      ['Velocity ratio (VR)', 'VR = distance moved by the effort ÷ distance moved by the load'],
      ['Efficiency', 'efficiency = MA ÷ VR × 100% = (work out ÷ work in) × 100%; always below 100%. Work = force × distance moved'],
      ['Levers', 'load × load distance = effort × effort distance; ideal MA = effort arm ÷ load arm (1.0 m ÷ 0.2 m = 5; a 500 N load needs 100 N)'],
      ['Wheel and axle', 'VR = wheel radius ÷ axle radius (150 mm ÷ 30 mm = 5)'],
      ['Screw jack', 'VR = 2π × lever arm length ÷ pitch (0.30 m arm, 6 mm pitch: 2π × 300 ÷ 6 = 314)'],
      ['Pulley system', 'VR = number of rope strands supporting the load; effort distance = VR × load distance (4 strands, load up 0.5 m: effort moves 2 m)'],
      ['Gear ratio', 'ratio = driven teeth ÷ driver teeth; output speed = input speed ÷ ratio; output torque = input torque × ratio (ideal). A 20 tooth driver at 120 rev/min driving 60 teeth: ratio 3 : 1, output 40 rev/min'],
      ['Compound gear train', 'overall ratio = (driven<sub>1</sub> ÷ driver<sub>1</sub>) × (driven<sub>2</sub> ÷ driver<sub>2</sub>); an idler gear reverses the direction but does not change the ratio'],
      ['Belt and pulley drive', 'ratio = driven pulley diameter ÷ driver pulley diameter; output speed = input speed × driver diameter ÷ driven diameter (50 mm driving 150 mm at 1 200 rev/min: 400 rev/min)'],
      ['Chain drive', 'ratio = teeth on the driven sprocket ÷ teeth on the driver sprocket (48 tooth ring, 12 tooth sprocket: 0.25, so the wheel turns 4 times as fast)'],
      ['Worm and wheel', 'ratio = teeth on the wheel ÷ number of starts on the worm (usually 1 start); one stage gives a big reduction and cannot be driven backwards'],
      ['Crank, eccentric and cam', 'stroke of a crank = 2 × crank radius (25 mm: 50 mm); stroke of an eccentric = 2 × the offset; stroke (lift) of a cam = largest radius − smallest radius']
    ] },
    { h: 'Electronics', r: [
      ['Ohm’s law', 'V = I × R;' + sp + 'I = V ÷ R;' + sp + 'R = V ÷ I (change mA to A and kΩ to Ω first)'],
      ['Electrical power and energy', 'P = V × I = I²R = V² ÷ R (watts);' + sp + 'energy (J) = P × time (s) (6 V, 0.5 A for 600 s: 3 W, 1 800 J)'],
      ['Series circuit', 'same current everywhere; voltages add up to the supply; R<sub>T</sub> = R<sub>1</sub> + R<sub>2</sub> + R<sub>3</sub> (larger than the largest)'],
      ['Parallel circuit', 'each branch has the supply voltage; currents add (I = I<sub>1</sub> + I<sub>2</sub>); 1 ÷ R<sub>T</sub> = 1 ÷ R<sub>1</sub> + 1 ÷ R<sub>2</sub> (smaller than the smallest)'],
      ['Two resistors in parallel', 'R<sub>T</sub> = (R<sub>1</sub> × R<sub>2</sub>) ÷ (R<sub>1</sub> + R<sub>2</sub>); two equal resistors give half the value (100 Ω and 300 Ω: 75 Ω)'],
      ['Series resistor for an LED', 'R = (V<sub>supply</sub> − V<sub>LED</sub>) ÷ I (9 V, 2 V, 20 mA: 350 Ω, so choose the next standard value up, 390 Ω)'],
      ['Potential divider', 'V<sub>out</sub> = V<sub>in</sub> × R<sub>2</sub> ÷ (R<sub>1</sub> + R<sub>2</sub>), with R<sub>2</sub> the resistor between V<sub>out</sub> and 0 V (9 V, 6 kΩ and 3 kΩ: 3 V)'],
      ['Resistor colour code', 'digits: black 0, brown 1, red 2, orange 3, yellow 4, green 5, blue 6, violet 7, grey 8, white 9. Band 1 and 2 = digits, band 3 = number of zeros, band 4 = tolerance (gold ±5%, silver ±10%). Yellow, violet, red, gold = 4 700 Ω ±5%'],
      ['Capacitance units', '1 F = 1 000 000 µF;' + sp + '1 µF = 1 000 nF;' + sp + '1 nF = 1 000 pF. Code 104 = 10 × 10<sup>4</sup> pF = 100 nF'],
      ['Time constant', 'T = R × C (seconds, R in ohms, C in farads); after one time constant a charging capacitor is at about 63% of the supply voltage'],
      ['555 monostable', 'pulse length t = 1.1 × R × C (R = 100 kΩ, C = 100 µF: t = 11 s); R = t ÷ (1.1 × C)'],
      ['555 astable', 'time high = 0.693 × (R<sub>1</sub> + R<sub>2</sub>) × C;' + sp + 'time low = 0.693 × R<sub>2</sub> × C;' + sp + 'f = 1.44 ÷ ((R<sub>1</sub> + 2R<sub>2</sub>) × C) = 1 ÷ period']
    ] }
  ];

  /* ───────────── Cambridge O Level Sociology 2251 ───────────── */
  F['olevel/soc2251'] = [
    about(),
    { h: 'Reading and using numbers in sources', r: [
      ['Percentage (share)', 'share = part ÷ whole × 100 (14 of 20 students = 70%)'],
      ['Percentage change', '(new − old) ÷ old × 100 (20 to 25: 25%; 41% to 58%: 17 ÷ 41 × 100 = 41.5%)'],
      ['Percentage points', 'difference between two percentages: 58% − 41% = 17 percentage points. Say whether you mean points or percent'],
      ['Rate per 1 000', 'rate = number of cases ÷ population × 1 000. Compare rates, not totals, when the group sizes differ'],
      ['Reading a chart', 'read the title, units and axis scale first (does the axis start at zero?); find the highest and lowest values; quote the numbers; say what the chart cannot show'],
      ['Correlation and causation', 'a correlation means two things change together; it does not show that one causes the other (a third factor, such as the weather, may cause both)']
    ] },
    { h: 'Sampling and response', r: [
      ['Sampling interval (systematic)', 'k = size of the sampling frame ÷ sample size (1 200 ÷ 60 = 20); choose a random start between 1 and k, then every k-th name (7, 27, 47 …)'],
      ['Proportionate stratified sample', 'sample from a group = group size × sample fraction (a 10% sample of 1 000 pupils: Year 7 has 300, so 30; Year 9 has 400, so 40; Year 11 has 300, so 30)'],
      ['Sample fraction', 'sample size ÷ population size × 100 (100 ÷ 1 000 = 10%)'],
      ['Response rate', 'replies ÷ questionnaires sent × 100 (150 of 500 = 30%). A low rate risks non-response bias'],
      ['Share of those who replied', 'part ÷ replies × 100 (90 of the 150 who replied = 60%), not ÷ the number sent']
    ] }
  ];

  /* ───────────── Cambridge A Level Sociology 9699 ───────────── */
  F['alevel/soc9699'] = [
    about(),
    { h: 'Reading and using numbers in sources', r: [
      ['Percentage (share)', 'share = part ÷ whole × 100'],
      ['Percentage change (relative change)', '(new − old) ÷ old × 100 (married couples with children, 38% to 16%: 22 ÷ 38 = 58% fall)'],
      ['Percentage points', 'difference between two percentages (38% − 16% = 22 percentage points). Use “points” for the difference between percentages and “percent” for a relative change'],
      ['Net migration', 'net migration = immigration − emigration (a negative answer means more people leave than arrive)'],
      ['Rate per 1 000', 'rate = number of cases ÷ population × 1 000 (compare rates, not totals)'],
      ['Correlation and causation', 'two things changing together is a correlation; it does not show that one causes the other. Look for a third factor, and for the direction of the link']
    ] },
    { h: 'Sampling and response', r: [
      ['Sampling interval (systematic)', 'k = population ÷ sample size (1 200 ÷ 60 = 20); random start between 1 and k, then every k-th name'],
      ['Proportionate stratified sample', 'sample from a stratum = stratum size × (sample size ÷ population size)'],
      ['Response rate', 'replies ÷ questionnaires sent × 100 (150 of 500 = 30%). A low rate risks non-response bias'],
      ['Support among those who replied', 'part ÷ replies × 100 (90 of the 150 replies = 60%). With a 30% response rate this does not show what all parents think']
    ] }
  ];

  /* ───────────── Cambridge A Level Thinking Skills 9694 ───────────── */
  F['alevel/ts9694'] = [
    about(),
    { h: 'Percentages, ratio and rates', r: [
      ['Percentage of a quantity', 'A% of B = A ÷ 100 × B'],
      ['Increase or decrease by A%', 'increase: multiply by (1 + A ÷ 100) (+15% is × 1.15);' + sp + 'decrease: multiply by (1 − A ÷ 100) (−20% is × 0.80)'],
      ['Reverse percentage (find the original)', 'original = new ÷ multiplier (after a 20% discount a price is £68: original = 68 ÷ 0.80 = £85; 92 ÷ 1.15 = £80)'],
      ['Successive percentage changes', 'multiply the multipliers: +20% then −20% = 1.20 × 0.80 = 0.96, so 4% lower, not unchanged'],
      ['Percentage change', '(new − old) ÷ old × 100; percentage points are the difference between two percentages'],
      ['Share in a ratio', 'one part = total ÷ total number of parts; the share is the parts × one part. If an ingredient runs out first, it limits the batch (18 L of yellow in a 3 : 5 mix: one part = 3.6 L)'],
      ['Unit rate', 'rate = amount ÷ number of units (price per litre, cost per hour). Compare rates per 1 000 when the group sizes differ (200 injuries ÷ 100 000 cyclists = 2.00 per 1 000)'],
      ['Currency conversion', 'multiply by the rate to go one way and divide by it to come back; subtract any commission first (£500 less 1.5% = £492.50, then × 1.18)'],
      ['Pie chart', 'angle ÷ 360 × total = size of the slice (72° of 150 = 20% = 30); shares in one pie chart say nothing about the totals']
    ] },
    { h: 'Speed, linear models and growth', r: [
      ['Speed', 'speed = distance ÷ time; average speed = total distance ÷ total time (160 km in 5 h = 32 km/h); the gradient of a distance–time graph is the speed'],
      ['Two charges equal (break-even)', 'a + bx = c + dx, so x = (c − a) ÷ (b − d) (£3 + £1.20 per km against £5 + £1 per km: 0.2d = 2, d = 10 km)'],
      ['Tiered prices', 'split the amount at each threshold and charge each part at its own rate; never apply the higher rate to the whole amount. “Up to 100 g” includes 100 g; “over 500 g” does not include 500 g'],
      ['Linear or percentage growth?', 'constant differences = linear (+200 a week); constant ratio = percentage growth. Value after n steps = start × (1 + r)<sup>n</sup> (1 000 × 1.2<sup>6</sup> ≈ 2 986)'],
      ['Mean, median, mode, range', 'mean = total ÷ number of values (so total = mean × number); median = middle value in order; mode = most common; range = highest − lowest. An extreme value pulls the mean but not the median (24, 25, 26, 27, 28, 30, 32 and 208 have mean 50 and median 27.5)']
    ] },
    { h: 'Counting and probability', r: [
      ['Multiplication principle', 'm ways, then n ways: m × n combined choices (4 shirts, 3 trousers, 2 pairs of shoes: 24 outfits)'],
      ['Choices without repeats (order matters)', 'the number of options shrinks at each step: a 3-digit code from 1 to 9 with no repeats: 9 × 8 × 7 = 504'],
      ['Choices where order does not matter', 'divide by the number of ways to reorder the choice: 3 people from 6 = 6 × 5 × 4 ÷ (3 × 2 × 1) = 20; n people in a row can be arranged in n! ways'],
      ['Probability', 'probability = favourable outcomes ÷ possible outcomes (equally likely outcomes); all outcomes add to 1; give it as a fraction, decimal or percentage (5/8 = 0.625 = 62.5%)'],
      ['“And” and “or”', 'independent events: P(A and B) = P(A) × P(B); mutually exclusive events: P(A or B) = P(A) + P(B)'],
      ['“At least one”', 'P(at least one) = 1 − P(none)'],
      ['Without replacement', 'the total goes down after each draw: 5 red in 10, then 4 red in 9: P(two reds) = 5/10 × 4/9 = 20/90'],
      ['Chain of steps', 'multiply the chances of each step: three steps at 70% each happen with chance 0.7 × 0.7 × 0.7 = 0.343']
    ] },
    { h: 'Planning and reasoning rules', r: [
      ['Earliest finish and critical path', 'a task starts when the latest of its prerequisites finishes; finish = start + duration; the critical path is the longest path (A–B–D–E–F = 2 + 3 + 2 + 3 + 1 = 11 days); tasks off it have float'],
      ['Valid conditional arguments (if P then Q)', 'valid: P is true, so Q is true (affirm the antecedent); Q is false, so P is false (deny the consequent)'],
      ['Invalid conditional arguments', 'invalid: Q is true, so P is true (affirm the consequent); P is false, so Q is false (deny the antecedent)']
    ] }
  ];
})();
