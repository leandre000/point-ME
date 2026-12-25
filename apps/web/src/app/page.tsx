import { CATEGORIES, formatRwf, PLANS, t, type Locale } from '@pointme/shared';
import Link from 'next/link';
import { Logo, SandboxBar } from '@/components/ui';
import { LanguagePicker } from '@/lib/i18n';
import { pageLocale } from '@/lib/language';

/** Text used only on this page. Kinyarwanda and French are first drafts (docs/BLOCKERS.md, B6). */
const copy: Record<Locale, { lead: string; steps: Array<[string, string]>; stepsTitle: string; ask: string; keep: string; keepText: string; plans: string; workers: string; example: string; job: string; near: [string, string] }> = {
  en: {
    lead: 'Tell us what needs fixing. Skilled people in your Kigali neighbourhood answer with a price. You choose.',
    stepsTitle: 'Three steps, no phone tag',
    steps: [['Say what is wrong', 'Write it the way you would text a friend. PointMe picks the trade and suggests a starting price.'], ['Compare real offers', 'Nearby workers send their price and arrival time. You see their reviews and whether their ID was checked.'], ['Pay them directly', 'Agree, get it done, pay by cash or Mobile Money. We take nothing from the job.']],
    ask: 'What people ask for', keep: 'Workers keep 100%', keepText: 'Your first two finished jobs are free. After that, a flat plan lets you send as many offers as you like. No cut of your work, ever.',
    plans: 'See plans', workers: 'For workers', example: 'Example job. Prices are illustrative.', job: 'Kitchen pipe is leaking', near: ['Plumber, 0.6 km away', 'Plumber, 1.4 km away'],
  },
  rw: {
    lead: 'Tubwire igikeneye gukorwa. Abahanga bo mu gace utuyemo i Kigali bagusubize n’igiciro. Ni wowe uhitamo.',
    stepsTitle: 'Intambwe eshatu gusa',
    steps: [['Vuga ikibazo', 'Cyandike nk’uko wakibwira inshuti. PointMe ihitamo umwuga ikanagusaba igiciro fatizo.'], ['Gereranya ibiciro', 'Abakozi bari hafi bohereza igiciro n’igihe bazagerera aho. Ubona ibitekerezo n’uko indangamuntu yabo yarebwe.'], ['Ishyura umukozi ako kanya', 'Mwumvikane, akazi gakorwe, wishyure mu ntoki cyangwa kuri Mobile Money. Nta cyo dukuraho.']],
    ask: 'Ibyo abantu basaba', keep: 'Umukozi atwara 100%', keepText: 'Imirimo ibiri ya mbere urangije ni ubuntu. Nyuma yaho, ifatabuguzi rikwemerera kohereza ibiciro byose ushaka. Nta mugabane dufata.',
    plans: 'Reba amafatabuguzi', workers: 'Abakozi', example: 'Urugero. Ibiciro ni ibyo gusobanura gusa.', job: 'Itiyo yo mu gikoni iravuza', near: ['Umupolombiye, kuri km 0.6', 'Umupolombiye, kuri km 1.4'],
  },
  fr: {
    lead: 'Dites-nous ce qu’il faut réparer. Des artisans de votre quartier à Kigali répondent avec un prix. Vous choisissez.',
    stepsTitle: 'Trois étapes, sans appels sans fin',
    steps: [['Dites ce qui ne va pas', 'Écrivez comme à un ami. PointMe trouve le métier et propose un prix de départ.'], ['Comparez de vraies offres', 'Les artisans proches envoient leur prix et leur heure d’arrivée. Vous voyez leurs avis et si leur identité a été vérifiée.'], ['Payez-les directement', 'Mettez-vous d’accord, faites faire le travail, payez en espèces ou par Mobile Money. Nous ne prenons rien.']],
    ask: 'Ce que les gens demandent', keep: 'L’artisan garde 100 %', keepText: 'Vos deux premiers travaux terminés sont gratuits. Ensuite, un forfait fixe permet d’envoyer autant d’offres que vous voulez. Jamais de commission.',
    plans: 'Voir les forfaits', workers: 'Pour les artisans', example: 'Exemple. Les prix sont donnés à titre d’illustration.', job: 'Le tuyau de la cuisine fuit', near: ['Plombier, à 0,6 km', 'Plombier, à 1,4 km'],
  },
};

export default async function Home() {
  const l = await pageLocale();
  const c = copy[l];
  return (
    <>
      <SandboxBar />
      <div className="bg-pine text-white">
        <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-2 gap-y-3 px-4 py-5 sm:px-5"><Logo light /><nav className="flex items-center gap-2"><Link href="/plan" className="hidden px-3 py-3 font-medium sm:block">{c.workers}</Link><LanguagePicker light refresh /><Link href="/login" className="btn border border-white/40 px-3 hover:bg-white/10 sm:px-6">{t(l, 'signIn')}</Link></nav></header>
        <section className="mx-auto grid max-w-6xl items-end gap-12 px-5 pt-14 pb-20 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <h1 className="text-5xl leading-[1.02] sm:text-7xl">{t(l, 'tagline')}</h1>
            <p className="mt-6 max-w-lg text-lg text-white/85">{c.lead}</p>
            <div className="mt-8 flex flex-wrap gap-3"><Link href="/app/new" className="btn btn-main">{t(l, 'getHelpNow')}</Link><Link href="/app/work" className="btn border border-white/40 hover:bg-white/10">{t(l, 'offerSkills')}</Link></div>
          </div>
          <figure className="rounded-3xl bg-white p-5 text-ink">
            <p className="font-display text-xl font-bold">{c.job}</p><p className="mt-1 text-sm text-slate">Kimironko, {t(l, 'today')}</p>
            {([[c.near[0], 8000, 20], [c.near[1], 7500, 45]] as const).map(([who, price, eta]) => <div key={who} className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-mist p-4"><div><p className="font-semibold">{who}</p><p className="text-sm text-slate">{t(l, 'hereIn', { eta: t(l, 'minutes', { n: eta }) })}</p></div><p className="shrink-0 font-display text-lg font-bold">{formatRwf(price)}</p></div>)}
            <figcaption className="mt-3 text-xs text-slate">{c.example}</figcaption>
          </figure>
        </section>
      </div>
      <main>
        <section className="mx-auto max-w-6xl px-5 py-20"><h2 className="max-w-xl text-4xl">{c.stepsTitle}</h2><ol className="mt-10 grid gap-8 md:grid-cols-3">{c.steps.map(([title, text], i) => <li key={title}><span className="grid size-10 place-items-center rounded-full bg-pine font-display font-bold text-hivis" aria-hidden="true">{i + 1}</span><h3 className="mt-4 text-xl">{title}</h3><p className="mt-2 text-slate">{text}</p></li>)}</ol></section>
        <section className="bg-mist py-20"><div className="mx-auto max-w-6xl px-5"><h2 className="text-4xl">{c.ask}</h2><ul className="mt-6 flex max-w-3xl flex-wrap gap-x-4 gap-y-2">{CATEGORIES.filter((x) => x.id !== 'other').map((x) => <li key={x.id} className="text-xl font-semibold after:text-moss after:content-['.']">{x.label[l]}</li>)}</ul></div></section>
        <section className="mx-auto grid max-w-6xl gap-10 px-5 py-20 md:grid-cols-2"><div><h2 className="text-4xl">{c.keep}</h2><p className="mt-4 max-w-md text-slate">{c.keepText}</p><Link href="/plan" className="btn btn-dark mt-6">{c.plans}</Link></div><dl className="grid content-start gap-4 sm:grid-cols-2">{Object.values(PLANS).map((p) => <div key={p.id} className="card"><dt className="text-slate">{t(l, p.id)}</dt><dd className="mt-2 font-display text-3xl font-bold whitespace-nowrap">{formatRwf(p.priceRwf)}</dd></div>)}</dl></section>
      </main>
      <footer className="bg-pine-deep text-white/85"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-10"><Logo light /><nav className="flex gap-6"><Link className="py-3" href="/privacy">{t(l, 'privacy')}</Link><Link className="py-3" href="/terms">{t(l, 'terms')}</Link></nav></div></footer>
    </>
  );
}
