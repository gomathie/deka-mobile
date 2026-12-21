import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Badge, type Tone } from '@/components/badge';
import { Button } from '@/components/button';
import { Card, Hint } from '@/components/card';
import { FilterChips } from '@/components/filter-chips';
import { Header } from '@/components/header';
import { ItemCard } from '@/components/list';
import { ProgressBar } from '@/components/progress-bar';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { Text } from '@/components/text';
import { useListBack } from '@/hooks/use-list-back';
import { formatDate, formatQuantity, formatTime } from '@/lib/format';
import { when } from '@/lib/when';
import { useToday } from '@/lib/use-today';
import { useApp, useServerQuery } from '@/state/app';

const TONE: Record<string, Tone> = { progress: 'neutral', confirmed: 'good', done: 'good', to_close: 'neutral', draft: 'sand', cancel: 'sand' };
// No "done" chip: the list holds only unfinished orders (see api.orders).
type Filter = 'all' | 'progress' | 'confirmed';

export default function Orders() {
  const { t, i18n } = useTranslation();
  const back = useListBack('orders');
  const { api, access, company } = useApp();
  const today = useToday(company?.timezone);
  const query = useServerQuery(['orders'], api.orders);
  const [filter, setFilter] = useState<Filter>('all');
  const lang = i18n.language;
  const orders = query.data?.data.data ?? [];
  const shown = orders.filter(order => filter === 'all' || order.state === filter);
  const stateLabel = (state: string) => t(`manufacturing.states.${state}`, { defaultValue: state });

  return (
    <Screen
      gap={10}
      onRefresh={() => query.refetch()}
      refreshing={query.isRefetching}
      header={
        <Header back={back} title={t('manufacturing.title')} subtitle={formatDate(today, lang)}>
          <FilterChips
            options={(['all', 'progress', 'confirmed'] as Filter[]).map(value => ({ value, label: value === 'all' ? t('manufacturing.all') : stateLabel(value) }))}
            value={filter}
            onChange={value => setFilter(value as Filter)}
          />
        </Header>
      }>
      {/* One button for the whole screen, not one per order: a shift makes its own order (lead, 2026-12-19). */}
      {access.manufacturing ? <Button label={t('manufacturing.record')} icon="add" onPress={() => router.push('/shift')} /> : null}
      {query.isPending ? (
        <LoadingView />
      ) : query.error ? (
        <ErrorView error={query.error} onRetry={() => query.refetch()} />
      ) : shown.length === 0 ? (
        <EmptyState icon="water-outline" title={t('manufacturing.empty')} message={t('manufacturing.emptyBody')} />
      ) : (
        <>
          {shown.map(order => {
            const line = `${order.reference} · ${t('manufacturing.starts', { time: when(order.scheduled_at, lang, today) })}`;
            const chip = { label: stateLabel(order.state), tone: TONE[order.state] ?? 'sand' };
            if (order.state !== 'progress') {
              return (
                <ItemCard
                  key={order.id}
                  icon={order.state === 'done' ? 'checkmark' : 'water-outline'}
                  title={order.product?.name ?? order.reference}
                  subtitle={`${line} · ${formatQuantity(order.quantity, lang)} ${order.uom ?? ''}`}
                  chip={chip}
                />
              );
            }
            return (
              <Card key={order.id} style={styles.running}>
                <View style={styles.top}>
                  <Text size={13} color="textSecondary" style={styles.flex}>{line}</Text>
                  <Badge {...chip} />
                </View>
                <Text size={18} weight={600}>{order.product?.name ?? order.reference}</Text>
                <Text size={17} weight={500} color="textSecondary" style={styles.figure}>
                  <Text size={44} weight={600} face="title">{formatQuantity(order.quantity_done, lang)}</Text>
                  {'  ' + t('manufacturing.ofTotal', { total: formatQuantity(order.quantity, lang), uom: order.uom ?? '' })}
                </Text>
                {/* The bar only draws the server's two figures; no number is shown from it. */}
                <ProgressBar progress={order.quantity ? (order.quantity_done / order.quantity) * 100 : 0} />
              </Card>
            );
          })}
          {query.data?.fromCache ? <Hint>{t('common.savedCopy', { time: formatTime(query.data.savedAt, lang) })}</Hint> : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  running: { borderRadius: 28, padding: 18, gap: 8 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  flex: { flex: 1 },
  figure: { marginVertical: 2 },
});
