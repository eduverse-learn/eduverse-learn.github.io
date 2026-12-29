/* EduVerse — exam command words and the home-page FAQ. Edit the text here. */
window.EV_EXTRA={
 "commands": [
  [
   "State / Give",
   "A one-line answer — no working, no explanation.",
   "The exact fact, formula or value."
  ],
  [
   "Calculate / Find",
   "Work out the value — show method; method marks exist.",
   "Formula → substitution → answer with units."
  ],
  [
   "Define",
   "Give the precise meaning of a term.",
   "Learn definitions word-perfect from the notes."
  ],
  [
   "Show (that)",
   "Prove a given result — every line must follow logically, ending in the exact stated value.",
   "Never assume the result you are proving."
  ],
  [
   "Describe",
   "Say what happens — sequence of steps or observations.",
   "Detail, in order."
  ],
  [
   "Explain",
   "Give reasons WHY — 'because' must appear.",
   "Link back to the rule, formula or theory."
  ],
  [
   "Compare",
   "Give BOTH similarities and differences.",
   "Side-by-side statements, not one-sided praise."
  ],
  [
   "Determine",
   "Find through a longer chain of reasoning.",
   "Combine two or more techniques."
  ],
  [
   "Sketch",
   "Draw the correct shape with key features labelled — no scale needed.",
   "Intercepts, turning points, asymptotes."
  ],
  [
   "Estimate",
   "Round to 1 s.f., compute, give an approximate answer.",
   "Show your rounded values."
  ]
 ],
 "faq": [
  {
   "q": "Is EduVerse really free?",
   "a": "Yes. A free account opens the notes, the detailed study books, flashcards, question practice, daily quizzes, timed mocks, mock papers and progress tools. Topical past papers and topical question banks will be sold one by one, so you only pay for what you need. Nothing is on sale yet: the site takes no payments, and existing early-access accounts keep their access."
  },
  {
   "q": "Which exam boards do you cover?",
   "a": "Cambridge O Level, IGCSE and International AS & A Level — plus Pearson Edexcel International A Level (IAL), with unit-by-unit paper structures for Mathematics, Further Mathematics, Physics, Chemistry, Biology, Economics, Business, Accounting and English Language."
  },
  {
   "q": "Are these official Cambridge past papers?",
   "a": "No — every practice paper and question bank here is original practice material written for this platform and clearly labelled as such. They follow the official syllabus and paper patterns, but they are not Cambridge examination papers."
  },
  {
   "q": "Do I need an account to study?",
   "a": "Yes. EduVerse is members-only: one free account opens every subject, note, study book, flashcard and practice question, plus Knovo, timed mocks and genuine rankings. Your progress is kept on your device, your XP syncs to your account, and you choose whether you appear on the leaderboard."
  },
  {
   "q": "Do the notes match the newest syllabus?",
   "a": "Paper patterns were checked against the Cambridge syllabuses and Pearson specifications for 2027 exams. The notes are written by EduVerse, so always confirm against the official syllabus PDF for your exact exam year."
  },
  {
   "q": "Can I use EduVerse on my phone?",
   "a": "Yes. The site is fully mobile-friendly. To keep EduVerse on your home screen like an app, use your browser's \"Install app\" or \"Add to Home screen\" option."
  },
  {
   "q": "Will you add more subjects?",
   "a": "Yes — new subjects and deeper libraries are added over time. If your subject is missing, request it through the contact section below."
  },
  {
   "q": "Who runs EduVerse?",
   "a": "EduVerse is an independent study platform built for students. It is not affiliated with or endorsed by Cambridge International Education or Pearson."
  }
 ]
};

/* EduVerse — a teacher's classroom (their notes and recorded lessons together), per subject.
   Every subject has a Classroom tab; a subject not listed here shows "being prepared".
   teacher: name, line (one honest line), photo, whatsapp (shown on the card for further details; leave out to hide).
   workshop: null while the date is not fixed, or {"date": "2027-01-20", "time": "6:00 pm (Pakistan time)", "title": "Exam workshop", "where": "Online, link sent on WhatsApp"}.
             It shows on the Classroom page, and in the bell for everyone from 7 days before. Leave the line out for no workshop.
   free: notes and lessons for everyone  { t: title, d: description, url: link }
   paid: notes and lessons for plan holders  { t: title, d: description, price: "$20" (US dollars, shown as a label only), includes: [ { i: icon, t: title, d: line, free: true if free accounts can join } ] }
         "includes" adds a Details button that opens a small pop-up.
         Never put the link of a paid item in this file: this file is public. */
window.EV_CLASSROOM={
 "olevel/pak2059": {
  "teacher": {"name": "Sir Alam", "line": "Pakistan Studies 2059 · O Level", "photo": "assets/teachers/sir-alam.jpg", "whatsapp": "+92 302 5559170"},
  "workshop": null,
  "free": [],
  "paid": [
   {"t": "Pakistan Studies 2059: notes and recorded lessons", "d": "Sir Alam's notes together with his recorded lessons for O Level Pakistan Studies", "price": "$20",
    "includes": [
     {"i": "📘", "t": "Notes", "d": "Sir Alam's own notes for the syllabus."},
     {"i": "🎬", "t": "Recorded lessons", "d": "His lessons, recorded so you can watch them again."},
     {"i": "📝", "t": "Practice session recordings", "d": "Recordings of practice sessions working through exam questions."},
     {"i": "📅", "t": "Workshop day", "d": "A workshop day with the date announced one week before, so you have time to plan for it.", "free": true}
    ]}
  ]
 },
 "olevel/bus7115": {
  "teacher": {"name": "Sir Sheher Yar", "line": "Business Studies 7115 / 0450 · O Level and IGCSE", "photo": "assets/teachers/sir-sheher-yar.jpg", "whatsapp": "+92 321 4151857"},
  "free": [],
  "paid": [
   {"t": "Business Studies: complete notes", "d": "Sir Sheher Yar's notes for O Level and IGCSE Business Studies, all six sections in one book", "price": "$7", "file": "paid/classroom/bus7115/Sir-Sheher-Yar-Business-Studies-Notes.pdf",
    "includes": [
     {"i": "📘", "t": "Complete notes", "d": "Sir Sheher Yar's own notes, 71 pages, in the order of the syllabus."},
     {"i": "🧭", "t": "All six sections", "d": "Business activity, people in business, marketing, operations, finance and external influences."},
     {"i": "📊", "t": "Tables and examples", "d": "Comparison tables, formulas and everyday examples for each topic."}
    ]}
  ]
 }
};
