import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { Badge } from '@/components/badge';
import { Card } from '@/components/card';
import { FilterChips } from '@/components/filter-chips';
import { Ionicons } from '@/components/icon';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { SearchBar } from '@/components/search-bar';
import { StatCard } from '@/components/stat-card';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { Spacing } from '@/constants/theme';
import { useAsyncData } from '@/hooks/use-async-data';
import { useTheme } from '@/hooks/use-theme';
import { erpService } from '@/lib/erp-service';
import { formatCompactCurrency, formatCurrency, formatDate, orderTotal } from '@/lib/format';
import { orderStatusMeta } from '@/lib/status';

const STATUS_FILTERS = ['all', 'pending', 'processing', 'shipped', 'delivered', 'cancelled'] as const;

export default function SalesScreen() {
  const { colors } = useTheme();
  const { data: orders, loading, refreshing, error, refresh, reload } = useAsyncData(erpService.getOrders);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<string>('all');

  const summary = useMemo(() => {
    const list = orders ?? [];
    const totalValue = list
      .filter((order) => order.status !== 'cancelled')
      .reduce((sum, order) => sum + orderTotal(order), 0);
    const open = list.filter((order) => order.status === 'pending' || order.status === 'processing').length;
    return { totalValue, open };
  }, [orders]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return (orders ?? []).filter((order) => {
      if (filter !== 'all' && order.status !== filter) return false;
      if (!term) return true;
      return (
        order.orderNumber.toLowerCase().includes(term) ||
        order.customerName.toLowerCase().includes(term) ||
        order.items.some((item) => item.productName.toLowerCase().includes(term))
      );
    });
  }, [orders, query, filter]);

  const filterOptions = useMemo(() => {
    const list = orders ?? [];
    return STATUS_FILTERS.map((status) => ({
      label: status === 'all' ? 'All' : orderStatusMeta(status as Parameters<typeof orderStatusMeta>[0]).label,
      value: status,
      count: status === 'all' ? list.length : list.filter((order) => order.status === status).length,
    }));
  }, [orders]);

  if (loading && !orders) {
    return (
      <Screen>
        <LoadingView label="Loading orders…" />
      </Screen>
    );
  }

  if (error && !orders) {
    return (
      <Screen>
        <ErrorView message={error} onRetry={reload} />
      </Screen>
    );
  }

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <ScreenHeader title="Sales & Orders" subtitle={`${orders?.length ?? 0} orders`} />

      <View style={styles.statGrid}>
        <StatCard
          label="Order value"
          value={formatCompactCurrency(summary.totalValue)}
          icon="trending-up-outline"
          tone="success"
        />
        <StatCard
          label="Open orders"
          value={String(summary.open)}
          icon="time-outline"
          tone="info"
          hint="Pending or processing"
        />
      </View>

      <SearchBar value={query} onChangeText={setQuery} placeholder="Search orders or customers…" />
      <FilterChips options={filterOptions} value={filter} onChange={setFilter} />

      {filtered.length === 0 ? (
        <EmptyState
          icon="cart-outline"
          title="No orders found"
          message="Try a different search term or status filter."
        />
      ) : (
        <View style={styles.list}>
          {filtered.map((order) => {
            const meta = orderStatusMeta(order.status);
            const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
            return (
              <Card key={order.id} onPress={() => router.push(`/order/${order.id}`)} style={styles.orderCard}>
                <View style={styles.orderTop}>
                  <View style={styles.orderTitleWrap}>
                    <Text style={[styles.orderNumber, { color: colors.text }]}>{order.orderNumber}</Text>
                    <Text style={[styles.customer, { color: colors.textSecondary }]} numberOfLines={1}>
                      {order.customerName}
                    </Text>
                  </View>
                  <Badge label={meta.label} tone={meta.tone} size="md" />
                </View>
                <View style={styles.orderMetaRow}>
                  <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                    {formatDate(order.date)} · {order.items.length} line
                    {order.items.length === 1 ? '' : 's'} · {itemCount} units
                  </Text>
                  <Text style={[styles.total, { color: colors.text }]}>
                    {formatCurrency(orderTotal(order), order.currency)}
                  </Text>
                </View>
                <View style={[styles.orderFooter, { borderTopColor: colors.border }]}>
                  <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                    {order.paymentMethod}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.push(`/order/${order.id}`)}
                    style={styles.detailLink}>
                    <Text style={[styles.detailLinkText, { color: colors.primary }]}>View details</Text>
                    <Ionicons name="chevron-forward" size={14} color={colors.primary} />
                  </Pressable>
                </View>
              </Card>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  statGrid: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  list: {
    gap: Spacing.md,
  },
  orderCard: {
    gap: Spacing.md,
  },
  orderTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  orderTitleWrap: {
    flex: 1,
    gap: 3,
  },
  orderNumber: {
    fontSize: 15,
    fontWeight: '700',
  },
  customer: {
    fontSize: 13,
    fontWeight: '500',
  },
  orderMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  metaText: {
    fontSize: 12,
    flexShrink: 1,
  },
  total: {
    fontSize: 16,
    fontWeight: '700',
  },
  orderFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  detailLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  detailLinkText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
