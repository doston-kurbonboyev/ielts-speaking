/* Pronunciation Lab.
   Honest by design: the clarity score only says how well a speech recogniser (Whisper) understood each word.
   It is not a phonetic or IELTS pronunciation score, and the AI coach says so too. */
(function () {
  const D = window.PRON, app = () => document.getElementById('app');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dayKey = t => { const d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  const shuffle = a => [...a].sort(() => Math.random() - .5);
  const seeded = (arr, n, seed) => {
    let s = [...seed].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
    const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    return arr.map(x => [r(), x]).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]);
  };
  const $ = id => document.getElementById(id);
  const head = (cls, title, text, art) => `<section class="ph ${cls}"><div><h1>${title}</h1><p>${text}</p></div>${art || ''}</section>`;
  const back = (to = '#/pronunciation', label = 'Back to the lab') => `<p><a class="btn small ghost" href="${to}">← ${label}</a></p>`;
  const CAVEAT = 'Clarity shows how well a speech recogniser understood each word. It is a useful practice signal, not a phonetic or official IELTS pronunciation score.';

  // ---- saved progress (inside the learning profile, so it syncs with the account) ----
  const getP = async () => {
    const p = Store.cleanProfile((await Store.get('learning', 'profile')) || { id: 'profile' });
    const q = p.pron = p.pron || {};
    q.log = q.log || []; q.hard = q.hard || {}; q.pairs = q.pairs || { right: 0, total: 0 }; q.confused = q.confused || {};
    return p;
  };
  const update = async fn => { const p = await getP(); fn(p.pron); p.pron.log = p.pron.log.slice(-300); await Store.put('learning', { ...p, id: 'profile', updated: Date.now() }); };

  // ---- voice ----
  function sayRate(text, rate) {
    const synth = window.speechSynthesis;
    if (!synth) return Promise.resolve();
    Voice.stop();
    return new Promise(done => {
      const u = new SpeechSynthesisUtterance(text), list = Voice.list(), s = Store.settings(), v = list.find(x => x.name === s.voiceName) || list[0];
      if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-GB';
      u.rate = rate; let f = false;
      const end = () => { if (!f) { f = true; done(); } };
      u.onend = u.onerror = end; setTimeout(end, 3000 + text.length * 170);
      synth.speak(u);
    });
  }
  const hear = (text, slow) => { Voice.unlock(); return slow ? sayRate(text, .62) : Voice.speak([text]); };

  // ---- recording and recognition ----
  const rec = {
    take: null,
    async start() {
      if (!await Mic.request()) throw new Error('Microphone ' + Mic.status);
      this.take = new Take({ transcribe: false, lang: 'en-GB' }); this.take.start();
    },
    async stop() { const t = this.take; this.take = null; if (!t) return null; const r = await t.stop(); Mic.release(); return r; },
    drop() { if (this.take) { this.take.stop(); this.take = null; } Voice.stop(); }
  };
  async function recognise(blob) {
    const res = await Cloud.api('transcribe', { method: 'POST', body: blob });
    return String((await res.json()).text || '').trim();
  }

  // ---- compare what was meant with what was heard ----
  const norm = w => w.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]/g, '');
  const toks = t => String(t).split(/\s+/).map(w => ({ raw: w, n: norm(w) })).filter(x => x.n);
  function align(target, heard) {
    const a = toks(target), b = toks(heard).map(x => x.n), m = a.length, n = b.length;
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) dp[i][j] = a[i - 1].n === b[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
    const at = new Array(m).fill(-1), used = new Array(n).fill(false);
    for (let i = m, j = n; i > 0 && j > 0;) {
      if (a[i - 1].n === b[j - 1]) { at[i - 1] = j - 1; used[j - 1] = true; i--; j--; } else if (dp[i - 1][j] >= dp[i][j - 1]) i--; else j--;
    }
    const words = a.map((x, k) => {
      if (at[k] >= 0) return { w: x.raw, n: x.n, state: 'ok' };
      let lo = 0, hi = n - 1;
      for (let p = k - 1; p >= 0; p--) if (at[p] >= 0) { lo = at[p] + 1; break; }
      for (let p = k + 1; p < m; p++) if (at[p] >= 0) { hi = at[p] - 1; break; }
      for (let j = lo; j <= hi; j++) if (!used[j]) { used[j] = true; return { w: x.raw, n: x.n, state: 'diff', heard: b[j] }; }
      return { w: x.raw, n: x.n, state: 'miss' };
    });
    return { words, score: m ? words.filter(w => w.state === 'ok').length / m : 0 };
  }
  const wordsView = r => `<p class="pl-words">${r.words.map(w => `<button class="pl-w ${w.state}" data-say="${esc(w.n)}" title="${w.state === 'ok' ? 'Heard clearly' : w.state === 'diff' ? 'Sounded like "' + esc(w.heard) + '"' : 'Not heard'}">${esc(w.w)}${w.state === 'diff' ? `<small>heard “${esc(w.heard)}”</small>` : ''}</button>`).join(' ')}</p>`;
  const ring = pct => `<div class="pl-ring" style="--p:${pct / 100}"><b>${pct}%</b><small>clarity</small></div>`;

  // ---- AI coach card ----
  async function askCoach(box, payload) {
    box.innerHTML = '<p class="soft">The coach is thinking…</p>';
    try {
      const res = await Cloud.api('pron-coach', { method: 'POST', body: JSON.stringify(payload), headers: { 'content-type': 'application/json' } });
      const c = (await res.json()).coach;
      box.innerHTML = `<div class="pl-coach"><span class="pl-kick">AI COACH</span><p>${esc(c.summary)}</p>
        ${c.focus.map(f => `<div class="pl-focus"><b>${esc(f.word)}</b><p>${esc(f.likely_issue)}</p><p class="how">${esc(f.how_to_fix)}</p></div>`).join('')}
        ${c.drill_sentences.length ? `<h4>Practise these</h4>${c.drill_sentences.map(s => `<button class="pl-drill" data-drill="${esc(s)}">${esc(s)}</button>`).join('')}` : ''}
        ${c.tip ? `<p class="pl-tip"><b>Tomorrow:</b> ${esc(c.tip)}</p>` : ''}<p class="soft small">The coach cannot hear you. It reasons from the words above.</p></div>`;
      box.querySelectorAll('[data-drill]').forEach(b => b.onclick = () => task({ title: 'Coach drill', mode: 'read', items: [...box.querySelectorAll('[data-drill]')].map(x => ({ text: x.dataset.drill })), exit: '#/pronunciation' }));
    } catch (e) {
      box.innerHTML = `<p class="soft">${e.status === 401 ? 'Sign in to use the AI coach.' : esc(e.message)} ${e.status === 401 ? '<a href="#/account">Sign in</a>' : ''}</p>`;
    }
  }

  // ---- the shared record-and-check engine ----
  function task({ title, items, mode, exit = '#/pronunciation', onDone, shadow }) {
    rec.drop();
    let i = 0; const results = [];
    const off = () => { rec.drop(); window.removeEventListener('hashchange', off); };
    window.addEventListener('hashchange', off);
    const show = () => {
      const it = items[i];
      app().innerHTML = `${back(exit, 'Leave this practice')}
        <div class="card pl-task"><p class="soft">${esc(title)} · ${i + 1} of ${items.length}</p><div class="meter"><i style="width:${i / items.length * 100}%"></i></div>
          ${it.prompt ? `<p class="pl-prompt">${esc(it.prompt)}</p>` : ''}
          <h2 class="pl-target" id="tg">${esc(it.text)}</h2>
          ${it.hint ? `<p class="pl-hint">${esc(it.hint)}</p>` : ''}
          <div class="pl-controls"><button id="l1" class="ghost">${Art.icon('play', 18)} Listen</button><button id="l2" class="ghost">Slow</button>
            <button id="rc" class="pl-rec">${shadow ? 'Shadow it' : 'Record'}</button></div>
          <p class="soft" id="st">${shadow ? 'Tap Shadow it. The model plays, then your microphone opens: say it straight after.' : 'Listen first, then record yourself saying it.'}</p>
          <div id="res"></div></div>`;
      const st = m => $('st').textContent = m;
      let live = false;
      $('l1').onclick = () => hear(it.text); $('l2').onclick = () => hear(it.text, true);
      $('rc').onclick = async () => {
        if (!live) {
          try {
            if (shadow) { st('Listen…'); await hear(it.text); }
            await rec.start(); live = true; $('rc').textContent = 'Stop'; $('rc').classList.add('on'); st('Recording… say it clearly, then tap Stop.');
          } catch (e) { st(e.message + '.'); }
          return;
        }
        live = false; $('rc').disabled = true; $('rc').classList.remove('on'); st('Checking what was heard…');
        let heard = '';
        try { const r = await rec.stop(); if (!r || !r.blob) throw new Error('Nothing was recorded. Check the microphone.'); heard = await recognise(r.blob); }
        catch (e) { st(e.message); $('rc').disabled = false; $('rc').textContent = 'Record'; return; }
        const r = align(it.text, heard), pct = Math.round(r.score * 100), bad = r.words.filter(w => w.state !== 'ok');
        results.push({ it, r, pct });
        update(q => { q.log.push({ at: Date.now(), mode, score: pct, key: it.text.slice(0, 60) }); r.words.forEach(w => { if (w.state === 'ok') { if (q.hard[w.n]) { q.hard[w.n]--; if (q.hard[w.n] <= 0) delete q.hard[w.n]; } } else q.hard[w.n] = (q.hard[w.n] || 0) + 2; }); });
        st('');
        $('rc').textContent = 'Try again'; $('rc').disabled = false;
        $('res').innerHTML = `<div class="pl-result">${ring(pct)}<div>${heard ? wordsView(r) : '<p>Nothing was recognised. Move closer to the microphone and try again.</p>'}
          <p class="soft small">${heard ? 'You said (as heard): “' + esc(heard) + '” · tap a word to hear it.' : ''}</p></div></div>
          <p class="pl-msg">${pct === 100 ? 'Perfectly clear. Well done!' : pct >= 80 ? 'Very clear. Polish the highlighted words.' : pct >= 50 ? 'Understandable. Work on the highlighted words, slowly first.' : 'Slow down and say each word separately, then join them.'}</p>
          <div class="row"><button id="nx">${i + 1 < items.length ? 'Next' : 'Finish'}</button>${bad.length || !heard ? '<button id="ai" class="ghost">Ask the AI coach</button>' : ''}</div><div id="coach"></div><p class="soft small">${CAVEAT}</p>`;
        $('res').querySelectorAll('[data-say]').forEach(b => b.onclick = () => sayRate(b.dataset.say, .8));
        $('nx').onclick = () => { if (++i < items.length) show(); else finish(); };
        if ($('ai')) $('ai').onclick = () => { $('ai').disabled = true; askCoach($('coach'), { mode, target: it.text, heard, missed: bad.map(w => w.n) }); };
      };
    };
    const finish = async () => {
      off();
      const avg = Math.round(results.reduce((s, x) => s + x.pct, 0) / Math.max(1, results.length));
      const weak = {}; results.forEach(x => x.r.words.forEach(w => { if (w.state !== 'ok') weak[w.n] = 1; }));
      if (onDone) await onDone(avg);
      app().innerHTML = `${head('c3', 'Nice work', `${results.length} ${results.length === 1 ? 'item' : 'items'} finished.`, Art.trophy())}
        <div class="card pl-sum">${ring(avg)}<div><h3>Average clarity ${avg}%</h3>${Object.keys(weak).length ? `<p>Words to revisit:</p><p class="chips">${Object.keys(weak).map(w => `<button class="chip" data-say="${esc(w)}">${esc(w)}</button>`).join('')}</p>` : '<p>Every word was clear. Try a higher level next.</p>'}</div></div>
        <p class="row"><button id="again">Practise again</button><a class="btn ghost" href="${exit}">Back</a></p><p class="soft small">${CAVEAT}</p>`;
      app().querySelectorAll('[data-say]').forEach(b => b.onclick = () => sayRate(b.dataset.say, .8));
      $('again').onclick = () => task({ title, items, mode, exit, onDone, shadow });
    };
    show();
  }

  // ---- modes ----
  function levelPick(title, blurb, pool, mode, opts = {}) {
    app().innerHTML = `${back()}${head('c1', title, blurb, Art.icon('play', 56))}
      <div class="pl-grid">${[[1, 'Level 1', 'Short and clear'], [2, 'Level 2', 'IELTS Part 1 length'], [3, 'Level 3', 'Longer, Part 2 and 3 style'], [0, 'Mixed', 'A bit of everything']].map(l => `<button class="pl-tile" data-l="${l[0]}"><b>${l[1]}</b><span>${l[2]}</span></button>`).join('')}</div>`;
    app().querySelectorAll('[data-l]').forEach(b => b.onclick = () => {
      const lv = Number(b.dataset.l), list = pool.filter(x => !lv || x[0] === lv);
      task({ title, mode, shadow: opts.shadow, items: shuffle(list).slice(0, 8).map(x => ({ text: x[1], hint: opts.hint })) });
    });
  }

  async function pairs() {
    rec.drop();
    const rounds = shuffle(D.pairs).slice(0, 10).map(p => { const k = Math.random() < .5 ? 0 : 1; return { p, say: p[k], k }; });
    let i = 0, right = 0; const wrong = [];
    const show = () => {
      const r = rounds[i], [a, b, c] = r.p, order = Math.random() < .5 ? [a, b] : [b, a];
      app().innerHTML = `${back()}<div class="card pl-task"><p class="soft">Minimal pairs · ${i + 1} of ${rounds.length} · ${esc(c)}</p><div class="meter"><i style="width:${i / rounds.length * 100}%"></i></div>
        <h2 class="pl-target">Which word did you hear?</h2><div class="pl-controls"><button id="pl" class="ghost">${Art.icon('play', 18)} Play the word</button><button id="ps" class="ghost">Slow</button></div>
        <div class="pl-grid two">${order.map(w => `<button class="pl-tile pick" data-w="${w}"><b>${w}</b></button>`).join('')}</div><p id="fb" class="pl-msg"></p></div>`;
      $('pl').onclick = () => sayRate(r.say, .85); $('ps').onclick = () => sayRate(r.say, .55);
      sayRate(r.say, .85);
      app().querySelectorAll('.pick').forEach(btn => btn.onclick = () => {
        const ok = btn.dataset.w === r.say; if (ok) right++; else wrong.push(r.p);
        app().querySelectorAll('.pick').forEach(x => { x.disabled = true; if (x.dataset.w === r.say) x.classList.add('ok'); else if (x === btn) x.classList.add('bad'); });
        $('fb').innerHTML = `${ok ? 'Correct!' : `It was <b>${esc(r.say)}</b>.`} <button id="nx">${i + 1 < rounds.length ? 'Next' : 'Finish'}</button>`;
        $('nx').onclick = () => ++i < rounds.length ? show() : finish();
      });
    };
    const finish = async () => {
      await update(q => { q.pairs.right += right; q.pairs.total += rounds.length; wrong.forEach(p => { const k = p[0] + ' / ' + p[1]; q.confused[k] = (q.confused[k] || 0) + 1; }); q.log.push({ at: Date.now(), mode: 'pairs', score: Math.round(right / rounds.length * 100) }); });
      app().innerHTML = `${head('c3', 'Ear training done', `${right} out of ${rounds.length} correct.`, Art.trophy())}<div class="card">${wrong.length ? `<h3>Pairs to listen to again</h3><p class="chips">${wrong.map(p => `<button class="chip" data-p="${esc(p[0])}|${esc(p[1])}">${esc(p[0])} / ${esc(p[1])}</button>`).join('')}</p><p class="soft small">Tap a pair to hear both words.</p>` : '<p>You heard every difference. Excellent.</p>'}</div>
        <p class="row"><button id="again">Play again</button><a class="btn ghost" href="#/pronunciation">Back</a></p>`;
      app().querySelectorAll('[data-p]').forEach(b => b.onclick = async () => { const [x, y] = b.dataset.p.split('|'); await sayRate(x, .7); await sayRate(y, .7); });
      $('again').onclick = pairs;
    };
    show();
  }

  function stress() {
    rec.drop();
    const rounds = shuffle(D.stress).slice(0, 10); let i = 0, right = 0;
    const show = () => {
      const [w, syl, idx, prompt, kind] = rounds[i];
      app().innerHTML = `${back()}<div class="card pl-task"><p class="soft">Word stress · ${i + 1} of ${rounds.length}</p><div class="meter"><i style="width:${i / rounds.length * 100}%"></i></div>
        ${prompt ? `<p class="pl-prompt">${esc(prompt)}</p>` : ''}<h2 class="pl-target">${esc(w)} ${kind ? `<span class="tag">${kind}</span>` : ''}</h2><p class="soft">Tap the syllable that sounds strongest.</p>
        <div class="pl-syl">${syl.map((s, k) => `<button class="pl-tile pick" data-k="${k}"><b>${esc(s)}</b></button>`).join('')}</div><p id="fb" class="pl-msg"></p></div>`;
      app().querySelectorAll('.pick').forEach(btn => btn.onclick = () => {
        const ok = Number(btn.dataset.k) === idx; if (ok) right++;
        app().querySelectorAll('.pick').forEach(x => { x.disabled = true; if (Number(x.dataset.k) === idx) x.classList.add('ok'); else if (x === btn) x.classList.add('bad'); });
        $('fb').innerHTML = `${ok ? 'Correct!' : 'Not quite.'} ${syl.map((s, k) => k === idx ? `<b class="pl-str">${s.toUpperCase()}</b>` : s).join('·')} <button id="hw" class="ghost small">${Art.icon('play', 16)} Hear it</button> <button id="nx">${i + 1 < rounds.length ? 'Next' : 'Finish'}</button>`;
        $('hw').onclick = () => hear(prompt ? prompt : w, false);
        $('nx').onclick = () => ++i < rounds.length ? show() : finish();
      });
    };
    const finish = async () => {
      await update(q => q.log.push({ at: Date.now(), mode: 'stress', score: Math.round(right / rounds.length * 100) }));
      app().innerHTML = `${head('c3', 'Stress check done', `${right} out of ${rounds.length} correct.`, Art.trophy())}<div class="card"><p>Wrong stress is one of the most common reasons a listener misunderstands a word. Say new words aloud and mark the strong syllable in your notebook.</p></div><p class="row"><button id="again">Again</button><a class="btn ghost" href="#/pronunciation">Back</a></p>`;
      $('again').onclick = stress;
    };
    show();
  }

  function rhythm() {
    rec.drop();
    const rounds = shuffle(D.rhythm).slice(0, 6); let i = 0, total = 0;
    const show = () => {
      const [s, key] = rounds[i], ws = s.replace(/[.?!,]/g, '').split(' ').map((w, k) => ({ w, k, keyed: key.includes(w) }));
      app().innerHTML = `${back()}<div class="card pl-task"><p class="soft">Sentence stress · ${i + 1} of ${rounds.length}</p><div class="meter"><i style="width:${i / rounds.length * 100}%"></i></div>
        <h2 class="pl-target">Tap the words you would stress</h2><p class="soft">English keeps a beat: the important words are louder, longer and clearer. The little words are quick and weak.</p>
        <div class="pl-controls"><button id="pl" class="ghost">${Art.icon('play', 18)} Hear the sentence</button></div>
        <div class="pl-wordrow">${ws.map(x => `<button class="pl-tog" data-k="${x.k}">${esc(x.w)}</button>`).join('')}</div>
        <div class="row"><button id="ck">Check</button></div><p id="fb" class="pl-msg"></p></div>`;
      $('pl').onclick = () => hear(s);
      app().querySelectorAll('.pl-tog').forEach(b => b.onclick = () => b.classList.toggle('on'));
      $('ck').onclick = () => {
        let good = 0, bad = 0;
        app().querySelectorAll('.pl-tog').forEach(b => { const x = ws[Number(b.dataset.k)], on = b.classList.contains('on'); b.disabled = true; if (on && x.keyed) { good++; b.classList.add('ok'); } else if (on) { bad++; b.classList.add('bad'); } else if (x.keyed) b.classList.add('missed'); });
        const sc = Math.max(0, (good - bad) / key.length); total += sc; $('ck').remove();
        $('fb').innerHTML = `${good} of ${key.length} stressed words found${bad ? `, ${bad} extra` : ''}. Say it now with a clear beat on the green words. <button id="nx">${i + 1 < rounds.length ? 'Next' : 'Finish'}</button>`;
        $('nx').onclick = () => ++i < rounds.length ? show() : finish();
      };
    };
    const finish = async () => {
      const pct = Math.round(total / rounds.length * 100);
      await update(q => q.log.push({ at: Date.now(), mode: 'rhythm', score: pct }));
      app().innerHTML = `${head('c3', 'Rhythm check done', `You found ${pct}% of the stressed words.`, Art.trophy())}<div class="card"><p><b>The rule of thumb:</b> nouns, main verbs, adjectives and adverbs carry the beat. Articles, pronouns and little linking words are weak and fast.</p></div><p class="row"><button id="again">Again</button><a class="btn ghost" href="#/pronunciation">Back</a></p>`;
      $('again').onclick = rhythm;
    };
    show();
  }

  function sounds(id) {
    rec.drop();
    if (id === undefined || id === '') {
      app().innerHTML = `${back()}${head('c4', 'Sound gym', 'Pick a tricky sound. You get the mouth position, words to hear and say, and a sentence.', Art.icon('target', 56))}
        <div class="pl-grid">${D.sounds.map((s, k) => `<a class="pl-tile" href="#/pronunciation/sounds/${k}"><b>${esc(s[0])}</b><span>${s[2].length} words</span></a>`).join('')}</div>`;
      return;
    }
    const s = D.sounds[Number(id)]; if (!s) return sounds('');
    app().innerHTML = `${back('#/pronunciation/sounds', 'All sounds')}<div class="card"><h2>${esc(s[0])}</h2><p>${esc(s[1])}</p>
      <p class="soft">Tap a word to hear it:</p><p class="chips">${s[2].map(w => `<button class="chip" data-say="${esc(w)}">${esc(w)}</button>`).join('')}</p>
      <p class="pl-hint">${esc(s[3])}</p><p class="row"><button id="go">Practise these ${s[2].length} words and the sentence</button></p></div>`;
    app().querySelectorAll('[data-say]').forEach(b => b.onclick = () => sayRate(b.dataset.say, .75));
    $('go').onclick = () => task({ title: s[0], mode: 'sounds', exit: '#/pronunciation/sounds/' + id, items: [...s[2].map(w => ({ text: w, hint: 'Say the word twice: slowly, then naturally.' })), { text: s[3] }] });
  }

  function link() {
    task({ title: 'Connected speech', mode: 'link', items: shuffle(D.linking).slice(0, 8).map(l => ({ text: l[0], hint: 'Sounds like: ' + l[1] + '. ' + l[2] })) });
  }
  const daily = () => {
    const seed = dayKey(Date.now()), pickOf = (list, n, tag) => seeded(list, n, seed + tag);
    const items = [...pickOf(D.sentences.filter(x => x[0] === 1), 1, 'a'), ...pickOf(D.sentences.filter(x => x[0] === 2), 1, 'b'), ...pickOf(D.sentences.filter(x => x[0] === 3), 1, 'c'), ...pickOf(D.twisters.filter(x => x[0] === 1), 1, 'd')].map(x => ({ text: x[1] }))
      .concat(pickOf(D.linking, 1, 'e').map(l => ({ text: l[0], hint: 'Sounds like: ' + l[1] + '. ' + l[2] })));
    task({ title: 'Daily 5', mode: 'daily', items, onDone: () => update(q => { q.daily = dayKey(Date.now()); }) });
  };
  async function hardWords() {
    const p = await getP(), list = Object.entries(p.pron.hard).sort((a, b) => b[1] - a[1]).slice(0, 10).map(x => x[0]);
    if (!list.length) { app().innerHTML = `${back()}<div class="card">${Art.empty('No hard words yet. Do some read-aloud practice and the words you miss appear here.')}</div>`; return; }
    task({ title: 'My hard words', mode: 'hard', items: list.map(w => ({ text: w, hint: 'Say it twice: slowly, then naturally.' })) });
  }

  function coach() {
    rec.drop();
    app().innerHTML = `${back()}${head('c2', 'Ask the AI coach', 'Ask anything about English pronunciation. Short answers, simple English, one tiny exercise.', Art.icon('spark', 56))}
      <div class="card"><div id="chat" class="pl-chat"><div class="bub bot">Hi! What would you like to practise? I cannot hear you, but I can explain how sounds work and how to train them.</div></div>
        <p class="chips">${D.chips.map(c => `<button class="chip" data-q="${esc(c)}">${esc(c)}</button>`).join('')}</p>
        <form id="f" class="row"><input id="q" maxlength="400" placeholder="Type your question" autocomplete="off" style="flex:1;min-width:200px"><button>Ask</button></form></div>`;
    const ask = async text => {
      if (!text.trim()) return; const chat = $('chat');
      chat.insertAdjacentHTML('beforeend', `<div class="bub me">${esc(text)}</div><div class="bub bot" id="wait">…</div>`); $('q').value = '';
      try { const res = await Cloud.api('pron-coach', { method: 'POST', body: JSON.stringify({ ask: text }), headers: { 'content-type': 'application/json' } }); $('wait').textContent = (await res.json()).answer; }
      catch (e) { $('wait').innerHTML = e.status === 401 ? 'Please <a href="#/account">sign in</a> to use the AI coach.' : esc(e.message); }
      $('wait').removeAttribute('id'); chat.scrollTop = chat.scrollHeight;
    };
    $('f').onsubmit = e => { e.preventDefault(); ask($('q').value); };
    app().querySelectorAll('[data-q]').forEach(b => b.onclick = () => ask(b.dataset.q));
  }

  // ---- hub ----
  const MODES = [
    ['read', 'Read aloud', 'Say a sentence. See which words were clear.', 'mic', 'AI coach'], ['pairs', 'Minimal pairs', 'Ship or sheep? Train your ear.', 'play', 'No mic'],
    ['twist', 'Tongue twisters', 'Slow first, then faster.', 'flame', 'Mic'], ['stress', 'Word stress', 'Find the strong syllable.', 'chart', 'No mic'],
    ['rhythm', 'Sentence rhythm', 'Tap the words that carry the beat.', 'grid', 'No mic'], ['shadow', 'Shadowing', 'Listen, then echo it right away.', 'cards', 'Mic'],
    ['sounds', 'Sound gym', 'th, r/l, v/w, endings, schwa.', 'target', 'Guides'], ['link', 'Connected speech', 'pick it up → pi-ki-tup.', 'spark', 'Mic'],
    ['hard', 'My hard words', 'The words you keep missing.', 'check', 'Mic'], ['coach', 'Ask the coach', 'Chat about any sound.', 'spark', 'AI']
  ];
  async function hub() {
    rec.drop();
    const p = await getP(), q = p.pron, today = q.log.filter(x => dayKey(x.at) === dayKey(Date.now())).length, last = q.log.filter(x => x.mode !== 'pairs' && x.mode !== 'stress' && x.mode !== 'rhythm').slice(-10);
    const avg = last.length ? Math.round(last.reduce((s, x) => s + x.score, 0) / last.length) : null, hardN = Object.keys(q.hard).length;
    const conf = Object.entries(q.confused).sort((a, b) => b[1] - a[1]).slice(0, 3);
    app().innerHTML = `${head('c2', 'Pronunciation lab', 'Train your ears and your mouth. Real practice, honest feedback, and an AI coach to explain what to fix.', Art.icon('mic', 56))}
      <div class="stats"><div><b>${today}</b>exercises today</div><div><b>${avg == null ? '—' : avg + '%'}</b>recent clarity</div><div><b>${q.pairs.total ? Math.round(q.pairs.right / q.pairs.total * 100) + '%' : '—'}</b>pairs heard right</div><div><b>${hardN}</b>hard words</div></div>
      <a class="pl-daily" href="#/pronunciation/daily"><div><span class="pl-kick">DAILY 5</span><h3>${q.daily === dayKey(Date.now()) ? 'Done for today. Do it again?' : 'Five quick exercises, new every day'}</h3><p>Three sentences, a tongue twister and a connected-speech phrase.</p></div><span class="btn">${q.daily === dayKey(Date.now()) ? 'Again' : 'Start'}</span></a>
      <h2>Choose an exercise</h2><div class="pl-grid">${MODES.map(m => `<a class="pl-tile" href="#/pronunciation/${m[0]}">${Art.icon(m[3], 26)}<b>${m[1]}</b><span>${m[2]}</span><em>${m[4]}</em></a>`).join('')}</div>
      ${conf.length ? `<div class="card" style="margin-top:16px"><h3>Pairs you mix up</h3><p class="chips">${conf.map(c => `<span class="chip">${esc(c[0])} ×${c[1]}</span>`).join('')}</p></div>` : ''}
      ${hardN ? `<div class="card" style="margin-top:16px"><h3>Hard words</h3><p class="chips">${Object.entries(q.hard).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([w]) => `<button class="chip" data-say="${esc(w)}">${esc(w)}</button>`).join('')}</p></div>` : ''}
      <p class="soft small" style="margin-top:14px">${CAVEAT} Recording and checking need an internet connection and use your daily transcript allowance.</p>`;
    app().querySelectorAll('[data-say]').forEach(b => b.onclick = () => sayRate(b.dataset.say, .8));
  }

  async function page(mode, id) {
    switch (mode) {
      case 'read': return levelPick('Read aloud', 'Listen, record, and see which words a listener would understand.', D.sentences, 'read');
      case 'twist': return levelPick('Tongue twisters', 'Say it slowly first. Speed comes after accuracy.', D.twisters, 'twist', { hint: 'Three slow clean runs, then try it faster.' });
      case 'shadow': return levelPick('Shadowing', 'The model speaks, then you copy it straight away: same speed, rhythm and melody.', D.sentences, 'shadow', { shadow: true, hint: 'Copy the rhythm and melody, not just the words.' });
      case 'pairs': return pairs();
      case 'stress': return stress();
      case 'rhythm': return rhythm();
      case 'sounds': return sounds(id);
      case 'link': return link();
      case 'daily': return daily();
      case 'hard': return hardWords();
      case 'coach': return coach();
      default: return hub();
    }
  }
  window.Pron = { page };
})();
