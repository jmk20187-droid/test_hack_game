// =========================================================
// 경보 수치 — 카메라에 감지되면 증가, 일정 시간 감지되지 않으면 서서히 감소
//  100 에 도달하면 임무 실패
// =========================================================
import { CONFIG } from './config.js';

export class Alarm {
  constructor() {
    this.reset();
  }

  reset(value = 0) {
    this.value = value;
    this.peak = value;
    this.sinceRaise = 99;
  }

  get max() { return CONFIG.alarm.max; }
  get full() { return this.value >= CONFIG.alarm.max; }
  get ratio() { return this.value / CONFIG.alarm.max; }

  /** 초당 rate 만큼 증가 */
  raise(rate, dt) {
    this.add(rate * dt);
  }

  add(amount) {
    this.value = Math.min(CONFIG.alarm.max, this.value + amount);
    this.peak = Math.max(this.peak, this.value);
    this.sinceRaise = 0;
  }

  /** 감지 여부에 따른 감소 처리 */
  update(dt) {
    this.sinceRaise += dt;
    if (this.sinceRaise > CONFIG.alarm.decayDelay && this.value > 0) {
      this.value = Math.max(0, this.value - CONFIG.alarm.decayRate * dt);
    }
  }
}
