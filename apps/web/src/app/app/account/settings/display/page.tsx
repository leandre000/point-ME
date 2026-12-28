'use client';
import { AccountTitle } from '@/components/back';
import { ThemeList } from '@/components/theme-list';

export default function Display() { return <div className="mx-auto grid max-w-xl gap-6"><AccountTitle title="display" up={['/app/account/settings', 'settings']} /><ThemeList /></div>; }
