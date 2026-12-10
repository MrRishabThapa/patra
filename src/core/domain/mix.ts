/**
 * Mixing questions from several sets into one paper.
 *  - full exam: one question for every question number, as close to the target marks as possible
 *  - short test: any numbers, at most one of each, adding up to exactly the target
 * Both pick evenly among all the combinations that work, and keep what she has locked.
 */
import { addMarks } from '../lib/nepali';
import type { DraftPick } from './types';

export interface Candidate {
  id: string;
  slot_number: number | null;
  marks: number | null;
}

export type Random = () => number;

/** Marks can be halves or quarters: count in quarters so sums are exact. */
const units = (marks: number | null) => Math.round((marks ?? 0) * 4);

export const totalOf = (questions: Candidate[]) => addMarks(questions.map((q) => q.marks));

const slotKey = (q: Candidate) => (q.slot_number === null ? q.id : String(q.slot_number));

function groupBySlot<T extends Candidate>(questions: T[]): T[][] {
  const map = new Map<string, T[]>();
  for (const q of questions) map.set(slotKey(q), [...(map.get(slotKey(q)) ?? []), q]);
  return [...map.values()];
}

/**
 * One choice from each group (or none, if allowed). ways[i] maps a sum to the number of ways
 * groups i… can make it.
 */
function table(groups: Candidate[][], optional: boolean): Map<number, number>[] {
  const ways: Map<number, number>[] = Array.from({ length: groups.length + 1 }, () => new Map());
  ways[groups.length].set(0, 1);
  for (let i = groups.length - 1; i >= 0; i--) {
    for (const [sum, n] of ways[i + 1]) {
      if (optional) ways[i].set(sum, (ways[i].get(sum) ?? 0) + n);
      for (const q of groups[i]) ways[i].set(sum + units(q.marks), (ways[i].get(sum + units(q.marks)) ?? 0) + n);
    }
  }
  return ways;
}

function draw<T extends Candidate>(groups: T[][], ways: Map<number, number>[], optional: boolean, target: number, random: Random): T[] {
  const out: T[] = [];
  let left = target;
  for (let i = 0; i < groups.length; i++) {
    const options: { q: T | null; n: number }[] = groups[i].map((q) => ({ q, n: ways[i + 1].get(left - units(q.marks)) ?? 0 }));
    if (optional) options.push({ q: null, n: ways[i + 1].get(left) ?? 0 });
    let at = random() * options.reduce((s, o) => s + o.n, 0);
    const chosen = options.find((o) => o.n > 0 && (at -= o.n) < 0) ?? options.filter((o) => o.n > 0).at(-1);
    if (chosen?.q) {
      out.push(chosen.q);
      left -= units(chosen.q.marks);
    }
  }
  return out;
}

export interface Mix<T> {
  picks: T[];
  total: number;
  /** false when the target can't be reached with these questions */
  exact: boolean;
}

const nearestTo = (sums: Iterable<number>, target: number) => [...sums].sort((a, b) => Math.abs(a - target) - Math.abs(b - target) || a - b)[0];

/** A question for every number. `locked` ones stay; their numbers aren't filled again. */
export function mixFull<T extends Candidate>(pool: T[], target: number | null, locked: T[] = [], random: Random = Math.random): Mix<T> {
  const taken = new Set(locked.map(slotKey));
  const groups = groupBySlot(pool.filter((q) => !taken.has(slotKey(q))));
  const ways = table(groups, false);
  const want = target === null ? null : units(target) - units(totalOf(locked));
  let rest: T[];
  if (want === null) rest = groups.map((g) => g[Math.floor(random() * g.length)]);
  else rest = draw(groups, ways, false, ways[0].has(want) ? want : (nearestTo(ways[0].keys(), want) ?? 0), random);
  const picks = [...locked, ...rest].sort(bySlot);
  return { picks, total: totalOf(picks), exact: target === null || totalOf(picks) === target };
}

export type ShortMix<T> = Mix<T> | { picks: null; below: number | null; above: number | null };

/** Questions adding up to exactly `target`, or the closest totals that can be made. */
export function mixShort<T extends Candidate>(pool: T[], target: number, locked: T[] = [], random: Random = Math.random): ShortMix<T> {
  const want = units(target) - units(totalOf(locked));
  const ids = new Set(locked.map((q) => q.id));
  const taken = new Set(locked.map(slotKey));
  const free = pool.filter((q) => !ids.has(q.id) && units(q.marks) > 0);
  // one of each question number if that can work, otherwise any questions
  const attempts = [groupBySlot(free.filter((q) => !taken.has(slotKey(q)))), free.map((q) => [q])];
  const reachable = new Set<number>();
  for (const groups of attempts) {
    const ways = table(groups, true);
    if (want >= 0 && ways[0].has(want)) {
      const picks = [...locked, ...draw(groups, ways, true, want, random)].sort(bySlot);
      return { picks, total: totalOf(picks), exact: true };
    }
    for (const s of ways[0].keys()) reachable.add(s + units(totalOf(locked)));
  }
  const goal = units(target);
  const below = [...reachable].filter((s) => s < goal && s > 0);
  const above = [...reachable].filter((s) => s > goal);
  return { picks: null, below: below.length ? Math.max(...below) / 4 : null, above: above.length ? Math.min(...above) / 4 : null };
}

function bySlot(a: Candidate, b: Candidate): number {
  return (a.slot_number ?? 999) - (b.slot_number ?? 999);
}

/**
 * Another question in place of `id`: same number first. A short test must keep its total,
 * so there only an equal-marks question will do.
 */
export function swapOne<T extends Candidate>(pool: T[], picks: T[], id: string, keepTotal: boolean, random: Random = Math.random): T | null {
  const old = picks.find((q) => q.id === id);
  if (!old) return null;
  const used = new Set(picks.map((q) => q.id));
  const usedSlots = new Set(picks.filter((q) => q.id !== id).map(slotKey));
  let options = pool.filter((q) => !used.has(q.id) && slotKey(q) === slotKey(old));
  if (keepTotal) {
    options = options.filter((q) => units(q.marks) === units(old.marks));
    if (!options.length) options = pool.filter((q) => !used.has(q.id) && !usedSlots.has(slotKey(q)) && units(q.marks) === units(old.marks));
  }
  return options.length ? options[Math.floor(random() * options.length)] : null;
}

export const toPicks = (questions: Candidate[], locked: Set<string>): DraftPick[] => questions.map((q) => ({ id: q.id, locked: locked.has(q.id) }));
