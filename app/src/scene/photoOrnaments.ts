import * as THREE from 'three';

export type Photo3DStyle = 'relief' | 'crystal' | 'lantern' | 'hologram';

export interface PhotoVarietyInfo {
  id: string;
  name: string;
  src: string;
  hidden: boolean;
}

export interface PhotoOrnamentsConfig {
  style: Photo3DStyle;
  /** 树上实际悬挂的 3D 模型总数（0 = 自动按已启用的照片种数，或手动 1..36 挂满全树） */
  count: number;
  /** 是否开启自动数量模式（上传几张挂几张，或手动拉动数量挂满全树） */
  autoCount: boolean;
  /** 3D 浮雕立体深度（0.0 ~ 2.0） */
  depth: number;
  /** 挂件缩放（0.5 ~ 1.8） */
  scale: number;
  /** 透明度（0.3 ~ 1.0） */
  opacity: number;
  /** 智能去底（将纯色背景淡去，让照片主体立体抠出） */
  cutout: boolean;
  /** 挂件缓慢自转以展现 3D 立体纵深 */
  spin: boolean;
}

export interface PhotoAnchor {
  x: number;
  y: number;
  z: number;
  cordLen: number;
  scaleMul: number;
  phase: number;
}

export interface PhotoOrnamentsHandle {
  group: THREE.Group;
  config: PhotoOrnamentsConfig;
  varieties(): PhotoVarietyInfo[];
  instanceCount(): number;
  addPhotoImage(img: HTMLImageElement | HTMLCanvasElement, src: string, name?: string): Promise<boolean>;
  removeVariety(index: number): void;
  toggleVarietyHidden(index: number): void;
  clearAll(): void;
  addDemoVarieties(): Promise<void>;
  setConfig(patch: Partial<PhotoOrnamentsConfig>): void;
  setThemeGold(gold: THREE.Color, tassel: THREE.Color): void;
  pickMesh(raycaster: THREE.Raycaster): { src: string; varietyIndex: number; object: THREE.Object3D } | null;
  getInteractiveObjects(): THREE.Object3D[];
  update(time: number, dt: number, opts: { breeze: number; opacity: number; pixelHeight: number }): void;
  dispose(): void;
}

/* ============================================================
   36 个精挑细选的迎客苍松枝下挂点（按视觉主次排序，避让 22 盏宫灯，
   支持 1~36 件错落挂满全树并在黑水中倒影）
   ============================================================ */
export const PINE_PHOTO_ANCHORS: PhotoAnchor[] = [
  // 第一梯队（1-8）：前景左右与中央核心黄金挂位，上传 1~8 张立刻大气对称
  { x: -6.35, y: 3.92, z: 0.95, cordLen: 0.56, scaleMul: 1.08, phase: 0.3 },
  { x: 2.35, y: 4.82, z: 0.92, cordLen: 0.52, scaleMul: 1.08, phase: 1.5 },
  { x: -1.45, y: 6.22, z: 0.62, cordLen: 0.48, scaleMul: 1.02, phase: 2.4 },
  { x: 5.55, y: 4.48, z: 0.72, cordLen: 0.54, scaleMul: 1.00, phase: 3.2 },
  { x: -8.65, y: 4.62, z: 0.68, cordLen: 0.50, scaleMul: 0.96, phase: 4.1 },
  { x: -5.15, y: 5.88, z: 0.42, cordLen: 0.46, scaleMul: 0.96, phase: 5.0 },
  { x: 8.65, y: 4.08, z: 0.45, cordLen: 0.50, scaleMul: 0.92, phase: 0.9 },
  { x: 3.65, y: 7.02, z: 0.38, cordLen: 0.46, scaleMul: 0.92, phase: 2.0 },

  // 第二梯队（9-18）：中层宽幅枝桠与主冠，12~18 件即呈现丰满挂饰层次
  { x: -3.25, y: 7.35, z: 0.35, cordLen: 0.46, scaleMul: 0.92, phase: 2.8 },
  { x: -7.15, y: 6.55, z: 0.18, cordLen: 0.48, scaleMul: 0.90, phase: 3.6 },
  { x: 0.15, y: 4.65, z: 0.82, cordLen: 0.55, scaleMul: 0.96, phase: 4.5 },
  { x: 6.75, y: 5.52, z: 0.25, cordLen: 0.48, scaleMul: 0.88, phase: 5.4 },
  { x: -10.15, y: 4.55, z: 0.28, cordLen: 0.44, scaleMul: 0.84, phase: 1.1 },
  { x: 10.35, y: 4.18, z: 0.12, cordLen: 0.44, scaleMul: 0.84, phase: 1.9 },
  { x: -4.65, y: 5.28, z: 0.52, cordLen: 0.44, scaleMul: 0.88, phase: 2.7 },
  { x: 1.85, y: 6.75, z: 0.32, cordLen: 0.45, scaleMul: 0.90, phase: 3.9 },
  { x: -0.95, y: 8.15, z: 0.12, cordLen: 0.42, scaleMul: 0.84, phase: 4.8 },
  { x: -8.25, y: 6.65, z: -0.05, cordLen: 0.44, scaleMul: 0.82, phase: 5.8 },

  // 第三梯队（19-28）：远梢、内层与承月飞枝，24 件已挂满整座苍松
  { x: 4.85, y: 7.65, z: 0.22, cordLen: 0.40, scaleMul: 0.82, phase: 0.5 },
  { x: 7.75, y: 7.45, z: 0.18, cordLen: 0.40, scaleMul: 0.80, phase: 1.4 },
  { x: -5.35, y: 7.55, z: 0.24, cordLen: 0.42, scaleMul: 0.82, phase: 2.2 },
  { x: -2.15, y: 4.45, z: 0.72, cordLen: 0.48, scaleMul: 0.88, phase: 3.1 },
  { x: 4.65, y: 5.45, z: 0.42, cordLen: 0.44, scaleMul: 0.84, phase: 4.0 },
  { x: -6.95, y: 4.85, z: 0.35, cordLen: 0.44, scaleMul: 0.82, phase: 4.9 },
  { x: 9.25, y: 4.22, z: -0.18, cordLen: 0.46, scaleMul: 0.78, phase: 5.7 },
  { x: -1.15, y: 3.35, z: -0.45, cordLen: 0.40, scaleMul: 0.78, phase: 0.8 },
  { x: 1.15, y: 4.82, z: -0.35, cordLen: 0.46, scaleMul: 0.80, phase: 1.7 },
  { x: -9.35, y: 5.05, z: -0.25, cordLen: 0.44, scaleMul: 0.78, phase: 2.5 },

  // 第四梯队（29-36）：背侧与高冠立体补位，36 件满树繁星且 360° 环绕丰满
  { x: 0.45, y: 5.85, z: -1.65, cordLen: 0.48, scaleMul: 0.86, phase: 3.4 },
  { x: -4.85, y: 4.65, z: -1.35, cordLen: 0.48, scaleMul: 0.84, phase: 4.3 },
  { x: 3.25, y: 5.45, z: -1.55, cordLen: 0.46, scaleMul: 0.84, phase: 5.2 },
  { x: -6.85, y: 4.85, z: -1.45, cordLen: 0.44, scaleMul: 0.80, phase: 0.2 },
  { x: -1.85, y: 5.45, z: -1.45, cordLen: 0.46, scaleMul: 0.82, phase: 1.2 },
  { x: 6.45, y: 5.25, z: -1.15, cordLen: 0.44, scaleMul: 0.80, phase: 2.3 },
  { x: -2.45, y: 8.25, z: -0.25, cordLen: 0.42, scaleMul: 0.80, phase: 3.5 },
  { x: 2.85, y: 6.85, z: -0.42, cordLen: 0.44, scaleMul: 0.80, phase: 4.6 }
];

export const MAX_PHOTO_VARIETIES = 12;
export const MAX_PHOTO_INSTANCES = PINE_PHOTO_ANCHORS.length; // 36

interface ProcessedPhotoAssets {
  id: string;
  name: string;
  src: string;
  hidden: boolean;
  img: HTMLImageElement | HTMLCanvasElement;
  /** 256×256 彩色贴图（随 cutout 模式动态刷新） */
  colorTex: THREE.CanvasTexture;
  /** 256×256 走马灯透光贴图 */
  lanternTex: THREE.CanvasTexture;
  /** 40×40 圆形双面浮雕几何体（带真实 aHeight 顶点高度属性） */
  reliefGeo: THREE.BufferGeometry;
  /** 3D 深度粒子微雕几何体（~760 点，带 aHeight 与 aColor） */
  holoGeo: THREE.BufferGeometry;
  /** 该品种的实时着色材质 */
  reliefMat: THREE.ShaderMaterial;
  crystalCoreMat: THREE.ShaderMaterial;
  lanternBodyMat: THREE.MeshBasicMaterial;
  holoMat: THREE.ShaderMaterial;
  /** 当前生成所用的 cutout 状态 */
  cutoutBuilt: boolean;
}

/* ============================================================
   1. 客户端实时 2D 照片 → 3D 深度图 / 智能抠图 / 浮雕网格 / 全息粒子
   ============================================================ */
function extractPhotoMaps(
  img: HTMLImageElement | HTMLCanvasElement,
  cutout: boolean
): {
  canvas: HTMLCanvasElement;
  lanternCanvas: HTMLCanvasElement;
  heightGrid: Float32Array;
  alphaGrid: Float32Array;
  rgbGrid: Uint8ClampedArray;
  gridSize: number;
} {
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d', { willReadFrequently: true })!;

  // 居中裁切铺满正方形
  const iw = (img as HTMLImageElement).naturalWidth || img.width || S;
  const ih = (img as HTMLImageElement).naturalHeight || img.height || S;
  const scale = Math.max(S / iw, S / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  g.clearRect(0, 0, S, S);
  g.drawImage(img, (S - dw) * 0.5, (S - dh) * 0.5, dw, dh);

  const imgData = g.getImageData(0, 0, S, S);
  const d = imgData.data;

  // 智能去底：采样外框四角与边缘均色，边缘色相距离接近背景的柔和淡出，同时保护画面中心主体
  const alphaMask = new Float32Array(S * S);
  if (cutout) {
    let br = 0, bg = 0, bb = 0, cnt = 0;
    const sampleBorder = (x: number, y: number) => {
      const o = (y * S + x) * 4;
      br += d[o]; bg += d[o + 1]; bb += d[o + 2]; cnt++;
    };
    for (let i = 0; i < S; i += 4) {
      sampleBorder(i, 2); sampleBorder(i, S - 3);
      sampleBorder(2, i); sampleBorder(S - 3, i);
    }
    br /= cnt; bg /= cnt; bb /= cnt;

    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const idx = y * S + x;
        const o = idx * 4;
        const srcA = d[o + 3] / 255;
        const nx = (x / S) * 2 - 1;
        const ny = (y / S) * 2 - 1;
        const rad = Math.hypot(nx, ny);
        const dr = d[o] - br, dg = d[o + 1] - bg, db = d[o + 2] - bb;
        const colorDist = Math.sqrt(dr * dr + dg * dg + db * db) / 441.67;
        // 越靠近边缘越容易被判为背景；中心主体保留保护权重
        const centerKeep = Math.max(0, 1 - rad * 1.15) * 0.12;
        const thr = Math.max(0.06, 0.22 - centerKeep);
        const keep = THREE.MathUtils.smoothstep(colorDist, thr * 0.55, thr * 1.45);
        const circleEdge = 1 - THREE.MathUtils.smoothstep(rad, 0.88, 0.99);
        alphaMask[idx] = srcA * keep * circleEdge;
      }
    }
    // 柔化 alpha 边缘
    const blur = new Float32Array(S * S);
    for (let y = 1; y < S - 1; y++) {
      for (let x = 1; x < S - 1; x++) {
        const i = y * S + x;
        blur[i] = (
          alphaMask[i - S - 1] + alphaMask[i - S] * 2 + alphaMask[i - S + 1] +
          alphaMask[i - 1] * 2 + alphaMask[i] * 4 + alphaMask[i + 1] * 2 +
          alphaMask[i + S - 1] + alphaMask[i + S] * 2 + alphaMask[i + S + 1]
        ) / 16;
      }
    }
    for (let i = 0; i < S * S; i++) {
      alphaMask[i] = blur[i];
      d[i * 4 + 3] = Math.round(blur[i] * 255);
    }
    g.putImageData(imgData, 0, 0);
  } else {
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const idx = y * S + x;
        const rad = Math.hypot((x / S) * 2 - 1, (y / S) * 2 - 1);
        const circleEdge = 1 - THREE.MathUtils.smoothstep(rad, 0.90, 0.99);
        alphaMask[idx] = (d[idx * 4 + 3] / 255) * circleEdge;
      }
    }
  }

  // 生成走马灯透光灯面贴图（四周描暗金框与灯棂，中间暖烛辉透出照片）
  const lcv = document.createElement('canvas');
  lcv.width = lcv.height = S;
  const lg = lcv.getContext('2d')!;
  lg.fillStyle = '#3b0907';
  lg.fillRect(0, 0, S, S);
  lg.drawImage(img, (S - dw) * 0.5, (S - dh) * 0.5, dw, dh);
  // 中心暖烛背光提亮 + 四周古铜红木边框
  const warm = lg.createRadialGradient(S * 0.5, S * 0.5, S * 0.08, S * 0.5, S * 0.5, S * 0.68);
  warm.addColorStop(0.0, 'rgba(255, 232, 168, 0.24)');
  warm.addColorStop(0.65, 'rgba(255, 164, 72, 0.08)');
  warm.addColorStop(1.0, 'rgba(72, 14, 10, 0.58)');
  lg.fillStyle = warm;
  lg.fillRect(0, 0, S, S);
  lg.fillStyle = '#290705';
  lg.fillRect(0, 0, 12, S);
  lg.fillRect(S - 12, 0, 12, S);
  lg.fillStyle = '#c48d34';
  lg.fillRect(0, 0, S, 14);
  lg.fillRect(0, S - 14, S, 14);
  lg.strokeStyle = 'rgba(242, 202, 114, 0.85)';
  lg.lineWidth = 2.6;
  lg.strokeRect(12, 14, S - 24, S - 28);

  // 降采样到 64×64 生成真实 3D 浮雕高度图（亮度 + 局部边缘显著性 + 主体抬升）
  const G = 64;
  const luma = new Float32Array(G * G);
  const alphaG = new Float32Array(G * G);
  const rgbG = new Uint8ClampedArray(G * G * 3);
  for (let gy = 0; gy < G; gy++) {
    const sy = Math.min(S - 1, Math.floor((gy + 0.5) * (S / G)));
    for (let gx = 0; gx < G; gx++) {
      const sx = Math.min(S - 1, Math.floor((gx + 0.5) * (S / G)));
      const o = (sy * S + sx) * 4;
      const gi = gy * G + gx;
      const r = d[o], gr = d[o + 1], b = d[o + 2];
      rgbG[gi * 3] = r; rgbG[gi * 3 + 1] = gr; rgbG[gi * 3 + 2] = b;
      luma[gi] = (0.299 * r + 0.587 * gr + 0.114 * b) / 255;
      alphaG[gi] = alphaMask[sy * S + sx];
    }
  }

  // Sobel 边缘显著性 + 柔和圆顶基座，让面部/物体轮廓有清晰 3D 浮雕起伏
  const rawH = new Float32Array(G * G);
  for (let gy = 0; gy < G; gy++) {
    for (let gx = 0; gx < G; gx++) {
      const gi = gy * G + gx;
      const xm = Math.max(0, gx - 1), xp = Math.min(G - 1, gx + 1);
      const ym = Math.max(0, gy - 1), yp = Math.min(G - 1, gy + 1);
      const dx = luma[gy * G + xp] - luma[gy * G + xm];
      const dy = luma[yp * G + gx] - luma[ym * G + gx];
      const edge = Math.min(1, Math.hypot(dx, dy) * 2.4);

      const nx = (gx / (G - 1)) * 2 - 1;
      const ny = (gy / (G - 1)) * 2 - 1;
      const r2 = nx * nx + ny * ny;
      const dome = r2 < 1 ? Math.sqrt(1 - r2) : 0;

      // 浮雕高度 = 柔顶曲率 + 明暗起伏 + 边缘微凸；去底模式下主体整体前凸！
      const baseLift = cutout ? alphaG[gi] * 0.42 : 0.16 * dome;
      const relief = (luma[gi] * 0.58 + edge * 0.28 + dome * 0.24) * alphaG[gi];
      rawH[gi] = Math.min(1, baseLift + relief * 0.78);
    }
  }

  // 两次 3×3 高斯平滑，保证 3D 表面温润如玉、无尖刺噪点
  let hA = rawH;
  let hB = new Float32Array(G * G);
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < G; y++) {
      const ym = Math.max(0, y - 1), yp = Math.min(G - 1, y + 1);
      for (let x = 0; x < G; x++) {
        const xm = Math.max(0, x - 1), xp = Math.min(G - 1, x + 1);
        const i = y * G + x;
        hB[i] = (
          hA[ym * G + xm] + hA[ym * G + x] * 2 + hA[ym * G + xp] +
          hA[y * G + xm] * 2 + hA[i] * 4 + hA[y * G + xp] * 2 +
          hA[yp * G + xm] + hA[yp * G + x] * 2 + hA[yp * G + xp]
        ) / 16;
      }
    }
    const tmp = hA; hA = hB; hB = tmp;
  }

  return { canvas: cv, lanternCanvas: lcv, heightGrid: hA, alphaGrid: alphaG, rgbGrid: rgbG, gridSize: G };
}

/** 构造双面 3D 浮雕圆盘几何体（正面 + 背面，Z 轴随照片高度图真实凸起！） */
function buildReliefDiscGeometry(heightGrid: Float32Array, gridSize: number, segs = 38): THREE.BufferGeometry {
  const halfVerts = (segs + 1) * (segs + 1);
  const totalVerts = halfVerts * 2;
  const positions = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const heights = new Float32Array(totalVerts);
  const sides = new Float32Array(totalVerts);
  const indices: number[] = [];

  const sampleH = (u: number, v: number) => {
    const gx = Math.min(gridSize - 1, Math.max(0, Math.round(u * (gridSize - 1))));
    const gy = Math.min(gridSize - 1, Math.max(0, Math.round((1 - v) * (gridSize - 1))));
    return heightGrid[gy * gridSize + gx];
  };

  const R = 0.44;
  // 方形网格映射到平滑圆形域（Squircular mapping，边缘极匀称）
  for (let side = 0; side < 2; side++) {
    const sign = side === 0 ? 1 : -1;
    const baseV = side * halfVerts;
    for (let iy = 0; iy <= segs; iy++) {
      const ty = (iy / segs) * 2 - 1;
      for (let ix = 0; ix <= segs; ix++) {
        const tx = (ix / segs) * 2 - 1;
        // 椭圆磁盘映射：保留圆周光滑且内部均匀
        const cx = tx * Math.sqrt(Math.max(0, 1 - 0.5 * ty * ty));
        const cy = ty * Math.sqrt(Math.max(0, 1 - 0.5 * tx * tx));
        const u = cx * 0.5 + 0.5;
        const v = cy * 0.5 + 0.5;
        const h = sampleH(side === 0 ? u : 1 - u, v);
        const edgePin = 1 - THREE.MathUtils.smoothstep(Math.hypot(cx, cy), 0.88, 1.0);

        const vi = baseV + iy * (segs + 1) + ix;
        positions[vi * 3] = cx * R;
        positions[vi * 3 + 1] = cy * R;
        positions[vi * 3 + 2] = sign * 0.025;
        uvs[vi * 2] = side === 0 ? u : 1 - u;
        uvs[vi * 2 + 1] = v;
        heights[vi] = h * edgePin;
        sides[vi] = sign;
      }
    }

    for (let iy = 0; iy < segs; iy++) {
      for (let ix = 0; ix < segs; ix++) {
        const a = baseV + iy * (segs + 1) + ix;
        const b = a + 1;
        const c = a + (segs + 1);
        const d = c + 1;
        if (side === 0) {
          indices.push(a, b, d, a, d, c);
        } else {
          indices.push(a, d, b, a, c, d);
        }
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('aHeight', new THREE.BufferAttribute(heights, 1));
  geo.setAttribute('aSide', new THREE.BufferAttribute(sides, 1));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

/** 构造 3D 粒子全息微雕几何体（将照片像素转化为立体悬浮的彩色粒子云） */
function buildHoloPointGeometry(
  heightGrid: Float32Array,
  alphaGrid: Float32Array,
  rgbGrid: Uint8ClampedArray,
  gridSize: number
): THREE.BufferGeometry {
  const posList: number[] = [];
  const colList: number[] = [];
  const hList: number[] = [];
  const seedList: number[] = [];
  const R = 0.43;

  // 步长 2 采样（约 600~900 有效点，兼顾清晰轮廓与 36 件并发 90+ FPS 流畅度）
  for (let gy = 0; gy < gridSize; gy += 2) {
    for (let gx = 0; gx < gridSize; gx += 2) {
      const nx = (gx / (gridSize - 1)) * 2 - 1;
      const ny = 1 - (gy / (gridSize - 1)) * 2;
      if (nx * nx + ny * ny > 0.94) continue;
      const gi = gy * gridSize + gx;
      const a = alphaGrid[gi];
      if (a < 0.16) continue;
      const h = heightGrid[gi];
      const r = rgbGrid[gi * 3] / 255;
      const g = rgbGrid[gi * 3 + 1] / 255;
      const b = rgbGrid[gi * 3 + 2] / 255;

      // 正反两层微错位粒子，转到侧面也有饱满 3D 雕塑体积！
      for (const side of [1, -1]) {
        posList.push(nx * R, ny * R, side * 0.02);
        colList.push(r, g, b);
        hList.push(side * h);
        seedList.push((Math.sin(gi * 12.9898 + side * 78.233) * 43758.5453) % 1);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posList, 3));
  geo.setAttribute('aColor', new THREE.Float32BufferAttribute(colList, 3));
  geo.setAttribute('aHeight', new THREE.Float32BufferAttribute(hList, 1));
  geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seedList, 1));
  geo.computeBoundingSphere();
  return geo;
}

/* ============================================================
   2. 3 张内置东方美学示例图（方便零准备一键体验 3D 照片挂满全树！）
   ============================================================ */
function makeDemoArtwork(kind: 'plum' | 'koi' | 'crane'): { canvas: HTMLCanvasElement; name: string } {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;

  if (kind === 'plum') {
    // 踏雪红梅（高对比深墨底 + 鲜红梅朵 + 暖金花蕊 → 3D 浮雕与去底效果惊艳）
    const bg = g.createRadialGradient(S * 0.5, S * 0.5, 40, S * 0.5, S * 0.5, S * 0.65);
    bg.addColorStop(0, '#1e161d');
    bg.addColorStop(1, '#09070a');
    g.fillStyle = bg;
    g.fillRect(0, 0, S, S);
    // 苍劲暗梅枝
    g.strokeStyle = '#5e3c28';
    g.lineWidth = 14;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(70, 410);
    g.bezierCurveTo(180, 320, 260, 260, 430, 150);
    g.moveTo(220, 290);
    g.quadraticCurveTo(210, 190, 150, 120);
    g.stroke();
    // 饱满五瓣绯红梅花
    const drawPlum = (cx: number, cy: number, r: number) => {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        const px = cx + Math.cos(a) * r * 0.56;
        const py = cy + Math.sin(a) * r * 0.56;
        const pg = g.createRadialGradient(px, py, r * 0.05, px, py, r * 0.52);
        pg.addColorStop(0, '#ffcbd4');
        pg.addColorStop(0.55, '#eb344c');
        pg.addColorStop(1, '#8c1022');
        g.fillStyle = pg;
        g.beginPath();
        g.arc(px, py, r * 0.44, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#ffe285';
      g.beginPath(); g.arc(cx, cy, r * 0.16, 0, Math.PI * 2); g.fill();
    };
    drawPlum(256, 250, 96);
    drawPlum(162, 168, 56);
    drawPlum(355, 192, 62);
    drawPlum(188, 352, 48);
    return { canvas: c, name: '踏雪红梅' };
  }

  if (kind === 'koi') {
    // 金鲤戏莲
    const bg = g.createRadialGradient(S * 0.5, S * 0.5, 30, S * 0.5, S * 0.5, S * 0.65);
    bg.addColorStop(0, '#0d3632');
    bg.addColorStop(1, '#041212');
    g.fillStyle = bg;
    g.fillRect(0, 0, S, S);
    // 翡翠荷叶
    g.fillStyle = '#1d8a74';
    g.beginPath(); g.arc(348, 340, 88, 0.2, Math.PI * 1.9); g.lineTo(348, 340); g.fill();
    // 游动红金锦鲤
    g.save();
    g.translate(256, 256);
    g.rotate(-0.45);
    const kg = g.createLinearGradient(-130, 0, 130, 0);
    kg.addColorStop(0, '#fff2c2');
    kg.addColorStop(0.35, '#ff8e30');
    kg.addColorStop(0.75, '#e82e1e');
    kg.addColorStop(1, '#ffcf66');
    g.fillStyle = kg;
    g.beginPath();
    g.moveTo(132, 0);
    g.bezierCurveTo(92, -68, -28, -56, -110, -14);
    g.lineTo(-158, -56);
    g.quadraticCurveTo(-132, 0, -158, 56);
    g.lineTo(-110, 14);
    g.bezierCurveTo(-28, 56, 92, 68, 132, 0);
    g.fill();
    // 锦鲤金斑
    g.fillStyle = '#fff5dc';
    g.beginPath(); g.ellipse(42, -8, 28, 18, 0.2, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(-28, 10, 24, 14, -0.3, 0, Math.PI * 2); g.fill();
    // 鱼眼
    g.fillStyle = '#1a0a05';
    g.beginPath(); g.arc(98, -14, 7, 0, Math.PI * 2); g.fill();
    g.restore();
    return { canvas: c, name: '金鲤戏莲' };
  }

  // 瑞鹤祥云
  const bg = g.createRadialGradient(S * 0.5, S * 0.45, 30, S * 0.5, S * 0.5, S * 0.65);
  bg.addColorStop(0, '#1c2b3d');
  bg.addColorStop(1, '#070b12');
  g.fillStyle = bg;
  g.fillRect(0, 0, S, S);
  // 满月金轮底托
  const mg = g.createRadialGradient(256, 236, 12, 256, 236, 132);
  mg.addColorStop(0, '#fff7dc');
  mg.addColorStop(0.7, '#f2ca74');
  mg.addColorStop(1, 'rgba(242,202,116,0)');
  g.fillStyle = mg;
  g.beginPath(); g.arc(256, 236, 132, 0, Math.PI * 2); g.fill();
  // 展翅白鹤剪影
  g.fillStyle = '#fffaf0';
  g.beginPath();
  g.moveTo(256, 265);
  g.bezierCurveTo(190, 175, 118, 165, 86, 224);
  g.bezierCurveTo(150, 236, 195, 275, 256, 286);
  g.bezierCurveTo(318, 275, 362, 236, 426, 224);
  g.bezierCurveTo(394, 165, 322, 175, 256, 265);
  g.fill();
  // 鹤颈与丹顶
  g.strokeStyle = '#fffaf0';
  g.lineWidth = 14;
  g.lineCap = 'round';
  g.beginPath(); g.moveTo(256, 268); g.quadraticCurveTo(270, 210, 294, 176); g.stroke();
  g.fillStyle = '#e62c22';
  g.beginPath(); g.arc(294, 172, 9, 0, Math.PI * 2); g.fill();
  // 祥云金带
  g.strokeStyle = '#ffd982';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(118, 355);
  g.bezierCurveTo(190, 318, 240, 392, 316, 350);
  g.bezierCurveTo(360, 326, 394, 344, 412, 362);
  g.stroke();
  return { canvas: c, name: '瑞鹤祥云' };
}

/* ============================================================
   3. 主管理器：多品种管理 × 4 种 3D 造型 × 1~36 件挂满苍松
   ============================================================ */
export function createPhotoOrnaments(glowTex: THREE.Texture): PhotoOrnamentsHandle {
  const group = new THREE.Group();
  group.name = 'photoOrnaments';

  const config: PhotoOrnamentsConfig = {
    style: 'relief',
    count: 12,
    autoCount: false,
    depth: 1.0,
    scale: 1.0,
    opacity: 0.96,
    cutout: false,
    spin: true
  };

  const varieties: ProcessedPhotoAssets[] = [];
  const sharedUniforms = {
    uDepth: { value: config.depth },
    uOpacity: { value: config.opacity },
    uTime: { value: 0 },
    uPixel: { value: 600 },
    uGoldColor: { value: new THREE.Color(0xdca94a) }
  };

  // 共享基础结构几何体与材质（36 件挂饰共享，极大节省显存）
  const cordGeo = new THREE.CylinderGeometry(0.010, 0.010, 1.0, 5);
  const jumpRingGeo = new THREE.TorusGeometry(0.062, 0.014, 8, 16);
  const bezelGeo = new THREE.TorusGeometry(0.455, 0.036, 12, 42);
  const outerRingGeo = new THREE.TorusGeometry(0.515, 0.013, 8, 48);
  const crystalShellGeo = new THREE.SphereGeometry(0.50, 24, 18);
  const capGeo = new THREE.CylinderGeometry(0.09, 0.14, 0.09, 8);
  const beadGeo = new THREE.SphereGeometry(0.052, 8, 8);
  const tasselGeo = new THREE.CylinderGeometry(0.016, 0.046, 0.48, 7);
  // 走马宫灯结构
  const lRoofGeo = new THREE.ConeGeometry(0.46, 0.22, 6);
  const lRimGeo = new THREE.CylinderGeometry(0.42, 0.44, 0.055, 6);
  const lBodyGeo = new THREE.CylinderGeometry(0.37, 0.33, 0.68, 6, 1, false);
  const lBaseGeo = new THREE.CylinderGeometry(0.34, 0.22, 0.12, 6);

  const goldMat = new THREE.MeshBasicMaterial({ color: 0xcf9b3e, transparent: true, opacity: 0.96 });
  const tasselMat = new THREE.MeshBasicMaterial({ color: 0xc41e1a, transparent: true, opacity: 0.95 });

  // 半透明琉璃晶球外壳着色器（边缘玉光反射、中心澄澈不糊照片）
  const crystalShellMat = new THREE.ShaderMaterial({
    uniforms: {
      uGold: sharedUniforms.uGoldColor,
      uOpacity: sharedUniforms.uOpacity
    },
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix) * normal);
        vV = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uGold;
      uniform float uOpacity;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vec3 N = normalize(vN);
        vec3 V = normalize(vV);
        float fresnel = pow(1.0 - max(0.0, dot(N, V)), 2.6);
        vec3 L = normalize(vec3(0.55, 0.72, 0.65));
        float spec = pow(max(0.0, dot(reflect(-L, N), V)), 24.0);
        vec3 col = mix(vec3(0.75, 0.94, 0.98), uGold, 0.48) * fresnel * 1.15 + vec3(1.0, 0.97, 0.88) * spec * 0.95;
        float a = clamp(fresnel * 0.62 + spec * 0.55, 0.0, 0.78) * uOpacity;
        gl_FragColor = vec4(col, a);
      }
    `
  });

  const haloMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffc670,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.24
  });

  /** 为一种上传的照片生成共享的 3D 浮雕材质、琉璃内芯材质、走马灯材质、粒子微雕材质 */
  function createVarietyAssets(
    id: string,
    name: string,
    src: string,
    img: HTMLImageElement | HTMLCanvasElement,
    cutout: boolean
  ): ProcessedPhotoAssets {
    const { canvas, lanternCanvas, heightGrid, alphaGrid, rgbGrid, gridSize } = extractPhotoMaps(img, cutout);
    const colorTex = new THREE.CanvasTexture(canvas);
    colorTex.colorSpace = THREE.SRGBColorSpace;
    colorTex.anisotropy = 4;

    const lanternTex = new THREE.CanvasTexture(lanternCanvas);
    lanternTex.colorSpace = THREE.SRGBColorSpace;
    lanternTex.wrapS = THREE.RepeatWrapping;
    lanternTex.wrapT = THREE.ClampToEdgeWrapping;
    lanternTex.repeat.set(3, 1);

    const reliefGeo = buildReliefDiscGeometry(heightGrid, gridSize, 38);
    const holoGeo = buildHoloPointGeometry(heightGrid, alphaGrid, rgbGrid, gridSize);

    // 真实 3D 浮雕着色器（使用屏幕空间微分成真实立体法线，让每一毫米照片浮雕受月光与金边打光！）
    const makeReliefMaterial = (insideCrystal: boolean) => new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: colorTex },
        uDepth: sharedUniforms.uDepth,
        uOpacity: sharedUniforms.uOpacity,
        uGold: sharedUniforms.uGoldColor,
        uCrystal: { value: insideCrystal ? 1.0 : 0.0 }
      },
      transparent: true,
      depthWrite: !cutout,
      vertexShader: /* glsl */ `
        attribute float aHeight;
        attribute float aSide;
        uniform float uDepth, uCrystal;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying float vHeight;
        varying float vSide;
        void main() {
          vUv = uv;
          vHeight = aHeight;
          vSide = aSide;
          vec3 p = position;
          float maxExtrude = uCrystal > 0.5 ? 0.16 : 0.24;
          p.z += aSide * aHeight * maxExtrude * uDepth;
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform float uOpacity, uDepth, uCrystal;
        uniform vec3 uGold;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying float vHeight;
        varying float vSide;
        void main() {
          vec4 tex = texture2D(uMap, vUv);
          float r = length(vUv * 2.0 - 1.0);
          float edgeMask = 1.0 - smoothstep(0.92, 0.995, r);
          float alpha = tex.a * edgeMask * uOpacity;
          if (alpha < 0.04) discard;

          // 基于真实 3D 位移表面求导得到立体浮雕法线
          vec3 dpdx = dFdx(vWorldPos);
          vec3 dpdy = dFdy(vWorldPos);
          vec3 N = normalize(cross(dpdx, dpdy));
          if (!gl_FrontFacing) N = -N;
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 Lmoon = normalize(vec3(0.42, 0.65, 0.72));
          vec3 Lwarm = normalize(vec3(-0.35, -0.25, 0.85));

          float diff = max(0.0, dot(N, Lmoon)) * 0.40 + max(0.0, dot(N, Lwarm)) * 0.16 + 0.46;
          float spec = pow(max(0.0, dot(reflect(-Lmoon, N), V)), 22.0) * (0.14 + 0.20 * uDepth);
          float rim = pow(1.0 - max(0.0, dot(N, V)), 2.8);

          // 凹陷微暗、高凸微亮，同时压制过曝防止高光人像泛白
          float ao = mix(0.80, 1.02, clamp(vHeight, 0.0, 1.0));
          vec3 col = tex.rgb * diff * ao;
          col += uGold * (spec * 0.58 + rim * 0.20 * (0.4 + 0.6 * uDepth));
          if (uCrystal > 0.5) col += vec3(0.05, 0.09, 0.10) * rim;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });

    const reliefMat = makeReliefMaterial(false);
    const crystalCoreMat = makeReliefMaterial(true);

    const lanternBodyMat = new THREE.MeshBasicMaterial({
      map: lanternTex,
      color: 0xffffff,
      transparent: true,
      opacity: config.opacity
    });

    // 3D 粒子微雕材质（每一颗像素点按高度向 Z 轴立体凸起并微微呼吸闪烁）
    const holoMat = new THREE.ShaderMaterial({
      uniforms: {
        uDepth: sharedUniforms.uDepth,
        uOpacity: sharedUniforms.uOpacity,
        uTime: sharedUniforms.uTime,
        uPixel: sharedUniforms.uPixel
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aHeight;
        attribute float aSeed;
        uniform float uDepth, uTime, uPixel;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec3 p = position;
          p.z += aHeight * 0.26 * uDepth;
          float breath = sin(uTime * 2.1 + aSeed * 30.0) * 0.008;
          p.z += breath;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(0.072 * uPixel / max(0.8, -mv.z), 1.4, 7.5);
          vColor = aColor * 1.18 + vec3(0.08, 0.06, 0.02) * abs(aHeight);
          vAlpha = 0.78 + 0.22 * sin(uTime * 2.6 + aSeed * 40.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec2 q = gl_PointCoord - 0.5;
          float d = length(q);
          if (d > 0.5) discard;
          float g = smoothstep(0.5, 0.06, d);
          gl_FragColor = vec4(vColor * (0.45 + 0.85 * g), g * vAlpha * uOpacity);
        }
      `
    });

    return {
      id, name, src, hidden: false, img,
      colorTex, lanternTex, reliefGeo, holoGeo,
      reliefMat, crystalCoreMat, lanternBodyMat, holoMat,
      cutoutBuilt: cutout
    };
  }

  function disposeVarietyAssets(v: ProcessedPhotoAssets) {
    v.colorTex.dispose();
    v.lanternTex.dispose();
    v.reliefGeo.dispose();
    v.holoGeo.dispose();
    v.reliefMat.dispose();
    v.crystalCoreMat.dispose();
    v.lanternBodyMat.dispose();
    v.holoMat.dispose();
  }

  function rebuildVarietyForCutout(v: ProcessedPhotoAssets, cutout: boolean) {
    if (v.cutoutBuilt === cutout) return;
    const next = createVarietyAssets(v.id, v.name, v.src, v.img, cutout);
    next.hidden = v.hidden;
    disposeVarietyAssets(v);
    Object.assign(v, next);
  }

  /* ---------- 挂满全树实例管理 ---------- */
  interface OrnamentInstance {
    pivot: THREE.Group;
    spinGroup: THREE.Group;
    tasselPivot: THREE.Group;
    hitMesh: THREE.Object3D;
    varietyIndex: number;
    anchor: PhotoAnchor;
  }
  const instances: OrnamentInstance[] = [];

  function clearInstances() {
    for (const inst of instances) {
      group.remove(inst.pivot);
    }
    instances.length = 0;
  }

  function rebuildInstances() {
    clearInstances();
    const activeIndices: number[] = [];
    varieties.forEach((v, idx) => { if (!v.hidden) activeIndices.push(idx); });
    if (!activeIndices.length) return;

    // 同步当前 cutout 设定
    for (const idx of activeIndices) {
      rebuildVarietyForCutout(varieties[idx], config.cutout);
    }

    const desired = config.autoCount
      ? activeIndices.length
      : Math.max(1, Math.min(MAX_PHOTO_INSTANCES, Math.round(config.count)));

    for (let i = 0; i < desired; i++) {
      const anchor = PINE_PHOTO_ANCHORS[i];
      // 轮询分配各品种照片：上传几种就均匀挂几种！
      const varietyIndex = activeIndices[i % activeIndices.length];
      const v = varieties[varietyIndex];

      const pivot = new THREE.Group();
      pivot.position.set(anchor.x, anchor.y, anchor.z);
      pivot.userData = { varietyIndex, src: v.src, isPhotoOrnament: true };

      // 细金悬绳
      const cord = new THREE.Mesh(cordGeo, goldMat);
      cord.scale.set(1, anchor.cordLen, 1);
      cord.position.y = -anchor.cordLen * 0.5;
      pivot.add(cord);

      // 挂件主旋转体
      const spinGroup = new THREE.Group();
      spinGroup.position.y = -anchor.cordLen - 0.52 * anchor.scaleMul * config.scale;
      spinGroup.scale.setScalar(anchor.scaleMul * config.scale);

      let hitMesh: THREE.Object3D;
      let tasselY = -0.56;

      if (config.style === 'relief') {
        // 1. 3D 浮雕玉牌：真实起伏浮雕 + 双圈古铜金雕框 + 顶环 + 柔光晕
        const ring = new THREE.Mesh(jumpRingGeo, goldMat);
        ring.position.y = 0.50;
        spinGroup.add(ring);

        const bezel = new THREE.Mesh(bezelGeo, goldMat);
        spinGroup.add(bezel);
        const outer = new THREE.Mesh(outerRingGeo, goldMat);
        spinGroup.add(outer);

        const reliefMesh = new THREE.Mesh(v.reliefGeo, v.reliefMat);
        reliefMesh.renderOrder = 4;
        reliefMesh.userData = { varietyIndex, src: v.src };
        spinGroup.add(reliefMesh);
        hitMesh = reliefMesh;

        const halo = new THREE.Sprite(haloMat);
        halo.scale.set(1.55, 1.55, 1);
        spinGroup.add(halo);
        tasselY = -0.52;
      } else if (config.style === 'crystal') {
        // 2. 3D 琉璃晶球：透亮光球包裹 3D 照片浮雕内核 + 金冠托 + 流苏
        const cap = new THREE.Mesh(capGeo, goldMat);
        cap.position.y = 0.50;
        spinGroup.add(cap);
        const ring = new THREE.Mesh(jumpRingGeo, goldMat);
        ring.position.y = 0.57;
        spinGroup.add(ring);

        const core = new THREE.Mesh(v.reliefGeo, v.crystalCoreMat);
        core.scale.setScalar(0.84);
        core.renderOrder = 4;
        core.userData = { varietyIndex, src: v.src };
        spinGroup.add(core);

        const shell = new THREE.Mesh(crystalShellGeo, crystalShellMat);
        shell.renderOrder = 5;
        shell.userData = { varietyIndex, src: v.src };
        spinGroup.add(shell);
        hitMesh = shell;

        const halo = new THREE.Sprite(haloMat);
        halo.scale.set(1.65, 1.65, 1);
        spinGroup.add(halo);
        tasselY = -0.52;
      } else if (config.style === 'lantern') {
        // 3. 3D 走马宫灯：六角透光照片灯身 + 翘檐金顶 + 暖烛外晕 + 流苏
        const roof = new THREE.Mesh(lRoofGeo, goldMat);
        roof.position.y = 0.44;
        spinGroup.add(roof);
        const topRim = new THREE.Mesh(lRimGeo, goldMat);
        topRim.position.y = 0.33;
        spinGroup.add(topRim);

        const body = new THREE.Mesh(lBodyGeo, v.lanternBodyMat);
        body.position.y = -0.02;
        body.renderOrder = 4;
        body.userData = { varietyIndex, src: v.src };
        spinGroup.add(body);
        hitMesh = body;

        const base = new THREE.Mesh(lBaseGeo, goldMat);
        base.position.y = -0.40;
        spinGroup.add(base);

        const halo = new THREE.Sprite(haloMat);
        halo.scale.set(1.75, 1.75, 1);
        spinGroup.add(halo);
        tasselY = -0.46;
      } else {
        // 4. 3D 粒子微雕：深度悬浮彩色粒子云 + 细金月环
        const ring = new THREE.Mesh(jumpRingGeo, goldMat);
        ring.position.y = 0.53;
        spinGroup.add(ring);
        const outer = new THREE.Mesh(outerRingGeo, goldMat);
        spinGroup.add(outer);

        const pts = new THREE.Points(v.holoGeo, v.holoMat);
        pts.renderOrder = 5;
        spinGroup.add(pts);

        // 透明隐形点选碰撞球，让粒子微雕同样可点击放大预览
        const hit = new THREE.Mesh(
          new THREE.CircleGeometry(0.46, 16),
          new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })
        );
        hit.userData = { varietyIndex, src: v.src };
        spinGroup.add(hit);
        hitMesh = hit;
        tasselY = -0.52;
      }

      // 独立摇摆的朱红长流苏
      const tasselPivot = new THREE.Group();
      tasselPivot.position.y = tasselY;
      const bead = new THREE.Mesh(beadGeo, goldMat);
      bead.position.y = -0.03;
      tasselPivot.add(bead);
      const tassel = new THREE.Mesh(tasselGeo, tasselMat);
      tassel.position.y = -0.28;
      tasselPivot.add(tassel);
      spinGroup.add(tasselPivot);

      pivot.add(spinGroup);
      group.add(pivot);
      instances.push({ pivot, spinGroup, tasselPivot, hitMesh, varietyIndex, anchor });
    }
  }

  async function addPhotoImage(
    img: HTMLImageElement | HTMLCanvasElement,
    src: string,
    name?: string
  ): Promise<boolean> {
    if (varieties.length >= MAX_PHOTO_VARIETIES) return false;
    const id = 'pv_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    const label = name || `照片 ${varieties.length + 1}`;
    const assets = createVarietyAssets(id, label, src, img, config.cutout);
    varieties.push(assets);
    rebuildInstances();
    return true;
  }

  function removeVariety(index: number) {
    if (index < 0 || index >= varieties.length) return;
    const [removed] = varieties.splice(index, 1);
    if (removed.src.startsWith('blob:')) URL.revokeObjectURL(removed.src);
    disposeVarietyAssets(removed);
    rebuildInstances();
  }

  function toggleVarietyHidden(index: number) {
    const v = varieties[index];
    if (!v) return;
    v.hidden = !v.hidden;
    rebuildInstances();
  }

  function clearAll() {
    for (const v of varieties) {
      if (v.src.startsWith('blob:')) URL.revokeObjectURL(v.src);
      disposeVarietyAssets(v);
    }
    varieties.length = 0;
    clearInstances();
  }

  async function addDemoVarieties() {
    const kinds: Array<'plum' | 'koi' | 'crane'> = ['plum', 'koi', 'crane'];
    for (const k of kinds) {
      if (varieties.length >= MAX_PHOTO_VARIETIES) break;
      const { canvas, name } = makeDemoArtwork(k);
      const src = canvas.toDataURL('image/png');
      const assets = createVarietyAssets('demo_' + k + '_' + Date.now(), name, src, canvas, config.cutout);
      varieties.push(assets);
    }
    rebuildInstances();
  }

  function setConfig(patch: Partial<PhotoOrnamentsConfig>) {
    const needRebuild =
      (patch.style !== undefined && patch.style !== config.style) ||
      (patch.count !== undefined && patch.count !== config.count) ||
      (patch.autoCount !== undefined && patch.autoCount !== config.autoCount) ||
      (patch.cutout !== undefined && patch.cutout !== config.cutout);

    Object.assign(config, patch);
    config.count = Math.max(1, Math.min(MAX_PHOTO_INSTANCES, Math.round(config.count)));
    config.depth = Math.max(0, Math.min(2.0, config.depth));
    config.scale = Math.max(0.5, Math.min(1.8, config.scale));
    config.opacity = Math.max(0.25, Math.min(1.0, config.opacity));

    sharedUniforms.uDepth.value = config.depth;
    sharedUniforms.uOpacity.value = config.opacity;
    for (const v of varieties) {
      v.lanternBodyMat.opacity = config.opacity;
    }

    if (needRebuild) {
      rebuildInstances();
    } else if (patch.scale !== undefined) {
      for (const inst of instances) {
        inst.spinGroup.scale.setScalar(inst.anchor.scaleMul * config.scale);
        inst.spinGroup.position.y = -inst.anchor.cordLen - 0.52 * inst.anchor.scaleMul * config.scale;
      }
    }
  }

  function setThemeGold(gold: THREE.Color, tassel: THREE.Color) {
    goldMat.color.copy(gold).multiplyScalar(0.84);
    tasselMat.color.copy(tassel);
    sharedUniforms.uGoldColor.value.copy(gold);
    haloMat.color.copy(gold);
  }

  function getInteractiveObjects(): THREE.Object3D[] {
    return instances.map(i => i.hitMesh);
  }

  function pickMesh(raycaster: THREE.Raycaster) {
    if (!instances.length) return null;
    const hits = raycaster.intersectObjects(getInteractiveObjects(), false);
    if (!hits.length) return null;
    const obj = hits[0].object;
    const ud = obj.userData as { src?: string; varietyIndex?: number };
    if (!ud.src) return null;
    return { src: ud.src, varietyIndex: ud.varietyIndex ?? 0, object: obj };
  }

  function update(time: number, _dt: number, opts: { breeze: number; opacity: number; pixelHeight: number }) {
    sharedUniforms.uTime.value = time;
    sharedUniforms.uOpacity.value = config.opacity * opts.opacity;
    sharedUniforms.uPixel.value = opts.pixelHeight;
    goldMat.opacity = 0.96 * opts.opacity;
    tasselMat.opacity = 0.95 * opts.opacity;
    haloMat.opacity = 0.22 * opts.opacity;

    const swayAmp = 0.026 + opts.breeze * 0.075;
    for (let i = 0; i < instances.length; i++) {
      const inst = instances[i];
      const ph = inst.anchor.phase;
      // 随松风自然轻摆，与 22 盏宫灯同频呼吸
      inst.pivot.rotation.z = Math.sin(time * (1.45 + opts.breeze * 0.85) + ph) * swayAmp;
      inst.pivot.rotation.x = Math.cos(time * 1.1 + ph * 1.3) * swayAmp * 0.42;
      inst.tasselPivot.rotation.z = Math.sin(time * (2.1 + opts.breeze * 1.1) + ph - 0.7) * (swayAmp * 1.55);

      if (config.spin) {
        if (config.style === 'lantern') {
          // 走马宫灯平稳匀速自转
          inst.spinGroup.rotation.y = time * 0.48 + ph;
        } else {
          // 浮雕玉牌 / 琉璃晶球 / 粒子微雕左右优雅摆转，充分展示 3D 立体纵深同时正面常朝观者
          inst.spinGroup.rotation.y = Math.sin(time * 0.58 + ph) * 0.68;
        }
      } else {
        inst.spinGroup.rotation.y = 0;
      }
    }
  }

  function dispose() {
    clearAll();
    cordGeo.dispose(); jumpRingGeo.dispose(); bezelGeo.dispose(); outerRingGeo.dispose();
    crystalShellGeo.dispose(); capGeo.dispose(); beadGeo.dispose(); tasselGeo.dispose();
    lRoofGeo.dispose(); lRimGeo.dispose(); lBodyGeo.dispose(); lBaseGeo.dispose();
    goldMat.dispose(); tasselMat.dispose(); crystalShellMat.dispose(); haloMat.dispose();
  }

  return {
    group,
    config,
    varieties: () => varieties.map(v => ({ id: v.id, name: v.name, src: v.src, hidden: v.hidden })),
    instanceCount: () => instances.length,
    addPhotoImage,
    removeVariety,
    toggleVarietyHidden,
    clearAll,
    addDemoVarieties,
    setConfig,
    setThemeGold,
    pickMesh,
    getInteractiveObjects,
    update,
    dispose
  };
}
