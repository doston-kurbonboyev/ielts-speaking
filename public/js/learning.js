/* Vocabulary lab, reading room and profile. Progress lives in the synced 'learning' store. */
(function () {
  const { esc } = Session;
  const app = () => document.getElementById('app');
  const $ = id => document.getElementById(id);
  const getP = async () => {
    const p = (await Store.get('learning', 'profile')) || { id: 'profile' };
    p.learned = p.learned || []; p.saved = p.saved || []; p.goal = p.goal || 5; p.myWords = p.myWords || []; p.notes = p.notes || []; p.reading = p.reading || []; p.highlights = p.highlights || {};
    return p;
  };
  const saveP = p => Store.put('learning', { ...p, id: 'profile', updated: Date.now() });
  const key = v => v.topic + '|' + v.term;
  const PART_NAMES = { 1: 'Part 1', 2: 'Part 2', 3: 'Part 3', 4: 'Free speech' };
  const ph = (cls, t, x, art) => `<section class="ph ${cls}"><div><h1>${t}</h1><p>${x}</p></div>${art || ''}</section>`;
  const toggle = (arr, k) => arr.includes(k) ? arr.filter(x => x !== k) : arr.concat(k);
  const dayN = () => Math.floor(Date.now() / 864e5);

  /* ---------- Vocabulary lab ---------- */
  async function vocabPage(preset) {
    const p = await getP();
    const topics = [...new Set(VOCAB.map(v => v.topic))], wod = VOCAB[dayN() % VOCAB.length];
    let tab = 'words';
    const learnedN = () => VOCAB.filter(v => p.learned.includes(key(v))).length;
    app().innerHTML = `${ph('c3', 'Vocabulary lab', `${VOCAB.length} phrases with meanings and examples, and ${GRAMMAR.length} grammar structures for speaking.`, Art.card('word', ['#7957ff', '#48ddf5']))}
      <div class="wod"><div><small>WORD OF THE DAY</small><h2>${esc(wod.term)}</h2><p style="margin:0">${esc(wod.meaning)}</p><p class="soft" style="margin:.4em 0 0">“${esc(wod.example)}”</p></div>${Art.book('#ffc08a', '#ff6b4a')}</div>
      <div class="row tabs" role="tablist"><button class="small" data-t="words">Words and phrases</button><button class="small ghost" data-t="flash">Flashcards</button><button class="small ghost" data-t="grammar">Grammar for speaking</button><button class="small ghost" data-t="bank">My word bank</button></div>
      <div id="vbody"></div>`;
    const body = $('vbody');
    const bar = () => `<div class="meter"><i style="width:${learnedN() / VOCAB.length * 100}%"></i></div><p class="soft">${learnedN()} of ${VOCAB.length} learned, ${p.saved.length} starred</p>`;
    const cardHTML = v => { const k = key(v), on = p.learned.includes(k), st = p.saved.includes(k);
      return `<article class="vcard ${on ? 'done' : ''}"><small>${esc(v.topic)}</small><h3>${esc(v.term)}</h3><p>${esc(v.meaning)}</p><p class="soft">“${esc(v.example)}”</p>
      <div class="row"><button class="small ${on ? '' : 'ghost'}" data-l="${esc(k)}">${on ? 'Learned ✓' : 'Mark as learned'}</button><button class="small ghost" data-s="${esc(k)}" aria-pressed="${st}">${st ? '★ Starred' : '☆ Star'}</button></div></article>`; };
    const mark = async b => { if (b.dataset.l) p.learned = toggle(p.learned, b.dataset.l); else if (b.dataset.s) p.saved = toggle(p.saved, b.dataset.s); else return false; await saveP(p); return true; };

    function words() {
      body.innerHTML = `<div id="vbar">${bar()}</div><div class="card"><div class="row">
        <label>Topic<select id="vt"><option value="">All topics</option>${topics.map(t => `<option ${t === preset ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
        <label>Show<select id="vs"><option value="">Everything</option><option value="todo">Not learned yet</option><option value="done">Learned</option><option value="saved">Starred</option></select></label>
        <label style="flex:1;min-width:160px">Search<input id="vq" type="search" placeholder="word, meaning or example"></label></div></div>
        <p class="soft" id="vn"></p><div id="vl" class="vgrid"></div>`;
      const draw = () => {
        const t = $('vt').value, s = $('vs').value, q = $('vq').value.toLowerCase();
        const m = VOCAB.filter(v => (!t || v.topic === t) && (!q || (v.term + v.meaning + v.example).toLowerCase().includes(q)) &&
          (!s || (s === 'todo' ? !p.learned.includes(key(v)) : s === 'done' ? p.learned.includes(key(v)) : p.saved.includes(key(v)))));
        $('vn').textContent = m.length + ' items' + (m.length > 60 ? ', showing the first 60. Use the topic filter or search to narrow down.' : '');
        $('vl').innerHTML = m.slice(0, 60).map(cardHTML).join('');
      };
      $('vl').onclick = async e => { const b = e.target.closest('button'); if (b && await mark(b)) { draw(); $('vbar').innerHTML = bar(); } };
      [$('vt'), $('vs')].forEach(x => x.onchange = draw); $('vq').oninput = draw; draw();
    }
    function flash() {
      const pool = () => VOCAB.filter(v => !p.learned.includes(key(v)));
      let deck = pool().sort(() => Math.random() - .5).slice(0, 20), i = 0, known = 0;
      const topic = preset && topics.includes(preset) ? preset : '';
      if (topic) deck = pool().filter(v => v.topic === topic).slice(0, 20);
      const draw = () => {
        if (i >= deck.length) { body.innerHTML = `<div class="card" style="text-align:center">${Art.trophy().replace('class="art trophy"', 'class="art trophy" style="width:90px;margin:0 auto"')}<h2>Round complete</h2><p>${known} of ${deck.length} marked as known.</p><button id="again">New round</button></div>`; $('again').onclick = flash; return; }
        const v = deck[i];
        body.innerHTML = `<p class="soft" style="text-align:center">Card ${i + 1} of ${deck.length}. Click the card to turn it.</p><div class="flash"><div class="flip" id="fl" tabindex="0" role="button" aria-label="Turn the card"><div class="face"><small>${esc(v.topic)}</small><h2>${esc(v.term)}</h2></div><div class="face back"><small>Meaning</small><p style="font-size:1.15rem;margin:0">${esc(v.meaning)}</p><p class="soft" style="margin:0">“${esc(v.example)}”</p></div></div></div>
          <p class="row" style="justify-content:center"><button class="ghost" id="no">Show it again later</button><button id="yes">I know this</button></p>`;
        const fl = $('fl'); fl.onclick = () => fl.classList.toggle('on'); fl.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); fl.click(); } };
        $('yes').onclick = async () => { known++; p.learned = p.learned.includes(key(v)) ? p.learned : p.learned.concat(key(v)); await saveP(p); i++; draw(); };
        $('no').onclick = () => { i++; draw(); };
      };
      draw();
    }
    function grammar() {
      body.innerHTML = `<p class="soft">Try to use two or three of these in every Part 2 and Part 3 answer.</p><div class="vgrid">${GRAMMAR.map(g => `<article class="vcard"><h3>${esc(g.name)}</h3><p><code>${esc(g.pattern)}</code></p><p>“${esc(g.example)}”</p><p class="soft">${esc(g.use)}</p></article>`).join('')}</div>`;
    }
    function bank() {
      const starred = VOCAB.filter(v => p.saved.includes(key(v)));
      body.innerHTML = `<h3>Starred phrases (${starred.length})</h3>${starred.length ? `<div class="vgrid" id="vl">${starred.map(cardHTML).join('')}</div>` : Art.empty('Star a phrase in the word list and it will wait here.')}
        <h3 style="margin-top:24px">Saved words (${p.myWords.length})</h3>${p.myWords.length ? `<div class="vgrid">${p.myWords.map(w => `<article class="vcard"><small>${esc(w.src)}</small><h3>${esc(w.w)}</h3><p>${esc(w.m)}</p><button class="small ghost" data-rm="${esc(w.w)}">Remove</button></article>`).join('')}</div>` : Art.empty('Words you save will appear here.')}`;
      body.onclick = async e => { const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.rm) { p.myWords = p.myWords.filter(w => w.w !== b.dataset.rm); await saveP(p); bank(); } else if (await mark(b)) bank(); };
    }
    const show = t => { tab = t; body.onclick = null; app().querySelectorAll('.tabs button').forEach(b => b.classList.toggle('ghost', b.dataset.t !== t)); ({ words, flash, grammar, bank })[t](); };
    app().querySelectorAll('.tabs button').forEach(b => b.onclick = () => show(b.dataset.t));
    show('words');
  }

  /* ---------- Profile ---------- */
  const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  const f1 = n => n == null ? '—' : (Math.round(n * 10) / 10).toString();
  const day = t => { const d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  const bandOf = a => Analysis.selfBand(a.bands);
  const AVATARS = [['Explorer', () => Art.explorer()], ['Microphone', () => Art.mic()], ['Headphones', () => Art.headphones()], ['Book', () => Art.book()]];

  async function profilePage() {
    const p = await getP();
    const all = (await Store.all('attempts')).filter(a => a.duration > 0).sort((a, b) => a.at - b.at);
    const sessions = await Store.all('sessions');
    const words = a => Analysis.words(a.transcript).length;
    const secs = all.reduce((s, a) => s + a.duration, 0);
    const wpms = all.map(a => Analysis.measures(a.transcript, a.duration).wpm).filter(Boolean), bands = all.map(bandOf).filter(Boolean);
    const days = new Set(all.map(a => day(a.at)));
    let streak = 0; for (let d = new Date(); ; d.setDate(d.getDate() - 1)) { if (days.has(day(d))) streak++; else if (streak || day(d) !== day(new Date())) break; }
    const today = all.filter(a => day(a.at) === day(Date.now())).length;
    const group = fn => { const m = {}; all.forEach(a => (m[fn(a)] = m[fn(a)] || []).push(a)); return Object.entries(m); };
    const row = (name, list) => { const w = list.map(a => Analysis.measures(a.transcript, a.duration).wpm).filter(Boolean), b = list.map(bandOf).filter(Boolean);
      return `<tr><th scope="row">${esc(name)}</th><td>${list.length}</td><td>${Math.round(list.reduce((s, a) => s + a.duration, 0) / 60)} min</td><td>${f1(avg(w))}</td><td>${f1(avg(b))}</td></tr>`; };
    const table = (title, rows) => rows.length ? `<div class="card"><h3>${title}</h3><div class="scroll"><table class="ptable"><thead><tr><th></th><th>Answers</th><th>Spoken</th><th>Words/min</th><th>Self band</th></tr></thead><tbody>${rows.join('')}</tbody></table></div></div>` : '';
    const skills = Analysis.CRITERIA.map(c => { const v = all.map(a => Number(a.bands && a.bands[c.key])).filter(n => n >= 1); return { name: c.name, v: avg(v) }; });
    const last14 = [...Array(14)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - (13 - i)); return { d, n: all.filter(a => day(a.at) === day(d)).length }; });
    const mx = Math.max(1, ...last14.map(x => x.n));
    const topicRows = group(a => a.topic || 'Other').sort((a, b) => b[1].length - a[1].length).slice(0, 12).map(([t, l]) => row(t, l));
    const learnedBy = [...new Set(VOCAB.map(v => v.topic))].map(t => { const l = VOCAB.filter(v => v.topic === t); return { t, n: l.filter(v => p.learned.includes(key(v))).length, of: l.length }; });
    const who = (window.Cloud && Cloud.user) || null, av = AVATARS[p.avatarArt || 0];
    const BADGES = [['First answer', all.length >= 1, 'Record one answer'], ['Ten answers', all.length >= 10, 'Record 10 answers'], ['Fifty answers', all.length >= 50, 'Record 50 answers'], ['3 day streak', streak >= 3, 'Practise 3 days in a row'], ['7 day streak', streak >= 7, 'Practise 7 days in a row'], ['One hour', secs >= 3600, 'Speak for one hour'], ['Mock exam', sessions.some(s => s.mode === 'exam'), 'Finish a full mock exam'], ['50 phrases', p.learned.length >= 50, 'Learn 50 phrases'], ['Bookworm', p.reading.length >= 3, 'Open 3 articles']];
    const tile = (n, l) => `<div><b>${n}</b>${l}</div>`;
    app().innerHTML = `<section class="ph c3"><div style="display:flex;gap:18px;align-items:center"><div style="width:96px;height:96px;border-radius:50%;background:linear-gradient(135deg,#7957ff,#48ddf5);padding:12px;flex:none">${av[1]()}</div><div><h1>${esc(p.displayName || (who ? who.split('@')[0] : 'Your profile'))}</h1><p>${who ? 'Progress is saved in your account.' : 'Not signed in. <a href="#/account" style="color:#fff">Sign in</a> to keep progress on every device.'}</p></div></div></section>
      ${all.length ? '' : `<div class="card">${Art.empty('No answers yet. Do a few questions and your progress builds up here.')}<p style="text-align:center"><a class="btn" href="#/practice">Start practising</a></p></div>`}
      <div class="stats">${tile(all.length, 'answers recorded')}${tile(Math.round(secs / 60), 'minutes spoken')}${tile(all.reduce((s, a) => s + words(a), 0), 'words spoken')}${tile(streak, 'day streak')}${tile(f1(avg(wpms)), 'words per minute')}${tile(f1(avg(bands)), 'average self band')}</div>
      <div class="grid" style="margin:16px 0"><div class="card"><h3>Daily goal</h3><p>${today} of <label class="inl"><select id="goal">${[3, 5, 10, 15, 20].map(n => `<option ${n === p.goal ? 'selected' : ''}>${n}</option>`).join('')}</select></label> answers today</p><div class="meter"><i style="width:${Math.min(100, today / p.goal * 100)}%"></i></div></div>
        <div class="card"><h3>Name and picture</h3><label>Profile name<input id="pname" maxlength="40" value="${esc(p.displayName || '')}" placeholder="Your name"></label><div class="row" style="margin-top:10px">${AVATARS.map((a, i) => `<button class="small ${(p.avatarArt || 0) === i ? '' : 'ghost'}" data-av="${i}">${a[0]}</button>`).join('')}</div></div></div>
      <div class="card"><h3>Achievements</h3><div class="badges">${BADGES.map(b => `<div class="badge ${b[1] ? '' : 'off'}">${Art.trophy()}<b>${b[0]}</b><small>${b[2]}</small></div>`).join('')}</div></div>
      <div class="card"><h3>Last 14 days</h3><div class="bars" role="img" aria-label="Answers per day for the last 14 days">${last14.map(x => `<span title="${x.d.toDateString()}: ${x.n}"><i style="height:${Math.max(4, x.n / mx * 100)}%"></i></span>`).join('')}</div></div>
      ${table('By part', group(a => a.part).sort((a, b) => a[0] - b[0]).map(([k, l]) => row(PART_NAMES[k] || 'Part ' + k, l)))}
      <div class="card"><h3>Skills (from your self-evaluation)</h3>${skills.map(s => `<div class="skill"><span>${s.name}</span><div class="meter"><i style="width:${(s.v || 0) / 9 * 100}%"></i></div><b>${f1(s.v)}</b></div>`).join('')}<p class="soft">Rate yourself after an answer in the review step to fill these in.</p></div>
      ${table('By topic (most practised)', topicRows)}
      <div class="card"><h3>Vocabulary learned</h3>${learnedBy.map(x => `<div class="skill"><span>${esc(x.t)}</span><div class="meter"><i style="width:${x.n / x.of * 100}%"></i></div><b>${x.n}/${x.of}</b></div>`).join('')}<a href="#/vocabulary">Open vocabulary</a></div>
      <section class="card rr-profile-notes"><h3>Reading room notes</h3><p class="soft">${p.notes.length} saved notes, ${p.reading.length} articles opened</p>${p.notes.map(n => `<article><b>${esc(n.title)}</b><p>${esc(n.text)}</p><a href="#/reading/${esc(n.articleId)}">Open article</a></article>`).join('') || '<p class="soft">Notes you save in the Reading room appear here.</p>'}<a class="btn ghost small" href="#/reading">Explore articles</a></section>
      <div class="card"><h3>Your data</h3><p class="soft">${who ? 'Saved in your account.' : 'Without an account, everything stays in this browser only.'}</p><div class="row"><button id="export" class="ghost">Export history (no audio)</button><button id="wipe" class="danger">Delete all my data</button></div></div>`;
    $('pname').onchange = async e => { p.displayName = e.target.value.trim().slice(0, 40); await saveP(p); profilePage(); };
    $('goal').onchange = async e => { p.goal = Number(e.target.value); await saveP(p); profilePage(); };
    app().onclick = async e => { const b = e.target.closest('[data-av]'); if (b) { p.avatarArt = Number(b.dataset.av); await saveP(p); profilePage(); } };
    $('export').onclick = async () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ sessions, attempts: await Store.all('attempts') }, null, 1)], { type: 'application/json' })); a.download = 'ielts-history.json'; a.click(); };
    $('wipe').onclick = async () => { if (confirm('Delete every recording and all history? This cannot be undone.')) { await Store.clear(); location.hash = '#/'; } };
  }

  window.Learning = { vocabPage, profilePage };
})();
