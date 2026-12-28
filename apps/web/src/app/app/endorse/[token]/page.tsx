'use client';
import { type EndorseInviteView, type EndorseRelation } from '@pointme/shared';
import Link from 'next/link';
import { use, useState } from 'react';
import { skillName } from '@/components/profile';
import { ErrorNote, Notice, Pim, useAction, useApi, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';

/** Opened from the private link a worker sent. Signing in comes first, so a name stands behind the words. */
export default function Endorse({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const { t, locale } = useT();
  const { data: w, error: loadError, reload } = useApi<EndorseInviteView>(`/endorse/${encodeURIComponent(token)}`);
  const { busy, error, run } = useAction();
  const [relation, setRelation] = useState<EndorseRelation | null>(null);
  const [skills, setSkills] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [sent, setSent] = useState(false);
  if (loadError === 'NOT_FOUND') return <Center text={t('enGone')} />;
  if (!w) return <Waiting error={loadError} retry={reload} />;
  if (w.own) return <Center text={t('enOwn')} href="/app/work/details#endorsements" label={t('pfEndorsements')} />;
  if (sent) return <Center happy text={t('enThanks', { name: w.name })} href="/app" label={t('home')} />;
  if (w.already) return <Center text={t('error.ALREADY_ENDORSED')} href="/app" label={t('home')} />;
  const pick = (s: string) => setSkills(skills.includes(s) ? skills.filter((x) => x !== s) : skills.length < 5 ? [...skills, s] : skills);
  const pill = (on: boolean) => `min-h-11 cursor-pointer rounded-full border px-4 font-semibold break-words ${on ? 'border-action bg-action text-on-action' : 'border-edge bg-surface'}`;
  return (
    <form method="post" className="mx-auto grid max-w-xl gap-6" onSubmit={(e) => { e.preventDefault(); void run(async () => { await api('POST', `/endorse/${encodeURIComponent(token)}`, { relation, skills, note }); setSent(true); }); }}>
      <div><h1 className="text-4xl break-words">{t('enTitle', { name: w.name })}</h1><p className="mt-2 text-quiet">{w.headline}</p><p className="mt-3">{t('enIntro', { name: w.name })}</p></div>
      <fieldset><legend className="mb-3 font-medium">{t('enHow', { name: w.name })}</legend><div className="flex flex-wrap gap-2">{(['boss', 'client'] as const).map((r) => <button key={r} type="button" aria-pressed={relation === r} className={pill(relation === r)} onClick={() => setRelation(r)}>{t(r === 'boss' ? 'enBoss' : 'enClient')}</button>)}</div></fieldset>
      <fieldset><legend className="mb-3 font-medium">{t('enSkills')}</legend><div className="flex flex-wrap gap-2">{[...w.skills, ...w.talents].map((s) => <button key={s} type="button" aria-pressed={skills.includes(s)} className={pill(skills.includes(s))} onClick={() => pick(s)}>{skillName(s, locale)}</button>)}</div></fieldset>
      <label className="grid gap-2 font-medium">{t('enNote')}<textarea className="field min-h-32" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('enNoteHint')} minLength={10} maxLength={400} required /></label>
      <ErrorNote code={error} /><p className="text-sm text-quiet">{t('enName')}</p>
      <button className="btn btn-main" disabled={busy || !relation || !skills.length}>{t('enSend')}</button>
    </form>
  );
}

function Center({ text, href, label, happy = false }: { text: string; href?: string; label?: string; happy?: boolean }) {
  return <div className="mx-auto grid max-w-md gap-5 text-center">{happy && <Pim mood="happy" />}<div role="status"><Notice tone="info">{text}</Notice></div>{href && <Link href={href} className="btn btn-main">{label}</Link>}</div>;
}
