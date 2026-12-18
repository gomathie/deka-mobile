import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { BadgeTone } from '@/components/badge';
import { Eyebrow } from '@/components/eyebrow';
import { FilterChips } from '@/components/filter-chips';
import { Ionicons } from '@/components/icon';
import { List, ListRow } from '@/components/list';
import { PageTitle } from '@/components/page-title';
import { ProgressBar } from '@/components/progress-bar';
import { Screen } from '@/components/screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { Radius, Spacing } from '@/constants/theme';
import { useListBack } from '@/hooks/use-list-back';
import { useTheme } from '@/hooks/use-theme';
import type { ManufacturingOrder } from '@/lib/api';
import { errorText } from '@/lib/errors';
import { formatDate, formatQuantity, formatTime } from '@/lib/format';
import { useToday } from '@/lib/use-today';
import { useApp, useServerQuery } from '@/state/app';

const TONE: Record<string, BadgeTone> = { progress: 'warning', confirmed: 'info', done: 'success', to_close: 'info', draft: 'neutral', cancel: 'neutral' };
type Filter = 'all' | 'progress' | 'confirmed' | 'done';

export default function Orders() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const back = useListBack('orders');
  const { api, access, company } = useApp();
  const today = useToday(company?.timezone);
  const query = useServerQuery(['orders'], api.orders);
  const [filter, setFilter] = useState<Filter>('all');
  const lang = i18n.language;
  const orders = query.data?.data.data ?? [];
  const shown = orders.filter(order => filter === 'all' || order.state === filter);
  // The order running now gets the dark card; the rest are rows.
  const running = filter === 'all' || filter === 'progress' ? shown.find(order => order.state === 'progress') : undefined;
  const others = shown.filter(order => order !== running);
  const canRecord = (order: ManufacturingOrder) => access.manufacturing && order.state !== 'done' && order.state !== 'cancel';
  const stateLabel = (state: string) => t(`manufacturing.states.${state}`, { defaultValue: state });

  return (
    <Screen onRefresh={() => query.refetch()} refreshing={query.isRefetching}>
      <PageTitle back={back} title={t('manufacturing.title')} subtitle={formatDate(`${today}T12:00:00`, lang)} />
      <FilterChips
        options={(['all', 'progress', 'confirmed', 'done'] as Filter[]).map(value => ({ value, label: value === 'all' ? t('manufacturing.all') : stateLabel(value) }))}
        value={filter}
        onChange={value => setFilter(value as Filter)}
      />
      {query.isPending ? (
        <LoadingView />
      ) : query.error ? (
        <ErrorView message={errorText(t, query.error)} onRetry={() => query.refetch()} />
      ) : shown.length === 0 ? (
        <EmptyState icon="water-outline" title={t('manufacturing.empty')} message={t('manufacturing.emptyBody')} />
      ) : (
        <>
          {running ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${t('manufacturing.record')}: ${running.product.name}`}
              disabled={!canRecord(running)}
              onPress={() => router.push(`/shift/${running.id}`)}
              style={({ pressed }) => [styles.hero, { backgroundColor: colors.ink }, pressed && styles.pressed]}>
              <View style={styles.heroTop}>
                <Eyebrow color={colors.onInkSecondary}>{`${running.reference} · ${stateLabel(running.state)}`}</Eyebrow>
                <Ionicons name="water-outline" size={18} color={colors.onInkSecondary} />
              </View>
              <Text style={[styles.heroTitle, { color: colors.onInk }]}>{running.product.name}</Text>
              <Text style={[styles.heroSub, { color: colors.onInkSecondary }]}>{t('manufacturing.starts', { time: formatTime(running.scheduled_at, lang) })}</Text>
              <Text style={[styles.heroFigure, { color: colors.onInk }]}>
                {formatQuantity(running.quantity_done, lang)}
                <Text style={[styles.heroOf, { color: colors.onInkSecondary }]}>{'  ' + t('manufacturing.ofTotal', { total: formatQuantity(running.quantity, lang), uom: running.uom })}</Text>
              </Text>
              {/* The bar only draws the server's two figures; no number is shown from it. */}
              <ProgressBar progress={running.quantity ? (running.quantity_done / running.quantity) * 100 : 0} color="#5FD0B5" trackColor="rgba(255,255,255,0.15)" height={7} />
            </Pressable>
          ) : null}
          {others.length ? (
            <List>
              {others.map(order => (
                <ListRow
                  key={order.id}
                  icon="water-outline"
                  iconTone={order.state === 'done' ? 'primary' : 'info'}
                  title={order.product.name}
                  subtitle={`${order.reference} · ${t('manufacturing.starts', { time: formatTime(order.scheduled_at, lang) })}`}
                  value={`${formatQuantity(order.quantity, lang)} ${order.uom}`}
                  chip={{ label: stateLabel(order.state), tone: TONE[order.state] ?? 'neutral' }}
                  onPress={canRecord(order) ? () => router.push(`/shift/${order.id}`) : undefined}
                />
              ))}
            </List>
          ) : null}
          {query.data?.fromCache ? <Text style={[styles.hint, { color: colors.textMuted }]}>{t('common.savedCopy', { time: formatTime(query.data.savedAt, lang) })}</Text> : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: Radius.lg + 2, padding: Spacing.xl, gap: 6 },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroTitle: { fontSize: 18, fontWeight: '800', marginTop: 4 },
  heroSub: { fontSize: 12.5 },
  heroFigure: { fontSize: 24, fontWeight: '800', fontVariant: ['tabular-nums'], marginTop: Spacing.sm },
  heroOf: { fontSize: 13, fontWeight: '600' },
  hint: { fontSize: 12.5, textAlign: 'center' },
  pressed: { opacity: 0.9 },
});
