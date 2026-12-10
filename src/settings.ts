/**
 * Table rules the GM can switch (Settings → Configure Settings → Homebrew Magic).
 * All are world settings, so the whole table shares them. Defaults reproduce the
 * behaviour the system had before settings existed.
 *
 * Read with `getSetting('key')` - it validates the stored value and falls back to
 * the default, so it is safe in tests and before registration.
 *
 * Macros can read the same values: `game.settings.get('hbm-rpg-v3', 'key')`.
 */
import { SYSTEM_ID } from './constants';

/** How an automatic penalty is handled: roll at once, ask the GM first, or skip. */
export type PenaltyMode = 'auto' | 'prompt' | 'off';
const PENALTY_MODES: readonly PenaltyMode[] = ['auto', 'prompt', 'off'];

export interface HbmSettings {
  /** Kara za Nieudolność after a failed overcast (nadczarowanie) test. */
  incompetencePenalty: PenaltyMode;
  /** Wyczerpanie Many when a caster borrows mana from the next day. */
  manaExhaustion: PenaltyMode;
  /** May non-GM players tick the "bypass superspell / non-combat" boxes in the cast dialog? */
  playersCanBypassCastRules: boolean;
  /** Odetchnięcia allowed between two Długie Odpoczynki. */
  maxBreathers: number;
  /** Whisper Dary Otchłani / Kara Mistrza Losu / Kara za Nieudolność macro rolls to the GM. */
  whisperTableRolls: boolean;
}

export const SETTING_DEFAULTS: HbmSettings = {
  incompetencePenalty: 'auto',
  manaExhaustion: 'auto',
  playersCanBypassCastRules: true,
  maxBreathers: 2,
  whisperTableRolls: false,
};

const valid: { [K in keyof HbmSettings]: (v: unknown) => v is HbmSettings[K] } = {
  incompetencePenalty: (v): v is PenaltyMode => PENALTY_MODES.includes(v as PenaltyMode),
  manaExhaustion: (v): v is PenaltyMode => PENALTY_MODES.includes(v as PenaltyMode),
  playersCanBypassCastRules: (v): v is boolean => typeof v === 'boolean',
  maxBreathers: (v): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0,
  whisperTableRolls: (v): v is boolean => typeof v === 'boolean',
};

export function getSetting<K extends keyof HbmSettings>(key: K): HbmSettings[K] {
  try {
    const value = (globalThis as any).game?.settings?.get(SYSTEM_ID, key);
    if (valid[key](value)) return value as HbmSettings[K];
  } catch {
    /* not registered yet */
  }
  return SETTING_DEFAULTS[key];
}

const penaltyChoices = (key: string) =>
  Object.fromEntries(PENALTY_MODES.map((m) => [m, `HBM.settings.${key}.${m}`]));

export function registerSystemSettings(): void {
  const s = (globalThis as any).game.settings;
  const reg = (key: keyof HbmSettings, data: Record<string, unknown>) =>
    s.register(SYSTEM_ID, key, {
      name: `HBM.settings.${key}.name`,
      hint: `HBM.settings.${key}.hint`,
      scope: 'world',
      config: true,
      default: SETTING_DEFAULTS[key],
      ...data,
    });

  reg('incompetencePenalty', { type: String, choices: penaltyChoices('incompetencePenalty') });
  reg('manaExhaustion', { type: String, choices: penaltyChoices('manaExhaustion') });
  reg('playersCanBypassCastRules', { type: Boolean });
  reg('maxBreathers', { type: Number, range: { min: 0, max: 10, step: 1 } });
  reg('whisperTableRolls', { type: Boolean });
}
