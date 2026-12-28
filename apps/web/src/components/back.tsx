'use client';
import type { MessageKey } from '@pointme/shared';
import Link from 'next/link';
import { useT } from '@/lib/i18n';
import { Icon } from './icon';

/** The heading of a page under the account, with the way back. */
export function AccountTitle({ title, up = ['/app/account', 'account'] }: { title: MessageKey; /** The page it belongs to. */ up?: [string, MessageKey] }) {
  const { t } = useT();
  return <div><Link href={up[0]} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-accent"><Icon name="back" size={18} />{t(up[1])}</Link><h1 className="text-4xl">{t(title)}</h1></div>;
}
