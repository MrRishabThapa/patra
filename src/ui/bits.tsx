import { ArrowLeft, FileText, Home, Layers, School, Settings } from 'lucide-react';
import type { ReactNode } from 'react';
import { goBack, navigate } from '../core/lib/router';
import { t } from '../core/lib/i18n';

export function Header({ title, back, actions, children }: { title: ReactNode; back?: string; actions?: ReactNode; children?: ReactNode }) {
  return (
    <header className="no-print sticky top-0 z-20 border-b border-line bg-bg px-3 pb-2" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 0.5rem)' }}>
      <div className="flex min-h-[48px] items-center gap-1">
        {back && (
          <button className="iconbtn -ml-1" onClick={() => goBack(back)} aria-label={t('पछाडि')}>
            <ArrowLeft />
          </button>
        )}
        <h1 className="min-w-0 flex-1 truncate px-1 text-xl font-bold">{title}</h1>
        {actions}
      </div>
      {children}
    </header>
  );
}

const TABS = [
  { to: '/', label: 'गृहपृष्ठ', Icon: Home },
  { to: '/papers', label: 'प्रश्नपत्रहरू', Icon: FileText },
  { to: '/drafts', label: 'ड्राफ्ट', Icon: Layers },
  { to: '/schools', label: 'विद्यालय', Icon: School },
  { to: '/settings', label: 'सेटिङ', Icon: Settings },
];

export function TabBar({ path }: { path: string }) {
  return (
    <nav className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="mx-auto grid max-w-xl grid-cols-5">
        {TABS.map(({ to, label, Icon }) => {
          const on = path === to;
          return (
            <button key={to} className={`flex min-h-[64px] min-w-0 flex-col items-center justify-center gap-0.5 whitespace-nowrap text-[13px] ${on ? 'font-bold text-accent' : 'text-ink-2'}`} aria-current={on ? 'page' : undefined} onClick={() => !on && navigate(to, { replace: path !== '/' })}>
              <Icon size={24} strokeWidth={on ? 2.4 : 1.8} />
              {t(label)}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export function Page({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <main className={`mx-auto max-w-xl px-4 pb-28 pt-4 ${className}`}>{children}</main>;
}

export function Choices<T extends string | number | null>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label?: string }) {
  return (
    <div>
      {label && <div className="mb-1.5 font-semibold">{label}</div>}
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
        {options.map(([v, text]) => (
          <button key={String(v)} type="button" role="radio" aria-checked={v === value} className={`chip ${v === value ? 'chip-on' : ''}`} onClick={() => onChange(v)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-card border border-dashed border-line px-6 py-10 text-center">
      <p className="text-lg font-semibold">{title}</p>
      {children && <div className="mt-2 text-ink-2">{children}</div>}
    </div>
  );
}

export function Logo({ size = 72 }: { size?: number }) {
  return <img src="/logo-mark.png" width={size} height={size} alt="" className="shrink-0 rounded-2xl" />;
}
