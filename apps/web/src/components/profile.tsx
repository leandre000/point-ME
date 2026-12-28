'use client';
import { CATEGORIES, getCategory, hoursText, monthText, SPOKEN_NAMES, type EndorsementView, type ExperienceView, type HoursView, type Locale, type PublicProfileView } from '@pointme/shared';
import { useState, type ReactNode } from 'react';
import { Icon } from '@/components/icon';
import { ErrorNote, GoldBadge, levelKey, Notice, useAction } from '@/components/ui';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';

type Shown = Omit<PublicProfileView, 'hasPhoto'> & { hours?: HoursView | null; gold?: boolean };

function Part({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return <section className="card grid gap-3"><div><h2 className="text-2xl">{title}</h2>{note && <p className="text-sm text-quiet">{note}</p>}</div>{children}</section>;
}

export function Span({ e }: { e: ExperienceView }) {
  const { t, locale } = useT();
  return <>{e.employer || t('pfSelf')}. {monthText(locale, e.from)} – {e.to ? monthText(locale, e.to) : t('pfToday')}</>;
}

/** A service id or the worker's own words. */
export const skillName = (s: string, locale: Locale) => CATEGORIES.find((c) => c.id === s)?.label[locale] ?? s;

/** Photo, name, headline, area, level and badge, then the main button. */
export function ProfileHead({ p, face, children }: { p: Shown; face: ReactNode; children?: ReactNode }) {
  const { t, locale } = useT();
  return (
    <section className="card grid gap-4">
      <div className="flex flex-wrap items-center gap-5">{face}
        <div className="min-w-0 flex-1 basis-52"><h1 className="text-3xl break-words">{p.name}</h1>{p.headline && <p className="mt-1 text-lg break-words">{p.headline}</p>}
          {p.area && <p className="mt-1 flex items-center gap-2 text-quiet"><Icon name="pin" size={18} />{p.area}</p>}</div></div>
      <ul className="flex flex-wrap gap-2 text-sm font-semibold"><li className="tag">{t(levelKey(p.trustLevel))}</li>
        {p.idVerified && <li className="tag inline-flex items-center gap-1 text-accent"><Icon name="shieldFill" size={16} />{t('idChecked')}</li>}
        {p.ratingCount > 0 && <li className="tag inline-flex items-center gap-1"><Icon name="starFill" size={14} className="text-accent" />{t('rating', { avg: p.ratingAvg, n: p.ratingCount })}</li>}{p.gold && <li className="flex items-center"><GoldBadge /></li>}</ul>
      {p.gold && <p className="text-sm text-quiet">{t('goldMeans')}</p>}
      <p className="text-sm text-quiet">{t('jobsDone', { n: p.jobsCompleted })}. {t('memberSince', { when: monthText(locale, p.memberSince) })}{p.idVerified && `. ${t('idCheckedHint')}`}</p>
      {p.hours && <p className="flex items-center gap-2 text-quiet"><Icon name="clock" size={18} />{hoursText(locale, p.hours)}</p>}
      {children}
    </section>
  );
}

/** The rest of a worker's profile, in one order everywhere. A part with nothing in it is left out. */
export function ProfileParts({ p, canReport = false }: { p: Shown; canReport?: boolean }) {
  const { t, locale, date } = useT();
  return <>
    {p.about && <Part title={t('pfAbout')}><p className="break-words whitespace-pre-line">{p.about}</p></Part>}
    {p.skills.length > 0 && <Part title={t('pfServices')}><ul className="flex flex-wrap gap-2">{p.skills.map((s) => <li key={s} className="tag">{getCategory(s).label[locale]}</li>)}</ul>{p.licences.length > 0 && <p className="flex items-center gap-2 font-medium text-accent"><Icon name="idCard" size={20} />{t('licenceSeen', { list: p.licences.map((s) => getCategory(s).label[locale]).join(', ') })}</p>}</Part>}
    {p.talents.length > 0 && <Part title={t('pfTalents')} note={t('pfByWorker')}><ul className="flex flex-wrap gap-2">{p.talents.map((s) => <li key={s} className="tag break-words">{s}</li>)}</ul></Part>}
    {p.experience.length > 0 && <Part title={t('pfExperience')} note={t('pfByWorker')}><ul className="grid gap-4">{p.experience.map((e) => <li key={e.id} className="border-l-4 border-line pl-4"><p className="font-semibold break-words">{e.title}</p><p className="text-sm break-words text-quiet"><Span e={e} /></p>{e.description && <p className="mt-1 break-words whitespace-pre-line">{e.description}</p>}</li>)}</ul></Part>}
    {p.done.length > 0 && <Part title={t('pastWork')}><ul className="grid gap-3">{p.done.map((d) => <li key={d.category} className="flex items-center gap-3"><Icon name={d.category} size={24} className="text-accent" /><span className="grow font-medium">{getCategory(d.category).label[locale]}</span><span className="text-sm text-quiet">{t('jobsDone', { n: d.jobs })}</span></li>)}</ul></Part>}
    {p.endorsements.length > 0 && <Part title={t('pfEndorsements')}><ul className="grid gap-5">{p.endorsements.map((e) => <li key={e.id}><Endorsement e={e} />{canReport && <Report id={e.id} />}</li>)}</ul></Part>}
    <Part title={t('reviews')}>{p.reviews.length === 0 ? <p className="text-quiet">{t('noReviews')}</p> : <ul className="grid gap-4">{p.reviews.map((r) => <li key={r.id}><p className="font-semibold">{t('starsOf', { n: r.stars })} <span className="font-normal text-quiet">{date(r.createdAt)}</span></p>{r.comment && <p className="mt-1 break-words">{r.comment}</p>}</li>)}</ul>}</Part>
    {p.languages.length > 0 && <Part title={t('pfLanguages')}><p>{p.languages.map((x) => SPOKEN_NAMES[x]).join(', ')}</p></Part>}
    {p.certificates.length > 0 && <Part title={t('pfTraining')}><ul className="grid gap-3">{p.certificates.map((c) => <li key={c.id}><p className="font-semibold break-words">{c.name}</p><p className="text-sm break-words text-quiet">{c.school}, {c.year}</p><Proof ok={c.checked} text={t(c.checked ? 'pfChecked' : 'pfNotChecked')} /></li>)}</ul></Part>}
  </>;
}

const Proof = ({ ok, text }: { ok: boolean; text: string }) => <p className={`mt-1 inline-flex items-center gap-1 text-sm ${ok ? 'font-semibold text-accent' : 'text-quiet'}`}>{ok && <Icon name="check" size={16} />}{text}</p>;

export function Endorsement({ e }: { e: EndorsementView }) {
  const { t, locale } = useT();
  return <><p className="break-words">“{e.note}”</p><p className="mt-1 text-sm font-semibold break-words">{e.name}. {t(e.relation === 'boss' ? 'pfBoss' : 'pfClient')}</p><p className="text-sm break-words text-quiet">{e.skills.map((s) => skillName(s, locale)).join(', ')}</p><Proof ok={e.hired} text={t(e.hired ? 'pfHired' : 'pfNotChecked')} /></>;
}

export function Report({ id }: { id: string }) {
  const { t } = useT();
  const { busy, error, run } = useAction();
  const [details, setDetails] = useState('');
  const [sent, setSent] = useState(false);
  if (sent) return <div className="mt-2"><Notice tone="info">{t('pfReported')}</Notice></div>;
  return (
    <details><summary className="inline-flex min-h-11 cursor-pointer items-center text-sm text-quiet underline underline-offset-4">{t('pfReport')}</summary>
      <form method="post" className="grid gap-3" onSubmit={(e) => { e.preventDefault(); void run(async () => { await api('POST', `/endorsements/${id}/report`, { details }); setSent(true); }); }}>
        <label className="grid gap-2 font-medium">{t('pfReportWhy')}<textarea className="field" value={details} onChange={(e) => setDetails(e.target.value)} minLength={5} maxLength={500} required /></label>
        <ErrorNote code={error} /><button className="btn btn-line justify-self-start" disabled={busy}>{t('send')}</button></form></details>
  );
}

/** The phone's own share sheet, or a copy when there is none. */
export function Share({ text, label, main = false }: { text: string; label: string; main?: boolean }) {
  const { t } = useT();
  const [copied, setCopied] = useState(false);
  const share = async () => { try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); setCopied(true); } } catch { /* The person closed the sheet. */ } };
  return <><button type="button" className={`btn justify-self-start ${main ? 'btn-main' : 'btn-line'}`} onClick={() => void share()}><Icon name="share" />{label}</button><p role="status" className="text-sm text-quiet empty:hidden">{copied ? t('copied') : ''}</p></>;
}
