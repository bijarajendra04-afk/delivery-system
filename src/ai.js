// AI only reads the meaning of a message. It never writes to the TMS.
const mask = require('./mask');
const PROMPT = `A customer is replying about a failed delivery, in English, Hindi, Hinglish or Tamil, possibly with typos.
Return JSON only: {"intent":"reschedule|cancel|prepaid|stop|no_discount|abuse|other","day":"today|tomorrow|day after|in 3 days|null","time":"morning|afternoon|evening|null"}.
Never guess a day or time that was not said. Unrelated messages are "other".`;

async function understand(text) {
  if (!process.env.AI_API_KEY) return null;
  try {
    const res = await fetch(process.env.AI_URL || 'https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.AI_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: process.env.AI_MODEL || 'openai/gpt-oss-20b', temperature: 0, reasoning_effort: 'low',
        response_format: { type: 'json_object' },
        messages: [{ role: 'system', content: PROMPT }, { role: 'user', content: mask(text).slice(0, 300) }] }),
      signal: AbortSignal.timeout(5000)
    });
    if (!res.ok) { console.log('AI error', res.status); return null; }
    const data = await res.json();
    return { ...JSON.parse(data.choices[0].message.content), tokens: data.usage?.total_tokens || 0 };
  } catch { console.log('AI unavailable'); return null; } // rules still work
}
// Turn the AI answer into words the rules already know
function canonical(a) {
  const fixed = { cancel: 'cancel', prepaid: 'prepaid', stop: 'stop', no_discount: 'discount', abuse: 'idiot' };
  if (fixed[a.intent]) return fixed[a.intent];
  if (a.intent !== 'reschedule') return null;
  const day = ['today', 'tomorrow', 'day after', 'in 3 days'].includes(a.day) ? a.day : '';
  const time = ['morning', 'afternoon', 'evening'].includes(a.time) ? a.time : '';
  return `${day} ${time}`.trim() || null;
}
module.exports = { understand, canonical };
