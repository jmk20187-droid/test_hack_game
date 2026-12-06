// =========================================================
// HUD / 화면(타이틀·일시정지·결과) DOM 제어
// =========================================================
const $ = (id) => document.getElementById(id);

export function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export class UI {
  constructor() {
    this.el = {
      hud: $('hud'),
      objStep: $('objective-step'),
      objTitle: $('objective-title'),
      objDesc: $('objective-desc'),
      objSub: $('objective-sub'),
      alarmPanel: $('alarm-panel'),
      alarmValue: $('alarm-value'),
      alarmFill: $('alarm-fill'),
      detect: $('detect-status'),
      zone: $('zone-name'),
      stance: $('stance'),
      timer: $('timer'),
      crosshair: $('crosshair'),
      prompt: $('interact-prompt'),
      progress: $('progress-box'),
      progressLabel: $('progress-label'),
      progressFill: $('progress-fill'),
      log: $('message-log'),
      clue: $('clue-popup'),
      clueTitle: $('clue-title'),
      clueBody: $('clue-body'),
      notes: $('notes-panel'),
      notesList: $('notes-list'),
      waypoint: $('waypoint'),
      wpDist: $('wp-dist'),
      vignette: $('vignette'),
      lockdown: $('lockdown-flash'),
    };
    this.screens = {
      title: $('screen-title'),
      pause: $('screen-pause'),
      resume: $('screen-resume'),
      hack: $('screen-hack'),
      result: $('screen-result'),
      loading: $('screen-loading'),
    };
    this.cache = {};
  }

  // 같은 값이면 DOM 을 건드리지 않도록 캐시
  _set(key, value, fn) {
    if (this.cache[key] === value) return;
    this.cache[key] = value;
    fn(value);
  }

  show(name) { this.screens[name].classList.remove('hidden'); }
  hide(name) { this.screens[name].classList.add('hidden'); }
  hideAllScreens() { for (const k in this.screens) this.screens[k].classList.add('hidden'); }
  setHUD(v) { this.el.hud.classList.toggle('hidden', !v); }

  setObjective(step, title, desc) {
    this.el.objStep.textContent = step;
    this.el.objTitle.textContent = title;
    this.el.objDesc.textContent = desc;
    this.el.objSub.textContent = '';
    this.cache.objSub = '';
  }

  setObjectiveSub(text) {
    this._set('objSub', text, (v) => { this.el.objSub.textContent = v; });
  }

  setAlarm(value, max, seen) {
    const v = Math.round(value);
    this._set('alarmV', v, () => {
      this.el.alarmValue.textContent = v;
      const pct = Math.min(100, (value / max) * 100);
      this.el.alarmFill.style.width = pct + '%';
      this.el.alarmFill.style.background = pct < 40 ? 'var(--cyan)' : pct < 70 ? 'var(--yellow)' : 'var(--red)';
      this.el.alarmPanel.classList.toggle('warn', pct >= 40 && pct < 70);
      this.el.alarmPanel.classList.toggle('danger', pct >= 70);
    });
    this._set('seen', seen, () => {
      this.el.detect.textContent = seen ? '▲ 감지됨! 시야에서 벗어나세요' : '● 미감지';
      this.el.detect.classList.toggle('seen', seen);
    });
  }

  setPrompt(text, locked = false) {
    this._set('prompt', text + '|' + locked, () => {
      if (!text) {
        this.el.prompt.classList.add('hidden');
      } else {
        this.el.prompt.textContent = text;
        this.el.prompt.classList.remove('hidden');
        this.el.prompt.classList.toggle('locked', locked);
      }
      this.el.crosshair.classList.toggle('active', !!text);
    });
  }

  setProgress(label, pct = 0, paused = false) {
    if (label === null) {
      this._set('progress', null, () => this.el.progress.classList.add('hidden'));
      return;
    }
    this._set('progress', label + Math.round(pct * 100) + paused, () => {
      this.el.progress.classList.remove('hidden');
      this.el.progress.classList.toggle('paused', paused);
      this.el.progressLabel.textContent = label;
      this.el.progressFill.style.width = Math.round(pct * 100) + '%';
    });
  }

  setZone(name) { this._set('zone', name, (v) => { this.el.zone.textContent = v ? '◈ ' + v : ''; }); }
  setStance(text) { this._set('stance', text, (v) => { this.el.stance.textContent = v; }); }
  setTimer(sec) { this._set('timer', Math.floor(sec), () => { this.el.timer.textContent = '⏱ ' + formatTime(sec); }); }

  message(text, type = 'info', duration = 3.4) {
    const div = document.createElement('div');
    div.className = 'msg ' + type;
    div.textContent = text;
    this.el.log.appendChild(div);
    while (this.el.log.children.length > 4) this.el.log.removeChild(this.el.log.firstChild);
    setTimeout(() => div.classList.add('fade'), duration * 1000);
    setTimeout(() => div.remove(), duration * 1000 + 600);
  }

  clearMessages() { this.el.log.innerHTML = ''; }

  showClue(title, html, lore = false) {
    this.el.clueTitle.textContent = title;
    this.el.clueBody.innerHTML = html;
    this.el.clue.classList.toggle('lore', lore);
    this.el.clue.classList.remove('hidden');
  }

  hideClue() { this.el.clue.classList.add('hidden'); }
  get clueVisible() { return !this.el.clue.classList.contains('hidden'); }

  setNotes(html) { this.el.notesList.innerHTML = html; }
  toggleNotes(force) { this.el.notes.classList.toggle('hidden', force === undefined ? undefined : !force); }
  get notesVisible() { return !this.el.notes.classList.contains('hidden'); }

  setWaypoint(visible, x = 0, y = 0, dist = 0, edge = false) {
    const wp = this.el.waypoint;
    if (!visible) {
      this._set('wpVis', false, () => { wp.style.display = 'none'; });
      return;
    }
    this._set('wpVis', true, () => { wp.style.display = 'block'; });
    wp.style.left = x + 'px';
    wp.style.top = y + 'px';
    this._set('wpEdge', edge, (v) => wp.classList.toggle('edge', v));
    this._set('wpDist', Math.round(dist), (v) => { this.el.wpDist.textContent = v + 'm'; });
  }

  setVignette(a) { this._set('vig', Math.round(a * 50) / 50, (v) => { this.el.vignette.style.opacity = v; }); }
  setLockdownFlash(on) { this._set('lock', on, (v) => this.el.lockdown.classList.toggle('on', v)); }

  resetHUD() {
    this.cache = {};
    this.clearMessages();
    this.hideClue();
    this.toggleNotes(false);
    this.setPrompt(null);
    this.setProgress(null);
    this.setVignette(0);
    this.setLockdownFlash(false);
  }
}
