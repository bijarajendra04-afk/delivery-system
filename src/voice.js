// Bonus: outbound voice call through Twilio. It only ever calls VOICE_TEST_NUMBER.
const crypto = require('crypto');
const express = require('express');
const { db, log } = require('./store');
const env = process.env;
const BASE = env.RENDER_EXTERNAL_URL || env.PUBLIC_URL;
const ready = () => env.TWILIO_SID && env.TWILIO_TOKEN && env.TWILIO_FROM && env.VOICE_TEST_NUMBER && BASE;
const sign = id => crypto.createHmac('sha256', env.TWILIO_TOKEN || '').update(id).digest('hex').slice(0, 24);
const xml = s => s.replace(/[<>&"]/g, c => `&#${c.charCodeAt(0)};`);
const VOICE = { hiD: 'hi-IN', taS: 'ta-IN' };

function twiml(id, chat, text, end) {
  const lang = VOICE[chat.c.lang] || 'en-IN';
  const say = `<Say language="${lang}">${xml(text)}</Say>`;
  if (end) return `<Response>${say}</Response>`;
  return `<Response><Gather input="speech" language="${lang}" speechTimeout="auto" method="POST" action="${BASE}/api/voice/${id}/${sign(id)}">${say}</Gather></Response>`;
}
async function call(id) {
  const chat = db.chats[id];
  if (!chat || db.optouts[chat.who] || chat.c.closed) throw new Error('chat cannot be called');
  if (!ready()) throw new Error('voice is not set up');
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_SID}/Calls.json`, {
    method: 'POST',
    headers: { Authorization: 'Basic ' + Buffer.from(`${env.TWILIO_SID}:${env.TWILIO_TOKEN}`).toString('base64') },
    body: new URLSearchParams({ To: env.VOICE_TEST_NUMBER, From: env.TWILIO_FROM, Twiml: twiml(id, chat, chat.timeline[0].text) })
  });
  if (!res.ok) throw new Error(`Twilio ${res.status}: ${(await res.json()).message}`);
  chat.called = Date.now();
  log(chat, 'system', 'Voice call placed');
}
module.exports = app => {
  app.post('/api/ops/:id/call', (req, res) =>
    call(req.params.id).then(() => res.json({ ok: true })).catch(e => res.status(400).json({ error: e.message })));

  // Twilio sends what the customer said; the normal chat logic answers
  app.post('/api/voice/:id/:sig', express.urlencoded({ extended: false }), async (req, res) => {
    const { id, sig } = req.params, chat = db.chats[id];
    if (!chat || sig !== sign(id)) return res.sendStatus(403);
    let text = 'Our team will contact you.';
    try {
      const r = await fetch(`http://127.0.0.1:${env.PORT || 3000}/api/eval/conversations/${id}/messages`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: req.body.SpeechResult || '' }) });
      text = (await r.json()).messages?.[0]?.text || text;
    } catch { log(chat, 'system', 'voice reply failed'); }
    res.type('text/xml').send(twiml(id, chat, text, chat.c.closed || chat.human));
  });
  // Call automatically if the reminder also gets no reply
  setInterval(() => {
    for (const [id, x] of Object.entries(db.chats))
      if (ready() && !x.auto && !x.called && !x.human && !x.c.closed && x.reminded && Date.now() - x.reminded > 18e5)
        call(id).catch(e => { x.called = Date.now(); log(x, 'system', e.message); });
  }, 60000);
};
