import { CATEGORIES, PLANS, formatRwf } from '@pointme/shared';
import Link from 'next/link';
import { Logo } from '@/components/ui';

const steps = [
  ['Say what is wrong', 'Write it the way you would text a friend. PointMe picks the trade and suggests a starting price.'],
  ['Compare real offers', 'Nearby workers send their price and arrival time. You see their reviews and whether their ID was checked.'],
  ['Pay them directly', 'Agree, get it done, pay by cash or Mobile Money. We take nothing from the job.'],
] as const;

export default function Home() {
  return (
    <>
      <div className="bg-pine text-white">
        <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5"><Logo light /><nav className="flex items-center gap-2"><Link href="/plan" className="hidden px-3 py-3 font-medium sm:block">For workers</Link><Link href="/login" className="btn border border-white/30 hover:bg-white/10">Sign in</Link></nav></header>
        <section className="mx-auto grid max-w-6xl items-end gap-12 px-5 pt-14 pb-20 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <h1 className="text-5xl leading-[1.02] sm:text-7xl">Good hands, close by.</h1>
            <p className="mt-6 max-w-lg text-lg text-white/80">Tell us what needs fixing. Skilled people in your Kigali neighbourhood answer with a price. You choose.</p>
            <div className="mt-8 flex flex-wrap gap-3"><Link href="/app/new" className="btn btn-main">Get help now</Link><Link href="/plan" className="btn border border-white/30 hover:bg-white/10">Offer your skills</Link></div>
          </div>
          <figure className="rounded-3xl bg-white p-5 text-ink" aria-label="Example of a job with two offers">
            <p className="font-display text-xl font-bold">Kitchen pipe is leaking</p><p className="mt-1 text-sm text-slate">Kimironko, today</p>
            {[['Plumber, 0.6 km away', 'RWF 8,000', 'Here in 20 min'], ['Plumber, 1.4 km away', 'RWF 7,500', 'Here in 45 min']].map(([who, price, eta]) => <div key={who} className="mt-3 flex items-center justify-between rounded-2xl bg-mist p-4"><div><p className="font-semibold">{who}</p><p className="text-sm text-slate">{eta}</p></div><p className="font-display text-lg font-bold">{price}</p></div>)}
            <figcaption className="mt-3 text-xs text-slate">Example job. Prices are illustrative.</figcaption>
          </figure>
        </section>
      </div>
      <main>
        <section className="mx-auto max-w-6xl px-5 py-20"><h2 className="max-w-xl text-4xl">Three steps, no phone tag</h2><ol className="mt-10 grid gap-8 md:grid-cols-3">{steps.map(([title, text], i) => <li key={title}><span className="grid size-10 place-items-center rounded-full bg-hivis font-display font-bold text-pine-deep">{i + 1}</span><h3 className="mt-4 text-xl">{title}</h3><p className="mt-2 text-slate">{text}</p></li>)}</ol></section>
        <section className="bg-mist py-20"><div className="mx-auto max-w-6xl px-5"><h2 className="text-4xl">What people ask for</h2><ul className="mt-8 flex flex-wrap gap-3">{CATEGORIES.filter((c) => c.id !== 'other').map((c) => <li key={c.id} className="rounded-full bg-white px-5 py-3 font-medium">{c.label.en} <span className="text-slate">{c.label.rw}</span></li>)}</ul></div></section>
        <section className="mx-auto grid max-w-6xl gap-10 px-5 py-20 md:grid-cols-2"><div><h2 className="text-4xl">Workers keep 100%</h2><p className="mt-4 max-w-md text-slate">Your first two finished jobs are free. After that, a flat plan lets you send as many offers as you like. No cut of your work, ever.</p><Link href="/plan" className="btn btn-dark mt-6">See plans</Link></div><dl className="grid grid-cols-2 gap-4">{Object.values(PLANS).map((p) => <div key={p.id} className="card"><dt className="text-slate">{p.name}</dt><dd className="mt-2 font-display text-3xl font-bold">{formatRwf(p.priceRwf)}</dd></div>)}</dl></section>
      </main>
      <footer className="bg-pine-deep text-white/80"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-10"><Logo light /><nav className="flex gap-6"><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></nav></div></footer>
    </>
  );
}
