// Chats and opt-outs: MongoDB if MONGODB_URI is set, otherwise a JSON file
const fs = require('fs');
const crypto = require('crypto');
const mask = require('./mask');
const FILE = process.env.DATA_FILE || 'data.json';
const URI = process.env.MONGODB_URI;
const db = { chats: {}, optouts: {} };
if (!URI) try { Object.assign(db, JSON.parse(fs.readFileSync(FILE))); } catch {}

// TMS keys are encrypted before they go into the database
const secret = crypto.createHash('sha256').update(process.env.OPS_TOKEN || URI || 'dev').digest();
function seal(text) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', secret, iv);
  return Buffer.concat([iv, c.update(text), c.final(), c.getAuthTag()]).toString('base64');
}
function unseal(data) {
  const b = Buffer.from(data, 'base64'), d = crypto.createDecipheriv('aes-256-gcm', secret, b.subarray(0, 12));
  d.setAuthTag(b.subarray(-16));
  return Buffer.concat([d.update(b.subarray(12, -16)), d.final()]).toString();
}

let mongo, timer;
const saved = new Map(); // what the database already holds
async function connect() {
  if (!URI) return;
  const { MongoClient } = require('mongodb');
  mongo = (await new MongoClient(URI).connect()).db('ndr');
  for (const { _id, ...chat } of await mongo.collection('chats').find().toArray()) {
    saved.set(_id, JSON.stringify(chat));
    try { db.chats[_id] = { ...chat, key: unseal(chat.key) }; } catch { console.log('cannot read chat', _id); }
  }
  for (const o of await mongo.collection('optouts').find().toArray()) db.optouts[o._id] = true;
}
async function flush() { // write only what changed
  timer = null;
  try {
    for (const [id, chat] of Object.entries(db.chats)) {
      const old = saved.get(id) && JSON.parse(saved.get(id));
      const same = old && JSON.stringify({ ...chat, key: old.key }) === saved.get(id);
      if (same) continue;
      const doc = { ...chat, key: old?.key || seal(chat.key) };
      await mongo.collection('chats').replaceOne({ _id: id }, doc, { upsert: true });
      saved.set(id, JSON.stringify(doc));
    }
    for (const id of Object.keys(db.optouts))
      await mongo.collection('optouts').updateOne({ _id: id }, { $set: { out: true } }, { upsert: true });
  } catch (e) { console.log('database save failed', e.message); }
}
function save() {
  if (!URI) return fs.writeFileSync(FILE, JSON.stringify(db));
  if (mongo) timer ||= setTimeout(flush, 500);
}
const log = (chat, who, text) => { chat.timeline.push({ at: Date.now(), who, text: mask(text) }); save(); };
module.exports = { db, save, log, ready: connect() };
