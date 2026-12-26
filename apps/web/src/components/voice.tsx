'use client';
import { MAX_VOICE_SECONDS, voiceTime, WAV_RATE } from '@pointme/shared';
import { useEffect, useRef, useState } from 'react';
import { RequestError } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { record, type Recording } from '@/lib/voice';
import { Icon } from './icon';
import { ErrorNote, useAction } from './ui';

/** Plays a recording from this device, or one from a job. A job's sound is only loaded when someone asks for it. */
export function VoicePlayer({ from, seconds }: { from: Blob | string; seconds: number }) {
  const { t } = useT();
  const { busy, error, run } = useAction();
  const [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const url = useRef('');
  useEffect(() => () => { URL.revokeObjectURL(url.current); url.current = ''; }, [from]);
  const press = () => run(async () => {
    const player = audio.current!;
    if (playing) { player.pause(); return; }
    if (!url.current) {
      // Loaded whole: Safari refuses to stream from a server that does not send files in parts.
      let sound = from;
      if (typeof sound === 'string') { const res = await fetch(sound).catch(() => { throw new RequestError('NETWORK', 0); }); if (!res.ok) throw new RequestError(res.status === 404 ? 'NOT_FOUND' : 'API_DOWN', res.status); sound = await res.blob(); }
      url.current = URL.createObjectURL(sound); player.src = url.current;
    }
    await player.play().catch(() => undefined); // Some browsers want a second press after loading.
  });
  return (
    <div className="grid justify-items-start gap-2">
      <button type="button" className="btn btn-dark" disabled={busy} onClick={() => void press()}><Icon name={playing ? 'pause' : 'play'} />{busy ? t('loading') : t(playing ? 'pauseVoice' : 'playVoice', { time: voiceTime(seconds) })}</button>
      <audio ref={audio} preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
      <ErrorNote code={error} />
    </div>
  );
}

export const blobSeconds = (b: Blob) => Math.max(1, Math.round((b.size - 58) / WAV_RATE));

/** Record, listen, remove or keep. Nothing leaves the device here. */
export function VoiceRecorder({ value, onChange }: { value: Blob | null; onChange: (b: Blob | null) => void }) {
  const { t } = useT();
  const { busy, error, run } = useAction();
  const [seconds, setSeconds] = useState<number | null>(null);
  const live = useRef<Recording | null>(null);
  const stop = () => run(async () => { const r = live.current; live.current = null; setSeconds(null); if (r) onChange(await r.stop()); });
  const start = () => run(async () => { live.current = await record(); setSeconds(0); });
  const recording = seconds !== null;
  const latest = useRef(stop);
  useEffect(() => { latest.current = stop; });
  useEffect(() => {
    if (!recording) return;
    const from = Date.now();
    const id = setInterval(() => { const s = (Date.now() - from) / 1000; setSeconds(Math.min(s, MAX_VOICE_SECONDS)); if (s >= MAX_VOICE_SECONDS) void latest.current(); }, 250);
    return () => clearInterval(id);
  }, [recording]);
  useEffect(() => () => live.current?.cancel(), []); // Leaving the page turns the microphone off.
  return (
    <div className="grid justify-items-start gap-3">
      {value ? <div className="flex flex-wrap items-start gap-3"><VoicePlayer from={value} seconds={blobSeconds(value)} /><button type="button" className="btn btn-line" onClick={() => onChange(null)}><Icon name="trash" />{t('remove')}</button></div>
        : recording ? <><p role="timer" className="flex items-center gap-2 font-semibold"><span aria-hidden="true" className="size-3 animate-pulse rounded-full bg-signal-ink" />{t('recording', { time: voiceTime(seconds) })}</p><button type="button" className="btn btn-dark" onClick={() => void stop()}><Icon name="stop" />{t('stopRecording')}</button></>
          : <button type="button" className="btn btn-line" disabled={busy} onClick={() => void start()}><Icon name="microphone" />{t('recordVoice')}</button>}
      <p className="text-sm text-slate">{t('voiceHint')}</p>
      <ErrorNote code={error} />
    </div>
  );
}
