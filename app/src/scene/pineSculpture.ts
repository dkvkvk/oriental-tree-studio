import * as THREE from 'three';

export interface CloudPadSpec {
  cx: number;
  cy: number;
  cz: number;
  rx: number;
  ry: number;
  rz: number;
  tiltZ: number;
  tipDir: -1 | 0 | 1;
  weight: number;
}

export interface PlumClusterSpec {
  cx: number;
  cy: number;
  cz: number;
  r: number;
}

export interface LanternAnchor {
  x: number;
  y: number;
  z: number;
  scale: number;
  cordLen: number;
  phase: number;
}

export interface PineThemeColors {
  barkDark: THREE.Color;
  barkMid: THREE.Color;
  goldVein: THREE.Color;
  lanternBody: THREE.Color;
  lanternCore: THREE.Color;
  lanternGold: THREE.Color;
  tassel: THREE.Color;
  ribbonA: THREE.Color;
  ribbonB: THREE.Color;
  ribbonGold: THREE.Color;
  moonGlow: THREE.Color;
  foA?: THREE.Color;
  foB?: THREE.Color;
  foC?: THREE.Color;
}

export interface PineSculptureHandle {
  group: THREE.Group;
  cloudPads: CloudPadSpec[];
  plumClusters: PlumClusterSpec[];
  lanternAnchors: LanternAnchor[];
  setThemeColors(c: PineThemeColors): void;
  update(time: number, dt: number, opts: {
    breeze: number;
    auraPulse: number;
    lanternBoost: number;
    ribbonSpeed: number;
    opacity: number;
    treeRotY?: number;
  }): void;
  dispose(): void;
}

/* ============================================================
   1. 程序化贴图：六角宫灯镂空窗格 / 写实满月 / 镂空鎏金云纹月轮
   ============================================================ */
function makeLanternPanelTexture(): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;

  // 深邃宫廷朱砂红灯纱 + 紧凑炽亮烛芯（不发白、红金对比饱满）
  const bg = g.createRadialGradient(S * 0.5, S * 0.54, S * 0.03, S * 0.5, S * 0.5, S * 0.58);
  bg.addColorStop(0.0, '#fff4ba');
  bg.addColorStop(0.18, '#ff8e2b');
  bg.addColorStop(0.42, '#d91c12');
  bg.addColorStop(0.78, '#8a0a08');
  bg.addColorStop(1.0, '#450404');
  g.fillStyle = bg;
  g.fillRect(0, 0, S, S);

  // 宋式暗金菱花窗棂
  g.strokeStyle = 'rgba(235, 178, 72, 0.72)';
  g.lineWidth = 3.4;
  const step = 32;
  for (let y = 16; y < S - 16; y += step) {
    for (let x = 16; x < S - 16; x += step) {
      g.beginPath();
      g.moveTo(x + step * 0.5, y);
      g.lineTo(x + step, y + step * 0.5);
      g.lineTo(x + step * 0.5, y + step);
      g.lineTo(x, y + step * 0.5);
      g.closePath();
      g.stroke();
    }
  }
  // 中心吉纹团花
  g.strokeStyle = 'rgba(248, 206, 112, 0.85)';
  g.lineWidth = 3.8;
  g.beginPath();
  g.arc(S * 0.5, S * 0.5, S * 0.22, 0, Math.PI * 2);
  g.stroke();

  // 深木边柱与古铜描金上下箍
  g.fillStyle = '#290504';
  g.fillRect(0, 0, 16, S);
  g.fillRect(S - 16, 0, 16, S);
  g.fillStyle = '#c48d34';
  g.fillRect(0, 0, S, 18);
  g.fillRect(0, S - 18, S, 18);
  g.strokeStyle = '#e8ba5c';
  g.lineWidth = 2.6;
  g.strokeRect(16, 18, S - 32, S - 36);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function makeMoonTexture(): THREE.CanvasTexture {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const cx = S / 2;

  // 写实暖象牙满月（压低过曝白点，突出月海立体质感）
  const rg = g.createRadialGradient(cx * 0.88, cx * 0.86, S * 0.04, cx, cx, cx);
  rg.addColorStop(0.0, '#f5e7c9');
  rg.addColorStop(0.48, '#e8cfa0');
  rg.addColorStop(0.80, '#cfa96f');
  rg.addColorStop(0.95, '#a87d42');
  rg.addColorStop(1.0, 'rgba(168,125,66,0)');
  g.fillStyle = rg;
  g.beginPath();
  g.arc(cx, cx, cx - 2, 0, Math.PI * 2);
  g.fill();

  // 月海暗影（清晰写意桂影）
  g.save();
  g.beginPath();
  g.arc(cx, cx, cx - 6, 0, Math.PI * 2);
  g.clip();
  const maria: [number, number, number, number][] = [
    [0.37, 0.35, 0.24, 0.30], [0.57, 0.42, 0.21, 0.28], [0.64, 0.58, 0.17, 0.25],
    [0.33, 0.59, 0.16, 0.22], [0.49, 0.69, 0.19, 0.20], [0.27, 0.44, 0.14, 0.24],
    [0.71, 0.36, 0.13, 0.18], [0.46, 0.26, 0.15, 0.18]
  ];
  for (const [mx, my, mr, ma] of maria) {
    const mg = g.createRadialGradient(mx * S, my * S, 0, mx * S, my * S, mr * S);
    mg.addColorStop(0, `rgba(116, 80, 44, ${ma})`);
    mg.addColorStop(0.58, `rgba(138, 98, 56, ${ma * 0.62})`);
    mg.addColorStop(1, 'rgba(138, 98, 56, 0)');
    g.fillStyle = mg;
    g.fillRect(0, 0, S, S);
  }
  for (let i = 0; i < 480; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * (cx - 10);
    const x = cx + Math.cos(a) * r;
    const y = cx + Math.sin(a) * r;
    const rad = 1.5 + Math.random() * 6.5;
    g.fillStyle = Math.random() < 0.55 ? 'rgba(104, 72, 38, 0.11)' : 'rgba(255, 246, 224, 0.12)';
    g.beginPath();
    g.arc(x, y, rad, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFiligreeRingTexture(): THREE.CanvasTexture {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const cx = S / 2;

  g.translate(cx, cx);
  // 外双层鎏金圈与内金圈
  const drawGoldRing = (r: number, w: number, col: string) => {
    g.strokeStyle = col;
    g.lineWidth = w;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.stroke();
  };
  drawGoldRing(S * 0.465, 6.5, '#f5cc74');
  drawGoldRing(S * 0.445, 2.2, '#fff0c2');
  drawGoldRing(S * 0.345, 5.0, '#e8b352');
  drawGoldRing(S * 0.332, 2.0, '#fff2c8');

  // 16 组对称卷草祥云镂空金雕
  const N = 16;
  for (let i = 0; i < N; i++) {
    g.save();
    g.rotate((i / N) * Math.PI * 2);
    // 主卷云 S 弧
    g.strokeStyle = '#ffd984';
    g.lineWidth = 4.2;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0, -S * 0.35);
    g.bezierCurveTo(S * 0.055, -S * 0.37, S * 0.068, -S * 0.44, S * 0.02, -S * 0.452);
    g.bezierCurveTo(-S * 0.025, -S * 0.458, -S * 0.036, -S * 0.405, 0.0, -S * 0.398);
    g.stroke();

    // 反向对卷细丝
    g.strokeStyle = '#e5aa46';
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(0, -S * 0.355);
    g.bezierCurveTo(-S * 0.045, -S * 0.375, -S * 0.052, -S * 0.43, -S * 0.014, -S * 0.442);
    g.stroke();

    // 祥云珠点
    g.fillStyle = '#fff3cf';
    g.beginPath();
    g.arc(S * 0.034, -S * 0.405, 3.6, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ============================================================
   2. 有机渐变粗细管道生成器（用于苍劲古松主干、盘根、虬枝）
   ============================================================ */
function buildTaperedBranchGeometry(
  pts: [number, number, number][],
  rStart: number,
  rEnd: number,
  tubularSegs: number,
  radialSegs: number,
  flowStart: number,
  flowEnd: number,
  knarlAmp = 0.08
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const frames = curve.computeFrenetFrames(tubularSegs, false);

  const vertCount = (tubularSegs + 1) * (radialSegs + 1);
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const flows = new Float32Array(vertCount);
  const indices: number[] = [];

  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  const vPos = new THREE.Vector3();
  const vNorm = new THREE.Vector3();

  let vi = 0;
  for (let i = 0; i <= tubularSegs; i++) {
    const u = i / tubularSegs;
    curve.getPointAt(u, P);
    N.copy(frames.normals[i]);
    B.copy(frames.binormals[i]);
    // 根部自然外扩、梢端顺滑收细
    const baseR = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(u, 0.85));
    const flow = THREE.MathUtils.lerp(flowStart, flowEnd, u);

    for (let j = 0; j <= radialSegs; j++) {
      const v = j / radialSegs;
      const theta = v * Math.PI * 2;
      const twist = theta + u * 3.8;
      // 苍松老皮螺旋纵沟起伏
      const ridge = 1.0 + knarlAmp * (
        0.55 * Math.sin(twist * 5.0 + u * 6.0) +
        0.30 * Math.cos(twist * 9.0 - u * 11.0) +
        0.15 * Math.sin(u * 14.0)
      );
      const r = Math.max(0.012, baseR * ridge);
      const cs = Math.cos(theta);
      const sn = Math.sin(theta);

      vNorm.set(
        cs * N.x + sn * B.x,
        cs * N.y + sn * B.y,
        cs * N.z + sn * B.z
      ).normalize();
      vPos.copy(P).addScaledVector(vNorm, r);

      positions[vi * 3] = vPos.x;
      positions[vi * 3 + 1] = vPos.y;
      positions[vi * 3 + 2] = vPos.z;
      normals[vi * 3] = vNorm.x;
      normals[vi * 3 + 1] = vNorm.y;
      normals[vi * 3 + 2] = vNorm.z;
      uvs[vi * 2] = v * 2.0;
      uvs[vi * 2 + 1] = u * 4.5;
      flows[vi] = flow;
      vi++;
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j;
      const b = (i + 1) * (radialSegs + 1) + j;
      const c = (i + 1) * (radialSegs + 1) + (j + 1);
      const d = i * (radialSegs + 1) + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('aFlow', new THREE.BufferAttribute(flows, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/* ============================================================
   3. 半透明青金祥云绸带几何体
   ============================================================ */
function buildSilkRibbonGeometry(pts: [number, number, number][], segs = 140): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const positions = new Float32Array((segs + 1) * 2 * 3);
  const uvs = new Float32Array((segs + 1) * 2 * 2);
  const indices: number[] = [];

  const p = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const fwd = new THREE.Vector3(0, 0, 1);
  const side = new THREE.Vector3();
  const binorm = new THREE.Vector3();

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    curve.getPointAt(u, p);
    curve.getTangentAt(u, tan).normalize();

    // 以正视方向 (0,0,1) 与切线叉乘构帧，竖直绕干时绝不打结翻折！
    binorm.crossVectors(fwd, tan);
    if (binorm.lengthSq() < 0.001) binorm.set(0, 1, 0);
    binorm.normalize();
    side.crossVectors(tan, binorm).normalize();

    const roll = Math.sin(u * Math.PI * 2.2 - 0.35) * 0.32;
    const cs = Math.cos(roll), sn = Math.sin(roll);
    const dirX = binorm.x * cs + side.x * sn;
    const dirY = binorm.y * cs + side.y * sn;
    const dirZ = binorm.z * cs + side.z * sn;

    // 纤细轻纱比例，两端丝滑收尖
    const taper = Math.sin(Math.pow(u, 0.78) * Math.PI);
    const halfW = (0.07 + 0.31 * Math.pow(Math.max(0, taper), 0.75)) * (1.0 - 0.22 * u);

    const k0 = i * 2;
    positions[k0 * 3] = p.x - dirX * halfW;
    positions[k0 * 3 + 1] = p.y - dirY * halfW;
    positions[k0 * 3 + 2] = p.z - dirZ * halfW;
    uvs[k0 * 2] = u;
    uvs[k0 * 2 + 1] = 0;

    const k1 = k0 + 1;
    positions[k1 * 3] = p.x + dirX * halfW;
    positions[k1 * 3 + 1] = p.y + dirY * halfW;
    positions[k1 * 3 + 2] = p.z + dirZ * halfW;
    uvs[k1 * 2] = u;
    uvs[k1 * 2 + 1] = 1;

    if (i < segs) {
      indices.push(k0, k0 + 2, k1);
      indices.push(k1, k0 + 2, k1 + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/* ============================================================
   4. 构建整座迎客苍松雕塑体系
   ============================================================ */
export function createPineSculpture(glowTex: THREE.Texture): PineSculptureHandle {
  const group = new THREE.Group();
  group.name = 'pineSculpture';

  const disposables: Array<{ dispose(): void }> = [];

  /* ---------- A. 鎏金树皮脉络着色器 ---------- */
  const barkUniforms = {
    uTime: { value: 0 },
    uBarkDark: { value: new THREE.Color(0x140d08) },
    uBarkMid: { value: new THREE.Color(0x452d19) },
    uGoldVein: { value: new THREE.Color(0xffce6b) },
    uAuraPulse: { value: 0 },
    uOpacity: { value: 1 },
    uMoonPos: { value: new THREE.Vector3(6.4, 8.9, 1.5) }
  };

  const barkMat = new THREE.ShaderMaterial({
    uniforms: barkUniforms,
    transparent: true,
    depthWrite: true,
    vertexShader: /* glsl */ `
      attribute float aFlow;
      varying vec2 vUv;
      varying vec3 vNorm;
      varying vec3 vWorldPos;
      varying float vFlow;
      void main() {
        vUv = uv;
        vFlow = aFlow;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNorm = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uAuraPulse, uOpacity;
      uniform vec3 uBarkDark, uBarkMid, uGoldVein, uMoonPos;
      varying vec2 vUv;
      varying vec3 vNorm;
      varying vec3 vWorldPos;
      varying float vFlow;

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
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.06; a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 N = normalize(vNorm);
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 Lmoon = normalize(uMoonPos - vWorldPos);

        // 树皮纵纹与裂隙：深沉古铜木质 + 细锐清晰的鎏金脉络
        float warp = fbm(vec2(vUv.x * 2.5, vUv.y * 1.6)) * 0.55;
        float barkGrain = fbm(vec2(vUv.x * 10.5 + warp * 3.0, vUv.y * 2.4));
        float fissure = abs(fbm(vec2(vUv.x * 6.8 + warp * 3.6, vUv.y * 1.65)) * 2.0 - 1.0);
        float rootWeight = 1.0 - smoothstep(0.0, 0.50, vFlow);
        float veinMask = smoothstep(0.056 + rootWeight * 0.032, 0.010, fissure);

        // 灵气金脉脉冲波：静谧时细金勾缝，金脉态自盘根涌向满月
        float wavePos = fract(uTime * 0.42);
        float pulseWave = exp(-pow((vFlow - wavePos) * 5.2, 2.0)) * uAuraPulse;
        float veinGlow = veinMask * (0.34 + rootWeight * 0.44 + uAuraPulse * 0.52 + pulseWave * 1.10);

        float diff = max(0.0, dot(N, Lmoon)) * 0.46 + 0.14;
        float warmUp = max(0.0, -N.y) * 0.24 * exp(-abs(vWorldPos.y - 3.6) * 0.18);
        float fresnel = pow(1.0 - max(0.0, dot(N, V)), 3.2);

        vec3 barkCol = mix(uBarkDark, uBarkMid, clamp(barkGrain * 1.08, 0.0, 1.0)) * diff;
        barkCol += vec3(0.42, 0.13, 0.04) * warmUp;
        barkCol += uGoldVein * (veinGlow * 0.72 + fresnel * (0.14 + uAuraPulse * 0.22));

        // 根部贴水面柔和渐融
        float waterEdge = smoothstep(-0.08, 0.18, vWorldPos.y);
        gl_FragColor = vec4(barkCol, uOpacity * waterEdge);
      }
    `
  });
  disposables.push(barkMat);

  /* ---------- B. 盘根、主干与九大苍劲虬枝 ---------- */
  const woodGroup = new THREE.Group();
  woodGroup.name = 'pineWood';

  const branchDefs: Array<{
    pts: [number, number, number][];
    r0: number; r1: number; segs: number; rad: number; f0: number; f1: number; knarl?: number;
  }> = [
    // 1. 雄浑主干（盘根偏左，向上再向右龙脊舒展）
    {
      pts: [
        [-3.55, -0.15, 0.05], [-3.85, 1.35, 0.12], [-4.15, 2.95, 0.18],
        [-3.45, 4.65, 0.10], [-2.15, 5.85, -0.02], [-0.25, 6.55, -0.08],
        [1.95, 6.75, -0.02], [4.15, 6.95, 0.05]
      ],
      r0: 1.48, r1: 0.24, segs: 42, rad: 14, f0: 0.0, f1: 0.72, knarl: 0.11
    },
    // 2. 七条苍劲盘根（紧抓黑水，左右舒张）
    { pts: [[-3.8, 0.85, 0.1], [-5.2, 0.36, 0.35], [-6.8, 0.06, 0.55], [-8.4, -0.06, 0.45]], r0: 0.62, r1: 0.07, segs: 18, rad: 10, f0: 0.0, f1: 0.14 },
    { pts: [[-3.7, 0.95, 0.35], [-4.8, 0.32, 1.05], [-6.0, 0.04, 1.65], [-7.1, -0.08, 1.85]], r0: 0.56, r1: 0.06, segs: 16, rad: 9, f0: 0.0, f1: 0.14 },
    { pts: [[-3.4, 0.90, 0.42], [-3.4, 0.34, 1.25], [-3.6, 0.02, 2.15], [-3.8, -0.08, 2.75]], r0: 0.54, r1: 0.06, segs: 16, rad: 9, f0: 0.0, f1: 0.14 },
    { pts: [[-3.1, 0.95, 0.25], [-2.0, 0.38, 0.85], [-0.8, 0.06, 1.25], [0.5, -0.06, 1.35]], r0: 0.58, r1: 0.07, segs: 18, rad: 9, f0: 0.0, f1: 0.15 },
    { pts: [[-2.9, 1.05, 0.0], [-1.3, 0.42, 0.15], [0.4, 0.08, 0.18], [2.4, -0.05, 0.05]], r0: 0.55, r1: 0.07, segs: 18, rad: 9, f0: 0.0, f1: 0.16 },
    { pts: [[-3.5, 0.92, -0.35], [-4.7, 0.34, -1.15], [-6.1, 0.02, -1.75]], r0: 0.52, r1: 0.07, segs: 14, rad: 8, f0: 0.0, f1: 0.12 },
    { pts: [[-3.0, 0.92, -0.35], [-1.6, 0.35, -1.05], [-0.1, 0.02, -1.55]], r0: 0.50, r1: 0.07, segs: 14, rad: 8, f0: 0.0, f1: 0.12 },

    // 3. 左下大横枝（挂左前景大宫灯 + 红梅 + 低云松冠）
    {
      pts: [[-4.05, 2.95, 0.22], [-5.8, 3.65, 0.48], [-7.8, 4.35, 0.55], [-9.6, 4.65, 0.32], [-11.0, 4.45, 0.05]],
      r0: 0.58, r1: 0.07, segs: 26, rad: 10, f0: 0.28, f1: 0.88
    },
    {
      pts: [[-5.9, 3.68, 0.45], [-7.2, 4.65, 0.10], [-8.8, 5.15, -0.25]],
      r0: 0.30, r1: 0.06, segs: 16, rad: 8, f0: 0.45, f1: 0.86
    },
    // 4. 左上飞展大枝
    {
      pts: [[-3.55, 4.75, 0.08], [-5.2, 5.65, -0.15], [-7.2, 6.45, -0.28], [-9.2, 6.75, -0.15]],
      r0: 0.46, r1: 0.06, segs: 24, rad: 10, f0: 0.42, f1: 0.94
    },
    // 5. 顶冠冲天主枝（造就中央最高云片冠顶）
    {
      pts: [[-2.4, 5.75, -0.05], [-2.55, 6.95, -0.18], [-2.15, 7.95, -0.20], [-1.35, 8.55, -0.08]],
      r0: 0.48, r1: 0.07, segs: 20, rad: 10, f0: 0.52, f1: 0.98
    },
    {
      pts: [[-2.35, 6.85, -0.15], [-4.0, 7.55, 0.05], [-5.6, 7.65, 0.18]],
      r0: 0.26, r1: 0.05, segs: 14, rad: 8, f0: 0.65, f1: 0.95
    },
    // 6. 中右雄浑迎客大臂（悬垂右前景大宫灯 + 红梅 + 远右伸展）
    {
      pts: [[-2.95, 4.35, 0.28], [-0.8, 4.35, 0.52], [1.6, 4.85, 0.62], [4.2, 4.75, 0.58], [6.8, 4.25, 0.32], [9.5, 4.05, 0.05], [11.5, 4.25, -0.15]],
      r0: 0.64, r1: 0.06, segs: 36, rad: 11, f0: 0.34, f1: 0.96
    },
    // 右下副枝（挂中右红梅与小宫灯）
    {
      pts: [[1.9, 4.80, 0.58], [3.6, 5.35, 0.22], [5.8, 5.65, -0.15], [7.8, 5.45, -0.35]],
      r0: 0.34, r1: 0.06, segs: 20, rad: 9, f0: 0.56, f1: 0.94
    },
    // 7. 右上承月飞枝（精准托住镂空鎏金满月玉盘！）
    {
      pts: [[1.2, 6.65, -0.05], [3.4, 7.15, 0.02], [5.2, 7.75, 0.05], [6.5, 7.65, 0.02], [8.1, 7.55, -0.05]],
      r0: 0.38, r1: 0.05, segs: 24, rad: 9, f0: 0.62, f1: 1.0
    },
    {
      pts: [[3.5, 7.18, 0.02], [4.6, 8.05, -0.08], [5.4, 8.18, -0.05]],
      r0: 0.20, r1: 0.04, segs: 12, rad: 7, f0: 0.78, f1: 0.98
    },
    // 8. 中下小探枝（参考图树干右下方的小翠绿云片与宫灯）
    {
      pts: [[-2.65, 3.25, -0.25], [-1.35, 3.15, -0.58], [-0.15, 3.35, -0.75]],
      r0: 0.26, r1: 0.05, segs: 14, rad: 8, f0: 0.32, f1: 0.68
    },
    // 9. 背侧立体平衡枝（保证 360° 旋转观测丰满立体）
    {
      pts: [[-3.1, 4.4, -0.35], [-1.8, 5.3, -1.55], [0.5, 5.9, -2.15], [2.8, 5.7, -1.85]],
      r0: 0.36, r1: 0.06, segs: 18, rad: 8, f0: 0.42, f1: 0.88
    },
    {
      pts: [[-3.5, 3.8, -0.32], [-5.2, 4.5, -1.35], [-7.0, 4.9, -1.65]],
      r0: 0.32, r1: 0.06, segs: 16, rad: 8, f0: 0.38, f1: 0.82
    }
  ];

  for (const def of branchDefs) {
    const geo = buildTaperedBranchGeometry(
      def.pts, def.r0, def.r1, def.segs, def.rad, def.f0, def.f1, def.knarl ?? 0.08
    );
    disposables.push(geo);
    const mesh = new THREE.Mesh(geo, barkMat);
    woodGroup.add(mesh);
  }
  group.add(woodGroup);

  /* ---------- C. 14 片分层盆景青绿云片松冠（供 26,000 粒子精准采样） ---------- */
  const cloudPads: CloudPadSpec[] = [
    // 最高主云冠（中央偏左，微翘金尖）
    { cx: -2.0, cy: 8.65, cz: -0.15, rx: 3.15, ry: 0.92, rz: 1.75, tiltZ: 0.04, tipDir: 1, weight: 1.55 },
    // 左上宽幅云冠
    { cx: -6.4, cy: 7.25, cz: -0.12, rx: 3.55, ry: 0.88, rz: 1.65, tiltZ: -0.05, tipDir: -1, weight: 1.45 },
    // 左下迎风探云冠
    { cx: -8.6, cy: 5.15, cz: 0.25, rx: 3.25, ry: 0.82, rz: 1.55, tiltZ: -0.06, tipDir: -1, weight: 1.35 },
    // 最左梢端轻云
    { cx: -10.8, cy: 4.72, cz: 0.08, rx: 1.85, ry: 0.54, rz: 1.15, tiltZ: -0.04, tipDir: -1, weight: 0.72 },
    // 中央过渡主云片（连接顶冠与右侧）
    { cx: 0.85, cy: 7.45, cz: -0.08, rx: 2.95, ry: 0.86, rz: 1.65, tiltZ: 0.03, tipDir: 1, weight: 1.35 },
    // 中右主云片（大气横展）
    { cx: 3.4, cy: 6.45, cz: 0.22, rx: 3.15, ry: 0.82, rz: 1.55, tiltZ: -0.03, tipDir: 1, weight: 1.30 },
    // 右上托月小翠松垫（左托满月）
    { cx: 5.05, cy: 8.22, cz: -0.05, rx: 1.55, ry: 0.48, rz: 0.95, tiltZ: 0.06, tipDir: -1, weight: 0.65 },
    // 右上托月小翠松垫（右托满月 + 微翘金梢）
    { cx: 8.15, cy: 7.82, cz: -0.05, rx: 1.65, ry: 0.46, rz: 0.92, tiltZ: 0.05, tipDir: 1, weight: 0.68 },
    // 右侧中层云冠
    { cx: 6.85, cy: 5.75, cz: -0.18, rx: 2.85, ry: 0.76, rz: 1.45, tiltZ: 0.02, tipDir: 1, weight: 1.15 },
    // 远右飞檐松云（带金色上挑长尾）
    { cx: 10.2, cy: 4.55, cz: -0.05, rx: 2.65, ry: 0.68, rz: 1.32, tiltZ: 0.06, tipDir: 1, weight: 1.05 },
    // 树干右下方内嵌小翠云片（参考图标志性层次）
    { cx: -0.75, cy: 3.55, cz: -0.70, rx: 1.75, ry: 0.52, rz: 1.05, tiltZ: 0.02, tipDir: 1, weight: 0.65 },
    // 后方立体纵深云片（让 3D 旋转丰满如真松）
    { cx: 0.6, cy: 6.15, cz: -2.05, rx: 2.75, ry: 0.78, rz: 1.35, tiltZ: 0.0, tipDir: 0, weight: 0.95 },
    { cx: -5.8, cy: 5.15, cz: -1.55, rx: 2.25, ry: 0.68, rz: 1.22, tiltZ: 0.0, tipDir: 0, weight: 0.80 },
    { cx: 5.2, cy: 5.15, cz: -1.65, rx: 2.15, ry: 0.65, rz: 1.18, tiltZ: 0.0, tipDir: 0, weight: 0.75 }
  ];

  /* ---------- D. 枝桠间绯红傲雪寒梅花簇 ---------- */
  const plumClusters: PlumClusterSpec[] = [
    { cx: -7.5, cy: 4.65, cz: 0.65, r: 0.62 },
    { cx: -8.9, cy: 4.88, cz: 0.42, r: 0.52 },
    { cx: -10.2, cy: 4.85, cz: 0.15, r: 0.44 },
    { cx: -4.8, cy: 5.55, cz: 0.05, r: 0.48 },
    { cx: 2.3, cy: 5.15, cz: 0.62, r: 0.58 },
    { cx: 3.4, cy: 5.38, cz: 0.45, r: 0.50 },
    { cx: 4.1, cy: 7.45, cz: 0.12, r: 0.46 },
    { cx: 6.3, cy: 4.48, cz: 0.35, r: 0.55 },
    { cx: 7.4, cy: 4.35, cz: 0.25, r: 0.46 },
    { cx: -1.2, cy: 6.72, cz: 0.15, r: 0.45 }
  ];

  /* ---------- E. 22 盏真正 3D 雕花红金六角宫灯 ---------- */
  const lanternAnchors: LanternAnchor[] = [
    // 前景两盏核心大宫灯（左右呼应，完美复刻参考图视觉支点）
    { x: -7.65, y: 4.32, z: 0.78, scale: 1.16, cordLen: 0.55, phase: 0.2 },
    { x: 3.85, y: 4.72, z: 0.82, scale: 1.12, cordLen: 0.58, phase: 1.4 },
    // 中景四盏重点中宫灯
    { x: 0.65, y: 6.45, z: 0.35, scale: 0.86, cordLen: 0.48, phase: 2.1 },
    { x: -4.25, y: 6.85, z: 0.25, scale: 0.82, cordLen: 0.45, phase: 3.0 },
    { x: 7.65, y: 4.12, z: 0.38, scale: 0.74, cordLen: 0.62, phase: 0.9 },
    { x: -9.55, y: 4.42, z: 0.38, scale: 0.68, cordLen: 0.56, phase: 4.1 },
    // 远景与枝梢点缀小宫灯（营造丰富纵深）
    { x: -10.75, y: 4.35, z: 0.05, scale: 0.46, cordLen: 0.42, phase: 1.8 },
    { x: -6.15, y: 4.25, z: -0.35, scale: 0.52, cordLen: 0.52, phase: 2.7 },
    { x: -5.95, y: 6.55, z: -0.25, scale: 0.48, cordLen: 0.46, phase: 3.5 },
    { x: -7.65, y: 6.58, z: -0.32, scale: 0.50, cordLen: 0.44, phase: 4.6 },
    { x: -2.95, y: 7.15, z: -0.22, scale: 0.48, cordLen: 0.42, phase: 5.1 },
    { x: -0.95, y: 5.55, z: -0.55, scale: 0.46, cordLen: 0.50, phase: 0.6 },
    { x: -1.85, y: 3.45, z: -0.72, scale: 0.52, cordLen: 0.42, phase: 1.2 },
    { x: -0.45, y: 3.35, z: -0.68, scale: 0.44, cordLen: 0.48, phase: 2.4 },
    { x: -2.55, y: 3.35, z: -0.82, scale: 0.42, cordLen: 0.40, phase: 3.8 },
    { x: 2.35, y: 4.55, z: -0.42, scale: 0.48, cordLen: 0.52, phase: 4.2 },
    { x: 5.35, y: 4.35, z: -0.38, scale: 0.50, cordLen: 0.48, phase: 5.5 },
    { x: 9.75, y: 4.12, z: 0.12, scale: 0.56, cordLen: 0.52, phase: 0.4 },
    { x: 10.95, y: 4.15, z: -0.18, scale: 0.46, cordLen: 0.48, phase: 2.9 },
    // 背面空间补灯（360° 旋转观赏也有华灯）
    { x: 1.55, y: 5.75, z: -1.95, scale: 0.64, cordLen: 0.48, phase: 1.9 },
    { x: -5.45, y: 4.75, z: -1.55, scale: 0.60, cordLen: 0.48, phase: 3.3 },
    { x: 5.15, y: 5.15, z: -1.65, scale: 0.56, cordLen: 0.50, phase: 4.8 }
  ];

  const lanternPanelTex = makeLanternPanelTexture();
  disposables.push(lanternPanelTex);

  // 共享几何体（极大降低显存与 draw call 负担）
  const cordGeo = new THREE.CylinderGeometry(0.012, 0.012, 1.0, 5);
  const roofGeo = new THREE.ConeGeometry(0.46, 0.24, 6);
  const rimGeo = new THREE.CylinderGeometry(0.42, 0.44, 0.06, 6);
  const bodyGeo = new THREE.CylinderGeometry(0.37, 0.31, 0.72, 6, 1, false);
  const baseGeo = new THREE.CylinderGeometry(0.32, 0.22, 0.13, 6);
  const beadGeo = new THREE.SphereGeometry(0.068, 8, 8);
  const tasselGeo = new THREE.CylinderGeometry(0.022, 0.058, 0.74, 7);
  disposables.push(cordGeo, roofGeo, rimGeo, bodyGeo, baseGeo, beadGeo, tasselGeo);

  const goldMat = new THREE.MeshBasicMaterial({ color: 0xc99238, transparent: true, opacity: 1 });
  const lanternBodyMat = new THREE.MeshBasicMaterial({
    map: lanternPanelTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.98
  });
  const tasselMat = new THREE.MeshBasicMaterial({ color: 0xb81814, transparent: true, opacity: 0.96 });
  const lanternGlowMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xff4c1a,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.34
  });
  disposables.push(goldMat, lanternBodyMat, tasselMat, lanternGlowMat);

  const lanternGroup = new THREE.Group();
  lanternGroup.name = 'palaceLanterns';

  const lanternPivots: Array<{
    pivot: THREE.Group;
    tasselPivot: THREE.Group;
    glow: THREE.Sprite;
    phase: number;
    baseScale: number;
    x: number;
  }> = [];

  for (const a of lanternAnchors) {
    const pivot = new THREE.Group();
    pivot.position.set(a.x, a.y, a.z);
    const sc = a.scale;

    // 悬绳
    const cord = new THREE.Mesh(cordGeo, goldMat);
    cord.scale.set(sc, a.cordLen, sc);
    cord.position.y = -a.cordLen * 0.5;
    pivot.add(cord);

    const lanternBodyGroup = new THREE.Group();
    lanternBodyGroup.position.y = -a.cordLen;
    lanternBodyGroup.scale.setScalar(sc);

    // 六角鎏金翘檐灯顶
    const roof = new THREE.Mesh(roofGeo, goldMat);
    roof.position.y = -0.10;
    lanternBodyGroup.add(roof);

    const topRim = new THREE.Mesh(rimGeo, goldMat);
    topRim.position.y = -0.23;
    lanternBodyGroup.add(topRim);

    // 透光六角红纱窗格灯身
    const body = new THREE.Mesh(bodyGeo, lanternBodyMat);
    body.position.y = -0.60;
    lanternBodyGroup.add(body);

    // 底部鎏金莲托
    const base = new THREE.Mesh(baseGeo, goldMat);
    base.position.y = -1.01;
    lanternBodyGroup.add(base);

    // 暖烛外晕（紧致暖红微晕，不糊住窗格雕刻）
    const glow = new THREE.Sprite(lanternGlowMat.clone());
    disposables.push(glow.material);
    glow.position.set(0, -0.58, 0);
    glow.scale.set(1.65, 1.65, 1);
    lanternBodyGroup.add(glow);

    // 独立摇摆的朱红长流苏
    const tasselPivot = new THREE.Group();
    tasselPivot.position.y = -1.08;
    const bead = new THREE.Mesh(beadGeo, goldMat);
    bead.position.y = -0.04;
    tasselPivot.add(bead);
    const tassel = new THREE.Mesh(tasselGeo, tasselMat);
    tassel.position.y = -0.44;
    tasselPivot.add(tassel);
    lanternBodyGroup.add(tasselPivot);

    pivot.add(lanternBodyGroup);
    lanternGroup.add(pivot);
    lanternPivots.push({ pivot, tasselPivot, glow, phase: a.phase, baseScale: sc, x: a.x });
  }
  group.add(lanternGroup);

  /* ---------- F. 半透明青金祥云轻纱绸带（丝滑绕树、剔透不抢戏） ---------- */
  const ribbonPts: [number, number, number][] = [
    [-1.4, 5.75, -0.65],
    [-3.65, 5.10, 0.65],
    [-4.95, 3.85, 1.18],
    [-3.65, 2.45, 1.48],
    [-0.75, 2.02, 1.38],
    [1.85, 2.75, 1.16],
    [4.55, 1.85, 1.02],
    [7.25, 2.55, 0.62],
    [9.35, 2.75, 0.20]
  ];
  const ribbonGeo = buildSilkRibbonGeometry(ribbonPts, 160);
  disposables.push(ribbonGeo);

  const ribbonUniforms = {
    uTime: { value: 0 },
    uFlowPhase: { value: 0 },
    uRibbonA: { value: new THREE.Color(0x0c4a46) },
    uRibbonB: { value: new THREE.Color(0x289486) },
    uRibbonGold: { value: new THREE.Color(0xecc268) },
    uAura: { value: 0 },
    uOpacity: { value: 1 }
  };

  const ribbonMat = new THREE.ShaderMaterial({
    uniforms: ribbonUniforms,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uTime, uAura;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float sway = sin(uv.x * 10.0 - uTime * (1.25 + uAura * 1.2)) * (0.11 + uAura * 0.10) * sin(uv.x * 3.14159);
        p.y += sway;
        p.z += cos(uv.x * 8.0 - uTime * 1.0) * 0.08 * sin(uv.x * 3.14159);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uFlowPhase, uAura, uOpacity;
      uniform vec3 uRibbonA, uRibbonB, uRibbonGold;
      varying vec2 vUv;

      void main() {
        float u = vUv.x;
        float v = vUv.y;
        float edgeDist = min(v, 1.0 - v);
        // 纤细描金滚边
        float goldTrim = smoothstep(0.085, 0.018, edgeDist);
        // 宋代暗青玉纱半透褶皱
        float silkWave = 0.5 + 0.5 * sin(u * 16.0 - uFlowPhase * 1.2 + v * 3.5);
        // 细金祥云卷草暗纹
        float cu = u * 18.0 - uFlowPhase * 0.75;
        float cv = (v - 0.5) * 4.4;
        float cloud1 = sin(cu * 2.0 + sin(cv * 2.4)) * cos(cv * 2.8 - sin(cu));
        float cloudLine = smoothstep(0.80, 0.94, abs(cloud1)) * smoothstep(0.10, 0.25, edgeDist);

        float endFade = smoothstep(0.0, 0.08, u) * smoothstep(1.0, 0.90, u);

        vec3 baseCol = mix(uRibbonA, uRibbonB, 0.28 + 0.58 * silkWave);
        vec3 col = baseCol * (0.68 + 0.30 * silkWave)
                 + uRibbonGold * (goldTrim * (0.85 + uAura * 0.45) + cloudLine * (0.58 + uAura * 0.55));
        float alpha = (0.28 + goldTrim * 0.44 + cloudLine * 0.26 + silkWave * 0.08) * endFade * uOpacity;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.76));
      }
    `
  });
  disposables.push(ribbonMat);

  const ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
  ribbonMesh.name = 'silkRibbon';
  ribbonMesh.renderOrder = 3;
  group.add(ribbonMesh);

  /* ---------- F2. 丰厚盆景青绿云松内芯（赋予松冠厚重翡翠质感，与 26,000 粒子松针水乳交融） ---------- */
  const foliageUniforms = {
    uTime: { value: 0 },
    uDark: { value: new THREE.Color(0x031a15) },
    uMid: { value: new THREE.Color(0x13826d) },
    uTop: { value: new THREE.Color(0x42cca8) },
    uGold: { value: new THREE.Color(0xf7cf72) },
    uAura: { value: 0 },
    uOpacity: { value: 1 }
  };
  const foliageMat = new THREE.ShaderMaterial({
    uniforms: foliageUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vLocal;
      varying vec3 vWorld;
      void main() {
        vec3 p = position;
        // 压平云片底面、顶部隆起不规则盆景松针团簇（打破椭球平滑感）
        if (p.y < -0.08) p.y = -0.08 + (p.y + 0.08) * 0.36;
        vec4 wp0 = modelMatrix * vec4(p, 1.0);
        float bump = sin(wp0.x * 2.4 + wp0.z * 2.1) * cos(wp0.y * 4.5 - wp0.x * 1.7) * 0.22
                   + sin(wp0.x * 5.8 - wp0.z * 4.9) * 0.11;
        p += normal * bump * (0.45 + 0.55 * smoothstep(-0.2, 0.7, p.y));
        vLocal = p;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uAura, uOpacity;
      uniform vec3 uDark, uMid, uTop, uGold;
      varying vec3 vNormal;
      varying vec3 vLocal;
      varying vec3 vWorld;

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
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 3; i++) { v += a * noise(p); p *= 2.15; a *= 0.48; }
        return v;
      }

      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(cameraPosition - vWorld);
        // 高频松针簇肌理，让云片轮廓碎化为自然茸密松叶
        float fine = fbm(vWorld.xy * 6.5 + vWorld.z * 2.4);
        float clump = fbm(vWorld.xz * 3.2 + vWorld.y * 1.8);
        float tex = fine * 0.58 + clump * 0.42;

        float topMask = smoothstep(-0.22, 0.82, N.y + (clump - 0.5) * 0.35);
        float ndv = max(0.0, dot(N, V));
        // 以高频松针噪声羽化边缘，彻底消除规则圆弧边线
        float edgeCut = ndv + (fine - 0.46) * 0.68 + (clump - 0.5) * 0.28;
        float softEdge = smoothstep(0.18, 0.66, edgeCut);
        if (softEdge < 0.04) discard;

        vec3 col = mix(uDark * 0.85, uMid, clamp(topMask * 0.82 + tex * 0.36, 0.0, 1.0));
        col = mix(col, uTop, smoothstep(0.56, 0.94, topMask) * (0.42 + 0.58 * fine));
        float goldDust = smoothstep(0.66, 0.95, topMask) * smoothstep(0.48, 0.80, fine);
        col += uGold * (goldDust * (0.42 + uAura * 0.38));

        float alpha = softEdge * (0.48 + 0.32 * topMask) * uOpacity;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.84));
      }
    `
  });
  disposables.push(foliageMat);

  const foliageCoreGeo = new THREE.SphereGeometry(1, 24, 16);
  disposables.push(foliageCoreGeo);
  const foliageGroup = new THREE.Group();
  foliageGroup.name = 'pineFoliageCore';
  for (let pi = 0; pi < cloudPads.length; pi++) {
    const pad = cloudPads[pi];
    // 6 簇错落重叠的异形松团，勾勒古松云片高低参差的自然层次
    const offsets: [number, number, number, number, number][] = [
      [-0.58, -0.08, 0.08, 0.44, 0.62],
      [-0.28, 0.14, -0.06, 0.52, 0.82],
      [0.02, 0.22, 0.06, 0.50, 0.88],
      [0.30, 0.10, -0.05, 0.50, 0.78],
      [0.58, -0.06, 0.04, 0.42, 0.60],
      [-0.04, -0.04, -0.18, 0.62, 0.66]
    ];
    for (const [ox, oy, oz, sx, sy] of offsets) {
      const m = new THREE.Mesh(foliageCoreGeo, foliageMat);
      m.position.set(pad.cx + ox * pad.rx, pad.cy + oy * pad.ry, pad.cz + oz * pad.rz);
      m.scale.set(pad.rx * sx, pad.ry * sy, pad.rz * 0.72);
      m.rotation.z = pad.tiltZ;
      m.renderOrder = 1;
      foliageGroup.add(m);
    }
  }
  group.add(foliageGroup);

  /* ---------- G. 右上枝梢承托的镂空鎏金满月玉盘 ---------- */
  const moonGroup = new THREE.Group();
  moonGroup.name = 'moonDisc';
  moonGroup.position.set(6.45, 8.95, -0.05);

  const moonTex = makeMoonTexture();
  const filigreeTex = makeFiligreeRingTexture();
  disposables.push(moonTex, filigreeTex);

  // 月轮外晕（克制温润，不淹没月海桂影）
  const moonHaloMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xf2c874,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0.25
  });
  disposables.push(moonHaloMat);
  const moonHalo = new THREE.Sprite(moonHaloMat);
  moonHalo.scale.set(4.1, 4.1, 1);
  moonGroup.add(moonHalo);

  // 写实满月玉盘
  const moonDiskGeo = new THREE.PlaneGeometry(2.15, 2.15);
  const moonDiskMat = new THREE.MeshBasicMaterial({
    map: moonTex,
    color: 0xe6d4b5,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  disposables.push(moonDiskGeo, moonDiskMat);
  const moonDisk = new THREE.Mesh(moonDiskGeo, moonDiskMat);
  moonDisk.renderOrder = 2;
  moonGroup.add(moonDisk);

  // 镂空鎏金祥云月轮（缓慢流转）
  const filigreeGeo = new THREE.PlaneGeometry(3.04, 3.04);
  const filigreeMat = new THREE.MeshBasicMaterial({
    map: filigreeTex,
    color: 0xe8c474,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  disposables.push(filigreeGeo, filigreeMat);
  const filigreeRing = new THREE.Mesh(filigreeGeo, filigreeMat);
  filigreeRing.position.z = 0.04;
  filigreeRing.renderOrder = 3;
  moonGroup.add(filigreeRing);

  group.add(moonGroup);

  /* ---------- 控制接口 ---------- */
  let flowAccum = 0;

  function setThemeColors(c: PineThemeColors & { foA?: THREE.Color; foB?: THREE.Color; foC?: THREE.Color }) {
    barkUniforms.uBarkDark.value.copy(c.barkDark);
    barkUniforms.uBarkMid.value.copy(c.barkMid);
    barkUniforms.uGoldVein.value.copy(c.goldVein);
    // 沉稳古铜金灯顶（防止过曝成纯白）
    goldMat.color.copy(c.lanternGold).multiplyScalar(0.82);
    tasselMat.color.copy(c.tassel);
    lanternBodyMat.color.copy(c.lanternBody).lerp(new THREE.Color(0xffffff), 0.56);
    for (const lp of lanternPivots) {
      lp.glow.material.color.copy(c.lanternBody).lerp(c.lanternCore, 0.25);
    }
    ribbonUniforms.uRibbonA.value.copy(c.ribbonA).multiplyScalar(0.75);
    ribbonUniforms.uRibbonB.value.copy(c.ribbonB).multiplyScalar(0.72);
    ribbonUniforms.uRibbonGold.value.copy(c.ribbonGold);
    if (c.foA) foliageUniforms.uDark.value.copy(c.foA);
    if (c.foB) foliageUniforms.uMid.value.copy(c.foB).multiplyScalar(0.82);
    if (c.foB && c.foC) foliageUniforms.uTop.value.copy(c.foB).lerp(c.foC, 0.48);
    foliageUniforms.uGold.value.copy(c.goldVein);
    moonHaloMat.color.copy(c.moonGlow);
    filigreeMat.color.copy(c.ribbonGold).lerp(new THREE.Color(0xebd8b0), 0.28);
  }

  function update(time: number, dt: number, opts: {
    breeze: number;
    auraPulse: number;
    lanternBoost: number;
    ribbonSpeed: number;
    opacity: number;
    treeRotY?: number;
  }) {
    barkUniforms.uTime.value = time;
    barkUniforms.uAuraPulse.value = opts.auraPulse;
    barkUniforms.uOpacity.value = opts.opacity;
    foliageUniforms.uTime.value = time;
    foliageUniforms.uAura.value = opts.auraPulse;
    foliageUniforms.uOpacity.value = opts.opacity;

    flowAccum += dt * (1.0 + opts.ribbonSpeed * 2.2);
    ribbonUniforms.uTime.value = time;
    ribbonUniforms.uFlowPhase.value = flowAccum;
    ribbonUniforms.uAura.value = opts.auraPulse;
    ribbonUniforms.uOpacity.value = opts.opacity;

    goldMat.opacity = opts.opacity;
    lanternBodyMat.opacity = 0.98 * opts.opacity;
    tasselMat.opacity = 0.96 * opts.opacity;
    moonDiskMat.opacity = opts.opacity;
    filigreeMat.opacity = opts.opacity;
    moonHaloMat.opacity = (0.24 + 0.05 * Math.sin(time * 1.4) + opts.auraPulse * 0.14) * opts.opacity;

    // 满月玉盘始终面向观者，镂空鎏金月轮优雅慢转
    moonGroup.rotation.y = -(opts.treeRotY ?? 0);
    filigreeRing.rotation.z = time * (0.06 + opts.auraPulse * 0.14);

    // 22 盏宫灯与长流苏微风轻摆 + 顺序点亮波纹
    const swayBase = 0.025 + opts.breeze * 0.075;
    for (const lp of lanternPivots) {
      const sway = Math.sin(time * (1.55 + opts.breeze * 0.9) + lp.phase) * swayBase;
      lp.pivot.rotation.z = sway;
      lp.pivot.rotation.x = Math.cos(time * 1.15 + lp.phase * 1.3) * swayBase * 0.45;
      lp.tasselPivot.rotation.z = Math.sin(time * (2.2 + opts.breeze * 1.2) + lp.phase - 0.8) * (swayBase * 1.65);

      const wave = 0.5 + 0.5 * Math.sin(time * 3.8 - lp.x * 0.35);
      const flick = 0.88 + 0.12 * Math.sin(time * 5.2 + lp.phase * 3.0);
      const boost = 1.0 + opts.lanternBoost * (0.55 + 0.45 * wave);
      lp.glow.material.opacity = Math.min(0.75, 0.34 * flick * boost * opts.opacity);
      const gs = 1.65 * (0.95 + 0.10 * flick) * (1.0 + opts.lanternBoost * 0.22);
      lp.glow.scale.set(gs, gs, 1);
    }
  }

  function dispose() {
    for (const d of disposables) d.dispose();
  }

  return { group, cloudPads, plumClusters, lanternAnchors, setThemeColors, update, dispose };
}
