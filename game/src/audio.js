// All sound is synthesised; the context starts from the click that begins a duel.
export class Sfx {
  constructor() { this.ctx = null; }
  start() {
    if (this.ctx) { this.ctx.resume && this.ctx.resume(); return; }
    try {
      const C = window.AudioContext || window.webkitAudioContext; this.ctx = new C(); const c = this.ctx;
      this.out = c.createGain(); this.out.gain.value = 0.8; this.out.connect(c.destination);
      const n = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noise = n;
      // room tone: low drone plus a faint lamp buzz
      const g = c.createGain(); g.gain.value = 0.035; g.connect(this.out);
      for (const [f, t, v] of [[55, 'sine', 1], [110.4, 'sine', 0.35], [120, 'sawtooth', 0.05]]) { const o = c.createOscillator(); o.type = t; o.frequency.value = f; const og = c.createGain(); og.gain.value = v; o.connect(og); og.connect(g); o.start(); }
    } catch (e) { this.ctx = null; }
  }
  tone(f, dur, type = 'sine', vol = 0.2, slide = 0) {
    const c = this.ctx; if (!c) return; const t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f + slide), t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + dur + 0.02);
  }
  burst(dur, f0, f1, vol = 0.3, q = 1, type = 'lowpass') {
    const c = this.ctx; if (!c) return; const t = c.currentTime, s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.Q.value = q;
    fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur); const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(this.out); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  beep(last) { this.tone(last ? 1320 : 880, last ? 0.5 : 0.14, 'square', 0.09); }
  key() { this.burst(0.03, 5200, 2400, 0.12, 2, 'bandpass'); this.tone(1900, 0.025, 'square', 0.03); }
  bad() { this.tone(140, 0.22, 'sawtooth', 0.14, -60); }
  seat() { this.burst(0.07, 3200, 500, 0.4, 1); this.tone(190, 0.08, 'triangle', 0.22, -90); }
  rack() { this.burst(0.06, 4200, 900, 0.45, 2); setTimeout(() => { this.burst(0.08, 3000, 600, 0.5, 2); this.tone(150, 0.07, 'triangle', 0.2, -60); }, 110); }
  shot() { this.burst(0.5, 6000, 180, 1.0, 0.7); this.tone(110, 0.3, 'sine', 0.8, -70); this.burst(1.3, 900, 120, 0.22, 0.5); }
  ping() { this.tone(2300, 0.25, 'triangle', 0.12, -900); this.burst(0.2, 7000, 2500, 0.15, 3, 'bandpass'); }
  end(win) { const n = win ? [392, 523, 784] : [330, 262, 196]; n.forEach((f, i) => setTimeout(() => this.tone(f, 0.5, 'triangle', 0.14), i * 150)); }
}
