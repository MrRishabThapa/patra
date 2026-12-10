/** Underlines are stored as [start, end) offsets, so they have to move when the text is edited. */
import type { Range } from './types';

/** Sorts and merges overlapping or touching ranges. */
export function normalize(ranges: Range[]): Range[] {
  const out: Range[] = [];
  for (const [s, e] of [...ranges].filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0])) {
    const last = out[out.length - 1];
    if (last && s <= last[1]) last[1] = Math.max(last[1], e);
    else out.push([s, e]);
  }
  return out;
}

/** Adds an underline over the selection (trimmed of spaces), or removes one that already covers it. */
export function toggleUnderline(text: string, ranges: Range[], start: number, end: number): Range[] {
  let s = Math.max(0, Math.min(start, end));
  let e = Math.min(text.length, Math.max(start, end));
  while (s < e && /\s/.test(text[s])) s++;
  while (e > s && /\s/.test(text[e - 1])) e--;
  if (e <= s) return ranges;
  const overlapping = ranges.filter(([a, b]) => a < e && b > s);
  if (overlapping.some(([a, b]) => a <= s && b >= e)) return ranges.filter((r) => !overlapping.includes(r));
  return normalize([...ranges, [s, e]]);
}

/** Moves the ranges across one edit (found by the common start and end of the two strings). */
export function shiftRanges(before: string, after: string, ranges: Range[]): Range[] {
  if (before === after) return ranges;
  let p = 0;
  while (p < before.length && p < after.length && before[p] === after[p]) p++;
  let s = 0;
  while (s < before.length - p && s < after.length - p && before[before.length - 1 - s] === after[after.length - 1 - s]) s++;
  const oldEnd = before.length - s;
  const newEnd = after.length - s;
  const delta = newEnd - oldEnd;
  const move = (i: number, isEnd: boolean) => {
    if (i < p || (i === p && (isEnd || oldEnd > p))) return i;
    if (i >= oldEnd) return i + delta;
    return isEnd ? newEnd : p; // the edit replaced this point
  };
  return normalize(ranges.map(([a, b]) => [move(a, false), move(b, true)] as Range));
}

/** Splits text into plain and underlined pieces for rendering. */
export function segments(text: string, ranges: Range[]): { text: string; u: boolean }[] {
  const out: { text: string; u: boolean }[] = [];
  let at = 0;
  for (const [a, b] of normalize(ranges)) {
    if (a >= text.length) break;
    if (a > at) out.push({ text: text.slice(at, a), u: false });
    out.push({ text: text.slice(a, b), u: true });
    at = b;
  }
  if (at < text.length) out.push({ text: text.slice(at), u: false });
  return out;
}
