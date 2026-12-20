/* Persistence: IndexedDB for sessions, attempts and audio; memory fallback; settings in localStorage. */
(function () {
  const STORES = ['sessions', 'attempts', 'audio', 'learning'];
  const mem = { sessions: new Map(), attempts: new Map(), audio: new Map(), learning: new Map() };
  let dbp = null;
  const Store = { persistent: true };
  function open() {
    return dbp || (dbp = new Promise(resolve => {
      let req;
      try { req = indexedDB.open('ielts-speaking-master', 2); } catch (e) { Store.persistent = false; return resolve(null); }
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
  window.Store = Store;
})();
