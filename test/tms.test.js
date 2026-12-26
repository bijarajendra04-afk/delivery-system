const test = require('node:test'), assert = require('node:assert');
const tms = require('../src/tms'), mask = require('../src/mask');
const res = (status, body = {}) => ({ ok: status < 300, status, json: async () => body, headers: { get: () => 1 } });

test('retries a lost reply and a 500 with the same idempotency key', async () => {
  const keys = [];
  global.fetch = async (u, o) => {
    keys.push(o.headers['Idempotency-Key']);
    if (keys.length === 1) throw new Error('lost');
    return res(keys.length === 2 ? 500 : 200);
  };
  await tms.call('k1', 'POST', '/v1/shipments/A/rto', { reason: 'x' });
  assert.strictEqual(keys.length, 3);
  assert.strictEqual(new Set(keys).size, 1);
});
test('follows pagination', async () => {
  global.fetch = async u => res(200, u.includes('page=1') ? { data: [1], next_page: 2 } : { data: [2], next_page: null });
  assert.deepStrictEqual(await tms.allNdr('k2'), [1, 2]);
});
test('does not retry a 404', async () => {
  let n = 0; global.fetch = async () => { n++; return res(404); };
  await assert.rejects(tms.call('k3', 'GET', '/x'));
  assert.strictEqual(n, 1);
});
test('masks phone, address and name', () => {
  const out = mask('my name is Asha, 98765 43210, 12 MG Road Delhi 110001');
  assert.doesNotMatch(out, /Asha|43210|MG Road|110001/);
});
