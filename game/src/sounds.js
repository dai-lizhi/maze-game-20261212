// Synthesized WebAudio sounds — no audio files, nothing loaded.
let ctx = null;
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}
function tone(freq, dur, type = "sine", gain = 0.08, when = 0, slide = 0) {
  const c = ac(); if (!c) return;
  const o = c.createOscillator(), g = c.createGain();
  const t0 = c.currentTime + when;
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0); o.stop(t0 + dur + 0.02);
}
export function playSound(name, muted) {
  if (muted) return;
  switch (name) {
    case "step": tone(220 + Math.random() * 40, 0.05, "triangle", 0.015); break;
    case "bump": tone(90, 0.09, "square", 0.03); break;
    case "gem": tone(880, 0.12, "sine", 0.06); tone(1320, 0.16, "sine", 0.05, 0.07); break;
    case "key": [660, 880, 1100].forEach((f, i) => tone(f, 0.16, "triangle", 0.07, i * 0.09)); break;
    case "locked": tone(160, 0.18, "square", 0.04); tone(140, 0.2, "square", 0.04, 0.12); break;
    case "caught": tone(520, 0.35, "sawtooth", 0.05, 0, -380); break;
    case "hint": tone(990, 0.1, "sine", 0.05); break;
    case "start": [440, 587, 880].forEach((f, i) => tone(f, 0.14, "triangle", 0.06, i * 0.08)); break;
    case "win": [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.28, "triangle", 0.08, i * 0.13)); break;
  }
}
