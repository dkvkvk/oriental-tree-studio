import * as THREE from 'three';

export interface SkyCalligraphyHandle {
  points: THREE.Points;
  setActive(on: boolean): void;
  setColors(gold: THREE.Color, sealRed: THREE.Color): void;
  update(time: number, dt: number, pixelRatioHeight: number): void;
  dispose(): void;
}

const srnd = (i: number, s: number) => {
  const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

function sampleCalligraphy(): { text: number[]; seal: number[] } {
  // 横排四字「平安喜乐」置于古松上方偏左玄黑夜空，与右上满月左右呼应平衡
  const cv = document.createElement('canvas');
  cv.width = 1120;
  cv.height = 240;
  const g = cv.getContext('2d')!;
  g.clearRect(0, 0, cv.width, cv.height);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '700 156px "Noto Serif SC", "STKaiti", "KaiTi", "Songti SC", "Microsoft YaHei", serif';
  g.fillText('平  安  喜  乐', 560, 124);
  const d = g.getImageData(0, 0, cv.width, cv.height).data;
  const text: number[] = [];
  for (let y = 0; y < cv.height; y += 2) {
    for (let x = 0; x < cv.width; x += 2) {
      if (d[(y * cv.width + x) * 4 + 3] > 95) text.push(x, y);
    }
  }

  // 右侧落款微缩朱砂方印「福」
  const scv = document.createElement('canvas');
  scv.width = 140;
  scv.height = 140;
  const sg = scv.getContext('2d')!;
  sg.fillStyle = '#fff';
  sg.fillRect(8, 8, 124, 124);
  sg.globalCompositeOperation = 'destination-out';
  sg.fillRect(17, 17, 106, 106);
  sg.globalCompositeOperation = 'source-over';
  sg.font = '700 84px "Noto Serif SC", "STKaiti", "KaiTi", "Microsoft YaHei", serif';
  sg.textAlign = 'center';
  sg.textBaseline = 'middle';
  sg.fillText('福', 70, 75);
  const sd = sg.getImageData(0, 0, scv.width, scv.height).data;
  const seal: number[] = [];
  for (let y = 0; y < scv.height; y += 2) {
    for (let x = 0; x < scv.width; x += 2) {
      if (sd[(y * scv.width + x) * 4 + 3] > 95) seal.push(x, y);
    }
  }
  return { text, seal };
}

/**
 * 凌空吉语：在古松上方的玄黑夜空留白处由流金星尘凝出「平安喜乐」+ 朱砂「福」印，
 * 完全不破坏下方迎客古松的雕塑完整度。
 */
export function createSkyCalligraphy(count = 4200): SkyCalligraphyHandle {
  const aTarget = new Float32Array(count * 3);
  const aRest = new Float32Array(count * 3);
  const aSeed = new Float32Array(count);
  const aIsSeal = new Float32Array(count);
  const aSize = new Float32Array(count);

  const fillSamples = () => {
    const { text, seal } = sampleCalligraphy();
    for (let i = 0; i < count; i++) {
      const p = i * 3;
      const isSeal = srnd(i, 1) < 0.14 && seal.length >= 2;
      aIsSeal[i] = isSeal ? 1 : 0;
      if (isSeal) {
        const idx = Math.floor(srnd(i, 2) * (seal.length / 2)) * 2;
        aTarget[p] = 2.65 + ((seal[idx] - 70) / 140) * 1.35;
        aTarget[p + 1] = 10.65 + ((70 - seal[idx + 1]) / 140) * 1.35;
        aTarget[p + 2] = (srnd(i, 3) - 0.5) * 0.25 + 0.5;
      } else if (text.length >= 2) {
        const idx = Math.floor(srnd(i, 4) * (text.length / 2)) * 2;
        // 居中偏左，正好与右侧满月构成左右黄金构图
        aTarget[p] = -2.35 + ((text[idx] - 560) / 1120) * 8.8 + (srnd(i, 5) - 0.5) * 0.08;
        aTarget[p + 1] = 10.72 + ((120 - text[idx + 1]) / 240) * 2.05 + (srnd(i, 6) - 0.5) * 0.08;
        aTarget[p + 2] = (srnd(i, 7) - 0.5) * 0.35 + 0.4;
      }
      // 散落休眠态：化作松冠四周微尘轻烟
      const a = srnd(i, 8) * Math.PI * 2;
      const r = 3.5 + srnd(i, 9) * 10.5;
      aRest[p] = Math.cos(a) * r;
      aRest[p + 1] = 7.5 + srnd(i, 10) * 6.5;
      aRest[p + 2] = Math.sin(a) * r * 0.45 - 1.5;
      aSeed[i] = srnd(i, 11);
      aSize[i] = isSeal ? 0.14 + srnd(i, 12) * 0.10 : 0.13 + srnd(i, 12) * 0.12;
    }
  };
  fillSamples();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(aTarget.slice(), 3));
  geo.setAttribute('aTarget', new THREE.BufferAttribute(aTarget, 3));
  geo.setAttribute('aRest', new THREE.BufferAttribute(aRest, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 1));
  geo.setAttribute('aIsSeal', new THREE.BufferAttribute(aIsSeal, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));

  // 字体异步加载完成后刷新高清字形
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      fillSamples();
      geo.attributes.aTarget.needsUpdate = true;
      geo.attributes.aIsSeal.needsUpdate = true;
    }).catch(() => {});
  }

  const uniforms = {
    uTime: { value: 0 },
    uMix: { value: 0 },
    uPixel: { value: 600 },
    uGold: { value: new THREE.Color(0xffe19c) },
    uSeal: { value: new THREE.Color(0xf0382b) }
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    vertexShader: /* glsl */ `
      attribute vec3 aTarget;
      attribute vec3 aRest;
      attribute float aSeed;
      attribute float aIsSeal;
      attribute float aSize;
      uniform float uTime, uMix, uPixel;
      varying float vAlpha;
      varying float vIsSeal;
      varying float vSeed;
      void main() {
        float m = smoothstep(0.0, 1.0, clamp(uMix * 1.25 - aSeed * 0.25, 0.0, 1.0));
        vec3 p = mix(aRest, aTarget, m);
        float drift = (1.0 - m) * 0.65 + 0.025;
        p.x += sin(uTime * 0.7 + aSeed * 31.0) * drift;
        p.y += cos(uTime * 0.6 + aSeed * 23.0) * drift * 0.7;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aSize * uPixel / max(1.0, -mv.z), 1.0, 8.5);
        float tw = 0.72 + 0.28 * sin(uTime * (2.0 + aSeed * 2.5) + aSeed * 40.0);
        vAlpha = m * tw;
        vIsSeal = aIsSeal;
        vSeed = aSeed;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uGold, uSeal;
      varying float vAlpha;
      varying float vIsSeal;
      varying float vSeed;
      void main() {
        if (vAlpha < 0.01) discard;
        vec2 q = gl_PointCoord - 0.5;
        float d = length(q);
        if (d > 0.5) discard;
        float core = smoothstep(0.5, 0.05, d);
        float halo = pow(max(0.0, 1.0 - d * 2.0), 2.2);
        vec3 col = vIsSeal > 0.5
          ? uSeal * (0.58 + 0.65 * core)
          : mix(uGold, vec3(1.0, 0.94, 0.78), vSeed * 0.25 + core * 0.22) * (0.34 + 0.52 * core);
        gl_FragColor = vec4(col, (halo * 0.38 + core * 0.66) * vAlpha);
      }
    `
  });

  const points = new THREE.Points(geo, mat);
  points.name = 'skyBlessing';
  points.frustumCulled = false;
  points.renderOrder = 5;

  let active = false;
  let mixVal = 0;

  return {
    points,
    setActive(on: boolean) {
      active = on;
    },
    setColors(gold: THREE.Color, sealRed: THREE.Color) {
      uniforms.uGold.value.copy(gold);
      uniforms.uSeal.value.copy(sealRed);
    },
    update(time: number, dt: number, pixelRatioHeight: number) {
      const target = active ? 1 : 0;
      mixVal += (target - mixVal) * (1 - Math.exp(-3.2 * dt));
      uniforms.uTime.value = time;
      uniforms.uMix.value = mixVal;
      uniforms.uPixel.value = pixelRatioHeight;
      points.visible = mixVal > 0.008;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    }
  };
}
