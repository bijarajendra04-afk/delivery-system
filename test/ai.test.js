const test = require('node:test'), assert = require('node:assert');
const tms = require('../src/tms'), agent = require('../src/agent');
const writes = [];
tms.call = async (k, m, p) => { if (m === 'POST') writes.push(p); return {}; };
process.env.AI_API_KEY = 'fake';
const answer = o => { global.fetch = async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify(o) } }] }) }); };
const start = () => agent.start({ awb: 'A1', reason_code: 'unreachable' }).c;

test('AI reading still needs a yes before writing', async () => {
  answer({ intent: 'reschedule', day: 'tomorrow', time: 'evening' });
  const c = start(); writes.length = 0;
  assert.match(await agent.reply(c, 'k', 'kl evng pls'), /confirm/i);
  assert.strictEqual(writes.length, 0);
  await agent.reply(c, 'k', 'yes');
  assert.strictEqual(writes.length, 1);
});
test('AI failure falls back to the rules', async () => {
  global.fetch = async () => { throw new Error('down'); };
  assert.match(await agent.reply(start(), 'k', 'hmm'), /did not get/);
});
test('kl is read as kal without AI', async () => {
  global.fetch = async () => { throw new Error('down'); };
  assert.match(await agent.reply(start(), 'k', 'kl sham ko aa jana'), /confirm/i);
});
