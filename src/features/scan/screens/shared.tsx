/** Small pieces the draft screens share. */
import { WifiOff } from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';
import type { SetPage } from '../../../core/domain/types';
import { num, t } from '../../../core/lib/i18n';
import { NEEDS_INTERNET, readings, subscribeReadings } from '../utils/client';

export const useOnline = (): boolean =>
  useSyncExternalStore(
    (f) => {
      window.addEventListener('online', f);
      window.addEventListener('offline', f);
      return () => {
        window.removeEventListener('online', f);
        window.removeEventListener('offline', f);
      };
    },
    () => navigator.onLine,
  );

export const useReadings = () => useSyncExternalStore(subscribeReadings, readings, readings);

export const OfflineNote = () => (
  <p className="flex items-center gap-2 rounded-ctl bg-amber-soft p-3 text-amber" role="status">
    <WifiOff size={20} className="shrink-0" /> {t(NEEDS_INTERNET)}
  </p>
);

export const setName = (n: number | undefined) => t('सेट {n}', { n: num(n ?? 0) });

/** The scanned pages, to compare against. Tap a page to enlarge it. */
export function PageViewer({ pages }: { pages: SetPage[] }) {
  const [big, setBig] = useState<string | null>(null);
  return (
    <div className="max-h-[55vh] space-y-2 overflow-auto rounded-card border border-line bg-surface-2 p-2">
      {pages.map((p, i) =>
        p.kind === 'image' ? (
          <button key={p.id} className="block" style={{ width: big === p.id ? '240%' : '100%' }} onClick={() => setBig(big === p.id ? null : p.id)}>
            <img src={p.data} alt={t('पाना {n}', { n: num(i + 1) })} className="w-full rounded-lg" />
          </button>
        ) : (
          <pre key={p.id} className="whitespace-pre-wrap rounded-lg bg-surface p-3 font-sans">
            {p.data}
          </pre>
        ),
      )}
    </div>
  );
}
