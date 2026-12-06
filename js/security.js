// =========================================================
// 보안 카메라 — 좌우로 회전하며 원뿔 모양 시야 안의 플레이어를 감지
//  감지 조건: 거리 ≤ range, 시야각 안, 사이에 벽/장애물이 없을 것
// =========================================================
import * as THREE from 'three';
import { CONFIG, DEG } from './config.js';

const IDLE = new THREE.Color(0x66d9ff);
const ALERT = new THREE.Color(0xff2840);
const LOCKDOWN = new THREE.Color(0xff8a3d);
const _to = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _start = new THREE.Vector3();

let bodyMat = null;
let armMat = null;

export class SecurityCamera {
  constructor(def, scene) {
    const C = CONFIG.camera;
    this.def = def;
    this.position = new THREE.Vector3(def.x, def.y, def.z);
    this.baseYaw = def.yaw * DEG;
    this.sweep = (def.sweep || 0) * DEG;
    this.speed = def.speed || 0.5;
    this.phase = def.phase || 0;
    this.range = (def.range || C.range) * (C.rangeScale || 1);
    this.halfAngle = (def.fov || C.halfAngleDeg) * DEG;
    this.cosHalf = Math.cos(this.halfAngle);
    this.pitch = (def.pitch || C.pitchDeg) * DEG;
    this.t = 0;
    this.alert = 0; // 0~1 시각 효과용

    if (!bodyMat) {
      bodyMat = new THREE.MeshStandardMaterial({ color: 0xd9dee5, roughness: 0.4, metalness: 0.3 });
      armMat = new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.5, metalness: 0.6 });
    }

    // 벽 고정 브래킷
    const mount = new THREE.Group();
    mount.position.copy(this.position);
    mount.rotation.y = this.baseYaw;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.4), armMat);
    arm.position.set(0, 0.12, 0.2);
    mount.add(arm);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.04), armMat);
    plate.position.set(0, 0.1, 0.4);
    mount.add(plate);
    scene.add(mount);

    // 회전하는 카메라 본체
    this.pivot = new THREE.Object3D();
    this.pivot.position.copy(this.position);
    this.pivot.rotation.order = 'YXZ';
    scene.add(this.pivot);

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.48), bodyMat);
    body.position.z = 0.02;
    this.pivot.add(body);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 16), armMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.z = -0.24;
    this.pivot.add(lens);
    this.ledMat = new THREE.MeshBasicMaterial({ color: 0xff2840, toneMapped: false });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), this.ledMat);
    led.position.set(0.07, 0.07, -0.25);
    this.pivot.add(led);

    // 시야 원뿔 (꼭짓점 = 카메라, -Z 방향으로 펼쳐짐)
    const radius = this.range * Math.tan(this.halfAngle);
    const cone = new THREE.ConeGeometry(radius, this.range, 28, 1, true);
    cone.translate(0, -this.range / 2, 0);
    cone.rotateX(Math.PI / 2);
    this.coneMat = new THREE.MeshBasicMaterial({
      color: IDLE.clone(),
      transparent: true,
      opacity: 0.09,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    this.cone = new THREE.Mesh(cone, this.coneMat);
    this.pivot.add(this.cone);

    this.update(0, 1);
  }

  reset() {
    this.t = 0;
    this.alert = 0;
    this.update(0, 1);
  }

  update(dt, speedMul, lockdown = false) {
    this.t += dt * speedMul;
    const yaw = this.baseYaw + this.sweep * Math.sin(this.t * this.speed + this.phase);
    this.pivot.rotation.set(-this.pitch, yaw, 0);
    this.pivot.updateMatrixWorld();

    // 시각 효과
    const base = lockdown ? LOCKDOWN : IDLE;
    this.coneMat.color.copy(base).lerp(ALERT, this.alert);
    this.coneMat.opacity = 0.08 + this.alert * 0.14;
    const blink = (Math.sin(performance.now() * 0.008 + this.phase) > 0.2) || this.alert > 0.5;
    this.ledMat.color.setHex(blink ? 0xff2840 : 0x330608);
  }

  forward(out) {
    return out.set(0, 0, -1).applyQuaternion(this.pivot.quaternion);
  }

  /** 점이 보이면 거리, 아니면 -1 */
  canSee(point, collision) {
    _to.subVectors(point, this.position);
    const d = _to.length();
    if (d > this.range || d < 0.01) return -1;
    this.forward(_fwd);
    if (_fwd.dot(_to) / d < this.cosHalf) return -1;
    _start.copy(this.position).addScaledVector(_fwd, 0.3);
    if (collision.segmentBlocked(_start, point)) return -1;
    return d;
  }
}

export class SecuritySystem {
  constructor(scene, collision, defs) {
    this.collision = collision;
    this.cameras = defs.map((d) => new SecurityCamera(d, scene));
    this.lockdown = false;
    this.wasSeen = false;
  }

  reset() {
    this.lockdown = false;
    this.wasSeen = false;
    for (const c of this.cameras) c.reset();
  }

  setLockdown(v) {
    this.lockdown = v;
  }

  /**
   * 플레이어 머리 위치를 기준으로 감지 판정
   * @returns {{seen:boolean, distance:number, camera:SecurityCamera|null, newlySeen:boolean}}
   */
  update(dt, head) {
    const mul = this.lockdown ? CONFIG.camera.lockdownSpeedMul : 1;
    let best = null;
    let bestD = Infinity;
    for (const cam of this.cameras) {
      cam.update(dt, mul, this.lockdown);
      const d = head ? cam.canSee(head, this.collision) : -1;
      const target = d >= 0 ? 1 : 0;
      cam.alert += (target - cam.alert) * Math.min(1, dt * 10);
      if (d >= 0 && d < bestD) {
        bestD = d;
        best = cam;
      }
    }
    const seen = !!best;
    const newlySeen = seen && !this.wasSeen;
    this.wasSeen = seen;
    return { seen, distance: bestD, camera: best, newlySeen };
  }
}
