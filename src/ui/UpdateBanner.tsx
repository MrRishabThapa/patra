import { useRegisterSW } from 'virtual:pwa-register/react';
import { t } from '../core/lib/i18n';

export function UpdateBanner() {
  const {
    needRefresh: [need],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && navigator.onLine) void registration?.update();
      });
    },
  });
  if (!need) return null;
  return (
    <div className="no-print fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-3 bg-accent px-3 py-2 text-on-accent" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 0.5rem)' }}>
      <span>{t('नयाँ संस्करण आयो।')}</span>
      <button className="min-h-[40px] font-bold underline" onClick={() => void updateServiceWorker(true)}>
        {t('अद्यावधिक गर्नुहोस्')}
      </button>
    </div>
  );
}
