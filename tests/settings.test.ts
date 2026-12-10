import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getSetting, registerSystemSettings, SETTING_DEFAULTS } from '../src/settings';

const settings = (globalThis as any).game.settings;

describe('getSetting', () => {
  beforeEach(() => settings.get.mockReset());

  it('returns the stored value when valid', () => {
    settings.get.mockReturnValue('prompt');
    expect(getSetting('incompetencePenalty')).toBe('prompt');
    settings.get.mockReturnValue(3);
    expect(getSetting('maxBreathers')).toBe(3);
    settings.get.mockReturnValue(0);
    expect(getSetting('maxBreathers')).toBe(0);
  });

  it('falls back to the default for invalid or missing values', () => {
    settings.get.mockReturnValue('0.0.0');
    expect(getSetting('incompetencePenalty')).toBe(SETTING_DEFAULTS.incompetencePenalty);
    expect(getSetting('playersCanBypassCastRules')).toBe(true);
    settings.get.mockReturnValue(-1);
    expect(getSetting('maxBreathers')).toBe(2);
  });

  it('falls back when the setting is not registered (get throws)', () => {
    const original = settings.get;
    settings.get = () => {
      throw new Error('not registered');
    };
    try {
      expect(getSetting('whisperTableRolls')).toBe(false);
    } finally {
      settings.get = original;
    }
  });
});

describe('registerSystemSettings', () => {
  it('registers every setting as a configurable world setting', () => {
    settings.register.mockClear();
    registerSystemSettings();
    const keys = settings.register.mock.calls.map((c: any[]) => c[1]).sort();
    expect(keys).toEqual(Object.keys(SETTING_DEFAULTS).sort());
    for (const c of settings.register.mock.calls) {
      expect(c[2]).toMatchObject({ scope: 'world', config: true });
      expect(c[2].default).toBe((SETTING_DEFAULTS as any)[c[1]]);
    }
  });
});
