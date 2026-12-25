import { MAX_PHOTO_BYTES } from '@pointme/shared';

/** Phone photos are several megabytes. This makes a JPEG small enough for a slow connection, and drops the GPS data with it. */
export async function shrinkPhoto(file: File): Promise<Blob | null> {
  const image = await createImageBitmap(file).catch(() => null);
  if (!image) return null;
  for (const [side, quality] of [[1280, 0.8], [1024, 0.7], [800, 0.6]] as const) {
    const scale = Math.min(1, side / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.width * scale); canvas.height = Math.round(image.height * scale);
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((done) => { canvas.toBlob(done, 'image/jpeg', quality); });
    if (blob && blob.type === 'image/jpeg' && blob.size <= MAX_PHOTO_BYTES) return blob;
  }
  return null;
}
