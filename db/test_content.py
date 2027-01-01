"""Checks the content rules on a local Postgres with schema.sql and 3-content.sql loaded. Usage: python3 test_content.py <socket dir> <port>"""
import hashlib, json, subprocess, sys, uuid
D, P = sys.argv[1:]; fails = 0
def q(sql, role=None, sub=None):
    pre = (f"set role {role};" if role else '') + (f"set request.jwt.claim.sub='{sub}';" if sub else '')
    r = subprocess.run(['psql', '-h', D, '-p', P, '-U', 'postgres', '-qAt', '-v', 'ON_ERROR_STOP=1'], input=pre + sql, capture_output=True, text=True)
    return r.stdout.strip() if r.returncode == 0 else 'ERR ' + r.stderr.strip().split('\n')[0]
def ok(n, c, info=''):
    global fails; fails += not c; print('ok  ' if c else 'FAIL', n, '' if c else info)
lit = lambda o: "'" + json.dumps(o, ensure_ascii=False).replace("'", "''") + "'"
q('truncate private.content, private.notes, private.ingest_keys, private.calls, private.admins')
AD, X = str(uuid.uuid4()), str(uuid.uuid4()); q(f"insert into private.admins values ('{AD}')")
key = 'k' * 64; q(f"insert into private.ingest_keys values ('{hashlib.sha256(key.encode()).hexdigest()}', now() + interval '1 hour')")
film = lambda i, **k: {'id': i, 'kind': 'film', 'data': {'t': "Film's " + i, 'clues': ['a', 'b']}, 'sort': k.get('sort', 0), 'flags': k.get('flags', [])}
meme = lambda i, until, text='x': {'id': i, 'kind': 'meme', 'data': {'ask': text, 'until': until}}
send = lambda items, k=key, notes={}: q(f"select ingest_content('{k}', {lit(items)}, {lit(notes)})", 'anon')
game = lambda v=0: json.loads(q(f'select game_content({v})', 'anon'))
ok('a wrong key is refused', send([film('Q1')], 'nope').startswith('ERR') and q("select export_content('nope')", 'anon').startswith('ERR') and q('select export_content(null)', 'anon').startswith('ERR'))
ok('new items are added', json.loads(send([film('Q1', sort=2), film('Q2', sort=1), meme('T-a', '2099-01-01'), meme('T-old', '2020-01-01')], notes={'tried': {'Q9': 'noplot'}})) == {'added': 4, 'updated': 0})
g = game(); ok('players get nothing until it is approved', g['films'] == [] and g['memes'] == [], g)
rev = lambda ids, s, clues='null', role='authenticated', sub=AD: q(f"select admin_review(array[{','.join(chr(39) + i + chr(39) for i in ids)}], '{s}', {clues})", role, sub)
ok('strangers and players cannot approve or see the queue', rev(['Q1'], 'approved', sub=X).startswith('ERR') and rev(['Q1'], 'approved', role='anon', sub=None).startswith('ERR') and q('select admin_content()', 'authenticated', X).startswith('ERR') and q('select admin_content()', 'anon').startswith('ERR'))
ok('the owner approves', rev(['Q1', 'Q2', 'T-a', 'T-old'], 'approved') == '4'); n = game(); ok('approved items arrive in order, expired memes do not', [f['id'] for f in n['films']] == ['Q2', 'Q1'] and [m['id'] for m in n['memes']] == ['T-a'] and n['version'] > g['version'] and n['films'][0]['on'] > 20000, n)
ok('nothing is sent twice', game(n['version']) == {'version': n['version']})
ok('an edited clue reaches players', rev(['Q1'], 'approved', "'[\"mine\"]'") == '1' and game()['films'][1]['clues'] == ['mine']); ok('bad clues are refused', rev(['Q1', 'Q2'], 'approved', "'[\"x\"]'").startswith('ERR') and rev(['Q1'], 'maybe').startswith('ERR'))
ok('a rejection takes it out', rev(['Q2'], 'rejected') == '1' and [f['id'] for f in game()['films']] == ['Q1'])
changed = film('Q1'); changed['data']['t'] = 'Changed'; send([changed, film('Q2'), meme('T-a', '2098-01-01', 'changed')]); g = game()
ok('the weekly pull cannot reword approved items, or bring back rejected ones', g['films'][0]['t'] == "Film's Q1" and len(g['films']) == 1 and g['memes'][0]['ask'] == 'x', g); ok('it can move an end date', g['memes'][0]['until'] == '2098-01-01')
ok('it cannot approve', json.loads(send([dict(film('Q5'), status='approved')]))['added'] == 1 and len(game()['films']) == 1)
e = json.loads(q(f"select export_content('{key}')", 'anon')); ok('export has everything, and the notes', len(e['items']) == 5 and e['notes'] == {'tried': {'Q9': 'noplot'}}, e)
q("update private.ingest_keys set until = now() - interval '1 second'"); ok('an expired key stops working', send([film('Q7')]).startswith('ERR'))
ok('bad ids are refused', True if q("insert into private.content (id, kind, data) values ('<b>', 'film', '{}')").startswith('ERR') else False)
for r in ('anon', 'authenticated'): ok(f'{r} cannot read the tables', all(q(f'select * from private.{t}', r).startswith('ERR') for t in ('content', 'notes', 'ingest_keys')))
print('failed:', fails); sys.exit(bool(fails))
