// Talks to the Dellivery TMS: rate limit, retries, safe writes
const crypto = require('crypto');
const BASE = process.env.TMS_URL || 'https://d2fx6o52qv8n2b.cloudfront.net';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const nextAt = new Map(); // one queue per API key

async function call(key, method, path, body) {
  const headers = { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  // Same write = same key, so a retry can't book twice
  if (method === 'POST') headers['Idempotency-Key'] =
    crypto.createHash('sha256').update(path + JSON.stringify(body)).digest('hex');
  for (let i = 0; i < 5; i++) {
    const at = Math.max(Date.now(), nextAt.get(key) || 0);
    nextAt.set(key, at + 2100); // under 30 requests/minute
    await sleep(at - Date.now());
    let res;
    try {
      res = await fetch(BASE + path, { method, headers, body: body && JSON.stringify(body), signal: AbortSignal.timeout(10000) });
    } catch { await sleep(500 * 2 ** i); continue; } // lost response
    if (res.ok) return res.json();
    if (res.status === 429) await sleep(1000 * (+res.headers.get('retry-after') || 5));
    else if (res.status >= 500) await sleep(500 * 2 ** i);
    else throw new Error(`TMS ${res.status}`);
  }
  throw new Error('TMS unavailable');
}

async function allNdr(key, enough = () => false) { // follows pagination
  const out = [];
  for (let page = 1; page; ) {
    const r = await call(key, 'GET', `/v1/ndr?status=open&page=${page}&per_page=50`);
    out.push(...(r.data || r.items || r.events || []));
    page = enough(out) ? null : r.next_page;
  }
  return out;
}
module.exports = { call, allNdr };
