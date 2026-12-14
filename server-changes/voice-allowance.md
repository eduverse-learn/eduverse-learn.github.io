# Short voice answers: their own daily allowance

When a student asks "Hey Knovo, what is diffusion?" the website first looks for the answer in EduVerse's own
content (free, no AI). If it is not there, Knovo's AI gives a **short spoken answer** of one or two sentences.
These short answers no longer use credits. They have their own small daily allowance:

| Account | Short voice answers |
|---|---|
| Free | 15 a day |
| Any paid Knovo plan (or gifted Pro) | 200 a day |
| Owner / co-owner | not counted |

- The day starts with the first voice answer and the allowance is full again 24 hours later.
- When the allowance is used up, Knovo asks first: "Ask in chat? It uses 1 credit." Nothing is spent silently.
- "Full answer in chat" under a short answer is a normal chat message (1 credit), as before.
- Typed notes ("make notes on ..."), Live Lessons, images and normal chat are unchanged.
- If the AI fails, the voice answer is given back.

A short answer is cheap for you: only the spoken question is sent (no chat history, no pictures), and the
reply is limited to a sentence or two.

To change the numbers later, edit `VOICE_FREE_PER_DAY` and `VOICE_PAID_PER_DAY` near the top of the Knovo
function, and the two numbers `15` and `200` in the SQL, then repeat the two steps.

## The two steps (about 4 minutes)

Until both are done nothing changes for students: spoken questions keep asking before they use a credit.
Do them in this order.

### Step 1. Replace the Knovo function code

1. Open Supabase → **Edge Functions** → **Knovo** → **Code**.
2. Select all the old code and delete it.
3. Open `server-changes/Knovo-index.ts` in this repository, copy the whole file, paste it in.
4. Press **Deploy updates**.

### Step 2. Run the SQL

1. Open Supabase → **SQL Editor** → **New query**.
2. Open `server-changes/voice-allowance.sql` in this repository, copy the whole file, paste it in.
3. Press **Run**. It should say "Success. No rows returned".

### Check it

Sign in on the website as a normal student, turn on voice control, and ask a general question that is not in
the EduVerse notes, for example "Hey Knovo, why is the sky blue?". Knovo should answer in a sentence or two and
show "free voice answer · 14 of 15 left today". The credits number in Knovo chat should not change.

## What changed in the function

- A new mode, `voice`, next to `chat`, `lesson_qa`, `whiteboard` and `image`.
- `takeVoice()` counts the answer in two new columns of `user_limits` (`voice_count`, `voice_window_start`).
- The reply carries `usage.voice = { left, size, resetMs }` so the website can show what is left.
- When the allowance is used up the function answers `429 VOICE_LIMIT` and takes no credit.
