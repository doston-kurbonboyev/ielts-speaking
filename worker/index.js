/* Backend: accounts, saved progress, recordings and speech-to-text. Cloudflare Workers + D1 + Workers AI. */
const MAX_AUDIO = 1_900_000;          // D1 row limit is 2 MB
const USER_AUDIO_CAP = 25_000_000;    // oldest recordings are removed beyond this
const DAILY_SCRIPTS = 200;            // per user, protects the free allowance
const GUEST_SCRIPTS = 60;             // per network address for visitors without an account
const SCHEMA = [
  'CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, name TEXT UNIQUE, salt TEXT, hash TEXT, fails INTEGER DEFAULT 0, locked INTEGER DEFAULT 0)',
  'CREATE TABLE IF NOT EXISTS tokens (hash TEXT PRIMARY KEY, user INTEGER, expires INTEGER)',
  'CREATE TABLE IF NOT EXISTS items (user INTEGER, store TEXT, id TEXT, data TEXT, PRIMARY KEY (user, store, id))',
  'CREATE TABLE IF NOT EXISTS audio (user INTEGER, id TEXT, mime TEXT, size INTEGER, at INTEGER, data BLOB, PRIMARY KEY (user, id))',
  'CREATE TABLE IF NOT EXISTS joined (user INTEGER PRIMARY KEY, at INTEGER)',
  'CREATE TABLE IF NOT EXISTS usage (user INTEGER, day TEXT, n INTEGER, PRIMARY KEY (user, day))'
];
let ready = false;

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const fail = (status, error) => json({ error }, status);
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const sha = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const base64 = buf => { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };

async function newToken(db, user, name) {
  const token = random();
  await db.prepare('INSERT INTO tokens VALUES (?, ?, ?)').bind(await sha(token), user, Date.now() + 90 * 864e5).run();
  return json({ token, name });
}

// The browser sends a slow PBKDF2 key, never the password itself; it is hashed again with a random salt here.
// Email through Resend. Does nothing until the two secrets are set in Cloudflare.
async function sendMail(env, subject, text) {
  if (!env.RESEND_API_KEY || !env.REPORT_EMAIL) return;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ from: 'IELTS Speaking Master <onboarding@resend.dev>', to: [env.REPORT_EMAIL], subject, text })
  });
  if (!res.ok) console.error('Email failed', res.status, await res.text());
}

// Daily summary: new accounts and each student's practice in the last 24 hours.
async function dailyReport(env) {
  const db = env.DB, since = Date.now() - 864e5;
  await db.batch(SCHEMA.map(s => db.prepare(s)));
  const total = await db.prepare('SELECT COUNT(*) AS n FROM users').first();
  const fresh = (await db.prepare('SELECT u.name AS name FROM joined j JOIN users u ON u.id = j.user WHERE j.at > ? ORDER BY j.at').bind(since).all()).results;
  const active = (await db.prepare(`SELECT u.name AS name, COUNT(*) AS answers, ROUND(SUM(json_extract(i.data, '$.duration')) / 60.0, 1) AS minutes,
      SUM(json_extract(i.data, '$.flagged')) AS difficult
    FROM items i JOIN users u ON u.id = i.user
    WHERE i.store = 'attempts' AND json_extract(i.data, '$.at') > ? GROUP BY u.id ORDER BY answers DESC`).bind(since).all()).results;
  const text = [
    `Accounts in total: ${total.n}`, '',
    `New in the last 24 hours: ${fresh.length}`, ...fresh.map(u => '  ' + u.name), '',
    `Practised in the last 24 hours: ${active.length}`,
    ...active.map(a => `  ${a.name}: ${a.answers} answers, ${a.minutes} minutes spoken, ${a.difficult || 0} marked difficult`)
  ].join('\n');
  await sendMail(env, `IELTS daily report: ${active.length} practised, ${fresh.length} new`, text);
}

async function account(req, env, path, ctx) {
  const { name = '', key = '', code = '' } = await req.json().catch(() => ({}));
  const db = env.DB, user = String(name).trim().toLowerCase();
  if (!/^[a-z0-9_.@+-]{3,60}$/.test(user) || !/^[0-9a-f]{64}$/.test(key)) return fail(400, 'Use an email address, or 3 to 60 letters, numbers, dots, dashes or underscores (no spaces).');
  const row = await db.prepare('SELECT * FROM users WHERE name = ?').bind(user).first();
  if (path === '/api/register') {
    if (env.SIGNUP_CODE && code !== env.SIGNUP_CODE) return fail(403, 'Wrong class code.');
    if (row) return fail(409, 'That username is taken.');
    const salt = random();
    const made = await db.prepare('INSERT INTO users (name, salt, hash) VALUES (?, ?, ?) RETURNING id').bind(user, salt, await sha(salt + key)).first();
    await db.prepare('INSERT OR REPLACE INTO joined VALUES (?, ?)').bind(made.id, Date.now()).run();
    ctx.waitUntil(sendMail(env, 'New student: ' + user, `${user} has just created an account.`).catch(e => console.error(e)));
    return newToken(db, made.id, user);
  }
  if (row && row.locked > Date.now()) return fail(429, 'Too many wrong passwords. Try again in 15 minutes.');
  if (!row || (await sha(row.salt + key)) !== row.hash) {
    if (row) await db.prepare('UPDATE users SET fails = (fails + 1) % 8, locked = CASE WHEN fails >= 7 THEN ? ELSE locked END WHERE id = ?').bind(Date.now() + 9e5, row.id).run();
    return fail(401, 'Wrong username or password.');
  }
  await db.prepare('UPDATE users SET fails = 0 WHERE id = ?').bind(row.id).run();
  return newToken(db, row.id, user);
}

async function transcribe(req, env, who, limit) {
  const data = await req.arrayBuffer();
  if (!data.byteLength || data.byteLength > MAX_AUDIO) return fail(413, 'Recording too large.');
  const day = new Date().toISOString().slice(0, 10);
  const used = await env.DB.prepare('INSERT INTO usage VALUES (?, ?, 1) ON CONFLICT (user, day) DO UPDATE SET n = n + 1 RETURNING n').bind(who, day).first();
  if (used.n > limit) return fail(429, 'Daily script limit reached.');
  try {
    const result = await env.AI.run('@cf/openai/whisper-large-v3-turbo', { audio: base64(data), language: 'en', vad_filter: true });
    return json({ text: String(result.text || '').trim() });
  } catch (e) {
    console.error(e);
    return fail(503, 'The script service is unavailable right now.');
  }
}

async function api(req, env, path, ctx) {
  const db = env.DB, method = req.method;
  if (!ready) { await db.batch(SCHEMA.map(s => db.prepare(s))); ready = true; }
  if (method === 'POST' && (path === '/api/register' || path === '/api/login')) return account(req, env, path, ctx);

  const bearer = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
  const session = bearer && await db.prepare('SELECT user FROM tokens WHERE hash = ? AND expires > ?').bind(await sha(bearer), Date.now()).first();
  if (path === '/api/transcribe' && method === 'POST' && !bearer && !env.SIGNUP_CODE) {
    return transcribe(req, env, 'guest:' + await sha(req.headers.get('cf-connecting-ip') || 'local'), GUEST_SCRIPTS);
  }
  if (!session) return fail(401, 'Please sign in again.');
  const user = session.user;
  let m;

  if (path === '/api/logout' && method === 'POST') {
    await db.prepare('DELETE FROM tokens WHERE hash = ?').bind(await sha(bearer)).run();
    return json({});
  }
  if (path === '/api/sync' && method === 'GET') {
    const { results } = await db.prepare('SELECT store, data FROM items WHERE user = ?').bind(user).all();
    const out = { sessions: [], attempts: [], learning: [] };
    results.forEach(r => out[r.store].push(JSON.parse(r.data)));
    return json(out);
  }
  if ((m = path.match(/^\/api\/item\/(sessions|attempts|learning)\/([\w-]{1,40})$/))) {
    if (method === 'DELETE') { await db.prepare('DELETE FROM items WHERE user = ? AND store = ? AND id = ?').bind(user, m[1], m[2]).run(); return json({}); }
    if (method === 'PUT') {
      const text = await req.text();
      if (text.length > 100_000) return fail(413, 'Too large.');
      let data; try { data = JSON.parse(text); } catch (e) { return fail(400, 'Bad data.'); }
      if (!data || data.id !== m[2]) return fail(400, 'Bad data.');
      await db.prepare('INSERT OR REPLACE INTO items VALUES (?, ?, ?, ?)').bind(user, m[1], m[2], text).run();
      return json({});
    }
  }
  if ((m = path.match(/^\/api\/audio\/([\w-]{1,40})$/))) {
    if (method === 'GET') {
      const row = await db.prepare('SELECT mime, data FROM audio WHERE user = ? AND id = ?').bind(user, m[1]).first();
      return row ? new Response(new Uint8Array(row.data), { headers: { 'content-type': row.mime, 'x-content-type-options': 'nosniff' } }) : fail(404, 'No recording.');
    }
    if (method === 'DELETE') { await db.prepare('DELETE FROM audio WHERE user = ? AND id = ?').bind(user, m[1]).run(); return json({}); }
    if (method === 'PUT') {
      const data = await req.arrayBuffer(), mime = req.headers.get('content-type') || '';
      if (!mime.startsWith('audio/')) return fail(400, 'Not audio.');
      if (data.byteLength > MAX_AUDIO) return fail(413, 'Recording too large.');
      await db.prepare('INSERT OR REPLACE INTO audio VALUES (?, ?, ?, ?, ?, ?)').bind(user, m[1], mime, data.byteLength, Date.now(), data).run();
      await db.prepare('DELETE FROM audio WHERE user = ?1 AND id IN (SELECT id FROM (SELECT id, SUM(size) OVER (ORDER BY at DESC, id) AS total FROM audio WHERE user = ?1) WHERE total > ?2)').bind(user, USER_AUDIO_CAP).run();
      return json({});
    }
  }
  if (path === '/api/transcribe' && method === 'POST') return transcribe(req, env, user, DAILY_SCRIPTS);
  if (path === '/api/data' && method === 'DELETE') {
    await db.batch(['items', 'audio'].map(t => db.prepare(`DELETE FROM ${t} WHERE user = ?`).bind(user)));
    return json({});
  }
  return fail(404, 'Not found.');
}

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(dailyReport(env));
  },
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const path = url.pathname;
    if (!path.startsWith('/api/')) return env.ASSETS.fetch(req);

    const origin = req.headers.get('Origin') || '';
    const allowedOrigins = new Set([
      url.origin,
      'https://ielts-speaking.kurbonboyevdoston01.workers.dev',
      'capacitor://localhost',
      'https://localhost',
      'http://localhost'
    ]);
    const allowed = allowedOrigins.has(origin);

    if (req.method === 'OPTIONS') {
      if (!allowed) return new Response(null, { status: 403 });
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': origin,
          'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
          'Access-Control-Allow-Headers': 'Authorization, Content-Type',
          'Access-Control-Max-Age': '86400',
          'Vary': 'Origin'
        }
      });
    }

    let response;
    try { response = await api(req, env, path, ctx); }
    catch (e) { console.error(e); response = fail(500, 'Server error.'); }

    if (!allowed || !origin) return response;
    const headers = new Headers(response.headers);
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Vary', 'Origin');
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  }
};
