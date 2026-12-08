// Âm thanh tổng hợp bằng WebAudio (tạm, chờ G7 làm nhạc/hiệu ứng thật).
let ac: AudioContext | null = null;
let enabled = true;
export const setSoundOn = (on: boolean) => { enabled = on; };
export function unlockAudio(): void {
  if (!ac) ac = new AudioContext();
  if (ac.state === 'suspended') void ac.resume();
}
function tone(freq: number, dur: number, type: OscillatorType, vol = 0.12, slide = 0, delay = 0): void {
  if (!ac || !enabled) return;
  const t = ac.currentTime + delay;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.linearRampToValueAtTime(freq + slide, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}
function noise(dur: number, vol = 0.15, hp = 800): void {
  if (!ac || !enabled) return;
  const len = Math.floor(ac.sampleRate * dur);
  const b = ac.createBuffer(1, len, ac.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter();
  f.type = 'highpass'; f.frequency.value = hp;
  s.buffer = b; g.gain.value = vol;
  s.connect(f).connect(g).connect(ac.destination);
  s.start();
}
export const sfx = {
  place: () => { tone(520, 0.06, 'square', 0.08); tone(780, 0.05, 'square', 0.06, 0, 0.04); },
  replace: () => { noise(0.18, 0.18, 1500); tone(200, 0.12, 'sawtooth', 0.06, -80); },
  reject: () => tone(110, 0.15, 'square', 0.08),
  flow: () => { tone(300, 0.4, 'triangle', 0.1, 300); noise(0.4, 0.05, 3000); },
  filled: (n: number) => tone(440 + n * 40, 0.08, 'triangle', 0.08),
  leak: () => { noise(0.8, 0.2, 400); tone(300, 0.5, 'sawtooth', 0.06, -220); },
  click: () => tone(880, 0.04, 'square', 0.05),
  clear: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.15, 'square', 0.07, 0, i * 0.09)),
};
