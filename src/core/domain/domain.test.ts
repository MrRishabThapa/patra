import { describe, expect, it } from 'vitest';
import { formatBS, sameBSMonth } from '../lib/bsdate';
import { nep, parseNum } from '../lib/nepali';
import { presetFor, presetQuestions } from './presets';
import { seededShuffle } from './shuffle';
import { autoMarks, blockMarks, isEmptyContent, newBlock, newContent, TEMPLATE_ORDER } from './templates';
import { segments, shiftRanges, toggleUnderline } from './underline';

describe('numbers and dates', () => {
  it('uses Devanagari digits both ways', () => {
    expect(nep(75)).toBe('७५');
    expect(parseNum('७५')).toBe(75);
    expect(parseNum('2.5')).toBe(2.5);
    expect(parseNum('')).toBeNull();
    expect(parseNum('अ')).toBeNull();
  });

  it('shows Bikram Sambat dates', () => {
    expect(formatBS(new Date(2023, 3, 14))).toBe('२०८० बैशाख १');
    expect(formatBS(new Date(2026, 3, 14))).toBe('२०८३ बैशाख १');
    expect(sameBSMonth(new Date(2026, 3, 14), new Date(2026, 3, 30))).toBe(true);
    expect(sameBSMonth(new Date(2026, 3, 13), new Date(2026, 3, 14))).toBe(false);
  });
});

describe('templates', () => {
  it('starts every template empty with no marks', () => {
    for (const type of TEMPLATE_ORDER) {
      expect(isEmptyContent(newContent(type))).toBe(true);
      expect(autoMarks(newBlock(type))).toBeNull();
    }
  });

  it('counts only filled items, and lets a manual total win', () => {
    const b = newBlock('matching');
    b.data.pairs[0] = { id: '1', a: 'क', b: 'ख' };
    b.data.pairs[1] = { id: '2', a: 'ग', b: '' };
    b.data.each = 0.5;
    expect(blockMarks(b)).toBe(1);
    b.override = 5;
    expect(blockMarks(b)).toBe(5);
  });

  it('counts blanks and underlines', () => {
    const blanks = newBlock('blanks');
    blanks.data.sentences[0].text = 'म ▁▁▁ जान्छु र ▁▁▁ खान्छु।';
    expect(blockMarks(blanks)).toBe(2);
    const id = newBlock('identify');
    id.data.text = 'राम घर गयो';
    id.data.underlines = toggleUnderline(id.data.text, [], 4, 6);
    expect(blockMarks(id)).toBe(1);
  });

  it('builds the CDC patterns with blank marks and groups', () => {
    expect(presetFor(9)?.full_marks).toBe(75);
    expect(presetFor(8)?.full_marks).toBe(50);
    expect(presetFor(7)).toBeNull();
    const nine = presetQuestions(9);
    expect(new Set(nine.map((q) => q.group))).toEqual(new Set(['क', 'ख', 'ग']));
    expect(nine.every((q) => isEmptyContent(q.content) && autoMarks(q.content) === null)).toBe(true);
    expect(nine.at(-1)?.content.alt?.type).toBe('writing');
  });

  it('shuffles the same way each time and never in the original order', () => {
    const items = ['a', 'b', 'c', 'd'];
    expect(seededShuffle(items, 'x')).toEqual(seededShuffle(items, 'x'));
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) expect(seededShuffle(['1', '2'], seed)).toEqual(['2', '1']);
  });
});

describe('underlines', () => {
  const text = 'राम घर गयो';
  it('toggles a selection, ignoring surrounding spaces', () => {
    const on = toggleUnderline(text, [], 3, 7);
    expect(segments(text, on).find((s) => s.u)?.text).toBe('घर');
    expect(toggleUnderline(text, on, 4, 6)).toEqual([]);
  });

  it('follows the word when text is edited before, inside or after it', () => {
    const r = toggleUnderline(text, [], 4, 6);
    const under = (t: string, next = shiftRanges(text, t, r)) => segments(t, next).filter((s) => s.u).map((s) => s.text);
    expect(under('हरि र राम घर गयो')).toEqual(['घर']);
    expect(under('राम घर गयो।')).toEqual(['घर']);
    expect(under('राम घरमै गयो')).toEqual(['घर']);
    expect(under('राम गयो')).toEqual([]);
  });
});
