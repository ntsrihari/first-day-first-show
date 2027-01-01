// Plays the built game in a real browser. Serve the build, then: GAME=http://localhost:8131/ SHOTS=dir node e2e/play.cjs
// The database is played by this script: games read the pipeline's working files, and nothing reaches the real one. LIVE=1 reads the real approved content instead.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const URL = process.env.GAME, LIVE = !!process.env.LIVE, SHOTS = process.env.SHOTS;
const file = f => JSON.parse(fs.readFileSync(path.join(__dirname, '../..', f), 'utf8'));
let DATA; const kinds = { film: 'films.json', meme: 'trends.json', song: 'songs.json' };
const pack = () => ({ version: 5, films: file('films.json').filter(x => !x.flags.length), memes: file('trends.json').filter(x => !x.flags.length), songs: file('songs.json').filter(x => !x.flags.length) });
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch(); let failed = false;
  const check = (name, ok, info = '') => { if (!ok) failed = true; console.log(ok ? 'ok  ' : 'FAIL', name, info); };
  const open = async (at = '', ready = '#posters .poster', db = {}) => {
    const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: 'block' })).newPage();
    await p.route('**/*.supabase.co/**', async r => {
      const fn = r.request().url().split('/').pop().split('?')[0];
      if (fn === 'game_content' && !db.down) { if (LIVE) return r.continue(); return r.fulfill({ json: DATA = pack() }); }
      if (db[fn]) return r.fulfill({ json: db[fn](r.request().postDataJSON()) });
      return r.abort(); // test games must never reach the real leaderboard
    });
    const loaded = LIVE && !db.down ? p.waitForResponse(r => r.url().endsWith('/game_content') && r.request().method() === 'POST').then(async r => { DATA = await r.json(); }) : null;
    p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) p.errs.push(m.text()); });
    await p.goto(URL + at); await p.waitForSelector(ready); if (loaded && !at) await loaded; return p;
  };
  const shot = (p, n) => SHOTS && p.screenshot({ path: `${SHOTS}/n_${n}.png` });
  const poster = (p, n) => p.locator('#posters .poster', { hasText: n }).click();
  const T = {
    async home() {
      const p = await open(); await sleep(300); await shot(p, 'home');
      const names = await p.$$eval('#posters .poster strong', x => x.map(y => y.textContent));
      check('home', names.length >= 8 && await p.evaluate(() => innerWidth >= document.documentElement.scrollWidth), names.join(', '));
      check('players see no way to the censor board', !(await p.getByText('Censor').count()) && !(await p.locator('a[href*=admin], a[href*=stats]').count())); check('home errors', !p.errs.length, p.errs);
    },
    async rush() {
      const p = await open(); await poster(p, 'Meme Rush');
      const seen = {}, st = p.locator('#stage'), t0 = Date.now(); let cmd = '', k = 0, shots = 0;
      const SOLVE = {
        'Save the vada!': 'obj', 'Grab the topi!': 'obj', 'Hide the kondai!': 'drag', 'Tap only the bus!': 'bus', 'Wag the finger!': 'wag', 'Amukku! Dumukku!': 'now', 'Undo every button!': 'dot', 'Save Nesamani!': 'dodge', 'Show empty pockets!': 'pocket', 'Wake only on the alarm!': 'ring', 'Matha, Pitha, Mamitha!': 'order', 'Find the same blood!': 'same' };
      const down = s => p.evaluate(s => { const e = document.querySelector('#stage ' + s); if (!e) return; const r = e.getBoundingClientRect(); e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 })); }, s);
      while (Date.now() - t0 < 70000 && !(await p.locator('#end').count()) && !Object.keys(SOLVE).every(n => seen[n]?.includes('win'))) {
        const c = await p.textContent('#acmd').catch(() => ''); if (SOLVE[c] && c !== cmd) { cmd = c; }
        else if (cmd && !SOLVE[c]) { seen[cmd] ??= []; seen[cmd].push(/\+₹/.test(c) ? 'win' : 'lose'); cmd = ''; }
        if (!cmd || await p.locator('#stage .ready').count()) { await sleep(25); continue; }
        if (++k % 60 === 5 && shots++ < 3) await shot(p, 'rush' + shots);
        const box = await st.boundingBox().catch(() => null); if (!box) break;
        const how = SOLVE[cmd];
        if (how === 'obj' || how === 'dot' ) await down('.' + how); else if (how === 'bus') await p.evaluate(() => { const e = document.querySelector('#stage [aria-label=bus]'); if (e && parseFloat(e.style.left) > 0) e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); });
        else if (how === 'now') await down('.slab.now'); else if (how === 'ring') await down('.ring');
        else if (how === 'drag') { const h = await p.locator('#stage .obj').boundingBox().catch(() => null); if (h) { await p.mouse.move(h.x + h.width / 2, h.y + h.height / 2); await p.mouse.down(); await p.mouse.move(box.x + box.width / 2, box.y + box.height * 0.39, { steps: 4 }); await p.mouse.up(); } }
        else if (how === 'wag') await p.mouse.move(box.x + 60 + (k % 2) * 200, box.y + 200, { steps: 2 });
        // stand in the lane whose nearest hammer is furthest away, decided and tapped in the same instant
        else if (how === 'dodge') await p.evaluate(() => { const s = document.getElementById('stage'), r = s.getBoundingClientRect(), near = [0, 1, 2].map(l => Math.min(999, ...[...s.querySelectorAll('[data-lane="' + l + '"]')].map(n => parseFloat(n.style.top)).filter(y => y < 86).map(y => 90 - y))), l = near.indexOf(Math.max(...near)); s.dispatchEvent(new PointerEvent('pointerdown', { clientX: r.x + r.width * (l * 2 + 1) / 6, clientY: r.y + 9 })); });
        else if (how === 'pocket') { const q = await p.locator('#stage .pocket:not(.out)').first().boundingBox({ timeout: 300 }).catch(() => null); if (q) { await p.mouse.move(q.x + 10, q.y + 10); await p.mouse.down(); await p.mouse.move(q.x + 10, q.y + 75, { steps: 4 }); await p.mouse.up(); } }
        else if (how === 'order') await p.evaluate(() => ['Matha', 'Pitha', 'Mamitha'].forEach(w => [...document.querySelectorAll('#stage .slab')].find(e => e.textContent === w)?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))));
        else if (how === 'same') await p.evaluate(() => { const a = [...document.querySelectorAll('#stage .obj')], l = a.map(e => e.ariaLabel), m = l.find((x, i) => l.indexOf(x) !== i); a.filter(e => e.ariaLabel === m).forEach(e => e.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))); });
        await sleep(20);
      }
      const never = Object.keys(SOLVE).filter(n => !seen[n]?.includes('win')); check('meme rush: every game can be won', !never.length, JSON.stringify(seen) + (never.length ? ' not won: ' + never : '')); check('rush errors', !p.errs.length, p.errs);
    },
    async auto() {
      const p = await open(); if (!(await p.locator('#posters .poster', { hasText: 'Share Auto' }).count())) return console.log('skip share auto: no approved songs in this build');
      const al = DATA.songs; await poster(p, 'Share Auto'); const t0 = Date.now(); let s = 0, wrong = 0, most = 0, deep = 0;
      while (Date.now() - t0 < 30000 && !(await p.locator('#end').count())) {
        const r = await p.evaluate(({ al, miss }) => { if (document.querySelector('.tape.good, .tape.bad')) return null; const seats = [...document.querySelectorAll('.seat[data-fan]:not(.empty):not(.float):not(.jump)')], fans = seats.map(x => x.dataset.fan), t = [...document.querySelectorAll('.tape')], who = b => al.find(a => a.tr.some(x => x.t === b.querySelector('span').textContent))?.m; const good = t.find(b => fans.includes(who(b))), bad = t.find(b => !fans.includes(who(b))), b = miss ? bad : good; b?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return { n: seats.length, deep: document.querySelectorAll('.seat.deep').length, over: !document.querySelector('.shake, #shout.go') && document.documentElement.scrollWidth > innerWidth }; }, { al, miss: wrong === 0 && Date.now() - t0 > 9000 });
        if (r) { most = Math.max(most, r.n); deep += r.deep; if (r.over) check('share auto fits the phone', false); if (!wrong && Date.now() - t0 > 9000) { wrong = 1; await sleep(250); await shot(p, 'autowrong'); } }
        if (s < 3 && Date.now() - t0 > [700, 5000, 20000][s]) { s++; await shot(p, 'auto' + s); } await sleep(120);
      }
      check('share auto fills up and asks deep requests', most === 3 && deep > 0, `${most} seated, ${await p.textContent('#arcade .hud').catch(() => '')}`);
      await p.waitForSelector('#end', { timeout: 65000 }); await shot(p, 'autoend'); check('share auto ends when passengers leave', /vibed/.test(await p.textContent('#etitle')), await p.textContent('#end')); check('share auto errors', !p.errs.length, p.errs);
    },
    async idle() { const p = await open(); await poster(p, 'Meme Rush'); await p.waitForSelector('#end', { timeout: 60000 }); check('rush ends when idle', true, await p.textContent('#etitle')); },
    async drop() {
      const p = await open(); if (!(await p.locator('#posters .poster', { hasText: 'Dialogue Drop' }).count())) return console.log('skip dialogue drop: no approved lines in this build');
      const lines = DATA.memes.filter(c => c.say);
      await poster(p, 'Dialogue Drop'); const t0 = Date.now(); let s = 0;
      while (Date.now() - t0 < 30000) {
        await p.evaluate(lines => { const plain = w => w.toLowerCase().replace(/[^a-z]/g, ''), sl = [...document.querySelectorAll('.line span')], k = sl.findIndex(s => !s.classList.contains('in')), c = lines.find(c => c.use === document.getElementById('acmd').textContent); if (!c || k < 0) return; [...document.querySelectorAll('.word')].find(b => plain(b.textContent) === plain(c.say[k]))?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); }, lines);
        if (!s && Date.now() - t0 > 2600) { s = 1; await shot(p, 'drop'); } await sleep(100);
      }
      await p.click('[data-leave]'); await p.click('#bleave'); await p.waitForSelector('#end'); await p.click('#bhome'); await p.click('#bvault'); await shot(p, 'vault');
      const v = await p.textContent('#vcount'); check('dialogue drop fills the vault', parseInt(v) >= 5, v); check('drop errors', !p.errs.length, p.errs);
    },
    async tower() {
      const p = await open(); await poster(p, 'Cut-out Tower');
      for (let i = 0; i < 60 && await p.locator('#stage').count(); i++) { await sleep(260 + Math.random() * 700); await p.locator('#stage').dispatchEvent('pointerdown', {}, { timeout: 500 }).catch(() => {}); if (i === 3) await shot(p, 'tower'); }
      await p.waitForSelector('#end', { timeout: 8000 }); await sleep(600); await shot(p, 'end'); check('tower ends', /high/.test(await p.textContent('#etitle')), await p.textContent('#etitle')); check('tower errors', !p.errs.length, p.errs);
    },
    async quiz() {
      const p = await open(); await p.click('#bdaily'); let n = 0;
      await sleep(700); await shot(p, 'quiz');
      while (!(await p.locator('#interval, #end').count()) && n < 12) { await p.keyboard.press(String(1 + n++ % 4)); await sleep(300); if (n === 1) await shot(p, 'answer'); await p.waitForFunction(() => !document.getElementById('play') || !document.querySelector('.ticket:disabled'), null, { timeout: 5000 }); }
      const mid = await p.locator('#interval').count(); if (mid) { await sleep(600); await shot(p, 'interval'); await p.click('#bbank'); }
      await p.waitForSelector('#end'); await p.click('#bhome'); check('daily plays through and locks', /matinee/.test(await p.textContent('#bdaily')), `${n} answers${mid ? ', reached the interval' : ', lost'}`); check('quiz errors', !p.errs.length, p.errs);
    },
    async blast() { const p = await open(); await poster(p, '60-second blast'); await p.waitForSelector('#end', { timeout: 70000 }); check('blast ends by itself', /hits/.test(await p.textContent('#etitle'))); },
    async leave() {
      const p = await open(); await poster(p, 'Kadhai sollu'); await sleep(500); await p.goBack(); await sleep(300);
      check('back button asks first', await p.evaluate(() => document.getElementById('quit').open && !!document.getElementById('play'))); await shot(p, 'quit');
      await sleep(25000); check('clock stops while asking', await p.locator('.ticket:disabled').count() === 0);
      await p.click('#bstay'); await sleep(200); check('stay goes on', await p.evaluate(() => !document.getElementById('quit').open)); await p.click('[data-leave]'); await p.keyboard.press('Escape'); check('escape stays', !!(await p.locator('#play').count()));
      await p.click('[data-leave]'); await p.click('#bleave'); check('leave goes home', !!(await p.locator('#home').count())); await p.click('#bwall'); await p.goBack(); await sleep(200); check('back from the wall', !!(await p.locator('#home').count())); check('leave errors', !p.errs.length, p.errs);
    },
    async offline() {
      const db = {}, p = await open('', undefined, db); db.down = true; await p.reload(); await p.waitForSelector('#posters .poster'); check('plays on when the database is down', true);
      const q = await open('', '#app .screen', { down: true }); await q.getByText('Try again').waitFor(); check('says so when nothing could load', true);
    },
    async admin() {
      const items = Object.entries(kinds).flatMap(([kind, f]) => file(f).map((data, i) => ({ id: data.id, kind, data, flags: data.flags, status: kind === 'film' && i < 50 && !data.flags.length ? 'approved' : 'waiting', clues: null }))), calls = []; let down = false, admin = true;
      const db = { 'token': () => ({ access_token: 'x', refresh_token: 'y', expires_in: 3600 }), am_admin: () => admin, admin_content: () => items, admin_stats: () => ({ players: { total: 0 }, days: [], games: [], questions: [], quits: [], quizRuns: 0, latest: [] }), admin_review: a => { if (down) throw new Error('down'); calls.push(a); return a.p_ids.length; } };
      const p = await open('admin/', '#email', db); check('asks for a sign-in, shows nothing else', !(await p.locator('#censor').count())); await p.fill('#email', 'a@b.c'); await p.fill('#password', 'x'); await p.click('.go'); await p.waitForSelector('#censor'); await shot(p, 'admin');
      const tab = n => p.locator('.tabs button', { hasText: n }).click(), saved = () => p.waitForFunction(() => /Saved/.test(document.getElementById('bstatus').textContent));
      await tab('Memes'); await sleep(100); await shot(p, 'adminmeme'); await p.click('#ball'); await saved(); check('approve all memes, flagged ones left out', calls[0].p_ids.length > 20 && !calls[0].p_ids.includes('T-rohini') && calls[0].p_status === 'approved', calls[0].p_ids.length);
      await p.getByText('Undo').click(); await p.waitForFunction(() => /waiting again/.test(document.getElementById('bstatus').textContent)); check('undo puts them back', calls[1].p_status === 'waiting' && calls[1].p_ids.length === calls[0].p_ids.length);
      await tab('Films'); await p.locator('.cert textarea').first().fill('My own clue'); await p.click('.yes'); await saved(); check('an edited clue is sent', calls[2].p_clues?.[0] === 'My own clue' && calls[2].p_ids.length === 1);
      await tab('Songs'); await sleep(100); await shot(p, 'adminsong'); await p.keyboard.press('r'); await p.waitForFunction(() => /out of the game/.test(document.getElementById('bstatus').textContent)); check('reject works', calls[3].p_status === 'rejected');
      await tab('Needs a look'); const before = calls.length; await p.click('#ball'); await sleep(100); check('approving everything with warnings asks first', calls.length === before && /Yes, approve all/.test(await p.textContent('#ball'))); await shot(p, 'adminsure'); await p.click('#ball'); await p.waitForFunction(() => /All \d+ are in the game/.test(document.getElementById('bstatus').textContent)); check('then approves them', calls[before].p_ids.length === items.filter(x => x.flags.length).length && calls[before].p_status === 'approved', calls[before].p_ids.length);
      await tab('Approved'); await p.fill('#find', items[3].data.t.slice(0, 5)); await sleep(100); check('approved items can be found and rejected', !!(await p.locator('.cert .no').count())); await shot(p, 'adminfind');
      await p.getByRole('button', { name: 'Statistics' }).click(); check('statistics are on the same page', /No games recorded/.test(await p.textContent('main')));
      check('admin fits the phone', await p.evaluate(() => innerWidth >= document.documentElement.scrollWidth)); check('admin errors', !p.errs.length, p.errs);
      admin = false; await p.reload(); await p.getByText('not an admin').waitFor(); check('another account sees no queue', !(await p.locator('#censor').count()));
    },
  };
  await Promise.all(Object.entries(T).filter(([k]) => !process.env.ONLY || process.env.ONLY.split(',').includes(k)).map(([k, f]) => f().catch(e => check(k, false, e.message.slice(0, 300))))); await b.close(); process.exit(failed ? 1 : 0);
})();
