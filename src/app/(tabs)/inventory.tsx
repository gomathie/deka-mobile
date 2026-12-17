import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/badge';
import { Card } from '@/components/card';
import { FilterChips } from '@/components/filter-chips';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { SearchBar } from '@/components/search-bar';
import { StatCard } from '@/components/stat-card';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { Spacing } from '@/constants/theme';
import { useAsyncData } from '@/hooks/use-async-data';
import { useTheme } from '@/hooks/use-theme';
import { erpService } from '@/lib/erp-service';
import { formatCompactCurrency, formatCurrency, formatShortDate } from '@/lib/format';
import { getStockStatus, stockStatusMeta, type BadgeTone } from '@/lib/status';

export default function InventoryScreen() {
  const { colors } = useTheme();
  const { data: items, loading, refreshing, error, refresh, reload } = useAsyncData(erpService.getInventory);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');

  const summary = useMemo(() => {
    const list = items ?? [];
    const stockValue = list.reduce((sum, item) => sum + item.quantity * item.unitCost, 0);
    return {
      total: list.length,
      stockValue,
      low: list.filter((item) => getStockStatus(item) === 'low_stock').length,
      out: list.filter((item) => getStockStatus(item) === 'out_of_stock').length,
    };
  }, [items]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return (items ?? []).filter((item) => {
      const status = getStockStatus(item);
      if (filter !== 'all' && status !== filter) return false;
      if (!term) return true;
      return (
        item.name.toLowerCase().includes(term) ||
        item.sku.toLowerCase().includes(term) ||
        item.category.toLowerCase().includes(term) ||
        item.location.toLowerCase().includes(term)
      );
    });
  }, [items, query, filter]);

  const filterOptions = useMemo(() => {
    const list = items ?? [];
    const countByStatus = (status: string) => list.filter((item) => getStockStatus(item) === status).length;
    return [
      { label: 'All', value: 'all', count: list.length },
      { label: 'In stock', value: 'in_stock', count: countByStatus('in_stock') },
      { label: 'Low stock', value: 'low_stock', count: countByStatus('low_stock') },
      { label: 'Out of stock', value: 'out_of_stock', count: countByStatus('out_of_stock') },
    ];
  }, [items]);

  if (loading && !items) {
    return (
      <Screen>
        <LoadingView label="Loading inventory…" />
      </Screen>
    );
  }

  if (error && !items) {
    return (
      <Screen>
        <ErrorView message={error} onRetry={reload} />
      </Screen>
    );
  }

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <ScreenHeader title="Inventory" subtitle={`${summary.total} SKUs tracked`} />

      <View style={styles.statGrid}>
        <StatCard
          label="Stock value"
          value={formatCompactCurrency(summary.stockValue)}
          icon="layers-outline"
          tone="primary"
        />
        <StatCard
          label="Needs attention"
          value={String(summary.low + summary.out)}
          icon="alert-circle-outline"
          tone={summary.low + summary.out > 0 ? 'warning' : 'success'}
          hint={`${summary.out} out of stock`}
          hintPositive={summary.out === 0}
        />
      </View>

      <SearchBar value={query} onChangeText={setQuery} placeholder="Search items, SKU, category…" />
      <FilterChips options={filterOptions} value={filter} onChange={setFilter} />

      {filtered.length === 0 ? (
        <EmptyState
          icon="cube-outline"
          title="No items found"
          message="Try a different search term or filter."
        />
      ) : (
        <View style={styles.list}>
          {filtered.map((item) => {
            const status = getStockStatus(item);
            const meta = stockStatusMeta(status);
            const tone: BadgeTone = meta.tone;
            return (
              <Card key={item.id} style={styles.itemCard}>
                <View style={styles.itemHeader}>
                  <View style={styles.itemTitleWrap}>
                    <Text style={[styles.itemName, { color: colors.text }]}>{item.name}</Text>
                    <Text style={[styles.itemMeta, { color: colors.textSecondary }]}>
                      {item.sku} · {item.category}
                    </Text>
                  </View>
                  <Badge label={meta.label} tone={tone} />
                </View>
                <View style={[styles.itemFooter, { borderTopColor: colors.border }]}>
                  <View>
                    <Text style={[styles.qty, { color: colors.text }]}>
                      {item.quantity} <Text style={styles.qtyUnit}>{item.unit}</Text>
                    </Text>
                    <Text style={[styles.itemMeta, { color: colors.textSecondary }]}>
                      Reorder at {item.reorderLevel}
                    </Text>
                  </View>
                  <View style={styles.itemRight}>
                    <Text style={[styles.unitCost, { color: colors.text }]}>
                      {formatCurrency(item.unitCost, 'USD', item.unitCost < 100 ? 2 : 0)} / {item.unit}
                    </Text>
                    <Text style={[styles.itemMeta, { color: colors.textSecondary }]} numberOfLines={1}>
                      {item.location}
                    </Text>
                    <Text style={[styles.itemMeta, { color: colors.textSecondary }]}>
                      Updated {formatShortDate(item.updatedAt)}
                    </Text>
                  </View>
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
  itemCard: {
    gap: Spacing.md,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  itemTitleWrap: {
    flex: 1,
    gap: 3,
  },
  itemName: {
    fontSize: 15,
    fontWeight: '700',
  },
  itemMeta: {
    fontSize: 12,
  },
  itemFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    gap: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  qty: {
    fontSize: 20,
    fontWeight: '700',
  },
  qtyUnit: {
    fontSize: 12,
    fontWeight: '500',
  },
  itemRight: {
    alignItems: 'flex-end',
    flexShrink: 1,
    gap: 2,
  },
  unitCost: {
    fontSize: 13,
    fontWeight: '600',
  },
});
