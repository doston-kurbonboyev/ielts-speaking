/* Microphone, MediaRecorder, speech recognition and the examiner's voice. Each fails independently. */
(function () {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
  let stream = null, idle = 0;
  const Mic = {
    status: 'not requested',
    canRecord: !!(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
    canTranscribe: !!SR,
    problem() {
      const ua = navigator.userAgent;
      if (/Telegram|Instagram|FBAN|FBAV|; wv\)/i.test(ua) || window.TelegramWebviewProxy) return 'blocked: this is a browser inside another app. Open the page in Chrome (Android) or Safari (iPhone)';
      if (location.protocol === 'content:' || !window.isSecureContext) return 'blocked: this copy was opened as a file or over plain http. Open it from an https web address';
      if (!Mic.canRecord) return 'unsupported: use an up-to-date Chrome, Edge or Safari';
      return '';
    },
    async request() {
      clearTimeout(idle);
      const blocked = Mic.problem();
      if (blocked) { Mic.status = blocked; return false; }
      if (stream && stream.getAudioTracks().some(t => t.readyState === 'live')) return true;
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); Mic.status = 'granted'; return true; }
      catch (e) {
        Mic.status = e.name === 'NotAllowedError' ? (window.self !== window.top ? 'blocked inside this preview. Download the file or open the web address in a browser tab' : 'denied. Allow the microphone for this page in the browser and in the phone or computer privacy settings') : e.name === 'NotFoundError' ? 'no microphone found' : e.name === 'NotReadableError' ? 'busy: close other apps that are using the microphone' : 'error: ' + e.name;
        return false;
      }
    },
    // Keep the microphone open for a while between sessions, so the browser does not ask again.
    release() { clearTimeout(idle); idle = setTimeout(() => { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; }, 5 * 60e3); }
  };

  /* One Take = one answer. start(), pause(), resume(), stop() -> {blob, mime, duration, transcript, tStatus} */
  class Take {
    constructor({ transcribe, lang, onText }) {
      Object.assign(this, { transcribe, lang, onText, chunks: [], finals: [], current: [], interim: '', ms: 0, error: null, active: false });
    }
    start() {
      this.active = true;
      if (stream) {
        try {
          const type = TYPES.find(t => MediaRecorder.isTypeSupported(t));
          this.rec = new MediaRecorder(stream, { audioBitsPerSecond: 32000, ...(type ? { mimeType: type } : {}) });
          this.rec.ondataavailable = e => { if (e.data.size) this.chunks.push(e.data); };
          this.rec.start(1000);
        } catch (e) { this.rec = null; console.warn('Recording failed', e); }
      }
      this.since = Date.now();
      if (this.transcribe && SR) this._listen();
    }
    get recording() { return !!this.rec && this.rec.state === 'recording'; }
    // True while the microphone is really capturing: recording, or speech recognition in script-only mode.
    get listening() { return this.active && !this.paused && (this.recording || (!!this.sr && !this.error)); }
    _listen() {
      const r = new SR();
      r.lang = this.lang; r.continuous = true; r.interimResults = true;
      r.onresult = e => {
        const done = [];
        let interim = '';
        for (let i = 0; i < e.results.length; i++) {
          const t = e.results[i][0].transcript.trim();
          if (!t) continue;
          if (!e.results[i].isFinal) { interim += t + ' '; continue; }
          const last = done[done.length - 1];
          if (last && t.toLowerCase().startsWith(last.toLowerCase())) done[done.length - 1] = t; else done.push(t);
        }
        this.current = done; this.interim = interim.trim();
        if (this.onText) this.onText(this.text());
      };
      r.onerror = e => { if (e.error !== 'no-speech' && e.error !== 'aborted') this.error = e.error; };
      r.onend = () => {
        this._keep();
        // Browsers end recognition after silences, so restart while the answer is still running.
        if (this.active && !this.paused && !this.error && this.sr === r) this._listen();
        else if (this.ended) this.ended();
      };
      this.sr = r;
      try { r.start(); } catch (e) { this.error = 'could-not-start'; this.sr = null; }
    }
    text() { return [...this.finals, ...this.current, this.interim].filter(Boolean).join(' ').trim(); }
    _keep() { this.finals = [this.text()].filter(Boolean); this.current = []; this.interim = ''; }
    pause() {
      if (this.paused) return;
      this.paused = true; this.ms += Date.now() - this.since;
      if (this.recording) this.rec.pause();
      if (this.sr) this.sr.stop();
    }
    resume() {
      if (!this.paused) return;
      this.paused = false; this.since = Date.now();
      if (this.rec && this.rec.state === 'paused') this.rec.resume();
      if (this.transcribe && SR && !this.error) this._listen();
    }
    async stop() {
      if (!this.paused) this.ms += Date.now() - this.since;
      this.active = false;
      const audio = new Promise(done => {
        if (!this.rec || this.rec.state === 'inactive') return done(null);
        this.rec.onstop = () => done(this.chunks.length ? new Blob(this.chunks, { type: this.rec.mimeType }) : null);
        this.rec.stop();
      });
      const words = new Promise(done => {
        if (!this.sr || this.paused) return done();
        this.ended = done; this.sr.stop(); setTimeout(done, 2000);
      });
      const [blob] = await Promise.all([audio, words]);
      if (this.sr) { this.sr.onresult = this.sr.onend = null; }
      this._keep();
      const transcript = this.text();
      const tStatus = !this.transcribe ? 'off' : !SR ? 'unsupported' : this.error ? (transcript ? 'partial' : 'failed') : transcript ? 'ok' : 'empty';
      return { blob, mime: blob ? blob.type : '', duration: Math.round(this.ms / 100) / 10, transcript, tStatus, tError: this.error };
    }
  }

  // Browser voices vary a lot in quality, so rank them and prefer natural-sounding female English voices.
  function score(v) {
    const n = v.name;
    let p = 0;
    if (/natural|neural/i.test(n)) p += 100;
    if (/premium|enhanced/i.test(n)) p += 90;
    if (/Google UK English Female/i.test(n)) p += 80;
    else if (/Google US English/i.test(n)) p += 70;
    if (/\b(Sonia|Libby|Maisie|Jenny|Aria|Ava|Emma|Michelle|Natasha)\b/i.test(n)) p += 30;
    if (/\b(Samantha|Serena|Kate|Karen|Moira|Tessa|Martha|Stephanie)\b/i.test(n)) p += 50;
    if (/female|Zira|Hazel|Susan/i.test(n)) p += 10;
    if (/\bmale\b|David|George|Mark|Ryan|Guy|Daniel|Fred|Albert|Ralph|Zarvox|eSpeak|Bells|Bubbles|Whisper|Organ|Trinoids|Grandma|Grandpa/i.test(n)) p -= 60;
    if (v.lang.replace('_', '-') === 'en-GB') p += 5;
    return p;
  }
  const synth = window.speechSynthesis;
  // Recorded neural-voice clips (public/audio), when they have been generated.
  const player = new Audio();
  let clips = new Set(), turn = 0, release = null;
  const loaded = fetch('audio/index.json').then(r => r.ok ? r.json() : null).then(d => { if (d) clips = new Set(d.clips); }).catch(() => {});

  // Mouth movement: a silent copy of each clip feeds an AnalyserNode. The audible <audio> element is never rerouted,
  // so a failure here cannot mute the examiner.
  const AC = window.AudioContext || window.webkitAudioContext;
  let lip = null, lipNode = null, lipAnalyser = null, lipData = null, speaking = false;
  function lipStop() { if (lipNode) { try { lipNode.stop(); } catch (e) {} lipNode.disconnect(); lipNode = null; } }
  async function lipStart(src) {
    lipStop();
    if (!lip || lip.state !== 'running') return;
    try {
      const buffer = await lip.decodeAudioData(await (await fetch(src)).arrayBuffer());
      if (player.paused || player.ended || !player.src.endsWith(src)) return;
      lipStop();
      lipNode = lip.createBufferSource(); lipNode.buffer = buffer; lipNode.playbackRate.value = player.playbackRate;
      lipNode.connect(lipAnalyser); lipNode.start(0, Math.min(player.currentTime, buffer.duration));
    } catch (e) {}
  }
  const isClip = () => player.src.endsWith('.mp3');
  player.addEventListener('playing', () => { if (isClip()) { speaking = true; lipStart(player.src.slice(player.src.lastIndexOf('audio/'))); } });
  ['pause', 'ended', 'error', 'waiting', 'emptied'].forEach(type => player.addEventListener(type, () => { speaking = false; lipStop(); }));

  const playClip = name => new Promise(done => {
    release = done;
    player.onended = () => done(true);
    player.onerror = () => done(false);
    player.src = `audio/${name}.mp3`;
    player.playbackRate = Store.settings().rate / 0.95;
    player.play().catch(() => done(false));
  });
  const Voice = {
    // Call from a tap so that phones allow sound later.
    get playing() { return speaking; },
    // Loudness 0..1 of the clip being played, or null when it cannot be measured (browser voice).
    level() {
      if (!speaking || !lipNode) return null;
      lipAnalyser.getByteTimeDomainData(lipData);
      let sum = 0;
      for (const v of lipData) sum += ((v - 128) / 128) ** 2;
      return Math.min(1, Math.sqrt(sum / lipData.length) * 4);
    },
    unlock() {
      try {
        if (AC && !lip) {
          lip = new AC(); lipAnalyser = lip.createAnalyser(); lipAnalyser.fftSize = 256; lipData = new Uint8Array(lipAnalyser.fftSize);
          const mute = lip.createGain(); mute.gain.value = 0; lipAnalyser.connect(mute); mute.connect(lip.destination);
        }
        if (lip) lip.resume();
      } catch (e) { lip = null; }
      player.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
      player.play().catch(() => {});
      if (synth) synth.speak(new SpeechSynthesisUtterance(''));
    },
    async speak(parts) {
      const mine = ++turn;
      await loaded;
      for (const text of parts) {
        if (mine !== turn) return;
        const name = window.clipName(text);
        if (!(clips.has(name) && await playClip(name)) && mine === turn) await Voice.say(text, Store.settings().lang);
      }
    },
    list: () => synth ? synth.getVoices().filter(v => /^en/i.test(v.lang)).sort((a, b) => score(b) - score(a)) : [],
    onChange(fn) { if (synth) synth.onvoiceschanged = fn; },
    say(text, lang) {
      return new Promise(done => {
        if (!synth) return done();
        synth.cancel();
        const s = Store.settings(), list = Voice.list();
        const u = new SpeechSynthesisUtterance(text);
        const v = list.find(x => x.name === s.voiceName) || list[0];
        if (v) { u.voice = v; u.lang = v.lang; } else u.lang = lang;
        u.rate = s.rate; u.pitch = 1;
        let finished = false;
        const mine = turn;
        const end = () => { if (!finished) { finished = true; if (mine === turn) speaking = false; done(); } };
        u.onstart = () => { if (mine === turn && !finished) speaking = true; };
        u.onpause = () => { speaking = false; };
        u.onresume = () => { speaking = true; };
        u.onend = u.onerror = end;
        setTimeout(end, 2500 + text.length * 100); // some browsers never fire onend
        synth.speak(u);
      });
    },
    stop() { turn++; speaking = false; lipStop(); player.pause(); if (release) release(true); if (synth) synth.cancel(); }
  };
  if (synth) synth.getVoices(); // starts loading the voice list

  // Live microphone level drawn as bars while recording.
  let ctx = null, source = null, analyser = null, sourceStream = null, frame = 0;
  Mic.meter = (box, isOn) => {
    cancelAnimationFrame(frame);
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!stream || !AC) return;
    try {
      ctx = ctx || new AC(); ctx.resume();
      if (sourceStream !== stream) { if (source) source.disconnect(); analyser = ctx.createAnalyser(); analyser.fftSize = 128; source = ctx.createMediaStreamSource(stream); source.connect(analyser); sourceStream = stream; }
    } catch (e) { return; }
    const data = new Uint8Array(analyser.frequencyBinCount), bars = box.children;
    const draw = () => {
      if (!box.isConnected) return;
      analyser.getByteFrequencyData(data);
      const on = isOn();
      for (let i = 0; i < bars.length; i++) bars[i].style.transform = `scaleY(${on ? Math.max(.08, data[i + 1] / 255) : .08})`;
      frame = requestAnimationFrame(draw);
    };
    draw();
  };
  Object.assign(window, { Mic, Take, Voice });
})();
