'use client';
import { SPOKEN_LANGUAGES, SPOKEN_NAMES, type MeView, type SpokenLanguage } from '@pointme/shared';
import { useRef, useState } from 'react';
import { AccountTitle } from '@/components/back';
import { ErrorNote, Face, Notice, useAction } from '@/components/ui';
import { api, RequestError } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useMe } from '@/lib/me';
import { shrinkPhoto } from '@/lib/photo';

export default function Profile() {
  const { t } = useT();
  const { me, setMe } = useMe();
  const { busy, error, run } = useAction();
  const [name, setName] = useState(me.name);
  const [area, setArea] = useState(me.area ?? '');
  const [email, setEmail] = useState(me.email ?? '');
  const [number, setNumber] = useState(me.contactPhone ?? '');
  const [languages, setLanguages] = useState<SpokenLanguage[]>(me.languages ?? []);
  const [saved, setSaved] = useState(false);
  const save = () => { setSaved(false); void run(async () => { setMe(await api<MeView>('PATCH', '/me', { name, area, languages, ...(email ? { email } : {}), ...(number ? { contactPhone: number } : {}) })); setSaved(true); }); };
  return (
    <div className="mx-auto grid max-w-xl gap-6"><AccountTitle title="editProfile" />
      <Photo />
      <form method="post" className="card grid gap-5" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <label className="grid gap-2 font-medium">{t('yourName')}<input className="field" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={60} autoComplete="name" required /></label>
        <label className="grid gap-2 font-medium"><span>{t('area')} <span className="font-normal text-quiet">({t('optional')})</span></span><input className="field" value={area} onChange={(e) => setArea(e.target.value)} maxLength={60} autoComplete="address-level3" /></label>
        <fieldset><legend className="mb-2 font-medium">{t('spoken')} <span className="font-normal text-quiet">({t('optional')})</span></legend><div className="flex flex-wrap gap-2">{SPOKEN_LANGUAGES.map((l) => { const on = languages.includes(l); return <button key={l} type="button" lang={l} aria-pressed={on} onClick={() => setLanguages(on ? languages.filter((x) => x !== l) : [...languages, l])} className={`min-h-11 cursor-pointer rounded-full border px-4 font-semibold ${on ? 'border-action bg-action text-on-action' : 'border-edge bg-surface'}`}>{SPOKEN_NAMES[l]}</button>; })}</div></fieldset>
        <label className="grid gap-2 font-medium">{t('contactNumber')}<input className="field" type="tel" value={number} onChange={(e) => setNumber(e.target.value)} autoComplete="tel" placeholder="078 000 0000" required={Boolean(me.contactPhone)} aria-describedby="contact-hint" /><span id="contact-hint" className="text-sm font-normal text-quiet">{t('askContactHint')}</span></label>
        <label className="grid gap-2 font-medium"><span>{t('email')} <span className="font-normal text-quiet">({t('optional')})</span></span><input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
        <ErrorNote code={error} />{saved && <Notice tone="info">{t('saved')}</Notice>}<button className="btn btn-main" disabled={busy}>{t('save')}</button>
      </form>
    </div>
  );
}

function Photo() {
  const { t } = useT();
  const { me, setMe } = useMe();
  const { busy, error, run } = useAction();
  const input = useRef<HTMLInputElement>(null);
  const choose = (file: File | undefined) => { if (file) void run(async () => {
    const small = await shrinkPhoto(file);
    if (!small) throw new RequestError('PHOTO_INVALID', 0);
    setMe({ ...me, ...await api<{ photo: string }>('PUT', '/me/photo', small) });
  }); };
  return (
    <section className="card grid gap-4"><h2 className="sr-only">{t('yourPhoto')}</h2>
      <div className="flex flex-wrap items-center gap-4"><Face id={me.id} name={me.name} photo={me.photo} big />
        <div className="grid gap-2"><input ref={input} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-label={t('choosePhoto')} onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ''; }} />
          <button className="btn btn-line" disabled={busy} onClick={() => input.current?.click()}>{t(busy ? 'loading' : 'choosePhoto')}</button>
          {me.photo && <button className="min-h-11 text-sm font-medium text-urgent" disabled={busy} onClick={() => void run(async () => { await api('DELETE', '/me/photo'); setMe({ ...me, photo: null }); })}>{t('removePhoto')}</button>}</div></div>
      <p className="text-sm text-quiet">{t('photoSeen')}</p><ErrorNote code={error} /></section>
  );
}
