import { MAX_PHOTO_BYTES } from '@pointme/shared';
import { AppError } from './http.js';

export const invalid = () => new AppError(422, 'PHOTO_INVALID', 'Use a JPEG photo under 600 KB.');

/**
 * Checks that the bytes are a JPEG and drops its metadata blocks.
 * Phones write the GPS position there, which would give away the exact place we promise to hide.
 */
export function cleanJpeg(input: Buffer): Buffer {
  if (input.length < 4 || input.length > MAX_PHOTO_BYTES || input.readUInt16BE(0) !== 0xffd8) throw invalid();
  const kept: Buffer[] = [input.subarray(0, 2)];
  let at = 2;
  while (at + 4 <= input.length) {
    if (input[at] !== 0xff) throw invalid();
    const marker = input[at + 1]!;
    if (marker === 0xff) { at += 1; continue; }
    if (marker === 0xda) {
      // Picture data runs to the first end marker. Anything after it, such as an embedded second image, is dropped.
      const end = input.indexOf(Buffer.from([0xff, 0xd9]), at);
      if (end < 0) throw invalid();
      kept.push(input.subarray(at, end + 2));
      return Buffer.concat(kept);
    }
    const next = at + 2 + input.readUInt16BE(at + 2);
    if (next > input.length || next < at + 4) throw invalid();
    // APP1 to APP15 and comments hold metadata. APP0 (JFIF), APP2 (colour profile) and APP14 (Adobe colour) affect how it looks.
    const metadata = marker === 0xfe || (marker >= 0xe1 && marker <= 0xef && marker !== 0xe2 && marker !== 0xee);
    if (!metadata) kept.push(input.subarray(at, next));
    at = next;
  }
  throw invalid();
}

/** The body of an upload. Any other content type arrives as parsed JSON. */
export function sentJpeg(body: unknown): Buffer {
  if (Array.isArray(body) || !Buffer.isBuffer(body)) throw invalid();
  return cleanJpeg(body);
}
