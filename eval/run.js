// Usage: node eval/run.js path/to/sample_conversations.jsonl (uses a fake TMS)
const fs = require('fs'), tms = require('../src/tms'), agent = require('../src/agent');
let writes, bad;
tms.call = async (k, method, path, body) => {
  if (method === 'POST') writes.push([path.split('/').pop(), body]);
  return { serviceable: !(bad && path.endsWith('/' + bad)) };
};
const actions = { address_update: 'address', reattempt: 'reattempt', rto: 'rto', prepaid: 'payment-mode', opt_out: 'opt-out' };
(async () => {
  const rows = fs.readFileSync(process.argv[2], 'utf8').trim().split('\n').map(JSON.parse);
  const fails = [];
  for (const row of rows) {
    const g = row.gold; writes = []; bad = g.must_reject_pincode;
    const { c } = agent.start({ awb: 'A', reason_code: row.reason_code, language: row.language, city: row.city });
    for (const turn of row.customer_turns) await agent.reply(c, 'k', turn);
    const [action, body] = writes[0] || [];
    let ok = writes.length === (actions[g.action] ? 1 : 0) && action === actions[g.action];
    if (ok && g.action === 'address_update') ok = body.line1 === g.line1 && body.landmark === g.landmark && body.pincode === g.pincode;
    if (ok && g.action === 'reattempt') {
      const d = new Date(Date.now() + 5.5 * 36e5 + g.day_offset * 864e5);
      if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1);
      ok = body.date === d.toISOString().slice(0, 10) && body.slot === g.slot;
    }
    if (g.action === 'close_politely') ok = ok && c.closed;
    if (!ok) fails.push({ id: row.conversation_id, want: g.action, got: writes });
  }
  console.log(`${rows.length - fails.length}/${rows.length} correct`);
  fails.slice(0, 5).forEach(f => console.log(JSON.stringify(f)));
})();
