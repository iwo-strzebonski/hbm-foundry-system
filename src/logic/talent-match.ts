/**
 * Detects which of an actor's talents *might* apply to a skill roll.
 *
 * Talents have no structured skill link (the book text is free Polish prose,
 * e.g. "podwaja bonusowe kości z Umiejętności Refleks"), so we match on the
 * skill's name appearing in the talent's name, description, effect or raw
 * requirement line. Polish is heavily inflected (Refleks → Refleksu,
 * Zręczność → Zręczności, Wiedza Magiczna → Wiedzy Magicznej), so each word
 * is reduced to a stem and matched as a prefix.
 */

export interface TalentLike {
  id: string;
  name: string;
  system?: {
    description?: string;
    effect?: string;
    requirements?: { raw?: string; skill?: string };
  };
}

export interface TalentMatch {
  id: string;
  name: string;
  description: string;
}

const LETTER = '\\p{L}';

/** Stem a single word: keep enough of the prefix to survive Polish declension. */
function stem(word: string): string {
  const w = word.toLowerCase();
  if (w.length <= 3) return w;
  if (w.length <= 5) return w.slice(0, w.length - 1);
  return w.slice(0, Math.max(4, w.length - 2));
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Build a case-insensitive, inflection-tolerant regex for a skill label. */
export function skillLabelRegex(label: string): RegExp | null {
  const words = label.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return null;
  const parts = words.map((w) => `${escapeRe(stem(w))}${LETTER}*`);
  return new RegExp(`(?<!${LETTER})${parts.join('\\s+')}`, 'iu');
}

/** Strip HTML tags so markup can't hide or fake a match. */
function plain(html: string | undefined): string {
  return (html ?? '').replace(/<[^>]*>/g, ' ');
}

/**
 * @param talents      the actor's talent items
 * @param skillLabels  every label the skill is known by (current language, Polish, English…)
 * @param skillKey     the skill's key, matched against a structured `requirements.skill` if present
 */
export function matchTalentsForSkill(
  talents: readonly TalentLike[],
  skillLabels: readonly string[],
  skillKey?: string,
): TalentMatch[] {
  const regexes = skillLabels
    .map(skillLabelRegex)
    .filter((r): r is RegExp => r !== null);
  const out: TalentMatch[] = [];
  for (const t of talents) {
    const sys = t.system ?? {};
    const structured = !!skillKey && sys.requirements?.skill === skillKey;
    const haystack = [t.name, plain(sys.description), plain(sys.effect), sys.requirements?.raw ?? ''].join('\n');
    if (structured || regexes.some((r) => r.test(haystack))) {
      out.push({ id: t.id, name: t.name, description: plain(sys.description || sys.effect).trim() });
    }
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, 'pl'));
}
