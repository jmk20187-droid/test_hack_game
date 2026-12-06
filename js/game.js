// =========================================================
// 게임 본체 — 상태 관리(타이틀/플레이/해킹/일시정지/결과)와 각 시스템 연결
// =========================================================
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { Storage } from './storage.js';
import { Input } from './input.js';
import { CollisionWorld } from './collision.js';
import { createMaterials } from './textures.js';
import { World } from './world.js';
import { Player } from './player.js';
import { UI, formatTime } from './ui.js';
import { SecuritySystem } from './security.js';
import { Alarm } from './alarm.js';
import { InteractionSystem } from './interaction.js';
import { AudioFX } from './audio.js';
import { HackingTerminal } from './hacking.js';
import { FirewallPuzzle } from './firewall.js';
import { fetchTop, submitScore, escapeHTML } from './leaderboard.js';
import { Mission, STAGES, CLUE_IDS } from './mission.js';
import { SPAWNS, CAMERAS, READABLES, POINTS } from './level.js';

const ACTIVE_STATES = new Set(['playing', 'paused', 'resume', 'hacking', 'firewall']);

export class Game {
  constructor(root, assets = null) {
    this.save = Storage.load();
    this.assets = assets;

    // 렌더러 / 씬 / 카메라
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, CONFIG.render.maxPixelRatio));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    root.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(CONFIG.render.fov, window.innerWidth / window.innerHeight, 0.05, 400);

    // 시스템
    this.collision = new CollisionWorld();
    this.mats = createMaterials();
    this.world = new World(this.scene, this.collision, this.mats, assets);
    this.input = new Input(this.renderer.domElement);
    this.player = new Player(this.camera, this.collision, this.input);
    this.security = new SecuritySystem(this.scene, this.collision, CAMERAS);
    this.alarm = new Alarm();
    this.interactions = new InteractionSystem();
    this.audio = new AudioFX();
    this.hacking = new HackingTerminal(this.audio);
    this.firewall = new FirewallPuzzle(this.audio);
    this.mission = new Mission();
    this.ui = new UI();

    this.player.sensitivity = this.save.settings.sensitivity;
    this.audio.setVolume(this.save.settings.volume);
    this.player.isIndoor = (x, z) => {
      const r = this.world.roomAt(x, z);
      return !r || !r.outdoor;
    };
    this.player.onJump = () => this.audio.play('jump');
    this.player.onLand = () => this.audio.play('land');
    this.player.onStep = (kind) => this.audio.play(kind === 'run' ? 'stepRun' : kind === 'sneak' ? 'stepSneak' : 'step');

    this.state = 'title';
    this.time = 0;
    this.topView = false;
    this.lastDetectMsg = -99;
    this.cluePos = null;
    this._v1 = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this._v3 = new THREE.Vector3();

    this._registerInteractables();
    this._setupTopView();
    this._bindUI();

    this.input.onLockChange = (locked) => this._onLockChange(locked);
    this.input.onLockError = () => {
      document.getElementById('resume-note').textContent = '마우스 잠금 실패 — 잠시 후 다시 클릭하세요';
    };
    window.addEventListener('resize', () => this._onResize());
    window.addEventListener('beforeunload', (e) => {
      // Ctrl+W 등으로 실수로 탭을 닫는 것 방지
      if (ACTIVE_STATES.has(this.state)) {
        e.preventDefault();
        e.returnValue = '';
      }
    });

    this.ui.hide('loading');
    this._showTitle();
  }

  // ============================================================ 상호작용 대상 등록
  _registerInteractables() {
    const add = (o) => this.interactions.add(o);
    const D = this.world.doors;
    const M = this.mission;
    const v = (p) => new THREE.Vector3(p.x, p.y, p.z);

    // 로비 게이트 제어 패널 (E 길게)
    add({
      id: 'gatePanel',
      pos: v(POINTS.gatePanel),
      enabled: () => D.gate.locked,
      prompt: () => '[E 길게 누르기] 게이트 제어 패널 우회',
      hold: CONFIG.gateHackTime,
      holdLabel: '인증 모듈 우회 중...',
      onComplete: () => {
        D.gate.setLocked(false);
        D.gate.open();
        this.world.setGatePanel(true);
        this.audio.play('hackOk');
        this.audio.play('door');
        this.ui.message('보안 게이트 우회 성공 — 내부로 진입하라', 'ok');
      },
    });

    // 문
    const lockedMsg = {
      gate: '게이트가 잠겨 있다. 오른쪽 제어 패널을 우회하자.',
      server: '서버실 잠김 — 연구실 보안 단말기에서 해제해야 한다.',
      emergency: '비상 통로 잠김 — 서버 데이터를 확보하면 열릴 것이다.',
    };
    for (const id in D) {
      const door = D[id];
      add({
        id: 'door-' + id,
        pos: door.position,
        range: 2.6,
        enabled: () => !door.isOpen,
        locked: () => door.locked,
        prompt: () => (door.locked ? `🔒 ${door.def.label} — 잠김` : `[E] ${door.def.label} 문 열기`),
        onPress: () => {
          if (door.locked) {
            this.audio.play('denied');
            this.ui.message(lockedMsg[id] || '잠겨 있다.', 'warn');
          } else if (door.open()) {
            this.audio.play('door');
          }
        },
      });
    }

    // 단서 / 읽을거리
    for (const r of READABLES) {
      add({
        id: 'read-' + r.id,
        pos: new THREE.Vector3(r.x, r.y, r.z),
        range: r.id === 'whiteboard' ? 3.2 : 2.2,
        enabled: () => true,
        prompt: () => `[E] ${r.name} 살펴보기`,
        onPress: () => this.readItem(r.id),
      });
    }

    // 연구실 보안 단말기
    add({
      id: 'labTerminal',
      pos: v(POINTS.labTerminal),
      enabled: () => M.stage <= 2,
      prompt: () => (M.stage < 2 ? '보안 단말기' : '[E] 보안 단말기 해킹'),
      onPress: () => this.openHacking(),
    });

    // 메인 서버 콘솔
    add({
      id: 'serverConsole',
      pos: v(POINTS.serverConsole),
      range: 2.6,
      enabled: () => M.stage === 4 && !M.downloading,
      prompt: () => '[E] 메인 서버 접속 — 증거 데이터 다운로드',
      onPress: () => this.startDownload(),
    });
  }

  // ============================================================ UI 바인딩
  _bindUI() {
    const on = (id, fn) => document.getElementById(id).addEventListener('click', () => {
      this.audio.init();
      this.audio.play('click');
      fn();
    });
    on('btn-new', () => this.newGame());
    on('btn-continue', () => this.continueGame());
    on('btn-resume', () => this.resume());
    on('btn-retry-cp', () => this.restartFromCheckpoint());
    on('btn-to-title', () => this._showTitle());
    document.getElementById('screen-resume').addEventListener('click', () => this.resume());
    document.getElementById('result-submit').addEventListener('submit', (e) => {
      e.preventDefault();
      this._submitResult();
    });

    const sens = document.getElementById('opt-sens');
    const vol = document.getElementById('opt-vol');
    sens.value = this.save.settings.sensitivity;
    vol.value = this.save.settings.volume;
    const showVals = () => {
      document.getElementById('opt-sens-val').textContent = Number(sens.value).toFixed(1);
      document.getElementById('opt-vol-val').textContent = Math.round(vol.value * 100) + '%';
    };
    showVals();
    sens.addEventListener('input', () => {
      this.save.settings.sensitivity = Number(sens.value);
      this.player.sensitivity = Number(sens.value);
      showVals();
      Storage.save();
    });
    vol.addEventListener('input', () => {
      this.save.settings.volume = Number(vol.value);
      this.audio.setVolume(Number(vol.value));
      showVals();
      Storage.save();
    });
  }

  _showTitle() {
    this.state = 'title';
    this.input.exitLock();
    if (this.hacking.isOpen) this.hacking.close();
    if (this.firewall.isOpen) this.firewall.close();
    this.ui.hideAllScreens();
    this.ui.setHUD(false);
    this.ui.show('title');

    const cp = this.save.checkpoint;
    const btn = document.getElementById('btn-continue');
    if (cp && cp.stage >= 1) {
      btn.classList.remove('hidden');
      document.getElementById('continue-info').textContent = `(${cp.stage + 1}/6 · ${STAGES[cp.stage].title})`;
    } else {
      btn.classList.add('hidden');
    }
    const s = this.save;
    document.getElementById('records').innerHTML = s.clears || s.fails
      ? `최고 기록 <b>${s.bestTime !== null ? formatTime(s.bestTime) : '-'}</b>${s.bestRank ? ` (랭크 ${s.bestRank})` : ''} · 성공 ${s.clears}회 · 실패 ${s.fails}회`
      : '';
    this.refreshLeaderboard();
  }

  /** 시작 화면 순위표 (상위 10명) */
  async refreshLeaderboard() {
    const body = document.getElementById('lb-body');
    body.innerHTML = '<tr><td colspan="5" class="dim">불러오는 중...</td></tr>';
    try {
      const rows = await fetchTop(10);
      body.innerHTML = rows.length
        ? rows.map((r, i) => `<tr class="top${i + 1}">
            <td>${i + 1}</td>
            <td class="name">${escapeHTML(r.name)}</td>
            <td class="num">${r.score.toLocaleString()}</td>
            <td class="num">${formatTime(r.clear_time)}</td>
            <td>${r.cleared ? `<span class="lb-win">탈출 ${escapeHTML(r.rank)}</span>` : `<span class="lb-lose">${r.stage}/6 실패</span>`}</td>
          </tr>`).join('')
        : '<tr><td colspan="5" class="dim">아직 기록이 없습니다. 첫 번째 기록을 남겨보세요!</td></tr>';
    } catch (e) {
      console.warn('순위표 불러오기 실패:', e);
      body.innerHTML = `<tr><td colspan="5" class="dim">순위표를 불러오지 못했습니다<br><span class="small">${escapeHTML(e.message)}</span></td></tr>`;
    }
  }

  /** 점수 계산: 진행 단계 + 탈출 보너스 + 시간 보너스 − 감지/경보 감점 */
  _score(won) {
    const M = this.mission;
    let s = M.stage * 800;
    if (won) s += 4000 + Math.max(0, 3000 - M.elapsed * 5);
    s -= M.detections * 100 + M.peakAlarm * 10;
    return Math.max(0, Math.min(20000, Math.round(s)));
  }

  async _submitResult() {
    const r = this.lastResult;
    const input = document.getElementById('player-name');
    const btn = document.getElementById('btn-submit');
    const msg = document.getElementById('submit-msg');
    const name = input.value.trim().slice(0, 12);
    if (!r || r.submitted) return;
    if (!name) {
      msg.textContent = '이름을 입력하세요.';
      msg.className = 'small err';
      input.focus();
      return;
    }
    btn.disabled = true;
    input.disabled = true;
    msg.textContent = '저장 중...';
    msg.className = 'small dim';
    try {
      await submitScore({ ...r.entry, name });
      r.submitted = true;
      this.save.playerName = name;
      Storage.save();
      msg.textContent = '순위표에 저장되었습니다! 메인 메뉴에서 확인하세요.';
      msg.className = 'small ok';
      this.audio.play('pickup');
    } catch (e) {
      console.warn('점수 저장 실패:', e);
      msg.textContent = '저장 실패: ' + e.message;
      msg.className = 'small err';
      btn.disabled = false;
      input.disabled = false;
    }
  }

  // ============================================================ 게임 시작 / 복원
  newGame() {
    this.mission.newRun();
    this.hacking.reset();
    this._setupRun();
    Storage.setCheckpoint(this.mission.toCheckpoint());
    this._startPlaying();
  }

  continueGame() {
    const cp = this.save.checkpoint;
    if (!cp) return this.newGame();
    this.mission.fromCheckpoint(cp);
    this.hacking.reset();
    this._setupRun();
    this._startPlaying();
  }

  restartFromCheckpoint() {
    const cp = this.save.checkpoint;
    if (!cp) return this.newGame();
    this.mission.fromCheckpoint(cp);
    if (this.hacking.isOpen) this.hacking.close();
    if (this.firewall.isOpen) this.firewall.close();
    this.hacking.reset();
    this._setupRun();
    this._startPlaying();
  }

  /** 월드 상태를 mission.stage 에 맞게 초기화 */
  _setupRun() {
    const M = this.mission;
    const D = this.world.doors;
    const stage = M.stage;

    for (const id in D) D[id].reset();
    this.security.reset();
    this.alarm.reset();
    this.interactions.reset();
    this.world.setLockdown(false);
    this.world.setBeaconActive(false);
    this.world.setGatePanel(false);
    this.world.setTerminal(false);
    this.world.setServerScreen('online');
    this.world.setWhiteboard(M.whiteboardLines());
    this.world.resetReadables([...M.read]);
    this.cluePos = null;
    M.downloading = false;
    M.downloadProgress = 0;
    M.firewalls = 0;
    if (this.firewall.isOpen) this.firewall.close();

    if (stage >= 1) { D.gate.forceOpen(); this.world.setGatePanel(true); }
    if (stage >= 2) D.lab.forceOpen();
    if (stage >= 3) { D.server.forceOpen(); this.world.setTerminal(true); this.hacking.solved = true; }
    if (stage >= 5) {
      D.emergency.forceOpen();
      this.security.setLockdown(true);
      this.world.setLockdown(true);
      this.world.setBeaconActive(true);
      this.world.setServerScreen('done');
    }

    const sp = SPAWNS[stage];
    this.player.spawn(sp.x, sp.z, sp.yaw);
    this.ui.resetHUD();
    this._refreshObjective();
    this._refreshNotes();
  }

  _startPlaying() {
    this.audio.init();
    this.ui.hideAllScreens();
    this.ui.setHUD(true);
    this.state = 'resume';
    document.getElementById('resume-note').textContent = '마우스로 시점을 조작합니다 · ESC 일시정지';
    this.ui.show('resume');
    this.input.requestLock();
    const st = STAGES[this.mission.stage];
    this.ui.message(`목표: ${st.title}`, 'info', 4);
  }

  resume() {
    this.input.requestLock();
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.input.exitLock();
    const st = STAGES[this.mission.stage];
    document.getElementById('pause-objective').innerHTML = `<b>${this.mission.stage + 1}/6 ${st.title}</b><br>${st.desc}`;
    document.getElementById('pause-clues').innerHTML = this._notesHTML() || '<span class="dim">없음</span>';
    this.ui.show('pause');
  }

  _onLockChange(locked) {
    if (locked && (this.state === 'paused' || this.state === 'resume')) {
      this.state = 'playing';
      this.ui.hide('pause');
      this.ui.hide('resume');
    } else if (!locked && this.state === 'playing') {
      this.pause();
    }
  }

  _onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this._updateTopCamera();
  }

  // ============================================================ 퀘스트 진행
  setStage(n) {
    const M = this.mission;
    M.stage = n;
    this._refreshObjective();
    Storage.setCheckpoint(M.toCheckpoint());
    this.audio.play('pickup');
    this.ui.message(`새 목표: ${STAGES[n].title} (체크포인트 저장됨)`, 'ok', 4);
  }

  _refreshObjective() {
    const n = this.mission.stage;
    const st = STAGES[n];
    this.ui.setObjective(`${n + 1}/6`, st.title, st.desc);
  }

  readItem(id) {
    const M = this.mission;
    const info = M.readable(id);
    const def = READABLES.find((r) => r.id === id);
    const isClue = CLUE_IDS.includes(id);
    const first = !M.read.has(id);
    M.read.add(id);
    this.world.markRead(id);
    this.ui.showClue(info.title, info.html, !isClue);
    this.cluePos = new THREE.Vector3(def.x, 0, def.z);
    this.audio.play('pickup');
    if (first && isClue) this.ui.message(`단서 획득 (${M.cluesFound}/3): ${info.title}`, 'ok');
    this._refreshNotes();
  }

  _notesHTML() {
    const M = this.mission;
    return READABLES.filter((r) => M.read.has(r.id)).map((r) => {
      const info = M.readable(r.id);
      const lore = !CLUE_IDS.includes(r.id);
      return `<div class="note-item${lore ? ' lore' : ''}"><div class="t">${info.title}</div>${info.html}</div>`;
    }).join('');
  }

  _refreshNotes() {
    this.ui.setNotes(this._notesHTML() || '<div class="dim">아직 조사한 물건이 없습니다.</div>');
  }

  openHacking() {
    const M = this.mission;
    if (M.stage < 2) return;
    this.state = 'hacking';
    this.input.exitLock();
    this.ui.setPrompt(null);
    this.ui.hideClue();
    const clues = CLUE_IDS.filter((id) => M.read.has(id)).map((id) => M.readable(id).summary);
    this.hacking.open({
      password: M.password,
      clues,
      onAttempt: () => { M.hackAttempts++; },
      onPenalty: (amount) => {
        this.alarm.add(amount);
        this.ui.message(`침입 시도 감지! 경보 +${amount}`, 'danger');
        if (this.alarm.full) this.fail();
      },
      onSuccess: () => {
        this.world.doors.server.setLocked(false);
        this.world.setTerminal(true);
        this.audio.play('door');
        this.ui.message('서버실 출입문 잠금 해제!', 'ok');
        this.setStage(3);
      },
      onClose: () => {
        if (this.state !== 'hacking') return;
        this._backToGame('단말기에서 나왔습니다');
      },
    });
  }

  /** 해킹/방화벽 화면에서 게임으로 돌아가기 (마우스 잠금은 클릭이 필요) */
  _backToGame(note) {
    this.state = 'resume';
    document.getElementById('resume-note').textContent = note;
    this.ui.show('resume');
    if (this.input.dragLook) this.input.requestLock();
  }

  /** 다운로드 도중 방화벽 발동 */
  openFirewall() {
    const M = this.mission;
    const F = CONFIG.firewall;
    this.state = 'firewall';
    this.input.exitLock();
    this.ui.setPrompt(null);
    this.ui.setProgress(null);
    this.ui.hideClue();
    this.ui.message('⚠ 방화벽 감지 — 다운로드 일시정지', 'danger');
    this.firewall.open({
      round: M.firewalls + 1,
      totalRounds: F.triggers.length,
      length: F.baseLength + M.firewalls,
      onPenalty: (amount) => {
        this.alarm.add(amount);
        if (this.alarm.full) this.fail();
      },
      onSuccess: () => {
        M.firewalls++;
        this.ui.message(`방화벽 ${M.firewalls}/${F.triggers.length} 우회 성공 — 다운로드 재개`, 'ok');
        if (this.state === 'firewall') this._backToGame('방화벽 우회 완료 — 클릭해서 계속');
      },
    });
  }

  startDownload() {
    const M = this.mission;
    M.downloading = true;
    this.world.setServerScreen('download');
    this.audio.play('hackOk');
    this.ui.message('서버 접속 성공 — 다운로드 중에는 콘솔 근처에 머물러라 (서버 추적으로 경보 상승)', 'warn', 5);
  }

  _completeDownload() {
    const M = this.mission;
    M.downloading = false;
    M.downloadProgress = 1;
    this.ui.setProgress(null);
    this.world.setServerScreen('done');
    this.world.doors.emergency.setLocked(false);
    this.world.doors.emergency.open();
    this.security.setLockdown(true);
    this.world.setLockdown(true);
    this.world.setBeaconActive(true);
    this.audio.play('lockdown');
    this.ui.message('증거 데이터 확보 완료!', 'ok', 4);
    this.ui.message('⚠ 침입 감지 — 보안 시스템 경계 강화! 카메라가 빨라졌다', 'danger', 5);
    this.setStage(5);
  }

  // ============================================================ 결과
  fail() {
    if (this.state === 'result') return;
    this.state = 'result';
    this.mission.peakAlarm = Math.max(this.mission.peakAlarm, this.alarm.peak);
    Storage.recordFail();
    if (this.hacking.isOpen) this.hacking.close();
    if (this.firewall.isOpen) this.firewall.close();
    this.input.exitLock();
    this.ui.setHUD(false);
    this.audio.play('fail');
    this._showResult(false);
  }

  win() {
    if (this.state === 'result') return;
    this.state = 'result';
    const M = this.mission;
    M.peakAlarm = Math.max(M.peakAlarm, this.alarm.peak);
    const rank = this._rank();
    const best = Storage.recordClear(M.elapsed, rank);
    this.input.exitLock();
    this.ui.setHUD(false);
    this.audio.play('success');
    this._showResult(true, rank, best);
  }

  _rank() {
    const M = this.mission;
    if (M.detections <= 1 && M.peakAlarm < 35 && M.elapsed < 300) return 'S';
    if (M.detections <= 4 && M.peakAlarm < 60) return 'A';
    if (M.peakAlarm < 85) return 'B';
    return 'C';
  }

  _showResult(won, rank, best) {
    const M = this.mission;
    const title = document.getElementById('result-title');
    title.textContent = won ? 'MISSION COMPLETE' : 'MISSION FAILED';
    title.className = 'result-title ' + (won ? 'win' : 'lose');
    document.getElementById('result-desc').innerHTML = won
      ? 'Project ECHO 의 개인정보 불법 수집 증거를 확보해 무사히 탈출했다.<br>데이터는 언론과 개인정보보호위원회에 전달된다.'
      : `경보 수치가 100 에 도달했다. 보안팀이 출동해 임무가 실패했다.<br><span class="dim">진행 단계: ${M.stage + 1}/6 · ${STAGES[M.stage].title}</span>`;
    const rows = [
      ['소요 시간', formatTime(M.elapsed)],
      ['카메라 감지 횟수', M.detections + '회'],
      ['최대 경보 수치', Math.round(M.peakAlarm)],
      ['해킹 시도', M.hackAttempts + '회'],
      ['단서 수집', `${M.cluesFound}/3`],
    ];
    let html = rows.map(([k, v]) => `<div class="k">${k}</div><div class="v">${v}</div>`).join('');
    if (won) html = `<div class="k">랭크</div><div class="v rank">${rank}</div>` + html;
    if (won && best) html += '<div class="new-record" style="grid-column: span 2; text-align:center">★ 최고 기록 갱신!</div>';
    document.getElementById('result-stats').innerHTML = html;

    // 순위표 저장 폼
    const score = this._score(won);
    this.lastResult = {
      submitted: false,
      entry: {
        score,
        clear_time: Math.round(M.elapsed * 10) / 10,
        cleared: won,
        rank: won ? rank : '-',
        stage: M.stage + 1,
        detections: M.detections,
      },
    };
    document.getElementById('result-score').textContent = score.toLocaleString();
    const nameInput = document.getElementById('player-name');
    nameInput.value = this.save.playerName || '';
    nameInput.disabled = false;
    document.getElementById('btn-submit').disabled = false;
    document.getElementById('submit-msg').textContent = '';
    setTimeout(() => nameInput.focus(), 50);

    const btns = document.getElementById('result-buttons');
    btns.innerHTML = '';
    const mk = (label, fn, primary) => {
      const b = document.createElement('button');
      b.className = 'btn' + (primary ? ' primary' : '');
      b.textContent = label;
      b.addEventListener('click', () => { this.audio.play('click'); fn(); });
      btns.appendChild(b);
    };
    if (!won && this.save.checkpoint) mk('체크포인트에서 재시작', () => this.restartFromCheckpoint(), true);
    mk(won ? '다시 플레이' : '처음부터', () => this.newGame(), won);
    mk('메인 메뉴', () => this._showTitle());
    this.ui.show('result');
  }

  // ============================================================ 루프
  start() {
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.update(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  update(dt, render = true) {
    this.time += dt;
    if (this.state === 'title') {
      this._updateTitleCamera();
      this.security.update(dt, null);
    } else if (this.state === 'playing') {
      this._updatePlaying(dt);
    } else if (this.state === 'hacking') {
      this.hacking.update(dt);
    } else if (this.state === 'firewall') {
      this.firewall.update(dt);
    }
    this.world.update(dt);
    this.input.endFrame();
    if (render) this._render();
  }

  /** 디버그/테스트용: 고정 간격으로 sec 초만큼 게임을 진행 (콘솔에서 __game.simulate(2)) */
  simulate(sec, dt = 1 / 60) {
    const n = Math.round(sec / dt);
    for (let i = 0; i < n && this.state !== 'result'; i++) this.update(dt, false);
    this._render();
  }

  _updatePlaying(dt) {
    const input = this.input;
    const M = this.mission;
    const P = this.player;

    if (input.dragLook && input.wasPressed('Escape')) {
      this.pause();
      return;
    }
    if (input.wasPressed('Tab')) this.ui.toggleNotes();

    M.elapsed += dt;
    P.update(dt);

    // ---- 보안 카메라 감지 → 경보
    const head = P.getHead(this._v1);
    const det = this.security.update(dt, head);
    if (det.seen) {
      const A = CONFIG.alarm;
      const close = 1 - det.distance / det.camera.range;
      let rate = A.baseRate + A.closeBonus * close;
      if (P.crouching) rate *= A.crouchMul;
      if (this.security.lockdown) rate *= A.lockdownMul;
      this.alarm.raise(rate, dt);
      if (det.newlySeen) {
        M.detections++;
        this.audio.play('detect');
        if (this.time - this.lastDetectMsg > 4) {
          this.ui.message('⚠ 보안 카메라에 감지되었다!', 'danger', 2.2);
          this.lastDetectMsg = this.time;
        }
      }
    }

    // ---- 서버 다운로드
    if (M.downloading) {
      const c = POINTS.serverConsole;
      const near = Math.hypot(P.position.x - c.x, P.position.z - c.z) <= CONFIG.server.range;
      if (near) {
        M.downloadProgress = Math.min(1, M.downloadProgress + dt / CONFIG.server.downloadTime);
        this.alarm.raise(CONFIG.server.traceRate, dt);
      }
      this.ui.setProgress(near ? `증거 데이터 다운로드 중... ${Math.floor(M.downloadProgress * 100)}%` : '연결 불안정! 콘솔 근처로 돌아가세요', M.downloadProgress, !near);
      this.ui.setObjectiveSub(`다운로드 ${Math.floor(M.downloadProgress * 100)}% · 방화벽 ${M.firewalls}/${CONFIG.firewall.triggers.length}`);
      const trigger = CONFIG.firewall.triggers[M.firewalls];
      if (trigger !== undefined && M.downloadProgress >= trigger) {
        M.downloadProgress = trigger;
        this.openFirewall();
        return;
      }
      if (M.downloadProgress >= 1) this._completeDownload();
    }

    this.alarm.update(dt);
    M.peakAlarm = Math.max(M.peakAlarm, this.alarm.peak);
    this.audio.updateDetection(dt, det.seen, this.alarm.ratio);
    if (this.alarm.full) {
      this.fail();
      return;
    }

    // ---- 상호작용
    const eye = P.getEye(this._v2);
    const fwd = P.getForward(this._v3);
    const res = this.interactions.update(dt, eye, fwd, input);
    if (this.state !== 'playing') return; // 해킹 화면 등으로 전환됨
    if (res) {
      this.ui.setPrompt(res.item.prompt(), !!(res.item.locked && res.item.locked()));
      if (!M.downloading) {
        if (res.item.hold && res.progress > 0) this.ui.setProgress(res.item.holdLabel, res.progress);
        else this.ui.setProgress(null);
      }
    } else {
      this.ui.setPrompt(null);
      if (!M.downloading) this.ui.setProgress(null);
    }

    // 단서 팝업은 멀어지면 닫기
    if (this.cluePos && Math.hypot(P.position.x - this.cluePos.x, P.position.z - this.cluePos.z) > 3) {
      this.ui.hideClue();
      this.cluePos = null;
    }

    // ---- 퀘스트 진행 판정
    const room = this.world.roomAt(P.position.x, P.position.z);
    const D = this.world.doors;
    if (M.stage === 0 && D.gate.isOpen && P.position.z < -0.8) this.setStage(1);
    else if (M.stage === 1 && room && room.id === 'lab') this.setStage(2);
    else if (M.stage === 3 && room && room.id === 'server') this.setStage(4);
    else if (M.stage === 5) {
      const b = POINTS.beacon;
      if (Math.hypot(P.position.x - b.x, P.position.z - b.z) < b.radius) {
        this.win();
        return;
      }
    }
    if (M.stage === 2) {
      const n = M.cluesFound;
      this.ui.setObjectiveSub(n < 3 ? `단서 ${n}/3 — 노란 ◆ 표시를 조사하라` : '단서 3/3 — 동쪽 벽의 보안 단말기로 가라');
    }

    // ---- HUD
    this.ui.setAlarm(this.alarm.value, this.alarm.max, det.seen);
    this.ui.setVignette(det.seen ? 0.45 + this.alarm.ratio * 0.5 : this.alarm.ratio > 0.7 ? 0.2 : 0);
    this.ui.setLockdownFlash(this.security.lockdown);
    this.ui.setZone(room ? room.name : '');
    this.ui.setStance(P.crouching ? '▼ 앉기 (감지 속도 ↓)' : P.sprinting ? '» 달리기' : '■ 서기');
    this.ui.setTimer(M.elapsed);
    this._updateWaypoint();
  }

  /** 현재 목표 위치 */
  _objectivePoint() {
    const M = this.mission;
    const D = this.world.doors;
    switch (M.stage) {
      case 0: return D.gate.locked ? POINTS.gatePanel : { x: 0, y: 1.3, z: -3 };
      case 1: return { x: D.lab.def.x, y: 1.4, z: D.lab.def.z };
      case 2: {
        const unread = READABLES.find((r) => CLUE_IDS.includes(r.id) && !M.read.has(r.id));
        return unread || POINTS.labTerminal;
      }
      case 3: return { x: D.server.def.x, y: 1.4, z: D.server.def.z };
      case 4: return POINTS.serverConsole;
      case 5: return { x: POINTS.beacon.x, y: 1.2, z: POINTS.beacon.z };
      default: return null;
    }
  }

  _updateWaypoint() {
    const p = this._objectivePoint();
    if (!p) {
      this.ui.setWaypoint(false);
      return;
    }
    const w = window.innerWidth;
    const h = window.innerHeight;
    const target = this._v1.set(p.x, p.y, p.z);
    const dist = Math.hypot(p.x - this.player.position.x, p.z - this.player.position.z);
    const camSpace = target.clone().applyMatrix4(this.camera.matrixWorldInverse);
    let x;
    let y;
    let edge = false;
    if (camSpace.z < 0) {
      const ndc = target.clone().project(this.camera);
      x = ndc.x;
      y = ndc.y;
      if (Math.abs(x) > 0.92 || Math.abs(y) > 0.86) edge = true;
    } else {
      x = camSpace.x;
      y = camSpace.y;
      const m = Math.max(Math.abs(x), Math.abs(y)) || 1;
      x /= m;
      y = (y / m) * 0.2 - 0.6;
      edge = true;
    }
    if (edge) {
      x = Math.max(-0.92, Math.min(0.92, x));
      y = Math.max(-0.86, Math.min(0.86, y));
    }
    this.ui.setWaypoint(true, ((x + 1) / 2) * w, ((1 - y) / 2) * h, dist, edge);
  }

  _updateTitleCamera() {
    const t = this.time * 0.12;
    this.camera.position.set(Math.sin(t) * 3.5, 2.3, 9 + Math.cos(t) * 1.2);
    this.camera.lookAt(0, 2.0, 0);
  }

  // ============================================================ 디버그: 위에서 본 지도
  _setupTopView() {
    this.topCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
    this.topCamera.position.set(18, 80, -18);
    this.topCamera.up.set(0, 0, -1);
    this.topCamera.lookAt(18, 0, -18);
    this._updateTopCamera();
    this.playerMarker = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.4, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff00ff }));
    this.playerMarker.visible = false;
    this.scene.add(this.playerMarker);
  }

  _updateTopCamera() {
    const aspect = window.innerWidth / window.innerHeight;
    const h = 36;
    this.topCamera.left = -h * aspect;
    this.topCamera.right = h * aspect;
    this.topCamera.top = h;
    this.topCamera.bottom = -h;
    this.topCamera.updateProjectionMatrix();
  }

  /** 콘솔에서 __game.setTopView(true) 로 전체 지도 확인 */
  setTopView(v) {
    this.topView = v;
    this.world.setCeilingsVisible(!v);
    this.playerMarker.visible = v;
    this.scene.fog.far = v ? 1000 : CONFIG.render.fogFar;
  }

  /** 디버그: 순간이동 */
  teleport(x, z, yawDeg = 0) {
    this.player.spawn(x, z, yawDeg);
  }

  _render() {
    if (this.topView) {
      this.playerMarker.position.set(this.player.position.x, 3.0, this.player.position.z);
      this.playerMarker.rotation.y = this.player.yaw;
      this.renderer.render(this.scene, this.topCamera);
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }
}
