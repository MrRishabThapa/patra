/**
 * रोमन → नेपाली: picks the best Devanagari for a typed word and lists alternatives.
 * A word she picks from the chips is remembered on this phone.
 */
import { nep } from '../../../core/lib/nepali';
import { romanToNepali, variants } from './rules';
import { WORDS } from './words';

const LATIN: Record<string, string> = {
  क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'ng', च: 'ch', छ: 'ch', ज: 'j', झ: 'jh', ञ: 'yn', ट: 't', ठ: 'th', ड: 'd', ढ: 'dh', ण: 'n', त: 't', थ: 'th',
  द: 'd', ध: 'dh', न: 'n', प: 'p', फ: 'ph', ब: 'b', भ: 'bh', म: 'm', य: 'y', र: 'r', ल: 'l', व: 'b', श: 's', ष: 's', स: 's', ह: 'h',
  अ: 'a', आ: 'a', इ: 'i', ई: 'i', उ: 'u', ऊ: 'u', ऋ: 'ri', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au',
};
const MATRA: Record<string, string> = { 'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au' };

/** Folds the spellings people mix up, so "vidhyalaya" and "bidhyalaya" meet. */
export const loose = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[~\\]/g, '')
    .replace(/a{2,}/g, 'a')
    .replace(/ee|ii/g, 'i')
    .replace(/oo|uu/g, 'u')
    .replace(/x/g, 'ksh')
    .replace(/sh/g, 's')
    .replace(/c(?!h)/g, 'ch')
    .replace(/chh/g, 'ch')
    .replace(/(ch){2,}/g, 'ch')
    .replace(/[wv]/g, 'b')
    .replace(/f/g, 'ph')
    .replace(/z/g, 'j');

/** The Roman spellings a Devanagari word could be typed as. */
export function romanKeys(word: string): string[] {
  let s = '';
  const chars = [...word];
  chars.forEach((c, i) => {
    if (c === 'ं' || c === 'ँ') s += /[पफबभम]/.test(chars[i + 1] ?? '') ? 'm' : 'n';
    else if (c === 'ः') s += 'h';
    else if (MATRA[c]) s += MATRA[c];
    else if (LATIN[c]) {
      s += LATIN[c];
      const next = chars[i + 1] ?? '';
      if (/[क-ह]/.test(c) && !MATRA[next] && next !== '्') s += '\u0001'; // the unwritten अ
    }
  });
  const full = s.replace(/\u0001/g, 'a');
  const open = s.replace(/\u0001$/, '');
  const noFinal = open.replace(/\u0001/g, 'a');
  // as spoken, some inner अ are silent too: सरकार → "sarkar"
  let spoken = open;
  for (let at = spoken.indexOf('\u0001'); at >= 0; at = spoken.indexOf('\u0001')) {
    const silent = /[aeiou][^aeiou]{1,2}$/.test(spoken.slice(0, at)) && /^[^aeiou\u0001]{1,2}[aeiou]/.test(spoken.slice(at + 1));
    spoken = spoken.slice(0, at) + (silent ? '' : 'a') + spoken.slice(at + 1);
  }
  return [...new Set([full, noFinal, spoken].map(loose))];
}

let index: Map<string, string[]> | null = null;
const known = new Set(WORDS);
function dictionary(): Map<string, string[]> {
  if (!index) {
    index = new Map();
    for (const w of WORDS) {
      for (const k of romanKeys(w)) {
        const list = index.get(k) ?? [];
        if (!list.includes(w)) index.set(k, [...list, w]);
      }
    }
  }
  return index;
}

const STORE = 'patra-learned-words';
function learned(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? '{}') as Record<string, string>;
  } catch {
    return {};
  }
}
export function remember(roman: string, word: string): void {
  try {
    localStorage.setItem(STORE, JSON.stringify({ ...learned(), [roman.toLowerCase()]: word }));
  } catch {
    /* storage blocked or full: the suggestion still applied */
  }
}

/** What a space turns the word into. */
export function best(roman: string): string {
  const mine = learned()[roman.toLowerCase()];
  if (mine) return mine;
  const ruled = romanToNepali(roman);
  if (known.has(ruled)) return ruled;
  return dictionary().get(loose(roman))?.[0] ?? ruled;
}

/** Chips for the word being typed: best first, then other spellings and completions. */
export function suggest(roman: string, limit = 6): string[] {
  if (!roman) return [];
  const ruled = romanToNepali(roman);
  const key = loose(roman);
  const dict = dictionary();
  const out = new Set<string>([best(roman), ...(dict.get(key) ?? []), ruled]);
  if (key.length >= 3) {
    for (const [k, words] of dict) {
      if (out.size >= limit - 1) break;
      if (k.startsWith(key)) words.forEach((w) => out.add(w));
    }
  }
  for (const v of variants(ruled)) {
    if (out.size >= limit) break;
    out.add(v);
  }
  return [...out].slice(0, limit);
}

const WORD = /[A-Za-z~\\]+$/;
const BOUNDARY = /[\s,.?!;:)(\]["'/\-|=…]/;

/** The Roman word that ends at the caret, if any. */
export const wordBefore = (value: string, caret: number): string => WORD.exec(value.slice(0, caret))?.[0] ?? '';

/**
 * Called after a keystroke: when it ended a word (space, comma, full stop…), converts the word
 * before it. Typed digits become Devanagari and a full stop after Nepali becomes ।
 */
export function convertOnType(prev: string, next: string, caret: number): { value: string; caret: number } {
  const typed = next.length - prev.length;
  if (typed <= 0) return { value: next, caret };
  let value = next.slice(0, caret - typed) + nep(next.slice(caret - typed, caret)) + next.slice(caret);
  const last = value[caret - 1];
  if (!last || !BOUNDARY.test(last)) return { value, caret };
  const head = value.slice(0, caret - 1);
  const word = wordBefore(head, head.length);
  const converted = word ? head.slice(0, head.length - word.length) + best(word) : head;
  const end = last === '|' || (last === '.' && /[ऀ-ॿ]$/.test(converted)) ? '।' : last;
  value = converted + end + value.slice(caret);
  return { value, caret: converted.length + 1 };
}

/** Converts a word still in Roman letters when she leaves the field. */
export function convertTail(value: string): string {
  const word = wordBefore(value, value.length);
  return word ? value.slice(0, value.length - word.length) + best(word) : value;
}
