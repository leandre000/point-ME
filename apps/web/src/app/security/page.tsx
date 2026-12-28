import { SUPPORT_EMAIL, t, type Locale } from '@pointme/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { SitePage } from '@/components/site/frame';
import { pageLocale } from '@/lib/language';

/** Drafts: see B6. */
const copy: Record<Locale, { title: string; intro: string; how: [string, string[]]; please: [string, string[]]; we: [string, string[]]; account: string }> = {
  en: {
    title: 'Report a security problem', intro: 'Did you find a way to see or change something that is not yours? Tell us privately, so we can close it before anyone uses it.',
    how: ['What to write', ['The page or address where it happens.', 'What you did, step by step.', 'What you could see or change.']],
    please: ['Please', ['Use only your own accounts.', 'Stop as soon as you see somebody else’s data, and do not keep it.', 'Do not slow PointMe down, and do not trick people.', 'Give us time to fix it before you tell others.']],
    we: ['What we do', ['We try to answer within 2 working days.', 'We tell you when it is fixed.', 'We do not take legal steps against people who follow this page.', 'We cannot pay rewards.']],
    account: 'Did someone get into your account? Sign out your other devices in Settings, then contact support.',
  },
  rw: {
    title: 'Menyesha ikibazo cy’umutekano', intro: 'Wabonye uburyo bwo kureba cyangwa guhindura ibitari ibyawe? Tubwire mu ibanga, tubikosore hataragira ubikoresha.',
    how: ['Ibyo wandika', ['Urupapuro cyangwa aderesi bibera ho.', 'Ibyo wakoze, intambwe ku yindi.', 'Ibyo washoboye kureba cyangwa guhindura.']],
    please: ['Turagusaba', ['Koresha konti zawe gusa.', 'Hagarara ukibona amakuru y’undi muntu, kandi ntuyabike.', 'Ntutume PointMe igenda buhoro, kandi ntubeshye abantu.', 'Duhe igihe cyo kubikosora mbere yo kubibwira abandi.']],
    we: ['Ibyo dukora', ['Tugerageza gusubiza mu minsi 2 y’akazi.', 'Tukubwira iyo byakosowe.', 'Ntidukurikirana mu mategeko abakurikiza ibyanditse hano.', 'Ntidushobora gutanga ibihembo.']],
    account: 'Hari uwinjiye muri konti yawe? Sohora ibindi bikoresho byawe mu Igenamiterere, hanyuma wandikire ubufasha.',
  },
  fr: {
    title: 'Signaler un problème de sécurité', intro: 'Vous avez trouvé un moyen de voir ou de modifier ce qui n’est pas à vous ? Dites-le-nous en privé, pour que nous le corrigions avant que quelqu’un s’en serve.',
    how: ['Ce qu’il faut écrire', ['La page ou l’adresse concernée.', 'Ce que vous avez fait, étape par étape.', 'Ce que vous avez pu voir ou modifier.']],
    please: ['S’il vous plaît', ['N’utilisez que vos propres comptes.', 'Arrêtez dès que vous voyez les données d’une autre personne, et ne les gardez pas.', 'Ne ralentissez pas PointMe et ne trompez personne.', 'Laissez-nous le temps de corriger avant d’en parler.']],
    we: ['Ce que nous faisons', ['Nous essayons de répondre sous 2 jours ouvrables.', 'Nous vous prévenons quand c’est corrigé.', 'Nous n’engageons pas de poursuites contre ceux qui suivent cette page.', 'Nous ne pouvons pas offrir de récompense.']],
    account: 'Quelqu’un est entré dans votre compte ? Déconnectez vos autres appareils dans Paramètres, puis contactez l’assistance.',
  },
};
export async function generateMetadata(): Promise<Metadata> { return { title: copy[await pageLocale()].title }; }
export default async function Security() {
  const l = await pageLocale();
  const c = copy[l];
  return (
    <SitePage l={l} title={c.title}>
      <p className="mt-6 max-w-xl text-lg text-quiet">{c.intro}</p>
      <a className="btn btn-main mt-8" href={`mailto:${SUPPORT_EMAIL}?subject=Security`}>{SUPPORT_EMAIL}</a>
      <div className="mt-14 grid max-w-5xl gap-10 md:grid-cols-3">{[c.how, c.please, c.we].map(([h, list]) => <section key={h}><h2 className="text-2xl">{h}</h2><ul className="mt-3 grid list-disc gap-2 pl-5 marker:text-accent">{list.map((x) => <li key={x}>{x}</li>)}</ul></section>)}</div>
      <p className="mt-14 max-w-xl text-quiet">{c.account} <Link href="/contact" className="inline-block py-2 text-accent underline underline-offset-4">{t(l, 'contactSupport')}</Link></p>
    </SitePage>
  );
}
