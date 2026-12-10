/** One draft: its sets, and the way on to mixing them. */
import { ChevronRight, Loader2, Plus, Shuffle, Trash2, Wifi } from 'lucide-react';
import { useRef } from 'react';
import { addSet, deleteSet } from '../../../core/db/drafts';
import { useBank, useProject, useSets } from '../../../core/db/hooks';
import type { SetStatus } from '../../../core/domain/types';
import { classLabel, num, t } from '../../../core/lib/i18n';
import { navigate } from '../../../core/lib/router';
import { readSet } from '../utils/client';
import { Header, Page } from '../../../ui/bits';
import { confirmAsk } from '../../../ui/feedback';
import { OfflineNote, setName, useOnline, useReadings } from './shared';

const LABEL: Record<SetStatus, string> = {
  new: 'पाना थप्नुहोस्',
  queued: 'पढ्न बाँकी',
  error: 'त्रुटि',
  review: 'जाँच गर्नुहोस्',
  done: 'तयार',
};

export function DraftScreen({ projectId }: { projectId: string }) {
  const data = useProject(projectId);
  const sets = useSets(projectId);
  const bank = useBank(data?.project.class_id);
  const reading = useReadings();
  const online = useOnline();
  const adding = useRef(false);

  if (data === undefined || !sets) return null;
  if (data === null) return <Header title={t('ड्राफ्ट भेटिएन')} back="/drafts" />;
  const { project, school, klass } = data;
  const queued = sets.filter((s) => s.set.status === 'queued' && s.pages > 0 && !reading.get(s.set.id));

  const add = async () => {
    if (adding.current) return;
    adding.current = true;
    try {
      const set = await addSet(project);
      navigate(`/draft/${projectId}/set/${set.id}`);
    } finally {
      adding.current = false;
    }
  };
  const drop = async (id: string) => {
    if (await confirmAsk(t('यो सेट हटाउने?'), t('हटाउनुहोस्'), t('यसका सबै प्रश्न पनि हट्छन्।'))) await deleteSet(id);
  };

  return (
    <>
      <Header title={school?.name ?? ''} back="/drafts">
        <div className="px-2 text-ink-2">{classLabel(klass)}</div>
      </Header>
      <Page className="space-y-3 pb-32">
        <h2 className="text-xl font-bold">{t('सेटहरू थप्नुहोस्')}</h2>
        {!online && <OfflineNote />}
        {online && queued.length > 0 && (
          <div className="card space-y-2 border-accent">
            <p className="flex items-center gap-2 font-semibold">
              <Wifi size={20} /> {t('इन्टरनेट आयो। {n} सेट पढ्न बाँकी छ।', { n: num(queued.length) })}
            </p>
            <button className="btn-primary w-full" onClick={() => queued.forEach((s) => void readSet(s.set.id))}>
              {t('अहिले पढ्नुहोस्')}
            </button>
          </div>
        )}

        {sets.map(({ set, questions, pages }) => {
          const now = reading.get(set.id);
          const busy = now && !now.error;
          return (
            <div key={set.id} className="card flex items-center gap-1 p-0">
              <button className="flex min-w-0 flex-1 items-center justify-between gap-2 p-4 text-left" onClick={() => navigate(`/draft/${projectId}/set/${set.id}`)}>
                <span className="min-w-0">
                  <span className="block text-lg font-bold">{setName(set.set_no)}</span>
                  <span className="block text-ink-2">
                    {questions ? t('{n} प्रश्न', { n: num(questions) }) : t('{n} पाना', { n: num(pages) })}
                  </span>
                </span>
                {busy ? (
                  <span className="flex items-center gap-1 font-semibold text-accent">
                    <Loader2 size={18} className="animate-spin" /> {t('स्क्यान हुँदैछ…')}
                  </span>
                ) : (
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-sm font-semibold ${set.status === 'done' ? 'bg-accent-soft' : 'bg-amber-soft text-amber'}`}>{t(LABEL[set.status])}</span>
                )}
                <ChevronRight className="shrink-0" />
              </button>
              <button className="iconbtn mr-1" aria-label={t('{name} हटाउनुहोस्', { name: setName(set.set_no) })} onClick={() => void drop(set.id)}>
                <Trash2 size={20} />
              </button>
            </div>
          );
        })}

        <button className="btn-soft min-h-[60px] w-full text-lg" onClick={() => void add()}>
          <Plus /> {sets.length ? t('अर्को सेट थप्नुहोस्') : t('पहिलो सेट थप्नुहोस्')}
        </button>
      </Page>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface px-4 py-3" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 0.75rem)' }}>
        <div className="mx-auto max-w-xl">
          <p className="mb-1 text-center text-ink-2">{t('प्रश्न बैंकमा {n} प्रश्न', { n: num(bank?.questions.length ?? 0) })}</p>
          <button className="btn-primary w-full" disabled={!bank?.questions.length} onClick={() => navigate(`/draft/${projectId}/build`)}>
            <Shuffle size={20} /> {t('ड्राफ्ट बनाउनुहोस्')}
          </button>
        </div>
      </div>
    </>
  );
}
