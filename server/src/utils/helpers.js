const crypto = require('crypto');
const Counter = require('../models/Counter');

// Names from Kazi Nazrul Islam's poems, books and songs (Latin letters only: nicknames are also used in HTTP headers).
const prefixes = [
  'Bidrohi', 'Agniveena', 'Dhumketu', 'Shyama', 'Bulbul', 'Sanchita', 'Sarbahara', 'Phanimanasa',
  'Chhayanat', 'Anamika', 'Shiuli', 'Dolonchapa', 'Kajli', 'Chokher-Chatok', 'Bandhanhara', 'Shesh-Saogat',
  'Jhinge-Phul', 'Chakrabak', 'Ashru', 'Pralayshikha', 'Sindhu-Hindol', 'Chittanama', 'Rubaiyat', 'Kuhelika',
];

// Hands out names in order from an atomic counter, so every person gets a different one:
// the first people get Bidrohi, Agniveena, ... and once the pool is used up it starts again
// as Bidrohi-1, Agniveena-1, ... then Bidrohi-2, and so on.
async function generateNickname() {
  const counter = await Counter.findByIdAndUpdate(
    'nickname',
    { $inc: { seq: 1 } },
    { upsert: true, new: true },
  );
  const n = counter.seq - 1;
  const name = prefixes[n % prefixes.length];
  const round = Math.floor(n / prefixes.length);
  return round === 0 ? name : `${name}-${round}`;
}

function generateRoomCode() {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

function getIcebreaker() {
  const icebreakers = (process.env.ICEBREAKERS || '').split(';').filter(Boolean);
  if (icebreakers.length === 0) return null;
  return icebreakers[Math.floor(Math.random() * icebreakers.length)];
}

module.exports = { generateNickname, generateRoomCode, getIcebreaker };
