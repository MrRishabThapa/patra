/** The structured form for each template: labelled fields, never one big box. */
import { Plus, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { autoMarks, newSub, TEMPLATES, WRITING_KINDS } from '../../../core/domain/templates';
import type { Block, DataByType, SubQuestion, WritingKind } from '../../../core/domain/types';
import { num, t } from '../../../core/lib/i18n';
import { kaLabel } from '../../../core/lib/nepali';
import { Choices } from '../../../ui/bits';
import { NumberField, TextField } from '../../../ui/fields';
import { IdentifyFields } from './IdentifyFields';
import { ListEditor } from './ListEditor';

const BLANK_MARK = '▁▁▁';

/** A sentence or passage with a button that drops a blank where the cursor is. */
function BlankField({ value, onChange, label, name, multiline }: { value: string; onChange: (v: string) => void; label?: string; name?: string; multiline?: boolean }) {
  const ref = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const insert = () => {
    const at = ref.current?.selectionStart ?? value.length;
    const before = value.slice(0, at);
    const gap = before && !/\s$/.test(before) ? ' ' : '';
    onChange(`${before}${gap}${BLANK_MARK} ${value.slice(at).replace(/^\s+/, '')}`);
  };
  return (
    <TextField
      label={label}
      name={name}
      multiline={multiline}
      rows={6}
      value={value}
      onChange={onChange}
      inputRef={ref}
      after={
        <button type="button" className="btn-plain mt-1.5 min-h-[40px] text-base" onPointerDown={(e) => e.preventDefault()} onClick={insert}>
          ▁▁ {t('खाली ठाउँ')}
        </button>
      }
    />
  );
}

function OptionFields({ options, onChange }: { options: string[]; onChange: (o: string[]) => void }) {
  return (
    <div className="mt-2 space-y-2">
      {options.map((o, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="w-8 shrink-0 text-ink-2">({kaLabel(i)})</span>
          <div className="flex-1">
            <TextField name={t('विकल्प {label}', { label: kaLabel(i) })} placeholder={t('विकल्प')} value={o} onChange={(v) => onChange(options.map((x, j) => (j === i ? v : x)))} />
          </div>
        </div>
      ))}
    </div>
  );
}

function SubFields({ subs, onChange }: { subs: SubQuestion[]; onChange: (s: SubQuestion[]) => void }) {
  return (
    <ListEditor<SubQuestion> title={t('उपप्रश्नहरू')} add={t('उपप्रश्न थप्नुहोस्')} items={subs} onChange={onChange} make={newSub}>
      {(s, update, label) => (
        <div className="space-y-2">
          <TextField name={t('उपप्रश्न {label}', { label })} placeholder={t('प्रश्न')} value={s.text} onChange={(text) => update({ text })} />
          <div className="flex items-end gap-2">
            <NumberField className="w-24" label={t('अङ्क')} value={s.marks} onChange={(marks) => update({ marks })} />
            <select className="field flex-1" aria-label={t('उपप्रश्न {label} को प्रकार', { label })} value={s.kind} onChange={(e) => update({ kind: e.target.value as SubQuestion['kind'] })}>
              <option value="">{t('प्रकार (ऐच्छिक)')}</option>
              <option value="short">{t('छोटो उत्तर')}</option>
              <option value="tf">{t('ठिक-बेठिक')}</option>
              <option value="mcq">{t('बहुवैकल्पिक')}</option>
            </select>
          </div>
          {s.kind === 'mcq' && <OptionFields options={s.options} onChange={(options) => update({ options })} />}
        </div>
      )}
    </ListEditor>
  );
}

function WordBank({ bank, onChange }: { bank: string[]; onChange: (b: string[]) => void }) {
  const [word, setWord] = useState('');
  const add = () => {
    const words = word.split(/[,،\s]+/).filter(Boolean);
    if (words.length) onChange([...bank, ...words]);
    setWord('');
  };
  return (
    <div>
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <TextField label={t('शब्द भण्डार (ऐच्छिक)')} placeholder={t('शब्द')} value={word} onChange={setWord} />
        </div>
        <button type="button" className="btn-soft" onClick={add} aria-label={t('शब्द थप्नुहोस्')}>
          <Plus size={20} />
        </button>
      </div>
      {bank.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {bank.map((w, i) => (
            <button key={`${w}-${i}`} type="button" className="chip" aria-label={t('{name} हटाउनुहोस्', { name: w })} onClick={() => onChange(bank.filter((_, j) => j !== i))}>
              {w} <X size={16} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function WritingFields({ block, onChange }: { block: Extract<Block, { type: 'writing' }>; onChange: (b: Block) => void }) {
  const d = block.data;
  const set = (changes: Partial<DataByType['writing']>) => onChange({ ...block, data: { ...d, ...changes } });
  const points = d.kind === 'biography' || d.kind === 'news';
  const passage = d.kind === 'notes' || d.kind === 'summary';
  const choose = (kind: WritingKind) => {
    // replace the instruction only while it is still the standard one
    const standard = block.instruction === WRITING_KINDS[d.kind].instruction;
    onChange({ ...block, instruction: standard ? WRITING_KINDS[kind].instruction : block.instruction, data: { ...d, kind, words: kind === 'essay' ? (d.words ?? 150) : null } });
  };
  return (
    <>
      <Choices label={t('लेखनको प्रकार')} value={d.kind} onChange={choose} options={Object.entries(WRITING_KINDS).map(([k, v]) => [k as WritingKind, t(v.name)])} />
      {passage && <TextField label={t('अनुच्छेद')} multiline rows={8} value={d.passage} onChange={(v) => set({ passage: v })} />}
      {passage && d.kind === 'summary' && <p className="text-ink-2">{t('सारांश अनुच्छेदको एक तिहाइ लम्बाइमा लेख्नुपर्छ।')}</p>}
      {!passage && d.kind !== 'essay' && <TextField label={d.kind === 'explain' ? t('भनाइ वा श्लोक') : t('विषय / निर्देशन')} multiline value={d.prompt} onChange={(v) => set({ prompt: v })} />}
      {(d.kind === 'essay' || points) && (
        <ListEditor title={points ? t('बुँदाहरू') : t('शीर्षकहरू')} items={d.topics} onChange={(topics) => set({ topics })} make={() => ({ text: '' })}>
          {(topic, update, label) => <TextField name={points ? t('बुँदा {label}', { label }) : t('शीर्षक {label}', { label })} value={topic.text} onChange={(text) => update({ text })} />}
        </ListEditor>
      )}
      <div className="grid grid-cols-2 gap-3">
        <NumberField label={t('शब्दसीमा')} placeholder={t('ऐच्छिक')} value={d.words} onChange={(words) => set({ words })} />
        <NumberField label={t('अङ्क')} value={d.marks} onChange={(marks) => set({ marks })} />
      </div>
    </>
  );
}

function Fields({ block, onChange }: { block: Block; onChange: (b: Block) => void }) {
  const set = (changes: object) => onChange({ ...block, data: { ...block.data, ...changes } } as Block);
  const each = (value: number | null, label: string) => <NumberField label={label} value={value} onChange={(v) => set({ each: v })} />;

  switch (block.type) {
    case 'matching':
      return (
        <>
          <ListEditor title={t('जोडाहरू')} items={block.data.pairs} onChange={(pairs) => set({ pairs })} make={() => ({ a: '', b: '' })}>
            {(p, update, label) => (
              <div className="grid grid-cols-2 gap-2">
                <TextField name={t('समूह क {label}', { label })} placeholder={t('समूह ‘क’ शब्द')} value={p.a} onChange={(a) => update({ a })} />
                <TextField name={t('समूह ख {label}', { label })} placeholder={t('समूह ‘ख’ अर्थ')} value={p.b} onChange={(b) => update({ b })} />
              </div>
            )}
          </ListEditor>
          <label className="flex min-h-[48px] items-center gap-3">
            <input type="checkbox" className="h-6 w-6 accent-[var(--accent)]" checked={block.data.shuffle} onChange={(e) => set({ shuffle: e.target.checked })} />
            {t('प्रिन्टमा समूह ‘ख’ को क्रम फेरबदल गर्ने')}
          </label>
          {each(block.data.each, t('प्रति जोडा अङ्क'))}
        </>
      );
    case 'blanks':
      return (
        <>
          <WordBank bank={block.data.bank} onChange={(bank) => set({ bank })} />
          <Choices value={block.data.mode} onChange={(mode) => set({ mode })} options={[['sentences', t('वाक्यहरू')], ['passage', t('अनुच्छेद')]]} />
          {block.data.mode === 'passage' ? (
            <BlankField label={t('अनुच्छेद')} multiline value={block.data.passage} onChange={(passage) => set({ passage })} />
          ) : (
            <ListEditor title={t('वाक्यहरू')} items={block.data.sentences} onChange={(sentences) => set({ sentences })} make={() => ({ text: '' })}>
              {(s, update, label) => <BlankField name={t('वाक्य {label}', { label })} value={s.text} onChange={(text) => update({ text })} />}
            </ListEditor>
          )}
          {each(block.data.each, t('प्रति खाली ठाउँ अङ्क'))}
        </>
      );
    case 'passage':
    case 'poem':
      return (
        <>
          <TextField label={block.type === 'poem' ? t('कविता / श्लोक') : t('अनुच्छेद')} multiline rows={8} value={block.data.passage} onChange={(passage) => set({ passage })} />
          <SubFields subs={block.data.subs} onChange={(subs) => set({ subs })} />
        </>
      );
    case 'mcq':
      return (
        <>
          <ListEditor title={t('प्रश्नहरू')} items={block.data.items} onChange={(items) => set({ items })} make={() => ({ text: '', options: ['', '', '', ''] })}>
            {(q, update, label) => (
              <>
                <TextField name={t('प्रश्न {label}', { label })} placeholder={t('प्रश्न')} value={q.text} onChange={(text) => update({ text })} />
                <OptionFields options={q.options} onChange={(options) => update({ options })} />
              </>
            )}
          </ListEditor>
          {each(block.data.each, t('प्रति प्रश्न अङ्क'))}
        </>
      );
    case 'truefalse':
      return (
        <>
          <ListEditor title={t('कथनहरू')} items={block.data.items} onChange={(items) => set({ items })} make={() => ({ text: '' })}>
            {(s, update, label) => <TextField name={t('कथन {label}', { label })} value={s.text} onChange={(text) => update({ text })} />}
          </ListEditor>
          {each(block.data.each, t('प्रति कथन अङ्क'))}
        </>
      );
    case 'correction':
      return (
        <>
          <Choices value={block.data.mode} onChange={(mode) => set({ mode })} options={[['rewrite', t('शुद्ध पारी लेख्ने')], ['choose', t('शुद्ध शब्द छान्ने')]]} />
          {block.data.mode === 'rewrite' ? (
            <ListEditor title={t('वाक्य वा शब्दहरू')} items={block.data.items} onChange={(items) => set({ items })} make={() => ({ text: '' })}>
              {(s, update, label) => <TextField name={t('वाक्य {label}', { label })} value={s.text} onChange={(text) => update({ text })} />}
            </ListEditor>
          ) : (
            <ListEditor title={t('विकल्प समूहहरू')} items={block.data.sets} onChange={(sets) => set({ sets })} make={() => ({ options: ['', '', '', ''] })}>
              {(s, update) => <OptionFields options={s.options} onChange={(options) => update({ options })} />}
            </ListEditor>
          )}
          {each(block.data.each, t('प्रति वटा अङ्क'))}
        </>
      );
    case 'identify':
      return (
        <>
          <IdentifyFields data={block.data} onChange={(data) => onChange({ ...block, data })} />
          {each(block.data.each, t('प्रति रेखाङ्कन अङ्क'))}
        </>
      );
    case 'transform':
      return (
        <>
          <TextField label={t('अनुच्छेद (ऐच्छिक)')} multiline value={block.data.passage} onChange={(passage) => set({ passage })} />
          <ListEditor title={t('वाक्यहरू')} items={block.data.items} onChange={(items) => set({ items })} make={() => ({ text: '', hint: '' })}>
            {(s, update, label) => (
              <div className="space-y-2">
                <TextField name={t('वाक्य {label}', { label })} placeholder={t('वाक्य')} value={s.text} onChange={(text) => update({ text })} />
                <TextField name={t('निर्देशन {label}', { label })} placeholder={t('निर्देशन, जस्तै: अज्ञात भूतकालमा')} value={s.hint} onChange={(hint) => update({ hint })} />
              </div>
            )}
          </ListEditor>
          {each(block.data.each, t('प्रति वाक्य अङ्क'))}
        </>
      );
    case 'short':
      return (
        <ListEditor title={t('प्रश्नहरू')} items={block.data.items} onChange={(items) => set({ items })} make={() => ({ text: '', marks: 2 })}>
          {(q, update, label) => (
            <div className="flex items-start gap-2">
              <div className="flex-1">
                <TextField name={t('प्रश्न {label}', { label })} placeholder={t('प्रश्न')} value={q.text} onChange={(text) => update({ text })} />
              </div>
              <NumberField className="w-20" name={t('प्रश्न {label} को अङ्क', { label })} placeholder={t('अङ्क')} value={q.marks} onChange={(marks) => update({ marks })} />
            </div>
          )}
        </ListEditor>
      );
    case 'long':
      return (
        <>
          <TextField label={t('प्रश्न')} multiline value={block.data.text} onChange={(text) => set({ text })} />
          <NumberField label={t('अङ्क')} value={block.data.marks} onChange={(marks) => set({ marks })} />
        </>
      );
    case 'writing':
      return <WritingFields block={block} onChange={onChange} />;
    case 'custom':
      return (
        <>
          <TextField label={t('शीर्षक (ऐच्छिक)')} value={block.data.title} onChange={(title) => set({ title })} />
          <TextField label={t('प्रश्न')} multiline rows={6} value={block.data.body} onChange={(body) => set({ body })} />
          <NumberField label={t('अङ्क')} value={block.data.marks} onChange={(marks) => set({ marks })} />
        </>
      );
  }
}

/** Templates whose marks come from a single "अङ्क" field need no separate total. */
const SINGLE = ['long', 'writing', 'custom'];

export function BlockEditor({ block, onChange }: { block: Block; onChange: (b: Block) => void }) {
  const auto = autoMarks(block);
  return (
    <div className="space-y-4">
      <TextField label={block.type === 'passage' ? t('मुख्य प्रश्न / निर्देशन') : t('निर्देशन')} multiline rows={2} value={block.instruction} placeholder={TEMPLATES[block.type].instruction} onChange={(instruction) => onChange({ ...block, instruction })} />
      <Fields block={block} onChange={onChange} />
      {!SINGLE.includes(block.type) && (
        <div>
          <NumberField
            label={block.type === 'passage' ? t('अनुच्छेदको कुल अङ्क') : t('कुल अङ्क')}
            value={block.override}
            placeholder={auto === null ? t('आफैँ जोडिन्छ') : num(auto)}
            onChange={(override) => onChange({ ...block, override })}
          />
          <p className="mt-1 text-sm text-ink-2">
            {block.override === null ? t('आफैँ जोडिएको: {n}', { n: num(auto ?? 0) }) : t('तपाईंले राख्नुभएको अङ्क (जोडफल {n})। खाली गरे आफैँ जोडिन्छ।', { n: num(auto ?? 0) })}
          </p>
        </div>
      )}
    </div>
  );
}

