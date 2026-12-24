/**
 * ANSTAT x SCOOPFUL — Scoop Racer Procedural Arcade Sound Engine
 * Zero external audio assets; respects browser autoplay restrictions by
 * initializing/resuming AudioContext strictly inside user gesture handlers.
 */

export class ScoopRacerSoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.sfxEnabled = true;
    this.musicEnabled = true;
    this.musicTimer = null;
    this.noteStep = 0;
  }

  unlock() {
    if (typeof window === "undefined") return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.65;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxEnabled ? 0.85 : 0;
      this.sfxGain.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.25 : 0;
      this.musicGain.connect(this.masterGain);
    }

    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  setSfxEnabled(enabled) {
    this.sfxEnabled = Boolean(enabled);
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxEnabled ? 0.85 : 0, this.ctx.currentTime, 0.03);
    }
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = Boolean(enabled);
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicEnabled ? 0.25 : 0, this.ctx.currentTime, 0.05);
    }
  }

  startEngine() {
    this.unlock();
    if (!this.ctx || this.engineOsc) return;

    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = "sawtooth";
    osc.frequency.value = 62;
    filter.type = "lowpass";
    filter.frequency.value = 210;
    gain.gain.value = 0.055;

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.start();

    this.engineOsc = osc;
    this.engineGain = gain;
  }

  updateEngineSpeed(progressRatio = 0, paused = false) {
    if (!this.ctx || !this.engineOsc || !this.engineGain) return;
    const freq = paused ? 48 : 62 + Math.max(0, Math.min(1, progressRatio)) * 68;
    const targetGain = paused ? 0.01 : 0.055;
    this.engineOsc.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.08);
    this.engineGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.08);
  }

  stopEngine() {
    if (this.engineOsc) {
      try {
        this.engineOsc.stop();
        this.engineOsc.disconnect();
      } catch {
        // ignore
      }
      this.engineOsc = null;
      this.engineGain = null;
    }
  }

  startMusic() {
    this.unlock();
    if (!this.ctx || this.musicTimer) return;

    // Upbeat major pentatonic arcade progression (C - G - Am - F feel)
    const bassNotes = [130.81, 130.81, 164.81, 196.0, 146.83, 146.83, 174.61, 196.0];
    const leadNotes = [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880.0, 783.99];

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== "running" || !this.musicEnabled) return;
      const now = this.ctx.currentTime;
      const step = this.noteStep % bassNotes.length;
      this.noteStep += 1;

      // Bass pulse
      const bassOsc = this.ctx.createOscillator();
      const bassGain = this.ctx.createGain();
      bassOsc.type = "triangle";
      bassOsc.frequency.setValueAtTime(bassNotes[step], now);
      bassGain.gain.setValueAtTime(0.001, now);
      bassGain.gain.exponentialRampToValueAtTime(0.24, now + 0.015);
      bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      bassOsc.connect(bassGain);
      bassGain.connect(this.musicGain);
      bassOsc.start(now);
      bassOsc.stop(now + 0.2);

      // Lead shimmer every 2nd step
      if (step % 2 === 0) {
        const leadOsc = this.ctx.createOscillator();
        const leadGain = this.ctx.createGain();
        leadOsc.type = "sine";
        leadOsc.frequency.setValueAtTime(leadNotes[step], now);
        leadGain.gain.setValueAtTime(0.001, now);
        leadGain.gain.exponentialRampToValueAtTime(0.14, now + 0.015);
        leadGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        leadOsc.connect(leadGain);
        leadGain.connect(this.musicGain);
        leadOsc.start(now);
        leadOsc.stop(now + 0.25);
      }
    }, 210);
  }

  stopMusic() {
    if (this.musicTimer) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  playTone(freq, duration = 0.14, type = "sine", vol = 0.3, delay = 0) {
    if (!this.ctx || !this.sfxEnabled) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playCountdownBeep(finalGo = false) {
    this.unlock();
    if (finalGo) {
      this.playTone(880, 0.22, "triangle", 0.38, 0);
      this.playTone(1174.66, 0.26, "sine", 0.35, 0.08);
    } else {
      this.playTone(440, 0.14, "triangle", 0.28, 0);
    }
  }

  playLaneSwitch() {
    if (!this.ctx || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.06);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playCollect(category = "ordinary", streak = 1) {
    const pitchBoost = Math.min(streak, 12) * 18;
    if (category === "golden") {
      this.playTone(659.25, 0.14, "triangle", 0.35, 0);
      this.playTone(880, 0.16, "triangle", 0.35, 0.06);
      this.playTone(1174.66, 0.24, "sine", 0.38, 0.12);
    } else if (category === "special") {
      this.playTone(587.33 + pitchBoost, 0.12, "triangle", 0.32, 0);
      this.playTone(880 + pitchBoost, 0.18, "sine", 0.32, 0.06);
    } else {
      this.playTone(523.25 + pitchBoost, 0.11, "sine", 0.25, 0);
      this.playTone(659.25 + pitchBoost, 0.13, "sine", 0.22, 0.045);
    }
  }

  playCollision() {
    if (!this.ctx || !this.sfxEnabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.28);
    gain.gain.setValueAtTime(0.42, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.31);
  }

  playVictory(isHighScore = false) {
    const notes = isHighScore
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
      : [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.22, "triangle", 0.34, idx * 0.085);
    });
  }

  playGameOver() {
    [392, 349.23, 311.13, 261.63].forEach((n, idx) => {
      this.playTone(n, 0.22, "sawtooth", 0.22, idx * 0.11);
    });
  }

  dispose() {
    this.stopMusic();
    this.stopEngine();
    if (this.ctx && this.ctx.state !== "closed") {
      this.ctx.close().catch(() => {});
    }
    this.ctx = null;
  }
}
