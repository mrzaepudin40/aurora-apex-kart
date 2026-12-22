// Procedural WebAudio: engine hum, drift screech, item jingles, countdown, fanfare, music loop.
export class KartAudio {
  constructor() { this.ctx = null; this.muted = false; this.musicTimer = null; this.step = 0; }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = 0.5; this.master.connect(this.ctx.destination);
    // Engine: two detuned saws through a lowpass, pitch follows speed.
    this.engineOsc = this.ctx.createOscillator(); this.engineOsc.type = 'sawtooth';
    this.engineOsc2 = this.ctx.createOscillator(); this.engineOsc2.type = 'square';
    this.engineFilter = this.ctx.createBiquadFilter(); this.engineFilter.type = 'lowpass'; this.engineFilter.frequency.value = 700;
    this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter); this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.engineOsc.start(); this.engineOsc2.start();
  }
  setEngine(speedRatio, drifting, racing) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, base = 55 + speedRatio * 165 + (drifting ? 18 : 0);
    this.engineOsc.frequency.setTargetAtTime(base, t, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(base * 1.5 + 3, t, 0.05);
    this.engineFilter.frequency.setTargetAtTime(500 + speedRatio * 1600, t, 0.08);
    this.engineGain.gain.setTargetAtTime(racing && !this.muted ? 0.045 + speedRatio * 0.05 : 0, t, 0.1);
  }
  tone(freq, dur = 0.15, type = 'sine', vol = 0.18, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(this.master); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  noise(dur = 0.3, vol = 0.15, freq = 1200) {
    if (!this.ctx || this.muted) return;
    const n = Math.floor(this.ctx.sampleRate * dur), buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(this.master); src.start();
  }
  countBeep(final) { this.tone(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.14); }
  pickup() { [660, 880, 1320].forEach((f, i) => this.tone(f, 0.12, 'triangle', 0.16, null, i * 0.06)); }
  boost() { this.noise(0.5, 0.2, 900); this.tone(220, 0.45, 'sawtooth', 0.1, 880); }
  hit() { this.noise(0.25, 0.25, 500); this.tone(160, 0.3, 'square', 0.16, 60); }
  shieldUp() { this.tone(520, 0.3, 'sine', 0.15, 1040); }
  bolt() { this.noise(0.4, 0.28, 2400); this.tone(1200, 0.35, 'sawtooth', 0.12, 200); }
  lap(finalLap) { [523, 659, 784].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.16, null, i * 0.09)); if (finalLap) this.tone(1046, 0.35, 'triangle', 0.18, null, 0.3); }
  fanfare() { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.18, null, i * 0.14)); }
  click() { this.tone(740, 0.06, 'triangle', 0.1); }
  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    const bass = [110, 110, 131, 98, 110, 110, 165, 147];
    const lead = [440, 0, 523, 659, 0, 587, 523, 440, 392, 0, 440, 523, 659, 0, 784, 659];
    this.musicTimer = setInterval(() => {
      if (this.muted) return;
      const s = this.step++;
      if (s % 2 === 0) this.tone(bass[(s / 2) % bass.length], 0.22, 'triangle', 0.07);
      const n = lead[s % lead.length]; if (n) this.tone(n, 0.16, 'square', 0.028);
    }, 190);
  }
  stopMusic() { if (this.musicTimer) { clearInterval(this.musicTimer); this.musicTimer = null; } }
  toggleMute() { this.muted = !this.muted; if (this.master) this.master.gain.value = this.muted ? 0 : 0.5; return this.muted; }
}
