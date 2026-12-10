/** Toasts (with an optional undo) and the yes/no dialog. */
import { useEffect, useState } from 'react';
import { t } from '../core/lib/i18n';

interface Toast {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
}
interface Ask {
  title: string;
  text?: string;
  yes: string;
  resolve: (ok: boolean) => void;
}

let showToast: (t: Toast | null) => void = () => {};
let showAsk: (a: Ask | null) => void = () => {};
let next = 0;

export const toast = (text: string, action?: Toast['action']) => showToast({ id: ++next, text, action });
export const confirmAsk = (title: string, yes: string, text?: string) => new Promise<boolean>((resolve) => showAsk({ title, yes, text, resolve }));

export function Feedback() {
  const [current, setToast] = useState<Toast | null>(null);
  const [ask, setAsk] = useState<Ask | null>(null);
  showToast = setToast;
  showAsk = setAsk;

  useEffect(() => {
    if (!current) return;
    const t = setTimeout(() => setToast(null), current.action ? 6000 : 3000);
    return () => clearTimeout(t);
  }, [current]);

  const answer = (ok: boolean) => {
    ask?.resolve(ok);
    setAsk(null);
  };

  return (
    <div className="no-print">
      {current && (
        <div className="fixed inset-x-0 bottom-36 z-50 flex justify-center px-4" role="status">
          <div className="flex items-center gap-3 rounded-ctl bg-ink px-4 py-2.5 text-bg shadow-lg">
            <span>{current.text}</span>
            {current.action && (
              <button
                className="min-h-[40px] font-bold underline"
                onClick={() => {
                  current.action!.run();
                  setToast(null);
                }}
              >
                {current.action.label}
              </button>
            )}
          </div>
        </div>
      )}
      {ask && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 p-3" onClick={() => answer(false)}>
          <div className="card w-full max-w-md" role="alertdialog" aria-label={ask.title} onClick={(e) => e.stopPropagation()} style={{ marginBottom: 'env(safe-area-inset-bottom)' }}>
            <p className="text-xl font-bold">{ask.title}</p>
            {ask.text && <p className="mt-1 text-ink-2">{ask.text}</p>}
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button className="btn-plain" onClick={() => answer(false)}>
                {t('रद्द गर्नुहोस्')}
              </button>
              <button className="btn bg-danger text-bg" onClick={() => answer(true)}>
                {ask.yes}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
