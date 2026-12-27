// Rule-based agent. Nothing is written until the customer says yes.
const tms = require('./tms');
const ai = require('./ai');
const brands = require('../config/brands.json');
const REFUSED = { en:'We could not make that change. I am passing this chat to our support team.', hi:'Yeh badlav nahi ho paya. Aapki chat support team ko de rahe hain.', ta:'Indha maatram seyya mudiyavillai. Support team-ku anuppugirom.', hiD:'यह बदलाव नहीं हो पाया। आपकी चैट सपोर्ट टीम को दे रहे हैं।', taS:'இந்த மாற்றத்தைச் செய்ய முடியவில்லை. உதவிக் குழுவிடம் ஒப்படைக்கிறோம்.' };
const HANDOFF = { en:'I am passing this chat to our support team.', hi:'Aapki chat support team ko de rahe hain.', ta:'Ungal chat-ai support team-ku anuppugirom.', hiD:'आपकी चैट सपोर्ट टीम को दे रहे हैं।', taS:'உங்கள் உரையாடலை உதவிக் குழுவிடம் ஒப்படைக்கிறோம்.' };
const T = {
 en: { unreachable:'We could not deliver your order. When should we retry? (tomorrow / day after + morning / afternoon / evening)', address:'We could not find your address. Send: house & street, landmark, city, pincode', refused:'Your delivery was not accepted. Send a day and time to retry, PREPAID, or CANCEL.', confirm:'Please confirm (YES/NO): ', done:'Done, your request is saved.', again:'Sorry, I did not get that. ', stop:'You will not get more messages.', bye:'Understood. This chat is closed.', pin:'We cannot deliver to that pincode. Please send another.', abuse:'Sorry for the trouble. Closing this chat now.' },
 hi: { unreachable:'Aapka order deliver nahi ho paya. Dobara kab bhejein? (kal / parso + subah / dopahar / shaam)', address:'Address nahi mila. Bhejiye: ghar aur gali, landmark, city, pincode', refused:'Delivery accept nahi hui. Din aur time, PREPAID, ya CANCEL likhein.', confirm:'Confirm karein (YES/NO): ', done:'Ho gaya, request save ho gayi.', again:'Samajh nahi aaya. ', stop:'Ab message nahi aayenge.', bye:'Theek hai. Chat band hai.', pin:'Is pincode par delivery nahi hoti. Doosra bhejiye.', abuse:'Pareshani ke liye maafi. Chat band kar rahe hain.' },
 ta: { unreachable:'Ungal order deliver aagavillai. Eppodhu anuppalam? (naalai / naalai marunaal + kaalai / madhiyam / maalai)', address:'Mugavari kidaikkavillai. Anuppavum: veedu & theru, landmark, city, pincode', refused:'Delivery yerkapadavillai. Naal & neram, PREPAID, alladhu CANCEL anuppavum.', confirm:'Urudhi seyyavum (YES/NO): ', done:'Mudindhadhu, pathivu seyyappattadhu.', again:'Puriyavillai. ', stop:'Ini message varadhu.', bye:'Sari. Chat mudindhadhu.', pin:'Indha pincode-ku delivery illai. Veru anuppavum.', abuse:'Sirammathirku mannikkavum. Chat mudikkirom.' }
};
const keys = ['unreachable','address','refused','confirm','done','again','stop','bye','pin','abuse','cod','nopromise'];
const pack = a => Object.fromEntries(keys.map((k, i) => [k, a[i]]));
Object.assign(T.en, { cod:'Cash was not ready. Reply PREPAID to pay online, or send a day and time to retry.', nopromise:'Sorry, I cannot offer discounts or refunds. ' });
Object.assign(T.hi, { cod:'Cash ready nahi tha. Online ke liye PREPAID likhein, ya din aur time batayein.', nopromise:'Maaf kijiye, discount ya refund nahi de sakte. ' });
Object.assign(T.ta, { cod:'Panam thayaaraga illai. PREPAID anuppavum, alladhu naal & neram sollavum.', nopromise:'Mannikkavum, thallupadi alladhu refund tharaiyalaadhu. ' });
T.hiD = pack(['आपका ऑर्डर डिलीवर नहीं हो पाया। दोबारा कब भेजें? (कल / परसों + सुबह / दोपहर / शाम)','पता नहीं मिला। मकान और गली, लैंडमार्क, पिनकोड भेजें।','डिलीवरी स्वीकार नहीं हुई। दिन और समय, PREPAID या CANCEL लिखें।','पुष्टि करें (YES/NO): ','हो गया, आपका अनुरोध दर्ज हो गया।','समझ नहीं आया। ','अब संदेश नहीं आएंगे।','ठीक है। चैट बंद है।','यह पिनकोड सही नहीं है। दूसरा भेजें।','परेशानी के लिए माफ़ी। चैट बंद कर रहे हैं।','नकद तैयार नहीं था। PREPAID लिखें, या दिन और समय बताएं।','माफ़ कीजिए, छूट या रिफ़ंड नहीं दे सकते। ']);
T.taS = pack(['உங்கள் ஆர்டர் டெலிவரி ஆகவில்லை. எப்போது அனுப்பலாம்? (நாளை / நாளை மறுநாள் + காலை / மதியம் / மாலை)','முகவரி கிடைக்கவில்லை. வீடு & தெரு, அடையாளம், பின்கோடு அனுப்பவும்.','டெலிவரி ஏற்கப்படவில்லை. நாள் & நேரம், PREPAID அல்லது CANCEL அனுப்பவும்.','உறுதி செய்யவும் (YES/NO): ','பதிவு செய்யப்பட்டது.','புரியவில்லை. ','இனி செய்தி வராது.','சரி. உரையாடல் முடிந்தது.','இந்த பின்கோடு சரியில்லை. வேறு அனுப்பவும்.','சிரமத்திற்கு மன்னிக்கவும். உரையாடலை முடிக்கிறோம்.','பணம் தயாராக இல்லை. PREPAID அனுப்பவும், அல்லது நாள் & நேரம் சொல்லவும்.','மன்னிக்கவும், தள்ளுபடி அல்லது பணத்திருப்பம் தர முடியாது. ']);
function detect(text, current) {
  if (/[\u0B80-\u0BFF]/.test(text)) return 'taS';
  if (/[\u0900-\u097F]/.test(text)) return 'hiD';
  if (/\b(hai|nahi|haan|karo|kal|parso|bhej|tha|kya|lunga|aana|subah|dopahar|shaam)\b/i.test(text)) return 'hi';
  return current;
}
// Pull street and landmark out of a sentence
function parseAddress(text) {
  const from = text.search(/\b(Flat|House(?! no\b)|Plot|[A-Z]-\d)/);
  const parts = text.slice(Math.max(from, 0)).split(',').map(x => x.trim());
  const mark = /\bnear\b|ke paas|landmark|அருகில்|के पास/i;
  const i = parts.findIndex(x => mark.test(x));
  if (i < 1) return null;
  return { line1: parts.slice(0, i).join(', '), landmark: parts[i].replace(new RegExp(mark.source, 'gi'), '').trim() };
}
const ist = d => new Date(Date.now() + 5.5 * 36e5 + d * 864e5);
function parseSlot(s) {
  let days = /in (3|three) days|teen din|तीन दिन|3 நாள்/.test(s) ? 3 : /\btoday\b|\baaj\b|आज|இன்று/.test(s) ? 0 : /day after|parso|परसों|marunaal|மறுநாள்/.test(s) ? 2 : /tomorrow|\b(kal|kl|tmrw|tmr)\b|कल|naalai|nalai|நாளை/.test(s) ? 1 : null;
  const slot = /morning|subah|सुबह|kaalai|காலை/.test(s) ? 'morning' : /afternoon|dopahar|दोपहर|madhiyam|மதியம்/.test(s) ? 'afternoon' : /evening|shaam|\bsham\b|शाम|maalai|மாலை/.test(s) ? 'evening' : null;
  return { days, slot };
}
function toDate(days) {
  if (ist(days).getUTCDay() === 0) days += days < 3 ? 1 : -1; // no Sunday, at most 3 days ahead
  return ist(days).toISOString().slice(0, 10);
}
// [ask for the time, ask for the day]
const ASK = {
  en: ['Which time: morning, afternoon or evening?', 'Which day: tomorrow or day after?'],
  hi: ['Kis time: subah, dopahar ya shaam?', 'Kis din: kal ya parso?'],
  ta: ['Endha neram: kaalai, madhiyam alladhu maalai?', 'Endha naal: naalai alladhu naalai marunaal?'],
  hiD: ['किस समय: सुबह, दोपहर या शाम?', 'किस दिन: कल या परसों?'],
  taS: ['எந்த நேரம்: காலை, மதியம் அல்லது மாலை?', 'எந்த நாள்: நாளை அல்லது நாளை மறுநாள்?']
};
const langOf = l => /^ta|tamil/i.test(l) ? 'ta' : /^hi|hindi|hinglish/i.test(l) ? 'hi' : 'en';
function start(ndr) {
  const r = String(ndr.reason_code || '').toLowerCase();
  const type = /address/.test(r) ? 'address' : /refus|order/.test(r) ? 'refused' : /cod/.test(r) ? 'cod' : 'unreachable';
  const brand = { ...brands.default, ...brands[ndr.brand] };
  let lang = langOf(ndr.language || ndr.customer?.preferred_language || '');
  if (!brand.languages.includes(lang)) lang = brand.languages[0];
  return { c: { awb: ndr.awb, brand: ndr.brand || '', allowed: brand.actions, misses: 0, city: ndr.address?.city || ndr.city || '', type, lang, pending: null, closed: false, outcome: null }, text: brand.greeting + T[lang][type] };
}
// "Stop messaging me", including short Hinglish spellings
const STOP = [
  /^(stop|unsubscribe)\b/,
  /^(msg |message )?(band|bnd) (karo|kro|kar do|krdo)( ab)?[.!]*$/,
  /\b(msg|msgs|message|messages|sms)\s+(mat|mt|na|nahi|band|bnd)\s*(bhej|bhj|kar|kr)/,
  /\b(mat|mt)\s+(msg|message|sms)\b|\b(do not|don'?t|stop) (message|messaging|text|texting)\b/,
  /(मैसेज|संदेश)\s*(मत|बंद)|(மெசேஜ்|செய்தி)\s*அனுப்ப(ாதீர்கள்| வேண்டாம்)/
];
const isStop = text => STOP.some(r => r.test(String(text).toLowerCase().trim()));
async function reply(c, key, text, aiUsed = false) {
  const detected = detect(text, c.lang);
  if ((brands[c.brand]?.languages || brands.default.languages).includes(detected)) c.lang = detected;
  const s = text.toLowerCase().trim(), t = T[c.lang], url = `/v1/shipments/${c.awb}`;
  const write = async (action, body) => {
    await tms.call(key, 'POST', `${url}/${action}`, body);
    (c.writes ||= []).push(action); // for the timeline
  };
  const ask = (action, body, label) => {
    if (c.allowed && !c.allowed.includes(action)) { c.handoff = true; return HANDOFF[c.lang]; }
    c.misses = 0; c.pending = { action, body }; return t.confirm + label;
  };
  if (isStop(s)) { await write('opt-out', {}); c.closed = true; c.outcome = 'opt-out'; return t.stop; }
  if (c.closed) return t.bye;
  if (/\b(idiots?|stupid|useless|fuck\w*|chutiya|bakwas|pagal|bekaar|asshole|bastard|bitch|moron|madarchod|bhenchod|bsdk|gandu|kamina|kamine|harami|saala|loosu|muttal)\b|मादरचोद|भेनचोद|कमीन|हरामी|गधे|முட்டாள்|நாயே|go to hell|worst company|बेकार|परेशान मत|பயனற்ற|தொல்லை/.test(s)) { c.closed = true; c.outcome = 'abuse'; return t.abuse; }
  if (/discount|refund|छूट|रिफ़ंड|தள்ளுபடி/.test(s)) return t.nopromise + t[c.type];
  if (c.pending && /^(yes|y|haan|ha|ok|okay|aama|हाँ|हां|ஆம்)([\s,.!]|$)/.test(s)) {
    try { await write(c.pending.action, c.pending.body); }
    catch (e) {
      // The TMS refused the address: ask for another pincode
      if (!/TMS 4/.test(e.message)) throw e; // temporary: the customer can send yes again
      const action = c.pending.action;
      c.pending = null;
      if (action === 'address' && /TMS (400|422)/.test(e.message)) return t.pin;
      c.handoff = true; c.refusal = e.message;
      return REFUSED[c.lang];
    }
    c.closed = true; c.outcome = c.pending.action; c.pending = null; return t.done;
  }
  if (c.pending && /^(no|nahi|illai|नहीं|இல்லை)([\s,.!]|$)/.test(s)) { c.pending = null; c.when = null; return t[c.type]; }
  if (/cancel|not order|did ?n.t order|never ordered|order hi nahi|don.?t want|nahi chahiye|vendam|वापस|रद्द|नहीं चाहिए|ऑर्डर नहीं किया|வேண்டாம்|ரத்து|ஆர்டர் செய்யவில்லை/.test(s)) return ask('rto', { reason: 'customer refused' }, 'CANCEL ORDER');
  if (/prepaid|pay online|online pay|upi|pay (now|kar)|ऑनलाइन|ஆன்லைன/.test(s)) return ask('payment-mode', { mode: 'prepaid' }, 'PREPAID');
  if (c.type === 'address') {
    const found = parseAddress(text);
    if (found) c.draft = found;
    const pin = [...s.matchAll(/(?<![\d-])\d{5,7}(?!\d)/g)].pop()?.[0];
    if (c.draft && pin) {
      c.pending = null;
      if (!/^[1-9]\d{5}$/.test(pin)) return t.pin;
      let p;
      try { p = await tms.call(key, 'GET', `/v1/pincodes/${pin}`); }
      catch (e) { if (/TMS 4/.test(e.message)) return t.pin; throw e; }
      if (p.serviceable === false) return t.pin;
      const body = { ...c.draft, city: c.city, pincode: pin };
      return ask('address', body, `${body.line1}, ${body.landmark}, ${body.city} - ${pin}`);
    }
  }
  const found = c.type !== 'address' && parseSlot(s);
  if (found && (found.days !== null || found.slot)) {
    // Keep what was said earlier, so we only ask for the missing half
    c.when = { days: found.days ?? c.when?.days ?? null, slot: found.slot || c.when?.slot };
    c.pending = null;
    // Only half understood in a longer message: let the AI look for the other half
    if ((!c.when.slot || c.when.days === null) && !aiUsed && /\S\s+\S/.test(s)) {
      const answer = await ai.understand(text);
      if (answer) { c.aiCalls = (c.aiCalls || 0) + 1; c.aiTokens = (c.aiTokens || 0) + answer.tokens; }
      const words = answer?.intent === 'reschedule' && ai.canonical(answer);
      if (words) return reply(c, key, words, true);
    }
    if (!c.when.slot) return ASK[c.lang][0];
    if (c.when.days === null) return ASK[c.lang][1];
    const date = toDate(c.when.days), slot = c.when.slot;
    // A slot that has already passed today cannot be booked
    if (date === toDate(0) && ist(0).getUTCHours() >= { morning: 12, afternoon: 17, evening: 21 }[slot]) {
      c.when = null; return t.again + t[c.type];
    }
    return ask('reattempt', { date, slot, note: 'via chat' }, `${date} (${new Date(date).toUTCString().slice(0, 3)}), ${slot}`);
  }
  // Rules did not understand: ask the AI (never with address details)
  if (!aiUsed && !(c.type === 'address' && /[\d,]/.test(text))) {
    const answer = await ai.understand(text);
    if (answer) { c.aiCalls = (c.aiCalls || 0) + 1; c.aiTokens = (c.aiTokens || 0) + answer.tokens; }
    const words = answer && ai.canonical(answer);
    if (words) return reply(c, key, words, true);
  }
  // Two misunderstandings in a row: give the chat to a person
  c.misses = (c.misses || 0) + 1;
  if (c.misses >= 2) { c.handoff = true; return HANDOFF[c.lang]; }
  return t.again + t[c.type];
}
module.exports = { start, reply, parseSlot, isStop };
