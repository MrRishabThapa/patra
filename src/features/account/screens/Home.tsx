import { Moon, Plus, Sun } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { useAvatar, usePapers, useProfile } from '../../../core/db/hooks';
import { formatBS, sameBSMonth } from '../../../core/lib/bsdate';
import { num, t } from '../../../core/lib/i18n';
import { setThemePref } from '../../../core/lib/prefs';
import { navigate } from '../../../core/lib/router';
import { Empty, Page } from '../../../ui/bits';
import { PaperCard } from '../../paper/screens/PaperCard';

function greeting(hour: number): string {
  if (hour < 12) return t('शुभ प्रभात');
  if (hour < 17) return t('नमस्ते');
  return t('शुभ सन्ध्या');
}

/** One tap between light and dark; सेटिङ also offers "follow the phone". */
function ThemeButton() {
  const dark = useSyncExternalStore(
    (changed) => {
      const watch = new MutationObserver(changed);
      watch.observe(document.documentElement, { attributeFilter: ['data-theme'] });
      return () => watch.disconnect();
    },
    () => document.documentElement.dataset.theme === 'dark',
  );
  const label = dark ? t('उज्यालो थिम') : t('अँध्यारो थिम');
  return (
    <button className="iconbtn ml-auto border border-line bg-surface text-ink" aria-label={label} title={label} onClick={() => setThemePref(dark ? 'light' : 'dark')}>
      {dark ? <Sun /> : <Moon />}
    </button>
  );
}

export function Home() {
  const papers = usePapers();
  const name = useProfile();
  const avatar = useAvatar();
  const now = new Date();
  const stats: [string, number][] = [
    [t('बनाइएका प्रश्नपत्र'), papers?.length ?? 0],
    [t('यो महिना'), papers?.filter((p) => sameBSMonth(new Date(p.paper.created_at), now)).length ?? 0],
    [t('लेखिएका प्रश्न'), papers?.reduce((n, p) => n + p.written, 0) ?? 0],
    [t('मस्यौदामा'), papers?.filter((p) => p.paper.status === 'draft').length ?? 0],
  ];
  return (
    <Page>
      <div className="flex items-center gap-3 pt-2" style={{ marginTop: 'env(safe-area-inset-top)' }}>
        {avatar && <img src={avatar} alt={t('प्रोफाइल फोटो')} className="h-12 w-12 shrink-0 rounded-full object-cover" />}
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold">
            {greeting(now.getHours())}
            {name ? t(', {name} जी', { name }) : ''}
          </h1>
          <p className="text-ink-2">{formatBS(now)}</p>
        </div>
        <ThemeButton />
      </div>

      {name === '' && (
        <button className="btn-soft mt-4 w-full" onClick={() => navigate('/settings')}>
          {t('आफ्नो नाम लेख्नुहोस्')}
        </button>
      )}

      <div className="mt-4 grid grid-cols-2 gap-3">
        {stats.map(([label, n]) => (
          <div key={label} className="card">
            <div className="text-3xl font-bold text-accent">{num(n)}</div>
            <div className="text-ink-2">{label}</div>
          </div>
        ))}
      </div>

      <h2 className="mb-2 mt-6 text-lg font-bold">{t('हालै बनाइएका प्रश्नपत्र')}</h2>
      <div className="space-y-2">
        {papers?.slice(0, 5).map((p) => <PaperCard key={p.paper.id} {...p} />)}
        {papers?.length === 0 && <Empty title={t('अहिलेसम्म कुनै प्रश्नपत्र छैन')}>{t('तलको + बटन थिचेर पहिलो प्रश्नपत्र बनाउनुहोस्।')}</Empty>}
      </div>

      <button
        className="fixed right-5 z-30 flex h-16 w-16 items-center justify-center rounded-full bg-accent text-on-accent shadow-lg active:scale-95"
        style={{ bottom: 'calc(env(safe-area-inset-bottom) + 80px)' }}
        aria-label={t('नयाँ प्रश्नपत्र')}
        onClick={() => navigate('/new')}
      >
        <Plus size={32} />
      </button>
    </Page>
  );
}
