import type { FieldMode, PresetV2, ShapeKey, ThemeKey, TuneState } from '../types/aurora';

export const THEME_KEYS: ThemeKey[] = ['landscape', 'cinnabar', 'celadon', 'peach', 'guochao'];
export const SHAPE_KEYS: ShapeKey[] = ['calm', 'wind', 'lanterns', 'plum', 'aura', 'blessing'];

/** 兼容旧版主题键值，保证历史预设与链接零报错过渡 */
export const LEGACY_THEME_MAP: Record<string, ThemeKey> = {
  classic: 'cinnabar',
  ice: 'celadon',
  rose: 'peach',
  aurora: 'landscape',
  cyber: 'guochao'
};

/** 兼容旧版形态键值，平滑映射至「古松永驻 × 诗意招景」境象 */
export const LEGACY_SHAPE_MAP: Record<string, ShapeKey> = {
  heart: 'wind',
  knot: 'wind',
  star: 'lanterns',
  lantern: 'lanterns',
  flake: 'plum',
  wreath: 'aura',
  jade: 'aura',
  galaxy: 'calm',
  taiji: 'calm',
  text: 'blessing',
  calligraphy: 'blessing'
};

export const TUNE_LIMITS: Record<keyof TuneState, [number, number]> = {
  count: [6000, 40000],
  speed: [0.2, 2.5],
  bright: [0.4, 2],
  contrast: [0.6, 1.8],
  size: [0.5, 2],
  glow: [0, 1.6],
  photoSize: [0.5, 2],
  photoOpacity: [0.2, 1]
};

export const DEFAULT_TUNE: TuneState = {
  count: 26000, speed: 1, bright: 1, contrast: 1, size: 1, glow: 0.42, photoSize: 1, photoOpacity: 0.92
};

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}

export function resolveThemeKey(value: unknown, fallback: ThemeKey = 'landscape'): ThemeKey {
  if (typeof value !== 'string') return fallback;
  if ((THEME_KEYS as readonly string[]).includes(value)) return value as ThemeKey;
  return LEGACY_THEME_MAP[value] ?? fallback;
}

export function resolveShapeKey(value: unknown, fallback: ShapeKey = 'calm'): ShapeKey {
  if (typeof value !== 'string') return fallback;
  if ((SHAPE_KEYS as readonly string[]).includes(value)) return value as ShapeKey;
  return LEGACY_SHAPE_MAP[value] ?? fallback;
}

/** 把任意来源（localStorage / 粘贴的 JSON / 老版本）的配置整理成合法 PresetV2 */
export function normalizePreset(raw: unknown): PresetV2 {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Partial<PresetV2> & { tune?: Partial<TuneState> };
  const tune = { ...DEFAULT_TUNE };
  if (src.tune && typeof src.tune === 'object') {
    (Object.keys(TUNE_LIMITS) as (keyof TuneState)[]).forEach(k => {
      const v = src.tune?.[k];
      if (typeof v === 'number') {
        const [min, max] = TUNE_LIMITS[k];
        tune[k] = k === 'count' ? Math.round(clamp(v, min, max)) : clamp(v, min, max);
      }
    });
  }
  const mode = src.field?.mode;
  const power = src.field?.power;
  return {
    v: 2,
    theme: resolveThemeKey(src.theme, 'landscape'),
    shape: resolveShapeKey(src.shape, 'calm'),
    field: {
      mode: (mode === 1 || mode === 2 || mode === 3 ? mode : 0) as FieldMode,
      power: typeof power === 'number' ? clamp(power, 0, 2) : 1
    },
    tune
  };
}

export function presetToJson(p: PresetV2): string {
  return JSON.stringify(p, null, 2);
}

/** 解析用户粘贴 / 导入的 JSON 文本，失败返回 null，不让坏数据进场景 */
export function parsePreset(text: string): PresetV2 | null {
  try {
    const raw = JSON.parse(text);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    return normalizePreset(raw);
  } catch {
    return null;
  }
}
