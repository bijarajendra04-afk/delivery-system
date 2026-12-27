try { process.loadEnvFile(); } catch {} // reads .env if present
const express = require('express');
const crypto = require('crypto');
const tms = require('./tms');
const agent = require('./agent');
const { db, save, log, ready } = require('./store');
const app = express();
app.use(express.json());
app.use(express.static('public'));

// One ID per customer, without storing the phone number
const person = ndr => {
  const phone = ndr.customer?.phone || ndr.customer_phone || ndr.phone;
  return phone ? crypto.createHash('sha256').update(String(phone)).digest('hex') : ndr.awb;
};
// Find the delivery record wherever it sits in the TMS reply
function findNdr(o, awb) {
  if (!o || typeof o !== 'object') return null;
  if (o.reason_code && (!o.awb || o.awb === awb)) return o;
  for (const v of Object.values(o)) { const found = findNdr(v, awb); if (found) return found; }
  return null;
}
function open(ndr, key) {
  const who = person(ndr);
  if (db.optouts[who] || db.optouts[ndr.awb]) return null;
  const { c, text } = agent.start(ndr);
  const id = crypto.randomUUID();
  const chat = db.chats[id] = { c, key, who, auto: key === process.env.POLL_KEY, created: Date.now(), timeline: [] };
  log(chat, 'agent', text);
  return { id, text };
}
if (process.env.ENABLE_EVAL === 'true') {
  app.post('/api/eval/conversations', async (req, res) => {
    try {
      const { awb: raw, tms_api_key: key } = req.body;
      const awb = String(raw || '').trim();
      if (!awb) return res.status(400).json({ error: 'AWB is empty' });
      const r = await tms.call(key, 'GET', `/v1/ndr?awb=${encodeURIComponent(awb)}`);
      let ndr = findNdr(r, awb);
      if (!ndr) { // fall back to the shipment itself
        try {
          const shipment = await tms.call(key, 'GET', `/v1/shipments/${encodeURIComponent(awb)}`);
          ndr = findNdr(shipment, awb) || shipment;
        } catch (e) {
          return res.status(404).json({ error: `no NDR (${e.message})` });
        }
      }
      const o = open({ ...ndr, awb }, key);
      res.json({ conversation_id: o?.id || null, messages: o ? [{ text: o.text }] : [] });
    } catch (e) { res.status(502).json({ error: e.message }); }
  });
  // Chat page helper: creates a test failed delivery in the sandbox
  app.post('/api/demo/ndr', async (req, res) => {
    try {
      const r = await tms.call(req.body.tms_api_key, 'POST', '/v1/sandbox/ndr', { reason_code: req.body.reason_code, customer_name: `Test ${Date.now()}` });
      // The AWB can be nested anywhere in the reply
      res.json({ awb: JSON.stringify(r).match(/"awb":"([^"]+)"/)?.[1] || null });
    } catch (e) { res.status(502).json({ error: e.message }); }
  });
  // Human replies and reminders for the chat page
  app.get('/api/chat/:id/updates', (req, res) => {
    const chat = db.chats[req.params.id];
    if (!chat) return res.sendStatus(404);
    res.json(chat.timeline.filter(e => ['human', 'reminder'].includes(e.who) && e.at > +req.query.after));
  });
  app.post('/api/eval/conversations/:id/messages', async (req, res) => {
    const chat = db.chats[req.params.id];
    if (!chat) return res.status(404).json({ error: 'unknown conversation' });
    const text = String(req.body.text || '');
    log(chat, 'customer', text);
    if (db.optouts[chat.who]) return res.json({ messages: [] });
    chat.lastAt = Date.now();
    chat.reminded = null;
    // STOP must work even while a human has the chat
    if (chat.human && !agent.isStop(text)) return res.json({ messages: [] });
    const before = chat.c.writes?.length || 0;
    let out;
    try { out = await agent.reply(chat.c, chat.key, text); }
    catch (e) { log(chat, 'system', e.message); out = 'Our system is busy. Please send that again.'; }
    if (chat.c.handoff && !chat.human) { chat.human = true; log(chat, 'system', 'Handed to ops team'); }
    for (const w of (chat.c.writes || []).slice(before)) log(chat, 'tms', `write-back ok: ${w}`);
    if (chat.c.outcome) chat.closedAt ||= Date.now();
    if (chat.c.outcome === 'opt-out') db.optouts[chat.c.awb] = db.optouts[chat.who] = true;
    log(chat, 'agent', out);
    res.json({ messages: [{ text: out }] });
  });
}
// One reminder after an hour of silence, then hand to the ops team
setInterval(() => {
  for (const chat of Object.values(db.chats)) {
    if (chat.human || chat.c.closed || db.optouts[chat.who]) continue;
    if (!chat.reminded && Date.now() - (chat.lastAt || chat.created) > 36e5) {
      chat.reminded = Date.now();
      log(chat, 'reminder', 'Reminder: ' + chat.timeline[0].text);
    } else if (chat.reminded && Date.now() - chat.reminded > 36e5) {
      chat.human = true;
      log(chat, 'system', 'No reply: handed to ops');
    }
  }
}, 60000);
// Pick up new failures automatically
async function startPolling() {
  if (!process.env.POLL_KEY) return;
  const poll = async () => {
    try {
      const seen = new Set(Object.values(db.chats).map(x => x.c.awb));
      // POLL_LIMIT caps automatic chats so a demo server is not flooded
      let room = +(process.env.POLL_LIMIT || 25) - Object.values(db.chats).filter(x => x.auto).length;
      const fresh = n => !seen.has(n.awb);
      const list = room > 0 ? await tms.allNdr(process.env.POLL_KEY, all => all.filter(fresh).length >= room) : [];
      for (const n of list) {
        if (room <= 0 || !fresh(n)) continue;
        seen.add(n.awb);
        if (open(n, process.env.POLL_KEY)) room--;
      }
      save();
    } catch (e) { console.log('poll failed', e.message); }
    setTimeout(poll, 300000);
  };
  poll();
}
require('./ops')(app);
// Load saved chats before accepting requests
ready.then(() => {
    app.listen(process.env.PORT || 3000, () => console.log('running',
    process.env.MONGODB_URI ? 'with MongoDB at ' + new URL(process.env.MONGODB_URI).host : 'with FILE storage'));
  startPolling();
}).catch(e => { console.log('database connection failed', e.message); process.exit(1); });
