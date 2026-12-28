'use client';
import type { MessageKey } from '@pointme/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useT } from '@/lib/i18n';
import { Icon } from './icon';

const line = 'inline-flex min-h-11 items-center gap-2 text-sm font-medium text-accent';
/** The heading of a page, with the way to the page it belongs to. */
export function AccountTitle({ title, up = ['/app/account', 'tabAccount'] }: { title: MessageKey; up?: [string, MessageKey] }) {
  const { t } = useT();
  return <div><Link href={up[0]} className={line}><Icon name="back" size={18} />{t(up[1])}</Link><h1 className="text-4xl">{t(title)}</h1></div>;
}
let moves = 0;
/** Pages seen since the site was opened. From the second one on, "Back" can go where the person came from. */
export const countMoves = () => { moves++; };
/** For pages that are reached from many places, such as a job or a person. */
export function Back({ to = '/app' }: { /** When the page was opened by a link from outside. */ to?: string }) {
  const { t } = useT();
  const router = useRouter();
  return <Link href={to} onClick={(e) => { if (moves > 1) { e.preventDefault(); router.back(); } }} className={`${line} justify-self-start`}><Icon name="back" size={18} />{t('back')}</Link>;
}
