import * as THREE from 'three';

const rand = (a: number, b: number) => a + Math.random() * (b - a);

export interface EnvUniforms {
  [key: string]: THREE.IUniform<unknown>;
  uTime: { value: number };
  uPixel: { value: number };
  uSnowCol: { value: THREE.Color };
  uPetalCol: { value: THREE.Color };
  uMountA: { value: THREE.Color };
  uMountB: { value: THREE.Color };
  uMountMist: { value: THREE.Color };
  uMountRim: { value: THREE.Color };
  uLanternCol: { value: THREE.Color };
  uPlumBoost: { value: number };
  uLanternSurge: { value: number };
}

/** 极简玄黑夜空微星（全部位于 y >= 2.4，水面镜像干净无穿帮） */
export function createNightSky(n: number, U: EnvUniforms): THREE.Points {
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const siz = new Float32Array(n);
  const sed = new Float32Array(n);
  const c = new THREE.Color();

  for (let i = 0; i < n; i++) {
    const r = rand(58, 118);
    const th = rand(0, Math.PI * 2);
    const ph = Math.acos(rand(0.06, 0.99));
    pos[i * 3] = Math.sin(ph) * Math.cos(th) * r;
    pos[i * 3 + 1] = Math.max(2.4, Math.cos(ph) * r + 2.5);
    pos[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * r;

    const pick = Math.random();
    if (pick < 0.58) c.setHex(0xe4e8ef);
    else if (pick < 0.86) c.setHex(0xffe6ba);
    else c.setHex(0x9fd8dc);

    const b = rand(0.08, 0.30);
    col[i * 3] = c.r * b;
    col[i * 3 + 1] = c.g * b;
    col[i * 3 + 2] = c.b * b;
    siz[i] = Math.random() < 0.015 ? rand(0.24, 0.38) : rand(0.07, 0.18);
    sed[i] = Math.random();
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(siz, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(sed, 1));

  const mat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, U),
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aSeed;
      uniform float uTime, uPixel;
      varying vec3 vC;
      varying float vA;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(aSize * uPixel * 0.48 / max(0.6, -mv.z) * 5.2, 1.0, 3.2);
        float tw = 0.42 + 0.58 * pow(0.5 + 0.5 * sin(uTime * (0.35 + aSeed * 1.4) + aSeed * 80.0), 2.0);
        vC = aColor;
        vA = tw * 0.72;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vC;
      varying float vA;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float d = length(q);
        if (d > 0.5) discard;
        float g = pow(max(0.0, 1.0 - d * 2.0), 2.4);
        gl_FragColor = vec4(vC * (0.14 + 0.86 * g), g * vA);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.name = 'sky';
  pts.renderOrder = -4;
  return pts;
}

/** 瑞雪落梅（静止态极稀疏清雅；进入「风起落梅」时漫天绯梅金雪旋舞） */
export function createPlumSnow(n: number, U: EnvUniforms): THREE.Points {
  const pos = new Float32Array(n * 3);
  const sz = new Float32Array(n);
  const sp = new Float32Array(n);
  const sd = new Float32Array(n);
  const tint = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    pos[i * 3] = rand(-22, 22);
    pos[i * 3 + 1] = rand(0.15, 22.0);
    pos[i * 3 + 2] = rand(-14, 14);
    const isPetal = Math.random() < 0.62;
    tint[i] = isPetal ? 1.0 : 0.0;
    sz[i] = isPetal ? rand(0.20, 0.42) : rand(0.09, 0.24);
    sp[i] = isPetal ? rand(0.42, 1.05) : rand(0.28, 0.90);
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
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aSpeed;
      attribute float aSeed;
      attribute float aTint;
      uniform float uTime, uPixel, uPlumBoost;
      varying float vA;
      varying float vTint;
      varying float vRot;
      void main() {
        // 静谧态仅保留 ~14% 疏落微雪/暗梅；「风起落梅」时全量漫天飞舞
        float gate = smoothstep(0.14 + uPlumBoost * 0.92, 0.04 + uPlumBoost * 0.85, aSeed);
        vec3 p = position;
        float spd = aSpeed * (0.55 + uPlumBoost * 0.95);
        p.y = mod(position.y - uTime * spd, 21.8) + 0.14;
        float windX = uPlumBoost * 2.8;
        float sway = aTint > 0.5 ? 1.55 : 0.95;
        p.x = mod(position.x + uTime * windX * (0.4 + aSeed * 0.6) + sin(uTime * 0.45 + aSeed * 22.0) * 0.95 * sway + 22.0, 44.0) - 22.0;
        p.z += cos(uTime * 0.36 + aSeed * 17.0) * 0.9 * sway;

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float scaleBoost = 1.0 + uPlumBoost * (aTint > 0.5 ? 0.42 : 0.18);
        gl_PointSize = clamp(aSize * scaleBoost * uPixel / max(0.6, -mv.z), 0.8, 13.0) * step(0.01, gate);
        float nearWater = smoothstep(0.12, 0.9, p.y);
        vA = (0.36 + 0.42 * sin(uTime * 1.4 + aSeed * 40.0)) * gate * nearWater * (0.55 + 0.72 * uPlumBoost);
        vTint = aTint;
        vRot = uTime * (1.0 + aSeed * 1.6 + uPlumBoost * 1.2) + aSeed * 6.283;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSnowCol, uPetalCol;
      varying float vA;
      varying float vTint;
      varying float vRot;
      void main() {
        if (vA < 0.01) discard;
        vec2 q = gl_PointCoord - 0.5;
        if (vTint > 0.5) {
          float cs = cos(vRot), sn = sin(vRot);
          vec2 rq = vec2(q.x * cs - q.y * sn, q.x * sn + q.y * cs);
          // 典雅五瓣/椭圆旋舞落梅剪影
          float pd = length(vec2(rq.x * 1.0, rq.y * 1.55));
          if (pd > 0.48) discard;
          float g = smoothstep(0.48, 0.05, pd);
          vec3 pc = mix(uPetalCol, vec3(1.0, 0.90, 0.86), g * 0.35);
          gl_FragColor = vec4(pc * (0.48 + 0.72 * g), g * vA);
        } else {
          float d = length(q);
          if (d > 0.5) discard;
          float g = pow(max(0.0, 1.0 - d * 2.0), 2.0);
          gl_FragColor = vec4(uSnowCol * (0.28 + 0.62 * g), g * vA * 0.85);
        }
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.name = 'snow';
  pts.renderOrder = 4;
  return pts;
}

/** 宋画青绿低伏远山与山麓银雾（紧贴 y = 0 水际左右舒展，不占夜空留白） */
export function createSongMountains(U: EnvUniforms, glowTex: THREE.Texture): { mesh: THREE.Mesh; neb: THREE.Sprite } {
  const geo = new THREE.PlaneGeometry(168, 12.6);
  const mat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, U),
    transparent: true,
    blending: THREE.NormalBlending,
    depthWrite: false,
    depthTest: true,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      uniform vec3 uMountA, uMountB, uMountMist, uMountRim;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float ridge(vec2 p) {
        float v = 0.0, a = 0.55;
        for (int i = 0; i < 4; i++) {
          float n = 1.0 - abs(noise(p) * 2.0 - 1.0);
          v += a * n * n;
          p *= 2.15; a *= 0.46;
        }
        return v;
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 3; i++) { v += a * noise(p); p *= 2.05; a *= 0.5; }
        return v;
      }

      void main() {
        vec2 uv = vUv;
        float x = uv.x;
        float y = uv.y;
        float t = uTime * 0.018;

        float edgeFade = smoothstep(0.0, 0.06, x) * smoothstep(1.0, 0.94, x);
        // 参考图经典构图：左右两侧俊峭低峰，中央低平远峦衬托盘根与黑水
        float sideRise = 0.24 + 0.76 * pow(abs(x - 0.5) * 2.0, 1.55);

        float h1 = (0.14 + ridge(vec2(x * 7.2 + 0.8, 1.3)) * 0.62) * sideRise;
        float h2 = (0.10 + ridge(vec2(x * 9.8 + 4.1, 2.7)) * 0.44) * (0.38 + 0.62 * sideRise);
        float h3 = (0.06 + ridge(vec2(x * 13.5 + 7.6, 5.2)) * 0.28) * (0.50 + 0.50 * sideRise);

        vec3 col = vec3(0.0);
        float a = 0.0;

        // 远峰：宋画青绿冷矿色 + 极细金绿描脊
        if (y < h1) {
          float d = clamp((h1 - y) / max(0.02, h1), 0.0, 1.0);
          float rim = smoothstep(0.022, 0.0, h1 - y);
          float facet = noise(vec2(x * 26.0, y * 14.0)) * 0.35;
          col = mix(uMountB * (0.95 + facet), uMountA * 0.82, d) + uMountRim * rim * 0.26;
          a = 0.86;
        }

        // 山麓银青薄雾带（紧贴水际缥缈流动）
        float mistNoise = fbm(vec2(x * 6.5 + t, y * 7.0));
        float mBand = exp(-pow((y - 0.16) / 0.11, 2.0)) * (0.28 + 0.72 * mistNoise) * (0.45 + 0.55 * sideRise);
        col = mix(col, uMountMist * 0.55, mBand * 0.55);
        a = max(a, mBand * 0.42);

        // 中峰
        if (y < h2) {
          float d = clamp((h2 - y) / max(0.02, h2), 0.0, 1.0);
          float rim = smoothstep(0.018, 0.0, h2 - y);
          vec3 mc = mix(uMountB * 0.82, uMountA * 0.90, d) + uMountRim * rim * 0.30;
          col = mix(col, mc, 0.92);
          a = max(a, 0.92);
        }

        // 近峰暗麓
        if (y < h3) {
          float rim = smoothstep(0.014, 0.0, h3 - y);
          vec3 nc = uMountA * 0.72 + uMountRim * rim * 0.22;
          col = mix(col, nc, 0.96);
          a = max(a, 0.96);
        }

        // 底部齐平水际微暗融合
        float bot = smoothstep(0.0, 0.04, y);
        gl_FragColor = vec4(col, clamp(a * edgeFade * bot * 0.94, 0.0, 0.95));
      }
    `
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'aurora';
  // 高度 12.6，中心置于 y = 6.3 → 底部严丝合缝坐落在 y = 0.0 水际线上！
  mesh.position.set(0, 6.3, -54);
  mesh.renderOrder = -3;
  mesh.frustumCulled = false;

  const neb = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex,
    color: new THREE.Color(0x163834),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.02,
    depthTest: false
  }));
  neb.position.set(0, 10, -68);
  neb.name = 'neb';
  neb.scale.set(72, 20, 1);

  return { mesh, neb };
}

/** 远景祈福孔明灯（静谧态仅数盏远灯；「天灯祈愿」时漫天暖灯涌升映水） */
export function createSkyLanterns(n: number, U: EnvUniforms): THREE.Points {
  const pos = new Float32Array(n * 3);
  const sz = new Float32Array(n);
  const sp = new Float32Array(n);
  const sd = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const wide = Math.random() < 0.72;
    const x = wide ? side * rand(7.5, 32) : rand(-14, 14);
    const y = rand(0.5, 23.5);
    const z = rand(-48, -15);
    pos[i * 3] = x;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = z;
    sz[i] = rand(1.1, 2.55);
    sp[i] = rand(0.32, 0.82);
    sd[i] = Math.random();
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
  geo.setAttribute('aSpeed', new THREE.BufferAttribute(sp, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(sd, 1));

  const mat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, U),
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aSpeed;
      attribute float aSeed;
      uniform float uTime, uPixel, uLanternSurge;
      varying float vFlick;
      varying float vVis;
      void main() {
        // 静谧态仅展示 ~22% 远处微灯，保持主松 22 盏宫灯主角地位；天灯祈愿态全量点亮
        float gate = smoothstep(0.22 + uLanternSurge * 0.85, 0.08 + uLanternSurge * 0.75, aSeed);
        vec3 p = position;
        float speed = aSpeed * (0.48 + uLanternSurge * 0.95);
        p.y = mod(position.y + uTime * speed, 23.0) + 0.45;
        p.x += sin(uTime * 0.22 + aSeed * 19.0) * 1.45;
        p.z += cos(uTime * 0.16 + aSeed * 13.0) * 0.85;

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float sc = 1.0 + uLanternSurge * 0.34;
        gl_PointSize = clamp(aSize * sc * uPixel * 0.78 / max(1.0, -mv.z), 3.0, 42.0) * step(0.01, gate);
        float fadeEdge = smoothstep(0.45, 2.2, p.y) * smoothstep(23.4, 19.5, p.y);
        vFlick = 0.80 + 0.20 * sin(uTime * (2.2 + aSeed * 2.5) + aSeed * 50.0);
        vVis = gate * fadeEdge * (0.42 + 0.65 * uLanternSurge);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uLanternCol;
      varying float vFlick;
      varying float vVis;
      void main() {
        if (vVis < 0.01) discard;
        vec2 q = gl_PointCoord - 0.5;
        float w = mix(0.15, 0.24, smoothstep(-0.24, 0.24, -q.y));
        float body = smoothstep(w + 0.06, w - 0.02, abs(q.x)) * smoothstep(0.32, 0.18, abs(q.y + 0.02));
        float halo = pow(max(0.0, 1.0 - length(q) * 2.0), 2.3);
        float flame = exp(-dot(q - vec2(0.0, 0.12), q - vec2(0.0, 0.12)) * 55.0);
        vec3 col = uLanternCol * (0.35 + 0.92 * body + 0.42 * halo) + vec3(1.0, 0.94, 0.68) * (flame * 1.25 + body * 0.38);
        float a = clamp(body * 0.88 + halo * 0.35, 0.0, 1.0) * vFlick * vVis;
        if (a < 0.01) discard;
        gl_FragColor = vec4(col, a);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.name = 'lanterns';
  pts.renderOrder = -2;
  return pts;
}
