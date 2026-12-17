import { StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';

import { Badge } from '@/components/badge';
import { Card } from '@/components/card';
import { Ionicons } from '@/components/icon';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { Spacing } from '@/constants/theme';
import { useAsyncData } from '@/hooks/use-async-data';
import { useTheme } from '@/hooks/use-theme';
import { erpService } from '@/lib/erp-service';
import { formatCurrency, formatDate, orderTotal } from '@/lib/format';
import { orderStatusMeta } from '@/lib/status';

const STEPS = [
  { status: 'pending', label: 'Pending' },
  { status: 'processing', label: 'Processing' },
  { status: 'shipped', label: 'Shipped' },
  { status: 'delivered', label: 'Delivered' },
] as const;

export default function OrderDetailScreen() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: orders, loading, refreshing, error, refresh, reload } = useAsyncData(
    erpService.getOrders,
  );

  if (loading && !orders) {
    return (
      <Screen>
        <LoadingView label="Loading order…" />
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

  const order = (orders ?? []).find((entry) => entry.id === id);

  if (!order) {
    return (
      <Screen>
        <ScreenHeader title="Order not found" subtitle="Sales & Orders" onBack={() => router.back()} />
        <EmptyState
          icon="cart-outline"
          title="Order unavailable"
          message="This order does not exist or has not been synced yet."
        />
      </Screen>
    );
  }

  const meta = orderStatusMeta(order.status);
  const total = orderTotal(order);
  const totalUnits = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const currentStep = STEPS.findIndex((step) => step.status === order.status);
  const isCancelled = order.status === 'cancelled';

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <ScreenHeader
        title={order.orderNumber}
        subtitle="Sales & Orders"
        onBack={() => router.back()}
        right={<Badge label={meta.label} tone={meta.tone} size="md" />}
      />

      {isCancelled ? (
        <Card style={[styles.cancelCard, { backgroundColor: colors.dangerSoft }]}>
          <Ionicons name="close-circle-outline" size={20} color={colors.danger} />
          <Text style={[styles.cancelText, { color: colors.danger }]}>
            This order was cancelled and will not be fulfilled.
          </Text>
        </Card>
      ) : (
        <Card style={styles.timelineCard}>
          <View style={styles.timeline}>
            {STEPS.map((step, index) => {
              const done = index <= currentStep;
              const active = index === currentStep;
              return (
                <View key={step.status} style={styles.step}>
                  <View style={styles.stepIndicatorRow}>
                    {index > 0 ? (
                      <View
                        style={[
                          styles.stepLine,
                          { backgroundColor: index <= currentStep ? colors.primary : colors.border },
                        ]}
                      />
                    ) : (
                      <View style={styles.stepLine} />
                    )}
                    <View
                      style={[
                        styles.stepDot,
                        {
                          backgroundColor: done ? colors.primary : colors.surface,
                          borderColor: done ? colors.primary : colors.border,
                        },
                        active && { borderWidth: 3, borderColor: colors.primarySoft },
                      ]}>
                      {done ? <Ionicons name="checkmark" size={12} color="#FFFFFF" /> : null}
                    </View>
                    {index < STEPS.length - 1 ? (
                      <View
                        style={[
                          styles.stepLine,
                          { backgroundColor: index < currentStep ? colors.primary : colors.border },
                        ]}
                      />
                    ) : (
                      <View style={styles.stepLine} />
                    )}
                  </View>
                  <Text
                    style={[
                      styles.stepLabel,
                      { color: done ? colors.text : colors.textSecondary },
                      active && styles.stepLabelActive,
                    ]}>
                    {step.label}
                  </Text>
                </View>
              );
            })}
          </View>
        </Card>
      )}

      <Card style={styles.detailCard}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Order information</Text>
        <DetailRow label="Customer" value={order.customerName} />
        <DetailRow label="Order date" value={formatDate(order.date)} />
        <DetailRow label="Payment method" value={order.paymentMethod} />
        <DetailRow label="Items" value={`${order.items.length} lines · ${totalUnits} units`} />
      </Card>

      <Card padded={false}>
        <Text style={[styles.cardTitle, styles.sectionPadding, { color: colors.text }]}>
          Order items
        </Text>
        {order.items.map((item, index) => (
          <View
            key={`${item.productId}-${index}`}
            style={[
              styles.itemRow,
              index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
            ]}>
            <View style={styles.itemInfo}>
              <Text style={[styles.itemName, { color: colors.text }]}>{item.productName}</Text>
              <Text style={[styles.itemMeta, { color: colors.textSecondary }]}>
                {item.quantity} × {formatCurrency(item.unitPrice, order.currency, 2)}
              </Text>
            </View>
            <Text style={[styles.itemTotal, { color: colors.text }]}>
              {formatCurrency(item.quantity * item.unitPrice, order.currency)}
            </Text>
          </View>
        ))}
        <View style={[styles.totalRow, { borderTopColor: colors.border, backgroundColor: colors.surfaceAlt }]}>
          <Text style={[styles.totalLabel, { color: colors.text }]}>Order total</Text>
          <Text style={[styles.totalValue, { color: colors.text }]}>
            {formatCurrency(total, order.currency)}
          </Text>
        </View>
      </Card>
    </Screen>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.detailRow}>
      <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[styles.detailValue, { color: colors.text }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  sectionPadding: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.sm,
  },
  timelineCard: {
    paddingVertical: Spacing.lg,
  },
  timeline: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  step: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  stepIndicatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  stepLine: {
    flex: 1,
    height: 2,
  },
  stepDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLabel: {
    fontSize: 10,
    fontWeight: '500',
    textAlign: 'center',
  },
  stepLabelActive: {
    fontWeight: '700',
  },
  cancelCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  cancelText: {
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  detailCard: {
    gap: Spacing.sm,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.md,
  },
  detailLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  itemInfo: {
    flex: 1,
    gap: 2,
  },
  itemName: {
    fontSize: 14,
    fontWeight: '600',
  },
  itemMeta: {
    fontSize: 12,
  },
  itemTotal: {
    fontSize: 14,
    fontWeight: '700',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  totalLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  totalValue: {
    fontSize: 18,
    fontWeight: '700',
  },
});
