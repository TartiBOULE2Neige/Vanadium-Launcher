export class AudioManager {
  constructor() {
    this.ctx = null;
    this.volume = 0.7;
  }

  ensureContext() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
  }

  setVolume(v) { this.volume = v; }

  beep(frequency = 440, duration = 0.15, type = 'sine') {
    this.ensureContext();
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    gain.gain.value = this.volume * 0.4;
    osc.connect(gain).connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }

  swoosh() { this.beep(120, 0.35, 'sawtooth'); }
  alert() { this.beep(620, 0.4, 'triangle'); }
  thump() { this.beep(90, 0.5, 'square'); }
}
