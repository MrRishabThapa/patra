import { ChevronRight, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useProfile } from '../db/hooks';
import { saveName } from '../db/repo';
import { formatBSTime } from '../lib/bsdate';
import { nep } from '../lib/nepali';
import { romanDefault, setRomanDefault, setThemePref, themePref, type ThemePref } from '../lib/prefs';
import { navigate } from '../lib/router';
import { useAutosave } from '../lib/useAutosave';
import { showLogin, signOut, syncNow } from '../sync/controller';
import { useSync } from '../sync/useSync';
import { Choices, Header, Page } from '../ui/bits';
import { confirmAsk } from '../ui/feedback';
import { TextField } from '../ui/fields';

function NameField({ initial }: { initial: string }) {
  const [name, setName] = useAutosave(initial, (v) => saveName(v.trim()));
  return <TextField label="तपाईंको नाम" value={name} onChange={setName} />;
}

const Row = ({ to, label }: { to: string; label: string }) => (
  <button className="card flex w-full items-center justify-between text-left font-semibold" onClick={() => navigate(to)}>
    {label} <ChevronRight />
  </button>
);

export function Settings() {
  const name = useProfile();
  const sync = useSync();
  const [theme, setTheme] = useState<ThemePref>(themePref);
  const [roman, setRoman] = useState(romanDefault);

  const logout = async () => {
    if (await confirmAsk('लगआउट गर्ने?', 'लगआउट', 'तपाईंका प्रश्नपत्र यो फोनमै रहन्छन्।')) await signOut();
  };

  return (
    <>
      <Header title="सेटिङ" />
      <Page className="space-y-3">
        <section className="card">{name !== undefined && <NameField initial={name} />}</section>

        <section className="card">
          <Choices
            label="थिम"
            value={theme}
            onChange={(t) => {
              setThemePref(t);
              setTheme(t);
            }}
            options={[['light', 'उज्यालो'], ['dark', 'अँध्यारो'], ['system', 'प्रणाली अनुसार']]}
          />
        </section>

        <section className="card space-y-1">
          <Choices
            label="रोमन → नेपाली (बिटा)"
            value={roman ? 'on' : 'off'}
            onChange={(v) => {
              setRomanDefault(v === 'on');
              setRoman(v === 'on');
            }}
            options={[['on', 'सुरुमै खुला'], ['off', 'सुरुमा बन्द']]}
          />
          <p className="text-sm text-ink-2">हरेक बाकसको “रो” बटनबाट पनि खोल्न र बन्द गर्न सकिन्छ। आफ्नै नेपाली किबोर्ड चलाउँदा केही फरक पर्दैन।</p>
        </section>

        <Row to="/schools" label="विद्यालय र कक्षा" />

        <section className="card space-y-2">
          <h2 className="font-bold">सिङ्क</h2>
          {sync.configured && !sync.email ? (
            <>
              <p className="text-ink-2">लगइन गरिएको छैन। प्रश्नपत्र यो फोनमा मात्र सुरक्षित छन्।</p>
              <button className="btn-primary w-full" onClick={showLogin}>
                लगइन गर्नुहोस्
              </button>
            </>
          ) : sync.configured ? (
            <>
              <p className="text-ink-2">{sync.email}</p>
              <p>पछिल्लो सिङ्क: {sync.lastSyncedAt ? formatBSTime(sync.lastSyncedAt) : 'अझै भएको छैन'}</p>
              <p>{sync.pending ? `${nep(sync.pending)} वटा परिवर्तन पठाउन बाँकी` : 'सबै कुरा सिङ्क भइसकेको छ'}</p>
              {sync.error && <p className="text-amber">{sync.error.message}</p>}
              {sync.error?.kind === 'auth' && (
                <button className="btn-soft w-full" onClick={showLogin}>
                  फेरि लगइन गर्नुहोस्
                </button>
              )}
              <button className="btn-primary w-full" disabled={sync.syncing} onClick={() => void syncNow()}>
                <RefreshCw size={20} className={sync.syncing ? 'animate-spin' : ''} /> अहिले सिङ्क गर्नुहोस्
              </button>
              <button className="btn-plain w-full" onClick={logout}>
                लगआउट
              </button>
            </>
          ) : (
            <p className="text-ink-2">अहिले सिङ्क जोडिएको छैन। प्रश्नपत्र यो फोनमा मात्र सुरक्षित छन्।</p>
          )}
        </section>

        <Row to="/patch-notes" label="अद्यावधिक विवरण" />
        <p className="text-center text-sm text-ink-2">पत्र · संस्करण {nep(__APP_VERSION__)}</p>
      </Page>
    </>
  );
}
