/**
 * Interactive dialogs for TS roll configuration and spell mana input.
 * Uses the v12-compat foundry.appv1.api.Dialog which is always available in v13.
 */

import { TS_DEFAULT_REQUIRED, TS_DEFAULT_THRESHOLD, AttributeKey } from '../constants';

export interface RollDialogResult {
  pool: number;
  threshold: number;
  required: number;
  modifier: number;
  flavor?: string;
}

/** Prompt to (optionally) adjust T and Y before rolling. Returns null if cancelled. */
export async function askRollParams(initial: {
  pool: number;
  threshold?: number;
  required?: number;
  flavor?: string;
}): Promise<RollDialogResult | null> {
  const t = initial.threshold ?? TS_DEFAULT_THRESHOLD;
  const y = initial.required ?? TS_DEFAULT_REQUIRED;

  return new Promise((resolve) => {
    new foundry.appv1.api.Dialog({
      title: game.i18n.localize('HBM.roll.configTitle'),
      content: `
        <form class="hbm-dialog">
          <p class="hint">${game.i18n.localize('HBM.roll.pool')}: <strong>${initial.pool}</strong></p>
          <div class="form-group">
            <label>${game.i18n.localize('HBM.roll.threshold')} (2–6)</label>
            <input type="number" name="threshold" value="${t}" min="2" max="6"/>
          </div>
          <div class="form-group">
            <label>${game.i18n.localize('HBM.roll.required')} (1–10)</label>
            <input type="number" name="required" value="${y}" min="1" max="10"/>
          </div>
          <div class="form-group">
            <label>${game.i18n.localize('HBM.roll.modifier')}</label>
            <input type="number" name="modifier" value="0"/>
          </div>
        </form>`,
      buttons: {
        roll: {
          icon: '<i class="fas fa-dice-d6"></i>',
          label: game.i18n.localize('HBM.roll.roll'),
          callback: (html: any) => {
            const form = (html?.jquery ? html[0] : html as HTMLElement).querySelector('form') as HTMLFormElement;
            const fd = new foundry.applications.ux.FormDataExtended(form).object as Record<string, unknown>;
            resolve({
              pool:      initial.pool,
              threshold: Math.min(6, Math.max(2, Number(fd['threshold']) || t)),
              required:  Math.min(10, Math.max(1, Number(fd['required'])  || y)),
              modifier:  Number(fd['modifier']) || 0,
              flavor:    initial.flavor,
            });
          },
        },
      },
      default: 'roll',
      close: () => resolve(null),
    }).render(true);
  });
}

export interface SkillDialogAttribute {
  key: AttributeKey;
  label: string;
  /** Dice contributed by this attribute (already resolved for Magic). */
  value: number;
}

export interface SkillDialogTalent {
  id: string;
  name: string;
  description: string;
}

export interface SkillRollDialogResult extends RollDialogResult {
  attribute: AttributeKey;
  talent?: { id: string; name: string };
}

const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Skill-roll dialog: attribute selector (defaults to the skill's attribute, any
 * other may be chosen), live dice-pool preview, and a picker for talents that
 * might apply. Returns null if cancelled.
 */
export async function askSkillRollParams(initial: {
  skillLabel: string;
  skillValue: number;
  defaultAttribute: AttributeKey;
  attributes: SkillDialogAttribute[];
  talents: SkillDialogTalent[];
  threshold?: number;
  required?: number;
}): Promise<SkillRollDialogResult | null> {
  const t = initial.threshold ?? TS_DEFAULT_THRESHOLD;
  const y = initial.required ?? TS_DEFAULT_REQUIRED;
  const poolFor = (key: string) =>
    (initial.attributes.find((a) => a.key === key)?.value ?? 0) + initial.skillValue;

  const attrOptions = initial.attributes.map((a) =>
    `<option value="${a.key}" data-attr="${a.key}" ${a.key === initial.defaultAttribute ? 'selected' : ''}>${esc(a.label)}${a.key === initial.defaultAttribute ? ' ★' : ''} (${a.value})</option>`,
  ).join('');

  const talentBlock = initial.talents.length === 0 ? '' : `
    <fieldset class="talent-picker">
      <legend>${game.i18n.localize('HBM.roll.talentsMatching')}</legend>
      <label class="talent-option">
        <input type="radio" name="talentId" value="" checked/> ${game.i18n.localize('HBM.roll.noTalent')}
      </label>
      ${initial.talents.map((tl) => `
      <label class="talent-option" title="${esc(tl.description)}">
        <input type="radio" name="talentId" value="${esc(tl.id)}"/> <strong>${esc(tl.name)}</strong>
        ${tl.description ? `<small class="talent-desc">${esc(tl.description)}</small>` : ''}
      </label>`).join('')}
      <p class="hint">${game.i18n.localize('HBM.roll.talentHint')}</p>
    </fieldset>`;

  return new Promise((resolve) => {
    new foundry.appv1.api.Dialog({
      title: game.i18n.localize('HBM.roll.configTitle'),
      content: `
        <form class="hbm-dialog skill-roll-dialog">
          <p class="hint">${esc(initial.skillLabel)} &mdash; ${game.i18n.localize('HBM.roll.pool')}:
            <strong class="pool-preview">${poolFor(initial.defaultAttribute)}</strong></p>
          <div class="form-group">
            <label>${game.i18n.localize('HBM.roll.attributeOverride')}</label>
            <select name="attribute" class="attr-select" data-attr="${initial.defaultAttribute}">${attrOptions}</select>
          </div>
          <div class="form-group">
            <label>${game.i18n.localize('HBM.roll.threshold')} (2–6)</label>
            <input type="number" name="threshold" value="${t}" min="2" max="6"/>
          </div>
          <div class="form-group">
            <label>${game.i18n.localize('HBM.roll.required')} (1–10)</label>
            <input type="number" name="required" value="${y}" min="1" max="10"/>
          </div>
          <div class="form-group">
            <label>${game.i18n.localize('HBM.roll.modifier')}</label>
            <input type="number" name="modifier" value="0"/>
          </div>
          ${talentBlock}
        </form>`,
      render: (html: any) => {
        const root = (html?.jquery ? html[0] : html) as HTMLElement;
        const select = root.querySelector<HTMLSelectElement>('select[name="attribute"]');
        const preview = root.querySelector<HTMLElement>('.pool-preview');
        select?.addEventListener('change', () => {
          select.dataset.attr = select.value;
          if (preview) preview.textContent = String(poolFor(select.value));
        });
      },
      buttons: {
        roll: {
          icon: '<i class="fas fa-dice-d6"></i>',
          label: game.i18n.localize('HBM.roll.roll'),
          callback: (html: any) => {
            const form = (html?.jquery ? html[0] : html as HTMLElement).querySelector('form') as HTMLFormElement;
            const fd = new foundry.applications.ux.FormDataExtended(form).object as Record<string, unknown>;
            const attribute = (initial.attributes.some((a) => a.key === fd['attribute'])
              ? fd['attribute']
              : initial.defaultAttribute) as AttributeKey;
            const talentId = String(fd['talentId'] ?? '');
            const talent = initial.talents.find((x) => x.id === talentId);
            resolve({
              pool:      poolFor(attribute),
              attribute,
              threshold: Math.min(6, Math.max(2, Number(fd['threshold']) || t)),
              required:  Math.min(10, Math.max(1, Number(fd['required'])  || y)),
              modifier:  Number(fd['modifier']) || 0,
              talent:    talent ? { id: talent.id, name: talent.name } : undefined,
            });
          },
        },
      },
      default: 'roll',
      close: () => resolve(null),
    }).render(true);
  });
}

/** Prompt for how many mana to spend when casting a standard or witch spell. */
export async function askManaSpent(
  spell: { name: string; system: { manaCost: number } },
  actor: { system: { attributes: { mana: { value: number; maxPerSpell: number } } } },
): Promise<number | null> {
  const base        = Math.max(0, spell.system.manaCost ?? 0);
  const current     = actor.system.attributes.mana.value;
  const maxPerSpell = actor.system.attributes.mana.maxPerSpell;
  const overcastHint = base >= maxPerSpell
    ? `<em class="warn"> &mdash; ${game.i18n.localize('HBM.spellCast.overcastWarning')}</em>`
    : '';

  return new Promise((resolve) => {
    new foundry.appv1.api.Dialog({
      title: `${game.i18n.localize('HBM.spell.cast')}: ${spell.name}`,
      content: `
        <form class="hbm-dialog">
          <div class="form-group">
            <label>${game.i18n.localize('HBM.spellCast.manaSpent')}</label>
            <input type="number" name="manaSpent" value="${base}" min="${base}" max="${current}"/>
          </div>
          <p class="hint">
            ${game.i18n.localize('HBM.resources.mana')}: <strong>${current}</strong>
            &nbsp;|&nbsp;
            ${game.i18n.localize('HBM.resources.maxManaPerSpell')}: <strong>${maxPerSpell}</strong>
            ${overcastHint}
          </p>
        </form>`,
      buttons: {
        cast: {
          icon: '<i class="fas fa-hat-wizard"></i>',
          label: game.i18n.localize('HBM.spell.cast'),
          callback: (html: any) => {
            const form = (html?.jquery ? html[0] : html as HTMLElement).querySelector('form') as HTMLFormElement;
            const fd = new foundry.applications.ux.FormDataExtended(form).object as Record<string, unknown>;
            resolve(Math.max(base, Math.min(current, Number(fd['manaSpent']) || base)));
          },
        },
      },
      default: 'cast',
      close: () => resolve(null),
    }).render(true);
  });
}
