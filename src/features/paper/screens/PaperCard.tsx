import { Trash2 } from 'lucide-react';
import { deletePaper, restore } from '../../../core/db/repo';
import type { Paper, School, SchoolClass } from '../../../core/domain/types';
import { formatBS } from '../../../core/lib/bsdate';
import { navigate } from '../../../core/lib/router';
import { classLabel, t } from '../../../core/lib/i18n';
import { confirmAsk, toast } from '../../../ui/feedback';

export function StatusBadge({ status }: { status: Paper['status'] }) {
  return (
    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-sm font-semibold ${status === 'final' ? 'bg-accent-soft text-ink' : 'bg-amber-soft text-amber'}`}>
      {status === 'final' ? t('अन्तिम') : t('मस्यौदा')}
    </span>
  );
}

export function PaperCard({ paper, school, klass, deletable }: { paper: Paper; school?: School; klass?: SchoolClass; deletable?: boolean }) {
  const drop = async () => {
    if (!(await confirmAsk(t('यो प्रश्नपत्र हटाउने?'), t('हटाउनुहोस्'), paper.exam_name))) return;
    await deletePaper(paper.id);
    toast(t('प्रश्नपत्र हटाइयो।'), { label: t('फिर्ता ल्याउनुहोस्'), run: () => void restore('papers', paper.id) });
  };
  return (
    <div className="card flex items-center gap-2 p-0">
      <button className="min-w-0 flex-1 p-4 text-left" onClick={() => navigate(`/paper/${paper.id}`)}>
        <div className="flex items-start justify-between gap-2">
          <span className="min-w-0 truncate text-lg font-bold">{paper.exam_name || t('नाम नभएको परीक्षा')}</span>
          <StatusBadge status={paper.status} />
        </div>
        <div className="truncate text-ink-2">
          {school?.name} · {classLabel(klass)}
        </div>
        <div className="text-sm text-ink-2">{formatBS(paper.created_at)}</div>
      </button>
      {deletable && (
        <button className="iconbtn mr-2" aria-label={t('{name} हटाउनुहोस्', { name: paper.exam_name })} onClick={drop}>
          <Trash2 size={20} />
        </button>
      )}
    </div>
  );
}
