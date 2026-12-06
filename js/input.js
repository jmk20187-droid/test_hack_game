// =========================================================
// 키보드 / 마우스 입력 + 포인터 락(마우스 시점)
// =========================================================
const BLOCK_DEFAULT = new Set([
  'Tab', 'Space', 'ControlLeft', 'ControlRight',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
]);

export class Input {
  constructor(element) {
    this.element = element;
    this.keys = new Set();      // 현재 눌려 있는 키
    this.pressed = new Set();   // 이번 프레임에 새로 눌린 키
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.locked = false;
    this.dragLook = false;      // 포인터 락이 불가능한 환경: 마우스 드래그로 시점 회전
    this.mouseDown = false;
    this.lockSucceeded = false;
    this.lockErrors = 0;
    this.onLockChange = null;
    this.onLockError = null;

    window.addEventListener('keydown', (e) => {
      const tag = e.target && e.target.tagName;
      if (BLOCK_DEFAULT.has(e.code) && tag !== 'INPUT') e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    document.addEventListener('mousemove', (e) => {
      if (this.locked || (this.dragLook && this.mouseDown)) {
        this.mouseDX += e.movementX || 0;
        this.mouseDY += e.movementY || 0;
      }
    });
    window.addEventListener('mousedown', (e) => { if (e.button === 0) this.mouseDown = true; });
    window.addEventListener('mouseup', (e) => { if (e.button === 0) this.mouseDown = false; });
    document.addEventListener('contextmenu', (e) => e.preventDefault());

    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === this.element;
      if (this.locked) {
        this.lockSucceeded = true;
        this.lockErrors = 0;
      }
      this.mouseDX = this.mouseDY = 0;
      this.onLockChange && this.onLockChange(this.locked);
    });
    document.addEventListener('pointerlockerror', () => this._lockFailed());
  }

  get supportsLock() {
    return 'pointerLockElement' in document && typeof this.element.requestPointerLock === 'function';
  }

  /** 마우스 시점 조작이 가능한 상태인가 */
  get controlActive() {
    return this.locked || this.dragLook;
  }

  requestLock() {
    if (this.dragLook) {
      this.onLockChange && this.onLockChange(true);
      return;
    }
    if (!this.supportsLock) {
      this._enableDragLook();
      return;
    }
    try {
      const p = this.element.requestPointerLock();
      if (p && typeof p.catch === 'function') p.catch(() => { /* pointerlockerror 이벤트에서 처리 */ });
    } catch (e) {
      this._lockFailed();
    }
  }

  exitLock() {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  _lockFailed() {
    this.lockErrors++;
    // 한 번도 성공한 적이 없고 계속 실패하면 드래그 시점 모드로 전환
    if (!this.supportsLock || (!this.lockSucceeded && this.lockErrors >= 2)) {
      this._enableDragLook();
      return;
    }
    this.onLockError && this.onLockError();
  }

  _enableDragLook() {
    this.dragLook = true;
    this.onLockChange && this.onLockChange(true);
  }

  isDown(code) { return this.keys.has(code); }
  wasPressed(code) { return this.pressed.has(code); }

  consumeMouse() {
    const r = { dx: this.mouseDX, dy: this.mouseDY };
    this.mouseDX = 0;
    this.mouseDY = 0;
    return r;
  }

  endFrame() {
    this.pressed.clear();
  }
}
