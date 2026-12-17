const crypto = require('crypto');

// Session ids are bearer secrets (whoever holds one *is* that user), so they must be random.
// The old format "<nickname>-<timestamp>" could be guessed from a partner's visible nickname.
const newSessionId = () => crypto.randomBytes(32).toString('hex');
const isLegacySessionId = (id) => /-\d{13}$/.test(String(id));

// Accept only plain, short strings from clients (never objects such as {"$ne": null}).
const cleanStr = (v, max = 200) => (typeof v === 'string' && v.length > 0 && v.length <= max ? v : null);
const isObjectId = (v) => typeof v === 'string' && /^[a-f0-9]{24}$/i.test(v);

module.exports = { newSessionId, isLegacySessionId, cleanStr, isObjectId };
