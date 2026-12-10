import { Camera, Trash2, UserRound } from 'lucide-react';
import { useRef } from 'react';
import { useAvatar } from '../../../core/db/hooks';
import { saveAvatar } from '../../../core/db/repo';
import { toAvatar } from '../../../core/lib/avatar';
import { t } from '../../../core/lib/i18n';
import { toast } from '../../../ui/feedback';

/** Her picture, shown on the home screen. */
export function AvatarField() {
  const avatar = useAvatar();
  const input = useRef<HTMLInputElement>(null);

  const pick = async (file?: File) => {
    if (!file) return;
    try {
      await saveAvatar(await toAvatar(file));
    } catch {
      toast(t('यो फोटो खोल्न सकिएन। अर्को फोटो छान्नुहोस्।'));
    }
  };

  return (
    <div className="flex items-center gap-4">
      {avatar ? (
        <img src={avatar} alt={t('प्रोफाइल फोटो')} className="h-20 w-20 shrink-0 rounded-full object-cover" />
      ) : (
        <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border border-line text-ink-2">
          <UserRound size={36} />
        </span>
      )}
      <div className="flex flex-wrap gap-2">
        <button className="btn-soft" onClick={() => input.current?.click()}>
          <Camera size={20} /> {avatar ? t('फोटो बदल्नुहोस्') : t('फोटो राख्नुहोस्')}
        </button>
        {avatar && (
          <button className="btn-plain" onClick={() => void saveAvatar(null)}>
            <Trash2 size={20} /> {t('फोटो हटाउनुहोस्')}
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        data-testid="avatar-input"
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = ''; // so picking the same photo again still works
        }}
      />
    </div>
  );
}
