import { Plus, X } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import { kaLabel, uid } from '../../../core/lib/nepali';
import { toast } from '../../../ui/feedback';
import { t } from '../../../core/lib/i18n';

/** A labelled list with "+ थप्नुहोस्" and a remove button on every row. */
export function ListEditor<T extends { id: string }>({ title, items, onChange, make, children, add = t('थप्नुहोस्') }: {
  title: string;
  items: T[];
  onChange: (items: T[]) => void;
  make: () => Omit<T, 'id'>;
  children: (item: T, update: (changes: Partial<T>) => void, label: string) => ReactNode;
  add?: string;
}) {
  const latest = useRef({ items, onChange });
  latest.current = { items, onChange };

  /** Removing a row she had typed in can be undone. */
  const removeAt = (index: number) => {
    const gone = items[index];
    onChange(items.filter((_, i) => i !== index));
    const typed = Object.values(gone)
      .flat()
      .some((v) => typeof v === 'string' && v !== gone.id && v.trim() !== '');
    if (!typed) return;
    toast(t('हटाइयो।'), {
      label: t('फिर्ता ल्याउनुहोस्'),
      run: () => {
        const now = latest.current.items;
        latest.current.onChange([...now.slice(0, index), gone, ...now.slice(index)]);
      },
    });
  };

  return (
    <fieldset className="space-y-3">
      <legend className="mb-2 font-bold">{title}</legend>
      {items.map((item, i) => (
        <div key={item.id} className="rounded-ctl border border-line p-2.5">
          <div className="mb-1 flex items-center justify-between">
            <span className="font-semibold text-ink-2">({kaLabel(i)})</span>
            <button type="button" className="iconbtn h-9 w-9" aria-label={t('({label}) हटाउनुहोस्', { label: kaLabel(i) })} onClick={() => removeAt(i)}>
              <X size={20} />
            </button>
          </div>
          {children(item, (changes) => onChange(items.map((x) => (x.id === item.id ? { ...x, ...changes } : x))), kaLabel(i))}
        </div>
      ))}
      <button type="button" className="btn-soft w-full" onClick={() => onChange([...items, { ...make(), id: uid() } as T])}>
        <Plus size={20} /> {add}
      </button>
    </fieldset>
  );
}
