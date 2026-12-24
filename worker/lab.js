// Practice Lab endpoints: AI feedback on speaking-practice transcripts, and "why" follow-up questions.
import { complete, extractJSON, AIError } from './ai.js';

const DAILY_LAB = 40;
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });
const fail = (status, error) => json({ error }, status);
const EXERCISES = ['random', 'r432', 'fivecards', 'why', 'sides', 'angles'];
const PRONUNCIATION_NOTE = 'Pronunciation was not assessed. A transcript cannot show how words sounded, so use the Pronunciation lab and a teacher for that.';

const norm = t => String(t || '').toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
const countWords = t => (String(t || '').match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) || []).length;
const FILLERS = /\b(um+|uh+|er+|erm|you know|i mean|sort of|kind of)\b/g;
const clipStr = (v, n) => String(v ?? '').trim().slice(0, n);

// Cap sizes recursively so a misbehaving model cannot return a huge or odd payload.
const tidy = (v, depth = 0) => {
  if (typeof v === 'string') return v.trim().slice(0, 700);
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'boolean') return v;
  if (Array.isArray(v) && depth < 4) return v.slice(0, 12).map(x => tidy(x, depth + 1));
  if (v && typeof v === 'object' && depth < 4) return Object.fromEntries(Object.entries(v).slice(0, 14).map(([k, x]) => [String(k).slice(0, 40), tidy(x, depth + 1)]));
  return null;
};

const SYSTEM = `You are a careful, encouraging IELTS Speaking coach for learners at about B1 to B2 level. Write in simple, clear English.
You receive TRANSCRIPTS made by speech recognition. You cannot hear the student.
Rules:
- Judge only fluency and coherence, vocabulary (lexical resource) and grammar (range and accuracy), from the text. Never comment on pronunciation, accent, intonation, voice or how anything sounded.
- The transcript may contain recognition mistakes or missing punctuation. Do not criticise spellings or punctuation you cannot be sure about.
- Every "said" must be copied word for word from the transcript (3 to 14 words). "better" is a corrected or more natural version with the same meaning. "why" is one short sentence. Never invent quotes. If you have little to say, return fewer items.
- Be specific and honest. Mention real strengths. Do not flatter.
- The band range is an unofficial estimate of the text only, covering the three criteria together, as low and high half bands no more than 1.0 apart.
Answer with ONE JSON object and nothing else, in this shape:
{"summary":"2 sentences",
"fluency_coherence":{"comment":"","quotes":[{"said":"","better":"","why":""}]},
"vocabulary":{"comment":"","quotes":[{"said":"","better":"","why":""}]},
"grammar":{"comment":"","quotes":[{"said":"","better":"","why":""}]},
"fixes":[{"said":"","better":"","why":""}],
"band":{"low":0,"high":0},
"exercise":{},
"next_step":"one concrete thing to practise next"}
"fixes" holds the three most useful corrections (fewer if there are fewer). Put the exercise-specific result in "exercise".`;

const ADDENDA = {
  random: 'Exercise: IELTS Part 2 cue card, one 2-minute talk. In "exercise" return {"covered_points":[{"point":"the bullet text","answered":"yes|partly|no","evidence":"short quote or empty"}],"structure":"one sentence on opening, development and ending"}.',
  r432: 'Exercise: the 4-3-2 technique. The same cue card was spoken three times with less time each round (4, 3, then 2 minutes). Measures per round are given. In "exercise" return {"rounds":[{"round":1,"change":"what improved or got worse compared with the previous round"}],"repetition":"was repetition reduced?","best_link":{"said":"best linked idea, copied verbatim","why":""}}. Round 1 has no previous round.',
  fivecards: 'Exercise: one story adapted to five Part 2 cards (Person, Place, Object, Event, Skill). The first part is the story, then one part per card with its bullet points. In "exercise" return {"cards":[{"card":"Person","bullets":[{"point":"bullet text","answered":"yes|partly|no"}],"comment":"one sentence"}],"story_reuse":"how well the story was adapted rather than repeated"}. Check every bullet.',
  why: 'Exercise: Part 3 "why ladder". The student answered a question, then up to three "why" follow-ups. In "exercise" return {"depth":"how the reasoning developed from step to step","linking_used":["linking words or phrases the student used"],"joined_answer":"a model answer of 60 to 90 words that joins the student\'s own ideas in order, using their ideas only"}.',
  sides: 'Exercise: Part 3 "switch sides": 40 seconds arguing for, 40 seconds against, then a final opinion. In "exercise" return {"for_points":["main points"],"against_points":["main points"],"final_opinion":"is the final opinion clear and supported?","balance":"were both sides argued fairly?"}.',
  angles: 'Exercise: Part 3 "five angles": the student gave an idea for each of five angles (money, health, education, technology, the future) and then developed one or two of them. In "exercise" return {"angles":[{"angle":"Money","idea":"short comment on the idea"}],"developed":[{"angle":"","comment":"","extended":"a stronger version of the answer, 40 to 60 words, using the student\'s own idea"}]}.'
};

async function used(env, user) { return (await env.DB.prepare('SELECT n FROM ai_usage WHERE user = ? AND day = ?').bind('lab:' + user, new Date().toISOString().slice(0, 10)).first())?.n || 0; }
async function bump(env, user) { await env.DB.prepare('INSERT INTO ai_usage (user, day, n) VALUES (?, ?, 1) ON CONFLICT (user, day) DO UPDATE SET n = n + 1').bind('lab:' + user, new Date().toISOString().slice(0, 10)).run(); }
const aiFail = e => {
  if (e instanceof AIError) {
    if (e.kind === 'rate') return fail(429, 'The AI is busy right now (free-tier limit reached). Your recording is saved. Try again in a minute.');
    if (e.kind === 'config') return fail(503, 'AI feedback is not set up on this server yet.');
  }
  console.error('Lab AI failed', e);
  return fail(503, 'The AI could not answer right now. Your recording is saved. Please try again.');
};

export async function labFeedback(req, env, user) {
  let input; try { input = await req.json(); } catch { return fail(400, 'Invalid request.'); }
  const exercise = String(input?.exercise || '');
  if (!EXERCISES.includes(exercise)) return fail(400, 'Unknown exercise.');
  const parts = (Array.isArray(input?.parts) ? input.parts : []).slice(0, 8).map(p => ({ label: clipStr(p?.label, 40) || 'Answer', text: clipStr(p?.text, 6000), seconds: Math.max(0, Math.min(1200, Number(p?.seconds) || 0)), bullets: (Array.isArray(p?.bullets) ? p.bullets : []).slice(0, 6).map(b => clipStr(b, 200)) }));
  const prompt = { title: clipStr(input?.prompt?.title, 200), text: clipStr(input?.prompt?.text, 1200), bullets: (Array.isArray(input?.prompt?.bullets) ? input.prompt.bullets : []).slice(0, 6).map(b => clipStr(b, 200)) };
  const all = parts.map(p => p.text).join(' ');
  if (!parts.length || countWords(all) < 5) return fail(400, 'There is not enough text to analyse. Add or correct your transcript first.');
  if (all.length > 14000) return fail(413, 'Too much text for one request.');
  if (await used(env, user) >= DAILY_LAB) return fail(429, 'You have reached the daily AI feedback limit for the Practice lab. Try again tomorrow.');

  const measures = parts.map(p => { const w = countWords(p.text); return { label: p.label, words: w, seconds: p.seconds, wpm: w && p.seconds >= 5 ? Math.round(w / p.seconds * 60) : null, fillers: (p.text.toLowerCase().match(FILLERS) || []).length }; });
  const user_ = [
    `Prompt: ${prompt.title}${prompt.text ? ' - ' + prompt.text : ''}`,
    prompt.bullets.length ? 'Cue card bullet points:\n' + prompt.bullets.map(b => '- ' + b).join('\n') : '',
    ...parts.map((p, i) => `\n### ${p.label} (${measures[i].words} words, ${p.seconds || '?'} s${measures[i].wpm ? ', ' + measures[i].wpm + ' wpm' : ''}, ${measures[i].fillers} fillers)${p.bullets.length ? '\nBullet points for this card:\n' + p.bullets.map(b => '- ' + b).join('\n') : ''}\n${p.text || '(no speech)'}`)
  ].filter(Boolean).join('\n');

  let out, provider;
  try {
    const r = await complete(env, { system: SYSTEM + '\n' + ADDENDA[exercise], user: user_, maxTokens: 2200 });
    out = extractJSON(r.text); provider = r.provider;
  } catch (e) { return aiFail(e); }

  // Keep only quotes that really appear in the student's transcript.
  const hay = norm(all), q = list => (Array.isArray(list) ? list : []).map(x => ({ said: clipStr(x?.said, 160), better: clipStr(x?.better, 220), why: clipStr(x?.why, 220) })).filter(x => x.said && x.better && hay.includes(norm(x.said))).slice(0, 5);
  const crit = k => ({ comment: clipStr(out?.[k]?.comment, 500), quotes: q(out?.[k]?.quotes) });
  const totalWords = countWords(all);
  let band = null;
  if (totalWords >= 60 && out?.band && Number.isFinite(+out.band.low) && Number.isFinite(+out.band.high)) {
    const r5 = n => Math.min(9, Math.max(1, Math.round(n * 2) / 2)); let lo = r5(+out.band.low), hi = r5(+out.band.high);
    if (hi < lo) [lo, hi] = [hi, lo]; if (hi - lo > 1) hi = lo + 1; band = { low: lo, high: hi };
  }
  await bump(env, user);
  return json({
    summary: clipStr(out?.summary, 500), fluency_coherence: crit('fluency_coherence'), vocabulary: crit('vocabulary'), grammar: crit('grammar'),
    fixes: q(out?.fixes).slice(0, 3), band, bandNote: band ? 'Unofficial estimate from the transcript only. It is not an IELTS result.' : (totalWords < 60 ? 'Answers under about 60 words are too short for a band estimate.' : ''),
    pronunciation: PRONUNCIATION_NOTE, exercise: tidy(out?.exercise) || {}, next_step: clipStr(out?.next_step, 300), measures, provider
  });
}

export async function labWhy(req, env, user) {
  let input; try { input = await req.json(); } catch { return fail(400, 'Invalid request.'); }
  const topic = clipStr(input?.topic, 200), question = clipStr(input?.question, 300), answers = (Array.isArray(input?.answers) ? input.answers : []).slice(0, 4).map(a => clipStr(a, 1500)).filter(Boolean);
  if (!answers.length) return fail(400, 'Answer the question first.');
  if (await used(env, user) >= DAILY_LAB) return fail(429, 'You have reached the daily AI limit for the Practice lab.');
  try {
    const r = await complete(env, {
      system: 'You are an IELTS Speaking examiner. Write ONE short follow-up question (under 25 words) that starts with "Why" or "How" and digs into the most interesting thing the student said last. Do not repeat earlier questions. Plain text only, no quotes, no preamble.',
      user: `Topic: ${topic}\nFirst question: ${question}\nStudent answers so far:\n${answers.map((a, i) => `${i + 1}. ${a}`).join('\n')}`, maxTokens: 300
    });
    const next = clipStr(r.text.replace(/^["'\s]+|["'\s]+$/g, '').split('\n').find(Boolean), 200);
    if (!/^(why|how)\b/i.test(next)) throw new AIError('down', 'Unusable question.');
    await bump(env, user);
    return json({ question: next, provider: r.provider });
  } catch (e) { return aiFail(e); }
}
