// =========================================================
// 비밀번호 해독 미니게임 (4자리 숫자)
//  - 입력할 때마다 자리별 판정: 초록 = 숫자·위치 일치 / 노랑 = 숫자만 일치 / 회색 = 없음
//  - 시도 횟수 제한. 모두 실패하면 경보 증가 + 잠시 잠김 후 횟수 초기화
// =========================================================
import { CONFIG } from './config.js';

const $ = (id) => document.getElementById(id);

export function evaluateGuess(guess, answer) {
  const res = Array(answer.length).fill('miss');
  const left = {};
  for (let i = 0; i < answer.length; i++) {
    if (guess[i] === answer[i]) res[i] = 'hit';
    else left[answer[i]] = (left[answer[i]] || 0) + 1;
  }
  for (let i = 0; i < answer.length; i++) {
    if (res[i] !== 'hit' && left[guess[i]] > 0) {
      res[i] = 'near';
      left[guess[i]]--;
    }
  }
  return res;
}

export class HackingTerminal {
  constructor(audio) {
    this.audio = audio;
    this.isOpen = false;
    this.el = {
      screen: $('screen-hack'),
      title: $('hack-title'),
      slots: $('hack-slots'),
      attempts: $('hack-attempts'),
      keypad: $('hack-keypad'),
      message: $('hack-message'),
      history: $('hack-history'),
      clues: $('hack-clues'),
      close: $('hack-close'),
    };
    this._buildKeypad();
    this.el.close.addEventListener('click', () => this.close());
    window.addEventListener('keydown', (e) => this._onKey(e));
    this.reset();
  }

  /** 새 판 시작 시 초기화 */
  reset() {
    this.input = '';
    this.history = [];
    this.attemptsLeft = CONFIG.hack.maxAttempts;
    this.lockout = 0;
    this.successTimer = -1;
    this.solved = false;
  }

  _buildKeypad() {
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '↵'];
    for (const k of keys) {
      const b = document.createElement('button');
      b.textContent = k;
      if (k === '↵') b.className = 'enter';
      b.addEventListener('click', () => this._press(k === '⌫' ? 'Backspace' : k === '↵' ? 'Enter' : k));
      this.el.keypad.appendChild(b);
    }
  }

  /**
   * @param {object} o { password, clues:[string], onSuccess(), onPenalty(amount), onClose(), onAttempt() }
   */
  open(o) {
    this.opts = o;
    this.isOpen = true;
    this.input = '';
    this.el.screen.classList.remove('hidden');
    this._setMessage(this.lockout > 0 ? '' : '접근 코드 4자리를 입력하세요.');
    this._renderClues(o.clues);
    this._render();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.el.screen.classList.add('hidden');
    const cb = this.opts && this.opts.onClose;
    if (cb) cb(this.solved);
  }

  _onKey(e) {
    if (!this.isOpen) return;
    if (e.code === 'Escape') {
      this.close();
      return;
    }
    if (/^Digit\d$/.test(e.code)) this._press(e.code.slice(5));
    else if (/^Numpad\d$/.test(e.code)) this._press(e.code.slice(6));
    else if (e.code === 'Backspace') this._press('Backspace');
    else if (e.code === 'Enter' || e.code === 'NumpadEnter') this._press('Enter');
    e.preventDefault();
  }

  _press(k) {
    if (this.lockout > 0 || this.successTimer >= 0 || this.solved) return;
    const n = CONFIG.hack.digits;
    if (k === 'Backspace') {
      this.input = this.input.slice(0, -1);
      this.audio.play('key');
    } else if (k === 'Enter') {
      if (this.input.length === n) this._submit();
      else {
        this._setMessage(`${n}자리를 모두 입력하세요.`, true);
        this.audio.play('hackBad');
      }
    } else if (this.input.length < n) {
      this.input += k;
      this.audio.play('key');
    }
    this._render();
  }

  _submit() {
    const guess = this.input;
    const answer = this.opts.password;
    const fb = evaluateGuess(guess, answer);
    this.history.push({ guess, fb });
    this.input = '';
    this.opts.onAttempt && this.opts.onAttempt();

    if (guess === answer) {
      this.solved = true;
      this.successTimer = 1.4;
      this.el.title.textContent = 'ACCESS GRANTED';
      this.el.title.className = 'term-title granted';
      this._setMessage('인증 성공! 서버실 출입문 잠금이 해제됩니다.');
      this.audio.play('hackOk');
      return;
    }

    this.attemptsLeft--;
    this.audio.play('hackBad');
    if (this.attemptsLeft <= 0) {
      this.lockout = CONFIG.hack.lockoutTime;
      this.el.title.textContent = 'INTRUSION DETECTED';
      this.el.title.className = 'term-title denied';
      this._setMessage(`보안 경고! 침입 시도가 감지되었습니다. 경보 +${CONFIG.hack.failPenalty}`, true);
      this.audio.play('denied');
      this.opts.onPenalty && this.opts.onPenalty(CONFIG.hack.failPenalty);
    } else {
      const hits = fb.filter((x) => x === 'hit').length;
      this._setMessage(`접근 거부 — 위치까지 맞은 숫자 ${hits}개. 남은 시도 ${this.attemptsLeft}회`, true);
    }
  }

  /** 게임 루프에서 호출 (잠금 타이머 / 성공 연출) */
  update(dt) {
    if (!this.isOpen) return;
    if (this.successTimer >= 0) {
      this.successTimer -= dt;
      if (this.successTimer < 0) {
        const cb = this.opts.onSuccess;
        this.close();
        cb && cb();
      }
      return;
    }
    if (this.lockout > 0) {
      this.lockout -= dt;
      if (this.lockout <= 0) {
        this.lockout = 0;
        this.attemptsLeft = CONFIG.hack.maxAttempts;
        this._setMessage('단말기 잠금 해제. 다시 시도할 수 있습니다.');
      } else {
        this._setMessage(`단말기 잠김... ${this.lockout.toFixed(1)}초`, true);
      }
      this._render();
    }
  }

  _setMessage(text, err = false) {
    this.el.message.textContent = text;
    this.el.message.className = err ? 'err' : '';
  }

  _render() {
    const n = CONFIG.hack.digits;
    if (!this.solved && this.lockout <= 0) {
      this.el.title.textContent = 'ACCESS CODE REQUIRED';
      this.el.title.className = 'term-title';
    }
    let slots = '';
    for (let i = 0; i < n; i++) {
      slots += `<div class="slot${i === this.input.length ? ' cursor' : ''}">${this.input[i] || ''}</div>`;
    }
    this.el.slots.innerHTML = slots;

    let pips = '';
    for (let i = 0; i < CONFIG.hack.maxAttempts; i++) pips += `<span class="pip ${i < this.attemptsLeft ? 'left' : 'used'}"></span>`;
    this.el.attempts.innerHTML = `남은 시도 ${pips}`;

    this.el.history.innerHTML = this.history.length
      ? this.history.map((h, i) => `<div class="hist-row"><span class="n">#${i + 1}</span>${
        [...h.guess].map((c, k) => `<span class="digit ${h.fb[k]}">${c}</span>`).join('')}</div>`).join('')
      : '<div class="dim small">아직 입력 기록이 없습니다.</div>';
    this.el.history.scrollTop = this.el.history.scrollHeight;
  }

  _renderClues(clues) {
    this.el.clues.innerHTML = clues.length
      ? clues.map((c) => `<div class="c">${c}</div>`).join('')
      : '<div class="none">수집한 단서가 없습니다. 연구실을 조사해보세요. (노란 ◆ 표시)</div>';
  }
}
