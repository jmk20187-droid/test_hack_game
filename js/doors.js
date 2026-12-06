// =========================================================
// 문 — 잠금/열림 상태, 슬라이딩 애니메이션, 충돌 박스
//  kind: 'gate'  = 로비 유리 보안 게이트(양쪽으로 열림)
//        'slide' = 일반 슬라이딩 도어(벽 속으로 들어감)
// =========================================================
import * as THREE from 'three';
import { CONFIG } from './config.js';

const COLORS = { locked: 0xff2840, closed: 0xffc23f, open: 0x39ff88 };
let doorMat = null;

export class Door {
  constructor(def, world) {
    const { scene, collision, mats } = world;
    const T = CONFIG.world.wallThickness;
    const H = CONFIG.world.doorHeight;
    const w = def.width;

    this.def = def;
    this.id = def.id;
    this.kind = def.kind;
    this.defaultLocked = !!def.locked;
    this.locked = this.defaultLocked;
    this.isOpen = false;
    this.progress = 0;
    this.width = w;

    if (!doorMat) doorMat = new THREE.MeshStandardMaterial({ color: 0x2b3442, roughness: 0.35, metalness: 0.7 });

    const g = new THREE.Group();
    g.position.set(def.x, 0, def.z);
    if (def.axis === 'z') g.rotation.y = Math.PI / 2;
    scene.add(g);
    this.group = g;

    // 문틀
    const post = new THREE.BoxGeometry(0.14, H, T + 0.06);
    [-1, 1].forEach((s) => {
      const m = new THREE.Mesh(post, mats.darkMetal);
      m.position.set(s * (w / 2 + 0.07), H / 2, 0);
      g.add(m);
    });
    const header = new THREE.Mesh(new THREE.BoxGeometry(w + 0.28, 0.14, T + 0.06), mats.darkMetal);
    header.position.set(0, H + 0.07, 0);
    g.add(header);

    // 상태 표시등 (양쪽 면)
    this.lightMat = new THREE.MeshBasicMaterial({ color: COLORS.locked, toneMapped: false });
    [-1, 1].forEach((s) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.02), this.lightMat);
      m.position.set(0, H + 0.28, s * (T / 2 + 0.035));
      g.add(m);
    });

    // 문짝
    this.panels = [];
    if (this.kind === 'gate') {
      const pw = w / 2 - 0.02;
      [-1, 1].forEach((s) => {
        const p = new THREE.Group();
        const glass = new THREE.Mesh(new THREE.BoxGeometry(pw, H - 0.05, 0.06), mats.glass);
        glass.position.y = (H - 0.05) / 2;
        p.add(glass);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.06, 0.08), mats.neonCyan);
        bar.position.y = 1.1;
        p.add(bar);
        p.userData.base = s * (w / 4);
        p.userData.dir = s;
        p.userData.travel = w / 2;
        p.position.x = p.userData.base;
        g.add(p);
        this.panels.push(p);
      });
    } else {
      const p = new THREE.Group();
      const slab = new THREE.Mesh(new THREE.BoxGeometry(w, H - 0.02, 0.12), doorMat);
      slab.position.y = (H - 0.02) / 2;
      p.add(slab);
      [-1, 1].forEach((s) => {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.05, H * 0.7, 0.01), mats.neonCyan);
        stripe.position.set(-w / 2 + 0.25, H * 0.45, s * 0.065);
        p.add(stripe);
      });
      p.userData.base = 0;
      p.userData.dir = 1;
      p.userData.travel = w - 0.1;
      g.add(p);
      this.panels.push(p);
    }

    // 충돌/시야 차단 박스
    const opts = { blocksSight: this.kind !== 'gate', tag: 'door' };
    if (def.axis === 'x') this.collider = collision.addBox(def.x - w / 2, 0, def.z - T / 2, def.x + w / 2, H, def.z + T / 2, opts);
    else this.collider = collision.addBox(def.x - T / 2, 0, def.z - w / 2, def.x + T / 2, H, def.z + w / 2, opts);

    this._refreshLight();
  }

  get position() {
    return new THREE.Vector3(this.def.x, 1.3, this.def.z);
  }

  setLocked(v) {
    this.locked = v;
    this._refreshLight();
  }

  /** 문 열기. 잠겨 있으면 false */
  open() {
    if (this.locked || this.isOpen) return false;
    this.isOpen = true;
    this.collider.enabled = false;
    this._refreshLight();
    return true;
  }

  /** 즉시 열린 상태로 (체크포인트 복원용) */
  forceOpen() {
    this.locked = false;
    this.isOpen = true;
    this.progress = 1;
    this.collider.enabled = false;
    this._applyPanels();
    this._refreshLight();
  }

  reset() {
    this.locked = this.defaultLocked;
    this.isOpen = false;
    this.progress = 0;
    this.collider.enabled = true;
    this._applyPanels();
    this._refreshLight();
  }

  update(dt) {
    const target = this.isOpen ? 1 : 0;
    if (this.progress !== target) {
      const step = dt * 1.8;
      this.progress = target > this.progress ? Math.min(target, this.progress + step) : Math.max(target, this.progress - step);
      this._applyPanels();
    }
  }

  _applyPanels() {
    const e = this.progress * this.progress * (3 - 2 * this.progress); // smoothstep
    for (const p of this.panels) p.position.x = p.userData.base + p.userData.dir * p.userData.travel * e;
  }

  _refreshLight() {
    this.lightMat.color.setHex(this.isOpen ? COLORS.open : this.locked ? COLORS.locked : COLORS.closed);
  }
}
