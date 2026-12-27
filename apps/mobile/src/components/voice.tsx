import { MAX_VOICE_SECONDS, space, VOICE_TYPES, voiceTime, type JobView } from '@pointme/shared';
import { requestRecordingPermissionsAsync, setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus, useAudioRecorder, type RecordingOptions } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { api, RequestError, voiceSource } from '@/lib/api';
import { useAction } from '@/lib/hooks';
import { useColors } from '@/lib/look';
import { useSession } from '@/lib/session';
import { Button, ErrorNote, T } from './ui';

export interface Voice { uri: string; seconds: number }
/** Clear speech in little data: a minute is about 240 KB. */
const SPEECH: RecordingOptions = {
  extension: '.m4a', sampleRate: 16_000, numberOfChannels: 1, bitRate: 32_000,
  android: { outputFormat: 'mpeg4', audioEncoder: 'aac' },
  ios: { outputFormat: 'aac ', audioQuality: 64, linearPCMBitDepth: 16, linearPCMIsBigEndian: false, linearPCMIsFloat: false },
  web: {},
};
const forget = (uri: string) => { try { const f = new File(uri); if (f.exists) f.delete(); } catch { /* The system clears this folder too. */ } };

export async function sendVoice(jobId: string, voice: Voice): Promise<JobView> {
  const job = await api<JobView>('POST', `/jobs/${jobId}/voice`, await (await fetch(voice.uri)).blob(), VOICE_TYPES.m4a);
  forget(voice.uri);
  return job;
}

export function VoicePlayer({ seconds, load }: { seconds: number; load: () => Promise<string> }) {
  const { t } = useSession();
  const { busy, error, run } = useAction();
  const player = useAudioPlayer(null);
  const { playing } = useAudioPlayerStatus(player);
  const loaded = useRef(false);
  const press = () => run(async () => {
    if (playing) { player.pause(); return; }
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    if (!loaded.current) { player.replace({ uri: await load() }); loaded.current = true; }
    else if (player.duration && player.currentTime >= player.duration - 0.1) await player.seekTo(0);
    player.play();
  });
  return <View style={{ gap: space.sm }}><Button title={t(playing ? 'pauseVoice' : 'playVoice', { time: voiceTime(seconds) })} icon={playing ? 'pause' : 'play'} busy={busy} onPress={() => void press()} /><ErrorNote code={error} /></View>;
}

/** Loaded only when someone presses play, and the copy goes when they leave the screen. */
export function JobVoice({ job }: { job: Pick<JobView, 'id' | 'voice'> }) {
  const copy = useRef('');
  useEffect(() => () => { if (copy.current) forget(copy.current); }, []);
  const { id, voice } = job;
  if (!voice) return null;
  const load = async () => {
    await api('GET', `/jobs/${id}`); // Renews the session when needed, so the download below is let in.
    const { url, headers } = voiceSource(id);
    const file = new File(Paths.cache, `voice-${voice.id}.${voice.type}`);
    await File.downloadFileAsync(url, file, { headers, idempotent: true }).catch(() => { throw new RequestError('NETWORK', 0); });
    copy.current = file.uri;
    return file.uri;
  };
  return <VoicePlayer key={voice.id} seconds={voice.seconds} load={load} />;
}

/** Record, listen, remove or keep. Nothing leaves the phone here. */
export function VoiceRecorder({ value, onChange }: { value: Voice | null; onChange: (v: Voice | null) => void }) {
  const c = useColors();
  const { t } = useSession();
  const { busy, error, run } = useAction();
  const recorder = useAudioRecorder(SPEECH);
  const [since, setSince] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const start = () => run(async () => {
    if (!(await requestRecordingPermissionsAsync()).granted) throw new RequestError('MIC_BLOCKED', 0);
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
    setSeconds(0); setSince(Date.now());
  });
  const stop = () => run(async () => {
    const length = Math.min((Date.now() - since) / 1000, MAX_VOICE_SECONDS);
    setSince(0);
    await recorder.stop();
    await setAudioModeAsync({ allowsRecording: false });
    if (length < 1 || !recorder.uri) throw new RequestError('VOICE_INVALID', 0);
    onChange({ uri: recorder.uri, seconds: Math.round(length) });
  });
  const latest = useRef(stop);
  useEffect(() => { latest.current = stop; });
  useEffect(() => {
    if (!since) return;
    const id = setInterval(() => { const s = (Date.now() - since) / 1000; setSeconds(Math.min(s, MAX_VOICE_SECONDS)); if (s >= MAX_VOICE_SECONDS) void latest.current(); }, 250);
    return () => clearInterval(id);
  }, [since]);
  return (
    <View style={{ gap: 12 }}>
      {value ? <><VoicePlayer key={value.uri} seconds={value.seconds} load={() => Promise.resolve(value.uri)} /><Button title={t('remove')} icon="trash" tone="line" onPress={() => { forget(value.uri); onChange(null); }} /></>
        : since ? <><View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}><View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: c.urgent }} /><T v="strong">{t('recording', { time: voiceTime(seconds) })}</T></View><Button title={t('stopRecording')} icon="stop" busy={busy} onPress={() => void stop()} /></>
          : <Button title={t('recordVoice')} icon="microphone" tone="line" busy={busy} onPress={() => void start()} />}
      <T v="small">{t('voiceHint')}</T><ErrorNote code={error} />
    </View>
  );
}
