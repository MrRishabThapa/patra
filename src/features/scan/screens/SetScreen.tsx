/** A set: first its pages, then the questions read from them, for her to check. */
import { Check, Eye, EyeOff, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { approveSet, saveSet } from '../../../core/db/drafts';
import { useCut, usePages, useSet, useSetQuestions } from '../../../core/db/hooks';
import { remove, restore } from '../../../core/db/repo';
import { TEMPLATES } from '../../../core/domain/templates';
import type { BankQuestion } from '../../../core/domain/types';
import { num, t } from '../../../core/lib/i18n';
import { goBack, navigate } from '../../../core/lib/router';
import { QuestionView } from '../../paper/components/Render';
import { Header, Page } from '../../../ui/bits';
import { confirmAsk, toast } from '../../../ui/feedback';
import { SetPages } from './SetPages';
import { PageViewer, setName } from './shared';

function Card({ q, projectId }: { q: BankQuestion; projectId: string }) {
  const open = () => navigate(`/draft/${projectId}/set/${q.set_id}/q/${q.id}`);
  const number = q.slot_number ?? 0;
  const drop = async () => {
    if (!(await confirmAsk(t('प्रश्न नम्बर {n} हटाउने?', { n: num(number) }), t('हटाउनुहोस्')))) return;
    await remove('bank_questions', q.id);
    toast(t('प्रश्न हटाइयो।'), { label: t('फिर्ता ल्याउनुहोस्'), run: () => void restore('bank_questions', q.id) });
  };
  return (
    <article className="card p-0">
      <div className="flex items-center gap-2 pl-3 pr-1">
        <button className="min-w-0 flex-1 py-3 text-left" onClick={open}>
          <span className="font-bold">{t('प्रश्न {n}', { n: num(number) })}</span>
          <span className="text-ink-2">
            {' '}
            · {t(TEMPLATES[q.template_type].name)}
            {q.group_label && ` · ${t('समूह ‘{g}’', { g: q.group_label })}`}
          </span>
        </button>
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-sm font-semibold ${q.marks ? 'bg-surface-2' : 'bg-amber-soft text-amber'}`}>{q.marks ? t('{n} अङ्क', { n: num(q.marks) }) : t('अङ्क छैन')}</span>
        <button className="iconbtn" aria-label={t('प्रश्न {n} सम्पादन गर्नुहोस्', { n: num(number) })} onClick={open}>
          <Pencil size={20} />
        </button>
        <button className="iconbtn" aria-label={t('प्रश्न {n} हटाउनुहोस्', { n: num(number) })} onClick={() => void drop()}>
          <Trash2 size={20} />
        </button>
      </div>
      <div className="mx-3 mb-3 overflow-x-auto rounded-lg border border-line bg-white px-2 pb-2">
        <div className="paper" style={{ fontSize: '10.5pt' }}>
          <QuestionView content={q.content} number={number} />
        </div>
      </div>
    </article>
  );
}

export function SetScreen({ projectId, setId }: { projectId: string; setId: string }) {
  const set = useSet(setId);
  const pages = usePages(setId);
  const questions = useSetQuestions(setId);
  const cut = useCut(setId);
  const [looking, setLooking] = useState(false);
  const back = `/draft/${projectId}`;

  if (set === undefined || !pages || !questions) return null;
  if (set === null) return <Header title={t('सेट भेटिएन')} back={back} />;
  const checking = set.status === 'review' || set.status === 'done';

  const approve = async () => {
    await approveSet(setId);
    toast(t('प्रश्न बैंकमा राखियो।'));
    goBack(back);
  };
  const again = async () => {
    if (await confirmAsk(t('पानाहरू फेरि पढ्ने?'), t('फेरि पढ्नुहोस्'), t('अहिलेका प्रश्न र तपाईंले गरेका सच्याइ हट्छन्।'))) await saveSet(setId, { status: 'new' });
  };

  return (
    <>
      <Header
        title={setName(set.set_no)}
        back={back}
        actions={
          checking &&
          pages.length > 0 && (
            <button className="btn-plain min-h-[44px] px-3" aria-pressed={looking} onClick={() => setLooking(!looking)}>
              {looking ? <EyeOff size={18} /> : <Eye size={18} />} {t('पाना हेर्नुहोस्')}
            </button>
          )
        }
      >
        {checking && looking && <PageViewer pages={pages} />}
      </Header>
      <Page className="space-y-3 pb-32">
        {!checking ? (
          <SetPages setId={setId} pages={pages} />
        ) : (
          <>
            {set.status === 'review' && cut && (
              <p className="rounded-ctl bg-amber-soft p-3 font-semibold text-amber" role="alert">
                {t('AI को उत्तर बीचमै रोकियो। अन्तिमतिरका प्रश्न छुटेका हुन सक्छन्। पानासँग हेर्नुहोस्, वा थोरै पानाको सेट बनाएर फेरि पढ्नुहोस्।')}
              </p>
            )}
            {set.status === 'review' && (
              <p className="rounded-ctl bg-amber-soft p-3 text-amber">{t('AI ले पढ्दा गल्ती हुन सक्छ। हरेक प्रश्न पानासँग मिलाएर हेर्नुहोस्, विशेष गरी शुद्ध–अशुद्ध शब्द।')}</p>
            )}
            {questions.map((q) => (
              <Card key={q.id} q={q} projectId={projectId} />
            ))}
            {set.status === 'review' && pages.length > 0 && (
              <button className="btn-plain w-full" onClick={() => void again()}>
                {t('फेरि पढ्नुहोस्')}
              </button>
            )}
          </>
        )}
      </Page>
      {set.status === 'review' && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface px-4 py-3" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 0.75rem)' }}>
          <button className="btn-primary mx-auto flex w-full max-w-xl" disabled={!questions.length} onClick={() => void approve()}>
            <Check size={20} /> {t('जाँच भयो, प्रश्न बैंकमा राख्नुहोस्')}
          </button>
        </div>
      )}
    </>
  );
}
