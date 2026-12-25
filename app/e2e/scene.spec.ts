/**
 * E2E 视觉与功能回归（Playwright）
 * 验证：
 *   1. 迎客苍松 V2 雕塑与 26k 粒子正常就绪、零报错
 *   2. 画面非黑屏（含实时镜面水波倒影与 22 盏宫灯）
 *   3. 意境招景切换（calm → blessing 凌空吉语 / plum 落梅）产生清晰视觉变化
 *   4. 5 套东方色盘（默认 landscape 千里江山）与新 3D 图层齐全
 *   5. ?gpu=0 回落 WebGL2、双语 EN/中文切换持久化、WebGPU ping-pong 可用性
 *   6. 手机端无摄像头适配：隐藏手势按钮/摄像头窗/启幕授权卡，纯触控流畅直入画境
 */
import { test, expect, type Page, type TestInfo } from '@playwright/test';
import { PNG } from 'pngjs';

type Bitmap = { w: number; h: number; data: Buffer };

function decode(buf: Buffer): Bitmap {
  const png = PNG.sync.read(buf);
  return { w: png.width, h: png.height, data: png.data };
}

function lumaStats(b: Bitmap) {
  const n = b.w * b.h;
  let sum = 0;
  let sumSq = 0;
  let bright = 0;
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    const l = 0.2126 * b.data[o] + 0.7152 * b.data[o + 1] + 0.0722 * b.data[o + 2];
    sum += l;
    sumSq += l * l;
    if (l > 40) bright++;
  }
  const mean = sum / n;
  return { mean, std: Math.sqrt(Math.max(0, sumSq / n - mean * mean)), brightRatio: bright / n };
}

function diffRatio(a: Bitmap, b: Bitmap): number {
  const n = Math.min(a.w * a.h, b.w * b.h);
  let changed = 0;
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    const d =
      Math.abs(a.data[o] - b.data[o]) +
      Math.abs(a.data[o + 1] - b.data[o + 1]) +
      Math.abs(a.data[o + 2] - b.data[o + 2]);
    if (d > 24) changed++;
  }
  return changed / n;
}

async function shot(page: Page, info: TestInfo, name: string): Promise<Bitmap> {
  const buf = await page.screenshot({ animations: 'disabled' });
  await info.attach(name, { body: buf, contentType: 'image/png' });
  return decode(buf);
}

async function waitReady(page: Page) {
  await page.waitForFunction(() => {
    const a = (window as any).__aurora;
    return !!a && typeof a.stats === 'function' && a.stats().backendReady === true;
  }, undefined, { timeout: 30_000 });
}

async function dismissIntro(page: Page) {
  await page.evaluate(() => {
    const b = document.getElementById('btnStartMouse') as HTMLButtonElement | null;
    if (b && document.body.contains(b)) b.click();
  });
  await page.waitForFunction(() => {
    const i = document.getElementById('intro');
    if (!i) return true;
    const s = getComputedStyle(i);
    return s.display === 'none' || s.pointerEvents === 'none' || Number(s.opacity) < 0.15;
  }, undefined, { timeout: 15_000 });
}

test.describe('oriental pine studio', () => {
  test('启动后后端就绪、粒子数正确、无报错', async ({ page }, info) => {
    const errors: string[] = [];
    const warnings: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
      if (m.type() === 'warning') warnings.push(m.text());
    });

    await page.goto('/?debug=1');
    await waitReady(page);
    await dismissIntro(page);

    const stats = await page.evaluate(() => (window as any).__aurora.stats());
    expect(stats.count).toBe(26000);
    expect(String(stats.gpu)).toMatch(/WebGPU|WebGL/);
    expect(stats.backendError ?? '').toBe('');

    await shot(page, info, 'boot');

    expect(errors, `console errors:\n${errors.join('\n')}`).toHaveLength(0);
    expect(
      warnings.filter((w) => /used in submit while mapped/i.test(w)),
      'webgpu map warnings'
    ).toHaveLength(0);
  });

  test('画面不是黑屏', async ({ page }, info) => {
    await page.goto('/?debug=1&field=0');
    await waitReady(page);
    await dismissIntro(page);
    await page.waitForTimeout(1200);

    const b = await shot(page, info, 'frame-idle');
    const s = lumaStats(b);
    expect(s.std, 'luminance stddev').toBeGreaterThan(8);
    expect(s.brightRatio, 'ratio of bright pixels').toBeGreaterThan(0.015);
  });

  test('切换意境后画面明显变化（苍松永立、凌空吉语浮现）', async ({ page }, info) => {
    await page.goto('/?debug=1&shape=calm&field=0');
    await waitReady(page);
    await dismissIntro(page);
    await page.waitForTimeout(1200);
    const a = await shot(page, info, 'effect-calm');

    await page.evaluate(() => (window as any).__aurora.setShape('blessing'));
    await page.waitForTimeout(1800);
    const b = await shot(page, info, 'effect-blessing');

    expect(diffRatio(a, b), 'changed pixel ratio').toBeGreaterThan(0.02);
  });

  test('东方色盘与 3D 苍松/宫灯/绸带/满月/镜水图层齐全', async ({ page }) => {
    await page.goto('/?debug=1&field=0');
    await waitReady(page);
    await dismissIntro(page);

    const check = await page.evaluate(() => {
      const a = (window as any).__aurora;
      const L = a.layers();
      const defaultTheme = a.theme;
      const themes = a.themes;
      a.setTheme('cinnabar');
      const nextTheme = a.theme;
      return {
        defaultTheme,
        themes,
        nextTheme,
        hasWood: !!L.wood,
        hasPalaceLanterns: !!L.palaceLanterns,
        hasSilkRibbon: !!L.silkRibbon,
        hasMoon: !!L.moon,
        hasSkyBlessing: !!L.skyBlessing,
        hasWater: !!L.ground,
        hasLanterns: !!L.lanterns
      };
    });
    expect(check.defaultTheme).toBe('landscape');
    expect(check.themes).toEqual(['landscape', 'cinnabar', 'celadon', 'peach', 'guochao']);
    expect(check.nextTheme).toBe('cinnabar');
    expect(check.hasWood).toBe(true);
    expect(check.hasPalaceLanterns).toBe(true);
    expect(check.hasSilkRibbon).toBe(true);
    expect(check.hasMoon).toBe(true);
    expect(check.hasSkyBlessing).toBe(true);
    expect(check.hasWater).toBe(true);
    expect(check.hasLanterns).toBe(true);
  });

  test('?gpu=0 回落 WebGL2', async ({ page }) => {
    await page.goto('/?gpu=0&debug=1');
    await waitReady(page);
    await dismissIntro(page);
    const stats = await page.evaluate(() => (window as any).__aurora.stats());
    expect(stats.backend).toBe('webgl');
    expect(String(stats.gpu)).toMatch(/WebGL/i);
  });

  test('语言切换与持久化', async ({ page }) => {
    await page.goto('/?lang=zh');
    await waitReady(page);
    await dismissIntro(page);

    await page.evaluate(() => (document.getElementById('btnLang') as HTMLButtonElement).click());
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page).toHaveTitle(/Oriental Pine Studio/);
    await expect(page.locator('#wishCard .eyebrow')).toContainText(/INSCRIPTION/i);

    // 不带 ?lang 参数重载：应当从 localStorage 记住英文
    await page.goto('/');
    await waitReady(page);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page).toHaveTitle(/Oriental Pine Studio/);

    await dismissIntro(page);
    await page.evaluate(() => (document.getElementById('btnLang') as HTMLButtonElement).click());
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
    await expect(page.locator('#wishCard .eyebrow')).toContainText('题跋');
  });

  test('手机端无摄像头适配：隐藏手势入口并直入画境', async ({ browser }, info) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));

    await page.goto('/?gpu=0');
    await waitReady(page);
    await page.waitForTimeout(1000);

    const state = await page.evaluate(() => ({
      isMobile: (window as any).__aurora.isMobile,
      bodyHasMobileClass: document.body.classList.contains('is-mobile'),
      btnCamVisible: getComputedStyle(document.getElementById('btnCam')!).display !== 'none',
      introVisible: getComputedStyle(document.getElementById('intro')!).display !== 'none',
      camPanelVisible: getComputedStyle(document.getElementById('camPanel')!).display !== 'none',
      dockVisible: getComputedStyle(document.getElementById('dockBar')!).display !== 'none'
    }));

    expect(state.isMobile).toBe(true);
    expect(state.bodyHasMobileClass).toBe(true);
    expect(state.btnCamVisible).toBe(false);
    expect(state.introVisible).toBe(false);
    expect(state.camPanelVisible).toBe(false);
    expect(state.dockVisible).toBe(true);
    expect(errors).toHaveLength(0);

    const b = await shot(page, info, 'mobile-nocam');
    expect(lumaStats(b).std).toBeGreaterThan(6);
    await context.close();
  });

  test('3D 照片挂树：多品种上传、4 种 3D 立体化造型与 1–36 数量调节', async ({ page }, info) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));

    await page.goto('/?debug=1&field=0');
    await waitReady(page);
    await dismissIntro(page);
    await page.waitForTimeout(800);
    const before = await shot(page, info, 'before-photos');

    // 打开 3D 挂照工坊并载入 3 种国风示例挂件
    await page.click('#btnPhoto');
    await expect(page.locator('#photoPanel')).toHaveClass(/show/);
    await page.click('#ppDemo');
    await page.waitForTimeout(700);

    const state1 = await page.evaluate(() => {
      const po = (window as any).__aurora.photoOrnaments;
      return {
        varieties: po.varieties().length,
        instances: po.instanceCount(),
        style: po.config.style
      };
    });
    expect(state1.varieties).toBe(3);
    expect(state1.instances).toBe(12);
    expect(state1.style).toBe('relief');

    // 切换数量到 24 件、开启 3D 琉璃晶球、走马宫灯与粒子微雕，验证无报错且画面明显变化
    await page.click('[data-pcount="24"]');
    await page.waitForTimeout(400);
    const cnt24 = await page.evaluate(() => (window as any).__aurora.photoOrnaments.instanceCount());
    expect(cnt24).toBe(24);

    // 切到「按种数」：3 种照片只挂 3 件
    await page.click('[data-pcount="auto"]');
    await page.waitForTimeout(300);
    const cntAuto = await page.evaluate(() => (window as any).__aurora.photoOrnaments.instanceCount());
    expect(cntAuto).toBe(3);

    // 切回 24 件并测全部 4 种 3D 造型 + 智能去底
    await page.click('[data-pcount="24"]');
    for (const st of ['crystal', 'lantern', 'hologram', 'relief'] as const) {
      await page.click(`[data-pstyle="${st}"]`);
      await page.waitForTimeout(300);
      const cur = await page.evaluate(() => (window as any).__aurora.photoOrnaments.config.style);
      expect(cur).toBe(st);
    }
    await page.click('#ppCutout');
    await page.waitForTimeout(500);
    await page.click('#ppClose');
    await page.waitForTimeout(500);

    const after = await shot(page, info, 'after-24-3d-photos');
    expect(diffRatio(before, after), '3D photo ornaments visible diff').toBeGreaterThan(0.02);
    expect(errors).toHaveLength(0);
  });

  test('WebGPU 可用时走 ping-pong 后端', async ({ page }) => {
    await page.goto('/?debug=1');
    const hasAdapter = await page.evaluate(async () => {
      const gpu = (navigator as any).gpu;
      if (!gpu) return false;
      try {
        return !!(await gpu.requestAdapter());
      } catch {
        return false;
      }
    });
    test.skip(!hasAdapter, '当前浏览器/CI 没有 WebGPU adapter，已由 WebGL 回落用例覆盖');

    await waitReady(page);
    const stats = await page.evaluate(() => (window as any).__aurora.stats());
    expect(String(stats.gpu)).toMatch(/WebGPU/);
    expect(stats.backendError ?? '').toBe('');
  });
});
