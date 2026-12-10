import { describe, expect, it } from 'vitest';
import { romanToNepali } from '../utils/rules';
import { best, convertOnType, suggest } from '../utils/suggest';

describe('रोमन → नेपाली', () => {
  it('follows the rules for plain words', () => {
    expect(romanToNepali('ghar')).toBe('घर');
    expect(romanToNepali('garcha')).toBe('गर्छ');
    expect(romanToNepali('huncha')).toBe('हुन्छ');
    expect(romanToNepali('chhan')).toBe('छन्');
    expect(romanToNepali('kaam')).toBe('काम');
    expect(romanToNepali('prashna')).toBe('प्रश्न');
    expect(romanToNepali('Nepal')).toBe('नेपल');
  });

  it('uses the word list where rules cannot know the spelling', () => {
    expect(best('nepal')).toBe('नेपाल');
    expect(best('vidyalaya')).toBe('विद्यालय');
    expect(best('uttar')).toBe('उत्तर');
    expect(best('sarkar')).toBe('सरकार');
    expect(best('anuched')).toBe('अनुच्छेद');
    expect(best('kam')).toBe('कम');
    expect(suggest('nepal')[0]).toBe('नेपाल');
  });

  it('converts a word when it ends, not while it is typed', () => {
    expect(convertOnType('nepa', 'nepal', 5)).toEqual({ value: 'nepal', caret: 5 });
    expect(convertOnType('nepal', 'nepal ', 6).value).toBe('नेपाल ');
    expect(convertOnType('यो ghar', 'यो ghar.', 8).value).toBe('यो घर।');
    expect(convertOnType('', '5', 1).value).toBe('५');
  });

  it('converts in the middle of a sentence and keeps the caret in place', () => {
    const r = convertOnType('घर nepalमा', 'घर nepal मा', 9);
    expect(r.value).toBe('घर नेपाल मा');
    expect(r.caret).toBe(r.value.indexOf(' मा') + 1);
  });
});
