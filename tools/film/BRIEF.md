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
