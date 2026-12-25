/* EduVerse · boss-quiz.js: the general knowledge questions of the Monthly Boss (boss.js). Written by EduVerse.
   Not tied to any subject or syllabus, and meant to be easy to medium.
   One question a line:  question|answer;other accepted spellings|wrong|wrong|wrong
   Rules when adding: a short answer (a word, a name or a number), one clearly right answer, nothing that changes
   with time (populations, current leaders, records that get broken). Lines are only added at the end of a group:
   the page remembers which ones a student has seen by group and place.
   EVBossQuiz.judge(said, question) is a strict check for these short answers. */
(function () {
  "use strict";
  var G = {
    "Science": `
What gas do plants take in from the air to make food?|Carbon dioxide;CO2|Oxygen|Nitrogen|Hydrogen
What is the chemical formula of water?|H2O|CO2|O2|NaCl
At what temperature in degrees Celsius does pure water freeze at normal pressure?|0;zero|10|32|100
At what temperature in degrees Celsius does pure water boil at sea level?|100;one hundred|90|120|212
Which force pulls objects towards the Earth?|Gravity;gravitational force|Friction|Magnetism|Tension
What is the centre of an atom called?|Nucleus|Electron|Shell|Ion
Which particle in an atom has a negative charge?|Electron|Proton|Neutron|Nucleus
What is the chemical symbol Fe used for?|Iron|Fluorine|Lead|Tin
Which gas makes up most of the air we breathe?|Nitrogen|Oxygen|Carbon dioxide|Argon
What is the hardest natural material found on Earth?|Diamond|Iron|Granite|Quartz
What is it called when a liquid turns into a gas?|Evaporation;boiling;vaporisation;vaporization|Condensation|Melting|Freezing
What is it called when a gas turns into a liquid?|Condensation|Evaporation|Sublimation|Freezing
Which colour of light has the longest wavelength that we can see?|Red|Violet|Green|Blue
What do we call a substance that speeds up a reaction without being used up?|Catalyst|Solvent|Reactant|Product
What is the unit of electric current?|Ampere;amp;amps;amperes|Volt|Watt|Ohm
What is the unit of force?|Newton;newtons|Joule|Pascal|Watt
What travels faster, light or sound?|Light|Sound|They are equal|Neither moves
Which metal is liquid at room temperature?|Mercury|Aluminium|Copper|Zinc
What is the common name for sodium chloride?|Salt;table salt;common salt|Sugar|Chalk|Baking soda
Which instrument measures temperature?|Thermometer|Barometer|Ruler|Compass
How many colours are usually named in a rainbow?|7;seven|5|6|9
What do magnets attract most strongly: iron, wood or glass?|Iron|Wood|Glass|Paper
What is the pH of a neutral solution at room temperature?|7;seven|0|1|14
Which gas do we need to breathe in to stay alive?|Oxygen|Helium|Nitrogen|Hydrogen
What is the chemical symbol for gold?|Au|Ag|Gd|Go
What kind of energy does a moving car have?|Kinetic;kinetic energy|Nuclear|Sound only|Elastic
Which gas was often used to fill party balloons so they float?|Helium|Oxygen|Carbon dioxide|Chlorine
What is frozen carbon dioxide commonly called?|Dry ice|Black ice|Snow|Frost
Which vitamin does the skin make in sunlight?|Vitamin D;D|Vitamin A|Vitamin C|Vitamin K
What do you call a mixture of metals?|Alloy|Compound|Element|Crystal
Which gas do plants give out during photosynthesis?|Oxygen|Carbon dioxide|Nitrogen|Methane
What is the chemical symbol for oxygen?|O|Ox|Om|On
What is the chemical symbol for sodium?|Na|So|Sd|S
What is the unit of energy?|Joule;joules|Newton|Volt|Metre
What is the unit of electrical resistance?|Ohm;ohms|Ampere|Volt|Watt
What do we call a material that lets electricity pass through easily?|Conductor|Insulator|Resistor only|Battery
What do we call a material that does not let electricity pass easily?|Insulator|Conductor|Magnet|Circuit
What is the change from solid to liquid called?|Melting|Freezing|Condensing|Boiling
What is a mirror's bouncing back of light called?|Reflection|Refraction|Absorption|Emission
What is the bending of light as it passes into glass or water called?|Refraction|Reflection|Diffusion|Vibration
Which force slows a box sliding across the floor?|Friction|Gravity|Upthrust|Magnetism
What is the smallest unit of a living thing?|Cell;the cell|Atom|Organ|Tissue
What is made when an acid reacts with an alkali, along with water?|Salt;a salt|Gas only|Metal|Sugar
What is rust mainly caused by, along with water?|Oxygen|Helium|Nitrogen|Light
What do we call a push or a pull?|Force|Energy|Power|Mass
`,
    "Nature": `
What is the largest animal on Earth?|Blue whale;whale|African elephant|Giraffe|Great white shark
What is the fastest land animal?|Cheetah|Lion|Horse|Greyhound
What is the tallest land animal?|Giraffe|Elephant|Camel|Ostrich
How many legs does a spider have?|8;eight|6|10|12
How many legs does an insect have?|6;six|4|8|10
What do bees collect from flowers to make honey?|Nectar|Sap|Dew|Wax
What is a baby frog called?|Tadpole|Cub|Larva|Fawn
What is a baby kangaroo called?|Joey|Calf|Kid|Pup
Which is the largest bird living today?|Ostrich|Eagle|Albatross|Emu
Which mammal can truly fly?|Bat|Flying squirrel|Penguin|Colugo
What green substance in leaves captures sunlight?|Chlorophyll|Keratin|Melanin|Starch
What do you call an animal that eats only plants?|Herbivore|Carnivore|Omnivore|Predator
What do you call an animal that eats both plants and meat?|Omnivore|Herbivore|Carnivore|Parasite
Which animal is known as the ship of the desert?|Camel|Horse|Donkey|Goat
How many arms does an octopus have?|8;eight|6|10|12
What does a caterpillar turn into?|Butterfly;moth|Beetle|Dragonfly|Worm
Which part of a plant takes in water from the soil?|Root;roots|Leaf|Flower|Stem
What is a group of lions called?|Pride|Herd|Flock|School
What is a group of wolves called?|Pack|Swarm|Pod|Colony
Which bird cannot fly but is a very good swimmer?|Penguin|Parrot|Crow|Sparrow
Which animal is famous for changing colour to match its surroundings?|Chameleon|Rabbit|Panda|Zebra
What do pandas mostly eat?|Bamboo|Fish|Grass|Fruit
What is the name of a young cat?|Kitten|Puppy|Cub|Foal
What is the name of a young horse?|Foal|Calf|Lamb|Chick
Which sea creature has five arms and can grow one back?|Starfish;sea star|Jellyfish|Crab|Seahorse
What kind of animal is a shark?|Fish|Mammal|Reptile|Amphibian
What kind of animal is a dolphin?|Mammal|Fish|Reptile|Amphibian
What kind of animal is a frog?|Amphibian|Reptile|Mammal|Fish
Which tree do acorns grow on?|Oak;oak tree|Pine|Palm|Maple
What do we call trees that lose their leaves every year?|Deciduous|Evergreen|Tropical|Conifer
What is a baby dog called?|Puppy;pup|Kitten|Calf|Kid
What is a baby cow called?|Calf|Foal|Lamb|Cub
What is a baby sheep called?|Lamb|Calf|Joey|Chick
What is a baby goat called?|Kid|Lamb|Pup|Fawn
What is a young deer called?|Fawn|Cub|Foal|Gosling
What is a group of fish swimming together called?|School;shoal|Pride|Pack|Flock
What is a group of birds often called?|Flock|Herd|Pod|Swarm
What do we call animals that are active at night?|Nocturnal|Diurnal|Aquatic|Migratory
What do we call the long journey some birds make each season?|Migration|Hibernation|Pollination|Germination
What do we call the long winter sleep of some animals?|Hibernation|Migration|Camouflage|Moulting
What is it called when a seed begins to grow?|Germination|Pollination|Evaporation|Migration
What carries pollen between flowers, along with the wind?|Insects;bees;insect|Fish|Rocks|Roots
Which animal has a very long trunk?|Elephant|Giraffe|Rhino|Hippo
Which animal is known for black and white stripes?|Zebra|Leopard|Deer|Camel
How many legs does a crab usually have, counting its claws?|10;ten|6|8|12
`,
    "Space": `
Which planet is closest to the Sun?|Mercury|Venus|Earth|Mars
Which planet is known as the Red Planet?|Mars|Jupiter|Venus|Saturn
Which is the largest planet in our solar system?|Jupiter|Saturn|Neptune|Earth
Which planet is famous for its large, bright rings?|Saturn|Mars|Venus|Mercury
How many planets are there in our solar system?|8;eight|7|9|10
What is the name of the galaxy we live in?|Milky Way;the Milky Way|Andromeda|Whirlpool|Sombrero
What is the closest star to Earth?|Sun;the Sun|Sirius|Polaris|Vega
About how many days does the Earth take to go once around the Sun?|365|30|180|500
How long does the Earth take to spin once, in hours, to the nearest hour?|24;twenty four|12|36|48
What natural object goes around the Earth?|Moon;the Moon|Mars|A comet|The Sun
Which planet do we live on?|Earth|Mars|Venus|Jupiter
What do we call a person trained to travel into space?|Astronaut;cosmonaut|Astrologer|Pilot|Diver
Who was the first person to walk on the Moon?|Neil Armstrong;Armstrong|Buzz Aldrin|Yuri Gagarin|John Glenn
Who was the first human to travel into space?|Yuri Gagarin;Gagarin|Neil Armstrong|Alan Shepard|Valentina Tereshkova
Which planet is farthest from the Sun?|Neptune|Uranus|Saturn|Jupiter
Which planet is the hottest?|Venus|Mercury|Mars|Jupiter
What is a rock from space that reaches the ground called?|Meteorite;meteor|Comet|Asteroid belt|Nebula
What is it called when the Moon blocks the Sun from view?|Solar eclipse;eclipse|Lunar eclipse|Full moon|Equinox
What is a huge cloud of gas and dust in space called?|Nebula|Galaxy|Comet|Orbit
What do we call the path of a planet around the Sun?|Orbit|Axis|Equator|Horizon
What is at the centre of our solar system?|Sun;the Sun|Earth|Moon|Jupiter
Which object in space has such strong gravity that light cannot escape?|Black hole|White dwarf|Red giant|Comet
What is the Sun mostly made of?|Hydrogen|Iron|Oxygen|Rock
Which planet spins almost on its side?|Uranus|Mars|Earth|Mercury
What is the name for a group of stars that makes a pattern in the sky?|Constellation|Galaxy|Nebula|Orbit
What do we call a frozen body that grows a glowing tail near the Sun?|Comet|Asteroid|Planet|Moon
Between which two planets is the main asteroid belt?|Mars and Jupiter|Earth and Mars|Jupiter and Saturn|Venus and Earth
What is the Moon's shape called when we see it as a thin curve?|Crescent|Full|Half|Eclipse
What do we call a scientist who studies stars and planets?|Astronomer|Astrologer|Geologist|Biologist
What vehicle carries people and equipment into space?|Rocket;spacecraft;space shuttle|Submarine|Glider|Balloon
What makes day and night on Earth?|Earth spinning;rotation;the earth rotating;spinning of the earth|Moon moving|Sun switching off|Clouds
Which planet is the third from the Sun?|Earth|Venus|Mars|Mercury
Which planet is the second from the Sun?|Venus|Earth|Mercury|Mars
`,
    "World": `
What is the largest ocean on Earth?|Pacific;Pacific Ocean|Atlantic Ocean|Indian Ocean|Arctic Ocean
How many continents are usually counted on Earth?|7;seven|5|6|8
What is the largest continent?|Asia|Africa|Europe|North America
What is the smallest continent?|Australia;Oceania|Europe|Antarctica|South America
What is the highest mountain above sea level?|Mount Everest;Everest|K2|Kilimanjaro|Mont Blanc
What is the capital city of Japan?|Tokyo|Kyoto|Osaka|Seoul
What is the capital city of France?|Paris|Lyon|London|Rome
What is the capital city of Italy?|Rome|Milan|Venice|Madrid
What is the capital city of Egypt?|Cairo|Alexandria|Luxor|Amman
What is the capital city of Australia?|Canberra|Sydney|Melbourne|Perth
What is the capital city of Canada?|Ottawa|Toronto|Vancouver|Montreal
What is the capital city of Turkey?|Ankara|Istanbul|Izmir|Athens
What is the capital city of Spain?|Madrid|Barcelona|Seville|Lisbon
What is the capital city of China?|Beijing;Peking|Shanghai|Hong Kong|Tokyo
In which country would you find the pyramids of Giza?|Egypt|Mexico|Peru|Sudan
In which country is the Taj Mahal?|India|Iran|Turkey|Nepal
Which country is shaped like a boot?|Italy|Greece|Spain|Portugal
In which country is the city of Kyoto?|Japan|China|Korea|Thailand
Which is the largest hot desert in the world?|Sahara;Sahara Desert|Gobi|Kalahari|Thar
Which continent is covered almost entirely by ice?|Antarctica|Asia|Europe|South America
Which river flows through Cairo?|Nile;River Nile|Amazon|Danube|Tigris
On which continent is the Amazon rainforest mostly found?|South America|Africa|Asia|North America
Which country is famous for the maple leaf on its flag?|Canada|Japan|Switzerland|Brazil
What is the imaginary line around the middle of the Earth called?|Equator|Prime meridian|Tropic|Axis
In which direction does the Sun rise?|East|West|North|South
What do we call land surrounded by water on all sides?|Island|Peninsula|Valley|Plateau
What is a mountain that can erupt with lava called?|Volcano|Glacier|Canyon|Dune
In which city is the Eiffel Tower?|Paris|Berlin|Brussels|Vienna
The Great Wall is a famous landmark of which country?|China|India|Mongolia|Japan
Which sea lies between Europe and Africa?|Mediterranean;Mediterranean Sea|Red Sea|Black Sea|Caspian Sea
What is the capital city of Germany?|Berlin|Munich|Hamburg|Vienna
What is the capital city of the United Kingdom?|London|Manchester|Edinburgh|Dublin
What is the capital city of Russia?|Moscow|Saint Petersburg|Kyiv|Warsaw
What is the capital city of Greece?|Athens|Sparta|Rome|Sofia
What is the capital city of Kenya?|Nairobi|Mombasa|Lagos|Addis Ababa
What is the capital city of Saudi Arabia?|Riyadh|Jeddah|Makkah|Doha
What is the capital city of Malaysia?|Kuala Lumpur|Singapore|Jakarta|Bangkok
What is the capital city of Portugal?|Lisbon|Porto|Madrid|Barcelona
Which is the largest country in the world by area?|Russia|Canada|China|Brazil
Which is the smallest country in the world by area?|Vatican City;Vatican|Monaco|Malta|Qatar
Which ocean lies between Africa and Australia?|Indian;Indian Ocean|Atlantic Ocean|Pacific Ocean|Arctic Ocean
On which continent is Egypt mostly found?|Africa|Asia|Europe|South America
On which continent is Brazil?|South America|Africa|North America|Europe
Which mountain range includes Mount Everest?|Himalayas;Himalaya|Alps|Andes|Rockies
What is a very large, slow moving mass of ice called?|Glacier|Iceberg lake|Geyser|Delta
What is a large area of sand with very little rain called?|Desert|Swamp|Prairie|Lagoon
`,
    "History": `
In which year did the Second World War end?|1945|1918|1939|1950
In which year did the First World War begin?|1914|1905|1939|1945
Which ancient people built the pyramids of Giza?|Egyptians;Egyptian;ancient Egyptians|Romans|Greeks|Vikings
Who painted the Mona Lisa?|Leonardo da Vinci;da Vinci;Leonardo|Michelangelo|Picasso|Van Gogh
Which ship sank in 1912 after hitting an iceberg?|Titanic|Mayflower|Lusitania|Victory
Who is famous for the laws of motion and gravity?|Isaac Newton;Newton|Albert Einstein|Galileo|Darwin
Who is famous for the theory of relativity?|Albert Einstein;Einstein|Isaac Newton|Niels Bohr|Edison
Who wrote about evolution by natural selection in On the Origin of Species?|Charles Darwin;Darwin|Mendel|Pasteur|Newton
Which empire built the Colosseum?|Roman;Romans;Roman Empire|Greek|Persian|Ottoman
Who discovered penicillin?|Alexander Fleming;Fleming|Louis Pasteur|Marie Curie|Edward Jenner
Which scientist won Nobel Prizes for work on radioactivity and two new elements?|Marie Curie;Curie|Ada Lovelace|Rosalind Franklin|Jane Goodall
Who flew the first successful powered aeroplane with his brother Wilbur?|Orville Wright;Wright|Charles Lindbergh|Louis Bleriot|Howard Hughes
In which year did people first land on the Moon?|1969|1959|1975|1981
Which wall that divided a city fell in 1989?|Berlin Wall;Berlin|Great Wall|Hadrian's Wall|Western Wall
Sailors from which northern people were famous for longships and raids?|Vikings;Viking|Romans|Mongols|Aztecs
Which explorer reached the Americas in 1492 while sailing for Spain?|Christopher Columbus;Columbus|Magellan|Marco Polo|Vasco da Gama
What material did ancient Egyptians use to write on, made from a plant?|Papyrus|Parchment|Silk|Clay
Which country gave the Statue of Liberty to the United States?|France|Britain|Spain|Italy
Which ancient country held the first Olympic Games?|Greece;ancient Greece|Rome|Egypt|Persia
Who is known for improving the light bulb and recording sound in the 1870s?|Thomas Edison;Edison|Alexander Bell|Nikola Tesla|James Watt
Who is credited with inventing the telephone in 1876?|Alexander Graham Bell;Bell;Graham Bell|Thomas Edison|Marconi|Morse
Which invention by Johannes Gutenberg helped books spread in Europe?|Printing press;the printing press|Telescope|Compass|Steam engine
Which tool with a needle helped sailors find north?|Compass|Anchor|Sextant|Sundial
How many years are there in a century?|100;one hundred|10|50|1000
Who is known as the maid of Orleans?|Joan of Arc;Joan|Marie Antoinette|Cleopatra|Boudica
Which queen of ancient Egypt is famous for her alliance with Julius Caesar?|Cleopatra|Nefertiti|Hatshepsut|Victoria
Which Roman leader was killed on the Ides of March?|Julius Caesar;Caesar|Augustus|Nero|Mark Antony
Who led a famous salt march in 1930?|Gandhi;Mahatma Gandhi|Nehru|Mandela|Tagore
Who became president of South Africa in 1994 after years in prison?|Nelson Mandela;Mandela|Desmond Tutu|Kofi Annan|Jomo Kenyatta
What age came after the Stone Age?|Bronze Age;bronze|Iron Age|Space Age|Ice Age
Which traveller from Venice wrote about his journey to China?|Marco Polo;Polo|Columbus|Magellan|Cook
What did the Romans build to carry water into cities?|Aqueducts;aqueduct|Pyramids|Windmills|Lighthouses
What large beasts with trunks did Hannibal take across the Alps?|Elephants;elephant|Camels|Horses|Lions
How many years are there in a decade?|10;ten|5|20|100
How many years are there in a millennium?|1000;one thousand;thousand|100|500|10000
`,
    "Maths": `
What is 7 multiplied by 8?|56;fifty six|48|54|64
What is 12 multiplied by 12?|144|124|132|154
What is 15 percent of 200?|30;thirty|15|20|35
What is half of 250?|125|115|130|150
What is the square root of 81?|9;nine|8|7|11
What is 9 squared?|81;eighty one|18|72|99
What is 2 to the power of 5?|32;thirty two|10|16|25
How many sides does a hexagon have?|6;six|5|7|8
How many sides does a pentagon have?|5;five|4|6|8
How many sides does an octagon have?|8;eight|6|7|10
How many degrees are there in a right angle?|90;ninety|45|100|180
How many degrees do the angles of a triangle add up to?|180|90|270|360
How many degrees are there in a full turn?|360|90|180|400
What is the next prime number after 7?|11;eleven|8|9|13
What is the smallest prime number?|2;two|0|1|3
How many minutes are there in three hours?|180|120|160|200
How many seconds are there in five minutes?|300|250|500|350
How many grams are there in a kilogram?|1000|10|100|500
How many centimetres are there in a metre?|100;one hundred|10|1000|12
What comes next: 2, 4, 8, 16?|32;thirty two|20|24|30
What comes next: 1, 4, 9, 16?|25;twenty five|20|24|36
What is one quarter written as a percentage?|25;25%;25 percent|4|40|75
What is 1000 minus 387?|613|623|713|687
If a pen costs 3 coins, how much do 7 pens cost?|21;twenty one|10|18|24
What is the average of 4, 6 and 8?|6;six|5|7|18
What do we call a triangle with all three sides equal?|Equilateral|Isosceles|Scalene|Right-angled
What is the distance around the outside of a shape called?|Perimeter|Area|Volume|Diameter
What is the line from the centre of a circle to its edge called?|Radius|Diameter|Chord|Tangent
How many faces does a cube have?|6;six|4|8|12
What is 45 divided by 9?|5;five|4|6|9
What is 6 multiplied by 7?|42;forty two|36|48|49
What is 9 multiplied by 6?|54;fifty four|45|56|63
What is 144 divided by 12?|12;twelve|11|13|14
What is 25 multiplied by 4?|100;one hundred|90|125|29
What is 300 minus 145?|155|165|145|255
What is 17 plus 28?|45;forty five|35|46|55
What is three quarters of 100?|75|25|34|80
What is 10 percent of 90?|9;nine|10|19|81
What is 5 cubed?|125|15|25|53
What is the square root of 144?|12;twelve|14|11|72
How many sides does a quadrilateral have?|4;four|3|5|6
What do we call a number that can only be divided by 1 and itself?|Prime;prime number|Even number|Square number|Fraction
What is the value of pi to two decimal places?|3.14|3.41|2.72|3.12
If you have 3 dozen eggs, how many eggs do you have?|36;thirty six|30|33|48
What is the next number: 5, 10, 15, 20?|25;twenty five|22|30|35
`,
    "Words": `
What is the opposite of ancient?|Modern;new|Old|Huge|Quiet
What is a word that means the same as another word called?|Synonym|Antonym|Homophone|Acronym
What is a word that means the opposite of another word called?|Antonym|Synonym|Pronoun|Prefix
What is the plural of child?|Children|Childs|Childes|Childrens
What is the plural of mouse, the animal?|Mice|Mouses|Meese|Mousen
What is the past tense of go?|Went|Goed|Gone to|Going
How many letters are there in the English alphabet?|26;twenty six|24|25|28
How many vowel letters are there in the English alphabet, not counting y?|5;five|4|6|7
Which part of speech names a person, place or thing?|Noun|Verb|Adjective|Adverb
Which part of speech describes an action?|Verb|Noun|Adjective|Pronoun
Which part of speech describes a noun?|Adjective|Adverb|Verb|Article
What do we call words that sound the same but mean different things, like pair and pear?|Homophones;homophone|Synonyms|Antonyms|Idioms
What punctuation mark ends a question?|Question mark|Full stop|Comma|Colon
What is a story about a person's life written by that person called?|Autobiography|Biography|Novel|Diary entry
What is a comparison using like or as called?|Simile|Metaphor|Rhyme|Irony
What is a person who writes poems called?|Poet|Author of maps|Editor|Critic
What is a book of words and their meanings called?|Dictionary|Atlas|Almanac|Index
What is a book of maps called?|Atlas|Dictionary|Thesaurus|Glossary
Who wrote the play Romeo and Juliet?|William Shakespeare;Shakespeare|Charles Dickens|Mark Twain|Jane Austen
Which detective, created by Arthur Conan Doyle, lives on Baker Street?|Sherlock Holmes;Holmes;Sherlock|Hercule Poirot|Miss Marple|James Bond
What is the opposite of generous?|Stingy;mean;selfish|Kind|Brave|Gentle
Which word is spelled correctly?|Necessary|Neccessary|Necesary|Neccesary
Which word is spelled correctly, meaning to get something?|Receive|Recieve|Receeve|Receve
What do the first letters NASA, said as one word, make?|Acronym|Anagram|Idiom|Proverb
What is a word made by mixing the letters of another word called?|Anagram|Acronym|Palindrome|Synonym
What is a word that reads the same backwards called?|Palindrome|Anagram|Homonym|Prefix
What is the opposite of expand?|Shrink;contract|Grow|Stretch|Widen
What is a word for a building where books are borrowed?|Library|Museum|Gallery|Archive room
What is the plural of tooth?|Teeth|Tooths|Teeths|Toothes
What is the past tense of bring?|Brought|Bringed|Brang|Brung
What is a short saying that gives advice called?|Proverb|Sonnet|Paragraph|Syllable
What is a comparison that says one thing is another called?|Metaphor|Simile|Alliteration|Question
What do we call words starting with the same sound close together?|Alliteration|Rhyme|Metaphor|Irony
Which mark is used to show someone's exact words?|Quotation marks;speech marks;quotes|Brackets|Hyphen|Slash
What is the word for someone who writes novels?|Novelist;author|Poet|Sculptor|Composer
What is the last letter of the English alphabet?|Z;zed;zee|X|Y|W
`,
    "Technology": `
What does CPU stand for?|Central processing unit|Computer power unit|Central program utility|Control panel unit
Which part of a computer is often called its brain?|CPU;processor;central processing unit|Monitor|Keyboard|Hard drive
Which device do you use to type letters into a computer?|Keyboard|Mouse|Speaker|Printer
What does the www in a web address stand for?|World Wide Web|World Web Window|Wide World Wire|Web World Way
What kind of number system uses only 0 and 1?|Binary|Decimal|Roman|Hexadecimal
How many bits are there in one byte?|8;eight|4|10|16
What does a printer produce on paper called?|Printout;hard copy|Soft copy|Screenshot|Backup
Which key is used to start a new line?|Enter;return|Shift|Tab|Escape
What do we call harmful software that spreads between computers?|Virus;computer virus;malware|Browser|Driver|Firmware
What program do you use to visit websites?|Browser;web browser|Compiler|Spreadsheet|Antivirus
What is a secret word that protects an account called?|Password|Username|Cookie|Hashtag
Which short-range wireless technology often connects headphones to phones?|Bluetooth|GPS|Ethernet|Radar
Which system of satellites helps phones find where they are?|GPS;global positioning system|Wi-Fi|Bluetooth|NFC
What do we call a list of exact steps to solve a problem?|Algorithm|Database|Network|Variable
What is a mistake in a computer program called?|Bug|Byte|Patch|Loop
What kind of memory loses its contents when the power goes off?|RAM;random access memory|ROM|Hard disk|DVD
Which vehicle runs on rails?|Train;tram|Bus|Lorry|Canoe
Which machine can be programmed to do tasks by itself and often has moving arms?|Robot|Radio|Turbine|Pulley
Which device makes very small things look bigger?|Microscope|Telescope|Periscope|Stethoscope
Which device helps us see distant stars better?|Telescope|Microscope|Kaleidoscope|Thermometer
What renewable energy source uses panels to make electricity?|Solar;sunlight;solar energy;the sun|Coal|Oil|Natural gas
What do wind turbines use to make electricity?|Wind|Coal|Waves only|Uranium
What is the main screen you see when a computer starts and you sign in?|Desktop|Firewall|Server|Modem
What is a computer that serves data to other computers called?|Server|Scanner|Router key|Plotter
What does USB stand for?|Universal serial bus|United system board|Universal storage box|Unit serial base
What do we call the physical parts of a computer?|Hardware|Software|Firmware|Freeware
What do we call the programs that run on a computer?|Software|Hardware|Cables|Chips
Which part of a phone or computer shows pictures and text?|Screen;display;monitor|Battery|Speaker|Antenna
What do we call a copy of files kept in case the first is lost?|Backup;back up|Cookie|Cache miss|Download
What is it called when data is scrambled so others cannot read it?|Encryption|Formatting|Compression|Printing
What do we call a fake message that tries to steal your details?|Phishing|Streaming|Buffering|Coding
Which invention lets us send messages across the world in seconds?|Internet;the internet|Typewriter|Compass|Abacus
What is an old counting tool with beads on rods called?|Abacus|Calculator|Sextant|Ruler
What stores energy inside a mobile phone?|Battery|Screen|Processor|Camera
`,
    "Health": `
Which organ pumps blood around the body?|Heart|Lungs|Liver|Brain
Which organ do we mainly use to breathe?|Lungs;lung|Kidneys|Stomach|Heart
Which organ controls the body and lets us think?|Brain|Heart|Liver|Spine
How many senses are traditionally named for humans?|5;five|4|6|7
Which is the largest organ of the human body?|Skin;the skin|Liver|Brain|Heart
Which organs filter the blood to make urine?|Kidneys;kidney|Lungs|Intestines|Pancreas
What hard parts make up the skeleton?|Bones;bone|Muscles|Tendons|Nerves
Which blood cells help fight infection?|White blood cells;white cells;white|Red blood cells|Platelets|Plasma
Which blood cells carry oxygen?|Red blood cells;red cells;red|White blood cells|Platelets|Nerve cells
Where does digestion of food begin?|Mouth;the mouth|Stomach|Small intestine|Liver
Which nutrient is mainly used to build and repair the body?|Protein;proteins|Water|Fibre|Salt
Which mineral is important for strong bones and teeth and is found in milk?|Calcium|Iron|Sodium|Iodine
Which vitamin are oranges well known for?|Vitamin C;C|Vitamin D|Vitamin B12|Vitamin K
What do you call a doctor who looks after teeth?|Dentist|Optician|Surgeon|Vet
What is the longest bone in the human body?|Femur;thigh bone;thighbone|Tibia|Spine|Humerus
How many lungs does a healthy person have?|2;two|1|3|4
Which part of the eye controls how much light gets in?|Iris;pupil|Retina|Eyelid|Optic nerve
What should you drink to stay hydrated?|Water|Cooking oil|Syrup|Vinegar
What tube carries food from the mouth to the stomach?|Oesophagus;esophagus;food pipe;gullet|Windpipe|Artery|Spinal cord
What do vaccines help the body do?|Fight disease;resist disease;build immunity;immunity;fight infection|Grow taller|See better|Sleep less
How many chambers does the human heart have?|4;four|2|3|5
What do you call a doctor who checks eyesight?|Optician;optometrist|Dentist|Chemist|Vet
What joins the upper and lower leg?|Knee;the knee|Elbow|Wrist|Ankle
What joins the upper and lower arm?|Elbow;the elbow|Knee|Shoulder|Hip
What protects the brain?|Skull;the skull|Ribs|Spine|Pelvis
What protects the heart and lungs?|Ribs;rib cage;ribcage|Skull|Kneecap|Jaw
Which nutrient do bread and rice mainly give us?|Carbohydrate;carbohydrates;starch;carbs|Protein|Vitamin C|Calcium
What is the liquid that carries oxygen around the body?|Blood|Saliva|Sweat|Bile
What do sweat glands help the body do?|Cool down;cool;stay cool|Digest food|Hear sounds|Grow hair
Which sense do we use our tongue for?|Taste|Smell|Touch|Sight
About how many hours of sleep do most teenagers need each night?|9;nine;8;eight|3|5|14
`,
    "Culture": `
How many players from one team are on the pitch in football (soccer)?|11;eleven|9|10|12
In which sport do you use a bat and bowl a ball at wickets?|Cricket|Baseball|Hockey|Golf
In which sport would you serve an ace across a net with a racket?|Tennis|Rugby|Football|Boxing
How many rings are on the Olympic flag?|5;five|4|6|7
How many squares are there on a chessboard?|64|48|72|81
In chess, which piece moves in an L shape?|Knight|Bishop|Rook|Pawn
In chess, what is the most important piece to protect?|King|Queen|Rook|Knight
Which colour do you get by mixing blue and yellow paint?|Green|Purple|Orange|Brown
Which colour do you get by mixing red and yellow paint?|Orange|Green|Purple|Pink
Which instrument has black and white keys?|Piano;keyboard|Violin|Flute|Drum
How many strings does a standard guitar have?|6;six|4|5|8
How many strings does a violin have?|4;four|5|6|7
What is the Japanese art of folding paper called?|Origami|Bonsai|Karate|Haiku
Which painter is famous for The Starry Night?|Vincent van Gogh;van Gogh;Gogh|Monet|Picasso|Rembrandt
How long is a standard marathon, to the nearest kilometre?|42;42 km;42 kilometres|10|21|50
In basketball, how many points is a shot from beyond the arc worth?|3;three|1|2|4
Which sport is played at Wimbledon?|Tennis|Golf|Cricket|Badminton
What do you call the person who leads an orchestra?|Conductor|Composer|Soloist|Director of films
How many days are there in a leap year?|366|364|365|367
How many months have 31 days?|7;seven|5|6|8
How many players from one team are on a basketball court?|5;five|6|7|11
How many players are in a volleyball team on court?|6;six|5|7|9
Which sport uses a shuttlecock?|Badminton|Tennis|Squash|Golf
In which sport do you try to get a hole in one?|Golf|Snooker|Bowling|Archery
How often are the Summer Olympic Games usually held, in years?|4;four|2|3|5
Which instrument do you play by blowing and has holes to cover?|Flute;recorder|Harp|Cello|Drum
What do we call a person who makes statues?|Sculptor|Painter|Potter only|Architect
What is the art of beautiful handwriting called?|Calligraphy|Pottery|Mosaic|Embroidery
How many sides does a standard dice have?|6;six|4|8|12
How many cards are in a standard deck, without jokers?|52;fifty two|48|54|56
`
  };
  var BANK = Object.keys(G).map(function (name) {
    return { name: name, list: G[name].trim().split("\n").map(function (line) { var p = line.split("|"), a = p[1].split(";"); return { q: p[0], a: a[0], alt: a, w: p.slice(2), exact: /spelled correctly|plural of|past tense/.test(p[0]) }; }) };
  });

  var NUMS = { zero: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10", eleven: "11", twelve: "12" };
  /* lower case, no accents or punctuation, no "the / a / an", number words as digits */
  function words(t) {
    var s = String(t == null ? "" : t).toLowerCase(); if (s.normalize) s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    s = s.replace(/%/g, " percent ").replace(/(\d),(\d{3})/g, "$1$2").replace(/['\u2019]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
    s = s.replace(/^(i think |it is |its |the answer is |answer is )+/, "");
    return s.split(" ").filter(function (w) { return w && w !== "the" && w !== "a" && w !== "an"; }).map(function (w) { return NUMS[w] || w; });
  }
  /* one slipped letter is forgiven in a long word, never in a number or in the first letter */
  function near(a, b) {
    if (a === b) return true;
    if (a.length < 6 || b.length < 6 || a.charAt(0) !== b.charAt(0) || /\d/.test(a + b) || Math.abs(a.length - b.length) > 1) return false;
    var i = 0; while (i < a.length && a.charAt(i) === b.charAt(i)) i++;
    var x = a.slice(i), y = b.slice(i);
    return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x.length > 1 && x.charAt(0) === y.charAt(1) && x.charAt(1) === y.charAt(0) && x.slice(2) === y.slice(2));
  }
  function same(a, b) { return a.length === b.length && a.every(function (w, i) { return near(w, b[i]); }); }
  /* right or not: the answer or one of its accepted spellings, with or without spaces, singular or plural */
  function judge(said, q) {
    var s = words(said); if (!s.length) return false;
    var js = s.join("");
    return (q.alt || [q.a]).some(function (x) {
      var m = words(x), jm = m.join("");
      if (q.exact) return js === jm;          /* spelling and grammar questions: letter for letter */
      return same(s, m) || js === jm || (jm.length > 3 && !/\d/.test(jm) && (js === jm + "s" || js + "s" === jm));
    });
  }

  window.EVBossQuiz = { BANK: BANK, judge: judge, words: words };
})();
