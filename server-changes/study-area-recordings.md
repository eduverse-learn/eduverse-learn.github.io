# Study area: notes from a recording

The Study area (`#study`) lets a student record a lesson or upload a recording, and Knovo writes tidy notes
from it. The website does the heavy work in the browser; the Knovo function only has to listen to one small
part at a time. **One step in Supabase switches it on. There is no SQL this time.**

Until the step is done the page shows "Coming very soon" on the recording card and nothing is sent.
Writing notes, "Knovo writes them", "tidy my text" and the experiments work straight away.

## The one step (about 2 minutes)

1. Open Supabase → **Edge Functions** → **Knovo** → **Code**.
2. Select all the old code and delete it.
3. Open `server-changes/Knovo-index.ts` in this repository, copy the whole file, paste it in.
4. Press **Deploy updates**.

### Check it

Sign in as a normal student, open **Study area**, press **Upload a recording** and choose any voice
recording of a minute or two. It should show its length and "about 4 credits", then, after
**Write my notes**, the notes appear under "My notes". The credits number in Knovo chat goes down by 4
(3 for the part, 1 for the summary).

## What it costs

| What | Credits |
|---|---|
| Every 5 minutes of recording (one "part") | 3 |
| Title, summary and five check-yourself questions at the end (optional) | 1 |
| A part with nothing to hear (silence) | 0 |
| A part the AI failed on | 0 (given back) |
| "Let Knovo tidy my text" or "Knovo writes them" | 1 (an ordinary message) |

So a 1-hour lesson is 12 parts = 37 credits. A free account (20 credits every 5 hours) can do about
30 minutes at a time; the page tells the student before anything is sent and offers the first parts only.
To change the price, edit `AUDIO_CREDITS_PER_PART` near the top of the Knovo function and deploy again;
the website reads the number from the function.

The owner and co-owners are not charged.

## How it works

1. The browser reads the file (MP3, M4A, WAV, OGG, WebM, MP4; up to 2 hours and 300 MB), mixes it to one
   channel at 16 kHz, makes a quiet recording louder and cuts it into parts of about 5 minutes. Each cut
   is moved to a quiet moment so a word is not split.
2. Each part is shrunk to a 32 kbps MP3 of about 1.2 MB (`vendor/lame.min.js`) and sent to the Knovo
   function with `mode: "audio"`, together with the notes language, the subject the student typed, and
   the headings already written.
3. The function passes the sound to Gemini with fixed rules (`AUDIO_RULES`): only what was said, tidy
   headings and points, exam tips marked, English by default, and for a language class the words of that
   language kept in their own script with their meaning.
4. The notes of each part are saved on the student's device at once. If credits run out or the student
   stops, what is written is kept and the page says which minute to start from next time.

The recording is not stored anywhere by EduVerse. It goes from the student's browser through the Knovo
function to Google's Gemini and is gone when the answer comes back.

## Which AI model listens

Recordings use the same model list as chat (`DEFAULT_MODELS`, the Flash-Lite models first, which are the
cheapest). If the notes from real lessons are not good enough, a stronger model can be used for
recordings only, without touching chat: add a secret named `GEMINI_AUDIO_MODELS` in Supabase →
Edge Functions → Secrets, for example `gemini-3.8-flash,gemini-3.5-flash-lite`. It costs more per part.
Cloudflare's backup model is not used for recordings because it cannot listen.

## What changed in the function

- A new mode, `audio`, next to `chat`, `lesson_qa`, `whiteboard`, `image` and `voice`.
- `cleanAudio()` checks the sound (type, size) and works out the cost from its size.
- A check the website makes first (`probe: true`) answers `{ audio: { ready: true, ... } }` and charges
  nothing; an older copy of the function cannot answer it, which is how the page knows to wait.
- The reply carries `usage.audio = { cost, silent }`.
