# Practice-paper file format

One JSON file per paper x topic. Build with `node render.js build file.json --out folder`.
Never commit the JSON or the PDFs to this public repository (paid content, private papers store only).

```
{
 "code":"9609","subject":"Business","paper":1,"tid":"T01","topic":"Business and its environment","level":"AS","syl":"1.1–1.5",
 "sections":[{
   "title":"Section A · Short-answer questions", "note":"optional instruction",
   "questions":[{
     "id":"A1", "syl":"1.5.1", "theme":"Stakeholders",
     "stimulus": null | {"title":"Source","text":["para",...],"table":{"head":[...],"rows":[[...]],"caption":"..."},"svg":"<svg…>","after":["para"]},
     "parts":[{
       "l":"(a)", "cmd":"Define", "q":"the term ‘stakeholder’.", "marks":2, "evaluate":false,
       "ms":{
         "points":["marking point", ...],          // <= 6 marks: 1 mark per point; optional "max":"any 3 of"
         "calc":{"working":["step",...],"answer":"$42 000"},
         "ind":{"k":[],"app":[],"an":[],"ev":[]},   // levelled parts (6+ marks): indicative content
         "note":"accept / reject / guidance", "model":"model answer (required for 6+ marks)", "tip":"common mistake"
       }}]
   }]
 }]
}
```
Text fields allow **bold**, __italic__ and \n line breaks only. Marks are whole numbers. `evaluate:true` gives a four-level
table (with a justified judgement at the top); otherwise a three-level table.

Optional header fields for other subjects: `"board"` (default "Cambridge International AS & A Level"), `"sylYears"` (default "2026–2028"),
`"levelLabel"` (e.g. "O Level"), `"paperName"` (e.g. "Pakistan History and Culture"), `"minsPerMark"`, `"merged"` (whole-paper files: repeated question ids allowed), `"customLevels": true` (hide the generic level descriptors and point to the subject-specific ones in `ms.note`; use for English, literature, media, global perspectives), `"showAO"`. `level` is optional.
`paper` may be a string (e.g. "1 and 2") and `tid` is the file's topic code (T01…).
