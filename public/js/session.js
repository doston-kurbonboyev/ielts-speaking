/* Runs a practice or exam session: examiner, timers, automatic recording, saving. */
(function () {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const EXAM = { p1: 60, prep: 60, p2: 120, p3: 30 };
  const PART_NAMES = { 1: 'Part 1: Introduction and interview', 2: 'Part 2: Individual long turn', 3: 'Part 3: Discussion', 4: 'Free speech' };
  const cueHTML = q => q.part === 2
    ? `<div class="cue"><p class="question">${esc(q.text)}.</p><p>You should say:</p><ul>${q.bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul><p>${esc(q.closing)}.</p></div>`
    : `<p class="question">${esc(q.text)}</p>`;

  let run = null;
  const phone = () => /Android|iPhone|iPad/i.test(navigator.userAgent);
  const scriptFrom = s => !s.transcribe ? 'off' : location.protocol.startsWith('http') && s.record ? 'server' : Mic.canTranscribe && !phone() ? 'browser' : 'none';
  const liveOn = s => !!s.transcribe && Mic.canTranscribe && !phone();
  const scriptNote = s => ({ server: 'Your script appears a few seconds after each answer.', browser: 'Your script is written while you speak.', none: 'Sign in to get an automatic script on this device.', off: 'Automatic script is turned off in Settings.' })[scriptFrom(s)];

  function start(questions, { mode, title }) {
    if (!questions.length) return;
    const s = Store.settings(), strict = mode !== 'free';
    run = { id: uid(), mode, title, strict, questions, i: 0, s, t: EXAM, token: 0, phase: 'ready' };
    location.hash = '#/session';
    ready();
  }

  const el = () => document.getElementById('app');

  function ready() {
    const r = run;
    el().innerHTML = `<h1>${esc(r.title)}</h1><div class="card">
      <p>${r.questions.length} question${r.questions.length > 1 ? 's' : ''}. ${r.strict ? 'Exam rules: standard timing, no pausing and no restarting.' : 'You can pause, restart or finish an answer early.'}</p>
      <p class="soft">${r.mode === 'free' ? 'Each question has its own time limit, from 10 to 45 seconds depending on the mood.' : `Part 1: ${r.t.p1} s per answer. Part 2: ${r.t.prep} s preparation, ${r.t.p2} s speaking. Part 3: ${r.t.p3} s per answer.`} Recording starts and stops with the answer timer.</p>
      <p>Microphone: <b id="micStatus">${esc(Mic.status)}</b></p>
      <p class="soft">${scriptNote(r.s)} ${Cloud.user ? '' : '<a href="#/account">Sign in to save your progress online.</a>'}</p>
      <div class="row"><button id="go">Allow microphone and start</button><button id="noMic" class="ghost" hidden>Practise without recording</button></div></div>`;
    document.getElementById('go').onclick = async e => {
      e.target.disabled = true;
      if (r.s.voice) Voice.unlock();
      const ok = !r.s.record || await Mic.request(); // script-only mode leaves the mic to speech recognition
      if (run !== r) return Mic.release();
      if (ok) return begin();
      e.target.disabled = false; e.target.textContent = 'Try the microphone again';
      document.getElementById('micStatus').textContent = Mic.status + '.';
      document.getElementById('noMic').hidden = false;
    };
    document.getElementById('noMic').onclick = () => begin();
    showMascot();
  }

  function showMascot() {
    if (window.Mascot) Mascot.show(() => Voice.playing ? 'speaking' : run && run.take && run.take.listening ? 'listening' : 'idle', () => Voice.level());
  }

  async function begin() {
    await Store.put('sessions', { id: run.id, mode: run.mode, title: run.title, at: Date.now() });
    ask();
  }

  async function ask() {
    const r = run, q = r.questions[r.i], token = ++r.token;
    const prev = r.questions[r.i - 1], newPart = r.strict && (!prev || prev.part !== q.part);
    r.phase = 'asking';
    el().innerHTML = `
      <div class="examiner"><div class="avatar talking" id="face">${window.Art ? Art.examiner() : '<i></i><i></i><i></i><i></i>'}</div><div style="min-width:0"><b>Examiner</b><div class="soft" id="say"></div></div></div>
      <p><span class="tag">${PART_NAMES[q.part]}</span><span class="tag">${esc(q.topic)}</span>${q.part === 4 ? `<span class="tag time">${q.time} seconds</span>` : ''}<span class="soft">Question ${r.i + 1} of ${r.questions.length}</span></p>
      <div class="card">${cueHTML(q)}</div>
      <div class="card stage">
        <div class="soft" id="phase">Listen to the question</div>
        <div class="ring" id="ring"><div class="clock" id="clock" role="timer">--</div></div>
        <div class="wave" id="wave" aria-hidden="true">${'<i></i>'.repeat(28)}</div>
        <p><span class="rec" id="rec">Not recording</span></p>
        <div class="script"><b>Live captions</b><div id="live" class="caption">${liveOn(r.s) ? '<span class="soft">Start speaking and your words appear here.</span>' : esc(r.lastScript || scriptNote(r.s))}</div></div>
        <div class="row" style="justify-content:center">
          <button id="skipPrep" hidden>Start speaking now</button>
          <button id="pause" class="ghost" hidden>Pause</button>
          <button id="reset" class="ghost" hidden>Restart answer</button>
          <button id="done" hidden>I've finished</button>
          <button id="quit" class="danger">End session</button>
        </div>
      </div>
      <div class="card" id="planBox" hidden><label>Your preparation notes<textarea id="plan"></textarea></label></div>`;
    const $ = id => document.getElementById(id);
    showMascot();
    $('quit').onclick = quit;
    const parts = [q.text];
    if (q.part === 2) parts.unshift(PHRASES.cue);
    if (newPart) parts.unshift(PHRASES['part' + q.part]);
    $('say').textContent = parts.join(' ');
    if (r.s.voice) await Voice.speak(parts); else await new Promise(f => setTimeout(f, 600));
    if (run !== r || r.token !== token) return;
    $('face').classList.remove('talking');
    if (q.part === 2) prepare(); else answer();
  }

  function countdown(seconds, onEnd) {
    stopClock();
    const r = run, c = { total: seconds * 1000, left: seconds * 1000, end: Date.now() + seconds * 1000 };
    const draw = () => {
      const left = c.paused ? c.left : Math.max(0, c.end - Date.now());
      const clock = document.getElementById('clock');
      if (!clock) return;
      clock.textContent = fmt(Math.ceil(left / 1000));
      clock.classList.toggle('warn', left <= 5000);
      document.getElementById('ring').style.setProperty('--p', left / c.total);
      if (left <= 0 && !c.paused) { stopClock(); onEnd(); }
    };
    c.id = setInterval(draw, 200); r.clock = c; draw();
  }
  function stopClock() { if (run && run.clock) clearInterval(run.clock.id); }

  function prepare() {
    const r = run, $ = id => document.getElementById(id);
    r.phase = 'prep';
    $('phase').textContent = 'Preparation time (not recorded)';
    $('planBox').hidden = false;
    if (!r.strict) {
      $('skipPrep').hidden = false; $('skipPrep').onclick = () => { stopClock(); answer(); };
      $('pause').hidden = false; $('pause').onclick = togglePause;
    }
    countdown(r.t.prep, answer);
  }

  function answer() {
    const r = run, q = r.questions[r.i], $ = id => document.getElementById(id);
    r.phase = 'answer';
    const seconds = q.part === 4 ? q.time : q.part === 1 ? r.t.p1 : q.part === 2 ? r.t.p2 : r.t.p3;
    r.take = new Take({ transcribe: liveOn(r.s) && (Mic.status === 'granted' || !r.s.record), lang: r.s.lang, onText: t => { const l = $('live'); if (l) { l.textContent = t; l.scrollTop = l.scrollHeight; } } });
    r.take.start();
    $('phase').textContent = 'Speak now';
    $('skipPrep').hidden = true;
    $('done').hidden = false; $('done').onclick = () => finish(false);
    $('pause').hidden = r.strict; $('pause').textContent = 'Pause'; $('pause').onclick = togglePause;
    $('reset').hidden = r.strict;
    $('reset').onclick = async () => {
      const old = r.take; r.take = null; stopClock(); $('reset').disabled = true;
      await old.stop(); $('reset').disabled = false;
      if (run === r) { $('live').textContent = ''; answer(); }
    };
    indicator();
    Mic.meter($('wave'), () => r.take && r.take.recording);
    countdown(seconds, () => finish(false));
  }

  function indicator() {
    const n = document.getElementById('rec'), on = run.take && run.take.recording;
    n.classList.toggle('on', !!on);
    n.textContent = on ? 'Recording' : run.take && run.take.paused ? 'Paused' : 'Not recording';
  }

  function togglePause() {
    const r = run, c = r.clock, b = document.getElementById('pause');
    if (!c) return;
    if (c.paused) { c.end = Date.now() + c.left; c.paused = false; if (r.take) r.take.resume(); b.textContent = 'Pause'; }
    else { c.left = Math.max(0, c.end - Date.now()); c.paused = true; if (r.take) r.take.pause(); b.textContent = 'Resume'; }
    if (r.phase === 'answer') indicator();
  }

  async function save(r, take, q, plan, cutShort) {
    const res = await take.stop();
    const id = uid();
    const server = res.blob && scriptFrom(r.s) === 'server';
    if (server) res.tStatus = 'pending'; // live captions (if any) stay as the first draft until the server script arrives
    if (res.blob) await Store.put('audio', { id, blob: res.blob });
    await Store.put('attempts', {
      id, sessionId: r.id, qid: q.id, part: q.part, topic: q.topic, question: q.text, mode: r.mode, at: Date.now(),
      duration: res.duration, hasAudio: !!res.blob, mime: res.mime,
      transcript: res.transcript, autoTranscript: res.transcript, tStatus: res.tStatus, tError: res.tError,
      plan, flagged: false, incomplete: cutShort || res.duration < 5, checks: {}, bands: {}, notes: ''
    });
    if (server) Cloud.transcribe(id);
    return id;
  }

  // Stop the current answer (if any), save it, and move on.
  async function finish(cutShort, leaving) {
    const r = run;
    if (!r || !r.take) return;
    const take = r.take, q = r.questions[r.i], plan = document.getElementById('plan')?.value || '';
    r.take = null; r.phase = 'saving'; stopClock(); r.token++;
    const phase = document.getElementById('phase');
    if (phase) { phase.textContent = 'Saving your answer'; document.getElementById('rec').textContent = 'Not recording'; document.getElementById('rec').classList.remove('on'); ['done', 'pause', 'reset', 'quit'].forEach(i => document.getElementById(i).hidden = true); }
    r.saving = save(r, take, q, plan, cutShort);
    const id = await r.saving;
    if (leaving || run !== r) return;
    if (!r.strict && r.s.pauseReview) return between(id);
    next();
  }

  async function between(id) {
    const r = run;
    if (window.Mascot) Mascot.hide();
    el().innerHTML = `<h1>Review your answer</h1><div id="one"></div><div class="row"><button id="next">${r.i + 1 < r.questions.length ? 'Next question' : 'See session summary'}</button></div>`;
    await Views.attemptCard(document.getElementById('one'), id, true);
    document.getElementById('next').onclick = next;
  }

  function next() {
    run.i++;
    if (run.i < run.questions.length) ask(); else end();
  }

  function end() {
    const id = run.id;
    leave();
    location.hash = '#/summary/' + id;
  }

  async function quit() {
    if (!confirm('End this session? Answers you have already given are kept.')) return;
    const r = run;
    if (r.take) await finish(true, true); else if (r.saving) await r.saving;
    if (run === r) end();
  }

  // Called when the user navigates away: keep whatever was recorded.
  function leave() {
    const r = run;
    if (!r) return;
    r.token++; Voice.stop(); stopClock();
    if (window.Mascot) Mascot.hide();
    const pending = r.take ? finish(true, true) : r.saving;
    run = null;
    Promise.resolve(pending).finally(() => { if (!run) Mic.release(); });
  }

  // Show the previous answer's script as soon as it arrives.
  window.addEventListener('script-ready', e => {
    const a = e.detail;
    if (!run || a.sessionId !== run.id) return;
    run.lastScript = 'Previous answer: ' + (a.transcript || (a.tStatus === 'empty' ? '(no speech heard)' : '(script failed: ' + a.tError + ')'));
    const box = document.getElementById('live');
    if (box) box.textContent = run.lastScript;
  });
  window.addEventListener('beforeunload', e => { if (run && run.take) { e.preventDefault(); e.returnValue = ''; } });
  window.Session = { start, leave, EXAM, esc, cueHTML, get active() { return !!run; } };
})();
