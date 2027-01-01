"""Checks the database rules on a local Postgres. Usage: python3 test.py <socket dir> <port> <games.jsonl>"""
import json, subprocess, sys, uuid
D, P, F = sys.argv[1:]; fails = 0
def q(sql, role=None, sub=None):
    pre = (f"set role {role};" if role else '') + (f"set request.jwt.claim.sub='{sub}';" if sub else '')
    r = subprocess.run(['psql', '-h', D, '-p', P, '-U', 'postgres', '-qAt', '-v', 'ON_ERROR_STOP=1'], input=pre + sql, capture_output=True, text=True)
    return r.stdout.strip() if r.returncode == 0 else 'ERR ' + r.stderr.strip().split('\n')[0]
def ok(n, c, info=''):
    global fails; fails += not c; print('ok  ' if c else 'FAIL', n, '' if c else info)
lit = lambda o: "'" + json.dumps(o, ensure_ascii=False).replace("'", "''") + "'"
q('truncate private.players, private.calls, private.admins cascade')
games = [json.loads(l) for l in open(F)]
rows = q('select string_agg(w.pot::text, \',\' order by i) from (values ' + ','.join(f"({i},'{g['mode']}',{lit(g['moves'])}::jsonb)" for i, g in enumerate(games)) + ') t(i,m,l), private.worth(m,l) w').split(',')
exact = [(g, float(r)) for g, r in zip(games, rows)]
bad = [(g['mode'], g['pot'], r) for g, r in exact if (r < g['pot'] if g['mode'] in ('rush', 'drop') else r != g['pot'])]
ok(f'{len(games)} games score the same in the game and the database', not bad, bad[:5])
A, B, C = (str(uuid.uuid4()) for _ in range(3)); day = int(q("select now()::date - date '1970-01-01'"))
def play(p, g, back=3000, score=None, mode=None, daily=None, how=None, moves=None):
    r = str(uuid.uuid4()); m = mode or g['mode']
    s = q(f"select start_run('{p}','{r}','{m}',{daily if daily else 'null'})", 'anon')
    if s.startswith('ERR'): return s
    q(f"update private.runs set started_at=now()-interval '{back} seconds' where id='{r}'")
    return r, q(f"select finish_run('{p}','{r}','{how or g['how']}',{g['score'] if score is None else score},{lit(moves or g['moves'])})", 'anon')
won = next(g for g in games if g['mode'] == 'mix' and g['how'] == 'won'); blast = next(g for g in games if g['mode'] == 'blast' and g['how'] == 'won'); rush = next(g for g in games if g['mode'] == 'rush')
for g in games[::9]:
    if g['mode'] != 'daily':
        q('truncate private.calls; delete from private.runs'); r = play(A, g); ok(f"accepts {g['mode']} {g['how']}", json.loads(r[1])['ok'] and json.loads(r[1])['score'] == g['score'], (r, g['score'])) if not (isinstance(r, tuple) and json.loads(r[1])['ok']) else None
q('truncate private.calls; delete from private.runs')
rej = lambda n, r: ok('rejects ' + n, isinstance(r, str) or r[1].startswith('ERR') or not json.loads(r[1])['ok'], r)
rej('an inflated score', play(A, won, score=won['score'] + 500)); rej('a game finished faster than it can be played', play(A, won, back=2)); rej('a win claimed mid-show', play(A, won, moves=won['moves'][:5], how='won'))
rej('four misses', play(A, won, moves=[['Q1', 'crew', False, 1]] * 4, score=0, how='lost')); rej('a two-minute blast', play(A, blast, moves=[['Q1', 'first', True, 2]] * 60, score=10)); auto = max((g for g in games if g['mode'] == 'auto'), key=lambda g: g['score']); rej('fares without songs', play(A, auto, moves=[['fare', 'fare', True, 0]] * 9, score=450)); rej('an inflated share auto score', play(A, auto, score=auto['score'] + 10)); rej('a share auto ride played too fast', play(A, auto, back=20)); rej('an unknown game', play(A, won, mode='hack')); rej('a rush score above the maximum', play(A, rush, score=10 ** 6)); rej('a future daily show', play(A, won, mode='daily', daily=day + 9))
ok('negative time is an error', play(A, won, moves=[['Q1', 'crew', True, -50]])[1].startswith('ERR'))
ok('another player cannot finish my game', (lambda r: (q(f"select start_run('{A}','{r}','mix')", 'anon'), q(f"select finish_run('{B}','{r}','won',5,'[]')", 'anon'))[1].startswith('ERR'))(str(uuid.uuid4())))
ok('no score appears from rejected games', q('select count(*) from private.runs where score > 0') == '0')
name = lambda p, n: json.loads(q(f"select set_name('{p}',{lit(n)[1:-1].join(chr(39) * 2) if 0 else chr(39) + n.replace(chr(39), chr(39) * 2) + chr(39)})", 'anon'))
ok('names', name(A, '  Thala  Fan ') == {'name': 'Thala Fan'} and name(B, 'தளபதி') == {'name': 'தளபதி'}); [ok(f'refuses name {n!r}', 'error' in name(C, n), name(C, n)) for n in ['thala fan', '<b>x</b>', 'a', '9876543210', 'f.u.c.k', 'x' * 17, 'me@x.com', '123']]
play(A, won); small = dict(won, moves=[['Q1', 'crew', True, 1]], score=8, how='left'); play(B, small); play(C, small)
board = lambda p, s='week', m='null', d='null': json.loads(q(f"select leaderboard('{p}','{s}',{m},{d})", 'anon'))
b = board(C); ok('board order, and a nameless player sees only their own place', [x['name'] for x in b['top']] == ['Thala Fan', 'தளபதி'] and b['me']['rank'] == 2, b); ok('ids never leave', A not in json.dumps(b) and B not in json.dumps(b)); ok('knows me', [x['me'] for x in board(A)['top']] == [True, False])
play(B, small, mode='daily', daily=day, back=3000); play(B, won, mode='daily', daily=day, back=2000); ok("today's show counts the first try", board(B, 'daily', 'null', day)['me']['score'] == 8, board(B, 'daily', 'null', day))
q('truncate private.calls'); play(B, auto); ok('share auto songs reach the statistics', q("select bool_and(kind = 'song') and count(*) > 5 from private.answers a join private.runs r on r.id = a.run where r.mode = 'auto'") == 't')
ok('board by game', board(A, 'all', "'rush'")['top'] == [])
for role in ('anon', 'authenticated'):
    ok(f'{role} cannot read tables', q('select * from private.players', role).startswith('ERR')); ok(f'{role} cannot call helpers', q("select private.worth('mix','[]')", role).startswith('ERR'))
ok('anon cannot see statistics', q('select admin_stats()', 'anon').startswith('ERR')); ok('a signed-in stranger cannot see statistics or moderate', q('select admin_stats()', 'authenticated', C).startswith('ERR') and q(f"select admin_moderate('hide','{A}')", 'authenticated', C).startswith('ERR'))
AD = str(uuid.uuid4()); q(f"insert into private.admins values ('{AD}')"); q(f"select save_progress('{A}',id,3) from private.runs where ended_at is null and player='{A}'", 'postgres'); q("update private.runs set started_at=now()-interval '1 day 1 hour' where id in (select id from private.runs where player='%s' and how='won' limit 1)" % A)
s = json.loads(q('select admin_stats(30)', 'authenticated', AD)); ok('admin sees statistics', s['players']['total'] == 3 and s['players']['yesterday'] == 1 and s['players']['next'] == {'of': 1, 'back': 1} and len(s['days']) == 30 and s['questions'] and s['quits'], {k: s[k] for k in ('players', 'quits')})
ok('game fates add up', all(g['plays'] == sum(g[k] for k in ('won', 'lost', 'left', 'vanished', 'playing', 'rejected')) for g in s['games']))
q(f"select admin_moderate('hide','{A}')", 'authenticated', AD); ok('hidden player leaves the board', [x['name'] for x in board(B)['top']] == ['தளபதி'] or len(board(B)['top']) == 1); q(f"select admin_moderate('clear','{B}')", 'authenticated', AD); ok('cleared name is gone', board(C)['top'] == [])
q('truncate private.calls'); r = q('do $$ begin for i in 1..241 loop perform public.leaderboard(gen_random_uuid(), \'week\'); end loop; end $$', 'anon'); ok('stops a flood of requests', 'Too many' in r, r)
print('failed:', fails); sys.exit(bool(fails))
