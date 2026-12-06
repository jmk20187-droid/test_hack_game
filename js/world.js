// =========================================================
// 월드(맵) 생성 — level.js 데이터를 읽어 3D 공간을 만든다
//  바닥/천장/벽/문/소품/단서 오브젝트/간판/조명/탈출 지점
// =========================================================
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { ROOMS, WALLS_X, WALLS_Z, DOORS, PROPS, READABLES, POINTS, SIGNS } from './level.js';
import { scaleBoxUV, signTexture, textTexture, paperTexture, makeCanvas, canvasTexture } from './textures.js';
import { buildProp } from './props.js';
import { Door } from './doors.js';

const FACE_ROT = { S: 0, N: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 };
const LOCKDOWN_ROOMS = new Set(['server', 'escape', 'exit', 'lab', 'corridorB']);

function scalePlaneUV(geo, su, sv) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  uv.needsUpdate = true;
  return geo;
}

export class World {
  constructor(scene, collision, mats, assets = null) {
    this.scene = scene;
    this.collision = collision;
    this.mats = mats;
    this.assets = assets;
    this.ceilings = [];
    this.doors = {};
    this.roomLights = [];
    this.readables = {};
    this.lockdown = false;
    this.beaconActive = false;
    this.time = 0;

    this._buildEnvironment();
    this._buildRooms();
    this._buildWalls();
    this._buildDoors();
    this._buildProps();
    this._buildReadables();
    this._buildSigns();
    this._buildPanels();
    this._buildBeacon();
  }

  /** 좌표가 속한 구역 */
  roomAt(x, z) {
    return ROOMS.find((r) => x > r.x1 && x < r.x2 && z > r.z1 && z < r.z2) || null;
  }

  // ---------------------------------------------------------------- 환경
  _buildEnvironment() {
    const s = this.scene;
    const R = CONFIG.render;
    s.background = new THREE.Color(R.background);
    s.fog = new THREE.Fog(R.background, R.fogNear, R.fogFar);
    s.add(new THREE.HemisphereLight(0x50659a, 0x07090e, 0.9));
    s.add(new THREE.AmbientLight(0x202a40, 0.7));

    const gg = new THREE.PlaneGeometry(400, 400);
    gg.rotateX(-Math.PI / 2);
    scalePlaneUV(gg, 100, 100);
    const ground = new THREE.Mesh(gg, this.mats.asphalt);
    ground.position.y = -0.03;
    s.add(ground);

    // 별
    const N = 700;
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const th = Math.random() * Math.PI * 2;
      const ph = Math.random() * Math.PI * 0.42;
      const r = 180;
      pos[i * 3] = Math.sin(ph) * Math.cos(th) * r + 38;
      pos[i * 3 + 1] = Math.cos(ph) * r;
      pos[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * r;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    s.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xaabbdd, size: 1.6, sizeAttenuation: false, fog: false })));
  }

  // ---------------------------------------------------------------- 방(바닥/천장/조명)
  _buildRooms() {
    const H = CONFIG.world.wallHeight;
    const T = CONFIG.world.wallThickness;
    for (const r of ROOMS) {
      const w = r.x2 - r.x1;
      const d = r.z2 - r.z1;
      const cx = (r.x1 + r.x2) / 2;
      const cz = (r.z1 + r.z2) / 2;

      const fg = new THREE.PlaneGeometry(w, d);
      fg.rotateX(-Math.PI / 2);
      scalePlaneUV(fg, w / 2, d / 2);
      const floor = new THREE.Mesh(fg, this.mats[r.floor]);
      floor.position.set(cx, 0, cz);
      this.scene.add(floor);

      if (!r.outdoor) {
        const cg = new THREE.PlaneGeometry(w, d);
        cg.rotateX(Math.PI / 2);
        scalePlaneUV(cg, w / 3, d / 3);
        const ceil = new THREE.Mesh(cg, this.mats.ceiling);
        ceil.position.set(cx, H, cz);
        this.scene.add(ceil);
        this.ceilings.push(ceil);

        // 바닥 네온 라인
        const trim = r.id === 'server' ? this.mats.neonMagenta : this.mats.neonCyan;
        const inset = T / 2 + 0.02;
        const strips = [
          [w, 0.03, cx, r.z1 + inset], [w, 0.03, cx, r.z2 - inset],
          [0.03, d, r.x1 + inset, cz], [0.03, d, r.x2 - inset, cz],
        ];
        for (const [sw, sd, sx, sz] of strips) {
          const m = new THREE.Mesh(new THREE.BoxGeometry(sw, 0.03, sd), trim);
          m.position.set(sx, 0.02, sz);
          this.scene.add(m);
        }
      } else {
        // 주차선
        const lineMat = new THREE.MeshBasicMaterial({ color: 0x8a7420 });
        for (let x = r.x1 + 3; x < r.x2 - 1; x += 3.2) {
          const m = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 4).rotateX(-Math.PI / 2), lineMat);
          m.position.set(x, 0.01, r.z2 - 2.6);
          this.scene.add(m);
        }
      }

      for (const [lx, lz] of r.lights) {
        const intensity = r.outdoor ? 10 : 9;
        const light = new THREE.PointLight(r.light, intensity, r.outdoor ? 26 : 20, 1.3);
        light.position.set(lx, r.outdoor ? 6 : H - 0.5, lz);
        this.scene.add(light);
        this.roomLights.push({ light, room: r.id, base: new THREE.Color(r.light), intensity });
        if (!r.outdoor) {
          const panel = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.04, 0.45), this.mats.lightPanel);
          panel.position.set(lx, H - 0.02, lz);
          this.scene.add(panel);
        }
      }
    }
    // 하역장 가로등
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 6, 10), this.mats.metal);
    pole.position.set(38, 3, -1);
    this.scene.add(pole);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.12, 0.35), this.mats.lightPanel);
    lamp.position.set(38, 6.05, -1);
    this.scene.add(lamp);
  }

  // ---------------------------------------------------------------- 벽
  _buildWalls() {
    for (const w of WALLS_X) this._wallRun(true, w.z, w.x1, w.x2, w);
    for (const w of WALLS_Z) this._wallRun(false, w.x, w.z1, w.z2, w);
  }

  _wallRun(isX, line, a, b, def) {
    const T = CONFIG.world.wallThickness;
    const H = def.height || (def.fence ? 2.6 : CONFIG.world.wallHeight);
    const DH = CONFIG.world.doorHeight;
    const gaps = DOORS
      .filter((d) => (isX
        ? d.axis === 'x' && Math.abs(d.z - line) < 0.01 && d.x > a && d.x < b
        : d.axis === 'z' && Math.abs(d.x - line) < 0.01 && d.z > a && d.z < b))
      .map((d) => {
        const c = isX ? d.x : d.z;
        return [c - d.width / 2, c + d.width / 2];
      })
      .sort((p, q) => p[0] - q[0]);

    const segs = [];
    let start = a - T / 2;
    for (const [g0, g1] of gaps) {
      segs.push([start, g0]);
      start = g1;
    }
    segs.push([start, b + T / 2]);
    for (const [s, e] of segs) if (e - s > 0.01) this._wallPieces(isX, line, s, e, 0, H, def, false);
    if (!def.fence) for (const [g0, g1] of gaps) this._wallPieces(isX, line, g0, g1, DH, H, def, true);
  }

  _wallPieces(isX, line, s, e, y0, y1, def, lintel) {
    const T = CONFIG.world.wallThickness;
    if (def.fence) {
      this._fence(isX, line, s, e, y1 - y0);
    } else {
      const cuts = [s, e];
      for (const r of ROOMS) {
        for (const v of isX ? [r.x1, r.x2] : [r.z1, r.z2]) if (v > s + 0.05 && v < e - 0.05) cuts.push(v);
      }
      cuts.sort((p, q) => p - q);
      for (let i = 0; i < cuts.length - 1; i++) this._wallBox(isX, line, cuts[i], cuts[i + 1], y0, y1, def);
    }
    // 문 위 상인방(lintel)은 이동은 막지 않고 시야만 막음
    const opts = { blocksMove: !lintel, tag: def.fence ? 'fence' : 'wall' };
    if (def.fence) y1 = 50; // 상자 위에서 점프해 울타리를 넘지 못하도록
    if (isX) this.collision.addBox(s, y0, line - T / 2, e, y1, line + T / 2, opts);
    else this.collision.addBox(line - T / 2, y0, s, line + T / 2, y1, e, opts);
  }

  _wallBox(isX, line, s, e, y0, y1, def) {
    const T = CONFIG.world.wallThickness;
    const len = e - s;
    const h = y1 - y0;
    const mid = (s + e) / 2;
    const w = isX ? len : T;
    const d = isX ? T : len;
    const geo = new THREE.BoxGeometry(w, h, d);
    scaleBoxUV(geo, w, h, d, 2);
    const off = T / 2 + 0.3;
    const sidePos = isX ? this.roomAt(mid, line + off) : this.roomAt(line + off, mid);
    const sideNeg = isX ? this.roomAt(mid, line - off) : this.roomAt(line - off, mid);
    const mP = this._wallMat(sidePos, def);
    const mN = this._wallMat(sideNeg, def);
    const edge = this.mats[def.material || 'wall'];
    const mats = isX ? [edge, edge, edge, edge, mP, mN] : [mP, mN, edge, edge, edge, edge];
    const mesh = new THREE.Mesh(geo, mats);
    mesh.position.set(isX ? mid : line, y0 + h / 2, isX ? line : mid);
    this.scene.add(mesh);
  }

  _wallMat(room, def) {
    if (!room) return this.mats[def.material || 'wallExterior'];
    return this.mats[room.outdoor ? 'wallExterior' : room.wall];
  }

  _fence(isX, line, s, e, h) {
    const len = e - s;
    const mid = (s + e) / 2;
    const pg = new THREE.PlaneGeometry(len, h);
    scalePlaneUV(pg, len / 1.2, h / 1.2);
    const mesh = new THREE.Mesh(pg, this.mats.fence);
    mesh.position.set(isX ? mid : line, h / 2, isX ? line : mid);
    if (!isX) mesh.rotation.y = Math.PI / 2;
    this.scene.add(mesh);
    const n = Math.max(1, Math.round(len / 2.5));
    for (let i = 0; i <= n; i++) {
      const t = s + (len * i) / n;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, h, 0.1), this.mats.metal);
      post.position.set(isX ? t : line, h / 2, isX ? line : t);
      this.scene.add(post);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(isX ? len : 0.06, 0.06, isX ? 0.06 : len), this.mats.metal);
    rail.position.set(isX ? mid : line, h, isX ? line : mid);
    this.scene.add(rail);
  }

  // ---------------------------------------------------------------- 문 / 소품
  _buildDoors() {
    for (const def of DOORS) this.doors[def.id] = new Door(def, this);
  }

  _buildProps() {
    for (const p of PROPS) {
      const g = buildProp(p, this.mats, this.assets);
      if (!g) continue;
      this.scene.add(g);
      if (p.type === 'terminal') this.terminalScreen = g.userData.screen;
      if (p.type === 'mainserver') this.serverScreen = g.userData.screen;
      if (p.collide === false) continue;
      this.collision.addCentered(p.x, p.z, p.w, p.d, p.h, 0, { blocksSight: p.type !== 'plant' && !p.seeThrough, tag: p.type });
    }
  }

  // ---------------------------------------------------------------- 단서 / 읽을거리
  _buildReadables() {
    const M = this.mats;
    for (const r of READABLES) {
      let mesh;
      if (r.id === 'lobbyNotice') {
        const mat = new THREE.MeshStandardMaterial({ map: paperTexture('#e3ebf5', 6, '#34465e') });
        mesh = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.4, 0.02), mat);
        mesh.position.set(r.x, 1.1 + 0.2, r.z);
        mesh.rotation.x = -0.25;
      } else if (r.id === 'echoMemo') {
        const mat = new THREE.MeshStandardMaterial({ map: paperTexture('#eef2f6', 7, '#5a2030') });
        mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.4).rotateX(-Math.PI / 2), mat);
        mesh.position.set(r.x, 1.305, r.z);
        mesh.rotation.y = 0.4;
      } else if (r.id === 'labPoster') {
        const tex = textTexture(['보안 수칙', '1. 비밀번호 매월 변경', '2. 비밀번호 메모 금지!', '3. 사원증 항상 패용', '- NEXUS 보안팀 -'], {
          w: 384, h: 512, bg: '#e9eef3', fg: '#1d2a3a', titleColor: '#c0182c', font: 'bold 34px "Malgun Gothic", sans-serif', scanlines: false, border: '#c0182c', padding: 30, lineHeight: 1.9,
        });
        mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.0), new THREE.MeshStandardMaterial({ map: tex }));
        mesh.position.set(r.x, r.y, r.z);
        mesh.rotation.y = Math.PI / 2;
      } else if (r.id === 'postit') {
        mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1), new THREE.MeshStandardMaterial({ map: paperTexture('#ffe45c', 4, '#4a4130'), emissive: 0x332a00 }));
        mesh.position.set(r.x, 1.24, -38.875);
        mesh.rotation.z = 0.12;
      } else if (r.id === 'idcard') {
        const { c, g } = makeCanvas(128, 80);
        g.fillStyle = '#f2f5f8'; g.fillRect(0, 0, 128, 80);
        g.fillStyle = '#1557c0'; g.fillRect(0, 0, 128, 22);
        g.fillStyle = '#9aa7b5'; g.fillRect(8, 30, 34, 42);
        g.fillStyle = '#2a3442'; g.fillRect(50, 34, 64, 6); g.fillRect(50, 48, 50, 5); g.fillRect(50, 60, 58, 5);
        const tex = canvasTexture(c);
        mesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.004, 0.065), [M.plastic, M.plastic, new THREE.MeshStandardMaterial({ map: tex }), M.plastic, M.plastic, M.plastic]);
        mesh.position.set(r.x, 0.81, r.z);
        mesh.rotation.y = 0.5;
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.003, 0.28), new THREE.MeshStandardMaterial({ color: 0x1557c0 }));
        strap.position.set(r.x + 0.1, 0.809, r.z - 0.08);
        strap.rotation.y = 1.1;
        this.scene.add(strap);
      } else if (r.id === 'whiteboard') {
        this.whiteboardMat = new THREE.MeshStandardMaterial({ map: this._whiteboardTexture(['PROJECT ECHO', '...']), roughness: 0.3 });
        mesh = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 1.6), this.whiteboardMat);
        mesh.position.set(r.x, r.y, -49.77);
        const frame = new THREE.Mesh(new THREE.BoxGeometry(4.36, 1.76, 0.04), M.metal);
        frame.position.set(r.x, r.y, -49.79);
        this.scene.add(frame);
      }
      this.scene.add(mesh);

      // 아직 안 읽은 물건 위에 떠 있는 표식
      const marker = new THREE.Mesh(
        new THREE.OctahedronGeometry(r.kind === 'clue' ? 0.07 : 0.055),
        new THREE.MeshBasicMaterial({ color: r.kind === 'clue' ? 0xffd23f : 0x7fb6ff, toneMapped: false }),
      );
      const my = r.id === 'whiteboard' ? 2.75 : r.y + 0.32;
      marker.position.set(r.x, my, r.id === 'whiteboard' ? -49.5 : r.z);
      marker.userData.baseY = my;
      this.scene.add(marker);
      this.readables[r.id] = { def: r, mesh, marker };
    }
  }

  _whiteboardTexture(lines) {
    const { c, g } = makeCanvas(1024, 390);
    g.fillStyle = '#f4f6f8';
    g.fillRect(0, 0, 1024, 390);
    g.textBaseline = 'top';
    lines.forEach((line, i) => {
      if (i === 0) {
        g.font = 'bold 48px "Malgun Gothic", sans-serif';
        g.fillStyle = '#c0182c';
      } else {
        g.font = 'bold 38px "Malgun Gothic", sans-serif';
        g.fillStyle = line.includes('진행') ? '#1446b8' : '#262b33';
      }
      g.fillText(line, 40, 28 + i * 80);
    });
    g.strokeStyle = '#1446b8';
    g.lineWidth = 4;
    g.beginPath(); g.moveTo(40, 92); g.lineTo(700, 92); g.stroke();
    return canvasTexture(c);
  }

  /** 화이트보드 내용 갱신 (매 판 비밀번호가 바뀌므로) */
  setWhiteboard(lines) {
    if (!this.whiteboardMat) return;
    const old = this.whiteboardMat.map;
    this.whiteboardMat.map = this._whiteboardTexture(lines);
    this.whiteboardMat.needsUpdate = true;
    if (old) old.dispose();
  }

  markRead(id) {
    const r = this.readables[id];
    if (r) r.marker.visible = false;
  }

  resetReadables(readIds = []) {
    for (const id in this.readables) this.readables[id].marker.visible = !readIds.includes(id);
  }

  // ---------------------------------------------------------------- 간판 / 패널
  _buildSigns() {
    for (const s of SIGNS) {
      const tex = signTexture(s.text, { color: s.color, w: Math.round(512 * Math.min(2, s.w / s.h / 4)), h: 128 });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
      m.position.set(s.x, s.y, s.z);
      m.rotation.y = FACE_ROT[s.face];
      this.scene.add(m);
    }
    // 외벽 창문
    const winMat = new THREE.MeshBasicMaterial({ color: 0x1b3a5c });
    const litMat = new THREE.MeshBasicMaterial({ color: 0x6fb7ff });
    for (let x = 29.5; x < 47.5; x += 2.2) {
      for (const y of [4.6, 8.0]) {
        if (Math.abs(x - 38) < 4 && y < 7) continue;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.9), Math.random() < 0.3 ? litMat : winMat);
        m.position.set(x, y, -7.78);
        this.scene.add(m);
      }
    }
  }

  _screenMat(lines, color) {
    return textTexture(lines, { w: 256, h: 320, font: 'bold 30px Consolas', fg: color, titleColor: '#ffffff', padding: 18 });
  }

  _buildPanels() {
    const p = POINTS.gatePanel;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.06), this.mats.darkMetal);
    body.position.set(p.x, p.y, 0.23);
    this.scene.add(body);
    this.gatePanelMat = new THREE.MeshBasicMaterial({ map: this._screenMat(['GATE', 'CONTROL', 'AUTH', 'MODULE', '!UNSTABLE'], '#ff5a6a'), toneMapped: false });
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.52), this.gatePanelMat);
    s.position.set(p.x, p.y, 0.262);
    this.scene.add(s);
  }

  _swapMap(mat, tex) {
    if (!mat) return;
    const old = mat.map;
    mat.map = tex;
    mat.needsUpdate = true;
    if (old) old.dispose();
  }

  setGatePanel(bypassed) {
    this._swapMap(this.gatePanelMat, bypassed
      ? this._screenMat(['GATE', 'CONTROL', 'AUTH', 'BYPASSED', 'OPEN'], '#39ff88')
      : this._screenMat(['GATE', 'CONTROL', 'AUTH', 'MODULE', '!UNSTABLE'], '#ff5a6a'));
  }

  setTerminal(unlocked) {
    this._swapMap(this.terminalScreen, textTexture(
      unlocked
        ? ['SECURE TERMINAL', 'LAB-07 / SRV-DOOR', 'STATUS: UNLOCKED', 'ACCESS GRANTED']
        : ['SECURE TERMINAL', 'LAB-07 / SRV-DOOR', 'STATUS: LOCKED', '> enter code_'],
      { w: 512, h: 320, font: 'bold 38px Consolas', fg: unlocked ? '#39ff88' : '#ff5a6a', titleColor: '#ffffff' },
    ));
  }

  setServerScreen(state) {
    const lines = {
      online: ['MAIN SERVER', 'PROJECT ECHO DB', 'users: 48,201,337', 'STATUS: ONLINE'],
      download: ['MAIN SERVER', 'PROJECT ECHO DB', '>> REMOTE SESSION', 'TRANSFER...'],
      done: ['MAIN SERVER', 'PROJECT ECHO DB', '!! DATA COPIED', '!! LOCKDOWN'],
    }[state];
    this._swapMap(this.serverScreen, textTexture(lines, { w: 512, h: 320, font: 'bold 38px Consolas', fg: state === 'done' ? '#ff2840' : '#ff2bd6', titleColor: '#ffffff' }));
  }

  // ---------------------------------------------------------------- 탈출 지점
  _buildBeacon() {
    const b = POINTS.beacon;
    const g = new THREE.Group();
    g.position.set(b.x, 0, b.z);
    this.beaconMats = {
      ring: new THREE.MeshBasicMaterial({ color: 0x39ff88, transparent: true, opacity: 0.25, toneMapped: false }),
      disc: new THREE.MeshBasicMaterial({ color: 0x39ff88, transparent: true, opacity: 0.05, depthWrite: false }),
      beam: new THREE.MeshBasicMaterial({ color: 0x39ff88, transparent: true, opacity: 0.0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
    };
    const ring = new THREE.Mesh(new THREE.RingGeometry(b.radius - 0.25, b.radius, 48).rotateX(-Math.PI / 2), this.beaconMats.ring);
    ring.position.y = 0.03;
    g.add(ring);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(b.radius - 0.25, 48).rotateX(-Math.PI / 2), this.beaconMats.disc);
    disc.position.y = 0.025;
    g.add(disc);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(b.radius - 0.4, b.radius - 0.4, 12, 32, 1, true), this.beaconMats.beam);
    beam.position.y = 6;
    g.add(beam);
    this.beaconLight = new THREE.PointLight(0x39ff88, 0, 12, 1.5);
    this.beaconLight.position.y = 1.5;
    g.add(this.beaconLight);
    this.scene.add(g);
    this.beacon = g;
  }

  setBeaconActive(on) {
    this.beaconActive = on;
  }

  // ---------------------------------------------------------------- 경계 강화(락다운)
  setLockdown(on) {
    this.lockdown = on;
    for (const rl of this.roomLights) {
      if (!LOCKDOWN_ROOMS.has(rl.room)) continue;
      rl.light.color.copy(on ? new THREE.Color(0xff2a2a) : rl.base);
      rl.light.intensity = rl.intensity;
    }
  }

  setCeilingsVisible(v) {
    for (const c of this.ceilings) c.visible = v;
  }

  // ---------------------------------------------------------------- 매 프레임
  update(dt) {
    this.time += dt;
    const t = this.time;
    for (const id in this.doors) this.doors[id].update(dt);

    for (const id in this.readables) {
      const m = this.readables[id].marker;
      if (!m.visible) continue;
      m.position.y = m.userData.baseY + Math.sin(t * 2.5 + m.position.x) * 0.04;
      m.rotation.y = t * 1.8;
    }

    if (this.lockdown) {
      const k = 0.55 + 0.45 * Math.sin(t * 5);
      for (const rl of this.roomLights) if (LOCKDOWN_ROOMS.has(rl.room)) rl.light.intensity = rl.intensity * k;
    }

    const on = this.beaconActive;
    const pulse = 0.5 + 0.5 * Math.sin(t * 3);
    this.beaconMats.ring.opacity = on ? 0.6 + 0.4 * pulse : 0.18;
    this.beaconMats.disc.opacity = on ? 0.12 + 0.08 * pulse : 0.03;
    this.beaconMats.beam.opacity = on ? 0.1 + 0.06 * pulse : 0;
    this.beaconLight.intensity = on ? 5 + 3 * pulse : 0;
  }
}
