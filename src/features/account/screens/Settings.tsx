import { ChevronRight, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useProfile } from '../../../core/db/hooks';
import { saveName } from '../../../core/db/repo';
import { formatBSTime } from '../../../core/lib/bsdate';
import { num, setLang, t, useLang } from '../../../core/lib/i18n';
import { romanDefault, setRomanDefault, setThemePref, themePref, type ThemePref } from '../../../core/lib/prefs';
import { navigate } from '../../../core/lib/router';
import { useAutosave } from '../../../core/lib/useAutosave';
import { showLogin, signOut, syncNow } from '../../sync/utils/controller';
import { useSync } from '../../sync/utils/useSync';
import { Choices, Header, Page } from '../../../ui/bits';
import { confirmAsk } from '../../../ui/feedback';
import { TextField } from '../../../ui/fields';
import { AvatarField } from './AvatarField';

function NameField({ initial }: { initial: string }) {
  const [name, setName] = useAutosave(initial, (v) => saveName(v.trim()));
  return <TextField label={t('तपाईंको नाम')} value={name} onChange={setName} />;
}

const Row = ({ to, label }: { to: string; label: string }) => (
  <button className="card flex w-full items-center justify-between text-left font-semibold" onClick={() => navigate(to)}>
    {label} <ChevronRight />
  </button>
);

export function Settings() {
  const name = useProfile();
  const sync = useSync();
  const lang = useLang();
  const [theme, setTheme] = useState<ThemePref>(themePref);
  const [roman, setRoman] = useState(romanDefault);

  const logout = async () => {
    if (await confirmAsk(t('लगआउट गर्ने?'), t('लगआउट'), t('तपाईंका प्रश्नपत्र यो फोनमै रहन्छन्।'))) await signOut();
  };

  return (
    <>
      <Header title={t('सेटिङ')} />
      <Page className="space-y-3">
        <section className="card space-y-4">
          <AvatarField />
          {name !== undefined && <NameField initial={name} />}
        </section>

        <section className="card space-y-1">
          {/* the label and choices name themselves in both languages, so either reader finds them */}
          <Choices label="भाषा / Language" value={lang} onChange={setLang} options={[['ne', 'नेपाली'], ['en', 'English']]} />
          <p className="text-sm text-ink-2">{t('प्रश्नपत्र जहिले पनि नेपालीमै छापिन्छ।')}</p>
        </section>

        <section className="card">
          <Choices
            label={t('थिम')}
            value={theme}
            onChange={(t) => {
              setThemePref(t);
              setTheme(t);
            }}
            options={[['light', t('उज्यालो')], ['dark', t('अँध्यारो')], ['system', t('प्रणाली अनुसार')]]}
          />
        </section>

        <section className="card space-y-1">
          <Choices
            label={t('रोमन → नेपाली (बिटा)')}
            value={roman ? 'on' : 'off'}
            onChange={(v) => {
              setRomanDefault(v === 'on');
              setRoman(v === 'on');
            }}
            options={[['on', t('सुरुमै खुला')], ['off', t('सुरुमा बन्द')]]}
          />
          <p className="text-sm text-ink-2">{t('हरेक बाकसको “रो” बटनबाट पनि खोल्न र बन्द गर्न सकिन्छ। आफ्नै नेपाली किबोर्ड चलाउँदा केही फरक पर्दैन।')}</p>
        </section>

        <Row to="/schools" label={t('विद्यालय र कक्षा')} />

        <section className="card space-y-2">
          <h2 className="font-bold">{t('सिङ्क')}</h2>
          {sync.configured && !sync.email ? (
            <>
              <p className="text-ink-2">{t('लगइन गरिएको छैन। प्रश्नपत्र यो फोनमा मात्र सुरक्षित छन्।')}</p>
              <button className="btn-primary w-full" onClick={showLogin}>
                {t('लगइन गर्नुहोस्')}
              </button>
            </>
          ) : sync.configured ? (
            <>
              <p className="text-ink-2">{sync.email}</p>
              <p>
                {t('पछिल्लो सिङ्क')}: {sync.lastSyncedAt ? formatBSTime(sync.lastSyncedAt) : t('अझै भएको छैन')}
              </p>
              <p>{sync.pending ? t('{n} वटा परिवर्तन पठाउन बाँकी', { n: num(sync.pending) }) : t('सबै कुरा सिङ्क भइसकेको छ')}</p>
              {sync.error && <p className="text-amber">{t(sync.error.message)}</p>}
              {sync.error?.kind === 'auth' && (
                <button className="btn-soft w-full" onClick={showLogin}>
                  {t('फेरि लगइन गर्नुहोस्')}
                </button>
              )}
              <button className="btn-primary w-full" disabled={sync.syncing} onClick={() => void syncNow()}>
                <RefreshCw size={20} className={sync.syncing ? 'animate-spin' : ''} /> {t('अहिले सिङ्क गर्नुहोस्')}
              </button>
              <button className="btn-plain w-full" onClick={logout}>
                {t('लगआउट')}
              </button>
            </>
          ) : (
            <p className="text-ink-2">{t('अहिले सिङ्क जोडिएको छैन। प्रश्नपत्र यो फोनमा मात्र सुरक्षित छन्।')}</p>
          )}
        </section>

        <Row to="/patch-notes" label={t('अद्यावधिक विवरण')} />
        <p className="text-center text-sm text-ink-2">
          {t('पत्र')} · {t('संस्करण')} {num(__APP_VERSION__)}
        </p>
      </Page>
    </>
  );
}
