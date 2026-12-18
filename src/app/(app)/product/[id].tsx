import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { FigureCard } from '@/components/figure-card';
import { List, ListRow } from '@/components/list';
import { PageTitle } from '@/components/page-title';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { errorText } from '@/lib/errors';
import { formatDate, formatQuantity, formatTime } from '@/lib/format';
import { useApp, useServerQuery } from '@/state/app';

export default function ProductStock() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const { api, access } = useApp();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const product = useServerQuery(['product', id], () => api.product(id), { enabled: id > 0 });
  const quantities = useServerQuery(['quantities', id], () => api.quantities(id), { enabled: id > 0 });
  const item = product.data?.data.data;
  const rows = quantities.data?.data.data ?? [];
  const lang = i18n.language;
  const uom = item?.uom?.name ?? '';
  const refresh = () => Promise.all([product.refetch(), quantities.refetch()]);

  return (
    <Screen onRefresh={refresh} refreshing={product.isRefetching || quantities.isRefetching}>
      <PageTitle back={t('stock.title')} />
      {product.isPending ? (
        <LoadingView />
      ) : product.error || !item ? (
        <ErrorView message={errorText(t, product.error)} onRetry={refresh} />
      ) : (
        <>
          <FigureCard eyebrow={t('stock.title')} value={item.name} compact sub={[item.reference, item.barcode].filter(Boolean).join(' · ') || undefined} />
          <View style={styles.section}>
            <Text style={[styles.heading, { color: colors.text }]} accessibilityRole="header">{t('stock.places')}</Text>
            {quantities.isPending ? (
              <LoadingView />
            ) : quantities.error ? (
              <ErrorView message={errorText(t, quantities.error)} onRetry={() => quantities.refetch()} />
            ) : rows.length === 0 ? (
              <EmptyState icon="cube-outline" title={t('stock.noPlaces')} />
            ) : (
              <List>
                {rows.map(row => (
                  <ListRow
                    key={row.id}
                    icon="location-outline"
                    title={row.location?.full_name ?? row.location?.name ?? '—'}
                    subtitle={t('stock.updated', { date: formatDate(row.updated_at, lang) })}
                    value={`${formatQuantity(row.quantity, lang)} ${uom}`.trim()}
                    valueNote={row.reserved_quantity ? t('stock.reservedNote', { quantity: formatQuantity(row.reserved_quantity, lang) }) : undefined}
                    onPress={access.stock_count ? () => router.push(`/count/${row.id}?product=${id}&uom=${encodeURIComponent(uom)}`) : undefined}
                    accessibilityLabel={access.stock_count ? `${t('stock.count')}: ${row.location?.full_name ?? ''}` : undefined}
                  />
                ))}
              </List>
            )}
          </View>
          {access.stock_count && rows.length === 1 ? (
            <Button label={t('stock.count')} icon="create-outline" onPress={() => router.push(`/count/${rows[0].id}?product=${id}&uom=${encodeURIComponent(uom)}`)} />
          ) : null}
          {quantities.data?.fromCache ? <Text style={[styles.hint, { color: colors.textMuted }]}>{t('common.savedCopy', { time: formatTime(quantities.data.savedAt, lang) })}</Text> : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.sm },
  heading: { fontSize: 15, fontWeight: '800' },
  hint: { fontSize: 12.5, textAlign: 'center' },
});
