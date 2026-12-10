import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';
import { PatraDB } from '../db/db';
import { marksLabel } from '../../features/paper/utils/marks';
import { parseExtraction, readUnderlines } from './extract';
import { mixFull, mixShort, swapOne, totalOf, type Candidate } from './mix';
import { blockMarks } from './templates';

const q = (json: object) => parseExtraction(JSON.stringify({ questions: [json] }))[0];

describe('reading what the AI returns', () => {
  it('reads fenced JSON with prose, trailing commas and Devanagari numbers', () => {
    const raw = 'यहाँ छ:\n```json\n{"questions":[{"no":"१","group":"समूह ‘क’","type":"matching","instruction":"जोडा मिलाउनुहोस्","marks":"२","left":["मस्तक","शमन","टालो","सकस"],"right":["कपडाको टुक्रा","सास्ती","माथ","शान्ति","प्रकाश","अभिप्राय",],},]}\n```\nधन्यवाद';
    const [m] = parseExtraction(raw);
    expect(m).toMatchObject({ slot: 1, group: 'क' });
    expect(m.content.type).toBe('matching');
    expect(blockMarks(m.content)).toBe(2);
    expect(marksLabel(m.content)).toBe('४ × ०.५ = २');
    if (m.content.type === 'matching') {
      expect(m.content.data.pairs).toHaveLength(6);
      expect(m.content.data.shuffle).toBe(false);
    }
  });

  it('turns [[…]] into underlines and printed dots into blanks', () => {
    expect(readUnderlines('[[आफू]]भन्दा [[माया]] गर्ने')).toEqual({ text: 'आफूभन्दा माया गर्ने', underlines: [[0, 3], [9, 13]] });
    const id = q({ type: 'identify', marks: 3, text: '[[यी]] गुण [[रहेका]] छन्' });
    expect(blockMarks(id.content)).toBe(3);
    const blank = q({ type: 'blanks', marks: 2, sentences: ['‘दर्पण’को पर्यायवाची शब्द ............ हो ।', 'समूहवाची शब्द _____ हो ।'] });
    expect(blank.content.type === 'blanks' && blank.content.data.sentences[0].text).toContain('▁▁▁ हो');
    expect(marksLabel(blank.content)).toBe('२ × १ = २');
  });

  it('keeps a passage that comes with sentences, and does not repeat item labels', () => {
    const b = q({ type: 'blanks', passage: 'जमदार बा ऐना हेर्दै थिए ।', sentences: ['(क) पर्यायवाची शब्द ▁▁▁ हो ।', '(ख) विपरीतार्थी शब्द ▁▁▁ हो ।'], marks: 2 });
    expect(b.content).toMatchObject({ type: 'blanks', data: { mode: 'passage' } });
    expect(JSON.stringify(b.content)).toContain('जमदार बा');
    expect(marksLabel(b.content)).toBe('२ × १ = २');
    const s = q({ type: 'truefalse', items: ['(क) पहिलो', 'ख) दोस्रो', 'कलम राम्रो छ'] });
    expect(s.content.type === 'truefalse' && s.content.data.items.map((i) => i.text)).toEqual(['पहिलो', 'दोस्रो', 'कलम राम्रो छ']);
    const free = q({ type: 'custom', marks: 2, body: 'वाक्यमा प्रयोग गर्नुहोस् :\nहुने बिरुवाको चिल्लो पात' });
    expect(free.content).toMatchObject({ instruction: 'वाक्यमा प्रयोग गर्नुहोस् :', data: { body: 'हुने बिरुवाको चिल्लो पात' } });
  });

  it('keeps an अथवा and gives the marks to the sub-questions', () => {
    const p = q({ no: 8, type: 'transform', marks: 2, items: [{ text: 'म जान्छु।', hint: '(भूतकाल)' }], or: { type: 'long', text: 'देशको वर्णन गर्नुहोस्।', marks: 2 } });
    expect(p.content.alt?.type).toBe('long');
    expect(p.content.type === 'transform' && p.content.data.items[0].hint).toBe('भूतकाल');
    const passage = q({ type: 'passage', marks: 4, passage: 'अनुच्छेद', subs: ['एक?', 'दुई?', 'तीन?', 'चार?'] });
    expect(blockMarks(passage.content)).toBe(4);
    expect(passage.content.type === 'passage' && passage.content.data.subs.map((s) => s.marks)).toEqual([1, 1, 1, 1]);
  });

  it('never drops a question: anything that does not fit becomes a free question with all its text', () => {
    const odd = parseExtraction(JSON.stringify({ questions: [
      { no: 4, type: 'two-part', instruction: 'शुद्ध गर्नुहोस्', marks: '१+२', parts: [{ text: 'पहिलो भाग', marks: 1 }, { text: 'दोस्रो भाग', marks: 2 }] },
      { no: 5, type: 'passage', passage: 'प्रश्न नभएको अनुच्छेद', marks: 3 },
      'खाली अक्षर मात्र',
      { no: 7, type: 'correction', items: ['वाक्य'], sets: [['क', 'ख']] },
    ] }));
    expect(odd.map((o) => o.content.type)).toEqual(['custom', 'custom', 'custom', 'custom']);
    const body = (i: number) => (odd[i].content.type === 'custom' ? (odd[i].content.data as { body: string }).body : '');
    expect(body(0)).toContain('पहिलो भाग');
    expect(body(0)).toContain('दोस्रो भाग');
    expect(blockMarks(odd[0].content)).toBe(3);
    expect(body(1)).toContain('प्रश्न नभएको अनुच्छेद');
    expect(body(2)).toBe('खाली अक्षर मात्र');
    expect(body(3)).toContain('वाक्य');
    expect(odd.map((o) => o.slot)).toEqual([4, 5, 6, 7]);
  });

  it('keeps the complete questions of a cut-off answer, and the rest as text', () => {
    const cut = '{"questions":[{"no":1,"type":"long","text":"पूरा प्रश्न {ब्रेस} सहित","marks":4},{"no":2,"type":"long","text":"आधा मात्र आएको प्रश्न यहाँ';
    const out = parseExtraction(cut);
    expect(out).toHaveLength(2);
    expect(out[0].content).toMatchObject({ type: 'long', data: { text: 'पूरा प्रश्न {ब्रेस} सहित' } });
    expect(JSON.stringify(out[1].content)).toContain('आधा मात्र आएको प्रश्न');
    expect(parseExtraction('माफ गर्नुहोस्, म यो पाना पढ्न सक्दिनँ।')[0].content.type).toBe('custom');
    expect(parseExtraction('')).toEqual([]);
  });
});

/* ---------- mixing ---------- */

const bank: Candidate[] = [];
for (const set of [1, 2, 3]) for (let slot = 1; slot <= 6; slot++) bank.push({ id: `s${set}q${slot}`, slot_number: slot, marks: slot <= 2 ? 2 : slot <= 4 ? 4 : set === 3 ? 6 : 5 });
const seeded = (seed = 7) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const slots = (list: Candidate[]) => list.map((x) => x.slot_number);

describe('mixing sets', () => {
  it('takes one question for every number and hits the full marks', () => {
    for (let i = 1; i <= 25; i++) {
      const mix = mixFull(bank, 22, [], seeded(i));
      expect(slots(mix.picks)).toEqual([1, 2, 3, 4, 5, 6]);
      expect(mix).toMatchObject({ total: 22, exact: true });
    }
    expect(new Set(Array.from({ length: 25 }, (_, i) => mixFull(bank, 22, [], seeded(i + 1)).picks.map((x) => x.id).join())).size).toBeGreaterThan(10);
    expect(mixFull(bank, 75, [], seeded())).toMatchObject({ exact: false, total: 24 });
  });

  it('makes a short test of exactly the target, one of each number', () => {
    for (let i = 1; i <= 25; i++) {
      const mix = mixShort(bank, 20, [], seeded(i));
      if (!mix.picks) throw new Error('should be possible');
      expect(totalOf(mix.picks)).toBe(20);
      expect(new Set(slots(mix.picks)).size).toBe(mix.picks.length);
    }
  });

  it('says what totals are possible when the target is not', () => {
    const even = bank.filter((x) => x.marks === 2 || x.marks === 4);
    expect(mixShort(even, 7)).toEqual({ picks: null, below: 6, above: 8 });
    expect(mixShort([], 20)).toEqual({ picks: null, below: null, above: null });
  });

  it('keeps locked questions while reshuffling', () => {
    const locked = [bank.find((x) => x.id === 's2q5')!, bank.find((x) => x.id === 's3q1')!];
    for (let i = 1; i <= 15; i++) {
      const full = mixFull(bank, 22, locked, seeded(i));
      expect(full.picks).toEqual(expect.arrayContaining(locked));
      expect(slots(full.picks)).toEqual([1, 2, 3, 4, 5, 6]);
      const short = mixShort(bank, 11, locked, seeded(i));
      expect(short.picks).toEqual(expect.arrayContaining(locked));
      expect(totalOf(short.picks!)).toBe(11);
    }
  });

  it('swaps one question for another of the same number, keeping a short test’s total', () => {
    const picks = [bank.find((x) => x.id === 's1q5')!, bank.find((x) => x.id === 's1q1')!];
    expect(swapOne(bank, picks, 's1q5', false, seeded())?.slot_number).toBe(5);
    expect(swapOne(bank, picks, 's1q5', true, seeded())?.marks).toBe(5);
    expect(swapOne([picks[0]], picks, 's1q5', false)).toBeNull();
  });
});

describe('papers made before 1.2.0', () => {
  it('get their matching marks recounted by the left-hand words, and only those are re-sent', async () => {
    const name = 'before-1-2';
    // a version 1 database holding a SEE-style question: 4 words, 6 meanings, 1 mark each
    const old = new Dexie(name);
    old.version(1).stores({ schools: 'id, dirty', classes: 'id, school_id, dirty', papers: 'id, school_id, class_id, dirty', questions: 'id, paper_id, dirty', profiles: 'id, dirty', meta: 'key' });
    const rows = (a: string[], b: string[]) => a.length > b.length ? [] : b.map((x, i) => ({ id: `p${i}`, a: a[i] ?? '', b: x }));
    const matching = { type: 'matching', instruction: '', override: null, data: { pairs: rows(['क१', 'क२', 'क३', 'क४'], ['ख१', 'ख२', 'ख३', 'ख४', 'ख५', 'ख६']), shuffle: false, each: 1 }, v: 1, alt: null };
    const long = { type: 'long', instruction: '', override: null, data: { text: 'प्रश्न', marks: 4 }, v: 1, alt: null };
    const stamp = '2026-12-01T00:00:00.000Z';
    const q = (id: string, type: string, content: object, marks: number) => ({ id, paper_id: 'p', sort_order: 0, group_label: null, template_type: type, content, marks, created_at: stamp, updated_at: stamp, deleted_at: null, dirty: 0 });
    await old.table('questions').bulkPut([q('m', 'matching', matching, 6), q('l', 'long', long, 4), q('same', 'matching', { ...matching, override: 2 }, 2)]);
    old.close();

    const db = new PatraDB(name);
    const [m, l, same] = await Promise.all([db.questions.get('m'), db.questions.get('l'), db.questions.get('same')]);
    expect(m).toMatchObject({ marks: 4, dirty: 1 });
    expect(m!.updated_at > stamp).toBe(true);
    // nothing else was touched, so nothing else is re-sent
    expect(l).toMatchObject({ marks: 4, dirty: 0, updated_at: stamp });
    expect(same).toMatchObject({ marks: 2, dirty: 0, updated_at: stamp });
    db.close();
  });
});
