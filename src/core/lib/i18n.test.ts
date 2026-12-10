import { afterEach, describe, expect, it } from 'vitest';
import { PATCH_NOTES } from '../data/patchNotes';
import { TEMPLATES, WRITING_KINDS } from '../domain/templates';
import { MESSAGES } from '../../features/sync/utils/errors';
import { EN } from './en';
import { formatBS } from './bsdate';
import { classLabel, num, setLang, t } from './i18n';

const sources = import.meta.glob(['../../**/*.{ts,tsx}', '!../**/*.test.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const DEVANAGARI = /[ऀ-ॿ]/;

/** Every Nepali string the interface can ask to have translated. */
function wanted(): string[] {
  const out: string[] = [];
  for (const [file, code] of Object.entries(sources)) {
    if (file.endsWith('/en.ts')) continue;
    for (const m of code.matchAll(/\btr?\('((?:[^'\\]|\\.)*)'/g)) out.push(m[1]);
    // the scan and draft screens pass many strings through t() later, from constants
    if (/\/(scan|screens\/drafts)\//.test(file)) for (const m of code.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)) out.push(m[1]);
    for (const m of code.matchAll(/setError\('([^']+)'\)/g)) out.push(m[1]);
    if (/\/(errors|controller)\.ts$/.test(file)) for (const m of code.matchAll(/return '([^']+)'|\? '([^']+)'|: '([^']+)';/g)) out.push(m[1] ?? m[2] ?? m[3]);
    if (file.endsWith('/bits.tsx')) for (const m of code.matchAll(/label: '([^']+)'/g)) out.push(m[1]);
  }
  out.push(...Object.values(MESSAGES));
  out.push(...Object.values(TEMPLATES).flatMap((x) => [x.name, x.hint]));
  out.push(...Object.values(WRITING_KINDS).map((x) => x.name));
  out.push(...PATCH_NOTES.flatMap((n) => [n.title, ...n.items.flatMap((i) => [i.key, i.text])]));
  return [...new Set(out)].filter((s) => DEVANAGARI.test(s));
}

const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();

describe('English interface', () => {
  afterEach(() => setLang('ne'));

  it('has a translation for every string, keeping its placeholders', () => {
    const keys = wanted();
    expect(keys.length).toBeGreaterThan(250);
    expect(keys.filter((k) => !EN[k])).toEqual([]);
    expect(Object.keys(EN).filter((k) => holes(k) !== holes(EN[k]))).toEqual([]);
  });

  it('switches words, digits, dates and class names, and back', () => {
    const klass = { name: 'कक्षा ९', section: 'क', grade: 9 };
    setLang('en');
    expect(t('प्रश्न नम्बर {n}', { n: num(3) })).toBe('Question 3');
    expect(formatBS(new Date(2026, 3, 14))).toBe('2083 Baisakh 1');
    expect(classLabel(klass)).toBe('Class 9 (क)');
    setLang('ne');
    expect(t('प्रश्न नम्बर {n}', { n: num(3) })).toBe('प्रश्न नम्बर ३');
    expect(classLabel(klass)).toBe('कक्षा ९ (क)');
  });
});
