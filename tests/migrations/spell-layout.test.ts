import { describe, it, expect } from 'vitest';
import '../setup';
import { migrateSpellSource } from '../../src/data/item-spell';

describe('migrateSpellSource', () => {
  it('upgrades the legacy layout (string range, targets, description/manaPerStep)', () => {
    const out = migrateSpellSource({
      range: '15 m',
      targets: '1 cel',
      overcastOptions: [{ description: '+1 obrażenia', manaPerStep: 2 }],
      areaOfEffect: null,
    });
    expect(out.range).toMatchObject({ kind: 'distance', value: 15, unit: 'm' });
    expect(out.target).toBe('1 cel');
    expect(out).not.toHaveProperty('targets');
    expect(out.overcastOptions).toEqual([{ text: '+1 obrażenia', cost: 2 }]);
    expect(out).not.toHaveProperty('areaOfEffect');
  });

  it('maps self / touch / free-text ranges', () => {
    expect(migrateSpellSource({ range: 'Na siebie' }).range).toEqual({ kind: 'self' });
    expect(migrateSpellSource({ range: 'Dotyk' }).range).toEqual({ kind: 'touch' });
    expect(migrateSpellSource({ range: 'Widoczny cel' }).range).toEqual({ kind: 'special', text: 'Widoczny cel' });
  });

  it('leaves the current layout untouched', () => {
    const src = {
      range: { kind: 'distance', value: 10, unit: 'm' },
      target: 'Na siebie',
      overcastOptions: [{ text: 'x', repeatable: true, cost: 1 }],
    };
    expect(migrateSpellSource(structuredClone(src))).toEqual(src);
  });

  it('flattens object values in text fields instead of leaving [object Object]', () => {
    const out = migrateSpellSource({
      range: { kind: 'special', text: { text: 'Nośnik' }, unit: { value: 5 } },
      target: { description: '1 cel' },
      duration: { value: 2, unit: 'rundy' },
    });
    expect(out.range.text).toBe('Nośnik');
    expect(out.range.unit).toBe('5');
    expect(out.target).toBe('1 cel');
    expect(out.duration).toBe('2 rundy');
  });
});
