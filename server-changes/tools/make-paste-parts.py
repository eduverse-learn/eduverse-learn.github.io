#!/usr/bin/env python3
# Builds server-changes/paste-in-order/: the same SQL as ALL-NEW-FEATURES.sql, cut into six files of about 1,000 lines or fewer, because the
# Supabase SQL Editor refuses a very large query. Run from anywhere:  python3 server-changes/tools/make-paste-parts.py
# Paste the files in the order of their numbers. Every file is safe to run again.
import os
SC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(SC, 'paste-in-order')
def rd(f): return open(os.path.join(SC, f), encoding='utf-8').read().rstrip('\n') + '\n'
ranked = rd('duels-ranked.sql').split('\n')
CUT = '-- The duel helpers of duels.sql, replaced by longer versions.'
i = [k for k, l in enumerate(ranked) if l.startswith(CUT)]
assert len(i) == 1 and ranked[i[0] - 1].startswith('-- ====')
cut = i[0] - 1
PARTS = [
    ('1-squads-duels-tests.sql', 'squads, squad challenges, 1v1 duels, My tests & sheets', [rd('squads-and-challenges.sql'), rd('duels.sql'), rd('user-tests.sql')]),
    ('2-classes-ranked-A.sql', 'teacher classes, then ranked duels and friends, first half (run file 3 straight after this one)', [rd('classes.sql'), '\n'.join(ranked[:cut]) + '\n']),
    ('3-ranked-B.sql', 'ranked duels and friends, second half', ['\n'.join(ranked[cut:])]),
    ('4-public-squads-arena.sql', 'squads of up to 15 and public squads, then the Arena weekly tournament', [rd('squads-public.sql'), rd('arena.sql')]),
    ('5-hall-boss.sql', 'the Study hall and the Monthly Boss', [rd('hall.sql'), rd('boss.sql')]),
    ('6-class-messages.sql', 'classes of any size and the class board', [rd('class-messages.sql')]),
]
os.makedirs(OUT, exist_ok=True)
for old in os.listdir(OUT):
    if old.endswith('.sql'): os.remove(os.path.join(OUT, old))
for n, (name, what, chunks) in enumerate(PARTS, 1):
    head = ('-- EduVerse server setup, file %d of %d: %s.\n'
            '-- Paste ALL of this into the Supabase SQL Editor and press Run. Wait for "Success", then paste the next file.\n'
            '-- Paste the files in the order of their numbers. Every file is safe to run again.\n'
            '-- (Made by server-changes/tools/make-paste-parts.py from the single files. Do not edit this copy.)\n\n') % (n, len(PARTS), what)
    body = head + '\n'.join(chunks)
    open(os.path.join(OUT, name), 'w', encoding='utf-8').write(body)
    print('%-28s %6d bytes' % (name, len(body.encode('utf-8'))))

# ---- the same SQL as ONE file (for psql or another tool that takes a large file)
BAR = '-- ' + '=' * 113
ONE = [('squads and squad challenges', 'squads-and-challenges.sql'), ('My tests & sheets and the community library', 'user-tests.sql'), ('teacher classes', 'classes.sql'),
       ('1v1 duels', 'duels.sql'), ('ranked duels with friends and ratings', 'duels-ranked.sql'), ('squads of up to 15 and public squads', 'squads-public.sql'),
       ('Arena, the weekly tournament', 'arena.sql'), ('the Monthly Boss', 'boss.sql'), ('the Study hall', 'hall.sql'), ('classes of any size and the class board', 'class-messages.sql')]
out = ('-- EduVerse: ALL new server features in ONE file (' + ', '.join(t for t, f in ONE) + ').\n'
       '-- The Supabase SQL Editor REFUSES this file as too large: paste the numbered files in server-changes/paste-in-order/ instead (same SQL).\n'
       '-- This single file is for psql or any tool that takes a large file. Safe to run again.\n'
       '-- (Made by server-changes/tools/make-paste-parts.py from the single files. Do not edit this copy.)\n')
for t, f in ONE:
    out += '\n' + BAR + '\n-- PART: ' + t + ' (' + f + ')\n' + BAR + '\n' + rd(f)
open(os.path.join(SC, 'ALL-NEW-FEATURES.sql'), 'w', encoding='utf-8').write(out)
print('ALL-NEW-FEATURES.sql %d bytes' % len(out.encode('utf-8')))
