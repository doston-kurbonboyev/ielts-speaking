/* Practice Lab: six guided exercises for IELTS Speaking Parts 2 and 3.
   Shared pieces: countdown timer, speak step (notes, record, replay, transcript), feedback panel, saved history.
   Feedback is only requested when the student presses the Feedback button. */
(function () {
  const L = window.LAB, app = () => document.getElementById('app');
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const wc = t => Analysis.words(t).length;
  const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage may be blocked */ } };
  const LIVE = !/Android/i.test(navigator.userAgent) && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  const ORDER = ['random', 'r432', 'fivecards', 'why', 'sides', 'angles'];
  const ICON = { random: 'shuffle', r432: 'clock', fivecards: 'cards', why: 'target', sides: 'grid', angles: 'spark' };

  let current = null; // the speak step that is running, so leaving the page can stop the microphone
  const abort = () => { if (current) { current.abort(); current = null; } };
  window.addEventListener('hashchange', abort);

  const head = (cls, title, text, art) => `<section class="ph ${cls}"><div><h1>${title}</h1><p>${text}</p></div>${art || ''}</section>`;
  const metric = (text, seconds) => Analysis.measures(text, seconds || 0);

  // ---------- timer ----------
  function countdown(box, seconds, onEnd) {
    box.innerHTML = '<div class="ring"><div class="clock" role="timer" aria-live="off"></div></div>';
    const ring = box.firstChild, clock = ring.firstChild, end = Date.now() + seconds * 1000;
    let done = false, id;
    const stop = () => { clearInterval(id); done = true; };
    const draw = () => {
      if (done) return;
      if (!clock.isConnected) return stop();
      const left = Math.max(0, end - Date.now());
      clock.textContent = fmt(Math.ceil(left / 1000));
      clock.classList.toggle('warn', left <= 5000);
      ring.style.setProperty('--p', left / (seconds * 1000));
      if (left <= 0) { stop(); onEnd(); }
    };
    id = setInterval(draw, 200); draw();
    return { stop, left: () => Math.max(0, (end - Date.now()) / 1000) };
  }

  // ---------- speak step ----------
  // Resolves with a "part": { label, text, seconds, audioId, typed, ready, ... }. The audio is saved on this device
  // before any network call, so a transcript or AI failure never loses a recording.
  function speakStep(host, cfg) {
    abort();
    return new Promise(resolve => {
      const part = { label: cfg.label, limit: cfg.seconds, seconds: 0, audioId: null, blob: null, typed: false, text: cfg.text || '', edited: false, status: 'none', error: '', notes: cfg.notes || '', bullets: cfg.bullets || [], ready: Promise.resolve(), onChange: null };
      let timer = null, take = null, t0 = 0;
      const S = { abort() { if (timer) timer.stop(); if (take) { const t = take; take = null; t.stop().catch(() => {}); Mic.release(); } } };
      current = S;
      const intro = cfg.intro ? `<div class="soft center">${cfg.intro}</div>` : '';

      const begin = async () => {
        if (!await Mic.request()) return denied();
        cfg.prepSeconds ? prep() : speak();
      };
      function denied() {
        host.innerHTML = `<div class="card stage center"><h3>The microphone is not available</h3><p>Microphone ${esc(Mic.status)}.</p>
          <p class="soft">Allow the microphone in your browser's address bar, then try again. Or type your answer instead; you can still get feedback.</p>
          <div class="row center"><button id="again">Try the microphone again</button><button id="type" class="ghost">Type my answer instead</button></div></div>`;
        $('again').onclick = begin; $('type').onclick = typed;
      }
      function prep() {
        host.innerHTML = `<div class="card stage"><div class="soft center">${esc(cfg.label)} · preparation (not recorded)</div>${intro}<div id="tm"></div>
          <label>Notes: keywords only<textarea id="notes" rows="4" placeholder="Write keywords, not sentences">${esc(part.notes)}</textarea></label>
          <div class="row center"><button id="go">Start speaking now</button></div></div>`;
        $('notes').oninput = e => { part.notes = e.target.value; };
        timer = countdown($('tm'), cfg.prepSeconds, speak);
        $('go').onclick = () => { timer.stop(); speak(); };
      }
      function speak() {
        if (timer) timer.stop();
        take = new Take({ transcribe: LIVE, lang: 'en-GB', onText: t => { if (!part.edited) { part.text = t; const l = $('live'); if (l) l.textContent = t || '…'; } } });
        take.start(); t0 = Date.now();
        host.innerHTML = `<div class="card stage"><div class="soft center">${esc(cfg.label)} · speak now</div>${intro}<div id="tm"></div>
          <div class="wave" id="wave" aria-hidden="true">${'<i></i>'.repeat(28)}</div><p class="center"><span class="rec on">Recording</span></p>
          ${LIVE ? '<div class="script"><b>Live captions</b><div id="live" class="caption"><span class="soft">Your words appear here.</span></div></div>' : ''}
          ${part.notes ? `<details class="notesbox"><summary>My notes</summary><pre>${esc(part.notes)}</pre></details>` : ''}
          <div class="row center"><button id="stop">I've finished</button></div></div>`;
        Mic.meter($('wave'), () => !!take && take.recording);
        timer = countdown($('tm'), cfg.seconds, finish);
        $('stop').onclick = finish;
      }
      async function finish() {
        if (!take) return;
        if (timer) timer.stop();
        const t = take; take = null; const b = $('stop'); if (b) b.disabled = true;
        let res;
        try { res = await t.stop(); } catch (e) { res = { blob: null, duration: (Date.now() - t0) / 1000, transcript: part.text }; }
        Mic.release();
        part.seconds = Math.max(1, Math.round(res.duration || (Date.now() - t0) / 1000));
        if (res.blob) {
          part.blob = res.blob; part.audioId = uid();
          try { await Store.put('audio', { id: part.audioId, blob: res.blob }); } catch { /* kept in memory for this session */ }
        }
        if (!part.edited && res.transcript) part.text = res.transcript;
        current = null;
        part.ready = transcribe(part);
        review();
      }
      function typed() {
        part.typed = true; const start = Date.now();
        host.innerHTML = `<div class="card stage"><div class="soft center">${esc(cfg.label)} · typed answer</div>${intro}<div id="tm"></div>
          <label>Type your answer<textarea id="tx" rows="8" placeholder="Write what you would say, in full sentences">${esc(part.text)}</textarea></label>
          <div class="row center"><button id="ok">Done</button></div></div>`;
        timer = countdown($('tm'), cfg.seconds, done); $('ok').onclick = done;
        function done() { timer.stop(); part.text = $('tx') ? $('tx').value.trim() : part.text; part.seconds = Math.round((Date.now() - start) / 1000); part.status = 'ok'; current = null; resolve(part); }
      }
      function review() {
        host.innerHTML = `<div class="card stage"><h3>${esc(cfg.label)} recorded</h3><p class="soft">Saved on this device${part.blob ? '' : '. No audio was captured, so edit the text below'}.</p>
          ${part.blob ? '<audio id="play" controls preload="auto"></audio>' : ''}<p id="tst" class="soft" role="status"></p>
          <label>Transcript (fix any mistakes)<textarea id="tx" rows="7" placeholder="Your words appear here. You can type them if the transcript fails.">${esc(part.text)}</textarea></label>
          <div class="row center"><button id="retry" class="ghost" hidden>Try the transcript again</button><button id="next">${esc(cfg.continueLabel || 'Continue')}</button></div></div>`;
        if (part.blob) $('play').src = URL.createObjectURL(part.blob);
        $('tx').oninput = e => { part.edited = true; part.text = e.target.value; };
        $('retry').onclick = () => { part.ready = transcribe(part); };
        const status = () => {
          const s = $('tst'); if (!s) return;
          const r = $('retry'), tx = $('tx');
          if (part.status === 'pending') s.textContent = 'Creating a transcript from your recording…';
          else if (part.status === 'failed' || part.status === 'empty') s.textContent = (part.error ? part.error + '. ' : '') + 'No transcript could be made automatically. Your recording is saved. Type or paste what you said below.';
          else s.textContent = 'Transcript made by speech recognition. It may contain mistakes.';
          r.hidden = !(part.blob && (part.status === 'failed' || part.status === 'empty'));
          if (document.activeElement !== tx && !part.edited) tx.value = part.text;
        };
        part.onChange = status; status();
        $('next').onclick = () => { part.onChange = null; resolve(part); };
      }
      begin();
    });
  }

  async function transcribe(part) {
    if (!part.blob) { part.status = part.text ? 'ok' : 'failed'; return; }
    part.status = 'pending'; part.error = ''; if (part.onChange) part.onChange();
    try {
      const res = await Cloud.api('transcribe', { method: 'POST', body: part.blob });
      const text = String((await res.json()).text || '').trim();
      if (text && !part.edited) part.text = text;
      part.status = part.text ? 'ok' : 'empty';
    } catch (e) { part.error = e.message; part.status = part.text ? 'ok' : 'failed'; }
    if (part.onChange) part.onChange();
  }

  // ---------- attempts ----------
  const snapshot = (ex, prompt, parts, extra = {}) => ({
    id: extra.id || uid(), exercise: ex, at: extra.at || Date.now(), prompt: { id: prompt.id || '', title: prompt.title || '', text: prompt.text || '', bullets: prompt.bullets || [] },
    parts: parts.map(p => ({ label: p.label, text: p.text, seconds: p.seconds, limit: p.limit, audioId: p.audioId, typed: p.typed, notes: p.notes || '', bullets: p.bullets || [] })),
    retryOf: extra.retryOf || null, feedback: extra.feedback || null, extra: extra.extra || null
  });
  const saveAttempt = async a => { a.parts.forEach(p => Object.assign(p, metric(p.text, p.seconds))); try { await Store.put('lab', a); } catch (e) { console.warn('Could not save', e); } };
  const sum = a => { const p = a.parts, w = p.reduce((s, x) => s + wc(x.text), 0), sec = p.reduce((s, x) => s + (x.seconds || 0), 0), f = p.reduce((s, x) => s + metric(x.text, x.seconds).fillers, 0); return { words: w, seconds: sec, wpm: sec >= 5 ? Math.round(w / sec * 60) : null, fillers: f }; };

  // ---------- feedback ----------
  function feedbackBox(host, att, opts = {}) {
    host.innerHTML = `<div class="card"><h3>Feedback</h3><p class="soft">The AI reads your transcript only. It cannot hear you, so it does not judge pronunciation. Fix transcript mistakes first.</p><div class="row"><button id="fb">Get feedback</button></div><div id="fbo" role="status" aria-live="polite"></div></div>`;
    const show = fb => { $('fbo').innerHTML = renderFeedback(fb, att.exercise); $('fb').textContent = 'Get feedback again'; if (opts.onFeedback) opts.onFeedback(fb); };
    if (att.feedback) show(att.feedback);
    $('fb').onclick = async () => {
      const b = $('fb'); b.disabled = true; $('fbo').innerHTML = '<p class="soft">Analysing your transcript… this can take up to half a minute.</p>';
      const payload = { exercise: att.exercise, prompt: att.prompt, parts: att.parts.map(p => ({ label: p.label, text: p.text, seconds: p.seconds, bullets: p.bullets })) };
      try {
        const res = await Cloud.api('lab-feedback', { method: 'POST', body: JSON.stringify(payload), headers: { 'content-type': 'application/json' } });
        att.feedback = await res.json(); await saveAttempt(att); show(att.feedback);
      } catch (e) {
        $('fbo').innerHTML = `<p class="alert">${esc(e.status === 401 ? 'Sign in to get AI feedback. Your attempt is saved.' : e.message)} ${e.status === 401 ? '<a href="#/account">Sign in</a>' : ''}</p><p class="soft">Nothing was lost. Your recording and transcript are saved on this device.</p>`;
      }
      b.disabled = false;
    };
  }

  const quoteRows = q => q && q.length ? `<div class="scroll"><table class="ptable lq"><thead><tr><th>You said</th><th>Try</th><th>Why</th></tr></thead><tbody>${q.map(x => `<tr><td>“${esc(x.said)}”</td><td><b>${esc(x.better)}</b></td><td>${esc(x.why)}</td></tr>`).join('')}</tbody></table></div>` : '';
  const crit = (name, c) => c && (c.comment || (c.quotes && c.quotes.length)) ? `<div class="fbc"><h4>${name}</h4><p>${esc(c.comment)}</p>${quoteRows(c.quotes)}</div>` : '';
  const dot = a => a === 'yes' ? '<span class="ok">✓</span>' : a === 'partly' ? '<span class="mid">~</span>' : '<span class="no">✗</span>';
  const list = a => Array.isArray(a) && a.length ? `<ul>${a.map(x => `<li>${esc(typeof x === 'string' ? x : JSON.stringify(x))}</li>`).join('')}</ul>` : '';
  function exerciseBlock(ex, e) {
    if (!e || typeof e !== 'object') return '';
    const s = k => e[k] ? `<p>${esc(e[k])}</p>` : '';
    if (ex === 'random') return `<div class="fbc"><h4>Did you answer every bullet point?</h4>${(e.covered_points || []).map(c => `<p>${dot(c.answered)} <b>${esc(c.point)}</b>${c.evidence ? ` <span class="soft">“${esc(c.evidence)}”</span>` : ''}</p>`).join('')}${s('structure')}</div>`;
    if (ex === 'r432') return `<div class="fbc"><h4>How the rounds changed</h4>${(e.rounds || []).map(r => `<p><b>Round ${esc(r.round)}:</b> ${esc(r.change)}</p>`).join('')}${s('repetition')}${e.best_link && e.best_link.said ? `<p><b>Best linked idea:</b> “${esc(e.best_link.said)}” <span class="soft">${esc(e.best_link.why)}</span></p>` : ''}</div>`;
    if (ex === 'fivecards') return `<div class="fbc"><h4>Bullet points on each card</h4>${(e.cards || []).map(c => `<div class="fbcard"><b>${esc(c.card)}</b>${(c.bullets || []).map(b => `<p>${dot(b.answered)} ${esc(b.point)}</p>`).join('')}<p class="soft">${esc(c.comment)}</p></div>`).join('')}${s('story_reuse')}</div>`;
    if (ex === 'why') return `<div class="fbc"><h4>Going deeper</h4>${s('depth')}${(e.linking_used || []).length ? `<p class="chips">${e.linking_used.map(x => `<span class="chip">${esc(x)}</span>`).join('')}</p>` : ''}${e.joined_answer ? `<h4>Your ideas, joined into one answer</h4><blockquote>${esc(e.joined_answer)}</blockquote>` : ''}</div>`;
    if (ex === 'sides') return `<div class="fbc"><h4>Your arguments</h4><p><b>For:</b></p>${list(e.for_points)}<p><b>Against:</b></p>${list(e.against_points)}${s('final_opinion')}${s('balance')}</div>`;
    if (ex === 'angles') return `<div class="fbc"><h4>Your five angles</h4>${(e.angles || []).map(a => `<p><b>${esc(a.angle)}:</b> ${esc(a.idea)}</p>`).join('')}${(e.developed || []).map(d => `<div class="fbcard"><b>${esc(d.angle)}</b><p>${esc(d.comment)}</p>${d.extended ? `<blockquote>${esc(d.extended)}</blockquote>` : ''}</div>`).join('')}</div>`;
    return '';
  }
  function renderFeedback(fb, ex) {
    const band = fb.band ? `<p class="bandbox"><b>Estimated range: ${fb.band.low} to ${fb.band.high}</b> <span class="tag">Unofficial estimate</span><br><span class="soft">${esc(fb.bandNote)}</span></p>` : (fb.bandNote ? `<p class="soft">${esc(fb.bandNote)}</p>` : '');
    return `<div class="fbres"><p class="lead">${esc(fb.summary)}</p>
      ${fb.fixes && fb.fixes.length ? `<div class="fbc"><h4>${fb.fixes.length === 3 ? 'Three things to fix first' : 'Things to fix first'}</h4>${quoteRows(fb.fixes)}</div>` : ''}
      ${crit('Fluency and coherence', fb.fluency_coherence)}${crit('Vocabulary', fb.vocabulary)}${crit('Grammar', fb.grammar)}
      ${exerciseBlock(ex, fb.exercise)}${band}
      <p class="soft"><b>Pronunciation:</b> ${esc(fb.pronunciation)}</p>
      ${fb.next_step ? `<p><b>Next step:</b> ${esc(fb.next_step)}</p>` : ''}</div>`;
  }

  // ---------- results ----------
  const measureTable = (rows, labels = ['Words', 'Words per minute', 'Filler words', 'Time spoken']) => `<div class="scroll"><table class="ptable mt"><thead><tr><th></th>${labels.map(l => `<th>${l}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr><td><b>${esc(r.label)}</b></td><td>${r.words}</td><td>${r.wpm ?? '—'}</td><td>${r.fillers}</td><td>${r.seconds ? fmt(r.seconds) : '—'}</td></tr>`).join('')}</tbody></table></div>`;
  const partRow = p => ({ label: p.label, ...metric(p.text, p.seconds), seconds: p.seconds });
  async function waitFor(host, parts) {
    if (parts.some(p => p.status === 'pending')) { host.innerHTML = '<div class="card center"><p class="soft">Creating transcripts…</p></div>'; await Promise.all(parts.map(p => p.ready)); }
  }
  function transcripts(parts) {
    return `<div class="card"><h3>Transcripts</h3><p class="soft">Edit a transcript if speech recognition got a word wrong. Your edits are used for feedback.</p>${parts.map((p, i) => `<details${parts.length === 1 ? ' open' : ''}><summary><b>${esc(p.label)}</b> <span class="soft">${wc(p.text)} words${p.seconds ? ' · ' + fmt(p.seconds) : ''}${p.typed ? ' · typed' : ''}</span></summary>${p.audioId ? `<audio controls preload="none" data-a="${esc(p.audioId)}"></audio>` : ''}<textarea data-i="${i}" rows="5">${esc(p.text)}</textarea></details>`).join('')}</div>`;
  }
  function bindTranscripts(root, parts, onEdit) {
    root.querySelectorAll('textarea[data-i]').forEach(t => t.oninput = () => { parts[Number(t.dataset.i)].text = t.value; parts[Number(t.dataset.i)].edited = true; onEdit(); });
    root.querySelectorAll('audio[data-a]').forEach(a => { a.addEventListener('play', async function load() { a.removeEventListener('play', load); }, { once: true }); });
    parts.forEach((p, i) => { const a = root.querySelector(`audio[data-a="${p.audioId}"]`); if (a && p.blob) a.src = URL.createObjectURL(p.blob); });
  }

  // Shows measures, editable transcripts and the Feedback button for a finished attempt.
  async function resultView(host, att, parts, opts = {}) {
    await waitFor(host, parts);
    const sync = () => { att.parts.forEach((p, i) => { p.text = parts[i].text; p.seconds = parts[i].seconds; }); return saveAttempt(att); };
    await sync();
    host.innerHTML = `${opts.top || ''}<div class="card"><h3>Your numbers</h3>${measureTable([...parts.map(partRow), ...(parts.length > 1 ? [{ label: 'Total', ...sum(att), seconds: sum(att).seconds }] : [])])}<p class="soft">Pace and filler words are counted from the transcript. Typical conversational pace is around 110 to 160 words per minute.</p></div>
      ${opts.compare || ''}<div id="trs">${transcripts(parts)}</div><div id="fbh"></div><div id="xtra"></div>`;
    bindTranscripts($('trs'), parts, () => { sync(); });
    feedbackBox($('fbh'), att, { onFeedback: fb => opts.onFeedback && opts.onFeedback(fb, $('xtra')) });
    if (opts.after) opts.after($('xtra'));
  }

  // ---------- exercises ----------
  const cardHTML = (c, extra = '') => `<div class="card cue"><span class="tag">${esc(c.type || 'Part 3')}</span><h3>${esc(c.title)}</h3>${c.bullets ? `<p class="soft">You should say:</p><ul>${c.bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}${extra}</div>`;
  const shell = host => { host.innerHTML = '<div id="top"></div><div id="stage"></div>'; return { top: $('top'), stage: $('stage') }; };

  // 3. Random card
  function practiseRandom(host) {
    host.innerHTML = `<div class="card center"><h3>Random card</h3><p>One minute to prepare, two minutes to speak. There is no restart, so keep going even if you make a mistake.</p><button id="draw">Draw a card</button></div>`;
    $('draw').onclick = () => runRandom(host, pick(L.cards));
  }
  async function runRandom(host, card, retry) {
    const { top, stage } = shell(host); top.innerHTML = cardHTML(card);
    const part = await speakStep(stage, { label: retry ? 'Second try' : 'Your talk', seconds: 120, prepSeconds: 60, notes: retry ? retry.parts[0].notes : '', bullets: card.bullets, continueLabel: 'Finish' });
    const att = snapshot('random', card, [part], { retryOf: retry ? retry.id : null });
    await resultView(host, att, [part], {
      top: cardHTML(card),
      compare: retry ? `<div class="card"><h3>First try and second try</h3>${measureTable([{ label: 'First try', ...sum(retry), seconds: sum(retry).seconds }, { label: 'Second try', ...sum(att), seconds: sum(att).seconds }])}</div>` : '',
      onFeedback: (fb, x) => {
        if (retry || x.querySelector('#again')) return;
        x.insertAdjacentHTML('beforeend', '<div class="card center"><h3>Try the same card once more</h3><p>Use the three fixes. You get one retry.</p><button id="again">Retry this card</button></div>');
        $('again').onclick = () => runRandom(host, card, att);
      },
      after: x => { x.insertAdjacentHTML('beforeend', '<p class="center"><button id="newc" class="ghost">Draw a different card</button></p>'); $('newc').onclick = () => practiseRandom(host); }
    });
  }

  // 1. 4-3-2
  function practise432(host) {
    const card = pick(L.cards);
    host.innerHTML = `${cardHTML(card)}<div class="card center"><p>You will talk about this card three times: <b>4 minutes</b>, then <b>3</b>, then <b>2</b>. First take 60 seconds to make notes.</p><div class="row center"><button id="go">Start</button><button id="other" class="ghost">Different card</button></div></div>`;
    $('other').onclick = () => practise432(host);
    $('go').onclick = async () => {
      const { top, stage } = shell(host); const plan = [[240, 'Round 1 · add ideas', 'Say everything you can: details, feelings, examples.'], [180, 'Round 2 · remove repetition', 'Same card. Say it again without repeating yourself.'], [120, 'Round 3 · link your best ideas', 'Keep the best ideas and join them with linking words.']];
      const parts = []; let notes = '';
      for (let i = 0; i < 3; i++) {
        top.innerHTML = cardHTML(card, `<p class="goal"><b>${plan[i][1]}.</b> ${plan[i][2]}</p>`);
        const p = await speakStep(stage, { label: plan[i][1], seconds: plan[i][0], prepSeconds: i === 0 ? 60 : 0, notes, bullets: card.bullets, continueLabel: i < 2 ? 'Next round' : 'Finish' });
        notes = p.notes; parts.push(p);
      }
      const att = snapshot('r432', card, parts);
      await resultView(host, att, parts, { top: cardHTML(card), compare: '<div class="card"><p class="soft">Compare the rounds above: you should speak more words per minute and use fewer filler words from round 1 to round 3.</p></div>' });
    };
  }

  // 2. One story, five cards
  function practiseFive(host) {
    host.innerHTML = `<div class="card"><h3>Step 1: write one true story</h3><p class="soft">5 to 8 sentences about a person, place, thing or time in your life. Example: <i>My uncle taught me to cook plov.</i></p>
      <label>My story<textarea id="story" rows="7" placeholder="Write your story here"></textarea></label><p class="soft" id="cnt">0 words. Aim for at least 40.</p><div class="row"><button id="go" disabled>Continue to the five cards</button></div></div>`;
    const st = $('story'), saved = lsGet('lab-story'); if (saved) st.value = saved;
    const upd = () => { const n = wc(st.value); $('cnt').textContent = `${n} words. Aim for at least 40.`; $('go').disabled = n < 40; lsSet('lab-story', st.value); }; st.oninput = upd; upd();
    $('go').onclick = async () => {
      const story = st.value.trim(), types = ['Person', 'Place', 'Object', 'Event', 'Skill'], cards = types.map(t => pick(L.cards.filter(c => c.type === t)));
      const { top, stage } = shell(host); const parts = [{ label: 'My story', text: story, seconds: 0, typed: true, audioId: null, bullets: [], status: 'ok', notes: '', ready: Promise.resolve() }];
      for (let i = 0; i < 5; i++) {
        top.innerHTML = cardHTML(cards[i], `<details class="notesbox"><summary>My story</summary><pre>${esc(story)}</pre></details>`).replace('<div class="card cue">', `<div class="card cue"><p class="soft">Card ${i + 1} of 5</p>`);
        parts.push(await speakStep(stage, { label: cards[i].type + ' card', seconds: 90, prepSeconds: 20, bullets: cards[i].bullets, continueLabel: i < 4 ? 'Next card' : 'Finish' }));
      }
      const att = snapshot('fivecards', { id: 'story', title: 'One story adapted to five cards', text: 'The first part is the story. Then Person, Place, Object, Event and Skill cards.' }, parts);
      await resultView(host, att, parts, { top: '<div class="card"><h3>Your story, five ways</h3></div>' });
    };
  }

  // 4. Why ladder
  async function nextWhy(topic, question, answers) {
    try {
      const res = await Cloud.api('lab-why', { method: 'POST', body: JSON.stringify({ topic, question, answers }), headers: { 'content-type': 'application/json' } });
      return { q: (await res.json()).question, ai: true };
    } catch (e) { return { q: L.whyFallback[Math.min(answers.length - 1, 2)], ai: false, note: e.message }; }
  }
  function practiseWhy(host) {
    const item = pick(L.ladder);
    host.innerHTML = `<div class="card cue"><span class="tag">${esc(item.topic)}</span><h3>${esc(item.q)}</h3></div><div class="card center"><p>Answer in about a minute. Then ask for a "why" follow-up based on your answer. You will go three levels deeper.</p><div class="row center"><button id="go">Start</button><button id="other" class="ghost">Different question</button></div></div>`;
    $('other').onclick = () => practiseWhy(host);
    $('go').onclick = async () => {
      const { top, stage } = shell(host), parts = [], qs = [item.q];
      top.innerHTML = `<div class="card cue"><span class="tag">${esc(item.topic)}</span><h3>${esc(item.q)}</h3></div>`;
      parts.push(await speakStep(stage, { label: 'Answer', seconds: 60, continueLabel: 'Ask my next why' }));
      for (let i = 1; i <= 3; i++) {
        stage.innerHTML = '<div class="card center"><p class="soft">Thinking of a follow-up question based on your answer…</p></div>';
        await Promise.all(parts.slice(-1).map(p => p.ready));
        const n = await nextWhy(item.topic, item.q, parts.map(p => p.text));
        qs.push(n.q);
        top.innerHTML = `<div class="card cue"><span class="tag">${esc(item.topic)} · why ${i} of 3</span><h3>${esc(n.q)}</h3>${n.ai ? '' : '<p class="soft">The AI was unavailable, so this is a general follow-up.</p>'}</div>`;
        parts.push(await speakStep(stage, { label: `Why ${i}`, seconds: 45, continueLabel: i < 3 ? 'Ask my next why' : 'Finish' }));
      }
      const att = snapshot('why', { id: item.id, title: item.q, text: qs.slice(1).map((q, i) => `Follow-up ${i + 1}: ${q}`).join(' | ') }, parts);
      await resultView(host, att, parts, { top: `<div class="card"><h3>Your ladder</h3><ol>${qs.map(q => `<li>${esc(q)}</li>`).join('')}</ol></div>` });
    };
  }

  // 5. Switch sides
  function practiseSides(host) {
    const s = pick(L.sides);
    const chips = a => a.map(x => `<span class="chip">${esc(x)}</span>`).join('');
    host.innerHTML = `<div class="card cue"><span class="tag">${esc(s.topic)}</span><h3>${esc(s.statement)}</h3></div><div class="card center"><p>40 seconds <b>for</b>, 40 seconds <b>against</b>, then your own <b>final opinion</b>. You get 10 seconds to think before each.</p><div class="row center"><button id="go">Start</button><button id="other" class="ghost">Different statement</button></div></div>`;
    $('other').onclick = () => practiseSides(host);
    $('go').onclick = async () => {
      const { top, stage } = shell(host), parts = [];
      const steps = [['For', 40, 'Argue FOR the statement, even if you disagree.', s.forHint], ['Against', 40, 'Now argue AGAINST it.', s.againstHint], ['Final opinion', 40, 'What do you really think, and why?', []]];
      for (let i = 0; i < 3; i++) {
        top.innerHTML = `<div class="card cue"><span class="tag">${esc(s.topic)}</span><h3>${esc(s.statement)}</h3><p class="goal"><b>${steps[i][0]}.</b> ${steps[i][2]}</p>${steps[i][3].length ? `<p class="chips">${chips(steps[i][3])}</p>` : ''}</div>`;
        parts.push(await speakStep(stage, { label: steps[i][0], seconds: steps[i][1], prepSeconds: 10, continueLabel: i < 2 ? 'Next' : 'Finish' }));
      }
      const att = snapshot('sides', { id: s.id, title: s.statement, text: `Parts: for, against, final opinion. Topic: ${s.topic}` }, parts);
      await resultView(host, att, parts, { top: `<div class="card cue"><span class="tag">${esc(s.topic)}</span><h3>${esc(s.statement)}</h3></div>` });
    };
  }

  // 6. Five angles
  function practiseAngles(host) {
    const t = pick(L.angleTopics);
    host.innerHTML = `<div class="card cue"><span class="tag">Topic</span><h3>${esc(t.topic)}</h3>${t.example ? `<p class="soft">Example: ${esc(t.example)}</p>` : ''}</div><div class="card center"><p>Say one quick idea for each of five angles (20 seconds each). Then pick one or two and develop them.</p><div class="row center"><button id="go">Start</button><button id="other" class="ghost">Different topic</button></div></div>`;
    $('other').onclick = () => practiseAngles(host);
    $('go').onclick = async () => {
      const { top, stage } = shell(host), ideas = [];
      for (let i = 0; i < 5; i++) {
        const a = L.angleSet[i];
        top.innerHTML = `<div class="card cue"><span class="tag">${esc(t.topic)} · angle ${i + 1} of 5</span><h3>${esc(a.name)}</h3><p>${esc(a.ask)}</p></div>`;
        const p = await speakStep(stage, { label: a.name, seconds: 20, continueLabel: i < 4 ? 'Next angle' : 'Choose angles to develop' }); ideas.push(p);
      }
      await Promise.all(ideas.map(p => p.ready));
      top.innerHTML = `<div class="card cue"><span class="tag">${esc(t.topic)}</span><h3>Which angles do you want to develop?</h3></div>`;
      stage.innerHTML = `<div class="card"><p class="soft">Choose one or two. Use a reason, an example and a result.</p>${ideas.map((p, i) => `<label class="pickrow"><input type="checkbox" data-i="${i}"> <span><b>${esc(p.label)}</b><br><span class="soft">${esc(p.text) || 'No transcript'}</span></span></label>`).join('')}<div class="row"><button id="dev" disabled>Develop the chosen angles</button></div></div>`;
      const boxes = [...stage.querySelectorAll('input')], upd = () => { const n = boxes.filter(b => b.checked).length; $('dev').disabled = n < 1 || n > 2; boxes.forEach(b => { if (!b.checked) b.disabled = n >= 2; }); };
      boxes.forEach(b => b.onchange = upd);
      $('dev').onclick = async () => {
        const chosen = boxes.filter(b => b.checked).map(b => Number(b.dataset.i)), parts = [...ideas];
        for (let k = 0; k < chosen.length; k++) {
          const a = L.angleSet[chosen[k]];
          top.innerHTML = `<div class="card cue"><span class="tag">${esc(t.topic)} · develop</span><h3>${esc(a.name)}</h3><p class="goal">Give a reason, an example and a result. Your quick idea: <i>${esc(ideas[chosen[k]].text)}</i></p></div>`;
          parts.push(await speakStep(stage, { label: 'Developed: ' + a.name, seconds: 60, prepSeconds: 15, continueLabel: k < chosen.length - 1 ? 'Next' : 'Finish' }));
        }
        const att = snapshot('angles', { id: t.id, title: t.topic, text: 'First five parts are one quick idea per angle. The later parts develop the chosen angles.' }, parts);
        await resultView(host, att, parts, { top: `<div class="card cue"><span class="tag">Five angles</span><h3>${esc(t.topic)}</h3></div>` });
      };
    };
  }

  const PRACTISE = { random: practiseRandom, r432: practise432, fivecards: practiseFive, why: practiseWhy, sides: practiseSides, angles: practiseAngles };

  // ---------- history ----------
  async function history(host, ex) {
    const all = (await Store.all('lab')).filter(a => a.exercise === ex).sort((a, b) => b.at - a.at);
    if (!all.length) { host.innerHTML = `<div class="card center">${window.Art ? Art.empty('No attempts yet. Finish one in the Practise tab and it appears here.') : '<p>No attempts yet.</p>'}</div>`; return; }
    host.innerHTML = `<div class="card"><h3>Your attempts</h3><p class="soft">Open one to replay it, or tick two to compare them.</p>
      ${all.map(a => { const s = sum(a); return `<div class="hrow"><label><input type="checkbox" data-c="${a.id}"></label><div class="hmain"><b>${esc(a.prompt.title || 'Practice')}</b><br><span class="soft">${new Date(a.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })} · ${s.words} words${s.wpm ? ' · ' + s.wpm + ' wpm' : ''} · ${s.fillers} fillers${a.feedback && a.feedback.band ? ' · estimate ' + a.feedback.band.low + '-' + a.feedback.band.high : ''}</span></div><button class="ghost small" data-o="${a.id}">Open</button></div>`; }).join('')}
      <div class="row"><button id="cmp" disabled>Compare two</button></div></div><div id="hd"></div>`;
    const boxes = [...host.querySelectorAll('input[data-c]')], upd = () => { const n = boxes.filter(b => b.checked).length; $('cmp').disabled = n !== 2; boxes.forEach(b => { if (!b.checked) b.disabled = n >= 2; }); };
    boxes.forEach(b => b.onchange = upd);
    $('cmp').onclick = () => {
      const [x, y] = boxes.filter(b => b.checked).map(b => all.find(a => a.id === b.dataset.c)).sort((p, q) => p.at - q.at);
      const row = (l, a) => ({ label: l + ' (' + new Date(a.at).toLocaleDateString() + ')', ...sum(a) }), d = (p, q) => q == null || p == null ? '—' : (q - p > 0 ? '+' : '') + (q - p);
      const sx = sum(x), sy = sum(y);
      $('hd').innerHTML = `<div class="card"><h3>Comparison</h3>${measureTable([row('Earlier', x), row('Later', y)])}<p><b>Change:</b> ${d(sx.words, sy.words)} words, ${d(sx.wpm, sy.wpm)} words per minute, ${d(sx.fillers, sy.fillers)} filler words.</p><p class="soft">More words per minute and fewer fillers usually mean smoother speech, but a longer answer is not always a better one.</p></div>`;
      $('hd').scrollIntoView({ behavior: 'smooth' });
    };
    host.querySelectorAll('[data-o]').forEach(b => b.onclick = async () => {
      const a = all.find(x => x.id === b.dataset.o), parts = [];
      for (const p of a.parts) { const au = p.audioId ? await Store.get('audio', p.audioId) : null; parts.push({ ...p, blob: au ? au.blob : null, status: 'ok' }); }
      $('hd').innerHTML = `<div class="card"><h3>${esc(a.prompt.title)}</h3><p class="soft">${new Date(a.at).toLocaleString()}</p>${a.prompt.bullets && a.prompt.bullets.length ? `<ul>${a.prompt.bullets.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${measureTable(a.parts.map(p => ({ label: p.label, ...metric(p.text, p.seconds), seconds: p.seconds })))}</div><div id="htr">${transcripts(parts)}</div><div id="hfb"></div>`;
      bindTranscripts($('htr'), parts, () => { a.parts.forEach((p, i) => { p.text = parts[i].text; }); saveAttempt(a); });
      feedbackBox($('hfb'), a);
      $('hd').scrollIntoView({ behavior: 'smooth' });
    });
  }

  // ---------- pages ----------
  function learn(host, ex) {
    const l = L.learn[ex];
    host.innerHTML = `<div class="card"><h3>What it is</h3><p>${esc(l.what)}</p><h3>Why it helps</h3><p>${esc(l.why)}</p><h3>How it works</h3><ol>${l.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div>
      <div class="card"><h3>Worked example</h3>${l.example.map(e => `<p class="ex"><span class="tag">${esc(e.label)}</span> ${esc(e.text)}</p>`).join('')}</div>
      <p class="center"><a class="btn" href="#/lab/${ex}/practise">Start practising</a></p>`;
  }
  function exercise(ex, tab) {
    const l = L.learn[ex]; if (!l) return hub();
    tab = ['learn', 'practise', 'history'].includes(tab) ? tab : (lsGet('lab-seen-' + ex) ? 'practise' : 'learn');
    if (tab === 'practise') lsSet('lab-seen-' + ex, '1');
    app().innerHTML = `<p><a class="btn small ghost" href="#/lab">← Practice lab</a></p>${head('c3', esc(l.title), `IELTS Speaking Part ${l.part} · ${esc(l.time)}`, window.Art ? Art.icon(ICON[ex], 56) : '')}
      <nav class="tabs" aria-label="Exercise steps">${['learn', 'practise', 'history'].map(t => `<a href="#/lab/${ex}/${t}" class="${t === tab ? 'on' : ''}" ${t === tab ? 'aria-current="page"' : ''}>${t[0].toUpperCase() + t.slice(1)}</a>`).join('')}</nav><div id="lab"></div>`;
    abort();
    const host = $('lab');
    if (tab === 'learn') learn(host, ex); else if (tab === 'history') history(host, ex); else PRACTISE[ex](host);
  }
  async function hub() {
    abort();
    const all = await Store.all('lab'), by = {}; all.forEach(a => { by[a.exercise] = (by[a.exercise] || 0) + 1; });
    const tile = ex => { const l = L.learn[ex]; return `<a class="lab-tile" href="#/lab/${ex}">${window.Art ? Art.icon(ICON[ex], 26) : ''}<b>${esc(l.title)}</b><span>${esc(l.what.split('. ')[0])}.</span><em>${esc(l.time)}${by[ex] ? ` · ${by[ex]} saved` : ''}</em></a>`; };
    app().innerHTML = `${head('c3', 'Practice lab', 'Six guided exercises for IELTS Speaking Parts 2 and 3. Learn the idea, practise it, then ask for feedback when you are ready.', window.Art ? Art.icon('mic', 56) : '')}
      <h2>Part 2: the long talk</h2><div class="pl-grid">${['random', 'r432', 'fivecards'].map(tile).join('')}</div>
      <h2 style="margin-top:22px">Part 3: discussion</h2><div class="pl-grid">${['why', 'sides', 'angles'].map(tile).join('')}</div>
      <p class="soft small" style="margin-top:14px">Feedback comes from an AI that reads your transcript. It comments on fluency and coherence, vocabulary and grammar. It cannot judge pronunciation, and any band range is an unofficial estimate.</p>`;
  }
  const page = (ex, tab) => ex ? exercise(ex, tab) : hub();
  window.Lab = { page };
})();
