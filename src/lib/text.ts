/** Letters that Unicode does not decompose into a base and an accent, as they are typed on a plain keyboard. */
const PLAIN: Record<string, string> = { ł: 'l', ß: 'ss', æ: 'ae' };

/**
 * Fold case, accents, niqqud and punctuation so spelling variants compare equal.
 * The Hebrew marks skip the punctuation among them (maqaf, paseq, sof pasuq, nun hafukha),
 * which separates words: "אביב־יפו" must match "אביב יפו" and "אביב-יפו".
 */
export const normalize = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u0591-\u05bd\u05bf\u05c1\u05c2\u05c4\u05c5\u05c7]/g, '')
    .toLowerCase()
    .replace(/[łßæ]/g, (c) => PLAIN[c])
    .replace(/&/g, ' and ')
    .replace(/["'`׳״’‘“”ʼʻʾʿ.]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** "Rambam (Maimonides)" → "Rambam", for map labels. */
export const shortName = (en: string): string => en.replace(/\s*\([^)]*\)\s*/g, ' ').trim() || en;

/** "The Lubavitcher Rebbe" → "the Lubavitcher Rebbe", for use inside a sentence. */
export const midSentence = (name: string): string => name.replace(/^The /, 'the ');
export const possessive = (name: string): string => `${name}'s`;
export const plural = (n: number, one: string, many = `${one}s`): string => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

const ARTICLE = new Set(['Torah', 'Mishnah', 'Talmud Bavli', 'Talmud Yerushalmi', 'Mishneh Torah', 'Shulchan Aruch', 'Zohar']);
/** Book titles as a sentence needs them: "the Mishneh Torah", but "Pirkei Avot". */
export const theTitle = (title: string): string => (ARTICLE.has(title) ? `the ${title}` : title);

export interface Pronouns {
  subject: 'he' | 'she' | 'they';
  possessive: 'His' | 'Her' | 'Their';
  teachersHe: string;
  studentsHe: string;
}
const HE: Pronouns = { subject: 'he', possessive: 'His', teachersHe: 'רבותיו', studentsHe: 'תלמידיו' };
const SHE: Pronouns = { subject: 'she', possessive: 'Her', teachersHe: 'רבותיה', studentsHe: 'תלמידיה' };
const THEY: Pronouns = { subject: 'they', possessive: 'Their', teachersHe: 'מורים', studentsHe: 'תלמידים' };
/** Taken from the biography, never guessed from a name. */
export function pronounsOf({ bio }: { bio: string }): Pronouns {
  const count = (re: RegExp) => (bio?.match(re) ?? []).length;
  const he = count(/\b(he|his|him|himself)\b/gi);
  const she = count(/\b(she|her|hers|herself)\b/gi);
  return he > she ? HE : she > he ? SHE : THEY;
}
