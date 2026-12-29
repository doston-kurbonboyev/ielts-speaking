/* The 3D face of the examiner (public/mascot.html). One iframe is kept for the whole session.
   If it cannot load or draw, it is removed and the page looks and works as it did before. */
(function () {
  const box = document.getElementById('mascot');
  let frame = null, ready = false, failed = false, seen = true, sent = '', hadLevel = false;
  let timer = 0, giveUp = 0, getState = () => 'idle', getLevel = () => null;
  const post = message => { if (frame && frame.contentWindow) frame.contentWindow.postMessage(message, location.origin); };
  const visible = () => !box.hidden && seen && !document.hidden;
  const sendVisible = () => post({ visible: visible() });
  const sendState = () => { sent = getState(); post({ state: sent }); };

  function fail() {
    failed = true; clearTimeout(giveUp); clearInterval(timer);
    if (frame) frame.remove();
    frame = null; box.hidden = true; document.body.classList.remove('has-mascot');
  }
  function hasWebGL() {
    try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
  }
  function load() {
    box.innerHTML = '<div class="mascot-wait"><i></i>Loading your examiner…</div>';
    frame = document.createElement('iframe');
    frame.title = 'Examiner'; frame.tabIndex = -1; frame.loading = 'lazy'; frame.setAttribute('scrolling', 'no');
    frame.onload = () => {
      sendState(); sendVisible();
      clearTimeout(giveUp); if (!ready) giveUp = setTimeout(fail, 15000);
    };
    frame.onerror = fail;
    giveUp = setTimeout(fail, 90000); // slow mobile data
    frame.src = '/mascot.html#embed';
    box.appendChild(frame);
  }
  function tick() {
    const state = getState();
    if (state !== sent) { sent = state; hadLevel = false; post({ state }); }
    const level = state === 'speaking' ? getLevel() : null;
    if (level !== null) { hadLevel = true; post({ level }); }
    else if (hadLevel) { hadLevel = false; post({ state }); } // lets the mouth animate on its own again
  }

  window.addEventListener('message', e => {
    if (!frame || e.source !== frame.contentWindow || e.origin !== location.origin || !e.data) return;
    if (e.data.mascot === 'error') fail();
    if (e.data.mascot === 'ready') { ready = true; clearTimeout(giveUp); box.classList.add('ready'); sendState(); sendVisible(); }
  });
  document.addEventListener('visibilitychange', sendVisible);
  if (window.IntersectionObserver) new IntersectionObserver(entries => { seen = entries[entries.length - 1].isIntersecting; sendVisible(); }).observe(box);

  window.Mascot = {
    show(state, level) {
      if (failed) return;
      if (!hasWebGL()) return fail();
      getState = state; getLevel = level;
      box.hidden = false; document.body.classList.add('has-mascot');
      if (!frame) load();
      clearInterval(timer); timer = setInterval(tick, 50);
      tick(); sendVisible();
    },
    hide() {
      clearInterval(timer);
      box.hidden = true; document.body.classList.remove('has-mascot');
      if (frame) { post({ state: 'idle' }); sent = 'idle'; sendVisible(); }
    }
  };
})();
