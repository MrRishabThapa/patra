/** प्रश्नपत्र विवरण: shared by the new-paper flow and "edit details". */
import type { Paper } from '../../../core/domain/types';
import { NumberField, TextField } from '../../../ui/fields';
import { t } from '../../../core/lib/i18n';

export type Details = Pick<Paper, 'exam_name' | 'subject' | 'full_marks' | 'pass_marks' | 'time' | 'instructions'>;

const EXAMS = ['प्रथम त्रैमासिक परीक्षा', 'दोस्रो त्रैमासिक परीक्षा', 'अर्धवार्षिक परीक्षा', 'वार्षिक परीक्षा'];

export function DetailsForm({ value, onChange }: { value: Details; onChange: (d: Details) => void }) {
  const set = (changes: Partial<Details>) => onChange({ ...value, ...changes });
  return (
    <div className="space-y-4">
      <div>
        <TextField label={t('परीक्षाको नाम')} value={value.exam_name} onChange={(exam_name) => set({ exam_name })} />
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
          {EXAMS.map((e) => (
            <button key={e} type="button" className={`chip shrink-0 ${value.exam_name === e ? 'chip-on' : ''}`} onClick={() => set({ exam_name: e })}>
              {e}
            </button>
          ))}
        </div>
      </div>
      <TextField label={t('विषय')} value={value.subject} onChange={(subject) => set({ subject })} />
      <div className="grid grid-cols-2 gap-3">
        <NumberField label={t('पूर्णाङ्क')} value={value.full_marks} onChange={(full_marks) => set({ full_marks })} />
        <NumberField label={t('उत्तीर्णाङ्क')} value={value.pass_marks} onChange={(pass_marks) => set({ pass_marks })} />
      </div>
      <TextField label={t('समय')} placeholder={t('जस्तै: ३ घण्टा')} value={value.time} onChange={(time) => set({ time })} />
      <TextField label={t('सामान्य निर्देशन')} multiline value={value.instructions} onChange={(instructions) => set({ instructions })} />
    </div>
  );
}
