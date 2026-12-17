import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { Avatar } from '@/components/avatar';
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
import {
  formatCompactCurrency,
  formatCurrency,
  formatDate,
  initialsFromName,
} from '@/lib/format';

const SEGMENTS = ['all', 'Enterprise', 'SME', 'Government', 'Startup'] as const;

export default function CustomersScreen() {
  const { colors } = useTheme();
  const { data: customers, loading, refreshing, error, refresh, reload } = useAsyncData(
    erpService.getCustomers,
  );
  const [query, setQuery] = useState('');
  const [segment, setSegment] = useState<string>('all');

  const summary = useMemo(() => {
    const list = customers ?? [];
    return {
      totalSpent: list.reduce((sum, customer) => sum + customer.totalSpent, 0),
      openBalance: list.reduce((sum, customer) => sum + customer.openBalance, 0),
    };
  }, [customers]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return (customers ?? []).filter((customer) => {
      if (segment !== 'all' && customer.segment !== segment) return false;
      if (!term) return true;
      return (
        customer.name.toLowerCase().includes(term) ||
        customer.company.toLowerCase().includes(term) ||
        customer.email.toLowerCase().includes(term) ||
        customer.city.toLowerCase().includes(term)
      );
    });
  }, [customers, query, segment]);

  const filterOptions = useMemo(() => {
    const list = customers ?? [];
    return SEGMENTS.map((value) => ({
      label: value === 'all' ? 'All' : value,
      value,
      count: value === 'all' ? list.length : list.filter((customer) => customer.segment === value).length,
    }));
  }, [customers]);

  if (loading && !customers) {
    return (
      <Screen>
        <LoadingView label="Loading customers…" />
      </Screen>
    );
  }

  if (error && !customers) {
    return (
      <Screen>
        <ErrorView message={error} onRetry={reload} />
      </Screen>
    );
  }

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <ScreenHeader
        title="Customers"
        subtitle="CRM & accounts"
        onBack={() => router.back()}
      />

      <View style={styles.statGrid}>
        <StatCard
          label="Total customers"
          value={String(customers?.length ?? 0)}
          icon="people-outline"
          tone="primary"
        />
        <StatCard
          label="Lifetime revenue"
          value={formatCompactCurrency(summary.totalSpent)}
          icon="cash-outline"
          tone="success"
        />
      </View>
      <View style={styles.statGrid}>
        <StatCard
          label="Open balances"
          value={formatCompactCurrency(summary.openBalance)}
          icon="alert-circle-outline"
          tone={summary.openBalance > 0 ? 'warning' : 'success'}
          hint={summary.openBalance > 0 ? 'Requires follow-up' : 'All settled'}
          hintPositive={summary.openBalance === 0}
        />
      </View>

      <SearchBar value={query} onChangeText={setQuery} placeholder="Search name, company, city…" />
      <FilterChips options={filterOptions} value={segment} onChange={setSegment} />

      {filtered.length === 0 ? (
        <EmptyState
          icon="people-outline"
          title="No customers found"
          message="Try a different search term or segment filter."
        />
      ) : (
        <View style={styles.list}>
          {filtered.map((customer) => (
            <Card key={customer.id} style={styles.customerCard}>
              <View style={styles.customerTop}>
                <Avatar initials={initialsFromName(customer.company)} size={42} tone="neutral" />
                <View style={styles.customerTitleWrap}>
                  <Text style={[styles.company, { color: colors.text }]}>{customer.company}</Text>
                  <Text style={[styles.contactName, { color: colors.textSecondary }]}>
                    {customer.name} · {customer.city}, {customer.country}
                  </Text>
                </View>
                <Badge label={customer.segment} tone="info" />
              </View>

              <View style={styles.contactRows}>
                <View style={styles.contactRow}>
                  <Ionicons name="mail-outline" size={14} color={colors.textSecondary} />
                  <Text style={[styles.contactText, { color: colors.textSecondary }]} numberOfLines={1}>
                    {customer.email}
                  </Text>
                </View>
                <View style={styles.contactRow}>
                  <Ionicons name="call-outline" size={14} color={colors.textSecondary} />
                  <Text style={[styles.contactText, { color: colors.textSecondary }]}>
                    {customer.phone}
                  </Text>
                </View>
              </View>

              <View style={[styles.customerFooter, { borderTopColor: colors.border }]}>
                <View>
                  <Text style={[styles.footerLabel, { color: colors.textSecondary }]}>Total spent</Text>
                  <Text style={[styles.footerValue, { color: colors.text }]}>
                    {formatCurrency(customer.totalSpent)}
                  </Text>
                </View>
                <View style={styles.footerRight}>
                  <Text style={[styles.footerLabel, { color: colors.textSecondary }]}>Open balance</Text>
                  <Text
                    style={[
                      styles.footerValue,
                      { color: customer.openBalance > 0 ? colors.danger : colors.success },
                    ]}>
                    {formatCurrency(customer.openBalance)}
                  </Text>
                </View>
                <View style={styles.footerRight}>
                  <Text style={[styles.footerLabel, { color: colors.textSecondary }]}>Last order</Text>
                  <Text style={[styles.footerValueSmall, { color: colors.text }]}>
                    {formatDate(customer.lastOrderDate)}
                  </Text>
                </View>
              </View>
            </Card>
          ))}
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
  customerCard: {
    gap: Spacing.md,
  },
  customerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  customerTitleWrap: {
    flex: 1,
    gap: 2,
  },
  company: {
    fontSize: 15,
    fontWeight: '700',
  },
  contactName: {
    fontSize: 12,
  },
  contactRows: {
    gap: 6,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  contactText: {
    fontSize: 12,
    flexShrink: 1,
  },
  customerFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerRight: {
    alignItems: 'flex-end',
  },
  footerLabel: {
    fontSize: 10,
    fontWeight: '500',
    marginBottom: 2,
  },
  footerValue: {
    fontSize: 14,
    fontWeight: '700',
  },
  footerValueSmall: {
    fontSize: 12,
    fontWeight: '600',
  },
});
