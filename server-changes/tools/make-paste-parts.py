#!/usr/bin/env python3
# Builds server-changes/paste-in-order/: the same SQL as ALL-NEW-FEATURES.sql, cut into four files of about 1,000 lines, because the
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
    ('3-ranked-B-squads10-arena.sql', 'ranked duels and friends, second half, then squads of up to 10 and the Arena weekly tournament', ['\n'.join(ranked[cut:]), rd('squads-10.sql'), rd('arena.sql')]),
    ('4-hall-boss.sql', 'the Study hall and the Monthly Boss', [rd('hall.sql'), rd('boss.sql')]),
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
