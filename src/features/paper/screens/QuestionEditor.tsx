/** One question's form. Everything saves as she types. */
import { Check, Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { db } from '../../../core/db/db';
import { questionsOf, saveQuestion } from '../../../core/db/repo';
import { blockMarks, newBlock, newContent, TEMPLATE_ORDER, TEMPLATES } from '../../../core/domain/templates';
import type { Block, Content, GroupLabel, TemplateType } from '../../../core/domain/types';
import { BlockEditor } from '../components/BlockEditor';
import { num, t as tr } from '../../../core/lib/i18n';
import { goBack, navigate } from '../../../core/lib/router';
import { useAutosave } from '../../../core/lib/useAutosave';
import { QuestionView } from '../components/Render';
import { Choices, Header, Page } from '../../../ui/bits';
import { confirmAsk, toast } from '../../../ui/feedback';

export interface Draft {
  content: Content;
  group: GroupLabel | null;
}

function Alternative({ content, onChange }: { content: Content; onChange: (alt: Block | null) => void }) {
  const [choosing, setChoosing] = useState(false);
  const alt = content.alt;

  if (!alt) {
    return choosing ? (
      <div className="card">
        <Choices<TemplateType | null>
          label={tr('अथवा प्रश्नको ढाँचा')}
          value={null}
          onChange={(kind) => {
            if (!kind) return;
            setChoosing(false);
            const block = newBlock(kind) as Block;
            // the same kind of writing on both sides is the usual choice
            if (block.type === 'writing' && content.type === 'writing') {
              block.data.kind = content.data.kind;
              block.data.words = content.data.words;
              block.instruction = content.instruction;
            }
            onChange(block);
          }}
          options={[content.type, ...TEMPLATE_ORDER.filter((k) => k !== content.type)].map((k) => [k, tr(TEMPLATES[k].name)])}
        />
      </div>
    ) : (
      <button className="btn-soft w-full" onClick={() => setChoosing(true)}>
        <Plus size={20} /> {tr('“अथवा” विकल्प थप्नुहोस्')}
      </button>
    );
  }

  const a = blockMarks(content);
  const b = blockMarks(alt);
  return (
    <section className="space-y-3 border-t-4 border-double border-line pt-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">{tr('अथवा')} · {tr(TEMPLATES[alt.type].name)}</h2>
        <button
          className="iconbtn"
          aria-label={tr('अथवा हटाउनुहोस्')}
          onClick={async () => {
            if (await confirmAsk(tr('“अथवा” प्रश्न हटाउने?'), tr('हटाउनुहोस्'))) onChange(null);
          }}
        >
          <Trash2 size={21} />
        </button>
      </div>
      <BlockEditor block={alt} onChange={onChange} />
      {a !== null && b !== null && a !== b && (
        <p className="rounded-ctl bg-amber-soft p-3 text-amber">
          {tr('दुई विकल्पको अङ्क फरक छ ({a} र {b})। जम्मामा पहिलोको अङ्क मात्र गनिन्छ।', { a: num(a), b: num(b) })}
        </p>
      )}
    </section>
  );
}

interface FormProps<D extends Draft> {
  number: number;
  back: string;
  initial: D;
  save: (draft: D) => Promise<void>;
  /** extra rows above the group choice */
  extra?: (draft: D, set: (changes: Partial<D>) => void) => ReactNode;
}

/** The form for one question, used for papers and for the question bank. */
export function QuestionForm<D extends Draft>({ number, back, initial, save, extra }: FormProps<D>) {
  const [draft, setDraft, saveNow] = useAutosave<D>(initial, save);
  const [preview, setPreview] = useState(false);
  const { content, group } = draft;
  const setBlock = (block: Block) => setDraft((d) => ({ ...d, content: { ...block, v: 1, alt: d.content.alt } as Content }));

  const done = async () => {
    try {
      await saveNow();
      toast(tr('सुरक्षित भयो।'));
      goBack(back);
    } catch {
      toast(tr('सुरक्षित हुन सकेन। फोनमा ठाउँ छ कि हेर्नुहोस्।'));
    }
  };

  return (
    <>
      <Header
        title={tr('प्रश्न नम्बर {n}', { n: num(number) })}
        back={back}
        actions={
          <button className="btn-primary min-h-[44px]" onClick={() => void done()}>
            <Check size={20} /> {tr('भयो')}
          </button>
        }
      >
        <div className="flex items-center justify-between px-2 text-ink-2">
          <span>
            {tr(TEMPLATES[content.type].name)} · {tr('{n} अङ्क', { n: num(blockMarks(content) ?? 0) })}
          </span>
          <button className="flex min-h-[40px] items-center gap-1 font-semibold text-accent" aria-pressed={preview} onClick={() => setPreview(!preview)}>
            {preview ? <EyeOff size={18} /> : <Eye size={18} />} {preview ? tr('लुकाउनुहोस्') : tr('कागजमा हेर्नुहोस्')}
          </button>
        </div>
      </Header>
      <Page className="space-y-4 pb-40">
        {preview && (
          <div className="overflow-x-auto rounded-card border border-line bg-white px-3 pb-3">
            <div className="paper" style={{ fontSize: '10.5pt' }}>
              <QuestionView content={content} number={number} />
            </div>
          </div>
        )}
        {extra?.(draft, (changes) => setDraft((d) => ({ ...d, ...changes })))}
        <Choices<GroupLabel | null> label={tr('समूह')} value={group} onChange={(g) => setDraft((d) => ({ ...d, group: g }))} options={[[null, tr('छैन')], ['क', 'क'], ['ख', 'ख'], ['ग', 'ग']]} />
        <BlockEditor block={content} onChange={setBlock} />
        <Alternative content={content} onChange={(alt) => setDraft((d) => ({ ...d, content: { ...d.content, alt } }))} />
        <button className="btn-primary w-full" onClick={() => void done()}>
          <Check size={20} /> {tr('भयो')}
        </button>
      </Page>
    </>
  );
}

export function QuestionEditor({ paperId, id, type }: { paperId: string; id: string; type: string | null }) {
  const [loaded, setLoaded] = useState<{ number: number; initial: Draft } | null>(null);

  useEffect(() => {
    let live = true;
    void (async () => {
      const [row, all] = await Promise.all([db.questions.get(id), questionsOf(paperId)]);
      if (!live) return;
      const known = type && type in TEMPLATES ? (type as TemplateType) : null;
      if (row?.deleted_at || (!row && !known)) return navigate(`/paper/${paperId}`, { replace: true });
      const at = all.findIndex((q) => q.id === id);
      setLoaded({
        number: at >= 0 ? at + 1 : all.length + 1,
        initial: row ? { content: row.content, group: row.group_label } : { content: newContent(known!), group: all.at(-1)?.group_label ?? null },
      });
    })();
    return () => {
      live = false;
    };
  }, [paperId, id, type]);

  return (
    loaded && (
      <QuestionForm<Draft> number={loaded.number} back={`/paper/${paperId}`} initial={loaded.initial} save={(d) => saveQuestion(paperId, id, d.content, d.group)} />
    )
  );
}
