import { toCheck, type IconName, type MeView } from '@pointme/shared';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { Icon } from './icon';
import { IdNotice } from './id-notice';
import { WorkProgress } from './progress';
import { ErrorNote, Face, levelKey, useAction } from './ui';

/** Left column on a wide screen: who I am, and the pages the top menu does not have. */
export function AboutMe({ me }: { me: MeView }) {
  const { t } = useT();
  const w = me.worker;
  const links: Array<[string, IconName, string]> = [['/app/new', 'plus', t('needHelp')], ['/app/find', 'search', t('findTitle')], ...(w ? [['/app/work/details', 'star', t('pfTitle')], ['/app/verify', 'idCard', t('getVerified')]] as Array<[string, IconName, string]> : []), ...(me.invites ? [['/app/invite', 'share', t('ivTitle')] as [string, IconName, string]] : []), ['/help', 'help', t('help')]];
  return (
    <aside aria-label={t('shortcuts')} className="sticky top-20 grid gap-5">
      <Link href={`/app/people/${me.id}`} className="card grid justify-items-center gap-3 text-center transition-colors hover:border-accent"><Face id={me.id} name={me.name} photo={me.photo} big /><span className="w-full min-w-0"><span className="block font-display text-xl font-bold break-words">{me.name}</span>{(w?.headline || me.area) && <span className="block text-sm break-words text-quiet">{w?.headline || me.area}</span>}</span>{w && <span className="tag bg-tint text-ink">{t(levelKey(w.trustLevel))}</span>}</Link>
      <ul className="grid gap-1">{links.map(([href, icon, label]) => <li key={href}><Link href={href} className="flex min-h-12 items-center gap-3 rounded-xl px-3 py-2 font-medium hover:bg-tint"><Icon name={icon} className="shrink-0 text-accent" />{label}</Link></li>)}</ul>
    </aside>
  );
}

/** Right column on a wide screen: how far I am, what is missing, and one tip. */
export function MyProgress({ me, setMe }: { me: MeView; setMe: (me: MeView) => void }) {
  const { t } = useT();
  const { error, run } = useAction();
  const w = me.worker;
  const turnOn = () => void run(async () => setMe(await api<MeView>('PUT', '/me/worker', { headline: w!.headline, skills: w!.skills, lat: w!.lat, lng: w!.lng, radiusKm: w!.radiusKm, isAvailable: true })));
  return (
    <aside aria-label={t('goodToKnow')} className="grid gap-5">
      {w && <><WorkProgress me={me} turnOn={turnOn} narrow /><ErrorNote code={error} /><IdNotice services={toCheck(w)} idSeen={w.idVerified} /></>}
      <section className="card grid gap-2"><h2 className="text-xl">{t('goodToKnow')}</h2><p className="text-quiet">{t(w ? 'tipWorker' : 'tipClient')}</p></section>
    </aside>
  );
}
