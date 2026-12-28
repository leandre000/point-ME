'use client';
import { MAX_TALENTS, MONTHS, type ExperienceInput, type ExperienceView, type MyProfileView, type StrengthStep } from '@pointme/shared';
import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { AccountTitle } from '@/components/back';
import { Icon } from '@/components/icon';
import { Endorsement, Report, Share, Span } from '@/components/profile';
import { ErrorNote, useAction, useApi, Waiting } from '@/components/ui';
import { api } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useMe } from '@/lib/me';

const NEXT: Record<StrengthStep, string> = { photo: '/app/account/profile', languages: '/app/account/profile', id: '/app/verify', about: '#about', talents: '#about', experience: '#experience', endorsement: '#endorsements' };
type Update = (p: MyProfileView) => void;

export default function Details() {
  const { t } = useT();
  const { me } = useMe();
  const { data: p, setData, error, reload } = useApi<MyProfileView>(me.worker ? '/me/profile' : null);
  // The page is empty while it loads, so the browser cannot jump to the part by itself.
  const ready = Boolean(p);
  useEffect(() => { if (ready && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView(); }, [ready]);
  if (!me.worker) return <div className="mx-auto grid max-w-xl gap-6"><AccountTitle title="pfTitle" /><Link href="/app/work/profile" className="btn btn-main justify-self-start">{t('offerSkills')}</Link></div>;
  if (!p) return <Waiting error={error} retry={reload} />;
  return (
    <div className="mx-auto grid max-w-xl gap-5"><AccountTitle title="pfTitle" /><p className="text-quiet">{t('pfIntro')}</p>
      <section className="card grid gap-3"><h2 className="text-xl">{p.strength.next ? t('pfStrength', { n: p.strength.percent }) : t('pfComplete')}</h2>
        <div className="h-3 overflow-hidden rounded-full bg-background" aria-hidden="true"><div className="h-full rounded-full bg-action" style={{ width: `${p.strength.percent}%` }} /></div>
        <div className="flex flex-wrap gap-3">{p.strength.next && <Link href={NEXT[p.strength.next]} className="btn btn-main">{t(`pfNext_${p.strength.next}`)}</Link>}<Link href={`/app/people/${me.id}`} className="btn btn-line">{t('seeProfile')}</Link></div></section>
      <About key={`${p.about}${p.talents.join()}`} p={p} onDone={setData} />
      <Experience p={p} onDone={setData} /><Endorsements p={p} onDone={setData} /><Training p={p} onDone={setData} /><Public p={p} onDone={setData} />
    </div>
  );
}

function Block({ id, title, hint, children }: { id: string; title: string; hint?: string; children: ReactNode }) {
  return <section id={id} aria-label={title} className="card grid scroll-mt-4 gap-4"><div><h2 className="text-2xl">{title}</h2>{hint && <p className="mt-1 text-sm text-quiet">{hint}</p>}</div>{children}</section>;
}

function About({ p, onDone }: { p: MyProfileView; onDone: Update }) {
  const { t } = useT();
  const { busy, error, run } = useAction();
  const [about, setAbout] = useState(p.about);
  const [talents, setTalents] = useState(p.talents);
  const [word, setWord] = useState('');
  const full = talents.length >= MAX_TALENTS;
  const withWord = word.trim().length >= 2 && !full ? [...new Set([...talents, word.trim()])] : talents;
  return (
    <Block id="about" title={t('pfAbout')}><form method="post" className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void run(async () => onDone(await api<MyProfileView>('PUT', '/me/profile', { about, talents: withWord }))); }}>
      <label className="grid gap-2 font-medium">{t('pfAboutHint')}<textarea className="field min-h-32" value={about} onChange={(e) => setAbout(e.target.value)} maxLength={600} /></label>
      <fieldset className="grid gap-3"><legend className="mb-2 font-medium">{t('pfTalents')}</legend><p className="text-sm text-quiet">{t('pfTalentsHint', { n: MAX_TALENTS })}</p>
        {talents.length > 0 && <ul className="flex flex-wrap gap-2">{talents.map((s) => <li key={s}><button type="button" className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-edge bg-surface px-4 font-semibold" aria-label={`${t('remove')}: ${s}`} onClick={() => setTalents(talents.filter((x) => x !== s))}>{s}<Icon name="close" size={16} /></button></li>)}</ul>}
        <div className="flex gap-2"><input className="field min-w-0 grow" aria-label={t('pfTalentNew')} value={word} disabled={full} onChange={(e) => setWord(e.target.value)} maxLength={40} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setTalents(withWord); setWord(''); } }} /><button type="button" className="btn btn-line" disabled={full} onClick={() => { setTalents(withWord); setWord(''); }}>{t('add')}</button></div></fieldset>
      <ErrorNote code={error} /><button className="btn btn-main justify-self-start" disabled={busy}>{t('save')}</button></form></Block>
  );
}

const thisMonth = () => new Date(Date.now() + 2 * 3_600_000).toISOString().slice(0, 7);
const EMPTY: ExperienceInput = { title: '', employer: '', from: '', to: null, description: '' };
function Experience({ p, onDone }: { p: MyProfileView; onDone: Update }) {
  const { t } = useT();
  const { busy, error, run } = useAction();
  const [open, setOpen] = useState<string | null>(null);
  const [e, setE] = useState(EMPTY);
  const start = (row?: ExperienceView) => { setE(row ? { title: row.title, employer: row.employer, from: row.from, to: row.to, description: row.description } : EMPTY); setOpen(row?.id ?? 'new'); };
  const send = (method: 'POST' | 'PUT' | 'DELETE', id = '') => run(async () => { onDone(await api<MyProfileView>(method, `/me/experiences${id && `/${id}`}`, method === 'DELETE' ? undefined : e)); setOpen(null); });
  const form = (
    <form method="post" className="grid gap-4" onSubmit={(ev) => { ev.preventDefault(); void (open === 'new' ? send('POST') : send('PUT', open!)); }}>
      <label className="grid gap-2 font-medium">{t('pfJobTitle')}<input className="field" value={e.title} onChange={(ev) => setE({ ...e, title: ev.target.value })} minLength={2} maxLength={80} required /></label>
      <label className="grid gap-2 font-medium">{t('pfEmployer')}<input className="field" value={e.employer} onChange={(ev) => setE({ ...e, employer: ev.target.value })} maxLength={80} /></label>
      <div className="grid gap-4 sm:grid-cols-2"><Month label={t('pfFrom')} value={e.from} onChange={(from) => setE({ ...e, from })} />{e.to !== null && <Month label={t('pfTo')} value={e.to} onChange={(to) => setE({ ...e, to })} />}</div>
      <label className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5 accent-accent" checked={e.to === null} onChange={(ev) => setE({ ...e, to: ev.target.checked ? null : thisMonth() })} />{t('pfStill')}</label>
      <label className="grid gap-2 font-medium"><span>{t('pfWhat')} <span className="font-normal text-quiet">({t('optional')})</span></span><textarea className="field" value={e.description} onChange={(ev) => setE({ ...e, description: ev.target.value })} maxLength={400} /></label>
      <ErrorNote code={error} /><div className="flex flex-wrap gap-3"><button className="btn btn-main" disabled={busy}>{t('save')}</button><button type="button" className="btn btn-line" onClick={() => setOpen(null)}>{t('goBack')}</button></div></form>
  );
  return (
    <Block id="experience" title={t('pfExperience')} hint={t('pfByWorker')}>
      {p.experience.length > 0 && <ul className="grid gap-4">{p.experience.map((x) => <li key={x.id}>{open === x.id ? form : <><p className="font-semibold break-words">{x.title}</p><p className="text-sm break-words text-quiet"><Span e={x} /></p><div className="flex gap-4"><Small label={`${t('pfEdit')}: ${x.title}`} text={t('pfEdit')} onClick={() => start(x)} /><Small label={`${t('remove')}: ${x.title}`} text={t('remove')} disabled={busy} onClick={() => void send('DELETE', x.id)} /></div></>}</li>)}</ul>}
      {open === 'new' ? form : <>{!open && <ErrorNote code={error} />}<button className="btn btn-line justify-self-start" onClick={() => start()}><Icon name="plus" />{t('pfExperienceAdd')}</button></>}
    </Block>
  );
}
const Small = ({ label, text, onClick, disabled }: { label: string; text: string; onClick: () => void; disabled?: boolean }) => <button type="button" aria-label={label} disabled={disabled} className="min-h-11 cursor-pointer text-sm font-semibold underline underline-offset-4" onClick={onClick}>{text}</button>;

/** Two lists, because not every browser has a month field. */
function Month({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const { locale } = useT();
  const [y, m] = [value.slice(0, 4), value.slice(5, 7)];
  const now = Number(thisMonth().slice(0, 4));
  const [year, setYear] = useState(y);
  const [month, setMonth] = useState(m);
  const pick = (ny: string, nm: string) => { setYear(ny); setMonth(nm); onChange(ny && nm ? `${ny}-${nm}` : ''); };
  return (
    <fieldset><legend className="mb-2 font-medium">{label}</legend><div className="grid grid-cols-2 gap-2">
      <select className="field" aria-label={`${label}: 1-12`} required value={month} onChange={(e) => pick(year, e.target.value)}><option value="" />{MONTHS[locale].map((name, i) => <option key={name} value={String(i + 1).padStart(2, '0')}>{name}</option>)}</select>
      <Year label={label} value={year} now={now} onChange={(v) => pick(v, month)} /></div></fieldset>
  );
}
const Year = ({ label, value, now, onChange }: { label: string; value: string; now: number; onChange: (v: string) => void }) => {
  const { t } = useT();
  return <select className="field" aria-label={`${label}: ${t('pfYear')}`} required value={value} onChange={(e) => onChange(e.target.value)}><option value="" />{Array.from({ length: 60 }, (_, i) => String(now - i)).map((x) => <option key={x}>{x}</option>)}</select>;
};

function Endorsements({ p, onDone }: { p: MyProfileView; onDone: Update }) {
  const { t } = useT();
  const { busy, error, run } = useAction();
  const act = (path: string) => run(async () => onDone(await api<MyProfileView>('POST', path)));
  return (
    <Block id="endorsements" title={t('pfEndorsements')} hint={t('pfAskHint')}>
      {p.endorsements.length > 0 && <ul className="grid gap-5">{p.endorsements.map((e) => <li key={e.id} className="grid gap-2 border-l-4 border-line pl-4"><p className={`text-sm font-semibold ${e.status === 'waiting' ? 'text-accent' : 'text-quiet'}`}>{t(e.status === 'waiting' ? 'pfWaiting' : e.status === 'shown' ? 'pfShown' : 'pfHidden')}</p><div><Endorsement e={e} /></div>
        <div className="flex flex-wrap gap-2">{e.status !== 'shown' && <button className="btn btn-main" disabled={busy} onClick={() => void act(`/me/endorsements/${e.id}/show`)}>{t('pfShow')}</button>}{e.status !== 'hidden' && <button className="btn btn-line" disabled={busy} onClick={() => void act(`/me/endorsements/${e.id}/hide`)}>{t('pfHide')}</button>}</div><Report id={e.id} /></li>)}</ul>}
      <ErrorNote code={error} />
      {p.endorseToken ? <><Share main={!p.endorsements.length} label={t('pfLinkSend')} text={t('pfLinkText', { url: `${location.origin}/app/endorse/${p.endorseToken}` })} /><button className="min-h-11 cursor-pointer justify-self-start text-left text-sm font-semibold underline underline-offset-4" disabled={busy} onClick={() => void act('/me/endorse-link')}>{t('pfLinkNew')}</button></>
        : <button className="btn btn-main justify-self-start" disabled={busy} onClick={() => void act('/me/endorse-link')}>{t('pfLinkMake')}</button>}
    </Block>
  );
}

function Training({ p, onDone }: { p: MyProfileView; onDone: Update }) {
  const { t } = useT();
  const { busy, error, run } = useAction();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [school, setSchool] = useState('');
  const [year, setYear] = useState('');
  const add = () => run(async () => { onDone(await api<MyProfileView>('POST', '/me/certificates', { name, school, year: Number(year) })); setOpen(false); setName(''); setSchool(''); setYear(''); });
  return (
    <Block id="training" title={t('pfTraining')} hint={t('pfTrainingHint')}>
      {p.certificates.length > 0 && <ul className="grid gap-4">{p.certificates.map((c) => <li key={c.id}><p className="font-semibold break-words">{c.name}</p><p className="text-sm break-words text-quiet">{c.school}, {c.year}. {t(c.checked ? 'pfChecked' : 'pfNotChecked')}</p><Small label={`${t('remove')}: ${c.name}`} text={t('remove')} disabled={busy} onClick={() => void run(async () => onDone(await api<MyProfileView>('DELETE', `/me/certificates/${c.id}`)))} /></li>)}</ul>}
      {open ? <form method="post" className="grid gap-4" onSubmit={(e) => { e.preventDefault(); void add(); }}>
        <label className="grid gap-2 font-medium">{t('pfTrainingName')}<input className="field" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={100} required /></label>
        <label className="grid gap-2 font-medium">{t('pfSchool')}<input className="field" value={school} onChange={(e) => setSchool(e.target.value)} minLength={2} maxLength={100} required /></label>
        <div className="grid gap-2 font-medium"><span aria-hidden="true">{t('pfYear')}</span><Year label={t('pfTraining')} value={year} now={new Date().getFullYear()} onChange={setYear} /></div>
        <ErrorNote code={error} /><div className="flex flex-wrap gap-3"><button className="btn btn-main" disabled={busy}>{t('save')}</button><button type="button" className="btn btn-line" onClick={() => setOpen(false)}>{t('goBack')}</button></div></form>
        : <><ErrorNote code={error} /><button className="btn btn-line justify-self-start" onClick={() => setOpen(true)}><Icon name="plus" />{t('pfTrainingAdd')}</button></>}
    </Block>
  );
}

function Public({ p, onDone }: { p: MyProfileView; onDone: Update }) {
  const { t } = useT();
  const { busy, error, run } = useAction();
  const turn = (on: boolean) => void run(async () => onDone(await api<MyProfileView>('PUT', '/me/public', { on })));
  return (
    <Block id="public" title={t('pfPublic')} hint={t('pfPublicHint')}><ErrorNote code={error} />
      {p.publicSlug ? <><Share label={t('pfPublicSend')} text={t('pfPublicText', { url: `${location.origin}/p/${p.publicSlug}` })} /><div className="flex flex-wrap gap-3"><Link href={`/p/${p.publicSlug}`} className="btn btn-line">{t('pfPublicOpen')}</Link><button className="btn btn-line text-urgent" disabled={busy} onClick={() => turn(false)}>{t('pfPublicOff')}</button></div></>
        : <button className="btn btn-line justify-self-start" disabled={busy} onClick={() => turn(true)}>{t('pfPublicOn')}</button>}
    </Block>
  );
}
