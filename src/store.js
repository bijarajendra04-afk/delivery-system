// Saves chats and opt-outs to a JSON file
const fs = require('fs');
const FILE = process.env.DATA_FILE || 'data.json';
let db = { chats: {}, optouts: {} };
try { db = JSON.parse(fs.readFileSync(FILE)); } catch {}
const save = () => fs.writeFileSync(FILE, JSON.stringify(db));
// Hide emails, phone numbers, addresses and pincodes in the logs
const mask = s => s.replace(/\S+@\S+/g, '[email]')
  .replace(/(?:\d[ -]?){10,}/g, '[number]')
  .replace(/(\b(flat|house|plot)\b|\b[A-Z]-\d|फ्लैट|घर|வீடு)[^]*/i, '[address]')
  .replace(/\b[1-9]\d{5}\b/g, '[pincode]');
const log = (chat, who, text) => { chat.timeline.push({ at: Date.now(), who, text: mask(text) }); save(); };
module.exports = { db, save, log };
