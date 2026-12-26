import { MAX_VOICE_SECONDS, WAV_RATE, wavFile } from '@pointme/shared';
import { RequestError } from './api';

export interface Recording { stop: () => Promise<Blob>; cancel: () => void }

/**
 * Every browser records in its own format, and some phones cannot play the others. So the sound is turned into one
 * small format that all of them play, on this device, before it is sent.
 */
async function toWav(recorded: Blob): Promise<Blob> {
  const context = new OfflineAudioContext(1, 1, WAV_RATE);
  const sound = await context.decodeAudioData(await recorded.arrayBuffer()).catch(() => null);
  if (!sound || sound.duration < 0.5) throw new RequestError('VOICE_INVALID', 0);
  return new Blob([wavFile(sound.getChannelData(0).subarray(0, MAX_VOICE_SECONDS * WAV_RATE))], { type: 'audio/wav' });
}

export async function record(): Promise<Recording> {
  let stream: MediaStream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); } catch { throw new RequestError('MIC_BLOCKED', 0); }
  const parts: Blob[] = [];
  const recorder = new MediaRecorder(stream);
  recorder.ondataavailable = (e) => { parts.push(e.data); };
  const ended = new Promise<void>((done) => { recorder.onstop = () => done(); });
  const end = () => { if (recorder.state !== 'inactive') recorder.stop(); stream.getTracks().forEach((t) => t.stop()); };
  recorder.start();
  return { stop: async () => { end(); await ended; return toWav(new Blob(parts, { type: recorder.mimeType })); }, cancel: end };
}
