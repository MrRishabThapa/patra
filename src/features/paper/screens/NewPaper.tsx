/** + → विद्यालय → कक्षा → विवरण → the question builder. */
import { ChevronRight, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useClasses, useSchools } from '../../../core/db/hooks';
import { addQuestion, createPaper } from '../../../core/db/repo';
import { DEFAULT_INSTRUCTIONS, presetFor, presetQuestions } from '../../../core/domain/presets';
import { finishFlow, navigate } from '../../../core/lib/router';
import { useAutosave } from '../../../core/lib/useAutosave';
import { classLabel, t } from '../../../core/lib/i18n';
import { Header, Page } from '../../../ui/bits';
import { DetailsForm, type Details } from './DetailsForm';
import { ClassForm, SchoolForm } from '../../account/screens/SchoolForms';

const Pick = ({ title, subtitle, onClick }: { title: string; subtitle?: string; onClick: () => void }) => (
  <button className="card flex w-full items-center justify-between gap-2 text-left" onClick={onClick}>
    <span className="min-w-0">
      <span className="block text-lg font-bold">{title}</span>
      {subtitle && <span className="block text-ink-2">{subtitle}</span>}
    </span>
    <ChevronRight className="shrink-0" />
  </button>
);

export function PickSchool({ back = '/', onPick = (id) => navigate(`/new/${id}`) }: { back?: string; onPick?: (id: string) => void }) {
  const schools = useSchools();
  const [adding, setAdding] = useState(false);
  const next = onPick;
  return (
    <>
      <Header title={t('विद्यालय छान्नुहोस्')} back={back} />
      <Page className="space-y-3">
        {schools?.map((s) => <Pick key={s.id} title={s.name} subtitle={s.address} onClick={() => next(s.id)} />)}
        {adding || schools?.length === 0 ? (
          <SchoolForm onDone={next} onCancel={schools?.length ? () => setAdding(false) : undefined} />
        ) : (
          <button className="btn-soft w-full" onClick={() => setAdding(true)}>
            <Plus size={22} /> {t('विद्यालय थप्नुहोस्')}
          </button>
        )}
      </Page>
    </>
  );
}

export function PickClass({ schoolId, back = '/new', onPick = (id) => navigate(`/new/${schoolId}/${id}`) }: { schoolId: string; back?: string; onPick?: (id: string) => void }) {
  const classes = useClasses(schoolId);
  const [adding, setAdding] = useState(false);
  const next = onPick;
  return (
    <>
      <Header title={t('कक्षा छान्नुहोस्')} back={back} />
      <Page className="space-y-3">
        {classes?.map((c) => <Pick key={c.id} title={classLabel(c)} onClick={() => next(c.id)} />)}
        {adding || classes?.length === 0 ? (
          <ClassForm schoolId={schoolId} onDone={next} onCancel={classes?.length ? () => setAdding(false) : undefined} />
        ) : (
          <button className="btn-soft w-full" onClick={() => setAdding(true)}>
            <Plus size={22} /> {t('कक्षा थप्नुहोस्')}
          </button>
        )}
      </Page>
    </>
  );
}

const draftKey = (classId: string) => `patra-new-paper:${classId}`;

function readDraft(classId: string): Details | null {
  try {
    return JSON.parse(localStorage.getItem(draftKey(classId)) ?? 'null') as Details | null;
  } catch {
    return null;
  }
}

function NewDetailsForm({ schoolId, classId, grade }: { schoolId: string; classId: string; grade: number | null }) {
  const preset = presetFor(grade);
  const created = useRef(false);
  const [busy, setBusy] = useState(false);
  // what she types here survives leaving the screen, even before the paper exists
  const [details, setDetails] = useAutosave<Details>(
    readDraft(classId) ?? { exam_name: '', subject: 'अनिवार्य नेपाली', full_marks: preset?.full_marks ?? null, pass_marks: null, time: preset?.time ?? '', instructions: DEFAULT_INSTRUCTIONS },
    (d) => {
      if (!created.current) localStorage.setItem(draftKey(classId), JSON.stringify(d));
    },
  );

  const create = async (withPreset: boolean) => {
    if (created.current) return;
    created.current = true;
    setBusy(true);
    (document.activeElement as HTMLElement | null)?.blur();
    const paper = await createPaper({ ...details, school_id: schoolId, class_id: classId, status: 'draft' });
    if (withPreset && grade) for (const q of presetQuestions(grade)) await addQuestion(paper.id, q.content, q.group);
    localStorage.removeItem(draftKey(classId));
    finishFlow(`/paper/${paper.id}`);
  };

  return (
    <Page className="space-y-4">
      <DetailsForm value={details} onChange={setDetails} />
      {preset && (
        <button className="btn-soft w-full" disabled={busy} onClick={() => void create(true)}>
          {t('CDC ढाँचाबाट सुरु गर्नुहोस्')}
        </button>
      )}
      <button className="btn-primary w-full" disabled={busy} onClick={() => void create(false)}>
        {t('प्रश्न थप्न सुरु गर्नुहोस्')}
      </button>
    </Page>
  );
}

export function NewDetails({ schoolId, classId }: { schoolId: string; classId: string }) {
  const classes = useClasses(schoolId);
  const klass = classes?.find((c) => c.id === classId);
  useEffect(() => {
    if (classes && !klass) navigate('/new', { replace: true });
  }, [classes, klass]);
  return (
    <>
      <Header title={t('प्रश्नपत्र विवरण')} back={`/new/${schoolId}`} />
      {klass && <NewDetailsForm schoolId={schoolId} classId={classId} grade={klass.grade} />}
    </>
  );
}
