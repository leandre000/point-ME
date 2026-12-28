import type { JobView } from '@pointme/shared';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { Icon } from './icon';
import { ErrorNote, useAction } from './ui';

/** Changes at once, and goes back if the server says no. */
export function SaveJob({ job, onChange }: { job: JobView; onChange?: () => void }) {
  const { t } = useT();
  const { busy, error, run } = useAction();
  const [on, setOn] = useState(job.saved ?? false);
  const flip = () => run(async () => { setOn(!on); try { await api(on ? 'DELETE' : 'PUT', `/me/saved-jobs/${job.id}`); onChange?.(); } catch (e) { setOn(on); throw e; } });
  return <><button type="button" className="btn btn-line" aria-pressed={on} disabled={busy} onClick={() => void flip()}><Icon name={on ? 'heartFill' : 'heart'} className={on ? 'text-accent' : ''} />{t(on ? 'savedJob' : 'saveJob')}<span className="sr-only">: {job.title}</span></button><ErrorNote code={error} /></>;
}
