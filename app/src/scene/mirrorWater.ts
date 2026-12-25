import * as THREE from 'three';

export interface MirrorWaterHandle {
  mesh: THREE.Mesh;
  renderReflection(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera): void;
  setTheme(waterTint: THREE.Color, shimmerTint: THREE.Color): void;
  update(time: number, breeze: number): void;
  resize(width: number, height: number): void;
  dispose(): void;
}

/**
 * 实时玄墨镜面水波倒影池（Planar Reflection + 各向异性水平水波扰动）
 * 还原参考图底部：暗黑如墨的水面上，宫灯红金光柱、青绿松冠、盘根与满月随水纹拉长摇曳。
 */
export function createMirrorWater(width: number, height: number, lowPerf: boolean): MirrorWaterHandle {
  const scale = lowPerf ? 0.38 : 0.52;
  const rt = new THREE.WebGLRenderTarget(
    Math.max(256, Math.round(width * scale)),
    Math.max(192, Math.round(height * scale)),
    {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      depthBuffer: true
    }
  );

  const reflectCam = new THREE.PerspectiveCamera();
  const textureMatrix = new THREE.Matrix4();
  const biasMatrix = new THREE.Matrix4().set(
    0.5, 0.0, 0.0, 0.5,
    0.0, 0.5, 0.0, 0.5,
    0.0, 0.0, 0.5, 0.5,
    0.0, 0.0, 0.0, 1.0
  );

  const uniforms = {
    uReflectMap: { value: rt.texture },
    uTexMatrix: { value: textureMatrix },
    uTime: { value: 0 },
    uBreeze: { value: 0 },
    uWaterTint: { value: new THREE.Color(0x03080a) },
    uShimmerTint: { value: new THREE.Color(0xdcb468) }
  };

  const geo = new THREE.PlaneGeometry(140, 96);
  geo.rotateX(-Math.PI / 2);

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: true,
    vertexShader: /* glsl */ `
      uniform mat4 uTexMatrix;
      varying vec4 vProjUv;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vProjUv = uTexMatrix * wp;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uReflectMap;
      uniform float uTime, uBreeze;
      uniform vec3 uWaterTint, uShimmerTint;
      varying vec4 vProjUv;
      varying vec3 vWorldPos;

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

      void main() {
        vec2 uv = vProjUv.xy / max(0.0001, vProjUv.w);
        vec2 wp = vWorldPos.xz;
        float dist = length(wp);

        // 水平细密水纹（各向异性拉伸，把红金宫灯拉成参考图那样修长的光柱）
        float spd = 1.0 + uBreeze * 1.4;
        float w1 = sin(wp.y * 6.4 - uTime * 2.1 * spd + sin(wp.x * 0.85) * 1.1);
        float w2 = sin(wp.y * 15.0 + uTime * 3.0 * spd + wp.x * 1.6);
        float w3 = noise(vec2(wp.x * 0.72, wp.y * 4.2 - uTime * 0.85 * spd)) * 2.0 - 1.0;

        float amp = 0.0052 + 0.0046 * uBreeze;
        vec2 ripple = vec2(
          (w1 * 0.55 + w2 * 0.25 + w3 * 0.4) * amp * 1.35,
          (w1 * 0.45 + w2 * 0.55 + w3 * 0.6) * amp * 3.8
        );

        // 四点纵向拉丝采光：精准还原参考图红金灯影拉长摇曳的镜面波光
        vec2 ruv0 = clamp(uv + ripple, vec2(0.002), vec2(0.998));
        vec2 ruv1 = clamp(uv + ripple * 1.55 + vec2(0.0, 0.015), vec2(0.002), vec2(0.998));
        vec2 ruv2 = clamp(uv + ripple * 0.70 - vec2(0.0, 0.012), vec2(0.002), vec2(0.998));
        vec2 ruv3 = clamp(uv + ripple * 2.10 + vec2(0.0, 0.032), vec2(0.002), vec2(0.998));
        vec3 refl = (
          texture2D(uReflectMap, ruv0).rgb * 0.44 +
          texture2D(uReflectMap, ruv1).rgb * 0.25 +
          texture2D(uReflectMap, ruv2).rgb * 0.17 +
          texture2D(uReflectMap, ruv3).rgb * 0.14
        );

        // 水平暗黑水波明暗切纹（纯粹水平水纹，无生硬圆环）
        float scan = 0.54 + 0.46 * smoothstep(-0.34, 0.62, w1 * 0.56 + w2 * 0.44);
        float nearFade = smoothstep(56.0, 4.0, dist);
        // 盘根落水处柔和的横波微金倒影
        float rootBand = exp(-pow((wp.x + 3.4) * 0.22, 2.0) - pow(wp.y * 0.35, 2.0)) *
          (0.5 + 0.5 * sin(wp.y * 10.5 - uTime * 1.4));

        vec3 col = uWaterTint * 0.68 + refl * scan * (0.98 * nearFade);
        col += uShimmerTint * rootBand * 0.06 * nearFade;

        // 微弱水面掠射细波高光
        float spec = pow(max(0.0, w1 * 0.5 + w2 * 0.5), 12.0) * smoothstep(28.0, 2.0, dist) * 0.06;
        col += uShimmerTint * spec;

        float edgeAlpha = smoothstep(60.0, 22.0, dist);
        gl_FragColor = vec4(col, clamp(0.96 * edgeAlpha, 0.0, 0.98));
      }
    `
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'ground';
  mesh.position.set(0, 0.0, 0);
  mesh.renderOrder = 0;

  const mirrorLook = new THREE.Vector3();
  const forward = new THREE.Vector3();

  function renderReflection(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    if (!mesh.visible) return;
    reflectCam.fov = camera.fov;
    reflectCam.aspect = camera.aspect;
    reflectCam.near = camera.near;
    reflectCam.far = camera.far;
    reflectCam.updateProjectionMatrix();

    // 沿 y = 0 水平面镜像相机位置与朝向
    reflectCam.position.set(camera.position.x, -camera.position.y, camera.position.z);
    camera.getWorldDirection(forward);
    mirrorLook.set(
      camera.position.x + forward.x * 20,
      -(camera.position.y + forward.y * 20),
      camera.position.z + forward.z * 20
    );
    reflectCam.up.set(0, 1, 0);
    reflectCam.lookAt(mirrorLook);
    reflectCam.updateMatrixWorld(true);

    textureMatrix.copy(biasMatrix);
    textureMatrix.multiply(reflectCam.projectionMatrix);
    textureMatrix.multiply(reflectCam.matrixWorldInverse);

    const prevTarget = renderer.getRenderTarget();
    const prevAutoClear = renderer.autoClear;
    mesh.visible = false;
    renderer.setRenderTarget(rt);
    renderer.autoClear = true;
    renderer.clear();
    renderer.render(scene, reflectCam);
    renderer.setRenderTarget(prevTarget);
    renderer.autoClear = prevAutoClear;
    mesh.visible = true;
  }

  function setTheme(waterTint: THREE.Color, shimmerTint: THREE.Color) {
    uniforms.uWaterTint.value.copy(waterTint);
    uniforms.uShimmerTint.value.copy(shimmerTint);
  }

  function update(time: number, breeze: number) {
    uniforms.uTime.value = time;
    uniforms.uBreeze.value = breeze;
  }

  function resize(w: number, h: number) {
    rt.setSize(
      Math.max(256, Math.round(w * scale)),
      Math.max(192, Math.round(h * scale))
    );
  }

  function dispose() {
    rt.dispose();
    geo.dispose();
    mat.dispose();
  }

  return { mesh, renderReflection, setTheme, update, resize, dispose };
}
