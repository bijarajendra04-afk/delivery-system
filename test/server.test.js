// Runs the real server against a fake TMS
const test = require('node:test'), assert = require('node:assert');
const http = require('http'), { spawn } = require('child_process'), os = require('os'), path = require('path');

test('refusal, takeover, STOP and opt-out through the server', async t => {
  const fake = http.createServer((q, r) => {
    if (q.url.endsWith('/rto')) { r.statusCode = 409; return r.end('{}'); }
    const awb = new URL(q.url, 'http://x').searchParams.get('awb');
    r.end(JSON.stringify(awb ? { data: [{ awb, reason_code: 'CUSTOMER_REFUSED', customer: { phone: awb } }] } : {}));
  }).listen(0);
  const port = 4517, file = path.join(os.tmpdir(), `ndr-test-${Date.now()}.json`);
  const app = spawn('node', ['src/server.js'], { env: { PATH: process.env.PATH, PORT: port, DATA_FILE: file, ENABLE_EVAL: 'true', OPS_TOKEN: 't', TMS_URL: `http://127.0.0.1:${fake.address().port}` } });
  t.after(() => { app.kill(); fake.close(); });
  await new Promise(done => app.stdout.on('data', d => String(d).includes('running') && done()));

  const post = async (url, body, headers) => (await fetch(`http://127.0.0.1:${port}${url}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) })).json();
  const start = awb => post('/api/eval/conversations', { awb, tms_api_key: 'k' });
  const say = async (c, text) => (await post(`/api/eval/conversations/${c.conversation_id}/messages`, { text })).messages.map(m => m.text).join(' ');

  const a = await start('A1');
  await say(a, 'cancel');
  assert.match(await say(a, 'yes'), /could not make that change/);
  assert.strictEqual(await say(a, 'hello'), '');          // a person has the chat now
  assert.match(await say(a, 'STOP'), /not get more/);     // STOP still works
  assert.strictEqual((await start('A1')).conversation_id, null);

  const b = await start('B2');
  await post(`/api/ops/${b.conversation_id}`, { text: 'Hi, support here' }, { 'x-ops-token': 't' });
  assert.strictEqual(await say(b, 'tomorrow evening'), '');
  assert.strictEqual((await fetch(`http://127.0.0.1:${port}/api/ops`)).status, 401);
});
