import { t } from '@pointme/shared';
import { pageLocale } from '@/lib/language';
import { pageMeta } from '@/lib/seo';

export async function generateMetadata() { const l = await pageLocale(); return pageMeta('/plan', t(l, 'planTitle'), t(l, 'planIntro')); }
export default function Layout({ children }: { children: React.ReactNode }) { return children; }
