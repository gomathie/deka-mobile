import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { Header } from '@/components/header';
import { List, ListRow } from '@/components/list';
import { Notice } from '@/components/notice';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { Stepper } from '@/components/stepper';
import { errorText } from '@/lib/errors';
import { formatQuantity } from '@/lib/format';
import { useApp, useServerQuery } from '@/state/app';

// A stock count may wait on the phone (protected decision "Offline writes"):
// it goes into the outbox with its Idempotency-Key and is replayed in order.
// Online, the outbox sends it at once; the screen does not wait for that.
export default function CountStock() {
  const { t, i18n } = useTranslation();
  const { api, queue, online, newKey } = useApp();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ id: string; product?: string; uom?: string }>();
  const id = Number(params.id);
  const productId = Number(params.product);
  const quantities = useServerQuery(['quantities', productId], () => api.quantities(productId), { enabled: productId > 0 });
  const row = quantities.data?.data.data.find(q => q.id === id);
  const lang = i18n.language;
  const [value, setValue] = useState<string>();
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const key = useRef(newKey());

  if (quantities.isPending) return <Screen header={<Header back={t('stock.title')} />}><LoadingView /></Screen>;
  if (quantities.error || !row) {
    return (
      <Screen header={<Header back={t('stock.title')} />}>
        {quantities.error ? <ErrorView error={quantities.error} onRetry={() => quantities.refetch()} /> : <EmptyState icon="cube-outline" title={t('common.notFound')} />}
      </Screen>
    );
  }

  const product = row.product?.name ?? '';
  const uom = params.uom ?? '';
  // Starts at what DEKA has, so a matching shelf is one tap; the person changes it to what they see.
  const shown = value ?? String(row.quantity);

  async function save() {
    const counted = Number(shown.replace(',', '.'));
    if (shown.trim() === '' || !Number.isFinite(counted) || counted < 0) {
      setMissing(true);
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      await queue.add('stock_count', {
        method: 'PATCH',
        path: api.countPath(id),
        body: { counted_quantity: counted },
        // The lot too: two lots of one product would look the same in "Waiting to send".
        label: t('count.label', { product: [product, row?.lot?.name].filter(Boolean).join(' · '), quantity: formatQuantity(counted, lang) }),
        key: key.current,
      });
      if (online) {
        await queue.flush();
        await queryClient.invalidateQueries({ predicate: q => q.queryKey.includes('quantities') });
      }
      router.back();
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      gap={16}
      header={<Header back={product} title={t('count.title')} subtitle={t('count.subtitle')} />}
      footer={
        <>
          <Notice icon="cloud-done-outline" message={t('count.offlineOk')} />
          {error ? <Notice tone="problem" message={errorText(t, error)} /> : null}
          <Button label={t('count.save')} onPress={save} loading={busy} />
        </>
      }>
      <List>
        <ListRow icon="location-outline" title={row.location?.full_name ?? row.location?.name ?? '—'} subtitle={t('count.place')} />
        {row.lot ? <ListRow icon="pricetag-outline" tone="neutral" title={row.lot.name} subtitle={t('batches.lot')} /> : null}
        <ListRow icon="cube-outline" tone="neutral" title={`${formatQuantity(row.quantity, lang)} ${uom}`.trim()} subtitle={t('count.dekaHas')} />
      </List>
      <Stepper
        label={t('count.counted')}
        value={shown}
        onChange={text => { setValue(text); setMissing(false); }}
        decimals
        error={missing ? t('count.missing') : undefined}
        hint={t('count.applyHint')}
      />
    </Screen>
  );
}
