"""Functional test of server-changes/user-tests.sql on a local PostgreSQL (with tests/pg-stubs.sql loaded).
Usage: python3 tests/user-tests-sql-test.py   (env: PGHOST PGPORT PGUSER, database evt)"""
import psycopg2, json, os, uuid
conn = psycopg2.connect(dbname='evt', host=os.environ.get('PGHOST','/tmp/pgt'), port=os.environ.get('PGPORT','5499'), user=os.environ.get('PGUSER','postgres'))
conn.autocommit = True
cur = conn.cursor()
passed = failed = 0
def ok(c, m, x=None):
    global passed, failed
    if c: passed += 1
    else: failed += 1
    print(('ok   ' if c else 'FAIL ') + m + ('' if c else '  -> ' + str(x)))
def as_user(u, admin=False):
    cur.execute("select set_config('test.uid', %s, false), set_config('test.admin', %s, false)", (u or '', 'true' if admin else 'false'))
def call(fn, *args):
    cur.execute("select public.%s(%s)" % (fn, ','.join(['%s'] * len(args))), [json.dumps(a) if isinstance(a, (dict, list)) else a for a in args])
    r = cur.fetchone()[0]
    return r
def err(fn, *args):
    try:
        call(fn, *args); return None
    except psycopg2.Error as e:
        return e.pgerror.split('\n')[0].replace('ERROR:  ', '')
cur.execute("truncate public.user_tests, public.user_test_log, public.account_bans, public.profiles cascade")
cur.execute("delete from auth.users")
U = {}
for n in ['ayesha', 'bilal', 'sara', 'omar', 'zain', 'owner']:
    cur.execute("insert into auth.users (email) values (%s) returning id", (n + '@example.com',)); U[n] = cur.fetchone()[0]
    cur.execute("insert into public.profiles (id, full_name) values (%s, %s)", (U[n], n.capitalize() + ' Khan'))
def mcq(n=3, **kw):
    d = {'kind': 'mcq', 'title': 'Photosynthesis quiz', 'subject': 'Biology', 'level': 'IGCSE', 'description': 'Ten quick ones', 'time_limit': 5, 'lang': 'English', 'visibility': 'private',
         'body': {'q': [{'q': 'Which gas do plants take in? #%d' % i, 'o': ['Oxygen', 'Carbon dioxide', 'Nitrogen', 'Helium'], 'c': 1, 'e': 'Plants use carbon dioxide.'} for i in range(n)]}}
    d.update(kw); return d
# --- create and read
as_user(U['ayesha'])
r = call('eduverse_test_save', mcq(3))
ok(r and r['id'] and len(r['token']) >= 22 and r['visibility'] == 'private', 'create mcq returns id and a long token', r)
tok, tid = r['token'], r['id']
ok(all(c in '0123456789abcdef' for c in tok), 'token is url-safe', tok)
g = call('eduverse_test_get', tok)
ok(g and g['title'] == 'Photosynthesis quiz' and g['mine'] and g['token'] == tok and len(g['body']['q']) == 3 and g['by'] == 'Ayesha', 'owner reads by token', g)
as_user(U['bilal'])
g = call('eduverse_test_get', tok); ok(g and not g['mine'] and g['token'] is None and g['by'] == 'Ayesha', 'someone with the link can open it, without seeing the token field', g)
ok(call('eduverse_test_get', tid) is None, 'a private item cannot be opened by its id', None)
ok(call('eduverse_test_get', 'x' * 30) is None and call('eduverse_test_get', 'not a key!') is None, 'bad keys give nothing')
# --- every kind
as_user(U['ayesha'])
w = call('eduverse_test_save', {'kind': 'written', 'title': 'Respiration questions', 'subject': 'Biology', 'level': 'O Level', 'time_limit': 20, 'body': {'q': [{'q': 'Define respiration.', 'a': 'The release of energy from glucose in living cells.', 'm': 2, 'k': ['energy', 'glucose', ' ']}]}})
gw = call('eduverse_test_get', w['token']); ok(gw['body']['q'][0]['m'] == 2 and gw['body']['q'][0]['k'] == ['energy', 'glucose'], 'written saved with marks and key points (blank key dropped)', gw['body'])
c = call('eduverse_test_save', {'kind': 'cards', 'title': 'Chemistry cards', 'subject': 'Chemistry', 'level': 'A Level', 'time_limit': 30, 'body': {'c': [{'q': 'Symbol for sodium', 'a': 'Na'}] * 4}})
gc = call('eduverse_test_get', c['token']); ok(len(gc['body']['c']) == 4 and gc['time_limit'] == 0, 'cards saved; time limit forced to none', gc)
sh = call('eduverse_test_save', {'kind': 'sheet', 'title': 'Forces sheet', 'subject': 'Physics', 'level': 'Other', 'body': {'s': [{'h': 'Speed', 't': 'speed = distance / time\nunits: m/s'}, {'h': '', 't': 'More text'}]}})
gs = call('eduverse_test_get', sh['token']); ok(len(gs['body']['s']) == 2 and '\n' in gs['body']['s'][0]['t'], 'sheet saved and keeps new lines', gs['body'])
# --- validation
bad = [
 ('too few mcq questions', mcq(2), '3 to 40'),
 ('too many mcq questions', mcq(41), '3 to 40'),
 ('title too short', mcq(3, title='ab'), 'title'),
 ('title blocked', mcq(3, title='You are stupid idiot'), 'Your title has something that is not allowed'),
 ('description blocked', mcq(3, description='email me at a@b.com'), 'Your description'),
 ('bad question text', None, 'Your question 2 has something that is not allowed on EduVerse'),
 ('link in option', None, 'Your question 1'),
 ('time limit', mcq(3, time_limit=500), '1 to 180'),
 ('written 21 questions', {'kind': 'written', 'title': 'Too many', 'body': {'q': [{'q': 'Q?', 'a': 'A'}] * 21}}, '1 to 20'),
 ('written marks 7', {'kind': 'written', 'title': 'Marks seven', 'body': {'q': [{'q': 'Q?', 'a': 'A', 'm': 7}]}}, 'from 1 to 6'),
 ('written no model answer', {'kind': 'written', 'title': 'No answer', 'body': {'q': [{'q': 'Q?', 'a': ''}]}}, 'model answer'),
 ('3 cards', {'kind': 'cards', 'title': 'Three cards', 'body': {'c': [{'q': 'a', 'a': 'b'}] * 3}}, '4 to 100'),
 ('101 cards', {'kind': 'cards', 'title': 'Many cards', 'body': {'c': [{'q': 'a', 'a': 'b'}] * 101}}, '4 to 100'),
 ('13 sheet sections', {'kind': 'sheet', 'title': 'Long sheet', 'body': {'s': [{'h': 'h', 't': 't'}] * 13}}, '1 to 12'),
 ('sheet over 8000 letters', {'kind': 'sheet', 'title': 'Huge sheet', 'body': {'s': [{'h': 'h', 't': ' '.join('alpha%s' % chr(97 + k % 26) * 1 for k in range(280))}] * 5}}, '8000'),
 ('unknown kind', {'kind': 'poll', 'title': 'Not a kind', 'body': {}}, 'Choose what you want to make'),
 ('mcq correct missing', mcq(3, body={'q': [{'q': 'Q1?', 'o': ['a', 'b', 'c', 'd']}] * 3}), 'one correct answer'),
 ('mcq three options', mcq(3, body={'q': [{'q': 'Q1?', 'o': ['a', 'b', 'c'], 'c': 0}] * 3}), 'exactly 4'),
]
b1 = mcq(3); b1['body']['q'][1]['q'] = 'Ali is stupid and fat'
b2 = mcq(3); b2['body']['q'][0]['o'][2] = 'visit www.free-answers.com'
bad[5] = (bad[5][0], b1, bad[5][2]); bad[6] = (bad[6][0], b2, bad[6][2])
for name, d, want in bad:
    e = err('eduverse_test_save', d)
    ok(e is not None and want in e, 'rejected: ' + name, e)
ok(err('eduverse_test_save', mcq(3, subject='Biology & Free Robux now')) is not None, 'subject is checked too')
# update path
upd = mcq(4, id=tid, title='Photosynthesis quiz v2', visibility='public')
r = call('eduverse_test_save', upd); ok(r['id'] == tid and r['token'] == tok and r['visibility'] == 'public', 'update keeps id and token, can go public', r)
as_user(U['bilal'])
ok(err('eduverse_test_save', mcq(3, id=tid)) is not None, "cannot change somebody else's item")
g = call('eduverse_test_get', tid); ok(g and g['title'].endswith('v2') and len(g['body']['q']) == 4, 'public item opens by id', g)
# --- visibility, new token, delete
as_user(U['ayesha'])
ok(call('eduverse_test_set_visibility', tid, 'private') == 'private', 'switch to private')
as_user(U['bilal']); ok(call('eduverse_test_get', tid) is None, 'private again: id no longer opens it')
as_user(U['ayesha']); ok(call('eduverse_test_set_visibility', tid, 'public') == 'public', 'back to public')
nt = call('eduverse_test_new_token', tid); ok(nt != tok and len(nt) >= 22, 'new link generated', nt)
as_user(U['bilal']); ok(call('eduverse_test_get', tok) is None and call('eduverse_test_get', nt) is not None, 'the old link stops working, the new one works')
ok(err('eduverse_test_new_token', tid) is not None and err('eduverse_test_set_visibility', tid, 'private') is not None, 'others cannot change link or visibility')
ok(call('eduverse_test_delete', tid) is False, 'others cannot delete')
# --- listing
as_user(U['ayesha'])
for i, (t, sub, lvl, kind) in enumerate([('Algebra drills', 'Mathematics', 'IGCSE', 'cards'), ('Newton laws', 'Physics', 'A Level', 'mcq'), ('Poetry terms', 'English', 'O Level', 'cards')]):
    body = {'c': [{'q': 'a%d' % k, 'a': 'b'} for k in range(4)]} if kind == 'cards' else mcq(3)['body']
    x = call('eduverse_test_save', {'kind': kind, 'title': t, 'subject': sub, 'level': lvl, 'visibility': 'public', 'body': body, 'description': 'Learn %s fast' % sub})
as_user(U['sara'])
L = call('eduverse_test_list_public'); ok(L['total'] == 4 and len(L['items']) == 4, 'library lists public items only (4)', L['total'])
ok(call('eduverse_test_list_public', 'algebra')['total'] == 1, 'search by title')
ok(call('eduverse_test_list_public', 'fast learn')['total'] == 0 and call('eduverse_test_list_public', 'learn')['total'] == 3, 'search looks in description')
ok(call('eduverse_test_list_public', '', 'Physics')['total'] == 1, 'filter by subject')
ok(call('eduverse_test_list_public', '', '', 'A Level')['total'] == 1, 'filter by level')
ok(call('eduverse_test_list_public', '', '', '', 'cards')['total'] == 2, 'filter by type')
ok(call('eduverse_test_list_public', '100%')['total'] == 0 and call('eduverse_test_list_public', '_')['total'] == 0, 'percent and underscore are not wildcards')
ok(call('eduverse_test_list_public', "x'; drop table public.user_tests; --")['total'] == 0, 'quote in search is harmless')
cur.execute("select count(*) from public.user_tests"); ok(cur.fetchone()[0] >= 4, 'table still there')
# pagination
as_user(U['omar'])
for i in range(23):
    if i % 10 == 0: cur.execute('delete from public.user_test_log')
    call('eduverse_test_save', {'kind': 'cards', 'title': 'Page test %02d' % i, 'subject': 'Other', 'visibility': 'public', 'body': {'c': [{'q': 'a%d' % k, 'a': 'b'} for k in range(4)]}})
as_user(U['sara'])
p1 = call('eduverse_test_list_public', '', '', '', '', 'new', 1); p2 = call('eduverse_test_list_public', '', '', '', '', 'new', 2)
ok(p1['total'] == 27 and len(p1['items']) == 20 and len(p2['items']) == 7 and p1['items'][0]['id'] != p2['items'][0]['id'], 'pagination: 27 items = 20 + 7', (p1['total'], len(p1['items']), len(p2['items'])))
ok(p1['items'][0]['title'] == 'Page test 22', 'newest first', p1['items'][0]['title'])
# plays and sort
tid2 = call('eduverse_test_list_public', 'Newton')['items'][0]['id']
ok(call('eduverse_test_play', tid2, 2, 3, 40) is True, 'a play counts')
ok(call('eduverse_test_play', tid2, 3, 3, 30) is False, 'second play the same day does not count')
as_user(U['bilal']); ok(call('eduverse_test_play', tid2, 1, 3, 30) is True, 'another student counts')
as_user(U['ayesha']); ok(call('eduverse_test_play', tid2, 3, 3, 30) is False, "the owner's own play is not counted")
cur.execute("update public.user_test_plays set day = day - 1"); as_user(U['sara']); ok(call('eduverse_test_play', tid2, 3, 3, 30) is True, 'next day it counts again')
top = call('eduverse_test_list_public', '', '', '', '', 'plays', 1)['items'][0]; ok(top['id'] == tid2 and top['plays'] == 3, 'sort by most played', top)
# --- reports
as_user(U['ayesha']); mine = call('eduverse_my_tests'); ok(len(mine) >= 7 and all('token' in m for m in mine) and mine[0]['n'] >= 1, 'my tests list with counts', len(mine))
as_user(U['sara'])
ok(err('eduverse_test_report', tid2, 'Banana', '') is not None, 'report needs a real reason')
ok(err('eduverse_test_report', tid2, 'Spam', 'buy cheap weed here') is not None, 'report note is checked too')
r1 = call('eduverse_test_report', tid2, 'Wrong or misleading', 'The answer to Q2 is wrong'); ok(r1['ok'] and not r1['hidden'], 'first report accepted')
r1b = call('eduverse_test_report', tid2, 'Spam', ''); ok(r1b['already'] and not r1b['hidden'], 'the same person cannot add a second report')
as_user(U['omar']); r2 = call('eduverse_test_report', tid2, 'Spam', ''); ok(not r2['hidden'], 'second reporter: still visible')
as_user(U['zain']); r3 = call('eduverse_test_report', tid2, 'Inappropriate', 'Not school work'); ok(r3['hidden'], 'third different reporter hides it')
as_user(U['bilal']); h = call('eduverse_test_get', tid2); ok(h == {'hidden': True, 'id': tid2}, 'others see only "hidden"', h)
ok(all(i['id'] != tid2 for i in call('eduverse_test_list_public')['items']), 'hidden item is gone from the library')
ok(call('eduverse_test_play', tid2, 1, 1, 1) is False, 'cannot play a hidden item')
as_user(U['ayesha']); h = call('eduverse_test_get', tid2); ok(h and h['status'] == 'hidden' and h['mine'], 'owner still sees it, marked hidden', h and h['status'])
ok(err('eduverse_test_report', tid2, 'Spam', '') is not None, 'owner cannot report own')
# --- owner review
as_user(U['bilal'], admin=False); ok('Owner only' in (err('eduverse_test_review_list') or ''), 'a normal student cannot open the review list')
ok('Owner only' in (err('eduverse_test_review_set', tid2, 'restore') or ''), 'a normal student cannot restore or delete')
as_user(U['owner'], admin=True); rv = call('eduverse_test_review_list'); ok(len(rv) == 1 and rv[0]['id'] == tid2 and rv[0]['reports'] == 3 and rv[0]['by'] == 'Ayesha' and len(rv[0]['reasons']) == 3 and rv[0]['body'] is not None, 'owner sees the reported item with reasons', rv and rv[0]['reports'])
ok(call('eduverse_test_review_set', tid2, 'restore') == 'restored', 'restore')
as_user(U['bilal']); ok(call('eduverse_test_get', tid2).get('title') == 'Newton laws', 'restored item is back for everyone')
as_user(U['owner'], admin=True); ok(call('eduverse_test_review_list') == [], 'after restore it leaves the review list (reports cleared)')
as_user(U['zain']); [call('eduverse_test_report', tid2, 'Spam', '') for _ in range(1)]
as_user(U['omar']); call('eduverse_test_report', tid2, 'Spam', ''); as_user(U['sara']); call('eduverse_test_report', tid2, 'Spam', '')
as_user(U['owner'], admin=True); ok(call('eduverse_test_review_set', tid2, 'delete') == 'deleted', 'owner can delete'); ok(call('eduverse_test_get', tid2) is None, 'and it is gone')
# --- rate limits and bans
as_user(U['zain'])
for i in range(15): call('eduverse_test_save', {'kind': 'cards', 'title': 'Rate test %d' % i, 'body': {'c': [{'q': 'a%d' % k, 'a': 'b'} for k in range(4)]}})
e = err('eduverse_test_save', {'kind': 'cards', 'title': 'Rate test 16', 'body': {'c': [{'q': 'a%d' % k, 'a': 'b'} for k in range(4)]}}); ok(e and '15 new ones today' in e, '16th creation in a day is refused', e)
cur.execute("select id from public.user_tests where owner_id=%s limit 1", (U['zain'],)); zid = cur.fetchone()[0]
for i in range(45): call('eduverse_test_save', {'id': str(zid), 'title': 'Edit number %d' % i, 'body': {'c': [{'q': 'a%d' % k, 'a': 'b'} for k in range(4)]}})
e = err('eduverse_test_save', {'id': str(zid), 'title': 'Edit number x', 'body': {'c': [{'q': 'a%d' % k, 'a': 'b'} for k in range(4)]}}); ok(e and '60 saves a day' in e, '61st save in a day is refused', e)
cur.execute("delete from public.user_test_log"); cur.execute("select count(*) from public.user_tests where owner_id=%s", (U['zain'],))
cur.execute("insert into public.user_tests (owner_id, kind, title, token, body) select %s, 'cards', 'Filler ' || g, 'fill' || g || repeat('x', 24), '{\"c\":[]}' from generate_series(1, 90) g", (U['zain'],))
e = err('eduverse_test_save', {'kind': 'cards', 'title': 'Over the cap', 'body': {'c': [{'q': 'a%d' % k, 'a': 'b'} for k in range(4)]}}); ok(e and '100 tests and sheets' in e, 'storage cap of 100 items', e)
cur.execute("delete from public.user_test_log"); as_user(U['sara'])
for i in range(10): 
    cur.execute("insert into public.user_tests (owner_id, kind, title, token, body, visibility) values (%s, 'cards', %s, %s, '{\"c\":[]}', 'public') returning id", (U['omar'], 'Rep %d' % i, 'rep%d' % i + 'y' * 24)); rid = cur.fetchone()[0]
    call('eduverse_test_report', str(rid), 'Spam', '')
cur.execute("insert into public.user_tests (owner_id, kind, title, token, body, visibility) values (%s, 'cards', 'Rep 11', %s, '{\"c\":[]}', 'public') returning id", (U['omar'], 'rep11' + 'y' * 24)); rid = cur.fetchone()[0]
e = err('eduverse_test_report', str(rid), 'Spam', ''); ok(e and '10 reports today' in e, '11th report in a day is refused', e)
cur.execute("insert into public.account_bans (user_id) values (%s)", (U['bilal'],))
as_user(U['bilal'])
ok('suspended' in (err('eduverse_test_save', mcq(3)) or ''), 'banned: cannot create')
ok('suspended' in (err('eduverse_test_report', tok, 'Spam', '') or ''), 'banned: cannot report')
ok('suspended' in (err('eduverse_test_play', nt, 1, 1, 1) or ''), 'banned: cannot play')
as_user(None)
ok('Sign in' in (err('eduverse_test_get', tok) or '') and 'Sign in' in (err('eduverse_my_tests') or '') and 'Sign in' in (err('eduverse_test_save', mcq(3)) or ''), 'signed out: refused')
# tables closed
cur.execute("select has_table_privilege('authenticated','public.user_tests','select'), has_table_privilege('anon','public.user_tests','select'), has_table_privilege('authenticated','public.user_test_reports','insert'), has_function_privilege('anon','public.eduverse_test_get(text)','execute'), has_function_privilege('authenticated','public.eduverse_test_get(text)','execute')")
r = cur.fetchone(); ok(r == (False, False, False, False, True), 'tables are closed; only signed-in users can call the functions', r)
cur.execute("select relrowsecurity from pg_class where relname in ('user_tests','user_test_reports','user_test_plays','user_test_log')"); ok(all(x[0] for x in cur.fetchall()), 'row level security is on for all four tables')
print('%d passed, %d failed' % (passed, failed))
raise SystemExit(1 if failed else 0)
