// Procedural Web Audio API synthesizer for SFX and 5 world soundtracks

class AudioManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = null;
    this.currentTheme = null;
    this.step = 0;
  }

  ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(m) {
    this.muted = m;
    if (m) this.stopMusic();
    else if (this.currentTheme) this.playMusic(this.currentTheme);
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  tone(freq, dur, type = 'triangle', vol = 0.08, slideTo = null, delay = 0) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  noise(dur, vol = 0.08, cutoff = 900) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();
  }

  playJump(turbo = false) {
    if (turbo) {
      this.tone(240, 0.16, 'sawtooth', 0.06, 620);
      this.noise(0.12, 0.05, 1600);
    } else {
      this.tone(220, 0.11, 'triangle', 0.07, 460);
    }
  }

  playFlap() {
    this.noise(0.08, 0.06, 700);
    this.tone(180, 0.09, 'sine', 0.05, 290);
  }

  playSword() {
    this.noise(0.1, 0.08, 2200);
    this.tone(520, 0.09, 'sawtooth', 0.05, 180);
  }

  playBionic() {
    this.tone(420, 0.09, 'square', 0.05, 760);
    this.tone(760, 0.08, 'triangle', 0.04, 340, 0.06);
  }

  playFireball() {
    this.noise(0.2, 0.09, 1300);
    this.tone(320, 0.18, 'sawtooth', 0.06, 95);
  }

  playFart() {
    this.tone(155, 0.22, 'sawtooth', 0.08, 62);
    this.tone(110, 0.18, 'square', 0.05, 48, 0.04);
    this.noise(0.18, 0.07, 380);
  }

  playShrink(small) {
    this.tone(small ? 680 : 280, 0.16, 'sine', 0.07, small ? 240 : 720);
  }

  playBreak() {
    this.noise(0.24, 0.13, 620);
    this.tone(140, 0.18, 'square', 0.07, 42);
  }

  playExplosion() {
    this.noise(0.45, 0.18, 480);
    this.tone(120, 0.35, 'sawtooth', 0.1, 28);
  }

  playShield() {
    this.tone(680, 0.07, 'triangle', 0.07, 410);
  }

  playPickup(isGem = false) {
    if (isGem) {
      this.tone(660, 0.09, 'triangle', 0.08);
      this.tone(880, 0.1, 'triangle', 0.08, null, 0.07);
      this.tone(1174, 0.18, 'sine', 0.08, null, 0.14);
    } else {
      this.tone(480, 0.09, 'triangle', 0.07);
      this.tone(720, 0.12, 'triangle', 0.07, null, 0.06);
    }
  }

  playSwitch() {
    this.tone(330, 0.08, 'square', 0.06);
    this.tone(520, 0.12, 'triangle', 0.07, null, 0.06);
  }

  playDoor() {
    this.tone(150, 0.25, 'sawtooth', 0.05, 220);
    this.noise(0.22, 0.06, 520);
  }

  playSpring() {
    this.tone(180, 0.24, 'sine', 0.09, 780);
  }

  playHurt() {
    this.tone(240, 0.18, 'sawtooth', 0.09, 85);
    this.noise(0.14, 0.08, 700);
  }

  playSwitchHero() {
    this.tone(520, 0.06, 'sine', 0.05, 680);
  }

  playVictory() {
    const notes = [523, 659, 784, 1046, 784, 1046];
    const delays = [0, 0.1, 0.2, 0.32, 0.5, 0.62];
    notes.forEach((n, i) => this.tone(n, 0.22, 'triangle', 0.09, null, delays[i]));
  }

  playGameOver() {
    const notes = [392, 349, 311, 261];
    notes.forEach((n, i) => this.tone(n, 0.28, 'sawtooth', 0.06, n * 0.96, i * 0.18));
  }

  playEnemyHit() {
    this.tone(320, 0.1, 'square', 0.06, 120);
  }

  playPortalEnter() {
    this.tone(440, 0.18, 'sine', 0.07, 880);
    this.tone(660, 0.2, 'triangle', 0.05, 1320, 0.07);
  }

  playMusic(theme) {
    this.currentTheme = theme;
    this.stopMusic();
    if (this.muted) return;

    const patterns = {
      transylvania: { tempo: 260, type: 'triangle', bass: [110, 110, 131, 123], lead: [220, 0, 262, 247, 220, 0, 330, 294] },
      pirate: { tempo: 220, type: 'triangle', bass: [147, 110, 131, 110], lead: [294, 330, 349, 392, 440, 392, 349, 330] },
      jungle: { tempo: 235, type: 'sine', bass: [98, 98, 131, 147], lead: [392, 0, 440, 392, 330, 294, 330, 0] },
      wackyland: { tempo: 185, type: 'square', bass: [131, 165, 196, 165], lead: [523, 659, 587, 523, 440, 523, 659, 0] },
      future: { tempo: 195, type: 'sawtooth', bass: [82, 82, 98, 110], lead: [330, 0, 392, 440, 494, 440, 392, 330] },
    };

    const p = patterns[theme] || patterns.transylvania;
    this.step = 0;
    this.musicTimer = setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const b = p.bass[Math.floor(this.step / 2) % p.bass.length];
      const l = p.lead[this.step % p.lead.length];
      if (this.step % 2 === 0 && b) this.tone(b, p.tempo / 1000 * 1.4, 'triangle', 0.028);
      if (l) this.tone(l, p.tempo / 1000 * 0.72, p.type, theme === 'future' ? 0.015 : 0.022);
      this.step++;
    }, p.tempo);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

export const audio = new AudioManager();
