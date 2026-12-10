/** Full-screen camera that stops at the first QR code. A photo works if the camera is refused. */
import { Camera, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { t } from '../../../core/lib/i18n';
import { qrReader } from '../utils/qr';
import { toast } from '../../../ui/feedback';

export function QrScanner({ onFound, onClose }: { onFound: (text: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const photo = useRef<HTMLInputElement>(null);
  const [blocked, setBlocked] = useState(false);
  const found = useRef(onFound);
  found.current = onFound;

  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    void (async () => {
      try {
        const read = await qrReader();
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        if (stopped || !video.current) return stream.getTracks().forEach((x) => x.stop());
        video.current.srcObject = stream;
        await video.current.play();
        const look = async () => {
          if (stopped || !video.current) return;
          const text = await read(video.current).catch(() => null);
          if (stopped) return;
          if (text) found.current(text);
          else timer = setTimeout(look, 200);
        };
        void look();
      } catch {
        if (!stopped) setBlocked(true);
      }
    })();
    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((x) => x.stop());
    };
  }, []);

  const fromPhoto = async (file?: File) => {
    if (!file) return;
    try {
      const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
      const text = await (await qrReader())(image);
      if (text) return found.current(text);
    } catch {
      /* same message */
    }
    toast(t('फोटोमा QR भेटिएन।'));
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-black text-white" role="dialog" aria-label={t('QR स्क्यान')}>
      <div className="flex items-center justify-between p-3" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 0.75rem)' }}>
        <span className="text-lg font-bold">{t('QR स्क्यान')}</span>
        <button className="iconbtn text-white" aria-label={t('बन्द गर्नुहोस्')} onClick={onClose}>
          <X />
        </button>
      </div>
      <div className="relative min-h-0 flex-1">
        {blocked ? (
          <p className="p-6 text-center">{t('क्यामेरा खोल्न सकिएन। तलको बटनबाट QR को फोटो खिच्नुहोस्।')}</p>
        ) : (
          <>
            <video ref={video} className="h-full w-full object-cover" muted playsInline />
            <div className="pointer-events-none absolute inset-0 m-auto h-60 w-60 rounded-2xl border-4 border-white/80" />
          </>
        )}
      </div>
      <div className="p-4" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 1rem)' }}>
        <button className="btn-plain w-full" onClick={() => photo.current?.click()}>
          <Camera size={20} /> {t('QR को फोटो खिच्नुहोस्')}
        </button>
        <input ref={photo} type="file" accept="image/*" capture="environment" hidden onChange={(e) => void fromPhoto(e.target.files?.[0])} />
      </div>
    </div>
  );
}
