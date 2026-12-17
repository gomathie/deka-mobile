import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/badge';
import { Card } from '@/components/card';
import { FilterChips } from '@/components/filter-chips';
import { ProgressBar } from '@/components/progress-bar';
import { Screen } from '@/components/screen';
import { ScreenHeader } from '@/components/screen-header';
import { SearchBar } from '@/components/search-bar';
import { StatCard } from '@/components/stat-card';
import { EmptyState, ErrorView, LoadingView } from '@/components/state-views';
import { Spacing } from '@/constants/theme';
import { useAsyncData } from '@/hooks/use-async-data';
import { useTheme } from '@/hooks/use-theme';
import { erpService } from '@/lib/erp-service';
import { daysUntil, formatCompactCurrency, formatCurrency, formatDate } from '@/lib/format';
import { invoiceStatusMeta } from '@/lib/status';

const STATUS_FILTERS = ['all', 'paid', 'partial', 'overdue', 'draft'] as const;

export default function InvoicesScreen() {
  const { colors } = useTheme();
  const { data: invoices, loading, refreshing, error, refresh, reload } = useAsyncData(
    erpService.getInvoices,
  );
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<string>('all');

  const summary = useMemo(() => {
    const list = invoices ?? [];
    const outstanding = list
      .filter((invoice) => invoice.status === 'partial' || invoice.status === 'overdue')
      .reduce((sum, invoice) => sum + (invoice.amount - invoice.amountPaid), 0);
    const overdue = list
      .filter((invoice) => invoice.status === 'overdue')
      .reduce((sum, invoice) => sum + (invoice.amount - invoice.amountPaid), 0);
    const collected = list.reduce((sum, invoice) => sum + invoice.amountPaid, 0);
    return { outstanding, overdue, collected };
  }, [invoices]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return (invoices ?? []).filter((invoice) => {
      if (filter !== 'all' && invoice.status !== filter) return false;
      if (!term) return true;
      return (
        invoice.invoiceNumber.toLowerCase().includes(term) ||
        invoice.customerName.toLowerCase().includes(term)
      );
    });
  }, [invoices, query, filter]);

  const filterOptions = useMemo(() => {
    const list = invoices ?? [];
    return STATUS_FILTERS.map((status) => ({
      label: status === 'all' ? 'All' : invoiceStatusMeta(status).label,
      value: status,
      count: status === 'all' ? list.length : list.filter((invoice) => invoice.status === status).length,
    }));
  }, [invoices]);

  if (loading && !invoices) {
    return (
      <Screen>
        <LoadingView label="Loading invoices…" />
      </Screen>
    );
  }

  if (error && !invoices) {
    return (
      <Screen>
        <ErrorView message={error} onRetry={reload} />
      </Screen>
    );
  }

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <ScreenHeader title="Invoices" subtitle={`${invoices?.length ?? 0} documents`} />

      <View style={styles.statGrid}>
        <StatCard
          label="Outstanding"
          value={formatCompactCurrency(summary.outstanding)}
          icon="receipt-outline"
          tone="warning"
          hint={`${formatCompactCurrency(summary.overdue)} overdue`}
          hintPositive={summary.overdue === 0}
        />
        <StatCard
          label="Collected"
          value={formatCompactCurrency(summary.collected)}
          icon="checkmark-circle-outline"
          tone="success"
          hint="Payments received"
        />
      </View>

      <SearchBar value={query} onChangeText={setQuery} placeholder="Search invoice or customer…" />
      <FilterChips options={filterOptions} value={filter} onChange={setFilter} />

      {filtered.length === 0 ? (
        <EmptyState
          icon="receipt-outline"
          title="No invoices found"
          message="Try a different search term or status filter."
        />
      ) : (
        <View style={styles.list}>
          {filtered.map((invoice) => {
            const meta = invoiceStatusMeta(invoice.status);
            const balance = invoice.amount - invoice.amountPaid;
            const paidPct = invoice.amount > 0 ? (invoice.amountPaid / invoice.amount) * 100 : 0;
            const dueInDays = daysUntil(invoice.dueDate);
            const dueLabel =
              invoice.status === 'paid'
                ? `Paid on ${formatDate(invoice.dueDate)}`
                : invoice.status === 'overdue'
                  ? `${Math.abs(dueInDays)} days overdue`
                  : `Due ${formatDate(invoice.dueDate)}`;
            return (
              <Card key={invoice.id} style={styles.invoiceCard}>
                <View style={styles.invoiceTop}>
                  <View style={styles.invoiceTitleWrap}>
                    <Text style={[styles.invoiceNumber, { color: colors.text }]}>
                      {invoice.invoiceNumber}
                    </Text>
                    <Text style={[styles.customer, { color: colors.textSecondary }]} numberOfLines={1}>
                      {invoice.customerName}
                    </Text>
                  </View>
                  <Badge label={meta.label} tone={meta.tone} size="md" />
                </View>

                <View style={styles.amountRow}>
                  <View>
                    <Text style={[styles.amountLabel, { color: colors.textSecondary }]}>Amount</Text>
                    <Text style={[styles.amount, { color: colors.text }]}>
                      {formatCurrency(invoice.amount, invoice.currency)}
                    </Text>
                  </View>
                  <View style={styles.rightAlign}>
                    <Text style={[styles.amountLabel, { color: colors.textSecondary }]}>Balance</Text>
                    <Text
                      style={[
                        styles.amount,
                        { color: balance > 0 ? colors.danger : colors.success },
                      ]}>
                      {formatCurrency(balance, invoice.currency)}
                    </Text>
                  </View>
                </View>

                <View style={styles.progressBlock}>
                  <ProgressBar
                    progress={paidPct}
                    color={invoice.status === 'overdue' ? colors.danger : colors.success}
                    height={6}
                  />
                  <View style={styles.progressLabels}>
                    <Text style={[styles.smallText, { color: colors.textSecondary }]}>
                      Paid {formatCurrency(invoice.amountPaid, invoice.currency)} ({Math.round(paidPct)}%)
                    </Text>
                    <Text
                      style={[
                        styles.smallText,
                        {
                          color:
                            invoice.status === 'overdue' ? colors.danger : colors.textSecondary,
                        },
                      ]}>
                      {dueLabel}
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
  invoiceCard: {
    gap: Spacing.md,
  },
  invoiceTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  invoiceTitleWrap: {
    flex: 1,
    gap: 3,
  },
  invoiceNumber: {
    fontSize: 15,
    fontWeight: '700',
  },
  customer: {
    fontSize: 13,
    fontWeight: '500',
  },
  amountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  amountLabel: {
    fontSize: 11,
    fontWeight: '500',
    marginBottom: 2,
  },
  amount: {
    fontSize: 18,
    fontWeight: '700',
  },
  rightAlign: {
    alignItems: 'flex-end',
  },
  progressBlock: {
    gap: Spacing.sm,
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  smallText: {
    fontSize: 11,
    fontWeight: '500',
    flexShrink: 1,
  },
});
