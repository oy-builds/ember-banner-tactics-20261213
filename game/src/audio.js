// Ember Banner Tactics — tiny synthesized sound effects (WebAudio, no
// assets). Created lazily on the first user gesture; silent until then.

let ctx = null;

export function wakeAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
}

function tone(freq, dur, type = 'triangle', gain = 0.08, slide = 0) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  select: () => tone(620, 0.07, 'sine', 0.05),
  move: () => tone(240, 0.12, 'triangle', 0.06, 120),
  hit: () => { tone(160, 0.16, 'square', 0.07, -70); tone(880, 0.08, 'sawtooth', 0.03, -400); },
  miss: () => tone(520, 0.14, 'sine', 0.05, -260),
  heal: () => { tone(523, 0.14, 'sine', 0.06); setTimeout(() => tone(784, 0.18, 'sine', 0.06), 90); },
  nova: () => tone(90, 0.4, 'sawtooth', 0.1, -40),
  turn: () => { tone(392, 0.12, 'triangle', 0.07); setTimeout(() => tone(587, 0.16, 'triangle', 0.07), 110); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.24, 'triangle', 0.08), i * 130)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.08), i * 160)),
};
