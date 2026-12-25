<div align="center">

# 🏮 华灯宝树 · Oriental Tree Studio

**千灯随手起，为你聚成一树华光。**

基于 [2766792840/christmas-tree-gesture](https://github.com/2766792840/christmas-tree-gesture) 深度改造的**中式 3D 粒子圣诞树工作台**
26,000 颗粒子 · 七重八角飞檐宫灯树 · 6 种国风手势意象 · 5 套传统色盘 · 五声音阶编钟古韵 · WebGPU / WebGL2 双后端

![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8.4-646cff?style=for-the-badge&logo=vite&logoColor=white)
![three.js](https://img.shields.io/badge/three.js-0.187-000000?style=for-the-badge&logo=three.js&logoColor=white)
![WebGPU](https://img.shields.io/badge/WebGPU-ping--pong-00b3a4?style=for-the-badge&logo=webgl&logoColor=white)
![Tests](https://img.shields.io/badge/unit-26%20passed-3fb950?style=for-the-badge&logo=vitest&logoColor=white)
![E2E](https://img.shields.io/badge/E2E-7%20passed-2ead33?style=for-the-badge&logo=playwright&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-0969da?style=for-the-badge)

<img src="docs/oriental/hero.jpg" alt="华灯宝树 · 朱砂鎏金默认界面" width="100%">

</div>

## ✨ 中式化核心特性

- **七重八角飞檐 × 宫灯祈福树（26,000 粒子）**
  - 每层树冠采用八角攒尖举折曲面与全 8 道翼角对称起翘造型
  - 琉璃描金檐边与八道垂脊勾勒古建骨线，3 股游龙祥云金带盘旋而上
  - 56 盏红金六棱宫灯悬垂于各层翘角（含金盖、烛芯、长流苏）+ 28 枚中国结挂饰
  - 树顶托起双层仰莲摩尼宝珠与八瓣宝相花光轮，底部配绛紫檀木主柱与八角描金须弥座
- **沉浸式东方氛围与五声配乐**
  - 背景重构为**两侧合抱尖峻水墨远山与流云瑞霭**，随色盘实时联动
  - 新增 **36 盏远景祈福孔明灯**（`lanterns` 图层）缓升摇曳
  - 飘雪升级为**瑞雪落梅**，地面升级为**纤细描金八瓣莲台水纹光阵**
  - Web Audio 合成器升级为**五声音阶《茉莉花》变奏 + 古编钟/古筝泛音**
  - 左侧祝福卡升级为**洒金暗夜宣纸笺 + 回纹角饰 + 自适应朱砂方印**，保留完整中英双语切换与场景编辑器

## 🌈 五套国风传统色盘

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/oriental/tree-cinnabar-clean.jpg" alt="朱砂鎏金"><br><b>朱砂鎏金 (<code>cinnabar</code>)</b><br><sub>故宫红墙金瓦 · 默认</sub></td>
    <td align="center" width="33%"><img src="docs/oriental/theme-landscape.jpg" alt="千里江山"><br><b>千里江山 (<code>landscape</code>)</b><br><sub>北宋青绿山水松石金辉</sub></td>
    <td align="center" width="33%"><img src="docs/oriental/theme-celadon.jpg" alt="青花月白"><br><b>青花月白 (<code>celadon</code>)</b><br><sub>汝窑天青与青花瑞雪</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/oriental/theme-peach.jpg" alt="桃夭春风"><br><b>桃夭春风 (<code>peach</code>)</b><br><sub>海棠胭脂与香槟暖金</sub></td>
    <td align="center"><img src="docs/oriental/theme-guochao.jpg" alt="赛博国潮"><br><b>赛博国潮 (<code>guochao</code>)</b><br><sub>玄夜霓虹翡青与电光朱红</sub></td>
    <td align="center"><img src="docs/oriental/editor-en.jpg" alt="英文模式场景编辑器"><br><b>双语编辑器 · WebGPU</b><br><sub>26.0k particles · ping-pong</sub></td>
  </tr>
</table>

## 🎨 六种国风手势意象

手势 1–6 指或键盘 `1`–`6` 一键切换，握拳聚回七重飞檐宝树：

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/oriental/shape-knot.jpg" alt="同心结"><br><b>1 · 同心结 (<code>knot</code>)</b><br><sub>双耳同心扣 + 菱形盘长编织芯 + 双流苏</sub></td>
    <td align="center" width="33%"><img src="docs/oriental/shape-lantern.jpg" alt="红金宫灯"><br><b>2 · 红金宫灯 (<code>lantern</code>)</b><br><sub>重檐灯冠 + 六骨灯腹 + 暖烛芯 + 长流苏</sub></td>
    <td align="center" width="33%"><img src="docs/oriental/shape-plum.jpg" alt="傲雪寒梅"><br><b>3 · 傲雪寒梅 (<code>plum</code>)</b><br><sub>斜逸古梅枝 + 五瓣立体梅花 + 金蕊花蕾</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/oriental/shape-jade.jpg" alt="祥云玉璧"><br><b>4 · 祥云玉璧 (<code>jade</code>)</b><br><sub>双圈卷云玉璧 + 四方如意云 + 朱红绶带结</sub></td>
    <td align="center"><img src="docs/oriental/shape-taiji.jpg" alt="太极星璇"><br><b>5 · 太极星璇 (<code>taiji</code>)</b><br><sub>阴阳 S 曲线双色星璇 + 双鱼眼 + 八卦爻环</sub></td>
    <td align="center"><img src="docs/oriental/shape-calligraphy.jpg" alt="平安喜乐"><br><b>6 · 平安喜乐 (<code>calligraphy</code>)</b><br><sub>书法粒子阵 + 右下角朱砂「福」字方印</sub></td>
  </tr>
</table>

## 📱 移动端竖屏适配

<table>
  <tr>
    <td width="28%"><img src="docs/oriental/mobile.jpg" alt="390x844 移动端竖屏布局" width="240"></td>
    <td valign="top">

- 390×844 竖屏下自动调整 `camera.lookAt` 视点，祝福卡与宝树莲花宝顶自然分离无遮挡
- 顶栏、五套色盘、底部意象条与手势条横向滑动互不重叠
- 支持触屏拖拽旋转、双指缩放、点击绽放烟花、无摄像头时指针自动接管手掌力场

</td>
  </tr>
</table>

## 🚀 快速开始

```powershell
git clone https://github.com/dkvkvk/oriental-tree-studio.git
cd oriental-tree-studio/app
npm ci
npm run dev        # http://127.0.0.1:8782
npm run ci         # typecheck + 26 unit tests + build
npm run e2e        # 7 Playwright E2E tests
```

**常用 URL 参数**

| 参数 | 作用 |
| --- | --- |
| `?theme=cinnabar\|landscape\|celadon\|peach\|guochao` | 指定国风色盘（自动兼容旧参数 `classic`/`aurora`/`ice`/`rose`/`cyber`） |
| `?shape=knot\|lantern\|plum\|jade\|taiji\|calligraphy` | 指定国风意象（自动兼容旧参数 `heart`/`star`/`flake`/`wreath`/`galaxy`/`text`） |
| `?field=1\|2\|3` | 排斥 / 吸引 / 涡旋力场 |
| `?backend=fbo` / `?gpu=0` | GPU-resident FBO GPGPU / 强制回落 WebGL2 |
| `?lang=zh\|en` | 强制中文 / 英文 |

## 🧪 质量与验证

- `npm run typecheck` (`tsc --noEmit`)：0 错误
- `npm run test` (`vitest run`)：4 个测试文件 / **26 passed**（含国风预设归一化与旧键值自动迁移）
- `npm run build` (`vite build`)：生产构建通过（产物在 `app/dist/`）
- `npm run e2e` (`playwright test`)：**7 passed**（启动无报错、非黑屏、形态差异、国风 5 主题与孔明灯图层、WebGL2 回落、中英双语持久化、WebGPU ping-pong 后端）

## 🙏 致谢与许可

底层渲染架构、WebGPU ping-pong compute、WebGL2 FBO GPGPU、One Euro 手势滤波与迟滞状态机源自 [2766792840/christmas-tree-gesture](https://github.com/2766792840/christmas-tree-gesture)，遵循 [MIT License](LICENSE)。
