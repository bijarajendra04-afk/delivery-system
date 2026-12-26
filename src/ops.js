// Ops console API, protected by OPS_TOKEN
const { db, log } = require('./store');
module.exports = app => {
  app.use('/api/ops', (req, res, next) =>
    process.env.OPS_TOKEN && req.get('x-ops-token') === process.env.OPS_TOKEN ? next() : res.sendStatus(401));
  app.get('/api/ops', (req, res) => {
    const list = Object.entries(db.chats).map(([id, x]) => ({ id, awb: x.c.awb, type: x.c.type, brand: x.c.brand || '', lang: x.c.lang, status: x.human ? 'human' : x.c.outcome || 'open', timeline: x.timeline }));
    const all = Object.values(db.chats), done = all.filter(x => x.closedAt);
    const rescued = done.filter(x => ['reattempt', 'address', 'payment-mode'].includes(x.c.outcome)).length;
    res.json({ list, metrics: { contacted: all.length, resolved: done.length,
      ai_calls: all.reduce((a, x) => a + (x.c.aiCalls || 0), 0), ai_tokens: all.reduce((a, x) => a + (x.c.aiTokens || 0), 0),
      rescued,
      // Estimate: set AI_INR_PER_MTOK to your provider's real price
      ai_inr_per_rescue: rescued ? +(all.reduce((a, x) => a + (x.c.aiTokens || 0), 0) / 1e6 * (process.env.AI_INR_PER_MTOK || 28) / rescued).toFixed(4) : 0,
      rescued_percent: all.length ? Math.round(100 * rescued / all.length) : 0,
      avg_minutes: done.length ? Math.round(done.reduce((a, x) => a + x.closedAt - x.created, 0) / done.length / 60000) : 0 } });
  });
  app.post('/api/ops/:id', (req, res) => {
    const chat = db.chats[req.params.id];
    if (!chat) return res.sendStatus(404);
    if (chat.c.outcome === 'opt-out' || db.optouts[chat.who]) return res.status(409).json({ error: 'customer opted out' });
    chat.human = true;
    const text = String(req.body.text || '').trim();
    log(chat, text ? 'human' : 'system', text || 'took over');
    res.json({ ok: true });
  });
};
