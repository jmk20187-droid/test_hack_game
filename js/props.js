// =========================================================
// 소품(가구/장비) 모델 — 기본 도형(박스/원기둥)만으로 구성
//  각 빌더는 바닥 중심이 (0,0,0), 앞면이 +z 인 Group 을 반환합니다.
//  나중에 GLB 모델로 교체하려면 이 파일의 해당 빌더만 바꾸면 됩니다.
// =========================================================
import * as THREE from 'three';
import { scaleBoxUV, textTexture } from './textures.js';

const FACE_ROT = { S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 };

function box(parent, w, h, d, mat, x = 0, y = 0, z = 0, uvTile = 0) {
  const geo = new THREE.BoxGeometry(w, h, d);
  if (uvTile) scaleBoxUV(geo, w, h, d, uvTile);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function cyl(parent, rTop, rBot, h, mat, x = 0, y = 0, z = 0, seg = 16) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function screenMaterial(lines, opts) {
  const tex = textTexture(lines, opts);
  return new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
}

const BUILDERS = {
  reception(g, w, d, h, M) {
    box(g, w, h, d, M.deskTop, 0, h / 2, 0);
    box(g, w + 0.1, 0.06, d + 0.1, M.plastic, 0, h + 0.03, 0);
    box(g, w * 0.96, 0.04, 0.02, M.neonCyan, 0, h * 0.55, d / 2 + 0.01);
    const mon = screenMaterial(['NEXUS', 'VISITOR SYS', 'NIGHT MODE'], { w: 256, h: 160, font: 'bold 26px Consolas', fg: '#00e5ff' });
    box(g, 0.62, 0.4, 0.04, M.darkMetal, w * 0.25, h + 0.32, -d * 0.15);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.34), mon);
    s.position.set(w * 0.25, h + 0.32, -d * 0.15 + 0.022);
    g.add(s);
  },

  pillar(g, w, d, h, M) {
    box(g, w, h, d, M.wall, 0, h / 2, 0, 2);
    box(g, 0.04, h * 0.75, 0.02, M.neonCyan, 0, h * 0.45, d / 2 + 0.01);
    box(g, 0.04, h * 0.75, 0.02, M.neonCyan, 0, h * 0.45, -d / 2 - 0.01);
  },

  sofa(g, w, d, h, M) {
    box(g, w, 0.42, d, M.fabric, 0, 0.21, 0);
    box(g, w, h - 0.1, 0.25, M.fabric, 0, (h - 0.1) / 2 + 0.2, -d / 2 + 0.125);
    box(g, 0.2, 0.62, d, M.fabric, -w / 2 + 0.1, 0.31, 0);
    box(g, 0.2, 0.62, d, M.fabric, w / 2 - 0.1, 0.31, 0);
  },

  plant(g, w, d, h, M) {
    cyl(g, 0.3, 0.24, 0.5, M.pot, 0, 0.25, 0);
    const leaf = new THREE.IcosahedronGeometry(0.34, 0);
    [[0, 0.8, 0], [0.12, 1.1, 0.05], [-0.1, 1.3, -0.06]].forEach(([x, y, z], i) => {
      const m = new THREE.Mesh(leaf, M.plant);
      m.position.set(x, y, z);
      m.scale.setScalar(1 - i * 0.2);
      m.rotation.set(i, i * 2, 0);
      g.add(m);
    });
  },

  vending(g, w, d, h, M) {
    const mats = [M.darkMetal, M.darkMetal, M.darkMetal, M.darkMetal, M.vending, M.darkMetal];
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
    m.position.y = h / 2;
    g.add(m);
  },

  cooler(g, w, d, h, M) {
    box(g, w, h - 0.35, d, M.plastic, 0, (h - 0.35) / 2, 0);
    cyl(g, 0.16, 0.16, 0.38, M.glass, 0, h - 0.17, 0);
  },

  crate(g, w, d, h, M, A) {
    // Kenney 상자 모델을 1~2단으로 쌓기 (모델이 없으면 기본 박스)
    if (A && A.has('box-large')) {
      const layers = h > 0.8 ? 2 : 1;
      const lh = h / layers;
      for (let i = 0; i < layers; i++) {
        const top = i > 0;
        const m = A.fit(top ? 'box-wide' : 'box-large', w * (top ? 0.86 : 1), lh, d * (top ? 0.86 : 1));
        m.position.y = i * lh;
        if (top) m.rotation.y = 0.15;
        g.add(m);
      }
      return;
    }
    box(g, w, h, d, M.crate, 0, h / 2, 0);
  },

  /** level.js 에서 { type:'model', model:'이름' } 으로 지정한 GLB 모델 */
  model(g, w, d, h, M, A, p) {
    const m = A && A.fit(p.model, w, p.keepRatio ? null : h, d);
    if (!m) return false;
    if (p.rotY) m.rotation.y = p.rotY;
    g.add(m);
    return true;
  },

  bench(g, w, d, h, M) {
    box(g, w, 0.08, d, M.metal, 0, h - 0.04, 0);
    box(g, w * 0.8, h - 0.08, 0.08, M.darkMetal, 0, (h - 0.08) / 2, -d / 2 + 0.2);
    box(g, w * 0.8, h - 0.08, 0.08, M.darkMetal, 0, (h - 0.08) / 2, d / 2 - 0.2);
  },

  cart(g, w, d, h, M) {
    box(g, w, 0.06, d, M.metal, 0, 0.25, 0);
    box(g, w * 0.9, 0.45, d * 0.85, M.plastic, 0, 0.52, 0);
    box(g, 0.04, h - 0.25, d, M.metal, -w / 2 + 0.02, (h - 0.25) / 2 + 0.25, 0);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => cyl(g, 0.07, 0.07, 0.06, M.tire, sx * (w / 2 - 0.1), 0.07, sz * (d / 2 - 0.1), 10));
  },

  desk(g, w, d, h, M) {
    box(g, w, 0.05, d, M.deskTop, 0, h, 0);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => box(g, 0.05, h, 0.05, M.metal, sx * (w / 2 - 0.06), h / 2, sz * (d / 2 - 0.06)));
    box(g, w - 0.2, 0.5, 0.03, M.darkMetal, 0, h - 0.3, -d / 2 + 0.05);
    // 모니터
    box(g, 0.06, 0.3, 0.06, M.metal, 0, h + 0.15, -d / 2 + 0.2);
    box(g, 0.7, 0.42, 0.04, M.darkMetal, 0, h + 0.35, -d / 2 + 0.2);
    const scr = screenMaterial(['> analyze.py', 'loc_trace 98%', 'voice_db sync'], { w: 256, h: 160, font: 'bold 22px Consolas', fg: '#7fd7ff', bg: '#04101c' });
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.36), scr);
    s.position.set(0, h + 0.35, -d / 2 + 0.2 + 0.021);
    g.add(s);
    box(g, 0.5, 0.02, 0.16, M.darkMetal, 0, h + 0.035, 0.05);
  },

  labtable(g, w, d, h, M) {
    box(g, w, h - 0.05, d, M.labWhite, 0, (h - 0.05) / 2, 0);
    box(g, w + 0.08, 0.05, d + 0.08, M.deskTop, 0, h - 0.025, 0);
    for (let i = 0; i < 5; i++) {
      const x = -w / 2 + 0.5 + i * 0.7;
      cyl(g, 0.06, 0.07, 0.22, M.glass, x, h + 0.11, (i % 2 ? 0.3 : -0.25), 12);
      cyl(g, 0.055, 0.065, 0.12, M.liquid, x, h + 0.06, (i % 2 ? 0.3 : -0.25), 12);
    }
    box(g, 0.5, 0.35, 0.4, M.darkMetal, w / 2 - 0.5, h + 0.175, 0);
    box(g, 0.3, 0.04, 0.02, M.neonGreen, w / 2 - 0.5, h + 0.25, 0.21);
  },

  shelf(g, w, d, h, M) {
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => box(g, 0.05, h, 0.05, M.metal, sx * (w / 2 - 0.03), h / 2, sz * (d / 2 - 0.03)));
    for (let i = 0; i < 4; i++) {
      const y = 0.15 + i * (h - 0.2) / 3;
      box(g, w, 0.03, d, M.metal, 0, y, 0);
      for (let k = 0; k < 3; k++) {
        if (Math.random() < 0.75) box(g, w * 0.5, 0.25, 0.35, M.crate, (Math.random() - 0.5) * w * 0.3, y + 0.14, -w / 2 + 0.3 + k * (w - 0.6) / 2);
      }
    }
  },

  cabinet(g, w, d, h, M, A) {
    const m = A && A.fit('machine', w, h, d);
    if (m) {
      g.add(m);
      return;
    }
    box(g, w, h, d, M.darkMetal, 0, h / 2, 0);
    for (let i = 0; i < 4; i++) box(g, w * 0.7, 0.02, 0.01, M.metal, 0, h * 0.25 + i * 0.12, d / 2 + 0.005);
    box(g, 0.05, 0.05, 0.01, M.neonGreen, w / 2 - 0.12, h - 0.15, d / 2 + 0.006);
    box(g, 0.05, 0.05, 0.01, M.neonYellow, w / 2 - 0.22, h - 0.15, d / 2 + 0.006);
  },

  terminal(g, w, d, h, M) {
    box(g, w, h, d, M.darkMetal, 0, h / 2, 0);
    box(g, w * 0.9, 0.03, 0.02, M.neonCyan, 0, h * 0.5, d / 2 + 0.01);
    const scr = screenMaterial(['SECURE TERMINAL', 'LAB-07 / SRV-DOOR', 'STATUS: LOCKED', '> enter code_'], { w: 512, h: 320, font: 'bold 38px Consolas', fg: '#ff5a6a', titleColor: '#ffffff' });
    const panel = new THREE.Group();
    panel.position.set(0, h + 0.3, -0.05);
    panel.rotation.x = -0.25;
    box(panel, w * 0.68, 0.62, 0.05, M.metal, 0, 0, -0.03);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.62, 0.54), scr);
    s.position.z = 0.0;
    panel.add(s);
    g.add(panel);
    box(g, 0.08, 0.3, 0.08, M.metal, 0, h + 0.1, -0.1);
    g.userData.screen = scr;
  },

  rack(g, w, d, h, M) {
    const mats = [M.darkMetal, M.darkMetal, M.darkMetal, M.darkMetal, M.rack, M.rack];
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
    m.position.y = h / 2;
    g.add(m);
    box(g, w, 0.03, 0.02, M.neonCyan, 0, h - 0.06, d / 2 + 0.01);
  },

  mainserver(g, w, d, h, M) {
    const mats = [M.darkMetal, M.darkMetal, M.darkMetal, M.darkMetal, M.rack, M.darkMetal];
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
    m.position.y = h / 2;
    g.add(m);
    box(g, w * 0.95, 0.04, 0.02, M.neonMagenta, 0, h - 0.1, d / 2 + 0.02);
    box(g, w * 0.95, 0.04, 0.02, M.neonMagenta, 0, 0.1, d / 2 + 0.02);
    const scr = screenMaterial(['MAIN SERVER', 'PROJECT ECHO DB', 'users: 48,201,337', 'STATUS: ONLINE'], { w: 512, h: 320, font: 'bold 38px Consolas', fg: '#ff2bd6', titleColor: '#ffffff' });
    box(g, w * 0.55, 0.62, 0.04, M.metal, 0, 1.45, d / 2 + 0.03);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.5, 0.56), scr);
    s.position.set(0, 1.45, d / 2 + 0.051);
    g.add(s);
    box(g, w * 0.4, 0.04, 0.3, M.darkMetal, 0, 1.0, d / 2 + 0.15);
    g.userData.screen = scr;
  },

  van(g, w, d, h, M) {
    box(g, w, h - 0.4, d * 0.68, M.van, 0, (h - 0.4) / 2 + 0.4, -d * 0.16);
    box(g, w, h * 0.62, d * 0.3, M.van, 0, h * 0.31 + 0.4, d * 0.34);
    box(g, w * 0.9, 0.45, 0.02, M.glass, 0, h * 0.75, d * 0.49 + 0.01);
    box(g, w * 0.98, 0.06, 0.02, M.neonGreen, 0, h - 0.2, -d / 2 - 0.0);
    [[-1, -0.32], [1, -0.32], [-1, 0.34], [1, 0.34]].forEach(([sx, fz]) => {
      const t = cyl(g, 0.38, 0.38, 0.25, M.tire, sx * (w / 2 - 0.05), 0.38, fz * d, 16);
      t.rotation.z = Math.PI / 2;
    });
  },

  dumpster(g, w, d, h, M) {
    box(g, w, h, d, M.dumpster, 0, h / 2, 0);
    const lid = box(g, w + 0.06, 0.06, d + 0.06, M.dumpster, 0, h + 0.05, 0);
    lid.rotation.x = 0.08;
  },
};

/** 소품 하나를 만들어 Group 으로 반환 (위치/회전 적용됨) */
export function buildProp(p, mats, assets = null) {
  const g = new THREE.Group();
  const face = p.face || 'S';
  const swapped = face === 'E' || face === 'W';
  const lw = swapped ? p.d : p.w;
  const ld = swapped ? p.w : p.d;
  const builder = BUILDERS[p.type] || BUILDERS.crate;
  const ok = builder(g, lw, ld, p.h, mats, assets, p);
  if (ok === false) {
    // 모델이 없으면: 충돌이 있는 소품은 기본 박스로, 장식용은 생략
    if (p.collide === false) return null;
    BUILDERS.crate(g, lw, ld, p.h, mats, null);
  }
  g.position.set(p.x, p.y || 0, p.z);
  g.rotation.y = FACE_ROT[face];
  return g;
}
