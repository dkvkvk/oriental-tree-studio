import './dev/errorScreen';
import './ui/editor.css';
import './app/engine';
import { detectLang, setLangValue } from './ui/i18n';
import { initLangDom } from './ui/langDom';
import { mountEditor } from './ui/editor';
import { attachPointerHand } from './core/pointerHand';
import type { AuroraApi } from './types/aurora';

// 语言必须在引擎渲染首屏之前定下来
setLangValue(detectLang());

const api = (): AuroraApi => window.__aurora as AuroraApi;

/** 等引擎把 window.__aurora 挂好（引擎同步顶层执行，一般第一帧就有） */
function whenReady(cb: () => void): void {
  if (window.__aurora) { cb(); return; }
  const timer = window.setInterval(() => {
    if (window.__aurora) { window.clearInterval(timer); cb(); }
  }, 60);
}

async function probeCamera(): Promise<void> {
  const A = api();
  const isMobile = !!A.isMobile ||
    matchMedia('(hover:none) and (pointer:coarse)').matches ||
    /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  // 手机 / 触屏端完全不探测摄像头，也不弹任何“无摄像头”提示
  if (isMobile) {
    A.pointer.on = false;
    return;
  }

  const md = navigator.mediaDevices;
  if (!md || !md.enumerateDevices) { A.pointer.on = true; return; }
  try {
    const list = await md.enumerateDevices();
    const hasCam = list.some(d => d.kind === 'videoinput');
    A.pointer.on = !hasCam;
  } catch {
    A.pointer.on = true;
  }
}

whenReady(() => {
  mountEditor();
  attachPointerHand();
  initLangDom();
  void probeCamera();
});
