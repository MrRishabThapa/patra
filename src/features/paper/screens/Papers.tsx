import { Plus } from 'lucide-react';
import { useState } from 'react';
import { usePapers } from '../../../core/db/hooks';
import type { PaperStatus } from '../../../core/domain/types';
import { navigate } from '../../../core/lib/router';
import { Choices, Empty, Header, Page } from '../../../ui/bits';
import { PaperCard } from './PaperCard';
import { t } from '../../../core/lib/i18n';

export function Papers() {
  const papers = usePapers();
  const [filter, setFilter] = useState<PaperStatus | 'all'>('all');
  const shown = papers?.filter((p) => filter === 'all' || p.paper.status === filter);
  return (
    <>
      <Header title={t('प्रश्नपत्रहरू')} />
      <Page>
        <Choices value={filter} onChange={setFilter} options={[['all', t('सबै')], ['draft', t('मस्यौदा')], ['final', t('अन्तिम')]]} />
        <div className="mt-3 space-y-2">
          {shown?.map((p) => <PaperCard key={p.paper.id} {...p} deletable />)}
          {shown?.length === 0 && <Empty title={t('यहाँ कुनै प्रश्नपत्र छैन')} />}
        </div>
        <button className="btn-primary mt-4 w-full" onClick={() => navigate('/new')}>
          <Plus size={22} /> {t('नयाँ प्रश्नपत्र')}
        </button>
      </Page>
    </>
  );
}
