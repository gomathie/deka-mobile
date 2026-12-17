import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { Avatar } from '@/components/avatar';
import { Badge } from '@/components/badge';
import { Card } from '@/components/card';
import { Ionicons } from '@/components/icon';
import { RevenueBars } from '@/components/revenue-bars';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { SectionHeader } from '@/components/section-header';
import { StatCard } from '@/components/stat-card';
import { ErrorView, LoadingView } from '@/components/state-views';
import { Radius, Spacing } from '@/constants/theme';
import { useAsyncData } from '@/hooks/use-async-data';
import { useTheme } from '@/hooks/use-theme';
import { erpService } from '@/lib/erp-service';
import {
  formatCompactCurrency,
  formatCurrency,
  formatPercent,
  formatShortDate,
  orderTotal,
} from '@/lib/format';
import { getStockStatus, orderStatusMeta, stockStatusMeta } from '@/lib/status';

export default function DashboardScreen() {
  const { colors } = useTheme();
  const { data, loading, refreshing, error, refresh, reload } = useAsyncData(async () => {
    const [profile, stats, orders, inventory] = await Promise.all([
      erpService.getProfile(),
      erpService.getDashboard(),
      erpService.getOrders(),
      erpService.getInventory(),
    ]);
    return { profile, stats, orders, inventory };
  });

  if (loading && !data) {
    return (
      <Screen>
        <LoadingView label="Loading dashboard…" />
      </Screen>
    );
  }

  if (error && !data) {
    return (
      <Screen>
        <ErrorView message={error} onRetry={reload} />
      </Screen>
    );
  }

  if (!data) return null;

  const { profile, stats, orders, inventory } = data;
  const recentOrders = stats.recentOrderIds
    .map((id) => orders.find((order) => order.id === id))
    .filter((order): order is NonNullable<typeof order> => Boolean(order));
  const lowStockItems = inventory
    .filter((item) => item.quantity <= item.reorderLevel)
    .sort((a, b) => a.quantity / Math.max(a.reorderLevel, 1) - b.quantity / Math.max(b.reorderLevel, 1))
    .slice(0, 4);
  const categoryMax = Math.max(...stats.salesByCategory.map((entry) => entry.value), 1);

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <ScreenHeader
        subtitle="Welcome back"
        title={profile.name}
        right={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open settings"
            onPress={() => router.push('/settings')}>
            <Avatar initials={profile.initials} size={42} />
          </Pressable>
        }
      />

      <Card style={styles.heroCard}>
        <View style={styles.heroTopRow}>
          <Text style={[styles.heroLabel, { color: colors.textSecondary }]}>Revenue this month</Text>
          <Badge
            label={`${stats.revenueChangePct >= 0 ? '▲' : '▼'} ${formatPercent(Math.abs(stats.revenueChangePct), false)}`}
            tone={stats.revenueChangePct >= 0 ? 'success' : 'danger'}
            size="md"
          />
        </View>
        <Text style={[styles.heroValue, { color: colors.text }]}>
          {formatCurrency(stats.revenueMonth)}
        </Text>
        <RevenueBars data={stats.monthlyRevenue} />
      </Card>

      <View style={styles.statGrid}>
        <StatCard
          label="Orders today"
          value={String(stats.ordersToday)}
          icon="cart-outline"
          tone="info"
          hint={`${formatPercent(stats.ordersChangePct)} vs yesterday`}
          onPress={() => router.push('/sales')}
        />
        <StatCard
          label="Low stock items"
          value={String(stats.lowStockCount)}
          icon="alert-circle-outline"
          tone="warning"
          hint={stats.lowStockCount > 0 ? 'Needs reorder' : 'All healthy'}
          hintPositive={stats.lowStockCount === 0}
          onPress={() => router.push('/inventory')}
        />
      </View>
      <View style={styles.statGrid}>
        <StatCard
          label="Receivables"
          value={formatCompactCurrency(stats.pendingInvoicesAmount)}
          icon="receipt-outline"
          tone="danger"
          hint={`${stats.pendingInvoicesCount} unpaid invoices`}
          hintPositive={false}
          onPress={() => router.push('/invoices')}
        />
        <StatCard
          label="Active projects"
          value={String(stats.activeProjects)}
          icon="folder-open-outline"
          tone="success"
          hint={`${stats.headcount} team members`}
          hintPositive
          onPress={() => router.push('/projects')}
        />
      </View>

      <SectionHeader title="Recent orders" actionLabel="View all" onAction={() => router.push('/sales')} />
      <Card padded={false}>
        {recentOrders.map((order, index) => {
          const meta = orderStatusMeta(order.status);
          return (
            <Pressable
              key={order.id}
              onPress={() => router.push(`/order/${order.id}`)}
              style={({ pressed }) => [
                styles.orderRow,
                index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
                pressed && styles.pressed,
              ]}>
              <View style={styles.orderInfo}>
                <Text style={[styles.orderNumber, { color: colors.text }]}>{order.orderNumber}</Text>
                <Text style={[styles.orderCustomer, { color: colors.textSecondary }]} numberOfLines={1}>
                  {order.customerName} · {formatShortDate(order.date)}
                </Text>
              </View>
              <View style={styles.orderRight}>
                <Text style={[styles.orderTotal, { color: colors.text }]}>
                  {formatCurrency(orderTotal(order), order.currency)}
                </Text>
                <Badge label={meta.label} tone={meta.tone} />
              </View>
            </Pressable>
          );
        })}
      </Card>

      <SectionHeader
        title="Stock alerts"
        actionLabel="Inventory"
        onAction={() => router.push('/inventory')}
      />
      <Card padded={false}>
        {lowStockItems.length === 0 ? (
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            All items are above their reorder level.
          </Text>
        ) : (
          lowStockItems.map((item, index) => {
            const status = getStockStatus(item);
            const meta = stockStatusMeta(status);
            return (
              <Pressable
                key={item.id}
                onPress={() => router.push('/inventory')}
                style={({ pressed }) => [
                  styles.stockRow,
                  index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
                  pressed && styles.pressed,
                ]}>
                <View
                  style={[
                    styles.stockIcon,
                    { backgroundColor: status === 'out_of_stock' ? colors.dangerSoft : colors.warningSoft },
                  ]}>
                  <Ionicons
                    name={status === 'out_of_stock' ? 'close-circle-outline' : 'warning-outline'}
                    size={18}
                    color={status === 'out_of_stock' ? colors.danger : colors.warning}
                  />
                </View>
                <View style={styles.orderInfo}>
                  <Text style={[styles.orderNumber, { color: colors.text }]} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={[styles.orderCustomer, { color: colors.textSecondary }]}>
                    {item.quantity} {item.unit} left · reorder at {item.reorderLevel}
                  </Text>
                </View>
                <Badge label={meta.label} tone={meta.tone} />
              </Pressable>
            );
          })
        )}
      </Card>

      <SectionHeader title="Sales by category" />
      <Card style={styles.categoryCard}>
        {stats.salesByCategory.map((entry) => (
          <View key={entry.label} style={styles.categoryRow}>
            <View style={styles.categoryHeader}>
              <Text style={[styles.categoryLabel, { color: colors.text }]}>{entry.label}</Text>
              <Text style={[styles.categoryValue, { color: colors.textSecondary }]}>
                {formatCompactCurrency(entry.value)}
              </Text>
            </View>
            <View style={[styles.categoryTrack, { backgroundColor: colors.surfaceAlt }]}>
              <View
                style={[
                  styles.categoryFill,
                  { width: `${(entry.value / categoryMax) * 100}%`, backgroundColor: entry.color },
                ]}
              />
            </View>
          </View>
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    gap: Spacing.md,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  heroValue: {
    fontSize: 32,
    fontWeight: '700',
    letterSpacing: -0.8,
  },
  statGrid: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  orderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  orderInfo: {
    flex: 1,
    gap: 2,
  },
  orderNumber: {
    fontSize: 14,
    fontWeight: '600',
  },
  orderCustomer: {
    fontSize: 12,
  },
  orderRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  orderTotal: {
    fontSize: 14,
    fontWeight: '700',
  },
  stockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  stockIcon: {
    width: 36,
    height: 36,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryCard: {
    gap: Spacing.md,
  },
  categoryRow: {
    gap: 6,
  },
  categoryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  categoryLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  categoryValue: {
    fontSize: 12,
    fontWeight: '600',
  },
  categoryTrack: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  categoryFill: {
    height: '100%',
    borderRadius: 4,
  },
  emptyText: {
    padding: Spacing.lg,
    fontSize: 13,
  },
  pressed: {
    opacity: 0.7,
  },
});
