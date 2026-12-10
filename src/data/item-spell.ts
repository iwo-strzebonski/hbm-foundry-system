import {
  makeIntField,
  makeStringField,
  makeBoolField,
  makeHtmlField,
  makeArrayField,
  fields,
} from './fields';
import {
  CASTING_MODES,
  SPELL_SCHOOLS,
  SACRED_DEITIES,
  SOURCE_BOOKS,
  AOE_SHAPES,
  SPELL_DAMAGE_TYPES,
  TRIGGER_EVENTS,
  TS_DEFAULT_THRESHOLD,
  TS_DEFAULT_REQUIRED,
} from '../constants';

export const RANGE_KINDS = ['self', 'touch', 'distance', 'special'] as const;

/**
 * Accept both the current spell layout and the legacy one, so spells already
 * embedded on actors keep working without being re-added:
 *   range: "10 m"            -> { kind, value, unit, text }
 *   targets                  -> target
 *   overcastOptions[].description / manaPerStep -> text / cost
 *   areaOfEffect: null       -> default point AoE
 */
/** Best-effort plain text for a value that should have been a string. */
function textOf(v: unknown): string {
  if (v == null) return '';
  if (typeof v !== 'object') return String(v);
  const o = v as Record<string, unknown>;
  for (const k of ['text', 'description', 'label', 'name']) if (typeof o[k] === 'string') return o[k] as string;
  if (o.value != null && typeof o.value !== 'object') return `${o.value}${typeof o.unit === 'string' ? ' ' + o.unit : ''}`;
  return '';
}

export function migrateSpellSource(source: Record<string, any>): Record<string, any> {
  if (typeof source.range === 'string') {
    const text = source.range.trim();
    const m = text.match(/^(\d+)\s*(m|km)\b/i);
    source.range = m
      ? { kind: 'distance', value: Number(m[1]), unit: m[2]!.toLowerCase(), text: '' }
      : /^(na siebie|self|osobi)/i.test(text)
        ? { kind: 'self' }
        : /^(dotyk|touch)/i.test(text)
          ? { kind: 'touch' }
          : { kind: 'special', text };
  } else if (source.range === null) {
    delete source.range;
  }
  if (source.range && typeof source.range === 'object') {
    if (source.range.value == null) delete source.range.value;
    if (source.range.unit == null) delete source.range.unit;
    if (source.range.text == null) delete source.range.text;
    // Older data sometimes holds objects where the schema wants text; flatten them so the sheet
    // does not print "[object Object]" (and the string fields validate).
    for (const k of ['text', 'unit'] as const) {
      if (source.range[k] !== undefined && typeof source.range[k] !== 'string') source.range[k] = textOf(source.range[k]);
    }
  }
  for (const k of ['target', 'duration'] as const) {
    if (source[k] !== undefined && typeof source[k] !== 'string') source[k] = textOf(source[k]);
  }
  if ('targets' in source) {
    if (!source.target && typeof source.targets === 'string') source.target = source.targets;
    delete source.targets;
  }
  if (source.areaOfEffect === null) delete source.areaOfEffect;
  if (Array.isArray(source.overcastOptions)) {
    source.overcastOptions = source.overcastOptions.map((o: any) => {
      if (!o || typeof o !== 'object') return { text: String(o ?? '') };
      const out: Record<string, unknown> = { ...o };
      if ('description' in out) { out.text ??= out.description; delete out.description; }
      if ('manaPerStep' in out) { out.cost ??= out.manaPerStep; delete out.manaPerStep; }
      return out;
    });
  }
  return source;
}

export class SpellData extends foundry.abstract.TypeDataModel {
  static migrateData(source: Record<string, any>) {
    return (foundry.abstract.TypeDataModel as any).migrateData.call(this, migrateSpellSource(source));
  }

  static defineSchema() {
    const f = fields();
    return {
      // Identification
      school: makeStringField('', { blank: true, choices: SPELL_SCHOOLS as unknown as readonly string[] }),
      discipline: makeStringField(''),
      deity: makeStringField('', { blank: true, choices: SACRED_DEITIES as unknown as readonly string[] }),
      sourceBook: makeStringField('', { blank: true, choices: SOURCE_BOOKS as unknown as readonly string[] }),

      // Casting mode + resources
      castingMode: makeStringField('standard', { blank: false, choices: CASTING_MODES as unknown as readonly string[] }),
      manaCost: makeIntField(1, { min: 0 }),
      bloodCost: makeIntField(0, { min: 0 }),

      // Difficulty
      difficulty: new f.SchemaField({
        threshold: makeIntField(TS_DEFAULT_THRESHOLD, { min: 2, max: 6 }),
        successes: makeIntField(TS_DEFAULT_REQUIRED, { min: 1, max: 30 }),
      }),

      // Components
      components: new f.SchemaField({
        verbal: makeBoolField(false),
        somatic: makeBoolField(false),
        material: makeStringField(''),
        symbols: makeArrayField(new f.StringField({ blank: false })),
      }),

      // Timing & geometry
      castingTime: makeStringField('1 akcja'),
      castingTimeRounds: makeIntField(0, { min: 0 }),
      castingTimeMinutes: makeIntField(0, { min: 0 }),
      range: new f.SchemaField({
        kind: makeStringField('special', { blank: false, choices: RANGE_KINDS as unknown as readonly string[] }),
        value: makeIntField(0, { min: 0 }),
        unit: makeStringField('m'),
        text: makeStringField(''),
      }),
      target: makeStringField(''),
      duration: makeStringField(''),
      areaOfEffect: new f.SchemaField({
        shape: makeStringField('point', { blank: false, choices: AOE_SHAPES as unknown as readonly string[] }),
        x: makeIntField(0, { min: 0 }),
        y: makeIntField(0, { min: 0 }),
        unit: makeStringField('m'),
      }),

      // Damage
      damageBase: makeStringField(''),
      damageType: makeStringField('', { blank: true, choices: SPELL_DAMAGE_TYPES as unknown as readonly string[] }),
      ignoresArmor: makeBoolField(false),

      // Status effects on hit
      statusEffects: makeArrayField(new f.StringField({ blank: false })),
      saveAttribute: makeStringField(''),
      saveSkill: makeStringField(''),

      // Requirements
      requirements: new f.SchemaField({
        race: makeArrayField(new f.StringField({ blank: false })),
        talent: makeArrayField(new f.StringField({ blank: false })),
        discipline: makeArrayField(new f.StringField({ blank: false })),
      }),

      // Flags
      isSuperspell: makeBoolField(false),
      requiresGroupCast: makeBoolField(false),
      minCasters: makeIntField(1, { min: 1 }),
      nonCombatOnly: makeBoolField(false),

      // Overcast - structured
      overcastOptions: makeArrayField(new f.SchemaField({
        text: makeStringField(''),
        repeatable: makeBoolField(false),
        cost: makeIntField(0, { min: 0 }),
      })),

      // Reactive triggers
      triggers: makeArrayField(new f.SchemaField({
        event: makeStringField('killWithWeapon', { blank: false, choices: TRIGGER_EVENTS as unknown as readonly string[] }),
        effect: makeStringField(''),
      })),

      // Variable success summons (Przywołanie Istoty z Otchłani)
      variableSuccesses: makeArrayField(new f.SchemaField({
        label: makeStringField(''),
        successes: makeIntField(1, { min: 1, max: 30 }),
      })),

      // Description
      description: makeHtmlField(''),
      higherCircles: makeHtmlField(''), // legacy - superseded by overcastOptions

      // Legacy fields (kept for migration; will be removed in a later release)
      overcasting: makeStringField(''),
      complexityLevel: makeIntField(0, { min: 0, max: 10 }),
    };
  }
}
