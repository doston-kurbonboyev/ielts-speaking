// Replaceable text-AI layer. A provider is `async (env, { system, user, maxTokens }) => string`.
// Add another provider (OpenAI, Gemini, ...) by writing one function and listing it in PROVIDERS.
// Keys live only in Worker secrets (env.*) and never reach the browser.
export class AIError extends Error {
  constructor(kind, message, status = 503) { super(message); this.kind = kind; this.status = status; }
}

const groq = async (env, { system, user, maxTokens }) => {
  if (!env.GROQ_API_KEY) throw new AIError('config', 'Groq is not configured.');
  const model = env.GROQ_MODEL || 'openai/gpt-oss-20b';
  const body = { model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }], max_completion_tokens: maxTokens, temperature: 0.3 };
  if (/gpt-oss/.test(model)) body.reasoning_effort = 'low';
  let res;
  try {
    res = await fetch('https://api.groq.com/openai/v1/chat/completions', { method: 'POST', headers: { authorization: 'Bearer ' + env.GROQ_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify(body) });
  } catch { throw new AIError('down', 'Groq could not be reached.'); }
  if (res.status === 429) throw new AIError('rate', 'Groq rate limit reached.', 429);
  if (res.status === 401 || res.status === 403) throw new AIError('config', 'Groq rejected the API key.');
  if (!res.ok) throw new AIError('down', 'Groq returned an error (' + res.status + ').');
  const text = (await res.json())?.choices?.[0]?.message?.content;
  if (typeof text !== 'string' || !text.trim()) throw new AIError('down', 'Groq returned an empty answer.');
  return text;
};

const workersai = async (env, { system, user, maxTokens }) => {
  if (!env.AI) throw new AIError('config', 'Workers AI is not configured.');
  let r;
  try { r = await env.AI.run('@cf/openai/gpt-oss-20b', { messages: [{ role: 'system', content: system }, { role: 'user', content: user }], max_tokens: maxTokens, temperature: 0.3 }); }
  catch (e) { throw new AIError(/limit|quota|429/i.test(String(e?.message)) ? 'rate' : 'down', 'Workers AI failed.', /limit|quota|429/i.test(String(e?.message)) ? 429 : 503); }
  const parts = [];
  if (typeof r?.response === 'string') parts.push(r.response);
  if (typeof r?.output_text === 'string') parts.push(r.output_text);
  if (typeof r?.choices?.[0]?.message?.content === 'string') parts.push(r.choices[0].message.content);
  if (Array.isArray(r?.output)) for (const it of r.output) { if (typeof it?.text === 'string') parts.push(it.text); if (Array.isArray(it?.content)) for (const c of it.content) if (typeof c?.text === 'string') parts.push(c.text); }
  const text = parts.find(v => v.trim());
  if (!text) throw new AIError('down', 'Workers AI returned an empty answer.');
  return text;
};

const PROVIDERS = { groq, workersai };

// AI_PROVIDER can force one provider; by default Groq is tried first when a key exists, then Workers AI.
export const providerOrder = env => {
  const pick = String(env.AI_PROVIDER || '').toLowerCase(), out = [];
  if (PROVIDERS[pick]) out.push(pick);
  if (env.GROQ_API_KEY && !out.includes('groq')) out.push('groq');
  if (env.AI && !out.includes('workersai')) out.push('workersai');
  return out;
};

export async function complete(env, req) {
  const order = providerOrder(env);
  if (!order.length) throw new AIError('config', 'No AI provider is configured on this Worker.');
  let last;
  for (const name of order) {
    try { return { text: await PROVIDERS[name](env, req), provider: name }; }
    catch (e) { last = e; if (!(e instanceof AIError) || e.kind === 'config' && order.length === 1) throw e; }
  }
  throw last;
}
export const extractJSON = text => {
  const raw = String(text).replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''), a = raw.indexOf('{'), b = raw.lastIndexOf('}');
  if (a < 0 || b <= a) throw new AIError('down', 'The AI answer was not valid JSON.');
  try { return JSON.parse(raw.slice(a, b + 1)); } catch { throw new AIError('down', 'The AI answer was not valid JSON.'); }
};
