import { Check } from 'lucide-react';
import { usePaper } from '../../../core/db/hooks';
import { patch } from '../../../core/db/repo';
import type { Paper } from '../../../core/domain/types';
import { goBack } from '../../../core/lib/router';
import { useAutosave } from '../../../core/lib/useAutosave';
import { Header, Page } from '../../../ui/bits';
import { DetailsForm, type Details } from './DetailsForm';
import { t } from '../../../core/lib/i18n';

function Edit({ paper }: { paper: Paper }) {
  const { exam_name, subject, full_marks, pass_marks, time, instructions } = paper;
  const [details, setDetails, saveNow] = useAutosave<Details>({ exam_name, subject, full_marks, pass_marks, time, instructions }, (d) => patch<Paper>('papers', paper.id, d));
  return (
    <Page className="space-y-4">
      <DetailsForm value={details} onChange={setDetails} />
      <button
        className="btn-primary w-full"
        onClick={async () => {
          await saveNow();
          goBack(`/paper/${paper.id}`);
        }}
      >
        <Check size={20} /> {t('भयो')}
      </button>
    </Page>
  );
}

export function PaperDetails({ paperId }: { paperId: string }) {
  const data = usePaper(paperId);
  return (
    <>
      <Header title={t('प्रश्नपत्र विवरण')} back={`/paper/${paperId}`} />
      {data && <Edit paper={data.paper} />}
    </>
  );
}
