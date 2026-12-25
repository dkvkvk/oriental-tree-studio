import { describe, expect, it } from 'vitest';
import { DEFAULT_TUNE, normalizePreset, parsePreset, presetToJson, resolveShapeKey, resolveThemeKey } from './presets';

describe('presets', () => {
  it('空对象回落到默认千里江山古松场景', () => {
    const p = normalizePreset({});
    expect(p.v).toBe(2);
    expect(p.theme).toBe('landscape');
    expect(p.shape).toBe('calm');
    expect(p.field.mode).toBe(0);
    expect(p.field.power).toBe(1);
    expect(p.tune).toEqual(DEFAULT_TUNE);
  });

  it('越界的调参被夹到合法区间，数量取整', () => {
    const p = normalizePreset({ tune: { count: 99999, speed: -3, glow: 9, photoOpacity: 0.01 } });
    expect(p.tune.count).toBe(40000);
    expect(p.tune.speed).toBe(0.2);
    expect(p.tune.glow).toBe(1.6);
    expect(p.tune.photoOpacity).toBe(0.2);
  });

  it('未知主题 / 境象回落到默认值，保留合法键值', () => {
    const p = normalizePreset({ theme: 'neon', shape: 'dragon' });
    expect(p.theme).toBe('landscape');
    expect(p.shape).toBe('calm');
    expect(normalizePreset({ theme: 'guochao', shape: 'plum' })).toMatchObject({
      theme: 'guochao',
      shape: 'plum'
    });
  });

  it('兼容旧版主题与形态键值自动迁移至招景境象', () => {
    expect(resolveThemeKey('classic')).toBe('cinnabar');
    expect(resolveThemeKey('aurora')).toBe('landscape');
    expect(resolveThemeKey('ice')).toBe('celadon');
    expect(resolveThemeKey('rose')).toBe('peach');
    expect(resolveThemeKey('cyber')).toBe('guochao');

    expect(resolveShapeKey('heart')).toBe('wind');
    expect(resolveShapeKey('knot')).toBe('wind');
    expect(resolveShapeKey('star')).toBe('lanterns');
    expect(resolveShapeKey('lantern')).toBe('lanterns');
    expect(resolveShapeKey('flake')).toBe('plum');
    expect(resolveShapeKey('wreath')).toBe('aura');
    expect(resolveShapeKey('galaxy')).toBe('calm');
    expect(resolveShapeKey('text')).toBe('blessing');
    expect(resolveShapeKey('calligraphy')).toBe('blessing');

    const legacy = normalizePreset({ theme: 'aurora', shape: 'text' });
    expect(legacy.theme).toBe('landscape');
    expect(legacy.shape).toBe('blessing');
  });

  it('力场模式只接受 0-3，强度夹在 0-2', () => {
    expect(normalizePreset({ field: { mode: 7, power: 5 } }).field).toEqual({ mode: 0, power: 2 });
    expect(normalizePreset({ field: { mode: 2, power: 0.4 } }).field).toEqual({ mode: 2, power: 0.4 });
  });

  it('坏 JSON 直接判空，不进场景', () => {
    expect(parsePreset('{oops')).toBeNull();
    expect(parsePreset('null')).toBeNull();
    expect(parsePreset('[]')).toBeNull();
  });

  it('导出再解析结果一致', () => {
    const p = normalizePreset({ theme: 'cinnabar', shape: 'lanterns', field: { mode: 3, power: 1.4 } });
    expect(parsePreset(presetToJson(p))).toEqual(p);
  });
});
