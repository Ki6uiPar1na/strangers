// Small synthesized sounds (no audio files to download). Browsers only allow audio after the
// user has interacted with the page, so the context is created/resumed on the first tap or key.
const KEY = 'anonchat_sound';
let ctx = null;

export const isSoundOn = () => localStorage.getItem(KEY) !== 'off';
export const setSoundOn = (on) => localStorage.setItem(KEY, on ? 'on' : 'off');

function getCtx() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

if (typeof window !== 'undefined') {
  const unlock = () => { getCtx(); };
  ['pointerdown', 'keydown', 'touchend'].forEach((e) => window.addEventListener(e, unlock, { once: false, passive: true }));
}

// notes: [frequency Hz, start s, duration s]
function play(notes, volume = 0.12, type = 'sine') {
  if (!isSoundOn()) return;
  const c = getCtx();
  if (!c || c.state !== 'running') return;
  const t0 = c.currentTime;
  notes.forEach(([freq, start, dur]) => {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t0 + start);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + start + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(t0 + start);
    osc.stop(t0 + start + dur + 0.02);
  });
}

export const playReceive = () => play([[880, 0, 0.12], [1175, 0.09, 0.18]]);   // message arrived
export const playSent = () => play([[660, 0, 0.09]], 0.08);                      // message sent
export const playReaction = () => play([[988, 0, 0.07], [1319, 0.06, 0.07], [1568, 0.12, 0.14]], 0.1, 'triangle'); // someone reacted
