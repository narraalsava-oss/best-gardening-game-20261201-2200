// audio.js — every sound in Moonpetal Acres, synthesised live with WebAudio.
// No audio files, no network: oscillators and filtered noise, nothing else.

export function createAudio() {
  const audio = {
    ctx: null,
    master: null,
    musicTimer: null,
    muted: false,
    started: false,

    ensure() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      this.started = true;
      this.startMusic();
    },

    setMuted(muted) {
      this.muted = muted;
      if (this.master) this.master.gain.value = muted ? 0 : 0.5;
    },

    // A short pitched blip: the building block of all the game's sounds.
    blip(freq, dur, type, vol, when = 0, slideTo = null) {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime + when;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(vol, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    },

    // Filtered noise burst: water, digging, leaves.
    noise(dur, vol, filterFreq, when = 0) {
      if (!this.ctx || this.muted) return;
      const t = this.ctx.currentTime + when;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start(t);
    },

    plant() { this.blip(220, 0.12, 'triangle', 0.25, 0, 140); this.noise(0.08, 0.12, 900); },
    water() { this.noise(0.35, 0.22, 2400); this.blip(520, 0.2, 'sine', 0.08, 0.05, 700); },
    harvest() {
      this.blip(523, 0.12, 'triangle', 0.22);
      this.blip(659, 0.12, 'triangle', 0.22, 0.07);
      this.blip(784, 0.2, 'triangle', 0.24, 0.14);
    },
    coin() { this.blip(988, 0.1, 'square', 0.1); this.blip(1319, 0.22, 'square', 0.1, 0.08); },
    error() { this.blip(160, 0.18, 'sawtooth', 0.12, 0, 110); },
    weed() { this.noise(0.15, 0.18, 700); this.blip(300, 0.1, 'triangle', 0.15, 0.05, 200); },
    compost() { this.noise(0.2, 0.16, 500); },
    dayChime() {
      this.blip(392, 0.3, 'sine', 0.18);
      this.blip(523, 0.3, 'sine', 0.18, 0.18);
      this.blip(659, 0.45, 'sine', 0.18, 0.36);
    },
    // A longer rising fanfare for the morning a new season arrives.
    seasonFanfare() {
      this.blip(262, 0.3, 'triangle', 0.2);
      this.blip(330, 0.3, 'triangle', 0.2, 0.15);
      this.blip(392, 0.3, 'triangle', 0.2, 0.3);
      this.blip(523, 0.5, 'triangle', 0.22, 0.45);
      this.blip(659, 0.6, 'triangle', 0.2, 0.6);
    },
    goal() {
      this.blip(659, 0.12, 'triangle', 0.2);
      this.blip(784, 0.12, 'triangle', 0.2, 0.09);
      this.blip(1047, 0.3, 'triangle', 0.22, 0.18);
    },
    click() { this.blip(700, 0.05, 'sine', 0.1); },

    // A slow generative music bed: a soft pad chord that changes every few
    // bars, with a rare pentatonic pluck. Quiet on purpose.
    startMusic() {
      if (!this.ctx || this.musicTimer) return;
      const padNotes = [262, 330, 392, 494]; // C major 7, gentle
      const pluckScale = [523, 587, 659, 784, 880, 1047];
      let bar = 0;
      const tick = () => {
        if (!this.ctx || this.muted) return;
        const root = bar % 4 === 3 ? 220 : 262;
        for (const n of padNotes) {
          const f = (n * root) / 262;
          this.blip(f, 3.6, 'sine', 0.035);
        }
        if (Math.random() < 0.7) {
          const note = pluckScale[Math.floor(Math.random() * pluckScale.length)];
          this.blip(note, 0.9, 'triangle', 0.05, Math.random() * 1.5);
        }
        bar++;
      };
      tick();
      this.musicTimer = setInterval(tick, 4000);
    },
  };
  return audio;
}
