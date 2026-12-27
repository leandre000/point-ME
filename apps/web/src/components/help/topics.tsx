'use client';
import type { Locale } from '@pointme/shared';
import { GROUP_LABEL, say, TOPICS, topicsFor, type HelpGroup } from '@pointme/shared/help';
import Link from 'next/link';
import { useState } from 'react';
import { Icon } from '@/components/icon';
import { useT } from '@/lib/i18n';

/** All answers are in the page from the start. The search only hides the ones that do not fit. */
export function HelpTopics({ l }: { l: Locale }) {
  const { t } = useT();
  const [text, setText] = useState('');
  const found = topicsFor(text);
  const shown = TOPICS.filter((x) => found.includes(x));
  return (
    <div className="grid gap-10"><label className="grid max-w-xl gap-2 font-medium">{t('searchHelp')}<input className="field" type="search" value={text} onChange={(e) => setText(e.target.value)} maxLength={100} autoComplete="off" /></label>
      <p role="status" className={shown.length ? 'sr-only' : ''}>{shown.length ? '' : t('searchHelpNone')}</p>
      {(Object.keys(GROUP_LABEL) as HelpGroup[]).map((g) => { const rows = shown.filter((x) => x.group === g); return rows.length > 0 && <section key={g}><h2 className="text-3xl">{say(l, GROUP_LABEL[g])}</h2><div className="mt-4 divide-y divide-line">{rows.map((x) => <details key={x.id} className="group py-1"><summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold [&::-webkit-details-marker]:hidden">{say(l, x.q)}<Icon name="caret" className="text-quiet transition-transform duration-200 group-open:rotate-90" /></summary><p className="max-w-2xl pb-5 text-quiet">{say(l, x.a)}</p></details>)}</div></section>; })}
      {!shown.length && <Link href="/contact" className="btn btn-main justify-self-start">{t('contactSupport')}</Link>}
    </div>
  );
}
