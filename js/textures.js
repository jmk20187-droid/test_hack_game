// =========================================================
// 절차적(코드로 그린) 텍스처와 재질 모음
//  - 나중에 실제 이미지 에셋으로 바꾸려면 createMaterials() 의
//    map 부분을 TextureLoader 로 불러온 텍스처로 교체하면 됩니다.
// =========================================================
import * as THREE from 'three';

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, g: c.getContext('2d') };
}

export function canvasTexture(c, repeat = false) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

function speckle(g, w, h, count, alpha) {
  for (let i = 0; i < count; i++) {
    const v = (Math.random() * 255) | 0;
    g.fillStyle = `rgba(${v},${v},${v},${alpha * Math.random()})`;
    g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
}

function tileTexture({ base, line, dot = null, tiles = 2, size = 256, lineWidth = 3, noise = 0.06 }) {
  const { c, g } = makeCanvas(size, size);
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  speckle(g, size, size, 1600, noise);
  const s = size / tiles;
  g.strokeStyle = line;
  g.lineWidth = lineWidth;
  for (let i = 0; i <= tiles; i++) {
    g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, size); g.stroke();
    g.beginPath(); g.moveTo(0, i * s); g.lineTo(size, i * s); g.stroke();
  }
  if (dot) {
    g.fillStyle = dot;
    for (let i = 0; i <= tiles; i++) for (let j = 0; j <= tiles; j++) g.fillRect(i * s - 3, j * s - 3, 6, 6);
  }
  return canvasTexture(c, true);
}

function wallTexture({ base, seam, highlight, vent = true }) {
  const size = 256;
  const { c, g } = makeCanvas(size, size);
  const grd = g.createLinearGradient(0, 0, 0, size);
  grd.addColorStop(0, highlight);
  grd.addColorStop(1, base);
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  speckle(g, size, size, 1200, 0.05);
  g.strokeStyle = seam;
  g.lineWidth = 4;
  g.strokeRect(2, 2, size / 2 - 4, size - 4);
  g.strokeRect(size / 2 + 2, 2, size / 2 - 4, size - 4);
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, size * 0.62); g.lineTo(size, size * 0.62); g.stroke();
  if (vent) {
    g.fillStyle = seam;
    for (let i = 0; i < 6; i++) g.fillRect(size * 0.62, 30 + i * 9, 60, 4);
  }
  return canvasTexture(c, true);
}

function crateTexture() {
  const size = 256;
  const { c, g } = makeCanvas(size, size);
  g.fillStyle = '#2b3240';
  g.fillRect(0, 0, size, size);
  speckle(g, size, size, 1500, 0.08);
  g.strokeStyle = '#4b5568';
  g.lineWidth = 14;
  g.strokeRect(7, 7, size - 14, size - 14);
  g.lineWidth = 6;
  for (let i = 1; i < 4; i++) {
    g.beginPath(); g.moveTo(14, i * 64); g.lineTo(size - 14, i * 64); g.stroke();
  }
  // 경고 줄무늬 라벨
  g.save();
  g.beginPath(); g.rect(150, 150, 80, 36); g.clip();
  for (let x = 120; x < 260; x += 20) {
    g.fillStyle = (x / 20) % 2 ? '#e8b923' : '#111';
    g.beginPath(); g.moveTo(x, 150); g.lineTo(x + 20, 150); g.lineTo(x - 16, 186); g.lineTo(x - 36, 186); g.fill();
  }
  g.restore();
  g.fillStyle = '#9fb3cc';
  g.font = 'bold 22px Consolas, monospace';
  g.fillText('NX-CARGO', 28, 48);
  return canvasTexture(c, false);
}

function rackTexture() {
  const w = 128, h = 256;
  const { c, g } = makeCanvas(w, h);
  g.fillStyle = '#07090d';
  g.fillRect(0, 0, w, h);
  for (let y = 6; y < h; y += 16) {
    g.fillStyle = '#141a24';
    g.fillRect(6, y, w - 12, 12);
    g.fillStyle = '#0b0f15';
    for (let x = 40; x < w - 12; x += 6) g.fillRect(x, y + 3, 3, 6);
    const colors = ['#39ff88', '#00e5ff', '#39ff88', '#ffb020', '#39ff88'];
    for (let k = 0; k < 3; k++) {
      if (Math.random() < 0.8) {
        g.fillStyle = colors[(Math.random() * colors.length) | 0];
        g.fillRect(10 + k * 8, y + 4, 4, 4);
      }
    }
  }
  return canvasTexture(c, false);
}

function vendingTexture() {
  const w = 128, h = 256;
  const { c, g } = makeCanvas(w, h);
  g.fillStyle = '#0d1a2a';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#18324d';
  g.fillRect(8, 8, 80, 170);
  const cols = ['#ff2bd6', '#00e5ff', '#ffd23f', '#39ff88', '#ff6a3d'];
  for (let r = 0; r < 6; r++) {
    for (let k = 0; k < 4; k++) {
      g.fillStyle = cols[(r + k) % cols.length];
      g.fillRect(14 + k * 18, 16 + r * 27, 12, 18);
    }
  }
  g.fillStyle = '#00e5ff';
  g.fillRect(96, 30, 22, 30);
  g.fillStyle = '#05080c';
  g.fillRect(20, 195, 60, 30);
  g.fillStyle = '#ff2bd6';
  g.font = 'bold 14px Consolas';
  g.fillText('NX COLA', 30, 246);
  return canvasTexture(c, false);
}

function gratingTexture() {
  const size = 256;
  const { c, g } = makeCanvas(size, size);
  g.fillStyle = '#1a1f27';
  g.fillRect(0, 0, size, size);
  g.fillStyle = '#0c0f14';
  for (let y = 0; y < size; y += 16) for (let x = 0; x < size; x += 16) g.fillRect(x + 3, y + 3, 10, 10);
  g.strokeStyle = '#27303c';
  g.lineWidth = 4;
  g.strokeRect(0, 0, size, size);
  return canvasTexture(c, true);
}

function asphaltTexture() {
  const size = 256;
  const { c, g } = makeCanvas(size, size);
  g.fillStyle = '#16181c';
  g.fillRect(0, 0, size, size);
  speckle(g, size, size, 5000, 0.12);
  return canvasTexture(c, true);
}

function fenceTexture() {
  const size = 128;
  const { c, g } = makeCanvas(size, size);
  g.clearRect(0, 0, size, size);
  g.strokeStyle = '#8a95a5';
  g.lineWidth = 3;
  for (let i = -size; i < size * 2; i += 16) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i + size, size); g.stroke();
    g.beginPath(); g.moveTo(i + size, 0); g.lineTo(i, size); g.stroke();
  }
  return canvasTexture(c, true);
}

function ceilingTexture() {
  const size = 256;
  const { c, g } = makeCanvas(size, size);
  g.fillStyle = '#12161d';
  g.fillRect(0, 0, size, size);
  speckle(g, size, size, 800, 0.04);
  g.strokeStyle = '#0a0d12';
  g.lineWidth = 4;
  for (let i = 0; i <= 4; i++) {
    g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, size); g.stroke();
    g.beginPath(); g.moveTo(0, i * 64); g.lineTo(size, i * 64); g.stroke();
  }
  return canvasTexture(c, true);
}

/** 여러 줄 텍스트가 들어간 화면/간판 텍스처 */
export function textTexture(lines, {
  w = 512, h = 256, bg = '#020b06', fg = '#39ff88', font = 'bold 30px Consolas, "Malgun Gothic", monospace',
  border = null, align = 'left', padding = 24, lineHeight = 1.35, scanlines = true, titleColor = null,
} = {}) {
  const { c, g } = makeCanvas(w, h);
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  if (border) {
    g.strokeStyle = border;
    g.lineWidth = 8;
    g.strokeRect(4, 4, w - 8, h - 8);
  }
  g.font = font;
  g.textBaseline = 'top';
  g.textAlign = align;
  const size = parseInt(font.match(/(\d+)px/)[1], 10);
  const x = align === 'center' ? w / 2 : padding;
  lines.forEach((line, i) => {
    g.fillStyle = i === 0 && titleColor ? titleColor : fg;
    g.fillText(line, x, padding + i * size * lineHeight);
  });
  if (scanlines) {
    g.fillStyle = 'rgba(0,0,0,0.18)';
    for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 2);
  }
  return canvasTexture(c, false);
}

/** 네온 간판 텍스처 */
export function signTexture(text, { color = '#00e5ff', bg = '#05080e', w = 512, h = 128, font = 'bold 60px Consolas, "Malgun Gothic", sans-serif' } = {}) {
  const { c, g } = makeCanvas(w, h);
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = color;
  g.lineWidth = 6;
  g.strokeRect(6, 6, w - 12, h - 12);
  g.font = font;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = color;
  g.shadowBlur = 18;
  g.fillStyle = color;
  g.fillText(text, w / 2, h / 2 + 2);
  g.shadowBlur = 0;
  g.fillStyle = '#ffffff';
  g.globalAlpha = 0.55;
  g.fillText(text, w / 2, h / 2 + 2);
  return canvasTexture(c, false);
}

/** 종이(메모/포스터) 텍스처: 낙서처럼 보이는 줄 */
export function paperTexture(color = '#f4e27a', lines = 5, ink = '#4a4130') {
  const { c, g } = makeCanvas(128, 128);
  g.fillStyle = color;
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = ink;
  g.lineWidth = 3;
  for (let i = 0; i < lines; i++) {
    g.beginPath();
    const y = 22 + i * 18;
    g.moveTo(12, y);
    for (let x = 12; x < 112; x += 8) g.lineTo(x, y + Math.sin(x * 0.4 + i) * 2);
    g.stroke();
  }
  return canvasTexture(c, false);
}

function std(map, params = {}) {
  return new THREE.MeshStandardMaterial(Object.assign({ map }, params));
}

/** 게임 전체에서 공유하는 재질 */
export function createMaterials() {
  const crateMap = crateTexture();
  const rackMap = rackTexture();
  const vendMap = vendingTexture();

  return {
    floorLobby: std(tileTexture({ base: '#1c2232', line: '#0b0e15', tiles: 2, noise: 0.05 }), { roughness: 0.3, metalness: 0.35 }),
    floorCorridor: std(tileTexture({ base: '#161b26', line: '#24344c', dot: '#1d8fb0', tiles: 2 }), { roughness: 0.55, metalness: 0.25 }),
    floorLab: std(tileTexture({ base: '#7d8894', line: '#59636e', tiles: 4, lineWidth: 2 }), { roughness: 0.45, metalness: 0.1 }),
    floorServer: std(gratingTexture(), { roughness: 0.6, metalness: 0.6 }),
    asphalt: std(asphaltTexture(), { roughness: 0.95 }),

    wall: std(wallTexture({ base: '#151b28', seam: '#0a0e16', highlight: '#222c3f' }), { roughness: 0.8, metalness: 0.15 }),
    wallLab: std(wallTexture({ base: '#4b5563', seam: '#2b323d', highlight: '#6b7584', vent: false }), { roughness: 0.75 }),
    wallServer: std(wallTexture({ base: '#0e1420', seam: '#05080d', highlight: '#18233a' }), { roughness: 0.6, metalness: 0.4 }),
    wallExterior: std(wallTexture({ base: '#1d2028', seam: '#101217', highlight: '#2a2e38', vent: false }), { roughness: 0.9 }),
    fence: new THREE.MeshStandardMaterial({ map: fenceTexture(), transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.6 }),
    ceiling: std(ceilingTexture(), { roughness: 0.95 }),

    lightPanel: new THREE.MeshBasicMaterial({ color: 0xdde9ff }),
    neonCyan: new THREE.MeshBasicMaterial({ color: 0x00e5ff }),
    neonMagenta: new THREE.MeshBasicMaterial({ color: 0xff2bd6 }),
    neonGreen: new THREE.MeshBasicMaterial({ color: 0x39ff88 }),
    neonRed: new THREE.MeshBasicMaterial({ color: 0xff2840 }),
    neonYellow: new THREE.MeshBasicMaterial({ color: 0xffd23f }),

    metal: new THREE.MeshStandardMaterial({ color: 0x5d6675, roughness: 0.35, metalness: 0.75 }),
    darkMetal: new THREE.MeshStandardMaterial({ color: 0x1f242c, roughness: 0.5, metalness: 0.6 }),
    plastic: new THREE.MeshStandardMaterial({ color: 0xc9d0d8, roughness: 0.5 }),
    deskTop: new THREE.MeshStandardMaterial({ color: 0x2b313b, roughness: 0.4, metalness: 0.3 }),
    labWhite: new THREE.MeshStandardMaterial({ color: 0xd6dde5, roughness: 0.4 }),
    fabric: new THREE.MeshStandardMaterial({ color: 0x24324e, roughness: 0.95 }),
    plant: new THREE.MeshStandardMaterial({ color: 0x1d6b3c, roughness: 0.8 }),
    pot: new THREE.MeshStandardMaterial({ color: 0x2b2f38, roughness: 0.6 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x66d9ff, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.1, depthWrite: false }),
    liquid: new THREE.MeshBasicMaterial({ color: 0x39ff88, transparent: true, opacity: 0.75 }),
    crate: std(crateMap, { roughness: 0.7, metalness: 0.2 }),
    rack: std(rackMap, { emissiveMap: rackMap, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.5, metalness: 0.5 }),
    vending: std(vendMap, { emissiveMap: vendMap, emissive: 0xffffff, emissiveIntensity: 0.55 }),
    van: new THREE.MeshStandardMaterial({ color: 0x2d3540, roughness: 0.5, metalness: 0.5 }),
    tire: new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.9 }),
    dumpster: new THREE.MeshStandardMaterial({ color: 0x1f4a33, roughness: 0.7, metalness: 0.3 }),
  };
}

/** BoxGeometry UV 를 실제 크기에 맞게 늘려서 텍스처가 반복되도록 함 (tile = 텍스처 한 장의 크기 m) */
export function scaleBoxUV(geo, w, h, d, tile = 2) {
  const uv = geo.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    for (let i = 0; i < 4; i++) {
      const idx = f * 4 + i;
      uv.setXY(idx, uv.getX(idx) * dims[f][0] / tile, uv.getY(idx) * dims[f][1] / tile);
    }
  }
  uv.needsUpdate = true;
  return geo;
}
