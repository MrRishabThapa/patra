/** Bikram Sambat dates. Every date shown in Patra goes through here. */
import NepaliDate from 'nepali-date-converter';
import { nep } from './nepali';

const MONTHS = ['बैशाख', 'जेठ', 'असार', 'साउन', 'भदौ', 'असोज', 'कात्तिक', 'मंसिर', 'पुस', 'माघ', 'फागुन', 'चैत'];

export function toBS(date: Date): { year: number; month: number; day: number } | null {
  try {
    const n = new NepaliDate(date);
    return { year: n.getYear(), month: n.getMonth(), day: n.getDate() };
  } catch {
    return null; // outside the calendar table
  }
}

/** "२०८३ मंसिर २२" */
export function formatBS(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  const bs = toBS(d);
  return bs ? `${nep(bs.year)} ${MONTHS[bs.month]} ${nep(bs.day)}` : '';
}

export function sameBSMonth(a: Date, b: Date): boolean {
  const x = toBS(a);
  const y = toBS(b);
  return !!x && !!y && x.year === y.year && x.month === y.month;
}

/** "२०८३ मंसिर २२, १४:०५" */
export function formatBSTime(iso: string): string {
  const d = new Date(iso);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${formatBS(d)}, ${nep(`${two(d.getHours())}:${two(d.getMinutes())}`)}`;
}
