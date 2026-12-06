// =========================================================
// 방화벽 우회 퍼즐 — 데이터 다운로드 도중 발동
//  1) 3x3 보안 노드가 정해진 순서로 깜빡인다 (패턴 수신)
//  2) 플레이어가 같은 순서로 노드를 입력한다 (제한 시간 있음)
//  틀리거나 시간 초과 → 경보 증가 후 새 패턴으로 재도전
// =========================================================
import { CONFIG } from './config.js';

const $ = (id) => document.getElementById(id);
// 숫자키 → 노드 번호(0~8, 위 왼쪽부터). 키패드 배열과 같게: 7 8 9 / 4 5 6 / 1 2 3
const KEY_TO_NODE = { 7: 0, 8: 1, 9: 2, 4: 3, 5: 4, 6: 5, 1: 6, 2: 7, 3: 8 };
const NODE_NAMES = ['NODE-A', 'NODE-B', 'NODE-C', 'NODE-D', 'CORE', 'NODE-E', 'NODE-F', 'NODE-G', 'NODE-H'];

export class FirewallPuzzle {
  constructor(audio) {
    this.audio = audio;
    this.isOpen = false;
    this.el = {
      screen: $('screen-firewall'),
      round: $('fw-round'),
      title: $('fw-title'),
      grid: $('fw-grid'),
      input: $('fw-input'),
      timer: $('fw-timer-fill'),
      message: $('fw-message'),
    };
    this.nodes = [];
    for (let i = 0; i < 9; i++) {
      const b = document.createElement('button');
      b.className = 'fw-node';
      b.textContent = NODE_NAMES[i];
      b.addEventListener('click', () => this._pick(i));
      this.el.grid.appendChild(b);
      this.nodes.push(b);
    }
    window.addEventListener('keydown', (e) => {
      if (!this.isOpen) return;
      const m = e.code.match(/^(?:Digit|Numpad)([1-9])$/);
      if (m) {
        this._pick(KEY_TO_NODE[m[1]]);
        e.preventDefault();
      }
    });
  }

  /**
   * @param {object} o { round, totalRounds, length, onPenalty(amount), onSuccess() }
   */
  open(o) {
    this.opts = o;
    this.isOpen = true;
    this.el.screen.classList.remove('hidden');
    this.el.round.textContent = `방화벽 ${o.round}/${o.totalRounds}`;
    this.audio.play('denied');
    this._newPattern(1.0);
  }

  close() {
    this.isOpen = false;
    this.el.screen.classList.add('hidden');
  }

  _newPattern(delay) {
    const n = this.opts.length;
    this.sequence = [];
    while (this.sequence.length < n) {
      const k = Math.floor(Math.random() * 9);
      if (k !== this.sequence[this.sequence.length - 1]) this.sequence.push(k); // 같은 노드 연속 금지
    }
    this.phase = 'show';
    this.timer = -delay;     // 시작 전 대기
    this.inputPos = 0;
    this.doneTimer = 0;
    this.lastFlash = -1;
    this._clearNodes();
    this.el.grid.classList.add('locked');
    this.el.title.textContent = 'FIREWALL DETECTED';
    this.el.title.className = 'term-title denied';
    this._setMessage('보안 패턴 수신 중... 순서를 기억하라');
    this._renderInput();
    this.el.timer.style.width = '100%';
  }

  _clearNodes() {
    for (const b of this.nodes) b.classList.remove('flash', 'ok', 'bad');
  }

  _pick(i) {
    if (!this.isOpen || this.phase !== 'input') return;
    const node = this.nodes[i];
    if (i === this.sequence[this.inputPos]) {
      this.inputPos++;
      this.audio.play('key');
      node.classList.add('ok');
      setTimeout(() => node.classList.remove('ok'), 180);
      this._renderInput();
      if (this.inputPos >= this.sequence.length) {
        this.phase = 'done';
        this.doneTimer = 1.1;
        this.el.title.textContent = 'FIREWALL BYPASSED';
        this.el.title.className = 'term-title granted';
        this._setMessage('방화벽 우회 성공! 다운로드를 재개합니다.', 'ok');
        this.audio.play('hackOk');
      }
    } else {
      node.classList.add('bad');
      this._fail('잘못된 노드!');
    }
  }

  _fail(reason) {
    const p = CONFIG.firewall.penalty;
    this.phase = 'fail';
    this.doneTimer = 1.3;
    this.el.grid.classList.add('locked');
    this.audio.play('hackBad');
    this._setMessage(`${reason} 침입 흔적 발생 — 경보 +${p}. 새 패턴을 수신합니다.`, 'err');
    if (this.opts.onPenalty) this.opts.onPenalty(p);
  }

  /** 게임 루프에서 호출 */
  update(dt) {
    if (!this.isOpen) return;
    const F = CONFIG.firewall;

    if (this.phase === 'show') {
      this.timer += dt;
      const slot = F.flashTime + 0.2;
      const idx = Math.floor(this.timer / slot);
      const inFlash = this.timer >= 0 && this.timer % slot < F.flashTime;
      this._clearNodes();
      if (this.timer >= 0 && idx < this.sequence.length) {
        if (inFlash) {
          this.nodes[this.sequence[idx]].classList.add('flash');
          if (idx !== this.lastFlash) {
            this.lastFlash = idx;
            this.audio.tone(500 + this.sequence[idx] * 60, 0.25, { type: 'triangle', vol: 0.1 });
          }
        }
      } else if (this.timer >= 0) {
        this.phase = 'input';
        this.lastFlash = -1;
        this.inputLeft = F.inputTime;
        this.el.grid.classList.remove('locked');
        this.el.title.textContent = 'ENTER SEQUENCE';
        this.el.title.className = 'term-title';
        this._setMessage(`같은 순서로 ${this.sequence.length}개의 노드를 입력하라`);
      }
    } else if (this.phase === 'input') {
      this.inputLeft -= dt;
      this.el.timer.style.width = Math.max(0, (this.inputLeft / F.inputTime) * 100) + '%';
      if (this.inputLeft <= 0) this._fail('시간 초과!');
    } else if (this.phase === 'fail') {
      this.doneTimer -= dt;
      if (this.doneTimer <= 0 && this.isOpen) this._newPattern(0.4);
    } else if (this.phase === 'done') {
      this.doneTimer -= dt;
      if (this.doneTimer <= 0) {
        this.close();
        if (this.opts.onSuccess) this.opts.onSuccess();
      }
    }
  }

  _renderInput() {
    const n = this.sequence.length;
    this.el.input.textContent = '●'.repeat(this.inputPos) + '○'.repeat(n - this.inputPos);
  }

  _setMessage(text, kind = '') {
    this.el.message.textContent = text;
    this.el.message.className = kind;
  }
}
