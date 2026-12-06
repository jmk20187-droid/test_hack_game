// =========================================================
// CYBER: INFILTRATION — 진입점
// =========================================================
import { Game } from './game.js';
import { AssetLibrary } from './assets.js';

window.__gameLoaded = true;

try {
  const note = document.getElementById('loading-note');
  const assets = await new AssetLibrary().load((done, total) => {
    note.textContent = `3D 모델 불러오는 중... ${done}/${total}`;
  });
  const game = new Game(document.getElementById('game-root'), assets);
  window.__game = game; // 디버그용 (개발자 도구 콘솔에서 접근)
  game.start();
} catch (err) {
  console.error(err);
  const note = document.getElementById('loading-note');
  if (note) note.textContent = '게임 초기화 오류: ' + err.message;
}
