/** प्रश्न नम्बर N: pick a template; the box on top shows how it looks on paper. */
import { useState } from 'react';
import { useQuestions } from '../db/hooks';
import { TEMPLATE_ORDER, TEMPLATES } from '../domain/templates';
import type { TemplateType } from '../domain/types';
import { nep, uid } from '../lib/nepali';
import { navigate } from '../lib/router';
import { QuestionView } from '../paper/Render';
import { sample } from '../paper/samples';
import { Header, Page } from '../ui/bits';

export function TemplatePicker({ paperId }: { paperId: string }) {
  const questions = useQuestions(paperId);
  const [type, setType] = useState<TemplateType>('passage');
  const n = (questions?.length ?? 0) + 1;
  // replace this screen, so "back" from the form returns to the question list
  const open = () => navigate(`/paper/${paperId}/q/${uid()}?type=${type}`, { replace: true });

  return (
    <>
      <Header title={`प्रश्न नम्बर ${nep(n)}`} back={`/paper/${paperId}`} />
      <Page className="pb-32">
        <div className="mb-1 text-ink-2">कागजमा यस्तो देखिन्छ:</div>
        <div className="h-52 overflow-hidden rounded-card border border-line bg-white px-3 pb-3" data-testid="template-preview">
          <div className="paper" style={{ fontSize: '10.5pt' }}>
            <QuestionView content={sample(type)} number={n} />
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2" role="radiogroup" aria-label="प्रश्नको ढाँचा">
          {TEMPLATE_ORDER.map((t) => (
            <button key={t} role="radio" aria-checked={t === type} className={`min-h-[64px] rounded-ctl border px-3 py-2 text-left ${t === type ? 'border-accent bg-accent text-on-accent' : 'border-line bg-surface'}`} onClick={() => setType(t)}>
              <span className="block font-bold leading-snug">{TEMPLATES[t].name}</span>
              <span className={`block text-sm ${t === type ? '' : 'text-ink-2'}`}>{TEMPLATES[t].hint}</span>
            </button>
          ))}
        </div>
      </Page>
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface p-3" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 0.75rem)' }}>
        <button className="btn-primary mx-auto flex w-full max-w-xl" onClick={open}>
          “{TEMPLATES[type].name}” लेख्नुहोस्
        </button>
      </div>
    </>
  );
}
