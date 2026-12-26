/** Voice notes (FR-67). One per job, at most a minute. */
export const MAX_VOICE_SECONDS = 60;
export const MAX_VOICE_BYTES = 600_000;
export const VOICE_TYPES = { wav: 'audio/wav', m4a: 'audio/mp4' } as const;
export type VoiceType = keyof typeof VOICE_TYPES;
/** Browsers record in different formats. They all send this one, telephone quality, because every phone and browser can play it. */
export const WAV_RATE = 8000;
export const voiceTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** One sample from -1 to 1 as a G.711 mu-law byte. */
export function muLaw(sample: number): number {
  const s = Math.round(Math.max(-1, Math.min(1, sample)) * 32767);
  const size = Math.min(Math.abs(s), 32635) + 132;
  const exponent = Math.floor(Math.log2(size)) - 7;
  return ~((s < 0 ? 0x80 : 0) | (exponent << 4) | ((size >> (exponent + 3)) & 15)) & 0xff;
}

/** The header of a mono mu-law WAV file with this many bytes of sound. */
export function wavHeader(bytes: number): Uint8Array<ArrayBuffer> {
  const head = new Uint8Array(58);
  const v = new DataView(head.buffer);
  const word = (at: number, s: string) => { for (let i = 0; i < 4; i += 1) head[at + i] = s.charCodeAt(i); };
  word(0, 'RIFF'); v.setUint32(4, 50 + bytes, true); word(8, 'WAVE');
  word(12, 'fmt '); v.setUint32(16, 18, true); v.setUint16(20, 7, true); v.setUint16(22, 1, true); v.setUint32(24, WAV_RATE, true); v.setUint32(28, WAV_RATE, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
  word(38, 'fact'); v.setUint32(42, 4, true); v.setUint32(46, bytes, true);
  word(50, 'data'); v.setUint32(54, bytes, true);
  return head;
}

/** A whole WAV file from samples between -1 and 1, taken 8,000 times a second. */
export function wavFile(samples: Float32Array): Uint8Array<ArrayBuffer> {
  const file = new Uint8Array(58 + samples.length);
  file.set(wavHeader(samples.length));
  for (let i = 0; i < samples.length; i += 1) file[58 + i] = muLaw(samples[i]!);
  return file;
}
