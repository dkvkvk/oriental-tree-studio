import * as THREE from 'three';
import type { CloudPadSpec, PlumClusterSpec } from './pineSculpture';

export interface PineCanopyMeta {
  kind: Uint8Array;
  t: Float32Array;
  ci: Uint8Array;
  sub: Uint8Array;
  seed: Float32Array;
}

export interface PineCanopyData {
  aTree: Float32Array;
  aShapeA: Float32Array;
  aShapeB: Float32Array;
  aSize: Float32Array;
  aSeed: Float32Array;
  aKind: Float32Array;
  meta: PineCanopyMeta;
}

export interface PineCanopyPalette {
  foA: THREE.Color;
  foB: THREE.Color;
  foC: THREE.Color;
  band: THREE.Color;
  bandB: THREE.Color;
  petal: THREE.Color;
  lanternGold: THREE.Color;
  lanternBody: THREE.Color;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function srnd(i: number, s: number): number {
  const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * 为迎客苍松雕塑采样 26,000 颗粒子：
 * - 75.0% 分层盆景青绿云片松冠（平底阴面 + 翠玉松腹 + 洒金冠顶）
 * -  9.5% 左右飞翘金尖与逸散流金星屑
 * - 11.5% 附枝绯红寒梅五瓣花簇（带金蕊）
 * -  4.0% 绕枝流萤与根际微金轻霭
 */
export function samplePineCanopy(
  n: number,
  cloudPads: CloudPadSpec[],
  plumClusters: PlumClusterSpec[]
): PineCanopyData {
  const aTree = new Float32Array(n * 3);
  const aShapeA = new Float32Array(n * 3);
  const aShapeB = new Float32Array(n * 3);
  const aSize = new Float32Array(n);
  const aSeed = new Float32Array(n);
  const aKind = new Float32Array(n);

  const meta: PineCanopyMeta = {
    kind: new Uint8Array(n),
    t: new Float32Array(n),
    ci: new Uint8Array(n),
    sub: new Uint8Array(n),
    seed: new Float32Array(n)
  };

  // 加权云片采样表 + 为每片云松预生成 6 簇高低错落的盆景蓬松云朵
  let totalW = 0;
  const padCum: number[] = [];
  const padTufts: Array<Array<{ ox: number; oy: number; oz: number; rx: number; ry: number; rz: number }>> = [];
  for (let pi = 0; pi < cloudPads.length; pi++) {
    const pad = cloudPads[pi];
    totalW += pad.weight;
    padCum.push(totalW);
    const tufts: Array<{ ox: number; oy: number; oz: number; rx: number; ry: number; rz: number }> = [];
    for (let k = 0; k < 6; k++) {
      const u = (k / 5) * 2 - 1; // -1..+1 沿枝横展
      const arch = Math.cos(u * Math.PI * 0.44);
      tufts.push({
        ox: u * pad.rx * 0.62 + (srnd(pi * 19 + k, 1) - 0.5) * pad.rx * 0.22,
        oy: arch * pad.ry * 0.24 + (srnd(pi * 19 + k, 2) - 0.5) * pad.ry * 0.16,
        oz: (srnd(pi * 19 + k, 3) - 0.5) * pad.rz * 0.62,
        rx: pad.rx * (0.34 + 0.14 * arch),
        ry: pad.ry * (0.58 + 0.34 * arch),
        rz: pad.rz * (0.48 + 0.22 * arch)
      });
    }
    padTufts.push(tufts);
  }

  const tipPads = cloudPads.filter(p => p.tipDir !== 0);

  // 为每簇红梅预生成 6 朵紧贴枝桠的五瓣小梅花
  const plumBlossoms: Array<{ x: number; y: number; z: number; r: number; tilt: number }> = [];
  for (let ci = 0; ci < plumClusters.length; ci++) {
    const c = plumClusters[ci];
    for (let b = 0; b < 6; b++) {
      const a = (b / 6) * Math.PI * 2 + srnd(ci * 13 + b, 4) * 0.8;
      const dist = c.r * (0.18 + srnd(ci * 13 + b, 5) * 0.78);
      plumBlossoms.push({
        x: c.cx + Math.cos(a) * dist * 1.15,
        y: c.cy + Math.sin(a) * dist * 0.65,
        z: c.cz + (srnd(ci * 13 + b, 6) - 0.5) * c.r * 0.75,
        r: rand(0.16, 0.27),
        tilt: srnd(ci * 13 + b, 7) * Math.PI * 2
      });
    }
  }

  for (let i = 0; i < n; i++) {
    const p = i * 3;
    const roll = Math.random();
    const seed = Math.random();
    let kind = 0;
    let t = 0.5;
    let sub = 0;
    let size = 0.13;
    let x = 0, y = 5, z = 0;

    if (roll < 0.75) {
      // 1) 分层青绿盆景云片松冠
      kind = 0;
      const wPick = Math.random() * totalW;
      let pi = 0;
      while (pi < padCum.length - 1 && padCum[pi] < wPick) pi++;
      const pad = cloudPads[pi];
      const tufts = padTufts[pi];
      const tf = tufts[Math.floor(Math.random() * tufts.length)];

      // 偏壳层采样，保留松针云团轮廓的蓬松立体层次
      const th = rand(0, Math.PI * 2);
      const rr = Math.pow(Math.random(), 0.44);
      const dome = Math.sqrt(Math.max(0.02, 1 - rr * rr * 0.78));
      const isBelly = Math.random() < 0.18;
      const ny = isBelly ? rand(-0.26, 0.04) : Math.pow(Math.random(), 0.52) * dome;

      const lx0 = tf.ox + Math.cos(th) * rr * tf.rx + rand(-0.08, 0.08);
      const ly0 = tf.oy + ny * tf.ry + rand(-0.05, 0.05);
      const lz0 = tf.oz + Math.sin(th) * rr * tf.rz + rand(-0.08, 0.08);

      const cs = Math.cos(pad.tiltZ), sn = Math.sin(pad.tiltZ);
      x = pad.cx + lx0 * cs - ly0 * sn;
      y = pad.cy + lx0 * sn + ly0 * cs;
      z = pad.cz + lz0;

      const hNorm = clamp((ly0 + pad.ry * 0.28) / (pad.ry * 1.28), 0, 1);
      const rimNorm = clamp(Math.hypot(lx0 / pad.rx, lz0 / pad.rz), 0, 1);
      t = hNorm;
      // 冠顶与外沿洒金星芒松针（还原参考图青绿松冠顶端的熠熠金尘）
      sub = (hNorm > 0.72 || (hNorm > 0.50 && rimNorm > 0.80 && seed > 0.42)) ? 1 : 0;
      size = sub ? rand(0.12, 0.25) : rand(0.125, 0.235);
    } else if (roll < 0.845) {
      // 2) 左右飞翘鎏金松梢与逸散金星轻尘
      kind = 1;
      const pad = tipPads[Math.floor(Math.random() * tipPads.length)];
      const dir = pad.tipDir;
      const isSpark = Math.random() < 0.30;
      if (!isSpark) {
        const u = Math.pow(Math.random(), 0.72);
        const taper = 1 - u * 0.76;
        const span = 1.15 + pad.rx * 0.30;
        const lift = 0.65 + pad.ry * 0.48;
        x = pad.cx + dir * (pad.rx * 0.74 + u * span);
        y = pad.cy + pad.ry * 0.06 + Math.pow(u, 1.85) * lift + rand(-0.15, 0.15) * taper;
        z = pad.cz + rand(-0.52, 0.52) * taper;
        t = u;
        sub = u > 0.36 ? 1 : 0;
        size = rand(0.09, 0.20) * (0.72 + 0.35 * taper);
      } else {
        // 逸入玄黑夜空的流金星屑
        const u = rand(0.15, 1.75);
        x = pad.cx + dir * (pad.rx * 0.65 + u * 1.95) + rand(-0.5, 0.5);
        y = pad.cy + pad.ry * 0.35 + u * 0.95 + rand(-0.35, 0.75);
        z = pad.cz + rand(-1.0, 1.0);
        t = clamp(u / 1.75, 0, 1);
        sub = 2;
        size = rand(0.065, 0.145);
      }
    } else if (roll < 0.96) {
      // 3) 附枝绯红寒梅五瓣花簇（带金蕊）
      kind = 2;
      const bl = plumBlossoms[Math.floor(Math.random() * plumBlossoms.length)];
      const isStamen = Math.random() < 0.18;
      if (isStamen) {
        const a = rand(0, Math.PI * 2);
        const rr = bl.r * 0.24 * Math.sqrt(Math.random());
        x = bl.x + Math.cos(a) * rr;
        y = bl.y + Math.sin(a) * rr;
        z = bl.z + rand(-0.04, 0.08);
        sub = 2;
        size = rand(0.10, 0.17);
        t = 1;
      } else {
        const petalIdx = Math.floor(Math.random() * 5);
        const a = bl.tilt + (petalIdx * Math.PI * 2) / 5 + rand(-0.32, 0.32);
        const lobe = Math.pow(Math.max(0.15, Math.cos((a - bl.tilt) * 2.5)), 0.45);
        const rr = bl.r * (0.32 + 0.78 * Math.pow(Math.random(), 0.55)) * lobe;
        x = bl.x + Math.cos(a) * rr;
        y = bl.y + Math.sin(a) * rr;
        z = bl.z + rand(-0.08, 0.08);
        sub = 1;
        size = rand(0.13, 0.24);
        t = clamp(rr / Math.max(0.05, bl.r), 0, 1);
      }
    } else {
      // 4) 绕松流萤 + 盘根水际暖金微尘
      kind = 3;
      if (Math.random() < 0.68) {
        const pad = cloudPads[Math.floor(Math.random() * cloudPads.length)];
        x = pad.cx + rand(-pad.rx * 1.15, pad.rx * 1.15);
        y = Math.max(0.6, pad.cy + rand(-1.4, 1.2));
        z = pad.cz + rand(-1.8, 1.8);
        sub = 0;
        size = rand(0.08, 0.17);
        t = seed;
      } else {
        x = rand(-7.6, 1.6);
        y = rand(0.18, 1.45);
        z = rand(-1.8, 2.0);
        sub = 1;
        size = rand(0.08, 0.15);
        t = 1 - y / 1.5;
      }
    }

    aTree[p] = x;
    aTree[p + 1] = y;
    aTree[p + 2] = z;

    // 清风拂松时的风场漂移目标：约 65% 松针原位轻颤，35% 金屑与顶冠松粉随风向右优美卷流，绝不拆散松形
    const driftRunner = kind === 1 || kind === 3 || (kind === 0 && sub === 1 && seed > 0.35);
    let sx = x, sy = y, sz = z;
    if (driftRunner) {
      const gust = 2.6 + seed * 5.8;
      sx = x + gust;
      sy = y + 0.45 + Math.sin(x * 0.42 + seed * 6.28) * 1.15 + seed * 1.45;
      sz = z + Math.cos(x * 0.35 + seed * 9.0) * 1.35;
    } else {
      sx = x + 0.32 + seed * 0.62;
      sy = y + Math.sin(x * 0.6 + seed * 5.0) * 0.24;
      sz = z + (seed - 0.5) * 0.36;
    }
    aShapeA[p] = sx; aShapeA[p + 1] = sy; aShapeA[p + 2] = sz;
    aShapeB[p] = sx; aShapeB[p + 1] = sy; aShapeB[p + 2] = sz;

    aSize[i] = size;
    aSeed[i] = seed;
    aKind[i] = kind;
    meta.kind[i] = kind;
    meta.t[i] = t;
    meta.ci[i] = 0;
    meta.sub[i] = sub;
    meta.seed[i] = seed;
  }

  return { aTree, aShapeA, aShapeB, aSize, aSeed, aKind, meta };
}

/**
 * 为 26,000 颗苍松冠粒子着色：严控亮度上限，保留厚重青绿翡翠与洒金顶缘、绯红寒梅的漆画对比度
 */
export function paintPineCanopy(
  aColor: Float32Array,
  meta: PineCanopyMeta,
  c: PineCanopyPalette
): void {
  const { kind, t, sub, seed } = meta;
  const N = kind.length;
  const tmp = new THREE.Color();
  const white = new THREE.Color(0xffffff);

  for (let i = 0; i < N; i++) {
    const p = i * 3;
    const k = kind[i];
    const s = sub[i];
    const h = t[i];
    const sd = seed[i];
    let bright = 0.22;

    if (k === 0) {
      // 盆景云片：暗青底影 → 饱满翡翠松腹 → 冠顶洒金星光
      if (s === 1) {
        tmp.copy(c.foB).lerp(c.foC, 0.42 + 0.48 * sd);
        if (sd > 0.58) tmp.lerp(c.band, 0.65);
        bright = 0.34 + 0.28 * sd;
      } else {
        tmp.copy(c.foA).lerp(c.foB, Math.pow(h, 0.72));
        bright = 0.18 + 0.28 * h;
        if (sd > 0.88) {
          tmp.lerp(c.foC, 0.55);
          bright = 0.38;
        }
      }
    } else if (k === 1) {
      // 飞翘金尖与逸散金星
      if (s === 2) {
        tmp.copy(c.bandB).lerp(c.band, sd * 0.5);
        bright = 0.32 + 0.32 * sd;
      } else if (s === 1) {
        tmp.copy(c.band).lerp(c.bandB, h * 0.65);
        bright = 0.34 + 0.26 * h;
      } else {
        tmp.copy(c.foB).lerp(c.band, 0.52 + h * 0.4);
        bright = 0.24 + 0.18 * h;
      }
    } else if (k === 2) {
      // 绯红寒梅（朱红花瓣 + 灿金花蕊）
      if (s === 2) {
        tmp.copy(c.lanternGold).lerp(white, 0.35);
        bright = 0.68;
      } else {
        tmp.copy(c.petal).lerp(c.lanternBody, 0.35);
        if (sd > 0.78) tmp.lerp(white, 0.25);
        bright = 0.38 + 0.26 * (1 - h * 0.35 + sd * 0.35);
      }
    } else {
      // 流萤与根际微金轻尘
      if (s === 1) {
        tmp.copy(c.lanternGold).lerp(c.bandB, 0.4);
        bright = 0.28 + 0.24 * sd;
      } else {
        tmp.copy(c.foC).lerp(c.band, 0.55);
        bright = 0.36 + 0.30 * sd;
      }
    }

    aColor[p] = tmp.r * bright;
    aColor[p + 1] = tmp.g * bright;
    aColor[p + 2] = tmp.b * bright;
  }
}
