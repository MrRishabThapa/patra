/** Devanagari digits and the small labels used everywhere. */

const DIGITS = '०१२३४५६७८९';

/** 12.5 → "१२.५". Also converts the digits inside any text. */
export const nep = (v: number | string | null | undefined): string =>
  v === null || v === undefined ? '' : String(v).replace(/[0-9]/g, (d) => DIGITS[Number(d)]);

/** "१२.५" or "12.5" → 12.5; empty or not a number → null. */
export function parseNum(s: string): number | null {
  const ascii = s.replace(/[०-९]/g, (d) => String(DIGITS.indexOf(d))).trim();
  if (!/^\d*\.?\d+$|^\d+\.$/.test(ascii)) return null;
  const n = Number(ascii);
  return Number.isFinite(n) ? n : null;
}

const KA = ['क', 'ख', 'ग', 'घ', 'ङ', 'च', 'छ', 'ज', 'झ', 'ञ', 'ट', 'ठ', 'ड', 'ढ', 'ण', 'त', 'थ', 'द', 'ध', 'न', 'प', 'फ', 'ब', 'भ', 'म', 'य', 'र', 'ल', 'व', 'श', 'ष', 'स', 'ह'];

/** 0 → "क", 1 → "ख", … */
export const kaLabel = (i: number): string => (i < KA.length ? KA[i] : nep(i + 1));

/** Adds marks without floating-point noise. */
export const addMarks = (values: (number | null | undefined)[]): number =>
  Math.round(values.reduce<number>((a, b) => a + (b ?? 0), 0) * 100) / 100;

export const uid = (): string => crypto.randomUUID();
