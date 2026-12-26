// Hide emails, phone numbers, addresses and pincodes
module.exports = s => s.replace(/\S+@\S+/g, '[email]')
  .replace(/(?:\d[ -]?){10,}/g, '[number]')
  .replace(/(\b(flat|house|plot)\b|\b[A-Z]-\d|फ्लैट|घर|வீடு)[^]*/i, '[address]')
  .replace(/\b[1-9]\d{5}\b/g, '[pincode]');
