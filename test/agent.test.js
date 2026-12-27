const test = require('node:test'), assert = require('node:assert');
const tms = require('../src/tms'), agent = require('../src/agent');
let writes = [];
tms.call = async (k, m, p, b) => { if (m === 'POST') writes.push([p, b]); return { serviceable: !p.endsWith('999999') }; };
const run = async (reason, msgs, language = 'en') => {
  writes = [];
  const { c } = agent.start({ awb: 'A1', reason_code: reason, language });
  for (const x of msgs) await agent.reply(c, 'k', x);
  return { c, writes };
};
const cases = [
  ['unreachable', ['bnd kro'], 'opt-out'],
  ['unreachable', ['msg mt bhjo'], 'opt-out'],
  ['unreachable', ['मैसेज मत भेजो'], 'opt-out'],
  ['unreachable', ['order band kro'], null],
  ['unreachable', ['you bastard'], 'abuse'],
  ['unreachable', ['हरामी'], 'abuse'],
  ['unreachable', ['kal aana', 'shaam', 'haan'], 'reattempt'],
  ['unreachable', ['evening', 'tomorrow', 'yes'], 'reattempt'],
  ['unreachable', ['कल', 'शाम', 'हाँ'], 'reattempt'],
  ['unreachable', ['kal aana', 'haan'], null],
  ['unreachable', ['tomorrow evening', 'yes'], 'reattempt'],
  ['unreachable', ['कल शाम', 'हाँ'], 'reattempt'],
  ['unreachable', ['நாளை காலை', 'ஆம்'], 'reattempt'],
  ['address', ['12 MG Road, Flat 2, near park, Delhi, 110001', 'yes'], 'address'],
  ['address', ['12 MG Road, near park, Delhi, 999999', 'yes'], null],
  ['refused', ['cancel', 'yes'], 'rto'],
  ['refused', ['prepaid', 'haan'], 'payment-mode'],
  ['unreachable', ['STOP'], 'opt-out'],
  ['unreachable', ['tomorrow evening', 'no'], null],
  ['unreachable', ['yes'], null],
  ['unreachable', ['what is the weather', ''], null],
  ['unreachable', ['tomorrow evening', 'yes', 'yes'], 'reattempt']
];
for (const [reason, msgs, want] of cases)
  test(`${reason}: ${msgs.join(' > ')}`, async () => {
    const r = await run(reason, msgs);
    assert.strictEqual(r.c.outcome, want);
    assert.strictEqual(r.writes.length, want && want !== 'abuse' ? 1 : 0);
  });
