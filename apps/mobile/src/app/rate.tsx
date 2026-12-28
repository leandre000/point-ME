import { space, type AppRatingView } from '@pointme/shared';
import { RateForm } from '@/components/rate';
import { Form, T, Waiting } from '@/components/ui';
import { useApi } from '@/lib/hooks';
import { useSession } from '@/lib/session';

export default function Rate() {
  const { t } = useSession();
  const { data, error, reload } = useApi<AppRatingView>('/me/rating');
  return <Form contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: 60 }}><T v="title">{t('rateTitle')}</T>{data ? <RateForm now={data.mine} /> : <Waiting error={error} retry={reload} />}</Form>;
}
