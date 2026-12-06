// =========================================================
// 맵 데이터 (NEXUS 본사)
//  좌표 단위: m / x+ = 동쪽, z- = 북쪽, y+ = 위
//  yaw(방향, 도): 0 = 북(-z), 90 = 서(-x), -90 = 동(+x), 180 = 남(+z)
//
//   [서버실]--[연구실]                 북
//      |        |                     ↑
//   [비상통로]  [복도 B]---------+
//      |                    [복도 A]
//   [하역장/탈출]            [로비] (시작)
// =========================================================

export const ROOMS = [
  { id: 'lobby', name: '로비', x1: -12, z1: 0, x2: 12, z2: 14, floor: 'floorLobby', wall: 'wall', light: 0x8fb4ff, lights: [[-6, 7], [6, 7], [0, 2.5]] },
  { id: 'corridorA', name: '복도 A', x1: -4, z1: -26, x2: 4, z2: 0, floor: 'floorCorridor', wall: 'wall', light: 0x9fc4ff, lights: [[0, -6], [0, -18]] },
  { id: 'corridorB', name: '복도 B', x1: -4, z1: -34, x2: 28, z2: -26, floor: 'floorCorridor', wall: 'wall', light: 0x9fc4ff, lights: [[4, -30], [16, -30], [25, -30]] },
  { id: 'lab', name: '연구실 LAB-07', x1: 14, z1: -50, x2: 30, z2: -34, floor: 'floorLab', wall: 'wallLab', light: 0xd8f2ff, lights: [[18, -42], [26, -42]] },
  { id: 'server', name: '서버실', x1: 30, z1: -50, x2: 42, z2: -38, floor: 'floorServer', wall: 'wallServer', light: 0x4d7dff, lights: [[36, -44]] },
  { id: 'escape', name: '비상 통로', x1: 35, z1: -38, x2: 41, z2: -8, floor: 'floorCorridor', wall: 'wall', light: 0xffd9a8, lights: [[38, -30], [38, -16]] },
  { id: 'exit', name: '하역장 (탈출 구역)', x1: 28, z1: -8, x2: 48, z2: 6, floor: 'asphalt', outdoor: true, light: 0x9fffd0, lights: [[38, -1]] },
];

// 가로 벽: z 고정, x1 → x2  /  세로 벽: x 고정, z1 → z2
// 문(DOORS)이 놓인 자리는 자동으로 뚫립니다.
export const WALLS_X = [
  { z: 14, x1: -12, x2: 12 },
  { z: 0, x1: -12, x2: 12 },
  { z: -26, x1: 4, x2: 28 },
  { z: -34, x1: -4, x2: 30 },
  { z: -50, x1: 14, x2: 42 },
  { z: -38, x1: 30, x2: 42 },
  { z: -8, x1: 28, x2: 48, height: 9, material: 'wallExterior' }, // 건물 외벽
  { z: 6, x1: 28, x2: 48, fence: true },
];
export const WALLS_Z = [
  { x: -12, z1: 0, z2: 14 },
  { x: 12, z1: 0, z2: 14 },
  { x: -4, z1: -34, z2: 0 },
  { x: 4, z1: -26, z2: 0 },
  { x: 28, z1: -34, z2: -26 },
  { x: 14, z1: -50, z2: -34 },
  { x: 30, z1: -50, z2: -34 },
  { x: 42, z1: -50, z2: -38 },
  { x: 35, z1: -38, z2: -8 },
  { x: 41, z1: -38, z2: -8 },
  { x: 28, z1: -8, z2: 6, fence: true },
  { x: 48, z1: -8, z2: 6, fence: true },
];

// axis: 'x' = 가로 벽에 있는 문, 'z' = 세로 벽에 있는 문
export const DOORS = [
  { id: 'gate', x: 0, z: 0, axis: 'x', width: 3.0, kind: 'gate', locked: true, label: '보안 게이트' },
  { id: 'lab', x: 21.2, z: -34, axis: 'x', width: 2.4, kind: 'slide', locked: false, label: 'LAB-07' },
  { id: 'server', x: 30, z: -43.8, axis: 'z', width: 2.4, kind: 'slide', locked: true, label: 'SERVER ROOM' },
  { id: 'emergency', x: 38, z: -38, axis: 'x', width: 2.4, kind: 'slide', locked: true, label: 'EMERGENCY' },
  { id: 'exit', x: 38, z: -8, axis: 'x', width: 2.4, kind: 'slide', locked: false, label: 'EXIT' },
];

// 소품: w = x방향 폭, d = z방향 깊이, h = 높이 / face = 앞면 방향(N,S,E,W)
export const PROPS = [
  // ---- 로비 ----
  { type: 'reception', x: -6, z: 4, w: 5, d: 1.2, h: 1.1, face: 'S' },
  { type: 'pillar', x: -5, z: 9.5, w: 1, d: 1, h: 3.6 },
  { type: 'pillar', x: 5, z: 9.5, w: 1, d: 1, h: 3.6 },
  { type: 'sofa', x: 9, z: 6, w: 1, d: 3, h: 0.8, face: 'W' },
  { type: 'sofa', x: 9, z: 11, w: 1, d: 3, h: 0.8, face: 'W' },
  { type: 'plant', x: -11, z: 1, w: 0.8, d: 0.8, h: 1.5 },
  { type: 'plant', x: 11, z: 1, w: 0.8, d: 0.8, h: 1.5 },
  { type: 'plant', x: -11, z: 13, w: 0.8, d: 0.8, h: 1.5 },
  { type: 'plant', x: 11, z: 13, w: 0.8, d: 0.8, h: 1.5 },

  // ---- 복도 A ----
  { type: 'plant', x: -3.3, z: -1.2, w: 0.8, d: 0.8, h: 1.5 },
  { type: 'vending', x: -3.35, z: -6, w: 0.9, d: 1.3, h: 2.0, face: 'E' },
  { type: 'vending', x: -3.35, z: -7.4, w: 0.9, d: 1.3, h: 2.0, face: 'E' },
  { type: 'cooler', x: 3.45, z: -4.2, w: 0.5, d: 0.5, h: 1.3 },
  { type: 'pillar', x: 1.6, z: -12.5, w: 1, d: 1, h: 3.6 },
  { type: 'crate', x: -2.4, z: -15.5, w: 1.3, d: 1.3, h: 1.3 },
  { type: 'crate', x: -3.1, z: -16.7, w: 1.1, d: 1.1, h: 1.0 },
  { type: 'bench', x: 3.45, z: -18, w: 0.6, d: 2.0, h: 0.5 },
  { type: 'crate', x: 2.6, z: -22, w: 1.3, d: 1.3, h: 1.3 },
  { type: 'pillar', x: -1.4, z: -24, w: 1, d: 1, h: 3.6 },

  // ---- 복도 B ----
  { type: 'crate', x: 4.8, z: -32.9, w: 1.4, d: 1.4, h: 1.3 },
  { type: 'pillar', x: 9, z: -30, w: 1, d: 1, h: 3.6 },
  { type: 'crate', x: 12.5, z: -27.1, w: 1.3, d: 1.3, h: 1.3 },
  { type: 'cart', x: 15.5, z: -33, w: 1.2, d: 0.7, h: 1.0 },
  { type: 'pillar', x: 19, z: -29.5, w: 1, d: 1, h: 3.6 },
  { type: 'crate', x: 24.2, z: -32.9, w: 1.3, d: 1.3, h: 1.3 },
  { type: 'crate', x: 25.6, z: -32.95, w: 1.1, d: 1.1, h: 1.0 },
  { type: 'plant', x: 27.2, z: -26.8, w: 0.8, d: 0.8, h: 1.5 },

  // ---- 연구실 ----
  { type: 'desk', x: 17, z: -38.5, w: 2.6, d: 1.2, h: 0.78, face: 'S' },
  { type: 'desk', x: 17, z: -44, w: 2.6, d: 1.2, h: 0.78, face: 'S' },
  { type: 'desk', x: 25.5, z: -37, w: 2.4, d: 1.2, h: 0.78, face: 'S' },
  { type: 'labtable', x: 23, z: -42.5, w: 4, d: 1.8, h: 1.0 },
  { type: 'shelf', x: 14.5, z: -47, w: 0.6, d: 3, h: 2.2, face: 'E' },
  { type: 'cabinet', x: 29.4, z: -48.5, w: 0.8, d: 1.4, h: 1.8, face: 'W' },
  { type: 'terminal', x: 29.3, z: -40, w: 0.8, d: 1.4, h: 1.0, face: 'W' },

  // ---- 서버실 ----
  ...[32.4, 33.8, 35.2, 36.6, 38.0, 39.4].map((x) => ({ type: 'rack', x, z: -49.3, w: 1.2, d: 0.9, h: 2.3, face: 'S' })),
  ...[33.2, 34.6, 36.0, 37.4].map((x) => ({ type: 'rack', x, z: -45.6, w: 1.2, d: 0.9, h: 2.3, face: 'S' })),
  { type: 'mainserver', x: 41.3, z: -44, w: 1.0, d: 2.4, h: 2.6, face: 'W' },
  { type: 'cabinet', x: 38.6, z: -43.0, w: 0.8, d: 1.2, h: 1.4, face: 'W' },

  // ---- 비상 통로 ----
  { type: 'crate', x: 36.2, z: -33, w: 1.3, d: 1.3, h: 1.3 },
  { type: 'pillar', x: 39.9, z: -27, w: 0.9, d: 0.9, h: 3.6 },
  { type: 'crate', x: 36.1, z: -22, w: 1.4, d: 1.4, h: 1.3 },
  { type: 'crate', x: 39.8, z: -15.5, w: 1.3, d: 1.3, h: 1.3 },
  { type: 'cart', x: 36.3, z: -12, w: 0.8, d: 1.4, h: 1.0 },
  { type: 'crate', x: 39.9, z: -10.2, w: 1.1, d: 1.1, h: 1.0 },

  // ---- Kenney Factory Kit 모델 (type:'model') ----
  { type: 'model', model: 'robot-arm-a', x: 26.8, z: -47.4, w: 0.9, d: 0.9, h: 2.9, keepRatio: true },
  { type: 'model', model: 'hopper-round', x: 15.3, z: -35.3, w: 1.1, d: 1.1, h: 1.0 },
  { type: 'model', model: 'machine-window', x: 41.15, z: -39.3, w: 1.2, d: 1.5, h: 1.3, face: 'W' },
  { type: 'model', model: 'machine', x: 21.5, z: -27.0, w: 1.3, d: 1.2, h: 1.3, face: 'N' },
  { type: 'model', model: 'indicator-special-lines', x: 38, y: 0.012, z: -39.2, w: 2.4, d: 1.2, h: 0.01, collide: false },
  { type: 'model', model: 'indicator-special-lines', x: 38, y: 0.012, z: -9.4, w: 2.4, d: 1.2, h: 0.01, collide: false },
  { type: 'model', model: 'indicator-special-lines', x: 38, y: 0.012, z: -6.6, w: 2.4, d: 1.2, h: 0.01, collide: false },
  { type: 'model', model: 'warning-traffic', x: 36.2, z: -7.35, w: 0.4, d: 0.4, h: 1.55 },
  { type: 'model', model: 'warning-traffic', x: 39.8, z: -7.35, w: 0.4, d: 0.4, h: 1.55 },
  { type: 'model', model: 'warning-orange', x: 1.9, z: 0.6, w: 0.35, d: 0.35, h: 1.2 },
  { type: 'model', model: 'warning-orange', x: -1.9, z: 0.6, w: 0.35, d: 0.35, h: 1.2 },
  { type: 'model', model: 'pipe-large-long', x: 45, z: -7.3, w: 2, d: 1, h: 1 },
  { type: 'model', model: 'pipe-large-long', x: 31.6, z: -7.3, w: 2, d: 1, h: 1 },
  { type: 'model', model: 'cone', x: 34.2, z: -5.6, w: 0.3, d: 0.3, h: 0.45, collide: false },
  { type: 'model', model: 'cone', x: 34.9, z: -6.2, w: 0.3, d: 0.3, h: 0.45, collide: false },
  { type: 'model', model: 'cone', x: 41.8, z: -2.6, w: 0.3, d: 0.3, h: 0.45, collide: false },
  { type: 'model', model: 'cone', x: 16.6, z: -33.2, w: 0.3, d: 0.3, h: 0.45, collide: false },

  // ---- 하역장 ----
  { type: 'van', x: 32, z: 1.5, w: 2.2, d: 5, h: 2.4, face: 'S' },
  { type: 'dumpster', x: 45.8, z: -5.6, w: 1.6, d: 2.8, h: 1.5 },
  { type: 'crate', x: 40.5, z: -1, w: 1.3, d: 1.3, h: 1.3 },
  { type: 'crate', x: 35.5, z: -3.5, w: 1.2, d: 1.2, h: 1.3 },
  { type: 'crate', x: 43.2, z: 0.6, w: 1.2, d: 1.2, h: 1.3 },
];

// 보안 카메라
export const CAMERAS = [
  { id: 'L1', x: -11.6, y: 3.2, z: 0.5, yaw: -135, sweep: 30, speed: 0.5, range: 9 },
  { id: 'A1', x: 3.65, y: 3.2, z: -9, yaw: 90, sweep: 50, speed: 0.55, phase: 0 },
  { id: 'A2', x: -3.65, y: 3.2, z: -19, yaw: -90, sweep: 50, speed: 0.55, phase: Math.PI },
  { id: 'B1', x: 8, y: 3.2, z: -26.35, yaw: 0, sweep: 60, speed: 0.45, phase: 0.6 },
  { id: 'B2', x: 15, y: 3.2, z: -33.65, yaw: 180, sweep: 50, speed: 0.5, phase: 2.2 },
  { id: 'B3', x: 27.65, y: 3.2, z: -30, yaw: 90, sweep: 35, speed: 0.5, phase: 1.0 },
  { id: 'LAB', x: 29.6, y: 3.2, z: -49.6, yaw: 125, sweep: 35, speed: 0.4, phase: 0 },
  { id: 'SRV', x: 30.4, y: 3.2, z: -38.4, yaw: -50, sweep: 30, speed: 0.45, phase: 0 },
  { id: 'E1', x: 40.65, y: 3.2, z: -30, yaw: 90, sweep: 55, speed: 0.6, phase: 0 },
  { id: 'E2', x: 35.35, y: 3.2, z: -19, yaw: -90, sweep: 55, speed: 0.6, phase: Math.PI },
  { id: 'E3', x: 40.4, y: 3.2, z: -8.4, yaw: 15, sweep: 30, speed: 0.5, phase: 1.5 },
  { id: 'X1', x: 30, y: 3.8, z: -7.6, yaw: -135, sweep: 35, speed: 0.45, phase: 0, range: 14 },
];

// 읽을 수 있는 물건 (kind: clue = 비밀번호 단서, lore = 배경 이야기)
export const READABLES = [
  { id: 'lobbyNotice', name: '방문객 안내문', kind: 'lore', x: -6.6, y: 1.16, z: 4.35 },
  { id: 'echoMemo', name: '내부 메모', kind: 'lore', x: 12.5, y: 1.33, z: -27.1 },
  { id: 'labPoster', name: '보안 수칙 포스터', kind: 'lore', x: 14.22, y: 1.7, z: -40.5 },
  { id: 'postit', name: '포스트잇', kind: 'clue', x: 16.75, y: 1.12, z: -38.86 },
  { id: 'idcard', name: '사원증', kind: 'clue', x: 16.4, y: 0.795, z: -43.75 },
  { id: 'whiteboard', name: '실험 현황판', kind: 'clue', x: 22, y: 1.7, z: -49.76 },
];

// 상호작용 지점
export const POINTS = {
  gatePanel: { x: 2.6, y: 1.3, z: 0.25 },
  labTerminal: { x: 28.85, y: 1.2, z: -40 },
  serverConsole: { x: 40.6, y: 1.3, z: -44 },
  beacon: { x: 44.5, z: 3.5, radius: 2.2 },
};

// 단계별 시작(체크포인트) 위치
export const SPAWNS = [
  { x: 0, z: 11.5, yaw: 0 },        // 0: 로비
  { x: 0, z: -2.0, yaw: 0 },        // 1: 복도 A 입구
  { x: 21.2, z: -36, yaw: 0 },      // 2: 연구실 입구
  { x: 27.4, z: -42, yaw: -90 },    // 3: 서버실 문 앞
  { x: 31.6, z: -43.8, yaw: -90 },  // 4: 서버실 안
  { x: 38, z: -40, yaw: 180 },      // 5: 비상 통로 문 앞
];

// 간판
export const SIGNS = [
  { text: 'NEXUS', x: 0, y: 3.15, z: 0.21, face: 'S', w: 4.0, h: 0.7, color: '#00e5ff' },
  { text: 'RESEARCH WING', x: 0, y: 3.15, z: -0.21, face: 'N', w: 2.6, h: 0.5, color: '#9fc4ff' },
  { text: 'LAB-07 ▶', x: 0, y: 2.6, z: -33.79, face: 'S', w: 1.8, h: 0.45, color: '#9fc4ff' },
  { text: 'PROJECT ECHO', x: 22, y: 3.1, z: -49.79, face: 'S', w: 3.0, h: 0.55, color: '#ff2bd6' },
  { text: 'EMERGENCY EXIT', x: 38, y: 3.15, z: -8.21, face: 'N', w: 2.4, h: 0.45, color: '#39ff88' },
  { text: 'NEXUS CORP.', x: 38, y: 6.6, z: -7.79, face: 'S', w: 7, h: 1.4, color: '#00e5ff' },
  { text: 'LOADING DOCK', x: 30.5, y: 3.0, z: -7.79, face: 'S', w: 3.2, h: 0.6, color: '#ffd23f' },
];
