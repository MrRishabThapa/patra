/** Page photos are shrunk on the phone: mobile data in Nepal is slow and the AI doesn't need more. */
export const PAGE_EDGE = 1800;

function canvasFor(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingQuality = 'high';
  return { canvas, ctx };
}

export const toJpeg = (canvas: HTMLCanvasElement) => canvas.toDataURL('image/jpeg', 0.75);

export async function toPageImage(file: Blob): Promise<string> {
  const photo = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, PAGE_EDGE / Math.max(photo.width, photo.height));
  const { canvas, ctx } = canvasFor(Math.round(photo.width * scale), Math.round(photo.height * scale));
  ctx.drawImage(photo, 0, 0, canvas.width, canvas.height);
  photo.close();
  return toJpeg(canvas);
}

/** A quarter turn clockwise, for a page photographed sideways. */
export async function rotate(dataUrl: string): Promise<string> {
  // an <img>, not fetch(): the page's security policy only lets fetch reach our own server
  const photo = new Image();
  photo.src = dataUrl;
  await photo.decode();
  const { canvas, ctx } = canvasFor(photo.naturalHeight, photo.naturalWidth);
  ctx.translate(canvas.width, 0);
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(photo, 0, 0);
  return toJpeg(canvas);
}
