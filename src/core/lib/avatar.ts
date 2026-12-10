/** Turns a picked photo into a small square JPEG, kept as text in the profile row. */
export const AVATAR_SIZE = 256;

export async function toAvatar(file: Blob): Promise<string> {
  const photo = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const side = Math.min(photo.width, photo.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = AVATAR_SIZE;
  const ctx = canvas.getContext('2d')!;
  // JPEG has no transparency: without this, a see-through PNG turns black
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(photo, (photo.width - side) / 2, (photo.height - side) / 2, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
  photo.close();
  return canvas.toDataURL('image/jpeg', 0.85);
}
