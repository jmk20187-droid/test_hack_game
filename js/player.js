// =========================================================
// 1인칭 플레이어 — 이동(WASD), 달리기(Shift), 앉기(Ctrl/C), 마우스 시점
// =========================================================
import * as THREE from 'three';
import { CONFIG, DEG } from './config.js';

export class Player {
  constructor(camera, collision, input) {
    this.camera = camera;
    this.collision = collision;
    this.input = input;
    this.position = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.crouching = false;
    this.sprinting = false;
    this.moving = false;
    this.eyeHeight = CONFIG.player.eyeStand;
    this.bobPhase = 0;
    this.bobOffset = 0;
    this.stepDistance = 0;
    this.sensitivity = 1;
    this.vy = 0;            // 수직 속도 (점프/낙하)
    this.grounded = true;
    this.isIndoor = () => true; // 천장 높이 제한 판단용 (game.js 에서 지정)
    this.onStep = null; // 발소리 콜백
    this.onJump = null;
    this.onLand = null;
    camera.rotation.order = 'YXZ';
  }

  spawn(x, z, yawDeg = 0) {
    this.position.set(x, 0, z);
    this.velocity.set(0, 0, 0);
    this.vy = 0;
    this.grounded = true;
    this.yaw = yawDeg * DEG;
    this.pitch = 0;
    this.crouching = false;
    this.sprinting = false;
    this.eyeHeight = CONFIG.player.eyeStand;
    this.bobOffset = 0;
    this.applyCamera();
  }

  update(dt) {
    const P = CONFIG.player;
    const input = this.input;

    // 시점
    const { dx, dy } = input.consumeMouse();
    const s = P.mouseSensitivity * this.sensitivity;
    this.yaw -= dx * s;
    this.pitch -= dy * s;
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch));

    // 앉기 (토글) — Ctrl 을 누른 채 W 를 누르면 브라우저 탭이 닫힐 수 있어 토글 방식 사용
    if (input.wasPressed('ControlLeft') || input.wasPressed('ControlRight') || input.wasPressed('KeyC')) {
      this.crouching = !this.crouching;
    }

    // 이동 방향
    const f = (input.isDown('KeyW') || input.isDown('ArrowUp') ? 1 : 0) - (input.isDown('KeyS') || input.isDown('ArrowDown') ? 1 : 0);
    const r = (input.isDown('KeyD') || input.isDown('ArrowRight') ? 1 : 0) - (input.isDown('KeyA') || input.isDown('ArrowLeft') ? 1 : 0);
    let mx = 0;
    let mz = 0;
    if (f || r) {
      const sin = Math.sin(this.yaw);
      const cos = Math.cos(this.yaw);
      mx = r * cos - f * sin;
      mz = -r * sin - f * cos;
      const len = Math.hypot(mx, mz);
      mx /= len;
      mz /= len;
    }

    const wantSprint = (input.isDown('ShiftLeft') || input.isDown('ShiftRight')) && f > 0;
    if (wantSprint && this.crouching) this.crouching = false;
    this.sprinting = wantSprint;

    const speed = this.crouching ? P.crouchSpeed : this.sprinting ? P.sprintSpeed : P.walkSpeed;
    const k = 1 - Math.exp(-P.accel * dt);
    this.velocity.x += (mx * speed - this.velocity.x) * k;
    this.velocity.z += (mz * speed - this.velocity.z) * k;

    // 점프 (Space) — 바닥이나 상자 위에 서 있을 때만
    if (input.wasPressed('Space') && this.grounded) {
      this.vy = Math.sqrt(2 * P.gravity * P.jumpHeight);
      this.grounded = false;
      this.crouching = false;
      if (this.onJump) this.onJump();
    }

    const bx = this.position.x;
    const bz = this.position.z;
    this.collision.moveCircle(this.position, this.velocity.x * dt, this.velocity.z * dt, P.radius, this.eyeHeight + 0.15, P.stepHeight);
    const moved = Math.hypot(this.position.x - bx, this.position.z - bz);
    this.moving = dt > 0 && moved / dt > 0.4;

    // 눈높이 (앉기 전환 부드럽게)
    const targetEye = this.crouching ? P.eyeCrouch : P.eyeStand;
    this.eyeHeight += (targetEye - this.eyeHeight) * (1 - Math.exp(-10 * dt));

    // 중력 / 착지 / 계단처럼 낮은 턱 오르기
    const ground = this.collision.groundHeight(this.position.x, this.position.z, P.radius, this.position.y, P.stepHeight);
    if (!this.grounded || this.position.y > ground + 0.001) {
      this.vy -= P.gravity * dt;
      this.position.y += this.vy * dt;
    }
    if (this.isIndoor(this.position.x, this.position.z)) {
      const maxFeet = P.ceilingClear - this.eyeHeight;
      if (this.position.y > maxFeet) {
        this.position.y = maxFeet;
        if (this.vy > 0) this.vy = 0;
      }
    }
    if (this.position.y <= ground) {
      const wasAir = !this.grounded;
      const impact = -this.vy;
      this.position.y = ground;
      this.vy = 0;
      this.grounded = true;
      if (wasAir && impact > 2 && this.onLand) this.onLand(impact);
    } else {
      this.grounded = false;
    }

    // 걸음 흔들림 + 발소리
    const stepLen = this.sprinting ? 0.95 : this.crouching ? 0.6 : 0.75;
    if (this.moving && this.grounded) {
      this.bobPhase += (moved / stepLen) * Math.PI;
      const amp = this.sprinting ? 0.055 : this.crouching ? 0.018 : 0.032;
      this.bobOffset = -Math.abs(Math.sin(this.bobPhase)) * amp;
      this.stepDistance += moved;
      if (this.stepDistance >= stepLen) {
        this.stepDistance -= stepLen;
        if (this.onStep) this.onStep(this.sprinting ? 'run' : this.crouching ? 'sneak' : 'walk');
      }
    } else {
      this.bobOffset *= 1 - Math.min(1, dt * 8);
    }

    this.applyCamera();
  }

  applyCamera() {
    this.camera.position.set(this.position.x, this.position.y + this.eyeHeight + this.bobOffset, this.position.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }

  /** 카메라가 감지할 때 사용하는 머리 위치 */
  getHead(out) {
    return out.set(this.position.x, this.position.y + this.eyeHeight - 0.08, this.position.z);
  }

  getEye(out) {
    return out.copy(this.camera.position);
  }

  getForward(out) {
    return this.camera.getWorldDirection(out);
  }
}
