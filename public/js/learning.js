/* Vocabulary page, grammar for speaking, and the student profile. Progress is kept in the synced 'learning' store. */
(function () {
  const { esc } = Session;
  const app = () => document.getElementById('app');
  const getP = async () => {
    const p = (await Store.get('learning', 'profile')) || { id: 'profile' };
    p.learned = p.learned || []; p.saved = p.saved || []; p.goal = p.goal || 5; p.notes = p.notes || []; p.reading = p.reading || []; p.highlights = p.highlights || {};
    return p;
  };
  const saveP = p => Store.put('learning', { ...p, id: 'profile', updated: Date.now() });
  const key = v => v.topic + '|' + v.term;
  const PART_NAMES = { 1: 'Part 1', 2: 'Part 2', 3: 'Part 3', 4: 'Free speech' };

  /* ---------- Vocabulary ---------- */
  async function vocabPage() {
    const p = await getP();
    const topics = [...new Set(VOCAB.map(v => v.topic))];
    let tab = 'words';
    app().innerHTML = `<h1>Vocabulary and grammar</h1>
      <p>${VOCAB.length} phrases with meanings and examples, grouped by topic, and ${GRAMMAR.length} grammar structures for speaking. Tick what you know; it is saved to your profile.</p>
      <div class="row tabs" role="tablist"><button class="small" data-t="words">Words and phrases</button><button class="small ghost" data-t="grammar">Grammar for speaking</button></div>
      <div id="vbody"></div>`;
    const body = document.getElementById('vbody');
    const bar = () => { const n = VOCAB.filter(v => p.learned.includes(key(v))).length; return `<div class="meter" aria-label="${n} of ${VOCAB.length} learned"><i style="width:${n / VOCAB.length * 100}%"></i></div><p class="soft">${n} of ${VOCAB.length} learned</p>`; };
    function words() {
      body.innerHTML = `<div id="vbar">${bar()}</div><div class="card"><div class="row">
        <label>Topic<select id="vt"><option value="">All topics</option>${topics.map(t => `<option>${esc(t)}</option>`).join('')}</select></label>
        <label>Show<select id="vs"><option value="">Everything</option><option value="todo">Not learned yet</option><option value="done">Learned</option><option value="saved">Starred</option></select></label>
        <label style="flex:1;min-width:160px">Search<input id="vq" type="search" placeholder="word, meaning or example"></label></div></div>
        <p class="soft" id="vn"></p><div id="vl" class="vgrid"></div>`;
      const draw = () => {
        const t = vt.value, s = vs.value, q = vq.value.toLowerCase();
        const m = VOCAB.filter(v => (!t || v.topic === t) && (!q || (v.term + v.meaning + v.example).toLowerCase().includes(q)) &&
          (!s || (s === 'todo' ? !p.learned.includes(key(v)) : s === 'done' ? p.learned.includes(key(v)) : p.saved.includes(key(v)))));
        vn.textContent = m.length + ' items' + (m.length > 60 ? ', showing the first 60. Use the topic filter or search to narrow down.' : '');
        vl.innerHTML = m.slice(0, 60).map(v => { const k = key(v), on = p.learned.includes(k), st = p.saved.includes(k);
          return `<article class="vcard ${on ? 'done' : ''}"><small>${esc(v.topic)}</small><h3>${esc(v.term)}</h3><p>${esc(v.meaning)}</p><p class="soft">“${esc(v.example)}”</p>
          <div class="row"><button class="small ${on ? '' : 'ghost'}" data-l="${esc(k)}">${on ? 'Learned ✓' : 'Mark as learned'}</button><button class="small ghost" data-s="${esc(k)}" aria-pressed="${st}">${st ? '★ Starred' : '☆ Star'}</button></div></article>`; }).join('');
      };
      const toggle = (arr, k) => arr.includes(k) ? arr.filter(x => x !== k) : arr.concat(k);
      vl.onclick = async e => { const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.l) p.learned = toggle(p.learned, b.dataset.l); else if (b.dataset.s) p.saved = toggle(p.saved, b.dataset.s); else return;
        await saveP(p); draw(); document.getElementById('vbar').innerHTML = bar(); };
      [vt, vs].forEach(x => x.onchange = draw); vq.oninput = draw; draw();
    }
    function grammar() {
      body.innerHTML = `<p class="soft">Try to use two or three of these in every Part 2 and Part 3 answer.</p><div class="vgrid">${GRAMMAR.map(g => `<article class="vcard"><h3>${esc(g.name)}</h3><p><code>${esc(g.pattern)}</code></p><p>“${esc(g.example)}”</p><p class="soft">${esc(g.use)}</p></article>`).join('')}</div>`;
    }
    const show = t => { tab = t; app().querySelectorAll('.tabs button').forEach(b => b.classList.toggle('ghost', b.dataset.t !== t)); t === 'words' ? words() : grammar(); };
    app().querySelectorAll('.tabs button').forEach(b => b.onclick = () => show(b.dataset.t));
    show('words');
  }

  /* ---------- Profile ---------- */
  const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  const f1 = n => n == null ? '—' : (Math.round(n * 10) / 10).toString();
  const day = t => { const d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  function bandOf(a) { const b = Analysis.selfBand(a.bands); return b; }

  async function profilePage() {
    const p = await getP();
    p.avatar = p.avatar || '🦊';
    const all = (await Store.all('attempts')).filter(a => a.duration > 0).sort((a, b) => a.at - b.at);
    const words = a => Analysis.words(a.transcript).length;
    const secs = all.reduce((s, a) => s + a.duration, 0);
    const wpms = all.map(a => Analysis.measures(a.transcript, a.duration).wpm).filter(Boolean);
    const bands = all.map(bandOf).filter(Boolean);
    // streak
    const days = new Set(all.map(a => day(a.at)));
    let streak = 0; for (let d = new Date(); ; d.setDate(d.getDate() - 1)) { if (days.has(day(d))) streak++; else if (streak || day(d) !== day(new Date())) break; }
    const today = all.filter(a => day(a.at) === day(Date.now())).length;
    // groups
    const group = (fn) => { const m = {}; all.forEach(a => (m[fn(a)] = m[fn(a)] || []).push(a)); return Object.entries(m); };
    const row = (name, list) => { const w = list.map(a => Analysis.measures(a.transcript, a.duration).wpm).filter(Boolean), b = list.map(bandOf).filter(Boolean);
      return `<tr><th scope="row">${esc(name)}</th><td>${list.length}</td><td>${Math.round(list.reduce((s, a) => s + a.duration, 0) / 60)} min</td><td>${f1(avg(w))}</td><td>${f1(avg(b))}</td></tr>`; };
    const table = (title, rows) => rows.length ? `<div class="card"><h3>${title}</h3><div class="scroll"><table class="ptable"><thead><tr><th></th><th>Answers</th><th>Spoken</th><th>Words/min</th><th>Self band</th></tr></thead><tbody>${rows.join('')}</tbody></table></div></div>` : '';
    const skills = Analysis.CRITERIA.map(c => { const v = all.map(a => Number(a.bands && a.bands[c.key])).filter(n => n >= 1); return { name: c.name, v: avg(v), n: v.length }; });
    const last14 = [...Array(14)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - (13 - i)); return { d, n: all.filter(a => day(a.at) === day(d)).length }; });
    const mx = Math.max(1, ...last14.map(x => x.n));
    const topicRows = group(a => a.topic || 'Other').sort((a, b) => b[1].length - a[1].length).slice(0, 12).map(([t, l]) => row(t, l));
    const learnedBy = [...new Set(VOCAB.map(v => v.topic))].map(t => { const l = VOCAB.filter(v => v.topic === t); return { t, n: l.filter(v => p.learned.includes(key(v))).length, of: l.length }; });
    const weak = all.filter(a => a.flagged || a.incomplete).length;
    const displayName = String(p.displayName || '').trim();
    const tile = (n, l) => `<div class="stat"><b>${n}</b><span>${l}</span></div>`;
    const avatarOptions = ['🦊','🐺','🦁','🐯','🐼','🐸','🐵','🐨','🐻','🐧','🦉','🦅','🐉','🦄','🐙','🦈','🦋','🐢','🦖','🤖'];
    app().innerHTML = `<h1>My profile</h1>
      <section class="card profile-identity">
        <div class="profile-heading"><div class="avatar-current">${esc(p.avatar)}</div><div><span class="eyebrow">YOUR LEARNING IDENTITY</span><h2>${displayName ? esc(displayName) : 'Your profile'}</h2><p class="soft">Set the name shown on your learning profile.</p></div></div>
        <label class="profile-name-label">Profile name<input id="profile-name" type="text" maxlength="40" placeholder="Enter your name" value="${esc(displayName)}" autocomplete="name"></label>
        <div class="avatar-editor"><div class="avatar-editor-head"><div><span class="eyebrow">AVATAR</span><p class="soft">Your selected character stays here.</p></div><button type="button" id="edit-avatar" class="ghost">Edit avatar</button></div>
        <div class="avatar-grid" id="avatar-grid" hidden>${avatarOptions.map((a,i)=>`<button type="button" class="avatar-pick ${p.avatar===a?'selected':''}" data-avatar="${a}" aria-label="Avatar ${i+1}" aria-pressed="${p.avatar===a}">${a}</button>`).join('')}</div></div>
      </section>`;
      ${all.length ? '' : '<div class="card"><p>No answers yet. Do a few questions and your progress will build up here.</p><a class="btn" href="#/free">Start talking</a></div>'}
      <div class="stats">${tile(all.length, 'answers recorded')}${tile(Math.round(secs / 60), 'minutes spoken')}${tile(all.reduce((s, a) => s + words(a), 0), 'words spoken')}${tile(streak, 'day streak')}${tile(f1(avg(wpms)), 'words per minute')}${tile(f1(avg(bands)), 'average self band')}</div>
      <div class="card"><h3>Daily goal</h3><p>${today} of <label class="inl"><select id="goal">${[3, 5, 10, 15, 20].map(n => `<option ${n === p.goal ? 'selected' : ''}>${n}</option>`).join('')}</select></label> answers today</p><div class="meter"><i style="width:${Math.min(100, today / p.goal * 100)}%"></i></div></div>
      <div class="card"><h3>Last 14 days</h3><div class="bars" role="img" aria-label="Answers per day for the last 14 days">${last14.map(x => `<span title="${x.d.toDateString()}: ${x.n}"><i style="height:${Math.max(3, x.n / mx * 100)}%"></i></span>`).join('')}</div></div>
      ${table('By part', group(a => a.part).sort((a, b) => a[0] - b[0]).map(([k, l]) => row(PART_NAMES[k] || 'Part ' + k, l)))}
      <div class="card"><h3>Skills (from your self-evaluation)</h3>${skills.map(s => `<div class="skill"><span>${s.name}</span><div class="meter"><i style="width:${(s.v || 0) / 9 * 100}%"></i></div><b>${f1(s.v)}</b></div>`).join('')}<p class="soft">Rate yourself after an answer in the review step to fill these in.</p></div>
      ${table('By topic (most practised)', topicRows)}
      <div class="card"><h3>Vocabulary learned</h3>${learnedBy.map(x => `<div class="skill"><span>${esc(x.t)}</span><div class="meter"><i style="width:${x.n / x.of * 100}%"></i></div><b>${x.n}/${x.of}</b></div>`).join('')}<a href="#/vocabulary">Open vocabulary</a></div>
      <div class="card"><h3>To revisit</h3><p>${weak} answers are flagged or were cut short. <a href="#/weak">Practise them again</a>.</p></div>`;
    const notesBox = document.createElement('section');
    notesBox.className = 'card rr-profile-notes';
    notesBox.innerHTML = '<h3>Reading Room notes</h3><p class="soft">' + p.notes.length + ' saved notes · ' + p.reading.length + ' articles opened</p>' +
      (p.notes.length ? p.notes.map(n => '<article><b>' + esc(n.title) + '</b><p>' + esc(n.text) + '</p><a href="#/reading/' + esc(n.articleId) + '">Open article →</a></article>').join('') : '<p class="soft">Your saved article notes will appear here.</p>') +
      '<p><a class="btn ghost" href="#/reading">Explore articles</a></p>';
    app().appendChild(notesBox);
    const g = document.getElementById('goal'); if (g) g.onchange = async () => { p.goal = Number(g.value); await saveP(p); profilePage(); };
    const nameInput = document.getElementById('profile-name');
    if (nameInput) nameInput.onchange = async () => { p.displayName = nameInput.value.trim().slice(0, 40); await saveP(p); profilePage(); };
    const editAvatar = document.getElementById('edit-avatar'), avatarGrid = document.getElementById('avatar-grid');
    if (editAvatar && avatarGrid) editAvatar.onclick = () => { avatarGrid.hidden = !avatarGrid.hidden; editAvatar.textContent = avatarGrid.hidden ? 'Edit avatar' : 'Done'; };
    app().querySelectorAll('[data-avatar]').forEach(b => b.onclick = async () => { p.avatar = b.dataset.avatar; await saveP(p); profilePage(); });
  }

  window.Learning = { vocabPage, profilePage };
})();
