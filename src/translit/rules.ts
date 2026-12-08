/** Phonetic rule table: Roman letters → Devanagari, one word at a time. */

const CONSONANTS: Record<string, string> = {
  ksh: 'क्ष', kSh: 'क्ष', chh: 'छ', gy: 'ज्ञ', yn: 'ञ', kh: 'ख', gh: 'घ', ng: 'ङ', ch: 'च', jh: 'झ', Th: 'ठ', Dh: 'ढ', th: 'थ', dh: 'ध',
  ph: 'फ', bh: 'भ', sh: 'श', Sh: 'ष', k: 'क', g: 'ग', c: 'च', C: 'छ', j: 'ज', z: 'ज', T: 'ट', D: 'ड', N: 'ण', t: 'त', d: 'द', n: 'न',
  p: 'प', f: 'फ', b: 'ब', m: 'म', y: 'य', r: 'र', l: 'ल', v: 'व', w: 'व', S: 'ष', s: 'स', h: 'ह', q: 'क', x: 'क्ष',
};

/** [on its own, after a consonant] */
const VOWELS: Record<string, [string, string]> = {
  rri: ['ऋ', 'ृ'], aa: ['आ', 'ा'], ai: ['ऐ', 'ै'], au: ['औ', 'ौ'], ee: ['ई', 'ी'], ii: ['ई', 'ी'], oo: ['ऊ', 'ू'], uu: ['ऊ', 'ू'],
  a: ['अ', ''], A: ['आ', 'ा'], i: ['इ', 'ि'], I: ['ई', 'ी'], u: ['उ', 'ु'], U: ['ऊ', 'ू'], e: ['ए', 'े'], o: ['ओ', 'ो'], R: ['ऋ', 'ृ'],
};

const SIGNS: Record<string, string> = { M: 'ं', '~': 'ँ', H: 'ः', '\\': '्' };

function match<T>(table: Record<string, T>, s: string, at: number): [string, T] | null {
  for (let len = 3; len > 0; len--) {
    const key = s.slice(at, at + len);
    if (key.length === len && Object.prototype.hasOwnProperty.call(table, key)) return [key, table[key]];
  }
  return null;
}

export function romanToNepali(input: string): string {
  // a keyboard that capitalises the first letter shouldn't turn "Nepal" into a retroflex ण
  const s = /^[A-Z][a-z~\\]*$/.test(input) ? input.toLowerCase() : input;
  let out = '';
  let open = false; // the last thing written is a consonant that can take a matra
  for (let i = 0; i < s.length; ) {
    // verb endings: गर्छ, हुन्छ, छन्, छु are typed with "ch"
    const tail = s.slice(i);
    const verb = /^(chh?)(a|an|u|au|in|es)$/.exec(tail);
    const c = verb ? ([verb[1], 'छ'] as [string, string]) : match(CONSONANTS, s, i);
    if (c) {
      out += (open ? '्' : '') + c[1];
      open = true;
      i += c[0].length;
      if (verb && verb[2] === 'an') return `${out}न्`;
      continue;
    }
    const v = match(VOWELS, s, i);
    if (v) {
      out += open ? v[1][1] : v[1][0];
      open = false;
      i += v[0].length;
      continue;
    }
    out += SIGNS[s[i]] ?? s[i];
    open = false;
    i += 1;
  }
  return out;
}

/** Nearby spellings to offer as chips: long/short vowels, त/ट, स/श/ष and so on. */
export function variants(word: string): string[] {
  const swaps: [string, string][] = [
    ['ि', 'ी'], ['ु', 'ू'], ['त', 'ट'], ['थ', 'ठ'], ['द', 'ड'], ['ध', 'ढ'], ['न', 'ण'], ['स', 'श'], ['श', 'ष'], ['च', 'छ'], ['व', 'ब'], ['ं', 'ँ'],
  ];
  const out = new Set<string>();
  // a consonant with the inherent अ may have been meant as आ: नेपल → नेपाल
  for (let i = word.length - 1; i >= 0; i--) {
    if (/[क-ह]/.test(word[i]) && !/[ा-्]/.test(word[i + 1] ?? '')) out.add(`${word.slice(0, i + 1)}ा${word.slice(i + 1)}`);
  }
  for (const [a, b] of swaps) {
    for (const [from, to] of [[a, b], [b, a]]) {
      const at = word.lastIndexOf(from);
      if (at >= 0) out.add(word.slice(0, at) + to + word.slice(at + 1));
    }
  }
  out.delete(word);
  return [...out];
}
