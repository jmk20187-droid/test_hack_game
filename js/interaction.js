// =========================================================
// E 키 상호작용 — 바라보는 방향 + 거리로 가장 알맞은 대상을 고른다
//  item = {
//    id, pos: Vector3, range?,
//    enabled(): boolean,          // 지금 상호작용 가능한가
//    prompt(): string,            // 화면에 띄울 안내 문구
//    locked?(): boolean,          // 빨간 안내(잠김) 표시 여부
//    onPress?(),                  // E 를 눌렀을 때
//    hold?: 초, holdLabel?, onComplete?()  // E 를 길게 눌러야 하는 경우
//  }
// =========================================================
import * as THREE from 'three';
import { CONFIG, DEG } from './config.js';

const _dir = new THREE.Vector3();

export class InteractionSystem {
  constructor() {
    this.items = [];
    this.current = null;
    this.holdTime = 0;
  }

  add(item) {
    if (item.range === undefined) item.range = CONFIG.interact.range;
    this.items.push(item);
    return item;
  }

  reset() {
    this.current = null;
    this.holdTime = 0;
  }

  find(eye, forward) {
    const cosMax = Math.cos(CONFIG.interact.maxAngleDeg * DEG);
    let best = null;
    let bestScore = Infinity;
    for (const it of this.items) {
      if (it.enabled && !it.enabled()) continue;
      _dir.subVectors(it.pos, eye);
      const d = _dir.length();
      if (d > it.range) continue;
      const c = d > 0.001 ? _dir.dot(forward) / d : 1;
      if (c < cosMax) continue;
      const score = d * (2.2 - c * 1.2);
      if (score < bestScore) {
        bestScore = score;
        best = it;
      }
    }
    return best;
  }

  /** @returns {{item, progress}|null} */
  update(dt, eye, forward, input) {
    const target = this.find(eye, forward);
    if (target !== this.current) {
      this.current = target;
      this.holdTime = 0;
    }
    if (!target) return null;

    if (target.hold) {
      if (input.isDown('KeyE')) {
        this.holdTime += dt;
        if (this.holdTime >= target.hold) {
          this.holdTime = 0;
          target.onComplete && target.onComplete();
        }
      } else {
        this.holdTime = 0;
      }
      if (input.wasPressed('KeyE') && target.onPress) target.onPress();
    } else if (input.wasPressed('KeyE')) {
      target.onPress && target.onPress();
    }
    return { item: target, progress: target.hold ? this.holdTime / target.hold : 0 };
  }
}
