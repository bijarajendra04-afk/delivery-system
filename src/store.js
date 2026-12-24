// Saves chats and opt-outs to a JSON file
const fs = require('fs');
const FILE = process.env.DATA_FILE || 'data.json';
let db = { chats: {}, optouts: {} };
try { db = JSON.parse(fs.readFileSync(FILE)); } catch {}
const save = () => fs.writeFileSync(FILE, JSON.stringify(db));
const mask = s => s.replace(/\S+@\S+/g, '[email]').replace(/\d{10,}/g, '[number]');
const log = (chat, who, text) => { chat.timeline.push({ at: Date.now(), who, text: mask(text) }); save(); };
module.exports = { db, save, log };
