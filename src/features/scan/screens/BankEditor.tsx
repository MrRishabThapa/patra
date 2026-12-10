/** Correcting one question read from a set, with the pages at hand to compare. */
import { Eye, EyeOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { db } from '../../../core/db/db';
import { saveBankQuestion } from '../../../core/db/drafts';
import { usePages } from '../../../core/db/hooks';
import { t } from '../../../core/lib/i18n';
import { navigate } from '../../../core/lib/router';
import { NumberField } from '../../../ui/fields';
import { QuestionForm, type Draft } from '../../paper/screens/QuestionEditor';
import { PageViewer } from './shared';

interface BankDraft extends Draft {
  slot: number | null;
}

export function BankEditor({ projectId, setId, id }: { projectId: string; setId: string; id: string }) {
  const [initial, setInitial] = useState<BankDraft | null>(null);
  const [looking, setLooking] = useState(false);
  const pages = usePages(setId);
  const back = `/draft/${projectId}/set/${setId}`;

  useEffect(() => {
    let live = true;
    void db.bank_questions.get(id).then((q) => {
      if (!live) return;
      if (!q || q.deleted_at) return navigate(back, { replace: true });
      setInitial({ content: q.content, group: q.group_label, slot: q.slot_number });
    });
    return () => {
      live = false;
    };
  }, [id, back]);

  if (!initial) return null;
  return (
    <QuestionForm<BankDraft>
      number={initial.slot ?? 0}
      back={back}
      initial={initial}
      save={(d) => saveBankQuestion(id, d.content, d.group, d.slot)}
      extra={(draft, set) => (
        <>
          {!!pages?.length && (
            <>
              <button className="btn-plain w-full" aria-pressed={looking} onClick={() => setLooking(!looking)}>
                {looking ? <EyeOff size={18} /> : <Eye size={18} />} {t('पाना हेर्नुहोस्')}
              </button>
              {looking && <PageViewer pages={pages} />}
            </>
          )}
          <NumberField label={t('सेटमा प्रश्न नम्बर')} value={draft.slot} onChange={(slot) => set({ slot: slot === null ? null : Math.round(slot) })} />
        </>
      )}
    />
  );
}
