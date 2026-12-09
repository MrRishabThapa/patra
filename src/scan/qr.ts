/** Reads a QR code: Chrome on Android has a detector built in; jsQR covers the rest. */
interface Detector {
  detect(source: CanvasImageSource): Promise<{ rawValue: string }[]>;
}

export async function qrReader(): Promise<(source: HTMLVideoElement | ImageBitmap) => Promise<string | null>> {
  const Native = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
  if (Native) {
    try {
      const detector = new Native({ formats: ['qr_code'] });
      await detector.detect(new ImageData(1, 1) as unknown as CanvasImageSource);
      return async (source) => (await detector.detect(source))[0]?.rawValue ?? null;
    } catch {
      /* present but not working: fall through */
    }
  }
  const { default: jsQR } = await import('jsqr');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  return async (source) => {
    const w = 'videoWidth' in source ? source.videoWidth : source.width;
    const h = 'videoHeight' in source ? source.videoHeight : source.height;
    if (!w || !h) return null;
    const scale = Math.min(1, 1000 / Math.max(w, h));
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return jsQR(image.data, image.width, image.height)?.data ?? null;
  };
}
