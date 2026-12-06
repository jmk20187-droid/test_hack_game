// =========================================================
// 임무(퀘스트) 진행 상태 + 매 판 바뀌는 비밀번호와 단서 내용
// =========================================================
export const STAGES = [
  { title: '건물 내부로 잠입', desc: '로비 보안 게이트 옆 제어 패널을 우회(E 길게)해 내부로 진입하라.' },
  { title: '연구실 도착', desc: '복도의 보안 카메라를 피해 연구실 LAB-07 에 도착하라.' },
  { title: '비밀번호 해독', desc: '연구실의 단서를 모아 보안 단말기의 비밀번호를 해독하라.' },
  { title: '서버실 진입', desc: '잠금이 풀린 서버실로 진입하라.' },
  { title: '증거 데이터 확보', desc: '메인 서버에 접속해 개인정보 불법 수집 증거를 다운로드하라. 도중에 방화벽이 나타나면 우회해야 한다.' },
  { title: '탈출', desc: '경계가 강화되었다! 비상 통로를 지나 하역장 탈출 지점으로 이동하라.' },
];

export const CLUE_IDS = ['postit', 'idcard', 'whiteboard'];

const pad2 = (n) => String(n).padStart(2, '0');
const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

export class Mission {
  constructor() {
    this.newRun();
  }

  /** 새 판: 비밀번호와 단서 생성 */
  newRun() {
    const month = rand(1, 12);
    const day = rand(1, 28);
    const exp = rand(10, 99);
    let done = rand(10, 99);
    while (done === exp) done = rand(10, 99);
    let hold = rand(10, 99);
    while (hold === exp || hold === done) hold = rand(10, 99);
    this.data = { month, day, exp, done, hold, empNo: rand(1000, 9999) };
    this._resetProgress();
  }

  _resetProgress() {
    this.stage = 0;
    this.read = new Set();
    this.elapsed = 0;
    this.detections = 0;
    this.peakAlarm = 0;
    this.hackAttempts = 0;
    this.downloadProgress = 0;
    this.downloading = false;
    this.firewalls = 0; // 통과한 방화벽 수
  }

  get password() {
    return pad2(this.data.month) + pad2(this.data.exp);
  }

  get cluesFound() {
    return CLUE_IDS.filter((id) => this.read.has(id)).length;
  }

  toCheckpoint() {
    return {
      stage: this.stage,
      data: this.data,
      read: [...this.read],
      elapsed: this.elapsed,
      detections: this.detections,
      peakAlarm: this.peakAlarm,
      hackAttempts: this.hackAttempts,
    };
  }

  fromCheckpoint(cp) {
    this._resetProgress();
    this.data = cp.data;
    this.stage = cp.stage;
    this.read = new Set(cp.read || []);
    this.elapsed = cp.elapsed || 0;
    this.detections = cp.detections || 0;
    this.peakAlarm = cp.peakAlarm || 0;
    this.hackAttempts = cp.hackAttempts || 0;
  }

  /** 화이트보드에 표시할 줄 */
  whiteboardLines() {
    const d = this.data;
    return [
      'PROJECT ECHO — LAB-07 실험 현황',
      `EXP #${d.done}  안면인식 데이터 매칭 ······ 완료 ✔`,
      `EXP #${d.exp}  위치정보 실시간 추적 ······ 진행 중 ▶`,
      `EXP #${d.hold}  음성비서 녹음 분석 ········ 보류 ■`,
    ];
  }

  /** 읽을거리 내용: { title, html, summary(해킹 화면용) } */
  readable(id) {
    const d = this.data;
    switch (id) {
      case 'postit':
        return {
          title: '포스트잇 메모',
          html: '단말기 비번 또 바뀜... 이번엔 안 까먹게 적어둠!<br><br>'
            + '<b>앞 2자리</b> = 내 생일의 <b>\'월\'</b><br>'
            + '<b>뒤 2자리</b> = 지금 <u>진행 중</u>인 실험 번호<br><br>— 민준',
          summary: '[포스트잇] 앞 2자리 = 민준 생일의 \'월\' / 뒤 2자리 = 진행 중인 실험 번호',
        };
      case 'idcard':
        return {
          title: '사원증',
          html: '<b>NEXUS CORPORATION</b><br>연구원 <b>김민준</b><br>데이터분석팀 · LAB-07<br>'
            + `생년월일: 1990.${pad2(d.month)}.${pad2(d.day)}<br>사번: NX-${d.empNo}`,
          summary: `[사원증] 김민준 · 생년월일 1990.${pad2(d.month)}.${pad2(d.day)}`,
        };
      case 'whiteboard':
        return {
          title: 'LAB-07 실험 현황판',
          html: `EXP #${d.done} 안면인식 데이터 매칭 — 완료<br>`
            + `<b>EXP #${d.exp} 위치정보 실시간 추적 — 진행 중</b><br>`
            + `EXP #${d.hold} 음성비서 녹음 분석 — 보류`,
          summary: `[현황판] 진행 중: EXP #${d.exp} (완료 #${d.done}, 보류 #${d.hold})`,
        };
      case 'lobbyNotice':
        return {
          title: '방문객 안내문',
          html: 'NEXUS 본사는 22:00 이후 <b>야간 보안 모드</b>로 운영됩니다.<br>'
            + '모든 출입은 보안 게이트 인증이 필요하며, 보안 카메라가 24시간 녹화 중입니다.<br><br>'
            + '<i>※ 게이트 제어 패널 인증 모듈 점검 중 — 일시적 오류 발생 가능</i>',
        };
      case 'echoMemo':
        return {
          title: '내부 메모 — 대외비',
          html: '<b>Project ECHO 2단계</b><br>'
            + '· 사용자 동의 없이 위치·음성 데이터 수집 범위 확대<br>'
            + '· 외부 파트너사 데이터 판매 계약 체결 완료<br>'
            + '· 원본 데이터는 <b>서버실 메인 서버</b>에만 보관<br><br>외부 유출 절대 금지.',
        };
      case 'labPoster':
        return {
          title: '보안 수칙 포스터',
          html: '1. 단말기 비밀번호는 <b>매월 변경</b>된다.<br>2. 비밀번호를 <b>메모하지 마시오!</b><br>3. 사원증은 항상 패용할 것.<br><br>— NEXUS 보안팀',
        };
      default:
        return { title: '', html: '' };
    }
  }
}
