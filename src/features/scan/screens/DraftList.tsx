/** ड्राफ्ट tab, and school → class for a new draft. */
import { Layers, Plus, Trash2 } from 'lucide-react';
import { useRef } from 'react';
import { createProject, deleteProject } from '../../../core/db/drafts';
import { useProjects } from '../../../core/db/hooks';
import { formatBS } from '../../../core/lib/bsdate';
import { classLabel, num, t } from '../../../core/lib/i18n';
import { finishFlow, navigate } from '../../../core/lib/router';
import { Empty, Header, Page } from '../../../ui/bits';
import { confirmAsk } from '../../../ui/feedback';
import { PickClass, PickSchool } from '../../paper/screens/NewPaper';

export function DraftList() {
  const projects = useProjects();
  const drop = async (id: string) => {
    if (await confirmAsk(t('यो ड्राफ्ट हटाउने?'), t('हटाउनुहोस्'), t('जाँचिसकेका प्रश्न प्रश्न बैंकमा रहन्छन्।'))) await deleteProject(id);
  };
  return (
    <>
      <Header title={t('ड्राफ्ट')} />
      <Page className="space-y-3">
        <button className="btn-primary min-h-[60px] w-full text-lg" onClick={() => navigate('/drafts/new')}>
          <Plus /> {t('नयाँ ड्राफ्ट')}
        </button>
        {projects?.map(({ project, school, klass, sets }) => (
          <div key={project.id} className="card flex items-center gap-2 p-0">
            <button className="min-w-0 flex-1 p-4 text-left" onClick={() => navigate(`/draft/${project.id}`)}>
              <div className="truncate text-lg font-bold">{school?.name}</div>
              <div className="text-ink-2">
                {classLabel(klass)} · {t('{n} सेट', { n: num(sets) })}
              </div>
              <div className="text-sm text-ink-2">{formatBS(project.created_at)}</div>
            </button>
            <button className="iconbtn mr-2" aria-label={t('{name} हटाउनुहोस्', { name: `${school?.name ?? ''} ${classLabel(klass)}` })} onClick={() => void drop(project.id)}>
              <Trash2 size={20} />
            </button>
          </div>
        ))}
        {projects?.length === 0 && (
          <Empty title={t('अहिलेसम्म कुनै ड्राफ्ट छैन')}>
            <Layers className="mx-auto mb-2" />
            {t('नमुना प्रश्नका सेटहरू स्क्यान गर्नुहोस् र तिनबाट नयाँ प्रश्नपत्र मिलाउनुहोस्।')}
          </Empty>
        )}
      </Page>
    </>
  );
}

export const NewDraftSchool = () => <PickSchool back="/drafts" onPick={(id) => navigate(`/drafts/new/${id}`)} />;

export function NewDraftClass({ schoolId }: { schoolId: string }) {
  const made = useRef(false);
  const start = async (classId: string) => {
    if (made.current) return;
    made.current = true;
    const project = await createProject(schoolId, classId);
    finishFlow(`/draft/${project.id}`);
  };
  return <PickClass schoolId={schoolId} back="/drafts/new" onPick={(id) => void start(id)} />;
}
