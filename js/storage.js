// =========================================================
// 브라우저 localStorage 저장 (회원가입/DB 없이 진행 상황만 보관)
//  - 최고 기록, 클리어/실패 횟수, 설정, 체크포인트
// =========================================================
const KEY = 'cyber-infiltration-save-v1';

function defaults() {
  return {
    bestTime: null,
    bestRank: null,
    clears: 0,
    fails: 0,
    settings: { sensitivity: 1, volume: 0.6 },
    checkpoint: null,
  };
}

export const Storage = {
  data: defaults(),

  load() {
    try {
      const raw = localStorage.getItem(KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      const base = defaults();
      this.data = Object.assign(base, parsed);
      this.data.settings = Object.assign(defaults().settings, parsed.settings || {});
    } catch (e) {
      this.data = defaults();
    }
    return this.data;
  },

  save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch (e) {
      /* 저장 불가 환경(시크릿 모드 등)은 무시 */
    }
  },

  setCheckpoint(cp) {
    this.data.checkpoint = cp;
    this.save();
  },

  clearCheckpoint() {
    this.data.checkpoint = null;
    this.save();
  },

  recordClear(time, rank) {
    this.data.clears++;
    const isBest = this.data.bestTime === null || time < this.data.bestTime;
    if (isBest) {
      this.data.bestTime = time;
      this.data.bestRank = rank;
    }
    this.data.checkpoint = null;
    this.save();
    return isBest;
  },

  recordFail() {
    this.data.fails++;
    this.save();
  },
};
