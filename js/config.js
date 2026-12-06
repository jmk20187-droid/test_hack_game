// =========================================================
// 게임 전체 수치 설정 — 난이도 조절은 이 파일에서 하면 됩니다.
// =========================================================
export const CONFIG = {
  render: {
    maxPixelRatio: 1.5,
    fov: 72,
    background: 0x04060b,
    fogNear: 10,
    fogFar: 60,
  },

  world: {
    wallHeight: 3.6,
    wallThickness: 0.4,
    doorHeight: 2.7,
  },

  player: {
    radius: 0.35,
    eyeStand: 1.62,
    eyeCrouch: 1.0,
    walkSpeed: 3.6,
    sprintSpeed: 6.2,
    crouchSpeed: 1.8,
    accel: 12,
    mouseSensitivity: 0.0022,
    jumpHeight: 1.45,   // 점프 최고 높이(m) — 상자(1.3m) 위에 올라갈 수 있는 정도
    gravity: 22,
    stepHeight: 0.35,   // 점프 없이 걸어서 올라가는 턱 높이
    ceilingClear: 3.45, // 실내에서 눈높이 최대값 (천장 3.6m)
  },

  // 보안 카메라 기본값 (level.js 에서 카메라별로 덮어쓸 수 있음)
  camera: {
    range: 12,          // 감지 거리(m)
    rangeScale: 0.75,   // 모든 카메라 감지 거리 배율 (원래 대비 0.25 축소)
    halfAngleDeg: 21,   // 시야각의 절반
    pitchDeg: 28,       // 아래로 기울어진 각도
    lockdownSpeedMul: 1.6, // 데이터 확보 후 회전 속도 배율
  },

  // 경보 수치
  alarm: {
    max: 100,
    baseRate: 27,       // 감지 중 초당 증가량(기본) — 처음 값(18)의 1.5배
    closeBonus: 30,     // 카메라에 가까울수록 추가되는 증가량 — 처음 값(20)의 1.5배
    crouchMul: 0.6,     // 앉아 있으면 증가량 감소
    lockdownMul: 1.3,   // 경계 강화 상태 증가량 배율
    decayDelay: 2.5,    // 감지가 끊긴 뒤 감소 시작까지(초)
    decayRate: 4,       // 초당 감소량
  },

  interact: {
    range: 2.4,
    maxAngleDeg: 38,
  },

  gateHackTime: 2.5,    // 로비 게이트 패널 우회 시간(초, E 길게)

  hack: {
    digits: 4,
    maxAttempts: 5,     // 해킹 미니게임 시도 횟수
    failPenalty: 35,    // 시도 횟수 소진 시 경보 증가량
    lockoutTime: 6,     // 시도 횟수 소진 후 단말기 잠금 시간(초)
  },

  server: {
    downloadTime: 12,   // 증거 데이터 다운로드 시간(초)
    range: 3.2,         // 콘솔에서 이 거리 안에 있어야 다운로드 진행
    traceRate: 1.5,     // 다운로드 중 서버 추적으로 초당 오르는 경보
  },

  // 다운로드 중 방화벽 우회 퍼즐 (노드 점등 순서 기억)
  firewall: {
    triggers: [0.4, 0.75], // 다운로드가 이 진행률에 도달하면 방화벽 발동
    baseLength: 4,         // 첫 방화벽 패턴 길이 (다음 방화벽은 +1)
    flashTime: 0.55,       // 노드 하나가 켜져 있는 시간(초)
    inputTime: 10,         // 입력 제한 시간(초)
    penalty: 15,           // 틀리거나 시간 초과 시 경보 증가량
  },
};

// 온라인 순위표 (Supabase). publishable 키는 브라우저 공개용이라 코드에 넣어도 됨.
// 테이블은 supabase/leaderboard.sql 로 생성
export const SUPABASE = {
  url: 'https://tcwfenfgqbvqpoxjuige.supabase.co',
  key: 'sb_publishable_EyqZfMnt4l7V_5OcJIMLGg_BsxEqoDO',
  table: 'scores',
};

export const DEG = Math.PI / 180;
