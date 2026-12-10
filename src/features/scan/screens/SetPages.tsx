/** Collecting a set's pages: QR, camera, gallery or PDF; then handing them to the AI. */
import { ArrowDown, ArrowUp, Camera, FileText, Images, Loader2, QrCode, RotateCw, Sparkles, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { addPage, movePage, removePage, replacePage } from '../../../core/db/drafts';
import type { SetPage } from '../../../core/domain/types';
import { num, t } from '../../../core/lib/i18n';
import { addFromLink, MAX_PAGES, readSet, ScanError } from '../utils/client';
import { rotate, toPageImage } from '../utils/images';
import { toast } from '../../../ui/feedback';
import { QrScanner } from './QrScanner';
import { OfflineNote, useOnline, useReadings } from './shared';

function Thumb({ page, i, last, setId, onRetake }: { page: SetPage; i: number; last: boolean; setId: string; onRetake: () => void }) {
  const turn = async () => {
    await replacePage(page.id, await rotate(page.data));
  };
  return (
    <li className="card flex items-center gap-2 p-2">
      {page.kind === 'image' ? (
        <img src={page.data} alt="" className="h-24 w-20 shrink-0 rounded-lg border border-line object-cover" />
      ) : (
        <span className="flex h-24 w-20 shrink-0 items-center justify-center rounded-lg border border-line">
          <FileText />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="font-bold">{t('पाना {n}', { n: num(i + 1) })}</div>
        <div className="flex flex-wrap">
          <button className="iconbtn" aria-label={t('माथि सार्नुहोस्')} disabled={i === 0} onClick={() => void movePage(setId, page.id, -1)}>
            <ArrowUp size={20} />
          </button>
          <button className="iconbtn" aria-label={t('तल सार्नुहोस्')} disabled={last} onClick={() => void movePage(setId, page.id, 1)}>
            <ArrowDown size={20} />
          </button>
          {page.kind === 'image' && (
            <>
              <button className="iconbtn" aria-label={t('घुमाउनुहोस्')} onClick={() => void turn()}>
                <RotateCw size={20} />
              </button>
              <button className="iconbtn" aria-label={t('फेरि खिच्नुहोस्')} onClick={onRetake}>
                <Camera size={20} />
              </button>
            </>
          )}
          <button className="iconbtn" aria-label={t('पाना {n} हटाउनुहोस्', { n: num(i + 1) })} onClick={() => void removePage(page.id)}>
            <Trash2 size={20} />
          </button>
        </div>
      </div>
    </li>
  );
}

export function SetPages({ setId, pages }: { setId: string; pages: SetPage[] }) {
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const pdf = useRef<HTMLInputElement>(null);
  /** the page the next camera photo replaces */
  const retaking = useRef<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const online = useOnline();
  const now = useReadings().get(setId);
  const reading = !!now && !now.error;
  const room = MAX_PAGES - pages.length;

  const work = async (job: () => Promise<void>, failed: string) => {
    setBusy(true);
    setProblem('');
    try {
      await job();
    } catch (e) {
      setProblem(e instanceof ScanError ? e.message : failed);
    } finally {
      setBusy(false);
    }
  };

  const photos = (files: File[]) =>
    work(async () => {
      const replace = retaking.current;
      retaking.current = null;
      if (replace && files[0]) return void (await replacePage(replace, await toPageImage(files[0])));
      for (const file of files.slice(0, room)) await addPage(setId, 'image', await toPageImage(file), 'photo');
      if (files.length > room) toast(t('एउटा सेटमा बढीमा {n} पाना राख्न सकिन्छ।', { n: num(MAX_PAGES) }));
    }, 'यो फोटो खोल्न सकिएन। अर्को फोटो छान्नुहोस्।');

  const fromPdf = (file?: File) =>
    file &&
    work(async () => {
      const { pdfToImages } = await import('../utils/pdf');
      const { pages: images, more } = await pdfToImages(file, room);
      for (const image of images) await addPage(setId, 'image', image, 'pdf');
      if (more) toast(t('एउटा सेटमा बढीमा {n} पाना राख्न सकिन्छ।', { n: num(MAX_PAGES) }));
    }, 'यो PDF खोल्न सकिएन।');

  const fromQr = (link: string) => {
    setScanning(false);
    return work(() => addFromLink(setId, link), 'यो QR मा प्रश्नपत्र भेटिएन। पानाको फोटो खिच्नुहोस्।');
  };

  const pick = (input: HTMLInputElement | null) => {
    retaking.current = null;
    input?.click();
  };
  const files = (input: HTMLInputElement) => {
    const out = [...(input.files ?? [])];
    input.value = ''; // so the same file can be picked again
    return out;
  };

  return (
    <div className="space-y-3">
      {!online && <OfflineNote />}
      {pages.length === 0 && <p className="text-ink-2">{t('यो सेटका सबै पाना क्रमसँग थप्नुहोस्। उज्यालोमा, पाना सीधा राखेर फोटो खिच्नुहोस्।')}</p>}
      <ul className="space-y-2">
        {pages.map((p, i) => (
          <Thumb
            key={p.id}
            page={p}
            i={i}
            last={i === pages.length - 1}
            setId={setId}
            onRetake={() => {
              retaking.current = p.id;
              camera.current?.click();
            }}
          />
        ))}
      </ul>

      <div className="grid grid-cols-2 gap-2">
        <button className="btn-soft" disabled={busy || reading || room <= 0} onClick={() => pick(camera.current)}>
          <Camera size={20} /> {t('फोटो खिच्नुहोस्')}
        </button>
        <button className="btn-soft" disabled={busy || reading || room <= 0} onClick={() => pick(gallery.current)}>
          <Images size={20} /> {t('ग्यालेरीबाट')}
        </button>
        <button className="btn-plain" disabled={busy || reading || room <= 0} onClick={() => (online ? setScanning(true) : setProblem('स्क्यान गर्न इन्टरनेट चाहिन्छ'))}>
          <QrCode size={20} /> {t('QR स्क्यान')}
        </button>
        <button className="btn-plain" disabled={busy || reading || room <= 0} onClick={() => pick(pdf.current)}>
          <FileText size={20} /> PDF
        </button>
      </div>
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden data-testid="camera-input" onChange={(e) => void photos(files(e.target))} />
      <input ref={gallery} type="file" accept="image/*" multiple hidden data-testid="gallery-input" onChange={(e) => void photos(files(e.target))} />
      <input ref={pdf} type="file" accept="application/pdf" hidden data-testid="pdf-input" onChange={(e) => void fromPdf(files(e.target)[0])} />

      {busy && (
        <p className="flex items-center gap-2 text-ink-2" role="status">
          <Loader2 size={18} className="animate-spin" /> {t('तयार हुँदैछ…')}
        </p>
      )}
      {(problem || now?.error) && (
        <p className="rounded-ctl bg-amber-soft p-3 text-amber" role="alert">
          {t(problem || now!.error!)}
        </p>
      )}

      {pages.length > 0 &&
        (reading ? (
          <p className="card flex items-center justify-center gap-2 font-semibold text-accent" role="status">
            <Loader2 size={20} className="animate-spin" /> {t('स्क्यान हुँदैछ…')} {now.found > 0 && t('{n} प्रश्न भेटियो', { n: num(now.found) })}
          </p>
        ) : (
          <button className="btn-primary min-h-[60px] w-full text-lg" disabled={busy} onClick={() => void readSet(setId)}>
            <Sparkles size={22} /> {now?.error ? t('फेरि प्रयास गर्नुहोस्') : online ? t('प्रश्न निकाल्नुहोस्') : t('पछि पढ्नका लागि राख्नुहोस्')}
          </button>
        ))}
      {reading && <p className="text-center text-sm text-ink-2">{t('यसले एक–दुई मिनेट लिन सक्छ। एप खुलै राख्नुहोस्।')}</p>}
      {scanning && <QrScanner onFound={(link) => void fromQr(link)} onClose={() => setScanning(false)} />}
    </div>
  );
}
