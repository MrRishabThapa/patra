/** Draws each PDF page to a picture, so every source reaches the AI the same way. Loaded on demand. */
import { PAGE_EDGE, toJpeg } from './images';

export async function pdfToImages(file: Blob, maxPages: number): Promise<{ pages: string[]; more: boolean }> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url')).default;
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const doc = await task.promise;
    const pages: string[] = [];
    for (let n = 1; n <= Math.min(doc.numPages, maxPages); n++) {
      const page = await doc.getPage(n);
      const size = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: PAGE_EDGE / Math.max(size.width, size.height) });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      await page.render({ canvas, canvasContext: canvas.getContext('2d')!, viewport, background: '#fff' }).promise;
      pages.push(toJpeg(canvas));
    }
    return { pages, more: doc.numPages > maxPages };
  } finally {
    await task.destroy();
  }
}
