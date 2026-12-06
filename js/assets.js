// =========================================================
// 3D 모델 에셋 (Kenney Factory Kit, CC0) 불러오기
//  assets/models/*.glb 를 미리 읽어 두고, 소품을 만들 때 복제해서 사용.
//  모델을 못 불러오면 props.js 의 기본 도형 모델로 자동 대체됩니다.
//  새 모델을 쓰려면: GLB 를 assets/models 에 복사 → MODEL_LIST 에 이름 추가
// =========================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const MODEL_LIST = [
  'box-large', 'box-wide', 'box-small',
  'machine', 'machine-window',
  'robot-arm-a', 'hopper-round', 'screen-panel-wide',
  'warning-traffic', 'warning-orange', 'cone',
  'pipe-large-long', 'indicator-special-lines',
];

export class AssetLibrary {
  constructor() {
    this.models = {};
  }

  async load(onProgress) {
    const loader = new GLTFLoader();
    let done = 0;
    await Promise.all(MODEL_LIST.map(async (name) => {
      try {
        const gltf = await loader.loadAsync(`assets/models/${name}.glb`);
        const box = new THREE.Box3().setFromObject(gltf.scene);
        this.models[name] = { scene: gltf.scene, box, size: box.getSize(new THREE.Vector3()) };
      } catch (e) {
        console.warn('모델 로딩 실패:', name, e);
      }
      done++;
      if (onProgress) onProgress(done, MODEL_LIST.length);
    }));
    return this;
  }

  has(name) {
    return !!this.models[name];
  }

  /**
   * 모델을 폭 w(x) · 높이 h(y) · 깊이 d(z) 상자에 꼭 맞게 늘려서 반환.
   * 반환된 Group 의 원점 = 바닥 중심. h 를 생략하면 비율 유지.
   */
  fit(name, w, h, d) {
    const m = this.models[name];
    if (!m) return null;
    const { box, size } = m;
    const sx = size.x > 0.001 ? w / size.x : 1;
    const sz = size.z > 0.001 ? d / size.z : 1;
    const sy = h !== undefined && h !== null && size.y > 0.001 ? h / size.y : Math.min(sx, sz);
    const inner = m.scene.clone(true);
    inner.scale.set(sx, sy, sz);
    inner.position.set(
      -((box.min.x + box.max.x) / 2) * sx,
      -box.min.y * sy,
      -((box.min.z + box.max.z) / 2) * sz,
    );
    const g = new THREE.Group();
    g.add(inner);
    return g;
  }
}
