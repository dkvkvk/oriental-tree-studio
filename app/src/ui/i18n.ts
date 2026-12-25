/** 中英文案字典 + 运行时翻译。中文是源码语言，英文是展示语言。 */

export type Lang = 'zh' | 'en';

type Dict = Record<string, string>;

/** 静态 UI（index.html）+ 工坊抽屉 + 引擎提示语 */
const EN: Dict = {
  // ---------- 标题 / 品牌 ----------
  '松灯映月': 'Moonlit Pine',
  '松灯映月 · Oriental Pine Studio · 迎客苍松粒子画境': 'Oriental Pine Studio · Moonlit Lantern Pine',
  '迎客苍松立于玄墨黑水之上，22盏雕花红金宫灯、青金祥云绸带、镂空鎏金满月与实时镜面水影，辅以六大东方意境互动。':
    'An ancient welcoming pine over obsidian mirror water with 22 ornate palace lanterns, flowing celadon silk ribbon, filigree full moon, and poetic seasonal effects.',
  '松灯映月 · Oriental Pine Studio · 东方迎客苍松画境': 'Oriental Pine Studio · Moonlit Lantern Pine',
  '26000 颗粒子与 3D 雕塑融合的迎客苍松：鎏金盘根、青绿云松、22 盏雕花宫灯、青金绸带、满月玉轮与实时黑水倒影。':
    '26k particles fused with sculptural bronze pine boughs, 22 palace lanterns, celadon ribbon, filigree moon, and real-time obsidian water reflections.',

  // ---------- 顶栏 ----------
  '手势': 'Gestures',
  '挂照': 'Photos',
  '上传照片 3D 立体化挂满苍松': 'Upload photos & hang 3D sculpted ornaments across the pine',
  '古韵': 'Music',
  '音乐': 'Music',
  '净屏': 'Clean',
  '留影': 'Snapshot',
  '存图': 'Snapshot',
  '工坊': 'Studio',
  '开启摄像头手势互动': 'Enable camera gestures',
  '五声古韵': 'Pentatonic chimes',
  '净屏观赏': 'Clean view',
  '保存当前画卷': 'Save snapshot',
  '打开工坊抽屉：调参 / 画笔 / 照片 / 录制': 'Open Studio: tune / brush / photos / record',
  '切换语言 / Switch language': 'Switch language / 切换语言',

  // ---------- 左上题跋 ----------
  '题跋': 'INSCRIPTION',
  '岁末良人': 'Dear Friend',
  '写下名字': 'Your name',
  '写一句祝福': 'Write a blessing',
  '松风伴月，华灯映水，愿岁岁长安。':
    'Pine breeze beneath the full moon, palace lanterns reflected on dark water — wishing you lasting peace.',
  '岁安': 'PEACE',

  // ---------- 底部 Dock 意境与色盘 ----------
  '画境控制栏': 'Scene dock',
  '千里江山': 'Jade Pine',
  '朱砂鎏金': 'Cinnabar Gold',
  '青花月白': 'Porcelain Moon',
  '桃夭春风': 'Peach Blossom',
  '赛博国潮': 'Neon Guochao',
  '归宁': 'Still',
  '拂风': 'Breeze',
  '天灯': 'Lanterns',
  '落梅': 'Plum',
  '金脉': 'Aura',
  '吉语': 'Blessing',
  '月下归宁': 'Moonlit Stillness',
  '清风拂松': 'Pine Breeze',
  '天灯祈愿': 'Sky Lanterns',
  '风起落梅': 'Plum Flurry',
  '灵气金脉': 'Golden Aura',
  '凌空吉语': 'Sky Blessing',
  '烟花': 'Fireworks',
  '点亮夜空烟花': 'Launch fireworks',

  // ---------- 桌面启幕卡 ----------
  '松风伴满月，': 'Pine breeze beneath the moon,',
  '华灯映水长明': 'lanterns mirrored on dark water',
  '迎客苍松永立于玄墨黑水之上，鎏金盘根、雕花宫灯、青金绸带与满月玉轮历历在目。抬手不拆松形，只引清风、天灯、落梅、金脉与凌空吉语。':
    'The ancient bronze pine stands timeless over black mirror water with 22 palace lanterns, celadon silk, and a filigree moon. Raise a hand to summon breeze, sky lanterns, plum petals, golden veins, and aerial blessings — without ever breaking the tree.',
  '握拳': 'Fist',
  '· 月下归宁，复归清寂': '· Moonlit Stillness',
  '五指张开': 'Open Palm',
  '· 清风拂松，挥掌观树': '· Pine Breeze & gentle orbit',
  '两指比耶': 'Two Fingers',
  '· 天灯祈愿，宫灯波涌': '· Sky Lanterns & lantern wave',
  '三指': 'Three Fingers',
  '· 风起落梅，绯瓣映水': '· Winter Plum Flurry',
  '四指': 'Four Fingers',
  '· 灵气金脉，盘根涌光': '· Golden Vein Aura',
  '六指沙卡': 'Shaka (6)',
  '· 凌空吉语（平安喜乐）': '· Sky Calligraphy (平安喜乐)',
  '食指': 'Index',
  '· 点亮夜空烟花': '· Burst fireworks in the sky',
  '捏合': 'Pinch',
  '· 推拉镜头 / 抓照片球': '· Zoom camera / grab photo orb',
  '开启摄像头 · 招景互动': 'Enable camera · gesture play',
  '直接观松（鼠标交互）': 'Enter with mouse',
  '摄像头画面仅在本地浏览器实时运算，绝不上传或保存。':
    'Camera video stays 100% local in your browser — never uploaded or stored.',
  '拖拽可环绕观松，滚轮缩放，点击夜空即可燃放烟花。':
    'Drag to orbit the pine, scroll to zoom, and click the night sky for fireworks.',
  '点击任意处收起': 'Tap anywhere to close',
  'EXIT · 退出净屏': 'EXIT · leave clean view',

  // ---------- 工坊抽屉 ----------
  '松灯映月工坊 · V4.0': 'Oriental Pine Workshop · V4.0',
  '画境工具': 'Scene tools',
  '3D 粒子画笔': '3D Ink Brush',
  '环绕演示': 'Orbit Demo',
  '祈福许愿': 'Make a Wish',
  '复制分享': 'Copy Share Link',
  '东方色盘': 'Palette',
  '意境招景': 'Atmosphere',
  '迎客苍松始终端立水畔，切换意境可招引清风、祈愿天灯、漫天落梅、盘根金脉与凌空吉语。':
    'The ancient pine remains intact over the water — switch scenes to summon breeze, sky lanterns, plum petals, golden veins, or sky blessings.',
  '交互输入': 'Input',
  '鼠标': 'Mouse',
  '触控': 'Touch',
  '鼠标交互': 'Mouse',
  '摄像头手势': 'Camera gestures',
  '桌面端可开摄像头用手势招景；不开摄像头时鼠标移动即可拂动松尘。':
    'Desktop supports camera hand gestures; without a camera, moving the mouse stirs pine stardust.',
  '摄像头已开启 · 手势招景中': 'Camera active · gestures live',
  '未开摄像头 · 鼠标拂松自动生效': 'Camera off · mouse interaction active',
  '已切到鼠标交互：移动鼠标即可拂动松尘': 'Mouse interaction active',
  '粒子与辉光': 'Particles & Bloom',
  '粒子数量': 'Particles',
  '流动速度': 'Drift speed',
  '亮度': 'Brightness',
  '对比度': 'Contrast',
  '粒子大小': 'Particle size',
  '辉光强度': 'Bloom',
  '照片尺寸': 'Photo size',
  '照片透明度': 'Photo opacity',
  '恢复默认粒子参数': 'Reset defaults',
  '松风力场': 'Force field',
  '关': 'Off',
  '排斥': 'Repel',
  '吸引': 'Attract',
  '涡旋': 'Vortex',
  '力场强度': 'Field power',
  '脉冲冲击波': 'Pulse wave',
  '演示动效': 'Demo motion',
  '演示动效：虚拟掌风拂过松冠': 'Demo motion: virtual wind sweeps the pine',
  '演示动效已关': 'Demo motion off',
  '照片星球': 'Photo orbs',
  '3D 照片挂树': '3D Photo Ornaments',
  '添加照片': 'Add photo',
  '上传照片': 'Upload',
  '＋ 上传照片': '+ Upload',
  '上传一张或多张照片': 'Upload one or more photos',
  '示例挂件': 'Demo Set',
  '一键载入 3 种国风示例挂件': 'Load 3 Oriental 3D demo artworks',
  '清空': 'Clear',
  '清空所有挂件': 'Clear all ornaments',
  '3D 挂饰设置': '3D Studio',
  '上传 1~12 张照片，或点「示例挂件」一键体验 3D 浮雕挂满苍松':
    'Upload 1–12 photos or tap Demo Set to hang 3D sculpted ornaments across the pine',
  '3D 立体造型': '3D Sculpture Style',
  '4 种工艺': '4 Styles',
  '玉牌浮雕': '3D Relief',
  '琉璃晶球': 'Crystal Orb',
  '走马宫灯': 'Lantern',
  '粒子微雕': '3D Particles',
  '真实高度图浮雕玉牌 + 古铜金框': 'Height-displaced 3D relief medallion in bronze-gold frame',
  '琉璃水晶球包裹 3D 立体浮雕': '3D photo relief inside a translucent crystal bauble',
  '六角透光宫灯走马灯': 'Backlit 6-sided rotating palace lantern',
  '照片像素 3D 悬浮粒子微雕': '3D depth-extruded glowing particle hologram',
  '满树挂件数量': 'Total Ornaments on Pine',
  '按种数': 'Exact',
  '上传几种挂几件': 'Hang exactly one per uploaded photo',
  '8 件': '8',
  '16 件': '16',
  '24 件': '24',
  '36 满树': '36 Full',
  '3D 立体深度': '3D Relief Depth',
  '挂件尺寸': 'Ornament Size',
  '智能去底': 'Auto Cutout',
  '自动淡去纯色背景，让主体 3D 抠出': 'Softly remove uniform background to pop the 3D subject',
  '优雅自转': 'Gentle Spin',
  '挂件优雅旋转展示 3D 立体感': 'Gently turn ornaments to showcase 3D depth',
  '宫灯同辉': 'Keep Lanterns',
  '是否保留原有 22 盏宫灯': 'Toggle original 22 palace lanterns',
  '收起': 'Close',
  '已载入 3 种国风示例挂件': 'Loaded 3 Oriental 3D demo ornaments',
  '已清空树上照片挂饰': 'Cleared all photo ornaments',
  '已开启智能去底 · 主体立体抠出': 'Auto cutout on · 3D subject popped',
  '已切换原图满幅浮雕': 'Switched to full-frame 3D relief',
  '与 22 盏宫灯同辉': 'Showing alongside 22 palace lanterns',
  '已隐藏宫灯 · 专显 3D 照片挂件': 'Palace lanterns hidden · showcasing 3D photo ornaments',
  '还没有照片。添加几张后将绕苍松浮作记忆星球。': 'No photos yet. Upload images to sculpt 3D ornaments on the pine.',
  '照片浮作记忆星云，点缩略图看大图，隐藏或删除均可随时调整。': 'Photos float as memory orbs — tap to enlarge, hide, or remove.',
  '图层可见性': 'Layers',
  '松云粒子': 'Pine cloud particles',
  '苍松虬干': 'Sculpted trunk & boughs',
  '雕花宫灯': 'Palace lanterns (3D)',
  '青金绸带': 'Celadon silk ribbon',
  '镂空满月': 'Filigree full moon',
  '镜面水影': 'Mirror water',
  '祈福天灯': 'Kongming lanterns',
  '瑞雪落梅': 'Plum petals & snow',
  '宋画远山': 'Song mountains',
  '夜空微星': 'Night stars',
  '3D 笔迹': '3D ink',
  '夜空烟花': 'Fireworks',
  '渲染后端': 'GPU backend',
  '自动': 'Auto',
  'WebGL 着色器': 'WebGL shaders',
  'WebGPU ping-pong': 'WebGPU ping-pong',
  '运行中 · WebGPU ping-pong compute': 'Running · WebGPU ping-pong compute',
  '当前运行 WebGL 着色器路径': 'Running on WebGL shader path',
  '未初始化（桌面端自动探测）': 'Not initialized (auto on desktop)',
  '场景预设': 'Scene preset',
  '保存当前': 'Save scene',
  '载入预设': 'Load scene',
  '导出 JSON': 'Export JSON',
  '导入 JSON': 'Import JSON',
  '当前画境配置会显示在这里，也可粘入 JSON 点应用': 'Current scene JSON appears here — paste JSON and apply.',
  '应用这段 JSON': 'Apply JSON',
  '留影与录制': 'Capture & Export',
  '存图 PNG': 'Save PNG',
  '录制 8 秒 WebM': 'Record 8s WebM',
  '显示': 'Show',
  '隐藏': 'Hide',
  '删除': 'Delete',
  '关闭': 'Close',

  // ---------- 3D 画笔 & 引擎运行时 ----------
  '墨色': 'INK',
  '流彩渐变': 'Iridescent',
  '朱砂': 'Cinnabar',
  '赤金': 'Gold',
  '石绿': 'Malachite',
  '天青': 'Celadon',
  '紫棠': 'Violet',
  '月白': 'Ivory',
  '撤销上一笔': 'Undo stroke',
  '清空签名': 'Clear ink',
  '落笔层深度：滚轮 / ↑↓ 调整': 'Layer depth: wheel / ↑↓',
  '远一层': 'Deeper',
  '近一层': 'Shallower',
  '等待手势': 'Waiting for hands',
  '准备中…': 'Preparing…',
  '✊ 握拳 · 月下归宁': '✊ Fist · Moonlit Stillness',
  '☝ 1 指 · 点亮烟花': '☝ 1 finger · Fireworks',
  '✌ 2 指 · 天灯祈愿': '✌ 2 fingers · Sky Lanterns',
  '🖖 3 指 · 风起落梅': '🖖 3 fingers · Plum Flurry',
  '🖐 4 指 · 灵气金脉': '🖐 4 fingers · Golden Aura',
  '🖐 5 指 · 清风拂松': '🖐 5 fingers · Pine Breeze',
  '🤘 6 指 · 凌空吉语': '🤘 6 fingers · Sky Blessing',
  '👌 OK · 祈福许愿': '👌 OK · Make a Wish',
  '🤏 捏合 · 缩放 / 抓照片': '🤏 Pinch · Zoom / Grab',
  '🙌 双手 · 缩放': '🙌 Both hands · Zoom',
  '五声古韵 · on': 'Pentatonic chimes · on',
  '音乐已关闭': 'Music off',
  '净屏观赏中 · 右上可退出': 'Clean view · exit top-right',
  '正在生成图片…': 'Capturing PNG…',
  '已保存到下载文件夹': 'Saved to Downloads',
  '链接已复制，发给那个人吧 🔗': 'Share link copied 🔗',
  '演示模式 · 缓绕观松 · 每 7 秒轮换东方意境': 'Orbit demo · cycling scenes every 7s',
  '演示模式已关闭': 'Orbit demo off',
  '画笔已开 · 拖拽或食指落笔，作品悬于苍松之间': '3D Brush on · drag to paint around the pine',
  '收工 · 作品留在三维里，转动视角去看它的前后层次': 'Brush off · rotate to admire your 3D ink',
  '拖拽旋转 · 滚轮缩放 · 点击夜空放烟花 · 下方切换意境': 'Drag to orbit · scroll to zoom · tap sky for fireworks',
  'WebGPU 已启用 · 粒子物理走 ping-pong compute': 'WebGPU on · ping-pong compute active',
  'FBO GPGPU 已启用 · 粒子位置常驻显存，零回读': 'FBO GPGPU on · zero readback',
  '预设已保存到本机（下次打开可载入）': 'Scene saved locally',
  '预设已载入': 'Scene loaded',
  '配置已导出': 'Config exported',
  '已应用 JSON 配置': 'JSON config applied',
  'JSON 解析失败': 'Invalid JSON',
  '文件解析失败': 'Failed to parse file',
  '录制 8 秒：试试切换意境或滑动松风': 'Recording 8s WebM…',
  '苍松长青，宫灯长明。祝你平安喜乐。': 'Evergreen pine, timeless palace lanterns — peace and joy to you.',
  '愿你抬头见明月，低头有清欢，万事顺遂。': 'Full moon above, serene water below — may everything flow smoothly.',
  '千灯随风起，金脉护流年，岁暮尽安然。': 'Lanterns rising on the night wind, golden veins guarding the coming year.',
  '想见的人，会在下一场落梅夜里如期而至。': 'The one you miss arrives with the next night of drifting plum petals.',
  '愿你眼中藏江山，心间长明灯，温暖常伴。': 'Mountains and rivers in your eyes, a warm lantern in your heart.',
  '把心愿挂在松间宫灯下，明月与黑水会替你守候。': 'Hang your wish beneath the pine lanterns — moon and water will keep it safe.',
};

const RULES: Array<[RegExp, string]> = [
  [/^挂照·(\d+)$/, 'Photos · $1'],
  [/^(\d+)\s*件$/, '$1 pcs'],
  [/^自动\((\d+)\)$/, 'Auto ($1)'],
  [/^已挂\s*(\d+)\s*种照片 · 满树共\s*(\d+)\s*件（每种约\s*([\d.]+)\s*件）$/, '$1 varieties · $2 ornaments on pine (~$3 each)'],
  [/^已上传\s*(\d+)\s*种照片（当前全部已隐藏）$/, '$1 uploaded (all hidden)'],
  [/^已 3D 化上树 · 共\s*(\d+)\s*种照片，满树\s*(\d+)\s*件立体挂饰$/, 'Sculpted in 3D · $1 varieties, $2 ornaments on pine'],
  [/^已载入 3 种国风示例图 · 满树挂饰\s*(\d+)\s*件$/, 'Loaded 3 Oriental demo artworks · $1 ornaments on pine'],
  [/^3D 挂饰造型 · (.+)$/, '3D Style · $1'],
  [/^意境 · (.+)$/, 'Scene · $1'],
  [/^意境 → (.+)$/, 'Scene → $1'],
  [/^(\d+(?:\.\d+)?)k\s*粒子$/, '$1k particles'],
  [/^(\d+)\s*粒子$/, '$1 particles'],
  [/^已导出 webm · (.+)$/, 'WebM exported · $1'],
  [/^不可用：(.+)$/, 'Unavailable: $1'],
  [/^冷却中\s*([\d.]+)s?$/, 'Cooling down $1s'],
  [/^照片已挂上树 🎄 共\s*(\d+)\s*张$/, 'Photos on the pine: $1'],
  [/^照片已移除 · 还剩\s*(\d+)\s*张$/, 'Photo removed · $1 left'],
];

let lang: Lang = 'zh';

export function currentLang(): Lang {
  return lang;
}

export function setLangValue(next: Lang): void {
  lang = next;
  document.documentElement.lang = next === 'en' ? 'en' : 'zh-CN';
  document.body.dataset.lang = next;
}

export function detectLang(): Lang {
  const q = new URLSearchParams(location.search).get('lang');
  if (q === 'en' || q === 'zh') return q;
  try {
    const saved = localStorage.getItem('aurora-lang');
    if (saved === 'en' || saved === 'zh') return saved;
  } catch { /* ignore */ }
  return navigator.language && !navigator.language.toLowerCase().startsWith('zh') ? 'en' : 'zh';
}

export function tr(text: string): string {
  if (lang !== 'en') return text;
  const key = text.trim();
  if (!key) return text;
  const hit = EN[key];
  if (hit) return text.replace(key, hit);
  for (const [re, repl] of RULES) {
    if (re.test(key)) {
      const out = key.replace(re, repl);
      return text.replace(key, out);
    }
  }
  return text;
}

export function hasEn(text: string): boolean {
  const key = text.trim();
  return !!EN[key] || RULES.some(([re]) => re.test(key));
}

export const EN_DICT = EN;
