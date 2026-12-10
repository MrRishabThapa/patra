import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useClasses, useSchools } from '../../../core/db/hooks';
import { deleteClass, deleteSchool } from '../../../core/db/repo';
import type { School, SchoolClass } from '../../../core/domain/types';
import { classLabel, t } from '../../../core/lib/i18n';
import { Empty, Header, Page } from '../../../ui/bits';
import { confirmAsk, toast } from '../../../ui/feedback';
import { ClassForm, SchoolForm } from './SchoolForms';

function SchoolCard({ school, classes }: { school: School; classes: SchoolClass[] }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<SchoolClass | 'new' | null>(null);
  if (editing) return <SchoolForm school={school} onDone={() => setEditing(false)} onCancel={() => setEditing(false)} />;

  const dropSchool = async () => {
    if (!(await confirmAsk(t('विद्यालय हटाउने?'), t('हटाउनुहोस्'), school.name))) return;
    if (!(await deleteSchool(school.id))) toast(t('यो विद्यालयका प्रश्नपत्र वा ड्राफ्ट छन्, त्यसैले हटाउन मिलेन।'));
  };
  const dropClass = async (c: SchoolClass) => {
    if (!(await confirmAsk(t('कक्षा हटाउने?'), t('हटाउनुहोस्'), classLabel(c)))) return;
    if (!(await deleteClass(c.id))) toast(t('यो कक्षाका प्रश्नपत्र वा ड्राफ्ट छन्, त्यसैले हटाउन मिलेन।'));
  };

  return (
    <div className="card">
      <div className="flex items-start gap-1">
        <div className="min-w-0 flex-1">
          <div className="text-lg font-bold">{school.name}</div>
          {school.address && <div className="text-ink-2">{school.address}</div>}
        </div>
        <button className="iconbtn" aria-label={t('{name} सम्पादन', { name: school.name })} onClick={() => setEditing(true)}>
          <Pencil size={20} />
        </button>
        <button className="iconbtn" aria-label={t('{name} हटाउनुहोस्', { name: school.name })} onClick={dropSchool}>
          <Trash2 size={20} />
        </button>
      </div>
      <ul className="mt-2 divide-y divide-line">
        {classes.map((c) => (
          <li key={c.id} className="flex items-center gap-1">
            <span className="flex-1">{classLabel(c)}</span>
            <button className="iconbtn" aria-label={t('{name} सम्पादन', { name: classLabel(c) })} onClick={() => setForm(c)}>
              <Pencil size={18} />
            </button>
            <button className="iconbtn" aria-label={t('{name} हटाउनुहोस्', { name: classLabel(c) })} onClick={() => dropClass(c)}>
              <Trash2 size={18} />
            </button>
          </li>
        ))}
      </ul>
      {form ? (
        <div className="mt-2">
          <ClassForm key={form === 'new' ? 'new' : form.id} schoolId={school.id} klass={form === 'new' ? undefined : form} onDone={() => setForm(null)} onCancel={() => setForm(null)} />
        </div>
      ) : (
        <button className="btn-soft mt-2 w-full" onClick={() => setForm('new')}>
          <Plus size={20} /> {t('कक्षा थप्नुहोस्')}
        </button>
      )}
    </div>
  );
}

export function Schools() {
  const schools = useSchools();
  const classes = useClasses();
  const [adding, setAdding] = useState(false);
  return (
    <>
      <Header title={t('विद्यालय र कक्षा')} />
      <Page className="space-y-3">
        {schools?.length === 0 && !adding && <Empty title={t('कुनै विद्यालय थपिएको छैन')} />}
        {schools?.map((s) => <SchoolCard key={s.id} school={s} classes={classes?.filter((c) => c.school_id === s.id) ?? []} />)}
        {adding ? (
          <SchoolForm onDone={() => setAdding(false)} onCancel={() => setAdding(false)} />
        ) : (
          <button className="btn-primary w-full" onClick={() => setAdding(true)}>
            <Plus size={22} /> {t('विद्यालय थप्नुहोस्')}
          </button>
        )}
      </Page>
    </>
  );
}
