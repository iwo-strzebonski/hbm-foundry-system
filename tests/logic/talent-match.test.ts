import { describe, it, expect } from 'vitest';
import { matchTalentsForSkill } from '../../src/logic/talent-match';

const talent = (id: string, name: string, description = '', raw = '') => ({
  id,
  name,
  system: { description, effect: '', requirements: { raw } },
});

describe('matchTalentsForSkill', () => {
  const talents = [
    talent('a', 'Powietrzne Uniki', 'podwaja bonusowe kości z Umiejętności Refleks gdy unika ataku.'),
    talent('b', 'Oburęczny', 'Dwie dodatkowe kości', 'Zręczność (4)'),
    talent('c', 'Pasjonat Zwierząt', 'Podwajasz kości z Umiejętności Opieka nad Zwierzętami.', 'Empatia (2), Opieka nad Zwierzętami (2)'),
    talent('d', 'Wiedza Tajemna', 'Znasz się na <b>Wiedzy Magicznej</b>.'),
    talent('e', 'Nic', 'Nie ma tu nic o umiejętnościach.'),
  ];

  it('matches an exact skill name', () => {
    expect(matchTalentsForSkill(talents, ['Refleks']).map((t) => t.id)).toEqual(['a']);
  });

  it('matches inflected forms (Zręczność → requirement line)', () => {
    expect(matchTalentsForSkill(talents, ['Zręczność']).map((t) => t.id)).toEqual(['b']);
  });

  it('matches multi-word, declined skill names', () => {
    expect(matchTalentsForSkill(talents, ['Opieka nad Zwierzętami']).map((t) => t.id)).toEqual(['c']);
    expect(matchTalentsForSkill(talents, ['Wiedza Magiczna']).map((t) => t.id)).toEqual(['d']);
  });

  it('tries every supplied label', () => {
    expect(matchTalentsForSkill(talents, ['Reflex', 'Refleks']).map((t) => t.id)).toEqual(['a']);
  });

  it('does not match mid-word', () => {
    expect(matchTalentsForSkill([talent('x', 'X', 'Przerefleksowany')], ['Refleks'])).toEqual([]);
  });

  it('honours a structured requirements.skill', () => {
    const t = { id: 's', name: 'S', system: { description: '', requirements: { skill: 'melee' } } };
    expect(matchTalentsForSkill([t], ['Walka Wręcz'], 'melee').map((x) => x.id)).toEqual(['s']);
  });

  it('returns nothing when no talent matches', () => {
    expect(matchTalentsForSkill(talents, ['Teologia'])).toEqual([]);
  });
});
