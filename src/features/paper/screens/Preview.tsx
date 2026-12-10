/** A4 preview, PDF/print and sharing. */
import { CheckCircle2, Printer, Share2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { usePaper, useQuestions } from '../../../core/db/hooks';
import { patch } from '../../../core/db/repo';
import { isEmptyContent } from '../../../core/domain/templates';
import type { Paper } from '../../../core/domain/types';
import { num, t } from '../../../core/lib/i18n';
import { addMarks } from '../../../core/lib/nepali';
import { className, PaperSheet } from '../components/PaperSheet';
import { paperText } from '../utils/plaintext';
import { Header } from '../../../ui/bits';
import { toast } from '../../../ui/feedback';

const A4_PX = (210 / 25.4) * 96;

export function Preview({ paperId }: { paperId: string }) {
  const data = usePaper(paperId);
  const questions = useQuestions(paperId);
  const sheet = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(() => Math.min(1, (window.innerWidth - 16) / A4_PX));

  useEffect(() => {
    const fit = () => setZoom(Math.min(1, (document.documentElement.clientWidth - 16) / A4_PX));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  // the PDF takes its file name from the page title
  const title = data ? [data.paper.exam_name, className(data.klass), data.school?.name].filter(Boolean).join(' - ') : '';
  useEffect(() => {
    if (title) document.title = title;
    return () => {
      document.title = 'पत्र';
    };
  }, [title]);

  if (!data || !questions) return <Header title={t('पूर्वावलोकन')} back={`/paper/${paperId}`} />;
  const { paper, school, klass } = data;
  const empty = questions.filter((q) => isEmptyContent(q.content)).length;
  const total = addMarks(questions.filter((q) => !isEmptyContent(q.content)).map((q) => q.marks));

  const print = async () => {
    await document.fonts.ready;
    window.print();
  };

  const share = async () => {
    const text = paperText(sheet.current!);
    try {
      if (navigator.share) await navigator.share({ title, text });
      else {
        await navigator.clipboard.writeText(text);
        toast(t('प्रश्नपत्रको पाठ कपी भयो।'));
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast(t('साझा गर्न सकिएन।'));
    }
  };

  return (
    <>
      <Header title={t('पूर्वावलोकन')} back={`/paper/${paperId}`} />

      <div className="no-print mx-auto max-w-xl space-y-2 px-4 pt-3">
        {empty > 0 && <p className="rounded-ctl bg-amber-soft p-3 text-amber">{t('{n} वटा खाली प्रश्न कागजमा आउँदैनन्।', { n: num(empty) })}</p>}
        {paper.full_marks !== null && total !== paper.full_marks && (
          <p className="rounded-ctl bg-amber-soft p-3 text-amber">
            {t('अङ्क मिलेको छैन')}: {num(total)} / {num(paper.full_marks)}
          </p>
        )}
        <p className="text-sm text-ink-2">{t('PDF बनाउन: तलको बटन थिच्नुहोस् → माथि “PDF को रूपमा सेभ गर्नुहोस्” (Save as PDF) छान्नुहोस्। अनि त्यो फाइल Viber वा इमेलबाट पठाउनुहोस्।')}</p>
      </div>

      <div className="a4-wrap flex justify-center overflow-hidden px-2 pb-48 pt-3">
        <div className="a4" ref={sheet} style={{ zoom }}>
          <PaperSheet paper={paper} school={school} klass={klass} questions={questions} />
        </div>
      </div>

      <div className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface p-3" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 0.75rem)' }}>
        <div className="mx-auto grid max-w-xl grid-cols-2 gap-2">
          <button className="btn-primary col-span-2" onClick={() => void print()}>
            <Printer size={20} /> {t('PDF बनाउनुहोस् / प्रिन्ट')}
          </button>
          <button className="btn-plain" onClick={() => void share()}>
            <Share2 size={20} /> {t('साझा गर्नुहोस्')}
          </button>
          <button
            className="btn-soft"
            aria-pressed={paper.status === 'final'}
            onClick={() => void patch<Paper>('papers', paper.id, { status: paper.status === 'final' ? 'draft' : 'final' })}
          >
            <CheckCircle2 size={20} /> {paper.status === 'final' ? t('मस्यौदामा फर्काउनुहोस्') : t('अन्तिम बनाउनुहोस्')}
          </button>
        </div>
      </div>
    </>
  );
}
