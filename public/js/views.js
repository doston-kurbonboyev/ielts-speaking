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

  const ph = (cls, title, text, art) => `<section class="ph ${cls}"><div><h1>${title}</h1><p>${text}</p></div>${art || ''}</section>`;
  const dayKey = t => { const d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  const getP = async () => (await Store.get('learning', 'profile')) || { id: 'profile' };
  const timeAgo = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
  const bandAvg = list => { const v = list.map(x => Analysis.selfBand(x.bands)).filter(Boolean); return v.length ? Math.round(v.reduce((x, y) => x + y, 0) / v.length * 10) / 10 : null; };

  async function home() {
    const a = (await Store.all('attempts')).sort((x, y) => x.at - y.at), p = await getP();
    const h = new Date().getHours(), name = Cloud.user ? ', ' + esc(Cloud.user.split('@')[0]) : '';
    const greet = h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    const today = a.filter(x => dayKey(x.at) === dayKey(Date.now())).length, goalN = p.goal || 5;
    const week = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); return { l: d.toLocaleDateString(undefined, { weekday: 'narrow' }), n: a.filter(x => dayKey(x.at) === dayKey(d)).length }; });
    const mx = Math.max(1, ...week.map(x => x.n));
    const answered = new Set(a.map(x => x.qid)), pct = Math.round(answered.size / ALL.length * 100);
    const band = bandAvg(a), target = p.target || 7;
    const mins = Math.round(a.reduce((s, x) => s + x.duration, 0) / 60);
    const byTopic = {}; a.forEach(x => { (byTopic[x.topic] = byTopic[x.topic] || new Set()).add(x.qid); });
    const tp = Object.entries(byTopic).sort((x, y) => y[1].size - x[1].size).slice(0, 4).map(([t, set]) => { const tot = ALL.filter(q => q.topic === t).length; return { t, n: set.size, tot }; });
    const latest = new Map(); a.forEach(x => latest.set(x.qid, x)); const weakN = [...latest.values()].filter(x => x.flagged || x.incomplete).length;
    const sessions = (await Store.all('sessions')).sort((x, y) => y.at - x.at), last = sessions[0];
    const daily = a.some(x => x.mode === 'daily' && dayKey(x.at) === dayKey(Date.now()));
    const goals = [[`Answer ${goalN} questions today`, today >= goalN], ['Speak for 5 minutes today', a.filter(x => dayKey(x.at) === dayKey(Date.now())).reduce((s, x) => s + x.duration, 0) >= 300], ['Finish the daily challenge', daily]];
    const ck = Art.icon('check', 14);
    app.innerHTML = `<section class="hero"><div><h1>${greet}${name}.<br>Let us find your <em>speaking voice</em></h1>
      <p>${BANK[1].length + BANK[2].length + BANK[3].length + BANK[4].length} real questions, a patient examiner and a place to see yourself improve.</p>
      <p class="row"><a class="btn" href="#/practice">Start practising</a>${last ? `<a class="btn glass" href="#/summary/${last.id}">Review last session</a>` : ''}<a class="btn glass" href="#/exam">Full mock exam</a></p></div>
      <div class="hero-art">${Art.hero()}</div></section>
      <div class="dash">
        <div class="card s4"><h3>Overall progress</h3><div class="ring2" style="--p:${pct / 100}"><b><span data-count="${pct}">0</span>%</b></div><p class="soft" style="text-align:center;margin:0">${answered.size} of ${ALL.length} questions answered</p></div>
        <div class="card s4"><h3>Target band</h3><p style="font:700 3rem/1 var(--display);margin:.1em 0" class="counting">${target.toFixed(1)}</p>
          <label>Your target<select id="target">${[5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9].map(v => `<option ${v === target ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
          <p class="soft" style="margin:.7em 0 0">${band ? `Your own ratings average <b>${band}</b>. These are self-ratings, not an official score.` : 'Rate your answers after a session and your own average appears here.'}</p></div>
        <div class="card s4"><h3>This week</h3><div class="bars" role="img" aria-label="Answers per day this week">${week.map(x => `<span title="${x.n} answers"><i style="height:${Math.max(4, x.n / mx * 100)}%"></i>${x.l}</span>`).join('')}</div></div>
        <div class="stats s12" style="grid-column:span 12"><div><b data-count="${a.length}">0</b>answers recorded</div><div><b data-count="${mins}">0</b>minutes spoken</div><div><b data-count="${streak(a)}">0</b>day streak</div><div><b data-count="${weakN}">0</b>to revisit</div></div>
        <div class="card s5"><h3>Daily goals</h3>${goals.map(g => `<div class="goal ${g[1] ? 'done' : ''}"><span class="ck">${g[1] ? ck : ''}</span>${g[0]}</div>`).join('')}<p style="margin:12px 0 0"><a class="btn small" href="#/daily">Daily challenge</a></p></div>
        <div class="card s7"><h3>Topic progress</h3>${tp.length ? tp.map(x => `<div class="skill"><span>${esc(x.t)}</span><div class="meter"><i style="width:${Math.min(100, x.n / x.tot * 100)}%"></i></div><b>${x.n}/${x.tot}</b></div>`).join('') : Art.empty('Answer a few questions and your topics appear here.')}</div>
        <div class="card s6"><h3>Recent activity</h3>${a.length ? a.slice(-5).reverse().map(x => `<div class="act"><span class="dot"></span><div><span>${esc(x.question)}</span><small class="soft">${partName(x.part)}, ${esc(x.topic)}, ${timeAgo(x.at)}</small></div></div>`).join('') : Art.empty('Nothing yet. Your first answer starts the story.')}</div>
        <div class="card s6"><h3>Weak spots</h3>${weakN ? `<p>${weakN} answers are flagged or were cut short.</p><a class="btn small" href="#/weak">Open the improvement centre</a>` : '<p class="soft">Nothing flagged. Mark difficult answers while you review and they will be collected here.</p>'}
          <h3 style="margin-top:18px">Reading room</h3><div class="chips">${READING_ARTICLES.slice(0, 3).map(r => `<a class="chip" href="#/reading/${r.id}">${esc(r.title)}</a>`).join('')}</div></div>
      </div>
      ${Store.persistent ? '' : '<div class="card alert">This browser is blocking storage, so recordings will be lost when you close the page. Leave private browsing to keep them.</div>'}`;
    $('target').onchange = async e => { const q = await getP(); q.target = Number(e.target.value); await Store.put('learning', { ...q, id: 'profile', updated: Date.now() }); home(); };
  }

  async function daily() {
    const seed = [...dayKey(Date.now())].reduce((x, c) => (x * 31 + c.charCodeAt(0)) >>> 0, 7);
    let r = seed; const rnd = () => (r = (r * 1664525 + 1013904223) >>> 0) / 4294967296;
    const pick = (list, n) => { const c = [...list], out = []; while (out.length < n && c.length) out.push(c.splice(rnd() * c.length | 0, 1)[0]); return out; };
    Session.start([...pick(BANK[1], 3), ...pick(BANK[2], 1), ...pick(BANK[3], 2)], { mode: 'daily', title: 'Daily challenge' });
  }

  function free() {
    const cats = [...new Set(BANK[4].map(q => q.topic))];
    app.innerHTML = `${ph('c3', 'Free speech', 'Not an IELTS task. Just talk. Each mood has its own timer, from quick 10 second reactions to 45 second deep thinking.', Art.headphones())}
      <div class="card surprise"><h2>Surprise me</h2><p>Random moods, random questions, and the right timer for each one.</p>
      <div class="row"><label>Questions<select id="count">${opts([[5, '5'], [10, '10'], [20, '20']], 10)}</select></label><button id="mix" class="sun">Start talking</button></div></div>
      <h2>Or choose a mood</h2><div class="grid">${cats.map((c, i) => `<button class="card mood" data-i="${i}">${moodArt(c)}<span class="mb"><b>${esc(c)}</b><span>${esc(MOODS[c].tip)}</span><span class="tm">${MOODS[c].time} seconds per answer</span><small>${BANK[4].filter(q => q.topic === c).length} questions</small></span></button>`).join('')}</div>`;
    const go = async (pool, title) => Session.start(await fresh(pool, Number($('count').value)), { mode: 'free', title });
    $('mix').onclick = () => go(BANK[4], 'Free speech: surprise mix');
    app.querySelectorAll('.mood').forEach(b => b.onclick = () => go(BANK[4].filter(q => q.topic === cats[b.dataset.i]), 'Free speech: ' + cats[b.dataset.i]));
  }

  function practice(presetPart, presetTopic) {
    const E = Session.EXAM;
    if (!presetPart) {
      app.innerHTML = `${ph('c1', 'Practice centre', 'Three parts, three different skills. Timers follow the real test and cannot be changed.', Art.mic())}
        <div class="parts">
          <a class="part p1c" href="#/practice/1">${Art.headphones()}<h3>Part 1</h3><p>Familiar questions about you, your home and your life.</p><div class="t"><span>${E.p1} s per answer</span><span>${BANK[1].length} questions</span></div></a>
          <a class="part p2c" href="#/practice/2">${Art.book('#ffc08a', '#ff6b4a')}<h3>Part 2</h3><p>One cue card. Prepare quietly, then speak at length.</p><div class="t"><span>${E.prep} s prep</span><span>${E.p2} s speaking</span><span>${BANK[2].length} cards</span></div></a>
          <a class="part p3c" href="#/practice/3">${Art.trophy()}<h3>Part 3</h3><p>Abstract discussion: opinions, causes and comparisons.</p><div class="t"><span>${E.p3} s per answer</span><span>${BANK[3].length} questions</span></div></a>
        </div>
        <h2>Practice modes</h2><div class="modes">
          <a href="#/topics">${Art.icon('grid')}Topic-based<small>Pick a theme and practise all three parts</small></a>
          <a href="#/random">${Art.icon('shuffle')}Random<small>Mixed questions, new ones first</small></a>
          <a href="#/practice/1">${Art.icon('chart')}By difficulty<small>Easy, intermediate or advanced</small></a>
          <a href="#/weak">${Art.icon('target')}Weakness-based<small>Questions you flagged or cut short</small></a>
          <a href="#/daily">${Art.icon('flame')}Daily challenge<small>Six fresh questions, the same for everyone today</small></a>
        </div>`;
      return;
    }
    let part = Number(presetPart) || 1;
    app.innerHTML = `${ph('c' + (part === 1 ? 1 : part === 2 ? 3 : 4), 'Part ' + part + ' practice', part === 2 ? `${E.prep} seconds to prepare, ${E.p2} seconds to speak.` : `${part === 1 ? E.p1 : E.p3} seconds per answer.`, part === 2 ? Art.book('#ffc08a', '#ff6b4a') : part === 1 ? Art.headphones() : Art.trophy())}<p><a href="#/practice">All parts</a></p><div class="card"><div class="row">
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
    app.innerHTML = `${ph('c2', 'Full mock exam', 'A calm, distraction-free test from welcome to review.', Art.trophy())}<div class="card">
      <p>Up to about 20 minutes, in the order of the real test. Standard timing is fixed.</p>
      <ul><li><b>Part 1:</b> 12 questions on three familiar topics, ${Session.EXAM.p1} seconds each.</li><li><b>Part 2:</b> one cue card, 1 minute to prepare and 2 minutes to speak.</li><li><b>Part 3:</b> 5 discussion questions linked to your cue card, ${Session.EXAM.p3} seconds each.</li></ul>
      <p class="soft">The timer cannot be paused. Find a quiet room and use headphones if you can, so the examiner's voice is not recorded.</p>
      <button id="go">Prepare the test</button></div>`;
    $('go').onclick = async () => Session.start(await buildExam(), { mode: 'exam', title: 'Full speaking test' });
  }

  function random() {
    app.innerHTML = `${ph('c5', 'Random practice', 'Mixed questions. The ones you have never answered come first.', Art.icon('shuffle', 56))}<div class="card"><div class="row">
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

  const CATS = [
    { k: 'tech', name: 'Technology and AI', c: ['#4b2fd0', '#12a8c9'], re: /technolog|phones|social media|media|digital/i, vocab: ['Technology', 'Media and Entertainment'] },
    { k: 'env', name: 'Environment and Climate', c: ['#0f7a5c', '#2a8fe8'], re: /environment|weather|animals|gardens|nature|noise/i, vocab: ['Environment and Nature', 'Weather and Seasons'] },
    { k: 'urban', name: 'Urbanization and Transport', c: ['#2a4fc0', '#7957ff'], re: /transport|hometown|accommodation|public places|urban|travel|neighbo|places/i, vocab: ['Hometown and Places', 'Transport and Cities', 'Housing and Home', 'Travel and Holidays'] },
    { k: 'edu', name: 'Education', c: ['#d8693b', '#c93a7a'], re: /educat|work and stud|books|learning|language|memory|time management|work and amb|employment/i, vocab: ['Education and Learning', 'Work and Study'] },
    { k: 'society', name: 'Society and Government', c: ['#5b2fe0', '#a24dd8'], re: /society|government|volunteer|culture|generations|economics|money|globali|festivals|celebrations|museums|relationships|family|friend|gifts|teamwork/i, vocab: ['Society and Government', 'Culture and Traditions', 'Family and Friends', 'Money and Shopping'] },
    { k: 'sci', name: 'Science and Innovation', c: ['#0f4a8a', '#48ddf5'], re: /science|health|sleep|fitness|psychology|wellbeing|games/i, vocab: ['Science and Innovation', 'Health and Fitness'] },
    { k: 'talk', name: 'Giving Opinions and Linking Ideas', c: ['#e0568a', '#ff8a3d'], re: /decisions|plans|achievements|experiences|situations|people|objects|events|memories|future|childhood|daily routine/i, vocab: ['Giving Opinions and Linking Ideas', 'Feelings and Personality'] },
    { k: 'life', name: 'Everyday Life', c: ['#3b6fe0', '#1fa8c9'], re: /./, vocab: ['Food and Cooking', 'Hobbies and Free Time'] }
  ];
  async function topicsView() {
    const attempts = await Store.all('attempts'), done = new Set(attempts.map(x => x.qid));
    const cats = CATS.map(c => ({ ...c, topics: {} }));
    [1, 2, 3].forEach(p => topics(p).forEach(t => { const c = cats.find(x => x.re.test(t)); (c.topics[t] = c.topics[t] || []).push(p); }));
    app.innerHTML = `${ph('c1', 'Topic library', 'Every question grouped into themes, with the vocabulary you need for each.', Art.book())}
      <div class="cats">${cats.map((c, i) => {
        const names = Object.keys(c.topics), qs = ALL.filter(q => q.part < 4 && names.includes(q.topic)), got = qs.filter(q => done.has(q.id)).length;
        const words = VOCAB.filter(v => c.vocab.includes(v.topic)), chips = words.filter((_, j) => j % Math.ceil(words.length / 4) === 0).slice(0, 4);
        return `<article class="cat">${Art.scene(c.k, c.c[0], c.c[1])}<div class="bd"><h3>${c.name}</h3>
          <div class="nums"><span><b>${qs.length}</b> questions</span><span><b>${words.length}</b> phrases</span><span><b>${names.length}</b> topics</span></div>
          <div class="meter" title="${got} answered"><i style="width:${qs.length ? got / qs.length * 100 : 0}%"></i></div>
          <div class="chips">${chips.map(w => `<span class="chip">${esc(w.term)}</span>`).join('')}</div>
          <div class="acts">${[1, 2, 3].map(p => `<button class="small" data-c="${i}" data-p="${p}">Part ${p}</button>`).join('')}<a class="btn small ghost" href="#/vocabulary/${encodeURIComponent(c.vocab[0])}">Vocabulary</a></div>
          <details><summary class="soft">All ${names.length} topics</summary><div class="chips" style="margin-top:8px">${names.map(t => c.topics[t].map(p => `<button class="small ghost" data-t="${esc(t)}" data-p="${p}">${esc(t)} P${p}</button>`).join('')).join('')}</div></details></div></article>`; }).join('')}</div>`;
    app.onclick = async e => {
      const b = e.target.closest('button[data-p]'); if (!b) return;
      const p = Number(b.dataset.p);
      if (b.dataset.t) return Session.start(BANK[p].filter(q => q.topic === b.dataset.t), { mode: 'topic', title: `Part ${p}: ${b.dataset.t}` });
      const c = cats[b.dataset.c], pool = BANK[p].filter(q => Object.keys(c.topics).includes(q.topic));
      Session.start(await fresh(pool, p === 2 ? 2 : 8), { mode: 'topic', title: `${c.name}: Part ${p}` });
    };
  }

  // A question stays on the list while its most recent attempt is flagged or incomplete.
  async function weak() {
    const all = (await Store.all('attempts')).sort((a, b) => a.at - b.at), latest = new Map();
    all.forEach(a => latest.set(a.qid, a));
    const bad = [...latest.values()].filter(a => (a.flagged || a.incomplete) && BYID.has(a.qid)).reverse();
    const crit = Analysis.CRITERIA.map(c => { const v = all.map(a => Number(a.bands && a.bands[c.key])).filter(n => n >= 1); const probs = {}; c.checks.forEach((t, i) => { const n = all.filter(a => a.checks && a.checks[c.key + i]).length; if (n) probs[t] = n; }); return { ...c, avg: v.length ? v.reduce((x, y) => x + y, 0) / v.length : null, n: v.length, probs: Object.entries(probs).sort((x, y) => y[1] - x[1]) }; });
    const rated = crit.filter(c => c.avg != null), lowest = [...rated].sort((x, y) => x.avg - y.avg)[0];
    const FIX = { fc: ['Use more linking phrases and finish every answer with a reason or an example.', '#/vocabulary/Giving%20Opinions%20and%20Linking%20Ideas', 'Linking phrases'], lr: ['Learn two or three phrases from one topic each day and use them in your next answer.', '#/vocabulary', 'Vocabulary lab'], gr: ['Choose one structure and use it three times in your next session.', '#/vocabulary', 'Grammar for speaking'], pr: ['Record yourself, listen back, and repeat the words that sounded unclear.', '#/mic', 'Mic test'] };
    const series = f => { const by = new Map(); all.forEach(a => { const v = f(a); if (v != null) { const k = a.sessionId; (by.get(k) || by.set(k, { at: a.at, v: [] }).get(k)).v.push(v); } }); return [...by.values()].map(x => ({ at: x.at, v: Math.round(x.v.reduce((p, q) => p + q, 0) / x.v.length * 10) / 10 })).slice(-20); };
    app.innerHTML = `${ph('c4', 'Improvement centre', 'Your own ratings and flags, turned into a plan. Nothing here is invented: it appears when you rate your answers.', Art.trophy())}
      <div class="grid">${crit.map(c => `<div class="card"><h3>${c.name}</h3>${c.avg != null ? `<p style="font:700 2.2rem/1 var(--display);margin:.1em 0">${(Math.round(c.avg * 10) / 10).toFixed(1)}</p><div class="meter"><i style="width:${c.avg / 9 * 100}%"></i></div><p class="soft">Average of ${c.n} self-ratings</p>` : '<p class="soft">Not rated yet. Rate this criterion after an answer.</p>'}
        ${c.probs.length ? `<p class="soft" style="margin:0"><b>Most ticked:</b> ${esc(c.probs[0][0])} (${c.probs[0][1]})</p>` : ''}</div>`).join('')}</div>
      ${lowest ? `<div class="card" style="margin-top:16px"><h3>Where to focus</h3><p>Your lowest self-rating is <b>${lowest.name}</b>. ${FIX[lowest.key][0]} <a href="${FIX[lowest.key][1]}">${FIX[lowest.key][2]}</a></p></div>` : ''}
      <div class="grid" style="margin-top:16px">${chart('Self-rated band over time', series(a => Analysis.selfBand(a.bands)), 1, 9)}${chart('Words per minute', series(a => Analysis.measures(a.transcript, a.duration).wpm), 0, 220)}</div>
      <h2>Flagged answers</h2>${bad.length ? `<p><button id="all">Practise all ${bad.length}</button></p><ul class="list card">${bad.map(a => `<li><span>${esc(a.question)}<br><span class="soft">${partName(a.part)}, ${esc(a.topic)}${a.incomplete ? ', incomplete' : ''}</span></span><button class="small ghost" data-q="${a.qid}">Practise</button></li>`).join('')}</ul>` : `<div class="card">${Art.empty('Nothing flagged. Tick "Difficult, revisit" when reviewing an answer and it will wait here.')}</div>`}`;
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
    app.innerHTML = `${ph('c5', 'Session summary', esc(session?.title || ''), Art.trophy())}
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
    app.innerHTML = `<section class="ph c2"><div><h1>AI Speaking Examiner</h1>
      <p>Get structured feedback on your saved answers: fluency, vocabulary, grammar, corrections, a stronger version, and a personal practice plan.</p></div></section>
      <p class="soft">For IELTS Parts 1–3, bands are provisional estimates. For Free Speech, the AI gives practice feedback without an IELTS band. Pronunciation requires audio analysis and is not scored yet.</p>
      <div class="stats"><div><b>${attempts.length}</b><br><span class="soft">saved answers</span></div><div><b>${assessed}</b><br><span class="soft">AI reviews</span></div><div><b>${attempts.length - assessed}</b><br><span class="soft">ready to review</span></div></div></section>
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
    app.innerHTML = `${ph('c5', 'Practice history', 'Every session, with dates, length, parts and your own ratings.', Art.icon('clock', 56))}${stats(attempts)}
      <div class="grid">${chart('Self-rated band', series(a => Analysis.selfBand(a.bands)), 1, 9)}${chart('Words per minute', series(a => Analysis.measures(a.transcript, a.duration).wpm), 0, 220)}</div>
      <h2>Your most frequent problems</h2><div class="card">${top.length ? `<ul>${top.map(t => `<li>${t[0]} (${t[1]})</li>`).join('')}</ul>` : '<span class="soft">Tick problems in your self-evaluations to see patterns here.</span>'}</div>
      <h2>Timeline</h2>${sessions.length ? `<ol class="tl">${sessions.map(s => { const secs = Math.round(s.list.reduce((x, y) => x + y.duration, 0)), parts = [...new Set(s.list.map(x => x.part))].sort().map(partName).join(', '), bd = bandAvg(s.list), rec = s.list.filter(x => x.hasAudio).length;
        return `<li><div class="card" style="margin:0"><p style="margin:0 0 4px"><span class="tag">${s.mode === 'exam' ? 'Mock exam' : s.mode === 'free' ? 'Free speech' : 'Practice'}</span><span class="soft">${new Date(s.at).toLocaleString()}</span></p><h3 style="margin:0">${esc(s.title)}</h3>
        <p class="soft" style="margin:.3em 0 .6em">${parts}, ${s.list.length} answers, ${Math.floor(secs / 60)} min ${secs % 60} s, ${bd ? 'self band ' + bd : 'not rated'}, ${rec ? rec + ' recordings' : 'no recordings'}</p><a class="btn small ghost" href="#/summary/${s.id}">Review</a></div></li>`; }).join('')}</ol>` : `<div class="card">${Art.empty('No sessions yet.')}<p style="text-align:center"><a href="#/exam">Take a mock exam</a> or <a href="#/practice">practise one part</a>.</p></div>`}`;
  }

  function micTest() {
    app.innerHTML = `${ph('c2', 'Mic test', 'Check that you can be heard before an exam. Takes ten seconds.', '')}<div class="card"><div class="micstage" id="stage">${Art.mic()}<div>
      <h3>Say a sentence in English</h3><p class="soft">Press the button and speak for six seconds. Then play it back.</p><div id="mstate"><span class="tag">Ready</span></div>
      <p style="margin:10px 0">${Art.wave()}</p><button id="t">Test my microphone</button>
      <div class="script"><b>Script</b><div id="tw"></div></div><div id="out"></div></div></div></div>
      <div class="card"><h3>If it does not work</h3><ul class="soft"><li>Click the lock or microphone icon in the address bar and set Microphone to Allow.</li><li>On a phone, check that the browser is allowed to use the microphone in system settings.</li><li>Close other apps that use the microphone, such as calls.</li></ul>
      <p class="soft">Page type: <b>${esc(location.protocol)}</b>. Secure: <b>${window.isSecureContext ? 'yes' : 'no'}</b>. Recording supported: <b>${Mic.canRecord ? 'yes' : 'no'}</b>.</p></div>`;
    $('t').onclick = async () => {
      const btn = $('t'), out = $('out'), s = Store.settings();
      btn.disabled = true; out.textContent = ''; $('tw').textContent = ''; $('stage').classList.add('live'); $('mstate').innerHTML = '<span class="tag red">Listening</span>';
      if (s.record && !await Mic.request()) { out.innerHTML = '<p class="tag red">Microphone ' + esc(Mic.status) + '</p>'; $('stage').classList.remove('live'); $('mstate').innerHTML = '<span class="tag red">No access</span>'; btn.disabled = false; return; }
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
      btn.disabled = false; $('stage').classList.remove('live'); $('mstate').innerHTML = r.blob ? '<span class="tag" style="background:#3fd68f33">Microphone works</span>' : '<span class="tag red">Nothing recorded</span>';
      out.innerHTML = `<p>Audio: <b>${r.blob ? 'recorded. Play it and check you can hear yourself' : s.record ? 'nothing was recorded' : 'turned off'}</b></p><p>Script: <b>${esc(r.transcript ? 'working' : r.tStatus + (r.tError ? ' (' + r.tError + ')' : ''))}</b></p>`;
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

  const ROUTES = { '': home, free, account, mic: micTest, practice, exam, random, topics: topicsView, weak, history, ai: aiExaminer, summary, daily, vocabulary: Learning.vocabPage, reading: async id => id ? ReadingRoom.open(id) : ReadingRoom.page(), profile: Learning.profilePage };
  let chain = Promise.resolve();
  function route() {
    const [name = '', ...args] = location.hash.slice(2).split('/').map(decodeURIComponent);
    if (name === 'session' && Session.active) { app.onchange = null; return mark(name); }
    if (Session.active) Session.leave();
    chain = chain.then(async () => {
      app.onchange = null; app.onclick = null;
      urls.forEach(u => URL.revokeObjectURL(u)); urls = [];
      mark(name);
      await (ROUTES[name] || home)(...args);
      if (window.countUp) countUp(app);
      window.scrollTo(0, 0);
    }).catch(e => { console.error(e); app.innerHTML = '<div class="card alert">This screen could not load. Reload the page and try again.</div>'; });
  }
  const mark = name => document.querySelectorAll('nav a').forEach(a => a.getAttribute('href') === '#/' + name ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));

  window.Views = { attemptCard };
  window.addEventListener('synced', () => { if (Cloud.user && ['', '#/', '#/history', '#/weak'].includes(location.hash)) route(); });
  window.addEventListener('hashchange', route);
  route();
})();
