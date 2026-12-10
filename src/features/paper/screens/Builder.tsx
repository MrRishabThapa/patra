/** The question builder: paper header, question cards, add button and the marks tracker. */
import { ArrowDown, ArrowUp, Copy, Eye, GripVertical, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { Fragment, useRef, useState, type PointerEvent } from 'react';
import { usePaper, useQuestions } from '../../../core/db/hooks';
import { addQuestion, duplicateQuestion, moveQuestion, remove, restore } from '../../../core/db/repo';
import { presetFor, presetQuestions } from '../../../core/domain/presets';
import { isEmptyContent, TEMPLATES } from '../../../core/domain/templates';
import type { Question } from '../../../core/domain/types';
import { classLabel, num, t } from '../../../core/lib/i18n';
import { addMarks } from '../../../core/lib/nepali';
import { navigate } from '../../../core/lib/router';
import { QuestionView } from '../components/Render';
import { syncNow } from '../../sync/utils/controller';
import { Header, Page } from '../../../ui/bits';
import { confirmAsk, toast } from '../../../ui/feedback';

interface Drag {
  id: string;
  startY: number;
  dy: number;
  to: number;
}

function QuestionCard({ q, n, last, drag, onGrip }: { q: Question; n: number; last: boolean; drag: Drag | null; onGrip: (e: PointerEvent<HTMLButtonElement>, phase: 'down' | 'move' | 'up' | 'cancel') => void }) {
  const open = () => navigate(`/paper/${q.paper_id}/q/${q.id}`);
  const dragging = drag?.id === q.id;
  const empty = isEmptyContent(q.content);
  const drop = async () => {
    if (!(await confirmAsk(t('प्रश्न नम्बर {n} हटाउने?', { n: num(n) }), t('हटाउनुहोस्')))) return;
    await remove('questions', q.id);
    toast(t('प्रश्न हटाइयो।'), { label: t('फिर्ता ल्याउनुहोस्'), run: () => void restore('questions', q.id) });
  };
  return (
    <article data-question={q.id} className={`card p-0 ${dragging ? 'relative z-10 opacity-90 shadow-xl' : ''}`} style={dragging ? { transform: `translateY(${drag.dy}px)` } : undefined}>
      <div className="flex items-center gap-2 pl-1 pr-3">
        <button
          className="iconbtn cursor-grab touch-none"
          aria-label={t('प्रश्न {n} तानेर सार्नुहोस्', { n: num(n) })}
          onPointerDown={(e) => onGrip(e, 'down')}
          onPointerMove={(e) => onGrip(e, 'move')}
          onPointerUp={(e) => onGrip(e, 'up')}
          onPointerCancel={(e) => onGrip(e, 'cancel')}
        >
          <GripVertical />
        </button>
        <button className="min-w-0 flex-1 py-3 text-left" onClick={open}>
          <span className="font-bold">{t('प्रश्न {n}', { n: num(n) })}</span>
          <span className="text-ink-2"> · {t(TEMPLATES[q.template_type].name)}</span>
        </button>
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-sm font-semibold ${empty ? 'bg-amber-soft text-amber' : 'bg-surface-2'}`}>{empty ? t('खाली') : q.marks ? t('{n} अङ्क', { n: num(q.marks) }) : t('अङ्क छैन')}</span>
      </div>
      <button className="relative mx-3 block max-h-40 w-[calc(100%-1.5rem)] overflow-hidden rounded-lg border border-line bg-white px-2 pb-2 text-left" onClick={open} aria-label={t('प्रश्न {n} सम्पादन गर्नुहोस्', { n: num(n) })}>
        <div className="paper pointer-events-none" style={{ fontSize: '10.5pt' }}>
          <QuestionView content={q.content} number={n} />
        </div>
      </button>
      <div className="flex justify-between px-2 py-1">
        <button className="iconbtn" aria-label={t('माथि सार्नुहोस्')} disabled={n === 1} onClick={() => void moveQuestion(q.paper_id, q.id, n - 2)}>
          <ArrowUp />
        </button>
        <button className="iconbtn" aria-label={t('तल सार्नुहोस्')} disabled={last} onClick={() => void moveQuestion(q.paper_id, q.id, n)}>
          <ArrowDown />
        </button>
        <button className="iconbtn" aria-label={t('सम्पादन')} onClick={open}>
          <Pencil size={21} />
        </button>
        <button className="iconbtn" aria-label={t('प्रतिलिपि')} onClick={() => void duplicateQuestion(q)}>
          <Copy size={21} />
        </button>
        <button className="iconbtn" aria-label={t('हटाउनुहोस्')} onClick={() => void drop()}>
          <Trash2 size={21} />
        </button>
      </div>
    </article>
  );
}

export function Builder({ paperId }: { paperId: string }) {
  const data = usePaper(paperId);
  const questions = useQuestions(paperId);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [busy, setBusy] = useState(false);
  const list = useRef<HTMLDivElement>(null);

  if (data === undefined || !questions) return null;
  if (data === null) return <Header title={t('प्रश्नपत्र भेटिएन')} back="/" />;
  const { paper, school, klass } = data;
  const total = addMarks(questions.map((q) => q.marks));
  const match = paper.full_marks !== null && total === paper.full_marks;
  const preset = presetFor(klass?.grade);

  const onGrip = (q: Question) => (e: PointerEvent<HTMLButtonElement>, phase: 'down' | 'move' | 'up' | 'cancel') => {
    if (phase === 'down') {
      e.currentTarget.setPointerCapture(e.pointerId);
      setDrag({ id: q.id, startY: e.pageY, dy: 0, to: questions.indexOf(q) });
    } else if (phase === 'move' && drag) {
      if (e.clientY < 140) window.scrollBy(0, -14);
      if (e.clientY > window.innerHeight - 140) window.scrollBy(0, 14);
      const others = [...(list.current?.querySelectorAll<HTMLElement>('[data-question]') ?? [])].filter((el) => el.dataset.question !== drag.id);
      const to = others.filter((el) => el.getBoundingClientRect().top + el.offsetHeight / 2 < e.clientY).length;
      setDrag({ ...drag, dy: e.pageY - drag.startY, to });
    } else if (phase === 'up' && drag) {
      void moveQuestion(paperId, drag.id, drag.to);
      setDrag(null);
    } else if (phase === 'cancel') setDrag(null);
  };

  const scaffold = async () => {
    if (!klass?.grade || busy) return;
    setBusy(true);
    for (const q of presetQuestions(klass.grade)) await addQuestion(paperId, q.content, q.group);
    setBusy(false);
  };

  return (
    <>
      <Header
        back="/"
        title={school?.name ?? ''}
        actions={
          <button className="iconbtn" aria-label={t('विवरण सम्पादन')} onClick={() => navigate(`/paper/${paperId}/details`)}>
            <Pencil size={21} />
          </button>
        }
      >
        <div className="px-2 text-ink-2">
          <div className="truncate font-semibold text-ink">{paper.exam_name || t('परीक्षाको नाम लेखिएको छैन')}</div>
          <div>
            {classLabel(klass)} · {t('पूर्णाङ्क')} {paper.full_marks === null ? '—' : num(paper.full_marks)}
          </div>
        </div>
      </Header>

      <Page className="pb-36">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold">{t('प्रश्नहरू')}</h2>
          <div className="flex gap-2">
            <button
              className="btn-plain min-h-[44px] px-3"
              onClick={() => {
                toast(t('सुरक्षित भयो।'));
                void syncNow();
              }}
            >
              <Save size={18} /> {t('सुरक्षित गर्नुहोस्')}
            </button>
            <button className="btn-soft min-h-[44px] px-3" onClick={() => navigate(`/paper/${paperId}/preview`)}>
              <Eye size={18} /> {t('पूर्वावलोकन')}
            </button>
          </div>
        </div>

        <div ref={list} className="space-y-3">
          {questions.map((q, i) => (
            <Fragment key={q.id}>
              {q.group_label && q.group_label !== questions[i - 1]?.group_label && <h3 className="pt-1 text-center font-bold">— {t('समूह ‘{g}’', { g: q.group_label })} —</h3>}
              {drag && drag.id !== q.id && drag.to === questions.filter((x) => x.id !== drag.id).indexOf(q) && <div className="h-1.5 rounded-full bg-accent" />}
              <QuestionCard q={q} n={i + 1} last={i === questions.length - 1} drag={drag} onGrip={onGrip(q)} />
            </Fragment>
          ))}
          {drag && drag.to >= questions.length - 1 && <div className="h-1.5 rounded-full bg-accent" />}
        </div>

        <button className="btn-primary mt-4 min-h-[60px] w-full text-lg" onClick={() => navigate(`/paper/${paperId}/add`)}>
          <Plus /> {t('प्रश्न नम्बर {n} थप्नुहोस्', { n: num(questions.length + 1) })}
        </button>
        {questions.length === 0 && preset && (
          <button className="btn-soft mt-2 w-full" disabled={busy} onClick={() => void scaffold()}>
            {t('CDC ढाँचाबाट सुरु गर्नुहोस्')}
          </button>
        )}
      </Page>

      <div
        className={`fixed inset-x-0 bottom-0 z-30 border-t border-line px-4 py-3 text-center text-lg font-bold ${match ? 'bg-accent text-on-accent' : 'bg-amber-soft text-amber'}`}
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 0.75rem)' }}
        role="status"
        data-testid="marks"
      >
        {t('अङ्क')}: {num(total)} / {paper.full_marks === null ? '—' : num(paper.full_marks)}
      </div>
    </>
  );
}
