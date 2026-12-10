import { useLiveQuery } from 'dexie-react-hooks';
import { useState, type FormEvent } from 'react';
import { db } from '../../../core/db/db';
import { alive } from '../../../core/db/repo';
import { signIn, skipLogin } from '../../sync/utils/controller';
import { Logo } from '../../../ui/bits';
import { t } from '../../../core/lib/i18n';

export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const saved = useLiveQuery(async () => alive(await db.papers.toArray()).length, [], 0);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return setError('इमेल र पासवर्ड दुवै लेख्नुहोस्।');
    setBusy(true);
    setError('');
    const message = await signIn(email, password);
    setBusy(false);
    if (message) setError(message);
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-6 py-10">
      <div className="flex flex-col items-center text-center">
        <Logo size={88} />
        <h1 className="mt-3 text-4xl font-bold">{t('पत्र')}</h1>
        <p className="text-ink-2">{t('प्रश्नपत्र बनाउन सजिलो साथी')}</p>
      </div>
      <form className="mt-8 space-y-4" onSubmit={submit} noValidate>
        <label className="block">
          <span className="mb-1 block font-semibold">{t('इमेल')}</span>
          <input className="field" type="email" autoComplete="username" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="block">
          <span className="mb-1 block font-semibold">{t('पासवर्ड')}</span>
          <input className="field" type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <label className="flex min-h-[44px] items-center gap-3">
          <input type="checkbox" className="h-6 w-6 accent-[var(--accent)]" checked={show} onChange={(e) => setShow(e.target.checked)} />
          {t('पासवर्ड देखाउनुहोस्')}
        </label>
        {error && (
          <p className="text-danger" role="alert">
            {t(error)}
          </p>
        )}
        <button className="btn-primary w-full" disabled={busy}>
          {busy ? t('लगइन हुँदैछ…') : t('लगइन गर्नुहोस्')}
        </button>
      </form>
      {!!saved && (
        <button className="btn-plain mt-3 w-full" onClick={skipLogin}>
          {t('लगइन नगरी आफ्ना प्रश्नपत्र खोल्नुहोस्')}
        </button>
      )}
    </main>
  );
}
