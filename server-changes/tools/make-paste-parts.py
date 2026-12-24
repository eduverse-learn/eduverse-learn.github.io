#!/usr/bin/env python3
# Builds server-changes/paste-in-order/: the same SQL as ALL-NEW-FEATURES.sql, cut into seven small files, because the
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
    ('1-squads-and-duels.sql', 'squads, squad challenges and 1v1 duels', [rd('squads-and-challenges.sql'), rd('duels.sql')]),
    ('2-tests-and-sheets.sql', 'My tests & sheets and the community library', [rd('user-tests.sql')]),
    ('3-classes.sql', 'teacher classes', [rd('classes.sql')]),
    ('4-ranked-duels-A.sql', 'ranked duels and friends, first half (run file 5 straight after this one)', ['\n'.join(ranked[:cut]) + '\n']),
    ('5-ranked-duels-B.sql', 'ranked duels and friends, second half', ['\n'.join(ranked[cut:])]),
    ('6-squads10-arena-hall.sql', 'squads of up to 10, the Arena weekly tournament and the Study hall', [rd('squads-10.sql'), rd('arena.sql'), rd('hall.sql')]),
    ('7-boss.sql', 'the Monthly Boss', [rd('boss.sql')]),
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
