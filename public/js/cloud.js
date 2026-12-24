/* Sign-in and sync. The browser copy is used first; changes are queued and sent to the server. */
(function () {
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
  const write = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  let auth = read('ism-auth', null), queue = read('ism-queue', {}), timer = 0, busy = null;
  const raw = { put: Store.put, get: Store.get, del: Store.del, clear: Store.clear };

  async function api(path, options = {}) {
    const res = await fetch('/api/' + path, { ...options, headers: { ...(auth ? { authorization: 'Bearer ' + auth.token } : {}), ...options.headers } });
    if (res.status === 401 && auth && path !== 'login') { auth = null; write('ism-auth', null); label(); }
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw Object.assign(new Error(body.error || 'The server could not be reached (' + res.status + ').'), { status: res.status });
    }
    return res;
  }

  function mark(store, id, op) {
    queue[store + ':' + id] = { op, n: Date.now() + Math.random() };
    write('ism-queue', queue);
    clearTimeout(timer); timer = setTimeout(flush, 1500);
  }
  Store.put = async (s, v) => { await raw.put(s, v); mark(s, v.id, 'put'); };
  Store.del = async (s, id) => { await raw.del(s, id); mark(s, id, 'del'); };
  Store.clear = async () => { if (auth) await api('data', { method: 'DELETE' }); queue = {}; write('ism-queue', queue); await raw.clear(); };
  Store.get = async (s, id) => {
    const local = await raw.get(s, id);
    if (local || s !== 'audio' || !auth) return local;
    try { const rec = { id, blob: await (await api('audio/' + id)).blob() }; await raw.put('audio', rec); return rec; } catch (e) { return null; }
  };

  function flush() {
    if (busy) return busy;
    if (!auth || !navigator.onLine) return Promise.resolve();
    busy = (async () => {
      for (const [key, job] of Object.entries(queue)) {
        const [store, id] = key.split(':'), path = (store === 'audio' ? 'audio/' : `item/${store}/`) + id;
        try {
          if (job.op === 'del') await api(path, { method: 'DELETE' });
          else {
            const v = await raw.get(store, id);
            if (v) await api(path, store === 'audio' ? { method: 'PUT', body: v.blob, headers: { 'content-type': v.blob.type || 'audio/webm' } } : { method: 'PUT', body: JSON.stringify(v), headers: { 'content-type': 'application/json' } });
          }
        } catch (e) {
          if (![400, 413].includes(e.status)) break; // try again later
        }
        if (queue[key]?.n === job.n) delete queue[key];
        write('ism-queue', queue);
      }
      label();
    })().finally(() => { busy = null; });
    return busy;
  }

  async function pull() {
    if (!auth) return;
    const data = await (await api('sync')).json();
    for (const s of ['sessions', 'attempts', 'learning', 'lab']) for (const v of (data[s] || [])) if (!queue[s + ':' + v.id]) await raw.put(s, v);
  }

  // The password never leaves the device; only this slow-to-guess key is sent.
  async function derive(name, password) {
    const enc = new TextEncoder();
    const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('ism:' + name), iterations: 310000 }, base, 256);
    return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
  }

  async function signIn(mode, name, password, code = '', displayName = '') {
    name = name.trim().toLowerCase();
    if (password.length < (mode === 'register' ? 8 : 6)) throw new Error('Use a password of at least ' + (mode === 'register' ? 8 : 6) + ' characters.');
    const res = await api(mode, { method: 'POST', body: JSON.stringify({ name, key: await derive(name, password), displayName: String(displayName || '').trim() }), headers: { 'content-type': 'application/json' } });
    auth = await res.json(); write('ism-auth', auth); window.dispatchEvent(new Event('role-change'));
    // Anything practised before signing in is uploaded to this account.
    for (const s of ['sessions', 'attempts', 'audio', 'learning', 'lab']) for (const v of await Store.all(s)) queue[s + ':' + v.id] = { op: 'put', n: Math.random() };
    write('ism-queue', queue);
    await flush(); await pull(); label();
  }

  // One-time owner setup. The secret is typed on this screen and sent only to this site's own Worker.
  async function ownerSetup(secret, name, password, displayName) {
    name = name.trim().toLowerCase();
    if (password.length < 8) throw new Error('Use a password of at least 8 characters.');
    const res = await api('owner/setup', { method: 'POST', body: JSON.stringify({ name, key: await derive(name, password), displayName: String(displayName || '').trim() }), headers: { 'content-type': 'application/json', 'x-owner-setup-secret': secret.trim() } });
    auth = await res.json(); write('ism-auth', auth); window.dispatchEvent(new Event('role-change'));
    await pull(); label();
  }

  async function signOut() {
    await flush();
    if (auth && Object.keys(queue).length && !confirm('Some progress has not been uploaded yet and will be lost. Sign out anyway?')) return false;
    try { await api('logout', { method: 'POST' }); } catch (e) {}
    auth = null; write('ism-auth', null); queue = {}; write('ism-queue', queue);
    await raw.clear(); label();
    return true;
  }

  // Script from the saved recording. The result is written onto the attempt.
  const working = new Set();
  async function transcribe(id) {
    if (working.has(id)) return;
    working.add(id);
    const audio = await Store.get('audio', id), a = await Store.get('attempts', id);
    if (audio && a) {
      let text = '', status = 'failed', error = '';
      try {
        text = (await (await api('transcribe', { method: 'POST', body: audio.blob })).json()).text;
        status = text ? 'ok' : 'empty';
      } catch (e) { error = e.message; }
      const now = await Store.get('attempts', id);
      if (now) {
        if (text && (!now.transcript || now.transcript === now.autoTranscript)) now.transcript = now.autoTranscript = text;
        now.tStatus = status === 'failed' && now.transcript ? 'ok' : status; now.tError = error;
        await Store.put('attempts', now);
        window.dispatchEvent(new CustomEvent('script-ready', { detail: now }));
      }
    }
    working.delete(id);
  }

  async function refreshUser() {
    if (!auth?.token) return null;
    try { const me = await (await api('me')).json(); auth = { ...auth, ...me }; write('ism-auth', auth); label(); window.dispatchEvent(new Event('role-change')); return me; }
    catch (e) { return null; }
  }

  function label() {
    const n = document.getElementById('who');
    if (n) (n.querySelector('span') || n).textContent = auth ? auth.name.split('@')[0] : 'Sign in';
  }

  window.Cloud = { ownerSetup, get user() { return auth?.name || null; }, get role() { return auth?.role || 'student'; }, get displayName() { return auth?.displayName || auth?.display_name || auth?.name || ''; }, get waiting() { return Object.keys(queue).length; }, api, signIn, signOut, flush, pull, transcribe, refreshUser, deriveKey: derive };
  window.addEventListener('online', flush);
  setInterval(flush, 30000);
  label();
  flush().then(pull).then(refreshUser).then(async () => {
    (await Store.all('attempts')).filter(a => a.tStatus === 'pending').forEach(a => transcribe(a.id));
    window.dispatchEvent(new Event('synced'));
  }).catch(() => {});
})();
