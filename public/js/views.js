/* Screens and navigation. */
(function () {
  const { esc } = Session;
  const app = document.getElementById('app');
  const $ = id => document.getElementById(id);
  const BANK = window.BANK;
  const ALL = [...BANK[1], ...BANK[2], ...BANK[3], ...BANK[4]];
  const partName = p => p === 4 ? 'Free speech' : 'Part ' + p;
  const BYID = new Map(ALL.map(q => [q.id, q]));
  const topics = p => [...new Set(BANK[p].map(q => q.topic))];
  const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const opts = (list, sel) => list.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(sel) ? 'selected' : ''}>${esc(t)}</option>`).join('');
  const PARTS = [[1, 'Part 1'], [2, 'Part 2'], [3, 'Part 3']];
  let urls = [];

  // Never-answered questions first, then the ones answered longest ago.
  async function fresh(pool, n) {
    const last = new Map();
    (await Store.all('attempts')).forEach(a => last.set(a.qid, Math.max(a.at, last.get(a.qid) || 0)));
    return shuffle(pool).sort((a, b) => (last.get(a.id) || 0) - (last.get(b.id) || 0)).slice(0, n);
  }

  function streak(attempts) {
    const days = new Set(attempts.map(a => new Date(a.at).toDateString()));
    const d = new Date();
    if (!days.has(d.toDateString())) d.setDate(d.getDate() - 1);
    let n = 0;
    while (days.has(d.toDateString())) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  const stats = a => `<div class="card stats">
    <div><b>${a.length}</b>answers</div><div><b>${Math.round(a.reduce((s, x) => s + x.duration, 0) / 60)}</b>minutes spoken</div>
    <div><b>${streak(a)}</b>day streak</div><div><b>${a.filter(x => x.flagged || x.incomplete).length}</b>to revisit</div></div>`;

  async function home() {
    const a = await Store.all('attempts');
    const modes = [['free', 'Free speech', 'No exam rules. Surprising questions, quick timers.'], ['practice', 'Part by part', 'Choose a part, topic and difficulty, or one question.'], ['exam', 'Full speaking test', 'Parts 1, 2 and 3 in order, under exam conditions.'], ['random', 'Random practice', 'Mix parts and get questions you have not answered lately.'], ['topics', 'By topic', 'Work through every question on one topic.'], ['reading', 'Reading Room', 'Explore 120 original articles and build your reading notes.'], ['weak', 'Weak spots', 'Return to answers you marked difficult or did not finish.'], ['history', 'History and progress', 'Replay recordings and see what to fix.']];
    app.innerHTML = `<section class="hero"><h1>Find your <em>speaking voice</em></h1>
      <p>${BANK[1].length} Part 1 questions, ${BANK[2].length} cue cards, ${BANK[3].length} Part 3 questions and ${BANK[4].length} free speech prompts.</p>
      <p class="row"><a class="btn sun" href="#/free">Try free speech</a><a class="btn glass" href="#/exam">Take a full test</a></p></section>
      ${a.length ? stats(a) : ''}
      <div class="grid">${modes.map(m => `<a class="card" href="#/${m[0]}"><h3>${m[1]}</h3><p class="soft">${m[2]}</p></a>`).join('')}</div>
      ${Store.persistent ? '' : '<div class="card alert">This browser is blocking storage, so recordings will be lost when you close the page. Leave private browsing to keep them.</div>'}`;
  }

  function free() {
    const cats = [...new Set(BANK[4].map(q => q.topic))];
    app.innerHTML = `<h1>Free speech</h1><p>Not an IELTS task. Just talk. Each mood has its own timer, from quick 10 second reactions to 45 second deep thinking.</p>
      <div class="card surprise"><h2>Surprise me</h2><p>Random moods, random questions, and the right timer for each one.</p>
      <div class="row"><label>Questions<select id="count">${opts([[5, '5'], [10, '10'], [20, '20']], 10)}</select></label><button id="mix" class="sun">Start talking</button></div></div>
      <h2>Or choose a mood</h2><div class="grid">${cats.map((c, i) => `<button class="card mood" data-i="${i}">${moodArt(c)}<span class="mb"><b>${esc(c)}</b><span>${esc(MOODS[c].tip)}</span><span class="tm">${MOODS[c].time} seconds per answer</span><small>${BANK[4].filter(q => q.topic === c).length} questions</small></span></button>`).join('')}</div>`;
    const go = async (pool, title) => Session.start(await fresh(pool, Number($('count').value)), { mode: 'free', title });
    $('mix').onclick = () => go(BANK[4], 'Free speech: surprise mix');
    app.querySelectorAll('.mood').forEach(b => b.onclick = () => go(BANK[4].filter(q => q.topic === cats[b.dataset.i]), 'Free speech: ' + cats[b.dataset.i]));
  }

  function practice(presetPart, presetTopic) {
    let part = Number(presetPart) || 1;
    app.innerHTML = `<h1>Part by part</h1><div class="card"><div class="row">
      <label>Part<select id="part">${opts(PARTS, part)}</select></label>
      <label>Topic<select id="topic"></select></label>
      <label>Difficulty<select id="level">${opts([['', 'Any'], ['Easy', 'Easy'], ['Intermediate', 'Intermediate'], ['Advanced', 'Advanced']])}</select></label>
      <label>How many<select id="count">${opts([[1, '1'], [5, '5'], [10, '10'], ['all', 'All matching']], 5)}</select></label>
      </div><p class="row" style="margin-top:14px"><button id="rand">Start with random questions</button><button id="order" class="ghost">Start in listed order</button></p></div>
      <h2>Or pick one question</h2><input type="search" id="find" placeholder="Search these questions" aria-label="Search these questions">
      <p class="soft" id="n"></p><ul class="list card" id="list"></ul>`;
    const fill = sel => $('topic').innerHTML = opts([['', 'All topics'], ...topics(part).map(t => [t, t])], sel);
    const pool = () => BANK[part].filter(q => (!$('topic').value || q.topic === $('topic').value) && (!$('level').value || q.level === $('level').value));
    const list = () => {
      const f = $('find').value.toLowerCase(), m = pool().filter(q => q.text.toLowerCase().includes(f));
      $('n').textContent = m.length + ' questions' + (m.length > 50 ? ', showing the first 50' : '');
      $('list').innerHTML = m.slice(0, 50).map(q => `<li><span>${esc(q.text)}<br><span class="soft">${esc(q.topic)}, ${q.level}</span></span><button class="small ghost" data-q="${q.id}">Practise</button></li>`).join('');
    };
    const go = async random => {
      const m = pool(), n = $('count').value === 'all' ? m.length : Number($('count').value);
      Session.start(random ? await fresh(m, n) : m.slice(0, n), { mode: 'practice', title: `Part ${part} practice` + ($('topic').value ? ': ' + $('topic').value : '') });
    };
    fill(presetTopic); list();
    $('part').onchange = () => { part = Number($('part').value); fill(); list(); };
    $('topic').onchange = $('level').onchange = $('find').oninput = list;
    $('rand').onclick = () => go(true);
    $('order').onclick = () => go(false);
    $('list').onclick = e => { const id = e.target.dataset.q; if (id) Session.start([BYID.get(id)], { mode: 'practice', title: `Part ${part} single question` }); };
  }

  // Part 2 category -> the Part 3 theme that follows naturally from it.
  const LINK = { People: 'Society', Places: 'Urban Development', Experiences: 'Psychology', Objects: 'Economics', Events: 'Culture', Achievements: 'Employment', Memories: 'Generations', Situations: 'Psychology', Technology: 'Technology', Media: 'Media', 'Books and Learning': 'Education', 'Hobbies and Leisure': 'Society', 'Travel and Journeys': 'Globalization', 'Nature and Environment': 'Environment', 'Food and Daily Life': 'Culture', 'Work and Ambitions': 'Employment', 'Society and Culture': 'Culture', 'Decisions and Personal Growth': 'Psychology', 'Friendship and Relationships': 'Relationships', 'Art and Creativity': 'Culture', 'Health and Wellbeing': 'Science', 'Money and Shopping': 'Economics', 'Language and Communication': 'Globalization', 'Celebrations and Special Days': 'Culture', 'Plans and Imagination': 'Government' };

  async function buildExam() {
    const of = (p, t) => BANK[p].filter(q => q.topic === t);
    const first = shuffle(['Work and Studies', 'Hometown', 'Accommodation'])[0];
    const others = shuffle(topics(1).filter(t => !['Work and Studies', 'Hometown', 'Accommodation'].includes(t))).slice(0, 2);
    const p1 = [];
    // The opening question of the chosen topic comes first, as an examiner would ask it.
    const opening = of(1, first)[0];
    p1.push(opening, ...await fresh(of(1, first).filter(q => q !== opening && q.level === 'Easy'), 3));
    for (const t of others) p1.push(...await fresh(of(1, t), 4));
    const [cue] = await fresh(BANK[2], 1);
    return [...p1, cue, ...await fresh(of(3, LINK[cue.topic] || 'Society'), 5)];
  }

  function exam() {
    app.innerHTML = `
      <section class="exam-hero">
        <div class="exam-hero-copy">
          <span class="exam-eyebrow"><i></i> IELTS SIMULATION · REAL TEST FLOW</span>
          <h1>Your speaking<br><em>moment starts here.</em></h1>
          <p>Three parts. One complete performance. Step into a realistic IELTS Speaking simulation and see how you perform under exam conditions.</p>
          <button id="go" class="exam-start"> <span>Start full mock test</span> <b>→</b></button>
          <div class="exam-trust"><span>◷ 11–14 minutes</span><span>● 3 test parts</span><span>◉ Auto recording</span></div>
        </div>
        <div class="exam-visual" aria-hidden="true">
          <div class="exam-orbit orbit-one"></div><div class="exam-orbit orbit-two"></div>
          <div class="exam-sticker mic-sticker">🎙️<small>YOUR VOICE</small></div>
          <div class="exam-sticker timer-sticker">⏱️<small>REAL TIMING</small></div>
          <div class="exam-sticker star-sticker">✦</div>
          <div class="exam-mic">🎤</div>
          <div class="exam-visual-label"><b>THE IELTS</b><span>SPEAKING TEST</span></div>
        </div>
      </section>
      <section class="exam-journey">
        <div class="exam-section-heading"><div><span class="exam-eyebrow">THE TEST STRUCTURE</span><h2>Three parts. One complete test.</h2></div><span class="exam-duration">11–14 MIN</span></div>
        <div class="exam-parts">
          <article class="exam-part-card"><span class="exam-part-number">01</span><div class="exam-part-icon">💬</div><h3>Introduction & interview</h3><p>12 questions across familiar topics. Keep your answers natural and direct.</p><span class="exam-part-time">4–5 min · 20 sec each</span></article>
          <article class="exam-part-card featured"><span class="exam-part-number">02</span><div class="exam-part-icon">🎯</div><h3>Individual long turn</h3><p>Prepare your ideas, then speak continuously on one cue card.</p><span class="exam-part-time">1 min prep · 2 min speaking</span></article>
          <article class="exam-part-card"><span class="exam-part-number">03</span><div class="exam-part-icon">🧠</div><h3>Two-way discussion</h3><p>Explore broader questions, explain opinions and develop arguments.</p><span class="exam-part-time">4–5 min · 35 sec each</span></article>
        </div>
      </section>
      <div class="exam-rules"><div class="exam-rules-icon">⚡</div><div><b>Before you begin</b><p>The timer cannot be paused or restarted. Find a quiet place, check your microphone and use headphones if possible. Your answers are recorded automatically.</p></div></div>`;
    $('go').onclick = async () => Session.start(await buildExam(), { mode: 'exam', title: 'Full speaking test' });
  }

  function random() {
    app.innerHTML = `<h1>Random practice</h1><div class="card"><div class="row">
      ${PARTS.map(([v, t]) => `<label class="inline"><input type="checkbox" name="p" value="${v}" checked>${t}</label>`).join('')}
      <label>Questions<input type="number" id="count" value="8" min="1" max="50"></label></div>
      <p class="soft">Questions you have never answered come first.</p><button id="go">Start</button> <span id="msg" class="soft"></span></div>`;
    $('go').onclick = async () => {
      const parts = [...document.querySelectorAll('[name=p]:checked')].map(x => Number(x.value));
      if (!parts.length) return $('msg').textContent = 'Tick at least one part.';
      const n = Math.min(50, Math.max(1, Number($('count').value) || 8));
      const each = [];
      for (const p of parts) each.push(await fresh(BANK[p], n));
      const picked = [];
      for (let i = 0; picked.length < n; i++) for (const l of each) if (picked.length < n && l[i]) picked.push(l[i]);
      Session.start(picked.sort((a, b) => a.part - b.part), { mode: 'random', title: 'Random practice' });
    };
  }

  function topicsView() {
    app.innerHTML = `<h1>By topic</h1>${PARTS.map(([p, name]) => `<h2>${name}</h2><div class="grid">${topics(p).map((t, i) => `<div class="card"><h3>${esc(t)}</h3><p class="soft">${BANK[p].filter(q => q.topic === t).length} questions</p><button class="small" data-p="${p}" data-i="${i}">Practise all</button> <a class="btn small ghost" href="#/practice/${p}/${encodeURIComponent(t)}">Browse</a></div>`).join('')}</div>`).join('')}`;
    app.querySelectorAll('[data-i]').forEach(b => b.onclick = () => {
      const p = Number(b.dataset.p), t = topics(p)[b.dataset.i];
      Session.start(BANK[p].filter(q => q.topic === t), { mode: 'topic', title: `Part ${p}: ${t}` });
    });
  }

  // A question stays on the list while its most recent attempt is flagged or incomplete.
  async function weak() {
    const latest = new Map();
    (await Store.all('attempts')).sort((a, b) => a.at - b.at).forEach(a => latest.set(a.qid, a));
    const bad = [...latest.values()].filter(a => (a.flagged || a.incomplete) && BYID.has(a.qid)).reverse();
    app.innerHTML = `<h1>Weak spots</h1>${bad.length ? `<p><button id="all">Practise all ${bad.length}</button></p><ul class="list card">${bad.map(a => `<li><span>${esc(a.question)}<br><span class="soft">${partName(a.part)}, ${a.flagged ? 'marked difficult' : 'incomplete'}</span></span><button class="small ghost" data-q="${a.qid}">Retry</button></li>`).join('')}</ul>` : '<div class="card">Nothing to revisit. When you review an answer, tick “Difficult” and it will appear here.</div>'}`;
    const go = ids => Session.start(ids.map(i => BYID.get(i)), { mode: 'weakness', title: 'Weak spot practice' });
    if (bad.length) $('all').onclick = () => go(bad.map(a => a.qid));
    app.querySelectorAll('[data-q]').forEach(b => b.onclick = () => go([b.dataset.q]));
  }

  const STATUS = {
    ok: 'Automatic transcript. It can contain errors, so check it against the audio.',
    partial: 'Transcription stopped early, so this text is incomplete. Check it against the audio.',
    failed: 'Transcription failed. Play the audio and type what you said if you want word counts.',
    empty: 'No speech was recognised.',
    unsupported: 'This browser cannot transcribe speech. You can type what you said.',
    off: 'No automatic script for this answer. You can type what you said.',
    pending: 'Writing your script…'
  };

  async function attemptCard(host, id, open) {
    const a = await Store.get('attempts', id);
    if (!a) return;
    const q = BYID.get(a.qid), card = document.createElement('div');
    card.className = 'card';
    host.appendChild(card);
    const audio = a.hasAudio ? await Store.get('audio', a.id) : null;
    let url = '';
    if (audio) { url = URL.createObjectURL(audio.blob); urls.push(url); }
    const ext = a.mime.includes('mp4') ? 'm4a' : a.mime.includes('ogg') ? 'ogg' : 'webm';
    const save = () => Store.put('attempts', a);
    card.innerHTML = `
      <p><span class="tag">${partName(a.part)}</span><span class="tag">${esc(a.topic)}</span>${a.incomplete ? '<span class="tag red">Incomplete</span>' : ''}<span class="soft">${new Date(a.at).toLocaleString()}</span></p>
      <h3>${esc(a.question)}</h3>
      ${q && q.part === 2 ? `<p class="soft">${q.bullets.map(esc).join('; ')}; ${esc(q.closing)}.</p>` : ''}
      <div class="au">${url ? `<audio controls src="${url}"></audio><div class="row"><a class="btn small ghost" href="${url}" download="ielts-part${a.part}-${a.id}.${ext}">Download audio</a><button class="small danger delA">Delete recording</button></div>` : '<p class="soft">No recording saved for this answer.</p>'}</div>
      <label style="margin-top:12px">Transcript (you can edit it)<textarea class="tr">${esc(a.transcript)}</textarea></label>
      <p class="soft st">${STATUS[a.tStatus] || ''}${a.tError ? ' (' + esc(a.tError) + ')' : ''}</p>
      <p class="m"></p><button class="small ghost mk" hidden>Write the script from my recording</button>
      ${a.plan ? `<p class="soft"><b>Your notes:</b> ${esc(a.plan)}</p>` : ''}
      <details ${open ? 'open' : ''}><summary>Self-evaluation</summary>
        <div class="checks" style="margin-top:10px">${Analysis.CRITERIA.map(c => `<fieldset><legend>${c.name}</legend>${c.checks.map((t, i) => `<label class="inline"><input type="checkbox" data-c="${c.key}${i}" ${a.checks[c.key + i] ? 'checked' : ''}>${t}</label>`).join('')}<label>My band<select data-b="${c.key}">${opts([['', 'Not rated'], ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => [n, n])], a.bands[c.key])}</select></label></fieldset>`).join('')}</div>
        <p class="b"></p>
        <label>Mistakes to fix and better phrases<textarea class="nt">${esc(a.notes)}</textarea></label>
      </details>
      <p class="row" style="margin-top:10px"><label class="inline"><input type="checkbox" class="fl" ${a.flagged ? 'checked' : ''}>Difficult, revisit</label><label class="inline"><input type="checkbox" class="inc" ${a.incomplete ? 'checked' : ''}>Incomplete</label></p>`;
    const measure = () => {
      const m = Analysis.measures(a.transcript, a.duration);
      card.querySelector('.m').innerHTML = `<b>${m.words}</b> words, <b>${a.duration}</b> s speaking time, <b>${m.wpm ?? '–'}</b> words per minute` +
        (m.fillers ? `, ${m.fillers} fillers` : '') + (m.repeated.length ? `<br><span class="soft">Repeated: ${m.repeated.map(r => esc(r[0]) + ' ×' + r[1]).join(', ')}</span>` : '');
    };
    const band = () => { const b = Analysis.selfBand(a.bands); card.querySelector('.b').textContent = b ? `Self-rated band: ${b} (your own estimate, not an official score)` : 'Rate all four to see your estimated band.'; };
    measure(); band();
    const mk = card.querySelector('.mk');
    mk.hidden = !(location.protocol.startsWith('http') && a.hasAudio && !a.transcript && a.tStatus !== 'pending');
    mk.onclick = () => { mk.hidden = true; card.querySelector('.st').textContent = STATUS.pending; Cloud.transcribe(a.id); };
    const onScript = e => {
      if (!card.isConnected) return window.removeEventListener('script-ready', onScript);
      if (e.detail.id !== a.id) return;
      Object.assign(a, e.detail);
      card.querySelector('.tr').value = a.transcript;
      card.querySelector('.st').textContent = STATUS[a.tStatus] + (a.tError ? ' (' + a.tError + ')' : '');
      mk.hidden = !!a.transcript;
      measure();
    };
    window.addEventListener('script-ready', onScript);
    card.querySelector('.tr').oninput = e => { a.transcript = e.target.value; measure(); save(); };
    card.querySelector('.nt').oninput = e => { a.notes = e.target.value; save(); };
    card.querySelector('.fl').onchange = e => { a.flagged = e.target.checked; save(); };
    card.querySelector('.inc').onchange = e => { a.incomplete = e.target.checked; save(); };
    card.querySelectorAll('[data-c]').forEach(x => x.onchange = () => { a.checks[x.dataset.c] = x.checked; save(); });
    card.querySelectorAll('[data-b]').forEach(x => x.onchange = () => { a.bands[x.dataset.b] = x.value; band(); save(); });
    const del = card.querySelector('.delA');
    if (del) del.onclick = async () => {
      if (!confirm('Delete this recording? The transcript and review stay.')) return;
      await Store.del('audio', a.id); a.hasAudio = false; await save();
      URL.revokeObjectURL(url); card.querySelector('.au').innerHTML = '<p class="soft">Recording deleted.</p>';
    };
    if (window.AIExaminer?.attach) await window.AIExaminer.attach(card, a.id);
  }

  async function summary(sid) {
    const session = await Store.get('sessions', sid);
    const list = (await Store.all('attempts')).filter(a => a.sessionId === sid).sort((a, b) => a.at - b.at);
    const words = list.reduce((s, a) => s + Analysis.words(a.transcript).length, 0);
    const timed = list.filter(a => Analysis.words(a.transcript).length);
    const secs = timed.reduce((s, a) => s + a.duration, 0);
    app.innerHTML = `<h1>Session summary</h1><p class="soft">${esc(session?.title || '')}</p>
      <div class="card stats"><div><b>${list.length}</b>answers</div><div><b>${Math.round(list.reduce((s, a) => s + a.duration, 0))} s</b>speaking</div><div><b>${words}</b>words</div><div><b>${secs >= 3 ? Math.round(words / secs * 60) : '–'}</b>words per minute</div></div>
      <p>Listen to each answer and correct transcript errors. ${session?.mode === 'exam' ? 'When all three parts are ready, generate your complete mock-exam assessment below.' : 'Use AI coaching on individual answers to improve your speaking.'}</p><p class="row"><button id="dl" class="ghost">Download the full script</button>${session?.mode === 'exam' ? '<button id="exam-ai">Assess my complete exam</button>' : ''}</p><div id="exam-report"></div><div id="cards"></div>`;
    $('dl').onclick = async () => {
      const now = (await Store.all('attempts')).filter(a => a.sessionId === sid).sort((a, b) => a.at - b.at);
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([now.map((a, i) => `${i + 1}. ${a.question}\n${a.transcript || '(no script)'}\n`).join('\n')], { type: 'text/plain' }));
      link.download = 'speaking-script.txt'; link.click();
    };
    if (session?.mode === 'exam') {
      const b = $('exam-ai'), report = $('exam-report');
      if (session.aiExamAssessment) { report.innerHTML = window.AIExaminer.render(session.aiExamAssessment); b.textContent = 'Reassess complete exam'; }
      b.onclick = async () => {
        const current = (await Store.all('attempts')).filter(a => a.sessionId === sid).sort((a,b) => a.at-b.at);
        const answers = current.filter(a => [1,2,3].includes(Number(a.part)) && String(a.transcript||'').trim().length >= 8).map(a => ({part:a.part,question:a.question,transcript:a.transcript,duration:a.duration}));
        if (![1,2,3].every(p => answers.some(a => Number(a.part)===p))) { report.textContent = 'Please make sure transcripts from Parts 1, 2 and 3 are available and corrected first.'; return; }
        b.disabled=true; b.textContent='Assessing complete exam…'; report.textContent='Reviewing your performance across all three parts…';
        try {
          const res=await Cloud.api('assess-exam',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({answers})});
          const data=await res.json(); if(!res.ok||!data.assessment)throw new Error(data.error||'Assessment failed.');
          session.aiExamAssessment=data.assessment; await Store.put('sessions',session); report.innerHTML=window.AIExaminer.render(data.assessment); b.textContent='Reassess complete exam';
        } catch(e) { report.textContent=e.message||'Could not assess this exam.'; b.textContent='Try exam assessment again'; }
        finally { b.disabled=false; }
      };
    }
    for (const a of list) await attemptCard($('cards'), a.id);
  }

  function chart(title, pts, min, max) {
    if (pts.length < 2) return `<div class="card"><h3>${title}</h3><p class="soft">Appears after two sessions with data.</p></div>`;
    const x = i => 34 + i * (350 / (pts.length - 1)), y = v => 130 - (Math.min(max, Math.max(min, v)) - min) / (max - min) * 115;
    return `<div class="card"><h3>${title}</h3><svg class="chart" viewBox="0 0 400 150" role="img" aria-label="${title}">
      ${[min, (min + max) / 2, max].map(v => `<line x1="34" x2="384" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="4" y="${y(v) + 4}">${v}</text>`).join('')}
      <polyline fill="none" stroke="var(--accent)" stroke-width="2.5" points="${pts.map((p, i) => x(i) + ',' + y(p.v)).join(' ')}"/>
      ${pts.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.v)}" r="3.5" fill="var(--accent)"><title>${new Date(p.at).toLocaleDateString()}: ${p.v}</title></circle>`).join('')}
      <text x="34" y="147">${new Date(pts[0].at).toLocaleDateString()}</text><text x="384" y="147" text-anchor="end">${new Date(pts[pts.length - 1].at).toLocaleDateString()}</text></svg></div>`;
  }

  async function aiExaminer() {
    const attempts = (await Store.all('attempts')).sort((a, b) => b.at - a.at);
    const assessed = attempts.filter(a => a.aiAssessment).length;
    app.innerHTML = `<section class="hero"><h1>AI Speaking Examiner</h1>
      <p>Get structured feedback on your saved answers: fluency, vocabulary, grammar, corrections, a stronger version, and a personal practice plan.</p>
      <p class="soft">For IELTS Parts 1–3, bands are provisional estimates. For Free Speech, the AI gives practice feedback without an IELTS band. Pronunciation requires audio analysis and is not scored yet.</p>
      <div class="row"><div><b>${attempts.length}</b><br><span class="soft">saved answers</span></div><div><b>${assessed}</b><br><span class="soft">AI reviews</span></div><div><b>${attempts.length - assessed}</b><br><span class="soft">ready to review</span></div></div></section>
      ${Cloud.user ? '' : '<div class="card alert">Sign in first to request AI feedback and save your reports to your account. <a href="#/account">Sign in</a>.</div>'}
      <h2>Your speaking answers</h2><div id="ai-cards"></div>
      ${attempts.length ? '' : '<div class="card">No saved answers yet. <a href="#/practice">Start speaking practice</a>, then return here for feedback.</div>'}`;
    for (const a of attempts) await attemptCard($('ai-cards'), a.id);
  }

  async function history() {
    const attempts = await Store.all('attempts');
    const sessions = (await Store.all('sessions')).sort((a, b) => b.at - a.at)
      .map(s => ({ ...s, list: attempts.filter(a => a.sessionId === s.id) })).filter(s => s.list.length);
    const avg = v => v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10 : null;
    const series = f => [...sessions].reverse().map(s => ({ at: s.at, v: avg(s.list.map(f).filter(n => n != null)) })).filter(p => p.v != null).slice(-20);
    const count = {};
    attempts.forEach(a => Analysis.CRITERIA.forEach(c => c.checks.forEach((t, i) => { if (a.checks[c.key + i]) count[t] = (count[t] || 0) + 1; })));
    const top = Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 5);
    app.innerHTML = `<h1>History and progress</h1>${stats(attempts)}
      <div class="grid">${chart('Self-rated band', series(a => Analysis.selfBand(a.bands)), 1, 9)}${chart('Words per minute', series(a => Analysis.measures(a.transcript, a.duration).wpm), 0, 220)}</div>
      <h2>Your most frequent problems</h2><div class="card">${top.length ? `<ul>${top.map(t => `<li>${t[0]} (${t[1]})</li>`).join('')}</ul>` : '<span class="soft">Tick problems in your self-evaluations to see patterns here.</span>'}</div>
      <h2>Sessions</h2>${sessions.length ? `<ul class="list card">${sessions.map(s => `<li><span>${esc(s.title)}<br><span class="soft">${new Date(s.at).toLocaleString()}, ${s.list.length} answers</span></span><a class="btn small ghost" href="#/summary/${s.id}">Review</a></li>`).join('')}</ul>` : '<div class="card">No sessions yet. <a href="#/exam">Take a speaking test</a> or <a href="#/practice">practise one part</a>.</div>'}`;
  }

  async function settings() {
    const s = Store.settings();
    const num = (k, t) => `<label>${t}<input type="number" id="${k}" min="5" max="600" value="${s[k]}"></label>`;
    const box = (k, t) => `<p><label class="inline"><input type="checkbox" id="${k}" ${s[k] ? 'checked' : ''}>${t}</label></p>`;
    app.innerHTML = `<h1>Settings</h1><div class="card"><h3>Practice timing in seconds</h3><p class="soft">The full speaking test always uses standard timing.</p>
      <div class="row">${num('p1', 'Part 1 answer')}${num('prep', 'Part 2 preparation')}${num('p2', 'Part 2 speaking')}${num('p3', 'Part 3 answer')}</div></div>
      <div class="card"><h3>Examiner voice</h3>${box('voice', 'Read questions aloud')}
      <div class="row"><label>Voice<select id="voiceName"></select></label><label>Speed<select id="rate">${opts([[0.85, 'Slow'], [0.95, 'Natural'], [1.05, 'Brisk']], s.rate)}</select></label><button id="hear" class="ghost">Hear it</button></div>
      <p class="soft">Recorded examiner audio is used when the site has it. The list above is the backup voice from your device. Microsoft Edge has the most human ones (names with “Natural”). In Chrome, try “Google UK English Female”.</p></div>
      <div class="card">${box('record', 'Save audio recordings')}${box('transcribe', 'Write a script of my answers')}<p class="soft">Some Android phones cannot do both at once. If the script stays empty, run the <a href="#/mic">mic test</a>.</p>${box('pauseReview', 'In practice, stop after each answer so I can review it')}
      <label>Transcript accent<select id="lang">${opts([['en-GB', 'British English'], ['en-US', 'American English'], ['en-AU', 'Australian English'], ['en-IN', 'Indian English']], s.lang)}</select></label></div>
      <p class="row"><button id="reset" class="ghost">Restore defaults</button><button id="export" class="ghost">Export history (no audio)</button><button id="wipe" class="danger">Delete all my data</button></p>
      <p class="soft">${Cloud.user ? 'Your progress is saved in your account.' : 'Without an account, everything stays in this browser only.'}</p>`;
    const fillVoices = () => { const list = Voice.list(); if ($('voiceName')) $('voiceName').innerHTML = opts([['', 'Best available' + (list[0] ? ' (' + list[0].name + ')' : '')], ...list.map(v => [v.name, v.name + ' · ' + v.lang])], Store.settings().voiceName); };
    fillVoices(); Voice.onChange(fillVoices);
    $('hear').onclick = () => { Voice.unlock(); Voice.speak([PHRASES.hello]); };
    app.onchange = e => {
      const k = e.target.id;
      if (!(k in Store.DEFAULTS)) return;
      const v = e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'number' ? Math.min(600, Math.max(5, Number(e.target.value) || Store.DEFAULTS[k])) : e.target.value;
      if (e.target.type === 'number') e.target.value = v;
      Store.saveSettings({ ...Store.settings(), [k]: k === 'rate' ? Number(v) : v });
    };
    $('reset').onclick = () => { Store.saveSettings(Store.DEFAULTS); settings(); };
    $('export').onclick = async () => {
      const data = JSON.stringify({ sessions: await Store.all('sessions'), attempts: await Store.all('attempts') }, null, 1);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = 'ielts-history.json'; a.click();
    };
    $('wipe').onclick = async () => { if (confirm('Delete every recording and all history? This cannot be undone.')) { await Store.clear(); location.hash = '#/'; } };
  }

  function micTest() {
    app.innerHTML = `<h1>Mic test</h1><div class="card"><p>Press the button, say a sentence in English, and wait six seconds.</p><button id="t">Test my microphone</button>
      <div class="script"><b>Script</b><div id="tw"></div></div><div id="out"></div></div>
      <div class="card"><p class="soft">Page address type: <b>${esc(location.protocol)}</b>. Secure: <b>${window.isSecureContext ? 'yes' : 'no'}</b>. Recording supported: <b>${Mic.canRecord ? 'yes' : 'no'}</b>. Script supported: <b>${Mic.canTranscribe ? 'yes' : 'no'}</b>.</p></div>`;
    $('t').onclick = async () => {
      const btn = $('t'), out = $('out'), s = Store.settings();
      btn.disabled = true; out.textContent = 'Listening…'; $('tw').textContent = '';
      if (s.record && !await Mic.request()) { out.textContent = 'Microphone ' + Mic.status + '.'; btn.disabled = false; return; }
      const server = location.protocol.startsWith('http') && s.record && s.transcribe;
      const take = new Take({ transcribe: s.transcribe && !server, lang: s.lang, onText: t => { if ($('tw')) $('tw').textContent = t; } });
      take.start();
      await new Promise(f => setTimeout(f, 6000));
      const r = await take.stop();
      Mic.release();
      if (server && r.blob) {
        try { r.transcript = (await (await Cloud.api('transcribe', { method: 'POST', body: r.blob })).json()).text; r.tStatus = r.transcript ? 'ok' : 'empty'; }
        catch (e) { r.tStatus = 'failed'; r.tError = e.message; }
      }
      if (!out.isConnected) return;
      btn.disabled = false;
      out.innerHTML = `<p>Audio: <b>${r.blob ? 'recorded. Play it and check you can hear yourself' : s.record ? 'nothing was recorded' : 'turned off in Settings'}</b></p><p>Script: <b>${esc(r.transcript ? 'working' : r.tStatus + (r.tError ? ' (' + r.tError + ')' : ''))}</b></p>`;
      $('tw').textContent = r.transcript;
      if (r.blob) { const url = URL.createObjectURL(r.blob); urls.push(url); out.insertAdjacentHTML('beforeend', `<audio controls src="${url}"></audio>`); }
    };
  }

  function account() {
    if (Cloud.user) {
      app.innerHTML = `<h1>Your account</h1><div class="card"><p>Signed in as <b>${esc(Cloud.user)}</b>.</p>
        <p class="soft">${Cloud.waiting ? Cloud.waiting + ' changes are waiting to upload.' : 'All progress is saved online.'}</p><button id="out" class="ghost">Sign out</button></div>`;
      $('out').onclick = async () => { if (await Cloud.signOut()) account(); };
      return;
    }
    app.innerHTML = `<h1>Save your progress</h1><form class="card" id="f" style="max-width:420px">
      <p><label>Email or username<input id="u" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" required></label></p>
      <p><label>Password<input id="pw" type="password" autocomplete="current-password" minlength="6" required></label></p>
      <p><label>Class code (only if your teacher gave you one)<input id="code"></label></p>
      <div class="row"><button name="login">Sign in</button><button name="register" class="ghost">Create account</button></div>
      <p id="msg" class="soft" role="status"></p><p class="soft">There is no password reset, so write yours down. The site owner can see your username and how much you practise.</p></form>`;
    $('f').onsubmit = async e => {
      e.preventDefault();
      const mode = e.submitter?.name || 'login';
      $('msg').textContent = 'Please wait…';
      try { await Cloud.signIn(mode, $('u').value, $('pw').value, $('code').value); account(); }
      catch (err) { if ($('msg')) $('msg').textContent = err.message; }
    };
  }

  const ROUTES = { '': home, free, account, mic: micTest, practice, exam, random, topics: topicsView, weak, history, ai: aiExaminer, settings, summary, vocabulary: Learning.vocabPage, profile: Learning.profilePage, reading: async id => id ? ReadingRoom.open(id) : ReadingRoom.page() };
  let chain = Promise.resolve();
  function route() {
    const [name = '', ...args] = location.hash.slice(2).split('/').map(decodeURIComponent);
    if (name === 'session' && Session.active) { app.onchange = null; return mark(name); }
    if (Session.active) Session.leave();
    chain = chain.then(async () => {
      app.onchange = null;
      urls.forEach(u => URL.revokeObjectURL(u)); urls = [];
      mark(name);
      await (ROUTES[name] || home)(...args);
      window.scrollTo(0, 0);
    }).catch(e => { console.error(e); app.innerHTML = '<div class="card alert">This screen could not load. Reload the page and try again.</div>'; });
  }
  const mark = name => document.querySelectorAll('nav a').forEach(a => a.getAttribute('href') === '#/' + name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));

  window.Views = { attemptCard };
  window.addEventListener('synced', () => { if (Cloud.user && ['', '#/', '#/history', '#/weak'].includes(location.hash)) route(); });
  window.addEventListener('hashchange', route);
  route();
})();
