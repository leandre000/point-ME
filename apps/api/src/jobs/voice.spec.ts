import { MAX_VOICE_SECONDS, muLaw, WAV_RATE, wavFile } from '@pointme/shared';
import { describe, expect, it } from 'vitest';
import { cleanVoice } from './voice.js';

const box = (name: string, ...body: Buffer[]) => { const b = Buffer.concat(body); const head = Buffer.alloc(8); head.writeUInt32BE(b.length + 8, 0); head.write(name, 4, 'latin1'); return Buffer.concat([head, b]); };
const mvhd = (seconds: number) => { const b = Buffer.alloc(100); b.writeUInt32BE(1000, 12); b.writeUInt32BE(seconds * 1000, 16); return box('mvhd', b); };
const track = (kind = 'soun') => box('trak', box('mdia', box('hdlr', Buffer.concat([Buffer.alloc(8), Buffer.from(kind), Buffer.alloc(13)]))), box('udta', Buffer.from('SECRET-DEVICE')));
const m4a = (seconds = 12, ...tracks: Buffer[]) => Buffer.concat([box('ftyp', Buffer.from('M4A \0\0\0\0')), box('free', Buffer.from('SECRET-FREE')), box('mdat', Buffer.from('sound-bytes')), box('moov', mvhd(seconds), ...(tracks.length ? tracks : [track()]), box('udta', Buffer.from('SECRET+01.9441+030.0619/'))), box('uuid', Buffer.from('SECRET-UUID'))]);

describe('cleanVoice', () => {
  it('keeps the sound of a phone recording and wipes the place, device and notes', () => {
    const file = m4a();
    const v = cleanVoice(file);
    expect(v).toMatchObject({ type: 'm4a', seconds: 12 });
    expect(v.bytes.length).toBe(file.length); // The file finds its sound by position.
    expect(v.bytes.indexOf('sound-bytes')).toBe(file.indexOf('sound-bytes'));
    expect(v.bytes.toString('latin1')).not.toMatch(/SECRET|030\.0619|udta/);
    expect(file.toString('latin1')).toContain('SECRET'); // The caller's copy is not changed.
  });
  it('refuses video, two tracks, the wrong length and cut-off files', () => {
    for (const bad of [m4a(12, track('vide')), m4a(12, track(), track()), m4a(MAX_VOICE_SECONDS + 5), m4a(0), m4a().subarray(0, 90), Buffer.alloc(100), Buffer.from('<svg onload=alert(1)>'.repeat(4))]) expect(() => cleanVoice(bad)).toThrow('Record a voice note');
  });
  it('rewrites a browser recording, so extra parts are dropped', () => {
    const wav = Buffer.from(wavFile(new Float32Array(WAV_RATE * 2)));
    const note = Buffer.concat([Buffer.from('LIST'), Buffer.from([6, 0, 0, 0]), Buffer.from('SECRET')]);
    const v = cleanVoice(Buffer.concat([wav.subarray(0, 12), note, wav.subarray(12), note]));
    expect(v).toMatchObject({ type: 'wav', seconds: 2 });
    expect(Buffer.compare(v.bytes, wav)).toBe(0);
  });
  it('refuses other WAV formats, a false size and a recording that is too long', () => {
    const wav = Buffer.from(wavFile(new Float32Array(WAV_RATE * 2)));
    const pcm = Buffer.from(wav); pcm.writeUInt16LE(1, 20);
    const lies = Buffer.from(wav); lies.writeUInt32LE(99_999, 54);
    for (const bad of [pcm, lies, Buffer.from(wavFile(new Float32Array(WAV_RATE * 65)))]) expect(() => cleanVoice(bad)).toThrow('Record a voice note');
  });
});

describe('muLaw', () => {
  it('matches the G.711 reference values', () => {
    expect([0, 1, -1].map(muLaw)).toEqual([0xff, 0x80, 0x00]);
  });
});
