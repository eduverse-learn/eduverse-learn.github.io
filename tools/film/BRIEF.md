# Boss cutscene films: brief for one boss

You are making the **entrance** and **defeat** films for one boss on EduVerse, a study site for teenagers.
The owner saw the Ice Golem frames (`tools/film/glacius/`) and liked them. Match that quality or beat it.

## Read first
- `tools/film/glacius/film.py` (the scene: Blender as a Python module, Cycles on CPU) and `post.py`
  (glow, movie bars, captions, titles, a soundtrack synthesized with numpy, ffmpeg encode). Copy them into
  `tools/film/<key>/` and rewrite for your boss. Reuse the plumbing; replace the story, set, camera and sound.
- Your boss on the site, so the film shows **the same creature**: `boss-3d.js` (`BUILD.<key>` and the colour
  table above it), `assets/bosses/<key>.webp`, and its name, story and lines in `boss.js` (`BOSS`, `LINES`, `TAG`).

## Must
- **Unique.** Its own set and background (a real place, never an empty grid), palette, way of arriving, way of
  being beaten, camera moves, sound and music. Do not reuse the golem's "pieces fly in" or "shatter" ideas.
- Film-like: several shots with close-ups, a wide shot and a low angle; light that changes; particles; one quiet
  beat before the big moment; a title card at the end of the entrance and "BOSS DEFEATED" at the end.
- Entrance 9 to 11 s, defeat 7 to 9 s, 24 fps. Render 1024x428; finished frame 1280x720 with black bars,
  captions in the lower bar (the boss's first `intro` line, and its `fall` line).
- Original art made by your own code. No characters, designs, logos or brands from games, films or companies.
  Nothing gory or frightening beyond a friendly boss fight. English only, no country or time-zone names.

## Speed
`bpy` installs with `pip install bpy numpy pillow` in a venv (Python 3.13). Aim for **under 6 s per frame** on
4 cores (the golem took 9, which is too slow): 8 to 10 samples with denoising, adaptive threshold 0.08 to 0.1,
instance repeated meshes, few transmissive (glass) objects. If a texture changes between frames, turn
`use_persistent_data` off for those frames or Cycles keeps showing the old picture.
Test single frames from every shot and **look at them** before the full render. Render in the background and
let it skip frames that already exist, so it can restart.

## Voice
Another helper is putting each boss's voice at `tools/film/voices/<key>_intro1.wav` and `<key>_fall.wav` on branch
`claude/hopeful-edison-kthi92`. Fetch them when you mix the sound and place them under their captions, with the
music and effects ducked while the boss speaks. If they are not there 10 minutes before your deadline, mix without.

## Deliver
- `assets/cutscenes/<key>-in.mp4` (entrance) and `assets/cutscenes/<key>-out.mp4` (defeat): H.264 yuv420p, AAC,
  `+faststart`, CRF about 24, each under 4 MB.
- Your scripts in `tools/film/<key>/` (no frames, textures or wav files).
- Commit only those files and push to `claude/hopeful-edison-kthi92`. Other helpers push there too: if rejected,
  `git fetch origin claude/hopeful-edison-kthi92 && git merge --no-edit FETCH_HEAD`, then push again. Never force,
  no pull request, and change nothing else in the repository.
- **Your deadline is a hard one** (given in your task). A finished, slightly simpler film beats a perfect unfinished
  one: cut samples or length if you are behind. Then report: the two files, their length, and what you did not check.

## Phase films (added later the same day)
Two more short films per boss, shown in the middle of a fight when the boss gets stronger.
- `assets/cutscenes/<key>-p2.mp4` (phase 2, "Angry") and `<key>-p3.mp4` (phase 3, "Furious"). Both or neither count.
- **5 to 6 s each**, 24 fps, 1280x720, under 2.5 MB each. They interrupt a fight: start moving at once, no slow opening,
  no black fade-in longer than 0.2 s.
- Same set and creature as your entrance, but each phase must **look clearly different** from the entrance, from each
  other and from every other boss: the boss visibly transforms and the place changes with it. Follow your row below.
- One hard close-up beat (face filling the frame, or the body part that carries the power), camera shake, a shockwave
  or debris. No white or grey flash over the face. Title card at the end: `PHASE 2 · ANGRY` / `PHASE 3 · FURIOUS`.
- Caption and voice: `tools/film/voices/<key>_ph2.wav` / `_ph3.wav` with the text below (trim the silent tail).
- Scripts: `tools/film/<key>/phases.py` (import or copy from your film.py; do not change your finished films).

| key | phase 2 line, and what happens | phase 3 line, and what happens |
|---|---|---|
| glacius | "Cold… colder…" Whiteout: desks freeze row by row, every paper turns blank, armour of blank pages grows on him, ice spikes burst from the floor. | "Now… freeze completely." Absolute zero: the great clock cracks and stops, his chest core burns white-blue, both fists slam and a wall of ice rolls at the lens. |
| mole | "Wha… five more minutes…" Dream storm: it drifts off the bough asleep, pillows and dream bubbles orbit, clocks sag and melt. | "It's three in the morning. Sleep!" The moon turns amber-red, its eyes snap wide open, every alarm clock rings at once, a giant shadow rises behind. |
| entropy | "Scatter!" It spins into a tornado that rips pages off the city roofs, then bursts out of it. | "No page goes home tonight!" The eye of the storm: lightning charges its feathers, binders tear open, its wings double in size with page feathers. |
| hydra | "Another one!" A second scroll head unrolls from the tower and the two cross in front of the lens. | "Three heads. Three times the papers." A third head, the paper tower collapses into an avalanche, all three roar together. |
| chronos | "How DARE you start early!" He stands up from the throne for the first time, the hourglass flips, sticky notes form a spinning ring. | "Midnight! Your time is mine!" The hall turns alarm red, a giant clock drops behind him, his crown splits open and clock hands fan out like blades of light. |
| kraken | "Ink everywhere!" Ink floods the water until only its eyes glow, then red crosses light up around it. | "Drown in your own mistakes!" A whirlpool, the notebook's pages flip wildly, more arms rise holding red pens. |
| ghost | "Forgotten already?" The words fade off every book spine, he splits into three ghostly copies that circle the lens. | "I will erase… everything." He summons a giant eraser that rubs away shelves, floor and sky into blank paper, and stands alone in the white-edged dark. |
| dragon | "Ping! Ping! Ping!" The phone wings light up one by one, a ring of notification bubbles spins round it as a shield. | "Every screen… is mine!" It takes off, breathes a beam of screen light, the cave ceiling cracks and glowing phones rain down. |
| quadratica | "WHERE is your working?!" Glowing parabolas rise as a cage, a long cape of formula sheets unfurls. | "Zero marks! Zero!" The mirrors shatter into triangle shards, the floor becomes a coordinate grid that heaves, she rises into the air and slams her sceptre. |
| spider | "Error: learning detected." Copy, paste: rows of copies of the bot light up on the conveyors and turn their screens together. | "Overclocking. Copy. Copy. Copy." Red warning light, screens glitch, the factory's machine arms bolt onto it and it grows twice as big. |
| magmar | "Burn the midnight oil!" The book volcano erupts, burning highlighters and paper rain, its back plates catch fire. | "No sleep until it's ALL in!" The floor splits into rivers of glowing ink-lava, its head swells with a clock face burning behind, it charges the lens. |
| examiner | "Interesting approach…" Answer sheets lift off every desk, a giant red pen writes huge crosses in the air. | "Five minutes remaining." The hall clock's hands race, the desks float, the examiner grows to the height of the hall. |

Push both files and `phases.py` the same way as before, then report.
