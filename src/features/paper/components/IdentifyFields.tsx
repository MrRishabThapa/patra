/** पहिचान गर्नुहोस्: select text and tap रेखाङ्कन, or simply tap a word. */
import { Underline } from 'lucide-react';
import { useRef } from 'react';
import type { DataByType } from '../../../core/domain/types';
import { shiftRanges, toggleUnderline } from '../../../core/domain/underline';
import { TextField } from '../../../ui/fields';
import { toast } from '../../../ui/feedback';
import { t } from '../../../core/lib/i18n';

type Data = DataByType['identify'];

export function IdentifyFields({ data, onChange }: { data: Data; onChange: (d: Data) => void }) {
  // Android drops the selection when a button is tapped, so remember the last one
  const selection = useRef<[number, number]>([0, 0]);
  const words = [...data.text.matchAll(/[^\s,.।?!;:()"'‘’“”/-]+/g)];
  const mark = (start: number, end: number) => onChange({ ...data, underlines: toggleUnderline(data.text, data.underlines, start, end) });

  return (
    <>
      <TextField
        label={t('अनुच्छेद वा वाक्यहरू')}
        multiline
        rows={5}
        value={data.text}
        onChange={(text) => onChange({ ...data, text, underlines: shiftRanges(data.text, text, data.underlines) })}
        onSelectRange={(s, e) => (selection.current = [s, e])}
      />
      <button
        type="button"
        className="btn-soft w-full"
        onPointerDown={(e) => e.preventDefault()}
        onClick={() => {
          const [s, e] = selection.current;
          if (s === e) return toast(t('पहिले शब्द छान्नुहोस्, वा तल शब्दमा थिच्नुहोस्।'));
          mark(s, e);
        }}
      >
        <Underline size={20} /> {t('रेखाङ्कन')}
      </button>
      {words.length > 0 && (
        <div>
          <div className="mb-1.5 text-ink-2">{t('शब्दमा थिचेर पनि रेखाङ्कन गर्न वा हटाउन सकिन्छ:')}</div>
          <div className="flex flex-wrap gap-1.5">
            {words.map((m) => {
              const start = m.index;
              const end = start + m[0].length;
              const on = data.underlines.some(([a, b]) => a < end && b > start);
              return (
                <button key={start} type="button" aria-pressed={on} className={`min-h-[40px] rounded-lg border px-2.5 ${on ? 'border-accent bg-accent-soft font-bold underline' : 'border-line'}`} onClick={() => mark(start, end)}>
                  {m[0]}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
