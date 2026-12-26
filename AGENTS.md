# Rules for the AI helpers working on EduVerse

Two AI helpers work on this site for its owner. Read this before every task. `HANDOFF.md` says what each file does.

## Before every task
1. `git fetch origin`, then merge the latest `origin/main` into your own branch. Never start from an old copy.
2. Look at what the other helper changed since your last task (`git log origin/main`, and the other branch).
   Open the changed parts and check they work. If something is broken, fix it or tell the owner plainly.

## When you change something
3. Replaced it? **Delete the old one in the same change**: old code, files, pictures, text and styles. Search for
   every place that used it. No "old" or "v2" copies. Never bring back something that was deleted.
4. "Old data" means old site files and code. **Never delete students' saved progress or database rows** unless the
   owner asks for exactly that.
5. Raise the `CACHE` number in `sw.js`, so every visitor gets the new files.
6. Changed how a boss looks? Run `node tools/make-boss-stills.js` to retake its picture.
7. Check it on a phone size and a computer size before pushing, and say what you could not check.

## Always
- Branches: Claude uses `claude/hopeful-edison-kthi92`, Kimi uses `update`. The owner merges. Never push to `main`.
- Do not overwrite the other helper's work to solve a merge conflict: keep both, or ask the owner.
- No passwords, keys or personal details in this repository. It is public.
