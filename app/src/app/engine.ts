// @ts-nocheck —— 3.1k 行由单文件 demo 迁入，内部仍有大量隐式类型；对外契约见 src/types/aurora.ts
/* ============================================================
   1. 基础
   ============================================================ */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { PingPongParticles } from '../webgpu/compute';
import { resolveBackend } from '../core/backend';
import { benchRecord, benchCount } from '../dev/bench';
import { FboParticles } from '../webgl/fboParticles';
import { GestureController } from '../core/gestureController';
import { SHAPE_KEYS, resolveShapeKey, resolveThemeKey } from '../core/presets';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, l, dt) => a + (b - a) * (1 - Math.exp(-l * dt));
const rand = (a, b) => a + Math.random() * (b - a);
const softstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const IS_TOUCH = matchMedia('(hover:none)').matches;
const LOW = IS_TOUCH || innerWidth < 820;
const Q = LOW ? 0.55 : 1;
let TREE_N = Math.round(26000 * Q);
const SKY_N = Math.round(4200 * Q);
const SNOW_N = Math.round(2800 * Q);
const LANTERN_N = LOW ? 20 : 36;
const FW_MAX = LOW ? 1500 : 2800;
const H = 11.2, R = 4.75, FINIAL_Y = H + 0.95;

const canvas = $('scene');
let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
} catch (err) {
  $('loader').innerHTML = '<div style="padding:40px;text-align:center;color:#9fb4cf;font-size:14px;line-height:2">' +
    '这个页面需要 WebGL 支持。<br>请用最新的 Chrome / Edge / Safari 打开，或在设置里开启硬件加速。</div>';
  throw err;
}
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, LOW ? 1.2 : 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.setClearColor(0x02040a, 1);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 400);

// 竖屏（手机）时视野更窄，按比例把机位往后退，让整棵树完整入画
function fitFactor() {
  const aspect = innerWidth / innerHeight;
  return aspect >= 1 ? 1 : Math.min(1.95, Math.pow(1 / aspect, 0.75));
}
let FIT = fitFactor();
let BASE_D = 27 * FIT;
let DIST_MIN = BASE_D * 0.68;
let DIST_MAX = BASE_D * 1.72;
camera.position.set(0, 5.6, BASE_D);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth * 0.62, innerHeight * 0.62), LOW ? 0.42 : 0.55, 0.45, 0.46);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

const U = {
  uTime: { value: 0 }, uPixel: { value: 1 },
  uBright: { value: 1 }, uContrast: { value: 1 }, uSizeK: { value: 1 },
  uSnowCol: { value: new THREE.Color(0xfff6e8) },
  uPetalCol: { value: new THREE.Color(0xff5b6e) },
  uMountA: { value: new THREE.Color(0x160b0f) },
  uMountB: { value: new THREE.Color(0x3a1814) },
  uMountMist: { value: new THREE.Color(0x7c3e26) },
  uMountRim: { value: new THREE.Color(0xffb85c) },
  uGroundCol: { value: new THREE.Color(0x4a1612) },
  uGroundHi: { value: new THREE.Color(0xffc966) },
  uLanternCol: { value: new THREE.Color(0xffa640) }
};
function syncPixel() { U.uPixel.value = renderer.getPixelRatio() * innerHeight * 0.55; }
syncPixel();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  bloomPass.setSize(innerWidth * 0.62, innerHeight * 0.62);
  syncPixel();
  // 横竖屏切换后重新算基线机位，按比例把当前距离一起挪动
  const next = fitFactor();
  if (next !== FIT) {
    const k = next / FIT;
    FIT = next; BASE_D = 27 * FIT; DIST_MIN = BASE_D * 0.68; DIST_MAX = BASE_D * 1.72;
    S.dist *= k; S.distT *= k;
  }
});

/* ============================================================
   2. 五套国风传统色盘
   ============================================================ */
const THEMES = {
  cinnabar: {
    label: '朱砂鎏金',
    clear: 0x050204,
    foA: 0x3b0a0e, foB: 0xd93829, foC: 0xfff1d6,
    band: 0xffd166, bandB: 0xfff6dc, trunk: 0x6b3a24,
    orn: [0xff3b30, 0xffd166, 0x2ec49f, 0xff9f43, 0xfff3d6],
    lanternBody: 0xe62e2d, lanternCore: 0xfff2b2, lanternGold: 0xffcb57, tassel: 0xff453a,
    star: 0xffe49e, snow: 0xfff5e6, petal: 0xff5e6c,
    mountA: 0x16090c, mountB: 0x421512, mountMist: 0x8f4326, mountRim: 0xffbe66,
    groundCol: 0x40120f, groundHi: 0xffc864, lanternBg: 0xffaa44,
    fw: [[0xffd166, 0xfff6d6, 0xff8c42], [0xff4b4b, 0xffe0d6, 0xffb347], [0x58e2b8, 0xfff9e6, 0xffd166]]
  },
  landscape: {
    label: '千里江山',
    clear: 0x020608,
    foA: 0x072e27, foB: 0x2ec49f, foC: 0xe6fff5,
    band: 0xf4cf72, bandB: 0xfff6dc, trunk: 0x5c4228,
    orn: [0xe64539, 0x2b7fff, 0xf4cf72, 0xe8c547, 0xf0fff8],
    lanternBody: 0xd93829, lanternCore: 0xfff0b0, lanternGold: 0xf4cf72, tassel: 0xe64539,
    star: 0xfff0b8, snow: 0xeefcf8, petal: 0xff8fa3,
    mountA: 0x051a1c, mountB: 0x124743, mountMist: 0x3b8c7c, mountRim: 0xe8cf82,
    groundCol: 0x0a2e2a, groundHi: 0xf0cb6e, lanternBg: 0xffc46b,
    fw: [[0xf4cf72, 0xfff7dc, 0x45d9b0], [0x45a3ff, 0xe6fff8, 0x2ec49f], [0xff6b57, 0xffe6cc, 0xf4cf72]]
  },
  celadon: {
    label: '青花月白',
    clear: 0x02050c,
    foA: 0x09223d, foB: 0x5ca9e6, foC: 0xeef9ff,
    band: 0xd9f0ff, bandB: 0xffffff, trunk: 0x3f5b78,
    orn: [0x2e6be6, 0x7ac5f5, 0xf5fbff, 0xf2d080, 0xa8e0f9],
    lanternBody: 0x3b7dd8, lanternCore: 0xf4fbff, lanternGold: 0xf2d080, tassel: 0x72b9f2,
    star: 0xf0faff, snow: 0xf2faff, petal: 0xbfe6ff,
    mountA: 0x051226, mountB: 0x143359, mountMist: 0x4b7ba6, mountRim: 0xdcf1ff,
    groundCol: 0x0d2845, groundHi: 0xaadfff, lanternBg: 0xffe2a8,
    fw: [[0xbde8ff, 0xffffff, 0x4d9eff], [0xf2d080, 0xfffaf0, 0x7ac5f5], [0xd4ecff, 0xffffff, 0x2e6be6]]
  },
  peach: {
    label: '桃夭春风',
    clear: 0x060208,
    foA: 0x331020, foB: 0xff6b93, foC: 0xfff0f5,
    band: 0xffd9a8, bandB: 0xfff7ec, trunk: 0x6e4252,
    orn: [0xff5c8a, 0xffd9a8, 0xc89eff, 0xfff4f8, 0xff7b66],
    lanternBody: 0xf24e76, lanternCore: 0xfff0d4, lanternGold: 0xffd9a8, tassel: 0xff7b9c,
    star: 0xfff0e6, snow: 0xfff2f6, petal: 0xff85a9,
    mountA: 0x1c0814, mountB: 0x4a1a31, mountMist: 0x8f4c6c, mountRim: 0xffc6b8,
    groundCol: 0x3b1428, groundHi: 0xffc2b3, lanternBg: 0xffc88a,
    fw: [[0xff8fb6, 0xfff2f7, 0xffd9a8], [0xc89eff, 0xf6ecff, 0xffb3d1], [0xffd9a8, 0xfff8eb, 0xff7b66]]
  },
  guochao: {
    label: '赛博国潮',
    clear: 0x04020a,
    foA: 0x100926, foB: 0x00f0d8, foC: 0xffe6ff,
    band: 0xff3b7f, bandB: 0xfff0f7, trunk: 0x3b2266,
    orn: [0x00f0d8, 0xff3b7f, 0xffd447, 0xb88cff, 0x6bffa8],
    lanternBody: 0xff2a6d, lanternCore: 0xfff3b8, lanternGold: 0xffd447, tassel: 0x00f0d8,
    star: 0xfff2c2, snow: 0xddf2ff, petal: 0xff4f9a,
    mountA: 0x0b051c, mountB: 0x2a1045, mountMist: 0x6b1d63, mountRim: 0x00f0d8,
    groundCol: 0x1a0b38, groundHi: 0x00f0d8, lanternBg: 0xff5a8a,
    fw: [[0x00f0d8, 0xe8ffff, 0xffd447], [0xff3b7f, 0xffe6f2, 0xffd447], [0xb88cff, 0xf0e8ff, 0x00f0d8]]
  }
};
let themeKey = 'cinnabar';
const TC = {};
for (const k in THEMES) {
  const t = THEMES[k];
  TC[k] = {
    label: t.label,
    clear: new THREE.Color(t.clear),
    foA: new THREE.Color(t.foA), foB: new THREE.Color(t.foB), foC: new THREE.Color(t.foC),
    band: new THREE.Color(t.band), bandB: new THREE.Color(t.bandB), trunk: new THREE.Color(t.trunk),
    lanternBody: new THREE.Color(t.lanternBody), lanternCore: new THREE.Color(t.lanternCore),
    lanternGold: new THREE.Color(t.lanternGold), tassel: new THREE.Color(t.tassel),
    star: new THREE.Color(t.star), snow: new THREE.Color(t.snow), petal: new THREE.Color(t.petal),
    mountA: new THREE.Color(t.mountA), mountB: new THREE.Color(t.mountB),
    mountMist: new THREE.Color(t.mountMist), mountRim: new THREE.Color(t.mountRim),
    groundCol: new THREE.Color(t.groundCol), groundHi: new THREE.Color(t.groundHi),
    lanternBg: new THREE.Color(t.lanternBg),
    orn: t.orn.map(h => new THREE.Color(h)),
    fw: t.fw.map(a => a.map(h => new THREE.Color(h)))
  };
}
const theme = () => TC[themeKey];
function syncThemeUniforms() {
  const c = theme();
  renderer.setClearColor(c.clear, 1);
  U.uSnowCol.value.copy(c.snow);
  U.uPetalCol.value.copy(c.petal);
  U.uMountA.value.copy(c.mountA);
  U.uMountB.value.copy(c.mountB);
  U.uMountMist.value.copy(c.mountMist);
  U.uMountRim.value.copy(c.mountRim);
  U.uGroundCol.value.copy(c.groundCol);
  U.uGroundHi.value.copy(c.groundHi);
  U.uLanternCol.value.copy(c.lanternBg);
}
syncThemeUniforms();
function themeColors(name) {
  const c = TC[name] || theme();
  return {
    foA: c.foA.getHex(), foB: c.foB.getHex(), foC: c.foC.getHex(),
    band: c.band.getHex(), orn: c.orn.map(o => o.getHex())
  };
}

/* ============================================================
   3. 程序化贴图
   ============================================================ */
function radialTexture(size = 128, stops = [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,240,210,0.55)'], [1, 'rgba(255,220,180,0)']]) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(s => grd.addColorStop(s[0], s[1]));
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
function flareTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const cx = S / 2;
  const grd = g.createRadialGradient(cx, cx, 0, cx, cx, cx);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.12, 'rgba(255,246,220,0.92)');
  grd.addColorStop(0.32, 'rgba(255,214,150,0.32)');
  grd.addColorStop(0.6, 'rgba(255,190,120,0.08)');
  grd.addColorStop(1, 'rgba(255,180,110,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, S, S);
  g.globalCompositeOperation = 'lighter';
  // 十字光芒
  g.translate(cx, cx);
  for (let i = 0; i < 4; i++) {
    g.rotate(Math.PI / 2);
    const lg = g.createLinearGradient(0, 0, cx, 0);
    lg.addColorStop(0, 'rgba(255,250,235,0.85)');
    lg.addColorStop(0.4, 'rgba(255,230,190,0.12)');
    lg.addColorStop(1, 'rgba(255,220,170,0)');
    g.fillStyle = lg;
    g.beginPath();
    g.moveTo(0, -S * 0.028);
    g.lineTo(cx, -S * 0.012);
    g.lineTo(cx, S * 0.012);
    g.lineTo(0, S * 0.028);
    g.closePath();
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
function baoxiangSpriteTexture() {
  const S = 256;
  const tmp = document.createElement('canvas');
  tmp.width = tmp.height = S;
  const t = tmp.getContext('2d');
  const cx = S / 2;
  t.translate(cx, cx);

  // 八瓣宝相团花外瓣
  const R1 = S * 0.43;
  for (let i = 0; i < 8; i++) {
    t.save();
    t.rotate((i * Math.PI) / 4);
    const pg = t.createLinearGradient(0, 0, 0, -R1);
    pg.addColorStop(0, 'rgba(255,252,238,0.95)');
    pg.addColorStop(0.55, 'rgba(255,218,136,0.78)');
    pg.addColorStop(1, 'rgba(255,168,78,0.18)');
    t.fillStyle = pg;
    t.beginPath();
    t.moveTo(0, -S * 0.08);
    t.bezierCurveTo(S * 0.14, -S * 0.18, S * 0.11, -R1 * 0.85, 0, -R1);
    t.bezierCurveTo(-S * 0.11, -R1 * 0.85, -S * 0.14, -S * 0.18, 0, -S * 0.08);
    t.fill();
    t.restore();
  }
  // 错位八片细长玉尖
  for (let i = 0; i < 8; i++) {
    t.save();
    t.rotate((i * Math.PI) / 4 + Math.PI / 8);
    t.fillStyle = 'rgba(255,232,170,0.45)';
    t.beginPath();
    t.moveTo(0, -S * 0.11);
    t.lineTo(S * 0.036, -S * 0.27);
    t.lineTo(0, -S * 0.36);
    t.lineTo(-S * 0.036, -S * 0.27);
    t.closePath();
    t.fill();
    t.restore();
  }
  // 双圈回纹金轮
  t.strokeStyle = 'rgba(255,236,184,0.8)';
  t.lineWidth = 3.2;
  t.beginPath(); t.arc(0, 0, S * 0.23, 0, Math.PI * 2); t.stroke();
  t.lineWidth = 2;
  t.beginPath(); t.arc(0, 0, S * 0.16, 0, Math.PI * 2); t.stroke();

  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  // 多重柔光叠加，保留宝相花轮廓
  [[14, 0.52], [6, 0.65], [1.6, 0.72]].forEach(([b, a]) => {
    g.globalAlpha = a;
    g.filter = 'blur(' + b + 'px)';
    g.drawImage(tmp, 0, 0);
  });
  g.filter = 'none';
  g.globalAlpha = 1;
  // 摩尼宝珠亮核
  const rg = g.createRadialGradient(cx, cx, 0, cx, cx, S * 0.15);
  rg.addColorStop(0, 'rgba(255,255,252,1)');
  rg.addColorStop(0.45, 'rgba(255,234,178,0.68)');
  rg.addColorStop(1, 'rgba(255,195,110,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const glowTex = radialTexture(128);
const starTex = flareTexture();
const starShapeTex = baoxiangSpriteTexture();

/* ============================================================
   4. 飞檐宝塔 × 宫灯祈福树（26,000 粒子）
   ============================================================ */
function buildTree(count) {
  const group = new THREE.Group();
  const n = Math.max(2000, Math.round(count || TREE_N));
  const aTree = new Float32Array(n * 3);
  const aShapeA = new Float32Array(n * 3);
  const aShapeB = new Float32Array(n * 3);
  const aColor = new Float32Array(n * 3);
  const aSize = new Float32Array(n);
  const aSeed = new Float32Array(n);
  const aKind = new Float32Array(n);
  // sub: 0=常规, 1=宫灯红腔, 2=宫灯烛芯, 3=鎏金灯帽/底托, 4=宫灯/中国结流苏, 5=中国结主结
  const meta = {
    kind: new Uint8Array(n),
    t: new Float32Array(n),
    ci: new Uint8Array(n),
    sub: new Uint8Array(n),
    seed: new Float32Array(n)
  };

  // —— 七重八角飞檐攒尖树形：每层八道翼角外张并明显上翘 ——
  const TIERS = 7;
  const octagonMod = (th) => 0.87 + 0.17 * Math.pow(Math.abs(Math.cos(4 * th)), 1.55);
  const envAt = (h, th = 0) => {
    const hh = clamp(h, 0, 0.9999) * TIERS;
    const ti = Math.floor(hh), tl = hh - ti;
    const tierBase = R * (1.02 - (ti / TIERS) * 0.81);
    const roofCurve = 0.62 + 0.42 * Math.pow(1 - tl, 1.55);
    return tierBase * roofCurve * octagonMod(th);
  };
  const yAt = (h, th = 0) => {
    const hc = clamp(h, 0, 0.9999);
    const hh = hc * TIERS;
    const ti = Math.floor(hh), tl = hh - ti;
    // 翼角起翘：全部 8 道飞檐角（|cos 4θ| = 1）在层沿 tl<0.34 处优美挑起
    const eaveLift = 0.44 * Math.pow(Math.max(0, 1 - tl / 0.34), 2.1) *
      Math.pow(Math.abs(Math.cos(4 * th)), 2.0) * (1 - 0.38 * (ti / TIERS));
    return 0.45 + hc * H * 0.96 + eaveLift;
  };

  // 56 盏飞檐红金宫灯（每层 8 处翘角下各垂一盏，逐层递减缩放）
  const lanterns = [];
  for (let ti = 0; ti < TIERS; ti++) {
    const hRim = ti / TIERS + 0.008;
    const sc = lerp(1.0, 0.50, ti / (TIERS - 1));
    for (let c = 0; c < 8; c++) {
      const th = (c * Math.PI) / 4;
      const rad = envAt(hRim, th) * 0.99;
      lanterns.push({
        x: Math.cos(th) * rad,
        y: yAt(hRim, th) - 0.08,
        z: Math.sin(th) * rad,
        th,
        sc
      });
    }
  }

  // 28 枚中国结（前 6 层檐面中段挂饰，交错错落）
  const knots = [];
  for (let k = 0; k < 28; k++) {
    const ti = k % 6;
    const hMid = (ti + 0.14) / TIERS;
    const edgeIdx = Math.floor(k / 6) * 2 + (ti % 2);
    const th = ((edgeIdx % 8) + 0.5) * (Math.PI / 4) + rand(-0.08, 0.08);
    const rad = envAt(hMid, th) * 1.015;
    knots.push({
      x: Math.cos(th) * rad,
      y: yAt(hMid, th) - 0.12,
      z: Math.sin(th) * rad,
      th,
      sc: lerp(0.95, 0.62, ti / 5)
    });
  }

  for (let i = 0; i < n; i++) {
    const p = i * 3;
    let kind = 0, t = 0, ci = 0, sub = 0, size = 0.12;
    let x = 0, y = 0, z = 0;
    const roll = Math.random();

    if (roll < 0.015) {
      // 绛紫檀木主柱 + 八角描金须弥座
      kind = 4;
      if (Math.random() < 0.58) {
        // 须弥台座：双层八角台沿，稳稳落地
        const layer = Math.random() < 0.55 ? 0 : 1;
        const th = Math.random() * Math.PI * 2;
        const m8 = 0.92 + 0.11 * Math.pow(Math.abs(Math.cos(4 * th)), 1.5);
        const radBase = layer === 0 ? rand(2.35, 3.05) : rand(1.65, 2.35);
        const rad = radBase * m8;
        x = Math.cos(th) * rad;
        y = layer === 0 ? rand(-1.62, -1.24) : rand(-1.24, -0.78);
        z = Math.sin(th) * rad;
        sub = Math.random() < 0.45 ? 3 : 0; // 描金台边
        size = rand(0.11, 0.2);
        t = layer;
      } else {
        // 中心柱身
        const h = Math.random();
        const rad = 0.54 * (0.42 + (1 - h) * 0.25);
        const th = rand(0, Math.PI * 2);
        x = Math.cos(th) * rad; y = -1.55 + h * 2.45; z = Math.sin(th) * rad;
        size = rand(0.11, 0.2);
        t = h;
      }
    } else if (roll < 0.135) {
      // 游龙祥云金丝飘带：3 股宽幅丝带盘旋飞檐而上
      kind = 1;
      const h = rand(0.01, 0.96);
      const arm = Math.floor(Math.random() * 3);
      const wave = Math.sin(h * Math.PI * 8 + arm * 2.09) * 0.08;
      const widthOff = (Math.random() - 0.5) * 0.22;
      const th = h * Math.PI * 2 * 3.6 + (arm * Math.PI * 2) / 3 + rand(-0.07, 0.07);
      const rad = envAt(h, th) * (1.035 + wave * 0.15 + rand(-0.025, 0.04));
      x = Math.cos(th) * rad;
      y = yAt(h, th) + widthOff + wave * 1.4;
      z = Math.sin(th) * rad;
      size = rand(0.18, 0.34);
      t = 0.2 + 0.8 * h;
    } else if (roll < 0.240) {
      // 56 盏飞檐红金宫灯 + 28 枚中国结流苏簇
      kind = 2;
      if (Math.random() < 0.72) {
        const L = lanterns[Math.floor(Math.random() * lanterns.length)];
        const sc = L.sc;
        const pick = Math.random();
        if (pick < 0.14) {
          // 吊绳与上鎏金灯盖
          const u = Math.random();
          const rr = u < 0.35 ? rand(0.01, 0.04) * sc : rand(0.08, 0.18) * sc;
          const a = rand(0, Math.PI * 2);
          x = L.x + Math.cos(a) * rr;
          y = L.y - (u < 0.35 ? u * 0.32 : 0.16 + (u - 0.35) * 0.10) * sc;
          z = L.z + Math.sin(a) * rr;
          sub = 3;
          size = rand(0.14, 0.24);
        } else if (pick < 0.64) {
          // 六棱饱满朱红灯腔
          const face = Math.floor(Math.random() * 6);
          const a = (face / 6) * Math.PI * 2 + (Math.random() - 0.5) * 0.92;
          const phi = rand(-0.95, 0.95);
          const bulge = Math.cos(phi * 1.15);
          const rr = (0.16 + 0.09 * bulge) * sc;
          x = L.x + Math.cos(a) * rr;
          y = L.y - (0.44 - Math.sin(phi) * 0.22) * sc;
          z = L.z + Math.sin(a) * rr;
          sub = 1;
          size = rand(0.19, 0.34);
        } else if (pick < 0.76) {
          // 灯芯暖金烛火
          const u = Math.random(), v = Math.random();
          const a = u * Math.PI * 2, ph = Math.acos(2 * v - 1);
          const rr = 0.09 * sc * Math.pow(Math.random(), 0.55);
          x = L.x + Math.sin(ph) * Math.cos(a) * rr;
          y = L.y - 0.44 * sc + Math.cos(ph) * rr;
          z = L.z + Math.sin(ph) * Math.sin(a) * rr;
          sub = 2;
          size = rand(0.24, 0.40);
        } else if (pick < 0.84) {
          // 下鎏金灯底托
          const a = rand(0, Math.PI * 2);
          const rr = rand(0.06, 0.15) * sc;
          x = L.x + Math.cos(a) * rr;
          y = L.y - 0.68 * sc + rand(-0.02, 0.02);
          z = L.z + Math.sin(a) * rr;
          sub = 3;
          size = rand(0.14, 0.22);
        } else {
          // 垂落金红流苏穗
          const u = Math.random();
          const sway = Math.sin(u * 4.2 + L.th) * 0.025 * sc;
          const a = rand(0, Math.PI * 2);
          const spread = (0.012 + u * 0.055) * sc;
          x = L.x + Math.cos(a) * spread + sway;
          y = L.y - (0.70 + u * 0.34) * sc;
          z = L.z + Math.sin(a) * spread;
          sub = 4;
          size = rand(0.11, 0.20);
        }
        ci = 0;
        t = Math.random();
      } else {
        // 檐面中国结挂饰（菱形盘长主结 + 双耳环 + 双短穗）
        const K = knots[Math.floor(Math.random() * knots.length)];
        const sc = K.sc;
        const tx = -Math.sin(K.th), tz = Math.cos(K.th);
        const pick = Math.random();
        let lx = 0, ly = 0;
        if (pick < 0.62) {
          // 菱形编织结芯
          const u = rand(-1, 1), v = rand(-1, 1);
          const d = Math.abs(u) + Math.abs(v);
          const s = d > 1 ? 1 / d : 1;
          lx = u * s * 0.22 * sc;
          ly = -0.26 * sc + v * s * 0.22 * sc;
          sub = Math.random() < 0.25 ? 3 : 5;
        } else if (pick < 0.80) {
          // 左右双耳结环
          const side = Math.random() < 0.5 ? -1 : 1;
          const a = rand(0, Math.PI * 2);
          lx = (side * 0.20 + Math.cos(a) * 0.08) * sc;
          ly = (-0.26 + Math.sin(a) * 0.08) * sc;
          sub = 5;
        } else {
          // 底部垂穗
          const u = Math.random();
          const side = Math.random() < 0.5 ? -1 : 1;
          lx = side * (0.04 + u * 0.035) * sc + rand(-0.015, 0.015);
          ly = (-0.46 - u * 0.26) * sc;
          sub = 4;
        }
        x = K.x + tx * lx;
        y = K.y + ly;
        z = K.z + tz * lx;
        ci = 1;
        size = rand(0.14, 0.25);
        t = Math.random();
      }
    } else if (roll < 0.274) {
      // 树顶仰莲摩尼宝珠攒尖顶（莲瓣托座 + 宝珠 + 八瓣宝相花光轮 + 宝刹尖）
      kind = 3;
      const pick = Math.random();
      if (pick < 0.28) {
        // 双层仰莲花瓣托座
        const petal = Math.floor(Math.random() * 8);
        const tier = Math.random() < 0.55 ? 0 : 1;
        const a0 = (petal / 8) * Math.PI * 2 + (tier * Math.PI) / 8;
        const da = (Math.random() - 0.5) * 0.42;
        const u = Math.random();
        const rad = (0.28 + u * (tier === 0 ? 0.88 : 0.62)) * (1 - 0.16 * da * da);
        const a = a0 + da;
        x = Math.cos(a) * rad;
        y = H + 0.08 + tier * 0.18 + Math.pow(u, 1.4) * 0.48;
        z = Math.sin(a) * rad;
        sub = 3;
        size = rand(0.11, 0.19);
      } else if (pick < 0.60) {
        // 中央发光摩尼宝珠
        const u = Math.random(), v = Math.random();
        const a = u * Math.PI * 2, ph = Math.acos(2 * v - 1);
        const rr = (Math.random() < 0.72 ? rand(0.42, 0.52) : rand(0.08, 0.42));
        x = Math.sin(ph) * Math.cos(a) * rr;
        y = FINIAL_Y + Math.cos(ph) * rr;
        z = Math.sin(ph) * Math.sin(a) * rr;
        sub = 2;
        size = rand(0.12, 0.22);
      } else if (pick < 0.88) {
        // 外圈八瓣宝相花光轮
        const a = Math.random() * Math.PI * 2;
        const petalR = 1.02 + 0.30 * Math.pow(Math.abs(Math.cos(4 * a)), 1.3);
        const rr = Math.random() < 0.78 ? petalR * rand(0.92, 1.04) : petalR * rand(0.60, 0.92);
        x = Math.cos(a) * rr;
        y = FINIAL_Y + Math.sin(a) * rr;
        z = rand(-0.14, 0.14);
        sub = 3;
        size = rand(0.09, 0.17);
      } else {
        // 宝刹尖顶
        const u = Math.random();
        const rr = (1 - u) * 0.16;
        const a = rand(0, Math.PI * 2);
        x = Math.cos(a) * rr;
        y = FINIAL_Y + 0.48 + u * 0.95;
        z = Math.sin(a) * rr;
        sub = 2;
        size = rand(0.09, 0.16);
      }
      t = Math.random();
    } else if (roll < 0.330) {
      // 琉璃描金檐边 + 八道攒尖垂脊（让飞檐宝塔骨线在 3D 旋转下清晰夺目）
      kind = 5;
      t = Math.random();
      if (Math.random() < 0.56) {
        // 七层八角飞檐外沿
        const ti = Math.floor(Math.random() * TIERS);
        const h = clamp(ti / TIERS + 0.008, 0, 0.992);
        const th = rand(0, Math.PI * 2);
        const rad = envAt(h, th) * rand(0.985, 1.02);
        x = Math.cos(th) * rad;
        y = yAt(h, th) + rand(-0.04, 0.05);
        z = Math.sin(th) * rad;
        size = rand(0.12, 0.23);
      } else {
        // 八道飞檐垂脊线
        const ti = Math.floor(Math.random() * TIERS);
        const c = Math.floor(Math.random() * 8);
        const tl = Math.random();
        const h = clamp((ti + tl * 0.96) / TIERS, 0, 0.994);
        const th = (c * Math.PI) / 4 + rand(-0.015, 0.015);
        const rad = envAt(h, th) * rand(0.995, 1.025);
        x = Math.cos(th) * rad;
        y = yAt(h, th) + rand(-0.03, 0.04);
        z = Math.sin(th) * rad;
        size = rand(0.11, 0.21);
      }
    } else {
      // 七重飞檐主冠：外层密、内层疏，保留古建瓦面/松针的饱满星尘层次
      kind = 0;
      t = Math.random();
      const h = Math.pow(Math.random(), 0.84);
      const th = rand(0, Math.PI * 2);
      const env = envAt(h, th);
      const u = Math.pow(Math.random(), 0.40);
      const rad = env * (0.36 + 0.64 * u);
      x = Math.cos(th) * rad;
      y = yAt(h, th) + rand(-0.08, 0.08);
      z = Math.sin(th) * rad;
      size = rand(0.075, 0.17);
    }

    aTree[p] = x; aTree[p + 1] = y; aTree[p + 2] = z;

    // 初始散开形态：太极双色星璇
    const arm = i % 2;
    const tt = Math.pow(Math.random(), 0.65);
    const rad = 1.6 + tt * 9.5;
    const ang = arm * Math.PI + tt * 3.8 + rand(-0.4, 0.4);
    const sx = Math.cos(ang) * rad;
    const sy = Math.sin(ang) * rad * 0.88 + 6.0;
    const sz = rand(-1, 1) * (1.2 + (1 - tt) * 1.4);
    aShapeA[p] = sx; aShapeA[p + 1] = sy; aShapeA[p + 2] = sz;
    aShapeB[p] = sx; aShapeB[p + 1] = sy; aShapeB[p + 2] = sz;

    aSize[i] = size;
    aSeed[i] = Math.random();
    aKind[i] = kind;
    meta.kind[i] = kind; meta.t[i] = t; meta.ci[i] = ci; meta.sub[i] = sub; meta.seed[i] = aSeed[i];
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(aTree.slice(), 3));
  geo.setAttribute('aTree', new THREE.BufferAttribute(aTree, 3));
  geo.setAttribute('aShapeA', new THREE.BufferAttribute(aShapeA, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aShapeB', new THREE.BufferAttribute(aShapeB, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aColor', new THREE.BufferAttribute(aColor, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 1));
  geo.setAttribute('aKind', new THREE.BufferAttribute(aKind, 1));
  // WebGPU ping-pong compute 写回的绝对位置（未启用时全 0，靠 uGpu=0 走原有着色器路径）
  const aPhys = new Float32Array(n * 3);
  geo.setAttribute('aPhys', new THREE.BufferAttribute(aPhys, 3).setUsage(THREE.DynamicDrawUsage));
  // 上一帧回读快照：回读只有 ~11Hz，靠 aPhysPrev→aPhys 逐帧插值抹平阶梯感
  const aPhysPrev = new Float32Array(n * 3);
  geo.setAttribute('aPhysPrev', new THREE.BufferAttribute(aPhysPrev, 3).setUsage(THREE.DynamicDrawUsage));
  // FBO GPGPU 路径：位置留在 GPU 纹理里，顶点着色器靠 aIdx 反查 texel
  const aIdx = new Float32Array(n);
  for (let i = 0; i < n; i++) aIdx[i] = i;
  geo.setAttribute('aIdx', new THREE.BufferAttribute(aIdx, 1));

  const uni = { uSpread: { value: 0 }, uScale: { value: 1 }, uDawn: { value: 0 },
    uMorph: { value: 0 }, uPointer: { value: new THREE.Vector3(0, 4, 0) }, uPointerOn: { value: 0 },
    // V2 力场：手掌排斥 / 吸引 / 涡旋 / 脉冲冲击波（全部在顶点着色器里算，CPU 零回读）
    uHandPos: { value: new THREE.Vector3(0, 6, 0) }, uHandOn: { value: 0 },
    uHandMode: { value: 1 }, uHandPow: { value: 1 },
    uCurl: { value: 0 }, uPulseT: { value: -999 }, uPulseOrg: { value: new THREE.Vector3(0, 6, 0) },
    uGpu: { value: 0 }, uPhysMix: { value: 1 },
    // GPU-resident（FBO）路径：uTex=1 时位置从纹理取，uGpu 与插值都不参与
    uTex: { value: 0 }, uTexW: { value: 512 }, uTexH: { value: 1 }, uPosTex: { value: null } };

  const mat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, U, uni),
    vertexShader: `
      attribute vec3 aTree; attribute vec3 aShapeA; attribute vec3 aShapeB; attribute vec3 aColor; attribute vec3 aPhys;
      attribute vec3 aPhysPrev;
      attribute float aIdx;
      attribute float aSize; attribute float aSeed; attribute float aKind;
      uniform float uTime, uSpread, uPixel, uScale, uDawn, uMorph, uPointerOn, uSizeK;
      uniform float uHandOn, uHandMode, uHandPow, uCurl, uPulseT, uGpu, uPhysMix;
      uniform float uTex, uTexW, uTexH;
      uniform sampler2D uPosTex;
      uniform vec3 uPointer, uHandPos, uPulseOrg;
      varying vec3 vColor; varying float vA; varying float vK; varying float vField;
      void main(){
        vField = 0.0;
        vec3 shapeP = mix(aShapeA, aShapeB, uMorph);
        vec3 p = mix(aTree, shapeP, uSpread);
        // WebGPU ping-pong 已经算好绝对位置时，直接用它（力场 uniform 会在 CPU 侧被清零）
        // 回读速率低于渲染帧率，所以在这两帧快照之间做线性插值，避免 10Hz 的阶梯感
        // GPU-resident：位置直接读 GPU 纹理，零回读、零插值
        if (uTex > 0.5) {
          vec2 cell = vec2(mod(aIdx, uTexW), floor(aIdx / uTexW));
          vec2 uv = (cell + 0.5) / vec2(uTexW, uTexH);
          p = texture2D(uPosTex, uv).xyz;
        } else if (uGpu > 0.5) p = mix(aPhysPrev, aPhys, uPhysMix);
        // 指尖 / 鼠标牵引：靠近指端的粒子被推开，形成涟漪
        float pd = distance(p, uPointer);
        float pull = uPointerOn * (1.0 - smoothstep(0.0, 4.4, pd));
        p += normalize(p - uPointer + vec3(0.0001)) * pull * 1.1;

        /* ---- V2 GPU 力场 ---- */
        // 1) 手掌排斥 / 吸引：以掌部世界坐标为球心，按距离衰减
        float hd = distance(p, uHandPos);
        float reach = 7.4 + aSeed * 1.8;
        float fall = 1.0 - smoothstep(0.0, reach, hd);
        float dirSign = uHandMode > 1.5 ? -1.0 : 1.0;   // 1=排斥，2=吸引
        float shellK = dirSign < 0.0 ? smoothstep(0.4, 2.4, hd) : 1.0;  // 吸引时中心留空，粒子成球壳而非塌成一点
        p += normalize(p - uHandPos + vec3(0.0001)) * fall * shellK * uHandOn * uHandPow * dirSign * 3.2;
        vField = fall * uHandOn * uHandPow;

        // 2) 涡旋：手掌附近绕竖直轴的角向剪切，粒子越多越像流体
        float ang = fall * uCurl * uHandOn * (0.55 + aSeed * 0.9) * uHandPow;
        float cs = cos(ang), sn = sin(ang);
        vec3 rel = p - vec3(uHandPos.x, p.y, uHandPos.z);
        vec3 rot = vec3(rel.x * cs - rel.z * sn, 0.0, rel.x * sn + rel.z * cs);
        p += (rot - rel) * 0.42;

        // 3) 脉冲冲击波：从掌心向外扩散的环带，随时间自衰减
        float age = uTime - uPulseT;
        if (age > 0.0 && age < 2.6) {
          float r = age * 7.5;
          float band = 1.0 - smoothstep(0.0, 1.7, abs(distance(p, uPulseOrg) - r));
          p += normalize(p - uPulseOrg + vec3(0.0001)) * band * (1.0 - age / 2.6) * 4.2;
        }
        /* ---- /V2 力场 ---- */

        float amp = 0.015 + 0.11 * uSpread;
        p.x += sin(uTime * 0.5 + aSeed * 41.0) * amp;
        p.y += cos(uTime * 0.42 + aSeed * 23.0) * amp * 1.2;
        p.z += sin(uTime * 0.58 + aSeed * 13.0) * amp;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float dist = max(0.6, -mv.z);
        float tw = 0.62 + 0.38 * sin(uTime * (1.3 + aSeed * 3.4) + aSeed * 60.0);
        float sz = aSize * uScale * uPixel / dist * (1.0 - 0.10 * uSpread) * uSizeK;
        gl_PointSize = clamp(sz, 1.0, 9.5);
        vColor = aColor;
        vA = (0.5 + 0.5 * min(1.0, sz / 2.6)) * (0.62 + 0.55 * tw) * uDawn;
        vA *= (1.0 + 0.9 * vField);
        vColor = mix(vColor, vColor * 1.25 + vec3(0.10, 0.07, 0.02), clamp(vField, 0.0, 1.0));
        vK = aKind;
      }`,
    fragmentShader: `
      varying vec3 vColor; varying float vA; varying float vK; varying float vField;
      uniform float uBright, uContrast;
      void main(){
        vec2 q = gl_PointCoord - 0.5;
        float d = length(q);
        if(d > 0.5) discard;
        float core = smoothstep(0.5, 0.03, d);
        float halo = pow(max(0.0, 1.0 - d * 2.0), 2.4);
        vec3 col = vColor * (0.32 + 1.15 * core) * (0.5 + 0.55 * halo);
        col = (col - 0.5) * uContrast + 0.5;
        col *= uBright;
        float a = (halo * 0.5 + core * 0.8) * vA;
        gl_FragColor = vec4(max(col, 0.0), a);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 1;
  group.add(points);

  // 树顶仰莲宝珠光晕
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: starTex, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, depthTest: false, opacity: 0.45
  }));
  halo.name = 'treeHalo';
  halo.position.set(0, FINIAL_Y, 0);
  halo.scale.set(2.55, 2.55, 1);
  halo.renderOrder = 5;
  group.add(halo);

  // 八瓣宝相团花华光
  const starSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: starShapeTex, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, depthTest: false, opacity: 0.52
  }));
  starSprite.name = 'treeStar';
  starSprite.position.set(0, FINIAL_Y, 0.22);
  starSprite.scale.set(2.35, 2.35, 1);
  starSprite.renderOrder = 6;
  group.add(starSprite);

  // 树心柔光
  const core = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: new THREE.Color(0x2f8f68), transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, opacity: 0.16
  }));
  core.name = 'treeCore';
  core.position.set(0, 4.4, 0);
  core.scale.set(10, 13, 1);
  core.renderOrder = 0;
  group.add(core);

  return { group, points, geo, mat, uni, halo, core, starSprite, meta, aColor, aShapeA, aShapeB, aTree };
}

let tree = buildTree();
tree.group.name = 'treeGroup';
scene.add(tree.group);

function paintTree() {
  const c = theme();
  const { kind, t, sub, seed } = tree.meta;
  const arr = tree.aColor;
  const tmp = new THREE.Color();
  const white = new THREE.Color(0xffffff);
  const N = tree.meta.kind.length;
  for (let i = 0; i < N; i++) {
    const p = i * 3, k = kind[i], s = sub[i];
    let bright = 1;
    if (k === 0) {
      tmp.copy(c.foA).lerp(c.foB, t[i]);
      bright = 0.14 + 0.19 * t[i];
      if (seed[i] > 0.92) { tmp.lerp(c.foC, 0.65); bright = 0.34; }
      else if (seed[i] < 0.10) bright = 0.07;
    } else if (k === 1) {
      // 游龙祥云金带
      tmp.copy(c.bandB).lerp(c.band, Math.pow(t[i], 0.65));
      bright = 0.32 + 0.20 * (1 - Math.abs(t[i] - 0.55) * 1.8);
    } else if (k === 2) {
      // 宫灯与中国结精细着色
      if (s === 1) { tmp.copy(c.lanternBody); bright = 0.62 + 0.18 * t[i]; }
      else if (s === 2) { tmp.copy(c.lanternCore).lerp(white, 0.25); bright = 0.56; }
      else if (s === 3) { tmp.copy(c.lanternGold); bright = 0.48; }
      else if (s === 4) { tmp.copy(c.tassel).lerp(c.lanternGold, seed[i] * 0.4); bright = 0.42; }
      else if (s === 5) { tmp.copy(c.orn[0]).lerp(c.lanternBody, 0.5); bright = 0.54; }
      else { tmp.copy(c.orn[0]); bright = 0.46; }
    } else if (k === 3) {
      // 仰莲摩尼宝珠顶
      if (s === 2) { tmp.copy(c.star).lerp(white, 0.5); bright = 0.68; }
      else { tmp.copy(c.lanternGold).lerp(c.star, 0.55); bright = 0.48; }
    } else if (k === 5) {
      // 琉璃描金飞檐边与垂脊（更明晰地勾勒七重翘角）
      tmp.copy(c.band).lerp(c.lanternGold, 0.5);
      bright = 0.36 + 0.14 * t[i];
    } else {
      // 绛紫檀木主柱与描金须弥座
      if (s === 3) { tmp.copy(c.lanternGold).lerp(c.trunk, 0.25); bright = 0.28; }
      else { tmp.copy(c.trunk); bright = 0.15 + 0.08 * t[i]; }
    }
    arr[p] = tmp.r * bright;
    arr[p + 1] = tmp.g * bright;
    arr[p + 2] = tmp.b * bright;
  }
  tree.geo.attributes.aColor.needsUpdate = true;
  tree.halo.material.color.copy(c.star);
  tree.starSprite.material.color.copy(c.star);
  tree.core.material.color.copy(c.foB);
}
paintTree();

/* ============================================================
   4.5 六种国风手势形态：同心结 / 红金宫灯 / 傲雪寒梅 / 祥云玉璧 / 太极星璇 / 平安喜乐
   ============================================================ */
const SHAPE_ORDER = SHAPE_KEYS;
const SHAPE_LABEL = {
  knot: '同心结',
  lantern: '红金宫灯',
  plum: '傲雪寒梅',
  jade: '祥云玉璧',
  taiji: '太极星璇',
  calligraphy: '平安喜乐'
};
let shapeNow = 'taiji';
let shapeTextPts = null;
let shapeSealPts = null;
const srnd = (i, s) => { const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return x - Math.floor(x); };

function calligraphySamples() {
  if (shapeTextPts && shapeSealPts) return { text: shapeTextPts, seal: shapeSealPts };
  const cv = document.createElement('canvas');
  cv.width = 960; cv.height = 540;
  const g = cv.getContext('2d');
  g.clearRect(0, 0, cv.width, cv.height);
  g.fillStyle = '#fff';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '700 198px "Noto Serif SC", "STKaiti", "KaiTi", "Songti SC", "Microsoft YaHei", serif';
  g.fillText('平  安', 450, 162);
  g.fillText('喜  乐', 450, 386);
  const d = g.getImageData(0, 0, cv.width, cv.height).data;
  const pts = [];
  for (let y = 0; y < cv.height; y += 2) {
    for (let x = 0; x < cv.width; x += 2) {
      if (d[(y * cv.width + x) * 4 + 3] > 95) pts.push(x, y);
    }
  }
  shapeTextPts = pts;

  // 右下角微缩朱砂方印（福）
  const scv = document.createElement('canvas');
  scv.width = 160; scv.height = 160;
  const sg = scv.getContext('2d');
  sg.fillStyle = '#fff';
  sg.fillRect(10, 10, 140, 140);
  sg.globalCompositeOperation = 'destination-out';
  sg.fillRect(20, 20, 120, 120);
  sg.globalCompositeOperation = 'source-over';
  sg.font = '700 96px "Noto Serif SC", "STKaiti", "KaiTi", "Microsoft YaHei", serif';
  sg.textAlign = 'center'; sg.textBaseline = 'middle';
  sg.fillText('福', 80, 86);
  const sd = sg.getImageData(0, 0, scv.width, scv.height).data;
  const spts = [];
  for (let y = 0; y < scv.height; y += 2) {
    for (let x = 0; x < scv.width; x += 2) {
      if (sd[(y * scv.width + x) * 4 + 3] > 95) spts.push(x, y);
    }
  }
  shapeSealPts = spts;
  return { text: shapeTextPts, seal: shapeSealPts };
}

// 字体加载完成后若当前正展示「平安喜乐」，自动刷新一次高清笔锋采样
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => {
    shapeTextPts = null;
    shapeSealPts = null;
    if (shapeNow === 'calligraphy' && S.spread > 0.25) {
      buildShapeInto('calligraphy', tree.aShapeB);
      tree.aShapeA.set(tree.aShapeB);
      tree.geo.attributes.aShapeA.needsUpdate = true;
      tree.geo.attributes.aShapeB.needsUpdate = true;
      paintShape('calligraphy');
    }
  }).catch(() => {});
}

function shapePoint(name, i, out, p) {
  if (name === 'knot') {
    // 同心结：顶部提环 + 双耳同心扣 + 中央 4×4 菱形盘长编织芯 + 底部双流苏穗
    const pick = srnd(i, 1);
    if (pick < 0.08) {
      // 顶部提环与结珠
      const a = srnd(i, 2) * Math.PI * 2;
      out[p] = Math.cos(a) * 0.72 + (srnd(i, 3) - 0.5) * 0.14;
      out[p + 1] = 10.65 + Math.sin(a) * 0.92 + (srnd(i, 4) - 0.5) * 0.14;
      out[p + 2] = (srnd(i, 5) - 0.5) * 0.45;
    } else if (pick < 0.44) {
      // 中央 4×4 斜交菱形盘长结芯（立体编织起伏）
      const k = Math.floor(srnd(i, 6) * 8);
      const u = srnd(i, 7) * 2 - 1;
      const diag = k < 4 ? 1 : -1;
      const idx = (k % 4) - 1.5;
      const offset = idx * 0.86;
      const band = (srnd(i, 8) - 0.5) * 0.34;
      const lx = (u * 2.1 + offset * diag) * 0.98;
      const ly = (u * 2.1 * diag - offset) * 0.98;
      const wave = Math.sin(u * Math.PI * 3.0 + (k % 4) * Math.PI) * 0.46;
      out[p] = lx + band * 0.6;
      out[p + 1] = 6.65 + ly + band * 0.6;
      out[p + 2] = wave + (srnd(i, 9) - 0.5) * 0.28;
    } else if (pick < 0.76) {
      // 左右对称双耳同心扣（心形温柔包络）
      const side = srnd(i, 10) < 0.5 ? -1 : 1;
      const topEar = srnd(i, 11) < 0.55;
      const th = srnd(i, 12) * Math.PI * 2;
      const rx = topEar ? 1.55 : 1.35;
      const ry = topEar ? 1.15 : 1.05;
      const cx = side * (topEar ? 3.55 : 3.25);
      const cy = topEar ? 8.1 : 5.15;
      const tub = (srnd(i, 13) - 0.5) * 0.42;
      out[p] = cx + Math.cos(th) * (rx + tub * 0.5);
      out[p + 1] = cy + Math.sin(th) * (ry + tub * 0.5);
      out[p + 2] = Math.sin(th * 2) * 0.45 + (srnd(i, 14) - 0.5) * 0.4;
    } else {
      // 底部金珠与双流苏长穗
      const side = srnd(i, 15) < 0.5 ? -1 : 1;
      const u = srnd(i, 16);
      if (u < 0.14) {
        const a = srnd(i, 17) * Math.PI * 2;
        const r = 0.42 * Math.sqrt(srnd(i, 18));
        out[p] = side * 1.18 + Math.cos(a) * r;
        out[p + 1] = 3.62 + Math.sin(a) * r;
        out[p + 2] = (srnd(i, 19) - 0.5) * 0.5;
      } else {
        const s = (u - 0.14) / 0.86;
        const spread = (0.08 + Math.pow(s, 1.3) * 0.65) * (srnd(i, 20) * 2 - 1);
        const sway = Math.sin(s * 3.8 + side) * 0.18;
        out[p] = side * (1.18 + s * 0.18) + spread + sway;
        out[p + 1] = 3.35 - s * 3.05;
        out[p + 2] = (srnd(i, 21) - 0.5) * (0.28 + s * 0.55);
      }
    }
  } else if (name === 'lantern') {
    // 红金宫灯：提梁挂环 + 上下六角飞檐灯冠 + 清晰横箍与六骨灯腹 + 暖金烛芯 + 长流苏
    const pick = srnd(i, 1);
    if (pick < 0.06) {
      // 顶部提梁与吊绳
      const a = srnd(i, 2) * Math.PI * 2;
      out[p] = Math.cos(a) * 0.65;
      out[p + 1] = 11.45 + Math.sin(a) * 0.62;
      out[p + 2] = (srnd(i, 3) - 0.5) * 0.3;
    } else if (pick < 0.25) {
      // 上下重檐描金灯冠（带翘檐边缘加密）
      const isTop = srnd(i, 4) < 0.54;
      const u = srnd(i, 5);
      const a = srnd(i, 6) * Math.PI * 2;
      const hexMod = 0.90 + 0.15 * Math.pow(Math.abs(Math.cos(3 * a)), 1.5);
      const rad = (isTop ? lerp(1.3, 3.35, u) : lerp(2.95, 1.35, u)) * hexMod;
      out[p] = Math.cos(a) * rad;
      out[p + 1] = (isTop ? 10.65 - u * 0.92 : 3.80 - u * 0.78) + (srnd(i, 7) - 0.5) * 0.10;
      out[p + 2] = Math.sin(a) * rad;
    } else if (pick < 0.76) {
      // 宫灯灯腹 + 6 道立体鎏金竖骨 + 3 道横箍
      const mode = srnd(i, 8);
      const isRib = mode < 0.34;
      const isBand = !isRib && mode < 0.44;
      const v = isBand ? [0.06, 0.5, 0.94][Math.floor(srnd(i, 9) * 3)] + (srnd(i, 14) - 0.5) * 0.03 : srnd(i, 9);
      const y = lerp(3.80, 9.73, v);
      const bulge = Math.sin(v * Math.PI);
      const baseR = 2.65 + 1.55 * Math.pow(Math.max(0, bulge), 0.76);
      const a = isRib
        ? (Math.floor(srnd(i, 10) * 6) * Math.PI) / 3 + (srnd(i, 11) - 0.5) * 0.06
        : srnd(i, 12) * Math.PI * 2;
      const r = baseR * (isRib || isBand ? 1.04 : (0.94 + 0.06 * srnd(i, 13)));
      out[p] = Math.cos(a) * r;
      out[p + 1] = y + (srnd(i, 14) - 0.5) * 0.10;
      out[p + 2] = Math.sin(a) * r;
    } else if (pick < 0.87) {
      // 灯腔中心暖金烛芯
      const u = srnd(i, 15), v = srnd(i, 16);
      const a = u * Math.PI * 2, ph = Math.acos(2 * v - 1);
      const r = 1.25 * Math.pow(srnd(i, 17), 0.55);
      out[p] = Math.sin(ph) * Math.cos(a) * r;
      out[p + 1] = 6.75 + Math.cos(ph) * r * 1.25;
      out[p + 2] = Math.sin(ph) * Math.sin(a) * r;
    } else {
      // 下垂长流苏
      const s = srnd(i, 18);
      const a = srnd(i, 19) * Math.PI * 2;
      const r = (0.14 + Math.pow(s, 1.25) * 0.90) * srnd(i, 20);
      out[p] = Math.cos(a) * r + Math.sin(s * 5.0) * 0.16;
      out[p + 1] = 3.00 - s * 2.75;
      out[p + 2] = Math.sin(a) * r;
    }
  } else if (name === 'plum') {
    // 傲雪寒梅：斜逸苍劲古梅枝 + 主五瓣立体梅花 + 鎏金花丝 + 三枚小花蕾
    const pick = srnd(i, 1);
    if (pick < 0.22) {
      // 斜枝 + 分杈小枝
      const branch = srnd(i, 2);
      if (branch < 0.72) {
        const u = srnd(i, 3);
        const bx = lerp(-9.4, 8.2, u);
        const by = 1.7 + u * 6.8 + Math.sin(u * Math.PI * 2.2) * 0.95;
        const thick = lerp(0.55, 0.18, u);
        const a = srnd(i, 4) * Math.PI * 2;
        out[p] = bx + Math.cos(a) * thick * 0.6;
        out[p + 1] = by + Math.sin(a) * thick;
        out[p + 2] = (srnd(i, 5) - 0.5) * thick * 2.2 - 0.7;
      } else {
        const u = srnd(i, 6);
        const bx = lerp(-2.2, -5.8, u);
        const by = lerp(4.6, 9.6, u) + Math.sin(u * 4) * 0.35;
        out[p] = bx + (srnd(i, 7) - 0.5) * 0.32;
        out[p + 1] = by + (srnd(i, 8) - 0.5) * 0.32;
        out[p + 2] = (srnd(i, 9) - 0.5) * 0.65 - 0.5;
      }
    } else if (pick < 0.74) {
      // 主五瓣圆润梅花（带碗状微凹立体感）
      const petalIdx = Math.floor(srnd(i, 10) * 5);
      const baseA = Math.PI / 2 + (petalIdx * Math.PI * 2) / 5;
      const localA = (srnd(i, 11) - 0.5) * (Math.PI * 0.48);
      const u = Math.pow(srnd(i, 12), 0.52);
      const lobe = Math.cos(localA * 2.1);
      const rr = (1.15 + 3.85 * Math.max(0.08, lobe)) * u;
      const a = baseA + localA;
      out[p] = 0.5 + Math.cos(a) * rr + (srnd(i, 13) - 0.5) * 0.16;
      out[p + 1] = 6.55 + Math.sin(a) * rr + (srnd(i, 14) - 0.5) * 0.16;
      out[p + 2] = Math.pow(u, 1.5) * 1.15 + Math.sin(petalIdx * 1.7) * 0.25 + (srnd(i, 15) - 0.5) * 0.22;
    } else if (pick < 0.87) {
      // 放射状鎏金花丝与金蕊
      const st = Math.floor(srnd(i, 16) * 24);
      const a = (st / 24) * Math.PI * 2 + (srnd(i, 17) - 0.5) * 0.08;
      const tip = srnd(i, 18) > 0.65;
      const len = tip ? 1.85 + (st % 3) * 0.28 : srnd(i, 19) * 1.85;
      out[p] = 0.5 + Math.cos(a) * len;
      out[p + 1] = 6.55 + Math.sin(a) * len;
      out[p + 2] = 0.55 + (tip ? 0.55 : len * 0.28) + (srnd(i, 20) - 0.5) * 0.2;
    } else {
      // 三枚含苞小梅花/花蕾点缀枝头
      const buds = [[-5.6, 8.9, 1.55], [5.8, 7.6, 1.75], [-6.1, 3.3, 1.15]];
      const b = buds[Math.floor(srnd(i, 21) * buds.length)];
      const a = srnd(i, 22) * Math.PI * 2;
      const r = b[2] * (0.45 + 0.55 * Math.pow(Math.abs(Math.cos(2.5 * a)), 0.7)) * Math.pow(srnd(i, 23), 0.5);
      out[p] = b[0] + Math.cos(a) * r;
      out[p + 1] = b[1] + Math.sin(a) * r;
      out[p + 2] = (srnd(i, 24) - 0.5) * 0.7 + 0.2;
    }
  } else if (name === 'jade') {
    // 祥云玉璧：双圈温润玉璧 + 卷云暗纹 + 四方如意祥云 + 顶部绶带双结与垂穗
    const pick = srnd(i, 1);
    if (pick < 0.14) {
      // 顶部朱红绶带蝴蝶结与飘带
      const side = srnd(i, 2) < 0.5 ? -1 : 1;
      if (srnd(i, 3) < 0.6) {
        const th = srnd(i, 4) * Math.PI * 2;
        out[p] = side * (0.90 + Math.cos(th) * 0.82);
        out[p + 1] = 11.45 + Math.sin(th) * 0.58;
        out[p + 2] = Math.sin(th) * 0.35;
      } else {
        const u = srnd(i, 5);
        out[p] = side * (0.32 + u * 1.25) - side * Math.sin(u * 3.1) * 0.22;
        out[p + 1] = 11.15 - u * 1.65;
        out[p + 2] = (srnd(i, 6) - 0.5) * 0.4;
      }
    } else if (pick < 0.24) {
      // 底部玉佩长流苏
      const u = srnd(i, 7);
      const a = srnd(i, 8) * Math.PI * 2;
      const r = (0.08 + Math.pow(u, 1.3) * 0.58) * srnd(i, 9);
      out[p] = Math.cos(a) * r;
      out[p + 1] = 2.1 - u * 1.85;
      out[p + 2] = Math.sin(a) * r;
    } else if (pick < 0.44) {
      // 四方对称浮雕如意祥云
      const q = Math.floor(srnd(i, 10) * 4);
      const baseA = (q * Math.PI) / 2;
      const swirl = (srnd(i, 11) - 0.5) * 2;
      const t = Math.abs(swirl) * Math.PI * 2.2;
      const sr = 0.25 + t * 0.19;
      const cx = Math.cos(baseA) * 5.6 - Math.sin(baseA) * Math.sign(swirl) * 0.85;
      const cy = 6.2 + Math.sin(baseA) * 5.6 + Math.cos(baseA) * Math.sign(swirl) * 0.85;
      out[p] = cx + Math.cos(t + baseA) * sr;
      out[p + 1] = cy + Math.sin(t + baseA) * sr;
      out[p + 2] = (srnd(i, 12) - 0.5) * 0.55;
    } else {
      // 玉璧双环盘体（内外镶金细沿 + 旋涡云纹起伏）
      const a = srnd(i, 13) * Math.PI * 2;
      const rim = srnd(i, 14) < 0.28;
      const r = rim
        ? (srnd(i, 15) < 0.5 ? 2.85 : 5.35) + (srnd(i, 16) - 0.5) * 0.14
        : lerp(2.92, 5.28, srnd(i, 17));
      const relief = Math.sin(a * 12 + r * 2.2) * 0.28;
      out[p] = Math.cos(a) * r;
      out[p + 1] = 6.2 + Math.sin(a) * r * 0.96;
      out[p + 2] = relief + (srnd(i, 18) - 0.5) * 0.38;
    }
  } else if (name === 'calligraphy') {
    // 书法吉语「平安喜乐」+ 右下角朱砂「福」字方印
    const { text, seal } = calligraphySamples();
    if (srnd(i, 1) < 0.16 && seal.length >= 2) {
      const idx = Math.floor(srnd(i, 2) * (seal.length / 2)) * 2;
      out[p] = 7.6 + ((seal[idx] - 80) / 160) * 2.45;
      out[p + 1] = 3.0 + ((80 - seal[idx + 1]) / 160) * 2.45;
      out[p + 2] = (srnd(i, 3) - 0.5) * 0.36 + 0.15;
    } else if (text.length >= 2) {
      const idx = Math.floor(srnd(i, 4) * (text.length / 2)) * 2;
      out[p] = ((text[idx] - 480) / 960) * 16.5 + (srnd(i, 5) - 0.5) * 0.13;
      out[p + 1] = ((270 - text[idx + 1]) / 540) * 9.8 + 6.1 + (srnd(i, 6) - 0.5) * 0.13;
      out[p + 2] = (srnd(i, 7) - 0.5) * 0.52;
    }
  } else {
    // 太极星璇：阴阳 S 曲线双色旋涡 + 双鱼眼 + 外圈八卦星尘爻环
    const pick = srnd(i, 1);
    if (pick < 0.24) {
      // 外圈八卦爻环（8 组三爻，阳爻实线 / 阴爻断线，收紧确保完整入画）
      const tri = Math.floor(srnd(i, 2) * 8);
      const line = Math.floor(srnd(i, 3) * 3);
      const aCenter = (tri * Math.PI) / 4;
      const isBroken = ((tri >> line) & 1) === 1;
      let da = (srnd(i, 4) - 0.5) * 0.34;
      if (isBroken) da = (da < 0 ? -1 : 1) * (0.055 + Math.abs(da) * 0.72);
      const r = 6.35 + line * 0.55 + (srnd(i, 5) - 0.5) * 0.12;
      const a = aCenter + da;
      out[p] = Math.cos(a) * r;
      out[p + 1] = 6.0 + Math.sin(a) * r * 0.94;
      out[p + 2] = (srnd(i, 6) - 0.5) * 0.45;
    } else if (pick < 0.32) {
      // 阴阳双鱼眼亮核
      const top = srnd(i, 7) < 0.5;
      const r = 0.72 * Math.pow(srnd(i, 8), 0.55);
      const a = srnd(i, 9) * Math.PI * 2;
      out[p] = Math.cos(a) * r;
      out[p + 1] = 6.0 + (top ? 2.55 : -2.55) + Math.sin(a) * r;
      out[p + 2] = (srnd(i, 10) - 0.5) * 0.6 + 0.18;
    } else {
      // 太极鱼腹与旋涡星流
      const R_TJ = 5.25;
      const r = R_TJ * Math.pow(srnd(i, 11), 0.52);
      const a = srnd(i, 12) * Math.PI * 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      const sw = Math.sin(y * 0.5) * 0.45;
      out[p] = x;
      out[p + 1] = 6.0 + y * 0.96;
      out[p + 2] = Math.sin(x * 0.38 + sw) * 0.72 + (srnd(i, 13) - 0.5) * 0.45;
    }
  }
}

function buildShapeInto(name, out) {
  const N = tree.meta.kind.length;
  for (let i = 0; i < N; i++) shapePoint(name, i, out, i * 3);
}

function paintShape(name) {
  const c = theme();
  const arr = tree.aColor, tmp = new THREE.Color(), white = new THREE.Color(0xffffff);
  const jadeCol = new THREE.Color(0x3ad1a8);
  const cinnabarRed = new THREE.Color(0xff4238);
  const seed = tree.meta.seed, B = tree.aShapeB;
  const N = tree.meta.kind.length;
  for (let i = 0; i < N; i++) {
    const p = i * 3, s = seed[i], x = B[p], y = B[p + 1];
    let bright = 0.65;
    if (name === 'knot') {
      // 饱满朱砂红结体 + 鎏金珠扣/流苏亮点
      if (y < 3.85 && s > 0.38) { tmp.copy(c.lanternGold); bright = 0.86; }
      else if (s > 0.82 || y > 9.7) { tmp.copy(c.lanternGold).lerp(white, 0.25); bright = 0.92; }
      else { tmp.copy(cinnabarRed).lerp(c.lanternBody, 0.45); bright = 0.78 + 0.22 * s; }
    } else if (name === 'lantern') {
      // 灯腹朱红通透，竖骨/横箍与重檐鎏金，中心烛火炽亮
      const distCore = Math.hypot(x, (y - 6.75) * 0.72, B[p + 2]);
      if (distCore < 1.65) { tmp.copy(c.lanternCore).lerp(white, 0.45); bright = 0.96; }
      else if (y > 9.55 || (y < 3.85 && y > 2.85)) { tmp.copy(c.lanternGold).lerp(white, 0.15); bright = 0.85; }
      else if (y <= 2.85) { tmp.copy(c.tassel).lerp(c.lanternGold, s * 0.52); bright = 0.74; }
      else if (srnd(i, 8) < 0.44) { tmp.copy(c.lanternGold); bright = 0.82; }
      else { tmp.copy(c.lanternBody).lerp(cinnabarRed, 0.35); bright = 0.68 + 0.22 * s; }
    } else if (name === 'plum') {
      // 梅枝古褐带金边、花瓣绯红粉白剔透、花蕊灿金
      const dCenter = Math.hypot(x - 0.5, y - 6.55);
      if (srnd(i, 1) < 0.22) { tmp.copy(c.trunk).lerp(c.lanternGold, 0.22); bright = 0.44 + 0.16 * s; }
      else if (dCenter < 2.25 && srnd(i, 1) >= 0.74 && srnd(i, 1) < 0.87) { tmp.copy(c.lanternGold).lerp(white, 0.35); bright = 0.96; }
      else { tmp.copy(c.petal).lerp(white, 0.26 + 0.52 * s); bright = 0.66 + 0.30 * s; }
    } else if (name === 'jade') {
      // 温润翡翠玉璧（与朱砂绶带撞色）+ 鎏金祥云沿
      if (y > 9.55) { tmp.copy(cinnabarRed).lerp(c.lanternGold, s * 0.25); bright = 0.84; }
      else if (y < 2.15) { tmp.copy(c.tassel).lerp(c.lanternGold, s * 0.48); bright = 0.78; }
      else if (s > 0.72 || srnd(i, 14) < 0.28) { tmp.copy(c.lanternGold).lerp(white, 0.12); bright = 0.76; }
      else { tmp.copy(jadeCol).lerp(c.foC, 0.35 + 0.35 * s); bright = 0.58 + 0.24 * s; }
    } else if (name === 'calligraphy') {
      // 书法吉语：鎏金宣墨渐变 + 右下醒目朱砂方印
      if (x > 6.1 && y < 4.5 && srnd(i, 1) < 0.16) {
        tmp.copy(cinnabarRed).lerp(c.lanternBody, 0.3);
        bright = 0.98;
      } else {
        tmp.copy(c.lanternGold).lerp(white, 0.32 + 0.32 * s);
        bright = 0.66 + 0.22 * s;
      }
    } else {
      // 太极星璇：清晰阴阳双色（朱金阳鱼 vs 天青月白阴鱼）+ 八卦金爻
      const ly = y - 6.0;
      const dTop = Math.hypot(x, ly - 2.55);
      const dBot = Math.hypot(x, ly + 2.55);
      const isYang = dTop < 2.55 || (dBot >= 2.55 && x < 0);
      const isTopEye = dTop < 0.78;
      const isBotEye = dBot < 0.78;
      if (Math.hypot(x, ly) > 5.75) { tmp.copy(c.lanternGold).lerp(white, s * 0.25); bright = 0.72 + 0.18 * s; }
      else if (isTopEye) { tmp.copy(white).lerp(new THREE.Color(0xc8f4ff), 0.35); bright = 0.98; }
      else if (isBotEye) { tmp.copy(cinnabarRed).lerp(c.lanternGold, 0.3); bright = 0.98; }
      else if (isYang) { tmp.copy(cinnabarRed).lerp(c.lanternGold, 0.32 + 0.42 * s); bright = 0.66 + 0.22 * s; }
      else { tmp.copy(new THREE.Color(0x52c8e8)).lerp(white, 0.42 + 0.4 * s); bright = 0.60 + 0.22 * s; }
    }
    arr[p] = tmp.r * bright; arr[p + 1] = tmp.g * bright; arr[p + 2] = tmp.b * bright;
  }
  tree.geo.attributes.aColor.needsUpdate = true;
}

function setShape(name, quiet) {
  if (!SHAPE_LABEL[name] || name === shapeNow) return;
  const A = tree.aShapeA, B = tree.aShapeB;
  const m = tree.uni.uMorph.value;
  if (m > 0.001) {
    for (let k = 0; k < A.length; k++) A[k] = A[k] * (1 - m) + B[k] * m;
    tree.geo.attributes.aShapeA.needsUpdate = true;
  }
  buildShapeInto(name, B);
  tree.geo.attributes.aShapeB.needsUpdate = true;
  tree.uni.uMorph.value = 0;
  shapeNow = name;
  S.morph = 0; S.morphing = true;
  paintShape(name);
  document.querySelectorAll('.shchip').forEach(b => b.classList.toggle('on', b.dataset.shape === name));
  if (S.spread < 0.2) S.spreadT = 1;
  S.galleryT = 0;
  if (!quiet) {
    sfxChime();
    fireworks.burst(0, 7.6, 0, theme().fw, 150, 3.4, 1);
    toast('形态 · ' + SHAPE_LABEL[name], 1600);
  }
}

function tickMorph(dt) {
  if (!S.morphing) return;
  S.morph = Math.min(1, S.morph + dt * 1.55);
  tree.uni.uMorph.value = S.morph;
  if (S.morph >= 1) {
    tree.aShapeA.set(tree.aShapeB);
    tree.geo.attributes.aShapeA.needsUpdate = true;
    tree.uni.uMorph.value = 0;
    S.morphing = false; S.morph = 0;
  }
}

document.querySelectorAll('.shchip').forEach(btn => {
  btn.addEventListener('click', () => setShape(btn.dataset.shape));
});
addEventListener('keydown', e => {
  if (e.key >= '1' && e.key <= '9') {
    const n = SHAPE_ORDER[+e.key - 1];
    if (n) setShape(n);
  }
});

/* ============================================================
   5. 星空 / 雪 / 极光 / 地面
   ============================================================ */
function buildSky() {
  const n = SKY_N;
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const siz = new Float32Array(n);
  const sed = new Float32Array(n);
  const c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const r = rand(52, 105);
    const th = rand(0, Math.PI * 2);
    const ph = Math.acos(rand(-0.55, 1));
    pos[i * 3] = Math.sin(ph) * Math.cos(th) * r;
    pos[i * 3 + 1] = Math.cos(ph) * r + 8;
    pos[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * r;
    const pick = Math.random();
    if (pick < 0.62) c.setHex(0xdceaff);
    else if (pick < 0.8) c.setHex(0xffe9c4);
    else if (pick < 0.92) c.setHex(0x9fd8ff);
    else c.setHex(0xffc2dd);
    const b = rand(0.18, 0.55);
    col[i * 3] = c.r * b; col[i * 3 + 1] = c.g * b; col[i * 3 + 2] = c.b * b;
    siz[i] = Math.random() < 0.008 ? rand(0.3, 0.5) : rand(0.08, 0.26);
    sed[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(siz, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(sed, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, U),
    vertexShader: `
      attribute vec3 aColor; attribute float aSize; attribute float aSeed;
      uniform float uTime, uPixel;
      varying vec3 vC; varying float vA;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aSize * uPixel * 0.55 / max(0.6, -mv.z) * 6.0, 1.0, 4.2);
        float tw = 0.45 + 0.55 * pow(0.5 + 0.5 * sin(uTime * (0.4 + aSeed * 1.6) + aSeed * 80.0), 2.0);
        vC = aColor; vA = tw;
      }`,
    fragmentShader: `
      varying vec3 vC; varying float vA;
      void main(){
        vec2 q = gl_PointCoord - 0.5;
        float d = length(q);
        if(d > 0.5) discard;
        float g = pow(max(0.0, 1.0 - d * 2.0), 2.2);
        gl_FragColor = vec4(vC * (0.12 + 0.88 * g), g * vA);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.name = 'sky';
  pts.renderOrder = -4;
  scene.add(pts);
}
buildSky();

function buildSnow() {
  const n = SNOW_N;
  const pos = new Float32Array(n * 3);
  const sz = new Float32Array(n);
  const sp = new Float32Array(n);
  const sd = new Float32Array(n);
  const tint = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = rand(-32, 32);
    pos[i * 3 + 1] = rand(-4, 28);
    pos[i * 3 + 2] = rand(-26, 26);
    const isPetal = Math.random() > 0.78;
    tint[i] = isPetal ? 1.0 : 0.0;
    sz[i] = isPetal ? rand(0.22, 0.44) : rand(0.10, 0.30);
    sp[i] = isPetal ? rand(0.35, 0.95) : rand(0.25, 1.05);
    sd[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
  geo.setAttribute('aSpeed', new THREE.BufferAttribute(sp, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
  geo.setAttribute('aTint', new THREE.BufferAttribute(tint, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, U),
    vertexShader: `
      attribute float aSize; attribute float aSpeed; attribute float aSeed; attribute float aTint;
      uniform float uTime, uPixel;
      varying float vA; varying float vTint; varying float vRot;
      void main(){
        vec3 p = position;
        p.y = mod(position.y - uTime * aSpeed * 0.55 - 4.0, 34.0) - 4.0;
        float sway = aTint > 0.5 ? 1.65 : 1.0;
        p.x += sin(uTime * 0.38 + aSeed * 22.0) * 0.9 * sway + sin(uTime * 0.13 + aSeed * 4.0) * 1.7;
        p.z += cos(uTime * 0.31 + aSeed * 17.0) * 0.9 * sway;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aSize * uPixel / max(0.6, -mv.z), 0.8, 12.0);
        vA = 0.42 + 0.45 * sin(uTime * 1.2 + aSeed * 40.0);
        vTint = aTint;
        vRot = uTime * (0.9 + aSeed * 1.4) + aSeed * 6.283;
      }`,
    fragmentShader: `
      uniform vec3 uSnowCol, uPetalCol;
      varying float vA; varying float vTint; varying float vRot;
      void main(){
        vec2 q = gl_PointCoord - 0.5;
        if (vTint > 0.5) {
          // 旋舞落梅花瓣轮廓
          float cs = cos(vRot), sn = sin(vRot);
          vec2 rq = vec2(q.x * cs - q.y * sn, q.x * sn + q.y * cs);
          float pd = length(vec2(rq.x * 1.0, rq.y * 1.55));
          if (pd > 0.48) discard;
          float g = smoothstep(0.48, 0.06, pd);
          vec3 pc = mix(uPetalCol, vec3(1.0, 0.96, 0.94), g * 0.45);
          gl_FragColor = vec4(pc * (0.38 + 0.65 * g), g * (0.42 + 0.35 * vA));
        } else {
          float d = length(q);
          if (d > 0.5) discard;
          float g = pow(max(0.0, 1.0 - d * 2.0), 2.0);
          gl_FragColor = vec4(uSnowCol * (0.24 + 0.62 * g), g * (0.25 + 0.45 * vA));
        }
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.name = 'snow';
  scene.add(pts);
}
buildSnow();

function buildMountains() {
  // 写意水墨 / 青绿层峦远山：两侧巍峨合抱、中间留白托树，尖峻峰峦配淡雾，绝不喧宾夺主
  const geo = new THREE.PlaneGeometry(240, 48);
  const mat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, U),
    transparent: true, blending: THREE.NormalBlending, depthWrite: false, depthTest: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform vec3 uMountA, uMountB, uMountMist, uMountRim;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      // 山脊分形噪声（取 abs 反向折叠，做出俊俏国画峰尖而非圆滑波浪）
      float ridge(vec2 p){
        float v = 0.0, a = 0.52;
        for(int i = 0; i < 4; i++){
          float n = 1.0 - abs(noise(p) * 2.0 - 1.0);
          v += a * n * n;
          p *= 2.15; a *= 0.48;
        }
        return v;
      }
      float fbm(vec2 p){
        float v = 0.0, a = 0.5;
        for(int i = 0; i < 3; i++){ v += a * noise(p); p *= 2.05; a *= 0.5; }
        return v;
      }
      void main(){
        vec2 uv = vUv;
        float t = uTime * 0.025;
        float x = uv.x;
        float y = uv.y;
        float edgeFade = smoothstep(0.0, 0.08, x) * smoothstep(1.0, 0.92, x);
        // 左右巍峨、中央开阔低谷，刚好把宝树 / 形态稳稳托在画心留白处
        float valley = 0.34 + 0.66 * pow(abs(x - 0.5) * 2.0, 1.45);

        float h1 = (0.14 + ridge(vec2(x * 4.4 + 0.7, 1.3)) * 0.46) * valley;
        float h2 = (0.10 + ridge(vec2(x * 6.2 + 3.9, 2.8)) * 0.34) * (0.45 + 0.55 * valley);
        float h3 = (0.06 + ridge(vec2(x * 8.4 + 7.2, 5.1)) * 0.22) * (0.55 + 0.45 * valley);

        vec3 col = vec3(0.0);
        float a = 0.0;

        // 远峰：青绿 / 绛黛水墨淡晕 + 极细霞光描脊
        if (y < h1) {
          float d = clamp((h1 - y) / max(0.02, h1), 0.0, 1.0);
          float rim = smoothstep(0.011, 0.0, h1 - y);
          col = mix(uMountB * 0.75, uMountA * 0.65, d) + uMountRim * rim * 0.14;
          a = 0.72 * smoothstep(0.0, 0.16, y);
        }
        // 山腰氤氲流云
        float mist1 = fbm(vec2(x * 4.8 + t, y * 6.0));
        float mBand = exp(-pow((y - 0.17) / 0.11, 2.0)) * (0.35 + 0.65 * mist1);
        col = mix(col, uMountMist * 0.45, mBand * 0.42);
        a = max(a, mBand * 0.26);

        // 中峰
        if (y < h2) {
          float d = clamp((h2 - y) / max(0.02, h2), 0.0, 1.0);
          float rim = smoothstep(0.009, 0.0, h2 - y);
          vec3 mc = mix(uMountB * 0.58, uMountA * 0.78, d) + uMountRim * rim * 0.16;
          col = mix(col, mc, 0.90);
          a = max(a, 0.86);
        }
        // 近峦
        if (y < h3) {
          float rim = smoothstep(0.007, 0.0, h3 - y);
          vec3 nc = uMountA * 0.52 + uMountRim * rim * 0.10;
          col = mix(col, nc, 0.95);
          a = max(a, 0.94);
        }

        // 底部融入砚池夜色
        float botFade = smoothstep(0.0, 0.12, y);
        gl_FragColor = vec4(col, clamp(a * edgeFade * botFade * 0.85, 0.0, 0.90));
      }`
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'aurora';
  mesh.position.set(0, 13.5, -76);
  mesh.renderOrder = -3;
  mesh.frustumCulled = false;
  scene.add(mesh);

  // 远空水墨暖雾（兼容 nebula 图层）
  const neb = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: new THREE.Color(0x3a1c1a), transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.03, depthTest: false
  }));
  neb.position.set(-16, 22, -82);
  neb.name = 'neb';
  neb.scale.set(78, 44, 1);
  scene.add(neb);
  const neb2 = neb.clone();
  neb2.name = 'neb2';
  neb2.material = neb.material.clone();
  neb2.material.color = new THREE.Color(0x1f3636);
  neb2.position.set(22, 13, -86);
  neb2.scale.set(66, 38, 1);
  scene.add(neb2);
}
buildMountains();

function buildSkyLanterns() {
  // 36 盏远景祈福孔明灯，缓升摇曳，零 CPU 每帧开销
  const n = LANTERN_N;
  const pos = new Float32Array(n * 3);
  const sz = new Float32Array(n);
  const sp = new Float32Array(n);
  const sd = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const x = side * rand(7.5, 34) + rand(-3, 3);
    const y = rand(-2, 26);
    const z = rand(-52, -16);
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    sz[i] = rand(1.15, 2.5);
    sp[i] = rand(0.32, 0.78);
    sd[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
  geo.setAttribute('aSpeed', new THREE.BufferAttribute(sp, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, U),
    vertexShader: `
      attribute float aSize; attribute float aSpeed; attribute float aSeed;
      uniform float uTime, uPixel;
      varying float vFlick;
      void main(){
        vec3 p = position;
        p.y = mod(position.y + uTime * aSpeed * 0.58 + 3.0, 32.0) - 3.0;
        p.x += sin(uTime * 0.24 + aSeed * 19.0) * 1.6;
        p.z += cos(uTime * 0.18 + aSeed * 13.0) * 0.9;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aSize * uPixel * 0.75 / max(1.0, -mv.z), 4.0, 38.0);
        vFlick = 0.78 + 0.22 * sin(uTime * (2.2 + aSeed * 2.5) + aSeed * 50.0);
      }`,
    fragmentShader: `
      uniform vec3 uLanternCol;
      varying float vFlick;
      void main(){
        vec2 q = gl_PointCoord - 0.5;
        // 梯形圆润孔明灯纸罩剪影（上宽下略收）
        float w = mix(0.15, 0.24, smoothstep(-0.24, 0.24, -q.y));
        float body = smoothstep(w + 0.06, w - 0.02, abs(q.x)) * smoothstep(0.32, 0.18, abs(q.y + 0.02));
        float halo = pow(max(0.0, 1.0 - length(q) * 2.0), 2.3);
        float flame = exp(-dot(q - vec2(0.0, 0.12), q - vec2(0.0, 0.12)) * 55.0);
        vec3 col = uLanternCol * (0.35 + 0.9 * body + 0.45 * halo) + vec3(1.0, 0.93, 0.65) * (flame * 1.2 + body * 0.35);
        float a = clamp(body * 0.85 + halo * 0.34, 0.0, 1.0) * vFlick * 0.72;
        if (a < 0.01) discard;
        gl_FragColor = vec4(col, a);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.name = 'lanterns';
  pts.renderOrder = -1;
  scene.add(pts);
}
buildSkyLanterns();

function buildGround() {
  // 纤细雅致八瓣莲台水纹光阵（精致金线，静默托起宝树而不抢戏）
  const geo = new THREE.CircleGeometry(75, 72);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, U),
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform vec3 uGroundCol, uGroundHi;
      void main(){
        vec2 c = vUv * 2.0 - 1.0;
        float d = length(c);
        if(d > 1.0) discard;
        float ang = atan(c.y, c.x);
        float glow = pow(max(0.0, 1.0 - d), 4.0);
        float coreFade = smoothstep(0.0, 0.04, d) * smoothstep(0.32, 0.06, d);
        float ripple = pow(0.5 + 0.5 * sin(d * 48.0 - uTime * 1.1), 8.0) * smoothstep(0.34, 0.02, d);
        // 纤细八瓣莲华描金细纹
        float lotusIn = 0.058 + 0.022 * pow(abs(cos(4.0 * ang)), 1.6);
        float lotusMid = 0.088 + 0.028 * pow(abs(sin(4.0 * ang)), 1.4);
        float l1 = smoothstep(0.0028, 0.0, abs(d - lotusIn));
        float l2 = smoothstep(0.0022, 0.0, abs(d - lotusMid)) * 0.72;
        float rOuter = smoothstep(0.0018, 0.0, abs(d - 0.125)) * 0.55;
        vec3 col = mix(uGroundCol, uGroundHi, glow * 0.32);
        float detail = (l1 + l2 + rOuter) * 0.58 + ripple * coreFade * 0.36;
        col += uGroundHi * detail;
        gl_FragColor = vec4(col, clamp(glow * 0.10 + detail * 0.42, 0.0, 0.46));
      }`
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'ground';
  mesh.position.y = -1.65;
  scene.add(mesh);

  // 暗色砚池水面底盘，稳稳托起须弥台座
  const discMat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, U),
    transparent: true, depthWrite: true,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      varying vec2 vUv; uniform float uTime; uniform vec3 uGroundCol;
      void main(){
        vec2 c = vUv * 2.0 - 1.0;
        float d = length(c);
        if(d > 1.0) discard;
        float edge = smoothstep(1.0, 0.28, d);
        float water = sin(c.x * 16.0 + uTime * 0.15) * sin(c.y * 13.0 - uTime * 0.12);
        vec3 col = uGroundCol * 0.16 + water * 0.006;
        gl_FragColor = vec4(col, edge * 0.92);
      }`
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(55, 72).rotateX(-Math.PI / 2), discMat);
  disc.name = 'groundDisc';
  disc.position.y = -1.72;
  disc.renderOrder = -2;
  scene.add(disc);
}
buildGround();

/* ============================================================
   6. 烟花
   ============================================================ */
class Fireworks {
  constructor(max) {
    this.max = max;
    this.cursor = 0;
    this.parts = new Array(max);
    for (let i = 0; i < max; i++) {
      this.parts[i] = { x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 0, r: 0, g: 0, b: 0, active: false };
    }
    const pos = new Float32Array(max * 3);
    const col = new Float32Array(max * 3);
    const alpha = new Float32Array(max);
    const size = new Float32Array(max);
    for (let i = 0; i < max; i++) pos[i * 3 + 1] = -999;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      uniforms: Object.assign({}, U),
      vertexShader: `
        attribute vec3 aColor; attribute float aAlpha; attribute float aSize;
        uniform float uPixel;
        varying vec3 vC; varying float vA;
        void main(){
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(aSize * uPixel / max(0.6, -mv.z), 1.0, 26.0);
          vC = aColor; vA = aAlpha;
        }`,
      fragmentShader: `
        varying vec3 vC; varying float vA;
        void main(){
          vec2 q = gl_PointCoord - 0.5;
          float d = length(q);
          if(d > 0.5) discard;
          float g = pow(max(0.0, 1.0 - d * 2.0), 2.0);
          gl_FragColor = vec4(vC * (0.7 + 1.6 * g), g * vA);
        }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.name = 'fw';
    this.points.renderOrder = 6;
    this.geo = geo;
    scene.add(this.points);
  }
  burst(x, y, z, palette, count = 220, power = 4.2, spread = 1) {
    const c = palette[Math.floor(Math.random() * palette.length)];
    for (let k = 0; k < count; k++) {
      const i = this.cursor = (this.cursor + 1) % this.max;
      const q = this.parts[i];
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      const v = power * (0.45 + 0.55 * Math.pow(Math.random(), 0.5));
      q.x = x + rand(-0.1, 0.1); q.y = y; q.z = z + rand(-0.1, 0.1);
      q.vx = Math.sin(ph) * Math.cos(th) * v * spread;
      q.vy = Math.cos(ph) * v * 0.82 + 0.6;
      q.vz = Math.sin(ph) * Math.sin(th) * v * spread;
      q.life = q.max = rand(1.1, 2.3);
      q.size = rand(0.1, 0.28);
      const pick = c[Math.floor(Math.random() * c.length)];
      q.r = pick.r; q.g = pick.g; q.b = pick.b;
      q.active = true;
    }
  }
  update(dt) {
    const pos = this.geo.attributes.position.array;
    const col = this.geo.attributes.aColor.array;
    const alp = this.geo.attributes.aAlpha.array;
    const siz = this.geo.attributes.aSize.array;
    let dirty = false;
    for (let i = 0; i < this.max; i++) {
      const q = this.parts[i];
      if (!q.active) continue;
      dirty = true;
      q.life -= dt;
      if (q.life <= 0) {
        q.active = false;
        alp[i] = 0;
        pos[i * 3 + 1] = -999;
        continue;
      }
      const drag = Math.exp(-dt * 1.15);
      q.vx *= drag; q.vz *= drag; q.vy = q.vy * drag - 1.6 * dt;
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      const k = q.life / q.max;
      const flick = 0.75 + 0.25 * Math.sin(q.life * 44 + i);
      pos[i * 3] = q.x; pos[i * 3 + 1] = q.y; pos[i * 3 + 2] = q.z;
      col[i * 3] = q.r; col[i * 3 + 1] = q.g; col[i * 3 + 2] = q.b;
      alp[i] = Math.pow(k, 1.35) * flick;
      siz[i] = q.size;
    }
    if (dirty) {
      this.geo.attributes.position.needsUpdate = true;
      this.geo.attributes.aColor.needsUpdate = true;
      this.geo.attributes.aAlpha.needsUpdate = true;
      this.geo.attributes.aSize.needsUpdate = true;
    }
  }
}
const fireworks = new Fireworks(FW_MAX);

/* ============================================================
   7. 照片
   ============================================================ */
const PHOTO_MAX = 10;
/* 球面均匀分布（Fibonacci 球）：照片像星云一样浮在树周围 */
const PHOTO_SLOTS = (() => {
  const out = [];
  const ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < PHOTO_MAX; i++) {
    const yy = 1 - (i / Math.max(1, PHOTO_MAX - 1)) * 2;      // -1 … 1
    const rr = Math.sqrt(Math.max(0, 1 - yy * yy));
    const th = ga * i;
    out.push({
      x: Math.cos(th) * rr, y: yy, z: Math.sin(th) * rr,
      r: 7.4 + (i % 3) * 0.7,           // 半径轻微参差，像云不是壳
      s: 0.95 + (i % 4) * 0.055,
      ph: i * 0.83
    });
  }
  return out;
})();
const PHOTO_SPHERE = { cy: 5.4, ry: 0.64 };
const photoGroup = new THREE.Group();
photoGroup.renderOrder = 4;
tree.group.add(photoGroup);
const photos = [];
const photoSources = [];

function makePhotoTexture(img) {
  const S = 512, cx = S / 2;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  // 1. 圆形裁切 + cover 填满
  const disc = S * 0.5 - 6;
  g.save();
  g.beginPath(); g.arc(cx, cx, disc, 0, Math.PI * 2); g.clip();
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const scale = Math.max((disc * 2) / iw, (disc * 2) / ih);
  const dw = iw * scale, dh = ih * scale;
  g.drawImage(img, cx - dw / 2, cx - dh / 2, dw, dh);
  // 圆形内侧压暗，贴住粒子世界的色调
  const vg = g.createRadialGradient(cx, cx, disc * 0.55, cx, cx, disc);
  vg.addColorStop(0, 'rgba(6,12,22,0)');
  vg.addColorStop(1, 'rgba(6,12,22,.34)');
  g.fillStyle = vg;
  g.fillRect(0, 0, S, S);
  g.restore();
  // 2. 边缘羽化 → 和粒子融为一体（destination-in 保留中间、透明边缘）
  const mask = g.createRadialGradient(cx, cx, disc * 0.58, cx, cx, disc * 1.02);
  mask.addColorStop(0, 'rgba(0,0,0,1)');
  mask.addColorStop(0.72, 'rgba(0,0,0,.88)');
  mask.addColorStop(0.92, 'rgba(0,0,0,.35)');
  mask.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = mask;
  g.fillRect(0, 0, S, S);
  g.globalCompositeOperation = 'source-over';
  // 3. 一圈暖金细边 + 外发光，像被粒子托住的记忆球
  g.strokeStyle = 'rgba(255,226,170,.55)';
  g.lineWidth = 2;
  g.beginPath(); g.arc(cx, cx, disc * 0.9, 0, Math.PI * 2); g.stroke();
  const halo = g.createRadialGradient(cx, cx, disc * 0.84, cx, cx, disc * 1.06);
  halo.addColorStop(0, 'rgba(255,214,150,0)');
  halo.addColorStop(0.5, 'rgba(255,214,150,.22)');
  halo.addColorStop(1, 'rgba(255,214,150,0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, S, S);
  // 4. 外圈一圈小粒子：让它看起来是「由星尘托住的照片星球」
  const dots = 52;
  for (let i = 0; i < dots; i++) {
    const a = (i / dots) * Math.PI * 2 + Math.random() * 0.12;
    const rr = disc * (0.965 + Math.random() * 0.11);
    const x = cx + Math.cos(a) * rr, y = cx + Math.sin(a) * rr;
    const rad = 2.0 + Math.random() * 2.6;
    const dg = g.createRadialGradient(x, y, 0, x, y, rad * 2.6);
    dg.addColorStop(0, 'rgba(255,244,214,' + (0.5 + Math.random() * 0.4).toFixed(2) + ')');
    dg.addColorStop(0.45, 'rgba(255,222,160,.34)');
    dg.addColorStop(1, 'rgba(255,210,140,0)');
    g.fillStyle = dg;
    g.beginPath(); g.arc(x, y, rad * 2.6, 0, Math.PI * 2); g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function freeSlot() {
  const used = new Set(photos.map(p => p.userData.slot));
  for (let i = 0; i < PHOTO_SLOTS.length; i++) if (!used.has(i)) return i;
  return -1;
}

function slotPos(slot, out) {
  const r = slot.r;
  out.set(slot.x * r, PHOTO_SPHERE.cy + slot.y * r * PHOTO_SPHERE.ry, slot.z * r);
  return out;
}

function addPhoto(img, src) {
  if (photos.length >= PHOTO_MAX) {
    toast('最多 ' + PHOTO_MAX + ' 张，先删一张再添加吧', 2200);
    return false;
  }
  const si = freeSlot();
  if (si < 0) return false;
  const slot = PHOTO_SLOTS[si];
  const tex = makePhotoTexture(img);
  const mat = new THREE.SpriteMaterial({
    map: tex, transparent: true, depthWrite: false, depthTest: false,
    color: 0xffffff, toneMapped: true, opacity: TUNE.photoOpacity
  });
  const sp = new THREE.Sprite(mat);
  sp.userData.slot = si;
  sp.userData.tree = slotPos(slot, new THREE.Vector3());
  sp.userData.size = slot.s;
  sp.userData.src = src;
  sp.userData.hidden = false;
  sp.position.copy(sp.userData.tree);
  sp.scale.set(slot.s * TUNE.photoSize, slot.s * TUNE.photoSize, 1);
  sp.renderOrder = 4;
  photoGroup.add(sp);
  photos.push(sp);
  renderPhotoPanel();
  return true;
}

function removePhoto(sp) {
  const i = photos.indexOf(sp);
  if (i < 0) return;
  photos.splice(i, 1);
  photoGroup.remove(sp);
  if (sp.material.map) sp.material.map.dispose();
  sp.material.dispose();
  const src = sp.userData.src;
  if (typeof src === 'string' && src.startsWith('blob:')) URL.revokeObjectURL(src);
  if (PHOTOGRAB.sp === sp) PHOTOGRAB.sp = null;
  const j = photoSources.findIndex(p => p.sp === sp);
  if (j >= 0) photoSources.splice(j, 1);
  renderPhotoPanel();
  toast('照片已移除 · 还剩 ' + photos.length + ' 张', 1600);
}

function renderPhotoPanel() {
  const grid = $('ppGrid');
  if (!grid) return;
  grid.innerHTML = '';
  photos.forEach(sp => {
    const item = document.createElement('div');
    item.className = 'ppItem';
    const img = document.createElement('img');
    img.src = sp.userData.src;
    img.alt = '照片';
    item.appendChild(img);
    const del = document.createElement('button');
    del.className = 'ppDel';
    del.textContent = '×';
    del.title = '删除这张';
    del.onclick = e => { e.stopPropagation(); removePhoto(sp); };
    item.appendChild(del);
    const eye = document.createElement('button');
    eye.className = 'ppHide';
    eye.textContent = sp.userData.hidden ? '◌' : '◉';
    eye.title = sp.userData.hidden ? '显示这张' : '隐藏这张';
    eye.onclick = e => { e.stopPropagation(); togglePhotoHidden(sp); };
    item.appendChild(eye);
    if (sp.userData.hidden) item.classList.add('off');
    item.onclick = () => { if (typeof openPhoto === 'function') openPhoto(sp.userData.src); };
    grid.appendChild(item);
    if (!photoSources.some(p => p.sp === sp)) photoSources.push({ sp, src: sp.userData.src });
  });
  const cnt = $('ppCount');
  if (cnt) cnt.textContent = String(photos.length);
  const tip = $('ppTip');
  if (tip) {
    const hid = photos.filter(p => p.userData.hidden).length;
    tip.textContent = hid
      ? '已隐藏 ' + hid + ' 张 · 点 ◌ 可恢复显示'
      : '🤏 照片浮成星云球，捏合可抓住任意一颗；👁 隐藏 / × 删除 / 点缩略图看大图。';
  }
}

function togglePhotoHidden(sp) {
  const h = !sp.userData.hidden;
  sp.userData.hidden = h;
  sp.visible = !h;
  if (h && PHOTOGRAB.sp === sp) { PHOTOGRAB.sp = null; }
  renderPhotoPanel();
  toast(h ? '已隐藏这张 · 粒子区域更干净了' : '照片已恢复显示', 1500);
}

/* ============================================================
   8. 全局交互状态
   ============================================================ */
const S = {
  spread: 0, spreadT: 0,
  rot: 0, rotVel: 0,
  dist: BASE_D, distT: BASE_D,
  gallery: 0, galleryT: 0,
  dawn: 0,
  label: 'none', conf: 0,
  handOn: false, handReady: false,
  lastBurst: 0, lastWish: 0,
  muted: true, clean: false,
  morph: 0, morphing: false,
  autoBurstAt: 4
};

/* ============================================================
   8.5 粒子参数（数量 / 速度 / 亮度 / 对比度 / 大小 / 泛光）
   ============================================================ */
const TUNE_DEFAULT = { count: TREE_N, speed: 1, bright: 1, contrast: 1, size: 1, glow: 0.55, photoSize: 1, photoOpacity: 0.92 };
const TUNE = Object.assign({}, TUNE_DEFAULT);
try {
  const saved = JSON.parse(localStorage.getItem('xmas-tune') || 'null');
  if (saved && typeof saved === 'object') {
    for (const k in TUNE_DEFAULT) if (typeof saved[k] === 'number') TUNE[k] = saved[k];
  }
} catch (e) {}
function saveTune() {
  try { localStorage.setItem('xmas-tune', JSON.stringify(TUNE)); } catch (e) {}
}

let rebuildTimer = 0;
function rebuildTree(n) {
  const N = Math.max(3000, Math.round(n));
  if (tree.meta.kind.length === N) return;
  const spreadNow = S.spread;
  const old = tree;
  old.group.remove(photoGroup);
  old.group.remove(INK.points);
  scene.remove(old.group);
  old.geo.dispose();
  old.mat.dispose();
  TREE_N = N;
  tree = buildTree(N);
  tree.group.name = 'treeGroup';
  scene.add(tree.group);
  tree.group.add(photoGroup);
  tree.group.add(INK.points);
  // 笔画与树的粒子共用 spread / scale，换树后要重新绑定 uniform
  INK.points.material.uniforms.uSpread = tree.uni.uSpread;
  INK.points.material.uniforms.uScale = tree.uni.uScale;
  if (spreadNow > 0.2) {
    buildShapeInto(shapeNow, tree.aShapeB);
    tree.aShapeA.set(tree.aShapeB);
    tree.geo.attributes.aShapeA.needsUpdate = true;
    tree.geo.attributes.aShapeB.needsUpdate = true;
    paintShape(shapeNow);
  } else {
    paintTree();
  }
  tree.uni.uSpread.value = spreadNow;
  tree.group.rotation.y = S.rot;

  // 粒子数变了，WebGPU 的缓冲也要重建（count 固定写在 buffer 尺寸里）
  if (GPU.compute && GPU.compute.count !== tree.meta.kind.length) {
    const wasActive = GPU.active;
    GPU.compute.dispose();
    GPU.compute = null;
    GPU.ready = false;
    GPU.active = false;
    if (wasActive) setTimeout(() => initGpuCompute(), 0);
  }
}
function scheduleRebuild() {
  clearTimeout(rebuildTimer);
  rebuildTimer = setTimeout(() => rebuildTree(TUNE.count), 260);
}

/* ============================================================
   9. 手势识别（MediaPipe HandLandmarker）
   ============================================================ */
const WASM_BASE = 'https://fastly.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm';
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const CONN = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],
  [9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];

const HANDS = {
  video: null, canvas: null, ctx: null,
  stream: null, model: null, ready: false, running: false, loading: false,
  last: 0, hands: [], label: 'none', info: null,
  labelSince: 0, prevLabel: 'none', lastPoint: 0, lastWish: 0, aspect: 1.333
};

/* 手势交互控制器（One Euro + 迟滞状态机）。调参入口：
   ?oe=0 关滤波与保持（A/B 对照） · ?oeHold=170 候选保持 ms · ?oeEnter=0.55 进入置信度
   ?oeExit=0.34 质量下限 · ?oeBeta=2.0 跟手系数 · ?oeMin=1.2 静止截止频率(Hz) */
const OE_PARAMS = new URLSearchParams(location.search);
const CTRL = new GestureController({
  enabled: OE_PARAMS.get('oe') !== '0',
  enterHoldMs: Number(OE_PARAMS.get('oeHold')) || undefined,
  enterConf: Number(OE_PARAMS.get('oeEnter')) || undefined,
  exitConf: Number(OE_PARAMS.get('oeExit')) || undefined,
  cx: { beta: Number(OE_PARAMS.get('oeBeta')) || undefined, minCutoff: Number(OE_PARAMS.get('oeMin')) || undefined },
  cy: { beta: Number(OE_PARAMS.get('oeBeta')) || undefined, minCutoff: Number(OE_PARAMS.get('oeMin')) || undefined }
});

function camStat(msg, warn) {
  const el = $('camStat');
  if (!el || el.textContent === msg) return;
  el.textContent = msg;
  el.classList.toggle('warn', !!warn);
}

function camPanel(on) {
  $('camPanel').classList.toggle('show', on);
  document.body.classList.toggle('cam-on', on);
  if (on) $('camPanel').style.display = 'block';
  else setTimeout(() => { if (!HANDS.running) $('camPanel').style.display = 'none'; }, 520);
}

async function enableHands() {
  if (HANDS.running) return true;
  if (HANDS.loading) return false;
  CTRL.reset();  if (!window.isSecureContext) {
    camStat('file:// 直接打开时浏览器禁止摄像头。请用 http://localhost 打开本页', true);
    toast('手势需要安全上下文：请通过 http://localhost 或 https:// 打开本页', 6000);
    return false;
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    toast('这个浏览器/环境不支持摄像头');
    return false;
  }
  HANDS.loading = true;
  $('btnCam').classList.remove('pulse');
  HANDS.video = $('camVideo');
  HANDS.canvas = $('camCanvas');
  HANDS.ctx = HANDS.canvas.getContext('2d');
  camStat('正在请求摄像头权限…');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
      audio: false
    });
    HANDS.stream = stream;
    HANDS.video.srcObject = stream;
    await HANDS.video.play().catch(() => {});
    HANDS.running = true;
    S.handOn = true;
    camPanel(true);
    $('btnCam').classList.add('on');
    camStat('摄像头已开 · 正在加载手势模型（首次约 10–30 秒）');
    toast('摄像头已开 · 正在加载手势模型…');

    if (!HANDS.model) {
      const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
      const fs = await FilesetResolver.forVisionTasks(WASM_BASE);
      const opts = (delegate) => ({
        baseOptions: { modelAssetPath: MODEL_URL, delegate },
        runningMode: 'VIDEO', numHands: 2,
        minHandDetectionConfidence: 0.4, minHandPresenceConfidence: 0.4, minTrackingConfidence: 0.35
      });
      try {
        HANDS.model = await HandLandmarker.createFromOptions(fs, opts('GPU'));
      } catch (e) {
        HANDS.model = await HandLandmarker.createFromOptions(fs, opts('CPU'));
      }
    }
    HANDS.ready = true;
    S.handReady = true;
    camStat('模型就绪 · 正在等待画面…');
    toast('手势模型就绪，把手抬到镜头前');
    setTimeout(() => {
      if (HANDS.running && HANDS.video && HANDS.video.readyState < 2) {
        camStat('模型就绪，但摄像头画面没出数据（可能被别的程序占用）', true);
      }
    }, 2600);
    return true;
  } catch (err) {
    HANDS.loading = false;
    console.warn('[hands]', err);
    camPanel(false);
    $('btnCam').classList.remove('on');
    S.handOn = false;
    const msg = (err && err.name === 'NotAllowedError')
      ? '摄像头权限被拒绝，可以在浏览器地址栏重新允许'
      : (HANDS.stream ? '手势模型没加载出来，检查网络后重试' : '没能打开摄像头，先用鼠标/触摸玩吧');
    toast(msg);
    camStat(msg, true);
    if (HANDS.stream) { HANDS.stream.getTracks().forEach(t => t.stop()); HANDS.stream = null; HANDS.running = false; }
    return false;
  } finally {
    HANDS.loading = false;
  }
}

function disableHands() {
  if (HANDS.stream) HANDS.stream.getTracks().forEach(t => t.stop());
  HANDS.stream = null;
  HANDS.running = false;
  HANDS.ready = false;
  S.handOn = false;
  S.handReady = false;
  if (HANDS.video) HANDS.video.srcObject = null;
  camPanel(false);
  $('btnCam').classList.remove('on');
  HANDS.hands = [];
  HANDS.label = 'none';
  S.label = 'none';
  CTRL.reset();
}

function analyze(lm, aspect, world) {
  const P = i => lm[i];
  const aw = aspect || 1.333;
  const d = (a, b) => Math.hypot((a.x - b.x) * aw, a.y - b.y);
  const wrist = P(0);
  const palm = Math.max(0.0001, d(P(5), P(17)));
  const sc = palm;

  // 指节夹角（2D，旋转不变）：伸直 ≈ -1，蜷起 ≈ +0.3
  const cosAt = (a, b, c) => {
    const ax = (a.x - b.x) * aw, ay = a.y - b.y;
    const cx = (c.x - b.x) * aw, cy = c.y - b.y;
    const l = Math.max(1e-6, Math.hypot(ax, ay) * Math.hypot(cx, cy));
    return (ax * cx + ay * cy) / l;
  };
  // 两条向量夹角（度）
  const angAt = (a, b, c, dd) => {
    const ax = (a.x - b.x) * aw, ay = a.y - b.y;
    const cx = (c.x - dd.x) * aw, cy = c.y - dd.y;
    const l = Math.max(1e-6, Math.hypot(ax, ay) * Math.hypot(cx, cy));
    const co = Math.min(1, Math.max(-1, (ax * cx + ay * cy) / l));
    return Math.acos(co) * 180 / Math.PI;
  };

  // 3D 世界坐标（米）：手怎么转都不影响距离与夹角，五个指头最难判的部分靠它
  const Wm = (world && world.length >= 21) ? world : null;
  const d3 = (i, j) => {
    const a = Wm[i], b = Wm[j];
    return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  };
  const cos3 = (i, j, k) => {
    const ax = Wm[i].x - Wm[j].x, ay = Wm[i].y - Wm[j].y, az = Wm[i].z - Wm[j].z;
    const cx = Wm[k].x - Wm[j].x, cy = Wm[k].y - Wm[j].y, cz = Wm[k].z - Wm[j].z;
    const l = Math.max(1e-6, Math.hypot(ax, ay, az) * Math.hypot(cx, cy, cz));
    return (ax * cx + ay * cy + az * cz) / l;
  };
  const ang3 = (i, j, k, l) => {
    const ax = Wm[i].x - Wm[j].x, ay = Wm[i].y - Wm[j].y, az = Wm[i].z - Wm[j].z;
    const cx = Wm[k].x - Wm[l].x, cy = Wm[k].y - Wm[l].y, cz = Wm[k].z - Wm[l].z;
    const l2 = Math.max(1e-6, Math.hypot(ax, ay, az) * Math.hypot(cx, cy, cz));
    const co = Math.min(1, Math.max(-1, (ax * cx + ay * cy + az * cz) / l2));
    return Math.acos(co) * 180 / Math.PI;
  };

  // 四指伸展：腕距比（主判据）+ 指节夹角（兜底），小指放宽一点
  // 实测握拳 0.6~0.8，张开 1.3+；夹角法能救回「手掌侧对镜头」时塌掉的比值
  const F = [[5, 6, 8, 1.15], [9, 10, 12, 1.15], [13, 14, 16, 1.15], [17, 18, 20, 1.10]];
  const ext = F.map(([m, p, t, thr]) => {
    const r = d(P(t), wrist) / Math.max(0.0001, d(P(p), wrist));
    const straight = cosAt(P(m), P(p), P(t)) < -0.55;
    let ok = r > thr || (straight && r > 1.02);
    if (Wm) {
      const r3 = d3(t, 0) / Math.max(0.0001, d3(p, 0));
      ok = ok || (cos3(m, p, t) < -0.55 && r3 > 1.02);
    }
    return ok;
  });

  const pinchD = d(P(4), P(8)) / sc;
  const thumbAway = d(P(4), P(17)) / sc;
  const thumbStraight = d(P(4), wrist) / Math.max(0.0001, d(P(3), wrist)) > 1.26;

  // —— 拇指「张开」三判据：IP 关节基本伸直 + 与掌轴夹角够大 + 指尖离开掌心 ——
  // 握拳时拇指横压在掌心 → 夹角小、指尖贴掌，两条都不满足
  const thumbIpStraight2 = cosAt(P(2), P(3), P(4)) < -0.30;
  const thumbAng2 = angAt(P(2), P(4), P(0), P(9));               // 拇指走向 vs 腕→中指根
  const thumbFar2 = d(P(4), P(9)) / sc > 0.70 || d(P(4), P(5)) / sc > 0.55;
  let thumbAng = thumbAng2;
  let thumbOpen = thumbIpStraight2 && thumbAng2 > 30 && thumbFar2;
  if (Wm) {
    const a3 = ang3(2, 4, 0, 9);
    const far3 = d3(4, 9) / Math.max(0.0001, d3(9, 0)) > 0.60;
    const straight3 = cos3(2, 3, 4) < -0.25;
    thumbAng = Math.max(a3, thumbAng2);
    thumbOpen = thumbOpen || (a3 > 26 && far3 && straight3);
  }
  // 「五指张开」兜底：四指全开 + 拇指明显远离掌心 + 拇指尖比指根更靠外
  const thumbSpread = thumbOpen || (thumbStraight && thumbAng > 22 && d(P(4), P(9)) / sc > 0.9);

  // 捏合：指尖贴合 + 拇指没有缩进掌心 + 食指指尖离开手腕（排除握拳）
  const pinching = pinchD < 0.68 && d(P(4), wrist) / sc > 0.9 && d(P(8), wrist) / sc > 1.05;
  const thumbUp = thumbSpread && !pinching;
  const cnt = ext.filter(Boolean).length;
  let label = 'none';
  if (pinching && ext[1] && ext[2] && ext[3]) label = 'ok';
  else if (pinching) label = 'pinch';
  // 数字手势：1 食指 / 2 比耶 / 3 三指 / 4 四指 / 5 五指张开 / 6 拇指+小指
  else if (thumbUp && ext[3] && !ext[0] && !ext[1] && !ext[2]) label = 'six';
  else if (cnt === 1 && ext[0]) label = 'point';
  else if (cnt === 2) label = 'two';
  else if (cnt === 3) label = 'three';
  else if (cnt === 4 && thumbUp) label = 'five';
  else if (cnt === 4) label = 'four';
  else if (cnt === 0 && !thumbUp) label = 'fist';
  const center = P(9);
  let conf = 0.62;
  if (label === 'fist') conf = 0.55 + 0.45 * (1 - cnt / 4);
  else if (label === 'none') conf = 0.35;
  else if (label === 'pinch') conf = 0.78;
  else if (label === 'ok') conf = 0.86;
  else if (label !== 'ok' && label !== 'pinch') conf = 0.8;
  return {
    label, cnt, ext, thumbUp, thumbStraight, thumbOpen, thumbSpread, thumbAng,
    pinching, thumbAway, pinchD, palm, cx: center.x, cy: center.y, tip: P(8), conf,
    world: !!Wm
  };
}

function tickHands(now) {
  if (!HANDS.ready || !HANDS.running || !HANDS.model) return;
  const v = HANDS.video;
  if (!v || v.readyState < 2) return;
  if (now - HANDS.last < 55) return;
  HANDS.last = now;
  let res = null;
  try { res = HANDS.model.detectForVideo(v, now); HANDS.err = null; }
  catch (e) { HANDS.err = (e && e.message) || 'detect error'; camStat('识别出错：' + HANDS.err, true); return; }
  HANDS.hands = (res && res.landmarks) ? res.landmarks : [];
  HANDS.aspect = (v.videoWidth && v.videoHeight) ? v.videoWidth / v.videoHeight : 1.333;

  if (!HANDS.hands.length) {
    HANDS.info = null;
    const out = CTRL.lost(now);
    if (HANDS.label !== out.label) HANDS.labelSince = out.since || now;
    HANDS.label = out.label;
    S.label = out.label;
    S.conf = 0;
    S.rotVel = 0;
    camStat('模型就绪 · 未检测到手（把手抬进画面，离镜头 40–80cm）');
    updateHud();
    drawSkeleton();
    return;
  }

  const info = analyze(HANDS.hands[0], HANDS.aspect, res.worldLandmarks && res.worldLandmarks[0]);
  HANDS.info = info;

  // One Euro + 状态机：原始 label 先过迟滞/保持/置信度，坐标再走自适应滤波
  const out = CTRL.update({
    label: info.label, conf: info.conf,
    cx: info.cx, cy: info.cy, pinchD: info.pinchD, palm: info.palm,
    t: now
  });
  if (HANDS.label !== out.label) HANDS.labelSince = out.since || now;
  HANDS.label = out.label;
  info.cx = out.cx;
  info.cy = out.cy;
  info.pinchD = out.pinchD;
  info.palm = out.palm;
  S.label = out.label;
  S.conf = out.conf;
  camStat('检测到 ' + HANDS.hands.length + ' 只手 · 指 ' + info.ext.map(x => x ? '1' : '0').join('') +
    ' · 拇指 ' + Math.round(info.thumbAng) + '°' + (info.thumbUp ? '开' : '收') +
    ' · ' + out.label + ' · ' + out.state + (HANDS.hands.length > 1 ? '（双手缩放）' : ''));

  applyHands(info);
  updateHud();
  drawSkeleton();
}

const FINGER_SHAPE = {
  point: 'knot', two: 'lantern', three: 'plum', four: 'jade', five: 'taiji', six: 'calligraphy'
};

function handShapeTickCore(label, now, holdMs) {
  const sh = FINGER_SHAPE[label];
  if (!sh) return false;
  // 画笔模式下手指优先落笔，只有五指张开才允许换形态
  if (INK.on && label !== 'five') return false;
  if (shapeNow === sh && S.spreadT > 0.25) return false;
  if (now - (HANDS.labelSince || now) < (holdMs || 750)) return false;
  if (now - (S.lastShapeAt || 0) < 1500) return false;
  S.lastShapeAt = now;
  S.spreadT = 1; S.galleryT = 0;
  setShape(sh);
  return true;
}

/* V2 手势状态机：IDLE → CANDIDATE（保持计时）→ ACTIVE（发命令）→ COOLDOWN（防重复触发）
   优先级仲裁：双手缩放 > 照片抓取 > 3D 绘制 > 场景旋转 > 形态切换
   形态切换是最低优先级，抢不过上面任何一条，避免“想画画结果树开了花”。 */
const FSM = { state: 'IDLE', cmd: '待手势', since: 0, count: 0 };
function fsmSet(state, cmd) {
  if (FSM.state === state && FSM.cmd === cmd) return;
  FSM.state = state; FSM.cmd = cmd; FSM.since = performance.now();
  if (state === 'ACTIVE' && cmd.startsWith('形态')) FSM.count++;
  const st = document.getElementById('fsmState'), cm = document.getElementById('fsmCmd');
  if (st) { st.textContent = state; st.classList.toggle('hot', state === 'ACTIVE'); }
  if (cm) cm.textContent = cmd;
}

function handShapeTick(label, now, holdMs) {
  const sh = FINGER_SHAPE[label];
  if (!sh) { fsmSet('IDLE', '待手势'); return false; }
  if (INK.on && label !== 'five') { fsmSet('ACTIVE', '画笔占用 · 形态锁定'); return false; }
  if (HANDS.hands.length >= 2) { fsmSet('ACTIVE', '双手缩放优先'); return false; }
  if (PHOTOGRAB.sp) { fsmSet('ACTIVE', '照片抓取优先'); return false; }
  if (shapeNow === sh && S.spreadT > 0.25) { fsmSet('ACTIVE', '已是 ' + (SHAPE_LABEL[sh] || sh)); return false; }
  if (now - (S.lastShapeAt || 0) < 1500) { fsmSet('COOLDOWN', '冷却中 ' + (1.5 - (now - S.lastShapeAt) / 1000).toFixed(1) + 's'); return false; }
  const need = holdMs || 750;
  const held = now - (HANDS.labelSince || now);
  if (held < need) { fsmSet('CANDIDATE', label + ' · 保持 ' + ((need - held) / 1000).toFixed(2) + 's'); return false; }
  const ok = handShapeTickCore(label, now, need);
  if (ok) fsmSet('ACTIVE', '形态 → ' + (SHAPE_LABEL[sh] || sh));
  return ok;
}

function applyHands(info) {
  const label = HANDS.label;
  const now = performance.now();

  // 双手：距离决定镜头远近
  if (HANDS.hands.length >= 2) {
    const b = analyze(HANDS.hands[1], HANDS.aspect);
    const dd = Math.hypot((info.cx - b.cx) * HANDS.aspect, info.cy - b.cy);
    S.distT = clamp(BASE_D + (dd - 0.34) * 82, DIST_MIN, DIST_MAX);
    S.spreadT = Math.max(S.spreadT, clamp((dd - 0.16) * 3.4, 0, 1));
  }

  switch (label) {
    case 'fist':
      if (!INK.on) { S.spreadT = 0; S.galleryT = 0; }   // 画笔模式下握拳=抬笔，不收回树
      S.rotVel = damp(S.rotVel, 0, 4, 0.016);
      break;
    case 'two':
    case 'three':
    case 'four':
    case 'six':
      handShapeTick(label, now, 750);
      break;
    case 'five':
    case 'open':
      S.spreadT = 1; S.galleryT = 0;
      S.rotVel = Math.abs(info.cx - 0.5) < 0.07 ? 0 : (info.cx - 0.5) * -3.4;
      handShapeTick('five', now, 750);
      break;
    case 'point': {
      if (INK.on) break;              // 画笔模式下由主循环落笔
      if (now - HANDS.lastPoint > 900) {
        HANDS.lastPoint = now;
        const tip = info.tip;
        burstAtHand(tip.x, tip.y, 6);
      }
      handShapeTick('point', now, 1150);   // 食指多举一会儿 → 爱心
      break;
    }
    case 'pinch': {
      if (PHOTOGRAB.sp) break;         // 正在抓照片时不缩放镜头
      // pinchD 已由 One Euro 滤波（原来这里还有一层 0.78 指数平滑，双层会让缩放明显滞后）
      S.distT = clamp(BASE_D + (info.pinchD - 0.42) * 75, DIST_MIN, DIST_MAX);
      break;
    }
    case 'ok': {
      if (INK.on) {                       // 画笔模式：OK = 收工，保留作品
        if (now - HANDS.lastWish > 1200) { HANDS.lastWish = now; setBrush(false); }
        break;
      }
      if (now - HANDS.lastWish > 3200) {
        HANDS.lastWish = now;
        makeWish();
      }
      break;
    }
    default: {
      if (HANDS.hands.length < 2) S.rotVel = damp(S.rotVel, 0, 2.5, 0.016);
    }
  }
}

const gestureName = {
  none: '等待手势',
  fist: '✊ 握拳 · 聚成宝树',
  point: '☝ 1 指 · 烟花 / 同心结',
  two: '✌ 2 指 · 红金宫灯',
  three: '🖖 3 指 · 傲雪寒梅',
  four: '4 指 · 祥云玉璧',
  five: '🖐 5 指 · 太极星璇',
  six: '🤘 6 指 · 平安喜乐',
  ok: '👌 OK · 许愿 / 收工',
  pinch: '🤏 捏合 · 缩放 / 抓照片'
};
function updateHud() {
  const g = HANDS.label;
  $('gestName').textContent = HANDS.hands.length > 1 ? '🙌 双手 · 缩放' : (gestureName[g] || '等待手势');
  $('gestConf').textContent = S.conf > 0 ? Math.round(S.conf * 100) + '%' : '—';
  $('gestBar').style.width = (S.conf * 100).toFixed(0) + '%';
  document.querySelectorAll('.gchip').forEach(c => {
    const k = c.dataset.g;
    const on = (k === 'both' && HANDS.hands.length > 1) ||
      (k !== 'both' && k !== 'move' && k === g);
    c.classList.toggle('on', on);
  });
}

function drawSkeleton() {
  const c = HANDS.canvas, ctx = HANDS.ctx;
  if (!c || !ctx) return;
  const w = c.clientWidth, h = c.clientHeight;
  if (!w || !h) return;
  const dpr = 2;
  if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  if (!HANDS.hands.length) return;
  ctx.save();
  ctx.translate(w, 0); ctx.scale(-1, 1);
  for (const lm of HANDS.hands) {
    ctx.strokeStyle = 'rgba(255,212,138,.5)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (const [a, b] of CONN) {
      ctx.moveTo(lm[a].x * w, lm[a].y * h);
      ctx.lineTo(lm[b].x * w, lm[b].y * h);
    }
    ctx.stroke();
    for (let i = 0; i < 21; i++) {
      const tip = (i === 4 || i === 8 || i === 12 || i === 16 || i === 20);
      ctx.fillStyle = tip ? 'rgba(255,238,196,.95)' : 'rgba(159,232,255,.55)';
      ctx.beginPath();
      ctx.arc(lm[i].x * w, lm[i].y * h, tip ? 2.3 : 1.3, 0, 6.2832);
      ctx.fill();
    }
  }
  ctx.restore();
}

/* ============================================================
   10. 合成音效（Web Audio，不依赖任何音频文件）
   ============================================================ */
const AUDIO = {
  ctx: null, master: null, on: false, noiseBuf: null,
  nextNote: 0, idx: 0, timer: null
};

const NOTES = {
  C3: 130.81, G3: 196.0, A3: 220.0,
  C4: 261.63, D4: 293.66, E4: 329.63, G4: 392.0, A4: 440.0,
  C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880.0, C6: 1046.5
};
// 五声音阶（宫商角徵羽）·《茉莉花》变奏与岁末祈福旋律
const MELODY = [
  ['E4', 1.5], ['E4', 0.5], ['G4', 1], ['A4', 1], ['C5', 1], ['C5', 1], ['A4', 1], ['G4', 1],
  ['G4', 1.5], ['A4', 0.5], ['G4', 2], ['E4', 2], ['D4', 2],
  ['E4', 1], ['G4', 1], ['A4', 1], ['G4', 1], ['E4', 1], ['D4', 1], ['C4', 2],
  ['D4', 1], ['E4', 1], ['G4', 1.5], ['E4', 0.5], ['D4', 2], ['C4', 2],
  ['E4', 1], ['G4', 1], ['A4', 1.5], ['C5', 0.5], ['D5', 1.5], ['C5', 0.5], ['A4', 2],
  ['G4', 1], ['A4', 1], ['C5', 1], ['A4', 1], ['G4', 1], ['E4', 1], ['D4', 2],
  ['E4', 1], ['D4', 1], ['C4', 1], ['D4', 1], ['E4', 1.5], ['G4', 0.5], ['A4', 2],
  ['G4', 1.5], ['E4', 0.5], ['D4', 1], ['E4', 1], ['C4', 4]
];

function audioInit() {
  if (AUDIO.ctx) return;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const ctx = new Ctx();
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  AUDIO.ctx = ctx;
  AUDIO.master = master;
  // 噪声源（烟花用）
  const len = Math.floor(ctx.sampleRate * 1.4);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.8;
  AUDIO.noiseBuf = buf;
}

function bell(freq, at, dur, gain, type) {
  const ctx = AUDIO.ctx;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  // 古筝拨弦 + 编钟清越余韵
  g.gain.linearRampToValueAtTime(gain, at + (type === 'soft' ? 0.018 : 0.009));
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  g.connect(AUDIO.master);
  const partials = type === 'soft'
    ? [[1, 1], [2.0, 0.34], [3.01, 0.12]]
    : [[1, 1], [2.005, 0.42], [2.996, 0.24], [4.02, 0.11], [5.42, 0.05]];
  partials.forEach(([m, a]) => {
    const o = ctx.createOscillator();
    o.type = m <= 2.01 ? 'sine' : 'triangle';
    o.frequency.value = freq * m * (1 + rand(-0.003, 0.003));
    const og = ctx.createGain();
    og.gain.value = a;
    o.connect(og); og.connect(g);
    o.start(at); o.stop(at + dur + 0.08);
  });
}

function playMelody() {
  if (!AUDIO.ctx || !AUDIO.on) return;
  const ctx = AUDIO.ctx;
  const t = ctx.currentTime;
  if (AUDIO.nextNote < t) AUDIO.nextNote = t + 0.1;
  const beat = 0.42;
  while (AUDIO.nextNote < t + 0.8) {
    const [name, len] = MELODY[AUDIO.idx % MELODY.length];
    bell(NOTES[name], AUDIO.nextNote, Math.max(0.75, len * beat * 1.9), 0.46, 'bell');
    // 五度宫徵低音编钟轻叩
    if (AUDIO.idx % 8 === 0) {
      bell(NOTES.C3, AUDIO.nextNote, 2.2, 0.12, 'soft');
      bell(NOTES.G3, AUDIO.nextNote + 0.04, 1.9, 0.06, 'soft');
    } else if (AUDIO.idx % 8 === 4) {
      bell(NOTES.A3, AUDIO.nextNote, 1.6, 0.07, 'soft');
    }
    AUDIO.nextNote += len * beat;
    AUDIO.idx++;
  }
}

function musicToggle(on) {
  audioInit();
  if (AUDIO.ctx.state === 'suspended') AUDIO.ctx.resume();
  AUDIO.on = on;
  const t = AUDIO.ctx.currentTime;
  AUDIO.master.gain.cancelScheduledValues(t);
  AUDIO.master.gain.linearRampToValueAtTime(on ? 0.32 : 0, t + 0.6);
  $('btnMusic').classList.toggle('on', on);
  if (on) {
    AUDIO.nextNote = t + 0.12;
    if (!AUDIO.timer) AUDIO.timer = setInterval(playMelody, 120);
    playMelody();
  }
}

function sfxBoom(power = 1) {
  if (!AUDIO.on || !AUDIO.ctx) return;
  const ctx = AUDIO.ctx;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = AUDIO.noiseBuf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'lowpass';
  bp.frequency.setValueAtTime(900 * power, t);
  bp.frequency.exponentialRampToValueAtTime(120, t + 0.7);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.5 * power, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
  src.connect(bp); bp.connect(g); g.connect(AUDIO.master);
  src.start(t);
  const o = ctx.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(70, t);
  o.frequency.exponentialRampToValueAtTime(34, t + 0.4);
  const og = ctx.createGain();
  og.gain.setValueAtTime(0.35, t);
  og.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
  o.connect(og); og.connect(AUDIO.master);
  o.start(t); o.stop(t + 0.55);
}

function sfxChime() {
  if (!AUDIO.on || !AUDIO.ctx) return;
  const t = AUDIO.ctx.currentTime;
  bell(NOTES.E5, t, 0.95, 0.15, 'soft');
  bell(NOTES.A5, t + 0.08, 1.05, 0.12, 'soft');
  bell(NOTES.C6, t + 0.16, 1.25, 0.10, 'soft');
}

/* ============================================================
   11. 便携函数
   ============================================================ */
let toastTimer = 0;
function toast(msg, ms = 2400) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

const raycaster = new THREE.Raycaster();
const _v = new THREE.Vector3();
function screenToWorld(ndcX, ndcY, planeZ = 0) {
  _v.set(ndcX, ndcY, 0.5).unproject(camera);
  const dir = _v.sub(camera.position).normalize();
  const t = (planeZ - camera.position.z) / dir.z;
  return camera.position.clone().add(dir.multiplyScalar(t));
}

function burstAtScreen(cx, cy, power = 4.2, count = 210) {
  const ndcX = (cx / innerWidth) * 2 - 1;
  const ndcY = -(cy / innerHeight) * 2 + 1;
  const p = screenToWorld(ndcX, ndcY);
  fireworks.burst(p.x, clamp(p.y, 1.2, 14), 1.2, theme().fw, count, power, 1);
  sfxBoom(clamp(power / 4.4, 0.5, 1.2));
}
function burstAtHand(nx, ny, power = 4.2) {
  const ndcX = (1 - nx) * 2 - 1;
  const ndcY = 1 - ny * 2;
  const p = screenToWorld(ndcX, ndcY);
  fireworks.burst(clamp(p.x, -14, 14), clamp(p.y, 1.5, 14), 1.2, theme().fw, 200, power, 1);
  sfxBoom(0.9);
}

const WISHES = [
  '愿今年所有的期盼，皆有回响，岁岁长安。',
  '飞檐灯暖，瑞雪落梅。祝你平安喜乐。',
  '愿你抬头见灯火，低头有清欢，万事顺遂。',
  '千灯随手起，星尘化吉言，岁暮尽安然。',
  '想见的人，会在下一场落梅雪里如期而至。',
  '愿你眼中藏山海，心间长明灯，温暖常伴。',
  '把心愿挂在宫灯下，这棵宝树会替你守护。'
];
let toastIdx = -1;
function makeWish() {
  for (let k = 0; k < 3; k++) {
    setTimeout(() => {
      fireworks.burst(rand(-5, 5), rand(9, 14), rand(-2, 3), theme().fw, 180, 4.2, 1);
    }, k * 170);
  }
  sfxChime(); sfxBoom(1);
  let i = Math.floor(Math.random() * WISHES.length);
  if (i === toastIdx) i = (i + 1) % WISHES.length;
  toastIdx = i;
  toast(WISHES[i], 3600);
}

/* ============================================================
   11.5 粒子签名：指尖作笔，笔迹是立体粒子
   ============================================================ */
const INK_MAX = (innerWidth < 900 || navigator.maxTouchPoints > 1) ? 56000 : 92000;
const INK = {
  pts: null, col: null, alp: null, siz: null, sed: null,
  n: 0, geo: null, points: null,
  color: 'rainbow', on: false, mdown: false,
  sm: null, sx: 0, sy: 0,
  depth: 0, depthDir: 1, autoDepth: true, guide: null,
  strokes: [], last: null, lastT: 0, strokeLen: 0,
  dirty0: -1, dirty1: -1
};

function buildInk() {
  const pos = new Float32Array(INK_MAX * 3).fill(9999);
  const col = new Float32Array(INK_MAX * 3);
  const alp = new Float32Array(INK_MAX);
  const siz = new Float32Array(INK_MAX);
  const sed = new Float32Array(INK_MAX);
  INK.pts = pos; INK.col = col; INK.alp = alp; INK.siz = siz; INK.sed = sed;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alp, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSize', new THREE.BufferAttribute(siz, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(sed, 1).setUsage(THREE.DynamicDrawUsage));
  geo.setDrawRange(0, 0);

  const mat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, U, { uSpread: tree.uni.uSpread, uScale: tree.uni.uScale }),
    vertexShader: `
      attribute vec3 aColor; attribute float aAlpha; attribute float aSize; attribute float aSeed;
      uniform float uTime, uPixel, uSpread, uScale;
      varying vec3 vC; varying float vA;
      void main(){
        vec3 p = position;
        // 与树同步：散开时只做整体轻微扩散 + 同频漂移，保住笔迹形状
        p *= 1.0 + uSpread * 0.12;
        float amp = 0.03 + uSpread * 0.18;
        p.x += sin(uTime * 0.9 + aSeed * 31.0) * amp;
        p.y += cos(uTime * 0.75 + aSeed * 23.0) * amp * 1.1;
        p.z += sin(uTime * 0.6 + aSeed * 17.0) * amp * 0.9;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aSize * uScale * uPixel * 165.0 / max(0.8, -mv.z), 1.0, 13.0);
        vC = aColor;
        vA = aAlpha * (0.78 + 0.22 * sin(uTime * 1.1 + aSeed * 47.0));
      }`,
    fragmentShader: `
      varying vec3 vC; varying float vA;
      void main(){
        vec2 q = gl_PointCoord - 0.5;
        float d2 = dot(q, q) * 4.0;
        if (d2 > 1.0) discard;
        float halo = pow(max(0.0, 1.0 - d2), 2.4);   // 柔和外晕
        float core = pow(max(0.0, 1.0 - d2), 10.0);  // 细小硬核
        float a = (halo * 0.62 + core * 0.5) * vA;
        gl_FragColor = vec4(vC * (0.5 + 0.7 * core), a);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
  });
  INK.geo = geo;
  INK.points = new THREE.Points(geo, mat);
  INK.points.frustumCulled = false;
  INK.points.renderOrder = 4;
  INK.points.name = 'ink';
  tree.group.add(INK.points);
}
buildInk();

/* 当前落笔层的参考环：告诉你在三维空间的哪一层画（跟画面对齐，不跟树转） */
(function buildInkGuide() {
  const pts = [];
  for (let i = 0; i <= 96; i++) {
    const a = i / 96 * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * 9.2, Math.sin(a) * 9.2, 0));
  }
  const g = new THREE.BufferGeometry().setFromPoints(pts);
  const m = new THREE.LineBasicMaterial({ color: 0xffe6bf, transparent: true, opacity: 0, depthWrite: false });
  const line = new THREE.Line(g, m);
  line.position.set(0, 4.9, 0);
  line.renderOrder = 3;
  line.name = 'inkguide';
  scene.add(line);
  INK.guide = line;
})();

const _inkCol = new THREE.Color();
function inkColor(hue) {
  if (INK.color === 'rainbow') return _inkCol.setHSL((0.01 + hue * 0.009) % 1, 0.92, 0.6);
  return _inkCol.set(INK.color);
}

function flushRange(attr, start, count) {
  if (!attr || count <= 0) return;
  if (attr.addUpdateRange) attr.addUpdateRange(start, count);
  else { attr.updateRange.offset = start; attr.updateRange.count = count; }
  attr.needsUpdate = true;
}

function inkStamp(x, y, z, hue) {
  if (INK.n >= INK_MAX - 3) return;
  // 一点变一簇：主点 + 随机方向的稀疏伴点，笔迹因此有体积而不是一张纸
  const cluster = Math.random() < 0.5 ? 3 : 2;
  const c0 = inkColor(hue);
  for (let k = 0; k < cluster; k++) {
    if (INK.n >= INK_MAX) return;
    const i = INK.n++;
    const th = Math.random() * Math.PI * 2, ph = Math.acos(rand(-1, 1)), r = rand(0.06, k ? 0.26 : 0.13);
    INK.pts[i * 3] = x + Math.sin(ph) * Math.cos(th) * r;
    INK.pts[i * 3 + 1] = y + Math.cos(ph) * r;
    INK.pts[i * 3 + 2] = z + Math.sin(ph) * Math.sin(th) * r * 1.4;
    const b = rand(0.86, 1.18);
    INK.col[i * 3] = c0.r * b; INK.col[i * 3 + 1] = c0.g * b; INK.col[i * 3 + 2] = c0.b * b;
    INK.alp[i] = (k ? rand(0.14, 0.3) : rand(0.26, 0.62));
    INK.siz[i] = k ? rand(0.05, 0.12)
      : (Math.random() < 0.16 ? rand(0.24, 0.36) : rand(0.085, 0.2));
    INK.sed[i] = Math.random();
    if (INK.dirty0 < 0) INK.dirty0 = i;
    INK.dirty1 = i + 1;
  }
}

function flushInk() {
  INK.geo.setDrawRange(0, INK.n);
  if (INK.dirty0 < 0) return;
  const a = INK.dirty0, len = INK.dirty1 - a;
  flushRange(INK.geo.attributes.position, a * 3, len * 3);
  flushRange(INK.geo.attributes.aColor, a * 3, len * 3);
  flushRange(INK.geo.attributes.aAlpha, a, len);
  flushRange(INK.geo.attributes.aSize, a, len);
  flushRange(INK.geo.attributes.aSeed, a, len);
  INK.dirty0 = -1; INK.dirty1 = -1;
}

const _inkW = new THREE.Vector3();
function inkScreenPoint(nx, ny, palm) {
  // 落笔平面跟"当前视角"对齐（世界 z 分层），所以转了多少度都能在眼前这一层继续画
  const depth = clamp(INK.depth + (palm - 0.3) * 5.0, -7.5, 7.5);
  const world = screenToWorld(nx * 2 - 1, 1 - ny * 2, depth);
  const local = tree.group.worldToLocal(world.clone());
  return { x: local.x, y: local.y, z: local.z };
}

function inkBegin(nx, ny, palm) {
  const p = inkScreenPoint(nx, ny, palm);
  INK.strokes.push(INK.n);
  INK.strokeLen = 0;
  INK.last = { x: p.x, y: p.y, z: p.z };
  inkStamp(p.x, p.y, p.z, 0);
  flushInk();
}

function inkMove(nx, ny, palm) {
  const p = inkScreenPoint(nx, ny, palm);
  if (!INK.last) { inkBegin(nx, ny, palm); return; }
  const dx = p.x - INK.last.x, dy = p.y - INK.last.y, dz = p.z - (INK.last.z ?? p.z);
  const steps = clamp(Math.ceil(Math.hypot(dx, dy) / 0.032), 1, 60);
  for (let k = 1; k <= steps; k++) {
    const t = k / steps;
    inkStamp(INK.last.x + dx * t, INK.last.y + dy * t, (INK.last.z ?? p.z) + dz * t, INK.strokeLen + k);
  }
  INK.strokeLen += steps;
  INK.last.x = p.x; INK.last.y = p.y; INK.last.z = p.z;
  flushInk();
}

function inkEnd() {
  INK.last = null;
  // 抬笔后自动换一层：继续画就自然叠成多层立体结构
  if (INK.autoDepth) {
    INK.depth += 0.85 * INK.depthDir;
    if (Math.abs(INK.depth) > 4.2) INK.depthDir *= -1;
    syncDepthUI();
  }
}

function setDepth(v, manual) {
  INK.depth = clamp(v, -6.5, 6.5);
  INK.depthDir = INK.depth >= 0 ? 1 : -1;
  if (manual) INK.autoDepth = false;
  syncDepthUI();
}

function syncDepthUI() {
  const el = document.getElementById('depthVal');
  if (el) el.textContent = (INK.depth >= 0 ? '+' : '') + INK.depth.toFixed(1);
  const bar = document.getElementById('brushBar');
  if (bar) bar.classList.toggle('manual', !INK.autoDepth);
}

function inkUndo() {
  if (!INK.strokes.length) { toast('还没有笔画可以撤销', 1400); return; }
  const start = INK.strokes.pop();
  INK.n = start;
  INK.last = null;
  INK.geo.setDrawRange(0, INK.n);
  toast('已撤回一笔', 1300);
}

function inkClear() {
  INK.n = 0; INK.strokes.length = 0; INK.last = null; INK.sm = null;
  INK.geo.setDrawRange(0, 0);
  toast('签名已清空', 1400);
}

function cycleInkColor() {
  const btns = Array.from(document.querySelectorAll('.bcolor'));
  if (!btns.length) return;
  const cur = btns.findIndex(b => b.classList.contains('on'));
  btns[(cur + 1) % btns.length].click();
}

function setBrush(on) {
  INK.on = on;
  $('brushBar').classList.toggle('show', on);
  $('btnBrush').classList.toggle('on', on);
  if (on) {
    setTunePanel(false);                    // 画笔与调节面板互斥，避免右侧挤在一起
    if (demoMode) toggleDemo();
    if (!S.spreadLocked) { S.spreadT = 1; S.spread = 1; }
    S.galleryT = 0; S.rot = 0;
    INK.depth = 0; INK.depthDir = 1; INK.autoDepth = true; syncDepthUI();
    toast('画笔已开 · ☝食指落笔，✊握拳抬笔；每笔自动换一层，滚轮/↑↓ 手动换层', 4400);
  } else {
    inkEnd();
    toast('收工 · 作品留在三维里，转动视角去看它的前后层次', 2600);
  }
}

/* 示例签名（?ink=1 或按 I），两笔不同颜色 + 立体粒子 */
function demoInk() {
  const stroke = (pts, color, depth, rot) => {
    INK.color = color;
    INK.depth = depth;
    if (rot !== undefined) { tree.group.rotation.y = rot; tree.group.updateMatrixWorld(true); }
    pts.forEach(([x, y], i) => { if (i) inkMove(x, y, 0.28); else inkBegin(x, y, 0.28); });
    inkEnd();
    if (rot !== undefined) { tree.group.rotation.y = S.rot; tree.group.updateMatrixWorld(true); }
  };
  const wave = [], heart = [], ring = [];
  for (let i = 0; i <= 80; i++) {
    const u = i / 80;
    wave.push([0.28 + u * 0.44, 0.42 + Math.sin(u * Math.PI * 2.4) * 0.05]);
  }
  for (let i = 0; i <= 100; i++) {
    const th = i / 100 * Math.PI * 2;
    const hx = 16 * Math.pow(Math.sin(th), 3);
    const hy = 13 * Math.cos(th) - 5 * Math.cos(2 * th) - 2 * Math.cos(3 * th) - Math.cos(4 * th);
    heart.push([0.50 + hx / 16 * 0.095, 0.60 - hy / 17 * 0.085]);
  }
  // 第三笔在另一维度：先让树转 65°，再落笔，于是这圈和前面两笔是交叉的两个平面
  for (let i = 0; i <= 96; i++) {
    const a = i / 96 * Math.PI * 2;
    ring.push([0.50 + Math.cos(a) * 0.16, 0.30 + Math.sin(a) * 0.16]);
  }
  stroke(wave, '#e63b2e', 1.6);
  stroke(heart, '#2ec49f', -1.2);
  INK.depth = 0.4; S.rot = 1.15; tree.group.rotation.y = 1.15;
  stroke(ring, '#ffd166', 0.4, 1.15);
  S.rot = 0; tree.group.rotation.y = 0;
  INK.depth = 0; INK.autoDepth = true; syncDepthUI();
  INK.color = 'rainbow';
  document.querySelectorAll('.bcolor').forEach(x => x.classList.toggle('on', x.dataset.c === 'rainbow'));
  toast('示例 · 三笔落在三个不同层与角度，转起来看是立体的', 3200);
}

/* ============================================================
   12. 照片
   ============================================================ */
const galleryV = new THREE.Vector3();
const photoTmpV = new THREE.Vector3();
function updatePhotos(t) {
  const gal = softstep(0.16, 0.94, Math.max(S.gallery, S.spread * 0.55));
  const ps = TUNE.photoSize, po = TUNE.photoOpacity;
  for (let i = 0; i < photos.length; i++) {
    const sp = photos[i];
    if (PHOTOGRAB.sp === sp) {
      const sc = sp.userData.size * ps * 1.32;
      sp.scale.set(sc, sc, 1);
      sp.material.opacity = Math.min(1, po + 0.12);
      continue;                              // 被抓着的照片由 tickPhotoGrab 控制位置
    }
    const slot = PHOTO_SLOTS[sp.userData.slot] || PHOTO_SLOTS[0];
    // 球面上的缓慢公转 + 上下呼吸，像一片悬浮的星云
    const spin = t * 0.055 + slot.ph * 0.16;
    const cs = Math.cos(spin), sn = Math.sin(spin);
    const rr = slot.r * (1 + 0.06 * gal) * (1 + Math.sin(t * 0.6 + slot.ph) * 0.03);
    photoTmpV.set(
      (slot.x * cs - slot.z * sn) * rr,
      PHOTO_SPHERE.cy + slot.y * rr * PHOTO_SPHERE.ry + Math.sin(t * 0.85 + slot.ph) * 0.22,
      (slot.x * sn + slot.z * cs) * rr
    );
    sp.position.lerp(photoTmpV, 1 - Math.exp(-2.4 * 0.016));
    const sc = sp.userData.size * ps * (1 + 0.07 * gal);
    sp.scale.set(sc, sc, 1);
    sp.material.opacity = po;
    sp.visible = !sp.userData.hidden;
  }
}

/* 手势抓取照片：捏合靠近任意一张即可抓住拖动，松手飞回原位 */
const PHOTOGRAB = { sp: null, home: new THREE.Vector3(), hitD: 4.2 };
function handTipLocal(info) {
  if (!info || !info.tip) return null;
  const nx = info.tip.x, ny = info.tip.y;
  const w = screenToWorld(nx * 2 - 1, 1 - ny * 2, 0);
  return tree.group.worldToLocal(w.clone());
}
function resetPhotoGrab() {
  if (!PHOTOGRAB.sp) return;
  PHOTOGRAB.sp.position.copy(PHOTOGRAB.home);
  PHOTOGRAB.sp = null;
}
function photoScreenDist(sp, tip) {
  const v = sp.position.clone();
  sp.parent.localToWorld(v);
  v.project(camera);
  const sx = (v.x + 1) * 0.5, sy = 1 - (v.y + 1) * 0.5;
  return Math.hypot(sx - tip.x, sy - tip.y);
}
function tickPhotoGrab(dt) {
  const on = HANDS.running && HANDS.info;
  const pinching = on && (HANDS.label === 'pinch' || HANDS.label === 'ok');
  if (!PHOTOGRAB.sp) {
    if (!pinching) return;
    const tip = HANDS.info.tip;
    let best = null, bestD = 0.13;
    for (const sp of photos) {
      if (sp.userData.hidden) continue;
      const d = photoScreenDist(sp, tip);
      if (d < bestD) { bestD = d; best = sp; }
    }
    if (best) {
      PHOTOGRAB.sp = best;
      PHOTOGRAB.home.copy(best.position);
      toast('抓住一颗照片星球 · 移动手掌带着走，松手归位', 2000);
      sfxChime(0.9);
    }
    return;
  }
  const sp = PHOTOGRAB.sp;
  if (pinching) {
    const p = handTipLocal(HANDS.info);
    if (p) sp.position.lerp(p, 1 - Math.exp(-10 * dt));
  } else {
    sp.position.lerp(PHOTOGRAB.home, 1 - Math.exp(-6.5 * dt));
    if (sp.position.distanceTo(PHOTOGRAB.home) < 0.05) {
      sp.position.copy(PHOTOGRAB.home);
      PHOTOGRAB.sp = null;
    }
  }
}

function handleFiles(files) {
  const room = PHOTO_MAX - photos.length;
  const list = Array.from(files).filter(f => f && f.type && f.type.startsWith('image/')).slice(0, Math.max(0, room));
  if (!list.length) { toast(room <= 0 ? '挂位已满（最多 ' + PHOTO_MAX + ' 张），先在照片面板删掉一张' : '没有读到图片'); return; }
  list.forEach(f => {
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => {
      if (addPhoto(img, url)) {
        toast('照片已挂上树 🎄 共 ' + photos.length + ' 张');
        S.galleryT = 0;
      } else {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => toast('这张图片读不了');
    img.src = url;
  });
}

function openPhoto(sp) {
  const src = typeof sp === 'string' ? sp : (sp && sp.userData ? sp.userData.src : '');
  if (!src) return;
  $('photoBig').src = src;
  $('photoModal').classList.add('show');
}
$('photoModal').addEventListener('click', () => {
  $('photoModal').classList.remove('show');
});

/* ============================================================
   13. 主题 / 净屏 / 分享
   ============================================================ */
function setTheme(k) {
  const next = resolveThemeKey(k, 'cinnabar');
  themeKey = next;
  document.body.dataset.theme = next;
  syncThemeUniforms();
  paintTree();
  if (S.spread > 0.2) paintShape(shapeNow);
  document.querySelectorAll('.swatch').forEach(s => s.classList.toggle('on', s.dataset.theme === next));
  document.querySelectorAll('#sThemes .sChip').forEach(x => x.classList.toggle('on', x.dataset.th === next));
  applyThemeMood(next);
  sfxChime();
}
document.querySelectorAll('.swatch').forEach(s => {
  s.addEventListener('click', () => setTheme(s.dataset.theme));
});

function setClean(on) {
  S.clean = on;
  document.body.classList.toggle('clean', on);
  if (on) toast('净屏观赏中 · 右侧可退出', 2000);
}
function resetView() {
  S.rot = 0; S.rotVel = 0; S.spreadT = 0; S.galleryT = 0; S.distT = BASE_D;
}

function shareLink() {
  const name = ($('toName').innerText || '').trim().slice(0, 40);
  const base = location.href.split('#')[0].split('?')[0];
  const url = base + '?to=' + encodeURIComponent(name);
  const done = () => toast('链接已复制，发给那个人吧 🔗');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(done).catch(() => toast('复制失败，可手动复制地址栏'));
  } else {
    toast('复制失败，可手动复制地址栏');
  }
}

/* ============================================================
   14. 界面绑定
   ============================================================ */
let introGone = false;
function dismissIntro() {
  if (introGone) return;
  introGone = true;
  $('intro').classList.add('hide');
  setTimeout(() => { $('intro').style.display = 'none'; }, 900);
  $('wishCard').classList.add('show');
  $('gestureBar').classList.add('show');
  $('shapeBar').classList.add('show');
}

$('btnStartCam').addEventListener('click', async () => {
  dismissIntro();
  $('btnStartCam').textContent = '正在唤醒摄像头…';
  const ok = await enableHands();
  $('btnStartCam').textContent = ok ? '手势已开启' : '开启失败 · 可重试';
});
$('btnStartMouse').addEventListener('click', () => {
  dismissIntro();
  toast('拖拽旋转 · 滚轮缩放 · 点击放烟花 · 空格切换聚散', 3600);
});

$('btnCam').addEventListener('click', async () => {
  if (HANDS.running) { disableHands(); toast('手势已关闭'); }
  else {
    const ok = await enableHands();
    if (!ok) toast('摄像头没打开，可以用鼠标交互');
  }
});
$('btnPhoto').addEventListener('click', () => {
  setPhotoPanel(true);
  $('photoInput').click();
});
$('photoInput').addEventListener('change', e => {
  handleFiles(e.target.files);
  e.target.value = '';
});
$('btnMusic').addEventListener('click', () => {
  S.muted = !S.muted;
  musicToggle(!S.muted);
  toast(S.muted ? '音乐已关闭' : '五声古韵 · on', 1600);
});
$('btnFull').addEventListener('click', () => {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => toast('全屏被浏览器拦下了'));
  else document.exitFullscreen?.();
});
$('btnClean').addEventListener('click', () => setClean(true));
$('exitClean').addEventListener('click', () => setClean(false));
$('btnShare').addEventListener('click', shareLink);

/* 保存当前画面为 PNG */
let snapRequest = 0;
function saveSnapshot() {
  snapRequest = 1;
  toast('正在生成图片…', 1200);
}
$('btnShot').addEventListener('click', saveSnapshot);

/* 演示模式：环绕运镜 + 形态自动轮播 */
let demoMode = false, demoSwitchAt = 0;
function toggleDemo() {
  demoMode = !demoMode;
  $('btnDemo').classList.toggle('on', demoMode);
  if (demoMode) {
    S.spreadT = 1;
    demoSwitchAt = performance.now() + 8000;
    toast('演示模式 · 镜头环绕 · 每 8 秒换一种形态', 3000);
  } else {
    S.spreadT = 0;
    toast('演示模式已关闭', 1600);
  }
}
$('btnDemo').addEventListener('click', toggleDemo);

/* 画笔：色板 / 撤销 / 清空 / 开关 */
$('btnBrush').addEventListener('click', () => setBrush(!INK.on));
document.querySelectorAll('.bcolor').forEach(b => b.addEventListener('click', () => {
  INK.color = b.dataset.c;
  document.querySelectorAll('.bcolor').forEach(x => x.classList.toggle('on', x === b));
  const label = b.dataset.c === 'rainbow' ? '流彩渐变 · 一笔多色'
    : ('笔色 ' + ({'#e63b2e':'朱砂','#ffd166':'赤金','#2ec49f':'石绿','#6cb8eb':'天青','#c084e8':'紫棠','#f7f2e8':'月白'}[b.dataset.c] || ''));
  toast(label + ' · 下一笔生效', 1800);
}));
$('btnUndo').addEventListener('click', inkUndo);
$('btnClear').addEventListener('click', inkClear);
$('btnShallow').addEventListener('click', () => setDepth(INK.depth - 0.8, true));
$('btnDeep').addEventListener('click', () => setDepth(INK.depth + 0.8, true));

/* ---------- 面板：粒子调节 / 照片管理 ---------- */
function setTunePanel(on) {
  const p = $('tunePanel');
  if (!p) return;
  p.classList.toggle('show', on);
  const b = $('btnTune');
  if (b) b.classList.toggle('on', on);
  if (on) {
    if (INK.on) setBrush(false);
    syncTuneUI();
  }
}
function setPhotoPanel(on) {
  const p = $('photoPanel');
  if (!p) return;
  p.classList.toggle('show', on);
  if (on) renderPhotoPanel();
}

const TUNE_UI = [
  { id: 'rngCount', out: 'vCount', key: 'count', fmt: v => String(Math.round(v)) },
  { id: 'rngSpeed', out: 'vSpeed', key: 'speed', fmt: v => v.toFixed(2) + '×' },
  { id: 'rngBright', out: 'vBright', key: 'bright', fmt: v => v.toFixed(2) },
  { id: 'rngContrast', out: 'vContrast', key: 'contrast', fmt: v => v.toFixed(2) },
  { id: 'rngSize', out: 'vSize', key: 'size', fmt: v => v.toFixed(2) },
  { id: 'rngGlow', out: 'vGlow', key: 'glow', fmt: v => v.toFixed(2) },
  { id: 'rngPhotoSize', out: 'vPhotoSize', key: 'photoSize', fmt: v => v.toFixed(2) },
  { id: 'rngPhotoOpacity', out: 'vPhotoOpacity', key: 'photoOpacity', fmt: v => v.toFixed(2) }
];
function syncTuneUI() {
  TUNE_UI.forEach(it => {
    const el = $(it.id);
    if (!el) return;
    const mn = parseFloat(el.min), mx = parseFloat(el.max);
    TUNE[it.key] = clamp(TUNE[it.key], mn, mx);
    el.value = String(TUNE[it.key]);
    const o = $(it.out);
    if (o) o.textContent = it.fmt(TUNE[it.key]);
  });
  if (bloomPass) bloomPass.strength = glowNow();
}
TUNE_UI.forEach(it => {
  const el = $(it.id);
  if (!el) return;
  el.addEventListener('input', () => {
    const v = parseFloat(el.value);
    TUNE[it.key] = v;
    const o = $(it.out);
    if (o) o.textContent = it.fmt(v);
    if (it.key === 'count') scheduleRebuild();
    else if (it.key === 'glow' && bloomPass) bloomPass.strength = v;
    saveTune();
  });
});

$('btnTune').addEventListener('click', () => setTunePanel(!$('tunePanel').classList.contains('show')));
$('tpClose').addEventListener('click', () => setTunePanel(false));
$('tpReset').addEventListener('click', () => {
  Object.assign(TUNE, TUNE_DEFAULT);
  syncTuneUI();
  rebuildTree(TUNE_DEFAULT.count);
  saveTune();
  toast('粒子参数已恢复默认', 1800);
});
$('ppAdd').addEventListener('click', () => $('photoInput').click());

// 文字编辑
const nameEl = $('toName'), msgEl = $('toMsg');
function saveWords() {
  try {
    localStorage.setItem('oriental-tree-name', nameEl.innerText.trim());
    localStorage.setItem('oriental-tree-msg', msgEl.innerText.trim());
  } catch (e) {}
}
nameEl.addEventListener('input', saveWords);
msgEl.addEventListener('input', saveWords);
nameEl.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); msgEl.focus(); } });
msgEl.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); msgEl.blur(); } });

/* ============================================================
   15. 指针 / 触摸
   ============================================================ */
const pointers = new Map();
let dragging = false, dragMoved = 0, lastX = 0, lastY = 0, pinchPrev = 0;
const mouse = { x: 0, y: 0 };

canvas.addEventListener('pointerdown', e => {
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  if (INK.on && pointers.size === 1) {
    INK.mdown = true; dragging = false;
    inkBegin(e.clientX / innerWidth, e.clientY / innerHeight, 0.28);
    return;
  }
  if (pointers.size === 1) { dragging = true; dragMoved = 0; lastX = e.clientX; lastY = e.clientY; }
  if (pointers.size === 2) {
    const p = [...pointers.values()];
    pinchPrev = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
  }
}, { passive: true });

canvas.addEventListener('pointermove', e => {
  mouse.x = (e.clientX / innerWidth) * 2 - 1;
  mouse.y = (e.clientY / innerHeight) * 2 - 1;
  const prev = pointers.get(e.pointerId);
  if (INK.mdown) {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    inkMove(e.clientX / innerWidth, e.clientY / innerHeight, 0.28);
    return;
  }
  if (!prev) return;
  const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

  if (pointers.size === 1 && dragging) {
    dragMoved += Math.abs(dx) + Math.abs(dy);
    S.rot += dx * 0.0072;
    S.rotVel = 0;
    lastX = e.clientX; lastY = e.clientY;
  } else if (pointers.size === 2) {
    const p = [...pointers.values()];
    const d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
    if (pinchPrev > 0) S.distT = clamp(S.distT + (pinchPrev - d) * 0.055, DIST_MIN, DIST_MAX);
    pinchPrev = d;
    dragMoved += Math.abs(dx) + Math.abs(dy);
  }
}, { passive: true });

canvas.addEventListener('pointerup', e => {
  const wasSingle = pointers.size === 1;
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinchPrev = 0;
  if (INK.mdown) {
    INK.mdown = false;
    inkEnd();
    if (pointers.size === 0) dragging = false;
    return;
  }
  if (wasSingle && dragMoved < 14) {
    const spot = hitPhoto(e.clientX, e.clientY);
    if (spot) openPhoto(spot);
    else burstAtScreen(e.clientX, e.clientY);
  }
  if (pointers.size === 0) dragging = false;
}, { passive: true });
canvas.addEventListener('pointercancel', e => {
  pointers.delete(e.pointerId);
  if (INK.mdown) { INK.mdown = false; inkEnd(); }
  if (pointers.size === 0) dragging = false;
  pinchPrev = 0;
}, { passive: true });

canvas.addEventListener('wheel', e => {
  e.preventDefault();
  if (INK.on) {                       // 画笔模式：滚轮换一层，走到不同维度画
    setDepth(INK.depth - e.deltaY * 0.0035, true);
    return;
  }
  S.distT = clamp(S.distT + e.deltaY * 0.02, DIST_MIN, DIST_MAX);
}, { passive: false });

function hitPhoto(cx, cy) {
  const nx = (cx / innerWidth) * 2 - 1;
  const ny = -(cy / innerHeight) * 2 + 1;
  raycaster.setFromCamera({ x: nx, y: ny }, camera);
  const hits = raycaster.intersectObjects(photos, false);
  return hits.length ? hits[0].object : null;
}

// 拖拽 / 粘贴照片
['dragover', 'drop'].forEach(ev => window.addEventListener(ev, e => {
  e.preventDefault();
  if (ev === 'drop' && e.dataTransfer) handleFiles(e.dataTransfer.files);
}));
document.addEventListener('paste', e => {
  const items = e.clipboardData && e.clipboardData.files;
  if (items && items.length) handleFiles(items);
});

// 键盘
addEventListener('keydown', e => {
  if (e.target && e.target.isContentEditable) return;
  const k = e.key.toLowerCase();
  if (k === ' ') { e.preventDefault(); S.spreadT = S.spreadT > 0.5 ? 0 : 1; S.galleryT = 0; sfxChime(); }
  else if (k === 'f') burstAtScreen(innerWidth * rand(0.3, 0.7), innerHeight * rand(0.15, 0.45), 4.6, 240);
  else if (k === 'c') { if (HANDS.running) disableHands(); else enableHands(); }
  else if (k === 'm') { S.muted = !S.muted; musicToggle(!S.muted); $('btnMusic').classList.toggle('on', !S.muted); }
  else if (k === 'h') setClean(!S.clean);
  else if (k === 'g') { S.galleryT = S.galleryT > 0.5 ? 0 : 1; S.spreadT = S.galleryT ? 0.78 : 0; }
  else if (k === 'r') resetView();
  else if (k >= '1' && k <= '6') { setShape(SHAPE_ORDER[Number(k) - 1]); }
  else if (k === 'd') toggleDemo();
  else if (k === 'e') saveSnapshot();
  else if (k === 'p') setBrush(!INK.on);
  else if (k === 'z') inkUndo();
  else if (k === 'i') demoInk();
  else if (k === 'arrowup') { e.preventDefault(); setDepth(INK.depth - 0.8, true); }
  else if (k === 'arrowdown') { e.preventDefault(); setDepth(INK.depth + 0.8, true); }
  else if (k === 'l') { INK.autoDepth = !INK.autoDepth; syncDepthUI(); toast(INK.autoDepth ? '自动换层：已开' : '自动换层：已锁', 1600); }
});

/* ============================================================
   16. 主循环
   ============================================================ */
const clock = new THREE.Clock();
let frames = 0;

/* 帧率自适应：卡顿时自动降采样 / 关泛光，优先保住流畅 */
let perfAcc = 0, perfN = 0, perfTier = LOW ? 1 : 2, perfCheckAt = 7, perfLowN = 0, perfLastMs = performance.now();
function applyPerfTier(tier) {
  const dpr = Math.min(devicePixelRatio || 1, tier >= 2 ? 1.5 : tier === 1 ? 1.15 : 1);
  renderer.setPixelRatio(dpr);
  composer.setPixelRatio(dpr);
  composer.setSize(innerWidth, innerHeight);
  bloomPass.setSize(innerWidth * 0.62, innerHeight * 0.62);
  bloomPass.enabled = tier > 0;
  bloomPass.strength = tier >= 2 ? TUNE.glow : TUNE.glow * 0.72;
  syncPixel();
  if (tier === 0) toast('已关闭泛光以保证流畅', 2200);
  else if (tier === 1) toast('已降低渲染精度以保证流畅', 2200);
}

function frame() {
  requestAnimationFrame(frame);
  try {
  const nowMs = performance.now();
  const dt = Math.min(0.05, clock.getDelta());
  const t = clock.elapsedTime;
  // 粒子飘动速度独立于真实时间，供滑杆调节
  U.uTime.value += dt * TUNE.speed;
  U.uBright.value = TUNE.bright;
  U.uContrast.value = TUNE.contrast;
  U.uSizeK.value = TUNE.size;

  if (HANDS.running) tickHands(performance.now());

  // 状态阻尼
  S.spread = damp(S.spread, S.spreadT, 3.8, dt);
  S.gallery = damp(S.gallery, S.galleryT, 3.2, dt);
  S.dist = damp(S.dist, S.distT, 3.4, dt);
  S.dawn = damp(S.dawn, INK.on ? 0.4 : 1, 1.5, dt);

  // 旋转（限制在正面视野，松手回中）
  // 旋转（演示模式自动环绕；否则限制在正面视野，松手回中）
  if (demoMode) {
    S.rot = Math.sin(t * 0.32) * 0.95;
  } else {
    S.rot += S.rotVel * dt;                  // 角度持续累积，可转整圈
    if (!HANDS.hands.length || S.label === 'none') S.rotVel = damp(S.rotVel, 0, 3.0, dt);
  }

  tree.group.rotation.y = S.rot;
  tree.uni.uSpread.value = S.spread;
  tree.uni.uDawn.value = S.dawn;
  tree.uni.uScale.value = 1 + S.spread * 0.06;

  const pulse = 1 + Math.sin(t * 2.1) * 0.06;
  const starFade = Math.max(0, 1 - S.spread * 1.06);
  tree.halo.scale.set(2.55 * pulse, 2.55 * pulse, 1);
  tree.halo.material.opacity = (0.12 + 0.05 * Math.sin(t * 1.6)) * S.dawn * starFade;
  tree.starSprite.scale.set(2.35 * pulse, 2.35 * pulse, 1);
  tree.starSprite.material.opacity = (0.36 + 0.08 * Math.sin(t * 1.4)) * S.dawn * starFade;
  tree.core.material.opacity = 0.14 * (1 - S.spread * 0.7) * S.dawn;

  // 相机（竖屏时抬高视点，让宝树自然落于祝福卡下方）
  const portraitShift = innerWidth / innerHeight < 0.78 ? 1.55 : 0;
  camera.position.z = S.dist;
  camera.position.x = damp(camera.position.x, mouse.x * 1.3, 2.2, dt);
  camera.position.y = damp(camera.position.y, 5.2 + portraitShift * 0.5 + S.spread * 1.2 - mouse.y * 0.8, 2.4, dt);
  camera.lookAt(0, 4.7 + portraitShift + S.spread * 0.8, 0);

  tickMorph(dt);

  // 落笔层参考环：跟着当前深度走，画笔关闭后淡出
  if (INK.guide) {
    INK.guide.position.z = INK.depth;
    const target = INK.on ? 0.14 : 0;
    INK.guide.material.opacity += (target - INK.guide.material.opacity) * Math.min(1, dt * 2.2);
    if (INK.on) INK.guide.material.color.copy(inkColor(INK.color === 'rainbow' ? 0 : 1));
  }

  // 指尖作笔：食指移动即落笔，离开手势 0.2s 后自动抬笔
  if (INK.on) {
    const nt = performance.now();
    if (HANDS.running && HANDS.info && HANDS.label === 'point') {
      const tip = HANDS.info.tip;
      const palm = clamp(HANDS.info.palm, 0.06, 0.62);
      const fx = 1 - tip.x;                 // 摄像头是镜像的
      // 指尖低通滤波：压掉关键点抖动，笔迹才顺
      if (!INK.sm) INK.sm = { x: fx, y: tip.y };
      const k = nt - INK.lastT > 90 ? 1 : 0.38;   // 断笔后重新落笔时直接贴合
      INK.sm.x += (fx - INK.sm.x) * k;
      INK.sm.y += (tip.y - INK.sm.y) * k;
      const sx = INK.sm.x, sy = INK.sm.y;
      if (!INK.last) {
        inkBegin(sx, sy, palm); INK.sx = sx; INK.sy = sy; INK.lastT = nt;
      } else if (nt - INK.lastT >= 16) {
        const moved = Math.hypot(sx - INK.sx, sy - INK.sy);
        if (moved > 0.0016) {
          inkMove(sx, sy, palm); INK.lastT = nt;
          INK.sx = sx; INK.sy = sy;
        }
      }
    } else if (INK.last && nt - INK.lastT > 200) {
      inkEnd();
    }
  }

  // 演示模式：每 8 秒轮换形态
  if (demoMode && performance.now() > demoSwitchAt) {
    demoSwitchAt = performance.now() + 8000;
    const idx = (SHAPE_ORDER.indexOf(shapeNow) + 1) % SHAPE_ORDER.length;
    setShape(SHAPE_ORDER[idx], true);
  }

  // 指尖 / 鼠标牵引：靠近指端的粒子被推开
  const tipActive = HANDS.running && HANDS.info &&
    (HANDS.label === 'point' || HANDS.label === 'open' || HANDS.label === 'five' || HANDS.label === 'pinch');
  if (tipActive) {
    const tip = HANDS.info.tip;
    tree.uni.uPointer.value.copy(screenToWorld(tip.x * 2 - 1, (1 - tip.y) * 2 - 1));
    tree.uni.uPointerOn.value = damp(tree.uni.uPointerOn.value, 1, 5, dt);
  } else {
    tree.uni.uPointer.value.copy(screenToWorld(mouse.x, mouse.y));
    tree.uni.uPointerOn.value = damp(tree.uni.uPointerOn.value, 0.6, 4, dt);
  }

  // V2：手掌力场（排斥 / 吸引 / 涡旋 / 脉冲）+ 性能 HUD
  updateField(dt);

  updatePhotos(t);
  tickPhotoGrab(dt);
  fireworks.update(dt);

  // 自动氛围烟花（不发声）
  if (t > S.autoBurstAt && !S.clean) {
    S.autoBurstAt = t + rand(9, 18);
    fireworks.burst(rand(-9, 9), rand(4, 12), rand(-4, 4), theme().fw, 150, 4.2, 1);
  }

  composer.render();

  if (snapRequest) {
    snapRequest = 0;
    try {
      const url = renderer.domElement.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url; a.download = 'oriental-tree-' + Date.now() + '.png';
      a.click();
      toast('已保存到下载文件夹', 2000);
    } catch (e) {
      toast('浏览器不允许导出，可以用系统截图', 2400);
    }
  }

  // 帧率采样 → 自动降级
  perfAcc += Math.min(0.5, Math.max(0, (nowMs - perfLastMs) / 1000));
  perfLastMs = nowMs;
  perfN++;
  if (clock.elapsedTime > perfCheckAt) {
    const fps = perfN / Math.max(0.001, perfAcc);
    if (fps < 42 && perfTier > 0) {
      perfLowN++;
      if (perfLowN >= 2) { perfTier -= 1; applyPerfTier(perfTier); perfLowN = 0; }
    } else perfLowN = 0;
    perfAcc = 0; perfN = 0; perfCheckAt = clock.elapsedTime + 3.5;
  }

  frames++;
  if (frames === 3) {
    $('loadBar').style.width = '100%';
    setTimeout(() => {
      const l = $('loader');
      if (!l) return;
      l.classList.add('hide');
      setTimeout(() => { l.style.display = 'none'; }, 900);
    }, 350);
  }
  } catch (err) {
    if (!document.getElementById('__frameErr')) {
      const box = document.createElement('div');
      box.id = '__frameErr';
      box.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:99;max-width:70vw;padding:10px 12px;background:rgba(20,40,90,.95);color:#ffd;font:12px/1.5 ui-monospace,monospace;border-radius:8px;white-space:pre-wrap';
      box.textContent = 'frame#' + frames + ' ' + (err && err.stack || err);
      document.body.appendChild(box);
    }
  }
}

/* ============================================================
   17. 启动
   ============================================================ */
function demoPhotos() {
  const sets = [
    ['寒梅', ['#2b0a14', '#a83246', '#ffdce5']],
    ['灯会', ['#3b0d0e', '#c93c28', '#ffd88a']],
    ['江山', ['#072624', '#268a7a', '#f0e0a8']]
  ];
  sets.forEach(([label, cs]) => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 512;
    const g = cv.getContext('2d');
    const lg = g.createLinearGradient(0, 0, 512, 512);
    lg.addColorStop(0, cs[0]); lg.addColorStop(0.58, cs[1]); lg.addColorStop(1, cs[2]);
    g.fillStyle = lg; g.fillRect(0, 0, 512, 512);
    for (let k = 0; k < 140; k++) {
      g.fillStyle = 'rgba(255,255,255,' + rand(0.15, 0.8) + ')';
      g.beginPath();
      g.arc(Math.random() * 512, Math.random() * 400, rand(0.6, 2.2), 0, 6.283);
      g.fill();
    }
    g.beginPath();
    g.moveTo(0, 430);
    g.quadraticCurveTo(150, 320, 280, 400);
    g.quadraticCurveTo(400, 470, 512, 350);
    g.lineTo(512, 512); g.lineTo(0, 512); g.closePath();
    g.fillStyle = 'rgba(255,255,255,.14)'; g.fill();
    g.fillStyle = 'rgba(255,255,255,.88)';
    g.font = '600 34px "Noto Serif SC", serif';
    g.fillText(label, 42, 468);
    const img = new Image();
    img.onload = () => addPhoto(img, cv.toDataURL());
    img.src = cv.toDataURL();
  });
}

/* ============================================================
   18. V2 STUDIO · 力场 / 主题氛围 / 预设 / 录制 / HUD
   ============================================================ */
const FIELD = { mode: 0, power: 1, pulse: false, pulseT: -999 };
const FIELD_NAME = ['关', '排斥', '吸引', '涡旋'];
// 演示/截图用：?field=1|2|3&fieldSim=1 时，用一条虚拟手掌轨迹驱动力场（无摄像头也能看效果）
const V2_PARAMS = new URLSearchParams(location.search);
let FIELD_SIM = parseFloat(V2_PARAMS.get('fieldSim') || '0') || 0;
if (V2_PARAMS.get('field')) FIELD.mode = Math.max(0, Math.min(3, parseInt(V2_PARAMS.get('field'), 10) || 0));
const THEME_GAIN = { cinnabar: 1.05, landscape: 1.02, celadon: 1.02, peach: 1.0, guochao: 1.18 };
function glowNow() { return TUNE.glow * (THEME_GAIN[themeKey] || 1); }
function applyThemeMood(k) { if (bloomPass) bloomPass.strength = TUNE.glow * (THEME_GAIN[k] || 1); }

const V2HUD = { frames: 0, last: performance.now(), fps: 0, gpu: '' };

/* ---- WebGPU ping-pong compute：可选后端，物理积分在 GPU 上跑 ---- */
const GPU = {
  mode: 'auto' as 'auto' | 'webgl' | 'webgpu' | 'fbo',
  compute: null as PingPongParticles | null,
  fbo: null as FboParticles | null,
  active: false,
  ready: false,
  error: '',
  readbackHz: 0,
  /** 最近一次实测的回读间隔（ms），插值系数按它推进 */
  readbackIntervalMs: 90,
  lastReadbackAt: 0,
  /** 回读插值开关：?interp=0 可退回逐帧直出，用于真机 A/B */
  interp: true,
  tmp: null as Float32Array | null,
  base: null as Float32Array | null
};

function buildGpuBase(): Float32Array {
  const n = tree.meta.kind.length;
  if (!GPU.base || GPU.base.length !== n * 4) GPU.base = new Float32Array(n * 4);
  const b = GPU.base;
  const T = tree.aTree, A = tree.aShapeA, B = tree.aShapeB, SE = tree.geo.attributes.aSeed.array as Float32Array;
  const m = tree.uni.uMorph.value, sp = tree.uni.uSpread.value;
  for (let i = 0, k = 0, j = 0; i < n; i++, k += 4, j += 3) {
    const ax = A[j] + (B[j] - A[j]) * m;
    const ay = A[j + 1] + (B[j + 1] - A[j + 1]) * m;
    const az = A[j + 2] + (B[j + 2] - A[j + 2]) * m;
    b[k] = T[j] + (ax - T[j]) * sp;
    b[k + 1] = T[j + 1] + (ay - T[j + 1]) * sp;
    b[k + 2] = T[j + 2] + (az - T[j + 2]) * sp;
    b[k + 3] = SE[i];
  }
  return b;
}

function syncGpuHud() {
  const g = $('hudGpu');
  if (!g) return;
  if (GPU.active && GPU.fbo) g.textContent = 'FBO · GPU-resident';
  else if (GPU.active) g.textContent = 'WebGPU · ping-pong';
  else if (GPU.error) g.textContent = 'WebGL2 · ' + GPU.error;
  else g.textContent = renderer.capabilities.isWebGL2 ? 'WebGL2' : 'WebGL1';
}

/** GPU-resident PoC：力场跑在 WebGL2 浮点纹理里，位置不上 CPU，渲染直接采样纹理 */
function initFboCompute() {
  if (GPU.fbo) { GPU.active = true; syncGpuHud(); return; }
  GPU.mode = 'fbo';
  GPU.ready = true;
  if (!renderer.capabilities.isWebGL2) {
    GPU.error = '无 WebGL2'; syncGpuHud(); return;
  }
  if (!FboParticles.supported(renderer)) {
    GPU.error = '不支持浮点渲染目标（EXT_color_buffer_float）'; syncGpuHud(); return;
  }
  try {
    const f = new FboParticles(renderer, tree.meta.kind.length);
    const base = buildGpuBase();
    f.reset(base as Float32Array);
    GPU.fbo = f;
    GPU.active = true;
    GPU.error = '';
    if (tree.uni) {
      tree.uni.uTexW.value = f.texW;
      tree.uni.uTexH.value = f.texH;
      tree.uni.uPosTex.value = f.texture;
    }
    syncGpuHud();
    toast('FBO GPGPU 已启用 · 粒子位置常驻显存，零回读', 2600);
  } catch (e) {
    GPU.error = 'FBO 初始化失败';
    GPU.active = false;
    console.warn('[fbo] init failed', e);
    syncGpuHud();
  }
}

async function initGpuCompute() {
  if (GPU.compute) return;
  // 注意：backendReady 表示「渲染后端可用」，WebGL 路径本身一直可用，
  // 所以下面每个提前返回 / 失败分支都要把它置为 true，否则外部自检会误判卡死。
  if (!('gpu' in navigator) || !navigator.gpu) { GPU.error = '浏览器无 WebGPU'; GPU.ready = true; syncGpuHud(); return; }

  const readbackHz = Number(new URLSearchParams(location.search).get('readbackHz')) || 0;
  GPU.readbackHz = readbackHz;
  GPU.interp = new URLSearchParams(location.search).get('interp') !== '0';

  let stage = 'create';
  try {
    const g = await PingPongParticles.create(tree.meta.kind.length, { readbackHz });
    if (!g) { GPU.error = 'WebGPU 设备不可用'; GPU.ready = true; syncGpuHud(); return; }
    stage = 'base';
    const base = buildGpuBase();
    stage = 'setBase';
    g.setBase(base as Float32Array<ArrayBuffer>);
    stage = 'reset';
    g.reset(base as Float32Array<ArrayBuffer>);
    stage = 'bind';
    GPU.compute = g;
    GPU.ready = true;
    GPU.error = '';
    const decision = resolveBackend(GPU.mode, {
      hasWebGPU: true,
      isMobile: LOW,
      webgl2: renderer.capabilities.isWebGL2
    });
    GPU.active = decision.active;
    syncGpuHud();
    toast('WebGPU 已启用 · 粒子物理走 ping-pong compute', 2600);
  } catch (e: any) {
    GPU.error = 'WebGPU 初始化失败';
    GPU.ready = true; // WebGL 渲染仍在跑，后端可用
    console.warn('[webgpu] init failed at', stage, e);
    syncGpuHud();
  }
}

function setGpuBackend(kind: string) {
  GPU.mode = (kind === 'webgl' || kind === 'webgpu' || kind === 'fbo') ? kind : 'auto';
  if (GPU.mode === 'fbo') { initFboCompute(); return; }
  if (GPU.mode === 'webgl') {
    GPU.active = false;
    GPU.ready = true;
    GPU.error = '';
    syncGpuHud();
    return;
  }
  if (GPU.compute) { GPU.active = true; syncGpuHud(); return; }
  initGpuCompute();
}

function tickHud() {
  V2HUD.frames++;
  const now = performance.now();
  if (now - V2HUD.last > 600) {
    V2HUD.fps = Math.round(V2HUD.frames * 1000 / (now - V2HUD.last));
    V2HUD.frames = 0; V2HUD.last = now;
    const f = hudFps, pc = hudPart, ff = fsmField;
    if (f) f.textContent = V2HUD.fps + ' fps';
    if (pc) pc.textContent = (tree.meta.kind.length / 1000).toFixed(1) + 'k 粒子';
    if (ff) ff.textContent = '力场 ' + FIELD_NAME[FIELD.mode] + ' · 强度 ' + FIELD.power.toFixed(2);
    syncGpuHud();
  }
  V2HUD.gpu = GPU.active && GPU.fbo
    ? 'FBO · GPU-resident'
    : (GPU.active ? 'WebGPU · ping-pong' : (renderer.capabilities.isWebGL2 ? 'WebGL2' : 'WebGL1'));
}

/* 每帧更新力场：手掌位置 → uniform，力场开关做阻尼淡入淡出，CPU 只写 uniform 不回读粒子 */
// 无摄像头时的「鼠标当手」：nx/ny 是归一化视口坐标，grabbing = 按住左键捏合
const POINTER = { on: false, nx: 0, ny: 0, grabbing: false };
function updateField(dt) {
  const u = tree && tree.uni;
  if (!u) return;
  let handOn = (HANDS.running && HANDS.info && HANDS.label && HANDS.label !== 'none') ? 1 : 0;
  if (handOn) {
    const tip = HANDS.info.tip;
    const p = screenToWorld((1 - tip.x) * 2 - 1, (1 - tip.y) * 2 - 1);
    u.uHandPos.value.lerp(p, 0.22);
  }
  if (POINTER.on && !handOn) {
    const p = screenToWorld(POINTER.nx, POINTER.ny);
    u.uHandPos.value.lerp(p, 0.24);
    handOn = 1;
  }
  let effOn = handOn;
  if (FIELD_SIM && FIELD.mode) {
    const t = performance.now() / 1000;
    const p = screenToWorld(Math.sin(t * 0.7) * 0.5, Math.sin(t * 1.05 + 1) * 0.28 + 0.06);
    u.uHandPos.value.lerp(p, 0.3);
    effOn = 1;
  }

  /* FBO 路径：位置常驻 GPU 纹理，零回读 */
  const fbo = GPU.fbo;
  if (fbo && GPU.active) {
    if (FIELD.pulse) { FIELD.pulse = false; u.uPulseOrg.value.copy(u.uHandPos.value); FIELD.pulseT = U.uTime.value; }
    const powered = FIELD.power * (FIELD.mode === 3 ? 1.3 : 1) * (POINTER.on && POINTER.grabbing && !HANDS.running ? 1.45 : 1);
    const baseStart = performance.now();
    const base = buildGpuBase();
    benchRecord('cpu.buildGpuBaseMs', performance.now() - baseStart);
    const uploadStart = performance.now();
    fbo.setBase(base as Float32Array);
    benchRecord('cpu.setBaseCallMs', performance.now() - uploadStart);
    const stepStart = performance.now();
    fbo.step({
      dt,
      time: U.uTime.value,
      hand: [u.uHandPos.value.x, u.uHandPos.value.y, u.uHandPos.value.z],
      handOn: FIELD.mode === 0 ? 0 : effOn,
      mode: FIELD.mode,
      power: powered,
      curl: FIELD.mode === 3 ? 1 : 0.22,
      pulseT: FIELD.pulseT,
      pulseOrg: [u.uPulseOrg.value.x, u.uPulseOrg.value.y, u.uPulseOrg.value.z]
    });
    benchRecord('gpu.fboStepMs', performance.now() - stepStart);
    u.uPosTex.value = fbo.texture;
    u.uTex.value = 1;
    u.uGpu.value = 0;
    u.uHandOn.value = 0;
    u.uPulseT.value = -999;
    tickHud();
    return;
  }

  /* WebGPU 路径：位置积分交给 compute，shader 里的力场块全部失效 */
  const gpu = GPU.compute;
  if (gpu && GPU.active) {
    if (FIELD.pulse) { FIELD.pulse = false; u.uPulseOrg.value.copy(u.uHandPos.value); FIELD.pulseT = U.uTime.value; }
    const powered = FIELD.power * (FIELD.mode === 3 ? 1.3 : 1) * (POINTER.on && POINTER.grabbing && !HANDS.running ? 1.45 : 1);
    const baseStart = performance.now();
    const base = buildGpuBase();
    benchRecord('cpu.buildGpuBaseMs', performance.now() - baseStart);
    const uploadStart = performance.now();
    gpu.setBase(base as Float32Array<ArrayBuffer>);
    benchRecord('cpu.setBaseCallMs', performance.now() - uploadStart);
    gpu.step({
      dt,
      time: U.uTime.value,
      hand: [u.uHandPos.value.x, u.uHandPos.value.y, u.uHandPos.value.z],
      handOn: FIELD.mode === 0 ? 0 : effOn,
      mode: FIELD.mode,
      power: powered,
      curl: FIELD.mode === 3 ? 1 : 0.22,
      pulseT: FIELD.pulseT,
      pulseOrg: [u.uPulseOrg.value.x, u.uPulseOrg.value.y, u.uPulseOrg.value.z]
    });
    const attr = tree.geo.attributes.aPhys;
    const prevAttr = tree.geo.attributes.aPhysPrev;
    const cur = attr.array as Float32Array;
    const prev = prevAttr.array as Float32Array;
    const tmp = (GPU.tmp ??= new Float32Array(cur.length));
    // 回读到临时数组，拿到新样本才滚动：prev ← cur，cur ← 新样本，插值系数归零
    if (gpu.readInto(tmp)) {
      prev.set(cur);
      cur.set(tmp);
      attr.needsUpdate = true;
      prevAttr.needsUpdate = true;
      const nowR = performance.now();
      if (GPU.lastReadbackAt > 0) {
        GPU.readbackIntervalMs = Math.min(400, Math.max(16, nowR - GPU.lastReadbackAt));
      }
      GPU.lastReadbackAt = nowR;
      u.uPhysMix.value = 0;
      benchCount('gpu.interpSnapshots');
    }
    // 两帧快照之间逐帧推进，渲染端平滑过渡（回读 ~11Hz，渲染 ~45fps）
    u.uPhysMix.value = GPU.interp
      ? Math.min(1, u.uPhysMix.value + dt / (GPU.readbackIntervalMs / 1000))
      : 1;
    u.uGpu.value = 1;
    u.uTex.value = 0;
    u.uHandOn.value = 0;
    u.uPulseT.value = -999;
    tickHud();
    return;
  }
  u.uGpu.value = 0;
  u.uTex.value = 0;
  u.uHandOn.value = damp(u.uHandOn.value, FIELD.mode === 0 ? 0 : effOn, 4.5, dt);
  u.uHandMode.value = FIELD.mode === 2 ? 2 : 1;
  u.uHandPow.value = FIELD.power * (FIELD.mode === 3 ? 1.3 : 1) * (POINTER.on && POINTER.grabbing && !HANDS.running ? 1.45 : 1);
  u.uCurl.value = damp(u.uCurl.value, FIELD.mode === 3 ? 1 : (FIELD.mode ? 0.22 : 0), 3, dt);
  if (FIELD.pulse) { FIELD.pulse = false; u.uPulseOrg.value.copy(u.uHandPos.value); FIELD.pulseT = U.uTime.value; }
  u.uPulseT.value = FIELD.pulseT;

  tickHud();
}

/* 工作室面板 */
const studioEl = $('studioPanel');
function setStudio(on) {
  if (!studioEl) return;
  studioEl.classList.toggle('show', on);
  const b = $('btnStudio');
  if (b) b.classList.toggle('on', on);
  if (on) {
    setTunePanel(false); if (INK.on) setBrush(false);
    document.querySelectorAll('#sField .sChip').forEach(x => x.classList.toggle('on', Number(x.dataset.f) === FIELD.mode));
    rngField.value = String(FIELD.power); vField.textContent = FIELD.power.toFixed(2);
  }
}
$('btnStudio').addEventListener('click', () => setStudio(!studioEl.classList.contains('show')));
$('studioClose').addEventListener('click', () => setStudio(false));

document.querySelectorAll('#sThemes .sChip').forEach(b => {
  b.dataset.th = b.dataset.th || '';
  b.addEventListener('click', () => setTheme(b.dataset.th));
});

document.querySelectorAll('#sField .sChip').forEach(b => {
  b.addEventListener('click', () => {
    FIELD.mode = Number(b.dataset.f) || 0;
    document.querySelectorAll('#sField .sChip').forEach(x => x.classList.toggle('on', x === b));
    if (FIELD.mode) toast('力场：' + FIELD_NAME[FIELD.mode] + ' · 手掌靠近树，粒子会跟着你动', 2200);
  });
});
$('rngField').addEventListener('input', e => {
  FIELD.power = Number(e.target.value);
  $('vField').textContent = FIELD.power.toFixed(2);
});
$('btnPulse').addEventListener('click', () => {
  FIELD.pulse = true;
  toast('脉冲冲击波 · 从掌心向外扩散', 1600);
});
$('btnFieldHelp').addEventListener('click', () => {
  toast('力场：排斥=粒子逃离手掌，吸引=涌向掌心，涡旋=绕手掌旋转；脉冲=一圈向外扩散的冲击波', 4200);
});

/* 场景预设：主题 / 形态 / 调参 / 力场 打包成一份 JSON */
function gatherPreset() {
  const p = { v: 2, theme: themeKey, shape: shapeNow, field: { mode: FIELD.mode, power: FIELD.power }, tune: {} };
  for (const k in TUNE_DEFAULT) p.tune[k] = TUNE[k];
  return p;
}
function savePreset() {
  try {
    localStorage.setItem('aurora-v2-preset', JSON.stringify(gatherPreset()));
    toast('预设已保存到本机（下次打开可载入）', 2200);
  } catch (e) { toast('保存失败：' + e.message, 2400); }
}
function loadPreset() {
  let p = null;
  try { p = JSON.parse(localStorage.getItem('aurora-v2-preset') || 'null'); } catch (e) {}
  if (!p) return toast('还没有保存过预设，先点「保存当前」', 2400);
  if (p.theme) setTheme(p.theme);
  if (p.field) {
    FIELD.mode = Number(p.field.mode) || 0;
    FIELD.power = Number(p.field.power) || 1;
    document.querySelectorAll('#sField .sChip').forEach(x => x.classList.toggle('on', Number(x.dataset.f) === FIELD.mode));
    $('rngField').value = String(FIELD.power);
    $('vField').textContent = FIELD.power.toFixed(2);
  }
  if (p.tune) {
    for (const k in TUNE_DEFAULT) if (typeof p.tune[k] === 'number') TUNE[k] = p.tune[k];
    syncTuneUI();
    if (Math.abs(TUNE.count - tree.meta.kind.length) > 400) rebuildTree(Math.round(TUNE.count));
  }
  if (p.shape) {
    const sh = resolveShapeKey(p.shape, '');
    if (sh && SHAPE_LABEL[sh]) setShape(sh);
  }
  toast('预设已载入', 2000);
}
function downloadBlob(name, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
$('btnSavePreset').addEventListener('click', savePreset);
$('btnLoadPreset').addEventListener('click', loadPreset);
$('btnExportCfg').addEventListener('click', () => {
  downloadBlob('oriental-tree-scene.json', new Blob([JSON.stringify(gatherPreset(), null, 2)], { type: 'application/json' }));
  toast('配置已导出 JSON', 2000);
});

/* 作品导出：录 8 秒 WebM（canvas.captureStream + MediaRecorder，本地完成，不上传） */
let REC = null, recTimer = 0;
function recBtnLabel(t) { const b = $('btnRec'); if (b) b.textContent = t; }
function toggleRec() {
  if (REC) { try { REC.stop(); } catch (e) {} return; }
  if (!window.MediaRecorder) { toast('这个浏览器不支持录制，用系统录屏吧', 2600); return; }
  try {
    const stream = renderer.domElement.captureStream(30);
    const mt = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(t => window.MediaRecorder.isTypeSupported(t));
    REC = new window.MediaRecorder(stream, { mimeType: mt, videoBitsPerSecond: 8e6 });
    const chunks = [];
    REC.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    REC.onstop = () => {
      const blob = new Blob(chunks, { type: 'video/webm' });
      downloadBlob('oriental-tree-' + Date.now() + '.webm', blob);
      toast('已导出 webm · ' + (blob.size / 1048576).toFixed(1) + ' MB', 2400);
      REC = null;
      clearTimeout(recTimer);
      recBtnLabel('录制 8 秒');
      $('btnRec').classList.add('rec');
    };
    REC.start();
    recBtnLabel('● 录制中 · 点此停止');
    $('btnRec').classList.remove('rec');
    recTimer = setTimeout(() => { if (REC) REC.stop(); }, 8000);
    toast('录制 8 秒：试试比耶开花 + 手掌推粒子', 2600);
  } catch (e) {
    REC = null;
    toast('录制失败：' + (e && e.message), 2600);
  }
}
$('btnRec').addEventListener('click', toggleRec);

/* 对外 API：编辑器 / 自动化测试 / 共创者都从这里进，不直接改 Three.js */
const LAYERS = () => ({
  sky: scene.getObjectByName('sky'),
  snow: scene.getObjectByName('snow'),
  aurora: scene.getObjectByName('aurora'),
  lanterns: scene.getObjectByName('lanterns'),
  nebula: scene.getObjectByName('neb'),
  ground: scene.getObjectByName('ground'),
  groundDisc: scene.getObjectByName('groundDisc'),
  tree: tree.group,
  photos: photoGroup,
  star: scene.getObjectByName('treeStar'),
  halo: scene.getObjectByName('treeHalo'),
  ink: INK.points,
  fireworks: scene.getObjectByName('fw')
});

function addPhotoFromFile(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => { const ok = addPhoto(img, url); resolve(!!ok); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('图片读取失败')); };
    img.src = url;
  });
}

const api = {
  version: '3.0.0-oriental',
  // 主题 / 形态
  get theme() { return themeKey; },
  setTheme, themes: Object.keys(THEMES), themeLabels: Object.fromEntries(Object.keys(THEMES).map(k => [k, THEMES[k].label || k])),
  get shape() { return shapeNow; },
  shapes: SHAPE_ORDER, shapeLabels: SHAPE_LABEL, setShape,
  // 粒子调参
  tune: TUNE, tuneDefaults: TUNE_DEFAULT, rebuild: rebuildTree, syncTune: syncTuneUI,
  // 力场
  field: FIELD, fieldNames: FIELD_NAME, pulse: () => { FIELD.pulse = true; },
  setFieldSim: (v) => { FIELD_SIM = v ? 1 : 0; },
  setField: (mode, power) => {
    FIELD.mode = Math.max(0, Math.min(3, Number(mode) || 0));
    if (typeof power === 'number') FIELD.power = Math.max(0, Math.min(2, power));
    document.querySelectorAll('#sField .sChip').forEach(x => x.classList.toggle('on', Number(x.dataset.f) === FIELD.mode));
    if ($('rngField')) $('rngField').value = String(FIELD.power);
  },
  // 鼠标当手
  pointer: POINTER,
  // 渲染后端（WebGPU ping-pong compute / WebGL）
  backend: () => ({ mode: GPU.mode, active: GPU.active, ready: GPU.ready, error: GPU.error, readbackHz: GPU.readbackHz, gpuResident: !!GPU.fbo }),
  setBackend: setGpuBackend,
  // 照片
  photos: () => photos,
  addPhotoFile: addPhotoFromFile,
  removePhotoAt: (i) => { const sp = photos[i]; if (sp) removePhoto(sp); },
  togglePhotoAt: (i) => {
    const sp = photos[i]; if (!sp) return;
    sp.userData.hidden = !sp.userData.hidden;
    sp.visible = !sp.userData.hidden;
    renderPhotoPanel();
  },
  // 层级可见性
  layers: LAYERS,
  // 预设
  preset: gatherPreset,
  applyPreset: (p) => {
    if (!p) return false;
    if (p.theme) setTheme(p.theme);
    if (p.field) { FIELD.mode = Number(p.field.mode) || 0; FIELD.power = Number(p.field.power) || 1; }
    if (p.tune) {
      for (const k in TUNE_DEFAULT) if (typeof p.tune[k] === 'number') TUNE[k] = p.tune[k];
      syncTuneUI();
      if (Math.abs(TUNE.count - tree.meta.kind.length) > 400) rebuildTree(Math.round(TUNE.count));
    }
    if (p.shape) {
      const sh = resolveShapeKey(p.shape, '');
      if (sh && SHAPE_LABEL[sh]) setShape(sh);
    }
    return true;
  },
  savePresetLocal: savePreset, loadPresetLocal: loadPreset,
  // 导出
  snapshot: saveSnapshot,
  record: toggleRec,
  isRecording: () => !!REC,
  // 状态
  stats: () => ({
    fps: V2HUD.fps,
    count: tree.meta.kind.length,
    gpu: GPU.active && GPU.fbo
      ? 'FBO · GPU-resident'
      : (GPU.active ? 'WebGPU · ping-pong' : (renderer.capabilities.isWebGL2 ? 'WebGL2' : 'WebGL1')),
    backend: GPU.mode,
    backendReady: GPU.ready,
    backendError: GPU.error
  }),
  camera: HANDS,
  // 手势控制器：真机调参 / 离线回放自测都读这里
  gesture: () => CTRL.debug(),
  // 调试用内部句柄
  debug: { S, TUNE, tree: () => tree, INK, PHOTOGRAB, FSM, CTRL, analyze, applyHands, handShapeTick, tickPhotoGrab, screenToWorld, scene, renderer, camera }
};
window.__aurora = api;

/* 旧调试入口保留（?debug=1） */
if (/[?&]debug=1/.test(location.search)) {
  window.__xmas = {
    analyze, applyHands, handShapeTick, HANDS, S, TUNE, tree: () => tree, INK,
    setShape, rebuildTree, PHOTOGRAB, SHAPE_ORDER, FINGER_SHAPE,
    tickPhotoGrab, handTipLocal, photos: () => photos, camera,
    V2: { FIELD, FSM, gatherPreset, setStudio, updateField, glowNow }
  };
}

$('loadBar').style.width = '45%';

(function boot() {
  const params = new URLSearchParams(location.search);

  // 渲染后端：默认自动探测 WebGPU，?gpu=0 强制走 WebGL 着色器，?backend=fbo 走 FBO GPGPU
  if (params.get('backend') === 'fbo') setGpuBackend('fbo');
  else if (params.get('gpu') === '0') setGpuBackend('webgl');
  else if (GPU.mode !== 'webgl' && GPU.mode !== 'fbo') setTimeout(() => { void initGpuCompute(); }, 900);

  // 套用上次保存的粒子参数（数量变了就重建一次）
  syncTuneUI();
  if (Math.abs(TUNE.count - tree.meta.kind.length) > 400) rebuildTree(TUNE.count);
  U.uTime.value = Math.random() * 40;
  if (params.get('theme')) {
    const tk = resolveThemeKey(params.get('theme'), themeKey);
    if (THEMES[tk]) setTheme(tk);
  }
  const nameParam = params.get('to');
  let storedName = '', storedMsg = '';
  try {
    storedName = localStorage.getItem('oriental-tree-name') || '';
    storedMsg = localStorage.getItem('oriental-tree-msg') || '';
  } catch (e) {}
  if (nameParam) nameEl.textContent = nameParam.slice(0, 40);
  else if (storedName) nameEl.textContent = storedName;
  if (storedMsg) msgEl.textContent = storedMsg;

  const d = new Date();
  $('dateLabel').textContent = d.getFullYear() + ' · 12 · 25';

  // 可分享/可调试的状态预设
  const raw = params.get('spread');
  if (raw !== null) {
    const sp = clamp(parseFloat(raw) || 0, 0, 1);
    S.spread = S.spreadT = sp;
    S.spreadLocked = true;
    if (sp > 0.45) { S.gallery = S.galleryT = 1; }
  }
  if (params.get('demo') === '1') setTimeout(demoPhotos, 600);
  if (params.get('perf') === '0') perfCheckAt = 1e9;
  const rotParam = parseFloat(params.get('rot'));
  if (!isNaN(rotParam)) S.rot = rotParam;
  if (params.get('ink') === '1') setTimeout(() => { dismissIntro(); setBrush(true); setTimeout(demoInk, 500); }, 1200);
  const hideList = (params.get('hide') || '').split(',').filter(Boolean);
  if (hideList.length) scene.traverse(o => { if (hideList.includes(o.name)) o.visible = false; });

  // ?shape=knot|lantern|plum|jade|taiji|calligraphy (兼容旧参数 heart|star|flake|wreath|galaxy|text)
  const rawShp = params.get('shape');
  const shp = rawShp ? resolveShapeKey(rawShp, '') : '';
  if (shp && SHAPE_LABEL[shp]) {
    dismissIntro();
    buildShapeInto(shp, tree.aShapeB);
    tree.aShapeA.set(tree.aShapeB);
    tree.geo.attributes.aShapeA.needsUpdate = true;
    tree.geo.attributes.aShapeB.needsUpdate = true;
    shapeNow = shp;
    paintShape(shp);
    S.spread = S.spreadT = 1;
    tree.uni.uMorph.value = 0;
    document.querySelectorAll('.shchip').forEach(b => b.classList.toggle('on', b.dataset.shape === shp));
  }
  if (params.get('fire') === '1') {
    setTimeout(() => {
      fireworks.burst(rand(-6, 6), rand(8, 13), rand(-2, 3), theme().fw, 260, 4.6, 1);
      fireworks.burst(rand(-9, 9), rand(5, 9), rand(-3, 3), theme().fw, 200, 3.8, 1);
    }, 1500);
  }

  // 首屏自动亮起，引导卡浮在上面
  setTimeout(() => {
    $('wishCard').classList.add('show');
    $('gestureBar').classList.add('show');
    $('shapeBar').classList.add('show');
  }, 900);

  // 三次无操作也提示一次
  setTimeout(() => { if (!introGone) toast('抬起手掌，这棵树会回应你', 2600); }, 2200);

  // 引导关闭后仍未开摄像头 → 轻脉冲提示入口按钮（不弹窗打扰）
  const pulseTimer = setInterval(() => {
    if (HANDS.running) { $('btnCam').classList.remove('pulse'); clearInterval(pulseTimer); return; }
    if (introGone) $('btnCam').classList.add('pulse');
  }, 1500);

  // 手机端自动进入（无摄像头授权弹窗打扰）
  if (LOW) {
    setTimeout(() => { if (!introGone) dismissIntro(); }, 6000);
  }
  // 分享链接 / 展示模式：直接进树
  if (nameParam || params.get('show') === '1') {
    setTimeout(() => { if (!introGone) dismissIntro(); }, 900);
  }
})();

frame();

