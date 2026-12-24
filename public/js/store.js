/* Persistence: IndexedDB for sessions, attempts and audio; memory fallback; settings in localStorage. */
(function () {
  const STORES = ['sessions', 'attempts', 'audio', 'learning', 'lab'];
  const mem = { sessions: new Map(), attempts: new Map(), audio: new Map(), learning: new Map(), lab: new Map() };
  let dbp = null;
  const Store = { persistent: true };
  function open() {
    return dbp || (dbp = new Promise(resolve => {
      let req;
      try { req = indexedDB.open('ielts-speaking-master', 3); } catch (e) { Store.persistent = false; return resolve(null); }
      req.onupgradeneeded = () => STORES.forEach(s => { if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s, { keyPath: 'id' }); });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => { Store.persistent = false; resolve(null); };
    }));
  }
  async function run(store, mode, fn) {
    const db = await open();
    if (!db) return null;
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, mode), req = fn(tx.objectStore(store));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  }
  Store.put = async (s, v) => { mem[s].set(v.id, v); try { await run(s, 'readwrite', o => o.put(v)); } catch (e) { Store.persistent = false; console.warn('Could not save', e); } };
  Store.get = async (s, id) => {
    if (mem[s].has(id)) return mem[s].get(id);
    const v = await run(s, 'readonly', o => o.get(id));
    if (v && !mem[s].has(id)) mem[s].set(id, v); // one shared object, so edits do not overwrite each other
    return mem[s].get(id) || null;
  };
  Store.all = async s => (await open()) && Store.persistent ? run(s, 'readonly', o => o.getAll()) : [...mem[s].values()];
  Store.del = async (s, id) => { mem[s].delete(id); await run(s, 'readwrite', o => o.delete(id)); };
  Store.clear = async () => { for (const s of STORES) { mem[s].clear(); await run(s, 'readwrite', o => o.clear()); } };

  const FIXED = { p1: 60, prep: 60, p2: 120, p3: 30 }; // standard IELTS timing, not changeable
  const DEFAULTS = { ...FIXED, voice: true, voiceName: '', rate: 0.95, lang: 'en-GB', transcribe: true, record: true, pauseReview: false };
  Store.settings = () => { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem('ism-settings') || '{}'), ...FIXED }; } catch (e) { return { ...DEFAULTS }; } };
  Store.saveSettings = s => { try { localStorage.setItem('ism-settings', JSON.stringify(s)); } catch (e) {} };
  Store.DEFAULTS = DEFAULTS;
  // Saved profiles come from several app versions. Repair any field with the wrong shape instead of crashing.
  Store.cleanProfile = p => {
    p = p && typeof p === 'object' ? p : { id: 'profile' };
    const arr = v => Array.isArray(v) ? v : [];
    p.learned = arr(p.learned); p.saved = arr(p.saved); p.myWords = arr(p.myWords);
    p.reading = Array.isArray(p.reading) ? p.reading.filter(x => typeof x === 'string') : (p.reading && typeof p.reading === 'object' ? Object.keys(p.reading) : []);
    if (Array.isArray(p.notes)) p.notes = p.notes.filter(n => n && typeof n === 'object' && n.articleId);
    else if (p.notes && typeof p.notes === 'object') p.notes = Object.entries(p.notes).filter(([, t]) => typeof t === 'string' && t.trim()).map(([id, text]) => ({ id: 'note-' + id, articleId: id, title: id, text, updated: Date.now() }));
    else p.notes = [];
    p.highlights = p.highlights && typeof p.highlights === 'object' && !Array.isArray(p.highlights) ? p.highlights : {};
    p.goal = Number(p.goal) > 0 ? Number(p.goal) : 5;
    if (p.pron && typeof p.pron === 'object') {
      const q = p.pron; q.log = arr(q.log); q.hard = q.hard && typeof q.hard === 'object' && !Array.isArray(q.hard) ? q.hard : {};
      q.pairs = q.pairs && typeof q.pairs === 'object' ? { right: Number(q.pairs.right) || 0, total: Number(q.pairs.total) || 0 } : { right: 0, total: 0 };
      q.confused = q.confused && typeof q.confused === 'object' && !Array.isArray(q.confused) ? q.confused : {};
    } else p.pron = undefined;
    return p;
  };
  window.Store = Store;
})();
