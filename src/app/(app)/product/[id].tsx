import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/button';
import { Heading, Hint } from '@/components/card';
import { Header } from '@/components/header';
import { List, ListRow } from '@/components/list';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import type { StockQuantity } from '@/lib/api';
import { formatDay, formatQuantity, formatTime } from '@/lib/format';
import { lotLine } from '@/lib/stock';
import { useApp, useServerQuery } from '@/state/app';

export default function ProductStock() {
  const { t, i18n } = useTranslation();
  const { api, access } = useApp();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const product = useServerQuery(['product', id], () => api.product(id), { enabled: id > 0 });
  const quantities = useServerQuery(['quantities', id], () => api.quantities(id), { enabled: id > 0 });
  const item = product.data?.data.data;
  const rows = quantities.data?.data.data ?? [];
  const lang = i18n.language;
  const uom = item?.uom?.name ?? '';
  const refresh = () => Promise.all([product.refetch(), quantities.refetch()]);
  // Both figures are the server's: what is available is never worked out here.
  const held = (row: StockQuantity) => (row.reserved_quantity
    ? [
        t('stock.reservedNote', { quantity: formatQuantity(row.reserved_quantity, lang) }),
        ...(row.available_quantity === undefined ? [] : [t('stock.availableNote', { quantity: formatQuantity(row.available_quantity, lang) })]),
      ].join('\n')
    : undefined);
  const count = (rowId: number) => router.push(`/count/${rowId}?product=${id}&uom=${encodeURIComponent(uom)}`);

  return (
    <Screen
      onRefresh={refresh}
      refreshing={product.isRefetching || quantities.isRefetching}
      header={<Header back={t('stock.title')} title={item?.name} subtitle={[item?.reference, item?.barcode].filter(Boolean).join(' · ') || undefined} />}
      footer={access.stock_count && rows.length === 1 ? <Button label={t('stock.count')} icon="create-outline" onPress={() => count(rows[0].id)} /> : undefined}>
      {product.isPending ? (
        <LoadingView />
      ) : product.error || !item ? (
        <ErrorView error={product.error} onRetry={refresh} />
      ) : (
        <>
          <Heading>{t('stock.places')}</Heading>
          {quantities.isPending ? (
            <LoadingView rows={3} />
          ) : quantities.error ? (
            <ErrorView error={quantities.error} onRetry={() => quantities.refetch()} />
          ) : rows.length === 0 ? (
            <EmptyState icon="cube-outline" title={t('stock.noPlaces')} />
          ) : (
            <List>
              {rows.map(row => (
                <ListRow
                  key={row.id}
                  icon="location-outline"
                  title={row.location?.full_name ?? row.location?.name ?? '—'}
                  subtitle={[lotLine(t, row), t('stock.updated', { date: formatDay(row.updated_at, lang) })].filter(Boolean).join(' · ')}
                  value={`${formatQuantity(row.quantity, lang)} ${uom}`.trim()}
                  valueNote={held(row)}
                  onPress={access.stock_count ? () => count(row.id) : undefined}
                  accessibilityLabel={access.stock_count ? [`${t('stock.count')}: ${row.location?.full_name ?? row.location?.name ?? ''}`, lotLine(t, row)].filter(Boolean).join(', ') : undefined}
                />
              ))}
            </List>
          )}
          {quantities.data?.fromCache ? <Hint>{t('common.savedCopy', { time: formatTime(quantities.data.savedAt, lang) })}</Hint> : null}
        </>
      )}
    </Screen>
  );
}
