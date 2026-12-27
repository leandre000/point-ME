import { SUPPORT_EMAIL, t, type Locale } from '@pointme/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { SitePage } from '@/components/site/frame';
import { site } from '@/components/site/text';
import { pageLocale } from '@/lib/language';

/** Google Play and the App Store ask for a public page that explains how to delete an account. Drafts: see B6. */
const copy: Record<Locale, { steps: string[]; gone: [string, string]; kept: [string, string]; other: string; open: string }> = {
  en: { steps: ['Sign in to PointMe, in the app or in the browser.', 'Open Your account, then Privacy and data.', 'Press Delete account and confirm.'], gone: ['Removed at once', 'Your name, phone number, email, messages, photos, voice notes, places, worker profile and saved workers.'], kept: ['Kept without your name', 'Job, payment and safety records that the law or a dispute may need.'], other: 'Cannot sign in any more? Write to us from the email on your account:', open: 'Open your account' },
  rw: { steps: ['Injira muri PointMe, muri porogaramu cyangwa ku rubuga.', 'Fungura Konti yawe, hanyuma ufungure Ubuzima bwite n’amakuru.', 'Kanda Siba konti wemeze.'], gone: ['Bihita bisibwa', 'Izina, telefone, imeyili, ubutumwa, amafoto, amajwi, ahantu, umwirondoro w’umukozi n’abakozi wabitse.'], kept: ['Biguma nta zina ryawe', 'Inyandiko z’akazi, kwishyura n’umutekano amategeko cyangwa impaka byasaba.'], other: 'Ntushobora kwinjira? Twandikire ukoresheje imeyili iri kuri konti yawe:', open: 'Fungura konti yawe' },
  fr: { steps: ['Connectez-vous à PointMe, dans l’app ou le navigateur.', 'Ouvrez Votre compte, puis Confidentialité et données.', 'Touchez Supprimer le compte et confirmez.'], gone: ['Effacé aussitôt', 'Nom, téléphone, e-mail, messages, photos, notes vocales, lieux, profil d’artisan et artisans gardés.'], kept: ['Gardé sans votre nom', 'Les données de travaux, de paiement et de sécurité exigées par la loi ou un litige.'], other: 'Vous ne pouvez plus vous connecter ? Écrivez-nous depuis l’e-mail de votre compte :', open: 'Ouvrir votre compte' },
};
export async function generateMetadata(): Promise<Metadata> { return { title: t(await pageLocale(), 'deleteAccount') }; }
export default async function DeleteAccount() {
  const l = await pageLocale();
  const c = copy[l];
  return (
    <SitePage l={l} title={site[l].deletion}>
      <ol className="mt-10 grid list-decimal gap-3 pl-6 text-lg marker:font-display marker:font-bold">{c.steps.map((x) => <li key={x} className="pl-2">{x}</li>)}</ol>
      <Link href="/app/account" className="btn btn-main mt-8">{c.open}</Link>
      <div className="mt-16 grid max-w-3xl gap-10 md:grid-cols-2">{[c.gone, c.kept].map(([h, p]) => <section key={h}><h2 className="text-2xl">{h}</h2><p className="mt-2 text-quiet">{p}</p></section>)}</div>
      <p className="mt-14 max-w-xl text-quiet">{c.other} <a className="inline-block py-2 text-accent underline underline-offset-4" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></p>
    </SitePage>
  );
}
