import type { JobView } from '@pointme/shared';
import { useState } from 'react';
import { View } from 'react-native';
import { api } from '@/lib/api';
import { useAction } from '@/lib/hooks';
import { useSession } from '@/lib/session';
import { Button, ErrorNote } from './ui';

/** Changes at once, and goes back if the server says no. */
export function SaveJob({ job, onChange }: { job: JobView; onChange?: () => void }) {
  const { t } = useSession();
  const { busy, error, run } = useAction();
  const [on, setOn] = useState(job.saved ?? false);
  const flip = () => run(async () => { setOn(!on); try { await api(on ? 'DELETE' : 'PUT', `/me/saved-jobs/${job.id}`); onChange?.(); } catch (e) { setOn(on); throw e; } });
  return <View style={{ gap: 8 }}><Button title={t(on ? 'savedJob' : 'saveJob')} icon={on ? 'heartFill' : 'heart'} tone="line" busy={busy} onPress={() => void flip()} /><ErrorNote code={error} /></View>;
}
