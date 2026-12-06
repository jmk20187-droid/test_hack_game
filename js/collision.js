// =========================================================
// 충돌 처리 — 모든 벽/장애물을 축 정렬 박스(AABB)로 관리
//  - 플레이어 이동: 원(반지름 r) vs 박스, 축별로 밀어내기(벽 타고 미끄러짐)
//  - 시야 판정: 선분 vs 박스 (카메라 → 플레이어 사이 가림 여부)
// =========================================================
export class CollisionWorld {
  constructor() {
    this.boxes = [];
  }

  addBox(minX, minY, minZ, maxX, maxY, maxZ, opts = {}) {
    const box = {
      minX, minY, minZ, maxX, maxY, maxZ,
      enabled: true,
      blocksMove: opts.blocksMove !== undefined ? opts.blocksMove : true,
      blocksSight: opts.blocksSight !== undefined ? opts.blocksSight : true,
      tag: opts.tag || '',
    };
    this.boxes.push(box);
    return box;
  }

  /** 바닥 중심(cx, cz) 기준으로 폭 w(x), 깊이 d(z), 높이 h 박스 추가 */
  addCentered(cx, cz, w, d, h, y0 = 0, opts = {}) {
    return this.addBox(cx - w / 2, y0, cz - d / 2, cx + w / 2, y0 + h, cz + d / 2, opts);
  }

  /**
   * pos(x,z)를 (dx,dz)만큼 이동시키며 충돌 해결. pos 객체를 직접 수정.
   * pos.y = 발 높이. 발보다 step 이하로 낮은 박스(올라선 상자 등)는 막지 않음.
   */
  moveCircle(pos, dx, dz, r, height = 1.8, step = 0.35) {
    const dist = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(dist / 0.2)); // 터널링 방지
    const sx = dx / steps;
    const sz = dz / steps;
    for (let i = 0; i < steps; i++) {
      this._moveAxis(pos, sx, 'x', r, height, step);
      this._moveAxis(pos, sz, 'z', r, height, step);
    }
  }

  /** 발 아래에서 딛고 설 수 있는 가장 높은 면의 높이 (없으면 0 = 바닥) */
  groundHeight(x, z, r, feetY, step = 0.35) {
    let ground = 0;
    const rr = r * 0.8;
    for (const b of this.boxes) {
      if (!b.enabled || !b.blocksMove) continue;
      if (b.maxY > feetY + step || b.maxY <= ground) continue;
      if (x > b.minX - rr && x < b.maxX + rr && z > b.minZ - rr && z < b.maxZ + rr) ground = b.maxY;
    }
    return ground;
  }

  _moveAxis(pos, delta, axis, r, height, step) {
    if (delta === 0) return;
    pos[axis] += delta;
    const feet = pos.y || 0;
    for (const b of this.boxes) {
      if (!b.enabled || !b.blocksMove) continue;
      if (b.maxY <= feet + step || b.minY >= feet + height) continue;
      if (pos.x > b.minX - r && pos.x < b.maxX + r && pos.z > b.minZ - r && pos.z < b.maxZ + r) {
        if (axis === 'x') pos.x = delta > 0 ? b.minX - r - 1e-4 : b.maxX + r + 1e-4;
        else pos.z = delta > 0 ? b.minZ - r - 1e-4 : b.maxZ + r + 1e-4;
      }
    }
  }

  /** 두 점 사이 선분이 시야를 가리는 박스와 교차하는가 */
  segmentBlocked(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    for (const box of this.boxes) {
      if (!box.enabled || !box.blocksSight) continue;
      if (segmentHitsBox(a.x, a.y, a.z, dx, dy, dz, box)) return true;
    }
    return false;
  }

  /** 점이 어떤 박스 안에 있는가 (스폰 위치 검사 등) */
  pointBlocked(x, z, r = 0) {
    for (const b of this.boxes) {
      if (!b.enabled || !b.blocksMove) continue;
      if (x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r) return true;
    }
    return false;
  }
}

function segmentHitsBox(ox, oy, oz, dx, dy, dz, b) {
  let tmin = 0;
  let tmax = 1;
  const axes = [
    [ox, dx, b.minX, b.maxX],
    [oy, dy, b.minY, b.maxY],
    [oz, dz, b.minZ, b.maxZ],
  ];
  for (const [o, d, mn, mx] of axes) {
    if (Math.abs(d) < 1e-9) {
      if (o < mn || o > mx) return false;
    } else {
      let t1 = (mn - o) / d;
      let t2 = (mx - o) / d;
      if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return false;
    }
  }
  return true;
}
