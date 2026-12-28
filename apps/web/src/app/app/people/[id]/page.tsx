'use client';
import type { ProfileView } from '@pointme/shared';
import Link from 'next/link';
import { use } from 'react';
import { Back } from '@/components/back';
import { Icon } from '@/components/icon';
import { ProfileHead, ProfileParts } from '@/components/profile';
import { ErrorNote, Face, Notice, useAction, useApi, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useMe } from '@/lib/me';

export default function Profile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { t } = useT();
  const { me } = useMe();
  const { busy, error: actError, run } = useAction();
  const { data: p, setData, error, reload } = useApi<ProfileView>(`/people/${id}`);
  if (!p) return <Waiting error={error} retry={reload} />;
  const own = p.id === me.id;
  const shown = { ...p, headline: p.headline ?? '', area: p.area ?? '', about: p.about ?? '', talents: p.talents ?? [], experience: p.experience ?? [], certificates: p.certificates ?? [], endorsements: p.endorsements ?? [], done: p.done ?? [], languages: p.languages ?? [] };
  return (
    <div className="mx-auto grid max-w-xl gap-5"><Back />
      <ErrorNote code={error ?? actError} />
      <ProfileHead p={shown} face={<Face id={p.id} name={p.name} photo={p.photo} big />}>
        {p.blocked && <Notice tone="info">{t('blockedNote')}</Notice>}
        {own && <Link href={p.isWorker ? '/app/work/details' : '/app/account/profile'} className="btn btn-main justify-self-start">{t('pfEdit')}</Link>}
        {p.isWorker && !own && !p.blocked && <div className="flex flex-wrap gap-3"><Link href={`/app/new?ask=${p.id}`} className="btn btn-main">{t('askAgain', { name: p.name })}</Link><button className="btn btn-line" aria-pressed={p.saved} disabled={busy} onClick={() => void run(async () => { await api(p.saved ? 'DELETE' : 'PUT', `/me/saved/${p.id}`); setData({ ...p, saved: !p.saved }); })}><Icon name={p.saved ? 'heartFill' : 'heart'} className={p.saved ? 'text-urgent' : ''} />{t(p.saved ? 'savedWorker' : 'saveWorker')}</button></div>}
      </ProfileHead>
      <ProfileParts p={shown} canReport={!own} />
      {!own && <button className="btn btn-line justify-self-start" disabled={busy} onClick={() => { if (p.blocked || confirm(t('confirmBlock', { name: p.name }))) void run(async () => { await api(p.blocked ? 'DELETE' : 'PUT', `/me/blocked/${p.id}`); setData({ ...p, blocked: !p.blocked, saved: p.blocked && p.saved }); }); }}>{t(p.blocked ? 'unblock' : 'block', { name: p.name })}</button>}
    </div>
  );
}
