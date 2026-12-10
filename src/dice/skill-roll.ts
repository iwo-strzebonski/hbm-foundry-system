/**
 * Shared "roll a skill from a sheet" flow: attribute choice + talent picker
 * dialog, then the TS roll. Used by both the character and NPC sheets.
 */

import { ATTRIBUTES, AttributeKey, SKILLS } from '../constants';
import { getAttributeValue, rollSkill, type ActorLike } from './macros';
import { askSkillRollParams } from './roll-dialog';
import { matchTalentsForSkill } from '../logic/talent-match';
import pl from '../../lang/pl.json';
import en from '../../lang/en.json';

/** Every language a talent's text might name the skill in. */
function skillLabels(skillKey: string): string[] {
  const names = [
    game.i18n.localize(`HBM.skills.${skillKey}`),
    (pl as any)?.HBM?.skills?.[skillKey],
    (en as any)?.HBM?.skills?.[skillKey],
  ].filter((n): n is string => typeof n === 'string' && n.length > 0);
  return [...new Set(names)];
}

export async function promptAndRollSkill(actor: any, skillKey: string): Promise<void> {
  if (!(skillKey in SKILLS)) return;
  const skill = actor.system.skills?.[skillKey];
  const defaultAttribute = (skill?.defaultAttribute ?? SKILLS[skillKey] ?? 'mind') as AttributeKey;
  const skillLabel = game.i18n.localize(`HBM.skills.${skillKey}`);

  const talents = matchTalentsForSkill(
    [...(actor.items ?? [])].filter((it: any) => it.type === 'talent'),
    skillLabels(skillKey),
    skillKey,
  );

  const params = await askSkillRollParams({
    skillLabel,
    skillValue: skill?.value ?? 0,
    defaultAttribute,
    attributes: ATTRIBUTES.map((key) => ({
      key,
      label: game.i18n.localize(`HBM.attributes.${key}`),
      value: getAttributeValue(actor as ActorLike, key),
    })),
    talents,
  });
  if (!params) return;

  let flavor = game.i18n.format('HBM.roll.rollSkill', { skill: skillLabel });
  if (params.attribute !== defaultAttribute) {
    flavor += ` (${game.i18n.localize(`HBM.attributes.${params.attribute}`)})`;
  }
  if (params.talent) {
    flavor += ` — ${game.i18n.localize('HBM.roll.talent')}: ${params.talent.name}`;
  }

  await rollSkill(actor, skillKey, {
    attributeOverride: params.attribute,
    threshold: params.threshold,
    required: params.required,
    modifier: params.modifier,
    flavor,
    speaker: ChatMessage.getSpeaker({ actor }),
  });
}
