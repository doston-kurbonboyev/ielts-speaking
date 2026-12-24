/* Backend: accounts, saved progress, recordings, transcription and AI speaking assessment. */
const MAX_AUDIO = 1_900_000;
const USER_AUDIO_CAP = 25_000_000;
const DAILY_SCRIPTS = 200;
const GUEST_SCRIPTS = 60;
const DAILY_ASSESSMENTS = 15;
const ASSESSMENT_MODEL = '@cf/openai/gpt-oss-20b';
const SCHEMA = [
  'CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, name TEXT UNIQUE, display_name TEXT, salt TEXT, hash TEXT, fails INTEGER DEFAULT 0, locked INTEGER DEFAULT 0)',
  'CREATE TABLE IF NOT EXISTS tokens (hash TEXT PRIMARY KEY, user INTEGER, expires INTEGER)',
  'CREATE TABLE IF NOT EXISTS items (user INTEGER, store TEXT, id TEXT, data TEXT, PRIMARY KEY (user, store, id))',
  'CREATE TABLE IF NOT EXISTS audio (user INTEGER, id TEXT, mime TEXT, size INTEGER, at INTEGER, data BLOB, PRIMARY KEY (user, id))',
  'CREATE TABLE IF NOT EXISTS joined (user INTEGER PRIMARY KEY, at INTEGER)',
  'CREATE TABLE IF NOT EXISTS usage (user INTEGER, day TEXT, n INTEGER, PRIMARY KEY (user, day))',
  'CREATE TABLE IF NOT EXISTS ai_usage (user INTEGER, day TEXT, n INTEGER, PRIMARY KEY (user, day))',
  'CREATE TABLE IF NOT EXISTS teacher_students (teacher_id INTEGER NOT NULL, student_id INTEGER NOT NULL UNIQUE, assigned_at INTEGER NOT NULL, PRIMARY KEY (teacher_id, student_id))',
  'CREATE TABLE IF NOT EXISTS advanced_assignments (id TEXT PRIMARY KEY, teacher_id INTEGER NOT NULL, student_id INTEGER NOT NULL, title TEXT NOT NULL, instructions TEXT NOT NULL, due TEXT, status TEXT NOT NULL DEFAULT \'assigned\', student_note TEXT, teacher_feedback TEXT, created_at INTEGER NOT NULL, completed_at INTEGER)'
];
let ready = false;

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const fail = (status, error) => json({ error }, status);
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const sha = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const base64 = buf => { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };

async function newToken(db, user, name, displayName = name, role = 'student') {
  const token = random();
  await db.prepare('INSERT INTO tokens VALUES (?, ?, ?)').bind(await sha(token), user, Date.now() + 90 * 864e5).run();
  return json({ token, name, displayName: displayName || name, role });
}

async function sendMail(env, subject, text) {
  if (!env.RESEND_API_KEY || !env.REPORT_EMAIL) return;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ from: 'IELTS Speaking Master <onboarding@resend.dev>', to: [env.REPORT_EMAIL], subject, text })
  });
  if (!res.ok) console.error('Email failed', res.status, await res.text());
}

async function dailyReport(env) {
  const db = env.DB, since = Date.now() - 864e5;
  await db.batch(SCHEMA.map(s => db.prepare(s)));
  const total = await db.prepare('SELECT COUNT(*) AS n FROM users').first();
  const fresh = (await db.prepare('SELECT u.name AS name FROM joined j JOIN users u ON u.id = j.user WHERE j.at > ? ORDER BY j.at').bind(since).all()).results;
  const active = (await db.prepare(`SELECT u.name AS name, COUNT(*) AS answers, ROUND(SUM(json_extract(i.data, '$.duration')) / 60.0, 1) AS minutes,
      SUM(json_extract(i.data, '$.flagged')) AS difficult
    FROM items i JOIN users u ON u.id = i.user
    WHERE i.store = 'attempts' AND json_extract(i.data, '$.at') > ? GROUP BY u.id ORDER BY answers DESC`).bind(since).all()).results;
  const report = [
    `Accounts in total: ${total.n}`, '',
    `New in the last 24 hours: ${fresh.length}`, ...fresh.map(u => '  ' + u.name), '',
    `Practised in the last 24 hours: ${active.length}`,
    ...active.map(a => `  ${a.name}: ${a.answers} answers, ${a.minutes} minutes spoken, ${a.difficult || 0} marked difficult`)
  ].join('\n');
  await sendMail(env, `IELTS daily report: ${active.length} practised, ${fresh.length} new`, report);
}

async function account(req, env, path, ctx) {
  const { name = '', key = '', displayName = '' } = await req.json().catch(() => ({}));
  const db = env.DB, user = String(name).trim().toLowerCase();
  if (!/^[a-z0-9_.@+-]{3,60}$/.test(user) || !/^[0-9a-f]{64}$/.test(key)) return fail(400, 'Use an email address, or 3 to 60 letters, numbers, dots, dashes or underscores (no spaces).');
  const row = await db.prepare('SELECT * FROM users WHERE name = ?').bind(user).first();
  if (path === '/api/register') {
    if (row) return fail(409, 'That username is taken.');
    const shown = String(displayName).trim();
    if (shown.length < 2 || shown.length > 60) return fail(400, 'Enter your name (2 to 60 characters).');
    const salt = random();
    const made = await db.prepare('INSERT INTO users (name, display_name, salt, hash) VALUES (?, ?, ?, ?) RETURNING id').bind(user, shown, salt, await sha(salt + key)).first();
    await db.prepare('INSERT OR REPLACE INTO joined VALUES (?, ?)').bind(made.id, Date.now()).run();
    ctx.waitUntil(sendMail(env, 'New student: ' + user, `${user} has just created an account.`).catch(e => console.error(e)));
    return newToken(db, made.id, user, shown, 'student');
  }
  if (row && row.locked > Date.now()) return fail(429, 'Too many wrong passwords. Try again in 15 minutes.');
  if (!row || (await sha(row.salt + key)) !== row.hash) {
    if (row) await db.prepare('UPDATE users SET fails = (fails + 1) % 8, locked = CASE WHEN fails >= 7 THEN ? ELSE locked END WHERE id = ?').bind(Date.now() + 9e5, row.id).run();
    return fail(401, 'Wrong username or password.');
  }
  await db.prepare('UPDATE users SET fails = 0 WHERE id = ?').bind(row.id).run();
  // Owner privileges are granted only to the configured existing account after password verification.
  if (ownerName(env) && user === ownerName(env)) {
    await db.prepare("UPDATE users SET role = 'owner' WHERE id = ?").bind(row.id).run();
    row.role = 'owner';
  }
  return newToken(db, row.id, user, row.display_name || user.split('@')[0], row.role || 'student');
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
    console.error('Transcription failed', e);
    return fail(503, 'The script service is unavailable right now.');
  }
}

const ASSESSMENT_SYSTEM = `You are a rigorous IELTS Speaking assessment tutor. Assess only the supplied answer and question. Use the IELTS Speaking public band-descriptor concepts, but do not claim to be an official examiner or provide an official result. Be specific, fair and educational. Never invent mistakes, quotes, hesitations or audio observations. The input is a speech-to-text transcript, not audio: pronunciation cannot be scored, and pauses, intonation, stress, accent or individual sounds cannot be heard. Set pronunciation.band to null and explain that audio-level pronunciation assessment is unavailable. Do not calculate an overall IELTS Speaking band because one criterion is unavailable. Estimate provisional bands only for Fluency and Coherence, Lexical Resource, and Grammatical Range and Accuracy from transcript evidence; use half bands where justified. Distinguish transcript limitations from genuine student errors. For Part 1 assess concise, relevant, naturally developed answers; for Part 2 assess sustained organization and development; for Part 3 assess abstract reasoning, support, comparisons and examples. Correct only real errors. Preserve the student's meaning in the improved answer. Return ONLY valid JSON matching this schema:
{
 "assessment_type":"transcript_only",
 "overall_band":null,
 "overall_note":"string",
 "criteria":{
  "fc":{"name":"Fluency and Coherence","band":number,"strengths":["..."],"improvements":["..."],"evidence":["short exact transcript quotes"],"actions":["..."]},
  "lr":{"name":"Lexical Resource","band":number,"strengths":["..."],"improvements":["..."],"evidence":["short exact transcript quotes"],"actions":["..."]},
  "gr":{"name":"Grammatical Range and Accuracy","band":number,"strengths":["..."],"improvements":["..."],"evidence":["short exact transcript quotes"],"actions":["..."]},
  "pr":{"name":"Pronunciation","band":null,"strengths":[],"improvements":["Explain why transcript alone cannot assess pronunciation."],"evidence":[],"actions":["Record and review the audio; listen for word stress, sentence stress, sounds and intelligibility."]}
 },
 "mistakes":[{"original":"exact phrase or sentence","correction":"corrected version","explanation":"brief explanation"}],
 "vocabulary":[{"original":"word or phrase from answer","alternative":"natural alternative","meaning":"short meaning","example":"example sentence","collocation":"useful collocation"}],
 "improved_answer":"A natural improved version preserving the student's original ideas.",
 "action_plan":{"top_3_weaknesses":["..."],"exercises":["..."],"vocabulary":["..."],"grammar_focus":"...","next_speaking_task":"..."},
 "examiner_summary":"Short, honest summary."
}
Keep feedback proportionate to answer length. Use empty arrays when there are no clear examples. Do not fabricate evidence. Bands must be justified by the transcript and remain provisional.`;


async function practiceLabFeedback(req, env, user) {
  let input;
  try { input = await req.json(); } catch { return fail(400, 'Invalid feedback request.'); }
  const part = Number(input?.part), question = String(input?.question || '').trim();
  const transcript = String(input?.transcript || '').trim();
  const mode = String(input?.mode || 'practice').slice(0, 40);
  if (![2, 3].includes(part) || !question || question.length > 1200) return fail(400, 'A valid Part 2 or Part 3 prompt is required.');
  if (transcript.length < 15 || transcript.length > 12000) return fail(400, 'Transcript must contain 15–12,000 characters.');
  if (!env.GROQ_API_KEY) return fail(503, 'AI feedback is not configured yet. Add GROQ_API_KEY in Worker secrets.');
  const day = new Date().toISOString().slice(0, 10);
  const current = await env.DB.prepare('SELECT n FROM ai_usage WHERE user = ? AND day = ?').bind(user, day).first();
  if ((current?.n || 0) >= DAILY_ASSESSMENTS) return fail(429, 'Daily AI feedback limit reached. Try again tomorrow.');
  const system = `You are a rigorous IELTS Speaking coach for students targeting Bands 8, 8.5 and 9. Assess only the supplied prompt and transcript. Do not infer pronunciation, accent, intonation, stress, pace or pauses from text; explicitly state that audio is required for those observations. Judge the answer against the official four IELTS criteria, but do not claim to be an official examiner, guarantee a score or provide an overall band from transcript-only evidence. Provide criterion-specific provisional estimates only for fluency/coherence, lexical resource and grammar, with exact short transcript evidence. For Part 2 assess narrative development, scene-setting, sequencing, detail and reflection. For Part 3 assess depth, qualification, counterargument, examples and abstraction. Identify vague or underdeveloped ideas, repetition, unnatural collocations and genuine grammar errors. Do not reward obscure vocabulary or complexity for its own sake. Give a natural upgraded excerpt preserving the student's meaning, three targeted drills and one challenging follow-up question. Return only valid JSON with keys: fluency (array), vocabulary (array), grammar (array), corrections (array of objects {original,corrected,reason}), unofficial_estimates (object with fluency, vocabulary, grammar as strings or null), evidence (array of objects {criterion,quote,comment}), band8_gap (array), upgraded_excerpt (string), micro_drills (array of objects {name,instruction,example}), next_steps (array), follow_up_question (string). Never invent quotes or mistakes; use empty arrays where evidence is absent.`;
  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { authorization: 'Bearer ' + env.GROQ_API_KEY, 'content-type': 'application/json' },
      body: JSON.stringify({
        model: 'openai/gpt-oss-120b',
        temperature: 0.2,
        max_tokens: 1800,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: 'IELTS Speaking Part ' + part + ' (' + mode + ')\\nPrompt: ' + question + '\\nRecorded duration: ' + Math.max(0, Math.min(Number(input?.duration) || 0, 600)) + ' seconds\\nTranscript:\\n' + transcript }
        ]
      })
    });
    if (response.status === 429) return fail(429, 'Groq rate limit reached. Your attempt is saved; wait a little and retry.');
    if (!response.ok) {
      console.error('Groq feedback failed', response.status, (await response.text()).slice(0, 300));
      return fail(response.status >= 500 ? 503 : 502, 'AI feedback is temporarily unavailable. Your recording and transcript are safe.');
    }
    const payload = await response.json();
    const raw = payload?.choices?.[0]?.message?.content || '';
    const feedback = JSON.parse(raw);
    if (!feedback || !Array.isArray(feedback.fluency) || !Array.isArray(feedback.vocabulary) || !Array.isArray(feedback.grammar)) throw new Error('Incomplete feedback payload');
    await env.DB.prepare('INSERT INTO ai_usage (user, day, n) VALUES (?, ?, 1) ON CONFLICT (user, day) DO UPDATE SET n = n + 1').bind(user, day).run();
    return json({ feedback, provider: 'groq', model: 'openai/gpt-oss-120b' });
  } catch (e) {
    console.error('Practice Lab feedback error', e);
    return fail(503, 'Could not generate feedback. Your transcript and recording remain saved; please retry.');
  }
}


async function ppfCoach(req, env, user) {
  let input; try { input = await req.json(); } catch { return fail(400, 'Invalid coaching request.'); }
  const cue = String(input?.cue || '').trim().slice(0,1200);
  const stage = String(input?.stage || 'past');
  const history = Array.isArray(input?.history) ? input.history.slice(-8).map(x => ({question:String(x.question||'').slice(0,600),answer:String(x.answer||'').slice(0,1800)})) : [];
  const answer = String(input?.answer || '').trim().slice(0,5000);
  const mode = input?.mode === 'review' ? 'review' : 'coach';
  if (!env.GROQ_API_KEY) return fail(503, 'P–P–F AI Coach is not configured. Add GROQ_API_KEY to Worker secrets.');
  if (!cue || !['past','present','future','review'].includes(stage) || (mode === 'coach' && answer.length < 2) || (mode === 'review' && answer.length < 30)) return fail(400, 'Add your cue card and a meaningful answer first.');
  const day = new Date().toISOString().slice(0,10);
  const current = await env.DB.prepare('SELECT n FROM ai_usage WHERE user = ? AND day = ?').bind(user,day).first();
  if ((current?.n || 0) >= DAILY_ASSESSMENTS) return fail(429, 'Daily AI coaching limit reached. Try again tomorrow.');
  const system = mode === 'review'
    ? 'You are a demanding but constructive IELTS Speaking Part 2 story coach for Band 8–9 candidates. Assess only the supplied transcript, not pronunciation or audio qualities. Do not invent personal details, errors or quotes. Judge P–P–F story development flexibly; do not require all three stages if irrelevant. Return valid JSON: {strengths:[],gaps:[],grammar_fixes:[{original,corrected,reason}],vocabulary_upgrades:[{original,suggestion,why}],story_structure:{past,present,future},next_drill,follow_up}. No official band score.'
    : 'You are an interactive IELTS Part 2 storytelling coach for Band 8–9 candidates. Ask exactly ONE useful next question at a time to help the learner develop their own true story. Use the current stage and history to avoid repeating questions. Ask for concrete scenes, sensory details, motivation, turning points, consequences or reflection. Do not write their answer for them. If their answer is vague, probe for specifics. Suggest at most one natural grammar pattern. Return valid JSON: {coach_message, next_question, stage, grammar_tip, why_this_matters, done}. Keep concise and engaging. No band score.';
  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions',{method:'POST',headers:{authorization:'Bearer '+env.GROQ_API_KEY,'content-type':'application/json'},body:JSON.stringify({model:'openai/gpt-oss-120b',temperature:0.35,max_tokens:1200,response_format:{type:'json_object'},messages:[{role:'system',content:system},{role:'user',content:JSON.stringify({cue,stage,history,answer})}]})});
    if (!response.ok) { console.error('PPF coach provider error',response.status,(await response.text()).slice(0,250)); return fail(503,'AI Coach is temporarily unavailable. Your story notes are still safe.'); }
    const payload=await response.json(), result=JSON.parse(payload?.choices?.[0]?.message?.content||'{}');
    if (mode==='coach' && (!result.coach_message || !result.next_question)) throw new Error('Incomplete coach response');
    await env.DB.prepare('INSERT INTO ai_usage (user, day, n) VALUES (?, ?, 1) ON CONFLICT (user, day) DO UPDATE SET n = n + 1').bind(user,day).run();
    return json({result,provider:'groq',model:'openai/gpt-oss-120b'});
  } catch(e) { console.error('PPF coach failed',e); return fail(503,'Could not generate the coaching response. Please retry.'); }
}

async function assess(req, env, user) {
  let input;
  try { input = await req.json(); } catch { return fail(400, 'Invalid assessment request.'); }
  const part = Number(input?.part), transcript = String(input?.transcript || '').trim();
  const question = String(input?.question || '').trim();
  const duration = Number(input?.duration || 0);
  if (![1, 2, 3, 4].includes(part)) return fail(400, 'Choose IELTS Speaking Part 1, 2, 3 or Free Speech.');
  if (!question || question.length > 1200) return fail(400, 'A valid speaking question is required.');
  if (transcript.length < 15) return fail(400, 'The transcript is too short. Add or correct your answer before analysis.');
  if (transcript.length > 12000) return fail(413, 'Answer is too long to analyze in one request.');
  if (!env.AI) return fail(503, 'AI assessment is not configured on this Worker.');
  const day = new Date().toISOString().slice(0, 10);
  const current = await env.DB.prepare('SELECT n FROM ai_usage WHERE user = ? AND day = ?').bind(user, day).first();
  if ((current?.n || 0) >= DAILY_ASSESSMENTS) return fail(429, 'You have reached the daily AI assessment limit. Try again tomorrow.');
  const userPrompt = [
    `Practice type: ${part === 4 ? 'Free Speech (general English speaking practice; do not assign IELTS band scores)' : 'IELTS Speaking Part ' + part}`,
    `Question: ${question}`,
    `Recorded speaking duration in seconds: ${Number.isFinite(duration) ? Math.max(0, Math.min(duration, 600)) : 0}`,
    'Transcript (automatic transcription may contain errors):',
    transcript
  ].join('\n\n');
  try {
    const result = await env.AI.run(ASSESSMENT_MODEL, {
      messages: [
        { role: 'system', content: ASSESSMENT_SYSTEM },
        { role: 'user', content: userPrompt }
      ],
      max_tokens: 2600,
      temperature: 0.2
    });
    // Workers AI models may return Chat Completions or Responses API payloads.
    // GPT-OSS can return its generated text inside output[].content[] rather than response.
    const textParts = [];
    if (typeof result?.response === 'string') textParts.push(result.response);
    if (typeof result?.output_text === 'string') textParts.push(result.output_text);
    if (typeof result?.choices?.[0]?.message?.content === 'string') textParts.push(result.choices[0].message.content);
    if (Array.isArray(result?.output)) {
      for (const item of result.output) {
        if (typeof item?.text === 'string') textParts.push(item.text);
        if (Array.isArray(item?.content)) {
          for (const part of item.content) {
            if (typeof part?.text === 'string') textParts.push(part.text);
          }
        }
      }
    }
    const raw = textParts.find(value => value.trim())?.trim() || '';
    if (!raw) {
      console.error('AI assessment returned an unrecognized payload shape', Object.keys(result || {}));
      throw new Error('The AI model returned no readable assessment text.');
    }
    const cleaned = raw.replace(/^\`\`\`(?:json)?\s*/i, '').replace(/\s*\`\`\`$/, '');
    const jsonStart = cleaned.indexOf('{');
    const jsonEnd = cleaned.lastIndexOf('}');
    if (jsonStart < 0 || jsonEnd <= jsonStart) throw new Error('The AI model did not return a valid JSON assessment.');
    const parsed = JSON.parse(cleaned.slice(jsonStart, jsonEnd + 1));
    if (!parsed.criteria || !parsed.improved_answer || !parsed.action_plan) throw new Error('Incomplete assessment response');
    parsed.assessment_type = 'practice_coaching';
    parsed.overall_band = null;
    for (const key of ['fc', 'lr', 'gr', 'pr']) if (parsed.criteria[key]) parsed.criteria[key].band = null;
    parsed.overall_note = 'Practice coaching only. Band scores are reserved for a completed full mock exam.';
    await env.DB.prepare('INSERT INTO ai_usage (user, day, n) VALUES (?, ?, 1) ON CONFLICT (user, day) DO UPDATE SET n = n + 1').bind(user, day).run();
    return json({ assessment: parsed, model: ASSESSMENT_MODEL });
  } catch (e) {
    console.error('AI assessment failed', e);
    return fail(503, 'AI feedback could not be generated. Please try again in a moment.');
  }
}

async function assessExam(req, env, user) {
  let input; try { input = await req.json(); } catch { return fail(400, 'Invalid exam assessment request.'); }
  const answers = Array.isArray(input?.answers) ? input.answers : [];
  if (answers.length < 3 || answers.length > 30) return fail(400, 'A complete exam with answers from all three parts is required.');
  const valid = answers.filter(a => [1,2,3].includes(Number(a.part)) && String(a.transcript || '').trim().length >= 8);
  if (![1,2,3].every(p => valid.some(a => Number(a.part) === p))) return fail(400, 'Your exam needs transcript answers from Parts 1, 2 and 3 before scoring.');
  if (valid.reduce((n,a) => n + String(a.transcript || '').length, 0) > 24000) return fail(413, 'Exam transcript is too long to assess.');
  if (!env.AI) return fail(503, 'AI assessment is not configured on this Worker.');
  const day = new Date().toISOString().slice(0,10);
  const current = await env.DB.prepare('SELECT n FROM ai_usage WHERE user = ? AND day = ?').bind(user,day).first();
  if ((current?.n || 0) >= DAILY_ASSESSMENTS) return fail(429, 'You have reached the daily AI assessment limit.');
  const examText = valid.map((a,i) => 'PART '+a.part+' | QUESTION '+(i+1)+'\nQuestion: '+String(a.question||'').slice(0,1200)+'\nDuration: '+Math.max(0,Math.min(Number(a.duration)||0,600))+' seconds\nAnswer: '+String(a.transcript||'').trim()).join('\n\n');
  const system = ASSESSMENT_SYSTEM + '\n\nAssess this COMPLETE IELTS Speaking mock exam across Parts 1, 2 and 3, not isolated answers. Estimate provisional half-bands for FC, LR and GR from the whole performance, citing evidence across parts. Pronunciation MUST remain null because only transcripts are supplied. overall_band MUST remain null because pronunciation cannot be assessed from text. Never invent a four-criterion overall band.';
  try {
    const result = await env.AI.run(ASSESSMENT_MODEL,{messages:[{role:'system',content:system},{role:'user',content:'Assess this complete mock exam.\n\n'+examText}],max_tokens:3000,temperature:0.2});
    const texts=[]; if(typeof result?.response==='string')texts.push(result.response); if(typeof result?.output_text==='string')texts.push(result.output_text); if(typeof result?.choices?.[0]?.message?.content==='string')texts.push(result.choices[0].message.content);
    if(Array.isArray(result?.output)) for(const item of result.output){if(typeof item?.text==='string')texts.push(item.text);if(Array.isArray(item?.content))for(const p of item.content)if(typeof p?.text==='string')texts.push(p.text);}
    const raw=texts.find(x=>x.trim())?.trim()||''; const clean=raw.replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''); const start=clean.indexOf('{'),end=clean.lastIndexOf('}');
    if(start<0||end<=start)throw new Error('The model did not return valid JSON.');
    const assessment=JSON.parse(clean.slice(start,end+1)); if(!assessment.criteria||!assessment.improved_answer||!assessment.action_plan)throw new Error('Incomplete exam report.');
    assessment.assessment_type='complete_exam_transcript_only'; assessment.overall_band=null; if(assessment.criteria.pr)assessment.criteria.pr.band=null;
    assessment.overall_note='Provisional assessment across Parts 1–3. Pronunciation and the official four-criterion overall band require audio-based assessment.';
    await env.DB.prepare('INSERT INTO ai_usage (user, day, n) VALUES (?, ?, 1) ON CONFLICT (user, day) DO UPDATE SET n = n + 1').bind(user,day).run();
    return json({assessment,model:ASSESSMENT_MODEL});
  } catch(e) { console.error('AI exam assessment failed',e); return fail(503,'The full exam report could not be generated. Please try again.'); }
}
const DAILY_PRON = 40;
const PRON_SYSTEM = `You are a warm, practical English pronunciation coach for IELTS students.
You can NOT hear audio. You only receive the TARGET text, what an automatic speech recogniser HEARD, and the words it did not match.
Be honest about this: infer likely trouble spots from the mismatches and from typical learner patterns, say "likely" or "may", and never claim to have heard the student.
Never give scores, bands or percentages. Keep every field short, concrete and kind.
Answer with ONE JSON object and nothing else:
{"summary":"1-2 sentences","focus":[{"word":"target word","likely_issue":"what probably went wrong","how_to_fix":"mouth/tongue/lips/stress advice in plain words"}],"drill_sentences":["3 short practice sentences reusing the problem sounds"],"tip":"one habit for tomorrow"}
Use at most 3 focus items. If nothing was missed, congratulate and give a harder challenge in drill_sentences with an empty focus array.`;
const PRON_ASK = `You are a warm English pronunciation coach for IELTS students. Answer the student's pronunciation question in under 120 words, in simple English, with one example and one tiny exercise. You cannot hear audio, so do not judge their voice. If the question is not about English pronunciation, politely steer back to it. Plain text only.`;
const textOf = result => {
  const parts = [];
  if (typeof result?.response === 'string') parts.push(result.response);
  if (typeof result?.output_text === 'string') parts.push(result.output_text);
  if (typeof result?.choices?.[0]?.message?.content === 'string') parts.push(result.choices[0].message.content);
  if (Array.isArray(result?.output)) for (const it of result.output) { if (typeof it?.text === 'string') parts.push(it.text); if (Array.isArray(it?.content)) for (const c of it.content) if (typeof c?.text === 'string') parts.push(c.text); }
  return parts.find(v => v.trim())?.trim() || '';
};
async function pronCoach(req, env, user) {
  let input; try { input = await req.json(); } catch { return fail(400, 'Invalid request.'); }
  if (!env.AI) return fail(503, 'The AI coach is not configured on this Worker.');
  const clip = (v, n) => String(v || '').trim().slice(0, n);
  const ask = clip(input?.ask, 400), target = clip(input?.target, 600), heard = clip(input?.heard, 600);
  const missed = Array.isArray(input?.missed) ? input.missed.slice(0, 12).map(w => clip(w, 30)).filter(Boolean) : [];
  if (!ask && !target) return fail(400, 'Nothing to coach yet.');
  const day = new Date().toISOString().slice(0, 10), key = 'pron:' + user;
  const cur = await env.DB.prepare('SELECT n FROM ai_usage WHERE user = ? AND day = ?').bind(key, day).first();
  if ((cur?.n || 0) >= DAILY_PRON) return fail(429, 'You have reached the daily AI coach limit. Try again tomorrow.');
  try {
    let out;
    if (ask) {
      const r = await env.AI.run(ASSESSMENT_MODEL, { messages: [{ role: 'system', content: PRON_ASK }, { role: 'user', content: ask }], max_tokens: 500, temperature: 0.3 });
      const answer = textOf(r); if (!answer) throw new Error('empty');
      out = { answer };
    } else {
      const user_ = `Exercise: ${clip(input?.mode, 40) || 'read aloud'}\nTARGET: ${target}\nHEARD: ${heard || '(nothing recognised)'}\nNOT MATCHED: ${missed.join(', ') || '(none)'}`;
      const r = await env.AI.run(ASSESSMENT_MODEL, { messages: [{ role: 'system', content: PRON_SYSTEM }, { role: 'user', content: user_ }], max_tokens: 900, temperature: 0.3 });
      const raw = textOf(r).replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''), a = raw.indexOf('{'), b = raw.lastIndexOf('}');
      if (a < 0 || b <= a) throw new Error('no json');
      const c = JSON.parse(raw.slice(a, b + 1));
      out = { coach: { summary: clip(c.summary, 400), focus: (Array.isArray(c.focus) ? c.focus : []).slice(0, 3).map(f => ({ word: clip(f.word, 40), likely_issue: clip(f.likely_issue, 240), how_to_fix: clip(f.how_to_fix, 300) })), drill_sentences: (Array.isArray(c.drill_sentences) ? c.drill_sentences : []).slice(0, 3).map(x => clip(x, 160)), tip: clip(c.tip, 240) } };
    }
    await env.DB.prepare('INSERT INTO ai_usage (user, day, n) VALUES (?, ?, 1) ON CONFLICT (user, day) DO UPDATE SET n = n + 1').bind(key, day).run();
    return json(out);
  } catch (e) { console.error('Pronunciation coach failed', e); return fail(503, 'The coach could not answer right now. Please try again.'); }
}
const ownerName = env => String(env.OWNER_USERNAME || env.OWNER_USER || '').trim().toLowerCase();
async function api(req, env, path, ctx) {
  const db = env.DB, method = req.method;
  if (!ready) {
    await db.batch(SCHEMA.map(s => db.prepare(s)));
    try { await db.prepare('ALTER TABLE users ADD COLUMN display_name TEXT').run(); } catch (e) { /* Column already exists. */ }
    try { await db.prepare("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'student'").run(); } catch (e) { /* Column already exists. */ }
    ready = true;
  }
  // One-time owner provisioning. Requires a high-entropy Cloudflare secret and closes after an owner exists.
  if (path === '/api/owner/setup' && method === 'POST') {
    const configuredName = ownerName(env);
    const expectedSecret = String(env.OWNER_SETUP_SECRET || '');
    const suppliedSecret = String(req.headers.get('x-owner-setup-secret') || '');
    if (!configuredName || expectedSecret.length < 32 || suppliedSecret.length < 32 ||
        await sha(suppliedSecret) !== await sha(expectedSecret)) return fail(404, 'Owner setup is unavailable.');
    const existingOwner = await db.prepare("SELECT id FROM users WHERE role = 'owner' LIMIT 1").first();
    if (existingOwner) return fail(409, 'An owner account has already been created.');
    let input; try { input = await req.json(); } catch { return fail(400, 'Invalid owner setup request.'); }
    const name = String(input?.name || '').trim().toLowerCase();
    const displayName = String(input?.displayName || '').trim();
    const key = String(input?.key || '');
    if (name !== configuredName) return fail(400, 'The username does not match the configured owner username.');
    if (displayName.length < 2 || displayName.length > 60) return fail(400, 'Enter a display name between 2 and 60 characters.');
    if (!/^[0-9a-f]{64}$/.test(key)) return fail(400, 'A valid password key is required.');
    const salt = random();
    // The setup secret proves ownership of the platform: if the owner username was already registered as a normal
    // account (for example with a forgotten password), take that account over instead of failing.
    const taken = await db.prepare('SELECT id FROM users WHERE name = ?').bind(name).first();
    if (taken) {
      await db.prepare("UPDATE users SET salt = ?, hash = ?, display_name = ?, role = 'owner', fails = 0, locked = 0 WHERE id = ?").bind(salt, await sha(salt + key), displayName, taken.id).run();
      await db.prepare('DELETE FROM tokens WHERE user = ?').bind(taken.id).run();
      return newToken(db, taken.id, name, displayName, 'owner');
    }
    try {
      const made = await db.prepare("INSERT INTO users (name, display_name, salt, hash, role) VALUES (?, ?, ?, ?, 'owner') RETURNING id")
        .bind(name, displayName, salt, await sha(salt + key)).first();
      await db.prepare('INSERT OR REPLACE INTO joined VALUES (?, ?)').bind(made.id, Date.now()).run();
      return newToken(db, made.id, name, displayName, 'owner');
    } catch (e) {
      return fail(409, 'The owner username is already registered.');
    }
  }
  if (method === 'POST' && (path === '/api/register' || path === '/api/login')) return account(req, env, path, ctx);

  const bearer = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
  const session = bearer && await db.prepare('SELECT t.user, u.role FROM tokens t JOIN users u ON u.id = t.user WHERE t.hash = ? AND t.expires > ?').bind(await sha(bearer), Date.now()).first();
  if (path === '/api/transcribe' && method === 'POST' && !bearer && !env.SIGNUP_CODE) {
    return transcribe(req, env, 'guest:' + await sha(req.headers.get('cf-connecting-ip') || 'local'), GUEST_SCRIPTS);
  }
  if (!session) return fail(401, 'Please sign in again.');

  const user = session.user, role = session.role || 'student';
  let m;

  if (path === '/api/me' && method === 'GET') {
    const me = await db.prepare('SELECT id, name, display_name, role FROM users WHERE id = ?').bind(user).first();
    if (ownerName(env) && me.name === ownerName(env)) {
      await db.prepare("UPDATE users SET role = 'owner' WHERE id = ?").bind(user).run();
      me.role = 'owner';
    }
    return json({ id: me.id, name: me.name, displayName: me.display_name || me.name, role: me.role || 'student' });
  }

  if (path === '/api/password' && method === 'POST') {
    let input; try { input = await req.json(); } catch { return fail(400, 'Invalid password request.'); }
    const currentKey = String(input?.currentKey || ''), newKey = String(input?.newKey || '');
    if (!/^[0-9a-f]{64}$/.test(currentKey) || !/^[0-9a-f]{64}$/.test(newKey)) return fail(400, 'Enter valid passwords.');
    const account = await db.prepare('SELECT salt, hash FROM users WHERE id = ?').bind(user).first();
    if (!account || await sha(account.salt + currentKey) !== account.hash) return fail(401, 'Your current password is incorrect.');
    const salt = random();
    await db.prepare('UPDATE users SET salt = ?, hash = ?, fails = 0, locked = 0 WHERE id = ?').bind(salt, await sha(salt + newKey), user).run();
    await db.prepare('DELETE FROM tokens WHERE user = ? AND hash != ?').bind(user, await sha(bearer)).run();
    return json({ ok: true });
  }

  const ownerOnly = () => role === 'owner';
  const staffOnly = () => role === 'owner' || role === 'teacher';
  const studentMetrics = `SELECT u.id, u.name, u.display_name, u.role,
      COUNT(i.id) AS answers,
      ROUND(COALESCE(SUM(CAST(json_extract(i.data, '$.duration') AS REAL)), 0), 0) AS seconds_spoken,
      MAX(CAST(json_extract(i.data, '$.at') AS INTEGER)) AS last_active
    FROM users u LEFT JOIN items i ON i.user = u.id AND i.store = 'attempts'`;
  const adminForbidden = () => fail(403, 'Owner access required.');

  if (path === '/api/admin/overview' && method === 'GET') {
    if (!ownerOnly()) return adminForbidden();
    const total = await db.prepare('SELECT COUNT(*) AS n FROM users').first();
    const teachers = await db.prepare("SELECT COUNT(*) AS n FROM users WHERE role = 'teacher'").first();
    const students = await db.prepare("SELECT COUNT(*) AS n FROM users WHERE COALESCE(role, 'student') = 'student'").first();
    const attempts = await db.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(CAST(json_extract(data, '$.duration') AS REAL)), 0) AS seconds FROM items WHERE store = 'attempts'").first();
    const active = await db.prepare("SELECT COUNT(DISTINCT user) AS n FROM items WHERE store = 'attempts' AND CAST(json_extract(data, '$.at') AS INTEGER) >= ?").bind(Date.now() - 864e5).first();
    return json({ totalUsers: total.n || 0, teachers: teachers.n || 0, students: students.n || 0, answers: attempts.n || 0, secondsSpoken: Math.round(attempts.seconds || 0), activeToday: active.n || 0 });
  }

  if (path === '/api/admin/teachers' && method === 'GET') {
    if (!ownerOnly()) return adminForbidden();
    const { results } = await db.prepare(`SELECT u.id, u.name, u.display_name, COUNT(ts.student_id) AS student_count
      FROM users u LEFT JOIN teacher_students ts ON ts.teacher_id = u.id
      WHERE u.role = 'teacher' GROUP BY u.id ORDER BY u.display_name COLLATE NOCASE`).all();
    return json({ teachers: results });
  }

  if (path === '/api/admin/teachers' && method === 'POST') {
    if (!ownerOnly()) return adminForbidden();
    let input; try { input = await req.json(); } catch { return fail(400, 'Invalid teacher details.'); }
    const name = String(input?.name || '').trim().toLowerCase();
    const displayName = String(input?.displayName || '').trim();
    const key = String(input?.key || '');
    if (!/^[a-z0-9_.@+-]{3,60}$/.test(name)) return fail(400, 'Enter a valid teacher username.');
    if (displayName.length < 2 || displayName.length > 60) return fail(400, 'Teacher name must be 2–60 characters.');
    if (!/^[0-9a-f]{64}$/.test(key)) return fail(400, 'A valid password is required.');
    const exists = await db.prepare('SELECT id FROM users WHERE name = ?').bind(name).first();
    if (exists) return fail(409, 'That username is already registered.');
    const salt = random();
    const made = await db.prepare("INSERT INTO users (name, display_name, salt, hash, role) VALUES (?, ?, ?, ?, 'teacher') RETURNING id")
      .bind(name, displayName, salt, await sha(salt + key)).first();
    await db.prepare('INSERT OR REPLACE INTO joined VALUES (?, ?)').bind(made.id, Date.now()).run();
    return json({ teacher: { id: made.id, name, display_name: displayName, student_count: 0 } }, 201);
  }

  if (path === '/api/admin/students' && method === 'GET') {
    if (!ownerOnly()) return adminForbidden();
    const { results } = await db.prepare(`SELECT u.id, u.name, u.display_name, u.role,
        COUNT(i.id) AS answers,
        ROUND(COALESCE(SUM(CAST(json_extract(i.data, '$.duration') AS REAL)), 0), 0) AS seconds_spoken,
        MAX(CAST(json_extract(i.data, '$.at') AS INTEGER)) AS last_active,
        t.id AS teacher_id, t.display_name AS teacher_name
      FROM users u
      LEFT JOIN items i ON i.user = u.id AND i.store = 'attempts'
      LEFT JOIN teacher_students ts ON ts.student_id = u.id
      LEFT JOIN users t ON t.id = ts.teacher_id
      WHERE COALESCE(u.role, 'student') = 'student'
      GROUP BY u.id ORDER BY u.id DESC`).all();
    return json({ students: results });
  }

  if (path === '/api/admin/assign' && method === 'POST') {
    if (!ownerOnly()) return adminForbidden();
    let input; try { input = await req.json(); } catch { return fail(400, 'Invalid assignment.'); }
    const studentId = Number(input?.studentId), teacherId = input?.teacherId == null || input.teacherId === '' ? null : Number(input.teacherId);
    if (!Number.isSafeInteger(studentId) || studentId < 1) return fail(400, 'Choose a valid student.');
    const student = await db.prepare("SELECT id FROM users WHERE id = ? AND COALESCE(role, 'student') = 'student'").bind(studentId).first();
    if (!student) return fail(404, 'Student not found.');
    if (teacherId == null) await db.prepare('DELETE FROM teacher_students WHERE student_id = ?').bind(studentId).run();
    else {
      if (!Number.isSafeInteger(teacherId) || teacherId < 1) return fail(400, 'Choose a valid teacher.');
      const teacher = await db.prepare("SELECT id FROM users WHERE id = ? AND role = 'teacher'").bind(teacherId).first();
      if (!teacher) return fail(404, 'Teacher not found.');
      await db.prepare('INSERT INTO teacher_students (teacher_id, student_id, assigned_at) VALUES (?, ?, ?) ON CONFLICT(student_id) DO UPDATE SET teacher_id = excluded.teacher_id, assigned_at = excluded.assigned_at')
        .bind(teacherId, studentId, Date.now()).run();
    }
    return json({ ok: true });
  }

  if (path === '/api/teacher/students' && method === 'GET') {
    if (!staffOnly()) return fail(403, 'Teacher access required.');
    const query = role === 'owner'
      ? `SELECT u.id, u.name, u.display_name, COUNT(i.id) AS answers,
          ROUND(COALESCE(SUM(CAST(json_extract(i.data, '$.duration') AS REAL)), 0), 0) AS seconds_spoken,
          MAX(CAST(json_extract(i.data, '$.at') AS INTEGER)) AS last_active
        FROM users u LEFT JOIN items i ON i.user = u.id AND i.store = 'attempts'
        WHERE COALESCE(u.role, 'student') = 'student' GROUP BY u.id ORDER BY u.display_name COLLATE NOCASE`
      : `SELECT u.id, u.name, u.display_name, COUNT(i.id) AS answers,
          ROUND(COALESCE(SUM(CAST(json_extract(i.data, '$.duration') AS REAL)), 0), 0) AS seconds_spoken,
          MAX(CAST(json_extract(i.data, '$.at') AS INTEGER)) AS last_active
        FROM teacher_students ts JOIN users u ON u.id = ts.student_id
        LEFT JOIN items i ON i.user = u.id AND i.store = 'attempts'
        WHERE ts.teacher_id = ? GROUP BY u.id ORDER BY u.display_name COLLATE NOCASE`;
    const result = role === 'owner' ? await db.prepare(query).all() : await db.prepare(query).bind(user).all();
    return json({ students: result.results });
  }

  if ((m = path.match(/^\/api\/(?:admin|teacher)\/student\/(\d+)$/)) && method === 'GET') {
    if (!staffOnly()) return fail(403, 'Teacher access required.');
    const studentId = Number(m[1]);
    const student = await db.prepare("SELECT id, name, display_name FROM users WHERE id = ? AND COALESCE(role, 'student') = 'student'").bind(studentId).first();
    if (!student) return fail(404, 'Student not found.');
    if (role !== 'owner') {
      const assigned = await db.prepare('SELECT 1 AS ok FROM teacher_students WHERE teacher_id = ? AND student_id = ?').bind(user, studentId).first();
      if (!assigned) return fail(403, 'This student is not assigned to your teacher account.');
    }
    const { results } = await db.prepare("SELECT store, data FROM items WHERE user = ? AND store IN ('attempts', 'sessions', 'learning')").bind(studentId).all();
    const activity = { attempts: [], sessions: [], learning: [] };
    results.forEach(r => { try { activity[r.store].push(JSON.parse(r.data)); } catch (e) { /* Ignore malformed legacy records without breaking the report. */ } });
    activity.attempts.sort((a, b) => (Number(b.at) || 0) - (Number(a.at) || 0));
    activity.sessions.sort((a, b) => (Number(b.at) || 0) - (Number(a.at) || 0));
    activity.attempts = activity.attempts.slice(0, 200);
    return json({ student: { id: student.id, name: student.name, displayName: student.display_name || student.name }, ...activity });
  }

  if (path === '/api/advanced/assignments' && method === 'GET') {
    if (role === 'student') {
      const { results } = await db.prepare('SELECT a.*, t.display_name AS teacher_name FROM advanced_assignments a JOIN users t ON t.id = a.teacher_id WHERE a.student_id = ? ORDER BY a.created_at DESC').bind(user).all();
      return json({ assignments: results });
    }
    if (!staffOnly()) return fail(403, 'Teacher access required.');
    const query = role === 'owner'
      ? 'SELECT a.*, s.display_name AS student_name FROM advanced_assignments a JOIN users s ON s.id = a.student_id ORDER BY a.created_at DESC'
      : 'SELECT a.*, s.display_name AS student_name FROM advanced_assignments a JOIN users s ON s.id = a.student_id WHERE a.teacher_id = ? ORDER BY a.created_at DESC';
    const result = role === 'owner' ? await db.prepare(query).all() : await db.prepare(query).bind(user).all();
    return json({ assignments: result.results });
  }
  if (path === '/api/advanced/assignments' && method === 'POST') {
    if (!staffOnly()) return fail(403, 'Teacher access required.');
    let input; try { input = await req.json(); } catch { return fail(400, 'Invalid assignment.'); }
    const studentId = Number(input?.studentId), title = String(input?.title || '').trim(), instructions = String(input?.instructions || '').trim(), due = String(input?.due || '').slice(0,10);
    if (!Number.isSafeInteger(studentId) || studentId < 1 || title.length < 3 || title.length > 120 || instructions.length < 5 || instructions.length > 4000) return fail(400, 'Enter a valid student, title and instructions.');
    const student = await db.prepare("SELECT id FROM users WHERE id = ? AND COALESCE(role, 'student') = 'student'").bind(studentId).first();
    if (!student) return fail(404, 'Student not found.');
    if (role !== 'owner') {
      const assigned = await db.prepare('SELECT 1 AS ok FROM teacher_students WHERE teacher_id = ? AND student_id = ?').bind(user, studentId).first();
      if (!assigned) return fail(403, 'You can only assign tasks to your own students.');
    }
    const assignmentId = crypto.randomUUID();
    await db.prepare("INSERT INTO advanced_assignments (id, teacher_id, student_id, title, instructions, due, status, created_at) VALUES (?, ?, ?, ?, ?, ?, 'assigned', ?)")
      .bind(assignmentId, user, studentId, title, instructions, due || null, Date.now()).run();
    return json({ ok: true, id: assignmentId }, 201);
  }
  if ((m = path.match(/^\/api\/advanced\/assignments\/([0-9a-f-]{36})$/)) && method === 'POST') {
    const assignment = await db.prepare('SELECT * FROM advanced_assignments WHERE id = ?').bind(m[1]).first();
    if (!assignment) return fail(404, 'Assignment not found.');
    let input; try { input = await req.json(); } catch { return fail(400, 'Invalid update.'); }
    if (role === 'student' && assignment.student_id === user) {
      const note = String(input?.studentNote || '').slice(0,3000);
      await db.prepare("UPDATE advanced_assignments SET status = 'completed', student_note = ?, completed_at = ? WHERE id = ?").bind(note, Date.now(), m[1]).run();
      return json({ ok: true });
    }
    if (staffOnly() && (role === 'owner' || assignment.teacher_id === user)) {
      const feedback = String(input?.teacherFeedback || '').slice(0,3000);
      await db.prepare('UPDATE advanced_assignments SET teacher_feedback = ? WHERE id = ?').bind(feedback, m[1]).run();
      return json({ ok: true });
    }
    return fail(403, 'You do not have permission to update this assignment.');
  }
  if (path === '/api/logout' && method === 'POST') {
    await db.prepare('DELETE FROM tokens WHERE hash = ?').bind(await sha(bearer)).run();
    return json({});
  }
  if (path === '/api/ppf/coach' && method === 'POST') return ppfCoach(req, env, user);\n  if (path === '/api/practice-lab/feedback' && method === 'POST') return practiceLabFeedback(req, env, user);
  if (path === '/api/assess' && method === 'POST') return assess(req, env, user);
  if (path === '/api/assess-exam' && method === 'POST') return assessExam(req, env, user);
  if (path === '/api/pron-coach' && method === 'POST') return pronCoach(req, env, user);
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
      let data; try { data = JSON.parse(text); } catch { return fail(400, 'Bad data.'); }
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
  async scheduled(event, env, ctx) { ctx.waitUntil(dailyReport(env)); },
  async fetch(req, env, ctx) {
    const path = new URL(req.url).pathname;
    if (!path.startsWith('/api/')) return env.ASSETS.fetch(req);
    try { return await api(req, env, path, ctx); }
    catch (e) {
      const incident = crypto.randomUUID();
      console.error('Unhandled Worker error', incident, e?.stack || e);
      // Preview deployments expose a short diagnostic to help isolate integration failures.
      // Production responses remain generic and never disclose internal error details.
      const host = new URL(req.url).hostname;
      const isPreview = host !== 'ielts-speaking.kurbonboyevdoston01.workers.dev';
      return isPreview
        ? json({ error: 'Server error.', incident, diagnostic: String(e?.message || e).slice(0, 240) }, 500)
        : json({ error: 'Server error.', incident }, 500);
    }
  }
};
