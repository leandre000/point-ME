'use client';
import { isStaff, SPOKEN_NAMES, type IconName } from '@pointme/shared';
import Link from 'next/link';
import { Icon } from '@/components/icon';
import { THEME_NAME } from '@/components/theme-list';
import { SignOut } from '@/components/leave';
import { Face, GoldBadge, levelKey } from '@/components/ui';
import { LanguagePicker, useT } from '@/lib/i18n';
import { useMe } from '@/lib/me';
import { useTheme } from '@/lib/theme';

export default function Account() {
  const { t, date } = useT();
  const { me } = useMe();
  const theme = useTheme();
  const about = [me.area, (me.languages ?? []).map((x) => SPOKEN_NAMES[x]).join(', ')].filter(Boolean).join('. ');
  const staff = isStaff(me);
  const rows: Array<[string, IconName, string, string]> = [
    ['/app/account/profile', 'user', t('editProfile'), about],
    ...(staff ? [] : [['/app/work/profile', 'work', t(me.worker ? 'editWorker' : 'offerSkills'), me.worker ? t(levelKey(me.worker.trustLevel)) : ''] as [string, IconName, string, string]]),
    ...(me.worker && !staff ? [['/app/work/details', 'star', t('pfTitle'), ''] as [string, IconName, string, string]] : []),
    ...(me.worker && !staff ? [['/plan', 'wallet', t('plan'), me.plan ? t('planActive', { date: date(me.plan.endsAt) }) : me.plansFree ? t('planFreeTitle') : t('freeLeft', { n: me.freeJobsLeft })] as [string, IconName, string, string]] : []),
    ...(!staff && (me.gold || me.goldOpen) ? [['/gold', 'gem', t('gold'), me.gold ? t('goldUntil', { date: date(me.gold.endsAt) }) : ''] as [string, IconName, string, string]] : []),
    ...(me.invites && !staff ? [['/app/invite', 'share', t('ivTitle'), ''] as [string, IconName, string, string]] : []),
    ['/app/account/settings', 'settings', t('settings'), ''],
    ['/app/account/settings/display', 'design', t('display'), t(THEME_NAME[theme])],
    ['/app/account/privacy', 'shield', t('privacyData'), ''],
    ['/app/account/requests', 'chat', t('myRequests'), ''],
    ['/help', 'help', t('help'), ''],
    ['/get', 'download', t('getMobile'), ''],
    ...(staff ? [] : [['/app/account/rate', 'star', t('rateTitle'), ''] as [string, IconName, string, string]]),
  ];
  return (
    <div className="mx-auto grid max-w-xl gap-6"><h1 className="text-4xl">{t('account')}</h1>
      <div className="flex flex-wrap items-center gap-4"><Face id={me.id} name={me.name} photo={me.photo} big /><div className="min-w-0"><p className="font-display text-2xl font-bold break-words">{me.name}</p><p className="text-sm break-words text-quiet">{me.loginEmail}</p>{me.gold && <p className="mt-1"><GoldBadge /></p>}</div></div>
      <ul className="card divide-y divide-line p-0">{rows.map(([href, icon, label, hint]) => <li key={href}><Link href={href} className="flex min-h-16 items-center gap-4 px-5 py-3 hover:bg-background"><Icon name={icon} className="text-accent" /><span className="min-w-0 grow"><span className="block font-semibold">{label}</span>{hint && <span className="block text-sm break-words text-quiet">{hint}</span>}</span><Icon name="caret" size={18} className="text-quiet" /></Link></li>)}<li className="flex min-h-16 flex-wrap items-center gap-x-4 gap-y-1 px-5 py-2"><Icon name="language" className="text-accent" /><span className="grow font-semibold">{t('language')}</span><LanguagePicker /></li></ul>
      <SignOut />
    </div>
  );
}
