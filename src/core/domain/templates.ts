/**
 * The template registry: names, standard instructions, empty content and marks.
 * The matching renderer is in paper/Render.tsx and the form in editors/BlockEditor.tsx;
 * all three are keyed by TemplateType, so TypeScript flags a template that misses one.
 */
import { addMarks, uid } from '../lib/nepali';
import type { Block, BlockOf, Content, DataByType, SubQuestion, TemplateType, WritingKind } from './types';

export const WRITING_KINDS: Record<WritingKind, { name: string; instruction: string }> = {
  essay: { name: 'निबन्ध', instruction: 'कुनै एक शीर्षकमा निबन्ध लेख्नुहोस्।' },
  letter: { name: 'चिठी / निवेदन', instruction: 'दिइएको विषयमा निवेदन लेख्नुहोस्।' },
  news: { name: 'समाचार', instruction: 'दिइएका बुँदाका आधारमा समाचार लेख्नुहोस्।' },
  biography: { name: 'जीवनी', instruction: 'दिइएका बुँदाका आधारमा जीवनी लेख्नुहोस्।' },
  notes: { name: 'बुँदा टिपोट', instruction: 'दिइएको अनुच्छेद पढी मुख्य मुख्य बुँदा टिप्नुहोस्।' },
  summary: { name: 'सारांश', instruction: 'दिइएको अनुच्छेदको एक तिहाइमा सारांश लेख्नुहोस्।' },
  explain: { name: 'व्याख्या', instruction: 'तलको भनाइको व्याख्या गर्नुहोस्।' },
  dialogue: { name: 'संवाद', instruction: 'दिइएको विषयमा संवाद लेख्नुहोस्।' },
};

const item = () => ({ id: uid(), text: '' });
const times = <T>(n: number, make: () => T): T[] => Array.from({ length: n }, make);
export const newSub = (): SubQuestion => ({ id: uid(), text: '', marks: 1, kind: '', options: ['', '', '', ''] });

interface Meta<T extends TemplateType> {
  name: string;
  hint: string;
  instruction: string;
  data: () => DataByType[T];
}

export const TEMPLATES: { [T in TemplateType]: Meta<T> } = {
  passage: {
    name: 'अनुच्छेद / गद्यांश',
    hint: 'अनुच्छेद र उपप्रश्न',
    instruction: 'तलको अनुच्छेद पढी सोधिएका प्रश्नको उत्तर लेख्नुहोस्।',
    data: () => ({ passage: '', subs: times(4, newSub) }),
  },
  matching: {
    name: 'जोडा मिलाउनुहोस्',
    hint: 'समूह क र ख',
    instruction: 'समूह ‘क’ का शब्दसँग समूह ‘ख’ का अर्थ जोडा मिलाउनुहोस्।',
    data: () => ({ pairs: times(4, () => ({ id: uid(), a: '', b: '' })), shuffle: true, each: 1 }),
  },
  blanks: {
    name: 'खाली ठाउँ भर्नुहोस्',
    hint: 'वाक्य वा अनुच्छेद',
    instruction: 'उपयुक्त शब्द छानी खाली ठाउँ भर्नुहोस्।',
    data: () => ({ bank: [], mode: 'sentences', sentences: times(4, item), passage: '', each: 1 }),
  },
  poem: {
    name: 'कविता / श्लोक बोध',
    hint: 'कविता र प्रश्न',
    instruction: 'तलको कवितांश पढी सोधिएका प्रश्नको उत्तर लेख्नुहोस्।',
    data: () => ({ passage: '', subs: times(4, newSub) }),
  },
  mcq: {
    name: 'बहुवैकल्पिक',
    hint: 'चार विकल्प',
    instruction: 'सही विकल्प छानी लेख्नुहोस्।',
    data: () => ({ items: [{ ...item(), options: ['', '', '', ''] }], each: 1 }),
  },
  truefalse: {
    name: 'ठिक / बेठिक',
    hint: 'कथनहरू',
    instruction: 'तलका कथन ठिक भए ठिक र बेठिक भए बेठिक लेख्नुहोस्।',
    data: () => ({ items: times(4, item), each: 1 }),
  },
  correction: {
    name: 'शुद्ध पार्नुहोस्',
    hint: 'वर्णविन्यास',
    instruction: 'तलका वाक्यलाई शुद्ध पारी लेख्नुहोस्।',
    data: () => ({ mode: 'rewrite', items: times(4, item), sets: times(2, () => ({ id: uid(), options: ['', '', '', ''] })), each: 1 }),
  },
  identify: {
    name: 'पहिचान गर्नुहोस्',
    hint: 'पदवर्ग, समास, उखान…',
    instruction: 'तलको अनुच्छेदका रेखाङ्कित शब्दको पदवर्ग पहिचान गर्नुहोस्।',
    data: () => ({ text: '', underlines: [], each: 1 }),
  },
  transform: {
    name: 'रूपान्तरण गर्नुहोस्',
    hint: 'काल, वाच्य, कथन…',
    instruction: 'कोष्ठकमा दिइएको निर्देशनअनुसार वाक्य परिवर्तन गर्नुहोस्।',
    data: () => ({ passage: '', items: times(4, () => ({ ...item(), hint: '' })), each: 1 }),
  },
  short: {
    name: 'छोटो उत्तर',
    hint: 'धेरै साना प्रश्न',
    instruction: 'तलका प्रश्नको छोटो उत्तर लेख्नुहोस्।',
    data: () => ({ items: times(2, () => ({ ...item(), marks: 2 })) }),
  },
  long: {
    name: 'लामो उत्तर',
    hint: 'तर्कसहित, समीक्षात्मक',
    instruction: 'तर्कसहित उत्तर लेख्नुहोस्।',
    data: () => ({ text: '', marks: null }),
  },
  writing: {
    name: 'लेखन',
    hint: 'निबन्ध, निवेदन, सारांश…',
    instruction: WRITING_KINDS.essay.instruction,
    data: () => ({ kind: 'essay', prompt: '', topics: times(1, item), words: 150, passage: '', marks: null }),
  },
  custom: {
    name: 'स्वतन्त्र प्रश्न',
    hint: 'आफ्नै ढाँचा',
    instruction: '',
    data: () => ({ title: '', body: '', marks: null }),
  },
};

export const TEMPLATE_ORDER = Object.keys(TEMPLATES) as TemplateType[];

export function newBlock<T extends TemplateType>(type: T): BlockOf<T> {
  const t = TEMPLATES[type];
  return { type, instruction: t.instruction, override: null, data: t.data() } as unknown as BlockOf<T>;
}

export const newContent = (type: TemplateType): Content => ({ v: 1, alt: null, ...newBlock(type) }) as Content;

const filled = (s: string) => s.trim() !== '';
export const BLANK = /▁+|_{3,}/g;
const countBlanks = (s: string) => s.match(BLANK)?.length ?? 0;

/** The pieces that carry marks: either "count × each" or a list of separate marks. */
export function marksParts(b: Block): { count: number; each: number | null } | { list: (number | null)[] } {
  switch (b.type) {
    case 'matching':
      // an extra meaning with no word beside it is a distractor and carries no marks
      return { count: b.data.pairs.filter((p) => filled(p.a)).length, each: b.data.each };
    case 'blanks': {
      const texts = b.data.mode === 'passage' ? [b.data.passage] : b.data.sentences.map((s) => s.text);
      return { count: texts.reduce((n, s) => n + countBlanks(s), 0), each: b.data.each };
    }
    case 'passage':
    case 'poem':
      return { list: b.data.subs.filter((s) => filled(s.text)).map((s) => s.marks) };
    case 'mcq':
    case 'truefalse':
    case 'transform':
      return { count: b.data.items.filter((i) => filled(i.text)).length, each: b.data.each };
    case 'correction':
      return {
        count: b.data.mode === 'choose' ? b.data.sets.filter((s) => s.options.some(filled)).length : b.data.items.filter((i) => filled(i.text)).length,
        each: b.data.each,
      };
    case 'identify':
      return { count: b.data.underlines.length, each: b.data.each };
    case 'short':
      return { list: b.data.items.filter((i) => filled(i.text)).map((i) => i.marks) };
    case 'long':
    case 'writing':
    case 'custom':
      return { list: [b.data.marks] };
  }
}

/** The total from the items alone; null when nothing carries marks yet. */
export function autoMarks(b: Block): number | null {
  const p = marksParts(b);
  const total = 'list' in p ? addMarks(p.list) : addMarks([p.count * (p.each ?? 0)]);
  return total > 0 ? total : null;
}

export const blockMarks = (b: Block): number | null => b.override ?? autoMarks(b);

/** True when she hasn't typed anything yet (the instruction is prefilled, so it doesn't count). */
export function isEmptyBlock(b: Block): boolean {
  switch (b.type) {
    case 'matching':
      return !b.data.pairs.some((p) => filled(p.a) || filled(p.b));
    case 'blanks':
      return b.data.mode === 'passage' ? !filled(b.data.passage) : !b.data.sentences.some((s) => filled(s.text));
    case 'passage':
    case 'poem':
      return !filled(b.data.passage) && !b.data.subs.some((s) => filled(s.text));
    case 'mcq':
      return !b.data.items.some((i) => filled(i.text) || i.options.some(filled));
    case 'truefalse':
      return !b.data.items.some((i) => filled(i.text));
    case 'transform':
      return !filled(b.data.passage) && !b.data.items.some((i) => filled(i.text));
    case 'correction':
      return b.data.mode === 'choose' ? !b.data.sets.some((s) => s.options.some(filled)) : !b.data.items.some((i) => filled(i.text));
    case 'identify':
      return !filled(b.data.text);
    case 'short':
      return !b.data.items.some((i) => filled(i.text));
    case 'long':
      return !filled(b.data.text);
    case 'writing':
      return !filled(b.data.prompt) && !filled(b.data.passage) && !b.data.topics.some((t) => filled(t.text));
    case 'custom':
      return !filled(b.data.title) && !filled(b.data.body);
  }
}

/** Empty only if both sides of an अथवा are. */
export const isEmptyContent = (c: Content): boolean => isEmptyBlock(c) && (!c.alt || isEmptyBlock(c.alt));
