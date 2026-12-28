import { t } from '@pointme/shared';
import { pageLocale } from '@/lib/language';
import { pageMeta } from '@/lib/seo';

export async function generateMetadata() { const l = await pageLocale(); return pageMeta('/gold', t(l, 'gold'), t(l, 'goldIntro')); }
export default function Layout({ children }: { children: React.ReactNode }) { return children; }
