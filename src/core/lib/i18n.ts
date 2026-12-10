/**
 * The interface language. Nepali is the source: strings are written in Nepali in the code and
 * lib/en.ts translates them. The printed paper and what she types are never translated.
 */
import { useSyncExternalStore } from 'react';
import { EN } from './en';
import { nep } from './nepali';

export type Lang = 'ne' | 'en';
const STORE = 'patra-lang';

function stored(): Lang {
  try {
    return localStorage.getItem(STORE) === 'en' ? 'en' : 'ne';
  } catch {
    return 'ne';
  }
}

let lang: Lang = stored();
const subs = new Set<() => void>();
if (typeof document !== 'undefined') document.documentElement.lang = lang;

export const getLang = (): Lang => lang;

export function setLang(next: Lang): void {
  lang = next;
  try {
    localStorage.setItem(STORE, next);
  } catch {
    /* private mode */
  }
  if (typeof document !== 'undefined') document.documentElement.lang = next;
  subs.forEach((f) => f());
}

export const useLang = (): Lang =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => void subs.delete(f);
    },
    getLang,
    getLang,
  );

/** `t('प्रश्न {n}', { n: num(3) })` */
export function t(text: string, vars?: Record<string, string | number>): string {
  const out = lang === 'en' ? (EN[text] ?? text) : text;
  return vars ? out.replace(/\{(\w+)\}/g, (all, key: string) => (key in vars ? String(vars[key]) : all)) : out;
}

/** A number as the interface shows it. (The paper always uses nep().) */
export const num = (v: number | string | null | undefined): string => (lang === 'en' ? String(v ?? '') : nep(v));

/** "कक्षा ९ (क)", or "Class 9 (क)" in English. */
export function classLabel(c?: { name: string; section: string; grade: number | null }): string {
  if (!c) return '';
  const name = lang === 'en' && c.grade ? `Class ${c.grade}` : c.name;
  return c.section ? `${name} (${c.section})` : name;
}
