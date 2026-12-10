import { describe, expect, it } from 'vitest';
import { autoMarks, newBlock, TEMPLATE_ORDER } from '../../../core/domain/templates';
import { marksLabel } from '../utils/marks';
import { sample } from '../utils/samples';

describe('marks as printed', () => {
  it('writes equal items as count × each', () => {
    const b = sample('matching');
    expect(marksLabel(b)).toBe('३ × १ = ३');
    b.override = 5;
    expect(marksLabel(b)).toBe('५');
  });

  it('adds up unequal items and leaves unmarked questions blank', () => {
    const b = newBlock('short');
    b.data.items = [{ id: '1', text: 'अ', marks: 2 }, { id: '2', text: 'आ', marks: 3 }];
    expect(marksLabel(b)).toBe('२ + ३ = ५');
    expect(marksLabel(newBlock('long'))).toBe('');
  });

  it('has a filled sample for every template', () => {
    for (const t of TEMPLATE_ORDER) expect(autoMarks(sample(t))).toBeGreaterThan(0);
  });
});
