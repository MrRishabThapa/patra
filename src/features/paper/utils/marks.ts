/** The right-aligned marks text, "४ × १ = ४" style. */
import { blockMarks, marksParts } from '../../../core/domain/templates';
import type { Block } from '../../../core/domain/types';
import { addMarks, nep } from '../../../core/lib/nepali';

export function marksLabel(b: Block): string {
  const total = blockMarks(b);
  if (total === null) return '';
  const p = marksParts(b);
  const list = 'list' in p ? p.list : Array.from({ length: p.count }, () => p.each);
  // a manual total that disagrees with the items is printed on its own
  if (list.length < 2 || list.some((m) => !m) || addMarks(list) !== total) return nep(total);
  if (list.every((m) => m === list[0])) return `${nep(list.length)} × ${nep(list[0])} = ${nep(total)}`;
  return list.length <= 6 ? `${list.map(nep).join(' + ')} = ${nep(total)}` : nep(total);
}

/** Sub-questions show their own marks only when they differ from each other. */
export function unequalMarks(marks: (number | null)[]): boolean {
  return new Set(marks).size > 1;
}
