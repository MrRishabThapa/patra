/** Add or edit a school or class; used by the विद्यालय tab and the new-paper steps. */
import { useState, type FormEvent } from 'react';
import { addClass, addSchool, patch } from '../../../core/db/repo';
import type { School, SchoolClass } from '../../../core/domain/types';
import { nep } from '../../../core/lib/nepali';
import { Choices } from '../../../ui/bits';
import { TextField } from '../../../ui/fields';
import { num, t } from '../../../core/lib/i18n';

export function SchoolForm({ school, onDone, onCancel }: { school?: School; onDone: (id: string) => void; onCancel?: () => void }) {
  const [name, setName] = useState(school?.name ?? '');
  const [address, setAddress] = useState(school?.address ?? '');
  const [error, setError] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    (document.activeElement as HTMLElement | null)?.blur();
    if (!name.trim()) return setError('विद्यालयको नाम लेख्नुहोस्।');
    if (school) {
      await patch<School>('schools', school.id, { name: name.trim(), address: address.trim() });
      onDone(school.id);
    } else onDone((await addSchool(name, address)).id);
  };
  return (
    <form className="card space-y-3" onSubmit={submit} noValidate>
      <TextField label={t('विद्यालयको नाम')} value={name} onChange={setName} />
      <TextField label={t('ठेगाना (ऐच्छिक)')} value={address} onChange={setAddress} />
      {error && <p className="text-danger">{t(error)}</p>}
      <div className="flex gap-2">
        {onCancel && (
          <button type="button" className="btn-plain flex-1" onClick={onCancel}>
            {t('रद्द गर्नुहोस्')}
          </button>
        )}
        <button type="submit" className="btn-primary flex-1">
          {t('सुरक्षित गर्नुहोस्')}
        </button>
      </div>
    </form>
  );
}

const GRADES = Array.from({ length: 12 }, (_, i) => i + 1);

export function ClassForm({ schoolId, klass, onDone, onCancel }: { schoolId: string; klass?: SchoolClass; onDone: (id: string) => void; onCancel?: () => void }) {
  const [grade, setGrade] = useState<number | null>(klass?.grade ?? null);
  const [section, setSection] = useState(klass?.section ?? '');
  const [error, setError] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    (document.activeElement as HTMLElement | null)?.blur();
    if (!grade) return setError('कक्षा छान्नुहोस्।');
    const name = `कक्षा ${nep(grade)}`;
    if (klass) {
      await patch<SchoolClass>('classes', klass.id, { grade, name, section: section.trim() });
      onDone(klass.id);
    } else onDone((await addClass(schoolId, grade, name, section)).id);
  };
  return (
    <form className="card space-y-3" onSubmit={submit} noValidate>
      <Choices label={t('कक्षा')} value={grade} onChange={setGrade} options={GRADES.map((g) => [g, num(g)])} />
      <TextField label={t('सेक्सन (ऐच्छिक)')} placeholder={t('जस्तै: क')} value={section} onChange={setSection} />
      {error && <p className="text-danger">{t(error)}</p>}
      <div className="flex gap-2">
        {onCancel && (
          <button type="button" className="btn-plain flex-1" onClick={onCancel}>
            {t('रद्द गर्नुहोस्')}
          </button>
        )}
        <button type="submit" className="btn-primary flex-1">
          {t('सुरक्षित गर्नुहोस्')}
        </button>
      </div>
    </form>
  );
}
