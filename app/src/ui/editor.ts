/**
 * 玄墨鎏金工坊抽屉：创作工具 / 色盘 / 东方意境 / 粒子调参 / 力场 / 照片 / 图层 / 预设 / 导出
 * 仅通过 window.__aurora 语义 API 操作场景，移动端自动隐藏摄像头输入模块。
 */
import './editor.css';
import type { AuroraApi, ThemeKey, ShapeKey, FieldMode, TuneState } from '../types/aurora';
import { parsePreset } from '../core/presets';

const api = (): AuroraApi => window.__aurora as AuroraApi;

const THEME_LABEL: Record<ThemeKey, string> = {
  landscape: '千里江山', cinnabar: '朱砂鎏金', celadon: '青花月白', peach: '桃夭春风', guochao: '赛博国潮'
};

const TUNE_META: { key: keyof TuneState; label: string; min: number; max: number; step: number }[] = [
  { key: 'count', label: '粒子数量', min: 6000, max: 40000, step: 500 },
  { key: 'speed', label: '流动速度', min: 0.2, max: 2.4, step: 0.05 },
  { key: 'bright', label: '亮度', min: 0.4, max: 2, step: 0.05 },
  { key: 'contrast', label: '对比度', min: 0.6, max: 1.8, step: 0.02 },
  { key: 'size', label: '粒子大小', min: 0.5, max: 2, step: 0.05 },
  { key: 'glow', label: '辉光强度', min: 0, max: 1.4, step: 0.05 },
  { key: 'photoSize', label: '照片尺寸', min: 0.5, max: 2, step: 0.05 },
  { key: 'photoOpacity', label: '照片透明度', min: 0.2, max: 1, step: 0.02 }
];

const LAYER_META: { key: string; label: string }[] = [
  { key: 'tree', label: '松云粒子' },
  { key: 'wood', label: '苍松虬干' },
  { key: 'palaceLanterns', label: '雕花宫灯' },
  { key: 'silkRibbon', label: '青金绸带' },
  { key: 'moon', label: '镂空满月' },
  { key: 'skyBlessing', label: '凌空吉语' },
  { key: 'ground', label: '镜面水影' },
  { key: 'lanterns', label: '祈福天灯' },
  { key: 'snow', label: '瑞雪落梅' },
  { key: 'aurora', label: '宋画远山' },
  { key: 'sky', label: '夜空微星' },
  { key: 'photos', label: '照片星球' },
  { key: 'ink', label: '3D 笔迹' },
  { key: 'fireworks', label: '夜空烟花' }
];

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, html?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}

let root: HTMLElement;
let toastEl: HTMLElement;
let toastTimer = 0;

function toast(msg: string) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 2200);
}

function section(title: string, sub?: string, extraClass?: string) {
  const s = el('section', 'edSec' + (extraClass ? ' ' + extraClass : ''));
  s.appendChild(el('div', 'edSecHead', `<span>${title}</span>${sub ? `<em>${sub}</em>` : ''}`));
  const body = el('div', 'edSecBody');
  s.appendChild(body);
  return { sec: s, body };
}

export function mountEditor() {
  const A = api();
  if (!A) return;

  root = el('aside');
  root.id = 'editorPanel';
  root.innerHTML = `
    <header class="edHead">
      <div>
        <h2>ORIENTAL PINE STUDIO</h2>
        <p>松灯映月工坊 · V4.0</p>
      </div>
      <button class="edClose" data-act="close" title="关闭">✕</button>
    </header>
    <div class="edBody"></div>
    <footer class="edFoot">
      <span data-hud="fps">-- fps</span>
      <span data-hud="count">--</span>
      <span data-hud="gpu">--</span>
      <span data-hud="src">${A.isMobile ? '触控' : '鼠标'}</span>
    </footer>`;
  document.body.appendChild(root);

  toastEl = el('div', 'edToast');
  document.body.appendChild(toastEl);

  const body = root.querySelector('.edBody') as HTMLElement;

  /* ---------- 创作工具（收拢原顶栏次要按钮，保持主画面极简） ---------- */
  const toolSec = section('画境工具', 'TOOLS');
  const toolRow = el('div', 'edRow edRowBtns');
  toolRow.innerHTML = `
    <button class="edBtn" data-act="brush">3D 粒子画笔</button>
    <button class="edBtn" data-act="demo">环绕演示</button>
    <button class="edBtn" data-act="wish">祈福许愿</button>
    <button class="edBtn" data-act="share">复制分享</button>`;
  toolSec.body.appendChild(toolRow);
  body.appendChild(toolSec.sec);

  /* ---------- 东方色盘 ---------- */
  const thSec = section('东方色盘', 'PALETTE');
  const thRow = el('div', 'edChips');
  (A.themes || []).forEach((k: ThemeKey) => {
    const b = el('button', 'edChip', THEME_LABEL[k] || k);
    b.dataset.edtheme = k;
    thRow.appendChild(b);
  });
  thSec.body.appendChild(thRow);
  body.appendChild(thSec.sec);

  /* ---------- 意境招景 ---------- */
  const shSec = section('意境招景', 'ATMOSPHERE');
  const shRow = el('div', 'edChips');
  (A.shapes || []).forEach((k: ShapeKey) => {
    const b = el('button', 'edChip', A.shapeLabels?.[k] || k);
    b.dataset.edshape = k;
    shRow.appendChild(b);
  });
  shSec.body.appendChild(shRow);
  shSec.body.appendChild(el('p', 'edHint', '迎客苍松始终端立水畔，切换意境可招引清风、祈愿天灯、漫天落梅、盘根金脉与凌空吉语。'));
  body.appendChild(shSec.sec);

  /* ---------- 输入源（移动端自动隐藏，不展示摄像头入口） ---------- */
  const inSec = section('交互输入', 'INPUT', 'edInputSec');
  const inRow = el('div', 'edRow edRowBtns');
  inRow.innerHTML = `
    <button class="edBtn" data-src="pointer">鼠标交互</button>
    <button class="edBtn" data-src="camera">摄像头手势</button>`;
  inSec.body.appendChild(inRow);
  inSec.body.appendChild(el('p', 'edHint', '桌面端可开摄像头用手势招景；不开摄像头时鼠标移动即可拂动松尘。'));
  const camStat = el('p', 'edHint edCamStat', '');
  inSec.body.appendChild(camStat);
  body.appendChild(inSec.sec);

  /* ---------- 粒子与辉光 ---------- */
  const tnSec = section('粒子与辉光', 'PARTICLES');
  const sliders: Record<string, HTMLInputElement> = {};
  TUNE_META.forEach(m => {
    const row = el('div', 'edSlider');
    row.innerHTML = `<label>${m.label}</label>`;
    const rng = el('input');
    rng.type = 'range';
    rng.min = String(m.min); rng.max = String(m.max); rng.step = String(m.step);
    rng.dataset.tune = m.key;
    const out = el('span', 'edVal', '');
    out.dataset.out = m.key;
    row.appendChild(rng); row.appendChild(out);
    sliders[m.key] = rng;
    tnSec.body.appendChild(row);
  });
  const tnBtns = el('div', 'edRow edRowBtns');
  tnBtns.innerHTML = `<button class="edBtn" data-act="resetTune">恢复默认粒子参数</button>`;
  tnSec.body.appendChild(tnBtns);
  body.appendChild(tnSec.sec);

  /* ---------- 力场 ---------- */
  const fdSec = section('松风力场', 'FORCE FIELD');
  const fdRow = el('div', 'edChips');
  ['关', '排斥', '吸引', '涡旋'].forEach((label, i) => {
    const b = el('button', 'edChip', label);
    b.dataset.edfield = String(i);
    fdRow.appendChild(b);
  });
  fdSec.body.appendChild(fdRow);
  const fdPower = el('div', 'edSlider');
  fdPower.innerHTML = `<label>力场强度</label>`;
  const fdRng = el('input');
  fdRng.type = 'range'; fdRng.min = '0'; fdRng.max = '2'; fdRng.step = '0.02'; fdRng.dataset.fieldPower = '1';
  const fdOut = el('span', 'edVal', '1.00');
  fdPower.appendChild(fdRng); fdPower.appendChild(fdOut);
  fdSec.body.appendChild(fdPower);
  const fdBtns = el('div', 'edRow edRowBtns');
  fdBtns.innerHTML = `<button class="edBtn" data-act="pulse">脉冲冲击波</button><button class="edBtn" data-act="fieldSim">演示动效</button>`;
  fdSec.body.appendChild(fdBtns);
  body.appendChild(fdSec.sec);

  /* ---------- 照片挂件 ---------- */
  const phSec = section('3D 照片挂树', '3D PHOTO ORNAMENTS');
  const phGrid = el('div', 'edPhotos');
  phSec.body.appendChild(phGrid);
  const phBtns = el('div', 'edRow edRowBtns');
  phBtns.innerHTML = `<button class="edBtn" data-act="addPhoto">上传照片</button>
    <button class="edBtn" data-act="demoPhoto">示例挂件</button>
    <button class="edBtn" data-act="openPhotoStudio">3D 挂饰设置</button>`;
  phSec.body.appendChild(phBtns);
  const phInput = el('input');
  phInput.type = 'file'; phInput.accept = 'image/*'; phInput.multiple = true;
  phInput.style.display = 'none';
  phSec.body.appendChild(phInput);
  body.appendChild(phSec.sec);

  /* ---------- 层级可见性 ---------- */
  const lySec = section('图层可见性', 'LAYERS');
  const lyWrap = el('div', 'edLayers');
  LAYER_META.forEach(m => {
    const lab = el('label', 'edLayer');
    lab.innerHTML = `<input type="checkbox" data-layer="${m.key}" checked><span>${m.label}</span>`;
    lyWrap.appendChild(lab);
  });
  lySec.body.appendChild(lyWrap);
  body.appendChild(lySec.sec);

  /* ---------- 渲染后端 ---------- */
  const beSec = section('渲染后端', 'GPU BACKEND');
  const beRow = el('div', 'edChips');
  [['auto', '自动'], ['webgl', 'WebGL 着色器'], ['webgpu', 'WebGPU ping-pong']].forEach(([k, label]) => {
    const b = el('button', 'edChip', label);
    b.dataset.edbackend = k;
    beRow.appendChild(b);
  });
  beSec.body.appendChild(beRow);
  const beStat = el('p', 'edHint', '');
  beSec.body.appendChild(beStat);
  body.appendChild(beSec.sec);

  /* ---------- 预设 ---------- */
  const psSec = section('场景预设', 'PRESET');
  const psBtns = el('div', 'edRow edRowBtns');
  psBtns.innerHTML = `
    <button class="edBtn" data-act="savePreset">保存当前</button>
    <button class="edBtn" data-act="loadPreset">载入预设</button>
    <button class="edBtn" data-act="exportPreset">导出 JSON</button>
    <button class="edBtn" data-act="importPreset">导入 JSON</button>`;
  psSec.body.appendChild(psBtns);
  const psInput = el('input');
  psInput.type = 'file'; psInput.accept = '.json,application/json';
  psInput.style.display = 'none';
  psSec.body.appendChild(psInput);
  const psCode = el('textarea', 'edJson') as HTMLTextAreaElement;
  psCode.placeholder = '当前画境配置会显示在这里，也可粘入 JSON 点应用';
  psSec.body.appendChild(psCode);
  const psApply = el('div', 'edRow edRowBtns');
  psApply.innerHTML = `<button class="edBtn" data-act="applyJson">应用这段 JSON</button>`;
  psSec.body.appendChild(psApply);
  body.appendChild(psSec.sec);

  /* ---------- 导出 ---------- */
  const exSec = section('留影与录制', 'EXPORT');
  const exBtns = el('div', 'edRow edRowBtns');
  exBtns.innerHTML = `<button class="edBtn" data-act="shot">存图 PNG</button>
    <button class="edBtn" data-act="rec">录制 8 秒 WebM</button>`;
  exSec.body.appendChild(exBtns);
  body.appendChild(exSec.sec);

  /* ================= 事件 ================= */
  let fieldSim = false;

  root.addEventListener('click', async (e) => {
    const t = e.target as HTMLElement;
    const act = t.closest('[data-act]') as HTMLElement | null;
    const themeBtn = t.closest('[data-edtheme]') as HTMLElement | null;
    const shapeBtn = t.closest('[data-edshape]') as HTMLElement | null;
    const fieldBtn = t.closest('[data-edfield]') as HTMLElement | null;
    const srcBtn = t.closest('[data-src]') as HTMLElement | null;
    const beBtn = t.closest('[data-edbackend]') as HTMLElement | null;
    const photoAct = t.closest('[data-photo-act]') as HTMLElement | null;

    if (beBtn) {
      api().setBackend(beBtn.dataset.edbackend ?? 'auto');
      setTimeout(syncBackend, 500);
      return;
    }
    if (themeBtn) { api().setTheme(themeBtn.dataset.edtheme as ThemeKey); syncChips(); return; }
    if (shapeBtn) { api().setShape(shapeBtn.dataset.edshape as ShapeKey); syncChips(); return; }
    if (fieldBtn) {
      api().setField(Number(fieldBtn.dataset.edfield) as FieldMode, api().field.power);
      syncChips();
      return;
    }
    if (srcBtn) {
      if (srcBtn.dataset.src === 'camera' && !api().isMobile) {
        (document.getElementById('btnCam') as HTMLElement)?.click();
        setTimeout(checkCamera, 900);
      } else {
        api().pointer.on = true;
        toast('已切到鼠标交互：移动鼠标即可拂动松尘');
      }
      return;
    }
    if (photoAct) {
      const i = Number(photoAct.dataset.idx);
      if (photoAct.dataset.photoAct === 'hide') { api().togglePhotoAt(i); renderPhotos(); }
      if (photoAct.dataset.photoAct === 'del') { api().removePhotoAt(i); renderPhotos(); }
      return;
    }
    if (!act) return;
    switch (act.dataset.act) {
      case 'close': close(); break;
      case 'brush':
        api().toggleBrush?.();
        syncTools();
        if (api().isBrushOn?.()) close();
        break;
      case 'demo':
        api().toggleDemo?.();
        syncTools();
        break;
      case 'wish':
        api().wish?.();
        break;
      case 'share':
        api().share?.();
        break;
      case 'pulse': api().pulse(); toast('脉冲冲击波'); break;
      case 'fieldSim':
        fieldSim = !fieldSim;
        api().setFieldSim(fieldSim ? 1 : 0);
        if (fieldSim && api().field.mode === 0) api().setField(2, api().field.power);
        act.classList.toggle('on', fieldSim);
        toast(fieldSim ? '演示动效：虚拟掌风拂过松冠' : '演示动效已关');
        syncChips();
        break;
      case 'resetTune': {
        const d = api().tuneDefaults;
        Object.assign(api().tune, d);
        api().tune.count = d.count;
        api().syncTune();
        api().rebuild(Math.round(d.count));
        syncSliders();
        break;
      }
      case 'addPhoto': phInput.click(); break;
      case 'demoPhoto':
        await api().photoOrnaments?.addDemo();
        renderPhotos();
        toast('已载入 3 种国风示例挂件');
        break;
      case 'openPhotoStudio':
        api().photoOrnaments?.openPanel(true);
        close();
        break;
      case 'savePreset': api().savePresetLocal(); break;
      case 'loadPreset': api().loadPresetLocal(); syncAll(); break;
      case 'exportPreset': {
        const json = JSON.stringify(api().preset(), null, 2);
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
        a.download = 'oriental-pine-scene.json';
        a.click();
        psCode.value = json;
        toast('配置已导出');
        break;
      }
      case 'importPreset': psInput.click(); break;
      case 'applyJson': {
        const p = parsePreset(psCode.value);
        if (!p) { toast('JSON 解析失败'); break; }
        api().applyPreset(p);
        syncAll();
        toast('已应用 JSON 配置');
        break;
      }
      case 'shot': api().snapshot(); break;
      case 'rec': api().record(); break;
    }
  });

  phInput.addEventListener('change', async () => {
    const files = Array.from(phInput.files || []);
    for (const f of files) {
      try { await api().addPhotoFile(f); } catch { toast('这张图读不出来'); }
    }
    phInput.value = '';
    renderPhotos();
  });

  psInput.addEventListener('change', async () => {
    const f = psInput.files?.[0];
    if (!f) return;
    try {
      const text = await f.text();
      const p = parsePreset(text);
      if (!p) { toast('文件解析失败'); psInput.value = ''; return; }
      psCode.value = text;
      api().applyPreset(p);
      syncAll();
      toast('已导入场景配置');
    } catch { toast('文件解析失败'); }
    psInput.value = '';
  });

  ['input', 'change'].forEach(ev => tnSec.body.addEventListener(ev, (e) => {
    const t = e.target as HTMLInputElement;
    const key = t.dataset.tune as keyof TuneState | undefined;
    if (!key) return;
    const v = Number(t.value);
    api().tune[key] = v;
    const out = tnSec.body.querySelector(`[data-out="${key}"]`) as HTMLElement;
    if (out) out.textContent = key === 'count' ? `${Math.round(v / 1000)}k` : v.toFixed(2);
    if (key === 'count') {
      clearTimeout((t as any)._rt);
      (t as any)._rt = setTimeout(() => api().rebuild(Math.round(v)), 260);
    } else if (key === 'glow') {
      api().syncTune();
    }
  }));

  fdSec.body.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement;
    if (!t.dataset.fieldPower) return;
    const v = Number(t.value);
    api().field.power = v;
    fdOut.textContent = v.toFixed(2);
  });

  lyWrap.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement;
    const obj = api().layers()[t.dataset.layer as string];
    if (obj) obj.visible = t.checked;
  });

  ['pointerdown', 'pointermove', 'wheel', 'touchstart'].forEach(ev =>
    root.addEventListener(ev, (e) => e.stopPropagation(), { passive: true })
  );

  /* ================= 同步 ================= */
  function syncTools() {
    root.querySelector('[data-act="brush"]')?.classList.toggle('on', !!api().isBrushOn?.());
    root.querySelector('[data-act="demo"]')?.classList.toggle('on', !!api().isDemoOn?.());
  }

  function syncChips() {
    const curTheme = api().theme;
    root.querySelectorAll('[data-edtheme]').forEach((b: any) => b.classList.toggle('on', b.dataset.edtheme === curTheme));
    root.querySelectorAll('[data-edshape]').forEach((b: any) => b.classList.toggle('on', b.dataset.edshape === api().shape));
    root.querySelectorAll('[data-edfield]').forEach((b: any) => b.classList.toggle('on', Number(b.dataset.edfield) === api().field.mode));
    syncTools();
  }

  function syncSliders() {
    TUNE_META.forEach(m => {
      const v = api().tune[m.key];
      const rng = sliders[m.key];
      if (rng) rng.value = String(v);
      const out = tnSec.body.querySelector(`[data-out="${m.key}"]`) as HTMLElement;
      if (out) out.textContent = m.key === 'count' ? `${Math.round(v / 1000)}k` : Number(v).toFixed(2);
    });
    fdRng.value = String(api().field.power);
    fdOut.textContent = Number(api().field.power).toFixed(2);
  }

  function syncLayers() {
    const L = api().layers();
    lyWrap.querySelectorAll('input[data-layer]').forEach((i: any) => {
      const o = L[i.dataset.layer];
      i.checked = o ? o.visible : true;
    });
  }

  let lastPhotoSig = '';
  function renderPhotos() {
    const list = api().photos() as any[];
    const sig = list.map(p => (p.userData.src || '') + (p.userData.hidden ? '0' : '1')).join('|');
    if (sig === lastPhotoSig) return;
    lastPhotoSig = sig;
    phGrid.innerHTML = '';
    if (!list.length) {
      phGrid.appendChild(el('p', 'edHint', '还没有照片。添加几张后将绕苍松浮作记忆星球。'));
      return;
    }
    list.forEach((sp, i) => {
      const item = el('div', 'edPhoto' + (sp.userData.hidden ? ' hidden' : ''));
      const img = el('img');
      img.src = sp.userData.src;
      item.appendChild(img);
      item.appendChild(el('span', 'edPhotoIdx', String(i + 1)));
      const ops = el('div', 'edPhotoOps');
      ops.innerHTML = `<button data-photo-act="hide" data-idx="${i}">${sp.userData.hidden ? '显示' : '隐藏'}</button>
        <button data-photo-act="del" data-idx="${i}">删除</button>`;
      item.appendChild(ops);
      phGrid.appendChild(item);
    });
  }

  function checkCamera() {
    const hudSrc = root.querySelector('[data-hud="src"]') as HTMLElement;
    if (api().isMobile) {
      if (hudSrc) hudSrc.textContent = '触控';
      return;
    }
    const cam = api().camera;
    const on = !!(cam && cam.running);
    api().pointer.on = !on;
    camStat.textContent = on ? '摄像头已开启 · 手势招景中' : '未开摄像头 · 鼠标拂松自动生效';
    root.querySelectorAll('[data-src]').forEach((b: any) => b.classList.toggle('on', (b.dataset.src === 'camera') === on));
    if (hudSrc) hudSrc.textContent = on ? '手势' : '鼠标';
  }

  function syncBackend() {
    const b = api().backend();
    root.querySelectorAll('[data-edbackend]').forEach((x: any) => x.classList.toggle('on', x.dataset.edbackend === b.mode));
    beStat.textContent = b.active
      ? '运行中 · WebGPU ping-pong compute'
      : (b.ready ? '当前运行 WebGL 着色器路径' : (b.error ? '不可用：' + b.error : '未初始化（桌面端自动探测）'));
  }

  function syncAll() {
    syncChips(); syncSliders(); syncLayers(); renderPhotos(); checkCamera(); syncBackend();
  }

  function open() {
    root.classList.add('show');
    document.body.classList.add('editorOpen');
    syncAll();
  }
  function close() {
    root.classList.remove('show');
    document.body.classList.remove('editorOpen');
  }
  function toggle() { root.classList.contains('show') ? close() : open(); }

  document.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('#btnStudio')) {
      e.preventDefault();
      e.stopPropagation();
      toggle();
    }
  }, true);

  window.addEventListener('keydown', (e) => {
    if (e.key === 'e' || e.key === 'E') {
      const tg = e.target as HTMLElement | null;
      if (!tg || (tg.tagName !== 'INPUT' && tg.tagName !== 'TEXTAREA' && !tg.isContentEditable)) toggle();
    }
    if (e.key === 'Escape') close();
  });

  setInterval(() => {
    const st = api().stats();
    (root.querySelector('[data-hud="fps"]') as HTMLElement).textContent = st.fps + ' fps';
    (root.querySelector('[data-hud="count"]') as HTMLElement).textContent = (st.count / 1000).toFixed(1) + 'k 粒子';
    (root.querySelector('[data-hud="gpu"]') as HTMLElement).textContent = st.gpu;
    renderPhotos();
    syncBackend();
  }, 800);

  setInterval(checkCamera, 1500);
  syncAll();

  (window as any).__editor = { open, close, toggle, syncAll };
  return { open, close, toggle };
}
