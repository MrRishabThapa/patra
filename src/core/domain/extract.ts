/**
 * Turns what the AI says into question cards. The model is asked for strict JSON, but anything
 * may come back, so nothing here throws and nothing is dropped: what doesn't fit a template
 * becomes a स्वतन्त्र प्रश्न holding every piece of text it had.
 */
import { addMarks, parseNum, uid } from '../lib/nepali';
import { autoMarks, isEmptyBlock, newBlock, newContent, TEMPLATES, WRITING_KINDS } from './templates';
import type { Block, Content, GroupLabel, Range, SubQuestion, TemplateType, WritingKind } from './types';

export interface Extracted {
  slot: number | null;
  group: GroupLabel | null;
  content: Content;
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : v === undefined || v === null || v === '' ? [] : [v]);
const number = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : parseNum(str(v).replace(/[.)।]$/, ''));
  return n !== null && Number.isFinite(n) && n > 0 ? n : null;
};
/** Items may arrive as "text" or {text: "…"}. */
const textOf = (v: unknown): string => (isObj(v) ? str(v.text ?? v.question ?? v.sentence) : str(v));
const texts = (v: unknown) => list(v).map(textOf).filter(Boolean);
/** The app labels items (क), (ख)… itself, so a copied label would print twice. */
const unlabel = (s: string) => s.replace(/^\s*(\((?:[क-ह]|[०-९\d]{1,2}|[ivx]{1,4})\)|(?:[क-ह]|[०-९\d]{1,2})\))\s*/, '');

/* ---------- reading the JSON ---------- */

const noTrailingCommas = (s: string) => s.replace(/,(\s*[}\]])/g, '$1');
const tryParse = (s: string): unknown => {
  for (const candidate of [s, noTrailingCommas(s)]) {
    try {
      return JSON.parse(candidate);
    } catch {
      /* try the next one */
    }
  }
  return undefined;
};

/** Every complete {…} directly inside the "questions" array, plus whatever was cut off after them. */
function salvage(text: string): { items: unknown[]; rest: string } {
  const key = text.indexOf('"questions"');
  const open = text.indexOf('[', key < 0 ? 0 : key);
  const items: unknown[] = [];
  if (open < 0) return { items, rest: text };
  let depth = 0;
  let start = -1;
  let inString = false;
  let end = open + 1;
  for (let i = open + 1; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      if (c === '\\') i++;
      else if (c === '"') inString = false;
    } else if (c === '"') inString = true;
    else if (c === '{') {
      if (depth++ === 0) start = i;
    } else if (c === '}' && depth > 0) {
      if (--depth === 0) {
        const raw = text.slice(start, i + 1);
        items.push(tryParse(raw) ?? raw);
        end = i + 1;
      }
    } else if (c === ']' && depth === 0) {
      end = text.length;
      break;
    }
  }
  return { items, rest: text.slice(end).replace(/^[\s,\]}`]+/, '') };
}

function readItems(raw: string): { items: unknown[]; rest: string } {
  const text = raw.replace(/<think>[\s\S]*?<\/think>/g, '').replace(/```(?:json)?/gi, '').trim();
  const from = text.search(/[{[]/);
  if (from >= 0) {
    const parsed = tryParse(text.slice(from, Math.max(text.lastIndexOf('}'), text.lastIndexOf(']')) + 1));
    if (Array.isArray(parsed)) return { items: parsed, rest: '' };
    if (isObj(parsed)) return { items: Array.isArray(parsed.questions) ? parsed.questions : [parsed], rest: '' };
  }
  return salvage(text);
}

/* ---------- one block ---------- */

/** "भन्ने [[माया]] गर्ने" → the plain text and where the underlines go. */
export function readUnderlines(marked: string): { text: string; underlines: Range[] } {
  let text = '';
  const underlines: Range[] = [];
  let at = 0;
  for (const m of marked.matchAll(/\[\[([\s\S]*?)\]\]/g)) {
    text += marked.slice(at, m.index);
    if (m[1]) underlines.push([text.length, text.length + m[1].length]);
    text += m[1];
    at = m.index + m[0].length;
  }
  return { text: text + marked.slice(at), underlines };
}

const unmark = (s: string) => s.replace(/\[\[|\]\]/g, '');
/** Printed blanks come as dots or underscores. */
const blanks = (s: string) => unmark(s).replace(/(\.{3,}|…{2,}|…\.+|_{2,}|▁+|-{4,})/g, '▁▁▁');

/** The nice per-item mark for a total, or null when it doesn't divide cleanly. */
const eachOf = (total: number | null, count: number): number | null => {
  if (!total || !count) return null;
  const each = total / count;
  return Number.isInteger(each * 4) ? each : null;
};

const withIds = (values: string[]) => values.map((text) => ({ id: uid(), text }));
const four = (options: unknown) => {
  const o = texts(options).map(unmark);
  while (o.length < 4) o.push('');
  return o;
};

function subQuestions(v: unknown): SubQuestion[] {
  return list(v)
    .map((s): SubQuestion => {
      const o = isObj(s) ? s : {};
      const options = texts(o.options);
      return { id: uid(), text: unlabel(unmark(textOf(s))), marks: number(o.marks), kind: options.length ? 'mcq' : '', options: four(options) };
    })
    .filter((s) => s.text);
}

/** Fills the template's data from the model's object; null when it doesn't fit. */
function build(type: TemplateType, q: Obj, total: number | null): Block | null {
  const block = newBlock(type) as Block;
  switch (block.type) {
    case 'matching': {
      const pairs = list(q.pairs);
      const left = (pairs.length ? pairs.map((p) => (isObj(p) ? str(p.a) : '')) : texts(q.left)).map(unmark);
      const right = (pairs.length ? pairs.map((p) => (isObj(p) ? str(p.b) : '')) : texts(q.right)).map(unmark);
      const rows = Math.max(left.length, right.length);
      // printed order, not the answers: shuffling would only move her page further from the book
      block.data = { pairs: Array.from({ length: rows }, (_, i) => ({ id: uid(), a: left[i] ?? '', b: right[i] ?? '' })), shuffle: false, each: eachOf(total, left.filter(Boolean).length) ?? 1 };
      break;
    }
    case 'blanks': {
      const sentences = texts(q.sentences ?? q.items).map(blanks);
      const passage = blanks(str(q.passage ?? q.text));
      // a passage followed by sentences is one text with the blanks in the sentences
      const both = passage && sentences.length;
      block.data = {
        bank: texts(q.bank),
        mode: passage ? 'passage' : 'sentences',
        sentences: withIds(passage ? [] : sentences.map(unlabel)),
        passage: both ? [passage, ...sentences].join('\n') : passage,
        each: 1,
      };
      break;
    }
    case 'passage':
    case 'poem':
      block.data = { passage: unmark(str(q.passage ?? q.text)), subs: subQuestions(q.subs ?? q.items) };
      break;
    case 'mcq':
      block.data = { items: list(q.items).map((i) => ({ id: uid(), text: unlabel(unmark(textOf(i))), options: four(isObj(i) ? i.options : q.options) })), each: 1 };
      break;
    case 'truefalse':
      block.data = { items: withIds(texts(q.items).map((s) => unlabel(unmark(s)))), each: 1 };
      break;
    case 'correction': {
      const sets = list(q.sets).map((s) => texts(isObj(s) ? s.options : s)).filter((s) => s.length);
      const items = texts(q.items ?? q.text).map((s) => unlabel(unmark(s)));
      block.data = { mode: sets.length ? 'choose' : 'rewrite', items: withIds(items), sets: sets.map((options) => ({ id: uid(), options })), each: 1 };
      // both on one question number doesn't fit: keep everything in a free question instead
      if (sets.length && items.length) return null;
      break;
    }
    case 'identify': {
      const read = readUnderlines(str(q.text ?? q.passage));
      for (const word of texts(q.underline)) {
        const at = read.text.indexOf(word);
        if (at >= 0 && !read.underlines.some(([a, b]) => a < at + word.length && b > at)) read.underlines.push([at, at + word.length]);
      }
      block.data = { text: read.text, underlines: read.underlines.sort((a, b) => a[0] - b[0]), each: 1 };
      break;
    }
    case 'transform':
      block.data = {
        passage: unmark(str(q.passage)),
        items: list(q.items).map((i) => ({ id: uid(), text: unlabel(unmark(textOf(i))), hint: isObj(i) ? str(i.hint).replace(/^\(|\)$/g, '') : '' })).filter((i) => i.text),
        each: 1,
      };
      break;
    case 'short':
      block.data = { items: list(q.items).map((i) => ({ id: uid(), text: unlabel(unmark(textOf(i))), marks: isObj(i) ? number(i.marks) : null })).filter((i) => i.text) };
      break;
    case 'long':
      block.data = { text: unmark(str(q.text ?? q.question ?? q.prompt)), marks: total };
      break;
    case 'writing': {
      const kind = (str(q.kind) in WRITING_KINDS ? str(q.kind) : 'essay') as WritingKind;
      block.data = { kind, prompt: unmark(str(q.prompt ?? q.text)), topics: withIds(texts(q.topics)), words: number(q.words), passage: unmark(str(q.passage)), marks: total };
      block.instruction = WRITING_KINDS[kind].instruction;
      break;
    }
    case 'custom':
      return null;
  }
  const instruction = unmark(str(q.instruction));
  if (instruction) block.instruction = instruction;
  // an empty form (or sub-parts lost in translation) means the text didn't fit
  if (isEmptyBlock(block) && !(block.type === 'writing' && instruction)) return null;
  if ((block.type === 'passage' || block.type === 'poem') && !block.data.subs.length) return null;
  return block;
}

const SKIP = new Set(['type', 'no', 'number', 'group', 'marks', 'kind', 'instruction', 'title', 'or', 'alt']);

/** Every string anywhere inside, in order, so a free question keeps all of the wording. */
function allText(v: unknown, key = ''): string[] {
  if (typeof v === 'string') return v.trim() ? [unmark(v.trim())] : [];
  if (Array.isArray(v)) return v.flatMap((x) => allText(x));
  if (isObj(v)) {
    return Object.entries(v)
      .filter(([k]) => !(key === '' && SKIP.has(k)))
      .flatMap(([k, x]) => (k === 'marks' && (typeof x === 'number' || typeof x === 'string') ? [`[${x}]`] : allText(x, k)));
  }
  return [];
}

function freeBlock(q: Obj, total: number | null): Block {
  const block = newBlock('custom');
  const body = str(q.body);
  const rest = allText(Object.fromEntries(Object.entries(q).filter(([k]) => k !== 'body')));
  let text = [body && unmark(body), ...rest].filter(Boolean).join('\n');
  block.instruction = unmark(str(q.instruction));
  // "…लेख्नुहोस् :" on the first line is the instruction, and the marks belong beside it
  const head = /^([^\n]+[:ः：])\s*\n/.exec(text);
  if (!block.instruction && head) {
    block.instruction = head[1];
    text = text.slice(head[0].length);
  }
  block.data = { title: unmark(str(q.title)), body: text, marks: total };
  return block;
}

/** Settles the marks so the card shows the printed total. */
function settle(block: Block, total: number | null): Block {
  if (!total) return block;
  switch (block.type) {
    case 'blanks':
    case 'mcq':
    case 'truefalse':
    case 'correction':
    case 'transform':
    case 'identify': {
      const count = (autoMarks({ ...block, data: { ...block.data, each: 1 } } as Block) ?? 0);
      const each = eachOf(total, count);
      if (each) block.data.each = each;
      break;
    }
    case 'passage':
    case 'poem': {
      const marks = block.data.subs.map((s) => s.marks);
      const each = eachOf(total, marks.length);
      if (marks.every((m) => m === null) && each) block.data.subs = block.data.subs.map((s) => ({ ...s, marks: each }));
      break;
    }
    case 'short': {
      const each = eachOf(total, block.data.items.length);
      if (block.data.items.every((i) => i.marks === null) && each) block.data.items = block.data.items.map((i) => ({ ...i, marks: each }));
      break;
    }
  }
  if (autoMarks(block) !== total) block.override = total;
  return block;
}

function toBlock(q: Obj): Block {
  // "marks": "२+२" is a sum
  const parts = str(q.marks).split('+').map((p) => number(p.split('=')[0].trim()));
  const total = typeof q.marks === 'number' ? number(q.marks) : parts.every((p) => p !== null) ? addMarks(parts) : number(str(q.marks).split('=').pop());
  const type = str(q.type) as TemplateType;
  let block: Block | null = null;
  try {
    block = type in TEMPLATES && type !== 'custom' ? build(type, q, total) : null;
  } catch {
    block = null;
  }
  return settle(block ?? freeBlock(q, total), total);
}

const GROUPS: Record<string, GroupLabel> = { क: 'क', ख: 'ख', ग: 'ग', a: 'क', b: 'ख', c: 'ग' };

function toQuestion(item: unknown): Extracted | null {
  const q: Obj = isObj(item) ? item : { type: 'custom', body: str(item) };
  const content = { ...toBlock(q), v: 1, alt: null } as Content;
  const other = q.or ?? q.alt;
  if (isObj(other)) content.alt = toBlock(other);
  if (isEmptyBlock(content) && !content.instruction && !content.alt) return null;
  const group = str(q.group).replace(/समूह|group|[\s‘’'"()]/gi, '').toLowerCase();
  return { slot: number(q.no ?? q.number), group: GROUPS[group] ?? null, content };
}

/** The questions in the model's answer. Empty only when the answer itself was empty. */
export function parseExtraction(raw: string): Extracted[] {
  const { items, rest } = readItems(raw);
  const out = items.map(toQuestion).filter((q): q is Extracted => q !== null);
  const leftover = rest.trim();
  if (leftover.length > 20) {
    const content = newContent('custom');
    if (content.type === 'custom') content.data = { title: '', body: leftover, marks: null };
    out.push({ slot: null, group: null, content });
  }
  // a set is numbered in order, and the number is what mixing goes by
  let last = 0;
  let group: GroupLabel | null = null;
  for (const q of out) {
    q.slot = q.slot !== null && Number.isInteger(q.slot) && q.slot < 100 ? q.slot : last + 1;
    last = q.slot;
    group = q.group ??= group;
  }
  return out;
}
