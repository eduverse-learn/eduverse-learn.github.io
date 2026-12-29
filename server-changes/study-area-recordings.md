# Study area: notes from a recording

The Study area (`#study`) lets a student record a lesson or upload a recording, and Knovo writes tidy notes
from it. The website does the heavy work in the browser; the Knovo function only has to listen to one small
part at a time. **Two short steps in Supabase: the function, then a three-line SQL.**

**Every account gets one hour of recording free every day.** After that, each 5 minutes costs 3 credits.

Until the step is done the page shows "Coming very soon" on the recording card and nothing is sent.
Writing notes, "Knovo writes them", "tidy my text" and the experiments work straight away.

## The two steps (about 3 minutes)

### Step 1. Replace the Knovo function code

1. Open Supabase → **Edge Functions** → **Knovo** → **Code**.
2. Select all the old code and delete it.
3. Open `server-changes/Knovo-index.ts` in this repository, copy the whole file, paste it in.
4. Press **Deploy updates**.

### Step 2. Run the SQL (this switches the free hour on)

1. Open Supabase → **SQL Editor** → **New query**.
2. Open `server-changes/study-recordings-free.sql`, copy the whole file, paste it in.
3. Press **Run**. It should say "Success. No rows returned".

After step 1 alone, recordings work but every part costs credits. Step 2 adds the free hour.

### Check it

Sign in as a normal student, open **Study area**, press **Upload a recording** and choose any voice
recording of a minute or two. It should show its length, "free today" and "1 credit for the summary",
then, after **Write my notes**, the notes appear under "My notes". The credits number in Knovo chat goes
down by 1 (the summary); the recording itself came out of the free hour.

## What it costs

| What | Credits |
|---|---|
| The first hour of recording each day (12 parts of 5 minutes), every account | 0 |
| Every 5 minutes of recording after that (one "part") | 3 |
| Title, summary and five check-yourself questions at the end (optional) | 1 |
| A part with nothing to hear (silence) | 0 |
| A part refused by the safety filter | 0 |
| A part the AI failed on | 0 (given back) |
| "Let Knovo tidy my text" or "Knovo writes them" | 1 (an ordinary message) |

So a 1-hour lesson is free once a day (plus 1 credit if the student wants the summary). A second hour
on the same day is 12 parts = 36 credits. The free hour starts with the first free part and is full
again 24 hours later. The page tells the student what is free and what will cost credits before anything
is sent.

To change the numbers, edit these near the top of the Knovo function and deploy again; the website reads
them from the function:

- `AUDIO_FREE_PARTS_PER_DAY = 12` : free parts a day (12 = one hour, 24 = two hours, 0 = none).
- `AUDIO_FREE_WINDOW_MS` : how long until the free time is full again (24 hours). For "one hour a week"
  use `7 * 24 * 60 * 60 * 1000`.
- `AUDIO_CREDITS_PER_PART = 3` : credits for each 5 minutes after the free time.

What the free hour costs you: each free part is one AI call on about 5 minutes of sound. With the
Flash-Lite models that is small per student, but a student who uses the full hour every day is the
most expensive kind of free user, so watch the `audio` rows in the usage log after launch and lower
the number or lengthen the window if needed.

The owner and co-owners are not charged.

## How it works

1. The browser reads the file (MP3, M4A, WAV, OGG, WebM, MP4; up to 2 hours and 300 MB), mixes it to one
   channel at 16 kHz, makes a quiet recording louder and cuts it into parts of about 5 minutes. Each cut
   is moved to a quiet moment so a word is not split.
2. Each part is shrunk to a 32 kbps MP3 of about 1.2 MB (`vendor/lame.min.js`) and sent to the Knovo
   function with `mode: "audio"`, together with the notes language, the subject the student typed, and
   the headings already written.
3. The function turns the sound into text with Cloudflare, checks the text with the safety screen, and writes
   the notes from it with fixed rules (`AUDIO_RULES`): only what was said, tidy headings and points, exam
   tips marked, English by default, and for a language class the words of that language kept in their own
   script with their meaning.
4. The notes of each part are saved on the student's device at once. If credits run out or the student
   stops, what is written is kept and the page says which minute to start from next time.

The recording is not stored anywhere by EduVerse. It goes from the student's browser through the Knovo
function to Cloudflare (or OpenAI) to become text, and is gone when the answer comes back.

## Which AI model listens

Cloudflare's `@cf/openai/whisper-large-v3-turbo` turns the sound into text (about $0.0005 a minute; the
account's free daily allowance covers about 3.5 hours across all students). If it fails, `gpt-4o-mini-transcribe`
does it, then `whisper-1`. The notes are then written by the same models as chat. To use other spares, add a
secret named `OPENAI_TRANSCRIBE_MODELS` in Supabase → Edge Functions → Secrets.

## What changed in the function

- A new mode, `audio`, next to `chat`, `lesson_qa`, `whiteboard`, `image` and `voice`.
- `cleanAudio()` checks the sound (MP3 only, type and size) and works out the cost from its real length: each
  started 350 seconds is one part, so the website's longest last part (5 min 45 s) is one.
- A check the website makes first (`probe: true`) answers `{ audio: { ready: true, ... } }` and charges
  nothing; an older copy of the function cannot answer it, which is how the page knows to wait.
- `takeAudioFree()` counts the free time in two columns of `user_limits` (`audio_count`,
  `audio_window_start`); when a part fits in the free time it costs no credits.
- The reply carries `usage.audio = { cost, silent, freeUsed, free: { left, size, resetMs } }`.
