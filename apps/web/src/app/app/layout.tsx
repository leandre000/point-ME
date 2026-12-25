'use client';
import type { MeView } from '@pointme/shared';
import Link from 'next/link';
import { useState } from 'react';
import { Logo, Notice, useAction, useApi } from '@/components/ui';
import { api } from '@/lib/api';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { data: me, setData } = useApi<MeView>('/me');
  const { busy, error, run } = useAction();
  const [name, setName] = useState('');
  return (
    <div className="min-h-dvh bg-mist">
      <header className="border-b border-line bg-white"><div className="mx-auto flex max-w-4xl items-center justify-between px-5 py-3"><Link href="/app" aria-label="Home"><Logo /></Link><nav className="flex items-center gap-4 text-sm font-medium"><Link href="/plan">Plan</Link>{me?.isAdmin && <Link href="/admin">Admin</Link>}<button className="cursor-pointer py-2" onClick={() => void run(async () => { await api('POST', '/auth/logout'); location.assign('/'); })}>Sign out</button></nav></div></header>
      <main className="mx-auto max-w-4xl px-5 py-8">
        {me && !me.name ? <form className="card mx-auto grid max-w-sm gap-4" onSubmit={(e) => { e.preventDefault(); void run(async () => setData(await api<MeView>('PATCH', '/me', { name }))); }}><h1 className="text-3xl">What should people call you?</h1><label className="grid gap-2 font-medium">Your name<input className="field" value={name} onChange={(e) => setName(e.target.value)} minLength={2} maxLength={60} autoComplete="name" required /></label>{error && <Notice>{error.message}</Notice>}<button className="btn btn-dark" disabled={busy}>Continue</button></form> : me && children}
      </main>
    </div>
  );
}
