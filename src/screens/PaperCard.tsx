import { Trash2 } from 'lucide-react';
import { deletePaper, restore } from '../db/repo';
import type { Paper, School, SchoolClass } from '../domain/types';
import { formatBS } from '../lib/bsdate';
import { navigate } from '../lib/router';
import { className } from '../paper/PaperSheet';
import { confirmAsk, toast } from '../ui/feedback';

export function StatusBadge({ status }: { status: Paper['status'] }) {
  return (
    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-sm font-semibold ${status === 'final' ? 'bg-accent-soft text-ink' : 'bg-amber-soft text-amber'}`}>
      {status === 'final' ? 'अन्तिम' : 'मस्यौदा'}
    </span>
  );
}

export function PaperCard({ paper, school, klass, deletable }: { paper: Paper; school?: School; klass?: SchoolClass; deletable?: boolean }) {
  const drop = async () => {
    if (!(await confirmAsk('यो प्रश्नपत्र हटाउने?', 'हटाउनुहोस्', paper.exam_name))) return;
    await deletePaper(paper.id);
    toast('प्रश्नपत्र हटाइयो।', { label: 'फिर्ता ल्याउनुहोस्', run: () => void restore('papers', paper.id) });
  };
  return (
    <div className="card flex items-center gap-2 p-0">
      <button className="min-w-0 flex-1 p-4 text-left" onClick={() => navigate(`/paper/${paper.id}`)}>
        <div className="flex items-start justify-between gap-2">
          <span className="min-w-0 truncate text-lg font-bold">{paper.exam_name || 'नाम नभएको परीक्षा'}</span>
          <StatusBadge status={paper.status} />
        </div>
        <div className="truncate text-ink-2">
          {school?.name} · {className(klass)}
        </div>
        <div className="text-sm text-ink-2">{formatBS(paper.created_at)}</div>
      </button>
      {deletable && (
        <button className="iconbtn mr-2" aria-label={`${paper.exam_name} हटाउनुहोस्`} onClick={drop}>
          <Trash2 size={20} />
        </button>
      )}
    </div>
  );
}
