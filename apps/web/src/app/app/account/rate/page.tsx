'use client';
import type { AppRatingView } from '@pointme/shared';
import { AccountTitle } from '@/components/back';
import { RateForm } from '@/components/rate';
import { useApi, Waiting } from '@/components/ui';

export default function Rate() {
  const { data, error, reload } = useApi<AppRatingView>('/me/rating');
  return <div className="mx-auto grid max-w-xl gap-6"><AccountTitle title="rateTitle" />{data ? <RateForm now={data.mine} /> : <Waiting error={error} retry={reload} />}</div>;
}
