// =========================================================
// 효과음 — WebAudio 로 즉석 합성 (외부 파일 없음)
//  나중에 실제 사운드 파일을 넣으려면 play() 안에서
//  new Audio('assets/sfx/xxx.mp3').play() 로 바꾸면 됩니다.
// =========================================================
export class AudioFX {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.volume = 0.6;
    this.beepTimer = 0;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.ctx.destination);
    this._ambient();
  }

  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.value = v;
  }

  _ambient() {
    // 낮은 전자음 험(hum)
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.value = 0.035;
    g.connect(this.master);
    [55, 82.5].forEach((f) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = f;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 180;
      o.connect(lp).connect(g);
      o.start();
    });
  }

  tone(freq, dur, { type = 'sine', vol = 0.2, to = null, delay = 0 } = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  noise(dur, { vol = 0.15, freq = 1200, delay = 0 } = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
  }

  play(name) {
    switch (name) {
      case 'click': this.tone(880, 0.06, { type: 'square', vol: 0.06 }); break;
      case 'key': this.tone(1200, 0.04, { type: 'square', vol: 0.05 }); break;
      case 'step': this.noise(0.07, { vol: 0.06, freq: 600 }); break;
      case 'stepRun': this.noise(0.08, { vol: 0.11, freq: 700 }); break;
      case 'stepSneak': this.noise(0.05, { vol: 0.025, freq: 500 }); break;
      case 'jump': this.noise(0.08, { vol: 0.06, freq: 900 }); break;
      case 'land': this.noise(0.12, { vol: 0.14, freq: 400 }); break;
      case 'door': this.noise(0.6, { vol: 0.12, freq: 300 }); this.tone(220, 0.5, { type: 'sine', vol: 0.06, to: 330 }); break;
      case 'denied': this.tone(180, 0.18, { type: 'square', vol: 0.08 }); this.tone(140, 0.25, { type: 'square', vol: 0.08, delay: 0.18 }); break;
      case 'pickup': this.tone(660, 0.08, { vol: 0.12 }); this.tone(990, 0.12, { vol: 0.12, delay: 0.08 }); break;
      case 'hackOk': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.15, { type: 'triangle', vol: 0.12, delay: i * 0.08 })); break;
      case 'hackBad': this.tone(300, 0.15, { type: 'sawtooth', vol: 0.08, to: 200 }); break;
      case 'detect': this.tone(1400, 0.12, { type: 'square', vol: 0.08 }); this.tone(1400, 0.12, { type: 'square', vol: 0.08, delay: 0.16 }); break;
      case 'beep': this.tone(1000, 0.07, { type: 'square', vol: 0.05 }); break;
      case 'lockdown':
        for (let i = 0; i < 3; i++) this.tone(600, 0.45, { type: 'sawtooth', vol: 0.1, to: 900, delay: i * 0.5 });
        break;
      case 'success': [392, 523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.3, { type: 'triangle', vol: 0.14, delay: i * 0.12 })); break;
      case 'fail': [400, 300, 200, 120].forEach((f, i) => this.tone(f, 0.35, { type: 'sawtooth', vol: 0.12, delay: i * 0.2 })); break;
      default: break;
    }
  }

  /** 감지 중일 때 경보 수치에 따라 빨라지는 비프음 */
  updateDetection(dt, seen, ratio) {
    if (!seen) {
      this.beepTimer = 0;
      return;
    }
    this.beepTimer -= dt;
    if (this.beepTimer <= 0) {
      this.play('beep');
      this.beepTimer = 0.55 - ratio * 0.4;
    }
  }
}
